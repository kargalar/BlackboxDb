import { afterEach, expect, it, vi } from 'vitest';
import { uploadScreenshot } from './uploadService';

afterEach(() => vi.unstubAllGlobals());

it('refreshes an expired session and replays the same multipart screenshot upload', async () => {
  const screenshot = new File(['image'], 'screenshot.png', { type: 'image/png' });
  const uploadId = crypto.randomUUID();
  const url = '/uploads/screenshots/temp/screenshot.png';
  const json = (body: object) => Response.json(body);
  const request = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(json({
      errors: [{ message: 'Access denied', extensions: { code: 'UNAUTHENTICATED' } }],
    }))
    .mockResolvedValueOnce(json({ data: { refreshToken: { user: { id: 'admin' } } } }))
    .mockResolvedValueOnce(json({ data: { uploadScreenshot: url } }));
  vi.stubGlobal('fetch', request);

  await expect(uploadScreenshot(screenshot, uploadId)).resolves.toBe(url);
  expect(request).toHaveBeenCalledTimes(3);
  expect(request.mock.calls[1][1]?.body).toContain('mutation RefreshToken');
  for (const index of [0, 2]) {
    const options = request.mock.calls[index][1];
    expect(options?.headers).toMatchObject({ 'apollo-require-preflight': 'true' });
    expect(options?.body).toBeInstanceOf(FormData);
    const body = options?.body as FormData;
    expect(JSON.parse(body.get('operations') as string).variables).toEqual({ file: null, uploadId });
    expect(body.get('1')).toMatchObject({
      name: screenshot.name,
      type: screenshot.type,
      size: screenshot.size,
    });
  }
});
