// Modular Chart Layers: Drawing Timeframe Visibility, Footprint/Bar Delta Overlay & Object Tree UI

export function isDrawingVisibleOnTimeframe(drawing, currentTimeframe) {
  if (!drawing || drawing.hidden) return false;
  const vis = drawing.visibleTfs;
  if (!vis || vis === 'all') return true;
  if (Array.isArray(vis)) {
    if (vis.length === 0 || vis.includes('all')) return true;
    return vis.map(String).includes(String(currentTimeframe));
  }
  const tf = Number(currentTimeframe) || 15;
  if (vis === 'intraday') return tf <= 30;
  if (vis === 'swing') return tf >= 60 && tf <= 240;
  if (vis === 'daily') return tf >= 1440;
  return String(vis) === String(tf);
}

/**
 * Resolves exact price of a horizontal or sloped line drawing at Unix timestamp `ts` (seconds).
 */
export function getDrawingPriceAtTime(drawing, ts) {
  if (!drawing) return null;
  if (drawing.type === 'hline' && Number.isFinite(Number(drawing.price))) {
    return Number(drawing.price);
  }
  if ((drawing.type === 'hray' || drawing.type === 'priceLabel') && drawing.point && Number.isFinite(Number(drawing.point.price))) {
    return Number(drawing.point.price);
  }
  if (drawing.start && drawing.end && Number.isFinite(Number(drawing.start.price)) && Number.isFinite(Number(drawing.end.price))) {
    const t1 = Number(drawing.start.time);
    const t2 = Number(drawing.end.time);
    const p1 = Number(drawing.start.price);
    const p2 = Number(drawing.end.price);
    if (!Number.isFinite(t1) || !Number.isFinite(t2) || t1 === t2) return p2;
    if (drawing.type === 'trendline') {
      const loT = Math.min(t1, t2);
      const hiT = Math.max(t1, t2);
      if (ts < loT || ts > hiT) return null;
    } else if (drawing.type === 'ray') {
      if (t2 > t1 && ts < t1) return null;
      if (t2 < t1 && ts > t1) return null;
    }
    return p1 + ((p2 - p1) * (ts - t1)) / (t2 - t1);
  }
  return null;
}

/**
 * Computes Visible Range Volume Profile (VRVP) with POC & 70% Value Area (VAH/VAL).
 */
export function computeVisibleRangeVolumeProfile(candles, startIndex, endIndex, binCount = 28) {
  if (!Array.isArray(candles) || candles.length === 0) return null;
  const s = Math.max(0, startIndex || 0);
  const e = Math.min(candles.length - 1, endIndex ?? (candles.length - 1));
  if (e < s) return null;

  let lo = Infinity;
  let hi = -Infinity;
  for (let i = s; i <= e; i++) {
    const c = candles[i];
    if (!c) continue;
    if (c[3] < lo) lo = c[3];
    if (c[2] > hi) hi = c[2];
  }
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) return null;

  const bins = Math.max(8, Math.min(60, binCount));
  const stepPrice = (hi - lo) / bins;
  const rows = Array.from({ length: bins }, (_, idx) => ({
    idx,
    low: lo + idx * stepPrice,
    high: lo + (idx + 1) * stepPrice,
    mid: lo + (idx + 0.5) * stepPrice,
    buyVol: 0,
    sellVol: 0,
    totalVol: 0
  }));

  let grandTotal = 0;
  let buyTotal = 0;
  let sellTotal = 0;
  for (let i = s; i <= e; i++) {
    const c = candles[i];
    if (!c) continue;
    const [, o, ch, cl, cc, rawVol] = c;
    const vol = Math.max(0, Number(rawVol) || Math.abs(cc - o) * 10 || 1);
    if (vol <= 0) continue;
    const bStart = Math.max(0, Math.min(bins - 1, Math.floor((cl - lo) / stepPrice)));
    const bEnd = Math.max(0, Math.min(bins - 1, Math.floor((ch - lo) / stepPrice)));
    const span = (bEnd - bStart) + 1;
    const perBin = vol / span;
    const isUp = cc >= o;
    for (let b = bStart; b <= bEnd; b++) {
      if (isUp) rows[b].buyVol += perBin;
      else rows[b].sellVol += perBin;
      rows[b].totalVol += perBin;
    }
    if (isUp) buyTotal += vol;
    else sellTotal += vol;
    grandTotal += vol;
  }

  let pocIdx = 0;
  let maxVol = 0;
  for (let i = 0; i < bins; i++) {
    if (rows[i].totalVol > maxVol) {
      maxVol = rows[i].totalVol;
      pocIdx = i;
    }
  }
  if (maxVol <= 0) return null;

  // Expand 70% Value Area outward from POC
  const targetVaVol = grandTotal * 0.7;
  let accVa = rows[pocIdx].totalVol;
  let vaLowIdx = pocIdx;
  let vaHighIdx = pocIdx;
  while (accVa < targetVaVol && (vaLowIdx > 0 || vaHighIdx < bins - 1)) {
    const downVol = vaLowIdx > 0 ? rows[vaLowIdx - 1].totalVol : -1;
    const upVol = vaHighIdx < bins - 1 ? rows[vaHighIdx + 1].totalVol : -1;
    if (upVol >= downVol && vaHighIdx < bins - 1) {
      vaHighIdx++;
      accVa += rows[vaHighIdx].totalVol;
    } else if (vaLowIdx > 0) {
      vaLowIdx--;
      accVa += rows[vaLowIdx].totalVol;
    } else {
      break;
    }
  }

  return {
    rows,
    maxVol,
    totalVolume: grandTotal,
    buyTotal,
    sellTotal,
    pocPrice: rows[pocIdx].mid,
    pocIdx,
    vahPrice: rows[vaHighIdx].high,
    valPrice: rows[vaLowIdx].low,
    vaLowIdx,
    vaHighIdx
  };
}

