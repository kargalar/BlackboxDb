import fs from "fs";
import path from "path";
import { createHash, randomBytes } from "crypto";

export const MAX_SCREENSHOT_FILE_SIZE_GB = 1;
export const MAX_SCREENSHOT_FILE_SIZE_MB = MAX_SCREENSHOT_FILE_SIZE_GB * 1024;
export const MAX_SCREENSHOT_FILE_SIZE = MAX_SCREENSHOT_FILE_SIZE_GB * 1024 * 1024 * 1024;
export const MAX_SCREENSHOT_FILE_SIZE_LABEL = `${MAX_SCREENSHOT_FILE_SIZE_GB} GB`;

export class ScreenshotFileError extends Error {}

const CONTENT_TYPE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

export function detectImageMimeType(buffer: Buffer): string {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (buffer.subarray(0, 6).toString("ascii").match(/^GIF8[79]a$/)) return "image/gif";
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  if (buffer.subarray(4, 12).toString("ascii").includes("ftypavif")) return "image/avif";
  throw new Error("Only JPEG, PNG, WebP, GIF, and AVIF image files are supported");
}

export function isLocalScreenshotUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return url.startsWith("/uploads/screenshots/");
}

export async function saveLocalScreenshot(
  fileInput: string | Buffer,
  contentId?: string | null,
  fileName?: string
): Promise<{ filePath: string; url: string }> {
  let buffer: Buffer;

  if (typeof fileInput === "string") {
    const base64 = fileInput.startsWith("data:")
      ? fileInput.slice(fileInput.indexOf(",") + 1)
      : fileInput;
    buffer = Buffer.from(base64, "base64");
  } else {
    buffer = fileInput;
  }

  return writeScreenshot(buffer, contentId?.trim() || "temp", randomBytes(16).toString("hex"));
}

export async function stageScreenshotUpload(
  stream: AsyncIterable<Buffer>,
  userId: string,
  uploadId: string,
  maxFileSize = MAX_SCREENSHOT_FILE_SIZE,
): Promise<string> {
  const directory = path.resolve(process.cwd(), "uploads/screenshots", "temp");
  const temporaryPath = path.join(directory, `.${randomBytes(16).toString("hex")}.part`);
  await fs.promises.mkdir(directory, { recursive: true });

  const fileHandle = await fs.promises.open(temporaryPath, "wx");
  const hash = createHash("sha256").update(`${userId}:${uploadId}:`);
  const headerChunks: Buffer[] = [];
  let headerLength = 0;
  let size = 0;

  try {
    for await (const rawChunk of stream) {
      const chunk = Buffer.isBuffer(rawChunk) ? rawChunk : Buffer.from(rawChunk);
      size += chunk.length;
      checkScreenshotSize(size, maxFileSize);

      if (headerLength < 12) {
        const needed = Math.min(chunk.length, 12 - headerLength);
        headerChunks.push(chunk.subarray(0, needed));
        headerLength += needed;
      }

      hash.update(chunk);
      await fileHandle.write(chunk);
    }

    await fileHandle.close();

    if ("truncated" in stream && (stream as { truncated?: boolean }).truncated) {
      throw new ScreenshotFileError(`Screenshot size exceeds ${MAX_SCREENSHOT_FILE_SIZE_LABEL} limit`);
    }

    if (size === 0) throw new ScreenshotFileError("Uploaded screenshot is empty");

    let mimeType: string;
    try {
      mimeType = detectImageMimeType(Buffer.concat(headerChunks, headerLength));
    } catch (error) {
      if (error instanceof Error) throw new ScreenshotFileError(error.message);
      throw error;
    }

    const fileId = hash.digest("hex");
    const filename = `${fileId}.${CONTENT_TYPE_EXTENSIONS[mimeType]}`;
    const filePath = path.join(directory, filename);
    // Only expose the finished file. Retrying the same upload writes to the same URL.
    await fs.promises.rename(temporaryPath, filePath);
    return `/uploads/screenshots/temp/${filename}`;
  } catch (error) {
    await fileHandle.close().catch(() => {});
    throw error;
  } finally {
    await fs.promises.rm(temporaryPath, { force: true });
  }
}

function checkScreenshotSize(size: number, maxFileSize = MAX_SCREENSHOT_FILE_SIZE) {
  if (size > maxFileSize) {
    throw new ScreenshotFileError(`Screenshot size exceeds ${MAX_SCREENSHOT_FILE_SIZE_LABEL} limit`);
  }
}

async function writeScreenshot(buffer: Buffer, folder: string, fileId: string) {
  if (buffer.length === 0) throw new ScreenshotFileError("Uploaded screenshot is empty");
  checkScreenshotSize(buffer.length);

  let mimeType: string;
  try {
    mimeType = detectImageMimeType(buffer);
  } catch (error) {
    if (error instanceof Error) throw new ScreenshotFileError(error.message);
    throw error;
  }

  const filename = `${fileId}.${CONTENT_TYPE_EXTENSIONS[mimeType]}`;
  const directory = path.resolve(process.cwd(), "uploads/screenshots", folder);
  const filePath = path.join(directory, filename);
  const temporaryPath = path.join(directory, `.${randomBytes(16).toString("hex")}.part`);
  await fs.promises.mkdir(directory, { recursive: true });
  try {
    await fs.promises.writeFile(temporaryPath, buffer, { flag: "wx" });
    // Only expose the finished file. Retrying the same upload writes to the same URL.
    await fs.promises.rename(temporaryPath, filePath);
  } finally {
    await fs.promises.rm(temporaryPath, { force: true });
  }
  return { filePath, url: `/uploads/screenshots/${folder}/${filename}` };
}

export function moveLocalScreenshotToContentFolder(
  imageUrl: string,
  contentId: string
): string {
  if (!isLocalScreenshotUrl(imageUrl)) {
    return imageUrl;
  }

  const hashIndex = imageUrl.indexOf("#");
  const hash = hashIndex >= 0 ? imageUrl.slice(hashIndex) : "";
  const cleanUrl = hashIndex >= 0 ? imageUrl.slice(0, hashIndex) : imageUrl;

  const segments = cleanUrl.split("/").filter(Boolean);
  // Expected: ['uploads', 'screenshots', folder, filename]
  if (segments.length < 4) return imageUrl;

  const currentFolder = segments[2];
  const fileName = segments[segments.length - 1];

  if (currentFolder === contentId) {
    return imageUrl; // Already in correct folder
  }

  const sourcePath = path.resolve(process.cwd(), "uploads/screenshots", currentFolder, fileName);
  const targetDir = path.resolve(process.cwd(), "uploads/screenshots", contentId);
  const targetPath = path.join(targetDir, fileName);
  const targetUrl = `/uploads/screenshots/${contentId}/${fileName}${hash}`;

  if (fs.existsSync(targetPath)) return targetUrl;
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Local screenshot is missing: ${imageUrl}`);
  }

  fs.mkdirSync(targetDir, { recursive: true });
  if (currentFolder === "temp") {
    try {
      fs.renameSync(sourcePath, targetPath);
    } catch {
      fs.copyFileSync(sourcePath, targetPath, fs.constants.COPYFILE_EXCL);
      fs.unlinkSync(sourcePath);
    }
  } else {
    fs.copyFileSync(sourcePath, targetPath, fs.constants.COPYFILE_EXCL);
  }

  return targetUrl;
}

