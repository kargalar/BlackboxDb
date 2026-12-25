import { useTranslations, useTranslations as useUiTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';
import { FilterSection } from './FilterSection';
import { useScrollableFilter } from './useScrollableFilter';
import { LIST_GENRES } from '@/services/graphql/admin/adminCategories';

interface GenreData {
  id: number;
  name: string;
  [key: string]: any;
}

interface GenreFilterProps {
  genres: GenreData[];
  selectedGenres: string[];
  isExpanded: boolean;
  onToggleSection: () => void;
  onToggleGenre: (genreId: string) => void;
  onSelectAll: () => void;
  onClear: () => void;
  filterCounts?: Record<string, number>;
  otherFilterId: string;
  contentTypeId?: number;
}

export function GenreFilter({
  genres: initialGenres,
  selectedGenres,
  isExpanded,
  onToggleSection,
  onToggleGenre,
  onClear,
  filterCounts,
  otherFilterId,
  contentTypeId,
}: GenreFilterProps) {
  const translateUi = useUiTranslations('Ui');
  const t = useTranslations('Explore.FilterSidebar');
  const {
    displayItems: genres,
    searchTerm,
    handleSearchChange,
    handleScroll,
    scrollRef,
    isSearching,
    isLoadingMore,
    hasMore,
    loadMore,
  } = useScrollableFilter({
    initialItems: initialGenres,
    gqlQuery: LIST_GENRES,
    dataKey: 'listGenres',
    extraVariables: contentTypeId ? { contentTypeId } : {},
  });

  const visibleGenres = genres.filter(
    (genre) => !filterCounts || (filterCounts[genre.name] || 0) > 0
  );
  const isAllActive = selectedGenres.length === 0;
  const isOtherSelected = selectedGenres.includes(otherFilterId);
  const otherCount = filterCounts?.[otherFilterId] || 0;

  return (
    <FilterSection
      title={translateUi('tur_ddf8cfa')}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={selectedGenres.length}
      onClear={onClear}
    >
      {initialGenres.length > 16 && (
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder={translateUi('tur_ara_d8340c7')}
          className="filter-search-input w-full px-2.5 py-1.5 text-xs placeholder:text-zinc-500"
        />
      )}

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="max-h-72 overflow-y-auto filter-scrollbar pr-0.5"
      >
        {isSearching && visibleGenres.length === 0 ? (
          <div className="flex items-center justify-center py-3">
            <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />
            <span className="ml-2 text-xs text-zinc-400">{translateUi('araniyor_1f83d73')}</span>
          </div>
        ) : visibleGenres.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {!searchTerm.trim() && (
              <button
                type="button"
                data-active={isAllActive}
                onClick={onClear}
                className="filter-chip px-2.5 py-1 text-xs leading-tight"
              >
                {t('all')}
              </button>
            )}

            {visibleGenres.map((genre) => {
              const idStr = genre.id.toString();
              const isSelected = selectedGenres.includes(idStr);
              const count = filterCounts?.[genre.name] || 0;

              return (
                <button
                  key={genre.id}
                  type="button"
                  data-active={isSelected}
                  onClick={() => onToggleGenre(idStr)}
                  className="filter-chip px-2.5 py-1 text-xs leading-tight inline-flex items-center gap-1"
                >
                  <span>{genre.name}</span>
                  {count > 0 && (
                    <span
                      className={`text-[10px] tabular-nums ${
                        isSelected ? 'text-zinc-600' : 'text-zinc-500'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}

            {!searchTerm.trim() && (
              <button
                type="button"
                data-active={isOtherSelected}
                onClick={() => onToggleGenre(otherFilterId)}
                className="filter-chip px-2.5 py-1 text-xs leading-tight inline-flex items-center gap-1 italic"
              >
                <span>{translateUi('diger_tursuz_ec9e607')}</span>
                {otherCount > 0 && (
                  <span
                    className={`text-[10px] tabular-nums not-italic ${
                      isOtherSelected ? 'text-zinc-600' : 'text-zinc-500'
                    }`}
                  >
                    {otherCount}
                  </span>
                )}
              </button>
            )}
          </div>
        ) : (
          <p className="text-xs text-zinc-500 py-2">{translateUi('tur_bulunamadi_9fcb725')}</p>
        )}

        {isLoadingMore && (
          <div className="flex items-center justify-center py-2">
            <Loader2 className="w-3 h-3 animate-spin text-zinc-400" />
            <span className="ml-1 text-xs text-zinc-400">{translateUi('yukleniyor_317109f')}</span>
          </div>
        )}
        {hasMore && !isLoadingMore && (
          <button
            type="button"
            onClick={loadMore}
            className="mt-2 text-xs text-rose-400 hover:text-rose-300 transition-colors"
          >
            {translateUi('daha_fazla_yukle_d36c840')}
          </button>
        )}
      </div>
    </FilterSection>
  );
}
