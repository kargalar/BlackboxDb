import type { MusicAlbumCatalog, MusicAlbumCatalogTrack, MusicAlbumCredit } from "../types/MusicAlbum";

const endpoint = "https://musicbrainz.org/ws/2";
const userAgent = "BlackBoxDb/1.0 (https://github.com/kargalar/BlackboxDb)";
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
let nextRequest = 0;

interface Entity { id?: string; name: string }
interface Relation {
  type: string;
  attributes?: string[];
  "target-credit"?: string;
  artist?: Entity;
  place?: Entity;
  label?: Entity;
  work?: { iswcs?: string[]; relations?: Relation[] };
  url?: { resource?: string };
}
interface ArtistCredit { name: string; joinphrase?: string }
interface Track {
  title: string; position: number; length?: number;
  "artist-credit"?: ArtistCredit[];
  recording?: { id: string; length?: number; relations?: Relation[]; isrcs?: string[] };
}
interface Release {
  id: string; title: string; date?: string; barcode?: string; country?: string;
  status?: string; disambiguation?: string; score?: number;
  "artist-credit"?: ArtistCredit[];
  "release-group"?: { id?: string; "primary-type"?: string; "secondary-types"?: string[]; genres?: Entity[]; relations?: Relation[] };
  "label-info"?: Array<{ label?: Entity; "catalog-number"?: string }>;
  media?: Array<{ position: number; format?: string; "track-count"?: number; tracks?: Track[] }>;
  relations?: Relation[];
}

export interface AlbumMatch { artist: string; title: string; releaseGroup?: string }

function textKey(value: string) {
  return value.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, "");
}

async function read<T>(path: string): Promise<T | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const wait = Math.max(0, nextRequest - Date.now());
    nextRequest = Date.now() + wait + 1100;
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    try {
      const response = await fetch(`${endpoint}${path}`, {
        headers: { "User-Agent": userAgent }, signal: AbortSignal.timeout(12_000),
      });
      if (response.ok) return await response.json() as T;
      if (response.status !== 429 && response.status < 500) return null;
      const seconds = Number(response.headers.get("retry-after")) || 2 * (attempt + 1);
      nextRequest = Math.max(nextRequest, Date.now() + seconds * 1000);
      if (seconds > 30) return null;
    } catch {
      if (attempt === 2) return null;
    }
  }
  return null;
}

function dedupeCredits(credits: MusicAlbumCredit[]) {
  return [...new Map(credits.map((credit) => [
    [credit.role, credit.name, ...credit.attributes].join("\u0001"), credit,
  ])).values()];
}

function creditsFrom(relations: Relation[] = [], scope?: string): MusicAlbumCredit[] {
  const credits: MusicAlbumCredit[] = [];
  for (const relation of relations) {
    const target = relation.artist ?? relation.place ?? relation.label;
    if (target?.name) {
      const type = relation.artist ? "artist" : relation.place ? "place" : "label";
      const url = target.id && uuid.test(target.id) ? `https://musicbrainz.org/${type}/${target.id}` : undefined;
      credits.push({ name: relation["target-credit"] || target.name, role: relation.type, attributes: relation.attributes ?? [], url, scope });
    }
    if (relation.work?.relations) credits.push(...creditsFrom(relation.work.relations, "work"));
  }
  return dedupeCredits(credits);
}

