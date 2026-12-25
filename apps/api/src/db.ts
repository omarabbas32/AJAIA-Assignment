import "dotenv/config";
import pg from "pg";

if (
  !process.env.DATABASE_URL ||
  !process.env.SESSION_SECRET ||
  process.env.SESSION_SECRET.length < 32
)
  throw Error(
    "Configure DATABASE_URL and a SESSION_SECRET of at least 32 characters",
  );

export const secret = process.env.SESSION_SECRET;
export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
