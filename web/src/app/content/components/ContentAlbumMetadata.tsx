'use client';

import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { albumTracks, spotifyResourceId, trackPosition, type MusicAlbum } from '@/lib/musicAlbum';
import { ContentReleaseTab } from './ContentReleaseTab';
import { MusicCreditList } from './MusicCreditList';

function AlbumFacts({ facts }: { facts: [string, string | number | null | undefined][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3">
      {facts
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-white/60">{label}</dt>
            <dd className="mt-1 text-sm text-white">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

export function ContentAlbumDetails({
  album,
  contentId,
  title,
  rank,
  hasDescription,
}: {
  album: MusicAlbum;
  contentId: string;
  title: string;
  rank?: number | null;
  hasDescription: boolean;
}) {
  const t = useTranslations('Music');
  const locale = useLocale();
  const details = album.catalog;
  const tracks = albumTracks(album);
  const id = spotifyResourceId(album.spotifyUrl, 'album');
  const [spotifyEnabled, setSpotifyEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<'saved' | 'saveFailed' | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/spotify/library/', { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => setSpotifyEnabled(data.enabled === true))
      .catch(() => {});
    const url = new URL(window.location.href);
    const result = url.searchParams.get('spotify');
    if (result === 'saved' || result === 'failed') {
      queueMicrotask(() => {
        if (!controller.signal.aborted) {
          setStatus(result === 'saved' ? 'saved' : 'saveFailed');
          url.searchParams.delete('spotify');
          window.history.replaceState(null, '', url);
        }
      });
    }
    return () => controller.abort();
  }, []);

  async function saveAlbum() {
    setSaving(true);
    setStatus(null);
    try {
      const response = await fetch('/api/spotify/library/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'album', id, contentId }),
      });
      if (!response.ok) throw new Error('Spotify save failed');
      const result = await response.json();
      if (result.status === 'authorize') {
        window.location.assign(result.url);
        return;
      }
      if (result.status !== 'saved') throw new Error('Spotify save failed');
      setStatus('saved');
    } catch {
      setStatus('saveFailed');
    } finally {
      setSaving(false);
    }
  }

  const sources: [string, string | null | undefined][] = [
    [details?.source ?? '', details?.sourceUrl],
    [
      'Deezer',
      details?.additionalSources?.find((url) => url.startsWith('https://www.deezer.com/')),
    ],
    [
      'ListenBrainz',
      details?.additionalSources?.find((url) =>
        url.startsWith('https://labs.api.listenbrainz.org/')
      ),
    ],
    ['Wikidata', album.reference?.sourceUrl],
    ['Wikipedia', album.reference?.article],
    [
      'MusicBrainz',
      album.reference?.releaseGroup && details?.source !== 'MusicBrainz'
        ? `https://musicbrainz.org/release-group/${album.reference.releaseGroup}`
        : null,
    ],
    [
      'Apple Music',
      album.artworkSourceUrl ??
        details?.additionalSources?.find((url) => url.startsWith('https://music.apple.com/')),
    ],
  ];

  return (
    <div className="space-y-4">
      {!hasDescription && (
        <p className="text-sm leading-relaxed text-white/75">
          {t('catalog.overviewIdentity', { title, artist: album.artist })}{' '}
          {!!details?.genres.length &&
            t('catalog.overviewGenres', {
              genres: new Intl.ListFormat(locale).format(details.genres.slice(0, 3)),
            })}
        </p>
      )}
      <AlbumFacts
        facts={[
          [t('catalog.genre'), details?.genres.join(', ')],
          [t('catalog.trackCount'), tracks.length],
        ]}
      />
      {album.chart && (
        <p className="text-sm text-white/70">
          <a
            href={album.chart.source}
            target="_blank"
            rel="noopener noreferrer"
            className="text-white underline"
          >
            ChartMasters
          </a>
          {' · '}
          {rank ? `#${rank} · ` : ''}
          {t('catalog.streams', { count: Number(album.chart.streams) })}
          {' · '}
          {album.chart.asOf}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 text-xs text-white/65">
        {Array.from(
          new Map(sources.filter(([, url]) => url).map(([name, url]) => [url, name])),
          ([url, name]) => (
            <a
              key={url}
              href={url ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4"
            >
              {name}
            </a>
          )
        )}
      </div>
      {id && (
        <>
          <div className="flex flex-wrap gap-2 text-sm">
            <a
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-white hover:bg-white/10"
              href={`https://open.spotify.com/album/${id}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('openSpotify')} <ExternalLink size={14} aria-hidden="true" />
            </a>
            {spotifyEnabled && (
              <button
                type="button"
                className="rounded-lg border border-white/15 px-3 py-2 text-white hover:bg-white/10"
                onClick={() => void saveAlbum()}
                disabled={saving || status === 'saved'}
              >
                {t(status === 'saved' ? 'saved' : saving ? 'saving' : 'save')}
              </button>
            )}
          </div>
          <p role="status" className="text-sm text-white/65">
            {status ? t(status) : !spotifyEnabled ? t('spotifySaveHint') : null}
          </p>
        </>
      )}
      {tracks.length > 0 && (
        <details className="border-t border-white/10 pt-3">
          <summary className="cursor-pointer text-sm font-medium text-white">
            {t('feedback.lyricsTitle')}
          </summary>
          <ul className="mt-2 grid gap-2 text-sm text-white/75 sm:grid-cols-2">
            {tracks.map((track) => {
              const search = new URLSearchParams({
                q: `site:musixmatch.com/lyrics ${track.artists[0] ?? album.artist} ${track.title}`,
              });
              return (
                <li key={trackPosition(track)}>
                  <a
                    href={track.lyricsUrl ?? `https://www.google.com/search?${search}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4"
                  >
                    {track.title}
                  </a>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}

export function ContentAlbumReleases({
  album,
  contentId,
}: {
  album: MusicAlbum;
  contentId: string;
}) {
  const t = useTranslations('Music.catalog');
  const locale = useLocale();
  const details = album.catalog;
  const releaseDate = details?.releaseDate ?? album.reference?.releaseYear;
  const country = details?.country;
  const format = details?.kind?.toLowerCase();
  const facts: [string, string | undefined | null][] = [
    [t('releaseDate'), releaseDate],
    [
      t('originalReleaseDate'),
      details?.originalReleaseDate === releaseDate ? null : details?.originalReleaseDate,
    ],
    [t('format'), format && t.has(`formats.${format}`) ? t(`formats.${format}`) : details?.kind],
    [t('edition'), details?.edition],
    [t('media'), details?.formats?.join(', ')],
    [t('catalogNumbers'), details?.catalogNumbers?.join(', ')],
    [t('barcode'), details?.barcode],
    [
      t('country'),
      country && country !== 'XW' && /^[A-Z]{2}$/.test(country)
        ? new Intl.DisplayNames([locale], { type: 'region', fallback: 'code' }).of(country)
        : null,
    ],
  ];
  return (
    <div className="space-y-4">
      <AlbumFacts facts={facts} />
      {details?.exactEdition === false && (
        <p className="text-sm text-white/65">{t('alternateEdition')}</p>
      )}
      <ContentReleaseTab
        contentId={contentId}
        hideEmpty={facts.some(([, value]) => Boolean(value))}
        excludeUnscopedDate={releaseDate ?? undefined}
      />
    </div>
  );
}

export function ContentAlbumProduction({ album }: { album: MusicAlbum }) {
  const t = useTranslations('Music.catalog');
  const catalog = album.catalog;
  return (
    <div className="space-y-4">
      <AlbumFacts facts={[[t('label'), catalog?.label]]} />
      {!!catalog?.credits?.length && <MusicCreditList credits={catalog.credits} />}
      {catalog?.copyrights.map((line) => (
        <p key={line} className="text-xs text-white/60">
          {line}
        </p>
      ))}
    </div>
  );
}
