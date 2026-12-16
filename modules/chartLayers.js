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
 * Renders estimated Intrabar Footprint (Buy/Sell Volume Delta & POC bar) onto main price canvas
 * when candles lack L2 tick data, giving orderflow intuition directly on OHLCV bars.
 */
export function renderFootprintOverlay(chart, ctx, candles, startIndex, endIndex, chartW, chartH, step) {
  if (!Array.isArray(candles) || candles.length === 0 || step < 10) return;
  const maxBarsToDraw = 65;
  const fromIdx = Math.max(startIndex, endIndex - maxBarsToDraw);
  ctx.save();
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';

  for (let i = fromIdx; i <= endIndex; i++) {
    const c = candles[i];
    if (!c) continue;
    const [, o, h, l, cl, rawVol] = c;
    const vol = Math.max(1, Number(rawVol) || Math.abs(cl - o) * 100 || 10);
    const range = Math.max(1e-9, h - l);
    const bodyRatio = (cl - o) / range; // -1..+1
    const upperWickPct = (h - Math.max(o, cl)) / range;
    const lowerWickPct = (Math.min(o, cl) - l) / range;
    const deltaPct = Math.max(-0.95, Math.min(0.95, bodyRatio * 0.72 + (lowerWickPct - upperWickPct) * 0.28));
    const delta = Math.round(vol * deltaPct);

    const x = Math.round(chartW - (endIndex - i + 0.5) * step);
    const yHi = chart.priceToY(h);
    const yLo = chart.priceToY(l);
    const barH = Math.max(4, yLo - yHi);
    const rows = Math.min(6, Math.max(3, Math.floor(barH / 10)));
    const rowH = barH / rows;
    const pocPrice = o + (cl - o) * 0.55;
    const pocY = chart.priceToY(pocPrice);

    // Draw horizontal delta levels across candle width
    const halfW = Math.max(4, Math.min(18, step * 0.34));
    for (let r = 0; r < rows; r++) {
      const ry = yHi + r * rowH;
      const isBuyDominant = delta >= 0 ? (r >= 1) : (r === rows - 1);
      ctx.fillStyle = isBuyDominant ? 'rgba(16, 185, 129, 0.20)' : 'rgba(244, 63, 94, 0.20)';
      ctx.fillRect(x - halfW, ry, halfW * 2, Math.max(1, rowH - 1));
    }

    // Highlight Point of Control tick
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - halfW - 1, pocY);
    ctx.lineTo(x + halfW + 1, pocY);
    ctx.stroke();

    // Delta value label below candle low when space permits
    if (step >= 18) {
      const fmtDelta = (d) => {
        const abs = Math.abs(d);
        const s = abs >= 1e6 ? (abs / 1e6).toFixed(1) + 'M' : abs >= 1e3 ? (abs / 1e3).toFixed(1) + 'K' : String(abs);
        return (d >= 0 ? '+' : '-') + s;
      };
      const lblY = Math.min(chartH - 6, yLo + 11);
      ctx.fillStyle = delta >= 0 ? '#34d399' : '#fb7185';
      ctx.fillText(fmtDelta(delta), x, lblY);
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
          <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-bottom:1px solid #1a2030;background:#0c111b;">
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
          <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-bottom:1px solid #1a2030;background:#0c111b;">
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
        <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-bottom:1px solid #1a2030;background:#0c111b;">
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
      rows.push(`
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 10px;border-bottom:1px solid #1a2030;opacity:${d.hidden ? '0.5' : '1'};">
          <div style="min-width:0;">
            <span style="font-size:10px;color:#fbbf24;font-weight:700;">DRAW</span>
            <span style="font-size:12px;color:#e2e8f0;margin-left:6px;">${esc(lbl)}</span>
            <span style="font-size:10px;color:#64748b;margin-left:6px;">[${esc(visLabel)}]</span>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0;">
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
