    // ========================================================
    // FEATURE #3: TEMPLATES & AUTO-SAVE BACKUP CONTROLLER
    // ========================================================
    const TEMPLATES_STORAGE_KEY = 'chartphisher_templates_v1';
    const PRESET_TEMPLATES = [
      {
        id: 'preset_scalp',
        name: 'Scalping Setup (EMA 9/21 + VWAP)',
        builtin: true,
        timeframe: 5,
        chartType: 'candles',
        indicators: { ema9: true, ema21: true, vwap: true, volume: true, ohlc: true, crosshair: true }
      },
      {
        id: 'preset_swing',
        name: 'Swing Trend (SMA 20/50 + EMA 200 + RSI)',
        builtin: true,
        timeframe: 60,
        chartType: 'candles',
        indicators: { sma20: true, sma50: true, ema200: true, rsi: true, ohlc: true, crosshair: true }
      },
      {
        id: 'preset_smc',
        name: 'Institutional SMC + SuperTrend + MACD',
        builtin: true,
        timeframe: 15,
        chartType: 'candles',
        indicators: { smc: true, supertrend: true, macd: true, ohlc: true, crosshair: true }
      }
    ];

    function loadUserTemplates() {
      try {
        const arr = JSON.parse(localStorage.getItem(TEMPLATES_STORAGE_KEY) || '[]');
        return Array.isArray(arr) ? arr : [];
      } catch (e) { return []; }
    }

    function saveUserTemplates(list) {
      try { localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
      scheduleCloudWorkspaceSync();
    }

    function mergeSavedTemplates(remoteArr) {
      const cur = loadUserTemplates();
      const map = new Map();
      cur.forEach(t => map.set(t.id, t));
      remoteArr.forEach(t => { if (t && t.id && !t.builtin) map.set(t.id, t); });
      saveUserTemplates([...map.values()]);
    }

    let cloudSyncTimer = null;
    function scheduleCloudWorkspaceSync() {
      if (!currentAuthToken) return;
      clearTimeout(cloudSyncTimer);
      cloudSyncTimer = setTimeout(async () => {
        try {
          await fetch('/api/auth/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              token: currentAuthToken,
              watchlist: (typeof app !== 'undefined' && Array.isArray(app.watchlist)) ? app.watchlist : [],
              journal: (typeof tradeJournalData !== 'undefined' && Array.isArray(tradeJournalData)) ? tradeJournalData : [],
              drawingsBySymbol: (typeof app !== 'undefined' && app.drawingsBySymbol) ? app.drawingsBySymbol : {},
              chartTemplates: loadUserTemplates()
            })
          });
        } catch (e) {}
      }, 1500);
    }

    function applyChartTemplate(tmpl) {
      const chart = app.charts[app.activeChartIndex] || app.charts[0];
      if (!chart || !tmpl) return;
      if (tmpl.chartType) chart.chartType = tmpl.chartType;
      if (tmpl.scaleMode) chart.scaleMode = tmpl.scaleMode;
      if (tmpl.indicators) {
        chart.indicators = { ...chart.indicators, ...tmpl.indicators };
      }
      if (tmpl.indConfig) {
        chart.indConfig = { ...chart.indConfig, ...tmpl.indConfig };
      }
      if (tmpl.timeframe && tmpl.timeframe !== chart.timeframe) {
        chart.setTimeframe(tmpl.timeframe);
      } else {
        chart.render();
      }
      if (typeof saveUserProfile === 'function') saveUserProfile();
      if (typeof showBrokerToast === 'function') showBrokerToast('Applied template: ' + tmpl.name);
      document.getElementById('templatesModal')?.classList.remove('open');
    }

    function renderTemplatesModal() {
      const listEl = document.getElementById('templatesListWrap');
      const sumEl = document.getElementById('tmplDrawingsSummary');
      if (sumEl && typeof app !== 'undefined') {
        const bySym = app.drawingsBySymbol || {};
        const syms = Object.keys(bySym).filter(k => Array.isArray(bySym[k]) && bySym[k].length > 0);
        const totalD = syms.reduce((acc, k) => acc + bySym[k].length, 0);
        sumEl.textContent = `${totalD} drawing${totalD === 1 ? '' : 's'} auto-saved across ${syms.length} symbol${syms.length === 1 ? '' : 's'}`;
      }
      if (!listEl) return;
      const all = [...PRESET_TEMPLATES, ...loadUserTemplates()];
      listEl.innerHTML = all.map(t => {
        const activeInds = Object.entries(t.indicators || {}).filter(([k, v]) => v && k !== 'ohlc' && k !== 'crosshair').map(([k]) => k.toUpperCase()).slice(0, 5);
        return `
          <div class="cp-tmpl-row">
            <div>
              <div style="font-size:13px;font-weight:700;color:#f8fafc;">${escapeAlertHtml(t.name)}</div>
              <div style="font-size:11px;color:#64748b;margin-top:2px;">${t.builtin ? 'Preset' : 'Saved'} • TF: ${escapeAlertHtml(t.timeframe || 15)}m • ${escapeAlertHtml(activeInds.join(', ') || 'Clean Price')}</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="tv-btn primary" data-apply-tmpl="${escapeAlertHtml(t.id)}" style="font-size:11px;padding:4px 10px;">Apply</button>
              ${t.builtin ? '' : `<button type="button" class="tv-btn" data-del-tmpl="${escapeAlertHtml(t.id)}" style="font-size:11px;padding:4px 8px;color:#f87171;">✕</button>`}
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-apply-tmpl]').forEach(btn => {
        btn.addEventListener('click', () => {
          const found = all.find(x => x.id === btn.dataset.applyTmpl);
          if (found) applyChartTemplate(found);
        });
      });
      listEl.querySelectorAll('[data-del-tmpl]').forEach(btn => {
        btn.addEventListener('click', () => {
          const next = loadUserTemplates().filter(x => x.id !== btn.dataset.delTmpl);
          saveUserTemplates(next);
          renderTemplatesModal();
        });
      });
    }

    const tmplModal = document.getElementById('templatesModal');
    document.getElementById('btnCloseTemplatesModal')?.addEventListener('click', () => tmplModal?.classList.remove('open'));
    tmplModal?.addEventListener('click', (e) => { if (e.target === tmplModal) tmplModal.classList.remove('open'); });

    document.getElementById('btnSaveCurrentTemplate')?.addEventListener('click', () => {
      const inp = document.getElementById('tmplNameInput');
      const name = (inp ? inp.value.trim() : '') || ('Custom Setup ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      const chart = app.charts[app.activeChartIndex] || app.charts[0];
      if (!chart) return;
      const list = loadUserTemplates();
      list.unshift({
        id: 'u_' + Date.now(),
        name,
        builtin: false,
        timeframe: chart.timeframe,
        chartType: chart.chartType,
        scaleMode: chart.scaleMode,
        indicators: { ...chart.indicators },
        indConfig: { ...chart.indConfig }
      });
      saveUserTemplates(list);
      if (inp) inp.value = '';
      renderTemplatesModal();
    });

    document.getElementById('btnExportWorkspaceJson')?.addEventListener('click', () => {
      const payload = {
        exportedAt: new Date().toISOString(),
        drawingsBySymbol: app.drawingsBySymbol || {},
        chartTemplates: loadUserTemplates(),
        watchlist: app.watchlist || []
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ChartPhisher_Workspace_Backup_' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('inputImportWorkspaceJson')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (parsed.drawingsBySymbol && typeof parsed.drawingsBySymbol === 'object') {
          app.drawingsBySymbol = { ...(app.drawingsBySymbol || {}), ...parsed.drawingsBySymbol };
          localStorage.setItem(DRAWINGS_STORAGE_KEY, JSON.stringify(app.drawingsBySymbol));
          app.charts.forEach(c => { if (c && c.symbol) { loadDrawingsForChart(c); c.render(); } });
        }
        if (Array.isArray(parsed.chartTemplates)) mergeSavedTemplates(parsed.chartTemplates);
        renderTemplatesModal();
      } catch (err) {
        alert('Invalid backup JSON file.');
      }
      e.target.value = '';
    });

    // Feature #7: Copy Shareable Chart Link (?share=...) + Watermarked PNG Snapshot Trigger
    document.getElementById('btnCopyShareChartLink')?.addEventListener('click', async () => {
      const ch = app.charts[app.activeChartIndex] || app.charts[0];
      if (!ch || !ch.symbol) return;
      const payload = {
        v: 1,
        sym: ch.symbol,
        tf: ch.timeframe,
        ct: ch.chartType,
        sm: ch.scaleMode,
        inds: ch.indicators || {},
        cfg: ch.indConfig || {},
        drawings: (ch.drawings || []).slice(0, 40)
      };
      const rawJson = JSON.stringify(payload);
      const b64 = btoa(unescape(encodeURIComponent(rawJson))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const url = `${window.location.origin}${window.location.pathname}?share=${b64}`;
      try {
        await navigator.clipboard.writeText(url);
        if (typeof showBrokerToast === 'function') showBrokerToast('Shareable chart link copied!');
      } catch {
        window.prompt('Copy shareable chart link:', url);
      }
    });

    document.getElementById('btnShareWatermarkPng')?.addEventListener('click', () => {
      document.getElementById('templatesModal')?.classList.remove('open');
      document.getElementById('btnScreenshot')?.click();
    });


    // ========================================================
    // FEATURE #8: TELEGRAM & DISCORD WEBHOOK ALERTS CONTROLLER
    // ========================================================
    const ALERT_WEBHOOKS_KEY = 'chartphisher_alert_webhooks';
    let serverAlertCaps = { emailConfigured: false, telegramBotConfigured: false, telegramBotUsername: '', discordConfigured: false };
    let tgPairPollTimer = null;

    function loadAlertWebhooks() {
      try {
        return JSON.parse(localStorage.getItem(ALERT_WEBHOOKS_KEY) || '{}') || {};
      } catch (e) { return {}; }
    }

    function persistAlertWebhooks(cfg) {
      try { localStorage.setItem(ALERT_WEBHOOKS_KEY, JSON.stringify(cfg)); } catch (e) {}
      return cfg;
    }

    function syncOneClickAlertUI() {
      const cfg = loadAlertWebhooks();
      const pushBtn = document.getElementById('btnEnableBrowserPush');
      const pushSub = document.getElementById('ocPushSub');
      const pushBadge = document.getElementById('ocPushBadge');
      const hasPush = ('Notification' in window) && Notification.permission === 'granted';
      if (pushBtn) pushBtn.classList.toggle('connected', hasPush);
      if (pushSub) pushSub.textContent = hasPush ? 'Desktop & mobile popup active' : '1-tap instant browser alert';
      if (pushBadge) pushBadge.textContent = hasPush ? '✓ Active' : 'Enable';

      const emailBtn = document.getElementById('btnOneClickEmail');
      const emailSub = document.getElementById('ocEmailSub');
      const emailBadge = document.getElementById('ocEmailBadge');
      const authEmail = (typeof currentAuthUser !== 'undefined' && currentAuthUser && currentAuthUser.email) ? currentAuthUser.email : '';
      const activeEmail = cfg.emailTo || authEmail || '';
      const hasEmail = Boolean(cfg.emailTo);
      if (emailBtn) emailBtn.classList.toggle('connected', hasEmail);
      if (emailSub) emailSub.textContent = activeEmail ? activeEmail : 'Sign in with Google (1 click)';
      if (emailBadge) emailBadge.textContent = hasEmail ? '✓ Linked' : (authEmail ? '1-Click' : 'Sign In');

      const tgBtn = document.getElementById('btnOneClickTelegram');
      const tgSub = document.getElementById('ocTgSub');
      const tgBadge = document.getElementById('ocTgBadge');
      const hasTg = Boolean((cfg.telegramChatId && (cfg.useManagedTelegram || cfg.telegramBotToken)));
      if (tgBtn) tgBtn.classList.toggle('connected', hasTg);
      if (tgSub) tgSub.textContent = hasTg ? (cfg.telegramLabel || `Chat ${cfg.telegramChatId}`) : (serverAlertCaps.telegramBotConfigured ? `@${serverAlertCaps.telegramBotUsername || 'Bot'} • tap Start` : '1-click pair or smart paste');
      if (tgBadge) tgBadge.textContent = hasTg ? '✓ Paired' : 'Connect';

      const dcBtn = document.getElementById('btnOneClickDiscord');
      const dcSub = document.getElementById('ocDcSub');
      const dcBadge = document.getElementById('ocDcBadge');
      const hasDc = Boolean(cfg.discordWebhookUrl || cfg.useManagedDiscord);
      if (dcBtn) dcBtn.classList.toggle('connected', hasDc);
      if (dcSub) dcSub.textContent = hasDc ? (cfg.useManagedDiscord ? 'Server Discord channel linked' : 'Custom webhook connected') : (serverAlertCaps.discordConfigured ? '1-click default Discord link' : '1-click Smart Clipboard paste');
      if (dcBadge) dcBadge.textContent = hasDc ? '✓ Linked' : (serverAlertCaps.discordConfigured ? '1-Click' : 'Paste');
    }

    async function refreshAlertCapabilities() {
      try {
        const res = await fetch('/api/alerts/capabilities');
        if (res.ok) {
          const d = await res.json();
          if (d && d.ok) serverAlertCaps = d;
        }
      } catch {}
      syncOneClickAlertUI();
    }

    function populateWebhookInputs() {
      const cfg = loadAlertWebhooks();
      const authEmail = (typeof currentAuthUser !== 'undefined' && currentAuthUser && currentAuthUser.email) ? currentAuthUser.email : '';
      const eInp = document.getElementById('whAlertEmail');
      const d = document.getElementById('whDiscordUrl');
      const t = document.getElementById('whTelegramToken');
      const c = document.getElementById('whTelegramChatId');
      if (eInp) eInp.value = cfg.emailTo || authEmail || '';
      if (d) d.value = cfg.discordWebhookUrl || '';
      if (t) t.value = cfg.telegramBotToken || '';
      if (c) c.value = cfg.telegramChatId || '';
      syncOneClickAlertUI();
    }

    function saveWebhookInputs() {
      const prev = loadAlertWebhooks();
      const cfg = {
        ...prev,
        emailTo: (document.getElementById('whAlertEmail')?.value || '').trim(),
        discordWebhookUrl: (document.getElementById('whDiscordUrl')?.value || '').trim(),
        telegramBotToken: (document.getElementById('whTelegramToken')?.value || '').trim(),
        telegramChatId: (document.getElementById('whTelegramChatId')?.value || '').trim()
      };
      if (cfg.discordWebhookUrl) cfg.useManagedDiscord = false;
      if (cfg.telegramBotToken) cfg.useManagedTelegram = false;
      persistAlertWebhooks(cfg);
      syncOneClickAlertUI();
      return cfg;
    }

    async function dispatchAlertWebhook(title, message, explicitCfg = null) {
      const cfg = explicitCfg || loadAlertWebhooks();
      const hasAny = cfg.discordWebhookUrl || cfg.useManagedDiscord || (cfg.telegramChatId && (cfg.telegramBotToken || cfg.useManagedTelegram)) || cfg.emailTo;
      if (!hasAny) return { ok: false, skipped: true };
      try {
        const res = await fetch('/api/alerts/webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...cfg, title, message })
        });
        return await res.json();
      } catch (err) {
        return { ok: false, error: err.message };
      }
    }

    document.getElementById('btnToggleManualWh')?.addEventListener('click', () => {
      document.getElementById('whManualFields')?.classList.toggle('open');
    });

    document.getElementById('btnEnableBrowserPush')?.addEventListener('click', async () => {
      const st = document.getElementById('whStatusText');
      if (!('Notification' in window)) {
        if (st) { st.style.color = '#f87171'; st.textContent = 'Browser notifications not supported.'; }
        return;
      }
      const perm = await Notification.requestPermission();
      syncOneClickAlertUI();
      if (st) {
        st.style.color = perm === 'granted' ? '#34d399' : '#fbbf24';
        st.textContent = perm === 'granted' ? '✓ 1-Click Browser Push enabled!' : `Permission: ${perm}`;
      }
    });

    document.getElementById('btnOneClickEmail')?.addEventListener('click', () => {
      const st = document.getElementById('whStatusText');
      const authEmail = (typeof currentAuthUser !== 'undefined' && currentAuthUser && currentAuthUser.email) ? currentAuthUser.email : '';
      const typedEmail = (document.getElementById('whAlertEmail')?.value || '').trim();
      const targetEmail = authEmail || typedEmail;
      if (!targetEmail) {
        if (typeof openAuthModal === 'function') openAuthModal();
        else document.getElementById('btnOpenAuthModal')?.click();
        if (st) { st.style.color = '#38bdf8'; st.textContent = 'Sign in with Google once to link email automatically.'; }
        return;
      }
      const cfg = { ...loadAlertWebhooks(), emailTo: targetEmail };
      persistAlertWebhooks(cfg);
      const eInp = document.getElementById('whAlertEmail');
      if (eInp) eInp.value = targetEmail;
      syncOneClickAlertUI();
      if (st) { st.style.color = '#34d399'; st.textContent = `✓ Email alerts linked to ${targetEmail}`; }
    });

    document.getElementById('btnOneClickTelegram')?.addEventListener('click', async () => {
      const st = document.getElementById('whStatusText');
      if (tgPairPollTimer) { clearInterval(tgPairPollTimer); tgPairPollTimer = null; }
      if (st) { st.style.color = '#38bdf8'; st.textContent = 'Starting 1-click Telegram connect...'; }
      try {
        const res = await fetch('/api/alerts/telegram/pair');
        const data = await res.json();
        if (data && data.ok && data.deepLink) {
          window.open(data.deepLink, '_blank', 'noopener');
          if (st) { st.style.color = '#fbbf24'; st.textContent = `Tap START in Telegram (@${data.botUsername})... waiting for pair`; }
          let tries = 0;
          tgPairPollTimer = setInterval(async () => {
            tries++;
            if (tries > 30) {
              clearInterval(tgPairPollTimer); tgPairPollTimer = null;
              if (st) { st.style.color = '#94a3b8'; st.textContent = 'Telegram pair timed out — click Connect again after tapping Start.'; }
              return;
            }
            try {
              const pRes = await fetch('/api/alerts/telegram/poll?code=' + encodeURIComponent(data.code));
              const pData = await pRes.json();
              if (pData && pData.ok && pData.connected && pData.chatId) {
                clearInterval(tgPairPollTimer); tgPairPollTimer = null;
                const cfg = {
                  ...loadAlertWebhooks(),
                  telegramChatId: pData.chatId,
                  telegramLabel: pData.label || pData.chatId,
                  useManagedTelegram: true
                };
                persistAlertWebhooks(cfg);
                populateWebhookInputs();
                if (st) { st.style.color = '#34d399'; st.textContent = `✓ Telegram connected (${cfg.telegramLabel}) — zero typing!`; }
              }
            } catch {}
          }, 2000);
          return;
        }
        // Fallback when global TELEGRAM_BOT_TOKEN is not in .env: auto-paste token or auto-detect chat ID
        let clipText = '';
        if (navigator.clipboard && navigator.clipboard.readText) {
          try { clipText = (await navigator.clipboard.readText()).trim(); } catch {}
        }
        if (/^\d{6,}:[A-Za-z0-9_-]{20,}$/.test(clipText)) {
          const tInp = document.getElementById('whTelegramToken');
          if (tInp) tInp.value = clipText;
          const dRes = await fetch('/api/alerts/telegram/detect', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ telegramBotToken: clipText })
          });
          const dData = await dRes.json();
          if (dData && dData.ok && dData.chatId) {
            const cfg = { ...loadAlertWebhooks(), telegramBotToken: clipText, telegramChatId: dData.chatId, telegramLabel: dData.label, useManagedTelegram: false };
            persistAlertWebhooks(cfg);
            populateWebhookInputs();
            if (st) { st.style.color = '#34d399'; st.textContent = `✓ Auto-paired Telegram bot & Chat (${dData.label})!`; }
            return;
          }
        }
        document.getElementById('whManualFields')?.classList.add('open');
        if (st) { st.style.color = '#fbbf24'; st.textContent = data.error || 'Set TELEGRAM_BOT_TOKEN in .env for global 1-click Start, or paste token.'; }
      } catch (err) {
        if (st) { st.style.color = '#f87171'; st.textContent = err.message; }
      }
    });

    document.getElementById('btnOneClickDiscord')?.addEventListener('click', async () => {
      const st = document.getElementById('whStatusText');
      if (serverAlertCaps.discordConfigured) {
        const cfg = { ...loadAlertWebhooks(), useManagedDiscord: true };
        persistAlertWebhooks(cfg);
        syncOneClickAlertUI();
        if (st) { st.style.color = '#34d399'; st.textContent = '✓ Discord alerts connected in 1 click!'; }
        return;
      }
      let clipText = '';
      if (navigator.clipboard && navigator.clipboard.readText) {
        try { clipText = (await navigator.clipboard.readText()).trim(); } catch {}
      }
      if (/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//i.test(clipText)) {
        const cfg = { ...loadAlertWebhooks(), discordWebhookUrl: clipText, useManagedDiscord: false };
        persistAlertWebhooks(cfg);
        populateWebhookInputs();
        if (st) { st.style.color = '#34d399'; st.textContent = '✓ Discord Webhook pasted & saved automatically!'; }
        return;
      }
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clipText)) {
        const cfg = { ...loadAlertWebhooks(), emailTo: clipText };
        persistAlertWebhooks(cfg);
        populateWebhookInputs();
        if (st) { st.style.color = '#34d399'; st.textContent = `✓ Email (${clipText}) auto-pasted & saved!`; }
        return;
      }
      document.getElementById('whManualFields')?.classList.add('open');
      if (st) { st.style.color = '#fbbf24'; st.textContent = 'Copy a Discord Webhook URL first & click again, or paste in Manual Setup.'; }
    });

    document.getElementById('btnAutoDetectChatId')?.addEventListener('click', async () => {
      const st = document.getElementById('whStatusText');
      const token = (document.getElementById('whTelegramToken')?.value || '').trim();
      if (st) { st.style.color = '#94a3b8'; st.textContent = 'Detecting Telegram Chat ID...'; }
      try {
        const r = await fetch('/api/alerts/telegram/detect', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ telegramBotToken: token })
        });
        const d = await r.json();
        if (r.ok && d.ok && d.chatId) {
          const cInp = document.getElementById('whTelegramChatId');
          if (cInp) cInp.value = d.chatId;
          saveWebhookInputs();
          if (st) { st.style.color = '#34d399'; st.textContent = `✓ Auto-detected Chat ID (${d.label})`; }
        } else {
          if (st) { st.style.color = '#f87171'; st.textContent = d.error || 'Could not detect Chat ID'; }
        }
      } catch (err) {
        if (st) { st.style.color = '#f87171'; st.textContent = err.message; }
      }
    });

    document.getElementById('btnTestEmail')?.addEventListener('click', async () => {
      const cfg = saveWebhookInputs();
      const st = document.getElementById('whStatusText');
      if (!cfg.emailTo) {
        if (st) { st.style.color = '#f87171'; st.textContent = 'Click Google Email above (or enter email in Manual Setup).'; }
        return;
      }
      if (st) { st.style.color = '#94a3b8'; st.textContent = 'Sending test email...'; }
      try {
        const r = await fetch('/api/alerts/email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: cfg.emailTo, title: 'ChartPhisher Test Email Alert', message: 'Your email price alert relay is configured.' })
        });
        const resp = await r.json();
        if (st) {
          st.style.color = (r.ok && resp.ok) ? '#34d399' : '#f87171';
          st.textContent = (r.ok && resp.ok) ? `✓ Email sent to ${cfg.emailTo}` : (resp.error || 'Email relay not configured');
        }
      } catch (err) {
        if (st) { st.style.color = '#f87171'; st.textContent = err.message; }
      }
    });

    document.getElementById('btnToggleWebhookPanel')?.addEventListener('click', () => {
      const panel = document.getElementById('alertWebhookPanel');
      if (!panel) return;
      populateWebhookInputs();
      panel.classList.toggle('open');
      if (panel.classList.contains('open')) refreshAlertCapabilities();
    });

    document.getElementById('btnSaveWebhooks')?.addEventListener('click', () => {
      saveWebhookInputs();
      const st = document.getElementById('whStatusText');
      if (st) { st.style.color = '#34d399'; st.textContent = '✓ Webhook settings saved'; }
    });

    document.getElementById('btnTestWebhook')?.addEventListener('click', async () => {
      const cfg = saveWebhookInputs();
      const st = document.getElementById('whStatusText');
      if (st) { st.style.color = '#94a3b8'; st.textContent = 'Sending test alert...'; }
      const resp = await dispatchAlertWebhook('ChartPhisher Test Alert', 'Your Telegram/Discord live price alert relay is connected!', cfg);
      if (st) {
        if (resp && resp.ok) {
          st.style.color = '#34d399';
          st.textContent = '✓ Sent via: ' + (resp.sent || []).join(', ');
        } else {
          st.style.color = '#f87171';
          st.textContent = resp.error || 'Connect at least 1 channel above first';
        }
      }
    });


    // ========================================================
    // NIFTY-STYLE CRYPTO SUMMARY CARD CONTROLLER
    // ========================================================
    const TV_MAJOR_CRYPTO = [
      { sym: 'BTCUSDT', name: 'Bitcoin', ticker: 'BTCUSDT', unit: 'USDT', icon: '₿', color: '#f7931a', textCol: '#0b0e14' },
      { sym: 'ETHUSDT', name: 'Ethereum', ticker: 'ETHUSDT', unit: 'USDT', icon: 'Ξ', color: '#627eea', textCol: '#ffffff' },
      { sym: 'SOLUSDT', name: 'Solana', ticker: 'SOLUSDT', unit: 'USDT', icon: 'S', color: '#14f195', textCol: '#0b0e14' },
      { sym: 'BNBUSDT', name: 'BNB', ticker: 'BNBUSDT', unit: 'USDT', icon: 'B', color: '#f3ba2f', textCol: '#0b0e14' },
      { sym: 'XRPUSDT', name: 'XRP', ticker: 'XRPUSDT', unit: 'USDT', icon: 'X', color: '#0ea5e9', textCol: '#ffffff' },
      { sym: 'DOGEUSDT', name: 'Dogecoin', ticker: 'DOGEUSDT', unit: 'USDT', icon: 'D', color: '#c2a633', textCol: '#0b0e14' }
    ];

    let tvActiveCryptoSym = 'BTCUSDT';
    let tvActiveCryptoRange = '1m';
    let tvActiveCryptoInterval = '4h';
    let tvActiveCryptoLimit = 180;
    let tvCryptoHoverIdx = -1;
    const tvCryptoSeriesCache = {};

    function drawTvCryptoSummaryCanvas(candles) {
      const canvas = document.getElementById('tvCryptoSummaryCanvas');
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
      const isUp = lastClose >= firstClose;
      const lineCol = isUp ? '#089981' : '#f23645';

      // Right axis ticks (exact Nifty UI)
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
        ctx.fillText(formatPrice(val, tvActiveCryptoSym), padL + plotW + 8, y);
      }

      // Bottom time axis labels (edge-safe alignment so first/last labels never clip)
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#787b86';
      const tickCount = 6;
      for (let i = 0; i < tickCount; i++) {
        const ci = Math.min(candles.length - 1, Math.round((i / (tickCount - 1)) * (candles.length - 1)));
        const d = new Date(candles[ci][0] * 1000);
        const lbl = tvActiveCryptoRange === '1w'
          ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
          : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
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
      if (tvCryptoHoverIdx >= 0 && tvCryptoHoverIdx < candles.length) {
        const hc = candles[tvCryptoHoverIdx];
        const hx = Math.round(xAt(tvCryptoHoverIdx)) + 0.5;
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
        const tipTxt = `${formatPrice(hc[4], tvActiveCryptoSym)} • ${dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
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

    let majorCryptoTickersFetched = false;
    async function ensureMajorCryptoQuotes() {
      if (majorCryptoTickersFetched) return;
      majorCryptoTickersFetched = true;
      try {
        const r = await fetch('/api/binance/tickers');
        if (!r.ok) return;
        const arr = await r.json();
        if (!Array.isArray(arr)) return;
        const want = new Set(TV_MAJOR_CRYPTO.map(x => x.sym));
        arr.forEach(t => {
          if (t && want.has(t.symbol)) {
            app.watchlistQuotes[t.symbol] = {
              symbol: t.symbol,
              price: parseFloat(t.lastPrice),
              changePct: parseFloat(t.priceChangePercent)
            };
          }
        });
        renderMajorCryptoSideList();
      } catch (e) {}
    }

    function renderMajorCryptoSideList() {
      if (!app.watchlistQuotes || !app.watchlistQuotes['BTCUSDT']) ensureMajorCryptoQuotes();
      const listEl = document.getElementById('tvMajorCryptoList');
      if (!listEl) return;
      listEl.innerHTML = TV_MAJOR_CRYPTO.map(item => {
        const inner = (typeof buildTvRowHtml === 'function')
          ? buildTvRowHtml({ ...item, delayed: false })
          : '';
        return `<div class="tv-row ${item.sym === tvActiveCryptoSym ? 'active' : ''}" data-csym="${item.sym}">${inner}</div>`;
      }).join('');

      listEl.querySelectorAll('.tv-row').forEach(row => {
        row.addEventListener('click', () => {
          loadTvCryptoSummaryChart(row.dataset.csym, tvActiveCryptoRange, tvActiveCryptoInterval, tvActiveCryptoLimit);
        });
      });
    }

    async function loadTvCryptoSummaryChart(sym = tvActiveCryptoSym, range = tvActiveCryptoRange, interval = tvActiveCryptoInterval, limit = tvActiveCryptoLimit) {
      tvActiveCryptoSym = sym;
      tvActiveCryptoRange = range;
      tvActiveCryptoInterval = interval;
      tvActiveCryptoLimit = limit;

      const cfg = TV_MAJOR_CRYPTO.find(x => x.sym === sym) || TV_MAJOR_CRYPTO[0];
      const avEl = document.getElementById('tvCryptoSumAvatar');
      const nameEl = document.getElementById('tvCryptoSumName');
      const tickEl = document.getElementById('tvCryptoSumTicker');
      const unitEl = document.getElementById('tvCryptoSumUnit');
      const priceEl = document.getElementById('tvCryptoSumPrice');
      const pctEl = document.getElementById('tvCryptoSumPct');

      if (avEl) { avEl.textContent = cfg.icon; avEl.style.background = cfg.color; avEl.style.color = cfg.textCol; }
      if (nameEl) nameEl.textContent = cfg.name;
      if (tickEl) tickEl.textContent = cfg.ticker;
      if (unitEl) unitEl.textContent = cfg.unit;

      renderMajorCryptoSideList();

      const cacheKey = `${sym}|${range}|${interval}`;
      let candles = tvCryptoSeriesCache[cacheKey];
      if (!candles) {
        try {
          const res = await fetch(`/api/binance/klines?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(interval)}&limit=${limit}&market=spot`);
          if (res.ok) {
            const raw = await res.json();
            if (Array.isArray(raw) && raw.length > 1) {
              candles = raw.map(k => [Math.floor(k[0] / 1000), parseFloat(k[1]), parseFloat(k[2]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[5])]);
              tvCryptoSeriesCache[cacheKey] = candles;
            }
          }
        } catch (err) {}
      }

      if (Array.isArray(candles) && candles.length >= 2) {
        const firstClose = candles[0][4];
        const lastClose = candles[candles.length - 1][4];
        const pct = firstClose > 0 ? ((lastClose - firstClose) / firstClose) * 100 : 0;
        const isUp = pct >= 0;
        if (priceEl) priceEl.textContent = formatPrice(lastClose, sym);
        if (pctEl) {
          pctEl.textContent = (isUp ? '+' : '') + pct.toFixed(2) + '%';
          pctEl.className = 'tv-pct-text ' + (isUp ? 'up' : 'down');
        }
        drawTvCryptoSummaryCanvas(candles);
      }
    }

    // Wire Crypto Summary Range Buttons, Open Chart & Canvas Hover
    document.querySelectorAll('#tvCryptoSummaryActions .tv-range-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#tvCryptoSummaryActions .tv-range-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        loadTvCryptoSummaryChart(tvActiveCryptoSym, btn.dataset.crange, btn.dataset.cinterval, parseInt(btn.dataset.climit, 10) || 180);
      });
    });

    document.getElementById('btnTvOpenActiveCryptoChart')?.addEventListener('click', () => {
      if (typeof launchHomeAsset === 'function') launchHomeAsset(tvActiveCryptoSym);
    });

    const cryptoSumCanvas = document.getElementById('tvCryptoSummaryCanvas');
    if (cryptoSumCanvas) {
      cryptoSumCanvas.addEventListener('mousemove', (e) => {
        const cacheKey = `${tvActiveCryptoSym}|${tvActiveCryptoRange}|${tvActiveCryptoInterval}`;
        const candles = tvCryptoSeriesCache[cacheKey];
        if (!candles || candles.length < 2) return;
        const rect = cryptoSumCanvas.getBoundingClientRect();
        const padL = 6, padR = 64;
        const plotW = Math.max(10, rect.width - padL - padR);
        const relX = Math.max(0, Math.min(plotW, e.clientX - rect.left - padL));
        tvCryptoHoverIdx = Math.round((relX / plotW) * (candles.length - 1));
        drawTvCryptoSummaryCanvas(candles);
      });
      cryptoSumCanvas.addEventListener('mouseleave', () => {
        tvCryptoHoverIdx = -1;
        const cacheKey = `${tvActiveCryptoSym}|${tvActiveCryptoRange}|${tvActiveCryptoInterval}`;
        const candles = tvCryptoSeriesCache[cacheKey];
        if (candles) drawTvCryptoSummaryCanvas(candles);
      });
    }

    // Boot load Nifty-style Crypto Summary Card cleanly
    setTimeout(() => {
      loadTvCryptoSummaryChart('BTCUSDT', '1m', '4h', 180);
    }, 350);
    window.addEventListener('resize', () => {
      const cKey = `${tvActiveCryptoSym}|${tvActiveCryptoRange}|${tvActiveCryptoInterval}`;
      const cCached = tvCryptoSeriesCache[cKey];
      if (cCached) drawTvCryptoSummaryCanvas(cCached);
    });
    setInterval(renderMajorCryptoSideList, 8000);

