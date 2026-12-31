import express from "express";
import { auth } from "../middlewares/auth.js";
import { aiRateLimiter } from "../middlewares/aiRateLimit.js";
import { heavyAiRateLimiter, chatResumeRateLimiter } from "../middlewares/rateLimiter.js";
import { CREDIT_COSTS, requireCredits } from "../middlewares/creditsMiddleware.js";
import { upload } from "../middlewares/upload.js";
import { 
  generateArticle, 
  generateBlogTitles,
  generatePlan, 
  generateWorkflow,
  generateImage,
  getCommunityCreations,
  toggleCreationLike,
  getDashboardOverview,
  removeBackground,
  reviewResume,
  modifyResume,
  generateResume,
  handleChat
} from "../controllers/aiController.js";

const aiRouter = express.Router();

aiRouter.get('/dashboard', auth, getDashboardOverview);
aiRouter.get('/community', getCommunityCreations);
aiRouter.post('/community/:id/like', auth, toggleCreationLike);
aiRouter.post('/generate-article', auth, aiRateLimiter, generateArticle);
aiRouter.post('/generate-blog-titles', auth, aiRateLimiter, generateBlogTitles);
aiRouter.post('/generate-plan', auth, aiRateLimiter, generatePlan);
aiRouter.post('/generate-workflow', auth, aiRateLimiter, generateWorkflow);

// Heavy AI endpoints (5 req/min per user, 2 credits each)
aiRouter.post('/generate-image', auth, heavyAiRateLimiter, requireCredits(CREDIT_COSTS.image), generateImage);
aiRouter.post('/remove-background', auth, heavyAiRateLimiter, requireCredits(CREDIT_COSTS.removeBackground), upload.single('image'), removeBackground);

// Chat & Resume endpoints (15 req/min per user, 1 credit each)
aiRouter.post('/review-resume', auth, chatResumeRateLimiter, requireCredits(CREDIT_COSTS.resume), upload.single('file'), reviewResume);
aiRouter.post('/modify-resume', auth, aiRateLimiter, modifyResume);
aiRouter.post('/generate-resume', auth, chatResumeRateLimiter, requireCredits(CREDIT_COSTS.resume), generateResume);
aiRouter.post('/chat', auth, chatResumeRateLimiter, requireCredits(CREDIT_COSTS.chat), handleChat);

export default aiRouter;


