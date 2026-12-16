// Server-Side Exchange-Wide Screener (5,000+ Symbols), Heatmap & Real Fundamentals Engine
// Discovers Binance all-spot pairs, SEC EDGAR US listed tickers, India NSE equities & global ETFs/indices,
// caches snapshots in memory/disk, and computes technicals in staggered background batches.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { SEC_HEADERS, createFinancialsProvider } = require('./financialsProvider');

const SCREENER_UNIVERSE = [
  // Crypto Majors
  { sym: 'BTCUSDT', name: 'Bitcoin', type: 'Crypto', sector: 'Layer 1', mcap: 1820, pe: 0, eps: 0, base: 92450 },
  { sym: 'ETHUSDT', name: 'Ethereum', type: 'Crypto', sector: 'Layer 1', mcap: 412, pe: 0, eps: 0, base: 3420 },
  { sym: 'SOLUSDT', name: 'Solana', type: 'Crypto', sector: 'Layer 1', mcap: 103, pe: 0, eps: 0, base: 218 },
  { sym: 'BNBUSDT', name: 'BNB', type: 'Crypto', sector: 'Exchange', mcap: 94, pe: 0, eps: 0, base: 652 },
  { sym: 'XRPUSDT', name: 'Ripple XRP', type: 'Crypto', sector: 'Payments', mcap: 85, pe: 0, eps: 0, base: 1.48 },
  { sym: 'DOGEUSDT', name: 'Dogecoin', type: 'Crypto', sector: 'Meme', mcap: 57, pe: 0, eps: 0, base: 0.39 },
  { sym: 'ADAUSDT', name: 'Cardano', type: 'Crypto', sector: 'Layer 1', mcap: 34, pe: 0, eps: 0, base: 0.98 },
  { sym: 'AVAXUSDT', name: 'Avalanche', type: 'Crypto', sector: 'Layer 1', mcap: 17, pe: 0, eps: 0, base: 42.5 },
  { sym: 'LINKUSDT', name: 'Chainlink', type: 'Crypto', sector: 'Oracle', mcap: 14, pe: 0, eps: 0, base: 22.8 },
  { sym: 'SUIUSDT', name: 'Sui', type: 'Crypto', sector: 'Layer 1', mcap: 11, pe: 0, eps: 0, base: 3.85 },
  { sym: 'DOTUSDT', name: 'Polkadot', type: 'Crypto', sector: 'Layer 0', mcap: 10, pe: 0, eps: 0, base: 7.4 },
  { sym: 'NEARUSDT', name: 'NEAR Protocol', type: 'Crypto', sector: 'AI / L1', mcap: 8, pe: 0, eps: 0, base: 6.2 },
  { sym: 'TONUSDT', name: 'Toncoin', type: 'Crypto', sector: 'Layer 1', mcap: 16, pe: 0, eps: 0, base: 5.9 },
  { sym: 'INJUSDT', name: 'Injective', type: 'Crypto', sector: 'DeFi L1', mcap: 3.2, pe: 0, eps: 0, base: 26.5 },
  { sym: 'APTUSDT', name: 'Aptos', type: 'Crypto', sector: 'Layer 1', mcap: 5.8, pe: 0, eps: 0, base: 11.4 },
  // US Equities
  { sym: 'NVDA', name: 'NVIDIA Corp', type: 'US Stocks', sector: 'Semiconductors', mcap: 3480, pe: 52, eps: 2.75, base: 142.8 },
  { sym: 'AAPL', name: 'Apple Inc', type: 'US Stocks', sector: 'Technology', mcap: 3460, pe: 34, eps: 6.72, base: 228.4 },
  { sym: 'MSFT', name: 'Microsoft Corp', type: 'US Stocks', sector: 'Software', mcap: 3160, pe: 35, eps: 12.1, base: 425.6 },
  { sym: 'AMZN', name: 'Amazon.com Inc', type: 'US Stocks', sector: 'E-Commerce', mcap: 2140, pe: 43, eps: 4.75, base: 204.1 },
  { sym: 'GOOGL', name: 'Alphabet Inc', type: 'US Stocks', sector: 'Internet', mcap: 2190, pe: 23, eps: 7.75, base: 178.9 },
  { sym: 'META', name: 'Meta Platforms', type: 'US Stocks', sector: 'Social', mcap: 1490, pe: 28, eps: 21.1, base: 592.3 },
  { sym: 'TSLA', name: 'Tesla Inc', type: 'US Stocks', sector: 'Auto / EV', mcap: 1110, pe: 86, eps: 4.05, base: 348.0 },
  { sym: 'AMD', name: 'Advanced Micro Devices', type: 'US Stocks', sector: 'Semiconductors', mcap: 228, pe: 41, eps: 3.44, base: 141.2 },
  { sym: 'JPM', name: 'JPMorgan Chase & Co', type: 'US Stocks', sector: 'Financials', mcap: 690, pe: 13, eps: 18.8, base: 244.5 },
  { sym: 'AVGO', name: 'Broadcom Inc', type: 'US Stocks', sector: 'Semiconductors', mcap: 838, pe: 39, eps: 4.6, base: 179.4 },
  { sym: 'NFLX', name: 'Netflix Inc', type: 'US Stocks', sector: 'Media', mcap: 382, pe: 44, eps: 20.1, base: 885.0 },
  { sym: 'ORCL', name: 'Oracle Corp', type: 'US Stocks', sector: 'Cloud / DB', mcap: 515, pe: 39, eps: 4.7, base: 186.0 },
  { sym: 'COST', name: 'Costco Wholesale', type: 'US Stocks', sector: 'Retail', mcap: 430, pe: 56, eps: 17.2, base: 968.0 },
  { sym: 'PLTR', name: 'Palantir Technologies', type: 'US Stocks', sector: 'AI Software', mcap: 145, pe: 180, eps: 0.36, base: 64.5 },
  { sym: 'COIN', name: 'Coinbase Global', type: 'US Stocks', sector: 'Fintech', mcap: 76, pe: 32, eps: 9.4, base: 304.0 },
  { sym: 'LLY', name: 'Eli Lilly and Co', type: 'US Stocks', sector: 'Healthcare', mcap: 785, pe: 84, eps: 9.8, base: 824.0 },
  { sym: 'V', name: 'Visa Inc', type: 'US Stocks', sector: 'Payments', mcap: 615, pe: 31, eps: 9.9, base: 311.5 },
  { sym: 'MA', name: 'Mastercard Inc', type: 'US Stocks', sector: 'Payments', mcap: 485, pe: 38, eps: 13.8, base: 525.0 },
  { sym: 'WMT', name: 'Walmart Inc', type: 'US Stocks', sector: 'Retail', mcap: 745, pe: 38, eps: 2.4, base: 92.4 },
  { sym: 'XOM', name: 'Exxon Mobil Corp', type: 'US Stocks', sector: 'Energy', mcap: 520, pe: 15, eps: 7.9, base: 118.2 },
  { sym: 'UNH', name: 'UnitedHealth Group', type: 'US Stocks', sector: 'Healthcare', mcap: 540, pe: 22, eps: 26.5, base: 585.0 },
  { sym: 'CRM', name: 'Salesforce Inc', type: 'US Stocks', sector: 'Software', mcap: 325, pe: 54, eps: 6.2, base: 334.0 },
  { sym: 'ASML', name: 'ASML Holding NV', type: 'US Stocks', sector: 'Semiconductors', mcap: 285, pe: 36, eps: 20.1, base: 722.0 },
  { sym: 'MU', name: 'Micron Technology', type: 'US Stocks', sector: 'Semiconductors', mcap: 115, pe: 26, eps: 3.9, base: 103.5 },
  { sym: 'INTC', name: 'Intel Corp', type: 'US Stocks', sector: 'Semiconductors', mcap: 96, pe: 28, eps: 0.8, base: 22.4 },
  // India NSE Equities
  { sym: 'RELIANCE.NS', name: 'Reliance Industries', type: 'India Stocks', sector: 'Energy', mcap: 205, pe: 26, eps: 48.6, base: 1265 },
  { sym: 'TCS.NS', name: 'Tata Consultancy', type: 'India Stocks', sector: 'IT Services', mcap: 179, pe: 30, eps: 137.5, base: 4125 },
  { sym: 'HDFCBANK.NS', name: 'HDFC Bank', type: 'India Stocks', sector: 'Banking', mcap: 158, pe: 19, eps: 91.4, base: 1738 },
  { sym: 'INFY.NS', name: 'Infosys Ltd', type: 'India Stocks', sector: 'IT Services', mcap: 92, pe: 27, eps: 68.7, base: 1855 },
  { sym: 'ICICIBANK.NS', name: 'ICICI Bank', type: 'India Stocks', sector: 'Banking', mcap: 109, pe: 19, eps: 68.1, base: 1295 },
  { sym: 'SBIN.NS', name: 'State Bank of India', type: 'India Stocks', sector: 'Banking', mcap: 88, pe: 10, eps: 82.6, base: 826 },
  { sym: 'BHARTIARTL.NS', name: 'Bharti Airtel', type: 'India Stocks', sector: 'Telecom', mcap: 112, pe: 54, eps: 30.1, base: 1624 },
  { sym: 'TATAMOTORS.NS', name: 'Tata Motors', type: 'India Stocks', sector: 'Auto', mcap: 35, pe: 11, eps: 71.3, base: 785 },
  { sym: 'ITC.NS', name: 'ITC Ltd', type: 'India Stocks', sector: 'FMCG', mcap: 70, pe: 28, eps: 16.7, base: 468 },
  { sym: 'BAJFINANCE.NS', name: 'Bajaj Finance', type: 'India Stocks', sector: 'NBFC', mcap: 51, pe: 29, eps: 237.5, base: 6890 },
  { sym: 'LT.NS', name: 'Larsen & Toubro', type: 'India Stocks', sector: 'Infrastructure', mcap: 58, pe: 36, eps: 98.2, base: 3620 },
  { sym: 'AXISBANK.NS', name: 'Axis Bank', type: 'India Stocks', sector: 'Banking', mcap: 43, pe: 14, eps: 84.5, base: 1175 },
  { sym: 'KOTAKBANK.NS', name: 'Kotak Mahindra Bank', type: 'India Stocks', sector: 'Banking', mcap: 42, pe: 19, eps: 92.1, base: 1765 },
  { sym: 'MARUTI.NS', name: 'Maruti Suzuki', type: 'India Stocks', sector: 'Auto', mcap: 44, pe: 25, eps: 468.0, base: 11420 },
  { sym: 'TITAN.NS', name: 'Titan Company', type: 'India Stocks', sector: 'Consumer', mcap: 36, pe: 82, eps: 41.2, base: 3380 },
  { sym: 'SUNPHARMA.NS', name: 'Sun Pharma', type: 'India Stocks', sector: 'Healthcare', mcap: 52, pe: 41, eps: 44.1, base: 1825 },
  { sym: 'WIPRO.NS', name: 'Wipro Ltd', type: 'India Stocks', sector: 'IT Services', mcap: 37, pe: 26, eps: 22.1, base: 575 },
  { sym: 'HCLTECH.NS', name: 'HCL Technologies', type: 'India Stocks', sector: 'IT Services', mcap: 61, pe: 30, eps: 61.5, base: 1860 },
  { sym: 'HINDUNILVR.NS', name: 'Hindustan Unilever', type: 'India Stocks', sector: 'FMCG', mcap: 68, pe: 55, eps: 43.8, base: 2410 },
  { sym: 'ASIANPAINT.NS', name: 'Asian Paints', type: 'India Stocks', sector: 'Consumer', mcap: 28, pe: 49, eps: 49.5, base: 2420 },
  { sym: 'NTPC.NS', name: 'NTPC Ltd', type: 'India Stocks', sector: 'Power', mcap: 44, pe: 18, eps: 21.4, base: 382 },
  { sym: 'ONGC.NS', name: 'Oil & Natural Gas Corp', type: 'India Stocks', sector: 'Energy', mcap: 39, pe: 8, eps: 32.1, base: 256 },
  { sym: 'POWERGRID.NS', name: 'Power Grid Corp', type: 'India Stocks', sector: 'Utilities', mcap: 36, pe: 19, eps: 16.8, base: 318 },
  { sym: 'ADANIENT.NS', name: 'Adani Enterprises', type: 'India Stocks', sector: 'Conglomerate', mcap: 34, pe: 62, eps: 41.0, base: 2520 },
  { sym: 'ADANIPORTS.NS', name: 'Adani Ports & SEZ', type: 'India Stocks', sector: 'Logistics', mcap: 31, pe: 28, eps: 44.5, base: 1245 },
  { sym: 'TATASTEEL.NS', name: 'Tata Steel Ltd', type: 'India Stocks', sector: 'Metals', mcap: 22, pe: 24, eps: 6.1, base: 148 },
  { sym: 'JSWSTEEL.NS', name: 'JSW Steel Ltd', type: 'India Stocks', sector: 'Metals', mcap: 28, pe: 31, eps: 31.2, base: 965 },
  { sym: 'ZOMATO.NS', name: 'Eternal (Zomato) Ltd', type: 'India Stocks', sector: 'Consumer Tech', mcap: 30, pe: 210, eps: 1.2, base: 252 },
  { sym: 'HAL.NS', name: 'Hindustan Aeronautics', type: 'India Stocks', sector: 'Defense', mcap: 33, pe: 35, eps: 118.0, base: 4180 },
  { sym: 'BEL.NS', name: 'Bharat Electronics', type: 'India Stocks', sector: 'Defense', mcap: 26, pe: 46, eps: 6.4, base: 294 },
  { sym: 'TRENT.NS', name: 'Trent Ltd', type: 'India Stocks', sector: 'Retail', mcap: 29, pe: 145, eps: 47.0, base: 6820 },
  { sym: 'M&M.NS', name: 'Mahindra & Mahindra', type: 'India Stocks', sector: 'Auto', mcap: 44, pe: 31, eps: 96.5, base: 2980 },
  // ETFs, Indices, Bonds, Forex & Commodities
  { sym: '^NSEI', name: 'NIFTY 50 Index', type: 'Indices', sector: 'India Index', mcap: 0, pe: 22, eps: 0, base: 24250 },
  { sym: '^NSEBANK', name: 'BANK NIFTY Index', type: 'Indices', sector: 'India Index', mcap: 0, pe: 16, eps: 0, base: 51900 },
  { sym: '^GSPC', name: 'S&P 500 Index', type: 'Indices', sector: 'US Index', mcap: 0, pe: 25, eps: 0, base: 5980 },
  { sym: '^IXIC', name: 'Nasdaq Composite', type: 'Indices', sector: 'US Index', mcap: 0, pe: 32, eps: 0, base: 19200 },
  { sym: 'SPY', name: 'SPDR S&P 500 ETF', type: 'ETFs', sector: 'US Index', mcap: 615, pe: 24, eps: 24.9, base: 598.4 },
  { sym: 'QQQ', name: 'Invesco QQQ Trust', type: 'ETFs', sector: 'Nasdaq 100', mcap: 310, pe: 31, eps: 16.5, base: 512.8 },
  { sym: 'NIFTYBEES.NS', name: 'Nippon India Nifty BeES', type: 'ETFs', sector: 'India Index', mcap: 4, pe: 22, eps: 12.8, base: 282.5 },
  { sym: '^TNX', name: 'US 10Y Treasury Yield (%)', type: 'Bonds', sector: 'Sovereign Yield', mcap: 0, pe: 0, eps: 0, base: 4.24 },
  { sym: 'TLT', name: 'iShares 20+ Year Treasury ETF', type: 'Bonds', sector: 'Treasury ETF', mcap: 61, pe: 0, eps: 0, base: 91.6 },
  { sym: 'EURUSD=X', name: 'EUR / USD', type: 'Forex', sector: 'FX Major', mcap: 0, pe: 0, eps: 0, base: 1.054 },
  { sym: 'GC=F', name: 'Gold Futures', type: 'Commodities', sector: 'Metals', mcap: 0, pe: 0, eps: 0, base: 2650 },
  { sym: 'CL=F', name: 'Crude Oil', type: 'Commodities', sector: 'Energy', mcap: 0, pe: 0, eps: 0, base: 69.2 }
];

