import * as React from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import { cn } from '@/lib/utils';
import PosterCard from './PosterCard';
import { getPosterRating, type PosterRatingData } from '@/lib/poster-rating';
import { formatRating } from '@/lib/formatRating';
import PosterZoomPreview from '@/components/molecules/PosterZoomPreview';
import { useUserPreferences } from '@/hooks/useUserPreferences';

type Size = 'small' | 'medium' | 'large';

const sizeMap: Record<Size, { container: string; title: string; subtitle: string }> = {
  small: { container: 'w-full', title: 'text-xs', subtitle: 'text-[10px]' },
  medium: { container: 'w-full', title: 'text-sm', subtitle: 'text-xs' },
  large: { container: 'w-full', title: 'text-base', subtitle: 'text-sm' },
};

export type ContentCardProps = {
  href: Route;
  title: string;
  subtitle?: string | null;
  posterSrc?: string | null;
  size?: Size;
  className?: string;
  overlay?: React.ReactNode; // actions overlay shown on hover
  communityRating?: PosterRatingData;
  rightTop?: React.ReactNode; // badges at top-right
  useNextImage?: boolean; // pass to PosterCard
  aspectClassName?: string; // e.g. 'aspect-square' or 'aspect-[2/3]'
  containPoster?: boolean;
};

/**
 * Molecule: ContentCard
 * Modern glassmorphism card with hover effects
 */
export function ContentCard({
  href,
  title,
  subtitle,
  posterSrc,
  size = 'medium',
  className,
  overlay,
  rightTop,
  communityRating,
  useNextImage = true,
  aspectClassName,
  containPoster = false,
}: ContentCardProps) {
  const sz = sizeMap[size];
  const [failedPosterSrc, setFailedPosterSrc] = React.useState<string>();
  const { posterZoomEnabled, posterIconsBelow, posterIconsPosition, posterRatingEnabled } =
    useUserPreferences();
  const iconsPosition = posterIconsPosition ?? (posterIconsBelow ? 'below' : 'above');
  const isPosterIconsOff = iconsPosition === 'off';
  const posterRating =
    !isPosterIconsOff && posterRatingEnabled && communityRating
      ? getPosterRating(communityRating)
      : null;

  return (
    <PosterZoomPreview
      src={posterSrc === failedPosterSrc ? null : posterSrc}
      alt={title}
      enabled={posterZoomEnabled}
      containImage={containPoster}
    >
      <Link
        href={href}
        className={cn('content-card group relative cursor-pointer block', className)}
      >
        {/* Poster Container (Flicx Superellipse + Under-Glow + 1.1s Zoom) */}
        <div className="content-card-poster-shell">
          <PosterCard
            src={posterSrc ?? undefined}
            alt={title}
            aspectClassName={aspectClassName}
            imageClassName={cn(containPoster ? 'object-contain' : 'poster-img')}
            hoverZoom={!containPoster}
            className="bg-[var(--surface)]"
            useNextImage={useNextImage}
            onImageError={setFailedPosterSrc}
            fallback={
              <div className="h-full w-full grid place-items-center px-3 bg-[var(--surface)]">
                <div
                  className={cn(
                    'text-[var(--fg-2)] text-center font-semibold line-clamp-3',
                    sz.title
                  )}
                >
                  {title}
                </div>
              </div>
            }
          />

          {posterRating && (
            <div
              className="tabular pointer-events-none absolute right-2 top-2 z-10 flex items-center gap-1 rounded-[var(--r-sm)] bg-[rgba(10,11,13,0.84)] backdrop-blur-md px-2 py-1 text-xs font-semibold text-[var(--fg)] shadow-[var(--hairline)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              aria-label={`${posterRating.source}: ${formatRating(posterRating.value)}/10`}
            >
              <span className="text-[10px] text-[var(--fg-3)]">{posterRating.source}</span>
              <span className="text-[var(--accent)]">{formatRating(posterRating.value)}</span>
            </div>
          )}

          {/* Badges ON poster (when iconsPosition is 'above') */}
          {iconsPosition === 'above' && rightTop && (
            <div className="content-card-rating">{rightTop}</div>
          )}

          {/* Action Buttons Overlay (visible on hover) */}
          {overlay && <div className="content-card-actions">{overlay}</div>}

          {/* Bottom Scrim Overlay with Title */}
          <div className="content-card-overlay">
            <div className={cn('content-card-title font-semibold line-clamp-2', sz.title)}>
              {title}
            </div>
            {subtitle && (
              <div className={cn('tabular text-[var(--fg-2)] mt-1', sz.subtitle)}>{subtitle}</div>
            )}
          </div>
        </div>

        {/* Status Badges - Below poster (when iconsPosition is 'below') */}
        {iconsPosition === 'below' && rightTop && (
          <div className="content-card-badges">{rightTop}</div>
        )}
      </Link>
    </PosterZoomPreview>
  );
}

export default ContentCard;
