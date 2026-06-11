-- =======================================================
-- UPGRADE USERS FOR AUTONOMY CORE & MICRO-PTO LEDGER
-- =======================================================
-- 1. Copy this entire script.
-- 2. Open your Supabase Dashboard -> Click "SQL Editor" on the left menu.
-- 3. Click "New Query", paste this in, and click "Run".
-- =======================================================

-- 1. Add columns to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS "current_streak_days" INTEGER DEFAULT 0;

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS "flow_points_balance" INTEGER DEFAULT 0;

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS "core_evolution_stage" INTEGER DEFAULT 1;

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS "last_redemption" TIMESTAMPTZ DEFAULT NULL;

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS "employee_id" TEXT UNIQUE;

-- 2. Set sensible defaults for existing users
UPDATE users 
SET "current_streak_days" = 0
WHERE "current_streak_days" IS NULL;

UPDATE users 
SET "flow_points_balance" = 0
WHERE "flow_points_balance" IS NULL;

UPDATE users 
SET "core_evolution_stage" = 1
WHERE "core_evolution_stage" IS NULL;

-- 3. Physically Construct the "redemptions" table
CREATE TABLE IF NOT EXISTS redemptions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    "UserEmail" TEXT NOT NULL,
    "RewardType" TEXT NOT NULL,
    "PointsSpent" INTEGER NOT NULL,
    "RedeemedAt" TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    "TargetDate" DATE,
    "Status" TEXT DEFAULT 'Approved' NOT NULL
);
