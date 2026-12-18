// Extracted from index.html: Screener Modal, Unlimited Data Hub, PWA SW & Legal Policy Navigation
    // =========================================================
    // PINE SCREENER, INVITE KEYS, UNLIMITED DATA HUB & PWA SW
    // =========================================================
    (function initRemainingNonAiFeatures() {
      // 1. PWA Service Worker & Universal Cross-OS App Installer (Windows, macOS, Linux, Android, iOS)
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      }
      let deferredInstallPrompt = null;
      const btnInstall = document.getElementById('btnInstallPwaApp');
      const installModal = document.getElementById('installOsModal');

      const detectUserOsKey = () => {
        const ua = (navigator.userAgent || '').toLowerCase();
        const plat = (navigator.userAgentData?.platform || navigator.platform || '').toLowerCase();
        if (/iphone|ipad|ipod/.test(ua) || (plat.includes('mac') && navigator.maxTouchPoints > 1)) return 'ios';
        if (ua.includes('android')) return 'android';
        if (plat.includes('win') || ua.includes('windows')) return 'windows';
        if (plat.includes('mac') || ua.includes('mac os')) return 'macos';
        if (plat.includes('linux') || ua.includes('x11')) return 'linux';
        return 'windows';
      };

      const OS_INSTALL_GUIDES = {
        windows: `<b>Windows 10 / 11 Desktop App:</b><br>1. Click <b>⬇ 1-Click Install</b> above (or Chrome/Edge address bar install icon <b>⊕</b>) to add ChartPhisher to Start Menu &amp; Taskbar.<br>2. For standalone Electron build: run <code style="color:#38bdf8;">npm run desktop</code> or <code style="color:#38bdf8;">npm run build:win</code> (<code>.exe</code> installer / portable).<br>3. Or download the <b>Windows Launcher (.cmd)</b> below.`,
        macos: `<b>macOS (Apple Silicon &amp; Intel) App:</b><br>1. In Chrome/Edge: click <b>⬇ 1-Click Install</b> above. In Safari: choose <b>File → Add to Dock...</b>.<br>2. For native macOS Electron app: run <code style="color:#38bdf8;">npm run desktop</code> or <code style="color:#38bdf8;">npm run build:mac</code> (<code>.dmg</code> Universal).<br>3. Or download the <b>macOS Launcher (.command)</b> below.`,
        linux: `<b>Linux (Ubuntu / Fedora / Arch) App:</b><br>1. In Chrome / Brave / Chromium: click <b>⬇ 1-Click Install</b> above to install as desktop window.<br>2. For native Electron AppImage / .deb: run <code style="color:#38bdf8;">npm run build:linux</code>.<br>3. Or save the <b>Linux App (.desktop)</b> launcher into <code>~/.local/share/applications/</code>.`,
        android: `<b>Android Phone / Tablet App:</b><br>1. Open ChartPhisher in Chrome and tap <b>⬇ 1-Click Install</b> above (or Menu <b>⋮ → Install app</b>).<br>2. Launches full-screen from your Home Screen &amp; App Drawer.<br>3. Capacitor Android APK project config is included via <code style="color:#38bdf8;">capacitor.config.json</code>.`,
        ios: `<b>iPhone &amp; iPad (iOS / iPadOS) App:</b><br>1. Open this site in <b>Safari</b>.<br>2. Tap the <b>Share (↑)</b> button in the toolbar.<br>3. Scroll down and tap <b>Add to Home Screen</b> → <b>Add</b> for full-screen standalone app mode.<br>4. Native iOS Capacitor config is included via <code style="color:#38bdf8;">capacitor.config.json</code>.`
      };

      const renderInstallOsTab = (osKey) => {
        const body = document.getElementById('installOsGuideBody');
        document.querySelectorAll('#installOsTabs .cal-tab').forEach(b => {
          b.classList.toggle('active', b.dataset.ostab === osKey);
        });
        if (body) body.innerHTML = OS_INSTALL_GUIDES[osKey] || OS_INSTALL_GUIDES.windows;
      };

      const triggerNativePwaInstall = async () => {
        const stEl = document.getElementById('installPwaStatusText');
        if (deferredInstallPrompt) {
          deferredInstallPrompt.prompt();
          const choice = await deferredInstallPrompt.userChoice.catch(() => null);
          if (stEl && choice) stEl.textContent = choice.outcome === 'accepted' ? 'Installed to your OS!' : 'Install dismissed — try anytime.';
          deferredInstallPrompt = null;
          return true;
        }
        return false;
      };

      window.openInstallOsModal = () => {
        const detected = detectUserOsKey();
        const osNames = { windows: 'Windows', macos: 'macOS', linux: 'Linux', android: 'Android', ios: 'iOS / iPadOS' };
        const lbl = document.getElementById('installDetectedOsLabel');
        if (lbl) lbl.textContent = osNames[detected] || 'Desktop / Web';
        const nativeBtn = document.getElementById('btnNativePwaInstallNow');
        const stEl = document.getElementById('installPwaStatusText');
        if (nativeBtn) {
          nativeBtn.textContent = deferredInstallPrompt ? '⬇ Install App Now' : (detected === 'ios' ? '📱 Follow Safari Steps' : '⬇ Browser / OS Install Guide');
        }
        if (stEl) {
          stEl.textContent = deferredInstallPrompt
            ? 'Native OS App Installer Ready — click Install!'
            : 'Use browser Install App menu (⊕) or OS launcher / build below';
        }
        renderInstallOsTab(detected);
        if (installModal) installModal.classList.add('open');
      };

      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        if (btnInstall) btnInstall.style.display = 'inline-flex';
      });
      if (btnInstall) {
        btnInstall.addEventListener('click', async () => {
          const ran = await triggerNativePwaInstall();
          if (!ran) window.openInstallOsModal();
        });
      }
      document.getElementById('sideItemInstallApp')?.addEventListener('click', window.openInstallOsModal);
      document.getElementById('btnToolOpenInstallOs')?.addEventListener('click', window.openInstallOsModal);
      document.getElementById('btnCloseInstallOsModal')?.addEventListener('click', () => installModal?.classList.remove('open'));
      installModal?.addEventListener('click', (e) => { if (e.target === installModal) installModal.classList.remove('open'); });
      document.querySelectorAll('#installOsTabs .cal-tab').forEach(btn => {
        btn.addEventListener('click', () => renderInstallOsTab(btn.dataset.ostab || 'windows'));
      });
      document.getElementById('btnNativePwaInstallNow')?.addEventListener('click', async () => {
        const ran = await triggerNativePwaInstall();
        if (!ran) {
          const stEl = document.getElementById('installPwaStatusText');
          if (stEl) stEl.textContent = 'Tip: In Chrome/Edge click the ⊕ Install icon in the address bar (or Menu → Save & share → Install ChartPhisher).';
        }
      });

      const downloadLauncherFile = (filename, content, mime = 'text/plain') => {
        const blob = new Blob([content], { type: mime });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      };
      document.getElementById('btnDownloadWinShortcut')?.addEventListener('click', () => {
        const url = location.origin + '/';
        downloadLauncherFile('ChartPhisher.cmd', `@echo off\r\nstart "" msedge --app="${url}" 2>nul || start "" chrome --app="${url}" 2>nul || start "" "${url}"\r\n`);
      });
      document.getElementById('btnDownloadMacCommand')?.addEventListener('click', () => {
        const url = location.origin + '/';
        downloadLauncherFile('ChartPhisher.command', `#!/bin/bash\nif [ -d "/Applications/Google Chrome.app" ]; then\n  open -a "Google Chrome" --args --app="${url}"\nelse\n  open "${url}"\nfi\n`);
      });
      document.getElementById('btnDownloadLinuxDesktop')?.addEventListener('click', () => {
        const url = location.origin + '/';
        downloadLauncherFile('chartphisher.desktop', `[Desktop Entry]\nType=Application\nName=ChartPhisher Pro\nExec=google-chrome --app="${url}"\nIcon=web-browser\nCategories=Office;Finance;\nTerminal=false\n`);
      });

      // 2. Protected Invite-Only Pine Script Share Key (Server Vault + Source-Hidden Execution)
      const PINE_SCRIPTS_KEY = 'cp_saved_pine_scripts_v1';
      document.getElementById('btnSharePineInvite')?.addEventListener('click', async () => {
        const code = (typeof window.getActivePineExecCode === 'function')
          ? window.getActivePineExecCode()
          : (document.getElementById('pineScriptInput')?.value || '');
        const name = prompt('Invite-Only Script Title:', 'Protected Alpha Script');
        if (!name) return;
        const allowedUsers = prompt('Allowed emails/handles (comma-separated, leave blank for any key holder):', '') || '';
        const sourceHidden = true;
        let finalKey = '';
        try {
          const r = await fetch('/api/pine/invite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, code, allowedUsers, sourceHidden })
          });
          const d = await r.json().catch(() => null);
          if (r.ok && d && d.ok && d.key) finalKey = d.key;
        } catch {}
        if (!finalKey) {
          const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ name, code, inviteOnly: true, sourceHidden: true }))));
          finalKey = 'CP-INV:' + payload;
        }
        try { navigator.clipboard?.writeText(finalKey); } catch {}
        prompt('Share this Protected Invite-Only Key (source stays hidden):', finalKey);
      });
      document.getElementById('btnUnlockPineInvite')?.addEventListener('click', async () => {
        const key = (prompt('Paste Invite-Only Script Key (CP-SRV:... or CP-INV:...):') || '').trim();
        if (!key) return;
        let scriptRec = null;
        if (key.startsWith('CP-SRV:')) {
          const handle = prompt('Your invited email/handle (leave blank if open key):', '') || '';
          try {
            const tok = localStorage.getItem('cp_auth_token') || '';
            const r = await fetch('/api/pine/unlock', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(tok ? { 'x-auth-token': tok } : {})
              },
              body: JSON.stringify({ key, handle })
            });
            const d = await r.json().catch(() => null);
            if (!r.ok || !d || !d.ok) {
              alert((d && d.error) || 'Failed to verify server invite key.');
              return;
            }
            scriptRec = {
              name: d.name || 'Invited Script',
              code: d.code || '',
              serverKey: d.serverKey || '',
              serverExecuted: Boolean(d.serverExecuted),
              inviteOnly: true,
              sourceHidden: !!d.sourceHidden
            };
          } catch {
            alert('Unable to reach server invite vault.');
            return;
          }
        } else if (key.startsWith('CP-INV:')) {
          try {
            const decoded = JSON.parse(decodeURIComponent(escape(atob(key.slice(7).trim()))));
            scriptRec = { name: decoded.name || 'Invited Script', code: decoded.code || '', inviteOnly: true, sourceHidden: decoded.sourceHidden !== false };
          } catch {
            alert('Failed to decode invite key.');
            return;
          }
        } else {
          alert('Invalid invite key format (expected CP-SRV:... or CP-INV:...).');
          return;
        }

        const list = JSON.parse(localStorage.getItem(PINE_SCRIPTS_KEY) || '[]').filter(x => x.name !== scriptRec.name);
        list.push(scriptRec);
        localStorage.setItem(PINE_SCRIPTS_KEY, JSON.stringify(list));
        const inp = document.getElementById('pineScriptInput');
        if (inp) {
          if (scriptRec.sourceHidden) {
            window._cpProtectedPineCode = scriptRec.code || '';
            window._cpProtectedPineServerKey = scriptRec.serverKey || '';
            inp.dataset.sourceHidden = '1';
            inp.readOnly = true;
            inp.value = `// 🔒 Invite-Only Script: ${scriptRec.name}\n// Source code is protected by author.\n// Click "▶ Run on Chart" or "Pine Screener" to execute.`;
          } else {
            if (typeof window.clearProtectedPineLock === 'function') window.clearProtectedPineLock();
            inp.value = scriptRec.code;
          }
        }
        const sel = document.getElementById('pineSavedSelect');
        if (sel) {
          sel.innerHTML = `<option value="">Saved Scripts (${list.length})</option>` +
            list.map((s, idx) => `<option value="${idx}">${s.inviteOnly ? '🔒 ' : ''}${escapeAlertHtml(s.name)}</option>`).join('');
          sel.value = String(list.length - 1);
        }
        alert(`Invite-Only script "${scriptRec.name}" unlocked & ready to run!`);
      });

      // 3. Unlimited Pine Screener Scans inside #tvScreenerSection
      let pineScanCount = 0;
      document.getElementById('btnRunPineScreener')?.addEventListener('click', async () => {
        const mode = document.getElementById('scrPineFormulaSelect')?.value || 'editor';
        const btn = document.getElementById('btnRunPineScreener');
        const badge = document.getElementById('scrPineCountBadge');
        if (btn) btn.textContent = 'Scanning...';
        const editorCode = (typeof window.getActivePineExecCode === 'function')
          ? window.getActivePineExecCode()
          : (document.getElementById('pineScriptInput')?.value || '');

        const evalRow = async (row) => {
          let candles = app.datasets && app.datasets[row.sym];
          if (!candles || candles.length < 30) {
            try {
              if (typeof isBinanceCryptoSymbol === 'function' && isBinanceCryptoSymbol(row.sym)) {
                const r = await fetch(`/api/binance/klines?symbol=${encodeURIComponent(row.sym)}&interval=1h&limit=120`);
                if (r.ok) {
                  const raw = await r.json();
                  if (Array.isArray(raw)) candles = raw.map(k => [Math.floor(k[0]/1000), +k[1], +k[2], +k[3], +k[4], +k[5]]);
                }
              } else {
                const r = await fetch(`/api/yahoo/chart?symbol=${encodeURIComponent(row.sym)}&interval=1d&range=3mo`);
                const d = r.ok ? await r.json() : null;
                if (d && Array.isArray(d.candles)) candles = d.candles;
              }
              if (candles && candles.length) app.datasets[row.sym] = candles;
            } catch {}
          }
          return { sym: row.sym, candles: candles || [] };
        };

        if (Array.isArray(window.SCREENER_MASTER_LIST || SCREENER_MASTER_LIST)) {
          if (mode !== 'editor') {
            try {
              const sRes = await fetch('/api/screener/scan', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ formula: mode })
              });
              const sJson = sRes.ok ? await sRes.json() : null;
              if (sJson && sJson.ok && Array.isArray(sJson.rows)) {
                const sMap = new Map(sJson.rows.map(x => [x.sym, x]));
                SCREENER_MASTER_LIST.forEach(row => {
                  const hit = sMap.get(row.sym);
                  if (hit) {
                    if (Number.isFinite(Number(hit.rsi))) row.rsi = Number(hit.rsi);
                    if (Number.isFinite(Number(hit.atrPct))) row.atrPct = Number(hit.atrPct);
                    if (hit.signal) row.signal = hit.signal;
                    row.pineMatch = hit.pineMatch || row.pineMatch;
                  }
                });
              }
            } catch {}
          }

          const batchItems = await Promise.all(SCREENER_MASTER_LIST.map(evalRow));
          let results = [];
          if (window.computeWorkerClient && typeof window.computeWorkerClient.scanBatchAsync === 'function') {
            results = await window.computeWorkerClient.scanBatchAsync(batchItems, mode, editorCode);
          } else {
            results = batchItems.map(({ sym, candles }) => {
              if (!candles || candles.length < 22) return { sym, pineMatch: null };
              const n = candles.length - 1;
              if (mode === 'editor' && (typeof window.executePineV2 === 'function' || typeof executePineFormula === 'function')) {
                const out = (window.executePineV2 || executePineFormula)(editorCode, candles);
                const hasBuy = Array.isArray(out.buySignals) && (out.buySignals[n] || out.buySignals[n - 1] || out.buySignals[n - 2]);
                const hasSell = Array.isArray(out.sellSignals) && (out.sellSignals[n] || out.sellSignals[n - 1] || out.sellSignals[n - 2]);
                return { sym, pineMatch: hasBuy ? 'MATCH ▲' : (hasSell ? 'SELL ▼' : 'Scanned') };
              }
              return { sym, pineMatch: 'Scanned' };
            });
          }
          const resMap = new Map(results.map(r => [r.sym, r]));
          SCREENER_MASTER_LIST.forEach(row => {
            const hit = resMap.get(row.sym);
            if (hit) {
              if (hit.rsi !== null && hit.rsi !== undefined) row.rsi = hit.rsi;
              if (hit.atrPct !== null && hit.atrPct !== undefined) row.atrPct = hit.atrPct;
              if (hit.pineMatch) row.pineMatch = hit.pineMatch;
              else if (mode === 'rsi_bounce') row.pineMatch = row.rsi < 45 ? 'MATCH ▲' : 'No Match';
              else if (mode === 'ema_bull') row.pineMatch = row.chg > 0 ? 'MATCH ▲' : 'SELL ▼';
              else row.pineMatch = row.signal.includes('BUY') ? 'MATCH ▲' : 'No Match';
            }
          });
        }
        pineScanCount++;
        if (badge) badge.textContent = `Formula Scans: ${pineScanCount} (∞)`;
        if (btn) btn.textContent = '▶ Run Formula Scan';
        if (typeof renderLiveScreener === 'function') renderLiveScreener();
      });

      // 4. Unlimited Real-Time Market Data Subscriptions Hub + Fast 2s NSE Poll
      const DATA_SUBS_KEY = 'cp_market_subs_v1';
      let activeSubs = null;
      try { activeSubs = JSON.parse(localStorage.getItem(DATA_SUBS_KEY) || 'null'); } catch {}
      if (!Array.isArray(activeSubs)) {
        activeSubs = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', '^NSEI', 'RELIANCE.NS', 'TCS.NS', 'NVDA', 'AAPL'];
      }
      const saveSubs = () => { try { localStorage.setItem(DATA_SUBS_KEY, JSON.stringify(activeSubs)); } catch {} };
      const dhModal = document.getElementById('dataHubModal');
      const renderDataHub = () => {
        const cntEl = document.getElementById('dhSubCount');
        if (cntEl) cntEl.textContent = `${activeSubs.length} / ∞ Unlimited`;
        const footBtn = document.getElementById('btnFooterDataHub');
        if (footBtn) footBtn.textContent = `Feeds: ${activeSubs.length} • ∞`;
        const listEl = document.getElementById('dhSubsList');
        if (listEl) {
          listEl.innerHTML = activeSubs.map((s, idx) => {
            const q = (app.watchlistQuotes && app.watchlistQuotes[s]?.price) || (app.datasets[s]?.slice(-1)[0]?.[4]);
            return `<div class="ot-row"><span><b>${escapeAlertHtml(s)}</b> <span style="color:#10b981;font-size:10px;">● LIVE</span></span><span>${q ? Number(q).toFixed(2) : 'Polling...'}</span><button type="button" class="ot-mini-btn" data-delsub="${idx}" style="color:#f43f5e;">Unsub</button></div>`;
          }).join('');
          listEl.querySelectorAll('[data-delsub]').forEach(b => b.addEventListener('click', () => {
            activeSubs.splice(parseInt(b.dataset.delsub, 10), 1);
            saveSubs(); renderDataHub();
          }));
        }
      };
      window.openDataHubModal = () => {
        if (dhModal) {
          renderDataHub();
          dhModal.classList.add('open');
          pollActiveFeedSubscriptions();
        }
      };
      renderDataHub();
      document.getElementById('btnFooterDataHub')?.addEventListener('click', window.openDataHubModal);
      document.getElementById('btnCloseDataHubModal')?.addEventListener('click', () => dhModal.classList.remove('open'));
      document.getElementById('btnDhAddSym')?.addEventListener('click', () => {
        const inp = document.getElementById('dhAddSymInput');
        const sym = inp ? inp.value.trim().toUpperCase() : '';
        if (!sym) return;
        if (!activeSubs.includes(sym)) activeSubs.unshift(sym);
        if (inp) inp.value = '';
        saveSubs(); renderDataHub();
        pollActiveFeedSubscriptions();
      });

      // Unlimited Parallel Feed Poller across all subscriptions
      async function pollActiveFeedSubscriptions() {
        if (document.hidden || activeSubs.length === 0) return;
        const binSyms = [], yahooSyms = [];
        for (const s of activeSubs) {
          if (typeof isBinanceCryptoSymbol === 'function' && isBinanceCryptoSymbol(s)) binSyms.push(s);
          else yahooSyms.push(s);
        }
        try {
          if (binSyms.length > 0) {
            const br = await fetch('/api/binance/tickers').catch(() => null);
            if (br && br.ok) {
              const list = await br.json().catch(() => []);
              if (Array.isArray(list)) {
                const map = new Map(list.map(it => [it.symbol, it]));
                binSyms.forEach(s => {
                  const key = s.replace(/^BINANCE_(USDM|COINM):/i, '');
                  const hit = map.get(key);
                  if (hit && Number.isFinite(hit.price)) {
                    app.watchlistQuotes[s] = { price: hit.price, changePct: hit.changePct || 0 };
                    if (typeof evaluateAlertsForSymbol === 'function') {
                      evaluateAlertsForSymbol(s, [Math.floor(Date.now() / 1000), hit.price, hit.price, hit.price, hit.price, hit.volume || 0], false, null, false);
                    }
                  }
                });
              }
            }
          }
          if (yahooSyms.length > 0) {
            const chunks = [];
            for (let i = 0; i < yahooSyms.length; i += 100) chunks.push(yahooSyms.slice(i, i + 100));
            await Promise.all(chunks.map(async (chunk) => {
              const yr = await fetch(`/api/yahoo/quotes?symbols=${encodeURIComponent(chunk.join(','))}&live=1`).catch(() => null);
              if (yr && yr.ok) {
                const arr = await yr.json().catch(() => []);
                if (Array.isArray(arr)) {
                  arr.forEach(q => {
                    if (q && q.symbol && Number.isFinite(q.price)) {
                      app.watchlistQuotes[q.symbol] = { price: q.price, changePct: q.changePct || 0 };
                      if (typeof evaluateAlertsForSymbol === 'function') {
                        evaluateAlertsForSymbol(q.symbol, [Math.floor(Date.now() / 1000), q.price, q.price, q.price, q.price, q.volume || 0], false, null, false);
                      }
                    }
                  });
                }
              }
            }));
          }
          if (dhModal && dhModal.classList.contains('open')) renderDataHub();
        } catch {}
      }
      setInterval(pollActiveFeedSubscriptions, 5000);

      // Universal 1.5s Real-Time Ticker Poll Loop for all non-Binance active charts (Spot Gold/Silver, Forex, Futures, Stocks, Indices)
      setInterval(async () => {
        if (app.mode !== 'market' || (app.replay && app.replay.active)) return;
        const reqChartIdx = app.activeChartIndex;
        const ch = app.charts[reqChartIdx];
        if (!ch || !ch.symbol) return;
        const reqSym = ch.symbol;
        const reqTf = ch.timeframe;
        if (typeof isBinanceCryptoSymbol === 'function' && isBinanceCryptoSymbol(reqSym)) return;
        if (typeof isMultiExchangeSymbol === 'function' && isMultiExchangeSymbol(reqSym)) return;
        try {
          const r = await fetch(`/api/yahoo/quotes?symbols=${encodeURIComponent(reqSym)}&live=1`);
          if (!r.ok) return;
          const arr = await r.json();
          if (app.mode !== 'market' || (app.replay && app.replay.active) || app.activeChartIndex !== reqChartIdx) return;
          const curCh = app.charts[reqChartIdx];
          if (!curCh || curCh.symbol !== reqSym || curCh.timeframe !== reqTf) return;
          const q = Array.isArray(arr) && arr[0];
          if (q && (!q.symbol || q.symbol === reqSym) && Number.isFinite(q.price) && q.price > 0 && curCh.candles && curCh.candles.length) {
            let last = curCh.candles[curCh.candles.length - 1];
            const pxChanged = Math.abs(q.price - last[4]) > 1e-6;
            if (!pxChanged) {
              app.watchlistQuotes[reqSym] = { price: q.price, changePct: q.changePct };
              return;
            }
            if (curCh.tickBarsMode && curCh.tickBarsCount > 0) {
              curCh._curBarTickCount = (curCh._curBarTickCount || 0) + 1;
              const rawTs = Math.floor(Date.now() / 1000);
              if (curCh._curBarTickCount > Math.max(1, Math.round(curCh.tickBarsCount / 20))) {
                const nextTs = Math.max(last[0] + 1, rawTs);
                const newBar = [nextTs, last[4], Math.max(last[4], q.price), Math.min(last[4], q.price), q.price, 0];
                curCh.candles.push(newBar);
                if (curCh.candles.length > 35000) curCh.candles.shift();
                curCh._curBarTickCount = 1;
                last = newBar;
              } else {
                last[4] = q.price;
                last[2] = Math.max(last[2], q.price);
                last[3] = Math.min(last[3], q.price);
              }
            } else {
              const tfMins = Number(curCh.timeframe) || 1;
              const stepSec = Math.max(1, Math.round(tfMins * 60));
              const nowBucket = Math.floor(Date.now() / 1000 / stepSec) * stepSec;
              const barGap = nowBucket - last[0];
              const allowNewBar = tfMins < 1440 && nowBucket > last[0] && barGap <= Math.max(stepSec * 6, 900);
              if (allowNewBar) {
                const openPx = last[4];
                const newBar = [nowBucket, openPx, Math.max(openPx, q.price), Math.min(openPx, q.price), q.price, 0];
                curCh.candles.push(newBar);
                if (curCh.candles.length > 35000) curCh.candles.shift();
                last = newBar;
              } else if (nowBucket <= last[0]) {
                last[4] = q.price;
                last[2] = Math.max(last[2], q.price);
                last[3] = Math.min(last[3], q.price);
              }
            }
            app.watchlistQuotes[reqSym] = { price: q.price, changePct: q.changePct };
            if (typeof updateMarketTopbar === 'function') updateMarketTopbar(reqSym, last);
            if (typeof evaluateAlertsForSymbol === 'function') evaluateAlertsForSymbol(reqSym, last, false, null, false);
            curCh.render();
          }
        } catch {}
      }, 1500);
    })();

    // Legal, Compliance & Policy Modal + Direct Route Support (Razorpay Verification)
    (function initLegalPolicyNavigation() {
      const legalModal = document.getElementById('legalPolicyModal');
      const closeBtn = document.getElementById('btnCloseLegalPolicyModal');
      const titleEl = document.getElementById('legalPolicyModalTitle');
      const titles = {
        about: 'About Us — ChartPhisher',
        contact: 'Contact Us — ChartPhisher',
        terms: 'Terms & Conditions — ChartPhisher',
        privacy: 'Privacy Policy — ChartPhisher',
        refund: 'Refund & Cancellation Policy — ChartPhisher'
      };
      function showPolicyTab(tabKey) {
        const key = titles[tabKey] ? tabKey : 'contact';
        if (titleEl) titleEl.textContent = titles[key];
        document.querySelectorAll('#legalPolicyTabs [data-policy-tab]').forEach((b) => {
          b.classList.toggle('primary', b.getAttribute('data-policy-tab') === key);
        });
        document.querySelectorAll('#legalPolicyModal [data-policy-panel]').forEach((p) => {
          p.style.display = p.getAttribute('data-policy-panel') === key ? 'block' : 'none';
        });
      }
      function openLegalPolicyModal(tabKey) {
        showPolicyTab(tabKey);
        if (legalModal) legalModal.classList.add('open');
      }
      window.openLegalPolicyModal = openLegalPolicyModal;

      document.querySelectorAll('#legalPolicyTabs [data-policy-tab]').forEach((btn) => {
        btn.addEventListener('click', () => showPolicyTab(btn.getAttribute('data-policy-tab')));
      });
      document.addEventListener('click', (e) => {
        const policyEl = e.target.closest && e.target.closest('[data-open-policy]');
        if (policyEl) {
          e.preventDefault();
          const key = policyEl.getAttribute('data-open-policy');
          openLegalPolicyModal(key);
          return;
        }
        const pricingEl = e.target.closest && e.target.closest('[data-open-pricing]');
        if (pricingEl) {
          e.preventDefault();
          if (typeof openAuthModal === 'function') openAuthModal();
          else document.getElementById('btnOpenAuthModal')?.click();
        }
      });
      if (closeBtn && legalModal) closeBtn.addEventListener('click', () => legalModal.classList.remove('open'));
      if (legalModal) legalModal.addEventListener('click', (e) => { if (e.target === legalModal) legalModal.classList.remove('open'); });

      const pathLower = (window.location.pathname || '').toLowerCase();
      const qsPolicy = new URLSearchParams(window.location.search || '').get('policy');
      if (qsPolicy) openLegalPolicyModal(qsPolicy.toLowerCase());
      else if (pathLower.includes('about')) openLegalPolicyModal('about');
      else if (pathLower.includes('contact')) openLegalPolicyModal('contact');
      else if (pathLower.includes('term')) openLegalPolicyModal('terms');
      else if (pathLower.includes('privacy')) openLegalPolicyModal('privacy');
      else if (pathLower.includes('refund') || pathLower.includes('cancel')) openLegalPolicyModal('refund');
      else if (pathLower === '/pricing') {
        setTimeout(() => {
          if (typeof openAuthModal === 'function') openAuthModal();
          else document.getElementById('btnOpenAuthModal')?.click();
        }, 120);
      }
    })();
