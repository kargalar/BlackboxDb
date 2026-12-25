import type { LocalizedContentText } from "./contentTranslations";
import { normalizeContentReleases } from "./contentReleases";
import type { ContentRelease } from "../types/ContentRelease";
import { logger } from "./logger";
import { normalizeThemeName } from "./themeNormalizer";

/**
 * IGDB API Fetcher
 * Oyun arama ve detay çekme işlemleri için IGDB (Twitch) API ile iletişim kurar.
 * Twitch Client ID ve Client Secret gerektirir.
 *
 * Auth: Twitch OAuth2 Client Credentials
 * API:  POST https://api.igdb.com/v4/{endpoint} (Apicalypse query body)
 */

function getIgdbClientId(): string {
  return process.env.IGDB_CLIENT_ID || "";
}

function getIgdbClientSecret(): string {
  return process.env.IGDB_CLIENT_SECRET || "";
}

const TWITCH_TOKEN_URL = "https://id.twitch.tv/oauth2/token";
const IGDB_BASE_URL = "https://api.igdb.com/v4";

// ─── OAuth Token Cache ───

let cachedToken: string | null = null;
let tokenExpiresAt = 0;

/**
 * Twitch OAuth2 token al (cache'li)
 */
async function getAccessToken(signal?: AbortSignal): Promise<string> {
  const now = Date.now();
  if (cachedToken && now < tokenExpiresAt - 60_000) {
    return cachedToken;
  }

  const clientId = getIgdbClientId();
  const clientSecret = getIgdbClientSecret();

  if (!clientId || !clientSecret) {
    throw new Error(
      "IGDB_CLIENT_ID ve IGDB_CLIENT_SECRET env değişkenleri gerekli",
    );
  }

  logger.debug("[IgdbFetcher] Requesting new Twitch OAuth token");

  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "client_credentials",
  });

  const response = await fetch(TWITCH_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Twitch OAuth failed: ${response.status}`);
  }

  const data = (await response.json()) as {
    access_token: string;
    expires_in: number;
  };

  cachedToken = data.access_token;
  tokenExpiresAt = now + data.expires_in * 1000;

  logger.info("[IgdbFetcher] Twitch OAuth token acquired");
  return cachedToken;
}

/**
 * IGDB API'ye POST isteği gönder (Apicalypse query body)
 */
async function igdbRequest<T>(endpoint: string, body: string, signal?: AbortSignal): Promise<T> {
  const maxRetries = 4;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const token = await getAccessToken(signal);

    const response = await fetch(`${IGDB_BASE_URL}/${endpoint}`, {
      method: "POST",
      headers: {
        "Client-ID": getIgdbClientId(),
        Authorization: `Bearer ${token}`,
        "Content-Type": "text/plain",
      },
      body,
      signal,
    });

    if (response.ok) {
      return (await response.json()) as T;
    }

    const isRetryable =
      response.status === 429 ||
      response.status === 502 ||
      response.status === 503 ||
      response.status === 504;

    if (isRetryable && attempt < maxRetries) {
      const retryAfterSec = Number(response.headers.get("retry-after"));
      const delayMs =
        Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? retryAfterSec * 1000
          : Math.min(10_000, 600 * Math.pow(2, attempt));
      logger.warn(
        `[IgdbFetcher] Retryable HTTP ${response.status} on ${endpoint}; retrying in ${delayMs}ms (attempt ${attempt + 1}/${maxRetries})`,
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      continue;
    }

    const text = await response.text();
    throw new Error(`IGDB API error ${response.status}: ${text}`);
  }

  throw new Error(`IGDB API error: max retries exceeded for ${endpoint}`);
}

// ─── Raw IGDB Response Types ───

interface IgdbRawGame {
  id: number;
  name: string;
  slug?: string;
  summary?: string;
  storyline?: string;
  first_release_date?: number; // Unix timestamp (seconds)
  rating?: number; // 0-100
  total_rating?: number;
  total_rating_count?: number;
  aggregated_rating?: number;
  game_type?: { id: number; type: string };
  cover?: { id: number; image_id: string; width?: number; height?: number };
  screenshots?: Array<{
    id: number;
    image_id: string;
    width?: number;
    height?: number;
  }>;
  genres?: Array<{ id: number; name: string }>;
  themes?: Array<{ id: number; name: string }>;
  platforms?: Array<{ id: number; name: string; abbreviation?: string }>;
  game_engines?: Array<{ id: number; name: string }>;
  involved_companies?: Array<{
    id: number;
    company: { id: number; name: string };
    developer: boolean;
    publisher: boolean;
  }>;
  age_ratings?: Array<{
    id: number;
    organization?: { id: number; name: string };
    rating_category?: { id: number; rating: string };
  }>;
  videos?: Array<{ id: number; video_id: string; name?: string }>;
  websites?: Array<{
    id: number;
    type?: { id: number; type: string };
    url: string;
  }>;
  external_games?: Array<{
    id: number;
    external_game_source?: { id: number; name: string };
    uid: string;
  }>;
  artworks?: Array<{
    id: number;
    image_id: string;
    width?: number;
    height?: number;
  }>;
  player_perspectives?: Array<{ id: number; name: string }>;
  game_modes?: Array<{ id: number; name: string }>;
  collection?: { id: number; name: string };
  collections?: Array<{ id: number; name: string }>;
  franchises?: Array<{ id: number; name: string }>;
  expansions?: Array<{
    id: number;
    name: string;
    summary?: string;
    cover?: { id: number; image_id: string };
    first_release_date?: number;
  }>;
  remakes?: Array<{
    id: number;
    name: string;
    summary?: string;
    cover?: { id: number; image_id: string };
    first_release_date?: number;
  }>;
}

interface IgdbRawGameType {
  id: number;
  type: string;
}

// ─── ESRB rating mapping ───

const ESRB_RATING_MAP: Record<string, string> = {
  RP: "RP",
  EC: "EC",
  E: "E",
  E10: "E10+",
  "E10+": "E10+",
  T: "T",
  M: "M",
  AO: "AO",
};

const PEGI_RATING_MAP: Record<string, string> = {
  "3": "PEGI 3",
  "7": "PEGI 7",
  "12": "PEGI 12",
  "16": "PEGI 16",
  "18": "PEGI 18",
};

// ─── Normalized Result Interfaces ───

export interface IgdbSearchItem {
  sourceId: number;
  title: string;
  overview?: string;
  posterPath?: string;
  releaseDate?: string;
  voteAverage?: number;
  platforms?: string[];
}

export interface IgdbGameDetailData {
  translations?: LocalizedContentText[];
  releases?: ContentRelease[];
  sourceId: number;
  title: string;
  originalTitle?: string;
  overview?: string;
  posterPath?: string;
  backdropPath?: string;
  releaseDate?: string;
  voteAverage?: number;
  metacritic?: number;
  genres?: Array<{ id: number; name: string }>;
  tags?: Array<{ id: number; name: string }>; // themes
  platforms?: Array<{ id: number; name: string }>;
  gameEngines?: Array<{ id: number; name: string }>;
  developers?: Array<{ id: number; name: string }>;
  publishers?: Array<{ id: number; name: string }>;
  esrbRating?: string;
  website?: string;
  trailerUrl?: string;
  fileSize?: string;
  screenshots?: string[];
  playerPerspectives?: Array<{ id: number; name: string }>;
  gameModes?: Array<{ id: number; name: string }>;
  franchise?: { name: string };
  expansions?: Array<{
    name: string;
    description?: string;
    posterUrl?: string;
    releaseDate?: string;
    type: "expansion" | "remake";
  }>;
}

// ─── Helpers ───

function unixToDate(unix?: number): string | undefined {
  if (!unix) return undefined;
  return new Date(unix * 1000).toISOString().split("T")[0];
}

function normalizeRating(rating?: number): number | undefined {
  if (!rating) return undefined;
  return Math.round(rating) / 10;
}

function igdbImageUrl(imageId: string, size: string): string {
  return `https://images.igdb.com/igdb/image/upload/t_${size}/${imageId}.jpg`;
}

