// Runs the API against a temporary in-memory MongoDB, so the app can be tried
// without installing a database. All data is lost when the process stops.
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongo.getUri('dayline');
process.env.DEMO_ACCOUNT ??= 'true';
console.log('Using a temporary in-memory database. Data is lost when you stop the server.');

await import('../src/index.js');
