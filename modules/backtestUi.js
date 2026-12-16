// ========================================================
// FEATURE #4: CUSTOM RULE STRATEGY BACKTESTER CONTROLLER
// ========================================================
async function fetchIntrabarSubBars(chart) {
  try {
    const sym = chart && chart.symbol;
    if (!sym || Number(chart.timeframe) <= 1) return null;
    if (typeof isBinanceCryptoSymbol === 'function' && isBinanceCryptoSymbol(sym)) {
      const r = await fetch(`/api/binance/klines?symbol=${encodeURIComponent(sym)}&interval=1m&limit=1000`);
      if (!r.ok) return null;
      const raw = await r.json();
      return Array.isArray(raw) ? raw.map(k => [Math.floor(Number(k[0]) / 1000), +k[1], +k[2], +k[3], +k[4], +k[5] || 0]) : null;
    }
    const r = await fetch(`/api/yahoo/chart?symbol=${encodeURIComponent(sym)}&interval=1m&range=5d`);
    if (!r.ok) return null;
    const d = await r.json();
    return (d && Array.isArray(d.candles)) ? d.candles : null;
  } catch {
    return null;
  }
}

async function runChartStrategyBacktest() {
  const chart = app.charts[app.activeChartIndex] || app.charts[0];
  if (!chart) return;
  const candles = chart.getActiveCandles ? chart.getActiveCandles() : chart.candles;
  if (!candles || candles.length < 60) {
    alert('Need at least 60 candles loaded to run backtest.');
    return;
  }

  const rule = document.getElementById('btRuleSelect')?.value || 'ema_cross';
  const direction = document.getElementById('btDirectionSelect')?.value || 'long';
  const initialCap = Math.max(100, parseFloat(document.getElementById('btCapitalInput')?.value) || 10000);
  const slPct = Math.max(0, parseFloat(document.getElementById('btStopLossInput')?.value) || 0) / 100;
  const tpPct = Math.max(0, parseFloat(document.getElementById('btTakeProfitInput')?.value) || 0) / 100;
  const useTickExec = !!document.getElementById('chkBtTickExec')?.checked;
  const intrabarCandles = useTickExec ? await fetchIntrabarSubBars(chart) : null;
  const subPathByBar = useTickExec && Array.isArray(intrabarCandles) && intrabarCandles.length > 0 ? new Array(candles.length) : null;
  if (subPathByBar) {
    let sp = 0;
    for (let bi = 0; bi < candles.length; bi++) {
      const sTs = candles[bi][0];
      const eTs = (bi + 1 < candles.length) ? candles[bi + 1][0] : Infinity;
      while (sp < intrabarCandles.length && intrabarCandles[sp][0] < sTs) sp++;
      const pts = [];
      while (sp < intrabarCandles.length && intrabarCandles[sp][0] < eTs) {
        const b = intrabarCandles[sp++];
        pts.push(b[1]);
        if (b[4] >= b[1]) pts.push(b[3], b[2], b[4]);
        else pts.push(b[2], b[3], b[4]);
      }
      if (pts.length >= 2) subPathByBar[bi] = pts;
    }
  }

  // Compute signals using existing ChartPhisher math helpers
  let ema9, ema21, sma20, sma50, rsi, macdObj, stObj, bbObj;
  if (rule === 'ema_cross') { ema9 = calcEMA(candles, 9); ema21 = calcEMA(candles, 21); }
  else if (rule === 'sma_cross') { sma20 = calcSMA(candles, 20); sma50 = calcSMA(candles, 50); }
  else if (rule === 'rsi_reversion') { rsi = calcRSI(candles, 14); }
  else if (rule === 'macd_cross') { macdObj = calcMACD(candles, 12, 26, 9); }
  else if (rule === 'supertrend') { stObj = calcSuperTrend(candles, 10, 3); }
  else if (rule === 'bb_reversion') { bbObj = calcBollinger(candles, 20, 2); }
  let pineRes = null;
  if (rule === 'pine_script') {
    const codeEl = document.getElementById('pineScriptInput');
    pineRes = (window.executePineV2 || executePineFormula)(codeEl ? codeEl.value : '', candles, { intrabarCandles });
  }

  let equity = initialCap;
  let peakEq = initialCap;
  let maxDdPct = 0;
  let pos = null; // { side: 'LONG'|'SHORT', entryPrice, entryIdx }
  const trades = [];
  const signals = [];
  const eqSeries = [initialCap];

  const closePos = (exitPrice, exitIdx, reason) => {
    const ret = pos.side === 'LONG'
      ? (exitPrice - pos.entryPrice) / pos.entryPrice
      : (pos.entryPrice - exitPrice) / pos.entryPrice;
    const pnl = equity * ret;
    equity += pnl;
    if (equity > peakEq) peakEq = equity;
    const dd = peakEq > 0 ? ((peakEq - equity) / peakEq) * 100 : 0;
    if (dd > maxDdPct) maxDdPct = dd;
    trades.push({
      side: pos.side,
      entryPrice: pos.entryPrice,
      exitPrice,
      entryIdx: pos.entryIdx,
      exitIdx,
      reason,
      pct: ret * 100,
      pnl
    });
    signals.push({ barIndex: exitIdx, ts: candles[exitIdx][0], type: pos.side === 'LONG' ? 'SELL' : 'BUY', price: exitPrice });
    pos = null;
  };

  for (let i = 2; i < candles.length; i++) {
    const c = candles[i];
    const close = c[4];
    const high = c[2];
    const low = c[3];

    // Check SL / TP (with true 1m Intrabar sub-bars when available, falling back to 4-Tick OHLC path)
    if (pos) {
      const tickPath = (subPathByBar && subPathByBar[i])
        ? subPathByBar[i]
        : (useTickExec ? (close >= c[1] ? [c[1], c[3], c[2], close] : [c[1], c[2], c[3], close]) : [close]);
      for (const px of tickPath) {
        if (!pos) break;
        if (pos.side === 'LONG') {
          if (slPct > 0 && (px <= pos.entryPrice * (1 - slPct) || (!useTickExec && low <= pos.entryPrice * (1 - slPct)))) closePos(pos.entryPrice * (1 - slPct), i, useTickExec ? 'Tick-SL' : 'SL');
          else if (tpPct > 0 && (px >= pos.entryPrice * (1 + tpPct) || (!useTickExec && high >= pos.entryPrice * (1 + tpPct)))) closePos(pos.entryPrice * (1 + tpPct), i, useTickExec ? 'Tick-TP' : 'TP');
        } else {
          if (slPct > 0 && (px >= pos.entryPrice * (1 + slPct) || (!useTickExec && high >= pos.entryPrice * (1 + slPct)))) closePos(pos.entryPrice * (1 + slPct), i, useTickExec ? 'Tick-SL' : 'SL');
          else if (tpPct > 0 && (px <= pos.entryPrice * (1 - tpPct) || (!useTickExec && low <= pos.entryPrice * (1 - tpPct)))) closePos(pos.entryPrice * (1 - tpPct), i, useTickExec ? 'Tick-TP' : 'TP');
        }
      }
    }

    let buySig = false;
    let sellSig = false;
    if (rule === 'ema_cross' && ema9[i] !== null && ema21[i] !== null && ema9[i - 1] !== null && ema21[i - 1] !== null) {
      buySig = ema9[i - 1] <= ema21[i - 1] && ema9[i] > ema21[i];
      sellSig = ema9[i - 1] >= ema21[i - 1] && ema9[i] < ema21[i];
    } else if (rule === 'sma_cross' && sma20[i] !== null && sma50[i] !== null && sma20[i - 1] !== null && sma50[i - 1] !== null) {
      buySig = sma20[i - 1] <= sma50[i - 1] && sma20[i] > sma50[i];
      sellSig = sma20[i - 1] >= sma50[i - 1] && sma20[i] < sma50[i];
    } else if (rule === 'rsi_reversion' && rsi[i] !== null && rsi[i - 1] !== null) {
      buySig = rsi[i - 1] >= 30 && rsi[i] < 30;
      sellSig = rsi[i - 1] <= 65 && rsi[i] > 65;
    } else if (rule === 'macd_cross' && macdObj.macd[i] !== null && macdObj.signal[i] !== null && macdObj.macd[i - 1] !== null && macdObj.signal[i - 1] !== null) {
      buySig = macdObj.macd[i - 1] <= macdObj.signal[i - 1] && macdObj.macd[i] > macdObj.signal[i];
      sellSig = macdObj.macd[i - 1] >= macdObj.signal[i - 1] && macdObj.macd[i] < macdObj.signal[i];
    } else if (rule === 'supertrend') {
      buySig = stObj.dir[i - 1] === -1 && stObj.dir[i] === 1;
      sellSig = stObj.dir[i - 1] === 1 && stObj.dir[i] === -1;
    } else if (rule === 'bb_reversion' && bbObj.lower[i] !== null && bbObj.upper[i] !== null) {
      buySig = candles[i - 1][4] >= bbObj.lower[i - 1] && close < bbObj.lower[i];
      sellSig = candles[i - 1][4] <= bbObj.upper[i - 1] && close > bbObj.upper[i];
    } else if (rule === 'pine_script' && pineRes) {
      buySig = !!(pineRes.buySignals && pineRes.buySignals[i]);
      sellSig = !!(pineRes.sellSignals && pineRes.sellSignals[i]);
    }

    if (buySig) {
      if (pos && pos.side === 'SHORT') closePos(close, i, 'Signal');
      if (!pos) {
        pos = { side: 'LONG', entryPrice: close, entryIdx: i };
        signals.push({ barIndex: i, ts: c[0], type: 'BUY', price: close });
      }
    } else if (sellSig) {
      if (pos && pos.side === 'LONG') closePos(close, i, 'Signal');
      if (!pos && direction === 'both') {
        pos = { side: 'SHORT', entryPrice: close, entryIdx: i };
        signals.push({ barIndex: i, ts: c[0], type: 'SELL', price: close });
      }
    }
    eqSeries.push(equity);
  }

  if (pos) closePos(candles[candles.length - 1][4], candles.length - 1, 'EOD');

  // Wire Deep History, CSV & Excel Export once
  if (!window.__btProWired) {
    window.__btProWired = true;
    const btnDeep = document.getElementById('btnBtDeepRun');
    if (btnDeep) btnDeep.addEventListener('click', async () => {
      const btnLoad = document.getElementById('btnLoadExtendedHistory');
      if (btnLoad) btnLoad.click();
      setTimeout(runChartStrategyBacktest, 900);
    });
    const dl = (name, mime, txt) => {
      const a = document.createElement('a');
      const blobUrl = URL.createObjectURL(new Blob([txt], { type: mime }));
      a.href = blobUrl;
      a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    };
    const btnCsv = document.getElementById('btnBtExportCsv');
    if (btnCsv) btnCsv.addEventListener('click', () => {
      const d = window.__lastBacktestTrades;
      if (!d || !d.trades.length) return alert('Run backtest first.');
      const csv = 'Trade#,Side,Entry,Exit,Reason,PnL%,Net$\n' + d.trades.map((t, i) => `${i + 1},${t.side},${t.entryPrice},${t.exitPrice},${t.reason},${t.pct.toFixed(2)},${t.pnl.toFixed(2)}`).join('\n');
      dl(`backtest_${d.symbol}.csv`, 'text/csv;charset=utf-8;', csv);
    });
    const btnXlsx = document.getElementById('btnBtExportXlsx');
    if (btnXlsx) btnXlsx.addEventListener('click', () => {
      const d = window.__lastBacktestTrades;
      if (!d || !d.trades.length) return alert('Run backtest first.');
      const tbl = `<table><tr><th>#</th><th>Side</th><th>Entry</th><th>Exit</th><th>Reason</th><th>PnL%</th><th>Net$</th></tr>` +
        d.trades.map((t, i) => `<tr><td>${i + 1}</td><td>${t.side}</td><td>${t.entryPrice}</td><td>${t.exitPrice}</td><td>${t.reason}</td><td>${t.pct.toFixed(2)}</td><td>${t.pnl.toFixed(2)}</td></tr>`).join('') + '</table>';
      dl(`backtest_${d.symbol}.xls`, 'application/vnd.ms-excel', tbl);
    });
  }
  // Attach signals onto chart canvas
  chart.backtestSignals = signals;
  chart.render();

  // Render KPIs
  const netDollar = equity - initialCap;
  const netPct = (netDollar / initialCap) * 100;
  const wins = trades.filter(t => t.pnl > 0);
  const losses = trades.filter(t => t.pnl <= 0);
  const winRate = trades.length ? (wins.length / trades.length) * 100 : 0;
  const grossWin = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));
  const pf = grossLoss > 0 ? (grossWin / grossLoss).toFixed(2) : (grossWin > 0 ? '∞' : '0.00');

  const netEl = document.getElementById('btKpiNet');
  if (netEl) {
    netEl.textContent = `${netDollar >= 0 ? '+' : ''}$${netDollar.toFixed(0)} (${netPct >= 0 ? '+' : ''}${netPct.toFixed(1)}%)`;
    netEl.style.color = netDollar >= 0 ? '#10b981' : '#f23645';
  }
  document.getElementById('btKpiWinRate').textContent = winRate.toFixed(1) + '%';
  document.getElementById('btKpiTrades').textContent = String(trades.length);
  document.getElementById('btKpiPf').textContent = String(pf);
  document.getElementById('btKpiDd').textContent = '-' + maxDdPct.toFixed(2) + '%';
  const rets = trades.map(t => t.pct);
  const meanR = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : 0;
  const stdR = rets.length > 1 ? Math.sqrt(rets.reduce((s, r) => s + Math.pow(r - meanR, 2), 0) / (rets.length - 1)) : 0;
  const downRets = rets.filter(r => r < 0);
  const downDev = downRets.length > 0 ? Math.sqrt(downRets.reduce((s, r) => s + r * r, 0) / downRets.length) : 0;
  const sharpe = stdR > 0 ? ((meanR / stdR) * Math.sqrt(rets.length)).toFixed(2) : '0.00';
  const sortino = downDev > 0 ? ((meanR / downDev) * Math.sqrt(rets.length)).toFixed(2) : (meanR > 0 ? '∞' : '0.00');
  const expDollar = trades.length ? (netDollar / trades.length).toFixed(2) : '0.00';
  const elSh = document.getElementById('btKpiSharpe'); if (elSh) elSh.textContent = sharpe;
  const elSo = document.getElementById('btKpiSortino'); if (elSo) elSo.textContent = sortino;
  const elEx = document.getElementById('btKpiExpectancy'); if (elEx) elEx.textContent = (expDollar >= 0 ? '+$' : '-$') + Math.abs(expDollar).toFixed(2);
  window.__lastBacktestTrades = { symbol: chart.symbol, rule, trades };

  // Draw Equity Curve Canvas
  const eqCanvas = document.getElementById('btEquityCanvas');
  if (eqCanvas) {
    const cw = eqCanvas.clientWidth || 620;
    const ch = 110;
    eqCanvas.width = cw;
    eqCanvas.height = ch;
    const ectx = eqCanvas.getContext('2d');
    ectx.clearRect(0, 0, cw, ch);
    const minE = Math.min(...eqSeries);
    const maxE = Math.max(...eqSeries);
    const spanE = (maxE - minE) || 1;
    ectx.beginPath();
    eqSeries.forEach((val, idx) => {
      const x = (idx / Math.max(1, eqSeries.length - 1)) * (cw - 12) + 6;
      const y = ch - 10 - ((val - minE) / spanE) * (ch - 20);
      if (idx === 0) ectx.moveTo(x, y);
      else ectx.lineTo(x, y);
    });
    ectx.strokeStyle = netDollar >= 0 ? '#10b981' : '#f23645';
    ectx.lineWidth = 2;
    ectx.stroke();
  }

  // Render recent trades table
  const tbody = document.getElementById('btTradesBody');
  if (tbody) {
    if (trades.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#64748b;padding:14px;">No signals triggered on current candle range.</td></tr>';
    } else {
      const escBt = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
      tbody.innerHTML = trades.slice().reverse().slice(0, 40).map((t, idx) => `
            <tr>
              <td>${trades.length - idx}</td>
              <td style="color:${t.side === 'LONG' ? '#10b981' : '#f23645'};font-weight:700;">${escBt(t.side)}</td>
              <td>${escBt(formatPrice(t.entryPrice, chart.symbol))}</td>
              <td>${escBt(formatPrice(t.exitPrice, chart.symbol))}</td>
              <td>${escBt(t.reason)}</td>
              <td style="color:${t.pct >= 0 ? '#10b981' : '#f23645'};">${t.pct >= 0 ? '+' : ''}${t.pct.toFixed(2)}%</td>
              <td style="color:${t.pnl >= 0 ? '#10b981' : '#f23645'};font-weight:700;">${t.pnl >= 0 ? '+' : ''}$${t.pnl.toFixed(2)}</td>
            </tr>
          `).join('');
    }
  }
}

