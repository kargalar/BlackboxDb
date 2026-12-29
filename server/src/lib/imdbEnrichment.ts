import { logger } from "./logger";

export interface ImdbEnrichmentData {
  imdbRating?: number;
  imdbVotes?: number;
  awards?: string[];
  countries?: string[];
}

function normalizeAwardsSummary(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || /^n\/a$/i.test(trimmed)) return null;

  // Normalize "16 wins & 12 nominations total" -> "16 wins, 12 nominations"
  const winsAndNoms = trimmed.match(
    /^(\d+\s+wins?)\s*(?:&|and|,)\s*(\d+\s+nominations?)(?:\s+total)?\.?$/i,
  );
  if (winsAndNoms) {
    return `${winsAndNoms[1]}, ${winsAndNoms[2]}`;
  }

  return trimmed.replace(/\s+total\.?$/i, "").trim();
}

function parseCountries(raw?: string | null): string[] {
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split(",")
    .map((c) => c.trim())
    .filter((c) => c.length > 0 && !/^n\/a$/i.test(c));
}

function parseImdbVotes(raw?: string | number | null): number | undefined {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return Math.round(raw);
  }
  if (typeof raw === "string") {
    const cleaned = raw.replace(/,/g, "").trim();
    const num = Number(cleaned);
    if (Number.isFinite(num) && num > 0) return Math.round(num);
  }
  return undefined;
}

/**
 * Fetches IMDb rating, awards summary, and country metadata via Cinemeta (free public API)
 * and optionally OMDb (if OMDB_API_KEY is configured) for IMDb vote counts.
 */
export async function fetchImdbEnrichment(
  imdbId: string | undefined | null,
  mediaType: "movie" | "tv",
): Promise<ImdbEnrichmentData> {
  if (!imdbId || !/^tt\d+$/i.test(imdbId.trim())) {
    return {};
  }

  const cleanImdbId = imdbId.trim();
  const result: ImdbEnrichmentData = {};

  // 1. Cinemeta public API (free, no key required)
  try {
    const cinemetaType = mediaType === "tv" ? "series" : "movie";
    const res = await fetch(
      `https://v3-cinemeta.strem.io/meta/${cinemetaType}/${cleanImdbId}.json`,
      {
        headers: { "User-Agent": "BlackboxDb/1.0" },
        signal: AbortSignal.timeout(6_000),
      },
    );

    if (res.ok) {
      const payload = (await res.json()) as {
        meta?: {
          imdbRating?: string | number;
          awards?: string;
          country?: string;
        };
      };
      const meta = payload?.meta;
      if (meta) {
        const parsedRating = Number(meta.imdbRating);
        if (Number.isFinite(parsedRating) && parsedRating > 0 && parsedRating <= 10) {
          result.imdbRating = Math.round(parsedRating * 10) / 10;
        }
        const normalizedAward = normalizeAwardsSummary(meta.awards);
        if (normalizedAward) {
          result.awards = [normalizedAward];
        }
        const countries = parseCountries(meta.country);
        if (countries.length > 0) {
          result.countries = countries;
        }
      }
    }
  } catch (error) {
    logger.warn(`[ImdbEnrichment] Cinemeta fetch failed for ${cleanImdbId}`, error);
  }

  // 2. Optional OMDb enrichment if OMDB_API_KEY is present (adds imdbVotes & fallback)
  const omdbApiKey = process.env.OMDB_API_KEY;
  if (omdbApiKey) {
    try {
      const res = await fetch(
        `https://www.omdbapi.com/?i=${encodeURIComponent(cleanImdbId)}&apikey=${encodeURIComponent(omdbApiKey)}`,
        { signal: AbortSignal.timeout(6_000) },
      );
      if (res.ok) {
        const data = (await res.json()) as {
          Response?: string;
          imdbRating?: string;
          imdbVotes?: string;
          Awards?: string;
          Country?: string;
        };
        if (data.Response !== "False") {
          const rating = Number(data.imdbRating);
          if (!result.imdbRating && Number.isFinite(rating) && rating > 0) {
            result.imdbRating = Math.round(rating * 10) / 10;
          }
          const votes = parseImdbVotes(data.imdbVotes);
          if (votes) {
            result.imdbVotes = votes;
          }
          if (!result.awards?.length) {
            const normalizedAward = normalizeAwardsSummary(data.Awards);
            if (normalizedAward) result.awards = [normalizedAward];
          }
          if (!result.countries?.length) {
            const countries = parseCountries(data.Country);
            if (countries.length > 0) result.countries = countries;
          }
        }
      }
    } catch (error) {
      logger.warn(`[ImdbEnrichment] OMDb fetch failed for ${cleanImdbId}`, error);
    }
  }

  return result;
}
