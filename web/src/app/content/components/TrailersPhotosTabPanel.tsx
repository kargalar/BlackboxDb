'use client';

import React, { useRef, useState, useMemo } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { UnifiedContent } from '@/types/unified-content';
import ContentScreenshots from './ContentScreenshots';
import { ContentSoundtrack } from './ContentSoundtrack';

interface TrailersPhotosTabPanelProps {
  content: UnifiedContent;
  isWatched: boolean;
  seasons?: Array<{
    seasonNumber: number;
    name: string;
    episodes?: Array<{ episodeNumber: number; name: string }>;
  }>;
}

interface NormalizedVideo {
  key: string;
  title: string;
}

function extractYouTubeKey(url?: string | null): string | null {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

export const TrailersPhotosTabPanel: React.FC<TrailersPhotosTabPanelProps> = ({
  content,
  isWatched,
  seasons,
}) => {
  const t = useTranslations('ContentAbout');
  const trailersRef = useRef<HTMLDivElement>(null);
  const bannersRef = useRef<HTMLDivElement>(null);
  const postersRef = useRef<HTMLDivElement>(null);

  const [activeVideo, setActiveVideo] = useState<NormalizedVideo | null>(null);
  const [lightbox, setLightbox] = useState<{
    images: string[];
    index: number;
  } | null>(null);

  const videos = useMemo<NormalizedVideo[]>(() => {
    const list: NormalizedVideo[] = [];
    const seen = new Set<string>();
    const add = (key: string | null | undefined, title: string) => {
      if (!key || seen.has(key)) return;
      seen.add(key);
      list.push({ key, title });
    };

    for (const v of content.videos ?? []) {
      if (v.key && (!v.site || v.site === 'YouTube')) {
        add(v.key, v.name || v.type || t('trailer'));
      }
    }

    add(extractYouTubeKey(content.trailerUrl), t('trailer'));
    add(extractYouTubeKey(content.reviewVideoUrl), t('reviewVideo'));
    add(extractYouTubeKey(content.gameplayVideoUrl), t('gameplayVideo'));

    return list;
  }, [content.videos, content.trailerUrl, content.reviewVideoUrl, content.gameplayVideoUrl, t]);

  const { banners, posters } = useMemo(() => {
    const bannerSet = new Set<string>();
    const posterSet = new Set<string>();

    if (content.backdropUrl) bannerSet.add(content.backdropUrl);
    if (content.posterUrl) posterSet.add(content.posterUrl);

    for (const img of content.images ?? []) {
      if (!img.filePath) continue;
      if (img.type === 'backdrop') bannerSet.add(img.filePath);
      if (img.type === 'poster') posterSet.add(img.filePath);
    }

    return {
      banners: Array.from(bannerSet),
      posters: Array.from(posterSet),
    };
  }, [content.images, content.backdropUrl, content.posterUrl]);

  const screenshots = content.screenshots ?? [];
  const soundtrackUrl = content.spotifyPlaylistUrl;

  const scrollRow = (ref: React.RefObject<HTMLDivElement | null>, dir: 'left' | 'right') => {
    if (!ref.current) return;
    const distance = Math.max(320, ref.current.clientWidth * 0.75);
    ref.current.scrollBy({
      left: dir === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const hasAnything =
    videos.length > 0 ||
    banners.length > 0 ||
    posters.length > 0 ||
    screenshots.length > 0 ||
    Boolean(soundtrackUrl);

  if (!hasAnything) {
    return <p className="text-sm text-zinc-400">{t('noMedia')}</p>;
  }

  return (
    <div className="space-y-7">
      {/* Trailers Row */}
      {videos.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-zinc-400">{t('trailers')}</h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollRow(trailersRef, 'left')}
                aria-label="Scroll trailers left"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollRow(trailersRef, 'right')}
                aria-label="Scroll trailers right"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={trailersRef}
            className="flex gap-3.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {videos.map((video) => (
              <button
                key={video.key}
                type="button"
                onClick={() => setActiveVideo(video)}
                className="w-[220px] shrink-0 text-left group cursor-pointer"
              >
                <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black/60 border border-white/[0.08] mb-2">
                  <img
                    src={`https://img.youtube.com/vi/${video.key}/hqdefault.jpg`}
                    alt={video.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/25 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-black/70 backdrop-blur-sm border border-white/20 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                      <Play className="w-4 h-4 fill-white ml-0.5" />
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-200 group-hover:text-white">
                  <Play className="w-2.5 h-2.5 fill-zinc-400 text-zinc-400 shrink-0" />
                  <span className="truncate">{video.title}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Banners (Backdrops) Row */}
      {banners.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-zinc-400">{t('banners')}</h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollRow(bannersRef, 'left')}
                aria-label="Scroll banners left"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollRow(bannersRef, 'right')}
                aria-label="Scroll banners right"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={bannersRef}
            className="flex gap-3.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {banners.map((url, idx) => (
              <button
                key={url}
                type="button"
                onClick={() => setLightbox({ images: banners, index: idx })}
                className="relative w-[240px] h-[135px] shrink-0 rounded-xl overflow-hidden bg-white/[0.05] border border-white/[0.08] group cursor-pointer"
              >
                <Image
                  src={url}
                  alt={`${content.title} banner ${idx + 1}`}
                  fill
                  sizes="240px"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                  unoptimized
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Posters Row */}
      {posters.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-zinc-400">{t('posters')}</h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollRow(postersRef, 'left')}
                aria-label="Scroll posters left"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollRow(postersRef, 'right')}
                aria-label="Scroll posters right"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={postersRef}
            className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {posters.map((url, idx) => (
              <button
                key={url}
                type="button"
                onClick={() => setLightbox({ images: posters, index: idx })}
                className="relative w-[108px] h-[162px] shrink-0 rounded-xl overflow-hidden bg-white/[0.05] border border-white/[0.08] group cursor-pointer"
              >
                <Image
                  src={url}
                  alt={`${content.title} poster ${idx + 1}`}
                  fill
                  sizes="108px"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                  unoptimized
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* User Screenshots (if any) */}
      {screenshots.length > 0 && (
        <div className="pt-2">
          <ContentScreenshots
            screenshots={screenshots as any}
            seasons={seasons}
            isWatched={isWatched}
            mediaType="screenshot"
          />
        </div>
      )}

      {/* Soundtrack (if any) */}
      {soundtrackUrl && (
        <div className="pt-2">
          <ContentSoundtrack spotifyPlaylistUrl={soundtrackUrl} />
        </div>
      )}

      {/* Video Player Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="relative w-full max-w-4xl rounded-2xl overflow-hidden bg-[#111] border border-white/10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <span className="text-sm font-semibold text-white truncate pr-4">
                {activeVideo.title}
              </span>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label="Close video"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${activeVideo.key}?autoplay=1&rel=0`}
                className="absolute inset-0 w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Close image"
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>

          {lightbox.images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightbox((prev) =>
                  prev
                    ? {
                        ...prev,
                        index: (prev.index - 1 + prev.images.length) % prev.images.length,
                      }
                    : null
                );
              }}
              aria-label="Previous image"
              className="absolute left-4 p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}

          <img
            src={lightbox.images[lightbox.index]}
            alt={content.title}
            className="max-h-[88vh] max-w-[90vw] rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />

          {lightbox.images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightbox((prev) =>
                  prev
                    ? {
                        ...prev,
                        index: (prev.index + 1) % prev.images.length,
                      }
                    : null
                );
              }}
              aria-label="Next image"
              className="absolute right-4 p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default TrailersPhotosTabPanel;
