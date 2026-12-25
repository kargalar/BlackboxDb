import assert from "node:assert/strict";
import test from "node:test";
import {
  type AuthorReviewLog,
  findLogForReview,
  pairReviewsToLogs,
  resolveReviewAuthorMetrics,
} from "./userContentReviewMatching";

test("links comment written before rating to the subsequent rated log", () => {
  const review = {
    id: 1,
    authorId: "user-1",
    contentId: "movie-1",
    createdAt: "2026-01-01T10:00:00.000Z",
  };
  const log = {
    id: 10,
    userId: "user-1",
    contentId: "movie-1",
    date: "2026-01-01T10:05:00.000Z",
    rating: 8.5,
    playtimeMinutes: 120,
    isFavorite: true,
    isAbandoned: false,
  };

  assert.equal(findLogForReview(review, [log])?.id, 10);
  assert.deepEqual(resolveReviewAuthorMetrics(review, [log]), {
    authorPlaytimeMinutes: 120,
    authorTotalPlaytimeMinutes: null,
    authorRating: 8.5,
    authorIsFavorite: true,
    authorIsAbandoned: false,
  });

  const paired = pairReviewsToLogs([log], [review]);
  assert.equal(paired.get("10")?.id, 1);
});

test("still links when updating a log moves its date after review creation", () => {
  const review = {
    id: 2,
    authorId: "user-1",
    contentId: "movie-2",
    createdAt: "2026-01-02T12:00:00.000Z",
  };
  const updatedLog = {
    id: 20,
    userId: "user-1",
    contentId: "movie-2",
    date: "2026-01-03T15:00:00.000Z",
    rating: 9,
    isFavorite: false,
    isAbandoned: false,
  };

  assert.equal(findLogForReview(review, [updatedLog])?.id, 20);
  assert.equal(resolveReviewAuthorMetrics(review, [updatedLog]).authorRating, 9);
  assert.equal(pairReviewsToLogs([updatedLog], [review]).get("20")?.id, 2);
});

test("retains prior unrated log metadata while resolving rating from later rated log", () => {
  const unratedLog: AuthorReviewLog = {
    id: 30,
    userId: "user-1",
    contentId: "game-1",
    date: "2026-01-01T10:00:00.000Z",
    playtimeMinutes: 420,
    rating: null,
    isFavorite: true,
    isAbandoned: false,
  };
  const review = {
    id: 3,
    authorId: "user-1",
    contentId: "game-1",
    createdAt: "2026-01-01T11:00:00.000Z",
  };
  const ratedLog: AuthorReviewLog = {
    id: 31,
    userId: "user-1",
    contentId: "game-1",
    date: "2026-01-01T12:00:00.000Z",
    playtimeMinutes: null,
    rating: 7.5,
    isFavorite: false,
    isAbandoned: false,
  };

  assert.equal(findLogForReview(review, [unratedLog, ratedLog])?.id, 30);
  assert.deepEqual(resolveReviewAuthorMetrics(review, [unratedLog, ratedLog]), {
    authorPlaytimeMinutes: 420,
    authorTotalPlaytimeMinutes: null,
    authorRating: 7.5,
    authorIsFavorite: true,
    authorIsAbandoned: false,
  });
});

test("keeps the game review's playtime while current playtime follows the author's logs", () => {
  const review = {
    id: 4,
    authorId: "user-1",
    contentId: "game-1",
    createdAt: "2026-01-02T10:00:00.000Z",
    authorPlaytimeAtReviewMinutes: 150,
  };
  const earlierLog = {
    id: 32,
    userId: "user-1",
    contentId: "game-1",
    date: "2026-01-01T10:00:00.000Z",
    playtimeMinutes: 180,
  };
  const newerLog = {
    ...earlierLog,
    id: 33,
    date: "2026-01-03T10:00:00.000Z",
    playtimeMinutes: 90,
  };
  const unrelatedLogs = [
    { ...earlierLog, id: 34, userId: "user-2" },
    { ...earlierLog, id: 35, contentId: "game-2" },
  ];

  const metrics = resolveReviewAuthorMetrics(review, [earlierLog, newerLog, ...unrelatedLogs]);
  assert.equal(metrics.authorPlaytimeMinutes, 150);
  assert.equal(metrics.authorTotalPlaytimeMinutes, 270);

  const metricsAfterDeletingLogs = resolveReviewAuthorMetrics(review, unrelatedLogs);
  assert.equal(metricsAfterDeletingLogs.authorPlaytimeMinutes, 150);
  assert.equal(metricsAfterDeletingLogs.authorTotalPlaytimeMinutes, 0);

  const reviewBeforePlaying = { ...review, authorPlaytimeAtReviewMinutes: 0 };
  assert.equal(resolveReviewAuthorMetrics(reviewBeforePlaying, [newerLog]).authorPlaytimeMinutes, 0);
});

