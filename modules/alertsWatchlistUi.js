    // --- Price Alerts Engine & Controller ---
    const ALERTS_STORAGE_KEY = 'chartview_alerts_v1';
    let alertToastTimer = null;

    function normalizeAlertSymbol(sym) {
      if (!sym) return '';
      const raw = String(sym).trim();
      const meta = (typeof getMarketMeta === 'function') ? getMarketMeta(raw) : null;
      if (meta && meta.symbol) {
        return String(meta.symbol).replace(/\//g, '').trim().toUpperCase();
      }
      const upper = raw.toUpperCase();
      if (upper.endsWith('=X') || upper.endsWith('.NS') || upper.endsWith('.BO') || upper.startsWith('^') || upper.includes('=F')) {
        return upper.replace(/\//g, '');
      }
      return formatSymbol(sym).replace(/\//g, '').trim().toUpperCase();
    }

    function saveAlertsToStorage() {
      try {
        localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify({
          alerts: app.alerts || [],
          soundEnabled: app.alertSoundEnabled !== false
        }));
      } catch (e) { }
    }

    function loadAlertsFromStorage() {
      try {
        const raw = localStorage.getItem(ALERTS_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.alerts)) {
          app.alerts = parsed.alerts;
        }
        if (parsed && typeof parsed.soundEnabled === 'boolean') {
          app.alertSoundEnabled = parsed.soundEnabled;
        }
      } catch (e) { }
    }

    function getActiveChartVisibleCandle(chart) {
      if (!chart || !chart.candles || chart.candles.length === 0) return null;
      if (app.replay && app.replay.active && app.replay.currentTs) {
        const cutTs = app.replay.currentTs;
        let lastVisible = null;
        for (let i = 0; i < chart.candles.length; i++) {
          if (chart.candles[i][0] <= cutTs) lastVisible = chart.candles[i];
          else break;
        }
        return lastVisible;
      }
      return chart.candles[chart.candles.length - 1];
    }

    function seedAlertPrevPrice(symbol, price) {
      const norm = normalizeAlertSymbol(symbol);
      if (!norm || typeof price !== 'number' || isNaN(price)) return;
      app.alertPrevPrices[norm] = price;
    }

    function seedAlertPrevClosedPrice(symbol, price, ts = null) {
      const norm = normalizeAlertSymbol(symbol);
      if (!norm || typeof price !== 'number' || isNaN(price)) return;
      app.alertPrevClosedPrices[norm] = price;
      if (ts) app.alertPrevClosedTs[norm] = ts;
    }

    function seedReplayAlertBaseline() {
      app.charts.forEach(ch => {
        if (!ch || !ch.symbol) return;
        const c = getActiveChartVisibleCandle(ch);
        if (c) {
          seedAlertPrevPrice(ch.symbol, c[4]);
          if (app.replay && app.replay.active) {
            seedAlertPrevClosedPrice(ch.symbol, c[4], c[0]);
          } else {
            const cc = (app.mode === 'market' && ch.candles && ch.candles.length >= 2) ? ch.candles[ch.candles.length - 2] : c;
            seedAlertPrevClosedPrice(ch.symbol, cc[4], cc[0]);
          }
        }
      });
    }

    function playAlertSound() {
      if (!app.alertSoundEnabled) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        const freqs = [880, 1318.5];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + idx * 0.11);
          gain.gain.setValueAtTime(0.001, now + idx * 0.11);
          gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.11 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.22);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.11);
          osc.stop(now + idx * 0.11 + 0.24);
        });
      } catch (e) { }
    }

    function showAlertToast(title, subtitle) {
      const toast = document.getElementById('alertToast');
      const titleEl = document.getElementById('alertToastTitle');
      const subEl = document.getElementById('alertToastSubtitle');
      if (!toast || !titleEl || !subEl) return;
      titleEl.textContent = title;
      subEl.textContent = subtitle;
      toast.classList.add('visible');
      clearTimeout(alertToastTimer);
      alertToastTimer = setTimeout(() => {
        toast.classList.remove('visible');
      }, 5000);
    }

    function updateAlertsBadge() {
      const activeCount = (app.alerts || []).filter(a => a.active).length;
      const badge = document.getElementById('alertCountBadge');
      const btn = document.getElementById('btnOpenAlerts');
      if (badge) {
        badge.textContent = activeCount > 99 ? '99+' : String(activeCount);
        badge.classList.toggle('visible', activeCount > 0);
      }
      if (btn) {
        btn.classList.toggle('has-active-alerts', activeCount > 0);
      }
    }

    const ALERT_QUOTAS = { price: 1000, technical: 1000, watchlist: 15 };
    const ZERO_TARGET_TECH_CONDS = new Set(['ema_cross_up', 'ema_cross_dn', 'macd_cross_up', 'macd_cross_dn', 'supertrend_buy', 'bb_upper_break', 'bb_lower_break']);

    function isTechnicalAlertCond(cond) {
      const c = String(cond || '');
      return c.startsWith('rsi_') || c.startsWith('ema_') || c.startsWith('macd_') || c.startsWith('supertrend') || c.startsWith('bb_') || c.startsWith('fin_');
    }

    function getAlertQuotaUsage() {
      const list = Array.isArray(app.alerts) ? app.alerts : [];
      let price = 0, technical = 0;
      const wlGroups = new Set();
      list.forEach(a => {
        if (isTechnicalAlertCond(a.condition)) technical++;
        else price++;
        if (a.wlGroupId) wlGroups.add(a.wlGroupId);
        else if (String(a.message || '').startsWith('[Watchlist]')) wlGroups.add('legacy_' + (a.createdAt || a.id));
      });
      return { price, technical, watchlist: wlGroups.size, total: list.length };
    }

    function formatConditionText(cond) {
      const map = {
        closing: 'Closing',
        crossing_up: 'Crossing Up ≥',
        crossing_down: 'Crossing Down ≤',
        rsi_lt: 'RSI(14) <',
        rsi_gt: 'RSI(14) >',
        ema_cross_up: 'EMA 9/21 Bull',
        ema_cross_dn: 'EMA 9/21 Bear',
        macd_cross_up: 'MACD Bull Cross',
        macd_cross_dn: 'MACD Bear Cross',
        supertrend_buy: 'Close > EMA 50',
        bb_upper_break: 'Upper BB Break',
        bb_lower_break: 'Lower BB Break',
        fin_pe_lt: 'P/E <',
        fin_pe_gt: 'P/E >',
        fin_mcap_gt: 'MCap($B) >',
        fin_eps_gt: 'EPS >'
      };
      return map[cond] || 'Crossing';
    }

    function evalSubAlertCondition(condKey, candle, symCandles) {
      if (!condKey || !candle) return true;
      if (!symCandles || symCandles.length < 22) return false;
      const close = candle[4];
      const nLen = symCandles.length;
      if (condKey === 'and_above_ema21' && typeof calcEMA === 'function') {
        const e21 = calcEMA(symCandles, 21);
        return e21[nLen - 1] !== null && close > e21[nLen - 1];
      }
      if (condKey === 'and_below_ema21' && typeof calcEMA === 'function') {
        const e21 = calcEMA(symCandles, 21);
        return e21[nLen - 1] !== null && close < e21[nLen - 1];
      }
      if (condKey === 'and_vol_spike') {
        const slice = symCandles.slice(-20);
        const avgV = slice.reduce((s, c) => s + (c[5] || 0), 0) / Math.max(1, slice.length);
        return (candle[5] || 0) > avgV;
      }
      if ((condKey === 'and_rsi_lt30' || condKey === 'and_rsi_gt70') && typeof calcRSI === 'function') {
        const r = calcRSI(symCandles, 14)[nLen - 1];
        if (r === null) return false;
        return condKey === 'and_rsi_lt30' ? r < 30 : r > 70;
      }
      if (condKey === 'and_above_vwap' || condKey === 'and_below_vwap') {
        const slice = symCandles.slice(-40);
        let pv = 0, tv = 0;
        slice.forEach(c => { const v = Math.max(1, c[5] || 1); pv += ((c[2] + c[3] + c[4]) / 3) * v; tv += v; });
        const vwap = tv > 0 ? pv / tv : close;
        return condKey === 'and_above_vwap' ? close > vwap : close < vwap;
      }
      return true;
    }

    function evaluateAlertsForSymbol(symbol, candle, isReplayStep = false, explicitPrevPrice = null, isBarClosed = false) {
      if (!symbol || !candle || !app.alerts || app.alerts.length === 0) return;
      const norm = normalizeAlertSymbol(symbol);
      if (!norm) return;

      const ts = candle[0];
      const high = candle[2];
      const low = candle[3];
      const close = candle[4];

      let prev = (explicitPrevPrice !== null && explicitPrevPrice !== undefined && !isNaN(explicitPrevPrice))
        ? explicitPrevPrice
        : app.alertPrevPrices[norm];

      const isBarClosedEffective = !!(isReplayStep || isBarClosed);
      let prevClosed = (explicitPrevPrice !== null && explicitPrevPrice !== undefined && !isNaN(explicitPrevPrice))
        ? explicitPrevPrice
        : app.alertPrevClosedPrices[norm];
      const canEvalClosing = isBarClosedEffective && (isReplayStep || !ts || app.alertPrevClosedTs[norm] !== ts);

      const hasLivePrev = !(prev === undefined || prev === null || isNaN(prev));
      const hasClosedPrev = !(prevClosed === undefined || prevClosed === null || isNaN(prevClosed));

      let anyUpdated = false;
      const activeChartObj = (app.charts || []).find(c => normalizeAlertSymbol(c.symbol) === norm) || app.charts[app.activeChartIndex];
      const symCandles = (activeChartObj && activeChartObj.candles && activeChartObj.candles.length >= 25) ? activeChartObj.candles : null;
      const nowMs = Date.now();

      app.alerts.forEach(a => {
        if (a.expiresAt && nowMs > a.expiresAt) { a.active = false; anyUpdated = true; return; }
        if (!a.active || normalizeAlertSymbol(a.symbol) !== norm) return;
        if (a.lastTriggeredCandleTs === ts && a.triggeredInMode === (isReplayStep ? 'replay' : 'live')) return;

        const target = Number(a.price);
        let hit = false;
        if (a.condition && a.condition.startsWith('fin_')) {
          const rowMeta = (typeof SCREENER_MASTER_LIST !== 'undefined' && SCREENER_MASTER_LIST.find(r => normalizeAlertSymbol(r.sym) === norm)) || { pe: 24.5, mcap: 180, eps: 4.2 };
          const metricMap = { fin_pe_lt: rowMeta.pe || 24.5, fin_pe_gt: rowMeta.pe || 24.5, fin_mcap_gt: rowMeta.mcap || 180, fin_eps_gt: rowMeta.eps || 4.2 };
          const curM = metricMap[a.condition] ?? 0;
          if (!isNaN(target)) hit = a.condition === 'fin_pe_lt' ? (curM < target) : (curM > target);
        } else if (a.condition === 'rsi_lt' || a.condition === 'rsi_gt' || a.condition === 'ema_cross_up' || a.condition === 'ema_cross_dn' || a.condition === 'macd_cross_up' || a.condition === 'macd_cross_dn' || a.condition === 'supertrend_buy' || a.condition === 'bb_upper_break' || a.condition === 'bb_lower_break') {
          if (symCandles && typeof calcRSI === 'function' && typeof calcEMA === 'function') {
            const nLen = symCandles.length;
            if (a.condition === 'rsi_lt' || a.condition === 'rsi_gt') {
              const rsiArr = calcRSI(symCandles, 14);
              const curRsi = rsiArr[nLen - 1];
              if (curRsi !== null) hit = a.condition === 'rsi_lt' ? curRsi < target : curRsi > target;
            } else if (a.condition === 'ema_cross_up' || a.condition === 'ema_cross_dn') {
              const e9 = calcEMA(symCandles, 9), e21 = calcEMA(symCandles, 21);
              if (e9[nLen - 2] !== null && e21[nLen - 2] !== null) {
                hit = a.condition === 'ema_cross_up' ? (e9[nLen - 2] <= e21[nLen - 2] && e9[nLen - 1] > e21[nLen - 1]) : (e9[nLen - 2] >= e21[nLen - 2] && e9[nLen - 1] < e21[nLen - 1]);
              }
            } else if (a.condition === 'macd_cross_up' || a.condition === 'macd_cross_dn') {
              const e12 = calcEMA(symCandles, 12), e26 = calcEMA(symCandles, 26);
              if (nLen >= 30 && e12[nLen - 2] !== null && e26[nLen - 2] !== null) {
                const macdLine = symCandles.map((_, k) => (e12[k] !== null && e26[k] !== null) ? [0, 0, 0, 0, e12[k] - e26[k]] : [0, 0, 0, 0, 0]);
                const sigLine = calcEMA(macdLine, 9);
                const mPrev = macdLine[nLen - 2][4], sPrev = sigLine[nLen - 2];
                const mCur = macdLine[nLen - 1][4], sCur = sigLine[nLen - 1];
                if (sPrev !== null && sCur !== null) {
                  hit = a.condition === 'macd_cross_up' ? (mPrev <= sPrev && mCur > sCur) : (mPrev >= sPrev && mCur < sCur);
                }
              }
            } else if (a.condition === 'supertrend_buy') {
              const e50 = calcEMA(symCandles, 50);
              if (e50[nLen - 1] !== null) hit = close > e50[nLen - 1];
            } else if (a.condition === 'bb_upper_break' || a.condition === 'bb_lower_break') {
              const slice = symCandles.slice(-20);
              if (slice.length === 20) {
                const mean = slice.reduce((s, x) => s + x[4], 0) / 20;
                const sd = Math.sqrt(slice.reduce((s, x) => s + Math.pow(x[4] - mean, 2), 0) / 20);
                hit = a.condition === 'bb_upper_break' ? (close > mean + 2 * sd) : (close < mean - 2 * sd);
              }
            }
          }
        } else if (a.condition === 'closing') {
          if (isNaN(target) || !canEvalClosing || !hasClosedPrev) return;
          hit = (prevClosed < target && close >= target)
            || (prevClosed > target && close <= target)
            || (prevClosed === target && close !== target);
        } else {
          if (isNaN(target) || !hasLivePrev) return;
          const useFullBar = isReplayStep || !a.createdAtTs || ts > a.createdAtTs;
          const barHigh = useFullBar ? high : close;
          const barLow = useFullBar ? low : close;
          if (a.condition === 'crossing_up') hit = prev < target && barHigh >= target;
          else if (a.condition === 'crossing_down') hit = prev > target && barLow <= target;
          else hit = (prev < target && barHigh >= target) || (prev > target && barLow <= target) || (prev === target && close !== target);
        }

        // Multi-Condition Filter (2nd & Optional 3rd Condition with AND / OR logic)
        const extraConds = [a.secondCond, a.thirdCond].filter(Boolean);
        if (extraConds.length > 0) {
          const logic = (a.multiLogic === 'or') ? 'or' : 'and';
          if (logic === 'and') {
            if (hit) {
              for (const ec of extraConds) {
                if (!evalSubAlertCondition(ec, candle, symCandles)) { hit = false; break; }
              }
            }
          } else {
            if (!hit) {
              hit = extraConds.some(ec => evalSubAlertCondition(ec, candle, symCandles));
            }
          }
        }

        if (hit) {
          anyUpdated = true;
          a.lastTriggeredCandleTs = ts;
          a.triggeredInMode = isReplayStep ? 'replay' : 'live';
          a.triggeredAt = Math.floor(Date.now() / 1000);
          a.triggered = true;
          if (a.frequency !== 'every') {
            a.active = false;
          }
          const symDisplay = formatDisplaySymbol(a.symbol) || a.symbol;
          const timeStr = ts ? formatTimestamp(ts, 1, true) : new Date().toLocaleTimeString();
          const noteSuffix = a.message ? ` • ${a.message}` : '';
          showAlertToast(
            `${symDisplay} ${formatConditionText(a.condition)} ${formatPrice(target, a.symbol)}`,
            `${isReplayStep ? 'Replay' : 'Live'} hit at ${timeStr}${noteSuffix}`
          );
          playAlertSound();
          if (!isReplayStep && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try {
              new Notification(`ChartPhisher Alert: ${symDisplay}`, {
                body: `${formatConditionText(a.condition)} ${formatPrice(target, a.symbol)} (${timeStr})${noteSuffix}`
              });
            } catch (e) {}
          }
          if (!isReplayStep && typeof dispatchAlertWebhook === 'function') {
            dispatchAlertWebhook(
              `${symDisplay} ${formatConditionText(a.condition)} ${formatPrice(target, a.symbol)}`,
              `Live hit at ${timeStr} (Close: ${formatPrice(close, a.symbol)})${noteSuffix}`
            );
          }
        }
      });

      // Evaluate Drawing Price-Cross Alerts (Horizontal Line / Ray / Trendline)
      if (!isReplayStep && activeChartObj && Array.isArray(activeChartObj.drawings) && typeof window.getDrawingPriceAtTime === 'function' && hasLivePrev) {
        let drawingsUpdated = false;
        const symDisplay = formatDisplaySymbol(activeChartObj.symbol) || activeChartObj.symbol;
        const prevTs = symCandles && symCandles.length >= 2 ? symCandles[symCandles.length - 2][0] : ts;
        for (const d of activeChartObj.drawings) {
          if (!d || !d.alertEnabled || d.alertLastTriggeredTs === ts) continue;
          const curLvl = window.getDrawingPriceAtTime(d, ts);
          const prevLvl = window.getDrawingPriceAtTime(d, prevTs) ?? curLvl;
          if (!Number.isFinite(curLvl) || !Number.isFinite(prevLvl)) continue;
          const crossed = (prev < prevLvl && high >= curLvl) || (prev > prevLvl && low <= curLvl);
          if (crossed) {
            d.alertLastTriggeredTs = ts;
            d.alertEnabled = false;
            drawingsUpdated = true;
            const timeStr = ts ? formatTimestamp(ts, 1, true) : new Date().toLocaleTimeString();
            const dName = (d.type || 'Drawing').toUpperCase();
            showAlertToast(
              `${symDisplay} crossed ${dName} @ ${formatPrice(curLvl, activeChartObj.symbol)}`,
              `Drawing Alert triggered at ${timeStr}`
            );
            playAlertSound();
            if (typeof dispatchAlertWebhook === 'function') {
              dispatchAlertWebhook(
                `${symDisplay} crossed ${dName} @ ${formatPrice(curLvl, activeChartObj.symbol)}`,
                `Drawing Alert triggered at ${timeStr}`
              );
            }
          }
        }
        if (drawingsUpdated) {
          if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(activeChartObj);
          app.charts.forEach(ch => ch.render());
        }
      }

      app.alertPrevPrices[norm] = close;
      if (isBarClosedEffective) {
        app.alertPrevClosedPrices[norm] = close;
        if (ts) app.alertPrevClosedTs[norm] = ts;
      }

      if (anyUpdated) {
        saveAlertsToStorage();
        updateAlertsBadge();
        renderAlertsList();
        app.charts.forEach(ch => ch.render());
      }
    }

    if (typeof window.escapeAlertHtml !== 'function') {
      window.escapeAlertHtml = function (str) {
        return String(str || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      };
    }

    if (typeof window.safeHttpUrl !== 'function') {
      window.safeHttpUrl = function (rawUrl) {
        const s = String(rawUrl || '').trim();
        return /^https?:\/\//i.test(s) ? escapeAlertHtml(s) : '#';
      };
    }

    function renderAlertsList() {
      const listEl = document.getElementById('alertsList');
      const summaryEl = document.getElementById('alertsSummaryCount');
      const clearBtn = document.getElementById('btnClearAllAlerts');
      if (!listEl) return;

      const alerts = app.alerts || [];
      if (summaryEl) {
        summaryEl.textContent = '';
        summaryEl.style.display = 'none';
      }
      const headerEl = listEl.previousElementSibling;
      if (headerEl && headerEl.classList.contains('alert-list-header')) {
        headerEl.style.display = alerts.length > 0 ? 'flex' : 'none';
      }
      if (clearBtn) {
        clearBtn.style.display = alerts.length > 0 ? 'inline-block' : 'none';
      }

      listEl.innerHTML = '';
      if (alerts.length === 0) {
        listEl.innerHTML = '<div style="padding: 16px 4px; text-align: center; color: #64748b; font-size: 12px;">No price alerts yet. Create one above to get notified on Live or Replay cross.</div>';
        return;
      }

      alerts.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).forEach(a => {
        const row = document.createElement('div');
        row.className = 'alert-row' + (a.triggered && !a.active ? ' is-triggered' : '');
        const symDisp = escapeAlertHtml(formatDisplaySymbol(a.symbol) || a.symbol);
        const condDisp = escapeAlertHtml(formatConditionText(a.condition));
        const priceDisp = ZERO_TARGET_TECH_CONDS.has(a.condition) ? '' : escapeAlertHtml(formatPrice(a.price, a.symbol));
        const freqDisp = (a.frequency === 'every' ? 'Every Time' : 'Once') + (a.expiresAt === null ? ' • No Expiry' : '');
        const statusClass = a.active ? 'active' : (a.triggered ? 'triggered' : 'paused');
        const statusText = a.active ? 'Active' : (a.triggered ? 'Triggered' : 'Paused');
        const msgText = a.message ? ` • ${escapeAlertHtml(a.message)}` : '';

        row.innerHTML = `
          <div class="alert-row-main">
            <div class="alert-row-title">
              <span>${symDisp}</span>
              <span style="color: #fbbf24;">${condDisp} ${priceDisp}</span>
              <span class="alert-status-pill ${statusClass}">${statusText}</span>
            </div>
            <div class="alert-row-sub">${freqDisp}${msgText}</div>
          </div>
          <div class="alert-row-actions">
            <button type="button" class="alert-mini-btn btn-toggle-alert" data-id="${escapeAlertHtml(a.id)}" title="${a.active ? 'Pause Alert' : 'Enable / Re-arm Alert'}">${a.active ? 'Pause' : 'Re-arm'}</button>
            <button type="button" class="alert-mini-btn danger btn-del-alert" data-id="${escapeAlertHtml(a.id)}" title="Delete Alert">✕</button>
          </div>
        `;
        listEl.appendChild(row);
      });
    }

    function openAlertsModal() {
      const alertsModal = document.getElementById('alertsModal');
      if (!alertsModal) return;

      const chart = app.charts[app.activeChartIndex] || app.charts[0];
      const symInput = document.getElementById('alertSymbolInput');
      const priceInput = document.getElementById('alertPriceInput');
      const curLabel = document.getElementById('btnUseCurrentPrice');

      const rawSym = (chart && chart.symbol) ? chart.symbol : (app.binanceCrypto || 'BTCUSDT');
      const activeSym = formatDisplaySymbol(rawSym) || 'BTC/USDT';
      const visibleCandle = getActiveChartVisibleCandle(chart);
      const curPrice = visibleCandle ? visibleCandle[4] : null;

      if (symInput) symInput.value = activeSym || 'BTC/USDT';
      if (priceInput) {
        if (curPrice !== null && curPrice !== undefined && !isNaN(curPrice)) {
          priceInput.value = curPrice;
        } else {
          priceInput.value = '';
        }
      }
      if (curLabel) {
        curLabel.textContent = (curPrice !== null && !isNaN(curPrice))
          ? `Current: ${formatPrice(curPrice, rawSym)}`
          : 'Current: --';
        curLabel.dataset.price = (curPrice !== null && !isNaN(curPrice)) ? String(curPrice) : '';
      }

      renderAlertsList();
      alertsModal.classList.add('open');
      if (priceInput) setTimeout(() => priceInput.focus(), 40);
    }

    function closeAlertsModal() {
      const alertsModal = document.getElementById('alertsModal');
      if (alertsModal) alertsModal.classList.remove('open');
    }

    function initAlertsController() {
      loadAlertsFromStorage();
      updateAlertsBadge();
      renderAlertsList();

      const btnOpen = document.getElementById('btnOpenAlerts');
      const btnClose = document.getElementById('btnCloseAlerts');
      const alertsModal = document.getElementById('alertsModal');
      const form = document.getElementById('alertCreateForm');
      const btnUseCurrent = document.getElementById('btnUseCurrentPrice');
      const btnSound = document.getElementById('btnToggleAlertSound');
      const btnClearAll = document.getElementById('btnClearAllAlerts');
      const listEl = document.getElementById('alertsList');
      const btnDismissToast = document.getElementById('btnDismissAlertToast');

      if (btnSound) {
        btnSound.textContent = app.alertSoundEnabled ? 'Sound: On' : 'Sound: Off';
        btnSound.addEventListener('click', () => {
          app.alertSoundEnabled = !app.alertSoundEnabled;
          btnSound.textContent = app.alertSoundEnabled ? 'Sound: On' : 'Sound: Off';
          saveAlertsToStorage();
        });
      }

      if (btnOpen) btnOpen.addEventListener('click', openAlertsModal);
      if (btnClose) btnClose.addEventListener('click', closeAlertsModal);
      if (alertsModal) {
        alertsModal.addEventListener('click', e => {
          if (e.target === alertsModal) closeAlertsModal();
        });
      }

      if (btnUseCurrent) {
        btnUseCurrent.addEventListener('click', () => {
          const p = btnUseCurrent.dataset.price;
          const priceInput = document.getElementById('alertPriceInput');
          if (p && priceInput) priceInput.value = p;
        });
      }

      const condSelEl = document.getElementById('alertConditionSelect');
      const syncAlertPriceInputReq = () => {
        const priceInp = document.getElementById('alertPriceInput');
        if (!condSelEl || !priceInp) return;
        const isZeroT = ZERO_TARGET_TECH_CONDS.has(condSelEl.value);
        priceInp.required = !isZeroT;
        if (isZeroT && !priceInp.value) priceInp.value = '0';
      };
      if (condSelEl) condSelEl.addEventListener('change', syncAlertPriceInputReq);

      if (form) {
        form.addEventListener('submit', e => {
          e.preventDefault();
          const symVal = (document.getElementById('alertSymbolInput')?.value || '').trim().toUpperCase();
          const condVal = document.getElementById('alertConditionSelect')?.value || 'crossing';
          const rawPriceVal = parseFloat(document.getElementById('alertPriceInput')?.value);
          const freqVal = document.getElementById('alertFrequencySelect')?.value || 'once';
          const expiryVal = document.getElementById('alertExpirySelect')?.value || 'never';
          const multiLogic = document.getElementById('alertMultiLogicSelect')?.value || 'and';
          const secondCond = document.getElementById('alertSecondCondSelect')?.value || '';
          const thirdCond = document.getElementById('alertThirdCondSelect')?.value || '';
          const isWatchlistAlert = !!document.getElementById('chkAlertWatchlist')?.checked;
          const msgVal = (document.getElementById('alertMessageInput')?.value || '').trim();
          const isZeroTarget = ZERO_TARGET_TECH_CONDS.has(condVal);
          const priceVal = isZeroTarget ? 0 : rawPriceVal;

          if (!symVal || (!isZeroTarget && (isNaN(priceVal) || priceVal <= 0))) return;

          const expiresAt = expiryVal === '1m' ? (Date.now() + 30 * 86400000) : (expiryVal === '2m' ? (Date.now() + 60 * 86400000) : null);
          const targets = isWatchlistAlert && Array.isArray(app.watchlist) && app.watchlist.length > 0 ? app.watchlist.slice(0, 15) : [symVal];

          const quota = getAlertQuotaUsage();
          const isTech = isTechnicalAlertCond(condVal);
          if (isWatchlistAlert && quota.watchlist >= ALERT_QUOTAS.watchlist) {
            alert(`Watchlist Alerts limit reached (${ALERT_QUOTAS.watchlist} / ${ALERT_QUOTAS.watchlist} watchlist alert groups).`);
            return;
          }
          if (isTech && (quota.technical + targets.length) > ALERT_QUOTAS.technical) {
            alert(`Technical Alerts quota reached (max ${ALERT_QUOTAS.technical}).`);
            return;
          }
          if (!isTech && (quota.price + targets.length) > ALERT_QUOTAS.price) {
            alert(`Price Alerts quota reached (max ${ALERT_QUOTAS.price}).`);
            return;
          }

          const wlGroupId = isWatchlistAlert ? ('wg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)) : null;
          const activeChart = app.charts[app.activeChartIndex] || app.charts[0];
          const visCandle = getActiveChartVisibleCandle(activeChart);

          targets.forEach(tSym => {
            const normSym = normalizeAlertSymbol(tSym);
            if (visCandle && normalizeAlertSymbol(activeChart?.symbol) === normSym) {
              seedAlertPrevPrice(tSym, visCandle[4]);
              if (app.replay && app.replay.active) seedAlertPrevClosedPrice(tSym, visCandle[4], visCandle[0]);
              else if (app.alertPrevClosedPrices[normSym] === undefined && activeChart && activeChart.candles) {
                const cc = activeChart.candles.length >= 2 ? activeChart.candles[activeChart.candles.length - 2] : visCandle;
                seedAlertPrevClosedPrice(tSym, cc[4], cc[0]);
              }
            }
            app.alerts.push({
              id: 'al_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
              symbol: tSym,
              condition: condVal,
              price: priceVal,
              multiLogic,
              secondCond,
              thirdCond,
              wlGroupId,
              expiresAt,
              frequency: freqVal,
              message: isWatchlistAlert ? ('[Watchlist] ' + msgVal) : msgVal,
              active: true,
              triggered: false,
              triggeredAt: null,
              lastTriggeredCandleTs: null,
              createdAtTs: visCandle ? visCandle[0] : null,
              createdAt: Date.now()
            });
          });

          const msgInput = document.getElementById('alertMessageInput');
          if (msgInput) msgInput.value = '';

          saveAlertsToStorage();
          updateAlertsBadge();
          renderAlertsList();
          app.charts.forEach(ch => ch.render());
        });
      }

      if (listEl) {
        listEl.addEventListener('click', e => {
          const toggleBtn = e.target.closest('.btn-toggle-alert');
          if (toggleBtn) {
            const id = toggleBtn.dataset.id;
            const alertObj = app.alerts.find(x => x.id === id);
            if (alertObj) {
              alertObj.active = !alertObj.active;
              if (alertObj.active) {
                alertObj.triggered = false;
                alertObj.lastTriggeredCandleTs = null;
                const activeChart = app.charts[app.activeChartIndex] || app.charts[0];
                const visCandle = getActiveChartVisibleCandle(activeChart);
                alertObj.createdAtTs = visCandle ? visCandle[0] : null;
                if (visCandle && normalizeAlertSymbol(activeChart?.symbol) === normalizeAlertSymbol(alertObj.symbol)) {
                  seedAlertPrevPrice(alertObj.symbol, visCandle[4]);
                  const normRe = normalizeAlertSymbol(alertObj.symbol);
                  if (app.replay && app.replay.active) {
                    seedAlertPrevClosedPrice(alertObj.symbol, visCandle[4], visCandle[0]);
                  } else if (app.alertPrevClosedPrices[normRe] === undefined && activeChart && activeChart.candles) {
                    const cc = activeChart.candles.length >= 2 ? activeChart.candles[activeChart.candles.length - 2] : visCandle;
                    seedAlertPrevClosedPrice(alertObj.symbol, cc[4], cc[0]);
                  }
                }
              }
              saveAlertsToStorage();
              updateAlertsBadge();
              renderAlertsList();
              app.charts.forEach(ch => ch.render());
            }
            return;
          }

          const delBtn = e.target.closest('.btn-del-alert');
          if (delBtn) {
            const id = delBtn.dataset.id;
            app.alerts = app.alerts.filter(x => x.id !== id);
            saveAlertsToStorage();
            updateAlertsBadge();
            renderAlertsList();
            app.charts.forEach(ch => ch.render());
          }
        });
      }

      if (btnClearAll) {
        btnClearAll.addEventListener('click', () => {
          app.alerts = [];
          saveAlertsToStorage();
          updateAlertsBadge();
          renderAlertsList();
          app.charts.forEach(ch => ch.render());
        });
      }

      if (btnDismissToast) {
        btnDismissToast.addEventListener('click', () => {
          const toast = document.getElementById('alertToast');
          if (toast) toast.classList.remove('visible');
        });
      }

      window.addEventListener('keydown', e => {
        if (e.key === 'Escape') closeAlertsModal();
      });
    }

    // --- Watchlist Sidebar & Multi-Asset Quotes Controller ---
    function getAssetCategory(sym) {
      if (!sym) return 'crypto';
      if (app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(sym)) return 'csv';
      const u = String(sym).toUpperCase();
      const meta = getMarketMeta(sym);
      if (meta && meta.group) return meta.group;
      if (typeof inferDynamicGroupFromSymbol === 'function') return inferDynamicGroupFromSymbol(sym);
      if (u.endsWith('=X')) return 'forex';
      if (u === 'ZN=F' || u === 'ZB=F' || u === 'ZF=F' || u === 'ZT=F' || u === '^TNX' || u === '^FVX' || u === '^TYX' || u === '^IRX') return 'bonds';
      if (u.endsWith('=F')) return 'futures';
      if (u.endsWith('.NS') || u.endsWith('.BO')) return 'india';
      if (u.startsWith('^')) return 'indices';
      if (isBinanceCryptoSymbol(sym) || u.endsWith('USDT')) return 'crypto';
      return 'us';
    }

    function updateWatchlistPinButton() {
      const pinBtn = document.getElementById('btnWatchlistPin');
      if (!pinBtn) return;
      const activeChart = app.charts[app.activeChartIndex];
      const sym = (activeChart && activeChart.symbol) ? activeChart.symbol : (app.mode === 'market' ? app.binanceCrypto : null);
      const isPinned = !!(sym && Array.isArray(app.watchlist) && app.watchlist.includes(sym));
      pinBtn.classList.toggle('pinned', isPinned);
      pinBtn.textContent = isPinned ? '✓ Pinned' : '+ Pin';
    }

    function renderWatchlist() {
      const listEl = document.getElementById('watchlistList');
      if (!listEl) return;
      updateWatchlistPinButton();

      const cat = app.watchlistTab || 'all';
      const q = (document.getElementById('watchlistSearchInput')?.value || '').trim().toUpperCase();
      const activeChart = app.charts[app.activeChartIndex];
      const activeSym = activeChart ? activeChart.symbol : null;

      let pool = Array.isArray(app.watchlist) ? app.watchlist.slice() : [];
      if (cat === 'csv' || cat === 'all') {
        const csvSyms = Array.from(app.uploadedCsvSymbols || []);
        csvSyms.forEach(cs => { if (!pool.includes(cs)) pool.unshift(cs); });
      }
      const flagFilter = app.watchlistFlagFilter || 'all';
      const sortMode = app.watchlistSort || 'default';
      const symFlags = app.watchlistFlags || {};

      const items = pool.filter(sym => {
        const itemCat = getAssetCategory(sym);
        if (cat !== 'all') {
          if (cat === 'stocks') {
            if (itemCat !== 'stocks' && itemCat !== 'india' && itemCat !== 'us' && itemCat !== 'world') return false;
          } else if (itemCat !== cat) {
            return false;
          }
        }
        if (flagFilter !== 'all' && symFlags[sym] !== flagFilter) return false;
        if (!q) return true;
        const meta = getMarketMeta(sym);
        const disp = formatDisplaySymbol(sym).toUpperCase();
        return sym.toUpperCase().includes(q) || disp.includes(q) || (meta && meta.name.toUpperCase().includes(q));
      });
      if (sortMode === 'chgDesc') items.sort((a, b) => ((app.watchlistQuotes[b]?.changePct ?? -999) - (app.watchlistQuotes[a]?.changePct ?? -999)));
      else if (sortMode === 'chgAsc') items.sort((a, b) => ((app.watchlistQuotes[a]?.changePct ?? 999) - (app.watchlistQuotes[b]?.changePct ?? 999)));
      else if (sortMode === 'nameAsc') items.sort((a, b) => formatDisplaySymbol(a).localeCompare(formatDisplaySymbol(b)));

      listEl.innerHTML = '';
      if (items.length === 0) {
        listEl.innerHTML = '<div style="padding: 18px 8px; text-align: center; color: #64748b; font-size: 11px;">No watchlist items match.</div>';
        return;
      }

      items.forEach(sym => {
        const meta = getMarketMeta(sym);
        const disp = formatDisplaySymbol(sym);
        const itemCat = getAssetCategory(sym);
        const subtitle = meta ? meta.name : (itemCat === 'csv' ? 'Uploaded CSV' : 'Market Asset');
        const iconTxt = meta ? meta.icon : disp.slice(0, 2);
        const iconBg = meta ? meta.color : '#2962ff';

        let qObj = app.watchlistQuotes[sym];
        if (!qObj && app.datasets[sym] && app.datasets[sym].length > 0) {
          const ds = app.datasets[sym];
          const last = ds[ds.length - 1];
          const prev = ds.length >= 2 ? ds[ds.length - 2] : last;
          const pct = prev[4] ? ((last[4] - prev[4]) / prev[4]) * 100 : 0;
          qObj = { price: last[4], changePct: pct };
        }

        const priceStr = (qObj && qObj.price !== null && qObj.price !== undefined && !isNaN(qObj.price))
          ? formatPrice(qObj.price, sym)
          : '--';
        const chgVal = (qObj && typeof qObj.changePct === 'number' && !isNaN(qObj.changePct)) ? qObj.changePct : null;
        const chgStr = chgVal !== null ? `${chgVal >= 0 ? '+' : ''}${chgVal.toFixed(2)}%` : '--%';
        const chgCls = chgVal !== null ? (chgVal >= 0 ? 'up' : 'down') : '';

        const row = document.createElement('div');
        row.className = `wl-item ${sym === activeSym ? 'active' : ''}`;
        row.dataset.sym = sym;
        const fs = iconTxt.length > 2 ? '8px' : (iconTxt.length > 1 ? '9px' : '10px');
        const flagCol = symFlags[sym] || '';
        row.innerHTML = `
          <div class="wl-left">
            <span class="wl-item-flag" data-flagsym="${escapeAlertHtml(sym)}" title="Cycle 7 Flag Colors" style="${flagCol ? 'background:' + escapeAlertHtml(flagCol) + ';border-color:' + escapeAlertHtml(flagCol) + ';' : ''}"></span>
            ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(sym, 20, iconTxt, iconBg) : `<span class="crypto-icon-badge" style="width:20px;height:20px;background:${iconBg};font-size:${fs};">${escapeAlertHtml(iconTxt)}</span>`}
            <div style="min-width:0;">
              <div class="wl-sym">${escapeAlertHtml(disp)}</div>
              <div class="wl-name">${escapeAlertHtml(subtitle)}</div>
            </div>
          </div>
          <div class="wl-right">
            <span class="wl-price">${priceStr}</span>
            <span class="wl-chg ${chgCls}">${chgStr}</span>
          </div>
          <button type="button" class="wl-del-btn" title="Remove from Watchlist">✕</button>
        `;

        row.addEventListener('click', (e) => {
          const flagEl = e.target.closest('.wl-item-flag');
          if (flagEl) {
            e.stopPropagation();
            const palette = ['', '#ef4444', '#f97316', '#eab308', '#10b981', '#3b82f6', '#a855f7', '#06b6d4'];
            app.watchlistFlags = app.watchlistFlags || {};
            const cur = app.watchlistFlags[sym] || '';
            const nxt = palette[(palette.indexOf(cur) + 1) % palette.length];
            if (nxt) app.watchlistFlags[sym] = nxt; else delete app.watchlistFlags[sym];
            try { localStorage.setItem('cp_wl_flags_v1', JSON.stringify(app.watchlistFlags)); } catch {}
            renderWatchlist();
            return;
          }
          if (e.target.closest('.wl-del-btn')) {
            e.stopPropagation();
            app.watchlist = (app.watchlist || []).filter(x => x !== sym);
            renderWatchlist();
            saveUserProfile();
            return;
          }
          const chart = app.charts[app.activeChartIndex] || app.charts[0];
          if (app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(sym)) {
            if (app.mode !== 'csv') setMode('csv');
            if (chart) {
              chart._userCustomSym = true;
              chart.setSymbol(sym);
            }
          } else {
            app.binanceCrypto = sym;
            if (app.mode !== 'market') {
              setMode('market');
            } else if (chart) {
              chart._userCustomSym = true;
              chart.symbol = sym;
              chart.updateHeaderSymbol(sym);
              loadMarketSymbol(sym, chart.timeframe || 15, chart.index);
              updateMarketTopbar(sym, null);
            }
          }
          renderWatchlist();
        });

        listEl.appendChild(row);
      });
    }

    async function refreshWatchlistQuotes() {
      const syms = Array.isArray(app.watchlist) ? app.watchlist : [];
      if (syms.length === 0) return;

      const cryptoSyms = syms.filter(s => isBinanceCryptoSymbol(s));
      const yahooSyms = syms.filter(s => !isBinanceCryptoSymbol(s) && !(app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(s)));

      const tasks = [];
      if (cryptoSyms.length > 0) {
        tasks.push(
          fetch('https://api.binance.com/api/v3/ticker/24hr?symbols=' + JSON.stringify(cryptoSyms))
            .then(r => r.ok ? r.json() : [])
            .then(arr => {
              if (Array.isArray(arr)) {
                arr.forEach(item => {
                  const p = parseFloat(item.lastPrice);
                  const chg = parseFloat(item.priceChangePercent);
                  if (!isNaN(p)) app.watchlistQuotes[item.symbol] = { price: p, changePct: chg };
                });
              }
            })
            .catch(() => { })
        );
      }

      if (yahooSyms.length > 0) {
        tasks.push(
          fetch('/api/yahoo/quotes?symbols=' + encodeURIComponent(yahooSyms.join(',')))
            .then(r => r.ok ? r.json() : [])
            .then(arr => {
              if (Array.isArray(arr)) {
                arr.forEach(item => {
                  if (item && item.price !== null && item.price !== undefined && !isNaN(item.price)) {
                    app.watchlistQuotes[item.symbol] = { price: item.price, changePct: item.changePct };
                  }
                });
              }
            })
            .catch(() => { })
        );
      }

      await Promise.all(tasks);
      renderWatchlist();
    }

    function toggleWatchlistPanel(forceState = null) {
      const next = (typeof forceState === 'boolean') ? forceState : !app.watchlistOpen;
      app.watchlistOpen = next;
      const panel = document.getElementById('watchlistPanel');
      const btn = document.getElementById('btnToggleWatchlist');
      if (panel) panel.classList.toggle('open', next);
      if (btn) btn.classList.toggle('active', next);
      renderWatchlist();
      if (next && app.mode !== 'home') {
        refreshWatchlistQuotes();
      }
      app.charts.forEach(ch => ch.resize());
      setTimeout(() => app.charts.forEach(ch => ch.resize()), 230);
      saveUserProfile();
    }

    function initWatchlistController() {
      const btnToggle = document.getElementById('btnToggleWatchlist');
      const btnClose = document.getElementById('btnWatchlistClose');
      const btnPin = document.getElementById('btnWatchlistPin');
      const tabsEl = document.getElementById('watchlistTabs');
      const searchEl = document.getElementById('watchlistSearchInput');

      if (btnToggle) btnToggle.addEventListener('click', () => toggleWatchlistPanel());
      if (btnClose) btnClose.addEventListener('click', () => toggleWatchlistPanel(false));

      if (btnPin) {
        btnPin.addEventListener('click', () => {
          const chart = app.charts[app.activeChartIndex];
          const sym = (chart && chart.symbol) ? chart.symbol : (app.mode === 'market' ? app.binanceCrypto : null);
          if (!sym) return;
          if (!Array.isArray(app.watchlist)) app.watchlist = [];
          const idx = app.watchlist.indexOf(sym);
          if (idx >= 0) app.watchlist.splice(idx, 1);
          else app.watchlist.unshift(sym);
          renderWatchlist();
          if (idx < 0) refreshWatchlistQuotes();
          saveUserProfile();
        });
      }

      if (tabsEl) {
        tabsEl.addEventListener('click', (e) => {
          const tab = e.target.closest('.wl-tab');
          if (!tab) return;
          tabsEl.querySelectorAll('.wl-tab').forEach(t => t.classList.remove('active'));
          tab.classList.add('active');
          app.watchlistTab = tab.dataset.cat || 'all';
          renderWatchlist();
        });
      }

      if (searchEl) {
        searchEl.addEventListener('input', () => renderWatchlist());
      }

      // Multi-Watchlists, Flags, Sort & Import/Export
      try { app.watchlistFlags = JSON.parse(localStorage.getItem('cp_wl_flags_v1') || '{}'); } catch { app.watchlistFlags = {}; }
      const WL_LISTS_KEY = 'cp_multi_watchlists_v1';
      let wlStore = {};
      try { wlStore = JSON.parse(localStorage.getItem(WL_LISTS_KEY) || '{}'); } catch {}
      if (!wlStore['Main Watchlist']) wlStore['Main Watchlist'] = Array.isArray(app.watchlist) ? app.watchlist.slice() : ['BTCUSDT', 'ETHUSDT', '^NSEI', 'RELIANCE.NS', 'NVDA'];
      let activeWlName = localStorage.getItem('cp_active_wl_name') || 'Main Watchlist';
      if (!wlStore[activeWlName]) activeWlName = 'Main Watchlist';
      const wlSelect = document.getElementById('wlListSelect');
      const syncWlSelect = () => {
        if (!wlSelect) return;
        wlSelect.innerHTML = Object.keys(wlStore).map(n => `<option value="${escapeAlertHtml(n)}" ${n === activeWlName ? 'selected' : ''}>${escapeAlertHtml(n)} (${wlStore[n].length})</option>`).join('');
      };
      syncWlSelect();
      if (wlSelect) wlSelect.addEventListener('change', () => {
        wlStore[activeWlName] = (app.watchlist || []).slice();
        activeWlName = wlSelect.value;
        app.watchlist = (wlStore[activeWlName] || []).slice();
        localStorage.setItem('cp_active_wl_name', activeWlName);
        localStorage.setItem(WL_LISTS_KEY, JSON.stringify(wlStore));
        renderWatchlist(); refreshWatchlistQuotes();
      });
      const btnWlNew = document.getElementById('btnWlNewList');
      if (btnWlNew) btnWlNew.addEventListener('click', () => {
        const name = prompt('New Watchlist Name:', 'Watchlist ' + (Object.keys(wlStore).length + 1));
        if (!name || wlStore[name.trim()]) return;
        wlStore[activeWlName] = (app.watchlist || []).slice();
        activeWlName = name.trim();
        wlStore[activeWlName] = ['BTCUSDT', 'AAPL'];
        app.watchlist = wlStore[activeWlName].slice();
        localStorage.setItem(WL_LISTS_KEY, JSON.stringify(wlStore));
        localStorage.setItem('cp_active_wl_name', activeWlName);
        syncWlSelect(); renderWatchlist(); refreshWatchlistQuotes();
      });
      const btnWlExport = document.getElementById('btnWlExport');
      if (btnWlExport) btnWlExport.addEventListener('click', () => {
        const csv = 'Symbol,Flag\n' + (app.watchlist || []).map(s => `${s},${(app.watchlistFlags && app.watchlistFlags[s]) || ''}`).join('\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = activeWlName + '.csv'; a.click();
      });
      const wlImpInput = document.getElementById('wlCsvImportInput');
      const btnWlImport = document.getElementById('btnWlImport');
      if (btnWlImport && wlImpInput) {
        btnWlImport.addEventListener('click', () => wlImpInput.click());
        wlImpInput.addEventListener('change', async (e) => {
          const f = e.target.files[0]; if (!f) return;
          const txt = await f.text();
          txt.split(/\r?\n/).forEach(line => {
            const sym = line.split(',')[0].trim().toUpperCase();
            if (sym && sym !== 'SYMBOL' && !app.watchlist.includes(sym)) app.watchlist.push(sym);
          });
          wlStore[activeWlName] = app.watchlist.slice();
          localStorage.setItem(WL_LISTS_KEY, JSON.stringify(wlStore));
          syncWlSelect(); renderWatchlist(); refreshWatchlistQuotes();
          e.target.value = '';
        });
      }
      document.querySelectorAll('#wlFlagFilter .wl-flag-dot').forEach(dot => {
        dot.addEventListener('click', () => {
          document.querySelectorAll('#wlFlagFilter .wl-flag-dot').forEach(d => d.classList.remove('active'));
          dot.classList.add('active');
          app.watchlistFlagFilter = dot.dataset.flag || 'all';
          renderWatchlist();
        });
      });
      const wlSortSel = document.getElementById('wlSortSelect');
      if (wlSortSel) wlSortSel.addEventListener('change', () => { app.watchlistSort = wlSortSel.value; renderWatchlist(); });

      renderWatchlist();
      setInterval(() => {
        if (app.mode !== 'home' && app.watchlistOpen) {
          refreshWatchlistQuotes();
        }
      }, 15000);
    }
