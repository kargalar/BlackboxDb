ALTER TABLE "app_user"
ADD COLUMN IF NOT EXISTS "hidden_profile_recent_types" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
