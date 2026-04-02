import express from 'express';
import cors from 'cors';
import yahooFinance from 'yahoo-finance2';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());

const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000;

function getCached(key) {
    const item = cache.get(key);
    if (item && Date.now() - item.timestamp < CACHE_TTL) return item.data;
    return null;
}

function setCache(key, data) {
    cache.set(key, { data, timestamp: Date.now() });
}

/** NSE/BSE cash equity symbols in this app use Yahoo suffixes .NS / .BO */
function isIndianEquitySymbol(symbol) {
    return typeof symbol === 'string' && (symbol.endsWith('.NS') || symbol.endsWith('.BO'));
}

/**
 * Regular session only, Asia/Kolkata: Mon–Fri, [09:15, 15:30).
 * Does not model exchange holidays (weekday holidays may still show as "live" here).
 */
function isNseBseRegularSessionNow() {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        weekday: 'short'
    }).formatToParts(new Date());
    const hour = Number(parts.find((p) => p.type === 'hour').value);
    const minute = Number(parts.find((p) => p.type === 'minute').value);
    const weekday = parts.find((p) => p.type === 'weekday').value;
    if (weekday === 'Sat' || weekday === 'Sun') return false;
    const mins = hour * 60 + minute;
    const open = 9 * 60 + 15;
    const close = 15 * 60 + 30;
    return mins >= open && mins < close;
}

function buildQuotePayload(symbol, rawQuote) {
    if (!rawQuote) {
        return {
            marketLive: false,
            regularMarketPrice: null,
            regularMarketChangePercent: null
        };
    }
    const indian = isIndianEquitySymbol(symbol);
    const live = indian ? isNseBseRegularSessionNow() : true;
    if (indian && !live) {
        return {
            marketLive: false,
            regularMarketPrice: null,
            regularMarketChangePercent: null
        };
    }
    return {
        marketLive: true,
        regularMarketPrice: rawQuote.regularMarketPrice,
        regularMarketChangePercent: rawQuote.regularMarketChangePercent
    };
}

app.get('/api/search', async (req, res) => {
    try {
        const query = req.query.q;
        if (!query) return res.status(400).json({ error: 'Query required' });
        const cacheKey = `search_${query}`;
        const cached = getCached(cacheKey);
        if (cached) return res.json(cached);

        let stocks = [];
        try {
            const results = await yahooFinance.search(query, {
                quotesCount: 15,
                newsCount: 0
            });
            stocks = results.quotes.filter(q => 
                q.isYahooFinance === true && (q.symbol.endsWith('.NS') || q.symbol.endsWith('.BO'))
            );
        } catch (apiError) {
            console.warn('Yahoo API failed, using fallback mock data for search.');
            if (query.toUpperCase().includes('REL')) {
                stocks = [{ symbol: 'RELIANCE.NS', shortname: 'Reliance Industries', exchange: 'NSE' }];
            } else if (query.toUpperCase().includes('TCS')) {
                stocks = [{ symbol: 'TCS.NS', shortname: 'Tata Consultancy', exchange: 'NSE' }];
            } else {
                stocks = [{ symbol: query.toUpperCase() + '.NS', shortname: query.toUpperCase(), exchange: 'NSE' }];
            }
        }
        
        setCache(cacheKey, stocks);
        res.json(stocks);
    } catch (e) {
        console.error('Search error:', e);
        res.status(500).json({ error: 'Failed' });
    }
});

app.get('/api/quote/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;
        const cacheKey = `quote_${symbol}`;
        const cachedRaw = getCached(cacheKey);
        if (cachedRaw !== null) {
            return res.json(buildQuotePayload(symbol, cachedRaw));
        }

        let rawQuote;
        try {
            rawQuote = await yahooFinance.quote(symbol);
        } catch (apiError) {
            console.warn(`Yahoo API failed for quote ${symbol}.`);
            return res.json(buildQuotePayload(symbol, null));
        }

        setCache(cacheKey, rawQuote);
        res.json(buildQuotePayload(symbol, rawQuote));
    } catch (e) {
        console.error('Quote error:', e);
        res.status(500).json({ error: 'Failed' });
    }
});

