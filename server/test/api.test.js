import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { connectDatabase } from '../src/db.js';
import { DEMO_EMAIL, DEMO_PASSWORD, resetDemoAccount } from '../src/lib/demoAccount.js';
import { Task } from '../src/models/Task.js';
import { User } from '../src/models/User.js';

const HOUR = 60 * 60 * 1000;
const PASSWORD = 'correct-horse-1';
const fromNow = (ms) => new Date(Date.now() + ms).toISOString();

let mongo;
let app;

async function signUp(email, name = 'Test User') {
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send({ name, email, password: PASSWORD }).expect(201);
  return agent;
}

async function addTask(agent, task = {}) {
  const body = { title: 'Task', dueAt: fromNow(HOUR), ...task };
  const res = await agent.post('/api/tasks').send(body).expect(201);
  return res.body.task;
}

const titles = (res) => res.body.tasks.map((task) => task.title);

before(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDatabase(mongo.getUri('test'));
  app = createApp({ credentialAttempts: 1000 });
});

after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
});

describe('accounts', () => {
  it('registers, signs out and signs back in', async () => {
    const agent = await signUp('Ana@Example.com');
    const me = await agent.get('/api/auth/me').expect(200);
    assert.equal(me.body.user.email, 'ana@example.com');
    assert.equal(me.body.user.passwordHash, undefined);

    await agent.post('/api/auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);

    await agent.post('/api/auth/login').send({ email: 'ana@example.com', password: PASSWORD }).expect(200);
    await agent.get('/api/auth/me').expect(200);
  });

  it('revokes the session on the server when signing out', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ana', email: 'ana@example.com', password: PASSWORD });
    const cookie = res.headers['set-cookie'][0];
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);

    await request(app).get('/api/auth/me').set('Cookie', cookie).expect(200);
    await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(204);
    await request(app).get('/api/auth/me').set('Cookie', cookie).expect(401);
  });

  it('stores a password hash, never the password', async () => {
    await signUp('ana@example.com');
    const user = await User.findOne().select('+passwordHash');
    assert.match(user.passwordHash, /^\$2[aby]\$12\$/);
  });

  it('rejects duplicate emails, weak passwords and wrong credentials', async () => {
    await signUp('ana@example.com');
    const register = (body) => request(app).post('/api/auth/register').send({ name: 'B', ...body });
    await register({ email: 'ANA@example.com', password: PASSWORD }).expect(409);
    const weak = await register({ email: 'b@example.com', password: 'short' }).expect(400);
    assert.ok(weak.body.fields.password);

    const login = (body) => request(app).post('/api/auth/login').send(body);
    const wrong = await login({ email: 'ana@example.com', password: 'nope-nope' }).expect(401);
    const unknown = await login({ email: 'x@example.com', password: 'nope-nope' }).expect(401);
    assert.equal(wrong.body.message, unknown.body.message);
    await login({ email: { $gt: '' }, password: { $gt: '' } }).expect(400);
  });

  it('limits repeated failed sign-ins', async () => {
    const limited = createApp({ credentialAttempts: 2 });
    const attempt = () =>
      request(limited).post('/api/auth/login').send({ email: 'x@example.com', password: 'wrong-one' });
    await attempt().expect(401);
    await attempt().expect(401);
    await attempt().expect(429);
  });
});

