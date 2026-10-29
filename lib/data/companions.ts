import { query } from "@/lib/db";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string) {
  return UUID_PATTERN.test(value);
}

function normalizeFilter(value?: string | string[]) {
  const first = Array.isArray(value) ? value[0] : value;
  const trimmed = first?.trim();
  return trimmed ? trimmed : null;
}

function likePattern(value: string) {
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}

function toPositiveInteger(value: number | undefined, fallback: number) {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(1, Math.trunc(value as number));
}

export async function createCompanion(
  formData: CreateCompanion,
  author: string,
) {
  const [companion] = await query<Companion>(
    `insert into companions (name, subject, topic, voice, style, duration, author)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning id, name, subject, topic, voice, style, duration, author, created_at`,
    [
      formData.name.trim(),
      formData.subject.trim(),
      formData.topic.trim(),
      formData.voice,
      formData.style,
      formData.duration,
      author,
    ],
  );

  return companion;
}

export async function getAllCompanions({
  limit = 10,
  page = 1,
  subject,
  topic,
}: GetAllCompanions) {
  const safeLimit = Math.min(toPositiveInteger(limit, 10), 50);
  const safePage = toPositiveInteger(page, 1);
  const subjectFilter = normalizeFilter(subject);
  const topicFilter = normalizeFilter(topic);

  return query<Companion>(
    `select id, name, subject, topic, voice, style, duration, author, created_at
     from companions
     where ($1::text is null or subject ilike $1)
       and ($2::text is null or topic ilike $2 or name ilike $2)
     order by created_at desc, id desc
     limit $3 offset $4`,
    [
      subjectFilter ? likePattern(subjectFilter) : null,
      topicFilter ? likePattern(topicFilter) : null,
      safeLimit,
      (safePage - 1) * safeLimit,
    ],
  );
}

export async function getCompanion(id: string) {
  if (!isUuid(id)) return null;

  const [companion] = await query<Companion>(
    `select id, name, subject, topic, voice, style, duration, author, created_at
     from companions
     where id = $1`,
    [id],
  );

  return companion ?? null;
}

export async function getRecentSessions(limit = 10) {
  const safeLimit = Math.min(toPositiveInteger(limit, 10), 50);

  return query<SessionCompanion>(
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
    [safeLimit],
  );
}

export async function getUserSessions(userId: string, limit = 10) {
  const safeLimit = Math.min(toPositiveInteger(limit, 10), 50);

  return query<SessionCompanion>(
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
     where sh.user_id = $1
     order by sh.created_at desc, sh.id desc
     limit $2`,
    [userId, safeLimit],
  );
}

export async function getUserCompanions(author: string) {
  return query<Companion>(
    `select id, name, subject, topic, voice, style, duration, author, created_at
     from companions
     where author = $1
     order by created_at desc, id desc`,
    [author],
  );
}

export async function countUserCompanions(author: string) {
  const [row] = await query<{ count: number }>(
    `select count(*)::int as count
     from companions
     where author = $1`,
    [author],
  );

  return row?.count ?? 0;
}

export async function insertSessionHistory(input: {
  id: string;
  companionId: string;
  userId: string;
  transcriptKey: string | null;
}) {
  const [session] = await query<{ id: string; transcript_key: string | null }>(
    `insert into session_history (id, companion_id, user_id, transcript_key)
     values ($1, $2, $3, $4)
     returning id, transcript_key`,
    [input.id, input.companionId, input.userId, input.transcriptKey],
  );

  return session;
}

export async function getTranscriptKeyForSession(
  sessionId: string,
  userId: string,
) {
  if (!isUuid(sessionId)) return null;

  const [session] = await query<{ transcript_key: string | null }>(
    `select transcript_key
     from session_history
     where id = $1 and user_id = $2`,
    [sessionId, userId],
  );

  return session?.transcript_key ?? null;
}
