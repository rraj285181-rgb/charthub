    // ====== TRADINGVIEW MULTI-EXCHANGE PRODUCTS ENGINE (Futures | Indices | Spot | Swap) ======
    const MULTI_EXCH_PREFIXES = [
      'DELTA:', 'BYBIT_SPOT:', 'BYBIT_SWAP:', 'COINBASE:', 'BITFINEX_SPOT:',
      'BITFINEX_LONGS:', 'BITFINEX_SHORTS:', 'BITGET_SPOT:', 'BITGET_SWAP:',
      'GATE_SPOT:', 'GATE_SWAP:', 'MEXC_SPOT:', 'HTX_SPOT:'
    ];
    let multiExchangePollTimer = null;

    function stopMultiExchangePolling() {
      if (multiExchangePollTimer) {
        clearInterval(multiExchangePollTimer);
        multiExchangePollTimer = null;
      }
    }

    function isMultiExchangeSymbol(sym) {
      const u = String(sym || '').trim().toUpperCase();
      return MULTI_EXCH_PREFIXES.some(p => u.startsWith(p));
    }

    function parseMultiExchangeSymbol(sym) {
      const raw = String(sym || '').trim();
      const u = raw.toUpperCase();
      if (u.startsWith('DELTA:')) return { exchange: 'delta', apiSym: u.slice(6), source: 'Delta Exchange India', type: 'SWAP', icon: 'Δ', color: '#10b981', disp: u.slice(6) + '.P' };
      if (u.startsWith('BYBIT_SWAP:')) return { exchange: 'bybit_swap', apiSym: u.slice(11), source: 'Bybit', type: 'SWAP', icon: 'BB', color: '#f59e0b', disp: u.slice(11) + '.P' };
      if (u.startsWith('BYBIT_SPOT:')) return { exchange: 'bybit_spot', apiSym: u.slice(11), source: 'Bybit', type: 'SPOT', icon: 'BB', color: '#f59e0b', disp: u.slice(11) };
      if (u.startsWith('COINBASE:')) return { exchange: 'coinbase', apiSym: u.slice(9), source: 'Coinbase', type: 'SPOT', icon: 'C', color: '#2563eb', disp: u.slice(9).replace('-', '/') };
      if (u.startsWith('BITFINEX_SPOT:')) return { exchange: 'bitfinex_spot', apiSym: raw.slice(14), source: 'Bitfinex', type: 'SPOT', icon: 'BF', color: '#16a34a', disp: u.slice(14).replace(/^T/, '') };
      if (u.startsWith('BITFINEX_LONGS:')) return { exchange: 'bitfinex_longs', apiSym: raw.slice(15), source: 'Bitfinex', type: 'INDEX', icon: 'BF', color: '#16a34a', disp: u.slice(15).replace(/^T/, '') + 'LONGS' };
      if (u.startsWith('BITFINEX_SHORTS:')) return { exchange: 'bitfinex_shorts', apiSym: raw.slice(16), source: 'Bitfinex', type: 'INDEX', icon: 'BF', color: '#ef4444', disp: u.slice(16).replace(/^T/, '') + 'SHORTS' };
      if (u.startsWith('BITGET_SWAP:')) return { exchange: 'bitget_swap', apiSym: u.slice(12), source: 'Bitget', type: 'SWAP', icon: 'BG', color: '#06b6d4', disp: u.slice(12) + '.P' };
      if (u.startsWith('BITGET_SPOT:')) return { exchange: 'bitget_spot', apiSym: u.slice(12), source: 'Bitget', type: 'SPOT', icon: 'BG', color: '#06b6d4', disp: u.slice(12) };
      if (u.startsWith('GATE_SWAP:')) return { exchange: 'gate_swap', apiSym: u.slice(10), source: 'Gate.io', type: 'SWAP', icon: 'GT', color: '#0ea5e9', disp: u.slice(10).replace('_', '') + '.P' };
      if (u.startsWith('GATE_SPOT:')) return { exchange: 'gate_spot', apiSym: u.slice(10), source: 'Gate.io', type: 'SPOT', icon: 'GT', color: '#0ea5e9', disp: u.slice(10).replace('_', '/') };
      if (u.startsWith('MEXC_SPOT:')) return { exchange: 'mexc_spot', apiSym: u.slice(10), source: 'MEXC', type: 'SPOT', icon: 'MX', color: '#3b82f6', disp: u.slice(10) };
      if (u.startsWith('HTX_SPOT:')) return { exchange: 'htx_spot', apiSym: raw.slice(9).toLowerCase(), source: 'HTX', type: 'SPOT', icon: 'HT', color: '#2563eb', disp: u.slice(9) };
      if (u.startsWith('BINANCE_USDM:')) return { exchange: 'binance_usdm', apiSym: u.slice(13), source: 'Binance', type: 'SWAP', icon: 'B', color: '#f0b90b', disp: u.slice(13) + '.P' };
      if (u.startsWith('BINANCE_COINM:')) return { exchange: 'binance_coinm', apiSym: u.slice(14), source: 'Binance', type: u.endsWith('_PERP') ? 'SWAP' : 'FUTURES', icon: 'B', color: '#f0b90b', disp: u.slice(14) };
      if (u === 'BTC=F' || u === 'MBT=F' || u === 'ETH=F') return { exchange: 'cme', apiSym: u, source: 'CME GLOBEX', type: 'FUTURES', icon: 'CME', color: '#0284c7', disp: u === 'BTC=F' ? 'BTC1!' : (u === 'MBT=F' ? 'MBT1!' : 'ETH1!') };
      return null;
    }

    function formatMultiExchangeDisplay(sym) {
      const info = parseMultiExchangeSymbol(sym);
      if (!info) return null;
      return `${info.disp} (${info.source})`;
    }

    function extractCryptoBaseFromSymbol(sym) {
      const u = String(sym || '').trim().toUpperCase();
      if (!u) return null;
      if (u === 'BTC=F' || u === 'MBT=F') return 'BTC';
      if (u === 'ETH=F') return 'ETH';
      let body = u;
      if (body.includes(':')) body = body.split(':')[1];
      body = body.replace(/^T(?=[A-Z]{3,}USD)/, '').replace(/_PERP$/, '').replace(/_d+$/, '').replace(/[-/_]/g, '');
      const quotes = ['FDUSD', 'USDT', 'USDC', 'USD1', 'BUSD', 'TUSD', 'USD', 'EUR', 'TRY', 'BTC', 'ETH', 'BNB'];
      for (const q of quotes) {
        if (body.endsWith(q) && body.length > q.length) {
          return body.slice(0, -q.length);
        }
      }
      return null;
    }

    window.renderMarketIconHtml = renderMarketIconHtml;
    window.renderBrokerIconHtml = renderBrokerIconHtml;
    window.getMarketLogoUrl = getMarketLogoUrl;
    window.getMarketLogoCandidates = getMarketLogoCandidates;

    const HERO_COIN_INFO = {
      BTC: { name: 'Bitcoin', icon: '₿', color: '#f7931a', rank: '#1' },
      ETH: { name: 'Ethereum', icon: 'Ξ', color: '#627eea', rank: '#2' },
      SOL: { name: 'Solana', icon: '◎', color: '#14f195', textCol: '#000', rank: '#5' },
      BNB: { name: 'BNB', icon: 'B', color: '#f3ba2f', textCol: '#000', rank: '#4' },
      XRP: { name: 'XRP', icon: '✕', color: '#23292f', rank: '#3' },
      DOGE: { name: 'Dogecoin', icon: 'Ð', color: '#c2a633', textCol: '#000', rank: '#8' }
    };

    function buildProductsForBase(baseCoin) {
      const B = String(baseCoin || 'BTC').toUpperCase();
      const coinName = (HERO_COIN_INFO[B] && HERO_COIN_INFO[B].name) || B;
      const futures = [];
      if (B === 'BTC') {
        futures.push(
          { sym: 'BTC=F', label: 'BTC1!', desc: 'Bitcoin CME Futures', source: 'CME GLOBEX', icon: 'CME', color: '#0284c7', type: 'FUTURES' },
          { sym: 'MBT=F', label: 'MBT1!', micro: true, desc: 'Micro Bitcoin Futures', source: 'CME GLOBEX', icon: 'CME', color: '#0284c7', type: 'FUTURES' }
        );
      } else if (B === 'ETH') {
        futures.push(
          { sym: 'ETH=F', label: 'ETH1!', desc: 'Ether CME Futures', source: 'CME GLOBEX', icon: 'CME', color: '#0284c7', type: 'FUTURES' }
        );
      }
      // Add live Binance COIN-M delivery contracts for this base if loaded
      if (typeof binanceAllMarketsState !== 'undefined' && Array.isArray(binanceAllMarketsState.coinm)) {
        binanceAllMarketsState.coinm
          .filter(c => c.base === B && !c.symbol.endsWith('_PERP'))
          .forEach(c => {
            futures.push({
              sym: c.chartSym,
              label: c.symbol,
              desc: c.name || `${coinName} Quarterly Delivery`,
              source: 'Binance',
              icon: 'B',
              color: '#f0b90b',
              textCol: '#000',
              type: 'FUTURES'
            });
          });
      }
      // Always include Binance USD-M Futures contract in Futures list too if no CME
      futures.push({
        sym: `BINANCE_USDM:${B}USDT`,
        label: `${B}USDT`,
        desc: `${coinName} USDⓈ-M Futures`,
        source: 'Binance',
        icon: 'B',
        color: '#f0b90b',
        textCol: '#000',
        type: 'FUTURES'
      });

      const indices = [
        { sym: `BITFINEX_LONGS:t${B}USD`, label: `${B}USDLONGS`, source: 'Bitfinex', icon: 'BF', color: '#16a34a', type: 'INDEX' },
        { sym: `BITFINEX_SHORTS:t${B}USD`, label: `${B}USDSHORTS`, source: 'Bitfinex', icon: 'BF', color: '#ef4444', type: 'INDEX' }
      ];

      const spot = [
        { sym: `${B}USDT`, label: `${B}USDT`, source: 'Binance', icon: 'B', color: '#f0b90b', textCol: '#000', type: 'SPOT' },
        { sym: `COINBASE:${B}-USD`, label: `${B}USD`, source: 'Coinbase', icon: 'C', color: '#2563eb', type: 'SPOT' },
        { sym: `BYBIT_SPOT:${B}USDT`, label: `${B}USDT`, source: 'Bybit', icon: 'BB', color: '#f59e0b', textCol: '#000', type: 'SPOT' },
        { sym: `BITFINEX_SPOT:t${B}USD`, label: `${B}USD`, source: 'Bitfinex', icon: 'BF', color: '#16a34a', type: 'SPOT' },
        { sym: `BITGET_SPOT:${B}USDT`, label: `${B}USDT`, source: 'Bitget', icon: 'BG', color: '#06b6d4', type: 'SPOT' },
        { sym: `GATE_SPOT:${B}_USDT`, label: `${B}USDT`, source: 'Gate.io', icon: 'GT', color: '#0ea5e9', type: 'SPOT' },
        { sym: `MEXC_SPOT:${B}USDT`, label: `${B}USDT`, source: 'MEXC', icon: 'MX', color: '#3b82f6', type: 'SPOT' },
        { sym: `HTX_SPOT:${B.toLowerCase()}usdt`, label: `${B}USDT`, source: 'HTX', icon: 'HT', color: '#1d4ed8', type: 'SPOT' },
        { sym: `${B}USDC`, label: `${B}USDC`, source: 'Binance (USDC)', icon: 'B', color: '#f0b90b', textCol: '#000', type: 'SPOT' },
        { sym: `${B}FDUSD`, label: `${B}FDUSD`, source: 'Binance (FDUSD)', icon: 'B', color: '#f0b90b', textCol: '#000', type: 'SPOT' },
        { sym: `${B}EUR`, label: `${B}EUR`, source: 'Binance (EUR)', icon: 'B', color: '#f0b90b', textCol: '#000', type: 'SPOT' }
      ];

      const swap = [
        { sym: `DELTA:${B}USD`, label: `${B}USD.P`, source: 'Delta Exchange India', icon: 'Δ', color: '#10b981', type: 'SWAP' },
        { sym: `BYBIT_SWAP:${B}USDT`, label: `${B}USDT.P`, source: 'Bybit', icon: 'BB', color: '#f59e0b', textCol: '#000', type: 'SWAP' },
        { sym: `BINANCE_USDM:${B}USDT`, label: `${B}USDT.P`, source: 'Binance', icon: 'B', color: '#f0b90b', textCol: '#000', type: 'SWAP' },
        { sym: `BINANCE_COINM:${B}USD_PERP`, label: `${B}USD.P`, source: 'Binance COIN-M', icon: 'B', color: '#a855f7', type: 'SWAP' },
        { sym: `BITGET_SWAP:${B}USDT`, label: `${B}USDT.P`, source: 'Bitget', icon: 'BG', color: '#06b6d4', type: 'SWAP' },
        { sym: `GATE_SWAP:${B}_USDT`, label: `${B}USDT.P`, source: 'Gate.io', icon: 'GT', color: '#0ea5e9', type: 'SWAP' }
      ];

      return { futures, indices, spot, swap };
    }

    function renderProductsPopover(popoverEl, baseCoin, activeSym, activeTab, onSelect) {
      if (!popoverEl) return;
      const catalog = buildProductsForBase(baseCoin);
      const tabKey = catalog[activeTab] ? activeTab : 'spot';
      const rows = catalog[tabKey] || [];
      const isFutures = tabKey === 'futures';

      popoverEl.innerHTML = `
          <div class="tv-prod-pop-title">Products</div>
          <div class="tv-prod-tabs">
            <button type="button" class="tv-prod-tab ${tabKey === 'futures' ? 'active' : ''}" data-ptab="futures">Futures <span class="tv-prod-tab-cnt">${catalog.futures.length}</span></button>
            <button type="button" class="tv-prod-tab ${tabKey === 'indices' ? 'active' : ''}" data-ptab="indices">Indices <span class="tv-prod-tab-cnt">${catalog.indices.length}</span></button>
            <button type="button" class="tv-prod-tab ${tabKey === 'spot' ? 'active' : ''}" data-ptab="spot">Spot <span class="tv-prod-tab-cnt">${catalog.spot.length}</span></button>
            <button type="button" class="tv-prod-tab ${tabKey === 'swap' ? 'active' : ''}" data-ptab="swap">Swap <span class="tv-prod-tab-cnt">${catalog.swap.length}</span></button>
          </div>
          <div class="tv-prod-cols-head ${isFutures ? '' : 'two-col'}">
            <span>Symbol</span>
            ${isFutures ? '<span>Description</span>' : ''}
            <span>Source</span>
          </div>
          <div class="tv-prod-list">
            ${rows.map(r => `
              <div class="tv-prod-row ${isFutures ? '' : 'two-col'} ${String(r.sym).toUpperCase() === String(activeSym).toUpperCase() ? 'active' : ''}" data-prod-sym="${escapeAlertHtml(r.sym)}">
                <span class="tv-prod-sym">${escapeAlertHtml(r.label)}${r.micro ? '<span class="tv-prod-micro">MICRO</span>' : ''}</span>
                ${isFutures ? `<span class="tv-prod-desc">${escapeAlertHtml(r.desc || '')}</span>` : ''}
                <span class="tv-prod-source"><span class="tv-prod-ex-ico" style="background:${r.color};color:${r.textCol || '#fff'};">${escapeAlertHtml(r.icon)}</span><span>${escapeAlertHtml(r.source)}</span></span>
              </div>
            `).join('')}
          </div>
        `;

      popoverEl.querySelectorAll('.tv-prod-tab').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          renderProductsPopover(popoverEl, baseCoin, activeSym, btn.dataset.ptab, onSelect);
        });
      });

      popoverEl.querySelectorAll('.tv-prod-row').forEach(rowEl => {
        rowEl.addEventListener('click', (e) => {
          e.stopPropagation();
          const sym = rowEl.dataset.prodSym;
          const found = rows.find(x => x.sym === sym);
          if (found && onSelect) onSelect(found);
        });
      });
    }

    async function loadMultiExchangeKlines(symbol, interval = '15m', chartIndex = 0, isSilentPoll = false) {
      const info = parseMultiExchangeSymbol(symbol);
      if (!info) return;
      const chart = app.charts[chartIndex];
      if (!chart) return;
      const reqId = isSilentPoll ? (chart.activeReqId || 0) : (chart.activeReqId = (chart.activeReqId || 0) + 1);

      if (!isSilentPoll && chart.watermark) {
        chart.watermark.innerText = `Loading ${info.disp} (${info.source}) ${interval}...`;
      }

      try {
        const resp = await fetch(`/api/exchange/klines?exchange=${encodeURIComponent(info.exchange)}&symbol=${encodeURIComponent(info.apiSym)}&interval=${encodeURIComponent(interval)}&limit=400`);
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const data = await resp.json();
        if (reqId !== chart.activeReqId) return;
        const candles = Array.isArray(data.candles) ? data.candles : [];
        if (!candles.length) throw new Error(`No candles available on ${info.source} for ${info.disp}`);

        const prevSymbol = chart.symbol;
        app.datasets[symbol] = candles;
        if (!app.datasetNativeTimeframes) app.datasetNativeTimeframes = {};
        app.datasetNativeTimeframes[symbol] = binanceIntervalToTf(interval);
        app.binanceCrypto = symbol;

        if (!isSilentPoll && prevSymbol && prevSymbol !== symbol && app.replay) {
          app.replay.currentTs = null;
          if (typeof pauseReplay === 'function') pauseReplay();
        }

        let finalCandles = candles;
        const reqTf = chart.timeframe || binanceIntervalToTf(interval);
        if (chart.tickBarsMode && chart.tickBarsCount > 0) {
          finalCandles = buildSyntheticTickBarsFromCandles(candles, chart.tickBarsCount);
          chart._curBarTickCount = 0;
        } else if (reqTf && Math.abs(reqTf - binanceIntervalToTf(interval)) > 0.002) {
          finalCandles = resampleData(candles, reqTf);
        }
        chart.symbol = symbol;
        chart.timeframe = reqTf;
        chart.candles = finalCandles;
        if (!isSilentPoll) chart.scrollOffset = chart.getDefaultRightShiftOffset();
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

        if (!isSilentPoll) {
          loadDrawingsForChart(chart);
        }
        chart.rebindDrawings();
        chart.render();

        const lastCandle = candles[candles.length - 1];
        const firstCandle = candles[0];
        const chgPct = (firstCandle && firstCandle[1] > 0) ? ((lastCandle[4] - firstCandle[1]) / firstCandle[1]) * 100 : 0;
        if (app.watchlistQuotes) {
          app.watchlistQuotes[symbol] = { price: lastCandle[4], changePct: chgPct };
        }
        updateMarketTopbar(symbol, lastCandle);

        if (!isSilentPoll) {
          stopMultiExchangePolling();
          multiExchangePollTimer = setInterval(() => {
            if (app.mode === 'market' && chart.symbol === symbol) {
              loadMultiExchangeKlines(symbol, interval, chartIndex, true);
            } else {
              stopMultiExchangePolling();
            }
          }, 6000);
        }
      } catch (err) {
        if (!isSilentPoll && chart.watermark) {
          chart.watermark.innerText = `${info.source}: ${err.message}`;
        }
      }
    }

    // Wire Chart Topbar Products Switcher
    function updateChartProductsPill(symbol) {
      const wrap = document.getElementById('chartProductsDropdown');
      if (!wrap) return;
      const base = extractCryptoBaseFromSymbol(symbol);
      const isCryptoOrBtcFut = base && (isMultiExchangeSymbol(symbol) || isBinanceCryptoSymbol(symbol) || symbol === 'BTC=F' || symbol === 'MBT=F' || symbol === 'ETH=F');
      if (!isCryptoOrBtcFut) {
        wrap.style.display = 'none';
        wrap.classList.remove('open');
        return;
      }
      wrap.style.display = 'inline-flex';
      const info = parseMultiExchangeSymbol(symbol) || { source: 'Binance', type: 'SPOT', icon: 'B', color: '#f0b90b' };
      const dot = document.getElementById('chartProdSrcDot');
      const lbl = document.getElementById('chartProdSrcLabel');
      const tag = document.getElementById('chartProdTypeLabel');
      if (dot) {
        dot.textContent = info.icon;
        dot.style.background = info.color;
        dot.style.color = (info.color === '#f0b90b' || info.color === '#f59e0b' || info.color === '#14f195') ? '#000' : '#fff';
      }
      if (lbl) lbl.textContent = info.source;
      if (tag) tag.textContent = info.type;
    }

    // ====== CRYPTO HERO SYMBOL SHOWCASE & AREA PREVIEW CHART ======
    const cryptoHeroState = {
      base: 'BTC',
      sym: 'BTCUSDT',
      label: 'BTCUSDT',
      source: 'Binance',
      type: 'SPOT',
      icon: 'B',
      color: '#f0b90b',
      textCol: '#000',
      activeTab: 'spot',
      tf: '15m',
      limit: 96,
      candles: [],
      hoverIdx: -1,
      wired: false
    };

    function drawCryptoHeroCanvas() {
      const canvas = document.getElementById('tvCryptoHeroCanvas');
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);

      const W = rect.width;
      const H = rect.height;
      ctx.clearRect(0, 0, W, H);

      const candles = cryptoHeroState.candles || [];
      if (candles.length < 2) {
        ctx.fillStyle = '#787b86';
        ctx.font = '12px Inter, sans-serif';
        ctx.fillText('Loading live exchange chart...', 16, 30);
        return;
      }

      const padL = 12, padR = 76, padT = 18, padB = 26;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;

      const closes = candles.map(c => c[4]);
      const firstClose = closes[0];
      const lastClose = closes[closes.length - 1];
      const isUp = lastClose >= firstClose;
      const lineCol = isUp ? '#089981' : '#f23645';

      let minP = Math.min(...closes);
      let maxP = Math.max(...closes);
      if (maxP === minP) { maxP += 1; minP -= 1; }
      const margin = (maxP - minP) * 0.08;
      minP -= margin;
      maxP += margin;

      const xOf = i => padL + (i / (candles.length - 1)) * plotW;
      const yOf = p => padT + (1 - (p - minP) / (maxP - minP)) * plotH;

      // Subtle horizontal grid + right price labels
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      ctx.fillStyle = '#787b86';
      ctx.font = '10.5px Inter, monospace';
      ctx.textAlign = 'left';
      for (let g = 0; g <= 4; g++) {
        const val = minP + ((maxP - minP) * g) / 4;
        const y = yOf(val);
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(W - padR, y);
        ctx.stroke();
        ctx.fillText(formatPrice(val, cryptoHeroState.sym), W - padR + 6, y + 3.5);
      }

      // Prev close dotted reference line
      const prevY = yOf(firstClose);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.moveTo(padL, prevY);
      ctx.lineTo(W - padR, prevY);
      ctx.stroke();
      ctx.restore();

      // Gradient Area fill
      const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      grad.addColorStop(0, isUp ? 'rgba(8, 153, 129, 0.34)' : 'rgba(242, 54, 69, 0.34)');
      grad.addColorStop(1, isUp ? 'rgba(8, 153, 129, 0.0)' : 'rgba(242, 54, 69, 0.0)');
      ctx.beginPath();
      ctx.moveTo(xOf(0), padT + plotH);
      candles.forEach((c, i) => ctx.lineTo(xOf(i), yOf(c[4])));
      ctx.lineTo(xOf(candles.length - 1), padT + plotH);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Area Line
      ctx.beginPath();
      candles.forEach((c, i) => {
        const x = xOf(i), y = yOf(c[4]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Last price pill on right axis
      const lastY = yOf(lastClose);
      ctx.fillStyle = lineCol;
      ctx.fillRect(W - padR + 2, lastY - 9, padR - 4, 18);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10.5px Inter, monospace';
      ctx.fillText(formatPrice(lastClose, cryptoHeroState.sym), W - padR + 6, lastY + 3.5);

      // Bottom time axis labels
      ctx.fillStyle = '#787b86';
      ctx.font = '10px Inter, sans-serif';
      ctx.textAlign = 'center';
      const ticks = 6;
      for (let t = 0; t <= ticks; t++) {
        const idx = Math.floor((t / ticks) * (candles.length - 1));
        const dt = new Date(candles[idx][0] * 1000);
        const lbl = (cryptoHeroState.tf === '1d')
          ? dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
        ctx.fillText(lbl, xOf(idx), H - 8);
      }

      // Hover crosshair & tooltip
      if (cryptoHeroState.hoverIdx >= 0 && cryptoHeroState.hoverIdx < candles.length) {
        const hc = candles[cryptoHeroState.hoverIdx];
        const hx = xOf(cryptoHeroState.hoverIdx);
        const hy = yOf(hc[4]);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.moveTo(hx, padT);
        ctx.lineTo(hx, padT + plotH);
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(hx, hy, 4, 0, Math.PI * 2);
        ctx.fillStyle = lineCol;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const dt = new Date(hc[0] * 1000);
        const txt = `${formatPrice(hc[4], cryptoHeroState.sym)}  •  ${dt.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })}`;
        ctx.font = 'bold 11px Inter, sans-serif';
        const tw = ctx.measureText(txt).width + 16;
        const bx = Math.min(Math.max(padL + 4, hx - tw / 2), W - padR - tw - 4);
        ctx.fillStyle = '#1e222d';
        ctx.fillRect(bx, padT + 4, tw, 22);
        ctx.strokeStyle = '#363c4e';
        ctx.strokeRect(bx, padT + 4, tw, 22);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.fillText(txt, bx + 8, padT + 19);
      }
    }

    async function loadCryptoHeroPreview() {
      const sym = cryptoHeroState.sym;
      const coinMeta = HERO_COIN_INFO[cryptoHeroState.base] || { name: cryptoHeroState.base, icon: cryptoHeroState.base.slice(0, 2), color: '#2962ff', rank: 'TOP' };

      const avEl = document.getElementById('tvCryptoHeroAvatar');
      if (avEl) {
        const heroSym = (cryptoHeroState.base || 'BTC') + 'USDT';
        avEl.textContent = '';
        avEl.style.background = 'transparent';
        avEl.innerHTML = (typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(heroSym, 38) : '';
      }
      const rkEl = document.getElementById('tvCryptoHeroRank');
      if (rkEl) rkEl.textContent = coinMeta.rank;
      const nmEl = document.getElementById('tvCryptoHeroName');
      if (nmEl) nmEl.textContent = coinMeta.name;
      const symLbl = document.getElementById('heroProdSymLabel');
      if (symLbl) symLbl.textContent = cryptoHeroState.label;
      const srcDot = document.getElementById('heroProdSrcDot');
      if (srcDot) {
        const heroSym = (cryptoHeroState.base || 'BTC') + 'USDT';
        srcDot.textContent = '';
        srcDot.style.background = 'transparent';
        srcDot.innerHTML = (typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(heroSym, 16) : '';
      }
      const srcLbl = document.getElementById('heroProdSrcLabel');
      if (srcLbl) srcLbl.textContent = cryptoHeroState.source;
      const typeLbl = document.getElementById('heroProdTypeLabel');
      if (typeLbl) typeLbl.textContent = cryptoHeroState.type;

      try {
        let candles = [];
        const mxInfo = parseMultiExchangeSymbol(sym);
        if (mxInfo && mxInfo.exchange !== 'cme') {
          const resp = await fetch(`/api/exchange/klines?exchange=${encodeURIComponent(mxInfo.exchange)}&symbol=${encodeURIComponent(mxInfo.apiSym)}&interval=${encodeURIComponent(cryptoHeroState.tf)}&limit=${cryptoHeroState.limit}`);
          if (resp.ok) {
            const j = await resp.json();
            candles = Array.isArray(j.candles) ? j.candles : [];
          }
        } else if (mxInfo && mxInfo.exchange === 'cme') {
          const yRange = cryptoHeroState.tf === '1d' ? (cryptoHeroState.limit > 100 ? '1y' : '3mo') : (cryptoHeroState.tf === '4h' ? '1mo' : '5d');
          const yIv = cryptoHeroState.tf === '4h' ? '60m' : cryptoHeroState.tf;
          const resp = await fetch(`/api/yahoo/chart?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(yIv)}&range=${encodeURIComponent(yRange)}`);
          if (resp.ok) {
            const j = await resp.json();
            candles = Array.isArray(j.candles) ? j.candles : [];
          }
        } else {
          const resp = await fetch(`/api/binance/klines?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(cryptoHeroState.tf)}&limit=${cryptoHeroState.limit}&market=spot`);
          if (resp.ok) {
            const raw = await resp.json();
            if (Array.isArray(raw)) {
              candles = raw.map(k => [Math.floor(k[0] / 1000), parseFloat(k[1]), parseFloat(k[2]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[5])]);
            }
          }
        }

        cryptoHeroState.candles = candles;
        if (candles.length >= 2) {
          const first = candles[0][4];
          const last = candles[candles.length - 1][4];
          const pct = first > 0 ? ((last - first) / first) * 100 : 0;
          const pEl = document.getElementById('tvCryptoHeroPrice');
          const cEl = document.getElementById('tvCryptoHeroChg');
          const isIndex = cryptoHeroState.type === 'INDEX';
          if (pEl) pEl.textContent = (isIndex ? '' : '$') + formatPrice(last, sym);
          if (cEl) {
            cEl.textContent = `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
            cEl.className = 'tv-crypto-hero-chg ' + (pct >= 0 ? 'up' : 'down');
          }
        }
        drawCryptoHeroCanvas();
      } catch (err) {
        console.warn('[CryptoHero] preview err:', err.message);
      }
    }

    function wireTvProductsSwitchers() {
      if (cryptoHeroState.wired) return;
      cryptoHeroState.wired = true;

      // 1. Hero Products Dropdown
      const heroDrop = document.getElementById('heroProductsDropdown');
      const heroBtn = document.getElementById('btnHeroProducts');
      const heroPop = document.getElementById('heroProductsPopover');
      if (heroBtn && heroDrop && heroPop) {
        heroBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const opening = !heroDrop.classList.contains('open');
          document.querySelectorAll('.tv-prod-dropdown.open').forEach(d => d.classList.remove('open'));
          if (opening) {
            heroDrop.classList.add('open');
            const startTab = cryptoHeroState.type === 'SWAP' ? 'swap' : (cryptoHeroState.type === 'FUTURES' ? 'futures' : (cryptoHeroState.type === 'INDEX' ? 'indices' : 'spot'));
            renderProductsPopover(heroPop, cryptoHeroState.base, cryptoHeroState.sym, startTab, (chosen) => {
              cryptoHeroState.sym = chosen.sym;
              cryptoHeroState.label = chosen.label;
              cryptoHeroState.source = chosen.source;
              cryptoHeroState.type = chosen.type;
              cryptoHeroState.icon = chosen.icon;
              cryptoHeroState.color = chosen.color;
              cryptoHeroState.textCol = chosen.textCol || '#fff';
              heroDrop.classList.remove('open');
              loadCryptoHeroPreview();
            });
          }
        });
      }

      // 2. Chart Topbar Products Dropdown
      const chartDrop = document.getElementById('chartProductsDropdown');
      const chartBtn = document.getElementById('btnChartProducts');
      const chartPop = document.getElementById('chartProductsPopover');
      if (chartBtn && chartDrop && chartPop) {
        chartBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const opening = !chartDrop.classList.contains('open');
          document.querySelectorAll('.tv-prod-dropdown.open').forEach(d => d.classList.remove('open'));
          if (opening) {
            const curSym = (app.charts && app.charts[0] && app.charts[0].symbol) || app.binanceCrypto || 'BTCUSDT';
            const base = extractCryptoBaseFromSymbol(curSym) || 'BTC';
            const info = parseMultiExchangeSymbol(curSym) || { type: 'SPOT' };
            const startTab = info.type === 'SWAP' ? 'swap' : (info.type === 'FUTURES' ? 'futures' : (info.type === 'INDEX' ? 'indices' : 'spot'));
            chartDrop.classList.add('open');
            renderProductsPopover(chartPop, base, curSym, startTab, (chosen) => {
              chartDrop.classList.remove('open');
              const tf = (app.charts && app.charts[0] && app.charts[0].timeframe) || 15;
              loadMarketSymbol(chosen.sym, tf, 0);
            });
          }
        });
      }

      // Close on outside click
      document.addEventListener('click', () => {
        document.querySelectorAll('.tv-prod-dropdown.open').forEach(d => d.classList.remove('open'));
      });

      // Quick Coin Switcher Pills (BTC, ETH, SOL, BNB, XRP, DOGE)
      document.querySelectorAll('#tvCryptoHeroCoinPills .tv-crypto-coin-pill').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#tvCryptoHeroCoinPills .tv-crypto-coin-pill').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          const c = btn.dataset.heroCoin || 'BTC';
          cryptoHeroState.base = c;
          cryptoHeroState.sym = c + 'USDT';
          cryptoHeroState.label = c + 'USDT';
          cryptoHeroState.source = 'Binance';
          cryptoHeroState.type = 'SPOT';
          cryptoHeroState.icon = 'B';
          cryptoHeroState.color = '#f0b90b';
          cryptoHeroState.textCol = '#000';
          loadCryptoHeroPreview();
        });
      });

      // Timeframe tabs
      document.querySelectorAll('#tvCryptoHeroTfTabs .tv-crypto-tf-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#tvCryptoHeroTfTabs .tv-crypto-tf-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          cryptoHeroState.tf = btn.dataset.heroTf || '15m';
          cryptoHeroState.limit = parseInt(btn.dataset.heroLim, 10) || 96;
          loadCryptoHeroPreview();
        });
      });

      // Full chart launch button
      const fullBtn = document.getElementById('btnHeroOpenFullChart');
      if (fullBtn) {
        fullBtn.addEventListener('click', () => launchHomeAsset(cryptoHeroState.sym));
      }

      // Interactive hover on Hero canvas
      const canvas = document.getElementById('tvCryptoHeroCanvas');
      if (canvas) {
        canvas.addEventListener('mousemove', (e) => {
          const rect = canvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const plotW = rect.width - 88;
          const ratio = Math.max(0, Math.min(1, (x - 12) / plotW));
          const len = cryptoHeroState.candles.length;
          if (len > 1) {
            cryptoHeroState.hoverIdx = Math.round(ratio * (len - 1));
            drawCryptoHeroCanvas();
          }
        });
        canvas.addEventListener('mouseleave', () => {
          cryptoHeroState.hoverIdx = -1;
          drawCryptoHeroCanvas();
        });
      }
    }

    // ====== BINANCE COMPLETE ALL-MARKETS CONTROLLER (2,200+ LIVE MARKETS) ======
    const binanceAllMarketsState = {
      loaded: false,
      loading: false,
      spot: [],
      usdm: [],
      coinm: [],
      counts: { spot: 0, usdm: 0, coinm: 0, total: 0 },
      quoteCounts: {},
      tagCounts: {},
      activeTab: 'spot',
      activeQuote: 'ALL',
      activeSector: 'ALL',
      searchQuery: '',
      sortCol: 'usdVolume',
      sortDir: 'desc',
      page: 1,
      pageSize: 50
    };

    const BINANCE_COIN_COLORS = ['#f7931a', '#627eea', '#14f195', '#f3ba2f', '#2563eb', '#8b5cf6', '#ec4899', '#06b6d4', '#10b981', '#ef4444', '#f97316', '#0ea5e9'];
    function getBinanceAvatarColor(base) {
      const known = getMarketMeta((base || '') + 'USDT');
      if (known && known.color) return known.color;
      let h = 0;
      const str = String(base || 'X');
      for (let i = 0; i < str.length; i++) h = ((h << 5) - h) + str.charCodeAt(i);
      return BINANCE_COIN_COLORS[Math.abs(h) % BINANCE_COIN_COLORS.length];
    }

    function formatCompactUsd(v) {
      if (!v || !isFinite(v) || v <= 0) return '--';
      if (v >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T';
      if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
      if (v >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
      if (v >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
      return '$' + v.toFixed(0);
    }

    function formatBinanceRowPrice(val, quote) {
      if (val === undefined || val === null || isNaN(val)) return '--';
      const q = String(quote || 'USDT').toUpperCase();
      const isUsd = (q === 'USDT' || q === 'USDC' || q === 'FDUSD' || q === 'USD' || q === 'USD1' || q === 'U');
      const pfx = isUsd ? '$' : (q === 'EUR' ? '€' : (q === 'JPY' ? '¥' : ''));
      const abs = Math.abs(val);
      let str;
      if (abs > 0 && abs < 0.0001) str = val.toFixed(8);
      else if (abs > 0 && abs < 0.01) str = val.toFixed(6);
      else if (abs > 0 && abs < 1) str = val.toFixed(4);
      else if (abs < 100) str = val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
      else str = val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return pfx + str;
    }

    function renderBinanceExtraCategoryBoxes() {
      if (!binanceAllMarketsState.loaded) return;
      const usdtSpot = binanceAllMarketsState.spot.filter(s => s.quote === 'USDT');

      const renderBox = (containerId, items, mode = 'spot') => {
        const el = document.getElementById(containerId);
        if (!el) return;
        el.innerHTML = '';
        if (!items || items.length === 0) {
          el.innerHTML = '<div style="color:#787b86;font-size:12px;padding:12px 0;text-align:center;">No live Binance instruments found</div>';
          return;
        }
        items.slice(0, 6).forEach(item => {
          const up = (item.changePct || 0) >= 0;
          const sign = up ? '+' : '';
          const bg = getBinanceAvatarColor(item.base);
          const iconTxt = (item.base || 'C').slice(0, 3);
          const fs = iconTxt.length > 2 ? '9px' : '11px';
          const textCol = (bg === '#f3ba2f' || bg === '#14f195' || bg === '#eab308') ? '#000' : '#fff';
          const subRight = mode === 'usdm'
            ? `<span class="bn-funding-pill" title="8h Funding Rate">FR ${((item.fundingRate || 0) * 100 >= 0 ? '+' : '') + ((item.fundingRate || 0) * 100).toFixed(4)}%</span>`
            : (mode === 'coinm' ? `<span class="bn-funding-pill">${escapeAlertHtml(item.symbol.endsWith('_PERP') ? 'PERP' : 'DLV')}</span>` : '');

          const row = document.createElement('div');
          row.className = 'mover-row';
          row.innerHTML = `
              <div class="mover-left">
                ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(item.chartSym || (item.base ? (item.base + 'USDT') : item.symbol), 26, iconTxt, bg) : `<span class="mover-avatar" style="background:${bg};color:${textCol};font-size:${fs};">${escapeAlertHtml(iconTxt)}</span>`}
                <div class="mover-info">
                  <span class="mover-sym">${escapeAlertHtml(item.name || item.base)}</span>
                  <span class="mover-sub">${escapeAlertHtml(mode === 'spot' ? (item.base + '/' + item.quote) : item.symbol)}</span>
                </div>
              </div>
              <div class="mover-right">
                ${subRight}
                <span class="mover-price">${formatBinanceRowPrice(item.price, item.quote)}</span>
                <span class="tv-pct-badge ${up ? 'up' : 'down'}">${sign}${(item.changePct || 0).toFixed(2)}%</span>
              </div>
            `;
          row.addEventListener('click', () => launchHomeAsset(item.chartSym || item.symbol));
          el.appendChild(row);
        });
      };

      const rwaInfra = usdtSpot.filter(s => s.tags.includes('RWA') || s.tags.includes('Infrastructure'));
      const gamingNft = usdtSpot.filter(s => s.tags.includes('Gaming') || s.tags.includes('NFT'));
      const launchSeed = usdtSpot.filter(s => s.tags.includes('Launchpool') || s.tags.includes('Launchpad') || s.tags.includes('Seed'));
      const ecoPos = usdtSpot.filter(s => s.tags.includes('Solana') || s.tags.includes('BSC') || s.tags.includes('Payments') || s.tags.includes('pos'));

      renderBox('cryptoRwaInfraList', rwaInfra, 'spot');
      renderBox('cryptoGamingNftList', gamingNft, 'spot');
      renderBox('cryptoLaunchSeedList', launchSeed, 'spot');
      renderBox('cryptoEcoStocksList', ecoPos, 'spot');
      renderBox('cryptoUsdmFuturesList', binanceAllMarketsState.usdm, 'usdm');
      renderBox('cryptoCoinmFundingList', binanceAllMarketsState.coinm, 'coinm');
    }

    function renderBinanceAllMarketsTable() {
      const tbody = document.getElementById('bnAllMarketsTbody');
      if (!tbody) return;

      const st = binanceAllMarketsState;
      const badgeEl = document.getElementById('bnTotalMarketsBadge');
      if (badgeEl && st.loaded) {
        badgeEl.textContent = `${st.counts.total.toLocaleString()} LIVE MARKETS`;
      }
      const setTxt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
      if (st.loaded) {
        setTxt('bnCntSpot', st.counts.spot.toLocaleString());
        setTxt('bnCntUsdm', st.counts.usdm.toLocaleString());
        setTxt('bnCntCoinm', st.counts.coinm.toLocaleString());
        setTxt('bnCntAll', st.counts.total.toLocaleString());
      }

      // Toggle Quote filter visibility cleanly (relevant for Spot & All)
      const quoteRow = document.getElementById('bnQuoteFilters');
      if (quoteRow) quoteRow.style.display = (st.activeTab === 'coinm') ? 'none' : 'flex';

      const colHead = document.getElementById('bnColMcapHead');
      if (colHead) {
        colHead.textContent = st.activeTab === 'usdm' ? '8h Funding Rate ↕' : (st.activeTab === 'coinm' ? 'Contract Type' : 'Market Cap / Funding ↕');
      }

      // Gather source pool
      let pool = [];
      if (st.activeTab === 'spot') pool = st.spot;
      else if (st.activeTab === 'usdm') pool = st.usdm;
      else if (st.activeTab === 'coinm') pool = st.coinm;
      else pool = [...st.spot, ...st.usdm, ...st.coinm];

      // Apply Quote filter
      if (st.activeQuote !== 'ALL' && st.activeTab !== 'coinm') {
        const majorQuotes = new Set(['USDT', 'USDC', 'FDUSD', 'BTC', 'ETH', 'BNB', 'EUR', 'TRY', 'JPY', 'BRL']);
        if (st.activeQuote === 'FIAT_OTHER') {
          pool = pool.filter(m => !majorQuotes.has(m.quote));
        } else {
          pool = pool.filter(m => m.quote === st.activeQuote);
        }
      }

      // Apply Official Binance Sector filter
      if (st.activeSector !== 'ALL') {
        pool = pool.filter(m => Array.isArray(m.tags) && m.tags.includes(st.activeSector));
      }

      // Apply Search query
      const q = (st.searchQuery || '').trim().toLowerCase();
      if (q) {
        pool = pool.filter(m =>
          (m.symbol && m.symbol.toLowerCase().includes(q)) ||
          (m.base && m.base.toLowerCase().includes(q)) ||
          (m.name && m.name.toLowerCase().includes(q)) ||
          (m.quote && m.quote.toLowerCase().includes(q)) ||
          (Array.isArray(m.tags) && m.tags.some(t => t.toLowerCase().includes(q)))
        );
      }

      // Apply Sorting
      const sorted = pool.slice().sort((a, b) => {
        const dir = st.sortDir === 'asc' ? 1 : -1;
        if (st.sortCol === 'symbol') return dir * String(a.symbol || '').localeCompare(String(b.symbol || ''));
        const getNum = (x) => {
          if (st.sortCol === 'usdVolume') return x.usdVolume !== undefined ? x.usdVolume : (x.quoteVolume || 0);
          if (st.sortCol === 'mcap') return x.market === 'usdm' ? (x.fundingRate || 0) : (x.mcap || 0);
          return x[st.sortCol] || 0;
        };
        return dir * (getNum(a) - getNum(b));
      });

      const totalFiltered = sorted.length;
      const totalPages = Math.max(1, Math.ceil(totalFiltered / st.pageSize));
      if (st.page > totalPages) st.page = totalPages;
      if (st.page < 1) st.page = 1;

      const startIdx = (st.page - 1) * st.pageSize;
      const pageItems = sorted.slice(startIdx, startIdx + st.pageSize);

      const pageInfo = document.getElementById('bnPageInfo');
      if (pageInfo) {
        pageInfo.textContent = totalFiltered === 0
          ? 'Showing 0 markets (try clearing filters)'
          : `Showing ${startIdx + 1}–${Math.min(startIdx + st.pageSize, totalFiltered)} of ${totalFiltered.toLocaleString()} Binance markets`;
      }
      const pageNumEl = document.getElementById('bnPageNum');
      if (pageNumEl) pageNumEl.textContent = `Page ${st.page} / ${totalPages}`;
      const prevBtn = document.getElementById('bnPagePrev');
      const nextBtn = document.getElementById('bnPageNext');
      if (prevBtn) prevBtn.disabled = st.page <= 1;
      if (nextBtn) nextBtn.disabled = st.page >= totalPages;

      if (pageItems.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:#787b86;">No matching Binance markets found for this filter.</td></tr>';
        return;
      }

      const frag = document.createDocumentFragment();
      pageItems.forEach(item => {
        const up = (item.changePct || 0) >= 0;
        const sign = up ? '+' : '';
        const bg = getBinanceAvatarColor(item.base);
        const textCol = (bg === '#f3ba2f' || bg === '#14f195' || bg === '#eab308') ? '#000' : '#fff';
        const iconTxt = (item.base || 'C').slice(0, 3);
        const fs = iconTxt.length > 2 ? '9px' : '11px';

        const mktBadge = item.market === 'usdm'
          ? '<span class="bn-mkt-badge usdm">USDⓈ-M</span>'
          : (item.market === 'coinm' ? '<span class="bn-mkt-badge coinm">COIN-M</span>' : '<span class="bn-mkt-badge">SPOT</span>');

        const tagChips = (item.tags || []).slice(0, 2).map(t =>
          `<span class="bn-tag-chip">${escapeAlertHtml(t.replace('Layer1_Layer2', 'L1/L2').replace('mining-zone', 'PoW'))}</span>`
        ).join('');

        const volUsd = item.usdVolume !== undefined ? item.usdVolume : (item.quoteVolume || 0);
        let col6Html = '--';
        if (item.market === 'usdm') {
          const frPct = (item.fundingRate || 0) * 100;
          col6Html = `<span class="${frPct >= 0 ? 'bn-fund-pos' : 'bn-fund-neg'}">${frPct >= 0 ? '+' : ''}${frPct.toFixed(4)}%</span>`;
        } else if (item.market === 'coinm') {
          col6Html = `<span class="bn-tag-chip">${escapeAlertHtml(item.symbol.endsWith('_PERP') ? 'Perpetual' : 'Delivery')}</span>`;
        } else {
          col6Html = item.mcap > 0 ? formatCompactUsd(item.mcap) : '--';
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
              <div class="bn-pair-cell">
                ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(item.chartSym || (item.base ? (item.base + 'USDT') : item.symbol), 28, iconTxt, bg) : `<span class="mover-avatar" style="background:${bg};color:${textCol};font-size:${fs};width:28px;height:28px;min-width:28px;">${escapeAlertHtml(iconTxt)}</span>`}
                <div class="bn-pair-meta">
                  <div class="bn-pair-top">
                    <span class="bn-pair-sym">${escapeAlertHtml(item.market === 'coinm' ? item.symbol : item.base)}</span>
                    ${item.market !== 'coinm' ? `<span class="bn-pair-quote">/${escapeAlertHtml(item.quote)}</span>` : ''}
                    ${mktBadge}
                    ${tagChips}
                  </div>
                  <span class="bn-pair-name">${escapeAlertHtml(item.name || item.symbol)}</span>
                </div>
              </div>
            </td>
            <td class="bn-price-val">${formatBinanceRowPrice(item.price, item.quote)}</td>
            <td><span class="tv-pct-badge ${up ? 'up' : 'down'}">${sign}${(item.changePct || 0).toFixed(2)}%</span></td>
            <td class="bn-hl-val">${formatBinanceRowPrice(item.high, item.quote)} / ${formatBinanceRowPrice(item.low, item.quote)}</td>
            <td class="bn-price-val">${formatCompactUsd(volUsd)}</td>
            <td>${col6Html}</td>
            <td><button type="button" class="bn-chart-btn">Chart ↗</button></td>
          `;
        tr.addEventListener('click', () => launchHomeAsset(item.chartSym || item.symbol));
        frag.appendChild(tr);
      });
      tbody.innerHTML = '';
      tbody.appendChild(frag);
    }

    let bnExplorerWired = false;
    function wireBinanceExplorerControls() {
      if (bnExplorerWired) return;
      bnExplorerWired = true;

      // Market Type Tabs
      document.querySelectorAll('#bnMarketTabs .bn-mtab').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#bnMarketTabs .bn-mtab').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          binanceAllMarketsState.activeTab = btn.dataset.bnTab || 'spot';
          binanceAllMarketsState.page = 1;
          renderBinanceAllMarketsTable();
        });
      });

      // Quote Currency Filter Pills
      document.querySelectorAll('#bnQuoteFilters .bn-fpill').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#bnQuoteFilters .bn-fpill').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          binanceAllMarketsState.activeQuote = btn.dataset.bnQuote || 'ALL';
          binanceAllMarketsState.page = 1;
          renderBinanceAllMarketsTable();
        });
      });

      // Sector Filter Pills
      document.querySelectorAll('#bnSectorFilters .bn-fpill').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#bnSectorFilters .bn-fpill').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          binanceAllMarketsState.activeSector = btn.dataset.bnSector || 'ALL';
          binanceAllMarketsState.page = 1;
          renderBinanceAllMarketsTable();
        });
      });

      // Search input
      const searchEl = document.getElementById('bnMarketSearchInput');
      if (searchEl) {
        searchEl.addEventListener('input', () => {
          binanceAllMarketsState.searchQuery = searchEl.value || '';
          binanceAllMarketsState.page = 1;
          renderBinanceAllMarketsTable();
        });
      }

      // Column Sorting
      document.querySelectorAll('.bn-table thead th[data-bn-sort]').forEach(th => {
        th.addEventListener('click', () => {
          const col = th.dataset.bnSort;
          if (binanceAllMarketsState.sortCol === col) {
            binanceAllMarketsState.sortDir = binanceAllMarketsState.sortDir === 'desc' ? 'asc' : 'desc';
          } else {
            binanceAllMarketsState.sortCol = col;
            binanceAllMarketsState.sortDir = (col === 'symbol') ? 'asc' : 'desc';
          }
          document.querySelectorAll('.bn-table thead th[data-bn-sort]').forEach(h => h.classList.remove('sorted'));
          th.classList.add('sorted');
          binanceAllMarketsState.page = 1;
          renderBinanceAllMarketsTable();
        });
      });

      // Pagination
      const prevBtn = document.getElementById('bnPagePrev');
      const nextBtn = document.getElementById('bnPageNext');
      if (prevBtn) prevBtn.addEventListener('click', () => {
        if (binanceAllMarketsState.page > 1) {
          binanceAllMarketsState.page--;
          renderBinanceAllMarketsTable();
        }
      });
      if (nextBtn) nextBtn.addEventListener('click', () => {
        binanceAllMarketsState.page++;
        renderBinanceAllMarketsTable();
      });

      // Quick-jump buttons on Sector/Futures boxes scroll smoothly to Explorer with that filter applied!
      document.querySelectorAll('[data-bn-jump-sector]').forEach(el => {
        el.addEventListener('click', () => {
          const sec = el.dataset.bnJumpSector;
          binanceAllMarketsState.activeTab = 'spot';
          binanceAllMarketsState.activeSector = sec || 'ALL';
          binanceAllMarketsState.activeQuote = 'USDT';
          binanceAllMarketsState.page = 1;
          document.querySelectorAll('#bnMarketTabs .bn-mtab').forEach(b => b.classList.toggle('active', b.dataset.bnTab === 'spot'));
          document.querySelectorAll('#bnQuoteFilters .bn-fpill').forEach(b => b.classList.toggle('active', b.dataset.bnQuote === 'USDT'));
          document.querySelectorAll('#bnSectorFilters .bn-fpill').forEach(b => b.classList.toggle('active', b.dataset.bnSector === sec));
          renderBinanceAllMarketsTable();
          const target = document.getElementById('tvBinanceAllMarketsSection');
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });

      document.querySelectorAll('[data-bn-jump-tab]').forEach(el => {
        el.addEventListener('click', () => {
          const tab = el.dataset.bnJumpTab || 'usdm';
          binanceAllMarketsState.activeTab = tab;
          binanceAllMarketsState.activeSector = 'ALL';
          binanceAllMarketsState.activeQuote = 'ALL';
          binanceAllMarketsState.page = 1;
          document.querySelectorAll('#bnMarketTabs .bn-mtab').forEach(b => b.classList.toggle('active', b.dataset.bnTab === tab));
          document.querySelectorAll('#bnQuoteFilters .bn-fpill').forEach(b => b.classList.toggle('active', b.dataset.bnQuote === 'ALL'));
          document.querySelectorAll('#bnSectorFilters .bn-fpill').forEach(b => b.classList.toggle('active', b.dataset.bnSector === 'ALL'));
          renderBinanceAllMarketsTable();
          const target = document.getElementById('tvBinanceAllMarketsSection');
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    }

    async function fetchBinanceAllMarkets() {
      if (binanceAllMarketsState.loading) return;
      binanceAllMarketsState.loading = true;
      wireBinanceExplorerControls();
      try {
        const resp = await fetch('/api/binance/all-markets');
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const data = await resp.json();
        binanceAllMarketsState.spot = Array.isArray(data.spot) ? data.spot : [];
        binanceAllMarketsState.usdm = Array.isArray(data.usdm) ? data.usdm : [];
        binanceAllMarketsState.coinm = Array.isArray(data.coinm) ? data.coinm : [];
        binanceAllMarketsState.counts = data.counts || {
          spot: binanceAllMarketsState.spot.length,
          usdm: binanceAllMarketsState.usdm.length,
          coinm: binanceAllMarketsState.coinm.length,
          total: binanceAllMarketsState.spot.length + binanceAllMarketsState.usdm.length + binanceAllMarketsState.coinm.length
        };
        binanceAllMarketsState.quoteCounts = data.quoteCounts || {};
        binanceAllMarketsState.tagCounts = data.tagCounts || {};
        binanceAllMarketsState.loaded = true;

        // Register ALL Spot, USD-M, and COIN-M symbols into dynamicBinanceSet, dynamicMarketMeta, dynamicBinanceList & watchlistQuotes
        const existingInList = new Set((dynamicBinanceList || []).map(x => x.symbol));
        const registerMarket = (m) => {
          const sym = m.chartSym || m.symbol;
          if (typeof dynamicBinanceSet !== 'undefined') dynamicBinanceSet.add(sym);
          const disp = m.market === 'usdm'
            ? `${m.base}/${m.quote} PERP`
            : (m.market === 'coinm' ? m.symbol.replace('_PERP', ' PERP') : `${m.base}/${m.quote}`);
          const col = getBinanceAvatarColor(m.base);
          if (!dynamicMarketMeta[sym]) {
            dynamicMarketMeta[sym] = {
              symbol: sym,
              display: disp,
              name: m.name || disp,
              category: m.market === 'usdm' ? 'USDⓈ-M Perp' : (m.market === 'coinm' ? 'COIN-M Fut' : `Spot (${m.quote})`),
              icon: (m.base || 'C').slice(0, 3),
              color: col,
              group: 'crypto'
            };
          }
          if (!existingInList.has(sym)) {
            existingInList.add(sym);
            dynamicBinanceList.push(dynamicMarketMeta[sym]);
          }
          if (app.watchlistQuotes) {
            app.watchlistQuotes[sym] = {
              price: m.price,
              changePct: m.changePct,
              volume: m.usdVolume || m.quoteVolume || 0
            };
          }
        };

        binanceAllMarketsState.spot.forEach(registerMarket);
        binanceAllMarketsState.usdm.forEach(registerMarket);
        binanceAllMarketsState.coinm.forEach(registerMarket);

        renderBinanceExtraCategoryBoxes();
        renderBinanceAllMarketsTable();
        if (typeof renderCryptoCategories === 'function') renderCryptoCategories();
      } catch (err) {
        console.warn('[Binance All Markets] Load warning:', err.message);
      } finally {
        binanceAllMarketsState.loading = false;
      }
    }

    // ====== ALL FOREX MARKETS EXPLORER (192 CURRENCY PAIRS) ======
    let fxActiveFilter = 'all';
    let fxSearchQuery = '';
    let fxExplorerWired = false;

    function renderForexAllMarketsTable() {
      const tbody = document.getElementById('fxAllMarketsTbody');
      if (!tbody) return;

      const q = fxSearchQuery.trim().toUpperCase();
      let list = FOREX_LIST.filter(f => f.category !== 'Commodity');

      if (fxActiveFilter === 'majors') {
        list = list.filter(f => f.category === 'Major' || (f.symbol.startsWith('USD') && ['EURUSD=X', 'GBPUSD=X', 'USDJPY=X', 'AUDUSD=X', 'USDCAD=X', 'USDCHF=X', 'NZDUSD=X'].includes(f.symbol)) || f.symbol.endsWith('USD=X'));
      } else if (fxActiveFilter === 'inr') {
        list = list.filter(f => f.category === 'INR Cross' || f.symbol.includes('INR'));
      } else if (fxActiveFilter === 'europe') {
        list = list.filter(f => f.symbol.startsWith('EUR') || f.symbol.startsWith('GBP') || f.symbol.startsWith('CHF') || f.category === 'Minor Cross');
      } else if (fxActiveFilter === 'asia') {
        list = list.filter(f => f.symbol.includes('SGD') || f.symbol.includes('HKD') || f.symbol.includes('JPY') || f.symbol.includes('CNH') || f.symbol.includes('KRW') || f.symbol.includes('TWD') || f.symbol.includes('THB') || f.symbol.includes('MYR') || f.symbol.includes('IDR') || f.symbol.includes('PHP') || f.symbol.includes('VND') || f.symbol.includes('PKR') || f.symbol.includes('BDT') || f.symbol.includes('LKR') || f.symbol.includes('NPR') || f.symbol.includes('KHR') || f.symbol.includes('LAK') || f.symbol.includes('MNT') || f.symbol.includes('MMK'));
      } else if (fxActiveFilter === 'mena') {
        list = list.filter(f => f.symbol.includes('AED') || f.symbol.includes('SAR') || f.symbol.includes('QAR') || f.symbol.includes('KWD') || f.symbol.includes('BHD') || f.symbol.includes('OMR') || f.symbol.includes('JOD') || f.symbol.includes('EGP') || f.symbol.includes('MAD') || f.symbol.includes('LBP') || f.symbol.includes('ILS') || f.symbol.includes('TRY') || f.symbol.includes('NGN') || f.symbol.includes('KES') || f.symbol.includes('GHS') || f.symbol.includes('TZS') || f.symbol.includes('UGX') || f.symbol.includes('RWF') || f.symbol.includes('ZMW') || f.symbol.includes('BWP') || f.symbol.includes('NAD') || f.symbol.includes('MUR') || f.symbol.includes('ZAR'));
      } else if (fxActiveFilter === 'americas') {
        list = list.filter(f => f.symbol.includes('BRL') || f.symbol.includes('MXN') || f.symbol.includes('CLP') || f.symbol.includes('COP') || f.symbol.includes('PEN') || f.symbol.includes('ARS') || f.symbol.includes('CRC') || f.symbol.includes('UYU') || f.symbol.includes('DOP') || f.symbol.includes('BOB') || f.symbol.includes('GTQ') || f.symbol.includes('HNL') || f.symbol.includes('NIO') || f.symbol.includes('PAB') || f.symbol.includes('BBD') || f.symbol.includes('JMD') || f.symbol.includes('TTD') || f.symbol.includes('BZD'));
      } else if (fxActiveFilter === 'crosses') {
        list = list.filter(f => f.category === 'Minor Cross' || (!f.symbol.startsWith('USD') && !f.symbol.endsWith('USD=X') && !f.symbol.includes('INR')));
      }

      if (q) {
        list = list.filter(f =>
          f.symbol.toUpperCase().includes(q) ||
          (f.display || '').toUpperCase().includes(q) ||
          (f.name || '').toUpperCase().includes(q) ||
          (f.category || '').toUpperCase().includes(q)
        );
      }

      const badge = document.getElementById('fxTotalMarketsBadge');
      if (badge) {
        badge.textContent = `${list.length} / ${FOREX_LIST.filter(f => f.category !== 'Commodity').length} CURRENCY PAIRS`;
      }

      if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:24px;color:#64748b;font-size:12px;">No matching currency pairs found</td></tr>`;
        return;
      }

      tbody.innerHTML = list.map(item => {
        const qObj = (app.watchlistQuotes && app.watchlistQuotes[item.symbol]) || {};
        const price = (typeof qObj.price === 'number') ? formatPrice(qObj.price, item.symbol) : '--';
        const chg = (typeof qObj.changePct === 'number') ? qObj.changePct : 0;
        const isUp = chg >= 0;
        const chgTxt = (typeof qObj.changePct === 'number') ? `${isUp ? '+' : ''}${chg.toFixed(2)}%` : '--%';
        const chgClass = (typeof qObj.changePct === 'number') ? (isUp ? 'up' : 'down') : '';
        const iconTxt = String(item.icon || item.display.slice(0, 2));
        const fs = iconTxt.length > 2 ? '8px' : (iconTxt.length > 1 ? '9px' : '10px');
        const iconBg = item.color || '#0284c7';
        const rawTicker = item.symbol.replace('=X', '');

        return `
          <tr class="bn-tr" data-sym="${escapeAlertHtml(item.symbol)}" style="cursor:pointer;">
            <td>
              <div style="display:flex;align-items:center;gap:8px;">
                ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(item.symbol, 24) : `<span class="crypto-icon-badge is-blank-icon" style="width:24px;height:24px;"></span>`}
                <div>
                  <div style="font-weight:700;color:#f1f5f9;font-size:12.5px;">${escapeAlertHtml(item.display || item.symbol)}</div>
                  <div style="font-size:10px;color:#64748b;">${escapeAlertHtml(rawTicker)}</div>
                </div>
              </div>
            </td>
            <td style="color:#94a3b8;font-size:11.5px;">${escapeAlertHtml(item.name || item.display)}</td>
            <td style="text-align:right;font-weight:700;color:#f1f5f9;font-size:12px;">${escapeAlertHtml(price)}</td>
            <td style="text-align:right;">
              <span class="bm-chg ${chgClass}" style="font-size:11px;font-weight:700;padding:2px 6px;border-radius:4px;">${escapeAlertHtml(chgTxt)}</span>
            </td>
            <td style="text-align:right;">
              <span class="bm-tag" style="font-size:10px;">${escapeAlertHtml(item.category || 'Forex')}</span>
            </td>
          </tr>
        `;
      }).join('');

      tbody.querySelectorAll('.bn-tr').forEach(tr => {
        tr.addEventListener('click', () => {
          const sym = tr.dataset.sym;
          if (sym) launchHomeAsset(sym);
        });
      });
    }

    function wireForexExplorerEvents() {
      if (fxExplorerWired) return;
      fxExplorerWired = true;

      const fxInp = document.getElementById('fxMarketSearchInput');
      if (fxInp) {
        fxInp.addEventListener('input', () => {
          fxSearchQuery = fxInp.value || '';
          renderForexAllMarketsTable();
        });
      }
      document.querySelectorAll('#fxSubPills .bn-fpill').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#fxSubPills .bn-fpill').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          fxActiveFilter = btn.dataset.fxFilter || 'all';
          renderForexAllMarketsTable();
        });
      });
    }

    // ====== STOCKS COUNTRY SELECTOR ENGINE (SINGLE COUNTRY + CRISP SVG FLAGS) ======
    // (Reuses crisp COUNTRY_FLAGS_SVG defined globally)
    const STOCKS_COUNTRIES = [
      { id: 'india', code: 'IN', name: 'India', exch: 'NSE', color: '#089981', mode: 'india' },
      { id: 'us', code: 'US', name: 'United States', exch: 'NASDAQ / NYSE', color: '#2563eb', mode: 'us' },
      { id: 'uk', code: 'GB', name: 'United Kingdom', exch: 'LSE', color: '#830051', mode: 'world_filter', match: s => s.symbol.endsWith('.L') },
      { id: 'germany', code: 'DE', name: 'Germany', exch: 'XETRA', color: '#008fd3', mode: 'world_filter', match: s => s.symbol.endsWith('.DE') },
      { id: 'france', code: 'FR', name: 'France', exch: 'Euronext Paris', color: '#1e293b', mode: 'world_filter', match: s => s.symbol.endsWith('.PA') },
      { id: 'japan', code: 'JP', name: 'Japan', exch: 'Tokyo TSE', color: '#eb0a1e', mode: 'world_filter', match: s => s.symbol.endsWith('.T') },
      { id: 'hongkong', code: 'HK', name: 'Hong Kong / China', exch: 'HKEX', color: '#ff6a00', mode: 'world_filter', match: s => s.symbol.endsWith('.HK') },
      { id: 'switzerland', code: 'CH', name: 'Switzerland', exch: 'SIX Swiss', color: '#dc2626', mode: 'world_filter', match: s => s.symbol.endsWith('.SW') },
      { id: 'netherlands', code: 'NL', name: 'Netherlands', exch: 'Euronext AMS', color: '#0284c7', mode: 'world_filter', match: s => s.symbol.endsWith('.AS') },
      { id: 'korea', code: 'KR', name: 'South Korea', exch: 'KRX', color: '#1428a0', mode: 'world_filter', match: s => s.symbol.endsWith('.KS') },
      { id: 'taiwan', code: 'TW', name: 'Taiwan', exch: 'TWSE', color: '#b91c1c', mode: 'world_filter', match: s => s.symbol.endsWith('.TW') },
      { id: 'australia', code: 'AU', name: 'Australia', exch: 'ASX', color: '#e65100', mode: 'world_filter', match: s => s.symbol.endsWith('.AX') },
      { id: 'canada', code: 'CA', name: 'Canada', exch: 'Toronto TSX', color: '#0051a5', mode: 'world_filter', match: s => s.symbol.endsWith('.TO') },
      { id: 'denmark', code: 'DK', name: 'Denmark', exch: 'OMX CPH', color: '#001965', mode: 'world_filter', match: s => s.symbol.endsWith('.CO') }
    ];

    let activeStocksCountryId = 'india';

    function getCountryFlagSvg(countryId) {
      return COUNTRY_FLAGS_SVG[countryId] || COUNTRY_FLAGS_SVG.india;
    }

    function syncStocksCountryButton(countryId) {
      const c = STOCKS_COUNTRIES.find(x => x.id === countryId) || STOCKS_COUNTRIES[0];
      activeStocksCountryId = c.id;
      const flagEl = document.getElementById('stocksCountryFlag');
      const lblEl = document.getElementById('stocksCountryLabel');
      if (flagEl) flagEl.innerHTML = getCountryFlagSvg(c.id);
      if (lblEl) lblEl.textContent = c.name;
    }

    function renderCountryFilteredStocks(countryObj) {
      const listEl = document.getElementById('tvCountryFilteredList');
      const codeEl = document.getElementById('tvCountrySecCode');
      const titleEl = document.getElementById('tvCountrySecTitle');
      const badgeEl = document.getElementById('tvCountrySecBadge');
      if (!listEl || !countryObj || typeof WORLD_STOCKS_LIST === 'undefined') return;

      const items = WORLD_STOCKS_LIST.filter(countryObj.match);
      if (codeEl) {
        codeEl.innerHTML = getCountryFlagSvg(countryObj.id);
        codeEl.style.background = 'transparent';
        codeEl.style.padding = '0';
        codeEl.style.borderRadius = '50%';
        codeEl.style.overflow = 'hidden';
      }
      if (titleEl) titleEl.textContent = `${countryObj.name} Stocks (${items.length}) ›`;
      if (badgeEl) badgeEl.textContent = countryObj.exch.toUpperCase();

      listEl.innerHTML = '';
      items.forEach(meta => {
        const sym = meta.symbol;
        const q = app.watchlistQuotes ? app.watchlistQuotes[sym] : null;
        const price = (q && q.price !== undefined && !isNaN(q.price)) ? formatPrice(q.price, sym) : '--';
        const pct = (q && typeof q.changePct === 'number' && !isNaN(q.changePct)) ? q.changePct : null;
        const isUp = pct === null ? true : pct >= 0;
        const pctStr = pct === null ? '--%' : `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
        const fs = meta.icon.length > 2 ? '9px' : '11px';

        const row = document.createElement('div');
        row.className = 'mover-row';
        row.innerHTML = `
            <div class="mover-left">
              ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(meta.symbol, 26, meta.icon, meta.color) : `<span class="mover-avatar" style="background:${meta.color};color:#fff;font-size:${fs};">${escapeAlertHtml(meta.icon)}</span>`}
              <div class="mover-info">
                <span class="mover-sym">${escapeAlertHtml(meta.name)}</span>
                <span class="mover-sub">${escapeAlertHtml(meta.display)} • ${escapeAlertHtml(meta.category)}</span>
              </div>
            </div>
            <div class="mover-right">
              <span class="mover-price">${price}</span>
              <span class="tv-pct-badge ${isUp ? 'up' : 'down'}">${pctStr}</span>
            </div>
          `;
        row.addEventListener('click', () => launchHomeAsset(sym));
        listEl.appendChild(row);
      });

      // Update Top 5 benchmark strip to this country's live stocks
      const bmStrip = document.getElementById('homeBenchmarkStrip');
      if (bmStrip && items.length > 0) {
        const topSyms = items.slice(0, 5).map(x => x.symbol);
        bmStrip.dataset.stripMode = 'country_' + countryObj.id;
        bmStrip.innerHTML = topSyms.map(sym => {
          const m = getMarketMeta(sym) || items.find(x => x.symbol === sym);
          const disp = (m && m.display) ? m.display : formatDisplaySymbol(sym);
          const iconTxt = m ? m.icon : disp.slice(0, 3);
          const iconBg = m ? m.color : '#2962ff';
          const fs = iconTxt.length > 3 ? '8px' : (iconTxt.length > 2 ? '9px' : '10px');
          return `
              <div class="bm-card" data-sym="${sym}">
                <div class="bm-top">
                  <div class="bm-sym-wrap">
                    ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(sym, 20, iconTxt, iconBg) : `<span class="crypto-icon-badge" style="width:20px;height:20px;background:${iconBg};font-size:${fs};color:#fff;">${escapeAlertHtml(iconTxt)}</span>`}
                    <span class="bm-name">${escapeAlertHtml(disp)}</span>
                  </div>
                  <span class="bm-tag">${escapeAlertHtml(countryObj.code)}</span>
                </div>
                <div class="bm-spark-wrap"><svg class="bm-spark" viewBox="0 0 120 20" preserveAspectRatio="none"><polyline fill="none" stroke="#2962ff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="2,12 24,14 46,9 68,11 92,6 118,4"></polyline></svg></div>
                <div class="bm-bottom"><span class="bm-price" data-bm-price="${sym}">--</span><span class="bm-chg" data-bm-chg="${sym}">--%</span></div>
              </div>`;
        }).join('');
        bmStrip.querySelectorAll('.bm-card').forEach(c => c.addEventListener('click', () => { if (c.dataset.sym) launchHomeAsset(c.dataset.sym); }));
        if (typeof updateBenchmarkCards === 'function') updateBenchmarkCards();
      }

      // Fetch live quotes for any unpriced stocks in this selected country
      const missingSyms = items.map(x => x.symbol).filter(sym => !(app.watchlistQuotes && app.watchlistQuotes[sym] && app.watchlistQuotes[sym].price > 0));
      if (missingSyms.length > 0 && !countryObj._fetchingQuotes) {
        countryObj._fetchingQuotes = true;
        fetch('/api/yahoo/quotes?symbols=' + encodeURIComponent(missingSyms.join(',')))
          .then(r => r.ok ? r.json() : null)
          .then(data => {
            const qMap = (data && data.quotes) ? data.quotes : data;
            if (qMap && typeof qMap === 'object' && app.watchlistQuotes) {
              Object.keys(qMap).forEach(s => {
                const q = qMap[s];
                if (q && q.price > 0) app.watchlistQuotes[s] = { price: q.price, changePct: q.changePct || 0 };
              });
              if (activeStocksCountryId === countryObj.id) renderCountryFilteredStocks(countryObj);
            }
          })
          .catch(() => { })
          .finally(() => { countryObj._fetchingQuotes = false; });
      }
    }

    function renderStocksCountryMenu(filterText = '') {
      const listEl = document.getElementById('stocksCountryList');
      if (!listEl) return;
      const q = String(filterText || '').trim().toLowerCase();
      const filtered = STOCKS_COUNTRIES.filter(c =>
        !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || c.exch.toLowerCase().includes(q)
      );
      listEl.innerHTML = filtered.map(c => `
          <div class="tv-country-item ${c.id === activeStocksCountryId ? 'active' : ''}" data-country-id="${c.id}">
            <div class="tv-country-item-left">
              <span class="tv-country-flag">${getCountryFlagSvg(c.id)}</span>
              <span>${escapeAlertHtml(c.name)}</span>
            </div>
            <span class="tv-country-exch">${escapeAlertHtml(c.exch)}</span>
          </div>
        `).join('');

      listEl.querySelectorAll('.tv-country-item').forEach(item => {
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          const cid = item.dataset.countryId;
          const drop = document.getElementById('stocksCountryDropdown');
          if (drop) drop.classList.remove('open');
          selectStocksCountry(cid);
        });
      });
    }

    let stocksCountryWired = false;
    function wireStocksCountryDropdown() {
      if (stocksCountryWired) return;
      stocksCountryWired = true;
      syncStocksCountryButton(activeStocksCountryId || 'india');
      const drop = document.getElementById('stocksCountryDropdown');
      const btn = document.getElementById('btnStocksCountry');
      const search = document.getElementById('stocksCountrySearch');
      if (btn && drop) {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const opening = !drop.classList.contains('open');
          document.querySelectorAll('.tv-country-dropdown.open, .tv-prod-dropdown.open').forEach(d => d.classList.remove('open'));
          if (opening) {
            drop.classList.add('open');
            if (search) { search.value = ''; search.focus(); }
            renderStocksCountryMenu('');
          }
        });
      }
      if (search) {
        search.addEventListener('click', (e) => e.stopPropagation());
        search.addEventListener('input', () => renderStocksCountryMenu(search.value));
      }
      document.addEventListener('click', () => {
        if (drop) drop.classList.remove('open');
      });
    }

    const UNIVERSAL_CATEGORY_CONFIG = {
      stocks: {
        title: 'Stocks',
        tagline: 'Real-time equities by country — select any market from the country selector to view live benchmarks, sectors & charts.',
        benchmarks: ['^NSEI', '^NSEBANK', 'RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS'],
        groups: []
      },
      indices: {
        title: 'Global Indices',
        tagline: 'Real-time 39 global indices — India, US mega-caps, Europe & Asian equity benchmarks.',
        benchmarks: ['^NSEI', '^BSESN', '^GSPC', '^NDX', '^N225'],
        groups: [
          { id: 'indicesIndiaList', syms: ['^NSEI', '^BSESN', '^NSEBANK', '^CNXIT', '^CNXAUTO', 'NIFTY_MIDCAP_100.NS'] },
          { id: 'indicesUsList', syms: ['^GSPC', '^NDX', '^DJI', '^RUT', '^VIX'] },
          { id: 'indicesEuropeList', syms: ['^GDAXI', '^FTSE', '^FCHI', '^STOXX50E', 'FTSEMIB.MI'] },
          { id: 'indicesAsiaList', syms: ['^N225', '^HSI', '000001.SS', '^AXJO', '^KS11'] }
        ]
      },
      india: {
        title: 'Stocks',
        tagline: 'Real-time 82+ NSE India stocks — large-caps, mid-caps, banking, IT, autos & top volume movers.',
        benchmarks: ['^NSEI', '^NSEBANK', 'RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS'],
        groups: [
          { id: 'indiaBankingList', syms: ['HDFCBANK.NS', 'ICICIBANK.NS', 'SBIN.NS', 'KOTAKBANK.NS', 'AXISBANK.NS', 'BAJFINANCE.NS'] },
          { id: 'indiaItList', syms: ['TCS.NS', 'INFY.NS', 'HCLTECH.NS', 'WIPRO.NS', 'TECHM.NS', 'PERSISTENT.NS'] },
          { id: 'indiaAutoEnergyList', syms: ['RELIANCE.NS', 'TATAMOTORS.NS', 'MARUTI.NS', 'M&M.NS', 'TATAPOWER.NS', 'ONGC.NS'] },
          { id: 'indiaConsumerList', syms: ['ITC.NS', 'HINDUNILVR.NS', 'TITAN.NS', 'ASIANPAINT.NS', 'ETERNAL.NS', 'TRENT.NS'] }
        ]
      },
      us: {
        title: 'Stocks',
        tagline: 'Real-time 74 pure US equities — Magnificent 7, semiconductors, AI hardware, consumer & cloud titans.',
        benchmarks: ['AAPL', 'NVDA', 'MSFT', 'AMZN', 'TSLA'],
        groups: [
          { id: 'usMag7List', syms: ['AAPL', 'NVDA', 'MSFT', 'AMZN', 'GOOGL', 'META', 'TSLA'] },
          { id: 'usSemisList', syms: ['NVDA', 'AMD', 'AVGO', 'QCOM', 'INTC', 'MU', 'ASML'] },
          { id: 'usConsumerList', syms: ['TSLA', 'NFLX', 'DIS', 'NKE', 'SBUX', 'MCD', 'COST'] },
          { id: 'usFinanceHealthList', syms: ['JPM', 'BRK-B', 'V', 'LLY', 'JNJ', 'UNH', 'WMT'] }
        ]
      },
      world: {
        title: 'Stocks',
        tagline: 'Real-time 34 world giants — European luxury, UK energy, Japanese automotive & global leaders.',
        benchmarks: ['ASML.AS', 'SHEL.L', 'AZN.L', '7203.T', 'SAP.DE'],
        groups: [
          { id: 'worldEuropeList', syms: ['ASML.AS', 'SAP.DE', 'MC.PA', 'NESN.SW', 'LIN', 'NOVO-B.CO'] },
          { id: 'worldUkList', syms: ['SHEL.L', 'AZN.L', 'HSBA.L', 'ULVR.L', 'BP.L', 'RIO.L'] },
          { id: 'worldAsiaList', syms: ['7203.T', '6758.T', '005930.KS', '9988.HK', 'TSM', '6861.T'] },
          { id: 'worldIndustrialList', syms: ['7203.T', 'RACE', 'SIE.DE', 'AIR.PA', 'SU.PA', 'SAN.MC'] }
        ]
      },
      etfs: {
        title: 'ETFs & Index Funds',
        tagline: 'Real-time 43 global & Indian ETFs — benchmark tracking, tech, commodities, bonds & emerging markets.',
        benchmarks: ['SPY', 'QQQ', 'GLD', 'NIFTYBEES.NS', 'VOO'],
        groups: [
          { id: 'etfsIndexList', syms: ['SPY', 'QQQ', 'VOO', 'IWM', 'DIA', 'NIFTYBEES.NS'] },
          { id: 'etfsSectorList', syms: ['XLK', 'XLF', 'XLE', 'SOXX', 'IBB', 'BANKBEES.NS'] },
          { id: 'etfsCommodityList', syms: ['GLD', 'SLV', 'USO', 'UNG', 'GOLDBEES.NS', 'SILVERBEES.NS'] },
          { id: 'etfsGlobalList', syms: ['EEM', 'EWJ', 'INDA', 'VGK', 'VTI', 'VT'] }
        ]
      },
      crypto: {
        title: 'Binance Crypto Markets',
        tagline: 'Real-time 2,200+ Binance markets — All Spot pairs (USDT, USDC, FDUSD, BTC, EUR, Fiat), USDⓈ-M & COIN-M Perpetual Futures, Live Funding Rates & all official Binance sectors.',
        benchmarks: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT']
      },
      forex: {
        title: 'Forex & Currencies',
        tagline: 'Real-time 39 currency pairs — USD majors, Indian Rupee crosses, Euro/Pound crosses & EM currencies.',
        benchmarks: ['EURUSD=X', 'GBPUSD=X', 'USDJPY=X', 'USDINR=X', 'DX-Y.NYB'],
        groups: [
          { id: 'forexMajorsList', syms: ['EURUSD=X', 'GBPUSD=X', 'USDJPY=X', 'USDCHF=X', 'AUDUSD=X', 'USDCAD=X'] },
          { id: 'forexInrList', syms: ['USDINR=X', 'EURINR=X', 'GBPINR=X', 'JPYINR=X'] },
          { id: 'forexCrossesList', syms: ['EURGBP=X', 'EURJPY=X', 'GBPJPY=X', 'AUDNZD=X', 'EURCHF=X'] },
          { id: 'forexEmList', syms: ['AUDUSD=X', 'NZDUSD=X', 'USDSGD=X', 'USDZAR=X', 'DX-Y.NYB'] }
        ]
      },
      commodities: {
        title: 'Commodities (Metals, Energy, Agriculture)',
        tagline: 'Real-time 26 physical commodities — Gold, Silver, Crude Oil, Natural Gas, Copper & agricultural softs.',
        benchmarks: ['XAUUSD', 'XAGUSD', 'CL=F', 'NG=F', 'HG=F'],
        groups: [
          { id: 'commPreciousList', syms: ['XAUUSD', 'XAGUSD', 'GC=F', 'SI=F', 'PL=F', 'PA=F'] },
          { id: 'commEnergyList', syms: ['CL=F', 'BZ=F', 'NG=F', 'HO=F', 'RB=F'] },
          { id: 'commMetalsList', syms: ['HG=F', 'ALI=F'] },
          { id: 'commAgriList', syms: ['ZC=F', 'ZW=F', 'ZS=F', 'KC=F', 'SB=F', 'CC=F'] }
        ]
      },
      futures: {
        title: 'Futures & Derivatives',
        tagline: 'Real-time financial derivatives — Index E-Mini, energy futures, metal futures, bond futures & agriculture.',
        benchmarks: ['ES=F', 'NQ=F', 'CL=F', 'GC=F', 'ZN=F'],
        groups: [
          { id: 'futIndexList', syms: ['ES=F', 'NQ=F', 'YM=F', 'RTY=F'] },
          { id: 'futEnergyMetalList', syms: ['CL=F', 'GC=F', 'NG=F', 'SI=F', 'HG=F'] },
          { id: 'futBondsList', syms: ['ZN=F', 'ZB=F', 'ZF=F', 'ZT=F'] },
          { id: 'futAgriList', syms: ['ZC=F', 'ZW=F', 'ZS=F', 'CC=F', 'CT=F'] }
        ]
      },
      bonds: {
        title: 'Bonds & Treasury Yields',
        tagline: 'Real-time sovereign debt instruments — US 10Y/30Y/5Y Treasury yields, bond futures & corporate bond ETFs.',
        benchmarks: ['^TNX', '^TYX', 'ZN=F', 'TLT', 'HYG'],
        groups: [
          { id: 'bondsYieldsList', syms: ['^TNX', '^FVX', '^TYX', '^IRX'] },
          { id: 'bondsFuturesList', syms: ['ZN=F', 'ZB=F', 'ZF=F', 'ZT=F'] },
          { id: 'bondsEtfsList', syms: ['TLT', 'HYG', 'BND', 'LQD'] },
          { id: 'bondsPolicyList', syms: ['^TNX', 'ZN=F', 'TLT', 'HYG'] }
        ]
      },
      overview: {
        title: 'Markets Overview',
        tagline: 'Real-time 500+ Crypto, 80+ NSE India Stocks, 70+ US Stocks, 34 World Blue-Chips, 43 ETFs, 39 Global Indices, 39 Forex, 26 Commodities, Index/FX/Crypto Futures & Bonds — backtest with Bar Replay, Pro Drawings & Alerts.',
        benchmarks: ['BTCUSDT', 'EURUSD=X', 'XAUUSD', '^NSEI', '^NSEBANK']
      },
      all: {
        title: 'Markets Overview',
        tagline: 'Real-time 500+ Crypto, 80+ NSE India Stocks, 70+ US Stocks, 34 World Blue-Chips, 43 ETFs, 39 Global Indices, 39 Forex, 26 Commodities, Index/FX/Crypto Futures & Bonds — backtest with Bar Replay, Pro Drawings & Alerts.',
        benchmarks: ['BTCUSDT', 'EURUSD=X', 'XAUUSD', '^NSEI', '^NSEBANK']
      }
    };

    function renderUniversalCategoryBoxes() {
      const renderGroupRows = (containerId, syms) => {
        const el = document.getElementById(containerId);
        if (!el) return;
        el.innerHTML = '';
        syms.forEach(sym => {
          const q = app.watchlistQuotes ? app.watchlistQuotes[sym] : null;
          const meta = getMarketMeta(sym);
          const disp = (meta && meta.display) ? meta.display : formatDisplaySymbol(sym);
          const name = (meta && meta.name) ? meta.name : disp;
          const iconTxt = meta ? meta.icon : disp.slice(0, 3);
          const iconBg = meta ? meta.color : '#2962ff';
          const fs = iconTxt.length > 3 ? '8px' : (iconTxt.length > 2 ? '9px' : '11px');
          const unit = meta?.unit || '';
          const pfx = (unit === 'USD' || sym.endsWith('USDT') || sym === 'GC=F' || sym === 'CL=F' || sym === 'SI=F' || sym === 'NG=F' || sym === 'HG=F' || sym.endsWith('=F') || (typeof US_STOCKS_LIST !== 'undefined' && US_STOCKS_LIST.some(x => x.symbol === sym))) ? '$' : (unit === 'INR' || sym.endsWith('.NS')) ? '₹' : (sym.startsWith('EUR') ? '€' : (sym.startsWith('GBP') ? '£' : ''));
          const price = (q && typeof q.price === 'number') ? formatPrice(q.price, sym) : '--';
          const chg = (q && typeof q.changePct === 'number') ? q.changePct : 0;
          const isUp = chg >= 0;
          const cls = isUp ? 'up' : 'down';
          const chgTxt = (q && typeof q.changePct === 'number') ? `${isUp ? '+' : ''}${chg.toFixed(2)}%` : '--%';
          const rawTicker = sym.replace('.NS', '').replace('=X', '').replace('^', '').replace('USDT', '');

          const row = document.createElement('div');
          row.className = 'mover-row';
          row.innerHTML = `
              <div class="mover-left">
                ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(sym, 26, iconTxt, iconBg) : `<span class="tv-sym-avatar" style="background:${iconBg};font-size:${fs};">${escapeAlertHtml(iconTxt)}</span>`}
                <div class="tv-row-info">
                  <div class="tv-row-name-line"><span class="mover-sym">${escapeAlertHtml(name)}</span></div>
                  <span class="tv-ticker-pill">${escapeAlertHtml(rawTicker)}</span>
                </div>
              </div>
              <div class="mover-right">
                <span class="mover-price">${pfx}${escapeAlertHtml(price)}${unit ? `<span class="tv-unit">${unit}</span>` : ''}</span>
                <span class="tv-pct-badge ${cls}">${escapeAlertHtml(chgTxt)}</span>
              </div>
            `;
          row.addEventListener('click', () => launchHomeAsset(sym));
          el.appendChild(row);
        });
      };

      Object.keys(UNIVERSAL_CATEGORY_CONFIG).forEach(k => {
        const cfg = UNIVERSAL_CATEGORY_CONFIG[k];
        if (cfg.groups) {
          cfg.groups.forEach(g => renderGroupRows(g.id, g.syms));
        }
      });
    }


    function renderCryptoCategories() {
      const layer1El = document.getElementById('cryptoLayer1List');
      const defiEl = document.getElementById('cryptoDefiList');
      const memeEl = document.getElementById('cryptoMemeList');
      const aiL2El = document.getElementById('cryptoAiL2List');
      const volEl = document.getElementById('cryptoVolumeLeadersList');
      const statsEl = document.getElementById('cryptoStatsList');

      const renderCoinGroup = (container, symbols) => {
        if (!container) return;
        container.innerHTML = '';
        symbols.forEach(sym => {
          const q = app.watchlistQuotes ? app.watchlistQuotes[sym] : null;
          const meta = getMarketMeta(sym);
          const disp = (meta && meta.display) ? meta.display : sym.replace('USDT', '/USDT');
          const name = (meta && meta.name) ? meta.name : disp;
          const iconTxt = meta ? meta.icon : disp.slice(0, 2);
          const iconBg = meta ? meta.color : '#2962ff';
          const fs = iconTxt.length > 2 ? '8px' : (iconTxt.length > 1 ? '9px' : '11px');
          const price = (q && typeof q.price === 'number') ? formatPrice(q.price, sym) : '--';
          const chg = (q && typeof q.changePct === 'number') ? q.changePct : 0;
          const isUp = chg >= 0;
          const cls = isUp ? 'up' : 'down';
          const chgTxt = (q && typeof q.changePct === 'number') ? `${isUp ? '+' : ''}${chg.toFixed(2)}%` : '--%';
          const rawTicker = sym.replace('USDT', '');

          const row = document.createElement('div');
          row.className = 'mover-row';
          row.innerHTML = `
              <div class="mover-left">
                ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(sym, 26, iconTxt, iconBg) : `<span class="tv-sym-avatar" style="background:${iconBg};font-size:${fs};">${escapeAlertHtml(iconTxt)}</span>`}
                <div class="tv-row-info">
                  <div class="tv-row-name-line"><span class="mover-sym">${escapeAlertHtml(name)}</span></div>
                  <span class="tv-ticker-pill">${escapeAlertHtml(rawTicker)}/USDT</span>
                </div>
              </div>
              <div class="mover-right">
                <span class="mover-price">$${escapeAlertHtml(price)}<span class="tv-unit">USD</span></span>
                <span class="tv-pct-badge ${cls}">${escapeAlertHtml(chgTxt)}</span>
              </div>
            `;
          row.addEventListener('click', () => launchHomeAsset(sym));
          container.appendChild(row);
        });
      };

      if (layer1El) {
        renderCoinGroup(layer1El, ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'AVAXUSDT', 'SUIUSDT']);
      }
      if (defiEl) {
        renderCoinGroup(defiEl, ['LINKUSDT', 'UNIUSDT', 'AAVEUSDT', 'MKRUSDT', 'INJUSDT', 'LDOUSDT', 'PENDLEUSDT', 'CRVUSDT']);
      }
      if (memeEl) {
        renderCoinGroup(memeEl, ['DOGEUSDT', 'SHIBUSDT', 'PEPEUSDT', 'WIFUSDT', 'BONKUSDT', 'FLOKIUSDT']);
      }
      if (aiL2El) {
        renderCoinGroup(aiL2El, ['NEARUSDT', 'RENDERUSDT', 'FETUSDT', 'ARBUSDT', 'OPUSDT', 'MATICUSDT']);
      }

      if (volEl && app.watchlistQuotes) {
        volEl.innerHTML = '';
        const cryptoQuotes = Object.keys(app.watchlistQuotes)
          .filter(sym => isBinanceCryptoSymbol(sym) && typeof app.watchlistQuotes[sym].quoteVolume === 'number')
          .map(sym => ({ sym, ...app.watchlistQuotes[sym] }))
          .sort((a, b) => b.quoteVolume - a.quoteVolume)
          .slice(0, 6);

        const targetList = cryptoQuotes.length >= 4 ? cryptoQuotes.map(x => x.sym) : ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'DOGEUSDT', 'XRPUSDT', 'PEPEUSDT'];
        renderCoinGroup(volEl, targetList);
      }

      if (statsEl) {
        statsEl.innerHTML = '';
        const capEl = document.getElementById('tvGlobalCapVal');
        const capChgEl = document.getElementById('tvGlobalCapChg');
        const btcPctEl = document.getElementById('tvDomBtcPct');
        const ethPctEl = document.getElementById('tvDomEthPct');

        const totalCap = capEl ? capEl.innerText : '$2.49T USD';
        const capChg = capChgEl ? capChgEl.innerText : '-2.15%';
        const capIsUp = !capChg.startsWith('-');
        const btcDom = btcPctEl ? btcPctEl.innerText : '59.10%';
        const ethDom = ethPctEl ? ethPctEl.innerText : '10.11%';

        const stats = [
          { name: 'Total Market Cap', pill: 'TOTAL', val: totalCap, chg: capChg, isUp: capIsUp, icon: '∑', color: '#2563eb' },
          { name: 'Bitcoin Dominance', pill: 'BTC.D', val: btcDom, chg: 'Market Share', isUp: true, sym: 'BTCUSDT' },
          { name: 'Ethereum Dominance', pill: 'ETH.D', val: ethDom, chg: 'Market Share', isUp: true, sym: 'ETHUSDT' },
          { name: '24h Total Volume', pill: 'VOL24H', val: '$84.6B USD', chg: 'High Liquidity', isUp: true, svg: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#10b981" stroke-width="2.2"><path d="M4 18V12M10 18V6M16 18V10M21 18V4"/></svg>', bg: '#0c1f1a' },
          { name: 'Crypto Fear & Greed', pill: 'F&G', val: '29 Fear', chg: 'Cautious', isUp: false, svg: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#f97316" stroke-width="2.2"><circle cx="12" cy="12" r="8"/><path d="M12 12l4-4"/></svg>', bg: '#1e140c' }
        ];

        stats.forEach(st => {
          const row = document.createElement('div');
          row.className = 'mover-row';
          const avatarHtml = st.sym && typeof renderMarketIconHtml === 'function'
            ? renderMarketIconHtml(st.sym, 26)
            : `<span class="tv-sym-avatar" style="width:26px;height:26px;background:${st.bg || '#12151e'};border:1px solid #1e222d;">${st.svg || ''}</span>`;
          row.innerHTML = `
              <div class="mover-left">
                ${avatarHtml}
                <div class="tv-row-info">
                  <div class="tv-row-name-line"><span class="mover-sym">${st.name}</span></div>
                  <span class="tv-ticker-pill">${st.pill}</span>
                </div>
              </div>
              <div class="mover-right">
                <span class="mover-price">${st.val}</span>
                <span class="tv-pct-badge ${st.isUp ? 'up' : 'down'}">${st.chg}</span>
              </div>
            `;
          row.addEventListener('click', () => {
            if (st.pill === 'BTC.D' || st.name.includes('Bitcoin')) launchHomeAsset('BTCUSDT');
            else if (st.pill === 'ETH.D' || st.name.includes('Ethereum')) launchHomeAsset('ETHUSDT');
          });
          statsEl.appendChild(row);
        });
      }
    }


    // --- TradingView Market Overview Interactive Sections ---
    const TV_MAJOR_INDICES = [
      { sym: '^NSEI', name: 'Nifty 50', ticker: 'NIFTY', unit: 'POINT', icon: '50', color: '#1e2a78' },
      { sym: '^BSESN', name: 'Sensex', ticker: 'SENSEX', unit: 'POINT', icon: 'BSE', color: '#2563eb' },
      { sym: '^GSPC', name: 'S&P 500', ticker: 'SPX', unit: 'POINT', icon: '500', color: '#dc2626' },
      { sym: '^IXIC', name: 'Nasdaq 100', ticker: 'NDX', unit: 'POINT', icon: '100', color: '#0284c7' },
      { sym: '^N225', name: 'Japan 225', ticker: 'NI225', unit: 'JPY', icon: '225', color: '#1e40af' },
      { sym: '^FTSE', name: 'FTSE 100', ticker: 'UKX', unit: 'POINT', icon: '100', color: '#0369a1' }
    ];

    let tvActiveSummarySym = '^NSEI';
    let tvActiveSummaryRange = '1mo';
    let tvActiveSummaryInterval = '60m';
    const tvSummarySeriesCache = {};
    let tvSummaryHoverIdx = -1;

    function buildTvRowHtml(cfg) {
      const q = app.watchlistQuotes[cfg.sym] || {};
      const hasP = typeof q.price === 'number' && !isNaN(q.price);
      const hasC = typeof q.changePct === 'number' && !isNaN(q.changePct);
      const priceTxt = hasP ? ((cfg.prefix || '') + formatPrice(q.price, cfg.sym)) : '--';
      const chgTxt = hasC ? ((q.changePct >= 0 ? '+' : '') + q.changePct.toFixed(2) + '%') : '--%';
      const upDown = hasC ? (q.changePct >= 0 ? 'up' : 'down') : 'up';
      const iconTxt = String(cfg.icon || cfg.ticker.slice(0, 3));
      const fs = iconTxt.length > 2 ? '8px' : (iconTxt.length > 1 ? '9.5px' : '11px');
      const pctHtml = cfg.pillBadge
        ? `<span class="tv-pct-badge ${upDown}">${chgTxt}</span>`
        : `<span class="tv-pct-text ${upDown}">${chgTxt}</span>`;

      if (cfg.pillBadge) {
        return `
          <div class="tv-row-left">
            ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(cfg.sym, 26, iconTxt, cfg.color || '#2962ff') : `<span class="tv-sym-avatar" style="background:${cfg.color || '#2962ff'};font-size:${fs};">${escapeAlertHtml(iconTxt)}</span>`}
            <div class="tv-row-info">
              <div class="tv-row-name-line">
                <span class="tv-row-name">${escapeAlertHtml(cfg.name)}</span>
                ${cfg.delayed !== false ? '<span class="tv-delay-d">D</span>' : ''}
              </div>
              <span class="tv-ticker-pill">${escapeAlertHtml(cfg.ticker)}</span>
            </div>
          </div>
          <div class="tv-row-right">
            <span class="tv-price-val">${escapeAlertHtml(priceTxt)}${cfg.unit ? `<span class="tv-unit">${escapeAlertHtml(cfg.unit)}</span>` : ''}</span>
            ${pctHtml}
          </div>
        `;
      }

      return `
        <div class="tv-row-left">
          ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(cfg.sym, 26, iconTxt, cfg.color || '#2962ff') : `<span class="tv-sym-avatar" style="background:${cfg.color || '#2962ff'};font-size:${fs};">${escapeAlertHtml(iconTxt)}</span>`}
          <div class="tv-row-info">
            <div class="tv-row-name-line">
              <span class="tv-row-name">${escapeAlertHtml(cfg.name)}</span>
              ${cfg.delayed !== false ? '<span class="tv-delay-d">D</span>' : ''}
            </div>
            <span class="tv-ticker-pill">${escapeAlertHtml(cfg.ticker)}</span>
          </div>
        </div>
        <div class="tv-price-stack">
          <span class="tv-price-val">${escapeAlertHtml(priceTxt)}${cfg.unit ? `<span class="tv-unit">${escapeAlertHtml(cfg.unit)}</span>` : ''}</span>
          ${pctHtml}
        </div>
      `;
    }

    function renderAreaSvgInto(svgId, closes, isUp) {
      const svg = document.getElementById(svgId);
      if (!svg || !Array.isArray(closes) || closes.length < 2) return;
      const w = 320, h = 62, padY = 6;
      let min = Infinity, max = -Infinity;
      closes.forEach(v => { if (v < min) min = v; if (v > max) max = v; });
      const span = (max - min) || 1;
      const pts = closes.map((v, i) => {
        const x = ((i / (closes.length - 1)) * w).toFixed(1);
        const y = (h - padY - ((v - min) / span) * (h - padY * 2)).toFixed(1);
        return `${x},${y}`;
      });
      const strokeCol = isUp ? '#089981' : '#f23645';
      const fillCol = isUp ? 'rgba(8,153,129,0.28)' : 'rgba(242,54,69,0.28)';
      const gradId = svgId + '_g';
      const lastPt = pts[pts.length - 1].split(',');
      svg.innerHTML = `
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${fillCol}"/>
            <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
          </linearGradient>
        </defs>
        <polygon fill="url(#${gradId})" points="0,${h} ${pts.join(' ')} ${w},${h}"/>
        <polyline fill="none" stroke="${strokeCol}" stroke-width="1.6" stroke-linejoin="round" points="${pts.join(' ')}"/>
        <circle cx="${lastPt[0]}" cy="${lastPt[1]}" r="2.6" fill="${strokeCol}"/>
      `;
    }

    function drawTvSummaryCanvas(candles, prevClose) {
      const canvas = document.getElementById('tvSummaryCanvas');
      if (!canvas || !Array.isArray(candles) || candles.length < 2) return;
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const W = Math.max(300, Math.floor(rect.width || 680));
      const H = Math.max(200, Math.floor(rect.height || 270));
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const padL = 6, padR = 64, padT = 14, padB = 26;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;

      let minP = Infinity, maxP = -Infinity;
      candles.forEach(c => {
        if (c[4] < minP) minP = c[4];
        if (c[4] > maxP) maxP = c[4];
      });
      const rangeP = (maxP - minP) || (minP * 0.01) || 1;
      minP -= rangeP * 0.08;
      maxP += rangeP * 0.08;

      const xAt = idx => padL + (idx / (candles.length - 1)) * plotW;
      const yAt = p => padT + (1 - (p - minP) / (maxP - minP)) * plotH;

      const firstClose = candles[0][4];
      const lastClose = candles[candles.length - 1][4];
      const isUp = lastClose >= (prevClose || firstClose);
      const lineCol = isUp ? '#089981' : '#f23645';

      // Subtle right axis gridlines + labels (4 ticks)
      ctx.font = '10px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (let t = 0; t <= 3; t++) {
        const val = maxP - (t / 3) * (maxP - minP);
        const y = Math.round(yAt(val)) + 0.5;
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();

        ctx.fillStyle = '#787b86';
        ctx.fillText(formatPrice(val, tvActiveSummarySym), padL + plotW + 8, y);
      }

      // Bottom time axis labels (6 ticks, edge-safe alignment)
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#787b86';
      const tickCount = 6;
      for (let i = 0; i < tickCount; i++) {
        const ci = Math.min(candles.length - 1, Math.round((i / (tickCount - 1)) * (candles.length - 1)));
        const d = new Date(candles[ci][0] * 1000);
        const lbl = tvActiveSummaryRange === '6mo'
          ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        ctx.textAlign = (i === 0) ? 'left' : (i === tickCount - 1 ? 'right' : 'center');
        ctx.fillText(lbl, xAt(ci), H - padB + 8);
      }

      // Gradient fill + smooth area path
      const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      grad.addColorStop(0, isUp ? 'rgba(8, 153, 129, 0.34)' : 'rgba(242, 54, 69, 0.34)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.beginPath();
      ctx.moveTo(xAt(0), padT + plotH);
      candles.forEach((c, i) => ctx.lineTo(xAt(i), yAt(c[4])));
      ctx.lineTo(xAt(candles.length - 1), padT + plotH);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      candles.forEach((c, i) => {
        if (i === 0) ctx.moveTo(xAt(i), yAt(c[4]));
        else ctx.lineTo(xAt(i), yAt(c[4]));
      });
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Current price dashed line
      const curY = Math.round(yAt(lastClose)) + 0.5;
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = isUp ? 'rgba(8,153,129,0.55)' : 'rgba(242,54,69,0.55)';
      ctx.beginPath();
      ctx.moveTo(padL, curY);
      ctx.lineTo(padL + plotW, curY);
      ctx.stroke();
      ctx.restore();

      // Hover crosshair & pill tooltip
      if (tvSummaryHoverIdx >= 0 && tvSummaryHoverIdx < candles.length) {
        const hc = candles[tvSummaryHoverIdx];
        const hx = Math.round(xAt(tvSummaryHoverIdx)) + 0.5;
        const hy = yAt(hc[4]);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.moveTo(hx, padT);
        ctx.lineTo(hx, padT + plotH);
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(hx, hy, 4, 0, Math.PI * 2);
        ctx.fillStyle = lineCol;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        const dt = new Date(hc[0] * 1000);
        const tipTxt = `${formatPrice(hc[4], tvActiveSummarySym)} • ${dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
        ctx.font = '600 11px Inter, sans-serif';
        const tw = ctx.measureText(tipTxt).width + 16;
        const tx = Math.min(padL + plotW - tw - 4, Math.max(padL + 4, hx - tw / 2));
        const ty = padT + 4;
        ctx.fillStyle = '#1e222d';
        ctx.fillRect(tx, ty, tw, 22);
        ctx.fillStyle = '#f0f3fa';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(tipTxt, tx + 8, ty + 11);
      }
    }

    async function loadTvSummaryChart(sym = tvActiveSummarySym, range = tvActiveSummaryRange, interval = tvActiveSummaryInterval) {
      tvActiveSummarySym = sym;
      tvActiveSummaryRange = range;
      tvActiveSummaryInterval = interval;

      const cfg = TV_MAJOR_INDICES.find(x => x.sym === sym) || TV_MAJOR_INDICES[0];
      const avEl = document.getElementById('tvSumAvatar');
      const nameEl = document.getElementById('tvSumName');
      const tickEl = document.getElementById('tvSumTicker');
      const unitEl = document.getElementById('tvSumUnit');
      const priceEl = document.getElementById('tvSumPrice');
      const pctEl = document.getElementById('tvSumPct');
      if (avEl) {
        avEl.textContent = '';
        avEl.style.background = 'transparent';
        avEl.innerHTML = (typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(sym, 38) : '';
      }
      if (nameEl) nameEl.textContent = cfg.name;
      if (tickEl) tickEl.textContent = cfg.ticker;
      if (unitEl) unitEl.textContent = cfg.unit;

      const q = app.watchlistQuotes[sym];
      if (q && typeof q.price === 'number') {
        if (priceEl) priceEl.textContent = formatPrice(q.price, sym);
        if (pctEl && typeof q.changePct === 'number') {
          const isUp = q.changePct >= 0;
          pctEl.textContent = (isUp ? '+' : '') + q.changePct.toFixed(2) + '%';
          pctEl.className = 'tv-pct-text ' + (isUp ? 'up' : 'down');
        }
      }

      document.querySelectorAll('#tvMajorIndicesList .tv-row').forEach(r => {
        r.classList.toggle('is-selected', r.dataset.sym === sym);
      });

      const cacheKey = `${sym}|${range}|${interval}`;
      if (tvSummarySeriesCache[cacheKey]) {
        const c = tvSummarySeriesCache[cacheKey];
        drawTvSummaryCanvas(c.candles, c.prevClose);
        return;
      }

      try {
        const res = await fetch(`/api/yahoo/chart?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data && Array.isArray(data.candles) && data.candles.length > 2) {
          tvSummarySeriesCache[cacheKey] = { candles: data.candles, prevClose: data.previousClose };
          if (tvActiveSummarySym === sym && tvActiveSummaryRange === range) {
            drawTvSummaryCanvas(data.candles, data.previousClose);
          }
          if (sym === '^NSEI' && range === '1mo') {
            const closes = data.candles.slice(-45).map(c => c[4]);
            renderAreaSvgInto('tvMacroAreaSvg', closes, closes[closes.length - 1] >= closes[0]);
          }
        }
      } catch (e) { }
    }

    async function fetchTvMacroAreaSparklines() {
      try {
        const bRes = await fetch('/api/binance/klines?symbol=BTCUSDT&interval=4h&limit=60');
        if (bRes.ok) {
          const k = await bRes.json();
          if (Array.isArray(k) && k.length > 4) {
            const closes = k.map(x => parseFloat(x[4]));
            renderAreaSvgInto('tvDomAreaSvg', closes, closes[closes.length - 1] >= closes[0]);
          }
        }
      } catch (e) { }
      try {
        const uRes = await fetch('/api/yahoo/chart?symbol=USDINR%3DX&interval=1d&range=1mo');
        if (uRes.ok) {
          const data = await uRes.json();
          if (data && Array.isArray(data.candles) && data.candles.length > 2) {
            const closes = data.candles.map(c => c[4]);
            renderAreaSvgInto('tvUsdinrAreaSvg', closes, closes[closes.length - 1] >= closes[0]);
          }
        }
      } catch (e) { }
    }

    async function fetchGlobalCryptoOverview() {
      try {
        const res = await fetch('/api/market/global');
        if (!res.ok) return;
        const g = await res.json();
        if (!g || !g.totalCapUsd) return;
        const valEl = document.getElementById('tvGlobalCapVal');
        const chgEl = document.getElementById('tvGlobalCapChg');
        const trillions = (g.totalCapUsd / 1e12).toFixed(2);
        if (valEl) valEl.innerHTML = `${trillions}T <span class="tv-unit">USD</span>`;
        if (chgEl && typeof g.capChangePct24h === 'number') {
          const isUp = g.capChangePct24h >= 0;
          chgEl.textContent = (isUp ? '+' : '') + g.capChangePct24h.toFixed(2) + '%';
          chgEl.className = 'tv-pct-text ' + (isUp ? 'up' : 'down');
        }
        const btcStr = Number(g.btcDom).toFixed(2) + '%';
        const ethStr = Number(g.ethDom).toFixed(2) + '%';
        const othStr = Number(g.othersDom).toFixed(2) + '%';
        const bP = document.getElementById('tvDomBtcPct');
        const eP = document.getElementById('tvDomEthPct');
        const oP = document.getElementById('tvDomOthPct');
        const bB = document.getElementById('tvDomBtcBar');
        const eB = document.getElementById('tvDomEthBar');
        const oB = document.getElementById('tvDomOthBar');
        if (bP) bP.textContent = btcStr;
        if (eP) eP.textContent = ethStr;
        if (oP) oP.textContent = othStr;
        if (bB) bB.style.width = btcStr;
        if (eB) eB.style.width = ethStr;
        if (oB) oB.style.width = othStr;
      } catch (e) { }
    }

    function renderTvHomeDashboard() {
      // 1. Major Indices List
      const idxListEl = document.getElementById('tvMajorIndicesList');
      if (idxListEl) {
        idxListEl.innerHTML = '';
        TV_MAJOR_INDICES.forEach(cfg => {
          const row = document.createElement('div');
          row.className = 'tv-row' + (cfg.sym === tvActiveSummarySym ? ' is-selected' : '');
          row.dataset.sym = cfg.sym;
          row.innerHTML = buildTvRowHtml(cfg);
          row.addEventListener('click', () => {
            if (tvActiveSummarySym === cfg.sym) launchHomeAsset(cfg.sym);
            else loadTvSummaryChart(cfg.sym, tvActiveSummaryRange, tvActiveSummaryInterval);
          });
          idxListEl.appendChild(row);
        });
        const curQ = app.watchlistQuotes[tvActiveSummarySym];
        const sumP = document.getElementById('tvSumPrice');
        const sumPct = document.getElementById('tvSumPct');
        if (curQ && typeof curQ.price === 'number' && sumP) {
          sumP.textContent = formatPrice(curQ.price, tvActiveSummarySym);
          if (sumPct && typeof curQ.changePct === 'number') {
            const up = curQ.changePct >= 0;
            sumPct.textContent = (up ? '+' : '') + curQ.changePct.toFixed(2) + '%';
            sumPct.className = 'tv-pct-text ' + (up ? 'up' : 'down');
          }
        }
      }

      // 2. Indian Stocks Community Trends Carousel
      const trendsEl = document.getElementById('tvIndiaTrends');
      if (trendsEl) {
        trendsEl.innerHTML = '';
        const trendStocks = INDIA_STOCKS_LIST.filter(s => s.category === 'NSE').slice(0, 12);
        trendStocks.forEach(st => {
          const q = app.watchlistQuotes[st.symbol] || {};
          const hasP = typeof q.price === 'number' && !isNaN(q.price);
          const hasC = typeof q.changePct === 'number' && !isNaN(q.changePct);
          const pTxt = hasP ? formatPrice(q.price, st.symbol) : '--';
          const cTxt = hasC ? ((q.changePct >= 0 ? '+' : '') + q.changePct.toFixed(2) + '%') : '--%';
          const cls = hasC && q.changePct < 0 ? 'down' : 'up';

          const card = document.createElement('div');
          card.className = 'tv-trend-card';
          card.innerHTML = `
            <div class="tv-trend-head">
              ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(st.symbol, 26, st.icon, st.color) : `<span class="tv-sym-avatar" style="background:${st.color};font-size:9px;">${escapeAlertHtml(st.icon)}</span>`}
              <div style="min-width:0;">
                <div class="tv-trend-sym">${escapeAlertHtml(st.display)} <span class="tv-delay-d">D</span></div>
                <div class="tv-trend-sub">${escapeAlertHtml(st.name)}</div>
              </div>
            </div>
            <div class="tv-trend-foot">
              <div class="tv-price-val">${escapeAlertHtml(pTxt)}<span class="tv-unit">INR</span></div>
              <div class="tv-pct-text ${cls}">${escapeAlertHtml(cTxt)}</div>
            </div>
          `;
          card.addEventListener('click', () => launchHomeAsset(st.symbol));
          trendsEl.appendChild(card);
        });
      }

      // 3. Macro Overview Cards Bottom Lists (BTC/ETH, USDINR + Energy/Gold, Nifty Macro)
      const macroCryptoEl = document.getElementById('tvMacroCryptoRows');
      if (macroCryptoEl) {
        macroCryptoEl.innerHTML = '';
        [
          { sym: 'BTCUSDT', name: 'Bitcoin', ticker: 'BTCUSDT', unit: 'USD', prefix: '$', icon: '₿', color: '#f7931a', delayed: false },
          { sym: 'ETHUSDT', name: 'Ethereum', ticker: 'ETHUSDT', unit: 'USD', prefix: '$', icon: 'Ξ', color: '#627eea', delayed: false }
        ].forEach(c => {
          const r = document.createElement('div');
          r.className = 'tv-row';
          r.innerHTML = buildTvRowHtml(c);
          r.addEventListener('click', () => launchHomeAsset(c.sym));
          macroCryptoEl.appendChild(r);
        });
      }

      const usdinrQ = app.watchlistQuotes['USDINR=X'];
      const uVal = document.getElementById('tvUsdinrVal');
      const uChg = document.getElementById('tvUsdinrChg');
      if (usdinrQ && typeof usdinrQ.price === 'number' && uVal) {
        uVal.innerHTML = `${escapeAlertHtml(formatPrice(usdinrQ.price, 'USDINR=X'))} <span class="tv-unit">INR</span>`;
        if (uChg && typeof usdinrQ.changePct === 'number') {
          const up = usdinrQ.changePct >= 0;
          uChg.textContent = (up ? '+' : '') + usdinrQ.changePct.toFixed(2) + '%';
          uChg.className = 'tv-pct-text ' + (up ? 'up' : 'down');
        }
      }

      const commRowsEl = document.getElementById('tvMacroCommoditiesRows');
      if (commRowsEl) {
        commRowsEl.innerHTML = '';
        [
          { sym: 'CL=F', name: 'Light crude oil', ticker: 'CL1!', unit: 'USD / BBL', icon: 'CL', color: '#1e293b' },
          { sym: 'NG=F', name: 'Natural gas', ticker: 'NG1!', unit: 'USD / MMBTU', icon: 'NG', color: '#0284c7' },
          { sym: 'XAUUSD', name: 'Gold', ticker: 'XAUUSD', unit: 'USD / OZ', icon: 'Au', color: '#eab308' },
          { sym: 'HG=F', name: 'Copper', ticker: 'HG1!', unit: 'USD / LBS', icon: 'Cu', color: '#b45309' }
        ].forEach(c => {
          const r = document.createElement('div');
          r.className = 'tv-row';
          r.innerHTML = buildTvRowHtml(c);
          r.addEventListener('click', () => launchHomeAsset(c.sym));
          commRowsEl.appendChild(r);
        });
      }

      const niftyQ = app.watchlistQuotes['^NSEI'];
      const nVal = document.getElementById('tvNiftyMacroVal');
      const nChg = document.getElementById('tvNiftyMacroChg');
      if (niftyQ && typeof niftyQ.price === 'number' && nVal) {
        nVal.innerHTML = `${escapeAlertHtml(formatPrice(niftyQ.price, '^NSEI'))} <span class="tv-unit">POINT</span>`;
        if (nChg && typeof niftyQ.changePct === 'number') {
          const up = niftyQ.changePct >= 0;
          nChg.textContent = (up ? '+' : '') + niftyQ.changePct.toFixed(2) + '%';
          nChg.className = 'tv-pct-text ' + (up ? 'up' : 'down');
        }
      }

      // 4. Stock Gainers & Stock Losers (NSE Bluechips - Screenshot 3!)
      const sgEl = document.getElementById('tvStockGainers');
      const slEl = document.getElementById('tvStockLosers');
      if (sgEl && slEl) {
        const nseQuotes = INDIA_STOCKS_LIST.filter(s => s.category === 'NSE')
          .map(s => ({ meta: s, q: app.watchlistQuotes[s.symbol] }))
          .filter(x => x.q && typeof x.q.price === 'number' && typeof x.q.changePct === 'number');

        if (nseQuotes.length > 0) {
          const gainers = nseQuotes.slice().sort((a, b) => b.q.changePct - a.q.changePct).slice(0, 6);
          const losers = nseQuotes.slice().sort((a, b) => a.q.changePct - b.q.changePct).slice(0, 6);
          const renderStockList = (container, arr) => {
            container.innerHTML = '';
            arr.forEach(({ meta }) => {
              const r = document.createElement('div');
              r.className = 'tv-row';
              r.innerHTML = buildTvRowHtml({
                sym: meta.symbol, name: meta.name, ticker: meta.display, unit: 'INR',
                icon: meta.icon, color: meta.color, pillBadge: true, delayed: true
              });
              r.addEventListener('click', () => launchHomeAsset(meta.symbol));
              container.appendChild(r);
            });
          };
          renderStockList(sgEl, gainers);
          renderStockList(slEl, losers);
        }
      }

      // 5. Separated Forex Majors/Crosses, Commodities (Metals & Energy), Index/FX/Crypto Futures & Highest Volume NSE Stocks
      const forexGrid = document.getElementById('tvForexGrid');
      if (forexGrid) {
        forexGrid.innerHTML = '';
        [
          { sym: 'EURUSD=X', name: 'Euro / US Dollar', ticker: 'EURUSD', unit: 'FX', icon: '€', color: '#0052b4' },
          { sym: 'GBPUSD=X', name: 'British Pound / USD', ticker: 'GBPUSD', unit: 'FX', icon: '£', color: '#c8102e' },
          { sym: 'USDJPY=X', name: 'US Dollar / Yen', ticker: 'USDJPY', unit: 'FX', icon: '¥', color: '#bc002d' },
          { sym: 'USDINR=X', name: 'US Dollar / INR', ticker: 'USDINR', unit: 'INR', icon: '₹', color: '#0284c7' },
          { sym: 'AUDUSD=X', name: 'Australian Dollar / USD', ticker: 'AUDUSD', unit: 'FX', icon: 'A$', color: '#00843d' },
          { sym: 'EURINR=X', name: 'Euro / Indian Rupee', ticker: 'EURINR', unit: 'INR', icon: '€₹', color: '#0ea5e9' }
        ].forEach(c => {
          const r = document.createElement('div');
          r.className = 'tv-row';
          r.innerHTML = buildTvRowHtml(c);
          r.addEventListener('click', () => launchHomeAsset(c.sym));
          forexGrid.appendChild(r);
        });
      }

      const commGrid = document.getElementById('tvCommoditiesGrid');
      if (commGrid) {
        commGrid.innerHTML = '';
        [
          { sym: 'XAUUSD', name: 'Gold Spot', ticker: 'XAUUSD', prefix: '$', unit: 'USD', icon: 'Au', color: '#eab308' },
          { sym: 'XAGUSD', name: 'Silver Spot', ticker: 'XAGUSD', prefix: '$', unit: 'USD', icon: 'Ag', color: '#64748b' },
          { sym: 'CL=F', name: 'WTI Crude Oil', ticker: 'USOIL', prefix: '$', unit: 'USD', icon: 'CL', color: '#1e293b' },
          { sym: 'BZ=F', name: 'Brent Crude Oil', ticker: 'UKOIL', prefix: '$', unit: 'USD', icon: 'BZ', color: '#334155' },
          { sym: 'NG=F', name: 'Natural Gas', ticker: 'NATGAS', prefix: '$', unit: 'USD', icon: 'NG', color: '#0284c7' },
          { sym: 'HG=F', name: 'High Grade Copper', ticker: 'HG1!', prefix: '$', unit: 'USD', icon: 'Cu', color: '#b45309' }
        ].forEach(c => {
          const r = document.createElement('div');
          r.className = 'tv-row';
          r.innerHTML = buildTvRowHtml(c);
          r.addEventListener('click', () => launchHomeAsset(c.sym));
          commGrid.appendChild(r);
        });
      }

      const futGrid = document.getElementById('tvFuturesGrid');
      if (futGrid) {
        futGrid.innerHTML = '';
        [
          { sym: 'ES=F', name: 'E-Mini S&P 500 Futures', ticker: 'ES1!', prefix: '$', unit: 'USD', icon: 'ES', color: '#dc2626' },
          { sym: 'NQ=F', name: 'E-Mini Nasdaq-100 Futures', ticker: 'NQ1!', prefix: '$', unit: 'USD', icon: 'NQ', color: '#0284c7' },
          { sym: 'YM=F', name: 'E-Mini Dow Jones Futures', ticker: 'YM1!', prefix: '$', unit: 'USD', icon: 'YM', color: '#1d4ed8' },
          { sym: 'RTY=F', name: 'E-Mini Russell 2000 Futures', ticker: 'RTY1!', prefix: '$', unit: 'USD', icon: 'RTY', color: '#0d9488' },
          { sym: '6E=F', name: 'CME Euro FX Futures', ticker: '6E1!', prefix: '$', unit: 'USD', icon: '6E', color: '#0052b4' },
          { sym: 'BTC=F', name: 'CME Bitcoin Futures', ticker: 'BTC1!', prefix: '$', unit: 'USD', icon: 'BTF', color: '#f7931a' }
        ].forEach(c => {
          const r = document.createElement('div');
          r.className = 'tv-row';
          r.innerHTML = buildTvRowHtml(c);
          r.addEventListener('click', () => launchHomeAsset(c.sym));
          futGrid.appendChild(r);
        });
      }

      const hvGrid = document.getElementById('tvHighVolumeGrid');
      if (hvGrid) {
        hvGrid.innerHTML = '';
        const volRanked = INDIA_STOCKS_LIST.filter(s => s.category === 'NSE')
          .map(s => ({ meta: s, q: app.watchlistQuotes[s.symbol] || {} }))
          .sort((a, b) => (b.q.volume || 0) - (a.q.volume || 0))
          .slice(0, 6);
        volRanked.forEach(({ meta }) => {
          const r = document.createElement('div');
          r.className = 'tv-row';
          r.innerHTML = buildTvRowHtml({
            sym: meta.symbol, name: meta.name, ticker: meta.display, unit: 'INR',
            icon: meta.icon, color: meta.color, delayed: true
          });
          r.addEventListener('click', () => launchHomeAsset(meta.symbol));
          hvGrid.appendChild(r);
        });
      }

      // 6. US Stocks Carousel (Pure US Equities — Zero ETFs)
      const usTrendsEl = document.getElementById('tvUsTrends');
      if (usTrendsEl && typeof US_STOCKS_LIST !== 'undefined') {
        usTrendsEl.innerHTML = '';
        US_STOCKS_LIST.slice(0, 14).forEach(st => {
          const q = app.watchlistQuotes[st.symbol] || {};
          const hasP = typeof q.price === 'number' && !isNaN(q.price);
          const hasC = typeof q.changePct === 'number' && !isNaN(q.changePct);
          const pTxt = hasP ? ('$' + formatPrice(q.price, st.symbol)) : '--';
          const cTxt = hasC ? ((q.changePct >= 0 ? '+' : '') + q.changePct.toFixed(2) + '%') : '--%';
          const cls = hasC && q.changePct < 0 ? 'down' : 'up';

          const card = document.createElement('div');
          card.className = 'tv-trend-card';
          card.innerHTML = `
            <div class="tv-trend-head">
              ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(st.symbol, 26, st.icon, st.color) : `<span class="tv-sym-avatar" style="background:${st.color};font-size:9px;">${escapeAlertHtml(st.icon)}</span>`}
              <div style="min-width:0;">
                <div class="tv-trend-sym">${escapeAlertHtml(st.display)} <span class="tv-delay-d">D</span></div>
                <div class="tv-trend-sub">${escapeAlertHtml(st.name)}</div>
              </div>
            </div>
            <div class="tv-trend-foot">
              <div class="tv-price-val">${escapeAlertHtml(pTxt)}<span class="tv-unit">USD</span></div>
              <div class="tv-pct-text ${cls}">${escapeAlertHtml(cTxt)}</div>
            </div>
          `;
          card.addEventListener('click', () => launchHomeAsset(st.symbol));
          usTrendsEl.appendChild(card);
        });
      }

      // 7. World Stocks Carousel (Europe, UK, Japan, Asia, Australia & Canada)
      const worldTrendsEl = document.getElementById('tvWorldTrends');
      if (worldTrendsEl && typeof WORLD_STOCKS_LIST !== 'undefined') {
        worldTrendsEl.innerHTML = '';
        WORLD_STOCKS_LIST.slice(0, 12).forEach(st => {
          const q = app.watchlistQuotes[st.symbol] || {};
          const hasP = typeof q.price === 'number' && !isNaN(q.price);
          const hasC = typeof q.changePct === 'number' && !isNaN(q.changePct);
          const uInfo = (typeof getMarketUnitInfo === 'function') ? getMarketUnitInfo(st.symbol) : { prefix: '', unit: '' };
          const pTxt = hasP ? (uInfo.prefix + formatPrice(q.price, st.symbol)) : '--';
          const cTxt = hasC ? ((q.changePct >= 0 ? '+' : '') + q.changePct.toFixed(2) + '%') : '--%';
          const cls = hasC && q.changePct < 0 ? 'down' : 'up';

          const card = document.createElement('div');
          card.className = 'tv-trend-card';
          card.innerHTML = `
            <div class="tv-trend-head">
              ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(st.symbol, 26, st.icon, st.color) : `<span class="tv-sym-avatar" style="background:${st.color};font-size:9px;">${escapeAlertHtml(st.icon)}</span>`}
              <div style="min-width:0;">
                <div class="tv-trend-sym">${escapeAlertHtml(st.display)} <span class="tv-delay-d">D</span></div>
                <div class="tv-trend-sub">${escapeAlertHtml(st.name)}</div>
              </div>
            </div>
            <div class="tv-trend-foot">
              <div class="tv-price-val">${escapeAlertHtml(pTxt)}${uInfo.unit ? `<span class="tv-unit">${escapeAlertHtml(uInfo.unit)}</span>` : ''}</div>
              <div class="tv-pct-text ${cls}">${escapeAlertHtml(cTxt)}</div>
            </div>
          `;
          card.addEventListener('click', () => launchHomeAsset(st.symbol));
          worldTrendsEl.appendChild(card);
        });
      }

      // 8. ETFs & Index Funds Carousel (US Index, Sector, Commodity, Bond & India BEES ETFs)
      const etfTrendsEl = document.getElementById('tvEtfTrends');
      if (etfTrendsEl && typeof ETFS_LIST !== 'undefined') {
        etfTrendsEl.innerHTML = '';
        ETFS_LIST.slice(0, 12).forEach(st => {
          const q = app.watchlistQuotes[st.symbol] || {};
          const hasP = typeof q.price === 'number' && !isNaN(q.price);
          const hasC = typeof q.changePct === 'number' && !isNaN(q.changePct);
          const uInfo = (typeof getMarketUnitInfo === 'function') ? getMarketUnitInfo(st.symbol) : { prefix: '$', unit: 'USD' };
          const pTxt = hasP ? (uInfo.prefix + formatPrice(q.price, st.symbol)) : '--';
          const cTxt = hasC ? ((q.changePct >= 0 ? '+' : '') + q.changePct.toFixed(2) + '%') : '--%';
          const cls = hasC && q.changePct < 0 ? 'down' : 'up';

          const card = document.createElement('div');
          card.className = 'tv-trend-card';
          card.innerHTML = `
            <div class="tv-trend-head">
              ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(st.symbol, 26, st.icon, st.color) : `<span class="tv-sym-avatar" style="background:${st.color};font-size:9px;">${escapeAlertHtml(st.icon)}</span>`}
              <div style="min-width:0;">
                <div class="tv-trend-sym">${escapeAlertHtml(st.display)} <span class="tv-delay-d">D</span></div>
                <div class="tv-trend-sub">${escapeAlertHtml(st.name)}</div>
              </div>
            </div>
            <div class="tv-trend-foot">
              <div class="tv-price-val">${escapeAlertHtml(pTxt)}${uInfo.unit ? `<span class="tv-unit">${escapeAlertHtml(uInfo.unit)}</span>` : ''}</div>
              <div class="tv-pct-text ${cls}">${escapeAlertHtml(cTxt)}</div>
            </div>
          `;
          card.addEventListener('click', () => launchHomeAsset(st.symbol));
          etfTrendsEl.appendChild(card);
        });
      }

      // 9. World Indices & Volatility + Pure Bonds & Treasury Yields (Zero ETFs in Bonds)
      const worldIdxGrid = document.getElementById('tvWorldIndicesGrid');
      if (worldIdxGrid) {
        worldIdxGrid.innerHTML = '';
        [
          { sym: '^DJI', name: 'Dow 30', ticker: 'DJI', unit: 'POINT', icon: 'DJI', color: '#1d4ed8', delayed: true },
          { sym: '^RUT', name: 'Russell 2000', ticker: 'RUT', unit: 'POINT', icon: 'RUT', color: '#0d9488', delayed: true },
          { sym: '^GDAXI', name: 'Germany DAX 40', ticker: 'DAX', unit: 'POINT', icon: 'DAX', color: '#eab308', delayed: true },
          { sym: '^HSI', name: 'Hang Seng', ticker: 'HSI', unit: 'POINT', icon: 'HSI', color: '#dc2626', delayed: true },
          { sym: 'DX-Y.NYB', name: 'US Dollar Index', ticker: 'DXY', unit: 'POINT', icon: 'DXY', color: '#089981', delayed: true },
          { sym: '^VIX', name: 'Volatility S&P 500', ticker: 'VIX', unit: 'POINT', icon: 'VIX', color: '#e11d48', delayed: true }
        ].forEach(c => {
          const r = document.createElement('div');
          r.className = 'tv-row';
          r.innerHTML = buildTvRowHtml(c);
          r.addEventListener('click', () => launchHomeAsset(c.sym));
          worldIdxGrid.appendChild(r);
        });
      }

      const bondsGrid = document.getElementById('tvBondsGrid');
      if (bondsGrid) {
        bondsGrid.innerHTML = '';
        [
          { sym: 'ZN=F', name: 'US 10Y T-Note', ticker: 'ZN1!', prefix: '$', unit: 'USD', icon: '10Y', color: '#0d9488', delayed: true },
          { sym: 'ZB=F', name: 'US 30Y T-Bond', ticker: 'ZB1!', prefix: '$', unit: 'USD', icon: '30Y', color: '#0284c7', delayed: true },
          { sym: 'ZF=F', name: 'US 5Y T-Note', ticker: 'ZF1!', prefix: '$', unit: 'USD', icon: '5Y', color: '#2563eb', delayed: true },
          { sym: 'ZT=F', name: 'US 2Y T-Note', ticker: 'ZT1!', prefix: '$', unit: 'USD', icon: '2Y', color: '#4f46e5', delayed: true },
          { sym: '^TNX', name: 'US 10Y Yield', ticker: 'US10Y', unit: '%', icon: '10%', color: '#089981', delayed: true },
          { sym: '^TYX', name: 'US 30Y Yield', ticker: 'US30Y', unit: '%', icon: '30%', color: '#0369a1', delayed: true }
        ].forEach(c => {
          const r = document.createElement('div');
          r.className = 'tv-row';
          r.innerHTML = buildTvRowHtml(c);
          r.addEventListener('click', () => launchHomeAsset(c.sym));
          bondsGrid.appendChild(r);
        });
      }
    }

    let activeCalendarTab = 'econ';
    function renderTvEconomicCalendar(tabOverride) {
      if (tabOverride) activeCalendarTab = tabOverride;
      const econEl = document.getElementById('tvEconCalendar');
      if (!econEl) return;
      const sets = {
        econ: [
          { time: 'Upcoming • IST', flag: 'india', title: 'India CPI Inflation YoY', bars: 3, actual: '5.49%', forecast: '5.10%', prior: '4.87%', lbls: ['Actual', 'Forecast', 'Prior'] },
          { time: 'Upcoming • UTC', flag: 'us', title: 'US Consumer Price Index YoY', bars: 3, actual: '—', forecast: '2.6%', prior: '2.4%', lbls: ['Actual', 'Forecast', 'Prior'] },
          { time: 'Scheduled • IST', flag: 'india', title: 'RBI Repo Interest Rate', bars: 3, actual: '6.00%', forecast: '6.00%', prior: '6.25%', lbls: ['Actual', 'Forecast', 'Prior'] },
          { time: 'Scheduled • UTC', flag: 'us', title: 'FOMC Fed Rate Decision', bars: 3, actual: '—', forecast: '4.25%', prior: '4.50%', lbls: ['Actual', 'Forecast', 'Prior'] }
        ],
        earnings: [
          { time: 'After Close • US', sym: 'NVDA', title: 'NVIDIA Quarterly Earnings', bars: 3, actual: '$0.89 EPS', forecast: '$0.84 EPS', prior: '$0.81 EPS', lbls: ['EPS Est', 'Consensus', 'Prior'] },
          { time: 'NSE Results • IST', sym: 'RELIANCE.NS', title: 'Reliance Industries Q Results', bars: 3, actual: '₹31.4 EPS', forecast: '₹30.2 EPS', prior: '₹28.9 EPS', lbls: ['EPS', 'Est', 'Prior'] },
          { time: 'After Close • US', sym: 'AAPL', title: 'Apple Inc. Earnings Call', bars: 3, actual: '—', forecast: '$2.36 EPS', prior: '$2.18 EPS', lbls: ['Actual', 'Forecast', 'Prior'] },
          { time: 'NSE Results • IST', sym: 'TCS.NS', title: 'TCS Quarterly Earnings', bars: 2, actual: '₹34.2', forecast: '₹33.8', prior: '₹32.1', lbls: ['EPS', 'Est', 'Prior'] }
        ],
        ipo: [
          { time: 'Upcoming Listing • NSE', flag: 'india', title: 'Tech Infra India IPO', bars: 3, actual: '₹420–445', forecast: '18.4x Sub', prior: 'Mainboard', lbls: ['Band', 'Demand', 'Board'] },
          { time: 'Upcoming • NASDAQ', flag: 'us', title: 'CloudCore Systems Listing', bars: 3, actual: '$28–$31', forecast: '$4.2B Cap', prior: 'S-1 Filed', lbls: ['Range', 'Valuation', 'Status'] },
          { time: 'Open • BSE/NSE', flag: 'india', title: 'GreenGrid Energy IPO', bars: 2, actual: '₹195', forecast: '9.2x QIB', prior: 'Lot 75', lbls: ['Issue', 'Sub', 'Lot Size'] },
          { time: 'Filed • NYSE', flag: 'us', title: 'FinPay Global Holdings', bars: 2, actual: '$22.00', forecast: '$2.8B', prior: 'Lead GS', lbls: ['Price', 'Target', 'Bank'] }
        ],
        dividends: [
          { time: 'Ex-Date • NSE', sym: 'TCS.NS', title: 'TCS Interim + Special Dividend', bars: 3, actual: '₹76.00', forecast: '1.84%', prior: 'Annualized', lbls: ['Div/Sh', 'Yield', 'Type'] },
          { time: 'Ex-Date • NASDAQ', sym: 'AAPL', title: 'Apple Quarterly Cash Dividend', bars: 2, actual: '$0.25', forecast: '0.44%', prior: '$0.24', lbls: ['Payout', 'Yield', 'Prior'] },
          { time: 'Ex-Date • NSE', sym: 'INFY.NS', title: 'Infosys Final Dividend', bars: 3, actual: '₹28.00', forecast: '2.10%', prior: '₹20.00', lbls: ['Payout', 'Yield', 'Prior'] },
          { time: 'Monthly • NYSE', sym: 'TLT', title: 'iShares 20+Y Treasury ETF Div', bars: 2, actual: '$0.34', forecast: '4.18%', prior: '$0.33', lbls: ['Dist', 'Yield', 'Prior'] }
        ]
      };
      const events = sets[activeCalendarTab] || sets.econ;
      econEl.innerHTML = events.map(ev => {
        let iconHtml = `<span class="crypto-icon-badge is-blank-icon" style="width:22px;height:22px;"></span>`;
        if (ev.sym && typeof renderMarketIconHtml === 'function') {
          iconHtml = renderMarketIconHtml(ev.sym, 22);
        } else if (ev.flag && typeof renderCountryFlagBadge === 'function') {
          iconHtml = renderCountryFlagBadge(ev.flag, 22, ev.title);
        }
        return `
        <div class="tv-econ-card">
          <div class="tv-econ-top">
            <span>${escapeAlertHtml(ev.time)}</span>
            <span class="tv-sig-bars">
              <span class="tv-sig-bar on" style="height:4px;"></span>
              <span class="tv-sig-bar on" style="height:7px;"></span>
              <span class="tv-sig-bar ${ev.bars >= 3 ? 'on' : ''}" style="height:10px;"></span>
            </span>
          </div>
          <div class="tv-econ-title-row">
            ${iconHtml}
            <span>${escapeAlertHtml(ev.title)}</span>
          </div>
          <div class="tv-econ-metrics">
            <div><div class="tv-econ-lbl">${escapeAlertHtml(ev.lbls[0])}</div><div class="tv-econ-val">${escapeAlertHtml(ev.actual)}</div></div>
            <div><div class="tv-econ-lbl">${escapeAlertHtml(ev.lbls[1])}</div><div class="tv-econ-val">${escapeAlertHtml(ev.forecast)}</div></div>
            <div><div class="tv-econ-lbl">${escapeAlertHtml(ev.lbls[2])}</div><div class="tv-econ-val">${escapeAlertHtml(ev.prior)}</div></div>
          </div>
        </div>
      `;}).join('');

      // Also render Sovereign Yield Curve Canvas when available
      const yc = document.getElementById('yieldCurveCanvas');
      if (yc) {
        const w = yc.clientWidth || 680, h = 170;
        yc.width = w; yc.height = h;
        const ctx = yc.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        const tenors = ['3M', '1Y', '2Y', '5Y', '10Y', '20Y', '30Y'];
        const usCurve = [4.38, 4.22, 4.06, 4.10, 4.24, 4.49, 4.46];
        const inCurve = [6.35, 6.48, 6.55, 6.68, 6.79, 6.95, 7.02];
        const minY = 3.5, maxY = 7.4;
        const plotCurve = (arr, color, label) => {
          ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.beginPath();
          arr.forEach((v, i) => {
            const x = 44 + (i / (arr.length - 1)) * (w - 75);
            const y = h - 24 - ((v - minY) / (maxY - minY)) * (h - 46);
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          });
          ctx.stroke();
          arr.forEach((v, i) => {
            const x = 44 + (i / (arr.length - 1)) * (w - 75);
            const y = h - 24 - ((v - minY) / (maxY - minY)) * (h - 46);
            ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#cbd5e1'; ctx.font = '10px monospace'; ctx.textAlign = 'center';
            ctx.fillText(v.toFixed(2) + '%', x, y - 8);
          });
        };
        tenors.forEach((t, i) => {
          const x = 44 + (i / (tenors.length - 1)) * (w - 75);
          ctx.fillStyle = '#64748b'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(t, x, h - 6);
        });
        plotCurve(usCurve, '#38bdf8', 'US Treasury');
        plotCurve(inCurve, '#f59e0b', 'India G-Sec');
        ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('● US Treasury Curve', 44, 14);
        ctx.fillStyle = '#f59e0b'; ctx.fillText('● India G-Sec Curve', 180, 14);
      }
    }
