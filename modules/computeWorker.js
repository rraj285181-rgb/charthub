// Web Worker Thread for Heavy Formula Backtests, Screener Batch Scans & SMC Detection
import { executePineV2 } from './pineEngine.js';
import { calcEMA, calcRSI, calcSMA, calcATR, detectSMC } from './indicatorMath.js';

function evaluateBatchItem(item, mode, code) {
  const { sym, candles } = item;
  if (!Array.isArray(candles) || candles.length < 22) {
    return { sym, pineMatch: null, rsi: null, atrPct: null };
  }
  const n = candles.length - 1;
  const rsiArr = calcRSI(candles, 14);
  const atrArr = calcATR(candles, 14);
  const lastClose = candles[n][4] || 1;
  const rsiVal = rsiArr[n] !== null ? Math.round(rsiArr[n]) : null;
  const atrPctVal = atrArr[n] !== null ? Number(((atrArr[n] / Math.max(1e-8, lastClose)) * 100).toFixed(2)) : null;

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

  return { sym, pineMatch, rsi: rsiVal, atrPct: atrPctVal };
}

self.onmessage = (e) => {
  const { id, type, payload } = e.data || {};
  try {
    if (type === 'runPine') {
      const result = executePineV2(payload?.code || '', payload?.candles || [], {
        externalSymbols: payload?.externalSymbols || {}
      });
      self.postMessage({ id, ok: true, result });
      return;
    }
    if (type === 'scanBatch') {
      const items = Array.isArray(payload?.items) ? payload.items : [];
      const mode = payload?.mode || 'editor';
      const code = payload?.code || '';
      const results = items.map((item) => evaluateBatchItem(item, mode, code));
      self.postMessage({ id, ok: true, result: results });
      return;
    }
    if (type === 'detectSMC') {
      const result = detectSMC(payload?.candles || []);
      self.postMessage({ id, ok: true, result });
      return;
    }
    throw new Error(`Unknown worker task type: ${type}`);
  } catch (err) {
    self.postMessage({ id, ok: false, error: err && err.message ? err.message : String(err) });
  }
};
