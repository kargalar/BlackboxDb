'use client';

import { useTranslations } from 'next-intl';
import { FilterSection } from './FilterSection';
import { CONTENT_EMOTIONS } from '@/services/graphql/emotions';

interface EmotionFilterProps {
  selectedEmotions: string[];
  isExpanded: boolean;
  onToggleSection: () => void;
  onToggleEmotion: (emotionId: string) => void;
  onClear: () => void;
  filterCounts?: Record<string, number>;
}

/** Compact emoji filter section for community emotion reactions in Explore. */
export function EmotionFilter({
  selectedEmotions,
  isExpanded,
  onToggleSection,
  onToggleEmotion,
  onClear,
  filterCounts,
}: EmotionFilterProps) {
  const tFilter = useTranslations('Explore.FilterSidebar');
  const tEmotions = useTranslations('EmotionReactions');

  return (
    <FilterSection
      title={tFilter('labels.emotion')}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={selectedEmotions.length}
      onClear={onClear}
    >
      <div className="flex flex-wrap gap-1.5">
        {CONTENT_EMOTIONS.map(({ id, emoji }) => {
          const selected = selectedEmotions.includes(id);
          const count = filterCounts?.[id] ?? 0;
          const label = tEmotions(`emotions.${id}`);

          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => onToggleEmotion(id)}
              title={tEmotions(`descriptions.${id}`)}
              className="filter-chip inline-flex items-center gap-1.5 px-2.5 py-1 text-xs leading-tight"
            >
              <span className="shrink-0 text-xs leading-none" aria-hidden="true">
                {emoji}
              </span>
              <span className="truncate">{label}</span>
              {count > 0 && (
                <span
                  className={`shrink-0 text-[10px] tabular-nums ${
                    selected ? 'text-zinc-600' : 'text-zinc-500'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </FilterSection>
  );
}
