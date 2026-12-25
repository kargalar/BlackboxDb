export interface MusicAlbumTrack {
  title: string;
  spotifyUrl: string;
}

export interface MusicAlbumChart {
  source: string;
  asOf: string;
  streams: string;
}

export interface MusicAlbumReference {
  sourceUrl: string;
  releaseYear?: string | null;
  article?: string | null;
  releaseGroup?: string | null;
}

export interface MusicAlbumCredit {
  name: string;
  role: string;
  attributes: string[];
  url?: string | null;
  scope?: string | null;
}

export interface MusicAlbumCatalogTrack {
  title: string;
  spotifyUrl?: string | null;
  discNumber: number;
  trackNumber: number;
  durationMs?: number | null;
  artists: string[];
  explicit?: boolean | null;
  credits?: MusicAlbumCredit[] | null;
  isrcs?: string[] | null;
  recordingUrl?: string | null;
  lyricsUrl?: string | null;
  deezerUrl?: string | null;
  appleMusicUrl?: string | null;
}

export interface MusicAlbumCatalog {
  source: string;
  sourceUrl: string;
  kind?: string | null;
  releaseDate?: string | null;
  label?: string | null;
  coverUrl?: string | null;
  barcode?: string | null;
  country?: string | null;
  copyrights: string[];
  genres: string[];
  tracks: MusicAlbumCatalogTrack[];
  credits?: MusicAlbumCredit[] | null;
  formats?: string[] | null;
  catalogNumbers?: string[] | null;
  edition?: string | null;
  exactEdition?: boolean | null;
  additionalSources?: string[] | null;
  originalReleaseDate?: string | null;
}

export interface MusicAlbum {
  artist: string;
  spotifyUrl: string;
  tracks: MusicAlbumTrack[];
  chart?: MusicAlbumChart | null;
  reference?: MusicAlbumReference | null;
  catalog?: MusicAlbumCatalog | null;
  artworkSourceUrl?: string | null;
}

export function albumTracks(album: MusicAlbum): MusicAlbumCatalogTrack[] {
  return album.catalog?.tracks.length
    ? album.catalog.tracks
    : album.tracks.map((track, index) => ({
        ...track,
        trackNumber: index + 1,
        discNumber: 1,
        artists: [],
      }));
}

export function albumRuntime(album: MusicAlbum): number | null {
  const tracks = albumTracks(album);
  if (!tracks.length || !tracks.every((track) => track.durationMs && track.durationMs > 0)) {
    return null;
  }
  return Math.max(
    1,
    Math.round(tracks.reduce((sum, track) => sum + (track.durationMs ?? 0), 0) / 60_000)
  );
}

export function trackPosition(track: Pick<MusicAlbumCatalogTrack, 'discNumber' | 'trackNumber'>) {
  return `${track.discNumber}:${track.trackNumber}`;
}

export function musicAlbumFormData(value: unknown): MusicAlbum {
  const album = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const text = (input: unknown) => (typeof input === 'string' ? input : '');

  return {
    artist: text(album.artist),
    spotifyUrl: text(album.spotifyUrl),
    ...(album.chart && typeof album.chart === 'object'
      ? { chart: album.chart as MusicAlbumChart }
      : {}),
    tracks: Array.isArray(album.tracks)
      ? album.tracks.map((track) => ({
          title: text(track?.title),
          spotifyUrl: text(track?.spotifyUrl),
        }))
      : [],
  };
}

export function spotifyResourceId(value: string, type: 'album' | 'track'): string | undefined {
  const match = value
    .trim()
    .match(
      /^(?:https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(album|track)\/([a-z\d]{22})\/?(?:[?#][^\s]*)?|spotify:(album|track):([a-z\d]{22}))$/i
    );
  return (match?.[1] ?? match?.[3])?.toLowerCase() === type
    ? (match?.[2] ?? match?.[4])
    : undefined;
}
