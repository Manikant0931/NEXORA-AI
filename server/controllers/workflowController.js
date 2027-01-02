import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import sql from "../configs/db.js";
import { ensureDbReady, requirePersistentDatabase } from "../services/dbHelper.js";
import { workflowSchema } from "../schemas/workflow.schema.js";
import {
  revokeRoomGuests,
  emitWorkflowSavedToRoom,
  getRoomLiveCount
} from "../sockets/collabSocket.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const shareRequestSchema = z.object({
  accessRole: z.enum(["private", "view", "edit"]),
  rotateToken: z.boolean().optional()
});

export const isValidUuid = (value) =>
  typeof value === "string" && UUID_REGEX.test(value.trim());

const safeTokenEquals = (expected, provided) => {
  if (typeof expected !== "string" || typeof provided !== "string") return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
};

const getClientOrigin = () => {
  const firstEnv = (process.env.CLIENT_URL || "")
    .split(",")
    .map((url) => url.trim().replace(/\/$/, ""))
    .filter(Boolean)[0];
  return firstEnv || "http://localhost:5173";
};

const buildShareUrl = (workflowId, inviteToken) =>
  `${getClientOrigin()}/codeflow/${workflowId}?invite=${encodeURIComponent(inviteToken)}`;

const generateInviteToken = () => randomBytes(16).toString("hex");

export const deriveWorkflowTitle = (workflowData, prompt) => {
  const rootLabel =
    typeof workflowData?.root?.label === "string"
      ? workflowData.root.label.trim()
      : "";

  if (rootLabel && rootLabel.toLowerCase() !== "workflow") {
    return rootLabel.slice(0, 120);
  }

  const cleanPrompt = typeof prompt === "string" ? prompt.trim().replace(/\s+/g, " ") : "";
  if (cleanPrompt) {
    return cleanPrompt.length > 80 ? `${cleanPrompt.slice(0, 77)}...` : cleanPrompt;
  }

  return "Untitled Workflow";
};

const executeParameterizedQuery = (text, params, queryFn) => {
  if (queryFn) return queryFn(text, params);
  return sql.query(text, params);
};

export const saveWorkflowRecord = async (
  { userId, title, prompt, workflowData, version = 1 },
  queryFn
) => {
  const rows = await executeParameterizedQuery(
    `INSERT INTO workflows (user_id, title, prompt, workflow_data, version)
     VALUES ($1, $2, $3, $4::jsonb, $5)
     RETURNING id, title, prompt, version, created_at, updated_at`,
    [userId, title, prompt, JSON.stringify(workflowData), version],
    queryFn
  );

  return rows[0] || null;
};

/**
 * Resolves a caller's role ('owner' | 'editor' | 'viewer') for a workflow using
 * ownership or a constant-time verified invite token on a non-private share.
 */
export const resolveWorkflowAccess = async ({
  workflowId,
  userId,
  inviteToken = "",
  queryFn
}) => {
  if (!isValidUuid(workflowId) || !userId) {
    return { notFound: true };
  }

  const rows = await executeParameterizedQuery(
    `SELECT w.id, w.user_id, w.title, w.prompt, w.workflow_data, w.version, w.created_at, w.updated_at,
            s.access_role, s.invite_token
     FROM workflows w
     LEFT JOIN workflow_shares s ON s.workflow_id = w.id
     WHERE w.id = $1`,
    [workflowId.trim()],
    queryFn
  );

  const row = rows[0];
  if (!row) {
    return { notFound: true };
  }

  const safeWorkflow = {
    id: row.id,
    title: row.title,
    prompt: row.prompt,
    workflow_data: row.workflow_data,
    version: row.version,
    created_at: row.created_at,
    updated_at: row.updated_at
  };

  if (row.user_id === userId) {
    return {
      role: "owner",
      accessRole: row.access_role || "private",
      inviteToken: row.invite_token || null,
      workflow: safeWorkflow
    };
  }

  const cleanToken = typeof inviteToken === "string" ? inviteToken.trim() : "";
  if (
    row.access_role &&
    row.access_role !== "private" &&
    row.invite_token &&
    safeTokenEquals(row.invite_token, cleanToken)
  ) {
    return {
      role: row.access_role === "edit" ? "editor" : "viewer",
      accessRole: row.access_role,
      workflow: safeWorkflow
    };
  }

  return { forbidden: true };
};