function computeIndicatorsFromCandles(candles) {
  if (!Array.isArray(candles) || candles.length < 22) return null;
  const n = candles.length - 1;
  const close = candles[n][4];
  const prevClose = candles[n - 1][4] || close;
  const chg = prevClose > 0 ? ((close - prevClose) / prevClose) * 100 : 0;

  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= 14; i++) {
    const diff = candles[i][4] - candles[i - 1][4];
    if (diff > 0) gains += diff;
    else losses -= diff;
  }
  let avgG = gains / 14;
  let avgL = losses / 14;
  for (let i = 15; i <= n; i++) {
    const diff = candles[i][4] - candles[i - 1][4];
    avgG = (avgG * 13 + (diff > 0 ? diff : 0)) / 14;
    avgL = (avgL * 13 + (diff < 0 ? -diff : 0)) / 14;
  }
  const rsi = avgL === 0 ? (avgG === 0 ? 50 : 100) : 100 - 100 / (1 + avgG / avgL);

  const calcLastEma = (p) => {
    const k = 2 / (p + 1);
    let e = candles[0][4];
    for (let i = 1; i <= n; i++) e = candles[i][4] * k + e * (1 - k);
    return e;
  };
  const ema9 = calcLastEma(9);
  const ema21 = calcLastEma(21);
  let sma20Sum = 0;
  for (let i = n - 19; i <= n; i++) sma20Sum += candles[i][4];
  const sma20 = sma20Sum / 20;

  let trSum = 0;
  for (let i = n - 13; i <= n; i++) {
    const h = candles[i][2];
    const l = candles[i][3];
    const pc = candles[i - 1][4];
    trSum += Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
  }
  const atrPct = close > 0 ? ((trSum / 14) / close) * 100 : 1.5;

  let score = 0;
  score += close > ema9 ? 1 : -1;
  score += close > ema21 ? 1 : -1;
  score += close > sma20 ? 1 : -1;
  score += ema9 > ema21 ? 1 : -1;
  if (rsi >= 55) score += 1;
  else if (rsi <= 45) score -= 1;

  const signal =
    score >= 4 ? 'STRONG BUY'
      : score >= 2 ? 'BUY'
        : score <= -4 ? 'STRONG SELL'
          : score <= -2 ? 'SELL' : 'NEUTRAL';

  let avgVol = 0;
  const vWin = Math.min(20, n);
  for (let i = n - vWin; i < n; i++) avgVol += (candles[i][5] || 0);
  avgVol = vWin > 0 ? avgVol / vWin : 0;
  const curVol = candles[n][5] || 0;
  const volSurgePct = avgVol > 0 ? Number((((curVol - avgVol) / avgVol) * 100).toFixed(1)) : 0;

  let winHi = -Infinity;
  for (let i = 0; i < n; i++) if (candles[i][2] > winHi) winHi = candles[i][2];
  const breakout = winHi > 0 && close >= winHi * 0.992;

  const prev7Idx = Math.max(0, n - 7);
  const perf1w = candles[prev7Idx][4] > 0 ? Number((((close - candles[prev7Idx][4]) / candles[prev7Idx][4]) * 100).toFixed(2)) : 0;

  return {
    price: Number(close),
    chg: Number(chg.toFixed(2)),
    perf1w,
    rsi: Math.round(rsi),
    ema9: Number(ema9.toFixed(4)),
    ema21: Number(ema21.toFixed(4)),
    sma20: Number(sma20.toFixed(4)),
    atrPct: Number(atrPct.toFixed(2)),
    volSurgePct,
    breakout,
    signal
  };
}

