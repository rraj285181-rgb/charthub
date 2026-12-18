import { executePineV2, PINE_PRESETS_V2 } from '/modules/pineEngine.js';
import { indicatorMathExports } from '/modules/indicatorMath.js';
import { installIndicatorMemoization } from '/modules/indicatorCache.js';
import { computeWorkerClient } from '/modules/workerClient.js';
import { isDrawingVisibleOnTimeframe, renderFootprintOverlay, renderVisibleRangeVolumeProfile, computeVisibleRangeVolumeProfile, computeFixedRangeVolumeProfile, computeAnchoredVwapWithBands, getDrawingPriceAtTime, initObjectTreeUI } from '/modules/chartLayers.js';
import { marketStream } from '/modules/marketStream.js';
import { initLiveBrokerUI } from '/modules/liveBroker.js';
import { initServerAlertsUI } from '/modules/serverAlerts.js';

// Expose modular indicator math, O(1) series memoization cache, chart layers, Web Worker & Formula runtime
window.__indicatorMath = indicatorMathExports;
Object.assign(window, indicatorMathExports);
installIndicatorMemoization(window);
window.computeWorkerClient = computeWorkerClient;
window.isDrawingVisibleOnTimeframe = isDrawingVisibleOnTimeframe;
window.renderFootprintOverlay = renderFootprintOverlay;
window.renderVisibleRangeVolumeProfile = renderVisibleRangeVolumeProfile;
window.computeVisibleRangeVolumeProfile = computeVisibleRangeVolumeProfile;
window.computeFixedRangeVolumeProfile = computeFixedRangeVolumeProfile;
window.computeAnchoredVwapWithBands = computeAnchoredVwapWithBands;
window.getDrawingPriceAtTime = getDrawingPriceAtTime;
window.redrawAllChartsForBroker = () => {
  if (typeof app !== 'undefined' && Array.isArray(app.charts)) {
    app.charts.forEach(c => { if (c && typeof c.render === 'function') c.render(); });
  }
};
window.executePineV2 = executePineV2;

initObjectTreeUI({
  getActiveChart: () => (typeof app !== 'undefined' && app.charts) ? app.charts[app.activeChartIndex || 0] : null,
  onChanged: (ch) => {
    if (typeof syncIndicatorsModalFromChart === 'function') syncIndicatorsModalFromChart(ch);
    if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(ch);
    if (ch && typeof ch.render === 'function') ch.render();
  }
});
if (typeof PINE_PRESETS !== 'undefined' && PINE_PRESETS) {
  Object.assign(PINE_PRESETS, PINE_PRESETS_V2);
}

// Set default Candora Formula script if untouched
const pineInput = document.getElementById('pineScriptInput');
if (pineInput && (pineInput.value.includes('// Pine Formula Script') || pineInput.value.includes('// Candora Formula Script'))) {
  pineInput.value = PINE_PRESETS_V2.emaCross;
}

// Inject Strategy Tester KPI strip into Pine Console
const pinePanel = document.getElementById('pineConsolePanel');
if (pinePanel && !document.getElementById('pineStrategySummaryBar')) {
  const bar = document.createElement('div');
  bar.id = 'pineStrategySummaryBar';
  bar.style.cssText = 'display:none;padding:6px 12px;background:#060709;border-bottom:1px solid #1e2330;font-size:11px;color:#cbd5e1;gap:14px;flex-wrap:wrap;align-items:center;';
  const editorEl = document.getElementById('pineScriptInput');
  if (editorEl && editorEl.parentNode) {
    editorEl.parentNode.insertBefore(bar, editorEl);
  }
}

const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