const handleDatabaseError = (res, error, action) => {
  const isDbUnavailable = error?.code === "DATABASE_UNAVAILABLE";
  console.error(
    `${action} failed:`,
    error?.code || error?.name || "UNKNOWN_ERROR"
  );
  return res.status(isDbUnavailable ? 503 : 500).json({
    success: false,
    message: isDbUnavailable
      ? "Persistent storage is unavailable right now."
      : "Could not process workflow request."
  });
};

export const createListWorkflowsHandler = ({
  prepareDb = async () => {
    await ensureDbReady();
    requirePersistentDatabase();
  },
  queryFn
} = {}) => async (req, res) => {
  const { userId } = req;
  if (!userId) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  try {
    await prepareDb();
    const rows = await executeParameterizedQuery(
      `SELECT id, title, prompt, version, updated_at,
              (workflow_data ? 'repoAnalysis') AS is_repo_analysis,
              workflow_data->'repoAnalysis'->'repoMeta'->>'fullName' AS repo_full_name,
              workflow_data->'repoAnalysis'->'repoMeta'->>'branch' AS repo_branch,
              COALESCE((workflow_data->'repoAnalysis'->'metrics'->>'filesAnalyzed')::int, 0) AS files_analyzed,
              CASE
                WHEN jsonb_typeof(workflow_data->'repoAnalysis'->'routes') = 'array'
                THEN jsonb_array_length(workflow_data->'repoAnalysis'->'routes')
                ELSE 0
              END AS routes_count,
              CASE
                WHEN jsonb_typeof(workflow_data->'repoAnalysis'->'metrics'->'circularDependencies') = 'array'
                THEN jsonb_array_length(workflow_data->'repoAnalysis'->'metrics'->'circularDependencies')
                ELSE 0
              END AS circular_deps_count,
              (SELECT s.access_role FROM workflow_shares s WHERE s.workflow_id = workflows.id) AS access_role
       FROM workflows
       WHERE user_id = $1
       ORDER BY updated_at DESC`,
      [userId],
      queryFn
    );

    return res.status(200).json({
      success: true,
      workflows: rows
    });
  } catch (error) {
    return handleDatabaseError(res, error, "listWorkflows");
  }
};

export const createGetWorkflowByIdHandler = ({
  prepareDb = async () => {
    await ensureDbReady();
    requirePersistentDatabase();
  },
  queryFn
} = {}) => async (req, res) => {
  const { userId } = req;
  const { id } = req.params || {};

  if (!userId) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
  if (!isValidUuid(id)) {
    return res.status(404).json({ success: false, message: "Workflow not found." });
  }

  try {
    await prepareDb();
    const rows = await executeParameterizedQuery(
      `SELECT id, title, prompt, workflow_data, version, created_at, updated_at
       FROM workflows
       WHERE id = $1 AND user_id = $2`,
      [id.trim(), userId],
      queryFn
    );

    const workflow = rows[0];
    if (!workflow) {
      return res.status(404).json({ success: false, message: "Workflow not found." });
    }

    return res.status(200).json({
      success: true,
      workflow
    });
  } catch (error) {
    return handleDatabaseError(res, error, "getWorkflowById");
  }
};

