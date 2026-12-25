import type { PrismaClient } from "@prisma/client";
import type { CreateContentInput, UpdateContentInput } from "../../types/admin";
import { getImageSource } from "../../lib/imageFocus";
import {
  isLocalScreenshotUrl,
  moveLocalScreenshotToContentFolder,
  saveLocalScreenshot,
} from "../../lib/localScreenshot";
import {
  localizeContentImage,
  type ContentImageKind,
} from "../../lib/localContentImage";

const MEDIA_BATCH_SIZE = 5;

/** Resolve storage URLs before opening the database transaction. */
export async function prepareContentMedia<
  T extends CreateContentInput | UpdateContentInput,
>(
  prisma: PrismaClient,
  contentId: string,
  input: T,
  isUpdate: boolean,
): Promise<T> {
  const prepared = { ...input };
  const existingScreenshots =
    isUpdate && input.screenshots
      ? await prisma.contentScreenshot.findMany({ where: { contentId } })
      : [];
  const existingImages =
    isUpdate && (input.posterUrl || input.backdropUrl || input.images)
      ? await prisma.contentImage.findMany({ where: { contentId } })
      : [];
  const pendingUrls = new Map<string, Promise<string>>();

  function resolveUrl(url: string, preset: ContentImageKind): Promise<string> {
    const key = `${preset}:${url}`;
    const pending = pendingUrls.get(key);
    if (pending) return pending;
    const result = (async () => {
      const hashIndex = url.indexOf("#");
      const hash = hashIndex < 0 ? "" : url.slice(hashIndex);
      const cleanUrl = hashIndex < 0 ? url : url.slice(0, hashIndex);

      if (preset === "screenshot" && isLocalScreenshotUrl(cleanUrl)) {
        return moveLocalScreenshotToContentFolder(cleanUrl, contentId) + hash;
      }
      if (preset === "screenshot" && cleanUrl.startsWith("data:image/")) {
        return (await saveLocalScreenshot(cleanUrl, contentId)).url + hash;
      }
      return localizeContentImage(url, contentId, preset);
    })();
    pendingUrls.set(key, result);
    return result;
  }

  function hasExistingImage(url: string, preset: ContentImageKind): boolean {
    const source = getImageSource(url);
    return existingImages.some(
      (image) => image.type === preset && getImageSource(image.filePath) === source,
    );
  }

  async function resolveImage(url: string, preset: ContentImageKind): Promise<string> {
    return hasExistingImage(url, preset) ? url : resolveUrl(url, preset);
  }

  if (input.posterUrl)
    prepared.posterUrl = await resolveImage(input.posterUrl, "poster");
  if (input.images) {
    prepared.images = [];
    for (const image of input.images) {
      prepared.images.push({
        ...image,
        filePath: await resolveImage(
          image.filePath,
          image.type as ContentImageKind,
        ),
      });
    }
  }
  if (input.bookPublications) {
    prepared.bookPublications = await Promise.all(
      input.bookPublications.map(async (publication) => ({
        ...publication,
        coverUrl: publication.coverUrl
          ? await localizeContentImage(
              publication.coverUrl,
              contentId,
              "poster",
            )
          : publication.coverUrl,
      })),
    );
  }
  if (input.screenshots) {
    prepared.screenshots = [];
    for (
      let offset = 0;
      offset < input.screenshots.length;
      offset += MEDIA_BATCH_SIZE
    ) {
      const batch = input.screenshots.slice(offset, offset + MEDIA_BATCH_SIZE);
      const resolved = await Promise.all(
        batch.map(async (screenshot) => {
          const existing = existingScreenshots.find((row) =>
            screenshot.id
              ? row.id === screenshot.id
              : row.imageUrl === screenshot.imageUrl,
          );
          const imageUrl = existing?.imageUrl === screenshot.imageUrl
            ? existing.imageUrl
            : await resolveUrl(screenshot.imageUrl, "screenshot");
          // Preserve identity when an old URL is recovered to its content folder.
          return {
            ...screenshot,
            ...(existing ? { id: existing.id } : {}),
            imageUrl,
          };
        }),
      );
      prepared.screenshots.push(...resolved);
    }
  }
  if (input.backdropUrl) {
    const source = getImageSource(input.backdropUrl);
    const screenshotIndex = input.screenshots?.findIndex(({ imageUrl }) => getImageSource(imageUrl) === source) ?? -1;
    const savedScreenshot = isUpdate && !input.screenshots && !hasExistingImage(input.backdropUrl, "backdrop")
      ? await prisma.contentScreenshot.findFirst({ where: { contentId, imageUrl: source }, select: { imageUrl: true } })
      : existingScreenshots.find(({ imageUrl }) => getImageSource(imageUrl) === source);
    const screenshotUrl = screenshotIndex >= 0
      ? prepared.screenshots?.[screenshotIndex].imageUrl
      : savedScreenshot?.imageUrl;
    // Screenshot files are retained for edit history, so both records can share the stored image.
    prepared.backdropUrl = screenshotUrl
      ? getImageSource(screenshotUrl) + input.backdropUrl.slice(source.length)
      : await resolveImage(input.backdropUrl, "backdrop");
  }
  if (input.expansions) {
    prepared.expansions = [];
    for (const expansion of input.expansions) {
      prepared.expansions.push({
        ...expansion,
        posterUrl: expansion.posterUrl
          ? await resolveUrl(expansion.posterUrl, "expansion")
          : expansion.posterUrl,
      });
    }
  }
  return prepared;
}
