import "dotenv/config";
import { setTimeout as delay } from "node:timers/promises";
import { PrismaClient, type Prisma } from "@prisma/client";
import type { StoredMusicAlbum } from "../types/MusicAlbum";

const prisma = new PrismaClient();

interface DeezerTrack {
  id: number;
  title: string;
  duration: number;
  track_position: number;
  disk_number: number;
  explicit_lyrics?: boolean;
  isrc?: string;
  artist?: { name: string };
}

interface DeezerPage { data: DeezerTrack[]; next?: string }
interface DeezerAlbum {
  id: number;
  upc: string;
  label?: string;
  release_date?: string;
  genres?: { data: Array<{ name: string }> };
  error?: { code: number };
}
interface DeezerSearchAlbum {
  id: number;
  title: string;
  artist?: { name: string };
  nb_tracks?: number;
  genre_id?: number;
}

const normalizedCode = (value: string) => value.replace(/^0+/, "");
const normalizedTitle = (value: string) => value.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

let nextRequest = 0;
async function read<T>(url: URL): Promise<T | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const now = Date.now();
    const wait = Math.max(0, nextRequest - now);
    nextRequest = now + wait + 450;
    await delay(wait);
    try {
      const response = await fetch(url, {
        headers: { "Accept-Language": "en", "User-Agent": "BlackBoxDb/1.0 (https://github.com/kargalar/BlackboxDb)" },
        signal: AbortSignal.timeout(10_000),
      });
      if (response.ok) {
        const data = await response.json() as T & { error?: { code: number } };
        if (!data.error) return data;
        if (data.error.code !== 4) return null;
      } else if (response.status !== 429 && response.status < 500) {
        return null;
      }
      const seconds = Number(response.headers.get("retry-after")) || 5;
      nextRequest = Math.max(nextRequest, Date.now() + seconds * 1000);
      if (seconds > 60) throw new Error(`Deezer requested a ${seconds}s pause`);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Deezer requested")) throw error;
      if (attempt === 2) return null;
    }
  }
  return null;
}

async function matchingTracks(id: number) {
  const tracks: DeezerTrack[] = [];
  for (let page = 0; page < 20; page++) {
    const url = new URL(`https://api.deezer.com/album/${id}/tracks`);
    url.search = new URLSearchParams({ index: String(tracks.length), limit: "100" }).toString();
    const result = await read<DeezerPage>(url);
    if (!result?.data.length) break;
    tracks.push(...result.data);
    if (!result.next) break;
  }
  return tracks;
}

function albumTitleKey(title: string) {
  const suffix = title.match(/\s*[([]([^()\[\]]+)[)\]]\s*$/);
  const edition = /\b(deluxe|expanded|remaster(?:ed)?|edition|anniversary|soundtrack|ost|bonus tracks|explicit|clean|version)\b/i;
  return normalizedTitle(suffix && edition.test(suffix[1]) ? title.slice(0, suffix.index) : title);
}

function artistKeys(artist: string) {
  return new Set([artist, ...artist.split(/\s+(?:&|and|x|feat\.?)\s+|,\s*/i)].map(normalizedTitle).filter(Boolean));
}

const genreNames = new Map<number, string>();

async function searchAlbum(title: string, artist: string, trackCount: number, needsGenre: boolean) {
  const query = new URLSearchParams({ q: `${artist} ${title}`, limit: "25" });
  const search = await read<{ data: DeezerSearchAlbum[] }>(new URL(`https://api.deezer.com/search/album?${query}`));
  const artists = artistKeys(artist);
  const titleKey = albumTitleKey(title);
  const matches = search?.data.filter((entry) => (
    Number.isSafeInteger(entry.id) && entry.artist?.name && artists.has(normalizedTitle(entry.artist.name)) &&
    albumTitleKey(entry.title) === titleKey && (entry.nb_tracks ?? 0) > 1
  ));
  if (!matches?.length || !titleKey) return undefined;
  const candidates = matches.sort((a, b) => (
    Number(b.nb_tracks === trackCount) - Number(a.nb_tracks === trackCount) ||
    Number(normalizedTitle(b.artist?.name ?? "") === normalizedTitle(artist)) - Number(normalizedTitle(a.artist?.name ?? "") === normalizedTitle(artist)) ||
    Number(normalizedTitle(b.title) === normalizedTitle(title)) - Number(normalizedTitle(a.title) === normalizedTitle(title))
  ));
  const candidate = candidates[0];
  const tracks = await matchingTracks(candidate.id);
  let genre: string | undefined;
  if (needsGenre && candidate.genre_id && candidate.genre_id > 0 && tracks.length) {
    genre = genreNames.get(candidate.genre_id);
    if (!genre) {
      genre = (await read<{ name?: string }>(new URL(`https://api.deezer.com/genre/${candidate.genre_id}`)))?.name?.trim();
      if (genre && genre !== 'All') genreNames.set(candidate.genre_id, genre);
    }
  }
  return { id: candidate.id, tracks, genre };
}