describe('tasks', () => {
  it('creates, reads, edits, completes, reopens and deletes a task', async () => {
    const agent = await signUp('ana@example.com');
    const task = await addTask(agent, { title: ' Pay rent ', description: 'By transfer', priority: 'high' });
    assert.equal(task.title, 'Pay rent');
    assert.equal(task.completed, false);

    const url = `/api/tasks/${task.id}`;
    const edited = await agent.patch(url).send({ title: 'Pay the rent' }).expect(200);
    assert.equal(edited.body.task.title, 'Pay the rent');
    assert.equal(edited.body.task.priority, 'high');
    assert.equal(edited.body.task.description, 'By transfer');

    const done = await agent.patch(url).send({ completed: true }).expect(200);
    assert.ok(done.body.task.completedAt);
    const reopened = await agent.patch(url).send({ completed: false }).expect(200);
    assert.equal(reopened.body.task.completedAt, null);

    await agent.delete(url).expect(204);
    await agent.get(url).expect(404);
  });

  it('validates input', async () => {
    const agent = await signUp('ana@example.com');
    const bad = await agent.post('/api/tasks').send({ title: ' ', dueAt: 'soon', priority: 'urgent' }).expect(400);
    assert.deepEqual(Object.keys(bad.body.fields).sort(), ['dueAt', 'priority', 'title']);
    await agent.get('/api/tasks/not-an-id').expect(404);
    await agent.post('/api/tasks').set('Content-Type', 'application/json').send('{oops').expect(400);
  });

  it('summarises and filters by status, priority and search', async () => {
    const agent = await signUp('ana@example.com');
    await addTask(agent, { title: 'Late', dueAt: fromNow(-HOUR), priority: 'low' });
    await addTask(agent, { title: 'Soon', priority: 'high', description: 'costs 50% (more)' });
    await addTask(agent, { title: 'Far', dueAt: fromNow(30 * 24 * HOUR) });
    const done = await addTask(agent, { title: 'Done', dueAt: fromNow(-HOUR) });
    await agent.patch(`/api/tasks/${done.id}`).send({ completed: true });

    const summary = await agent.get('/api/tasks/summary').expect(200);
    assert.deepEqual(summary.body, { pending: 3, upcoming: 1, overdue: 1, completed: 1 });

    const list = async (query) => titles(await agent.get('/api/tasks').query(query).expect(200));
    assert.deepEqual(await list({}), ['Late', 'Soon', 'Far', 'Done']);
    assert.deepEqual(await list({ status: 'pending' }), ['Late', 'Soon', 'Far']);
    assert.deepEqual(await list({ status: 'overdue' }), ['Late']);
    assert.deepEqual(await list({ status: 'upcoming' }), ['Soon']);
    assert.deepEqual(await list({ status: 'completed' }), ['Done']);
    assert.deepEqual(await list({ priority: 'low' }), ['Late']);
    assert.deepEqual(await list({ sort: 'priority' }), ['Soon', 'Far', 'Late', 'Done']);
    assert.deepEqual(await list({ search: '50% (MORE)' }), ['Soon']);
    assert.deepEqual(await list({ search: '.*' }), []);
    assert.deepEqual(await list({ limit: 2, page: 2 }), ['Far', 'Done']);
  });
});

describe('privacy', () => {
  it('requires sign-in for every task and profile endpoint', async () => {
    const id = new mongoose.Types.ObjectId();
    const anon = request(app);
    await anon.get('/api/tasks').expect(401);
    await anon.get('/api/tasks/summary').expect(401);
    await anon.post('/api/tasks').send({}).expect(401);
    await anon.get(`/api/tasks/${id}`).expect(401);
    await anon.patch(`/api/tasks/${id}`).send({}).expect(401);
    await anon.delete(`/api/tasks/${id}`).expect(401);
    await anon.get('/api/profile').expect(401);
    await anon.put('/api/profile/password').send({}).expect(401);
  });

  it("never lets one user view, edit, complete or delete another user's task", async () => {
    const ana = await signUp('ana@example.com');
    const ben = await signUp('ben@example.com');
    const task = await addTask(ana, { title: 'Private to Ana' });
    const url = `/api/tasks/${task.id}`;

    await ben.get(url).expect(404);
    await ben.patch(url).send({ title: 'Hacked' }).expect(404);
    await ben.patch(url).send({ completed: true }).expect(404);
    await ben.delete(url).expect(404);

    assert.deepEqual(titles(await ben.get('/api/tasks')), []);
    assert.deepEqual(titles(await ben.get('/api/tasks').query({ search: 'Private' })), []);
    const summary = await ben.get('/api/tasks/summary');
    assert.deepEqual(summary.body, { pending: 0, upcoming: 0, overdue: 0, completed: 0 });

    const untouched = await ana.get(url).expect(200);
    assert.deepEqual(untouched.body.task, task);
  });

  it('ignores an owner sent by the client', async () => {
    const ana = await signUp('ana@example.com');
    await signUp('ben@example.com');
    const anaUser = await User.findOne({ email: 'ana@example.com' });
    const benUser = await User.findOne({ email: 'ben@example.com' });

    const task = await addTask(ana, { owner: benUser.id });
    await ana.patch(`/api/tasks/${task.id}`).send({ title: 'Still mine', owner: benUser.id }).expect(200);
    assert.equal((await Task.findById(task.id)).owner.toString(), anaUser.id);
    const list = await ana.get('/api/tasks').query({ owner: benUser.id });
    assert.deepEqual(titles(list), ['Still mine']);
  });
});