export const createGetWorkflowAccessHandler = ({
  prepareDb = async () => {
    await ensureDbReady();
    requirePersistentDatabase();
  },
  queryFn
} = {}) => async (req, res) => {
  const { userId } = req;
  const { id } = req.params || {};
  const inviteToken = typeof req.query?.invite === "string" ? req.query.invite.trim() : "";

  if (!userId) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
  if (!isValidUuid(id)) {
    return res.status(404).json({ success: false, message: "Workflow not found." });
  }

  try {
    await prepareDb();
    const access = await resolveWorkflowAccess({
      workflowId: id.trim(),
      userId,
      inviteToken,
      queryFn
    });

    if (access.notFound) {
      return res.status(404).json({ success: false, message: "Workflow not found." });
    }
    if (access.forbidden) {
      return res.status(403).json({
        success: false,
        message: "This workflow is private or the invite link has been revoked."
      });
    }

    const payload = {
      success: true,
      role: access.role,
      accessRole: access.accessRole,
      workflow: access.workflow
    };

    if (access.role === "owner") {
      payload.inviteToken = access.inviteToken || null;
      payload.shareUrl = access.inviteToken
        ? buildShareUrl(id.trim(), access.inviteToken)
        : null;
    }

    return res.status(200).json(payload);
  } catch (error) {
    return handleDatabaseError(res, error, "getWorkflowAccess");
  }
};

export const createShareWorkflowHandler = ({
  prepareDb = async () => {
    await ensureDbReady();
    requirePersistentDatabase();
  },
  queryFn,
  revokeGuests = (wfId, opts) => revokeRoomGuests(wfId, opts)
} = {}) => async (req, res) => {
  const { userId } = req;
  const { id } = req.params || {};

  if (!userId) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
  if (!isValidUuid(id)) {
    return res.status(404).json({ success: false, message: "Workflow not found." });
  }

  const parsed = shareRequestSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid share settings. Choose 'private', 'view', or 'edit'."
    });
  }

  const { accessRole, rotateToken = false } = parsed.data;
  const workflowId = id.trim();

  try {
    await prepareDb();
    const ownerRows = await executeParameterizedQuery(
      `SELECT id FROM workflows WHERE id = $1 AND user_id = $2`,
      [workflowId, userId],
      queryFn
    );

    if (!ownerRows[0]) {
      return res.status(404).json({ success: false, message: "Workflow not found." });
    }

    const existingShareRows = await executeParameterizedQuery(
      `SELECT invite_token FROM workflow_shares WHERE workflow_id = $1`,
      [workflowId],
      queryFn
    );

    const existingToken = existingShareRows[0]?.invite_token || null;
    const inviteToken = rotateToken || !existingToken ? generateInviteToken() : existingToken;

    const upsertedRows = await executeParameterizedQuery(
      `INSERT INTO workflow_shares (workflow_id, owner_id, invite_token, access_role, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (workflow_id)
       DO UPDATE SET
         access_role = EXCLUDED.access_role,
         invite_token = EXCLUDED.invite_token,
         updated_at = NOW()
       RETURNING workflow_id, access_role, invite_token, updated_at`,
      [workflowId, userId, inviteToken, accessRole],
      queryFn
    );

    const share = upsertedRows[0];
    let kickedGuests = 0;
    if (accessRole === "private" || rotateToken) {
      kickedGuests = revokeGuests(workflowId, {
        ownerId: userId,
        reason: accessRole === "private" ? "private" : "rotated"
      });
    }

    return res.status(200).json({
      success: true,
      accessRole: share.access_role,
      inviteToken: share.invite_token,
      shareUrl: buildShareUrl(workflowId, share.invite_token),
      kickedGuests
    });
  } catch (error) {
    return handleDatabaseError(res, error, "shareWorkflow");
  }
};

