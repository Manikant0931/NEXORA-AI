import path from "node:path";
import { fileURLToPath } from "node:url";
import sql from "../configs/db.js";

/**
 * Idempotently creates user_credits and processed_payments tables in Neon PostgreSQL.
 */
export const initCreditsTables = async () => {
  await sql`
    CREATE TABLE IF NOT EXISTS user_credits (
      user_id TEXT PRIMARY KEY,
      credits INTEGER NOT NULL DEFAULT 10,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS processed_payments (
      payment_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      credits_added INTEGER NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;
};

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  initCreditsTables()
    .then(() => {
      console.log("✅ user_credits and processed_payments tables verified.");
      process.exit(0);
    })
    .catch((error) => {
      console.error(
        "Failed to initialize credits tables:",
        error?.code || error?.name || "UNKNOWN_ERROR"
      );
      process.exit(1);
    });
}
