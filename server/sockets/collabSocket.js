import { Server } from "socket.io";
import { verifyToken } from "@clerk/backend";
import { clerkClient } from "@clerk/express";
import sql from "../configs/db.js";
import {
  isValidUuid,
  resolveWorkflowAccess
} from "../controllers/workflowController.js";

const CURSOR_COLORS = [
  "#60a5fa", // sky blue
  "#34d399", // emerald
  "#f59e0b", // amber
  "#a78bfa", // violet
  "#f472b6", // pink
  "#22d3ee", // cyan
  "#fb923c", // orange
  "#94a3b8"  // slate
];

const PROFILE_CACHE_TTL_MS = 60 * 1000;
const profileCache = new Map();

// In-memory presence: Map<roomKey, Map<socketId, { socketId, userId, name, avatarUrl, color, role }>>
const roomPresence = new Map();

let activeIo = null;

/**
 * Single canonical room key helper used across join, edits, sync, and revocation.
 */
export const getRoomKey = (workflowId) =>
  `workflow:${String(workflowId || "").trim().toLowerCase()}`;

export const normalizeWorkflowId = (workflowId) =>
  String(workflowId || "").trim().toLowerCase();

/**
 * Normalizes DB/socket role values: 'edit' -> 'editor', 'view' -> 'viewer'.
 */
export const normalizeCollabRole = (role) => {
  const clean = String(role || "").trim().toLowerCase();
  if (clean === "owner") return "owner";
  if (clean === "editor" || clean === "edit") return "editor";
  if (clean === "viewer" || clean === "view") return "viewer";
  return null;
};

const EDITABLE_ROLES = new Set(["owner", "editor", "edit"]);

const pickUserColor = (userId) => {
  const str = String(userId || "anon");
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return CURSOR_COLORS[hash % CURSOR_COLORS.length];
};

const getParticipantsList = (roomKey) => {
  const members = roomPresence.get(roomKey);
  if (!members) return [];
  return [...members.values()].map((p) => ({
    socketId: p.socketId,
    userId: p.userId,
    name: p.name,
    avatarUrl: p.avatarUrl,
    color: p.color,
    role: normalizeCollabRole(p.role) || p.role
  }));
};

const fetchSafePublicProfile = async (userId) => {
  const cached = profileCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.profile;
  }

  try {
    const user = await clerkClient.users.getUser(userId);
    const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
    const safeName = fullName || user.username || user.firstName || "Collaborator";
    const profile = {
      userId,
      name: String(safeName).slice(0, 60),
      avatarUrl: typeof user.imageUrl === "string" ? user.imageUrl : ""
    };
    profileCache.set(userId, { profile, expiresAt: Date.now() + PROFILE_CACHE_TTL_MS });
    return profile;
  } catch (error) {
    console.warn("[CollabSocket] profile lookup failed:", error?.code || error?.name || "UNKNOWN_ERROR");
    return {
      userId,
      name: "Collaborator",
      avatarUrl: ""
    };
  }
};

const removeSocketFromRoom = (io, socket, roomKey) => {
  const members = roomPresence.get(roomKey);
  if (!members || !members.has(socket.id)) return;

  members.delete(socket.id);
  const workflowId = roomKey.startsWith("workflow:") ? roomKey.slice("workflow:".length) : roomKey;

  if (members.size === 0) {
    roomPresence.delete(roomKey);
  } else {
    io.to(roomKey).emit("presence-update", {
      workflowId,
      participants: getParticipantsList(roomKey)
    });
  }

  io.to(roomKey).emit("cursor-remove", {
    workflowId,
    socketId: socket.id
  });
};

const sanitizeNodeUpdateData = (data) => {
  if (!data || typeof data !== "object") return null;
  const safe = {};
  if (typeof data.label === "string") safe.label = data.label.trim().slice(0, 160);
  if (typeof data.details === "string") safe.details = data.details.trim().slice(0, 2000);
  if (Array.isArray(data.features)) {
    safe.features = data.features
      .filter((item) => typeof item === "string" && item.trim())
      .map((item) => item.trim().slice(0, 300))
      .slice(0, 40);
  }
  if (typeof data.phaseId === "string") safe.phaseId = data.phaseId.slice(0, 120);
  if (typeof data.taskId === "string") safe.taskId = data.taskId.slice(0, 120);
  return Object.keys(safe).length > 0 ? safe : null;
};

/**
 * Validates room membership and edit permission without silent drops.
 * Logs exact drop reason and emits 'collab-error' + 'permission-denied' when blocked.
 */
