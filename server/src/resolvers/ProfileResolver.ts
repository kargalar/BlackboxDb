import {
  Arg,
  Ctx,
  Field,
  Int,
  ObjectType,
  Query,
  Resolver,
} from "type-graphql";
import type { GraphQLContext } from "../context";
import {
  buildMeaningfulUserContentLogWhere,
  dedupeLatestLogsByContent,
} from "../services/UserContentService";
import { Content } from "../types/Content";
import { convertContentForGraphQL } from "./content/ContentUtils";

@ObjectType()
class ProfileContentCounts {
  @Field(() => Int) movies = 0;
  @Field(() => Int) tv = 0;
  @Field(() => Int) games = 0;
  @Field(() => Int) books = 0;
  @Field(() => Int) boardGames = 0;
  @Field(() => Int) music = 0;
  @Field(() => Int) concerts = 0;
  @Field(() => Int) theater = 0;
}

@ObjectType()
class ProfileActivityDay {
  @Field(() => String) day: string;
  @Field(() => Int) count: number;
}

@ObjectType()
class ProfileLibrarySummary {
  @Field(() => ProfileContentCounts) counts: ProfileContentCounts;
  @Field(() => [Content]) recent: Content[];
  @Field(() => [Content]) continuing: Content[];
  @Field(() => [ProfileActivityDay]) activityDays: ProfileActivityDay[];
}

@ObjectType()
class ProfileActivityPage {
  @Field(() => [Content]) items: Content[];
  @Field(() => Int, { nullable: true }) nextOffset: number | null;
}

@ObjectType()
class ProfileFollowSummary {
  @Field(() => Int) followersCount: number;
  @Field(() => Int) followingCount: number;
  @Field(() => Boolean) isFollowing: boolean;
}

const contentTypes = {
  MOVIE: "movies",
  TV: "tv",
  GAME: "games",
  BOOK: "books",
  "BOARD-GAME": "boardGames",
  MUSIC: "music",
  CONCERT: "concerts",
  THEATER: "theater",
} as const;
const contentTypesBySlug = {
  movie: "movies",
  tv: "tv",
  game: "games",
  book: "books",
  "board-game": "boardGames",
  music: "music",
  concert: "concerts",
  theater: "theater",
} as const;
const recentLimits = {
  movies: 15,
  tv: 10,
  games: 10,
  books: 10,
  boardGames: 10,
  music: 10,
  concerts: 10,
  theater: 10,
};
const activityPageSize = 8;
const supportedTypes = Object.keys(contentTypes);
const supportedSlugs = Object.keys(contentTypesBySlug);

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

async function getLatestLibraryLogs(
  prisma: GraphQLContext["prisma"],
  userId: string,
) {
  const logs = await prisma.userContentLog.findMany({
    where: buildMeaningfulUserContentLogWhere({
      userId,
      content: {
        isDeleted: false,
        contentType: {
          OR: [
            { name: { in: supportedTypes } },
            { slug: { in: supportedSlugs } },
          ],
        },
      },
    }),
    orderBy: [{ date: "desc" }, { updatedAt: "desc" }, { id: "desc" }],
    select: {
      contentId: true,
      date: true,
      rating: true,
      isConsumed: true,
      isContinuing: true,
      isFavorite: true,
      isConsumeLater: true,
      content: { select: { contentType: { select: { name: true, slug: true } } } },
    },
  });
  return dedupeLatestLogsByContent(logs);
}

type ProfileLog = Awaited<ReturnType<typeof getLatestLibraryLogs>>[number];

function withLog(content: Content, log: ProfileLog): Content {
  return {
    ...content,
    isConsumed: log.isConsumed,
    isFavorite: log.isFavorite,
    isConsumeLater: log.isConsumeLater,
    userIsContinuing: log.isContinuing,
    userRating: log.rating === null ? undefined : Number(log.rating),
    userDate: log.date,
  };
}

@Resolver()
export class ProfileResolver {
  @Query(() => ProfileFollowSummary)
  async profileFollowSummary(
    @Arg("userId", () => String) userId: string,
    @Ctx() { prisma, user }: GraphQLContext,
  ): Promise<ProfileFollowSummary> {
    const [followersCount, followingCount, follow] = await Promise.all([
      prisma.userFollow.count({
        where: { followingUserId: userId, user: { isDeleted: false } },
      }),
      prisma.userFollow.count({
        where: { userId, followingUser: { isDeleted: false } },
      }),
      user && user.id !== userId
        ? prisma.userFollow.findUnique({
            where: {
              userId_followingUserId: {
                userId: user.id,
                followingUserId: userId,
              },
            },
            select: { id: true },
          })
        : null,
    ]);
    return { followersCount, followingCount, isFollowing: Boolean(follow) };
  }

