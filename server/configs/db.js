import '../env.js';
import { neon } from '@neondatabase/serverless';

const databaseUrl = process.env.DATABASE_URL?.trim();
const isProduction = process.env.NODE_ENV === 'production';
const isPlaceholder = !databaseUrl ||
  /^(your_|placeholder)/i.test(databaseUrl) ||
  /:\/\/[^/]*:password@/i.test(databaseUrl);

const createDatabaseUnavailableError = () => {
  const error = new Error('Neon database is unavailable.');
  error.code = 'DATABASE_UNAVAILABLE';
  error.status = 503;
  return error;
};

const unavailableSql = async () => {
  throw createDatabaseUnavailableError();
};

let sql;
if (isPlaceholder) {
  if (isProduction) {
    console.error('DATABASE_URL is not configured; database-backed requests will be unavailable.');
  } else {
    console.warn("⚠️ DATABASE_URL is not configured. Local JSON storage will be used.");
  }
  sql = unavailableSql;
} else {
  try {
    sql = neon(databaseUrl);
  } catch {
    console.error("⚠️ Failed to initialize Neon database client.");
    sql = unavailableSql;
  }
}

export default sql;

