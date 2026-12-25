import "dotenv/config";
import { PrismaClient, type Prisma } from "@prisma/client";
import { MUSIC_CONTENT_TYPE_ID } from "../lib/musicAlbum";

const source = "https://chartmasters.org/spotify-most-streamed-albums/";
const target = 1000;
const prisma = new PrismaClient();

function decodeHtml(value: string) {
  const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘" };
  return value.replace(/&(#(?:x[0-9a-f]+|\d+)|[a-z]+);/gi, (original, entity: string) => {
    if (entity.startsWith("#x")) return String.fromCodePoint(parseInt(entity.slice(2), 16));
    if (entity.startsWith("#")) return String.fromCodePoint(Number(entity.slice(1)));
    return entities[entity.toLowerCase()] ?? original;
  }).trim();
}

async function collectChart() {
  const response = await fetch(source, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`ChartMasters page returned ${response.status}`);
  const html = await response.text();
  const table = html.match(/<[^>]+data-table="most_streamed_albums"[^>]*>/)?.[0];
  const nonce = table?.match(/data-nonce="([^"]+)"/)?.[1];
  const endpoint = table?.match(/data-ajax-url="([^"]+)"/)?.[1];
  if (!nonce || endpoint !== "https://chartmasters.org/wp-admin/admin-ajax.php") throw new Error("Public chart pagination is unavailable");

  const albums = [];
  const ids = new Set<string>();
  for (let page = 1; albums.length < target; page++) {
    const publicPage = await fetch(endpoint, {
      method: "POST",
      headers: { referer: source },
      body: new URLSearchParams({ action: "cm_data_table", table: "most_streamed_albums", page: String(page), search: "", sort: "grank", dir: "asc", nonce }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!publicPage.ok) throw new Error(`ChartMasters page ${page} returned ${publicPage.status}`);
    const data = await publicPage.json() as { page: number; pages: number; rows_html: string };
    if (data.page !== page || page > data.pages) throw new Error("Chart pagination ended before 1,000 albums");
    for (const [row] of data.rows_html.matchAll(/<tr[^>]*>[\s\S]*?<\/tr>/g)) {
      const id = row.match(/album_id=([A-Za-z0-9]{22})/)?.[1];
      const rank = Number(row.match(/data-key="g#"[^>]*data-sort="(\d+)"/)?.[1]);
      const streams = row.match(/data-key="streams"[^>]*data-sort="(\d+)"/)?.[1];
      const title = decodeHtml(row.match(/data-key="album"[^>]*>[\s\S]*?<b>([^<]+)<\/b>/)?.[1] ?? "");
      const artist = decodeHtml(row.match(/artist_spotify_id=[^"]+"[^>]*>([^<]+)<\/a>/)?.[1] ?? "");
      const cover = row.match(/https:\/\/i\.scdn\.co\/image\/[a-f0-9]+/i)?.[0];
      if (!id || rank !== albums.length + 1 || !streams || !title || !artist || !cover || ids.has(id)) {
        throw new Error(`Missing or duplicate chart details near rank ${albums.length + 1}`);
      }
      ids.add(id);
      albums.push({ id, rank, streams, title, artist, cover });
      if (albums.length === target) break;
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  return albums;
}

async function main() {
  const albums = await collectChart();
  if (!process.argv.includes("--apply")) {
    console.log(`Validated ${albums.length} ChartMasters album entries. Pass --apply to import.`);
    return;
  }

  const asOf = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('blackbox-music-chart'))`;
    const category = await tx.contentTypeLookup.findUnique({ where: { slug: "music" } });
    if (category?.id !== MUSIC_CONTENT_TYPE_ID) throw new Error("The music category migration is required");
    const existing = await tx.content.findMany({ where: { contentTypeId: category.id }, select: { id: true, isDeleted: true, musicAlbum: true, posterImageId: true } });
    const byUrl = new Map(existing.flatMap((row) => {
      const album = row.musicAlbum;
      return album && typeof album === "object" && !Array.isArray(album) && typeof album.spotifyUrl === "string"
        ? [[album.spotifyUrl, { ...row, album }] as const]
        : [];
    }));

    const planned = albums.map((entry) => {
      const spotifyUrl = `https://open.spotify.com/album/${entry.id}`;
      const current = byUrl.get(spotifyUrl);
      if (current?.isDeleted) throw new Error(`Album at rank ${entry.rank} is already soft-deleted`);
      const musicChartRank = entry.rank;
      const chart = { source, asOf, streams: entry.streams };
      const musicAlbum: Prisma.InputJsonObject = { artist: entry.artist, tracks: [], ...current?.album, spotifyUrl, chart };
      return { current, entry, musicChartRank, musicAlbum };
    });
    const inserted = planned.filter(({ current }) => !current);
    await tx.content.createMany({ data: inserted.map(({ entry, musicAlbum, musicChartRank }) => ({
      id: `album-${entry.id}`, title: entry.title, contentTypeId: category.id,
      musicAlbum, musicChartRank, status: "finished", isEnabledForQuiz: false,
    })) });
    await tx.contentImage.createMany({ data: inserted.map(({ entry }) => ({
      contentId: `album-${entry.id}`, type: "poster", version: "original", filePath: entry.cover,
    })) });
    await tx.$executeRaw`
      UPDATE content c SET poster_image_id = ci.id
      FROM content_image ci
      WHERE c.id = ci.content_id AND c.poster_image_id IS NULL
        AND c.id = ANY(${inserted.map(({ entry }) => `album-${entry.id}`)}::text[]) AND ci.type = 'poster'
    `;
    for (const { current, musicChartRank, musicAlbum } of planned) {
      if (current) await tx.content.update({ where: { id: current.id }, data: { musicChartRank, musicAlbum } });
    }
    await tx.content.updateMany({
      where: { contentTypeId: category.id, musicChartRank: { not: null }, id: { notIn: planned.map(({ current, entry }) => current?.id ?? `album-${entry.id}`) } },
      data: { musicChartRank: null },
    });
  }, { timeout: 60_000 });
  console.log(`Imported ${albums.length} ranked albums from ChartMasters (${asOf}).`);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