/**
 * Computes Fixed-Range Volume Profile (FRVP) across two bar indices (shares core profiler).
 */
export function computeFixedRangeVolumeProfile(candles, startIndex, endIndex, binCount = 24) {
  if (!Array.isArray(candles) || candles.length === 0) return null;
  const s = Math.max(0, Math.min(startIndex || 0, endIndex ?? (startIndex || 0)));
  const e = Math.min(candles.length - 1, Math.max(startIndex || 0, endIndex ?? (candles.length - 1)));
  return computeVisibleRangeVolumeProfile(candles, s, e, binCount);
}

/**
 * Computes Anchored VWAP and volume-weighted ±1σ / ±2σ standard deviation bands from `anchorIdx`.
 */
export function computeAnchoredVwapWithBands(candles, anchorIdx) {
  if (!Array.isArray(candles) || candles.length === 0) return null;
  const start = Math.max(0, Math.min(candles.length - 1, Math.round(anchorIdx || 0)));
  let cumV = 0;
  let cumPV = 0;
  let cumPV2 = 0;
  const points = [];
  for (let i = start; i < candles.length; i++) {
    const c = candles[i];
    if (!c) continue;
    const tp = (Number(c[2]) + Number(c[3]) + Number(c[4])) / 3;
    const vol = Math.max(1, Number(c[5]) || 1);
    cumV += vol;
    cumPV += tp * vol;
    cumPV2 += tp * tp * vol;
    const vwap = cumPV / cumV;
    const variance = Math.max(0, (cumPV2 / cumV) - (vwap * vwap));
    const std = Math.sqrt(variance);
    points.push({
      idx: i,
      vwap,
      std,
      upper1: vwap + std,
      lower1: vwap - std,
      upper2: vwap + 2 * std,
      lower2: vwap - 2 * std
    });
  }
  if (!points.length) return null;
  const last = points[points.length - 1];
  return { points, lastVwap: last.vwap, lastStd: last.std };
}

