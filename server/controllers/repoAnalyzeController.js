import { z } from "zod";
import { fetchRepositoryContents, GitHubFetchError } from "../services/githubFetcher.js";
import { analyzeRepository } from "../services/repoAnalyzer.js";
import { runRepoAudit } from "../services/repoAuditService.js";
import { ensureDbReady, requirePersistentDatabase } from "../services/dbHelper.js";
import { saveWorkflowRecord } from "./workflowController.js";
import { logUserActivity } from "../services/activityLogger.js";

const analyzeRepoRequestSchema = z.object({
  repoUrl: z.string().trim().min(1, "repoUrl is required."),
  branch: z.string().trim().max(180).optional()
});

export const createAnalyzeRepoHandler = ({
  fetchRepo = fetchRepositoryContents,
  analyze = analyzeRepository,
  auditRepo = runRepoAudit,
  persistWorkflow = async ({ userId, title, prompt, workflowData }) => {
    await ensureDbReady();
    requirePersistentDatabase();
    return saveWorkflowRecord({
      userId,
      title,
      prompt,
      workflowData,
      version: 1
    });
  },
  logActivity = logUserActivity
} = {}) => async (req, res) => {
  const { userId } = req;
  if (!userId) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  const parsedInput = analyzeRepoRequestSchema.safeParse(req.body || {});
  if (!parsedInput.success) {
    return res.status(400).json({
      success: false,
      message: parsedInput.error.issues[0]?.message || "A valid repoUrl is required."
    });
  }

  const { repoUrl, branch } = parsedInput.data;
  const startedAt = Date.now();

  try {
    // 1. Fetch metadata, recursive tree, and up to 50 source files
    const fetched = await fetchRepo({ repoUrl, branch });

    // 2. Pure deterministic AST & dependency graph analysis (NO LLM)
    const analysis = analyze({
      repoMeta: fetched.repoMeta,
      files: fetched.files,
      allTreePaths: fetched.allTreePaths,
      skippedFiles: fetched.skippedFiles,
      startedAt
    });

    // 3. Optional non-blocking AI audit on compact summary JSON ONLY
    const auditResult = await auditRepo({
      repoMeta: fetched.repoMeta,
      stack: analysis.stack,
      routes: analysis.routes,
      metrics: analysis.metrics
    });

    const totalDurationMs = Math.max(0, Date.now() - startedAt);
    const metrics = {
      ...analysis.metrics,
      durationMs: totalDurationMs
    };

    const repoAnalysisPayload = {
      repoMeta: fetched.repoMeta,
      graph: analysis.graph,
      stack: analysis.stack,
      routes: analysis.routes,
      metrics,
      audit: auditResult.audit,
      auditStatus: auditResult.auditStatus,
      auditProvider: auditResult.auditProvider
    };

    const workflowDataToPersist = {
      ...analysis.workflowData,
      repoAnalysis: repoAnalysisPayload
    };

    // 4. Reuse existing NeonDB workflow persistence so analyzed repos can be reopened
    let savedRecord = null;
    try {
      const promptLabel = `GitHub Repo: ${fetched.repoMeta.fullName} (${fetched.repoMeta.branch})`;
      savedRecord = await persistWorkflow({
        userId,
        title: `${fetched.repoMeta.fullName}`.slice(0, 120),
        prompt: promptLabel,
        workflowData: workflowDataToPersist
      });
    } catch (dbError) {
      console.warn(
        "[RepoAnalyze] non-blocking workflow persistence skipped:",
        dbError?.code || dbError?.name || "UNKNOWN_ERROR"
      );
    }

    logActivity({
      userId,
      userEmail: req.userEmail,
      userName: req.userName,
      module: "codeflow",
      action: `Analyzed repo: ${fetched.repoMeta.fullName}`,
      metadata: {
        repoUrl: fetched.repoMeta.htmlUrl,
        branch: fetched.repoMeta.branch,
        filesAnalyzed: metrics.filesAnalyzed,
        routesFound: analysis.routes.length,
        circularDeps: metrics.circularDependencies.length,
        auditStatus: auditResult.auditStatus,
        durationMs: totalDurationMs,
        resourceId: savedRecord?.id || null
      },
      status: "success"
    });

    return res.status(200).json({
      success: true,
      id: savedRecord?.id || null,
      workflowId: savedRecord?.id || null,
      version: savedRecord?.version ?? 1,
      created_at: savedRecord?.created_at || null,
      repoMeta: fetched.repoMeta,
      graph: analysis.graph,
      stack: analysis.stack,
      routes: analysis.routes,
      metrics,
      audit: auditResult.audit,
      auditStatus: auditResult.auditStatus,
      auditProvider: auditResult.auditProvider,
      workflow: workflowDataToPersist
    });
  } catch (error) {
    if (error instanceof GitHubFetchError) {
      return res.status(error.status).json({
        success: false,
        code: error.code,
        message: error.message
      });
    }

    console.error(
      "analyzeRepo failed:",
      error?.status ? `HTTP ${error.status}` : "",
      error?.code || error?.name || "UNKNOWN_ERROR"
    );
    return res.status(500).json({
      success: false,
      message: "Repository analysis failed unexpectedly."
    });
  }
};

export const analyzeRepo = createAnalyzeRepoHandler();
