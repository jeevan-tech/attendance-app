-- =======================================================
-- UPGRADE ATTENDANCE LOGS FOR SHIFT AUDIT & HEARTBEATS
-- =======================================================
-- 1. Copy this entire script.
-- 2. Open your Supabase Dashboard -> Click "SQL Editor" on the left menu.
-- 3. Click "New Query", paste this in, and click "Run".
-- =======================================================

-- 1. Add 'scheduled_shift' JSONB column to store shift schedule details: { start: "HH:MM", end: "HH:MM" }
ALTER TABLE logs 
ADD COLUMN IF NOT EXISTS "scheduled_shift" JSONB;

-- 2. Add 'is_auto_checked_out' BOOLEAN column to track system-forced check-outs (9-hour automatic trigger)
ALTER TABLE logs 
ADD COLUMN IF NOT EXISTS "is_auto_checked_out" BOOLEAN DEFAULT FALSE;

-- 3. Add 'last_active_ping' TIMESTAMPTZ column to track real-time client-side heartbeat telemetry
ALTER TABLE logs 
ADD COLUMN IF NOT EXISTS "last_active_ping" TIMESTAMPTZ;

-- 4. Set sensible defaults for existing historical logs to maintain integrity
UPDATE logs 
SET "is_auto_checked_out" = FALSE 
WHERE "is_auto_checked_out" IS NULL;

UPDATE logs 
SET "last_active_ping" = "CheckInTime" 
WHERE "last_active_ping" IS NULL;
