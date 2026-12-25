import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const cdn = /^https:\/\/i\.scdn\.co\/image\/(ab67616d)(?:00004851|00001e02|0000b273|000082c1)([0-9a-f]{24})$/;
const highestFirst = ["000082c1", "0000b273", "00001e02", "00004851"];
let retryAt = 0;

function jpegWidth(bytes: Buffer): number | undefined {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  for (let offset = 2; offset + 8 < bytes.length;) {
    if (bytes[offset] !== 0xff) return undefined;
    const marker = bytes[offset + 1];
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      return bytes.readUInt16BE(offset + 7);
    }
    const length = bytes.readUInt16BE(offset + 2);
    if (length < 2) return undefined;
    offset += length + 2;
  }
  return undefined;
}

async function imageWidth(url: string) {
  const wait = Math.max(0, retryAt - Date.now());
  if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
  const response = await fetch(url, {
    headers: { Range: "bytes=0-65535" }, signal: AbortSignal.timeout(12_000),
  });
  if (response.status === 429) {
    const seconds = Number(response.headers.get("retry-after")) || 10;
    if (seconds > 60) throw new Error(`Artwork service requested a ${seconds}s pause`);
    retryAt = Date.now() + seconds * 1000;
    await response.body?.cancel();
    return imageWidth(url);
  }
  if (!response.ok || !response.body || !response.headers.get("content-type")?.includes("image/")) {
    await response.body?.cancel();
    return undefined;
  }
  const reader = response.body.getReader();
  let bytes = Buffer.alloc(0);
  try {
    while (bytes.length < 65536) {
      const part = await reader.read();
      if (part.done) break;
      bytes = Buffer.concat([bytes, Buffer.from(part.value.subarray(0, 65536 - bytes.length))]);
      const width = jpegWidth(bytes);
      if (width) return width;
    }
    return undefined;
  } finally {
    await reader.cancel().catch(() => {});
  }
}

async function bestCover(url: string, spotifyUrl?: string) {
  let match = url.match(cdn);
  if (!match && spotifyUrl && /^https:\/\/open\.spotify\.com\/album\/[a-z0-9]{22}$/i.test(spotifyUrl)) {
    const response = await fetch(`https://open.spotify.com/oembed?${new URLSearchParams({ url: spotifyUrl })}`, { signal: AbortSignal.timeout(8000) });
    if (response.ok) {
      const data = await response.json() as { thumbnail_url?: string };
      match = data.thumbnail_url?.match(cdn) ?? null;
    }
  }
  if (match) {
    for (const size of highestFirst) {
      const candidate = `https://i.scdn.co/image/${match[1]}${size}${match[2]}`;
      const width = await imageWidth(candidate);
      if (width) return { url: candidate, width };
    }
  }
  const width = await imageWidth(url);
  return width ? { url, width } : undefined;
}

async function main() {
  const albums = await prisma.content.findMany({
    where: { contentTypeId: 5, isDeleted: false, musicChartRank: { not: null } },
    select: { posterImageId: true, musicAlbum: true }, orderBy: { musicChartRank: "asc" },
  });
  const posterIds = albums.flatMap(({ posterImageId }) => posterImageId === null ? [] : [posterImageId]);
  const images = await prisma.contentImage.findMany({ where: { id: { in: posterIds } } });
  const byId = new Map(images.map((image) => [image.id, image]));
  const widths: Record<number, number> = {};
  let changed = 0;
  let verified = 0;
  const write = process.argv.includes("--apply");
  for (let offset = 0; offset < albums.length; offset += 6) {
    await Promise.all(albums.slice(offset, offset + 6).map(async (album) => {
      const image = byId.get(album.posterImageId ?? 0);
      if (!image || !image.filePath.startsWith("https://i.scdn.co/image/")) return;
      const data = album.musicAlbum;
      const url = data && typeof data === "object" && !Array.isArray(data) && typeof data.spotifyUrl === "string" ? data.spotifyUrl : undefined;
      const best = await bestCover(image.filePath, url);
      if (!best) return;
      verified++;
      widths[best.width] = (widths[best.width] ?? 0) + 1;
      if (best.url === image.filePath) return;
      if (!write) { changed++; return; }
      const result = await prisma.contentImage.updateMany({ where: { id: image.id, filePath: image.filePath }, data: { filePath: best.url } });
      changed += result.count;
    }));
    if ((offset + 6) % 120 === 0) console.log({ verified, changed });
  }
  console.log({ albums: albums.length, verified, changed, widths, applied: write });
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
