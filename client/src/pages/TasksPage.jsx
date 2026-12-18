import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { DeleteTaskDialog, TaskDetailsDialog, TaskFormDialog } from '../components/TaskDialogs.jsx';
import { TaskRow } from '../components/TaskRow.jsx';
import { useToast } from '../components/Toasts.jsx';
import { formatToday, groupByDay } from '../lib/dates.js';

const VIEWS = [
  { status: 'pending', label: 'Pending', hint: 'Not done yet' },
  { status: 'upcoming', label: 'Upcoming', hint: 'Due in 7 days' },
  { status: 'overdue', label: 'Overdue', hint: 'Past the due time' },
  { status: 'completed', label: 'Completed', hint: 'Done' },
];

const EMPTY_MESSAGES = {
  pending: 'Nothing pending. Everything on your list is done.',
  upcoming: 'Nothing is due in the next 7 days.',
  overdue: 'Nothing is overdue.',
  completed: 'Tasks you complete will appear here.',
};

// Tasks become overdue as time passes, so refresh once a minute.
const REFRESH_MS = 60_000;

function useDebounced(value, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function TasksPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(null); // { type: 'form' | 'details' | 'delete', task? }

  const status = VIEWS.some((view) => view.status === params.get('status')) ? params.get('status') : '';
  const priority = ['high', 'medium', 'low'].includes(params.get('priority')) ? params.get('priority') : '';
  const sort = ['priority', 'newest'].includes(params.get('sort')) ? params.get('sort') : 'due';
  const searchTerm = useDebounced(search.trim());
  const filters = { status, priority, sort, search: searchTerm };
  const isFiltered = Boolean(status || priority || searchTerm);

  const summary = useQuery({
    queryKey: ['tasks', 'summary'],
    queryFn: api.taskSummary,
    refetchInterval: REFRESH_MS,
  });

  const list = useInfiniteQuery({
    queryKey: ['tasks', 'list', filters],
    queryFn: ({ pageParam }) => api.listTasks({ ...filters, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: ({ page, pages }) => (page < pages ? page + 1 : undefined),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['tasks'] });

  const toggle = useMutation({
    mutationFn: ({ id, completed }) => api.updateTask(id, { completed }),
    onSuccess: ({ task }) => {
      toast(task.completed ? 'Task completed.' : 'Task reopened.', {
        label: 'Undo',
        onClick: () => toggle.mutate({ id: task.id, completed: !task.completed }),
      });
    },
    onError: (error) => toast(error.message),
    onSettled: refresh,
  });

  function setFilter(name, value) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  }

  function clearFilters() {
    setSearch('');
    setParams({}, { replace: true });
  }

  const closeDialog = () => setDialog(null);

  async function saveTask(input) {
    const { task } = dialog;
    if (task) await api.updateTask(task.id, input);
    else await api.createTask(input);
    closeDialog();
    toast(task ? 'Changes saved.' : 'Task created.');
    refresh();
  }

  async function deleteTask(task) {
    await api.deleteTask(task.id);
    closeDialog();
    toast('Task deleted.');
    refresh();
  }

  function toggleTask(task) {
    closeDialog();
    toggle.mutate({ id: task.id, completed: !task.completed });
  }

  const pages = list.data?.pages ?? [];
  const tasks = pages.flatMap((page) => page.tasks);
  const total = pages.at(-1)?.total ?? 0;
  const groups = sort === 'due' ? groupByDay(tasks) : [{ label: '', tasks }];
  const busyId = toggle.isPending ? toggle.variables.id : null;

  return (
    <>
      <title>Tasks · Dayline</title>
      <div className="page-heading">
        <div>
          <h1 className="wrap">Hello, {user.name}</h1>
          <p>{formatToday()}</p>
        </div>
        <button type="button" className="button is-primary" onClick={() => setDialog({ type: 'form' })}>
          <Plus size={18} aria-hidden="true" />
          New task
        </button>
      </div>

      <div className="overview" role="group" aria-label="Filter by status">
        {VIEWS.map((view) => (
          <button
            key={view.status}
            type="button"
            className={`stat is-${view.status}`}
            aria-pressed={status === view.status}
            onClick={() => setFilter('status', status === view.status ? '' : view.status)}
          >
            <span className="stat-label">{view.label}</span>
            <span className="stat-count">{summary.data?.[view.status] ?? '–'}</span>
            <span className="stat-hint">{view.hint}</span>
          </button>
        ))}
      </div>

      <div className="toolbar" role="search">
        <div className="search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            className="control"
            aria-label="Search tasks"
            placeholder="Search title or description"
            maxLength={100}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <select
          className="control"
          aria-label="Priority"
          value={priority}
          onChange={(event) => setFilter('priority', event.target.value)}
        >
          <option value="">Any priority</option>
          <option value="high">High priority</option>
          <option value="medium">Medium priority</option>
          <option value="low">Low priority</option>
        </select>
        <select
          className="control"
          aria-label="Sort by"
          value={sort}
          onChange={(event) => setFilter('sort', event.target.value === 'due' ? '' : event.target.value)}
        >
          <option value="due">Sort: due date</option>
          <option value="priority">Sort: priority</option>
          <option value="newest">Sort: newest</option>
        </select>
      </div>

      {list.isPending ? (
        <div className="skeleton" role="status">
          <span className="sr-only">Loading tasks…</span>
          <i />
          <i />
          <i />
        </div>
      ) : list.isError && !list.data ? (
        <div className="empty" role="alert">
          <h2>Your tasks couldn't be loaded</h2>
          <p>{list.error.message}</p>
          <button type="button" className="button" onClick={() => list.refetch()}>
            Try again
          </button>
        </div>
      ) : tasks.length === 0 ? (
        <div className="empty">
          <h2>{isFiltered ? 'No tasks here' : 'Your list is empty'}</h2>
          <p>
            {!isFiltered
              ? "Add the first thing you need to get done, and when it's due."
              : status && !priority && !searchTerm
                ? EMPTY_MESSAGES[status]
                : 'No tasks match your search and filters.'}
          </p>
          {isFiltered ? (
            <button type="button" className="button" onClick={clearFilters}>
              Show all tasks
            </button>
          ) : (
            <button type="button" className="button is-primary" onClick={() => setDialog({ type: 'form' })}>
              Add a task
            </button>
          )}
        </div>
      ) : (
        <div className={list.isPlaceholderData ? 'groups is-stale' : 'groups'}>
          {isFiltered && (
            <p className="result-count" role="status">
              {total} {total === 1 ? 'task' : 'tasks'}
              <button type="button" className="link-button" onClick={clearFilters}>
                Clear filters
              </button>
            </p>
          )}
          {groups.map((group) => (
            <section key={group.label} className={group.label ? 'group' : 'group is-flat'}>
              {group.label && (
                <h2 className={group.label === 'Overdue' ? 'group-label is-overdue' : 'group-label'}>{group.label}</h2>
              )}
              <ul className="task-list">
                {group.tasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    busy={busyId === task.id}
                    onToggle={toggleTask}
                    onView={() => setDialog({ type: 'details', task })}
                    onEdit={() => setDialog({ type: 'form', task })}
                    onDelete={() => setDialog({ type: 'delete', task })}
                  />
                ))}
              </ul>
            </section>
          ))}
          {list.hasNextPage && (
            <button
              type="button"
              className="button load-more"
              disabled={list.isFetchingNextPage}
              onClick={() => list.fetchNextPage()}
            >
              {list.isFetchingNextPage ? 'Loading…' : `Show more (${total - tasks.length} left)`}
            </button>
          )}
        </div>
      )}

      {dialog?.type === 'form' && <TaskFormDialog task={dialog.task} onSave={saveTask} onClose={closeDialog} />}
      {dialog?.type === 'details' && (
        <TaskDetailsDialog
          task={dialog.task}
          busy={busyId === dialog.task.id}
          onToggle={toggleTask}
          onEdit={(task) => setDialog({ type: 'form', task })}
          onDelete={(task) => setDialog({ type: 'delete', task })}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'delete' && <DeleteTaskDialog task={dialog.task} onDelete={deleteTask} onClose={closeDialog} />}
    </>
  );
}
