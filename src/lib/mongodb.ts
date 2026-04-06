import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI as string;
// Default to empty array if no URI is provided yet, this allows the NEXT BUILD to successfully compile locally without crashing.
const options = {};

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

if (!uri) {
  // We throw this error softly or just warn during dev so it doesn't break their hot-reload
  console.warn('⚠️ WARNING: Invalid/Missing environment variable MONGODB_URI. Database capabilities are offline.');
}

if (process.env.NODE_ENV === 'development') {
  // In development mode, use a global variable so that the value
  // is preserved across module reloads caused by HMR (Hot Module Replacement).
  let globalWithMongo = global as typeof globalThis & {
    _mongoClientPromise?: Promise<MongoClient>;
  };

  if (!globalWithMongo._mongoClientPromise && uri) {
    client = new MongoClient(uri, options);
    globalWithMongo._mongoClientPromise = client.connect();
  }
  
  // Safe Fallback for Dev without URI
  clientPromise = globalWithMongo._mongoClientPromise || Promise.reject('No MONGODB_URI set');
} else {
  // In production mode, it's best to not use a global variable.
  if (uri) {
     client = new MongoClient(uri, options);
     clientPromise = client.connect();
  } else {
     clientPromise = Promise.reject('No MONGODB_URI set');
  }
}

// Export a module-scoped MongoClient promise. By doing this in a
// separate module, the client can be shared across functions.
export default clientPromise;
