// Database Diagnostics Script (Zero-Dependency)
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

let supabaseUrl = '';
let supabaseKey = '';

try {
  const envPath = path.join(__dirname, '../.env.local');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    envContent.split('\n').forEach(line => {
      const parts = line.split('=');
      if (parts.length >= 2) {
        const key = parts[0].trim();
        const val = parts.slice(1).join('=').trim();
        if (key === 'SUPABASE_URL') supabaseUrl = val;
        if (key === 'SUPABASE_SERVICE_ROLE_KEY') supabaseKey = val;
      }
    });
  } else {
    console.error('❌ ERROR: .env.local file does not exist at:', envPath);
  }
} catch (err) {
  console.error('❌ ERROR: Could not read .env.local file directly!', err);
}

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ ERROR: Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local!');
  process.exit(1);
}

console.log('🔌 Connecting to Supabase at:', supabaseUrl);
const supabase = createClient(supabaseUrl, supabaseKey);

async function runDiagnostics() {
  try {
    console.log('\n🔍 MIGRATION TEST: Querying logs table columns...');
    
    // Fetch a single log to inspect available columns
    const { data: logs, error: logsError } = await supabase
      .from('logs')
      .select('*')
      .limit(1);

    if (logsError) {
      console.error('❌ DATABASE ERROR: Failed to fetch from logs table!');
      console.error(logsError);
      return;
    }

    console.log('✅ Connection to logs table is successful!');

    if (logs && logs.length > 0) {
      const log = logs[0];
      const hasShift = 'scheduled_shift' in log;
      const hasAuto = 'is_auto_checked_out' in log;
      const hasPing = 'last_active_ping' in log;

      console.log('\n📊 COLUMN INTEGRITY REPORT:');
      console.log(hasShift ? '  ✅ scheduled_shift column EXISTS' : '  ❌ scheduled_shift column MISSING!');
      console.log(hasAuto ? '  ✅ is_auto_checked_out column EXISTS' : '  ❌ is_auto_checked_out column MISSING!');
      console.log(hasPing ? '  ✅ last_active_ping column EXISTS' : '  ❌ last_active_ping column MISSING!');

      if (!hasShift || !hasAuto || !hasPing) {
        console.log('\n⚠️ DIAGNOSIS: The SQL migration has NOT been run in the Supabase Dashboard SQL Editor yet.');
        console.log('👉 ACTION REQUIRED: Copy the contents of "scripts/extend-logs-schema.sql", paste it into the Supabase SQL Editor, and click "Run".');
      } else {
        console.log('\n🎉 DIAGNOSIS: Database schema is 100% correct! The issue might be related to browser sessions or Vercel configurations.');
      }
    } else {
      console.log('\n⚠️ INFO: The logs table is currently empty, so we cannot dynamically inspect columns via records.');
      console.log('Trying an explicit column description query...');
      
      // Attempt an insert test with new fields to verify if they are allowed
      const testLog = {
        UserEmail: 'diagnostic.test@movate.com',
        CheckInTime: new Date().toISOString(),
        scheduled_shift: { start: '09:00', end: '18:00' },
        is_auto_checked_out: false,
        last_active_ping: new Date().toISOString()
      };

      const { error: insertError } = await supabase
        .from('logs')
        .insert([testLog]);

      if (insertError) {
        if (insertError.message.includes('column') || insertError.code === 'P0002' || insertError.message.includes('not exist')) {
          console.log('\n❌ DIAGNOSIS: The new columns do NOT exist in Supabase!');
          console.log('👉 ACTION REQUIRED: Copy the contents of "scripts/extend-logs-schema.sql", paste it into the Supabase SQL Editor, and click "Run".');
        } else {
          console.error('❌ Insert Test failed with error:', insertError);
        }
      } else {
        console.log('\n✅ Insert Test succeeded! The new columns exist and are fully writeable.');
        // Clean up
        await supabase.from('logs').delete().eq('UserEmail', 'diagnostic.test@movate.com');
      }
    }
  } catch (err) {
    console.error('❌ CRITICAL ERROR during diagnostics:', err);
  }
}

runDiagnostics();
