BEGIN;

INSERT INTO "content_type_lookup" ("name", "slug")
VALUES
  ('CONCERT', 'concert'),
  ('THEATER', 'theater')
ON CONFLICT ("slug") DO NOTHING;

ALTER TABLE "content"
    ADD COLUMN "venue_name" VARCHAR(255),
    ADD COLUMN "venue_city" VARCHAR(120),
    ADD COLUMN "venue_country" VARCHAR(120),
    ADD COLUMN "venue_capacity" INTEGER,
    ADD COLUMN "tour_name" VARCHAR(255),
    ADD COLUMN "concert_type" VARCHAR(50),
    ADD COLUMN "setlist" JSONB,
    ADD COLUMN "act_count" INTEGER,
    ADD COLUMN "intermission_count" INTEGER,
    ADD COLUMN "stage_format" VARCHAR(50),
    ADD COLUMN "season_label" VARCHAR(64),
    ADD COLUMN "original_work" VARCHAR(255),
    ADD CONSTRAINT "content_venue_capacity_check" CHECK (
        "venue_capacity" IS NULL OR "venue_capacity" > 0
    ),
    ADD CONSTRAINT "content_act_count_check" CHECK (
        "act_count" IS NULL OR "act_count" > 0
    ),
    ADD CONSTRAINT "content_intermission_count_check" CHECK (
        "intermission_count" IS NULL OR "intermission_count" >= 0
    );

INSERT INTO "company_role" ("id", "name", "content_type_id")
VALUES
  (7, 'concertorganizer', (SELECT "id" FROM "content_type_lookup" WHERE "slug" = 'concert')),
  (8, 'theatercompany', (SELECT "id" FROM "content_type_lookup" WHERE "slug" = 'theater')),
  (9, 'venue', NULL)
ON CONFLICT ("name") DO NOTHING;

SELECT setval(
  pg_get_serial_sequence('company_role', 'id'),
  COALESCE((SELECT MAX("id") FROM "company_role"), 1)
);

WITH concert_roles("label") AS (
  VALUES
    ('Headliner'),
    ('Performer'),
    ('Opening Act'),
    ('Guest Artist'),
    ('Musician'),
    ('Conductor'),
    ('DJ'),
    ('Sound Engineer'),
    ('Tour Manager'),
    ('Musical Director'),
    ('Stage Manager')
)
INSERT INTO "person_role" ("label", "content_type_id")
SELECT cr."label", ct."id"
FROM concert_roles cr
JOIN "content_type_lookup" ct ON ct."slug" = 'concert'
WHERE NOT EXISTS (
  SELECT 1 FROM "person_role" pr
  WHERE LOWER(pr."label") = LOWER(cr."label")
);

WITH theater_roles("label") AS (
  VALUES
    ('Playwright'),
    ('Dramaturg'),
    ('Set Designer'),
    ('Choreographer'),
    ('Stage Director'),
    ('Puppeteer')
)
INSERT INTO "person_role" ("label", "content_type_id")
SELECT tr."label", ct."id"
FROM theater_roles tr
JOIN "content_type_lookup" ct ON ct."slug" = 'theater'
WHERE NOT EXISTS (
  SELECT 1 FROM "person_role" pr
  WHERE LOWER(pr."label") = LOWER(tr."label")
);

WITH concert_genres("name") AS (
  VALUES
    ('Rock'),
    ('Pop'),
    ('Jazz'),
    ('Classical'),
    ('Metal'),
    ('Electronic'),
    ('Hip-Hop / Rap'),
    ('Indie / Alternative'),
    ('Folk / Traditional'),
    ('Turkish Classical'),
    ('Arabesque'),
    ('Blues'),
    ('R&B / Soul'),
    ('Acoustic'),
    ('Symphonic'),
    ('Punk'),
    ('World Music'),
    ('Soundtrack / Film Music')
)
INSERT INTO "genre" ("name", "content_type_id")
SELECT cg."name", ct."id"
FROM concert_genres cg
JOIN "content_type_lookup" ct ON ct."slug" = 'concert'
WHERE NOT EXISTS (
  SELECT 1 FROM "genre" g
  WHERE LOWER(g."name") = LOWER(cg."name") AND g."content_type_id" = ct."id"
);

WITH theater_genres("name") AS (
  VALUES
    ('Tragedy'),
    ('Comedy'),
    ('Drama'),
    ('Musical'),
    ('Absurd'),
    ('Satire'),
    ('Historical'),
    ('Psychological'),
    ('Thriller'),
    ('Classic'),
    ('Contemporary'),
    ('Experimental'),
    ('Cabaret'),
    ('Monologue'),
    ('Opera'),
    ('Ballet & Dance'),
    ('Children''s Theater'),
    ('Epic Theater')
)
INSERT INTO "genre" ("name", "content_type_id")
SELECT tg."name", ct."id"
FROM theater_genres tg
JOIN "content_type_lookup" ct ON ct."slug" = 'theater'
WHERE NOT EXISTS (
  SELECT 1 FROM "genre" g
  WHERE LOWER(g."name") = LOWER(tg."name") AND g."content_type_id" = ct."id"
);

COMMIT;
