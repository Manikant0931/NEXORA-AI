import sql from "../configs/db.js";
import { ensureDbReady, requirePersistentDatabase } from "../services/dbHelper.js";
import { workflowSchema } from "../schemas/workflow.schema.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isValidUuid = (value) =>
  typeof value === "string" && UUID_REGEX.test(value.trim());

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
      `SELECT id, title, prompt, version, updated_at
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

  try {
    await prepareDb();
    const rows = await executeParameterizedQuery(
      `UPDATE workflows
       SET workflow_data = $1::jsonb,
           title = $2,
           version = version + 1,
           updated_at = NOW()
       WHERE id = $3 AND user_id = $4
       RETURNING id, title, version, updated_at, workflow_data`,
      [JSON.stringify(parsed.data), requestedTitle, id.trim(), userId],
      queryFn
    );

    const updated = rows[0];
    if (!updated) {
      return res.status(404).json({ success: false, message: "Workflow not found." });
    }

    return res.status(200).json({
      success: true,
      workflow: updated
    });
  } catch (error) {
    return handleDatabaseError(res, error, "updateWorkflow");
  }
};

export const listWorkflows = createListWorkflowsHandler();
export const getWorkflowById = createGetWorkflowByIdHandler();
export const updateWorkflow = createUpdateWorkflowHandler();
export const deleteWorkflow = createDeleteWorkflowHandler();
