// Pluggable Market Data Provider Registry
// Built-in defaults: Binance (Spot/Futures) + Yahoo Finance / Gold-API
// Optional licensed feeds via .env: Polygon.io, TwelveData, Alpaca

function isBinanceSymbol(symbol) {
  const s = String(symbol || '').toUpperCase().trim();
  return /^BINANCE_(USDM|COINM):/i.test(s) || /^[A-Z0-9]{4,14}(USDT|USDC|BUSD)$/.test(s);
}

function mapIntervalForPolygon(interval) {
  const s = String(interval || '15m').toLowerCase();
  if (s.endsWith('mo')) return { mult: parseInt(s, 10) || 1, span: 'month' };
  if (s.endsWith('wk') || s.endsWith('w')) return { mult: parseInt(s, 10) || 1, span: 'week' };
  if (s.endsWith('d')) return { mult: parseInt(s, 10) || 1, span: 'day' };
  if (s.endsWith('h')) return { mult: parseInt(s, 10) || 1, span: 'hour' };
  return { mult: Math.max(1, parseInt(s, 10) || 15), span: 'minute' };
}

function mapIntervalForTwelveData(interval) {
  const map = { '1m': '1min', '5m': '5min', '15m': '15min', '30m': '30min', '1h': '1h', '4h': '4h', '1d': '1day', '1wk': '1week' };
  return map[String(interval || '15m').toLowerCase()] || '15min';
}

function mapIntervalForAlpaca(interval) {
  const map = { '1m': '1Min', '5m': '5Min', '15m': '15Min', '30m': '30Min', '1h': '1Hour', '4h': '4Hour', '1d': '1Day', '1wk': '1Week' };
  return map[String(interval || '15m').toLowerCase()] || '15Min';
}

