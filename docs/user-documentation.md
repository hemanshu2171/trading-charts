# Indian Stock Charts - User Documentation

## Overview

Indian Stock Charts is a browser-based stock charting app focused on Indian market symbols (NSE and BSE). It provides interactive charts, timeframe controls, stock search, live quote display, and side-by-side comparison charts.

## What You Can Do

- Search stocks by symbol or company name.
- View interactive chart data using Line, Area, Candlestick, or Bar types.
- Switch time ranges from intraday to long-term views.
- See current quote and daily percentage movement for the selected stock.
- Inspect OHLC values on Candlestick or Bar charts.
- Add up to 4 comparison stocks and remove them anytime.

## Getting Started

1. Open the app in your browser.
2. Use the search box at the top to find a stock (for example, `RELIANCE.NS`).
3. Select a stock from search suggestions to load chart and quote data.
4. Change chart type and time range using the control buttons.
5. Optionally, add comparison stocks in the Compare section.

On first load, the app automatically opens `RELIANCE.NS` as a default symbol.

## Core Features

## 1) Stock Search and Discovery

- Click the main search input to see popular stock suggestions.
- Start typing to search dynamically.
- Results are debounced (short delay) to avoid too many requests.
- Click any result to load that symbol into the main chart.

Tips:
- NSE symbols typically end with `.NS` and BSE symbols with `.BO`.
- If no text is entered, popular stocks are shown as quick picks.

## 2) Chart Types

Use chart-type buttons to switch visual mode:

- `Line` - standard line over time.
- `Area` - filled line chart.
- `Candlestick` - OHLC candlestick format.
- `Bar` - OHLC bar format.

The chart re-renders with the selected series type while keeping the selected symbol and time range.

## 3) Time Range Controls

Available ranges:

- `1D`
- `5D`
- `1M`
- `3M`
- `6M`
- `1Y`
- `5Y`

Selecting a new range reloads historical data for the current symbol and updates the chart view.

## 4) Live Quote Panel

After selecting a stock, the info panel shows:

- Symbol
- Display name (if available)
- Current market price (INR format in UI)
- Daily percentage change

Percentage change is color coded:

- Positive/zero: green style
- Negative: red style

## 5) OHLC Inspector (Candlestick/Bar only)

When chart type is `Candlestick` or `Bar`:

- Click on a candle/bar to open a small OHLC info panel.
- The panel shows open, high, low, and close values for that point.

When chart type is `Line` or `Area`, the OHLC inspector is hidden.

## 6) Compare Stocks

Use the Compare input to add additional symbols:

- Click compare input to show popular suggestions.
- Search and select symbols to add comparison charts.
- Up to 4 comparison symbols can be active at once.
- Each comparison chart uses a distinct color label.
- Remove a comparison using the `x` on its tag.

Comparison charts automatically sync when you change:

- Chart type
- Time range

## Notes on Data Behavior

- Data is fetched through the app backend APIs.
- If upstream market data is temporarily unavailable, the app can still show fallback data so the interface remains usable.
- Short-term ranges (`1D`, `5D`) generally use intraday timestamps, while longer ranges use date-based points.

## Troubleshooting

## No search results appear

- Confirm backend is running.
- Check internet connectivity.
- Try a known symbol such as `RELIANCE.NS` or `TCS.NS`.

## Quote or chart data not updating

- Ensure both frontend and backend servers are active.
- Retry by selecting the symbol again.
- Change range or chart type to trigger refresh.

## Compare stock does not get added

- Maximum comparison limit (4) may be reached.
- Symbol may already be added.

## Display feels stale

- Backend applies short-lived caching for performance.
- Wait briefly or change symbol/range to request fresh data.

## Quick Usage Checklist

- Select a main stock.
- Pick preferred chart type.
- Choose a range that matches your analysis horizon.
- Use OHLC inspector for candle/bar details.
- Add up to 4 comparisons for relative view.
