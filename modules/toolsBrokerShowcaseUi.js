    // =========================================================
    // SUITES 3, 4, 5 CONTROLLERS & LOGIC
    // =========================================================

    // --- 1. Fear & Greed / Sentiment Controller (Suite 4) ---
    async function updateFearGreedSentiment() {
      try {
        const res = await fetch('/api/market/fng');
        if (!res.ok) return;
        const data = await res.json();
        const val = parseInt(data.value, 10);
        const classification = data.classification || 'Neutral';

        // Update Topbar Pill
        const pillScore = document.getElementById('fgTopbarScore');
        const pillText = document.getElementById('fgTopbarText');
        const pillDot = document.getElementById('fgTopbarDot');
        if (pillScore) pillScore.textContent = val;
        if (pillText) pillText.textContent = classification;

        let col = '#eab308';
        if (val <= 25) col = '#f23645'; // Extreme Fear (Red)
        else if (val <= 45) col = '#f97316'; // Fear (Orange)
        else if (val <= 55) col = '#eab308'; // Neutral (Yellow)
        else if (val <= 75) col = '#10b981'; // Greed (Green)
        else col = '#089981'; // Extreme Greed (Emerald)

        if (pillDot) pillDot.style.background = col;

        // Update Sentiment Modal
        const mScore = document.getElementById('fgModalScore');
        const mClass = document.getElementById('fgModalClassification');
        const mPath = document.getElementById('fgGaugePath');
        const mCrypto = document.getElementById('fgCryptoSummary');
        if (mScore) mScore.textContent = val;
        if (mClass) { mClass.textContent = classification; mClass.style.color = col; }
        if (mCrypto) mCrypto.textContent = `${classification} (${val})`;
        if (mPath) {
          mPath.style.stroke = col;
          // dasharray 251.2 corresponds to 180 degrees arc
          const offset = 251.2 - (251.2 * (val / 100));
          mPath.style.strokeDashoffset = offset;
        }
      } catch (err) {
        console.warn('FNG fetch error:', err);
      }
    }

    const fgPill = document.getElementById('fgTopbarPill');
    const sentModal = document.getElementById('sentimentModal');
    const btnCloseSent = document.getElementById('btnCloseSentiment');
    if (fgPill && sentModal) {
      fgPill.addEventListener('click', () => {
        sentModal.classList.add('open');
        updateFearGreedSentiment();
      });
    }
    if (btnCloseSent && sentModal) {
      btnCloseSent.addEventListener('click', () => sentModal.classList.remove('open'));
    }
    const btnRefSent = document.getElementById('btnRefreshSentiment');
    if (btnRefSent) {
      btnRefSent.addEventListener('click', () => updateFearGreedSentiment());
    }

    // --- 2. Risk Management & Position / Lot Calculator Controller (Suite 3) ---
    const posModal = document.getElementById('posCalcModal');
    const btnOpenCalc = document.getElementById('btnOpenCalc');
    const btnCloseCalc = document.getElementById('btnCloseCalc');
    if (btnOpenCalc && posModal) {
      btnOpenCalc.addEventListener('click', () => {
        syncCalculatorFromChart();
        posModal.classList.add('open');
      });
    }
    if (btnCloseCalc && posModal) {
      btnCloseCalc.addEventListener('click', () => posModal.classList.remove('open'));
    }

    // Tabs inside Calculator
    document.querySelectorAll('.calc-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.calc-tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const tab = btn.dataset.ctab;
        const bRisk = document.getElementById('calcBodyRisk');
        const bLot = document.getElementById('calcBodyLot');
        if (tab === 'risk') {
          if (bRisk) bRisk.style.display = 'flex';
          if (bLot) bLot.style.display = 'none';
        } else {
          if (bRisk) bRisk.style.display = 'none';
          if (bLot) bLot.style.display = 'flex';
        }
      });
    });

    function recalculatePositionSizer() {
      const cap = parseFloat(document.getElementById('calcAccountSize')?.value) || 10000;
      const riskPct = parseFloat(document.getElementById('calcRiskPct')?.value) || 1;
      const entry = parseFloat(document.getElementById('calcEntryPrice')?.value) || 0;
      const stop = parseFloat(document.getElementById('calcStopPrice')?.value) || 0;
      const target = parseFloat(document.getElementById('calcTargetPrice')?.value) || 0;

      const riskAmt = cap * (riskPct / 100);
      const riskPerUnit = Math.abs(entry - stop);
      let qty = (riskPerUnit > 0) ? (riskAmt / riskPerUnit) : 0;
      const rewardPerUnit = Math.abs(target - entry);
      const profitAmt = qty * rewardPerUnit;
      const rr = (riskPerUnit > 0) ? (rewardPerUnit / riskPerUnit).toFixed(2) : '0.00';

      const elQty = document.getElementById('calcResultQty');
      const elRisk = document.getElementById('calcResultRisk');
      const elProf = document.getElementById('calcResultProfit');
      const elRR = document.getElementById('calcResultRR');

      if (elQty) elQty.textContent = (qty > 1000 ? Math.round(qty) : qty.toFixed(4)) + ' units';
      if (elRisk) elRisk.textContent = '-$' + riskAmt.toFixed(2);
      if (elProf) elProf.textContent = '+$' + profitAmt.toFixed(2);
      if (elRR) elRR.textContent = '1 : ' + rr;

      // Also update lot sizer
      const lotUnits = parseFloat(document.getElementById('calcLotUnits')?.value) || 1;
      const lev = parseFloat(document.getElementById('calcLeverage')?.value) || 10;
      const pips = parseFloat(document.getElementById('calcPipMove')?.value) || 50;
      const aType = document.getElementById('calcAssetType')?.value || 'forex';

      let mult = (aType === 'forex') ? 10 : (aType === 'crypto' ? 1 : 50);
      const pipVal = lotUnits * mult * 1;
      const totalPipPnL = pipVal * pips;
      const notional = (entry > 0 ? entry : 1000) * lotUnits * (aType === 'forex' ? 100000 : 1);
      const reqMargin = notional / lev;

      const elPipVal = document.getElementById('calcPipVal');
      const elMargin = document.getElementById('calcReqMargin');
      if (elPipVal) elPipVal.textContent = '$' + pipVal.toFixed(2) + ' / pip ($' + totalPipPnL.toFixed(2) + ')';
      if (elMargin) elMargin.textContent = '$' + (reqMargin > 1000000 ? (reqMargin/1000000).toFixed(2)+'M' : Math.round(reqMargin));
    }

    ['calcAccountSize', 'calcRiskPct', 'calcEntryPrice', 'calcStopPrice', 'calcTargetPrice', 'calcLotUnits', 'calcLeverage', 'calcPipMove', 'calcAssetType'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', recalculatePositionSizer);
    });

    function syncCalculatorFromChart() {
      const chart = app.charts[app.activeChartIndex] || app.charts[0];
      if (!chart) return;
      const candles = chart.getActiveCandles();
      const last = (candles && candles.length > 0) ? candles[candles.length - 1] : null;
      const curPrice = last ? last[4] : 100;

      // Check if chart has an active long or short drawing
      const dLong = (chart.selectedDrawing && (chart.selectedDrawing.type === 'long' || chart.selectedDrawing.type === 'short'))
        ? chart.selectedDrawing
        : (chart.drawings || []).slice().reverse().find(d => d.type === 'long' || d.type === 'short');
      if (dLong && dLong.start && typeof chart.normalizePositionDrawing === 'function') {
        const norm = chart.normalizePositionDrawing(dLong);
        document.getElementById('calcEntryPrice').value = norm.entry.toFixed(4);
        document.getElementById('calcTargetPrice').value = norm.tpPrice.toFixed(4);
        document.getElementById('calcStopPrice').value = norm.slPrice.toFixed(4);
      } else {
        document.getElementById('calcEntryPrice').value = curPrice;
        document.getElementById('calcStopPrice').value = (curPrice * 0.985).toFixed(4);
        document.getElementById('calcTargetPrice').value = (curPrice * 1.035).toFixed(4);
      }
      recalculatePositionSizer();
    }

    const btnSyncCalc = document.getElementById('btnSyncCalcFromChart');
    if (btnSyncCalc) btnSyncCalc.addEventListener('click', syncCalculatorFromChart);

    // --- 3. HD Chart Snapshot Modal Controller (Suite 5) ---
    const btnScreenshot = document.getElementById('btnScreenshot');
    const snapModal = document.getElementById('snapshotModal');
    const btnCloseSnap = document.getElementById('btnCloseSnapshot');
    let currentSnapshotDataUrl = null;

    if (btnScreenshot) {
      btnScreenshot.addEventListener('click', (e) => {
        e.stopPropagation();
        const chart = app.charts[app.activeChartIndex] || app.charts[0];
        if (!chart || !chart.canvas) return;

        // Generate clean HD watermark image
        const offscreen = document.createElement('canvas');
        offscreen.width = chart.canvas.width;
        offscreen.height = chart.canvas.height;
        const octx = offscreen.getContext('2d');
        octx.drawImage(chart.canvas, 0, 0);

        // Watermark badge
        octx.font = 'bold 14px -apple-system, sans-serif';
        const disp = (typeof formatDisplaySymbol === 'function') ? formatDisplaySymbol(chart.symbol) : chart.symbol;
        const tf = chart.formatTFLabel ? chart.formatTFLabel() : '15m';
        const dateStr = new Date().toLocaleDateString();
        const wmText = `ChartPhisher • ${disp} • ${tf} • ${dateStr}`;
        const tw = octx.measureText(wmText).width + 24;

        octx.fillStyle = 'rgba(10, 14, 22, 0.85)';
        octx.fillRect(16, offscreen.height - 40, tw, 26);
        octx.strokeStyle = '#2962ff';
        octx.lineWidth = 1;
        octx.strokeRect(16, offscreen.height - 40, tw, 26);
        octx.fillStyle = '#ffffff';
        octx.fillText(wmText, 28, offscreen.height - 22);

        currentSnapshotDataUrl = offscreen.toDataURL('image/png');
        const imgEl = document.getElementById('snapshotPreviewImg');
        if (imgEl) imgEl.src = currentSnapshotDataUrl;
        if (snapModal) snapModal.classList.add('open');
      });
    }

    if (btnCloseSnap && snapModal) {
      btnCloseSnap.addEventListener('click', () => snapModal.classList.remove('open'));
    }

    const btnSnapCopy = document.getElementById('btnSnapshotCopyClipboard');
    if (btnSnapCopy) {
      btnSnapCopy.addEventListener('click', async () => {
        if (!currentSnapshotDataUrl) return;
        try {
          const res = await fetch(currentSnapshotDataUrl);
          const blob = await res.blob();
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          btnSnapCopy.textContent = '✓ Copied to Clipboard!';
          setTimeout(() => { btnSnapCopy.textContent = '📋 Copy Image to Clipboard'; }, 2000);
        } catch (err) {
          alert('Could not copy directly. Please right click image and copy, or click Download.');
        }
      });
    }

    const btnSnapDownload = document.getElementById('btnSnapshotDownload');
    if (btnSnapDownload) {
      btnSnapDownload.addEventListener('click', () => {
        if (!currentSnapshotDataUrl) return;
        const chart = app.charts[app.activeChartIndex] || app.charts[0];
        const link = document.createElement('a');
        link.download = `${chart ? chart.symbol : 'chartphisher'}_snapshot.png`;
        link.href = currentSnapshotDataUrl;
        link.click();
      });
    }

    const btnSnapOpenTab = document.getElementById('btnSnapshotOpenTab');
    if (btnSnapOpenTab) {
      btnSnapOpenTab.addEventListener('click', () => {
        if (!currentSnapshotDataUrl) return;
        const win = window.open('');
        if (win) {
          win.document.write(`<body style="margin:0;background:#000000;display:flex;align-items:center;justify-content:center;"><img src="${currentSnapshotDataUrl}" style="max-width:100%;max-height:100vh;"/></body>`);
        }
      });
    }

    // --- 4. Multi-Monitor Pop-Out Window Controller (Suite 5) ---
    const btnPopout = document.getElementById('btnPopoutChart');
    if (btnPopout) {
      btnPopout.addEventListener('click', () => {
        const chart = app.charts[app.activeChartIndex] || app.charts[0];
        const sym = chart ? chart.symbol : (app.binanceCrypto || 'BTCUSDT');
        const tf = chart && chart.timeframe ? chart.timeframe : 15;
        const popUrl = window.location.pathname + `?symbol=${encodeURIComponent(sym)}&tf=${tf}&popout=1`;
        window.open(popUrl, '_blank', 'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no');
      });
    }

    // --- 5. Interactive Trading Journal Controller (Suite 5) ---
    let tradeJournalData = [];
    try {
      tradeJournalData = JSON.parse(localStorage.getItem('chartphisher_trade_journal') || localStorage.getItem('candora_trade_journal') || '[]');
    } catch (e) { tradeJournalData = []; }

    function saveJournal() {
      localStorage.setItem('chartphisher_trade_journal', JSON.stringify(tradeJournalData));
      renderJournal();
    }

    function renderJournal() {
      const tbody = document.getElementById('journalTableBody');
      if (!tbody) return;

      if (!tradeJournalData || tradeJournalData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:24px;color:#64748b;">No trades recorded in journal yet. Use "+ Log New Trade" below or log from the Risk Calculator!</td></tr>';
        document.getElementById('jStatTotal').textContent = '0';
        document.getElementById('jStatWinRate').textContent = '0%';
        document.getElementById('jStatNetPnl').textContent = '$0.00';
        document.getElementById('jStatProfitFactor').textContent = '0.00';
        return;
      }

      let wins = 0;
      let totalPnl = 0;
      let grossProfit = 0;
      let grossLoss = 0;

      tbody.innerHTML = '';
      tradeJournalData.forEach((tr, idx) => {
        const isWin = tr.pnl > 0;
        if (isWin) { wins++; grossProfit += tr.pnl; }
        else if (tr.pnl < 0) { grossLoss += Math.abs(tr.pnl); }
        totalPnl += (tr.pnl || 0);

        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${escapeAlertHtml(tr.date || new Date().toLocaleDateString())}</td>
          <td><strong style="color:#fff;">${escapeAlertHtml(tr.symbol || '--')}</strong></td>
          <td><span style="color:${tr.side === 'Long' ? '#089981' : '#f23645'};font-weight:700;">${escapeAlertHtml(tr.side || 'Long')}</span></td>
          <td>${escapeAlertHtml(String(tr.entry || '--'))}</td>
          <td>${escapeAlertHtml(String(tr.exit || '--'))}</td>
          <td style="color:${tr.pnl >= 0 ? '#089981' : '#f23645'};font-weight:700;">${tr.pnl >= 0 ? '+' : ''}$${tr.pnl.toFixed(2)}</td>
          <td><span style="padding:2px 6px;border-radius:4px;font-size:10px;background:${tr.pnl >= 0 ? 'rgba(8,153,129,0.2)' : 'rgba(242,54,69,0.2)'};color:${tr.pnl >= 0 ? '#089981' : '#f23645'};">${tr.pnl >= 0 ? 'WIN' : 'LOSS'}</span></td>
          <td><button type="button" class="tv-btn" onclick="deleteJournalTrade(${idx})" style="padding:2px 6px;font-size:10px;">✕</button></td>
        `;
        tbody.appendChild(row);
      });

      const total = tradeJournalData.length;
      const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;
      const pf = grossLoss > 0 ? (grossProfit / grossLoss).toFixed(2) : (grossProfit > 0 ? '∞' : '0.00');

      document.getElementById('jStatTotal').textContent = total;
      document.getElementById('jStatWinRate').textContent = winRate + '%';
      const netPnlEl = document.getElementById('jStatNetPnl');
      netPnlEl.textContent = (totalPnl >= 0 ? '+' : '') + '$' + totalPnl.toFixed(2);
      netPnlEl.style.color = totalPnl >= 0 ? '#089981' : '#f23645';
      document.getElementById('jStatProfitFactor').textContent = pf;
    }

    window.deleteJournalTrade = function(idx) {
      tradeJournalData.splice(idx, 1);
      saveJournal();
    };

    const btnJournal = document.getElementById('btnOpenJournal');
    const journalModal = document.getElementById('journalModal');
    const btnCloseJournal = document.getElementById('btnCloseJournal');
    if (btnJournal && journalModal) {
      btnJournal.addEventListener('click', () => {
        renderJournal();
        journalModal.classList.add('open');
      });
    }
    if (btnCloseJournal && journalModal) {
      btnCloseJournal.addEventListener('click', () => journalModal.classList.remove('open'));
    }

    const btnClearJournal = document.getElementById('btnClearJournal');
    if (btnClearJournal) {
      btnClearJournal.addEventListener('click', () => {
        if (confirm('Are you sure you want to clear your trade journal history?')) {
          tradeJournalData = [];
          saveJournal();
        }
      });
    }

    const btnAddNewTrade = document.getElementById('btnAddNewJournalTrade');
    if (btnAddNewTrade) {
      btnAddNewTrade.addEventListener('click', () => {
        const chart = app.charts[app.activeChartIndex] || app.charts[0];
        const sym = chart ? chart.symbol : 'BTCUSDT';
        const side = prompt('Trade Side (Long or Short):', 'Long') || 'Long';
        const entry = parseFloat(prompt('Entry Price:', '100')) || 100;
        const exit = parseFloat(prompt('Exit Price:', '105')) || 105;
        const pnl = parseFloat(prompt('Net P&L ($):', '50')) || 50;
        tradeJournalData.unshift({
          date: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
          symbol: sym,
          side: side,
          entry: entry,
          exit: exit,
          pnl: pnl
        });
        saveJournal();
      });
    }

    const btnLogFromCalc = document.getElementById('btnLogToJournalFromCalc');
    if (btnLogFromCalc) {
      btnLogFromCalc.addEventListener('click', () => {
        const chart = app.charts[app.activeChartIndex] || app.charts[0];
        const sym = chart ? chart.symbol : 'BTCUSDT';
        const entry = parseFloat(document.getElementById('calcEntryPrice')?.value) || 0;
        const target = parseFloat(document.getElementById('calcTargetPrice')?.value) || 0;
        const profit = parseFloat(document.getElementById('calcResultProfit')?.textContent.replace(/[^0-9.-]/g, '')) || 0;
        tradeJournalData.unshift({
          date: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
          symbol: sym,
          side: (target >= entry) ? 'Long' : 'Short',
          entry: entry,
          exit: target,
          pnl: profit
        });
        saveJournal();
        alert('Trade plan successfully logged into Trading Journal!');
      });
    }

    // Auto-fetch Fear & Greed on boot
    setTimeout(updateFearGreedSentiment, 1000);
    setInterval(updateFearGreedSentiment, 60000);


    // ==========================================
    // TRADINGVIEW-STYLE BROKER SHOWCASE CONTROLLER
    // ==========================================
    const BROKER_SHOWCASE_META = {
      delta: {
        featured: true,
        tier: 'SILVER',
        assets: 'Crypto (BTC/ETH Options & Perpetual Futures)',
        rating: '4.5',
        ratingLabel: 'Great',
        stars: 4.5,
        reviews: '5.5K',
        accounts: '144.6K',
        gradient: 'linear-gradient(112deg, #a21c68 0%, #4b1d6d 28%, #0c183c 58%, #04060d 82%, #7d195e 100%)',
        openUrl: 'https://www.delta.exchange/?code=PTNODP',
        highlights: ['Crypto Options & Futures', 'INR / UPI Deposits', 'FIU-IND Registered'],
        description: 'Delta Exchange is India\'s premier FIU-registered crypto derivatives exchange offering BTC/ETH options, perpetual futures, direct INR deposits via UPI/bank transfer, and native TradingView chart execution.',
        specs: {
          'Minimum Deposit': '₹500 / $10',
          'Max Leverage': 'Up to 100x',
          'Tradable Assets': 'BTC, ETH, SOL Options & Futures',
          'Regulation': 'FIU-IND Registered',
          'Funding Methods': 'UPI, IMPS, Bank Transfer, Crypto',
          'TradingView Panel': 'Direct Chart Execution (Code: PTNODP)'
        },
        heroSvg: '<svg width="86" height="86" viewBox="0 0 64 64" fill="none"><path d="M10 22L28 32L10 42V22Z" fill="#f97316"/><path d="M26 10L54 32L26 32V10Z" fill="#ea580c"/><path d="M26 54L54 32L26 32V54Z" fill="#16a34a"/><path d="M26 32L42 22L42 42L26 32Z" fill="#22c55e" opacity="0.88"/></svg>'
      },
      binance: {
        tier: 'GOLD',
        assets: 'Crypto (500+ Spot Pairs, USD-M & COIN-M Futures)',
        rating: '4.6',
        ratingLabel: 'Excellent',
        stars: 4.5,
        reviews: '24.8K',
        accounts: '520.4K',
        gradient: 'linear-gradient(112deg, #b45309 0%, #3e2708 32%, #070b14 66%, #d97706 100%)',
        openUrl: 'https://www.binance.com/',
        highlights: ['2,200+ Trading Pairs', 'Deepest Global Liquidity', '0.02% Futures Maker'],
        description: 'World\'s largest cryptocurrency exchange by volume, offering ultra-deep spot books, USDⓈ-M & COIN-M perpetual futures, options, and institutional-grade WebSocket liquidity.',
        specs: {
          'Minimum Deposit': '$10 Equivalent',
          'Max Leverage': 'Up to 125x',
          'Tradable Assets': '500+ Coins, Spot & Futures',
          'Regulation': 'VARA / ADGM / Global Entities',
          'Funding Methods': 'P2P, Card, Bank, Crypto',
          'Maker / Taker Fee': '0.10% Spot / 0.02% Futures'
        },
        heroSvg: '<svg width="88" height="88" viewBox="0 0 64 64" fill="none"><path d="M32 10L41 19L23 37L14 28L32 10Z" fill="#F3BA2F"/><path d="M32 10L41 19L50 28L41 37L32 28L23 37L14 28L23 19L32 10Z" fill="#F3BA2F"/><path d="M10 32L16 26L22 32L16 38L10 32Z" fill="#F3BA2F"/><path d="M42 32L48 26L54 32L48 38L42 32Z" fill="#F3BA2F"/><path d="M32 26L38 32L32 38L26 32L32 26Z" fill="#F3BA2F"/><path d="M23 41L32 50L41 41L47 47L32 62L17 47L23 41Z" fill="#F3BA2F" opacity="0.95" transform="translate(0,-6)"/></svg>'
      },
      bybit: {
        tier: 'GOLD',
        assets: 'Crypto (Spot, Perpetuals, USDC Options, Copy)',
        rating: '4.5',
        ratingLabel: 'Great',
        stars: 4.5,
        reviews: '13.2K',
        accounts: '265.0K',
        gradient: 'linear-gradient(112deg, #9a6700 0%, #1e1b4b 36%, #060913 68%, #b45309 100%)',
        openUrl: 'https://www.bybit.com/',
        highlights: ['Unified Trading Account', 'Fast Matching Engine', 'Direct Chart Execution'],
        description: 'Top-tier derivatives exchange built for high-frequency crypto futures and USDC options traders with Unified Margin and direct TradingView chart execution.',
        specs: {
          'Minimum Deposit': '$10 Equivalent',
          'Max Leverage': 'Up to 100x',
          'Tradable Assets': 'Spot, Perps & USDC Options',
          'Regulation': 'VARA Dubai / Multi-Region',
          'Funding Methods': 'P2P, Card, Crypto Deposit',
          'Maker / Taker Fee': '0.02% / 0.055% Futures'
        },
        heroSvg: '<svg width="90" height="90" viewBox="0 0 64 64" fill="none"><rect x="6" y="14" width="52" height="36" rx="10" fill="#12141A"/><path d="M14 24H21.5C24 24 25.5 25.3 25.5 27.3C25.5 28.8 24.6 29.8 23.3 30.2C24.9 30.6 26 31.8 26 33.6C26 35.8 24.3 37.2 21.6 37.2H14V24ZM17.6 29.2H20.8C21.8 29.2 22.3 28.6 22.3 27.9C22.3 27.1 21.8 26.6 20.8 26.6H17.6V29.2ZM17.6 34.6H21.1C22.2 34.6 22.8 34 22.8 33.1C22.8 32.2 22.2 31.6 21.1 31.6H17.6V34.6Z" fill="#FFFFFF"/><path d="M29 24H33L36 30L39 24H43L37.8 33.5V37.2H34.2V33.5L29 24Z" fill="#FFFFFF"/><rect x="46" y="21" width="4.2" height="19" rx="1.5" fill="#F7A600"/></svg>'
      },
      okx: {
        tier: 'SILVER',
        assets: 'Crypto (Spot, Perpetual Swaps, Options, Web3)',
        rating: '4.3',
        ratingLabel: 'Good',
        stars: 4.5,
        reviews: '11.5K',
        accounts: '230.8K',
        gradient: 'linear-gradient(112deg, #1d4ed8 0%, #172554 34%, #050814 68%, #0284c7 100%)',
        openUrl: 'https://www.okx.com/',
        highlights: ['Portfolio Margin Mode', 'TradingView Native', 'Spot, Perps & Options'],
        description: 'Global Tier-1 crypto exchange featuring multi-currency portfolio margin, deep BTC/ETH options chains, Web3 DEX integration, and native TradingView order execution.',
        specs: {
          'Minimum Deposit': '$10 Equivalent',
          'Max Leverage': 'Up to 100x',
          'Tradable Assets': 'Spot, Futures, Swaps & Options',
          'Regulation': 'VARA / MiCA / MAS Licensed',
          'Funding Methods': 'P2P, Bank Transfer, Crypto',
          'Maker / Taker Fee': '0.08% / 0.10% Spot'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="12" fill="#0B0E14"/><rect x="14" y="14" width="11" height="11" rx="2" fill="#FFFFFF"/><rect x="39" y="14" width="11" height="11" rx="2" fill="#FFFFFF"/><rect x="26.5" y="26.5" width="11" height="11" rx="2" fill="#FFFFFF"/><rect x="14" y="39" width="11" height="11" rx="2" fill="#FFFFFF"/><rect x="39" y="39" width="11" height="11" rx="2" fill="#FFFFFF"/></svg>'
      },
      coinbase: {
        tier: 'PLATINUM',
        assets: 'Crypto (250+ Spot Pairs, Regulated Derivatives)',
        rating: '4.3',
        ratingLabel: 'Great',
        stars: 4.5,
        reviews: '14.1K',
        accounts: '310.5K',
        gradient: 'linear-gradient(112deg, #0052ff 0%, #0f1f4d 34%, #040712 68%, #1d4ed8 100%)',
        openUrl: 'https://www.coinbase.com/',
        highlights: ['NASDAQ Listed (COIN)', 'US Regulated Security', 'Advanced Trade Books'],
        description: 'Publicly traded US cryptocurrency exchange offering institutional cold storage, strict SEC/NYDFS compliance, and low-spread Advanced Trade spot & derivatives books.',
        specs: {
          'Minimum Deposit': '$2 USD',
          'Max Leverage': 'Up to 10x Regulated Perps',
          'Tradable Assets': '250+ Spot Crypto & Futures',
          'Regulation': 'SEC / CFTC / NYDFS',
          'Funding Methods': 'ACH, Wire, Debit, Crypto',
          'Platform': 'Coinbase Advanced & API'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="24" fill="#0052FF"/><path d="M32 17C23.7 17 17 23.7 17 32C17 40.3 23.7 47 32 47C38.4 47 43.9 43 46 37.3H37.8C36.3 39.2 34.3 40.3 32 40.3C27.4 40.3 23.7 36.6 23.7 32C23.7 27.4 27.4 23.7 32 23.7C34.3 23.7 36.3 24.8 37.8 26.7H46C43.9 21 38.4 17 32 17Z" fill="#FFFFFF"/></svg>'
      },
      coindcx: {
        tier: 'SILVER',
        assets: 'Crypto (500+ Coins in INR, Crypto Futures)',
        rating: '4.2',
        ratingLabel: 'Great',
        stars: 4.0,
        reviews: '6.4K',
        accounts: '158.0K',
        gradient: 'linear-gradient(112deg, #047857 0%, #0d2638 35%, #050812 68%, #1d4ed8 100%)',
        openUrl: 'https://invite.coindcx.com/32581372',
        highlights: ['FIU-IND Registered', 'Direct INR Deposits', '500+ Spot & Futures'],
        description: 'India\'s FIU-registered cryptocurrency platform enabling seamless INR deposits/withdrawals, spot investing across 500+ tokens, and INR-margined crypto futures.',
        specs: {
          'Minimum Deposit': '₹100 INR',
          'Max Leverage': 'Up to 20x Futures',
          'Tradable Assets': '500+ Crypto Spot & INR Pairs',
          'Regulation': 'FIU-IND Registered',
          'Funding Methods': 'IMPS, NEFT, RTGS Bank Transfer',
          'Maker / Taker Fee': '0.1% - 0.5%'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#1D4ED8"/><path d="M17 20H30C39 20 45 25 45 32C45 39 39 44 30 44H17V20ZM24 26V38H29.8C34.5 38 37.5 35.6 37.5 32C37.5 28.4 34.5 26 29.8 26H24Z" fill="#FFFFFF"/><circle cx="46" cy="20" r="5" fill="#10B981"/></svg>'
      },
      bitget: {
        tier: 'SILVER',
        assets: 'Crypto (USDT-M Perps, Spot, Copy Trading)',
        rating: '4.4',
        ratingLabel: 'Great',
        stars: 4.5,
        reviews: '8.1K',
        accounts: '148.5K',
        gradient: 'linear-gradient(112deg, #0891b2 0%, #102a43 35%, #040812 68%, #0284c7 100%)',
        openUrl: 'https://www.bitget.com/',
        highlights: ['Top Copy Trading', 'Low Futures Fees', 'High Altcoin Liquidity'],
        description: 'Leading crypto derivatives platform known for one-click elite copy trading, deep altcoin perpetual futures, and TradingView signal integration.',
        specs: {
          'Minimum Deposit': '$10 Equivalent',
          'Max Leverage': 'Up to 125x',
          'Tradable Assets': 'Spot & USDT-M Futures',
          'Regulation': 'Multi-Jurisdiction VASP',
          'Funding Methods': 'P2P, Card, Crypto',
          'Maker / Taker Fee': '0.02% / 0.06%'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#00B4D8"/><path d="M18 18L34 30L18 42H26L42 30L26 18H18Z" fill="#0B0E14"/><path d="M46 46L30 34L46 22H38L22 34L38 46H46Z" fill="#FFFFFF"/></svg>'
      },
      kucoin: {
        tier: 'SILVER',
        assets: 'Crypto (800+ Altcoins, Spot, Futures, Bots)',
        rating: '4.3',
        ratingLabel: 'Great',
        stars: 4.0,
        reviews: '7.3K',
        accounts: '139.0K',
        gradient: 'linear-gradient(112deg, #0d9488 0%, #0c2b2c 35%, #050811 68%, #059669 100%)',
        openUrl: 'https://www.kucoin.com/',
        highlights: ['800+ Altcoin Pairs', 'Free Grid & DCA Bots', 'Early Token Listings'],
        description: 'Global altcoin exchange offering 800+ spot tokens, built-in automated grid/DCA trading bots, and perpetual futures markets.',
        specs: {
          'Minimum Deposit': '$5 Equivalent',
          'Max Leverage': 'Up to 100x',
          'Tradable Assets': '800+ Altcoins, Spot & Futures',
          'Regulation': 'Global Exchange',
          'Funding Methods': 'P2P, Card, Crypto',
          'Maker / Taker Fee': '0.10% Spot'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#23AF91"/><path d="M21 17V47M21 32L37 17L43 23L31 32L43 41L37 47L21 32Z" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="43" cy="32" r="3.5" fill="#FFFFFF"/></svg>'
      },
      exness: {
        featured: true,
        tier: 'GOLD',
        assets: 'Forex, Metals, Energies, Indices, Crypto',
        rating: '4.7',
        ratingLabel: 'Excellent',
        stars: 4.5,
        reviews: '16.9K',
        accounts: '410.2K',
        gradient: 'linear-gradient(112deg, #854d0e 0%, #1e293b 34%, #050814 68%, #ca8a04 100%)',
        openUrl: 'https://www.exness.com/',
        highlights: ['Instant Withdrawals', '0.0 Pip Raw Spreads', 'MT4 / MT5 / Web'],
        description: 'Multi-regulated global Forex & CFD broker famous for instant automated withdrawals, ultra-tight raw spreads on XAUUSD & EURUSD, and flexible account tiers.',
        specs: {
          'Minimum Deposit': '$10',
          'Max Leverage': 'Flexible / Up to Unlimited',
          'Tradable Assets': 'Forex, Gold, Oil, Indices, Crypto',
          'Regulation': 'FCA, CySEC, FSCA, FSA',
          'Platforms': 'MT4, MT5, Exness Terminal',
          'Spread': 'From 0.0 pips (Raw / Zero)'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="14" fill="#FFCF01"/><path d="M16 20H27L32 28L37 20H48L37.5 32L48.5 44H37.5L32 36L26.5 44H15.5L26.5 32L16 20Z" fill="#0B0E14"/></svg>'
      },
      pepperstone: {
        tier: 'PLATINUM',
        assets: 'Forex, CFDs, Indices, Commodities, Crypto',
        rating: '4.6',
        ratingLabel: 'Excellent',
        stars: 4.5,
        reviews: '12.8K',
        accounts: '240.5K',
        gradient: 'linear-gradient(112deg, #0369a1 0%, #1e1b4b 36%, #050812 68%, #c2410c 100%)',
        openUrl: 'https://pepperstone.com/',
        highlights: ['Official TV Best FX Award', 'Razor 0.0 Pip Account', 'Zero Commission TV'],
        description: 'Award-winning Australian & UK broker integrated natively with TradingView, delivering sub-30ms Razor spreads, Equinix liquidity, and zero account minimums.',
        specs: {
          'Minimum Deposit': '$0 Recommended',
          'Max Leverage': 'Up to 1:500',
          'Tradable Assets': 'Forex, 1,200+ CFDs, Commodities',
          'Regulation': 'FCA, ASIC, BaFin, DFSA, CMA',
          'Platforms': 'TradingView, cTrader, MT4, MT5',
          'Spread': 'From 0.0 pips (Razor)'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#0F172A"/><path d="M22 44C22 28 31 18 44 16C42 29 36 39 22 44Z" fill="#EF4444"/><path d="M39 14C41 11 45 11 47 13" stroke="#22C55E" stroke-width="3.5" stroke-linecap="round"/></svg>'
      },
      icmarkets: {
        tier: 'PLATINUM',
        assets: 'Forex, Commodities, Indices, Bonds, Crypto',
        rating: '4.6',
        ratingLabel: 'Excellent',
        stars: 4.5,
        reviews: '11.4K',
        accounts: '215.2K',
        gradient: 'linear-gradient(112deg, #15803d 0%, #0d2b1d 35%, #050812 68%, #047857 100%)',
        openUrl: 'https://www.icmarkets.com/',
        highlights: ['True ECN 0.0 Pips', 'cTrader / MT5 / TV', 'NY4 Equinix Servers'],
        description: 'Institutional True ECN Forex & CFD broker engineered for scalpers and EA/algo traders with 0.0 pip raw pricing (~$3.5/lot commission) and deep liquidity.',
        specs: {
          'Minimum Deposit': '$200',
          'Max Leverage': 'Up to 1:500',
          'Tradable Assets': '61 Forex, Indices, Commodities',
          'Regulation': 'ASIC, CySEC, FSA',
          'Platforms': 'TradingView, cTrader, MT4, MT5',
          'Spread': 'From 0.0 pips + $3.5/lot'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#0B0E14"/><rect x="16" y="28" width="7" height="18" rx="2" fill="#22C55E"/><rect x="28" y="18" width="7" height="28" rx="2" fill="#16A34A"/><rect x="40" y="23" width="7" height="23" rx="2" fill="#4ADE80"/><path d="M16 24L29 14L44 19" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/></svg>'
      },
      oanda: {
        tier: 'PLATINUM',
        assets: 'Forex, CFDs, Indices, Metals, Bonds',
        rating: '4.5',
        ratingLabel: 'Great',
        stars: 4.5,
        reviews: '14.6K',
        accounts: '295.4K',
        gradient: 'linear-gradient(112deg, #047857 0%, #0f2933 35%, #050811 68%, #0891b2 100%)',
        openUrl: 'https://www.oanda.com/',
        highlights: ['Direct TV OAuth Partner', 'US / UK / JP Regulated', '$0 Minimum Deposit'],
        description: 'Pioneer regulated Forex broker deeply integrated with TradingView charts via instant OAuth login, trusted across US, UK, Australia, Singapore, and Japan.',
        specs: {
          'Minimum Deposit': '$0',
          'Max Leverage': 'Up to 1:50 (Regulated)',
          'Tradable Assets': '70+ Currency Pairs, Metals, Indices',
          'Regulation': 'CFTC, FCA, ASIC, MAS, FSA JP',
          'Platforms': 'TradingView, OANDA Web, MT4',
          'Spread': 'Core / Spread-Only Pricing'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#0F172A"/><circle cx="32" cy="32" r="16" stroke="#10B981" stroke-width="6"/><path d="M20 34C25 26 39 26 44 34" stroke="#38BDF8" stroke-width="4" stroke-linecap="round"/></svg>'
      },
      xm: {
        tier: 'GOLD',
        assets: 'Forex, Precious Metals, Energies, Stocks',
        rating: '4.4',
        ratingLabel: 'Great',
        stars: 4.5,
        reviews: '9.6K',
        accounts: '248.0K',
        gradient: 'linear-gradient(112deg, #b91c1c 0%, #3b0d14 35%, #060811 68%, #dc2626 100%)',
        openUrl: 'https://www.xm.com/',
        highlights: ['No Requotes Policy', '$5 Micro Account', 'Multi-Regulated'],
        description: 'Established global Forex & CFD broker serving over 10 million clients worldwide with strict no-requotes execution, $5 micro entry, and MT4/MT5 platforms.',
        specs: {
          'Minimum Deposit': '$5',
          'Max Leverage': 'Up to 1:1000',
          'Tradable Assets': 'Forex, Metals, Energies, Stocks',
          'Regulation': 'ASIC, CySEC, DFSA, FSC',
          'Platforms': 'MT4, MT5, XM App',
          'Spread': 'From 0.6 pips (Ultra Low)'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#111827"/><path d="M16 20H23L27 27L31 20H38L30.5 32L38.5 44H31.5L27 36.5L22.5 44H15.5L23.5 32L16 20Z" fill="#DC2626"/><path d="M39 20H45L49 32L53 20H56V44H51V29L47 40H43L39 29V44H34" fill="#F59E0B" opacity="0.9"/></svg>'
      },
      fpmarkets: {
        tier: 'GOLD',
        assets: 'Forex, Metals, Commodities, Equities',
        rating: '4.6',
        ratingLabel: 'Excellent',
        stars: 4.5,
        reviews: '6.8K',
        accounts: '124.0K',
        gradient: 'linear-gradient(112deg, #1d4ed8 0%, #1e1b4b 36%, #050812 68%, #0284c7 100%)',
        openUrl: 'https://www.fpmarkets.com/',
        highlights: ['Raw ECN Pricing', 'TradingView Supported', 'Equinix NY4/LD4'],
        description: 'Regulated ECN broker operating since 2005 offering raw spreads from 0.0 pips, multi-asset CFDs, and direct TradingView, cTrader, MT4, and MT5 execution.',
        specs: {
          'Minimum Deposit': '$100',
          'Max Leverage': 'Up to 1:500',
          'Tradable Assets': 'Forex, Metals, Commodities, Equities',
          'Regulation': 'ASIC, CySEC, FSCA',
          'Platforms': 'TradingView, cTrader, MT4, MT5',
          'Spread': 'From 0.0 pips (Raw)'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#0066CC"/><path d="M18 18H44V25H26V30H40V37H26V46H18V18Z" fill="#FFFFFF"/><circle cx="44" cy="40" r="6" fill="#38BDF8"/></svg>'
      },
      fxcm: {
        tier: 'GOLD',
        assets: 'Forex, Indices, Commodities, Share Baskets',
        rating: '4.3',
        ratingLabel: 'Great',
        stars: 4.0,
        reviews: '7.8K',
        accounts: '165.4K',
        gradient: 'linear-gradient(112deg, #4338ca 0%, #1e1b4b 36%, #050812 68%, #2563eb 100%)',
        openUrl: 'https://www.fxcm.com/',
        highlights: ['TradingView Bracket Orders', 'Trading Station', 'REST / FIX APIs'],
        description: 'Veteran retail Forex & CFD broker integrated natively with TradingView charts for direct bracket order execution, volume analytics, and algorithmic APIs.',
        specs: {
          'Minimum Deposit': '$50',
          'Max Leverage': 'Up to 1:400',
          'Tradable Assets': 'Forex, Share Baskets, Indices',
          'Regulation': 'FCA, ASIC, ISA',
          'Platforms': 'TradingView, Trading Station, MT4',
          'Spread': 'From 0.2 pips'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#1E1B4B"/><path d="M16 20H32V26H22V30H30V36H22V44H16V20Z" fill="#FFFFFF"/><path d="M35 20L42 30L49 20H55L45 32L55 44H49L42 34L35 44H29L39 32L29 20H35Z" fill="#38BDF8"/></svg>'
      },
      ibkr: {
        tier: 'PLATINUM',
        assets: 'Stocks, Options, Futures, Forex, Bonds, ETFs (175+ Markets)',
        rating: '4.2',
        ratingLabel: 'Great',
        stars: 4.0,
        reviews: '18.2K',
        accounts: '340.0K',
        gradient: 'linear-gradient(112deg, #991b1b 0%, #271225 36%, #050812 68%, #b91c1c 100%)',
        openUrl: 'https://www.interactivebrokers.com/',
        highlights: ['150+ Global Exchanges', '$0 US Stock Commissions', 'Multi-Currency Accounts'],
        description: 'World\'s premier multi-asset electronic broker (nearly 50 years in business) giving direct institutional access to stocks, options, futures, forex, and bonds across 33 countries.',
        specs: {
          'Minimum Deposit': '$0',
          'Max Leverage': 'Regulated Institutional Margin',
          'Tradable Assets': 'Stocks, ETFs, Options, Futures, FX, Bonds',
          'Regulation': 'SEC, FINRA, FCA, MAS, SFC',
          'Platforms': 'TWS, IBKR Desktop, TradingView',
          'Commission': '$0 US ETFs / From $0.005/share'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#111827"/><path d="M22 48V16L42 36L22 48Z" fill="#DC2626"/><circle cx="39" cy="20" r="6" fill="#EF4444"/></svg>'
      },
      dhan: {
        featured: true,
        tier: 'PLATINUM',
        assets: 'Indian Stocks, F&O, Commodities, ETFs',
        rating: '4.6',
        ratingLabel: 'Excellent',
        stars: 4.5,
        reviews: '8.7K',
        accounts: '1.14M',
        gradient: 'linear-gradient(112deg, #047857 0%, #0f172a 36%, #05070e 70%, #1d4ed8 100%)',
        openUrl: 'https://dhan.co/',
        highlights: ['Native TradingView Partner', '₹0 Lifetime AMC', 'Fast Option Chain & Webhooks'],
        description: 'India\'s lightning-fast stock & F&O broker built specifically for active traders with native tv.dhan.co TradingView chart execution, ₹0 lifetime AMC, and instant margin pledge.',
        specs: {
          'Minimum Deposit': '₹0 Account Opening',
          'Demat AMC': '₹0 (Lifetime Free)',
          'Tradable Assets': 'NSE/BSE Stocks, Nifty/BankNifty F&O, MCX',
          'Regulation': 'SEBI Registered',
          'Platforms': 'tv.dhan.co, Options Trader, Dhan API',
          'Brokerage': '₹0 Delivery / ₹20 Intraday & F&O'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="14" fill="#089981"/><path d="M18 18H34C42.8 18 48 23.5 48 32C48 40.5 42.8 46 34 46H18V18ZM26 25V39H33.5C38 39 40.5 36.2 40.5 32C40.5 27.8 38 25 33.5 25H26Z" fill="#FFFFFF"/></svg>'
      },
      zerodha: {
        tier: 'PLATINUM',
        assets: 'Indian Stocks, F&O, ETFs, Bonds, Mutual Funds',
        rating: '4.7',
        ratingLabel: 'Excellent',
        stars: 4.5,
        reviews: '22.4K',
        accounts: '6.75M',
        gradient: 'linear-gradient(112deg, #1d4ed8 0%, #112240 36%, #050812 68%, #ea580c 100%)',
        openUrl: 'https://zerodha.com/',
        highlights: ['6.75M+ NSE Active Clients', 'Kite Built-in TV Charts', '₹0 Equity Delivery'],
        description: 'India\'s pioneer discount broker trusted by 67.5 lakh+ active NSE traders, featuring rock-solid Kite web/mobile charts, Console analytics, Coin MFs, and zero delivery brokerage.',
        specs: {
          'Minimum Deposit': '₹0 Account Opening',
          'Demat AMC': '₹300 + GST/yr',
          'Tradable Assets': 'NSE, BSE, MCX, F&O, Mutual Funds',
          'Regulation': 'SEBI Registered',
          'Platforms': 'Kite Web/App, Console, Kite Connect API',
          'Brokerage': '₹0 Delivery / ₹20 per order'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><path d="M12 32L32 12L52 32L42 42L32 32L22 42L12 32Z" fill="#F97316"/><path d="M22 42L32 32L42 42L32 52L22 42Z" fill="#DC2626"/><path d="M32 12L52 32H32V12Z" fill="#FB923C" opacity="0.85"/></svg>'
      },
      groww: {
        tier: 'GOLD',
        assets: 'Indian Stocks, F&O, Direct MF, IPOs',
        rating: '4.5',
        ratingLabel: 'Great',
        stars: 4.5,
        reviews: '19.3K',
        accounts: '13.0M',
        gradient: 'linear-gradient(112deg, #059669 0%, #0c2638 36%, #050812 68%, #2563eb 100%)',
        openUrl: 'https://groww.in/',
        highlights: ['#1 India (13M+ Active)', '915 Trading Terminal', '₹0 AMC'],
        description: 'India\'s #1 stock broker by NSE active clients (1.30 crore+ investors), combining a clean beginner-friendly experience with the 915 active F&O charting terminal.',
        specs: {
          'Minimum Deposit': '₹0 Account Opening',
          'Demat AMC': '₹0 AMC',
          'Tradable Assets': 'Stocks, F&O, ETFs, Direct Mutual Funds',
          'Regulation': 'SEBI Registered',
          'Platforms': 'Groww App, 915 Web Terminal',
          'Brokerage': '₹20 Flat per executed order'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="24" fill="#5367FF"/><path d="M8 34C15 26 23 26 30 33C37 40 46 37 55.8 29C55.9 30 56 31 56 32C56 45.3 45.3 56 32 56C19.3 56 8.9 46.2 8 34Z" fill="#00D09C"/></svg>'
      },
      angelone: {
        tier: 'GOLD',
        assets: 'Stocks, F&O, Commodities, ETFs, IPOs',
        rating: '4.4',
        ratingLabel: 'Great',
        stars: 4.5,
        reviews: '15.8K',
        accounts: '6.99M',
        gradient: 'linear-gradient(112deg, #c2410c 0%, #271729 36%, #050812 68%, #1d4ed8 100%)',
        openUrl: 'https://www.angelone.in/',
        highlights: ['#2 India (6.99M+ Active)', 'Direct TV Chart Trading', 'Free SmartAPI'],
        description: 'India\'s second-largest active stockbroker offering NSE-listed stability, direct TradingView chart order execution, Instatrade options, and free SmartAPI algorithmic trading.',
        specs: {
          'Minimum Deposit': '₹0 Account Opening',
          'Demat AMC': '₹0 First Year / ₹240+GST',
          'Tradable Assets': 'NSE, BSE, MCX, NCDEX, F&O',
          'Regulation': 'SEBI Registered (NSE Listed)',
          'Platforms': 'Angel One SuperApp, TradingView, SmartAPI',
          'Brokerage': '₹0 Delivery / ₹20 Intraday & F&O'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#0F172A"/><path d="M32 14L48 48H39L32 32L25 48H16L32 14Z" fill="#F97316"/><path d="M26 38H38L32 26L26 38Z" fill="#38BDF8"/></svg>'
      },
      upstox: {
        tier: 'GOLD',
        assets: 'Stocks, F&O, Commodities, ETFs, IPOs',
        rating: '4.4',
        ratingLabel: 'Great',
        stars: 4.5,
        reviews: '9.1K',
        accounts: '1.84M',
        gradient: 'linear-gradient(112deg, #6d28d9 0%, #2e1065 36%, #060812 68%, #7c3aed 100%)',
        openUrl: 'https://upstox.com/',
        highlights: ['1.84M+ NSE Active Clients', 'Pro TradingView Mode', 'Fast Option Chain'],
        description: 'Backed by leading institutional investors, Upstox Pro delivers TradingView chart trading, real-time option chain analytics, GTT orders, and multi-segment F&O execution.',
        specs: {
          'Minimum Deposit': '₹0 Account Opening',
          'Demat AMC': '₹0 First Year / ~₹300+GST',
          'Tradable Assets': 'Equities, Options, Futures, MCX',
          'Regulation': 'SEBI Registered',
          'Platforms': 'Upstox Pro Web & Mobile, TV',
          'Brokerage': 'Flat ₹20 per order'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#5B21B6"/><path d="M20 20V34C20 40.6 25.4 46 32 46C38.6 46 44 40.6 44 34V20H37V34C37 36.8 34.8 39 32 39C29.2 39 27 36.8 27 34V20H20Z" fill="#FFFFFF"/><path d="M32 14L38 22H26L32 14Z" fill="#34D399"/></svg>'
      },
      fyers: {
        tier: 'GOLD',
        assets: 'Indian Stocks, F&O, Commodities, ETFs',
        rating: '4.5',
        ratingLabel: 'Great',
        stars: 4.5,
        reviews: '6.2K',
        accounts: '210.5K',
        gradient: 'linear-gradient(112deg, #1d4ed8 0%, #0f1e45 36%, #050812 68%, #0ea5e9 100%)',
        openUrl: 'https://fyers.in/',
        highlights: ['Native TV Chart Execution', '₹0 AMC Lifetime', 'Free Python Algo API'],
        description: 'Technology-first Indian broker focused on pure technical & options traders with direct TradingView chart trading, ₹0 AMC, and free high-speed historical APIs.',
        specs: {
          'Minimum Deposit': '₹0 Account Opening',
          'Demat AMC': '₹0 Lifetime Free',
          'Tradable Assets': 'NSE, BSE, MCX, F&O, ETFs',
          'Regulation': 'SEBI Registered',
          'Platforms': 'FYERS Web, FYERS Next, TradingView',
          'Brokerage': '₹0 Delivery / ₹20 F&O'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#2563EB"/><path d="M20 18H46L41 26H28V31H41L37 38H28V48H20V18Z" fill="#FFFFFF"/></svg>'
      },
      kotakneo: {
        tier: 'GOLD',
        assets: 'Stocks, F&O, Commodities, ETFs',
        rating: '4.3',
        ratingLabel: 'Great',
        stars: 4.0,
        reviews: '5.4K',
        accounts: '850.0K',
        gradient: 'linear-gradient(112deg, #b91c1c 0%, #22122e 36%, #050812 68%, #1d4ed8 100%)',
        openUrl: 'https://www.kotaksecurities.com/',
        highlights: ['Bank-Backed Trust', 'Trade Free Youth Plans', 'Neo Trade API'],
        description: 'Backed by Kotak Mahindra Bank, Kotak Neo combines bank-grade security with competitive zero-brokerage youth intraday plans and modern TradingView charting.',
        specs: {
          'Minimum Deposit': '₹0',
          'Segments': 'NSE, BSE, MCX, F&O',
          'Tradable Assets': 'Stocks, Derivatives, Commodities, ETFs',
          'Regulation': 'SEBI Registered (Kotak Group)',
          'Platforms': 'Kotak Neo Web, App & API',
          'Brokerage': 'Trade Free Youth / Flat ₹20'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#DC2626"/><path d="M18 32C18 24.3 24.3 20 30 26L34 38C39.7 44 46 39.7 46 32C46 24.3 39.7 20 34 26L30 38C24.3 44 18 39.7 18 32Z" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/></svg>'
      },
      aliceblue: {
        tier: 'SILVER',
        assets: 'Stocks, F&O, MCX Commodities',
        rating: '4.2',
        ratingLabel: 'Great',
        stars: 4.0,
        reviews: '3.9K',
        accounts: '240.0K',
        gradient: 'linear-gradient(112deg, #0284c7 0%, #0c2240 36%, #050812 68%, #2563eb 100%)',
        openUrl: 'https://aliceblueonline.com/',
        highlights: ['ANT Web & API', 'Basket & Margin Orders', '₹15 - ₹20 Brokerage'],
        description: 'Popular Indian discount broker built around the ANT trading ecosystem, offering third-party algo API bridges, basket orders, and low-cost F&O & MCX execution.',
        specs: {
          'Minimum Deposit': '₹0',
          'Segments': 'NSE, BSE, MCX',
          'Tradable Assets': 'Equities, Options, Futures, MCX',
          'Regulation': 'SEBI Registered',
          'Platforms': 'ANT Web, ANT Mobi, ANT API',
          'Brokerage': '₹15 - ₹20 per order'
        },
        heroSvg: '<svg width="84" height="84" viewBox="0 0 64 64" fill="none"><rect x="6" y="6" width="52" height="52" rx="14" fill="#0284C7"/><path d="M32 15L48 47H40L32 30L24 47H16L32 15Z" fill="#FFFFFF"/><circle cx="32" cy="42" r="4" fill="#38BDF8"/></svg>'
      }
    };

    const BROKER_CAT_HEADERS = {
      crypto: {
        title: 'Crypto Brokers & Exchanges',
        sub: 'Trade Bitcoin, Ethereum, Crypto Options & Perpetual Futures with FIU-registered and global exchanges.',
        featuredId: 'delta'
      },
      forex: {
        title: 'Forex & CFD Brokers',
        sub: 'Regulated ECN & Raw-Spread FX brokers supporting TradingView, MT4/MT5, cTrader, Metals & Indices.',
        featuredId: 'exness'
      },
      india: {
        title: 'Indian Stock & F&O Brokers',
        sub: 'SEBI-registered Indian brokers for NSE/BSE equities, Nifty/BankNifty Options, MCX Commodities & ETFs.',
        featuredId: 'dhan'
      }
    };

    let activeBrokerShowcaseCat = 'crypto';
    let brokerShowcaseQuery = '';

    function getCategoryBrokers(cat) {
      if (cat === 'forex') return FOREX_BROKERS_LIST;
      if (cat === 'india') return INDIAN_BROKERS_LIST;
      return CRYPTO_BROKERS_LIST;
    }

    function getAllBrokersFlat() {
      return [...CRYPTO_BROKERS_LIST, ...FOREX_BROKERS_LIST, ...INDIAN_BROKERS_LIST];
    }

    function buildBrokerStarsHtml(starsCount) {
      let out = '';
      for (let i = 1; i <= 5; i++) {
        if (i <= Math.floor(starsCount)) {
          out += '<svg width="13" height="13" viewBox="0 0 24 24" fill="#ffffff"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
        } else if (i - 0.5 <= starsCount) {
          out += '<svg width="13" height="13" viewBox="0 0 24 24" fill="none"><defs><linearGradient id="halfStarGrad"><stop offset="50%" stop-color="#ffffff"/><stop offset="50%" stop-color="rgba(255,255,255,0.28)"/></linearGradient></defs><path fill="url(#halfStarGrad)" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
        } else {
          out += '<svg width="13" height="13" viewBox="0 0 24 24" fill="rgba(255,255,255,0.28)"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
        }
      }
      return out;
    }

    function renderBrokerLogoBox(broker, sizePx = 86) {
      const meta = BROKER_SHOWCASE_META[broker.id] || {};
      if (meta.heroSvg) return meta.heroSvg;
      return `<div style="width:${sizePx}px;height:${sizePx}px;border-radius:20px;background:${broker.color};color:${broker.textColor || '#fff'};display:flex;align-items:center;justify-content:center;font-size:${Math.round(sizePx * 0.36)}px;font-weight:900;letter-spacing:-0.03em;">${broker.icon}</div>`;
    }

    function openBrokerLearnMoreModal(brokerId) {
      const b = getAllBrokersFlat().find(x => x.id === brokerId);
      if (!b) return;
      const meta = BROKER_SHOWCASE_META[b.id] || {};
      const modal = document.getElementById('brokerDetailModal');
      const titleEl = document.getElementById('brokerDetailModalTitle');
      const bodyEl = document.getElementById('brokerDetailModalBody');
      if (!modal || !titleEl || !bodyEl) return;

      const openUrl = safeHttpUrl(b.affiliateUrl || meta.openUrl || '');
      const tier = meta.tier || 'PARTNER';
      const rating = meta.rating || '4.5';
      const reviews = meta.reviews || '4.2K';
      const accounts = meta.accounts || '110K';
      const specs = meta.specs || {};
      const highlights = meta.highlights || [b.tag, b.category + ' Markets'];

      titleEl.innerHTML = `
        <span style="width:30px;height:30px;border-radius:7px;background:#fff;display:inline-flex;align-items:center;justify-content:center;overflow:hidden;padding:2px;">${(meta.heroSvg || '').replace(/width="\d+" height="\d+"/, 'width="26" height="26"') || escapeAlertHtml(b.icon)}</span>
        <span>${escapeAlertHtml(b.name)}</span>
        <span class="tv-broker-card-tier">${escapeAlertHtml(tier)}</span>
      `;

      const specsHtml = Object.entries(specs).map(([k, v]) => `
        <div class="broker-spec-item">
          <div class="broker-spec-lbl">${escapeAlertHtml(k)}</div>
          <div class="broker-spec-val">${escapeAlertHtml(v)}</div>
        </div>
      `).join('');

      const chipsHtml = highlights.map(h => `<span class="tv-broker-chip">${escapeAlertHtml(h)}</span>`).join('');

      bodyEl.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:10px;">
          <div style="font-size:12.5px;color:#94a3b8;">Tradable assets: <strong style="color:#f0f3fa;">${escapeAlertHtml(meta.assets || b.category)}</strong></div>
          <div style="display:flex;align-items:center;gap:12px;font-size:12.5px;color:#e2e8f0;">
            <span><strong>${escapeAlertHtml(rating)} ★</strong> (${escapeAlertHtml(meta.ratingLabel || 'Great')})</span>
            <span><strong>${escapeAlertHtml(reviews)}</strong> Reviews</span>
            <span><strong>${escapeAlertHtml(accounts)}</strong> Accounts</span>
          </div>
        </div>
        <p style="font-size:13px;line-height:1.55;color:#cbd5e1;margin-bottom:12px;">${escapeAlertHtml(meta.description || (b.name + ' provides institutional-grade execution for ' + b.category + ' traders.'))}</p>
        <div class="tv-broker-card-chips" style="margin-bottom:12px;">${chipsHtml}</div>
        <div class="broker-detail-specs">${specsHtml}</div>
        <div style="display:flex;align-items:center;gap:10px;margin-top:16px;padding-top:14px;border-top:1px solid #1e222d;">
          <a href="${openUrl}" target="_blank" rel="noopener noreferrer" class="tv-broker-btn-white" style="flex:1;justify-content:center;">
            <span>Open account</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          </a>
          <button type="button" class="tv-broker-btn-outline" id="btnSelectBrokerFromModal" style="flex:1;justify-content:center;background:#060709;">
            ✓ Select in Terminal
          </button>
        </div>
      `;

      const selBtn = document.getElementById('btnSelectBrokerFromModal');
      if (selBtn) {
        selBtn.addEventListener('click', () => {
          if (typeof selectBroker === 'function') selectBroker(b);
          modal.classList.remove('open');
        });
      }

      modal.classList.add('open');
    }

    function buildPicStyleBrokerCard(b, isFeatured) {
      const meta = BROKER_SHOWCASE_META[b.id] || {};
      const openUrl = b.affiliateUrl || meta.openUrl || '#';
      const tier = meta.tier || 'SILVER';
      const tierClass = tier === 'GOLD' ? 'tier-gold' : (tier === 'PLATINUM' ? 'tier-platinum' : '');
      const cardGrad = meta.gradient || 'linear-gradient(112deg, #1d4ed8 0%, #172554 35%, #050814 68%, #0284c7 100%)';
      const cardStyle = `background: ${cardGrad};`;
      const starsHtml = buildBrokerStarsHtml(meta.stars || 4.5);

      return `
        <div class="tv-broker-hero-card" style="${cardStyle}">
          ${isFeatured ? '<span class="tv-broker-featured-badge">FEATURED</span>' : ''}
          <div class="tv-broker-hero-left">
            <div class="tv-broker-hero-title-row">
              <h2 class="tv-broker-hero-name">${b.name}</h2>
              <span class="tv-broker-tier-badge ${tierClass}">${tier}</span>
            </div>
            <div class="tv-broker-hero-assets">Tradable assets: ${meta.assets || b.category}</div>

            <div class="tv-broker-hero-stats">
              <div class="tv-broker-stat-col">
                <div class="tv-broker-stat-top">
                  <span>${meta.rating || '4.5'} • ${meta.ratingLabel || 'Great'}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true">
                    <path d="M12 2l2.4 2.4 3.4-.3.9 3.3 2.9 1.8-1.2 3.2 1.2 3.2-2.9 1.8-.9 3.3-3.4-.3L12 22l-2.4-2.4-3.4.3-.9-3.3-2.9-1.8 1.2-3.2-1.2-3.2 2.9-1.8.9-3.3 3.4.3L12 2zm-1.2 13.1l5.1-5.1-1.4-1.4-3.7 3.7-1.7-1.7-1.4 1.4 3.1 3.1z"/>
                  </svg>
                </div>
                <div class="tv-broker-stars">${starsHtml}</div>
              </div>

              <div class="tv-broker-stat-col">
                <div class="tv-broker-stat-top">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                  </svg>
                  <span>${meta.reviews || '5.5K'}</span>
                </div>
                <div class="tv-broker-stat-sub">Reviews</div>
              </div>

              <div class="tv-broker-stat-col">
                <div class="tv-broker-stat-top">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                  </svg>
                  <span>${meta.accounts || '144.6K'}</span>
                </div>
                <div class="tv-broker-stat-sub">Accounts</div>
              </div>
            </div>

            <div class="tv-broker-hero-actions">
              <a href="${openUrl}" target="_blank" rel="noopener noreferrer" class="tv-broker-btn-white">
                <span>Open account</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                  <polyline points="15 3 21 3 21 9"></polyline>
                  <line x1="10" y1="14" x2="21" y2="3"></line>
                </svg>
              </a>
              <button type="button" class="tv-broker-btn-outline" data-learn-broker="${b.id}">
                Learn more
              </button>
            </div>
          </div>

          <div class="tv-broker-hero-right">
            <div class="tv-broker-stack">
              <div class="tv-broker-stack-back2"></div>
              <div class="tv-broker-stack-back1"></div>
              <div class="tv-broker-stack-front">
                ${renderBrokerLogoBox(b, 86)}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    function renderBrokerShowcase(cat = 'crypto') {
      if (!BROKER_CAT_HEADERS[cat]) cat = 'crypto';
      activeBrokerShowcaseCat = cat;
      const headCfg = BROKER_CAT_HEADERS[cat];

      const titleEl = document.getElementById('brokerShowcaseTitle');
      const subEl = document.getElementById('brokerShowcaseSub');
      const gridCountEl = document.getElementById('brokerShowcaseGridCount');
      const listMount = document.getElementById('brokerShowcaseListMount');

      if (titleEl) titleEl.textContent = headCfg.title;
      if (subEl) subEl.textContent = headCfg.sub;

      // Sync pill tabs
      document.querySelectorAll('#brokerShowcaseTabs .tv-broker-cat-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.bcat === cat);
      });

      // Sync left sidebar & mobile topbar broker item
      const sideBrokerEl = document.getElementById('sideItemBroker');
      if (sideBrokerEl) sideBrokerEl.classList.add('active');
      const mobBrokerBtn = document.getElementById('btnMobileTopBroker');
      if (mobBrokerBtn) mobBrokerBtn.classList.add('active');

      const list = getCategoryBrokers(cat);
      const q = brokerShowcaseQuery.trim().toLowerCase();
      const filtered = list.filter(b => {
        if (!q) return true;
        const meta = BROKER_SHOWCASE_META[b.id] || {};
        return b.name.toLowerCase().includes(q) ||
          b.tag.toLowerCase().includes(q) ||
          (meta.assets || '').toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q);
      });

      // Put featured broker first so it sits cleanly at top just like the screenshot
      const ordered = [...filtered].sort((a, b) => {
        if (a.id === headCfg.featuredId) return -1;
        if (b.id === headCfg.featuredId) return 1;
        return 0;
      });

      if (gridCountEl) gridCountEl.textContent = `${ordered.length} Broker${ordered.length === 1 ? '' : 's'}`;

      if (listMount) {
        if (ordered.length === 0) {
          listMount.innerHTML = '<div style="padding:28px;text-align:center;color:#787b86;background:#000000;border:1px solid #1e222d;border-radius:12px;">No brokers match your search.</div>';
          return;
        }

        listMount.innerHTML = ordered.map(b => buildPicStyleBrokerCard(b, b.id === headCfg.featuredId)).join('');

        listMount.querySelectorAll('[data-learn-broker]').forEach(btn => {
          btn.addEventListener('click', () => openBrokerLearnMoreModal(btn.dataset.learnBroker));
        });
      }
    }

    function selectBrokerCategory(brokerCat = 'crypto') {
      document.querySelectorAll('#homeLeftSidebar .home-side-item').forEach(el => el.classList.remove('active'));

      const cmdBarEl = document.querySelector('.tv-home-cmdbar');
      if (cmdBarEl) cmdBarEl.style.display = 'none';
      const deltaBannerEl = document.getElementById('deltaHomeBanner');
      if (deltaBannerEl) deltaBannerEl.style.display = 'none';
      const bmSec = document.getElementById('homeBenchmarksSection');
      if (bmSec) bmSec.style.display = 'none';

      const mainContainer = document.querySelector('.main-page-container');
      if (mainContainer) {
        mainContainer.querySelectorAll(':scope > [data-tv-cats]').forEach(sec => {
          sec.classList.add('tv-cat-hidden');
        });
        const sregBar = document.getElementById('tvStocksRegionBar');
        if (sregBar) sregBar.classList.add('tv-cat-hidden');
      }

      const toolsSec = document.getElementById('tvToolsShowcaseSection');
      if (toolsSec) toolsSec.classList.add('tv-cat-hidden');
      const csvSec = document.getElementById('tvCsvShowcaseSection');
      if (csvSec) csvSec.classList.add('tv-cat-hidden');
      const brokerSec = document.getElementById('tvBrokerShowcaseSection');
      if (brokerSec) brokerSec.classList.remove('tv-cat-hidden');

      renderBrokerShowcase(brokerCat);

      const mainScroll = document.getElementById('homeMainScroll') || document.getElementById('homeScreen');
      if (mainScroll) mainScroll.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Wire Sidebar & Mobile Topbar Broker Clicks
    document.querySelectorAll('#homeLeftSidebar [data-broker-cat]').forEach(item => {
      item.addEventListener('click', () => {
        const bCat = item.dataset.brokerCat || 'crypto';
        selectBrokerCategory(bCat);
      });
    });
    document.getElementById('btnMobileTopBroker')?.addEventListener('click', () => {
      selectBrokerCategory(activeBrokerShowcaseCat || 'crypto');
    });
    document.querySelectorAll('#homeLeftSidebar .home-side-item:not(#sideItemBroker)').forEach(item => {
      item.addEventListener('click', () => {
        document.getElementById('btnMobileTopBroker')?.classList.remove('active');
      });
    });

    // Wire Broker Showcase Internal Tabs & Search
    document.querySelectorAll('#brokerShowcaseTabs .tv-broker-cat-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const bCat = tab.dataset.bcat || 'crypto';
        selectBrokerCategory(bCat);
      });
    });

    const brokerSearchEl = document.getElementById('brokerShowcaseSearch');
    if (brokerSearchEl) {
      brokerSearchEl.addEventListener('input', (e) => {
        brokerShowcaseQuery = e.target.value;
        renderBrokerShowcase(activeBrokerShowcaseCat);
      });
    }

    // Wire Broker Detail Modal Close
    const brokerDetailModal = document.getElementById('brokerDetailModal');
    const btnCloseBrokerDetail = document.getElementById('btnCloseBrokerDetail');
    if (btnCloseBrokerDetail && brokerDetailModal) {
      btnCloseBrokerDetail.addEventListener('click', () => brokerDetailModal.classList.remove('open'));
    }
    if (brokerDetailModal) {
      brokerDetailModal.addEventListener('click', (e) => {
        if (e.target === brokerDetailModal) brokerDetailModal.classList.remove('open');
      });
    }


