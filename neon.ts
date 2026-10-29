import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Realtime serves the "Recently completed sessions" list on the home page.
  // Restrict allowedOrigins to the production domain before going live publicly.
  preview: {
    realtime: true,
  },
  auth: false,
  buckets: {
    // Private bucket for session transcript JSON. Downloads go through a
    // Clerk-protected API route that issues short-lived presigned URLs.
    "session-transcripts": { access: "private" },
  },
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      // Run `neon checkout <name>` to create a new branch with these settings
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
