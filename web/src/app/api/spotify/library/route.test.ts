// @vitest-environment node

import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GET, POST } from './route';

const endpoint = 'http://127.0.0.1:3000/api/spotify/library/';
const origin = new URL(endpoint).origin;
const trackId = '4iV5W9uYEdYUVa79Axb7Rh';

function saveRequest(requestOrigin = origin) {
  return new NextRequest(endpoint, {
    method: 'POST',
    headers: { origin: requestOrigin, 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'track', id: trackId, contentId: 'example-album' }),
  });
}

beforeEach(() => {
  vi.stubEnv('SPOTIFY_CLIENT_ID', 'test-client');
  vi.stubEnv('SPOTIFY_REDIRECT_URI', endpoint);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('saves the selected track after Spotify grants access and rejects mismatched state', async () => {
  const spotify = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ access_token: 'test-token', expires_in: 3600 }))
    .mockResolvedValueOnce(new Response(null, { status: 200 }));
  vi.stubGlobal('fetch', spotify);

  const authorize = await POST(saveRequest());
  const cookie = authorize.headers.get('set-cookie')!.split(';')[0];
  const location = new URL((await authorize.json()).url);
  expect(location.searchParams.get('scope')).toBe('user-library-modify');
  expect(location.searchParams.get('code_challenge_method')).toBe('S256');

  const rejected = await GET(
    new NextRequest(`${endpoint}?code=test-code&state=wrong`, { headers: { cookie } })
  );
  expect(rejected.status).toBe(400);
  expect(spotify).not.toHaveBeenCalled();

  const response = await GET(
    new NextRequest(`${endpoint}?code=test-code&state=${location.searchParams.get('state')}`, {
      headers: { cookie },
    })
  );
  expect(response.headers.get('location')).toBe(
    `${origin}/content/music/example-album/?spotify=saved#album-tracks`
  );
  const [apiUrl, request] = spotify.mock.calls[1];
  expect(apiUrl.searchParams.get('uris')).toBe(`spotify:track:${trackId}`);
  expect(request).toMatchObject({ method: 'PUT', headers: { Authorization: 'Bearer test-token' } });
});

it('rejects a save initiated outside the configured site', async () => {
  expect((await POST(saveRequest('https://elsewhere.test'))).status).toBe(403);
});
