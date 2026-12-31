import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { logUserActivity, resolveModuleFromPath } from "../services/activityLogger.js";

const RATE_LIMIT_MESSAGE = "Rate limit exceeded. Please try again shortly.";

export const createUserRateLimiter = ({
  limit,
  windowMs = 60 * 1000
}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => req.userId || ipKeyGenerator(req.ip),
    handler: (req, res) => {
      const resetTime = req.rateLimit?.resetTime;
      const retryAfterSeconds = resetTime
        ? Math.max(1, Math.ceil((new Date(resetTime).getTime() - Date.now()) / 1000))
        : Math.ceil(windowMs / 1000);

      res.setHeader("Retry-After", String(retryAfterSeconds));
      if (req.userId) {
        logUserActivity({
          userId: req.userId,
          userEmail: req.userEmail,
          userName: req.userName,
          module: resolveModuleFromPath(req.originalUrl || req.path),
          action: `Rate limit exceeded on ${req.path || req.originalUrl}`,
          metadata: { limit, retryAfterSeconds, method: req.method },
          status: "rate_limited"
        });
      }
      return res.status(429).json({
        success: false,
        error: RATE_LIMIT_MESSAGE,
        message: RATE_LIMIT_MESSAGE
      });
    }
  });

// Heavy AI routes: 5 requests / minute per user
export const heavyAiRateLimiter = createUserRateLimiter({
  limit: 5,
  windowMs: 60 * 1000
});

// Chat & Resume routes: 15 requests / minute per user
export const chatResumeRateLimiter = createUserRateLimiter({
  limit: 15,
  windowMs: 60 * 1000
});
