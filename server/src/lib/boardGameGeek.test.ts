import assert from "node:assert/strict";
import { test } from "node:test";
import type { Prisma } from "@prisma/client";
import { bggNames, bggPresentation, parseBggItems, readBggCandidates } from "./boardGameGeek";
import { existingBoardGameSelect, indexBoardGameTitles, matchBggGame } from "./boardGameGeekImport";

test("selects base games above 7 using the unweighted average, including unranked games", () => {
  const csv = [
    "id,name,yearpublished,rank,bayesaverage,average,is_expansion",
    '101,"A title, with comma",2020,0,5.5,7.001,0',
    "102,Exactly at the threshold,2020,2,8,7,0",
    "103,Below the threshold,2021,1,8.5,6.999,0",
    "104,Expansion,2022,0,0,9.1,1",
    "105,Ranked base game,2019,10,6.5,7.5,0",
  ].join("\n");

  assert.deepEqual(readBggCandidates(csv).map(({ id, title }) => [id, title]), [
    [105, "Ranked base game"], [101, "A title, with comma"],
  ]);
});

test("keeps version items nested and extracts BGG statistics and votes", () => {
  const items = parseBggItems(`<items><item type="boardgame" id="201">
    <name type="primary" value="Trains &amp; Ships"/>
    <name type="alternate" value="Trains and Ships"/>
    <minplaytime value="60"/><maxplaytime value="120"/>
    <statistics><ratings>
      <average value="8.56"/><usersrated value="100"/><averageweight value="3.86"/>
      <ranks><rank friendlyname="Board Game Rank" value="1"/><rank value="Not Ranked"/></ranks>
    </ratings></statistics>
    <poll title="Player count" totalvotes="10"><results numplayers="3">
      <result value="Best" numvotes="10"/>
    </results></poll>
    <versions><item id="301"><name type="primary" value="Deluxe edition"/>
      <link id="2184" type="language" value="English"/>
    </item></versions>
  </item></items>`);

  assert.deepEqual([...items.keys()], [201]);
  const item = items.get(201)!;
  assert.deepEqual(bggNames(item), { title: "Trains & Ships", alternatives: ["Trains and Ships"] });
  const detail = bggPresentation(201, item);
  assert.equal(detail.average, 8.56);
  assert.equal(detail.votes, 100);
  assert.equal(detail.weight, 3.86);
  assert.deepEqual(detail.ranks, [{ name: "Board Game Rank", rank: 1 }]);
  assert.deepEqual(detail.versions[0].languages, ["English"]);
  assert.deepEqual(detail.polls[0].groups[0].results, [{ name: "Best", votes: 10 }]);
});

test("matches a catalog alias by publication year and reports an ambiguous unknown year", () => {
  type Entry = Prisma.ContentGetPayload<{ select: typeof existingBoardGameSelect }>;
  const original: Entry = {
    id: "original", title: "Localized game", originalTitle: null,
    alternativeTitles: ["Shared title"], releaseDate: new Date("2010-01-01"),
  };
  const undated: Entry = { ...original, id: "undated", releaseDate: null };
  const catalog = indexBoardGameTitles([original, undated], (row) => [row.title, ...row.alternativeTitles]);
  const candidates = indexBoardGameTitles([{ id: 1 }, { id: 2 }], () => ["Shared title"]);

  assert.equal(matchBggGame(["Shared title"], 2010, catalog, candidates, 1)?.id, "original");
  assert.throws(() => matchBggGame(["Shared title"], 2020, catalog, candidates, 2), /Ambiguous Blackbox matches/);
});
