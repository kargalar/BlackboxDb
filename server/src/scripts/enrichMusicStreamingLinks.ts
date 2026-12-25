import "dotenv/config";
import { setTimeout as delay } from "node:timers/promises";
import { PrismaClient, type Prisma } from "@prisma/client";
import type { MusicAlbumCatalogTrack, StoredMusicAlbum } from "../types/MusicAlbum";

const prisma = new PrismaClient();
const source = "https://labs.api.listenbrainz.org";
const apple = process.argv.includes("--apple");
const service = apple ? "apple-music" : "spotify";
const trackField = apple ? "appleMusicUrl" : "spotifyUrl";
const trackBase = apple ? "https://music.apple.com/us/song/" : "https://open.spotify.com/track/";
const trackId = apple ? /^\d+$/ : /^[A-Za-z0-9]{22}$/;
const recordingLookup = `${source}/${service}-id-from-mbid`;
const releaseLookup = `${source}/${service}-id-from-metadata`;

interface TrackMetadata {
  artist_name: string;
  release_name: string;
  track_name: string;
}

interface LookupResult extends TrackMetadata {
  recording_mbid: string | null;
  spotify_track_ids?: string[];
  apple_music_track_ids?: string[];
}

function normalize(value: string) {
  return value.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

function key({ artist_name, release_name, track_name }: TrackMetadata) {
  return [artist_name, release_name, track_name].map(normalize).join("|");
}

function recordingId(track: MusicAlbumCatalogTrack) {
  return track.recordingUrl?.match(/^https:\/\/musicbrainz\.org\/recording\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i)?.[1];
}

function describe(title: string, track: MusicAlbumCatalogTrack): TrackMetadata | undefined {
  if (!track.artists.length || !normalize(title) || !normalize(track.title)) return undefined;
  return { artist_name: track.artists.join(" & "), release_name: title, track_name: track.title };
}

async function lookup<T>(url: string, rows: T[]) {
  const matches: LookupResult[] = [];
  for (let offset = 0; offset < rows.length; offset += 250) {
    const body = JSON.stringify(rows.slice(offset, offset + 250));
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch(`${url}/json`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "User-Agent": "BlackBoxDb/1.0 (https://github.com/kargalar/BlackboxDb)" },
          body,
          signal: AbortSignal.timeout(20_000),
        });
        if (response.status === 429) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? 5);
          if (retryAfter > 60) throw new Error(`ListenBrainz Retry-After: ${retryAfter}s`);
          await delay(Math.max(1, retryAfter || 5) * 1000);
        }
        if (!response.ok) throw new Error(`ListenBrainz HTTP ${response.status}`);
        const values = await response.json() as LookupResult[];
        if (!Array.isArray(values)) throw new Error("Invalid ListenBrainz response");
        matches.push(...values);
        break;
      } catch (error) {
        if (attempt === 2 || (error instanceof Error && error.message.includes("Retry-After"))) throw error;
        await delay(1000 * (attempt + 1));
      }
    }
    await delay(400);
    if ((offset + 250) % 2500 === 0 || offset + 250 >= rows.length) {
      console.log({ source: url, checked: Math.min(offset + 250, rows.length), total: rows.length });
    }
  }
  return matches;
}

function trackIds(row: LookupResult) {
  const ids = apple ? row.apple_music_track_ids : row.spotify_track_ids;
  return Array.isArray(ids) ? ids.filter((id) => trackId.test(id)) : [];
}

function uniqueMatch(rows: LookupResult[] | undefined) {
  const ids = new Set(rows?.flatMap(trackIds));
  return ids.size === 1 ? ids.values().next().value : undefined;
}

function indexBy(rows: LookupResult[], identify: (row: LookupResult) => string | null) {
  const index = new Map<string, LookupResult[]>();
  for (const row of rows) {
    const id = identify(row);
    if (!id || !trackIds(row).length) continue;
    const prior = index.get(id) ?? [];
    prior.push(row);
    index.set(id, prior);
  }
  return index;
}

function alreadyLinked(track: MusicAlbumCatalogTrack) {
  return Boolean(track.spotifyUrl || (apple && (track.deezerUrl || track.appleMusicUrl)));
}

async function main() {
  const albums = await prisma.content.findMany({
    where: { contentTypeId: 5, isDeleted: false, musicChartRank: { not: null } },
    select: { id: true, title: true, musicAlbum: true },
  });
  const descriptions = new Map<string, TrackMetadata>();
  const recordingIds = new Set<string>();
  for (const row of albums) {
    const album = row.musicAlbum as unknown as StoredMusicAlbum;
    for (const track of album?.openCatalog?.tracks ?? []) {
      const metadata = describe(row.title, track);
      if (alreadyLinked(track) || !metadata) continue;
      const id = recordingId(track);
      if (id) recordingIds.add(id);
      descriptions.set(key(metadata), metadata);
    }
  }

  const recordingRows = await lookup(recordingLookup, Array.from(recordingIds, (recording_mbid) => ({ recording_mbid })));
  const recordings = indexBy(recordingRows, (row) => row.recording_mbid);
  const canonicalKeys = new Set(recordingRows.map(key));
  const releases = indexBy(await lookup(releaseLookup, Array.from(descriptions.entries()).flatMap(([id, metadata]) => canonicalKeys.has(id) ? [] : [metadata])), key);

  let updatedAlbums = 0;
  let updatedTracks = 0;
  for (const row of albums) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const latest = await prisma.content.findUnique({ where: { id: row.id }, select: { musicAlbum: true, title: true } });
      const album = latest?.musicAlbum as unknown as StoredMusicAlbum;
      const catalog = album?.openCatalog;
      if (!latest || !catalog) break;
      const sources = new Set(catalog.additionalSources);
      let added = 0;
      const tracks = catalog.tracks.map((track) => {
        const metadata = describe(latest.title, track);
        if (alreadyLinked(track) || !metadata) return track;
        const titleKey = key(metadata);
        const id = recordingId(track);
        const recordingMatch = id ? uniqueMatch(recordings.get(id)?.filter((match) => key(match) === titleKey)) : undefined;
        const match = recordingMatch ?? uniqueMatch(releases.get(titleKey));
        if (!match) return track;
        sources.add(recordingMatch ? recordingLookup : releaseLookup);
        added++;
        return { ...track, [trackField]: `${trackBase}${match}` };
      });
      if (!added) break;
      const result = await prisma.content.updateMany({
        where: { id: row.id, isDeleted: false, musicAlbum: { equals: latest.musicAlbum as Prisma.InputJsonValue } },
        data: { musicAlbum: { ...album, openCatalog: { ...catalog, tracks, additionalSources: [...sources] } } as unknown as Prisma.InputJsonObject },
      });
      if (!result.count) continue;
      updatedAlbums++;
      updatedTracks += added;
      break;
    }
  }
  console.log({ updatedAlbums, updatedTracks });
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
