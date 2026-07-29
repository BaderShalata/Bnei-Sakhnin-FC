/**
 * Where the API lives.
 *
 * The localhost fallback is for local development and must not survive into production:
 * an admin deployed without `API_URL` would quietly talk to `127.0.0.1:3000`, find
 * nothing, and show the operator "the administration API is not responding" — sending them
 * to investigate an API that is perfectly healthy. The cause and the symptom would be in
 * different places.
 *
 * So in production an unset value is an error naming the variable. The API applies the
 * same rule to itself: "no default that would be unsafe in production" (apps/api
 * src/config/env.ts).
 *
 * Resolved when it is first needed rather than at module load, because `next build` runs
 * with NODE_ENV=production and a build must not require runtime configuration.
 */
export function apiUrl(): string {
  const configured = process.env.API_URL;
  if (configured) return configured;

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'API_URL is not set. The admin has no address for the API and will not guess one in production.',
    );
  }

  // 127.0.0.1, not localhost: Node resolves localhost to ::1 (IPv6) first, while the API
  // binds IPv4.
  return 'http://127.0.0.1:3000';
}
