'use client';

import React, { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { PanelLeftClose, PanelLeftOpen, SlidersHorizontal, X } from 'lucide-react';
import { FilterSection } from '../../[type]/components/filters/FilterSection';

export interface PersonFilterState {
  gender: string;
  status: string;
  birthYearRange: [number | null, number | null];
  roles: string[];
}

interface PersonFilterSidebarProps {
  filters: PersonFilterState;
  onFilterChange: (filters: PersonFilterState) => void;
}

const FILTER_SIDEBAR_COLLAPSED_KEY = 'explore-person-filter-sidebar-collapsed';

export function PersonFilterSidebar({ filters, onFilterChange }: PersonFilterSidebarProps) {
  const t = useTranslations('Explore.Person');
  const tSidebar = useTranslations('Explore.Person.sidebar');
  const tFilter = useTranslations('Explore.FilterSidebar');

  const [mobileOpen, setMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [hasRestoredCollapsed, setHasRestoredCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(FILTER_SIDEBAR_COLLAPSED_KEY);
      if (saved !== null) {
        setIsCollapsed(saved === 'true');
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHasRestoredCollapsed(true);
    }
  }, []);

  useEffect(() => {
    if (!hasRestoredCollapsed) return;
    try {
      localStorage.setItem(FILTER_SIDEBAR_COLLAPSED_KEY, String(isCollapsed));
    } catch {
      // Ignore storage errors
    }
  }, [hasRestoredCollapsed, isCollapsed]);
  const [expanded, setExpanded] = useState({
    roles: true,
    gender: true,
    status: true,
    birthYear: true,
  });

  const handleRoleToggle = (role: string) => {
    const newRoles = filters.roles.includes(role)
      ? filters.roles.filter((r) => r !== role)
      : [...filters.roles, role];
    onFilterChange({ ...filters, roles: newRoles });
  };

  const handleYearChange = (index: 0 | 1, value: string) => {
    const numValue = value === '' ? null : parseInt(value, 10);
    const newRange = [...filters.birthYearRange] as [number | null, number | null];
    newRange[index] = numValue;
    onFilterChange({ ...filters, birthYearRange: newRange });
  };

  const isYearFiltered = Boolean(filters.birthYearRange[0] || filters.birthYearRange[1]);
  const activeFiltersCount =
    (filters.gender ? 1 : 0) +
    (filters.status ? 1 : 0) +
    (isYearFiltered ? 1 : 0) +
    filters.roles.length;

  const handleClearFilters = () => {
    onFilterChange({ gender: '', status: '', birthYearRange: [null, null], roles: [] });
  };

  const panelContent = (
    <div className="filter-panel flex flex-col lg:max-h-[calc(100vh-2rem)] overflow-hidden">
      {/* Header */}
      <div className="filter-panel-header flex items-center justify-between px-4 py-3.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <SlidersHorizontal className="w-4 h-4 text-rose-500 shrink-0" />
          <h2 className="text-sm font-semibold text-white tracking-tight truncate">
            {tSidebar('title')}
          </h2>
          {activeFiltersCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 text-[11px] font-semibold rounded-full bg-white text-zinc-950 tabular-nums">
              {activeFiltersCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleClearFilters}
            disabled={activeFiltersCount === 0}
            className={`text-xs font-medium transition-colors ${
              activeFiltersCount > 0
                ? 'text-rose-400 hover:text-rose-300 cursor-pointer'
                : 'text-zinc-600 cursor-default'
            }`}
          >
            {tFilter('clearAll')}
          </button>
          <button
            type="button"
            onClick={() => setIsCollapsed(true)}
            className="hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
            title={tFilter('hideFilters')}
            aria-label={tFilter('hideFilters')}
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
          {mobileOpen && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden p-1 text-zinc-400 hover:text-white transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Filter Sections */}
      <div className="px-4 py-3 overflow-y-auto filter-scrollbar flex-1">
        {/* Role Filter */}
        <FilterSection
          title={tSidebar('roles')}
          isExpanded={expanded.roles}
          onToggle={() => setExpanded((prev) => ({ ...prev, roles: !prev.roles }))}
          activeCount={filters.roles.length}
          onClear={() => onFilterChange({ ...filters, roles: [] })}
        >
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              data-active={filters.roles.length === 0}
              onClick={() => onFilterChange({ ...filters, roles: [] })}
              className="filter-chip px-2.5 py-1 text-xs leading-tight"
            >
              {tSidebar('all')}
            </button>
            {[
              { id: 'actor', label: t('filters.roleLabels.actor') },
              { id: 'director', label: t('filters.roleLabels.director') },
              { id: 'writer', label: t('filters.roleLabels.writer') },
              { id: 'producer', label: t('filters.roleLabels.producer') },
              { id: 'crew', label: t('filters.roleLabels.crew') },
            ].map((opt) => {
              const isSelected = filters.roles.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-active={isSelected}
                  onClick={() => handleRoleToggle(opt.id)}
                  className="filter-chip px-2.5 py-1 text-xs leading-tight"
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </FilterSection>

        {/* Gender Filter */}
        <FilterSection
          title={t('filters.gender')}
          isExpanded={expanded.gender}
          onToggle={() => setExpanded((prev) => ({ ...prev, gender: !prev.gender }))}
          activeCount={filters.gender ? 1 : 0}
          onClear={() => onFilterChange({ ...filters, gender: '' })}
        >
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: '', label: tSidebar('all') },
              { id: 'Male', label: t('filters.genders.Male') },
              { id: 'Female', label: t('filters.genders.Female') },
              { id: 'Other', label: t('filters.genders.Other') },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-active={filters.gender === opt.id}
                onClick={() => onFilterChange({ ...filters, gender: opt.id })}
                className="filter-chip px-2.5 py-1 text-xs leading-tight"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </FilterSection>

        {/* Status Filter */}
        <FilterSection
          title={t('filters.status')}
          isExpanded={expanded.status}
          onToggle={() => setExpanded((prev) => ({ ...prev, status: !prev.status }))}
          activeCount={filters.status ? 1 : 0}
          onClear={() => onFilterChange({ ...filters, status: '' })}
        >
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: '', label: tSidebar('all') },
              { id: 'alive', label: t('filters.statuses.alive') },
              { id: 'deceased', label: t('filters.statuses.deceased') },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-active={filters.status === opt.id}
                onClick={() => onFilterChange({ ...filters, status: opt.id })}
                className="filter-chip px-2.5 py-1 text-xs leading-tight"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </FilterSection>

        {/* Birth Year Range Filter */}
        <FilterSection
          title={tSidebar('birthYearRange')}
          isExpanded={expanded.birthYear}
          onToggle={() => setExpanded((prev) => ({ ...prev, birthYear: !prev.birthYear }))}
          activeCount={isYearFiltered ? 1 : 0}
          onClear={() => onFilterChange({ ...filters, birthYearRange: [null, null] })}
        >
          <div className="flex items-center gap-2">
            <input
              type="number"
              placeholder={tSidebar('minYear')}
              value={filters.birthYearRange[0] || ''}
              onChange={(e) => handleYearChange(0, e.target.value)}
              className="filter-input w-full px-3 py-1.5 text-xs placeholder:text-zinc-500 tabular-nums"
            />
            <span className="text-zinc-600 text-xs shrink-0">–</span>
            <input
              type="number"
              placeholder={tSidebar('maxYear')}
              value={filters.birthYearRange[1] || ''}
              onChange={(e) => handleYearChange(1, e.target.value)}
              className="filter-input w-full px-3 py-1.5 text-xs placeholder:text-zinc-500 tabular-nums"
            />
          </div>
        </FilterSection>
      </div>
    </div>
  );

  return (
    <>
      <div className="lg:hidden px-3 pt-3 sm:px-6">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="filter-chip inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-rose-500" />
          <span>{tSidebar('title')}</span>
          {activeFiltersCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[1.125rem] h-[1.125rem] px-1 text-[10px] font-semibold rounded-full bg-white text-zinc-950 tabular-nums">
              {activeFiltersCount}
            </span>
          )}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-[300px] max-w-[85vw] h-full p-3 flex flex-col">
            <div className="flex-1 min-h-0 flex flex-col [&>.filter-panel]:h-full">
              {panelContent}
            </div>
          </div>
        </div>
      )}

      {/* Desktop Left Floating Sidebar (does not shift centered content) */}
      <div className="hidden lg:block absolute inset-y-0 left-4 z-30 pointer-events-none">
        <div className="sticky top-4 pointer-events-auto">
          {isCollapsed ? (
            <button
              type="button"
              onClick={() => setIsCollapsed(false)}
              className="filter-panel relative flex flex-col items-center justify-center gap-2.5 w-11 py-3.5 text-zinc-400 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer shadow-xl shadow-black/50"
              title={tFilter('showFilters')}
              aria-label={tFilter('showFilters')}
            >
              <PanelLeftOpen className="w-4 h-4 text-rose-500" />
              {activeFiltersCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 text-[10px] font-semibold rounded-full bg-white text-zinc-950 tabular-nums">
                  {activeFiltersCount}
                </span>
              )}
              <span
                className="text-[11px] font-medium tracking-wider uppercase text-zinc-400"
                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
              >
                {tSidebar('title')}
              </span>
            </button>
          ) : (
            <aside className="w-[276px] xl:w-[292px] shadow-2xl shadow-black/60 rounded-2xl">
              {panelContent}
            </aside>
          )}
        </div>
      </div>
    </>
  );
}
