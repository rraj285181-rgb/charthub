const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const zlib = require('zlib');
const crypto = require('crypto');
const Razorpay = require('razorpay');
const {
  dbGetUser,
  dbSaveUser,
  dbFindUserByEmail,
  dbCreateSession,
  dbDeleteSession,
  dbGetSessionUser,
  dbGetPaymentRecord,
  dbMarkPaymentUsed,
  dbHealthCheck
} = require('./firebaseStore');
const marketHub = require('./server/marketHub');
const alertsWorker = require('./server/alertsWorker');
const brokers = require('./server/brokers');
const { createDataProviderManager } = require('./server/dataProviders');
const { createScreenerEngine } = require('./server/screenerEngine');

// Load .env variables safely (supports hot-reload when .env mtime changes)
let __lastEnvMtime = 0;
function loadLocalEnv() {
  try {
    const envPath = path.join(__dirname, '.env');
    if (!fs.existsSync(envPath)) return;
    const st = fs.statSync(envPath);
    if (st.mtimeMs === __lastEnvMtime) return;
    __lastEnvMtime = st.mtimeMs;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const k = trimmed.slice(0, eqIdx).trim();
      let v = trimmed.slice(eqIdx + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      process.env[k] = v;
    }
  } catch (e) {
    console.warn('[Env load warning]', e.message);
  }
}
loadLocalEnv();

function getRazorpayClient() {
  loadLocalEnv();
  const key_id = process.env.RAZORPAY_KEY_ID || '';
  const key_secret = process.env.RAZORPAY_KEY_SECRET || '';
  if (!key_id || !key_secret) return null;
  return new Razorpay({ key_id, key_secret });
}

const GOOGLE_CLIENT_ID = '899570983144-h2609thm9rc25hp7jfhil3skm75lra0a.apps.googleusercontent.com';
const EPHEMERAL_INVITE_SECRET = crypto.randomBytes(32).toString('hex');

const PORT = process.env.PORT || 3000;
process.on('uncaughtException', (err) => {
  console.error('[Server uncaughtException]', err && err.message ? err.message : err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[Server unhandledRejection]', reason && reason.message ? reason.message : reason);
});
const DATA_DIR = __dirname;
const yahooChartCache = new Map();
const yahooQuoteCache = new Map();
const yahooSearchCache = new Map();
const spotMetalCache = new Map();
const spotBasisCache = new Map();
const spotLiveBars = { XAU: [], XAG: [] };
let binanceInfoCache = { ts: 0, usdtSet: null, baseMap: null };
let binanceTickersCache = { ts: 0, body: null };
let binanceAllMarketsCache = { ts: 0, body: null };
let fngCache = { ts: 0, body: null };
let globalMarketCache = { ts: 0, body: null };
const newsCache = new Map();
let econCalendarCache = { ts: 0, body: null };
const optionChainCache = new Map();
const rateLimitStore = new Map();
const paymentInFlightLocks = new Set();
const ALLOWED_PRO_AMOUNTS_PAISE = new Set([49900, 199900]);
const MAX_UPSTREAM_RESPONSE_BYTES = 4 * 1024 * 1024;

function getManualUpiConfig() {
  loadLocalEnv();
  return {
    enabled: true,
    upiId: String(process.env.MANUAL_UPI_ID || '7764862715@ibl').trim() || '7764862715@ibl',
    payeeName: String(process.env.MANUAL_UPI_PAYEE || 'ChartPhisher Pro').trim(),
    bankLabel: String(process.env.MANUAL_UPI_BANK || 'India Post Payment Bank - 1007').trim(),
    qrUrl: '/upi-qr.png',
    plans: {
      monthly: 499,
      annual: 1999
    }
  };
}

function getPaymentMode() {
  loadLocalEnv();
  const rawMode = String(process.env.PAYMENT_MODE || 'manual_upi').trim().toLowerCase();
  if (rawMode === 'razorpay' && getRazorpayClient()) {
    return 'razorpay';
  }
  return 'manual_upi';
}

function setBoundedCache(map, key, val, maxSize = 350) {
  if (map.has(key)) map.delete(key);
  map.set(key, val);
  while (map.size > maxSize) {
    const oldest = map.keys().next().value;
    map.delete(oldest);
  }
}

function getClientIp(req) {
  const remote = (req && req.socket && req.socket.remoteAddress) || 'unknown';
  if (process.env.VERCEL || process.env.TRUST_PROXY === '1') {
    const realIp = String((req && req.headers && req.headers['x-real-ip']) || '').trim();
    if (realIp) return realIp;
    const fwdParts = String((req && req.headers && req.headers['x-forwarded-for']) || '').split(',').map(s => s.trim()).filter(Boolean);
    if (fwdParts.length > 0) return fwdParts[fwdParts.length - 1];
  }
  return remote;
}

function isLoopbackRequest(req) {
  const ip = String((req && req.socket && req.socket.remoteAddress) || '').trim();
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

function checkRateLimit(bucketKey, maxRequests = 30, windowMs = 60000) {
  const now = Date.now();
  let entry = rateLimitStore.get(bucketKey);
  if (!entry || now > entry.resetAt) {
    entry = { count: 1, resetAt: now + windowMs };
    setBoundedCache(rateLimitStore, bucketKey, entry, 2000);
    return { allowed: true, retryAfterSec: 0 };
  }
  entry.count += 1;
  if (entry.count > maxRequests) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function isPrivateIpv4Tuple(a, b) {
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // Carrier-grade NAT 100.64.0.0/10
  if (a === 169 && b === 254) return true; // Link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true; // Multicast / reserved
  return false;
}

function isSafeExternalHttpsUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    if (u.username || u.password) return false;
    const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!h || h === 'localhost' || h === '0.0.0.0' || h === '::' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) return false;
    const ipv4Match = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const octets = ipv4Match.slice(1).map(Number);
      if (octets.some(n => n > 255) || isPrivateIpv4Tuple(octets[0], octets[1])) return false;
    }
    if (h.startsWith('::ffff:')) {
      const mapped = h.slice(7);
      const m4 = mapped.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
      if (m4) {
        const octets = m4.slice(1).map(Number);
        if (octets.some(n => n > 255) || isPrivateIpv4Tuple(octets[0], octets[1])) return false;
      }
      const hexMatch = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
      if (hexMatch) {
        const hi = parseInt(hexMatch[1], 16);
        if (isPrivateIpv4Tuple((hi >> 8) & 0xff, hi & 0xff)) return false;
      }
    }
    if (/^(fe80:|fc00:|fd[0-9a-f]{2}:|ff[0-9a-f]{2}:)/.test(h)) return false;
    if (/^\d+$/.test(h) || /^0x/i.test(h)) return false;
    return true;
  } catch {
    return false;
  }
}

function hashPasswordScrypt(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password || ''), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPasswordHash(password, storedHash) {
  const raw = String(storedHash || '');
  if (!raw) return false;
  if (raw.startsWith('scrypt$')) {
    const parts = raw.split('$');
    if (parts.length !== 3) return false;
    const [, salt, hexDigest] = parts;
    const derived = crypto.scryptSync(String(password || ''), salt, 64);
    const expected = Buffer.from(hexDigest, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  }
  // Legacy 64-char unsalted SHA-256 support for existing accounts
  const sha = crypto.createHash('sha256').update(String(password || '')).digest('hex');
  const a = Buffer.from(sha, 'utf8');
  const b = Buffer.from(raw, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function runWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let idx = 0;
  async function runner() {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await worker(items[cur], cur);
    }
  }
  const poolSize = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: poolSize }, () => runner()));
  return results;
}

