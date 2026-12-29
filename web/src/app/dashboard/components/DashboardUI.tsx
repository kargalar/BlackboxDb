import { useTranslations as useUiTranslations } from 'next-intl';
import Link from 'next/link';
import type { Route } from 'next';
import { ArrowRight } from 'lucide-react';

const TIME_RANGE_LABELS: Record<string, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
  all: 'All Time',
};

const TIME_RANGE_ORDER = ['daily', 'weekly', 'monthly', 'yearly', 'all'];

/** Section header with Flicx H2 scale, tactile time filter, and "See All" pill */
export function SectionHeader({
  title,
  href,
  emoji,
  timeRange,
  onTimeRangeChange,
}: {
  title: string;
  href: string;
  emoji?: string;
  timeRange?: string;
  onTimeRangeChange?: (newRange: string) => void;
}) {
  const translateUi = useUiTranslations('Ui');
  const cycleTimeRange = () => {
    if (!timeRange || !onTimeRangeChange) return;
    const idx = TIME_RANGE_ORDER.indexOf(timeRange);
    const next = TIME_RANGE_ORDER[(idx + 1) % TIME_RANGE_ORDER.length];
    onTimeRangeChange(next);
  };

  return (
    <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
      <h2 className="bb-h2 flex items-center gap-2.5">
        {emoji && <span aria-hidden="true">{emoji}</span>}
        <span>{title}</span>
      </h2>
      <div className="flex items-center gap-2">
        {timeRange && onTimeRangeChange && (
          <button
            type="button"
            onClick={cycleTimeRange}
            className="bb-btn bb-btn--sm bb-btn--secondary"
          >
            {TIME_RANGE_LABELS[timeRange] || timeRange}
          </button>
        )}
        <Link href={href as Route} className="bb-btn bb-btn--sm bb-btn--ghost">
          <span>{translateUi('see_all_8196e42')}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

/** Skeleton loading grid matching the responsive poster column system */
export function SkeletonGrid() {
  return (
    <div className="bb-grid-poster">
      {[...Array(8)].map((_, i) => (
        <div key={i} className="space-y-2.5">
          <div className="aspect-[2/3] skeleton rounded-[var(--r)]" />
          <div className="h-4 skeleton w-3/4" />
          <div className="h-3 skeleton w-1/2" />
        </div>
      ))}
    </div>
  );
}

/** Empty state message for sections with no content */
export function EmptyState({ message }: { message: string }) {
  return (
    <div className="bb-surface p-8 text-center">
      <p className="text-[var(--fg-3)] text-[14.3px]">{message}</p>
    </div>
  );
}
