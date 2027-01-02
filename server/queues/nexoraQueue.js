import { Queue, QueueEvents } from "bullmq";
import { createRedisConnection, isRedisConfigured } from "../configs/redis.js";

export const NEXORA_QUEUE_NAME = "nexora-jobs";

export const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: { type: "exponential", delay: 2000 },
  removeOnComplete: { age: 3600, count: 200 },
  removeOnFail: { age: 86400, count: 200 }
};

let queueInstance = null;
let queueConnection = null;

export const getNexoraQueue = () => {
  if (!isRedisConfigured()) return null;
  if (!queueInstance) {
    queueConnection = createRedisConnection("queue");
    queueInstance = new Queue(NEXORA_QUEUE_NAME, {
      connection: queueConnection,
      defaultJobOptions: DEFAULT_JOB_OPTIONS
    });
  }
  return queueInstance;
};

export const createNexoraQueueEvents = () => {
  if (!isRedisConfigured()) return null;
  const conn = createRedisConnection("events");
  const events = new QueueEvents(NEXORA_QUEUE_NAME, { connection: conn });
  return { events, connection: conn };
};

export const enqueueNexoraJob = async (jobName, data, opts = {}) => {
  const queue = getNexoraQueue();
  if (!queue) return null;
  return queue.add(jobName, data, {
    ...DEFAULT_JOB_OPTIONS,
    ...opts
  });
};

export const getQueueCounts = async () => {
  const queue = getNexoraQueue();
  if (!queue) {
    return { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0, mode: "sync-fallback" };
  }
  try {
    const counts = await queue.getJobCounts("waiting", "active", "completed", "failed", "delayed");
    return { ...counts, mode: "bullmq-redis" };
  } catch (error) {
    console.warn("[Queue] getJobCounts failed:", error?.code || error?.name || "UNKNOWN_ERROR");
    return { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0, mode: "unavailable" };
  }
};

export const closeNexoraQueue = async () => {
  if (queueInstance) {
    try {
      await queueInstance.close();
    } catch {
      // Ignore shutdown close errors
    }
    queueInstance = null;
  }
  if (queueConnection) {
    try {
      await queueConnection.quit();
    } catch {
      queueConnection.disconnect();
    }
    queueConnection = null;
  }
};
