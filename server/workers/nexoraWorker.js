import { Worker } from "bullmq";
import { createRedisConnection, isRedisConfigured } from "../configs/redis.js";
import { NEXORA_QUEUE_NAME } from "../queues/nexoraQueue.js";
import { generateValidatedWorkflow } from "../services/aiService.js";
import { fetchRepositoryContents } from "../services/githubFetcher.js";
import { analyzeRepository } from "../services/repoAnalyzer.js";
import { runRepoAudit } from "../services/repoAuditService.js";
import { ensureDbReady, requirePersistentDatabase } from "../services/dbHelper.js";
import { deriveWorkflowTitle, saveWorkflowRecord } from "../controllers/workflowController.js";
import {
  generateEmbedding,
  recordGenerationTelemetry,
  storeSemanticCache
} from "../services/semanticCacheService.js";
import { logUserActivity } from "../services/activityLogger.js";
import { CREDIT_COSTS } from "../middlewares/creditsMiddleware.js";

let workerInstance = null;
let workerConnection = null;

const processGenerateCodeflow = async (job) => {
  const startedAt = Date.now();
  const { userId, prompt, configs, outputMode = "both", embedding = null, userEmail, userName } = job.data || {};
  const cleanPrompt = String(prompt || "").trim();

  await job.updateProgress({
    step: "generating",
    percent: 25,
    message: "Generating 10-stage blueprint..."
  });

  const result = await generateValidatedWorkflow(cleanPrompt, {
    configs,
    outputMode,
    onProgress: async (progress) => {
      await job.updateProgress({
        step: progress.step || "validating",
        percent: progress.step === "repairing" ? 50 : 40,
        message: progress.message || "Validating blueprint schema..."
      });
    }
  });

  if (!result.success) {
    const durationMs = Math.max(0, Date.now() - startedAt);
    await recordGenerationTelemetry({
      userId,
      jobType: "generate-codeflow",
      cacheHit: false,
      provider: result.meta?.provider || "none",
      durationMs,
      status: "failed"
    });
    logUserActivity({
      userId,
      userEmail,
      userName,
      module: "codeflow",
      action: `CodeFlow failed: ${cleanPrompt.slice(0, 80)}`,
      metadata: {
        prompt: cleanPrompt.slice(0, 200),
        provider: result.meta?.provider || "none",
        retries: result.meta?.retries ?? 0,
        latencyMs: durationMs,
        creditsUsed: CREDIT_COSTS.workflow,
        error: result.error
      },
      status: "failed"
    });
    throw new Error(result.error || "CodeFlow generation failed.");
  }

  await job.updateProgress({
    step: "persisting",
    percent: 75,
    message: "Saving blueprint to NeonDB..."
  });

  await ensureDbReady();
  requirePersistentDatabase();

  const saved = await saveWorkflowRecord({
    userId,
    title: deriveWorkflowTitle(result.data, cleanPrompt),
    prompt: cleanPrompt,
    workflowData: result.data,
    version: 1
  });

  await job.updateProgress({
    step: "indexing",
    percent: 90,
    message: "Indexing vector in pgvector cache..."
  });

  const vectorToStore = Array.isArray(embedding) && embedding.length === 768
    ? embedding
    : await generateEmbedding(cleanPrompt);

  if (vectorToStore) {
    await storeSemanticCache(cleanPrompt, vectorToStore, result.data);
  }

  const durationMs = Math.max(0, Date.now() - startedAt);
  await recordGenerationTelemetry({
    userId,
    jobType: "generate-codeflow",
    cacheHit: false,
    provider: result.meta?.provider || "none",
    durationMs,
    status: "success"
  });

  logUserActivity({
    userId,
    userEmail,
    userName,
    module: "codeflow",
    action: `Generated CodeFlow: ${saved?.title || cleanPrompt.slice(0, 80)}`,
    metadata: {
      prompt: cleanPrompt.slice(0, 200),
      provider: result.meta?.provider || "none",
      retries: result.meta?.retries ?? 0,
      latencyMs: durationMs,
      creditsUsed: CREDIT_COSTS.workflow,
      resourceId: saved?.id || null
    },
    status: "success"
  });

  await job.updateProgress({
    step: "ready",
    percent: 100,
    message: "Ready!"
  });

  return {
    workflowId: saved?.id || null,
    id: saved?.id || null,
    version: saved?.version ?? 1,
    created_at: saved?.created_at || null,
    workflow: result.data,
    plan: result.data,
    provider: result.meta?.provider || "none",
    retries: result.meta?.retries ?? 0,
    durationMs,
    cacheHit: false
  };
};

