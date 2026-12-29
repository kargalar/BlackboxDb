import {
  TmdbRawSearchResult,
  TmdbRawMovieDetail,
  TmdbRawCollectionDetail,
  TmdbRawTvDetail,
  TmdbRawAggregateCredits,
  TmdbRawSeasonDetail,
  TmdbSearchItem,
  TmdbGenreItem,
  TmdbCastItem,
  TmdbCrewItem,
  TmdbLanguageItem,
  TmdbVideoItem,
  TmdbEpisodeItem,
  TmdbSeasonItem,
  TmdbKeywordItem,
  TmdbCompanyItem,
  TmdbFranchiseItem,
  TmdbCollectionPartItem,
  TmdbCollectionDetailData,
  TmdbPersonDetail,
  TmdbDetailData,
  TmdbWatchProvidersData,
  TmdbWatchProviderItem,
} from './types';
import { logger } from '../logger';
import { fetchImdbEnrichment } from '../imdbEnrichment';
import { normalizeContentReleases } from '../contentReleases';
import { normalizeThemeName } from '../themeNormalizer';
import { mapTmdbTranslations, type TmdbTranslationsResponse } from './translations';
import {
  tmdbFetch,
  mergeCrewByPerson,
  mapProductionCompanies,
  pickPreferredMovieCertification,
  pickPreferredTvCertification
} from './helpers';

// ─── Public API ───

export async function fetchTmdbReleaseDates(tmdbId: number, type: "movie" | "tv") {
  const signal = AbortSignal.timeout(8_000);
  if (type === "tv") {
    const data = await tmdbFetch<Pick<TmdbRawTvDetail, "first_air_date">>(`/tv/${tmdbId}`, signal);
    return data.first_air_date ? normalizeContentReleases([{ date: data.first_air_date }]) : [];
  }
  const data = await tmdbFetch<NonNullable<TmdbRawMovieDetail["release_dates"]>>(
    `/movie/${tmdbId}/release_dates`,
    signal,
  );
  return mapTmdbMovieReleases(data);
}

function mapTmdbMovieReleases(data: TmdbRawMovieDetail["release_dates"]) {
  return normalizeContentReleases((data?.results ?? []).flatMap((country) =>
    (country.release_dates ?? []).map((release) => ({
      regionCode: country.iso_3166_1,
      date: release.release_date?.slice(0, 10) ?? "",
    })),
  ));
}

/**
 * TMDB'de film veya dizi arar
 */
export async function searchTmdb(
  query: string,
  type: string,
  year?: number,
  page = 1,
  language = "en-US",
): Promise<TmdbSearchItem[]> {
  logger.info(
    `[TmdbFetcher] Searching TMDB: query="${query}", type="${type}", page=${page}${year ? `, year=${year}` : ""}`,
  );

  const endpoint = type === "tv" ? "/search/tv" : "/search/movie";
  const params = new URLSearchParams({
    query,
    include_adult: "false",
    language,
    page: String(Math.max(1, page)),
  });

  // Add year parameter for better matching
  if (year) {
    params.set(type === "tv" ? "first_air_date_year" : "year", String(year));
  }

  try {
    const data = await tmdbFetch<{ results: TmdbRawSearchResult[] }>(
      `${endpoint}?${params}`,
    );

    const results: TmdbSearchItem[] = (data.results || [])
      .map((item) => ({
        tmdbId: item.id,
        title: item.title || item.name || "Unknown",
        originalTitle: item.original_title || item.original_name,
        overview: item.overview,
        posterPath: item.poster_path
          ? `https://image.tmdb.org/t/p/w185${item.poster_path}`
          : undefined,
        releaseDate: item.release_date || item.first_air_date,
        voteAverage:
          typeof item.vote_count === "number" && item.vote_count > 20
            ? item.vote_average
            : undefined,
        voteCount: item.vote_count,
        mediaType: type === "tv" ? "tv" : "movie",
      }));

    logger.success(
      `[TmdbFetcher] Search returned ${results.length} results for "${query}"`,
    );
    return results;
  } catch (error) {
    logger.error(`[TmdbFetcher] Search failed for "${query}"`, error);
    throw error;
  }
}

/**
 * TMDB'den kişi detaylarını getirir (biography, birthday vs.)
 */
export async function fetchTmdbPersonDetails(
  personId: number,
): Promise<TmdbPersonDetail> {
  logger.info(`[TmdbFetcher] Fetching person details for personId=${personId}`);
  try {
    const data = await tmdbFetch<any>(`/person/${personId}?language=en-US`);
    return {
      id: data.id,
      name: data.name,
      biography: data.biography,
      birthday: data.birthday,
      deathday: data.deathday,
      gender: data.gender,
      placeOfBirth: data.place_of_birth,
      profilePath: data.profile_path
        ? `https://image.tmdb.org/t/p/w185${data.profile_path}`
        : undefined,
    };
  } catch (error) {
    logger.error(
      `[TmdbFetcher] Person detail fetch failed for personId=${personId}`,
      error,
    );
    throw error;
  }
}

/**
 * TMDB'den kişi arar ve ilk sonucun ID'sini döner
 */
