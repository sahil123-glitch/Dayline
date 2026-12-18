import { useState } from 'react';
import { ApiError } from '../api.js';
import { defaultDue, formatLong, toInputValue } from '../lib/dates.js';
import { useForm } from '../lib/useForm.js';
import { Field, FormError } from './Field.jsx';
import { Modal } from './Modal.jsx';
import { Priority } from './Priority.jsx';

export function TaskFormDialog({ task, onSave, onClose }) {
  const form = useForm(
    {
      title: task?.title ?? '',
      description: task?.description ?? '',
      priority: task?.priority ?? 'medium',
      dueAt: toInputValue(task?.dueAt ?? defaultDue()),
    },
    async (values) => {
      const due = new Date(values.dueAt);
      if (!values.dueAt || Number.isNaN(due.getTime())) {
        throw new ApiError(400, '', { dueAt: 'Choose a due date and time.' });
      }
      await onSave({ ...values, dueAt: due.toISOString() });
    },
  );

  return (
    <Modal title={task ? 'Edit task' : 'New task'} onClose={onClose}>
      <form onSubmit={form.handleSubmit} noValidate>
        <div className="modal-body">
          <FormError>{form.formError}</FormError>
          <Field label="Title" maxLength={120} autoComplete="off" data-autofocus {...form.field('title')} />
          <Field label="Description (optional)" as="textarea" rows={4} maxLength={2000} {...form.field('description')} />
          <div className="field-pair">
            <Field label="Due" type="datetime-local" max="9999-12-31T23:59" {...form.field('dueAt')} />
            <Field label="Priority" as="select" {...form.field('priority')}>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Field>
          </div>
        </div>
        <footer className="modal-footer">
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button is-primary" disabled={form.pending}>
            {form.pending ? 'Saving…' : task ? 'Save changes' : 'Create task'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}

export function TaskDetailsDialog({ task, busy, onToggle, onEdit, onDelete, onClose }) {
  return (
    <Modal title={task.title} onClose={onClose}>
      <div className="modal-body">
        <p className={task.description ? 'details-description' : 'details-description is-empty'}>
          {task.description || 'No description.'}
        </p>
        <dl className="details">
          <dt>Due</dt>
          <dd>{formatLong(task.dueAt)}</dd>
          <dt>Priority</dt>
          <dd>
            <Priority level={task.priority} />
          </dd>
          <dt>Status</dt>
          <dd>{task.completed ? `Completed ${formatLong(task.completedAt)}` : 'Pending'}</dd>
          <dt>Created</dt>
          <dd>{formatLong(task.createdAt)}</dd>
        </dl>
      </div>
      <footer className="modal-footer">
        <button type="button" className="button is-danger push-start" onClick={() => onDelete(task)}>
          Delete
        </button>
        <button type="button" className="button" onClick={() => onEdit(task)}>
          Edit
        </button>
        <button type="button" className="button is-primary" disabled={busy} data-autofocus onClick={() => onToggle(task)}>
          {task.completed ? 'Reopen' : 'Mark complete'}
        </button>
      </footer>
    </Modal>
  );
}

export function DeleteTaskDialog({ task, onDelete, onClose }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function handleDelete() {
    setPending(true);
    setError('');
    try {
      await onDelete(task);
    } catch (failure) {
      setError(failure.message);
      setPending(false);
    }
  }

  return (
    <Modal title="Delete this task?" onClose={onClose}>
      <div className="modal-body">
        <FormError>{error}</FormError>
        <p>
          <strong className="wrap">{task.title}</strong> will be permanently deleted.
        </p>
      </div>
      <footer className="modal-footer">
        <button type="button" className="button" data-autofocus onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="button is-danger-solid" disabled={pending} onClick={handleDelete}>
          {pending ? 'Deleting…' : 'Delete task'}
        </button>
      </footer>
    </Modal>
  );
}
