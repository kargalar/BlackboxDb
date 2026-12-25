import type { PrismaClient } from "@prisma/client";
import { logger } from "../lib/logger";
import {
  fetchTmdbPersonCombinedCredits,
  fetchTmdbCompanyContents,
  searchTmdbPerson,
  searchTmdbCompany,
} from "../lib/tmdbFetcher";
import {
  fetchIgdbCompanyGameIds,
  isIgdbConfigured,
  searchIgdbCompany,
} from "../lib/igdbFetcher";
import { ensureMovieContentFromTmdb } from "../lib/tmdbMovieImportHelper";
import { ensureTvContentFromTmdb } from "../lib/tmdbTvImportHelper";
import { ensureGameContentFromIgdb } from "../lib/igdbGameImportHelper";

export type ExpansionEntityType = "person" | "company" | "movie" | "tv" | "game";
export type ExpansionSource = "tmdb" | "igdb" | "local";

export interface ExpansionTaskInput {
  entityType: ExpansionEntityType;
  source: ExpansionSource;
  externalId?: number | null;
  localId?: string | null;
  label?: string | null;
  priority?: number;
  depth?: number;
}

export interface ExpansionFilterOptions {
  maxDepth: number;
  minTmdbVotes: number;
  minIgdbVotes: number;
}

function parseNonNegIntEnv(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : fallback;
}

export function getDefaultExpansionFilters(): ExpansionFilterOptions {
  return {
    maxDepth: parseNonNegIntEnv(process.env.CATALOG_EXPANSION_MAX_DEPTH, 2),
    minTmdbVotes: parseNonNegIntEnv(
      process.env.CATALOG_EXPANSION_MIN_TMDB_VOTES,
      50,
    ),
    minIgdbVotes: parseNonNegIntEnv(
      process.env.CATALOG_EXPANSION_MIN_IGDB_VOTES,
      10,
    ),
  };
}

export interface ExpansionWorkerOptions {
  delayMs?: number;
  maxTasks?: number;
  maxDepth?: number;
  minTmdbVotes?: number;
  minIgdbVotes?: number;
  shouldStop?: () => boolean;
  onProgress?: (info: {
    processed: number;
    succeeded: number;
    failed: number;
    taskKey: string;
    label: string | null;
    entityType: string;
    depth: number;
  }) => void;
}

export interface ExpansionQueueStats {
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  total: number;
  byEntityType: Record<string, Record<string, number>>;
}

export function buildExpansionTaskKey(input: {
  entityType: ExpansionEntityType;
  source: ExpansionSource;
  externalId?: number | null;
  localId?: string | null;
}): string | null {
  if (input.source === "local") {
    if (!input.localId) return null;
    return `local:${input.entityType}:${input.localId}`;
  }

  if (
    typeof input.externalId !== "number" ||
    !Number.isFinite(input.externalId) ||
    input.externalId <= 0
  ) {
    return null;
  }

  return `${input.source}:${input.entityType}:${Math.trunc(input.externalId)}`;
}

/**
 * Kuyruğa tekil veya toplu görev ekler. Aynı taskKey daha önce eklendiyse (PENDING/COMPLETED vb.) atlanır.
 */
