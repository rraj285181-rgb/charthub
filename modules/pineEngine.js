/**
 * ChartPhisher Pine v4/v5/v6 Execution & Strategy Backtesting Runtime
 * Uses a real AST parser (pineParser.js) + bar-by-bar interpreter + full stdlib (pineStdlib.js)
 * with backwards compatibility for classic ChartPhisher JS formula scripts.
 */

import { parsePine } from './pineParser.js';
import {
  isNa,
  nz,
  toBool,
  createColorNamespace,
  createMathNamespace,
  createStrNamespace,
  createArrayNamespace,
  createMatrixNamespace,
  createMapNamespace,
  createPineConstants,
  createStatefulTa
} from './pineStdlib.js';

export const PINE_PRESETS_V2 = {
  emaCross: `// Candora Formula: EMA 9 / 21 Crossover
const fast = ema(close, 9);
const slow = ema(close, 21);
plot(fast, { color: '#38bdf8', title: 'Fast EMA (9)', lineWidth: 2 });
plot(slow, { color: '#f59e0b', title: 'Slow EMA (21)', lineWidth: 2 });
buy = crossover(fast, slow);
sell = crossunder(fast, slow);`,

  rsiSignals: `// Candora Formula: RSI(14) Mean Reversion
const r = rsi(close, 14);
const ema20 = ema(close, 20);
plot(ema20, { color: '#a855f7', title: 'EMA 20', lineWidth: 2 });
buy = r.map((v, i) => i > 0 && r[i - 1] <= 30 && v > 30);
sell = r.map((v, i) => i > 0 && r[i - 1] >= 70 && v < 70);`,

  superTrendPro: `// Candora Formula: Dual Trend Filter
const fast = ema(close, 7);
const slow = ema(close, 25);
plot(fast, { color: '#10b981', title: 'Fast Trend (7)', lineWidth: 2 });
plot(slow, { color: '#f43f5e', title: 'Slow Trend (25)', lineWidth: 2 });
buy = crossover(fast, slow);
sell = crossunder(fast, slow);`,

  donchianBreakout: `// Candora Formula: Donchian Channel (20)
const hi = highest(high, 20);
const lo = lowest(low, 20);
const mid = hi.map((v, i) => (v !== null && lo[i] !== null) ? (v + lo[i]) / 2 : null);
plot(hi, { color: '#38bdf8', title: 'Upper Band', lineWidth: 1.6 });
plot(mid, { color: '#94a3b8', title: 'Midline', lineWidth: 1.2 });
plot(lo, { color: '#38bdf8', title: 'Lower Band', lineWidth: 1.6 });
buy = crossover(close, mid);
sell = crossunder(close, mid);`,

  vwapBand: `// Candora Formula: EMA 20 Momentum + ATR Band
const mid = ema(close, 20);
const a = atr(14);
const upper = mid.map((v, i) => v !== null ? v + a[i] * 1.5 : null);
const lower = mid.map((v, i) => v !== null ? v - a[i] * 1.5 : null);
plot(mid, { color: '#eab308', title: 'EMA 20', lineWidth: 2 });
plot(upper, { color: '#10b981', title: 'Upper ATR', lineWidth: 1.2 });
plot(lower, { color: '#f43f5e', title: 'Lower ATR', lineWidth: 1.2 });
buy = crossover(close, mid);
sell = crossunder(close, mid);`
};

function parseTimeframeMs(tf) {
  const s = String(tf || '').trim().toUpperCase();
  if (!s) return null;
  if (s === 'D' || s === '1D') return 86400000;
  if (s === 'W' || s === '1W') return 7 * 86400000;
  if (s === 'M' || s === '1M') return 30 * 86400000;
  const hMatch = s.match(/^(\d+)H$/);
  if (hMatch) return Number(hMatch[1]) * 3600000;
  const mMatch = s.match(/^(\d+)M?$/);
  if (mMatch) return Number(mMatch[1]) * 60000;
  const sMatch = s.match(/^(\d+)S$/);
  if (sMatch) return Number(sMatch[1]) * 1000;
  return null;
}

function resampleCandles(candles, tfMs) {
  if (!tfMs || candles.length === 0) return { htfCandles: candles, mapToBase: candles.map((_, i) => i) };
  const htfCandles = [];
  const bucketStarts = [];
  let curBucket = null;
  let curBar = null;

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const b = Math.floor(c[0] / tfMs) * tfMs;
    if (curBucket === null || b !== curBucket) {
      curBucket = b;
      curBar = [b, c[1], c[2], c[3], c[4], c[5] || 0];
      htfCandles.push(curBar);
      bucketStarts.push(b);
    } else {
      if (c[2] > curBar[2]) curBar[2] = c[2];
      if (c[3] < curBar[3]) curBar[3] = c[3];
      curBar[4] = c[4];
      curBar[5] += (c[5] || 0);
    }
  }

  return { htfCandles, bucketStarts };
}

class BreakSignal { }
class ContinueSignal { }
class ReturnSignal {
  constructor(value) { this.value = value; }
}

function createStrategyEngine(initialCap = 10000, defaultQtyPct = 95, commissionPct = 0, pyramiding = 1, slippagePct = 0) {
  let cash = initialCap;
  let totalCommission = 0;
  let posSide = null; // 'long' | 'short' | null
  let posQty = 0;
  let openEntriesCount = 0;
  let avgPrice = 0;
  let entryBar = -1;
  let entryId = '';
  let maxFavPrice = 0;
  const trades = [];
  const pendingEntries = [];
  const exitRules = new Map(); // id -> rule
  const equityCurve = [];
  const buySignals = [];
  const sellSignals = [];
  let hasStrategyCalls = false;

  const applySlippage = (px, dir, isExit = false) => {
    if (!Number.isFinite(px) || !slippagePct) return px;
    const rate = slippagePct / 100;
    const buying = (!isExit && dir === 'long') || (isExit && dir === 'short');
    return buying ? px * (1 + rate) : px * (1 - rate);
  };

  const markSignals = (barIdx, side) => {
    if (side === 'long') buySignals[barIdx] = true;
    else sellSignals[barIdx] = true;
  };

  const closeCurrentPos = (barIdx, exitPxRaw, closeQty = null) => {
    if (!posSide || posQty <= 0) return;
    const exitPx = applySlippage(exitPxRaw, posSide, true);
    const qty = closeQty ? Math.min(posQty, Math.abs(closeQty)) : posQty;
    const grossPnl = posSide === 'long' ? (exitPx - avgPrice) * qty : (avgPrice - exitPx) * qty;
    const fee = (avgPrice * qty + exitPx * qty) * (commissionPct / 100);
    totalCommission += fee;
    const netPnl = grossPnl - fee;
    cash += netPnl;
    trades.push({
      id: entryId,
      side: posSide.toUpperCase(),
      entryPrice: avgPrice,
      exitPrice: exitPx,
      qty,
      pnl: netPnl,
      returnPct: avgPrice > 0 ? (netPnl / (avgPrice * qty)) * 100 : 0,
      entryBar,
      barIndex: barIdx
    });
    markSignals(barIdx, posSide === 'long' ? 'short' : 'long');
    posQty -= qty;
    if (posQty <= 1e-10) {
      posQty = 0;
      openEntriesCount = 0;
      posSide = null;
      avgPrice = 0;
      entryId = '';
      exitRules.clear();
    }
  };

  const openOrReversePos = (barIdx, id, dir, rawPx, requestedQty) => {
    const side = String(dir).toLowerCase() === 'short' ? 'short' : 'long';
    const px = applySlippage(rawPx, side, false);
    if (posSide && posSide !== side) {
      closeCurrentPos(barIdx, rawPx);
    }
    if (posSide && posSide === side && openEntriesCount >= Math.max(1, pyramiding)) {
      return;
    }
    const equityNow = cash + (posSide ? (posSide === 'long' ? (px - avgPrice) * posQty : (avgPrice - px) * posQty) : 0);
    const qty = (requestedQty && requestedQty > 0)
      ? Number(requestedQty)
      : Math.max(0, (equityNow * (defaultQtyPct / 100)) / Math.max(1e-8, px));
    if (qty <= 0) return;
    if (!posSide) {
      posSide = side;
      posQty = qty;
      openEntriesCount = 1;
      avgPrice = px;
      entryBar = barIdx;
      entryId = id || side;
      maxFavPrice = px;
    } else {
      // Scale into same direction within pyramiding limit
      const totalCost = avgPrice * posQty + px * qty;
      posQty += qty;
      openEntriesCount++;
      avgPrice = totalCost / posQty;
    }
    markSignals(barIdx, side);
  };

  return {
    markUsed() { hasStrategyCalls = true; },
    isUsed() { return hasStrategyCalls; },
    onBarStart(barIdx, candle, subPath = null) {
      const [, o, h, l, c] = candle;
      const defaultPath = c >= o ? [o, l, h, c] : [o, h, l, c];
      const path = (Array.isArray(subPath) && subPath.length >= 2) ? subPath : defaultPath;
      // 1. Check pending limit/stop entries
      for (let k = pendingEntries.length - 1; k >= 0; k--) {
        const ord = pendingEntries[k];
        let fillPx = null;
        if (ord.limit !== null && !isNa(ord.limit)) {
          if (ord.dir === 'long' && l <= ord.limit) fillPx = Math.min(o, ord.limit);
          if (ord.dir === 'short' && h >= ord.limit) fillPx = Math.max(o, ord.limit);
        } else if (ord.stop !== null && !isNa(ord.stop)) {
          if (ord.dir === 'long' && h >= ord.stop) fillPx = Math.max(o, ord.stop);
          if (ord.dir === 'short' && l <= ord.stop) fillPx = Math.min(o, ord.stop);
        }
        if (fillPx !== null) {
          openOrReversePos(barIdx, ord.id, ord.dir, fillPx, ord.qty);
          pendingEntries.splice(k, 1);
        }
      }

      // 2. Check active exit rules (SL / TP / trailing) using true intrabar sub-bar path or OHLC path
      if (posSide && posQty > 0) {
        maxFavPrice = posSide === 'long' ? Math.max(maxFavPrice, h) : Math.min(maxFavPrice, l);
        for (const [, rule] of exitRules.entries()) {
          if (rule.fromEntry && rule.fromEntry !== entryId) continue;
          let tpPx = rule.limit;
          let slPx = rule.stop;
          if (tpPx === null && !isNa(rule.profit) && rule.profit > 0) {
            tpPx = posSide === 'long' ? avgPrice + rule.profit : avgPrice - rule.profit;
          }
          if (slPx === null && !isNa(rule.loss) && rule.loss > 0) {
            slPx = posSide === 'long' ? avgPrice - rule.loss : avgPrice + rule.loss;
          }
          if (!isNa(rule.trailPoints) && rule.trailPoints > 0) {
            const trailOff = nz(rule.trailOffset, rule.trailPoints);
            const activated = posSide === 'long'
              ? (maxFavPrice >= avgPrice + rule.trailPoints)
              : (maxFavPrice <= avgPrice - rule.trailPoints);
            if (activated) {
              const trailStop = posSide === 'long' ? maxFavPrice - trailOff : maxFavPrice + trailOff;
              slPx = slPx === null ? trailStop : (posSide === 'long' ? Math.max(slPx, trailStop) : Math.min(slPx, trailStop));
            }
          }

          let triggered = false;
          for (let seg = 1; seg < path.length; seg++) {
            const segLo = Math.min(path[seg - 1], path[seg]);
            const segHi = Math.max(path[seg - 1], path[seg]);
            if (slPx !== null && !isNa(slPx) && slPx >= segLo && slPx <= segHi) {
              closeCurrentPos(barIdx, slPx, rule.qty);
              triggered = true;
              break;
            }
            if (tpPx !== null && !isNa(tpPx) && tpPx >= segLo && tpPx <= segHi) {
              closeCurrentPos(barIdx, tpPx, rule.qty);
              triggered = true;
              break;
            }
          }
          if (triggered) break;
        }
      }

      // Ensure signal arrays track bar length
      if (buySignals[barIdx] === undefined) buySignals[barIdx] = false;
      if (sellSignals[barIdx] === undefined) sellSignals[barIdx] = false;
      const openPnl = posSide ? (posSide === 'long' ? (c - avgPrice) * posQty : (avgPrice - c) * posQty) : 0;
      equityCurve[barIdx] = cash + openPnl;
    },
    onBarEnd(barIdx, candle) {
      const c = candle[4];
      const openPnl = posSide ? (posSide === 'long' ? (c - avgPrice) * posQty : (avgPrice - c) * posQty) : 0;
      equityCurve[barIdx] = cash + openPnl;
    },
    entry(barIdx, closePx, id, dir, opts = {}) {
      hasStrategyCalls = true;
      if (opts.when !== undefined && !toBool(opts.when)) return;
      const limit = opts.limit !== undefined ? opts.limit : null;
      const stop = opts.stop !== undefined ? opts.stop : null;
      if (!isNa(limit) || !isNa(stop)) {
        pendingEntries.push({ id, dir, qty: opts.qty || null, limit, stop });
        return;
      }
      openOrReversePos(barIdx, id, dir, closePx, opts.qty || null);
    },
    close(barIdx, closePx, id, opts = {}) {
      hasStrategyCalls = true;
      if (opts.when !== undefined && !toBool(opts.when)) return;
      if (!posSide) return;
      if (id && entryId && id !== entryId) return;
      closeCurrentPos(barIdx, closePx, opts.qty || null);
    },
    closeAll(barIdx, closePx, opts = {}) {
      hasStrategyCalls = true;
      if (opts.when !== undefined && !toBool(opts.when)) return;
      closeCurrentPos(barIdx, closePx, null);
    },
    exit(id, fromEntry, opts = {}) {
      hasStrategyCalls = true;
      if (opts.when !== undefined && !toBool(opts.when)) return;
      exitRules.set(id || 'exit', {
        fromEntry: fromEntry || opts.from_entry || '',
        qty: opts.qty || null,
        profit: opts.profit ?? null,
        loss: opts.loss ?? null,
        limit: opts.limit ?? null,
        stop: opts.stop ?? null,
        trailPoints: opts.trail_points ?? null,
        trailOffset: opts.trail_offset ?? null
      });
    },
    cancel(id) {
      for (let i = pendingEntries.length - 1; i >= 0; i--) {
        if (pendingEntries[i].id === id) pendingEntries.splice(i, 1);
      }
    },
    cancelAll() {
      pendingEntries.length = 0;
    },
    getMetrics(closePx) {
      const openPnl = posSide ? (posSide === 'long' ? (closePx - avgPrice) * posQty : (avgPrice - closePx) * posQty) : 0;
      const wins = trades.filter((t) => t.pnl > 0).length;
      return {
        position_size: posSide ? (posSide === 'long' ? posQty : -posQty) : 0,
        position_avg_price: posSide ? avgPrice : null,
        equity: cash + openPnl,
        netprofit: cash - initialCap,
        openprofit: openPnl,
        closedtrades: trades.length,
        opentrades: posSide ? 1 : 0,
        wintrades: wins,
        losstrades: trades.length - wins
      };
    },
    buildResult(len) {
      const buyOut = new Array(len).fill(false);
      const sellOut = new Array(len).fill(false);
      for (let i = 0; i < len; i++) {
        buyOut[i] = Boolean(buySignals[i]);
        sellOut[i] = Boolean(sellSignals[i]);
      }
      if (!hasStrategyCalls) return { buyOut, sellOut, summary: null };

      const finalEquity = equityCurve[len - 1] ?? initialCap;
      const netProfit = finalEquity - initialCap;
      const wins = trades.filter((t) => t.pnl > 0).length;
      const winRate = trades.length > 0 ? (wins / trades.length) * 100 : 0;
      const grossWin = trades.filter((t) => t.pnl > 0).reduce((s, t) => s + t.pnl, 0);
      const grossLoss = Math.abs(trades.filter((t) => t.pnl < 0).reduce((s, t) => s + t.pnl, 0));
      const profitFactor = grossLoss > 0 ? grossWin / grossLoss : (grossWin > 0 ? 99 : 0);

      let peak = initialCap, maxDdPct = 0;
      for (const eq of equityCurve) {
        const val = eq ?? initialCap;
        if (val > peak) peak = val;
        const dd = peak > 0 ? ((peak - val) / peak) * 100 : 0;
        if (dd > maxDdPct) maxDdPct = dd;
      }

      return {
        buyOut,
        sellOut,
        summary: {
          totalTrades: trades.length,
          winRate,
          netProfit,
          netProfitPct: initialCap > 0 ? (netProfit / initialCap) * 100 : 0,
          maxDrawdownPct: maxDdPct,
          profitFactor,
          commissionPaid: totalCommission,
          finalEquity,
          trades
        }
      };
    }
  };
}

