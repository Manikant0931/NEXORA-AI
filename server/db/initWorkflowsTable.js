import path from "node:path";
import { fileURLToPath } from "node:url";
import sql from "../configs/db.js";

/**
 * Idempotently creates the workflows table and user_id index in Neon PostgreSQL.
 */
export const initWorkflowsTable = async () => {
  await sql`
    CREATE TABLE IF NOT EXISTS workflows (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      prompt TEXT NOT NULL,
      workflow_data JSONB NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_workflows_user_id
    ON workflows(user_id);
  `;
};

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  initWorkflowsTable()
    .then(() => {
      console.log("✅ workflows table and idx_workflows_user_id verified.");
      process.exit(0);
    })
    .catch((error) => {
      console.error(
        "Failed to initialize workflows table:",
        error?.code || error?.name || "UNKNOWN_ERROR"
      );
      process.exit(1);
    });
}
