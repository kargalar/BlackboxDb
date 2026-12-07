ALTER TABLE "person"
    ADD COLUMN "spotify_artist_url" TEXT,
    ADD CONSTRAINT "person_spotify_artist_url_check"
        CHECK ("spotify_artist_url" ~ '^https://open[.]spotify[.]com/artist/[A-Za-z0-9]{22}$');

ALTER TABLE "company"
    ADD COLUMN "spotify_artist_url" TEXT,
    ADD CONSTRAINT "company_spotify_artist_url_check"
        CHECK ("spotify_artist_url" ~ '^https://open[.]spotify[.]com/artist/[A-Za-z0-9]{22}$');
