"""Match chart records against an extracted MusicBrainz CC0 core dump.

Requires DuckDB. Inputs are mbdump/ and JSON Lines with id, title, artist,
spotifyUrl, and an optional releaseGroup. Output feeds enrichMusicAlbums.ts.
"""

import argparse
import json
from collections import defaultdict
from pathlib import Path

import duckdb


TABLES = {
    "url": "id gid url", "release": "id gid name artist_credit release_group status packaging language script barcode comment",
    "release_group": "id gid name artist_credit type", "release_status": "id name", "release_group_primary_type": "id name",
    "artist_credit": "id name", "artist_credit_name": "artist_credit position artist name join_phrase",
    "artist": "id gid name", "release_country": "release country date_year date_month date_day", "release_label": "id release label catalog_number",
    "label": "id gid name", "place": "id gid name", "area": "id gid name", "medium_format": "id name",
    "medium": "id release position format name edits_pending last_updated track_count", "track": "id gid recording medium position number name artist_credit length",
    "recording": "id gid name artist_credit length", "isrc": "id recording isrc", "link": "id link_type",
    "link_type": "id parent child_order gid entity_type0 entity_type1 name", "link_attribute": "link attribute_type",
    "link_attribute_type": "id parent root child_order gid name",
}
RELATIONS = [
    "l_release_url", "l_recording_url", "l_artist_recording", "l_artist_release", "l_artist_release_group",
    "l_place_recording", "l_place_release", "l_label_recording", "l_label_release", "l_recording_work", "l_artist_work", "l_url_work",
]
for table in RELATIONS:
    TABLES[table] = "id link entity0 entity1 edits_pending last_updated link_order entity0_credit entity1_credit"


