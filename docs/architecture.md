# Architecture and behavior

## Request flow

```text
React pages
  -> service functions in frontend/src/services
  -> FastAPI routes (/api/v1/*)
  -> Pydantic request/response schemas
  -> domain services (decision, simulation, weather, dashboard, impact)
  -> external weather provider or deterministic sample data
```

The frontend is a client-rendered React SPA. React Router maps `/` to the public landing page, `/dashboard` to the application dashboard, and `/decision-engine`, `/simulation-lab`, and `/impact` to the existing application pages. `/login` and `/register` are placeholders only. The root entry provides TanStack Query, region context, and browser history routing; each application page retains the shared `AppLayout` and page metadata. A React error boundary renders a retry/home screen and preserves the existing preview error-report hook. No server rendering, server functions, route loaders, or form actions are used.

The frontend defaults to the `/backend-api` prefix. Vite strips this prefix and forwards requests to the local FastAPI server. A deployed frontend should set `VITE_API_BASE_URL` to the backend origin. `frontend/vercel.json` provides an SPA fallback for client routes while excluding `/backend-api` requests from that fallback.

Dashboard weather is identified per row as a live OpenWeather forecast or sample fallback. Market prices and demand scores, storage capacity, transport status and ETAs, recommendation feed entries, and the weekly supply index are illustrative sample data. Impact metrics and charts are static examples, not measured results. The dashboard does not report actual facility availability, fleet tracking, produce saved, revenue protected, or carbon reductions.

## Endpoint behavior

- `POST /api/v1/decision` accepts crop, quantity, origin/destination, storage and transport constraints, demand, and optional manual weather. When both weather values are provided, they take precedence and the provider is not called. If either is missing, the API fetches Open-Meteo weather and fills only the missing value. Provider failure returns fixed 30°C/60% values and adds that provenance to `reasoning`.
- `POST /api/v1/simulation/run` returns a deterministic heuristic from temperature, humidity, rain chance, truck delay in **minutes**, free storage capacity, and demand. Delay risk is normalized over 0–360 minutes (six hours); the frontend currently permits 0–240 minutes. Risk inputs are normalized to 0–100 and combined with weights: temperature 30%, humidity 15%, rain 15%, delay 25%, and storage pressure 15%. Demand affects the separate `marketOpportunityScore` and destination selection, not spoilage risk. These weights are demonstration assumptions, not empirically calibrated.
- `GET /api/v1/dashboard/overview` serves in-memory sample KPIs, storage, transport, markets, directives, and supply-health values. Each weather reading includes a `source` value (`live` or `sample`); the page labels it accordingly. Dashboard weather may be live through OpenWeather; otherwise it comes from sample data.
- `GET /api/v1/impact/overview` serves fixed sample metrics and chart series. It does not aggregate real decisions or operational outcomes.

## Metric interpretation

Simulation returns `marketOpportunityScore` for its **0–100 relative heuristic score**. The legacy `expectedRevenue` field remains present as `null` for compatibility and never carries that score. `revenueEstimate` and `carbonImpact` are also `null` while their required pricing and route-emissions inputs are unavailable, with accompanying reason strings. `confidence` is a heuristic indicator, not a calibrated probability. The UI does not render unavailable financial or carbon estimates as numeric values.

The Decision Engine now displays a relative market-opportunity score and modeled spoilage-risk score. The selected harvest date and storage preference affect the recommendation. Quantity and unit are validated and retained in the input contract but do not scale normalized scores; no capacity or price model supports that calculation. Legacy `estimated_*_gain/reduction` fields remain in its response for compatibility and are `null` until baselines exist. There is no crop-price table or emissions model to support a currency or carbon calculation. Avoid presenting those outputs as verified savings.

The crop shelf-life table in `backend/app/core/decision_engine.py` contains illustrative day estimates used by the rule heuristic. Treat them as unvalidated assumptions, including the seven-day fallback for unknown crops; they are not crop-handling guidance.

## Data and persistence

There is no database. Data under `backend/app/data/` is deterministic demonstration content. The dashboard filters some returned records client-side by region; its supply-health chart and simulation region presets are frontend constants. The Impact API is similarly static. No generated decision or simulation is saved between requests.

## External dependencies and failure modes

- Open-Meteo geocoding and current-weather calls use a five-second HTTP timeout and fall back if HTTP or payload validation fails.
- OpenWeather dashboard calls use a five-second timeout and five-minute process-local cache; unavailable credentials or provider/payload errors return per-region fallback values.
- Backend validation uses Pydantic, rejects non-finite numbers, and returns HTTP 422 for invalid request bodies.
- Frontend API requests time out after ten seconds and surface connection/status errors to existing page-level error cards.

## Proposal alignment and scope

The Singapore-India Hackathon proposal calls for an API-first React/FastAPI MVP, weather and operational signals, explainable rules, scenario simulation, and impact analytics. The current code has those modules and pages. It does not have real logistics/market feeds, measured impact aggregation, persistence, ERP/WMS integrations, IoT data, or a learned model. The proposal identifies several of these as future expansion or data-access risks; they are not assumed to be complete.
