import mongoose from 'mongoose';

// Highest first: sorting by priority uses the position in this list.
export const PRIORITIES = ['high', 'medium', 'low'];

const taskSchema = new mongoose.Schema(
  {
    // Set once from the signed-in user's session; it can never be reassigned.
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 2000 },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    dueAt: { type: Date, required: true },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

taskSchema.index({ owner: 1, completed: 1, dueAt: 1 });

export const Task = mongoose.model('Task', taskSchema);

/** The public shape of a task. Accepts documents and aggregation results. */
export const toTaskResponse = (task) => ({
  id: task._id,
  title: task.title,
  description: task.description,
  priority: task.priority,
  dueAt: task.dueAt,
  completed: task.completed,
  completedAt: task.completedAt,
  createdAt: task.createdAt,
  updatedAt: task.updatedAt,
});
