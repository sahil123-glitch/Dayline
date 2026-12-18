import { Router } from 'express';
import mongoose from 'mongoose';
import { HttpError } from '../lib/httpError.js';
import { PRIORITIES, Task, toTaskResponse } from '../models/Task.js';
import { createTaskSchema, taskQuerySchema, updateTaskSchema } from '../validation.js';

/*
 * PRIVACY RULE: every query in this file is scoped to `owner: req.user._id`,
 * which comes from the session and never from the request. A task that belongs
 * to someone else gets the same 404 as one that doesn't exist, so the API
 * doesn't reveal which task ids are real.
 */

const UPCOMING_DAYS = 7;

const SORTS = {
  due: { completed: 1, dueAt: 1, _id: 1 },
  priority: { completed: 1, priorityRank: 1, dueAt: 1, _id: 1 },
  newest: { createdAt: -1, _id: -1 },
};

function dueWindow() {
  const now = new Date();
  return { now, soon: new Date(now.getTime() + UPCOMING_DAYS * 24 * 60 * 60 * 1000) };
}

function statusFilter(status) {
  const { now, soon } = dueWindow();
  return {
    all: {},
    pending: { completed: false },
    completed: { completed: true },
    overdue: { completed: false, dueAt: { $lt: now } },
    upcoming: { completed: false, dueAt: { $gte: now, $lte: soon } },
  }[status];
}

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const notFound = () => new HttpError(404, 'Task not found.');

export function taskRoutes() {
  const router = Router();

  router.param('id', (req, res, next, id) => {
    next(mongoose.isObjectIdOrHexString(id) ? undefined : notFound());
  });

  router.get('/', async (req, res) => {
    const { status, priority, search, sort, page, limit } = taskQuerySchema.parse(req.query);

    const filter = { owner: req.user._id, ...statusFilter(status) };
    if (priority) filter.priority = priority;
    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ title: pattern }, { description: pattern }];
    }

    const [tasks, total] = await Promise.all([
      Task.aggregate([
        { $match: filter },
        { $addFields: { priorityRank: { $indexOfArray: [PRIORITIES, '$priority'] } } },
        { $sort: SORTS[sort] },
        { $skip: (page - 1) * limit },
        { $limit: limit },
      ]),
      Task.countDocuments(filter),
    ]);

    res.json({ tasks: tasks.map(toTaskResponse), total, page, pages: Math.ceil(total / limit) });
  });

  router.get('/summary', async (req, res) => {
    const owner = req.user._id;
    const count = (status) => Task.countDocuments({ owner, ...statusFilter(status) });
    const [pending, upcoming, overdue, completed] = await Promise.all(
      ['pending', 'upcoming', 'overdue', 'completed'].map(count),
    );
    res.json({ pending, upcoming, overdue, completed });
  });

  router.post('/', async (req, res) => {
    const input = createTaskSchema.parse(req.body);
    const task = await Task.create({ ...input, owner: req.user._id });
    res.status(201).json({ task: toTaskResponse(task) });
  });

  router.get('/:id', async (req, res) => {
    const task = await Task.findOne({ _id: req.params.id, owner: req.user._id });
    if (!task) throw notFound();
    res.json({ task: toTaskResponse(task) });
  });

  router.patch('/:id', async (req, res) => {
    const changes = updateTaskSchema.parse(req.body);
    if (changes.completed !== undefined) {
      changes.completedAt = changes.completed ? new Date() : null;
    }
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      { $set: changes },
      { returnDocument: 'after', runValidators: true },
    );
    if (!task) throw notFound();
    res.json({ task: toTaskResponse(task) });
  });

  router.delete('/:id', async (req, res) => {
    const { deletedCount } = await Task.deleteOne({ _id: req.params.id, owner: req.user._id });
    if (!deletedCount) throw notFound();
    res.status(204).end();
  });

  return router;
}
