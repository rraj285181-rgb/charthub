// Extracted from index.html: Chart Workspace, Toolbar, Indicators & CSV Controller

    function calcHeikinAshi(candles) {
      if (!candles || candles.length === 0) return [];
      const ha = [];
      let prevHA = candles[0];
      for (let i = 0; i < candles.length; i++) {
        const c = candles[i];
        const haClose = (c[1] + c[2] + c[3] + c[4]) / 4;
        const haOpen = i === 0 ? (c[1] + c[4]) / 2 : (prevHA[1] + prevHA[4]) / 2;
        const haHigh = Math.max(c[2], haOpen, haClose);
        const haLow = Math.min(c[3], haOpen, haClose);
        const bar = [c[0], haOpen, haHigh, haLow, haClose, c[5]];
        ha.push(bar);
        prevHA = bar;
      }
      return ha;
    }

    function findIndexByTimestamp(candles, ts) {
      if (!candles || candles.length === 0 || !ts) return -1;
      if (ts <= candles[0][0]) return 0;
      if (ts >= candles[candles.length - 1][0]) return candles.length - 1;

      let low = 0, high = candles.length - 1;
      let ans = 0;
      while (low <= high) {
        const mid = (low + high) >> 1;
        if (candles[mid][0] <= ts) {
          ans = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      return ans;
    }

    // --- Resampling and Math ---
    function resampleData(raw, minutes) {
      if (!raw || raw.length === 0) return [];
      const bSec = Math.max(1, Math.round(minutes * 60));
      if (bSec <= 1) return raw;
      const res = [];
      let cur = null;

      for (let i = 0; i < raw.length; i++) {
        const c = raw[i];
        const b = Math.floor(c[0] / bSec) * bSec;
        if (!cur || cur[0] !== b) {
          if (cur) res.push(cur);
          cur = [b, c[1], c[2], c[3], c[4], c[5]];
        } else {
          if (c[2] > cur[2]) cur[2] = c[2];
          if (c[3] < cur[3]) cur[3] = c[3];
          cur[4] = c[4];
          cur[5] += c[5];
        }
      }
      if (cur) res.push(cur);
      return res;
    }

    function calcSMA(candles, period) {
      const res = new Array(candles.length).fill(null);
      let sum = 0;
      for (let i = 0; i < candles.length; i++) {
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

    function calcEMA(candles, period) {
      const res = new Array(candles.length).fill(null);
      if (candles.length < period) return res;
      const k = 2 / (period + 1);
      let sum = 0;
      for (let i = 0; i < period; i++) sum += candles[i][4];
      let ema = sum / period;
      res[period - 1] = ema;
      for (let i = period; i < candles.length; i++) {
        ema = candles[i][4] * k + ema * (1 - k);
        res[i] = ema;
      }
      return res;
    }

    function calcEMAFromValues(values, period) {
      const res = new Array(values.length).fill(null);
      let validCount = 0;
      let sum = 0;
      let startIdx = -1;
      for (let i = 0; i < values.length; i++) {
        const v = values[i];
        if (v !== null && v !== undefined && !isNaN(v)) {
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
      for (let i = startIdx + 1; i < values.length; i++) {
        const v = values[i];
        if (v !== null && v !== undefined && !isNaN(v)) {
          ema = v * k + ema * (1 - k);
          res[i] = ema;
        }
      }
      return res;
    }

    function calcSMAFromValues(values, period) {
      const res = new Array(values.length).fill(null);
      for (let i = 0; i < values.length; i++) {
        let sum = 0;
        let ok = true;
        if (i < period - 1) continue;
        for (let j = i - period + 1; j <= i; j++) {
          const v = values[j];
          if (v === null || v === undefined || isNaN(v)) { ok = false; break; }
          sum += v;
        }
        if (ok) res[i] = sum / period;
      }
      return res;
    }

    function calcBollinger(candles, period = 20, mult = 2) {
      const len = candles.length;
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

    function calcRSI(candles, period = 14) {
      const len = candles.length;
      const res = new Array(len).fill(null);
      if (len <= period) return res;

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
        return 100 - 100 / (1 + (g / l));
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

    function calcVWAP(candles) {
      const res = new Array(candles.length).fill(null);
      let curDay = -1;
      let cumPV = 0;
      let cumV = 0;
      for (let i = 0; i < candles.length; i++) {
        const c = candles[i];
        const day = Math.floor(c[0] / 86400);
        if (day !== curDay) {
          curDay = day;
          cumPV = 0;
          cumV = 0;
        }
        const tp = (c[2] + c[3] + c[4]) / 3;
        const vol = (c[5] && c[5] > 0) ? c[5] : 1;
        cumPV += tp * vol;
        cumV += vol;
        res[i] = cumV > 0 ? (cumPV / cumV) : tp;
      }
      return res;
    }

    function calcATR(candles, period = 14) {
      const len = candles.length;
      const res = new Array(len).fill(null);
      if (len < period) return res;
      const tr = new Array(len).fill(0);
      for (let i = 0; i < len; i++) {
        const h = candles[i][2], l = candles[i][3];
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

    function calcMACD(candles, fast = 12, slow = 26, signalPeriod = 9) {
      const len = candles.length;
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

    function calcStochRSI(candles, period = 14, kLen = 3, dLen = 3) {
      const len = candles.length;
      const rsi = calcRSI(candles, period);
      const rawK = new Array(len).fill(null);
      for (let i = period; i < len; i++) {
        let minR = Infinity, maxR = -Infinity;
        let ok = true;
        for (let j = Math.max(0, i - period + 1); j <= i; j++) {
          if (rsi[j] === null) { ok = false; break; }
          if (rsi[j] < minR) minR = rsi[j];
          if (rsi[j] > maxR) maxR = rsi[j];
        }
        if (ok && i >= period * 2 - 1) {
          rawK[i] = (maxR === minR) ? 50 : ((rsi[i] - minR) / (maxR - minR)) * 100;
        }
      }
      const k = calcSMAFromValues(rawK, kLen);
      const d = calcSMAFromValues(k, dLen);
      return { k, d };
    }

    function calcSuperTrend(candles, period = 10, mult = 3) {
      const len = candles.length;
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

        finalUpper[i] = (basicUpper < finalUpper[i - 1] || candles[i - 1][4] > finalUpper[i - 1])
          ? basicUpper : finalUpper[i - 1];
        finalLower[i] = (basicLower > finalLower[i - 1] || candles[i - 1][4] < finalLower[i - 1])
          ? basicLower : finalLower[i - 1];

        let prevDir = dir[i - 1];
        if (prevDir === 1 && candles[i][4] < finalLower[i]) dir[i] = -1;
        else if (prevDir === -1 && candles[i][4] > finalUpper[i]) dir[i] = 1;
        else dir[i] = prevDir;

        values[i] = dir[i] === 1 ? finalLower[i] : finalUpper[i];
      }
      return { values, dir };
    }

    function calcPivots(candles, timeframe) {
      if (!candles || candles.length < 2) return null;
      const bucketSec = (timeframe >= 1440) ? (86400 * 7) : 86400;
      const lastBucket = Math.floor(candles[candles.length - 1][0] / bucketSec);
      let prevBucket = -1;
      let pH = -Infinity, pL = Infinity, pC = null;

      for (let i = candles.length - 1; i >= 0; i--) {
        const b = Math.floor(candles[i][0] / bucketSec);
        if (b < lastBucket) {
          if (prevBucket === -1) prevBucket = b;
          if (b === prevBucket) {
            if (pC === null) pC = candles[i][4];
            if (candles[i][2] > pH) pH = candles[i][2];
            if (candles[i][3] < pL) pL = candles[i][3];
          } else {
            break;
          }
        }
      }
      if (pC === null) {
        const ref = candles[candles.length - 2];
        pH = ref[2]; pL = ref[3]; pC = ref[4];
      }
      const pp = (pH + pL + pC) / 3;
      const r1 = 2 * pp - pL;
      const s1 = 2 * pp - pH;
      const r2 = pp + (pH - pL);
      const s2 = pp - (pH - pL);
      return { pp, r1, r2, s1, s2 };
    }

    function calcIchimoku(candles) {
      const len = candles.length;
      const midHL = (idx, p) => {
        if (idx < p - 1) return null;
        let hi = -Infinity, lo = Infinity;
        for (let j = idx - p + 1; j <= idx; j++) {
          if (candles[j][2] > hi) hi = candles[j][2];
          if (candles[j][3] < lo) lo = candles[j][3];
        }
        return (hi + lo) / 2;
      };
      const tenkan = new Array(len).fill(null);
      const kijun = new Array(len).fill(null);
      const spanA = new Array(len).fill(null);
      const spanB = new Array(len).fill(null);
      for (let i = 0; i < len; i++) {
        tenkan[i] = midHL(i, 9);
        kijun[i] = midHL(i, 26);
        if (tenkan[i] !== null && kijun[i] !== null) spanA[i] = (tenkan[i] + kijun[i]) / 2;
        spanB[i] = midHL(i, 52);
      }
      return { tenkan, kijun, spanA, spanB };
    }

    function calcDonchian(candles, period = 20) {
      const len = candles.length;
      const upper = new Array(len).fill(null), lower = new Array(len).fill(null), mid = new Array(len).fill(null);
      for (let i = period - 1; i < len; i++) {
        let hi = -Infinity, lo = Infinity;
        for (let j = i - period + 1; j <= i; j++) {
          if (candles[j][2] > hi) hi = candles[j][2];
          if (candles[j][3] < lo) lo = candles[j][3];
        }
        upper[i] = hi; lower[i] = lo; mid[i] = (hi + lo) / 2;
      }
      return { upper, lower, mid };
    }

    function calcKeltner(candles, emaLen = 20, atrLen = 10, mult = 1.8) {
      const mid = calcEMA(candles, emaLen);
      const atr = calcATR(candles, atrLen);
      const upper = candles.map((_, i) => (mid[i] !== null && atr[i] !== null) ? mid[i] + mult * atr[i] : null);
      const lower = candles.map((_, i) => (mid[i] !== null && atr[i] !== null) ? mid[i] - mult * atr[i] : null);
      return { upper, mid, lower };
    }

    function calcPSAR(candles, stepAF = 0.02, maxAF = 0.2) {
      const len = candles.length;
      if (len < 3) return [];
      const sar = new Array(len).fill(null);
      let isUp = candles[1][4] >= candles[0][4];
      let ep = isUp ? candles[1][2] : candles[1][3];
      let curSar = isUp ? candles[0][3] : candles[0][2];
      let af = stepAF;
      for (let i = 1; i < len; i++) {
        sar[i] = curSar;
        const h = candles[i][2], l = candles[i][3];
        if (isUp) {
          if (l < curSar) { isUp = false; curSar = ep; ep = l; af = stepAF; }
          else { if (h > ep) { ep = h; af = Math.min(maxAF, af + stepAF); } curSar = Math.min(l, curSar + af * (ep - curSar)); }
        } else {
          if (h > curSar) { isUp = true; curSar = ep; ep = h; af = stepAF; }
          else { if (l < ep) { ep = l; af = Math.min(maxAF, af + stepAF); } curSar = Math.max(h, curSar + af * (ep - curSar)); }
        }
      }
      return sar;
    }

    function calcStoch(candles, kLen = 14, smoothK = 3, smoothD = 3) {
      const rawK = candles.map((_, i) => {
        if (i < kLen - 1) return null;
        let hi = -Infinity, lo = Infinity;
        for (let j = i - kLen + 1; j <= i; j++) { hi = Math.max(hi, candles[j][2]); lo = Math.min(lo, candles[j][3]); }
        return hi === lo ? 50 : ((candles[i][4] - lo) / (hi - lo)) * 100;
      });
      const k = calcSMAFromValues(rawK, smoothK);
      const d = calcSMAFromValues(k, smoothD);
      return { k, d };
    }

    function calcCCI(candles, p = 20) {
      const tp = candles.map(c => (c[2] + c[3] + c[4]) / 3);
      return tp.map((val, i) => {
        if (i < p - 1) return null;
        let sum = 0; for (let j = i - p + 1; j <= i; j++) sum += tp[j];
        const mean = sum / p;
        let md = 0; for (let j = i - p + 1; j <= i; j++) md += Math.abs(tp[j] - mean);
        md /= p;
        return md === 0 ? 0 : (val - mean) / (0.015 * md);
      });
    }

    function calcWilliamsR(candles, p = 14) {
      return candles.map((c, i) => {
        if (i < p - 1) return null;
        let hi = -Infinity, lo = Infinity;
        for (let j = i - p + 1; j <= i; j++) { hi = Math.max(hi, candles[j][2]); lo = Math.min(lo, candles[j][3]); }
        return hi === lo ? -50 : ((hi - c[4]) / (hi - lo)) * -100;
      });
    }

    function calcADX(candles, p = 14) {
      const len = candles.length;
      const adx = new Array(len).fill(null), pdi = new Array(len).fill(null), mdi = new Array(len).fill(null);
      if (len < p * 2) return { adx, pdi, mdi };
      const tr = new Array(len).fill(0), dmPlus = new Array(len).fill(0), dmMinus = new Array(len).fill(0);
      for (let i = 1; i < len; i++) {
        const upMove = candles[i][2] - candles[i - 1][2];
        const dnMove = candles[i - 1][3] - candles[i][3];
        dmPlus[i] = (upMove > dnMove && upMove > 0) ? upMove : 0;
        dmMinus[i] = (dnMove > upMove && dnMove > 0) ? dnMove : 0;
        tr[i] = Math.max(candles[i][2] - candles[i][3], Math.abs(candles[i][2] - candles[i - 1][4]), Math.abs(candles[i][3] - candles[i - 1][4]));
      }
      let sTr = 0, sPlus = 0, sMinus = 0;
      for (let i = 1; i <= p; i++) { sTr += tr[i]; sPlus += dmPlus[i]; sMinus += dmMinus[i]; }
      const dx = new Array(len).fill(null);
      for (let i = p; i < len; i++) {
        if (i > p) { sTr = sTr - sTr / p + tr[i]; sPlus = sPlus - sPlus / p + dmPlus[i]; sMinus = sMinus - sMinus / p + dmMinus[i]; }
        pdi[i] = sTr ? (sPlus / sTr) * 100 : 0;
        mdi[i] = sTr ? (sMinus / sTr) * 100 : 0;
        const sumDi = pdi[i] + mdi[i];
        dx[i] = sumDi ? (Math.abs(pdi[i] - mdi[i]) / sumDi) * 100 : 0;
      }
      const smDx = calcSMAFromValues(dx, p);
      for (let i = 0; i < len; i++) adx[i] = smDx[i];
      return { adx, pdi, mdi };
    }

    function calcOBV(candles) {
      let cur = 0;
      return candles.map((c, i) => {
        if (i > 0) {
          if (c[4] > candles[i - 1][4]) cur += (c[5] || 0);
          else if (c[4] < candles[i - 1][4]) cur -= (c[5] || 0);
        }
        return cur;
      });
    }

    function calcCMF(candles, p = 20) {
      return candles.map((_, i) => {
        if (i < p - 1) return null;
        let mfvSum = 0, vSum = 0;
        for (let j = i - p + 1; j <= i; j++) {
          const c = candles[j], hl = (c[2] - c[3]) || 1e-9;
          const mfm = ((c[4] - c[3]) - (c[2] - c[4])) / hl;
          const v = c[5] || 0;
          mfvSum += mfm * v;
          vSum += v;
        }
        return vSum ? (mfvSum / vSum) : 0;
      });
    }

    function renderAutoFib(chart, ctx, candles, startIndex, endIndex, chartW, chartH) {
      let hi = -Infinity, lo = Infinity, hiIdx = startIndex, loIdx = startIndex;
      for (let i = Math.max(0, startIndex); i <= Math.min(endIndex, candles.length - 1); i++) {
        if (candles[i][2] > hi) { hi = candles[i][2]; hiIdx = i; }
        if (candles[i][3] < lo) { lo = candles[i][3]; loIdx = i; }
      }
      if (!Number.isFinite(hi) || !Number.isFinite(lo) || hi <= lo) return;
      const isUp = loIdx <= hiIdx;
      const span = hi - lo;
      const ratios = [
        { r: 0, clr: '#94a3b8' }, { r: 0.236, clr: '#ef4444' }, { r: 0.382, clr: '#f59e0b' },
        { r: 0.5, clr: '#10b981' }, { r: 0.618, clr: '#38bdf8' }, { r: 0.786, clr: '#a855f7' }, { r: 1, clr: '#94a3b8' }
      ];
      ctx.save();
      ctx.font = 'bold 9.5px monospace';
      ratios.forEach(item => {
        const price = isUp ? (hi - item.r * span) : (lo + item.r * span);
        const y = Math.round(chart.priceToY(price));
        if (y < 8 || y > chartH - 8) return;
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = item.clr;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(chartW, y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = item.clr;
        ctx.textAlign = 'left';
        ctx.fillText(`Fib ${item.r.toFixed(3)} (${formatPrice(price, chart.symbol)})`, 8, y - 3);
      });
      ctx.restore();
    }

    function renderTPOProfile(chart, ctx, candles, startIndex, endIndex, chartW, chartH) {
      let lo = Infinity, hi = -Infinity;
      const vis = [];
      for (let i = Math.max(0, startIndex); i <= Math.min(endIndex, candles.length - 1); i++) {
        const c = candles[i];
        lo = Math.min(lo, c[3]); hi = Math.max(hi, c[2]);
        vis.push(c);
      }
      if (!vis.length || hi <= lo) return;
      const rows = 24, rowSize = (hi - lo) / rows;
      const buckets = Array.from({ length: rows }, (_, k) => ({ letters: [], low: lo + k * rowSize, high: lo + (k + 1) * rowSize }));
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
      vis.forEach((c, idx) => {
        const ch = alphabet[Math.floor((idx * 26) / Math.max(1, vis.length)) % alphabet.length];
        for (let r = 0; r < rows; r++) {
          if (c[2] >= buckets[r].low && c[3] <= buckets[r].high) buckets[r].letters.push(ch);
        }
      });
      let pocIdx = 0, maxCount = 0, totalTpo = 0;
      buckets.forEach((b, r) => { totalTpo += b.letters.length; if (b.letters.length > maxCount) { maxCount = b.letters.length; pocIdx = r; } });
      if (!maxCount) return;
      // 70% Value Area around POC
      let vaCount = buckets[pocIdx].letters.length, vaLow = pocIdx, vaHigh = pocIdx;
      while (vaCount < totalTpo * 0.7 && (vaLow > 0 || vaHigh < rows - 1)) {
        const up = vaHigh < rows - 1 ? buckets[vaHigh + 1].letters.length : -1;
        const dn = vaLow > 0 ? buckets[vaLow - 1].letters.length : -1;
        if (up >= dn) { vaHigh++; vaCount += up; } else { vaLow--; vaCount += dn; }
      }
      ctx.save();
      ctx.font = 'bold 9px monospace';
      ctx.textBaseline = 'middle';
      let maxLetterW = 64;
      buckets.forEach((b, r) => {
        const y = chart.priceToY((b.low + b.high) / 2);
        if (y < 4 || y > chartH - 4 || !b.letters.length) return;
        const inVa = r >= vaLow && r <= vaHigh;
        const str = b.letters.slice(0, 14).join('');
        const w = Math.max(10, str.length * 6.2);
        if (w > maxLetterW) maxLetterW = w;
        ctx.fillStyle = r === pocIdx ? 'rgba(244,63,94,0.45)' : (inVa ? 'rgba(56,189,248,0.28)' : 'rgba(100,116,139,0.18)');
        ctx.fillRect(6, y - 5, w, 10);
        ctx.fillStyle = r === pocIdx ? '#fecdd3' : '#cbd5e1';
        ctx.textAlign = 'left';
        ctx.fillText(str, 8, y);
      });

      // Draw TPO Value Area (VAH / VAL) & POC horizontal guides + badges
      const lineRightX = Math.min(chartW - 6, Math.max(118, maxLetterW + 58));
      const drawTpoGuide = (bucketIdx, color, tag, dashed) => {
        const b = buckets[bucketIdx];
        if (!b) return;
        const y = Math.round(chart.priceToY((b.low + b.high) / 2));
        if (y < 6 || y > chartH - 6) return;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = dashed ? 1.1 : 1.5;
        if (dashed) ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(6, y);
        ctx.lineTo(lineRightX, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = color;
        ctx.fillRect(lineRightX - 46, y - 6.5, 46, 13);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, lineRightX - 23, y);
        ctx.restore();
      };
      drawTpoGuide(vaHigh, '#38bdf8', 'TPO VAH', true);
      drawTpoGuide(vaLow, '#f59e0b', 'TPO VAL', true);
      drawTpoGuide(pocIdx, '#f43f5e', 'TPO POC', false);
      ctx.restore();
    }

    function recordFootprintTick(chart, tsSec, price, qty, isBuyerMaker) {
      if (!chart || !Number.isFinite(price) || price <= 0 || !Number.isFinite(qty) || qty <= 0) return;
      const stepSec = Math.max(1, Math.round((Number(chart.timeframe) || 1) * 60));
      const barTs = (chart.tickBarsMode && chart.candles && chart.candles.length)
        ? chart.candles[chart.candles.length - 1][0]
        : Math.floor(tsSec / stepSec) * stepSec;
      if (!chart._footprintTicks) chart._footprintTicks = Object.create(null);
      let entry = chart._footprintTicks[barTs];
      if (!entry) {
        entry = { buy: 0, sell: 0, levels: Object.create(null) };
        chart._footprintTicks[barTs] = entry;
        const keys = Object.keys(chart._footprintTicks);
        if (keys.length > 250) {
          delete chart._footprintTicks[keys[0]];
        }
      }
      // In Binance aggTrade: m === true -> buyer is maker (seller aggressive -> Bid/Sell)
      if (isBuyerMaker) entry.sell += qty;
      else entry.buy += qty;
      const tickStep = price > 5000 ? 10 : (price > 500 ? 1 : (price > 50 ? 0.1 : (price > 1 ? 0.01 : 0.0005)));
      const pKey = (Math.round(price / tickStep) * tickStep).toFixed(price > 500 ? 0 : (price > 50 ? 1 : (price > 1 ? 2 : 4)));
      if (!entry.levels[pKey]) entry.levels[pKey] = { bid: 0, ask: 0, price: Number(pKey) };
      if (isBuyerMaker) entry.levels[pKey].bid += qty;
      else entry.levels[pKey].ask += qty;
    }

    function syncFootprintStream(chart) {
      if (!chart) return;
      if (chart._footprintWS) {
        try { chart._footprintWS.close(); } catch (e) {}
        chart._footprintWS = null;
      }
      if (!chart.indicators || !chart.indicators.footprint || chart.tickBarsMode) return;
      const rawSym = String(chart.symbol || '').toUpperCase().replace('/', '');
      const isBinance = (typeof isCryptoSymbol === 'function' ? isCryptoSymbol(rawSym) : /USDT$|BUSD$|BTC$/.test(rawSym))
        || rawSym.startsWith('BINANCE_');
      if (!isBinance || !rawSym) return;
      let wsBase = 'wss://stream.binance.com:9443/ws/';
      let wsSym = rawSym.toLowerCase();
      if (rawSym.startsWith('BINANCE_USDM:')) {
        wsBase = 'wss://fstream.binance.com/ws/';
        wsSym = rawSym.slice('BINANCE_USDM:'.length).toLowerCase();
      } else if (rawSym.startsWith('BINANCE_COINM:')) {
        wsBase = 'wss://dstream.binance.com/ws/';
        wsSym = rawSym.slice('BINANCE_COINM:'.length).toLowerCase();
      }
      try {
        const fpWs = new WebSocket(`${wsBase}${wsSym}@aggTrade`);
        chart._footprintWS = fpWs;
        fpWs.onmessage = (ev) => {
          try {
            if (!chart.indicators || !chart.indicators.footprint) return;
            const m = JSON.parse(ev.data);
            if (!m || m.e !== 'aggTrade') return;
            const px = parseFloat(m.p);
            const qty = parseFloat(m.q) || 0;
            const tsSec = Math.floor((Number(m.T) || Date.now()) / 1000);
            recordFootprintTick(chart, tsSec, px, qty, !!m.m);
          } catch (e) {}
        };
      } catch (e) {}
    }

    function renderVolumeFootprint(chart, ctx, candles, startIndex, endIndex, chartW, chartH, step) {
      ctx.save();
      const showCells = step >= 18;
      ctx.font = 'bold 8.5px monospace';
      const fpTicksMap = chart._footprintTicks || null;
      const fmtQty = (v) => {
        const av = Math.abs(v);
        if (av >= 1000000) return (v / 1000000).toFixed(1) + 'M';
        if (av >= 1000) return (v / 1000).toFixed(1) + 'K';
        return Math.round(v).toString();
      };

      const getBarFlow = (c) => {
        const tEntry = fpTicksMap && fpTicksMap[c[0]];
        if (tEntry && (tEntry.buy + tEntry.sell) > 0) {
          return { buyVol: tEntry.buy, sellVol: tEntry.sell, delta: tEntry.buy - tEntry.sell, isLiveTicks: true, tickEntry: tEntry };
        }
        const range = Math.max(1e-9, c[2] - c[3]);
        const closePos = Math.max(0, Math.min(1, (c[4] - c[3]) / range));
        const vol = c[5] || 0;
        const buyVol = vol * (0.25 + 0.5 * closePos);
        const sellVol = vol - buyVol;
        return { buyVol, sellVol, delta: buyVol - sellVol, isLiveTicks: false, tickEntry: null };
      };

      // Cumulative Delta up to startIndex - 1
      let cumDelta = 0;
      const safeStart = Math.max(0, startIndex);
      const safeEnd = Math.min(endIndex, candles.length - 1);
      for (let i = 0; i < safeStart; i++) {
        cumDelta += getBarFlow(candles[i]).delta;
      }

      for (let i = safeStart; i <= safeEnd; i++) {
        const c = candles[i];
        const xCenter = chartW - (endIndex - i + 0.5) * step;
        const range = Math.max(1e-9, c[2] - c[3]);
        const flow = getBarFlow(c);
        cumDelta += flow.delta;
        const yBot = chart.priceToY(c[3]);

        if (showCells) {
          const rows = 5;
          const cellRows = [];
          if (flow.tickEntry && flow.tickEntry.levels) {
            for (let r = 0; r < rows; r++) cellRows.push({ bPart: 0, sPart: 0, r });
            Object.values(flow.tickEntry.levels).forEach(lv => {
              let rIdx = Math.floor(((lv.price - c[3]) / range) * rows);
              if (rIdx < 0) rIdx = 0;
              if (rIdx >= rows) rIdx = rows - 1;
              cellRows[rIdx].sPart += lv.bid;
              cellRows[rIdx].bPart += lv.ask;
            });
          } else {
            for (let r = 0; r < rows; r++) {
              const wBuy = 0.72 + ((r % 2) * 0.42);
              const wSell = 0.72 + (((r + 1) % 2) * 0.42);
              cellRows.push({
                bPart: Math.round((flow.buyVol / rows) * wBuy),
                sPart: Math.round((flow.sellVol / rows) * wSell),
                r
              });
            }
          }

          let maxRowVol = -1, barPocRow = 0;
          cellRows.forEach((cr, idx) => {
            const tv = cr.bPart + cr.sPart;
            if (tv > maxRowVol) { maxRowVol = tv; barPocRow = idx; }
          });

          const cellW = Math.min(54, Math.max(32, step * 0.78));
          cellRows.forEach((cr, r) => {
            const pLvl = c[3] + ((r + 0.5) / rows) * range;
            const yLvl = chart.priceToY(pLvl);
            if (yLvl < 6 || yLvl > chartH - 28) return;
            const sInt = Math.round(cr.sPart);
            const bInt = Math.round(cr.bPart);
            const buyImb = bInt >= 2.8 * Math.max(1, sInt) && bInt > 0;
            const sellImb = sInt >= 2.8 * Math.max(1, bInt) && sInt > 0;
            ctx.fillStyle = buyImb ? 'rgba(16,185,129,0.42)'
              : sellImb ? 'rgba(244,63,94,0.42)'
              : (bInt >= sInt ? 'rgba(16,185,129,0.20)' : 'rgba(239,68,68,0.20)');
            ctx.fillRect(xCenter + 3, yLvl - 5.5, cellW, 11);
            if (r === barPocRow) {
              ctx.strokeStyle = '#eab308';
              ctx.lineWidth = 1.1;
              ctx.strokeRect(xCenter + 3, yLvl - 5.5, cellW, 11);
            }
            ctx.fillStyle = buyImb ? '#6ee7b7' : (sellImb ? '#fda4af' : '#e2e8f0');
            ctx.textAlign = 'left';
            ctx.fillText(`${fmtQty(sInt)}|${fmtQty(bInt)}`, xCenter + 5, yLvl + 3);
          });
        }

        // Net Delta & Cumulative Delta footer below candle
        if (yBot + 14 < chartH) {
          ctx.fillStyle = flow.delta >= 0 ? '#10b981' : '#f43f5e';
          ctx.textAlign = 'center';
          ctx.fillText((flow.delta >= 0 ? '+' : '') + fmtQty(flow.delta) + (flow.isLiveTicks ? '•' : ''), xCenter, yBot + 11);
          if (step >= 22 && yBot + 24 < chartH) {
            ctx.fillStyle = '#94a3b8';
            ctx.font = '7.5px monospace';
            ctx.fillText('Σ' + (cumDelta >= 0 ? '+' : '') + fmtQty(cumDelta), xCenter, yBot + 21);
            ctx.font = 'bold 8.5px monospace';
          }
        }
      }
      ctx.restore();
    }

    function formatPrice(val, sym) {
      if (val === undefined || val === null || isNaN(val)) return '--';
      const s = String(sym || '').toUpperCase();
      const isFxNonJpy = (s.endsWith('=X') || /^(EURUSD|GBPUSD|AUDUSD|USDCAD|USDCHF|NZDUSD|EURGBP)$/.test(s)) && !s.includes('JPY') && !s.includes('KRW');
      if (isFxNonJpy && Math.abs(val) < 200) {
        return val.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 5 });
      }
      if (Math.abs(val) > 0 && Math.abs(val) < 0.01) {
        return val.toLocaleString('en-US', { minimumFractionDigits: 6, maximumFractionDigits: 8 });
      }
      if (Math.abs(val) < 10) {
        return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
      }
      return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    const tzFormatterCache = {};
    function getTimezoneShortLabel(tz) {
      if (tz === 'Asia/Kolkata') return 'IST';
      if (tz === 'America/New_York') return 'NY';
      if (tz === 'Europe/London') return 'LDN';
      if (tz === 'Asia/Tokyo') return 'TYO';
      return 'UTC';
    }

    function formatTimestampParts(ts, tz = 'UTC') {
      const zone = tz || 'UTC';
      const d = new Date(ts * 1000);
      if (zone === 'UTC') {
        const pad = n => String(n).padStart(2, '0');
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return {
          month: months[d.getUTCMonth()],
          day: String(d.getUTCDate()),
          year: String(d.getUTCFullYear()),
          hours: pad(d.getUTCHours()),
          mins: pad(d.getUTCMinutes())
        };
      }
      if (!tzFormatterCache[zone]) {
        try {
          tzFormatterCache[zone] = new Intl.DateTimeFormat('en-US', {
            timeZone: zone,
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23'
          });
        } catch (e) {
          return formatTimestampParts(ts, 'UTC');
        }
      }
      const parts = tzFormatterCache[zone].formatToParts(d);
      const map = {};
      parts.forEach(p => { map[p.type] = p.value; });
      return {
        month: map.month || '',
        day: map.day || '',
        year: map.year || '',
        hours: (map.hour || '00').padStart(2, '0'),
        mins: (map.minute || '00').padStart(2, '0')
      };
    }

    const _tsPartsCache = new Map();
    function formatTimestampPartsCached(ts, tz) {
      const zone = tz || 'UTC';
      if (zone === 'UTC') return formatTimestampParts(ts, 'UTC');
      const key = zone + ':' + ts;
      let cached = _tsPartsCache.get(key);
      if (!cached) {
        cached = formatTimestampParts(ts, zone);
        if (_tsPartsCache.size > 12000) _tsPartsCache.clear();
        _tsPartsCache.set(key, cached);
      }
      return cached;
    }

    function pickCleanStepBars(rawBars, tfMinutes) {
      const niceBars = tfMinutes >= 1440
        ? [1, 2, 3, 5, 7, 10, 14, 21, 30, 60, 90]
        : [1, 2, 3, 4, 6, 8, 12, 15, 20, 24, 30, 48, 60, 72, 96, 144, 288];
      for (let i = 0; i < niceBars.length; i++) {
        if (niceBars[i] >= rawBars) return niceBars[i];
      }
      return Math.max(1, Math.round(rawBars));
    }

    function estimateAxisLabelWidth(label) {
      // Compact accurate pixel width estimate for 11px Roboto/Trebuchet time labels
      return Math.max(12, String(label).length * 6.4);
    }

    function buildTimeAxisTicks(candles, startIndex, endIndex, tfMinutes, chartW, step) {
      const tz = app.timezone || 'UTC';
      const candidates = [];
      const barSec = Math.max(60, (tfMinutes || 1) * 60);
      // Target minimum center-to-center spacing: ~44px when zoomed in so zooming reveals every candle cleanly
      const targetGapPx = step >= 34 ? 38 : 48;
      const rawInterval = Math.max(1, Math.ceil(targetGapPx / Math.max(0.01, step)));
      const cleanInterval = step >= 40 ? 1 : pickCleanStepBars(rawInterval, tfMinutes);

      // Zoom density gates (progressive reveal as user zooms in):
      // - On intraday: allow HH:MM whenever 1 day spans >= 72px (revealing down to every candle at max zoom)
      // - On daily+: allow Day numbers whenever 1 month spans >= 95px (otherwise show only Month/Year)
      const pxPerDay = (1440 / Math.max(1, tfMinutes)) * step;
      const pxPerMonth = pxPerDay * 30;
      const allowIntradayTime = tfMinutes < 1440 && pxPerDay >= 72;
      const allowDayNumbers = tfMinutes < 1440 || pxPerMonth >= 95;

      const barStride = Math.max(1, Math.floor((endIndex - startIndex) / Math.max(200, chartW)));
      for (let i = startIndex; i <= endIndex; i += barStride) {
        const x = Math.round(chartW - (endIndex - i + 0.5) * step);
        if (x < 16 || x > chartW - 16) continue;

        const ts = candles[i][0];
        const cur = formatTimestampPartsCached(ts, tz);
        const prev = i > 0 ? formatTimestampPartsCached(candles[i - 1][0], tz) : null;

        let priority = 0;
        let label = '';
        let kind = 'regular';

        if (prev && cur.year !== prev.year) {
          priority = 4;
          label = cur.year;
          kind = 'year';
        } else if (prev && cur.month !== prev.month) {
          priority = 3;
          label = cur.month;
          kind = 'month';
        } else if (prev && cur.day !== prev.day && tfMinutes < 1440) {
          priority = 2;
          label = cur.day;
          kind = 'day';
        } else {
          const barSlot = Math.round(ts / barSec);
          const isRegularTick = (cleanInterval === 1) || (barSlot % cleanInterval === 0);
          if (isRegularTick) {
            if (tfMinutes < 1440) {
              if (allowIntradayTime) {
                priority = 1;
                label = `${cur.hours}:${cur.mins}`;
                kind = 'time';
              }
            } else if (allowDayNumbers) {
              priority = 1;
              label = cur.day;
              kind = 'day';
            }
          }
        }

        if (priority > 0 && label) {
          candidates.push({ i, x, priority, label, kind, w: estimateAxisLabelWidth(label) });
        }
      }

      // Place higher-priority calendar boundaries first (Year > Month > Day > Regular)
      // using actual half-widths + 12px padding so zoomed-in candles show all times without overlap.
      const padPx = 12;
      const placed = [];
      for (const targetPrio of [4, 3, 2, 1]) {
        for (let k = 0; k < candidates.length; k++) {
          const c = candidates[k];
          if (c.priority !== targetPrio) continue;
          let overlaps = false;
          for (let p = 0; p < placed.length; p++) {
            const minRequired = (placed[p].w + c.w) * 0.5 + padPx;
            if (Math.abs(placed[p].x - c.x) < minRequired) {
              overlaps = true;
              break;
            }
          }
          if (!overlaps) placed.push(c);
        }
      }

      placed.sort((a, b) => a.x - b.x);
      return placed;
    }

    function formatTimestamp(ts, tfMinutes, isCrosshair = false) {
      if (!ts) return '';
      const { month, day, year, hours, mins } = formatTimestampPartsCached(ts, app.timezone || 'UTC');
      const hasIntradayTime = !(hours === '00' && mins === '00');

      if (isCrosshair) {
        if (hasIntradayTime && tfMinutes < 1440) {
          return `${day} ${month} ${year}  ${hours}:${mins}`;
        }
        return `${day} ${month} ${year}`;
      }

      if (tfMinutes >= 1440 || !hasIntradayTime) {
        return `${day} ${month} ${year}`;
      }
      return `${day} ${month} '${String(year).slice(-2)} ${hours}:${mins}`;
    }

    const DRAWINGS_STORAGE_KEY = 'chartview_drawings_v1';
    function loadAllDrawingsFromStorage() {
      try {
        const raw = localStorage.getItem(DRAWINGS_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') app.drawingsBySymbol = parsed;
      } catch (e) { }
    }

    function saveDrawingsForChart(chart) {
      if (!chart || !chart.symbol) return;
      if (!app.drawingsBySymbol) app.drawingsBySymbol = {};
      app.drawingsBySymbol[chart.symbol] = chart.drawings || [];
      try {
        localStorage.setItem(DRAWINGS_STORAGE_KEY, JSON.stringify(app.drawingsBySymbol));
      } catch (e) { }
      if (typeof scheduleCloudWorkspaceSync === 'function') scheduleCloudWorkspaceSync();
    }

    function loadDrawingsForChart(chart) {
      if (!chart || !chart.symbol) return;
      const saved = app.drawingsBySymbol && app.drawingsBySymbol[chart.symbol];
      chart.drawings = Array.isArray(saved) ? JSON.parse(JSON.stringify(saved)) : [];
      if (chart.candles && chart.candles.length > 0) {
        chart.rebindDrawings();
      }
    }

    function undoLastDrawing() {
      const chart = app.charts[app.activeChartIndex];
      if (!chart) return;
      if (chart.tempDrawing) {
        chart.tempDrawing = null;
        setActiveTool('cursor');
        chart.render();
        return;
      }
      if (app.lockDrawings) {
        if (typeof showBrokerToast === 'function') showBrokerToast('Drawings are locked — unlock first');
        return;
      }
      if (chart.drawings && chart.drawings.length > 0) {
        chart.drawings.pop();
        saveDrawingsForChart(chart);
        chart.render();
      }
    }

    function broadcastCrosshair(senderIndex, ts, price = null, sym = null) {
      app.charts.forEach(ch => {
        if (ch.index !== senderIndex && !ch.cellEl.classList.contains('hidden')) {
          ch.syncedTs = app.syncCrosshair ? ts : null;
          ch.syncedPrice = app.syncCrosshair ? price : null;
          ch.syncedSymbol = app.syncCrosshair ? sym : null;
          ch.render();
        }
      });
    }

    function setActiveChart(index) {
      app.activeChartIndex = index;
      document.querySelectorAll('.chart-cell').forEach((cell, idx) => {
        cell.classList.toggle('active', idx === index);
      });
      updateTopToolbarActiveChart();
    }

    function updateTopToolbarActiveChart() {
      const chart = app.charts[app.activeChartIndex];
      if (!chart) return;

      const symDrop = document.getElementById('symbolDropdown');
      const symTextEl = document.getElementById('activeSymbolText');
      const hasUploadedCsv = !!(app.uploadedCsvSymbols && app.uploadedCsvSymbols.size > 0);
      const isCsvSymbol = !!(chart.symbol && app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(chart.symbol));
      const displaySym = isCsvSymbol ? formatSymbol(chart.symbol) : '';

      if (symTextEl) symTextEl.innerText = displaySym;
      if (symDrop) symDrop.style.display = (hasUploadedCsv && displaySym) ? 'inline-block' : 'none';
      if (typeof window.renderTopTimeframeBar === 'function') {
        window.renderTopTimeframeBar();
      } else {
        document.querySelectorAll('#topTimeframeGroup .tv-btn[data-tf]').forEach(btn => {
          btn.classList.toggle('active', Math.abs(parseFloat(btn.dataset.tf) - chart.timeframe) < 0.002);
        });
      }

      const scaleBtn = document.getElementById('btnScaleMode');
      if (scaleBtn) {
        const lbl = chart.scaleMode === 'log' ? 'LOG' : (chart.scaleMode === 'percent' ? '%' : 'LIN');
        scaleBtn.textContent = `Scale: ${lbl}`;
        scaleBtn.classList.toggle('active', chart.scaleMode !== 'linear');
      }

      if (chart.symbol) {
        document.querySelectorAll('.wl-item').forEach(it => {
          it.classList.toggle('active', it.dataset.sym === chart.symbol);
        });
        if (app.mode === 'market' && typeof updateMarketTopbar === 'function') {
          updateMarketTopbar(chart.symbol, null);
        }
      }
    }

    function setLayout(mode, specificCellIndex = null) {
      const gridEl = document.getElementById('chartGridArea');

      // If user deliberately picked a different layout, clear any maximized from grid state
      if (mode !== '1') {
        app.prevLayout = null;
        app.maximizedCellIndex = -1;
      }

      app.layout = mode;
      gridEl.className = `chart-grid-area layout-${mode}`;

      document.querySelectorAll('.tv-layout-row').forEach(row => {
        row.classList.toggle('active', row.dataset.layout === mode);
      });

      const activeRow = document.querySelector(`.tv-layout-row[data-layout="${mode}"]`);
      if (activeRow) {
        const svg = activeRow.querySelector('svg');
        if (svg) document.getElementById('activeLayoutIcon').innerHTML = svg.outerHTML;
      }

      if (mode === '1' && specificCellIndex !== null && specificCellIndex >= 0) {
        // Show only this specific chart cell in layout-1 (maximized single-chart page)
        app.charts.forEach((ch, idx) => {
          ch.cellEl.classList.toggle('hidden', idx !== specificCellIndex);
        });
        setActiveChart(specificCellIndex);
      } else {
        const count = parseInt(mode, 10) || 1;
        app.charts.forEach((ch, idx) => {
          ch.cellEl.classList.toggle('hidden', idx >= count);
        });

        const isCsv = app.mode === 'csv';
        const symbols = isCsv
          ? Object.keys(app.datasets).filter(s => app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(s))
          : Object.keys(app.datasets);
        const activeChart = app.charts[app.activeChartIndex] || app.charts[0];
        const primarySym = (activeChart && activeChart.symbol) ? activeChart.symbol : (app.binanceCrypto || '^BSESN');
        const primaryTf = (activeChart && activeChart.timeframe) ? activeChart.timeframe : 15;

        // Smart multi-timeframe cascade presets when opening a grid layout
        const gridTfPresets = {
          2: [primaryTf, primaryTf >= 60 ? 1440 : (primaryTf >= 15 ? 60 : 15)],
          4: (primaryTf <= 1) ? [1, 5, 15, 60] : ((primaryTf <= 5) ? [5, 15, 60, 1440] : [15, 60, 240, 1440]),
          6: [1, 5, 15, 60, 240, 1440],
          8: [1, 3, 5, 15, 30, 60, 240, 1440]
        };
        const tfList = gridTfPresets[count] || null;

        for (let i = 0; i < count; i++) {
          const chart = app.charts[i];
          if (!chart) continue;

          // If this cell was individually customized by the user, keep its custom symbol; otherwise use primarySym
          const sym = (chart._userCustomSym && chart.symbol) ? chart.symbol : primarySym;
          chart.symbol = sym;
          chart.updateHeaderSymbol(sym);

          if (tfList && tfList[i] !== undefined && count > 1) {
            // Apply timeframe cascade if cell hasn't been individually customized by user
            if (!chart._userCustomTf) {
              chart.timeframe = (i === 0) ? primaryTf : tfList[i];
            }
          }
          if (chart.tfBadge) {
            chart.tfBadge.innerText = chart.formatTFLabel();
          }

          if (isCsv) {
            const csvSym = symbols.length > 0 ? symbols[i % symbols.length] : sym;
            chart.setSymbol(csvSym);
          } else {
            if (typeof loadMarketSymbol === 'function') {
              loadMarketSymbol(sym, chart.timeframe || 15, i);
            }
          }
        }
        if (count === 1) {
          setActiveChart(0);
        }
      }

      setTimeout(() => {
        app.charts.forEach(ch => {
          ch.resize();
          ch.updateFloatingNav();
        });
      }, 40);
      const drop = document.getElementById('layoutDropdown');
      if (drop) drop.classList.remove('open');
    }

    function toggleMaximizeCell(index) {
      if (app.charts[index]) {
        app.charts[index].toggleMaximize();
      }
    }

    function closeToolFlyouts() {
      document.querySelectorAll('.tool-slot.flyout-open').forEach(s => s.classList.remove('flyout-open'));
    }

    function openSlotFlyout(slot) {
      if (!slot) return;
      const wasOpen = slot.classList.contains('flyout-open');
      closeToolFlyouts();
      if (!wasOpen) {
        const flyout = slot.querySelector('.tool-flyout');
        const mainBtn = slot.querySelector('.tool-btn');
        if (flyout && mainBtn) {
          const rect = mainBtn.getBoundingClientRect();
          slot.classList.add('flyout-open');
          flyout.style.left = `${Math.round(rect.right + 10)}px`;
          const maxTop = Math.max(52, window.innerHeight - flyout.offsetHeight - 12);
          flyout.style.top = `${Math.min(Math.round(rect.top), maxTop)}px`;
        } else {
          slot.classList.add('flyout-open');
        }
      }
    }

    function setStayInDrawingMode(on) {
      app.stayInDrawingMode = !!on;
      const btn = document.getElementById('btnStayInDrawMode');
      if (btn) btn.classList.toggle('mode-on', app.stayInDrawingMode);
      if (typeof saveUserProfile === 'function') saveUserProfile();
    }

    function setLockDrawingsMode(on) {
      app.lockDrawings = !!on;
      const btn = document.getElementById('btnLockDrawings');
      const shackle = document.getElementById('lockShacklePath');
      if (btn) {
        btn.classList.toggle('mode-on', app.lockDrawings);
        btn.setAttribute('data-tip', app.lockDrawings ? 'Unlock All Drawings' : 'Lock All Drawing Tools');
      }
      if (shackle) {
        shackle.setAttribute('d', app.lockDrawings
          ? 'M10.5 13 V9.5 A3.5 3.5 0 0 1 17.5 9.5 V13'
          : 'M10.5 13 V9.5 A3.5 3.5 0 0 1 17.5 9.5');
      }
      if (typeof saveUserProfile === 'function') saveUserProfile();
    }

    function setHideDrawingsMode(on) {
      app.hideDrawings = !!on;
      const btn = document.getElementById('btnHideDrawings');
      const slash = document.getElementById('hideDrawingsSlash');
      if (btn) {
        btn.classList.toggle('mode-on', app.hideDrawings);
        btn.setAttribute('data-tip', app.hideDrawings ? 'Show All Drawings' : 'Hide All Drawings');
      }
      if (slash) slash.style.display = app.hideDrawings ? '' : 'none';
      app.charts.forEach(ch => ch.render());
      if (typeof saveUserProfile === 'function') saveUserProfile();
    }

    window.isCursorTool = (t) => t === 'cursor' || t === 'cursor_dot' || t === 'cursor_arrow';

    const TV_ICONS = {
      cursor: '<line x1="14" y1="4.5" x2="14" y2="11"/><line x1="14" y1="17" x2="14" y2="23.5"/><line x1="4.5" y1="14" x2="11" y2="14"/><line x1="17" y1="14" x2="23.5" y2="14"/>',
      cursor_dot: '<circle cx="14" cy="14" r="2.2" fill="currentColor" stroke="none"/>',
      cursor_arrow: '<polygon points="9,6 9,21 13.2,17.2 16,22.5 18.2,21.4 15.4,16 20.5,16"/>',
      trendline: '<line x1="8.5" y1="19.5" x2="19.5" y2="8.5"/><circle cx="7" cy="21" r="2"/><circle cx="21" cy="7" r="2"/>',
      ray: '<line x1="8" y1="20" x2="22" y2="6"/><circle cx="7" cy="21" r="2"/><circle cx="15.5" cy="12.5" r="2"/>',
      infoline: '<line x1="7" y1="20" x2="19" y2="8"/><circle cx="6" cy="21" r="1.8"/><rect x="14" y="14" width="8" height="6" rx="1"/>',
      extended: '<line x1="5" y1="23" x2="23" y2="5"/><circle cx="10.5" cy="17.5" r="1.8"/><circle cx="17.5" cy="10.5" r="1.8"/>',
      trendangle: '<line x1="7" y1="20" x2="21" y2="20"/><line x1="7" y1="20" x2="19" y2="8"/><path d="M12.5 20 A5.5 5.5 0 0 0 11 16"/>',
      hline: '<line x1="4" y1="14" x2="11.5" y2="14"/><line x1="16.5" y1="14" x2="24" y2="14"/><circle cx="14" cy="14" r="2"/>',
      hray: '<line x1="8" y1="14" x2="24" y2="14"/><circle cx="6.5" cy="14" r="2"/>',
      vline: '<line x1="14" y1="4" x2="14" y2="11.5"/><line x1="14" y1="16.5" x2="14" y2="24"/><circle cx="14" cy="14" r="2"/>',
      crossline: '<line x1="5" y1="14" x2="23" y2="14"/><line x1="14" y1="5" x2="14" y2="23"/><circle cx="14" cy="14" r="2"/>',
      channel: '<line x1="6" y1="15" x2="18" y2="6"/><line x1="10" y1="22" x2="22" y2="13"/><circle cx="10" cy="12" r="1.7"/><circle cx="16" cy="17.5" r="1.7"/>',
      regression: '<line x1="6" y1="19" x2="22" y2="9"/><line x1="6" y1="14" x2="22" y2="4" stroke-dasharray="2 2"/><line x1="6" y1="24" x2="22" y2="14" stroke-dasharray="2 2"/>',
      flatchannel: '<line x1="6" y1="20" x2="22" y2="20"/><line x1="6" y1="16" x2="22" y2="7"/><circle cx="8" cy="20" r="1.6"/><circle cx="20" cy="8" r="1.6"/>',
      disjoint: '<line x1="6" y1="12" x2="22" y2="7"/><line x1="6" y1="16" x2="22" y2="21"/><circle cx="8" cy="11.5" r="1.6"/><circle cx="20" cy="20.5" r="1.6"/>',
      pitchfork: '<line x1="6" y1="22" x2="22" y2="6"/><line x1="8" y1="14" x2="19" y2="3"/><line x1="11" y1="23" x2="22" y2="12"/><circle cx="6" cy="22" r="1.6"/>',
      schiff: '<line x1="6" y1="21" x2="22" y2="21"/><line x1="9" y1="15" x2="20" y2="6"/><line x1="13" y1="19" x2="23" y2="10"/><circle cx="6" cy="21" r="1.6"/>',
      modschiff: '<line x1="6" y1="21" x2="21" y2="21"/><line x1="10" y1="16" x2="22" y2="6"/><line x1="14" y1="21" x2="24" y2="12"/>',
      insidepitchfork: '<line x1="6" y1="21" x2="22" y2="21"/><line x1="9" y1="17" x2="15" y2="6"/><line x1="14" y1="19" x2="20" y2="8"/>',
      fib: '<line x1="5" y1="7" x2="23" y2="7"/><line x1="5" y1="11.5" x2="23" y2="11.5"/><line x1="5" y1="16" x2="23" y2="16"/><line x1="5" y1="20.5" x2="23" y2="20.5"/><circle cx="18" cy="11.5" r="1.8"/><circle cx="9" cy="20.5" r="1.8"/>',
      fibext: '<polyline points="6,19 12,10 17,15"/><line x1="6" y1="22" x2="22" y2="22"/><line x1="6" y1="15" x2="22" y2="15"/><line x1="6" y1="8" x2="22" y2="8"/>',
      fibchannel: '<line x1="6" y1="14" x2="20" y2="6"/><line x1="7" y1="18" x2="21" y2="10"/><line x1="8" y1="22" x2="22" y2="14"/>',
      fibtime: '<line x1="7" y1="5" x2="7" y2="23"/><line x1="11" y1="5" x2="11" y2="23"/><line x1="16" y1="5" x2="16" y2="23"/><line x1="22" y1="5" x2="22" y2="23"/>',
      fibfan: '<line x1="6" y1="21" x2="22" y2="7"/><line x1="6" y1="21" x2="22" y2="13"/><line x1="6" y1="21" x2="22" y2="19"/><rect x="6" y="7" width="16" height="14" stroke-dasharray="2 2"/>',
      trendfibtime: '<polyline points="6,17 10,21 15,15"/><line x1="15" y1="5" x2="15" y2="23"/><line x1="19" y1="5" x2="19" y2="23"/><line x1="23" y1="5" x2="23" y2="23"/>',
      fibcircles: '<circle cx="14" cy="14" r="3"/><circle cx="14" cy="14" r="6"/><circle cx="14" cy="14" r="9.5"/>',
      fibspiral: '<path d="M14 14 A2 2 0 0 1 16 12 A4 4 0 0 1 20 16 A6.5 6.5 0 0 1 7.5 16 A9 9 0 0 1 22 9"/>',
      fibarcs: '<path d="M7 9 A7 7 0 0 0 21 9"/><path d="M10 9 A4 4 0 0 0 18 9"/><line x1="6" y1="9" x2="22" y2="9"/>',
      fibwedge: '<line x1="7" y1="21" x2="22" y2="21"/><line x1="7" y1="21" x2="7" y2="6"/><path d="M7 10 A11 11 0 0 1 18 21"/><path d="M7 14 A7 7 0 0 1 14 21"/>',
      pitchfan: '<line x1="6" y1="21" x2="20" y2="7"/><line x1="6" y1="21" x2="22" y2="12"/><line x1="6" y1="21" x2="14" y2="5"/>',
      gannbox: '<rect x="6" y="6" width="16" height="16"/><line x1="11.3" y1="6" x2="11.3" y2="22"/><line x1="16.6" y1="6" x2="16.6" y2="22"/><line x1="6" y1="11.3" x2="22" y2="11.3"/><line x1="6" y1="16.6" x2="22" y2="16.6"/>',
      gannsquarefixed: '<rect x="6" y="6" width="16" height="16"/><line x1="6" y1="22" x2="22" y2="6"/><line x1="6" y1="22" x2="22" y2="14"/><line x1="6" y1="22" x2="14" y2="6"/><circle cx="14" cy="14" r="8"/>',
      gannsquare: '<rect x="6" y="6" width="16" height="16"/><line x1="6" y1="6" x2="22" y2="22"/><line x1="6" y1="22" x2="22" y2="6"/><line x1="14" y1="6" x2="14" y2="22"/><line x1="6" y1="14" x2="22" y2="14"/>',
      gannfan: '<line x1="6" y1="21" x2="22" y2="21"/><line x1="6" y1="21" x2="22" y2="6"/><line x1="6" y1="21" x2="22" y2="13"/><line x1="6" y1="21" x2="14" y2="6"/>',
      pattern: '<polyline points="6,19 9.5,8 13,14 19,9.5 21,19.5"/><circle cx="6" cy="19" r="1.6"/><circle cx="9.5" cy="8" r="1.6"/><circle cx="13" cy="14" r="1.6"/><circle cx="19" cy="9.5" r="1.6"/><circle cx="21" cy="19.5" r="1.6"/>',
      cypher: '<polyline points="6,18 10,8 14,15 18,7 22,19"/><line x1="6" y1="18" x2="22" y2="19" stroke-dasharray="2 2"/>',
      headshoulders: '<polyline points="5,20 8,14 10,18 14,7 18,18 20,14 23,20"/><line x1="6" y1="18" x2="22" y2="18" stroke-dasharray="2 2"/>',
      abcd: '<polyline points="6,19 11,9 16,17 22,8"/><circle cx="6" cy="19" r="1.6"/><circle cx="22" cy="8" r="1.6"/>',
      trianglepattern: '<polygon points="6,19 14,7 22,17"/><line x1="6" y1="19" x2="17" y2="11"/>',
      threedrives: '<polyline points="5,20 8,12 11,17 14,9 17,15 20,6 23,13"/>',
      elliott12345: '<polyline points="5,20 9,14 12,17 16,9 19,13 23,6"/>',
      elliottabc: '<polyline points="6,18 11,9 16,15 21,7"/>',
      elliottabcde: '<polyline points="5,18 9,9 13,17 17,11 21,15 24,12"/>',
      elliottwxy: '<polyline points="6,19 11,10 16,16 22,8"/>',
      elliottwxyxz: '<polyline points="5,18 8.5,11 12,16 16,9 19.5,14 23,8"/>',
      cycliclines: '<line x1="7" y1="6" x2="7" y2="22"/><line x1="11.5" y1="6" x2="11.5" y2="22"/><line x1="16" y1="6" x2="16" y2="22"/><line x1="20.5" y1="6" x2="20.5" y2="22"/><circle cx="7" cy="14" r="1.6"/><circle cx="11.5" cy="14" r="1.6"/>',
      timecycles: '<path d="M5 17 A4.5 4.5 0 0 1 14 17 A4.5 4.5 0 0 1 23 17"/><circle cx="9.5" cy="18" r="1.5"/><circle cx="18.5" cy="18" r="1.5"/>',
      sineline: '<path d="M5 14 Q9.5 6 14 14 T23 14"/><circle cx="8" cy="10" r="1.6"/><circle cx="20" cy="18" r="1.6"/>',
      long: '<circle cx="7.5" cy="7" r="1.8"/><line x1="9.5" y1="7" x2="22.5" y2="7"/><line x1="7.5" y1="15" x2="22" y2="15"/><circle cx="7.5" cy="21" r="1.8"/><line x1="9.5" y1="21" x2="22.5" y2="21"/>',
      short: '<circle cx="7.5" cy="7" r="1.8"/><line x1="9.5" y1="7" x2="22.5" y2="7"/><line x1="7.5" y1="12" x2="22" y2="12"/><circle cx="7.5" cy="21" r="1.8"/><line x1="9.5" y1="21" x2="22.5" y2="21"/>',
      forecast: '<line x1="6" y1="19" x2="20" y2="9" stroke-dasharray="2 2"/><circle cx="6" cy="19" r="1.8"/><circle cx="20" cy="9" r="1.8"/>',
      barspattern: '<line x1="8" y1="10" x2="8" y2="20"/><line x1="12" y1="7" x2="12" y2="18"/><line x1="16" y1="11" x2="16" y2="21"/><line x1="20" y1="8" x2="20" y2="17"/>',
      ghostfeed: '<polyline points="5,18 9,15 12,17 16,11 19,13 23,8"/><line x1="16" y1="8" x2="16" y2="14"/><line x1="19" y1="10" x2="19" y2="16"/>',
      projection: '<path d="M7 20 V7 A13 13 0 0 1 20 20 Z"/><circle cx="7" cy="20" r="1.6"/>',
      avwap: '<line x1="6" y1="6" x2="6" y2="22"/><path d="M6 17 Q14 15 22 9"/><circle cx="6" cy="17" r="1.8"/>',
      frvp: '<line x1="8" y1="6" x2="8" y2="22"/><line x1="20" y1="6" x2="20" y2="22"/><rect x="8" y="9" width="7" height="2.5"/><rect x="8" y="13" width="10" height="2.5"/><rect x="8" y="17" width="5" height="2.5"/>',
      pricerange: '<line x1="8" y1="7" x2="20" y2="7"/><line x1="8" y1="21" x2="20" y2="21"/><line x1="14" y1="7" x2="14" y2="21"/>',
      daterange: '<line x1="7" y1="8" x2="7" y2="20"/><line x1="21" y1="8" x2="21" y2="20"/><line x1="7" y1="14" x2="21" y2="14"/>',
      pricedaterange: '<rect x="7" y="7" width="14" height="14"/><line x1="14" y1="7" x2="14" y2="21"/><line x1="7" y1="14" x2="21" y2="14"/>',
      brush: '<path d="M6.8 20.6 C9.6 21 12.8 19.7 13.4 17.1 C13.9 15 12.3 13.5 10.5 14 C8.4 14.5 7.9 18.1 6.8 20.6 Z"/><path d="M13.6 12.4 L21.4 7.5"/>',
      highlighter: '<polygon points="8,19 11,22 21,12 18,9"/><line x1="6" y1="22" x2="10" y2="22"/>',
      arrowmarker: '<line x1="7" y1="21" x2="20" y2="8"/><polygon points="21,7 14,9 19,14"/>',
      arrow: '<line x1="7" y1="21" x2="20" y2="8"/><polyline points="14,8 20,8 20,14"/>',
      arrowup: '<polygon points="14,6 20,13 16.5,13 16.5,21 11.5,21 11.5,13 8,13"/>',
      arrowdown: '<polygon points="14,22 20,15 16.5,15 16.5,7 11.5,7 11.5,15 8,15"/>',
      arrowleft: '<polygon points="6,14 13,8 13,11.5 21,11.5 21,16.5 13,16.5 13,20"/>',
      arrowright: '<polygon points="22,14 15,8 15,11.5 7,11.5 7,16.5 15,16.5 15,20"/>',
      rect: '<rect x="6" y="7.5" width="16" height="13" rx="1"/>',
      rotatedrect: '<polygon points="14,5 23,14 14,23 5,14"/>',
      path: '<polyline points="6,19 10,12 15,16 21,8"/><polyline points="17,8 21,8 21,12"/>',
      circle: '<circle cx="14" cy="14" r="8"/><circle cx="14" cy="14" r="1.4" fill="currentColor"/>',
      ellipse: '<ellipse cx="14" cy="14" rx="9" ry="5.5"/>',
      polyline: '<polygon points="8,9 18,7 22,15 15,21 7,18"/>',
      triangle: '<polygon points="14,6 6,21 22,21"/>',
      arc: '<path d="M6 20 Q10 8 22 10"/><line x1="6" y1="20" x2="22" y2="10" stroke-dasharray="2 2"/>',
      curve: '<path d="M6 20 Q11 6 22 11"/><circle cx="6" cy="20" r="1.6"/><circle cx="22" cy="11" r="1.6"/>',
      doublecurve: '<path d="M6 19 C9 6, 19 22, 22 9"/>',
      text: '<path d="M7.5 8.8 V6.5 H20.5 V8.8"/><line x1="14" y1="6.5" x2="14" y2="21.5"/><line x1="11" y1="21.5" x2="17" y2="21.5"/>',
      anchoredtext: '<path d="M7 8 V6 H17 V8"/><line x1="12" y1="6" x2="12" y2="18"/><circle cx="20" cy="19" r="2.2"/><line x1="20" y1="14" x2="20" y2="17"/>',
      note: '<rect x="6" y="6" width="16" height="12" rx="1.5"/><line x1="14" y1="18" x2="14" y2="22"/><circle cx="14" cy="22" r="1.2"/>',
      pricenote: '<rect x="6" y="6" width="16" height="12" rx="1.5"/><text x="14" y="15" font-size="9" text-anchor="middle" fill="currentColor" stroke="none">$</text><line x1="14" y1="18" x2="14" y2="22"/>',
      pin: '<path d="M14 22 C14 22 8 15.5 8 11 A6 6 0 0 1 20 11 C20 15.5 14 22 14 22 Z"/><circle cx="14" cy="11" r="2"/>',
      table: '<rect x="6" y="7" width="16" height="14" rx="1"/><line x1="6" y1="12" x2="22" y2="12"/><line x1="6" y1="16.5" x2="22" y2="16.5"/><line x1="11.5" y1="7" x2="11.5" y2="21"/>',
      callout: '<path d="M6 7 H22 V17 H12 L8 21 V17 H6 Z"/>',
      comment: '<rect x="6" y="8" width="16" height="11" rx="5.5"/>',
      pricelabel: '<path d="M7 9 H21 V17 H7 Z"/><line x1="7" y1="17" x2="7" y2="22"/>',
      signpost: '<circle cx="14" cy="11" r="6"/><line x1="14" y1="17" x2="14" y2="23"/>',
      flagmark: '<line x1="8" y1="6" x2="8" y2="22"/><polygon points="8,7 21,7 17,11.5 21,16 8,16"/>'
    };

    window.TV_DRAWING_TOOLS = [
      // Group 1: Cursors
      { group: 'cursor', section: '', id: 'cursor', name: 'Cross', kbd: 'V', clickMode: 'cursor' },
      { group: 'cursor', section: '', id: 'cursor_dot', name: 'Dot', kbd: '', clickMode: 'cursor' },
      { group: 'cursor', section: '', id: 'cursor_arrow', name: 'Arrow', kbd: '', clickMode: 'cursor' },
      // Group 2: Lines, Channels, Pitchforks
      { group: 'trendline', section: 'LINES', id: 'trendline', name: 'Trend Line', kbd: 'T', clickMode: 'two' },
      { group: 'trendline', section: 'LINES', id: 'ray', name: 'Ray', kbd: '', clickMode: 'two' },
      { group: 'trendline', section: 'LINES', id: 'infoline', name: 'Info Line', kbd: '', clickMode: 'two' },
      { group: 'trendline', section: 'LINES', id: 'extended', name: 'Extended Line', kbd: '', clickMode: 'two' },
      { group: 'trendline', section: 'LINES', id: 'trendangle', name: 'Trend Angle', kbd: '', clickMode: 'two' },
      { group: 'trendline', section: 'LINES', id: 'hline', name: 'Horizontal Line', kbd: 'H', clickMode: 'single' },
      { group: 'trendline', section: 'LINES', id: 'hray', name: 'Horizontal Ray', kbd: '', clickMode: 'two' },
      { group: 'trendline', section: 'LINES', id: 'vline', name: 'Vertical Line', kbd: 'I', clickMode: 'single' },
      { group: 'trendline', section: 'LINES', id: 'crossline', name: 'Cross Line', kbd: '', clickMode: 'single' },
      { group: 'trendline', section: 'CHANNELS', id: 'channel', name: 'Parallel Channel', kbd: '', clickMode: 'two' },
      { group: 'trendline', section: 'CHANNELS', id: 'regression', name: 'Regression Trend', kbd: '', clickMode: 'two' },
      { group: 'trendline', section: 'CHANNELS', id: 'flatchannel', name: 'Flat Top/Bottom', kbd: '', clickMode: 'two' },
      { group: 'trendline', section: 'CHANNELS', id: 'disjoint', name: 'Disjoint Channel', kbd: '', clickMode: 'two' },
      { group: 'trendline', section: 'PITCHFORKS', id: 'pitchfork', name: 'Pitchfork', kbd: '', clickMode: 'multi3' },
      { group: 'trendline', section: 'PITCHFORKS', id: 'schiff', name: 'Schiff Pitchfork', kbd: '', clickMode: 'multi3' },
      { group: 'trendline', section: 'PITCHFORKS', id: 'modschiff', name: 'Modified Schiff Pitchfork', kbd: '', clickMode: 'multi3' },
      { group: 'trendline', section: 'PITCHFORKS', id: 'insidepitchfork', name: 'Inside Pitchfork', kbd: '', clickMode: 'multi3' },
      // Group 3: Fibonacci & Gann
      { group: 'fib', section: 'FIBONACCI', id: 'fib', name: 'Fib Retracement', kbd: 'F', clickMode: 'two' },
      { group: 'fib', section: 'FIBONACCI', id: 'fibext', name: 'Trend-Based Fib Extension', kbd: '', clickMode: 'two' },
      { group: 'fib', section: 'FIBONACCI', id: 'fibchannel', name: 'Fib Channel', kbd: '', clickMode: 'two' },
      { group: 'fib', section: 'FIBONACCI', id: 'fibtime', name: 'Fib Time Zone', kbd: '', clickMode: 'two' },
      { group: 'fib', section: 'FIBONACCI', id: 'fibfan', name: 'Fib Speed Resistance Fan', kbd: '', clickMode: 'two' },
      { group: 'fib', section: 'FIBONACCI', id: 'trendfibtime', name: 'Trend-Based Fib Time', kbd: '', clickMode: 'two' },
      { group: 'fib', section: 'FIBONACCI', id: 'fibcircles', name: 'Fib Circles', kbd: '', clickMode: 'two' },
      { group: 'fib', section: 'FIBONACCI', id: 'fibspiral', name: 'Fib Spiral', kbd: '', clickMode: 'two' },
      { group: 'fib', section: 'FIBONACCI', id: 'fibarcs', name: 'Fib Speed Resistance Arcs', kbd: '', clickMode: 'two' },
      { group: 'fib', section: 'FIBONACCI', id: 'fibwedge', name: 'Fib Wedge', kbd: '', clickMode: 'two' },
      { group: 'fib', section: 'FIBONACCI', id: 'pitchfan', name: 'Pitchfan', kbd: '', clickMode: 'two' },
      { group: 'fib', section: 'GANN', id: 'gannbox', name: 'Gann Box', kbd: '', clickMode: 'two' },
      { group: 'fib', section: 'GANN', id: 'gannsquarefixed', name: 'Gann Square Fixed', kbd: '', clickMode: 'two' },
      { group: 'fib', section: 'GANN', id: 'gannsquare', name: 'Gann Square', kbd: '', clickMode: 'two' },
      { group: 'fib', section: 'GANN', id: 'gannfan', name: 'Gann Fan', kbd: '', clickMode: 'two' },
      // Group 4: Patterns, Elliott Waves, Cycles
      { group: 'pattern', section: 'PATTERNS', id: 'pattern', name: 'XABCD Pattern', kbd: 'P', clickMode: 'multi5' },
      { group: 'pattern', section: 'PATTERNS', id: 'cypher', name: 'Cypher Pattern', kbd: '', clickMode: 'multi5' },
      { group: 'pattern', section: 'PATTERNS', id: 'headshoulders', name: 'Head and Shoulders', kbd: '', clickMode: 'multi6' },
      { group: 'pattern', section: 'PATTERNS', id: 'abcd', name: 'ABCD Pattern', kbd: '', clickMode: 'multi4' },
      { group: 'pattern', section: 'PATTERNS', id: 'trianglepattern', name: 'Triangle Pattern', kbd: '', clickMode: 'multi4' },
      { group: 'pattern', section: 'PATTERNS', id: 'threedrives', name: 'Three Drives Pattern', kbd: '', clickMode: 'multi6' },
      { group: 'pattern', section: 'ELLIOTT WAVES', id: 'elliott12345', name: 'Elliott Impulse Wave (12345)', kbd: '', clickMode: 'multi5' },
      { group: 'pattern', section: 'ELLIOTT WAVES', id: 'elliottabc', name: 'Elliott Correction Wave (ABC)', kbd: '', clickMode: 'multi4' },
      { group: 'pattern', section: 'ELLIOTT WAVES', id: 'elliottabcde', name: 'Elliott Triangle Wave (ABCDE)', kbd: '', clickMode: 'multi6' },
      { group: 'pattern', section: 'ELLIOTT WAVES', id: 'elliottwxy', name: 'Elliott Double Combo Wave (WXY)', kbd: '', clickMode: 'multi4' },
      { group: 'pattern', section: 'ELLIOTT WAVES', id: 'elliottwxyxz', name: 'Elliott Triple Combo Wave (WXYXZ)', kbd: '', clickMode: 'multi6' },
      { group: 'pattern', section: 'CYCLES', id: 'cycliclines', name: 'Cyclic Lines', kbd: '', clickMode: 'two' },
      { group: 'pattern', section: 'CYCLES', id: 'timecycles', name: 'Time Cycles', kbd: '', clickMode: 'two' },
      { group: 'pattern', section: 'CYCLES', id: 'sineline', name: 'Sine Line', kbd: '', clickMode: 'two' },
      // Group 5: Projection, Volume-Based, Measurer
      { group: 'projection', section: 'PROJECTION', id: 'long', name: 'Long Position', kbd: 'L', clickMode: 'two' },
      { group: 'projection', section: 'PROJECTION', id: 'short', name: 'Short Position', kbd: 'S', clickMode: 'two' },
      { group: 'projection', section: 'PROJECTION', id: 'forecast', name: 'Forecast', kbd: '', clickMode: 'two' },
      { group: 'projection', section: 'PROJECTION', id: 'barspattern', name: 'Bars Pattern', kbd: '', clickMode: 'two' },
      { group: 'projection', section: 'PROJECTION', id: 'ghostfeed', name: 'Ghost Feed', kbd: '', clickMode: 'two' },
      { group: 'projection', section: 'PROJECTION', id: 'projection', name: 'Projection', kbd: '', clickMode: 'two' },
      { group: 'projection', section: 'VOLUME-BASED', id: 'avwap', name: 'Anchored VWAP', kbd: '', clickMode: 'single' },
      { group: 'projection', section: 'VOLUME-BASED', id: 'frvp', name: 'Fixed Range Volume Profile', kbd: '', clickMode: 'two' },
      { group: 'projection', section: 'MEASURER', id: 'pricerange', name: 'Price Range', kbd: '', clickMode: 'two' },
      { group: 'projection', section: 'MEASURER', id: 'daterange', name: 'Date Range', kbd: '', clickMode: 'two' },
      { group: 'projection', section: 'MEASURER', id: 'pricedaterange', name: 'Date and Price Range', kbd: '', clickMode: 'two' },
      // Group 6: Brushes, Arrows, Shapes
      { group: 'brush', section: 'BRUSHES', id: 'brush', name: 'Brush', kbd: 'B', clickMode: 'brush' },
      { group: 'brush', section: 'BRUSHES', id: 'highlighter', name: 'Highlighter', kbd: '', clickMode: 'brush' },
      { group: 'brush', section: 'ARROWS', id: 'arrowmarker', name: 'Arrow Marker', kbd: '', clickMode: 'two' },
      { group: 'brush', section: 'ARROWS', id: 'arrow', name: 'Arrow', kbd: '', clickMode: 'two' },
      { group: 'brush', section: 'ARROWS', id: 'arrowup', name: 'Arrow Mark Up', kbd: '', clickMode: 'single' },
      { group: 'brush', section: 'ARROWS', id: 'arrowdown', name: 'Arrow Mark Down', kbd: '', clickMode: 'single' },
      { group: 'brush', section: 'ARROWS', id: 'arrowleft', name: 'Arrow Mark Left', kbd: '', clickMode: 'single' },
      { group: 'brush', section: 'ARROWS', id: 'arrowright', name: 'Arrow Mark Right', kbd: '', clickMode: 'single' },
      { group: 'brush', section: 'SHAPES', id: 'rect', name: 'Rectangle', kbd: 'R', clickMode: 'two' },
      { group: 'brush', section: 'SHAPES', id: 'rotatedrect', name: 'Rotated Rectangle', kbd: '', clickMode: 'two' },
      { group: 'brush', section: 'SHAPES', id: 'path', name: 'Path', kbd: '', clickMode: 'poly' },
      { group: 'brush', section: 'SHAPES', id: 'circle', name: 'Circle', kbd: '', clickMode: 'two' },
      { group: 'brush', section: 'SHAPES', id: 'ellipse', name: 'Ellipse', kbd: '', clickMode: 'two' },
      { group: 'brush', section: 'SHAPES', id: 'polyline', name: 'Polyline', kbd: '', clickMode: 'poly' },
      { group: 'brush', section: 'SHAPES', id: 'triangle', name: 'Triangle', kbd: '', clickMode: 'multi3' },
      { group: 'brush', section: 'SHAPES', id: 'arc', name: 'Arc', kbd: '', clickMode: 'two' },
      { group: 'brush', section: 'SHAPES', id: 'curve', name: 'Curve', kbd: '', clickMode: 'multi3' },
      { group: 'brush', section: 'SHAPES', id: 'doublecurve', name: 'Double Curve', kbd: '', clickMode: 'two' },
      // Group 7: Text & Notes
      { group: 'text', section: 'TEXT & NOTES', id: 'text', name: 'Text', kbd: 'N', clickMode: 'text' },
      { group: 'text', section: 'TEXT & NOTES', id: 'anchoredtext', name: 'Anchored Text', kbd: '', clickMode: 'text' },
      { group: 'text', section: 'TEXT & NOTES', id: 'note', name: 'Note', kbd: '', clickMode: 'text' },
      { group: 'text', section: 'TEXT & NOTES', id: 'pricenote', name: 'Price Note', kbd: '', clickMode: 'text' },
      { group: 'text', section: 'TEXT & NOTES', id: 'pin', name: 'Pin', kbd: '', clickMode: 'single' },
      { group: 'text', section: 'TEXT & NOTES', id: 'table', name: 'Table', kbd: '', clickMode: 'two' },
      { group: 'text', section: 'TEXT & NOTES', id: 'callout', name: 'Callout', kbd: '', clickMode: 'text' },
      { group: 'text', section: 'TEXT & NOTES', id: 'comment', name: 'Comment', kbd: '', clickMode: 'text' },
      { group: 'text', section: 'TEXT & NOTES', id: 'pricelabel', name: 'Price Label', kbd: '', clickMode: 'single' },
      { group: 'text', section: 'TEXT & NOTES', id: 'signpost', name: 'Signpost', kbd: '', clickMode: 'text' },
      { group: 'text', section: 'TEXT & NOTES', id: 'flagmark', name: 'Flag Mark', kbd: '', clickMode: 'single' }
    ];

    window.TV_TOOL_MAP = {};
    window.TV_DRAWING_TOOLS.forEach(t => { window.TV_TOOL_MAP[t.id] = t; });

    function initTradingViewToolFlyouts() {
      document.querySelectorAll('.tool-flyout[data-flyout-group]').forEach(fly => {
        const g = fly.dataset.flyoutGroup;
        const items = window.TV_DRAWING_TOOLS.filter(t => t.group === g);
        let html = '';
        let prevSec = null;
        items.forEach((it, idx) => {
          if (it.section && it.section !== prevSec) {
            if (idx > 0) html += '<div class="tool-flyout-sep"></div>';
            html += `<div class="tool-flyout-title">${it.section}</div>`;
            prevSec = it.section;
          }
          const svgInner = TV_ICONS[it.id] || TV_ICONS.trendline;
          html += `<button type="button" class="tool-flyout-item" data-tool="${it.id}">` +
            `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${svgInner}</svg>` +
            `<span>${it.name}</span>` +
            `</button>`;
        });
        fly.innerHTML = html;
      });
    }
    initTradingViewToolFlyouts();

    function setActiveTool(tool) {
      app.activeTool = tool;
      if (isCursorTool(tool)) app.activeCursorTool = tool;
      const meta = window.TV_TOOL_MAP[tool];
      const targetGroup = meta ? meta.group : tool;

      document.querySelectorAll('.drawing-sidebar .tool-slot').forEach(slot => {
        const mainBtn = slot.querySelector('.tool-btn[data-tool]');
        if (!mainBtn) return;
        const isGroupMatch = slot.dataset.group === targetGroup || mainBtn.dataset.tool === tool;
        mainBtn.classList.toggle('active', isGroupMatch);
        if (isGroupMatch && meta) {
          slot.dataset.lastTool = tool;
          mainBtn.dataset.tool = tool;
          mainBtn.setAttribute('data-tip', meta.name + (meta.kbd ? ` (${meta.kbd})` : ''));
          const svgEl = mainBtn.querySelector('svg');
          if (svgEl && TV_ICONS[tool]) svgEl.innerHTML = TV_ICONS[tool];
        }
      });

      document.querySelectorAll('.tool-flyout-item[data-tool]').forEach(item => {
        item.classList.toggle('active', item.dataset.tool === tool);
      });
    }

    // --- Universal Robust CSV Parser ---
    function parseUniversalCSV(text, filename) {
      const lines = text.trim().split(/\r?\n/);
      if (lines.length < 2) throw new Error('File has too few lines');

      // Detect delimiter
      const firstLine = lines[0];
      const tabs = (firstLine.match(/\t/g) || []).length;
      const commas = (firstLine.match(/,/g) || []).length;
      const semis = (firstLine.match(/;/g) || []).length;
      let delim = ',';
      if (tabs > commas && tabs > semis) delim = '\t';
      else if (semis > commas) delim = ';';

      const rawHeaders = firstLine.split(delim).map(h => h.trim().toLowerCase().replace(/[<>\"']/g, ''));

      let dateIdx = -1, timeIdx = -1, openIdx = -1, highIdx = -1, lowIdx = -1, closeIdx = -1, volIdx = -1;

      rawHeaders.forEach((h, i) => {
        if ((h === 'date' || h === 'datetime' || h === 'timestamp') && dateIdx === -1) dateIdx = i;
        else if (h === 'time' && dateIdx === -1) dateIdx = i;
        else if (h === 'time') timeIdx = i;
        else if (h === 'open' || h === 'o') openIdx = i;
        else if (h === 'high' || h === 'h') highIdx = i;
        else if (h === 'low' || h === 'l') lowIdx = i;
        else if (h === 'close' || h === 'c') closeIdx = i;
        else if (h === 'vol' || h === 'volume' || h === 'tickvol') volIdx = i;
      });

      // Positional fallbacks if no header names recognized
      if (openIdx === -1) {
        if (rawHeaders.length >= 7) { dateIdx = 0; timeIdx = 1; openIdx = 2; highIdx = 3; lowIdx = 4; closeIdx = 5; volIdx = 6; }
        else if (rawHeaders.length >= 6) { dateIdx = 0; openIdx = 1; highIdx = 2; lowIdx = 3; closeIdx = 4; volIdx = 5; }
        else if (rawHeaders.length >= 5) { dateIdx = 0; openIdx = 1; highIdx = 2; lowIdx = 3; closeIdx = 4; }
      }

      // Check if line 0 is a header or data
      const isHeaderLine = isNaN(parseFloat(rawHeaders[openIdx]));
      const startLine = isHeaderLine ? 1 : 0;

      const candles = [];
      const fallbackStartTs = Math.floor(Date.now() / 1000) - (lines.length * 60);

      for (let i = startLine; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const p = line.split(delim);
        if (p.length <= Math.max(openIdx, highIdx, lowIdx, closeIdx)) continue;

        let ts = NaN;
        if (timeIdx !== -1 && dateIdx !== -1 && p[dateIdx] && p[timeIdx]) {
          const dtStr = p[dateIdx].trim().replace(/\./g, '-') + 'T' + p[timeIdx].trim() + 'Z';
          ts = Math.floor(new Date(dtStr).getTime() / 1000);
        } else if (dateIdx !== -1 && p[dateIdx]) {
          const rawD = p[dateIdx].trim();
          if (/^\d{10,13}$/.test(rawD)) {
            ts = rawD.length === 13 ? Math.floor(parseInt(rawD, 10) / 1000) : parseInt(rawD, 10);
          } else {
            ts = Math.floor(new Date(rawD.replace(/\./g, '-')).getTime() / 1000);
          }
        } else {
          ts = fallbackStartTs + ((i - startLine) * 60);
        }

        const o = parseFloat(p[openIdx]);
        const h = parseFloat(p[highIdx]);
        const l = parseFloat(p[lowIdx]);
        const c = parseFloat(p[closeIdx]);
        const v = volIdx !== -1 ? parseFloat(p[volIdx]) || 0 : 0;

        if (!isNaN(ts) && !isNaN(o) && !isNaN(h) && !isNaN(l) && !isNaN(c)) {
          candles.push([ts, o, h, l, c, v]);
        }
      }

      if (candles.length === 0) throw new Error('No valid candle bars could be parsed');
      candles.sort((a, b) => a[0] - b[0]);

      // Symbol clean name from filename
      let cleanSym = formatSymbol(filename);
      if (!cleanSym || cleanSym.length < 2) cleanSym = filename.replace(/\.[^/.]+$/, '').toUpperCase();

      const detectedTf = detectTimeframe(filename, candles);

      return { symbol: cleanSym, candles, detectedTf };
    }

    // Handle Uploaded File
    function handleFile(file) {
      const reader = new FileReader();
      reader.onload = e => {
        try {
          const parsed = parseUniversalCSV(e.target.result, file.name);
          addDataset(parsed.symbol, parsed.candles, parsed.detectedTf);
        } catch (err) {
          alert(`Error parsing ${file.name}: ${err.message}`);
        }
      };
      reader.readAsText(file);
    }

    function addDataset(symbol, candles, detectedTf = 15) {
      app.datasets[symbol] = candles;
      if (!app.uploadedCsvSymbols) app.uploadedCsvSymbols = new Set();
      app.uploadedCsvSymbols.add(symbol);
      app.datasetNativeTimeframes[symbol] = detectedTf;
      if (app.replay) {
        app.replay.currentTs = null;
        if (typeof pauseReplay === 'function') pauseReplay();
      }
      setMode('csv');

      // Invalidate resampled cache for this symbol
      Object.keys(app.resampledCache).forEach(k => {
        if (k.startsWith(`${symbol}_`)) delete app.resampledCache[k];
      });

      // Update dropdowns
      updateSymbolDropdowns();

      // Assign to active chart and set its timeframe to the detected timeframe
      const activeChart = app.charts[app.activeChartIndex];
      activeChart.setTimeframe(detectedTf);
      activeChart.setSymbol(symbol);
      if (typeof seedAlertPrevPrice === 'function' && candles.length > 0) {
        seedAlertPrevPrice(symbol, candles[candles.length - 1][4]);
        if (typeof seedAlertPrevClosedPrice === 'function') {
          const closedCandle = candles[candles.length - 1];
          seedAlertPrevClosedPrice(symbol, closedCandle[4], closedCandle[0]);
        }
      }

      // If other charts have no uploaded CSV symbol, assign this or other uploaded with their native timeframe
      const symbols = Object.keys(app.datasets).filter(s => app.uploadedCsvSymbols.has(s));
      app.charts.forEach((ch, idx) => {
        if (!ch.symbol || !app.uploadedCsvSymbols.has(ch.symbol)) {
          const symToUse = symbols[idx % symbols.length];
          const tfToUse = (app.datasetNativeTimeframes && app.datasetNativeTimeframes[symToUse]) || 15;
          ch.setTimeframe(tfToUse);
          ch.setSymbol(symToUse);
        }
      });
      if (typeof renderWatchlist === 'function') renderWatchlist();
    }

    function updateSymbolDropdowns() {
      const symbols = Object.keys(app.datasets).filter(s => app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(s));
      const menu = document.getElementById('symbolMenu');
      const symDrop = document.getElementById('symbolDropdown');
      menu.innerHTML = '';

      if (symDrop) {
        symDrop.style.display = symbols.length > 0 ? 'inline-block' : 'none';
      }

      document.querySelectorAll('.cell-select').forEach(sel => {
        const curVal = sel.value;
        sel.innerHTML = '';
        if (symbols.length === 0) {
          const opt = document.createElement('option');
          opt.value = '';
          opt.disabled = true;
          opt.selected = true;
          opt.innerText = '';
          sel.appendChild(opt);
        } else {
          symbols.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s;
            opt.innerText = formatSymbol(s);
            sel.appendChild(opt);
          });
          if (symbols.includes(curVal)) sel.value = curVal;
          else sel.value = symbols[0];
        }
      });

      symbols.forEach(s => {
        const item = document.createElement('div');
        item.className = 'dropdown-item';
        item.dataset.sym = s;
        item.style.display = 'flex';
        item.style.justifyContent = 'space-between';
        item.style.alignItems = 'center';
        const displaySym = formatSymbol(s);
        item.innerHTML = `
          <span>${displaySym}</span>
          <span class="btn-del-sym" style="color: var(--tv-muted); font-size: 11px; padding: 2px 6px; border-radius: 3px; cursor: pointer;" title="Remove ${displaySym}">✕</span>
        `;
        item.addEventListener('click', e => {
          if (e.target.classList.contains('btn-del-sym')) {
            e.stopPropagation();
            removeDataset(s);
            return;
          }
          app.charts[app.activeChartIndex].setSymbol(s);
          document.getElementById('symbolDropdown').classList.remove('open');
        });
        menu.appendChild(item);
      });
    }

    function removeDataset(sym) {
      delete app.datasets[sym];
      if (app.uploadedCsvSymbols) app.uploadedCsvSymbols.delete(sym);
      const remaining = Object.keys(app.datasets).filter(s => app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(s));
      if (remaining.length === 0) {
        const symTextEl = document.getElementById('activeSymbolText');
        const symDrop = document.getElementById('symbolDropdown');
        if (symTextEl) symTextEl.innerText = '';
        if (symDrop) symDrop.style.display = 'none';
        app.charts.forEach(ch => {
          ch.symbol = null;
          ch.candles = [];
          ch.cellEl.classList.remove('has-candles');
          if (ch.watermark) ch.watermark.innerText = '';
          ch.render();
        });
      } else {
        app.charts.forEach(ch => {
          if (ch.symbol === sym) ch.setSymbol(remaining[0]);
        });
      }
      updateSymbolDropdowns();
      updateTopToolbarActiveChart();
      if (typeof renderWatchlist === 'function') renderWatchlist();
    }

    // --- UI Wiring ---
    const dropOverlay = document.getElementById('windowDropOverlay');
    let dragCounter = 0;

    window.addEventListener('dragenter', e => {
      e.preventDefault();
      dragCounter++;
      dropOverlay.classList.add('active');
    });

    window.addEventListener('dragleave', e => {
      dragCounter--;
      if (dragCounter <= 0) {
        dropOverlay.classList.remove('active');
        dragCounter = 0;
      }
    });

    window.addEventListener('dragover', e => e.preventDefault());

    window.addEventListener('drop', e => {
      e.preventDefault();
      dropOverlay.classList.remove('active');
      dragCounter = 0;
      const files = Array.from(e.dataTransfer.files);
      files.forEach(f => {
        if (f.name.endsWith('.csv') || f.name.endsWith('.txt')) handleFile(f);
      });
    });

    // File Input Triggers
    document.getElementById('topFileInput').addEventListener('change', e => {
      Array.from(e.target.files).forEach(handleFile);
      e.target.value = '';
    });

    // Layout Dropdown
    const btnLayoutTrigger = document.getElementById('btnLayoutTrigger');
    const layoutDropdown = document.getElementById('layoutDropdown');
    btnLayoutTrigger.addEventListener('click', e => {
      e.stopPropagation();
      layoutDropdown.classList.toggle('open');
    });

    document.getElementById('layoutMenu').addEventListener('click', e => {
      const row = e.target.closest('.tv-layout-row');
      if (row) {
        setLayout(row.dataset.layout);
        if (typeof saveUserProfile === 'function') saveUserProfile();
      }
    });

    // Timeframe Favorites + TradingView Star Dropdown Controller
    const TF_FAVS_KEY = 'cp_fav_tfs_v1';
    const TF_CUSTOM_KEY = 'cp_custom_tfs_v1';
    const STANDARD_TF_CATALOG = [
      { sec: 'Ticks', tf: 0.016667, tickCount: 100, short: '100T', label: '100 ticks' },
      { sec: 'Ticks', tf: 0.016667, tickCount: 500, short: '500T', label: '500 ticks' },
      { sec: 'Ticks', tf: 0.016667, tickCount: 1000, short: '1000T', label: '1000 ticks' },
      { sec: 'Seconds', tf: 0.016667, tickCount: 0, short: '1s', label: '1 second' },
      { sec: 'Seconds', tf: 0.083333, tickCount: 0, short: '5s', label: '5 seconds' },
      { sec: 'Seconds', tf: 0.25, tickCount: 0, short: '15s', label: '15 seconds' },
      { sec: 'Seconds', tf: 0.5, tickCount: 0, short: '30s', label: '30 seconds' },
      { sec: 'Minutes', tf: 1, short: '1m', label: '1 minute' },
      { sec: 'Minutes', tf: 3, short: '3m', label: '3 minutes' },
      { sec: 'Minutes', tf: 5, short: '5m', label: '5 minutes' },
      { sec: 'Minutes', tf: 10, short: '10m', label: '10 minutes' },
      { sec: 'Minutes', tf: 15, short: '15m', label: '15 minutes' },
      { sec: 'Minutes', tf: 30, short: '30m', label: '30 minutes' },
      { sec: 'Minutes', tf: 45, short: '45m', label: '45 minutes' },
      { sec: 'Minutes', tf: 90, short: '90m', label: '90 minutes' },
      { sec: 'Hours', tf: 60, short: '1h', label: '1 hour' },
      { sec: 'Hours', tf: 120, short: '2h', label: '2 hours' },
      { sec: 'Hours', tf: 180, short: '3h', label: '3 hours' },
      { sec: 'Hours', tf: 240, short: '4h', label: '4 hours' },
      { sec: 'Hours', tf: 360, short: '6h', label: '6 hours' },
      { sec: 'Hours', tf: 720, short: '12h', label: '12 hours' },
      { sec: 'Days / Weeks / Months', tf: 1440, short: '1D', label: '1 day' },
      { sec: 'Days / Weeks / Months', tf: 10080, short: '1W', label: '1 week' },
      { sec: 'Days / Weeks / Months', tf: 20160, short: '2W', label: '2 weeks' },
      { sec: 'Days / Weeks / Months', tf: 43200, short: '1M', label: '1 month' }
    ];
    let favTfList = null;
    try { favTfList = JSON.parse(localStorage.getItem(TF_FAVS_KEY) || 'null'); } catch {}
    if (!Array.isArray(favTfList) || favTfList.length === 0) favTfList = [1, 5, 15, 60, 240, 1440, 10080];
    let customTfList = [];
    try { customTfList = JSON.parse(localStorage.getItem(TF_CUSTOM_KEY) || '[]'); } catch {}
    const makeTfKey = (tf, tc = 0) => (Number(tc) > 0) ? ('T' + Math.round(Number(tc))) : Number(tf);
    const tfKeyMatches = (kA, kB) => {
      const sA = String(kA || ''), sB = String(kB || '');
      if (sA.startsWith('T') || sB.startsWith('T')) return sA === sB;
      return Math.abs(Number(kA) - Number(kB)) < 0.002;
    };
    const tfMatches = (a, b, tcA = 0, tcB = 0) => {
      if (Number(tcA) > 0 || Number(tcB) > 0) return Number(tcA) > 0 && Number(tcA) === Number(tcB);
      return Math.abs(Number(a) - Number(b)) < 0.002;
    };
    const isTfStarred = (tf, tc = 0) => {
      const k = makeTfKey(tf, tc);
      return favTfList.some(f => tfKeyMatches(f, k));
    };
    const saveTfFavs = () => { try { localStorage.setItem(TF_FAVS_KEY, JSON.stringify(favTfList)); } catch {} };

    function getFullTfCatalog() {
      return [...STANDARD_TF_CATALOG, ...customTfList];
    }

    function formatShortTfFallback(tf, tc = 0) {
      if (Number(tc) > 0) return `${Math.round(Number(tc))}T`;
      const hit = getFullTfCatalog().find(x => !(Number(x.tickCount) > 0) && tfMatches(x.tf, tf));
      if (hit) return hit.short;
      if (tf < 1) return Math.round(tf * 60) + 's';
      if (tf % 43200 === 0) return (tf / 43200) + 'M';
      if (tf % 10080 === 0) return (tf / 10080) + 'W';
      if (tf % 1440 === 0) return (tf / 1440) + 'D';
      if (tf >= 60 && tf % 60 === 0) return (tf / 60) + 'h';
      return tf + 'm';
    }

    function renderTopTimeframeBar() {
      const container = document.getElementById('topFavTfList');
      const menuList = document.getElementById('tfMenuList');
      const activeCh = app.charts[app.activeChartIndex];
      const activeTf = activeCh ? activeCh.timeframe : 15;
      const activeTc = (activeCh && activeCh.tickBarsMode && activeCh.tickBarsCount > 0) ? activeCh.tickBarsCount : 0;
      const catalog = getFullTfCatalog();

      if (container) {
        const displayItems = catalog.filter(item => isTfStarred(item.tf, item.tickCount || 0));
        const activeInFavs = displayItems.some(item => tfMatches(item.tf, activeTf, item.tickCount || 0, activeTc));
        const activeExtra = !activeInFavs ? [{ tf: activeTf, tickCount: activeTc, short: formatShortTfFallback(activeTf, activeTc) }] : [];
        const pills = [...displayItems, ...activeExtra];
        container.innerHTML = pills.map(item => {
          const isAct = tfMatches(item.tf, activeTf, item.tickCount || 0, activeTc);
          return `<button type="button" class="tv-btn ${isAct ? 'active' : ''}" data-tf="${item.tf}" data-tick="${item.tickCount || ''}">${item.short}</button>`;
        }).join('');
      }

      if (menuList) {
        let curSec = '';
        menuList.innerHTML = catalog.map(item => {
          let hdr = '';
          if (item.sec !== curSec) {
            curSec = item.sec;
            hdr = `<div class="tf-menu-sec">${curSec}</div>`;
          }
          const tc = item.tickCount || 0;
          const starred = isTfStarred(item.tf, tc);
          const isAct = tfMatches(item.tf, activeTf, tc, activeTc);
          return `${hdr}<div class="tf-menu-row ${isAct ? 'active' : ''}" data-tf="${item.tf}" data-tick="${tc}">
            <span class="tf-menu-lbl">${item.label}</span>
            <button type="button" class="tf-star-btn ${starred ? 'starred' : ''}" data-startf="${item.tf}" data-startick="${tc}" title="${starred ? 'Remove from toolbar' : 'Add to toolbar'}">${starred ? '★' : '☆'}</button>
          </div>`;
        }).join('');
      }
    }
    window.renderTopTimeframeBar = renderTopTimeframeBar;
    renderTopTimeframeBar();

    document.getElementById('topTimeframeGroup').addEventListener('click', e => {
      const btn = e.target.closest('#topFavTfList .tv-btn[data-tf]');
      if (btn) {
        const ch = app.charts[app.activeChartIndex];
        if (ch) {
          const tc = parseInt(btn.dataset.tick, 10) || 0;
          ch.tickBarsMode = tc > 0;
          ch.tickBarsCount = tc > 0 ? tc : 0;
          ch.setTimeframe(parseFloat(btn.dataset.tf));
          renderTopTimeframeBar();
        }
      }
    });

    const customTfWrap = document.getElementById('customTfDropdown');
    const btnOpenCustomTf = document.getElementById('btnOpenCustomTf');
    const tfMenuPopover = document.getElementById('tfMenuPopover');
    if (btnOpenCustomTf && customTfWrap) {
      btnOpenCustomTf.addEventListener('click', (e) => {
        e.stopPropagation();
        renderTopTimeframeBar();
        customTfWrap.classList.toggle('open');
      });
      if (tfMenuPopover) tfMenuPopover.addEventListener('click', e => e.stopPropagation());
      document.getElementById('tfMenuList')?.addEventListener('click', (e) => {
        const starBtn = e.target.closest('.tf-star-btn');
        if (starBtn) {
          e.stopPropagation();
          const tf = parseFloat(starBtn.dataset.startf);
          const tc = parseInt(starBtn.dataset.startick, 10) || 0;
          const k = makeTfKey(tf, tc);
          if (isTfStarred(tf, tc)) {
            if (favTfList.length > 1) favTfList = favTfList.filter(x => !tfKeyMatches(x, k));
          } else {
            favTfList.push(k);
          }
          saveTfFavs();
          renderTopTimeframeBar();
          return;
        }
        const row = e.target.closest('.tf-menu-row');
        if (row) {
          const tf = parseFloat(row.dataset.tf);
          const tc = parseInt(row.dataset.tick, 10) || 0;
          const ch = app.charts[app.activeChartIndex];
          if (ch) {
            ch.tickBarsMode = tc > 0;
            ch.tickBarsCount = tc > 0 ? tc : 0;
            ch.setTimeframe(tf);
          }
          customTfWrap.classList.remove('open');
          renderTopTimeframeBar();
        }
      });
      document.getElementById('btnApplyCustomTf')?.addEventListener('click', () => {
        const n = Math.max(1, parseInt(document.getElementById('customTfNum')?.value, 10) || 1);
        const unit = document.getElementById('customTfUnit')?.value || 'min';
        const ch = app.charts[app.activeChartIndex];
        if (!ch) return;
        ch.tickBarsMode = false;
        ch.tickBarsCount = 0;
        let tf = n, short = n + 'm', label = n + ' minutes', tickCount = 0;
        if (unit === 'sec') { tf = n / 60; short = n + 's'; label = n + ' seconds'; }
        else if (unit === 'hour') { tf = n * 60; short = n + 'h'; label = n + ' hours'; }
        else if (unit === 'day') { tf = n * 1440; short = n + 'D'; label = n + ' days'; }
        else if (unit === 'week') { tf = n * 10080; short = n + 'W'; label = n + ' weeks'; }
        else if (unit === 'month') { tf = n * 43200; short = n + 'M'; label = n + ' months'; }
        else if (unit === 'tick') { tf = 0.016667; tickCount = n; ch.tickBarsMode = true; ch.tickBarsCount = n; short = n + 'T'; label = n + ' ticks'; }

        if (!getFullTfCatalog().some(x => tfMatches(x.tf, tf, x.tickCount || 0, tickCount))) {
          customTfList.push({ sec: 'Custom', tf, short, label, tickCount });
          try { localStorage.setItem(TF_CUSTOM_KEY, JSON.stringify(customTfList)); } catch {}
        }
        if (!isTfStarred(tf, tickCount)) { favTfList.push(makeTfKey(tf, tickCount)); saveTfFavs(); }
        customTfWrap.classList.remove('open');
        ch.setTimeframe(tf);
        renderTopTimeframeBar();
      });
    }

    // Chart Style (Candles, Hollow, Heikin-Ashi, Line, Area)
    const btnChartType = document.getElementById('btnChartType');
    const chartTypeDrop = document.getElementById('chartTypeDropdown');
    const chartTypeMenu = document.getElementById('chartTypeMenu');
    if (btnChartType && chartTypeDrop && chartTypeMenu) {
      btnChartType.addEventListener('click', e => {
        e.stopPropagation();
        chartTypeDrop.classList.toggle('open');
      });
      chartTypeMenu.addEventListener('click', e => {
        const item = e.target.closest('.dropdown-item');
        if (item) {
          const type = item.dataset.type;
          chartTypeMenu.querySelectorAll('.dropdown-item').forEach(it => it.classList.remove('active'));
          item.classList.add('active');
          app.charts[app.activeChartIndex].chartType = type;
          app.charts[app.activeChartIndex].scrollOffset = 0;
          app.charts[app.activeChartIndex].scrollAccum = 0;
          app.charts[app.activeChartIndex].render();
          chartTypeDrop.classList.remove('open');
          if (typeof saveUserProfile === 'function') saveUserProfile();
        }
      });
    }

    // Symbol dropdown
    const symBtn = document.getElementById('btnActiveSymbol');
    const symDrop = document.getElementById('symbolDropdown');
    symBtn.addEventListener('click', e => {
      e.stopPropagation();
      symDrop.classList.toggle('open');
    });

    window.addEventListener('click', (e) => {
      document.querySelectorAll('.dropdown, .tf-menu-wrap').forEach(d => d.classList.remove('open'));
      if (!e.target.closest('.tool-slot')) {
        closeToolFlyouts();
      }
    });

    // Range presets
    document.getElementById('rangePresets').addEventListener('click', e => {
      const btn = e.target.closest('.range-btn');
      if (!btn) return;
      document.querySelectorAll('#rangePresets .range-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const chart = app.charts[app.activeChartIndex];
      const range = btn.dataset.range;
      const total = chart.candles.length;
      if (total === 0) return;

      const chartW = chart.width - chart.priceScaleWidth;
      if (range === 'all') {
        chart.fitAllAvailableBars();
      } else {
        let barsToFit = total;
        if (range === '1d') barsToFit = Math.min(total, Math.round(1440 / chart.timeframe));
        else if (range === '5d') barsToFit = Math.min(total, Math.round(7200 / chart.timeframe));
        else if (range === '1m') barsToFit = Math.min(total, Math.round(43200 / chart.timeframe));
        else if (range === '3m') barsToFit = Math.min(total, Math.round(129600 / chart.timeframe));

        chart.candleWidth = Math.max(0.001, (chartW / barsToFit) * 0.85);
        chart.candleGap = chart.candleWidth >= 3 ? Math.max(1, chart.candleWidth * 0.25) : 0;
        chart.scrollOffset = 0;
        chart.render();
      }
    });

    // Fullscreen
    document.getElementById('btnFullscreen').addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen();
      else document.exitFullscreen();
    });

    // Screenshot (1-Click Download & Clipboard Copy with Toast)
    document.getElementById('btnScreenshot').addEventListener('click', () => {
      const chart = app.charts[app.activeChartIndex] || app.charts[0];
      if (!chart || !chart.canvas) return;
      const disp = (typeof formatDisplaySymbol === 'function') ? formatDisplaySymbol(chart.symbol) : (chart.symbol || 'chart');
      const filename = `${chart.symbol || 'chart'}_${chart.formatTFLabel()}.png`;
      try {
        const link = document.createElement('a');
        link.download = filename;
        link.href = chart.canvas.toDataURL('image/png');
        link.click();

        if (chart.canvas.toBlob && navigator.clipboard && window.ClipboardItem) {
          chart.canvas.toBlob(blob => {
            if (blob) {
              navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).catch(() => {});
            }
          });
        }
        if (typeof showBrokerToast === 'function') {
          showBrokerToast(`📸 Snapshot saved: ${disp} (${chart.formatTFLabel()})`);
        }
      } catch (e) {
        console.warn('Screenshot export error:', e);
      }
    });

    // Drawing Tools & Flyout Submenus
    const drawingSidebarEl = document.querySelector('.drawing-sidebar');
    if (drawingSidebarEl) {
      drawingSidebarEl.addEventListener('click', e => {
        const caret = e.target.closest('.tool-caret-btn');
        if (caret) {
          e.stopPropagation();
          openSlotFlyout(caret.closest('.tool-slot'));
          return;
        }

        const flyItem = e.target.closest('.tool-flyout-item[data-tool]');
        if (flyItem) {
          e.stopPropagation();
          setActiveTool(flyItem.dataset.tool);
          closeToolFlyouts();
          return;
        }

        const stickerBtn = e.target.closest('.sticker-pick-btn[data-sticker]');
        if (stickerBtn) {
          e.stopPropagation();
          app.activeSticker = stickerBtn.dataset.sticker || '🎯';
          document.querySelectorAll('.sticker-pick-btn').forEach(b => {
            b.classList.toggle('active', b === stickerBtn);
          });
          setActiveTool('sticker');
          closeToolFlyouts();
          if (typeof saveUserProfile === 'function') saveUserProfile();
          return;
        }

        const btn = e.target.closest('.tool-btn[data-tool]');
        if (btn) {
          e.stopPropagation();
          const slot = btn.closest('.tool-slot');
          if (btn.dataset.tool === 'sticker') {
            setActiveTool('sticker');
            openSlotFlyout(slot);
            return;
          }
          const chosenTool = (slot && slot.dataset.lastTool) || btn.dataset.tool;
          setActiveTool(chosenTool);
          closeToolFlyouts();
        }
      });

      drawingSidebarEl.addEventListener('contextmenu', e => {
        const slot = e.target.closest('.tool-slot');
        if (slot && slot.querySelector('.tool-flyout')) {
          e.preventDefault();
          e.stopPropagation();
          openSlotFlyout(slot);
        }
      });
    }

    const btnMagnetMode = document.getElementById('btnMagnetMode');
    if (btnMagnetMode) {
      btnMagnetMode.addEventListener('click', () => {
        closeToolFlyouts();
        app.magnetMode = !app.magnetMode;
        btnMagnetMode.classList.toggle('magnet-on', app.magnetMode);
        app.charts.forEach(ch => ch.render());
        if (typeof saveUserProfile === 'function') saveUserProfile();
      });
    }

    const btnStayInDrawMode = document.getElementById('btnStayInDrawMode');
    if (btnStayInDrawMode) {
      btnStayInDrawMode.addEventListener('click', () => {
        closeToolFlyouts();
        setStayInDrawingMode(!app.stayInDrawingMode);
      });
    }

    const btnLockDrawings = document.getElementById('btnLockDrawings');
    if (btnLockDrawings) {
      btnLockDrawings.addEventListener('click', () => {
        closeToolFlyouts();
        setLockDrawingsMode(!app.lockDrawings);
      });
    }

    const btnHideDrawings = document.getElementById('btnHideDrawings');
    if (btnHideDrawings) {
      btnHideDrawings.addEventListener('click', () => {
        closeToolFlyouts();
        setHideDrawingsMode(!app.hideDrawings);
      });
    }

    const clearActiveChartDrawings = () => {
      if (app.lockDrawings) {
        if (typeof showBrokerToast === 'function') showBrokerToast('Drawings are locked — unlock first');
        closeToolFlyouts();
        return;
      }
      const chart = app.charts[app.activeChartIndex];
      if (!chart) return;
      chart.drawings = [];
      chart.tempDrawing = null;
      saveDrawingsForChart(chart);
      chart.render();
      closeToolFlyouts();
    };

    const btnUndoDrawing = document.getElementById('btnUndoDrawing');
    if (btnUndoDrawing) {
      btnUndoDrawing.addEventListener('click', () => {
        undoLastDrawing();
        closeToolFlyouts();
      });
    }

    document.getElementById('btnClearDrawings').addEventListener('click', clearActiveChartDrawings);
    const btnFlyoutClearDrawings = document.getElementById('btnFlyoutClearDrawings');
    if (btnFlyoutClearDrawings) btnFlyoutClearDrawings.addEventListener('click', clearActiveChartDrawings);

    const btnFlyoutResetZoom = document.getElementById('btnFlyoutResetZoom');
    if (btnFlyoutResetZoom) {
      btnFlyoutResetZoom.addEventListener('click', () => {
        const chart = app.charts[app.activeChartIndex];
        if (chart) chart.resetView();
        closeToolFlyouts();
      });
    }

    // Indicators Modal
    const DEFAULT_IND_CONFIG = {
      sma1: 20, sma1Color: '#f59e0b',
      sma2: 50, sma2Color: '#3b82f6',
      ema1: 9, ema1Color: '#a855f7',
      ema2: 21, ema2Color: '#06b6d4',
      ema3: 200, ema3Color: '#e11d48',
      bbPeriod: 20, bbMult: 2,
      stPeriod: 10, stMult: 3,
      rsiPeriod: 14,
      macdFast: 12, macdSlow: 26, macdSignal: 9,
      stochRsiPeriod: 14,
      atrPeriod: 14,
      rangeBoxSize: 0,
      indOnIndSrc: 'rsi',
      indOnIndMa: 'ema',
      indOnIndLen: 9
    };

    const modal = document.getElementById('indicatorsModal');
    function syncIndicatorsModalFromChart(chart) {
      if (!chart) return;
      const setChk = (id, v) => {
        const el = document.getElementById(id);
        if (el) {
          el.checked = !!v;
          const parent = el.closest('.ind-item');
          if (parent) parent.classList.toggle('is-active', !!v);
        }
      };
      setChk('chkOHLC', chart.indicators.ohlc !== false);
      setChk('chkHGrid', chart.indicators.hGrid === true);
      setChk('chkVGrid', chart.indicators.vGrid === true);
      setChk('chkCrosshair', chart.indicators.crosshair !== false);
      setChk('chkSyncCrosshair', app.syncCrosshair !== false);
      setChk('chkSessions', !!app.showSessions);
      setChk('chkSMA20', chart.indicators.sma20);
      setChk('chkSMA50', chart.indicators.sma50);
      setChk('chkEMA9', chart.indicators.ema9);
      setChk('chkEMA21', chart.indicators.ema21);
      setChk('chkEMA200', chart.indicators.ema200);
      setChk('chkBollinger', chart.indicators.bollinger);
      setChk('chkVWAP', chart.indicators.vwap);
      setChk('chkSuperTrend', chart.indicators.supertrend);
      setChk('chkPivots', chart.indicators.pivots);
      setChk('chkRSI', chart.indicators.rsi);
      setChk('chkMACD', chart.indicators.macd);
      setChk('chkStochRSI', chart.indicators.stochRsi);
      setChk('chkATR', chart.indicators.atr);
      setChk('chkVolume', chart.indicators.volume);
      setChk('chkSMC', chart.indicators.smc);
      setChk('chkCandlePatterns', chart.indicators.candlePatterns);
      setChk('chkOnChartOptProfile', chart.indicators.optProfile);
      setChk('chkOnChartExpMove', chart.indicators.expectedMove);
      setChk('chkVPVR', chart.indicators.vpvr);
      setChk('chkMTF', chart.indicators.mtf);
      setChk('chkTPO', chart.indicators.tpo);
      setChk('chkFootprint', chart.indicators.footprint);
      setChk('chkAutoFib', chart.indicators.autoFib);
      setChk('chkIchimoku', chart.indicators.ichimoku);
      setChk('chkDonchian', chart.indicators.donchian);
      setChk('chkKeltner', chart.indicators.keltner);
      setChk('chkPSAR', chart.indicators.psar);
      setChk('chkIndOnInd', chart.indicators.indOnInd);
      setChk('chkStoch', chart.indicators.stoch);
      setChk('chkCCI', chart.indicators.cci);
      setChk('chkWillR', chart.indicators.willr);
      setChk('chkADX', chart.indicators.adx);
      setChk('chkOBV', chart.indicators.obv);
      setChk('chkCMF', chart.indicators.cmf);
      setChk('chkCorporateEvents', chart.indicators.corporateEvents !== false);
      setChk('chkDividendAdjusted', chart.indicators.dividendAdjusted);
      setChk('chkFinPane', chart.indicators.finPane);
      if (typeof window.syncProIndicatorsUI === 'function') window.syncProIndicatorsUI(chart);

      const btnVPVR = document.getElementById('btnToggleVPVR');
      if (btnVPVR) btnVPVR.classList.toggle('active', !!chart.indicators.vpvr);
      const btnMTF = document.getElementById('btnToggleMTF');
      if (btnMTF) btnMTF.classList.toggle('active', !!chart.indicators.mtf);
      const btnSMC = document.getElementById('btnToggleSMC');
      if (btnSMC) btnSMC.classList.toggle('active', !!chart.indicators.smc);
      const btnPat = document.getElementById('btnTogglePatterns');
      if (btnPat) btnPat.classList.toggle('active', !!chart.indicators.candlePatterns);

      const cfg = chart.indConfig || DEFAULT_IND_CONFIG;
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      const setDot = (id, c) => { const el = document.getElementById(id); if (el) el.style.background = c; };

      setVal('numSMA1', cfg.sma1 || 20);
      setVal('clrSMA1', cfg.sma1Color || '#f59e0b');
      setDot('dotSMA1', cfg.sma1Color || '#f59e0b');

      setVal('numSMA2', cfg.sma2 || 50);
      setVal('clrSMA2', cfg.sma2Color || '#3b82f6');
      setDot('dotSMA2', cfg.sma2Color || '#3b82f6');

      setVal('numEMA1', cfg.ema1 || 9);
      setVal('clrEMA1', cfg.ema1Color || '#a855f7');
      setDot('dotEMA1', cfg.ema1Color || '#a855f7');

      setVal('numEMA2', cfg.ema2 || 21);
      setVal('clrEMA2', cfg.ema2Color || '#06b6d4');
      setDot('dotEMA2', cfg.ema2Color || '#06b6d4');

      setVal('numEMA3', cfg.ema3 || 200);
      setVal('clrEMA3', cfg.ema3Color || '#e11d48');
      setDot('dotEMA3', cfg.ema3Color || '#e11d48');

      setVal('numBBPeriod', cfg.bbPeriod || 20);
      setVal('numBBMult', cfg.bbMult || 2);
      setVal('numSTPeriod', cfg.stPeriod || 10);
      setVal('numSTMult', cfg.stMult || 3);
      setVal('numRSIPeriod', cfg.rsiPeriod || 14);
      setVal('numMACDFast', cfg.macdFast || 12);
      setVal('numMACDSlow', cfg.macdSlow || 26);
      setVal('numMACDSig', cfg.macdSignal || 9);
      setVal('numStochRSIPeriod', cfg.stochRsiPeriod || 14);
      setVal('numATRPeriod', cfg.atrPeriod || 14);
      setVal('indOnIndSrc', cfg.indOnIndSrc || 'rsi');
      setVal('indOnIndMa', cfg.indOnIndMa || 'ema');
      setVal('indOnIndLen', cfg.indOnIndLen || 9);
    }

    const chartSettingsModal = document.getElementById('chartSettingsModal');
    function syncChartSettingsModalFromChart(chart) {
      if (!chart) return;
      syncIndicatorsModalFromChart(chart);
      const curScale = chart.scaleMode || 'linear';
      document.querySelectorAll('#settingsScaleGroup .settings-scale-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.scale === curScale);
      });
      const rInp = document.getElementById('rangeBoxSizeInput');
      if (rInp) rInp.value = Number(chart.indConfig && chart.indConfig.rangeBoxSize) > 0 ? Number(chart.indConfig.rangeBoxSize) : '';
    }
    function openChartSettingsModal() {
      syncChartSettingsModalFromChart(app.charts[app.activeChartIndex] || app.charts[0]);
      if (chartSettingsModal) chartSettingsModal.classList.add('open');
    }
    window.openChartSettingsModal = openChartSettingsModal;

    document.getElementById('btnApplyRangeBox')?.addEventListener('click', () => {
      const ch = app.charts[app.activeChartIndex] || app.charts[0];
      if (!ch) return;
      const val = Math.max(0, parseFloat(document.getElementById('rangeBoxSizeInput')?.value || '0') || 0);
      if (!ch.indConfig) ch.indConfig = { ...DEFAULT_IND_CONFIG };
      ch.indConfig.rangeBoxSize = val;
      ch.chartType = 'range';
      document.querySelectorAll('#chartTypeMenu .dropdown-item').forEach(it => it.classList.toggle('active', it.dataset.type === 'range'));
      ch.scrollOffset = 0;
      ch.scrollAccum = 0;
      ch.render();
      if (typeof saveUserProfile === 'function') saveUserProfile();
      if (typeof showBrokerToast === 'function') showBrokerToast(val > 0 ? `Range Bar Box Size set to ${val}` : 'Range Bar Box Size set to Auto (ATR)');
    });
    document.getElementById('btnSettingsOpenDataHub')?.addEventListener('click', () => {
      chartSettingsModal?.classList.remove('open');
      if (typeof window.openDataHubModal === 'function') window.openDataHubModal();
    });
    document.getElementById('btnToolOpenDataHub')?.addEventListener('click', () => {
      if (typeof window.openDataHubModal === 'function') window.openDataHubModal();
    });

    document.getElementById('btnCloseChartSettings')?.addEventListener('click', () => chartSettingsModal?.classList.remove('open'));
    chartSettingsModal?.addEventListener('click', e => { if (e.target === chartSettingsModal) chartSettingsModal.classList.remove('open'); });

    document.querySelectorAll('#settingsScaleGroup .settings-scale-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const chart = app.charts[app.activeChartIndex];
        if (!chart) return;
        chart.scaleMode = btn.dataset.scale || 'linear';
        chart.autoPriceScale = true;
        chart.manualMinT = null;
        chart.manualMaxT = null;
        chart.render();
        if (typeof updateTopToolbarActiveChart === 'function') updateTopToolbarActiveChart();
        syncChartSettingsModalFromChart(chart);
        if (typeof saveUserProfile === 'function') saveUserProfile();
      });
    });

    document.getElementById('btnResetChartSettings')?.addEventListener('click', () => {
      app.syncCrosshair = true;
      app.showSessions = false;
      const btnSess = document.getElementById('btnSessionToggle');
      if (btnSess) btnSess.classList.remove('active');
      app.charts.forEach(ch => {
        ch.indicators.ohlc = true;
        ch.indicators.hGrid = false;
        ch.indicators.vGrid = false;
        ch.indicators.crosshair = true;
        ch.scaleMode = 'linear';
        if (ch.legendEl) ch.legendEl.style.display = 'flex';
        ch.render();
      });
      syncChartSettingsModalFromChart(app.charts[app.activeChartIndex] || app.charts[0]);
      if (typeof updateTopToolbarActiveChart === 'function') updateTopToolbarActiveChart();
      if (typeof saveUserProfile === 'function') saveUserProfile();
    });

    document.getElementById('btnSettingsOpenTemplates')?.addEventListener('click', () => {
      chartSettingsModal?.classList.remove('open');
      if (typeof renderTemplatesModal === 'function') renderTemplatesModal();
      document.getElementById('templatesModal')?.classList.add('open');
    });

    window.addEventListener('click', () => {
      document.getElementById('customTfDropdown')?.classList.remove('open');
    });

    const chkExt = document.getElementById('chkExtendedHours');
    if (chkExt) {
      chkExt.checked = !!app.extendedHours;
      chkExt.addEventListener('change', (e) => {
        app.extendedHours = e.target.checked;
        chkExt.closest('.ind-item')?.classList.toggle('is-active', app.extendedHours);
        const ch = app.charts[app.activeChartIndex];
        if (ch && ch.symbol && typeof loadMarketSymbol === 'function') {
          loadMarketSymbol(ch.symbol, ch.timeframe || 15, ch.index);
        }
      });
    }
    const chkCorp = document.getElementById('chkCorporateEvents');
    if (chkCorp) {
      chkCorp.checked = app.showCorporateEvents !== false;
      chkCorp.addEventListener('change', (e) => {
        app.showCorporateEvents = e.target.checked;
        chkCorp.closest('.ind-item')?.classList.toggle('is-active', app.showCorporateEvents);
        app.charts.forEach(c => c.render());
      });
    }

    document.getElementById('btnExportChartCsv')?.addEventListener('click', () => {
      const ch = app.charts[app.activeChartIndex] || app.charts[0];
      if (!ch || !ch.candles || ch.candles.length === 0) return alert('No chart data loaded yet.');
      const rows = ['time,open,high,low,close,volume'];
      ch.candles.forEach(c => {
        rows.push(`${new Date(c[0] * 1000).toISOString()},${c[1]},${c[2]},${c[3]},${c[4]},${c[5]}`);
      });
      const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(ch.symbol || 'chart').replace(/[^A-Za-z0-9_-]/g, '_')}_${ch.formatTFLabel()}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    document.getElementById('btnLoadExtendedHistory')?.addEventListener('click', async () => {
      const btnExt = document.getElementById('btnLoadExtendedHistory');
      const ch = app.charts[app.activeChartIndex] || app.charts[0];
      if (!ch || !ch.symbol || !ch.candles || ch.candles.length === 0) return;
      if (typeof isBinanceCryptoSymbol === 'function' && isBinanceCryptoSymbol(ch.symbol)) {
        const iv = tfToBinanceInterval(ch.timeframe || 15);
        let merged = [...ch.candles];
        const rawSym = ch.symbol.toUpperCase();
        const market = rawSym.startsWith('BINANCE_USDM:') ? 'usdm' : (rawSym.startsWith('BINANCE_COINM:') ? 'coinm' : 'spot');
        const apiSym = rawSym.replace(/^BINANCE_(USDM|COINM):/, '');
        if (btnExt) btnExt.textContent = 'Loading 40K...';
        for (let batch = 0; batch < 40 && merged.length < 40000; batch++) {
          const oldestMs = (merged[0][0] * 1000) - 1;
          try {
            const resp = await fetch(`/api/binance/klines?symbol=${encodeURIComponent(apiSym)}&interval=${iv}&limit=1000&endTime=${oldestMs}&market=${market}`);
            if (!resp.ok) break;
            const raw = await resp.json();
            if (!Array.isArray(raw) || raw.length === 0) break;
            const older = raw.map(k => [Math.floor(k[0]/1000), parseFloat(k[1]), parseFloat(k[2]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[5])]);
            merged = older.concat(merged);
            if (batch % 4 === 0 && btnExt) btnExt.textContent = `${Math.round(merged.length / 1000)}K / 40K`;
          } catch (e) { break; }
        }
        if (merged.length > 40000) merged = merged.slice(-40000);
        ch.candles = merged;
        app.datasets[ch.symbol] = merged;
        ch.render();
        if (btnExt) btnExt.textContent = '+40K Bars';
        if (typeof showBrokerToast === 'function') showBrokerToast(`Loaded ${merged.length.toLocaleString()} historical bars (max 40K) for ${ch.symbol}`);
      } else {
        try {
          if (btnExt) btnExt.textContent = 'Loading Max...';
          const resp = await fetch(`/api/yahoo/chart?symbol=${encodeURIComponent(ch.symbol)}&interval=1d&range=max&includePrePost=true`);
          const data = resp.ok ? await resp.json() : null;
          if (data && Array.isArray(data.candles) && data.candles.length > 0) {
            ch.candles = data.candles.slice(-40000);
            app.datasets[ch.symbol] = ch.candles;
            ch.render();
            if (typeof showBrokerToast === 'function') showBrokerToast(`Loaded ${ch.candles.length.toLocaleString()} max historical daily bars for ${ch.symbol}`);
          }
        } catch {}
        if (btnExt) btnExt.textContent = '+40K Bars';
      }
    });

    async function fetchSpreadLegCandles(sym, tf) {
      if (typeof fetchCompareCandles === 'function') return await fetchCompareCandles(sym.trim().toUpperCase(), tf);
      return null;
    }
    document.getElementById('btnApplySpread')?.addEventListener('click', async () => {
      const expr = (document.getElementById('spreadFormulaInput')?.value || '').trim().toUpperCase();
      const ch = app.charts[app.activeChartIndex] || app.charts[0];
      if (!ch || !expr) return;
      const m = expr.match(/^([A-Z0-9.:=^_-]+)\s*([\/-])\s*([A-Z0-9.:=^_-]+)$/);
      if (!m) return alert('Use format SYM1/SYM2 or SYM1-SYM2 (e.g. BTCUSDT/ETHUSDT)');
      const [, s1, op, s2] = m;
      const [c1, c2] = await Promise.all([fetchSpreadLegCandles(s1, ch.timeframe || 15), fetchSpreadLegCandles(s2, ch.timeframe || 15)]);
      if (!c1 || !c2 || !c1.length || !c2.length) return alert('Could not fetch both legs for spread.');
      const map2 = new Map(c2.map(k => [k[0], k]));
      const spread = [];
      c1.forEach(k1 => {
        const k2 = map2.get(k1[0]);
        if (!k2 || (op === '/' && k2[4] === 0)) return;
        const calc = (a, b) => op === '/' ? (a / b) : (a - b);
        const o = calc(k1[1], k2[1]), c = calc(k1[4], k2[4]);
        const h = Math.max(o, c, calc(k1[2], k2[2]));
        const l = Math.min(o, c, calc(k1[3], k2[3]));
        spread.push([k1[0], o, h, l, c, k1[5]]);
      });
      if (!spread.length) return alert('No overlapping timestamps for spread.');
      ch._preSpreadSymbol = ch.symbol;
      ch.symbol = expr;
      ch.candles = spread;
      ch.scrollOffset = 0;
      ch.updateHeaderSymbol(expr);
      ch.render();
      chartSettingsModal?.classList.remove('open');
    });
    document.getElementById('btnClearSpread')?.addEventListener('click', () => {
      const ch = app.charts[app.activeChartIndex] || app.charts[0];
      const inp = document.getElementById('spreadFormulaInput');
      if (inp) inp.value = '';
      if (ch && ch._preSpreadSymbol) {
        const orig = ch._preSpreadSymbol;
        ch._preSpreadSymbol = null;
        loadMarketSymbol(orig, ch.timeframe || 15, ch.index);
      }
    });

    document.getElementById('btnOpenIndicators').addEventListener('click', () => {
      syncIndicatorsModalFromChart(app.charts[app.activeChartIndex]);
      modal.classList.add('open');
    });
    document.getElementById('btnCloseIndicators').addEventListener('click', () => modal.classList.remove('open'));
    modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('open'); });

    const btnResetInd = document.getElementById('btnResetIndicators');
    if (btnResetInd) {
      btnResetInd.addEventListener('click', () => {
        app.charts.forEach(ch => {
          ch.indConfig = { ...DEFAULT_IND_CONFIG };
          if (ch.proIndicators) ch.proIndicators.clear();
          ch.render();
        });
        syncIndicatorsModalFromChart(app.charts[app.activeChartIndex]);
        if (typeof saveUserProfile === 'function') saveUserProfile();
      });
    }

    let _indRenderRaf = 0;
    let _indRenderTimer = 0;
    function scheduleChartsRender(allCharts = false) {
      if (_indRenderRaf) cancelAnimationFrame(_indRenderRaf);
      if (_indRenderTimer) clearTimeout(_indRenderTimer);
      _indRenderRaf = requestAnimationFrame(() => {
        _indRenderRaf = 0;
        _indRenderTimer = setTimeout(() => {
          _indRenderTimer = 0;
          if (allCharts) {
            app.charts.forEach(ch => {
              if (ch.cellEl && !ch.cellEl.classList.contains('hidden')) ch.render();
            });
          } else {
            const active = app.charts[app.activeChartIndex];
            if (active && active.cellEl && !active.cellEl.classList.contains('hidden')) active.render();
          }
          if (typeof saveUserProfile === 'function') saveUserProfile();
        }, 0);
      });
    }

    function linkCheck(id, key) {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', e => {
        const val = e.target.checked;
        const row = el.closest('.ind-item');
        if (row) row.classList.toggle('is-active', val);
        const isGlobalDisplay = (key === 'hGrid' || key === 'vGrid' || key === 'crosshair' || key === 'ohlc');
        if (isGlobalDisplay) {
          app.charts.forEach(ch => {
            ch.indicators[key] = val;
            if (key === 'ohlc' && ch.legendEl) ch.legendEl.style.display = val ? 'flex' : 'none';
          });
          scheduleChartsRender(true);
        } else {
          const chart = app.charts[app.activeChartIndex];
          if (chart) {
            chart.indicators[key] = val;
            if (key === 'volume' && chart.legend && chart.legend.vWrap) {
              chart.legend.vWrap.style.display = val ? 'inline' : 'none';
            }
            if (key === 'footprint' && typeof syncFootprintStream === 'function') {
              syncFootprintStream(chart);
            }
            scheduleChartsRender(false);
          }
        }
      });
    }

    function linkParamInput(id, cfgKey, isFloat = false, dotId = null, isColor = false) {
      const el = document.getElementById(id);
      if (!el) return;
      const applyVal = () => {
        let val = el.value;
        if (!isColor) {
          const parsed = isFloat ? parseFloat(val) : parseInt(val, 10);
          if (isNaN(parsed) || parsed <= 0) return;
          val = parsed;
        }
        app.charts.forEach(ch => {
          if (!ch.indConfig) ch.indConfig = { ...DEFAULT_IND_CONFIG };
          ch.indConfig[cfgKey] = val;
        });
        if (dotId) {
          const dot = document.getElementById(dotId);
          if (dot) dot.style.background = val;
        }
        const active = app.charts[app.activeChartIndex];
        if (active) active.render();
        if (typeof saveUserProfile === 'function') saveUserProfile();
      };
      el.addEventListener('input', applyVal);
      el.addEventListener('change', applyVal);
    }

    linkLinkSync();
    function linkLinkSync() {
      const chk = document.getElementById('chkSyncCrosshair');
      if (chk) {
        chk.addEventListener('change', e => {
          const val = e.target.checked;
          chk.closest('.ind-item')?.classList.toggle('is-active', val);
          app.syncCrosshair = val;
          if (!app.syncCrosshair) {
            broadcastCrosshair(-1, null, null, null);
          }
          if (typeof saveUserProfile === 'function') saveUserProfile();
        });
      }
      const chkSess = document.getElementById('chkSessions');
      if (chkSess) {
        chkSess.addEventListener('change', e => {
          const val = e.target.checked;
          chkSess.closest('.ind-item')?.classList.toggle('is-active', val);
          app.showSessions = val;
          const btnSess = document.getElementById('btnSessionToggle');
          if (btnSess) btnSess.classList.toggle('active', app.showSessions);
          scheduleChartsRender(true);
        });
      }
    }

    linkCheck('chkOHLC', 'ohlc');
    linkCheck('chkHGrid', 'hGrid');
    linkCheck('chkVGrid', 'vGrid');
    linkCheck('chkCrosshair', 'crosshair');
    linkCheck('chkSMA20', 'sma20');
    linkCheck('chkSMA50', 'sma50');
    linkCheck('chkEMA9', 'ema9');
    linkCheck('chkEMA21', 'ema21');
    linkCheck('chkEMA200', 'ema200');
    linkCheck('chkBollinger', 'bollinger');
    linkCheck('chkVWAP', 'vwap');
    linkCheck('chkSuperTrend', 'supertrend');
    linkCheck('chkPivots', 'pivots');
    linkCheck('chkRSI', 'rsi');
    linkCheck('chkMACD', 'macd');
    linkCheck('chkStochRSI', 'stochRsi');
    linkCheck('chkATR', 'atr');
    linkCheck('chkVolume', 'volume');
    linkCheck('chkSMC', 'smc');
    linkCheck('chkCandlePatterns', 'candlePatterns');
    linkCheck('chkOnChartOptProfile', 'optProfile');
    linkCheck('chkOnChartExpMove', 'expectedMove');
    linkCheck('chkVPVR', 'vpvr');
    linkCheck('chkMTF', 'mtf');
    linkCheck('chkTPO', 'tpo');
    linkCheck('chkFootprint', 'footprint');
    linkCheck('chkAutoFib', 'autoFib');
    linkCheck('chkIchimoku', 'ichimoku');
    linkCheck('chkDonchian', 'donchian');
    linkCheck('chkKeltner', 'keltner');
    linkCheck('chkPSAR', 'psar');
    linkCheck('chkIndOnInd', 'indOnInd');
    linkCheck('chkStoch', 'stoch');
    linkCheck('chkCCI', 'cci');
    linkCheck('chkWillR', 'willr');
    linkCheck('chkADX', 'adx');
    linkCheck('chkOBV', 'obv');
    linkCheck('chkCMF', 'cmf');
    linkCheck('chkDividendAdjusted', 'dividendAdjusted');
    linkCheck('chkFinPane', 'finPane');

    linkParamInput('numSMA1', 'sma1', false);
    linkParamInput('clrSMA1', 'sma1Color', false, 'dotSMA1', true);
    linkParamInput('numSMA2', 'sma2', false);
    linkParamInput('clrSMA2', 'sma2Color', false, 'dotSMA2', true);
    linkParamInput('numEMA1', 'ema1', false);
    linkParamInput('clrEMA1', 'ema1Color', false, 'dotEMA1', true);
    linkParamInput('numEMA2', 'ema2', false);
    linkParamInput('clrEMA2', 'ema2Color', false, 'dotEMA2', true);
    linkParamInput('numEMA3', 'ema3', false);
    linkParamInput('clrEMA3', 'ema3Color', false, 'dotEMA3', true);
    linkParamInput('numBBPeriod', 'bbPeriod', false);
    linkParamInput('numBBMult', 'bbMult', true);
    linkParamInput('numSTPeriod', 'stPeriod', false);
    linkParamInput('numSTMult', 'stMult', true);
    linkParamInput('numRSIPeriod', 'rsiPeriod', false);
    linkParamInput('numMACDFast', 'macdFast', false);
    linkParamInput('numMACDSlow', 'macdSlow', false);
    linkParamInput('numMACDSig', 'macdSignal', false);
    linkParamInput('numStochRSIPeriod', 'stochRsiPeriod', false);
    linkParamInput('numATRPeriod', 'atrPeriod', false);
    ['indOnIndSrc', 'indOnIndMa', 'indOnIndLen'].forEach(elId => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener('change', () => {
        const ch = app.charts[app.activeChartIndex];
        if (!ch) return;
        if (!ch.indConfig) ch.indConfig = { ...DEFAULT_IND_CONFIG };
        ch.indConfig.indOnIndSrc = document.getElementById('indOnIndSrc')?.value || 'rsi';
        ch.indConfig.indOnIndMa = document.getElementById('indOnIndMa')?.value || 'ema';
        ch.indConfig.indOnIndLen = Math.max(2, parseInt(document.getElementById('indOnIndLen')?.value, 10) || 9);
        ch.indicators.indOnInd = true;
        const srcKey = ch.indConfig.indOnIndSrc;
        if (srcKey && ch.indicators[srcKey] === false) ch.indicators[srcKey] = true;
        syncIndicatorsModalFromChart(ch);
        ch.render();
        if (typeof saveUserProfile === 'function') saveUserProfile();
      });
    });

    // Window Resize & Mobile visualViewport Resize (keeps bottom date axis + footer visible)
    window.addEventListener('resize', () => app.charts.forEach(ch => ch.resize()));
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => app.charts.forEach(ch => ch.resize()));
    }

    // Ensure all 16 chart cells exist (TradingView Ultimate 16-chart tab support)
    const gridEl = document.getElementById('chartGridArea');
    const cell0 = document.getElementById('cell-0');
    for (let i = 1; i < 16; i++) {
      if (!document.getElementById(`cell-${i}`)) {
        const clone = cell0.cloneNode(true);
        clone.id = `cell-${i}`;
        clone.dataset.index = i;
        clone.classList.remove('active');
        clone.classList.add('hidden');
        gridEl.appendChild(clone);
      }
    }

    // Init all 16 Chart Cells
    document.querySelectorAll('.chart-cell').forEach((cell, idx) => {
      app.charts.push(new ChartInstance(idx, cell));
    });

    // Global Keyboard Shortcuts & Escape Handling
    window.addEventListener('keydown', e => {
      const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
      const isTyping = (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT');

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (app.mode === 'home') {
          const homeInput = document.getElementById('homeSearchInput');
          if (homeInput) {
            homeInput.focus();
            homeInput.select();
            if (typeof renderHomeSearchResults === 'function') renderHomeSearchResults();
          }
        } else {
          if (app.mode !== 'market') setMode('market');
          const cryptoDrop = document.getElementById('cryptoDropdown');
          const cryptoSearch = document.getElementById('cryptoSearchInput');
          if (cryptoDrop) {
            cryptoDrop.classList.add('open');
            if (typeof populateCryptoDropdown === 'function') populateCryptoDropdown();
            if (cryptoSearch) setTimeout(() => { cryptoSearch.focus(); cryptoSearch.select(); }, 40);
          }
        }
        return;
      }

      if (!isTyping && !e.ctrlKey && !e.metaKey && !e.altKey && e.key === '?') {
        e.preventDefault();
        const sm = document.getElementById('shortcutsModal');
        if (sm) sm.classList.toggle('open');
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !isTyping) {
        e.preventDefault();
        undoLastDrawing();
        return;
      }

      if (e.key === 'Escape') {
        if (typeof closeChartContextMenu === 'function') closeChartContextMenu();
        if (typeof closeTextNoteModal === 'function') closeTextNoteModal();
        if (typeof closeDrawingEditModal === 'function') closeDrawingEditModal();
        if (typeof closeToolFlyouts === 'function') closeToolFlyouts();
        if (modal) modal.classList.remove('open');
        const shortcutsModal = document.getElementById('shortcutsModal');
        if (shortcutsModal) shortcutsModal.classList.remove('open');
        const homeSearchResults = document.getElementById('homeSearchResults');
        if (homeSearchResults) homeSearchResults.classList.remove('open');
        const tzDrop = document.getElementById('timezoneDropdown');
        if (tzDrop) tzDrop.classList.remove('open');
        document.querySelectorAll('.dropdown').forEach(d => d.classList.remove('open'));
        const activeChart = app.charts[app.activeChartIndex];
        if (activeChart && activeChart.tempDrawing) {
          activeChart.tempDrawing = null;
          setActiveTool('cursor');
          activeChart.render();
          return;
        }
        if (activeChart && (activeChart.selectedDrawing || activeChart.movableDrawing)) {
          activeChart.selectedDrawing = null;
          activeChart.movableDrawing = null;
          activeChart.render();
          return;
        }
        if (app.prevLayout) {
          const returnLayout = app.prevLayout;
          app.prevLayout = null;
          app.maximizedCellIndex = -1;
          setLayout(returnLayout);
        }
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && !isTyping) {
        const activeChart = app.charts[app.activeChartIndex];
        if (activeChart && activeChart.selectedDrawing && !app.lockDrawings) {
          const idx = activeChart.drawings.indexOf(activeChart.selectedDrawing);
          if (idx >= 0) {
            activeChart.drawings.splice(idx, 1);
            activeChart.selectedDrawing = null;
            activeChart.movableDrawing = null;
            if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(activeChart);
            activeChart.render();
            return;
          }
        }
      }

      if (e.key === 'Enter' && !isTyping) {
        const activeChart = app.charts[app.activeChartIndex];
        if (activeChart && activeChart.tempDrawing && Array.isArray(activeChart.tempDrawing.pts) && activeChart.tempDrawing.pts.length >= 2) {
          activeChart.drawings.push({ type: activeChart.tempDrawing.type, pts: [...activeChart.tempDrawing.pts] });
          activeChart.tempDrawing = null;
          if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(activeChart);
          if (!app.stayInDrawingMode) setActiveTool(app.activeCursorTool || 'cursor');
          activeChart.render();
          return;
        }
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey || app.mode === 'home') return;
      const openModal = document.querySelector('.modal-backdrop.open');
      if (openModal) return;

      const k = e.key.toLowerCase();
      const toolMap = {
        v: 'cursor',
        t: 'trendline',
        h: 'hline',
        i: 'vline',
        r: 'rect',
        f: 'fib',
        l: 'long',
        s: 'short',
        n: 'text',
        m: 'measure',
        b: 'brush',
        p: 'pattern'
      };
      if (toolMap[k]) {
        e.preventDefault();
        setActiveTool(toolMap[k]);
      } else if (k === 'g') {
        e.preventDefault();
        if (btnMagnetMode) btnMagnetMode.click();
      } else if (k === 'w') {
        e.preventDefault();
        if (typeof toggleWatchlistPanel === 'function') toggleWatchlistPanel();
      }
    });