function youtubeUrl(videoId?: string): string | undefined {
  if (!videoId) return undefined;
  return `https://www.youtube.com/watch?v=${videoId}`;
}

const GAME_MODE_NAMES = [
  "Single player",
  "Multiplayer",
  "Co-operative",
  "Split screen",
  "Massively Multiplayer Online (MMO)",
  "Battle Royale",
];

const SEARCHABLE_GAME_TYPE_NAMES = new Set([
  "main game",
  "remake",
  "remaster",
  "port",
]);
const IGDB_GAME_TYPE_LOOKUP_LIMIT = 500;
const IGDB_MAX_SEARCH_LIMIT = 50;

let searchableGameTypeIdsPromise: Promise<number[]> | null = null;

async function getSearchableGameTypeIds(): Promise<number[]> {
  if (!searchableGameTypeIdsPromise) {
    searchableGameTypeIdsPromise = igdbRequest<IgdbRawGameType[]>(
      "game_types",
      `fields id,type; limit ${IGDB_GAME_TYPE_LOOKUP_LIMIT};`,
    )
      .then((gameTypes) => {
        const ids = gameTypes
          .filter((gameType) =>
            SEARCHABLE_GAME_TYPE_NAMES.has(gameType.type.toLowerCase()),
          )
          .map((gameType) => gameType.id);

        if (ids.length === 0) {
          throw new Error("IGDB returned no searchable game types");
        }

        return ids;
      })
      .catch((error) => {
        searchableGameTypeIdsPromise = null;
        throw error;
      });
  }

  return searchableGameTypeIdsPromise;
}

