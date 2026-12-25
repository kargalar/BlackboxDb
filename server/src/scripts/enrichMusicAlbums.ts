import "dotenv/config";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { PrismaClient } from "@prisma/client";
import { loadMusicBrainzAlbum } from "../lib/musicBrainzAlbumCatalog";
import type { MusicAlbumCatalog, StoredMusicAlbum } from "../types/MusicAlbum";

const prisma = new PrismaClient();

interface Match { id: string; spotifyUrl: string; catalog: MusicAlbumCatalog }

async function save({ id, spotifyUrl, catalog }: Match) {
  const preciseDate = catalog.exactEdition && /^\d{4}-\d{2}-\d{2}$/.test(catalog.releaseDate ?? "")
    ? catalog.releaseDate : null;
  const runtime = catalog.exactEdition && catalog.tracks.length && catalog.tracks.every((track) => (track.durationMs ?? 0) > 0)
    ? Math.round(catalog.tracks.reduce((total, track) => total + (track.durationMs ?? 0), 0) / 60_000) : null;
  return prisma.$executeRaw`
    UPDATE content SET music_album = jsonb_set(music_album, '{openCatalog}', ${JSON.stringify(catalog)}::jsonb),
      release_date = COALESCE(release_date, ${preciseDate}::date), runtime = COALESCE(runtime, ${runtime}::integer),
      updated_at = now()
    WHERE id = ${id} AND content_type_id = 5 AND NOT is_deleted AND music_album->>'spotifyUrl' = ${spotifyUrl}
      AND (music_album->'openCatalog' IS NULL OR (${catalog.exactEdition === true} AND music_album->'openCatalog'->>'exactEdition' IS DISTINCT FROM 'true'))
  `;
}

async function loadFile(file: string) {
  let changed = 0;
  const rows = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  for await (const line of rows) {
    if (!line.trim()) continue;
    const row = JSON.parse(line) as Match;
    const { catalog } = row;
    const musicBrainz = catalog.source === "MusicBrainz" && /^https:\/\/musicbrainz\.org\/release\/[a-f0-9-]{36}$/i.test(catalog.sourceUrl);
    const deezer = catalog.source === "Deezer" && /^https:\/\/www\.deezer\.com\/album\/\d+$/.test(catalog.sourceUrl);
    if ((!musicBrainz && !deezer) || !catalog.tracks.length) {
      throw new Error(`Invalid album source for ${row.id}`);
    }
    changed += await save(row);
  }
  console.log({ updated: changed });
}

async function lookup() {
  const limitArg = process.argv.find((value) => value.startsWith("--limit="))?.slice(8);
  const limit = limitArg ? Number(limitArg) : Infinity;
  const rows = await prisma.content.findMany({
    where: { contentTypeId: 5, isDeleted: false, musicChartRank: { not: null } },
    orderBy: { musicChartRank: "asc" }, select: { id: true, title: true, musicAlbum: true },
  });
  let checked = 0;
  let matched = 0;
  for (const row of rows) {
    const album = row.musicAlbum as unknown as StoredMusicAlbum;
    if (!album?.spotifyUrl || album.openCatalog) continue;
    if (checked >= limit) break;
    checked++;
    const catalog = await loadMusicBrainzAlbum(album.spotifyUrl, { artist: album.artist, title: row.title, releaseGroup: album.reference?.releaseGroup });
    if (catalog) matched += await save({ id: row.id, spotifyUrl: album.spotifyUrl, catalog });
    if (checked % 20 === 0) console.log({ checked, matched });
  }
  console.log({ checked, matched });
}

const input = process.argv.find((value) => value.startsWith("--input="))?.slice(8);
(input ? loadFile(input) : lookup()).catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
