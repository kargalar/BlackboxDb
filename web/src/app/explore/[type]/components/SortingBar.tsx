'use client';

import { useSyncExternalStore } from 'react';
import {
  ArrowUp,
  ArrowDown,
  TrendingUp,
  Star,
  Type,
  Calendar,
  Eye,
  Clock,
  Timer,
  Play,
  Heart,
  LayoutGrid,
  Database,
} from 'lucide-react';
import { HideToggles } from './HideToggles';
import { type FilterMode } from './FilterSidebar';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslations } from 'next-intl';

export interface HideOptions {
  hideWatched: FilterMode;
  hideWatchlist: FilterMode;
  hideContinuing: FilterMode;
  hideFavorites: FilterMode;
  hideAbandoned: FilterMode;
  hideInAnyList: FilterMode;
}

interface SortingBarProps {
  onSortChange: (sortBy: SortOption, order: 'asc' | 'desc' | 'none') => void;
  currentSort: SortOption;
  currentOrder: 'asc' | 'desc' | 'none';
  searchQuery?: string;
  hideOptions: HideOptions;
  onHideChange: (key: keyof HideOptions, value: FilterMode) => void;
  showCustomSort?: boolean;
  lengthSortLabel?: string;
  showMusicChart?: boolean;
}

export type SortOption =
  | 'popularity'
  | 'musicChart'
  | 'rating'
  | 'title'
  | 'releaseDate'
  | 'duration'
  | 'custom'
  | 'userDate'
  | 'createdAt';

const subscribeToHydration = () => () => {};
const getHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

export function SortingBar({
  onSortChange,
  currentSort,
  currentOrder,
  searchQuery,
  hideOptions,
  onHideChange,
  showCustomSort = false,
  lengthSortLabel,
  showMusicChart = false,
}: SortingBarProps) {
  const { isPrivileged } = useAuth();
  const isMounted = useSyncExternalStore(
    subscribeToHydration,
    getHydrationSnapshot,
    getServerHydrationSnapshot
  );

  const t = useTranslations('Explore.SortingBar');
  const hasActiveShowFilter = Object.values(hideOptions).some((value) => value === 'show');
  const showUserDateSort = hasActiveShowFilter || currentSort === 'userDate';

  const sortOptions: { value: SortOption; label: string; icon: React.ElementType }[] = [
    ...(showMusicChart ? [{ value: 'musicChart' as const, label: 'ChartMasters', icon: TrendingUp }] : []),
    ...(showCustomSort
      ? [{ value: 'custom' as SortOption, label: t('options.custom'), icon: LayoutGrid }]
      : []),
    { value: 'popularity', label: t('options.popularity'), icon: TrendingUp },
    { value: 'rating', label: t('options.rating'), icon: Star },
    { value: 'title', label: t('options.title'), icon: Type },
    { value: 'releaseDate', label: t('options.releaseDate'), icon: Calendar },
    { value: 'duration', label: lengthSortLabel || '', icon: Timer },
    ...(showUserDateSort
      ? [{ value: 'userDate' as SortOption, label: t('options.userDate'), icon: Clock }]
      : []),
    ...(isMounted && isPrivileged
      ? [{ value: 'createdAt' as SortOption, label: t('options.createdAt'), icon: Database }]
      : []),
  ];

  const handleSortClick = (sortBy: SortOption) => {
    if (currentSort === sortBy) {
      let newOrder: 'asc' | 'desc' | 'none';
      if (currentOrder === 'desc') {
        newOrder = 'asc';
      } else if (currentOrder === 'asc') {
        newOrder = 'none';
      } else {
        newOrder = 'desc';
      }
      onSortChange(sortBy, newOrder);
    } else {
      onSortChange(sortBy, 'desc');
    }
  };

  const getOrderIcon = (sortOption: SortOption) => {
    if (currentSort !== sortOption || currentOrder === 'none') {
      return null;
    }
    return currentOrder === 'desc' ? ArrowDown : ArrowUp;
  };

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 py-1">
      {/* Connected Segment Sort Options (Section 7.3) */}
      <div className="bb-seg">
        {sortOptions.map((option) => {
          const Icon = option.icon;
          const isActive = currentSort === option.value && currentOrder !== 'none';
          const OrderIcon = getOrderIcon(option.value);
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => handleSortClick(option.value)}
              className="bb-seg__opt"
              aria-pressed={isActive}
              title={t('tooltip', { label: option.label })}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{option.label}</span>
              {OrderIcon && <OrderIcon className="w-3.5 h-3.5 shrink-0" />}
            </button>
          );
        })}
      </div>

      {/* Hide Toggle Icons */}
      <HideToggles hideOptions={hideOptions} onHideChange={onHideChange} />
    </div>
  );
}
