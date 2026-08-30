# NEO Platform — Activity Tracker Module

An internal enterprise module running inside NovintiX's **NEO Platform**. It enables employees, managers, and administrators to log client activities (calls, meetings, discussions), manage multi-assignee action items via a Kanban board with blocker tracking, analyze team productivity, and view personalized account snapshots under full Role-Based Access Control (RBAC).

---

## Tech Stack

- **Frontend:** React 18, Vite, TypeScript, React Router v6, TailwindCSS design system, TanStack Query v5, `@dnd-kit/core`, React Hook Form, Zod, Lucide React, React Hot Toast.
- **Backend:** Python 3.10+, FastAPI, Async SQLAlchemy 2.0 (`aiosqlite`), Pydantic v2, JWT (python-jose), Passlib (bcrypt), Alembic, APScheduler.
- **Database:** SQLite 3 (`activitytracker.db`) / PostgreSQL ready.

---

## Features & Highlights

- **NEO Platform Rebrand**: Integrated NEO logo lockup, customized header hierarchy, and matching color themes.
- **Differentiated Dashboards**: 
  - **Employee**: Personal Insights (Tasks, Activities, Completion Rate, Recently Worked Clients).
  - **Manager & Admin**: Personal Insights + Team Insights (Team Tasks, Team Overdue, Team Activity Volume, Team Completion Rate).
- **Kanban Task Board**:
  - Content-driven column heights (columns expand/contract with card count).
  - Mandatory **Blocked Reason Prompt Modal** when dragging/updating tasks to `Blocked` status.
  - Prominent alert badges for blocked tasks on cards and task detail pages.
- **Activity & Account Collaboration**: Log calls/meetings/discussions with multi-user participant tagging. Edits are open to Creators, Participants, and Managers.
- **Role-Based Access Control (RBAC)**: Enforced across Employee, Manager, and Admin tiers.

---

## Local Quick Start (Without Docker)

### 1. Environment Setup

Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # On Windows: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Run migrations & seed demo data
alembic upgrade head
python -m app.seed

# Start FastAPI server
python -m app.main
```
Backend server runs at `http://localhost:8000`.

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

---

## Demo Accounts

| Role | Email | Password | Access Level |
|---|---|---|---|
| **Admin** | `admin@activitytracker.com` | `Admin@123` | Full System Access (Users, Teams, Clients, Activities, Tasks, Reports) |
| **Manager** | `alice@activitytracker.com` | `Manager@123` | Sales East Team (Personal + Team Insights, Reassignment, Activity Edit) |
| **Manager** | `bob@activitytracker.com` | `Manager@123` | Sales West Team (Personal + Team Insights, Reassignment, Activity Edit) |
| **Employee** | `carol@activitytracker.com` | `Employee@123` | Sales East Employee (Personal Insights, Own Tasks, Participant Edit) |
| **Employee** | `dave@activitytracker.com` | `Employee@123` | Sales West Employee (Personal Insights, Own Tasks, Participant Edit) |
