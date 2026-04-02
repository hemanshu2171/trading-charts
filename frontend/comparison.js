import { createChart, CrosshairMode } from 'lightweight-charts';
import { apiUrl, fetchJson } from './apiClient.js';

let chartInst;
let compareSeriesMap = new Map();
let currentSettingsRef;

const colors = ['#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'];

export function setupComparison(chart, mainSeries, currentSettings) {
    chartInst = chart;
    currentSettingsRef = currentSettings;
    
    compareSeriesMap.forEach(s => {
        if (s.wrapper && s.wrapper.parentNode) {
            s.wrapper.parentNode.removeChild(s.wrapper);
        }
        if (s.observer) s.observer.disconnect();
    });
    compareSeriesMap.clear();
    const activeComps = document.getElementById('activeComparisons');
    if (activeComps) activeComps.innerHTML = '';
}

export function updateComparisons() {
    compareSeriesMap.forEach((s, symbol) => {
        if (s.series) s.chart.removeSeries(s.series);
        
        switch (currentSettingsRef.chartType) {
            case 'Line':
                s.series = s.chart.addLineSeries({ color: s.color, lineWidth: 2 });
                break;
            case 'Area':
                s.series = s.chart.addAreaSeries({
                    lineColor: s.color, topColor: `${s.color}66`, bottomColor: `rgba(0,0,0,0)`, lineWidth: 2
                });
                break;
            case 'Candlestick':
                s.series = s.chart.addCandlestickSeries({
                    upColor: '#10b981', downColor: '#ef4444', borderVisible: false, wickUpColor: '#10b981', wickDownColor: '#ef4444'
                });
                break;
            case 'Bar':
                s.series = s.chart.addBarSeries({
                    upColor: '#10b981', downColor: '#ef4444'
                });
                break;
        }
        
        // re-fetch data for the new chart type or range
        fetchComparisonHistory(symbol);
    });
}

async function fetchComparisonHistory(symbol) {
    const s = compareSeriesMap.get(symbol);
    if (!s || !s.series) return;
    try {
        const q = new URLSearchParams({ range: currentSettingsRef.timeRange });
        const { ok, data } = await fetchJson(
            apiUrl(`/api/history/${encodeURIComponent(symbol)}?${q}`)
        );
        if (!ok || !Array.isArray(data)) {
            console.error('Comparison history error:', data);
            return;
        }
        const mappedData = data.map(d => {
            if (currentSettingsRef.chartType === 'Candlestick' || currentSettingsRef.chartType === 'Bar') {
                return { time: d.time, open: d.open, high: d.high, low: d.low, close: d.close };
            }
            return { time: d.time, value: d.value };
        });
        s.series.setData(mappedData);
        s.chart.timeScale().fitContent();
    } catch (e) {
        console.error('Comparison error:', e);
    }
}

const compareInput = document.getElementById('compareInput');
const compareResults = document.getElementById('compareResults');
let searchTimeout;

const popularStocks = [
    { symbol: 'RELIANCE.NS', shortname: 'Reliance Industries', exchange: 'NSE' },
    { symbol: 'TCS.NS', shortname: 'Tata Consultancy', exchange: 'NSE' },
    { symbol: 'HDFCBANK.NS', shortname: 'HDFC Bank', exchange: 'NSE' },
    { symbol: 'INFY.NS', shortname: 'Infosys', exchange: 'NSE' },
    { symbol: 'SBIN.NS', shortname: 'State Bank of India', exchange: 'NSE' }
];

function renderCompareResults(results) {
    if (!compareResults) return;
    compareResults.innerHTML = '';
    if (results.length > 0) {
        if (results === popularStocks) {
            const header = document.createElement('div');
            header.style.padding = '0.5rem 1rem';
            header.style.fontSize = '0.75rem';
            header.style.color = 'var(--text-muted)';
            header.style.textTransform = 'uppercase';
            header.textContent = 'Popular Stocks';
            compareResults.appendChild(header);
        }

        results.forEach(item => {
            const div = document.createElement('div');
            div.className = 'search-item';
            div.innerHTML = `<span><strong>${item.symbol}</strong> ${item.shortname || ''}</span> <small>${item.exchange}</small>`;
            div.onclick = () => {
                compareInput.value = '';
                compareResults.classList.add('hidden');
                addComparison(item.symbol);
            };
            compareResults.appendChild(div);
        });
        compareResults.classList.remove('hidden');
    } else {
        compareResults.classList.add('hidden');
    }
}

compareInput?.addEventListener('focus', () => {
    if (!compareInput.value.trim()) {
        renderCompareResults(popularStocks);
    }
});

compareInput?.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    const q = e.target.value.trim();
    if (!q) {
        renderCompareResults(popularStocks);
        return;
    }
    searchTimeout = setTimeout(async () => {
        try {
            const { ok, data: results } = await fetchJson(
                apiUrl(`/api/search?q=${encodeURIComponent(q)}`)
            );
            if (!ok || !Array.isArray(results)) {
                console.error('Compare search error:', results);
                compareResults.classList.add('hidden');
                return;
            }
            renderCompareResults(results);
        } catch (error) {
            console.error('Search error:', error);
            compareResults.classList.add('hidden');
        }
    }, 300);
});

async function addComparison(symbol) {
    if (compareSeriesMap.has(symbol)) return;
    if (compareSeriesMap.size >= colors.length) return; // Limit to 4 comparisons

    const color = colors[compareSeriesMap.size];
    
    const wrapper = document.createElement('div');
    wrapper.className = 'chart-container';
    wrapper.style.position = 'relative';

    const label = document.createElement('div');
    label.style.position = 'absolute';
    label.style.top = '10px';
    label.style.left = '10px';
    label.style.zIndex = '5';
    label.style.background = 'rgba(15, 23, 42, 0.7)';
    label.style.padding = '0.25rem 0.5rem';
    label.style.borderRadius = '4px';
    label.style.fontWeight = 'bold';
    label.style.color = color;
    label.innerHTML = symbol;
    
    wrapper.appendChild(label);
    
    const chartDiv = document.createElement('div');
    chartDiv.style.width = '100%';
    chartDiv.style.height = '100%';
    wrapper.appendChild(chartDiv);

    document.querySelector('.chart-section').appendChild(wrapper);

    const compChart = createChart(chartDiv, {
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

    const observer = new ResizeObserver(entries => {
        if (entries.length === 0 || entries[0].target !== wrapper) return;
        const newRect = entries[0].contentRect;
        compChart.applyOptions({ width: newRect.width, height: newRect.height });
    });
    observer.observe(wrapper);

    compareSeriesMap.set(symbol, { chart: compChart, color, wrapper, observer, series: null });
    
    // Add tag
    const activeComps = document.getElementById('activeComparisons');
    if (!activeComps) return;
    const tag = document.createElement('div');
    tag.className = 'tag';
    tag.style.borderLeft = `3px solid ${color}`;
    tag.innerHTML = `${symbol} <span>&times;</span>`;
    tag.querySelector('span').onclick = () => {
        // remove chart DOM and observer
        wrapper.parentNode.removeChild(wrapper);
        observer.disconnect();
        compareSeriesMap.delete(symbol);
        tag.remove();
    };
    activeComps.appendChild(tag);

    // Initial load: Add actual series and data by mocking a trigger to updateComparisons
    // But only for this single symbol, to save work we just re-run updateComparisons
    updateComparisons();
}
