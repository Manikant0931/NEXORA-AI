import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

export const aiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => req.userId || ipKeyGenerator(req.ip),
  handler: (_req, res) => res.status(429).json({
    success: false,
    message: 'Too many requests, please try again later.'
  })
});
