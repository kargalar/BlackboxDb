/**
 * Component: EventCard
 *
 * Shared card component for live-event content types (`concert` and `theater`).
 */

import type { Route } from 'next';
import ContentCard from '@/components/atoms/ContentCard';
import type { PosterRatingData } from '@/lib/poster-rating';
import ContentActionButtons from '@/components/atoms/shared/ContentActionButtons';
import ContentBadgesContainer from '@/components/atoms/shared/ContentBadges';
import { useContentActions } from '@/hooks/useContentActions';

export type EventContent = PosterRatingData & {
  id: string | number;
  title?: string;
  name?: string;
  posterUrl?: string | null;
  releaseDate?: string | null;
  release_date?: string | null;
  venueName?: string | null;
  venueCity?: string | null;
};

interface EventCardProps {
  event: EventContent;
  contentType: 'concert' | 'theater';
  size?: 'small' | 'medium' | 'large';
  className?: string;
  showActions?: boolean;
  isConsumed?: boolean;
  isFavorite?: boolean;
  isConsumeLater?: boolean;
  watchLater?: boolean;
  isWatchLater?: boolean;
  isContinuing?: boolean;
  isAbandoned?: boolean;
  viewerIsConsumed?: boolean;
  viewerIsFavorite?: boolean;
  viewerIsConsumeLater?: boolean;
  viewerIsContinuing?: boolean;
  viewerIsAbandoned?: boolean;
  userConsumeCount?: number;
  onWatch?: (id: string | number) => void;
  onToggleFavorite?: (id: string | number) => void;
  onToggleWatchlist?: (id: string | number) => void;
  onToggleContinuing?: (id: string | number) => void;
  onAddToList?: (id: string | number) => void;
  showRating?: boolean;
  rating?: number;
  reviewCount?: number;
  subtitleOverride?: string | null;
  hasReview?: boolean;
  useNextImage?: boolean;
}

export default function EventCard({
  event,
  contentType,
  size = 'medium',
  className = '',
  showActions = true,
  isConsumed = false,
  isFavorite = false,
  isConsumeLater = false,
  watchLater,
  isWatchLater,
  isContinuing = false,
  isAbandoned = false,
  viewerIsConsumed,
  viewerIsFavorite,
  viewerIsConsumeLater,
  viewerIsContinuing,
  viewerIsAbandoned,
  userConsumeCount,
  onWatch,
  onToggleFavorite,
  onToggleWatchlist,
  onToggleContinuing,
  onAddToList,
  showRating = false,
  rating,
  reviewCount,
  subtitleOverride = null,
  hasReview = false,
  useNextImage = false,
}: EventCardProps) {
  const activeConsumeLater = Boolean(
    viewerIsConsumeLater || isConsumeLater || watchLater || isWatchLater
  );
  const eventTitle = event.title || event.name || '';
  const rawDate = event.releaseDate || event.release_date;
  const parsedYear = rawDate ? new Date(rawDate).getFullYear() : NaN;
  const year = Number.isFinite(parsedYear) ? String(parsedYear) : undefined;
  const location = event.venueCity || event.venueName || undefined;
  const defaultSubtitle = [year, location].filter(Boolean).join(' · ') || undefined;

  const eventId = typeof event.id === 'string' ? event.id : String(event.id);
  const href = `/content/${contentType}/${eventId}` as Route;

  const { handleWatch, handleToggleFavorite, handleToggleWatchlist, handleToggleContinuing } =
    useContentActions({
      contentId: event.id,
      contentType,
      onWatch,
      onToggleFavorite,
      onToggleWatchlist,
      onToggleContinuing,
    });

  const handleAddToList = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onAddToList) onAddToList(event.id);
  };

  const overlay = showActions ? (
    <ContentActionButtons
      size={size}
      actionType={contentType === 'concert' ? 'attend' : 'watch'}
      contentType={contentType}
      isConsumed={viewerIsConsumed ?? isConsumed}
      isFavorite={viewerIsFavorite ?? isFavorite}
      isConsumeLater={activeConsumeLater}
      isContinuing={viewerIsContinuing ?? isContinuing}
      isAbandoned={viewerIsAbandoned ?? isAbandoned}
      onWatch={handleWatch}
      onToggleFavorite={handleToggleFavorite}
      onToggleWatchlist={handleToggleWatchlist}
      onToggleContinuing={handleToggleContinuing}
      onAddToList={onAddToList ? handleAddToList : undefined}
    />
  ) : null;

  const badges = (
    <ContentBadgesContainer
      showRating={showRating}
      rating={rating}
      reviewCount={reviewCount}
      size={size}
      isConsumed={isConsumed}
      isFavorite={isFavorite}
      isConsumeLater={activeConsumeLater}
      isContinuing={isContinuing}
      isAbandoned={isAbandoned}
      hasReview={hasReview}
      userConsumeCount={userConsumeCount}
    />
  );

  return (
    <ContentCard
      href={href}
      title={eventTitle}
      subtitle={subtitleOverride ?? defaultSubtitle}
      posterSrc={event.posterUrl || null}
      size={size}
      className={className}
      overlay={overlay}
      rightTop={badges}
      communityRating={event}
      useNextImage={useNextImage}
    />
  );
}
