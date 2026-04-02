import { createChart, CrosshairMode } from 'lightweight-charts';
import { setupComparison, updateComparisons } from './comparison.js';
import { apiUrl, fetchJson } from './apiClient.js';

let chart, mainSeries;
let currentSettings = {
    symbol: '',
    chartType: 'Line',
    timeRange: '1M'
};

const dom = {
    searchContainer: document.getElementById('searchContainer'),
    searchInput: document.getElementById('searchInput'),
    searchResults: document.getElementById('searchResults'),
    stockInfo: document.getElementById('stockInfo'),
    stockSymbol: document.getElementById('stockSymbol'),
    stockName: document.getElementById('stockName'),
    currentPrice: document.getElementById('currentPrice'),
    priceChange: document.getElementById('priceChange'),
    chartContainer: document.getElementById('chartContainer'),
    chartTypeGroup: document.getElementById('chartTypeGroup'),
    timeRangeGroup: document.getElementById('timeRangeGroup'),
    compareInput: document.getElementById('compareInput'),
    compareResults: document.getElementById('compareResults'),
    comparisonSection: document.getElementById('comparisonSection'),
    candleInfo: document.getElementById('candleInfo'),
    chartError: document.getElementById('chartError'),
    symbolInput: document.getElementById('symbolInput'),
    symbolLoadBtn: document.getElementById('symbolLoadBtn')
};

function chartContainerSize() {
    const el = dom.chartContainer;
    let w = el.clientWidth || el.getBoundingClientRect().width;
    let h = el.clientHeight || el.getBoundingClientRect().height;
    if (!w || w < 50) w = Math.max(window.innerWidth - 340, 400);
    if (!h || h < 50) h = 400;
    return { width: Math.floor(w), height: Math.floor(h) };
}

function setChartError(message) {
    if (!dom.chartError) return;
    if (message) {
        dom.chartError.textContent = message;
        dom.chartError.classList.remove('hidden');
    } else {
        dom.chartError.textContent = '';
        dom.chartError.classList.add('hidden');
    }
}

function initChart() {
    if (!dom.chartContainer) {
        console.error('Missing #chartContainer — chart not initialized.');
        return;
    }
    const { width, height } = chartContainerSize();
    chart = createChart(dom.chartContainer, {
        width,
        height,
        layout: {
            background: { type: 'solid', color: 'transparent' },
            textColor: '#94a3b8',
        },
        grid: {
            vertLines: { color: 'rgba(255,255,255,0.05)' },
            horzLines: { color: 'rgba(255,255,255,0.05)' },
        },
        crosshair: { mode: CrosshairMode.Normal },
        rightPriceScale: { borderColor: 'rgba(255,255,255,0.1)' },
        timeScale: { 
            borderColor: 'rgba(255,255,255,0.1)',
            timeVisible: true,
        },
    });

    chart.subscribeClick((param) => {
        if (currentSettings.chartType !== 'Candlestick' && currentSettings.chartType !== 'Bar') {
            dom.candleInfo.classList.add('hidden');
            return;
        }

        if (!param.point || !param.time || param.seriesData.size === 0) {
            dom.candleInfo.classList.add('hidden');
            return;
        }

        const data = param.seriesData.get(mainSeries);
        if (!data || data.open === undefined) {
            dom.candleInfo.classList.add('hidden');
            return;
        }

        dom.candleInfo.innerHTML = `
            <span><strong>O:</strong> ${data.open.toFixed(2)}</span>
            <span><strong>H:</strong> ${data.high.toFixed(2)}</span>
            <span><strong>L:</strong> ${data.low.toFixed(2)}</span>
            <span><strong>C:</strong> ${data.close.toFixed(2)}</span>
        `;
        dom.candleInfo.classList.remove('hidden');
    });

    const observer = new ResizeObserver(entries => {
        if (entries.length === 0 || entries[0].target !== dom.chartContainer) return;
        const newRect = entries[0].contentRect;
        const w = Math.max(newRect.width, 100);
        const h = Math.max(newRect.height, 100);
        chart.applyOptions({ width: w, height: h });
    });
    observer.observe(dom.chartContainer);
}

