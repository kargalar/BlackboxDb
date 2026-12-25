import { CombinedGraphQLErrors, ServerError, ServerParseError } from '@apollo/client/errors';
import type { Screenshot } from '@/components/molecules/ScreenshotUpload';
import { getImageFocus, getImageSource, withImageFocus } from '@/lib/image-focus';
import { uploadScreenshot } from '@/services/admin/uploadService';
import type { AddContentFormData } from '../types';

const CONCURRENT_UPLOADS = 2;
const MAX_ATTEMPTS = 3;

export function applyScreenshotUploads(
  form: AddContentFormData,
  completed: ReadonlyMap<Screenshot, string>,
  updateBackdrop: boolean,
): AddContentFormData {
  const backdropSource = updateBackdrop && form.backdropUrl ? getImageSource(form.backdropUrl) : undefined;
  let backdropUrl = form.backdropUrl;
  const screenshots = form.screenshots.map((screenshot) => {
    const url = completed.get(screenshot);
    if (!url) return screenshot;
    if (screenshot.imageUrl === backdropSource && form.backdropUrl) {
      backdropUrl = withImageFocus(url, getImageFocus(form.backdropUrl));
    }
    return { ...screenshot, imageUrl: url, file: undefined, base64: undefined, isNew: false };
  });
  return { ...form, screenshots, backdropUrl };
}

function httpStatus(error: unknown) {
  return ServerError.is(error) || ServerParseError.is(error) ? error.statusCode : undefined;
}

function hasErrorCode(error: unknown, code: string) {
  return CombinedGraphQLErrors.is(error) && error.errors.some((item) => item.extensions?.code === code);
}

function isRetryable(error: unknown) {
  const status = httpStatus(error);
  return status === 408 || status === 429 || (status !== undefined && status >= 500) ||
    error instanceof TypeError ||
    (error instanceof DOMException && ['AbortError', 'TimeoutError'].includes(error.name)) ||
    hasErrorCode(error, 'SCREENSHOT_UPLOAD_FAILED');
}

function retryDelay(error: unknown, attempt: number) {
  const response = ServerError.is(error) || ServerParseError.is(error) ? error.response : undefined;
  const retryAfter = response?.headers.get('retry-after');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    const wait = Number.isFinite(seconds) ? seconds * 1_000 : Date.parse(retryAfter) - Date.now();
    if (Number.isFinite(wait)) return Math.max(0, wait);
  }
  return 1_000 * 2 ** attempt;
}

async function uploadWithRetry(file: File, uploadId: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await uploadScreenshot(file, uploadId);
    } catch (error) {
      if (attempt + 1 >= MAX_ATTEMPTS || !isRetryable(error)) throw error;

      const delay = retryDelay(error, attempt);
      if (delay > 30_000) throw error;
      await new Promise<void>((resolve) => setTimeout(resolve, delay));
    }
  }
}

async function uploadPendingScreenshot(screenshot: Screenshot, index: number) {
  const name = screenshot.file?.name || screenshot.fileName || `screenshot-${index + 1}.jpg`;
  let file: File;
  try {
    if (screenshot.file) {
      file = screenshot.file;
    } else {
      if (!screenshot.base64?.startsWith('data:')) throw new Error('Missing image data');
      const image = await (await fetch(screenshot.base64)).blob();
      file = new File([image], name, { type: image.type });
    }
  } catch (error) {
    return { screenshot, failure: { name, error, pause: false } };
  }

  try {
    const url = await uploadWithRetry(file, screenshot.uploadId ?? crypto.randomUUID());
    return { screenshot, url };
  } catch (error) {
    const pause = httpStatus(error) !== 413 && !hasErrorCode(error, 'BAD_USER_INPUT');
    return { screenshot, failure: { name, error, pause } };
  }
}

export async function uploadScreenshots(
  screenshots: Screenshot[],
  onProgress: (completed: number, total: number) => void,
) {
  const completed = new Map<Screenshot, string>();
  const pending = screenshots.filter((screenshot) => screenshot.isNew);
  const total = pending.length;
  let failure: { name: string; error: unknown; pause: boolean } | undefined;
  if (total) onProgress(0, total);

  for (let offset = 0; offset < total; offset += CONCURRENT_UPLOADS) {
    const batch = pending.slice(offset, offset + CONCURRENT_UPLOADS);
    const results = await Promise.all(batch.map(async (screenshot, index) => {
      const result = await uploadPendingScreenshot(screenshot, offset + index);
      if (result.url) {
        completed.set(screenshot, result.url);
        onProgress(completed.size, total);
      }
      return result;
    }));

    const pause = results.find((result) => result.failure?.pause)?.failure;
    if (pause) {
      failure = pause;
      break;
    }
    failure ??= results.find((result) => result.failure)?.failure;
  }

  return { completed, remaining: total - completed.size, failure };
}
