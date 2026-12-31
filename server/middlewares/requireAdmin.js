import { clerkClient, getAuth } from "@clerk/express";

const parseCsvEnv = (...keys) => {
  const values = new Set();
  for (const key of keys) {
    const raw = process.env[key];
    if (!raw) continue;
    raw
      .split(",")
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean)
      .forEach((entry) => values.add(entry));
  }
  return values;
};

const getPrimaryVerifiedEmail = (user) => {
  const addresses = Array.isArray(user?.emailAddresses) ? user.emailAddresses : [];
  const primary = addresses.find((entry) => entry.id === user.primaryEmailAddressId);
  const candidate = primary || addresses[0];
  if (!candidate?.emailAddress) return null;
  const isVerified = candidate.verification?.status === "verified";
  return isVerified ? candidate.emailAddress.trim().toLowerCase() : null;
};

export const isClerkUserAdmin = (user) => {
  if (!user) return false;
  if (user.publicMetadata?.role === "admin") return true;

  const adminUserIds = parseCsvEnv("ADMIN_USER_IDS");
  if (user.id && adminUserIds.has(String(user.id).toLowerCase())) {
    return true;
  }

  const adminEmails = parseCsvEnv("ADMIN_EMAIL", "ADMIN_EMAILS");
  const verifiedEmail = getPrimaryVerifiedEmail(user);
  if (verifiedEmail && adminEmails.has(verifiedEmail)) {
    return true;
  }

  return false;
};

export const requireAdmin = async (req, res, next) => {
  // Always prevent stale cached admin analytics
  res.set("Cache-Control", "no-store");

  let userId;
  try {
    userId = getAuth(req)?.userId || null;
  } catch {
    userId = null;
  }

  if (!userId) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized. Please sign in."
    });
  }

  try {
    const caller = await clerkClient.users.getUser(userId);
    if (!isClerkUserAdmin(caller)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden. Admin access is required."
      });
    }

    const addresses = Array.isArray(caller.emailAddresses) ? caller.emailAddresses : [];
    const primary = addresses.find((entry) => entry.id === caller.primaryEmailAddressId) || addresses[0];

    req.userId = userId;
    req.userEmail = primary?.emailAddress || "";
    req.userName =
      [caller.firstName, caller.lastName].filter(Boolean).join(" ").trim() ||
      caller.username ||
      primary?.emailAddress ||
      "Admin";
    req.adminUser = caller;
    return next();
  } catch (error) {
    console.error(
      "requireAdmin failed:",
      error?.status ? `HTTP ${error.status}` : "",
      error?.code || error?.name || "UNKNOWN_ERROR"
    );
    const status = error?.status === 404 ? 401 : 503;
    return res.status(status).json({
      success: false,
      message: status === 401
        ? "Your sign-in session is no longer valid."
        : "Admin verification is temporarily unavailable."
    });
  }
};
