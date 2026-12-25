import { useTranslations as useUiTranslations } from 'next-intl';
import { Gamepad2, Loader2 } from 'lucide-react';
import { FilterSection } from './FilterSection';
import { useScrollableFilter } from './useScrollableFilter';
import { LIST_PLATFORMS } from '@/services/graphql/admin/adminCategories';

interface PlatformData {
  id: number;
  name: string;
  [key: string]: any;
}

interface PlatformFilterProps {
  platforms: PlatformData[];
  selectedPlatforms: string[];
  isExpanded: boolean;
  onToggleSection: () => void;
  onTogglePlatform: (platformId: string) => void;
  onClear: () => void;
  filterCounts?: Record<string, number>;
}

export function PlatformFilter({
  platforms: initialPlatforms,
  selectedPlatforms,
  isExpanded,
  onToggleSection,
  onTogglePlatform,
  onClear,
  filterCounts,
}: PlatformFilterProps) {
  const translateUi = useUiTranslations('Ui');
  const {
    displayItems: platforms,
    searchTerm,
    handleSearchChange,
    handleScroll,
    scrollRef,
    isSearching,
    isLoadingMore,
    hasMore,
    loadMore,
  } = useScrollableFilter({
    initialItems: initialPlatforms,
    gqlQuery: LIST_PLATFORMS,
    dataKey: 'listPlatforms',
  });

  return (
    <FilterSection
      title={translateUi("platform_123a7f2")}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={selectedPlatforms.length}
      onClear={onClear}
    >
      <input
        type="text"
        value={searchTerm}
        onChange={(e) => handleSearchChange(e.target.value)}
        placeholder={translateUi("platform_ara_eb6ff0b")}
        className="filter-search-input w-full px-2.5 py-1.5 text-xs placeholder:text-zinc-500"
      />
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="max-h-48 overflow-y-auto filter-scrollbar space-y-1 pr-0.5"
      >
        {isSearching && platforms.length === 0 ? (
          <div className="flex items-center justify-center py-3">
            <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />
            <span className="ml-2 text-xs text-zinc-400">{translateUi("araniyor_1f83d73")}</span>
          </div>
        ) : platforms.length > 0 ? (
          <>
            {platforms
              .filter(
                (platform) => !filterCounts || (filterCounts[platform.id.toString()] || 0) > 0
              )
              .map((platform) => {
                const count = filterCounts?.[platform.id.toString()] || 0;
                return (
                  <label
                    key={platform.id}
                    className="flex items-center cursor-pointer group px-1 py-1 rounded-md hover:bg-white/[0.04] transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPlatforms.includes(platform.id.toString())}
                      onChange={() => onTogglePlatform(platform.id.toString())}
                      className="filter-checkbox"
                    />
                    <span className="ml-2.5 text-[13px] text-zinc-300 group-hover:text-white transition-colors flex-1 truncate">
                      {platform.name}
                    </span>
                    {count > 0 && (
                      <span className="text-[11px] text-zinc-500 tabular-nums ml-1.5">
                        {count}
                      </span>
                    )}
                  </label>
                );
              })}
            {isLoadingMore && (
              <div className="flex items-center justify-center py-2">
                <Loader2 className="w-3 h-3 animate-spin text-zinc-400" />
                <span className="ml-1 text-xs text-zinc-400">{translateUi("yukleniyor_317109f")}</span>
              </div>
            )}
            {hasMore && !isLoadingMore && (
              <button
                type="button"
                onClick={loadMore}
                className="w-full text-left text-xs text-rose-400 hover:text-rose-300 py-1 px-1 transition-colors"
              >
                {translateUi("daha_fazla_yukle_d36c840")}
              </button>
            )}
          </>
        ) : (
          <p className="text-xs text-zinc-500 py-2">{translateUi("platform_bulunamadi_9959784")}</p>
        )}
      </div>
    </FilterSection>
  );
}
