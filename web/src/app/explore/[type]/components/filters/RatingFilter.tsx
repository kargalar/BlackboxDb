import { useTranslations, useTranslations as useUiTranslations } from 'next-intl';
import { FilterSection } from './FilterSection';

interface RatingFilterProps {
  rating: { min: number | ''; max: number | '' };
  isExpanded: boolean;
  onToggleSection: () => void;
  onChange: (min: number | '', max: number | '') => void;
  onScroll: (e: React.WheelEvent<HTMLInputElement>, isMin: boolean) => void;
  onClear: () => void;
}

const RATING_PRESETS = [6, 7, 8, 8.5, 9];

export function RatingFilter({
  rating,
  isExpanded,
  onToggleSection,
  onChange,
  onScroll,
  onClear,
}: RatingFilterProps) {
  const translateUi = useUiTranslations('Ui');
  const t = useTranslations('Explore.FilterSidebar');
  const minVal = rating.min === '' ? 0 : rating.min;
  const maxVal = rating.max === '' ? 10 : rating.max;
  const isFiltered = minVal > 0 || maxVal < 10;

  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    onChange(val === '' ? '' : parseFloat(val), rating.max);
  };

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    onChange(rating.min, val === '' ? '' : parseFloat(val));
  };

  return (
    <FilterSection
      title={translateUi('puan_cb061dd')}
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
        {RATING_PRESETS.map((preset) => {
          const isActive = minVal === preset && maxVal === 10;
          return (
            <button
              key={preset}
              type="button"
              data-active={isActive}
              onClick={() => (isActive ? onClear() : onChange(preset, 10))}
              className="filter-chip px-2.5 py-1 text-xs leading-tight tabular-nums"
            >
              {preset}+
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 pt-0.5">
        <input
          type="number"
          min="0"
          max="10"
          step="0.5"
          placeholder={t('minPlaceholder')}
          value={rating.min === 0 && !isFiltered ? '' : rating.min}
          onChange={handleMinChange}
          onWheel={(e) => onScroll(e, true)}
          className="filter-input w-full px-3 py-1.5 text-xs placeholder:text-zinc-500 cursor-ns-resize tabular-nums"
        />
        <span className="text-zinc-600 text-xs shrink-0">–</span>
        <input
          type="number"
          min="0"
          max="10"
          step="0.5"
          placeholder={t('maxPlaceholder')}
          value={rating.max === 10 && !isFiltered ? '' : rating.max}
          onChange={handleMaxChange}
          onWheel={(e) => onScroll(e, false)}
          className="filter-input w-full px-3 py-1.5 text-xs placeholder:text-zinc-500 cursor-ns-resize tabular-nums"
        />
      </div>
    </FilterSection>
  );
}