export async function searchTmdbPerson(query: string): Promise<number | null> {
  logger.info(`[TmdbFetcher] Searching person for query="${query}"`);
  try {
    const data = await tmdbFetch<any>(
      `/search/person?query=${encodeURIComponent(query)}&language=en-US&page=1`,
    );
    if (data.results && data.results.length > 0) {
      // Return the ID of the most popular matching person
      return data.results[0].id;
    }
    return null;
  } catch (error) {
    logger.error(`[TmdbFetcher] Person search failed for "${query}"`, error);
    return null;
  }
}

/**
 * TMDB'den birden fazla kişinin detayını paralel olarak getirir.
 * TMDB rate limitlerine takılmamak için concurrency limitli çalışır.
 */
export async function fetchTmdbPersonDetailsBatch(
  personIds: number[],
  concurrencyLimit = 5,
): Promise<Map<number, TmdbPersonDetail>> {
  const results = new Map<number, TmdbPersonDetail>();
  if (!personIds || personIds.length === 0) return results;

  // Deduplicate IDs
  const uniqueIds = Array.from(new Set(personIds));
  logger.info(
    `[TmdbFetcher] Fetching person details batch for ${uniqueIds.length} unique persons`,
  );

  // Simple concurrency control
  for (let i = 0; i < uniqueIds.length; i += concurrencyLimit) {
    const chunk = uniqueIds.slice(i, i + concurrencyLimit);

    await Promise.allSettled(
      chunk.map(async (id) => {
        try {
          const detail = await fetchTmdbPersonDetails(id);
          results.set(id, detail);
          // Slight delay between requests to be safe with TMDB limits
          await new Promise((res) => setTimeout(res, 40));
        } catch (error) {
          logger.warn(
            `[TmdbFetcher] Failed to fetch batch detail for personId=${id}`,
          );
        }
      }),
    );
  }

  return results;
}

function mergeUniqueStrings(...lists: Array<Array<string | undefined | null> | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const list of lists) {
    for (const item of list ?? []) {
      const cleaned = item?.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(cleaned);
    }
  }
  return result;
}

function extractSubtitleLanguages(translations?: TmdbTranslationsResponse): string[] {
  const list = translations?.translations ?? [];
  const names = list
    .map((t: any) => (t.english_name || t.name || "").trim())
    .filter((name: string) => name.length > 0);
  return mergeUniqueStrings(names);
}

function extractWatchProviders(
  rawProviders: TmdbRawMovieDetail["watch/providers"],
): TmdbWatchProvidersData | undefined {
  const results = rawProviders?.results;
  if (!results || typeof results !== "object") return undefined;

  const preferredRegions = ["TR", "US", "GB", "DE", "FR", "CA"];
  const allRegions = [...preferredRegions, ...Object.keys(results)];

  const pickProvidersFromRegion = (regionData: NonNullable<typeof results>[string]) => {
    const items: TmdbWatchProviderItem[] = [];
    const seen = new Set<number>();
    const addGroup = (
      group: Array<{ provider_id: number; provider_name: string; logo_path?: string | null }> | undefined,
      type: TmdbWatchProviderItem["type"],
    ) => {
      for (const p of group ?? []) {
        if (!p?.provider_id || !p?.provider_name || seen.has(p.provider_id)) continue;
        seen.add(p.provider_id);
        items.push({
          providerId: p.provider_id,
          providerName: p.provider_name,
          logoPath: p.logo_path ? `https://image.tmdb.org/t/p/w92${p.logo_path}` : undefined,
          type,
        });
      }
    };
    addGroup(regionData.flatrate, "flatrate");
    addGroup(regionData.free, "free");
    addGroup(regionData.ads, "ads");
    if (items.length === 0) {
      addGroup(regionData.rent, "rent");
      addGroup(regionData.buy, "buy");
    }
    return items;
  };

  for (const region of allRegions) {
    const regionData = results[region];
    if (!regionData) continue;
    const providers = pickProvidersFromRegion(regionData);
    if (providers.length > 0) {
      return {
        link: regionData.link,
        region,
        providers: providers.slice(0, 8),
      };
    }
  }

  return undefined;
}

function sortTmdbVideos(
  videos?: Array<{ key: string; name?: string; site?: string; type?: string; official?: boolean }>,
): TmdbVideoItem[] | undefined {
  if (!videos?.length) return undefined;
  const typeRank: Record<string, number> = {
    Trailer: 0,
    Teaser: 1,
    Clip: 2,
    Featurette: 3,
    "Behind the Scenes": 4,
  };
  return videos
    .filter((v) => v.site === "YouTube" && v.key)
    .sort((a, b) => {
      const rankA = typeRank[a.type ?? ""] ?? 10;
      const rankB = typeRank[b.type ?? ""] ?? 10;
      if (rankA !== rankB) return rankA - rankB;
      if (Boolean(a.official) !== Boolean(b.official)) return a.official ? -1 : 1;
      return 0;
    })
    .map((v) => ({
      key: v.key,
      name: v.name,
      site: v.site,
      type: v.type,
      official: v.official,
    }));
}

/**
 * TMDB'den film detaylarını getirir (credits, videos dahil)
 */
