/**
 * Hosts that are this same machine.
 *
 * The API keeps the same list for the opposite purpose — it refuses these in production,
 * because a database or mail server on loopback is the local stack left in the deployment
 * (apps/api `src/config/env.ts`). Here they are the one case where plaintext is fine:
 * traffic that never leaves the host cannot be read off a wire.
 */
const SAME_MACHINE = ['localhost', '127.0.0.1', '::1', '0.0.0.0'];

function isSameMachine(hostname: string): boolean {
  return SAME_MACHINE.includes(hostname.replace(/^\[|\]$/g, '').toLowerCase());
}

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
 * Being *set* was the whole of the check, and that is not enough. Every request this admin
 * makes carries `Authorization: Bearer <access token>` (`api-client.ts`), and the login
 * form posts an administrator's password. Over `http://` to anything but this machine,
 * both cross a network in the clear — and the deployment would look perfectly healthy
 * while doing it, which is why it needs a guard rather than a note in a runbook. So in
 * production a remote API must be `https`. Loopback stays allowed: an admin and an API
 * sharing a host is a normal deployment, and that traffic never reaches a wire.
 *
 * A value that is not a URL at all is refused everywhere, not only in production. `fetch`
 * would reject it and `apiFetch` reports every failure as "Could not reach the API" —
 * sending the operator after the same healthy API, for a typo in their own configuration.
 *
 * Resolved when it is first needed rather than at module load, because `next build` runs
 * with NODE_ENV=production and a build must not require runtime configuration.
 */
export function apiUrl(): string {
  const configured = process.env.API_URL;

  if (!configured) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'API_URL is not set. The admin has no address for the API and will not guess one in production.',
      );
    }
    // 127.0.0.1, not localhost: Node resolves localhost to ::1 (IPv6) first, while the API
    // binds IPv4.
    return 'http://127.0.0.1:3000';
  }

  if (!URL.canParse(configured)) {
    throw new Error(
      `API_URL is not a URL: "${configured}". It needs a scheme, for example https://api.example.com.`,
    );
  }

  const url = new URL(configured);

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`API_URL must be http or https, not "${url.protocol}".`);
  }

  if (
    process.env.NODE_ENV === 'production' &&
    url.protocol === 'http:' &&
    !isSameMachine(url.hostname)
  ) {
    throw new Error(
      `API_URL is plaintext http to ${url.hostname}. Every request carries an admin access token and the login form carries a password; both would cross the network in the clear. Use https, or an address on this machine.`,
    );
  }

  return configured;
}
