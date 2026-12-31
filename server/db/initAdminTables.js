import path from "node:path";
import { fileURLToPath } from "node:url";
import sql from "../configs/db.js";

/**
 * Idempotently creates activity_logs and chat_messages tables + indexes in Neon PostgreSQL.
 */
export const initAdminTables = async () => {
  await sql`
    CREATE TABLE IF NOT EXISTS activity_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id TEXT NOT NULL,
      user_email TEXT,
      user_name TEXT,
      module TEXT NOT NULL,
      action TEXT NOT NULL,
      metadata JSONB DEFAULT '{}',
      status TEXT DEFAULT 'success',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at
    ON activity_logs (created_at DESC);
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_activity_logs_user_created_at
    ON activity_logs (user_id, created_at DESC);
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_activity_logs_module
    ON activity_logs (module);
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id TEXT NOT NULL,
      user_email TEXT,
      user_name TEXT,
      prompt TEXT NOT NULL,
      response TEXT NOT NULL,
      provider TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_chat_messages_user_created_at
    ON chat_messages (user_id, created_at DESC);
  `;
};

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  initAdminTables()
    .then(() => {
      console.log("✅ activity_logs and chat_messages tables verified.");
      process.exit(0);
    })
    .catch((error) => {
      console.error(
        "Failed to initialize admin tables:",
        error?.code || error?.name || "UNKNOWN_ERROR"
      );
      process.exit(1);
    });
}