export function renderVisibleRangeVolumeProfile(chart, ctx, candles, startIndex, endIndex, chartW, chartH) {
  const prof = computeVisibleRangeVolumeProfile(candles, startIndex, endIndex, 30);
  if (!prof || !chart || typeof chart.priceToY !== 'function') return;

  const maxBarW = Math.max(28, Math.min(110, chartW * 0.16));
  const rightEdge = chartW;

  ctx.save();
  for (const r of prof.rows) {
    const yTop = chart.priceToY(r.high);
    const yBot = chart.priceToY(r.low);
    const barH = Math.max(1.5, Math.abs(yBot - yTop) - 1);
    const y = Math.min(yTop, yBot);
    if (y > chartH || y + barH < 0) continue;

    const totalW = (r.totalVol / prof.maxVol) * maxBarW;
    const buyW = r.totalVol > 0 ? (r.buyVol / r.totalVol) * totalW : 0;
    const sellW = Math.max(0, totalW - buyW);
    const inVA = r.idx >= prof.vaLowIdx && r.idx <= prof.vaHighIdx;
    const alpha = inVA ? 0.42 : 0.18;

    ctx.fillStyle = `rgba(16, 185, 129, ${alpha})`;
    ctx.fillRect(rightEdge - totalW, y, buyW, barH);
    ctx.fillStyle = `rgba(244, 63, 94, ${alpha})`;
    ctx.fillRect(rightEdge - sellW, y, sellW, barH);
  }

  // POC line
  const pocY = Math.round(chart.priceToY(prof.pocPrice));
  if (pocY >= 6 && pocY <= chartH - 6) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(0, pocY);
    ctx.lineTo(rightEdge, pocY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('POC', rightEdge - maxBarW - 6, pocY - 3);
  }

  // VAH / VAL dashed boundaries
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 4]);
  for (const [lbl, px] of [['VAH', prof.vahPrice], ['VAL', prof.valPrice]]) {
    const vy = Math.round(chart.priceToY(px));
    if (vy >= 8 && vy <= chartH - 8) {
      ctx.beginPath();
      ctx.moveTo(rightEdge - maxBarW - 35, vy);
      ctx.lineTo(rightEdge, vy);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.font = '9px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(lbl, rightEdge - maxBarW - 6, vy - 2);
    }
  }
  ctx.restore();
}

/**
 * Renders live tick-aggregated Footprint (from @aggTrade / marketHub) when available for a bar,
 * and falls back cleanly to OHLCV intrabar estimation on older historical bars.
 */
