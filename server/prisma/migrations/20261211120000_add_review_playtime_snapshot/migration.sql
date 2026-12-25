BEGIN;

ALTER TABLE "discussion" ADD COLUMN "author_playtime_at_review_minutes" INTEGER;

-- Use the recorded session dates to reconstruct playtime for existing game reviews.
UPDATE "discussion" AS review
SET "author_playtime_at_review_minutes" = (
  SELECT COALESCE(SUM(log."playtime_minutes"), 0)
  FROM "user_content_log" AS log
  WHERE log."user_id" = review."author_id"
    AND log."content_id" = review."content_id"
    AND log."date" <= review."created_at"
)
FROM "content" AS game
WHERE game."id" = review."content_id"
  AND game."content_type_id" = 3
  AND review."type" = 'comment';

COMMIT;