export async function enqueueExpansionTasks(
  prisma: PrismaClient,
  inputs: ExpansionTaskInput[],
): Promise<number> {
  if (!inputs.length) return 0;

  const deduped = new Map<
    string,
    {
      taskKey: string;
      entityType: string;
      source: string;
      externalId: number | null;
      localId: string | null;
      label: string | null;
      priority: number;
      depth: number;
    }
  >();

  for (const input of inputs) {
    const taskKey = buildExpansionTaskKey(input);
    if (!taskKey) continue;

    const existing = deduped.get(taskKey);
    const priority = input.priority ?? 0;
    const depth = Math.max(0, Math.trunc(input.depth ?? 0));
    if (!existing || priority > existing.priority || depth < existing.depth) {
      deduped.set(taskKey, {
        taskKey,
        entityType: input.entityType,
        source: input.source,
        externalId:
          typeof input.externalId === "number" && Number.isFinite(input.externalId)
            ? Math.trunc(input.externalId)
            : null,
        localId: input.localId ?? null,
        label: input.label ? input.label.slice(0, 255) : null,
        priority: existing ? Math.max(existing.priority, priority) : priority,
        depth: existing ? Math.min(existing.depth, depth) : depth,
      });
    }
  }

  const rows = Array.from(deduped.values());
  if (!rows.length) return 0;

  let inserted = 0;
  const BATCH_SIZE = 1000;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    const result = await prisma.catalogExpansionTask.createMany({
      data: batch,
      skipDuplicates: true,
    });
    inserted += result.count;
  }

  return inserted;
}

export async function enqueuePersonExpansion(
  prisma: PrismaClient,
  person: { id: string; name: string; tmdbId?: number | null },
  priority = 100,
): Promise<number> {
  if (person.tmdbId && Number.isFinite(person.tmdbId)) {
    return enqueueExpansionTasks(prisma, [
      {
        entityType: "person",
        source: "tmdb",
        externalId: person.tmdbId,
        localId: person.id,
        label: person.name,
        priority,
      },
    ]);
  }

  return enqueueExpansionTasks(prisma, [
    {
      entityType: "person",
      source: "local",
      localId: person.id,
      label: person.name,
      priority,
    },
  ]);
}

export async function enqueueCompanyExpansion(
  prisma: PrismaClient,
  company: {
    id: string;
    name: string;
    tmdbId?: number | null;
    igdbId?: number | null;
  },
  priority = 100,
): Promise<number> {
  const tasks: ExpansionTaskInput[] = [];

  if (company.tmdbId && Number.isFinite(company.tmdbId)) {
    tasks.push({
      entityType: "company",
      source: "tmdb",
      externalId: company.tmdbId,
      localId: company.id,
      label: company.name,
      priority,
    });
  }

  if (company.igdbId && Number.isFinite(company.igdbId)) {
    tasks.push({
      entityType: "company",
      source: "igdb",
      externalId: company.igdbId,
      localId: company.id,
      label: company.name,
      priority,
    });
  }

  if (!tasks.length) {
    tasks.push({
      entityType: "company",
      source: "local",
      localId: company.id,
      label: company.name,
      priority,
    });
  }

  return enqueueExpansionTasks(prisma, tasks);
}

/**
 * Yeni eklenen veya güncellenen bir içeriğin kendisini (TMDB/IGDB) ve bağlı kişi/şirketlerini kuyruğa ekler.
 */
