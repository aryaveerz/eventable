# EventAble

EventAble is a multi-portal event accessibility planning, on-site verification, and public discovery platform. Organizers define venue zones and accessibility requirements across four operational areas (venue access, communication, seating, and facilities), dispatch field volunteers to verify conditions on-site, publish confirmed accessibility details to attendees, and analyze post-event feedback.

## System Architecture

The system uses a single FastAPI + Supabase backend (`:8000`) and one React/TypeScript frontend codebase compiled into three isolated portals via Vite build modes (`user`, `admin`, `volunteer`).

| Service | Local Port | Build Mode | Purpose | Auth & Isolation |
| :--- | :--- | :--- | :--- | :--- |
| **User Portal** | `5173` | `--mode user` | Public event discovery, state/status filtering, confirmed facilities view, Google Maps routing, volunteer applications, attendee reviews | Public read access; `PUBLIC`-only self-registration at `/register`. Admin and volunteer routes return `404`. |
| **Admin Portal** | `5174` | `--mode admin` | Multi-state event management, zone trees, checklist assignment, volunteer credential provisioning, live volunteer instructions, issue tracking, AI feedback insights | Organizer signup at `/admin/register`, login at `/login`. Scoped strictly to `user.organization_id`. |
| **Volunteer Portal** | `5175` | `--mode volunteer` | Assigned verification queue (`PASS`/`FAIL` with notes and photo URLs), verification history, coordinator instructions and replies | Login at `/login` using admin-issued credentials. Public registration is disabled. |
| **Backend API** | `8000` | Python 3.12 / Uvicorn | REST API (`/api/v1`), JWT authentication, role-based access control, Supabase persistence, Gemini feedback categorization | OpenAPI schema at `/docs`, health check at `/health`. |

### Key Design Decisions

- **Compile-time portal isolation:** [`getPortalMode()`](frontend/src/lib/portal.ts) reads `import.meta.env.MODE` so each deployed frontend only mounts the routes intended for its audience. Public users on port `5173` cannot reach `/admin/*` or `/volunteer/*` routes, while each origin maintains its own `localStorage` JWT (`eventable_token`).
- **Multi-tenant organization scoping:** Organizer accounts receive a server-generated `organization_id` at registration. Events, zones, requirements, volunteer accounts, applications, and messages are filtered by `organization_id` on the backend.
- **Controlled volunteer onboarding:** Volunteers cannot self-register. Organizers either open a timed public application window per event and select applicants (issuing temporary credentials) or bulk-provision volunteer accounts from the Admin Portal.
- **Confirmed-only attendee display:** On the public event page, EventAble only renders facilities that exist for the event with verified/confirmed indicators rather than cluttering attendee views with missing-item lists.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack Query, TanStack Table, TanStack Virtual, Zustand, React Hook Form, Zod, Lucide Icons, Axios
- **Backend:** Python 3.12, FastAPI (`0.104.1`), Uvicorn (`0.24.0`), Pydantic v2 (`2.5.0`), `supabase-py`, `python-jose`, `passlib[bcrypt]`, `google-generativeai`
- **Database & Infrastructure:** Supabase (PostgreSQL + Auth), Docker Compose, Nginx (SPA reverse/static serving)
- **Testing:** Vitest, React Testing Library, jsdom, Pytest

## Prerequisites

- Docker Desktop (for containerized local stack) or:
  - Python 3.11 or 3.12 (note: Python 3.14 has protobuf incompatibilities with `google-generativeai`)
  - Node.js 20+ and npm
- A Supabase project (PostgreSQL database + service role key + anon key)
- A Google Gemini API key (used by [`gemini_service.py`](backend/app/services/gemini_service.py) for review categorization and priority ranking)

## Database Setup

Execute the SQL files in `backend/migrations/` in order inside the Supabase SQL Editor:

1. `backend/migrations/supabase_schema.sql`
2. `backend/migrations/002_volunteer_applications.sql`
3. `backend/migrations/003_volunteer_messages.sql`
4. `backend/migrations/004_event_rich_fields.sql`
5. `backend/migrations/005_grant_service_role.sql`

## Environment Variables

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and populate the required values:

| Variable | Required | Description |
| :--- | :--- | :--- |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_ANON_KEY` | Yes | Supabase public anon key |
| `SUPABASE_SERVICE_KEY` | Yes | Supabase service role key (server-side only) |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `SECRET_KEY` | Yes | Secret used to sign JWT access tokens (`HS256`) |
| `GEMINI_API_KEY` | Yes | Google Gemini API key for feedback insights |
| `GEMINI_MODEL` | No | Gemini model name (defaults to `gemini-pro`) |
| `ALLOWED_ORIGINS` | No | Comma-separated CORS origins (defaults to `http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:3000`) |
| `DEBUG` | No | Enables detailed 500 trace payloads in development (`true`/`false`) |

### Frontend (Vite build/dev env)

| Variable | Required | Description |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | No | Backend API base URL (defaults to `http://localhost:8000/api/v1`) |
| `VITE_USER_PORTAL_URL` | No | Public User Portal origin used by Admin/Volunteer portals for outbound public links (defaults to `http://localhost:5173`) |

