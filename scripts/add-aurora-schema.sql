-- =======================================================
-- UPGRADE USERS FOR AURONOMY MOMENTUM & INVENTORY WALLET
-- =======================================================
-- 1. Copy this entire script.
-- 2. Open your Supabase Dashboard -> Click "SQL Editor" on the left menu.
-- 3. Click "New Query", paste this in, and click "Run".
-- =======================================================

-- 1. Add columns to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS "current_streak" INTEGER DEFAULT 0;

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS "inventory" JSONB DEFAULT '[]'::jsonb;

-- 2. Populate defaults for existing users
UPDATE users 
SET "current_streak" = 0
WHERE "current_streak" IS NULL;

UPDATE users 
SET "inventory" = '[]'::jsonb
WHERE "inventory" IS NULL;
