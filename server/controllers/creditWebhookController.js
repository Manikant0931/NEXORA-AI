import sql from "../configs/db.js";
import { ensureDbReady, requirePersistentDatabase } from "../services/dbHelper.js";
import { verifyWebhookSignature } from "../services/paymentUtils.js";
import { DEFAULT_STARTER_CREDITS } from "../middlewares/creditsMiddleware.js";
import { logUserActivity } from "../services/activityLogger.js";

const executeQuery = (text, params, queryFn) => {
  if (queryFn) return queryFn(text, params);
  return sql.query(text, params);
};

export const resolveCreditsToAdd = (paymentEntity) => {
  const notes = paymentEntity?.notes || {};
  const explicitCredits = Number(notes.credits);

  if (Number.isInteger(explicitCredits) && explicitCredits >= 1 && explicitCredits <= 10000) {
    return explicitCredits;
  }

  const planId = typeof notes.planId === "string" ? notes.planId.toLowerCase() : "";
  const amount = Number(paymentEntity?.amount || 0);

  if (planId === "executive" || amount >= 299900) return 100;
  if (planId === "professional" || amount >= 169900) return 50;
  return 10;
};

/**
 * Atomic, idempotent Razorpay credit top-up webhook handler.
 * Verifies x-razorpay-signature with HMAC-SHA256 + timingSafeEqual against the raw body,
 * then executes a single atomic PostgreSQL CTE transaction so duplicate payment_ids
 * can never add credits twice.
 */
export const createRazorpayCreditWebhookHandler = ({
  prepareDb = async () => {
    await ensureDbReady();
    requirePersistentDatabase();
  },
  queryFn,
  getWebhookSecret = () => process.env.RAZORPAY_WEBHOOK_SECRET
} = {}) => async (req, res) => {
  const webhookSecret = getWebhookSecret();
  if (!webhookSecret) {
    return res.status(503).json({
      success: false,
      error: "Razorpay webhook is not configured."
    });
  }

  const signature = typeof req.get === "function"
    ? req.get("x-razorpay-signature")
    : req.headers?.["x-razorpay-signature"];

  if (!Buffer.isBuffer(req.body) || !verifyWebhookSignature(req.body, signature, webhookSecret)) {
    return res.status(400).json({
      success: false,
      error: "Invalid webhook signature."
    });
  }

  let payload;
  try {
    payload = JSON.parse(req.body.toString("utf8"));
  } catch {
    return res.status(400).json({
      success: false,
      error: "Webhook payload is not valid JSON."
    });
  }

  if (payload?.event !== "payment.captured") {
    return res.status(200).json({
      success: true,
      status: "ignored"
    });
  }

  const paymentEntity = payload?.payload?.payment?.entity;
  const paymentId = paymentEntity?.id;
  const userId = paymentEntity?.notes?.userId || paymentEntity?.notes?.user_id;

  if (typeof paymentId !== "string" || !paymentId.trim() || typeof userId !== "string" || !userId.trim()) {
    return res.status(400).json({
      success: false,
      error: "Webhook payment id or notes.userId is missing."
    });
  }

  const cleanPaymentId = paymentId.trim();
  const cleanUserId = userId.trim();
  const creditsToAdd = resolveCreditsToAdd(paymentEntity);

  try {
    await prepareDb();

    // Single atomic CTE (implicit PostgreSQL transaction):
    // 1) Insert payment_id into processed_payments ON CONFLICT DO NOTHING
    // 2) Only when inserted returned a row, add credits to user_credits
    const rows = await executeQuery(
      `WITH inserted AS (
         INSERT INTO processed_payments (payment_id, user_id, credits_added)
         VALUES ($1, $2, $3)
         ON CONFLICT (payment_id) DO NOTHING
         RETURNING payment_id
       ),
       updated_credits AS (
         INSERT INTO user_credits (user_id, credits, updated_at)
         SELECT $2, $4 + $3, NOW()
         FROM inserted
         ON CONFLICT (user_id)
         DO UPDATE SET credits = user_credits.credits + $3, updated_at = NOW()
         RETURNING credits
       )
       SELECT
         (SELECT payment_id FROM inserted) AS processed_payment_id,
         (SELECT credits FROM updated_credits) AS new_balance`,
      [cleanPaymentId, cleanUserId, creditsToAdd, DEFAULT_STARTER_CREDITS],
      queryFn
    );

    const row = rows[0];
    if (!row?.processed_payment_id) {
      return res.status(200).json({
        success: true,
        status: "already_processed"
      });
    }

    logUserActivity({
      userId: cleanUserId,
      module: "payment",
      action: `Razorpay payment captured (+${creditsToAdd} credits)`,
      metadata: {
        paymentId: cleanPaymentId,
        creditsAdded: creditsToAdd,
        newBalance: Number(row.new_balance),
        amountPaise: Number(paymentEntity?.amount || 0)
      },
      status: "success"
    });

    return res.status(200).json({
      success: true,
      status: "processed",
      payment_id: cleanPaymentId,
      user_id: cleanUserId,
      credits_added: creditsToAdd,
      credits: Number(row.new_balance)
    });
  } catch (error) {
    const isDbUnavailable = error?.code === "DATABASE_UNAVAILABLE";
    console.error(
      "Razorpay credit webhook failed:",
      error?.code || error?.name || "UNKNOWN_ERROR"
    );
    return res.status(isDbUnavailable ? 503 : 500).json({
      success: false,
      error: isDbUnavailable
        ? "Persistent storage is unavailable."
        : "Could not process payment webhook."
    });
  }
};

export const handleRazorpayCreditWebhook = createRazorpayCreditWebhookHandler();