function fetchHttpsJson(targetUrl, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const req = https.get(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json,text/plain,*/*',
        'Accept-Encoding': 'gzip, deflate',
        ...extraHeaders
      },
      timeout: 12000
    }, (upstreamRes) => {
      const chunks = [];
      let totalBytes = 0;
      let aborted = false;
      upstreamRes.on('data', (c) => {
        if (aborted) return;
        totalBytes += c.length;
        if (totalBytes > MAX_UPSTREAM_RESPONSE_BYTES) {
          aborted = true;
          req.destroy(new Error('Upstream response too large'));
          return;
        }
        chunks.push(c);
      });
      upstreamRes.on('end', () => {
        if (aborted) return;
        const buf = Buffer.concat(chunks);
        const enc = (upstreamRes.headers['content-encoding'] || '').toLowerCase();
        const decodeDone = (err, decodedBuf) => {
          if (err) return reject(err);
          const text = decodedBuf.toString('utf8');
          if (upstreamRes.statusCode < 200 || upstreamRes.statusCode >= 300) {
            return reject(new Error(`Upstream HTTP ${upstreamRes.statusCode}: ${text.slice(0, 160)}`));
          }
          try {
            resolve(JSON.parse(text));
          } catch (parseErr) {
            reject(new Error(`Invalid JSON: ${parseErr.message}`));
          }
        };
        if (enc === 'gzip') zlib.gunzip(buf, decodeDone);
        else if (enc === 'deflate') zlib.inflate(buf, decodeDone);
        else decodeDone(null, buf);
      });
    });
    req.on('timeout', () => { req.destroy(new Error('Upstream timeout')); });
    req.on('error', reject);
  });
}

async function fetchBinanceJson(endpointPath, market = 'spot', queryString = '') {
  const m = String(market || 'spot').toLowerCase();
  const q = queryString ? (queryString.startsWith('?') ? queryString : `?${queryString}`) : '';
  const cleanEp = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  const urls = [];
  if (m === 'usdm') {
    urls.push(`https://fapi.binance.com/fapi/v1${cleanEp}${q}`);
    urls.push(`https://data-api.binance.vision/api/v3${cleanEp}${q}`);
  } else if (m === 'coinm') {
    urls.push(`https://dapi.binance.com/dapi/v1${cleanEp}${q}`);
    urls.push(`https://data-api.binance.vision/api/v3${cleanEp}${q}`);
  } else {
    urls.push(`https://data-api.binance.vision/api/v3${cleanEp}${q}`);
    urls.push(`https://api.binance.com/api/v3${cleanEp}${q}`);
    urls.push(`https://api1.binance.com/api/v3${cleanEp}${q}`);
    urls.push(`https://api.binance.us/api/v3${cleanEp}${q}`);
  }
  let lastErr = null;
  for (const url of urls) {
    try {
      return await fetchHttpsJson(url);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('All Binance upstream mirrors failed');
}

function parseYahooChartPayload(rawJson, fallbackSymbol) {
  const result = rawJson && rawJson.chart && rawJson.chart.result && rawJson.chart.result[0];
  if (!result) return null;
  const meta = result.meta || {};
  const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
  const quote = result.indicators && result.indicators.quote && result.indicators.quote[0] ? result.indicators.quote[0] : {};
  const opens = quote.open || [];
  const highs = quote.high || [];
  const lows = quote.low || [];
  const closes = quote.close || [];
  const vols = quote.volume || [];

  const candles = [];
  for (let i = 0; i < timestamps.length; i++) {
    const ts = Number(timestamps[i]);
    const o = Number(opens[i]);
    const h = Number(highs[i]);
    const l = Number(lows[i]);
    const c = Number(closes[i]);
    const v = Number(vols[i]) || 0;
    if (
      Number.isFinite(ts) && ts > 0 &&
      Number.isFinite(o) && opens[i] !== null &&
      Number.isFinite(h) && highs[i] !== null &&
      Number.isFinite(l) && lows[i] !== null &&
      Number.isFinite(c) && closes[i] !== null
    ) {
      candles.push([Math.floor(ts), o, h, l, c, v]);
    }
  }
  candles.sort((a, b) => a[0] - b[0]);
  // Deduplicate identical timestamps keeping latest
  const deduped = [];
  for (let i = 0; i < candles.length; i++) {
    if (deduped.length > 0 && deduped[deduped.length - 1][0] === candles[i][0]) {
      deduped[deduped.length - 1] = candles[i];
    } else {
      deduped.push(candles[i]);
    }
  }
  // Helper to check if an intraday timestamp lies inside the active regular exchange session
  const regPeriod = meta.currentTradingPeriod && meta.currentTradingPeriod.regular;
  const hasRegPeriod = Boolean(regPeriod && Number.isFinite(regPeriod.start) && Number.isFinite(regPeriod.end) && regPeriod.end > regPeriod.start && (regPeriod.end - regPeriod.start) < 86000);
  const regSessDur = hasRegPeriod ? (regPeriod.end - regPeriod.start) : 0;
  const isInsideRegSession = (tsVal) => {
    if (!hasRegPeriod) return true;
    const off = (((tsVal - regPeriod.start) % 86400) + 86400) % 86400;
    return off < regSessDur;
  };

  // Remove trailing zero-volume flat settlement/closing ticks (e.g. NSE 15:30 VWAP close tick O=H=L=C, V=0)
  const rawGran = meta.dataGranularity;
  const stepSec = (Number.isFinite(Number(rawGran)) && Number(rawGran) > 0)
    ? Number(rawGran)
    : (typeof rawGran === 'string' && rawGran.trim() ? parseIntervalSeconds(rawGran) : (deduped.length >= 2 ? Math.max(60, deduped[deduped.length - 1][0] - deduped[deduped.length - 2][0]) : 60));
  const regTime = Number(meta.regularMarketTime) || 0;
  while (deduped.length > 1) {
    const last = deduped[deduped.length - 1];
    const isFlatZeroVol = stepSec > 0 && stepSec < 86400 && Math.abs(last[2] - last[3]) < 1e-6 && (Number(last[5]) || 0) === 0;
    const isAfterRegClose = hasRegPeriod && !isInsideRegSession(last[0]);
    const isFutureDummy = regTime > 0 && last[0] > regTime + 300 && Math.abs(last[2] - last[3]) < 1e-6;
    const prevHasRealTrading = (Number(deduped[deduped.length - 2][5]) || 0) > 0;
    if (isFutureDummy || (isFlatZeroVol && (isAfterRegClose || prevHasRealTrading))) {
      deduped.pop();
    } else {
      break;
    }
  }
  // Merge live regularMarketPrice only during active regular session near the latest bar (never append post-close VWAP settlement as a candle)
  const regPrice = Number(meta.regularMarketPrice);
  const tailTs = deduped.length ? deduped[deduped.length - 1][0] : 0;
  const nearTail = regTime > 0 && tailTs > 0 && (regTime - tailTs) <= Math.max(stepSec * 3, 240);
  const allowRegMerge = deduped.length > 0 && Number.isFinite(regPrice) && regPrice > 0 && regTime > 0 && stepSec > 0 && stepSec <= 3600
    && isInsideRegSession(regTime) && nearTail;
  if (allowRegMerge) {
    const barTs = Math.floor(regTime / stepSec) * stepSec;
    const tail = deduped[deduped.length - 1];
    if (barTs > tail[0]) {
      const openPx = tail[4];
      deduped.push([barTs, openPx, Math.max(openPx, regPrice), Math.min(openPx, regPrice), regPrice, 0]);
    } else if (barTs === tail[0]) {
      tail[4] = regPrice;
      tail[2] = Math.max(tail[2], regPrice);
      tail[3] = Math.min(tail[3], regPrice);
    }
  }
  const events = [];
  if (result.events && result.events.dividends) {
    Object.values(result.events.dividends).forEach(d => {
      if (d && d.date) events.push({ type: 'D', ts: Number(d.date), label: 'Div ' + (d.amount || '') });
    });
  }
  if (result.events && result.events.splits) {
    Object.values(result.events.splits).forEach(sp => {
      if (sp && sp.date) events.push({ type: 'S', ts: Number(sp.date), label: 'Split ' + (sp.splitRatio || ((sp.numerator || 1) + ':' + (sp.denominator || 1))) });
    });
  }
  events.sort((a, b) => a.ts - b.ts);

  const prevClose = meta.chartPreviousClose ?? meta.previousClose ?? (deduped[0] ? deduped[0][1] : null);
  const lastPrice = meta.regularMarketPrice ?? (deduped.length ? deduped[deduped.length - 1][4] : null);
  return {
    symbol: meta.symbol || fallbackSymbol,
    currency: meta.currency || '',
    exchangeName: meta.exchangeName || '',
    regularMarketPrice: lastPrice,
    previousClose: prevClose,
    events,
    candles: deduped
  };
}

function resolveSpotMetalKind(sym) {
  const s = String(sym || '').trim().toUpperCase().replace(/^SPOT:/, '').replace(/\//g, '');
  if (s === 'XAUUSD' || s === 'XAUUSD=X') return 'XAU';
  if (s === 'XAGUSD' || s === 'XAGUSD=X') return 'XAG';
  return null;
}

function parseIntervalSeconds(interval) {
  const s = String(interval || '1m').trim().toLowerCase();
  if (s.endsWith('mo')) return (parseInt(s, 10) || 1) * 2592000;
  if (s.endsWith('wk')) return (parseInt(s, 10) || 1) * 604800;
  if (s.endsWith('d')) return (parseInt(s, 10) || 1) * 86400;
  if (s.endsWith('h')) return (parseInt(s, 10) || 1) * 3600;
  if (s.endsWith('m')) return (parseInt(s, 10) || 1) * 60;
  return 60;
}

const lastSpotTickPrice = { XAU: null, XAG: null };

function isSpotMetalWeekendClosed() {
  const now = new Date();
  const day = now.getUTCDay();
  const hr = now.getUTCHours();
  return day === 6 || (day === 5 && hr >= 22) || (day === 0 && hr < 22);
}

function recordSpotLiveBar(kind, price) {
  if (!spotLiveBars[kind] || !Number.isFinite(price) || price <= 0) return;
  const prevPrice = lastSpotTickPrice[kind];
  lastSpotTickPrice[kind] = price;
  if (isSpotMetalWeekendClosed()) return;
  const barTs = Math.floor(Date.now() / 60000) * 60;
  const list = spotLiveBars[kind];
  const last = list[list.length - 1];
  if (!last || barTs > last[0]) {
    const openPx = last ? last[4] : price;
    list.push([barTs, openPx, Math.max(openPx, price), Math.min(openPx, price), price, 0]);
    if (list.length > 120) list.shift();
  } else if (barTs === last[0]) {
    last[4] = price;
    last[2] = Math.max(last[2], price);
    last[3] = Math.min(last[3], price);
  }
  void prevPrice;
}

async function fetchSpotMetalPrice(kind) {
  const cached = spotMetalCache.get(kind);
  if (cached && (Date.now() - cached.ts) < 900) {
    return cached.data;
  }
  const url = `https://api.gold-api.com/price/${encodeURIComponent(kind)}`;
  const json = await fetchHttpsJson(url);
  const price = Number(json && json.price);
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error(`Invalid spot price for ${kind}`);
  }
  recordSpotLiveBar(kind, price);
  const data = { kind, price, updatedAt: json.updatedAt || new Date().toISOString() };
  spotMetalCache.set(kind, { ts: Date.now(), data });
  return data;
}

async function buildSpotMetalChart(kind, interval, range, period1 = null, period2 = null) {
  const futSym = kind === 'XAU' ? 'GC=F' : 'SI=F';
  const dec = kind === 'XAU' ? 2 : 3;
  const roundPx = (v) => Number(Number(v).toFixed(dec));
  const isHistRange = Number.isFinite(period1) && Number.isFinite(period2) && period2 > period1;
  const futUrl = isHistRange
    ? `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(futSym)}?interval=${encodeURIComponent(interval)}&period1=${Math.floor(period1)}&period2=${Math.floor(period2)}&includePrePost=true`
    : `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(futSym)}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}&includePrePost=true`;
  const [spot, futJson] = await Promise.all([
    fetchSpotMetalPrice(kind),
    fetchHttpsJson(futUrl)
  ]);
  const parsed = parseYahooChartPayload(futJson, futSym);
  if (!parsed || !parsed.candles || parsed.candles.length === 0) {
    if (isHistRange) {
      return { symbol: kind + 'USD', currency: 'USD', exchangeName: 'SPOT', regularMarketPrice: roundPx(spot.price), previousClose: roundPx(spot.price), events: [], candles: [] };
    }
    return {
      symbol: kind + 'USD',
      currency: 'USD',
      exchangeName: 'SPOT',
      regularMarketPrice: roundPx(spot.price),
      previousClose: roundPx(spot.price),
      events: [],
      candles: spotLiveBars[kind].length ? spotLiveBars[kind] : []
    };
  }
  const futRef = Number(parsed.regularMarketPrice) || parsed.candles[parsed.candles.length - 1][4];
  const cachedBasis = spotBasisCache.get(kind);
  const basis = (!isHistRange && Number.isFinite(futRef))
    ? (spot.price - futRef)
    : (cachedBasis && Number.isFinite(cachedBasis.basis) ? cachedBasis.basis : (Number.isFinite(futRef) ? (spot.price - futRef) : 0));
  if (!isHistRange) {
    spotBasisCache.set(kind, {
      ts: Date.now(),
      basis,
      prevClose: Number.isFinite(parsed.previousClose) ? roundPx(parsed.previousClose + basis) : null
    });
  }
  const shifted = parsed.candles.map(c => [
    c[0],
    roundPx(c[1] + basis),
    roundPx(c[2] + basis),
    roundPx(c[3] + basis),
    roundPx(c[4] + basis),
    c[5]
  ]);

  const stepSec = parseIntervalSeconds(interval);
  const marketClosed = isSpotMetalWeekendClosed();
  if (!isHistRange && stepSec <= 3600 && !marketClosed) {
    for (const lb of (spotLiveBars[kind] || [])) {
      const bucketTs = Math.floor(lb[0] / stepSec) * stepSec;
      const tail = shifted[shifted.length - 1];
      if (!tail || bucketTs > tail[0]) {
        const o = tail ? tail[4] : roundPx(lb[1]);
        shifted.push([bucketTs, o, roundPx(Math.max(o, lb[2])), roundPx(Math.min(o, lb[3])), roundPx(lb[4]), 0]);
      } else if (bucketTs === tail[0]) {
        tail[4] = roundPx(lb[4]);
        tail[2] = roundPx(Math.max(tail[2], lb[2]));
        tail[3] = roundPx(Math.min(tail[3], lb[3]));
      }
    }
    const curBucket = Math.floor(Date.now() / 1000 / stepSec) * stepSec;
    const tail = shifted[shifted.length - 1];
    const sp = roundPx(spot.price);
    if (!tail || curBucket > tail[0]) {
      const o = tail ? tail[4] : sp;
      shifted.push([curBucket, o, Math.max(o, sp), Math.min(o, sp), sp, 0]);
    } else if (curBucket === tail[0]) {
      tail[4] = sp;
      tail[2] = Math.max(tail[2], sp);
      tail[3] = Math.min(tail[3], sp);
    }
  }

  return {
    symbol: kind + 'USD',
    currency: 'USD',
    exchangeName: 'SPOT',
    regularMarketPrice: roundPx(spot.price),
    previousClose: Number.isFinite(parsed.previousClose) ? roundPx(parsed.previousClose + basis) : roundPx(shifted[0][1]),
    events: parsed.events || [],
    candles: shifted
  };
}

// In-memory cache for parsed datasets
const datasets = {};
const resampledCache = new Map();

function parseMT5CSV(filePath) {
  const t0 = Date.now();
  if (!fs.existsSync(filePath)) return null;
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  const candles = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const p = line.split('\t');
    if (p.length < 7) continue;

    // MT5 format: 2026.08.26	12:45:00	78474.5	78474.5	78443.6	78443.6	6	0	129
    const dtStr = p[0].replace(/\./g, '-') + 'T' + p[1] + 'Z';
    const ts = Math.floor(new Date(dtStr).getTime() / 1000);
    const o = parseFloat(p[2]);
    const h = parseFloat(p[3]);
    const l = parseFloat(p[4]);
    const c = parseFloat(p[5]);
    const v = parseFloat(p[6]);

    if (!isNaN(ts) && !isNaN(o) && !isNaN(h) && !isNaN(l) && !isNaN(c)) {
      candles.push([ts, o, h, l, c, v || 0]);
    }
  }

  // Sort ascending by timestamp just in case
  candles.sort((a, b) => a[0] - b[0]);
  console.log(`[Data] Loaded ${path.basename(filePath)}: ${candles.length} candles in ${Date.now() - t0}ms`);
  return candles;
}

function resample(candles, intervalMinutes) {
  if (intervalMinutes <= 1) return candles;
  const bucketSec = intervalMinutes * 60;
  const result = [];
  let cur = null;

  for (let i = 0; i < candles.length; i++) {
    const [ts, o, h, l, c, v] = candles[i];
    const b = Math.floor(ts / bucketSec) * bucketSec;
    if (!cur || cur[0] !== b) {
      if (cur) result.push(cur);
      cur = [b, o, h, l, c, v];
    } else {
      if (h > cur[2]) cur[2] = h;
      if (l < cur[3]) cur[3] = l;
      cur[4] = c;
      cur[5] += v;
    }
  }
  if (cur) result.push(cur);
  return result;
}

function formatSymbol(sym) {
  if (!sym) return '';
  let s = sym.replace(/\.[^/.]+$/, '');
  s = s.replace(/[_.-]?(DAILY|WEEKLY|MONTHLY|MINUTE|HOUR|MINUTES|HOURS|DAYS|WEEKS|MONTHS|M\d+|H\d+|D\d+|W\d+|MN\d*|\d+m|\d+h|\d+d|\d{8,}).*$/i, '');
  s = s.replace(/[-_]\d{4,}.*$/, '');
  s = s.trim().toUpperCase();
  return s || sym.replace(/\.[^/.]+$/, '').toUpperCase();
}

function initData() {
  let files = [];
  try { files = fs.readdirSync(DATA_DIR); } catch { return; }
  for (const f of files) {
    if (f.endsWith('.csv') || f.endsWith('.txt')) {
      const symbol = formatSymbol(f);
      const fullPath = path.join(DATA_DIR, f);
      const data = parseMT5CSV(fullPath);
      if (data && data.length > 0) {
        datasets[symbol] = {
          symbol,
          fileName: f,
          candles: data,
          count: data.length,
          startTime: data[0][0],
          endTime: data[data.length - 1][0],
          lastPrice: data[data.length - 1][4],
          firstPrice: data[0][1]
        };
      }
    }
  }
}

const server = http.createServer((req, res) => {
  let parsedUrl;
  try {
    const u = new URL(req.url || '/', 'http://localhost');
    parsedUrl = { pathname: u.pathname, query: Object.fromEntries(u.searchParams.entries()) };
  } catch {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid request URL' }));
    return;
  }
  const pathname = parsedUrl.pathname;

  // Security & CORS headers (reflect only trusted local/same origins instead of wildcard on credentialed endpoints)
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  const reqOrigin = String(req.headers.origin || '').trim();
  const reqHost = String(req.headers.host || '').trim().toLowerCase();
  if (reqOrigin) {
    let allowOrigin = '';
    try {
      const uo = new URL(reqOrigin);
      const isLocalOrigin = (uo.hostname === 'localhost' || uo.hostname === '127.0.0.1') || uo.protocol === 'capacitor:';
      const isSameHost = reqHost && uo.host.toLowerCase() === reqHost;
      if (isLocalOrigin || isSameHost) allowOrigin = reqOrigin;
    } catch { }
    if (allowOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowOrigin);
      res.setHeader('Vary', 'Origin');
    }
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Auth-Token, X-Admin-Key');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // API: List symbols
  if (pathname === '/api/symbols') {
    const list = Object.values(datasets).map(d => ({
      symbol: d.symbol,
      fileName: d.fileName,
      count: d.count,
      startTime: d.startTime,
      endTime: d.endTime,
      lastPrice: d.lastPrice,
      firstPrice: d.firstPrice
    }));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(list));
    return;
  }

  // API: Get candles
  if (pathname === '/api/candles') {
    const requestedSym = String(parsedUrl.query.symbol || '').trim().toUpperCase();
    const symbol = requestedSym || (Object.keys(datasets)[0] || '').toUpperCase();
    const tf = Math.max(1, parseInt(parsedUrl.query.tf, 10) || 1);

    const dataset = requestedSym ? datasets[symbol] : (datasets[symbol] || Object.values(datasets)[0]);
    if (!dataset) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Symbol not found' }));
      return;
    }

    const cacheKey = `${dataset.symbol}_${tf}`;
    let data = resampledCache.get(cacheKey);
    if (!data) {
      data = resample(dataset.candles, tf);
      setBoundedCache(resampledCache, cacheKey, data, 120);
    }

    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=3600'
    });
    res.end(JSON.stringify(data));
    return;
  }

  // API: Binance Depth Proxy (DOM Ladder: Bids / Asks up to 50 levels)
  if (pathname === '/api/binance/depth') {
    const symbol = (parsedUrl.query.symbol || 'BTCUSDT').toUpperCase();
    const limit = Math.min(50, Math.max(5, parseInt(parsedUrl.query.limit, 10) || 20));
    const market = String(parsedUrl.query.market || 'spot').toLowerCase();
    fetchBinanceJson('/depth', market, `symbol=${encodeURIComponent(symbol)}&limit=${limit}`)
      .then((data) => {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify(data));
      })
      .catch((err) => {
        res.writeHead(502, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: err.message }));
      });
    return;
  }

  // API: Binance Aggregated Trades Proxy (for Real Tick-Based Intervals)
  if (pathname === '/api/binance/aggTrades') {
    const symbol = (parsedUrl.query.symbol || 'BTCUSDT').toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const limit = Math.min(1000, Math.max(50, parseInt(parsedUrl.query.limit, 10) || 1000));
    const market = String(parsedUrl.query.market || 'spot').toLowerCase();
    const fromId = parsedUrl.query.fromId ? `&fromId=${encodeURIComponent(parsedUrl.query.fromId)}` : '';
    fetchBinanceJson('/aggTrades', market, `symbol=${encodeURIComponent(symbol)}&limit=${limit}${fromId}`)
      .then((data) => {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify(data));
      })
      .catch((err) => {
        res.writeHead(502, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: err.message }));
      });
    return;
  }

  // API: Binance Klines Proxy (Cached + Deduped via MarketHub)
  if (pathname === '/api/binance/klines') {
    const symbol = (parsedUrl.query.symbol || 'BTCUSDT').toUpperCase();
    const interval = parsedUrl.query.interval || '15m';
    const market = String(parsedUrl.query.market || 'spot').toLowerCase();
    const maxLim = 1000;
    const limit = Math.min(maxLim, Math.max(1, parseInt(parsedUrl.query.limit, 10) || 500));
    const startTime = parsedUrl.query.startTime ? `&startTime=${encodeURIComponent(parsedUrl.query.startTime)}` : '';
    const endTime = parsedUrl.query.endTime ? `&endTime=${encodeURIComponent(parsedUrl.query.endTime)}` : '';
    const cacheKey = `klines:${market}:${symbol}:${interval}:${limit}:${startTime}:${endTime}`;
    const ttlMs = (startTime || endTime) ? 30000 : 2500;
    marketHub.cachedFetch(cacheKey, ttlMs, () =>
      fetchBinanceJson('/klines', market, `symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=${limit}${startTime}${endTime}`)
    )
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const last = data[data.length - 1];
          if (Array.isArray(last) && last[4]) marketHub.updateTick(symbol, parseFloat(last[4]), { source: 'klines-cache' });
        }
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify(data));
      })
      .catch((err) => {
        res.writeHead(502, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: err.message }));
      });
    return;
  }

  // API: Binance 24hr Ticker (Cached + Deduped via MarketHub)
  if (pathname === '/api/binance/ticker24') {
    const symbol = (parsedUrl.query.symbol || 'BTCUSDT').toUpperCase();
    const market = String(parsedUrl.query.market || 'spot').toLowerCase();
    marketHub.cachedFetch(`ticker24:${market}:${symbol}`, 3000, () =>
      fetchBinanceJson('/ticker/24hr', market, `symbol=${encodeURIComponent(symbol)}`)
    )
      .then((data) => {
        if (data && data.lastPrice) {
          marketHub.updateTick(symbol, parseFloat(data.lastPrice), {
            changePct: parseFloat(data.priceChangePercent),
            high: parseFloat(data.highPrice),
            low: parseFloat(data.lowPrice),
            volume: parseFloat(data.volume),
            source: 'ticker24-cache'
          });
        }
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify(data));
      })
      .catch((err) => {
        res.writeHead(502, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: err.message }));
      });
    return;
  }

  // API: Binance All Active Spot USDT Tickers (~500+ pairs)
  if (pathname === '/api/binance/tickers') {
    if (binanceTickersCache.body && (Date.now() - binanceTickersCache.ts) < 20000) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(binanceTickersCache.body);
      return;
    }

    const ensureSpotMeta = async () => {
      if (binanceInfoCache.usdtSet && (Date.now() - binanceInfoCache.ts) < 3600000) {
        return binanceInfoCache;
      }
      const info = await fetchBinanceJson('/exchangeInfo', 'spot', 'permissions=SPOT');
      const usdtSet = new Set();
      const baseMap = new Map();
      if (info && Array.isArray(info.symbols)) {
        for (const s of info.symbols) {
          if (s && s.quoteAsset === 'USDT' && s.status === 'TRADING') {
            usdtSet.add(s.symbol);
            baseMap.set(s.symbol, s.baseAsset || s.symbol.replace(/USDT$/, ''));
          }
        }
      }
      binanceInfoCache = { ts: Date.now(), usdtSet, baseMap };
      return binanceInfoCache;
    };

    Promise.all([
      ensureSpotMeta().catch(() => binanceInfoCache),
      fetchBinanceJson('/ticker/24hr', 'spot', 'type=MINI')
    ])
      .then(([meta, tickers]) => {
        if (!Array.isArray(tickers)) throw new Error('Invalid Binance MINI ticker payload');
        const list = [];
        for (const t of tickers) {
          if (!t || !t.symbol || !t.symbol.endsWith('USDT')) continue;
          if (meta && meta.usdtSet && meta.usdtSet.size > 0 && !meta.usdtSet.has(t.symbol)) continue;
          const price = parseFloat(t.lastPrice);
          const open = parseFloat(t.openPrice);
          const qVol = parseFloat(t.quoteVolume) || 0;
          const vol = parseFloat(t.volume) || 0;
          if (!Number.isFinite(price) || price <= 0) continue;
          const changePct = (Number.isFinite(open) && open > 0) ? ((price - open) / open) * 100 : 0;
          const baseAsset = (meta && meta.baseMap && meta.baseMap.get(t.symbol)) || t.symbol.replace(/USDT$/, '');
          list.push({
            symbol: t.symbol,
            baseAsset,
            price,
            changePct,
            volume: vol,
            quoteVolume: qVol
          });
        }
        list.sort((a, b) => (b.quoteVolume || 0) - (a.quoteVolume || 0));
        const body = JSON.stringify(list);
        binanceTickersCache = { ts: Date.now(), body };
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(body);
      })
      .catch((err) => {
        if (binanceTickersCache.body) {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
          res.end(binanceTickersCache.body);
          return;
        }
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      });
    return;
  }

  // API: Binance Complete All Markets Hub (ALL Spot pairs + Official Sectors/MarketCap + USD-M Futures + Funding Rates + COIN-M Futures)
  if (pathname === '/api/binance/all-markets') {
    if (binanceAllMarketsCache.body && (Date.now() - binanceAllMarketsCache.ts) < 25000) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
      res.end(binanceAllMarketsCache.body);
      return;
    }

    Promise.all([
      fetchHttpsJson('https://www.binance.com/bapi/asset/v2/public/asset-service/product/get-products?includeEtf=true').catch(() => null),
      fetchHttpsJson('https://fapi.binance.com/fapi/v1/ticker/24hr').catch(() => []),
      fetchHttpsJson('https://fapi.binance.com/fapi/v1/premiumIndex').catch(() => []),
      fetchHttpsJson('https://dapi.binance.com/dapi/v1/ticker/24hr').catch(() => [])
    ])
      .then(async ([productsPayload, usdmTickers, usdmPremium, coinmTickers]) => {
        const spot = [];
        const quoteCounts = {};
        const tagCounts = {};

        if (productsPayload && Array.isArray(productsPayload.data) && productsPayload.data.length > 0) {
          for (const p of productsPayload.data) {
            if (!p || p.st !== 'TRADING' || !p.s) continue;
            const price = parseFloat(p.c);
            const open = parseFloat(p.o);
            const high = parseFloat(p.h) || price;
            const low = parseFloat(p.l) || price;
            const volume = parseFloat(p.v) || 0;
            const quoteVolume = parseFloat(p.qv) || 0;
            if (!Number.isFinite(price) || price <= 0) continue;
            const changePct = (Number.isFinite(open) && open > 0) ? ((price - open) / open) * 100 : 0;
            const cs = parseFloat(p.cs) || 0;
            const quote = String(p.q || '').toUpperCase();
            const base = String(p.b || '').toUpperCase();
            const isUsdLike = (quote === 'USDT' || quote === 'USDC' || quote === 'FDUSD' || quote === 'USD1' || quote === 'U');
            const mcap = (cs > 0 && isUsdLike) ? (price * cs) : 0;
            const tags = Array.isArray(p.tags) ? p.tags.filter(Boolean) : [];

            quoteCounts[quote] = (quoteCounts[quote] || 0) + 1;
            if (quote === 'USDT') {
              tags.forEach(t => { tagCounts[t] = (tagCounts[t] || 0) + 1; });
            }

            spot.push({
              symbol: p.s,
              chartSym: p.s,
              market: 'spot',
              base,
              quote,
              name: p.an || base,
              price,
              changePct,
              high,
              low,
              volume,
              quoteVolume,
              mcap,
              tags
            });
          }
        } else {
          // Fallback if bapi endpoint is unreachable: use standard spot exchangeInfo + 24hr mini via Binance Vision mirror
          const [info, mini] = await Promise.all([
            fetchBinanceJson('/exchangeInfo', 'spot', 'permissions=SPOT').catch(() => null),
            fetchBinanceJson('/ticker/24hr', 'spot', 'type=MINI').catch(() => [])
          ]);
          const metaMap = new Map();
          if (info && Array.isArray(info.symbols)) {
            for (const s of info.symbols) {
              if (s && s.status === 'TRADING') metaMap.set(s.symbol, { base: s.baseAsset, quote: s.quoteAsset });
            }
          }
          if (Array.isArray(mini)) {
            for (const t of mini) {
              const meta = metaMap.get(t.symbol);
              if (!meta) continue;
              const price = parseFloat(t.lastPrice);
              const open = parseFloat(t.openPrice);
              if (!Number.isFinite(price) || price <= 0) continue;
              const changePct = (Number.isFinite(open) && open > 0) ? ((price - open) / open) * 100 : 0;
              quoteCounts[meta.quote] = (quoteCounts[meta.quote] || 0) + 1;
              spot.push({
                symbol: t.symbol,
                chartSym: t.symbol,
                market: 'spot',
                base: meta.base,
                quote: meta.quote,
                name: meta.base,
                price,
                changePct,
                high: parseFloat(t.highPrice) || price,
                low: parseFloat(t.lowPrice) || price,
                volume: parseFloat(t.volume) || 0,
                quoteVolume: parseFloat(t.quoteVolume) || 0,
                mcap: 0,
                tags: []
              });
            }
          }
        }

        // Build USD-M Futures funding / markPrice lookup
        const premMap = new Map();
        if (Array.isArray(usdmPremium)) {
          for (const pr of usdmPremium) {
            if (!pr || !pr.symbol) continue;
            premMap.set(pr.symbol, {
              markPrice: parseFloat(pr.markPrice) || 0,
              indexPrice: parseFloat(pr.indexPrice) || 0,
              fundingRate: parseFloat(pr.lastFundingRate) || 0,
              nextFundingTime: pr.nextFundingTime || 0
            });
          }
        }

        // Build Spot tag/name lookup by base asset so Futures also display rich names & sector tags
        const baseInfoMap = new Map();
        for (const s of spot) {
          if (s.quote === 'USDT' && !baseInfoMap.has(s.base)) {
            baseInfoMap.set(s.base, { name: s.name, tags: s.tags });
          }
        }

        const usdm = [];
        if (Array.isArray(usdmTickers)) {
          for (const t of usdmTickers) {
            if (!t || !t.symbol) continue;
            const price = parseFloat(t.lastPrice);
            if (!Number.isFinite(price) || price <= 0) continue;
            const changePct = parseFloat(t.priceChangePercent) || 0;
            const high = parseFloat(t.highPrice) || price;
            const low = parseFloat(t.lowPrice) || price;
            const volume = parseFloat(t.volume) || 0;
            const quoteVolume = parseFloat(t.quoteVolume) || 0;
            const prem = premMap.get(t.symbol) || {};
            let quote = 'USDT';
            let base = t.symbol;
            if (t.symbol.endsWith('USDT')) { base = t.symbol.slice(0, -4); quote = 'USDT'; }
            else if (t.symbol.endsWith('USDC')) { base = t.symbol.slice(0, -4); quote = 'USDC'; }
            else if (t.symbol.includes('_')) { base = t.symbol.split('_')[0].replace(/USDT$/, ''); quote = 'DELIVERY'; }
            const cleanBase = base.replace(/^1000/, '');
            const bInfo = baseInfoMap.get(base) || baseInfoMap.get(cleanBase);

            usdm.push({
              symbol: t.symbol,
              chartSym: `BINANCE_USDM:${t.symbol}`,
              market: 'usdm',
              base,
              quote,
              name: (bInfo ? bInfo.name : base) + ' Perpetual',
              price,
              changePct,
              high,
              low,
              volume,
              quoteVolume,
              markPrice: prem.markPrice || price,
              fundingRate: Number.isFinite(prem.fundingRate) ? prem.fundingRate : 0,
              tags: bInfo ? bInfo.tags : ['Futures']
            });
          }
        }

        const coinm = [];
        if (Array.isArray(coinmTickers)) {
          for (const t of coinmTickers) {
            if (!t || !t.symbol) continue;
            const price = parseFloat(t.lastPrice);
            if (!Number.isFinite(price) || price <= 0) continue;
            const changePct = parseFloat(t.priceChangePercent) || 0;
            const high = parseFloat(t.highPrice) || price;
            const low = parseFloat(t.lowPrice) || price;
            const volume = parseFloat(t.volume) || 0;
            const baseVolume = parseFloat(t.baseVolume) || 0;
            const estUsdVol = baseVolume * price;
            const pair = t.pair || t.symbol.split('_')[0];
            const base = pair.replace(/USD$/, '');
            const isPerp = t.symbol.endsWith('_PERP');

            coinm.push({
              symbol: t.symbol,
              chartSym: `BINANCE_COINM:${t.symbol}`,
              market: 'coinm',
              base,
              quote: 'USD',
              pair,
              name: `${base}/USD ${isPerp ? 'COIN-M Perp' : 'Delivery ' + (t.symbol.split('_')[1] || '')}`,
              price,
              changePct,
              high,
              low,
              volume,
              quoteVolume: estUsdVol,
              tags: [isPerp ? 'COIN-M Perp' : 'Delivery']
            });
          }
        }

        // Compute accurate USD volume across all quote assets (USDT, USDC, FDUSD, BTC, ETH, BNB, EUR, TRY, IDR, JPY, BRL, etc.)
        const quoteUsdRate = {
          USDT: 1, USDC: 1, FDUSD: 1, USD1: 1, U: 1, USD: 1, USDS: 1, RLUSD: 1
        };
        for (const s of spot) {
          if (s.quote === 'USDT' && s.price > 0) {
            quoteUsdRate[s.base] = s.price;
          } else if (s.base === 'USDT' && s.price > 0) {
            quoteUsdRate[s.quote] = 1 / s.price;
          } else if (s.quote === 'USDC' && !quoteUsdRate[s.base] && s.price > 0) {
            quoteUsdRate[s.base] = s.price;
          }
        }
        // Fallback FX rates for any minor fiat quote without direct USDT pair
        const fallbackFx = { EUR: 1.09, EURI: 1.09, TRY: 0.028, JPY: 0.0064, IDR: 0.000058, BRL: 0.17, ARS: 0.00095, MXN: 0.05, COP: 0.00023, ZAR: 0.055, KZT: 0.002, AED: 0.272, THB: 0.029 };
        for (const s of spot) {
          const rate = quoteUsdRate[s.quote] || fallbackFx[s.quote] || 1;
          s.usdVolume = (s.quoteVolume || 0) * rate;
        }

        spot.sort((a, b) => (b.usdVolume || 0) - (a.usdVolume || 0));
        usdm.sort((a, b) => (b.quoteVolume || 0) - (a.quoteVolume || 0));
        coinm.sort((a, b) => (b.quoteVolume || 0) - (a.quoteVolume || 0));

        const payload = {
          ts: Date.now(),
          spot,
          usdm,
          coinm,
          counts: {
            spot: spot.length,
            usdm: usdm.length,
            coinm: coinm.length,
            total: spot.length + usdm.length + coinm.length
          },
          quoteCounts,
          tagCounts
        };

        const body = JSON.stringify(payload);
        binanceAllMarketsCache = { ts: Date.now(), body };
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
        res.end(body);
      })
      .catch((err) => {
        if (binanceAllMarketsCache.body) {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
          res.end(binanceAllMarketsCache.body);
          return;
        }
        res.writeHead(502, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: err.message }));
      });
    return;
  }

  // API: Unified Multi-Exchange Crypto Klines Proxy (Delta India, Bybit, Coinbase, Bitfinex, Bitfinex Longs/Shorts, Bitget, Gate, MEXC, HTX, Binance)
  if (pathname === '/api/exchange/klines') {
    const exchange = String(parsedUrl.query.exchange || 'binance_spot').toLowerCase().trim();
    const symbol = String(parsedUrl.query.symbol || 'BTCUSDT').trim();
    const interval = String(parsedUrl.query.interval || '15m').trim();
    const limit = Math.min(500, Math.max(10, parseInt(parsedUrl.query.limit, 10) || 250));

    const tfSecMap = { '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '6h': 21600, '12h': 43200, '1d': 86400, '1w': 604800 };
    const tfSec = tfSecMap[interval] || 900;

    const loadExchange = async () => {
      let candles = [];

      if (exchange === 'delta') {
        const resMap = { '1m': '1m', '3m': '3m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1h', '2h': '2h', '4h': '4h', '6h': '6h', '1d': '1d', '1w': '1w' };
        const resStr = resMap[interval] || '15m';
        const end = Math.floor(Date.now() / 1000);
        const start = end - (tfSec * Math.min(limit, 400));
        const j = await fetchHttpsJson(`https://api.india.delta.exchange/v2/history/candles?resolution=${encodeURIComponent(resStr)}&symbol=${encodeURIComponent(symbol.toUpperCase())}&start=${start}&end=${end}`);
        const arr = (j && Array.isArray(j.result)) ? j.result : [];
        candles = arr.map(c => [Number(c.time), parseFloat(c.open), parseFloat(c.high), parseFloat(c.low), parseFloat(c.close), parseFloat(c.volume) || 0]);
      } else if (exchange === 'bybit_spot' || exchange === 'bybit_swap') {
        const cat = exchange === 'bybit_swap' ? 'linear' : 'spot';
        const ivMap = { '1m': '1', '3m': '3', '5m': '5', '15m': '15', '30m': '30', '1h': '60', '2h': '120', '4h': '240', '6h': '360', '12h': '720', '1d': 'D', '1w': 'W' };
        const iv = ivMap[interval] || '15';
        const j = await fetchHttpsJson(`https://api.bybit.com/v5/market/kline?category=${cat}&symbol=${encodeURIComponent(symbol.toUpperCase())}&interval=${iv}&limit=${Math.min(limit, 500)}`);
        const arr = (j && j.result && Array.isArray(j.result.list)) ? j.result.list : [];
        candles = arr.map(k => [Math.floor(Number(k[0]) / 1000), parseFloat(k[1]), parseFloat(k[2]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[5]) || 0]);
      } else if (exchange === 'coinbase') {
        // Coinbase supports 60, 300, 900, 3600, 21600, 86400
        const granMap = { '1m': 60, '3m': 300, '5m': 300, '15m': 900, '30m': 900, '1h': 3600, '2h': 3600, '4h': 21600, '6h': 21600, '1d': 86400, '1w': 86400 };
        const gran = granMap[interval] || 900;
        const arr = await fetchHttpsJson(`https://api.exchange.coinbase.com/products/${encodeURIComponent(symbol.toUpperCase())}/candles?granularity=${gran}`);
        if (Array.isArray(arr)) {
          candles = arr.slice(0, limit).map(k => [Number(k[0]), parseFloat(k[3]), parseFloat(k[2]), parseFloat(k[1]), parseFloat(k[4]), parseFloat(k[5]) || 0]);
        }
      } else if (exchange === 'bitfinex_spot') {
        const tfMap = { '1m': '1m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1h', '4h': '3h', '6h': '6h', '12h': '12h', '1d': '1D', '1w': '1W' };
        const tf = tfMap[interval] || '15m';
        const arr = await fetchHttpsJson(`https://api-pub.bitfinex.com/v2/candles/trade:${tf}:${encodeURIComponent(symbol)}/hist?limit=${Math.min(limit, 500)}`);
        if (Array.isArray(arr)) {
          // Bitfinex candle: [MTS, OPEN, CLOSE, HIGH, LOW, VOLUME]
          candles = arr.map(k => [Math.floor(Number(k[0]) / 1000), parseFloat(k[1]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[2]), parseFloat(k[5]) || 0]);
        }
      } else if (exchange === 'bitfinex_longs' || exchange === 'bitfinex_shorts') {
        const side = exchange === 'bitfinex_shorts' ? 'short' : 'long';
        const tf = (interval === '1d' || interval === '1w') ? '1d' : ((interval === '1h' || interval === '4h') ? '1h' : '1m');
        const arr = await fetchHttpsJson(`https://api-pub.bitfinex.com/v2/stats1/pos.size:${tf}:${encodeURIComponent(symbol)}:${side}/hist?limit=${Math.min(limit, 400)}`);
        if (Array.isArray(arr)) {
          const pts = arr.map(p => [Math.floor(Number(p[0]) / 1000), parseFloat(p[1])]).filter(p => Number.isFinite(p[1])).sort((a, b) => a[0] - b[0]);
          candles = pts.map((p, idx) => {
            const prev = idx > 0 ? pts[idx - 1][1] : p[1];
            return [p[0], prev, Math.max(prev, p[1]), Math.min(prev, p[1]), p[1], 0];
          });
        }
      } else if (exchange === 'bitget_spot' || exchange === 'bitget_swap') {
        if (exchange === 'bitget_spot') {
          const gMap = { '1m': '1min', '5m': '5min', '15m': '15min', '30m': '30min', '1h': '1h', '4h': '4h', '6h': '6h', '12h': '12h', '1d': '1day', '1w': '1week' };
          const g = gMap[interval] || '15min';
          const j = await fetchHttpsJson(`https://api.bitget.com/api/v2/spot/market/candles?symbol=${encodeURIComponent(symbol.toUpperCase())}&granularity=${g}&limit=${Math.min(limit, 500)}`);
          const arr = (j && Array.isArray(j.data)) ? j.data : [];
          candles = arr.map(k => [Math.floor(Number(k[0]) / 1000), parseFloat(k[1]), parseFloat(k[2]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[5]) || 0]);
        } else {
          const gMap = { '1m': '1m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1H', '4h': '4H', '6h': '6H', '12h': '12H', '1d': '1D', '1w': '1W' };
          const g = gMap[interval] || '15m';
          const j = await fetchHttpsJson(`https://api.bitget.com/api/v2/mix/market/candles?symbol=${encodeURIComponent(symbol.toUpperCase())}&productType=USDT-FUTURES&granularity=${g}&limit=${Math.min(limit, 500)}`);
          const arr = (j && Array.isArray(j.data)) ? j.data : [];
          candles = arr.map(k => [Math.floor(Number(k[0]) / 1000), parseFloat(k[1]), parseFloat(k[2]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[5]) || 0]);
        }
      } else if (exchange === 'gate_spot') {
        const gMap = { '1m': '1m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1h', '4h': '4h', '8h': '8h', '1d': '1d', '1w': '7d' };
        const g = gMap[interval] || '15m';
        const arr = await fetchHttpsJson(`https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=${encodeURIComponent(symbol.toUpperCase())}&interval=${g}&limit=${Math.min(limit, 500)}`);
        if (Array.isArray(arr)) {
          // Gate Spot: [t_sec, quoteVol, close, high, low, open, baseVol, closed]
          candles = arr.map(k => [Number(k[0]), parseFloat(k[5]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[2]), parseFloat(k[6]) || 0]);
        }
      } else if (exchange === 'gate_swap') {
        const gMap = { '1m': '1m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1h', '4h': '4h', '8h': '8h', '1d': '1d', '1w': '7d' };
        const g = gMap[interval] || '15m';
        const arr = await fetchHttpsJson(`https://api.gateio.ws/api/v4/futures/usdt/candlesticks?contract=${encodeURIComponent(symbol.toUpperCase())}&interval=${g}&limit=${Math.min(limit, 500)}`);
        if (Array.isArray(arr)) {
          candles = arr.map(k => [Number(k.t), parseFloat(k.o), parseFloat(k.h), parseFloat(k.l), parseFloat(k.c), parseFloat(k.v) || 0]);
        }
      } else if (exchange === 'mexc_spot') {
        const arr = await fetchHttpsJson(`https://api.mexc.com/api/v3/klines?symbol=${encodeURIComponent(symbol.toUpperCase())}&interval=${encodeURIComponent(interval)}&limit=${Math.min(limit, 500)}`);
        if (Array.isArray(arr)) {
          candles = arr.map(k => [Math.floor(Number(k[0]) / 1000), parseFloat(k[1]), parseFloat(k[2]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[5]) || 0]);
        }
      } else if (exchange === 'htx_spot') {
        const pMap = { '1m': '1min', '5m': '5min', '15m': '15min', '30m': '30min', '1h': '60min', '4h': '4hour', '1d': '1day', '1w': '1week' };
        const p = pMap[interval] || '15min';
        const j = await fetchHttpsJson(`https://api.huobi.pro/market/history/kline?period=${p}&size=${Math.min(limit, 500)}&symbol=${encodeURIComponent(symbol.toLowerCase())}`);
        const arr = (j && Array.isArray(j.data)) ? j.data : [];
        candles = arr.map(k => [Number(k.id), parseFloat(k.open), parseFloat(k.high), parseFloat(k.low), parseFloat(k.close), parseFloat(k.amount) || 0]);
      } else {
        const mkt = exchange === 'binance_usdm' ? 'usdm' : (exchange === 'binance_coinm' ? 'coinm' : 'spot');
        const arr = await fetchBinanceJson('/klines', mkt, `symbol=${encodeURIComponent(symbol.toUpperCase())}&interval=${encodeURIComponent(interval)}&limit=${Math.min(limit, 500)}`);
        if (Array.isArray(arr)) {
          candles = arr.map(k => [Math.floor(Number(k[0]) / 1000), parseFloat(k[1]), parseFloat(k[2]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[5]) || 0]);
        }
      }

      // Filter invalid candles & sort chronologically ascending + deduplicate by timestamp
      const valid = candles.filter(c => c && Number.isFinite(c[0]) && Number.isFinite(c[4]) && c[4] > 0);
      valid.sort((a, b) => a[0] - b[0]);
      const dedup = [];
      for (const c of valid) {
        if (dedup.length === 0 || dedup[dedup.length - 1][0] !== c[0]) dedup.push(c);
        else dedup[dedup.length - 1] = c;
      }
      return dedup;
    };

    const loadWithRetry = async () => {
      try { return await loadExchange(); }
      catch (e) {
        if (String(e && e.message).includes('ECONNRESET')) {
          await new Promise(r => setTimeout(r, 250));
          return await loadExchange();
        }
        throw e;
      }
    };

    loadWithRetry()
      .then(candles => {
        if (!candles.length) {
          res.writeHead(404, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ error: `No candles returned for ${exchange}:${symbol}` }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ exchange, symbol, interval, candles }));
      })
      .catch(err => {
        res.writeHead(502, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: err.message }));
      });
    return;
  }

  // API: Live Financial Market News Feed (Crypto, India, US/Global, Forex RSS -> JSON)
  if (pathname === '/api/news') {
    const rawCat = String(parsedUrl.query.cat || 'all').toLowerCase().trim();
    const cat = ['all', 'crypto', 'india', 'forex', 'us'].includes(rawCat) ? rawCat : 'all';
    const cached = newsCache.get(cat);
    if (cached && (Date.now() - cached.ts) < 300000) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(cached.body);
      return;
    }

    const fetchRssText = (targetUrl, depth = 0) => new Promise((resolve) => {
      if (depth > 3) return resolve('');
      try {
        const req = https.get(targetUrl, {
          timeout: 8000,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'application/rss+xml, application/xml, text/xml, */*'
          }
        }, (uRes) => {
          if (uRes.statusCode >= 300 && uRes.statusCode < 400 && uRes.headers.location) {
            const nextUrl = new URL(uRes.headers.location, targetUrl).href;
            if (!isSafeExternalHttpsUrl(nextUrl)) return resolve('');
            return fetchRssText(nextUrl, depth + 1).then(resolve);
          }
          if (uRes.statusCode !== 200) return resolve('');
          const chunks = [];
          let totalBytes = 0;
          let aborted = false;
          uRes.on('data', (c) => {
            if (aborted) return;
            totalBytes += c.length;
            if (totalBytes > 2 * 1024 * 1024) {
              aborted = true;
              try { req.destroy(); } catch { }
              return resolve('');
            }
            chunks.push(c);
          });
          uRes.on('end', () => {
            if (!aborted) resolve(Buffer.concat(chunks).toString('utf8'));
          });
        });
        req.on('timeout', () => { req.destroy(); resolve(''); });
        req.on('error', () => resolve(''));
      } catch (e) { resolve(''); }
    });

    const cleanXml = (str) => String(str || '')
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/\s+/g, ' ')
      .trim();

    const parseRssItems = (xml, sourceName, categoryTag) => {
      if (!xml) return [];
      const items = [];
      const re = /<item[\s>]([\s\S]*?)<\/item>/gi;
      let m;
      while ((m = re.exec(xml)) !== null && items.length < 15) {
        const blk = m[1];
        const titleM = blk.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const linkM = blk.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
        const pubM = blk.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);
        const descM = blk.match(/<description[^>]*>([\s\S]*?)<\/description>/i);
        const title = cleanXml(titleM ? titleM[1] : '');
        const rawLink = cleanXml(linkM ? linkM[1] : '');
        const link = /^https?:\/\//i.test(rawLink) ? rawLink : '';
        const pubStr = cleanXml(pubM ? pubM[1] : '');
        const desc = cleanXml(descM ? descM[1] : '').slice(0, 180);
        if (!title || title.length < 8) continue;
        const ts = pubStr ? (Date.parse(pubStr) || Date.now()) : Date.now();
        items.push({ title, link, source: sourceName, category: categoryTag, summary: desc, ts });
      }
      return items;
    };

    const feedMap = {
      crypto: [
        ['CoinTelegraph', 'Crypto', 'https://cointelegraph.com/rss'],
        ['CoinDesk', 'Crypto', 'https://www.coindesk.com/arc/outboundfeeds/rss/']
      ],
      india: [
        ['Economic Times', 'India', 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms'],
        ['Moneycontrol', 'India', 'https://www.moneycontrol.com/rss/marketreports.xml']
      ],
      forex: [
        ['FXStreet', 'Forex', 'https://www.fxstreet.com/rss/news'],
        ['Investing.com', 'Forex', 'https://www.investing.com/rss/news_1.rss']
      ],
      us: [
        ['Investing Stocks', 'US & Global', 'https://www.investing.com/rss/news_25.rss'],
        ['CNBC Markets', 'US & Global', 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664']
      ]
    };

    const targets = cat === 'all'
      ? [
        ...feedMap.crypto.slice(0, 1),
        ...feedMap.india.slice(0, 1),
        ...feedMap.forex.slice(0, 1),
        ...feedMap.us.slice(0, 1)
      ]
      : (feedMap[cat] || feedMap.crypto);

    Promise.all(targets.map(async ([src, tag, feedUrl]) => {
      const xml = await fetchRssText(feedUrl);
      return parseRssItems(xml, src, tag);
    }))
      .then((groups) => {
        const merged = groups.flat();
        const seen = new Set();
        const unique = [];
        for (const it of merged) {
          const key = it.title.toLowerCase().slice(0, 55);
          if (seen.has(key)) continue;
          seen.add(key);
          unique.push(it);
        }
        unique.sort((a, b) => (b.ts || 0) - (a.ts || 0));
        const body = JSON.stringify({ cat, count: unique.length, items: unique.slice(0, 40) });
        setBoundedCache(newsCache, cat, { ts: Date.now(), body }, 20);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(body);
      })
      .catch((err) => {
        res.writeHead(502, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: err.message, items: [] }));
      });
    return;
  }

  // API: Live Yahoo Options Chain Proxy (Calls/Puts Volume Profile & IV)
  if (pathname === '/api/yahoo/options') {
    const symbol = String(parsedUrl.query.symbol || 'SPY').trim().replace(/\.NS$|\.BO$/i, '');
    const optUrl = `https://query2.finance.yahoo.com/v7/finance/options/${encodeURIComponent(symbol)}`;
    fetchHttpsJson(optUrl)
      .then((json) => {
        const resObj = json && json.optionChain && json.optionChain.result && json.optionChain.result[0];
        if (!resObj || !Array.isArray(resObj.options) || !resObj.options[0]) {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ fallback: true, symbol }));
          return;
        }
        const opt = resObj.options[0];
        const spot = resObj.quote ? Number(resObj.quote.regularMarketPrice) : null;
        const calls = (opt.calls || []).map(c => ({ strike: Number(c.strike), oi: Number(c.openInterest) || 0, vol: Number(c.volume) || 0, iv: Number(c.impliedVolatility) || 0 }));
        const puts = (opt.puts || []).map(p => ({ strike: Number(p.strike), oi: Number(p.openInterest) || 0, vol: Number(p.volume) || 0, iv: Number(p.impliedVolatility) || 0 }));
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ fallback: false, symbol, spot, expirationDate: opt.expirationDate, calls, puts }));
      })
      .catch(() => {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ fallback: true, symbol }));
      });
    return;
  }

  // API: Yahoo Finance Chart Proxy (Forex, Commodities, Indian Stocks / Indices, + Live Spot XAU/XAG + period1/period2 paging)
  if (pathname === '/api/yahoo/chart') {
    const symbol = String(parsedUrl.query.symbol || 'EURUSD=X').trim();
    const interval = String(parsedUrl.query.interval || '15m').trim();
    const range = String(parsedUrl.query.range || '1mo').trim();
    const p1 = parsedUrl.query.period1 ? Number(parsedUrl.query.period1) : null;
    const p2 = parsedUrl.query.period2 ? Number(parsedUrl.query.period2) : null;
    const isHistRange = Number.isFinite(p1) && Number.isFinite(p2) && p2 > p1;
    const rawPrePost = String(parsedUrl.query.includePrePost || '').trim();
    const autoPrePost = (symbol.endsWith('=F') || symbol.endsWith('=X') || resolveSpotMetalKind(symbol)) ? 'true' : 'false';
    const includePrePost = rawPrePost === 'true' ? 'true' : (rawPrePost === 'false' && !resolveSpotMetalKind(symbol) && !symbol.endsWith('=F') && !symbol.endsWith('=X') ? 'false' : autoPrePost);
    const cacheKey = `${symbol}|${interval}|${range}|${p1 || ''}|${p2 || ''}|${includePrePost}`;
    const cached = yahooChartCache.get(cacheKey);
    const ttlMs = isHistRange ? 60000 : 1000;
    if (cached && (Date.now() - cached.ts) < ttlMs) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(cached.body);
      return;
    }

    const spotKind = resolveSpotMetalKind(symbol);
    const yUrl = isHistRange
      ? `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=${encodeURIComponent(interval)}&period1=${Math.floor(p1)}&period2=${Math.floor(p2)}&includePrePost=${includePrePost}&events=div%2Csplit`
      : `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}&includePrePost=${includePrePost}&events=div%2Csplit`;
    const chartPromise = spotKind
      ? buildSpotMetalChart(spotKind, interval, range, p1, p2)
      : fetchHttpsJson(yUrl).then((json) => parseYahooChartPayload(json, symbol));

    chartPromise
      .then((parsed) => {
        if (!parsed || parsed.candles.length === 0) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'No chart data from Yahoo', symbol }));
          return;
        }
        const body = JSON.stringify(parsed);
        setBoundedCache(yahooChartCache, cacheKey, { ts: Date.now(), body }, 300);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(body);
      })
      .catch((err) => {
        if (cached) {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
          res.end(cached.body);
          return;
        }
        res.writeHead(502, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: false, error: 'Market chart feed unavailable: ' + (err && err.message ? err.message : 'upstream error'), symbol, candles: [] }));
      });
    return;
  }

  // API: Yahoo Finance Global Symbol Search (Stocks, ETFs, Indices, Futures, Forex, Bonds worldwide)
  if (pathname === '/api/yahoo/search') {
    const q = String(parsedUrl.query.q || '').trim();
    if (q.length < 1) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify([]));
      return;
    }
    const cacheKey = q.toUpperCase();
    const cached = yahooSearchCache.get(cacheKey);
    if (cached && (Date.now() - cached.ts) < 300000) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(cached.body);
      return;
    }
    const allowedTypes = new Set(['EQUITY', 'ETF', 'INDEX', 'CURRENCY', 'FUTURE', 'CRYPTOCURRENCY', 'MUTUALFUND']);
    const searchUrl = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=20&newsCount=0&enableFuzzyQuery=true`;
    fetchHttpsJson(searchUrl)
      .then((json) => {
        const rawQuotes = (json && Array.isArray(json.quotes)) ? json.quotes : [];
        const items = rawQuotes
          .filter(item => item && item.symbol && (!item.quoteType || allowedTypes.has(item.quoteType)))
          .map(item => ({
            symbol: item.symbol,
            shortname: item.shortname || item.longname || item.symbol,
            longname: item.longname || item.shortname || item.symbol,
            quoteType: item.quoteType || 'EQUITY',
            exchDisp: item.exchDisp || item.exchange || ''
          }));
        const qU = q.toUpperCase();
        if ((qU.includes('XAU') || qU.includes('GOLD')) && !items.some(i => i.symbol === 'XAUUSD')) {
          items.unshift({ symbol: 'XAUUSD', shortname: 'XAU/USD (Spot Gold)', longname: 'Gold Spot / US Dollar', quoteType: 'CURRENCY', exchDisp: 'SPOT' });
        }
        if ((qU.includes('XAG') || qU.includes('SILVER')) && !items.some(i => i.symbol === 'XAGUSD')) {
          items.unshift({ symbol: 'XAGUSD', shortname: 'XAG/USD (Spot Silver)', longname: 'Silver Spot / US Dollar', quoteType: 'CURRENCY', exchDisp: 'SPOT' });
        }
        const body = JSON.stringify(items);
        yahooSearchCache.set(cacheKey, { ts: Date.now(), body });
        if (yahooSearchCache.size > 400) {
          const oldestKey = yahooSearchCache.keys().next().value;
          yahooSearchCache.delete(oldestKey);
        }
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(body);
      })
      .catch((err) => {
        const qUpper = q.toUpperCase();
        const fallbackMatches = [
          { symbol: 'RELIANCE.NS', shortname: 'Reliance Industries', longname: 'Reliance Industries Limited', quoteType: 'EQUITY', exchDisp: 'NSE' },
          { symbol: 'TCS.NS', shortname: 'Tata Consultancy', longname: 'Tata Consultancy Services', quoteType: 'EQUITY', exchDisp: 'NSE' },
          { symbol: 'TSLA', shortname: 'Tesla Inc', longname: 'Tesla, Inc.', quoteType: 'EQUITY', exchDisp: 'NASDAQ' },
          { symbol: 'AAPL', shortname: 'Apple Inc', longname: 'Apple Inc.', quoteType: 'EQUITY', exchDisp: 'NASDAQ' },
          { symbol: 'TLT', shortname: 'iShares 20+ Year Treasury', longname: 'iShares 20+ Year Treasury Bond ETF', quoteType: 'ETF', exchDisp: 'NASDAQ' },
          { symbol: 'GC=F', shortname: 'Gold', longname: 'Gold Futures', quoteType: 'FUTURE', exchDisp: 'COMEX' }
        ].filter(item => item.symbol.includes(qUpper) || item.shortname.toUpperCase().includes(qUpper));

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(fallbackMatches));
      });
    return;
  }

  // API: Yahoo Finance Lightweight Multi-Symbol Quotes (for Watchlist / Home Ticker / 1s Live Chart Ticks)
  if (pathname === '/api/yahoo/quotes') {
    const rl = checkRateLimit('yquotes:' + getClientIp(req), 120, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Too many quote requests. Retry in ${rl.retryAfterSec}s.` }));
      return;
    }
    const rawSyms = String(parsedUrl.query.symbols || '').trim();
    const isLive = parsedUrl.query.live === '1';
    const symList = rawSyms.split(',').map(s => s.trim()).filter(Boolean).slice(0, 120);
    if (symList.length === 0) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify([]));
      return;
    }

    runWithConcurrency(symList, 10, async (sym) => {
      const cacheKey = isLive ? `LIVE:${sym}` : sym;
      const cached = yahooQuoteCache.get(cacheKey);
      const ttlMs = isLive ? 900 : 8000;
      if (cached && (Date.now() - cached.ts) < ttlMs) {
        return cached.data;
      }

      const spotKind = resolveSpotMetalKind(sym);
      if (spotKind) {
        try {
          const spot = await fetchSpotMetalPrice(spotKind);
          const dec = spotKind === 'XAU' ? 2 : 3;
          const px = Number(spot.price.toFixed(dec));
          let basisInfo = spotBasisCache.get(spotKind);
          if (!basisInfo || (Date.now() - basisInfo.ts) > 60000) {
            try {
              const futSym = spotKind === 'XAU' ? 'GC=F' : 'SI=F';
              const j = await fetchHttpsJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(futSym)}?interval=1d&range=5d&includePrePost=true`);
              const p = parseYahooChartPayload(j, futSym);
              if (p) {
                const futPx = Number(p.regularMarketPrice) || (p.candles.length ? p.candles[p.candles.length - 1][4] : px);
                const basis = px - futPx;
                const refPrev = p.candles.length >= 2 ? p.candles[p.candles.length - 2][4] : p.previousClose;
                basisInfo = { ts: Date.now(), basis, prevClose: Number.isFinite(refPrev) ? Number((refPrev + basis).toFixed(dec)) : px };
                spotBasisCache.set(spotKind, basisInfo);
              }
            } catch { }
          }
          const prevClose = (basisInfo && Number.isFinite(basisInfo.prevClose)) ? basisInfo.prevClose : px;
          const changePct = prevClose ? ((px - prevClose) / prevClose) * 100 : 0;
          const item = { symbol: sym, price: px, prevClose, changePct, volume: 0, currency: 'USD', live: true };
          setBoundedCache(yahooQuoteCache, cacheKey, { ts: Date.now(), data: item }, 500);
          return item;
        } catch (err) {
          if (cached && cached.data) return cached.data;
          return { symbol: sym, price: null, prevClose: null, changePct: null, volume: 0, error: err.message };
        }
      }

      const qUrl = isLive
        ? `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1m&range=1d&includePrePost=true`
        : `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=5d&includePrePost=false`;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const json = await fetchHttpsJson(qUrl);
          const parsed = parseYahooChartPayload(json, sym);
          if (!parsed) return { symbol: sym, price: null, prevClose: null, changePct: null, volume: 0 };
          const price = parsed.regularMarketPrice;
          let prevClose = parsed.previousClose;
          if (!isLive && parsed.candles.length >= 2) {
            prevClose = parsed.candles[parsed.candles.length - 2][4];
          }
          const lastCandleVol = parsed.candles.length ? (parsed.candles[parsed.candles.length - 1][5] || 0) : 0;
          const changePct = (price !== null && prevClose) ? ((price - prevClose) / prevClose) * 100 : 0;
          const item = { symbol: sym, price, prevClose, changePct, volume: lastCandleVol, currency: parsed.currency || '' };
          setBoundedCache(yahooQuoteCache, cacheKey, { ts: Date.now(), data: item }, 500);
          return item;
        } catch (err) {
          if (attempt === 0) {
            await new Promise(r => setTimeout(r, 220));
            continue;
          }
          if (cached && cached.data) return cached.data;
          return { symbol: sym, price: null, prevClose: null, changePct: null, volume: 0, error: err.message };
        }
      }
    }).then((results) => {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify(results));
    });
    return;
  }

  // API: Global Crypto Market Cap & Dominance Proxy (5 min cache)
  if (pathname === '/api/market/global') {
    if (globalMarketCache.body && (Date.now() - globalMarketCache.ts) < 300000) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(globalMarketCache.body);
      return;
    }
    fetchHttpsJson('https://api.coingecko.com/api/v3/global')
      .then((json) => {
        const d = json && json.data;
        if (!d || !d.total_market_cap || !d.market_cap_percentage) throw new Error('Invalid CoinGecko global payload');
        const totalCapUsd = Number(d.total_market_cap.usd) || 0;
        const capChangePct24h = Number(d.market_cap_change_percentage_24h_usd) || 0;
        const btcDom = Number(d.market_cap_percentage.btc) || 0;
        const ethDom = Number(d.market_cap_percentage.eth) || 0;
        const othersDom = Math.max(0, 100 - btcDom - ethDom);
        const payload = JSON.stringify({ totalCapUsd, capChangePct24h, btcDom, ethDom, othersDom });
        globalMarketCache = { ts: Date.now(), body: payload };
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(payload);
      })
      .catch((err) => {
        if (globalMarketCache.body) {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
          res.end(globalMarketCache.body);
          return;
        }
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      });
    return;
  }

  // API: Crypto Fear & Greed Index Proxy (5 min cache)
  if (pathname === '/api/market/fng') {
    if (fngCache.body && (Date.now() - fngCache.ts) < 300000) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(fngCache.body);
      return;
    }
    fetchHttpsJson('https://api.alternative.me/fng/?limit=1')
      .then((json) => {
        const entry = json && Array.isArray(json.data) && json.data[0] ? json.data[0] : null;
        if (!entry) throw new Error('Invalid FNG payload');
        const payload = JSON.stringify({
          value: parseInt(entry.value, 10),
          classification: entry.value_classification || 'Neutral',
          timestamp: entry.timestamp ? parseInt(entry.timestamp, 10) : Math.floor(Date.now() / 1000)
        });
        fngCache = { ts: Date.now(), body: payload };
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(payload);
      })
      .catch((err) => {
        if (fngCache.body) {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
          res.end(fngCache.body);
          return;
        }
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      });
    return;
  }

  // ==========================================
  // AUTH & FREE/PRO ACCOUNT APIs (Google OAuth + Cloud Sync via Firebase Cloud Firestore)
  // ==========================================
  if (pathname === '/api/db/health' && req.method === 'GET') {
    const rl = checkRateLimit('dbhealth:' + getClientIp(req), 12, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` }));
      return;
    }
    loadLocalEnv();
    dbHealthCheck().then((health) => {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify(health));
    }).catch((err) => {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  function readJsonBody(request) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let total = 0;
      let aborted = false;
      request.on('data', c => {
        if (aborted) return;
        total += c.length;
        if (total > 1048576) {
          aborted = true;
          try { request.resume(); } catch { }
          const err = new Error('Body too large');
          err.statusCode = 413;
          return reject(err);
        }
        chunks.push(c);
      });
      request.on('end', () => {
        if (aborted) return;
        try {
          const raw = Buffer.concat(chunks).toString('utf8');
          resolve(raw ? JSON.parse(raw) : {});
        } catch (err) {
          reject(new Error('Invalid JSON body'));
        }
      });
      request.on('error', reject);
    });
  }

  function decodeJwtPayload(jwt) {
    const parts = String(jwt || '').split('.');
    if (parts.length !== 3) throw new Error('Malformed Google ID token');
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    return JSON.parse(Buffer.from(b64 + pad, 'base64').toString('utf8'));
  }

  async function verifyGoogleIdToken(idToken) {
    const claims = decodeJwtPayload(idToken);
    if (!claims || claims.aud !== GOOGLE_CLIENT_ID) {
      throw new Error('Token audience mismatch');
    }
    const validIss = claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';
    if (!validIss) throw new Error('Invalid token issuer');
    if (claims.exp && Number(claims.exp) * 1000 < Date.now()) {
      throw new Error('Google session expired');
    }
    const info = await fetchHttpsJson('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken));
    const emailVerified = info && (info.email_verified === true || info.email_verified === 'true');
    if (!info || info.aud !== GOOGLE_CLIENT_ID || !info.sub || !info.email || !emailVerified) {
      throw new Error('Google ID token signature could not be verified');
    }
    return info;
  }

  function sanitizeUserForClient(u) {
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      picture: u.picture || '',
      provider: u.provider || 'email',
      plan: u.plan === 'pro' ? 'pro' : 'free',
      proTier: u.proTier || null,
      proExpiresAt: u.proExpiresAt || null,
      createdAt: u.createdAt,
      proSince: u.proSince || null,
      lastPaymentId: u.lastPaymentId || null,
      watchlist: Array.isArray(u.watchlist) ? u.watchlist : null,
      journal: Array.isArray(u.journal) ? u.journal : null,
      drawingsBySymbol: (u.drawingsBySymbol && typeof u.drawingsBySymbol === 'object') ? u.drawingsBySymbol : null,
      chartTemplates: Array.isArray(u.chartTemplates) ? u.chartTemplates : null
    };
  }

  async function upsertGoogleUserAndCreateSession(claims) {
    const email = String(claims.email || '').toLowerCase();
    const uid = 'g_' + String(claims.sub || crypto.createHash('sha256').update(email).digest('hex').slice(0, 16));
    let existing = await dbGetUser(uid);
    if (!existing && email) {
      try {
        const byEmail = await dbFindUserByEmail(email);
        if (byEmail && (byEmail.plan === 'pro' || !byEmail.passHash)) {
          existing = byEmail;
        }
      } catch { }
    }
    existing = existing || {};
    const finalUid = existing.id && String(existing.id).startsWith('g_') ? existing.id : uid;
    if (existing.id && existing.id !== finalUid && existing.plan === 'pro') {
      try {
        await dbSaveUser({ ...existing, plan: 'free', proSince: null, proTier: null, proExpiresAt: null });
      } catch { }
    }
    const user = {
      ...existing,
      id: finalUid,
      email,
      name: claims.name || email.split('@')[0] || 'Trader',
      picture: claims.picture || existing.picture || '',
      provider: 'google',
      plan: existing.plan === 'pro' ? 'pro' : 'free',
      proTier: existing.proTier || null,
      proExpiresAt: existing.proExpiresAt || null,
      createdAt: existing.createdAt || new Date().toISOString(),
      proSince: existing.proSince || null,
      watchlist: existing.watchlist || null,
      journal: existing.journal || null
    };
    delete user.passHash;
    await dbSaveUser(user);
    const sessionToken = crypto.randomBytes(24).toString('hex');
    await dbCreateSession(sessionToken, finalUid);
    return { token: sessionToken, user: sanitizeUserForClient(user) };
  }

  if (pathname === '/api/auth/google' && req.method === 'POST') {
    const rl = checkRateLimit('auth:' + getClientIp(req), 25, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Too many requests. Try again in ${rl.retryAfterSec}s.` }));
      return;
    }
    readJsonBody(req).then(async (body) => {
      const claims = await verifyGoogleIdToken(body.credential);
      const result = await upsertGoogleUserAndCreateSession(claims);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, ...result }));
    }).catch((err) => {
      const status = String(err.message || '').includes('Firebase Cloud Firestore') ? 503 : 400;
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (pathname === '/api/auth/google-token' && req.method === 'POST') {
    const rl = checkRateLimit('auth:' + getClientIp(req), 25, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Too many requests. Try again in ${rl.retryAfterSec}s.` }));
      return;
    }
    readJsonBody(req).then(async (body) => {
      const accessToken = String(body.access_token || '').trim();
      if (!accessToken) throw new Error('Missing Google access token');
      const tokenInfo = await fetchHttpsJson('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(accessToken));
      const tokAud = String((tokenInfo && (tokenInfo.aud || tokenInfo.azp)) || '');
      if (!tokenInfo || (tokAud !== GOOGLE_CLIENT_ID && tokenInfo.azp !== GOOGLE_CLIENT_ID)) {
        throw new Error('Google access token audience mismatch');
      }
      const info = await fetchHttpsJson('https://www.googleapis.com/oauth2/v3/userinfo?access_token=' + encodeURIComponent(accessToken));
      const emailVerified = info && (info.email_verified === true || info.email_verified === 'true');
      if (!info || !info.sub || !info.email || !emailVerified) throw new Error('Could not verify Google user profile');
      const result = await upsertGoogleUserAndCreateSession(info);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, ...result }));
    }).catch((err) => {
      const status = String(err.message || '').includes('Firebase Cloud Firestore') ? 503 : 400;
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (pathname === '/api/auth/email' && req.method === 'POST') {
    const rl = checkRateLimit('auth:' + getClientIp(req), 20, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Too many requests. Try again in ${rl.retryAfterSec}s.` }));
      return;
    }
    readJsonBody(req).then(async (body) => {
      const email = String(body.email || '').trim().toLowerCase();
      const name = String(body.name || '').trim().slice(0, 64) || email.split('@')[0] || 'Trader';
      const password = String(body.password || '');
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Valid email address is required');
      if (password.length < 6) throw new Error('Password must be at least 6 characters');
      if (password.length > 256) throw new Error('Password must be 256 characters or fewer');

      const uid = 'e_' + crypto.createHash('sha256').update(email).digest('hex').slice(0, 16);
      let existing = await dbGetUser(uid);
      if (!existing) {
        const byEmail = await dbFindUserByEmail(email);
        if (byEmail && byEmail.provider === 'google' && !byEmail.passHash) {
          throw new Error('This email uses Google Sign-In. Please continue with Google.');
        }
        existing = byEmail;
      }
      if (existing) {
        if (!existing.passHash) {
          throw new Error('This account uses Google Sign-In. Please continue with Google.');
        }
        if (!verifyPasswordHash(password, existing.passHash)) {
          throw new Error('Incorrect password for this email');
        }
      }
      const nextPassHash = (existing && existing.passHash && String(existing.passHash).startsWith('scrypt$'))
        ? existing.passHash
        : hashPasswordScrypt(password);
      const user = existing ? { ...existing, passHash: nextPassHash, name: body.name ? name : existing.name } : {
        id: uid,
        email,
        name,
        picture: '',
        provider: 'email',
        passHash: nextPassHash,
        plan: 'free',
        createdAt: new Date().toISOString(),
        proSince: null,
        watchlist: null,
        journal: null
      };
      await dbSaveUser(user);
      const sessionToken = crypto.randomBytes(24).toString('hex');
      await dbCreateSession(sessionToken, user.id);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, token: sessionToken, user: sanitizeUserForClient(user) }));
    }).catch((err) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (pathname === '/api/auth/logout' && req.method === 'POST') {
    readJsonBody(req).then(async (body) => {
      const token = String((body && body.token) || req.headers['x-auth-token'] || '').trim();
      if (token) {
        try { await dbDeleteSession(token); } catch { }
      }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true }));
    }).catch(() => {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true }));
    });
    return;
  }

  if (pathname === '/api/auth/session' && req.method === 'GET') {
    const token = String(parsedUrl.query.token || req.headers['x-auth-token'] || '');
    dbGetSessionUser(token).then((found) => {
      if (!found || !found.user) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Session not found' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, user: sanitizeUserForClient(found.user) }));
    }).catch((err) => {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: false, offline: true, error: err.message }));
    });
    return;
  }

  // Payment Mode & Manual UPI Config
  if (pathname === '/api/payment/config' && req.method === 'GET') {
    const mode = getPaymentMode();
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify({
      ok: true,
      mode,
      manualUpi: getManualUpiConfig()
    }));
    return;
  }

  // STEP 1: Razorpay Standard Checkout - Create Order
  if (pathname === '/api/create-order' && req.method === 'POST') {
    const rl = checkRateLimit('order:' + getClientIp(req), 15, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `Too many order requests. Retry in ${rl.retryAfterSec}s.` }));
      return;
    }
    readJsonBody(req).then(async (body) => {
      const amount = Math.round(Number(body.amount));
      const currency = String(body.currency || 'INR').trim().toUpperCase();
      const receipt = String(body.receipt || ('cp_' + Date.now())).trim().slice(0, 40);
      const token = String(body.token || req.headers['x-auth-token'] || '').trim();

      if (!ALLOWED_PRO_AMOUNTS_PAISE.has(amount) || currency !== 'INR') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid Pro plan amount or currency. Select Monthly (₹499) or Annual (₹1,999).' }));
        return;
      }

      const found = token ? await dbGetSessionUser(token).catch(() => null) : null;
      if (!found || !found.user) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Please sign in first before upgrading to Pro' }));
        return;
      }

      const rzp = getRazorpayClient();
      if (!rzp) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Razorpay credentials not configured' }));
        return;
      }

      try {
        const order = await rzp.orders.create({
          amount,
          currency,
          receipt,
          notes: {
            uid: found.uid,
            email: found.user.email || '',
            plan: amount === 199900 ? 'pro_annual' : 'pro_monthly'
          }
        });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify({
          order_id: order.id,
          amount: order.amount,
          currency: order.currency,
          key_id: process.env.RAZORPAY_KEY_ID
        }));
      } catch (err) {
        const statusCode = Number(err && err.statusCode);
        const msg = (err && err.error && err.error.description) || (err && err.message) || 'Failed to create Razorpay order';
        const isAuthErr = statusCode === 401 || /auth/i.test(msg);
        res.writeHead(isAuthErr ? 401 : 500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: msg }));
      }
    }).catch((err) => {
      res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message || 'Invalid JSON body' }));
    });
    return;
  }

  // STEP 3: Razorpay Standard Checkout - Verify HMAC-SHA256 Payment Signature + Amount + Replay Guard
  if (pathname === '/api/verify-payment' && req.method === 'POST') {
    const rl = checkRateLimit('verify:' + getClientIp(req), 20, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ verified: false, error: `Too many attempts. Retry in ${rl.retryAfterSec}s.` }));
      return;
    }
    loadLocalEnv();
    readJsonBody(req).then(async (body) => {
      const razorpay_order_id = String(body.razorpay_order_id || '').trim();
      const razorpay_payment_id = String(body.razorpay_payment_id || '').trim();
      const razorpay_signature = String(body.razorpay_signature || '').trim();
      const secret = process.env.RAZORPAY_KEY_SECRET || '';

      if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ verified: false, error: 'Missing required payment verification fields' }));
        return;
      }
      if (!secret) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ verified: false, error: 'Razorpay secret key not configured' }));
        return;
      }

      const expectedSig = crypto
        .createHmac('sha256', secret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      const sigBuf = Buffer.from(razorpay_signature, 'utf8');
      const expBuf = Buffer.from(expectedSig, 'utf8');
      const isValid = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

      if (!isValid) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ verified: false, error: 'Signature verification failed' }));
        return;
      }

      const token = String(body.token || req.headers['x-auth-token'] || '').trim();
      const found = token ? await dbGetSessionUser(token) : null;
      if (!found || !found.user) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ verified: false, error: 'Authenticated session required to bind Pro subscription' }));
        return;
      }

      if (paymentInFlightLocks.has(razorpay_payment_id)) {
        res.writeHead(409, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ verified: false, error: 'Payment verification already in progress' }));
        return;
      }
      paymentInFlightLocks.add(razorpay_payment_id);
      try {
        // Block payment ID replay across accounts
        const existingPay = await dbGetPaymentRecord(razorpay_payment_id);
        if (existingPay) {
          res.writeHead(409, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ verified: false, error: 'This payment ID has already been redeemed' }));
          return;
        }

        // Verify order amount, currency, and strict ownership directly from Razorpay API
        const rzp = getRazorpayClient();
        if (!rzp) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ verified: false, error: 'Razorpay client not configured' }));
          return;
        }
        const orderInfo = await rzp.orders.fetch(razorpay_order_id);
        if (!orderInfo || !ALLOWED_PRO_AMOUNTS_PAISE.has(Number(orderInfo.amount)) || String(orderInfo.currency || '').toUpperCase() !== 'INR') {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ verified: false, error: 'Invalid order plan amount or currency' }));
          return;
        }
        const orderOwnerUid = orderInfo.notes && orderInfo.notes.uid ? String(orderInfo.notes.uid) : '';
        if (!orderOwnerUid || orderOwnerUid !== String(found.uid)) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ verified: false, error: 'Payment order belongs to another account' }));
          return;
        }
        const paymentInfo = await rzp.payments.fetch(razorpay_payment_id);
        if (
          !paymentInfo ||
          paymentInfo.order_id !== razorpay_order_id ||
          String(paymentInfo.currency || '').toUpperCase() !== 'INR' ||
          Number(paymentInfo.amount) < Number(orderInfo.amount) ||
          String(paymentInfo.status || '').toLowerCase() !== 'captured'
        ) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ verified: false, error: 'Payment is not captured or amount/currency does not match Pro plan' }));
          return;
        }

        const isAnnual = Number(orderInfo.amount) === 199900;
        const durationDays = isAnnual ? 365 : 30;
        const user = found.user;
        user.plan = 'pro';
        user.proTier = isAnnual ? 'annual' : 'monthly';
        user.proSince = new Date().toISOString();
        user.proExpiresAt = new Date(Date.now() + durationDays * 86400000).toISOString();
        user.lastPaymentId = razorpay_payment_id;
        user.lastOrderId = razorpay_order_id;
        await dbMarkPaymentUsed(razorpay_payment_id, {
          paymentId: razorpay_payment_id,
          orderId: razorpay_order_id,
          uid: user.id,
          email: user.email || '',
          amount: Number(orderInfo.amount),
          usedAt: new Date().toISOString()
        });
        await dbSaveUser(user);
        const updatedUser = sanitizeUserForClient(user);

        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify({
          verified: true,
          order_id: razorpay_order_id,
          payment_id: razorpay_payment_id,
          user: updatedUser
        }));
      } finally {
        paymentInFlightLocks.delete(razorpay_payment_id);
      }
    }).catch((err) => {
      res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ verified: false, error: err.message || 'Verification failed' }));
    });
    return;
  }

  if (pathname === '/api/auth/upgrade' && req.method === 'POST') {
    readJsonBody(req).then(async (body) => {
      const token = String(body.token || req.headers['x-auth-token'] || '');
      const targetPlan = body.plan === 'free' ? 'free' : 'pro';
      if (targetPlan === 'pro') {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Pro plan requires verified Razorpay payment via /api/verify-payment' }));
        return;
      }
      const found = await dbGetSessionUser(token);
      if (!found || !found.user) throw new Error('Please sign in first');
      const user = found.user;
      user.plan = 'free';
      user.proSince = null;
      await dbSaveUser(user);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, user: sanitizeUserForClient(user) }));
    }).catch((err) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (pathname === '/api/auth/sync' && req.method === 'POST') {
    const rl = checkRateLimit('sync:' + getClientIp(req), 30, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` }));
      return;
    }
    readJsonBody(req).then(async (body) => {
      const token = String(body.token || req.headers['x-auth-token'] || '').trim();
      const found = await dbGetSessionUser(token);
      if (!found || !found.user) throw new Error('Please sign in first');
      const user = found.user;
      if (Array.isArray(body.watchlist)) user.watchlist = body.watchlist.slice(0, 200);
      if (Array.isArray(body.journal)) user.journal = body.journal.slice(0, 1000);
      if (body.drawingsBySymbol && typeof body.drawingsBySymbol === 'object' && !Array.isArray(body.drawingsBySymbol)) {
        if (Buffer.byteLength(JSON.stringify(body.drawingsBySymbol)) <= 300000) {
          user.drawingsBySymbol = body.drawingsBySymbol;
        }
      }
      if (Array.isArray(body.chartTemplates)) user.chartTemplates = body.chartTemplates.slice(0, 50);
      await dbSaveUser(user);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, user: sanitizeUserForClient(user), syncedAt: new Date().toISOString() }));
    }).catch((err) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  // Feature #8 & #5: Telegram, Discord & Resend Email Alert Relay
  function postHttpsJson(targetUrl, payloadObj, extraHeaders = {}) {
    return new Promise((resolve, reject) => {
      try {
        const parsed = new URL(targetUrl);
        if (parsed.protocol !== 'https:') return reject(new Error('Webhook URL must use HTTPS'));
        const body = JSON.stringify(payloadObj);
        const reqPost = https.request({
          hostname: parsed.hostname,
          port: parsed.port || 443,
          path: parsed.pathname + parsed.search,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(body),
            'User-Agent': 'ChartPhisher-AlertRelay/1.0',
            ...extraHeaders
          },
          timeout: 10000
        }, (resp) => {
          const chunks = [];
          resp.on('data', c => chunks.push(c));
          resp.on('end', () => {
            const text = Buffer.concat(chunks).toString('utf8');
            if (resp.statusCode >= 200 && resp.statusCode < 300) {
              resolve({ status: resp.statusCode, ok: true });
            } else {
              reject(new Error(`HTTP ${resp.statusCode}: ${text.slice(0, 140)}`));
            }
          });
        });
        reqPost.on('timeout', () => reqPost.destroy(new Error('Webhook timeout')));
        reqPost.on('error', reject);
        reqPost.write(body);
        reqPost.end();
      } catch (e) {
        reject(e);
      }
    });
  }

  async function sendAlertEmailViaResend(toEmail, title, message) {
    loadLocalEnv();
    const apiKey = String(process.env.RESEND_API_KEY || '').trim();
    if (!apiKey) {
      throw new Error('Email relay requires RESEND_API_KEY in .env or Vercel Environment Variables');
    }
    const fromEmail = String(process.env.ALERT_FROM_EMAIL || 'ChartPhisher Alerts <onboarding@resend.dev>').trim();
    const safeHtml = `
      <div style="font-family:Segoe UI,Arial,sans-serif;background:#0b0e14;color:#f8fafc;padding:20px;border-radius:10px;">
        <h2 style="margin:0 0 8px;color:#38bdf8;">ChartPhisher Price Alert</h2>
        <div style="font-size:15px;font-weight:700;margin-bottom:6px;">${String(title).replace(/</g, '&lt;')}</div>
        <div style="font-size:13px;color:#cbd5e1;">${String(message).replace(/</g, '&lt;')}</div>
      </div>
    `;
    await postHttpsJson(
      'https://api.resend.com/emails',
      { from: fromEmail, to: [toEmail], subject: `[ChartPhisher] ${title}`, html: safeHtml, text: `${title}\n${message}` },
      { Authorization: `Bearer ${apiKey}` }
    );
  }

  if (pathname === '/api/calendar/events' && req.method === 'GET') {
    if (econCalendarCache.body && (Date.now() - econCalendarCache.ts) < 900000) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(econCalendarCache.body);
      return;
    }
    fetchHttpsJson('https://nfs.faireconomy.media/ff_calendar_thisweek.json')
      .then((raw) => {
        const events = (Array.isArray(raw) ? raw : [])
          .map((e) => {
            const ms = Date.parse(e.date || '');
            if (!Number.isFinite(ms)) return null;
            return {
              ts: Math.floor(ms / 1000),
              title: String(e.title || '').trim(),
              country: String(e.country || 'USD').trim().toUpperCase(),
              impact: String(e.impact || 'Medium').trim(),
              forecast: String(e.forecast || '').trim(),
              previous: String(e.previous || '').trim(),
              actual: String(e.actual || '').trim(),
              date: e.date
            };
          })
          .filter(Boolean)
          .sort((a, b) => a.ts - b.ts);
        const body = JSON.stringify({ ok: true, events });
        econCalendarCache = { ts: Date.now(), body };
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(body);
      })
      .catch(() => {
        const nowSec = Math.floor(Date.now() / 1000);
        const fallback = {
          ok: true,
          fallback: true,
          events: [
            { ts: nowSec - 86400, title: 'US Non-Farm Payrolls (NFP)', country: 'USD', impact: 'High', forecast: '195K', previous: '185K', actual: '' },
            { ts: nowSec - 14400, title: 'US CPI Core m/m', country: 'USD', impact: 'High', forecast: '0.3%', previous: '0.3%', actual: '' },
            { ts: nowSec + 14400, title: 'FOMC Statement & Rate Decision', country: 'USD', impact: 'High', forecast: '4.50%', previous: '4.75%', actual: '' },
            { ts: nowSec + 43200, title: 'RBI Monetary Policy Rate', country: 'INR', impact: 'High', forecast: '6.50%', previous: '6.50%', actual: '' }
          ]
        };
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify(fallback));
      });
    return;
  }

  if (pathname === '/api/nse/option-chain' && req.method === 'GET') {
    const rawSym = String(parsedUrl.query.symbol || 'NIFTY').trim().toUpperCase();
    const nseIndexMap = { '^NSEI': 'NIFTY', 'NIFTY': 'NIFTY', '^NSEBANK': 'BANKNIFTY', 'BANKNIFTY': 'BANKNIFTY', 'FINNIFTY': 'FINNIFTY', 'MIDCPNIFTY': 'MIDCPNIFTY' };
    const yahooMap = { NIFTY: '^NSEI', BANKNIFTY: '^NSEBANK', FINNIFTY: 'NIFTY_FIN_SERVICE.NS', MIDCPNIFTY: '^NSEMDCP50' };
    const nseSym = nseIndexMap[rawSym] || 'NIFTY';
    const cacheKey = nseSym;
    const cached = optionChainCache.get(cacheKey);
    if (cached && (Date.now() - cached.ts) < 60000) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(cached.body);
      return;
    }

    const buildSyntheticChain = async (spotGuess) => {
      let spot = spotGuess || (nseSym === 'BANKNIFTY' ? 52400 : 24600);
      const ySym = yahooMap[nseSym] || rawSym;
      try {
        const j = await fetchHttpsJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ySym)}?interval=1d&range=2d`);
        const p = parseYahooChartPayload(j, ySym);
        if (p && Number.isFinite(p.regularMarketPrice) && p.regularMarketPrice > 0) spot = p.regularMarketPrice;
      } catch { }
      const step = nseSym === 'BANKNIFTY' ? 100 : (nseSym === 'MIDCPNIFTY' ? 25 : 50);
      const atm = Math.round(spot / step) * step;
      const rows = [];
      let totalCallOI = 0, totalPutOI = 0;
      for (let i = -8; i <= 8; i++) {
        const strike = atm + i * step;
        const dist = Math.abs(i);
        const callOI = Math.round((420000 + (i >= 0 ? 310000 : 80000)) / (1 + dist * 0.28));
        const putOI = Math.round((410000 + (i <= 0 ? 340000 : 75000)) / (1 + dist * 0.28));
        const callChg = Math.round(callOI * (i >= 0 ? 0.14 : -0.05));
        const putChg = Math.round(putOI * (i <= 0 ? 0.16 : -0.04));
        const callLtp = Number(Math.max(1.5, Math.max(0, spot - strike) + (step * 1.45) / (1 + dist * 0.42)).toFixed(2));
        const putLtp = Number(Math.max(1.5, Math.max(0, strike - spot) + (step * 1.45) / (1 + dist * 0.42)).toFixed(2));
        const iv = Number((13.5 + dist * 0.45).toFixed(1));
        totalCallOI += callOI;
        totalPutOI += putOI;
        rows.push({ strike, callOI, callChg, callLtp, callIV: iv, putOI, putChg, putLtp, putIV: iv });
      }
      // Compute Max Pain strike
      let maxPain = atm, minPainVal = Infinity;
      for (const cand of rows) {
        let pain = 0;
        for (const r of rows) {
          pain += Math.max(0, cand.strike - r.strike) * r.callOI + Math.max(0, r.strike - cand.strike) * r.putOI;
        }
        if (pain < minPainVal) { minPainVal = pain; maxPain = cand.strike; }
      }
      const pcr = Number((totalPutOI / Math.max(1, totalCallOI)).toFixed(2));
      return { ok: true, symbol: nseSym, spot: Number(spot.toFixed(2)), atm, expiry: 'Weekly', pcr, maxPain, totalCallOI, totalPutOI, live: false, rows };
    };

    (async () => {
      try {
        // Warm NSE cookies then fetch live option chain
        const warmRes = await fetch('https://www.nseindia.com', {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36', Accept: 'text/html' },
          signal: AbortSignal.timeout(3500)
        });
        const rawCookies = typeof warmRes.headers.getSetCookie === 'function'
          ? warmRes.headers.getSetCookie()
          : String(warmRes.headers.get('set-cookie') || '').split(/,(?=\s*[A-Za-z0-9_-]+=)/);
        const cookiePairs = rawCookies.map(c => String(c).split(';')[0].trim()).filter(Boolean).join('; ');
        const ocRes = await fetch(`https://www.nseindia.com/api/option-chain-indices?symbol=${encodeURIComponent(nseSym)}`, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
            Accept: 'application/json',
            Referer: 'https://www.nseindia.com/option-chain',
            Cookie: cookiePairs
          },
          signal: AbortSignal.timeout(3500)
        });
        if (!ocRes.ok) throw new Error('NSE HTTP ' + ocRes.status);
        const ocJson = await ocRes.json();
        const recs = ocJson && ocJson.records;
        if (!recs || !Array.isArray(recs.data) || recs.data.length === 0) throw new Error('Empty NSE chain');
        const spot = Number(recs.underlyingValue) || 24500;
        const expiry = (recs.expiryDates && recs.expiryDates[0]) || 'Current';
        const filtered = recs.data.filter(d => d.expiryDate === expiry && (d.CE || d.PE));
        filtered.sort((a, b) => a.strikePrice - b.strikePrice);
        let atmIdx = 0, bestDiff = Infinity;
        filtered.forEach((d, idx) => { const df = Math.abs(d.strikePrice - spot); if (df < bestDiff) { bestDiff = df; atmIdx = idx; } });
        const slice = filtered.slice(Math.max(0, atmIdx - 8), Math.min(filtered.length, atmIdx + 9));
        let totalCallOI = 0, totalPutOI = 0;
        const rows = slice.map(d => {
          const ce = d.CE || {}, pe = d.PE || {};
          const callOI = Number(ce.openInterest) || 0;
          const putOI = Number(pe.openInterest) || 0;
          totalCallOI += callOI; totalPutOI += putOI;
          return {
            strike: d.strikePrice,
            callOI, callChg: Number(ce.changeinOpenInterest) || 0, callLtp: Number(ce.lastPrice) || 0, callIV: Number(ce.impliedVolatility) || 0,
            putOI, putChg: Number(pe.changeinOpenInterest) || 0, putLtp: Number(pe.lastPrice) || 0, putIV: Number(pe.impliedVolatility) || 0
          };
        });
        let maxPain = spot, minPainVal = Infinity;
        for (const cand of rows) {
          let pain = 0;
          for (const r of rows) pain += Math.max(0, cand.strike - r.strike) * r.callOI + Math.max(0, r.strike - cand.strike) * r.putOI;
          if (pain < minPainVal) { minPainVal = pain; maxPain = cand.strike; }
        }
        const out = { ok: true, symbol: nseSym, spot, atm: slice[Math.floor(slice.length / 2)]?.strikePrice || spot, expiry, pcr: Number((totalPutOI / Math.max(1, totalCallOI)).toFixed(2)), maxPain, totalCallOI, totalPutOI, live: true, rows };
        const body = JSON.stringify(out);
        optionChainCache.set(cacheKey, { ts: Date.now(), body });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(body);
      } catch {
        const fb = await buildSyntheticChain();
        const body = JSON.stringify(fb);
        optionChainCache.set(cacheKey, { ts: Date.now(), body });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(body);
      }
    })();
    return;
  }

  let cachedTelegramBotInfo = null;
  async function getManagedTelegramBotInfo() {
    loadLocalEnv();
    const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
    if (!token) return null;
    if (process.env.TELEGRAM_BOT_USERNAME) {
      return { token, username: String(process.env.TELEGRAM_BOT_USERNAME).replace(/^@/, '').trim() };
    }
    if (cachedTelegramBotInfo && cachedTelegramBotInfo.token === token) return cachedTelegramBotInfo;
    try {
      const me = await fetchHttpsJson(`https://api.telegram.org/bot${token.replace(/[^0-9A-Za-z:_-]/g, '')}/getMe`);
      if (me && me.ok && me.result && me.result.username) {
        cachedTelegramBotInfo = { token, username: String(me.result.username).trim() };
        return cachedTelegramBotInfo;
      }
    } catch { }
    return { token, username: '' };
  }

  if (pathname === '/api/alerts/capabilities' && req.method === 'GET') {
    Promise.all([getManagedTelegramBotInfo(), resolveAlertOwner(req)]).then(([tgInfo, owner]) => {
      loadLocalEnv();
      const hasTgBot = Boolean(tgInfo && tgInfo.token);
      const userCh = getUserAlertChannel(owner.ownerUid);
      const hasUserTg = Boolean(userCh.telegramChatId);
      const hasUserDc = Boolean(userCh.discordWebhookUrl || userCh.discordUserId);
      const hasDcOAuth = Boolean(
        String(process.env.DISCORD_CLIENT_ID || '').trim() &&
        String(process.env.DISCORD_CLIENT_SECRET || '').trim() &&
        String(process.env.DISCORD_BOT_TOKEN || '').trim()
      );
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({
        ok: true,
        ownerUid: owner.ownerUid,
        isAuthenticated: owner.isAuthenticated,
        emailConfigured: Boolean(String(process.env.RESEND_API_KEY || '').trim()),
        emailReady: Boolean(owner.isAuthenticated && owner.email),
        telegramBotConfigured: hasTgBot,
        telegramPaired: hasUserTg,
        telegramLabel: hasUserTg ? String(userCh.telegramLabel || 'Telegram') : '',
        telegramConfigured: Boolean(hasTgBot && hasUserTg),
        telegramBotUsername: (tgInfo && tgInfo.username) || '',
        discordPaired: hasUserDc,
        discordLabel: hasUserDc ? String(userCh.discordLabel || 'Discord') : '',
        discordOAuthConfigured: hasDcOAuth,
        discordConfigured: hasUserDc
      }));
    }).catch((err) => {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, ownerUid: '', isAuthenticated: false, emailConfigured: false, emailReady: false, telegramBotConfigured: false, telegramPaired: false, telegramLabel: '', telegramConfigured: false, telegramBotUsername: '', discordPaired: false, discordLabel: '', discordOAuthConfigured: false, discordConfigured: false, note: err.message }));
    });
    return;
  }

  if (pathname === '/api/alerts/telegram/pair' && req.method === 'GET') {
    getManagedTelegramBotInfo().then((tgInfo) => {
      if (!tgInfo || !tgInfo.token) {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify({ ok: false, configured: false, error: 'Add TELEGRAM_BOT_TOKEN in .env for global 1-click bot connect, or use Smart Paste / Custom Bot Token.' }));
        return;
      }
      const code = 'cp_' + crypto.randomBytes(4).toString('hex');
      const deepLink = tgInfo.username ? `https://t.me/${encodeURIComponent(tgInfo.username)}?start=${code}` : '';
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, configured: true, code, botUsername: tgInfo.username, deepLink }));
    }).catch((err) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (pathname === '/api/alerts/telegram/poll' && req.method === 'GET') {
    const code = String((parsedUrl.query && parsedUrl.query.code) || '').trim();
    if (!code) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Missing pairing code' }));
      return;
    }
    Promise.all([getManagedTelegramBotInfo(), resolveAlertOwner(req)]).then(async ([tgInfo, owner]) => {
      if (!tgInfo || !tgInfo.token) throw new Error('TELEGRAM_BOT_TOKEN not configured on server');
      const cleanToken = tgInfo.token.replace(/[^0-9A-Za-z:_-]/g, '');
      const upd = await fetchHttpsJson(`https://api.telegram.org/bot${cleanToken}/getUpdates?limit=30`);
      const list = Array.isArray(upd && upd.result) ? upd.result : [];
      let matched = null;
      for (let i = list.length - 1; i >= 0; i--) {
        const msg = list[i]?.message || list[i]?.edited_message;
        const txt = String(msg?.text || '').trim();
        if (txt.includes(code) && msg?.chat?.id) {
          matched = msg;
          break;
        }
      }
      if (!matched) {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify({ ok: true, connected: false }));
        return;
      }
      const chatId = String(matched.chat.id);
      const label = matched.chat.username ? ('@' + matched.chat.username) : (matched.chat.first_name || 'Telegram');
      if (owner.ownerUid) {
        setUserAlertChannel(owner.ownerUid, { telegramChatId: chatId, telegramLabel: label });
      }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, connected: true, label }));
    }).catch((err) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (pathname === '/api/alerts/telegram/disconnect' && req.method === 'POST') {
    readJsonBody(req).then(async (body) => {
      const owner = await resolveAlertOwner(req, body);
      if (owner.ownerUid) {
        setUserAlertChannel(owner.ownerUid, { telegramChatId: '', telegramLabel: '' });
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    }).catch((err) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (pathname === '/api/alerts/discord/pair' && req.method === 'GET') {
    loadLocalEnv();
    resolveAlertOwner(req).then((owner) => {
      const clientId = String(process.env.DISCORD_CLIENT_ID || '').trim();
      const clientSecret = String(process.env.DISCORD_CLIENT_SECRET || '').trim();
      const botToken = String(process.env.DISCORD_BOT_TOKEN || '').trim();
      if (clientId && clientSecret && botToken) {
        const effectiveOwner = owner.ownerUid || (isLoopbackRequest(req) ? 'loopback:default' : '');
        if (!effectiveOwner) throw new Error('Sign in or enable cookies/storage to pair Discord');
        const proto = req.headers['x-forwarded-proto'] ? String(req.headers['x-forwarded-proto']).split(',')[0].trim() : 'http';
        const host = String(req.headers.host || 'localhost:3000').trim();
        const redirectUri = `${proto}://${host}/api/alerts/discord/callback`;
        const state = crypto.randomBytes(16).toString('hex');
        global.__pendingDiscordOAuth = global.__pendingDiscordOAuth || new Map();
        if (global.__pendingDiscordOAuth.size > 300) {
          const oldest = global.__pendingDiscordOAuth.keys().next().value;
          if (oldest) global.__pendingDiscordOAuth.delete(oldest);
        }
        global.__pendingDiscordOAuth.set(state, { ownerUid: effectiveOwner, redirectUri, ts: Date.now() });
        const authUrl = `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(clientId)}&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}&scope=identify&state=${encodeURIComponent(state)}`;
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify({ ok: true, mode: 'oauth', authUrl }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, mode: 'webhook' }));
    }).catch((err) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (pathname === '/api/alerts/discord/callback' && req.method === 'GET') {
    loadLocalEnv();
    const code = String((parsedUrl.query && parsedUrl.query.code) || '').trim();
    const state = String((parsedUrl.query && parsedUrl.query.state) || '').trim();
    const pendingMap = global.__pendingDiscordOAuth;
    const entry = (pendingMap && state) ? pendingMap.get(state) : null;
    if (pendingMap && state) pendingMap.delete(state);
    (async () => {
      if (!code || !entry || (Date.now() - entry.ts) > 10 * 60 * 1000) {
        throw new Error('Discord pairing session expired — try again');
      }
      const clientId = String(process.env.DISCORD_CLIENT_ID || '').trim();
      const clientSecret = String(process.env.DISCORD_CLIENT_SECRET || '').trim();
      const formBody = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: entry.redirectUri
      }).toString();
      const tokResp = await new Promise((resolve, reject) => {
        const rq = https.request('https://discord.com/api/v10/oauth2/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(formBody) },
          timeout: 6000
        }, (rs) => {
          let raw = '';
          rs.on('data', c => raw += c);
          rs.on('end', () => {
            try {
              const j = JSON.parse(raw || '{}');
              if (rs.statusCode >= 200 && rs.statusCode < 300 && j.access_token) resolve(j);
              else reject(new Error(j.error_description || j.message || 'Discord token error'));
            } catch { reject(new Error('Invalid Discord token response')); }
          });
        });
        rq.on('timeout', () => rq.destroy(new Error('Discord OAuth timeout')));
        rq.on('error', reject);
        rq.write(formBody);
        rq.end();
      });
      const meResp = await new Promise((resolve, reject) => {
        const rq = https.request('https://discord.com/api/v10/users/@me', {
          method: 'GET',
          headers: { Authorization: `Bearer ${tokResp.access_token}` },
          timeout: 6000
        }, (rs) => {
          let raw = '';
          rs.on('data', c => raw += c);
          rs.on('end', () => {
            try {
              const j = JSON.parse(raw || '{}');
              if (rs.statusCode >= 200 && rs.statusCode < 300 && j.id) resolve(j);
              else reject(new Error('Failed to fetch Discord user profile'));
            } catch { reject(new Error('Invalid Discord user response')); }
          });
        });
        rq.on('timeout', () => rq.destroy(new Error('Discord profile timeout')));
        rq.on('error', reject);
        rq.end();
      });
      const label = '@' + String(meResp.username || meResp.global_name || meResp.id);
      setUserAlertChannel(entry.ownerUid, { discordUserId: String(meResp.id), discordLabel: label, discordWebhookUrl: '' });
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><html><body style="background:#060709;color:#f8fafc;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;"><div style="text-align:center;"><h3>✓ Discord Paired (${label.replace(/[<>&"]/g, '')})</h3><p style="color:#94a3b8;font-size:13px;">You can close this window.</p></div><script>try{if(window.opener){window.opener.postMessage({type:'cp_discord_paired',label:${JSON.stringify(label)}},window.location.origin);}setTimeout(()=>window.close(),400);}catch(e){}</script></body></html>`);
    })().catch((err) => {
      res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><html><body style="background:#060709;color:#f87171;font-family:sans-serif;padding:24px;"><h3>Discord Pairing Failed</h3><p>${String(err.message || '').replace(/[<>&"]/g, '')}</p></body></html>`);
    });
    return;
  }

  if (pathname === '/api/alerts/discord/pair-webhook' && req.method === 'POST') {
    readJsonBody(req).then(async (body) => {
      const owner = await resolveAlertOwner(req, body);
      const effectiveOwner = owner.ownerUid || (isLoopbackRequest(req) ? 'loopback:default' : '');
      if (!effectiveOwner) throw new Error('Sign in or enable browser storage first');
      const webhookUrl = String((body && body.webhookUrl) || '').trim();
      const valid = /^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\/\d{15,24}\/[A-Za-z0-9_-]{20,}$/i.test(webhookUrl);
      if (!valid) {
        throw new Error('Paste a valid Discord Webhook URL (https://discord.com/api/webhooks/...)');
      }
      const label = 'Channel Paired';
      setUserAlertChannel(effectiveOwner, { discordWebhookUrl: webhookUrl, discordLabel: label, discordUserId: '' });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, connected: true, label }));
    }).catch((err) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (pathname === '/api/alerts/discord/disconnect' && req.method === 'POST') {
    readJsonBody(req).then(async (body) => {
      const owner = await resolveAlertOwner(req, body);
      const effectiveOwner = owner.ownerUid || (isLoopbackRequest(req) ? 'loopback:default' : '');
      if (effectiveOwner) {
        setUserAlertChannel(effectiveOwner, { discordWebhookUrl: '', discordUserId: '', discordLabel: '' });
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    }).catch((err) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  // API: Shared Market Stream (SSE Fan-Out) & Hub Stats
  if (pathname === '/api/stream' && req.method === 'GET') {
    marketHub.handleSSEConnection(req, res, parsedUrl);
    return;
  }

  if (pathname === '/api/hub/stats' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify({ ok: true, hub: marketHub.getStats(), serverAlerts: alertsWorker.listRules().length }));
    return;
  }

  if (pathname === '/api/orderflow/footprint' && req.method === 'GET') {
    const q = parsedUrl.query || {};
    const sym = String(q.symbol || 'BTCUSDT').trim().toUpperCase();
    const tf = Math.max(1, Number(q.tf) || 15);
    const limit = Math.max(1, Math.min(200, Number(q.limit) || 60));
    if (sym) marketHub.addSymbols([sym]);
    const bars = marketHub.getFootprintBars(sym, tf, limit);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify({ ok: true, symbol: sym, tf, bars }));
    return;
  }

  // API: 24/7 Server-Side Alert Rules CRUD & Cron Tick (strictly isolated per ownerUid)
  if (pathname === '/api/alerts/rules') {
    if (req.method === 'GET') {
      resolveAlertOwner(req).then((owner) => {
        const rules = owner.ownerUid ? alertsWorker.listRules(owner.ownerUid) : [];
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify({ ok: true, ownerUid: owner.ownerUid, rules }));
      }).catch((err) => {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
      return;
    }
    if (req.method === 'POST') {
      const rl = checkRateLimit('altrules:' + getClientIp(req), 30, 60000);
      if (!rl.allowed) {
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` }));
        return;
      }
      readJsonBody(req).then(async (body) => {
        loadLocalEnv();
        const owner = await resolveAlertOwner(req, body);
        if (!owner.ownerUid && !isLoopbackRequest(req)) {
          throw new Error('Sign in or send x-client-id to create 24/7 server alert rules');
        }
        const effectiveOwner = owner.ownerUid || 'loopback:default';
        const userCh = getUserAlertChannel(effectiveOwner);
        const inCh = (body && body.channels && typeof body.channels === 'object') ? { ...body.channels } : {};
        if (inCh.useManagedEmail) {
          inCh.emailTo = (owner.isAuthenticated && owner.email) ? owner.email : '';
        }
        if (inCh.useManagedTelegram) {
          inCh.telegramChatId = userCh.telegramChatId || '';
        }
        if (inCh.useManagedDiscord) {
          inCh.discordWebhookUrl = userCh.discordWebhookUrl || '';
          inCh.discordUserId = userCh.discordUserId || '';
        }
        const rule = alertsWorker.upsertRule({ ...body, channels: inCh }, effectiveOwner);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, rule: { ...rule, channels: undefined } }));
      }).catch((err) => {
        res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
      return;
    }
    if (req.method === 'DELETE') {
      const rl = checkRateLimit('altrules:' + getClientIp(req), 30, 60000);
      if (!rl.allowed) {
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` }));
        return;
      }
      resolveAlertOwner(req).then((owner) => {
        const effectiveOwner = owner.ownerUid || (isLoopbackRequest(req) ? 'loopback:default' : '');
        const deleted = effectiveOwner ? alertsWorker.deleteRule(parsedUrl.query.id || '', effectiveOwner) : false;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, deleted }));
      }).catch((err) => {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
      return;
    }
  }

  if (pathname === '/api/alerts/tick' && (req.method === 'POST' || req.method === 'GET')) {
    const rl = checkRateLimit('alttick:' + getClientIp(req), 10, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` }));
      return;
    }
    alertsWorker.evaluateAll()
      .then((summary) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, ...summary }));
      })
      .catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  // API: Live Broker Execution Endpoints (Delta, Binance, Zerodha, DhanHQ)
  if (pathname === '/api/broker/connect' && req.method === 'POST') {
    const rl = checkRateLimit('brkconn:' + getClientIp(req), 15, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` }));
      return;
    }
    readJsonBody(req).then((body) => brokers.connectBroker(body))
      .then((out) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, ...out }));
      })
      .catch((err) => {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  if (pathname === '/api/broker/state' && req.method === 'GET') {
    brokers.getSessionState(parsedUrl.query.sessionId)
      .then((out) => {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify({ ok: true, ...out }));
      })
      .catch((err) => {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  if (pathname === '/api/broker/order' && req.method === 'POST') {
    const rl = checkRateLimit('brkord:' + getClientIp(req), 40, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` }));
      return;
    }
    readJsonBody(req).then((body) => brokers.placeBrokerOrder(body.sessionId, body))
      .then((out) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(out));
      })
      .catch((err) => {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  if (pathname === '/api/broker/cancel' && req.method === 'POST') {
    readJsonBody(req).then((body) => brokers.cancelBrokerOrder(body.sessionId, body.orderId, body.symbol))
      .then((out) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(out));
      })
      .catch((err) => {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  if (pathname === '/api/broker/modify' && req.method === 'POST') {
    const rl = checkRateLimit('brkmod:' + getClientIp(req), 40, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` }));
      return;
    }
    readJsonBody(req).then((body) => brokers.modifyBrokerOrder(body.sessionId, body))
      .then((out) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(out));
      })
      .catch((err) => {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  // API: Pluggable Data Providers, Multi-Provider History, Precomputed Screener, Heatmap & Fundamentals
  if (pathname === '/api/data/providers' && req.method === 'GET') {
    loadLocalEnv();
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify({ ok: true, providers: dataProviders.getProviderStatus() }));
    return;
  }

  if (pathname === '/api/data/history' && req.method === 'GET') {
    loadLocalEnv();
    const symbol = String(parsedUrl.query.symbol || 'BTCUSDT').trim();
    const interval = String(parsedUrl.query.interval || '15m').trim();
    const range = String(parsedUrl.query.range || '1mo').trim();
    const provider = String(parsedUrl.query.provider || 'auto').trim();
    const limit = Math.min(1000, Math.max(10, parseInt(parsedUrl.query.limit || '200', 10) || 200));
    marketHub.cachedFetch(`history:${provider}:${symbol}:${interval}:${range}:${limit}`, 10000, () =>
      dataProviders.fetchHistory({ symbol, interval, range, limit, provider })
    ).then((out) => {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, ...out }));
    }).catch((err) => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (pathname === '/api/screener/scan' && (req.method === 'GET' || req.method === 'POST')) {
    const runScan = (opts) => screenerEngine.scan(opts)
      .then((out) => {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify(out));
      })
      .catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    if (req.method === 'POST') {
      readJsonBody(req).then((body) => runScan(body || {})).catch((err) => {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    } else {
      runScan({
        filter: parsedUrl.query.filter || 'all',
        search: parsedUrl.query.search || '',
        formula: parsedUrl.query.formula || 'none',
        sortBy: parsedUrl.query.sortBy || 'mcap',
        sortDir: parsedUrl.query.sortDir || 'desc',
        page: parsedUrl.query.page || 1,
        limit: parsedUrl.query.limit || 150,
        force: parsedUrl.query.force === '1'
      });
    }
    return;
  }

  if (pathname === '/api/screener/status' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify(screenerEngine.getStatus()));
    return;
  }

  if (pathname === '/api/financials/calendar' && req.method === 'GET') {
    const rawSyms = String(parsedUrl.query.symbols || '').trim();
    const syms = rawSyms ? rawSyms.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : undefined;
    screenerEngine.getFinancialCalendar(syms)
      .then((out) => {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify(out));
      })
      .catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  if (pathname === '/api/screener/heatmap' && req.method === 'GET') {
    screenerEngine.getHeatmap(parsedUrl.query.group || 'all')
      .then((out) => {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify(out));
      })
      .catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  if (pathname === '/api/fundamentals' && req.method === 'GET') {
    screenerEngine.getFundamentals(parsedUrl.query.symbol || 'NVDA')
      .then((out) => {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify(out));
      })
      .catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  // API: Local Candora Formula Library Vault (publish, list, import modular scripts locally)
  if (pathname === '/api/scripts/library' && (req.method === 'GET' || req.method === 'POST')) {
    const libFile = path.join(os.tmpdir(), 'chartphisher_script_library.json');
    const loadLib = () => {
      try {
        if (fs.existsSync(libFile)) {
          const parsed = JSON.parse(fs.readFileSync(libFile, 'utf8'));
          if (Array.isArray(parsed)) return parsed;
        }
      } catch { }
      return [];
    };
    const saveLib = (arr) => {
      try { fs.writeFileSync(libFile, JSON.stringify(arr.slice(0, 200), null, 2), 'utf8'); } catch { }
    };
    if (req.method === 'GET') {
      const nameQ = String(parsedUrl.query.name || '').trim().toLowerCase();
      const all = loadLib();
      const filtered = nameQ ? all.filter(s => String(s.name || '').toLowerCase() === nameQ) : all;
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, scripts: filtered }));
      return;
    }
    readJsonBody(req).then((body) => {
      const name = String(body.name || '').trim().slice(0, 80);
      const code = String(body.code || '').slice(0, 30000);
      const version = String(body.version || '1.0.0').trim().slice(0, 20);
      if (!name || !code.trim()) throw new Error('Library name and code are required');
      const all = loadLib().filter(s => s.name !== name);
      const entry = { name, version, code, updatedAt: new Date().toISOString() };
      all.unshift(entry);
      saveLib(all);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, entry }));
    }).catch((err) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (pathname === '/api/broker/disconnect' && req.method === 'POST') {
    readJsonBody(req).then((body) => {
      const removed = brokers.disconnectBroker(body.sessionId);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, removed }));
    }).catch((err) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (pathname === '/api/broker/oauth/start' && req.method === 'POST') {
    readJsonBody(req).then((body) => {
      const proto = req.headers['x-forwarded-proto'] || 'http';
      const host = req.headers.host || '127.0.0.1:3000';
      const redirectUri = body.redirectUri || `${proto}://${host}/api/broker/oauth/callback`;
      const out = brokers.createBrokerOAuthStart({
        broker: body.broker,
        apiKey: body.apiKey,
        apiSecret: body.apiSecret,
        redirectUri
      });
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(out));
    }).catch((err) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (pathname === '/api/broker/oauth/callback' && req.method === 'GET') {
    const q = parsedUrl.query || {};
    brokers.completeBrokerOAuthCallback({
      state: q.state || '',
      request_token: q.request_token || '',
      code: q.code || ''
    }).then((out) => {
      const safeJson = JSON.stringify({ type: 'cp_broker_oauth', ok: true, ...out }).replace(/</g, '\\u003c');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(`<!doctype html><html><body style="background:#000;color:#e2e8f0;font-family:sans-serif;padding:24px;text-align:center;"><h3>Broker Connected</h3><p>Returning to ChartPhisher...</p><script>if(window.opener){window.opener.postMessage(${safeJson}, window.location.origin);}setTimeout(()=>window.close(), 350);</script></body></html>`);
    }).catch((err) => {
      const safeErr = JSON.stringify({ type: 'cp_broker_oauth', ok: false, error: err.message }).replace(/</g, '\\u003c');
      res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(`<!doctype html><html><body style="background:#000;color:#fca5a5;font-family:sans-serif;padding:24px;text-align:center;"><h3>Broker Auth Failed</h3><p>${String(err.message || '').replace(/[<>&]/g, '')}</p><script>if(window.opener){window.opener.postMessage(${safeErr}, window.location.origin);}</script></body></html>`);
    });
    return;
  }

  if (pathname === '/api/broker/tick' && req.method === 'POST') {
    readJsonBody(req).then((body) => brokers.processBrokerAutomationTick(body.symbol, body.price))
      .then((out) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, ...out }));
      }).catch((err) => {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  if (pathname === '/api/alerts/webhook' && req.method === 'POST') {
    const rl = checkRateLimit('alerts:' + getClientIp(req), 12, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` }));
      return;
    }
    readJsonBody(req).then(async (body) => {
      const owner = await resolveAlertOwner(req, body);
      const usesManagedRelay = Boolean((body && (body.useManagedDiscord || body.useManagedTelegram || body.useManagedEmail || body.emailTo)));
      if (usesManagedRelay && !isLoopbackRequest(req) && !owner.isAuthenticated) {
        throw new Error('Sign in required to send managed server relay alerts');
      }
      const results = await dispatchAlertChannels(body, owner, isLoopbackRequest(req));
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify(results));
    }).catch((err) => {
      res.writeHead(err.statusCode || 400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  // First Priority Support Ticket Queue API (persisted to temp vault + memory + optional Resend notification)
  if (pathname === '/api/support/tickets' && (req.method === 'GET' || req.method === 'POST')) {
    const supportFile = path.join(os.tmpdir(), 'chartphisher_support_tickets.json');
    const loadTickets = () => {
      try {
        if (fs.existsSync(supportFile)) {
          const parsed = JSON.parse(fs.readFileSync(supportFile, 'utf8'));
          if (Array.isArray(parsed)) return parsed;
        }
      } catch { }
      return [];
    };
    const saveTickets = (arr) => {
      try { fs.writeFileSync(supportFile, JSON.stringify(arr.slice(0, 200), null, 2), 'utf8'); } catch { }
    };

    const token = String(req.headers['x-auth-token'] || parsedUrl.query.token || '').trim();
    const resolveSess = token ? dbGetSessionUser(token).catch(() => null) : Promise.resolve(null);
    const directPeerId = String((req.socket && req.socket.remoteAddress) || 'guest');

    if (req.method === 'GET') {
      resolveSess.then((sess) => {
        const ownerEmail = (sess && sess.user && sess.user.email) ? String(sess.user.email).toLowerCase() : '';
        const clientId = ownerEmail || directPeerId;
        const all = loadTickets().filter(t => t && t.ownerId && t.ownerId === clientId);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify({ ok: true, tickets: all.slice(0, 50) }));
      }).catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
      return;
    }

    const rl = checkRateLimit('support:' + getClientIp(req), 10, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` }));
      return;
    }

    Promise.all([readJsonBody(req), resolveSess]).then(async ([body, sess]) => {
      const ownerEmail = (sess && sess.user && sess.user.email) ? String(sess.user.email).toLowerCase() : '';
      const clientId = ownerEmail || directPeerId;
      const subject = String(body.subject || '').trim().slice(0, 140);
      const message = String(body.message || '').trim().slice(0, 2000);
      const contactEmail = String(body.email || ownerEmail || '').trim().slice(0, 120);
      if (!subject || !message) {
        throw new Error('Subject and description are required');
      }
      const ticket = {
        id: 'CP-PRI-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
        subject,
        message,
        contactEmail: contactEmail || null,
        ownerId: clientId,
        priority: 'FIRST_PRIORITY',
        sla: '15m Priority Response',
        status: 'Priority Queue Open',
        createdAt: new Date().toISOString()
      };
      const all = loadTickets();
      all.unshift(ticket);
      saveTickets(all);
      const supportNotifyTo = String(process.env.SUPPORT_EMAIL || '').trim();
      if (supportNotifyTo && process.env.RESEND_API_KEY) {
        sendAlertEmailViaResend(
          supportNotifyTo,
          `[FIRST PRIORITY ${ticket.id}] ${subject}`,
          `From: ${contactEmail || clientId}\n\n${message}`
        ).catch(() => { });
      }
      res.writeHead(201, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, ticket }));
    }).catch((err) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  // Server-Vault Invite-Only Pine Script API (supports author access-list / passphrase + true server-side source-hidden execution)
  if ((pathname === '/api/pine/invite' || pathname === '/api/pine/unlock' || pathname === '/api/pine/execute') && req.method === 'POST') {
    const inviteFile = path.join(os.tmpdir(), 'chartphisher_pine_invites.json');
    const loadInvites = () => {
      try {
        if (fs.existsSync(inviteFile)) {
          const parsed = JSON.parse(fs.readFileSync(inviteFile, 'utf8'));
          if (parsed && typeof parsed === 'object') return parsed;
        }
      } catch { }
      return {};
    };
    const saveInvites = (obj) => {
      try { fs.writeFileSync(inviteFile, JSON.stringify(obj), 'utf8'); } catch { }
    };

    const verifyInviteAccess = async (body) => {
      const rawKey = String(body.key || '').trim();
      if (!rawKey.startsWith('CP-SRV:')) throw new Error('Expected CP-SRV:... invite key');
      const parts = rawKey.slice(7).split('-');
      const inviteId = (parts[0] || '').toUpperCase();
      const sig = (parts[1] || '').toUpperCase();
      const db = loadInvites();
      const rec = db[inviteId];
      const sigBuf = Buffer.from(sig, 'utf8');
      const recBuf = Buffer.from((rec && rec.sig) || '', 'utf8');
      if (!rec || sigBuf.length !== recBuf.length || !crypto.timingSafeEqual(sigBuf, recBuf)) {
        throw new Error('Invite-only key not found or invalid signature');
      }
      if (Array.isArray(rec.allowedUsers) && rec.allowedUsers.length > 0) {
        const token = String(req.headers['x-auth-token'] || body.token || '').trim();
        const sess = token ? await dbGetSessionUser(token).catch(() => null) : null;
        const sessEmail = (sess && sess.user && sess.user.email) ? String(sess.user.email).toLowerCase() : '';
        if (!sessEmail || !rec.allowedUsers.includes(sessEmail)) {
          throw new Error('Access denied: sign in with an invited account email to unlock this script');
        }
      }
      return { rec, rawKey };
    };

    const rl = checkRateLimit('pineinv:' + getClientIp(req), 25, 60000);
    if (!rl.allowed) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` }));
      return;
    }

    if (pathname === '/api/pine/invite') {
      readJsonBody(req).then((body) => {
        const name = String(body.name || 'Invite-Only Script').trim().slice(0, 80);
        const code = String(body.code || '').slice(0, 20000);
        const allowedUsers = String(body.allowedUsers || '')
          .split(',')
          .map(s => s.trim().toLowerCase())
          .filter(Boolean);
        const sourceHidden = body.sourceHidden !== false;
        if (!code.trim()) throw new Error('Script code cannot be empty');
        const inviteId = crypto.randomBytes(6).toString('hex').toUpperCase();
        const sig = crypto.createHmac('sha256', process.env.SESSION_SECRET || EPHEMERAL_INVITE_SECRET)
          .update(inviteId)
          .digest('hex')
          .slice(0, 8)
          .toUpperCase();
        const key = `CP-SRV:${inviteId}-${sig}`;
        const db = loadInvites();
        db[inviteId] = {
          inviteId,
          sig,
          name,
          code,
          allowedUsers,
          sourceHidden,
          createdAt: Date.now()
        };
        saveInvites(db);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify({ ok: true, key, name, sourceHidden }));
      }).catch((err) => {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
      return;
    }

    if (pathname === '/api/pine/unlock') {
      readJsonBody(req).then(async (body) => {
        const { rec, rawKey } = await verifyInviteAccess(body);
        const isHidden = Boolean(rec.sourceHidden);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify({
          ok: true,
          name: rec.name,
          code: isHidden ? '' : rec.code,
          serverKey: isHidden ? rawKey : '',
          sourceHidden: isHidden,
          serverExecuted: isHidden
        }));
      }).catch((err) => {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
      return;
    }

    if (pathname === '/api/pine/execute') {
      readJsonBody(req).then(async (body) => {
        const { rec } = await verifyInviteAccess(body);
        const rawCandles = Array.isArray(body.candles) ? body.candles.slice(-2000) : [];
        if (rawCandles.length === 0) throw new Error('Candles array required to execute protected script');
        const cleanCandles = rawCandles
          .filter(c => Array.isArray(c) && Number.isFinite(Number(c[0])) && Number.isFinite(Number(c[4])))
          .map(c => [Number(c[0]), Number(c[1]), Number(c[2]), Number(c[3]), Number(c[4]), Number(c[5]) || 0]);
        if (cleanCandles.length === 0) throw new Error('No valid candle bars supplied');
        const { pathToFileURL } = require('url');
        const engineUrl = pathToFileURL(path.join(__dirname, 'modules', 'pineEngine.js')).href;
        const { executePineV2 } = await import(engineUrl);
        const result = executePineV2(rec.code, cleanCandles, {
          symbolInfo: (body.symbolInfo && typeof body.symbolInfo === 'object') ? body.symbolInfo : {}
        });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, name: rec.name, result }));
      }).catch((err) => {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
      return;
    }
  }

  // Serve strictly allowlisted public static files & SPA compliance routes (blocks .env, server.js, path traversal)
  const legalSpaRoutes = new Set([
    '/', '/about', '/about-us', '/contact', '/contact-us', '/terms', '/terms-and-conditions',
    '/privacy', '/privacy-policy', '/refund', '/refund-policy',
    '/cancellation-refund', '/pricing'
  ]);
  const PUBLIC_STATIC_ALLOWLIST = {
    'index.html': 'index.html',
    'manifest.webmanifest': 'manifest.webmanifest',
    'sw.js': 'sw.js',
    'icon-192.png': 'icon-192.png',
    'icon-512.png': 'icon-512.png',
    'icon-maskable-192.png': 'icon-maskable-192.png',
    'icon-maskable-512.png': 'icon-maskable-512.png',
    'upi-qr.png': 'upi-qr.png',
    'chartphisher_logo_icon.png': 'chartphisher_logo_icon.png',
    'favicon.ico': 'chartphisher_logo_icon.png',
    'styles/app.css': 'styles/app.css',
    'modules/pineengine.js': 'modules/pineEngine.js',
    'modules/pineparser.js': 'modules/pineParser.js',
    'modules/pinestdlib.js': 'modules/pineStdlib.js',
    'modules/indicatormath.js': 'modules/indicatorMath.js',
    'modules/indicatorcache.js': 'modules/indicatorCache.js',
    'modules/chartengine.js': 'modules/chartEngine.js',
    'modules/chartlayers.js': 'modules/chartLayers.js',
    'modules/marketcatalog.js': 'modules/marketCatalog.js',
    'modules/screenerheatmap.js': 'modules/screenerHeatmap.js',
    'modules/backtestui.js': 'modules/backtestUi.js',
    'modules/paperbrokerpanel.js': 'modules/paperBrokerPanel.js',
    'modules/proindicators.js': 'modules/proIndicators.js',
    'modules/showcasemarketsui.js': 'modules/showcaseMarketsUi.js',
    'modules/authaccountui.js': 'modules/authAccountUi.js',
    'modules/alertstemplatesui.js': 'modules/alertsTemplatesUi.js',
    'modules/replaycontroller.js': 'modules/replayController.js',
    'modules/alertswatchlistui.js': 'modules/alertsWatchlistUi.js',
    'modules/toolsbrokershowcaseui.js': 'modules/toolsBrokerShowcaseUi.js',
    'modules/chartworkspaceui.js': 'modules/chartWorkspaceUi.js',
    'modules/marketdatafeedui.js': 'modules/marketDataFeedUi.js',
    'modules/homedashboardui.js': 'modules/homeDashboardUi.js',
    'modules/profeaturesindicatorsui.js': 'modules/proFeaturesIndicatorsUi.js',
    'modules/terminalbootcontroller.js': 'modules/terminalBootController.js',
    'modules/compareworkspaceoverlaysui.js': 'modules/compareWorkspaceOverlaysUi.js',
    'modules/pwadatahubnav.js': 'modules/pwaDataHubNav.js',
    'modules/computeworker.js': 'modules/computeWorker.js',
    'modules/workerclient.js': 'modules/workerClient.js',
    'modules/marketstream.js': 'modules/marketStream.js',
    'modules/serveralerts.js': 'modules/serverAlerts.js',
    'modules/livebroker.js': 'modules/liveBroker.js',
    'modules/appbootstrap.js': 'modules/appBootstrap.js'
  };
  let requestedName = '';
  if (legalSpaRoutes.has(pathname.toLowerCase())) {
    requestedName = 'index.html';
  } else {
    const cleanRel = pathname.replace(/^\/+/, '');
    if (!cleanRel.includes('..') && !cleanRel.includes('\\') && !cleanRel.startsWith('.')) {
      requestedName = PUBLIC_STATIC_ALLOWLIST[cleanRel.toLowerCase()] || '';
    }
  }
  const resolvedRoot = path.resolve(DATA_DIR);
  const filePath = requestedName ? path.resolve(resolvedRoot, requestedName) : '';

  if (filePath && filePath.startsWith(resolvedRoot + path.sep) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
      '.csv': 'text/plain; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.png': 'image/png',
      '.ico': 'image/x-icon',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg'
    };
    const mime = mimeTypes[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Read error');
    });
    stream.pipe(res);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('404 Not Found');
  }
});

const USER_ALERT_CHANNELS_FILE = path.join(__dirname, 'data', 'alert_user_channels.json');
function loadUserAlertChannels() {
  try {
    if (fs.existsSync(USER_ALERT_CHANNELS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(USER_ALERT_CHANNELS_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    }
  } catch { }
  return global.__cpUserAlertChannelsMem || {};
}
function saveUserAlertChannels(map) {
  global.__cpUserAlertChannelsMem = map;
  try {
    const dir = path.dirname(USER_ALERT_CHANNELS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = USER_ALERT_CHANNELS_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(map, null, 2), 'utf8');
    fs.renameSync(tmp, USER_ALERT_CHANNELS_FILE);
  } catch { }
}
function getUserAlertChannel(ownerUid) {
  if (!ownerUid) return {};
  const map = loadUserAlertChannels();
  return (map && map[ownerUid] && typeof map[ownerUid] === 'object') ? map[ownerUid] : {};
}
function setUserAlertChannel(ownerUid, patch = {}) {
  if (!ownerUid) return {};
  const map = loadUserAlertChannels();
  const prev = (map[ownerUid] && typeof map[ownerUid] === 'object') ? map[ownerUid] : {};
  map[ownerUid] = { ...prev, ...patch, updatedAt: new Date().toISOString() };
  saveUserAlertChannels(map);
  return map[ownerUid];
}
async function resolveAlertOwner(req, body = {}) {
  const tok = String((body && body.token) || req.headers['x-auth-token'] || '').trim();
  if (tok) {
    const sess = await dbGetSessionUser(tok).catch(() => null);
    if (sess && sess.uid && sess.user) {
      return {
        ownerUid: String(sess.uid).trim(),
        isAuthenticated: true,
        email: String(sess.user.email || '').trim(),
        name: String(sess.user.name || '').trim()
      };
    }
  }
  const rawCid = String(req.headers['x-client-id'] || (body && body.clientId) || '').trim();
  const cleanCid = /^[A-Za-z0-9_-]{8,64}$/.test(rawCid) ? rawCid : '';
  return {
    ownerUid: cleanCid ? ('anon:' + cleanCid) : '',
    isAuthenticated: false,
    email: '',
    name: ''
  };
}

async function sendDiscordBotDm(botToken, recipientId, content) {
  const createBody = JSON.stringify({ recipient_id: String(recipientId) });
  const dmCh = await new Promise((resolve, reject) => {
    const rq = https.request('https://discord.com/api/v10/users/@me/channels', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bot ${botToken}`,
        'Content-Length': Buffer.byteLength(createBody)
      },
      timeout: 6000
    }, (rs) => {
      let raw = '';
      rs.on('data', c => raw += c);
      rs.on('end', () => {
        try {
          const j = JSON.parse(raw || '{}');
          if (rs.statusCode >= 200 && rs.statusCode < 300 && j.id) resolve(j);
          else reject(new Error(j.message || 'Cannot open Discord DM channel (join bot server / allow DMs)'));
        } catch { reject(new Error('Invalid Discord DM response')); }
      });
    });
    rq.on('timeout', () => rq.destroy(new Error('Discord DM timeout')));
    rq.on('error', reject);
    rq.write(createBody);
    rq.end();
  });
  const msgBody = JSON.stringify({ content });
  await new Promise((resolve, reject) => {
    const rq = https.request(`https://discord.com/api/v10/channels/${encodeURIComponent(dmCh.id)}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bot ${botToken}`,
        'Content-Length': Buffer.byteLength(msgBody)
      },
      timeout: 6000
    }, (rs) => {
      let raw = '';
      rs.on('data', c => raw += c);
      rs.on('end', () => {
        if (rs.statusCode >= 200 && rs.statusCode < 300) resolve();
        else reject(new Error(`Discord DM HTTP ${rs.statusCode}`));
      });
    });
    rq.on('timeout', () => rq.destroy(new Error('Discord message timeout')));
    rq.on('error', reject);
    rq.write(msgBody);
    rq.end();
  });
}