export function renderFootprintOverlay(chart, ctx, candles, startIndex, endIndex, chartW, chartH, step) {
  if (!Array.isArray(candles) || candles.length === 0 || step < 10) return;

  // Throttled live @aggTrade tick orderflow fetch (max once per 3s per symbol/TF)
  if (typeof fetch === 'function' && chart && chart.symbol) {
    const now = Date.now();
    const tf = Number(chart.timeframe) || 15;
    const fpKey = `${chart.symbol}:${tf}`;
    if (!chart._tickFootprintMap) chart._tickFootprintMap = new Map();
    if (chart._tickFootprintKey !== fpKey) {
      chart._tickFootprintKey = fpKey;
      chart._tickFootprintFetchedAt = 0;
      chart._tickFootprintMap.clear();
    }
    if (!chart._tickFootprintLoading && (now - (chart._tickFootprintFetchedAt || 0)) > 3000) {
      chart._tickFootprintLoading = true;
      chart._tickFootprintFetchedAt = now;
      fetch(`/api/orderflow/footprint?symbol=${encodeURIComponent(chart.symbol)}&tf=${encodeURIComponent(tf)}&limit=80`)
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (data && Array.isArray(data.bars) && chart._tickFootprintKey === fpKey) {
            for (const bar of data.bars) {
              if (bar && Number.isFinite(bar.time)) chart._tickFootprintMap.set(bar.time, bar);
            }
          }
        })
        .catch(() => {})
        .finally(() => { chart._tickFootprintLoading = false; });
    }
  }

  const maxBarsToDraw = 65;
  const fromIdx = Math.max(startIndex, endIndex - maxBarsToDraw);
  ctx.save();
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';

  const fmtVol = (v) => {
    const abs = Math.abs(v);
    if (abs >= 1e6) return (abs / 1e6).toFixed(1) + 'M';
    if (abs >= 1e3) return (abs / 1e3).toFixed(1) + 'K';
    return abs >= 10 ? String(Math.round(abs)) : abs.toFixed(1);
  };

  for (let i = fromIdx; i <= endIndex; i++) {
    const c = candles[i];
    if (!c) continue;
    const [ts, o, h, l, cl, rawVol] = c;
    const x = Math.round(chartW - (endIndex - i + 0.5) * step);
    const yHi = chart.priceToY(h);
    const yLo = chart.priceToY(l);
    const halfW = Math.max(4, Math.min(20, step * 0.36));
    const realBar = chart && chart._tickFootprintMap ? chart._tickFootprintMap.get(ts) : null;

    let delta = 0;
    let pocPrice = o + (cl - o) * 0.55;
    let isRealTick = false;

    if (realBar && realBar.isRealTick && Array.isArray(realBar.levels) && realBar.levels.length > 0) {
      isRealTick = true;
      delta = realBar.delta;
      if (Number.isFinite(realBar.pocPrice)) pocPrice = realBar.pocPrice;

      let maxLvl = 1e-9;
      for (const lv of realBar.levels) {
        maxLvl = Math.max(maxLvl, lv.buyVol + lv.sellVol);
      }
      const lvlH = Math.max(4, Math.min(12, Math.abs(yLo - yHi) / Math.max(3, realBar.levels.length)));
      for (const lv of realBar.levels) {
        const ly = chart.priceToY(lv.price) - lvlH / 2;
        const sellW = (lv.sellVol / maxLvl) * halfW;
        const buyW = (lv.buyVol / maxLvl) * halfW;
        if (sellW > 0) {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.38)';
          ctx.fillRect(x - sellW, ly, sellW, Math.max(1.5, lvlH - 1));
        }
        if (buyW > 0) {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.38)';
          ctx.fillRect(x, ly, buyW, Math.max(1.5, lvlH - 1));
        }
        if (step >= 32) {
          ctx.fillStyle = '#fda4af';
          ctx.fillText(fmtVol(lv.sellVol), x - halfW * 0.5, ly + lvlH * 0.72);
          ctx.fillStyle = '#6ee7b7';
          ctx.fillText(fmtVol(lv.buyVol), x + halfW * 0.5, ly + lvlH * 0.72);
        }
      }
    } else {
      const vol = Math.max(1, Number(rawVol) || Math.abs(cl - o) * 100 || 10);
      const range = Math.max(1e-9, h - l);
      const bodyRatio = (cl - o) / range;
      const upperWickPct = (h - Math.max(o, cl)) / range;
      const lowerWickPct = (Math.min(o, cl) - l) / range;
      const deltaPct = Math.max(-0.95, Math.min(0.95, bodyRatio * 0.72 + (lowerWickPct - upperWickPct) * 0.28));
      delta = Math.round(vol * deltaPct);

      const barH = Math.max(4, yLo - yHi);
      const rows = Math.min(6, Math.max(3, Math.floor(barH / 10)));
      const rowH = barH / rows;
      for (let r = 0; r < rows; r++) {
        const ry = yHi + r * rowH;
        const isBuyDominant = delta >= 0 ? (r >= 1) : (r === rows - 1);
        ctx.fillStyle = isBuyDominant ? 'rgba(16, 185, 129, 0.20)' : 'rgba(244, 63, 94, 0.20)';
        ctx.fillRect(x - halfW, ry, halfW * 2, Math.max(1, rowH - 1));
      }
    }

    // Highlight Point of Control tick
    const pocY = chart.priceToY(pocPrice);
    ctx.strokeStyle = isRealTick ? '#38bdf8' : '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - halfW - 1, pocY);
    ctx.lineTo(x + halfW + 1, pocY);
    ctx.stroke();

    // Delta value label below candle low when space permits
    if (step >= 18) {
      const lblY = Math.min(chartH - 6, yLo + 11);
      ctx.fillStyle = delta >= 0 ? '#34d399' : '#fb7185';
      ctx.fillText((delta >= 0 ? '+' : '-') + fmtVol(delta) + (isRealTick ? '•' : ''), x, lblY);
    }
  }
  ctx.restore();
}

