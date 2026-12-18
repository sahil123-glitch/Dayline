import mongoose from 'mongoose';
import { createApp } from './app.js';
import { config } from './config.js';
import { connectDatabase } from './db.js';
import { resetDemoAccount } from './lib/demoAccount.js';

if (!config.mongoUri) {
  console.error('MONGODB_URI is not set. Copy server/.env.example to server/.env first.');
  process.exit(1);
}

try {
  await connectDatabase(config.mongoUri);
  if (config.demoAccount) await resetDemoAccount();
} catch (error) {
  console.error(`Could not prepare the database: ${error.message}`);
  process.exit(1);
}

const server = createApp().listen(config.port, (error) => {
  if (error) {
    console.error(`Could not start the API: ${error.message}`);
    process.exit(1);
  }
  console.log(`API ready at http://localhost:${config.port}`);
});

function shutdown() {
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
  server.closeIdleConnections();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
