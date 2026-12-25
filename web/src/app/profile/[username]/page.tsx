'use client';

import { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useAuth } from '@/contexts/AuthContext';
import { usePageTitle } from '@/hooks/usePageTitle';
import { buildProfilePageTitle } from '@/lib/page-title';
import {
  getUserFavoriteContent,
  getUserStats,
  getUserWatchedContent,
  type WatchedContentType,
} from '@/services/database/contentService';
import {
  followUser,
  getFollowers,
  getFollowing,
  getUserByUsername,
  unfollowUser,
  type AppUser,
} from '@/services/database/userService';
import { fetchUserFavoritePeople } from '@/services/graphql/person';
import {
  getProfileFeatured,
  getProfileFollowSummary,
  getProfileLibrarySummary,
} from '@/services/graphql/profile';
import { getActivityFeed, getIncomingActivityFeed } from '@/services/userContentService';
import ProfileHeader from '@/components/organisms/profile/ProfileHeader';
import ProfileTabs from '@/components/organisms/profile/ProfileTabs';
import { useProfileResource } from '@/components/organisms/profile/hooks/useProfileResource';
import type { Content } from '@/types/content';
import type { CatalogContentType } from '@/types/unified-content';

function ProfileLoading() {
  const t = useTranslations('ContentDetail');
  return (
    <div className="flex items-center justify-center py-12" role="status" aria-label={t('loading')}>
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white" />
    </div>
  );
}

function ProfileLoadError({ retry }: { retry: () => void }) {
  const t = useTranslations('Explore.ContentGrid');
  return (
    <div className="py-8 text-center" role="alert">
      <p className="mb-3 text-gray-300">{t('loadError')}</p>
      <button type="button" className="btn-secondary" onClick={retry}>
        {t('retry')}
      </button>
    </div>
  );
}

const HomeTab = dynamic(() => import('@/components/organisms/profile/HomeTab'), {
  loading: ProfileLoading,
});
const ContentTab = dynamic(() => import('@/components/organisms/profile/ContentTab'), {
  loading: ProfileLoading,
});
const NetworkTab = dynamic(() => import('@/components/organisms/profile/NetworkTab'), {
  loading: ProfileLoading,
});
const ActivityTab = dynamic(() => import('@/components/organisms/profile/ActivityTab'), {
  loading: ProfileLoading,
});
const ListsTab = dynamic(() => import('@/components/organisms/profile/ListsTab'), {
  loading: ProfileLoading,
});
const StatsTab = dynamic(() => import('@/components/organisms/profile/StatsTab'), {
  loading: ProfileLoading,
});
const DiscussionsTab = dynamic(() => import('@/components/organisms/profile/DiscussionsTab'), {
  loading: ProfileLoading,
});
const ReviewsTab = dynamic(() => import('@/components/organisms/profile/ReviewsTab'), {
  loading: ProfileLoading,
});
const ContributionsTab = dynamic(() => import('@/components/organisms/profile/ContributionsTab'), {
  loading: ProfileLoading,
});

const VALID_TABS = [
  'Home',
  'Movies',
  'TV',
  'Games',
  'Books',
  'BoardGames',
  'Music',
  'Concerts',
  'Theater',
  'Stats',
  'Lists',
  'Reviews',
  'Discussions',
  'Network',
  'Activity',
  'Contributions',
] as const;
type Tab = (typeof VALID_TABS)[number];
type Viewer = NonNullable<ReturnType<typeof useAuth>['user']>;
type LibraryType = WatchedContentType;

const ACTIVITY_TAB_FEED_LIMIT = 500;
const WIDE_CONTENT_TABS = new Set<Tab>([
  'Movies',
  'TV',
  'Games',
  'Books',
  'BoardGames',
  'Music',
  'Concerts',
  'Theater',
]);

function resolveTab(tab: string | null): Tab {
  const normalized = tab?.toLowerCase().replace(/[-_\s]/g, '');
  return (
    VALID_TABS.find((name) => name.toLowerCase() === normalized) ?? 'Home'
  );
}

async function readResult<T>(promise: Promise<{ data: T; error?: unknown }>) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}

function useWatched(userId: string, type: LibraryType, enabled: boolean) {
  const load = useCallback(() => readResult(getUserWatchedContent(userId, type)), [userId, type]);
  return useProfileResource(load, enabled);
}