function oneRecordingSpotifyUrl(relations: Relation[] = []) {
  const links = new Set(relations.flatMap(({ url }) => {
    const urlMatch = url?.resource?.match(/^https:\/\/open\.spotify\.com\/track\/([A-Za-z0-9]{22})\/?(?:[?#].*)?$/);
    return urlMatch ? [`https://open.spotify.com/track/${urlMatch[1]}`] : [];
  }));
  return links.size === 1 ? links.values().next().value : undefined;
}

function toTrack(track: Track, discNumber: number): MusicAlbumCatalogTrack {
  const relations = track.recording?.relations ?? [];
  const recordingId = track.recording?.id;
  const lyricsUrl = relations.flatMap(({ work }) => work?.relations ?? [])
    .filter(({ type }) => type === "lyrics")
    .map(({ url }) => url?.resource)
    .find((url) => url && /^https:\/\/(?:www\.)?(?:musixmatch\.com|genius\.com|lyrics\.com|lyricfind\.com)\//i.test(url));
  return {
    title: track.title, discNumber, trackNumber: track.position,
    spotifyUrl: oneRecordingSpotifyUrl(relations), artists: track["artist-credit"]?.map(({ name }) => name) ?? [],
    durationMs: track.length ?? track.recording?.length,
    credits: creditsFrom(relations, "recording"), isrcs: track.recording?.isrcs ?? [],
    recordingUrl: recordingId && uuid.test(recordingId) ? `https://musicbrainz.org/recording/${recordingId}` : undefined,
    lyricsUrl,
  };
}

function uniqueValues<T>(values: Array<T | undefined>) {
  return [...new Set(values.filter((value): value is T => value !== undefined))];
}

function findCredibleEdition(releases: Release[], match: AlbumMatch) {
  const exactTitle = textKey(match.title);
  const exactArtist = textKey(match.artist);
  const candidates = releases.filter((release) => {
    const credits = release["artist-credit"] ?? [];
    const artist = textKey(credits.map(({ name, joinphrase }) => name + (joinphrase ?? "")).join(""));
    const mainArtist = textKey(credits[0]?.name ?? "");
    return textKey(release.title) === exactTitle && (artist === exactArtist || mainArtist === exactArtist)
      && release.status?.toLowerCase() === "official" && release.media?.some((medium) => (medium["track-count"] ?? 0) > 0)
      && (!release["release-group"]?.["primary-type"] || release["release-group"]["primary-type"] === "Album");
  });
  const linkedGroup = candidates.filter((release) => match.releaseGroup && release["release-group"]?.id === match.releaseGroup);
  const scoped = linkedGroup.length ? linkedGroup : candidates;
  if (new Set(scoped.map((release) => release["release-group"]?.id)).size > 1) return undefined;
  const digital = (release: Release) => Number(release.media?.some(({ format }) => format === "Digital Media") ?? false);
  return scoped.sort((a, b) => digital(b) - digital(a) || (a.date || "9999").localeCompare(b.date || "9999"))[0]?.id;
}

export async function loadMusicBrainzAlbum(spotifyUrl: string, match: AlbumMatch): Promise<MusicAlbumCatalog | null> {
  const resource = await read<{ relations?: Array<{ release?: { id: string } }> }>(`/url?${new URLSearchParams({ resource: spotifyUrl, inc: "release-rels", fmt: "json" })}`);
  const linkedIds = uniqueValues(resource?.relations?.map(({ release }) => release?.id) ?? []);
  let releaseId: string | undefined = linkedIds.length === 1 ? linkedIds[0] : undefined;
  const exactEdition = Boolean(releaseId);
  if (!releaseId && match.title.trim() && match.artist.trim()) {
    const escape = (value: string) => value.replace(/[+\-!(){}\[\]^"~*?:\\/|&]/g, "\\$&").slice(0, 180);
    const query = `release:"${escape(match.title)}" AND artist:"${escape(match.artist)}" AND status:official`;
    const search = await read<{ releases?: Release[] }>(`/release?${new URLSearchParams({ query, limit: "35", fmt: "json" })}`);
    releaseId = findCredibleEdition(search?.releases ?? [], match);
  }
  if (!releaseId || !uuid.test(releaseId)) return null;
  return loadMusicBrainzRelease(releaseId, exactEdition);
}

export async function loadMusicBrainzRelease(releaseId: string, exactEdition = false): Promise<MusicAlbumCatalog | null> {
  if (!uuid.test(releaseId)) return null;
  const include = "recordings+artist-credits+labels+release-groups+genres+isrcs+artist-rels+place-rels+label-rels+url-rels+work-rels+recording-level-rels+release-group-level-rels+work-level-rels";
  const album = await read<Release>(`/release/${releaseId}?inc=${include}&fmt=json`);
  if (!album?.media?.length) return null;
  const tracks = album.media.flatMap((disc) => (disc.tracks ?? []).map((track) => toTrack(track, disc.position)));
  if (!tracks.length) return null;
  const group = album["release-group"];
  const labels = uniqueValues(album["label-info"]?.map(({ label }) => label?.name) ?? []);
  return {
    source: "MusicBrainz", sourceUrl: `https://musicbrainz.org/release/${releaseId}`, exactEdition,
    kind: group?.["primary-type"], releaseDate: album.date, country: album.country, barcode: album.barcode,
    label: labels.join(" / ") || undefined, edition: album.disambiguation || undefined,
    formats: uniqueValues(album.media.map(({ format }) => format)),
    catalogNumbers: uniqueValues(album["label-info"]?.map((info) => info["catalog-number"] || undefined) ?? []),
    credits: dedupeCredits([
      ...creditsFrom(album.relations, "release"), ...creditsFrom(group?.relations, "release"),
      ...tracks.flatMap(({ credits }) => credits ?? []),
    ]),
    genres: group?.genres?.map(({ name }) => name) ?? [], copyrights: [], tracks,
  };
}
