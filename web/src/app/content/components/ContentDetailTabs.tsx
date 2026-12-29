'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ContentPerson, UnifiedContent } from '@/types/unified-content';
import { AboutTabPanel } from './AboutTabPanel';
import { CastCrewTabPanel } from './CastCrewTabPanel';
import { TrailersPhotosTabPanel } from './TrailersPhotosTabPanel';
import ContentComments from './ContentComments';
import ContentDiscussions from './ContentDiscussions';
import { ContentBoardGameGuide } from './ContentBoardGameGuide';
import { ContentSetlistTab } from './ContentSetlistTab';

export type DetailSectionTab =
  | 'about'
  | 'cast-crew'
  | 'comments-reviews'
  | 'trailers-photos'
  | 'how-to-play'
  | 'setlist';

interface ContentDetailTabsProps {
  content: UnifiedContent;
  type: string;
  id: string;
  genres: Array<{ id: number; name: string }>;
  cast: ContentPerson[];
  crew: ContentPerson[];
  isConsumed: boolean;
  seasons?: Array<{
    seasonNumber: number;
    name: string;
    episodes?: Array<{ episodeNumber: number; name: string }>;
  }>;
  commentsCount: number;
  discussionsCount: number;
  activeTab?: DetailSectionTab;
  onTabChange?: (tab: DetailSectionTab) => void;
  getPublishers: () => { id: string; name: string; logoUrl?: string | null }[];
  getDevelopers: () => { id: string; name: string; logoUrl?: string | null }[];
  getProductionCompanies: () => { id: string; name: string; logoUrl?: string | null }[];
  getNetworks: () => any[];
  formatDate: (dateString: string) => string;
  formatCurrency: (amount: number) => string;
  formatRuntime: (minutes: number | null) => string;
  getLanguageName: (code: string) => string;
}

export const ContentDetailTabs: React.FC<ContentDetailTabsProps> = ({
  content,
  type,
  id,
  genres,
  cast,
  crew,
  isConsumed,
  seasons,
  commentsCount,
  discussionsCount,
  activeTab: controlledTab,
  onTabChange,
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
  const tBoardGames = useTranslations('BoardGames');
  const tConcerts = useTranslations('Concerts');

  const [internalTab, setInternalTab] = useState<DetailSectionTab>('about');
  const [communityMode, setCommunityMode] = useState<'comments' | 'discussions'>('comments');

  const currentTab = controlledTab ?? internalTab;
  const setTab = (tab: DetailSectionTab) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };

  const isBoardGame = content.contentType?.slug === 'board-game';
  const hasSetlist = type === 'concert' && (content.setlist?.length ?? 0) > 0;
  const hasCastOrCrew = cast.length > 0 || crew.length > 0;
  const showCastCrewTab =
    type === 'movie' ||
    type === 'tv' ||
    type === 'concert' ||
    type === 'theater' ||
    hasCastOrCrew;
  const showTrailersPhotosTab = type !== 'book';

  const tabs: Array<{ id: DetailSectionTab; label: string; enabled: boolean }> = [
    { id: 'about', label: t('tabs.about'), enabled: true },
    { id: 'cast-crew', label: t('tabs.castAndCrew'), enabled: showCastCrewTab },
    { id: 'comments-reviews', label: t('tabs.commentsAndReviews'), enabled: true },
    { id: 'trailers-photos', label: t('tabs.trailersAndPhotos'), enabled: showTrailersPhotosTab },
    { id: 'how-to-play', label: tBoardGames('howToPlay'), enabled: isBoardGame },
    { id: 'setlist', label: tConcerts('setlist.title'), enabled: hasSetlist },
  ];

  const visibleTabs = tabs.filter((tab) => tab.enabled);

  return (
    <section id="content-detail-tabs-section" className="mb-8">
      {/* Pill Tab Bar */}
      <div
        role="tablist"
        aria-label={t('tabs.about')}
        className="flex flex-wrap items-center gap-2 mb-4"
      >
        {visibleTabs.map((tab) => {
          const isActive = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setTab(tab.id)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all cursor-pointer border ${
                isActive
                  ? 'bg-[#574e38]/80 text-[#f5e7c1] border-[#968352]/40 shadow-sm'
                  : 'bg-[#1b1b1f] text-zinc-300 border-white/[0.06] hover:bg-[#242429] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Panel Card */}
      <div
        role="tabpanel"
        className="rounded-2xl bg-[#141417]/95 border border-white/[0.07] p-5 sm:p-6 shadow-xl"
      >
        {currentTab === 'about' && (
          <AboutTabPanel
            content={content}
            type={type}
            genres={genres}
            cast={cast}
            crew={crew}
            getPublishers={getPublishers}
            getDevelopers={getDevelopers}
            getProductionCompanies={getProductionCompanies}
            getNetworks={getNetworks}
            formatDate={formatDate}
            formatCurrency={formatCurrency}
            formatRuntime={formatRuntime}
            getLanguageName={getLanguageName}
          />
        )}

        {currentTab === 'cast-crew' && (
          <CastCrewTabPanel cast={cast} crew={crew} />
        )}

        {currentTab === 'comments-reviews' && (
          <div>
            {communityMode === 'comments' ? (
              <ContentComments
                contentId={id}
                isConsumed={isConsumed}
                onSwitchTab={() => setCommunityMode('discussions')}
                discussionsCount={discussionsCount}
              />
            ) : (
              <ContentDiscussions
                contentId={id}
                onSwitchTab={() => setCommunityMode('comments')}
                commentsCount={commentsCount}
              />
            )}
          </div>
        )}

        {currentTab === 'trailers-photos' && (
          <TrailersPhotosTabPanel
            content={content}
            isWatched={isConsumed}
            seasons={seasons}
          />
        )}

        {currentTab === 'how-to-play' && isBoardGame && (
          <ContentBoardGameGuide content={content} />
        )}

        {currentTab === 'setlist' && hasSetlist && content.setlist && (
          <ContentSetlistTab setlist={content.setlist} />
        )}
      </div>
    </section>
  );
};

export default ContentDetailTabs;
