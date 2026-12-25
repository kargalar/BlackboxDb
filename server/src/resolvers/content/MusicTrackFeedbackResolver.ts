import { createHash } from "node:crypto";
import { Arg, Authorized, Ctx, Field, Float, InputType, Int, Mutation, ObjectType, Query, Resolver } from "type-graphql";
import type { GraphQLContext } from "../../context";
import { MUSIC_CONTENT_TYPE_ID } from "../../lib/musicAlbum";
import { getMusicAlbumCatalog } from "../../lib/musicAlbumCatalog";
import type { StoredMusicAlbum } from "../../types/MusicAlbum";

@InputType()
class MusicTrackTarget {
  @Field(() => String) albumId!: string;
  @Field(() => Int) discNumber!: number;
  @Field(() => Int) trackNumber!: number;
  @Field(() => String) title!: string;
}

@ObjectType()
class MusicTrackRatingSummary {
  @Field(() => Int) discNumber!: number;
  @Field(() => Int) trackNumber!: number;
  @Field(() => Float, { nullable: true }) myRating!: number | null;
  @Field(() => Float, { nullable: true }) averageRating!: number | null;
  @Field(() => Int) ratingCount!: number;
}

@ObjectType()
class MusicTrackCommentEntry {
  @Field(() => Int) id!: number;
  @Field(() => String) authorId!: string;
  @Field(() => String) username!: string;
  @Field(() => String) body!: string;
  @Field(() => Date) createdAt!: Date;
}

@ObjectType()
class MusicTrackCommentsPage {
  @Field(() => [MusicTrackCommentEntry]) items!: MusicTrackCommentEntry[];
  @Field(() => Int, { nullable: true }) nextCursor!: number | null;
}

async function getAlbumTracks(prisma: GraphQLContext["prisma"], albumId: string) {
  const row = await prisma.content.findUnique({
    where: { id: albumId, isDeleted: false, contentTypeId: MUSIC_CONTENT_TYPE_ID },
    select: { musicAlbum: true },
  });
  const album = row?.musicAlbum as unknown as StoredMusicAlbum | undefined;
  if (!album) throw new Error("Music album not found");

  const spotifyId = album.spotifyUrl.match(/^https:\/\/open\.spotify\.com\/album\/([a-zA-Z0-9]{22})$/)?.[1];
  const catalog = album.openCatalog ?? (album.chart && spotifyId ? await getMusicAlbumCatalog(spotifyId, album) : null);
  const tracks = catalog?.tracks.length
    ? catalog.tracks.map((track) => ({
        title: track.title, discNumber: track.discNumber, trackNumber: track.trackNumber,
        identity: track.recordingUrl?.match(/^https:\/\/musicbrainz\.org\/recording\/([a-f\d-]{36})$/i)?.[1],
      }))
    : album.tracks.map((track, index) => ({
        title: track.title, discNumber: 1, trackNumber: index + 1, identity: track.spotifyUrl,
      }));

  const occurrences = new Map<string, number>();
  return tracks.map((track) => {
    const identity = track.identity ?? track.title.normalize("NFKC").trim().toLowerCase();
    const hash = createHash("sha256").update(identity).digest("hex");
    const occurrence = (occurrences.get(hash) ?? 0) + 1;
    occurrences.set(hash, occurrence);
    return { ...track, trackKey: `${hash}:${occurrence}` };
  });
}

async function resolveTrack(prisma: GraphQLContext["prisma"], target: MusicTrackTarget) {
  const tracks = await getAlbumTracks(prisma, target.albumId);
  const track = tracks.find(({ discNumber, trackNumber, title }) =>
    discNumber === target.discNumber && trackNumber === target.trackNumber && title === target.title,
  );
  if (!track) throw new Error("Music track not found");
  return { albumId: target.albumId, trackKey: track.trackKey };
}

function commentBody(body: string) {
  const text = body.trim();
  if (!text || text.length > 3000) throw new Error("A track comment requires 1–3000 characters");
  return text;
}

const commentSelect = {
  id: true, authorId: true, body: true, createdAt: true, author: { select: { username: true } },
} as const;

