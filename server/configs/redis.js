import IORedis from "ioredis";

let warnedUnavailable = false;
const activeConnections = new Set();

export const isRedisConfigured = () => {
  if (process.env.NODE_ENV === "test") return false;
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    if (!warnedUnavailable) {
      warnedUnavailable = true;
      console.warn("[Redis] REDIS_URL is not configured. Falling back to synchronous execution.");
    }
    return false;
  }
  return true;
};

/**
 * Creates a BullMQ-compatible IORedis connection (`maxRetriesPerRequest: null`,
 * `enableReadyCheck: false`, automatic TLS for `rediss://`).
 */
export const createRedisConnection = (roleLabel = "client") => {
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    throw new Error("REDIS_URL is not configured.");
  }

  const isTls = url.startsWith("rediss://");
  const connection = new IORedis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    ...(isTls ? { tls: {} } : {}),
    retryStrategy: (times) => Math.min(times * 250, 3000)
  });

  connection.on("error", (err) => {
    console.warn(`[Redis:${roleLabel}] connection warning:`, err?.code || err?.message || "UNKNOWN_ERROR");
  });

  activeConnections.add(connection);
  connection.on("end", () => {
    activeConnections.delete(connection);
  });

  return connection;
};

export const closeRedisConnections = async () => {
  const conns = [...activeConnections];
  activeConnections.clear();
  await Promise.allSettled(
    conns.map(async (conn) => {
      try {
        await conn.quit();
      } catch {
        conn.disconnect();
      }
    })
  );
};
