// Async Web Worker Client with seamless Main-Thread Fallback
import { executePineV2 } from './pineEngine.js';
import { calcEMA, calcRSI, calcSMA, calcATR, detectSMC } from './indicatorMath.js';

let workerInstance = null;
let workerFailed = false;
let reqSeq = 0;
const pending = new Map();

function ensureWorker() {
  if (workerFailed || typeof Worker === 'undefined') return null;
  if (workerInstance) return workerInstance;
  try {
    workerInstance = new Worker('/modules/computeWorker.js', { type: 'module' });
    workerInstance.onmessage = (ev) => {
      const { id, ok, result, error } = ev.data || {};
      const entry = pending.get(id);
      if (!entry) return;
      pending.delete(id);
      clearTimeout(entry.timer);
      if (ok) entry.resolve(result);
      else entry.reject(new Error(error || 'Worker task error'));
    };
    workerInstance.onerror = () => {
      workerFailed = true;
      for (const [id, entry] of pending.entries()) {
        clearTimeout(entry.timer);
        pending.delete(id);
        entry.reject(new Error('Worker crashed; falling back to main thread'));
      }
      try { workerInstance.terminate(); } catch {}
      workerInstance = null;
    };
    return workerInstance;
  } catch {
    workerFailed = true;
    return null;
  }
}

function callWorker(type, payload, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const w = ensureWorker();
    if (!w) {
      reject(new Error('Worker unavailable'));
      return;
    }
    const id = ++reqSeq;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Worker timeout (${type})`));
    }, timeoutMs);
    pending.set(id, { resolve, reject, timer });
    w.postMessage({ id, type, payload });
  });
}

function fallbackScanBatch(items, mode, code) {
  return (items || []).map(({ sym, candles }) => {
    if (!Array.isArray(candles) || candles.length < 22) {
      return { sym, pineMatch: null, rsi: null, atrPct: null };
    }
    const n = candles.length - 1;
    const rsiArr = calcRSI(candles, 14);
    const atrArr = calcATR(candles, 14);
    const lastClose = candles[n][4] || 1;
    const rsi = rsiArr[n] !== null ? Math.round(rsiArr[n]) : null;
    const atrPct = atrArr[n] !== null ? Number(((atrArr[n] / Math.max(1e-8, lastClose)) * 100).toFixed(2)) : null;
    let pineMatch = 'No Match';
    if (mode === 'editor') {
      const out = executePineV2(code || '', candles);
      const hasBuy = Array.isArray(out.buySignals) && (out.buySignals[n] || out.buySignals[n - 1] || out.buySignals[n - 2]);
      const hasSell = Array.isArray(out.sellSignals) && (out.sellSignals[n] || out.sellSignals[n - 1] || out.sellSignals[n - 2]);
      pineMatch = hasBuy ? 'MATCH ▲' : (hasSell ? 'SELL ▼' : 'Scanned');
    } else if (mode === 'ema_bull') {
      const e9 = calcEMA(candles, 9);
      const e21 = calcEMA(candles, 21);
      pineMatch = (e9[n] !== null && e21[n] !== null && e9[n] > e21[n]) ? 'MATCH ▲' : 'SELL ▼';
    } else if (mode === 'rsi_bounce') {
      pineMatch = (rsiArr[n] !== null && rsiArr[n] < 45) ? 'MATCH ▲' : 'No Match';
    } else {
      const sm20 = calcSMA(candles, 20);
      pineMatch = (sm20[n] !== null && lastClose > sm20[n]) ? 'MATCH ▲' : 'No Match';
    }
    return { sym, pineMatch, rsi, atrPct };
  });
}

export async function runFormulaAsync(code, candles, externalSymbols = {}) {
  try {
    return await callWorker('runPine', { code, candles, externalSymbols });
  } catch {
    return executePineV2(code, candles, { externalSymbols });
  }
}

export async function scanBatchAsync(items, mode, code) {
  try {
    return await callWorker('scanBatch', { items, mode, code });
  } catch {
    return fallbackScanBatch(items, mode, code);
  }
}

export async function detectSmcAsync(candles) {
  try {
    return await callWorker('detectSMC', { candles });
  } catch {
    return detectSMC(candles);
  }
}

export const computeWorkerClient = {
  runFormulaAsync,
  scanBatchAsync,
  detectSmcAsync
};
