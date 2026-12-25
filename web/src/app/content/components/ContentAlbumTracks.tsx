'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { ExternalLink, MessageSquare } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useLoginRequired } from '@/components/atoms/LoginRequiredDialog';
import { useAuth } from '@/contexts/AuthContext';
import {
  albumTracks,
  spotifyResourceId,
  trackPosition,
  type MusicAlbum,
  type MusicAlbumCatalogTrack,
} from '@/lib/musicAlbum';
import {
  MUSIC_TRACK_RATINGS,
  RATE_MUSIC_TRACK,
  musicTrackTarget,
  type MusicTrackTarget,
} from '@/services/graphql/musicTrackFeedback';
import Stars from './Stars';
import { ContentAlbumTrackComments } from './ContentAlbumTrackComments';

function trackPlayer(track: MusicAlbumCatalogTrack) {
  const spotify = spotifyResourceId(track.spotifyUrl ?? '', 'track');
  const deezer = track.deezerUrl?.match(/^https:\/\/www\.deezer\.com\/track\/(\d+)$/)?.[1];
  const apple = track.appleMusicUrl?.match(/^https:\/\/music\.apple\.com\/us\/song\/(\d+)$/)?.[1];
  if (spotify)
    return { src: `https://open.spotify.com/embed/track/${spotify}`, name: 'Spotify', height: 152 };
  if (deezer)
    return {
      src: `https://widget.deezer.com/widget/dark/track/${deezer}`,
      name: 'Deezer',
      height: 152,
    };
  if (apple)
    return {
      src: `https://embed.music.apple.com/us/song/${apple}`,
      name: 'Apple Music',
      height: 175,
    };
  return null;
}

export function ContentAlbumTracks({ album, contentId }: { album: MusicAlbum; contentId: string }) {
  const t = useTranslations('Music');
  const number = new Intl.NumberFormat(useLocale(), { maximumFractionDigits: 1 });
  const { user, loading: authLoading } = useAuth();
  const { showLoginDialog } = useLoginRequired();
  const [pendingRating, setPendingRating] = useState<string | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [commentTrack, setCommentTrack] = useState<MusicTrackTarget | null>(null);
  const tracks = albumTracks(album);
  const { data, error, loading, refetch } = useQuery(MUSIC_TRACK_RATINGS, {
    variables: { albumId: contentId },
    fetchPolicy: 'no-cache',
    skip: authLoading || !tracks.length,
  });
  const [rateTrack] = useMutation(RATE_MUSIC_TRACK);
  const ratings = new Map(data?.musicTrackRatings.map((rating) => [trackPosition(rating), rating]));
  const albumId = spotifyResourceId(album.spotifyUrl, 'album');
  const hasDiscs = tracks.some((track) => track.discNumber > 1);
  const needsAlbumPlayer =
    albumId && (!tracks.length || tracks.some((track) => !trackPlayer(track)));

  async function saveRating(track: MusicAlbumCatalogTrack, rating: number | null) {
    if (!user) {
      showLoginDialog(t('feedback.loginToRate'));
      return;
    }
    setPendingRating(trackPosition(track));
    setSaveError(false);
    try {
      const result = await rateTrack({
        variables: {
          track: musicTrackTarget(contentId, track),
          rating,
        },
      });
      if (!result.data?.rateMusicTrack) throw new Error('Rating was not saved');
      await refetch();
    } catch {
      setSaveError(true);
    } finally {
      setPendingRating(null);
    }
  }

  return (
    <div className="space-y-3">
      {(saveError || error) && (
        <p role="alert" className="text-sm text-red-300">
          {t(saveError ? 'feedback.ratingFailed' : 'feedback.loadFailed')}
        </p>
      )}
      {tracks.length > 0 && (
        <ol className="divide-y divide-white/10">
          {tracks.map((track, index) => {
            const position = trackPosition(track);
            const rating = ratings.get(position);
            const player = trackPlayer(track);
            return (
              <li key={position} className="pb-3">
                {hasDiscs && track.discNumber !== tracks[index - 1]?.discNumber && (
                  <p className="bg-white/5 px-3 py-1.5 text-sm font-medium text-white/65">
                    {t('catalog.disc', { number: track.discNumber })}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2 py-2 sm:gap-3">
                  <span className="w-5 shrink-0 text-right text-xs tabular-nums text-white/50">
                    {track.trackNumber}
                  </span>
                  {!player && (
                    <a
                      href={`https://open.spotify.com/search/${encodeURIComponent(`${track.artists[0] ?? album.artist} ${track.title}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="grid size-8 shrink-0 place-items-center rounded-full border border-white/15 text-white hover:bg-white/10"
                      aria-label={`${track.title} · ${t('catalog.findSpotify')}`}
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  )}
                  <span className="min-w-24 flex-1 break-words text-sm font-medium text-white">
                    {track.title}
                  </span>
                  {rating?.averageRating != null && (
                    <span
                      className="text-xs tabular-nums text-white/70"
                      title={t('feedback.ratingCount', { count: rating.ratingCount })}
                    >
                      ★ {number.format(rating.averageRating)}/10
                    </span>
                  )}
                  <div className="flex w-full items-center gap-2 sm:max-w-sm">
                    <div className="min-w-0 flex-1 rounded-2xl border border-neutral-800 bg-neutral-900/50 px-3 py-2">
                      <Stars
                        size="sm"
                        value={rating?.myRating}
                        ariaLabel={t('feedback.rateTrack', { title: track.title })}
                        allowHalfSteps
                        disabled={authLoading || loading || pendingRating !== null}
                        onChange={(value) => void saveRating(track, value)}
                      />
                    </div>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-label={`${t('feedback.commentsTab')} · ${track.title}`}
                      title={t('feedback.commentsTab')}
                      onClick={() => setCommentTrack(musicTrackTarget(contentId, track))}
                      className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/15 text-white/80 hover:bg-white/10 hover:text-white"
                    >
                      <MessageSquare size={17} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {player && (
                  <iframe
                    title={
                      player.name === 'Spotify'
                        ? t('playerTitle', { title: track.title })
                        : `${track.title} · ${player.name}`
                    }
                    src={player.src}
                    height={player.height}
                    width="100%"
                    loading="lazy"
                    className="block rounded-xl border-0"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  />
                )}
              </li>
            );
          })}
        </ol>
      )}
      {needsAlbumPlayer && (
        <div className="space-y-2 border-t border-white/10 pt-2">
          <h3 className="text-sm font-medium text-white/75">{t('catalog.albumPlayer')}</h3>
          <iframe
            title={t('catalog.albumPlayer')}
            src={`https://open.spotify.com/embed/album/${albumId}`}
            height={380}
            width="100%"
            loading="lazy"
            className="block rounded-xl border-0"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          />
        </div>
      )}
      {commentTrack && (
        <ContentAlbumTrackComments track={commentTrack} onClose={() => setCommentTrack(null)} />
      )}
    </div>
  );
}