const processAnalyzeRepo = async (job) => {
  const startedAt = Date.now();
  const { userId, repoUrl, branch, userEmail, userName } = job.data || {};

  await job.updateProgress({
    step: "fetching",
    percent: 20,
    message: "Fetching repo tree..."
  });
  const fetched = await fetchRepositoryContents({ repoUrl, branch });

  await job.updateProgress({
    step: "parsing",
    percent: 50,
    message: "Parsing AST & dependencies..."
  });
  const analysis = analyzeRepository({
    repoMeta: fetched.repoMeta,
    files: fetched.files,
    allTreePaths: fetched.allTreePaths,
    skippedFiles: fetched.skippedFiles,
    startedAt
  });

  await job.updateProgress({
    step: "auditing",
    percent: 75,
    message: "Running audit..."
  });
  const auditResult = await runRepoAudit({
    repoMeta: fetched.repoMeta,
    stack: analysis.stack,
    routes: analysis.routes,
    metrics: analysis.metrics
  });

  const durationMs = Math.max(0, Date.now() - startedAt);
  const metrics = { ...analysis.metrics, durationMs };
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
  const workflowData = { ...analysis.workflowData, repoAnalysis: repoAnalysisPayload };

  await job.updateProgress({
    step: "saving",
    percent: 90,
    message: "Saving blueprint to NeonDB..."
  });

  let savedRecord = null;
  try {
    await ensureDbReady();
    requirePersistentDatabase();
    savedRecord = await saveWorkflowRecord({
      userId,
      title: `${fetched.repoMeta.fullName}`.slice(0, 120),
      prompt: `GitHub Repo: ${fetched.repoMeta.fullName} (${fetched.repoMeta.branch})`,
      workflowData,
      version: 1
    });
  } catch (dbErr) {
    console.warn("[Worker:analyze-repo] DB save skipped:", dbErr?.code || dbErr?.name || "UNKNOWN_ERROR");
  }

  await recordGenerationTelemetry({
    userId,
    jobType: "analyze-repo",
    cacheHit: false,
    provider: auditResult.auditProvider || "ast",
    durationMs,
    status: "success"
  });

  logUserActivity({
    userId,
    userEmail,
    userName,
    module: "codeflow",
    action: `Analyzed repo: ${fetched.repoMeta.fullName}`,
    metadata: {
      repoUrl: fetched.repoMeta.htmlUrl,
      branch: fetched.repoMeta.branch,
      filesAnalyzed: metrics.filesAnalyzed,
      routesFound: analysis.routes.length,
      circularDeps: metrics.circularDependencies.length,
      auditStatus: auditResult.auditStatus,
      durationMs,
      resourceId: savedRecord?.id || null
    },
    status: "success"
  });

  return {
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
    workflow: workflowData
  };
};

export const startNexoraWorker = () => {
  if (!isRedisConfigured() || workerInstance) return null;

  workerConnection = createRedisConnection("worker");
  workerInstance = new Worker(
    NEXORA_QUEUE_NAME,
    async (job) => {
      if (job.name === "generate-codeflow") return processGenerateCodeflow(job);
      if (job.name === "analyze-repo") return processAnalyzeRepo(job);
      throw new Error(`Unknown job type: ${job.name}`);
    },
    {
      connection: workerConnection,
      concurrency: 3
    }
  );

  workerInstance.on("completed", (job) => {
    console.log(`[Worker] Completed ${job.name} jobId=${job.id}`);
  });
  workerInstance.on("failed", (job, err) => {
    console.warn(`[Worker] Failed ${job?.name || "job"} jobId=${job?.id}: ${err?.message || "UNKNOWN_ERROR"}`);
  });

  console.log("⚙️ BullMQ worker started for queue: nexora-jobs (concurrency=3)");
  return workerInstance;
};

export const stopNexoraWorker = async () => {
  if (workerInstance) {
    try {
      await workerInstance.close();
    } catch {
      // Ignore shutdown close errors
    }
    workerInstance = null;
  }
  if (workerConnection) {
    try {
      await workerConnection.quit();
    } catch {
      workerConnection.disconnect();
    }
    workerConnection = null;
  }
};
