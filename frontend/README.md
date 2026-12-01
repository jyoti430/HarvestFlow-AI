# HarvestFlow AI frontend

React + TypeScript single-page application built with Vite and React Router. Pages call the separate FastAPI backend through service functions and TanStack Query. The public landing page is `/`; the dashboard is `/dashboard`. Login and registration routes are placeholders and do not authenticate users. For setup, API configuration, and the full request flow, see the [project README](../README.md) and [architecture guide](../docs/architecture.md).

Run `npm install` and `npm run dev` from this directory. Local API requests use the Vite proxy to `http://127.0.0.1:8000`. Application routes are `/dashboard`, `/decision-engine`, `/simulation-lab`, and `/impact`. Market, facility, transport, recommendation, impact and weekly-index panels contain labelled sample data; they do not report live operations or measured outcomes.