export async function enqueueContentExpansion(
  prisma: PrismaClient,
  content: {
    id: string;
    title: string;
    contentTypeId: number;
    tmdbId?: number | null;
    igdbId?: number | null;
  },
  priority = 100,
): Promise<number> {
  const tasks: ExpansionTaskInput[] = [];

  if (content.contentTypeId === 1 && content.tmdbId) {
    tasks.push({
      entityType: "movie",
      source: "tmdb",
      externalId: content.tmdbId,
      localId: content.id,
      label: content.title,
      priority,
    });
  } else if (content.contentTypeId === 2 && content.tmdbId) {
    tasks.push({
      entityType: "tv",
      source: "tmdb",
      externalId: content.tmdbId,
      localId: content.id,
      label: content.title,
      priority,
    });
  } else if (content.contentTypeId === 3 && content.igdbId) {
    tasks.push({
      entityType: "game",
      source: "igdb",
      externalId: content.igdbId,
      localId: content.id,
      label: content.title,
      priority,
    });
  }

  const [contentPersons, contentCompanies] = await Promise.all([
    prisma.contentPerson.findMany({
      where: { contentId: content.id },
      select: {
        person: { select: { id: true, name: true, tmdbId: true } },
      },
    }),
    prisma.contentCompany.findMany({
      where: { contentId: content.id },
      select: {
        company: {
          select: { id: true, name: true, tmdbId: true, igdbId: true },
        },
      },
    }),
  ]);

  const childPriority = Math.max(0, priority - 5);

  for (const row of contentPersons) {
    const p = row.person;
    if (p.tmdbId) {
      tasks.push({
        entityType: "person",
        source: "tmdb",
        externalId: p.tmdbId,
        localId: p.id,
        label: p.name,
        priority: childPriority,
      });
    } else {
      tasks.push({
        entityType: "person",
        source: "local",
        localId: p.id,
        label: p.name,
        priority: childPriority,
      });
    }
  }

  for (const row of contentCompanies) {
    const c = row.company;
    if (c.tmdbId) {
      tasks.push({
        entityType: "company",
        source: "tmdb",
        externalId: c.tmdbId,
        localId: c.id,
        label: c.name,
        priority: childPriority,
      });
    }
    if (c.igdbId) {
      tasks.push({
        entityType: "company",
        source: "igdb",
        externalId: c.igdbId,
        localId: c.id,
        label: c.name,
        priority: childPriority,
      });
    }
    if (!c.tmdbId && !c.igdbId) {
      tasks.push({
        entityType: "company",
        source: "local",
        localId: c.id,
        label: c.name,
        priority: childPriority,
      });
    }
  }

  return enqueueExpansionTasks(prisma, tasks);
}

/**
 * Yarıda kalmış (PROCESSING) görevleri PENDING'e çeker — güvenli resume için.
 */
export async function resetStaleProcessingTasks(
  prisma: PrismaClient,
): Promise<number> {
  const result = await prisma.catalogExpansionTask.updateMany({
    where: { status: "PROCESSING" },
    data: { status: "PENDING", startedAt: null },
  });
  return result.count;
}

/**
 * Hata almış (FAILED) görevleri tekrar denemek üzere PENDING'e çeker.
 */
export async function retryFailedExpansionTasks(
  prisma: PrismaClient,
): Promise<number> {
  const result = await prisma.catalogExpansionTask.updateMany({
    where: { status: "FAILED" },
    data: { status: "PENDING", lastError: null, startedAt: null },
  });
  return result.count;
}

export async function getExpansionQueueStats(
  prisma: PrismaClient,
): Promise<ExpansionQueueStats> {
  const grouped = await prisma.catalogExpansionTask.groupBy({
    by: ["entityType", "status"],
    _count: true,
  });

  const stats: ExpansionQueueStats = {
    pending: 0,
    processing: 0,
    completed: 0,
    failed: 0,
    total: 0,
    byEntityType: {},
  };

  for (const row of grouped) {
    const count = row._count;
    stats.total += count;
    if (row.status === "PENDING") stats.pending += count;
    else if (row.status === "PROCESSING") stats.processing += count;
    else if (row.status === "COMPLETED") stats.completed += count;
    else if (row.status === "FAILED") stats.failed += count;

    if (!stats.byEntityType[row.entityType]) {
      stats.byEntityType[row.entityType] = {};
    }
    stats.byEntityType[row.entityType][row.status] = count;
  }

  return stats;
}

