// Extracted from index.html: Technicals/News, Pine Modal, Drawing Groups & App Boot

    // =========================================================
    // CONTROLLER INITIALIZATION
    // =========================================================
    function initTechnicalsAndNewsController() {
      // Technicals Speedometer Trigger & Modal
      const btnTechnicalsGauge = document.getElementById('btnTechnicalsGauge');
      const technicalsModal = document.getElementById('technicalsModal');
      const btnCloseTechnicals = document.getElementById('btnCloseTechnicals');

      if (btnTechnicalsGauge && technicalsModal) {
        btnTechnicalsGauge.addEventListener('click', () => {
          updateTechnicalsModalUI();
          technicalsModal.classList.add('open');
        });
      }
      if (btnCloseTechnicals && technicalsModal) {
        btnCloseTechnicals.addEventListener('click', () => {
          technicalsModal.classList.remove('open');
        });
      }
      if (technicalsModal) {
        technicalsModal.addEventListener('click', (e) => {
          if (e.target === technicalsModal) technicalsModal.classList.remove('open');
        });
      }

      // Timeframe buttons in technicals modal
      document.querySelectorAll('#techTfPills .tech-tf-btn').forEach(b => {
        b.addEventListener('click', () => {
          document.querySelectorAll('#techTfPills .tech-tf-btn').forEach(x => x.classList.remove('active'));
          b.classList.add('active');
          const tf = b.dataset.ttf;
          const chart = app.charts[app.activeChartIndex];
          if (chart && typeof chart.setTimeframe === 'function') {
            chart.setTimeframe(tf === 'D' ? 1440 : parseInt(tf));
            setTimeout(() => updateTechnicalsModalUI(), 100);
          }
        });
      });

      // Topbar News Button
      const btnMarketNews = document.getElementById('btnMarketNews');
      if (btnMarketNews) {
        btnMarketNews.addEventListener('click', () => {
          setMode('home');
          selectHomeCategory('overview');
          const newsSec = document.getElementById('tvMarketNewsSection');
          if (newsSec) {
            setTimeout(() => newsSec.scrollIntoView({ behavior: 'smooth' }), 100);
          }
        });
      }

      // Heatmap Tabs
      document.querySelectorAll('#tvHeatmapTabs .tv-heatmap-tab').forEach(t => {
        t.addEventListener('click', () => {
          document.querySelectorAll('#tvHeatmapTabs .tv-heatmap-tab').forEach(x => x.classList.remove('active'));
          t.classList.add('active');
          renderMarketHeatmap(t.dataset.hmGroup);
        });
      });

      // Screener Filter Pills, Sort, Search & Pagination
      document.querySelectorAll('#screenerPills .tv-screener-pill').forEach(p => {
        p.addEventListener('click', () => {
          document.querySelectorAll('#screenerPills .tv-screener-pill').forEach(x => x.classList.remove('active'));
          p.classList.add('active');
          screenerFilter = p.dataset.sfilter;
          screenerPage = 1;
          if (typeof fetchExchangeScreenerPage === 'function') fetchExchangeScreenerPage({ page: 1 });
          else renderLiveScreener();
        });
      });
      const screenerSearchInput = document.getElementById('screenerSearchInput');
      let _scrSearchDebounce = null;
      if (screenerSearchInput) {
        screenerSearchInput.addEventListener('input', (e) => {
          screenerSearchQuery = e.target.value.trim();
          screenerPage = 1;
          renderLiveScreener();
          if (_scrSearchDebounce) clearTimeout(_scrSearchDebounce);
          _scrSearchDebounce = setTimeout(() => {
            if (typeof fetchExchangeScreenerPage === 'function') fetchExchangeScreenerPage({ page: 1 });
          }, 220);
        });
      }
      document.getElementById('scrSortSelect')?.addEventListener('change', (e) => {
        const [sb, sd] = String(e.target.value || 'mcap:desc').split(':');
        screenerSortBy = sb || 'mcap';
        screenerSortDir = sd || 'desc';
        screenerPage = 1;
        if (typeof fetchExchangeScreenerPage === 'function') fetchExchangeScreenerPage({ page: 1 });
      });
      document.getElementById('btnScrPrevPage')?.addEventListener('click', () => {
        if (screenerPage > 1 && typeof fetchExchangeScreenerPage === 'function') fetchExchangeScreenerPage({ page: screenerPage - 1 });
      });
      document.getElementById('btnScrNextPage')?.addEventListener('click', () => {
        if (screenerPage < (screenerServerMeta?.totalPages || 1) && typeof fetchExchangeScreenerPage === 'function') fetchExchangeScreenerPage({ page: screenerPage + 1 });
      });
      const btnApplyManual = document.getElementById('btnScrApplyManual');
      if (btnApplyManual) btnApplyManual.addEventListener('click', () => {
        screenerManual = {
          field: document.getElementById('scrManualField')?.value || 'none',
          op: document.getElementById('scrManualOp')?.value || 'gt',
          val: parseFloat(document.getElementById('scrManualVal')?.value)
        };
        renderLiveScreener();
      });
      const btnScrToggleView = document.getElementById('btnScrToggleView');
      if (btnScrToggleView) btnScrToggleView.addEventListener('click', () => {
        screenerChartView = !screenerChartView;
        btnScrToggleView.textContent = screenerChartView ? '📋 Table View' : '📊 Chart View';
        ['scrCvGridSelect', 'scrCvRangeSelect', 'scrCvIndSelect'].forEach(id => {
          const el = document.getElementById(id); if (el) el.style.display = screenerChartView ? 'inline-block' : 'none';
        });
        renderLiveScreener();
      });
      document.getElementById('scrExtraColsSelect')?.addEventListener('change', () => renderLiveScreener());
      document.getElementById('scrCvRangeSelect')?.addEventListener('change', () => renderLiveScreener());
      document.getElementById('scrCvIndSelect')?.addEventListener('change', () => renderLiveScreener());
      document.getElementById('scrCvGridSelect')?.addEventListener('change', (e) => {
        const g = document.getElementById('screenerChartGrid');
        if (g) g.style.gridTemplateColumns = `repeat(${e.target.value || 3}, minmax(0, 1fr))`;
      });
      const btnScrExportCsv = document.getElementById('btnScrExportCsv');
      if (btnScrExportCsv) btnScrExportCsv.addEventListener('click', () => {
        const rows = window.__lastScreenerRows || [];
        const csvCell = (val) => {
          const s = String(val ?? '').replace(/"/g, '""');
          return /^[=+\-@\t\r]/.test(s) ? `"'${s}"` : `"${s}"`;
        };
        const csv = 'Symbol,Name,Type,Price,Change%,RSI,Signal\n' + rows.map(r => [r.sym, r.name, r.type, r.price, r.chg, r.rsi, r.signal].map(csvCell).join(',')).join('\n');
        const blobUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
        const a = document.createElement('a'); a.href = blobUrl; a.download = 'screener_export.csv'; a.click();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      });
      const SCR_SAVED_KEY = 'cp_saved_screens_v1';
      const scrSavedSel = document.getElementById('scrSavedSelect');
      const syncSavedScreens = () => {
        if (!scrSavedSel) return;
        let list = []; try { list = JSON.parse(localStorage.getItem(SCR_SAVED_KEY) || '[]'); } catch {}
        scrSavedSel.innerHTML = `<option value="">Saved Screens (${list.length})</option>` + list.map((s, i) => `<option value="${i}">${escapeAlertHtml(s.name)}</option>`).join('');
      };
      syncSavedScreens();
      const btnScrSave = document.getElementById('btnScrSaveScreen');
      if (btnScrSave) btnScrSave.addEventListener('click', () => {
        const name = prompt('Save Screener Preset Name:', 'My Pro Screen');
        if (!name) return;
        let list = []; try { list = JSON.parse(localStorage.getItem(SCR_SAVED_KEY) || '[]'); } catch {}
        list.push({ name: name.trim(), filter: screenerFilter, manual: screenerManual });
        localStorage.setItem(SCR_SAVED_KEY, JSON.stringify(list));
        syncSavedScreens();
      });
      if (scrSavedSel) scrSavedSel.addEventListener('change', () => {
        let list = []; try { list = JSON.parse(localStorage.getItem(SCR_SAVED_KEY) || '[]'); } catch {}
        const item = list[parseInt(scrSavedSel.value, 10)];
        if (item) { screenerFilter = item.filter || 'all'; screenerManual = item.manual || { field: 'none', op: 'gt', val: 0 }; renderLiveScreener(); }
      });
      let scrAutoTimer = null;
      const scrAutoSel = document.getElementById('scrAutoRefreshSelect');
      if (scrAutoSel) scrAutoSel.addEventListener('change', () => {
        if (scrAutoTimer) { clearInterval(scrAutoTimer); scrAutoTimer = null; }
        const ms = parseInt(scrAutoSel.value, 10);
        if (ms > 0) scrAutoTimer = setInterval(() => { refreshLiveScreenerQuotes(true); }, ms);
      });

      // News Filter Tabs
      document.querySelectorAll('#tvNewsFilterTabs .tv-heatmap-tab').forEach(t => {
        t.addEventListener('click', () => {
          document.querySelectorAll('#tvNewsFilterTabs .tv-heatmap-tab').forEach(x => x.classList.remove('active'));
          t.classList.add('active');
          loadLiveFinancialNews(t.dataset.ncat);
        });
      });

      // Quick Toggle VPVR Button in Topbar
      const btnToggleVPVR = document.getElementById('btnToggleVPVR');
      if (btnToggleVPVR) {
        btnToggleVPVR.addEventListener('click', () => {
          const chart = app.charts[app.activeChartIndex];
          if (chart) {
            chart.indicators.vpvr = !chart.indicators.vpvr;
            const chk = document.getElementById('chkVPVR');
            if (chk) chk.checked = chart.indicators.vpvr;
            btnToggleVPVR.classList.toggle('active', chart.indicators.vpvr);
            chart.render();
          }
        });
      }

      // Quick Toggle MTF Ribbon Button in Topbar
      const btnToggleMTF = document.getElementById('btnToggleMTF');
      if (btnToggleMTF) {
        btnToggleMTF.addEventListener('click', () => {
          const chart = app.charts[app.activeChartIndex];
          if (chart) {
            chart.indicators.mtf = !chart.indicators.mtf;
            const chk = document.getElementById('chkMTF');
            if (chk) chk.checked = chart.indicators.mtf;
            btnToggleMTF.classList.toggle('active', chart.indicators.mtf);
            chart.render();
          }
        });
      }

      // Quick Toggle Smart Money Concepts (SMC) in Topbar
      const btnToggleSMC = document.getElementById('btnToggleSMC');
      if (btnToggleSMC) {
        btnToggleSMC.addEventListener('click', () => {
          const chart = app.charts[app.activeChartIndex];
          if (chart) {
            chart.indicators.smc = !chart.indicators.smc;
            const chk = document.getElementById('chkSMC');
            if (chk) chk.checked = chart.indicators.smc;
            btnToggleSMC.classList.toggle('active', chart.indicators.smc);
            chart.render();
          }
        });
      }

      // Quick Toggle Auto Chart & Candlestick Patterns in Topbar
      const btnTogglePatterns = document.getElementById('btnTogglePatterns');
      if (btnTogglePatterns) {
        btnTogglePatterns.addEventListener('click', () => {
          const chart = app.charts[app.activeChartIndex];
          if (chart) {
            chart.indicators.candlePatterns = !chart.indicators.candlePatterns;
            const chk = document.getElementById('chkCandlePatterns');
            if (chk) chk.checked = chart.indicators.candlePatterns;
            btnTogglePatterns.classList.toggle('active', chart.indicators.candlePatterns);
            chart.render();
          }
        });
      }

      // Pine Script Console Wire
      const btnOpenPine = document.getElementById('btnOpenPine');
      const pineConsolePanel = document.getElementById('pineConsolePanel');
      const btnClosePinePanel = document.getElementById('btnClosePinePanel');
      const btnRunPineScript = document.getElementById('btnRunPineScript');
      const btnClearPineScript = document.getElementById('btnClearPineScript');
      const pinePresetSelect = document.getElementById('pinePresetSelect');
      const pineScriptInput = document.getElementById('pineScriptInput');

      if (btnOpenPine && pineConsolePanel) {
        btnOpenPine.addEventListener('click', () => {
          pineConsolePanel.classList.toggle('open');
        });
      }
      if (btnClosePinePanel && pineConsolePanel) {
        btnClosePinePanel.addEventListener('click', () => {
          pineConsolePanel.classList.remove('open');
        });
      }
      window._cpProtectedPineCode = null;
      window._cpProtectedPineServerKey = null;
      window.getActivePineExecCode = () => {
        if (pineScriptInput && pineScriptInput.dataset.sourceHidden === '1' && window._cpProtectedPineCode) {
          return window._cpProtectedPineCode;
        }
        return pineScriptInput ? pineScriptInput.value : '';
      };
      window.clearProtectedPineLock = () => {
        window._cpProtectedPineCode = null;
        window._cpProtectedPineServerKey = null;
        if (pineScriptInput) {
          pineScriptInput.readOnly = false;
          delete pineScriptInput.dataset.sourceHidden;
        }
      };

      if (pinePresetSelect && pineScriptInput) {
        pinePresetSelect.addEventListener('change', (e) => {
          const val = e.target.value;
          if (PINE_PRESETS[val]) {
            window.clearProtectedPineLock();
            pineScriptInput.value = PINE_PRESETS[val];
          }
        });
      }
      if (btnRunPineScript) {
        btnRunPineScript.addEventListener('click', async () => {
          const chart = app.charts[app.activeChartIndex];
          if (!chart || !chart.candles || chart.candles.length === 0) return;
          let res = null;
          if (pineScriptInput && pineScriptInput.dataset.sourceHidden === '1' && window._cpProtectedPineServerKey) {
            try {
              const tok = localStorage.getItem('cp_auth_token') || '';
              const r = await fetch('/api/pine/execute', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...(tok ? { 'x-auth-token': tok } : {})
                },
                body: JSON.stringify({
                  key: window._cpProtectedPineServerKey,
                  candles: chart.candles.slice(-1500),
                  symbolInfo: { ticker: chart.symbol, exchange: chart.exchange }
                })
              });
              const d = await r.json().catch(() => null);
              if (!r.ok || !d || !d.ok || !d.result) {
                alert('Protected Formula Error: ' + ((d && d.error) || 'Execution failed'));
                return;
              }
              res = d.result;
            } catch (err) {
              alert('Protected Formula Error: ' + err.message);
              return;
            }
          } else {
            const code = window.getActivePineExecCode();
            const externalSymbols = {};
            (app.charts || []).forEach(c => {
              if (c && c.symbol && Array.isArray(c.candles) && c.candles.length > 0) {
                externalSymbols[c.symbol] = c.candles;
              }
            });
            res = (window.computeWorkerClient && typeof window.computeWorkerClient.runFormulaAsync === 'function' && Object.keys(externalSymbols).length === 0)
              ? await window.computeWorkerClient.runFormulaAsync(code, chart.candles, externalSymbols)
              : (window.executePineV2 || executePineFormula)(code, chart.candles, {
                symbolInfo: { ticker: chart.symbol, exchange: chart.exchange },
                externalSymbols
              });
          }
          if (res.error) {
            alert('Formula Script Error: ' + res.error);
            return;
          }
          chart.customPlot = res;
          if (typeof window.renderPineStrategySummary === 'function') {
            window.renderPineStrategySummary(res.strategySummary || null, res.title, res.warnings || []);
          }
          chart.render();
        });
      }
      if (btnClearPineScript) {
        btnClearPineScript.addEventListener('click', () => {
          window.clearProtectedPineLock();
          const chart = app.charts[app.activeChartIndex];
          if (chart) {
            chart.customPlot = null;
            chart.render();
          }
        });
      }

      // Pine Saved & Invite-Only Scripts Store + Object Tree Controller
      const PINE_SCRIPTS_KEY = 'cp_saved_pine_scripts_v1';
      const pineSavedSelect = document.getElementById('pineSavedSelect');
      const btnSavePineScript = document.getElementById('btnSavePineScript');
      const chkPineInviteOnly = document.getElementById('chkPineInviteOnly');
      const loadSavedPineScripts = () => { try { return JSON.parse(localStorage.getItem(PINE_SCRIPTS_KEY) || '[]'); } catch { return []; } };
      const refreshPineSavedDropdown = () => {
        if (!pineSavedSelect) return;
        const list = loadSavedPineScripts();
        pineSavedSelect.innerHTML = `<option value="">Saved Scripts (${list.length})</option>` +
          list.map((s, idx) => `<option value="${idx}">${s.inviteOnly ? '🔒 ' : ''}${escapeAlertHtml(s.name)}</option>`).join('');
      };
      refreshPineSavedDropdown();
      if (btnSavePineScript && pineScriptInput) {
        btnSavePineScript.addEventListener('click', () => {
          const name = prompt('Script Name:', 'Custom Strategy #' + (loadSavedPineScripts().length + 1));
          if (!name) return;
          const isHidden = pineScriptInput.dataset.sourceHidden === '1';
          const rawCode = window.getActivePineExecCode();
          const list = loadSavedPineScripts().filter(x => x.name !== name);
          list.push({ name: name.trim(), code: rawCode, inviteOnly: !!(chkPineInviteOnly && chkPineInviteOnly.checked), sourceHidden: isHidden });
          localStorage.setItem(PINE_SCRIPTS_KEY, JSON.stringify(list));
          refreshPineSavedDropdown();
        });
      }
      if (pineSavedSelect && pineScriptInput) {
        pineSavedSelect.addEventListener('change', () => {
          const idx = parseInt(pineSavedSelect.value, 10);
          const list = loadSavedPineScripts();
          if (!isNaN(idx) && list[idx]) {
            const sc = list[idx];
            if (sc.sourceHidden) {
              window._cpProtectedPineCode = sc.code || '';
              window._cpProtectedPineServerKey = sc.serverKey || '';
              pineScriptInput.dataset.sourceHidden = '1';
              pineScriptInput.readOnly = true;
              pineScriptInput.value = `// 🔒 Invite-Only Script: ${sc.name}\n// Source code is protected by author.\n// Click "▶ Run on Chart" or "Formula Screener" to execute.`;
            } else {
              window.clearProtectedPineLock();
              pineScriptInput.value = sc.code;
            }
            if (chkPineInviteOnly) chkPineInviteOnly.checked = !!sc.inviteOnly;
          }
        });
      }

      // Object Tree & Nested Drawing Groups Controller
      app.drawingGroups = app.drawingGroups || ['Default', 'Support & Resistance', 'Trendlines', 'Fibonacci'];
      app.hiddenDrawingGroups = app.hiddenDrawingGroups || {};
      const objectTreeModal = document.getElementById('objectTreeModal');
      const otGroupsContainer = document.getElementById('otGroupsContainer');
      const renderObjectTreeModal = () => {
        if (!otGroupsContainer) return;
        const ch = app.charts[app.activeChartIndex] || app.charts[0];
        const drawings = (ch && ch.drawings) || [];
        const groups = Array.from(new Set([...(app.drawingGroups || ['Default']), ...drawings.map(d => d.group || 'Default')]));
        if (drawings.length === 0) {
          otGroupsContainer.innerHTML = '<div style="padding:14px;text-align:center;color:#64748b;">Draw trendlines, horizontal lines, or patterns on the chart to manage groups here.</div>';
          return;
        }
        otGroupsContainer.innerHTML = groups.map(grp => {
          const items = drawings.map((d, idx) => ({ d, idx })).filter(x => (x.d.group || 'Default') === grp);
          if (items.length === 0 && grp !== 'Default') return '';
          const isHidden = !!app.hiddenDrawingGroups[grp];
          const safeGrp = escapeAlertHtml(grp);
          return `<div class="ot-group-card">
            <div class="ot-group-head">
              <span>📁 ${safeGrp} (${items.length})</span>
              <div style="display:flex;gap:4px;">
                <button type="button" class="ot-mini-btn ${isHidden ? '' : 'active'}" data-ot-togglegroup="${safeGrp}">${isHidden ? 'Show Group' : 'Hide Group'}</button>
              </div>
            </div>
            ${items.map(({ d, idx }) => `<div class="ot-row">
              <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">#${idx + 1} ${escapeAlertHtml((d.label || d.type || 'Drawing').toUpperCase())}</span>
              <select class="ot-mini-btn" data-ot-move="${idx}">${groups.map(g => `<option value="${escapeAlertHtml(g)}" ${(d.group || 'Default') === g ? 'selected' : ''}>${escapeAlertHtml(g)}</option>`).join('')}</select>
              <button type="button" class="ot-mini-btn ${d.hidden ? '' : 'active'}" data-ot-vis="${idx}">${d.hidden ? '👁‍🗨' : '👁'}</button>
              <button type="button" class="ot-mini-btn ${d.locked ? 'active' : ''}" data-ot-lock="${idx}">${d.locked ? '🔒' : '🔓'}</button>
              <button type="button" class="ot-mini-btn" data-ot-del="${idx}" style="color:#f43f5e;">✕</button>
            </div>`).join('')}
          </div>`;
        }).join('');
        otGroupsContainer.querySelectorAll('[data-ot-togglegroup]').forEach(btn => {
          btn.addEventListener('click', () => {
            const g = btn.dataset.otTogglegroup;
            app.hiddenDrawingGroups[g] = !app.hiddenDrawingGroups[g];
            renderObjectTreeModal();
            if (ch) ch.render();
          });
        });
        otGroupsContainer.querySelectorAll('[data-ot-move]').forEach(sel => {
          sel.addEventListener('change', () => {
            const idx = parseInt(sel.dataset.otMove, 10);
            if (ch.drawings[idx]) ch.drawings[idx].group = sel.value;
            if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(ch);
            renderObjectTreeModal();
            ch.render();
          });
        });
        otGroupsContainer.querySelectorAll('[data-ot-vis]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.otVis, 10);
            if (ch.drawings[idx]) ch.drawings[idx].hidden = !ch.drawings[idx].hidden;
            if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(ch);
            renderObjectTreeModal();
            ch.render();
          });
        });
        otGroupsContainer.querySelectorAll('[data-ot-lock]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.otLock, 10);
            if (ch.drawings[idx]) ch.drawings[idx].locked = !ch.drawings[idx].locked;
            if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(ch);
            renderObjectTreeModal();
          });
        });
        otGroupsContainer.querySelectorAll('[data-ot-del]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.otDel, 10);
            ch.drawings.splice(idx, 1);
            if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(ch);
            renderObjectTreeModal();
            ch.render();
          });
        });
      };
      const btnOpenObjectTree = document.getElementById('btnOpenObjectTree');
      if (btnOpenObjectTree && objectTreeModal) {
        btnOpenObjectTree.addEventListener('click', () => { renderObjectTreeModal(); objectTreeModal.classList.add('open'); });
      }
      const btnCloseObjectTree = document.getElementById('btnCloseObjectTree');
      if (btnCloseObjectTree && objectTreeModal) btnCloseObjectTree.addEventListener('click', () => objectTreeModal.classList.remove('open'));
      if (objectTreeModal) objectTreeModal.addEventListener('click', (e) => { if (e.target === objectTreeModal) objectTreeModal.classList.remove('open'); });
      const btnOtAddGroup = document.getElementById('btnOtAddGroup');
      if (btnOtAddGroup) {
        btnOtAddGroup.addEventListener('click', () => {
          const inp = document.getElementById('otNewGroupInput');
          const g = inp ? inp.value.trim() : '';
          if (g && !app.drawingGroups.includes(g)) app.drawingGroups.push(g);
          if (inp) inp.value = '';
          renderObjectTreeModal();
        });
      }

      // Pro Export & Analysis Report Wire
      const btnExportPro = document.getElementById('btnExportPro');
      const exportModal = document.getElementById('exportModal');
      const btnCloseExport = document.getElementById('btnCloseExport');
      const btnExportSnapshot = document.getElementById('btnExportSnapshot');
      const btnCopyAnalysisSummary = document.getElementById('btnCopyAnalysisSummary');
      const btnPrintReport = document.getElementById('btnPrintReport');
      const exportReportPreview = document.getElementById('exportReportPreview');

      const updateExportPreview = () => {
        const chart = app.charts[app.activeChartIndex];
        const sym = (chart && chart.symbol) ? chart.symbol : 'BTC/USDT';
        const tf = (chart && chart.timeframe) ? chart.timeframe : '15m';
        const lastPrice = (chart && chart.candles && chart.candles.length > 0) ? chart.candles[chart.candles.length - 1][4] : '--';
        const tech = (chart && chart.candles) ? calcTechnicalsConsensus(chart.candles) : { verdict: 'NEUTRAL', score: 0 };
        const mtf = (chart && chart.candles) ? calcMTFConfluence(chart.candles, sym) : { text: 'BULLISH', bullCount: 5 };

        if (exportReportPreview) {
          exportReportPreview.innerHTML =
            '<div><strong>📊 ASSET:</strong> ' + escapeAlertHtml(sym) + ' | TF: ' + tf + ' | Price: ' + lastPrice + '</div>' +
            '<div style="margin-top:4px;"><strong>⚡ CONSENSUS:</strong> <span style="color:#10b981;">' + tech.verdict + ' (Score: ' + tech.score + '/10)</span></div>' +
            '<div style="margin-top:4px;"><strong>🌐 MTF CONFLUENCE:</strong> ' + mtf.bullCount + '/6 ' + mtf.text + '</div>' +
            '<div style="margin-top:4px;"><strong>🎯 PIVOT LEVELS:</strong> S1: ' + (typeof lastPrice === 'number' ? (lastPrice * 0.985).toFixed(2) : '--') + ' | S2: ' + (typeof lastPrice === 'number' ? (lastPrice * 0.97).toFixed(2) : '--') + '</div>' +
            '<div style="margin-top:2px;"><strong>🛡️ RESISTANCE:</strong> R1: ' + (typeof lastPrice === 'number' ? (lastPrice * 1.015).toFixed(2) : '--') + ' | R2: ' + (typeof lastPrice === 'number' ? (lastPrice * 1.03).toFixed(2) : '--') + '</div>' +
            '<div style="margin-top:4px;color:#787b86;">Generated on ' + new Date().toLocaleString() + ' by ChartPhisher Pro</div>';
        }
      };

      if (btnExportPro && exportModal) {
        btnExportPro.addEventListener('click', () => {
          updateExportPreview();
          exportModal.classList.add('open');
        });
      }
      if (btnCloseExport && exportModal) {
        btnCloseExport.addEventListener('click', () => exportModal.classList.remove('open'));
      }
      if (exportModal) {
        exportModal.addEventListener('click', (e) => {
          if (e.target === exportModal) exportModal.classList.remove('open');
        });
      }

      // Download HD Snapshot PNG
      if (btnExportSnapshot) {
        btnExportSnapshot.addEventListener('click', () => {
          const chart = app.charts[app.activeChartIndex];
          if (!chart || !chart.canvas) return;
          const sym = (chart.symbol || 'CHART').replace(/[^A-Za-z0-9]/g, '_');
          const dataUrl = chart.canvas.toDataURL('image/png');
          const a = document.createElement('a');
          a.href = dataUrl;
          a.download = 'ChartPhisher_' + sym + '_' + new Date().toISOString().slice(0, 10) + '.png';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        });
      }

      // Copy Analysis Summary to Clipboard
      if (btnCopyAnalysisSummary) {
        btnCopyAnalysisSummary.addEventListener('click', () => {
          if (exportReportPreview) {
            const txt = exportReportPreview.innerText;
            navigator.clipboard.writeText(txt).then(() => {
              alert('Trading Plan copied to clipboard!');
            });
          }
        });
      }

      // Print / PDF
      if (btnPrintReport) {
        btnPrintReport.addEventListener('click', () => {
          window.print();
        });
      }

      // Initial News, Heatmap & Screener render immediately
      if (typeof loadLiveFinancialNews === 'function') loadLiveFinancialNews('all');
      if (typeof renderMarketHeatmap === 'function') renderMarketHeatmap('crypto');
      if (typeof renderLiveScreener === 'function') renderLiveScreener();
    }

    function initHomeDashboardController() {
      const searchInput = document.getElementById('homeSearchInput');
      const resultsEl = document.getElementById('homeSearchResults');
      const shortcutsModal = document.getElementById('shortcutsModal');
      const btnCloseShortcuts = document.getElementById('btnCloseShortcuts');

      if (searchInput && resultsEl) {
        searchInput.addEventListener('focus', () => {
          homeSearchFocusIdx = 0;
          renderHomeSearchResults();
        });
        searchInput.addEventListener('input', () => {
          homeSearchFocusIdx = 0;
          renderHomeSearchResults();
        });
        searchInput.addEventListener('keydown', (e) => {
          const rows = Array.from(resultsEl.querySelectorAll('.home-sr-item'));
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!resultsEl.classList.contains('open')) renderHomeSearchResults();
            if (rows.length > 0) {
              homeSearchFocusIdx = (homeSearchFocusIdx + 1) % rows.length;
              rows.forEach((r, i) => r.classList.toggle('focused', i === homeSearchFocusIdx));
              rows[homeSearchFocusIdx].scrollIntoView({ block: 'nearest' });
            }
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (rows.length > 0) {
              homeSearchFocusIdx = (homeSearchFocusIdx - 1 + rows.length) % rows.length;
              rows.forEach((r, i) => r.classList.toggle('focused', i === homeSearchFocusIdx));
              rows[homeSearchFocusIdx].scrollIntoView({ block: 'nearest' });
            }
          } else if (e.key === 'Enter') {
            const target = rows[homeSearchFocusIdx >= 0 ? homeSearchFocusIdx : 0];
            if (target && target.dataset.sym) {
              e.preventDefault();
              launchHomeAsset(target.dataset.sym, target.dataset.csv === '1');
            }
          } else if (e.key === 'Escape') {
            resultsEl.classList.remove('open');
            homeActiveCategory = 'all';
            searchInput.blur();
          }
        });
      }

      if (btnCloseShortcuts && shortcutsModal) {
        btnCloseShortcuts.addEventListener('click', () => shortcutsModal.classList.remove('open'));
      }
      if (shortcutsModal) {
        shortcutsModal.addEventListener('click', (e) => {
          if (e.target === shortcutsModal) shortcutsModal.classList.remove('open');
        });
      }

      window.addEventListener('click', (e) => {
        if (!e.target.closest('#homeSearchSection') && resultsEl) {
          resultsEl.classList.remove('open');
          if (!e.target.closest('[data-open-search]')) homeActiveCategory = 'all';
        }
      });

      document.querySelectorAll('#homeBenchmarkStrip .bm-card').forEach(card => {
        card.addEventListener('click', () => {
          const sym = card.dataset.sym;
          if (sym) launchHomeAsset(sym);
        });
      });

      updateHomeSessionsStatus();
      setInterval(updateHomeSessionsStatus, 15000);
      fetchGlobalCryptoOverview();
      if (typeof wireTvProductsSwitchers === 'function') wireTvProductsSwitchers();
      if (typeof fetchBinanceAllMarkets === 'function') {
        fetchBinanceAllMarkets();
        setInterval(() => {
          if (app.mode === 'home' && homeActiveCategory === 'crypto') fetchBinanceAllMarkets();
        }, 30000);
      }
      fetchTvMacroAreaSparklines();
      if (typeof renderCryptoCategories === 'function') renderCryptoCategories();
      if (typeof renderUniversalCategoryBoxes === 'function') renderUniversalCategoryBoxes();
      renderTvEconomicCalendar();
      renderTvHomeDashboard();
      loadTvSummaryChart('^NSEI', '1mo', '60m');

      // Interactive Market Summary Chart controls & hover crosshair
      const sumCanvas = document.getElementById('tvSummaryCanvas');
      if (sumCanvas) {
        sumCanvas.addEventListener('mousemove', (e) => {
          const cacheKey = `${tvActiveSummarySym}|${tvActiveSummaryRange}|${tvActiveSummaryInterval}`;
          const cached = tvSummarySeriesCache[cacheKey];
          if (!cached || !cached.candles.length) return;
          const rect = sumCanvas.getBoundingClientRect();
          const padL = 6, padR = 64;
          const plotW = Math.max(10, rect.width - padL - padR);
          const relX = Math.max(0, Math.min(plotW, (e.clientX - rect.left) - padL));
          const idx = Math.round((relX / plotW) * (cached.candles.length - 1));
          if (idx !== tvSummaryHoverIdx) {
            tvSummaryHoverIdx = idx;
            drawTvSummaryCanvas(cached.candles, cached.prevClose);
          }
        });
        sumCanvas.addEventListener('mouseleave', () => {
          tvSummaryHoverIdx = -1;
          const cacheKey = `${tvActiveSummarySym}|${tvActiveSummaryRange}|${tvActiveSummaryInterval}`;
          const cached = tvSummarySeriesCache[cacheKey];
          if (cached) drawTvSummaryCanvas(cached.candles, cached.prevClose);
        });
        sumCanvas.addEventListener('click', () => {
          launchHomeAsset(tvActiveSummarySym);
        });
      }

      document.querySelectorAll('.tv-range-btn[data-range]').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.tv-range-btn[data-range]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          tvSummaryHoverIdx = -1;
          loadTvSummaryChart(tvActiveSummarySym, btn.dataset.range, btn.dataset.interval || '60m');
        });
      });

      const btnTvOpen = document.getElementById('btnTvOpenActiveChart');
      if (btnTvOpen) {
        btnTvOpen.addEventListener('click', () => launchHomeAsset(tvActiveSummarySym));
      }

      const wireCarouselBtn = (btnId, trackId) => {
        const b = document.getElementById(btnId);
        const tr = document.getElementById(trackId);
        if (b && tr) {
          b.addEventListener('click', () => {
            if (tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 20) {
              tr.scrollTo({ left: 0, behavior: 'smooth' });
            } else {
              tr.scrollBy({ left: 320, behavior: 'smooth' });
            }
          });
        }
      };
      wireCarouselBtn('btnIndiaCarouselNext', 'tvIndiaTrends');
      wireCarouselBtn('btnUsCarouselNext', 'tvUsTrends');
      wireCarouselBtn('btnWorldCarouselNext', 'tvWorldTrends');
      wireCarouselBtn('btnEtfCarouselNext', 'tvEtfTrends');

      function selectHomeCategory(cat) {
        if (!cat) cat = 'overview';
        const catKey = (cat === 'overview' || cat === 'all') ? 'all' : cat;
        homeActiveCategory = catKey;

        // Header title & tagline update for category
        const cfg = (typeof UNIVERSAL_CATEGORY_CONFIG !== 'undefined') ? (UNIVERSAL_CATEGORY_CONFIG[catKey] || UNIVERSAL_CATEGORY_CONFIG.overview) : null;
        const h1Title = document.querySelector('.tv-home-h1 span:last-child');
        const h1Tag = document.querySelector('.tv-home-tagline');
        if (h1Title && cfg && cfg.title) h1Title.textContent = cfg.title;
        if (h1Tag && cfg && cfg.tagline) h1Tag.textContent = cfg.tagline;

        // Benchmark strip update: Dynamic category top 5 benchmarks
        const bmStrip = document.getElementById('homeBenchmarkStrip');
        if (bmStrip && cfg && cfg.benchmarks) {
          const targetMode = catKey;
          const curMode = bmStrip.dataset.stripMode || 'default';
          if (curMode !== targetMode) {
            bmStrip.dataset.stripMode = targetMode;
            const groupMap = {
              commodities: 'COMMOD',
              indices: 'INDEX',
              futures: 'FUT',
              bonds: 'BOND',
              crypto: 'CRYPTO',
              forex: 'FOREX',
              india: 'NSE',
              us: 'US',
              world: 'GLOBAL',
              etfs: 'ETF'
            };
            const cardsHtml = cfg.benchmarks.map(sym => {
              const meta = getMarketMeta(sym);
              const disp = (meta && meta.display) ? meta.display : formatDisplaySymbol(sym);
              const iconTxt = meta ? meta.icon : disp.slice(0, 3);
              const iconBg = meta ? meta.color : '#2962ff';
              const iconColor = (iconBg === '#eab308' || iconBg === '#f3ba2f' || iconBg === '#14f195') ? '#000' : '#fff';
              const fs = iconTxt.length > 3 ? '8px' : (iconTxt.length > 2 ? '9px' : '10px');
              const grp = (meta && meta.group) ? meta.group.toLowerCase() : '';
              const badgeTxt = groupMap[grp] || (sym.endsWith('=X') ? 'FOREX' : (sym.endsWith('.NS') ? 'NSE' : (sym.endsWith('=F') ? 'FUT' : (sym.startsWith('^') ? 'INDEX' : 'ASSET'))));
              return `
                  <div class="bm-card" data-sym="${sym}">
                    <div class="bm-top">
                      <div class="bm-sym-wrap">
                        ${(typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(sym, 20, iconTxt, iconBg) : `<span class="crypto-icon-badge" style="width:20px;height:20px;background:${iconBg};font-size:${fs};color:${iconColor};">${escapeAlertHtml(iconTxt)}</span>`}
                        <span class="bm-name">${escapeAlertHtml(disp)}</span>
                      </div>
                      <span class="bm-tag">${escapeAlertHtml(badgeTxt)}</span>
                    </div>
                    <div class="bm-spark-wrap"><svg class="bm-spark" viewBox="0 0 120 20" preserveAspectRatio="none"><polyline fill="none" stroke="#2962ff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="2,12 24,14 46,9 68,11 92,6 118,4"></polyline></svg></div>
                    <div class="bm-bottom"><span class="bm-price" data-bm-price="${sym}">--</span><span class="bm-chg" data-bm-chg="${sym}">--%</span></div>
                  </div>`;
            }).join('');
            bmStrip.innerHTML = cardsHtml;
            bmStrip.querySelectorAll('.bm-card').forEach(c => c.addEventListener('click', () => { if (c.dataset.sym) launchHomeAsset(c.dataset.sym); }));
            if (typeof updateBenchmarkCards === 'function') updateBenchmarkCards();
          }
        }
        if (typeof renderCryptoCategories === 'function') renderCryptoCategories();
        if (typeof renderUniversalCategoryBoxes === 'function') renderUniversalCategoryBoxes();
        if (catKey === 'crypto') {
          if (typeof loadTvCryptoSummaryChart === 'function') setTimeout(() => loadTvCryptoSummaryChart(), 40);
          if (typeof binanceAllMarketsState !== 'undefined' && !binanceAllMarketsState.loaded && typeof fetchBinanceAllMarkets === 'function') {
            fetchBinanceAllMarkets();
          } else {
            if (typeof renderBinanceExtraCategoryBoxes === 'function') renderBinanceExtraCategoryBoxes();
            if (typeof renderBinanceAllMarketsTable === 'function') renderBinanceAllMarketsTable();
          }
        }
        if (catKey === 'forex') {
          if (typeof wireForexExplorerEvents === 'function') wireForexExplorerEvents();
          if (typeof renderForexAllMarketsTable === 'function') renderForexAllMarketsTable();
        }

        // 1. Update Left Sidebar navigation rail
        const isStockSub = (catKey === 'stocks' || catKey === 'india' || catKey === 'us' || catKey === 'world');
        document.querySelectorAll('#homeLeftSidebar .home-side-item[data-home-cat]').forEach(item => {
          const itemCat = item.dataset.homeCat;
          let isMatch = false;
          if (catKey === 'all') isMatch = (itemCat === 'overview' || itemCat === 'all');
          else if (isStockSub && itemCat === 'stocks') isMatch = true;
          else isMatch = (itemCat === catKey);
          item.classList.toggle('active', isMatch);
        });

        // Hide "• Stocks" heading text and show ONLY Flag + Country Name when inside Stocks category
        const h1Wrap = document.querySelector('.tv-home-h1');
        if (h1Wrap) h1Wrap.style.display = isStockSub ? 'none' : '';
        const cDrop = document.getElementById('stocksCountryDropdown');
        if (cDrop) {
          cDrop.style.display = isStockSub ? 'inline-flex' : 'none';
          if (!isStockSub) cDrop.classList.remove('open');
        }
        const cSec = document.getElementById('tvCountryFilteredSection');
        if (cSec) cSec.classList.add('tv-cat-hidden');

        // Sync Stocks Region Sub-Filter pills & Country button when in Stocks category
        if (isStockSub) {
          const activeReg = (catKey === 'stocks') ? 'all' : catKey;
          document.querySelectorAll('#tvStocksRegionPills .tv-sreg-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.stockReg === activeReg);
          });
          if (typeof syncStocksCountryButton === 'function') {
            if (catKey === 'india') syncStocksCountryButton('india');
            else if (catKey === 'us') syncStocksCountryButton('us');
            else syncStocksCountryButton(activeStocksCountryId || 'india');
          }
        }

        // 2. Update Horizontal Category Nav pills (#tvHomeCatNav)
        const homeCatNav = document.getElementById('tvHomeCatNav');
        if (homeCatNav) {
          homeCatNav.querySelectorAll('.tv-cat-btn').forEach(b => {
            const bCat = b.dataset.homeCat;
            const isMatch = (catKey === 'all')
              ? (bCat === 'all' || bCat === 'overview')
              : (isStockSub ? bCat === 'stocks' : bCat === catKey);
            b.classList.toggle('active', isMatch);
          });
        }

        // 3. Filter sections in .main-page-container
        const mainContainer = document.querySelector('.main-page-container');
        const brokerSec = document.getElementById('tvBrokerShowcaseSection');
        if (brokerSec) brokerSec.classList.add('tv-cat-hidden');
        const toolsSec = document.getElementById('tvToolsShowcaseSection');
        if (toolsSec) toolsSec.classList.add('tv-cat-hidden');
        const csvSec = document.getElementById('tvCsvShowcaseSection');
        if (csvSec) csvSec.classList.add('tv-cat-hidden');
        document.querySelectorAll('#homeLeftSidebar #sideItemTools, #homeLeftSidebar #sideItemCsv').forEach(el => el.classList.remove('active'));
        const cmdBarEl = document.querySelector('.tv-home-cmdbar');
        if (cmdBarEl) cmdBarEl.style.display = '';
        const deltaBannerEl = document.getElementById('deltaHomeBanner');
        if (deltaBannerEl) deltaBannerEl.style.display = '';
        document.querySelectorAll('#homeLeftSidebar [data-broker-cat]').forEach(el => el.classList.remove('active'));
        const mainScroll = document.getElementById('homeMainScroll') || document.getElementById('homeScreen');
        if (mainScroll) mainScroll.scrollTop = 0;

        if (mainContainer) {
          mainContainer.querySelectorAll(':scope > [data-tv-cats]').forEach(sec => {
            if (catKey === 'all') {
              sec.classList.toggle('tv-cat-hidden', sec.dataset.hideInAll === 'true');
            } else {
              const cats = String(sec.dataset.tvCats || '').split(',').map(s => s.trim()).filter(Boolean);
              sec.classList.toggle('tv-cat-hidden', !cats.includes(catKey));
            }
          });
          const sregBar = document.getElementById('tvStocksRegionBar');
          if (sregBar) sregBar.classList.toggle('tv-cat-hidden', !isStockSub);
        }

        // 4. Redraw Summary Canvas if needed
        if (catKey === 'all' || catKey === 'indices') {
          const cacheKey = `${tvActiveSummarySym}|${tvActiveSummaryRange}|${tvActiveSummaryInterval}`;
          const cached = tvSummarySeriesCache[cacheKey];
          if (cached) requestAnimationFrame(() => drawTvSummaryCanvas(cached.candles, cached.prevClose));
        }
        if ((catKey === 'all' || catKey === 'crypto') && typeof tvCryptoSeriesCache !== 'undefined') {
          const cKey = `${tvActiveCryptoSym}|${tvActiveCryptoRange}|${tvActiveCryptoInterval}`;
          const cCached = tvCryptoSeriesCache[cKey];
          if (cCached) requestAnimationFrame(() => drawTvCryptoSummaryCanvas(cCached));
          else if (typeof loadTvCryptoSummaryChart === 'function') requestAnimationFrame(() => loadTvCryptoSummaryChart());
        }

        if (catKey === 'news' && typeof loadLiveFinancialNews === 'function') {
          loadLiveFinancialNews('all', 'tvMarketNewsGrid');
        }
        if (catKey === 'screener' && typeof refreshLiveScreenerQuotes === 'function') {
          refreshLiveScreenerQuotes();
        }
        // 5. Scroll smoothly
        if (mainScroll) {
          mainScroll.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }

      // Wire Left Sidebar items
      document.querySelectorAll('#homeLeftSidebar .home-side-item[data-home-cat]').forEach(item => {
        item.addEventListener('click', () => {
          const cat = item.dataset.homeCat || 'overview';
          if (cat === 'stocks' && typeof window.selectStocksCountry === 'function') {
            window.selectStocksCountry(activeStocksCountryId || 'india');
          } else if (cat === 'india' && typeof window.selectStocksCountry === 'function') {
            window.selectStocksCountry('india');
          } else if (cat === 'us' && typeof window.selectStocksCountry === 'function') {
            window.selectStocksCountry('us');
          } else if (cat === 'world' && typeof window.selectStocksCountry === 'function') {
            window.selectStocksCountry('world');
          } else {
            selectHomeCategory(cat);
          }
        });
      });

      // Expose selectStocksCountry globally so Country Dropdown drives single-country Stocks view cleanly
      window.selectStocksCountry = function (countryId) {
        const c = STOCKS_COUNTRIES.find(x => x.id === countryId) || STOCKS_COUNTRIES[0];
        syncStocksCountryButton(c.id);
        if (c.mode === 'india') {
          selectHomeCategory('india');
          syncStocksCountryButton('india');
          return;
        }
        if (c.mode === 'us') {
          selectHomeCategory('us');
          syncStocksCountryButton('us');
          return;
        }
        // Specific World Country (UK, Germany, France, Japan, HK, Switzerland, Netherlands, Korea, Taiwan, Australia, Canada, Denmark)
        selectHomeCategory('world');
        syncStocksCountryButton(c.id);
        const h1Title = document.querySelector('.tv-home-h1 span:last-child');
        const h1Tag = document.querySelector('.tv-home-tagline');
        if (h1Title) h1Title.textContent = 'Stocks';
        if (h1Tag) h1Tag.textContent = `Real-time ${c.name} equities listed on ${c.exch} — click any stock to launch its live candlestick chart.`;
        // Hide general world grids and display dedicated pure country panel!
        ['tvWorldStocksSection', 'tvWorldPureGrid1', 'tvWorldPureGrid2'].forEach(id => {
          const e = document.getElementById(id);
          if (e) e.classList.add('tv-cat-hidden');
        });
        const cSec = document.getElementById('tvCountryFilteredSection');
        if (cSec) cSec.classList.remove('tv-cat-hidden');
        renderCountryFilteredStocks(c);
      };

      if (typeof wireStocksCountryDropdown === 'function') wireStocksCountryDropdown();

      // Wire Stocks Region Sub-Filter pills (All Stocks | India | US | World)
      document.querySelectorAll('#tvStocksRegionPills .tv-sreg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const reg = btn.dataset.stockReg || 'all';
          selectHomeCategory(reg === 'all' ? 'stocks' : reg);
        });
      });

      // Wire catItemOverview in Topbar Market dropdown
      const catItemOverview = document.getElementById('catItemOverview');
      if (catItemOverview) {
        catItemOverview.addEventListener('click', (e) => {
          e.stopPropagation();
          closeMarketMenu();
          if (app.mode !== 'home') setMode('home');
          selectHomeCategory('overview');
        });
      }

      const homeCatNav = document.getElementById('tvHomeCatNav');
      if (homeCatNav) {
        homeCatNav.addEventListener('click', (e) => {
          const btn = e.target.closest('.tv-cat-btn[data-home-cat]');
          if (!btn) return;
          selectHomeCategory(btn.dataset.homeCat || 'all');
        });
      }

      document.querySelectorAll('[data-open-search]').forEach(el => {
        el.addEventListener('click', () => {
          const cat = el.dataset.openSearch || 'all';
          homeActiveCategory = cat;
          const hs = document.getElementById('homeMainScroll') || document.getElementById('homeScreen');
          if (hs) hs.scrollTo({ top: 0, behavior: 'smooth' });
          setTimeout(() => {
            if (searchInput) {
              searchInput.focus();
              renderHomeSearchResults();
            }
          }, 180);
        });
      });

      window.addEventListener('resize', () => {
        if (app.mode === 'home') {
          const cacheKey = `${tvActiveSummarySym}|${tvActiveSummaryRange}|${tvActiveSummaryInterval}`;
          const cached = tvSummarySeriesCache[cacheKey];
          if (cached) drawTvSummaryCanvas(cached.candles, cached.prevClose);
        }
      });

      // Mobile Sessions Bar: Hide on Up-Swipe / Scroll-Down ("up swip karne par settion wala gayab ho jaye")
      const homeScrollEl = document.getElementById('homeMainScroll');
      let lastScrollY = 0;
      let touchStartY = 0;

      function handleScrollDirection(currentY) {
        if (window.innerWidth > 768) {
          document.body.classList.remove('sessions-hidden');
          return;
        }
        const delta = currentY - lastScrollY;
        if (currentY <= 15) {
          // At the top, always show sessions bar
          document.body.classList.remove('sessions-hidden');
        } else if (delta > 6 && currentY > 20) {
          // Swiping up / scrolling down: hide sessions bar
          document.body.classList.add('sessions-hidden');
        } else if (delta < -10) {
          // Swiping down / scrolling up: show sessions bar
          document.body.classList.remove('sessions-hidden');
        }
        lastScrollY = currentY;
      }

      if (homeScrollEl) {
        homeScrollEl.addEventListener('scroll', () => {
          handleScrollDirection(homeScrollEl.scrollTop);
        }, { passive: true });

        homeScrollEl.addEventListener('touchstart', (e) => {
          if (e.touches && e.touches[0]) {
            touchStartY = e.touches[0].clientY;
          }
        }, { passive: true });

        homeScrollEl.addEventListener('touchmove', (e) => {
          if (window.innerWidth > 768) return;
          if (e.touches && e.touches[0]) {
            const currentTouchY = e.touches[0].clientY;
            const deltaY = currentTouchY - touchStartY;
            if (homeScrollEl.scrollTop > 20 && deltaY < -12) {
              // Upward swipe gesture: hide sessions bar
              document.body.classList.add('sessions-hidden');
            } else if (deltaY > 12 || homeScrollEl.scrollTop <= 15) {
              // Downward swipe gesture: show sessions bar
              document.body.classList.remove('sessions-hidden');
            }
          }
        }, { passive: true });
      }
    }

    loadAllDrawingsFromStorage();
    loadUserProfile();
    setLayout(app.layout || '1');
    initReplayController();
    initAlertsController();
    initProFooterController();
    initWatchlistController();
    initContextMenuAndTextNote();
    initHomeDashboardController();
    initTechnicalsAndNewsController();
    updateBrokerSelectionUI();
    updateTopToolbarActiveChart();
    setMode('home');
    populateCryptoDropdown();

    // Feature #7: Restore shared chart snapshot state from ?share=... link
    (function applySharedChartFromUrl() {
      const shareRaw = new URLSearchParams(window.location.search || '').get('share');
      if (!shareRaw) return;
      setTimeout(async () => {
        try {
          const b64 = shareRaw.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((shareRaw.length + 3) % 4);
          const json = decodeURIComponent(escape(atob(b64)));
          const st = JSON.parse(json);
          if (!st || !st.sym || typeof st.sym !== 'string') return;
          const cleanSym = st.sym.trim();
          if (!cleanSym || cleanSym === '__proto__' || cleanSym === 'constructor' || cleanSym === 'prototype') return;
          const safeAssignObj = (dest, src) => {
            if (!dest || !src || typeof src !== 'object') return dest;
            for (const [k, v] of Object.entries(src)) {
              if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
              dest[k] = v;
            }
            return dest;
          };
          app.binanceCrypto = cleanSym;
          const ch = app.charts[0];
          if (ch) {
            if (Array.isArray(st.drawings)) {
              app.drawingsBySymbol = app.drawingsBySymbol || {};
              app.drawingsBySymbol[cleanSym] = st.drawings;
              ch.symbol = cleanSym;
              ch.drawings = st.drawings;
              if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(ch);
            }
            if (st.tf) ch.timeframe = Number(st.tf) || 15;
            if (st.ct) ch.chartType = st.ct;
            if (st.sm) ch.scaleMode = st.sm;
            if (st.inds && typeof st.inds === 'object') safeAssignObj(ch.indicators, st.inds);
            if (st.cfg && typeof st.cfg === 'object') safeAssignObj(ch.indConfig, st.cfg);
          }
          setMode('market');
          if (ch) {
            if (st.tf) ch.timeframe = Number(st.tf) || 15;
            if (st.ct) ch.chartType = st.ct;
            if (st.sm) ch.scaleMode = st.sm;
            if (st.inds && typeof st.inds === 'object') safeAssignObj(ch.indicators, st.inds);
            if (st.cfg && typeof st.cfg === 'object') safeAssignObj(ch.indConfig, st.cfg);
          }
          await loadMarketSymbol(cleanSym, Number(st.tf) || 15, 0);
          if (ch && Array.isArray(st.drawings)) {
            ch.drawings = st.drawings;
            if (typeof saveDrawingsForChart === 'function') saveDrawingsForChart(ch);
          }
          if (typeof updateTopToolbarActiveChart === 'function') updateTopToolbarActiveChart();
          if (ch) ch.render();
        } catch (err) {
          console.error('Share link restore failed:', err);
        }
      }, 60);
    })();

    // Global Window Helpers for Interactivity & Brand Logos
    window.loadMarketSymbol = loadMarketSymbol;
    window.isBinanceCryptoSymbol = isBinanceCryptoSymbol;
    window.launchHomeAsset = launchHomeAsset;
    window.renderMarketIconHtml = renderMarketIconHtml;
    window.renderBrokerIconHtml = renderBrokerIconHtml;
    window.getMarketLogoUrl = getMarketLogoUrl;
    window.getMarketLogoCandidates = getMarketLogoCandidates;
    window.updateMarketTopbar = updateMarketTopbar;
