'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { ContentCompany, ContentPerson } from '@/types/unified-content';
import { useTranslations } from 'next-intl';
import { ContentCompanyRow } from './ContentCompanyRow';

const INITIAL_SHOW_COUNT = 10;

interface ContentProductionTabProps {
  type: string;
  crew: ContentPerson[];
  companies?: ContentCompany[];
  getProductionCompanies: () => { id: string; name: string; logoUrl?: string | null }[];
  getCreators: () => any[];
  getProductionCountries: () => any[];
}

export const ContentProductionTab: React.FC<ContentProductionTabProps> = ({
  type,
  crew,
  companies = [],
  getProductionCompanies,
  getCreators,
  getProductionCountries,
}) => {
  const t = useTranslations('ContentProductionTab');
  const tConcerts = useTranslations('Concerts');
  const tTheaters = useTranslations('Theaters');
  const [showAllOtherCrew, setShowAllOtherCrew] = useState(false);

  const companiesByRole = (roleId: number) =>
    companies
      .filter((c) => c.companyRoleId === roleId && c.company)
      .map((c) => ({
        id: c.companyId.toString(),
        name: c.company.name,
        logoUrl: c.company.logoUrl,
      }));
  const organizerCompanies = type === 'concert' ? companiesByRole(7) : [];
  const theaterCompanies = type === 'theater' ? companiesByRole(8) : [];
  const venueCompanies = type === 'concert' || type === 'theater' ? companiesByRole(9) : [];

  const hasRole = (person: ContentPerson, role: string) =>
    person.role?.toLowerCase() === role.toLowerCase();

  const filterByRole = (people: ContentPerson[], role: string) =>
    people.filter((p) => hasRole(p, role));

  const filterExcludeRoles = (people: ContentPerson[], excludeRoles: string[]) =>
    people.filter((p) => !excludeRoles.some((role) => hasRole(p, role)));

  return (
    <div>
      <h3 className="text-lg font-medium text-gray-200 mb-4">{t('title')}</h3>
      <div className="space-y-4">
        <ContentCompanyRow label={t('productionCompany')} companies={getProductionCompanies()} />
        {organizerCompanies.length > 0 && (
          <ContentCompanyRow label={tConcerts('organizers')} companies={organizerCompanies} />
        )}
        {theaterCompanies.length > 0 && (
          <ContentCompanyRow label={tTheaters('theaterCompanies')} companies={theaterCompanies} />
        )}
        {venueCompanies.length > 0 && (
          <ContentCompanyRow label={tConcerts('venueCompanies')} companies={venueCompanies} />
        )}

        {/* Directors */}
        {(type === 'movie' || type === 'tv' || type === 'theater') &&
          filterByRole(crew, 'director').length > 0 && (
          <div>
            <span className="text-gray-400">{t('director')}</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {filterByRole(crew, 'director').map((member) => (
                <Link
                  key={member.id}
                  href={`/person/${member.personId}` as any}
                  className="bg-gray-700 px-2 py-1 rounded text-sm hover:bg-gray-600 transition-colors"
                >
                  {member.person.name}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Playwrights / Writers */}
        {(type === 'movie' || type === 'tv' || type === 'theater') &&
          (filterByRole(crew, 'writer').length > 0 ||
            filterByRole(crew, 'playwright').length > 0) && (
          <div>
            <span className="text-gray-400">
              {type === 'theater' && filterByRole(crew, 'playwright').length > 0
                ? tTheaters('playwright')
                : t('writer')}
            </span>
            <div className="flex flex-wrap gap-2 mt-1">
              {[...filterByRole(crew, 'playwright'), ...filterByRole(crew, 'writer')].map(
                (member) => (
                  <Link
                    key={member.id}
                    href={`/person/${member.personId}` as any}
                    className="bg-gray-700 px-2 py-1 rounded text-sm hover:bg-gray-600 transition-colors"
                  >
                    {member.person.name}
                  </Link>
                )
              )}
            </div>
          </div>
        )}

        {/* Creators for TV */}
        {type === 'tv' && getCreators().length > 0 && (
          <div>
            <span className="text-gray-400">{t('creator')}</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {getCreators().map((creator) => (
                <span key={creator.id} className="bg-gray-700 px-2 py-1 rounded text-sm">
                  {creator.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Crew Members */}
        {crew.length > 0 && (
          <div className="space-y-3">
            {filterByRole(crew, 'cinematographer').length > 0 && (
              <div>
                <span className="text-gray-400">{t('cinematographer')}</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {filterByRole(crew, 'cinematographer').map((member) => (
                    <Link
                      key={member.id}
                      href={`/person/${member.personId}` as any}
                      className="bg-gray-700 px-2 py-1 rounded text-sm hover:bg-gray-600 transition-colors"
                    >
                      {member.person.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {filterByRole(crew, 'composer').length > 0 && (
              <div>
                <span className="text-gray-400">{t('composer')}</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {filterByRole(crew, 'composer').map((member) => (
                    <Link
                      key={member.id}
                      href={`/person/${member.personId}`}
                      className="bg-gray-700 px-2 py-1 rounded text-sm hover:bg-gray-600 transition-colors"
                    >
                      {member.person.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {filterByRole(crew, 'producer').length > 0 && (
              <div>
                <span className="text-gray-400">{t('producer')}</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {filterByRole(crew, 'producer').map((member) => (
                    <Link
                      key={member.id}
                      href={`/person/${member.personId}`}
                      className="bg-gray-700 px-2 py-1 rounded text-sm hover:bg-gray-600 transition-colors"
                    >
                      {member.person.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {filterByRole(crew, 'editor').length > 0 && (
              <div>
                <span className="text-gray-400">{t('editor')}</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {filterByRole(crew, 'editor').map((member) => (
                    <Link
                      key={member.id}
                      href={`/person/${member.personId}`}
                      className="bg-gray-700 px-2 py-1 rounded text-sm hover:bg-gray-600 transition-colors"
                    >
                      {member.person.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {filterExcludeRoles(crew, [
              'cinematographer',
              'composer',
              'producer',
              'editor',
              'director',
              'writer',
              'playwright',
            ]).length > 0 && (
              <div>
                <span className="text-gray-400">{t('otherCrew')}</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {(() => {
                    const otherCrew = filterExcludeRoles(crew, [
                      'cinematographer',
                      'composer',
                      'producer',
                      'editor',
                      'director',
                      'writer',
                      'playwright',
                    ]);
                    const visibleCrew = showAllOtherCrew
                      ? otherCrew
                      : otherCrew.slice(0, INITIAL_SHOW_COUNT);
                    return (
                      <>
                        {visibleCrew.map((member) => (
                          <Link
                            key={member.id}
                            href={`/person/${member.personId}` as any}
                            className="bg-gray-700 px-2 py-1 rounded text-sm hover:bg-gray-600 transition-colors"
                            title={member.role}
                          >
                            {member.person.name} ({member.job || member.role})
                          </Link>
                        ))}
                        {otherCrew.length > INITIAL_SHOW_COUNT && (
                          <button
                            onClick={() => setShowAllOtherCrew(!showAllOtherCrew)}
                            className="px-3 py-1 rounded text-sm bg-violet-600/20 text-violet-300 hover:bg-violet-600/40 transition-colors border border-violet-500/30"
                          >
                            {showAllOtherCrew
                              ? t('showLess')
                              : t('showMore', { count: otherCrew.length - INITIAL_SHOW_COUNT })}
                          </button>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Production Countries */}
        {getProductionCountries().length > 0 && (
          <div>
            <span className="text-gray-400">{t('country')}</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {getProductionCountries().map((country) => (
                <span key={country.iso_3166_1} className="bg-gray-700 px-2 py-1 rounded text-sm">
                  {country.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ContentProductionTab;