export async function fetchTmdbMovieDetails(
  tmdbId: number,
): Promise<TmdbDetailData> {
  logger.info(`[TmdbFetcher] Fetching movie details for tmdbId=${tmdbId}`);

  try {
    const data = await tmdbFetch<TmdbRawMovieDetail & { translations?: TmdbTranslationsResponse }>(
      `/movie/${tmdbId}?append_to_response=credits,videos,keywords,release_dates,translations,external_ids,watch/providers,images&include_image_language=en,tr,null&language=en-US`,
    );

    const topCast = (data.credits?.cast || []);
    const mergedCrew = mergeCrewByPerson(data.credits?.crew || []);
    const topCrew = mergedCrew;

    // Fetch full person details for top cast and crew to enhance frontend autofill
    const personIdsToFetch = [
      ...topCast.map((c) => c.id),
      ...topCrew.map((c) => c.id),
    ];

    const imdbId = data.external_ids?.imdb_id || data.imdb_id || undefined;
    const wikidataId = data.external_ids?.wikidata_id || undefined;

    // Batch fetch person details & IMDb/Cinemeta enrichment in parallel
    const [personDetailsMap, imdbEnrichment] = await Promise.all([
      fetchTmdbPersonDetailsBatch(personIdsToFetch),
      fetchImdbEnrichment(imdbId, "movie"),
    ]);

    const tmdbCountries = (data.production_countries ?? []).map((c) => c.name);
    const productionCountries = mergeUniqueStrings(tmdbCountries, imdbEnrichment.countries);
    const subtitleLanguages = extractSubtitleLanguages(data.translations);
    const watchProviders = extractWatchProviders(data["watch/providers"]);
    const backdrops = mergeUniqueStrings(
      data.backdrop_path ? [`https://image.tmdb.org/t/p/w1280${data.backdrop_path}`] : [],
      (data.images?.backdrops ?? [])
        .slice(0, 15)
        .map((img) => `https://image.tmdb.org/t/p/w1280${img.file_path}`),
    );
    const posters = mergeUniqueStrings(
      data.poster_path ? [`https://image.tmdb.org/t/p/w500${data.poster_path}`] : [],
      (data.images?.posters ?? [])
        .slice(0, 15)
        .map((img) => `https://image.tmdb.org/t/p/w500${img.file_path}`),
    );

    const detail: TmdbDetailData = {
      tmdbId: data.id,
      imdbId,
      wikidataId,
      imdbRating: imdbEnrichment.imdbRating,
      imdbVotes: imdbEnrichment.imdbVotes,
      awards: imdbEnrichment.awards,
      productionCountries,
      subtitleLanguages,
      watchProviders,
      backdrops,
      posters,
      title: data.title,
      originalTitle: data.original_title,
      translations: mapTmdbTranslations(data.translations, {
        language: data.original_language,
        title: data.original_title,
      }),
      overview: data.overview,
      releaseDate: data.release_date,
      releases: mapTmdbMovieReleases(data.release_dates),
      runtime: data.runtime,
      posterPath: data.poster_path
        ? `https://image.tmdb.org/t/p/w500${data.poster_path}`
        : undefined,
      backdropPath: data.backdrop_path
        ? `https://image.tmdb.org/t/p/w1280${data.backdrop_path}`
        : undefined,
      status: data.status,
      voteAverage:
        typeof data.vote_count === "number" && data.vote_count > 20
          ? data.vote_average
          : undefined,
      voteCount: data.vote_count,
      budget: data.budget,
      revenue: data.revenue,
      mediaType: "movie",
      genres: data.genres,
      spokenLanguages: data.spoken_languages?.map((l) => ({
        iso6391: l.iso_639_1,
        englishName: l.english_name,
        name: l.name,
      })),
      cast: data.credits?.cast?.map((c) => {
        const fullDetails = personDetailsMap.get(c.id);
        return {
          id: c.id,
          name: fullDetails?.name || c.name,
          character: c.character,
          profilePath:
            fullDetails?.profilePath ||
            (c.profile_path
              ? `https://image.tmdb.org/t/p/w185${c.profile_path}`
              : undefined),
          order: c.order,
          gender: fullDetails?.gender || c.gender,
          popularity: c.popularity,
          biography: fullDetails?.biography,
          birthday: fullDetails?.birthday,
          deathday: fullDetails?.deathday,
          placeOfBirth: fullDetails?.placeOfBirth,
        };
      }),
      crew: mergedCrew.map((c) => {
        const fullDetails = personDetailsMap.get(c.id);
        return {
          ...c,
          name: fullDetails?.name || c.name,
          profilePath: fullDetails?.profilePath || c.profilePath,
          gender: fullDetails?.gender || c.gender,
          biography: fullDetails?.biography,
          birthday: fullDetails?.birthday,
          deathday: fullDetails?.deathday,
          placeOfBirth: fullDetails?.placeOfBirth,
        };
      }),
      videos: sortTmdbVideos(data.videos?.results),
      keywords: ((data.keywords as any)?.results || (data.keywords as any)?.keywords || []).map(
        (k: any) => ({ id: k.id, name: normalizeThemeName(k.name) }),
      ),
      productionCompanies: mapProductionCompanies(data.production_companies),
      franchise: data.belongs_to_collection
        ? {
            tmdbCollectionId: data.belongs_to_collection.id,
            name: data.belongs_to_collection.name,
            posterPath: data.belongs_to_collection.poster_path
              ? `https://image.tmdb.org/t/p/w500${data.belongs_to_collection.poster_path}`
              : undefined,
            backdropPath: data.belongs_to_collection.backdrop_path
              ? `https://image.tmdb.org/t/p/w1280${data.belongs_to_collection.backdrop_path}`
              : undefined,
          }
        : undefined,
      ageRating: pickPreferredMovieCertification(data.release_dates),
    };

    logger.success(
      `[TmdbFetcher] Movie details fetched: "${detail.title}" (genres: ${detail.genres?.length || 0}, cast: ${detail.cast?.length || 0}, crew: ${detail.crew?.length || 0}, keywords: ${detail.keywords?.length || 0})`,
    );
    return detail;
  } catch (error) {
    logger.error(
      `[TmdbFetcher] Movie detail fetch failed for tmdbId=${tmdbId}`,
      error,
    );
    throw error;
  }
}

