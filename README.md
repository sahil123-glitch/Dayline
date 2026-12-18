# Dayline

A personal task manager for multiple users. Each person signs in to their own account and can only ever reach their own tasks. That rule is enforced by the API, not just by the interface.

**Live app:** <https://dayline-4ncm.onrender.com>

It runs on a free plan that sleeps when idle, so the first visit can take about a minute.

![Task overview](docs/screenshots/tasks.png)

## Demo account

| Email | Password |
| --- | --- |
| `demo@example.com` | `demo-pass-123` |

It comes with sample tasks. The login is shared, so don't put anything personal in it: its tasks are reset whenever the server starts, and its profile and password can't be changed. Create your own account to try those features.

## Features

| Area | What it does |
| --- | --- |
| **Accounts** | Register, log in and log out. Sessions last 7 days. |
| **Tasks** | Create, view, edit, delete, complete and reopen. Completing a task can be undone. |
| **Task details** | Title, description, priority (low, medium, high) and due date and time. |
| **Overview** | Live counts of pending, upcoming, overdue and completed tasks. Select a count to filter the list. |
| **Search and filters** | Search titles and descriptions, filter by status and priority, sort by due date, priority or newest. |
| **Profile** | View and update your name and email, and change your password. |

The interface works on phones, can be used from the keyboard and follows the system's light or dark theme.

**What the statuses mean**

- **Pending**: every task that isn't completed, including overdue ones.
- **Upcoming**: not completed and due within the next 7 days.
- **Overdue**: not completed and past its due time.
- **Completed**: marked as done.

## Technologies

- **Frontend:** React.js 19, React Router, TanStack Query, Vite
- **Backend:** Node.js, Express.js 5, Zod for validation, bcrypt for password hashing
- **Database:** MongoDB with Mongoose
- **Tests:** Node's built-in test runner, Supertest and an in-memory MongoDB

## Getting started

You need [Node.js](https://nodejs.org) 22.22 or newer and npm.

### 1. Install

```bash
git clone https://github.com/sahil123-glitch/dayline.git
cd dayline
npm install
```

This one command installs both the frontend and the backend.

### Quick look, no database needed

```bash
npm run dev:memory
```

Open <http://localhost:5173> and log in with the demo account, or create your own. This uses a temporary in-memory MongoDB, which is downloaded on first use. **All data is lost when you stop it.**

### 2. Configure

For a normal setup that keeps its data, create the environment file:

```bash
cp server/.env.example server/.env
```

Then provide a MongoDB database in one of these ways:

- **Docker:** run `docker compose up -d`. The default settings already match it.
- **Local MongoDB:** start your MongoDB server. The default settings use port 27017.
- **MongoDB Atlas:** set `MONGODB_URI` in `server/.env` to your Atlas connection string, and allow your IP address in Atlas.

### 3. Run

```bash
npm run dev
```

| Part | Address |
| --- | --- |
| Frontend | <http://localhost:5173> |
| Backend | <http://localhost:5001/api/health> |

To run them in separate terminals, use `npm run dev -w server` and `npm run dev -w client`.

### Production build

```bash
npm run build
npm start
```

Express then serves both the API and the built React app at <http://localhost:5001>. When deploying, set `NODE_ENV=production` and use HTTPS, because session cookies are then sent only over HTTPS.

### Deploying to Render

[`render.yaml`](render.yaml) describes the hosted setup. In Render, choose **New > Blueprint**, select this repository and enter a MongoDB Atlas connection string for `MONGODB_URI`.

## Environment variables

These are set in `server/.env`. That file is ignored by Git, so real credentials stay out of the repository.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `MONGODB_URI` | Yes | None | MongoDB connection string |
| `PORT` | No | `5001` | API port. If you change it, start the frontend with `API_URL=http://localhost:<port>`. |
| `NODE_ENV` | No | `development` | Set to `production` when deployed over HTTPS |
| `TRUST_PROXY` | No | `0` | Number of reverse proxies in front of the app, so rate limiting sees the real client IP address |
| `DEMO_ACCOUNT` | No | Off | `true` creates the demo account and resets it on every start. It is on in `.env.example` and in `npm run dev:memory`. |

There is no session or JWT secret to configure, because session tokens are random values checked against the database.

## Project structure

```
├── client/                 React frontend
│   └── src/
│       ├── api.js          All calls to the backend
│       ├── auth.jsx        Signed-in user state
│       ├── components/     Header, dialogs, task row, form fields
│       ├── lib/            Date and form helpers
│       └── pages/          Log in / register, tasks, profile
├── server/                 Express backend
│   ├── src/
│   │   ├── app.js          Middleware and route setup
│   │   ├── lib/            Sessions, password hashing, demo account
│   │   ├── middleware/     Authentication, rate limiting, errors
│   │   ├── models/         User, Session, Task
│   │   ├── routes/         auth, profile, tasks
│   │   └── validation.js   Rules for every request
│   └── test/               API tests
├── docker-compose.yml      Local MongoDB
└── render.yaml             Hosting setup
```

## How accounts and private tasks work

### Accounts

- Passwords are hashed with bcrypt and never returned by the API.
- Logging in creates a random session token. The browser keeps it in an `HttpOnly`, `SameSite=Lax` cookie that JavaScript can't read. The database stores only a hash of it.
- Logging out deletes the session on the server, so an old cookie stops working.
- Changing the password logs out every other device. Changing the email needs the current password.
- Repeated failed attempts are rate limited.

### Private tasks

1. **Every task has an owner.** The API sets it from the session when the task is created. An owner sent by the client is ignored, and the field can't be changed later.
2. **Every task endpoint requires a login.** Without a valid session the API answers `401`.
3. **Every task query includes the owner.** For example, deleting a task runs:

   ```js
   Task.deleteOne({ _id: req.params.id, owner: req.user._id });
   ```

4. **Someone else's task looks like it doesn't exist.** The API answers `404`, so it doesn't reveal which task ids are real.

There are no admin accounts, no task sharing and no way to assign a task to someone else. The privacy tests in [`server/test/api.test.js`](server/test/api.test.js) sign in as a second user and try to view, edit, complete and delete the first user's task.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create an account and log in |
| `POST` | `/api/auth/login` | Log in |
| `POST` | `/api/auth/logout` | Log out |
| `GET` | `/api/auth/me` | Current user |
| `GET` `PATCH` | `/api/profile` | View or update name and email |
| `PUT` | `/api/profile/password` | Change password |
| `GET` | `/api/tasks` | List tasks. Query: `status`, `priority`, `search`, `sort`, `page`, `limit` |
| `GET` | `/api/tasks/summary` | Counts for the overview |
| `POST` | `/api/tasks` | Create a task |
| `GET` `PATCH` `DELETE` | `/api/tasks/:id` | View, edit, complete, reopen or delete a task |

## Tests

```bash
npm test
```

This covers accounts, task operations, filters, user privacy, profile changes and the date logic in the frontend. The first run downloads the in-memory MongoDB.

## Screenshots

| Log in | New task |
| --- | --- |
| ![Log in page](docs/screenshots/login.png) | ![New task dialog](docs/screenshots/new-task.png) |

| Task details | Profile |
| --- | --- |
| ![Task details dialog](docs/screenshots/task-details.png) | ![Profile page](docs/screenshots/profile.png) |

| Dark theme | Phone |
| --- | --- |
| ![Task overview in the dark theme](docs/screenshots/dark.png) | <img src="docs/screenshots/mobile.png" alt="Task overview on a phone" width="260"> |
