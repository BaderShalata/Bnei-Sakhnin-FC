# apps/admin — Next.js staff administration

**Built.** Content (with scheduling and preview), matches and the match-day operator
console, squad, coaching staff, the audit log, and an overview.

Next.js 16 App Router, server components and server actions throughout. The API token lives
in an httpOnly cookie and never reaches the browser — that is why every call goes through a
server component or action rather than from the client.

## Running it

```bash
cp .env.example .env.local
npm run dev -w @sakhnin/admin      # http://localhost:3001
```

`API_URL` must be set in a deployed environment. The admin refuses to guess in production
rather than falling back to localhost, because a fallback there reports "the administration
API is not responding" and sends whoever is on call to investigate a healthy API.

## Two things that will bite

- **`middleware.ts` is `proxy.ts` in Next 16**, and the export must be named `proxy`. It is
  also the only place a navigation can set a cookie, which is why the session refresh lives
  there rather than in the API client.
- **Restart `next start` after a rebuild.** Serving from a rebuilt `.next` hands out chunks
  from two builds, and the symptom looks exactly like a bug in whatever you touched last.