/**
 * TMDB'den bir movie collection detayını getirir.
 */
export async function fetchTmdbCollectionDetails(
  collectionId: number,
): Promise<TmdbCollectionDetailData> {
  logger.info(
    `[TmdbFetcher] Fetching collection details for collectionId=${collectionId}`,
  );

  try {
    const data = await tmdbFetch<TmdbRawCollectionDetail>(
      `/collection/${collectionId}?language=en-US`,
    );

    const detail: TmdbCollectionDetailData = {
      tmdbCollectionId: data.id,
      name: data.name,
      posterPath: data.poster_path
        ? `https://image.tmdb.org/t/p/w500${data.poster_path}`
        : undefined,
      backdropPath: data.backdrop_path
        ? `https://image.tmdb.org/t/p/w1280${data.backdrop_path}`
        : undefined,
      parts: (data.parts || []).map((part) => ({
        tmdbId: part.id,
        title: part.title,
        originalTitle: part.original_title,
        releaseDate: part.release_date,
        posterPath: part.poster_path
          ? `https://image.tmdb.org/t/p/w500${part.poster_path}`
          : undefined,
        backdropPath: part.backdrop_path
          ? `https://image.tmdb.org/t/p/w1280${part.backdrop_path}`
          : undefined,
      })),
    };

    logger.success(
      `[TmdbFetcher] Collection details fetched: "${detail.name}" (${detail.parts.length} parts)`,
    );
    return detail;
  } catch (error) {
    logger.error(
      `[TmdbFetcher] Collection detail fetch failed for collectionId=${collectionId}`,
      error,
    );
    throw error;
  }
}

/**
 * TMDB'den sadece filmin franchise/collection bilgisini getirir.
 * Backfill scriptleri gibi hafif kullanım senaryoları için uygundur.
 */
export async function fetchTmdbMovieFranchise(
  tmdbId: number,
): Promise<TmdbFranchiseItem | undefined> {
  logger.info(`[TmdbFetcher] Fetching movie franchise for tmdbId=${tmdbId}`);

  try {
    const data = await tmdbFetch<TmdbRawMovieDetail>(
      `/movie/${tmdbId}?language=en-US`,
    );

    if (!data.belongs_to_collection) {
      return undefined;
    }

    return {
      tmdbCollectionId: data.belongs_to_collection.id,
      name: data.belongs_to_collection.name,
      posterPath: data.belongs_to_collection.poster_path
        ? `https://image.tmdb.org/t/p/w500${data.belongs_to_collection.poster_path}`
        : undefined,
      backdropPath: data.belongs_to_collection.backdrop_path
        ? `https://image.tmdb.org/t/p/w1280${data.belongs_to_collection.backdrop_path}`
        : undefined,
    };
  } catch (error) {
    logger.error(
      `[TmdbFetcher] Movie franchise fetch failed for tmdbId=${tmdbId}`,
      error,
    );
    throw error;
  }
}

/**
 * TMDB'den dizi detaylarını getirir (credits, videos, seasons dahil)
 */
