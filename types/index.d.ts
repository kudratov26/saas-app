type Subject =
  | "maths"
  | "language"
  | "science"
  | "history"
  | "coding"
  | "geography"
  | "economics"
  | "finance"
  | "business";

interface Companion {
  id: string;
  name: string;
  subject: Subject;
  topic: string;
  voice: string;
  style: string;
  duration: number;
  author: string;
  created_at: Date;
}

interface CompanionSummary {
  id: string;
  name: string;
  subject: Subject;
  topic: string;
  duration: number;
}

interface SessionCompanion extends CompanionSummary {
  sessionId: string;
  hasTranscript: boolean;
}

interface CreateCompanion {
  name: string;
  subject: string;
  topic: string;
  voice: string;
  style: string;
  duration: number;
}

interface GetAllCompanions {
  limit?: number;
  page?: number;
  subject?: string | string[];
  topic?: string | string[];
}

interface SearchParams {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

interface SavedMessage {
  role: "user" | "system" | "assistant";
  content: string;
}

interface TranscriptDocument {
  version: 1;
  sessionId: string;
  companionId: string;
  completedAt: string;
  messages: SavedMessage[];
}

interface CompanionComponentProps {
  companionId: string;
  subject: string;
  topic: string;
  name: string;
  duration: number;
  userName: string;
  userImage: string;
  voice: string;
  style: string;
}
