import { readFile } from "node:fs/promises";
import { Client } from "pg";

const connectionString =
  process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

if (!connectionString) {
  console.error(
    "DATABASE_URL_UNPOOLED or DATABASE_URL is required. Run `neon deploy` first.",
  );
  process.exit(1);
}

const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
const client = new Client({
  connectionString: connectionString.replace(
    "sslmode=require",
    "sslmode=verify-full",
  ),
});

try {
  await client.connect();
  await client.query(schema);
  console.log("Applied db/schema.sql to Neon Postgres.");
} finally {
  await client.end();
}
