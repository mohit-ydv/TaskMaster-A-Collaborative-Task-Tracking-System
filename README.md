# TaskMaster API

A production-ready Node.js/Express backend for a **TaskMaster: A Collaborative Task Tracking System** application, backed by PostgreSQL via Sequelize ORM, with JWT authentication and Socket.IO real-time notifications.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 18+ |
| Framework | Express.js |
| Database | PostgreSQL + Sequelize ORM |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| Real-time | Socket.IO |
| Validation | express-validator |
| File uploads | Multer |
| Security | Helmet, CORS, express-rate-limit |
| Logging | Morgan |

---

## Project Structure

```
taskflow-api/
├── server.js                  # Entry point — HTTP + Socket.IO boot
├── src/
│   ├── app.js                 # Express app, middleware, routes
│   ├── config/
│   │   └── database.js        # Sequelize connection
│   ├── models/
│   │   ├── index.js           # All associations
│   │   ├── User.js
│   │   ├── Team.js
│   │   ├── TeamMember.js
│   │   ├── Task.js
│   │   ├── Comment.js
│   │   ├── Attachment.js
│   │   └── Notification.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── taskController.js
│   │   ├── teamController.js
│   │   ├── commentController.js
│   │   ├── attachmentController.js
│   │   └── notificationController.js
│   ├── middleware/
│   │   ├── auth.js            # JWT authentication guard
│   │   ├── errorHandler.js    # Global error handler + 404
│   │   ├── upload.js          # Multer config
│   │   └── validate.js        # express-validator runner
│   ├── routes/
│   │   ├── index.js           # Master router
│   │   ├── authRoutes.js
│   │   ├── taskRoutes.js
│   │   ├── teamRoutes.js
│   │   └── notificationRoutes.js
│   ├── utils/
│   │   ├── helpers.js         # JWT generator, createError, pagination
│   │   └── notificationService.js  # DB + Socket.IO notification dispatch
│   └── validators/
│       ├── authValidators.js
│       ├── taskValidators.js
│       ├── teamValidators.js
│       └── commentValidators.js
├── uploads/                   # File uploads (gitignored)
├── .env.example
└── package.json
```

---

## Quick Start

### 1. Prerequisites
- Node.js 18+
- PostgreSQL 14+ running locally

### 2. Install

```bash
git clone <repo>
cd taskflow-api
npm install
```

### 3. Configure Environment

```bash
cp .env.example .env
# Edit .env — set DB_NAME, DB_USER, DB_PASSWORD, JWT_SECRET
```

### 4. Create Database

```sql
CREATE DATABASE taskflow_db;
```

### 5. Run (development)

```bash
npm run dev
# Tables are auto-created by Sequelize on startup
```

---

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `PORT` | Server port | `3000` |
| `DB_HOST` | Postgres host | `localhost` |
| `DB_PORT` | Postgres port | `5432` |
| `DB_NAME` | Database name | `taskflow_db` |
| `DB_USER` | DB username | `postgres` |
| `DB_PASSWORD` | DB password | — |
| `JWT_SECRET` | JWT signing secret | — |
| `JWT_EXPIRES_IN` | JWT lifetime | `7d` |
| `MAX_FILE_SIZE` | Upload limit (bytes) | `10485760` (10 MB) |
| `UPLOAD_DIR` | Local upload folder | `uploads` |

---

## Database Schema

```
users           — id, name, email, password (hashed), avatar, role, is_active
teams           — id, name, description, owner_id → users
team_members    — id, team_id → teams, user_id → users, role (owner/admin/member)
tasks           — id, title, description, status, priority, due_date,
                   creator_id → users, assignee_id → users, team_id → teams, tags[]
comments        — id, content, task_id → tasks, user_id → users, parent_id (self-ref)
attachments     — id, filename, original_name, mime_type, size, path,
                   task_id → tasks, uploaded_by → users
notifications   — id, user_id → users, type, title, message,
                   resource_type, resource_id, is_read
```

---

## API Reference

All endpoints are prefixed with `/api`. Authenticated routes require:
```
Authorization: Bearer <JWT_TOKEN>
```

### Health Check
```
GET /api/health
```

---

### Authentication

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | No | Register a new user |
| POST | `/api/auth/login` | No | Login and receive JWT |
| GET | `/api/auth/me` | Yes | Get current user profile |
| PUT | `/api/auth/me` | Yes | Update profile / avatar |
| GET | `/api/auth/users` | Admin | List all users |
| GET | `/api/auth/users/:id` | Yes | Get user by ID |

**Register**
```json
POST /api/auth/register
{
  "name": "Alice Smith",
  "email": "alice@example.com",
  "password": "Secret1234"
}
```

**Login**
```json
POST /api/auth/login
{ "email": "alice@example.com", "password": "Secret1234" }
// Returns: { user, token }
```

