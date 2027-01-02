import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '@clerk/clerk-react';
import { API_BASE_URL } from '../config/api';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CURSOR_THROTTLE_MS = 50;
const NODE_MOVE_THROTTLE_MS = 40;
const CURSOR_PRUNE_MS = 10000;

const normalizeId = (value) => String(value || '').trim().toLowerCase();
const normalizeRole = (role) => {
  const clean = String(role || '').trim().toLowerCase();
  if (clean === 'owner') return 'owner';
  if (clean === 'editor' || clean === 'edit') return 'editor';
  if (clean === 'viewer' || clean === 'view') return 'viewer';
  return null;
};
const isEditableRole = (role) => ['owner', 'editor', 'edit'].includes(String(role || '').toLowerCase());

/**
 * Real-time multiplayer collaboration hook backed by Socket.io + Clerk JWT auth.
 * Keeps stable refs for Clerk getToken/callbacks (StrictMode-safe), auto-rejoins on
 * every reconnect/transport upgrade, and logs concise diagnostics.
 */
export function useWorkflowCollab({
  workflowId,
  inviteToken = '',
  fallbackRole = null,
  enabled = false,
  onNodeMove,
  onNodeUpdate,
  onNodeAdd,
  onNodeDelete,
  onWorkflowSync,
  onWorkflowSaved,
  onPermissionDenied,
  onCollabError
}) {
  const { getToken, isSignedIn } = useAuth();
  const socketRef = useRef(null);
  const getTokenRef = useRef(getToken);
  const roleRef = useRef(normalizeRole(fallbackRole));
  const callbacksRef = useRef({
    onNodeMove,
    onNodeUpdate,
    onNodeAdd,
    onNodeDelete,
    onWorkflowSync,
    onWorkflowSaved,
    onPermissionDenied,
    onCollabError
  });
  const lastCursorSentRef = useRef(0);
  const pendingNodeMovesRef = useRef(new Map());
  const nodeMoveFlushTimerRef = useRef(null);

  const [connected, setConnected] = useState(false);
  const [socketId, setSocketId] = useState(null);
  const [role, setRole] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [remoteCursors, setRemoteCursors] = useState({});
  const [revokedError, setRevokedError] = useState(null);
  const [roomError, setRoomError] = useState(null);

  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  useEffect(() => {
    if (!role && fallbackRole) {
      roleRef.current = normalizeRole(fallbackRole);
    }
  }, [fallbackRole, role]);

  useEffect(() => {
    callbacksRef.current = {
      onNodeMove,
      onNodeUpdate,
      onNodeAdd,
      onNodeDelete,
      onWorkflowSync,
      onWorkflowSaved,
      onPermissionDenied,
      onCollabError
    };
  }, [
    onNodeMove,
    onNodeUpdate,
    onNodeAdd,
    onNodeDelete,
    onWorkflowSync,
    onWorkflowSaved,
    onPermissionDenied,
    onCollabError
  ]);

  const cleanWorkflowId = normalizeId(workflowId);
  const isValidRoom = Boolean(enabled && isSignedIn && UUID_REGEX.test(cleanWorkflowId));
  const roomKey = `workflow:${cleanWorkflowId}`;

  // Prune stale remote cursors inactive > 10s so disconnected/idle pointers don't linger
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setRemoteCursors((prev) => {
        let changed = false;
        const next = {};
        for (const [id, cursor] of Object.entries(prev)) {
          if (now - cursor.lastActive <= CURSOR_PRUNE_MS) {
            next[id] = cursor;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isValidRoom) {
      setConnected(false);
      setSocketId(null);
      setRole(null);
      roleRef.current = normalizeRole(fallbackRole);
      setParticipants([]);
      setRemoteCursors({});
      setRevokedError(null);
      setRoomError(null);
      return undefined;
    }

    const cleanInvite = typeof inviteToken === 'string' ? inviteToken.trim() : '';
    const pendingMoves = pendingNodeMovesRef.current;

    setRevokedError(null);
    setRoomError(null);

    const socket = io(API_BASE_URL, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      auth: async (cb) => {
        try {
          const token = await getTokenRef.current();
          cb({ token: token || '' });
        } catch {
          cb({ token: '' });
        }
      }
    });

    socketRef.current = socket;

    const emitJoin = () => {
      console.log(`[Collab EMIT] join-room room=${roomKey}`);
      socket.emit('join-room', {
        workflowId: cleanWorkflowId,
        inviteToken: cleanInvite
      });
    };

    const handleConnect = () => {
      setConnected(true);
      setSocketId(socket.id || null);
      emitJoin();
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handleConnectError = (err) => {
      setConnected(false);
      console.warn(`[Collab] connect_error room=${roomKey}:`, err?.message || 'unknown');
    };

    const handleRoomJoined = (payload) => {
      if (normalizeId(payload?.workflowId) !== cleanWorkflowId) return;
      const nextRole = normalizeRole(payload.role);
      const members = Array.isArray(payload.participants) ? payload.participants : [];
      roleRef.current = nextRole;
      setRole(nextRole);
      setParticipants(members);
      setRoomError(null);
      setRevokedError(null);
      console.log(`[Collab] Joined room=${roomKey} role=${nextRole} members=${members.length}`);
    };

    const handlePresenceUpdate = (payload) => {
      if (normalizeId(payload?.workflowId) !== cleanWorkflowId) return;
      setParticipants(Array.isArray(payload.participants) ? payload.participants : []);
    };

    const handleCursorUpdate = (payload) => {
      if (normalizeId(payload?.workflowId) !== cleanWorkflowId || !payload?.socketId) return;
      if (payload.socketId === socket.id) return;
      setRemoteCursors((prev) => ({
        ...prev,
        [payload.socketId]: {
          socketId: payload.socketId,
          userId: payload.userId,
          name: payload.name || 'Collaborator',
          color: payload.color || '#60a5fa',
          x: payload.x,
          y: payload.y,
          lastActive: Date.now()
        }
      }));
    };

    const handleCursorRemove = (payload) => {
      if (!payload?.socketId) return;
      setRemoteCursors((prev) => {
        if (!prev[payload.socketId]) return prev;
        const next = { ...prev };
        delete next[payload.socketId];
        return next;
      });
    };

    const handleNodeMoved = (payload) => {
      if (normalizeId(payload?.workflowId) !== cleanWorkflowId) return;
      console.log(`[Collab RECV] node-moved from=${payload.actorName || 'unknown'} nodeId=${payload.nodeId}`);
      callbacksRef.current.onNodeMove?.(payload);
    };

    const handleNodeUpdated = (payload) => {
      if (normalizeId(payload?.workflowId) !== cleanWorkflowId) return;
      console.log(`[Collab RECV] node-updated from=${payload.actorName || 'unknown'} nodeId=${payload.nodeId}`);
      callbacksRef.current.onNodeUpdate?.(payload);
    };

    const handleNodeAdded = (payload) => {
      if (normalizeId(payload?.workflowId) !== cleanWorkflowId) return;
      console.log(`[Collab RECV] node-added from=${payload.actorName || 'unknown'} nodeId=${payload.node?.id}`);
      callbacksRef.current.onNodeAdd?.(payload);
    };

    const handleNodeDeleted = (payload) => {
      if (normalizeId(payload?.workflowId) !== cleanWorkflowId) return;
      console.log(`[Collab RECV] node-deleted from=${payload.actorName || 'unknown'} nodeId=${payload.nodeId}`);
      callbacksRef.current.onNodeDelete?.(payload);
    };

    const handleWorkflowSynced = (payload) => {
      if (normalizeId(payload?.workflowId) !== cleanWorkflowId) return;
      console.log(`[Collab RECV] workflow-synced from=${payload.actorName || payload.savedBy || 'unknown'} version=${payload.version ?? '—'}`);
      callbacksRef.current.onWorkflowSync?.(payload);
    };

    const handleWorkflowSaved = (payload) => {
      if (normalizeId(payload?.workflowId) !== cleanWorkflowId) return;
      console.log(`[Collab RECV] workflow-saved from=${payload.savedBy || payload.actorName || 'unknown'} version=${payload.version}`);
      callbacksRef.current.onWorkflowSaved?.(payload);
    };

    const handleRoomRevoked = (payload) => {
      if (payload?.workflowId && normalizeId(payload.workflowId) !== cleanWorkflowId) return;
      setRevokedError(payload?.message || 'This invite link was revoked by the owner.');
      setParticipants([]);
      setRemoteCursors({});
      setRole(null);
      roleRef.current = null;
    };

    const handleRoomError = (payload) => {
      console.warn(`[Collab] room-error room=${roomKey}:`, payload?.code, payload?.message);
      setRoomError(payload?.message || 'Unable to join collaboration room.');
    };

    const handlePermissionDenied = (payload) => {
      callbacksRef.current.onPermissionDenied?.(payload);
    };

    const handleCollabError = (payload) => {
      console.warn(`[Collab] collab-error room=${roomKey}:`, payload?.code, payload?.action, payload?.message);
      if (payload?.code === 'NOT_IN_ROOM' || payload?.code === 'MISSING_PRESENCE') {
        emitJoin();
      }
      callbacksRef.current.onCollabError?.(payload);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('room-joined', handleRoomJoined);
    socket.on('presence-update', handlePresenceUpdate);
    socket.on('cursor-update', handleCursorUpdate);
    socket.on('cursor-remove', handleCursorRemove);
    socket.on('node-moved', handleNodeMoved);
    socket.on('node-updated', handleNodeUpdated);
    socket.on('node-added', handleNodeAdded);
    socket.on('node-deleted', handleNodeDeleted);
    socket.on('workflow-synced', handleWorkflowSynced);
    socket.on('workflow-saved', handleWorkflowSaved);
    socket.on('room-revoked', handleRoomRevoked);
    socket.on('room-error', handleRoomError);
    socket.on('permission-denied', handlePermissionDenied);
    socket.on('collab-error', handleCollabError);

    // If transport is already connected synchronously (rare), join immediately
    if (socket.connected) {
      handleConnect();
    }

    return () => {
      if (nodeMoveFlushTimerRef.current) {
        clearTimeout(nodeMoveFlushTimerRef.current);
        nodeMoveFlushTimerRef.current = null;
      }
      pendingMoves.clear();

      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('room-joined', handleRoomJoined);
      socket.off('presence-update', handlePresenceUpdate);
      socket.off('cursor-update', handleCursorUpdate);
      socket.off('cursor-remove', handleCursorRemove);
      socket.off('node-moved', handleNodeMoved);
      socket.off('node-updated', handleNodeUpdated);
      socket.off('node-added', handleNodeAdded);
      socket.off('node-deleted', handleNodeDeleted);
      socket.off('workflow-synced', handleWorkflowSynced);
      socket.off('workflow-saved', handleWorkflowSaved);
      socket.off('room-revoked', handleRoomRevoked);
      socket.off('room-error', handleRoomError);
      socket.off('permission-denied', handlePermissionDenied);
      socket.off('collab-error', handleCollabError);
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [cleanWorkflowId, fallbackRole, inviteToken, isValidRoom, roomKey]);

  const canEmitEdit = useCallback(() => {
    const socket = socketRef.current;
    if (!socket?.connected || !isValidRoom || revokedError) return false;
    return isEditableRole(roleRef.current);
  }, [isValidRoom, revokedError]);

  const emitCursorMove = useCallback(
    (x, y) => {
      const socket = socketRef.current;
      if (!socket?.connected || !isValidRoom || revokedError) return;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;

      const now = Date.now();
      if (now - lastCursorSentRef.current < CURSOR_THROTTLE_MS) return;
      lastCursorSentRef.current = now;

      socket.volatile.emit('cursor-move', {
        workflowId: cleanWorkflowId,
        x,
        y
      });
    },
    [cleanWorkflowId, isValidRoom, revokedError]
  );

  const flushNodeMoves = useCallback(() => {
    nodeMoveFlushTimerRef.current = null;
    const socket = socketRef.current;
    if (!socket?.connected || !isValidRoom || revokedError || !isEditableRole(roleRef.current)) {
      pendingNodeMovesRef.current.clear();
      return;
    }

    for (const [nodeId, position] of pendingNodeMovesRef.current.entries()) {
      console.log(`[Collab EMIT] node-move room=${roomKey} nodeId=${nodeId}`);
      socket.emit('node-move', {
        workflowId: cleanWorkflowId,
        nodeId,
        position
      });
    }
    pendingNodeMovesRef.current.clear();
  }, [cleanWorkflowId, isValidRoom, revokedError, roomKey]);

  const emitNodeMove = useCallback(
    (nodeId, position) => {
      if (!canEmitEdit()) return;
      if (!nodeId || !position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) {
        return;
      }

      pendingNodeMovesRef.current.set(nodeId, { x: position.x, y: position.y });
      if (!nodeMoveFlushTimerRef.current) {
        nodeMoveFlushTimerRef.current = setTimeout(flushNodeMoves, NODE_MOVE_THROTTLE_MS);
      }
    },
    [canEmitEdit, flushNodeMoves]
  );

  const emitNodeUpdate = useCallback(
    (nodeId, data) => {
      if (!canEmitEdit() || !nodeId || !data) return;
      console.log(`[Collab EMIT] node-update room=${roomKey} nodeId=${nodeId}`);
      socketRef.current.emit('node-update', {
        workflowId: cleanWorkflowId,
        nodeId,
        data
      });
    },
    [canEmitEdit, cleanWorkflowId, roomKey]
  );

  const emitNodeAdd = useCallback(
    (node, edge = null) => {
      if (!canEmitEdit() || !node?.id) return;
      console.log(`[Collab EMIT] node-add room=${roomKey} nodeId=${node.id}`);
      socketRef.current.emit('node-add', {
        workflowId: cleanWorkflowId,
        node,
        edge
      });
    },
    [canEmitEdit, cleanWorkflowId, roomKey]
  );

  const emitNodeDelete = useCallback(
    (nodeId) => {
      if (!canEmitEdit() || !nodeId) return;
      console.log(`[Collab EMIT] node-delete room=${roomKey} nodeId=${nodeId}`);
      socketRef.current.emit('node-delete', {
        workflowId: cleanWorkflowId,
        nodeId
      });
    },
    [canEmitEdit, cleanWorkflowId, roomKey]
  );

  const emitWorkflowSync = useCallback(
    ({ nodes, edges, workflowData, direction, version } = {}) => {
      if (!canEmitEdit()) return;
      console.log(`[Collab EMIT] workflow-sync room=${roomKey} version=${version ?? '—'}`);
      socketRef.current.emit('workflow-sync', {
        workflowId: cleanWorkflowId,
        ...(Array.isArray(nodes) ? { nodes } : {}),
        ...(Array.isArray(edges) ? { edges } : {}),
        ...(workflowData && typeof workflowData === 'object' ? { workflowData } : {}),
        ...(direction === 'vertical' || direction === 'horizontal' ? { direction } : {}),
        ...(Number.isInteger(version) ? { version } : {})
      });
    },
    [canEmitEdit, cleanWorkflowId, roomKey]
  );

  const emitWorkflowSaved = useCallback(
    (version, workflowData = null) => {
      if (!canEmitEdit() || !Number.isInteger(version) || version < 1) return;
      console.log(`[Collab EMIT] workflow-saved room=${roomKey} version=${version}`);
      socketRef.current.emit('workflow-saved', {
        workflowId: cleanWorkflowId,
        version,
        ...(workflowData ? { workflowData } : {})
      });
    },
    [canEmitEdit, cleanWorkflowId, roomKey]
  );

  return {
    connected,
    socketId,
    role,
    participants,
    remoteCursors,
    revokedError,
    roomError,
    emitCursorMove,
    emitNodeMove,
    emitNodeUpdate,
    emitNodeAdd,
    emitNodeDelete,
    emitWorkflowSync,
    emitWorkflowSaved
  };
}
