// O(1) Indicator Series Memoization Cache
// Avoids recomputing heavy indicator arrays (RSI, MACD, Bollinger, SuperTrend, SMC, etc.)
// during pan, zoom, resize, or crosshair mousemove when candle data & params haven't changed.

const candleCacheMap = new WeakMap();

export function getCandleSignature(candles) {
  if (!Array.isArray(candles) || candles.length === 0) return '0';
  const last = candles[candles.length - 1];
  return `${candles.length}:${last[0]}:${last[1]}:${last[2]}:${last[3]}:${last[4]}:${last[5] || 0}`;
}

export function getCachedIndicator(candles, key, computeFn) {
  if (!Array.isArray(candles) || candles.length === 0 || typeof computeFn !== 'function') {
    return typeof computeFn === 'function' ? computeFn() : null;
  }
  let entryMap = candleCacheMap.get(candles);
  if (!entryMap) {
    entryMap = new Map();
    candleCacheMap.set(candles, entryMap);
  }
  const sig = getCandleSignature(candles);
  const cached = entryMap.get(key);
  if (cached && cached.sig === sig) {
    return cached.value;
  }
  const value = computeFn();
  if (entryMap.size > 64) {
    const oldest = entryMap.keys().next().value;
    entryMap.delete(oldest);
  }
  entryMap.set(key, { sig, value });
  return value;
}

export function clearIndicatorCache(candles) {
  if (candles && typeof candles === 'object') {
    candleCacheMap.delete(candles);
  }
}

export function wrapCachedIndicator(name, fn) {
  if (typeof fn !== 'function') return fn;
  if (fn.__isMemoized) return fn;
  const wrapped = function (candles, ...rest) {
    if (!Array.isArray(candles) || candles.length === 0) return fn.call(this, candles, ...rest);
    const paramKey = rest.length ? `${name}:${rest.map((v) => String(v)).join(',')}` : name;
    return getCachedIndicator(candles, paramKey, () => fn.apply(this, [candles, ...rest]));
  };
  wrapped.__isMemoized = true;
  return wrapped;
}

const MEMOIZED_FN_NAMES = [
  'calcSMA',
  'calcEMA',
  'calcBollinger',
  'calcRSI',
  'calcVWAP',
  'calcATR',
  'calcMACD',
  'calcStochRSI',
  'calcSuperTrend',
  'calcPivots',
  'calcIchimoku',
  'calcDonchian',
  'calcKeltner',
  'calcPSAR',
  'calcStoch',
  'calcCCI',
  'calcWilliamsR',
  'calcADX',
  'calcOBV',
  'calcCMF',
  'detectSMC'
];

export function installIndicatorMemoization(target = globalThis) {
  if (!target) return;
  for (const name of MEMOIZED_FN_NAMES) {
    if (typeof target[name] === 'function' && !target[name].__isMemoized) {
      target[name] = wrapCachedIndicator(name, target[name]);
    }
  }
  target.getCachedIndicator = getCachedIndicator;
  target.clearIndicatorCache = clearIndicatorCache;
}
