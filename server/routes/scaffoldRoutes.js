import express from "express";
import { ZipArchive } from "archiver";
import { clerkClient } from "@clerk/express";
import { auth } from "../middlewares/auth.js";
import { ensureDbReady, requirePersistentDatabase } from "../services/dbHelper.js";
import { isValidUuid, resolveWorkflowAccess } from "../controllers/workflowController.js";
import { generateProjectFiles } from "../services/scaffoldGenerator.js";
import { pushScaffoldToGitHub, GitHubPushError } from "../services/githubPushService.js";
import { logUserActivity } from "../services/activityLogger.js";

const scaffoldRouter = express.Router();
scaffoldRouter.use(auth);

const resolveClerkGitHubToken = async (userId) => {
  try {
    const res = await clerkClient.users.getUserOauthAccessToken(userId, "oauth_github");
    const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
    const token = list.find((item) => typeof item?.token === "string" && item.token.trim())?.token;
    return token ? token.trim() : null;
  } catch {
    return null;
  }
};

const resolveWorkflowForScaffold = async (req, res, { resolveAccess = resolveWorkflowAccess } = {}) => {
  const userId = req.userId || req.auth?.userId;
  if (!userId) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return null;
  }

  const { workflowId, workflowData, inviteToken } = req.body || {};

  if (workflowId && isValidUuid(workflowId)) {
    await ensureDbReady();
    requirePersistentDatabase();
    const access = await resolveAccess({
      workflowId: workflowId.trim(),
      userId,
      inviteToken: typeof inviteToken === "string" ? inviteToken.trim() : ""
    });
    if (access?.notFound) {
      res.status(404).json({ success: false, message: "Workflow not found." });
      return null;
    }
    if (access?.forbidden || !access?.workflow?.workflow_data) {
      res.status(403).json({ success: false, message: "Access denied for this workflow." });
      return null;
    }
    return access.workflow.workflow_data;
  }

  if (workflowData && typeof workflowData === "object" && workflowData.root) {
    return workflowData;
  }

  res.status(400).json({
    success: false,
    message: "Provide a valid workflowId or workflowData object."
  });
  return null;
};

scaffoldRouter.get("/github-status", async (req, res) => {
  const userId = req.userId || req.auth?.userId;
  if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });
  const token = await resolveClerkGitHubToken(userId);
  return res.status(200).json({ success: true, connected: Boolean(token) });
});

scaffoldRouter.post("/preview", async (req, res) => {
  try {
    const workflow = await resolveWorkflowForScaffold(req, res);
    if (!workflow) return;
    const scaffold = generateProjectFiles(workflow);
    return res.status(200).json({
      success: true,
      ...scaffold
    });
  } catch (error) {
    console.error("scaffold preview failed:", error?.code || error?.name || "UNKNOWN_ERROR");
    return res.status(500).json({ success: false, message: "Could not synthesize project preview." });
  }
});

scaffoldRouter.post("/zip", async (req, res) => {
  try {
    const workflow = await resolveWorkflowForScaffold(req, res);
    if (!workflow) return;

    const { projectSlug, fileCount, files } = generateProjectFiles(workflow);

    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${projectSlug}-starter.zip"`);
    res.setHeader("X-File-Count", String(fileCount));

    const archive = new ZipArchive({ zlib: { level: 9 } });

    archive.on("error", (err) => {
      console.error("scaffold zip stream error:", err?.code || err?.name || "UNKNOWN_ERROR");
      if (!res.headersSent) {
        res.status(500).json({ success: false, message: "Failed to stream starter ZIP." });
      } else {
        res.end();
      }
    });

    archive.pipe(res);
    for (const file of files) {
      archive.append(file.content, { name: `${projectSlug}/${file.path}` });
    }
    await archive.finalize();
  } catch (error) {
    console.error("scaffold zip failed:", error?.code || error?.name || "UNKNOWN_ERROR");
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: "Could not generate starter ZIP." });
    }
    res.end();
  }
});

scaffoldRouter.post("/github", async (req, res) => {
  try {
    const workflow = await resolveWorkflowForScaffold(req, res);
    if (!workflow) return;

    const userId = req.userId || req.auth?.userId;
    const { repoName, description, isPrivate = true, githubToken } = req.body || {};

    // Never log or persist user tokens!
    const oauthToken = await resolveClerkGitHubToken(userId);
    const bodyToken = typeof githubToken === "string" ? githubToken.trim() : "";
    const activeToken = oauthToken || bodyToken;

    if (!activeToken) {
      return res.status(401).json({
        success: false,
        code: "GITHUB_TOKEN_REQUIRED",
        message: "Connect GitHub or provide a one-time Personal Access Token with repo scope."
      });
    }

    const scaffold = generateProjectFiles(workflow);
    const result = await pushScaffoldToGitHub({
      token: activeToken,
      repoName: repoName || scaffold.projectSlug,
      description: description || scaffold.description,
      isPrivate: Boolean(isPrivate),
      files: scaffold.files
    });

    // Non-sensitive audit log (NEVER log githubToken!)
    logUserActivity({
      userId,
      userEmail: req.userEmail,
      userName: req.userName,
      module: "scaffold",
      action: `Pushed scaffold repo: ${repoName || scaffold.projectSlug}`,
      metadata: {
        repoUrl: result.repoUrl,
        fileCount: result.fileCount
      },
      status: "success"
    });

    return res.status(201).json({
      success: true,
      ...result
    });
  } catch (error) {
    if (error instanceof GitHubPushError) {
      return res.status(error.status).json({
        success: false,
        code: error.code,
        message: error.message
      });
    }
    console.error("scaffold github push failed:", error?.code || error?.name || "UNKNOWN_ERROR");
    return res.status(500).json({
      success: false,
      message: "Failed to push scaffold to GitHub."
    });
  }
});

export default scaffoldRouter;
