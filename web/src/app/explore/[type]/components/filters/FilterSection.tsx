import { useTranslations as useUiTranslations } from 'next-intl';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { ReactNode } from 'react';

interface FilterSectionProps {
  title: string;
  icon?: ReactNode;
  isExpanded: boolean;
  onToggle: () => void;
  activeCount?: number;
  totalCount?: number;
  onClear?: () => void;
  children: ReactNode;
  colorClass?: string;
}

export function FilterSection({
  title,
  isExpanded,
  onToggle,
  activeCount = 0,
  onClear,
  children,
}: FilterSectionProps) {
  const translateUi = useUiTranslations('Ui');

  return (
    <div className="filter-section py-3.5 first:pt-1">
      <div
        onClick={onToggle}
        className="flex items-center justify-between w-full text-[13.5px] font-semibold text-zinc-100 group cursor-pointer select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate">{title}</span>
          {activeCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 text-[11px] font-semibold rounded-full bg-white text-zinc-950 tabular-nums">
              {activeCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {activeCount > 0 && onClear && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              className="p-1 text-zinc-500 hover:text-white rounded-md transition-colors"
              title={translateUi('temizle_021e622')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-zinc-500 group-hover:text-zinc-200 transition-colors" />
          ) : (
            <ChevronDown className="w-4 h-4 text-zinc-500 group-hover:text-zinc-200 transition-colors" />
          )}
        </div>
      </div>
      {isExpanded && <div className="mt-3 space-y-2.5">{children}</div>}
    </div>
  );
}
