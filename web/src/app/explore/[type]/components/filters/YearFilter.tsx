import { useTranslations, useTranslations as useUiTranslations } from 'next-intl';
import { FilterSection } from './FilterSection';

interface YearFilterProps {
  year: { min: number | ''; max: number | '' };
  isExpanded: boolean;
  onToggleSection: () => void;
  onChange: (min: number | '', max: number | '') => void;
  onScroll: (e: React.WheelEvent<HTMLInputElement>, isMin: boolean) => void;
  onClear: () => void;
}

export function YearFilter({
  year,
  isExpanded,
  onToggleSection,
  onChange,
  onScroll,
  onClear,
}: YearFilterProps) {
  const translateUi = useUiTranslations('Ui');
  const t = useTranslations('Explore.FilterSidebar');
  const currentYear = new Date().getFullYear();
  const minVal = year.min === '' ? 1900 : year.min;
  const maxVal = year.max === '' ? currentYear : year.max;
  const isFiltered = minVal > 1900 || maxVal < currentYear;

  const yearPresets = [
    { key: 'since2025', label: t('yearPresets.since2025'), min: 2025, max: currentYear },
    { key: 'since2020', label: t('yearPresets.since2020'), min: 2020, max: currentYear },
    { key: 'range2010s', label: t('yearPresets.range2010s'), min: 2010, max: 2019 },
    { key: 'range2000s', label: t('yearPresets.range2000s'), min: 2000, max: 2009 },
    { key: 'before2000', label: t('yearPresets.before2000'), min: 1900, max: 1999 },
  ];

  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    onChange(val === '' ? '' : parseInt(val, 10), year.max);
  };

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    onChange(year.min, val === '' ? '' : parseInt(val, 10));
  };

  return (
    <FilterSection
      title={translateUi('yil_fa47a8d')}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={isFiltered ? 1 : 0}
      onClear={onClear}
    >
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          data-active={!isFiltered}
          onClick={onClear}
          className="filter-chip px-2.5 py-1 text-xs leading-tight"
        >
          {t('all')}
        </button>
        {yearPresets.map((preset) => {
          const isActive = minVal === preset.min && maxVal === preset.max;
          return (
            <button
              key={preset.key}
              type="button"
              data-active={isActive}
              onClick={() => (isActive ? onClear() : onChange(preset.min, preset.max))}
              className="filter-chip px-2.5 py-1 text-xs leading-tight"
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 pt-0.5">
        <input
          type="number"
          min="1900"
          max={currentYear}
          placeholder={t('startYearPlaceholder')}
          value={year.min === 1900 && !isFiltered ? '' : year.min}
          onChange={handleMinChange}
          onWheel={(e) => onScroll(e, true)}
          className="filter-input w-full px-3 py-1.5 text-xs placeholder:text-zinc-500 cursor-ns-resize tabular-nums"
        />
        <span className="text-zinc-600 text-xs shrink-0">–</span>
        <input
          type="number"
          min="1900"
          max={currentYear}
          placeholder={t('endYearPlaceholder')}
          value={year.max === currentYear && !isFiltered ? '' : year.max}
          onChange={handleMaxChange}
          onWheel={(e) => onScroll(e, false)}
          className="filter-input w-full px-3 py-1.5 text-xs placeholder:text-zinc-500 cursor-ns-resize tabular-nums"
        />
      </div>
    </FilterSection>
  );
}
