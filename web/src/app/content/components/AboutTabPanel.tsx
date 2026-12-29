'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Route } from 'next';
import { ExternalLink, Trophy } from 'lucide-react';
import { useTranslations, useLocale } from 'next-intl';
import type { ContentPerson, UnifiedContent } from '@/types/unified-content';
import AgeRatingBadge from '@/components/atoms/AgeRatingBadge';
import { ContentDetailTab } from './ContentDetailTab';
import { ContentAlbumDetails } from './ContentAlbumMetadata';

interface AboutTabPanelProps {
  content: UnifiedContent;
  type: string;
  genres: Array<{ id: number; name: string }>;
  cast: ContentPerson[];
  crew: ContentPerson[];
  getPublishers: () => { id: string; name: string; logoUrl?: string | null }[];
  getDevelopers: () => { id: string; name: string; logoUrl?: string | null }[];
  getProductionCompanies: () => { id: string; name: string; logoUrl?: string | null }[];
  getNetworks: () => any[];
  formatDate: (dateString: string) => string;
  formatCurrency: (amount: number) => string;
  formatRuntime: (minutes: number | null) => string;
  getLanguageName: (code: string) => string;
}

function formatCompactBudget(amount: number, locale: string): string {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  if (amount >= 1_000_000_000) {
    const val = (amount / 1_000_000_000).toFixed(1).replace(/\.0$/, '');
    return locale.startsWith('tr') ? `$${val} milyar` : `$${val} billion`;
  }
  if (amount >= 1_000_000) {
    const val = (amount / 1_000_000).toFixed(1).replace(/\.0$/, '');
    return locale.startsWith('tr') ? `$${val} milyon` : `$${val} million`;
  }
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatCompactVotes(votes: number): string {
  if (votes >= 1_000_000) return `${(votes / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (votes >= 1_000) return `${Math.round(votes / 1_000)}K`;
  return String(votes);
}

function dedupePeople(people: ContentPerson[]): ContentPerson[] {
  const seen = new Set<string>();
  const out: ContentPerson[] = [];
  for (const p of people) {
    const key = String(p.personId || p.person?.name || p.id);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}

export const AboutTabPanel: React.FC<AboutTabPanelProps> = ({
  content,
  type,
  genres,
  cast,
  crew,
  getPublishers,
  getDevelopers,
  getProductionCompanies,
  getNetworks,
  formatDate,
  formatCurrency,
  formatRuntime,
  getLanguageName,
}) => {
  const t = useTranslations('ContentAbout');
  const locale = useLocale();
  const [showAllSubtitles, setShowAllSubtitles] = useState(false);

  const album = type === 'music' ? content.musicAlbum : null;
  if (album) {
    return (
      <ContentAlbumDetails
        key={content.id}
        album={album}
        contentId={content.id}
        title={content.title}
        rank={content.musicChartRank}
        hasDescription={Boolean(content.description)}
      />
    );
  }

  const isMovieOrTv = type === 'movie' || type === 'tv';

  // For non-movie/tv types (game, book, board-game, concert, theater), keep the rich existing detail layout
  if (!isMovieOrTv) {
    return (
      <ContentDetailTab
        content={content}
        type={type}
        genres={genres}
        crew={crew}
        getPublishers={getPublishers}
        getDevelopers={getDevelopers}
        getProductionCompanies={getProductionCompanies}
        getNetworks={getNetworks}
        formatDate={formatDate}
        formatCurrency={formatCurrency}
        getLanguageName={getLanguageName}
      />
    );
  }

  const directors = dedupePeople(
    crew.filter(
      (p) =>
        p.role?.toLowerCase() === 'director' ||
        p.job?.toLowerCase() === 'director'
    )
  );
  const writers = dedupePeople(
    crew.filter((p) => {
      const role = (p.role || '').toLowerCase();
      const job = (p.job || '').toLowerCase();
      return (
        role === 'writer' ||
        role === 'screenplay' ||
        job.includes('writer') ||
        job.includes('screenplay') ||
        job === 'story'
      );
    })
  );
  const starring = dedupePeople(
    [...cast].sort((a, b) => (a.creditOrder ?? 9999) - (b.creditOrder ?? 9999))
  ).slice(0, 4);

  const studios = getProductionCompanies();
  const releaseDateStr = type === 'tv' ? content.firstAirDate : content.releaseDate;
  const releaseYear = releaseDateStr ? releaseDateStr.slice(0, 4) : '';
  const budgetNum = content.budget ? Number(content.budget) : 0;
  const revenueNum = content.revenue ? Number(content.revenue) : 0;

  const primaryLanguage = (() => {
    const first = content.languages?.[0];
    if (!first) return content.language ? getLanguageName(content.language) : '';
    const raw = typeof first === 'string' ? first : first.language?.name || '';
    return raw ? getLanguageName(raw) : '';
  })();

  const subtitleLanguages = (content.subtitleLanguages ?? []).filter(Boolean);
  const visibleSubtitles = showAllSubtitles
    ? subtitleLanguages
    : subtitleLanguages.slice(0, 2);
  const remainingSubtitlesCount = Math.max(0, subtitleLanguages.length - 2);

  const countries = (content.productionCountries ?? []).filter(Boolean);
  const watchProviders = content.watchProviders;
  const providersList = watchProviders?.providers ?? [];

  const awards = (content.awards ?? []).filter(Boolean);
  const topics = content.themes ?? [];

  const imdbUrl = content.imdbId
    ? `https://www.imdb.com/title/${content.imdbId}/`
    : null;
  const tmdbUrl = content.tmdbId
    ? `https://www.themoviedb.org/${type === 'tv' ? 'tv' : 'movie'}/${content.tmdbId}`
    : null;
  const wikidataUrl = content.wikidataId
    ? `https://www.wikidata.org/wiki/${content.wikidataId}`
    : null;
  const hasExternalLinks = Boolean(imdbUrl || tmdbUrl || wikidataUrl);

  const posterUrl = content.posterUrl;

  return (
    <div className="flex flex-col md:flex-row gap-6 lg:gap-8">
      {/* Left Poster */}
      {posterUrl && (
        <div className="hidden md:block w-[180px] lg:w-[205px] shrink-0">
          <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-white/10 shadow-xl bg-white/5">
            <Image
              src={posterUrl}
              alt={content.title}
              fill
              sizes="210px"
              className="object-cover"
            />
          </div>
        </div>
      )}

      {/* Right Metadata Grid */}
      <div className="flex-1 min-w-0 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5">
          {/* Directed by */}
          {directors.length > 0 && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">{t('directedBy')}</div>
              <div className="flex flex-wrap gap-x-1.5 gap-y-0.5 text-[15px] font-semibold text-[#e7cf85]">
                {directors.map((person, idx) => (
                  <React.Fragment key={person.id}>
                    <Link
                      href={`/person/${person.personId}` as Route}
                      className="hover:underline"
                    >
                      {person.person.name}
                    </Link>
                    {idx < directors.length - 1 && <span className="text-zinc-500">,</span>}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {/* Written by */}
          {writers.length > 0 && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">{t('writtenBy')}</div>
              <div className="flex flex-wrap gap-x-1.5 gap-y-0.5 text-sm font-medium text-[#e5d5a7]">
                {writers.slice(0, 5).map((person, idx) => (
                  <React.Fragment key={person.id}>
                    <Link
                      href={`/person/${person.personId}` as Route}
                      className="hover:underline"
                    >
                      {person.person.name}
                    </Link>
                    {idx < Math.min(writers.length, 5) - 1 && (
                      <span className="text-zinc-500">,</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {/* Starring */}
          {starring.length > 0 && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">{t('starring')}</div>
              <div className="flex flex-wrap gap-x-1.5 gap-y-0.5 text-sm font-medium text-[#e5d5a7]">
                {starring.map((person, idx) => (
                  <React.Fragment key={person.id}>
                    <Link
                      href={`/person/${person.personId}` as Route}
                      className="hover:underline"
                    >
                      {person.person.name}
                    </Link>
                    {idx < starring.length - 1 && <span className="text-zinc-500">,</span>}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {/* IMDb rating (or TMDB fallback) */}
          {(content.imdbRating || content.tmdbRating) && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">
                {content.imdbRating ? t('imdbRating') : 'TMDB'}
              </div>
              <div className="flex items-center gap-2">
                {content.imdbRating ? (
                  <>
                    <span className="inline-flex items-center rounded bg-[#f5c518] px-1.5 py-0.5 text-[11px] font-black leading-none text-black tracking-tight">
                      IMDb
                    </span>
                    <span className="text-sm font-bold text-white">
                      {content.imdbRating.toFixed(1)}
                    </span>
                    {content.imdbVotes && content.imdbVotes > 0 && (
                      <span className="text-xs text-zinc-400">
                        {t('votes', { count: formatCompactVotes(content.imdbVotes) })}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <span className="inline-flex items-center rounded bg-[#01b4e4] px-1.5 py-0.5 text-[11px] font-black leading-none text-black tracking-tight">
                      TMDB
                    </span>
                    <span className="text-sm font-bold text-white">
                      {Number(content.tmdbRating).toFixed(1)}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Released */}
          {releaseYear && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">{t('released')}</div>
              <div
                className="text-sm font-medium text-zinc-100"
                title={releaseDateStr ? formatDate(releaseDateStr) : undefined}
              >
                {releaseYear}
              </div>
            </div>
          )}

          {/* Runtime */}
          {content.runtime && content.runtime > 0 && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">{t('runtime')}</div>
              <div className="text-sm font-medium text-zinc-100">
                {formatRuntime(content.runtime)}
              </div>
            </div>
          )}

          {/* Budget */}
          {type === 'movie' && budgetNum > 0 && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">{t('budget')}</div>
              <div
                className="text-sm font-medium text-zinc-100"
                title={formatCurrency(budgetNum)}
              >
                {formatCompactBudget(budgetNum, locale)}
              </div>
            </div>
          )}

          {/* Revenue (if available) */}
          {type === 'movie' && revenueNum > 0 && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">{t('revenue')}</div>
              <div
                className="text-sm font-medium text-zinc-100"
                title={formatCurrency(revenueNum)}
              >
                {formatCompactBudget(revenueNum, locale)}
              </div>
            </div>
          )}

          {/* Studios */}
          {studios.length > 0 && (
            <div className={revenueNum > 0 ? '' : 'sm:col-span-2'}>
              <div className="text-xs text-zinc-400 mb-1.5">{t('studios')}</div>
              <div className="flex flex-wrap gap-1.5">
                {studios.slice(0, 6).map((studio) => (
                  <Link
                    key={studio.id}
                    href={`/company/${studio.id}` as Route}
                    className="rounded-md bg-white/[0.06] border border-white/[0.08] px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-white/[0.14] hover:text-white transition-colors"
                  >
                    {studio.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Genre */}
          {genres.length > 0 && (
            <div>
              <div className="text-xs text-zinc-400 mb-1.5">{t('genre')}</div>
              <div className="flex flex-wrap gap-1.5">
                {genres.map((genre) => (
                  <Link
                    key={genre.id}
                    href={`/explore/${type}?genre=${genre.id}` as Route}
                    className="rounded-md bg-white/[0.06] border border-white/[0.08] px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-white/[0.14] hover:text-white transition-colors"
                  >
                    {genre.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Countries */}
          {countries.length > 0 && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">{t('countries')}</div>
              <div className="text-sm font-medium text-zinc-100">
                {countries.join(', ')}
              </div>
            </div>
          )}

          {/* Language */}
          {primaryLanguage && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">{t('language')}</div>
              <div className="text-sm font-medium text-zinc-100">{primaryLanguage}</div>
            </div>
          )}

          {/* Subtitles */}
          {subtitleLanguages.length > 0 && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">{t('subtitles')}</div>
              <div className="text-sm font-medium text-zinc-100 leading-relaxed">
                {visibleSubtitles.join(', ')}
                {remainingSubtitlesCount > 0 && (
                  <>
                    {' '}
                    <button
                      type="button"
                      onClick={() => setShowAllSubtitles((prev) => !prev)}
                      className="text-[#e7cf85] hover:underline font-medium cursor-pointer"
                    >
                      {showAllSubtitles
                        ? t('showLess')
                        : t('andMore', { count: remainingSubtitlesCount })}
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Stream on */}
          {providersList.length > 0 && (
            <div>
              <div className="text-xs text-zinc-400 mb-1.5">{t('streamOn')}</div>
              <div className="flex flex-wrap items-center gap-2">
                {providersList.slice(0, 5).map((provider) => (
                  <a
                    key={provider.providerId}
                    href={watchProviders?.link || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={provider.providerName}
                    className="relative w-7 h-7 rounded-md overflow-hidden border border-white/15 bg-black/40 hover:scale-105 transition-transform"
                  >
                    {provider.logoPath ? (
                      <Image
                        src={provider.logoPath}
                        alt={provider.providerName}
                        fill
                        sizes="28px"
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <span className="flex items-center justify-center w-full h-full text-[10px] font-bold text-zinc-200">
                        {provider.providerName.slice(0, 2)}
                      </span>
                    )}
                  </a>
                ))}
                {watchProviders?.link && (
                  <a
                    href={watchProviders.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors ml-0.5"
                  >
                    JustWatch
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Original title */}
          {content.originalTitle && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">{t('originalTitle')}</div>
              <div className="text-sm font-medium text-zinc-100">
                {content.originalTitle}
              </div>
            </div>
          )}

          {/* Awards */}
          {awards.length > 0 && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">{t('awards')}</div>
              <div className="flex items-center gap-1.5 text-sm font-medium text-zinc-100">
                <Trophy className="w-4 h-4 text-[#e7cf85] shrink-0" aria-hidden="true" />
                <span>{awards.join(' · ')}</span>
              </div>
            </div>
          )}

          {/* Better rated than */}
          {typeof content.betterRatedThan === 'number' && content.betterRatedThan > 0 && (
            <div>
              <div className="text-xs text-zinc-400 mb-1">{t('betterRatedThan')}</div>
              <div className="text-sm font-medium text-zinc-200">
                <span className="text-[#e7cf85] font-bold">
                  {content.betterRatedThan}%
                </span>{' '}
                {type === 'tv' ? t('ofSeries') : t('ofFilms')}
              </div>
            </div>
          )}

          {/* Age Rating */}
          {content.ageRating && (
            <div>
              <div className="text-xs text-zinc-400 mb-1.5">{t('ageRating')}</div>
              <Link
                href={`/explore/${type}?ageRating=${content.ageRating.id}` as Route}
                className="inline-block"
              >
                <AgeRatingBadge rating={content.ageRating} />
              </Link>
            </div>
          )}
        </div>

        {/* Topics (Keywords / Themes) */}
        {topics.length > 0 && (
          <div>
            <div className="text-xs text-zinc-400 mb-2">{t('topics')}</div>
            <div className="flex flex-wrap gap-1.5">
              {topics.map((topic) => (
                <Link
                  key={topic.id}
                  href={`/explore/${type}?theme=${topic.id}` as Route}
                  className="rounded-md bg-white/[0.06] border border-white/[0.08] px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-white/[0.14] hover:text-white transition-colors"
                >
                  {topic.name}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Moods (if any) */}
        {content.moods && content.moods.length > 0 && (
          <div>
            <div className="text-xs text-zinc-400 mb-2">{t('moods')}</div>
            <div className="flex flex-wrap gap-1.5">
              {content.moods.map((mood) => (
                <Link
                  key={mood.id}
                  href={`/explore/${type}?mood=${mood.id}` as Route}
                  className="rounded-md bg-pink-950/40 border border-pink-500/30 px-2.5 py-1 text-xs font-medium text-pink-200 hover:bg-pink-900/50 transition-colors"
                >
                  {mood.name}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Links */}
        {hasExternalLinks && (
          <div>
            <div className="text-xs text-zinc-400 mb-2">{t('links')}</div>
            <div className="flex flex-wrap gap-2">
              {imdbUrl && (
                <a
                  href={imdbUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md bg-white/[0.06] border border-white/[0.08] px-3 py-1 text-xs font-medium text-zinc-200 hover:bg-white/[0.14] hover:text-white transition-colors"
                >
                  IMDb
                  <ExternalLink className="w-3 h-3 opacity-60" aria-hidden="true" />
                </a>
              )}
              {tmdbUrl && (
                <a
                  href={tmdbUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md bg-white/[0.06] border border-white/[0.08] px-3 py-1 text-xs font-medium text-zinc-200 hover:bg-white/[0.14] hover:text-white transition-colors"
                >
                  TMDB
                  <ExternalLink className="w-3 h-3 opacity-60" aria-hidden="true" />
                </a>
              )}
              {wikidataUrl && (
                <a
                  href={wikidataUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md bg-white/[0.06] border border-white/[0.08] px-3 py-1 text-xs font-medium text-zinc-200 hover:bg-white/[0.14] hover:text-white transition-colors"
                >
                  Wikidata
                  <ExternalLink className="w-3 h-3 opacity-60" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AboutTabPanel;
