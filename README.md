# trading-charts
=======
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

Backend runs on `http://localhost:3001`.

### 2) Start Frontend App

```bash
cd frontend
npm install
npm run dev
```

Open the Vite URL printed in terminal (commonly `http://localhost:5173` or next available port).