## Running Locally

### Option 1: Docker Compose (Recommended)

Starts the backend (`8000`) and all three Nginx-served portals (`5173`, `5174`, `5175`):

```powershell
docker compose up --build -d
```

Check container health:

```powershell
docker compose ps
Invoke-RestMethod http://localhost:8000/health
```

### Option 2: Native Dev Servers

Start the backend API:

```powershell
cd backend
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

Start each frontend portal in a separate terminal:

```powershell
cd frontend
npm install

npm run dev:user       # http://localhost:5173
npm run dev:admin      # http://localhost:5174
npm run dev:volunteer  # http://localhost:5175
```

## API Overview

All application routes are mounted under `/api/v1`:

- **Auth (`/api/v1/auth`):** Public registration, admin registration (`/auth/admin/register`), login, current user (`/auth/me`), admin volunteer listing, and volunteer account provisioning.
- **Events (`/api/v1/events`):** CRUD, publish workflow, accessibility stats, and assignment summaries.
- **Zones & Requirements (`/api/v1/events/{event_id}/zones`, `/requirements`):** Nested zone hierarchy management, zone reordering, requirement CRUD, and detailed checklist queries.
- **Volunteer Workflows (`/api/v1/assignments`, `/volunteer/my-tasks`, `/verifications`, `/issues`):** Requirement assignment, volunteer task queue, `PASS`/`FAIL` verification submissions (auto-creating issues on failure), and issue resolution tracking.
- **Volunteer Applications & Messaging (`/api/v1/events/{event_id}/volunteer-form`, `/volunteer-applications`, `/volunteer-messages`, `/volunteer/messages`):** Timed application window configuration, public submissions, applicant selection with credential generation, and bidirectional organizer-volunteer messaging.
- **Public & Feedback (`/api/v1/public/events`, `/events/{event_id}/feedback`, `/insights`):** Published event directory, public event details, attendee review submission, and Gemini-powered feedback categorization and priority ranking.

Interactive API documentation is available at `http://localhost:8000/docs` when the backend is running.

## Testing

### Frontend (Vitest + React Testing Library)

```powershell
npm test
```

Runs the frontend suite in `frontend/src/__tests__/` (5 test files, 74 tests covering auth/portal isolation, public discovery, admin event/zone/requirement workflows, volunteer verification, messaging, and end-to-end role flows).

### Backend (Pytest)

```powershell
cd backend
python -m pytest tests/ -q
```

## Production Deployment (Vercel)

Because the repository contains one backend and three isolated frontend build targets, deploy it as four separate Vercel projects from the same repository:

1. **Backend (`backend/`):** Deploy as a Python serverless FastAPI app with `vercel.json` routing all requests to `app/main.py`. Configure Supabase, JWT, Gemini, and `ALLOWED_ORIGINS` environment variables.
2. **User, Admin, and Volunteer Portals (`frontend/`):** Create three Vercel Vite projects pointing to `frontend/` with SPA rewrites (`"source": "/(.*)" -> "/index.html"`), setting the build command to `npx tsc -b && npx vite build --mode <user|admin|volunteer>`, `VITE_API_BASE_URL` to the deployed backend `/api/v1` URL, and `VITE_USER_PORTAL_URL` to the deployed User Portal URL.
3. Update `ALLOWED_ORIGINS` on the backend project with the three deployed Vercel frontend origins and redeploy.

## Repository Layout

```text
.
├── backend/
│   ├── app/
│   │   ├── models/          # Pydantic request and response schemas
│   │   ├── routes/          # FastAPI route handlers
│   │   ├── services/        # Business logic, Supabase queries, Gemini integration
│   │   ├── utils/           # Enums, validation helpers, domain exceptions
│   │   ├── config.py        # Pydantic settings
│   │   ├── database.py      # Supabase client initialization and health check
│   │   └── main.py          # FastAPI app, CORS, router registration
│   ├── migrations/          # Ordered PostgreSQL schema and migration scripts
│   ├── tests/               # Pytest suite
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/      # Shared UI primitives and layouts
│   │   ├── features/        # Auth, events, zones, requirements, issues, analytics, volunteers, public
│   │   ├── lib/             # Axios client, portal mode, storage, types, formatters
│   │   ├── __tests__/       # Vitest integration and workflow tests
│   │   └── App.tsx          # Portal-aware router configuration
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   └── vite.config.ts
├── docker-compose.yml
├── LICENSE
└── package.json
```

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
