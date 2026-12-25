import "dotenv/config";
import { setTimeout as delay } from "node:timers/promises";
import { PrismaClient, type Prisma } from "@prisma/client";
import type { MusicAlbumCredit, StoredMusicAlbum } from "../types/MusicAlbum";

const prisma = new PrismaClient();
const headers = { "User-Agent": "BlackBoxDb/1.0 (https://github.com/kargalar/BlackboxDb)", Accept: "application/json" };
const qid = /^Q\d+$/;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const rightsRoles: Record<string, string> = { P162: "producer", P483: "recorded at", P736: "cover art", P123: "publishing", P264: "record company", P272: "production company" };
const albumProperties = ["P136", "P577", "P175", ...Object.keys(rightsRoles)];

interface Value { id?: string; time?: string; precision?: number }
interface Statement { rank?: string; mainsnak?: { datavalue?: { value: Value } }; qualifiers?: Record<string, Array<{ datavalue?: { value: Value } }>> }
interface Entity { claims?: Record<string, Statement[]>; labels?: Record<string, { value: string }> }
interface SparqlResult { results?: { bindings: Array<Record<string, { value: string }>> } }

function* batches<T>(values: T[], size: number) {
  for (let start = 0; start < values.length; start += size) yield values.slice(start, start + size);
}

async function json<T>(url: URL): Promise<T | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(18_000) });
      if (response.ok) return await response.json() as T;
      if (response.status !== 429 && response.status < 500) return null;
      const retry = Number(response.headers.get("retry-after")) || (attempt + 1);
      if (retry > 30) throw new Error(`Wikidata requested a ${retry}s pause`);
      await delay(retry * 1000);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Wikidata requested")) throw error;
      if (attempt === 2) return null;
    }
  }
  return null;
}

async function entities(ids: string[], props: "claims" | "labels") {
  const result: Record<string, Entity> = {};
  for (const chunk of batches([...new Set(ids)].filter((id) => qid.test(id)), 40)) {
    const url = new URL("https://www.wikidata.org/w/api.php");
    url.search = new URLSearchParams({ action: "wbgetentities", ids: chunk.join("|"), props, languages: "en", format: "json" }).toString();
    const data = await json<{ entities?: Record<string, Entity> }>(url);
    Object.assign(result, data?.entities);
    await delay(500);
  }
  return result;
}

function statements(entity: Entity, property: string) {
  const found = entity.claims?.[property]?.filter(({ rank }) => rank !== "deprecated") ?? [];
  const preferred = found.filter(({ rank }) => rank === "preferred");
  return preferred.length ? preferred : found;
}

function musicBrainzId(value?: string | null) {
  const id = value?.split("/").at(-1);
  return id && uuid.test(id) ? id : undefined;
}

async function trackLinks(ids: string[]) {
  const links = new Map<string, Set<string>>();
  let read = 0;
  for (const chunk of batches(ids, 140)) {
    const url = new URL("https://query.wikidata.org/sparql");
    url.search = new URLSearchParams({ format: "json", query: `SELECT ?id ?spotify WHERE { VALUES ?id { ${chunk.map((id) => `"${id}"`).join(" ")} } ?item wdt:P4404 ?id; wdt:P2207 ?spotify. }` }).toString();
    const data = await json<SparqlResult>(url);
    for (const row of data?.results?.bindings ?? []) {
      const id = row.id?.value;
      const spotify = row.spotify?.value;
      if (!id || !uuid.test(id) || !spotify || !/^[a-z0-9]{22}$/i.test(spotify)) continue;
      const known = links.get(id) ?? new Set<string>();
      known.add(spotify);
      links.set(id, known);
    }
    read += chunk.length;
    if (read % 1400 === 0) console.log({ recordingIdsChecked: read, candidates: links.size });
    await delay(500);
  }
  return links;
}

function creditKey(credit: MusicAlbumCredit) {
  return [credit.role, credit.name.normalize("NFKC").toLowerCase(), [...credit.attributes].sort().join(",")].join("|");
}

