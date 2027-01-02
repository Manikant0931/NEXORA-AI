import express from "express";
import { auth } from "../middlewares/auth.js";
import {
  createNexoraQueueEvents,
  getNexoraQueue,
  getQueueCounts
} from "../queues/nexoraQueue.js";
import { getTelemetrySummary } from "../services/semanticCacheService.js";
import { ensureDbReady, requirePersistentDatabase } from "../services/dbHelper.js";

const jobRouter = express.Router();
jobRouter.use(auth);

const serializeJobState = async (job) => {
  const state = await job.getState();
  return {
    jobId: String(job.id),
    name: job.name,
    state,
    progress: job.progress || null,
    result: state === "completed" ? job.returnvalue ?? null : null,
    failedReason: state === "failed" ? job.failedReason || "Job failed." : null,
    attemptsMade: job.attemptsMade ?? 0,
    timestamp: job.timestamp || Date.now(),
    finishedOn: job.finishedOn || null
  };
};

const loadAuthorizedJob = async (req, res, { getQueue = getNexoraQueue } = {}) => {
  const userId = req.userId || req.auth?.userId;
  if (!userId) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return null;
  }

  const queue = getQueue();
  if (!queue) {
    res.status(503).json({
      success: false,
      message: "Async job queue is unavailable (REDIS_URL not configured)."
    });
    return null;
  }

  const jobId = String(req.params?.jobId || "").trim();
  if (!jobId) {
    res.status(404).json({ success: false, message: "Job not found." });
    return null;
  }

  const job = await queue.getJob(jobId);
  if (!job) {
    res.status(404).json({ success: false, message: "Job not found." });
    return null;
  }

  // Strict IDOR protection — never expose another user's job
  if (!job.data?.userId || job.data.userId !== userId) {
    res.status(403).json({ success: false, message: "Forbidden." });
    return null;
  }

  return job;
};

export const createGetJobStatusHandler = ({ getQueue = getNexoraQueue } = {}) => async (req, res) => {
  try {
    const job = await loadAuthorizedJob(req, res, { getQueue });
    if (!job) return;

    const snapshot = await serializeJobState(job);
    return res.status(200).json({
      success: true,
      ...snapshot
    });
  } catch (error) {
    console.error("getJobStatus failed:", error?.code || error?.name || "UNKNOWN_ERROR");
    return res.status(500).json({ success: false, message: "Could not read job status." });
  }
};

jobRouter.get("/:jobId", createGetJobStatusHandler());

jobRouter.get("/:jobId/stream", async (req, res) => {
  let eventsBundle = null;
  let closed = false;

  const cleanup = async () => {
    if (closed) return;
    closed = true;
    if (eventsBundle) {
      const { events, connection } = eventsBundle;
      eventsBundle = null;
      events.removeAllListeners();
      try {
        await events.close();
      } catch {
        // Ignore close error
      }
      try {
        await connection.quit();
      } catch {
        connection.disconnect();
      }
    }
  };

  try {
    const job = await loadAuthorizedJob(req, res);
    if (!job) return;

    const targetJobId = String(job.id);

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const sendEvent = (eventData) => {
      if (closed || res.writableEnded || res.destroyed) return;
      res.write(`data: ${JSON.stringify(eventData)}\n\n`);
    };

    const initial = await serializeJobState(job);
    sendEvent({ type: "snapshot", ...initial });

    if (initial.state === "completed" || initial.state === "failed") {
      await cleanup();
      return res.end();
    }

    eventsBundle = createNexoraQueueEvents();
    if (!eventsBundle) {
      await cleanup();
      return res.end();
    }

    const { events } = eventsBundle;

    const onProgress = ({ jobId, data }) => {
      if (String(jobId) !== targetJobId) return;
      sendEvent({
        type: "progress",
        jobId: targetJobId,
        state: "active",
        progress: data
      });
    };

    const onCompleted = async ({ jobId, returnvalue }) => {
      if (String(jobId) !== targetJobId) return;
      let parsedResult = returnvalue;
      if (typeof returnvalue === "string") {
        try {
          parsedResult = JSON.parse(returnvalue);
        } catch {
          parsedResult = null;
        }
      }
      sendEvent({
        type: "completed",
        jobId: targetJobId,
        state: "completed",
        progress: { step: "ready", percent: 100, message: "Ready!" },
        result: parsedResult
      });
      await cleanup();
      if (!res.writableEnded) res.end();
    };

    const onFailed = ({ jobId, failedReason }) => {
      if (String(jobId) !== targetJobId) return;
      sendEvent({
        type: "failed",
        jobId: targetJobId,
        state: "failed",
        failedReason: failedReason || "Job failed."
      });
      cleanup().finally(() => {
        if (!res.writableEnded) res.end();
      });
    };

    events.on("progress", onProgress);
    events.on("completed", onCompleted);
    events.on("failed", onFailed);

    req.on("close", () => {
      cleanup();
    });
  } catch (error) {
    console.error("streamJobStatus failed:", error?.code || error?.name || "UNKNOWN_ERROR");
    await cleanup();
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: "Could not stream job status." });
    }
    if (!res.writableEnded) res.end();
  }
});

export const createTelemetryHandler = ({
  prepareDb = async () => {
    await ensureDbReady();
    requirePersistentDatabase();
  },
  loadSummary = getTelemetrySummary,
  loadQueueCounts = getQueueCounts
} = {}) => async (req, res) => {
  if (!req.userId) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  try {
    await prepareDb();
    const [summary, queueCounts] = await Promise.all([
      loadSummary(),
      loadQueueCounts()
    ]);

    return res.status(200).json({
      success: true,
      ...summary,
      queueCounts
    });
  } catch (error) {
    console.error("getPerformanceTelemetry failed:", error?.code || error?.name || "UNKNOWN_ERROR");
    return res.status(503).json({
      success: false,
      message: "Performance telemetry is unavailable right now."
    });
  }
};

export const getPerformanceTelemetry = createTelemetryHandler();
export default jobRouter;
