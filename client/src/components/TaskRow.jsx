import { Check, Pencil, Trash2 } from 'lucide-react';
import { formatDue, formatLong, isOverdue } from '../lib/dates.js';
import { Priority } from './Priority.jsx';

export function TaskRow({ task, busy, onToggle, onView, onEdit, onDelete }) {
  const overdue = isOverdue(task);
  return (
    <li className={task.completed ? 'task is-complete' : 'task'}>
      <button
        type="button"
        className="task-check"
        role="checkbox"
        aria-checked={task.completed}
        aria-label={`${task.title}: completed`}
        title={task.completed ? 'Reopen task' : 'Mark as complete'}
        disabled={busy}
        onClick={() => onToggle(task)}
      >
        <Check size={15} strokeWidth={3} aria-hidden="true" />
      </button>

      <div className="task-body">
        <button type="button" className="task-title" onClick={() => onView(task)}>
          {task.title}
        </button>
        {task.description && <p className="task-description">{task.description}</p>}
        <p className="task-meta">
          <time
            dateTime={task.dueAt}
            title={formatLong(task.dueAt)}
            className={overdue ? 'is-overdue' : undefined}
          >
            {overdue && 'Overdue: '}
            {formatDue(task.dueAt)}
          </time>
          <Priority level={task.priority} />
        </p>
      </div>

      <div className="task-actions">
        <button type="button" className="icon-button" aria-label={`Edit ${task.title}`} title="Edit" onClick={() => onEdit(task)}>
          <Pencil size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button is-danger"
          aria-label={`Delete ${task.title}`}
          title="Delete"
          onClick={() => onDelete(task)}
        >
          <Trash2 size={17} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}
