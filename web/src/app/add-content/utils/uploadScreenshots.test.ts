import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { afterEach, expect, it, vi } from 'vitest';
import type { Screenshot } from '@/components/molecules/ScreenshotUpload';
import { uploadScreenshot } from '@/services/admin/uploadService';
import { INITIAL_FORM_DATA } from '../types';
import { applyScreenshotUploads, uploadScreenshots } from './uploadScreenshots';

vi.mock('@/services/admin/uploadService', () => ({ uploadScreenshot: vi.fn() }));
const upload = vi.mocked(uploadScreenshot);

function makeScreenshots(count: number): Screenshot[] {
  return Array.from({ length: count }, (_, index) => ({
    file: new File(['image'], `${index}.png`, { type: 'image/png' }),
    imageUrl: `blob:${index}`,
    uploadId: crypto.randomUUID(),
    order: index,
    difficulty: 3,
    isEnabledForQuiz: false,
    isSpoiler: false,
    isSensitive: false,
    isNew: true,
  }));
}

afterEach(() => {
  upload.mockReset();
  vi.useRealTimers();
});

it('preserves the selected backdrop and its alignment when screenshots upload in separate attempts', () => {
  const [selected, other] = makeScreenshots(2);
  const original = { ...INITIAL_FORM_DATA, screenshots: [selected, other], backdropUrl: `${selected.imageUrl}#focus=25,75` };
  const url = '/uploads/screenshots/temp/selected.png';

  const partial = applyScreenshotUploads(original, new Map([[selected, url]]), true);
  expect(partial.backdropUrl).toBe(`${url}#focus=25,75`);
  expect(partial.screenshots[0]).toMatchObject({ imageUrl: url, isNew: false });
  expect(partial.screenshots[1]).toBe(other);

  const complete = applyScreenshotUploads(partial, new Map([[other, '/uploads/screenshots/temp/other.png']]), true);
  expect(complete.backdropUrl).toBe(partial.backdropUrl);
});

it('finishes a 700-file queue after a temporary failure while limiting simultaneous uploads', async () => {
  vi.useFakeTimers();
  const screenshots = makeScreenshots(700);
  const progress = vi.fn();
  let active = 0;
  let peak = 0;
  let failedOnce = false;
  upload.mockImplementation(async (file) => {
    peak = Math.max(peak, ++active);
    await Promise.resolve();
    active--;
    if (file.name === '350.png' && !failedOnce) {
      failedOnce = true;
      throw new TypeError('Failed to fetch');
    }
    return `/uploads/screenshots/temp/${file.name}`;
  });

  const result = uploadScreenshots(screenshots, progress);
  await vi.runAllTimersAsync();
  expect(await result).toMatchObject({ remaining: 0, failure: undefined });
  expect((await result).completed.size).toBe(700);
  expect(progress).toHaveBeenLastCalledWith(700, 700);
  expect(peak).toBe(2);
  const retried = screenshots[350];
  expect(upload.mock.calls.filter(([file]) => file === retried.file)).toEqual([
    [retried.file, retried.uploadId],
    [retried.file, retried.uploadId],
  ]);
});

it('leaves failed files pending, continues past a bad file and pauses for a persistent outage', async () => {
  vi.useFakeTimers();
  const screenshots = makeScreenshots(5);
  const badFile = new CombinedGraphQLErrors({
    errors: [{ message: 'Invalid image', extensions: { code: 'BAD_USER_INPUT' } }],
  });
  upload.mockImplementation(async (file) => {
    if (file.name === '0.png') throw badFile;
    if (file.name === '2.png') throw new TypeError('Failed to fetch');
    return `/uploads/screenshots/temp/${file.name}`;
  });

  const uploading = uploadScreenshots(screenshots, vi.fn());
  await vi.runAllTimersAsync();
  const result = await uploading;
  expect([...result.completed.keys()]).toEqual([screenshots[1], screenshots[3]]);
  expect(result).toMatchObject({ remaining: 3, failure: { name: '2.png', pause: true } });
  expect(upload.mock.calls.map(([file]) => file.name)).toEqual([
    '0.png', '1.png', '2.png', '3.png', '2.png', '2.png',
  ]);
});
