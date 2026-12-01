CREATE TABLE "board_game_geek_entry" (
    "bgg_id" INTEGER NOT NULL PRIMARY KEY,
    "content_id" VARCHAR(255) NOT NULL UNIQUE,
    "details" JSONB NOT NULL,
    CONSTRAINT "board_game_geek_entry_content_id_fkey"
        FOREIGN KEY ("content_id") REFERENCES "content" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
