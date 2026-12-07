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
      icon={<Users className="w-4 h-4 text-sky-400" />}
      isExpanded={isExpanded}
      onToggle={onToggleSection}
      activeCount={selectedPeople.length}
      totalCount={allPeople.length}
      onClear={onClear}
      colorClass="text-sky-400"
    >
      {allPeople.length > 0 && (
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={t('placeholders.userTaggedPerson')}
          className="w-full px-2 py-1.5 text-xs bg-white/5 border border-white/10 rounded-lg text-white placeholder-white/30 focus:outline-none focus:border-white/20"
        />
      )}
      <div className="max-h-48 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent space-y-1.5">
        {allPeople.length === 0 ? (
          <p className="text-sm text-white/30 py-2">{t('empty.userTaggedPeople')}</p>
        ) : filteredPeople.length === 0 ? (
          <p className="text-sm text-white/30 py-2">{t('empty.noResults')}</p>
        ) : (
          filteredPeople.map(({ key, label, count }) => (
            <label
              key={key}
              className="flex items-center cursor-pointer group p-1.5 rounded-lg hover:bg-white/5 transition-colors"
            >
              <input
                type="checkbox"
                checked={selectedPeople.includes(key)}
                onChange={() => onTogglePerson(key)}
                className="w-4 h-4 rounded border-sky-500/50 bg-white/5 text-sky-500 focus:ring-sky-500/30 focus:ring-offset-0"
              />
              <span className="ml-2 text-sm text-white/70 group-hover:text-white transition-colors flex-1 truncate">
                {label}
              </span>
              {count > 0 && (
                <span className="text-xs text-white/30 bg-white/5 px-1.5 py-0.5 rounded-full">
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
