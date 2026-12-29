import 'dotenv/config';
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
      console.warn("Blocked by CORS:", origin);
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true
}));

// Razorpay webhook MUST stay before express.json() to preserve the raw body
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), handleRazorpayWebhook);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));
app.use(clerkMiddleware());

// Health check route
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Backend Connected"
  });
});

// Workflow generation route
const geminiLimiter = (req, res, next) => next();
app.post('/api/generate/workflow', geminiLimiter, createWorkflow);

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

const PORT = process.env.PORT || 5000;

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

export default app;