export async function fetchTmdbTvDetails(
  tmdbId: number,
): Promise<TmdbDetailData> {
  logger.info(`[TmdbFetcher] Fetching TV details for tmdbId=${tmdbId}`);

  try {
    const data = await tmdbFetch<TmdbRawTvDetail & { translations?: TmdbTranslationsResponse }>(
      `/tv/${tmdbId}?append_to_response=videos,keywords,content_ratings,translations,external_ids,watch/providers,images&include_image_language=en,tr,null&language=en-US`,
    );

    // Aggregate credits endpoint returns complete cast/crew across all episodes
    const aggregateCredits = await tmdbFetch<TmdbRawAggregateCredits>(
      `/tv/${tmdbId}/aggregate_credits?language=en-US`,
    );

    // Her sezon için bölüm detaylarını çek
    const seasonsWithEpisodes: TmdbSeasonItem[] = [];
    if (data.seasons && data.seasons.length > 0) {
      // Tüm sezonları dahil et (Season 0 dahil)
      const allSeasons = data.seasons;

      logger.debug(
        `[TmdbFetcher] Fetching episode details for ${allSeasons.length} seasons`,
      );

      for (const season of allSeasons) {
        try {
          const seasonDetail = await tmdbFetch<TmdbRawSeasonDetail>(
            `/tv/${tmdbId}/season/${season.season_number}?language=en-US`,
          );

          seasonsWithEpisodes.push({
            seasonNumber: season.season_number,
            name: season.name,
            airDate: season.air_date,
            episodeCount: season.episode_count,
            overview: season.overview,
            posterPath: season.poster_path
              ? `https://image.tmdb.org/t/p/w300${season.poster_path}`
              : undefined,
            episodes: seasonDetail.episodes?.map((ep) => ({
              episodeNumber: ep.episode_number,
              name: ep.name,
              airDate: ep.air_date,
              overview: ep.overview,
              runtime: ep.runtime,
              stillPath: ep.still_path
                ? `https://image.tmdb.org/t/p/w300${ep.still_path}`
                : undefined,
            })),
          });
        } catch (err) {
          logger.warn(
            `[TmdbFetcher] Failed to fetch season ${season.season_number} episodes`,
            err,
          );
          // Sezon bilgisi yine de ekle, bölüm detayları olmadan
          seasonsWithEpisodes.push({
            seasonNumber: season.season_number,
            name: season.name,
            airDate: season.air_date,
            episodeCount: season.episode_count,
            overview: season.overview,
            posterPath: season.poster_path
              ? `https://image.tmdb.org/t/p/w300${season.poster_path}`
              : undefined,
          });
        }
      }
    }

    const avgRuntime =
      data.episode_run_time && data.episode_run_time.length > 0
        ? Math.round(
            data.episode_run_time.reduce((a, b) => a + b, 0) /
              data.episode_run_time.length,
          )
        : undefined;

    const topCast = (aggregateCredits.cast || []);
    const mergedCrew = mergeCrewByPerson(
      (aggregateCredits.crew || []).flatMap((c) =>
        (c.jobs || [{ job: undefined }]).map((j) => ({
          id: c.id,
          name: c.name,
          job: j.job,
          department: c.department,
          profile_path: c.profile_path,
          gender: c.gender,
          popularity: c.popularity,
        })),
      ),
    );
    const topCrew = mergedCrew;

    // Fetch full person details for top cast and crew to enhance frontend autofill
    const personIdsToFetch = [
      ...topCast.map((c) => c.id),
      ...topCrew.map((c) => c.id),
    ];

    const imdbId = data.external_ids?.imdb_id || undefined;
    const wikidataId = data.external_ids?.wikidata_id || undefined;

    // Batch fetch details & IMDb/Cinemeta enrichment in parallel
    const [personDetailsMap, imdbEnrichment] = await Promise.all([
      fetchTmdbPersonDetailsBatch(personIdsToFetch),
      fetchImdbEnrichment(imdbId, "tv"),
    ]);

    const tmdbCountries = (data.production_countries ?? []).map((c) => c.name);
    const productionCountries = mergeUniqueStrings(tmdbCountries, imdbEnrichment.countries);
    const subtitleLanguages = extractSubtitleLanguages(data.translations);
    const watchProviders = extractWatchProviders(data["watch/providers"]);
    const backdrops = mergeUniqueStrings(
      data.backdrop_path ? [`https://image.tmdb.org/t/p/w1280${data.backdrop_path}`] : [],
      (data.images?.backdrops ?? [])
        .slice(0, 15)
        .map((img) => `https://image.tmdb.org/t/p/w1280${img.file_path}`),
    );
    const posters = mergeUniqueStrings(
      data.poster_path ? [`https://image.tmdb.org/t/p/w500${data.poster_path}`] : [],
      (data.images?.posters ?? [])
        .slice(0, 15)
        .map((img) => `https://image.tmdb.org/t/p/w500${img.file_path}`),
    );

    const detail: TmdbDetailData = {
      tmdbId: data.id,
      imdbId,
      wikidataId,
      imdbRating: imdbEnrichment.imdbRating,
      imdbVotes: imdbEnrichment.imdbVotes,
      awards: imdbEnrichment.awards,
      productionCountries,
      subtitleLanguages,
      watchProviders,
      backdrops,
      posters,
      title: data.name,
      originalTitle: data.original_name,
      translations: mapTmdbTranslations(data.translations, {
        language: data.original_language,
        title: data.original_name,
      }),
      overview: data.overview,
      releaseDate: data.first_air_date,
      releases: data.first_air_date ? normalizeContentReleases([{ date: data.first_air_date }]) : [],
      runtime: avgRuntime,
      posterPath: data.poster_path
        ? `https://image.tmdb.org/t/p/w500${data.poster_path}`
        : undefined,
      backdropPath: data.backdrop_path
        ? `https://image.tmdb.org/t/p/w1280${data.backdrop_path}`
        : undefined,
      status: data.status,
      voteAverage:
        typeof data.vote_count === "number" && data.vote_count > 20
          ? data.vote_average
          : undefined,
      voteCount: data.vote_count,
      mediaType: "tv",
      genres: data.genres,
      spokenLanguages: data.spoken_languages?.map((l) => ({
        iso6391: l.iso_639_1,
        englishName: l.english_name,
        name: l.name,
      })),
      cast: aggregateCredits.cast?.map((c) => {
        const fullDetails = personDetailsMap.get(c.id);
        return {
          id: c.id,
          name: fullDetails?.name || c.name,
          character:
            c.roles
              ?.map((r) => r.character)
              .filter(Boolean)
              .join(", ") || undefined,
          profilePath:
            fullDetails?.profilePath ||
            (c.profile_path
              ? `https://image.tmdb.org/t/p/w185${c.profile_path}`
              : undefined),
          order: c.order,
          gender: fullDetails?.gender || c.gender,
          popularity: c.popularity,
          biography: fullDetails?.biography,
          birthday: fullDetails?.birthday,
          deathday: fullDetails?.deathday,
          placeOfBirth: fullDetails?.placeOfBirth,
        };
      }),
      crew: mergedCrew.map((c) => {
        const fullDetails = personDetailsMap.get(c.id);
        return {
          ...c,
          name: fullDetails?.name || c.name,
          profilePath: fullDetails?.profilePath || c.profilePath,
          gender: fullDetails?.gender || c.gender,
          biography: fullDetails?.biography,
          birthday: fullDetails?.birthday,
          deathday: fullDetails?.deathday,
          placeOfBirth: fullDetails?.placeOfBirth,
        };
      }),
      videos: sortTmdbVideos(data.videos?.results),
      keywords: ((data.keywords as any)?.results || (data.keywords as any)?.keywords || []).map(
        (k: any) => ({ id: k.id, name: normalizeThemeName(k.name) }),
      ),
      productionCompanies: mapProductionCompanies(data.production_companies),
      ageRating: pickPreferredTvCertification(data.content_ratings),
      // TV-specific
      firstAirDate: data.first_air_date,
      lastAirDate: data.last_air_date,
      inProduction: data.in_production,
      numberOfSeasons: data.number_of_seasons,
      numberOfEpisodes: data.number_of_episodes,
      seasons: seasonsWithEpisodes,
    };

    logger.success(
      `[TmdbFetcher] TV details fetched: "${detail.title}" (seasons: ${seasonsWithEpisodes.length}, cast: ${detail.cast?.length || 0}, crew: ${detail.crew?.length || 0}, keywords: ${detail.keywords?.length || 0})`,
    );
    return detail;
  } catch (error) {
    logger.error(
      `[TmdbFetcher] TV detail fetch failed for tmdbId=${tmdbId}`,
      error,
    );
    throw error;
  }
}