function updateSeriesType() {
    if (!chart) return;
    if (mainSeries) chart.removeSeries(mainSeries);
    
    switch (currentSettings.chartType) {
        case 'Line':
            mainSeries = chart.addLineSeries({ color: '#3b82f6', lineWidth: 2 });
            break;
        case 'Area':
            mainSeries = chart.addAreaSeries({
                lineColor: '#3b82f6', topColor: 'rgba(59, 130, 246, 0.4)', bottomColor: 'rgba(59, 130, 246, 0)', lineWidth: 2
            });
            break;
        case 'Candlestick':
            mainSeries = chart.addCandlestickSeries({
                upColor: '#10b981', downColor: '#ef4444', borderVisible: false, wickUpColor: '#10b981', wickDownColor: '#ef4444'
            });
            break;
        case 'Bar':
            mainSeries = chart.addBarSeries({
                upColor: '#10b981', downColor: '#ef4444'
            });
            break;
    }
}

/** Yahoo tickers use .NS (NSE) or .BO (BSE). Bare names default to NSE. */
function normalizeSymbolInput(raw) {
    const s = raw.trim().toUpperCase();
    if (!s) return '';
    if (s.endsWith('.NS') || s.endsWith('.BO')) return s;
    if (/^[A-Z0-9&.-]+$/.test(s)) return `${s}.NS`;
    return s;
}

function loadFromSymbolInput() {
    if (!dom.symbolInput) return;
    const sym = normalizeSymbolInput(dom.symbolInput.value);
    if (!sym) return;
    dom.symbolInput.value = sym;
    loadStock(sym, '');
}

async function loadStock(symbol, name) {
    currentSettings.symbol = symbol;
    if (dom.symbolInput) dom.symbolInput.value = symbol;
    dom.stockSymbol.textContent = symbol;
    dom.stockName.textContent = name || symbol;
    dom.stockInfo.classList.remove('hidden');
    dom.comparisonSection.classList.remove('hidden');

    await Promise.all([ fetchQuote(symbol), fetchHistory(symbol) ]);
    if (chart && mainSeries) {
        setupComparison(chart, mainSeries, currentSettings);
    }
}

async function fetchQuote(symbol) {
    try {
        const { ok, data } = await fetchJson(apiUrl(`/api/quote/${encodeURIComponent(symbol)}`));
        if (!ok || data == null || typeof data !== 'object') {
            console.error('Quote error:', ok, data);
            return;
        }

        if (data.marketLive === false) {
            dom.currentPrice.textContent = '—';
            dom.priceChange.textContent = '—';
            dom.priceChange.className = 'change-neutral';
            return;
        }

        const price = data.regularMarketPrice;
        const change = data.regularMarketChangePercent;
        if (price == null || Number.isNaN(Number(price))) {
            dom.currentPrice.textContent = '—';
            dom.priceChange.textContent = '—';
            dom.priceChange.className = 'change-neutral';
            return;
        }

        dom.currentPrice.textContent = `₹${Number(price).toFixed(2)}`;
        if (change == null || Number.isNaN(Number(change))) {
            dom.priceChange.textContent = '—';
            dom.priceChange.className = 'change-neutral';
        } else {
            const c = Number(change);
            dom.priceChange.textContent = `${c > 0 ? '+' : ''}${c.toFixed(2)}%`;
            dom.priceChange.className = c >= 0 ? 'change-pos' : 'change-neg';
        }
    } catch (e) {
        console.error('Quote error:', e);
    }
}

async function fetchHistory(symbol) {
    try {
        const q = new URLSearchParams({ range: currentSettings.timeRange });
        const { ok, data } = await fetchJson(
            apiUrl(`/api/history/${encodeURIComponent(symbol)}?${q}`)
        );
        if (!ok) {
            setChartError(
                'Cannot load chart data. Start the backend (cd backend && npm start) so the API is available on port 3001, then refresh.'
            );
            console.error('History HTTP error:', data);
            return;
        }
        if (!Array.isArray(data)) {
            setChartError('Chart data was not in the expected format. Check the browser console.');
            console.error('History: expected array, got', data);
            return;
        }
        setChartError('');

        const mappedData = data.map(d => {
            if (currentSettings.chartType === 'Candlestick' || currentSettings.chartType === 'Bar') {
                return { time: d.time, open: d.open, high: d.high, low: d.low, close: d.close };
            }
            return { time: d.time, value: d.value };
        });

        if (mainSeries && chart) {
            mainSeries.setData(mappedData);
            chart.timeScale().fitContent();
        }

    } catch (e) {
        setChartError('Failed to load chart data. See console for details.');
        console.error('History error:', e);
    }
}

