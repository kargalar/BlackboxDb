'use client';

import { useTranslations as useUiTranslations } from 'next-intl';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { apolloClient } from '@/lib/apollo-client';
import { gql } from '@apollo/client';
import { ChevronUp, MessageSquare, Film, Tv, Gamepad2, BookOpen, Globe } from 'lucide-react';
import { useRelativeTime } from '@/i18n/use-relative-time';

const GET_POPULAR_DISCUSSIONS = gql`
  query GetPopularDiscussions(
    $sortBy: String
    $limit: Int
    $timeRange: String
    $contentType: String
  ) {
    allDiscussions(
      sortBy: $sortBy
      limit: $limit
      timeRange: $timeRange
      contentType: $contentType
    ) {
      id
      contentId
      authorId
      title
      description
      upvoteCount
      downvoteCount
      commentCount
      score
      createdAt
      author {
        id
        username
        picturePath
      }
      content {
        id
        title
        contentTypeId
      }
    }
  }
`;

interface Discussion {
  id: number;
  contentId: string | null;
  authorId: string;
  title: string;
  description: string;
  upvoteCount: number;
  downvoteCount: number;
  commentCount: number;
  score: number;
  createdAt: string;
  author: {
    id: string;
    username: string;
    picturePath: string | null;
  };
  content: {
    id: string;
    title: string;
    contentTypeId?: number;
  } | null;
}

function getContentTypeSlug(contentTypeId?: number): string {
  switch (contentTypeId) {
    case 1:
      return 'movie';
    case 2:
      return 'tv';
    case 3:
      return 'game';
    case 4:
      return 'book';
    default:
      return 'movie';
  }
}

function ContentTypeIcon({ contentTypeId }: { contentTypeId?: number }) {
  switch (contentTypeId) {
    case 1:
      return <Film size={12} className="text-red-400" />;
    case 2:
      return <Tv size={12} className="text-blue-400" />;
    case 3:
      return <Gamepad2 size={12} className="text-purple-400" />;
    case 4:
      return <BookOpen size={12} className="text-amber-400" />;
    default:
      return <Globe size={12} className="text-emerald-400" />;
  }
}

const TIME_RANGES = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
  { id: 'all', label: 'All Time' },
];

const CONTENT_TYPE_FILTERS = [
  { id: 0, label: 'All', icon: Globe },
  { id: 1, label: 'Movie', icon: Film },
  { id: 2, label: 'TV Show', icon: Tv },
  { id: 3, label: 'Game', icon: Gamepad2 },
  { id: 4, label: 'Book', icon: BookOpen },
];

const CONTENT_TYPE_META = [
  { id: 1, title: 'Movie Discussions', slug: 'movie', icon: Film },
  { id: 2, title: 'TV Show Discussions', slug: 'tv', icon: Tv },
  { id: 3, title: 'Game Discussions', slug: 'game', icon: Gamepad2 },
  { id: 4, title: 'Book Discussions', slug: 'book', icon: BookOpen },
];