export const createDeleteWorkflowHandler = ({
  prepareDb = async () => {
    await ensureDbReady();
    requirePersistentDatabase();
  },
  queryFn
} = {}) => async (req, res) => {
  const { userId } = req;
  const { id } = req.params || {};

  if (!userId) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
  if (!isValidUuid(id)) {
    return res.status(404).json({ success: false, message: "Workflow not found." });
  }

  try {
    await prepareDb();
    const rows = await executeParameterizedQuery(
      `DELETE FROM workflows
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [id.trim(), userId],
      queryFn
    );

    const deleted = rows[0];
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Workflow not found." });
    }

    return res.status(200).json({
      success: true,
      message: "Workflow deleted.",
      id: deleted.id
    });
  } catch (error) {
    return handleDatabaseError(res, error, "deleteWorkflow");
  }
};

export const createUpdateWorkflowHandler = ({
  prepareDb = async () => {
    await ensureDbReady();
    requirePersistentDatabase();
  },
  queryFn,
  emitSaved = (wfId, opts) => emitWorkflowSavedToRoom(wfId, opts)
} = {}) => async (req, res) => {
  const { userId } = req;
  const { id } = req.params || {};

  if (!userId) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
  if (!isValidUuid(id)) {
    return res.status(404).json({ success: false, message: "Workflow not found." });
  }

  const rawWorkflowData = req.body?.workflow_data;
  const parsed = workflowSchema.safeParse(rawWorkflowData);
  if (!parsed.success) {
    const details = parsed.error.flatten();
    console.error("updateWorkflow validation failed:", JSON.stringify(details));
    return res.status(422).json({
      success: false,
      error: "Invalid workflow structure",
      message: "Invalid workflow structure",
      details
    });
  }

  const requestedTitle =
    typeof req.body?.title === "string" && req.body.title.trim()
      ? req.body.title.trim().slice(0, 120)
      : deriveWorkflowTitle(parsed.data, "");

  const inviteTokenHeader = req.headers?.["x-invite-token"];
  const rawInviteToken =
    typeof inviteTokenHeader === "string"
      ? inviteTokenHeader
      : typeof req.body?.inviteToken === "string"
        ? req.body.inviteToken
        : "";
  const inviteToken = rawInviteToken.trim();
  const socketIdHeader = req.headers?.["x-socket-id"];
  const excludeSocketId = typeof socketIdHeader === "string" ? socketIdHeader.trim() : null;
  const savedBy = typeof req.body?.savedBy === "string" && req.body.savedBy.trim()
    ? req.body.savedBy.trim().slice(0, 60)
    : "Collaborator";

  const workflowId = id.trim();

  try {
    await prepareDb();

    // Preserve strict owner-only SQL query path when no invite token is provided
    if (!inviteToken) {
      const rows = await executeParameterizedQuery(
        `UPDATE workflows
         SET workflow_data = $1::jsonb,
             title = $2,
             version = version + 1,
             updated_at = NOW()
         WHERE id = $3 AND user_id = $4
         RETURNING id, title, version, updated_at, workflow_data`,
        [JSON.stringify(parsed.data), requestedTitle, workflowId, userId],
        queryFn
      );

      const updated = rows[0];
      if (!updated) {
        return res.status(404).json({ success: false, message: "Workflow not found." });
      }

      emitSaved(workflowId, {
        version: updated.version,
        savedBy,
        workflowData: updated.workflow_data,
        excludeSocketId
      });

      return res.status(200).json({
        success: true,
        workflow: updated
      });
    }

    // Collaborative save path verified via ownership or active edit invite token
    const access = await resolveWorkflowAccess({
      workflowId,
      userId,
      inviteToken,
      queryFn
    });

    if (access.notFound) {
      return res.status(404).json({ success: false, message: "Workflow not found." });
    }
    if (access.forbidden) {
      return res.status(403).json({
        success: false,
        message: "This workflow is private or the invite link has been revoked."
      });
    }
    if (access.role === "viewer") {
      return res.status(403).json({
        success: false,
        message: "View-only collaborators cannot save changes."
      });
    }

    const rows = await executeParameterizedQuery(
      `UPDATE workflows
       SET workflow_data = $1::jsonb,
           title = $2,
           version = version + 1,
           updated_at = NOW()
       WHERE id = $3
       RETURNING id, title, version, updated_at, workflow_data`,
      [JSON.stringify(parsed.data), requestedTitle, workflowId],
      queryFn
    );

    const updated = rows[0];
    if (!updated) {
      return res.status(404).json({ success: false, message: "Workflow not found." });
    }

    emitSaved(workflowId, {
      version: updated.version,
      savedBy,
      workflowData: updated.workflow_data,
      excludeSocketId
    });

    return res.status(200).json({
      success: true,
      workflow: updated
    });
  } catch (error) {
    return handleDatabaseError(res, error, "updateWorkflow");
  }
};

export const createListSharedRoomsHandler = ({
  prepareDb = async () => {
    await ensureDbReady();
    requirePersistentDatabase();
  },
  queryFn,
  liveCountFn = (wfId) => getRoomLiveCount(wfId)
} = {}) => async (req, res) => {
  const { userId } = req;
  if (!userId) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  try {
    await prepareDb();
    res.set?.("Cache-Control", "no-store");

    const sharedByMeRows = await executeParameterizedQuery(
      `SELECT w.id, w.title, w.version, w.updated_at,
              (w.workflow_data ? 'repoAnalysis') AS is_repo_analysis,
              w.workflow_data->'repoAnalysis'->'repoMeta'->>'fullName' AS repo_full_name,
              s.access_role, s.invite_token, s.updated_at AS share_updated_at
       FROM workflows w
       INNER JOIN workflow_shares s ON s.workflow_id = w.id
       WHERE w.user_id = $1 AND s.access_role != 'private'
       ORDER BY s.updated_at DESC, w.updated_at DESC`,
      [userId],
      queryFn
    );

    const joinedRows = await executeParameterizedQuery(
      `SELECT w.id, w.title, w.version, w.updated_at,
              (w.workflow_data ? 'repoAnalysis') AS is_repo_analysis,
              w.workflow_data->'repoAnalysis'->'repoMeta'->>'fullName' AS repo_full_name,
              s.access_role, s.invite_token, m.last_joined_at
       FROM workflow_room_members m
       INNER JOIN workflows w ON w.id = m.workflow_id
       INNER JOIN workflow_shares s ON s.workflow_id = w.id
       WHERE m.user_id = $1
         AND w.user_id != $1
         AND s.access_role != 'private'
         AND s.invite_token = m.invite_token
       ORDER BY m.last_joined_at DESC`,
      [userId],
      queryFn
    );

    const mapRoom = (row, roleType) => ({
      id: row.id,
      title: row.is_repo_analysis && row.repo_full_name ? row.repo_full_name : (row.title || "Untitled Workflow"),
      version: row.version ?? 1,
      is_repo_analysis: Boolean(row.is_repo_analysis),
      access_role: row.access_role,
      invite_token: row.invite_token,
      shareUrl: buildShareUrl(row.id, row.invite_token),
      updated_at: roleType === "joined" ? (row.last_joined_at || row.updated_at) : (row.share_updated_at || row.updated_at),
      liveCount: liveCountFn(row.id)
    });

    return res.status(200).json({
      success: true,
      sharedByMe: sharedByMeRows.map((row) => mapRoom(row, "owner")),
      joinedRooms: joinedRows.map((row) => mapRoom(row, "joined"))
    });
  } catch (error) {
    return handleDatabaseError(res, error, "listSharedRooms");
  }
};

export const listWorkflows = createListWorkflowsHandler();
export const listSharedRooms = createListSharedRoomsHandler();
export const getWorkflowById = createGetWorkflowByIdHandler();
export const getWorkflowAccess = createGetWorkflowAccessHandler();
export const shareWorkflow = createShareWorkflowHandler();
export const updateWorkflow = createUpdateWorkflowHandler();
export const deleteWorkflow = createDeleteWorkflowHandler();
