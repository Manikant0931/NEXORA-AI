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

const getRoomKey = (workflowId) => `workflow:${String(workflowId).trim()}`;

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
    role: p.role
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

const canEditInRoom = (socket, roomKey) => {
  if (!socket.rooms.has(roomKey)) return false;
  const member = roomPresence.get(roomKey)?.get(socket.id);
  if (!member) return false;
  return member.role === "owner" || member.role === "editor";
};

/**
 * Immediately disconnects all non-owner sockets from a workflow room when access
 * is set to private or the invite token is rotated.
 */
export const revokeRoomGuests = (workflowId, { ownerId, reason = "revoked" } = {}) => {
  if (!activeIo || !isValidUuid(workflowId)) return 0;

  const roomKey = getRoomKey(workflowId);
  const members = roomPresence.get(roomKey);
  if (!members) return 0;

  let kickedCount = 0;
  const toKick = [];
  for (const [socketId, member] of members.entries()) {
    if (member.role !== "owner" && member.userId !== ownerId) {
      toKick.push(socketId);
    }
  }

  for (const socketId of toKick) {
    const targetSocket = activeIo.sockets.sockets.get(socketId);
    if (targetSocket) {
      targetSocket.emit("room-revoked", {
        workflowId,
        reason,
        message: reason === "private"
          ? "The owner made this workflow private."
          : "This invite link was revoked by the owner."
      });
      targetSocket.leave(roomKey);
    }
    members.delete(socketId);
    activeIo.to(roomKey).emit("cursor-remove", { workflowId, socketId });
    kickedCount += 1;
  }

  if (members.size === 0) {
    roomPresence.delete(roomKey);
  } else if (kickedCount > 0) {
    activeIo.to(roomKey).emit("presence-update", {
      workflowId,
      participants: getParticipantsList(roomKey)
    });
  }

  return kickedCount;
};

export const getRoomLiveCount = (workflowId) => {
  if (!isValidUuid(workflowId)) return 0;
  const members = roomPresence.get(getRoomKey(workflowId));
  return members ? members.size : 0;
};

