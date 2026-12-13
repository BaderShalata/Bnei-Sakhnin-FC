import Link from 'next/link';

import styles from './dashboard.module.css';

/**
 * What an operator sees when the API is not answering.
 *
 * Before this, that produced an infinite redirect loop and Chrome's "redirected you too
 * many times. Try deleting your cookies" — advice that is both untrue and destructive,
 * since the session was fine and deleting the cookie would have thrown it away.
 *
 * The second sentence is the one that matters. An operator halfway through recording a
 * match needs to know their session survived and their work is not lost, because the
 * instinct otherwise is to sign in again on another device and make things worse.
 */
export function ApiUnavailable({ reason }: { reason?: 'outage' | 'misconfigured' }) {
  // A bad `API_URL` used to land on the panel below, which tells the operator the API or
  // its database is probably down. It sends them to investigate something that is working,
  // for a fault that is in the admin's own deployment and that no amount of looking at the
  // API will reveal. The two need different words.
  //
  // The variable is named; its value is not. This screen also renders for someone who is
  // not signed in, and the value is usually an internal address.
  if (reason === 'misconfigured') {
    return (
      <main className={styles.outage} id="main">
        <span className={styles.brandMark} aria-hidden="true" />
        <h1 className={styles.heading}>The admin is not configured correctly</h1>
        <p className={styles.muted}>
          It has no usable address for the API, so it has not tried to call one — the API
          itself is probably fine. This is a deployment setting, <code>API_URL</code>, and the
          server log says exactly what is wrong with it.
        </p>
        <Link href="/" className={styles.outageRetry}>
          Try again
        </Link>
      </main>
    );
  }

  return (
    <main className={styles.outage} id="main">
      <span className={styles.brandMark} aria-hidden="true" />
      <h1 className={styles.heading}>The administration API is not responding</h1>
      <p className={styles.muted}>
        You are still signed in — this is the server, not your session, and nothing you were
        working on has been lost. If it keeps happening, the API or its database is probably
        down.
      </p>
      {/* A link rather than a button with a handler. This renders when something is
          already broken, and a link still works when JavaScript has not loaded — Link
          emits a plain anchor and only upgrades to a soft navigation if it can. */}
      <Link href="/" className={styles.outageRetry}>
        Try again
      </Link>
    </main>
  );
}
