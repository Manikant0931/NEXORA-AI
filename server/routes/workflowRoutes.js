import express from "express";
import { auth } from "../middlewares/auth.js";
import {
  listWorkflows,
  getWorkflowById,
  updateWorkflow,
  deleteWorkflow
} from "../controllers/workflowController.js";

const workflowRouter = express.Router();

// Protect all workflow history routes with verified Clerk auth middleware
workflowRouter.use(auth);

workflowRouter.get("/", listWorkflows);
workflowRouter.get("/:id", getWorkflowById);
workflowRouter.put("/:id", updateWorkflow);
workflowRouter.delete("/:id", deleteWorkflow);

export default workflowRouter;
