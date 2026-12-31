import sql from "../configs/db.js";
import { ensureDbReady, requirePersistentDatabase } from "../services/dbHelper.js";
import { logUserActivity, resolveModuleFromPath } from "../services/activityLogger.js";

export const DEFAULT_STARTER_CREDITS = 10;

export const CREDIT_COSTS = {
  workflow: 2,
  image: 2,
  removeBackground: 2,
  chat: 1,
  resume: 1
};

const executeQuery = (text, params, queryFn) => {
  if (queryFn) return queryFn(text, params);
  return sql.query(text, params);
};

export const ensureUserCredits = async (userId, queryFn) => {
  await executeQuery(
    `INSERT INTO user_credits (user_id, credits, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (user_id) DO NOTHING`,
    [userId, DEFAULT_STARTER_CREDITS],
    queryFn
  );
};

export const createRequireCredits = (
  cost,
  {
    prepareDb = async () => {
      await ensureDbReady();
      requirePersistentDatabase();
    },
    queryFn
  } = {}
) => {
  if (!Number.isInteger(cost) || cost <= 0) {
    throw new RangeError("Credit cost must be a positive integer.");
  }

  return async (req, res, next) => {
    const { userId } = req;
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized",
        message: "Unauthorized"
      });
    }

    try {
      await prepareDb();
      await ensureUserCredits(userId, queryFn);

      const rows = await executeQuery(
        `UPDATE user_credits
         SET credits = credits - $1, updated_at = NOW()
         WHERE user_id = $2 AND credits >= $1
         RETURNING credits`,
        [cost, userId],
        queryFn
      );

      if (!rows[0]) {
        res.set("X-Credits-Remaining", "0");
        logUserActivity({
          userId,
          userEmail: req.userEmail,
          userName: req.userName,
          module: resolveModuleFromPath(req.originalUrl || req.path),
          action: "Blocked due to insufficient credits",
          metadata: { requiredCredits: cost },
          status: "failed"
        });
        return res.status(402).json({
          success: false,
          error: "Insufficient credits",
          message: "Insufficient credits"
        });
      }

      const remaining = Number(rows[0].credits);
      req.creditsRemaining = remaining;
      res.set("X-Credits-Remaining", String(remaining));
      return next();
    } catch (error) {
      const isDbUnavailable = error?.code === "DATABASE_UNAVAILABLE";
      console.error(
        "requireCredits failed:",
        error?.code || error?.name || "UNKNOWN_ERROR"
      );
      return res.status(isDbUnavailable ? 503 : 500).json({
        success: false,
        error: isDbUnavailable
          ? "Credits service is temporarily unavailable."
          : "Could not verify credit balance.",
        message: isDbUnavailable
          ? "Credits service is temporarily unavailable."
          : "Could not verify credit balance."
      });
    }
  };
};

export const requireCredits = (cost) => createRequireCredits(cost);

export const createGetCreditsHandler = ({
  prepareDb = async () => {
    await ensureDbReady();
    requirePersistentDatabase();
  },
  queryFn
} = {}) => async (req, res) => {
  const { userId } = req;
  if (!userId) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized",
      message: "Unauthorized"
    });
  }

  try {
    await prepareDb();
    await ensureUserCredits(userId, queryFn);

    const rows = await executeQuery(
      `SELECT credits, updated_at
       FROM user_credits
       WHERE user_id = $1`,
      [userId],
      queryFn
    );

    const record = rows[0] || { credits: DEFAULT_STARTER_CREDITS, updated_at: new Date().toISOString() };
    res.set("X-Credits-Remaining", String(record.credits));
    return res.status(200).json({
      success: true,
      credits: Number(record.credits),
      updated_at: record.updated_at
    });
  } catch (error) {
    const isDbUnavailable = error?.code === "DATABASE_UNAVAILABLE";
    console.error(
      "getCredits failed:",
      error?.code || error?.name || "UNKNOWN_ERROR"
    );
    return res.status(isDbUnavailable ? 503 : 500).json({
      success: false,
      error: isDbUnavailable
        ? "Credits service is temporarily unavailable."
        : "Could not fetch credit balance.",
      message: isDbUnavailable
        ? "Credits service is temporarily unavailable."
        : "Could not fetch credit balance."
    });
  }
};

export const getCredits = createGetCreditsHandler();
