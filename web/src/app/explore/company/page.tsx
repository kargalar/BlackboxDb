'use client';

import React, { Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { BuildingIcon } from '@/components/atoms/icons/SidebarIcons';
import { SearchBar } from '../[type]/components/SearchBar';
import { X } from 'lucide-react';
import { CompanyCard } from '@/components/molecules/CompanyCard';
import { useCompanySearch } from './hooks/useCompanySearch';
import {
  CompanySortingBar,
  type CompanySortOption,
  type SortOrder,
} from './components/CompanySortingBar';
import { CompanyFilterSidebar, type CompanyFilterState } from './components/CompanyFilterSidebar';
import { Pagination } from '../[type]/components/Pagination';
import { useTranslations } from 'next-intl';
import { useUserPreferences } from '@/hooks/useUserPreferences';
import { getExplorePage, updateExploreUrl } from '../exploreUrl';

export default function CompanyExplorePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black text-white" />}>
      <CompanyExplorePageInner />
    </Suspense>
  );
}

function CompanyExplorePageInner() {
  const searchParams = useSearchParams();
  const query = searchParams.get('q') || '';
  const searchParamsString = searchParams.toString();
  const filters = useMemo<CompanyFilterState>(() => {
    const params = new URLSearchParams(searchParamsString);
    const minYear = params.get('foundingYearMin');
    const maxYear = params.get('foundingYearMax');
    return {
      foundingYearRange: [
        minYear ? parseInt(minYear, 10) : null,
        maxYear ? parseInt(maxYear, 10) : null,
      ],
      contentVolume: params.get('contentVolume') || '',
      roles: params.getAll('role'),
    };
  }, [searchParamsString]);
  const requestedSort = searchParams.get('sortBy');
  const sortBy: CompanySortOption = ['name', 'foundingYear'].includes(requestedSort || '')
    ? (requestedSort as CompanySortOption)
    : 'contentCount';
  const requestedOrder = searchParams.get('sortOrder');
  const sortOrder: SortOrder = ['asc', 'desc', 'none'].includes(requestedOrder || '')
    ? (requestedOrder as SortOrder)
    : query
      ? 'none'
      : 'desc';

  const t = useTranslations('Explore.Company');
  const preferences = useUserPreferences();
  const itemsPerPage = (preferences?.gridColumns || 5) * (preferences?.gridRows || 4);
  const page = getExplorePage(searchParams.get('page'), itemsPerPage);

  const { items, totalPages, loading } = useCompanySearch(
    query,
    filters,
    sortBy,
    sortOrder,
    page,
    itemsPerPage
  );

  const pushToUrl = (
    newFilters: CompanyFilterState,
    newSortBy: CompanySortOption,
    newSortOrder: SortOrder
  ) => {
    const params = new URLSearchParams(window.location.search);
    params.delete('page');

    params.delete('foundingYearMin');
    params.delete('foundingYearMax');
    if (newFilters.foundingYearRange[0] !== null)
      params.set('foundingYearMin', newFilters.foundingYearRange[0].toString());
    if (newFilters.foundingYearRange[1] !== null)
      params.set('foundingYearMax', newFilters.foundingYearRange[1].toString());

    params.delete('contentVolume');
    if (newFilters.contentVolume) params.set('contentVolume', newFilters.contentVolume);

    params.delete('role');
    if (newFilters.roles && newFilters.roles.length > 0) {
      newFilters.roles.forEach((role) => params.append('role', role));
    }

    params.set('sortBy', newSortBy);
    params.set('sortOrder', newSortOrder);

    updateExploreUrl(params);
  };

  const updateFilters = (newFilters: CompanyFilterState) => {
    pushToUrl(newFilters, sortBy, sortOrder);
  };

  const updateSort = (sort: CompanySortOption, order: SortOrder) => {
    pushToUrl(filters, sort, order);
  };

  const getActiveFilters = () => {
    const active = [];
    if (filters.foundingYearRange[0] !== null || filters.foundingYearRange[1] !== null) {
      const min = filters.foundingYearRange[0] || '...';
      const max = filters.foundingYearRange[1] || '...';
      active.push({ id: 'foundingYear', label: `${t('filters.foundingYear')}: ${min} - ${max}` });
    }
    if (filters.contentVolume) {
      active.push({
        id: 'contentVolume',
        label: `${t('filters.contentVolume')}: ${t(`filters.volumes.${filters.contentVolume}`, { fallback: filters.contentVolume })}`,
      });
    }
    if (filters.roles.length > 0) {
      const roleLabels = filters.roles
        .map((r) => t(`filters.roleLabels.${r}`, { fallback: r }))
        .join(', ');
      active.push({ id: 'roles', label: `${t('filters.roles')}: ${roleLabels}` });
    }
    return active;
  };

  const removeFilter = (id: string) => {
    if (id === 'foundingYear') updateFilters({ ...filters, foundingYearRange: [null, null] });
    if (id === 'contentVolume') updateFilters({ ...filters, contentVolume: '' });
    if (id === 'roles') updateFilters({ ...filters, roles: [] });
  };

  const clearAllFilters = () => {
    updateFilters({ foundingYearRange: [null, null], contentVolume: '', roles: [] });
  };

  const activeFilters = getActiveFilters();

  return (
    <div className="min-h-screen bg-[var(--surface-page)] text-white flex flex-col">
      {/* Header */}
      <div className="px-4 py-4 sm:px-6">
        <div className="max-w-[1920px] mx-auto">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <span className="text-zinc-300">
                <BuildingIcon className="w-7 h-7" />
              </span>
              <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
              {!loading && (
                <span className="text-sm text-zinc-400 ml-1">
                  ({items.length} {t('results')})
                </span>
              )}
            </div>
            <div className="flex-1 min-w-[200px]">
              <SearchBar placeholder={t('searchPlaceholder')} />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content: Centered Grid + Floating Left Sidebar */}
      <div className="relative flex-1 w-full pb-8">
        {/* Left Filter Sidebar */}
        <CompanyFilterSidebar filters={filters} onFilterChange={updateFilters} />

        {/* Content Grid Area (Centered independently of filter panel) */}
        <div className="w-full max-w-[1600px] mx-auto px-3 py-4 sm:px-6 lg:py-2">
          <div className="mb-5 flex w-full justify-center">
            <div className="max-w-full">
              <CompanySortingBar
                currentSort={sortBy}
                currentOrder={sortOrder}
                onSortChange={(sort, order) => {
                  updateSort(sort, order);
                }}
              />
            </div>
          </div>

          {activeFilters.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-5 px-3.5 py-2.5 bg-white/[0.03] rounded-xl border border-white/[0.07]">
              <span className="text-xs text-zinc-400 mr-1">{t('activeFilters')}</span>
              {activeFilters.map((filter) => (
                <span
                  key={filter.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-white/10 text-zinc-100"
                >
                  {filter.label}
                  <button
                    onClick={() => removeFilter(filter.id)}
                    className="hover:bg-white/15 p-0.5 rounded transition-colors"
                    aria-label={t('removeFilter', { filter: filter.label })}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <button
                onClick={clearAllFilters}
                className="text-xs text-rose-400 hover:text-rose-300 ml-2 transition-colors"
              >
                {t('clearAll')}
              </button>
            </div>
          )}

          {loading ? (
            <div className={`grid ${preferences.gridClassName} gap-6`}>
              {[...Array(Math.max(1, itemsPerPage))].map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="bg-zinc-900 aspect-square rounded-lg mb-2"></div>
                  <div className="bg-zinc-900 h-4 w-3/4 rounded mb-1"></div>
                  <div className="bg-zinc-900 h-3 w-1/2 rounded"></div>
                </div>
              ))}
            </div>
          ) : items.length > 0 ? (
            <>
              <div className={`grid ${preferences.gridClassName} gap-6`}>
                {items.map((company) => (
                  <CompanyCard key={company.id} company={company} />
                ))}
              </div>

              <div className="mt-8 mb-4 border-t border-white/[0.06] pt-8">
                <Pagination currentPage={page} totalPages={totalPages} />
              </div>
            </>
          ) : (
            <div className="text-center py-20">
              <div className="w-16 h-16 bg-white/5 text-zinc-400 rounded-full flex items-center justify-center mx-auto mb-5">
                <BuildingIcon className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-semibold text-white mb-2">{t('notFound')}</h2>
              <p className="text-sm text-zinc-400 max-w-md mx-auto">{t('notFoundDesc')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
