import test from "node:test";
import assert from "node:assert/strict";
import { buildExpansionTaskKey } from "../services/CatalogExpansionService";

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
