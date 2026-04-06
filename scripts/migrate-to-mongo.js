const { MongoClient } = require('mongodb');
const fs = require('fs');
const path = require('path');

const uri = process.env.MONGODB_URI || "paste_connection_string_here_if_testing_locally";

if (!uri || uri.includes("paste_connection_string_here")) {
  console.error("❌ MONGODB_URI environment variable is missing.");
  console.log("To run this: MONGODB_URI='your-cluster-string' node scripts/migrate-to-mongo.js");
  process.exit(1);
}

const client = new MongoClient(uri);

async function run() {
  try {
    await client.connect();
    console.log("✅ Connected securely to MongoDB Atlas!");
    
    const db = client.db('attendance');
    
    // Read the local JSON database
    const dbPath = path.resolve(process.cwd(), 'db.json');
    if (!fs.existsSync(dbPath)) {
       console.error("❌ db.json file not found! Are you running this from the root directory?");
       return;
    }
    
    const dbJsonText = fs.readFileSync(dbPath, 'utf8');
    const localData = JSON.parse(dbJsonText);
    
    console.log(`Found ${localData.users?.length || 0} users and ${localData.logs?.length || 0} attendance logs.`);

    // Drop old collections mathematically to prevent duplicate Primary Key issues during migration testing
    await db.collection('users').deleteMany({});
    await db.collection('logs').deleteMany({});
    console.log("🧹 Cleaned cloud collections.");

    // Blast the Local JSON array into the Cloud Database
    if (localData.users && localData.users.length > 0) {
        await db.collection('users').insertMany(localData.users);
        console.log("✅ Successfully migrated Users!");
    }
    
    if (localData.logs && localData.logs.length > 0) {
        // Mongo adds its own _id by default, but we'll let it cleanly map out
        await db.collection('logs').insertMany(localData.logs);
        console.log("✅ Successfully migrated Logs!");
    }
    
    console.log("🎉 MIGRATION COMPLETE! Your application is now officially Serverless Cloud Native!");
  } finally {
    // Ensures that the client will close when you finish/error
    await client.close();
  }
}

run().catch(console.dir);
