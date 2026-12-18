import mongoose from 'mongoose';
import { Session } from './models/Session.js';
import { Task } from './models/Task.js';
import { User } from './models/User.js';

export async function connectDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  // Build indexes before serving traffic: the unique email index must exist
  // before the first registration.
  await Promise.all([User.init(), Session.init(), Task.init()]);
}
