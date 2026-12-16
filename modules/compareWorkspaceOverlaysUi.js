// Extracted from index.html: Compare Overlay, MTF/VPVR/SMC/Patterns & Tools Launchers
    // ========================================================
    // FEATURE #3: MULTI-SYMBOL COMPARE OVERLAY CONTROLLER
    // ========================================================
    const COMPARE_PALETTE = ['#f59e0b', '#a855f7', '#10b981', '#ec4899'];

    function alignCompareSeries(mainCandles, compCandles, startIndex, endIndex) {
      const values = new Array(mainCandles.length).fill(null);
      if (!compCandles || compCandles.length === 0) return { values, basePrice: 1, lastVal: null };

      let j = 0;
      const nComp = compCandles.length;
      for (let i = 0; i < mainCandles.length; i++) {
        const ts = mainCandles[i][0];
        while (j + 1 < nComp && compCandles[j + 1][0] <= ts) {
          j++;
        }
        if (compCandles[j] && Math.abs(compCandles[j][0] - ts) <= 86400 * 7) {
          values[i] = compCandles[j][4];
        }
      }

      let basePrice = null;
      for (let i = startIndex; i <= endIndex; i++) {
        if (values[i] !== null && Number.isFinite(values[i]) && values[i] > 0) {
          basePrice = values[i];
          break;
        }
      }
      if (!basePrice) {
        const lastValid = compCandles[compCandles.length - 1][4];
        basePrice = lastValid || 1;
      }
      let lastVal = null;
      for (let i = endIndex; i >= startIndex; i--) {
        if (values[i] !== null) { lastVal = values[i]; break; }
      }
      return { values, basePrice, lastVal };
    }

    function renderChartCompareOverlays(chart, ctx, candles, startIndex, endIndex, chartW, chartH, step) {
      const legendEl = chart.compareLegendEl;
      const alignedList = chart._alignedCompares || [];

      if (!chart.compareSymbols || chart.compareSymbols.length === 0) {
        if (legendEl) legendEl.innerHTML = '';
        return;
      }

      const spanT = (chart.maxT - chart.minT) || 1;
      const valToCompareY = (val, basePrice) => {
        if (chart.scaleMode === 'percent') {
          const pct = ((val - basePrice) / Math.max(1e-9, basePrice)) * 100;
          return chartH - ((pct - chart.minT) / spanT) * chartH;
        }
        return chart.priceToY(val);
      };

      const chips = [];
      alignedList.forEach(({ comp, aligned }) => {
        ctx.save();
        ctx.strokeStyle = comp.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        let started = false;
        const cmpStride = Math.max(1, Math.floor((endIndex - startIndex) / Math.max(200, chartW)));
        for (let i = startIndex; i <= endIndex; i += cmpStride) {
          const val = aligned.values[i];
          if (val === null || !Number.isFinite(val)) continue;
          const x = chartW - (endIndex - i + 0.5) * step;
          const y = valToCompareY(val, aligned.basePrice);
          if (!started) { ctx.moveTo(x, y); started = true; }
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Draw right axis percentage badge for comparison series
        let pctStr = '--';
        if (aligned.lastVal !== null && aligned.basePrice > 0) {
          const pct = ((aligned.lastVal - aligned.basePrice) / aligned.basePrice) * 100;
          pctStr = (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%';
          const lastY = Math.round(valToCompareY(aligned.lastVal, aligned.basePrice));
          if (lastY >= 8 && lastY <= chartH - 8) {
            ctx.fillStyle = comp.color;
            ctx.fillRect(chartW, lastY - 9, chart.priceScaleWidth, 18);
            ctx.fillStyle = '#0b0e14';
            ctx.font = 'bold 10px monospace';
            ctx.textAlign = 'left';
            ctx.fillText(pctStr, chartW + 4, lastY + 3);
          }
        }
        ctx.restore();

        const disp = (typeof formatDisplaySymbol === 'function') ? formatDisplaySymbol(comp.symbol) : comp.symbol;
        chips.push(`
          <span class="chart-compare-chip">
            <span class="chart-compare-dot" style="background:${comp.color};"></span>
            <span>${escapeAlertHtml(disp)}</span>
            <span style="color:${comp.color};font-variant-numeric:tabular-nums;">${pctStr}</span>
            <button type="button" class="chart-compare-rm" data-rm-compare="${escapeAlertHtml(comp.symbol)}" title="Remove Compare">×</button>
          </span>
        `);
      });

      if (legendEl) {
        legendEl.innerHTML = chips.join('');
        legendEl.querySelectorAll('[data-rm-compare]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            removeCompareSymbolFromChart(chart, btn.dataset.rmCompare);
          });
        });
      }
    }

    async function fetchCompareCandles(symbol, tfMinutes) {
      try {
        const isBinance = (typeof isCryptoBinanceSymbol === 'function' && isCryptoBinanceSymbol(symbol)) ||
          symbol.startsWith('BINANCE_USDM:') || symbol.startsWith('BINANCE_COINM:') || symbol.endsWith('USDT');
        if (isBinance) {
          const interval = typeof tfToBinanceInterval === 'function' ? tfToBinanceInterval(tfMinutes) : '15m';
          let market = 'spot';
          let apiSym = symbol;
          if (symbol.startsWith('BINANCE_USDM:')) { market = 'usdm'; apiSym = symbol.slice(13); }
          else if (symbol.startsWith('BINANCE_COINM:')) { market = 'coinm'; apiSym = symbol.slice(14); }
          const resp = await fetch(`/api/binance/klines?symbol=${encodeURIComponent(apiSym)}&interval=${interval}&limit=500&market=${market}`);
          if (!resp.ok) return null;
          const raw = await resp.json();
          if (!Array.isArray(raw)) return null;
          return raw.map(k => [Math.floor(Number(k[0]) / 1000), +k[1], +k[2], +k[3], +k[4], +k[5]]);
        } else {
          const yp = typeof tfToYahooParams === 'function' ? tfToYahooParams(tfMinutes) : { interval: '15m', range: '5d' };
          const resp = await fetch(`/api/yahoo/chart?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(yp.interval)}&range=${encodeURIComponent(yp.range)}`);
          if (!resp.ok) return null;
          const data = await resp.json();
          return (data && Array.isArray(data.candles)) ? data.candles : null;
        }
      } catch (err) {
        return null;
      }
    }

    async function addCompareSymbolToChart(chart, symbol) {
      if (!chart || !symbol) return;
      if (!Array.isArray(chart.compareSymbols)) chart.compareSymbols = [];
      if (chart.compareSymbols.some(x => x.symbol === symbol)) return;

      const maxAllowed = (typeof isProUnlocked === 'function' ? isProUnlocked() : (currentAuthUser && currentAuthUser.plan === 'pro')) ? 4 : 2;
      if (chart.compareSymbols.length >= maxAllowed) {
        alert(`Compare limit reached (${maxAllowed} symbols on ${maxAllowed === 4 ? 'Pro' : 'Free'} plan). Upgrade to Pro or remove an overlay.`);
        return;
      }

      if (chart.compareSymbols.length === 0) {
        chart._preCompareScaleMode = chart.scaleMode;
        chart.scaleMode = 'percent';
      }

      const color = COMPARE_PALETTE[chart.compareSymbols.length % COMPARE_PALETTE.length];
      const entry = { symbol, color, candles: [] };
      chart.compareSymbols.push(entry);
      updateCompareTopbarBadge();

      const candles = await fetchCompareCandles(symbol, chart.timeframe || 15);
      if (candles && candles.length > 0) {
        entry.candles = candles;
      }
      chart.render();
      renderCompareActiveList();
    }

    function removeCompareSymbolFromChart(chart, symbol) {
      if (!chart || !Array.isArray(chart.compareSymbols)) return;
      chart.compareSymbols = chart.compareSymbols.filter(x => x.symbol !== symbol);
      if (chart.compareSymbols.length === 0 && chart._preCompareScaleMode) {
        chart.scaleMode = chart._preCompareScaleMode;
        delete chart._preCompareScaleMode;
      }
      updateCompareTopbarBadge();
      chart.render();
      renderCompareActiveList();
    }

    async function refreshChartCompareSymbols(chart) {
      if (!chart || !Array.isArray(chart.compareSymbols) || chart.compareSymbols.length === 0) return;
      await Promise.all(chart.compareSymbols.map(async entry => {
        const candles = await fetchCompareCandles(entry.symbol, chart.timeframe || 15);
        if (candles && candles.length > 0) entry.candles = candles;
      }));
      chart.render();
    }

    function updateCompareTopbarBadge() {
      const badge = document.getElementById('compareCountBadge');
      const chart = app.charts[app.activeChartIndex] || app.charts[0];
      const count = (chart && Array.isArray(chart.compareSymbols)) ? chart.compareSymbols.length : 0;
      if (badge) {
        badge.textContent = count;
        badge.classList.toggle('has-items', count > 0);
      }
    }

    function renderCompareActiveList() {
      const wrap = document.getElementById('compareActiveListWrap');
      if (!wrap) return;
      const chart = app.charts[app.activeChartIndex] || app.charts[0];
      const list = (chart && Array.isArray(chart.compareSymbols)) ? chart.compareSymbols : [];
      if (list.length === 0) {
        wrap.innerHTML = '';
        return;
      }
      wrap.innerHTML = '<div style="font-size:11px;color:#94a3b8;margin-bottom:6px;font-weight:700;">ACTIVE OVERLAYS (% NORMALIZED)</div>' +
        list.map(c => `
          <div class="cp-compare-item" style="margin-bottom:4px;">
            <span style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:#f8fafc;">
              <span class="chart-compare-dot" style="background:${c.color};"></span>
              ${escapeAlertHtml(typeof formatDisplaySymbol === 'function' ? formatDisplaySymbol(c.symbol) : c.symbol)}
            </span>
            <button type="button" class="tv-btn" data-modal-rm-compare="${escapeAlertHtml(c.symbol)}" style="padding:2px 8px;font-size:11px;color:#f87171;">Remove</button>
          </div>
        `).join('');
      wrap.querySelectorAll('[data-modal-rm-compare]').forEach(btn => {
        btn.addEventListener('click', () => removeCompareSymbolFromChart(chart, btn.dataset.modalRmCompare));
      });
    }

    async function renderCompareSearchResults(query = '') {
      const box = document.getElementById('compareSearchResults');
      if (!box) return;
      const q = query.trim().toLowerCase();
      let pool = [];
      if (typeof getMergedBinanceCatalog === 'function') {
        pool = pool.concat(getMergedBinanceCatalog().slice(0, 60));
      }
      if (typeof ALL_MARKET_SYMBOLS !== 'undefined') {
        pool = pool.concat(ALL_MARKET_SYMBOLS);
      }
      const seen = new Set();
      let matches = [];
      for (const item of pool) {
        const sym = item.symbol || item.sym;
        if (!sym || seen.has(sym)) continue;
        seen.add(sym);
        const disp = item.display || item.name || sym;
        if (!q || sym.toLowerCase().includes(q) || disp.toLowerCase().includes(q)) {
          matches.push({ symbol: sym, display: disp, category: item.category || item.group || 'Market' });
          if (matches.length >= 20) break;
        }
      }
      if (matches.length < 5 && q.length >= 2 && typeof fetchYahooSearchCached === 'function') {
        const remote = await fetchYahooSearchCached(q);
        remote.forEach(r => {
          if (r && r.symbol && !seen.has(r.symbol)) {
            seen.add(r.symbol);
            matches.push({ symbol: r.symbol, display: r.display || r.symbol, category: r.category || 'Global' });
          }
        });
      }
      box.innerHTML = matches.map(m => `
        <div class="cp-compare-item" data-add-csym="${escapeAlertHtml(m.symbol)}">
          <div>
            <strong style="font-size:12.5px;color:#f8fafc;">${escapeAlertHtml(m.display)}</strong>
            <span style="font-size:11px;color:#64748b;margin-left:6px;">${escapeAlertHtml(m.symbol)}</span>
          </div>
          <span style="font-size:11px;color:#38bdf8;font-weight:700;">+ Overlay</span>
        </div>
      `).join('') || '<div style="padding:12px;text-align:center;color:#64748b;font-size:12px;">No matching symbols</div>';

      box.querySelectorAll('[data-add-csym]').forEach(row => {
        row.addEventListener('click', () => {
          const chart = app.charts[app.activeChartIndex] || app.charts[0];
          addCompareSymbolToChart(chart, row.dataset.addCsym);
          document.getElementById('compareModal').classList.remove('open');
        });
      });
    }

    const compareModalEl = document.getElementById('compareModal');
    const btnIndOpenCompareEl = document.getElementById('btnIndOpenCompare');
    const btnCloseCompareEl = document.getElementById('btnCloseCompareModal');
    const compareSearchEl = document.getElementById('compareSearchInput');
    function openCompareModal() {
      if (!compareModalEl) return;
      renderCompareActiveList();
      renderCompareSearchResults(compareSearchEl ? compareSearchEl.value : '');
      compareModalEl.classList.add('open');
      if (compareSearchEl) setTimeout(() => compareSearchEl.focus(), 50);
    }
    window.openCompareModal = openCompareModal;
    if (btnIndOpenCompareEl) {
      btnIndOpenCompareEl.addEventListener('click', () => {
        document.getElementById('indicatorsModal')?.classList.remove('open');
        openCompareModal();
      });
    }
    if (btnCloseCompareEl && compareModalEl) {
      btnCloseCompareEl.addEventListener('click', () => compareModalEl.classList.remove('open'));
    }
    if (compareModalEl) {
      compareModalEl.addEventListener('click', (e) => {
        if (e.target === compareModalEl) compareModalEl.classList.remove('open');
      });
    }
    if (compareSearchEl) {
      compareSearchEl.addEventListener('input', (e) => renderCompareSearchResults(e.target.value));
    }
    document.querySelectorAll('#comparePresets [data-csym]').forEach(btn => {
      btn.addEventListener('click', () => {
        const chart = app.charts[app.activeChartIndex] || app.charts[0];
        addCompareSymbolToChart(chart, btn.dataset.csym);
        if (compareModalEl) compareModalEl.classList.remove('open');
      });
    });

    // ========================================================
    // FEATURE #10: SIDEBAR TOOLS SECTION CONTROLLER
    // ========================================================
    function updateToolsLiveStats() {
      const jStats = document.getElementById('toolJournalLiveStats');
      if (jStats && typeof tradeJournalData !== 'undefined') {
        const total = tradeJournalData.length;
        const wins = tradeJournalData.filter(t => Number(t.pnl) > 0).length;
        const net = tradeJournalData.reduce((s, t) => s + (Number(t.pnl) || 0), 0);
        const wr = total > 0 ? Math.round((wins / total) * 100) : 0;
        jStats.innerHTML = `<span>Trades: <strong>${total}</strong></span><span>Win Rate: <strong>${wr}%</strong></span><span>Net P&amp;L: <strong style="color:${net >= 0 ? '#10b981' : '#f23645'}">${net >= 0 ? '+' : ''}${net.toFixed(2)}</strong></span>`;
      }
      const fVal = document.getElementById('fngModalScore')?.textContent;
      const fLbl = document.getElementById('fngModalClass')?.textContent;
      const tVal = document.getElementById('toolFngVal');
      const tLbl = document.getElementById('toolFngLabel');
      if (tVal && fVal && fVal !== '--') tVal.textContent = fVal;
      if (tLbl && fLbl && fLbl !== '--') tLbl.textContent = fLbl;

      const tAuthSt = document.getElementById('toolAuthStatus');
      const tAuthPl = document.getElementById('toolAuthPlan');
      if (tAuthSt) tAuthSt.textContent = currentAuthUser ? (currentAuthUser.name || currentAuthUser.email) : 'Guest (Local)';
      if (tAuthPl) {
        const isProNow = typeof isProUnlocked === 'function' ? isProUnlocked() : (currentAuthUser && currentAuthUser.plan === 'pro');
        tAuthPl.textContent = isProNow ? 'PRO' : 'Standard';
        tAuthPl.style.color = isProNow ? '#fbbf24' : '#94a3b8';
      }
    }

    function recalcToolCompound() {
      const cap = parseFloat(document.getElementById('toolCompCap')?.value) || 0;
      const rate = parseFloat(document.getElementById('toolCompRate')?.value) || 0;
      const months = parseInt(document.getElementById('toolCompMonths')?.value, 10) || 0;
      const finalBal = cap * Math.pow(1 + rate / 100, Math.max(0, months));
      const gain = finalBal - cap;
      const rEl = document.getElementById('toolCompResult');
      const gEl = document.getElementById('toolCompProfit');
      if (rEl) rEl.textContent = Math.round(finalBal).toLocaleString();
      if (gEl) gEl.textContent = (gain >= 0 ? '+' : '') + Math.round(gain).toLocaleString();
    }
    ['toolCompCap', 'toolCompRate', 'toolCompMonths'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', recalcToolCompound);
    });
    recalcToolCompound();

    function selectToolsSection() {
      document.querySelectorAll('#homeLeftSidebar .home-side-item').forEach(el => el.classList.remove('active'));
      const sideTools = document.getElementById('sideItemTools');
      if (sideTools) sideTools.classList.add('active');

      const cmdBarEl = document.querySelector('.tv-home-cmdbar');
      if (cmdBarEl) cmdBarEl.style.display = 'none';
      const deltaBannerEl = document.getElementById('deltaHomeBanner');
      if (deltaBannerEl) deltaBannerEl.style.display = 'none';
      const bmSec = document.getElementById('homeBenchmarksSection');
      if (bmSec) bmSec.style.display = 'none';

      const mainContainer = document.querySelector('.main-page-container');
      if (mainContainer) {
        mainContainer.querySelectorAll(':scope > [data-tv-cats]').forEach(sec => sec.classList.add('tv-cat-hidden'));
        const sregBar = document.getElementById('tvStocksRegionBar');
        if (sregBar) sregBar.classList.add('tv-cat-hidden');
      }
      const brokerSec = document.getElementById('tvBrokerShowcaseSection');
      if (brokerSec) brokerSec.classList.add('tv-cat-hidden');
      const csvSec = document.getElementById('tvCsvShowcaseSection');
      if (csvSec) csvSec.classList.add('tv-cat-hidden');
      const toolsSec = document.getElementById('tvToolsShowcaseSection');
      if (toolsSec) toolsSec.classList.remove('tv-cat-hidden');

      updateToolsLiveStats();
      const mainScroll = document.getElementById('homeMainScroll') || document.getElementById('homeScreen');
      if (mainScroll) mainScroll.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function renderHomeCsvUploadedList() {
      const wrap = document.getElementById('csvUploadedMountWrap');
      const mount = document.getElementById('csvUploadedListMount');
      if (!wrap || !mount) return;
      const syms = Object.keys(app.datasets || {}).filter(s => app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(s));
      if (syms.length === 0) {
        wrap.style.display = 'none';
        mount.innerHTML = '';
        return;
      }
      wrap.style.display = 'flex';
      mount.innerHTML = syms.map(sym => {
        const count = (app.datasets[sym] || []).length;
        return `<div class="csv-uploaded-card" data-open-csv="${sym}">
          <div>
            <div style="font-size:13.5px;font-weight:700;color:#f8fafc;">${sym}</div>
            <div style="font-size:11px;color:#94a3b8;">${count} candles loaded</div>
          </div>
          <span style="font-size:12px;font-weight:600;color:#60a5fa;">Open Chart ↗</span>
        </div>`;
      }).join('');
      mount.querySelectorAll('[data-open-csv]').forEach(card => {
        card.addEventListener('click', () => launchHomeAsset(card.dataset.openCsv, true));
      });
    }

    function selectCsvSection() {
      document.querySelectorAll('#homeLeftSidebar .home-side-item').forEach(el => el.classList.remove('active'));
      const sideCsv = document.getElementById('sideItemCsv');
      if (sideCsv) sideCsv.classList.add('active');

      const cmdBarEl = document.querySelector('.tv-home-cmdbar');
      if (cmdBarEl) cmdBarEl.style.display = 'none';
      const deltaBannerEl = document.getElementById('deltaHomeBanner');
      if (deltaBannerEl) deltaBannerEl.style.display = 'none';
      const bmSec = document.getElementById('homeBenchmarksSection');
      if (bmSec) bmSec.style.display = 'none';

      const mainContainer = document.querySelector('.main-page-container');
      if (mainContainer) {
        mainContainer.querySelectorAll(':scope > [data-tv-cats]').forEach(sec => sec.classList.add('tv-cat-hidden'));
        const sregBar = document.getElementById('tvStocksRegionBar');
        if (sregBar) sregBar.classList.add('tv-cat-hidden');
      }
      const brokerSec = document.getElementById('tvBrokerShowcaseSection');
      if (brokerSec) brokerSec.classList.add('tv-cat-hidden');
      const toolsSec = document.getElementById('tvToolsShowcaseSection');
      if (toolsSec) toolsSec.classList.add('tv-cat-hidden');
      const csvSec = document.getElementById('tvCsvShowcaseSection');
      if (csvSec) csvSec.classList.remove('tv-cat-hidden');

      renderHomeCsvUploadedList();
      const mainScroll = document.getElementById('homeMainScroll') || document.getElementById('homeScreen');
      if (mainScroll) mainScroll.scrollTo({ top: 0, behavior: 'smooth' });
    }

    const homeCsvDropZone = document.getElementById('csvHomeDropZone');
    const homeCsvInput = document.getElementById('homeCsvFileInput');
    const btnHomeCsvBrowse = document.getElementById('btnHomeCsvBrowse');
    if (btnHomeCsvBrowse && homeCsvInput) {
      btnHomeCsvBrowse.addEventListener('click', (e) => {
        e.stopPropagation();
        homeCsvInput.click();
      });
    }
    if (homeCsvDropZone && homeCsvInput) {
      homeCsvDropZone.addEventListener('click', () => homeCsvInput.click());
      homeCsvDropZone.addEventListener('dragenter', (e) => {
        e.preventDefault();
        e.stopPropagation();
        homeCsvDropZone.classList.add('is-dragover');
      });
      homeCsvDropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        homeCsvDropZone.classList.add('is-dragover');
      });
      homeCsvDropZone.addEventListener('dragleave', (e) => {
        e.stopPropagation();
        homeCsvDropZone.classList.remove('is-dragover');
      });
      homeCsvDropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        homeCsvDropZone.classList.remove('is-dragover');
        if (typeof dropOverlay !== 'undefined' && dropOverlay) dropOverlay.classList.remove('active');
        const files = Array.from(e.dataTransfer?.files || []);
        files.forEach(f => {
          if (f.name.toLowerCase().endsWith('.csv') || f.name.toLowerCase().endsWith('.txt')) handleFile(f);
        });
      });
      homeCsvInput.addEventListener('change', (e) => {
        Array.from(e.target.files || []).forEach(handleFile);
        e.target.value = '';
      });
    }

    const sideToolsBtn = document.getElementById('sideItemTools');
    if (sideToolsBtn) sideToolsBtn.addEventListener('click', selectToolsSection);
    const sideCsvBtn = document.getElementById('sideItemCsv');
    if (sideCsvBtn) sideCsvBtn.addEventListener('click', selectCsvSection);

    const btnToolCalc = document.getElementById('btnToolLaunchCalc');
    if (btnToolCalc) btnToolCalc.addEventListener('click', () => {
      if (typeof syncCalculatorFromChart === 'function') syncCalculatorFromChart();
      document.getElementById('posCalcModal')?.classList.add('open');
    });
    const btnToolJournal = document.getElementById('btnToolLaunchJournal');
    if (btnToolJournal) btnToolJournal.addEventListener('click', () => {
      if (typeof renderJournalModal === 'function') renderJournalModal();
      document.getElementById('journalModal')?.classList.add('open');
    });
    const btnToolSent = document.getElementById('btnToolLaunchSentiment');
    if (btnToolSent) btnToolSent.addEventListener('click', () => {
      if (typeof updateFearGreedSentiment === 'function') updateFearGreedSentiment();
      document.getElementById('sentimentModal')?.classList.add('open');
    });
    const btnToolCmp = document.getElementById('btnToolLaunchCompare');
    if (btnToolCmp) btnToolCmp.addEventListener('click', () => {
      if (typeof launchHomeAsset === 'function') {
        const cur = (app.charts[0] && app.charts[0].symbol) || 'BTCUSDT';
        launchHomeAsset(cur);
        setTimeout(() => {
          if (typeof openCompareModal === 'function') openCompareModal();
        }, 350);
      }
    });
    const btnToolAuth = document.getElementById('btnToolLaunchAuth');
    if (btnToolAuth) btnToolAuth.addEventListener('click', () => openAuthModal());
