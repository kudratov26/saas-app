import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { createRealtimeClient } from "@neon/realtime/client";
import { Client } from "pg";

interface LiveSubscription {
  awaitRows(
    matches: (rows: readonly { sessionId: string }[]) => boolean,
    timeout?: number,
  ): Promise<void>;
  unsubscribe(): void;
}

function requireEnv(name: string) {
  const value = process.env[name];

  if (!value) throw new Error(`${name} is required. Run \`neon deploy\` first.`);
  return value;
}

function realtimeUrl() {
  const publicUrl = process.env.NEXT_PUBLIC_NEON_REALTIME_URL;

  // `node --env-file` does not expand `$NEON_REALTIME_URL`, so fall back to the
  // server variable when the public value is still an unexpanded reference.
  if (publicUrl?.startsWith("ws")) return publicUrl;
  return requireEnv("NEON_REALTIME_URL");
}

const baseUrl = (process.env.APP_BASE_URL ?? "http://127.0.0.1:3000").replace(
  /\/$/,
  "",
);
const databaseUrl = requireEnv("DATABASE_URL");
const companionId = randomUUID();
const firstSessionId = randomUUID();
const liveSessionId = randomUUID();
const companionName = `App Realtime Check ${Date.now()}`;
const client = createRealtimeClient({ url: realtimeUrl() });
let subscription: LiveSubscription | undefined;

async function connectDatabase() {
  let lastError: unknown;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const candidate = new Client({
      connectionString: databaseUrl.replace(
        "sslmode=require",
        "sslmode=verify-full",
      ),
      connectionTimeoutMillis: 30_000,
    });

    try {
      await candidate.connect();
      return candidate;
    } catch (error) {
      lastError = error;
      await candidate.end().catch(() => {});
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 2_000));
      }
    }
  }

  throw lastError;
}

const db = await connectDatabase();

try {
  await db.query(
    `insert into companions (id, name, subject, topic, voice, style, duration, author)
     values ($1, $2, 'science', 'App-level realtime verification', 'female', 'casual', 15, 'app-check')`,
    [companionId, companionName],
  );
  await db.query(
    `insert into session_history (id, companion_id, user_id)
     values ($1, $2, 'app-check')`,
    [firstSessionId, companionId],
  );

  let page: Response | undefined;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    page = await fetch(`${baseUrl}/`);
    if (page.status === 200) break;
    await new Promise((resolve) => setTimeout(resolve, 1_500));
  }

  assert.equal(page?.status, 200, `home page returned ${page?.status}`);
  const html = await page.text();
  assert.ok(
    html.includes(companionName),
    "home page did not render the inserted companion",
  );
  assert.ok(
    html.includes("sealedQuery"),
    "home page did not embed a sealed Realtime query",
  );
  console.log("✓ App page: server-rendered DB row and sealed Realtime query present");

  const response = await fetch(`${baseUrl}/api/realtime/recent-sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ limit: 10 }),
  });

  assert.equal(response.status, 200, `sealed query API returned ${response.status}`);
  const sealedQuery = await response.json();
  assert.equal(typeof sealedQuery.capability, "string");
  console.log("✓ App API: sealed Realtime capability issued");

  subscription = client.subscribe(sealedQuery, { initialData: [] }) as LiveSubscription;
  await subscription.awaitRows(
    (rows) => rows.some((row) => row.sessionId === firstSessionId),
    20_000,
  );
  console.log("✓ Browser client: initial live snapshot from app-issued capability");

  await db.query(
    `insert into session_history (id, companion_id, user_id)
     values ($1, $2, 'app-check')`,
    [liveSessionId, companionId],
  );

  await subscription.awaitRows(
    (rows) => rows.some((row) => row.sessionId === liveSessionId),
    20_000,
  );
  console.log("✓ Browser client: live insert appeared without refetch");
} finally {
  subscription?.unsubscribe();
  client.close();
  await db.query(`delete from session_history where companion_id = $1`, [
    companionId,
  ]);
  await db.query(`delete from companions where id = $1`, [companionId]);
  await db.end();
}

console.log("All app-level Neon checks passed.");
process.exit(0);