// ─── Lightweight studio fetcher ───

/**
 * TMDB'den sadece filmin/dizinin production_companies bilgisini getirir.
 * Backfill scriptleri gibi hafif kullanım senaryoları için uygundur.
 * Credits, videos, keywords gibi ağır verileri çekmez.
 */
export async function fetchTmdbProductionCompanies(
  tmdbId: number,
  type: "movie" | "tv",
): Promise<TmdbCompanyItem[]> {
  const endpoint = type === "tv" ? "tv" : "movie";
  logger.info(
    `[TmdbFetcher] Fetching production companies for ${endpoint} tmdbId=${tmdbId}`,
  );

  try {
    const data = await tmdbFetch<{ production_companies?: Array<{ id: number; name: string; logo_path?: string | null; origin_country?: string }> }>(
      `/${endpoint}/${tmdbId}?language=en-US`,
    );

    return mapProductionCompanies(data.production_companies) || [];
  } catch (error) {
    logger.error(
      `[TmdbFetcher] Production companies fetch failed for ${endpoint} tmdbId=${tmdbId}`,
      error,
    );
    throw error;
  }
}

export const MIN_TMDB_VOTE_COUNT = 20;

export async function fetchTmdbRating(
  tmdbId: number,
  type: "movie" | "tv",
): Promise<number | null> {
  const endpoint = type === "tv" ? "tv" : "movie";
  logger.info(`[TmdbFetcher] Fetching rating for ${endpoint} tmdbId=${tmdbId}`);

  try {
    const data = await tmdbFetch<{ vote_average?: number; vote_count?: number }>(
      `/${endpoint}/${tmdbId}?language=en-US`,
    );
    if (
      typeof data.vote_count === "number" &&
      data.vote_count > MIN_TMDB_VOTE_COUNT &&
      typeof data.vote_average === "number" &&
      data.vote_average > 0
    ) {
      return Math.round(data.vote_average * 10) / 10;
    }
    return null;
  } catch (error) {
    logger.error(
      `[TmdbFetcher] Rating fetch failed for ${endpoint} tmdbId=${tmdbId}`,
      error,
    );
    return null;
  }
}

