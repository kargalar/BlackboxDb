import { useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import type { ContentType, HomeTabProps, ProfileContentTabName } from './HomeTabTypes';
import type { Content } from '@/types/content';
import { useHomeTabState } from './hooks/useHomeTabState';
import ActivitySection from './components/ActivitySection';
import ContinuingContentSection from './components/ContinuingContentSection';
import FeaturedContentSection from './components/FeaturedContentSection';
import RecentReviewsSection from './components/RecentReviewsSection';
import { StatsHeatmapSection } from './components/StatsHeatmapSection';
import { RecentActivityList } from './components/RecentActivityList';
import { FavoritePeopleSection } from './components/FavoritePeopleSection';
import { useTranslations } from 'next-intl';
import { useGlobalSettings } from '@/contexts/GlobalSettingsContext';

const FeaturedContentDialog = dynamic(() => import('./components/FeaturedContentDialog'));
const AddToListModal = dynamic(() => import('@/components/organisms/AddToListModal'));
const EMPTY_CARDS: Content[] = [];

type ContinuingHomeItem = {
  content: any;
  contentType: ContentType;
  tabName: ProfileContentTabName;
};

const CONTENT_TYPE_BY_SLUG: Record<
  ContentType,
  {
    contentType: ContentType;
    tabName: ProfileContentTabName;
  }
> = {
  movie: { contentType: 'movie', tabName: 'Movies' },
  tv: { contentType: 'tv', tabName: 'TV' },
  game: { contentType: 'game', tabName: 'Games' },
  book: { contentType: 'book', tabName: 'Books' },
  'board-game': { contentType: 'board-game', tabName: 'BoardGames' },
  music: { contentType: 'music', tabName: 'Music' },
  concert: { contentType: 'concert', tabName: 'Concerts' },
  theater: { contentType: 'theater', tabName: 'Theater' },
};

const CONTENT_TYPE_BY_ID: Record<
  number,
  {
    contentType: ContentType;
    tabName: ProfileContentTabName;
  }
> = {
  1: CONTENT_TYPE_BY_SLUG.movie,
  2: CONTENT_TYPE_BY_SLUG.tv,
  3: CONTENT_TYPE_BY_SLUG.game,
  4: CONTENT_TYPE_BY_SLUG.book,
  5: CONTENT_TYPE_BY_SLUG.music,
};

function resolveContentTypeMeta(content: any) {
  const slug = content?.contentType?.slug?.toLowerCase();
  if (slug && slug in CONTENT_TYPE_BY_SLUG) {
    return CONTENT_TYPE_BY_SLUG[slug as ContentType];
  }
  const name = content?.contentType?.name?.toLowerCase();
  if (name && name in CONTENT_TYPE_BY_SLUG) {
    return CONTENT_TYPE_BY_SLUG[name as ContentType];
  }
  const id = content?.contentType?.id ?? content?.contentTypeId;
  return typeof id === 'number' ? CONTENT_TYPE_BY_ID[id] : undefined;
}

const getContinuingFlag = (item: any) => Boolean(item?.isContinuing ?? item?.is_continuing);

const getItemSortTimestamp = (item: any) => {
  const rawDate =
    item?.userDate ?? item?.user_date ?? item?.updatedAt ?? item?.releaseDate ?? item?.release_date;
  if (!rawDate) {
    return 0;
  }

  const parsedDate = new Date(rawDate).getTime();
  return Number.isNaN(parsedDate) ? 0 : parsedDate;
};

export default function HomeTab({
  userId,
  username,
  recent,
  continuing,
  activityDays,
  activityVersion,
  featured,
  favoritePeople = [],
  activityFeed = [],
  isOwnProfile = false,
  hiddenRecentTypes = [],
  openFeaturedEditor,
  onFeaturedEditorOpened,
  onFeaturedUpdate,
  onLibraryChanged,
  onShowAll,
}: HomeTabProps) {
  const { settings } = useGlobalSettings();
  const t = useTranslations('ProfileHomeTab');
  const {
    movies: featuredMovies,
    tv: featuredTv,
    games: featuredGames,
    books: featuredBooks,
  } = featured ?? { movies: EMPTY_CARDS, tv: EMPTY_CARDS, games: EMPTY_CARDS, books: EMPTY_CARDS };

  const recentByType = useMemo(() => {
    const grouped: Record<ContentType, Content[]> = {
      movie: [],
      tv: [],
      book: [],
      game: [],
      'board-game': [],
      music: [],
      concert: [],
      theater: [],
    };
    for (const item of recent) {
      const meta = resolveContentTypeMeta(item);
      if (meta) {
        grouped[meta.contentType].push(item);
      }
    }
    return grouped;
  }, [recent]);

  const hiddenRecentSet = useMemo(
    () => new Set(hiddenRecentTypes.map((slug) => slug.toLowerCase())),
    [hiddenRecentTypes]
  );

  const visibleRecentSections = useMemo(() => {
    const allSections: Array<{
      contentType: ContentType;
      title: string;
      emptyMessage: string;
      exploreLink: string;
      exploreLinkText: string;
      showAllTabName: ProfileContentTabName;
      items: Content[];
      enabled?: boolean;
    }> = [
      {
        contentType: 'movie',
        title: t('movie.title'),
        emptyMessage: t('movie.empty'),
        exploreLink: '/explore',
        exploreLinkText: t('movie.explore'),
        showAllTabName: 'Movies',
        items: recentByType.movie,
      },
      {
        contentType: 'tv',
        title: t('tv.title'),
        emptyMessage: t('tv.empty'),
        exploreLink: '/explore/tv',
        exploreLinkText: t('tv.explore'),
        showAllTabName: 'TV',
        items: recentByType.tv,
      },
      {
        contentType: 'book',
        title: t('book.title'),
        emptyMessage: t('book.empty'),
        exploreLink: '/explore/book',
        exploreLinkText: t('book.explore'),
        showAllTabName: 'Books',
        items: recentByType.book,
        enabled: settings?.isBookEnabled !== false,
      },
      {
        contentType: 'game',
        title: t('game.title'),
        emptyMessage: t('game.empty'),
        exploreLink: '/explore/game',
        exploreLinkText: t('game.explore'),
        showAllTabName: 'Games',
        items: recentByType.game,
      },
      {
        contentType: 'board-game',
        title: t('boardGame.title'),
        emptyMessage: t('boardGame.empty'),
        exploreLink: '/explore/board-game',
        exploreLinkText: t('boardGame.explore'),
        showAllTabName: 'BoardGames',
        items: recentByType['board-game'],
      },
      {
        contentType: 'music',
        title: t('music.title'),
        emptyMessage: t('music.empty'),
        exploreLink: '/explore/music',
        exploreLinkText: t('music.explore'),
        showAllTabName: 'Music',
        items: recentByType.music,
      },
      {
        contentType: 'concert',
        title: t('concert.title'),
        emptyMessage: t('concert.empty'),
        exploreLink: '/explore/concert',
        exploreLinkText: t('concert.explore'),
        showAllTabName: 'Concerts',
        items: recentByType.concert,
      },
      {
        contentType: 'theater',
        title: t('theater.title'),
        emptyMessage: t('theater.empty'),
        exploreLink: '/explore/theater',
        exploreLinkText: t('theater.explore'),
        showAllTabName: 'Theater',
        items: recentByType.theater,
      },
    ];

    return allSections.filter(
      (section) =>
        section.enabled !== false &&
        !hiddenRecentSet.has(section.contentType) &&
        section.items.length > 0
    );
  }, [recentByType, hiddenRecentSet, settings?.isBookEnabled, t]);

  const continuingSource = useMemo(
    () =>
      continuing.flatMap((content) => {
        const type = resolveContentTypeMeta(content);
        return type ? [{ content, ...type }] : [];
      }),
    [continuing]
  );

  const continuingItemsFromActivity = useMemo<ContinuingHomeItem[]>(() => {
    const uniqueItems = new Map<string, ContinuingHomeItem>();

    activityFeed.forEach((activity) => {
      if (!activity?.isContinuing || !activity?.content) {
        return;
      }

      const typeConfig = resolveContentTypeMeta(activity.content);
      if (!typeConfig) {
        return;
      }

      const normalizedContent = {
        ...activity.content,
        isConsumed: activity.isConsumed,
        isFavorite: activity.isFavorite,
        isConsumeLater: activity.isConsumeLater,
        isContinuing: activity.isContinuing,
        user_rating: activity.rating,
        userDate: activity.date ?? activity.updatedAt,
        hasReview: !!(
          activity.review &&
          typeof activity.review === 'string' &&
          activity.review.trim()
        ),
      };

      const uniqueKey = `${typeConfig.contentType}-${normalizedContent.id}`;
      if (!uniqueItems.has(uniqueKey)) {
        uniqueItems.set(uniqueKey, {
          content: normalizedContent,
          contentType: typeConfig.contentType,
          tabName: typeConfig.tabName,
        });
      }
    });

    return Array.from(uniqueItems.values());
  }, [activityFeed]);

  const state = useHomeTabState({
    recentItems: recent,
    continuingItems: [...continuing, ...continuingItemsFromActivity.map(({ content }) => content)],
    featuredMovies,
    featuredTv,
    featuredGames,
    featuredBooks,
    isOwnProfile,
    onFeaturedUpdate,
    onLibraryChanged,
  });

  const continuingItems = useMemo(() => {
    const mergedItems = new Map<string, ContinuingHomeItem>();

    continuingItemsFromActivity.forEach((item) => {
      mergedItems.set(`${item.contentType}-${item.content.id}`, item);
    });
    continuingSource.forEach((item) => {
      mergedItems.set(`${item.contentType}-${item.content.id}`, item);
    });

    return Array.from(mergedItems.values())
      .filter(({ content }) => {
        const persistedContinuing = getContinuingFlag(content);
        const localContinuingState = state.itemStates[content.id]?.isContinuing;

        return isOwnProfile ? (localContinuingState ?? persistedContinuing) : persistedContinuing;
      })
      .sort(
        (left, right) => getItemSortTimestamp(right.content) - getItemSortTimestamp(left.content)
      )
      .slice(0, 20);
  }, [continuingSource, continuingItemsFromActivity, isOwnProfile, state.itemStates]);

  const recentReviewItems = useMemo(() => {
    const reviewEntries = activityFeed.filter((activity) => {
      if (!activity?.review) {
        return false;
      }

      if (isOwnProfile) {
        return true;
      }

      return activity?.reviewDiscussion?.isPublic === true;
    });

    return reviewEntries.slice(0, 5);
  }, [activityFeed, isOwnProfile]);

  const { setShowFeaturedDialog, setSearchQuery } = state;
  useEffect(() => {
    if (openFeaturedEditor && featured && isOwnProfile) {
      setShowFeaturedDialog(true);
      setSearchQuery('');
      onFeaturedEditorOpened?.();
    }
  }, [
    openFeaturedEditor,
    featured,
    isOwnProfile,
    setShowFeaturedDialog,
    setSearchQuery,
    onFeaturedEditorOpened,
  ]);

  return (
    <div className="profile-home-page space-y-8">
      {/* Recent sections at the very top */}
      {visibleRecentSections.length > 0 && (
        <div className="profile-home-block profile-content-activity-grid grid grid-cols-1 xl:grid-cols-2 gap-5">
          {visibleRecentSections.map((section) => (
            <ActivitySection
              key={section.contentType}
              title={section.title}
              items={section.items}
              contentType={section.contentType}
              maxItems={6}
              emptyMessage={section.emptyMessage}
              exploreLink={section.exploreLink}
              exploreLinkText={section.exploreLinkText}
              showAllTabName={section.showAllTabName}
              itemStates={state.itemStates}
              isOwnProfile={isOwnProfile}
              handlers={state.handlers}
              onShowAll={onShowAll}
            />
          ))}
        </div>
      )}

      <div className="profile-home-block profile-continuing-block">
        <ContinuingContentSection
          items={continuingItems}
          itemStates={state.itemStates}
          isOwnProfile={isOwnProfile}
          handlers={state.handlers}
          onShowAll={onShowAll}
        />
      </div>

      {/* Three-column layout: Featured | Calendar | Recent Activity */}
      <div className="profile-home-block profile-insights-grid flex flex-col 2xl:flex-row gap-6 items-stretch">
        {/* Left: Featured Content */}
        <div className="profile-featured-panel flex-1 min-w-0 w-full">
          {featured && (
            <FeaturedContentSection
              featuredMovies={featuredMovies}
              featuredTv={featuredTv}
              featuredGames={featuredGames}
              featuredBooks={featuredBooks}
              featuredType={state.featuredType}
              setFeaturedType={state.setFeaturedType}
              itemStates={state.itemStates}
              isOwnProfile={isOwnProfile}
              handlers={state.handlers}
              onOpenDialog={() => {
                state.setShowFeaturedDialog(true);
                state.setSearchQuery('');
              }}
            />
          )}
        </div>

        {/* Center: Calendar Heatmap */}
        <div className="profile-heatmap-panel flex-shrink-0 w-full 2xl:w-auto">
          <StatsHeatmapSection
            dayCounts={activityDays}
            selectedDay={state.heatmapSelectedDay}
            onSelectDay={state.setHeatmapSelectedDay}
            variant="compact"
          />
        </div>

        {/* Right: Recent Activity List */}
        <div className="profile-activity-panel flex-shrink-0 w-full 2xl:w-[300px] self-stretch max-h-[500px]">
          <RecentActivityList
            key={JSON.stringify([activityVersion, state.heatmapSelectedDay])}
            userId={userId}
            selectedDay={state.heatmapSelectedDay}
            onClearDay={() => state.setHeatmapSelectedDay(undefined)}
          />
        </div>
      </div>

      {/* Son İncelemeler */}
      {recentReviewItems.length > 0 && (
        <div className="profile-home-block profile-reviews-block">
          <RecentReviewsSection
            username={username}
            reviews={recentReviewItems}
            showPrivate={isOwnProfile}
          />
        </div>
      )}

      {(favoritePeople.length > 0 || isOwnProfile) && (
        <div className="profile-home-block profile-favorites-block">
          <FavoritePeopleSection people={favoritePeople} isOwnProfile={isOwnProfile} />
        </div>
      )}

      {/* Featured Content Edit Dialog */}
      {state.showFeaturedDialog && (
        <FeaturedContentDialog
          featuredType={state.featuredType}
          setFeaturedType={state.setFeaturedType}
          searchQuery={state.searchQuery}
          setSearchQuery={state.setSearchQuery}
          selectedContentIds={state.selectedContentIds}
          toggleContentSelection={state.toggleContentSelection}
          filteredContent={state.filteredContent}
          contentStatus={state.catalogStatus}
          onRetryContent={state.retryCatalog}
          isSaving={state.isSaving}
          onSave={state.handleSaveFeatured}
          onClose={() => state.setShowFeaturedDialog(false)}
          getSelectedContentItems={state.getSelectedContentItems}
          draggedId={state.draggedId}
          dragOverId={state.dragOverId}
          handleDragStart={state.handleDragStart}
          handleDragOver={state.handleDragOver}
          handleDragEnd={state.handleDragEnd}
          handleDrop={state.handleDrop}
        />
      )}

      {/* Add to List Modal */}
      {state.selectedContentForList && (
        <AddToListModal
          isOpen={state.showAddToListModal}
          onClose={() => {
            state.setShowAddToListModal(false);
            state.setSelectedContentForList(null);
          }}
          contentId={state.selectedContentForList.id.toString()}
          contentType={state.selectedContentType}
          contentTitle={state.selectedContentForList.title || ''}
        />
      )}
    </div>
  );
}
