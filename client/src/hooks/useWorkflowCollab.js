import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '@clerk/clerk-react';
import { API_BASE_URL } from '../config/api';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CURSOR_THROTTLE_MS = 50;
const NODE_MOVE_THROTTLE_MS = 40;
const CURSOR_PRUNE_MS = 10000;

/**
 * Real-time multiplayer collaboration hook backed by Socket.io + Clerk JWT auth.
 * Handles room join, presence, zoom-safe cursor coords, live canvas sync, and instant revocation.
 */
export function useWorkflowCollab({
  workflowId,
  inviteToken = '',
  enabled = false,
  onNodeMove,
  onNodeUpdate,
  onNodeAdd,
  onNodeDelete,
  onWorkflowSaved,
  onPermissionDenied
}) {
  const { getToken, isSignedIn } = useAuth();
  const socketRef = useRef(null);
  const callbacksRef = useRef({
    onNodeMove,
    onNodeUpdate,
    onNodeAdd,
    onNodeDelete,
    onWorkflowSaved,
    onPermissionDenied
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
    callbacksRef.current = {
      onNodeMove,
      onNodeUpdate,
      onNodeAdd,
      onNodeDelete,
      onWorkflowSaved,
      onPermissionDenied
    };
  }, [onNodeMove, onNodeUpdate, onNodeAdd, onNodeDelete, onWorkflowSaved, onPermissionDenied]);

  const isValidRoom = Boolean(
    enabled &&
    isSignedIn &&
    typeof workflowId === 'string' &&
    UUID_REGEX.test(workflowId.trim())
  );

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
      setParticipants([]);
      setRemoteCursors({});
      setRevokedError(null);
      setRoomError(null);
      return undefined;
    }

    const cleanWorkflowId = workflowId.trim();
    const cleanInvite = typeof inviteToken === 'string' ? inviteToken.trim() : '';
    const pendingMoves = pendingNodeMovesRef.current;

    setRevokedError(null);
    setRoomError(null);

    const socket = io(API_BASE_URL, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 8,
      reconnectionDelay: 1000,
      auth: async (cb) => {
        try {
          const token = await getToken();
          cb({ token: token || '' });
        } catch {
          cb({ token: '' });
        }
      }
    });

    socketRef.current = socket;

    const handleConnect = () => {
      setConnected(true);
      setSocketId(socket.id || null);
      socket.emit('join-room', {
        workflowId: cleanWorkflowId,
        inviteToken: cleanInvite
      });
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handleConnectError = () => {
      setConnected(false);
    };

    const handleRoomJoined = (payload) => {
      if (payload?.workflowId !== cleanWorkflowId) return;
      setRole(payload.role || null);
      setParticipants(Array.isArray(payload.participants) ? payload.participants : []);
      setRoomError(null);
      setRevokedError(null);
    };

    const handlePresenceUpdate = (payload) => {
      if (payload?.workflowId !== cleanWorkflowId) return;
      setParticipants(Array.isArray(payload.participants) ? payload.participants : []);
    };

    const handleCursorUpdate = (payload) => {
      if (payload?.workflowId !== cleanWorkflowId || !payload?.socketId) return;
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

    const handleNodeMove = (payload) => {
      if (payload?.workflowId !== cleanWorkflowId) return;
      callbacksRef.current.onNodeMove?.(payload);
    };

    const handleNodeUpdate = (payload) => {
      if (payload?.workflowId !== cleanWorkflowId) return;
      callbacksRef.current.onNodeUpdate?.(payload);
    };

    const handleNodeAdd = (payload) => {
      if (payload?.workflowId !== cleanWorkflowId) return;
      callbacksRef.current.onNodeAdd?.(payload);
    };

    const handleNodeDelete = (payload) => {
      if (payload?.workflowId !== cleanWorkflowId) return;
      callbacksRef.current.onNodeDelete?.(payload);
    };

    const handleWorkflowSaved = (payload) => {
      if (payload?.workflowId !== cleanWorkflowId) return;
      callbacksRef.current.onWorkflowSaved?.(payload);
    };

    const handleRoomRevoked = (payload) => {
      if (payload?.workflowId && payload.workflowId !== cleanWorkflowId) return;
      setRevokedError(
        payload?.message || 'This invite link was revoked by the owner.'
      );
      setParticipants([]);
      setRemoteCursors({});
      setRole(null);
    };

    const handleRoomError = (payload) => {
      setRoomError(payload?.message || 'Unable to join collaboration room.');
    };

    const handlePermissionDenied = (payload) => {
      callbacksRef.current.onPermissionDenied?.(payload);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('room-joined', handleRoomJoined);
    socket.on('presence-update', handlePresenceUpdate);
    socket.on('cursor-update', handleCursorUpdate);
    socket.on('cursor-remove', handleCursorRemove);
    socket.on('node-move', handleNodeMove);
    socket.on('node-update', handleNodeUpdate);
    socket.on('node-add', handleNodeAdd);
    socket.on('node-delete', handleNodeDelete);
    socket.on('workflow-saved', handleWorkflowSaved);
    socket.on('room-revoked', handleRoomRevoked);
    socket.on('room-error', handleRoomError);
    socket.on('permission-denied', handlePermissionDenied);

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
      socket.off('node-move', handleNodeMove);
      socket.off('node-update', handleNodeUpdate);
      socket.off('node-add', handleNodeAdd);
      socket.off('node-delete', handleNodeDelete);
      socket.off('workflow-saved', handleWorkflowSaved);
      socket.off('room-revoked', handleRoomRevoked);
      socket.off('room-error', handleRoomError);
      socket.off('permission-denied', handlePermissionDenied);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [getToken, inviteToken, isValidRoom, workflowId]);

  const emitCursorMove = useCallback(
    (x, y) => {
      const socket = socketRef.current;
      if (!socket?.connected || !isValidRoom || revokedError) return;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;

      const now = Date.now();
      if (now - lastCursorSentRef.current < CURSOR_THROTTLE_MS) return;
      lastCursorSentRef.current = now;

      socket.volatile.emit('cursor-move', {
        workflowId: workflowId.trim(),
        x,
        y
      });
    },
    [isValidRoom, revokedError, workflowId]
  );

  const flushNodeMoves = useCallback(() => {
    nodeMoveFlushTimerRef.current = null;
    const socket = socketRef.current;
    if (!socket?.connected || !isValidRoom || revokedError) {
      pendingNodeMovesRef.current.clear();
      return;
    }

    const cleanWorkflowId = workflowId.trim();
    for (const [nodeId, position] of pendingNodeMovesRef.current.entries()) {
      socket.emit('node-move', {
        workflowId: cleanWorkflowId,
        nodeId,
        position
      });
    }
    pendingNodeMovesRef.current.clear();
  }, [isValidRoom, revokedError, workflowId]);

  const emitNodeMove = useCallback(
    (nodeId, position) => {
      const socket = socketRef.current;
      if (!socket?.connected || !isValidRoom || revokedError) return;
      if (role !== 'owner' && role !== 'editor') return;
      if (!nodeId || !position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) {
        return;
      }

      pendingNodeMovesRef.current.set(nodeId, { x: position.x, y: position.y });
      if (!nodeMoveFlushTimerRef.current) {
        nodeMoveFlushTimerRef.current = setTimeout(flushNodeMoves, NODE_MOVE_THROTTLE_MS);
      }
    },
    [flushNodeMoves, isValidRoom, revokedError, role]
  );

  const emitNodeUpdate = useCallback(
    (nodeId, data) => {
      const socket = socketRef.current;
      if (!socket?.connected || !isValidRoom || revokedError) return;
      if (role !== 'owner' && role !== 'editor') return;
      if (!nodeId || !data) return;

      socket.emit('node-update', {
        workflowId: workflowId.trim(),
        nodeId,
        data
      });
    },
    [isValidRoom, revokedError, role, workflowId]
  );

  const emitNodeAdd = useCallback(
    (node, edge = null) => {
      const socket = socketRef.current;
      if (!socket?.connected || !isValidRoom || revokedError) return;
      if (role !== 'owner' && role !== 'editor') return;
      if (!node?.id) return;

      socket.emit('node-add', {
        workflowId: workflowId.trim(),
        node,
        edge
      });
    },
    [isValidRoom, revokedError, role, workflowId]
  );

  const emitNodeDelete = useCallback(
    (nodeId) => {
      const socket = socketRef.current;
      if (!socket?.connected || !isValidRoom || revokedError) return;
      if (role !== 'owner' && role !== 'editor') return;
      if (!nodeId) return;

      socket.emit('node-delete', {
        workflowId: workflowId.trim(),
        nodeId
      });
    },
    [isValidRoom, revokedError, role, workflowId]
  );

  const emitWorkflowSaved = useCallback(
    (version) => {
      const socket = socketRef.current;
      if (!socket?.connected || !isValidRoom || revokedError) return;
      if (role !== 'owner' && role !== 'editor') return;
      if (!Number.isInteger(version) || version < 1) return;

      socket.emit('workflow-saved', {
        workflowId: workflowId.trim(),
        version
      });
    },
    [isValidRoom, revokedError, role, workflowId]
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
    emitWorkflowSaved
  };
}
