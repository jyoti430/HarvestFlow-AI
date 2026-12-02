# HarvestFlow AI Backend

A small FastAPI MVP that turns harvest and logistics inputs into an explainable,
rule-based operational directive. Current temperature and humidity are fetched
from Open-Meteo using the origin city. The dashboard can additionally fetch
live regional weather from OpenWeather when an API key is configured.

## Run locally

From the `backend` directory:

```bash
python -m venv .venv
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API is available at `http://127.0.0.1:8000`. Interactive Swagger
documentation is available at `http://127.0.0.1:8000/docs`.

## PostgreSQL database foundation

The project defines SQLAlchemy 2.x models for users and revocable refresh
sessions. PostgreSQL 17 runs locally through Docker Compose and stores its files
in the named `harvestflow_postgres_data` volume. Stopping the container keeps
the data. Alembic contains a reviewed initial migration, but it is not applied
automatically. The API now uses these tables for farmer authentication.

From the repository root, copy the safe example and set a local password of
your choice in the new file. This does not replace `backend/.env`:

```powershell
Copy-Item .env.docker.example .env.docker
notepad .env.docker
docker compose --env-file .env.docker up -d
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker exec db pg_isready -U harvestflow -d harvestflow
```

Set `POSTGRES_PASSWORD` in `.env.docker`; Compose intentionally refuses to
start if it is empty. Add a `DATABASE_URL` line to the existing `backend/.env`
only when you are ready to connect the backend, preserving its current settings:

```dotenv
DATABASE_URL=postgresql+psycopg://harvestflow:<your-url-encoded-password>@127.0.0.1:5432/harvestflow
```

Use the same local password in both places and URL-encode reserved characters
in the URL. To view database logs, use
`docker compose --env-file .env.docker logs -f db`. To stop PostgreSQL without
deleting its data volume, use `docker compose --env-file .env.docker stop db`.
Do not use `docker compose down -v` for routine shutdown.

When a schema migration is approved, run `alembic upgrade head` from this
directory. FastAPI does not create tables during startup. SQLAlchemy sessions
are created per request through `get_db()` and are closed in a `finally` block.

## Live dashboard weather

Copy `.env.example` to `.env` and set `OPENWEATHER_API_KEY` to an OpenWeather
API key. The dashboard fetches Nashik, Pune, Bengaluru, and Hyderabad weather
and caches each reading in memory for five minutes. If the key is not set or
the provider is unavailable, the API automatically returns deterministic MVP
weather values instead.

## Endpoints

- `GET /` — service status
- `GET /health` — health check
- `POST /api/v1/decision` — generate a placeholder harvest directive

Example request:

```json
{
  "crop": "Tomato",
  "quantity": 10,
  "unit": "tons",
  "origin": "Nashik",
  "target_market": "Singapore Fresh Produce Hub",
  "harvest_date": "2026-07-30",
  "storage_available": false,
  "truck_delay_hours": 4,
  "market_demand": "High"
}
```

## Farmer authentication

Set `JWT_SECRET_KEY` to a unique random value (at least 32 bytes) in the ignored
local `backend/.env`; never use the example placeholder in a running
environment. Configure `FRONTEND_ORIGINS` with exact browser origins. Local
Vite uses `http://localhost:5173`; production must use only the verified
deployed frontend origin (remove localhost and preview origins from the
production setting). Do not use `*` with credentialed CORS.

The API hashes passwords with Argon2id. It issues a 15-minute signed access
token and a random seven-day refresh token in HttpOnly cookies. The database
stores only SHA-256 hashes of refresh tokens, rotates them on refresh, and
revokes a session if an older rotated token is replayed. Access tokens remain
valid until their short expiry after logout. Registration, login, refresh, and
logout require a CSRF token obtained from `GET /api/v1/auth/csrf`, sent in both
the `csrf_token` cookie and `X-CSRF-Token` header, plus an allowed `Origin`.

Available routes are `POST /api/v1/auth/register`, `POST /api/v1/auth/login`,
`POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, and protected
`GET /api/v1/auth/me`. Authenticated users are identified only by the verified
access cookie, never a client-supplied user ID.

For local HTTP, use `COOKIE_SECURE=false` and `COOKIE_SAMESITE=lax`. The
separately hosted Vercel SPA and Render API are cross-site: use
`ENVIRONMENT=production`, `COOKIE_SECURE=true`, and `COOKIE_SAMESITE=none` in
production. Some browsers
block third-party cookies, so cookie-based authentication across those hosts
requires manual browser verification and may ultimately need same-site custom
domains or a same-origin proxy. Do not place access or refresh tokens in
JavaScript storage.