function deriveTickerHeuristics(price, chg, high, low, quoteVolume = 0, existing = {}) {
  const rsi = existing.indicatorsFresh
    ? existing.rsi
    : Math.round(Math.max(16, Math.min(88, 50 + chg * 3.4)));
  const rangePct = (price > 0 && high > 0 && low > 0 && high >= low)
    ? Number((((high - low) / price) * 100).toFixed(2))
    : (existing.atrPct || 2.1);
  const ema9 = existing.indicatorsFresh ? existing.ema9 : Number((price * (1 - chg * 0.0025)).toFixed(4));
  const ema21 = existing.indicatorsFresh ? existing.ema21 : Number((price * (1 - chg * 0.0055)).toFixed(4));
  const sma20 = existing.indicatorsFresh ? existing.sma20 : ema21;
  const signal = existing.indicatorsFresh
    ? existing.signal
    : (chg >= 2.8 ? 'STRONG BUY' : chg >= 0.4 ? 'BUY' : chg <= -2.8 ? 'STRONG SELL' : chg <= -0.4 ? 'SELL' : 'NEUTRAL');
  const breakout = existing.indicatorsFresh
    ? Boolean(existing.breakout)
    : Boolean(high > 0 && price >= high * 0.988 && chg > 1.2);
  const volSurgePct = existing.indicatorsFresh
    ? (existing.volSurgePct || 0)
    : (quoteVolume > 5e7 ? 85 : quoteVolume > 1e7 ? 38 : quoteVolume > 1e6 ? 12 : 0);
  return { rsi, atrPct: rangePct, ema9, ema21, sma20, signal, breakout, volSurgePct };
}