app.get('/api/history/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;
        const { range = '1mo', interval = '1d' } = req.query;
        
        const cacheKey = `history_${symbol}_${range}_${interval}`;
        const cached = getCached(cacheKey);
        if (cached) return res.json(cached);

        // Map frontend expected format
        const period1Map = {
            '1D': new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
            '5D': new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
            '1M': new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            '3M': new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
            '6M': new Date(Date.now() - 180 * 24 * 60 * 60 * 1000),
            '1Y': new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
            '5Y': new Date(Date.now() - 5 * 365 * 24 * 60 * 60 * 1000)
        };
        const intervalMap = {
            '1D': '5m',
            '5D': '15m',
            '1M': '1d',
            '3M': '1d',
            '6M': '1wk',
            '1Y': '1wk',
            '5Y': '1mo'
        };

        const period1 = period1Map[range] || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const reqInterval = intervalMap[range] || '1d';

        let rawQuotes = [];
        try {
            const result = await yahooFinance.chart(symbol, {
                period1: period1,
                interval: reqInterval
            });
            rawQuotes = result.quotes || [];
        } catch (apiError) {
            console.warn(`Yahoo API failed, using fallback mock data for history ${symbol}.`);
            // generate some random walk mock data
            let currentPrice = 2500;
            const now = new Date();
            for (let i = 0; i < 100; i++) {
                const date = new Date(period1.getTime() + (now.getTime() - period1.getTime()) * (i / 100));
                const volatility = currentPrice * 0.01;
                const open = currentPrice + (Math.random() - 0.5) * volatility;
                const high = open + Math.random() * volatility;
                const low = open - Math.random() * volatility;
                const close = open + (Math.random() - 0.5) * volatility;
                currentPrice = close;
                rawQuotes.push({ date, open, high, low, close });
            }
        }

        if (rawQuotes.length === 0) {
            console.warn(`No quotes returned for ${symbol}; using fallback mock series.`);
            let currentPrice = 2500;
            const now = new Date();
            for (let i = 0; i < 100; i++) {
                const date = new Date(period1.getTime() + (now.getTime() - period1.getTime()) * (i / 100));
                const volatility = currentPrice * 0.01;
                const open = currentPrice + (Math.random() - 0.5) * volatility;
                const high = open + Math.random() * volatility;
                const low = open - Math.random() * volatility;
                const close = open + (Math.random() - 0.5) * volatility;
                currentPrice = close;
                rawQuotes.push({ date, open, high, low, close });
            }
        }

        const formattedData = rawQuotes
            .filter(q => q.open !== null && q.close !== null)
            .map(q => {
                const isIntraday = reqInterval.includes('m') || reqInterval.includes('h');
                const time = isIntraday 
                    ? Math.floor(new Date(q.date).getTime() / 1000)
                    : new Date(q.date).toISOString().split('T')[0];
                return {
                    time,
                    open: q.open,
                    high: q.high,
                    low: q.low,
                    close: q.close,
                    value: q.close
                };
            });

        // lightweight chart sorts by time
        formattedData.sort((a,b) => {
            const ta = typeof a.time === 'string' ? new Date(a.time).getTime() : a.time * 1000;
            const tb = typeof b.time === 'string' ? new Date(b.time).getTime() : b.time * 1000;
            return ta - tb;
        });

        // Filter valid data points further to remove duplicate timestamp issue
        const uniqueData = Array.from(new Map(formattedData.map(item => [item.time, item])).values());

        setCache(cacheKey, uniqueData);
        res.json(uniqueData);
    } catch (e) {
        console.error('History error:', e);
        res.status(500).json({ error: 'Failed' });
    }
});

app.get('/api/industry/:symbol', async (req, res) => {
    res.json(['RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'INFY.NS', 'ICICIBANK.NS']);
});

app.listen(PORT, () => console.log(`Backend server running on port ${PORT}`));
