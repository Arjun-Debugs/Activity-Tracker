# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

NEO Platform Activity Tracker — an internal enterprise module for logging client activities (calls, meetings, discussions), managing multi-assignee action items on a Kanban board, and viewing role-scoped analytics/dashboards. Full RBAC across employee / manager / admin tiers.

- **Backend:** `backend/` — Python 3.10+, FastAPI, async SQLAlchemy 2.0, Pydantic v2, Alembic, JWT auth (python-jose), APScheduler.
- **Frontend:** `frontend/` — React 18 + TypeScript, Vite, React Router v6, TanStack Query v5, TailwindCSS, `@dnd-kit`, React Hook Form + Zod.
- **Database:** SQLite (`activitytracker.db`, dev default) or PostgreSQL via `DATABASE_URL` (async drivers: `aiosqlite` / `asyncpg`).

## Commands

### Backend (run from `backend/`)

```bash
python -m venv .venv
.\.venv\Scripts\Activate.ps1        # Windows; `source .venv/bin/activate` elsewhere
pip install -r requirements.txt

alembic upgrade head                 # apply migrations
python -m app.seed                   # seed demo users/teams/data (idempotent-ish demo data)
python -m app.main                   # run API on http://localhost:8000 (uses uvicorn reload internally)

pytest                               # run all backend tests
pytest tests/test_auth.py            # run a single test file
pytest tests/test_auth.py::test_name -v   # run a single test

alembic revision --autogenerate -m "message"   # create a new migration after editing models.py
```

### Frontend (run from `frontend/`)

```bash
npm install
npm run dev        # Vite dev server on http://localhost:5173, proxies /api -> VITE_API_URL (default localhost:8000)
npm run build       # tsc typecheck + production build
npm run test        # vitest (jsdom environment, setup in src/test/setup.ts)
```

### Docker

`docker-compose.yml` runs Postgres + backend (with migrations/seed on startup) + frontend dev server together. Env vars come from `.env` (copy from `.env.example`).

### Deployment

`render.yaml` deploys the root `Dockerfile` (single image, no compose) to Render as a web service. `SECRET_KEY` is auto-generated, `DATABASE_URL` must be set manually in the Render dashboard, `COOKIE_SECURE=true` is forced (refresh-token cookie requires HTTPS in this mode).

### Demo accounts (seeded by `app/seed.py`)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@activitytracker.com` | `Admin@123` |
| Manager | `alice@activitytracker.com` / `bob@activitytracker.com` | `Manager@123` |
| Employee | `carol@activitytracker.com` / `dave@activitytracker.com` | `Employee@123` |

## Architecture

### Backend layout (`backend/app/`)

- `api/` — one router module per resource (`auth`, `users`, `teams`, `clients`, `activities`, `action_items`, `notifications`, `reports`), each mounted in `main.py` under an `/api/...` prefix.
- `core/config.py` — Pydantic `Settings`, loaded from the **repo-root** `.env` (path resolved relative to this file, not cwd — important when running from `backend/`).
- `core/security.py` — password hashing (bcrypt via passlib) and JWT access/refresh token creation/decoding.
- `core/deps.py` — `get_current_user` (bearer-token dependency) and `require_role(roles)` for endpoint-level RBAC.
- `db/database.py` — async engine/session factory and the SQLAlchemy `Base`.
- `models/models.py` — all ORM models in one file. Primary keys are string UUIDs (`new_uuid()`), not integers.
- `schemas/schemas.py` — all Pydantic request/response schemas in one file.
- `services/scheduler.py` — APScheduler jobs started in the FastAPI `lifespan` (e.g. due/overdue task notifications).
- `seed.py` — populates demo teams/users/clients/activities/tasks; safe to rerun for local dev.

### Auth model

JWT access tokens are short-lived (15 min) and returned in the response body; refresh tokens (7 days) are stored **hashed** (`RefreshToken.token_hash`, SHA-256) in the DB and set as an `httponly` cookie. `/api/auth/refresh` rotates the refresh token (old one is marked `revoked`, not deleted). The frontend axios client (`frontend/src/api/axios.ts`) holds the access token in memory only (not localStorage) and auto-refreshes once on a 401 via a request queue, redirecting to `/login` if refresh fails.

### RBAC pattern

Three roles: `employee` < `manager` < `admin`. There is no generic hierarchy check — each endpoint hand-rolls its own scoping, generally:
- **employee**: sees/edits only what they created, are assigned to, or participate in.
- **manager**: additionally scoped to their `team_id` (see `User.team_id` / `Team`), e.g. can reassign tasks within their team.
- **admin**: unrestricted.

When adding endpoints, follow the existing per-endpoint scoping style in `api/action_items.py` rather than introducing a new authorization abstraction.

### Data model notes (`models/models.py`)

- `ActionItem` (task) supports **multi-assignee**: `assigned_to` (legacy/primary assignee FK) is kept in sync with the `action_item_assignees` many-to-many table — when reassigning, update both (see `reassign_action_item` in `api/action_items.py` for the pattern: delete existing rows, bulk-insert new ones, set `assigned_to` to the first id).
- `TaskStatus` includes `blocked`, which requires a `blocked_reason` (enforced in the frontend via a mandatory modal, and clearing it server-side when status leaves `blocked`).
- `Activity` <-> `User` participants is a separate many-to-many (`activity_participants`) from action item assignees.
- After any change to `models/models.py`, generate a migration with `alembic revision --autogenerate` — don't hand-edit `alembic/versions/001_initial_schema.py` directly except for the schema it already defines (migration history has been squashed to a single initial migration; there is intentionally no `002_*` file anymore).
- Async SQLAlchemy gotcha used throughout the API layer: after `db.commit()`, endpoints re-query with `selectinload(...)` for the relationships they need rather than calling `db.refresh()`, to avoid `MissingGreenlet` errors from lazy-loading in async context. Follow this pattern for new mutating endpoints.

### Frontend layout (`frontend/src/`)

- `features/<domain>/` — one folder per page/domain (`activities`, `tasks`, `clients`, `admin`, `dashboard`, `reports`, `auth`, `notifications`); routes are wired in `App.tsx`.
- `store/AuthContext.tsx` — holds the in-memory access token + current user, bootstraps a session on load via the refresh cookie.
- `components/AuthGuard.tsx` — `AuthGuard` (redirects to `/login` if unauthenticated) and `RequireRole` (role-gated route wrapper, used for `/reports` and `/admin/*`).
- `api/endpoints.ts` — typed API call functions built on the shared `api/axios.ts` client.
- Role-gated UI in routes must match the corresponding backend enforcement in `core/deps.py`/per-endpoint checks — the frontend guard is UX only, not a security boundary.

## Working conventions

- Backend and frontend each have their own venv/`node_modules` — don't assume a shared root install.
- `.env` lives at the **repo root** (not inside `backend/`); both the backend (`core/config.py`) and docker-compose read from it.
- SQLite is the default local DB (`DATABASE_URL` in `core/config.py`); switching to Postgres is just an env var change (`postgresql+asyncpg://...`), no code changes needed.