describe('profile', () => {
  it('updates the name, and needs the password to change the email', async () => {
    const agent = await signUp('ana@example.com');
    const renamed = await agent.patch('/api/profile').send({ name: 'Ana B', email: 'ana@example.com' }).expect(200);
    assert.equal(renamed.body.user.name, 'Ana B');

    const change = { name: 'Ana B', email: 'new@example.com' };
    await agent.patch('/api/profile').send(change).expect(400);
    await agent.patch('/api/profile').send({ ...change, currentPassword: PASSWORD }).expect(200);

    await signUp('ben@example.com');
    await agent
      .patch('/api/profile')
      .send({ name: 'Ana B', email: 'ben@example.com', currentPassword: PASSWORD })
      .expect(409);
  });

  it('changes the password and signs out other devices', async () => {
    const laptop = await signUp('ana@example.com');
    const phone = request.agent(app);
    await phone.post('/api/auth/login').send({ email: 'ana@example.com', password: PASSWORD }).expect(200);

    const change = (currentPassword) =>
      laptop.put('/api/profile/password').send({ currentPassword, newPassword: 'brand-new-pass-2' });
    await change('wrong-password').expect(400);
    await change(PASSWORD).expect(204);

    await laptop.get('/api/auth/me').expect(200);
    await phone.get('/api/auth/me').expect(401);
    const login = (password) => request(app).post('/api/auth/login').send({ email: 'ana@example.com', password });
    await login(PASSWORD).expect(401);
    await login('brand-new-pass-2').expect(200);
  });
});

describe('demo account', () => {
  before(() => {
    config.demoAccount = true;
  });
  after(() => {
    config.demoAccount = false;
  });

  it('can be used, is reset without duplicates and keeps its login', async () => {
    const ana = await signUp('ana@example.com');
    await addTask(ana, { title: 'Private to Ana' });
    await resetDemoAccount();

    const demo = request.agent(app);
    const credentials = { email: DEMO_EMAIL, password: DEMO_PASSWORD };
    await demo.post('/api/auth/login').send(credentials).expect(200);
    const original = titles(await demo.get('/api/tasks'));
    assert.equal(original.length, 8);
    assert.ok(!original.includes('Private to Ana'));

    await addTask(demo, { title: 'Left by a visitor' });
    await demo.patch('/api/profile').send({ name: 'X', email: DEMO_EMAIL }).expect(403);
    const passwords = { currentPassword: DEMO_PASSWORD, newPassword: 'taken-over-1' };
    await demo.put('/api/profile/password').send(passwords).expect(403);

    await resetDemoAccount();
    assert.deepEqual(titles(await demo.get('/api/tasks')), original);
    assert.deepEqual(titles(await ana.get('/api/tasks')), ['Private to Ana']);
  });
});