async function processSingleExpansionTask(
  prisma: PrismaClient,
  task: {
    id: number;
    taskKey: string;
    entityType: string;
    source: string;
    externalId: number | null;
    localId: string | null;
    label: string | null;
    priority: number;
    depth: number;
  },
  filters: ExpansionFilterOptions,
): Promise<void> {
  const childPriority = Math.max(0, task.priority - 1);
  const canExpandFurther = task.depth < filters.maxDepth;

  if (task.entityType === "person" && task.source === "local") {
    if (!task.localId || !canExpandFurther) return;
    const person = await prisma.person.findUnique({
      where: { id: task.localId },
      select: { id: true, name: true, tmdbId: true },
    });
    if (!person) return;

    let tmdbId = person.tmdbId;
    if (!tmdbId) {
      tmdbId = await searchTmdbPerson(person.name);
      if (tmdbId) {
        await prisma.person.update({
          where: { id: person.id },
          data: { tmdbId },
        });
      }
    }

    if (tmdbId) {
      await enqueueExpansionTasks(prisma, [
        {
          entityType: "person",
          source: "tmdb",
          externalId: tmdbId,
          localId: person.id,
          label: person.name,
          priority: task.priority,
          depth: task.depth,
        },
      ]);
    }
    return;
  }

  if (task.entityType === "person" && task.source === "tmdb") {
    if (!task.externalId || !canExpandFurther) return;
    const credits = await fetchTmdbPersonCombinedCredits(task.externalId, {
      minVoteCount: filters.minTmdbVotes,
    });
    const nextDepth = task.depth + 1;
    const nextTasks: ExpansionTaskInput[] = [
      ...credits.movieIds.map((movieId) => ({
        entityType: "movie" as const,
        source: "tmdb" as const,
        externalId: movieId,
        priority: childPriority,
        depth: nextDepth,
      })),
      ...credits.tvIds.map((tvId) => ({
        entityType: "tv" as const,
        source: "tmdb" as const,
        externalId: tvId,
        priority: childPriority,
        depth: nextDepth,
      })),
    ];
    await enqueueExpansionTasks(prisma, nextTasks);
    return;
  }

  if (task.entityType === "company" && task.source === "local") {
    if (!task.localId || !canExpandFurther) return;
    const company = await prisma.company.findUnique({
      where: { id: task.localId },
      select: { id: true, name: true, tmdbId: true, igdbId: true },
    });
    if (!company) return;

    const nextTasks: ExpansionTaskInput[] = [];
    let tmdbId = company.tmdbId;
    let igdbId = company.igdbId;
    const updateData: { tmdbId?: number; igdbId?: number } = {};

    if (!tmdbId) {
      const foundTmdb = await searchTmdbCompany(company.name);
      if (foundTmdb?.id) {
        tmdbId = foundTmdb.id;
        updateData.tmdbId = tmdbId;
      }
    }
    if (tmdbId) {
      nextTasks.push({
        entityType: "company",
        source: "tmdb",
        externalId: tmdbId,
        localId: company.id,
        label: company.name,
        priority: task.priority,
        depth: task.depth,
      });
    }

    if (!igdbId && isIgdbConfigured()) {
      const foundIgdb = await searchIgdbCompany(company.name);
      if (foundIgdb?.id) {
        igdbId = foundIgdb.id;
        updateData.igdbId = igdbId;
      }
    }
    if (igdbId) {
      nextTasks.push({
        entityType: "company",
        source: "igdb",
        externalId: igdbId,
        localId: company.id,
        label: company.name,
        priority: task.priority,
        depth: task.depth,
      });
    }

    if (Object.keys(updateData).length > 0) {
      await prisma.company.update({
        where: { id: company.id },
        data: updateData,
      });
    }

    await enqueueExpansionTasks(prisma, nextTasks);
    return;
  }

  if (task.entityType === "company" && task.source === "tmdb") {
    if (!task.externalId || !canExpandFurther) return;
    const contents = await fetchTmdbCompanyContents(task.externalId, {
      minVoteCount: filters.minTmdbVotes,
    });
    const nextDepth = task.depth + 1;
    const nextTasks: ExpansionTaskInput[] = [
      ...contents.movieIds.map((movieId) => ({
        entityType: "movie" as const,
        source: "tmdb" as const,
        externalId: movieId,
        priority: childPriority,
        depth: nextDepth,
      })),
      ...contents.tvIds.map((tvId) => ({
        entityType: "tv" as const,
        source: "tmdb" as const,
        externalId: tvId,
        priority: childPriority,
        depth: nextDepth,
      })),
    ];
    await enqueueExpansionTasks(prisma, nextTasks);
    return;
  }

  if (task.entityType === "company" && task.source === "igdb") {
    if (!task.externalId || !isIgdbConfigured() || !canExpandFurther) return;
    const gameIds = await fetchIgdbCompanyGameIds(task.externalId, {
      minVoteCount: filters.minIgdbVotes,
    });
    const nextDepth = task.depth + 1;
    const nextTasks: ExpansionTaskInput[] = gameIds.map((gameId) => ({
      entityType: "game" as const,
      source: "igdb" as const,
      externalId: gameId,
      priority: childPriority,
      depth: nextDepth,
    }));
    await enqueueExpansionTasks(prisma, nextTasks);
    return;
  }

  if (task.entityType === "movie" && task.source === "tmdb") {
    if (!task.externalId) return;
    const { details } = await ensureMovieContentFromTmdb(
      prisma,
      task.externalId,
      { importCollectionMovies: false },
    );

    if (!canExpandFurther) return;

    const nextTasks: ExpansionTaskInput[] = [];
    for (const member of details.cast || []) {
      if (member.id) {
        nextTasks.push({
          entityType: "person",
          source: "tmdb",
          externalId: member.id,
          label: member.name,
          priority: childPriority,
          depth: task.depth,
        });
      }
    }
    for (const member of details.crew || []) {
      if (member.id) {
        nextTasks.push({
          entityType: "person",
          source: "tmdb",
          externalId: member.id,
          label: member.name,
          priority: childPriority,
          depth: task.depth,
        });
      }
    }
    for (const company of details.productionCompanies || []) {
      if (company.id) {
        nextTasks.push({
          entityType: "company",
          source: "tmdb",
          externalId: company.id,
          label: company.name,
          priority: childPriority,
          depth: task.depth,
        });
      }
    }

    await enqueueExpansionTasks(prisma, nextTasks);
    return;
  }

  if (task.entityType === "tv" && task.source === "tmdb") {
    if (!task.externalId) return;
    const { details } = await ensureTvContentFromTmdb(prisma, task.externalId);

    if (!canExpandFurther) return;

    const nextTasks: ExpansionTaskInput[] = [];
    for (const member of details.cast || []) {
      if (member.id) {
        nextTasks.push({
          entityType: "person",
          source: "tmdb",
          externalId: member.id,
          label: member.name,
          priority: childPriority,
          depth: task.depth,
        });
      }
    }
    for (const member of details.crew || []) {
      if (member.id) {
        nextTasks.push({
          entityType: "person",
          source: "tmdb",
          externalId: member.id,
          label: member.name,
          priority: childPriority,
          depth: task.depth,
        });
      }
    }
    for (const company of details.productionCompanies || []) {
      if (company.id) {
        nextTasks.push({
          entityType: "company",
          source: "tmdb",
          externalId: company.id,
          label: company.name,
          priority: childPriority,
          depth: task.depth,
        });
      }
    }

    await enqueueExpansionTasks(prisma, nextTasks);
    return;
  }

  if (task.entityType === "game" && task.source === "igdb") {
    if (!task.externalId || !isIgdbConfigured()) return;
    const { details } = await ensureGameContentFromIgdb(prisma, task.externalId);

    if (!canExpandFurther) return;

    const nextTasks: ExpansionTaskInput[] = [];
    for (const dev of details.developers || []) {
      if (dev.id) {
        nextTasks.push({
          entityType: "company",
          source: "igdb",
          externalId: dev.id,
          label: dev.name,
          priority: childPriority,
          depth: task.depth,
        });
      }
    }
    for (const pub of details.publishers || []) {
      if (pub.id) {
        nextTasks.push({
          entityType: "company",
          source: "igdb",
          externalId: pub.id,
          label: pub.name,
          priority: childPriority,
          depth: task.depth,
        });
      }
    }

    await enqueueExpansionTasks(prisma, nextTasks);
    return;
  }
}