export default function PopularDiscussionsSection({
  preferredContentTypes,
  splitByContentType = false,
}: {
  preferredContentTypes?: number[];
  splitByContentType?: boolean;
}) {
  const translateUi = useUiTranslations('Ui');
  const [discussions, setDiscussions] = useState<Discussion[]>([]);
  const [discussionsByType, setDiscussionsByType] = useState<Record<number, Discussion[]>>({});
  const [loading, setLoading] = useState(true);
  const [timeRangeIndex, setTimeRangeIndex] = useState(4); // Default: 'all'
  const [selectedFilterId, setSelectedFilterId] = useState(0);

  // Build available filters based on preferred content types
  const availableFilters = CONTENT_TYPE_FILTERS.filter(
    (f) =>
      f.id === 0 ||
      !preferredContentTypes ||
      preferredContentTypes.length === 0 ||
      preferredContentTypes.length >= 5 ||
      preferredContentTypes.includes(f.id)
  );
  const selectedFilter =
    availableFilters.find((f) => f.id === selectedFilterId) || availableFilters[0];
  const preferredContentTypeKey = (preferredContentTypes ?? []).join(',');
  const preferredContentTypeIds = preferredContentTypeKey
    ? preferredContentTypeKey.split(',').map(Number)
    : [];
  const activeContentTypes = CONTENT_TYPE_META.filter(
    (type) =>
      preferredContentTypeIds.length === 0 || preferredContentTypeIds.includes(type.id)
  );

  useEffect(() => {
    let cancelled = false;
    const preferredTypeIds = preferredContentTypeKey
      ? preferredContentTypeKey.split(',').map(Number)
      : [];

    async function load() {
      setLoading(true);
      try {
        if (splitByContentType) {
          const entries = await Promise.all(
          CONTENT_TYPE_META.filter(
            (type) => preferredTypeIds.length === 0 || preferredTypeIds.includes(type.id)
          ).map(async (type) => {
              const { data } = await apolloClient.query({
                query: GET_POPULAR_DISCUSSIONS,
                variables: {
                  sortBy: 'top',
                  limit: 5,
                  timeRange: TIME_RANGES[timeRangeIndex].id,
                  contentType: type.slug,
                },
                fetchPolicy: 'network-only',
              });
              return [type.id, ((data as any)?.allDiscussions || []) as Discussion[]] as const;
            })
          );
          if (cancelled) return;
          setDiscussionsByType(Object.fromEntries(entries));
          setDiscussions([]);
          return;
        }

        const { data } = await apolloClient.query({
          query: GET_POPULAR_DISCUSSIONS,
          variables: {
            sortBy: 'top',
            limit: 20,
            timeRange: TIME_RANGES[timeRangeIndex].id,
            contentType: 'all',
          },
          fetchPolicy: 'network-only',
        });
        if (cancelled) return;
        let allDiscussions = (data as any)?.allDiscussions || [];
        // Filter by preferred content types
        if (
          preferredTypeIds.length > 0 &&
          preferredTypeIds.length < CONTENT_TYPE_META.length
        ) {
          allDiscussions = allDiscussions.filter((d: Discussion) => {
            if (!d.content) return true;
            return preferredTypeIds.includes(d.content.contentTypeId || 0);
          });
        }
        // Apply user-selected content type filter
        if (selectedFilter.id !== 0) {
          allDiscussions = allDiscussions.filter((d: Discussion) => {
            if (!d.content) return false;
            return (d.content.contentTypeId || 0) === selectedFilter.id;
          });
        }
        setDiscussions(allDiscussions.slice(0, 5));
      } catch (e) {
        if (!cancelled) console.error('Error loading popular discussions:', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [timeRangeIndex, preferredContentTypeKey, selectedFilter.id, splitByContentType]);

  // Sadece hiç filtre yokken ve tüm zamanlar boşsa tamamen gizle
  if (splitByContentType) {
    const hasAnyDiscussion = activeContentTypes.some(
      (type) => (discussionsByType[type.id] || []).length > 0
    );
    if (!loading && !hasAnyDiscussion && timeRangeIndex === 4) return null;

    return (
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">{translateUi("popular_discussions_cb65c06")}</h2>
            <p className="text-sm text-white/50">{translateUi("most_active_discussions_by_content_types_d82de77")}</p>
          </div>
          <button
            onClick={() => setTimeRangeIndex((prev) => (prev + 1) % TIME_RANGES.length)}
            className="text-xs px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 text-white/70 transition-colors border border-white/10"
          >
            {TIME_RANGES[timeRangeIndex].label}
          </button>
        </div>

        {activeContentTypes.map((type) => {
          const typeDiscussions = discussionsByType[type.id] || [];
          if (!loading && typeDiscussions.length === 0) return null;
          const Icon = type.icon;
          return (
            <div key={type.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white/80 flex items-center gap-2">
                  <Icon size={14} />
                  {type.title}
                </h3>
                <Link
                  href={`/discussions?contentType=${type.slug}` as any}
                  className="text-xs text-white/40 hover:text-white/70"
                >
                  {translateUi("see_all_8196e42")}
                </Link>
              </div>
              {loading ? (
                <div className="glass-card p-4 text-sm text-white/60">{translateUi("loading_discussions_8b32b1c")}</div>
              ) : (
                <div className="space-y-3">
                  {typeDiscussions.map((discussion) => (
                    <DiscussionCard key={discussion.id} discussion={discussion} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>
    );
  }

  if (!loading && discussions.length === 0 && timeRangeIndex === 4 && selectedFilter.id === 0)
    return null;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">{translateUi("popular_discussions_cb65c06")}</h2>
          <p className="text-sm text-white/50">{translateUi("most_active_discussions_282509b")}</p>
        </div>
        <div className="flex items-center gap-2">
          {availableFilters.map((f) => {
            const Icon = f.icon;
            const isActive = selectedFilter.id === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setSelectedFilterId(f.id)}
                className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-full transition-colors border ${
                  isActive
                    ? 'bg-violet-500/20 border-violet-500/50 text-white'
                    : 'bg-white/5 hover:bg-white/10 border-white/10 text-white/50'
                }`}
                title={f.label}
              >
                <Icon size={13} />
                <span className="hidden sm:inline">{f.label}</span>
              </button>
            );
          })}
          <button
            onClick={() => setTimeRangeIndex((prev) => (prev + 1) % TIME_RANGES.length)}
            className="text-xs px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 text-white/70 transition-colors border border-white/10"
          >
            {TIME_RANGES[timeRangeIndex].label}
          </button>
          <Link href="/discussions" className="btn-secondary text-sm px-4 py-2">
            {translateUi("see_all_8196e42")}
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="glass-card p-6">
          <div className="flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-white/60">{translateUi("loading_discussions_8b32b1c")}</p>
          </div>
        </div>
      ) : discussions.length === 0 ? (
        <div className="glass-card p-6 text-center text-white/50">
          {selectedFilter.id !== 0
            ? translateUi("no_discussions_found_in_this_content_23a1f45")
            : translateUi("no_discussions_found_in_this_time_fc48591")}
        </div>
      ) : (
        <div className="space-y-3">
          {discussions.map((discussion) => (
            <DiscussionCard key={discussion.id} discussion={discussion} />
          ))}
        </div>
      )}
    </section>
  );
}

function DiscussionCard({ discussion }: { discussion: Discussion }) {
  const formatRelativeTime = useRelativeTime();
  const translateUi = useUiTranslations('Ui');
  return (
    <Link
      href={`/discussion/${discussion.id}` as any}
      className="rounded-[var(--r)] p-2 hover:bg-white/[0.04] transition-colors block"
    >
      <div className="flex gap-3">
        {/* Vote score */}
        <div className="flex flex-col items-center justify-center flex-shrink-0 w-10">
          <ChevronUp
            size={14}
            className={discussion.score > 0 ? 'text-orange-400' : 'text-white/30'}
          />
          <span
            className={`text-sm font-bold ${discussion.score > 0 ? 'text-orange-400' : discussion.score < 0 ? 'text-blue-400' : 'text-white/50'}`}
          >
            {discussion.score}
          </span>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-white truncate mb-1">{discussion.title}</h3>

          {/* Content link or General badge */}
          {discussion.contentId && discussion.content ? (
            <span className="inline-flex items-center gap-1 text-xs text-violet-400 mb-1.5">
              <ContentTypeIcon contentTypeId={discussion.content?.contentTypeId} />
              <span className="truncate">{discussion.content.title}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-400 mb-1.5">
              <Globe size={11} />
              {translateUi("general_9239ee2")}
            </span>
          )}

          <p className="text-xs text-white/50 line-clamp-1">{discussion.description}</p>

          {/* Footer */}
          <div className="flex items-center gap-3 mt-2 text-xs text-white/40">
            <span className="flex items-center gap-1">
              <div className="w-6 h-6 rounded-full bg-violet-500 overflow-hidden flex-shrink-0">
                {discussion.author.picturePath ? (
                  <Image
                    src={discussion.author.picturePath}
                    alt={discussion.author.username}
                    width={24}
                    height={24}
                    className="object-cover w-full h-full"
                  />
                ) : (
                  <span className="flex items-center justify-center w-full h-full text-white text-[10px] font-bold">
                    {discussion.author.username.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              {discussion.author.username}
            </span>

            <span className="flex items-center gap-1">
              <MessageSquare size={12} />
              {discussion.commentCount}
            </span>

            <span>{formatRelativeTime(discussion.createdAt)}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