function createScreenerEngine({
  marketHub,
  fetchBinanceJson,
  fetchHttpsJson,
  parseYahooChartPayload,
  runWithConcurrency,
  enableDiskCache = false,
  env = process.env
}) {
  const indexCachePath = path.join(os.tmpdir(), 'chartphisher_screener_index_v2.json');
  const secCikMap = new Map(); // TICKER -> CIK
  const secCatalog = new Map(); // sym -> { sym, name, type, sector, mcap, pe, eps, base, cik }
  const curatedMap = new Map(SCREENER_UNIVERSE.map((r) => [r.sym, r]));
  const deepCache = new Map(); // sym -> metrics from OHLCV candles

  let lastSnapshot = null;
  let lastSecFetchAt = 0;
  let deepCursor = 0;
  let secQuoteCursor = 0;
  let inFlightUniverseBuild = null;
  let workerStats = {
    isScanning: false,
    universeSize: SCREENER_UNIVERSE.length,
    enrichedCount: 0,
    lastCycleMs: 0,
    lastUpdatedAt: 0,
    sources: { curated: SCREENER_UNIVERSE.length, binance: 0, secEdgar: 0 }
  };

  if (enableDiskCache) {
    try {
      if (fs.existsSync(indexCachePath)) {
        const saved = JSON.parse(fs.readFileSync(indexCachePath, 'utf8'));
        if (saved && Array.isArray(saved.rows) && saved.rows.length > 0) {
          lastSnapshot = saved;
          workerStats.universeSize = saved.rows.length;
          workerStats.lastUpdatedAt = saved.updatedAt || Date.now();
          saved.rows.forEach((r) => { if (r.cik) secCikMap.set(r.sym, r.cik); });
        }
      }
    } catch { }
  }

  const financialsProvider = createFinancialsProvider({
    fetchHttpsJson,
    getSecCikForSymbol: (sym) => secCikMap.get(String(sym || '').toUpperCase()) || null,
    env
  });

  async function refreshSecRegistry() {
    const now = Date.now();
    if (secCatalog.size > 500 && (now - lastSecFetchAt) < 12 * 3600 * 1000) return;
    lastSecFetchAt = now;
    try {
      const payload = await fetchHttpsJson('https://www.sec.gov/files/company_tickers.json', { headers: SEC_HEADERS });
      if (!payload || typeof payload !== 'object' || payload.chart) return;
      const entries = Array.isArray(payload) ? payload : Object.values(payload);
      let loaded = 0;
      for (const item of entries) {
        if (!item || !item.ticker) continue;
        const sym = String(item.ticker).toUpperCase().trim();
        if (!/^[A-Z0-9.-]{1,10}$/.test(sym)) continue;
        const cik = String(item.cik_str || '').padStart(10, '0');
        secCikMap.set(sym, cik);
        if (!curatedMap.has(sym) && !secCatalog.has(sym)) {
          secCatalog.set(sym, {
            sym,
            name: String(item.title || sym).slice(0, 64),
            type: 'US Stocks',
            sector: 'US Listed Equity',
            mcap: 0,
            pe: 0,
            eps: 0,
            base: 0,
            cik
          });
        }
        loaded++;
      }
      workerStats.sources.secEdgar = loaded;
    } catch { }
  }

  async function computeLiveUniverse(force = false) {
    const runBuild = async () => {
      const tStart = Date.now();
      workerStats.isScanning = true;

      try {
        await refreshSecRegistry();

        const binanceMap = new Map();
        try {
          // Single exchange-wide request fetches ALL active Binance spot pairs (2,000+ symbols)
          const tickers = await fetchBinanceJson('/ticker/24hr', 'spot', '');
          if (Array.isArray(tickers)) {
            tickers.forEach((t) => {
              if (!t || !t.symbol) return;
              const price = parseFloat(t.lastPrice);
              if (!Number.isFinite(price) || price <= 0) return;
              binanceMap.set(t.symbol, {
                sym: t.symbol,
                price,
                chg: parseFloat(t.priceChangePercent) || 0,
                high: parseFloat(t.highPrice) || price,
                low: parseFloat(t.lowPrice) || price,
                volume: parseFloat(t.volume) || 0,
                quoteVolume: parseFloat(t.quoteVolume) || 0
              });
            });
          }
        } catch { }

        // Batch live equity snapshots:
        // 1) Optional Polygon US Market-Wide Snapshot (enriches 5,000+ US tickers in 1 call)
        // 2) Chunked Yahoo v7/finance/quote batches across curated equities + rotating SEC US slice
        const yahooQuoteMap = new Map();
        const polygonKey = String(env.POLYGON_API_KEY || '').trim();
        if (polygonKey) {
          try {
            const snapRaw = await fetchHttpsJson(`https://api.polygon.io/v2/snapshot/locale/us/markets/stocks/tickers?apiKey=${encodeURIComponent(polygonKey)}`);
            if (snapRaw && Array.isArray(snapRaw.tickers)) {
              snapRaw.tickers.forEach((tk) => {
                if (!tk || !tk.ticker) return;
                const price = Number(tk.lastTrade?.p ?? tk.day?.c ?? tk.prevDay?.c);
                if (!Number.isFinite(price) || price <= 0) return;
                yahooQuoteMap.set(String(tk.ticker).toUpperCase(), {
                  price,
                  chg: Number(tk.todaysChangePerc) || 0,
                  high: Number(tk.day?.h || price),
                  low: Number(tk.day?.l || price),
                  volume: Number(tk.day?.v) || 0,
                  quoteVolume: (Number(tk.day?.v) || 0) * price
                });
              });
            }
          } catch { }
        }

        const nonCryptoCurated = SCREENER_UNIVERSE.filter((r) => r.type !== 'Crypto').map((r) => r.sym);
        const secKeys = Array.from(secCatalog.keys());
        const secSlice = [];
        for (let i = 0; i < Math.min(100, secKeys.length); i++) {
          secSlice.push(secKeys[(secQuoteCursor + i) % secKeys.length]);
        }
        if (secKeys.length > 0) secQuoteCursor = (secQuoteCursor + Math.min(100, secKeys.length)) % secKeys.length;

        const batchSyms = Array.from(new Set([...nonCryptoCurated, ...secSlice]));
        const chunks = [];
        for (let i = 0; i < batchSyms.length; i += 50) chunks.push(batchSyms.slice(i, i + 50));

        await runWithConcurrency(chunks, 3, async (chunk) => {
          try {
            const qRaw = await fetchHttpsJson(`https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(chunk.join(','))}`);
            const list = qRaw && qRaw.quoteResponse && qRaw.quoteResponse.result;
            if (Array.isArray(list)) {
              list.forEach((it) => {
                if (!it || !it.symbol) return;
                const prev = yahooQuoteMap.get(it.symbol) || {};
                yahooQuoteMap.set(it.symbol, {
                  ...prev,
                  price: Number.isFinite(Number(it.regularMarketPrice)) ? Number(it.regularMarketPrice) : prev.price,
                  chg: Number.isFinite(Number(it.regularMarketChangePercent)) ? Number(it.regularMarketChangePercent) : (prev.chg || 0),
                  high: Number(it.regularMarketDayHigh || it.fiftyTwoWeekHigh || prev.high || it.regularMarketPrice),
                  low: Number(it.regularMarketDayLow || it.fiftyTwoWeekLow || prev.low || it.regularMarketPrice),
                  mcap: Number.isFinite(Number(it.marketCap)) ? Number((Number(it.marketCap) / 1e9).toFixed(2)) : (prev.mcap ?? null),
                  pe: Number.isFinite(Number(it.trailingPE)) ? Number(Number(it.trailingPE).toFixed(1)) : (prev.pe ?? null),
                  eps: Number.isFinite(Number(it.epsTrailingTwelveMonths)) ? Number(Number(it.epsTrailingTwelveMonths).toFixed(2)) : (prev.eps ?? null),
                  volume: Number(it.regularMarketVolume) || prev.volume || 0,
                  fiftyTwoWeekHigh: Number(it.fiftyTwoWeekHigh) || prev.fiftyTwoWeekHigh || null
                });
              });
            }
          } catch { }
        });

        // Sliding-window OHLCV deep indicator refresh: curated rotation + top active Binance USDT + SEC US equity slice
        const curatedList = SCREENER_UNIVERSE;
        const batchSize = Math.min(24, curatedList.length);
        const batchTargets = [];
        for (let k = 0; k < batchSize; k++) {
          batchTargets.push(curatedList[(deepCursor + k) % curatedList.length]);
        }
        deepCursor = (deepCursor + batchSize) % curatedList.length;

        const seenDeep = new Set(batchTargets.map(x => x.sym));
        const topBinance = Array.from(binanceMap.values())
          .filter(b => b.sym.endsWith('USDT') && !seenDeep.has(b.sym))
          .sort((a, b) => (b.quoteVolume || 0) - (a.quoteVolume || 0))
          .slice(0, 12)
          .map(b => ({ sym: b.sym, type: 'Crypto' }));
        topBinance.forEach(x => { seenDeep.add(x.sym); batchTargets.push(x); });

        for (const sym of secSlice.slice(0, 8)) {
          if (!seenDeep.has(sym)) {
            seenDeep.add(sym);
            batchTargets.push({ sym, type: 'US Stocks' });
          }
        }

        await runWithConcurrency(batchTargets, 6, async (meta) => {
          let candles = null;
          try {
            if (meta.type === 'Crypto') {
              const raw = await fetchBinanceJson('/klines', 'spot', `symbol=${encodeURIComponent(meta.sym)}&interval=1h&limit=40`);
              if (Array.isArray(raw)) {
                candles = raw
                  .map((k) => [Math.floor(Number(k[0]) / 1000), parseFloat(k[1]), parseFloat(k[2]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[5]) || 0])
                  .filter((c) => Number.isFinite(c[0]) && Number.isFinite(c[4]) && c[4] > 0);
              }
            } else {
              const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(meta.sym)}?interval=1d&range=3mo`;
              const raw = await fetchHttpsJson(url);
              const parsed = parseYahooChartPayload(raw, meta.sym);
              if (parsed && Array.isArray(parsed.candles) && parsed.candles.length) {
                candles = parsed.candles;
              }
            }
          } catch { }
          const metrics = computeIndicatorsFromCandles(candles);
          if (metrics) {
            if (deepCache.size > 600 && !deepCache.has(meta.sym)) {
              const oldest = deepCache.keys().next().value;
              if (oldest) deepCache.delete(oldest);
            }
            deepCache.set(meta.sym, { ...metrics, indicatorsFresh: true, updatedAt: Date.now() });
          }
        });

        // Build unified Exchange-Wide Symbol Rows (Curated + All Binance Spot Pairs + SEC US Equities)
        const rowMap = new Map();

        const makeRow = (meta, live = null) => {
          const deep = deepCache.get(meta.sym);
          const price = (live && Number.isFinite(live.price)) ? live.price : (deep ? deep.price : meta.base);
          const chg = (live && Number.isFinite(live.chg)) ? Number(live.chg.toFixed(2)) : (deep ? deep.chg : 0);
          const h = deriveTickerHeuristics(price, chg, live?.high || price, live?.low || price, live?.quoteVolume || 0, deep || {});
          const fiftyTwoHigh = (live && live.fiftyTwoWeekHigh > 0) ? live.fiftyTwoWeekHigh : null;
          const dist52wPct = (fiftyTwoHigh && price > 0) ? Number((((price - fiftyTwoHigh) / fiftyTwoHigh) * 100).toFixed(2)) : null;
          const breakout = Boolean(h.breakout || (fiftyTwoHigh && price >= fiftyTwoHigh * 0.99));
          return {
            sym: meta.sym,
            name: meta.name,
            type: meta.type,
            sector: meta.sector,
            mcap: (live && live.mcap !== null && live.mcap !== undefined) ? live.mcap : (meta.mcap || 0),
            pe: (live && live.pe !== null && live.pe !== undefined) ? live.pe : (meta.pe || 0),
            eps: (live && live.eps !== null && live.eps !== undefined) ? live.eps : (meta.eps || 0),
            cik: meta.cik || secCikMap.get(meta.sym) || null,
            quoteVolume: live?.quoteVolume || live?.volume || 0,
            price,
            chg,
            perf1w: deep ? (deep.perf1w ?? chg) : chg,
            dist52wPct,
            rsi: h.rsi,
            ema9: h.ema9,
            ema21: h.ema21,
            sma20: h.sma20,
            atrPct: h.atrPct,
            volSurgePct: h.volSurgePct,
            breakout,
            signal: h.signal,
            enriched: Boolean(deep)
          };
        };

        for (const meta of SCREENER_UNIVERSE) {
          const live = meta.type === 'Crypto' ? binanceMap.get(meta.sym) : yahooQuoteMap.get(meta.sym);
          rowMap.set(meta.sym, makeRow(meta, live));
        }

        let binanceExtraCount = 0;
        for (const [sym, q] of binanceMap.entries()) {
          binanceExtraCount++;
          if (rowMap.has(sym)) continue;
          const quoteAsset = sym.endsWith('USDT') ? 'USDT' : (sym.endsWith('USDC') ? 'USDC' : (sym.endsWith('FDUSD') ? 'FDUSD' : (sym.endsWith('BTC') ? 'BTC' : 'Spot')));
          const baseName = quoteAsset !== 'Spot' ? sym.slice(0, -quoteAsset.length) : sym;
          rowMap.set(sym, makeRow({
            sym,
            name: `${baseName} / ${quoteAsset}`,
            type: 'Crypto',
            sector: `${quoteAsset} Spot`,
            mcap: Number(((q.quoteVolume || 0) / 1e7).toFixed(2)),
            pe: 0,
            eps: 0,
            base: q.price
          }, q));
        }

        for (const [sym, meta] of secCatalog.entries()) {
          if (rowMap.has(sym)) continue;
          rowMap.set(sym, makeRow(meta, yahooQuoteMap.get(sym) || null));
        }

        const outRows = Array.from(rowMap.values());
        const snap = {
          updatedAt: Date.now(),
          count: outRows.length,
          rows: outRows
        };
        lastSnapshot = snap;

        workerStats = {
          isScanning: false,
          universeSize: outRows.length,
          enrichedCount: deepCache.size,
          lastCycleMs: Date.now() - tStart,
          lastUpdatedAt: snap.updatedAt,
          sources: {
            curated: SCREENER_UNIVERSE.length,
            binance: binanceExtraCount,
            secEdgar: secCatalog.size
          }
        };

        if (enableDiskCache) {
          try { fs.writeFileSync(indexCachePath, JSON.stringify(snap), 'utf8'); } catch { }
        }

        return snap;
      } finally {
        workerStats.isScanning = false;
      }
    };

    if (force || !marketHub) {
      if (inFlightUniverseBuild) return inFlightUniverseBuild;
      inFlightUniverseBuild = runBuild().finally(() => { inFlightUniverseBuild = null; });
      return inFlightUniverseBuild;
    }
    return marketHub.cachedFetch('screener:universe:v2', 55000, runBuild);
  }

  async function scan({
    filter = 'all',
    search = '',
    formula = 'none',
    sortBy = 'mcap',
    sortDir = 'desc',
    page = 1,
    limit = 150,
    force = false
  } = {}) {
    const snap = (!force && lastSnapshot && (Date.now() - lastSnapshot.updatedAt) < 55000)
      ? lastSnapshot
      : await computeLiveUniverse(Boolean(force));

    const q = String(search || '').trim().toLowerCase();
    const f = String(filter || 'all').toLowerCase();
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.max(10, Math.min(500, parseInt(limit, 10) || 150));

    const filtered = [];
    for (let i = 0; i < snap.rows.length; i++) {
      const r = snap.rows[i];
      const t = (r.type || '').toLowerCase();
      if (q && !r.sym.toLowerCase().includes(q) && !r.name.toLowerCase().includes(q) && !(r.sector || '').toLowerCase().includes(q)) continue;
      if (f === 'stocks' && !t.includes('stock')) continue;
      if (f === 'us' && t !== 'us stocks') continue;
      if (f === 'india' && t !== 'india stocks') continue;
      if (f === 'etfs' && t !== 'etfs') continue;
      if (f === 'crypto' && t !== 'crypto') continue;
      if (f === 'bonds' && t !== 'bonds') continue;
      if (f === 'forex' && t !== 'forex') continue;
      if (f === 'commodities' && t !== 'commodities') continue;
      if (f === 'indices' && t !== 'indices') continue;
      if (f === 'gainers' && r.chg <= 2) continue;
      if (f === 'losers' && r.chg >= -1) continue;
      if (f === 'oversold' && r.rsi >= 45) continue;
      if (f === 'overbought' && r.rsi <= 65) continue;
      if (f === 'breakout' && !r.breakout) continue;
      if (f === 'vol_surge' && (r.volSurgePct || 0) < 30) continue;

      let pineMatch = '—';
      if (formula === 'ema_bull') pineMatch = r.ema9 > r.ema21 ? 'MATCH ▲' : 'SELL ▼';
      else if (formula === 'rsi_bounce') pineMatch = r.rsi < 45 ? 'MATCH ▲' : 'No Match';
      else if (formula === 'sma_breakout') pineMatch = r.price > r.sma20 ? 'MATCH ▲' : 'No Match';
      else if (formula === 'high_vol_surge') pineMatch = (r.volSurgePct || 0) >= 35 ? 'MATCH ▲' : 'No Match';
      else if (formula === '52w_breakout') pineMatch = r.breakout ? 'MATCH ▲' : 'No Match';

      filtered.push({ ...r, pineMatch });
    }

    const dir = String(sortDir).toLowerCase() === 'asc' ? 1 : -1;
    const validSort = new Set(['mcap', 'chg', 'perf1w', 'dist52wPct', 'rsi', 'atrPct', 'volSurgePct', 'quoteVolume', 'price', 'pe', 'sym']);
    const sKey = validSort.has(sortBy) ? sortBy : 'mcap';

    filtered.sort((a, b) => {
      if (sKey === 'sym') return dir * String(a.sym).localeCompare(String(b.sym));
      const va = Number(a[sKey]) || 0;
      const vb = Number(b[sKey]) || 0;
      if (va !== vb) return dir * (va - vb);
      return (Number(b.quoteVolume) || 0) - (Number(a.quoteVolume) || 0);
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const clampedPage = Math.min(safePage, totalPages);
    const start = (clampedPage - 1) * safeLimit;
    const rows = filtered.slice(start, start + safeLimit);

    return {
      ok: true,
      updatedAt: snap.updatedAt,
      totalUniverse: snap.rows.length,
      total,
      page: clampedPage,
      limit: safeLimit,
      totalPages,
      worker: workerStats,
      rows
    };
  }

  async function getHeatmap(group = 'all') {
    const snap = await computeLiveUniverse(false);
    const g = String(group || 'all').toLowerCase();
    const items = snap.rows.filter((r) => {
      if (g === 'crypto') return r.type === 'Crypto';
      if (g === 'us') return r.type === 'US Stocks';
      if (g === 'india') return r.type === 'India Stocks';
      if (g === 'etfs') return r.type === 'ETFs';
      return true;
    }).slice(0, 120);
    return { ok: true, group: g, updatedAt: snap.updatedAt, items };
  }

  async function getFundamentals(symbol) {
    const sym = String(symbol || 'NVDA').toUpperCase().trim();
    const meta = curatedMap.get(sym) || secCatalog.get(sym) || {
      sym,
      name: sym,
      type: (sym.endsWith('USDT') || sym.endsWith('USDC')) ? 'Crypto' : (sym.endsWith('.NS') || sym.endsWith('.BO') ? 'India Stocks' : 'US Stocks'),
      sector: sym.endsWith('USDT') ? 'Digital Assets' : 'Equities',
      mcap: 0,
      pe: 0,
      eps: 0,
      base: 0
    };

    const loadFn = () => financialsProvider.loadRealFundamentals(sym, meta);
    if (!marketHub) return loadFn();
    return marketHub.cachedFetch(`fundamentals:v2:${sym}`, 900000, loadFn);
  }

  async function getFinancialCalendar(symbols) {
    const syms = Array.isArray(symbols) && symbols.length > 0
      ? symbols
      : ['NVDA', 'AAPL', 'MSFT', 'AMZN', 'META', 'TSLA', 'RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS'];
    const list = await runWithConcurrency(syms.slice(0, 16), 4, async (sym) => {
      try {
        const f = await getFundamentals(sym);
        return {
          symbol: f.symbol,
          name: f.name,
          sector: f.sector,
          nextEarningsDate: f.nextEarningsDate || null,
          exDividendDate: f.exDividendDate || null,
          dividendYieldPct: f.dividendYieldPct || 0,
          eps: f.eps || 0,
          dataSource: f.dataSource
        };
      } catch {
        return null;
      }
    });
    return {
      ok: true,
      updatedAt: Date.now(),
      events: list.filter(Boolean)
    };
  }

  function getStatus() {
    return {
      ok: true,
      ...workerStats,
      secRegistryLoaded: secCatalog.size
    };
  }

  return {
    SCREENER_UNIVERSE,
    computeIndicatorsFromCandles,
    scan,
    getHeatmap,
    getFundamentals,
    getFinancialCalendar,
    getStatus
  };
}

module.exports = {
  SCREENER_UNIVERSE,
  computeIndicatorsFromCandles,
  createScreenerEngine
};
