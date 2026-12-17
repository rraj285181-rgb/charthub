// Extracted from index.html: Multi-Asset Market Data Feed, Streaming & Dropdown Controller

    function tfToBinanceInterval(tf) {
      const val = Number(tf) || 15;
      if (val < 1) return '1s';
      const m = Math.max(1, Math.round(val));
      if (m === 43200) return '1M';
      if (m % 10080 === 0) return '1w';
      if (m % 1440 === 0) return '1d';
      if (m % 720 === 0) return '12h';
      if (m % 480 === 0) return '8h';
      if (m % 360 === 0) return '6h';
      if (m % 240 === 0) return '4h';
      if (m % 120 === 0) return '2h';
      if (m % 60 === 0) return '1h';
      if (m % 30 === 0) return '30m';
      if (m % 15 === 0) return '15m';
      if (m % 5 === 0) return '5m';
      if (m % 3 === 0) return '3m';
      return '1m';
    }

    function binanceIntervalToTf(interval) {
      if (interval === '1M') return 43200;
      if (interval === '1w') return 10080;
      if (interval === '1d') return 1440;
      if (interval === '1s') return 1 / 60;
      if (interval.endsWith('h')) return parseInt(interval, 10) * 60;
      if (interval.endsWith('m')) return parseInt(interval, 10);
      return 15;
    }

    function buildTickBarsFromTrades(trades, ticksPerBar = 100) {
      const n = Math.max(1, Math.round(Number(ticksPerBar) || 100));
      if (!Array.isArray(trades) || trades.length === 0) return [];
      const sorted = [...trades].sort((a, b) => (a.tsMs || 0) - (b.tsMs || 0));
      const bars = [];
      let prevTs = 0;
      for (let i = 0; i < sorted.length; i += n) {
        const chunk = sorted.slice(i, i + n);
        if (chunk.length === 0) continue;
        const o = chunk[0].price;
        const c = chunk[chunk.length - 1].price;
        let h = o, l = o, vol = 0;
        for (const t of chunk) {
          if (t.price > h) h = t.price;
          if (t.price < l) l = t.price;
          vol += (t.qty || 0);
        }
        let tsSec = Math.floor((chunk[0].tsMs || Date.now()) / 1000);
        if (tsSec <= prevTs) tsSec = prevTs + 1;
        prevTs = tsSec;
        bars.push([tsSec, o, h, l, c, vol]);
      }
      return bars;
    }

    function buildSyntheticTickBarsFromCandles(candles, ticksPerBar = 100) {
      if (!Array.isArray(candles) || candles.length === 0) return [];
      const n = Math.max(1, Math.round(Number(ticksPerBar) || 100));
      const groupCount = n >= 500 ? 3 : (n >= 100 ? 2 : 1);
      if (groupCount <= 1) return candles;
      const out = [];
      let prevTs = 0;
      for (let i = 0; i < candles.length; i += groupCount) {
        const chunk = candles.slice(i, i + groupCount);
        const o = chunk[0][1];
        const c = chunk[chunk.length - 1][4];
        let h = -Infinity, l = Infinity, vol = 0;
        chunk.forEach(k => { if (k[2] > h) h = k[2]; if (k[3] < l) l = k[3]; vol += (k[5] || 0); });
        let ts = chunk[0][0];
        if (ts <= prevTs) ts = prevTs + 1;
        prevTs = ts;
        out.push([ts, o, h, l, c, vol]);
      }
      return out;
    }

    let binanceWS = null;
    let binanceReconnectTimer = null;
    let yahooPollTimer = null;
    let activeMarketReqId = 0;

    function stopYahooPolling() {
      if (yahooPollTimer) {
        clearInterval(yahooPollTimer);
        yahooPollTimer = null;
      }
    }

    function tfToYahooParams(tf) {
      const val = Number(tf) || 15;
      if (val >= 10080) return { interval: '1wk', range: 'max', resampleTo: val === 10080 ? null : val };
      if (val >= 1440) return { interval: '1d', range: 'max', resampleTo: val === 1440 ? null : val };
      if (val >= 60) return { interval: '60m', range: '2y', resampleTo: val === 60 ? null : val };
      if (val >= 30 && Math.round(val) % 30 === 0) return { interval: '30m', range: '60d', resampleTo: val === 30 ? null : val };
      if (val >= 15 && Math.round(val) % 15 === 0) return { interval: '15m', range: '60d', resampleTo: val === 15 ? null : val };
      if (val >= 5 && Math.round(val) % 5 === 0) return { interval: '5m', range: '60d', resampleTo: val === 5 ? null : val };
      return { interval: '1m', range: '7d', resampleTo: val > 1 ? val : null };
    }

    async function fetchYahooChartCandlesRange(symbol, interval, range, prePost, p1 = null, p2 = null) {
      const histQ = (Number.isFinite(p1) && Number.isFinite(p2)) ? `&period1=${Math.floor(p1)}&period2=${Math.floor(p2)}` : `&range=${encodeURIComponent(range)}`;
      const resp = await fetch(`/api/yahoo/chart?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}${histQ}&includePrePost=${prePost}`);
      if (!resp.ok) throw new Error(`Yahoo HTTP ${resp.status}`);
      return await resp.json();
    }

    window.maybeLoadMoreChartHistory = async function(chart) {
      if (!chart || !chart.symbol || !chart.candles || chart.candles.length < 10) return;
      if (chart._histLoading || chart._noMoreHistory || chart.candles.length >= 35000) return;
      if (app.mode !== 'market' || (app.replay && app.replay.active)) return;
      if (typeof isMultiExchangeSymbol === 'function' && isMultiExchangeSymbol(chart.symbol)) return;

      const sym = chart.symbol;
      const tfMins = Number(chart.timeframe) || 15;
      const oldestTs = chart.candles[0][0];
      chart._histLoading = true;
      try {
        let older = [];
        if (isBinanceCryptoSymbol(sym)) {
          const interval = tfToBinanceInterval(tfMins);
          let marketType = 'spot';
          let apiSym = sym.toUpperCase().replace('/', '');
          if (apiSym.startsWith('BINANCE_USDM:')) { marketType = 'usdm'; apiSym = apiSym.slice(13); }
          else if (apiSym.startsWith('BINANCE_COINM:')) { marketType = 'coinm'; apiSym = apiSym.slice(14); }
          const lim = marketType === 'usdm' ? 1500 : 1000;
          const endMs = oldestTs * 1000 - 1;
          const directUrl = marketType === 'usdm'
            ? `https://fapi.binance.com/fapi/v1/klines?symbol=${encodeURIComponent(apiSym)}&interval=${interval}&limit=${lim}&endTime=${endMs}`
            : (marketType === 'coinm'
              ? `https://dapi.binance.com/dapi/v1/klines?symbol=${encodeURIComponent(apiSym)}&interval=${interval}&limit=${lim}&endTime=${endMs}`
              : `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(apiSym)}&interval=${interval}&limit=${lim}&endTime=${endMs}`);
          const proxyUrl = `/api/binance/klines?symbol=${encodeURIComponent(apiSym)}&interval=${interval}&limit=${lim}&market=${marketType}&endTime=${endMs}`;
          let raw = null;
          try { const r = await fetch(directUrl); if (r.ok) raw = await r.json(); } catch {}
          if (!Array.isArray(raw)) {
            const pr = await fetch(proxyUrl);
            if (pr.ok) raw = await pr.json();
          }
          if (Array.isArray(raw) && raw.length > 0) {
            older = raw.map(k => [Math.floor(k[0] / 1000), parseFloat(k[1]), parseFloat(k[2]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[5])]);
            if (tfMins < 1 && tfMins > 0.02) older = resampleData(older, tfMins);
          }
        } else {
          // Yahoo Finance supports ~28 days of 1m bars via 7-day period1/period2 windows
          if (tfMins < 5 && (Date.now() / 1000 - oldestTs) < 27 * 86400) {
            const p2 = oldestTs - 1;
            const p1 = p2 - 7 * 86400;
            const d = await fetchYahooChartCandlesRange(sym, '1m', '7d', 'true', p1, p2).catch(() => null);
            if (d && Array.isArray(d.candles)) older = d.candles.filter(c => c[0] < oldestTs);
          } else if (tfMins === 1) {
            // Once beyond ~28d Yahoo 1m limit, transition smoothly to 5m history for earlier dates? Wait — keep consistent timeframe cleanly and stop polling
            older = [];
          }
        }

        if (chart.symbol !== sym) return;
        older = (older || []).filter(c => c[0] < oldestTs);
        if (older.length > 0) {
          const merged = older.concat(chart.candles);
          chart.candles = merged;
          app.datasets[sym] = merged;
          if (chart.scrollOffset < 0) { /* negative right-shift keeps newest candle anchored; wait: if viewing left endIndex stays anchored automatically via scrollOffset! */ }
          chart.rebindDrawings();
          chart.render();
        } else {
          chart._noMoreHistory = true;
        }
      } catch {
      } finally {
        chart._histLoading = false;
      }
    };

    async function loadYahooKlines(symbol = 'EURUSD=X', tfMinutes = 15, chartIndex = 0, isSilentPoll = false) {
      const chart = app.charts[chartIndex];
      if (!chart) return;

      const reqId = isSilentPoll ? (chart.activeReqId || 0) : (chart.activeReqId = (chart.activeReqId || 0) + 1);
      const disp = formatDisplaySymbol(symbol);
      if (!isSilentPoll && chart.watermark) {
        chart.watermark.innerText = `Loading ${disp}...`;
      }

      try {
        const yp = tfToYahooParams(tfMinutes);
        const symUpper = String(symbol || '').toUpperCase();
        const forcePrePost = app.extendedHours || symUpper.endsWith('=F') || symUpper.endsWith('=X') || symUpper === 'XAUUSD' || symUpper === 'XAGUSD';
        const prePost = forcePrePost ? 'true' : 'false';
        const resp = await fetch(`/api/yahoo/chart?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(yp.interval)}&range=${encodeURIComponent(yp.range)}&includePrePost=${prePost}`);
        if (!resp.ok) throw new Error(`Yahoo HTTP ${resp.status}`);
        const data = await resp.json();
        if (!data || !Array.isArray(data.candles) || data.candles.length === 0) {
          throw new Error('Empty Yahoo dataset');
        }

        if (isSilentPoll && (app.mode !== 'market' || chart.symbol !== symbol || chart.timeframe !== tfMinutes)) return;
        if (!isSilentPoll && reqId !== chart.activeReqId) return;

        let candles = data.candles || [];
        if (chart.tickBarsMode && chart.tickBarsCount > 0) {
          candles = buildSyntheticTickBarsFromCandles(candles, chart.tickBarsCount);
          chart._curBarTickCount = 0;
        } else if (yp.resampleTo) {
          candles = resampleData(candles, yp.resampleTo);
        }
        if (isSilentPoll && chart.candles && chart.candles.length > 0 && chart.candles[0][0] < candles[0][0]) {
          const firstNewTs = candles[0][0];
          candles = chart.candles.filter(b => b[0] < firstNewTs).concat(candles);
        }
        if (!isSilentPoll) {
          chart._noMoreHistory = false;
          chart._histLoading = false;
        }

        const prevSymbol = chart.symbol;
        const prevScroll = chart.scrollOffset;
        app.datasets[symbol] = candles;
        if (!app.datasetNativeTimeframes) app.datasetNativeTimeframes = {};
        app.datasetNativeTimeframes[symbol] = tfMinutes;
        app.binanceCrypto = symbol;

        if (!isSilentPoll && prevSymbol && prevSymbol !== symbol && app.replay) {
          app.replay.currentTs = null;
          if (typeof pauseReplay === 'function') pauseReplay();
        }

        chart.symbol = symbol;
        chart.timeframe = tfMinutes;
        chart.corporateEvents = Array.isArray(data.events) ? data.events : [];
        chart.candles = candles;
        if (!isSilentPoll) chart.scrollOffset = chart.getDefaultRightShiftOffset();
        else chart.scrollOffset = prevScroll;
        chart.cellEl.classList.add('has-candles');

        if (chart.symbolSelect) {
          const hasOpt = Array.from(chart.symbolSelect.options).some(o => o.value === symbol);
          if (!hasOpt) {
            const opt = document.createElement('option');
            opt.value = symbol;
            opt.innerText = disp;
            chart.symbolSelect.appendChild(opt);
          }
          chart.symbolSelect.value = symbol;
        }
        if (chart.updateHeaderSymbol) chart.updateHeaderSymbol(symbol);
        if (chart.updateHeaderSymbol) chart.updateHeaderSymbol(symbol);
        if (chart.tfBadge) chart.tfBadge.innerText = chart.formatTFLabel();
        if (chart.watermark) chart.watermark.innerText = `${disp} ${chart.formatTFLabel()}`;

        if (!isSilentPoll) {
          loadDrawingsForChart(chart);
        }
        chart.rebindDrawings();
        chart.render();

        const latestCandle = candles[candles.length - 1];
        const normSym = (typeof normalizeAlertSymbol === 'function') ? normalizeAlertSymbol(symbol) : '';
        updateMarketTopbar(symbol, latestCandle);
        updateTopToolbarActiveChart();
        if (!isSilentPoll && typeof seedAlertPrevPrice === 'function' && latestCandle) {
          seedAlertPrevPrice(symbol, latestCandle[4]);
          const closedCandle = candles.length >= 2 ? candles[candles.length - 2] : latestCandle;
          if (typeof seedAlertPrevClosedPrice === 'function' && closedCandle) {
            seedAlertPrevClosedPrice(symbol, closedCandle[4], closedCandle[0]);
          }
          if (normSym) app.lastYahooBarTs[normSym] = latestCandle[0];
        }
        if (isSilentPoll && typeof evaluateAlertsForSymbol === 'function' && latestCandle && (!app.replay || !app.replay.active)) {
          const prevPolledTs = normSym ? app.lastYahooBarTs[normSym] : null;
          if (prevPolledTs && latestCandle[0] > prevPolledTs) {
            for (let ci = 0; ci < candles.length - 1; ci++) {
              const b = candles[ci];
              if (!app.alertPrevClosedTs[normSym] || b[0] > app.alertPrevClosedTs[normSym]) {
                if (b[0] >= prevPolledTs) {
                  evaluateAlertsForSymbol(symbol, b, false, null, true);
                }
              }
            }
          }
          evaluateAlertsForSymbol(symbol, latestCandle, false, null, false);
          if (normSym) app.lastYahooBarTs[normSym] = latestCandle[0];
        }

        const prevRef = data.previousClose || (candles.length >= 2 ? candles[candles.length - 2][4] : latestCandle[1]);
        const chgPct = (prevRef && latestCandle) ? ((latestCandle[4] - prevRef) / prevRef) * 100 : 0;
        app.watchlistQuotes[symbol] = { price: latestCandle[4], changePct: chgPct };

        if (!isSilentPoll) {
          if (typeof renderWatchlist === 'function') renderWatchlist();
          if (typeof saveUserProfile === 'function') saveUserProfile();
          stopYahooPolling();
          yahooPollTimer = setInterval(() => {
            if (app.mode === 'market' && chart.symbol === symbol) {
              loadYahooKlines(symbol, chart.timeframe || tfMinutes, chartIndex, true);
            }
          }, 3000);
        }
      } catch (err) {
        console.error('Failed to load Yahoo chart:', err);
        if (!isSilentPoll && chart.watermark) {
          chart.watermark.innerText = `Failed to load ${disp}`;
        }
      }
    }

    function loadMarketSymbol(symbol = 'BTCUSDT', tfMinutes = 15, chartIndex = 0) {
      updateMarketTopbar(symbol, null);
      const chart = app.charts[chartIndex];
      if (chart) {
        chart.symbol = symbol;
        chart.timeframe = tfMinutes;
        if (chart.tfBadge) chart.tfBadge.innerText = chart.formatTFLabel();
        chart.updateHeaderSymbol(symbol);
        if (!(chart.candles && chart.candles.length > 0 && chart.symbol === symbol && chart.timeframe === tfMinutes)) {
          chart.candles = (app.datasets && app.datasets[symbol] && app.datasets[symbol].length > 0) ? app.datasets[symbol] : [];
          if (!chart.candles.length) chart.cellEl.classList.remove('has-candles');
          const disp = formatDisplaySymbol(symbol);
          if (chart.watermark) chart.watermark.innerText = `Loading ${disp} ${chart.formatTFLabel()}...`;
        }
        if (chart.symbolSelect) {
          const hasOpt = Array.from(chart.symbolSelect.options).some(o => o.value === symbol);
          if (!hasOpt) {
            const opt = document.createElement('option');
            opt.value = symbol;
            opt.innerText = formatDisplaySymbol(symbol);
            chart.symbolSelect.appendChild(opt);
          }
          chart.symbolSelect.value = symbol;
        }
        chart.render();
      }
      if (typeof isMultiExchangeSymbol === 'function' && isMultiExchangeSymbol(symbol)) {
        stopYahooPolling();
        if (binanceWS) { try { binanceWS.close(); } catch (e) { } binanceWS = null; }
        clearTimeout(binanceReconnectTimer);
        return loadMultiExchangeKlines(symbol, tfToBinanceInterval(tfMinutes), chartIndex, false);
      }
      if (typeof stopMultiExchangePolling === 'function') stopMultiExchangePolling();
      if (isBinanceCryptoSymbol(symbol)) {
        stopYahooPolling();
        return loadBinanceKlines(symbol, tfToBinanceInterval(tfMinutes), chartIndex);
      }
      if (binanceWS) {
        try { binanceWS.close(); } catch (e) { }
        binanceWS = null;
      }
      clearTimeout(binanceReconnectTimer);
      return loadYahooKlines(symbol, tfMinutes, chartIndex, false);
    }

    async function loadBinanceKlines(symbol = 'BTCUSDT', interval = '15m', chartIndex = 0) {
      stopYahooPolling();
      symbol = symbol.toUpperCase().replace('/', '');
      const chart = app.charts[chartIndex];
      if (!chart) return;
      const reqId = (chart.activeReqId = (chart.activeReqId || 0) + 1);

      if (chart.watermark) chart.watermark.innerText = `Loading ${formatDisplaySymbol(symbol)} ${interval}...`;

      try {
        let binanceMarketType = 'spot';
        let apiSym = symbol;
        if (symbol.startsWith('BINANCE_USDM:')) {
          binanceMarketType = 'usdm';
          apiSym = symbol.slice('BINANCE_USDM:'.length);
        } else if (symbol.startsWith('BINANCE_COINM:')) {
          binanceMarketType = 'coinm';
          apiSym = symbol.slice('BINANCE_COINM:'.length);
        }

        let candles = [];
        const isTickMode = Boolean(chart.tickBarsMode && chart.tickBarsCount > 0);
        if (isTickMode) {
          if (chart.watermark) chart.watermark.innerText = `Loading ${formatDisplaySymbol(symbol)} ${chart.tickBarsCount}T...`;
          let rawTrades = [];
          const fetchTradesBatch = async (fromId = null) => {
            const fid = fromId ? `&fromId=${encodeURIComponent(fromId)}` : '';
            const directAggUrl = binanceMarketType === 'usdm'
              ? `https://fapi.binance.com/fapi/v1/aggTrades?symbol=${encodeURIComponent(apiSym)}&limit=1000${fid}`
              : (binanceMarketType === 'coinm'
                ? `https://dapi.binance.com/dapi/v1/aggTrades?symbol=${encodeURIComponent(apiSym)}&limit=1000${fid}`
                : `https://api.binance.com/api/v3/aggTrades?symbol=${encodeURIComponent(apiSym)}&limit=1000${fid}`);
            let batch = null;
            try {
              const r = await fetch(directAggUrl);
              if (r.ok) batch = await r.json();
            } catch {}
            if (!Array.isArray(batch)) {
              const pr = await fetch(`/api/binance/aggTrades?symbol=${encodeURIComponent(apiSym)}&limit=1000&market=${binanceMarketType}${fid}`);
              if (pr.ok) batch = await pr.json();
            }
            return Array.isArray(batch) ? batch : [];
          };
          const b1 = await fetchTradesBatch();
          if (reqId !== chart.activeReqId) return;
          if (b1.length > 0 && Number.isFinite(Number(b1[0].a)) && Number(b1[0].a) > 1000) {
            const prevFrom = Math.max(0, Number(b1[0].a) - 1000);
            const b0 = await fetchTradesBatch(prevFrom).catch(() => []);
            if (reqId !== chart.activeReqId) return;
            rawTrades = [...b0.filter(t => Number(t.a) < Number(b1[0].a)), ...b1];
          } else {
            rawTrades = b1;
          }
          const normalizedTrades = rawTrades.map(t => ({
            tsMs: Number(t.T),
            price: parseFloat(t.p),
            qty: parseFloat(t.q) || 0
          })).filter(t => Number.isFinite(t.tsMs) && Number.isFinite(t.price) && t.price > 0);
          candles = buildTickBarsFromTrades(normalizedTrades, chart.tickBarsCount);
          chart._curBarTickCount = normalizedTrades.length % chart.tickBarsCount;
          if (candles.length === 0) throw new Error('No live aggTrades received for tick bars');
        } else {
          let rawKlines = null;
          const reqInterval = (interval === '1s' && binanceMarketType !== 'spot') ? '1m' : interval;
          const fetchLim = binanceMarketType === 'usdm' ? 1500 : 1000;
          const directKlinesUrl = binanceMarketType === 'usdm'
            ? `https://fapi.binance.com/fapi/v1/klines?symbol=${encodeURIComponent(apiSym)}&interval=${reqInterval}&limit=${fetchLim}`
            : (binanceMarketType === 'coinm'
              ? `https://dapi.binance.com/dapi/v1/klines?symbol=${encodeURIComponent(apiSym)}&interval=${reqInterval}&limit=${fetchLim}`
              : `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(apiSym)}&interval=${reqInterval}&limit=${fetchLim}`);
          const proxyKlinesUrl = `/api/binance/klines?symbol=${encodeURIComponent(apiSym)}&interval=${reqInterval}&limit=${fetchLim}&market=${binanceMarketType}`;

          try {
            const resp = await fetch(directKlinesUrl);
            if (resp.ok) rawKlines = await resp.json();
          } catch (err) {
            console.warn('[Binance API] Direct fetch failed, trying local proxy...', err);
          }

          if (!rawKlines || !Array.isArray(rawKlines)) {
            const proxyResp = await fetch(proxyKlinesUrl);
            if (proxyResp.ok) rawKlines = await proxyResp.json();
          }

          if (reqId !== chart.activeReqId) return;

          if (!rawKlines || !Array.isArray(rawKlines) || rawKlines.length === 0) {
            throw new Error('No klines data received from Binance');
          }

          candles = rawKlines.map(k => [
            Math.floor(k[0] / 1000),
            parseFloat(k[1]),
            parseFloat(k[2]),
            parseFloat(k[3]),
            parseFloat(k[4]),
            parseFloat(k[5])
          ]);
        }

        const prevSymbol = chart.symbol;
        app.datasets[symbol] = candles;
        if (!app.datasetNativeTimeframes) app.datasetNativeTimeframes = {};
        app.datasetNativeTimeframes[symbol] = binanceIntervalToTf(interval);
        app.binanceCrypto = symbol;

        if (prevSymbol && prevSymbol !== symbol && app.replay) {
          app.replay.currentTs = null;
          if (typeof pauseReplay === 'function') pauseReplay();
        }

        let finalCandles = candles;
        const requestedTf = chart.timeframe;
        if (!isTickMode && requestedTf && Math.abs(requestedTf - binanceIntervalToTf(interval)) > 0.002) {
          finalCandles = resampleData(candles, requestedTf);
        }
        chart.symbol = symbol;
        chart.timeframe = requestedTf || binanceIntervalToTf(interval);
        chart.candles = finalCandles;
        chart._noMoreHistory = false;
        chart._histLoading = false;
        chart.scrollOffset = chart.getDefaultRightShiftOffset();
        chart.cellEl.classList.add('has-candles');
        const disp = formatDisplaySymbol(symbol);
        if (chart.symbolSelect) {
          const hasOpt = Array.from(chart.symbolSelect.options).some(o => o.value === symbol);
          if (!hasOpt) {
            const opt = document.createElement('option');
            opt.value = symbol;
            opt.innerText = disp;
            chart.symbolSelect.appendChild(opt);
          }
          chart.symbolSelect.value = symbol;
        }
        if (chart.tfBadge) chart.tfBadge.innerText = chart.formatTFLabel();
        if (chart.watermark) chart.watermark.innerText = `${disp} ${chart.formatTFLabel()}`;
        loadDrawingsForChart(chart);
        chart.rebindDrawings();
        chart.render();

        updateMarketTopbar(symbol, candles[candles.length - 1]);
        updateTopToolbarActiveChart();
        if (typeof seedAlertPrevPrice === 'function' && candles.length > 0) {
          seedAlertPrevPrice(symbol, candles[candles.length - 1][4]);
          const closedCandle = candles.length >= 2 ? candles[candles.length - 2] : candles[candles.length - 1];
          if (typeof seedAlertPrevClosedPrice === 'function' && closedCandle) {
            seedAlertPrevClosedPrice(symbol, closedCandle[4], closedCandle[0]);
          }
        }
        if (typeof renderWatchlist === 'function') renderWatchlist();
        if (typeof saveUserProfile === 'function') saveUserProfile();

        // Connect WebSocket for real-time live tick stream
        connectBinanceWebSocket(symbol, interval, chartIndex);
      } catch (err) {
        console.error('Failed to load Binance candles:', err);
        if (chart.watermark) chart.watermark.innerText = `Failed to load ${formatDisplaySymbol(symbol)}`;
      }
    }

    function connectBinanceWebSocket(symbol, interval, chartIndex = 0) {
      if (binanceWS) {
        try { binanceWS.close(); } catch (e) { }
        binanceWS = null;
      }
      clearTimeout(binanceReconnectTimer);

      const rawWsSym = String(symbol || 'BTCUSDT').toUpperCase().replace('/', '');
      let wsBase = 'wss://stream.binance.com:9443/ws/';
      let wsSym = rawWsSym.toLowerCase();
      if (rawWsSym.startsWith('BINANCE_USDM:')) {
        wsBase = 'wss://fstream.binance.com/ws/';
        wsSym = rawWsSym.slice('BINANCE_USDM:'.length).toLowerCase();
      } else if (rawWsSym.startsWith('BINANCE_COINM:')) {
        wsBase = 'wss://dstream.binance.com/ws/';
        wsSym = rawWsSym.slice('BINANCE_COINM:'.length).toLowerCase();
      }
      const chartRef = app.charts[chartIndex];
      if (chartRef && typeof syncFootprintStream === 'function') {
        syncFootprintStream(chartRef);
      }
      const useTickWs = Boolean(chartRef && chartRef.tickBarsMode && chartRef.tickBarsCount > 0);
      const wsInterval = (interval === '1s' && rawWsSym.startsWith('BINANCE_')) ? '1m' : interval;
      const wsUrl = useTickWs
        ? `${wsBase}${wsSym}@aggTrade`
        : `${wsBase}${wsSym}@kline_${wsInterval}`;

      try {
        binanceWS = new WebSocket(wsUrl);

        binanceWS.onopen = () => { };

        binanceWS.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            const chart = app.charts[chartIndex];
            if (!chart || !chart.candles || chart.candles.length === 0) return;

            if (msg && msg.e === 'aggTrade' && chart.tickBarsMode && chart.tickBarsCount > 0) {
              const px = parseFloat(msg.p);
              const qty = parseFloat(msg.q) || 0;
              if (!Number.isFinite(px) || px <= 0) return;
              const rawTs = Math.floor((Number(msg.T) || Date.now()) / 1000);
              const nTicks = Math.max(1, Number(chart.tickBarsCount) || 100);
              let last = chart.candles[chart.candles.length - 1];
              let rolledClosedBar = null;
              chart._curBarTickCount = (chart._curBarTickCount || 0) + 1;
              if (chart._curBarTickCount > nTicks || !last) {
                rolledClosedBar = last ? last.slice() : null;
                const nextTs = last ? Math.max(last[0] + 1, rawTs) : rawTs;
                last = [nextTs, px, px, px, px, qty];
                chart.candles.push(last);
                if (chart.candles.length > 40000) chart.candles.shift();
                chart._curBarTickCount = 1;
              } else {
                last[2] = Math.max(last[2], px);
                last[3] = Math.min(last[3], px);
                last[4] = px;
                last[5] = (last[5] || 0) + qty;
              }
              if (chart.indicators && chart.indicators.footprint && typeof recordFootprintTick === 'function') {
                recordFootprintTick(chart, rawTs, px, qty, !!msg.m);
              }
              if (!app.replay || !app.replay.active) {
                updateMarketTopbar(chart.symbol, last);
                if (typeof evaluateAlertsForSymbol === 'function') {
                  if (rolledClosedBar) evaluateAlertsForSymbol(chart.symbol, rolledClosedBar, false, null, true);
                  evaluateAlertsForSymbol(chart.symbol, last, false, null, false);
                }
                chart.render();
              }
              return;
            }

            if (msg && msg.k) {
              const k = msg.k;
              const rawTs = Math.floor(k.t / 1000);
              const stepSec = Math.max(1, Math.round((Number(chart.timeframe) || 1) * 60));
              const ts = Math.floor(rawTs / stepSec) * stepSec;
              const open = parseFloat(k.o);
              const high = parseFloat(k.h);
              const low = parseFloat(k.l);
              const close = parseFloat(k.c);
              const vol = parseFloat(k.v);

              let liveCandle = [ts, open, high, low, close, vol];
              const isClosed = !!k.x;
              const last = chart.candles[chart.candles.length - 1];
              let rolledClosedBar = null;
              const nativeSec = Math.max(1, Math.round(binanceIntervalToTf(wsInterval) * 60));
              if (last && last[0] === ts) {
                if (stepSec > nativeSec) {
                  last[2] = Math.max(last[2], high);
                  last[3] = Math.min(last[3], low);
                  last[4] = close;
                  if (k.x) last[5] = (last[5] || 0) + vol;
                  liveCandle = last;
                } else {
                  last[1] = open;
                  last[2] = high;
                  last[3] = low;
                  last[4] = close;
                  last[5] = vol;
                }
              } else if (last && ts > last[0]) {
                const normW = (typeof normalizeAlertSymbol === 'function') ? normalizeAlertSymbol(chart.symbol) : '';
                if (!normW || app.alertPrevClosedTs[normW] !== last[0]) {
                  rolledClosedBar = last.slice();
                }
                chart.candles.push(liveCandle);
                if (chart.candles.length > 40000) chart.candles.shift();
              }

              if (!app.replay || !app.replay.active) {
                updateMarketTopbar(chart.symbol, liveCandle);
                if (typeof evaluateAlertsForSymbol === 'function') {
                  if (rolledClosedBar) {
                    evaluateAlertsForSymbol(chart.symbol, rolledClosedBar, false, null, true);
                  }
                  evaluateAlertsForSymbol(chart.symbol, liveCandle, false, null, isClosed && stepSec <= nativeSec);
                }
                chart.render();
              }
            }
          } catch (err) {
            console.warn('[Binance WS] Parse error:', err);
          }
        };

        binanceWS.onerror = (err) => {
          console.warn('[Binance WS] WebSocket error:', err);
        };

        binanceWS.onclose = () => {
          if (app.mode === 'market') {
            binanceReconnectTimer = setTimeout(() => {
              connectBinanceWebSocket(symbol, interval, chartIndex);
            }, 3000);
          }
        };
      } catch (err) {
        console.error('Failed to create Binance WebSocket:', err);
      }
    }

    function updateMarketTopbar(symbol, candle = null) {
      if (!symbol) return;
      const priceEl = document.getElementById('marketCurrentPrice');
      const chgEl = document.getElementById('marketPriceChange');
      const symEl = document.getElementById('marketActiveSymbolText');
      const badgeIcon = document.getElementById('cryptoBadgeIcon');

      const found = getMarketMeta(symbol);
      const disp = formatDisplaySymbol(symbol);
      const fallbackIcon = (disp || String(symbol || '')).replace(/[^A-Z0-9]/gi, '').slice(0, 3) || 'M';
      const iconTxt = (found && found.icon) ? String(found.icon) : fallbackIcon;
      const iconBg = (found && found.color) ? found.color : '#2962ff';

      if (symEl) symEl.innerText = disp;
      if (typeof updateChartProductsPill === 'function') updateChartProductsPill(symbol);
      if (badgeIcon) {
        const iconHtml = (typeof renderMarketIconHtml === 'function')
          ? renderMarketIconHtml(symbol, 20, iconTxt, iconBg)
          : '';
        if (iconHtml) {
          badgeIcon.innerHTML = iconHtml;
          badgeIcon.style.background = 'transparent';
          badgeIcon.style.padding = '0';
          badgeIcon.style.border = 'none';
          badgeIcon.style.display = 'inline-flex';
          badgeIcon.style.alignItems = 'center';
          badgeIcon.style.justifyContent = 'center';
        } else {
          badgeIcon.innerText = iconTxt;
          badgeIcon.style.background = iconBg;
          badgeIcon.style.fontSize = iconTxt.length > 2 ? '8px' : (iconTxt.length > 1 ? '9px' : '11px');
        }
      }

      if (candle) {
        if (typeof window.__syncQuickTradePrices === 'function') {
          window.__syncQuickTradePrices(symbol, candle[4]);
        }
        if (typeof window.__checkLivePaperSlTp === 'function') {
          window.__checkLivePaperSlTp(symbol, candle);
        }
        if (priceEl) {
          priceEl.innerText = formatPrice(candle[4], symbol);
          const isUp = candle[4] >= candle[1];
          priceEl.style.color = isUp ? '#089981' : '#f23645';
        }
        if (chgEl) {
          const qObj = (app.watchlistQuotes && app.watchlistQuotes[symbol]);
          let pct = (qObj && typeof qObj.changePct === 'number') ? qObj.changePct : null;
          if (pct === null && app.charts && app.charts[0] && app.charts[0].candles && app.charts[0].candles.length > 1) {
            const first = app.charts[0].candles[0];
            const diff = candle[4] - first[1];
            pct = first[1] ? ((diff / first[1]) * 100) : 0;
          } else if (pct === null) {
            const diff = candle[4] - candle[1];
            pct = candle[1] ? ((diff / candle[1]) * 100) : 0;
          }
          const isPos = pct >= 0;
          chgEl.innerText = `${isPos ? '+' : ''}${Number(pct).toFixed(2)}%`;
          chgEl.className = `price-change-pill ${isPos ? 'up' : 'down'}`;
        }
      } else {
        const qObj = (app.watchlistQuotes && app.watchlistQuotes[symbol]);
        if (qObj && typeof qObj.price === 'number' && !isNaN(qObj.price)) {
          if (priceEl) {
            priceEl.innerText = formatPrice(qObj.price, symbol);
            const isUp = typeof qObj.changePct === 'number' ? qObj.changePct >= 0 : true;
            priceEl.style.color = isUp ? '#089981' : '#f23645';
          }
          if (chgEl) {
            const chg = typeof qObj.changePct === 'number' ? qObj.changePct : 0;
            chgEl.innerText = `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%`;
            chgEl.className = `price-change-pill ${chg >= 0 ? 'up' : 'down'}`;
          }
        } else {
          if (priceEl) {
            priceEl.innerText = '--';
            priceEl.style.color = '#787b86';
          }
          if (chgEl) {
            chgEl.innerText = '--%';
            chgEl.className = 'price-change-pill';
          }
        }
      }
    }

    const flyoutSearchTimers = {};
    let cryptoDropdownSearchTimer = null;

    async function fetchYahooSearchCached(rawQuery) {
      const q = String(rawQuery || '').trim();
      if (q.length < 2) return [];
      const key = q.toUpperCase();
      const cached = yahooSearchCache.get(key);
      if (cached && (Date.now() - cached.ts) < 300000) return cached.items;
      try {
        const res = await fetch('/api/yahoo/search?q=' + encodeURIComponent(q));
        const items = raw.map(mapYahooSearchQuote).filter(Boolean);
        yahooSearchCache.set(key, { ts: Date.now(), items });
        if (yahooSearchCache.size > 200) {
          yahooSearchCache.delete(yahooSearchCache.keys().next().value);
        }
        return items;
      } catch (e) {
        return [];
      }
    }

    function formatCompactQuoteTag(sym, fallbackTag, tagStyle) {
      const qObj = app.watchlistQuotes[sym];
      if (qObj && typeof qObj.price === 'number' && !isNaN(qObj.price)) {
        const uInfo = getMarketUnitInfo(sym);
        const chg = typeof qObj.changePct === 'number' && !isNaN(qObj.changePct) ? qObj.changePct : null;
        const chgColor = chg === null ? '#787b86' : (chg >= 0 ? '#089981' : '#f23645');
        const chgStr = chg === null ? '' : ` <span style="color:${chgColor};font-weight:700;">${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%</span>`;
        const suffix = uInfo.unit === '%' ? '%' : '';
        return `<span style="font-size:10px;color:#d1d4dc;font-variant-numeric:tabular-nums;">${escapeAlertHtml(uInfo.prefix + formatPrice(qObj.price, sym) + suffix)}</span>${chgStr}`;
      }
      return `<span class="flyout-coin-tag" ${tagStyle ? `style="${tagStyle}"` : ''}>${escapeAlertHtml(fallbackTag)}</span>`;
    }

    function getMergedBinanceCatalog() {
      const seen = new Set();
      const out = [];
      BINANCE_CRYPTO_LIST.forEach(c => {
        seen.add(c.symbol);
        out.push({
          ...c,
          display: c.display || c.symbol.replace('USDT', '/USDT'),
          group: 'crypto'
        });
      });
      if (Array.isArray(dynamicBinanceList)) {
        dynamicBinanceList.forEach(dc => {
          if (!dc || !dc.symbol || seen.has(dc.symbol)) return;
          seen.add(dc.symbol);
          out.push({
            ...dc,
            display: dc.symbol.replace('USDT', '/USDT'),
            group: 'crypto'
          });
        });
      }
      return out;
    }

    function renderFlyoutCryptos(filter = '') {
      const listEl = document.getElementById('flyoutCryptoList');
      if (!listEl) return;
      const q = filter.trim().toUpperCase();
      const allCryptos = getMergedBinanceCatalog();
      const curatedSet = new Set(BINANCE_CRYPTO_LIST.map(x => x.symbol));
      const matched = q
        ? allCryptos.filter(c =>
          c.symbol.includes(q) ||
          (c.display || '').toUpperCase().includes(q) ||
          String(c.name || '').toUpperCase().includes(q) ||
          String(c.category || '').toUpperCase().includes(q)
        )
        : allCryptos;

      const slice = matched.slice(0, 120);
      listEl.innerHTML = '';
      if (slice.length === 0) {
        listEl.innerHTML = '<div style="padding: 12px; font-size: 11px; color: var(--tv-muted); text-align: center;">No crypto coins match</div>';
        return;
      }

      let lastSec = '';
      slice.forEach(c => {
        if (!q) {
          const sec = curatedSet.has(c.symbol) ? 'Curated Majors & DeFi' : 'Live Binance Spot (Top Volume)';
          if (sec !== lastSec) {
            lastSec = sec;
            const secEl = document.createElement('div');
            secEl.className = 'flyout-sec-hdr';
            secEl.textContent = sec;
            listEl.appendChild(secEl);
          }
        }
        const row = document.createElement('div');
        row.className = `flyout-coin-row ${c.symbol === app.binanceCrypto ? 'active' : ''}`;
        const iconTxt = String(c.icon || c.symbol.slice(0, 3));
        const fs = iconTxt.length > 2 ? '8px' : (iconTxt.length > 1 ? '9px' : '11px');
        row.innerHTML = `
          <div class="flyout-coin-left">
            ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(c.symbol, 22, iconTxt, c.color || '#2962ff') : `<span class="crypto-icon-badge" style="background: ${c.color || '#2962ff'}; font-size: ${fs};">${escapeAlertHtml(iconTxt)}</span>`}
            <div>
              <div class="flyout-coin-sym">${escapeAlertHtml(c.display || c.symbol.replace('USDT', '/USDT'))}</div>
              <div class="flyout-coin-name">${escapeAlertHtml(c.name)}</div>
            </div>
          </div>
          <div class="flyout-coin-right">
            ${formatCompactQuoteTag(c.symbol, c.category || 'Spot', '')}
          </div>
        `;
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          registerDynamicMarketAsset(c);
          app.binanceCrypto = c.symbol;
          setMode('market');
          closeMarketMenu();
        });
        listEl.appendChild(row);
      });

      if (matched.length > slice.length) {
        const more = document.createElement('div');
        more.style.cssText = 'padding: 6px 8px; font-size: 10px; color: #787b86; text-align: center;';
        more.textContent = `Showing top ${slice.length} of ${matched.length} USDT pairs — type to filter all coins`;
        listEl.appendChild(more);
      }
    }

    function renderFlyoutAssetList({ listId, searchId, items, filter = '', emptyText = 'No instruments match', tagStyleFn = null, groupFilter = null, groupBySector = false }) {
      const listEl = document.getElementById(listId);
      if (!listEl) return;
      const q = filter.trim().toUpperCase();
      const filtered = items.filter(item =>
        item.symbol.toUpperCase().includes(q) ||
        (item.display || '').toUpperCase().includes(q) ||
        String(item.name || '').toUpperCase().includes(q) ||
        String(item.category || '').toUpperCase().includes(q) ||
        String(item.sector || '').toUpperCase().includes(q)
      );

      listEl.innerHTML = '';
      const appendRow = (item, isDynamic = false) => {
        const row = document.createElement('div');
        row.className = `flyout-coin-row ${item.symbol === app.binanceCrypto ? 'active' : ''}`;
        const tStyle = tagStyleFn ? tagStyleFn(item) : '';
        const iconTxt = String(item.icon || item.symbol.slice(0, 3));
        const fs = iconTxt.length > 2 ? '8px' : (iconTxt.length > 1 ? '9px' : '10px');
        row.innerHTML = `
          <div class="flyout-coin-left">
            ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(item.symbol, 22, iconTxt, item.color || '#2962ff') : `<span class="crypto-icon-badge" style="background: ${item.color || '#2962ff'}; font-size: ${fs};">${escapeAlertHtml(iconTxt)}</span>`}
            <div>
              <div class="flyout-coin-sym">${escapeAlertHtml(item.display || item.symbol)}</div>
              <div class="flyout-coin-name">${escapeAlertHtml(item.name)}</div>
            </div>
          </div>
          <div class="flyout-coin-right">
            ${isDynamic
            ? `<span class="flyout-coin-tag" ${tStyle ? `style="${tStyle}"` : ''}>${escapeAlertHtml(item.category || 'Global')}</span>`
            : formatCompactQuoteTag(item.symbol, item.category || 'Market', tStyle)}
          </div>
        `;
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          registerDynamicMarketAsset(item);
          app.binanceCrypto = item.symbol;
          setMode('market');
          closeMarketMenu();
        });
        listEl.appendChild(row);
      };

      if (filtered.length > 0) {
        let lastSec = '';
        filtered.slice(0, 120).forEach(it => {
          if (!q && groupBySector) {
            const sec = it.sector || it.category || '';
            if (sec && sec !== lastSec) {
              lastSec = sec;
              const secEl = document.createElement('div');
              secEl.className = 'flyout-sec-hdr';
              secEl.textContent = sec;
              listEl.appendChild(secEl);
            }
          }
          appendRow(it, false);
        });
      } else if (q.length < 2) {
        listEl.innerHTML = `<div style="padding: 12px; font-size: 11px; color: var(--tv-muted); text-align: center;">${escapeAlertHtml(emptyText)}</div>`;
      }

      if (q.length >= 2) {
        clearTimeout(flyoutSearchTimers[listId]);
        flyoutSearchTimers[listId] = setTimeout(async () => {
          const inp = searchId ? document.getElementById(searchId) : null;
          if (inp && inp.value.trim().toUpperCase() !== q) return;
          const remote = await fetchYahooSearchCached(filter.trim());
          if (inp && inp.value.trim().toUpperCase() !== q) return;
          const existingSyms = new Set(filtered.map(x => x.symbol.toUpperCase()));
          const extra = remote.filter(r => {
            if (existingSyms.has(r.symbol.toUpperCase())) return false;
            if (!groupFilter) return true;
            return groupFilter(r);
          }).slice(0, 10);

          if (extra.length > 0) {
            if (filtered.length === 0) listEl.innerHTML = '';
            const hdr = document.createElement('div');
            hdr.className = 'search-section-hdr';
            hdr.textContent = 'Global Exchange Matches (Live)';
            listEl.appendChild(hdr);
            extra.forEach(it => appendRow(it, true));
          } else if (filtered.length === 0) {
            listEl.innerHTML = `<div style="padding: 12px; font-size: 11px; color: var(--tv-muted); text-align: center;">${escapeAlertHtml(emptyText)}</div>`;
          }
        }, 220);
      }
    }

    function renderFlyoutForex(filter = '') {
      renderFlyoutAssetList({
        listId: 'flyoutForexList',
        searchId: 'flyoutForexSearch',
        items: FOREX_LIST.filter(f => f.category !== 'Commodity'),
        filter,
        emptyText: 'No forex pairs match',
        groupBySector: true,
        tagStyleFn: () => 'background: rgba(56, 189, 248, 0.15); color: #38bdf8;',
        groupFilter: r => r.group === 'forex'
      });
    }

    function renderFlyoutIndia(filter = '') {
      renderFlyoutAssetList({
        listId: 'flyoutIndiaList',
        searchId: 'flyoutIndiaSearch',
        items: INDIA_STOCKS_LIST.filter(s => s.category === 'NSE'),
        filter,
        emptyText: 'No NSE stocks match',
        groupBySector: true,
        tagStyleFn: () => 'background: rgba(34, 197, 94, 0.15); color: #4ade80;',
        groupFilter: r => (r.group === 'india' || String(r.symbol).toUpperCase().endsWith('.NS') || String(r.symbol).toUpperCase().endsWith('.BO')) && r.group !== 'etfs' && r.group !== 'indices'
      });
    }

    function renderFlyoutUsStocks(filter = '') {
      renderFlyoutAssetList({
        listId: 'flyoutUsList',
        searchId: 'flyoutUsSearch',
        items: US_STOCKS_LIST,
        filter,
        emptyText: 'No US stocks match',
        groupBySector: true,
        tagStyleFn: () => 'background: rgba(59, 130, 246, 0.16); color: #60a5fa;',
        groupFilter: r => r.group === 'us'
      });
    }

    function renderFlyoutWorldStocks(filter = '') {
      renderFlyoutAssetList({
        listId: 'flyoutWorldList',
        searchId: 'flyoutWorldSearch',
        items: WORLD_STOCKS_LIST,
        filter,
        emptyText: 'No world stocks match',
        groupBySector: true,
        tagStyleFn: () => 'background: rgba(14, 165, 233, 0.16); color: #38bdf8;',
        groupFilter: r => r.group === 'world'
      });
    }

    function renderFlyoutEtfs(filter = '') {
      renderFlyoutAssetList({
        listId: 'flyoutEtfsList',
        searchId: 'flyoutEtfsSearch',
        items: ETFS_LIST,
        filter,
        emptyText: 'No ETFs match',
        groupBySector: true,
        tagStyleFn: () => 'background: rgba(168, 85, 247, 0.16); color: #c084fc;',
        groupFilter: r => r.group === 'etfs' || r.quoteType === 'ETF'
      });
    }

    function renderFlyoutIndices(filter = '') {
      renderFlyoutAssetList({
        listId: 'flyoutIndicesList',
        searchId: 'flyoutIndicesSearch',
        items: GLOBAL_INDICES_LIST,
        filter,
        emptyText: 'No world indices match',
        groupBySector: true,
        tagStyleFn: () => 'background: rgba(168, 85, 247, 0.16); color: #c084fc;',
        groupFilter: r => (r.group === 'indices' || r.quoteType === 'INDEX') && r.group !== 'bonds'
      });
    }

    function renderFlyoutCommodities(filter = '') {
      renderFlyoutAssetList({
        listId: 'flyoutCommoditiesList',
        searchId: 'flyoutCommoditiesSearch',
        items: COMMODITIES_LIST,
        filter,
        emptyText: 'No commodities match',
        groupBySector: true,
        tagStyleFn: () => 'background: rgba(234, 179, 8, 0.16); color: #facc15;',
        groupFilter: r => r.group === 'commodities'
      });
    }

    function renderFlyoutFutures(filter = '') {
      renderFlyoutAssetList({
        listId: 'flyoutFuturesList',
        searchId: 'flyoutFuturesSearch',
        items: FUTURES_LIST,
        filter,
        emptyText: 'No futures contracts match',
        groupBySector: true,
        tagStyleFn: () => 'background: rgba(245, 158, 11, 0.16); color: #fb923c;',
        groupFilter: r => r.group === 'futures'
      });
    }

    function renderFlyoutBonds(filter = '') {
      renderFlyoutAssetList({
        listId: 'flyoutBondsList',
        searchId: 'flyoutBondsSearch',
        items: BONDS_LIST,
        filter,
        emptyText: 'No bonds or yields match',
        groupBySector: true,
        tagStyleFn: b => b.category === 'Yield'
          ? 'background: rgba(20, 184, 166, 0.16); color: #2dd4bf;'
          : 'background: rgba(59, 130, 246, 0.16); color: #60a5fa;',
        groupFilter: r => r.group === 'bonds'
      });
    }

    function closeMarketMenu() {
      const wrap = document.getElementById('marketNavWrapper');
      if (wrap) {
        wrap.classList.remove('open');
        wrap.querySelectorAll('.market-cat-item').forEach(it => it.classList.remove('open'));
      }
    }

    function closeBrokerMenu() {
      const wrap = document.getElementById('brokerNavWrapper');
      if (wrap) {
        wrap.classList.remove('open');
        wrap.querySelectorAll('.market-cat-item').forEach(it => it.classList.remove('open'));
      }
    }

    let brokerToastTimer = null;
    function showBrokerToast(text) {
      const toast = document.getElementById('brokerToast');
      const txtEl = document.getElementById('brokerToastText');
      if (!toast || !txtEl) return;
      txtEl.textContent = text;
      toast.classList.add('visible');
      clearTimeout(brokerToastTimer);
      brokerToastTimer = setTimeout(() => {
        toast.classList.remove('visible');
      }, 3000);
    }

    function updateBrokerSelectionUI() {
      const btn = document.getElementById('btnNavBroker');
      const bar = document.getElementById('brokerStatusBar');
      const barTxt = document.getElementById('brokerStatusText');
      const selected = app.selectedBroker;

      if (btn) {
        btn.classList.toggle('has-broker', !!selected);
        btn.title = selected
          ? `Active Broker: ${selected.name} (${selected.category})`
          : 'Broker: Crypto, Forex & Indian Brokers';
      }
      if (bar && barTxt) {
        bar.classList.toggle('visible', !!selected);
        barTxt.textContent = selected ? `Active: ${selected.name}` : 'Active: --';
      }

      renderFlyoutBrokerCrypto(document.getElementById('flyoutBrokerCryptoSearch')?.value || '');
      renderFlyoutBrokerForex(document.getElementById('flyoutBrokerForexSearch')?.value || '');
      renderFlyoutBrokerIndia(document.getElementById('flyoutBrokerIndiaSearch')?.value || '');
    }

    function selectBroker(broker) {
      if (!broker) return;
      app.selectedBroker = broker;
      updateBrokerSelectionUI();
      closeBrokerMenu();
      showBrokerToast(`Broker selected: ${broker.name} (${broker.tag})`);
      if (typeof saveUserProfile === 'function') saveUserProfile();
    }

    function renderBrokerCategoryList(listElId, items, filter = '', accentTagStyle = '') {
      const listEl = document.getElementById(listElId);
      if (!listEl) return;
      const q = filter.trim().toUpperCase();
      const filtered = items.filter(b =>
        b.name.toUpperCase().includes(q) ||
        b.id.toUpperCase().includes(q) ||
        b.tag.toUpperCase().includes(q)
      );

      listEl.innerHTML = '';
      if (filtered.length === 0) {
        listEl.innerHTML = '<div style="padding: 12px; font-size: 11px; color: var(--tv-muted); text-align: center;">No brokers match</div>';
        return;
      }

      const activeId = app.selectedBroker ? app.selectedBroker.id : null;
      filtered.forEach(b => {
        const isActive = b.id === activeId;
        const row = document.createElement('div');
        row.className = `flyout-coin-row ${isActive ? 'active' : ''}`;
        const badgeStyle = `background: ${b.color}; color: ${b.textColor || '#ffffff'}; font-size: ${b.icon.length > 1 ? '9px' : '11px'};`;
        const tagHtml = isActive
          ? '<span class="flyout-coin-tag" style="background: rgba(8, 153, 129, 0.25); color: #34d399;">✓ Selected</span>'
          : `<span class="flyout-coin-tag" ${accentTagStyle}>${escapeAlertHtml(b.tag)}</span>`;

        const safeAffUrl = b.affiliateUrl ? safeHttpUrl(b.affiliateUrl) : '';
        const affLink = (safeAffUrl && safeAffUrl !== '#') ? `<a href="${safeAffUrl}" target="_blank" rel="noopener noreferrer" class="broker-aff-link" onclick="event.stopPropagation();" title="Open ${escapeAlertHtml(b.name)}">Open ↗</a>` : '';
        row.innerHTML = `
          <div class="flyout-coin-left">
            <span class="crypto-icon-badge" style="${badgeStyle}">${escapeAlertHtml(b.icon)}</span>
            <div>
              <div class="flyout-coin-sym">${escapeAlertHtml(b.name)}</div>
            </div>
          </div>
          <div class="flyout-coin-right" style="display:flex;align-items:center;gap:6px;">
            ${tagHtml}
            ${affLink}
          </div>
        `;
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          selectBroker(b);
        });
        listEl.appendChild(row);
      });
    }

    function renderFlyoutBrokerCrypto(filter = '') {
      renderBrokerCategoryList(
        'flyoutBrokerCryptoList',
        CRYPTO_BROKERS_LIST,
        filter,
        'style="background: rgba(247, 147, 26, 0.15); color: #f7931a;"'
      );
    }

    function renderFlyoutBrokerForex(filter = '') {
      renderBrokerCategoryList(
        'flyoutBrokerForexList',
        FOREX_BROKERS_LIST,
        filter,
        'style="background: rgba(56, 189, 248, 0.15); color: #38bdf8;"'
      );
    }

    function renderFlyoutBrokerIndia(filter = '') {
      renderBrokerCategoryList(
        'flyoutBrokerIndiaList',
        INDIAN_BROKERS_LIST,
        filter,
        ''
      );
    }

    function setupFlyoutPositioning(catId, flyoutId) {
      const cat = document.getElementById(catId);
      const flyout = document.getElementById(flyoutId);
      if (!cat || !flyout) return;

      const positionFlyout = () => {
        const rect = cat.getBoundingClientRect();
        const flyoutWidth = 330;
        if (rect.width > 0 && rect.right + flyoutWidth > window.innerWidth - 10) {
          cat.classList.add('flyout-left');
          flyout.style.left = 'auto';
          flyout.style.right = '100%';
          flyout.style.marginLeft = '0';
          flyout.style.marginRight = '6px';
        } else if (rect.width > 0) {
          cat.classList.remove('flyout-left');
          flyout.style.left = '100%';
          flyout.style.right = 'auto';
          flyout.style.marginLeft = '6px';
          flyout.style.marginRight = '0';
        }
        const adjustVert = () => {
          const r = cat.getBoundingClientRect();
          if (r.width <= 0) return;
          const estH = flyout.offsetHeight > 40 ? flyout.offsetHeight : 440;
          const bottomOverflow = (r.top - 6 + estH) - (window.innerHeight - 10);
          if (bottomOverflow > 0) {
            const minTop = -(r.top - 52);
            flyout.style.top = Math.round(Math.max(minTop, -6 - bottomOverflow)) + 'px';
          } else {
            flyout.style.top = '-6px';
          }
        };
        adjustVert();
        requestAnimationFrame(adjustVert);
      };

      cat.addEventListener('mouseenter', positionFlyout);
      cat.addEventListener('click', positionFlyout);
      const wrapper = cat.closest('.market-nav-wrapper');
      if (wrapper) {
        wrapper.addEventListener('mouseenter', () => requestAnimationFrame(positionFlyout));
        wrapper.addEventListener('click', () => requestAnimationFrame(positionFlyout));
      }
      window.addEventListener('resize', positionFlyout);
    }

    let activePickerCat = 'all';
    let pickerCatTabsBound = false;

    function getCategoryBalancedSlice(grpKey, pool) {
      if (!pool || !pool.length) return [];
      if (grpKey === 'indices') {
        const ind = pool.filter(x => x.group === 'indices' && (x.subGroup === 'india_idx' || String(x.symbol || '').endsWith('.NS') || String(x.symbol || '').endsWith('.BO') || String(x.symbol || '').startsWith('^NSE') || String(x.symbol || '').startsWith('^BS') || x.symbol === '^CNXIT')).slice(0, 5);
        const glob = pool.filter(x => x.group === 'indices' && !(x.subGroup === 'india_idx' || String(x.symbol || '').endsWith('.NS') || String(x.symbol || '').endsWith('.BO') || String(x.symbol || '').startsWith('^NSE') || String(x.symbol || '').startsWith('^BS') || x.symbol === '^CNXIT')).slice(0, 5);
        return [...ind, ...glob];
      }
      if (grpKey === 'stocks') {
        const ind = pool.filter(x => (x.group === 'stocks' || x.group === 'india') && (x.subGroup === 'india' || x.category === 'NSE' || String(x.symbol || '').endsWith('.NS'))).slice(0, 5);
        const us = pool.filter(x => (x.group === 'stocks' || x.group === 'us') && (x.subGroup === 'us' || x.category === 'US' || x.category === 'US Stock' || (!String(x.symbol || '').includes('.') && !String(x.symbol || '').startsWith('^')))).slice(0, 5);
        const world = pool.filter(x => (x.group === 'stocks' || x.group === 'world') && (x.subGroup === 'world' || x.category === 'World')).slice(0, 4);
        return [...ind, ...us, ...world];
      }
      if (grpKey === 'crypto') {
        const majors = pool.filter(x => x.group === 'crypto' && ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT'].includes(String(x.symbol || '').toUpperCase())).slice(0, 5);
        const alts = pool.filter(x => x.group === 'crypto' && ['DOGEUSDT', 'PEPEUSDT', 'SHIBUSDT', 'NEARUSDT', 'SUIUSDT', 'MATICUSDT', 'ADAUSDT', 'AVAXUSDT'].includes(String(x.symbol || '').toUpperCase())).slice(0, 5);
        const rest = pool.filter(x => x.group === 'crypto' && !majors.some(m => m.symbol === x.symbol) && !alts.some(a => a.symbol === x.symbol));
        const combined = [...majors, ...alts];
        if (combined.length < 10) combined.push(...rest.slice(0, 10 - combined.length));
        return combined;
      }
      if (grpKey === 'heatmap') {
        return pool.filter(x => x.group === 'heatmap').slice(0, 4);
      }
      if (grpKey === 'screener') {
        return pool.filter(x => x.group === 'screener').slice(0, 2);
      }
      return pool.filter(x => x.group === grpKey).slice(0, 6);
    }

    function populateCryptoDropdown() {
      renderFlyoutCryptos();
      renderFlyoutForex();
      renderFlyoutIndia();
      renderFlyoutUsStocks();
      renderFlyoutWorldStocks();
      renderFlyoutEtfs();
      renderFlyoutIndices();
      renderFlyoutCommodities();
      renderFlyoutFutures();
      renderFlyoutBonds();

      const tabsEl = document.getElementById('pickerCatTabs');
      if (tabsEl && !pickerCatTabsBound) {
        pickerCatTabsBound = true;
        tabsEl.addEventListener('click', (e) => {
          e.stopPropagation();
          const btn = e.target.closest('.picker-cat-btn[data-pcat]');
          if (!btn) return;
          activePickerCat = btn.dataset.pcat || 'all';
          tabsEl.querySelectorAll('.picker-cat-btn').forEach(b => b.classList.toggle('active', b === btn));
          populateCryptoDropdown();
          const inp = document.getElementById('cryptoSearchInput');
          if (inp) inp.focus();
        });
      }

      // Unified global multi-asset search inside marketTopControls (All 10 Asset Classes + Live Exchange Search)
      const listEl = document.getElementById('cryptoList');
      if (!listEl) return;
      const inputEl = document.getElementById('cryptoSearchInput');
      const rawQuery = (inputEl ? inputEl.value : '') || '';
      const query = rawQuery.trim().toUpperCase();

      const seen = new Set();
      const allAssets = [];
      const pushAsset = (item, tag, grp, sub) => {
        const key = String(item.symbol || '').toUpperCase();
        if (!key || seen.has(key)) return;
        seen.add(key);
        allAssets.push({ ...item, tag: tag || item.category || 'Market', group: grp, subGroup: sub || grp });
      };

      GLOBAL_INDICES_LIST.forEach(s => {
        const isIndia = String(s.symbol || '').endsWith('.NS') || String(s.symbol || '').endsWith('.BO') || String(s.symbol || '').startsWith('^NSE') || String(s.symbol || '').startsWith('^BS') || s.symbol === '^CNXIT';
        pushAsset(s, s.category || 'Index', 'indices', isIndia ? 'india_idx' : 'world_idx');
      });
      INDIA_STOCKS_LIST.filter(s => s.category === 'NSE').forEach(s => pushAsset(s, s.category || 'NSE', 'stocks', 'india'));
      US_STOCKS_LIST.forEach(s => pushAsset(s, s.category || 'US Stock', 'stocks', 'us'));
      WORLD_STOCKS_LIST.forEach(s => pushAsset(s, s.category || 'World', 'stocks', 'world'));
      ETFS_LIST.forEach(e => pushAsset(e, e.category || 'ETF', 'etfs', 'etfs'));
      getMergedBinanceCatalog().forEach(c => pushAsset(c, c.category || 'Crypto', 'crypto', 'crypto'));
      FOREX_LIST.filter(f => f.category !== 'Commodity').forEach(f => pushAsset(f, f.category || 'Forex', 'forex', 'forex'));
      COMMODITIES_LIST.forEach(c => pushAsset(c, c.category || 'Commodity', 'commodities', 'commodities'));
      FUTURES_LIST.forEach(f => pushAsset(f, f.category || 'Futures', 'futures', 'futures'));
      BONDS_LIST.forEach(b => pushAsset(b, b.category || 'Bonds', 'bonds', 'bonds'));

      const TOOL_ITEMS = [
        { symbol: 'HEATMAP_CRYPTO', display: 'Crypto Heatmap', name: 'Binance & Altcoin Performance Treemap', category: 'Tool', group: 'heatmap', icon: 'HTM', color: '#f59e0b', action: 'heatmap' },
        { symbol: 'HEATMAP_US', display: 'US Tech Heatmap', name: 'S&P 500 & Nasdaq 100 Treemap', category: 'Tool', group: 'heatmap', icon: 'HTM', color: '#3b82f6', action: 'heatmap' },
        { symbol: 'HEATMAP_NIFTY', display: 'Nifty 50 Heatmap', name: 'NSE Indian Equities Sector Treemap', category: 'Tool', group: 'heatmap', icon: 'HTM', color: '#10b981', action: 'heatmap' },
        { symbol: 'HEATMAP_GLOBAL', display: 'Global Heatmap', name: 'World Equities & Indexes Treemap', category: 'Tool', group: 'heatmap', icon: 'HTM', color: '#06b6d4', action: 'heatmap' },
        { symbol: 'SCREENER_LIVE', display: 'Live Technical Screener', name: 'Multi-Asset Technicals, RSI & Moving Averages', category: 'Tool', group: 'screener', icon: 'SCR', color: '#8b5cf6', action: 'screener' },
        { symbol: 'SCREENER_MOVERS', display: 'Top Gainers & Losers', name: 'Real-time Volume & Price Breakout Screener', category: 'Tool', group: 'screener', icon: 'SCR', color: '#ec4899', action: 'screener' }
      ];
      TOOL_ITEMS.forEach(t => pushAsset(t, t.category, t.group, t.group));

      const catPool = activePickerCat === 'all'
        ? allAssets
        : (activePickerCat === 'stocks'
          ? allAssets.filter(x => x.group === 'stocks' || x.group === 'india' || x.group === 'us' || x.group === 'world')
          : allAssets.filter(x => x.group === activePickerCat));
      const filtered = query
        ? catPool.filter(item =>
          item.symbol.toUpperCase().includes(query) ||
          (item.display || '').toUpperCase().includes(query) ||
          String(item.name || '').toUpperCase().includes(query) ||
          String(item.tag || '').toUpperCase().includes(query) ||
          String(item.sector || '').toUpperCase().includes(query)
        )
        : catPool;

      listEl.innerHTML = '';

      const appendDropItem = (c, isRemote = false) => {
        const item = document.createElement('div');
        item.className = `home-sr-item ${c.symbol === app.binanceCrypto ? 'focused' : ''}`;
        const iconTxt = String(c.icon || c.symbol.slice(0, 3));
        const fsBadge = iconTxt.length > 2 ? '8px' : (iconTxt.length > 1 ? '9px' : '11px');
        const qObj = app.watchlistQuotes[c.symbol];
        let priceTxt = '';
        let chgHtml = '';
        if (!isRemote && qObj && typeof qObj.price === 'number' && !isNaN(qObj.price)) {
          const chg = typeof qObj.changePct === 'number' ? qObj.changePct : null;
          const cls = chg === null ? '' : (chg >= 0 ? 'up' : 'down');
          const uInfo = getMarketUnitInfo(c.symbol);
          const suffix = uInfo.unit === '%' ? '%' : '';
          priceTxt = uInfo.prefix + formatPrice(qObj.price, c.symbol) + suffix;
          if (chg !== null) {
            chgHtml = `<span class="bm-chg ${cls}">${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%</span>`;
          }
        }
        const tagText = c.tag || c.category || 'Global';
        item.innerHTML = `
          <div class="home-sr-left">
            ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(c.symbol, 22, iconTxt, c.color || '#2962ff') : `<span class="crypto-icon-badge" style="width:22px;height:22px;background: ${c.color || '#2962ff'}; font-size: ${fsBadge};">${escapeAlertHtml(iconTxt)}</span>`}
            <div style="min-width:0;">
              <div class="home-sr-sym">${escapeAlertHtml(c.display || c.symbol)}</div>
              <div class="home-sr-name">${escapeAlertHtml(c.name)}</div>
            </div>
          </div>
          <div class="home-sr-right">
            ${priceTxt ? `<span class="home-sr-price">${escapeAlertHtml(priceTxt)}</span>` : ''}
            ${chgHtml}
            <span class="bm-tag">${escapeAlertHtml(tagText)}</span>
          </div>
        `;
        item.addEventListener('click', () => {
          if (c.action === 'heatmap' || c.group === 'heatmap') {
            document.getElementById('cryptoDropdown').classList.remove('open');
            if (typeof setMode === 'function') setMode('home');
            selectHomeCategory('heatmap');
            return;
          }
          if (c.action === 'screener' || c.group === 'screener') {
            document.getElementById('cryptoDropdown').classList.remove('open');
            if (typeof setMode === 'function') setMode('home');
            selectHomeCategory('screener');
            return;
          }
          registerDynamicMarketAsset(c);
          document.getElementById('cryptoDropdown').classList.remove('open');
          app.binanceCrypto = c.symbol;
          updateMarketTopbar(c.symbol, null);
          const chart = app.charts[app.activeChartIndex] || app.charts[0];
          if (chart) {
            chart._userCustomSym = true;
            chart.symbol = c.symbol;
            chart.updateHeaderSymbol(c.symbol);
            loadMarketSymbol(c.symbol, chart.timeframe || 15, chart.index);
          }
        });
        listEl.appendChild(item);
      };

      let localShown = [];
      if (activePickerCat === 'all' && !query) {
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
        catMeta.forEach(([grpKey, label]) => {
          const slice = getCategoryBalancedSlice(grpKey, allAssets);
          if (slice.length > 0) {
            const hdr = document.createElement('div');
            hdr.className = 'search-section-hdr';
            hdr.textContent = label;
            listEl.appendChild(hdr);
            slice.forEach(c => { appendDropItem(c, false); localShown.push(c); });
          }
        });
      } else if (activePickerCat === 'stocks' && !query) {
        const indStocks = filtered.filter(x => (x.subGroup === 'india' || x.category === 'NSE' || String(x.symbol || '').endsWith('.NS')));
        const usStocks = filtered.filter(x => (x.subGroup === 'us' || x.category === 'US' || x.category === 'US Stock' || (!String(x.symbol || '').includes('.') && !String(x.symbol || '').startsWith('^'))));
        const worldStocks = filtered.filter(x => (x.subGroup === 'world' || x.category === 'World'));

        if (indStocks.length > 0) {
          const hdr = document.createElement('div');
          hdr.className = 'search-section-hdr';
          hdr.innerHTML = '<span>Indian Equities (NSE)</span><span style="font-size:9px;color:#94a3b8;font-weight:400;">' + indStocks.length + ' Stocks</span>';
          listEl.appendChild(hdr);
          indStocks.slice(0, 80).forEach(c => { appendDropItem(c, false); localShown.push(c); });
        }
        if (usStocks.length > 0) {
          const hdr = document.createElement('div');
          hdr.className = 'search-section-hdr';
          hdr.innerHTML = '<span>US Equities (NASDAQ / NYSE)</span><span style="font-size:9px;color:#94a3b8;font-weight:400;">' + usStocks.length + ' Stocks</span>';
          listEl.appendChild(hdr);
          usStocks.slice(0, 80).forEach(c => { appendDropItem(c, false); localShown.push(c); });
        }
        if (worldStocks.length > 0) {
          const hdr = document.createElement('div');
          hdr.className = 'search-section-hdr';
          hdr.innerHTML = '<span>Global World Equities</span><span style="font-size:9px;color:#94a3b8;font-weight:400;">' + worldStocks.length + ' Stocks</span>';
          listEl.appendChild(hdr);
          worldStocks.slice(0, 80).forEach(c => { appendDropItem(c, false); localShown.push(c); });
        }
      } else if (activePickerCat === 'indices' && !query) {
        const indIdx = filtered.filter(x => (x.subGroup === 'india_idx' || String(x.symbol || '').endsWith('.NS') || String(x.symbol || '').endsWith('.BO') || String(x.symbol || '').startsWith('^NSE') || String(x.symbol || '').startsWith('^BS') || x.symbol === '^CNXIT'));
        const globalIdx = filtered.filter(x => !(x.subGroup === 'india_idx' || String(x.symbol || '').endsWith('.NS') || String(x.symbol || '').endsWith('.BO') || String(x.symbol || '').startsWith('^NSE') || String(x.symbol || '').startsWith('^BS') || x.symbol === '^CNXIT'));

        if (indIdx.length > 0) {
          const hdr = document.createElement('div');
          hdr.className = 'search-section-hdr';
          hdr.innerHTML = '<span>Indian Benchmark Indices</span><span style="font-size:9px;color:#94a3b8;font-weight:400;">' + indIdx.length + ' Indices</span>';
          listEl.appendChild(hdr);
          indIdx.forEach(c => { appendDropItem(c, false); localShown.push(c); });
        }
        if (globalIdx.length > 0) {
          const hdr = document.createElement('div');
          hdr.className = 'search-section-hdr';
          hdr.innerHTML = '<span>Global World Indices</span><span style="font-size:9px;color:#94a3b8;font-weight:400;">' + globalIdx.length + ' Indices</span>';
          listEl.appendChild(hdr);
          globalIdx.forEach(c => { appendDropItem(c, false); localShown.push(c); });
        }
      } else if (activePickerCat === 'forex' && !query) {
        const inrFx = filtered.filter(x => x.category === 'INR Cross' || String(x.symbol || '').includes('INR'));
        const majorFx = filtered.filter(x => x.category === 'Major' || (x.symbol.startsWith('USD') && ['EURUSD=X', 'GBPUSD=X', 'USDJPY=X', 'AUDUSD=X', 'USDCAD=X', 'USDCHF=X', 'NZDUSD=X'].includes(x.symbol)));
        const euroGbpFx = filtered.filter(x => !inrFx.some(m => m.symbol === x.symbol) && !majorFx.some(m => m.symbol === x.symbol) && (x.symbol.startsWith('EUR') || x.symbol.startsWith('GBP') || x.symbol.startsWith('CHF') || x.category === 'Minor Cross'));
        const exoticFx = filtered.filter(x => !inrFx.some(m => m.symbol === x.symbol) && !majorFx.some(m => m.symbol === x.symbol) && !euroGbpFx.some(m => m.symbol === x.symbol));

        if (majorFx.length > 0) {
          const hdr = document.createElement('div');
          hdr.className = 'search-section-hdr';
          hdr.innerHTML = '<span>Major USD Currency Pairs</span><span style="font-size:9px;color:#94a3b8;font-weight:400;">' + majorFx.length + ' Pairs</span>';
          listEl.appendChild(hdr);
          majorFx.forEach(c => { appendDropItem(c, false); localShown.push(c); });
        }
        if (inrFx.length > 0) {
          const hdr = document.createElement('div');
          hdr.className = 'search-section-hdr';
          hdr.innerHTML = '<span>Indian Rupee (INR) Crosses</span><span style="font-size:9px;color:#94a3b8;font-weight:400;">' + inrFx.length + ' Pairs</span>';
          listEl.appendChild(hdr);
          inrFx.forEach(c => { appendDropItem(c, false); localShown.push(c); });
        }
        if (euroGbpFx.length > 0) {
          const hdr = document.createElement('div');
          hdr.className = 'search-section-hdr';
          hdr.innerHTML = '<span>Euro, Sterling & Crosses</span><span style="font-size:9px;color:#94a3b8;font-weight:400;">' + euroGbpFx.length + ' Pairs</span>';
          listEl.appendChild(hdr);
          euroGbpFx.forEach(c => { appendDropItem(c, false); localShown.push(c); });
        }
        if (exoticFx.length > 0) {
          const hdr = document.createElement('div');
          hdr.className = 'search-section-hdr';
          hdr.innerHTML = '<span>Global & Emerging Currencies (Asia, MENA, Africa, LatAm)</span><span style="font-size:9px;color:#94a3b8;font-weight:400;">' + exoticFx.length + ' Pairs</span>';
          listEl.appendChild(hdr);
          exoticFx.forEach(c => { appendDropItem(c, false); localShown.push(c); });
        }
      } else {
        localShown = filtered;
        if (localShown.length > 0) {
          localShown.forEach(c => appendDropItem(c, false));
        } else if (query.length < 2) {
          listEl.innerHTML = '<div style="padding: 16px; font-size: 11px; color: var(--tv-muted); text-align: center;">No market instruments found</div>';
        }
      }

      if (query.length >= 2 && activePickerCat !== 'crypto') {
        clearTimeout(cryptoDropdownSearchTimer);
        cryptoDropdownSearchTimer = setTimeout(async () => {
          const curQ = (document.getElementById('cryptoSearchInput')?.value || '').trim().toUpperCase();
          if (curQ !== query) return;
          const remote = await fetchYahooSearchCached(rawQuery.trim());
          if (((document.getElementById('cryptoSearchInput')?.value || '').trim().toUpperCase()) !== query) return;
          const localSet = new Set(localShown.map(x => x.symbol.toUpperCase()));
          const extra = remote.filter(r => {
            if (localSet.has(r.symbol.toUpperCase())) return false;
            if (activePickerCat !== 'all' && r.group !== activePickerCat) return false;
            return true;
          }).slice(0, 12);
          if (extra.length > 0) {
            if (localShown.length === 0) listEl.innerHTML = '';
            const hdr = document.createElement('div');
            hdr.className = 'search-section-hdr';
            hdr.textContent = 'Global Exchange Matches (Yahoo Live)';
            listEl.appendChild(hdr);
            extra.forEach(it => appendDropItem(it, true));
          } else if (localShown.length === 0) {
            listEl.innerHTML = '<div style="padding: 10px; font-size: 11px; color: var(--tv-muted); text-align: center;">No market instruments found</div>';
          }
        }, 220);
      }
    }

    let secondaryYahooLoaded = false;
    let secondaryChunkCursor = 0;
    let quotePollCounter = 0;

    function setMode(mode) {
      app.mode = mode; // 'home' | 'market' | 'csv'

      const homeScreen = document.getElementById('homeScreen');
      const marketTopControls = document.getElementById('marketTopControls');
      const csvTopControls = document.getElementById('csvTopControls');
      const btnNavCSV = document.getElementById('btnNavCSV');
      const btnNavMarket = document.getElementById('btnNavMarket');

      if (btnNavCSV) btnNavCSV.classList.toggle('active', mode === 'csv');
      if (btnNavMarket) btnNavMarket.classList.toggle('active', mode === 'market');

      if (mode === 'home') {
        if (typeof closeReplay === 'function' && app.replay && app.replay.active) {
          closeReplay();
        }
        document.body.classList.add('page-mode-home');
        document.body.classList.remove('page-mode-terminal');
        if (homeScreen) homeScreen.style.display = 'flex';
        const mainWs = document.querySelector('.main-workspace');
        if (mainWs) mainWs.style.display = 'none';
        if (marketTopControls) marketTopControls.style.display = 'none';
        if (csvTopControls) csvTopControls.style.display = 'none';
        if (binanceWS) {
          try { binanceWS.close(); } catch (e) { }
          binanceWS = null;
        }
        stopYahooPolling();
        if (typeof updateHomeSessionsStatus === 'function') updateHomeSessionsStatus();
        if (typeof renderTvHomeDashboard === 'function') renderTvHomeDashboard();
        if (typeof loadTvSummaryChart === 'function') loadTvSummaryChart();
        fetchBinanceTicker();
      } else if (mode === 'market') {
        app.lastMode = 'market';
        closeMarketMenu();
        closeBrokerMenu();
        const sym = app.binanceCrypto || 'BTCUSDT';
        updateMarketTopbar(sym, null);
        const count = parseInt(app.layout, 10) || 1;
        for (let i = 0; i < count; i++) {
          const ch = app.charts[i];
          if (!ch) continue;
          ch.symbol = sym;
          ch.updateHeaderSymbol(sym);
          ch.candles = (app.datasets && app.datasets[sym] && app.datasets[sym].length > 0) ? app.datasets[sym] : [];
          if (!ch.candles.length) ch.cellEl.classList.remove('has-candles');
          const disp = formatDisplaySymbol(sym);
          if (ch.watermark) ch.watermark.innerText = `Loading ${disp} ${ch.formatTFLabel()}...`;
          if (ch.symbolSelect) {
            const hasOpt = Array.from(ch.symbolSelect.options).some(o => o.value === sym);
            if (!hasOpt) {
              const opt = document.createElement('option');
              opt.value = sym;
              opt.innerText = disp;
              ch.symbolSelect.appendChild(opt);
            }
            ch.symbolSelect.value = sym;
          }
          ch.render();
        }
        document.body.classList.remove('page-mode-home');
        document.body.classList.add('page-mode-terminal');
        if (homeScreen) homeScreen.style.display = 'none';
        const mainWs = document.querySelector('.main-workspace');
        if (mainWs) mainWs.style.display = 'flex';
        if (marketTopControls) marketTopControls.style.display = 'inline-flex';
        if (csvTopControls) csvTopControls.style.display = 'none';

        for (let i = 0; i < count; i++) {
          const ch = app.charts[i];
          if (ch && typeof loadMarketSymbol === 'function') {
            loadMarketSymbol(sym, ch.timeframe || 15, i);
          }
        }
        if (typeof renderWatchlist === 'function') renderWatchlist();
        if (app.watchlistOpen && typeof refreshWatchlistQuotes === 'function') refreshWatchlistQuotes();
      } else if (mode === 'csv') {
        app.lastMode = 'csv';
        closeMarketMenu();
        closeBrokerMenu();
        document.body.classList.remove('page-mode-home');
        document.body.classList.add('page-mode-terminal');
        if (homeScreen) homeScreen.style.display = 'none';
        const mainWs = document.querySelector('.main-workspace');
        if (mainWs) mainWs.style.display = 'flex';
        if (marketTopControls) marketTopControls.style.display = 'none';
        if (csvTopControls) csvTopControls.style.display = 'inline-flex';
        if (binanceWS) {
          try { binanceWS.close(); } catch (e) { }
          binanceWS = null;
        }
        stopYahooPolling();

        const symbols = Object.keys(app.datasets).filter(s => app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(s));
        const chart = app.charts[app.activeChartIndex] || app.charts[0];
        if (symbols.length > 0 && (!chart.symbol || !app.uploadedCsvSymbols.has(chart.symbol))) {
          chart.setSymbol(symbols[0]);
        }
        updateSymbolDropdowns();
        updateTopToolbarActiveChart();
        if (typeof renderWatchlist === 'function') renderWatchlist();
        app.charts.forEach(ch => ch.render());
      }

      setTimeout(() => {
        app.charts.forEach(ch => ch.resize());
      }, 50);
    }

    // Topbar Nav Buttons: Red C (CSV) and Red M (Market)
    const btnNavCSV = document.getElementById('btnNavCSV');
    if (btnNavCSV) {
      btnNavCSV.addEventListener('click', () => {
        setMode('csv');
        const csvSymbols = Object.keys(app.datasets).filter(s => app.uploadedCsvSymbols && app.uploadedCsvSymbols.has(s));
        if (csvSymbols.length === 0) {
          document.getElementById('topFileInput').click();
        }
      });
    }

    const btnNavMarket = document.getElementById('btnNavMarket');
    const marketNavWrapper = document.getElementById('marketNavWrapper');
    if (btnNavMarket && marketNavWrapper) {
      btnNavMarket.addEventListener('click', (e) => {
        e.stopPropagation();
        closeBrokerMenu();
        marketNavWrapper.classList.toggle('open');
      });
      marketNavWrapper.addEventListener('mouseenter', () => closeBrokerMenu());
    }

    const btnNavBroker = document.getElementById('btnNavBroker');
    const brokerNavWrapper = document.getElementById('brokerNavWrapper');
    if (btnNavBroker && brokerNavWrapper) {
      btnNavBroker.addEventListener('click', (e) => {
        e.stopPropagation();
        closeMarketMenu();
        brokerNavWrapper.classList.toggle('open');
      });
      brokerNavWrapper.addEventListener('mouseenter', () => closeMarketMenu());
    }

    const btnClearBroker = document.getElementById('btnClearBroker');
    if (btnClearBroker) {
      btnClearBroker.addEventListener('click', (e) => {
        e.stopPropagation();
        app.selectedBroker = null;
        updateBrokerSelectionUI();
        showBrokerToast('Selected broker cleared');
        if (typeof saveUserProfile === 'function') saveUserProfile();
      });
    }

    // Brand Logo: 1-click Return to Home Screen
    const brandLogo = document.getElementById('brandLogo');
    if (brandLogo) {
      brandLogo.addEventListener('click', () => setMode('home'));
    }

    // Setup Category Hover Flyouts (Market 10 Separated Categories & Broker 3 Categories)
    setupFlyoutPositioning('catItemIndices', 'flyoutIndices');
    setupFlyoutPositioning('catItemIndia', 'flyoutIndia');
    setupFlyoutPositioning('catItemUsStocks', 'flyoutUsStocks');
    setupFlyoutPositioning('catItemWorldStocks', 'flyoutWorldStocks');
    setupFlyoutPositioning('catItemEtfs', 'flyoutEtfs');
    setupFlyoutPositioning('catItemCrypto', 'flyoutCrypto');
    setupFlyoutPositioning('catItemForex', 'flyoutForex');
    setupFlyoutPositioning('catItemCommodities', 'flyoutCommodities');
    setupFlyoutPositioning('catItemFutures', 'flyoutFutures');
    setupFlyoutPositioning('catItemBonds', 'flyoutBonds');
    setupFlyoutPositioning('catItemBrokerCrypto', 'flyoutBrokerCrypto');
    setupFlyoutPositioning('catItemBrokerForex', 'flyoutBrokerForex');
    setupFlyoutPositioning('catItemBrokerIndia', 'flyoutBrokerIndia');

    const marketCats = [
      { id: 'catItemIndices', searchId: 'flyoutIndicesSearch', render: renderFlyoutIndices },
      { id: 'catItemIndia', searchId: 'flyoutIndiaSearch', render: renderFlyoutIndia },
      { id: 'catItemUsStocks', searchId: 'flyoutUsSearch', render: renderFlyoutUsStocks },
      { id: 'catItemWorldStocks', searchId: 'flyoutWorldSearch', render: renderFlyoutWorldStocks },
      { id: 'catItemEtfs', searchId: 'flyoutEtfsSearch', render: renderFlyoutEtfs },
      { id: 'catItemCrypto', searchId: 'flyoutCryptoSearch', render: renderFlyoutCryptos },
      { id: 'catItemForex', searchId: 'flyoutForexSearch', render: renderFlyoutForex },
      { id: 'catItemCommodities', searchId: 'flyoutCommoditiesSearch', render: renderFlyoutCommodities },
      { id: 'catItemFutures', searchId: 'flyoutFuturesSearch', render: renderFlyoutFutures },
      { id: 'catItemBonds', searchId: 'flyoutBondsSearch', render: renderFlyoutBonds }
    ];
    marketCats.forEach(({ id, searchId, render }) => {
      const catEl = document.getElementById(id);
      if (!catEl) return;
      catEl.addEventListener('mouseenter', () => {
        marketCats.forEach(other => {
          if (other.id !== id) {
            const otherEl = document.getElementById(other.id);
            if (otherEl) otherEl.classList.remove('open');
          }
        });
        const input = document.getElementById(searchId);
        render(input ? input.value : '');
        if (input) setTimeout(() => input.focus(), 80);
      });
      catEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = !catEl.classList.contains('open');
        marketCats.forEach(other => {
          const otherEl = document.getElementById(other.id);
          if (otherEl) otherEl.classList.remove('open');
        });
        if (willOpen) catEl.classList.add('open');
      });
    });

    // Broker Category Hover & Click Listeners
    const brokerCats = [
      { id: 'catItemBrokerCrypto', searchId: 'flyoutBrokerCryptoSearch', render: renderFlyoutBrokerCrypto },
      { id: 'catItemBrokerForex', searchId: 'flyoutBrokerForexSearch', render: renderFlyoutBrokerForex },
      { id: 'catItemBrokerIndia', searchId: 'flyoutBrokerIndiaSearch', render: renderFlyoutBrokerIndia }
    ];
    brokerCats.forEach(({ id, searchId, render }) => {
      const catEl = document.getElementById(id);
      if (!catEl) return;
      catEl.addEventListener('mouseenter', () => {
        brokerCats.forEach(other => {
          if (other.id !== id) {
            const otherEl = document.getElementById(other.id);
            if (otherEl) otherEl.classList.remove('open');
          }
        });
        const input = document.getElementById(searchId);
        render(input ? input.value : '');
        if (input) setTimeout(() => input.focus(), 80);
      });
      catEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = !catEl.classList.contains('open');
        brokerCats.forEach(other => {
          const otherEl = document.getElementById(other.id);
          if (otherEl) otherEl.classList.remove('open');
        });
        if (willOpen) catEl.classList.add('open');
      });
    });

    // Search inputs inside flyouts (Market & Broker)
    [
      ['flyoutIndicesSearch', renderFlyoutIndices],
      ['flyoutIndiaSearch', renderFlyoutIndia],
      ['flyoutUsSearch', renderFlyoutUsStocks],
      ['flyoutWorldSearch', renderFlyoutWorldStocks],
      ['flyoutEtfsSearch', renderFlyoutEtfs],
      ['flyoutCryptoSearch', renderFlyoutCryptos],
      ['flyoutForexSearch', renderFlyoutForex],
      ['flyoutCommoditiesSearch', renderFlyoutCommodities],
      ['flyoutFuturesSearch', renderFlyoutFutures],
      ['flyoutBondsSearch', renderFlyoutBonds],
      ['flyoutBrokerCryptoSearch', renderFlyoutBrokerCrypto],
      ['flyoutBrokerForexSearch', renderFlyoutBrokerForex],
      ['flyoutBrokerIndiaSearch', renderFlyoutBrokerIndia]
    ].forEach(([inpId, fn]) => {
      const el = document.getElementById(inpId);
      if (el) {
        el.addEventListener('input', e => fn(e.target.value));
        el.addEventListener('click', e => e.stopPropagation());
      }
    });

    // Initial populate Broker lists
    renderFlyoutBrokerCrypto();
    renderFlyoutBrokerForex();
    renderFlyoutBrokerIndia();

    // Close cascading menus when clicking outside
    window.addEventListener('click', (e) => {
      if (!e.target.closest('#marketNavWrapper')) {
        closeMarketMenu();
      }
      if (!e.target.closest('#brokerNavWrapper')) {
        closeBrokerMenu();
      }
    });

    // Keyboard Shortcuts: Ctrl+K (Global Search), Alt+M (Market), Alt+C (CSV), Esc (Home/close)
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (app.mode === 'home') {
          const hi = document.getElementById('homeSearchInput');
          if (hi) {
            hi.focus();
            if (typeof renderHomeSearchResults === 'function') renderHomeSearchResults();
          }
        } else {
          if (app.mode !== 'market') setMode('market');
          const dd = document.getElementById('cryptoDropdown');
          const inp = document.getElementById('cryptoSearchInput');
          if (dd) dd.classList.add('open');
          populateCryptoDropdown();
          if (inp) setTimeout(() => inp.focus(), 40);
        }
        return;
      }
      if (e.altKey && (e.key === 'm' || e.key === 'M')) {
        e.preventDefault();
        setMode('market');
      } else if (e.altKey && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        setMode('csv');
      } else if (e.key === 'Escape') {
        closeMarketMenu();
        closeBrokerMenu();
      }
    });

    // Live Multi-Asset Quote Fetcher (All 500+ Binance USDT Coins + All ~355 Yahoo Indices/India/US/World/ETFs/FX/Commodities/Futures/Bonds)
    async function fetchBinanceTicker() {
      quotePollCounter++;
      // 1. Binance All Active Spot USDT Pairs (~500+ coins)
      let binanceLoaded = false;
      try {
        const res = await fetch('/api/binance/tickers');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            binanceLoaded = true;
            const curatedMap = new Map(BINANCE_CRYPTO_LIST.map(c => [c.symbol, c]));
            const nextList = [];
            data.forEach(item => {
              if (!item || !item.symbol || typeof item.price !== 'number') return;
              dynamicBinanceSet.add(item.symbol);
              app.watchlistQuotes[item.symbol] = {
                price: item.price,
                changePct: isNaN(item.changePct) ? 0 : item.changePct,
                volume: item.volume || 0,
                quoteVolume: item.quoteVolume || 0
              };
              const base = item.baseAsset || item.symbol.replace(/USDT$/, '');
              const cMeta = curatedMap.get(item.symbol);
              nextList.push(cMeta ? {
                ...cMeta,
                quoteVolume: item.quoteVolume || 0
              } : {
                symbol: item.symbol,
                name: `${base} / TetherUS`,
                icon: base.slice(0, 3),
                color: '#2962ff',
                category: 'Spot',
                quoteVolume: item.quoteVolume || 0
              });
            });
            dynamicBinanceList = nextList;
          }
        }
      } catch (err) { }

      if (!binanceLoaded) {
        try {
          const symbols = BINANCE_CRYPTO_LIST.slice(0, 20).map(c => c.symbol);
          const res = await fetch('https://api.binance.com/api/v3/ticker/24hr?symbols=' + encodeURIComponent(JSON.stringify(symbols)));
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data)) {
              data.forEach(item => {
                const price = parseFloat(item.lastPrice);
                const change = parseFloat(item.priceChangePercent);
                const qv = parseFloat(item.quoteVolume) || 0;
                if (!isNaN(price)) {
                  dynamicBinanceSet.add(item.symbol);
                  app.watchlistQuotes[item.symbol] = { price, changePct: isNaN(change) ? 0 : change, quoteVolume: qv };
                }
              });
            }
          }
        } catch (err) { }
      }

      // 2. Yahoo Priority Batch (<= 140 visible Home instruments across all 9 Yahoo asset classes)
      const prioritySyms = [
        '^NSEI', '^NSEBANK', '^BSESN', '^GSPC', '^IXIC', '^DJI', '^RUT', '^VIX', 'DX-Y.NYB',
        '^FTSE', '^GDAXI', '^N225', '^HSI', '^INDIAVIX',
        'USDINR=X', 'EURUSD=X', 'GBPUSD=X', 'USDJPY=X', 'AUDUSD=X', 'EURINR=X', 'USDCAD=X', 'USDCHF=X',
        'XAUUSD', 'XAGUSD', 'GC=F', 'SI=F', 'CL=F', 'BZ=F', 'NG=F', 'HG=F',
        'ES=F', 'NQ=F', 'YM=F', 'RTY=F', 'NKD=F', '6E=F', 'BTC=F', 'ETH=F',
        'ZN=F', 'ZB=F', 'ZF=F', 'ZT=F', '^TNX', '^FVX', '^TYX', '^IRX',
        'RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'INFY.NS', 'ICICIBANK.NS', 'SBIN.NS',
        'WIPRO.NS', 'MARUTI.NS', 'BHARTIARTL.NS', 'ITC.NS', 'LT.NS', 'AXISBANK.NS',
        'AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'TSLA', 'BRK-B',
        'AVGO', 'TSM', 'LLY', 'WMT', 'JPM', 'V',
        'ASML.AS', 'MC.PA', 'SAP.DE', 'SIE.DE', 'ALV.DE', 'AIR.PA',
        'OR.PA', 'TTE.PA', 'NESN.SW', 'NOVN.SW', 'NOVO-B.CO', 'SHEL.L',
        '7203.T', '0700.HK', '2330.TW', '005930.KS', 'BHP.AX', 'SHOP.TO',
        'SPY', 'QQQ', 'IWM', 'DIA', 'VOO', 'VTI',
        'XLK', 'XLF', 'XLE', 'XLV', 'XLY', 'XLI',
        'SMH', 'GLD', 'TLT', 'NIFTYBEES.NS', 'BANKBEES.NS'
      ];
      const prioritySet = new Set(prioritySyms);

      try {
        const yRes = await fetch('/api/yahoo/quotes?symbols=' + encodeURIComponent(prioritySyms.join(',')));
        if (yRes.ok) {
          const yData = await yRes.json();
          if (Array.isArray(yData)) {
            yData.forEach(item => {
              if (item && item.price !== null && item.price !== undefined && !isNaN(item.price)) {
                app.watchlistQuotes[item.symbol] = { price: item.price, changePct: item.changePct, volume: item.volume || 0 };
              }
            });
          }
        }
      } catch (err) { }

      const refreshUI = () => {
        if (typeof updateBenchmarkCards === 'function') updateBenchmarkCards();
        if (typeof renderHomeMovers === 'function') renderHomeMovers();
        if (typeof renderTvHomeDashboard === 'function') renderTvHomeDashboard();
        if (typeof renderHomeSearchResults === 'function') {
          const sr = document.getElementById('homeSearchResults');
          if (sr && sr.classList.contains('open')) renderHomeSearchResults();
        }
      };
      refreshUI();

      // 3. Yahoo Secondary Batches (All remaining NSE, US, World Stocks, ETFs, FX, Indices, Commodities, Futures, Bonds in 140-sym chunks)
      if (!secondaryYahooLoaded || (quotePollCounter % 2 === 1)) {
        const secondarySyms = [];
        const secSet = new Set();
        const pushSec = s => {
          if (s && !prioritySet.has(s) && !secSet.has(s)) {
            secSet.add(s);
            secondarySyms.push(s);
          }
        };
        INDIA_STOCKS_LIST.filter(x => x.category === 'NSE').forEach(x => pushSec(x.symbol));
        US_STOCKS_LIST.forEach(x => pushSec(x.symbol));
        WORLD_STOCKS_LIST.forEach(x => pushSec(x.symbol));
        ETFS_LIST.forEach(x => pushSec(x.symbol));
        FOREX_LIST.filter(x => x.category !== 'Commodity').forEach(x => pushSec(x.symbol));
        GLOBAL_INDICES_LIST.forEach(x => pushSec(x.symbol));
        COMMODITIES_LIST.forEach(x => pushSec(x.symbol));
        FUTURES_LIST.forEach(x => pushSec(x.symbol));
        BONDS_LIST.forEach(x => pushSec(x.symbol));

        if (secondarySyms.length > 0) {
          const CHUNK_SIZE = 140;
          const fetchChunk = async (chunk) => {
            try {
              const sRes = await fetch('/api/yahoo/quotes?symbols=' + encodeURIComponent(chunk.join(',')));
              if (sRes.ok) {
                const sData = await sRes.json();
                if (Array.isArray(sData)) {
                  sData.forEach(item => {
                    if (item && item.price !== null && item.price !== undefined && !isNaN(item.price)) {
                      app.watchlistQuotes[item.symbol] = { price: item.price, changePct: item.changePct, volume: item.volume || 0 };
                    }
                  });
                }
              }
            } catch (err) { }
          };

          if (!secondaryYahooLoaded) {
            secondaryYahooLoaded = true;
            for (let off = 0; off < secondarySyms.length; off += CHUNK_SIZE) {
              await fetchChunk(secondarySyms.slice(off, off + CHUNK_SIZE));
            }
            refreshUI();
          } else {
            const totalChunks = Math.max(1, Math.ceil(secondarySyms.length / CHUNK_SIZE));
            const idx = secondaryChunkCursor % totalChunks;
            secondaryChunkCursor++;
            await fetchChunk(secondarySyms.slice(idx * CHUNK_SIZE, (idx + 1) * CHUNK_SIZE));
            refreshUI();
          }
        }
      }
    }

    setInterval(fetchBinanceTicker, 10000);
    fetchBinanceTicker();

    // Crypto Dropdown & Search Listeners in terminal topbar
    const btnActiveCrypto = document.getElementById('btnActiveCrypto');
    const cryptoDropdown = document.getElementById('cryptoDropdown');
    const cryptoSearchInput = document.getElementById('cryptoSearchInput');
    if (btnActiveCrypto && cryptoDropdown) {
      btnActiveCrypto.addEventListener('click', e => {
        e.stopPropagation();
        cryptoDropdown.classList.toggle('open');
        if (cryptoDropdown.classList.contains('open')) {
          const pTabs = document.getElementById('pickerCatTabs');
          if (pTabs) pTabs.scrollLeft = 0;
          populateCryptoDropdown();
          setTimeout(() => { if (cryptoSearchInput) cryptoSearchInput.focus(); }, 50);
        }
      });
    }
    if (cryptoSearchInput) {
      cryptoSearchInput.addEventListener('input', () => populateCryptoDropdown());
      cryptoSearchInput.addEventListener('click', e => e.stopPropagation());
      cryptoSearchInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          const first = document.querySelector('#cryptoList .home-sr-item');
          if (first) first.click();
        }
      });
    }
