import { useTranslations as useUiTranslations } from 'next-intl';
import { Smile, Loader2 } from 'lucide-react';
import { FilterSection } from './FilterSection';
import { useScrollableFilter } from './useScrollableFilter';
import { LIST_MOODS } from '@/services/graphql/admin/adminCategories';

interface MoodData {
  id: number;
  name: string;
  [key: string]: any;
}

interface MoodFilterProps {
  moods: MoodData[];
  selectedMoods: string[];
  isExpanded: boolean;
  onToggleSection: () => void;
  onToggleMood: (moodId: string) => void;
  onClear: () => void;
  filterCounts?: Record<string, number>;
  otherFilterId: string;
  contentTypeId?: number;
}

export function MoodFilter({
  moods: initialMoods,
  selectedMoods,
  isExpanded,
  onToggleSection,
  onToggleMood,
  onClear,
  filterCounts,
  otherFilterId,
  contentTypeId,
}: MoodFilterProps) {
  const translateUi = useUiTranslations('Ui');
  const {
    displayItems: moods,
    searchTerm,
    handleSearchChange,
    handleScroll,
    scrollRef,
    isSearching,
    isLoadingMore,
    hasMore,
    loadMore,
  } = useScrollableFilter({
    initialItems: initialMoods,
    gqlQuery: LIST_MOODS,
    dataKey: 'listMoods',
    extraVariables: contentTypeId ? { contentTypeId } : undefined,
  });

  return (
    <FilterSection
      title={translateUi("ruh_hali_81c1885")}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={selectedMoods.length}
      onClear={onClear}
    >
      <input
        type="text"
        value={searchTerm}
        onChange={(e) => handleSearchChange(e.target.value)}
        placeholder={translateUi("ruh_hali_ara_f566791")}
        className="filter-search-input w-full px-2.5 py-1.5 text-xs placeholder:text-zinc-500"
      />
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="max-h-48 overflow-y-auto filter-scrollbar space-y-1 pr-0.5"
      >
        {isSearching && moods.length === 0 ? (
          <div className="flex items-center justify-center py-3">
            <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />
            <span className="ml-2 text-xs text-zinc-400">{translateUi("araniyor_1f83d73")}</span>
          </div>
        ) : moods.length > 0 ? (
          <>
            {moods
              .filter((mood) => !filterCounts || (filterCounts[mood.name] || 0) > 0)
              .map((mood) => {
                const count = filterCounts?.[mood.name] || 0;
                return (
                  <label
                    key={mood.id}
                    className="flex items-center cursor-pointer group px-1 py-1 rounded-md hover:bg-white/[0.04] transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={selectedMoods.includes(mood.id.toString())}
                      onChange={() => onToggleMood(mood.id.toString())}
                      className="filter-checkbox"
                    />
                    <span className="ml-2.5 text-[13px] text-zinc-300 group-hover:text-white transition-colors flex-1 truncate">
                      {mood.name}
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
          <p className="text-xs text-zinc-500 py-2">{translateUi("ruh_hali_bulunamadi_239d5d0")}</p>
        )}
      </div>
      <label className="flex items-center cursor-pointer group px-1 py-1.5 rounded-md hover:bg-white/[0.04] transition-colors border-t border-white/[0.06] mt-1 pt-2">
        <input
          type="checkbox"
          checked={selectedMoods.includes(otherFilterId)}
          onChange={() => onToggleMood(otherFilterId)}
          className="filter-checkbox"
        />
        <span className="ml-2.5 text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors flex-1 italic">
          {translateUi("diger_ruh_hali_yok_d014d9f")}
        </span>
        {(filterCounts?.[otherFilterId] || 0) > 0 && (
          <span className="text-[11px] text-zinc-500 tabular-nums ml-1.5">
            {filterCounts?.[otherFilterId]}
          </span>
        )}
      </label>
    </FilterSection>
  );
}
