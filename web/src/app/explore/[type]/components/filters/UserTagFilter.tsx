'use client';

import { useMemo, useState } from 'react';
import { Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { FilterSection } from './FilterSection';

interface UserTagFilterProps {
  selectedTags: string[];
  isExpanded: boolean;
  onToggleSection: () => void;
  onToggleTag: (tag: string) => void;
  onClear: () => void;
  filterCounts?: Record<string, number>;
}

export function UserTagFilter({
  selectedTags,
  isExpanded,
  onToggleSection,
  onToggleTag,
  onClear,
  filterCounts,
}: UserTagFilterProps) {
  const t = useTranslations('Explore.FilterSidebar');
  const [searchTerm, setSearchTerm] = useState('');

  const allTags = useMemo(() => {
    const keys = new Set<string>();
    if (filterCounts) {
      for (const [tag, count] of Object.entries(filterCounts)) {
        if (count > 0) keys.add(tag);
      }
    }
    for (const tag of selectedTags) {
      if (tag.trim().length > 0) keys.add(tag);
    }

    return Array.from(keys).sort((a, b) => {
      const countDiff = (filterCounts?.[b] ?? 0) - (filterCounts?.[a] ?? 0);
      if (countDiff !== 0) return countDiff;
      return a.localeCompare(b);
    });
  }, [filterCounts, selectedTags]);

  const filteredTags = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return allTags;
    return allTags.filter((tag) => tag.toLowerCase().includes(query));
  }, [allTags, searchTerm]);

  return (
    <FilterSection
      title={t('labels.userTag')}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={selectedTags.length}
      onClear={onClear}
    >
      {allTags.length > 0 && (
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={t('placeholders.userTag')}
          className="filter-search-input w-full px-2.5 py-1.5 text-xs placeholder:text-zinc-500"
        />
      )}
      <div className="max-h-48 overflow-y-auto filter-scrollbar space-y-1 pr-0.5">
        {allTags.length === 0 ? (
          <p className="text-xs text-zinc-500 py-2">{t('empty.userTags')}</p>
        ) : filteredTags.length === 0 ? (
          <p className="text-xs text-zinc-500 py-2">{t('empty.noResults')}</p>
        ) : (
          filteredTags.map((tag) => {
            const count = filterCounts?.[tag] ?? 0;
            return (
              <label
                key={tag}
                className="flex items-center cursor-pointer group px-1 py-1 rounded-md hover:bg-white/[0.04] transition-colors"
              >
                <input
                  type="checkbox"
                  checked={selectedTags.includes(tag)}
                  onChange={() => onToggleTag(tag)}
                  className="filter-checkbox"
                />
                <span className="ml-2.5 text-[13px] text-zinc-300 group-hover:text-white transition-colors flex-1 truncate">
                  {tag}
                </span>
                {count > 0 && (
                  <span className="text-[11px] text-zinc-500 tabular-nums ml-1.5">
                    {count}
                  </span>
                )}
              </label>
            );
          })
        )}
      </div>
    </FilterSection>
  );
}
