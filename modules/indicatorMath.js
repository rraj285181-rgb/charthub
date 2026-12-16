// Shared Pure Indicator & Smart Money Concepts (SMC) Math Module
// Safe for Browser Main Thread, Web Workers, and Node.js Unit Tests (Zero DOM dependencies)

export function calcSMA(candles, period) {
  const len = Array.isArray(candles) ? candles.length : 0;
  const res = new Array(len).fill(null);
  if (!len || period <= 0) return res;
  let sum = 0;
  for (let i = 0; i < len; i++) {
    sum += candles[i][4];
    if (i >= period) {
      sum -= candles[i - period][4];
      res[i] = sum / period;
    } else if (i === period - 1) {
      res[i] = sum / period;
    }
  }
  return res;
}

export function calcEMA(candles, period) {
  const len = Array.isArray(candles) ? candles.length : 0;
  const res = new Array(len).fill(null);
  if (len < period || period <= 0) return res;
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += candles[i][4];
  let ema = sum / period;
  res[period - 1] = ema;
  for (let i = period; i < len; i++) {
    ema = candles[i][4] * k + ema * (1 - k);
    res[i] = ema;
  }
  return res;
}

export function calcEMAFromValues(values, period) {
  const len = Array.isArray(values) ? values.length : 0;
  const res = new Array(len).fill(null);
  if (!len || period <= 0) return res;
  let validCount = 0;
  let sum = 0;
  let startIdx = -1;
  for (let i = 0; i < len; i++) {
    const v = values[i];
    if (v !== null && v !== undefined && Number.isFinite(v)) {
      sum += v;
      validCount++;
      if (validCount === period) {
        startIdx = i;
        break;
      }
    } else {
      validCount = 0;
      sum = 0;
    }
  }
  if (startIdx < 0) return res;
  let ema = sum / period;
  res[startIdx] = ema;
  const k = 2 / (period + 1);
  for (let i = startIdx + 1; i < len; i++) {
    const v = values[i];
    if (v !== null && v !== undefined && Number.isFinite(v)) {
      ema = v * k + ema * (1 - k);
      res[i] = ema;
    }
  }
  return res;
}

export function calcSMAFromValues(values, period) {
  const len = Array.isArray(values) ? values.length : 0;
  const res = new Array(len).fill(null);
  if (!len || period <= 0) return res;
  for (let i = period - 1; i < len; i++) {
    let sum = 0;
    let ok = true;
    for (let j = i - period + 1; j <= i; j++) {
      const v = values[j];
      if (v === null || v === undefined || !Number.isFinite(v)) {
        ok = false;
        break;
      }
      sum += v;
    }
    if (ok) res[i] = sum / period;
  }
  return res;
}

export function calcBollinger(candles, period = 20, mult = 2) {
  const len = Array.isArray(candles) ? candles.length : 0;
  const mid = calcSMA(candles, period);
  const upper = new Array(len).fill(null);
  const lower = new Array(len).fill(null);
  for (let i = period - 1; i < len; i++) {
    const m = mid[i];
    if (m === null) continue;
    let sumSq = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = candles[j][4] - m;
      sumSq += diff * diff;
    }
    const std = Math.sqrt(sumSq / period);
    upper[i] = m + mult * std;
    lower[i] = m - mult * std;
  }
  return { mid, upper, lower };
}

export function calcRSI(candles, period = 14) {
  const len = Array.isArray(candles) ? candles.length : 0;
  const res = new Array(len).fill(null);
  if (len <= period || period <= 0) return res;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const chg = candles[i][4] - candles[i - 1][4];
    if (chg > 0) avgGain += chg;
    else avgLoss += Math.abs(chg);
  }
  avgGain /= period;
  avgLoss /= period;

  const calcR = (g, l) => {
    if (g === 0 && l === 0) return 50;
    if (l === 0) return 100;
    return 100 - 100 / (1 + g / l);
  };

  res[period] = calcR(avgGain, avgLoss);
  for (let i = period + 1; i < len; i++) {
    const chg = candles[i][4] - candles[i - 1][4];
    const g = chg > 0 ? chg : 0;
    const l = chg < 0 ? Math.abs(chg) : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
    res[i] = calcR(avgGain, avgLoss);
  }
  return res;
}

export function calcVWAP(candles) {
  const len = Array.isArray(candles) ? candles.length : 0;
  const res = new Array(len).fill(null);
  let curDay = -1;
  let cumPV = 0;
  let cumV = 0;
  for (let i = 0; i < len; i++) {
    const c = candles[i];
    const day = Math.floor(c[0] / 86400);
    if (day !== curDay) {
      curDay = day;
      cumPV = 0;
      cumV = 0;
    }
    const tp = (c[2] + c[3] + c[4]) / 3;
    const vol = c[5] && c[5] > 0 ? c[5] : 1;
    cumPV += tp * vol;
    cumV += vol;
    res[i] = cumV > 0 ? cumPV / cumV : tp;
  }
  return res;
}

