import { useTranslations as useUiTranslations } from 'next-intl';
import { Shield, Loader2 } from 'lucide-react';
import { FilterSection } from './FilterSection';
import { useScrollableFilter } from './useScrollableFilter';
import { LIST_AGE_RATINGS } from '@/services/graphql/admin/adminCategories';

interface AgeRatingData {
  id: number;
  name: string;
  [key: string]: any;
}

interface AgeRatingFilterProps {
  ageRatings: AgeRatingData[];
  selectedAgeRatings: string[];
  isExpanded: boolean;
  onToggleSection: () => void;
  onToggleAgeRating: (ageRatingId: string) => void;
  onClear: () => void;
  filterCounts?: Record<string, number>;
  otherFilterId: string;
}

export function AgeRatingFilter({
  ageRatings: initialAgeRatings,
  selectedAgeRatings,
  isExpanded,
  onToggleSection,
  onToggleAgeRating,
  onClear,
  filterCounts,
  otherFilterId,
}: AgeRatingFilterProps) {
  const translateUi = useUiTranslations('Ui');
  const {
    displayItems: ageRatings,
    searchTerm,
    handleSearchChange,
    handleScroll,
    scrollRef,
    isSearching,
    isLoadingMore,
    hasMore,
    loadMore,
  } = useScrollableFilter({
    initialItems: initialAgeRatings,
    gqlQuery: LIST_AGE_RATINGS,
    dataKey: 'listAgeRatings',
  });

  return (
    <FilterSection
      title={translateUi("yas_siniri_ca82b58")}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={selectedAgeRatings.length}
      onClear={onClear}
    >
      <input
        type="text"
        value={searchTerm}
        onChange={(e) => handleSearchChange(e.target.value)}
        placeholder={translateUi("yas_siniri_ara_9d6a4c6")}
        className="filter-search-input w-full px-2.5 py-1.5 text-xs placeholder:text-zinc-500"
      />
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="max-h-48 overflow-y-auto filter-scrollbar space-y-1 pr-0.5"
      >
        {isSearching && ageRatings.length === 0 ? (
          <div className="flex items-center justify-center py-3">
            <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />
            <span className="ml-2 text-xs text-zinc-400">{translateUi("araniyor_1f83d73")}</span>
          </div>
        ) : ageRatings.length > 0 ? (
          <>
            {ageRatings
              .filter((ageRating) => !filterCounts || (filterCounts[ageRating.name] || 0) > 0)
              .map((ageRating) => {
                const count = filterCounts?.[ageRating.name] || 0;
                return (
                  <label
                    key={ageRating.id}
                    className="flex items-center cursor-pointer group px-1 py-1 rounded-md hover:bg-white/[0.04] transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={selectedAgeRatings.includes(ageRating.id.toString())}
                      onChange={() => onToggleAgeRating(ageRating.id.toString())}
                      className="filter-checkbox"
                    />
                    <span className="ml-2.5 text-[13px] text-zinc-300 group-hover:text-white transition-colors flex-1 truncate">
                      {ageRating.name}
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
          <p className="text-xs text-zinc-500 py-2">{translateUi("yas_siniri_bulunamadi_80e8144")}</p>
        )}
      </div>
      <label className="flex items-center cursor-pointer group px-1 py-1.5 rounded-md hover:bg-white/[0.04] transition-colors border-t border-white/[0.06] mt-1 pt-2">
        <input
          type="checkbox"
          checked={selectedAgeRatings.includes(otherFilterId)}
          onChange={() => onToggleAgeRating(otherFilterId)}
          className="filter-checkbox"
        />
        <span className="ml-2.5 text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors flex-1 italic">
          {translateUi("diger_yas_siniri_yok_d7bbf41")}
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