function createDataProviderManager({
  fetchHttpsJson,
  fetchBinanceJson,
  parseYahooChartPayload,
  buildSpotMetalChart,
  resolveSpotMetalKind,
  env = process.env
}) {
  function getProviderStatus() {
    return [
      { id: 'binance', name: 'Binance Public (Spot & Futures)', builtIn: true, configured: true, markets: ['Crypto'] },
      { id: 'yahoo', name: 'Yahoo Finance / Global Feed', builtIn: true, configured: true, markets: ['US Stocks', 'NSE/BSE', 'Forex', 'Futures', 'ETFs', 'Bonds'] },
      { id: 'polygon', name: 'Polygon.io Institutional', builtIn: false, configured: Boolean(env.POLYGON_API_KEY), markets: ['US Stocks', 'Options', 'Forex', 'Crypto'] },
      { id: 'twelvedata', name: 'TwelveData Global Feed', builtIn: false, configured: Boolean(env.TWELVEDATA_API_KEY), markets: ['Stocks', 'Forex', 'Crypto', 'ETF'] },
      { id: 'alpaca', name: 'Alpaca Markets Data v2', builtIn: false, configured: Boolean(env.ALPACA_API_KEY && env.ALPACA_API_SECRET), markets: ['US Stocks', 'Crypto'] }
    ];
  }

  async function fetchFromPolygon(symbol, interval = '15m', limit = 200) {
    const apiKey = String(env.POLYGON_API_KEY || '').trim();
    if (!apiKey) throw new Error('POLYGON_API_KEY not configured');
    const cleanSym = String(symbol || '').toUpperCase().replace(/\.NS$|\.BO$/i, '');
    const safeLimit = Math.min(5000, Math.max(1, parseInt(limit, 10) || 200));
    const { mult, span } = mapIntervalForPolygon(interval);
    const to = Date.now();
    const daysBack = span === 'month' ? 1825 : (span === 'day' || span === 'week' ? 365 : 30);
    const from = to - daysBack * 86400000;
    const url = `https://api.polygon.io/v2/aggs/ticker/${encodeURIComponent(cleanSym)}/range/${mult}/${span}/${from}/${to}?adjusted=true&sort=asc&limit=${safeLimit}&apiKey=${encodeURIComponent(apiKey)}`;
    const json = await fetchHttpsJson(url);
    const rows = Array.isArray(json && json.results) ? json.results : [];
    const candles = rows
      .map((r) => [Math.floor(Number(r.t) / 1000), Number(r.o), Number(r.h), Number(r.l), Number(r.c), Number(r.v) || 0])
      .filter((c) => Number.isFinite(c[0]) && Number.isFinite(c[4]) && c[4] > 0);
    return { provider: 'polygon', symbol: cleanSym, interval, candles };
  }

  async function fetchFromTwelveData(symbol, interval = '15m', limit = 200) {
    const apiKey = String(env.TWELVEDATA_API_KEY || '').trim();
    if (!apiKey) throw new Error('TWELVEDATA_API_KEY not configured');
    const iv = mapIntervalForTwelveData(interval);
    const cleanSym = String(symbol || '').toUpperCase().replace(/=X$/i, '');
    const safeLimit = Math.min(1000, Math.max(1, parseInt(limit, 10) || 200));
    const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(cleanSym)}&interval=${encodeURIComponent(iv)}&outputsize=${safeLimit}&apikey=${encodeURIComponent(apiKey)}`;
    const json = await fetchHttpsJson(url);
    const vals = Array.isArray(json && json.values) ? [...json.values].reverse() : [];
    const candles = vals
      .map((r) => {
        const ts = Math.floor(Date.parse(r.datetime) / 1000);
        return [ts, parseFloat(r.open), parseFloat(r.high), parseFloat(r.low), parseFloat(r.close), parseFloat(r.volume) || 0];
      })
      .filter((c) => Number.isFinite(c[0]) && Number.isFinite(c[4]) && c[4] > 0);
    return { provider: 'twelvedata', symbol: cleanSym, interval, candles };
  }

  async function fetchFromAlpaca(symbol, interval = '15m', limit = 200) {
    const key = String(env.ALPACA_API_KEY || '').trim();
    const secret = String(env.ALPACA_API_SECRET || '').trim();
    if (!key || !secret) throw new Error('ALPACA_API_KEY / ALPACA_API_SECRET not configured');
    const iv = mapIntervalForAlpaca(interval);
    const cleanSym = String(symbol || '').toUpperCase().trim();
    const safeLimit = Math.min(1000, Math.max(1, parseInt(limit, 10) || 200));
    const url = `https://data.alpaca.markets/v2/stocks/${encodeURIComponent(cleanSym)}/bars?timeframe=${encodeURIComponent(iv)}&limit=${safeLimit}`;
    const json = await fetchHttpsJson(url, {
      'APCA-API-KEY-ID': key,
      'APCA-API-SECRET-KEY': secret
    });
    const bars = Array.isArray(json && json.bars) ? json.bars : [];
    const candles = bars
      .map((b) => [Math.floor(Date.parse(b.t) / 1000), Number(b.o), Number(b.h), Number(b.l), Number(b.c), Number(b.v) || 0])
      .filter((c) => Number.isFinite(c[0]) && Number.isFinite(c[4]) && c[4] > 0);
    return { provider: 'alpaca', symbol: cleanSym, interval, candles };
  }

  async function fetchHistory({ symbol, interval = '15m', range = '1mo', limit = 200, provider = 'auto' } = {}) {
    const rawSym = String(symbol || 'BTCUSDT').trim();
    if (!rawSym || rawSym.includes('..') || rawSym.includes('\\') || /[?#\x00-\x1f]/.test(rawSym) || !/^[A-Za-z0-9.^=:/_-]{1,32}$/.test(rawSym)) {
      throw new Error('Invalid symbol');
    }
    const sym = rawSym.toUpperCase();
    const safeLimit = Math.min(1000, Math.max(1, parseInt(limit, 10) || 200));
    const pref = String(provider || 'auto').toLowerCase();

    if (pref === 'polygon') return fetchFromPolygon(sym, interval, safeLimit);
    if (pref === 'twelvedata') return fetchFromTwelveData(sym, interval, safeLimit);
    if (pref === 'alpaca') return fetchFromAlpaca(sym, interval, safeLimit);

    if (pref === 'auto') {
      if (!isBinanceSymbol(sym) && !sym.endsWith('.NS') && !sym.endsWith('.BO')) {
        if (env.POLYGON_API_KEY) {
          try {
            const p = await fetchFromPolygon(sym, interval, safeLimit);
            if (p.candles.length > 0) return p;
          } catch {}
        }
        if (env.ALPACA_API_KEY && env.ALPACA_API_SECRET && /^[A-Z]{1,6}$/.test(sym)) {
          try {
            const a = await fetchFromAlpaca(sym, interval, safeLimit);
            if (a.candles.length > 0) return a;
          } catch {}
        }
        if (env.TWELVEDATA_API_KEY) {
          try {
            const t = await fetchFromTwelveData(sym, interval, safeLimit);
            if (t.candles.length > 0) return t;
          } catch {}
        }
      }
    }

    if (pref === 'binance' || (pref === 'auto' && isBinanceSymbol(sym))) {
      const m = sym.startsWith('BINANCE_USDM:') ? 'usdm' : (sym.startsWith('BINANCE_COINM:') ? 'coinm' : 'spot');
      const clean = sym.replace(/^BINANCE_(USDM|COINM):/i, '');
      const raw = await fetchBinanceJson('/klines', m, `symbol=${encodeURIComponent(clean)}&interval=${encodeURIComponent(interval)}&limit=${Math.min(500, safeLimit)}`);
      const candles = (Array.isArray(raw) ? raw : []).map((k) => [
        Math.floor(Number(k[0]) / 1000),
        parseFloat(k[1]),
        parseFloat(k[2]),
        parseFloat(k[3]),
        parseFloat(k[4]),
        parseFloat(k[5]) || 0
      ]);
      return { provider: 'binance', symbol: sym, interval, candles };
    }

    const spotKind = typeof resolveSpotMetalKind === 'function' ? resolveSpotMetalKind(sym) : null;
    if (spotKind && typeof buildSpotMetalChart === 'function') {
      const parsed = await buildSpotMetalChart(spotKind, interval, range);
      return { provider: 'spot-metal', symbol: sym, interval, candles: parsed ? parsed.candles : [] };
    }

    const yUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}&includePrePost=true`;
    const json = await fetchHttpsJson(yUrl);
    const parsed = parseYahooChartPayload(json, sym);
    return { provider: 'yahoo', symbol: sym, interval, candles: parsed ? parsed.candles : [] };
  }

  return {
    getProviderStatus,
    fetchHistory
  };
}

module.exports = { createDataProviderManager };
