import { formatLanguageName, languageFlagCode } from '@/i18n/language-names';
import { useLocale, useTranslations as useUiTranslations } from 'next-intl';
import { Languages as LanguagesIcon, Loader2 } from 'lucide-react';
import { FilterSection } from './FilterSection';
import { useScrollableFilter } from './useScrollableFilter';
import { LIST_LANGUAGES } from '@/services/graphql/admin/adminCategories';

interface LanguageData {
  id: number;
  name: string;
  [key: string]: any;
}

interface LanguageFilterProps {
  languages: LanguageData[];
  selectedLanguages: string[];
  isExpanded: boolean;
  onToggleSection: () => void;
  onToggleLanguage: (languageName: string) => void;
  onClear: () => void;
  filterCounts?: Record<string, number>;
  otherFilterId: string;
  title?: string;
  placeholder?: string;
  otherLabel?: string;
}

export function LanguageFilter({
  languages: initialLanguages,
  selectedLanguages,
  isExpanded,
  onToggleSection,
  onToggleLanguage,
  onClear,
  filterCounts,
  otherFilterId,
  title = 'Dil',
  placeholder = 'Dil ara...',
  otherLabel = 'Diğer (Dil Yok)',
}: LanguageFilterProps) {
  const locale = useLocale();
  const translateUi = useUiTranslations('Ui');
  const {
    displayItems: languages,
    searchTerm,
    handleSearchChange,
    handleScroll,
    scrollRef,
    isSearching,
    isLoadingMore,
    hasMore,
    loadMore,
  } = useScrollableFilter({
    initialItems: initialLanguages,
    gqlQuery: LIST_LANGUAGES,
    dataKey: 'listLanguages',
  });

  return (
    <FilterSection
      title={title}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={selectedLanguages.length}
      onClear={onClear}
    >
      <input
        type="text"
        value={searchTerm}
        onChange={(e) => handleSearchChange(e.target.value)}
        placeholder={placeholder}
        className="filter-search-input w-full px-2.5 py-1.5 text-xs placeholder:text-zinc-500"
      />
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="max-h-48 overflow-y-auto filter-scrollbar space-y-1 pr-0.5"
      >
        {isSearching && languages.length === 0 ? (
          <div className="flex items-center justify-center py-3">
            <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />
            <span className="ml-2 text-xs text-zinc-400">{translateUi("araniyor_1f83d73")}</span>
          </div>
        ) : languages.length > 0 ? (
          <>
            {languages
              .filter((lang) => !filterCounts || (filterCounts[lang.name] || 0) > 0)
              .map((lang) => {
                const count = filterCounts?.[lang.name] || 0;
                return (
                  <label
                    key={lang.id}
                    className="flex items-center cursor-pointer group px-1 py-1 rounded-md hover:bg-white/[0.04] transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={selectedLanguages.includes(lang.name)}
                      onChange={() => onToggleLanguage(lang.name)}
                      className="filter-checkbox"
                    />
                    <span className="ml-2.5 text-[13px] text-zinc-300 group-hover:text-white transition-colors flex-1 truncate">
                      {languageFlagCode(lang.name) && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          alt=""
                          width={18}
                          height={12}
                          loading="lazy"
                          src={`https://flagcdn.com/w40/${languageFlagCode(lang.name)}.png`}
                          className="inline-block w-4 h-auto mr-2 rounded-[2px] align-middle"
                        />
                      )}
                      {formatLanguageName(lang.name, locale)}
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
          <p className="text-xs text-zinc-500 py-2">{translateUi("dil_bulunamadi_735882c")}</p>
        )}
      </div>
      <label className="flex items-center cursor-pointer group px-1 py-1.5 rounded-md hover:bg-white/[0.04] transition-colors border-t border-white/[0.06] mt-1 pt-2">
        <input
          type="checkbox"
          checked={selectedLanguages.includes(otherFilterId)}
          onChange={() => onToggleLanguage(otherFilterId)}
          className="filter-checkbox"
        />
        <span className="ml-2.5 text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors flex-1 italic">
          {otherLabel}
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
