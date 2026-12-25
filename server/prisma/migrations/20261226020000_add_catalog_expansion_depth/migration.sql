-- Additive-only migration: add depth tracking to catalog_expansion_task

ALTER TABLE "catalog_expansion_task" ADD COLUMN IF NOT EXISTS "depth" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS "catalog_expansion_task_status_depth_priority_id_idx" ON "catalog_expansion_task"("status", "depth", "priority", "id");
