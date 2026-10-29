import { NextResponse } from "next/server";

import { sealRecentSessions } from "@/lib/realtime";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let limit = 10;

  try {
    const body = (await request.json()) as { limit?: unknown };

    if (typeof body.limit === "number" && Number.isFinite(body.limit)) {
      limit = Math.min(Math.max(Math.trunc(body.limit), 1), 50);
    }
  } catch {
    // Keep the default limit when the body is absent or not JSON.
  }

  try {
    const sealedQuery = await sealRecentSessions(limit);

    if (!sealedQuery) {
      return NextResponse.json(
        { error: "Realtime is not configured" },
        { status: 503 },
      );
    }

    return NextResponse.json(sealedQuery, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Failed to seal recent sessions query", error);

    return NextResponse.json(
      { error: "Realtime is unavailable" },
      { status: 503 },
    );
  }
}
