-- Additive-only migration: store external IDs on person/company and add persistent catalog expansion queue

ALTER TABLE "person" ADD COLUMN IF NOT EXISTS "tmdb_id" INTEGER;
CREATE INDEX IF NOT EXISTS "person_tmdb_id_idx" ON "person"("tmdb_id");

ALTER TABLE "company" ADD COLUMN IF NOT EXISTS "tmdb_id" INTEGER;
ALTER TABLE "company" ADD COLUMN IF NOT EXISTS "igdb_id" INTEGER;
CREATE INDEX IF NOT EXISTS "company_tmdb_id_idx" ON "company"("tmdb_id");
CREATE INDEX IF NOT EXISTS "company_igdb_id_idx" ON "company"("igdb_id");

CREATE TABLE IF NOT EXISTS "catalog_expansion_task" (
    "id" SERIAL NOT NULL,
    "task_key" VARCHAR(255) NOT NULL,
    "entity_type" VARCHAR(32) NOT NULL,
    "source" VARCHAR(32) NOT NULL,
    "external_id" INTEGER,
    "local_id" VARCHAR(255),
    "label" VARCHAR(255),
    "status" VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "catalog_expansion_task_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "catalog_expansion_task_task_key_key" ON "catalog_expansion_task"("task_key");
CREATE INDEX IF NOT EXISTS "catalog_expansion_task_status_priority_id_idx" ON "catalog_expansion_task"("status", "priority", "id");
CREATE INDEX IF NOT EXISTS "catalog_expansion_task_entity_type_status_idx" ON "catalog_expansion_task"("entity_type", "status");
