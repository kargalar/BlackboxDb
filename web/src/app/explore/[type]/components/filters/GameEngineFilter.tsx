import { useTranslations as useUiTranslations } from 'next-intl';
import { Cpu, Loader2 } from 'lucide-react';
import { FilterSection } from './FilterSection';
import { useScrollableFilter } from './useScrollableFilter';
import { LIST_GAME_ENGINES } from '@/services/graphql/admin/adminCategories';

interface GameEngineData {
  id: number;
  name: string;
  [key: string]: any;
}

interface GameEngineFilterProps {
  gameEngines: GameEngineData[];
  selectedGameEngines: string[];
  isExpanded: boolean;
  onToggleSection: () => void;
  onToggleGameEngine: (gameEngineId: string) => void;
  onClear: () => void;
  filterCounts?: Record<string, number>;
  otherFilterId: string;
}

export function GameEngineFilter({
  gameEngines: initialGameEngines,
  selectedGameEngines,
  isExpanded,
  onToggleSection,
  onToggleGameEngine,
  onClear,
  filterCounts,
  otherFilterId,
}: GameEngineFilterProps) {
  const translateUi = useUiTranslations('Ui');
  const {
    displayItems: gameEngines,
    searchTerm,
    handleSearchChange,
    handleScroll,
    scrollRef,
    isSearching,
    isLoadingMore,
    hasMore,
    loadMore,
  } = useScrollableFilter({
    initialItems: initialGameEngines,
    gqlQuery: LIST_GAME_ENGINES,
    dataKey: 'listGameEngines',
  });

  return (
    <FilterSection
      title={translateUi("oyun_motoru_93b5e22")}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={selectedGameEngines.length}
      onClear={onClear}
    >
      <input
        type="text"
        value={searchTerm}
        onChange={(e) => handleSearchChange(e.target.value)}
        placeholder={translateUi("oyun_motoru_ara_fa37e5c")}
        className="filter-search-input w-full px-2.5 py-1.5 text-xs placeholder:text-zinc-500"
      />
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="max-h-48 overflow-y-auto filter-scrollbar space-y-1 pr-0.5"
      >
        {isSearching && gameEngines.length === 0 ? (
          <div className="flex items-center justify-center py-3">
            <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />
            <span className="ml-2 text-xs text-zinc-400">{translateUi("araniyor_1f83d73")}</span>
          </div>
        ) : gameEngines.length > 0 ? (
          <>
            {gameEngines
              .filter((ge) => !filterCounts || (filterCounts[ge.name] || 0) > 0)
              .map((ge) => {
                const count = filterCounts?.[ge.name] || 0;
                return (
                  <label
                    key={ge.id}
                    className="flex items-center cursor-pointer group px-1 py-1 rounded-md hover:bg-white/[0.04] transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={selectedGameEngines.includes(ge.id.toString())}
                      onChange={() => onToggleGameEngine(ge.id.toString())}
                      className="filter-checkbox"
                    />
                    <span className="ml-2.5 text-[13px] text-zinc-300 group-hover:text-white transition-colors flex-1 truncate">
                      {ge.name}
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
          <p className="text-xs text-zinc-500 py-2">{translateUi("oyun_motoru_bulunamadi_b92fbe3")}</p>
        )}
      </div>
      <label className="flex items-center cursor-pointer group px-1 py-1.5 rounded-md hover:bg-white/[0.04] transition-colors border-t border-white/[0.06] mt-1 pt-2">
        <input
          type="checkbox"
          checked={selectedGameEngines.includes(otherFilterId)}
          onChange={() => onToggleGameEngine(otherFilterId)}
          className="filter-checkbox"
        />
        <span className="ml-2.5 text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors flex-1 italic">
          {translateUi("diger_oyun_motoru_yok_c4cb5d4")}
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

