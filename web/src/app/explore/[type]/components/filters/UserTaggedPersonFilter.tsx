'use client';

import { useMemo, useState } from 'react';
import { Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { FilterSection } from './FilterSection';

export interface TaggedUserInfo {
  id: string;
  username: string;
  picturePath?: string;
}

export function formatTaggedPersonLabel(
  personKey: string,
  taggedUsersMap: Record<string, TaggedUserInfo>
): string {
  if (personKey.startsWith('user:')) {
    const id = personKey.slice(5);
    const username = taggedUsersMap[id]?.username;
    return username ? `@${username}` : id;
  }
  if (personKey.startsWith('with:')) {
    return personKey.slice(5).trim();
  }
  return personKey;
}

interface UserTaggedPersonFilterProps {
  selectedPeople: string[];
  taggedUsersMap: Record<string, TaggedUserInfo>;
  isExpanded: boolean;
  onToggleSection: () => void;
  onTogglePerson: (personKey: string) => void;
  onClear: () => void;
  filterCounts?: Record<string, number>;
}

export function UserTaggedPersonFilter({
  selectedPeople,
  taggedUsersMap,
  isExpanded,
  onToggleSection,
  onTogglePerson,
  onClear,
  filterCounts,
}: UserTaggedPersonFilterProps) {
  const t = useTranslations('Explore.FilterSidebar');
  const [searchTerm, setSearchTerm] = useState('');

  const allPeople = useMemo(() => {
    const keys = new Set<string>();
    if (filterCounts) {
      for (const [key, count] of Object.entries(filterCounts)) {
        if (count > 0) keys.add(key);
      }
    }
    for (const key of selectedPeople) {
      if (key.trim().length > 0) keys.add(key);
    }

    return Array.from(keys)
      .map((key) => ({
        key,
        label: formatTaggedPersonLabel(key, taggedUsersMap),
        count: filterCounts?.[key] ?? 0,
      }))
      .sort((a, b) => {
        const countDiff = b.count - a.count;
        if (countDiff !== 0) return countDiff;
        return a.label.localeCompare(b.label);
      });
  }, [filterCounts, selectedPeople, taggedUsersMap]);

  const filteredPeople = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return allPeople;
    return allPeople.filter((person) => person.label.toLowerCase().includes(query));
  }, [allPeople, searchTerm]);

  return (
    <FilterSection
      title={t('labels.userTaggedPerson')}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={selectedPeople.length}
      onClear={onClear}
    >
      {allPeople.length > 0 && (
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={t('placeholders.userTaggedPerson')}
          className="filter-search-input w-full px-2.5 py-1.5 text-xs placeholder:text-zinc-500"
        />
      )}
      <div className="max-h-48 overflow-y-auto filter-scrollbar space-y-1 pr-0.5">
        {allPeople.length === 0 ? (
          <p className="text-xs text-zinc-500 py-2">{t('empty.userTaggedPeople')}</p>
        ) : filteredPeople.length === 0 ? (
          <p className="text-xs text-zinc-500 py-2">{t('empty.noResults')}</p>
        ) : (
          filteredPeople.map(({ key, label, count }) => (
            <label
              key={key}
              className="flex items-center cursor-pointer group px-1 py-1 rounded-md hover:bg-white/[0.04] transition-colors"
            >
              <input
                type="checkbox"
                checked={selectedPeople.includes(key)}
                onChange={() => onTogglePerson(key)}
                className="filter-checkbox"
              />
              <span className="ml-2.5 text-[13px] text-zinc-300 group-hover:text-white transition-colors flex-1 truncate">
                {label}
              </span>
              {count > 0 && (
                <span className="text-[11px] text-zinc-500 tabular-nums ml-1.5">
                  {count}
                </span>
              )}
            </label>
          ))
        )}
      </div>
    </FilterSection>
  );
}
