import { clerkClient, getAuth } from "@clerk/express";

export const auth = async (req, res, next) => {
  let authData;
  try {
    authData = getAuth(req);
  } catch {
    return res.status(401).json({ success: false, message: "Unauthorized. Please sign in." });
  }

  const { userId, has } = authData || {};
  if (!userId) {
    return res.status(401).json({ success: false, message: "Unauthorized. Please sign in." });
  }

  try {
    const hasClerkPremiumPlan = typeof has === 'function'
      ? await has({ plan: "premium" })
      : false;
    const user = await clerkClient.users.getUser(userId);
    const privateMetadata = user.privateMetadata || {};
    const paidUntil = new Date(privateMetadata.nexoraPaidUntil || 0);
    const hasActiveNexoraPlan = (
      ["professional", "executive"].includes(privateMetadata.nexoraPaidPlan) &&
      !Number.isNaN(paidUntil.getTime()) &&
      paidUntil > new Date()
    );
    const hasPremiumPlan = hasClerkPremiumPlan || hasActiveNexoraPlan;

    let freeUsage = Number(privateMetadata.free_usage ?? 0);
    if (!Number.isSafeInteger(freeUsage) || freeUsage < 0) {
      return res.status(503).json({
        success: false,
        message: "Usage status is temporarily unavailable."
      });
    }

    if (!hasPremiumPlan && privateMetadata.free_usage == null) {
      await clerkClient.users.updateUserMetadata(userId, {
        privateMetadata: { free_usage: 0 }
      });
    }

    req.userId = userId;
    req.free_usage = hasPremiumPlan ? 0 : freeUsage;
    req.plan = hasPremiumPlan ? "premium" : "free";
    req.paid_plan = hasActiveNexoraPlan ? privateMetadata.nexoraPaidPlan : null;
    req.paid_until = hasActiveNexoraPlan ? paidUntil.toISOString() : null;
    return next();
  } catch (error) {
    console.error("Authentication metadata lookup failed:", error?.code || error?.name || "UNKNOWN_ERROR");
    const status = error?.status === 404 ? 401 : 503;
    return res.status(status).json({
      success: false,
      message: status === 401
        ? "Your sign-in session is no longer valid."
        : "Authentication is temporarily unavailable."
    });
  }
};
