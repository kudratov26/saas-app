import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";
import { Client } from "pg";
import WebSocket from "ws";

interface SmokeSessionRow {
  sessionId: string;
  hasTranscript: boolean;
  id: string;
  name: string;
  subject: string;
  topic: string;
  duration: number;
}

function requireEnv(name: string) {
  const value = process.env[name];

  if (!value) throw new Error(`${name} is required. Run \`neon deploy\` first.`);
  return value;
}

function databaseName(databaseUrl: string) {
  return decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\//, ""));
}

async function main() {
  const databaseUrl = requireEnv("DATABASE_URL_UNPOOLED");
  const bucket = process.env.NEON_STORAGE_BUCKET ?? "session-transcripts";
  const realtimeUrl = requireEnv("NEON_REALTIME_URL");

  if (typeof globalThis.WebSocket === "undefined") {
    Object.assign(globalThis, { WebSocket });
  }

  const { createRealtime, rawSql } = await import("@neon/realtime/server");

  const client = new Client({
    connectionString: databaseUrl.replace(
      "sslmode=require",
      "sslmode=verify-full",
    ),
  });
  const files = new Files({ adapter: neon({ bucket }) });
  const companionId = randomUUID();
  const firstSessionId = randomUUID();
  const liveSessionId = randomUUID();
  const storageKey = `smoke/${randomUUID()}.json`;
  let realtime: { close(): void } | null = null;

  await client.connect();

  try {
    // Postgres
    await client.query(
      `insert into companions (id, name, subject, topic, voice, style, duration, author)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        companionId,
        "Neon Smoke Companion",
        "science",
        "End-to-end service verification",
        "female",
        "casual",
        15,
        "smoke-test",
      ],
    );

    const companionRead = await client.query<{ name: string; author: string }>(
      `select name, author from companions where id = $1`,
      [companionId],
    );

    assert.equal(companionRead.rows.length, 1);
    assert.equal(companionRead.rows[0]?.author, "smoke-test");

    await client.query(
      `insert into session_history (id, companion_id, user_id, transcript_key)
       values ($1, $2, $3, $4)`,
      [firstSessionId, companionId, "smoke-test", storageKey],
    );

    const sessionRead = await client.query<{ session_id: string }>(
      `select sh.id as session_id
       from session_history sh
       join companions c on c.id = sh.companion_id
       where sh.id = $1 and c.id = $2`,
      [firstSessionId, companionId],
    );

    assert.equal(sessionRead.rows[0]?.session_id, firstSessionId);
    console.log("✓ Postgres: insert, join, and read succeeded");

    // Object Storage
    const transcript = JSON.stringify({
      version: 1,
      sessionId: firstSessionId,
      companionId,
      messages: [{ role: "assistant", content: "Neon Object Storage smoke test" }],
    });

    await files.upload(storageKey, transcript, {
      contentType: "application/json",
    });

    const stored = await files.download(storageKey);
    assert.equal(await stored.text(), transcript);

    const signedUrl = await files.url(storageKey, { expiresIn: 120 });
    const signedResponse = await fetch(signedUrl);
    assert.ok(
      signedResponse.ok,
      `Presigned download failed with ${signedResponse.status}`,
    );
    assert.equal(await signedResponse.text(), transcript);

    await files.delete(storageKey);
    assert.equal(await files.exists(storageKey), false);
    console.log("✓ Object Storage: upload, presigned download, and delete succeeded");

    // Realtime
    const realtimeServer = createRealtime({
      secret: requireEnv("NEON_REALTIME_SECRET"),
      db: databaseName(requireEnv("DATABASE_URL")),
      url: realtimeUrl,
    });
    realtime = realtimeServer;

    const query = rawSql<SmokeSessionRow>(
      `select
         sh.id as "sessionId",
         (sh.transcript_key is not null) as "hasTranscript",
         c.id,
         c.name,
         c.subject,
         c.topic,
         c.duration
       from session_history sh
       join companions c on c.id = sh.companion_id
       order by sh.created_at desc, sh.id desc
       limit $1`,
      [50],
    );

    const subscription = await realtimeServer.subscribe(query);

    await subscription.awaitRows(
      (rows) => rows.some((row) => row.sessionId === firstSessionId),
      15_000,
    );
    console.log("✓ Realtime: initial live query snapshot received");

    await client.query(
      `insert into session_history (id, companion_id, user_id)
       values ($1, $2, $3)`,
      [liveSessionId, companionId, "smoke-test"],
    );

    await subscription.awaitRows(
      (rows) => rows.some((row) => row.sessionId === liveSessionId),
      15_000,
    );
    console.log("✓ Realtime: live update received after insert");

    subscription.unsubscribe();
  } finally {
    try {
      await client.query(
        `delete from session_history where id = any($1::uuid[])`,
        [[firstSessionId, liveSessionId]],
      );
      await client.query(`delete from companions where id = $1`, [companionId]);
    } finally {
      await client.end();
    }

    if (realtime) realtime.close();

    try {
      await files.delete(storageKey);
    } catch {
      // The successful path already deleted it.
    }
  }

  console.log("All Neon service checks passed.");
}

main().catch((error) => {
  console.error("Smoke test failed:", error);
  process.exit(1);
});