async function main() {
  const knownOnly = process.argv.includes("--known-albums");
  const searchOnly = process.argv.includes("--search-missing");
  const rows = await prisma.content.findMany({
    where: { contentTypeId: 5, isDeleted: false, musicChartRank: { not: null } },
    orderBy: { musicChartRank: "asc" }, select: { id: true, title: true, musicAlbum: true },
  });
  const counters = { checked: 0, updated: 0, addedGenres: 0, addedDates: 0, addedTracks: 0 };
  for (let offset = 0; offset < rows.length; offset += 6) {
    await Promise.all(rows.slice(offset, offset + 6).map(async ({ id, title, musicAlbum }) => {
      const album = musicAlbum as unknown as StoredMusicAlbum;
      const catalog = album.openCatalog;
      const barcode = catalog?.barcode;
      if (!catalog || (!searchOnly && (!barcode || !/^\d{12,14}$/.test(barcode)))) return;
      const knownId = catalog.additionalSources?.map((url) => url.match(/^https:\/\/www\.deezer\.com\/album\/(\d+)$/)?.[1]).find(Boolean);
      if (knownOnly && !knownId) return;
      if (knownId && catalog.tracks.every((track) => track.deezerUrl)) return;
      if (searchOnly && (knownId || (catalog.genres.length && catalog.tracks.every((track) => track.spotifyUrl || track.deezerUrl)))) return;
      counters.checked++;
      const searched = searchOnly ? await searchAlbum(title, album.artist, catalog.tracks.length, !catalog.genres.length) : undefined;
      const remote = knownId || searchOnly ? null : await read<DeezerAlbum>(new URL(`https://api.deezer.com/album/upc:${barcode}?lang=en`));
      if (!knownId && !searchOnly && (!barcode || !remote?.upc || !Number.isSafeInteger(remote.id) || normalizedCode(barcode) !== normalizedCode(remote.upc))) return;
      const deezerId = knownId ? Number(knownId) : searched?.id ?? remote?.id;
      if (!deezerId) return;

      const genres = [...new Set((remote?.genres?.data ?? []).map(({ name }) => name.trim()).filter(Boolean))];
      const remoteDate = /^\d{4}-\d{2}-\d{2}$/.test(remote?.release_date ?? "") && remote?.release_date !== "0000-00-00" ? remote?.release_date : undefined;
      const results = searched?.tracks ?? await matchingTracks(deezerId);
      const positions = new Map(results.map((track) => [`${track.disk_number}:${track.track_position}`, track]));
      const tracksByCode = new Map(results.filter((track) => track.isrc).map((track) => [track.isrc, track]));
      const source = `https://www.deezer.com/album/${deezerId}`;

      for (let attempt = 0; attempt < 3; attempt++) {
        const row = await prisma.content.findUnique({ where: { id }, select: { musicAlbum: true } });
        const latestAlbum = row?.musicAlbum as unknown as StoredMusicAlbum;
        const latest = latestAlbum?.openCatalog;
        if (!latest || latest.sourceUrl !== catalog.sourceUrl || latest.barcode !== barcode) return;
        let trackCount = 0;
        let verifiedTracks = 0;
        const tracks = latest.tracks.map((track) => {
          const sameRecording = searchOnly ? track.isrcs?.map((code) => tracksByCode.get(code)).find(Boolean) : undefined;
          const match = sameRecording ?? positions.get(`${track.discNumber}:${track.trackNumber}`);
          if (!match?.title || normalizedTitle(match.title) !== normalizedTitle(track.title) || !Number.isSafeInteger(match.id)) return track;
          if (track.durationMs && match.duration && Math.abs(track.durationMs - match.duration * 1000) > 3500) return track;
          if (results.length !== latest.tracks.length && (!match.isrc || !track.isrcs?.includes(match.isrc))) return track;
          if (searchOnly && !sameRecording && (!track.durationMs || !match.duration || Math.abs(track.durationMs - match.duration * 1000) > 2000 ||
              !track.artists.some((artist) => normalizedTitle(artist) === normalizedTitle(match.artist?.name ?? "")))) return track;
          verifiedTracks++;
          if (track.deezerUrl) return track;
          trackCount++;
          return {
            ...track,
            deezerUrl: `https://www.deezer.com/track/${match.id}`,
            durationMs: track.durationMs ?? (match.duration > 0 ? match.duration * 1000 : undefined),
            explicit: track.explicit ?? match.explicit_lyrics,
            isrcs: track.isrcs?.length || !match.isrc ? track.isrcs : [match.isrc],
          };
        });
        const date = latest.releaseDate ?? remoteDate;
        const label = latest.label ?? remote?.label?.trim();
        const searchGenre = searched?.genre && verifiedTracks >= latest.tracks.length / 2 ? [searched.genre] : [];
        const genresToSave = latest.genres.length ? latest.genres : [...genres, ...searchGenre];
        if (!trackCount && date === latest.releaseDate && label === latest.label && genresToSave.length === latest.genres.length) return;
        const nextCatalog = {
          ...latest, releaseDate: date, label, genres: genresToSave, tracks,
          additionalSources: [...new Set([...(latest.additionalSources ?? []), source])],
        };
        const result = await prisma.content.updateMany({
          where: { id, isDeleted: false, musicAlbum: { equals: row?.musicAlbum as Prisma.InputJsonValue } },
          data: { musicAlbum: { ...latestAlbum, openCatalog: nextCatalog } as unknown as Prisma.InputJsonObject },
        });
        if (!result.count) continue;
        const actualDate = latest.exactEdition && date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : undefined;
        if (actualDate && Number.isFinite(actualDate.getTime())) {
          await prisma.content.updateMany({ where: { id, releaseDate: null }, data: { releaseDate: actualDate } });
        }
        counters.updated++;
        if (!latest.genres.length && genresToSave.length) counters.addedGenres++;
        if (!latest.releaseDate && date) counters.addedDates++;
        counters.addedTracks += trackCount;
        return;
      }
    }));
    if ((offset + 6) % 120 === 0) console.log(counters);
  }
  console.log(counters);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