async function main() {
  const rows = await prisma.content.findMany({
    where: { contentTypeId: 5, isDeleted: false, musicChartRank: { not: null } },
    orderBy: { musicChartRank: "asc" }, select: { id: true, musicAlbum: true },
  });
  const getId = (album: StoredMusicAlbum) => album.reference?.sourceUrl?.match(/^https:\/\/www\.wikidata\.org\/wiki\/(Q\d+)$/)?.[1];
  const sourceAlbums = rows.map(({ musicAlbum }) => musicAlbum as unknown as StoredMusicAlbum);
  const wikiEntities = await entities(sourceAlbums.flatMap((album) => getId(album) ?? [] as string[]), "claims");
  const names = await entities(Object.values(wikiEntities).flatMap((entity) => albumProperties.flatMap((property) => statements(entity, property).flatMap((statement) => [
    statement.mainsnak?.datavalue?.value.id ?? "",
    ...(statement.qualifiers?.P1303 ?? []).map((entry) => entry.datavalue?.value.id ?? ""),
    ...(statement.qualifiers?.P3831 ?? []).map((entry) => entry.datavalue?.value.id ?? ""),
  ]))), "labels");
  const label = (id?: string) => id ? names[id]?.labels?.en?.value : undefined;
  const counters = { albums: 0, genres: 0, dates: 0, credits: 0, spotifyTracks: 0 };

  async function update(includeTracks: boolean, links: Map<string, Set<string>>) {
    for (const { id } of rows) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const row = await prisma.content.findUnique({ where: { id }, select: { musicAlbum: true } });
        const album = row?.musicAlbum as unknown as StoredMusicAlbum;
        const catalog = album?.openCatalog;
        if (!catalog) break;
        const wikiId = getId(album);
        const wiki = wikiId ? wikiEntities[wikiId] : undefined;
        const genres = wiki ? statements(wiki, "P136").flatMap((statement) => label(statement.mainsnak?.datavalue?.value.id) ?? [] as string[]) : [];
        const wikiDates = wiki ? statements(wiki, "P577").flatMap((statement) => {
          const value = statement.mainsnak?.datavalue?.value;
          if (!value?.time || !value.precision || value.precision < 9 || !/^\+\d{4}/.test(value.time)) return [];
          return [value.time.slice(1, value.precision === 9 ? 5 : value.precision === 10 ? 8 : 11)];
        }).sort() : [];
        const wikiCredits: MusicAlbumCredit[] = [];
        if (wiki && !includeTracks) {
          for (const [property, role] of Object.entries(rightsRoles)) {
            for (const statement of statements(wiki, property)) {
              const target = statement.mainsnak?.datavalue?.value.id;
              const name = label(target);
              if (name && target) wikiCredits.push({ role, name, attributes: [], url: `https://www.wikidata.org/wiki/${target}`, scope: "album" });
            }
          }
          for (const statement of statements(wiki, "P175")) {
            const target = statement.mainsnak?.datavalue?.value.id;
            const name = label(target);
            const instruments = (statement.qualifiers?.P1303 ?? []).flatMap((entry) => label(entry.datavalue?.value.id) ?? [] as string[]);
            const roles = (statement.qualifiers?.P3831 ?? []).flatMap((entry) => label(entry.datavalue?.value.id) ?? [] as string[]);
            if (name && target && (instruments.length || roles.length)) {
              if (instruments.length) wikiCredits.push({ role: "instrument", name, attributes: instruments, url: `https://www.wikidata.org/wiki/${target}`, scope: "album" });
              for (const role of roles) wikiCredits.push({ role: role.toLowerCase(), name, attributes: [], url: `https://www.wikidata.org/wiki/${target}`, scope: "album" });
            }
          }
        }
        const known = new Set(catalog.credits?.map(creditKey));
        const missingCredits = wikiCredits.filter((credit) => {
          const key = creditKey(credit);
          if (known.has(key)) return false;
          known.add(key);
          return true;
        });
        let addedTracks = 0;
        const tracks = includeTracks ? catalog.tracks.map((track) => {
          const id = musicBrainzId(track.recordingUrl);
          const ids = id ? links.get(id) : undefined;
          if (track.spotifyUrl || ids?.size !== 1) return track;
          addedTracks++;
          return { ...track, spotifyUrl: `https://open.spotify.com/track/${ids.values().next().value}` };
        }) : catalog.tracks;
        const addedGenres = !includeTracks && !catalog.genres.length && genres.length > 0;
        const originalReleaseDate = !includeTracks ? catalog.originalReleaseDate ?? wikiDates[0] : catalog.originalReleaseDate;
        const addedDate = Boolean(originalReleaseDate && !catalog.originalReleaseDate);
        if (!addedGenres && !addedDate && !missingCredits.length && !addedTracks) break;
        const next = {
          ...catalog, tracks, originalReleaseDate,
          genres: addedGenres ? [...new Set(genres)] : catalog.genres,
          credits: [...(catalog.credits ?? []), ...missingCredits],
        };
        const result = await prisma.content.updateMany({ where: { id, isDeleted: false, musicAlbum: { equals: row?.musicAlbum as Prisma.InputJsonValue } }, data: { musicAlbum: { ...album, openCatalog: next } as unknown as Prisma.InputJsonObject } });
        if (!result.count) continue;
        counters.albums++;
        counters.genres += Number(addedGenres);
        counters.dates += Number(addedDate);
        counters.credits += missingCredits.length;
        counters.spotifyTracks += addedTracks;
        break;
      }
    }
  }

  await update(false, new Map());
  console.log(counters);
  if (!process.argv.includes("--albums-only")) {
    const ids = [...new Set(sourceAlbums.flatMap((album) => album.openCatalog?.tracks.flatMap((track) => {
      const id = musicBrainzId(track.recordingUrl);
      return !track.spotifyUrl && id ? [id] : [];
    }) ?? []))];
    await update(true, await trackLinks(ids));
    console.log(counters);
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
