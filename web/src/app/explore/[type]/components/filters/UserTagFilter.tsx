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
      icon={<Tag className="w-4 h-4 text-emerald-400" />}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={selectedTags.length}
      totalCount={allTags.length}
      onClear={onClear}
      colorClass="text-emerald-400"
    >
      {allTags.length > 0 && (
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={t('placeholders.userTag')}
          className="w-full px-2 py-1.5 text-xs bg-white/5 border border-white/10 rounded-lg text-white placeholder-white/30 focus:outline-none focus:border-white/20"
        />
      )}
      <div className="max-h-48 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent space-y-1.5">
        {allTags.length === 0 ? (
          <p className="text-sm text-white/30 py-2">{t('empty.userTags')}</p>
        ) : filteredTags.length === 0 ? (
          <p className="text-sm text-white/30 py-2">{t('empty.noResults')}</p>
        ) : (
          filteredTags.map((tag) => {
            const count = filterCounts?.[tag] ?? 0;
            return (
              <label
                key={tag}
                className="flex items-center cursor-pointer group p-1.5 rounded-lg hover:bg-white/5 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={selectedTags.includes(tag)}
                  onChange={() => onToggleTag(tag)}
                  className="w-4 h-4 rounded border-emerald-500/50 bg-white/5 text-emerald-500 focus:ring-emerald-500/30 focus:ring-offset-0"
                />
                <span className="ml-2 text-sm text-white/70 group-hover:text-white transition-colors flex-1 truncate">
                  {tag}
                </span>
                {count > 0 && (
                  <span className="text-xs text-white/30 bg-white/5 px-1.5 py-0.5 rounded-full">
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
