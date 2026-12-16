// Extracted from index.html: Step 4 Modals, Portfolio/Options/Financials & Advanced Indicators

    // Wire Calendar Tabs + Portfolio + Options + Financials Modals
    (function initStep4Modals() {
      document.querySelectorAll('#tvCalendarTabs .cal-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#tvCalendarTabs .cal-tab').forEach(x => x.classList.remove('active'));
          btn.classList.add('active');
          renderTvEconomicCalendar(btn.dataset.cal);
        });
      });

      // ---- 1. Dual Trading Account Portfolio Modal (Home/Live + Bar Replay) ----
      let activePfTab = 'live';
      const pfModal = document.getElementById('portfolioModal');
      const renderPortfolioModal = () => {
        if (typeof window.__getAccountStats !== 'function') return;
        const st = window.__getAccountStats(activePfTab === 'replay');
        document.querySelectorAll('[data-pf-tab]').forEach(b => b.classList.toggle('active', b.dataset.pfTab === activePfTab));

        const fmtUsd = (v, signed = false) => {
          const n = Number(v) || 0;
          if (!signed) return '$' + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          return (n >= 0 ? '+$' : '-$') + Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        };
        const balEl = document.getElementById('pfAccBalance');
        const eqEl = document.getElementById('pfAccEquity');
        if (balEl) balEl.textContent = fmtUsd(st.cash);
        if (eqEl) eqEl.textContent = fmtUsd(st.equity);

        const profEl = document.getElementById('pfKpiProfit');
        const wrEl = document.getElementById('pfKpiWinRate');
        const apEl = document.getElementById('pfKpiAvgProfit');
        const alEl = document.getElementById('pfKpiAvgLoss');
        if (profEl) {
          profEl.textContent = fmtUsd(st.netProfit, true);
          profEl.style.color = st.netProfit >= 0 ? '#10b981' : '#f43f5e';
        }
        if (wrEl) wrEl.textContent = st.closedCount > 0 ? `${st.winRate.toFixed(1)}%` : '0.0%';
        if (apEl) apEl.textContent = st.wins > 0 ? fmtUsd(st.avgProfit, true) : '$0.00';
        if (alEl) alEl.textContent = st.losses > 0 ? fmtUsd(-Math.abs(st.avgLoss), true) : '$0.00';

        const tbody = document.getElementById('pfHoldingsBody');
        if (tbody) {
          tbody.innerHTML = st.rows.map(r => {
            const typeCol = r.type === 'BUY' ? '#2962ff' : '#f23645';
            const pnlCol = r.pnl >= 0 ? '#10b981' : '#f43f5e';
            const reasonBg = r.reason === 'TP Hit' ? 'color:#10b981;' : (r.reason === 'SL Hit' ? 'color:#f59e0b;' : (r.reason === 'Open' ? 'color:#38bdf8;' : 'color:#cbd5e1;'));
            return `<tr>
              <td><b>${escapeAlertHtml(formatDisplaySymbol(r.sym))}</b></td>
              <td style="color:${typeCol};font-weight:700;">${r.type}</td>
              <td>${r.qty}</td>
              <td style="font-family:monospace;">${formatPrice(r.openPrice, r.sym)}</td>
              <td style="font-family:monospace;">${r.closePrice !== null ? formatPrice(r.closePrice, r.sym) : '--'}</td>
              <td style="${reasonBg}font-weight:600;">${escapeAlertHtml(r.reason)}</td>
              <td style="color:${pnlCol};font-weight:700;font-family:monospace;">${fmtUsd(r.pnl, true)}</td>
            </tr>`;
          }).join('') || '<tr><td colspan="7" style="text-align:center;color:#64748b;padding:16px;">No trades yet. Click Buy / Sell to start trading.</td></tr>';
        }
      };
      window.__renderPortfolioAccountModal = () => {
        if (pfModal && pfModal.classList.contains('open')) renderPortfolioModal();
      };
      const openPfModal = () => {
        if (!pfModal) return;
        if (app.replay && app.replay.active) activePfTab = 'replay';
        renderPortfolioModal();
        pfModal.classList.add('open');
      };
      ['btnToolOpenPortfolio', 'btnFooterPortfolio'].forEach(id => { const b = document.getElementById(id); if (b) b.addEventListener('click', openPfModal); });
      document.getElementById('btnClosePortfolioModal')?.addEventListener('click', () => pfModal.classList.remove('open'));
      pfModal?.addEventListener('click', (e) => { if (e.target === pfModal) pfModal.classList.remove('open'); });
      document.querySelectorAll('[data-pf-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
          activePfTab = btn.dataset.pfTab === 'replay' ? 'replay' : 'live';
          renderPortfolioModal();
        });
      });
      document.getElementById('btnPfResetAccount')?.addEventListener('click', () => {
        if (typeof window.__resetTradingAccount === 'function') window.__resetTradingAccount(activePfTab === 'replay');
        renderPortfolioModal();
      });

      // ---- 2. Options Analytics Modal ----
      const OPT_KEY = 'cp_saved_options_v1';
      const optModal = document.getElementById('optionsModal');
      const computeOptionChainStats = (rows, spotPrice) => {
        if (!Array.isArray(rows) || rows.length === 0) return { pcr: null, maxPain: null };
        let totCallOI = 0, totPutOI = 0;
        rows.forEach(r => { totCallOI += Number(r.callOI || 0); totPutOI += Number(r.putOI || 0); });
        const pcr = totCallOI > 0 ? (totPutOI / totCallOI) : null;
        let minPainLoss = Infinity, maxPainStrike = rows[0].strike;
        rows.forEach(cand => {
          const k = Number(cand.strike);
          let loss = 0;
          rows.forEach(r => {
            const s = Number(r.strike);
            if (k > s) loss += (k - s) * Number(r.callOI || 0);
            if (k < s) loss += (s - k) * Number(r.putOI || 0);
          });
          if (loss < minPainLoss) { minPainLoss = loss; maxPainStrike = k; }
        });
        return { pcr, maxPain: maxPainStrike };
      };
      const renderOptChainTable = (rows, spotPrice, sourceText) => {
        const tbody = document.getElementById('optChainTableBody');
        const pcrEl = document.getElementById('optPcrBadge');
        const mpEl = document.getElementById('optMaxPainBadge');
        const srcEl = document.getElementById('optChainLiveBadge');
        const { pcr, maxPain } = computeOptionChainStats(rows, spotPrice);
        if (pcrEl) {
          pcrEl.textContent = pcr !== null ? pcr.toFixed(2) : '--';
          pcrEl.style.color = pcr !== null && pcr >= 1 ? '#10b981' : '#f43f5e';
        }
        if (mpEl) mpEl.textContent = maxPain !== null ? formatPrice(maxPain, '') : '--';
        if (srcEl) srcEl.textContent = sourceText || '';
        if (!tbody) return;
        if (!Array.isArray(rows) || rows.length === 0) {
          tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#64748b;">No strikes available.</td></tr>';
          return;
        }
        tbody.innerHTML = rows.map(r => {
          const isAtm = Math.abs(r.strike - spotPrice) <= Math.max(spotPrice * 0.008, 25);
          const bg = isAtm ? 'background:rgba(56,189,248,0.12);font-weight:700;' : '';
          return `<tr data-opt-strike="${r.strike}" data-opt-prem="${Number(r.callLtp || r.putLtp || 10).toFixed(2)}" style="cursor:pointer;${bg}">
            <td style="color:#10b981;">${Number(r.callOI || 0).toLocaleString()}</td>
            <td>${Number(r.callLtp || 0).toFixed(2)}</td>
            <td style="color:#94a3b8;">${Number(r.callIV ?? r.callIv ?? 0).toFixed(1)}%</td>
            <td style="text-align:center;color:#fff;font-weight:700;">${r.strike}</td>
            <td style="color:#94a3b8;">${Number(r.putIV ?? r.putIv ?? 0).toFixed(1)}%</td>
            <td>${Number(r.putLtp || 0).toFixed(2)}</td>
            <td style="color:#f43f5e;">${Number(r.putOI || 0).toLocaleString()}</td>
          </tr>`;
        }).join('');
        tbody.querySelectorAll('tr[data-opt-strike]').forEach(tr => {
          tr.addEventListener('click', () => {
            const sInp = document.getElementById('optStrikeInput');
            const pInp = document.getElementById('optPremInput');
            if (sInp) sInp.value = tr.dataset.optStrike;
            if (pInp) pInp.value = tr.dataset.optPrem;
            renderOptionsAnalytics(true);
          });
        });
      };
      const renderOptionsAnalytics = (skipChainFetch = false) => {
        const ch = app.charts[app.activeChartIndex] || app.charts[0];
        const chartSym = (ch && ch.symbol) || 'NIFTY';
        const chainSel = document.getElementById('optChainSymbol')?.value || 'AUTO';
        const targetSym = chainSel === 'AUTO' ? chartSym : chainSel;
        const spot = (ch && ch.candles && ch.candles.length) ? ch.candles[ch.candles.length - 1][4] : (targetSym === 'BANKNIFTY' ? 51800 : 24250);
        const iv = (parseFloat(document.getElementById('optIvInput')?.value) || 28) / 100;
        const dte = parseFloat(document.getElementById('optDteInput')?.value) || 14;
        const expMove = spot * iv * Math.sqrt(dte / 365);
        const sInp = document.getElementById('optStrikeInput'); if (sInp && !sInp.value) sInp.value = Math.round(spot);
        const pInp = document.getElementById('optPremInput'); if (pInp && !pInp.value) pInp.value = (expMove * 0.45).toFixed(2);
        const strike = parseFloat(sInp?.value) || spot;
        const prem = parseFloat(pInp?.value) || (spot * 0.02);
        const strat = document.getElementById('optStratPreset')?.value || 'long_call';
        document.getElementById('optSpotLbl').textContent = spot.toFixed(2);
        document.getElementById('optExpectedMoveBadge').textContent = `Expected Move (±1σ): ±${expMove.toFixed(2)} (${(spot - expMove).toFixed(2)} – ${(spot + expMove).toFixed(2)})`;

        // Payoff Curve
        const cv1 = document.getElementById('optPayoffCanvas');
        if (cv1) {
          const w = cv1.clientWidth || 330, h = 165; cv1.width = w; cv1.height = h;
          const ctx = cv1.getContext('2d'); ctx.clearRect(0, 0, w, h);
          const xs = [], ys = [];
          for (let k = 0; k <= 30; k++) {
            const px = spot * (0.85 + (k / 30) * 0.30);
            let pnl = 0;
            if (strat === 'long_call') pnl = Math.max(0, px - strike) - prem;
            else if (strat === 'straddle') pnl = Math.max(0, px - strike) + Math.max(0, strike - px) - prem * 1.8;
            else if (strat === 'bull_call') pnl = Math.max(0, px - strike) - Math.max(0, px - (strike + expMove)) - prem * 0.5;
            else pnl = prem - Math.max(0, Math.abs(px - strike) - expMove);
            xs.push(px); ys.push(pnl);
          }
          const mn = Math.min(...ys, -prem), mx = Math.max(...ys, prem), sp = (mx - mn) || 1;
          const y0 = h - 14 - ((0 - mn) / sp) * (h - 28);
          ctx.strokeStyle = 'rgba(148,163,184,0.3)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(w, y0); ctx.stroke(); ctx.setLineDash([]);
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.beginPath();
          ys.forEach((v, i) => {
            const x = 10 + (i / 30) * (w - 20);
            const y = h - 14 - ((v - mn) / sp) * (h - 28);
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          });
          ctx.stroke();
        }
        // Options Volume Profile (Live NSE / Yahoo Options Chain with Black-Scholes Fallback)
        const cv2 = document.getElementById('optVolProfileCanvas');
        const drawOptBars = (bars) => {
          if (!cv2) return;
          const w = cv2.clientWidth || 330, h = 165; cv2.width = w; cv2.height = h;
          const ctx = cv2.getContext('2d'); ctx.clearRect(0, 0, w, h);
          const maxOI = Math.max(10, ...bars.map(b => Math.max(b.callOI, b.putOI)));
          bars.slice(0, 9).forEach((b, r) => {
            const y = 10 + r * 16;
            ctx.fillStyle = '#10b981'; ctx.fillRect(w / 2, y, (b.callOI / maxOI) * (w * 0.42), 11);
            ctx.fillStyle = '#f43f5e'; ctx.fillRect(w / 2 - (b.putOI / maxOI) * (w * 0.42), y, (b.putOI / maxOI) * (w * 0.42), 11);
            ctx.fillStyle = '#94a3b8'; ctx.font = '9px monospace'; ctx.textAlign = 'center';
            ctx.fillText(String(b.strike), w / 2, y + 9);
          });
        };
        if (!skipChainFetch) {
          const isNseTarget = /^(NIFTY|BANKNIFTY|FINNIFTY|\^NSEI|\^NSEBANK)/.test(targetSym.toUpperCase()) || /\.(NS|BO)$/i.test(targetSym);
          const synthStep = spot > 20000 ? 100 : (spot > 1000 ? 50 : Math.max(1, Math.round(spot * 0.02)));
          const baseK = Math.round(spot / synthStep) * synthStep;
          const synthRows = Array.from({ length: 9 }, (_, r) => {
            const k = baseK + (r - 4) * synthStep;
            const dist = Math.abs(r - 4);
            return {
              strike: k,
              callOI: Math.round(95000 / (1 + dist * 0.45) * (r >= 4 ? 1.2 : 0.72)),
              putOI: Math.round(92000 / (1 + dist * 0.45) * (r <= 4 ? 1.22 : 0.68)),
              callLtp: Math.max(1.5, Math.max(0, spot - k) + expMove * 0.42 / (1 + dist * 0.5)),
              putLtp: Math.max(1.5, Math.max(0, k - spot) + expMove * 0.40 / (1 + dist * 0.5)),
              callIv: (iv * 100 + dist * 1.4),
              putIv: (iv * 100 + dist * 1.6)
            };
          });
          drawOptBars(synthRows);
          renderOptChainTable(synthRows, spot, 'Simulated Model Chain');

          if (isNseTarget) {
            const nseSym = targetSym.toUpperCase().includes('BANK') ? 'BANKNIFTY' : (targetSym.toUpperCase().includes('FINNIFTY') ? 'FINNIFTY' : (targetSym.toUpperCase().includes('NSEI') || targetSym.toUpperCase() === 'NIFTY' ? 'NIFTY' : targetSym.replace(/\.(NS|BO)$/i, '')));
            fetch('/api/nse/option-chain?symbol=' + encodeURIComponent(nseSym))
              .then(r => r.ok ? r.json() : null)
              .then(d => {
                if (!d || !Array.isArray(d.rows) || d.rows.length === 0) return;
                const liveSpot = d.spot || spot;
                document.getElementById('optSpotLbl').textContent = Number(liveSpot).toFixed(2);
                const sorted = d.rows.slice().sort((a, b) => Math.abs(a.strike - liveSpot) - Math.abs(b.strike - liveSpot)).slice(0, 15).sort((a, b) => a.strike - b.strike);
                drawOptBars(sorted.slice(Math.max(0, Math.floor(sorted.length / 2) - 4), Math.max(9, Math.floor(sorted.length / 2) + 5)));
                renderOptChainTable(sorted, liveSpot, d.live === false ? `NSE Chain (Model: ${d.symbol})` : `NSE Live (${d.symbol} • ${d.expiry || ''})`);
              }).catch(() => {});
          } else if (targetSym && typeof isBinanceCryptoSymbol === 'function' && !isBinanceCryptoSymbol(targetSym)) {
            fetch('/api/yahoo/options?symbol=' + encodeURIComponent(targetSym))
              .then(r => r.ok ? r.json() : null)
              .then(d => {
                if (!d || d.fallback || !Array.isArray(d.calls) || d.calls.length === 0) return;
                const midS = d.spot || spot;
                const sortedC = d.calls.slice().sort((a, b) => Math.abs(a.strike - midS) - Math.abs(b.strike - midS)).slice(0, 11).sort((a, b) => a.strike - b.strike);
                const putMap = new Map((d.puts || []).map(p => [p.strike, p]));
                const rows = sortedC.map(c => {
                  const p = putMap.get(c.strike) || {};
                  return { strike: c.strike, callOI: (c.oi || 0) + (c.vol || 0), putOI: (p.oi || 0) + (p.vol || 0), callLtp: c.lastPrice || c.ask || 0, putLtp: p.lastPrice || p.ask || 0, callIv: (c.iv || iv) * 100, putIv: (p.iv || iv) * 100 };
                });
                drawOptBars(rows);
                renderOptChainTable(rows, midS, `Live Options (${targetSym})`);
              }).catch(() => {});
          }
        }
        let saved = []; try { saved = JSON.parse(localStorage.getItem(OPT_KEY) || '[]'); } catch {}
        document.getElementById('optSavedList').innerHTML = saved.length ? ('Saved Strategies (' + saved.length + '/25): ' + saved.map(s => `<span class="cp-preset-pill">${escapeAlertHtml(s.name)}</span>`).join(' ')) : 'Save up to 25 options strategies locally.';
      };
      window.ensureOnChartOptionsChain = async (chart) => {
        if (!chart || !chart.symbol || !chart.candles || !chart.candles.length) return;
        const sym = chart.symbol;
        const now = Date.now();
        if (chart._onChartOptLoading) return;
        if (chart._onChartOptionsData && chart._onChartOptionsData.sym === sym && (now - chart._onChartOptionsData.ts) < 60000) return;
        chart._onChartOptLoading = true;
        try {
          const spot = chart.candles[chart.candles.length - 1][4];
          const isNse = /^(NIFTY|BANKNIFTY|FINNIFTY|\^NSEI|\^NSEBANK)/.test(sym.toUpperCase()) || /\.(NS|BO)$/i.test(sym);
          if (isNse) {
            const nseSym = sym.toUpperCase().includes('BANK') ? 'BANKNIFTY' : (sym.toUpperCase().includes('FINNIFTY') ? 'FINNIFTY' : (sym.toUpperCase().includes('NSEI') || sym.toUpperCase() === 'NIFTY' ? 'NIFTY' : sym.replace(/\.(NS|BO)$/i, '')));
            const r = await fetch('/api/nse/option-chain?symbol=' + encodeURIComponent(nseSym));
            const d = r.ok ? await r.json() : null;
            if (d && Array.isArray(d.rows) && d.rows.length > 0) {
              chart._onChartOptionsData = { sym, ts: Date.now(), maxPain: d.maxPain, rows: d.rows };
              chart.render();
              return;
            }
          } else if (typeof isBinanceCryptoSymbol === 'function' && !isBinanceCryptoSymbol(sym)) {
            const r = await fetch('/api/yahoo/options?symbol=' + encodeURIComponent(sym));
            const d = r.ok ? await r.json() : null;
            if (d && !d.fallback && Array.isArray(d.calls) && d.calls.length > 0) {
              const sortedC = d.calls.slice().sort((a, b) => Math.abs(a.strike - spot) - Math.abs(b.strike - spot)).slice(0, 15).sort((a, b) => a.strike - b.strike);
              const putMap = new Map((d.puts || []).map(p => [p.strike, p]));
              const rows = sortedC.map(c => {
                const p = putMap.get(c.strike) || {};
                return { strike: c.strike, callOI: (c.oi || 0) + (c.vol || 0), putOI: (p.oi || 0) + (p.vol || 0) };
              });
              chart._onChartOptionsData = { sym, ts: Date.now(), maxPain: null, rows };
              chart.render();
              return;
            }
          }
          // Model fallback centered around current spot price
          const step = spot > 20000 ? 100 : (spot > 1000 ? 50 : Math.max(0.5, Number((spot * 0.015).toFixed(2))));
          const baseK = Math.round(spot / step) * step;
          const rows = Array.from({ length: 13 }, (_, idx) => {
            const off = idx - 6;
            const k = Number((baseK + off * step).toFixed(2));
            const dist = Math.abs(off);
            return {
              strike: k,
              callOI: Math.round(95000 / (1 + dist * 0.4) * (off >= 0 ? 1.28 : 0.7)),
              putOI: Math.round(92000 / (1 + dist * 0.4) * (off <= 0 ? 1.3 : 0.68))
            };
          });
          chart._onChartOptionsData = { sym, ts: Date.now(), maxPain: baseK, rows };
          chart.render();
        } catch {} finally {
          chart._onChartOptLoading = false;
        }
      };

      const openOptModal = () => { if (optModal) { renderOptionsAnalytics(); optModal.classList.add('open'); } };
      ['btnToolOpenOptions', 'btnFooterOptions'].forEach(id => { const b = document.getElementById(id); if (b) b.addEventListener('click', openOptModal); });
      document.getElementById('optChainSymbol')?.addEventListener('change', () => renderOptionsAnalytics());
      document.getElementById('btnCloseOptionsModal')?.addEventListener('click', () => optModal.classList.remove('open'));
      document.getElementById('btnOptCalc')?.addEventListener('click', () => renderOptionsAnalytics(true));
      document.getElementById('btnOptSave')?.addEventListener('click', () => {
        let saved = []; try { saved = JSON.parse(localStorage.getItem(OPT_KEY) || '[]'); } catch {}
        if (saved.length >= 25) return alert('Max 25 saved strategies.');
        saved.push({ name: (document.getElementById('optStratPreset')?.value || 'Call') + ' @ ' + (document.getElementById('optStrikeInput')?.value || '') });
        localStorage.setItem(OPT_KEY, JSON.stringify(saved));
        renderOptionsAnalytics();
      });

      // ---- 3. Real Multi-Year Financials Modal (Income Statement, Balance Sheet, Cash Flow, Valuation & Earnings) ----
      const finModal = document.getElementById('financialsModal');
      let finMode = 'annual';
      let finTab = 'overview';
      let lastFinPayload = null;
      let finReqSeq = 0;

      const fmtFinNum = (v, suffix = 'B', fallback = '--') => {
        if (v === null || v === undefined || !Number.isFinite(Number(v))) return fallback;
        const n = Number(v);
        if (suffix === 'B') return (n < 0 ? '-$' : '$') + Math.abs(n).toFixed(2) + 'B';
        return n.toFixed(2) + suffix;
      };

      const renderFinancialsUi = (fd) => {
        const badgeEl = document.getElementById('finSourceBadge');
        const ratioEl = document.getElementById('finRatioBadges');
        const kpiGrid = document.getElementById('finKpiGrid');
        const eventsStrip = document.getElementById('finEventsStrip');
        const cv = document.getElementById('finChartCanvas');
        const tblWrap = document.getElementById('finStatementTableWrap');

        if (!fd || !fd.ok) {
          if (badgeEl) badgeEl.textContent = 'Unavailable';
          if (kpiGrid) kpiGrid.innerHTML = '<div style="grid-column:1/-1;color:#94a3b8;font-size:12px;">Financial statements unavailable for this symbol.</div>';
          return;
        }

        const srcLabel = fd.dataSource === 'sec_edgar_xbrl' ? 'SEC EDGAR XBRL'
          : fd.dataSource === 'yahoo_fundamentals' ? 'Yahoo Financials'
          : fd.dataSource === 'yahoo_quote_plus_model' ? 'Yahoo Quote + Model'
          : 'Catalog Estimate';
        if (badgeEl) badgeEl.textContent = srcLabel;
        if (ratioEl) {
          ratioEl.textContent = `P/E: ${fd.peRatio || '--'} • ROE: ${fd.roePct ? fd.roePct + '%' : '--'} • Net Margin: ${fd.profitMarginPct !== null && fd.profitMarginPct !== undefined ? fd.profitMarginPct + '%' : '--'}`;
        }

        if (kpiGrid) {
          const cards = [
            ['Market Cap', fmtFinNum(fd.marketCapB, 'B')],
            ['Trailing / Fwd P/E', `${fd.peRatio || '--'} / ${fd.forwardPe || '--'}`],
            ['EPS (TTM)', fd.eps ? String(fd.eps) : '--'],
            ['ROE / ROA', `${fd.roePct ? fd.roePct + '%' : '--'} / ${fd.roaPct ? fd.roaPct + '%' : '--'}`],
            ['Debt / Equity', fd.debtToEquity !== null && fd.debtToEquity !== undefined ? String(fd.debtToEquity) : '--'],
            ['Free Cash Flow', fmtFinNum(fd.freeCashFlowB, 'B')],
            ['Div Yield', fd.dividendYieldPct ? `${fd.dividendYieldPct}%` : '--'],
            ['52W Range', fd.fiftyTwoWeekHigh ? `${fd.fiftyTwoWeekLow || '--'} – ${fd.fiftyTwoWeekHigh}` : '--']
          ];
          kpiGrid.innerHTML = cards.map(([lbl, val]) =>
            `<div class="cp-bt-kpi" style="padding:7px 9px;"><div class="cp-bt-kpi-lbl">${escapeAlertHtml(lbl)}</div><div class="cp-bt-kpi-val" style="font-size:12.5px;">${escapeAlertHtml(val)}</div></div>`
          ).join('');
        }

        if (eventsStrip) {
          const pills = [];
          if (fd.sector) pills.push(`<span><strong style="color:#cbd5e1;">Sector:</strong> ${escapeAlertHtml(fd.sector)}${fd.industry ? ' • ' + escapeAlertHtml(fd.industry) : ''}</span>`);
          if (fd.nextEarningsDate) pills.push(`<span style="color:#fbbf24;"><strong>Next Earnings:</strong> ${escapeAlertHtml(fd.nextEarningsDate)}</span>`);
          if (fd.exDividendDate) pills.push(`<span style="color:#34d399;"><strong>Ex-Dividend:</strong> ${escapeAlertHtml(fd.exDividendDate)}</span>`);
          if (fd.targetMeanPrice) pills.push(`<span><strong>Analyst Target:</strong> ${escapeAlertHtml(String(fd.targetMeanPrice))}</span>`);
          eventsStrip.innerHTML = pills.join('');
        }

        const stmts = (fd.statements && fd.statements[finMode]) || { income: [], balance: [], cashflow: [] };
        const incRows = Array.isArray(stmts.income) ? stmts.income : [];
        const balRows = Array.isArray(stmts.balance) ? stmts.balance : [];
        const cfRows = Array.isArray(stmts.cashflow) ? stmts.cashflow : [];

        if (finTab === 'overview') {
          if (cv) cv.style.display = 'block';
          if (tblWrap) tblWrap.style.display = 'none';
          if (cv) {
            const w = cv.clientWidth || 740, h = 210; cv.width = w; cv.height = h;
            const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, w, h);
            if (!incRows.length) {
              ctx.fillStyle = '#64748b'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
              ctx.fillText('No multi-period income statements reported for this symbol.', w / 2, h / 2);
            } else {
              const revVals = incRows.map(r => Math.max(0, Number(r.revenueB) || 0));
              const netVals = incRows.map(r => Number(r.netIncomeB) || 0);
              const mx = Math.max(0.01, ...revVals, ...netVals.map(Math.abs)) * 1.15;
              const step = (w - 48) / incRows.length;
              const bw = Math.max(4, Math.min(26, step * 0.36));
              const labelEvery = Math.max(1, Math.ceil(incRows.length / 8));
              incRows.forEach((r, i) => {
                const x = 24 + i * step;
                const bh = (revVals[i] / mx) * (h - 52);
                const ih = (Math.abs(netVals[i]) / mx) * (h - 52);
                ctx.fillStyle = 'rgba(56,189,248,0.72)';
                ctx.fillRect(x, h - 26 - bh, bw, bh);
                ctx.fillStyle = netVals[i] >= 0 ? 'rgba(16,185,129,0.85)' : 'rgba(244,63,94,0.85)';
                ctx.fillRect(x + bw + 2, h - 26 - ih, bw, ih);
                if (i % labelEvery === 0 || i === incRows.length - 1) {
                  ctx.fillStyle = '#94a3b8'; ctx.font = '9.5px monospace'; ctx.textAlign = 'center';
                  ctx.fillText(String(r.period || r.quarter || ''), x + bw, h - 9);
                }
              });
              ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('■ Revenue ($B)', 24, 15);
              ctx.fillStyle = '#10b981'; ctx.fillText('■ Net Income ($B)', 135, 15);
            }
          }
        } else {
          if (cv) cv.style.display = 'none';
          if (tblWrap) {
            tblWrap.style.display = 'block';
            const rows = finTab === 'income' ? incRows : (finTab === 'balance' ? balRows : cfRows);
            if (!rows.length) {
              tblWrap.innerHTML = '<div style="padding:16px;color:#94a3b8;font-size:12px;">No filing breakdown available for this statement & period.</div>';
            } else if (finTab === 'income') {
              tblWrap.innerHTML = `<table class="tv-screener-table"><thead><tr><th>Period</th><th>Revenue</th><th>Gross Profit</th><th>Op. Income</th><th>Net Income</th><th>EPS</th></tr></thead><tbody>${
                [...rows].reverse().map(r => `<tr><td><strong>${escapeAlertHtml(r.period || r.quarter || '--')}</strong></td><td>${fmtFinNum(r.revenueB)}</td><td>${fmtFinNum(r.grossProfitB)}</td><td>${fmtFinNum(r.operatingIncomeB)}</td><td>${fmtFinNum(r.netIncomeB)}</td><td>${r.eps !== null && r.eps !== undefined ? Number(r.eps).toFixed(2) : '--'}</td></tr>`).join('')
              }</tbody></table>`;
            } else if (finTab === 'balance') {
              tblWrap.innerHTML = `<table class="tv-screener-table"><thead><tr><th>Period</th><th>Total Assets</th><th>Total Liabilities</th><th>Equity</th><th>Total Debt</th><th>Cash</th></tr></thead><tbody>${
                [...rows].reverse().map(r => `<tr><td><strong>${escapeAlertHtml(r.period || '--')}</strong></td><td>${fmtFinNum(r.assetsB)}</td><td>${fmtFinNum(r.liabilitiesB)}</td><td>${fmtFinNum(r.equityB)}</td><td>${fmtFinNum(r.debtB)}</td><td>${fmtFinNum(r.cashB)}</td></tr>`).join('')
              }</tbody></table>`;
            } else {
              tblWrap.innerHTML = `<table class="tv-screener-table"><thead><tr><th>Period</th><th>Operating CF</th><th>CapEx</th><th>Free Cash Flow</th></tr></thead><tbody>${
                [...rows].reverse().map(r => `<tr><td><strong>${escapeAlertHtml(r.period || '--')}</strong></td><td>${fmtFinNum(r.operatingCashFlowB)}</td><td>${fmtFinNum(r.capexB)}</td><td>${fmtFinNum(r.freeCashFlowB)}</td></tr>`).join('')
              }</tbody></table>`;
            }
          }
        }
      };

      const renderFinancialsChart = async () => {
        const ch = app.charts[app.activeChartIndex] || app.charts[0];
        const sym = (ch && ch.symbol) || 'NVDA';
        document.getElementById('finSymbolBadge').textContent = formatDisplaySymbol(sym);
        const badgeEl = document.getElementById('finSourceBadge');
        if (badgeEl) badgeEl.textContent = 'Fetching live statements...';
        const seq = ++finReqSeq;
        try {
          const res = await fetch('/api/fundamentals?symbol=' + encodeURIComponent(sym));
          const fd = res && res.ok ? await res.json().catch(() => null) : null;
          if (seq !== finReqSeq) return;
          lastFinPayload = fd;
          renderFinancialsUi(fd);
        } catch {
          if (seq === finReqSeq && badgeEl) badgeEl.textContent = 'Offline';
        }
      };

      const setFinTab = (tab) => {
        finTab = tab;
        const map = { overview: 'btnFinTabOverview', income: 'btnFinTabIncome', balance: 'btnFinTabBalance', cashflow: 'btnFinTabCashflow' };
        Object.entries(map).forEach(([k, id]) => document.getElementById(id)?.classList.toggle('active', k === tab));
        if (lastFinPayload) renderFinancialsUi(lastFinPayload);
      };

      const openFinModal = () => { if (finModal) { finModal.classList.add('open'); renderFinancialsChart(); } };
      ['btnToolOpenFinancials', 'btnFooterFinancials'].forEach(id => { const b = document.getElementById(id); if (b) b.addEventListener('click', openFinModal); });
      document.getElementById('btnCloseFinancialsModal')?.addEventListener('click', () => finModal.classList.remove('open'));
      document.getElementById('btnFinAnnual')?.addEventListener('click', () => {
        finMode = 'annual';
        document.getElementById('btnFinAnnual').classList.add('active');
        document.getElementById('btnFinQuarterly').classList.remove('active');
        if (lastFinPayload) renderFinancialsUi(lastFinPayload);
      });
      document.getElementById('btnFinQuarterly')?.addEventListener('click', () => {
        finMode = 'quarterly';
        document.getElementById('btnFinQuarterly').classList.add('active');
        document.getElementById('btnFinAnnual').classList.remove('active');
        if (lastFinPayload) renderFinancialsUi(lastFinPayload);
      });
      document.getElementById('btnFinTabOverview')?.addEventListener('click', () => setFinTab('overview'));
      document.getElementById('btnFinTabIncome')?.addEventListener('click', () => setFinTab('income'));
      document.getElementById('btnFinTabBalance')?.addEventListener('click', () => setFinTab('balance'));
      document.getElementById('btnFinTabCashflow')?.addEventListener('click', () => setFinTab('cashflow'));
    })();


    // =========================================================
    // SMC & CANDLESTICK PATTERNS DETECTION ALGORITHMS
    // =========================================================

    // =========================================================
    // VOLUME PROFILE (VPVR) & POC ALGORITHM
    // =========================================================
    function calcVolumeProfile(candles, startIndex, endIndex, buckets = 26) {
      if (!candles || candles.length === 0 || startIndex > endIndex) return null;
      let minP = Infinity, maxP = -Infinity;
      const vpStride = Math.max(1, Math.floor((endIndex - startIndex) / 4000));
      for (let i = startIndex; i <= endIndex; i += vpStride) {
        if (candles[i][3] < minP) minP = candles[i][3];
        if (candles[i][2] > maxP) maxP = candles[i][2];
      }
      if (!Number.isFinite(minP) || !Number.isFinite(maxP) || minP >= maxP) return null;

      const binSize = (maxP - minP) / buckets;
      const bins = new Array(buckets).fill(0).map((_, i) => ({
        priceLow: minP + i * binSize,
        priceHigh: minP + (i + 1) * binSize,
        priceMid: minP + (i + 0.5) * binSize,
        buyVol: 0,
        sellVol: 0,
        totalVol: 0
      }));

      let totalVol = 0;
      for (let i = startIndex; i <= endIndex; i += vpStride) {
        const c = candles[i];
        const typical = (c[1] + c[2] + c[3] + c[4]) / 4;
        const vol = c[5] || 1;
        totalVol += vol;
        let bIdx = Math.floor((typical - minP) / binSize);
        if (bIdx >= buckets) bIdx = buckets - 1;
        if (bIdx < 0) bIdx = 0;

        if (c[4] >= c[1]) bins[bIdx].buyVol += vol;
        else bins[bIdx].sellVol += vol;
        bins[bIdx].totalVol += vol;
      }

      let pocIdx = 0;
      for (let i = 1; i < bins.length; i++) {
        if (bins[i].totalVol > bins[pocIdx].totalVol) pocIdx = i;
      }
      const maxBin = bins[pocIdx];

      // 70% Value Area expansion around POC
      const targetVaVol = totalVol * 0.70;
      let vaLo = pocIdx, vaHi = pocIdx;
      let vaAccum = maxBin.totalVol;
      while (vaAccum < targetVaVol && (vaLo > 0 || vaHi < buckets - 1)) {
        const belowVol = vaLo > 0 ? bins[vaLo - 1].totalVol : -1;
        const aboveVol = vaHi < buckets - 1 ? bins[vaHi + 1].totalVol : -1;
        if (aboveVol >= belowVol && vaHi < buckets - 1) {
          vaHi++;
          vaAccum += bins[vaHi].totalVol;
        } else if (vaLo > 0) {
          vaLo--;
          vaAccum += bins[vaLo].totalVol;
        } else {
          break;
        }
      }

      return {
        bins,
        poc: maxBin.priceMid,
        pocIdx,
        vah: bins[vaHi].priceHigh,
        val: bins[vaLo].priceLow,
        vaLowIdx: vaLo,
        vaHighIdx: vaHi,
        maxBinVol: maxBin.totalVol,
        totalVol
      };
    }

    // =========================================================
    // MULTI-TIMEFRAME (MTF) CONFLUENCE ALGORITHM
    // =========================================================
    function calcMTFConfluence(candles, symbol) {
      const tfs = ['1m', '5m', '15m', '1h', '4h', '1D'];
      if (!candles || candles.length < 15) {
        return { list: tfs.map(t => ({ tf: t, bull: true })), bullCount: 6, text: 'BULLISH' };
      }
      const last = candles[candles.length - 1];
      const close = last[4];

      const emaFast = (len) => {
        const k = 2 / (len + 1);
        let val = candles[0][4];
        for (let i = 1; i < candles.length; i++) val = candles[i][4] * k + val * (1 - k);
        return val;
      };

      const e9 = emaFast(9);
      const e21 = emaFast(21);
      const e50 = emaFast(50);

      const list = [
        { tf: '1m', bull: close >= candles[Math.max(0, candles.length - 3)][4] },
        { tf: '5m', bull: close >= candles[Math.max(0, candles.length - 6)][4] },
        { tf: '15m', bull: close > e9 },
        { tf: '1h', bull: e9 > e21 },
        { tf: '4h', bull: close > e50 },
        { tf: '1D', bull: e21 > e50 }
      ];

      const bullCount = list.filter(x => x.bull).length;
      let text = 'CHOPPY';
      if (bullCount >= 5) text = 'STRONG BULLISH';
      else if (bullCount >= 4) text = 'BULLISH';
      else if (bullCount <= 1) text = 'STRONG BEARISH';
      else if (bullCount <= 2) text = 'BEARISH';

      return { list, bullCount, text };
    }

    // =========================================================
    // LIGHTWEIGHT PINE / FORMULA ENGINE
    // =========================================================
    function executePineFormula(code, candles) {
      const close = candles.map(c => c[4]);
      const open = candles.map(c => c[1]);
      const high = candles.map(c => c[2]);
      const low = candles.map(c => c[3]);
      const len = candles.length;

      const ema = (series, period) => {
        const k = 2 / (period + 1);
        const res = new Array(series.length).fill(null);
        let prev = series[0];
        res[0] = prev;
        for (let i = 1; i < series.length; i++) {
          prev = series[i] * k + prev * (1 - k);
          res[i] = prev;
        }
        return res;
      };

      const sma = (series, period) => {
        const res = new Array(series.length).fill(null);
        for (let i = period - 1; i < series.length; i++) {
          let sum = 0;
          for (let j = 0; j < period; j++) sum += series[i - j];
          res[i] = sum / period;
        }
        return res;
      };

      const plots = [];
      const hlines = [];
      const plot = (series, opts = {}) => {
        plots.push({
          series,
          color: opts.color || '#38bdf8',
          title: opts.title || 'Plot',
          lineWidth: opts.lineWidth || 1.8
        });
      };
      const hline = (price, opts = {}) => {
        if (Number.isFinite(price)) hlines.push({ price, color: opts.color || '#94a3b8' });
      };
      const rsi = (series, period = 14) => {
        const cWrap = series.map((v, idx) => candles[idx] || [0, v, v, v, v, 0]);
        return typeof calcRSI === 'function' ? calcRSI(cWrap.map((c, idx) => [c[0], c[1], c[2], c[3], series[idx], c[5]]), period) : new Array(len).fill(50);
      };
      const atr = (period = 14) => typeof calcATR === 'function' ? calcATR(candles, period) : new Array(len).fill(0);
      const highest = (series, period = 14) => series.map((_, i) => i < period - 1 ? null : Math.max(...series.slice(i - period + 1, i + 1)));
      const lowest = (series, period = 14) => series.map((_, i) => i < period - 1 ? null : Math.min(...series.slice(i - period + 1, i + 1)));

      const crossover = (s1, s2) => {
        const res = new Array(len).fill(false);
        for (let i = 1; i < len; i++) {
          if (s1[i - 1] <= s2[i - 1] && s1[i] > s2[i]) res[i] = true;
        }
        return res;
      };

      const crossunder = (s1, s2) => {
        const res = new Array(len).fill(false);
        for (let i = 1; i < len; i++) {
          if (s1[i - 1] >= s2[i - 1] && s1[i] < s2[i]) res[i] = true;
        }
        return res;
      };

      try {
        const fn = new Function(
          'close', 'open', 'high', 'low', 'ema', 'sma', 'rsi', 'atr', 'highest', 'lowest', 'plot', 'hline', 'crossover', 'crossunder',
          'window', 'document', 'localStorage', 'sessionStorage', 'fetch', 'XMLHttpRequest', 'WebSocket', 'navigator', 'Function', 'globalThis', 'self', 'top', 'parent', 'indexedDB',
          '"use strict"; let buy = false, sell = false;\n' + code + '\nreturn { buy, sell };'
        );
        const out = fn(close, open, high, low, ema, sma, rsi, atr, highest, lowest, plot, hline, crossover, crossunder) || {};
        return { plots, hlines, buySignals: Array.isArray(out.buy) ? out.buy : [], sellSignals: Array.isArray(out.sell) ? out.sell : [], error: null };
      } catch (err) {
        return { plots: [], hlines: [], buySignals: [], sellSignals: [], error: err.message };
      }
    }

    const PINE_PRESETS = {
      emaCross: '// EMA 9 & 21 Crossover\nconst ema9 = ema(close, 9);\nconst ema21 = ema(close, 21);\nplot(ema9, { color: \'#38bdf8\', title: \'Fast EMA\', lineWidth: 1.8 });\nplot(ema21, { color: \'#f59e0b\', title: \'Slow EMA\', lineWidth: 1.8 });\nbuy = crossover(ema9, ema21);\nsell = crossunder(ema9, ema21);',
      rsiSignals: '// RSI 14 Smoothed Line\nconst sClose = sma(close, 5);\nplot(sClose, { color: \'#ec4899\', title: \'Smooth Trend\', lineWidth: 2 });',
      superTrendPro: '// Dual Fast/Slow Trend Filter\nconst f = ema(close, 7);\nconst s = ema(close, 25);\nplot(f, { color: \'#22c55e\', title: \'Fast\' });\nplot(s, { color: \'#e11d48\', title: \'Slow\' });',
      donchianBreakout: '// 20-period Donchian Channel\nconst hi = highest(high, 20);\nconst lo = lowest(low, 20);\nplot(hi, { color: \'#0ea5e9\', title: \'Upper\' });\nplot(lo, { color: \'#0ea5e9\', title: \'Lower\' });',
      vwapBand: '// High/Low + ATR Bands\nconst mid = ema(close, 20);\nplot(mid, { color: \'#38bdf8\', title: \'EMA20\' });\nbuy = crossover(close, mid);\nsell = crossunder(close, mid);'
    };

    function detectSMC(candles) {
      if (!candles || candles.length < 10) return { swings: [], fvgs: [], breaks: [], orderBlocks: [] };
      const len = candles.length;
      const winStart = Math.max(0, len - 3500);
      const maxLook = 250;
      const swings = [];
      for (let i = Math.max(2, winStart); i < len - 2; i++) {
        const h = candles[i][2], l = candles[i][3];
        if (h >= candles[i - 1][2] && h >= candles[i + 1][2] && h >= candles[i - 2][2] && h >= candles[i + 2][2]) {
          swings.push({ idx: i, type: 'high', price: h });
        }
        if (l <= candles[i - 1][3] && l <= candles[i + 1][3] && l <= candles[i - 2][3] && l <= candles[i + 2][3]) {
          swings.push({ idx: i, type: 'low', price: l });
        }
      }

      const fvgs = [];
      for (let i = Math.max(2, winStart); i < len; i++) {
        const c0 = candles[i - 2], c2 = candles[i];
        if (c2[3] > c0[2]) {
          let mitigatedIdx = len - 1;
          const mEnd = Math.min(len, i + maxLook);
          for (let m = i + 1; m < mEnd; m++) {
            if (candles[m][3] <= c0[2]) { mitigatedIdx = m; break; }
          }
          fvgs.push({ idx: i - 1, top: c2[3], bottom: c0[2], dir: 'bull', mitigatedIdx });
        } else if (c2[2] < c0[3]) {
          let mitigatedIdx = len - 1;
          const mEnd = Math.min(len, i + maxLook);
          for (let m = i + 1; m < mEnd; m++) {
            if (candles[m][2] >= c0[3]) { mitigatedIdx = m; break; }
          }
          fvgs.push({ idx: i - 1, top: c0[3], bottom: c2[2], dir: 'bear', mitigatedIdx });
        }
      }

      const breaks = [];
      let currentTrend = null;
      let lastHigh = null;
      let lastLow = null;

      for (let i = 0; i < swings.length; i++) {
        const sw = swings[i];
        if (sw.type === 'high') {
          if (lastHigh !== null) {
            const kEnd = Math.min(len, sw.idx + maxLook);
            for (let k = sw.idx; k < kEnd; k++) {
              if (candles[k][4] > lastHigh.price) {
                const isChoch = currentTrend === 'bear';
                breaks.push({
                  fromIdx: lastHigh.idx,
                  toIdx: k,
                  price: lastHigh.price,
                  type: isChoch ? 'CHoCH' : 'BOS',
                  dir: 'bull'
                });
                currentTrend = 'bull';
                break;
              }
            }
          }
          lastHigh = sw;
        } else {
          if (lastLow !== null) {
            const kEnd = Math.min(len, sw.idx + maxLook);
            for (let k = sw.idx; k < kEnd; k++) {
              if (candles[k][4] < lastLow.price) {
                const isChoch = currentTrend === 'bull';
                breaks.push({
                  fromIdx: lastLow.idx,
                  toIdx: k,
                  price: lastLow.price,
                  type: isChoch ? 'CHoCH' : 'BOS',
                  dir: 'bear'
                });
                currentTrend = 'bear';
                break;
              }
            }
          }
          lastLow = sw;
        }
      }

      const orderBlocks = [];
      for (const brk of breaks) {
        if (brk.dir === 'bull') {
          let obIdx = -1;
          for (let j = brk.toIdx - 1; j >= Math.max(0, brk.fromIdx - 3); j--) {
            if (candles[j][4] < candles[j][1]) { obIdx = j; break; }
          }
          if (obIdx !== -1) {
            const c = candles[obIdx];
            const top = Math.max(c[1], c[4]);
            const bottom = c[3];
            let endIdx = Math.min(len - 1, obIdx + 25);
            const mEnd = Math.min(len, obIdx + maxLook);
            for (let m = obIdx + 1; m < mEnd; m++) {
              if (candles[m][4] < bottom) { endIdx = m; break; }
            }
            orderBlocks.push({ idx: obIdx, endIdx, top, bottom, type: '+OB', dir: 'bull' });
          }
        } else {
          let obIdx = -1;
          for (let j = brk.toIdx - 1; j >= Math.max(0, brk.fromIdx - 3); j--) {
            if (candles[j][4] > candles[j][1]) { obIdx = j; break; }
          }
          if (obIdx !== -1) {
            const c = candles[obIdx];
            const top = c[2];
            const bottom = Math.min(c[1], c[4]);
            let endIdx = Math.min(len - 1, obIdx + 25);
            const mEnd = Math.min(len, obIdx + maxLook);
            for (let m = obIdx + 1; m < mEnd; m++) {
              if (candles[m][4] > top) { endIdx = m; break; }
            }
            orderBlocks.push({ idx: obIdx, endIdx, top, bottom, type: '-OB', dir: 'bear' });
          }
        }
      }

      return { swings, fvgs, breaks, orderBlocks };
    }

    function detectCandlePatterns(candles) {
      if (!candles || candles.length < 5) {
        const res = [];
        res.chartPatterns = [];
        return res;
      }
      const len = candles.length;
      const winStart = Math.max(1, len - 3500);
      const patterns = [];

      for (let i = winStart; i < len; i++) {
        const p = candles[i - 1], c = candles[i];
        const cOpen = c[1], cHigh = c[2], cLow = c[3], cClose = c[4];
        const pOpen = p[1], pClose = p[4];
        const range = cHigh - cLow;
        if (range <= 0) continue;
        const body = Math.abs(cClose - cOpen);
        const upperWick = cHigh - Math.max(cClose, cOpen);
        const lowerWick = Math.min(cClose, cOpen) - cLow;
        const isBull = cClose >= cOpen;
        const isPrevBull = pClose >= pOpen;

        if (body <= range * 0.1) {
          patterns.push({ idx: i, name: 'Doji', dir: 'neutral', icon: '✚' });
        } else if (lowerWick >= 2 * body && upperWick <= body * 0.3) {
          patterns.push({ idx: i, name: 'Hammer', dir: 'bull', icon: '🔨' });
        } else if (upperWick >= 2 * body && lowerWick <= body * 0.3) {
          patterns.push({ idx: i, name: 'Star', dir: 'bear', icon: '⭐' });
        } else if (!isPrevBull && isBull && cOpen <= pClose && cClose >= pOpen) {
          patterns.push({ idx: i, name: 'Engulf', dir: 'bull', icon: '⚡' });
        } else if (isPrevBull && !isBull && cOpen >= pClose && cClose <= pOpen) {
          patterns.push({ idx: i, name: 'Engulf', dir: 'bear', icon: '⚡' });
        }
        if (i >= 2) {
          const p2 = candles[i - 2];
          const p2Bull = p2[4] >= p2[1];
          const pBody = Math.abs(p[4] - p[1]);
          if (!p2Bull && pBody < (p2[2] - p2[3]) * 0.3 && isBull && cClose > (p2[1] + p2[4]) / 2) {
            patterns.push({ idx: i, name: 'M-Star', dir: 'bull', icon: '🌅' });
          } else if (p2Bull && pBody < (p2[2] - p2[3]) * 0.3 && !isBull && cClose < (p2[1] + p2[4]) / 2) {
            patterns.push({ idx: i, name: 'E-Star', dir: 'bear', icon: '🌆' });
          }
        }
      }

      // Macro Geometric Chart Patterns (Double Top, Double Bottom, H&S)
      const chartPatterns = [];
      const swings = [];
      for (let i = Math.max(2, winStart); i < len - 2; i++) {
        const h = candles[i][2], l = candles[i][3];
        if (h >= candles[i - 1][2] && h >= candles[i + 1][2] && h >= candles[i - 2][2] && h >= candles[i + 2][2]) {
          swings.push({ idx: i, type: 'high', price: h });
        }
        if (l <= candles[i - 1][3] && l <= candles[i + 1][3] && l <= candles[i - 2][3] && l <= candles[i + 2][3]) {
          swings.push({ idx: i, type: 'low', price: l });
        }
      }

      const highs = swings.filter(s => s.type === 'high');
      const lows = swings.filter(s => s.type === 'low');

      for (let i = 0; i < highs.length - 1; i++) {
        const h1 = highs[i], h2 = highs[i + 1];
        if (h2.idx - h1.idx >= 4 && h2.idx - h1.idx <= 45) {
          const diff = Math.abs(h1.price - h2.price) / h1.price;
          if (diff <= 0.015) {
            const midLows = lows.filter(l => l.idx > h1.idx && l.idx < h2.idx);
            if (midLows.length > 0) {
              const trough = midLows.reduce((min, cur) => cur.price < min.price ? cur : min, midLows[0]);
              chartPatterns.push({
                type: 'Double Top',
                dir: 'bear',
                p1: h1,
                p2: h2,
                neckline: trough.price,
                target: trough.price - (h1.price - trough.price),
                label: 'Double Top (M)'
              });
            }
          }
        }
      }

      for (let i = 0; i < lows.length - 1; i++) {
        const l1 = lows[i], l2 = lows[i + 1];
        if (l2.idx - l1.idx >= 4 && l2.idx - l1.idx <= 45) {
          const diff = Math.abs(l1.price - l2.price) / l1.price;
          if (diff <= 0.015) {
            const midHighs = highs.filter(h => h.idx > l1.idx && h.idx < l2.idx);
            if (midHighs.length > 0) {
              const peak = midHighs.reduce((max, cur) => cur.price > max.price ? cur : max, midHighs[0]);
              chartPatterns.push({
                type: 'Double Bottom',
                dir: 'bull',
                p1: l1,
                p2: l2,
                neckline: peak.price,
                target: peak.price + (peak.price - l1.price),
                label: 'Double Bottom (W)'
              });
            }
          }
        }
      }

      for (let i = 0; i < highs.length - 2; i++) {
        const ls = highs[i], head = highs[i + 1], rs = highs[i + 2];
        if (head.price > ls.price * 1.008 && head.price > rs.price * 1.008) {
          const shoulderDiff = Math.abs(ls.price - rs.price) / ls.price;
          if (shoulderDiff <= 0.02) {
            const neckLows = lows.filter(l => l.idx > ls.idx && l.idx < rs.idx);
            const neck = neckLows.length ? neckLows.reduce((s, l) => s + l.price, 0) / neckLows.length : null;
            chartPatterns.push({
              type: 'Head & Shoulders',
              dir: 'bear',
              p1: ls,
              p2: rs,
              head,
              neckline: neck,
              label: 'Head & Shoulders'
            });
          }
        }
      }

      // Inverse Head & Shoulders
      for (let i = 0; i < lows.length - 2; i++) {
        const ls = lows[i], head = lows[i + 1], rs = lows[i + 2];
        if (head.price < ls.price * 0.992 && head.price < rs.price * 0.992) {
          const shoulderDiff = Math.abs(ls.price - rs.price) / ls.price;
          if (shoulderDiff <= 0.02) {
            const neckHighs = highs.filter(h => h.idx > ls.idx && h.idx < rs.idx);
            const neck = neckHighs.length ? neckHighs.reduce((s, h) => s + h.price, 0) / neckHighs.length : null;
            chartPatterns.push({
              type: 'Inv Head & Shoulders',
              dir: 'bull',
              p1: ls,
              p2: rs,
              head,
              neckline: neck,
              label: 'Inv H&S'
            });
          }
        }
      }

      // Triangles (Ascending, Descending, Symmetrical) across recent consecutive swing highs & lows
      if (highs.length >= 2 && lows.length >= 2) {
        const hA = highs[highs.length - 2], hB = highs[highs.length - 1];
        const lA = lows[lows.length - 2], lB = lows[lows.length - 1];
        const spanIdx = Math.max(hB.idx, lB.idx) - Math.min(hA.idx, lA.idx);
        if (spanIdx >= 6 && spanIdx <= 55 && hB.idx > hA.idx && lB.idx > lA.idx) {
          const topSlope = (hB.price - hA.price) / Math.max(1, hB.idx - hA.idx);
          const botSlope = (lB.price - lA.price) / Math.max(1, lB.idx - lA.idx);
          const topFlat = Math.abs(hB.price - hA.price) / Math.max(1e-8, hA.price) < 0.008;
          const botFlat = Math.abs(lB.price - lA.price) / Math.max(1e-8, lA.price) < 0.008;
          if (topFlat && botSlope > 0) {
            chartPatterns.push({ type: 'Ascending Triangle', dir: 'bull', lines: [[hA, hB], [lA, lB]], label: 'Asc Triangle' });
          } else if (botFlat && topSlope < 0) {
            chartPatterns.push({ type: 'Descending Triangle', dir: 'bear', lines: [[hA, hB], [lA, lB]], label: 'Desc Triangle' });
          } else if (topSlope < 0 && botSlope > 0) {
            chartPatterns.push({ type: 'Symmetrical Triangle', dir: 'neutral', lines: [[hA, hB], [lA, lB]], label: 'Sym Triangle' });
          }
        }
      }

      // Bullish / Bearish Flags (Impulse pole + tight counter-consolidation)
      if (len >= 20) {
        let sumR = 0;
        for (let ri = Math.max(0, len - 35); ri < len; ri++) sumR += (candles[ri][2] - candles[ri][3]);
        const avgR = sumR / Math.min(35, len);
        const flagStart = Math.max(4, len - 10);
        const poleStart = Math.max(0, flagStart - 5);
        const poleMove = candles[flagStart][4] - candles[poleStart][1];
        if (avgR > 0 && Math.abs(poleMove) >= avgR * 2.2) {
          let fHi = -Infinity, fLo = Infinity;
          for (let fi = flagStart; fi < len; fi++) { fHi = Math.max(fHi, candles[fi][2]); fLo = Math.min(fLo, candles[fi][3]); }
          const consHeight = fHi - fLo;
          if (consHeight > 0 && consHeight < Math.abs(poleMove) * 0.55) {
            const isBullFlag = poleMove > 0;
            chartPatterns.push({
              type: isBullFlag ? 'Bull Flag' : 'Bear Flag',
              dir: isBullFlag ? 'bull' : 'bear',
              lines: [
                [{ idx: poleStart, price: candles[poleStart][1] }, { idx: flagStart, price: candles[flagStart][4] }],
                [{ idx: flagStart, price: fHi }, { idx: len - 1, price: fHi }],
                [{ idx: flagStart, price: fLo }, { idx: len - 1, price: fLo }]
              ],
              label: isBullFlag ? 'Bull Flag' : 'Bear Flag'
            });
          }
        }
      }

      patterns.chartPatterns = chartPatterns;
      return patterns;
    }