/**
 * Kalıcı kuyruktaki PENDING görevleri sırayla işler.
 * Herhangi bir anda durdurulup tekrar başlatıldığında kaldığı yerden devam eder.
 */
export async function runExpansionWorker(
  prisma: PrismaClient,
  options: ExpansionWorkerOptions = {},
): Promise<{ processed: number; succeeded: number; failed: number }> {
  const defaults = getDefaultExpansionFilters();
  const filters: ExpansionFilterOptions = {
    maxDepth: Math.max(0, options.maxDepth ?? defaults.maxDepth),
    minTmdbVotes: Math.max(0, options.minTmdbVotes ?? defaults.minTmdbVotes),
    minIgdbVotes: Math.max(0, options.minIgdbVotes ?? defaults.minIgdbVotes),
  };
  const delayMs = options.delayMs ?? 120;
  const maxTasks = options.maxTasks ?? Infinity;
  let processed = 0;
  let succeeded = 0;
  let failed = 0;

  while (processed < maxTasks) {
    if (options.shouldStop?.()) {
      logger.info("[CatalogExpansion] Stop requested, exiting worker cleanly.");
      break;
    }

    const nextTask = await prisma.catalogExpansionTask.findFirst({
      where: {
        status: "PENDING",
        depth: { lte: filters.maxDepth },
      },
      orderBy: [{ priority: "desc" }, { id: "asc" }],
    });

    if (!nextTask) {
      break;
    }

    const claimed = await prisma.catalogExpansionTask.updateMany({
      where: { id: nextTask.id, status: "PENDING" },
      data: {
        status: "PROCESSING",
        attempts: { increment: 1 },
        startedAt: new Date(),
      },
    });

    if (claimed.count === 0) {
      continue;
    }

    try {
      await processSingleExpansionTask(prisma, nextTask, filters);
      await prisma.catalogExpansionTask.update({
        where: { id: nextTask.id },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
          lastError: null,
        },
      });
      succeeded += 1;
    } catch (error) {
      const errorMsg =
        error instanceof Error ? error.message : String(error);
      logger.error(
        `[CatalogExpansion] Task failed (${nextTask.taskKey}): ${errorMsg}`,
      );
      await prisma.catalogExpansionTask.update({
        where: { id: nextTask.id },
        data: {
          status: "FAILED",
          lastError: errorMsg.slice(0, 4000),
        },
      });
      failed += 1;
    }

    processed += 1;
    options.onProgress?.({
      processed,
      succeeded,
      failed,
      taskKey: nextTask.taskKey,
      label: nextTask.label,
      entityType: nextTask.entityType,
      depth: nextTask.depth,
    });

    if (delayMs > 0 && processed < maxTasks && !options.shouldStop?.()) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  return { processed, succeeded, failed };
}

