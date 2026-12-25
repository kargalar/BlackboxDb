import type { Route } from 'next';
import ContentCard from '@/components/atoms/ContentCard';
import type { PosterRatingData } from '@/lib/poster-rating';
import ContentActionButtons from '@/components/atoms/shared/ContentActionButtons';
import ContentBadgesContainer from '@/components/atoms/shared/ContentBadges';
import { useContentActions } from '@/hooks/useContentActions';

type ReleaseContent = PosterRatingData & {
  id: string | number;
  title?: string;
  name?: string;
  posterUrl?: string | null;
  releaseDate?: string | null;
  release_date?: string | null;
  venueName?: string | null;
  venueCity?: string | null;
  artist?: string | null;
};

interface ReleaseCardProps {
  item: ReleaseContent;
  contentType: 'concert' | 'theater' | 'music';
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

export default function ReleaseCard({
  item,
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
}: ReleaseCardProps) {
  const activeConsumeLater = Boolean(
    viewerIsConsumeLater || isConsumeLater || watchLater || isWatchLater
  );
  const title = item.title || item.name || '';
  const rawDate = item.releaseDate || item.release_date;
  const parsedYear = rawDate ? new Date(rawDate).getFullYear() : NaN;
  const year = Number.isFinite(parsedYear) ? String(parsedYear) : undefined;
  const location = item.venueCity || item.venueName;
  const defaultSubtitle = [year, item.artist || location].filter(Boolean).join(' · ') || undefined;

  const href = `/content/${contentType}/${item.id}` as Route;

  const { handleWatch, handleToggleFavorite, handleToggleWatchlist, handleToggleContinuing } =
    useContentActions({
      contentId: item.id,
      contentType,
      onWatch,
      onToggleFavorite,
      onToggleWatchlist,
      onToggleContinuing,
    });

  const handleAddToList = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onAddToList) onAddToList(item.id);
  };

  const overlay = showActions ? (
    <ContentActionButtons
      size={size}
      actionType={contentType === 'music' ? 'listen' : contentType === 'concert' ? 'attend' : 'watch'}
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
      title={title}
      subtitle={subtitleOverride ?? defaultSubtitle}
      posterSrc={item.posterUrl || null}
      size={size}
      className={className}
      overlay={overlay}
      rightTop={badges}
      communityRating={item}
      aspectClassName={contentType === 'music' ? 'aspect-square' : undefined}
      useNextImage={useNextImage || (contentType === 'music' && item.posterUrl?.startsWith('https://i.scdn.co/image/') === true)}
    />
  );
}
