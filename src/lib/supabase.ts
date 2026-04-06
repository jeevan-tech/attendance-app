import { createClient } from '@supabase/supabase-js';

// Fallback to strict dummy URL strings to completely prevent Docker / Next.js builds from crashing before deployment vars are explicitly mounted at Runtime.
const supabaseUrl = process.env.SUPABASE_URL || 'https://bypass-build-validation.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || 'dummy_build_key';

// Create a single mathematically optimized Supabase client for interacting natively with the Postgres databases.
export const supabase = createClient(supabaseUrl, supabaseKey);
