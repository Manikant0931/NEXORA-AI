import '../env.js';
import { neon } from '@neondatabase/serverless';

const databaseUrl = process.env.DATABASE_URL?.trim();
const isPlaceholder = !databaseUrl ||
  /^(your_|placeholder)/i.test(databaseUrl) ||
  /:\/\/[^/]*:password@/i.test(databaseUrl);

let sql;
if (isPlaceholder) {
  console.warn("⚠️ DATABASE_URL is not configured. Local JSON storage will be used.");
  sql = async () => { throw new Error("DATABASE_URL is not configured."); };
} else {
  try {
    sql = neon(databaseUrl);
  } catch {
    console.error("⚠️ Failed to initialize Neon database client.");
    sql = async () => { throw new Error("Neon database client could not be initialized."); };
  }
}

export default sql;