def groups(rows, name):
    result = defaultdict(list)
    for row in rows:
        result[row[name]].append(row)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="directory containing the extracted mbdump tables")
    parser.add_argument("seed", type=Path)
    parser.add_argument("output", type=Path)
    opts = parser.parse_args()
    db = duckdb.connect()
    db.execute("SET threads = 4; SET memory_limit = '3GB'; SET preserve_insertion_order = false")

    def rows(sql):
        cursor = db.execute(sql)
        columns = [column[0] for column in cursor.description]
        return [dict(zip(columns, row)) for row in cursor.fetchall()]

    for table, columns in TABLES.items():
        f = opts.directory / table
        if not f.exists() and table == "l_url_work":
            continue
        f = f.as_posix().replace("'", "''")
        names = ', '.join(f'"{column}"' for column in columns.split())
        db.execute(f"""CREATE VIEW {table} AS SELECT * FROM read_csv('{f}', delim='\t', header=false,
            all_varchar=true, quote='', escape='', nullstr='\\N', sample_size=2048) AS tab({names})""")
    db.execute("CREATE MACRO normalized(value) AS regexp_replace(lower(strip_accents(coalesce(value, ''))), '[^\\p{L}\\p{N}]', '', 'g')")
    db.execute("""CREATE TABLE seeds AS SELECT id, title, artist, spotifyUrl, releaseGroup AS reference,
        normalized(title) AS title_key, normalized(artist) AS artist_key
        FROM read_json(?, format='newline_delimited', columns={id:'VARCHAR',title:'VARCHAR',artist:'VARCHAR',spotifyUrl:'VARCHAR',releaseGroup:'VARCHAR'})""", [str(opts.seed)])
    print("Finding exact Spotify editions and unambiguous title and artist matches", flush=True)
    db.execute("""CREATE TABLE exact AS
        SELECT DISTINCT s.id AS seed_id, ru.entity0 AS release_id
        FROM (SELECT id, regexp_extract(url, 'open[.]spotify[.]com/(?:intl-[a-z-]+/)?album/([A-Za-z0-9]{22})', 1) AS spotify_id FROM url WHERE url LIKE '%spotify.com/%') u
        JOIN seeds s ON u.spotify_id = split_part(s.spotifyUrl, '/', 5)
        JOIN l_release_url ru ON ru.entity1 = u.id""")
    db.execute("""CREATE TABLE release_candidates AS SELECT r.*, g.gid AS group_id, g.type AS group_type,
        normalized(r.name) AS title_key, normalized(ac.name) AS artist_key, normalized(acn.name) AS main_artist_key
        FROM (SELECT * FROM release WHERE normalized(name) IN (SELECT title_key FROM seeds)
          OR release_group IN (SELECT id FROM release_group WHERE gid IN (SELECT reference FROM seeds))
          OR id IN (SELECT release_id FROM exact)) r
        JOIN release_group g ON g.id = r.release_group
        JOIN artist_credit ac ON ac.id = r.artist_credit
        LEFT JOIN artist_credit_name acn ON acn.artist_credit = ac.id AND acn.position = '0'""")
    db.execute("""CREATE TABLE matches AS
        WITH direct AS (SELECT seed_id, min(release_id) AS release_id FROM exact GROUP BY seed_id HAVING count(*) = 1),
        fallback AS (
          SELECT s.id AS seed_id, r.id AS release_id, r.group_id, s.reference = r.group_id AS referenced, s.title_key = r.title_key AS same_title
          FROM seeds s JOIN release_candidates r ON (s.title_key = r.title_key OR s.reference = r.group_id) AND s.artist_key IN (r.artist_key, r.main_artist_key)
          JOIN release_status rs ON rs.id = r.status AND rs.name = 'Official'
          JOIN release_group_primary_type gt ON gt.id = r.group_type AND gt.name IN ('Album', 'EP')
          WHERE s.id NOT IN (SELECT seed_id FROM direct)
        ), scoped AS (
          SELECT * FROM fallback QUALIFY coalesce(referenced, false) OR NOT bool_or(coalesce(referenced, false)) OVER (PARTITION BY seed_id)
        ), certain AS (
          SELECT * FROM scoped QUALIFY count(DISTINCT group_id) OVER (PARTITION BY seed_id) = 1
        ), supported AS (
          SELECT m.release, bool_or(f.name = 'Digital Media') AS digital,
            sum(try_cast(m.track_count AS INT)) AS tracks
          FROM medium m LEFT JOIN medium_format f ON m.format = f.id
          WHERE m.release IN (SELECT release_id FROM certain) GROUP BY m.release
        ), first_date AS (
          SELECT release, min(date_year || lpad(coalesce(date_month, '0'), 2, '0') || lpad(coalesce(date_day, '0'), 2, '0')) AS date
          FROM release_country WHERE release IN (SELECT release_id FROM certain) GROUP BY release
        ), selected AS (
          SELECT seed_id, release_id FROM certain JOIN supported ON release_id = supported.release AND tracks > 0
          LEFT JOIN first_date ON first_date.release = release_id
          QUALIFY row_number() OVER (PARTITION BY seed_id ORDER BY same_title DESC, digital DESC, date ASC NULLS LAST, try_cast(release_id AS BIGINT)) = 1
        ) SELECT seed_id, release_id, true AS exact_edition FROM direct
          UNION ALL SELECT seed_id, release_id, false FROM selected""")
    db.execute("CREATE TABLE album_media AS SELECT m.* FROM medium m WHERE m.release IN (SELECT release_id FROM matches)")
    db.execute("""CREATE TABLE album_tracks AS SELECT m.release, m.position AS disc_no, t.* FROM track t
        JOIN album_media m ON t.medium = m.id WHERE try_cast(t.position AS INT) > 0""")
    db.execute("CREATE TABLE wanted_recordings AS SELECT DISTINCT recording FROM album_tracks")
    print(rows("SELECT exact_edition, count(*) AS albums FROM matches GROUP BY exact_edition"), flush=True)

    db.execute("""CREATE TABLE works AS SELECT DISTINCT r.entity0 AS recording, r.entity1 AS work
        FROM l_recording_work r WHERE r.entity0 IN (SELECT recording FROM wanted_recordings)""")
    channels = [
        ("l_artist_recording", "recording", "artist", "wanted_recordings", "recording"),
        ("l_artist_release", "release", "artist", "matches", "release_id"),
        ("l_artist_release_group", "group", "artist", "release_candidates r JOIN matches m ON r.id=m.release_id", "r.release_group"),
        ("l_place_recording", "recording", "place", "wanted_recordings", "recording"),
        ("l_place_release", "release", "place", "matches", "release_id"),
        ("l_label_recording", "recording", "label", "wanted_recordings", "recording"),
        ("l_label_release", "release", "label", "matches", "release_id"),
        ("l_artist_work", "work", "artist", "works", "work"),
    ]
    pieces = [f"""SELECT '{scope}' AS scope, '{kind}' AS kind, entity1 AS target_id, entity0 AS person_id, link, entity0_credit AS credited
        FROM {table} WHERE entity1 IN (SELECT {column} FROM {target})""" for table, scope, kind, target, column in channels]
    db.execute("CREATE TABLE relevant_relations AS " + " UNION ALL ".join(pieces))
    db.execute("""CREATE TABLE relation_attributes AS SELECT a.link, list(DISTINCT t.name ORDER BY t.name) AS attributes
        FROM link_attribute a JOIN link_attribute_type t ON t.id = a.attribute_type
        WHERE a.link IN (SELECT link FROM relevant_relations) GROUP BY a.link""")
    credits = groups(rows("""WITH sources AS (
          SELECT 'artist' AS kind, id, gid, name FROM artist WHERE id IN (SELECT person_id FROM relevant_relations WHERE kind='artist')
          UNION ALL SELECT 'place', id, gid, name FROM place
          UNION ALL SELECT 'label', id, gid, name FROM label)
        SELECT r.target_id, r.scope, type.name AS role, coalesce(nullif(r.credited, ''), s.name) AS name,
          'https://musicbrainz.org/' || r.kind || '/' || s.gid AS url, coalesce(a.attributes, []::VARCHAR[]) AS attributes
        FROM relevant_relations r JOIN sources s ON s.kind=r.kind AND s.id=r.person_id
        JOIN link l ON l.id=r.link JOIN link_type type ON type.id=l.link_type
        LEFT JOIN relation_attributes a ON a.link=l.id"""), "target_id")
    work_by_recording = groups(rows("SELECT * FROM works"), "recording")
    track_links = {row["recording"]: row["spotifyUrl"] for row in rows("""
        SELECT r.entity0 AS recording, min(regexp_extract(u.url, 'https://open[.]spotify[.]com/track/[A-Za-z0-9]{22}',0)) AS spotifyUrl
        FROM l_recording_url r JOIN url u ON u.id=r.entity1
        WHERE r.entity0 IN (SELECT recording FROM wanted_recordings) AND regexp_matches(u.url, '^https://open[.]spotify[.]com/track/[A-Za-z0-9]{22}')
        GROUP BY recording HAVING count(DISTINCT regexp_extract(u.url, 'https://open[.]spotify[.]com/track/[A-Za-z0-9]{22}',0))=1""")}
    lyrics = {}
    if (opts.directory / "l_url_work").exists():
        lyrics = {row["recording"]: row["url"] for row in rows("""
          SELECT works.recording, replace(u.url, 'http://', 'https://') AS url
          FROM works JOIN l_url_work l ON l.entity1=works.work JOIN link li ON li.id=l.link
          JOIN link_type lt ON lt.id=li.link_type AND lt.name='lyrics' JOIN url u ON u.id=l.entity0
          WHERE regexp_matches(u.url, '^https?://(www[.])?(musixmatch[.]com|genius[.]com|lyrics[.]com|lyricfind[.]com)/')
          QUALIFY row_number() OVER (PARTITION BY works.recording ORDER BY (u.url LIKE '%musixmatch.com/%') DESC, u.url)=1""")}
    codes = {row["recording"]: row["codes"] for row in rows("SELECT recording,list(DISTINCT isrc ORDER BY isrc) AS codes FROM isrc WHERE recording IN (SELECT recording FROM wanted_recordings) GROUP BY recording")}
    titles = groups(rows("""SELECT t.release, t.recording, r.gid, try_cast(t.disc_no AS INT) AS discNumber,
          try_cast(t.position AS INT) AS trackNumber, t.name AS title, coalesce(try_cast(t.length AS INT),try_cast(r.length AS INT)) AS durationMs,
          a.names AS artists
        FROM album_tracks t JOIN recording r ON r.id=t.recording
        LEFT JOIN (SELECT artist_credit, list(name ORDER BY try_cast(position AS INT)) AS names FROM artist_credit_name
          WHERE artist_credit IN (SELECT artist_credit FROM album_tracks) GROUP BY artist_credit) a ON a.artist_credit=t.artist_credit
        ORDER BY t.release,discNumber,trackNumber"""), "release")
    release_ids = rows("""SELECT s.id,s.spotifyUrl,r.id AS release_id,r.gid,r.release_group,r.comment,r.barcode,m.exact_edition,gt.name AS kind
      FROM seeds s JOIN matches m ON m.seed_id=s.id JOIN release_candidates r ON r.id=m.release_id
      LEFT JOIN release_group_primary_type gt ON gt.id=r.group_type""")
    releases = {entry["release"]: entry for entry in rows("""SELECT rc.release, a.name AS country,
          rc.date_year || coalesce('-' || lpad(rc.date_month,2,'0'),'') || coalesce('-' || lpad(rc.date_day,2,'0'),'') AS date
        FROM release_country rc LEFT JOIN area a ON a.id=rc.country WHERE rc.release IN (SELECT release_id FROM matches) AND rc.date_year IS NOT NULL
        QUALIFY row_number() OVER (PARTITION BY rc.release ORDER BY date, country)=1""")}
    labels = groups(rows("""SELECT rl.release, l.name, nullif(rl.catalog_number,'') AS number FROM release_label rl
      LEFT JOIN label l ON l.id=rl.label WHERE rl.release IN (SELECT release_id FROM matches)"""), "release")
    formats = {entry["release"]: entry["formats"] for entry in rows("""SELECT m.release, list(DISTINCT f.name ORDER BY f.name) AS formats
      FROM album_media m JOIN medium_format f ON f.id=m.format GROUP BY m.release""")}

    def plain_credits(entries, scope):
        return [{k: v for k, v in entry.items() if k != "target_id"} for entry in entries if entry["scope"] == scope]

    def deduped(entries):
        return list({(entry["name"], entry["role"], tuple(entry["attributes"])): entry for entry in entries}.values())

    def unique(values):
        return sorted({value for value in values if value and value != "[no label]"})

    counts = defaultdict(int)
    with opts.output.open("w", encoding="utf-8") as out:
        for row in release_ids:
            rid = row["release_id"]
            tracks = []
            for entry in titles[rid]:
                rec = entry["recording"]
                track_credits = plain_credits(credits[rec], "recording")
                for work in work_by_recording[rec]:
                    track_credits.extend(plain_credits(credits[work["work"]], "work"))
                tracks.append({k: entry[k] for k in ("title", "discNumber", "trackNumber", "durationMs")} | {
                    "artists": entry["artists"] or [], "credits": deduped(track_credits), "isrcs": codes.get(rec, []),
                    "spotifyUrl": track_links.get(rec), "recordingUrl": "https://musicbrainz.org/recording/" + entry["gid"],
                    "lyricsUrl": lyrics.get(rec),
                })
            if not tracks:
                continue
            date = releases.get(rid, {})
            all_credits = plain_credits(credits[rid], "release") + plain_credits(credits[row["release_group"]], "group")
            all_credits.extend(credit for track in tracks for credit in track["credits"])
            catalog = {"source": "MusicBrainz", "sourceUrl": "https://musicbrainz.org/release/" + row["gid"],
                "kind": row["kind"], "releaseDate": date.get("date"), "country": date.get("country"), "barcode": row["barcode"],
                "edition": row["comment"] or None, "exactEdition": row["exact_edition"], "formats": formats.get(rid, []),
                "label": " / ".join(unique(item["name"] for item in labels[rid])) or None,
                "catalogNumbers": unique(item["number"] for item in labels[rid]), "credits": deduped(all_credits),
                "tracks": tracks, "copyrights": [], "genres": []}
            out.write(json.dumps({"id": row["id"], "spotifyUrl": row["spotifyUrl"], "catalog": catalog}, ensure_ascii=False) + "\n")
            counts["albums"] += 1
            counts["exact_editions"] += bool(row["exact_edition"])
            counts["albums_with_credits"] += bool(all_credits)
            counts["tracks"] += len(tracks)
    print(dict(counts), flush=True)


if __name__ == "__main__":
    main()