window.renderPineStrategySummary = (summary, title, warnings) => {
  const bar = document.getElementById('pineStrategySummaryBar');
  if (!bar) return;
  const warnList = Array.isArray(warnings) ? warnings : [];
  if (!summary && warnList.length === 0) {
    bar.style.display = 'none';
    return;
  }
  bar.style.display = 'flex';
  let html = '';
  if (summary) {
    const pnlColor = summary.netProfit >= 0 ? '#34d399' : '#f87171';
    html += `
      <strong style="color:#38bdf8;">${escHtml(title || 'Strategy Backtest')}:</strong>
      <span>Trades: <b>${summary.totalTrades}</b></span>
      <span>Win Rate: <b>${summary.winRate.toFixed(1)}%</b></span>
      <span>Net P&amp;L: <b style="color:${pnlColor};">${summary.netProfit >= 0 ? '+' : ''}$${summary.netProfit.toFixed(2)} (${summary.netProfitPct.toFixed(2)}%)</b></span>
      <span>Max DD: <b style="color:#f59e0b;">${summary.maxDrawdownPct.toFixed(2)}%</b></span>
      <span>Profit Factor: <b>${summary.profitFactor.toFixed(2)}</b></span>
    `;
  }
  if (warnList.length > 0) {
    html += `<span style="color:#fbbf24;">⚠ ${escHtml(warnList.join(' | '))}</span>`;
  }
  bar.innerHTML = html;
};

const clearBtn = document.getElementById('btnClearPineScript');
clearBtn?.addEventListener('click', () => window.renderPineStrategySummary(null));

// Initialize Live Broker Execution UI inside Paper/Trade modal
initLiveBrokerUI({
  getActiveSymbol: () => {
    const ch = (typeof app !== 'undefined' && app.charts) ? app.charts[app.activeChartIndex || 0] : null;
    return (ch && ch.symbol) || 'BTCUSDT';
  },
  getLatestPrice: () => {
    const ch = (typeof app !== 'undefined' && app.charts) ? app.charts[app.activeChartIndex || 0] : null;
    if (ch && Array.isArray(ch.candles) && ch.candles.length) {
      return ch.candles[ch.candles.length - 1][4];
    }
    return 0;
  },
  showToast: (title, sub) => {
    if (typeof showAlertToast === 'function') showAlertToast(title, sub);
  }
});

// Connect to Shared Server SSE Market Stream (#6)
const subscribeActiveCharts = () => {
  if (typeof app === 'undefined' || !Array.isArray(app.charts)) return;
  const syms = app.charts.map(c => c && c.symbol).filter(Boolean);
  if (syms.length > 0) marketStream.subscribe(syms);
};

marketStream.onTick((tick) => {
  if (typeof app === 'undefined' || !Array.isArray(app.charts)) return;
  if (app.replay && app.replay.active) return;
  app.charts.forEach(ch => {
    if (!ch || ch.symbol !== tick.symbol || !Array.isArray(ch.candles) || ch.candles.length === 0) return;
    if (app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(ch.symbol)) return;
    const isBinance = (typeof window.isBinanceCryptoSymbol === 'function')
      ? window.isBinanceCryptoSymbol(ch.symbol)
      : /^[A-Z0-9]{4,14}(USDT|USDC|BUSD|FDUSD)$/.test(String(ch.symbol || '').toUpperCase());
    if (!isBinance) return;
    if (ch.exchange && ch.exchange !== 'binance_spot' && ch.exchange !== 'binance') return;
    const last = ch.candles[ch.candles.length - 1];
    if (last && Number.isFinite(tick.price)) {
      last[4] = tick.price;
      if (tick.price > last[2]) last[2] = tick.price;
      if (tick.price < last[3]) last[3] = tick.price;
      if (typeof ch.render === 'function') ch.render();
    }
  });
});

initServerAlertsUI({
  getWebhookConfig: () => (typeof window.loadAlertWebhooks === 'function') ? window.loadAlertWebhooks() : {},
  getHeaders: (withJson) => (typeof window.getAlertOwnerHeaders === 'function') ? window.getAlertOwnerHeaders(withJson) : (withJson ? { 'Content-Type': 'application/json' } : {}),
  showToast: (title, sub) => {
    if (typeof showAlertToast === 'function') showAlertToast(title, sub);
  }
});

marketStream.onServerAlert((ev) => {
  const myUid = (typeof window.getActiveAlertOwnerUid === 'function') ? window.getActiveAlertOwnerUid() : '';
  if (ev && ev.ownerUid && myUid && ev.ownerUid !== myUid) return;
  if (typeof showAlertToast === 'function') {
    showAlertToast(`🚨 24/7 Server Alert: ${ev.symbol}`, `${ev.condition} ${ev.target || ''} @ ${ev.price}`);
  }
});

setTimeout(subscribeActiveCharts, 1500);
setInterval(subscribeActiveCharts, 10000);
