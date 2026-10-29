import "server-only";

import { attachDatabasePool } from "@vercel/functions";
import { Pool, type QueryResultRow } from "pg";

const globalForDatabase = globalThis as unknown as {
  conversationPool?: Pool;
};

function createPool() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Run `neon deploy` or add the Neon connection string to .env.local.",
    );
  }

  const pool = new Pool({
    // Neon connection strings use sslmode=require. `verify-full` keeps the
    // same guarantee without pg's warning about the legacy alias.
    connectionString: connectionString.replace(
      "sslmode=require",
      "sslmode=verify-full",
    ),
    max: process.env.VERCEL ? 5 : 10,
    idleTimeoutMillis: 30_000,
    // Neon can scale to zero between requests. Leave enough room for a cold
    // start instead of surfacing a transient connection timeout as a 500.
    connectionTimeoutMillis: 30_000,
  });

  pool.on("error", (error) => {
    console.error("Unexpected Postgres pool error", error);
  });

  // On Vercel, keep the function instance alive until idle connections are
  // released so Neon compute can scale to zero cleanly.
  if (process.env.VERCEL) {
    attachDatabasePool(pool);
  }

  return pool;
}

function getPool() {
  if (!globalForDatabase.conversationPool) {
    globalForDatabase.conversationPool = createPool();
  }

  return globalForDatabase.conversationPool;
}

export async function query<Row extends QueryResultRow>(
  text: string,
  values: readonly unknown[] = [],
) {
  const result = await getPool().query<Row>(text, [...values]);
  return result.rows;
}