async function dispatchAlertChannels(body = {}, owner = null, isLoopback = false) {
  loadLocalEnv();
  const resolvedOwner = owner || (body.ownerUid ? { ownerUid: body.ownerUid, isAuthenticated: !String(body.ownerUid).startsWith('anon:') } : null);
  const userCh = (resolvedOwner && resolvedOwner.ownerUid) ? getUserAlertChannel(resolvedOwner.ownerUid) : {};

  // Strict per-user Discord routing: never auto-use a global webhook unless paired on that user's account
  const discordUrl = String(body.discordWebhookUrl || (body.useManagedDiscord ? (userCh.discordWebhookUrl || '') : '')).trim();
  const discordUserId = String(body.discordUserId || (body.useManagedDiscord ? (userCh.discordUserId || '') : '')).trim();
  const discordBotToken = String(process.env.DISCORD_BOT_TOKEN || '').trim();
  const tgToken = String(body.telegramBotToken || (body.useManagedTelegram ? (process.env.TELEGRAM_BOT_TOKEN || '') : '')).trim();

  // Strict per-user routing across Email, Telegram & Discord
  const tgChatId = String(body.telegramChatId || userCh.telegramChatId || '').trim();
  const emailTo = String(
    (resolvedOwner && resolvedOwner.isAuthenticated && resolvedOwner.email && (body.useManagedEmail || body.emailTo))
      ? resolvedOwner.email
      : (body.emailTo || '')
  ).trim();

  const customWebhookUrl = String(body.customWebhookUrl || '').trim();
  const title = String(body.title || 'ChartPhisher Price Alert').trim().slice(0, 120);
  const message = String(body.message || 'Alert triggered').trim().slice(0, 600);

  const results = { ok: true, sent: [] };
  const errors = [];

  if (body.useManagedDiscord && !discordUrl && !(discordUserId && discordBotToken)) {
    errors.push('Pair your Discord account or webhook first');
  }
  if (body.useManagedTelegram && (!tgToken || !tgChatId)) {
    errors.push(!tgToken ? 'Set TELEGRAM_BOT_TOKEN in .env' : 'Tap Start in Telegram Bot to pair your account');
  }
  if (body.useManagedEmail && !emailTo) {
    errors.push('Sign in with Google to receive email alerts');
  }

  if (discordUserId && discordBotToken) {
    try {
      await sendDiscordBotDm(discordBotToken, discordUserId, `**${title}**\n${message}`);
      results.sent.push('discord');
    } catch (err) {
      errors.push('Discord DM: ' + err.message);
    }
  } else if (discordUrl) {
    const validDiscord = /^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//i.test(discordUrl);
    if (!validDiscord) {
      errors.push('Discord URL must start with https://discord.com/api/webhooks/');
    } else {
      try {
        await postHttpsJson(discordUrl, { username: 'ChartPhisher Alerts', content: `**${title}**\n${message}` });
        results.sent.push('discord');
      } catch (err) {
        errors.push('Discord: ' + err.message);
      }
    }
  }

  if (tgToken && tgChatId) {
    const cleanToken = tgToken.replace(/[^0-9A-Za-z:_-]/g, '');
    const tgUrl = `https://api.telegram.org/bot${cleanToken}/sendMessage`;
    try {
      await postHttpsJson(tgUrl, { chat_id: tgChatId, text: `${title}\n${message}` });
      results.sent.push('telegram');
    } catch (err) {
      errors.push('Telegram: ' + err.message);
    }
  }

  if (emailTo) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTo)) {
      errors.push('Invalid email address');
    } else {
      try {
        await sendAlertEmailViaResend(emailTo, title, message);
        results.sent.push('email');
      } catch (err) {
        errors.push('Email: ' + err.message);
      }
    }
  }

  if (customWebhookUrl) {
    if (!isSafeExternalHttpsUrl(customWebhookUrl)) {
      errors.push('Custom webhook URL blocked (must be public HTTPS)');
    } else {
      try {
        await postHttpsJson(customWebhookUrl, { title, message, ts: new Date().toISOString() });
        results.sent.push('webhook');
      } catch (err) {
        errors.push('Webhook: ' + err.message);
      }
    }
  }

  if (!discordUrl && !(tgToken && tgChatId) && !emailTo && !customWebhookUrl) {
    throw new Error('Provide an Email address, Discord Webhook URL, or Telegram Bot Token + Chat ID');
  }
  if (errors.length > 0 && results.sent.length === 0) {
    throw new Error(errors.join(' | '));
  }
  if (errors.length > 0) results.warnings = errors;
  return results;
}

