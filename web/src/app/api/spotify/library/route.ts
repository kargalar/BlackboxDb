import { createHash, randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

const path = '/api/spotify/library/';
const stateCookie = 'spotify-library-state';
const tokenCookie = 'spotify-library-token';
const noStore = { 'Cache-Control': 'no-store' };

function settings() {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  let redirectUri: URL;
  try {
    redirectUri = new URL(process.env.SPOTIFY_REDIRECT_URI ?? '');
  } catch {
    return null;
  }
  if (
    !clientId ||
    redirectUri.pathname !== path ||
    redirectUri.search ||
    redirectUri.hash ||
    redirectUri.username ||
    redirectUri.password
  )
    return null;
  if (
    redirectUri.protocol !== 'https:' &&
    !(redirectUri.protocol === 'http:' && redirectUri.hostname === '127.0.0.1')
  )
    return null;
  return { clientId, redirectUri };
}

function cookieOptions(redirectUri: URL, maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: redirectUri.protocol === 'https:',
    path,
    maxAge,
  };
}

function libraryItem(input: unknown) {
  if (!input || typeof input !== 'object') return null;
  const { type, id, contentId } = input as Record<string, unknown>;
  if (
    (type !== 'album' && type !== 'track') ||
    typeof id !== 'string' ||
    !/^[a-zA-Z0-9]{22}$/.test(id)
  )
    return null;
  if (typeof contentId !== 'string' || !/^[a-zA-Z0-9_-]{1,255}$/.test(contentId)) return null;
  return { uri: `spotify:${type}:${id}`, contentId, type, id };
}

async function saveItem(uri: string, token: string) {
  const url = new URL('https://api.spotify.com/v1/me/library');
  url.searchParams.set('uris', uri);
  const response = await fetch(url, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8_000),
  });
  return response.status;
}

export async function POST(request: NextRequest) {
  const config = settings();
  if (!config) return NextResponse.json({ status: 'unavailable' }, { status: 503 });
  const { clientId, redirectUri } = config;
  if (request.headers.get('origin') !== redirectUri.origin)
    return new NextResponse(null, { status: 403 });
  const item = libraryItem(await request.json().catch(() => null));
  if (!item) return new NextResponse(null, { status: 400 });

  const token = request.cookies.get(tokenCookie)?.value;
  if (token) {
    const status = await saveItem(item.uri, token).catch(() => 502);
    if (status >= 200 && status < 300)
      return NextResponse.json({ status: 'saved' }, { headers: noStore });
    if (status !== 401) return NextResponse.json({ status: 'failed' }, { status: 502 });
  }

  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const authorize = new URL('https://accounts.spotify.com/authorize');
  authorize.search = new URLSearchParams({
    client_id: clientId,
    scope: 'user-library-modify',
    response_type: 'code',
    redirect_uri: redirectUri.href,
    state,
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  }).toString();
  const response = NextResponse.json(
    { status: 'authorize', url: authorize.href },
    { headers: noStore }
  );
  response.cookies.set(
    stateCookie,
    JSON.stringify({ ...item, state, verifier }),
    cookieOptions(redirectUri, 600)
  );
  return response;
}

export async function GET(request: NextRequest) {
  const config = settings();
  const query = request.nextUrl.searchParams;
  if (!query.has('state') && !query.has('code') && !query.has('error')) {
    return NextResponse.json({ enabled: config !== null }, { headers: noStore });
  }
  if (!config) return new NextResponse(null, { status: 503 });
  const { clientId, redirectUri } = config;

  let pending;
  try {
    pending = JSON.parse(request.cookies.get(stateCookie)?.value ?? 'null');
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const item = libraryItem(pending);
  if (
    !item ||
    !query.get('state') ||
    query.get('state') !== pending.state ||
    typeof pending.verifier !== 'string'
  ) {
    return new NextResponse(null, { status: 400 });
  }

  const returnUrl = new URL(`/content/music/${item.contentId}/`, redirectUri);
  let accessToken: string | undefined;
  let expiresIn = 0;
  let result = 'failed';
  const code = query.get('code');
  if (code) {
    try {
      const response = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        body: new URLSearchParams({
          client_id: clientId,
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri.href,
          code_verifier: pending.verifier,
        }),
        signal: AbortSignal.timeout(8_000),
      });
      if (response.ok) {
        const token: { access_token?: unknown; expires_in?: number } = await response.json();
        if (typeof token.access_token === 'string') {
          accessToken = token.access_token;
          expiresIn = Math.min(3600, token.expires_in ?? 0);
          const status = await saveItem(item.uri, token.access_token);
          if (status >= 200 && status < 300) result = 'saved';
        }
      }
    } catch {
      result = 'failed';
    }
  }

  returnUrl.searchParams.set('spotify', result);
  returnUrl.hash = 'album-tracks';
  const redirect = NextResponse.redirect(returnUrl, { status: 303, headers: noStore });
  redirect.cookies.set(stateCookie, '', cookieOptions(redirectUri, 0));
  if (accessToken && expiresIn > 0)
    redirect.cookies.set(tokenCookie, accessToken, cookieOptions(redirectUri, expiresIn));
  return redirect;
}
