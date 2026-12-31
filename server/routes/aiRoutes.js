import express from "express";
import { auth } from "../middlewares/auth.js";
import { aiRateLimiter } from "../middlewares/aiRateLimit.js";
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

// New premium endpoints for Section 4, 5, 6, and 7
aiRouter.post('/generate-image', auth, aiRateLimiter, generateImage);
aiRouter.post('/remove-background', auth, aiRateLimiter, upload.single('image'), removeBackground);
aiRouter.post('/review-resume', auth, aiRateLimiter, upload.single('file'), reviewResume);
aiRouter.post('/modify-resume', auth, aiRateLimiter, modifyResume);
aiRouter.post('/generate-resume', auth, aiRateLimiter, generateResume);
aiRouter.post('/chat', auth, aiRateLimiter, handleChat);

export default aiRouter;