const popularStocks = [
    { symbol: 'RELIANCE.NS', shortname: 'Reliance Industries', exchange: 'NSE' },
    { symbol: 'TCS.NS', shortname: 'Tata Consultancy', exchange: 'NSE' },
    { symbol: 'HDFCBANK.NS', shortname: 'HDFC Bank', exchange: 'NSE' },
    { symbol: 'INFY.NS', shortname: 'Infosys', exchange: 'NSE' },
    { symbol: 'SBIN.NS', shortname: 'State Bank of India', exchange: 'NSE' }
];

function renderSearchResults(results) {
    if (!dom.searchResults) return;
    dom.searchResults.innerHTML = '';
    if (results.length > 0) {
        // Add a small header if these are default suggestions
        if (results === popularStocks) {
            const header = document.createElement('div');
            header.style.padding = '0.5rem 1rem';
            header.style.fontSize = '0.75rem';
            header.style.color = 'var(--text-muted)';
            header.style.textTransform = 'uppercase';
            header.textContent = 'Popular Stocks';
            dom.searchResults.appendChild(header);
        }

        results.forEach(item => {
            const div = document.createElement('div');
            div.className = 'search-item';
            div.innerHTML = `<span><strong>${item.symbol}</strong> ${item.shortname || ''}</span> <small>${item.exchange}</small>`;
            div.onclick = () => {
                dom.searchInput.value = '';
                dom.searchResults.classList.add('hidden');
                loadStock(item.symbol, item.shortname);
            };
            dom.searchResults.appendChild(div);
        });
        dom.searchResults.classList.remove('hidden');
    } else {
        dom.searchResults.classList.add('hidden');
    }
}

let searchTimeout;

dom.symbolLoadBtn?.addEventListener('click', () => loadFromSymbolInput());
dom.symbolInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        loadFromSymbolInput();
    }
});

dom.searchInput?.addEventListener('focus', () => {
    if (!dom.searchInput.value.trim()) {
        renderSearchResults(popularStocks);
    }
});

dom.searchInput?.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    const q = e.target.value.trim();
    if (!q) {
        renderSearchResults(popularStocks);
        return;
    }
    searchTimeout = setTimeout(async () => {
        const { ok, data: results } = await fetchJson(
            apiUrl(`/api/search?q=${encodeURIComponent(q)}`)
        );
        if (!ok || !Array.isArray(results)) {
            console.error('Search error:', results);
            return;
        }
        renderSearchResults(results);
    }, 300);
});

// Controls
dom.chartTypeGroup?.addEventListener('click', e => {
    if (e.target.tagName !== 'BUTTON') return;
    document.querySelectorAll('#chartTypeGroup button').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    currentSettings.chartType = e.target.dataset.value;
    updateSeriesType();
    if (currentSettings.symbol) fetchHistory(currentSettings.symbol);
    updateComparisons(); // Sync comparison charts
});

dom.timeRangeGroup?.addEventListener('click', e => {
    if (e.target.tagName !== 'BUTTON') return;
    document.querySelectorAll('#timeRangeGroup button').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    currentSettings.timeRange = e.target.dataset.value;
    if (currentSettings.symbol) fetchHistory(currentSettings.symbol);
    updateComparisons(); // Sync comparison charts
});

// Hide dropdown
document.addEventListener('click', e => {
    if (!dom.searchContainer?.contains(e.target)) dom.searchResults.classList.add('hidden');
    if (!document.getElementById('comparisonSection')?.contains(e.target)) dom.compareResults.classList.add('hidden');
});

initChart();
updateSeriesType();

// Wait for layout so the chart container has non-zero size (flex/grid); avoids an invisible chart when data loads too early.
requestAnimationFrame(() => {
    requestAnimationFrame(() => {
        if (chart && mainSeries) {
            loadStock('RELIANCE.NS', 'Reliance Industries');
        }
    });
});
