BEGIN;

INSERT INTO "content_type_lookup" ("id", "name", "slug")
VALUES (5, 'MUSIC', 'music')
ON CONFLICT ("slug") DO NOTHING;

ALTER TABLE "content" ADD COLUMN "music_album" JSONB;

COMMIT;