export function calcATR(candles, period = 14) {
  const len = Array.isArray(candles) ? candles.length : 0;
  const res = new Array(len).fill(null);
  if (len < period || period <= 0) return res;
  const tr = new Array(len).fill(0);
  for (let i = 0; i < len; i++) {
    const h = candles[i][2];
    const l = candles[i][3];
    if (i === 0) tr[i] = h - l;
    else {
      const pc = candles[i - 1][4];
      tr[i] = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
    }
  }
  let sum = 0;
  for (let i = 0; i < period; i++) sum += tr[i];
  let atr = sum / period;
  res[period - 1] = atr;
  for (let i = period; i < len; i++) {
    atr = (atr * (period - 1) + tr[i]) / period;
    res[i] = atr;
  }
  return res;
}

export function calcMACD(candles, fast = 12, slow = 26, signalPeriod = 9) {
  const len = Array.isArray(candles) ? candles.length : 0;
  const emaFast = calcEMA(candles, fast);
  const emaSlow = calcEMA(candles, slow);
  const macd = new Array(len).fill(null);
  for (let i = 0; i < len; i++) {
    if (emaFast[i] !== null && emaSlow[i] !== null) {
      macd[i] = emaFast[i] - emaSlow[i];
    }
  }
  const signal = calcEMAFromValues(macd, signalPeriod);
  const hist = new Array(len).fill(null);
  for (let i = 0; i < len; i++) {
    if (macd[i] !== null && signal[i] !== null) {
      hist[i] = macd[i] - signal[i];
    }
  }
  return { macd, signal, hist };
}

export function calcStochRSI(candles, period = 14, kLen = 3, dLen = 3) {
  const len = Array.isArray(candles) ? candles.length : 0;
  const rsi = calcRSI(candles, period);
  const rawK = new Array(len).fill(null);
  for (let i = period; i < len; i++) {
    let minR = Infinity;
    let maxR = -Infinity;
    let ok = true;
    for (let j = Math.max(0, i - period + 1); j <= i; j++) {
      if (rsi[j] === null) {
        ok = false;
        break;
      }
      if (rsi[j] < minR) minR = rsi[j];
      if (rsi[j] > maxR) maxR = rsi[j];
    }
    if (ok && i >= period * 2 - 1) {
      rawK[i] = maxR === minR ? 50 : ((rsi[i] - minR) / (maxR - minR)) * 100;
    }
  }
  const k = calcSMAFromValues(rawK, kLen);
  const d = calcSMAFromValues(k, dLen);
  return { k, d };
}

export function calcSuperTrend(candles, period = 10, mult = 3) {
  const len = Array.isArray(candles) ? candles.length : 0;
  const atr = calcATR(candles, period);
  const values = new Array(len).fill(null);
  const dir = new Array(len).fill(1);
  const finalUpper = new Array(len).fill(null);
  const finalLower = new Array(len).fill(null);

  for (let i = 0; i < len; i++) {
    if (atr[i] === null) continue;
    const hl2 = (candles[i][2] + candles[i][3]) / 2;
    const basicUpper = hl2 + mult * atr[i];
    const basicLower = hl2 - mult * atr[i];

    if (i === 0 || finalUpper[i - 1] === null) {
      finalUpper[i] = basicUpper;
      finalLower[i] = basicLower;
      dir[i] = candles[i][4] >= hl2 ? 1 : -1;
      values[i] = dir[i] === 1 ? finalLower[i] : finalUpper[i];
      continue;
    }

    finalUpper[i] =
      basicUpper < finalUpper[i - 1] || candles[i - 1][4] > finalUpper[i - 1]
        ? basicUpper
        : finalUpper[i - 1];
    finalLower[i] =
      basicLower > finalLower[i - 1] || candles[i - 1][4] < finalLower[i - 1]
        ? basicLower
        : finalLower[i - 1];

    const prevDir = dir[i - 1];
    if (prevDir === 1 && candles[i][4] < finalLower[i]) dir[i] = -1;
    else if (prevDir === -1 && candles[i][4] > finalUpper[i]) dir[i] = 1;
    else dir[i] = prevDir;

    values[i] = dir[i] === 1 ? finalLower[i] : finalUpper[i];
  }
  return { values, dir };
}

