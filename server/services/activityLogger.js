import sql from "../configs/db.js";

const VALID_STATUSES = new Set(["success", "failed", "rate_limited"]);

const clipText = (value, max = 280) => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (!trimmed) return null;
  return trimmed.length > max ? `${trimmed.slice(0, max - 3)}...` : trimmed;
};

/**
 * Non-blocking activity logger. Always swallows errors so user requests never fail
 * due to telemetry or DB hiccups.
 */
export const logUserActivity = async ({
  userId,
  userEmail = null,
  userName = null,
  module,
  action,
  metadata = {},
  status = "success"
}) => {
  try {
    if (
      process.env.NODE_ENV === "test" ||
      !userId ||
      !module ||
      !action ||
      typeof sql?.query !== "function"
    ) {
      return;
    }
    const safeStatus = VALID_STATUSES.has(status) ? status : "success";
    const safeMetadata = metadata && typeof metadata === "object" ? metadata : {};

    await sql.query(
      `INSERT INTO activity_logs (user_id, user_email, user_name, module, action, metadata, status)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)`,
      [
        String(userId),
        clipText(userEmail, 255),
        clipText(userName, 160),
        String(module).slice(0, 64),
        clipText(String(action), 220) || String(module),
        JSON.stringify(safeMetadata),
        safeStatus
      ]
    );
  } catch (error) {
    console.warn(
      "[ActivityLog] non-blocking write skipped:",
      error?.code || error?.name || "UNKNOWN_ERROR"
    );
  }
};

/**
 * Persists a completed AI chat exchange in Neon PostgreSQL so admins can audit threads.
 * Non-blocking by design.
 */
export const saveChatMessage = async ({
  userId,
  userEmail = null,
  userName = null,
  prompt,
  response,
  provider = null
}) => {
  try {
    if (
      process.env.NODE_ENV === "test" ||
      !userId ||
      !prompt ||
      !response ||
      typeof sql?.query !== "function"
    ) {
      return null;
    }

    const rows = await sql.query(
      `INSERT INTO chat_messages (user_id, user_email, user_name, prompt, response, provider)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, created_at`,
      [
        String(userId),
        clipText(userEmail, 255),
        clipText(userName, 160),
        String(prompt),
        String(response),
        clipText(provider, 64)
      ]
    );

    return rows[0] || null;
  } catch (error) {
    console.warn(
      "[ChatMessage] non-blocking save skipped:",
      error?.code || error?.name || "UNKNOWN_ERROR"
    );
    return null;
  }
};

/**
 * Derives a compact activity module name from a request path.
 */
export const resolveModuleFromPath = (pathValue = "") => {
  const path = String(pathValue).toLowerCase();
  if (path.includes("workflow") || path.includes("analyze/repo")) return "codeflow";
  if (path.includes("chat")) return "chat";
  if (path.includes("review-resume")) return "resume_review";
  if (path.includes("generate-resume") || path.includes("modify-resume")) return "resume_builder";
  if (path.includes("generate-image")) return "image_gen";
  if (path.includes("remove-background")) return "bg_remove";
  if (path.includes("blog")) return "blog";
  if (path.includes("razorpay") || path.includes("payment")) return "payment";
  return "auth";
};
