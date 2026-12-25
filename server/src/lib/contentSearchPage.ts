import { Prisma, type PrismaClient } from "@prisma/client";
import { getLengthFieldForContentType } from "../resolvers/content/ContentQueryHelpers";
import { normalizePageOffset, normalizePageSize } from "./pagination";

interface SearchPageOptions {
  where: Prisma.ContentWhereInput;
  searchQuery?: string;
  contentTypeId?: number;
  ratingMin?: number;
  ratingMax?: number;
  sortBy?: string;
  sortOrder?: string;
  userId?: string;
  limit: number;
  offset: number;
}

export interface ContentSearchPage {
  ids: string[];
  total: number;
}

const SEARCH_RELEVANCE = {
  titleThreshold: 0.1,
  descriptionThreshold: 0.05,
  originalTitleWeight: 0.9,
  alternativeTitleWeight: 0.85,
  descriptionWeight: 0.5,
} as const;

const durationColumns = {
  runtime: Prisma.sql`c.runtime`,
  averageDuration: Prisma.sql`c.average_duration`,
  pageCount: Prisma.sql`c.page_count`,
};

export function standardContentSearchOrder(
  options: SearchPageOptions,
): Prisma.ContentOrderByWithRelationInput[] {
  const direction = options.sortOrder === "asc" ? "asc" : "desc";
  switch (options.sortBy) {
    case "musicChart":
      return [{ musicChartRank: { sort: direction === "desc" ? "asc" : "desc", nulls: "last" } }, { title: "asc" }, { id: "asc" }];
    case "popularity":
      return [
        { consumeCount: direction },
        { favoriteCount: "desc" },
        { createdAt: "desc" },
        { id: "asc" },
      ];
    case "title":
      return [{ title: direction }, { id: "asc" }];
    case "releaseDate":
      return [{ releaseDate: direction }, { id: "asc" }];
    case "duration":
      return [
        {
          [getLengthFieldForContentType(options.contentTypeId) ?? "runtime"]: {
            sort: direction,
            nulls: "last",
          },
        },
        { createdAt: "desc" },
        { id: "asc" },
      ];
    default:
      return [{ createdAt: "desc" }, { id: "asc" }];
  }
}

