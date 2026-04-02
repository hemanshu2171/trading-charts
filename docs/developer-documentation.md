# Indian Stock Charts - Developer Documentation

## 1. Project Overview

This project is a lightweight full-stack charting app for Indian stocks. The frontend renders interactive charts and UI controls, while the backend provides API endpoints that fetch and normalize data from Yahoo Finance.

Top-level structure:

- `frontend/` - Vite + vanilla JavaScript UI.
- `backend/` - Express API server.

## 2. Tech Stack

## Frontend

- HTML5 + CSS3 + Vanilla JavaScript (ES modules)
- [`lightweight-charts`](https://tradingview.github.io/lightweight-charts/) for charting
- Vite for local dev server and build pipeline

Frontend dependencies and scripts are defined in `frontend/package.json`.

## Backend

- Node.js + Express
- `cors` middleware
- `yahoo-finance2` as upstream data provider
- In-memory `Map` cache for short TTL response caching

Backend dependencies and scripts are defined in `backend/package.json`.

## 3. Architecture and Request Flow

```mermaid
flowchart LR
  user[UserBrowser] --> frontend[FrontendViteApp]
  frontend -->|"GET /api/search?q=..."| backend[ExpressServer]
  frontend -->|"GET /api/quote/:symbol"| backend
  frontend -->|"GET /api/history/:symbol?range=..."| backend
  backend --> cache[InMemoryCacheMap]
  backend --> yahoo[YahooFinance2Client]
  yahoo --> backend
  backend --> frontend
```

Key point: frontend never calls Yahoo directly. It always calls backend endpoints under `/api`, and Vite proxies those requests in dev and preview modes (see below).

## 4. Frontend Design

## `frontend/api.js`

- Builds request URLs via `apiUrl(path)`.
- **Development (`vite`):** defaults to `http://127.0.0.1:3001` so the browser calls the Express API **directly** (CORS is enabled on the backend). This avoids relying on the Vite `/api` proxy, which can fail when using `--host` or odd `localhost` resolution.
- **Production build:** if `VITE_API_BASE_URL` is unset, paths stay relative (`/api/...`) for same-origin hosting or `vite preview` + proxy.
- **Override:** set `VITE_API_BASE_URL` (for example in `frontend/.env.local`) to point at another host or port.

## `frontend/main.js`

Responsibilities:

- Initializes the primary chart instance.
- Manages global UI state (`symbol`, `chartType`, `timeRange`).
- Fetches quote and history data from backend.
- Maps backend history payload into chart series format.
- Handles stock search dropdown, chart-type controls, and range controls.
- Integrates comparison module via `setupComparison()` and `updateComparisons()`.

Main data loading flow:

1. `loadStock(symbol, name)` sets state and reveals stock/comparison sections.
2. `fetchQuote(symbol)` updates quote panel.
3. `fetchHistory(symbol)` populates primary series data.
4. `setupComparison(chart, mainSeries, currentSettings)` resets comparison context.

Series mapping rule:

- `Candlestick` and `Bar` use OHLC fields (`open/high/low/close`).
- `Line` and `Area` use single `value` field.

## `frontend/comparison.js`

Responsibilities:

- Owns comparison chart registry (`compareSeriesMap`).
- Adds/removes comparison symbols with dedicated chart containers.
- Rebuilds comparison series when chart type changes.
- Refetches comparison history when chart type or time range changes.

Behavior:

- Max 4 comparison symbols (color palette length).
- Comparison search uses the same `/api/search` endpoint.
- Each comparison chart has its own `ResizeObserver`.

## `frontend/vite.config.js`

Dev and preview proxy config:

- Requests to `/api/*` are proxied to `http://localhost:3001` for both `vite` (dev) and `vite preview`.
- Without the preview proxy, `npm run preview` would serve the SPA but `/api` would 404 and charts would stay empty unless `VITE_API_BASE_URL` points at a running backend.
- This avoids CORS issues during local development and keeps default frontend calls as `apiUrl('/api/...')`.

## 5. Backend Design

Backend entrypoint: `backend/server.js`.

## Core concerns

- HTTP API routing.
- Yahoo Finance integration.
- Fallback mock data on upstream failures.
- In-memory caching with TTL.
- Response normalization for frontend charting.

## Cache strategy

- Cache store: process-local `Map`.
- TTL: 5 minutes (`CACHE_TTL = 5 * 60 * 1000`).
- Key patterns:
  - Search: `search_${query}`
  - Quote: `quote_${symbol}`
  - History: `history_${symbol}_${range}_${interval}`

Notes:

- Cache is reset when backend process restarts.
- This cache is best for local/dev or single-instance runtime.

## 6. API Reference

All routes are served by backend and consumed by frontend.

## `GET /api/search?q=<query>`

Purpose:

- Return candidate symbols for stock search.

Behavior:

- Requires `q` query parameter.
- Calls `yahooFinance.search(...)`.
- Filters symbols to Yahoo Finance entries ending in `.NS` or `.BO`.
- On upstream failure, returns fallback mock entries.

Response (example):

```json
[
  {
    "symbol": "RELIANCE.NS",
    "shortname": "Reliance Industries",
    "exchange": "NSE"
  }
]
```

Error cases:

- `400` when `q` is missing.
- `500` on unhandled failures.

## `GET /api/quote/:symbol`

Purpose:

- Return quote fields for the selected symbol, with a **`marketLive`** flag so the UI can hide prices outside NSE/BSE regular hours.

Behavior:

- Calls `yahooFinance.quote(symbol)` and caches the **raw** Yahoo result (5-minute TTL).
- On every response (cache hit or miss), the server builds the client payload with `buildQuotePayload()` so **`marketLive` reflects the current time** (important around the open/close boundary).
- **Indian symbols** (`.NS`, `.BO`): `marketLive` is `true` only on **weekdays** in **Asia/Kolkata** during the regular cash session **\[09:15, 15:30)**. Outside that window (or on weekends), `marketLive` is `false` and price fields are `null`.
- **Other symbols**: `marketLive` is `true` when Yahoo returns a quote; prices pass through (no IST session gate).
- On upstream failure: returns `{ marketLive: false, regularMarketPrice: null, regularMarketChangePercent: null }` (no mock prices).

Known limitation: **exchange holidays** on weekdays are not modeled; the session check may still treat a holiday weekday as “live” until a holiday calendar is added.

Response fields used by frontend:

- `marketLive` (boolean)
- `regularMarketPrice` (number or null)
- `regularMarketChangePercent` (number or null)

Example (market open, Indian symbol):

```json
{
  "marketLive": true,
  "regularMarketPrice": 2450.25,
  "regularMarketChangePercent": -0.42
}
```

Example (market closed, Indian symbol):

```json
{
  "marketLive": false,
  "regularMarketPrice": null,
  "regularMarketChangePercent": null
}
```

## `GET /api/history/:symbol?range=<range>&interval=<interval>`

Purpose:

- Return normalized time-series chart points for selected symbol.

Supported frontend `range` values:

- `1D`, `5D`, `1M`, `3M`, `6M`, `1Y`, `5Y`

Backend mapping:

- Converts `range` to:
  - `period1` (start date)
  - Yahoo interval (`5m`, `15m`, `1d`, `1wk`, `1mo`)

Normalization output per point:

```json
{
  "time": 1710508800,
  "open": 2450.2,
  "high": 2474.1,
  "low": 2442.0,
  "close": 2468.5,
  "value": 2468.5
}
```

Notes:

- Intraday intervals return epoch-second `time`.
- Longer ranges return date string `YYYY-MM-DD`.
- Data is sorted by time and deduplicated by timestamp.
- On upstream failure, backend generates synthetic random-walk data.

## `GET /api/industry/:symbol`

Purpose:

- Returns static sample peers list.

Current status:

- Mock endpoint returning hardcoded symbols.
- Not wired into frontend flows in current implementation.

## 7. Local Development

## Prerequisites

- Node.js 18+ recommended
- npm

## Run backend

```bash
cd backend
npm install
npm start
```

Backend default port: `3001`.

## Run frontend

```bash
cd frontend
npm install
npm run dev
```

Vite will print the local URL (commonly `http://localhost:5173` or next free port).

## Build frontend

```bash
cd frontend
npm run build
npm run preview
```

## 8. Data Contracts Used by UI

## Search result item

- `symbol: string`
- `shortname?: string`
- `exchange?: string`

## Quote payload (minimum fields consumed)

- `regularMarketPrice?: number`
- `regularMarketChangePercent?: number`

## History point (normalized)

- `time: number | string`
- `open: number`
- `high: number`
- `low: number`
- `close: number`
- `value: number` (same as `close`)

## 9. Known Limitations

- No authentication or rate limiting on API routes.
- In-memory cache is not shared across instances.
- Fallback/random data can differ from real market behavior.
- No automated test suite currently included.
- Frontend comparison renders separate stacked charts, not true multi-series overlay on one chart.

## 10. Suggested Next Improvements

- Add input validation and stricter API response schemas.
- Add unit tests for range mapping and normalization logic.
- Add integration tests for core API routes.
- Introduce centralized config for API base URL and ports.
- Add production-ready cache/store (for example, Redis) when scaling backend.
