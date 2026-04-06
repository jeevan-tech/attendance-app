-- ==========================================
-- SUPER FAST SUPABASE SETUP
-- ==========================================
-- 1. Copy this entire script.
-- 2. Open your Supabase Dashboard -> Click "SQL Editor" on the left menu.
-- 3. Click "New Query", paste this in, and click "Run" (Bottom right).
-- ==========================================

-- Physically Construct the "users" table
CREATE TABLE IF NOT EXISTS users (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    "Title" TEXT NOT NULL,
    "UserEmail" TEXT UNIQUE NOT NULL,
    "Password" TEXT,
    "ManagerEmail" TEXT,
    "ProjectName" TEXT,
    "Shift" TEXT,
    "ShiftChangeRequest" JSONB
);

-- Physically Construct the "logs" table
CREATE TABLE IF NOT EXISTS logs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    "UserEmail" TEXT NOT NULL,
    "EmployeeName" TEXT,
    "ManagerEmail" TEXT,
    "LocationStatus" TEXT,
    "IPAddress" TEXT,
    "CheckInTime" TIMESTAMPTZ NOT NULL,
    "CheckOutTime" TIMESTAMPTZ,
    "ManagerComment" TEXT,
    "SelfieIn" TEXT,
    "SelfieOut" TEXT,
    "ValidShift" BOOLEAN DEFAULT FALSE
);

-- Note: Because we are hitting this from a Next.js trusted Backend Server 
-- possessing the `service_role` explicit secret key, we do NOT need Row Level Security policies!
-- The Secret Key natively bypasses all RLS entirely.
