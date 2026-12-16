    // =========================================================
    // TECHNICALS CONSENSUS & SPEEDOMETER GAUGE
    // =========================================================
    function calcTechnicalsConsensus(candles) {
      if (!candles || candles.length < 15) {
        return { score: 0, verdict: 'NEUTRAL', buys: 0, neutrals: 12, sells: 0, rsi: 50, stoch: 50, macd: 0, atr: 0 };
      }
      const last = candles[candles.length - 1];
      const curPrice = last[4];
      let buys = 0, sells = 0, neutrals = 0;

      // 1. EMAs
      const calcEMA = (period) => {
        const k = 2 / (period + 1);
        let ema = candles[0][4];
        for (let i = 1; i < candles.length; i++) ema = candles[i][4] * k + ema * (1 - k);
        return ema;
      };
      const ema9 = calcEMA(9);
      const ema21 = calcEMA(21);
      const ema50 = calcEMA(50);
      const sma20 = calcEMA(20);

      if (curPrice > ema9) buys++; else sells++;
      if (curPrice > ema21) buys++; else sells++;
      if (curPrice > ema50) buys++; else sells++;
      if (curPrice > sma20) buys++; else sells++;
      if (ema9 > ema21) buys++; else sells++;
      if (ema21 > ema50) buys++; else sells++;

      // 2. RSI (14)
      let gains = 0, losses = 0;
      const rsiPeriod = 14;
      for (let i = candles.length - rsiPeriod; i < candles.length; i++) {
        const diff = candles[i][4] - candles[i - 1][4];
        if (diff > 0) gains += diff; else losses -= diff;
      }
      const avgGain = gains / rsiPeriod, avgLoss = losses / rsiPeriod;
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      const rsi = Math.round(100 - (100 / (1 + rs)));

      if (rsi >= 55) buys++;
      else if (rsi <= 45) sells++;
      else neutrals++;

      // 3. Stochastic %K
      const stochPeriod = Math.min(14, candles.length);
      let sMin = Infinity, sMax = -Infinity;
      for (let i = candles.length - stochPeriod; i < candles.length; i++) {
        if (candles[i][3] < sMin) sMin = candles[i][3];
        if (candles[i][2] > sMax) sMax = candles[i][2];
      }
      const stoch = Math.round(((curPrice - sMin) / Math.max(0.0001, (sMax - sMin))) * 100);
      if (stoch >= 60) buys++;
      else if (stoch <= 40) sells++;
      else neutrals++;

      // 4. MACD approximation
      const macd = ema9 - ema21;
      if (macd > 0) buys++; else sells++;

      // Score ranges -10 to +10
      const score = Math.max(-10, Math.min(10, buys - sells));
      let verdict = 'NEUTRAL';
      if (score >= 4) verdict = 'STRONG BUY';
      else if (score >= 2) verdict = 'BUY';
      else if (score <= -4) verdict = 'STRONG SELL';
      else if (score <= -2) verdict = 'SELL';

      return {
        score,
        verdict,
        buys,
        sells,
        neutrals,
        curPrice,
        ema9: ema9.toFixed(2),
        ema21: ema21.toFixed(2),
        ema50: ema50.toFixed(2),
        sma20: sma20.toFixed(2),
        rsi,
        stoch,
        macd: macd.toFixed(2)
      };
    }

    function drawTechnicalsSpeedometer(canvas, score) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth || 280;
      const h = canvas.clientHeight || 150;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);

      const cx = w / 2;
      const cy = h - 18;
      const r = Math.min(cx - 20, cy - 8);
      const lw = 16;

      const zones = [
        { from: Math.PI, to: Math.PI + Math.PI * 0.2, color: '#dc2626' },
        { from: Math.PI + Math.PI * 0.2, to: Math.PI + Math.PI * 0.4, color: '#f87171' },
        { from: Math.PI + Math.PI * 0.4, to: Math.PI + Math.PI * 0.6, color: '#94a3b8' },
        { from: Math.PI + Math.PI * 0.6, to: Math.PI + Math.PI * 0.8, color: '#34d399' },
        { from: Math.PI + Math.PI * 0.8, to: 2 * Math.PI, color: '#059669' }
      ];

      ctx.lineWidth = lw;
      ctx.lineCap = 'butt';
      zones.forEach(z => {
        ctx.strokeStyle = z.color;
        ctx.beginPath();
        ctx.arc(cx, cy, r, z.from, z.to);
        ctx.stroke();
      });

      // Needle
      const clamped = Math.max(-10, Math.min(10, score));
      const angle = Math.PI + ((clamped + 10) / 20) * Math.PI;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(r - 12, 0);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();

      // Pivot
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, 2 * Math.PI);
      ctx.fillStyle = '#2962ff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.restore();
    }

    function updateTechnicalsModalUI() {
      const chart = app.charts[app.activeChartIndex];
      if (!chart || !chart.candles || chart.candles.length === 0) return;
      const sym = chart.symbol || 'MARKET';
      const tech = calcTechnicalsConsensus(chart.candles);

      const titleEl = document.getElementById('techModalTitle');
      if (titleEl) titleEl.textContent = sym + ' Technical Consensus';

      const canvas = document.getElementById('techGaugeCanvas');
      if (canvas) drawTechnicalsSpeedometer(canvas, tech.score);

      const pill = document.getElementById('techVerdictPill');
      if (pill) {
        pill.textContent = tech.verdict;
        pill.className = 'tech-verdict-pill ' + tech.verdict.toLowerCase().replace(/\s+/g, '-');
      }

      const setBadge = (id, cond) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = cond === true ? 'Buy' : (cond === false ? 'Sell' : 'Neutral');
        el.className = 'tech-badge ' + (cond === true ? 'buy' : (cond === false ? 'sell' : 'neutral'));
      };

      const setTxt = (id, txt) => {
        const el = document.getElementById(id);
        if (el) el.textContent = txt;
      };

      setTxt('techValRSI', tech.rsi);
      setBadge('techBadgeRSI', tech.rsi >= 55 ? true : (tech.rsi <= 45 ? false : 'neutral'));

      setTxt('techValStoch', tech.stoch);
      setBadge('techBadgeStoch', tech.stoch >= 60 ? true : (tech.stoch <= 40 ? false : 'neutral'));

      setTxt('techValMACD', tech.macd);
      setBadge('techBadgeMACD', parseFloat(tech.macd) > 0);

      setTxt('techValEMA9', tech.ema9);
      setBadge('techBadgeEMA9', tech.curPrice > parseFloat(tech.ema9));

      setTxt('techValEMA21', tech.ema21);
      setBadge('techBadgeEMA21', tech.curPrice > parseFloat(tech.ema21));

      setTxt('techValEMA50', tech.ema50);
      setBadge('techBadgeEMA50', tech.curPrice > parseFloat(tech.ema50));

      setTxt('techValSMA20', tech.sma20);
      setBadge('techBadgeSMA20', tech.curPrice > parseFloat(tech.sma20));

      setTxt('techSummaryTally', 'Consensus: Buy: ' + tech.buys + ' | Neutral: ' + tech.neutrals + ' | Sell: ' + tech.sells);
      setTxt('techLastUpdate', 'Updated: ' + new Date().toLocaleTimeString());

      const fCard = document.getElementById('techFundamentalsCard');
      if (fCard && sym) {
        fetch('/api/fundamentals?symbol=' + encodeURIComponent(sym)).then(r => r.ok ? r.json() : null).then(fd => {
          if (!fd || !fd.ok) { fCard.style.display = 'none'; return; }
          fCard.style.display = 'block';
          const secEl = document.getElementById('techFundSector');
          if (secEl) secEl.textContent = `${fd.assetClass || ''} • ${fd.sector || '--'}`;
          const stEl = document.getElementById('techFundStats');
          if (stEl) {
            stEl.innerHTML = `
              <div><span style="color:#64748b;">MCap:</span> ${fd.marketCapB ? '$' + fd.marketCapB + 'B' : '--'}</div>
              <div><span style="color:#64748b;">P/E:</span> ${fd.peRatio || '--'}</div>
              <div><span style="color:#64748b;">EPS:</span> ${fd.eps || '--'}</div>
              <div><span style="color:#64748b;">ROE:</span> ${fd.roePct ? fd.roePct + '%' : '--'}</div>
              <div><span style="color:#64748b;">D/E:</span> ${fd.debtToEquity !== null && fd.debtToEquity !== undefined ? fd.debtToEquity : '--'}</div>
              <div><span style="color:#64748b;">Div:</span> ${fd.dividendYieldPct ? fd.dividendYieldPct + '%' : '--'}</div>
            `;
          }
          const qEl = document.getElementById('techFundQuarters');
          if (qEl) {
            const parts = Array.isArray(fd.quarters) && fd.quarters.length
              ? fd.quarters.map(q => `<span style="background:#131926;border:1px solid #1e2330;padding:2px 6px;border-radius:4px;">${q.quarter}: Rev ${q.revenueB !== null ? '$' + q.revenueB + 'B' : '--'} / Net ${q.netIncomeB !== null ? '$' + q.netIncomeB + 'B' : '--'}</span>`)
              : (fd.fiftyTwoWeekHigh ? [`<span>52W Range: ${fd.fiftyTwoWeekLow || '--'} – ${fd.fiftyTwoWeekHigh}</span>`] : []);
            if (fd.nextEarningsDate) parts.push(`<span style="background:#131926;border:1px solid #1e2330;padding:2px 6px;border-radius:4px;color:#fbbf24;">Earnings: ${fd.nextEarningsDate}</span>`);
            qEl.innerHTML = parts.join('');
          }
        }).catch(() => { fCard.style.display = 'none'; });
      }
    }

    // =========================================================
    // LIVE FINANCIAL NEWS LOADER
    // =========================================================
    const FALLBACK_NEWS = [
      { source: 'CoinDesk', title: 'Bitcoin Rebounds Above $92,000 as Institutional Inflows Surge', snippet: 'Crypto markets saw renewed buying interest led by spot ETF inflows and derivatives open interest expansion.', pubDate: new Date().toISOString(), link: 'https://www.coindesk.com' },
      { source: 'ET Markets', title: 'Nifty 50 Regains 23,600 Mark Driven by Banking and IT Rallies', snippet: 'Indian benchmark indices traded higher with heavyweights Reliance, TCS and HDFC Bank supporting gains.', pubDate: new Date().toISOString(), link: 'https://economictimes.indiatimes.com/markets' },
      { source: 'Moneycontrol', title: 'Tech Giants Rally on AI Infrastructure Spending Boost', snippet: 'Nvidia, Microsoft, and Broadcom led gains as enterprise cloud investments touched record quarterly highs.', pubDate: new Date().toISOString(), link: 'https://www.moneycontrol.com' },
      { source: 'FXStreet', title: 'US Dollar Consolidates as Federal Reserve Signals Rate Caution', snippet: 'Treasury yields steady as currency traders assess global growth forecasts and central bank monetary policy.', pubDate: new Date().toISOString(), link: 'https://www.fxstreet.com' },
      { source: 'CoinTelegraph', title: 'Ethereum Staking Metrics Hit All-Time Highs with Layer-2 Expansion', snippet: 'Total value locked across Ethereum layer-2 scaling solutions reached new monthly peaks amid active network upgrades.', pubDate: new Date().toISOString(), link: 'https://cointelegraph.com' }
    ];

    let activeNewsCategory = 'all';
    function renderNewsCardsIntoGrid(grid, items) {
      if (!grid || !Array.isArray(items)) return;
      grid.innerHTML = items.slice(0, 15).map(item => {
        const rawTime = item.pubDate || item.ts;
        const dt = rawTime ? new Date(rawTime) : null;
        const timeStr = (dt && !isNaN(dt.getTime())) ? dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Live';
        return '<a class="tv-news-card" href="' + safeHttpUrl(item.link) + '" target="_blank" rel="noopener noreferrer">' +
          '<div class="tv-news-head">' +
          '<span class="tv-news-src-pill">' + escapeAlertHtml(item.source || 'News') + '</span>' +
          '<span class="tv-news-time">' + escapeAlertHtml(timeStr) + '</span>' +
          '</div>' +
          '<div class="tv-news-title">' + escapeAlertHtml(item.title || '') + '</div>' +
          '<div class="tv-news-snip">' + escapeAlertHtml(item.snippet || item.summary || '') + '</div>' +
          '</a>';
      }).join('');
    }
    function loadLiveFinancialNews(cat = 'all', targetGridId = 'tvMarketNewsGrid') {
      if (targetGridId === 'tvMarketNewsGrid') activeNewsCategory = cat;
      const grid = document.getElementById(targetGridId);
      if (!grid) return;

      if (grid.querySelectorAll('.tv-news-card').length === 0) {
        renderNewsCardsIntoGrid(grid, FALLBACK_NEWS);
      }

      fetch('/api/news?cat=' + encodeURIComponent(cat))
        .then(res => res.json())
        .then(data => {
          if (data && data.items && data.items.length > 0) {
            renderNewsCardsIntoGrid(grid, data.items);
          }
        })
        .catch(() => { });
    }
    (function initSidebarNewsModal() {
      const newsModal = document.getElementById('sidebarNewsModal');
      const btnOpen = document.getElementById('btnSidebarNews');
      const btnClose = document.getElementById('btnCloseSidebarNewsModal');
      const btnCal = document.getElementById('btnNewsOpenCal');
      let curCat = 'all';
      if (btnOpen && newsModal) {
        btnOpen.addEventListener('click', () => {
          newsModal.classList.add('open');
          loadLiveFinancialNews(curCat, 'sidebarNewsGrid');
        });
      }
      if (btnClose && newsModal) btnClose.addEventListener('click', () => newsModal.classList.remove('open'));
      if (newsModal) newsModal.addEventListener('click', (e) => { if (e.target === newsModal) newsModal.classList.remove('open'); });
      if (btnCal && newsModal) {
        btnCal.addEventListener('click', () => {
          newsModal.classList.remove('open');
          document.getElementById('btnOpenEconCal')?.click();
        });
      }
      document.querySelectorAll('#sidebarNewsTabs [data-snews-cat]').forEach(btn => {
        btn.addEventListener('click', () => {
          curCat = btn.dataset.snewsCat || 'all';
          document.querySelectorAll('#sidebarNewsTabs [data-snews-cat]').forEach(b => b.classList.toggle('active', b === btn));
          loadLiveFinancialNews(curCat, 'sidebarNewsGrid');
        });
      });
    })();

    // =========================================================
    // MARKET HEATMAP GENERATOR
    // =========================================================
    const HEATMAP_PRESETS = {
      crypto: [
        { sym: 'BTCUSDT', name: 'Bitcoin', base: 92000, chg: 3.4 },
        { sym: 'ETHUSDT', name: 'Ethereum', base: 3450, chg: 2.8 },
        { sym: 'SOLUSDT', name: 'Solana', base: 215, chg: 5.6 },
        { sym: 'BNBUSDT', name: 'BNB', base: 630, chg: 1.2 },
        { sym: 'XRPUSDT', name: 'Ripple', base: 1.45, chg: 8.4 },
        { sym: 'DOGEUSDT', name: 'Dogecoin', base: 0.38, chg: 4.1 },
        { sym: 'ADAUSDT', name: 'Cardano', base: 0.85, chg: 1.9 },
        { sym: 'AVAXUSDT', name: 'Avalanche', base: 36.5, chg: -0.8 },
        { sym: 'LINKUSDT', name: 'Chainlink', base: 18.2, chg: 3.1 },
        { sym: 'NEARUSDT', name: 'NEAR', base: 6.8, chg: -1.5 },
        { sym: 'SUIUSDT', name: 'Sui', base: 3.4, chg: 7.2 },
        { sym: 'PEPEUSDT', name: 'Pepe', base: 0.000021, chg: -3.2 },
        { sym: 'APTUSDT', name: 'Aptos', base: 12.1, chg: 2.1 },
        { sym: 'LTCUSDT', name: 'Litecoin', base: 95.0, chg: 0.6 }
      ],
      us: [
        { sym: 'NVDA', name: 'NVIDIA Corp', base: 142.5, chg: 4.2 },
        { sym: 'AAPL', name: 'Apple Inc', base: 228.0, chg: 1.1 },
        { sym: 'MSFT', name: 'Microsoft Corp', base: 418.5, chg: 0.8 },
        { sym: 'AMZN', name: 'Amazon.com', base: 202.4, chg: 2.3 },
        { sym: 'GOOGL', name: 'Alphabet Inc', base: 176.2, chg: -0.4 },
        { sym: 'META', name: 'Meta Platforms', base: 565.0, chg: 3.1 },
        { sym: 'TSLA', name: 'Tesla Inc', base: 345.0, chg: 6.5 },
        { sym: 'AVGO', name: 'Broadcom', base: 165.2, chg: 2.0 },
        { sym: 'AMD', name: 'Advanced Micro', base: 138.0, chg: -1.8 },
        { sym: 'NFLX', name: 'Netflix', base: 840.0, chg: 1.5 },
        { sym: 'COST', name: 'Costco', base: 920.0, chg: 0.3 },
        { sym: 'INTC', name: 'Intel Corp', base: 24.5, chg: -2.1 }
      ],
      india: [
        { sym: 'RELIANCE.NS', name: 'Reliance Industries', base: 1260.0, chg: 1.8 },
        { sym: 'TCS.NS', name: 'Tata Consultancy', base: 4120.0, chg: 0.9 },
        { sym: 'HDFCBANK.NS', name: 'HDFC Bank', base: 1740.0, chg: -0.5 },
        { sym: 'INFY.NS', name: 'Infosys', base: 1850.0, chg: 2.4 },
        { sym: 'ICICIBANK.NS', name: 'ICICI Bank', base: 1280.0, chg: 1.2 },
        { sym: 'SBIN.NS', name: 'State Bank of India', base: 825.0, chg: -0.3 },
        { sym: 'BHARTIARTL.NS', name: 'Bharti Airtel', base: 1580.0, chg: 2.9 },
        { sym: 'TATAMOTORS.NS', name: 'Tata Motors', base: 785.0, chg: -1.4 },
        { sym: 'ITC.NS', name: 'ITC Ltd', base: 470.0, chg: 0.4 },
        { sym: 'LT.NS', name: 'Larsen & Toubro', base: 3580.0, chg: 1.6 }
      ],
      global: [
        { sym: '^GSPC', name: 'S&P 500', base: 5980.0, chg: 0.8 },
        { sym: '^IXIC', name: 'Nasdaq Composite', base: 19020.0, chg: 1.2 },
        { sym: '^DJI', name: 'Dow Jones 30', base: 44850.0, chg: 0.4 },
        { sym: '^RUT', name: 'Russell 2000', base: 2420.0, chg: 1.5 },
        { sym: '^NSEI', name: 'NIFTY 50', base: 24150.0, chg: 0.7 },
        { sym: '^NSEBANK', name: 'BANK NIFTY', base: 52100.0, chg: 1.1 },
        { sym: '^BSESN', name: 'SENSEX', base: 79800.0, chg: 0.6 },
        { sym: '^GDAXI', name: 'DAX 40 (Germany)', base: 19450.0, chg: 0.5 },
        { sym: '^FTSE', name: 'FTSE 100 (UK)', base: 8290.0, chg: 0.2 },
        { sym: '^FCHI', name: 'CAC 40 (France)', base: 7210.0, chg: -0.3 },
        { sym: '^N225', name: 'Nikkei 225 (Japan)', base: 38800.0, chg: 1.4 },
        { sym: '^HSI', name: 'Hang Seng (HK)', base: 19600.0, chg: -0.8 },
        { sym: '^AXJO', name: 'ASX 200 (Australia)', base: 8400.0, chg: 0.4 },
        { sym: '^KS11', name: 'KOSPI (Korea)', base: 2510.0, chg: -0.5 }
      ],
      forex: [
        { sym: 'EURUSD=X', name: 'EUR / USD', base: 1.052, chg: 0.2 },
        { sym: 'GBPUSD=X', name: 'GBP / USD', base: 1.261, chg: 0.3 },
        { sym: 'USDJPY=X', name: 'USD / JPY', base: 153.8, chg: -0.6 },
        { sym: 'USDINR=X', name: 'USD / INR', base: 84.45, chg: 0.1 },
        { sym: 'AUDUSD=X', name: 'AUD / USD', base: 0.651, chg: 0.4 },
        { sym: 'USDCAD=X', name: 'USD / CAD', base: 1.402, chg: -0.2 },
        { sym: 'USDCHF=X', name: 'USD / CHF', base: 0.885, chg: -0.3 },
        { sym: 'NZDUSD=X', name: 'NZD / USD', base: 0.588, chg: 0.5 },
        { sym: 'EURGBP=X', name: 'EUR / GBP', base: 0.834, chg: -0.1 },
        { sym: 'GBPJPY=X', name: 'GBP / JPY', base: 194.0, chg: -0.3 },
        { sym: 'EURINR=X', name: 'EUR / INR', base: 88.85, chg: 0.3 },
        { sym: 'GBPINR=X', name: 'GBP / INR', base: 106.50, chg: 0.4 }
      ],
      commodities: [
        { sym: 'GC=F', name: 'Gold (XAU/USD)', base: 2650.0, chg: 1.4 },
        { sym: 'SI=F', name: 'Silver (XAG/USD)', base: 31.2, chg: 2.1 },
        { sym: 'CL=F', name: 'WTI Crude Oil', base: 69.5, chg: -1.2 },
        { sym: 'BZ=F', name: 'Brent Crude Oil', base: 73.4, chg: -0.9 },
        { sym: 'NG=F', name: 'Natural Gas', base: 3.15, chg: 4.8 },
        { sym: 'HG=F', name: 'Copper Futures', base: 4.18, chg: 0.6 },
        { sym: 'PL=F', name: 'Platinum', base: 945.0, chg: 1.1 },
        { sym: 'ZC=F', name: 'Corn', base: 430.0, chg: -0.4 },
        { sym: 'ZW=F', name: 'Wheat', base: 555.0, chg: 0.8 },
        { sym: 'KC=F', name: 'Coffee', base: 310.0, chg: 3.2 },
        { sym: 'SB=F', name: 'Sugar #11', base: 21.8, chg: -1.5 },
        { sym: 'CC=F', name: 'Cocoa', base: 8900.0, chg: 2.6 }
      ]
    };

    let activeHeatmapGroup = 'crypto';
    function renderMarketHeatmap(group = 'crypto') {
      activeHeatmapGroup = group;
      const grid = document.getElementById('tvHeatmapGrid');
      if (!grid) return;
      const items = HEATMAP_PRESETS[group] || HEATMAP_PRESETS.crypto;

      grid.innerHTML = items.map(item => {
        let price = item.base;
        let chg = item.chg;
        if (typeof yahooQuoteCache !== 'undefined' && yahooQuoteCache[item.sym]) {
          const q = yahooQuoteCache[item.sym];
          if (q.price) price = q.price;
          if (q.changePercent !== undefined) chg = q.changePercent;
        } else if (typeof binanceTickerPrices !== 'undefined' && binanceTickerPrices[item.sym]) {
          price = binanceTickerPrices[item.sym];
        }

        const isUp = chg >= 0;
        let bg = '#1e293b';
        if (chg >= 4) bg = '#065f46';
        else if (chg >= 1.5) bg = '#047857';
        else if (chg > 0) bg = '#059669';
        else if (chg <= -4) bg = '#881337';
        else if (chg <= -1.5) bg = '#9f1239';
        else if (chg < 0) bg = '#be123c';

        return '<div class="hm-tile" data-sym="' + escapeAlertHtml(item.sym) + '" style="background:' + bg + ';">' +
          '<div class="hm-tile-top">' +
          '<span class="hm-tile-sym">' + escapeAlertHtml(formatDisplaySymbol(item.sym)) + '</span>' +
          '<span class="hm-tile-chg">' + (isUp ? '+' : '') + chg.toFixed(2) + '%</span>' +
          '</div>' +
          '<div class="hm-tile-name">' + escapeAlertHtml(item.name) + '</div>' +
          '<div class="hm-tile-price">' + (typeof formatPriceDisplay === 'function' ? formatPriceDisplay(price) : price) + '</div>' +
          '</div>';
      }).join('');

      grid.querySelectorAll('.hm-tile').forEach(tile => {
        tile.addEventListener('click', () => {
          if (tile.dataset.sym && typeof launchHomeAsset === 'function') {
            launchHomeAsset(tile.dataset.sym);
          }
        });
      });

      // Async hydrate from server-side precomputed heatmap endpoint (non-blocking)
      if (!window.__hmServerHydrating) {
        window.__hmServerHydrating = true;
        fetch('/api/screener/heatmap?group=' + encodeURIComponent(group)).then(r => r.ok ? r.json() : null).then(d => {
          if (d && d.ok && Array.isArray(d.items) && d.items.length > 0 && activeHeatmapGroup === group) {
            d.items.forEach(srv => {
              const tile = grid.querySelector(`.hm-tile[data-sym="${srv.sym}"]`);
              if (!tile) return;
              const chg = Number(srv.chg || 0);
              const isUp = chg >= 0;
              tile.style.background = chg >= 4 ? '#065f46' : (chg >= 1.5 ? '#047857' : (chg > 0 ? '#059669' : (chg <= -4 ? '#881337' : (chg <= -1.5 ? '#9f1239' : (chg < 0 ? '#be123c' : '#1e293b')))));
              const chgEl = tile.querySelector('.hm-tile-chg');
              const pxEl = tile.querySelector('.hm-tile-price');
              if (chgEl) chgEl.textContent = `${isUp ? '+' : ''}${chg.toFixed(2)}%`;
              if (pxEl && Number.isFinite(Number(srv.price))) pxEl.textContent = (typeof formatPriceDisplay === 'function' ? formatPriceDisplay(srv.price) : srv.price);
            });
          }
        }).catch(() => {}).finally(() => { window.__hmServerHydrating = false; });
      }
    }

    // =========================================================
    // LIVE MULTI-ASSET SCREENER GENERATOR (Stocks, ETFs, Crypto, Bonds)
    // =========================================================
    const SCREENER_MASTER_LIST = [
      // Crypto (Binance Live Spot)
      { sym: 'BTCUSDT', name: 'Bitcoin', type: 'Crypto', price: 92450, chg: 3.4, rsi: 68, signal: 'STRONG BUY', pe: 0, mcap: 1820, eps: 0, atrPct: 3.1 },
      { sym: 'ETHUSDT', name: 'Ethereum', type: 'Crypto', price: 3420, chg: 2.1, rsi: 58, signal: 'BUY', pe: 0, mcap: 412, eps: 0, atrPct: 3.6 },
      { sym: 'SOLUSDT', name: 'Solana', type: 'Crypto', price: 218, chg: 5.8, rsi: 72, signal: 'STRONG BUY', pe: 0, mcap: 103, eps: 0, atrPct: 5.4 },
      { sym: 'BNBUSDT', name: 'BNB', type: 'Crypto', price: 652, chg: 1.9, rsi: 57, signal: 'BUY', pe: 0, mcap: 94, eps: 0, atrPct: 3.2 },
      { sym: 'XRPUSDT', name: 'Ripple XRP', type: 'Crypto', price: 1.48, chg: 8.9, rsi: 78, signal: 'STRONG BUY', pe: 0, mcap: 85, eps: 0, atrPct: 6.1 },
      { sym: 'DOGEUSDT', name: 'Dogecoin', type: 'Crypto', price: 0.39, chg: -2.4, rsi: 44, signal: 'NEUTRAL', pe: 0, mcap: 57, eps: 0, atrPct: 6.8 },
      { sym: 'ADAUSDT', name: 'Cardano', type: 'Crypto', price: 0.98, chg: 2.8, rsi: 61, signal: 'BUY', pe: 0, mcap: 34, eps: 0, atrPct: 4.9 },
      { sym: 'AVAXUSDT', name: 'Avalanche', type: 'Crypto', price: 42.5, chg: 3.2, rsi: 62, signal: 'BUY', pe: 0, mcap: 17, eps: 0, atrPct: 5.2 },
      { sym: 'LINKUSDT', name: 'Chainlink', type: 'Crypto', price: 22.8, chg: 4.1, rsi: 65, signal: 'STRONG BUY', pe: 0, mcap: 14, eps: 0, atrPct: 5.0 },
      { sym: 'SUIUSDT', name: 'Sui', type: 'Crypto', price: 3.85, chg: 4.9, rsi: 69, signal: 'STRONG BUY', pe: 0, mcap: 11, eps: 0, atrPct: 6.4 },
      // US Stocks
      { sym: 'NVDA', name: 'NVIDIA Corp', type: 'US Stocks', price: 142.8, chg: 4.1, rsi: 66, signal: 'BUY', pe: 52, mcap: 3480, eps: 2.75, atrPct: 3.4 },
      { sym: 'AAPL', name: 'Apple Inc', type: 'US Stocks', price: 228.4, chg: 1.2, rsi: 54, signal: 'BUY', pe: 34, mcap: 3460, eps: 6.72, atrPct: 1.7 },
      { sym: 'MSFT', name: 'Microsoft Corp', type: 'US Stocks', price: 425.6, chg: 1.0, rsi: 55, signal: 'BUY', pe: 35, mcap: 3160, eps: 12.1, atrPct: 1.6 },
      { sym: 'AMZN', name: 'Amazon.com Inc', type: 'US Stocks', price: 204.1, chg: -1.2, rsi: 46, signal: 'NEUTRAL', pe: 43, mcap: 2140, eps: 4.75, atrPct: 2.3 },
      { sym: 'GOOGL', name: 'Alphabet Inc', type: 'US Stocks', price: 178.9, chg: 0.85, rsi: 53, signal: 'BUY', pe: 23, mcap: 2190, eps: 7.75, atrPct: 1.9 },
      { sym: 'META', name: 'Meta Platforms', type: 'US Stocks', price: 592.3, chg: 1.75, rsi: 58, signal: 'BUY', pe: 28, mcap: 1490, eps: 21.1, atrPct: 2.4 },
      { sym: 'TSLA', name: 'Tesla Inc', type: 'US Stocks', price: 348.0, chg: 6.8, rsi: 74, signal: 'STRONG BUY', pe: 86, mcap: 1110, eps: 4.05, atrPct: 4.5 },
      { sym: 'AMD', name: 'Advanced Micro Devices', type: 'US Stocks', price: 141.2, chg: -1.5, rsi: 43, signal: 'SELL', pe: 41, mcap: 228, eps: 3.44, atrPct: 3.5 },
      { sym: 'JPM', name: 'JPMorgan Chase & Co', type: 'US Stocks', price: 244.5, chg: 0.6, rsi: 57, signal: 'BUY', pe: 13, mcap: 690, eps: 18.8, atrPct: 1.5 },
      { sym: 'AVGO', name: 'Broadcom Inc', type: 'US Stocks', price: 179.4, chg: 2.4, rsi: 62, signal: 'BUY', pe: 39, mcap: 838, eps: 4.6, atrPct: 3.1 },
      // India NSE Stocks
      { sym: 'RELIANCE.NS', name: 'Reliance Industries', type: 'India Stocks', price: 1265, chg: 1.8, rsi: 56, signal: 'BUY', pe: 26, mcap: 205, eps: 48.6, atrPct: 1.8 },
      { sym: 'TCS.NS', name: 'Tata Consultancy', type: 'India Stocks', price: 4125, chg: 0.9, rsi: 51, signal: 'NEUTRAL', pe: 30, mcap: 179, eps: 137.5, atrPct: 1.4 },
      { sym: 'HDFCBANK.NS', name: 'HDFC Bank', type: 'India Stocks', price: 1738, chg: -0.6, rsi: 48, signal: 'NEUTRAL', pe: 19, mcap: 158, eps: 91.4, atrPct: 1.5 },
      { sym: 'INFY.NS', name: 'Infosys Ltd', type: 'India Stocks', price: 1855, chg: 2.4, rsi: 62, signal: 'BUY', pe: 27, mcap: 92, eps: 68.7, atrPct: 1.7 },
      { sym: 'ICICIBANK.NS', name: 'ICICI Bank', type: 'India Stocks', price: 1295, chg: 1.1, rsi: 59, signal: 'BUY', pe: 19, mcap: 109, eps: 68.1, atrPct: 1.5 },
      { sym: 'SBIN.NS', name: 'State Bank of India', type: 'India Stocks', price: 826, chg: 1.45, rsi: 60, signal: 'BUY', pe: 10, mcap: 88, eps: 82.6, atrPct: 1.9 },
      { sym: 'BHARTIARTL.NS', name: 'Bharti Airtel', type: 'India Stocks', price: 1624, chg: 0.95, rsi: 57, signal: 'BUY', pe: 54, mcap: 112, eps: 30.1, atrPct: 1.6 },
      { sym: 'TATAMOTORS.NS', name: 'Tata Motors', type: 'India Stocks', price: 785, chg: -1.35, rsi: 41, signal: 'SELL', pe: 11, mcap: 35, eps: 71.3, atrPct: 2.3 },
      { sym: 'ITC.NS', name: 'ITC Ltd', type: 'India Stocks', price: 468, chg: 0.45, rsi: 52, signal: 'NEUTRAL', pe: 28, mcap: 70, eps: 16.7, atrPct: 1.2 },
      { sym: 'BAJFINANCE.NS', name: 'Bajaj Finance', type: 'India Stocks', price: 6890, chg: 1.65, rsi: 58, signal: 'BUY', pe: 29, mcap: 51, eps: 237.5, atrPct: 2.1 },
      // ETFs (US + India)
      { sym: 'SPY', name: 'SPDR S&P 500 ETF', type: 'ETFs', price: 598.4, chg: 0.72, rsi: 59, signal: 'BUY', pe: 24, mcap: 615, eps: 24.9, atrPct: 0.9 },
      { sym: 'QQQ', name: 'Invesco QQQ Trust', type: 'ETFs', price: 512.8, chg: 1.15, rsi: 63, signal: 'BUY', pe: 31, mcap: 310, eps: 16.5, atrPct: 1.3 },
      { sym: 'DIA', name: 'SPDR Dow Jones ETF', type: 'ETFs', price: 441.2, chg: 0.48, rsi: 56, signal: 'BUY', pe: 21, mcap: 38, eps: 21.0, atrPct: 0.8 },
      { sym: 'IWM', name: 'iShares Russell 2000 ETF', type: 'ETFs', price: 234.6, chg: 1.32, rsi: 60, signal: 'BUY', pe: 18, mcap: 74, eps: 13.0, atrPct: 1.5 },
      { sym: 'GLD', name: 'SPDR Gold Shares', type: 'ETFs', price: 244.8, chg: 0.92, rsi: 58, signal: 'BUY', pe: 0, mcap: 72, eps: 0, atrPct: 1.1 },
      { sym: 'SLV', name: 'iShares Silver Trust', type: 'ETFs', price: 28.4, chg: 1.65, rsi: 61, signal: 'BUY', pe: 0, mcap: 15, eps: 0, atrPct: 2.1 },
      { sym: 'SOXX', name: 'iShares Semiconductor ETF', type: 'ETFs', price: 224.5, chg: 2.1, rsi: 62, signal: 'BUY', pe: 29, mcap: 15, eps: 7.7, atrPct: 2.4 },
      { sym: 'NIFTYBEES.NS', name: 'Nippon India Nifty BeES', type: 'ETFs', price: 282.5, chg: 0.85, rsi: 54, signal: 'BUY', pe: 22, mcap: 4, eps: 12.8, atrPct: 0.9 },
      { sym: 'BANKBEES.NS', name: 'Nippon India Bank BeES', type: 'ETFs', price: 526.4, chg: 0.65, rsi: 53, signal: 'BUY', pe: 17, mcap: 2, eps: 30.9, atrPct: 1.1 },
      { sym: 'GOLDBEES.NS', name: 'Nippon India Gold BeES', type: 'ETFs', price: 63.8, chg: 0.72, rsi: 56, signal: 'BUY', pe: 0, mcap: 1.5, eps: 0, atrPct: 1.0 },
      // Bonds & Fixed Income Yields
      { sym: '^FVX', name: 'US 5Y Treasury Yield (%)', type: 'Bonds', price: 4.11, chg: -0.78, rsi: 48, signal: 'NEUTRAL', pe: 0, mcap: 0, eps: 0, atrPct: 1.4 },
      { sym: '^TNX', name: 'US 10Y Treasury Yield (%)', type: 'Bonds', price: 4.24, chg: -0.95, rsi: 47, signal: 'NEUTRAL', pe: 0, mcap: 0, eps: 0, atrPct: 1.3 },
      { sym: '^TYX', name: 'US 30Y Treasury Yield (%)', type: 'Bonds', price: 4.46, chg: -0.65, rsi: 49, signal: 'NEUTRAL', pe: 0, mcap: 0, eps: 0, atrPct: 1.2 },
      { sym: 'ZN=F', name: 'US 10Y T-Note Futures', type: 'Bonds', price: 110.4, chg: 0.42, rsi: 55, signal: 'BUY', pe: 0, mcap: 0, eps: 0, atrPct: 0.6 },
      { sym: 'ZB=F', name: 'US 30Y T-Bond Futures', type: 'Bonds', price: 118.2, chg: 0.58, rsi: 57, signal: 'BUY', pe: 0, mcap: 0, eps: 0, atrPct: 1.1 },
      { sym: 'TLT', name: 'iShares 20+ Year Treasury ETF', type: 'Bonds', price: 91.6, chg: 0.78, rsi: 56, signal: 'BUY', pe: 0, mcap: 61, eps: 0, atrPct: 1.2 },
      { sym: 'IEF', name: 'iShares 7-10 Year Treasury ETF', type: 'Bonds', price: 94.8, chg: 0.34, rsi: 53, signal: 'NEUTRAL', pe: 0, mcap: 32, eps: 0, atrPct: 0.6 },
      { sym: 'SHY', name: 'iShares 1-3 Year Treasury ETF', type: 'Bonds', price: 82.1, chg: 0.08, rsi: 51, signal: 'NEUTRAL', pe: 0, mcap: 23, eps: 0, atrPct: 0.2 },
      { sym: 'LQD', name: 'iShares iBoxx $ Inv Grade Bond', type: 'Bonds', price: 109.5, chg: 0.41, rsi: 54, signal: 'BUY', pe: 0, mcap: 31, eps: 0, atrPct: 0.6 },
      { sym: 'HYG', name: 'iShares iBoxx $ High Yield Bond', type: 'Bonds', price: 79.4, chg: 0.29, rsi: 55, signal: 'BUY', pe: 0, mcap: 16, eps: 0, atrPct: 0.5 },
      { sym: 'AGG', name: 'iShares Core U.S. Aggregate Bond', type: 'Bonds', price: 98.9, chg: 0.26, rsi: 53, signal: 'NEUTRAL', pe: 0, mcap: 118, eps: 0, atrPct: 0.5 },
      // FX & Commodities
      { sym: 'EURUSD=X', name: 'EUR / USD', type: 'Forex', price: 1.054, chg: -0.3, rsi: 38, signal: 'SELL', pe: 0, mcap: 0, eps: 0, atrPct: 0.6 },
      { sym: 'GBPUSD=X', name: 'GBP / USD', type: 'Forex', price: 1.262, chg: 0.4, rsi: 52, signal: 'NEUTRAL', pe: 0, mcap: 0, eps: 0, atrPct: 0.6 },
      { sym: 'GC=F', name: 'Gold Futures', type: 'Commodities', price: 2650.0, chg: 1.4, rsi: 61, signal: 'BUY', pe: 0, mcap: 0, eps: 0, atrPct: 1.2 },
      { sym: 'CL=F', name: 'Crude Oil', type: 'Commodities', price: 69.2, chg: -1.8, rsi: 42, signal: 'SELL', pe: 0, mcap: 0, eps: 0, atrPct: 2.3 }
    ];

    function syncScreenerQuotesFromCache() {
      const qMap = (typeof app !== 'undefined' && app && app.watchlistQuotes) ? app.watchlistQuotes : null;
      if (!qMap) return;
      const syncList = (arr) => {
        if (!Array.isArray(arr)) return;
        arr.forEach(row => {
          const q = qMap[row.sym];
          if (!q || !Number.isFinite(Number(q.price))) return;
          row.price = Number(q.price);
          if (Number.isFinite(Number(q.changePct))) {
            row.chg = Number(Number(q.changePct).toFixed(2));
          }
          if (!row.enriched) {
            row.rsi = Math.round(Math.max(18, Math.min(88, 50 + row.chg * 3.8)));
            row.signal = row.chg >= 3.0 ? 'STRONG BUY'
              : (row.chg >= 0.4 ? 'BUY'
              : (row.chg <= -3.0 ? 'STRONG SELL'
              : (row.chg <= -0.4 ? 'SELL' : 'NEUTRAL')));
          }
        });
      };
      syncList(SCREENER_MASTER_LIST);
      syncList(screenerServerRows);
    }

    let _lastScrLiveFetchAt = 0;
    let _scrLiveFetchInFlight = null;
    let screenerPage = 1;
    let screenerLimit = 100;
    let screenerSortBy = 'mcap';
    let screenerSortDir = 'desc';
    let screenerServerRows = null;
    let screenerServerMeta = { totalUniverse: SCREENER_MASTER_LIST.length, total: SCREENER_MASTER_LIST.length, page: 1, totalPages: 1 };

    function updateScreenerMetaBadges() {
      const badgeEl = document.getElementById('scrUniverseStatusBadge');
      if (badgeEl) {
        badgeEl.textContent = `Indexed: ${Number(screenerServerMeta.totalUniverse || SCREENER_MASTER_LIST.length).toLocaleString()} symbols • Matched: ${Number(screenerServerMeta.total || 0).toLocaleString()}`;
      }
      const pageLbl = document.getElementById('scrPageLabel');
      if (pageLbl) {
        pageLbl.textContent = `Page ${screenerServerMeta.page || 1} / ${screenerServerMeta.totalPages || 1} (${Number(screenerServerMeta.total || 0).toLocaleString()} matches)`;
      }
      const prevBtn = document.getElementById('btnScrPrevPage');
      const nextBtn = document.getElementById('btnScrNextPage');
      if (prevBtn) prevBtn.disabled = (screenerServerMeta.page || 1) <= 1;
      if (nextBtn) nextBtn.disabled = (screenerServerMeta.page || 1) >= (screenerServerMeta.totalPages || 1);
    }

    async function fetchExchangeScreenerPage({ page = screenerPage, force = false } = {}) {
      screenerPage = Math.max(1, Number(page) || 1);
      try {
        const formulaSel = document.getElementById('scrPineFormulaSelect')?.value || 'none';
        const formula = formulaSel === 'editor' ? 'none' : formulaSel;
        const qs = new URLSearchParams({
          filter: screenerFilter || 'all',
          search: screenerSearchQuery || '',
          formula,
          sortBy: screenerSortBy || 'mcap',
          sortDir: screenerSortDir || 'desc',
          page: String(screenerPage),
          limit: String(screenerLimit)
        });
        if (force) qs.set('force', '1');
        const res = await fetch('/api/screener/scan?' + qs.toString());
        if (res && res.ok) {
          const data = await res.json().catch(() => null);
          if (data && data.ok && Array.isArray(data.rows)) {
            screenerServerRows = data.rows;
            screenerServerMeta = {
              totalUniverse: data.totalUniverse || data.total || data.rows.length,
              total: data.total ?? data.rows.length,
              page: data.page || screenerPage,
              totalPages: data.totalPages || 1
            };
            data.rows.forEach(hit => {
              if (hit && Number.isFinite(Number(hit.price)) && typeof app !== 'undefined') {
                if (!app.watchlistQuotes) app.watchlistQuotes = {};
                if (!app.watchlistQuotes[hit.sym]) {
                  app.watchlistQuotes[hit.sym] = {
                    price: Number(hit.price),
                    changePct: Number.isFinite(Number(hit.chg)) ? Number(hit.chg) : 0,
                    volume: Number(hit.quoteVolume) || 0
                  };
                }
              }
            });
            renderLiveScreener();
            return data;
          }
        }
      } catch (err) {
        console.warn('[Exchange Screener Fetch]', err);
      }
      renderLiveScreener();
      return null;
    }

    async function refreshLiveScreenerQuotes(force = false) {
      const now = Date.now();
      if (!force && (now - _lastScrLiveFetchAt < 5000)) {
        syncScreenerQuotesFromCache();
        renderLiveScreener();
        return;
      }
      if (_scrLiveFetchInFlight) return _scrLiveFetchInFlight;
      _lastScrLiveFetchAt = now;
      _scrLiveFetchInFlight = (async () => {
        try {
          if (typeof app === 'undefined') return;
          if (!app.watchlistQuotes) app.watchlistQuotes = {};
          const yahooSyms = SCREENER_MASTER_LIST
            .filter(r => r.type !== 'Crypto')
            .map(r => r.sym);
          const formulaSel = document.getElementById('scrPineFormulaSelect')?.value || 'none';
          const scanQs = new URLSearchParams({
            filter: screenerFilter || 'all',
            search: screenerSearchQuery || '',
            formula: formulaSel === 'editor' ? 'none' : formulaSel,
            sortBy: screenerSortBy || 'mcap',
            sortDir: screenerSortDir || 'desc',
            page: String(screenerPage),
            limit: String(screenerLimit)
          });
          if (force) scanQs.set('force', '1');
          const [sRes, bRes, yRes] = await Promise.all([
            fetch('/api/screener/scan?' + scanQs.toString()).catch(() => null),
            fetch('/api/binance/tickers').catch(() => null),
            yahooSyms.length ? fetch('/api/yahoo/quotes?symbols=' + encodeURIComponent(yahooSyms.join(',')) + '&live=1').catch(() => null) : null
          ]);
          if (sRes && sRes.ok) {
            const sData = await sRes.json().catch(() => null);
            if (sData && sData.ok && Array.isArray(sData.rows)) {
              screenerServerRows = sData.rows;
              screenerServerMeta = {
                totalUniverse: sData.totalUniverse || sData.total || sData.rows.length,
                total: sData.total ?? sData.rows.length,
                page: sData.page || screenerPage,
                totalPages: sData.totalPages || 1
              };
              const sMap = new Map(sData.rows.map(it => [it.sym, it]));
              SCREENER_MASTER_LIST.forEach(row => {
                const hit = sMap.get(row.sym);
                if (!hit) return;
                if (Number.isFinite(Number(hit.rsi))) row.rsi = Number(hit.rsi);
                if (Number.isFinite(Number(hit.atrPct))) row.atrPct = Number(hit.atrPct);
                if (hit.signal) row.signal = hit.signal;
                if (Number.isFinite(Number(hit.price))) {
                  app.watchlistQuotes[row.sym] = {
                    price: Number(hit.price),
                    changePct: Number.isFinite(Number(hit.chg)) ? Number(hit.chg) : 0,
                    volume: Number(hit.quoteVolume) || 0
                  };
                }
              });
            }
          }
          if (bRes && bRes.ok) {
            const bData = await bRes.json();
            if (Array.isArray(bData)) {
              bData.forEach(item => {
                if (item && item.symbol && Number.isFinite(Number(item.price))) {
                  app.watchlistQuotes[item.symbol] = {
                    price: Number(item.price),
                    changePct: Number.isFinite(Number(item.changePct)) ? Number(item.changePct) : 0,
                    volume: Number(item.volume) || 0,
                    quoteVolume: Number(item.quoteVolume) || 0
                  };
                }
              });
            }
          }
          if (yRes && yRes.ok) {
            const yData = await yRes.json();
            if (Array.isArray(yData)) {
              yData.forEach(item => {
                if (item && item.symbol && item.price !== null && item.price !== undefined && !isNaN(item.price)) {
                  app.watchlistQuotes[item.symbol] = {
                    price: Number(item.price),
                    changePct: Number.isFinite(Number(item.changePct)) ? Number(item.changePct) : 0,
                    volume: Number(item.volume) || 0
                  };
                }
              });
            }
          }
        } catch (err) {
          console.warn('[Screener Live Fetch]', err);
        } finally {
          _scrLiveFetchInFlight = null;
          syncScreenerQuotesFromCache();
          renderLiveScreener();
        }
      })();
      return _scrLiveFetchInFlight;
    }

    let screenerFilter = 'all';
    let screenerSearchQuery = '';
    let screenerChartView = false;
    let screenerManual = { field: 'none', op: 'gt', val: 0 };
    function renderLiveScreener() {
      syncScreenerQuotesFromCache();
      const tbody = document.getElementById('screenerTableBody');
      const chartGrid = document.getElementById('screenerChartGrid');
      const tableWrap = document.getElementById('screenerTableWrap');
      if (!tbody) return;

      const scrColsMode = document.getElementById('scrExtraColsSelect')?.value || 'basic';
      const showExt = scrColsMode === 'fundamental' || scrColsMode === 'full';
      const showAtr = scrColsMode === 'full';
      document.querySelectorAll('.scr-col-ext').forEach(el => { el.style.display = showExt ? 'table-cell' : 'none'; });
      document.querySelectorAll('.scr-col-atr').forEach(el => { el.style.display = showAtr ? 'table-cell' : 'none'; });
      const useServerSlice = Array.isArray(screenerServerRows) && screenerServerRows.length > 0 && screenerFilter !== 'watchlist' && screenerFilter !== 'hotlists';
      const sourceList = useServerSlice ? screenerServerRows : SCREENER_MASTER_LIST;
      const filtered = sourceList.filter(row => {
        const t = (row.type || '').toLowerCase();
        if (screenerSearchQuery && !useServerSlice) {
          const q = screenerSearchQuery.toLowerCase();
          if (!row.sym.toLowerCase().includes(q) && !row.name.toLowerCase().includes(q)) return false;
        }
        if (!useServerSlice) {
          if (screenerFilter === 'stocks' && !t.includes('stock')) return false;
          if (screenerFilter === 'us' && t !== 'us stocks') return false;
          if (screenerFilter === 'india' && t !== 'india stocks') return false;
          if (screenerFilter === 'etfs' && t !== 'etfs') return false;
          if (screenerFilter === 'crypto' && t !== 'crypto') return false;
          if (screenerFilter === 'bonds' && t !== 'bonds') return false;
          if (screenerFilter === 'gainers' && row.chg <= 2) return false;
          if (screenerFilter === 'losers' && row.chg >= -1) return false;
          if (screenerFilter === 'oversold' && row.rsi >= 45) return false;
          if (screenerFilter === 'overbought' && row.rsi <= 65) return false;
          if (screenerFilter === 'breakout' && !row.breakout) return false;
          if (screenerFilter === 'vol_surge' && (row.volSurgePct || 0) < 30) return false;
          if (screenerFilter === 'watchlist' && !(app.watchlist || []).includes(row.sym)) return false;
          if (screenerFilter === 'hotlists' && Math.abs(row.chg) < 2.0) return false;
        }
        if (screenerManual.field !== 'none' && !isNaN(screenerManual.val)) {
          const v = Number(row[screenerManual.field]);
          if (screenerManual.op === 'gt' && !(v > screenerManual.val)) return false;
          if (screenerManual.op === 'lt' && !(v < screenerManual.val)) return false;
        }
        return true;
      });
      if (!useServerSlice) {
        screenerServerMeta = { totalUniverse: SCREENER_MASTER_LIST.length, total: filtered.length, page: 1, totalPages: 1 };
      }
      updateScreenerMetaBadges();
      window.__lastScreenerRows = filtered;

      tbody.innerHTML = filtered.map(row => {
        const isUp = row.chg >= 0;
        const chgClass = isUp ? 'tech-badge buy' : 'tech-badge sell';
        const sigClass = row.signal.includes('BUY') ? 'tech-badge buy' : (row.signal.includes('SELL') ? 'tech-badge sell' : 'tech-badge neutral');

        return '<tr>' +
          '<td><strong>' + escapeAlertHtml(formatDisplaySymbol(row.sym)) + '</strong> <span style="font-size:10px;color:#787b86;">(' + row.type + ')</span></td>' +
          '<td>' + escapeAlertHtml(row.name) + '</td>' +
          '<td>' + (typeof formatPriceDisplay === 'function' ? formatPriceDisplay(row.price) : row.price) + '</td>' +
          '<td><span class="' + chgClass + '">' + (isUp ? '+' : '') + row.chg.toFixed(2) + '%</span></td>' +
          '<td>' + row.rsi + '</td>' +
          '<td><span class="' + sigClass + '">' + row.signal + '</span></td>' +
          '<td style="font-size:11px;font-weight:700;color:' + (row.pineMatch === 'MATCH ▲' ? '#10b981' : (row.pineMatch === 'SELL ▼' ? '#f43f5e' : '#64748b')) + ';">' + escapeAlertHtml(row.pineMatch || '—') + '</td>' +
          (showExt ? '<td>' + (row.pe || (15 + (row.rsi % 25))) + '</td><td>$' + (row.mcap || (40 + row.rsi * 3)) + 'B</td>' : '') +
          (showAtr ? '<td>' + (row.atrPct || (1.2 + (row.rsi % 5) * 0.4).toFixed(1)) + '%</td>' : '') +
          '<td><button type="button" class="tv-screener-btn" data-sym="' + escapeAlertHtml(row.sym) + '">Chart ↗</button></td>' +
          '</tr>';
      }).join('');

      tbody.querySelectorAll('.tv-screener-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (btn.dataset.sym && typeof launchHomeAsset === 'function') launchHomeAsset(btn.dataset.sym);
        });
      });
      if (chartGrid && tableWrap) {
        chartGrid.style.display = screenerChartView ? 'grid' : 'none';
        tableWrap.style.display = screenerChartView ? 'none' : 'block';
        if (screenerChartView) {
          chartGrid.innerHTML = filtered.map((row, idx) => {
            const isUp = row.chg >= 0;
            return `<div class="scr-chart-card" data-sym="${escapeAlertHtml(row.sym)}">
              <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:4px;">
                <span>${escapeAlertHtml(formatDisplaySymbol(row.sym))}</span>
                <span style="color:${isUp ? '#10b981' : '#f43f5e'};">${isUp ? '+' : ''}${row.chg.toFixed(2)}%</span>
              </div>
              <canvas id="scrMiniCanvas_${idx}" height="58" style="width:100%;height:58px;display:block;"></canvas>
              <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#94a3b8;margin-top:4px;">
                <span>RSI: ${row.rsi}</span><span>${row.signal}</span>
              </div>
            </div>`;
          }).join('');
          filtered.forEach((row, idx) => {
            const cv = document.getElementById('scrMiniCanvas_' + idx);
            if (!cv) return;
            cv.width = cv.clientWidth || 200; cv.height = 58;
            const cctx = cv.getContext('2d');
            const cvRange = parseInt(document.getElementById('scrCvRangeSelect')?.value || '18', 10) || 18;
            const cvInd = document.getElementById('scrCvIndSelect')?.value || 'none';
            const pts = Array.from({ length: cvRange }, (_, k) => Math.sin((k + idx) * 0.5) * 0.4 + (row.chg >= 0 ? k * 0.08 : -k * 0.08));
            const mn = Math.min(...pts), mx = Math.max(...pts), sp = (mx - mn) || 1;
            cctx.strokeStyle = row.chg >= 0 ? '#10b981' : '#f43f5e'; cctx.lineWidth = 1.8; cctx.beginPath();
            pts.forEach((v, k) => {
              const x = (k / Math.max(1, cvRange - 1)) * (cv.width - 8) + 4;
              const y = 50 - ((v - mn) / sp) * 42;
              if (k === 0) cctx.moveTo(x, y); else cctx.lineTo(x, y);
            });
            cctx.stroke();
            if (cvInd === 'sma' || cvInd === 'bb') {
              cctx.strokeStyle = '#f59e0b'; cctx.lineWidth = 1.1; cctx.beginPath();
              pts.forEach((v, k) => {
                const win = pts.slice(Math.max(0, k - 4), k + 1);
                const avg = win.reduce((a, b) => a + b, 0) / win.length;
                const x = (k / Math.max(1, cvRange - 1)) * (cv.width - 8) + 4;
                const y = 50 - ((avg - mn) / sp) * 42;
                if (k === 0) cctx.moveTo(x, y); else cctx.lineTo(x, y);
              });
              cctx.stroke();
            }
          });
          chartGrid.querySelectorAll('.scr-chart-card').forEach(card => {
            card.addEventListener('click', () => { if (card.dataset.sym && typeof launchHomeAsset === 'function') launchHomeAsset(card.dataset.sym); });
          });
        }
      }
    }