---

### Tasks

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/tasks` | List tasks (filterable) |
| POST | `/api/tasks` | Create a task |
| GET | `/api/tasks/:id` | Get task with comments & attachments |
| PUT | `/api/tasks/:id` | Update a task |
| DELETE | `/api/tasks/:id` | Delete a task |

**Query Parameters for GET /api/tasks**

| Param | Type | Description |
|---|---|---|
| `status` | string | `todo`, `in_progress`, `in_review`, `done`, `cancelled` |
| `priority` | string | `low`, `medium`, `high`, `urgent` |
| `assignee_id` | UUID | Filter by assignee |
| `team_id` | UUID | Filter by team |
| `search` | string | Full-text search on title & description |
| `tags` | string | Comma-separated tag list |
| `due_before` | ISO8601 | Tasks due before date |
| `due_after` | ISO8601 | Tasks due after date |
| `sort_by` | string | `created_at`, `due_date`, `priority`, `status`, `title` |
| `order` | string | `ASC` or `DESC` |
| `page` | integer | Page number (default 1) |
| `limit` | integer | Items per page (default 20, max 100) |

**Create Task**
```json
POST /api/tasks
{
  "title": "Fix login bug",
  "description": "Users cannot login with special characters",
  "priority": "high",
  "due_date": "2025-12-31T00:00:00Z",
  "assignee_id": "<user-uuid>",
  "team_id": "<team-uuid>",
  "tags": ["bug", "auth"]
}
```

---

### Teams

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/teams` | List teams you belong to |
| POST | `/api/teams` | Create a team |
| GET | `/api/teams/:id` | Get team with members |
| PUT | `/api/teams/:id` | Update team (owner/admin) |
| DELETE | `/api/teams/:id` | Soft-delete team (owner) |
| POST | `/api/teams/:id/members` | Add a member |
| DELETE | `/api/teams/:id/members/:userId` | Remove a member |
| GET | `/api/teams/:id/tasks` | Get all tasks in team |

**Add Member**
```json
POST /api/teams/:id/members
{ "user_id": "<uuid>", "role": "member" }
```

---

### Comments

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/tasks/:taskId/comments` | List comments (threaded) |
| POST | `/api/tasks/:taskId/comments` | Add a comment |
| PUT | `/api/tasks/:taskId/comments/:commentId` | Edit own comment |
| DELETE | `/api/tasks/:taskId/comments/:commentId` | Delete comment |

**Threaded Reply**
```json
POST /api/tasks/:taskId/comments
{ "content": "This is a reply.", "parent_id": "<comment-uuid>" }
```

---

### Attachments

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/tasks/:taskId/attachments` | List attachments |
| POST | `/api/tasks/:taskId/attachments` | Upload file (multipart/form-data, field: `file`) |
| GET | `/api/tasks/:taskId/attachments/:id/download` | Download file |
| DELETE | `/api/tasks/:taskId/attachments/:id` | Delete attachment |

**Upload** — use `Content-Type: multipart/form-data`, field name = `file`

---

### Notifications

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/notifications` | List notifications (paginated) |
| PUT | `/api/notifications/read-all` | Mark all as read |
| PUT | `/api/notifications/:id/read` | Mark one as read |
| DELETE | `/api/notifications/:id` | Delete notification |

Query: `?unread_only=true&page=1&limit=20`

---

## Real-Time Notifications (Socket.IO)

Connect with an authenticated token:

```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000', {
  auth: { token: '<JWT_TOKEN>' }
});

// Listen for incoming notifications
socket.on('notification', (notification) => {
  console.log('New notification:', notification);
});
```

Events emitted to the connected user:
- `task_assigned` — A task was assigned to you
- `task_updated` — A task you created was updated
- `comment_added` — Someone commented on your task
- `team_invite` — You were added to a team

---

## Error Responses

All errors follow a consistent shape:
```json
{
  "success": false,
  "message": "Human-readable error message",
  "errors": [{ "field": "email", "message": "Must be a valid email" }]
}
```

| Status | Meaning |
|---|---|
| 400 | Bad request / validation |
| 401 | Unauthenticated |
| 403 | Forbidden |
| 404 | Not found |
| 409 | Conflict (duplicate) |
| 413 | File too large |
| 422 | Validation failed |
| 429 | Rate limit exceeded |
| 500 | Internal server error |

---

## Security Features

- **bcrypt** password hashing (salt rounds: 12)
- **JWT** stateless auth with expiry
- **Helmet** HTTP security headers
- **CORS** with configurable origin
- **Rate limiting** — 200 req/15 min globally; 20 req/15 min on auth endpoints
- **Input validation** on every endpoint via express-validator
- **Role-based access control** (admin / team owner / team admin / member)
- **File type whitelist** on uploads