  @Query(() => ProfileLibrarySummary)
  async profileLibrarySummary(
    @Arg("userId", () => String) userId: string,
    @Arg("includeHome", () => Boolean, { defaultValue: false })
    includeHome: boolean,
    @Ctx() { prisma }: GraphQLContext,
  ): Promise<ProfileLibrarySummary> {
    const logs = await getLatestLibraryLogs(prisma, userId);
    const counts = new ProfileContentCounts();
    const recentCounts = new ProfileContentCounts();
    const recent: ProfileLog[] = [];
    const continuing: ProfileLog[] = [];
    const days = new Map<string, number>();

    for (const log of logs) {
      const slugKey = log.content.contentType.slug?.toLowerCase();
      const nameKey = log.content.contentType.name?.toUpperCase();
      const type =
        (slugKey
          ? contentTypesBySlug[slugKey as keyof typeof contentTypesBySlug]
          : undefined) ??
        (nameKey
          ? contentTypes[nameKey as keyof typeof contentTypes]
          : undefined);
      if (!type) continue;
      if (log.isConsumed) counts[type]++;
      if (!includeHome) continue;

      if (log.isConsumed) {
        const day = dayKey(log.date);
        days.set(day, (days.get(day) ?? 0) + 1);
      }
      if (
        (log.isConsumed || Number(log.rating) > 0 || log.isContinuing) &&
        recentCounts[type] < recentLimits[type]
      ) {
        recent.push(log);
        recentCounts[type]++;
      }
      if (log.isContinuing && continuing.length < 20) continuing.push(log);
    }

    const ids = [
      ...new Set([...recent, ...continuing].map((log) => log.contentId)),
    ];
    if (ids.length === 0)
      return { counts, recent: [], continuing: [], activityDays: [] };

    const [contents, reviews] = await Promise.all([
      prisma.content.findMany({
        where: { id: { in: ids }, isDeleted: false },
        select: {
          id: true,
          title: true,
          originalTitle: true,
          tmdbRating: true,
          releaseDate: true,
          venueName: true,
          venueCity: true,
          musicAlbum: true,
          ratingDistribution: true,
          posterImageId: true,
          contentTypeId: true,
          contentType: true,
          images: { select: { id: true, type: true, filePath: true } },
          userContentPreferences: {
            where: { userId },
            select: { posterImageId: true },
          },
        },
      }),
      prisma.discussion.findMany({
        where: {
          authorId: userId,
          contentId: { in: ids },
          type: "comment",
          isDeleted: false,
        },
        distinct: ["contentId"],
        select: { contentId: true },
      }),
    ]);
    const reviewed = new Set(reviews.map((review) => review.contentId));
    const byId = new Map(contents.map((content) => [content.id, content]));
    const hydrate = (items: ProfileLog[]) =>
      items.flatMap((log) => {
        const content = byId.get(log.contentId);
        if (!content) return [];
        const [preference] = content.userContentPreferences;
        const card = convertContentForGraphQL(
          content,
          preference?.posterImageId,
        );
        return [
          { ...withLog(card, log), hasReview: reviewed.has(log.contentId) },
        ];
      });

    return {
      counts,
      recent: hydrate(recent),
      continuing: hydrate(continuing),
      activityDays: [...days].map(([day, count]) => ({ day, count })),
    };
  }

  @Query(() => ProfileActivityPage)
  async profileLibraryActivity(
    @Arg("userId", () => String) userId: string,
    @Arg("day", () => String, { nullable: true }) day: string | undefined,
    @Arg("offset", () => Int, { defaultValue: 0 }) offset: number,
    @Ctx() { prisma }: GraphQLContext,
  ): Promise<ProfileActivityPage> {
    const logs = await getLatestLibraryLogs(prisma, userId);
    const start = Math.max(0, offset);
    const page = logs
      .filter((log) => log.isConsumed && (!day || dayKey(log.date) === day))
      .slice(start, start + activityPageSize + 1);
    const nextOffset =
      page.length > activityPageSize ? start + activityPageSize : null;
    const visible = page.slice(0, activityPageSize);
    if (visible.length === 0) return { items: [], nextOffset };

    const contents = await prisma.content.findMany({
      where: {
        id: { in: visible.map((log) => log.contentId) },
        isDeleted: false,
      },
      select: {
        id: true,
        title: true,
        originalTitle: true,
        contentTypeId: true,
        contentType: true,
      },
    });
    const byId = new Map(contents.map((content) => [content.id, content]));
    const items = visible.flatMap((log) => {
      const content = byId.get(log.contentId);
      return content ? [withLog(content as Content, log)] : [];
    });
    return { items, nextOffset };
  }
}
