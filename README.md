# Indian Stock Charts

A full-stack web application for visualizing Indian stock market data (NSE and BSE) with TradingView Lightweight Charts.

## Features at a Glance

- Interactive charting with `Line`, `Area`, `Candlestick`, and `Bar` views
- Time ranges: `1D`, `5D`, `1M`, `3M`, `6M`, `1Y`, `5Y`
- Stock search and popular symbol suggestions
- Live quote panel (price and daily percentage change)
- OHLC inspector for candle/bar data points
- Multi-stock comparison (up to 4 symbols)
- Backend caching and Yahoo Finance fallback handling

## Documentation

- User guide: [`docs/user-documentation.md`](docs/user-documentation.md)
- Developer guide: [`docs/developer-documentation.md`](docs/developer-documentation.md)

## Quick Start

Run backend and frontend in separate terminals.

### 1) Start Backend API

```bash
cd backend
npm install
npm start
```

Backend runs on `http://localhost:3001` (also reachable at `http://127.0.0.1:3001`).

During `npm run dev`, the frontend calls the API **directly** at `http://127.0.0.1:3001` so requests work even when the Vite proxy is flaky (for example with `--host`). To use another port or URL, set `VITE_API_BASE_URL` in `frontend/.env.local`.

### 2) Start Frontend App

```bash
cd frontend
npm install
npm run dev
```

Open the Vite URL printed in terminal (commonly `http://localhost:5173` or next available port).

**Important:** Chart and search data come from the backend. Always start the backend before the frontend, or API calls will fail and the chart will stay empty.

### Production build / `npm run preview`

`vite preview` proxies `/api` to `http://localhost:3001` the same way as dev. **Start the backend** before preview, or you will see no data.

If you host the static frontend separately (for example GitHub Pages), set the backend origin at build time:

```bash
# frontend/.env.production
VITE_API_BASE_URL=https://your-api.example.com
```

Then rebuild. The Express app already uses `cors()` so cross-origin requests to your API can work when configured.

