import "dotenv/config";
import { setTimeout as delay } from "node:timers/promises";
import { PrismaClient, type Prisma } from "@prisma/client";
import type { StoredMusicAlbum } from "../types/MusicAlbum";

const prisma = new PrismaClient();
const uuid = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
const musicBrainzRelease = new RegExp(`^https://musicbrainz[.]org/release/(${uuid})$`, "i");
const wikidata = /^https?:\/\/www\.wikidata\.org\/wiki\/Q\d+$/;
const encyclopediaArticle = /^https:\/\/[a-z-]+\.wikipedia\.org\/wiki\//;

interface Release {
  id: string;
  date?: string;
  "release-group"?: {
    id: string;
    "first-release-date"?: string;
    relations?: Array<{ type: string; url?: { resource: string } }>;
  };
}

function verifiedDate(date: string | undefined) {
  return date && /^(?:18|19|20)\d{2}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/.test(date) ? date : undefined;
}

async function fetchRelease(id: string) {
  const url = new URL(`https://musicbrainz.org/ws/2/release/${id}`);
  url.search = new URLSearchParams({ fmt: "json", inc: "release-groups+url-rels+release-group-level-rels" }).toString();
  for (let attempt = 0; attempt < 3; attempt++) {
    await delay(1100);
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "BlackBoxDb/1.0 (https://github.com/kargalar/BlackboxDb)" },
        signal: AbortSignal.timeout(8000),
      });
      if (response.ok) return await response.json() as Release;
      if (response.status < 500 && response.status !== 429) return null;
      const retryAfter = Number(response.headers.get("Retry-After") ?? 2);
      if (retryAfter > 60) throw new Error(`MusicBrainz Retry-After: ${retryAfter}s`);
      await delay(Math.max(1, retryAfter || 2) * 1000);
    } catch (error) {
      if (error instanceof Error && error.message.includes("Retry-After")) throw error;
    }
  }
  return null;
}

async function main() {
  const rows = await prisma.content.findMany({
    where: { contentTypeId: 5, isDeleted: false, musicChartRank: { not: null } },
    orderBy: { musicChartRank: "asc" }, select: { id: true, musicAlbum: true },
  });
  let checked = 0;
  let foundDates = 0;
  let foundReferences = 0;
  for (const row of rows) {
    const album = row.musicAlbum as unknown as StoredMusicAlbum;
    const catalog = album?.openCatalog;
    const releaseId = catalog?.sourceUrl.match(musicBrainzRelease)?.[1];
    if (!catalog || !releaseId || catalog.releaseDate || catalog.originalReleaseDate || album.reference?.releaseYear) continue;
    checked++;
    const release = await fetchRelease(releaseId);
    if (release?.id !== releaseId) continue;
    const group = release["release-group"];
    const edition = verifiedDate(release.date);
    const original = verifiedDate(group?.["first-release-date"]);
    const links = group?.relations?.map(({ url }) => url?.resource).filter((url): url is string => Boolean(url)) ?? [];
    const sourceUrl = links.find((url) => wikidata.test(url))?.replace(/^http:/, "https:");
    const article = links.find((url) => encyclopediaArticle.test(url));
    if (!edition && !original && !sourceUrl) continue;
    for (let attempt = 0; attempt < 3; attempt++) {
      const recent = await prisma.content.findUnique({ where: { id: row.id }, select: { musicAlbum: true } });
      const latestAlbum = recent?.musicAlbum as unknown as StoredMusicAlbum;
      const latest = latestAlbum?.openCatalog;
      if (latest?.sourceUrl !== catalog.sourceUrl) break;
      const reference = latestAlbum.reference ?? (sourceUrl ? { sourceUrl, article, releaseGroup: group?.id, releaseYear: original?.slice(0, 4) } : undefined);
      const next = { ...latest, releaseDate: latest.releaseDate ?? edition, originalReleaseDate: latest.originalReleaseDate ?? original };
      const updated = await prisma.content.updateMany({
        where: { id: row.id, isDeleted: false, musicAlbum: { equals: recent?.musicAlbum as Prisma.InputJsonValue } },
        data: { musicAlbum: { ...latestAlbum, reference, openCatalog: next } as unknown as Prisma.InputJsonObject },
      });
      if (!updated.count) continue;
      if (edition?.length === 10 && latest.exactEdition) {
        const date = new Date(`${edition}T00:00:00Z`);
        if (Number.isFinite(date.getTime()) && date.toISOString().startsWith(edition)) {
          await prisma.content.updateMany({ where: { id: row.id, releaseDate: null }, data: { releaseDate: date } });
        }
      }
      foundDates += Number(Boolean(edition || original));
      foundReferences += Number(Boolean(reference && !latestAlbum.reference));
      break;
    }
    if (checked % 20 === 0) console.log({ checked, foundDates, foundReferences });
  }
  console.log({ checked, foundDates, foundReferences });
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
