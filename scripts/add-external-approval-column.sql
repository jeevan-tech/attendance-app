-- =======================================================
-- ADD EXTERNAL NETWORK APPROVAL COLUMN FOR LOGS
-- =======================================================
-- 1. Copy this entire script.
-- 2. Open your Supabase Dashboard -> Click "SQL Editor" on the left menu.
-- 3. Click "New Query", paste this in, and click "Run".
-- =======================================================

ALTER TABLE logs 
ADD COLUMN IF NOT EXISTS "external_approval_status" TEXT DEFAULT 'Pending';

-- Set existing records' defaults
UPDATE logs 
SET "external_approval_status" = 'Pending' 
WHERE "external_approval_status" IS NULL;
