export class ApiError extends Error {
  constructor(status, message, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

let onSessionExpired = () => {};

/** Registers the handler that runs when a signed-in request gets a 401. */
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

async function request(method, path, body) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    if (response.status === 401 && !path.startsWith('/auth/')) onSessionExpired();
    throw new ApiError(
      response.status,
      data?.message ?? 'The server is unavailable. Please try again shortly.',
      data?.fields,
    );
  }
  return data;
}

function toQueryString(params) {
  const used = Object.entries(params).filter(([, value]) => value);
  return new URLSearchParams(used).toString();
}

export const api = {
  me: () => request('GET', '/auth/me'),
  register: (input) => request('POST', '/auth/register', input),
  login: (input) => request('POST', '/auth/login', input),
  logout: () => request('POST', '/auth/logout'),

  updateProfile: (input) => request('PATCH', '/profile', input),
  changePassword: (input) => request('PUT', '/profile/password', input),

  listTasks: (params) => request('GET', `/tasks?${toQueryString(params)}`),
  taskSummary: () => request('GET', '/tasks/summary'),
  createTask: (input) => request('POST', '/tasks', input),
  updateTask: (id, input) => request('PATCH', `/tasks/${id}`, input),
  deleteTask: (id) => request('DELETE', `/tasks/${id}`),
};
