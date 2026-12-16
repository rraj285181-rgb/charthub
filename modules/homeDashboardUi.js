// Extracted from index.html: Pro Footer, Context Menu & Home Dashboard Controller
    // --- Pro Footer Controls (Sessions, Scale Mode, Timezone) ---
    function initProFooterController() {
      const btnSess = document.getElementById('btnSessionToggle');
      const btnScale = document.getElementById('btnScaleMode');
      const tzDrop = document.getElementById('timezoneDropdown');
      const tzBtn = document.getElementById('btnTimezoneSwitch');
      const tzMenu = document.getElementById('timezoneMenu');
      const tzLabel = document.getElementById('activeTimezoneLabel');

      if (btnSess) {
        btnSess.classList.toggle('active', !!app.showSessions);
        btnSess.addEventListener('click', () => {
          app.showSessions = !app.showSessions;
          btnSess.classList.toggle('active', app.showSessions);
          const chkSess = document.getElementById('chkSessions');
          if (chkSess) chkSess.checked = app.showSessions;
          app.charts.forEach(ch => ch.render());
          saveUserProfile();
        });
      }

      if (btnScale) {
        btnScale.addEventListener('click', () => {
          const chart = app.charts[app.activeChartIndex];
          if (!chart) return;
          const order = ['linear', 'log', 'percent'];
          const next = order[(order.indexOf(chart.scaleMode || 'linear') + 1) % order.length];
          chart.scaleMode = next;
          chart.autoPriceScale = true;
          chart.manualMinT = null;
          chart.manualMaxT = null;
          chart.render();
          updateTopToolbarActiveChart();
          saveUserProfile();
        });
      }

      if (tzBtn && tzDrop && tzMenu) {
        tzBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          tzDrop.classList.toggle('open');
        });

        tzMenu.addEventListener('click', (e) => {
          const opt = e.target.closest('.tz-option');
          if (!opt) return;
          const zone = opt.dataset.tz || 'UTC';
          app.timezone = zone;
          tzMenu.querySelectorAll('.tz-option').forEach(o => o.classList.toggle('active', o === opt));
          if (tzLabel) tzLabel.textContent = getTimezoneShortLabel(zone);
          tzDrop.classList.remove('open');
          if (typeof updateReplayUI === 'function') updateReplayUI();
          app.charts.forEach(ch => ch.render());
          saveUserProfile();
        });

        window.addEventListener('click', (e) => {
          if (!e.target.closest('#timezoneDropdown')) tzDrop.classList.remove('open');
        });
      }
    }

    // --- Context Menu & Text Note Modal Controllers ---
    let ctxMenuState = null;
    let pendingTextNote = null;

    function closeChartContextMenu() {
      const menu = document.getElementById('chartContextMenu');
      if (menu) menu.classList.remove('open');
    }

    function openChartContextMenu(e, chart) {
      e.preventDefault();
      if (!chart || !chart.canvas) return;
      setActiveChart(chart.index);

      const rect = chart.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = Math.max(0, Math.min(chart.chartH || chart.height, e.clientY - rect.top));
      const candles = (app.replay && app.replay.isSelectingCut) ? chart.candles : chart.getActiveCandles();
      const pt = (candles && candles.length > 0)
        ? chart.getSnapPoint(mx, my, candles)
        : { ts: 0, price: 0, ci: 0, mouseX: mx, mouseY: my };

      const sym = chart.symbol || app.binanceCrypto || 'BTCUSDT';
      const hitPosBox = Array.isArray(chart._posBodyBoxes)
        ? [...chart._posBodyBoxes].reverse().find(b => mx >= b.x1 && mx <= b.x2 && my >= b.y1 && my <= b.y2)
        : null;
      const targetPosDrawing = (hitPosBox && hitPosBox.drawing) || (chart.selectedDrawing && (chart.selectedDrawing.type === 'long' || chart.selectedDrawing.type === 'short') ? chart.selectedDrawing : null);
      if (targetPosDrawing && typeof chart.normalizePositionDrawing === 'function') {
        chart.selectedDrawing = targetPosDrawing;
        chart.render();
      }
      const hitDrawAny = (targetPosDrawing && targetPosDrawing) || (typeof chart.findDrawingAtPoint === 'function' ? chart.findDrawingAtPoint(mx, my) : null);
      if (hitDrawAny && !targetPosDrawing) {
        chart.selectedDrawing = hitDrawAny;
        chart.render();
      }
      ctxMenuState = { chart, pt, price: pt.price, sym, posDrawing: targetPosDrawing, hitDrawing: hitDrawAny };

      const ctxEditBtn = document.getElementById('ctxEditDrawing');
      if (ctxEditBtn) {
        ctxEditBtn.style.display = hitDrawAny ? 'flex' : 'none';
      }
      const ctxExecBtn = document.getElementById('ctxExecutePosOrder');
      if (ctxExecBtn) {
        if (targetPosDrawing) {
          const isBuyPos = targetPosDrawing.type === 'long';
          ctxExecBtn.style.display = 'flex';
          ctxExecBtn.style.color = isBuyPos ? '#34d399' : '#f87171';
          ctxExecBtn.innerHTML = `<span>⚡ Place ${isBuyPos ? 'BUY (Long)' : 'SELL (Short)'} Order + SL/TP</span>`;
        } else {
          ctxExecBtn.style.display = 'none';
        }
      }

      const symEl = document.getElementById('ctxMenuSym');
      const priceEl = document.getElementById('ctxMenuPrice');
      if (symEl) symEl.textContent = formatDisplaySymbol(sym) || '--';
      if (priceEl) priceEl.textContent = (candles && candles.length > 0) ? chart.formatScaleValue(pt.price) : '--';

      const menu = document.getElementById('chartContextMenu');
      if (menu) {
        const left = Math.min(e.clientX, Math.max(8, window.innerWidth - 224));
        const top = Math.min(e.clientY, Math.max(8, window.innerHeight - 290));
        menu.style.left = left + 'px';
        menu.style.top = top + 'px';
        menu.classList.add('open');
      }
    }

    function closeTextNoteModal() {
      const m = document.getElementById('textNoteModal');
      if (m) m.classList.remove('open');
      pendingTextNote = null;
    }

    function openTextNoteModal(chart, pt, noteType = 'text') {
      pendingTextNote = { chart, pt, type: noteType || 'text' };
      const m = document.getElementById('textNoteModal');
      const input = document.getElementById('textNoteInput');
      if (input) input.value = '';
      if (m) m.classList.add('open');
      if (input) setTimeout(() => input.focus(), 40);
    }

    let editingDrawingState = null;

    function closeDrawingEditModal() {
      const m = document.getElementById('drawingEditModal');
      if (m) m.classList.remove('open');
      editingDrawingState = null;
    }

    function openDrawingEditModal(chart, drawing) {
      if (!chart || !drawing) return;
      const m = document.getElementById('drawingEditModal');
      if (!m) return;
      editingDrawingState = { chart, drawing };
      const toolMeta = (typeof window.TV_TOOL_MAP !== 'undefined' && window.TV_TOOL_MAP[drawing.type]) || null;
      const typeName = toolMeta ? toolMeta.name : (drawing.type ? drawing.type.toUpperCase() : 'Drawing');
      const dec = (p) => Math.abs(p || 0) >= 100 ? 2 : (Math.abs(p || 0) >= 1 ? 2 : 4);
      const rnd = (p) => Number((p || 0).toFixed(dec(p)));

      const titleEl = document.getElementById('deModalTitle');
      const typeLblEl = document.getElementById('deTypeLabel');
      const extraEl = document.getElementById('deExtraInfo');
      if (titleEl) titleEl.textContent = `Edit ${typeName}`;
      if (typeLblEl) typeLblEl.textContent = typeName;
      if (extraEl) extraEl.textContent = formatDisplaySymbol(chart.symbol || '');

      const textGrp = document.getElementById('deTextGroup');
      const textLbl = document.getElementById('deTextLabel');
      const textInp = document.getElementById('deTextInput');
      const singleGrp = document.getElementById('deSinglePriceGroup');
      const singleInp = document.getElementById('dePointPrice');
      const twoGrp = document.getElementById('deTwoPointGroup');
      const startInp = document.getElementById('deStartPrice');
      const endInp = document.getElementById('deEndPrice');
      const posGrp = document.getElementById('dePosGroup');
      const styleGrp = document.getElementById('deStyleGroup');

      textGrp.style.display = 'none';
      singleGrp.style.display = 'none';
      twoGrp.style.display = 'none';
      posGrp.style.display = 'none';
      styleGrp.style.display = 'grid';

      const textCapable = ['text', 'anchoredtext', 'note', 'pricenote', 'callout', 'comment', 'signpost', 'pricelabel', 'sticker'];
      if (textCapable.includes(drawing.type)) {
        textGrp.style.display = 'flex';
        textLbl.textContent = drawing.type === 'sticker' ? 'Sticker Emoji' : 'Text / Label';
        textInp.value = drawing.type === 'sticker' ? (drawing.emoji || '🎯') : (drawing.text || '');
      }

      if (drawing.type === 'long' || drawing.type === 'short') {
        posGrp.style.display = 'flex';
        styleGrp.style.display = 'none';
        const norm = chart.normalizePositionDrawing(drawing);
        document.getElementById('deEntryInput').value = rnd(norm.entry);
        document.getElementById('deTpInput').value = rnd(norm.tpPrice);
        document.getElementById('deSlInput').value = rnd(norm.slPrice);
        document.getElementById('deRiskInput').value = norm.riskAmt;
        if (extraEl) extraEl.textContent = `R:R 1 : ${norm.rr.toFixed(2)}`;
      } else if (drawing.type === 'hline') {
        singleGrp.style.display = 'flex';
        singleInp.value = rnd(drawing.price);
      } else if (drawing.point) {
        singleGrp.style.display = 'flex';
        singleInp.value = rnd(drawing.point.price);
      } else if (drawing.start && drawing.end) {
        twoGrp.style.display = 'grid';
        startInp.value = rnd(drawing.start.price);
        endInp.value = rnd(drawing.end.price);
      }

      document.getElementById('deColorInput').value = /^#[0-9a-f]{6}$/i.test(drawing.color || '') ? drawing.color : '#38bdf8';
      document.getElementById('deWidthInput').value = String(drawing.lineWidth || 2);
      document.getElementById('deLineStyleInput').value = drawing.lineStyle || 'solid';
      const visEl = document.getElementById('deVisTfInput');
      if (visEl) {
        const vt = drawing.visibleTfs;
        if (!vt || vt === 'all') visEl.value = 'all';
        else if (vt === 'intraday' || vt === 'swing' || vt === 'daily') visEl.value = vt;
        else visEl.value = 'current';
      }
      const lockEl = document.getElementById('deLockedChk');
      if (lockEl) lockEl.checked = Boolean(drawing.locked);

      const updateAutoQtyReadout = () => {
        const rEl = document.getElementById('deAutoQtyReadout');
        if (!rEl || (drawing.type !== 'long' && drawing.type !== 'short')) return;
        const eVal = parseFloat(document.getElementById('deEntryInput')?.value) || 0;
        const sVal = parseFloat(document.getElementById('deSlInput')?.value) || 0;
        const bal = parseFloat(document.getElementById('deAccountBalInput')?.value) || 10000;
        const rPct = parseFloat(document.getElementById('deRiskPctInput')?.value) || 1;
        const calcRiskAmt = Number(((bal * rPct) / 100).toFixed(2));
        const rInp = document.getElementById('deRiskInput');
        if (rInp && document.activeElement !== rInp) rInp.value = calcRiskAmt;
        const usedRisk = parseFloat(rInp?.value) || calcRiskAmt;
        const dist = Math.abs(eVal - sVal);
        const qty = dist > 0 ? usedRisk / dist : 0;
        rEl.textContent = `Suggested Qty: ${qty > 0 ? qty.toFixed(qty >= 10 ? 2 : 4) : '--'} units (Risk $${usedRisk.toFixed(2)} = ${rPct}% of $${bal})`;
      };
      if (drawing.type === 'long' || drawing.type === 'short') {
        ['deAccountBalInput', 'deRiskPctInput', 'deEntryInput', 'deSlInput', 'deRiskInput'].forEach(id => {
          const inp = document.getElementById(id);
          if (inp) inp.oninput = updateAutoQtyReadout;
        });
        updateAutoQtyReadout();
      }

      m._openedAt = Date.now();
      m.classList.add('open');
      if (textGrp.style.display === 'flex' && textInp) setTimeout(() => textInp.focus(), 40);
    }

    function initContextMenuAndTextNote() {
      const deModal = document.getElementById('drawingEditModal');
      const deForm = document.getElementById('drawingEditForm');
      document.getElementById('btnCloseDrawingEdit')?.addEventListener('click', closeDrawingEditModal);
      document.getElementById('btnCancelDrawingEdit')?.addEventListener('click', closeDrawingEditModal);
      if (deModal) {
        deModal.addEventListener('click', (e) => {
          if (e.target === deModal && (Date.now() - (deModal._openedAt || 0)) > 450) closeDrawingEditModal();
        });
      }
      document.getElementById('btnDeDeleteDrawing')?.addEventListener('click', () => {
        if (!editingDrawingState) return;
        const { chart, drawing } = editingDrawingState;
        const idx = chart.drawings.indexOf(drawing);
        if (idx >= 0) chart.drawings.splice(idx, 1);
        if (chart.selectedDrawing === drawing) chart.selectedDrawing = null;
        if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(chart);
        chart.render();
        closeDrawingEditModal();
      });
      document.getElementById('btnDeExecutePosOrder')?.addEventListener('click', () => {
        if (!editingDrawingState) return;
        const { chart, drawing } = editingDrawingState;
        if (drawing.type !== 'long' && drawing.type !== 'short') return;
        const entry = parseFloat(document.getElementById('deEntryInput')?.value);
        const tp = parseFloat(document.getElementById('deTpInput')?.value);
        const sl = parseFloat(document.getElementById('deSlInput')?.value);
        const risk = parseFloat(document.getElementById('deRiskInput')?.value);
        if (Number.isFinite(entry) && entry > 0) drawing.start.price = entry;
        if (Number.isFinite(tp) && tp > 0) { drawing.tpPrice = tp; drawing.end.price = tp; }
        if (Number.isFinite(sl) && sl > 0) drawing.slPrice = sl;
        if (Number.isFinite(risk) && risk > 0) drawing.riskAmt = risk;
        const norm = chart.normalizePositionDrawing(drawing);
        if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(chart);
        chart.render();
        closeDrawingEditModal();
        if (typeof window.__executePositionDrawingOrder === 'function') {
          window.__executePositionDrawingOrder(chart, norm.isLong ? 'LONG' : 'SHORT', norm.entry, norm.slPrice, norm.tpPrice, norm.qty);
        }
      });
      if (deForm) {
        deForm.addEventListener('submit', (e) => {
          e.preventDefault();
          if (!editingDrawingState) return;
          const { chart, drawing } = editingDrawingState;
          if (drawing.type === 'sticker') {
            const em = (document.getElementById('deTextInput')?.value || '').trim();
            if (em) drawing.emoji = em;
          } else if (document.getElementById('deTextGroup')?.style.display !== 'none') {
            const txt = (document.getElementById('deTextInput')?.value || '').trim();
            if (txt) drawing.text = txt;
          }
          if (drawing.type === 'long' || drawing.type === 'short') {
            const entry = parseFloat(document.getElementById('deEntryInput')?.value);
            const tp = parseFloat(document.getElementById('deTpInput')?.value);
            const sl = parseFloat(document.getElementById('deSlInput')?.value);
            const risk = parseFloat(document.getElementById('deRiskInput')?.value);
            if (Number.isFinite(entry) && entry > 0) drawing.start.price = entry;
            if (Number.isFinite(tp) && tp > 0) { drawing.tpPrice = tp; drawing.end.price = tp; }
            if (Number.isFinite(sl) && sl > 0) drawing.slPrice = sl;
            if (Number.isFinite(risk) && risk > 0) drawing.riskAmt = risk;
            chart.normalizePositionDrawing(drawing);
          } else if (drawing.type === 'hline') {
            const p = parseFloat(document.getElementById('dePointPrice')?.value);
            if (Number.isFinite(p) && p > 0) drawing.price = p;
          } else if (drawing.point) {
            const p = parseFloat(document.getElementById('dePointPrice')?.value);
            if (Number.isFinite(p) && p > 0) drawing.point.price = p;
          } else if (drawing.start && drawing.end) {
            const sp = parseFloat(document.getElementById('deStartPrice')?.value);
            const ep = parseFloat(document.getElementById('deEndPrice')?.value);
            if (Number.isFinite(sp) && sp > 0) drawing.start.price = sp;
            if (Number.isFinite(ep) && ep > 0) drawing.end.price = ep;
          }
          if (document.getElementById('deStyleGroup')?.style.display !== 'none') {
            drawing.color = document.getElementById('deColorInput')?.value || drawing.color;
            drawing.lineWidth = parseInt(document.getElementById('deWidthInput')?.value || '2', 10) || 2;
            drawing.lineStyle = document.getElementById('deLineStyleInput')?.value || 'solid';
          }
          const visChoice = document.getElementById('deVisTfInput')?.value || 'all';
          drawing.visibleTfs = visChoice === 'current' ? [String(chart.timeframe)] : visChoice;
          drawing.locked = Boolean(document.getElementById('deLockedChk')?.checked);
          if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(chart);
          chart.render();
          closeDrawingEditModal();
        });
      }

      window.addEventListener('click', (e) => {
        if (!e.target.closest('#chartContextMenu')) closeChartContextMenu();
      });

      const bindCtx = (id, fn) => {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            const st = ctxMenuState;
            closeChartContextMenu();
            if (st) fn(st);
          });
        }
      };

      bindCtx('ctxEditDrawing', (st) => {
        if (st && st.chart && st.hitDrawing) openDrawingEditModal(st.chart, st.hitDrawing);
      });

      bindCtx('ctxExecutePosOrder', (st) => {
        if (!st || !st.chart || !st.posDrawing || typeof st.chart.normalizePositionDrawing !== 'function') return;
        const norm = st.chart.normalizePositionDrawing(st.posDrawing);
        const side = norm.isLong ? 'LONG' : 'SHORT';
        if (typeof window.__executePositionDrawingOrder === 'function') {
          window.__executePositionDrawingOrder(st.chart, side, norm.entry, norm.slPrice, norm.tpPrice, norm.qty);
        }
      });

      bindCtx('ctxAddAlert', (st) => {
        if (st && st.chart && st.hitDrawing && ['hline', 'hray', 'trendline', 'ray', 'extline'].includes(st.hitDrawing.type)) {
          st.hitDrawing.alertEnabled = !st.hitDrawing.alertEnabled;
          st.hitDrawing.alertLastTriggeredTs = null;
          if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(st.chart);
          st.chart.render();
          if (typeof showBrokerToast === 'function') {
            showBrokerToast(st.hitDrawing.alertEnabled ? `Drawing Alert armed on ${st.hitDrawing.type.toUpperCase()}` : 'Drawing Alert removed');
          }
          return;
        }
        openAlertsModal();
        const priceInput = document.getElementById('alertPriceInput');
        if (priceInput && st.price && !isNaN(st.price)) {
          const dec = Math.abs(st.price) < 10 ? 5 : 2;
          priceInput.value = Number(st.price.toFixed(dec));
        }
      });

      bindCtx('ctxAddHLine', (st) => {
        if (!st.chart || !st.price) return;
        st.chart.drawings.push({ type: 'hline', price: st.price });
        saveDrawingsForChart(st.chart);
        st.chart.render();
      });

      bindCtx('ctxAddTextNote', (st) => {
        if (st.chart && st.pt) openTextNoteModal(st.chart, st.pt);
      });

      bindCtx('ctxCopyPrice', (st) => {
        const txt = formatPrice(st.price, st.sym);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).catch(() => { });
        }
        showBrokerToast(`Copied price: ${txt}`);
      });

      bindCtx('ctxToggleScale', (st) => {
        const btnScale = document.getElementById('btnScaleMode');
        if (btnScale) btnScale.click();
      });

      bindCtx('ctxToggleSessions', () => {
        const btnSess = document.getElementById('btnSessionToggle');
        if (btnSess) btnSess.click();
      });

      bindCtx('ctxToggleGrid', (st) => {
        const cur = st.chart.indicators.hGrid === true;
        const next = !cur;
        app.charts.forEach(ch => {
          ch.indicators.hGrid = next;
          ch.indicators.vGrid = next;
          ch.render();
        });
        saveUserProfile();
      });

      bindCtx('ctxResetView', (st) => {
        if (st.chart) st.chart.resetView();
      });

      bindCtx('ctxClearDrawings', (st) => {
        if (app.lockDrawings) {
          showBrokerToast('Drawings are locked — unlock first');
          return;
        }
        if (!st.chart) return;
        st.chart.drawings = [];
        st.chart.tempDrawing = null;
        saveDrawingsForChart(st.chart);
        st.chart.render();
      });

      const noteModal = document.getElementById('textNoteModal');
      const noteForm = document.getElementById('textNoteForm');
      const btnCloseNote = document.getElementById('btnCloseTextNote');
      const btnCancelNote = document.getElementById('btnCancelTextNote');

      if (btnCloseNote) btnCloseNote.addEventListener('click', closeTextNoteModal);
      if (btnCancelNote) btnCancelNote.addEventListener('click', closeTextNoteModal);
      if (noteModal) {
        noteModal.addEventListener('click', (e) => {
          if (e.target === noteModal) closeTextNoteModal();
        });
      }
      if (noteForm) {
        noteForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const txt = (document.getElementById('textNoteInput')?.value || '').trim();
          if (!txt || !pendingTextNote || !pendingTextNote.chart) return;
          pendingTextNote.chart.drawings.push({
            type: pendingTextNote.type || 'text',
            point: pendingTextNote.pt,
            text: txt
          });
          saveDrawingsForChart(pendingTextNote.chart);
          pendingTextNote.chart.render();
          closeTextNoteModal();
        });
      }
    }

    // --- User Profile Persistence (Layout, Indicators, Timezone, Watchlist, Scale) ---
    const PROFILE_STORAGE_KEY = 'chartview_profile_v1';

    function saveUserProfile() {
      try {
        const active = app.charts[app.activeChartIndex] || app.charts[0];
        const profile = {
          timezone: app.timezone || 'UTC',
          showSessions: !!app.showSessions,
          magnetMode: !!app.magnetMode,
          stayInDrawingMode: !!app.stayInDrawingMode,
          lockDrawings: !!app.lockDrawings,
          hideDrawings: !!app.hideDrawings,
          activeSticker: app.activeSticker || '🎯',
          syncCrosshair: app.syncCrosshair !== false,
          watchlist: Array.isArray(app.watchlist) ? app.watchlist : [],
          watchlistOpen: !!app.watchlistOpen,
          layout: app.layout || '1',
          scaleMode: active ? active.scaleMode : 'linear',
          chartType: active ? active.chartType : 'candles',
          timeframe: active && active.timeframe ? active.timeframe : 15,
          indicators: active ? { ...active.indicators } : null,
          indConfig: active ? { ...active.indConfig } : null,
          selectedBroker: app.selectedBroker || null,
          binanceCrypto: app.binanceCrypto || 'BTCUSDT',
          lastMode: app.lastMode || 'market',
          gridDefaultOffV2: true
        };
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
      } catch (e) { }
    }

    function loadUserProfile() {
      try {
        const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
        if (!raw) return;
        const p = JSON.parse(raw);
        if (!p || typeof p !== 'object') return;

        if (typeof p.timezone === 'string') app.timezone = p.timezone;
        if (typeof p.showSessions === 'boolean') app.showSessions = p.showSessions;
        if (typeof p.magnetMode === 'boolean') app.magnetMode = p.magnetMode;
        if (typeof p.stayInDrawingMode === 'boolean') app.stayInDrawingMode = p.stayInDrawingMode;
        if (typeof p.lockDrawings === 'boolean') app.lockDrawings = p.lockDrawings;
        if (typeof p.hideDrawings === 'boolean') app.hideDrawings = p.hideDrawings;
        if (typeof p.activeSticker === 'string' && p.activeSticker) app.activeSticker = p.activeSticker;
        if (typeof p.syncCrosshair === 'boolean') app.syncCrosshair = p.syncCrosshair;
        if (Array.isArray(p.watchlist) && p.watchlist.length > 0) app.watchlist = p.watchlist;
        if (typeof p.watchlistOpen === 'boolean') app.watchlistOpen = p.watchlistOpen;
        if (typeof p.layout === 'string') app.layout = p.layout;
        if (p.selectedBroker && typeof p.selectedBroker === 'object') app.selectedBroker = p.selectedBroker;
        if (typeof p.binanceCrypto === 'string' && p.binanceCrypto) app.binanceCrypto = p.binanceCrypto;
        if (typeof p.lastMode === 'string') app.lastMode = p.lastMode;

        app.charts.forEach(ch => {
          if (p.scaleMode) ch.scaleMode = p.scaleMode;
          if (p.chartType) ch.chartType = p.chartType;
          if (typeof p.timeframe === 'number' && p.timeframe > 0) ch.timeframe = p.timeframe;
          if (p.indicators && typeof p.indicators === 'object') {
            ch.indicators = { ...ch.indicators, ...p.indicators };
            if (!p.gridDefaultOffV2) {
              ch.indicators.hGrid = false;
              ch.indicators.vGrid = false;
            }
          }
          if (p.indConfig && typeof p.indConfig === 'object') {
            ch.indConfig = { ...ch.indConfig, ...p.indConfig };
          }
        });

        const btnMag = document.getElementById('btnMagnetMode');
        if (btnMag) btnMag.classList.toggle('magnet-on', !!app.magnetMode);

        if (typeof setStayInDrawingMode === 'function') {
          const btnStay = document.getElementById('btnStayInDrawMode');
          if (btnStay) btnStay.classList.toggle('mode-on', !!app.stayInDrawingMode);
        }
        const btnLock = document.getElementById('btnLockDrawings');
        const shackle = document.getElementById('lockShacklePath');
        if (btnLock) btnLock.classList.toggle('mode-on', !!app.lockDrawings);
        if (shackle) {
          shackle.setAttribute('d', app.lockDrawings
            ? 'M10.5 13 V9.5 A3.5 3.5 0 0 1 17.5 9.5 V13'
            : 'M10.5 13 V9.5 A3.5 3.5 0 0 1 17.5 9.5');
        }
        const btnHide = document.getElementById('btnHideDrawings');
        const slash = document.getElementById('hideDrawingsSlash');
        if (btnHide) btnHide.classList.toggle('mode-on', !!app.hideDrawings);
        if (slash) slash.style.display = app.hideDrawings ? '' : 'none';
        document.querySelectorAll('.sticker-pick-btn').forEach(b => {
          b.classList.toggle('active', b.dataset.sticker === (app.activeSticker || '🎯'));
        });

        const btnSess = document.getElementById('btnSessionToggle');
        if (btnSess) btnSess.classList.toggle('active', !!app.showSessions);

        const chkSess = document.getElementById('chkSessions');
        if (chkSess) chkSess.checked = !!app.showSessions;

        const chkSync = document.getElementById('chkSyncCrosshair');
        if (chkSync) chkSync.checked = app.syncCrosshair !== false;

        const tzLabel = document.getElementById('activeTimezoneLabel');
        if (tzLabel) tzLabel.textContent = getTimezoneShortLabel(app.timezone || 'UTC');
        document.querySelectorAll('#timezoneMenu .tz-option').forEach(opt => {
          opt.classList.toggle('active', opt.dataset.tz === (app.timezone || 'UTC'));
        });

        const wlPanel = document.getElementById('watchlistPanel');
        const wlBtn = document.getElementById('btnToggleWatchlist');
        if (wlPanel) wlPanel.classList.toggle('open', !!app.watchlistOpen);
        if (wlBtn) wlBtn.classList.toggle('active', !!app.watchlistOpen);

        const chart0 = app.charts[0];
        if (chart0) {
          document.querySelectorAll('#chartTypeMenu .dropdown-item').forEach(it => {
            it.classList.toggle('active', it.dataset.type === chart0.chartType);
          });
        }
      } catch (e) { }
    }

    // --- Home Dashboard (#1-#6) Controller ---
    let homeActiveCategory = 'all';
    let homeSearchFocusIdx = -1;

    function formatMinutesShort(tf) {
      const m = Number(tf) || 15;
      if (m >= 10080) return Math.round(m / 10080) + 'W';
      if (m >= 1440) return Math.round(m / 1440) + 'D';
      if (m >= 60) return Math.round(m / 60) + 'h';
      return m + 'm';
    }

    function computeMarketSessionsStatus(now = new Date()) {
      const utcDay = now.getUTCDay();
      const utcMins = now.getUTCHours() * 60 + now.getUTCMinutes();
      const isUtcWeekday = utcDay >= 1 && utcDay <= 5;

      const pad2 = n => String(n).padStart(2, '0');
      const utcClock = `${pad2(now.getUTCHours())}:${pad2(now.getUTCMinutes())} UTC`;

      const getZoneClock = (tz, fallbackMins) => {
        let isWeekday = isUtcWeekday;
        let mins = fallbackMins;
        let clockStr = '';
        try {
          const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: tz,
            weekday: 'short',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23'
          }).formatToParts(now);
          const map = {};
          parts.forEach(p => { map[p.type] = p.value; });
          const wd = (map.weekday || '').toLowerCase();
          isWeekday = !(wd.startsWith('sat') || wd.startsWith('sun'));
          const h = parseInt(map.hour, 10);
          const m = parseInt(map.minute, 10);
          if (!isNaN(h) && !isNaN(m)) {
            mins = (h % 24) * 60 + m;
            clockStr = `${pad2(h % 24)}:${pad2(m)}`;
          }
        } catch (e) { }
        return { isWeekday, mins, clockStr };
      };

      const istZ = getZoneClock('Asia/Kolkata', (utcMins + 330) % 1440);
      const tokyoZ = getZoneClock('Asia/Tokyo', (utcMins + 540) % 1440);
      const londonZ = getZoneClock('Europe/London', utcMins);
      const nyZ = getZoneClock('America/New_York', (utcMins - 300 + 1440) % 1440);
      const istClock = `${istZ.clockStr || (pad2(Math.floor(istZ.mins / 60)) + ':' + pad2(istZ.mins % 60))} IST`;

      const indiaOpen = istZ.isWeekday && istZ.mins >= (9 * 60 + 15) && istZ.mins < (15 * 60 + 30);
      const asiaOpen = tokyoZ.isWeekday && tokyoZ.mins >= (8 * 60) && tokyoZ.mins < (18 * 60);
      const londonOpen = londonZ.isWeekday && londonZ.mins >= (8 * 60) && londonZ.mins < (16 * 60 + 30);
      const nyOpen = nyZ.isWeekday && nyZ.mins >= (9 * 60 + 30) && nyZ.mins < (16 * 60);

      return {
        utcClock,
        istClock,
        crypto: { open: true, label: '24/7' },
        india: { open: indiaOpen, label: indiaOpen ? 'Open' : 'Closed' },
        asia: { open: asiaOpen, label: asiaOpen ? 'Open' : 'Closed' },
        london: { open: londonOpen, label: londonOpen ? 'Open' : 'Closed' },
        ny: { open: nyOpen, label: nyOpen ? 'Open' : 'Closed' }
      };
    }

    function filterHomeSearchPool(pool, query = '', cat = 'all') {
      const q = String(query || '').trim().toUpperCase();
      return (pool || []).filter(item => {
        if (cat && cat !== 'all') {
          if (cat === 'stocks') {
            if (item.group !== 'stocks' && item.group !== 'india' && item.group !== 'us' && item.group !== 'world') return false;
          } else if (cat === 'futures') {
            if (item.group !== 'futures' && !(item.group === 'forex' && String(item.symbol || '').toUpperCase().endsWith('=F'))) return false;
          } else if (cat === 'indices') {
            if (item.group !== 'indices') {
              const catUp = String(item.category || '').toUpperCase();
              if (item.group === 'bonds' || item.group === 'world' || (!catUp.includes('INDEX') && !String(item.symbol || '').startsWith('^'))) return false;
            }
          } else if (item.group !== cat) {
            return false;
          }
        }
        if (!q) return true;
        return (
          String(item.symbol || '').toUpperCase().includes(q) ||
          String(item.display || '').toUpperCase().includes(q) ||
          String(item.name || '').toUpperCase().includes(q) ||
          String(item.category || '').toUpperCase().includes(q) ||
          String(item.sector || '').toUpperCase().includes(q)
        );
      });
    }

    function getHomeSearchPool() {
      const pool = [];
      const seen = new Set();
      const addItem = (item) => {
        const key = String(item.symbol || '').toUpperCase();
        if (!key || seen.has(key)) return;
        seen.add(key);
        pool.push(item);
      };

      if (app.uploadedCsvSymbols) {
        Array.from(app.uploadedCsvSymbols).forEach(sym => {
          addItem({
            symbol: sym,
            display: formatSymbol(sym),
            name: 'Uploaded CSV Dataset',
            category: 'CSV',
            icon: 'CSV',
            color: '#2962ff',
            group: 'csv'
          });
        });
      }
      if (typeof GLOBAL_INDICES_LIST !== 'undefined') {
        GLOBAL_INDICES_LIST.forEach(s => {
          const isIndia = String(s.symbol || '').endsWith('.NS') || String(s.symbol || '').endsWith('.BO') || String(s.symbol || '').startsWith('^NSE') || String(s.symbol || '').startsWith('^BS') || s.symbol === '^CNXIT';
          addItem({
            symbol: s.symbol,
            display: s.display || s.symbol,
            name: s.name,
            category: s.category || 'Index',
            sector: s.sector || '',
            icon: s.icon,
            color: s.color,
            group: 'indices',
            subGroup: isIndia ? 'india_idx' : 'world_idx'
          });
        });
      }
      INDIA_STOCKS_LIST.forEach(s => {
        if ((s.category === 'Index' || s.category === 'Global Index') && typeof GLOBAL_INDICES_LIST !== 'undefined') return;
        addItem({
          symbol: s.symbol,
          display: s.display || s.symbol,
          name: s.name,
          category: s.category || 'NSE',
          sector: s.sector || '',
          icon: s.icon,
          color: s.color,
          group: 'stocks',
          subGroup: 'india'
        });
      });
      if (typeof US_STOCKS_LIST !== 'undefined') {
        US_STOCKS_LIST.forEach(s => {
          addItem({
            symbol: s.symbol,
            display: s.display || s.symbol,
            name: s.name,
            category: s.category || 'US',
            sector: s.sector || '',
            icon: s.icon,
            color: s.color,
            group: 'stocks',
            subGroup: 'us'
          });
        });
      }
      if (typeof WORLD_STOCKS_LIST !== 'undefined') {
        WORLD_STOCKS_LIST.forEach(w => {
          addItem({
            symbol: w.symbol,
            display: w.display || w.symbol,
            name: w.name,
            category: w.category || 'World',
            sector: w.sector || '',
            icon: w.icon,
            color: w.color,
            group: 'stocks',
            subGroup: 'world'
          });
        });
      }
      if (typeof ETFS_LIST !== 'undefined') {
        ETFS_LIST.forEach(e => {
          addItem({
            symbol: e.symbol,
            display: e.display || e.symbol,
            name: e.name,
            category: e.category || 'ETF',
            sector: e.sector || '',
            icon: e.icon,
            color: e.color,
            group: 'etfs'
          });
        });
      }
      BINANCE_CRYPTO_LIST.forEach(c => {
        addItem({
          symbol: c.symbol,
          display: c.display || c.symbol.replace('USDT', '/USDT'),
          name: c.name,
          category: c.category || 'Crypto',
          icon: c.icon,
          color: c.color,
          group: 'crypto'
        });
      });
      if (typeof dynamicBinanceList !== 'undefined' && Array.isArray(dynamicBinanceList)) {
        dynamicBinanceList.forEach(c => {
          addItem({
            symbol: c.symbol,
            display: c.display || c.symbol.replace('USDT', '/USDT'),
            name: c.name,
            category: c.category || 'Spot',
            icon: c.icon,
            color: c.color,
            group: 'crypto'
          });
        });
      }
      FOREX_LIST.forEach(f => {
        if (f.category === 'Commodity' && typeof COMMODITIES_LIST !== 'undefined') return;
        addItem({
          symbol: f.symbol,
          display: f.display || f.symbol,
          name: f.name,
          category: f.category || 'Forex',
          icon: f.icon,
          color: f.color,
          group: 'forex'
        });
      });
      if (typeof COMMODITIES_LIST !== 'undefined') {
        COMMODITIES_LIST.forEach(c => {
          addItem({
            symbol: c.symbol,
            display: c.display || c.symbol,
            name: c.name,
            category: c.category || 'Commodity',
            sector: c.sector || '',
            icon: c.icon,
            color: c.color,
            group: 'commodities'
          });
        });
      }
      if (typeof FUTURES_LIST !== 'undefined') {
        FUTURES_LIST.forEach(f => {
          addItem({
            symbol: f.symbol,
            display: f.display || f.symbol,
            name: f.name,
            category: f.category || 'Futures',
            sector: f.sector || '',
            icon: f.icon,
            color: f.color,
            group: 'futures'
          });
        });
      }
      if (typeof BONDS_LIST !== 'undefined') {
        BONDS_LIST.forEach(b => {
          addItem({
            symbol: b.symbol,
            display: b.display || b.symbol,
            name: b.name,
            category: b.category || 'Bonds',
            sector: b.sector || '',
            icon: b.icon,
            color: b.color,
            group: 'bonds'
          });
        });
      }
      const TOOL_ITEMS = [
        { symbol: 'HEATMAP_CRYPTO', display: 'Crypto Heatmap', name: 'Binance & Altcoin Performance Treemap', category: 'Tool', group: 'heatmap', icon: 'HTM', color: '#f59e0b', action: 'heatmap' },
        { symbol: 'HEATMAP_US', display: 'US Tech Heatmap', name: 'S&P 500 & Nasdaq 100 Treemap', category: 'Tool', group: 'heatmap', icon: 'HTM', color: '#3b82f6', action: 'heatmap' },
        { symbol: 'HEATMAP_NIFTY', display: 'Nifty 50 Heatmap', name: 'NSE Indian Equities Sector Treemap', category: 'Tool', group: 'heatmap', icon: 'HTM', color: '#10b981', action: 'heatmap' },
        { symbol: 'HEATMAP_GLOBAL', display: 'Global Heatmap', name: 'World Equities & Indexes Treemap', category: 'Tool', group: 'heatmap', icon: 'HTM', color: '#06b6d4', action: 'heatmap' },
        { symbol: 'SCREENER_LIVE', display: 'Live Technical Screener', name: 'Multi-Asset Technicals, RSI & Moving Averages', category: 'Tool', group: 'screener', icon: 'SCR', color: '#8b5cf6', action: 'screener' },
        { symbol: 'SCREENER_MOVERS', display: 'Top Gainers & Losers', name: 'Real-time Volume & Price Breakout Screener', category: 'Tool', group: 'screener', icon: 'SCR', color: '#ec4899', action: 'screener' }
      ];
      TOOL_ITEMS.forEach(t => addItem(t));
      return pool;
    }

    let homeSearchRemoteTimer = null;

    function launchHomeAsset(sym, isCsv = false) {
      if (!sym) return;
      const resultsEl = document.getElementById('homeSearchResults');
      const searchInput = document.getElementById('homeSearchInput');
      if (resultsEl) resultsEl.classList.remove('open');
      if (searchInput) searchInput.blur();
      homeActiveCategory = 'all';

      const useCsv = isCsv || (app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(sym));
      if (useCsv) {
        setMode('csv');
        const count = parseInt(app.layout, 10) || 1;
        for (let i = 0; i < count; i++) {
          const chart = app.charts[i];
          if (chart && app.datasets[sym]) {
            const nativeTf = (app.datasetNativeTimeframes && app.datasetNativeTimeframes[sym]) || chart.timeframe || 15;
            chart.setTimeframe(nativeTf);
            chart.setSymbol(sym);
          }
        }
      } else {
        app.binanceCrypto = sym;
        updateMarketTopbar(sym, null);
        const count = parseInt(app.layout, 10) || 1;
        for (let i = 0; i < count; i++) {
          const chart = app.charts[i];
          if (!chart) continue;
          chart.symbol = sym;
          chart.updateHeaderSymbol(sym);
          chart.candles = (app.datasets && app.datasets[sym] && app.datasets[sym].length > 0) ? app.datasets[sym] : [];
          if (!chart.candles.length) chart.cellEl.classList.remove('has-candles');
          const disp = formatDisplaySymbol(sym);
          if (chart.watermark) chart.watermark.innerText = `Loading ${disp} ${chart.formatTFLabel()}...`;
        }
        setMode('market');
      }
      saveUserProfile();
    }

    function renderHomeSearchResults() {
      const resultsEl = document.getElementById('homeSearchResults');
      const inputEl = document.getElementById('homeSearchInput');
      if (!resultsEl || !inputEl) return;

      const q = inputEl.value || '';
      const qTrim = q.trim();
      const filtered = filterHomeSearchPool(getHomeSearchPool(), q, homeActiveCategory);
      resultsEl.innerHTML = '';

      // Inline category filter pills inside #homeSearchResults
      const catsBar = document.createElement('div');
      catsBar.className = 'home-sr-cats';
      [
        ['all', 'All'],
        ['indices', 'Indices'],
        ['stocks', 'Stocks'],
        ['etfs', 'ETFs'],
        ['crypto', 'Crypto'],
        ['forex', 'Forex'],
        ['commodities', 'Commodities'],
        ['futures', 'Futures'],
        ['bonds', 'Bonds & Yields'],
        ['heatmap', 'Heatmap'],
        ['screener', 'Screener'],
        ['csv', 'CSV']
      ].forEach(([key, label]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'home-sr-cat-btn' + (homeActiveCategory === key ? ' active' : '');
        b.textContent = label;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          homeActiveCategory = key;
          homeSearchFocusIdx = 0;
          renderHomeSearchResults();
          inputEl.focus();
        });
        catsBar.appendChild(b);
      });
      resultsEl.appendChild(catsBar);

      const appendHomeSrRow = (item, idx, isRemote = false) => {
        const row = document.createElement('div');
        row.className = 'home-sr-item' + (idx === homeSearchFocusIdx ? ' focused' : '');
        row.dataset.sym = item.symbol;
        row.dataset.csv = item.group === 'csv' ? '1' : '0';

        const qObj = app.watchlistQuotes[item.symbol];
        let priceTxt = '';
        let chgHtml = '';
        if (!isRemote && qObj && qObj.price !== null && qObj.price !== undefined && !isNaN(qObj.price)) {
          const uInfo = (typeof getMarketUnitInfo === 'function')
            ? getMarketUnitInfo(item.symbol)
            : { prefix: (item.group === 'crypto' || item.symbol === 'GC=F') ? '$' : '', unit: '' };
          priceTxt = uInfo.prefix + formatPrice(qObj.price, item.symbol) + (uInfo.unit === '%' ? '%' : '');
          if (typeof qObj.changePct === 'number' && !isNaN(qObj.changePct)) {
            const cls = qObj.changePct >= 0 ? 'up' : 'down';
            chgHtml = `<span class="bm-chg ${cls}">${qObj.changePct >= 0 ? '+' : ''}${qObj.changePct.toFixed(2)}%</span>`;
          }
        }

        const iconTxt = String(item.icon || item.display.slice(0, 2));
        const fs = iconTxt.length > 2 ? '8px' : (iconTxt.length > 1 ? '9px' : '11px');
        row.innerHTML = `
          <div class="home-sr-left">
            ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(item.symbol, 22, iconTxt, item.color || '#2962ff') : `<span class="crypto-icon-badge" style="width:22px;height:22px;background:${item.color || '#2962ff'};font-size:${fs};">${escapeAlertHtml(iconTxt)}</span>`}
            <div style="min-width:0;">
              <div class="home-sr-sym">${escapeAlertHtml(item.display)}</div>
              <div class="home-sr-name">${escapeAlertHtml(item.name)}</div>
            </div>
          </div>
          <div class="home-sr-right">
            ${priceTxt ? `<span class="home-sr-price">${escapeAlertHtml(priceTxt)}</span>` : ''}
            ${chgHtml}
            <span class="bm-tag">${escapeAlertHtml(item.category)}</span>
          </div>
        `;
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          if (item.action === 'heatmap' || item.group === 'heatmap') {
            selectHomeCategory('heatmap');
            resultsEl.classList.remove('open');
            return;
          }
          if (item.action === 'screener' || item.group === 'screener') {
            selectHomeCategory('screener');
            resultsEl.classList.remove('open');
            return;
          }
          if (typeof registerDynamicMarketAsset === 'function') registerDynamicMarketAsset(item);
          launchHomeAsset(item.symbol, item.group === 'csv');
        });
        resultsEl.appendChild(row);
      };

      if (homeActiveCategory === 'all' && !qTrim) {
        const catMeta = [
          ['indices', 'Indices'],
          ['stocks', 'Stocks'],
          ['etfs', 'ETFs'],
          ['crypto', 'Crypto'],
          ['forex', 'Forex'],
          ['commodities', 'Commodities'],
          ['futures', 'Futures'],
          ['bonds', 'Bonds & Yields'],
          ['heatmap', 'Heatmap'],
          ['screener', 'Screener']
        ];
        let runningIdx = 0;
        const allPool = getHomeSearchPool();
        catMeta.forEach(([grpKey, label]) => {
          const slice = getCategoryBalancedSlice(grpKey, allPool);
          if (slice.length > 0) {
            const hdr = document.createElement('div');
            hdr.className = 'search-section-hdr';
            hdr.style.cssText = 'padding:6px 12px 3px;font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;background:#060709;position:sticky;top:28px;z-index:1;';
            hdr.textContent = label;
            resultsEl.appendChild(hdr);
            slice.forEach(item => {
              appendHomeSrRow(item, runningIdx++, false);
            });
          }
        });
      } else if (homeActiveCategory === 'stocks' && !qTrim) {
        let runningIdx = 0;
        const ind = filtered.filter(x => (x.subGroup === 'india' || x.category === 'NSE' || String(x.symbol || '').endsWith('.NS')));
        const us = filtered.filter(x => (x.subGroup === 'us' || x.category === 'US' || x.category === 'US Stock' || (!String(x.symbol || '').includes('.') && !String(x.symbol || '').startsWith('^'))));
        const world = filtered.filter(x => (x.subGroup === 'world' || x.category === 'World'));
        [
          ['Indian Equities (NSE)', ind],
          ['US Equities (NASDAQ / NYSE)', us],
          ['Global World Equities', world]
        ].forEach(([subTitle, items]) => {
          if (items.length > 0) {
            const hdr = document.createElement('div');
            hdr.className = 'search-section-hdr';
            hdr.style.cssText = 'padding:6px 12px 3px;font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;background:#060709;position:sticky;top:28px;z-index:1;display:flex;justify-content:space-between;';
            hdr.innerHTML = '<span>' + subTitle + '</span><span style="font-size:9px;color:#94a3b8;font-weight:400;">' + items.length + ' Stocks</span>';
            resultsEl.appendChild(hdr);
            items.slice(0, 80).forEach(item => appendHomeSrRow(item, runningIdx++, false));
          }
        });
      } else if (homeActiveCategory === 'indices' && !qTrim) {
        let runningIdx = 0;
        const ind = filtered.filter(x => (x.subGroup === 'india_idx' || String(x.symbol || '').endsWith('.NS') || String(x.symbol || '').endsWith('.BO') || String(x.symbol || '').startsWith('^NSE') || String(x.symbol || '').startsWith('^BS') || x.symbol === '^CNXIT'));
        const glob = filtered.filter(x => !(x.subGroup === 'india_idx' || String(x.symbol || '').endsWith('.NS') || String(x.symbol || '').endsWith('.BO') || String(x.symbol || '').startsWith('^NSE') || String(x.symbol || '').startsWith('^BS') || x.symbol === '^CNXIT'));
        [
          ['Indian Benchmark Indices', ind],
          ['Global Benchmark Indices', glob]
        ].forEach(([subTitle, items]) => {
          if (items.length > 0) {
            const hdr = document.createElement('div');
            hdr.className = 'search-section-hdr';
            hdr.style.cssText = 'padding:6px 12px 3px;font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;background:#060709;position:sticky;top:28px;z-index:1;display:flex;justify-content:space-between;';
            hdr.innerHTML = '<span>' + subTitle + '</span><span style="font-size:9px;color:#94a3b8;font-weight:400;">' + items.length + ' Indices</span>';
            resultsEl.appendChild(hdr);
            items.forEach(item => appendHomeSrRow(item, runningIdx++, false));
          }
        });
      } else if (homeActiveCategory === 'forex' && !qTrim) {
        let runningIdx = 0;
        const inr = filtered.filter(x => x.category === 'INR Cross' || String(x.symbol || '').includes('INR'));
        const majors = filtered.filter(x => x.category === 'Major' || (x.symbol.startsWith('USD') && ['EURUSD=X', 'GBPUSD=X', 'USDJPY=X', 'AUDUSD=X', 'USDCAD=X', 'USDCHF=X', 'NZDUSD=X'].includes(x.symbol)));
        const europe = filtered.filter(x => !inr.some(m => m.symbol === x.symbol) && !majors.some(m => m.symbol === x.symbol) && (x.symbol.startsWith('EUR') || x.symbol.startsWith('GBP') || x.symbol.startsWith('CHF') || x.category === 'Minor Cross'));
        const exotics = filtered.filter(x => !inr.some(m => m.symbol === x.symbol) && !majors.some(m => m.symbol === x.symbol) && !europe.some(m => m.symbol === x.symbol));
        [
          ['Major Currency Pairs', majors],
          ['Indian Rupee (INR) Crosses', inr],
          ['Euro, Sterling & Crosses', europe],
          ['Global & Emerging Currencies (Asia, MENA, Africa, LatAm)', exotics]
        ].forEach(([subTitle, items]) => {
          if (items && items.length > 0) {
            const hdr = document.createElement('div');
            hdr.className = 'search-section-hdr';
            hdr.style.cssText = 'padding:6px 12px 3px;font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;background:#060709;position:sticky;top:28px;z-index:1;display:flex;justify-content:space-between;';
            hdr.innerHTML = '<span>' + subTitle + '</span><span style="font-size:9px;color:#94a3b8;font-weight:400;">' + items.length + ' Pairs</span>';
            resultsEl.appendChild(hdr);
            items.forEach(item => appendHomeSrRow(item, runningIdx++, false));
          }
        });
      } else if (filtered.length > 0) {
        if (homeSearchFocusIdx >= filtered.length) homeSearchFocusIdx = 0;
        filtered.forEach((item, idx) => appendHomeSrRow(item, idx, false));
      } else {
        homeSearchFocusIdx = -1;
        const msg = document.createElement('div');
        msg.className = 'home-sr-empty';
        msg.style.cssText = 'padding:12px;text-align:center;color:#787b86;font-size:12px;';
        msg.textContent = (qTrim.length >= 2 && homeActiveCategory !== 'csv' && homeActiveCategory !== 'crypto' && typeof fetchYahooSearchCached === 'function')
          ? 'Searching global exchanges...'
          : 'No matching markets or CSV datasets.';
        resultsEl.appendChild(msg);
      }

      resultsEl.classList.add('open');

      if (qTrim.length >= 2 && homeActiveCategory !== 'csv' && homeActiveCategory !== 'crypto' && typeof fetchYahooSearchCached === 'function') {
        clearTimeout(homeSearchRemoteTimer);
        homeSearchRemoteTimer = setTimeout(async () => {
          if ((inputEl.value || '').trim() !== qTrim) return;
          const remote = await fetchYahooSearchCached(qTrim);
          if ((inputEl.value || '').trim() !== qTrim) return;
          const localSet = new Set(filtered.map(x => x.symbol.toUpperCase()));
          const catMatches = (r) => {
            if (!homeActiveCategory || homeActiveCategory === 'all') return true;
            if (homeActiveCategory === 'futures') return r.group === 'futures';
            if (homeActiveCategory === 'indices') return (r.group === 'indices' || r.quoteType === 'INDEX') && r.group !== 'bonds';
            return r.group === homeActiveCategory;
          };
          const extra = remote.filter(r => !localSet.has(r.symbol.toUpperCase()) && catMatches(r)).slice(0, 10);
          const emptyEl = resultsEl.querySelector('.home-sr-empty');
          if (extra.length > 0) {
            if (emptyEl) emptyEl.remove();
            const hdr = document.createElement('div');
            hdr.className = 'search-section-hdr';
            hdr.textContent = 'Global Exchanges (Yahoo Live)';
            resultsEl.appendChild(hdr);
            extra.forEach((item, idx) => {
              appendHomeSrRow(item, filtered.length + idx, true);
            });
            if (homeSearchFocusIdx < 0) {
              homeSearchFocusIdx = 0;
              const first = resultsEl.querySelector('.home-sr-item');
              if (first) first.classList.add('focused');
            }
          } else if (filtered.length === 0 && emptyEl) {
            emptyEl.textContent = 'No matching global markets or CSV datasets.';
          }
        }, 220);
      }
    }

    function updateHomeSessionsStatus(now = new Date()) {
      const st = computeMarketSessionsStatus(now instanceof Date ? now : new Date());
      const activeCodes = [];
      const activeNames = [];
      if (st.asia && st.asia.open) {
        activeCodes.push('ASIA');
        activeNames.push('Asia');
      }
      if (st.london && st.london.open) {
        activeCodes.push('LDN');
        activeNames.push('London');
      }
      if (st.ny && st.ny.open) {
        activeCodes.push('NY');
        activeNames.push('New York');
      }

      const livePill = document.getElementById('liveActiveSessionPill');
      const liveText = document.getElementById('liveActiveSessionText');
      if (activeCodes.length > 0) {
        if (liveText) liveText.textContent = activeCodes.join(' · ');
        if (livePill) {
          livePill.style.display = '';
          livePill.title = `${activeNames.join(' + ')} Session Live • ${st.utcClock} | ${st.istClock}`;
        }
      } else {
        if (liveText) liveText.textContent = '';
        if (livePill) {
          livePill.style.display = 'none';
          livePill.title = `No Asia / London / NY Session Open • ${st.utcClock} | ${st.istClock}`;
        }
      }

      const statSessEl = document.getElementById('tvStatOpenSess');
      if (statSessEl) {
        const openCnt = [st.crypto, st.india, st.asia, st.london, st.ny].filter(x => x && x.open).length;
        statSessEl.textContent = `${openCnt} / 5 Open`;
      }
    }

    function updateBenchmarkCards() {
      document.querySelectorAll('#homeBenchmarkStrip .bm-card').forEach(card => {
        const sym = card.dataset.sym;
        if (!sym) return;
        const qObj = app.watchlistQuotes[sym];
        const priceEl = card.querySelector('.bm-price');
        const chgEl = card.querySelector('.bm-chg');
        const sparkPoly = card.querySelector('.bm-spark polyline');
        if (!qObj || qObj.price === null || qObj.price === undefined || isNaN(qObj.price)) return;

        if (priceEl) {
          const pfx = (sym === 'BTCUSDT' || sym === 'GC=F') ? '$' : '';
          priceEl.textContent = pfx + formatPrice(qObj.price, sym);
        }
        if (chgEl && typeof qObj.changePct === 'number' && !isNaN(qObj.changePct)) {
          const isUp = qObj.changePct >= 0;
          chgEl.textContent = (isUp ? '+' : '') + qObj.changePct.toFixed(2) + '%';
          chgEl.className = 'bm-chg ' + (isUp ? 'up' : 'down');
          card.classList.toggle('is-up', isUp);
          card.classList.toggle('is-down', !isUp);
          if (sparkPoly) {
            sparkPoly.setAttribute('stroke', isUp ? '#089981' : '#f23645');
            sparkPoly.setAttribute('points', isUp ? '2,15 24,13 46,14 68,8 92,10 118,3' : '2,4 24,7 46,6 68,12 92,11 118,16');
          }
        }
      });
    }

    function renderHomeMovers() {
      const gainersEl = document.getElementById('homeTopGainers');
      const losersEl = document.getElementById('homeTopLosers');
      if (!gainersEl || !losersEl) return;

      const entries = Object.keys(app.watchlistQuotes || {})
        .filter(sym => !(app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(sym)))
        .map(sym => {
          const q = app.watchlistQuotes[sym];
          return {
            sym,
            price: q ? q.price : null,
            changePct: q ? q.changePct : null,
            quoteVolume: q ? q.quoteVolume : undefined
          };
        })
        .filter(x => typeof x.price === 'number' && !isNaN(x.price) && typeof x.changePct === 'number' && !isNaN(x.changePct));

      if (entries.length === 0) return;

      const cryptoOnly = entries.filter(x => isBinanceCryptoSymbol(x.sym));
      const liquidCrypto = cryptoOnly.filter(x => typeof x.quoteVolume === 'number' && x.quoteVolume >= 1000000);
      const effectiveCrypto = (liquidCrypto.filter(x => x.changePct >= 0).length >= 3 && liquidCrypto.filter(x => x.changePct < 0).length >= 3)
        ? liquidCrypto
        : cryptoOnly;
      const pool = (effectiveCrypto.filter(x => x.changePct >= 0).length >= 3 && effectiveCrypto.filter(x => x.changePct < 0).length >= 3)
        ? effectiveCrypto
        : entries;

      const sortedDesc = pool.slice().sort((a, b) => b.changePct - a.changePct);
      const positiveList = sortedDesc.filter(x => x.changePct >= 0);
      const gainers = (positiveList.length > 0 ? positiveList : sortedDesc).slice(0, 3);

      const sortedAsc = pool.slice().sort((a, b) => a.changePct - b.changePct);
      const negativeList = sortedAsc.filter(x => x.changePct < 0);
      const losers = (negativeList.length > 0 ? negativeList : sortedAsc).slice(0, 3);

      const renderList = (container, list) => {
        container.innerHTML = '';
        list.forEach(item => {
          const meta = getMarketMeta(item.sym);
          const disp = formatDisplaySymbol(item.sym) || item.sym;
          const fullName = (meta && meta.name) ? meta.name : disp;
          const iconTxt = meta ? meta.icon : disp.slice(0, 2);
          const iconBg = meta ? meta.color : '#2962ff';
          const fs = iconTxt.length > 2 ? '8px' : (iconTxt.length > 1 ? '9px' : '11px');
          const pfx = (isBinanceCryptoSymbol(item.sym) || item.sym === 'GC=F') ? '$' : '';
          const unit = isBinanceCryptoSymbol(item.sym) ? 'USD' : '';
          const cls = item.changePct >= 0 ? 'up' : 'down';
          const rawTicker = item.sym.replace('.NS', '').replace('=X', '').replace('^', '');

          const row = document.createElement('div');
          row.className = 'mover-row';
          row.innerHTML = `
            <div class="mover-left">
              ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(item.sym, 26, iconTxt, iconBg) : `<span class="tv-sym-avatar" style="background:${iconBg};font-size:${fs};">${escapeAlertHtml(iconTxt)}</span>`}
              <div class="tv-row-info">
                <div class="tv-row-name-line"><span class="mover-sym">${escapeAlertHtml(fullName)}</span></div>
                <span class="tv-ticker-pill">${escapeAlertHtml(disp === fullName ? rawTicker : disp)}</span>
              </div>
            </div>
            <div class="mover-right">
              <span class="mover-price">${escapeAlertHtml(pfx + formatPrice(item.price, item.sym))}${unit ? `<span class="tv-unit">${unit}</span>` : ''}</span>
              <span class="tv-pct-badge ${cls}">${item.changePct >= 0 ? '+' : ''}${item.changePct.toFixed(2)}%</span>
            </div>
          `;
          row.addEventListener('click', () => launchHomeAsset(item.sym));
          container.appendChild(row);
        });
      };

      renderList(gainersEl, gainers);
      renderList(losersEl, losers);
      if (typeof renderCryptoCategories === 'function') renderCryptoCategories();
      if (typeof renderUniversalCategoryBoxes === 'function') renderUniversalCategoryBoxes();
    }
