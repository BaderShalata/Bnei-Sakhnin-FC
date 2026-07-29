import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import proxy from './proxy';

/**
 * The proxy's decision table.
 *
 * This is the code that stopped every operator being locked out fifteen minutes after
 * signing in, and it was verified by driving a browser — which found the bug but leaves
 * nothing behind to stop it coming back. The cost of a regression here is the whole admin
 * becoming unusable a quarter of an hour after anyone signs in, on a path nobody exercises
 * in a quick manual check because they finish inside the window.
 *
 * The real `proxy` is called, not an extracted copy of its logic. A test of a shadow
 * function proves the shadow works.
 */

const COOKIE = 'sakhnin_admin_session';

function token(secondsFromNow: number): string {
  const claims = { sub: 'user-1', exp: Math.floor(Date.now() / 1000) + secondsFromNow };
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'HS256' })}.${b64(claims)}.signature`;
}

function request(path: string, cookie?: string): NextRequest {
  return new NextRequest(`http://admin.test${path}`, {
    headers: cookie ? { cookie: `${COOKIE}=${encodeURIComponent(cookie)}` } : {},
  });
}

const session = (accessToken: string, refreshToken = 'refresh-1') =>
  JSON.stringify({ accessToken, refreshToken });

/** Where a response sends the browser, or null if it lets the request through. */
const redirectTo = (response: Response): string | null => {
  const location = response.headers.get('location');
  return location ? new URL(location).pathname : null;
};

/** True when the response clears the session cookie. */
const clearsCookie = (response: Response): boolean => {
  const header = response.headers.get('set-cookie') ?? '';
  return header.includes(`${COOKIE}=;`) || /Max-Age=0/i.test(header);
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('proxy', () => {
  it('lets a request through when the token has plenty of life left', async () => {
    const response = await proxy(request('/content', session(token(600))));

    expect(redirectTo(response)).toBeNull();
    // No refresh: rotating a perfectly good token wastes one and, if two requests raced,
    // would present an already-rotated token and revoke the family.
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refreshes a token that is about to expire, and keeps the new pair', async () => {
    // Refreshing *before* expiry rather than after: a token that dies mid-render is a 401
    // the render cannot recover from.
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ accessToken: token(900), refreshToken: 'refresh-2' }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const response = await proxy(request('/content', session(token(10))));

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(redirectTo(response)).toBeNull();

    const setCookie = response.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain(COOKIE);
    expect(decodeURIComponent(setCookie)).toContain('refresh-2');
  });

  it('signs the operator out when the refresh is rejected', async () => {
    // A revoked family, or a refresh token past its own life. Nothing can save this.
    fetchMock.mockResolvedValue(new Response('{}', { status: 401 }));

    const response = await proxy(request('/content', session(token(-60))));

    expect(redirectTo(response)).toBe('/login');
    // Clearing the cookie is what stops the loop: redirecting to /login and leaving it
    // behind means the next request bounces straight back here.
    expect(clearsCookie(response)).toBe(true);
  });

  it('does not sign anyone out because the API is unreachable', async () => {
    // The distinction the whole fix turns on. A network blip is not a signed-out operator,
    // and treating it as one loses their place for nothing.
    fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));

    const response = await proxy(request('/content', session(token(-60))));

    expect(redirectTo(response)).toBeNull();
    expect(clearsCookie(response)).toBe(false);
  });

  it('does not sign anyone out when the API returns a 500', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 500 }));

    const response = await proxy(request('/content', session(token(-60))));

    expect(redirectTo(response)).toBeNull();
    expect(clearsCookie(response)).toBe(false);
  });

  it('sends a request with no cookie to the login page', async () => {
    const response = await proxy(request('/content'));
    expect(redirectTo(response)).toBe('/login');
  });

  it('clears a malformed cookie rather than bouncing on it forever', async () => {
    const response = await proxy(request('/content', 'not json at all'));

    expect(redirectTo(response)).toBe('/login');
    expect(clearsCookie(response)).toBe(true);
  });

  it('treats a token with no exp as expired rather than trusting it', async () => {
    // Refreshing something that might be fine costs one round trip. Using something that
    // is not fine costs the operator their session.
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ accessToken: token(900), refreshToken: 'refresh-2' }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    const noExp = `${Buffer.from('{}').toString('base64url')}.${Buffer.from(
      JSON.stringify({ sub: 'user-1' }),
    ).toString('base64url')}.sig`;

    await proxy(request('/content', session(noExp)));

    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('lets the logout route through even though a cookie exists', async () => {
    // The route that clears the cookie has to be reachable while a cookie still exists,
    // or it can never be reached at all.
    const response = await proxy(request('/logout', session(token(600))));

    expect(redirectTo(response)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends a signed-in operator away from the login page', async () => {
    const response = await proxy(request('/login', session(token(600))));
    expect(redirectTo(response)).toBe('/');
  });

  it('lets a signed-out visitor see the login page', async () => {
    const response = await proxy(request('/login'));
    expect(redirectTo(response)).toBeNull();
  });
});
