import "dotenv/config";
import { Prisma, PrismaClient } from "@prisma/client";
import { fetchTmdbMovieDetails, fetchTmdbTvDetails } from "../lib/tmdbFetcher";
import { normalizeThemeName } from "../lib/themeNormalizer";

const prisma = new PrismaClient();

async function enrichContent(targetQuery: string) {
  const content = await prisma.content.findFirst({
    where: {
      isDeleted: false,
      OR: [
        { id: targetQuery },
        { title: { contains: targetQuery, mode: "insensitive" } },
        { originalTitle: { contains: targetQuery, mode: "insensitive" } },
      ],
    },
    include: {
      images: true,
      contentThemes: { include: { theme: true } },
    },
  });

  if (!content) {
    throw new Error(`Content not found for query: "${targetQuery}"`);
  }
  if (!content.tmdbId) {
    throw new Error(`Content "${content.title}" (${content.id}) has no tmdbId.`);
  }

  const mediaType = content.contentTypeId === 2 ? "tv" : "movie";
  console.log(
    `Fetching rich TMDB + IMDb metadata for "${content.title}" (id=${content.id}, tmdbId=${content.tmdbId}, type=${mediaType})...`,
  );

  const detail =
    mediaType === "tv"
      ? await fetchTmdbTvDetails(content.tmdbId)
      : await fetchTmdbMovieDetails(content.tmdbId);

  // Non-destructive update of Content scalar & JSON fields
  await prisma.content.update({
    where: { id: content.id },
    data: {
      originalTitle: detail.originalTitle || content.originalTitle,
      imdbId: detail.imdbId || content.imdbId,
      wikidataId: detail.wikidataId || content.wikidataId,
      imdbRating: detail.imdbRating ?? content.imdbRating,
      imdbVotes: detail.imdbVotes ?? content.imdbVotes,
      tmdbRating:
        detail.voteAverage !== undefined
          ? Math.round(detail.voteAverage * 10) / 10
          : content.tmdbRating,
      productionCountries: detail.productionCountries?.length
        ? detail.productionCountries
        : content.productionCountries,
      subtitleLanguages: detail.subtitleLanguages?.length
        ? detail.subtitleLanguages
        : content.subtitleLanguages,
      watchProviders: detail.watchProviders
        ? (detail.watchProviders as unknown as Prisma.InputJsonValue)
        : undefined,
      videos: detail.videos?.length
        ? (detail.videos as unknown as Prisma.InputJsonValue)
        : undefined,
      awards: detail.awards?.length
        ? Array.from(new Set([...content.awards, ...detail.awards]))
        : content.awards,
      budget:
        !content.budget && detail.budget && detail.budget > 0
          ? BigInt(detail.budget)
          : content.budget,
      revenue:
        !content.revenue && detail.revenue && detail.revenue > 0
          ? BigInt(detail.revenue)
          : content.revenue,
      runtime: content.runtime || detail.runtime || null,
    },
  });

  // Add missing themes (keywords / topics)
  let addedThemes = 0;
  const existingThemeNames = new Set(
    content.contentThemes.map((ct) => ct.theme.name.toLowerCase()),
  );
  for (const kw of detail.keywords ?? []) {
    const normalized = normalizeThemeName(kw.name);
    if (!normalized || existingThemeNames.has(normalized.toLowerCase())) continue;

    let theme = await prisma.theme.findFirst({
      where: { name: { equals: normalized, mode: "insensitive" } },
    });
    if (!theme) {
      theme = await prisma.theme.create({ data: { name: normalized } });
    }
    await prisma.contentTheme.upsert({
      where: { contentId_themeId: { contentId: content.id, themeId: theme.id } },
      update: {},
      create: { contentId: content.id, themeId: theme.id },
    });
    existingThemeNames.add(normalized.toLowerCase());
    addedThemes++;
  }

  // Add missing backdrops & posters without touching existing images
  const existingImagePaths = new Set(content.images.map((img) => img.filePath));
  const imagesToCreate: Array<{ contentId: string; type: string; filePath: string }> = [];

  for (const url of detail.backdrops ?? []) {
    if (!existingImagePaths.has(url)) {
      existingImagePaths.add(url);
      imagesToCreate.push({ contentId: content.id, type: "backdrop", filePath: url });
    }
  }
  for (const url of detail.posters ?? []) {
    if (!existingImagePaths.has(url)) {
      existingImagePaths.add(url);
      imagesToCreate.push({ contentId: content.id, type: "poster", filePath: url });
    }
  }

  if (imagesToCreate.length > 0) {
    await prisma.contentImage.createMany({ data: imagesToCreate });
  }

  const updated = await prisma.content.findUnique({
    where: { id: content.id },
    include: {
      contentThemes: { include: { theme: true } },
      images: true,
    },
  });

  console.log(
    JSON.stringify(
      {
        id: updated?.id,
        title: updated?.title,
        originalTitle: updated?.originalTitle,
        imdbId: updated?.imdbId,
        wikidataId: updated?.wikidataId,
        imdbRating: updated?.imdbRating,
        tmdbRating: updated?.tmdbRating,
        productionCountries: updated?.productionCountries,
        subtitleLanguagesCount: updated?.subtitleLanguages.length,
        awards: updated?.awards,
        watchProviders: updated?.watchProviders,
        videosCount: Array.isArray(updated?.videos) ? updated?.videos.length : 0,
        themesCount: updated?.contentThemes.length,
        addedThemes,
        totalImages: updated?.images.length,
        addedImages: imagesToCreate.length,
      },
      null,
      2,
    ),
  );
}

const target = process.argv[2] || "About Dry Grasses";
enrichContent(target)
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("Enrichment failed:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
