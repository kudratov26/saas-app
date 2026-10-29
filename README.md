# Converso

A Next.js 15 voice-tutoring app. Clerk handles authentication, Vapi powers the
voice calls, and Neon provides Postgres, private object storage, and Realtime.

## Stack

- **Next.js 15** (App Router) + React 19 + TypeScript
- **Clerk** for authentication
- **Vapi** for voice calls
- **Neon Postgres** for companions and session history
- **Neon Object Storage** for private session transcripts
- **Neon Realtime** for the live "Recently completed sessions" list
- **Sentry** for error monitoring

## Prerequisites

- Node.js 24 (the Neon CLI requires Node 22+)
- npm
- A Neon account and the `neon` CLI (`npm i -g neon`)
- Clerk, Vapi, and Sentry credentials

## Setup

```bash
npm install
neon login
neon init -y \
  --org-id org-snowy-forest-71624435 \
  --project-id spring-math-05297041 \
  --branch production \
  --services postgres,object-storage,realtime
neon deploy
```

`neon deploy` applies `neon.ts`, creates the private `session-transcripts`
bucket, enables Realtime, and pulls the service credentials into `.env.local`.
If the project is already linked (`.neon` exists), only `neon deploy` is needed.

Then add the Clerk, Vapi, and Sentry values from `.env.local.example` to
`.env.local` and apply the database schema:

```bash
npm run db:migrate
npm run dev
```

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled Neon Postgres connection used by the app |
| `DATABASE_URL_UNPOOLED` | Direct connection used by migrations and smoke tests |
| `NEON_REALTIME_URL` | Realtime WebSocket endpoint (server) |
| `NEON_REALTIME_SECRET` | Realtime capability secret (server only) |
| `NEXT_PUBLIC_NEON_REALTIME_URL` | Realtime WebSocket endpoint exposed to the browser |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | Neon Object Storage credential |
| `AWS_ENDPOINT_URL_S3` / `AWS_REGION` | Neon Object Storage endpoint and signing region |
| `NEON_STORAGE_BUCKET` | Transcript bucket name (defaults to `session-transcripts`) |

`neon deploy` writes the Neon values. Never expose `NEON_REALTIME_SECRET`,
`DATABASE_URL`, or the AWS credential to the browser.

### Commands

```bash
npm run dev         # Start the development server
npm run build       # Production build
npm run start       # Start the production server
npm run db:migrate  # Apply db/schema.sql to Neon Postgres
npm run db:smoke    # Exercise Postgres, Object Storage, and Realtime directly
npm run test:app    # Exercise the running app's page, API, and Realtime client
```

`npm run test:app` expects `npm run start` (or `npm run dev`) to be running at
`http://127.0.0.1:3000`. Override the target with `APP_BASE_URL`.

## Data model

`db/schema.sql` creates:

- `companions` — lessons created by signed-in users
- `session_history` — completed sessions, optionally linked to a transcript
- `pg_trgm` GIN indexes for companion search

The schema is idempotent and applied by `scripts/migrate.mjs`.

## Neon integrations

### Postgres

`lib/db.ts` owns a lazy `pg.Pool` using the pooled `DATABASE_URL`. On Vercel it
calls `attachDatabasePool` so idle connections are drained before the function
instance is frozen. Queries live in `lib/data/companions.ts` and are
parameterized.

### Object Storage

`lib/storage.ts` uses the Files SDK Neon adapter and the private
`session-transcripts` bucket. When a call ends, `CompanionComponent` sends the
final transcript to the `addToSessionHistory` server action, which uploads
`transcripts/<userId>/<sessionId>.json` and records the key in
`session_history.transcript_key`. The Clerk-protected route
`/api/transcripts/[sessionId]` checks ownership and redirects to a five-minute
presigned URL.

### Realtime

`lib/realtime.ts` seals a raw SQL query for the recent-sessions list. The home
page renders the initial rows on the server and embeds the sealed query for
`useLiveQuery`. `POST /api/realtime/recent-sessions` issues fresh sealed
queries when the client's capability expires. If Realtime is not configured or
sealing fails, the page falls back to the server-rendered list.

Production origins should be restricted before launch by changing
`preview.realtime` in `neon.ts`:

```ts
preview: {
  realtime: { allowedOrigins: ["https://your-domain.example"] },
},
```

Then run `neon deploy` to apply the change.

## Supabase migration note

The app previously used Supabase. The Supabase project hostname no longer
resolves, so existing rows could not be exported. The Neon schema was recreated
from the application's data model; any data that still exists in the old
Supabase project must be exported separately and imported into Neon.

## Deployment

Set all server-side environment variables in the hosting provider. On Vercel:

- Build with `npm run build`.
- Run `npm run db:migrate` once against the target branch.
- Keep `DATABASE_URL` pooled for runtime and use `DATABASE_URL_UNPOOLED` only
  for migrations and administrative scripts.
- Add the deployed origin to `preview.realtime.allowedOrigins` in `neon.ts` and
  run `neon deploy`.

Sentry source-map upload uses `SENTRY_AUTH_TOKEN`; builds work without it.
