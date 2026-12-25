import { gql } from '@apollo/client';
import { apolloClient } from '@/lib/apollo-client';
import { adaptContentForComponents } from '@/services/database/contentService';
import type { Content } from '@/types/content';

type ProfileCards = { movies: Content[]; tv: Content[]; games: Content[]; books: Content[] };
export type ProfileContentCounts = Record<keyof ProfileCards, number>;
export type ProfileActivityDay = { day: string; count: number };

const CARD_FIELDS = gql`
  fragment ProfileCardFields on Content {
    id
    title
    posterUrl
    ratingDistribution
    tmdbRating
    releaseDate
    venueName
    venueCity
    musicAlbum {
      artist
    }
    contentTypeId
    contentType {
      id
      name
      slug
    }
  }
`;

const LIBRARY_SUMMARY = gql`
  query ProfileLibrarySummary($userId: String!, $includeHome: Boolean!) {
    profileLibrarySummary(userId: $userId, includeHome: $includeHome) {
      counts {
        movies
        tv
        games
        books
      }
      recent @include(if: $includeHome) {
        ...ProfileLibraryCardFields
      }
      continuing @include(if: $includeHome) {
        ...ProfileLibraryCardFields
      }
      activityDays @include(if: $includeHome) {
        day
        count
      }
    }
  }
  fragment ProfileLibraryCardFields on Content {
    ...ProfileCardFields
    userDate
    userRating
    isConsumed
    isFavorite
    isConsumeLater
    userIsContinuing
    hasReview
  }
  ${CARD_FIELDS}
`;

const FEATURED = gql`
  query ProfileFeatured($userId: String!) {
    movies: userFeaturedContent(userId: $userId, contentType: "MOVIE") {
      ...ProfileCardFields
    }
    tv: userFeaturedContent(userId: $userId, contentType: "TV") {
      ...ProfileCardFields
    }
    games: userFeaturedContent(userId: $userId, contentType: "GAME") {
      ...ProfileCardFields
    }
    books: userFeaturedContent(userId: $userId, contentType: "BOOK") {
      ...ProfileCardFields
    }
  }
  ${CARD_FIELDS}
`;

const FOLLOW_SUMMARY = gql`
  query ProfileFollowSummary($userId: String!) {
    profileFollowSummary(userId: $userId) {
      followersCount
      followingCount
      isFollowing
    }
  }
`;

const LIBRARY_ACTIVITY = gql`
  query ProfileLibraryActivity($userId: String!, $day: String, $offset: Int!) {
    profileLibraryActivity(userId: $userId, day: $day, offset: $offset) {
      nextOffset
      items {
        id
        title
        contentType {
          id
          name(localized: false)
        }
        userDate
        userRating
      }
    }
  }
`;

export interface ProfileFollowSummary {
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
}

interface LibrarySummary {
  counts: ProfileContentCounts;
  recent?: Content[];
  continuing?: Content[];
  activityDays?: ProfileActivityDay[];
}

export async function getProfileLibrarySummary(userId: string, includeHome: boolean) {
  const { data } = await apolloClient.query<{ profileLibrarySummary: LibrarySummary }>({
    query: LIBRARY_SUMMARY,
    variables: { userId, includeHome },
    fetchPolicy: 'no-cache',
    context: { queryDeduplication: false },
  });
  if (!data) throw new Error('Profile library summary missing');
  const summary = data.profileLibrarySummary;
  return {
    counts: summary.counts,
    recent: (summary.recent ?? []).map(adaptContentForComponents),
    continuing: (summary.continuing ?? []).map(adaptContentForComponents),
    activityDays: summary.activityDays ?? [],
  };
}

export async function getProfileFeatured(userId: string) {
  const { data } = await apolloClient.query<ProfileCards>({
    query: FEATURED,
    variables: { userId },
    fetchPolicy: 'no-cache',
  });
  if (!data) throw new Error('Profile featured content missing');
  return {
    movies: data.movies.map(adaptContentForComponents),
    tv: data.tv.map(adaptContentForComponents),
    games: data.games.map(adaptContentForComponents),
    books: data.books.map(adaptContentForComponents),
  };
}

export async function getProfileFollowSummary(userId: string) {
  const { data } = await apolloClient.query<{ profileFollowSummary: ProfileFollowSummary }>({
    query: FOLLOW_SUMMARY,
    variables: { userId },
    fetchPolicy: 'no-cache',
  });
  if (!data) throw new Error('Profile follower summary missing');
  return data.profileFollowSummary;
}

export async function getProfileLibraryActivity(
  userId: string,
  day: string | undefined,
  offset: number
) {
  const { data } = await apolloClient.query<{
    profileLibraryActivity: { items: Content[]; nextOffset: number | null };
  }>({
    query: LIBRARY_ACTIVITY,
    variables: { userId, day, offset },
    fetchPolicy: 'no-cache',
  });
  if (!data) throw new Error('Profile library activity missing');
  return {
    items: data.profileLibraryActivity.items.map(adaptContentForComponents),
    nextOffset: data.profileLibraryActivity.nextOffset,
  };
}