export function detectSMC(candles) {
  if (!candles || candles.length < 10) return { swings: [], fvgs: [], breaks: [], orderBlocks: [] };
  const len = candles.length;
  const winStart = Math.max(0, len - 3500);
  const swings = [];
  for (let i = Math.max(2, winStart); i < len - 2; i++) {
    const h = candles[i][2];
    const l = candles[i][3];
    if (h >= candles[i - 1][2] && h >= candles[i + 1][2] && h >= candles[i - 2][2] && h >= candles[i + 2][2]) {
      swings.push({ idx: i, type: 'high', price: h });
    }
    if (l <= candles[i - 1][3] && l <= candles[i + 1][3] && l <= candles[i - 2][3] && l <= candles[i + 2][3]) {
      swings.push({ idx: i, type: 'low', price: l });
    }
  }

  const maxLook = 250;
  const fvgs = [];
  for (let i = Math.max(2, winStart); i < len; i++) {
    const c0 = candles[i - 2];
    const c2 = candles[i];
    if (c2[3] > c0[2]) {
      let mitigatedIdx = len - 1;
      const mEnd = Math.min(len, i + maxLook);
      for (let m = i + 1; m < mEnd; m++) {
        if (candles[m][3] <= c0[2]) {
          mitigatedIdx = m;
          break;
        }
      }
      fvgs.push({ idx: i - 1, top: c2[3], bottom: c0[2], dir: 'bull', mitigatedIdx });
    } else if (c2[2] < c0[3]) {
      let mitigatedIdx = len - 1;
      const mEnd = Math.min(len, i + maxLook);
      for (let m = i + 1; m < mEnd; m++) {
        if (candles[m][2] >= c0[3]) {
          mitigatedIdx = m;
          break;
        }
      }
      fvgs.push({ idx: i - 1, top: c0[3], bottom: c2[2], dir: 'bear', mitigatedIdx });
    }
  }

  const breaks = [];
  let currentTrend = null;
  let lastHigh = null;
  let lastLow = null;

  for (let i = 0; i < swings.length; i++) {
    const sw = swings[i];
    if (sw.type === 'high') {
      if (lastHigh !== null) {
        const kEnd = Math.min(len, sw.idx + maxLook);
        for (let k = sw.idx; k < kEnd; k++) {
          if (candles[k][4] > lastHigh.price) {
            const isChoch = currentTrend === 'bear';
            breaks.push({
              fromIdx: lastHigh.idx,
              toIdx: k,
              price: lastHigh.price,
              type: isChoch ? 'CHoCH' : 'BOS',
              dir: 'bull'
            });
            currentTrend = 'bull';
            break;
          }
        }
      }
      lastHigh = sw;
    } else {
      if (lastLow !== null) {
        const kEnd = Math.min(len, sw.idx + maxLook);
        for (let k = sw.idx; k < kEnd; k++) {
          if (candles[k][4] < lastLow.price) {
            const isChoch = currentTrend === 'bull';
            breaks.push({
              fromIdx: lastLow.idx,
              toIdx: k,
              price: lastLow.price,
              type: isChoch ? 'CHoCH' : 'BOS',
              dir: 'bear'
            });
            currentTrend = 'bear';
            break;
          }
        }
      }
      lastLow = sw;
    }
  }

  const orderBlocks = [];
  for (const brk of breaks) {
    if (brk.dir === 'bull') {
      let obIdx = -1;
      for (let j = brk.toIdx - 1; j >= Math.max(0, brk.fromIdx - 3); j--) {
        if (candles[j][4] < candles[j][1]) {
          obIdx = j;
          break;
        }
      }
      if (obIdx !== -1) {
        const c = candles[obIdx];
        const top = Math.max(c[1], c[4]);
        const bottom = c[3];
        let endIdx = Math.min(len - 1, obIdx + 25);
        const mEnd = Math.min(len, obIdx + maxLook);
        for (let m = obIdx + 1; m < mEnd; m++) {
          if (candles[m][4] < bottom) {
            endIdx = m;
            break;
          }
        }
        orderBlocks.push({ idx: obIdx, endIdx, top, bottom, type: '+OB', dir: 'bull' });
      }
    } else {
      let obIdx = -1;
      for (let j = brk.toIdx - 1; j >= Math.max(0, brk.fromIdx - 3); j--) {
        if (candles[j][4] > candles[j][1]) {
          obIdx = j;
          break;
        }
      }
      if (obIdx !== -1) {
        const c = candles[obIdx];
        const top = c[2];
        const bottom = Math.min(c[1], c[4]);
        let endIdx = Math.min(len - 1, obIdx + 25);
        const mEnd = Math.min(len, obIdx + maxLook);
        for (let m = obIdx + 1; m < mEnd; m++) {
          if (candles[m][4] > top) {
            endIdx = m;
            break;
          }
        }
        orderBlocks.push({ idx: obIdx, endIdx, top, bottom, type: '-OB', dir: 'bear' });
      }
    }
  }

  return { swings, fvgs, breaks, orderBlocks };
}

export const indicatorMathExports = {
  calcSMA,
  calcEMA,
  calcEMAFromValues,
  calcSMAFromValues,
  calcBollinger,
  calcRSI,
  calcVWAP,
  calcATR,
  calcMACD,
  calcStochRSI,
  calcSuperTrend,
  detectSMC
};
