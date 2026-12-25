import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import {
  getDefaultExpansionFilters,
  getExpansionQueueStats,
  resetStaleProcessingTasks,
  retryFailedExpansionTasks,
  runExpansionWorker,
  seedExistingCatalogIntoExpansionQueue,
} from "../services/CatalogExpansionService";

const prisma = new PrismaClient();

function parseArgs(argv: string[]) {
  const args = new Set(argv);
  const getNumber = (flag: string): number | undefined => {
    const idx = argv.indexOf(flag);
    if (idx === -1 || idx + 1 >= argv.length) return undefined;
    const val = Number(argv[idx + 1]);
    return Number.isFinite(val) && val >= 0 ? val : undefined;
  };

  const defaults = getDefaultExpansionFilters();
  return {
    statusOnly: args.has("--status"),
    seedOnly: args.has("--seed-only"),
    noSeed: args.has("--no-seed"),
    retryFailed: args.has("--retry-failed"),
    maxTasks: getNumber("--max-tasks"),
    delayMs: getNumber("--delay-ms") ?? 120,
    maxDepth: getNumber("--max-depth") ?? defaults.maxDepth,
    minTmdbVotes: getNumber("--min-tmdb-votes") ?? defaults.minTmdbVotes,
    minIgdbVotes: getNumber("--min-igdb-votes") ?? defaults.minIgdbVotes,
  };
}

function formatStats(stats: Awaited<ReturnType<typeof getExpansionQueueStats>>) {
  return [
    `Total: ${stats.total} | Pending: ${stats.pending} | Processing: ${stats.processing} | Completed: ${stats.completed} | Failed: ${stats.failed}`,
    ...Object.entries(stats.byEntityType).map(
      ([type, counts]) =>
        `  - ${type}: ${Object.entries(counts)
          .map(([s, c]) => `${s}=${c}`)
          .join(", ")}`,
    ),
  ].join("\n");
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.statusOnly) {
    const stats = await getExpansionQueueStats(prisma);
    console.log("=== Catalog Expansion Queue Status ===");
    console.log(formatStats(stats));
    return;
  }

  let stopRequested = false;
  const onSignal = (signal: string) => {
    if (!stopRequested) {
      stopRequested = true;
      console.log(
        `\n[expandCatalogGraph] ${signal} received. Finishing current task and exiting cleanly (progress is saved in DB)...`,
      );
    }
  };
  process.on("SIGINT", () => onSignal("SIGINT"));
  process.on("SIGTERM", () => onSignal("SIGTERM"));

  const resetCount = await resetStaleProcessingTasks(prisma);
  if (resetCount > 0) {
    console.log(
      `[expandCatalogGraph] Reset ${resetCount} stale PROCESSING task(s) back to PENDING.`,
    );
  }

  if (opts.retryFailed) {
    const retried = await retryFailedExpansionTasks(prisma);
    console.log(
      `[expandCatalogGraph] Re-queued ${retried} FAILED task(s) back to PENDING.`,
    );
  }

  if (!opts.noSeed) {
    console.log(
      "[expandCatalogGraph] Seeding existing DB contents, companies, and persons into persistent queue (skipping duplicates)...",
    );
    const seeded = await seedExistingCatalogIntoExpansionQueue(prisma);
    console.log(
      `[expandCatalogGraph] Seeded new tasks -> contents: ${seeded.contentsQueued}, companies: ${seeded.companiesQueued}, persons: ${seeded.personsQueued}`,
    );
  }

  const beforeStats = await getExpansionQueueStats(prisma);
  console.log("=== Queue Before Run ===");
  console.log(formatStats(beforeStats));

  if (opts.seedOnly) {
    return;
  }

  console.log(
    `[expandCatalogGraph] Starting resumable worker (maxDepth=${opts.maxDepth}, minTmdbVotes=${opts.minTmdbVotes}, minIgdbVotes=${opts.minIgdbVotes}, delayMs=${opts.delayMs}${opts.maxTasks !== undefined ? `, maxTasks=${opts.maxTasks}` : ""}). Press Ctrl+C anytime to pause and resume later.`,
  );

  const result = await runExpansionWorker(prisma, {
    delayMs: opts.delayMs,
    maxTasks: opts.maxTasks,
    maxDepth: opts.maxDepth,
    minTmdbVotes: opts.minTmdbVotes,
    minIgdbVotes: opts.minIgdbVotes,
    shouldStop: () => stopRequested,
    onProgress: ({ processed, succeeded, failed, taskKey, label, depth }) => {
      if (processed === 1 || processed % 10 === 0) {
        console.log(
          `[expandCatalogGraph] Processed=${processed} (ok=${succeeded}, failed=${failed}) | depth=${depth} | last=${taskKey}${label ? ` (${label})` : ""}`,
        );
      }
    },
  });

  const afterStats = await getExpansionQueueStats(prisma);
  console.log("\n=== Run Summary ===");
  console.log(
    `Processed this session: ${result.processed} (succeeded: ${result.succeeded}, failed: ${result.failed})`,
  );
  console.log("=== Queue After Run ===");
  console.log(formatStats(afterStats));
}

main()
  .catch((error) => {
    console.error("[expandCatalogGraph] Fatal error:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
