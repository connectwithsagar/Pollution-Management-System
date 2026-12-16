# AetherGrid

**AI-powered smart city pollution monitoring and environmental analytics**

A full-stack environmental dashboard that combines ground-sensor observations, atmospheric models and IoT telemetry to help explore air-quality patterns, identify hotspots and forecast pollution.

[Live demo](https://pollution-management-system-1.onrender.com/) · [Project architecture](#architecture) · [Run locally](#getting-started)

## What it does

| Module | Capability |
| --- | --- |
| Environmental monitoring | Current and historical air quality, meteorological conditions and source provenance |
| Geospatial analytics | Interactive maps, sensor clustering, saved locations and user-created markers |
| AI forecasts | Python random forest forecasting with chronological evaluation, MAE, RMSE, R² and a persistence baseline |
| Hotspot detection | Haversine DBSCAN spatial clustering of stations and modeled cells |
| IoT integration | ESP32 readings, device registration, calibration and JSON/CSV ingestion |
| Alerts and reports | WebSocket updates, alert rules and downloadable PDF reports |

The dashboard distinguishes measured observations, modeled atmospheric estimates and AI predictions. Forecasts are experimental and not a substitute for official air-quality advisories.

## Architecture

```mermaid
flowchart TD
    UI["React / TypeScript dashboard"] --> API["Express REST API"]
    UI <-->|WebSocket| WS["Live event worker"]
    API --> P["Open-Meteo / Sensor.Community / OpenAQ"]
    API --> AI["Python forecasting and hotspot tools"]
    API --> DB["Local JSON store"]
    UI --> FB["Firebase Auth / Firestore"]
    API --> FB
    IoT["ESP32 sensors"] --> API
    API --> WS
```

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Tailwind CSS, Vite, Leaflet, Google Maps (optional) |
| Backend | Node.js, Express, WebSockets, TTL caching |
| Analytics | Python standard library, random forest regression, Haversine DBSCAN |
| Persistence and authentication | Local JSON store, scrypt password hashing, signed sessions, Firebase Auth and Firestore |
| Deployment | Node.js and Docker Compose |

## Getting started

Prerequisites: Node.js 24, npm, and Python 3.10+ available as `python3` (on Windows, WSL is recommended if that command is unavailable).

```bash
npm ci
cp .env.example .env
npm run dev
```

On PowerShell use `Copy-Item .env.example .env` instead of `cp`. Open http://localhost:3000.

### Configuration

| Variable | Purpose |
| --- | --- |
| `JWT_SECRET` | Required in production; unique random secret of at least 32 characters. Development generates an ephemeral secret if omitted. |
| `OPENAQ_API_KEY` | Optional key for OpenAQ v3 stations |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional browser-restricted Google Maps key |
| `IOT_INGEST_KEY` | Shared ingestion key; set before exposing an instance publicly |
| `AETHERGRID_DATA_DIR` | Optional absolute path to persist local accounts, devices and readings |
| `AETHERGRID_ARTIFACT_DIR` | Optional absolute path for generated model artifacts |
| `REFRESH_INTERVAL_MS` | Environmental polling interval (default 300000 ms) |

Do not commit your .env file, account records or generated model artifacts. For production, generate a secret locally:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set it in the hosting provider's environment variables, never in source code. Changing the secret invalidates existing local sessions. Local self-registered accounts are standard users; the configured Firebase administrator requires a verified email. Configure your own Firebase project and review its rules before deploying a separate instance.

## Testing

```bash
npm run lint
npm run test:session
npm test
npm run build
```

Default tests cover session validation, authorization, marker persistence, caching, ingestion and the Python analytics engines without external API dependencies. Test records and artifacts are isolated from runtime data.

For live geocoding and Open-Meteo checks, use `RUN_LIVE_TESTS=1 npm test` on Unix, or `$env:RUN_LIVE_TESTS='1'; npm test` in PowerShell. These checks require upstream network access and may fail if a provider is unavailable.

## Deployment

```bash
npm ci
npm run build
npm start
```

Set the production JWT secret first. For Render, use `npm ci && npm run build` as the build command and `npm start` as the start command; ensure Python 3 is available and configure a persistent data directory if local accounts should survive redeploys.

Or configure the environment variables in .env and use:

```bash
docker compose up --build -d
```

The Docker image includes Node.js and Python, runs as a non-root user and uses named volumes for local data and model artifacts.

## IoT ingestion

Configure the shared ingestion key, register an ESP32 device, and submit measurements using the device identifier. For example:

```bash
curl -X POST http://localhost:3000/api/iot/readings \
  -H "Content-Type: application/json" \
  -H "x-iot-key: YOUR_INGEST_KEY" \
  -d '{"deviceId":"esp32-node-alpha-01","pm2_5":19.4,"pm10":28.1,"temperature":21.2,"humidity":52}'
```

The current JSON persistence and shared ingest key are suitable for a project demonstration. A larger deployment should add a managed database, per-device credentials, ingestion ownership checks and monitoring.

## Data sources

- [Open-Meteo](https://open-meteo.com/) — modeled air quality and weather
- [Sensor.Community](https://sensor.community/) — community ground-sensor observations
- [OpenAQ](https://openaq.org/) — optional public monitoring data
- [OpenStreetMap](https://www.openstreetmap.org/) — map data
