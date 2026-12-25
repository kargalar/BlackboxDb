CREATE TABLE "music_track_rating" (
    "album_id" VARCHAR(255) NOT NULL,
    "track_key" VARCHAR(80) NOT NULL,
    "user_id" UUID NOT NULL,
    "rating" DECIMAL(3, 1) NOT NULL,
    CONSTRAINT "music_track_rating_pkey" PRIMARY KEY ("album_id", "track_key", "user_id"),
    CONSTRAINT "music_track_rating_rating_check" CHECK ("rating" BETWEEN 0.5 AND 10 AND mod("rating", 0.5) = 0),
    CONSTRAINT "music_track_rating_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "content"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "music_track_rating_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_user"("auth_user_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "music_track_comment" (
    "id" SERIAL NOT NULL,
    "album_id" VARCHAR(255) NOT NULL,
    "track_key" VARCHAR(80) NOT NULL,
    "author_id" UUID NOT NULL,
    "body" VARCHAR(3000) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "music_track_comment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "music_track_comment_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "content"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "music_track_comment_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "app_user"("auth_user_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "music_track_rating_user_id_idx" ON "music_track_rating"("user_id");
CREATE INDEX "music_track_comment_album_id_track_key_id_idx" ON "music_track_comment"("album_id", "track_key", "id" DESC);
CREATE INDEX "music_track_comment_author_id_idx" ON "music_track_comment"("author_id");
