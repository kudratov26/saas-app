"use server";

import { auth } from "@clerk/nextjs/server";
import { z } from "zod";

import {
  countUserCompanions,
  createCompanion as insertCompanion,
  getAllCompanions as selectCompanions,
  getCompanion as selectCompanion,
  getRecentSessions as selectRecentSessions,
  getUserCompanions as selectUserCompanions,
  getUserSessions as selectUserSessions,
  insertSessionHistory,
  isUuid,
} from "@/lib/data/companions";
import {
  deleteTranscript,
  transcriptKey,
  uploadTranscript,
} from "@/lib/storage";

const createCompanionSchema = z.object({
  name: z.string().trim().min(1).max(120),
  subject: z.string().trim().min(1).max(60),
  topic: z.string().trim().min(1).max(500),
  voice: z.string().trim().min(1).max(60),
  style: z.string().trim().min(1).max(60),
  duration: z.coerce.number().int().min(1).max(240),
});

const savedMessageSchema = z.object({
  role: z.enum(["user", "system", "assistant"]),
  content: z.string().max(20_000),
});

const sessionHistorySchema = z.object({
  companionId: z.string(),
  messages: z.array(savedMessageSchema).max(2_000).optional(),
});

export const createCompanion = async (formData: CreateCompanion) => {
  const { userId: author } = await auth();

  if (!author) throw new Error("You must be signed in to create a companion.");

  const parsed = createCompanionSchema.safeParse(formData);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid companion");
  }

  return insertCompanion(parsed.data, author);
};

export const getAllCompanions = async ({
  limit = 10,
  page = 1,
  subject,
  topic,
}: GetAllCompanions) => {
  return selectCompanions({ limit, page, subject, topic });
};

export const getCompanion = async (id: string) => {
  return selectCompanion(id);
};

export const addToSessionHistory = async (input: {
  companionId: string;
  messages?: SavedMessage[];
}) => {
  const { userId } = await auth();

  if (!userId) throw new Error("You must be signed in to save a session.");

  const parsed = sessionHistorySchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid session");
  }

  if (!isUuid(parsed.data.companionId)) {
    throw new Error("Invalid companion id.");
  }

  const companion = await selectCompanion(parsed.data.companionId);

  if (!companion) throw new Error("Companion not found.");

  const sessionId = crypto.randomUUID();
  const messages = parsed.data.messages ?? [];
  const key =
    messages.length > 0 ? transcriptKey(userId, sessionId) : null;

  if (key) {
    await uploadTranscript(key, {
      version: 1,
      sessionId,
      companionId: companion.id,
      completedAt: new Date().toISOString(),
      messages,
    });
  }

  try {
    const session = await insertSessionHistory({
      id: sessionId,
      companionId: companion.id,
      userId,
      transcriptKey: key,
    });

    return {
      id: session?.id ?? sessionId,
      hasTranscript: Boolean(key),
    };
  } catch (error) {
    if (key) await deleteTranscript(key);
    throw error;
  }
};

export const getRecentSessions = async (limit = 10) => {
  return selectRecentSessions(limit);
};

export const getUserSessions = async (limit = 10) => {
  const { userId } = await auth();

  if (!userId) throw new Error("You must be signed in to view sessions.");

  return selectUserSessions(userId, limit);
};

export const getUserCompanions = async () => {
  const { userId } = await auth();

  if (!userId) throw new Error("You must be signed in to view companions.");

  return selectUserCompanions(userId);
};

export const newCompanionPermissions = async () => {
  const { userId, has } = await auth();

  if (!userId) return false;

  let limit = 0;

  if (has({ plan: "pro" })) {
    return true;
  } else if (has({ feature: "3_companion_limit" })) {
    limit = 3;
  } else if (has({ feature: "10_companion_limit" })) {
    limit = 10;
  }

  const companionCount = await countUserCompanions(userId);
  return companionCount < limit;
};
