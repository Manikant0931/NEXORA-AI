import path from "node:path";
import { fileURLToPath } from "node:url";
import sql from "../configs/db.js";

/**
 * Idempotently enables pgvector and creates semantic_cache (with HNSW cosine index)
 * and generation_telemetry tables on Neon PostgreSQL.
 */
export const initSemanticCache = async () => {
  await sql`
    CREATE TABLE IF NOT EXISTS generation_telemetry (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id TEXT NOT NULL,
      job_type TEXT NOT NULL DEFAULT 'generate-codeflow',
      cache_hit BOOLEAN NOT NULL DEFAULT FALSE,
      similarity REAL,
      provider TEXT,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'success',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_generation_telemetry_created_at
    ON generation_telemetry(created_at DESC);
  `;

  try {
    await sql`CREATE EXTENSION IF NOT EXISTS vector;`;

    await sql`
      CREATE TABLE IF NOT EXISTS semantic_cache (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        prompt_text TEXT NOT NULL,
        embedding vector(768) NOT NULL,
        workflow_data JSONB NOT NULL,
        hit_count INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        last_hit_at TIMESTAMPTZ
      );
    `;

    await sql`
      CREATE INDEX IF NOT EXISTS idx_semantic_cache_embedding
      ON semantic_cache USING hnsw (embedding vector_cosine_ops);
    `;
  } catch (error) {
    console.warn(
      "[SemanticCache] pgvector setup skipped (extension unavailable):",
      error?.code || error?.name || "UNKNOWN_ERROR"
    );
  }
};

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  initSemanticCache()
    .then(() => {
      console.log("✅ semantic_cache (pgvector) & generation_telemetry tables verified.");
      process.exit(0);
    })
    .catch((error) => {
      console.error(
        "Failed to initialize semantic cache tables:",
        error?.code || error?.name || "UNKNOWN_ERROR"
      );
      process.exit(1);
    });
}