test("preserves multi-watch historical ratings for separate logs and reviews", () => {
  const log1 = {
    id: 40,
    userId: "user-1",
    contentId: "movie-3",
    date: "2026-01-01T10:00:00.000Z",
    rating: 6,
  };
  const rev1 = {
    id: 41,
    authorId: "user-1",
    contentId: "movie-3",
    createdAt: "2026-01-01T11:00:00.000Z",
  };
  const log2 = {
    id: 42,
    userId: "user-1",
    contentId: "movie-3",
    date: "2026-02-01T10:00:00.000Z",
    rating: 9,
  };
  const rev2 = {
    id: 43,
    authorId: "user-1",
    contentId: "movie-3",
    createdAt: "2026-02-01T11:00:00.000Z",
  };

  assert.equal(resolveReviewAuthorMetrics(rev1, [log1, log2]).authorRating, 6);
  assert.equal(resolveReviewAuthorMetrics(rev2, [log1, log2]).authorRating, 9);

  const paired = pairReviewsToLogs([log1, log2], [rev1, rev2]);
  assert.equal(paired.get("40")?.id, 41);
  assert.equal(paired.get("42")?.id, 43);
});

test("pairs pre-log review followed by two later logs and a second review", () => {
  const rev1 = {
    id: 50,
    authorId: "user-1",
    contentId: "movie-4",
    createdAt: "2026-01-01T09:00:00.000Z",
  };
  const log1 = {
    id: 51,
    userId: "user-1",
    contentId: "movie-4",
    date: "2026-01-01T10:00:00.000Z",
    rating: 7,
  };
  const log2 = {
    id: 52,
    userId: "user-1",
    contentId: "movie-4",
    date: "2026-01-05T10:00:00.000Z",
    rating: 9,
  };
  const rev2 = {
    id: 53,
    authorId: "user-1",
    contentId: "movie-4",
    createdAt: "2026-01-05T11:00:00.000Z",
  };

  assert.equal(resolveReviewAuthorMetrics(rev1, [log1, log2]).authorRating, 7);
  assert.equal(resolveReviewAuthorMetrics(rev2, [log1, log2]).authorRating, 9);

  const paired = pairReviewsToLogs([log1, log2], [rev1, rev2]);
  assert.equal(paired.get("51")?.id, 50);
  assert.equal(paired.get("52")?.id, 53);
});

test("pre-log review does not steal a later log that already has a post-log review", () => {
  const rev1 = {
    id: 60,
    authorId: "user-1",
    contentId: "movie-5",
    createdAt: "2026-01-01T09:00:00.000Z",
  };
  const log1 = {
    id: 61,
    userId: "user-1",
    contentId: "movie-5",
    date: "2026-01-01T10:00:00.000Z",
    rating: 8,
  };
  const rev2 = {
    id: 62,
    authorId: "user-1",
    contentId: "movie-5",
    createdAt: "2026-01-01T11:00:00.000Z",
  };

  const paired = pairReviewsToLogs([log1], [rev1, rev2]);
  assert.equal(paired.get("61")?.id, 62);
  assert.equal(findLogForReview(rev1, [log1])?.id, 61);
});

test("returns null authorRating when rating is cleared", () => {
  const review = {
    id: 70,
    authorId: "user-1",
    contentId: "movie-6",
    createdAt: "2026-01-01T10:00:00.000Z",
  };
  const clearedLog: AuthorReviewLog = {
    id: 71,
    userId: "user-1",
    contentId: "movie-6",
    date: "2026-01-01T10:05:00.000Z",
    rating: null,
    isFavorite: false,
    isAbandoned: false,
  };

  assert.equal(resolveReviewAuthorMetrics(review, [clearedLog]).authorRating, null);
});

test("picks the higher log id on equal post-review timestamps", () => {
  const review = {
    id: 80,
    authorId: "user-1",
    contentId: "movie-7",
    createdAt: "2026-01-01T10:00:00.000Z",
  };
  const logA = {
    id: 81,
    userId: "user-1",
    contentId: "movie-7",
    date: "2026-01-01T10:05:00.000Z",
    rating: 6,
  };
  const logB = {
    id: 82,
    userId: "user-1",
    contentId: "movie-7",
    date: "2026-01-01T10:05:00.000Z",
    rating: 9,
  };

  assert.equal(findLogForReview(review, [logA, logB])?.id, 82);
  assert.equal(resolveReviewAuthorMetrics(review, [logA, logB]).authorRating, 9);
  assert.equal(pairReviewsToLogs([logA, logB], [review]).get("82")?.id, 80);
});
