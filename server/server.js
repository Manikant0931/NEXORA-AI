import './env.js';
import express from 'express';
import cors from 'cors';
import { clerkMiddleware } from '@clerk/express';
import aiRouter from './routes/aiRoutes.js';
import blogRouter from './routes/blogRoutes.js';
import paymentRouter from './routes/paymentRoutes.js';
import { handleRazorpayWebhook } from './controllers/paymentController.js';
import {
  handleChat,
  generateImage,
  removeBackground,
  reviewResume,
  modifyResume,
  generateResume,
  createWorkflow
} from './controllers/aiController.js';
import { auth } from './middlewares/auth.js';
import { upload } from './middlewares/upload.js';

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
  credentials: true
}));

// Razorpay webhook MUST stay before express.json() to preserve the raw body
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), handleRazorpayWebhook);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));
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

// Workflow generation alias kept for clients that use the top-level API path.
app.post('/api/generate/workflow', auth, createWorkflow);

// Direct routes as aliases for production compatibility
app.post('/api/chat', auth, handleChat);
app.post('/api/generate-image', auth, generateImage);
app.post('/api/remove-background', auth, upload.single('image'), removeBackground);
app.post('/api/review-resume', auth, upload.single('file'), reviewResume);
app.post('/api/modify-resume', auth, modifyResume);
app.post('/api/generate-resume', auth, generateResume);

// Modular routers
app.use('/api/ai', aiRouter);
app.use('/api/blogs', blogRouter);
app.use('/api/payments', paymentRouter);

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found." });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  const status = error?.code === "CORS_ORIGIN_BLOCKED"
    ? 403
    : error?.type === "entity.too.large" || error?.code === "LIMIT_FILE_SIZE"
      ? 413
      : error?.type === "entity.parse.failed" ||
        (typeof error?.code === "string" && error.code.startsWith("LIMIT_"))
        ? 400
        : Number.isInteger(error?.status) && error.status >= 400 && error.status < 500
          ? error.status
          : 500;
  const message = status === 403
    ? "Origin is not allowed."
    : status === 413
      ? "Request payload is too large."
      : status === 400
        ? "Request payload is invalid."
        : status === 500
          ? "An unexpected server error occurred."
          : "Request could not be completed.";

  console.error("Unhandled request error:", error?.code || error?.name || "UNKNOWN_ERROR");
  return res.status(status).json({ success: false, message });
});

const PORT = process.env.PORT || 5000;

if (!process.env.VERCEL) {
  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
  server.on("error", (error) => {
    console.error("Server failed to listen:", error?.code || error?.name || "UNKNOWN_ERROR");
    process.exitCode = 1;
  });
}

export default app;