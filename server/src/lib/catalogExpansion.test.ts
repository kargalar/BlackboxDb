import test from "node:test";
import assert from "node:assert/strict";
import {
  buildExpansionTaskKey,
  getDefaultExpansionFilters,
} from "../services/CatalogExpansionService";

test("buildExpansionTaskKey builds deterministic keys for external and local tasks", () => {
  assert.equal(
    buildExpansionTaskKey({ entityType: "person", source: "tmdb", externalId: 287 }),
    "tmdb:person:287",
  );
  assert.equal(
    buildExpansionTaskKey({ entityType: "company", source: "igdb", externalId: 70 }),
    "igdb:company:70",
  );
  assert.equal(
    buildExpansionTaskKey({ entityType: "movie", source: "tmdb", externalId: 550 }),
    "tmdb:movie:550",
  );
  assert.equal(
    buildExpansionTaskKey({ entityType: "tv", source: "tmdb", externalId: 1399 }),
    "tmdb:tv:1399",
  );
  assert.equal(
    buildExpansionTaskKey({ entityType: "game", source: "igdb", externalId: 1942 }),
    "igdb:game:1942",
  );
  assert.equal(
    buildExpansionTaskKey({ entityType: "person", source: "local", localId: "brad-pitt" }),
    "local:person:brad-pitt",
  );
  assert.equal(
    buildExpansionTaskKey({ entityType: "person", source: "tmdb", externalId: null }),
    null,
  );
  assert.equal(
    buildExpansionTaskKey({ entityType: "company", source: "local", localId: null }),
    null,
  );
});

test("getDefaultExpansionFilters returns depth=2, tmdb=50, igdb=10 by default and respects env overrides", () => {
  const prevDepth = process.env.CATALOG_EXPANSION_MAX_DEPTH;
  const prevTmdb = process.env.CATALOG_EXPANSION_MIN_TMDB_VOTES;
  const prevIgdb = process.env.CATALOG_EXPANSION_MIN_IGDB_VOTES;

  try {
    delete process.env.CATALOG_EXPANSION_MAX_DEPTH;
    delete process.env.CATALOG_EXPANSION_MIN_TMDB_VOTES;
    delete process.env.CATALOG_EXPANSION_MIN_IGDB_VOTES;

    assert.deepEqual(getDefaultExpansionFilters(), {
      maxDepth: 2,
      minTmdbVotes: 50,
      minIgdbVotes: 10,
    });

    process.env.CATALOG_EXPANSION_MAX_DEPTH = "1";
    process.env.CATALOG_EXPANSION_MIN_TMDB_VOTES = "200";
    process.env.CATALOG_EXPANSION_MIN_IGDB_VOTES = "30";

    assert.deepEqual(getDefaultExpansionFilters(), {
      maxDepth: 1,
      minTmdbVotes: 200,
      minIgdbVotes: 30,
    });
  } finally {
    if (prevDepth === undefined) delete process.env.CATALOG_EXPANSION_MAX_DEPTH;
    else process.env.CATALOG_EXPANSION_MAX_DEPTH = prevDepth;
    if (prevTmdb === undefined) delete process.env.CATALOG_EXPANSION_MIN_TMDB_VOTES;
    else process.env.CATALOG_EXPANSION_MIN_TMDB_VOTES = prevTmdb;
    if (prevIgdb === undefined) delete process.env.CATALOG_EXPANSION_MIN_IGDB_VOTES;
    else process.env.CATALOG_EXPANSION_MIN_IGDB_VOTES = prevIgdb;
  }
});