function ProfileContent({ username, viewer }: { username: string; viewer: Viewer }) {
  const t = useTranslations('ProfilePage');
  const load = useCallback(() => readResult(getUserByUsername(username)), [username]);
  const profile = useProfileResource(load);

  if (profile.status === 'error') return <ProfileLoadError retry={profile.reload} />;
  if (profile.data === undefined) return <ProfileLoading />;
  if (!profile.data) {
    return (
      <div className="min-h-screen bg-transparent text-white flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">{t('userNotFound')}</h2>
          <p className="text-gray-400 mb-6">{t('userNotFoundDesc', { username })}</p>
          <Link href="/explore" className="btn-secondary">
            {t('backToExplore')}
          </Link>
        </div>
      </div>
    );
  }

  return <LoadedProfile initialProfile={profile.data} viewer={viewer} />;
}

function LoadedProfile({ initialProfile, viewer }: { initialProfile: AppUser; viewer: Viewer }) {
  const tTabs = useTranslations('ProfileTabs');
  const searchParams = useSearchParams();
  const [profile, setProfile] = useState(initialProfile);
  const [featuredEditorRequested, setFeaturedEditorRequested] = useState(false);
  const [activitySubTab, setActivitySubTab] = useState<'user' | 'others'>('user');
  const [updatingFollow, setUpdatingFollow] = useState(false);
  const [activityVersion, setActivityVersion] = useState(0);
  const userId = profile.id;
  const isOwnProfile = viewer.id === userId;
  const activeTab = resolveTab(searchParams.get('tab'));

  function setActiveTab(tab: string) {
    const url = new URL(window.location.href);
    if (tab === 'Home') url.searchParams.delete('tab');
    else url.searchParams.set('tab', tab.toLowerCase());
    window.history.replaceState(null, '', url);
  }

  const loadHome = useCallback(() => getProfileLibrarySummary(userId, true), [userId]);
  const home = useProfileResource(loadHome, activeTab === 'Home');
  const loadCounts = useCallback(() => getProfileLibrarySummary(userId, false), [userId]);
  const counts = useProfileResource(
    loadCounts,
    activeTab !== 'Home' && !home.data && home.status !== 'loading'
  );
  const loadFeatured = useCallback(() => getProfileFeatured(userId), [userId]);
  const featured = useProfileResource(loadFeatured, activeTab === 'Home');
  const loadPeople = useCallback(() => fetchUserFavoritePeople(userId, 12), [userId]);
  const people = useProfileResource(loadPeople, activeTab === 'Home');
  const loadHomeActivity = useCallback(() => readResult(getActivityFeed(userId, 60)), [userId]);
  const homeActivity = useProfileResource(loadHomeActivity, activeTab === 'Home');

  const loadFollow = useCallback(() => getProfileFollowSummary(userId), [userId]);
  const follow = useProfileResource(loadFollow);
  async function toggleFollow() {
    if (updatingFollow) return;
    if (!follow.data) {
      void follow.reload();
      return;
    }
    const wasFollowing = follow.data.isFollowing;
    setUpdatingFollow(true);
    try {
      const result = await (wasFollowing
        ? unfollowUser(profile.username)
        : followUser(profile.username));
      if (!result.success) throw result.error;
      follow.update((current) => ({
        ...current,
        isFollowing: !wasFollowing,
        followersCount: Math.max(0, current.followersCount + (wasFollowing ? -1 : 1)),
      }));
      if (network.data) void network.reload();
    } catch (error) {
      console.error('Failed to update follow status', error);
    } finally {
      setUpdatingFollow(false);
    }
  }

  const needsStats = activeTab === 'Stats';
  const movies = useWatched(userId, 'MOVIE', needsStats || activeTab === 'Movies');
  const tv = useWatched(userId, 'TV', needsStats || activeTab === 'TV');
  const games = useWatched(userId, 'GAME', needsStats || activeTab === 'Games');
  const books = useWatched(userId, 'BOOK', needsStats || activeTab === 'Books');
  const boardGames = useWatched(userId, 'BOARD-GAME', activeTab === 'BoardGames');
  const music = useWatched(userId, 'MUSIC', activeTab === 'Music');
  const concerts = useWatched(userId, 'CONCERT', activeTab === 'Concerts');
  const theater = useWatched(userId, 'THEATER', activeTab === 'Theater');

  const loadStats = useCallback(async () => {
    const [movies, tv, games, books, basicStats] = await Promise.all([
      readResult(getUserFavoriteContent(userId, 'MOVIE')),
      readResult(getUserFavoriteContent(userId, 'TV')),
      readResult(getUserFavoriteContent(userId, 'GAME')),
      readResult(getUserFavoriteContent(userId, 'BOOK')),
      readResult(getUserStats(userId)),
    ]);
    return {
      favorites: {
        movies: movies.slice(0, 5),
        tv: tv.slice(0, 5),
        games: games.slice(0, 5),
        books: books.slice(0, 5),
      },
      basicStats: basicStats ?? {
        totalMovies: 0,
        thisYearMovies: 0,
        averageRating: 0,
        discussionCount: 0,
      },
    };
  }, [userId]);
  const stats = useProfileResource(loadStats, needsStats);

  const loadNetwork = useCallback(async () => {
    const [followers, following] = await Promise.all([
      readResult(getFollowers(profile.username)),
      readResult(getFollowing(profile.username)),
    ]);
    return { followers: followers ?? [], following: following ?? [] };
  }, [profile.username]);
  const network = useProfileResource(loadNetwork, activeTab === 'Network');

  const loadActivity = useCallback(
    () => readResult(getActivityFeed(userId, ACTIVITY_TAB_FEED_LIMIT)),
    [userId]
  );
  const loadIncoming = useCallback(
    () => readResult(getIncomingActivityFeed(userId, ACTIVITY_TAB_FEED_LIMIT)),
    [userId]
  );
  const activity = useProfileResource(
    loadActivity,
    activeTab === 'Activity' && activitySubTab === 'user'
  );
  const incoming = useProfileResource(
    loadIncoming,
    activeTab === 'Activity' && activitySubTab === 'others'
  );

  function refreshLibrary(changedContent?: Content) {
    if (!isOwnProfile) return;
    if (home.status !== 'idle') void home.reload();
    else if (counts.status !== 'idle') void counts.reload();
    if (stats.data) void stats.reload();
    if (changedContent) {
      const historyBySlug: Record<string, typeof movies> = {
        movie: movies,
        tv,
        game: games,
        book: books,
        'board-game': boardGames,
        music,
        concert: concerts,
        theater,
      };
      const historyById: Record<number, typeof movies> = {
        1: movies,
        2: tv,
        3: games,
        4: books,
        5: music,
      };
      const slug =
        changedContent.contentType?.slug?.toLowerCase() ??
        changedContent.contentType?.name?.toLowerCase();
      const typeId = changedContent.contentType?.id;
      const resource =
        (slug ? historyBySlug[slug] : undefined) ??
        (typeId === undefined ? undefined : historyById[typeId]);
      if (resource?.data) void resource.reload();
    }
    setActivityVersion((value) => value + 1);
  }

  function renderLibrary(
    resource: ReturnType<typeof useWatched>,
    contentType: CatalogContentType
  ) {
    if (!resource.data) {
      return resource.status === 'error' ? (
        <ProfileLoadError retry={resource.reload} />
      ) : (
        <ProfileLoading />
      );
    }
    function onContentUpdate(contentId: number, updates: Partial<Content>) {
      if (!isOwnProfile) return;
      resource.update((items) =>
        items.map((item) => (item.id === contentId ? { ...item, ...updates } : item))
      );
      refreshLibrary();
    }
    return (
      <ContentTab
        key={contentType}
        content={resource.data}
        contentType={contentType}
        onContentUpdate={onContentUpdate}
      />
    );
  }

  function renderTab() {
    switch (activeTab) {
      case 'Home': {
        if (!home.data) {
          return home.status === 'error' ? (
            <ProfileLoadError retry={home.reload} />
          ) : (
            <ProfileLoading />
          );
        }
        function retryExtras() {
          if (featured.status === 'error') void featured.reload();
          if (people.status === 'error') void people.reload();
          if (homeActivity.status === 'error') void homeActivity.reload();
        }
        return (
          <>
            {[featured, people, homeActivity].some((resource) => resource.status === 'error') && (
              <ProfileLoadError retry={retryExtras} />
            )}
            <HomeTab
              userId={userId}
              username={profile.username}
              recent={home.data.recent}
              continuing={home.data.continuing}
              activityDays={home.data.activityDays}
              activityVersion={activityVersion}
              featured={featured.data}
              favoritePeople={people.data}
              activityFeed={homeActivity.data}
              isOwnProfile={isOwnProfile}
              hiddenRecentTypes={profile.hiddenProfileRecentTypes}
              openFeaturedEditor={featuredEditorRequested}
              onFeaturedEditorOpened={() => setFeaturedEditorRequested(false)}
              onFeaturedUpdate={featured.reload}
              onLibraryChanged={refreshLibrary}
              onShowAll={setActiveTab}
            />
          </>
        );
      }
      case 'Stats': {
        const failed = [movies, tv, games, books, stats].filter(
          (resource) => resource.status === 'error'
        );
        if (!movies.data || !tv.data || !games.data || !books.data || !stats.data) {
          return failed.length > 0 ? (
            <ProfileLoadError retry={() => failed.forEach((resource) => void resource.reload())} />
          ) : (
            <ProfileLoading />
          );
        }
        return (
          <StatsTab
            username={profile.username}
            watched={{ movies: movies.data, tv: tv.data, games: games.data, books: books.data }}
            {...stats.data}
          />
        );
      }
      case 'Movies':
        return renderLibrary(movies, 'movie');
      case 'TV':
        return renderLibrary(tv, 'tv');
      case 'Games':
        return renderLibrary(games, 'game');
      case 'Books':
        return renderLibrary(books, 'book');
      case 'BoardGames':
        return renderLibrary(boardGames, 'board-game');
      case 'Music':
        return renderLibrary(music, 'music');
      case 'Concerts':
        return renderLibrary(concerts, 'concert');
      case 'Theater':
        return renderLibrary(theater, 'theater');
      case 'Network':
        if (!network.data)
          return network.status === 'error' ? (
            <ProfileLoadError retry={network.reload} />
          ) : (
            <ProfileLoading />
          );
        return <NetworkTab {...network.data} />;
      case 'Activity': {
        const current = activitySubTab === 'user' ? activity : incoming;
        return (
          <div className="space-y-4">
            <div className="flex space-x-6 border-b border-white/10 pb-2 mb-4">
              {(['user', 'others'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={
                    'text-sm font-medium pb-2 border-b-2 transition-colors ' +
                    (activitySubTab === tab
                      ? 'border-white text-white'
                      : 'border-transparent text-gray-400 hover:text-white hover:border-white/50')
                  }
                  onClick={() => setActivitySubTab(tab)}
                >
                  {tTabs(tab === 'user' ? 'Activity' : 'Interactions')}
                </button>
              ))}
            </div>
            {current.data ? (
              <ActivityTab
                key={activitySubTab}
                activities={current.data}
                onActivityUpdate={current.reload}
              />
            ) : current.status === 'error' ? (
              <ProfileLoadError retry={current.reload} />
            ) : (
              <ProfileLoading />
            )}
          </div>
        );
      }
      case 'Lists':
        return <ListsTab username={profile.username} isOwnProfile={isOwnProfile} />;
      case 'Reviews':
        return <ReviewsTab userId={userId} username={profile.username} />;
      case 'Discussions':
        return <DiscussionsTab userId={userId} username={profile.username} />;
      case 'Contributions':
        return <ContributionsTab username={profile.username} />;
    }
  }

  return (
    <div className="profile-page profile-redesign min-h-screen">
      <ProfileHeader
        user={viewer}
        appUser={profile}
        followersCount={follow.data?.followersCount}
        followingCount={follow.data?.followingCount}
        isFollowing={follow.data?.isFollowing ?? false}
        followPending={updatingFollow || follow.status === 'loading' || follow.status === 'idle'}
        handleFollow={toggleFollow}
        handleUnfollow={toggleFollow}
        isOwnProfile={isOwnProfile}
        onProfilePictureUpdated={(picturePath) =>
          setProfile((previous) => ({ ...previous, picturePath }))
        }
        onProfileUpdated={(updates) =>
          setProfile((previous) => ({ ...previous, ...updates }))
        }
        consumedCounts={home.data?.counts ?? counts.data?.counts}
        onTabChange={setActiveTab}
        onEditFeatured={() => {
          setFeaturedEditorRequested(true);
          setActiveTab('Home');
        }}
      />
      <div className="profile-tabs-shell max-w-[1920px] mx-auto px-6 py-4">
        <ProfileTabs tabs={[...VALID_TABS]} activeTab={activeTab} setActiveTab={setActiveTab} />
      </div>
      <div className="profile-content-shell w-full py-8">
        {WIDE_CONTENT_TABS.has(activeTab) ? (
          renderTab()
        ) : (
          <div className="max-w-[1920px] mx-auto px-6">{renderTab()}</div>
        )}
      </div>
    </div>
  );
}

export default function UserProfilePage() {
  const t = useTranslations('ProfilePage');
  const { user, loading } = useAuth();
  const { username } = useParams<{ username: string }>();
  const activeTab = resolveTab(useSearchParams().get('tab'));
  usePageTitle(buildProfilePageTitle(username, activeTab));

  if (loading && !user) return <ProfileLoading />;
  if (!user) {
    return (
      <div className="min-h-screen bg-transparent text-white flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">{t('loginToViewProfiles')}</h2>
          <Link href="/auth/login" className="btn-secondary">
            {t('login')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ProfileContent key={JSON.stringify([user.id, username])} username={username} viewer={user} />
  );
}
