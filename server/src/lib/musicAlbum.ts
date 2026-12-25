import type { Prisma } from "@prisma/client";
import type { MusicAlbum } from "../types/MusicAlbum";

export const MUSIC_CONTENT_TYPE_ID = 5;

function requiredText(value: string, field: string): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || text.length > 255) throw new Error(`${field} must be 1–255 characters`);
  return text;
}

function spotifyUrl(value: string, type: "album" | "track"): string {
  const match = typeof value === "string"
    ? value.trim().match(/^(?:https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(album|track)\/([a-z\d]{22})\/?(?:[?#][^\s]*)?|spotify:(album|track):([a-z\d]{22}))$/i)
    : null;
  if (!match || (match[1] ?? match[3]).toLowerCase() !== type) {
    throw new Error(`A valid Spotify ${type} link is required`);
  }
  return `https://open.spotify.com/${type}/${match[2] ?? match[4]}`;
}

export function normalizeMusicAlbum(album: MusicAlbum | null | undefined, previous?: Prisma.JsonValue): Prisma.InputJsonObject {
  if (!album || !Array.isArray(album.tracks)) {
    throw new Error("A music album requires at least one track");
  }
  const canonical = spotifyUrl(album.spotifyUrl, "album");
  const current = previous && typeof previous === "object" && !Array.isArray(previous) ? previous : null;
  const chart = current?.spotifyUrl === canonical ? current.chart : undefined;
  const reference = current?.spotifyUrl === canonical ? current.reference : undefined;
  const openCatalog = current?.spotifyUrl === canonical ? current.openCatalog : undefined;
  const artworkSourceUrl = current?.spotifyUrl === canonical ? current.artworkSourceUrl : undefined;
  if (!chart && album.tracks.length === 0) throw new Error("A music album requires at least one track");

  return {
    artist: requiredText(album.artist, "Album artist"),
    spotifyUrl: canonical,
    ...(chart ? { chart } : {}),
    ...(reference ? { reference } : {}),
    ...(openCatalog ? { openCatalog } : {}),
    ...(artworkSourceUrl ? { artworkSourceUrl } : {}),
    tracks: album.tracks.map((track) => ({
      title: requiredText(track?.title, "Track title"),
      spotifyUrl: spotifyUrl(track?.spotifyUrl, "track"),
    })),
  };
}