export const emitWorkflowSavedToRoom = (workflowId, { version, savedBy, excludeSocketId = null } = {}) => {
  if (!activeIo || !isValidUuid(workflowId)) return;
  const roomKey = getRoomKey(workflowId);
  const emitter = excludeSocketId
    ? activeIo.to(roomKey).except(excludeSocketId)
    : activeIo.to(roomKey);
  emitter.emit("workflow-saved", {
    workflowId,
    version,
    savedBy: typeof savedBy === "string" ? savedBy.slice(0, 60) : "Collaborator",
    timestamp: Date.now()
  });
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
        socket.emit("room-error", {
          code: "INVALID_WORKFLOW_ID",
          message: "Invalid workflow room identifier."
        });
        return;
      }

      try {
        const access = await resolveAccess({
          workflowId: workflowId.trim(),
          userId: socket.user.userId,
          inviteToken: typeof inviteToken === "string" ? inviteToken.trim() : ""
        });

        if (!access || access.notFound) {
          socket.emit("room-error", {
            code: "NOT_FOUND",
            message: "Workflow room not found."
          });
          return;
        }

        if (access.forbidden || !access.role) {
          socket.emit("room-error", {
            code: "FORBIDDEN",
            message: "You do not have permission to join this workflow room."
          });
          return;
        }

        const roomKey = getRoomKey(workflowId);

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
          role: access.role
        });

        const participants = getParticipantsList(roomKey);

        // Record non-owner room membership with the verified invite token so Shared Rooms stays accurate
        if (access.role !== "owner" && typeof inviteToken === "string" && inviteToken.trim()) {
          sql.query(
            `INSERT INTO workflow_room_members (workflow_id, user_id, invite_token, last_joined_at)
             VALUES ($1, $2, $3, NOW())
             ON CONFLICT (workflow_id, user_id)
             DO UPDATE SET
               invite_token = EXCLUDED.invite_token,
               last_joined_at = NOW()`,
            [workflowId.trim(), socket.user.userId, inviteToken.trim()]
          ).catch(() => {
            // Non-blocking: never fail live room join if history write is unavailable
          });
        }

        socket.emit("room-joined", {
          workflowId: workflowId.trim(),
          role: access.role,
          participants
        });

        socket.to(roomKey).emit("presence-update", {
          workflowId: workflowId.trim(),
          participants
        });
      } catch (error) {
        console.error("[CollabSocket] join-room failed:", error?.code || error?.name || "UNKNOWN_ERROR");
        socket.emit("room-error", {
          code: "ROOM_ERROR",
          message: "Could not join collaboration room right now."
        });
      }
    });

    socket.on("cursor-move", ({ workflowId, x, y } = {}) => {
      if (!isValidUuid(workflowId)) return;
      const roomKey = getRoomKey(workflowId);
      if (!socket.rooms.has(roomKey)) return;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;

      socket.volatile.to(roomKey).emit("cursor-update", {
        workflowId: workflowId.trim(),
        socketId: socket.id,
        userId: socket.user.userId,
        name: socket.user.name,
        color: socket.user.color,
        x,
        y
      });
    });

    socket.on("node-move", ({ workflowId, nodeId, position } = {}) => {
      if (!isValidUuid(workflowId) || typeof nodeId !== "string" || !nodeId.trim()) return;
      const roomKey = getRoomKey(workflowId);
      if (!canEditInRoom(socket, roomKey)) {
        socket.emit("permission-denied", { action: "node-move" });
        return;
      }
      if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return;

      socket.to(roomKey).emit("node-move", {
        workflowId: workflowId.trim(),
        nodeId,
        position: { x: position.x, y: position.y },
        actorName: socket.user.name,
        timestamp: Date.now()
      });
    });

    socket.on("node-update", ({ workflowId, nodeId, data } = {}) => {
      if (!isValidUuid(workflowId) || typeof nodeId !== "string" || !nodeId.trim()) return;
      const roomKey = getRoomKey(workflowId);
      if (!canEditInRoom(socket, roomKey)) {
        socket.emit("permission-denied", { action: "node-update" });
        return;
      }
      const safeData = sanitizeNodeUpdateData(data);
      if (!safeData) return;

      socket.to(roomKey).emit("node-update", {
        workflowId: workflowId.trim(),
        nodeId,
        data: safeData,
        actorName: socket.user.name,
        timestamp: Date.now()
      });
    });

    socket.on("node-add", ({ workflowId, node, edge } = {}) => {
      if (!isValidUuid(workflowId) || !node || typeof node.id !== "string") return;
      const roomKey = getRoomKey(workflowId);
      if (!canEditInRoom(socket, roomKey)) {
        socket.emit("permission-denied", { action: "node-add" });
        return;
      }

      socket.to(roomKey).emit("node-add", {
        workflowId: workflowId.trim(),
        node,
        edge: edge && typeof edge === "object" ? edge : null,
        actorName: socket.user.name,
        timestamp: Date.now()
      });
    });

    socket.on("node-delete", ({ workflowId, nodeId } = {}) => {
      if (!isValidUuid(workflowId) || typeof nodeId !== "string" || !nodeId.trim()) return;
      const roomKey = getRoomKey(workflowId);
      if (!canEditInRoom(socket, roomKey)) {
        socket.emit("permission-denied", { action: "node-delete" });
        return;
      }

      socket.to(roomKey).emit("node-delete", {
        workflowId: workflowId.trim(),
        nodeId,
        actorName: socket.user.name,
        timestamp: Date.now()
      });
    });

    socket.on("workflow-saved", ({ workflowId, version } = {}) => {
      if (!isValidUuid(workflowId)) return;
      const roomKey = getRoomKey(workflowId);
      if (!canEditInRoom(socket, roomKey)) return;
      if (!Number.isInteger(version) || version < 1) return;

      socket.to(roomKey).emit("workflow-saved", {
        workflowId: workflowId.trim(),
        version,
        savedBy: socket.user.name,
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