function renderBacktestSignalsOnChart(chart, ctx, candles, startIndex, endIndex, chartW, chartH, step) {
  const sigs = chart.backtestSignals;
  if (!Array.isArray(sigs) || sigs.length === 0) return;
  ctx.save();
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  sigs.forEach(s => {
    if (s.barIndex < startIndex || s.barIndex > endIndex) return;
    const c = candles[s.barIndex];
    if (!c) return;
    const x = chartW - (endIndex - s.barIndex + 0.5) * step;
    const isBuy = s.type === 'BUY';
    const y = isBuy ? Math.min(chartH - 14, chart.priceToY(c[3]) + 14) : Math.max(14, chart.priceToY(c[2]) - 14);
    ctx.fillStyle = isBuy ? '#10b981' : '#f23645';
    ctx.fillText(isBuy ? '▲ BUY' : '▼ SELL', x, y);
  });
  ctx.restore();
}

const btModal = document.getElementById('backtestModal');
document.getElementById('btnOpenBacktest')?.addEventListener('click', () => {
  const chart = app.charts[app.activeChartIndex] || app.charts[0];
  const badge = document.getElementById('btActiveSymbolBadge');
  if (badge && chart) badge.textContent = (typeof formatDisplaySymbol === 'function' ? formatDisplaySymbol(chart.symbol) : chart.symbol) + ' • ' + chart.formatTFLabel();
  btModal?.classList.add('open');
});
document.getElementById('btnCloseBacktestModal')?.addEventListener('click', () => btModal?.classList.remove('open'));
btModal?.addEventListener('click', (e) => { if (e.target === btModal) btModal.classList.remove('open'); });
document.getElementById('btnRunBacktest')?.addEventListener('click', runChartStrategyBacktest);
document.getElementById('btnClearBacktestSignals')?.addEventListener('click', () => {
  const chart = app.charts[app.activeChartIndex] || app.charts[0];
  if (chart) { chart.backtestSignals = []; chart.render(); }
});
