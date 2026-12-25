'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check, ChevronDown, ChevronUp, CircleSlash, Heart, Play, Star, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslations } from 'next-intl';
import { useRelativeTime } from '@/i18n/use-relative-time';
import { apolloClient } from '@/lib/apollo-client';
import { formatRating } from '@/lib/formatRating';
import {
  GET_FRIENDS_ACTIVITY_FOR_CONTENT,
  type GetFriendsActivityForContentData,
} from '@/services/graphql/userContent';

type FriendActivity = GetFriendsActivityForContentData['friendsActivityForContent'][number];

interface ContentFriendsActivityProps {
  contentId: string;
}

const FRIEND_ACTIVITY_LIMIT = 20;
const INITIAL_VISIBLE_FRIENDS = 8;
const STATUS_OPTIONS = [
  { field: 'isAbandoned', key: 'abandoned', Icon: CircleSlash },
  { field: 'isContinuing', key: 'continuing', Icon: Play },
  { field: 'isConsumed', key: 'consumed', Icon: Check },
] as const;

function FriendsPanel({ friends }: { friends: FriendActivity[] }) {
  const t = useTranslations('ContentFriendsActivity');
  const formatRelativeTime = useRelativeTime();
  const headingId = useId();
  const listId = useId();
  const [expanded, setExpanded] = useState(false);
  const [now] = useState(() => new Date());

  const visibleFriends = expanded ? friends : friends.slice(0, INITIAL_VISIBLE_FRIENDS);

  const { averageRating, favoriteCount } = useMemo(() => {
    const rated = friends.filter((f): f is FriendActivity & { rating: number } => f.rating != null);
    const avg =
      rated.length > 0
        ? rated.reduce((sum, item) => sum + item.rating, 0) / rated.length
        : null;
    const favs = friends.filter((f) => f.isFavorite).length;
    return { averageRating: avg, favoriteCount: favs };
  }, [friends]);

  const formatActivityDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? t('recently') : formatRelativeTime(date, now);
  };

  return (
    <section aria-labelledby={headingId}>
      <div className="content-friends-panel overflow-hidden rounded-2xl border border-white/[0.08] p-4 sm:p-5">
        {/* Header */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-neutral-200">
              <Users size={17} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id={headingId} className="truncate text-sm font-semibold tracking-tight text-white sm:text-base">
                {t('title')}
              </h3>
              <p className="text-xs text-neutral-400">
                {t('friendCount', { count: friends.length })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {favoriteCount > 0 && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/20 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300"
                title={t('status.favorite')}
              >
                <Heart size={12} fill="currentColor" aria-hidden="true" />
                <span className="tabular-nums">{favoriteCount}</span>
              </span>
            )}
            {averageRating != null && (
              <span
                className="content-friend-rating inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 px-2.5 py-1 text-xs font-semibold tabular-nums"
                aria-label={t('ratingLabel', { rating: formatRating(averageRating) })}
                title={t('ratingLabel', { rating: formatRating(averageRating) })}
              >
                <Star size={12} fill="currentColor" aria-hidden="true" />
                <span>{formatRating(averageRating)}</span>
              </span>
            )}
          </div>
        </div>

        {/* Friends Grid */}
        <ul
          id={listId}
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {visibleFriends.map((friend) => {
            const status = STATUS_OPTIONS.find((option) => friend[option.field]);
            return (
              <li key={friend.userId} className="min-w-0">
                <Link
                  href={`/profile/${encodeURIComponent(friend.user.username)}`}
                  className="content-friend-card group flex h-full items-center gap-3 rounded-xl border border-white/[0.07] px-3 py-2.5 transition-all duration-150 hover:border-white/20"
                >
                  {/* Avatar + Favorite Badge */}
                  <div className="relative shrink-0">
                    <span className="content-friend-avatar relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-full text-sm font-semibold text-neutral-200 ring-1 ring-white/10 transition-all group-hover:ring-white/30">
                      {friend.user.picturePath ? (
                        <Image
                          src={friend.user.picturePath}
                          alt=""
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                      ) : (
                        friend.user.username.charAt(0).toUpperCase()
                      )}
                    </span>
                    {friend.isFavorite && (
                      <span
                        className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-rose-500 text-white ring-2 ring-neutral-950"
                        title={t('status.favorite')}
                      >
                        <Heart size={9} fill="currentColor" aria-hidden="true" />
                        <span className="sr-only">{t('status.favorite')}</span>
                      </span>
                    )}
                  </div>

                  {/* Name, Status & Relative Time */}
                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate text-sm font-semibold text-neutral-100 transition-colors group-hover:text-white"
                      title={friend.user.username}
                    >
                      {friend.user.username}
                    </p>
                    <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] leading-none">
                      {status && (
                        <span
                          className="content-friend-status inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 font-medium whitespace-nowrap"
                          data-status={status.key}
                        >
                          <status.Icon size={10} aria-hidden="true" />
                          <span>{t(`status.${status.key}`)}</span>
                        </span>
                      )}
                      <span className="truncate whitespace-nowrap text-neutral-500">
                        {formatActivityDate(friend.updatedAt)}
                      </span>
                    </div>
                  </div>

                  {/* Rating */}
                  {friend.rating != null && (
                    <span
                      className="content-friend-rating inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold tabular-nums leading-none"
                      aria-label={t('ratingLabel', { rating: formatRating(friend.rating) })}
                      title={t('ratingLabel', { rating: formatRating(friend.rating) })}
                    >
                      <Star size={11} fill="currentColor" aria-hidden="true" />
                      <span>{formatRating(friend.rating)}</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Expand / Collapse Footer */}
        {friends.length > INITIAL_VISIBLE_FRIENDS && (
          <div className="mt-3.5 flex justify-center border-t border-white/[0.06] pt-3">
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={listId}
              onClick={() => setExpanded((value) => !value)}
              className="content-friends-toggle inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 px-4 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:border-white/25 hover:text-white"
            >
              {expanded
                ? t('showLess')
                : t('showMore', { count: friends.length - INITIAL_VISIBLE_FRIENDS })}
              {expanded ? (
                <ChevronUp size={14} aria-hidden="true" />
              ) : (
                <ChevronDown size={14} aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default function ContentFriendsActivity({ contentId }: ContentFriendsActivityProps) {
  const { user } = useAuth();
  const userId = user?.id;
  const [activity, setActivity] = useState<{
    contentId: string;
    userId: string;
    friends: FriendActivity[];
  } | null>(null);

  useEffect(() => {
    if (!userId || !contentId) return;
    let active = true;
    const fetchFriendsActivity = async () => {
      try {
        const { data } = await apolloClient.query<GetFriendsActivityForContentData>({
          query: GET_FRIENDS_ACTIVITY_FOR_CONTENT,
          variables: { contentId, limit: FRIEND_ACTIVITY_LIMIT },
          fetchPolicy: 'network-only',
        });
        if (!active) return;
        // Repeat consumption logs should not create multiple rows for the same friend.
        const uniqueFriends = new Map<string, FriendActivity>();
        for (const friend of data?.friendsActivityForContent ?? []) {
          if (friend.user && !uniqueFriends.has(friend.userId))
            uniqueFriends.set(friend.userId, friend);
        }
        setActivity({ contentId, userId, friends: [...uniqueFriends.values()] });
      } catch (error) {
        if (active) console.error('[ContentFriendsActivity] Error:', error);
      }
    };
    void fetchFriendsActivity();
    return () => {
      active = false;
    };
  }, [userId, contentId]);

  if (
    !userId ||
    activity?.userId !== userId ||
    activity?.contentId !== contentId ||
    !activity.friends.length
  )
    return null;
  return <FriendsPanel key={`${userId}:${contentId}`} friends={activity.friends} />;
}