/** Returns only a page of identifiers; computed ratings and log dates stay in PostgreSQL. */
export async function getContentSearchPage(
  prisma: PrismaClient,
  options: SearchPageOptions,
): Promise<ContentSearchPage> {
  const limit = normalizePageSize(options.limit);
  const offset = normalizePageOffset(options.offset);
  const query = options.searchQuery?.trim().normalize("NFC");
  const pattern = query ? `%${query.replace(/[\\%_]/g, "\\$&")}%` : "";
  const hasRatingFilter =
    options.ratingMin !== undefined || options.ratingMax !== undefined;
  const needsUserDate = options.sortBy === "userDate" && !!options.userId;
  if (
    !query &&
    !hasRatingFilter &&
    !needsUserDate &&
    options.sortBy !== "rating"
  ) {
    const total = await prisma.content.count({ where: options.where });
    const page = await prisma.content.findMany({
      where: options.where,
      select: { id: true },
      orderBy: standardContentSearchOrder(options),
      take: limit,
      skip: offset,
    });
    return { total, ids: page.map((content) => content.id) };
  }

  const conditions: Prisma.Sql[] = [Prisma.sql`c.is_deleted = false`];
  const expansionFilter = options.where.detailForExpansion;
  const mainGamesOnly =
    expansionFilter != null && "is" in expansionFilter && expansionFilter.is === null;
  const searchPackages = mainGamesOnly && Boolean(query);
  const packageMatch = searchPackages
    ? Prisma.sql`c.id IN (SELECT id FROM matching_package_parents)`
    : Prisma.sql`FALSE`;
  if (mainGamesOnly) {
    conditions.push(Prisma.sql`NOT EXISTS (
      SELECT 1 FROM expansion e WHERE e.detail_content_id = c.id
    )`);
  }
  // Common searches need no candidate list. Complex relation filters retain Prisma's semantics.
  const hasComplexFilters =
    (options.where.contentTypeId !== undefined &&
      typeof options.where.contentTypeId !== "number") ||
    Object.keys(options.where).some(
      (key) =>
        !["isDeleted", "contentTypeId"].includes(key) &&
        !(mainGamesOnly && key === "detailForExpansion"),
    );
  if (hasComplexFilters) {
    const candidates = await prisma.content.findMany({
      where: options.where,
      select: { id: true },
    });
    if (!candidates.length) return { total: 0, ids: [] };
    conditions.push(
      Prisma.sql`c.id = ANY(${candidates.map((content) => content.id)}::text[])`,
    );
  } else if (typeof options.where.contentTypeId === "number") {
    conditions.push(
      Prisma.sql`c.content_type_id = ${options.where.contentTypeId}`,
    );
  }

  const averageRating = Prisma.sql`CASE WHEN c.total_rating_votes > 0 THEN COALESCE(c.total_rating_score, 0) / c.total_rating_votes ELSE COALESCE(c.tmdb_rating, 0) END`;
  if (options.ratingMin !== undefined)
    conditions.push(Prisma.sql`${averageRating} >= ${options.ratingMin}`);
  if (options.ratingMax !== undefined)
    conditions.push(Prisma.sql`${averageRating} <= ${options.ratingMax}`);
  if (query) {
    conditions.push(Prisma.sql`(
      SIMILARITY(c.title, ${query}) > ${SEARCH_RELEVANCE.titleThreshold}
      OR SIMILARITY(c.description, ${query}) > ${SEARCH_RELEVANCE.descriptionThreshold}
      OR c.title ILIKE ${pattern} OR c.original_title ILIKE ${pattern} OR c.isbn ILIKE ${pattern}
      OR c.venue_name ILIKE ${pattern} OR c.venue_city ILIKE ${pattern} OR c.tour_name ILIKE ${pattern} OR c.original_work ILIKE ${pattern}
      OR (c.content_type_id = 5 AND c.music_album->>'artist' ILIKE ${pattern})
      OR EXISTS (SELECT 1 FROM unnest(c.alternative_titles) AS alt(title) WHERE alt.title ILIKE ${pattern})
      OR c.id IN (SELECT ct.content_id FROM content_translation ct WHERE ct.title ILIKE ${pattern})
      OR EXISTS (SELECT 1 FROM book_publication bp WHERE bp.content_id = c.id AND (bp.isbn ILIKE ${pattern} OR bp.title ILIKE ${pattern}))
      OR ${packageMatch}
    )`);
  }

  const direction =
    options.sortOrder === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`;
  const ordering: Array<{
    expression: Prisma.Sql;
    direction: Prisma.Sql;
    nulls?: Prisma.Sql;
  }> = [];
  const add = (expression: Prisma.Sql, order = direction, nulls?: Prisma.Sql) =>
    ordering.push({ expression, direction: order, nulls });
  if (query && !options.sortBy) {
    add(
      Prisma.sql`GREATEST(
        SIMILARITY(c.title, ${query}),
        SIMILARITY(c.original_title, ${query}) * ${SEARCH_RELEVANCE.originalTitleWeight},
        (SELECT MAX(SIMILARITY(alt.title, ${query})) FROM unnest(c.alternative_titles) AS alt(title)) * ${SEARCH_RELEVANCE.alternativeTitleWeight},
        (SELECT MAX(SIMILARITY(ct.title, ${query})) FROM content_translation ct WHERE ct.content_id = c.id),
        (SELECT MAX(SIMILARITY(bp.title, ${query})) FROM book_publication bp WHERE bp.content_id = c.id),
        SIMILARITY(c.description, ${query}) * ${SEARCH_RELEVANCE.descriptionWeight},
        CASE WHEN ${packageMatch} THEN ${SEARCH_RELEVANCE.alternativeTitleWeight} ELSE 0 END
      )`,
      Prisma.sql`DESC`,
    );
  } else if (needsUserDate) {
    add(
      Prisma.sql`COALESCE((SELECT COALESCE(l.date, l.updated_at) FROM user_content_log l WHERE l.user_id = ${options.userId}::uuid AND l.content_id = c.id ORDER BY l.date DESC, l.updated_at DESC, l.id DESC LIMIT 1), TIMESTAMP '1970-01-01')`,
    );
    add(Prisma.sql`c.created_at`);
  } else {
    switch (options.sortBy) {
      case "musicChart":
        add(Prisma.sql`c.music_chart_rank`, options.sortOrder === "asc" ? Prisma.sql`DESC` : Prisma.sql`ASC`, Prisma.sql`NULLS LAST`);
        add(Prisma.sql`c.title`, Prisma.sql`ASC`);
        break;
      case "rating":
        add(averageRating);
        add(Prisma.sql`c.total_rating_votes`);
        add(Prisma.sql`c.created_at`, Prisma.sql`DESC`);
        break;
      case "popularity":
        add(Prisma.sql`c.consume_count`);
        add(Prisma.sql`c.favorite_count`, Prisma.sql`DESC`);
        add(Prisma.sql`c.created_at`, Prisma.sql`DESC`);
        break;
      case "title":
        add(Prisma.sql`c.title`);
        break;
      case "releaseDate":
        add(Prisma.sql`c.release_date`);
        break;
      case "duration":
        add(
          durationColumns[
            getLengthFieldForContentType(options.contentTypeId) ?? "runtime"
          ],
          direction,
          Prisma.sql`NULLS LAST`,
        );
        add(Prisma.sql`c.created_at`, Prisma.sql`DESC`);
        break;
      default:
        add(Prisma.sql`c.created_at`, Prisma.sql`DESC`);
    }
  }
  add(Prisma.sql`c.id`, Prisma.sql`ASC`);
  // Identifiers here are generated locally, never derived from user input.
  const projections = ordering.map(
    (order, index) =>
      Prisma.sql`${order.expression} AS ${Prisma.raw(`order_${index}`)}`,
  );
  const orderBy = ordering.map(
    (order, index) =>
      Prisma.sql`${Prisma.raw(`order_${index}`)} ${order.direction} ${order.nulls ?? Prisma.empty}`,
  );
  const packageParents = searchPackages
    ? Prisma.sql`matching_package_parents(id) AS (
        SELECT e.content_id
        FROM expansion e
        JOIN content detail ON detail.id = e.detail_content_id
        WHERE NOT detail.is_deleted AND (
          e.name ILIKE ${pattern}
          OR detail.title ILIKE ${pattern}
          OR EXISTS (
            SELECT 1 FROM content_translation ct
            WHERE ct.content_id = detail.id AND ct.title ILIKE ${pattern}
          )
          OR EXISTS (
            SELECT 1 FROM unnest(detail.alternative_titles) AS alt(title)
            WHERE alt.title ILIKE ${pattern}
          )
        )
        UNION
        SELECT e.content_id FROM expansion e
        JOIN matching_package_parents p ON p.id = e.detail_content_id
      ),`
    : Prisma.empty;
  const [result] = await prisma.$queryRaw<ContentSearchPage[]>(Prisma.sql`
    WITH RECURSIVE ${packageParents} matches AS MATERIALIZED (
      SELECT c.id, ${Prisma.join(projections)} FROM content c WHERE ${Prisma.join(conditions, " AND ")}
    )
    SELECT (SELECT COUNT(*)::int FROM matches) AS total,
      ARRAY(SELECT id FROM matches ORDER BY ${Prisma.join(orderBy)} LIMIT ${limit} OFFSET ${offset}) AS ids
  `);
  return result;
}
