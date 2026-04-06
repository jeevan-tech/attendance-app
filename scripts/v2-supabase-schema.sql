-- ==========================================
-- V2 PROJECT MANAGEMENT DATABASE UPGRADE
-- ==========================================
-- 1. Copy this entire script.
-- 2. Open your Supabase Dashboard -> Click "SQL Editor" on the left menu.
-- 3. Click "New Query", paste this in, and click "Run".
-- ==========================================

-- 1. The Task Allocation Table
CREATE TABLE IF NOT EXISTS tasks (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    "AssigneeEmail" TEXT NOT NULL,
    "ManagerEmail" TEXT NOT NULL,
    "ProductFilter" TEXT,
    "Title" TEXT NOT NULL,
    "Status" TEXT DEFAULT 'Pending' NOT NULL,
    "CreatedAt" TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 2. The Internal Notification Tracker
CREATE TABLE IF NOT EXISTS notifications (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    "UserEmail" TEXT NOT NULL,
    "Message" TEXT NOT NULL,
    "IsRead" BOOLEAN DEFAULT FALSE NOT NULL,
    "CreatedAt" TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 3. The Global Q&A Forum Architecture
CREATE TABLE IF NOT EXISTS qna (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    "SenderEmail" TEXT NOT NULL,
    "SenderName" TEXT NOT NULL,
    "Message" TEXT NOT NULL,
    "CreatedAt" TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
