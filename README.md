# HarvestFlow AI

HarvestFlow AI is a hackathon MVP for explainable harvest and perishable-supply-chain decisions. It combines weather and operator-provided conditions with rule-based recommendations for harvest timing, cold storage, transport, and market selection.

The current application is a demonstration system, not a live supply-chain control plane. Dashboard logistics and market records, Impact analytics, and regional scenario presets are sample data. Decision scores are heuristics, not trained AI predictions. Simulation has no persisted scenarios and does not estimate currency or emissions without the required inputs.

## Architecture

- **Frontend:** React, TypeScript, Vite, React Router, TanStack Query, Recharts, Tailwind CSS. It is a client-rendered SPA; FastAPI is a separate backend.
- **Backend:** Python, FastAPI, Pydantic, and HTTPX.
- **External data:** Open-Meteo geocoding/current weather for decision requests. Dashboard regional weather can use OpenWeather when configured and falls back to fixed sample readings.
- **Deployment:** Vercel frontend and Render backend, as currently documented by the project.
- **Persistence:** none. The backend has no database; operational dashboard and impact records are static Python data.

See [docs/architecture.md](docs/architecture.md) for the request flow, endpoints, calculation assumptions, and known limitations.

## Public site and application

The public landing page is `/`. The dashboard is available at `/dashboard`, with the Decision Engine, Simulation Lab, and Impact examples at `/decision-engine`, `/simulation-lab`, and `/impact`. Login and registration routes are non-functional placeholders; authentication is not implemented.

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

Vite proxies `/backend-api` to `http://127.0.0.1:8000`. For a deployed frontend, set `VITE_API_BASE_URL` to the deployed backend base URL and include the deployed frontend origin in the backend CORS allowlist in `backend/app/main.py`.

The SPA route fallback is configured in `frontend/vercel.json`. It serves `index.html` for client routes and excludes `/backend-api` paths. Configure the Vercel project root as `frontend`, with build command `npm run build` and output directory `dist`. These settings are documentation for a future deployment; this migration does not deploy or change hosted settings.

## Configuration

`OPENWEATHER_API_KEY` is optional and only enables live weather for the dashboard. Without it, the dashboard returns deterministic sample weather. Decision weather uses Open-Meteo without an API key; when that provider fails, the decision response identifies its fixed fallback readings in its reasoning.

Do not commit `.env` files or provider credentials. `VITE_USE_MOCK_DATA` is not used by the current API-backed pages and should not be treated as a mock-data switch.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Process health check |
| `GET` | `/api/v1/dashboard/overview` | Dashboard records and regional weather |
| `GET` | `/api/v1/impact/overview` | Static demonstration analytics |
| `POST` | `/api/v1/decision` | Validate operational inputs and generate a directive |
| `POST` | `/api/v1/simulation/run` | Recalculate scenario risk and operational guidance |

## Checks

```powershell
cd backend
python -m unittest discover -s tests -v
cd ..\frontend
npm run build
```

## Project proposal

The Singapore-India Hackathon proposal describes a modular, API-first decision platform with explainable recommendations and scenario planning. This repository implements that MVP shape. ERP/WMS integrations are future possibilities in the proposal, not implemented features.
