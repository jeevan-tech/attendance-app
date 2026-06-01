const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Manually parse env file
const envPath = path.resolve(__dirname, '../.env.local');
let supabaseUrl = '';
let supabaseKey = '';

if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  content.split('\n').forEach(line => {
    const matchUrl = line.match(/^\s*SUPABASE_URL\s*=\s*(.+)$/);
    if (matchUrl) supabaseUrl = matchUrl[1].replace(/['"]/g, '').trim();
    const matchKey = line.match(/^\s*SUPABASE_SERVICE_ROLE_KEY\s*=\s*(.+)$/);
    if (matchKey) supabaseKey = matchKey[1].replace(/['"]/g, '').trim();
    if (!supabaseKey) {
      const matchAnon = line.match(/^\s*SUPABASE_ANON_KEY\s*=\s*(.+)$/);
      if (matchAnon) supabaseKey = matchAnon[1].replace(/['"]/g, '').trim();
    }
  });
}

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing environment variables.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  const { data: logs, error } = await supabase
    .from('logs')
    .select('id, EmployeeName, UserEmail, CheckInTime, CheckOutTime')
    .order('CheckInTime', { ascending: false });

  if (error) {
    console.error("Error:", error);
  } else {
    console.log(`Total logs in DB: ${logs.length}`);
    console.log("Most recent 15 logs:");
    logs.slice(0, 15).forEach(l => {
      console.log(`- ${l.EmployeeName} (${l.UserEmail}) | CheckIn: ${l.CheckInTime} | ID: ${l.id}`);
    });
  }
}

run();