function executePineAST(ast, candles, options = {}) {
  const len = candles.length;
  const warnings = [];
  const colorNs = createColorNamespace();
  const mathNs = createMathNamespace();
  const strNs = createStrNamespace();
  const arrayNs = createArrayNamespace();
  const matrixNs = createMatrixNamespace();
  const mapNs = createMapNamespace();
  const consts = createPineConstants(options.symbolInfo, candles);

  let scriptTitle = 'Candora Script';
  let isOverlay = true;
  const plots = [];
  const plotcandles = [];
  const hlines = [];
  const fills = [];
  const bgcolors = new Array(len).fill(null);
  const barcolors = new Array(len).fill(null);
  const shapes = [];
  const alerts = [];
  const drawLines = [];
  const drawBoxes = [];
  const drawLabels = [];
  const drawTables = [];
  const drawPolylines = [];
  const drawLinefills = [];
  const plotHandleByCallId = new Map();
  const plotCandleByCallId = new Map();
  const hlineHandleByCallId = new Map();
  const securityCache = new Map();

  // Detect strategy(...) / indicator(...) header options upfront
  let initialCap = 10000;
  let defaultQtyPct = 95;
  let commissionPct = 0;
  let pyramiding = 1;
  let slippagePct = 0;
  for (const st of ast.body) {
    if (st.type === 'ExprStmt' && st.expr.type === 'CallExpr' && st.expr.callee.type === 'Identifier') {
      const fnName = st.expr.callee.name;
      if (fnName === 'strategy' || fnName === 'indicator' || fnName === 'study') {
        const titleArg = st.expr.args[0] || st.expr.kwargs.find((k) => k.key === 'title')?.val;
        if (titleArg && titleArg.type === 'Literal') scriptTitle = String(titleArg.value);
        const ov = st.expr.kwargs.find((k) => k.key === 'overlay')?.val;
        if (ov && ov.type === 'Literal') isOverlay = Boolean(ov.value);
        const ic = st.expr.kwargs.find((k) => k.key === 'initial_capital')?.val;
        if (ic && ic.type === 'Literal' && typeof ic.value === 'number') initialCap = ic.value;
        const dq = st.expr.kwargs.find((k) => k.key === 'default_qty_value')?.val;
        if (dq && dq.type === 'Literal' && typeof dq.value === 'number') defaultQtyPct = Math.min(100, Math.max(1, dq.value));
        const cm = st.expr.kwargs.find((k) => k.key === 'commission_value')?.val;
        if (cm && cm.type === 'Literal' && typeof cm.value === 'number') commissionPct = cm.value;
        const pyr = st.expr.kwargs.find((k) => k.key === 'pyramiding')?.val;
        if (pyr && pyr.type === 'Literal' && typeof pyr.value === 'number') pyramiding = Math.max(1, Math.round(pyr.value));
        const slp = st.expr.kwargs.find((k) => k.key === 'slippage' || k.key === 'slippage_pct')?.val;
        if (slp && slp.type === 'Literal' && typeof slp.value === 'number') slippagePct = Math.max(0, slp.value);
      }
    }
  }

  const stratEngine = createStrategyEngine(initialCap, defaultQtyPct, commissionPct, pyramiding, slippagePct);

  // Pre-bucket optional 1m/intrabar candles per HTF parent bar for deep tick-level backtest execution
  let intrabarPaths = null;
  if (!options._isSubExpr && Array.isArray(options.intrabarCandles) && options.intrabarCandles.length > 0 && len > 0) {
    intrabarPaths = new Array(len);
    const subBars = [...options.intrabarCandles].filter(b => Array.isArray(b) && Number.isFinite(b[0]) && Number.isFinite(b[4])).sort((a, b) => a[0] - b[0]);
    let sPtr = 0;
    for (let bi = 0; bi < len; bi++) {
      const startTs = candles[bi][0];
      const nextTs = (bi + 1 < len) ? candles[bi + 1][0] : Infinity;
      while (sPtr < subBars.length && subBars[sPtr][0] < startTs) sPtr++;
      const pts = [];
      let scan = sPtr;
      while (scan < subBars.length && subBars[scan][0] < nextTs) {
        const sb = subBars[scan];
        pts.push(sb[1]);
        if (sb[4] >= sb[1]) pts.push(sb[3], sb[2], sb[4]);
        else pts.push(sb[2], sb[3], sb[4]);
        scan++;
      }
      if (pts.length >= 2) intrabarPaths[bi] = pts;
      sPtr = scan;
    }
  }

  let curBar = 0;
  const barCtx = {
    open: () => candles[curBar][1],
    high: () => candles[curBar][2],
    low: () => candles[curBar][3],
    close: () => candles[curBar][4],
    volume: () => candles[curBar][5] || 0,
    prevClose: () => (curBar > 0 ? candles[curBar - 1][4] : null),
    time: () => candles[curBar][0]
  };
  const ta = createStatefulTa(barCtx);

  // Per-scope variable storage + per-bar variable history for `myVar[n]`
  const rootScope = {
    vars: Object.create(null),
    persistent: Object.create(null),
    history: Object.create(null), // name -> Array of values per bar
    funcs: Object.create(null),
    methods: Object.create(null),
    types: Object.create(null),
    parent: null
  };

  // Expression-level history for `(expr)[n]`
  const exprHistory = new Map();
  const callStack = [];
  const callScopeKey = (id) => (callStack.length ? `${callStack.join('/')}/${id}` : String(id));

  const getBuiltinVar = (name, offset = 0) => {
    const idx = curBar - offset;
    if (idx < 0 || idx >= len) return null;
    const c = candles[idx];
    switch (name) {
      case 'open': return c[1];
      case 'high': return c[2];
      case 'low': return c[3];
      case 'close': return c[4];
      case 'volume': return c[5] || 0;
      case 'hl2': return (c[2] + c[3]) / 2;
      case 'hlc3': return (c[2] + c[3] + c[4]) / 3;
      case 'ohlc4': return (c[1] + c[2] + c[3] + c[4]) / 4;
      case 'hlcc4': return (c[2] + c[3] + c[4] + c[4]) / 4;
      case 'bar_index': return idx;
      case 'time':
      case 'time_close': return c[0];
      default: return undefined;
    }
  };

  const resolveVar = (scope, name, offset = 0) => {
    const bVal = getBuiltinVar(name, offset);
    if (bVal !== undefined) return bVal;
    let s = scope;
    while (s) {
      if (offset === 0) {
        if (name in s.vars) return s.vars[name];
        if (name in s.persistent) return s.persistent[name];
      } else {
        if (s.history[name]) {
          const hist = s.history[name];
          const targetBar = curBar - offset;
          if (targetBar >= 0 && targetBar < hist.length) return hist[targetBar];
          return null;
        }
      }
      s = s.parent;
    }
    return undefined;
  };

  const setVar = (scope, name, val, reassign = false) => {
    if (reassign) {
      let s = scope;
      while (s) {
        if (name in s.persistent) {
          s.persistent[name] = val;
          if (!s.history[name]) s.history[name] = [];
          s.history[name][curBar] = val;
          return;
        }
        if (name in s.vars) {
          s.vars[name] = val;
          if (!s.history[name]) s.history[name] = [];
          s.history[name][curBar] = val;
          return;
        }
        s = s.parent;
      }
    }
    scope.vars[name] = val;
    if (!scope.history[name]) scope.history[name] = [];
    scope.history[name][curBar] = val;
  };

  const resolveArgs = (callNode, scope) => {
    const pos = callNode.args.map((a) => evalExpr(a, scope));
    const kw = Object.create(null);
    for (const k of callNode.kwargs) {
      kw[k.key] = evalExpr(k.val, scope);
    }
    return { pos, kw };
  };

  const pickArg = (pos, kw, idx, ...names) => {
    for (const n of names) {
      if (n in kw) return kw[n];
    }
    return pos[idx];
  };

  // Drawing Object Managers (line, box, label)
  const makeDrawId = (list, obj) => {
    if (list.length >= 600) list.shift();
    list.push(obj);
    return obj;
  };

  const lineApi = {
    new(pos, kw) {
      const obj = {
        __kind: 'line',
        deleted: false,
        x1: nz(pickArg(pos, kw, 0, 'x1'), curBar),
        y1: pickArg(pos, kw, 1, 'y1'),
        x2: nz(pickArg(pos, kw, 2, 'x2'), curBar),
        y2: pickArg(pos, kw, 3, 'y2'),
        xloc: pickArg(pos, kw, 4, 'xloc') || 'bar_index',
        extend: pickArg(pos, kw, 5, 'extend') || 'none',
        color: pickArg(pos, kw, 6, 'color') || '#38bdf8',
        style: pickArg(pos, kw, 7, 'style') || 'solid',
        width: nz(pickArg(pos, kw, 8, 'width'), 1.5)
      };
      return makeDrawId(drawLines, obj);
    },
    set_xy1: (l, x, y) => { if (l) { l.x1 = x; l.y1 = y; } return null; },
    set_xy2: (l, x, y) => { if (l) { l.x2 = x; l.y2 = y; } return null; },
    set_x1: (l, x) => { if (l) l.x1 = x; return null; },
    set_y1: (l, y) => { if (l) l.y1 = y; return null; },
    set_x2: (l, x) => { if (l) l.x2 = x; return null; },
    set_y2: (l, y) => { if (l) l.y2 = y; return null; },
    set_color: (l, c) => { if (l) l.color = c; return null; },
    set_width: (l, w) => { if (l) l.width = w; return null; },
    set_style: (l, s) => { if (l) l.style = s; return null; },
    set_extend: (l, e) => { if (l) l.extend = e; return null; },
    get_x1: (l) => l?.x1 ?? null,
    get_y1: (l) => l?.y1 ?? null,
    get_x2: (l) => l?.x2 ?? null,
    get_y2: (l) => l?.y2 ?? null,
    delete: (l) => { if (l) l.deleted = true; return null; },
    copy: (l) => (l ? makeDrawId(drawLines, { ...l }) : null)
  };

  const boxApi = {
    new(pos, kw) {
      const obj = {
        __kind: 'box',
        deleted: false,
        left: nz(pickArg(pos, kw, 0, 'left'), curBar),
        top: pickArg(pos, kw, 1, 'top'),
        right: nz(pickArg(pos, kw, 2, 'right'), curBar),
        bottom: pickArg(pos, kw, 3, 'bottom'),
        border_color: pickArg(pos, kw, 4, 'border_color') || '#38bdf8',
        border_width: nz(pickArg(pos, kw, 5, 'border_width'), 1),
        border_style: pickArg(pos, kw, 6, 'border_style') || 'solid',
        extend: pickArg(pos, kw, 7, 'extend') || 'none',
        xloc: pickArg(pos, kw, 8, 'xloc') || 'bar_index',
        bgcolor: pickArg(pos, kw, 9, 'bgcolor') || 'rgba(56, 189, 248, 0.16)',
        text: pickArg(pos, kw, 10, 'text') || '',
        text_color: pickArg(pos, kw, 12, 'text_color') || '#f8fafc'
      };
      return makeDrawId(drawBoxes, obj);
    },
    set_left: (b, v) => { if (b) b.left = v; return null; },
    set_top: (b, v) => { if (b) b.top = v; return null; },
    set_right: (b, v) => { if (b) b.right = v; return null; },
    set_bottom: (b, v) => { if (b) b.bottom = v; return null; },
    set_lefttop: (b, x, y) => { if (b) { b.left = x; b.top = y; } return null; },
    set_rightbottom: (b, x, y) => { if (b) { b.right = x; b.bottom = y; } return null; },
    set_bgcolor: (b, c) => { if (b) b.bgcolor = c; return null; },
    set_border_color: (b, c) => { if (b) b.border_color = c; return null; },
    set_border_width: (b, w) => { if (b) b.border_width = w; return null; },
    set_extend: (b, e) => { if (b) b.extend = e; return null; },
    set_text: (b, t) => { if (b) b.text = t; return null; },
    set_text_color: (b, c) => { if (b) b.text_color = c; return null; },
    get_left: (b) => b?.left ?? null,
    get_top: (b) => b?.top ?? null,
    get_right: (b) => b?.right ?? null,
    get_bottom: (b) => b?.bottom ?? null,
    delete: (b) => { if (b) b.deleted = true; return null; },
    copy: (b) => (b ? makeDrawId(drawBoxes, { ...b }) : null)
  };

  const labelApi = {
    new(pos, kw) {
      const obj = {
        __kind: 'label',
        deleted: false,
        x: nz(pickArg(pos, kw, 0, 'x'), curBar),
        y: pickArg(pos, kw, 1, 'y'),
        text: String(pickArg(pos, kw, 2, 'text') ?? ''),
        xloc: pickArg(pos, kw, 3, 'xloc') || 'bar_index',
        yloc: pickArg(pos, kw, 4, 'yloc') || 'price',
        color: pickArg(pos, kw, 5, 'color') || '#3b82f6',
        style: pickArg(pos, kw, 6, 'style') || 'label_up',
        textcolor: pickArg(pos, kw, 7, 'textcolor') || '#f8fafc',
        size: pickArg(pos, kw, 8, 'size') || 'normal'
      };
      return makeDrawId(drawLabels, obj);
    },
    set_xy: (lb, x, y) => { if (lb) { lb.x = x; lb.y = y; } return null; },
    set_x: (lb, x) => { if (lb) lb.x = x; return null; },
    set_y: (lb, y) => { if (lb) lb.y = y; return null; },
    set_text: (lb, t) => { if (lb) lb.text = String(t ?? ''); return null; },
    set_color: (lb, c) => { if (lb) lb.color = c; return null; },
    set_textcolor: (lb, c) => { if (lb) lb.textcolor = c; return null; },
    set_style: (lb, s) => { if (lb) lb.style = s; return null; },
    set_yloc: (lb, yl) => { if (lb) lb.yloc = yl; return null; },
    get_x: (lb) => lb?.x ?? null,
    get_y: (lb) => lb?.y ?? null,
    get_text: (lb) => lb?.text ?? '',
    delete: (lb) => { if (lb) lb.deleted = true; return null; },
    copy: (lb) => (lb ? makeDrawId(drawLabels, { ...lb }) : null)
  };

  const tableApi = {
    new(pos, kw) {
      const cols = Math.max(1, Math.min(20, Math.round(nz(pickArg(pos, kw, 1, 'columns'), 2))));
      const rows = Math.max(1, Math.min(30, Math.round(nz(pickArg(pos, kw, 2, 'rows'), 2))));
      const obj = {
        __kind: 'table',
        deleted: false,
        position: pickArg(pos, kw, 0, 'position') || 'top_right',
        columns: cols,
        rows,
        bgcolor: pickArg(pos, kw, 3, 'bgcolor') || 'rgba(15, 23, 42, 0.88)',
        frame_color: pickArg(pos, kw, 4, 'frame_color') || '#334155',
        frame_width: nz(pickArg(pos, kw, 5, 'frame_width'), 1),
        border_color: pickArg(pos, kw, 6, 'border_color') || '#1e293b',
        border_width: nz(pickArg(pos, kw, 7, 'border_width'), 1),
        cells: Array.from({ length: rows }, () => Array.from({ length: cols }, () => null))
      };
      return makeDrawId(drawTables, obj);
    },
    cell(tb, pos, kw) {
      if (!tb || tb.__kind !== 'table') return null;
      const col = Math.round(nz(pickArg(pos, kw, 0, 'column'), 0));
      const row = Math.round(nz(pickArg(pos, kw, 1, 'row'), 0));
      if (row < 0 || row >= tb.rows || col < 0 || col >= tb.columns) return null;
      const prev = tb.cells[row][col] || {};
      tb.cells[row][col] = {
        text: String(pickArg(pos, kw, 2, 'text') ?? prev.text ?? ''),
        text_color: pickArg(pos, kw, 5, 'text_color') || prev.text_color || '#f8fafc',
        text_halign: pickArg(pos, kw, 6, 'text_halign') || prev.text_halign || 'center',
        bgcolor: pickArg(pos, kw, 8, 'bgcolor') || prev.bgcolor || null,
        text_size: pickArg(pos, kw, 9, 'text_size') || prev.text_size || 'small'
      };
      return null;
    },
    cell_set_text: (tb, c, r, t) => { if (tb?.cells?.[r]?.[c]) tb.cells[r][c].text = String(t ?? ''); return null; },
    cell_set_bgcolor: (tb, c, r, bg) => { if (tb?.cells?.[r]?.[c]) tb.cells[r][c].bgcolor = bg; return null; },
    cell_set_text_color: (tb, c, r, tc) => { if (tb?.cells?.[r]?.[c]) tb.cells[r][c].text_color = tc; return null; },
    cell_set_text_halign: (tb, c, r, ha) => { if (tb?.cells?.[r]?.[c]) tb.cells[r][c].text_halign = String(ha || 'center'); return null; },
    cell_set_text_size: (tb, c, r, sz) => { if (tb?.cells?.[r]?.[c]) tb.cells[r][c].text_size = String(sz || 'small'); return null; },
    clear: (tb) => { if (tb?.cells) tb.cells = tb.cells.map((row) => row.map(() => null)); return null; },
    delete: (tb) => { if (tb) tb.deleted = true; return null; }
  };

  const chartPointApi = {
    from_index: (idx, price) => ({ __kind: 'chart_point', index: idx, time: null, price }),
    from_time: (t, price) => ({ __kind: 'chart_point', index: null, time: t, price }),
    now: (price) => ({ __kind: 'chart_point', index: curBar, time: barCtx.time(), price })
  };

  const polylineApi = {
    new(pos, kw) {
      const pts = pickArg(pos, kw, 0, 'points');
      const obj = {
        __kind: 'polyline',
        deleted: false,
        points: Array.isArray(pts) ? pts.map((p) => ({ ...p })) : [],
        curved: Boolean(pickArg(pos, kw, 1, 'curved')),
        closed: Boolean(pickArg(pos, kw, 2, 'closed')),
        xloc: pickArg(pos, kw, 3, 'xloc') || 'bar_index',
        line_color: pickArg(pos, kw, 4, 'line_color') || '#38bdf8',
        fill_color: pickArg(pos, kw, 5, 'fill_color') || null,
        line_style: pickArg(pos, kw, 6, 'line_style') || 'solid',
        line_width: nz(pickArg(pos, kw, 7, 'line_width'), 1.5)
      };
      return makeDrawId(drawPolylines, obj);
    },
    delete: (pl) => { if (pl) pl.deleted = true; return null; }
  };

  const linefillApi = {
    new(pos, kw) {
      const l1 = pickArg(pos, kw, 0, 'line1');
      const l2 = pickArg(pos, kw, 1, 'line2');
      const col = pickArg(pos, kw, 2, 'color') || 'rgba(56, 189, 248, 0.16)';
      const obj = { __kind: 'linefill', deleted: false, line1: l1, line2: l2, color: col };
      return makeDrawId(drawLinefills, obj);
    },
    set_color: (lf, c) => { if (lf) lf.color = c; return null; },
    delete: (lf) => { if (lf) lf.deleted = true; return null; }
  };

  // Input helpers supporting both positional and keyword args
  const inputApi = {
    int: (pos, kw) => {
      const v = pickArg(pos, kw, 0, 'defval');
      return isNa(v) ? 0 : Math.round(Number(v));
    },
    float: (pos, kw) => {
      const v = pickArg(pos, kw, 0, 'defval');
      return isNa(v) ? 0 : Number(v);
    },
    bool: (pos, kw) => Boolean(pickArg(pos, kw, 0, 'defval')),
    string: (pos, kw) => String(pickArg(pos, kw, 0, 'defval') ?? ''),
    source: (pos, kw) => {
      const v = pickArg(pos, kw, 0, 'defval');
      return isNa(v) ? barCtx.close() : v;
    },
    color: (pos, kw) => pickArg(pos, kw, 0, 'defval') || '#38bdf8',
    timeframe: (pos, kw) => String(pickArg(pos, kw, 0, 'defval') ?? ''),
    session: (pos, kw) => String(pickArg(pos, kw, 0, 'defval') ?? ''),
    symbol: (pos, kw) => String(pickArg(pos, kw, 0, 'defval') ?? ''),
    price: (pos, kw) => Number(pickArg(pos, kw, 0, 'defval') || 0),
    call: (pos, kw) => pickArg(pos, kw, 0, 'defval')
  };

  function evalSecurity(callNode, scope) {
    const cKey = callScopeKey(callNode.callId);
    if (!securityCache.has(cKey)) {
      const symVal = evalExpr(callNode.args[0], scope);
      const tfVal = evalExpr(callNode.args[1], scope);
      const exprAst = callNode.args[2] || callNode.kwargs.find((k) => k.key === 'expression')?.val;
      const lookaheadVal = callNode.args[4] || callNode.kwargs.find((k) => k.key === 'lookahead')?.val;
      const lookaheadOn = lookaheadVal ? evalExpr(lookaheadVal, scope) === 'lookahead_on' : false;

      const tfMs = parseTimeframeMs(tfVal);
      if (!tfMs || !exprAst) {
        if (!tfMs) warnings.push(`request.security: unsupported timeframe "${tfVal}" — using current chart timeframe.`);
        securityCache.set(cKey, null);
      } else {
        const curTicker = String(consts.syminfo.ticker || '').toUpperCase();
        const reqSym = String(symVal || '').toUpperCase();
        const extMap = options.externalSymbols || {};
        const extKey = Object.keys(extMap).find((k) => k.toUpperCase() === reqSym || reqSym.endsWith(':' + k.toUpperCase()));
        let sourceCandles = candles;
        if (extKey && Array.isArray(extMap[extKey]) && extMap[extKey].length > 0) {
          sourceCandles = extMap[extKey];
        } else if (reqSym && !reqSym.includes(curTicker) && reqSym !== consts.syminfo.tickerid.toUpperCase()) {
          warnings.push(`request.security("${symVal}"): external symbol data not loaded; resampled active symbol instead.`);
        }
        const { htfCandles, bucketStarts } = resampleCandles(sourceCandles, tfMs);
        const subAst = {
          type: 'Program',
          body: [{ type: 'ExprStmt', expr: exprAst }]
        };
        const htfSeries = evalSubExpressionSeries(htfCandles, subAst, options);
        const baseOut = new Array(len).fill(null);
        let hIdx = 0;
        for (let i = 0; i < len; i++) {
          const ts = candles[i][0];
          const b = Math.floor(ts / tfMs) * tfMs;
          while (hIdx + 1 < bucketStarts.length && bucketStarts[hIdx + 1] <= b) {
            hIdx++;
          }
          const targetIdx = lookaheadOn ? hIdx : Math.max(-1, hIdx - 1);
          baseOut[i] = targetIdx >= 0 ? htfSeries[targetIdx] : null;
        }
        securityCache.set(cKey, baseOut);
      }
    }
    const cached = securityCache.get(cKey);
    if (cached) return cached[curBar];
    const exprAst = callNode.args[2] || callNode.kwargs.find((k) => k.key === 'expression')?.val;
    return exprAst ? evalExpr(exprAst, scope) : null;
  }

  function evalSecurityLowerTf(callNode, scope) {
    const cKey = 'ltf_' + callScopeKey(callNode.callId);
    const exprAst = callNode.args[2] || callNode.kwargs.find((k) => k.key === 'expression')?.val;
    if (!securityCache.has(cKey)) {
      const symVal = evalExpr(callNode.args[0], scope);
      const tfVal = evalExpr(callNode.args[1], scope);
      const tfMs = parseTimeframeMs(tfVal);
      const reqSym = String(symVal || '').toUpperCase();
      const extMap = options.externalSymbols || {};
      const extKey = Object.keys(extMap).find((k) => k.toUpperCase() === reqSym || reqSym.endsWith(':' + k.toUpperCase()));
      let subCandles = Array.isArray(options.lowerTfCandles) && options.lowerTfCandles.length > 0
        ? options.lowerTfCandles
        : (Array.isArray(options.intrabarCandles) && options.intrabarCandles.length > 0 ? options.intrabarCandles : null);
      if (extKey && Array.isArray(extMap[extKey]) && extMap[extKey].length > 0) {
        subCandles = extMap[extKey];
      }

      if (subCandles && subCandles.length > 0 && exprAst) {
        const sortedSub = [...subCandles]
          .filter(b => Array.isArray(b) && Number.isFinite(Number(b[0])) && Number.isFinite(Number(b[4])))
          .sort((a, b) => a[0] - b[0]);
        const evalBars = (tfMs && sortedSub.length >= 2 && Math.abs(sortedSub[1][0] - sortedSub[0][0]) * (sortedSub[0][0] < 1e11 ? 1000 : 1) < tfMs)
          ? resampleCandles(sortedSub, tfMs).htfCandles
          : sortedSub;
        const subAst = { type: 'Program', body: [{ type: 'ExprStmt', expr: exprAst }] };
        const subSeries = evalSubExpressionSeries(evalBars, subAst, options);
        const grouped = Array.from({ length: len }, () => []);
        let ptr = 0;
        for (let bi = 0; bi < len; bi++) {
          const barStart = candles[bi][0];
          const barNext = (bi + 1 < len) ? candles[bi + 1][0] : Infinity;
          while (ptr < evalBars.length && evalBars[ptr][0] < barStart) ptr++;
          let scan = ptr;
          while (scan < evalBars.length && evalBars[scan][0] < barNext) {
            if (subSeries[scan] !== null && subSeries[scan] !== undefined) grouped[bi].push(subSeries[scan]);
            scan++;
          }
        }
        securityCache.set(cKey, grouped);
      } else {
        securityCache.set(cKey, null);
      }
    }
    const cached = securityCache.get(cKey);
    if (cached) return [...(cached[curBar] || [])];
    if (!exprAst) return [];
    const v = evalExpr(exprAst, scope);
    return (v !== null && v !== undefined) ? [v] : [];
  }

  function evalMethodCall(objVal, prop, pos, kw, callNode, scope) {
    // Array method syntax: arr.push(x), arr.get(i), etc.
    if (Array.isArray(objVal) && typeof arrayNs[prop] === 'function') {
      return arrayNs[prop](objVal, ...pos);
    }
    // String method syntax: s.contains(sub), etc.
    if (typeof objVal === 'string' && typeof strNs[prop] === 'function') {
      return strNs[prop](objVal, ...pos);
    }
    // Matrix / Map / Drawing method syntax
    if (objVal && typeof objVal === 'object') {
      if (objVal.__kind === 'matrix' && typeof matrixNs[prop] === 'function') return matrixNs[prop](objVal, ...pos);
      if (objVal.__kind === 'map' && typeof mapNs[prop] === 'function') return mapNs[prop](objVal, ...pos);
      if (objVal.__kind === 'line' && typeof lineApi[prop] === 'function') return lineApi[prop](objVal, ...pos);
      if (objVal.__kind === 'box' && typeof boxApi[prop] === 'function') return boxApi[prop](objVal, ...pos);
      if (objVal.__kind === 'label' && typeof labelApi[prop] === 'function') return labelApi[prop](objVal, ...pos);
      if (objVal.__kind === 'table') {
        if (prop === 'cell') return tableApi.cell(objVal, pos, kw);
        if (typeof tableApi[prop] === 'function') return tableApi[prop](objVal, ...pos);
      }
      if (objVal.__kind === 'polyline' && typeof polylineApi[prop] === 'function') return polylineApi[prop](objVal, ...pos);
      if (objVal.__kind === 'linefill' && typeof linefillApi[prop] === 'function') return linefillApi[prop](objVal, ...pos);
    }
    // UDT constructor: MyType.new(...)
    if (objVal && objVal.__udtType && prop === 'new') {
      const inst = { __udtName: objVal.name };
      objVal.fields.forEach((f, idx) => {
        inst[f.name] = pos[idx] !== undefined ? pos[idx] : (kw[f.name] !== undefined ? kw[f.name] : (f.defaultExpr ? evalExpr(f.defaultExpr, scope) : null));
      });
      return inst;
    }
    // Custom Pine `method` dispatch: `obj.myMethod(arg1, ...)`
    if (objVal !== undefined && objVal !== null) {
      let s = scope;
      while (s) {
        if (s.methods[prop]) {
          return evalUserFunction(s.methods[prop], callNode, scope, objVal);
        }
        s = s.parent;
      }
    }
    return undefined;
  }

  function evalBuiltinNamespaceCall(nsName, fnName, callNode, scope) {
    const callId = callScopeKey(callNode.callId);

    // request.security / request.security_lower_tf / security
    if ((nsName === 'request' && fnName === 'security') || (!nsName && fnName === 'security')) {
      return evalSecurity(callNode, scope);
    }
    if (nsName === 'request' && fnName === 'security_lower_tf') {
      return evalSecurityLowerTf(callNode, scope);
    }

    const { pos, kw } = resolveArgs(callNode, scope);

    if (nsName === 'ta') {
      if (fnName === 'sma') return ta.sma(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'));
      if (fnName === 'ema') return ta.ema(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'));
      if (fnName === 'rma') return ta.rma(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'));
      if (fnName === 'wma') return ta.wma(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'));
      if (fnName === 'swma') return ta.swma(callId, pickArg(pos, kw, 0, 'source'));
      if (fnName === 'vwma') return ta.vwma(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'));
      if (fnName === 'hma') return ta.hma(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'));
      if (fnName === 'alma') return ta.alma(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'), pickArg(pos, kw, 2, 'offset'), pickArg(pos, kw, 3, 'sigma'));
      if (fnName === 'linreg') return ta.linreg(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'), pickArg(pos, kw, 2, 'offset'));
      if (fnName === 'median') return ta.median(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'));
      if (fnName === 'rsi') return ta.rsi(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'));
      if (fnName === 'atr') return ta.atr(callId, pickArg(pos, kw, 0, 'length'));
      if (fnName === 'tr') return ta.tr();
      if (fnName === 'macd') return ta.macd(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'fastlen'), pickArg(pos, kw, 2, 'slowlen'), pickArg(pos, kw, 3, 'siglen'));
      if (fnName === 'bb') return ta.bb(callId, pickArg(pos, kw, 0, 'series', 'source'), pickArg(pos, kw, 1, 'length'), pickArg(pos, kw, 2, 'mult'));
      if (fnName === 'bbw') return ta.bbw(callId, pickArg(pos, kw, 0, 'series', 'source'), pickArg(pos, kw, 1, 'length'), pickArg(pos, kw, 2, 'mult'));
      if (fnName === 'kc') return ta.kc(callId, pickArg(pos, kw, 0, 'series', 'source'), pickArg(pos, kw, 1, 'length'), pickArg(pos, kw, 2, 'mult'), pickArg(pos, kw, 3, 'useTrueRange'));
      if (fnName === 'kcw') return ta.kcw(callId, pickArg(pos, kw, 0, 'series', 'source'), pickArg(pos, kw, 1, 'length'), pickArg(pos, kw, 2, 'mult'), pickArg(pos, kw, 3, 'useTrueRange'));
      if (fnName === 'supertrend') return ta.supertrend(callId, pickArg(pos, kw, 0, 'factor'), pickArg(pos, kw, 1, 'atrPeriod'));
      if (fnName === 'dmi') return ta.dmi(callId, pickArg(pos, kw, 0, 'diLength'), pickArg(pos, kw, 1, 'adxSmoothing'));
      if (fnName === 'sar') return ta.sar(callId, pickArg(pos, kw, 0, 'start'), pickArg(pos, kw, 1, 'inc'), pickArg(pos, kw, 2, 'max'));
      if (fnName === 'highest') return ta.highest(callId, pos[0], pos[1]);
      if (fnName === 'lowest') return ta.lowest(callId, pos[0], pos[1]);
      if (fnName === 'highestbars') return ta.highestbars(callId, pos[0], pos[1]);
      if (fnName === 'lowestbars') return ta.lowestbars(callId, pos[0], pos[1]);
      if (fnName === 'pivothigh') return ta.pivothigh(callId, pos[0], pos[1], pos[2]);
      if (fnName === 'pivotlow') return ta.pivotlow(callId, pos[0], pos[1], pos[2]);
      if (fnName === 'crossover') return ta.crossover(callId, pos[0], pos[1]);
      if (fnName === 'crossunder') return ta.crossunder(callId, pos[0], pos[1]);
      if (fnName === 'cross') return ta.cross(callId, pos[0], pos[1]);
      if (fnName === 'change') return ta.change(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'));
      if (fnName === 'mom') return ta.mom(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'));
      if (fnName === 'roc') return ta.roc(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'));
      if (fnName === 'rising') return ta.rising(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'));
      if (fnName === 'falling') return ta.falling(callId, pickArg(pos, kw, 0, 'source'), pickArg(pos, kw, 1, 'length'));
      if (fnName === 'valuewhen') return ta.valuewhen(callId, pos[0], pos[1], pos[2]);
      if (fnName === 'barssince') return ta.barssince(callId, pos[0]);
      if (fnName === 'stdev') return ta.stdev(callId, pos[0], pos[1], pos[2]);
      if (fnName === 'variance') return ta.variance(callId, pos[0], pos[1], pos[2]);
      if (fnName === 'dev') return ta.dev(callId, pos[0], pos[1]);
      if (fnName === 'stoch') return ta.stoch(callId, pos[0], pos[1], pos[2], pos[3]);
      if (fnName === 'wpr') return ta.wpr(callId, pos[0]);
      if (fnName === 'cci') return ta.cci(callId, pos[0], pos[1]);
      if (fnName === 'mfi') return ta.mfi(callId, pos[0], pos[1]);
      if (fnName === 'cmo') return ta.cmo(callId, pos[0], pos[1]);
      if (fnName === 'tsi') return ta.tsi(callId, pos[0], pos[1], pos[2]);
      if (fnName === 'cog') return ta.cog(callId, pos[0], pos[1]);
      if (fnName === 'cum') return ta.cum(callId, pos[0]);
      if (fnName === 'vwap') return ta.vwap(callId, pos[0]);
      if (fnName === 'correlation') return ta.correlation(callId, pos[0], pos[1], pos[2]);
      if (fnName === 'percentrank') return ta.percentrank(callId, pos[0], pos[1]);
      if (fnName === 'range') return ta.range(callId, pos[0], pos[1]);
      if (fnName === 'mode') return ta.mode(callId, pos[0], pos[1]);
      if (fnName === 'percentile_linear_interpolation') return ta.percentile_linear_interpolation(callId, pos[0], pos[1], pos[2]);
      if (fnName === 'percentile_nearest_rank') return ta.percentile_nearest_rank(callId, pos[0], pos[1], pos[2]);
      throw new Error(`Unsupported ta.${fnName}()`);
    }

    if (nsName === 'math' && typeof mathNs[fnName] === 'function') {
      return mathNs[fnName](...pos);
    }
    if (nsName === 'str' && typeof strNs[fnName] === 'function') {
      return strNs[fnName](...pos);
    }
    if (nsName === 'array' && typeof arrayNs[fnName] === 'function') {
      return arrayNs[fnName](...pos);
    }
    if (nsName === 'matrix' && typeof matrixNs[fnName] === 'function') {
      return matrixNs[fnName](...pos);
    }
    if (nsName === 'map' && typeof mapNs[fnName] === 'function') {
      return mapNs[fnName](...pos);
    }
    if (nsName === 'color' && typeof colorNs[fnName] === 'function') {
      return colorNs[fnName](...pos);
    }
    if (nsName === 'input') {
      const handler = inputApi[fnName];
      if (handler) return handler(pos, kw);
    }
    if (nsName === 'line') {
      if (fnName === 'new') return lineApi.new(pos, kw);
      if (typeof lineApi[fnName] === 'function') return lineApi[fnName](...pos);
    }
    if (nsName === 'box') {
      if (fnName === 'new') return boxApi.new(pos, kw);
      if (typeof boxApi[fnName] === 'function') return boxApi[fnName](...pos);
    }
    if (nsName === 'label') {
      if (fnName === 'new') return labelApi.new(pos, kw);
      if (typeof labelApi[fnName] === 'function') return labelApi[fnName](...pos);
    }
    if (nsName === 'table') {
      if (fnName === 'new') return tableApi.new(pos, kw);
      if (fnName === 'cell') return tableApi.cell(pos[0], pos.slice(1), kw);
      if (typeof tableApi[fnName] === 'function') return tableApi[fnName](...pos);
    }
    if (nsName === 'polyline') {
      if (fnName === 'new') return polylineApi.new(pos, kw);
      if (typeof polylineApi[fnName] === 'function') return polylineApi[fnName](...pos);
    }
    if (nsName === 'linefill') {
      if (fnName === 'new') return linefillApi.new(pos, kw);
      if (typeof linefillApi[fnName] === 'function') return linefillApi[fnName](...pos);
    }
    if (nsName === 'chart_point' && typeof chartPointApi[fnName] === 'function') {
      return chartPointApi[fnName](...pos);
    }
    if (nsName === 'strategy') {
      if (fnName === 'entry') {
        const id = pickArg(pos, kw, 0, 'id');
        const dir = pickArg(pos, kw, 1, 'direction');
        stratEngine.entry(curBar, barCtx.close(), id, dir, {
          qty: pickArg(pos, kw, 2, 'qty'),
          limit: pickArg(pos, kw, 3, 'limit'),
          stop: pickArg(pos, kw, 4, 'stop'),
          when: kw.when
        });
        return null;
      }
      if (fnName === 'order') {
        const id = pickArg(pos, kw, 0, 'id');
        const dir = pickArg(pos, kw, 1, 'direction');
        stratEngine.entry(curBar, barCtx.close(), id, dir, {
          qty: pickArg(pos, kw, 2, 'qty'),
          limit: pickArg(pos, kw, 3, 'limit'),
          stop: pickArg(pos, kw, 4, 'stop'),
          when: kw.when
        });
        return null;
      }
      if (fnName === 'close') {
        const id = pickArg(pos, kw, 0, 'id');
        stratEngine.close(curBar, barCtx.close(), id, { qty: kw.qty, when: kw.when });
        return null;
      }
      if (fnName === 'close_all') {
        stratEngine.closeAll(curBar, barCtx.close(), { when: kw.when });
        return null;
      }
      if (fnName === 'exit') {
        const id = pickArg(pos, kw, 0, 'id');
        const fromEntry = pickArg(pos, kw, 1, 'from_entry');
        stratEngine.exit(id, fromEntry, {
          qty: pickArg(pos, kw, 2, 'qty'),
          profit: pickArg(pos, kw, 3, 'profit'),
          limit: pickArg(pos, kw, 4, 'limit'),
          loss: pickArg(pos, kw, 5, 'loss'),
          stop: pickArg(pos, kw, 6, 'stop'),
          trail_points: pickArg(pos, kw, 7, 'trail_points'),
          trail_offset: pickArg(pos, kw, 8, 'trail_offset'),
          when: kw.when
        });
        return null;
      }
      if (fnName === 'cancel') { stratEngine.cancel(pos[0]); return null; }
      if (fnName === 'cancel_all') { stratEngine.cancelAll(); return null; }
    }

    // Unprefixed Pine functions (v4 compatibility & globals)
    if (!nsName) {
      if (fnName === 'indicator' || fnName === 'study' || fnName === 'strategy') {
        if (fnName === 'strategy') stratEngine.markUsed();
        return null;
      }
      if (fnName === 'nz') return nz(pos[0], pos[1] ?? 0);
      if (fnName === 'na') return isNa(pos[0]);
      if (fnName === 'fixnan') return ta.fixnan(callId, pos[0]);
      if (fnName === 'input') return inputApi.call(pos, kw);
      if (fnName === 'int') return isNa(pos[0]) ? null : Math.trunc(Number(pos[0]));
      if (fnName === 'float') return isNa(pos[0]) ? null : Number(pos[0]);
      if (fnName === 'bool') return toBool(pos[0]);
      if (fnName === 'string') return String(pos[0] ?? '');
      if (fnName === 'color') return pos[0] ?? null;

      // v4 unprefixed ta & math aliases
      const taAliases = [
        'sma', 'ema', 'rma', 'wma', 'swma', 'vwma', 'hma', 'alma', 'linreg', 'median',
        'rsi', 'atr', 'tr', 'macd', 'bb', 'bbw', 'kc', 'kcw', 'supertrend', 'dmi', 'sar',
        'highest', 'lowest', 'highestbars', 'lowestbars', 'pivothigh', 'pivotlow',
        'crossover', 'crossunder', 'cross', 'change', 'mom', 'roc', 'rising', 'falling',
        'valuewhen', 'barssince', 'stdev', 'variance', 'dev', 'stoch', 'wpr', 'cci',
        'mfi', 'cmo', 'tsi', 'cog', 'cum', 'vwap', 'correlation', 'percentrank',
        'range', 'mode', 'percentile_linear_interpolation', 'percentile_nearest_rank'
      ];
      if (taAliases.includes(fnName)) {
        return evalBuiltinNamespaceCall('ta', fnName, callNode, scope);
      }
      if (typeof mathNs[fnName] === 'function') {
        return mathNs[fnName](...pos);
      }

      if (fnName === 'plot') {
        const seriesVal = pickArg(pos, kw, 0, 'series');
        const title = String(pickArg(pos, kw, 1, 'title') ?? `Plot ${plots.length + 1}`);
        const color = pickArg(pos, kw, 2, 'color') || '#38bdf8';
        const lineWidth = nz(pickArg(pos, kw, 3, 'linewidth', 'lineWidth'), 1.8);
        const style = pickArg(pos, kw, 4, 'style') || 'line';
        const offset = Math.round(nz(pickArg(pos, kw, 7, 'offset'), 0));
        if (!plotHandleByCallId.has(callId)) {
          const pObj = {
            series: new Array(len).fill(null),
            colors: new Array(len).fill(null),
            color: typeof color === 'string' ? color : '#38bdf8',
            title,
            lineWidth,
            style
          };
          const pIdx = plots.length;
          plots.push(pObj);
          plotHandleByCallId.set(callId, { __plotIdx: pIdx });
        }
        const handle = plotHandleByCallId.get(callId);
        const targetIdx = curBar + offset;
        if (targetIdx >= 0 && targetIdx < len) {
          const plt = plots[handle.__plotIdx];
          plt.series[targetIdx] = isNa(seriesVal) ? null : Number(seriesVal);
          plt.colors[targetIdx] = color || plt.color;
        }
        return handle;
      }

      if (fnName === 'hline') {
        const price = Number(pickArg(pos, kw, 0, 'price'));
        const title = String(pickArg(pos, kw, 1, 'title') ?? '');
        const color = pickArg(pos, kw, 2, 'color') || '#94a3b8';
        const linestyle = pickArg(pos, kw, 3, 'linestyle') || 'dashed';
        if (!hlineHandleByCallId.has(callId) && Number.isFinite(price)) {
          hlines.push({ price, color, title, linestyle });
          hlineHandleByCallId.set(callId, { __hlinePrice: price });
        }
        return hlineHandleByCallId.get(callId) || { __hlinePrice: price };
      }

      if (fnName === 'fill') {
        const h1 = pickArg(pos, kw, 0, 'plot1', 'hline1');
        const h2 = pickArg(pos, kw, 1, 'plot2', 'hline2');
        const color = pickArg(pos, kw, 2, 'color') || 'rgba(56, 189, 248, 0.15)';
        if (curBar === 0 && h1 && h2) {
          fills.push({ h1, h2, color });
        }
        return null;
      }

      if (fnName === 'bgcolor') {
        const col = pickArg(pos, kw, 0, 'color');
        const offset = Math.round(nz(pickArg(pos, kw, 2, 'offset'), 0));
        const targetIdx = curBar + offset;
        if (!isNa(col) && targetIdx >= 0 && targetIdx < len) {
          bgcolors[targetIdx] = col;
        }
        return null;
      }

      if (fnName === 'barcolor') {
        const col = pickArg(pos, kw, 0, 'color');
        const offset = Math.round(nz(pickArg(pos, kw, 1, 'offset'), 0));
        const targetIdx = curBar + offset;
        if (!isNa(col) && targetIdx >= 0 && targetIdx < len) {
          barcolors[targetIdx] = col;
        }
        return null;
      }

      if (fnName === 'plotshape' || fnName === 'plotchar') {
        const cond = pickArg(pos, kw, 0, 'series');
        if (toBool(cond)) {
          const title = String(pickArg(pos, kw, 1, 'title') ?? '');
          const isChar = fnName === 'plotchar';
          const shape = isChar ? 'char' : (pickArg(pos, kw, 2, 'style') || 'xcross');
          const ch = isChar ? String(pickArg(pos, kw, 2, 'char') || '★') : '';
          const location = pickArg(pos, kw, 3, 'location') || 'abovebar';
          const color = pickArg(pos, kw, 4, 'color') || '#38bdf8';
          const text = String(pickArg(pos, kw, 6, 'text') ?? '');
          const textcolor = pickArg(pos, kw, 7, 'textcolor') || '#f8fafc';
          const offset = Math.round(nz(pickArg(pos, kw, 5, 'offset'), 0));
          const targetIdx = curBar + offset;
          if (targetIdx >= 0 && targetIdx < len) {
            shapes.push({ barIndex: targetIdx, shape, char: ch, location, color, text, textcolor, title });
          }
        }
        return null;
      }

      if (fnName === 'plotcandle' || fnName === 'plotbar') {
        const o = pickArg(pos, kw, 0, 'open');
        const h = pickArg(pos, kw, 1, 'high');
        const l = pickArg(pos, kw, 2, 'low');
        const c = pickArg(pos, kw, 3, 'close');
        const title = String(pickArg(pos, kw, 4, 'title') ?? `Candles ${plotcandles.length + 1}`);
        const color = pickArg(pos, kw, 5, 'color') || (c >= o ? '#10b981' : '#f43f5e');
        const wickcolor = pickArg(pos, kw, 6, 'wickcolor') || color;
        const bordercolor = pickArg(pos, kw, 7, 'bordercolor') || color;
        if (!plotCandleByCallId.has(callId)) {
          const pcObj = { title, bars: new Array(len).fill(null) };
          plotCandleByCallId.set(callId, pcObj);
          plotcandles.push(pcObj);
        }
        const pcObj = plotCandleByCallId.get(callId);
        if (!isNa(o) && !isNa(h) && !isNa(l) && !isNa(c)) {
          pcObj.bars[curBar] = [Number(o), Number(h), Number(l), Number(c), color, wickcolor, bordercolor];
        }
        return null;
      }

      if (fnName === 'alertcondition') {
        const cond = pickArg(pos, kw, 0, 'condition');
        if (curBar === len - 1 && toBool(cond)) {
          const title = pickArg(pos, kw, 1, 'title') || 'Candora Alert';
          const message = pickArg(pos, kw, 2, 'message') || title;
          alerts.push(String(message));
        }
        return null;
      }

      if (fnName === 'alert') {
        if (curBar === len - 1) {
          alerts.push(String(pickArg(pos, kw, 0, 'message') ?? 'Candora Alert'));
        }
        return null;
      }
    }

    return undefined;
  }

  function evalUserFunction(fnDef, callNode, callerScope, boundThis = undefined) {
    const { pos, kw } = resolveArgs(callNode, callerScope);
    const effectivePos = boundThis !== undefined ? [boundThis, ...pos] : pos;
    const fnScope = {
      vars: Object.create(null),
      persistent: Object.create(null),
      history: Object.create(null),
      funcs: Object.create(null),
      methods: Object.create(null),
      types: Object.create(null),
      parent: fnDef.closureScope
    };
    for (let i = 0; i < fnDef.params.length; i++) {
      const p = fnDef.params[i];
      let val = i < effectivePos.length ? effectivePos[i] : kw[p.name];
      if (val === undefined && p.defaultExpr) {
        val = evalExpr(p.defaultExpr, fnScope);
      }
      fnScope.vars[p.name] = val === undefined ? null : val;
    }

    callStack.push(callNode.callId);
    try {
      const res = evalBlock(fnDef.body, fnScope);
      if (res instanceof ReturnSignal) return res.value;
      return res;
    } finally {
      callStack.pop();
    }
  }

  function evalBinary(op, left, right) {
    if (op === 'and') return toBool(left) && toBool(right);
    if (op === 'or') return toBool(left) || toBool(right);
    if (op === '==') {
      if (isNa(left) && isNa(right)) return true;
      if (isNa(left) || isNa(right)) return false;
      return left === right;
    }
    if (op === '!=') {
      if (isNa(left) && isNa(right)) return false;
      if (isNa(left) || isNa(right)) return true;
      return left !== right;
    }
    if (op === '+') {
      if (typeof left === 'string' || typeof right === 'string') {
        if (isNa(left) || isNa(right)) return null;
        return String(left) + String(right);
      }
      if (isNa(left) || isNa(right)) return null;
      return Number(left) + Number(right);
    }
    if (isNa(left) || isNa(right)) {
      return (op === '<' || op === '<=' || op === '>' || op === '>=') ? false : null;
    }
    const a = Number(left), b = Number(right);
    switch (op) {
      case '-': return a - b;
      case '*': return a * b;
      case '/': return b === 0 ? null : a / b;
      case '%': return b === 0 ? null : a % b;
      case '<': return a < b;
      case '<=': return a <= b;
      case '>': return a > b;
      case '>=': return a >= b;
      default: return null;
    }
  }

  function evalMember(objVal, prop) {
    if (objVal && typeof objVal === 'object') {
      if (prop in objVal) return objVal[prop];
    }
    return undefined;
  }

  function getNamespaceObject(name, scope) {
    switch (name) {
      case 'color': return colorNs;
      case 'math': return mathNs;
      case 'str': return strNs;
      case 'array': return arrayNs;
      case 'matrix': return matrixNs;
      case 'map': return mapNs;
      case 'table': return tableApi;
      case 'polyline': return polylineApi;
      case 'linefill': return linefillApi;
      case 'position': return consts.position;
      case 'text': return consts.text;
      case 'chart': return { ...consts.chart, point: chartPointApi };
      case 'syminfo': return consts.syminfo;
      case 'timeframe': return consts.timeframe;
      case 'location': return consts.location;
      case 'shape': return consts.shape;
      case 'size': return consts.size;
      case 'extend': return consts.extend;
      case 'xloc': return consts.xloc;
      case 'yloc': return consts.yloc;
      case 'format': return consts.format;
      case 'display': return consts.display;
      case 'currency': return consts.currency;
      case 'dayofweek': return consts.dayofweek;
      case 'barmerge': return consts.barmerge;
      case 'order': return consts.order;
      case 'plot': return consts.plot_style;
      case 'hline': return consts.hline_style;
      case 'line': return consts.line_style;
      case 'label': return consts.label_style;
      case 'barstate': return {
        isfirst: curBar === 0,
        islast: curBar === len - 1,
        ishistory: curBar < len - 1,
        isrealtime: curBar === len - 1,
        isconfirmed: true,
        isnew: true
      };
      case 'strategy': {
        const m = stratEngine.getMetrics(barCtx.close());
        return {
          long: 'long',
          short: 'short',
          percent_of_equity: 'percent_of_equity',
          cash: 'cash',
          fixed: 'fixed',
          ...m
        };
      }
      case 'ta': return { tr: ta.tr(), obv: ta.obv('ta.obv') };
      default: {
        // Check UDT type definition
        let s = scope;
        while (s) {
          if (s.types[name]) return { __udtType: true, ...s.types[name] };
          s = s.parent;
        }
        return undefined;
      }
    }
  }

  function evalExpr(node, scope) {
    if (!node) return null;
    switch (node.type) {
      case 'Literal':
        return node.value;

      case 'Identifier': {
        const v = resolveVar(scope, node.name, 0);
        if (v !== undefined) return v;
        const ns = getNamespaceObject(node.name, scope);
        if (ns !== undefined) return ns;
        return null;
      }

      case 'TupleLiteral':
        return node.items.map((it) => evalExpr(it, scope));

      case 'UnaryExpr': {
        const val = evalExpr(node.arg, scope);
        if (node.op === 'not') return !toBool(val);
        if (isNa(val)) return null;
        return node.op === '-' ? -Number(val) : +Number(val);
      }

      case 'BinaryExpr': {
        if (node.op === 'and') {
          const l = evalExpr(node.left, scope);
          return toBool(l) ? toBool(evalExpr(node.right, scope)) : false;
        }
        if (node.op === 'or') {
          const l = evalExpr(node.left, scope);
          return toBool(l) ? true : toBool(evalExpr(node.right, scope));
        }
        const left = evalExpr(node.left, scope);
        const right = evalExpr(node.right, scope);
        return evalBinary(node.op, left, right);
      }

      case 'TernaryExpr': {
        const cond = evalExpr(node.cond, scope);
        return toBool(cond) ? evalExpr(node.yes, scope) : evalExpr(node.no, scope);
      }

      case 'IfNode':
        return evalIf(node, scope);

      case 'SwitchNode':
        return evalSwitch(node, scope);

      case 'MemberExpr': {
        if (node.object.type === 'Identifier') {
          const ns = getNamespaceObject(node.object.name, scope);
          if (ns !== undefined) {
            const mv = evalMember(ns, node.prop);
            if (mv !== undefined) return mv;
          }
        }
        const objVal = evalExpr(node.object, scope);
        const val = evalMember(objVal, node.prop);
        return val === undefined ? null : val;
      }

      case 'IndexExpr': {
        const offsetVal = evalExpr(node.index, scope);
        if (isNa(offsetVal)) return null;
        const off = Math.round(Number(offsetVal));
        if (off < 0) return null;
        if (node.object.type === 'Identifier') {
          const histVal = resolveVar(scope, node.object.name, off);
          if (histVal !== undefined) return histVal;
        }
        // Expression-level history buffer
        const cKey = callScopeKey(node.callId);
        let buf = exprHistory.get(cKey);
        if (!buf) {
          buf = [];
          exprHistory.set(cKey, buf);
        }
        const curVal = evalExpr(node.object, scope);
        buf[curBar] = curVal;
        const target = curBar - off;
        return (target >= 0 && target < buf.length) ? buf[target] : null;
      }

      case 'CallExpr': {
        if (node.callee.type === 'Identifier') {
          const fnName = node.callee.name;
          // Check user-defined functions first
          let s = scope;
          while (s) {
            if (s.funcs[fnName]) return evalUserFunction(s.funcs[fnName], node, scope);
            s = s.parent;
          }
          const res = evalBuiltinNamespaceCall(null, fnName, node, scope);
          if (res !== undefined) return res;
          throw new Error(`Unknown function '${fnName}()'`);
        }

        if (node.callee.type === 'MemberExpr') {
          if (node.callee.object.type === 'MemberExpr' &&
            node.callee.object.object.type === 'Identifier' &&
            node.callee.object.object.name === 'chart' &&
            node.callee.object.prop === 'point') {
            const res = evalBuiltinNamespaceCall('chart_point', node.callee.prop, node, scope);
            if (res !== undefined) return res;
          }
          if (node.callee.object.type === 'Identifier') {
            const objName = node.callee.object.name;
            const nsNames = new Set(['ta', 'math', 'str', 'array', 'matrix', 'map', 'color', 'input', 'strategy', 'line', 'box', 'label', 'table', 'polyline', 'linefill', 'request']);
            if (nsNames.has(objName)) {
              const res = evalBuiltinNamespaceCall(objName, node.callee.prop, node, scope);
              if (res !== undefined) return res;
            }
          }
          const objVal = evalExpr(node.callee.object, scope);
          const { pos, kw } = resolveArgs(node, scope);
          const mRes = evalMethodCall(objVal, node.callee.prop, pos, kw, node, scope);
          if (mRes !== undefined) return mRes;
          throw new Error(`Unknown method '${node.callee.prop}()'`);
        }
        throw new Error('Invalid function call');
      }

      default:
        return null;
    }
  }

  function evalIf(node, scope) {
    const cond = evalExpr(node.test, scope);
    if (toBool(cond)) {
      return evalBlock(node.consequent, scope);
    }
    if (node.alternate) {
      if (node.alternate.type === 'IfNode') return evalIf(node.alternate, scope);
      return evalBlock(node.alternate, scope);
    }
    return null;
  }

  function evalSwitch(node, scope) {
    const disc = node.discriminant ? evalExpr(node.discriminant, scope) : null;
    for (const c of node.cases) {
      const testList = c.tests ?? (c.test ? [c.test] : null);
      if (testList === null) {
        return evalBlock(c.body, scope);
      }
      for (const tExpr of testList) {
        const cVal = evalExpr(tExpr, scope);
        const matched = node.discriminant ? (disc === cVal) : toBool(cVal);
        if (matched) return evalBlock(c.body, scope);
      }
    }
    return null;
  }

  function evalBlock(block, scope) {
    let lastVal = null;
    for (const stmt of block.body) {
      lastVal = evalStatement(stmt, scope);
      if (lastVal instanceof BreakSignal || lastVal instanceof ContinueSignal || lastVal instanceof ReturnSignal) {
        return lastVal;
      }
    }
    return lastVal;
  }

  function evalStatement(stmt, scope) {
    switch (stmt.type) {
      case 'ImportStmt': {
        const libMap = options.libraries || {};
        const mod = libMap[stmt.spec] || libMap[stmt.alias];
        if (mod && typeof mod === 'object') {
          const nsName = stmt.alias || stmt.spec.split('/').pop();
          Object.entries(mod).forEach(([fn, fnImpl]) => {
            if (typeof fnImpl === 'function') scope.funcs[`${nsName}.${fn}`] = { native: fnImpl };
          });
        } else if (curBar === 0) {
          warnings.push(`import "${stmt.spec}": publish or load this library in local Script Vault to resolve.`);
        }
        return null;
      }

      case 'TypeDef':
        scope.types[stmt.name] = { name: stmt.name, fields: stmt.fields };
        return null;

      case 'FuncDef': {
        const fnObj = { params: stmt.params, body: stmt.body, closureScope: scope };
        if (stmt.isMethod) {
          scope.methods[stmt.name] = fnObj;
        }
        scope.funcs[stmt.name] = fnObj;
        return null;
      }

      case 'VarDecl': {
        if (stmt.tuple) {
          const allInit = stmt.tuple.every((n) => n in scope.persistent);
          if (!allInit) {
            const vals = evalExpr(stmt.init, scope);
            stmt.tuple.forEach((n, idx) => {
              const v = Array.isArray(vals) ? vals[idx] : null;
              scope.persistent[n] = v;
              if (!scope.history[n]) scope.history[n] = [];
              scope.history[n][curBar] = v;
            });
          } else {
            stmt.tuple.forEach((n) => {
              if (!scope.history[n]) scope.history[n] = [];
              scope.history[n][curBar] = scope.persistent[n];
            });
          }
          return null;
        }
        if (!(stmt.name in scope.persistent)) {
          const val = evalExpr(stmt.init, scope);
          scope.persistent[stmt.name] = val;
        }
        if (!scope.history[stmt.name]) scope.history[stmt.name] = [];
        scope.history[stmt.name][curBar] = scope.persistent[stmt.name];
        return scope.persistent[stmt.name];
      }

      case 'AssignStmt': {
        let val = evalExpr(stmt.expr, scope);
        if (stmt.op && ['+=', '-=', '*=', '/=', '%='].includes(stmt.op)) {
          const cur = resolveVar(scope, stmt.name, 0);
          const binOp = stmt.op[0];
          val = evalBinary(binOp, cur, val);
          setVar(scope, stmt.name, val, true);
          return val;
        }
        setVar(scope, stmt.name, val, stmt.reassign);
        return val;
      }

      case 'TupleAssign': {
        const vals = evalExpr(stmt.expr, scope);
        stmt.names.forEach((n, idx) => {
          setVar(scope, n, Array.isArray(vals) ? vals[idx] : null, stmt.reassign);
        });
        return vals;
      }

      case 'IfNode':
        return evalIf(stmt, scope);

      case 'SwitchNode':
        return evalSwitch(stmt, scope);

      case 'ForRangeStmt': {
        const start = Math.round(nz(evalExpr(stmt.start, scope), 0));
        const end = Math.round(nz(evalExpr(stmt.end, scope), 0));
        const step = stmt.step ? Math.round(nz(evalExpr(stmt.step, scope), 1)) : (start <= end ? 1 : -1);
        if (step === 0) return null;
        let guard = 0;
        let last = null;
        for (let i = start; step > 0 ? i <= end : i >= end; i += step) {
          if (++guard > 5000) throw new Error('For-loop iteration limit exceeded');
          setVar(scope, stmt.varName, i, false);
          const res = evalBlock(stmt.body, scope);
          if (res instanceof BreakSignal) break;
          if (res instanceof ReturnSignal) return res;
          if (!(res instanceof ContinueSignal)) last = res;
        }
        return last;
      }

      case 'ForInStmt': {
        const arr = evalExpr(stmt.iterable, scope);
        if (!Array.isArray(arr)) return null;
        let last = null;
        for (let idx = 0; idx < arr.length; idx++) {
          if (stmt.indexName) setVar(scope, stmt.indexName, idx, false);
          setVar(scope, stmt.itemName, arr[idx], false);
          const res = evalBlock(stmt.body, scope);
          if (res instanceof BreakSignal) break;
          if (res instanceof ReturnSignal) return res;
          if (!(res instanceof ContinueSignal)) last = res;
        }
        return last;
      }

      case 'WhileStmt': {
        let guard = 0;
        let last = null;
        while (toBool(evalExpr(stmt.test, scope))) {
          if (++guard > 5000) throw new Error('While-loop iteration limit exceeded');
          const res = evalBlock(stmt.body, scope);
          if (res instanceof BreakSignal) break;
          if (res instanceof ReturnSignal) return res;
          if (!(res instanceof ContinueSignal)) last = res;
        }
        return last;
      }

      case 'BreakStmt': return new BreakSignal();
      case 'ContinueStmt': return new ContinueSignal();
      case 'ReturnStmt': return new ReturnSignal(stmt.expr ? evalExpr(stmt.expr, scope) : null);
      case 'ExprStmt': return evalExpr(stmt.expr, scope);
      default: return null;
    }
  }

  // Helper used by `request.security()` to evaluate an expression series on resampled HTF candles
  function evalSubExpressionSeries(subCandles, subAst, subOpts) {
    const out = executePineAST(subAst, subCandles, { ...subOpts, _isSubExpr: true });
    return out._lastExprSeries || new Array(subCandles.length).fill(null);
  }

  const lastExprSeries = new Array(len).fill(null);

  for (curBar = 0; curBar < len; curBar++) {
    // Reset per-bar local (non-var) variables while keeping `persistent` (`var`) and `history`
    rootScope.vars = Object.create(null);

    if (!options._isSubExpr) {
      stratEngine.onBarStart(curBar, candles[curBar], intrabarPaths ? intrabarPaths[curBar] : null);
    }
    const barRes = evalBlock(ast, rootScope);
    if (options._isSubExpr) {
      lastExprSeries[curBar] = barRes;
    } else {
      stratEngine.onBarEnd(curBar, candles[curBar]);
    }
  }

  if (options._isSubExpr) {
    return { _lastExprSeries: lastExprSeries };
  }

  const bt = stratEngine.buildResult(len);
  const buySignals = bt.buyOut;
  const sellSignals = bt.sellOut;

  // Map plotshape signals onto buySignals/sellSignals if not already set by strategy
  if (!stratEngine.isUsed()) {
    for (const sh of shapes) {
      const loc = String(sh.location || '');
      const shp = String(sh.shape || '');
      if (loc === 'belowbar' || shp.includes('up')) buySignals[sh.barIndex] = true;
      else if (loc === 'abovebar' || shp.includes('down')) sellSignals[sh.barIndex] = true;
    }
  }

  // Resolve fill handles to plot indices or hline prices
  const resolvedFills = fills.map((f) => ({
    plot1Idx: f.h1.__plotIdx ?? null,
    plot2Idx: f.h2.__plotIdx ?? null,
    hline1Price: f.h1.__hlinePrice ?? null,
    hline2Price: f.h2.__hlinePrice ?? null,
    color: f.color
  }));

  return {
    title: scriptTitle,
    overlay: isOverlay,
    plots,
    plotcandles,
    hlines,
    fills: resolvedFills,
    bgcolors,
    barcolors,
    shapes,
    lines: drawLines.filter((l) => !l.deleted),
    boxes: drawBoxes.filter((b) => !b.deleted),
    labels: drawLabels.filter((lb) => !lb.deleted),
    tables: drawTables.filter((tb) => !tb.deleted),
    polylines: drawPolylines.filter((pl) => !pl.deleted),
    linefills: drawLinefills.filter((lf) => !lf.deleted),
    buySignals,
    sellSignals,
    strategySummary: bt.summary,
    alerts,
    warnings: Array.from(new Set(warnings)),
    error: null
  };
}

function executeLegacyJSFormula(code, candles) {
  const len = candles.length;
  const open = candles.map((c) => c[1]);
  const high = candles.map((c) => c[2]);
  const low = candles.map((c) => c[3]);
  const close = candles.map((c) => c[4]);
  const volume = candles.map((c) => c[5] || 0);

  const ema = (series, period = 14) => {
    const p = Math.max(1, Math.round(period));
    const k = 2 / (p + 1);
    const res = new Array(len).fill(null);
    let prev = null;
    for (let i = 0; i < len; i++) {
      const v = Number(series[i]);
      if (!Number.isFinite(v)) continue;
      prev = prev === null ? v : v * k + prev * (1 - k);
      res[i] = prev;
    }
    return res;
  };
  const sma = (series, period = 14) => {
    const p = Math.max(1, Math.round(period));
    const res = new Array(len).fill(null);
    for (let i = p - 1; i < len; i++) {
      let sum = 0;
      for (let j = 0; j < p; j++) sum += Number(series[i - j] || 0);
      res[i] = sum / p;
    }
    return res;
  };
  const rsi = (series = close, period = 14) => {
    const p = Math.max(1, Math.round(period));
    const res = new Array(len).fill(50);
    if (len < p + 1) return res;
    let gains = 0, losses = 0;
    for (let i = 1; i <= p; i++) {
      const d = (series[i] ?? 0) - (series[i - 1] ?? 0);
      if (d >= 0) gains += d; else losses -= d;
    }
    let avgG = gains / p, avgL = losses / p;
    res[p] = avgL === 0 ? 100 : 100 - 100 / (1 + avgG / avgL);
    for (let i = p + 1; i < len; i++) {
      const d = (series[i] ?? 0) - (series[i - 1] ?? 0);
      avgG = (avgG * (p - 1) + (d > 0 ? d : 0)) / p;
      avgL = (avgL * (p - 1) + (d < 0 ? -d : 0)) / p;
      res[i] = avgL === 0 ? 100 : 100 - 100 / (1 + avgG / avgL);
    }
    return res;
  };
  const atr = (period = 14) => {
    const p = Math.max(1, Math.round(period));
    const res = new Array(len).fill(0);
    let prev = null;
    for (let i = 0; i < len; i++) {
      const trVal = i === 0 ? (high[i] - low[i]) : Math.max(high[i] - low[i], Math.abs(high[i] - close[i - 1]), Math.abs(low[i] - close[i - 1]));
      prev = prev === null ? trVal : (prev * (p - 1) + trVal) / p;
      res[i] = prev;
    }
    return res;
  };
  const highest = (series, period = 14) => {
    const p = Math.max(1, Math.round(period));
    return series.map((_, i) => (i < p - 1 ? null : Math.max(...series.slice(i - p + 1, i + 1))));
  };
  const lowest = (series, period = 14) => {
    const p = Math.max(1, Math.round(period));
    return series.map((_, i) => (i < p - 1 ? null : Math.min(...series.slice(i - p + 1, i + 1))));
  };
  const crossover = (s1, s2) => {
    const res = new Array(len).fill(false);
    for (let i = 1; i < len; i++) {
      if (s1[i - 1] !== null && s2[i - 1] !== null && s1[i - 1] <= s2[i - 1] && s1[i] > s2[i]) res[i] = true;
    }
    return res;
  };
  const crossunder = (s1, s2) => {
    const res = new Array(len).fill(false);
    for (let i = 1; i < len; i++) {
      if (s1[i - 1] !== null && s2[i - 1] !== null && s1[i - 1] >= s2[i - 1] && s1[i] < s2[i]) res[i] = true;
    }
    return res;
  };

  const plots = [];
  const hlines = [];
  const plot = (series, opts = {}) => {
    plots.push({
      series: Array.isArray(series) ? series : new Array(len).fill(Number(series)),
      color: opts.color || '#38bdf8',
      title: opts.title || 'Plot',
      lineWidth: opts.lineWidth || 1.8
    });
  };
  const hline = (price, opts = {}) => {
    if (Number.isFinite(Number(price))) hlines.push({ price: Number(price), color: opts.color || '#94a3b8' });
  };

  try {
    const fn = new Function(
      'close', 'open', 'high', 'low', 'volume', 'ema', 'sma', 'rsi', 'atr', 'highest', 'lowest', 'plot', 'hline', 'crossover', 'crossunder',
      'window', 'document', 'localStorage', 'sessionStorage', 'fetch', 'XMLHttpRequest', 'WebSocket', 'navigator', 'Function', 'globalThis', 'self', 'top', 'parent', 'indexedDB',
      `"use strict"; let buy = false, sell = false;\n${code}\nreturn { buy, sell };`
    );
    const out = fn(close, open, high, low, volume, ema, sma, rsi, atr, highest, lowest, plot, hline, crossover, crossunder) || {};
    const buySignals = Array.isArray(out.buy) ? out.buy : new Array(len).fill(false);
    const sellSignals = Array.isArray(out.sell) ? out.sell : new Array(len).fill(false);
    let strategySummary = null;
    if (buySignals.some(Boolean) || sellSignals.some(Boolean)) {
      const bt = createStrategyEngine(10000, 95, 0, 1);
      for (let i = 0; i < len; i++) {
        bt.onBarStart(i, candles[i]);
        if (buySignals[i]) bt.entry(i, candles[i][4], 'Long', 'long');
        if (sellSignals[i]) bt.close(i, candles[i][4], 'Long');
        bt.onBarEnd(i, candles[i]);
      }
      strategySummary = bt.buildResult(len).summary;
    }
    return {
      title: 'Candora Formula',
      overlay: true,
      plots,
      plotcandles: [],
      hlines,
      fills: [],
      bgcolors: [],
      barcolors: [],
      shapes: [],
      lines: [],
      boxes: [],
      labels: [],
      tables: [],
      polylines: [],
      linefills: [],
      buySignals,
      sellSignals,
      strategySummary,
      alerts: [],
      warnings: [],
      error: null
    };
  } catch (err) {
    return { plots: [], hlines: [], buySignals: [], sellSignals: [], strategySummary: null, alerts: [], warnings: [], error: err.message };
  }
}

export function executePineV2(rawCode, candles, options = {}) {
  if (!Array.isArray(candles) || candles.length === 0) {
    return { plots: [], hlines: [], buySignals: [], sellSignals: [], strategySummary: null, alerts: [], warnings: [], error: 'No candle data loaded' };
  }
  const code = String(rawCode || '');
  const looksLikeJS = /\b(const|let)\s+[a-zA-Z_$]/.test(code) || /plot\s*\([^)]*\{/.test(code) || /;\s*$/m.test(code);
  if (looksLikeJS && !/^\s*\/\/@version=/m.test(code)) {
    return executeLegacyJSFormula(code, candles);
  }

  try {
    const ast = parsePine(code);
    return executePineAST(ast, candles, options);
  } catch (err) {
    return {
      title: 'Candora Script',
      overlay: true,
      plots: [],
      plotcandles: [],
      hlines: [],
      fills: [],
      bgcolors: [],
      barcolors: [],
      shapes: [],
      lines: [],
      boxes: [],
      labels: [],
      tables: [],
      polylines: [],
      linefills: [],
      buySignals: [],
      sellSignals: [],
      strategySummary: null,
      alerts: [],
      warnings: [],
      error: err.message
    };
  }
}
