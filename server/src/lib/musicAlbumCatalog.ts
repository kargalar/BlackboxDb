import type { MusicAlbumCatalog, StoredMusicAlbum } from "../types/MusicAlbum";
import { loadMusicBrainzAlbum } from "./musicBrainzAlbumCatalog";

type SpotifyArtist = { name: string };
type SpotifyTrack = {
  name: string; external_urls?: { spotify?: string }; track_number: number; disc_number: number;
  duration_ms: number; explicit: boolean; artists: SpotifyArtist[];
};
type SpotifyTrackPage = { items: SpotifyTrack[]; total: number; next: string | null };
type SpotifyAlbum = {
  album_type: string; release_date: string; total_tracks: number; label?: string;
  genres?: string[]; images?: Array<{ url: string }>; external_ids?: { upc?: string; ean?: string };
  copyrights?: Array<{ type: string; text: string }>; tracks: SpotifyTrackPage;
};

let token: { value: string; expires: number } | undefined;
let retrySpotifyAfter = 0;
const cache = new Map<string, { expires: number; request: Promise<MusicAlbumCatalog | null>; revision: string }>();
const SPOTIFY_API = "https://api.spotify.com/v1";

function spotifyLimit(response: Response) {
  if (response.status === 429) {
    retrySpotifyAfter = Date.now() + Math.max(Number(response.headers.get("retry-after")) || 60, 1) * 1000;
  }
}

async function spotifyToken() {
  if (token && token.expires > Date.now()) return token.value;
  const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET } = process.env;
  if (!SPOTIFY_CLIENT_ID || !SPOTIFY_CLIENT_SECRET) return null;
  const credentials = Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString("base64");
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST", headers: { Authorization: `Basic ${credentials}` },
    body: new URLSearchParams({ grant_type: "client_credentials" }), signal: AbortSignal.timeout(3000),
  });
  spotifyLimit(response);
  if (!response.ok) return null;
  const data = await response.json() as { access_token: string; expires_in: number };
  token = { value: data.access_token, expires: Date.now() + Math.max(0, data.expires_in - 60) * 1000 };
  return token.value;
}

async function fetchSpotify<T>(path: string, accessToken: string): Promise<T | null> {
  const response = await fetch(`${SPOTIFY_API}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(4000),
  });
  spotifyLimit(response);
  if (response.status === 401) token = undefined;
  return response.ok ? await response.json() as T : null;
}

async function spotifyCatalog(id: string): Promise<MusicAlbumCatalog | null> {
  if (Date.now() < retrySpotifyAfter) return null;
  const accessToken = await spotifyToken();
  if (!accessToken) return null;
  const market = /^[A-Z]{2}$/.test(process.env.SPOTIFY_CATALOG_MARKET ?? "") ? process.env.SPOTIFY_CATALOG_MARKET : "US";
  const album = await fetchSpotify<SpotifyAlbum>(`/albums/${id}?market=${market}`, accessToken);
  if (!album?.tracks?.items.length) return null;
  const items = [...album.tracks.items];
  while (items.length < album.tracks.total) {
    const page = await fetchSpotify<SpotifyTrackPage>(`/albums/${id}/tracks?market=${market}&limit=50&offset=${items.length}`, accessToken);
    if (!page?.items.length) return null;
    items.push(...page.items);
  }
  if (items.length !== album.total_tracks || items.some((track) => !track?.name)) return null;
  return {
    source: "Spotify", sourceUrl: `https://open.spotify.com/album/${id}`,
    kind: album.album_type, releaseDate: album.release_date, label: album.label,
    coverUrl: album.images?.[0]?.url, barcode: album.external_ids?.upc ?? album.external_ids?.ean,
    copyrights: album.copyrights?.map(({ text }) => text) ?? [], genres: album.genres ?? [],
    tracks: items.map((track) => ({
      title: track.name, spotifyUrl: track.external_urls?.spotify, discNumber: track.disc_number,
      trackNumber: track.track_number, durationMs: track.duration_ms,
      artists: track.artists.map((artist) => artist.name), explicit: track.explicit,
    })),
  };
}

function key(value: string) {
  return value.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

function mergeSpotify(open: MusicAlbumCatalog, spotify: MusicAlbumCatalog | null): MusicAlbumCatalog {
  if (!spotify) return open;
  const spotifyByPosition = new Map(spotify.tracks.map((track) => [`${track.discNumber}:${track.trackNumber}`, track]));
  const tracks = open.tracks.map((track) => {
    const candidate = spotifyByPosition.get(`${track.discNumber}:${track.trackNumber}`);
    const title = key(track.title);
    if (!candidate || !title || title !== key(candidate.title)) return track;
    if (track.durationMs && candidate.durationMs && Math.abs(track.durationMs - candidate.durationMs) > 3000) return track;
    if (!open.exactEdition) {
      const artists = new Set(track.artists.map(key));
      if (!candidate.artists.some((artist) => artists.has(key(artist)))) return track;
    }
    return { ...track, spotifyUrl: candidate.spotifyUrl ?? track.spotifyUrl, explicit: candidate.explicit ?? track.explicit };
  });
  return {
    ...open,
    releaseDate: open.releaseDate ?? (open.exactEdition ? spotify.releaseDate : undefined),
    label: open.label ?? (open.exactEdition ? spotify.label : undefined),
    copyrights: open.exactEdition && spotify.copyrights.length ? spotify.copyrights : open.copyrights,
    coverUrl: open.coverUrl ?? spotify.coverUrl,
    tracks,
  };
}

export function getMusicAlbumCatalog(id: string, album: StoredMusicAlbum): Promise<MusicAlbumCatalog | null> {
  if (!/^[a-zA-Z0-9]{22}$/.test(id)) return Promise.resolve(null);
  const now = Date.now();
  const existing = cache.get(id);
  const open = album.openCatalog;
  const revision = open ? JSON.stringify(open) : "";
  if (existing && existing.expires > now && existing.revision === revision) return existing.request;
  if (cache.size >= 128 && !existing) cache.delete(cache.keys().next().value!);

  const request = Promise.all([
    spotifyCatalog(id).catch((): null => null),
    album.openCatalog ?? loadMusicBrainzAlbum(album.spotifyUrl, {
      artist: album.artist, title: album.albumTitle ?? "", releaseGroup: album.reference?.releaseGroup,
    }).catch((): null => null),
  ]).then(([spotify, open]) => open ? mergeSpotify(open, spotify) : spotify);
  const entry = { expires: now + 30_000, request, revision };
  cache.set(id, entry);
  void request.then((value) => { entry.expires = Date.now() + (value ? 10 * 60_000 : 30_000); });
  return request;
}