const checkCanEditInRoom = (socket, roomKey, action) => {
  if (!socket.rooms.has(roomKey)) {
    console.warn(`[Collab DROP] reason=not_in_room action=${action} socketId=${socket.id} roomKey=${roomKey} role=none`);
    socket.emit("collab-error", {
      action,
      code: "NOT_IN_ROOM",
      message: "Socket is not joined to this collaboration room. Reconnecting..."
    });
    return { allowed: false, role: null };
  }

  const member = roomPresence.get(roomKey)?.get(socket.id);
  const rawRole = member?.role;
  const normalizedRole = normalizeCollabRole(rawRole);

  if (!member || !normalizedRole) {
    console.warn(`[Collab DROP] reason=missing_presence action=${action} socketId=${socket.id} roomKey=${roomKey} role=${String(rawRole || "none")}`);
    socket.emit("collab-error", {
      action,
      code: "MISSING_PRESENCE",
      message: "Collaboration session expired. Rejoining room..."
    });
    return { allowed: false, role: null };
  }

  if (!EDITABLE_ROLES.has(normalizedRole) && !EDITABLE_ROLES.has(String(rawRole || "").toLowerCase())) {
    console.warn(`[Collab DROP] reason=insufficient_role action=${action} socketId=${socket.id} roomKey=${roomKey} role=${normalizedRole}`);
    socket.emit("permission-denied", { action, role: normalizedRole });
    socket.emit("collab-error", {
      action,
      code: "FORBIDDEN",
      message: "View-only collaborators cannot modify this canvas."
    });
    return { allowed: false, role: normalizedRole };
  }

  return { allowed: true, role: normalizedRole };
};

/**
 * Immediately disconnects all non-owner sockets from a workflow room when access
 * is set to private or the invite token is rotated.
 */
export const revokeRoomGuests = (workflowId, { ownerId, reason = "revoked" } = {}) => {
  if (!activeIo || !isValidUuid(workflowId)) return 0;

  const cleanWorkflowId = normalizeWorkflowId(workflowId);
  const roomKey = getRoomKey(cleanWorkflowId);
  const members = roomPresence.get(roomKey);
  if (!members) return 0;

  let kickedCount = 0;
  const toKick = [];
  for (const [socketId, member] of members.entries()) {
    const role = normalizeCollabRole(member.role);
    if (role !== "owner" && member.userId !== ownerId) {
      toKick.push(socketId);
    }
  }

  for (const socketId of toKick) {
    const targetSocket = activeIo.sockets.sockets.get(socketId);
    if (targetSocket) {
      targetSocket.emit("room-revoked", {
        workflowId: cleanWorkflowId,
        reason,
        message: reason === "private"
          ? "The owner made this workflow private."
          : "This invite link was revoked by the owner."
      });
      targetSocket.leave(roomKey);
    }
    members.delete(socketId);
    activeIo.to(roomKey).emit("cursor-remove", { workflowId: cleanWorkflowId, socketId });
    kickedCount += 1;
  }

  if (members.size === 0) {
    roomPresence.delete(roomKey);
  } else if (kickedCount > 0) {
    activeIo.to(roomKey).emit("presence-update", {
      workflowId: cleanWorkflowId,
      participants: getParticipantsList(roomKey)
    });
  }

  console.log(`[Collab] Revoked room=${roomKey} reason=${reason} kicked=${kickedCount}`);
  return kickedCount;
};

export const getRoomLiveCount = (workflowId) => {
  if (!isValidUuid(workflowId)) return 0;
  const members = roomPresence.get(getRoomKey(workflowId));
  return members ? members.size : 0;
};

/**
 * Broadcasts authoritative REST saves to all other sockets in the room, including
 * the saved workflowData so peers never need a manual refresh.
 */
export const emitWorkflowSavedToRoom = (
  workflowId,
  { version, savedBy, workflowData = null, excludeSocketId = null } = {}
) => {
  if (!activeIo || !isValidUuid(workflowId)) return;
  const cleanWorkflowId = normalizeWorkflowId(workflowId);
  const roomKey = getRoomKey(cleanWorkflowId);
  const emitter = excludeSocketId
    ? activeIo.to(roomKey).except(excludeSocketId)
    : activeIo.to(roomKey);

  const payload = {
    workflowId: cleanWorkflowId,
    version,
    savedBy: typeof savedBy === "string" ? savedBy.slice(0, 60) : "Collaborator",
    actorName: typeof savedBy === "string" ? savedBy.slice(0, 60) : "Collaborator",
    ...(workflowData ? { workflowData } : {}),
    timestamp: Date.now()
  };

  console.log(`[Collab EMIT] workflow-saved room=${roomKey} version=${version}`);
  emitter.emit("workflow-saved", payload);
  if (workflowData) {
    console.log(`[Collab EMIT] workflow-synced room=${roomKey} version=${version}`);
    emitter.emit("workflow-synced", payload);
  }
};

