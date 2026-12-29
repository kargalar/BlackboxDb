'use client';

import { useTranslations as useUiTranslations } from 'next-intl';

import Link from 'next/link';
import { useHorizontalDragScroll } from '@/hooks/useHorizontalDragScroll';
import InteractivePoster from '@/components/organisms/InteractivePoster';
import { SectionHeader, SkeletonGrid, EmptyState } from './DashboardUI';
import type { ContentSectionProps } from '../types';
import { DEFAULT_ITEM_STATE } from '../types';

/**
 * Reusable content grid section for the dashboard.
 * Renders a header, a grid of InteractivePoster cards,
 * and handles loading / empty states.
 */
export default function ContentSection({
  title,
  emoji,
  href,
  items,
  contentType,
  itemStates,
  onWatchToggle,
  onFavoriteToggle,
  onWatchlistToggle,
  onAddToList,
  isLoading = false,
  emptyMessage,
  hideWhenEmpty = false,
  subtitleFn,
  useNextImage = true,
  maxItems = 20,
  timeRange,
  onTimeRangeChange,
}: ContentSectionProps & {
  timeRange?: string;
  onTimeRangeChange?: (newRange: string) => void;
}) {
  const translateUi = useUiTranslations('Ui');
  const { dragScrollProps } = useHorizontalDragScroll();
  const displayItems = items.slice(0, maxItems);

  // Hide section entirely when there are no items and hideWhenEmpty is set
  if (hideWhenEmpty && !isLoading && displayItems.length === 0) {
    console.log(`🔇 ContentSection: "${title}" hidden — no items`);
    return null;
  }

  console.log(`📦 ContentSection: Rendering "${title}" with ${displayItems.length} items`);

  return (
    <section className="dashboard-content-rail-section">
      <SectionHeader
        title={title}
        href={href}
        emoji={emoji}
        timeRange={timeRange}
        onTimeRangeChange={onTimeRangeChange}
      />

      {isLoading ? (
        <SkeletonGrid />
      ) : displayItems.length > 0 ? (
        <div
          {...dragScrollProps}
          className="flex gap-[var(--gap)] overflow-x-auto pb-2 pr-1 scrollbar-hide cursor-grab active:cursor-grabbing select-none bb-stagger"
        >
          {displayItems.map((item) => {
            const state = itemStates[item.id] || DEFAULT_ITEM_STATE;
            return (
              <div
                key={item.id}
                draggable={false}
                className="w-[148px] min-w-[148px] sm:w-[158px] sm:min-w-[158px] lg:w-[168px] lg:min-w-[168px] flex-none"
              >
                <InteractivePoster
                  content={item}
                  contentType={contentType}
                  subtitleOverride={subtitleFn?.(item.releaseDate)}
                  isConsumed={state.isConsumed}
                  isFavorite={state.isFavorite}
                  isConsumeLater={state.isConsumeLater}
                  isContinuing={state.isContinuing}
                  rating={state.rating}
                  hasReview={state.hasReview}
                  onWatch={() => onWatchToggle(item, contentType)}
                  onToggleFavorite={() => onFavoriteToggle(item, contentType)}
                  onToggleWatchlist={() => onWatchlistToggle(item, contentType)}
                  onAddToList={() => onAddToList(item, contentType)}
                  showActions={true}
                  context="dashboard"
                  useNextImage={useNextImage}
                />
              </div>
            );
          })}

          <Link
            href={href as any}
            draggable={false}
            onClick={() => {
              console.log(`🔗 [DashboardContentSection:${title}] Navigating to all content:`, href);
            }}
            className="w-[148px] min-w-[148px] sm:w-[158px] sm:min-w-[158px] lg:w-[168px] lg:min-w-[168px] flex-none"
          >
            <div className="bb-card-glow flex h-full min-h-[260px] w-full flex-col items-center justify-center gap-3 px-5 py-6 text-center text-[var(--fg-2)] hover:text-[var(--fg)]">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-2)] shadow-[var(--hairline)] text-lg font-bold text-[var(--accent)]">
                +
              </span>
              <span className="text-[14.3px] font-semibold leading-6">{translateUi("show_all_b3f8542")}</span>
            </div>
          </Link>
        </div>
      ) : emptyMessage ? (
        <EmptyState message={emptyMessage} />
      ) : null}
    </section>
  );
}
