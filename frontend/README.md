# HarvestFlow AI frontend

React + TypeScript single-page application built with Vite and React Router. Pages call the separate FastAPI backend through service functions and TanStack Query. The landing page is public; `/dashboard`, `/decision-engine`, `/simulation-lab`, and `/impact` require an authenticated farmer session. Login and registration use HttpOnly backend cookies, CSRF protection, and in-memory user state. For setup and the full request flow, see the [project README](../README.md) and [architecture guide](../docs/architecture.md).

Run `npm install` and `npm run dev` from this directory. Local API requests use the Vite proxy to `http://127.0.0.1:8000`; the browser Origin is `http://localhost:5173`. For a deployed frontend, set `VITE_API_BASE_URL` to the backend origin and add the exact frontend origin to backend `FRONTEND_ORIGINS`. Cross-site Vercel/Render cookies need Secure and SameSite=None and may be blocked by browser third-party-cookie rules. Market, facility, transport, recommendation, impact and weekly-index panels contain labelled sample data; they do not report live operations or measured outcomes.

Run frontend tests with `npm test`, type-check with `npx tsc --noEmit`, and build with `npm run build`.
