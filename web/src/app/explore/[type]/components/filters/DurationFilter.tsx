import { useTranslations } from 'next-intl';
import { FilterSection } from './FilterSection';

interface DurationFilterProps {
  duration: { min: number | ''; max: number | '' };
  isExpanded: boolean;
  title?: string;
  defaultMax?: number;
  emptyMaxLabel?: string;
  unitLabel?: string;
  onToggleSection: () => void;
  onChange: (min: number | '', max: number | '') => void;
  onScroll: (e: React.WheelEvent<HTMLInputElement>, isMin: boolean) => void;
  onClear: () => void;
}

export function DurationFilter({
  duration,
  isExpanded,
  title = 'Süre (dk)',
  defaultMax = 500,
  emptyMaxLabel = 'Sınır yok',
  unitLabel = 'dk',
  onToggleSection,
  onChange,
  onScroll,
  onClear,
}: DurationFilterProps) {
  const t = useTranslations('Explore.FilterSidebar');
  const minVal = duration.min === '' ? 0 : duration.min;
  const maxVal = duration.max === '' ? defaultMax : duration.max;
  const isFiltered = minVal > 0 || duration.max !== '';

  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    onChange(val === '' ? '' : parseInt(val, 10), duration.max);
  };

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    onChange(duration.min, val === '' ? '' : parseInt(val, 10));
  };

  return (
    <FilterSection
      title={title}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={isFiltered ? 1 : 0}
      onClear={onClear}
    >
      <div className="flex items-center gap-2">
        <input
          type="number"
          min="0"
          placeholder={t('minPlaceholder')}
          value={duration.min}
          onChange={handleMinChange}
          onWheel={(e) => onScroll(e, true)}
          className="filter-input w-full px-3 py-1.5 text-xs placeholder:text-zinc-500 cursor-ns-resize tabular-nums"
        />
        <span className="text-zinc-600 text-xs shrink-0">–</span>
        <input
          type="number"
          min="0"
          placeholder={t('maxPlaceholder')}
          value={duration.max}
          onChange={handleMaxChange}
          onWheel={(e) => onScroll(e, false)}
          className="filter-input w-full px-3 py-1.5 text-xs placeholder:text-zinc-500 cursor-ns-resize tabular-nums"
        />
      </div>
      <div className="flex items-center justify-between text-[11px] text-zinc-500 px-1 tabular-nums">
        <span>
          {minVal} {unitLabel}
        </span>
        <span>{duration.max === '' ? emptyMaxLabel : `${maxVal} ${unitLabel}`}</span>
      </div>
    </FilterSection>
  );
}
