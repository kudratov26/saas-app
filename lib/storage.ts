import "server-only";

import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";

export const TRANSCRIPT_BUCKET =
  process.env.NEON_STORAGE_BUCKET ?? "session-transcripts";

let transcriptFiles: Files | null = null;

function getTranscriptFiles() {
  if (!transcriptFiles) {
    transcriptFiles = new Files({
      adapter: neon({ bucket: TRANSCRIPT_BUCKET }),
    });
  }

  return transcriptFiles;
}

export function transcriptKey(userId: string, sessionId: string) {
  return `transcripts/${userId}/${sessionId}.json`;
}

export async function uploadTranscript(
  key: string,
  transcript: TranscriptDocument,
) {
  await getTranscriptFiles().upload(key, JSON.stringify(transcript, null, 2), {
    contentType: "application/json",
    cacheControl: "private, max-age=0, no-store",
  });
}

export async function getTranscriptDownloadUrl(key: string) {
  return getTranscriptFiles().url(key, {
    expiresIn: 300,
    responseContentDisposition: 'attachment; filename="session-transcript.json"',
  });
}

export async function deleteTranscript(key: string) {
  try {
    await getTranscriptFiles().delete(key);
  } catch (error) {
    // Cleanup is best effort. Do not mask the original session error.
    console.error("Failed to delete transcript object", error);
  }
}
