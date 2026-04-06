import { createClient } from '@supabase/supabase-js';

// Fallback to empty strings to smoothly prevent local Next.js builds from crashing before deployment vars are explicitly set.
const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';

// Create a single mathematically optimized Supabase client for interacting natively with the Postgres databases.
export const supabase = createClient(supabaseUrl, supabaseKey);
