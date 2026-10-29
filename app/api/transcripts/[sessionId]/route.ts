import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { getTranscriptKeyForSession } from "@/lib/data/companions";
import { getTranscriptDownloadUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { userId } = await auth();

  if (!userId) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { sessionId } = await params;
  const transcriptKey = await getTranscriptKeyForSession(sessionId, userId);

  if (!transcriptKey) {
    return new NextResponse("Transcript not found", { status: 404 });
  }

  const downloadUrl = await getTranscriptDownloadUrl(transcriptKey);

  return NextResponse.redirect(downloadUrl, {
    status: 302,
    headers: { "Cache-Control": "private, no-store" },
  });
}
