'use client';

import { useTranslations } from 'next-intl';
import type { CatalogContentType } from '@/types/unified-content';

export type ProfileContentTypeFilterValue = 'all' | CatalogContentType;

const FILTER_OPTIONS: Array<{
  value: CatalogContentType;
  tabKey: 'Movies' | 'TV' | 'Games' | 'Books' | 'BoardGames' | 'Music' | 'Concerts' | 'Theater';
}> = [
  { value: 'movie', tabKey: 'Movies' },
  { value: 'tv', tabKey: 'TV' },
  { value: 'game', tabKey: 'Games' },
  { value: 'book', tabKey: 'Books' },
  { value: 'board-game', tabKey: 'BoardGames' },
  { value: 'music', tabKey: 'Music' },
  { value: 'concert', tabKey: 'Concerts' },
  { value: 'theater', tabKey: 'Theater' },
];

interface ProfileContentTypeFilterProps {
  selectedType: ProfileContentTypeFilterValue;
  onChange: (value: ProfileContentTypeFilterValue) => void;
  counts?: Partial<Record<ProfileContentTypeFilterValue, number>>;
}

export default function ProfileContentTypeFilter({
  selectedType,
  onChange,
  counts,
}: ProfileContentTypeFilterProps) {
  const tTabs = useTranslations('ProfileTabs');
  const tHeroTabs = useTranslations('Dashboard.hero.tabs');

  const allCount = counts?.all;

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Content type filter"
    >
      <button
        type="button"
        aria-pressed={selectedType === 'all'}
        onClick={() => onChange('all')}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
          selectedType === 'all'
            ? 'border-violet-400/50 bg-violet-500/20 text-white'
            : 'border-white/10 bg-white/[0.03] text-white/65 hover:border-white/20 hover:bg-white/[0.06] hover:text-white'
        }`}
      >
        <span>{tHeroTabs('all')}</span>
        {typeof allCount === 'number' && (
          <span className="text-[11px] opacity-75">{allCount}</span>
        )}
      </button>

      {FILTER_OPTIONS.map((option) => {
        const isActive = selectedType === option.value;
        const count = counts?.[option.value];

        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(option.value)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              isActive
                ? 'border-violet-400/50 bg-violet-500/20 text-white'
                : 'border-white/10 bg-white/[0.03] text-white/65 hover:border-white/20 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <span>{tTabs(option.tabKey)}</span>
            {typeof count === 'number' && count > 0 && (
              <span className="text-[11px] opacity-75">{count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