/**
 * Mevcut tüm veritabanı kayıtlarını (Film/Dizi/Oyun içerikleri + tüm Kişiler + tüm Şirketler)
 * kalıcı genişletme kuyruğuna ekler. skipDuplicates sayesinde tekrar çalıştırılabilir (idempotent).
 */
export async function seedExistingCatalogIntoExpansionQueue(
  prisma: PrismaClient,
): Promise<{
  contentsQueued: number;
  personsQueued: number;
  companiesQueued: number;
}> {
  let contentsQueued = 0;
  let personsQueued = 0;
  let companiesQueued = 0;

  // 1. Existing movies, TV shows, and games with external IDs (highest backfill priority: 20)
  const existingContents = await prisma.content.findMany({
    where: {
      isDeleted: false,
      OR: [
        { contentTypeId: 1, tmdbId: { not: null } },
        { contentTypeId: 2, tmdbId: { not: null } },
        { contentTypeId: 3, igdbId: { not: null } },
      ],
    },
    select: {
      id: true,
      title: true,
      contentTypeId: true,
      tmdbId: true,
      igdbId: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const contentTasks: ExpansionTaskInput[] = [];
  for (const c of existingContents) {
    if (c.contentTypeId === 1 && c.tmdbId) {
      contentTasks.push({
        entityType: "movie",
        source: "tmdb",
        externalId: c.tmdbId,
        localId: c.id,
        label: c.title,
        priority: 20,
      });
    } else if (c.contentTypeId === 2 && c.tmdbId) {
      contentTasks.push({
        entityType: "tv",
        source: "tmdb",
        externalId: c.tmdbId,
        localId: c.id,
        label: c.title,
        priority: 20,
      });
    } else if (c.contentTypeId === 3 && c.igdbId) {
      contentTasks.push({
        entityType: "game",
        source: "igdb",
        externalId: c.igdbId,
        localId: c.id,
        label: c.title,
        priority: 20,
      });
    }
  }
  contentsQueued = await enqueueExpansionTasks(prisma, contentTasks);

  // 2. Existing companies (in batches)
  let companyCursor: string | undefined;
  while (true) {
    const companies = await prisma.company.findMany({
      take: 2000,
      ...(companyCursor ? { skip: 1, cursor: { id: companyCursor } } : {}),
      orderBy: { id: "asc" },
      select: { id: true, name: true, tmdbId: true, igdbId: true },
    });
    if (!companies.length) break;

    const tasks: ExpansionTaskInput[] = [];
    for (const company of companies) {
      if (company.tmdbId) {
        tasks.push({
          entityType: "company",
          source: "tmdb",
          externalId: company.tmdbId,
          localId: company.id,
          label: company.name,
          priority: 15,
        });
      }
      if (company.igdbId) {
        tasks.push({
          entityType: "company",
          source: "igdb",
          externalId: company.igdbId,
          localId: company.id,
          label: company.name,
          priority: 15,
        });
      }
      if (!company.tmdbId && !company.igdbId) {
        tasks.push({
          entityType: "company",
          source: "local",
          localId: company.id,
          label: company.name,
          priority: 15,
        });
      }
    }
    companiesQueued += await enqueueExpansionTasks(prisma, tasks);
    companyCursor = companies[companies.length - 1].id;
  }

  // 3. Existing persons (in batches, ordered by popularity/id so popular ones get queued first)
  let personCursor: string | undefined;
  while (true) {
    const persons = await prisma.person.findMany({
      take: 5000,
      ...(personCursor ? { skip: 1, cursor: { id: personCursor } } : {}),
      orderBy: { id: "asc" },
      select: { id: true, name: true, tmdbId: true },
    });
    if (!persons.length) break;

    const tasks: ExpansionTaskInput[] = persons.map((person) =>
      person.tmdbId
        ? {
            entityType: "person",
            source: "tmdb",
            externalId: person.tmdbId,
            localId: person.id,
            label: person.name,
            priority: 10,
          }
        : {
            entityType: "person",
            source: "local",
            localId: person.id,
            label: person.name,
            priority: 10,
          },
    );
    personsQueued += await enqueueExpansionTasks(prisma, tasks);
    personCursor = persons[persons.length - 1].id;
  }

  return { contentsQueued, personsQueued, companiesQueued };
}

// ─── Background in-process runner for live API mutations ───

let backgroundWorkerRunning = false;
let backgroundWorkerStopRequested = false;

export function triggerBackgroundCatalogExpansion(prisma: PrismaClient): void {
  if (process.env.DISABLE_AUTO_CATALOG_EXPANSION === "true") {
    return;
  }
  if (backgroundWorkerRunning) {
    return;
  }

  backgroundWorkerRunning = true;
  backgroundWorkerStopRequested = false;

  void (async () => {
    try {
      await resetStaleProcessingTasks(prisma);
      await runExpansionWorker(prisma, {
        delayMs: 120,
        shouldStop: () => backgroundWorkerStopRequested,
      });
    } catch (error) {
      logger.error("[CatalogExpansion] Background worker error:", error);
    } finally {
      backgroundWorkerRunning = false;
    }
  })();
}

export function stopBackgroundCatalogExpansion(): void {
  backgroundWorkerStopRequested = true;
}
