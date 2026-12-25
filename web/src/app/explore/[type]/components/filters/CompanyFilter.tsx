import { useTranslations as useUiTranslations } from 'next-intl';
import { Building2, Loader2 } from 'lucide-react';
import { FilterSection } from './FilterSection';
import { useScrollableFilter } from './useScrollableFilter';
import { LIST_COMPANIES } from '@/services/graphql/admin/adminCategories';

interface CompanyData {
  id: number;
  name: string;
  [key: string]: any;
}

interface CompanyFilterProps {
  companies: CompanyData[];
  selectedCompanies: (number | string)[];
  isExpanded: boolean;
  onToggleSection: () => void;
  onToggleCompany: (companyId: number | string) => void;
  onClear: () => void;
  filterCounts?: Record<number | string, number>;
  otherFilterId: string;
  contentTypeId?: number;
}

export function CompanyFilter({
  companies: initialCompanies,
  selectedCompanies,
  isExpanded,
  onToggleSection,
  onToggleCompany,
  onClear,
  filterCounts,
  otherFilterId,
  contentTypeId,
}: CompanyFilterProps) {
  const translateUi = useUiTranslations('Ui');
  const colorClass = 'text-cyan-400';
  const hoverClass = 'hover:text-cyan-300';
  const bgHoverClass = 'hover:bg-cyan-500/10';
  const borderClass = 'border-cyan-500/50';
  const textClass = 'text-cyan-500';
  const focusClass = 'focus:ring-cyan-500/30';

  const {
    displayItems: companies,
    searchTerm,
    handleSearchChange,
    handleScroll,
    scrollRef,
    isSearching,
    isLoadingMore,
    hasMore,
    loadMore,
  } = useScrollableFilter({
    initialItems: initialCompanies,
    gqlQuery: LIST_COMPANIES,
    dataKey: 'listCompanies',
    extraVariables: contentTypeId ? { contentTypeId } : {},
  });

  return (
    <FilterSection
      title={translateUi("sirketler_6065255")}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={selectedCompanies.length}
      onClear={onClear}
    >
      <input
        type="text"
        value={searchTerm}
        onChange={(e) => handleSearchChange(e.target.value)}
        placeholder={translateUi("sirket_ara_c1556a0")}
        className="filter-search-input w-full px-2.5 py-1.5 text-xs placeholder:text-zinc-500"
      />
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="max-h-48 overflow-y-auto filter-scrollbar space-y-1 pr-0.5"
      >
        {isSearching && companies.length === 0 ? (
          <div className="flex items-center justify-center py-3">
            <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />
            <span className="ml-2 text-xs text-zinc-400">{translateUi("araniyor_1f83d73")}</span>
          </div>
        ) : companies.length > 0 ? (
          <>
            {companies
              .filter((company) => !filterCounts || (filterCounts[company.id.toString()] || 0) > 0)
              .map((company) => {
                const count = filterCounts?.[company.id.toString()] || 0;
                return (
                  <label
                    key={company.id}
                    className="flex items-center cursor-pointer group px-1 py-1 rounded-md hover:bg-white/[0.04] transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={selectedCompanies.includes(company.id)}
                      onChange={() => onToggleCompany(company.id)}
                      className="filter-checkbox"
                    />
                    <span className="ml-2.5 text-[13px] text-zinc-300 group-hover:text-white transition-colors truncate flex-1">
                      {company.name}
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
          <p className="text-xs text-zinc-500 py-2">{translateUi("sirket_bulunamadi_4a2fc4d")}</p>
        )}
      </div>
      <label className="flex items-center cursor-pointer group px-1 py-1.5 rounded-md hover:bg-white/[0.04] transition-colors border-t border-white/[0.06] mt-1 pt-2">
        <input
          type="checkbox"
          checked={selectedCompanies.includes(otherFilterId)}
          onChange={() => onToggleCompany(otherFilterId)}
          className="filter-checkbox"
        />
        <span className="ml-2.5 text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors italic flex-1">
          {translateUi("diger_sirket_belirtilmemis_04fb743")}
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
