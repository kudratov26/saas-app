import "server-only";

import type { SealedLiveQuery } from "@neon/realtime/client";
import { createRealtime, rawSql } from "@neon/realtime/server";

import { getRecentSessions } from "@/lib/data/companions";

export interface RecentSessionsLiveData {
  initialData: SessionCompanion[];
  sealedQuery: SealedLiveQuery<SessionCompanion>;
}

function getDatabaseName() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set.");
  }

  const name = new URL(databaseUrl).pathname.replace(/^\//, "");
  return decodeURIComponent(name);
}

let realtimeServer: ReturnType<typeof createRealtime> | null = null;

function hasPublicRealtimeUrl() {
  // The browser provider and the server-sealed query must agree. If the public
  // URL is missing (or an unexpanded `$NEON_REALTIME_URL` reference), keep the
  // page on the static server-rendered list.
  return /^wss?:\/\//.test(process.env.NEXT_PUBLIC_NEON_REALTIME_URL ?? "");
}

function getRealtimeServer() {
  const secret = process.env.NEON_REALTIME_SECRET;

  if (!secret || !process.env.DATABASE_URL || !hasPublicRealtimeUrl()) {
    return null;
  }

  if (!realtimeServer) {
    realtimeServer = createRealtime({
      secret,
      db: getDatabaseName(),
    });
  }

  return realtimeServer;
}

export function recentSessionsQuery(limit: number) {
  return rawSql<SessionCompanion>(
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
    [limit],
  );
}

export async function sealRecentSessions(limit = 10) {
  const server = getRealtimeServer();

  if (!server) return null;

  return server.seal({ query: recentSessionsQuery(limit) });
}

export async function loadRecentSessionsLive(
  limit = 10,
): Promise<RecentSessionsLiveData | null> {
  const server = getRealtimeServer();

  if (!server) return null;

  try {
    const [initialData, sealedQuery] = await Promise.all([
      getRecentSessions(limit),
      server.seal({ query: recentSessionsQuery(limit) }),
    ]);

    return { initialData, sealedQuery };
  } catch (error) {
    // Realtime is an enhancement. Keep the server-rendered list usable if the
    // sealed query cannot be created.
    console.error("Falling back to static recent sessions", error);
    return null;
  }
}