export const attachCollabSocket = (
  httpServer,
  {
    allowedOrigins = ["http://localhost:5173", "http://localhost:3000"],
    verifyJwt = (token) =>
      verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY?.trim() }),
    loadUserProfile = fetchSafePublicProfile,
    resolveAccess = resolveWorkflowAccess
  } = {}
) => {
  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        const cleanOrigin = origin ? origin.replace(/\/$/, "") : origin;
        if (
          !cleanOrigin ||
          allowedOrigins.includes(cleanOrigin) ||
          cleanOrigin.startsWith("http://localhost:")
        ) {
          callback(null, true);
        } else {
          callback(new Error("CORS origin blocked"));
        }
      },
      credentials: true
    },
    transports: ["websocket", "polling"]
  });

  activeIo = io;

  // Clerk JWT authentication middleware for every Socket.io connection
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== "string" || !token.trim()) {
      return next(new Error("Unauthorized"));
    }

    try {
      const payload = await verifyJwt(token.trim());
      const userId = payload?.sub || payload?.userId;
      if (!userId || typeof userId !== "string") {
        return next(new Error("Unauthorized"));
      }

      const profile = await loadUserProfile(userId);
      // Strictly expose only public display info — never email, tokens, or private metadata
      socket.user = {
        userId: profile.userId || userId,
        name: profile.name || "Collaborator",
        avatarUrl: profile.avatarUrl || "",
        color: pickUserColor(profile.userId || userId)
      };

      return next();
    } catch {
      return next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    socket.on("join-room", async ({ workflowId, inviteToken } = {}) => {
      if (!isValidUuid(workflowId)) {
        console.warn(`[Collab DROP] reason=invalid_workflow_id action=join-room socketId=${socket.id} workflowId=${String(workflowId || "")}`);
        socket.emit("room-error", {
          code: "INVALID_WORKFLOW_ID",
          message: "Invalid workflow room identifier."
        });
        return;
      }

      const cleanWorkflowId = normalizeWorkflowId(workflowId);
      const roomKey = getRoomKey(cleanWorkflowId);

      try {
        const access = await resolveAccess({
          workflowId: cleanWorkflowId,
          userId: socket.user.userId,
          inviteToken: typeof inviteToken === "string" ? inviteToken.trim() : ""
        });

        if (!access || access.notFound) {
          console.warn(`[Collab DROP] reason=not_found action=join-room socketId=${socket.id} roomKey=${roomKey}`);
          socket.emit("room-error", {
            code: "NOT_FOUND",
            message: "Workflow room not found."
          });
          return;
        }

        const normalizedRole = normalizeCollabRole(access.role);
        if (access.forbidden || !normalizedRole) {
          console.warn(`[Collab DROP] reason=forbidden action=join-room socketId=${socket.id} roomKey=${roomKey} role=${String(access.role || "none")}`);
          socket.emit("room-error", {
            code: "FORBIDDEN",
            message: "You do not have permission to join this workflow room."
          });
          return;
        }

        // Leave any prior workflow room this socket had joined
        for (const existingRoom of [...socket.rooms]) {
          if (existingRoom.startsWith("workflow:") && existingRoom !== roomKey) {
            removeSocketFromRoom(io, socket, existingRoom);
            socket.leave(existingRoom);
          }
        }

        await socket.join(roomKey);

        if (!roomPresence.has(roomKey)) {
          roomPresence.set(roomKey, new Map());
        }
        roomPresence.get(roomKey).set(socket.id, {
          socketId: socket.id,
          userId: socket.user.userId,
          name: socket.user.name,
          avatarUrl: socket.user.avatarUrl,
          color: socket.user.color,
          role: normalizedRole
        });

        const participants = getParticipantsList(roomKey);
        console.log(`[Collab] Joined room=${roomKey} role=${normalizedRole} members=${participants.length}`);

        // Record non-owner room membership with the verified invite token so Shared Rooms stays accurate
        if (normalizedRole !== "owner" && typeof inviteToken === "string" && inviteToken.trim()) {
          sql.query(
            `INSERT INTO workflow_room_members (workflow_id, user_id, invite_token, last_joined_at)
             VALUES ($1, $2, $3, NOW())
             ON CONFLICT (workflow_id, user_id)
             DO UPDATE SET
               invite_token = EXCLUDED.invite_token,
               last_joined_at = NOW()`,
            [cleanWorkflowId, socket.user.userId, inviteToken.trim()]
          ).catch(() => {
            // Non-blocking: never fail live room join if history write is unavailable
          });
        }

        socket.emit("room-joined", {
          workflowId: cleanWorkflowId,
          role: normalizedRole,
          participants
        });

        socket.to(roomKey).emit("presence-update", {
          workflowId: cleanWorkflowId,
          participants
        });
      } catch (error) {
        console.error(`[Collab DROP] reason=exception action=join-room socketId=${socket.id} roomKey=${roomKey}`, error?.code || error?.name || "UNKNOWN_ERROR");
        socket.emit("room-error", {
          code: "ROOM_ERROR",
          message: "Could not join collaboration room right now."
        });
      }
    });

    socket.on("cursor-move", ({ workflowId, x, y } = {}) => {
      if (!isValidUuid(workflowId)) return;
      const cleanWorkflowId = normalizeWorkflowId(workflowId);
      const roomKey = getRoomKey(cleanWorkflowId);
      if (!socket.rooms.has(roomKey)) return;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;

      socket.volatile.to(roomKey).emit("cursor-update", {
        workflowId: cleanWorkflowId,
        socketId: socket.id,
        userId: socket.user.userId,
        name: socket.user.name,
        color: socket.user.color,
        x,
        y
      });
    });

    socket.on("node-move", ({ workflowId, nodeId, position } = {}) => {
      const cleanWorkflowId = normalizeWorkflowId(workflowId);
      const roomKey = getRoomKey(cleanWorkflowId);

      if (!isValidUuid(cleanWorkflowId) || typeof nodeId !== "string" || !nodeId.trim()) {
        console.warn(`[Collab DROP] reason=invalid_payload action=node-move socketId=${socket.id} roomKey=${roomKey}`);
        socket.emit("collab-error", { action: "node-move", code: "INVALID_PAYLOAD", message: "Invalid node move payload." });
        return;
      }

      const check = checkCanEditInRoom(socket, roomKey, "node-move");
      if (!check.allowed) return;

      if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) {
        console.warn(`[Collab DROP] reason=invalid_position action=node-move socketId=${socket.id} roomKey=${roomKey} role=${check.role}`);
        return;
      }

      console.log(`[Collab EMIT] node-moved room=${roomKey} nodeId=${nodeId}`);
      socket.to(roomKey).emit("node-moved", {
        workflowId: cleanWorkflowId,
        nodeId,
        position: { x: position.x, y: position.y },
        actorName: socket.user.name,
        timestamp: Date.now()
      });
    });

    socket.on("node-update", ({ workflowId, nodeId, data } = {}) => {
      const cleanWorkflowId = normalizeWorkflowId(workflowId);
      const roomKey = getRoomKey(cleanWorkflowId);

      if (!isValidUuid(cleanWorkflowId) || typeof nodeId !== "string" || !nodeId.trim()) {
        console.warn(`[Collab DROP] reason=invalid_payload action=node-update socketId=${socket.id} roomKey=${roomKey}`);
        socket.emit("collab-error", { action: "node-update", code: "INVALID_PAYLOAD", message: "Invalid node update payload." });
        return;
      }

      const check = checkCanEditInRoom(socket, roomKey, "node-update");
      if (!check.allowed) return;

      const safeData = sanitizeNodeUpdateData(data);
      if (!safeData) {
        console.warn(`[Collab DROP] reason=empty_data action=node-update socketId=${socket.id} roomKey=${roomKey} role=${check.role}`);
        return;
      }

      console.log(`[Collab EMIT] node-updated room=${roomKey} nodeId=${nodeId}`);
      socket.to(roomKey).emit("node-updated", {
        workflowId: cleanWorkflowId,
        nodeId,
        data: safeData,
        actorName: socket.user.name,
        timestamp: Date.now()
      });
    });

    socket.on("node-add", ({ workflowId, node, edge } = {}) => {
      const cleanWorkflowId = normalizeWorkflowId(workflowId);
      const roomKey = getRoomKey(cleanWorkflowId);

      if (!isValidUuid(cleanWorkflowId) || !node || typeof node.id !== "string") {
        console.warn(`[Collab DROP] reason=invalid_payload action=node-add socketId=${socket.id} roomKey=${roomKey}`);
        socket.emit("collab-error", { action: "node-add", code: "INVALID_PAYLOAD", message: "Invalid node add payload." });
        return;
      }

      const check = checkCanEditInRoom(socket, roomKey, "node-add");
      if (!check.allowed) return;

      console.log(`[Collab EMIT] node-added room=${roomKey} nodeId=${node.id}`);
      socket.to(roomKey).emit("node-added", {
        workflowId: cleanWorkflowId,
        node,
        edge: edge && typeof edge === "object" ? edge : null,
        actorName: socket.user.name,
        timestamp: Date.now()
      });
    });

    socket.on("node-delete", ({ workflowId, nodeId } = {}) => {
      const cleanWorkflowId = normalizeWorkflowId(workflowId);
      const roomKey = getRoomKey(cleanWorkflowId);

      if (!isValidUuid(cleanWorkflowId) || typeof nodeId !== "string" || !nodeId.trim()) {
        console.warn(`[Collab DROP] reason=invalid_payload action=node-delete socketId=${socket.id} roomKey=${roomKey}`);
        socket.emit("collab-error", { action: "node-delete", code: "INVALID_PAYLOAD", message: "Invalid node delete payload." });
        return;
      }

      const check = checkCanEditInRoom(socket, roomKey, "node-delete");
      if (!check.allowed) return;

      console.log(`[Collab EMIT] node-deleted room=${roomKey} nodeId=${nodeId}`);
      socket.to(roomKey).emit("node-deleted", {
        workflowId: cleanWorkflowId,
        nodeId,
        actorName: socket.user.name,
        timestamp: Date.now()
      });
    });

    socket.on("workflow-sync", ({ workflowId, nodes, edges, workflowData, direction, version } = {}) => {
      const cleanWorkflowId = normalizeWorkflowId(workflowId);
      const roomKey = getRoomKey(cleanWorkflowId);

      if (!isValidUuid(cleanWorkflowId)) {
        console.warn(`[Collab DROP] reason=invalid_workflow_id action=workflow-sync socketId=${socket.id} roomKey=${roomKey}`);
        return;
      }

      const check = checkCanEditInRoom(socket, roomKey, "workflow-sync");
      if (!check.allowed) return;

      console.log(`[Collab EMIT] workflow-synced room=${roomKey} nodes=${Array.isArray(nodes) ? nodes.length : 0} version=${version ?? "—"}`);
      socket.to(roomKey).emit("workflow-synced", {
        workflowId: cleanWorkflowId,
        ...(Array.isArray(nodes) ? { nodes } : {}),
        ...(Array.isArray(edges) ? { edges } : {}),
        ...(workflowData && typeof workflowData === "object" ? { workflowData } : {}),
        ...(direction === "vertical" || direction === "horizontal" ? { direction } : {}),
        ...(Number.isInteger(version) ? { version } : {}),
        actorName: socket.user.name,
        timestamp: Date.now()
      });
    });

    socket.on("workflow-saved", ({ workflowId, version, workflowData } = {}) => {
      const cleanWorkflowId = normalizeWorkflowId(workflowId);
      const roomKey = getRoomKey(cleanWorkflowId);

      if (!isValidUuid(cleanWorkflowId)) {
        console.warn(`[Collab DROP] reason=invalid_workflow_id action=workflow-saved socketId=${socket.id} roomKey=${roomKey}`);
        return;
      }

      const check = checkCanEditInRoom(socket, roomKey, "workflow-saved");
      if (!check.allowed) return;

      if (!Number.isInteger(version) || version < 1) {
        console.warn(`[Collab DROP] reason=invalid_version action=workflow-saved socketId=${socket.id} roomKey=${roomKey}`);
        return;
      }

      console.log(`[Collab EMIT] workflow-saved room=${roomKey} version=${version}`);
      socket.to(roomKey).emit("workflow-saved", {
        workflowId: cleanWorkflowId,
        version,
        savedBy: socket.user.name,
        actorName: socket.user.name,
        ...(workflowData && typeof workflowData === "object" ? { workflowData } : {}),
        timestamp: Date.now()
      });
    });

    socket.on("disconnecting", () => {
      for (const roomKey of socket.rooms) {
        if (roomKey.startsWith("workflow:")) {
          removeSocketFromRoom(io, socket, roomKey);
        }
      }
    });
  });

  return io;
};
