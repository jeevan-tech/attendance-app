const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const supabaseUrl = process.env.SUPABASE_URL || "paste_project_url_here";
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "paste_service_role_key_here";

if (!supabaseUrl || supabaseUrl.includes("paste_project_url_here")) {
  console.error("❌ SUPABASE_URL environment variable is structurally missing.");
  console.log("To run: SUPABASE_URL='...' SUPABASE_SERVICE_ROLE_KEY='...' node scripts/migrate-to-supabase.js");
  process.exit(1);
}

// Establish the native Cloud Connection
const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  console.log("🚀 Starting Supabase Architecture Migration...");
  
  // Read the local JSON database explicitly from the directory
  const dbPath = path.resolve(process.cwd(), 'db.json');
  if (!fs.existsSync(dbPath)) {
     console.error("❌ db.json file not mathematically found in this working directory!");
     return;
  }
  
  const dbJsonText = fs.readFileSync(dbPath, 'utf8');
  const localData = JSON.parse(dbJsonText);
  
  console.log(`📡 Detected ${localData.users?.length || 0} employees and ${localData.logs?.length || 0} attendance records.`);

  // 1. DUMP USERS ARRAY
  if (localData.users && localData.users.length > 0) {
      // Map the array slightly bypassing the MongoDB _id if present so Postgres can natively auto-assign its UUID.
      const cleanedUsers = localData.users.map(u => {
         const { _id, id, BoundDeviceId, ...cleanUser } = u; // Drop old IDs and deprecated Device bindings explicitly
         return cleanUser;
      });
      // Deduplicate mechanically based on UserEmail ignoring identical profiles
      const uniqueUsersMap = new Map();
      cleanedUsers.forEach(u => {
          if (u.UserEmail) {
             uniqueUsersMap.set(u.UserEmail.toLowerCase(), u);
          }
      });
      const uniqueCleanedUsers = Array.from(uniqueUsersMap.values());
      
      // Blast array dynamically
      const { error } = await supabase.from('users').insert(uniqueCleanedUsers);
      if (error) {
         console.error("❌ Failed to migrate Users:", error);
      } else {
         console.log("✅ Successfully mapped legacy Users into Postgres Table!");
      }
  }
  
  // 2. DUMP LOGS ARRAY
  if (localData.logs && localData.logs.length > 0) {
      const cleanedLogs = localData.logs.map(log => {
         const { _id, id, ...cleanLog } = log;
         // Ensure CheckOutTime is explicitly NULL if falsy
         if (!cleanLog.CheckOutTime) cleanLog.CheckOutTime = null; 
         // Force fill missing emails preventing constraint violations from corrupt old databases
         if (!cleanLog.UserEmail) cleanLog.UserEmail = "system_missing_email@movate.com";
         return cleanLog;
      });
      
      const { error } = await supabase.from('logs').insert(cleanedLogs);
      if (error) {
         console.error("❌ Failed to migrate Logs:", error);
      } else {
         console.log("✅ Successfully mapped legacy Logs into Postgres Table!");
      }
  }
  
  console.log("🎉 ENTERPRISE SUPABASE MIGRATION COMPLETE! Your JSON platform is now a PostgreSQL Cloud Engine!");
}

run();