@Resolver()
export class MusicTrackFeedbackResolver {
  @Query(() => [MusicTrackRatingSummary])
  async musicTrackRatings(
    @Arg("albumId", () => String) albumId: string,
    @Ctx() { prisma, user }: GraphQLContext,
  ): Promise<MusicTrackRatingSummary[]> {
    const tracks = await getAlbumTracks(prisma, albumId);
    if (!tracks.length) return [];
    const scope = { albumId, trackKey: { in: tracks.map(({ trackKey }) => trackKey) } };
    const [ratings, ownRatings] = await Promise.all([
      prisma.musicTrackRating.groupBy({
        by: ["trackKey"], where: { ...scope, user: { isDeleted: false } },
        _avg: { rating: true }, _count: { _all: true },
      }),
      user ? prisma.musicTrackRating.findMany({ where: { ...scope, userId: user.id } }) : [],
    ]);
    const totals = new Map(ratings.map((rating) => [rating.trackKey, rating]));
    const personal = new Map(ownRatings.map(({ trackKey, rating }) => [trackKey, Number(rating)]));
    return tracks.map(({ trackKey, discNumber, trackNumber }) => {
      const summary = totals.get(trackKey);
      return {
        discNumber, trackNumber, myRating: personal.get(trackKey) ?? null,
        averageRating: summary?._avg.rating == null ? null : Number(summary._avg.rating),
        ratingCount: summary?._count._all ?? 0,
      };
    });
  }

  @Authorized()
  @Mutation(() => Boolean)
  async rateMusicTrack(
    @Arg("track", () => MusicTrackTarget) track: MusicTrackTarget,
    @Arg("rating", () => Float, { nullable: true }) rating: number | null | undefined,
    @Ctx() { prisma, user }: GraphQLContext,
  ): Promise<boolean> {
    if (!user) throw new Error("Not authenticated");
    if (rating != null && (rating < 0.5 || rating > 10 || !Number.isInteger(rating * 2))) {
      throw new Error("A track rating must be between 0.5 and 10 in half-point increments");
    }
    const identity = { ...await resolveTrack(prisma, track), userId: user.id };
    if (rating == null) {
      await prisma.musicTrackRating.deleteMany({ where: identity });
    } else {
      await prisma.musicTrackRating.upsert({
        where: { albumId_trackKey_userId: identity }, create: { ...identity, rating }, update: { rating },
      });
    }
    return true;
  }

  @Query(() => MusicTrackCommentsPage)
  async musicTrackComments(
    @Arg("track", () => MusicTrackTarget) track: MusicTrackTarget,
    @Arg("beforeId", () => Int, { nullable: true }) beforeId: number | null | undefined,
    @Ctx() { prisma }: GraphQLContext,
  ): Promise<MusicTrackCommentsPage> {
    const scope = await resolveTrack(prisma, track);
    const pageSize = 20;
    const comments = await prisma.musicTrackComment.findMany({
      where: { ...scope, author: { isDeleted: false }, ...(beforeId != null ? { id: { lt: beforeId } } : {}) },
      orderBy: { id: "desc" }, take: pageSize + 1, select: commentSelect,
    });
    const page = comments.slice(0, pageSize);
    return {
      items: page.map(({ author, ...comment }) => ({ ...comment, username: author.username })),
      nextCursor: comments.length > pageSize ? page[pageSize - 1].id : null,
    };
  }

  @Authorized()
  @Mutation(() => Boolean)
  async addMusicTrackComment(
    @Arg("track", () => MusicTrackTarget) track: MusicTrackTarget,
    @Arg("body", () => String) body: string,
    @Ctx() { prisma, user }: GraphQLContext,
  ): Promise<boolean> {
    if (!user) throw new Error("Not authenticated");
    const text = commentBody(body);
    const scope = await resolveTrack(prisma, track);
    await prisma.musicTrackComment.create({ data: { ...scope, authorId: user.id, body: text } });
    return true;
  }

  @Authorized()
  @Mutation(() => Boolean)
  async editMusicTrackComment(
    @Arg("track", () => MusicTrackTarget) track: MusicTrackTarget,
    @Arg("commentId", () => Int) id: number,
    @Arg("body", () => String) body: string,
    @Ctx() { prisma, user }: GraphQLContext,
  ): Promise<boolean> {
    if (!user) throw new Error("Not authenticated");
    const text = commentBody(body);
    const scope = await resolveTrack(prisma, track);
    const result = await prisma.musicTrackComment.updateMany({
      where: { ...scope, id, authorId: user.id }, data: { body: text },
    });
    return result.count > 0;
  }

  @Authorized()
  @Mutation(() => Boolean)
  async deleteMusicTrackComment(
    @Arg("track", () => MusicTrackTarget) track: MusicTrackTarget,
    @Arg("commentId", () => Int) id: number,
    @Ctx() { prisma, user }: GraphQLContext,
  ): Promise<boolean> {
    if (!user) throw new Error("Not authenticated");
    const scope = await resolveTrack(prisma, track);
    const result = await prisma.musicTrackComment.deleteMany({
      where: { ...scope, id, ...(user.isAdmin || user.isModerator ? {} : { authorId: user.id }) },
    });
    return result.count > 0;
  }
}
