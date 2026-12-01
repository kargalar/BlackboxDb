import "dotenv/config";
import { readFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { parseArgs } from "node:util";
import { PrismaClient } from "@prisma/client";
import {
  bggBatchDelayMs, bggBatchSize, bggNames, bggValue, fetchBggBatch, positiveInteger, readBggCandidates,
} from "../lib/boardGameGeek";
import {
  existingBoardGameSelect, importBggGame, indexBoardGameTitles, matchBggGame,
} from "../lib/boardGameGeekImport";

async function main() {
  const { values } = parseArgs({
    options: {
      csv: { type: "string" },
      apply: { type: "boolean" },
      limit: { type: "string" },
      help: { type: "boolean" },
    },
  });
  if (values.help) {
    console.log("Usage: npm run script:import-board-games-bgg -- --csv <boardgames_ranks.csv> [--limit <count>] [--apply]");
    console.log("Without --apply, the command previews the CSV candidates without contacting BGG or changing the database.");
    return;
  }
  if (!values.csv) throw new Error("Provide the official boardgames_ranks.csv with --csv.");
  const limit = positiveInteger(values.limit);
  if (values.limit !== undefined && !limit) throw new Error("--limit must be a positive whole number.");

  const candidates = readBggCandidates(await readFile(values.csv, "utf8"));
  const selected = candidates.slice(0, limit ?? candidates.length);
  console.log(`${candidates.length} base games in the snapshot with average > 7. Selected: ${selected.length}.`);

  if (!values.apply) {
    console.table(selected.slice(0, 10));
    return;
  }
  if (!selected.length) return;
  const token = process.env.BGG_API_TOKEN?.trim();
  if (!token) throw new Error("Set BGG_API_TOKEN in server/.env to an approved BoardGameGeek application token.");

  const prisma = new PrismaClient();
  try {
    const [contentType, publisherRole, imported] = await Promise.all([
      prisma.contentTypeLookup.findUniqueOrThrow({ where: { slug: "board-game" }, select: { id: true } }),
      prisma.companyRole.findUniqueOrThrow({ where: { name: "publisher" }, select: { id: true } }),
      prisma.boardGameGeekEntry.findMany({ select: { bggId: true } }),
    ]);
    const previouslyImported = new Set(imported.map(({ bggId }) => bggId));
    const pending = selected.filter(({ id }) => !previouslyImported.has(id));
    console.log(`${selected.length - pending.length} already linked to BGG. ${pending.length} pending.`);
    if (!pending.length) return;

    const existing = await prisma.content.findMany({
      where: { contentTypeId: contentType.id, boardGameGeek: { is: null } },
      select: existingBoardGameSelect,
    });
    const catalog = indexBoardGameTitles(existing, (row) => [row.title, row.originalTitle, ...row.alternativeTitles]);
    const candidateTitles = indexBoardGameTitles(candidates, (row) => [row.title]);
    const totals = { created: 0, linked: 0, skipped: 0, "skipped-type": 0, "skipped-deleted": 0, failed: 0 };

    for (let i = 0; i < pending.length; i += bggBatchSize) {
      if (i > 0) await wait(bggBatchDelayMs);
      const batch = pending.slice(i, i + bggBatchSize);
      const items = await fetchBggBatch(batch.map(({ id }) => id), token);
      for (const candidate of batch) {
        try {
          const item = items.get(candidate.id);
          if (!item) throw new Error("The game was absent from the XML API response.");
          if (item.attributes.type !== "boardgame") {
            totals["skipped-type"]++;
            continue;
          }
          const { title, alternatives } = bggNames(item);
          const match = matchBggGame(
            [title ?? candidate.title, candidate.title, ...alternatives],
            positiveInteger(bggValue(item, "yearpublished")) ?? candidate.year,
            catalog,
            candidateTitles,
            candidate.id,
          );
          const result = await prisma.$transaction(async (tx) => {
            // Serialize catalog writes from overlapping runs of this importer.
            await tx.$queryRaw`SELECT 1 AS acquired FROM pg_advisory_xact_lock(42398, 224517)`;
            return importBggGame(tx, contentType.id, publisherRole.id, candidate.id, item, match);
          }, { timeout: 30_000 });
          totals[result]++;
        } catch (error) {
          totals.failed++;
          console.error(`BGG ${candidate.id} (${candidate.title}): ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      console.log(`Processed ${Math.min(i + batch.length, pending.length)}/${pending.length} pending games.`);
    }
    console.table(totals);
    if (totals.failed) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
