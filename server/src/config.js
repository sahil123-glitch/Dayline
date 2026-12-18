import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

export const config = {
  mongoUri: process.env.MONGODB_URI,
  port: Number(process.env.PORT) || 5001,
  isProduction: process.env.NODE_ENV === 'production',
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  demoAccount: process.env.DEMO_ACCOUNT === 'true',
  sessionDays: 7,
};
