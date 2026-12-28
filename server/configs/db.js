import { neon } from '@neondatabase/serverless';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config({

  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env.local'),
  override: true
});

const isPlaceholder = !process.env.DATABASE_URL || 
                      process.env.DATABASE_URL.includes("host") || 
                      process.env.DATABASE_URL.includes("password");

let sql;
if (isPlaceholder) {
  console.warn("⚠️ DATABASE_URL is not configured. Local JSON storage will be used.");
  sql = async () => {
    throw new Error("DATABASE_URL is not configured.");
  };
} else {
  try {
    sql = neon(process.env.DATABASE_URL);
  } catch (err) {
    console.error("⚠️ Failed to initialize Neon database client:", err.message);
    sql = async (strings, ...values) => {
      return [];
    };
  }
}

export default sql;