export async function resolveAndCacheTmdbRating(
  prisma: any,
  content: {
    id: string;
    contentTypeId: number;
    tmdbId?: number | null;
    tmdbRating?: number | null;
    title: string;
    originalTitle?: string | null;
    releaseDate?: Date | null;
    firstAirDate?: Date | null;
  },
  options?: { forceRefresh?: boolean },
): Promise<number | null> {
  if (content.contentTypeId !== 1 && content.contentTypeId !== 2) {
    return null;
  }

  if (
    !options?.forceRefresh &&
    typeof content.tmdbRating === "number" &&
    content.tmdbRating > 0
  ) {
    return Math.round(content.tmdbRating * 10) / 10;
  }

  const type = content.contentTypeId === 2 ? "tv" : "movie";
  let resolvedTmdbId: number | null = content.tmdbId ?? null;
  let resolvedRating: number | null = null;

  try {
    if (resolvedTmdbId) {
      resolvedRating = await fetchTmdbRating(resolvedTmdbId, type);
    } else {
      const rawDate = content.firstAirDate || content.releaseDate;
      const year = rawDate ? new Date(rawDate).getFullYear() : undefined;
      const validYear = year && !Number.isNaN(year) ? year : undefined;
      const searchTitle = (content.originalTitle || content.title || "").trim();

      if (searchTitle) {
        let results = await searchTmdb(searchTitle, type, validYear);
        if (
          results.length === 0 &&
          content.originalTitle &&
          content.title &&
          content.originalTitle !== content.title
        ) {
          results = await searchTmdb(content.title.trim(), type, validYear);
        }
        if (results.length === 0 && validYear) {
          results = await searchTmdb(searchTitle, type);
        }

        const normalizedTarget = searchTitle.toLowerCase();
        const bestMatch =
          results.find(
            (r) =>
              r.title?.toLowerCase() === normalizedTarget ||
              r.originalTitle?.toLowerCase() === normalizedTarget,
          ) || results[0];

        if (bestMatch?.tmdbId) {
          resolvedTmdbId = bestMatch.tmdbId;
          if (typeof bestMatch.voteCount === "number") {
            resolvedRating =
              bestMatch.voteCount > MIN_TMDB_VOTE_COUNT &&
              typeof bestMatch.voteAverage === "number" &&
              bestMatch.voteAverage > 0
                ? Math.round(bestMatch.voteAverage * 10) / 10
                : null;
          } else {
            resolvedRating = await fetchTmdbRating(bestMatch.tmdbId, type);
          }
        }
      }
    }

    const updateData: Record<string, any> = {};
    const currentRating = content.tmdbRating ?? null;
    if (resolvedRating !== currentRating) {
      updateData.tmdbRating = resolvedRating;
    }

    if (!content.tmdbId && resolvedTmdbId) {
      const existingWithTmdbId = await prisma.content.findFirst({
        where: {
          tmdbId: resolvedTmdbId,
          contentTypeId: content.contentTypeId,
          isDeleted: false,
          id: { not: content.id },
        },
        select: { id: true },
      });
      if (!existingWithTmdbId) {
        updateData.tmdbId = resolvedTmdbId;
      }
    }

    if (Object.keys(updateData).length > 0) {
      await prisma.content.update({
        where: { id: content.id },
        data: updateData,
      });
    }
  } catch (error) {
    logger.warn(
      `[TmdbFetcher] Failed to resolve/cache TMDB rating for content ${content.id}`,
      error,
    );
  }

  return resolvedRating;
}

// ─── Image browsing ───

interface TmdbRawImagesResponse {
  id: number;
  posters?: Array<{
    file_path: string;
    width: number;
    height: number;
    vote_average: number;
    iso_639_1?: string;
  }>;
  backdrops?: Array<{
    file_path: string;
    width: number;
    height: number;
    vote_average: number;
    iso_639_1?: string;
  }>;
}

export interface ContentImageItem {
  url: string;
  width: number;
  height: number;
  voteAverage?: number;
  language?: string;
}

export interface ContentImagesResult {
  posters: ContentImageItem[];
  backdrops: ContentImageItem[];
}

/**
 * TMDB'den film veya dizi için tüm poster ve backdrop görselleri çeker
 */
export async function fetchTmdbImages(
  tmdbId: number,
  type: "movie" | "tv",
): Promise<ContentImagesResult> {
  const endpoint = type === "tv" ? "tv" : "movie";
  logger.info(`[TmdbFetcher] Fetching images for ${endpoint} tmdbId=${tmdbId}`);

  try {
    const data = await tmdbFetch<TmdbRawImagesResponse>(
      `/${endpoint}/${tmdbId}/images`,
    );

    const posters = (data.posters || [])
      .sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0))
      .slice(0, 20)
      .map((p) => ({
        url: `https://image.tmdb.org/t/p/w500${p.file_path}`,
        width: p.width,
        height: p.height,
        voteAverage: p.vote_average,
        language: p.iso_639_1 || undefined,
      }));

    const backdrops = (data.backdrops || [])
      .sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0))
      .slice(0, 20)
      .map((b) => ({
        url: `https://image.tmdb.org/t/p/w1280${b.file_path}`,
        width: b.width,
        height: b.height,
        voteAverage: b.vote_average,
        language: b.iso_639_1 || undefined,
      }));

    logger.success(
      `[TmdbFetcher] Images fetched: ${posters.length} posters, ${backdrops.length} backdrops`,
    );
    return { posters, backdrops };
  } catch (error) {
    logger.error(
      `[TmdbFetcher] Image fetch failed for ${endpoint}/${tmdbId}`,
      error,
    );
    throw error;
  }
}