async function fetchCandlesForServerAlert(symbol) {
  const sym = String(symbol || '').toUpperCase().trim();
  if (/^[A-Z0-9]{4,14}(USDT|USDC|BUSD|BTC)$/.test(sym)) {
    const rows = await marketHub.cachedFetch(`alertklines:${sym}`, 10000, () =>
      fetchBinanceJson('/klines', 'spot', `symbol=${encodeURIComponent(sym)}&interval=15m&limit=60`)
    );
    if (Array.isArray(rows)) {
      return rows.map(k => [Math.floor(Number(k[0]) / 1000), parseFloat(k[1]), parseFloat(k[2]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[5]) || 0]);
    }
  } else {
    const yUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=15m&range=5d`;
    const raw = await marketHub.cachedFetch(`alertyahoo:${sym}`, 15000, () => fetchHttpsJson(yUrl));
    const parsed = parseYahooChartPayload(raw, sym);
    if (parsed && Array.isArray(parsed.candles)) return parsed.candles;
  }
  return [];
}

const dataProviders = createDataProviderManager({
  fetchHttpsJson,
  fetchBinanceJson,
  parseYahooChartPayload,
  buildSpotMetalChart,
  resolveSpotMetalKind,
  env: process.env
});
const screenerEngine = createScreenerEngine({
  marketHub,
  fetchBinanceJson,
  fetchHttpsJson,
  parseYahooChartPayload,
  runWithConcurrency,
  enableDiskCache: require.main === module
});

initData();
alertsWorker.marketHub = marketHub;
alertsWorker.dispatchWebhook = dispatchAlertChannels;
alertsWorker.fetchCandlesForSymbol = fetchCandlesForServerAlert;

let __serverStarted = false;
function startServer(port = PORT) {
  if (__serverStarted) return server;
  __serverStarted = true;
  marketHub.start({ fetchJson: fetchHttpsJson });
  marketHub.on('tick', (tick) => {
    if (tick && tick.symbol && Number.isFinite(tick.price)) {
      brokers.processBrokerAutomationTick(tick.symbol, tick.price).catch(() => {});
    }
  });
  alertsWorker.start({
    marketHub,
    dispatchWebhook: dispatchAlertChannels,
    fetchCandlesForSymbol: fetchCandlesForServerAlert
  });
  // Background Screener Precompute (every 60s when running standalone)
  setTimeout(() => { screenerEngine.scan({ filter: 'all' }).catch(() => { }); }, 4000).unref();
  setInterval(() => { screenerEngine.scan({ filter: 'all', force: true }).catch(() => { }); }, 60000).unref();
  server.listen(port, () => {
    console.log(`\n=================================================`);
    console.log(` Chart Server is running on: http://localhost:${port}`);
    console.log(` Available symbols: ${Object.keys(datasets).join(', ')}`);
    console.log(`=================================================\n`);
  });
  return server;
}

if (require.main === module) {
  startServer(PORT);
}

const handler = (req, res) => server.emit('request', req, res);
handler.server = server;
handler.startServer = startServer;
handler.marketHub = marketHub;
handler.parseYahooChartPayload = parseYahooChartPayload;
handler.isSafeExternalHttpsUrl = isSafeExternalHttpsUrl;
module.exports = handler;

