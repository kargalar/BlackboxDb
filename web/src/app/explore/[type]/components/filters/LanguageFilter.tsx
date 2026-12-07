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
      icon={<LanguagesIcon className="w-4 h-4 text-teal-400" />}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={selectedLanguages.length}
      totalCount={filterCounts ? Object.keys(filterCounts).length : initialLanguages.length + 1}
      onClear={onClear}
      colorClass="text-teal-400"
    >
      <input
        type="text"
        value={searchTerm}
        onChange={(e) => handleSearchChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-2 py-1.5 text-xs bg-white/5 border border-white/10 rounded-lg text-white placeholder-white/30 focus:outline-none focus:border-white/20"
      />
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="max-h-48 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent space-y-1.5"
      >
        {isSearching && languages.length === 0 ? (
          <div className="flex items-center justify-center py-3">
            <Loader2 className="w-4 h-4 animate-spin text-white/40" />
            <span className="ml-2 text-xs text-white/40">{translateUi("araniyor_1f83d73")}</span>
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
                    className="flex items-center cursor-pointer group p-1.5 rounded-lg hover:bg-white/5 transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={selectedLanguages.includes(lang.name)}
                      onChange={() => onToggleLanguage(lang.name)}
                      className="w-4 h-4 rounded border-teal-500/50 bg-white/5 text-teal-500 focus:ring-teal-500/30 focus:ring-offset-0"
                    />
                    <span className="ml-2 text-sm text-white/70 group-hover:text-white transition-colors flex-1">
                      {languageFlagCode(lang.name) && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          alt=""
                          width={20}
                          height={14}
                          loading="lazy"
                          src={`https://flagcdn.com/w40/${languageFlagCode(lang.name)}.png`}
                          className="inline-block w-5 h-auto mr-2 rounded-sm align-middle"
                        />
                      )}
                      {formatLanguageName(lang.name, locale)}
                    </span>
                    {count > 0 && (
                      <span className="text-xs text-white/30 bg-white/5 px-1.5 py-0.5 rounded-full">
                        {count}
                      </span>
                    )}
                  </label>
                );
              })}
            {isLoadingMore && (
              <div className="flex items-center justify-center py-2">
                <Loader2 className="w-3 h-3 animate-spin text-white/30" />
                <span className="ml-1 text-xs text-white/30">{translateUi("yukleniyor_317109f")}</span>
              </div>
            )}
            {hasMore && !isLoadingMore && (
              <button
                onClick={loadMore}
                className="w-full text-center text-xs text-teal-400 hover:text-teal-300 py-1.5 hover:bg-teal-500/10 rounded transition-colors"
              >
                {translateUi("daha_fazla_yukle_d36c840")}
              </button>
            )}
          </>
        ) : (
          <p className="text-sm text-white/30 py-2">{translateUi("dil_bulunamadi_735882c")}</p>
        )}
      </div>
      <label className="flex items-center cursor-pointer group p-1.5 rounded-lg hover:bg-white/5 transition-colors border-t border-white/5 mt-2 pt-2">
        <input
          type="checkbox"
          checked={selectedLanguages.includes(otherFilterId)}
          onChange={() => onToggleLanguage(otherFilterId)}
          className="w-4 h-4 rounded border-teal-500/50 bg-white/5 text-teal-500 focus:ring-teal-500/30 focus:ring-offset-0"
        />
        <span className="ml-2 text-sm text-white/50 group-hover:text-white transition-colors flex-1 italic">
          {otherLabel}
        </span>
        {(filterCounts?.[otherFilterId] || 0) > 0 && (
          <span className="text-xs text-white/30 bg-white/5 px-1.5 py-0.5 rounded-full">
            {filterCounts?.[otherFilterId]}
          </span>
        )}
      </label>
    </FilterSection>
  );
}
