import express from "express";
import { requireAdmin } from "../middlewares/requireAdmin.js";
import {
  getAdminOverview,
  getAdminActivity,
  getAdminUsers,
  inspectAdminUser,
  updateAdminUserCredits,
  updateAdminUserPlan,
  deleteAdminWorkflow,
  deleteAdminChat,
  getUsersAndActivity
} from "../controllers/adminController.js";

const adminRouter = express.Router();

// Enforce strict RBAC + Cache-Control: no-store across ALL /api/admin/* endpoints
adminRouter.use(requireAdmin);

adminRouter.get("/overview", getAdminOverview);
adminRouter.get("/activity", getAdminActivity);
adminRouter.get("/users", getAdminUsers);
adminRouter.get("/users/:userId/inspect", inspectAdminUser);
adminRouter.patch("/users/:userId/credits", updateAdminUserCredits);
adminRouter.patch("/users/:userId/plan", updateAdminUserPlan);
adminRouter.delete("/workflows/:id", deleteAdminWorkflow);
adminRouter.delete("/chats/:id", deleteAdminChat);

// Backward-compatible legacy alias
adminRouter.get("/users-activity", getUsersAndActivity);

export default adminRouter;