export interface TmdbCreditIdsResult {
  movieIds: number[];
  tvIds: number[];
}

/**
 * TMDB'den bir kişinin film ve dizi kredilerini (cast + crew) getirir.
 * minVoteCount > 0 ise yalnızca vote_count >= minVoteCount olan içerikler döndürülür.
 */
export async function fetchTmdbPersonCombinedCredits(
  personId: number,
  options: { minVoteCount?: number } = {},
): Promise<TmdbCreditIdsResult> {
  const minVoteCount = Math.max(0, options.minVoteCount ?? 0);
  logger.info(
    `[TmdbFetcher] Fetching combined credits for personId=${personId} (minVoteCount=${minVoteCount})`,
  );
  const data = await tmdbFetch<{
    cast?: Array<{ id?: number; media_type?: string; vote_count?: number }>;
    crew?: Array<{ id?: number; media_type?: string; vote_count?: number }>;
  }>(`/person/${personId}/combined_credits?language=en-US`);

  const movieIdSet = new Set<number>();
  const tvIdSet = new Set<number>();

  for (const entry of [...(data.cast || []), ...(data.crew || [])]) {
    if (typeof entry.id !== "number" || !Number.isFinite(entry.id)) continue;
    if (minVoteCount > 0 && (entry.vote_count ?? 0) < minVoteCount) continue;
    if (entry.media_type === "movie") {
      movieIdSet.add(entry.id);
    } else if (entry.media_type === "tv") {
      tvIdSet.add(entry.id);
    }
  }

  return {
    movieIds: Array.from(movieIdSet),
    tvIds: Array.from(tvIdSet),
  };
}

/**
 * TMDB'de şirket arar; birebir isim eşleşmesini tercih eder.
 */
export async function searchTmdbCompany(
  query: string,
): Promise<TmdbCompanyItem | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;

  try {
    const data = await tmdbFetch<{
      results?: Array<{
        id: number;
        name: string;
        logo_path?: string | null;
        origin_country?: string;
      }>;
    }>(`/search/company?query=${encodeURIComponent(trimmed)}&page=1`);

    const results = data.results || [];
    if (results.length === 0) return null;

    const exact = results.find(
      (item) => item.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    const chosen = exact || results[0];

    return {
      id: chosen.id,
      name: chosen.name,
      logoPath: chosen.logo_path
        ? `https://image.tmdb.org/t/p/w185${chosen.logo_path}`
        : undefined,
      originCountry: chosen.origin_country,
    };
  } catch (error) {
    logger.error(`[TmdbFetcher] Company search failed for "${trimmed}"`, error);
    return null;
  }
}

/**
 * TMDB'den bir şirkete ait film ve dizi ID'lerini getirir.
 * minVoteCount > 0 ise TMDB discover API'ye vote_count.gte filtresi eklenir.
 */
export async function fetchTmdbCompanyContents(
  companyId: number,
  options: { delayMs?: number; minVoteCount?: number } = {},
): Promise<TmdbCreditIdsResult> {
  const delayMs = options.delayMs ?? 60;
  const minVoteCount = Math.max(0, options.minVoteCount ?? 0);
  logger.info(
    `[TmdbFetcher] Fetching company contents for companyId=${companyId} (minVoteCount=${minVoteCount})`,
  );

  const movieIdSet = new Set<number>();
  const tvIdSet = new Set<number>();
  const MAX_TMDB_DISCOVER_PAGES = 500;

  const paginateDiscover = async (
    endpoint: "movie" | "tv",
    targetSet: Set<number>,
  ) => {
    let page = 1;
    let totalPages = 1;

    while (page <= totalPages && page <= MAX_TMDB_DISCOVER_PAGES) {
      const sortParam =
        endpoint === "movie"
          ? "primary_release_date.asc"
          : "first_air_date.asc";
      const extraParams =
        endpoint === "movie"
          ? "&include_adult=true&include_video=true"
          : "&include_adult=true";
      const voteParam =
        minVoteCount > 0 ? `&vote_count.gte=${minVoteCount}` : "";

      const data = await tmdbFetch<{
        page?: number;
        total_pages?: number;
        results?: Array<{ id?: number }>;
      }>(
        `/discover/${endpoint}?with_companies=${companyId}${extraParams}${voteParam}&sort_by=${sortParam}&page=${page}`,
      );

      for (const item of data.results || []) {
        if (typeof item.id === "number" && Number.isFinite(item.id)) {
          targetSet.add(item.id);
        }
      }

      totalPages = Math.min(data.total_pages || 1, MAX_TMDB_DISCOVER_PAGES);
      page += 1;

      if (page <= totalPages && delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  };

  await paginateDiscover("movie", movieIdSet);
  await paginateDiscover("tv", tvIdSet);

  return {
    movieIds: Array.from(movieIdSet),
    tvIds: Array.from(tvIdSet),
  };
}
