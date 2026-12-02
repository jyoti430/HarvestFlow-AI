# HarvestFlow AI

HarvestFlow AI is a hackathon MVP for explainable harvest and perishable-supply-chain decisions. It combines weather and operator-provided conditions with rule-based recommendations for harvest timing, cold storage, transport, and market selection.

The current application is a demonstration system, not a live supply-chain control plane. Dashboard logistics and market records, Impact analytics, and regional scenario presets are sample data. Decision scores are heuristics, not trained AI predictions. Simulation has no persisted scenarios and does not estimate currency or emissions without the required inputs.

## Architecture

- **Frontend:** React, TypeScript, Vite, React Router, TanStack Query, Recharts, Tailwind CSS. It is a client-rendered SPA; FastAPI is a separate backend.
- **Backend:** Python, FastAPI, Pydantic, and HTTPX.
- **External data:** Open-Meteo geocoding/current weather for decision requests. Dashboard regional weather can use OpenWeather when configured and falls back to fixed sample readings.
- **Deployment:** Vercel frontend and Render backend, as currently documented by the project.
- **Persistence:** PostgreSQL stores farmer users and revocable refresh sessions through SQLAlchemy 2.x and Alembic. Operational dashboard/impact data remains sample data.

See [docs/architecture.md](docs/architecture.md) for the request flow, endpoints, calculation assumptions, and known limitations.

## Public site and application

The public landing page is `/`. The dashboard, Decision Engine, Simulation Lab, and Impact examples are authenticated application routes. Login and registration use the FastAPI auth API; the frontend keeps only the safe user profile in memory and relies on HttpOnly cookies for tokens.

Dashboard weather rows identify live forecasts versus sample values. Market prices, storage figures, transport records, recommendations, the weekly index, and all Impact page figures are sample data. HarvestFlow does not currently track real shipments or measure produce saved, revenue protected, or emissions prevented.

## Run locally

### Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API and interactive schema are available at `http://127.0.0.1:8000` and `http://127.0.0.1:8000/docs`.

### Frontend

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Vite proxies `/backend-api` to `http://127.0.0.1:8000`. For a deployed frontend, set `VITE_API_BASE_URL` to the deployed backend origin and configure the exact frontend origin in backend `FRONTEND_ORIGINS`. Cookie-authenticated requests include credentials.

The SPA route fallback is configured in `frontend/vercel.json`. It serves `index.html` for client routes and excludes `/backend-api` paths. Configure the Vercel project root as `frontend`, with build command `npm run build` and output directory `dist`. These settings are documentation for a future deployment; this migration does not deploy or change hosted settings.

## Configuration

`OPENWEATHER_API_KEY` is optional and only enables live weather for the dashboard. Without it, the dashboard returns deterministic sample weather. Decision weather uses Open-Meteo without an API key; when that provider fails, the decision response identifies its fixed fallback readings in its reasoning.

Do not commit `.env` files or provider credentials. `VITE_USE_MOCK_DATA` is not used by the current API-backed pages and should not be treated as a mock-data switch.

## Local PostgreSQL foundation

PostgreSQL will hold farmer accounts and revocable refresh-session metadata. Docker Compose runs only the local database; its named volume keeps database files when the container stops or is recreated. The FastAPI process connects through SQLAlchemy using a psycopg 3 URL. Alembic tracks schema changes as reviewed migration files; the API does not create tables automatically at startup.

From the repository root in PowerShell, create the separate Compose environment file and set your own local-only password:

```powershell
Copy-Item .env.docker.example .env.docker
notepad .env.docker
```

Set `POSTGRES_PASSWORD` to a password you choose. Do not share it or commit `.env.docker`. Start PostgreSQL and verify readiness:

```powershell
docker compose --env-file .env.docker up -d
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker exec db pg_isready -U harvestflow -d harvestflow
```

To inspect logs, run `docker compose --env-file .env.docker logs -f db`. To stop the container while keeping its named data volume, run `docker compose --env-file .env.docker stop db`. Do not use `docker compose down -v` unless you intentionally want to erase the local database volume.

The existing `backend/.env` file is local-only and is not committed. Keep its database URL and JWT secret private. The URL must use the same password as `.env.docker` and encode any reserved URL characters:

```dotenv
DATABASE_URL=postgresql+psycopg://harvestflow:<your-url-encoded-password>@127.0.0.1:5432/harvestflow
```

The same key appears as a placeholder in `backend/.env.example`. The API uses PostgreSQL for farmer accounts and refresh sessions; operational dashboard and impact data remain samples. To inspect container status and stored tables, use `docker compose --env-file .env.docker exec db psql -U harvestflow -d harvestflow -c "\dt"`.

From the `backend` directory, reviewed schema changes are applied explicitly with `alembic upgrade head`. This applies the initial auth migration and refresh-token history migration when PostgreSQL is available. The API does not create tables automatically.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Process health check |
| `GET` | `/api/v1/dashboard/overview` | Dashboard records and regional weather |
| `GET` | `/api/v1/impact/overview` | Static demonstration analytics |
| `POST` | `/api/v1/decision` | Validate operational inputs and generate a directive |
| `POST` | `/api/v1/simulation/run` | Recalculate scenario risk and operational guidance |
| `GET` | `/api/v1/auth/csrf` | Issue a CSRF token before browser authentication requests |
| `POST` | `/api/v1/auth/register` | Register a farmer account and set secure cookies |
| `POST` | `/api/v1/auth/login` | Authenticate and set secure cookies |
| `POST` | `/api/v1/auth/refresh` | Rotate the refresh token and renew access |
| `POST` | `/api/v1/auth/logout` | Revoke the refresh session and clear cookies |
| `GET` | `/api/v1/auth/me` | Return the current authenticated user |

Auth mutations require the exact configured `Origin`, a `csrf_token` cookie, and
matching `X-CSRF-Token` header. Passwords use Argon2id. The database stores only
refresh-token hashes; access tokens expire after 15 minutes and refresh tokens
after 7 days. Configure a unique `JWT_SECRET_KEY` and exact `FRONTEND_ORIGINS`.
For the separate Vercel and Render hosts, cookies require Secure and SameSite
None; browsers that block third-party cookies may not keep that cross-site
session. For a deployment with reliable browser cookie support, prefer a
same-site custom app/API domain pair or a same-origin API proxy, with matching
backend cookie and CORS configuration. This project has not changed hosting
settings; verify the current hosted domains before relying on authentication.

## Checks

```powershell
cd backend
python -m unittest discover -s tests -v
cd ..\frontend
npm run build
```

## Project proposal

The Singapore-India Hackathon proposal describes a modular, API-first decision platform with explainable recommendations and scenario planning. This repository implements that MVP shape. ERP/WMS integrations are future possibilities in the proposal, not implemented features.
