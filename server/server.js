import './env.js';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { clerkMiddleware } from '@clerk/express';
import { attachCollabSocket } from './sockets/collabSocket.js';
import aiRouter from './routes/aiRoutes.js';
import blogRouter from './routes/blogRoutes.js';
import paymentRouter from './routes/paymentRoutes.js';
import adminRouter from './routes/adminRoutes.js';
import workflowRouter from './routes/workflowRoutes.js';
import jobRouter, { getPerformanceTelemetry } from './routes/jobRoutes.js';
import scaffoldRouter from './routes/scaffoldRoutes.js';
import { closeNexoraQueue } from './queues/nexoraQueue.js';
import { startNexoraWorker, stopNexoraWorker } from './workers/nexoraWorker.js';
import { closeRedisConnections } from './configs/redis.js';
import { handleRazorpayWebhook } from './controllers/paymentController.js';
import { handleRazorpayCreditWebhook } from './controllers/creditWebhookController.js';
import {
  handleChat,
  generateImage,
  removeBackground,
  reviewResume,
  modifyResume,
  generateResume,
  createWorkflow
} from './controllers/aiController.js';
import { analyzeRepo } from './controllers/repoAnalyzeController.js';
import { auth } from './middlewares/auth.js';
import { aiRateLimiter } from './middlewares/aiRateLimit.js';
import { heavyAiRateLimiter, chatResumeRateLimiter } from './middlewares/rateLimiter.js';
import { CREDIT_COSTS, getCredits, requireCredits } from './middlewares/creditsMiddleware.js';
import { upload } from './middlewares/upload.js';
import sql from './configs/db.js';
import { ensureDbReady, requirePersistentDatabase } from './services/dbHelper.js';

const app = express();

// Normalize CLIENT_URL (supports comma-separated URLs and strips trailing slashes)
const envOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((url) => url.trim().replace(/\/$/, ""))
  .filter(Boolean);

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  ...envOrigins
];

app.use(cors({
  origin: (origin, callback) => {
    const cleanOrigin = origin ? origin.replace(/\/$/, "") : origin;
    if (!cleanOrigin || allowedOrigins.includes(cleanOrigin) || cleanOrigin.startsWith("http://localhost:")) {
      callback(null, true);
    } else {
      const error = new Error("Not allowed by CORS");
      error.code = "CORS_ORIGIN_BLOCKED";
      callback(error);
    }
  },
  credentials: true,
  allowedHeaders: ["Content-Type", "Authorization", "X-Invite-Token", "X-Socket-Id"],
  exposedHeaders: ["X-Cache", "X-AI-Provider", "X-AI-Retries", "X-File-Count"]
}));

// Razorpay webhooks MUST stay before express.json() to preserve the raw body
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), handleRazorpayWebhook);
app.post('/api/webhooks/razorpay', express.raw({ type: 'application/json' }), handleRazorpayCreditWebhook);

app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ limit: "4mb", extended: true }));

app.get('/api/health/ready', async (req, res) => {
  try {
    await ensureDbReady();
    requirePersistentDatabase();
    await sql`SELECT 1`;
    return res.json({ status: 'ready', database: 'connected' });
  } catch (error) {
    console.error('Readiness check failed:', error?.code || error?.name || 'UNKNOWN_ERROR');
    return res.status(503).json({ status: 'not_ready', database: 'disconnected' });
  }
});

const clerkSecretKey = process.env.CLERK_SECRET_KEY?.trim();
if (clerkSecretKey && !/^(your_|placeholder)/i.test(clerkSecretKey)) {
  app.use(clerkMiddleware());
}

// Health check route
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Backend Connected"
  });
});

// Credits balance endpoint
app.get('/api/credits', auth, getCredits);

// Heavy AI routes (5 req/min per user, 2 credits each)
app.post('/api/generate/workflow', auth, heavyAiRateLimiter, requireCredits(CREDIT_COSTS.workflow), createWorkflow);
app.post('/api/analyze/repo', auth, heavyAiRateLimiter, analyzeRepo);
app.post('/api/generate-image', auth, heavyAiRateLimiter, requireCredits(CREDIT_COSTS.image), generateImage);
app.post('/api/remove-background', auth, heavyAiRateLimiter, requireCredits(CREDIT_COSTS.removeBackground), upload.single('image'), removeBackground);

// Chat & Resume routes (15 req/min per user, 1 credit each)
app.post('/api/chat', auth, chatResumeRateLimiter, requireCredits(CREDIT_COSTS.chat), handleChat);
app.post('/api/review-resume', auth, chatResumeRateLimiter, requireCredits(CREDIT_COSTS.resume), upload.single('file'), reviewResume);
app.post('/api/modify-resume', auth, aiRateLimiter, modifyResume);
app.post('/api/generate-resume', auth, chatResumeRateLimiter, requireCredits(CREDIT_COSTS.resume), generateResume);

// Modular routers
app.use('/api/ai', aiRouter);
app.use('/api/blogs', blogRouter);
app.use('/api/payments', paymentRouter);
app.use('/api/admin', adminRouter);
app.use('/api/workflows', workflowRouter);
app.use('/api/jobs', jobRouter);
app.use('/api/scaffold', scaffoldRouter);
app.get('/api/telemetry/performance', auth, getPerformanceTelemetry);

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found." });
});

export const serverErrorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  const isFileTooLarge = error?.code === "LIMIT_FILE_SIZE";
  const isRequestBodyTooLarge = error?.type === "entity.too.large";
  const status = error?.code === "CORS_ORIGIN_BLOCKED"
    ? 403
    : isRequestBodyTooLarge || isFileTooLarge
      ? 413
      : error?.type === "entity.parse.failed" ||
        (typeof error?.code === "string" && error.code.startsWith("LIMIT_"))
        ? 400
        : Number.isInteger(error?.status) && error.status >= 400 && error.status < 600
          ? error.status
          : 500;
  const message = status === 403
    ? "Origin is not allowed."
    : isFileTooLarge
      ? "File must be under 4MB"
      : isRequestBodyTooLarge
        ? "Request body must be under 4MB."
      : status === 400
        ? "Request payload is invalid."
        : status === 503
          ? "Service temporarily unavailable."
        : status === 500
          ? "An unexpected server error occurred."
          : "Request could not be completed.";

  console.error("Unhandled request error:", error?.code || error?.name || "UNKNOWN_ERROR");
  return res.status(status).json({ success: false, message });
};

app.use(serverErrorHandler);

const PORT = process.env.PORT || 5000;
const httpServer = http.createServer(app);
attachCollabSocket(httpServer, { allowedOrigins });

if (!process.env.VERCEL && process.env.NODE_ENV !== "test") {
  httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    startNexoraWorker();
  });
  httpServer.on("error", (error) => {
    console.error("Server failed to listen:", error?.code || error?.name || "UNKNOWN_ERROR");
    process.exitCode = 1;
  });

  const gracefulShutdown = async (signal) => {
    console.log(`Received ${signal}, shutting down worker & Redis gracefully...`);
    await Promise.allSettled([
      stopNexoraWorker(),
      closeNexoraQueue(),
      closeRedisConnections()
    ]);
    httpServer.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref?.();
  };

  process.once("SIGINT", () => gracefulShutdown("SIGINT"));
  process.once("SIGTERM", () => gracefulShutdown("SIGTERM"));
}

export default app;