export function initObjectTreeUI({ getActiveChart, onChanged }) {
  const modal = document.getElementById('objectTreeModal');
  const openBtn = document.getElementById('btnOpenObjectTree');
  const closeBtn = document.getElementById('btnCloseObjectTree');
  const bodyEl = document.getElementById('objectTreeBody');
  const symEl = document.getElementById('objectTreeSymBadge');
  if (!modal || !bodyEl) return;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const indLabels = {
    sma20: 'SMA (20)', sma50: 'SMA (50)', ema9: 'EMA (9)', ema21: 'EMA (21)', ema200: 'EMA (200)',
    bb: 'Bollinger Bands', supertrend: 'SuperTrend', vwap: 'VWAP', rsi: 'RSI (14)', macd: 'MACD',
    stochRsi: 'Stoch RSI', atr: 'ATR (14)', volume: 'Volume', smc: 'Smart Money Concepts'
  };

  const renderTree = () => {
    const ch = typeof getActiveChart === 'function' ? getActiveChart() : null;
    if (!ch) {
      bodyEl.innerHTML = '<div style="color:#64748b;font-size:12px;padding:12px;">No active chart.</div>';
      return;
    }
    if (symEl) symEl.textContent = `${ch.symbol || '--'} • ${typeof ch.formatTFLabel === 'function' ? ch.formatTFLabel() : ch.timeframe}`;

    const rows = [];

    // Active built-in & PRO indicators
    Object.entries(indLabels).forEach(([k, lbl]) => {
      if (ch.indicators && ch.indicators[k]) {
        rows.push(`
          <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-bottom:1px solid #1a2030;background:#060709;">
            <div>
              <span style="font-size:11px;color:#38bdf8;font-weight:700;">IND</span>
              <span style="font-size:12px;color:#e2e8f0;margin-left:6px;">${esc(lbl)}</span>
            </div>
            <button type="button" class="alert-mini-btn danger" data-ot-ind="${esc(k)}" title="Remove indicator">✕</button>
          </div>
        `);
      }
    });

    if (ch.proIndicators && ch.proIndicators.size > 0) {
      ch.proIndicators.forEach((pid) => {
        const name = (window.PRO_IND_MAP && window.PRO_IND_MAP[pid]?.name) || pid;
        rows.push(`
          <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-bottom:1px solid #1a2030;background:#060709;">
            <div>
              <span style="font-size:11px;color:#a855f7;font-weight:700;">PRO</span>
              <span style="font-size:12px;color:#e2e8f0;margin-left:6px;">${esc(name)}</span>
            </div>
            <button type="button" class="alert-mini-btn danger" data-ot-pro="${esc(pid)}">✕</button>
          </div>
        `);
      });
    }

    if (ch.customPlot) {
      rows.push(`
        <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-bottom:1px solid #1a2030;background:#060709;">
          <div>
            <span style="font-size:11px;color:#10b981;font-weight:700;">SCRIPT</span>
            <span style="font-size:12px;color:#e2e8f0;margin-left:6px;">${esc(ch.customPlot.title || 'Candora Formula')}</span>
          </div>
          <button type="button" class="alert-mini-btn danger" data-ot-script="1">✕</button>
        </div>
      `);
    }

    // Drawings in reverse z-order (topmost first)
    const draws = Array.isArray(ch.drawings) ? ch.drawings : [];
    for (let i = draws.length - 1; i >= 0; i--) {
      const d = draws[i];
      if (!d) continue;
      const meta = (typeof window.TV_TOOL_MAP !== 'undefined' && window.TV_TOOL_MAP[d.type]) || null;
      const lbl = (meta && meta.name) || (d.type || 'Drawing').toUpperCase();
      const visLabel = Array.isArray(d.visibleTfs) ? d.visibleTfs.join(',') : (d.visibleTfs && d.visibleTfs !== 'all' ? d.visibleTfs : 'All TFs');
      const alertCapable = ['hline', 'hray', 'trendline', 'ray', 'extline'].includes(d.type);
      rows.push(`
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 10px;border-bottom:1px solid #1a2030;opacity:${d.hidden ? '0.5' : '1'};">
          <div style="min-width:0;">
            <span style="font-size:10px;color:#fbbf24;font-weight:700;">DRAW</span>
            <span style="font-size:12px;color:#e2e8f0;margin-left:6px;">${esc(lbl)}</span>
            <button type="button" class="alert-mini-btn" data-ot-tf="${i}" title="Cycle Timeframe Visibility" style="margin-left:6px;padding:1px 5px;font-size:10px;">[${esc(visLabel)}]</button>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0;">
            ${alertCapable ? `<button type="button" class="alert-mini-btn" data-ot-alert="${i}" title="Toggle Price-Cross Alert" style="${d.alertEnabled ? 'color:#fbbf24;border-color:#fbbf24;' : ''}">🔔</button>` : ''}
            <button type="button" class="alert-mini-btn" data-ot-eye="${i}" title="Toggle Visibility">${d.hidden ? '🙈' : '👁'}</button>
            <button type="button" class="alert-mini-btn" data-ot-lock="${i}" title="Toggle Lock">${d.locked ? '🔒' : '🔓'}</button>
            <button type="button" class="alert-mini-btn" data-ot-up="${i}" title="Bring Forward" ${i === draws.length - 1 ? 'disabled' : ''}>↑</button>
            <button type="button" class="alert-mini-btn" data-ot-down="${i}" title="Send Backward" ${i === 0 ? 'disabled' : ''}>↓</button>
            <button type="button" class="alert-mini-btn danger" data-ot-del="${i}" title="Delete">✕</button>
          </div>
        </div>
      `);
    }

    bodyEl.innerHTML = rows.length
      ? rows.join('')
      : '<div style="color:#64748b;font-size:12px;padding:16px;text-align:center;">No active drawings or indicators on this chart.</div>';

    const notify = () => {
      if (typeof onChanged === 'function') onChanged(ch);
      else if (typeof ch.render === 'function') ch.render();
      renderTree();
    };

    bodyEl.querySelectorAll('[data-ot-ind]').forEach(btn => btn.addEventListener('click', () => {
      const k = btn.dataset.otInd;
      if (ch.indicators) ch.indicators[k] = false;
      notify();
    }));
    bodyEl.querySelectorAll('[data-ot-pro]').forEach(btn => btn.addEventListener('click', () => {
      if (ch.proIndicators) ch.proIndicators.delete(btn.dataset.otPro);
      notify();
    }));
    bodyEl.querySelectorAll('[data-ot-script]').forEach(btn => btn.addEventListener('click', () => {
      ch.customPlot = null;
      notify();
    }));
    bodyEl.querySelectorAll('[data-ot-tf]').forEach(btn => btn.addEventListener('click', () => {
      const d = draws[Number(btn.dataset.otTf)];
      if (!d) return;
      const order = ['all', 'intraday', 'swing', 'daily'];
      const curKey = Array.isArray(d.visibleTfs) ? 'all' : (d.visibleTfs || 'all');
      const next = order[(order.indexOf(curKey) + 1) % order.length];
      d.visibleTfs = next;
      notify();
    }));
    bodyEl.querySelectorAll('[data-ot-alert]').forEach(btn => btn.addEventListener('click', () => {
      const d = draws[Number(btn.dataset.otAlert)];
      if (!d) return;
      d.alertEnabled = !d.alertEnabled;
      d.alertLastTriggeredTs = null;
      notify();
    }));
    bodyEl.querySelectorAll('[data-ot-eye]').forEach(btn => btn.addEventListener('click', () => {
      const d = draws[Number(btn.dataset.otEye)];
      if (d) d.hidden = !d.hidden;
      notify();
    }));
    bodyEl.querySelectorAll('[data-ot-lock]').forEach(btn => btn.addEventListener('click', () => {
      const d = draws[Number(btn.dataset.otLock)];
      if (d) d.locked = !d.locked;
      notify();
    }));
    bodyEl.querySelectorAll('[data-ot-up]').forEach(btn => btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.otUp);
      if (idx >= 0 && idx < draws.length - 1) {
        [draws[idx], draws[idx + 1]] = [draws[idx + 1], draws[idx]];
        notify();
      }
    }));
    bodyEl.querySelectorAll('[data-ot-down]').forEach(btn => btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.otDown);
      if (idx > 0 && idx < draws.length) {
        [draws[idx], draws[idx - 1]] = [draws[idx - 1], draws[idx]];
        notify();
      }
    }));
    bodyEl.querySelectorAll('[data-ot-del]').forEach(btn => btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.otDel);
      if (idx >= 0 && idx < draws.length) {
        if (ch.selectedDrawing === draws[idx]) ch.selectedDrawing = null;
        draws.splice(idx, 1);
        notify();
      }
    }));
  };

  window.openObjectTreeModal = () => {
    renderTree();
    modal.classList.add('open');
  };
  openBtn?.addEventListener('click', window.openObjectTreeModal);
  closeBtn?.addEventListener('click', () => modal.classList.remove('open'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });
}