/**
 * Steam Store API'sinden sistem gereksinimlerinden disk/dosya boyutunu çeker
 */
async function fetchSteamStorageSize(
  appId: string | number,
): Promise<string | undefined> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${appId}&l=english`,
      {
        signal: controller.signal,
        headers: { "Accept-Language": "en-US,en;q=0.9" },
      },
    );
    clearTimeout(timeout);
    if (!res.ok) return undefined;
    const data = (await res.json()) as Record<
      string,
      {
        success?: boolean;
        data?: { pc_requirements?: { minimum?: string; recommended?: string } };
      }
    >;
    const appData = data[String(appId)];
    if (!appData?.success || !appData.data?.pc_requirements) return undefined;

    const reqs =
      (appData.data.pc_requirements.minimum || "") +
      " " +
      (appData.data.pc_requirements.recommended || "");
    const match = reqs.match(
      /(?:storage|hard drive|disk space|boş alan|depolama)[:\s]*(?:<[^>]*>\s*)*(?:ssd\s*)?(\d+(?:\.\d+)?)\s*(?:ssd\s*)?(GB|MB|TB)/i,
    );
    if (match) {
      return `${match[1]} ${match[2].toUpperCase()}`;
    }
  } catch (error) {
    logger.debug(
      `[IgdbFetcher] Failed to fetch Steam storage size for appId=${appId}: ${error}`,
    );
  }
  return undefined;
}

// ─── Public API ───

/**
 * IGDB'de oyun arar
 */
export async function searchIgdbGames(
  query: string,
  limit = 20,
  offset = 0,
): Promise<IgdbSearchItem[]> {
  logger.info(
    `[IgdbFetcher] Searching games: "${query}" (limit=${limit}, offset=${offset})`,
  );

  if (!getIgdbClientId() || !getIgdbClientSecret()) {
    throw new Error("IGDB credentials not configured");
  }

  try {
    const escapedQuery = query.replace(/\\/g, "\\\\").replace(/\"/g, '\\"');
    const gameTypeIds = await getSearchableGameTypeIds();
    const body = `
      search "${escapedQuery}";
      fields name, summary, first_release_date, total_rating, cover.image_id, platforms.name;
      where game_type = (${gameTypeIds.join(",")});
      limit ${Math.min(Math.max(limit, 1), IGDB_MAX_SEARCH_LIMIT)};
      offset ${Math.max(offset, 0)};
    `;

    const results = await igdbRequest<IgdbRawGame[]>("games", body);

    return results.map((g) => ({
      sourceId: g.id,
      title: g.name,
      overview: g.summary,
      posterPath: g.cover?.image_id
        ? igdbImageUrl(g.cover.image_id, "cover_big")
        : undefined,
      releaseDate: unixToDate(g.first_release_date),
      voteAverage: normalizeRating(g.total_rating),
      platforms: g.platforms?.map((p) => p.name),
    }));
  } catch (error) {
    logger.error("[IgdbFetcher] searchIgdbGames failed", error);
    throw error;
  }
}

/**
 * IGDB'den oyun detayı çeker
 */
const igdbReleaseRegions: Record<string, string> = {
  europe: "150", north_america: "021", australia: "AU", new_zealand: "NZ",
  japan: "JP", china: "CN", asia: "142", worldwide: "001", korea: "KR",
  brazil: "BR",
};

const legacyIgdbRegions = ["", "150", "021", "AU", "NZ", "JP", "CN", "142", "001", "KR", "BR"];
const legacyIgdbDateFormats = ["YYYYMMDD", "YYYYMM", "YYYY", "YYYYQ1", "YYYYQ2", "YYYYQ3", "YYYYQ4", "TBD"];

interface IgdbReleaseDate {
  date?: number;
  y?: number;
  m?: number;
  category?: number;
  date_format?: { format?: string };
  region?: number;
  release_region?: { region?: string };
}

export async function fetchIgdbReleaseDates(gameId: number) {
  if (!Number.isSafeInteger(gameId) || gameId <= 0) throw new Error("Invalid IGDB game ID");
  const signal = AbortSignal.timeout(8_000);
  const rows = await igdbRequest<IgdbReleaseDate[]>(
    "release_dates",
    `fields date,y,m,category,date_format.format,region,release_region.region; where game = ${gameId}; limit 500;`,
    signal,
  );
  return normalizeContentReleases(rows.flatMap((row) => {
    const regionName = row.release_region?.region;
    const regionCode = (regionName && igdbReleaseRegions[regionName]) || legacyIgdbRegions[row.region ?? 0];
    const format = row.date_format?.format ?? legacyIgdbDateFormats[row.category ?? 0];
    if (format === "TBD") return [];
    const iso = typeof row.date === "number" && Number.isFinite(row.date)
      ? new Date(row.date * 1000).toISOString().slice(0, 10)
      : undefined;
    const year = iso?.slice(0, 4) || row.y?.toString();
    if (!year) return [];
    let date = iso;
    if (format === "YYYY") date = year;
    else if (format === "YYYYMM") {
      date = iso?.slice(0, 7) || (row.m ? `${year}-${String(row.m).padStart(2, "0")}` : year);
    } else if (format?.startsWith("YYYYQ")) {
      date = `${year}-${format.slice(4)}`;
    }
    return date ? [{ date, regionCode }] : [];
  }));
}

export async function fetchIgdbGameTranslations(gameIds: readonly number[]) {
  if (!gameIds.length || gameIds.length > 100 || gameIds.some((id) => !Number.isSafeInteger(id) || id <= 0))
    throw new Error("Invalid IGDB game IDs");
  const rows = await igdbRequest<Array<{ game: number; name?: string; region?: { identifier?: string } }>>(
    "game_localizations",
    `fields game,name,region.identifier; where game = (${gameIds.join(",")}); sort id asc; limit 500;`,
    AbortSignal.timeout(10_000),
  );
  const byGame = new Map<number, LocalizedContentText[]>();
  for (const row of rows) {
    const locale = row.region?.identifier?.toLowerCase();
    const language = locale && /^([a-z]{2,3})-[a-z]{2}$/.exec(locale)?.[1];
    const title = row.name?.trim();
    if (!language || !title || [...title].length > 500) continue;
    const translations = byGame.get(row.game) ?? [];
    if (!translations.some((translation) => translation.language === language)) {
      translations.push({ language, title });
      byGame.set(row.game, translations);
    }
  }
  return byGame;
}

export async function fetchIgdbGameDetails(
  gameId: number,
): Promise<IgdbGameDetailData> {
  logger.info(`[IgdbFetcher] Fetching game details: gameId=${gameId}`);

  if (!getIgdbClientId() || !getIgdbClientSecret()) {
    throw new Error(
      "IGDB_CLIENT_ID ve IGDB_CLIENT_SECRET env değişkenleri gerekli",
    );
  }

  try {
    // Ana oyun bilgileri
    const body = `
      fields name, summary, storyline, first_release_date, rating, total_rating,
             aggregated_rating, cover.image_id,
             screenshots.image_id, artworks.image_id,
             genres.name, themes.name,
             platforms.name, platforms.abbreviation,
             game_engines.name,
             involved_companies.company.name,
             involved_companies.developer, involved_companies.publisher,
             age_ratings.organization.name, age_ratings.rating_category.rating,
             videos.video_id, videos.name,
             websites.type.type, websites.url,
             external_games.external_game_source.name, external_games.uid,
             player_perspectives.name,
             game_modes.name,
             collection.name,
             collections.name,
             franchises.name,
             expansions.name, expansions.summary, expansions.cover.image_id, expansions.first_release_date,
             remakes.name, remakes.summary, remakes.cover.image_id, remakes.first_release_date;
      where id = ${gameId};
    `;

    const results = await igdbRequest<IgdbRawGame[]>("games", body);
    const game = results[0];

    if (!game) {
      throw new Error(`IGDB game not found: ${gameId}`);
    }

    // Find developers & publishers from involved_companies
    const developers: Array<{ id: number; name: string }> = [];
    const publishers: Array<{ id: number; name: string }> = [];

    if (game.involved_companies) {
      for (const ic of game.involved_companies) {
        if (ic.developer) {
          developers.push({ id: ic.company.id, name: ic.company.name });
        }
        if (ic.publisher) {
          publishers.push({ id: ic.company.id, name: ic.company.name });
        }
      }
    }

    // ESRB rating
    let esrbRating: string | undefined;
    if (game.age_ratings) {
      const esrb = game.age_ratings.find(
        (ar) => ar.organization?.name.toLowerCase() === "esrb",
      );
      if (esrb) {
        const rating = esrb.rating_category?.rating.toUpperCase();
        esrbRating = rating ? ESRB_RATING_MAP[rating] : undefined;
      } else {
        const pegi = game.age_ratings.find(
          (ar) => ar.organization?.name.toLowerCase() === "pegi",
        );
        if (pegi) {
          const rating = pegi.rating_category?.rating;
          esrbRating = rating ? PEGI_RATING_MAP[rating] : undefined;
        }
      }
    }

    // Official website
    let website: string | undefined;
    if (game.websites) {
      const official = game.websites.find(
        (w) => w.type?.type.toLowerCase() === "official website",
      );
      website = official?.url;
    }

    // First YouTube trailer
    let trailerUrl: string | undefined;
    if (game.videos && game.videos.length > 0) {
      trailerUrl = youtubeUrl(game.videos[0].video_id);
    }

    // Steam App ID for disk size (from Steam external games or Steam website URLs)
    let steamAppId: string | undefined;
    if (game.external_games) {
      const steamExt = game.external_games.find(
        (eg) => eg.external_game_source?.name.toLowerCase() === "steam",
      );
      if (steamExt?.uid) {
        steamAppId = steamExt.uid;
      }
    }
    if (!steamAppId && game.websites) {
      for (const site of game.websites) {
        const match = site.url?.match(/store\.steampowered\.com\/app\/(\d+)/i);
        if (match) {
          steamAppId = match[1];
          break;
        }
      }
    }

    let fileSize: string | undefined;
    if (steamAppId) {
      fileSize = await fetchSteamStorageSize(steamAppId);
    }

    // Screenshots
    const screenshots: string[] = [];
    if (game.screenshots) {
      for (const ss of game.screenshots.slice(0, 10)) {
        screenshots.push(igdbImageUrl(ss.image_id, "screenshot_big"));
      }
    }

    // Backdrop from artworks or first screenshot
    let backdropPath: string | undefined;
    if (game.artworks && game.artworks.length > 0) {
      backdropPath = igdbImageUrl(game.artworks[0].image_id, "720p");
    } else if (screenshots.length > 0) {
      backdropPath = screenshots[0];
    }

    const isGameMode = (name: string) => {
      const normalized = name.toLowerCase().trim();
      return GAME_MODE_NAMES.some(
        (gm) =>
          gm.toLowerCase().trim() === normalized ||
          normalized === "singleplayer" ||
          normalized === "multiplayer",
      );
    };

    const genres = game.genres?.map((g) => ({ id: g.id, name: g.name }));
    const tags = game.themes
      ?.filter((t) => !isGameMode(t.name))
      .map((t) => ({
        id: t.id,
        name: normalizeThemeName(t.name),
      }));

    // Build expansions: expansions → 'expansion', remakes → 'remake'
    const mapExpansionItem = (
      item: {
        name: string;
        summary?: string;
        cover?: { id: number; image_id: string };
        first_release_date?: number;
      },
      type: "expansion" | "remake",
    ) => ({
      name: item.name,
      description: item.summary,
      posterUrl: item.cover?.image_id
        ? igdbImageUrl(item.cover.image_id, "cover_big")
        : undefined,
      releaseDate: unixToDate(item.first_release_date),
      type,
    });

    const allExpansions = [
      ...(game.expansions || []).map((e) => mapExpansionItem(e, "expansion")),
      ...(game.remakes || []).map((r) => mapExpansionItem(r, "remake")),
    ];

    const detail: IgdbGameDetailData = {
      sourceId: game.id,
      title: game.name,
      overview: game.summary || game.storyline,
      posterPath: game.cover?.image_id
        ? igdbImageUrl(game.cover.image_id, "cover_big")
        : undefined,
      backdropPath,
      releaseDate: unixToDate(game.first_release_date),
      translations: await fetchIgdbGameTranslations([game.id])
        .then((translations) => translations.get(game.id))
        .catch((error): undefined => {
          logger.warn(`[IgdbFetcher] Could not fetch translated titles for game ${game.id}`, error);
          return undefined;
        }),
      releases: await fetchIgdbReleaseDates(game.id).catch((error): undefined => {
        logger.warn(`[IgdbFetcher] Could not fetch release dates for game ${game.id}`, error);
        return undefined;
      }),
      voteAverage: normalizeRating(
        game.total_rating || game.aggregated_rating || game.rating,
      ),
      genres: genres && genres.length > 0 ? genres : undefined,
      tags: tags && tags.length > 0 ? tags : undefined,
      platforms: game.platforms?.map((p) => {
        let name = p.name;
        if (name === "PC (Microsoft Windows)") name = "PC";
        if (name === "Mac") name = "macOS";
        return { id: p.id, name };
      }),
      gameEngines: game.game_engines?.map((engine) => ({
        id: engine.id,
        name: engine.name,
      })),
      developers,
      publishers,
      esrbRating,
      website,
      trailerUrl,
      fileSize,
      screenshots,
      playerPerspectives: game.player_perspectives
        ?.filter((pp) => !isGameMode(pp.name))
        .map((pp) => ({
          id: pp.id,
          name: pp.name,
        })),
      gameModes: game.game_modes?.map((gm) => ({
        id: gm.id,
        name: gm.name,
      })),
      franchise: game.collection
        ? { name: game.collection.name }
        : game.collections && game.collections.length > 0
          ? { name: game.collections[0].name }
          : game.franchises && game.franchises.length > 0
            ? { name: game.franchises[0].name }
            : undefined,
      expansions: allExpansions.length > 0 ? allExpansions : undefined,
    };

    logger.success(`[IgdbFetcher] Game details fetched: "${detail.title}"`);
    return detail;
  } catch (error) {
    logger.error("[IgdbFetcher] fetchIgdbGameDetails failed", error);
    throw error;
  }
}

/**
 * IGDB'den sadece oyunun franchise bilgisini getirir.
 */
export async function fetchIgdbGameFranchise(
  gameId: number,
): Promise<{ name: string } | undefined> {
  logger.info(`[IgdbFetcher] Fetching game franchise: gameId=${gameId}`);

  if (!getIgdbClientId() || !getIgdbClientSecret()) {
    throw new Error(
      "IGDB_CLIENT_ID ve IGDB_CLIENT_SECRET env değişkenleri gerekli",
    );
  }

  try {
    const body = `
      fields collection.name, collections.name, franchises.name;
      where id = ${gameId};
    `;

    const results = await igdbRequest<IgdbRawGame[]>("games", body);
    const game = results[0];

    if (!game) {
      throw new Error(`IGDB game not found: ${gameId}`);
    }

    return game.collection
      ? { name: game.collection.name }
      : game.collections && game.collections.length > 0
        ? { name: game.collections[0].name }
        : game.franchises && game.franchises.length > 0
          ? { name: game.franchises[0].name }
          : undefined;
  } catch (error) {
    logger.error("[IgdbFetcher] fetchIgdbGameFranchise failed", error);
    throw error;
  }
}

/**
 * IGDB'den sadece oyunun game engine bilgisini getirir.
 * Backfill scriptleri gibi hafif kullanım senaryoları için uygundur.
 */
export async function fetchIgdbGameEngines(
  gameId: number,
): Promise<Array<{ id: number; name: string }>> {
  logger.info(`[IgdbFetcher] Fetching game engines: gameId=${gameId}`);

  if (!getIgdbClientId() || !getIgdbClientSecret()) {
    throw new Error(
      "IGDB_CLIENT_ID ve IGDB_CLIENT_SECRET env değişkenleri gerekli",
    );
  }

  try {
    const body = `
      fields game_engines.name;
      where id = ${gameId};
    `;

    const results = await igdbRequest<IgdbRawGame[]>("games", body);
    const game = results[0];

    if (!game) {
      throw new Error(`IGDB game not found: ${gameId}`);
    }

    return (game.game_engines || []).map((engine) => ({
      id: engine.id,
      name: engine.name,
    }));
  } catch (error) {
    logger.error("[IgdbFetcher] fetchIgdbGameEngines failed", error);
    throw error;
  }
}

// ─── Image browsing ───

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
 * IGDB'den oyun için tüm cover, artwork ve screenshot görselleri çeker.
 * cover + screenshots → posters, artworks → backdrops
 */
export async function fetchIgdbImages(
  gameId: number,
): Promise<ContentImagesResult> {
  logger.info(`[IgdbFetcher] Fetching images for gameId=${gameId}`);

  if (!getIgdbClientId() || !getIgdbClientSecret()) {
    throw new Error("IGDB credentials not configured");
  }

  try {
    const body = `
      fields name,
             cover.image_id, cover.width, cover.height,
             screenshots.image_id, screenshots.width, screenshots.height,
             artworks.image_id, artworks.width, artworks.height;
      where id = ${gameId};
    `;

    const results = await igdbRequest<IgdbRawGame[]>("games", body);
    const game = results[0];
    if (!game) throw new Error(`Game not found: ${gameId}`);

    // Cover → poster (tek ama yüksek çözünürlük ile)
    const posters: ContentImageItem[] = [];
    if (game.cover?.image_id) {
      posters.push({
        url: igdbImageUrl(game.cover.image_id, "cover_big"),
        width: game.cover.width || 264,
        height: game.cover.height || 374,
      });
    }

    // Screenshots → ek poster seçeneği olarak
    for (const ss of game.screenshots || []) {
      posters.push({
        url: igdbImageUrl(ss.image_id, "screenshot_big"),
        width: ss.width || 1280,
        height: ss.height || 720,
      });
    }

    // Artworks → backdrop seçenekleri
    const backdrops: ContentImageItem[] = [];
    for (const aw of game.artworks || []) {
      backdrops.push({
        url: igdbImageUrl(aw.image_id, "720p"),
        width: aw.width || 1280,
        height: aw.height || 720,
      });
    }

    // Screenshots → backdrop olarak da kullanılabilir
    for (const ss of game.screenshots || []) {
      backdrops.push({
        url: igdbImageUrl(ss.image_id, "720p"),
        width: ss.width || 1280,
        height: ss.height || 720,
      });
    }

    logger.success(
      `[IgdbFetcher] Images fetched: ${posters.length} posters, ${backdrops.length} backdrops`,
    );
    return { posters, backdrops };
  } catch (error) {
    logger.error(`[IgdbFetcher] Image fetch failed for game ${gameId}`, error);
    throw error;
  }
}

export function isIgdbConfigured(): boolean {
  return Boolean(getIgdbClientId() && getIgdbClientSecret());
}

/**
 * IGDB'de oyun şirketi arar; birebir isim eşleşmesini tercih eder.
 */
export async function searchIgdbCompany(
  query: string,
): Promise<{ id: number; name: string } | null> {
  const trimmed = query.trim();
  if (!trimmed || !isIgdbConfigured()) return null;

  try {
    const escaped = trimmed.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    const body = `search "${escaped}"; fields id, name; limit 10;`;
    const results = await igdbRequest<Array<{ id: number; name: string }>>(
      "companies",
      body,
    );

    if (!results.length) return null;

    const exact = results.find(
      (item) => item.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    return exact || results[0];
  } catch (error) {
    logger.error(`[IgdbFetcher] Company search failed for "${trimmed}"`, error);
    return null;
  }
}

/**
 * IGDB'den bir şirkete (developer/publisher) ait oyun ID'lerini çeker.
 * minVoteCount > 0 ise total_rating_count >= minVoteCount filtresi uygulanır.
 */
export async function fetchIgdbCompanyGameIds(
  companyId: number,
  options: { delayMs?: number; minVoteCount?: number } = {},
): Promise<number[]> {
  if (!isIgdbConfigured()) return [];

  const delayMs = options.delayMs ?? 280;
  const minVoteCount = Math.max(0, options.minVoteCount ?? 0);
  logger.info(
    `[IgdbFetcher] Fetching game IDs for companyId=${companyId} (minVoteCount=${minVoteCount})`,
  );
  const gameIdSet = new Set<number>();
  const pageSize = 500;
  let offset = 0;

  const whereClause =
    minVoteCount > 0
      ? `involved_companies.company = ${companyId} & total_rating_count >= ${minVoteCount}`
      : `involved_companies.company = ${companyId}`;

  while (true) {
    const body = `fields id; where ${whereClause}; sort id asc; limit ${pageSize}; offset ${offset};`;
    const results = await igdbRequest<Array<{ id: number }>>("games", body);

    for (const item of results) {
      if (typeof item.id === "number" && Number.isFinite(item.id)) {
        gameIdSet.add(item.id);
      }
    }

    if (results.length < pageSize) {
      break;
    }

    offset += pageSize;
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  return Array.from(gameIdSet);
}
