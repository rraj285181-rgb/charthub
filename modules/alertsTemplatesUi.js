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
    // FEATURE #8: MULTI-USER 1-CLICK ALERT CHANNELS (NO SECRETS IN UI)
    // ========================================================
    const ALERT_WEBHOOKS_KEY = 'chartphisher_alert_webhooks';
    const ALERT_CLIENT_ID_KEY = 'chartphisher_client_id';
    let serverAlertCaps = {
      ownerUid: '',
      isAuthenticated: false,
      emailConfigured: false,
      emailReady: false,
      telegramBotConfigured: false,
      telegramPaired: false,
      telegramLabel: '',
      telegramConfigured: false,
      telegramBotUsername: '',
      discordPaired: false,
      discordLabel: '',
      discordOAuthConfigured: false,
      discordConfigured: false
    };
    let tgPairPollTimer = null;

    function getAlertClientId() {
      try {
        let cid = localStorage.getItem(ALERT_CLIENT_ID_KEY) || '';
        if (!/^[A-Za-z0-9_-]{8,64}$/.test(cid)) {
          cid = 'cp_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
          localStorage.setItem(ALERT_CLIENT_ID_KEY, cid);
        }
        return cid;
      } catch {
        return '';
      }
    }

    function getActiveWebhookStorageKey() {
      const uid = (typeof currentAuthUser !== 'undefined' && currentAuthUser && currentAuthUser.uid)
        ? String(currentAuthUser.uid).replace(/[^A-Za-z0-9_-]/g, '')
        : ((typeof currentAuthUser !== 'undefined' && currentAuthUser && currentAuthUser.email)
          ? String(currentAuthUser.email).toLowerCase().replace(/[^a-z0-9_-]/g, '_')
          : 'guest');
      return `${ALERT_WEBHOOKS_KEY}_${uid || 'guest'}`;
    }

    function getAlertOwnerHeaders(includeJson = true) {
      const headers = includeJson ? { 'Content-Type': 'application/json' } : {};
      try {
        const tok = localStorage.getItem('chartphisher_auth_token') || '';
        if (tok) headers['x-auth-token'] = tok;
      } catch {}
      const cid = getAlertClientId();
      if (cid) headers['x-client-id'] = cid;
      return headers;
    }

    function sanitizeWebhookConfig(raw = {}) {
      const clean = {
        useManagedEmail: Boolean(raw.useManagedEmail),
        useManagedTelegram: Boolean(raw.useManagedTelegram),
        useManagedDiscord: Boolean(raw.useManagedDiscord)
      };
      if (raw.useManagedTelegram && raw.telegramLabel) {
        clean.telegramLabel = String(raw.telegramLabel).trim().slice(0, 64);
      }
      return clean;
    }

    function loadAlertWebhooks() {
      try {
        // Purge any legacy shared/plain-text storage key once
        const legacy = localStorage.getItem(ALERT_WEBHOOKS_KEY);
        if (legacy) localStorage.removeItem(ALERT_WEBHOOKS_KEY);
      } catch {}
      try {
        const raw = JSON.parse(localStorage.getItem(getActiveWebhookStorageKey()) || '{}') || {};
        const hadLegacySecrets = Boolean(raw.telegramBotToken || raw.discordWebhookUrl || raw.customWebhookUrl || raw.emailTo || raw.telegramChatId);
        const clean = sanitizeWebhookConfig(raw);
        if (hadLegacySecrets) persistAlertWebhooks(clean);
        return clean;
      } catch (e) { return sanitizeWebhookConfig({}); }
    }

    function persistAlertWebhooks(cfg) {
      const clean = sanitizeWebhookConfig(cfg);
      try { localStorage.setItem(getActiveWebhookStorageKey(), JSON.stringify(clean)); } catch (e) {}
      return clean;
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
      const hasEmail = Boolean(cfg.useManagedEmail && authEmail);
      if (emailBtn) emailBtn.classList.toggle('connected', hasEmail);
      if (emailSub) emailSub.textContent = hasEmail ? authEmail : (authEmail ? '1-click your email relay' : 'Sign in with Google');
      if (emailBadge) emailBadge.textContent = hasEmail ? '✓ Active' : (authEmail ? '1-Click' : 'Sign In');

      const tgBtn = document.getElementById('btnOneClickTelegram');
      const tgSub = document.getElementById('ocTgSub');
      const tgBadge = document.getElementById('ocTgBadge');
      const hasTg = Boolean(cfg.useManagedTelegram && serverAlertCaps.telegramConfigured);
      if (tgBtn) tgBtn.classList.toggle('connected', hasTg);
      if (tgSub) {
        tgSub.textContent = hasTg
          ? (serverAlertCaps.telegramLabel ? `Paired (${serverAlertCaps.telegramLabel})` : (cfg.telegramLabel ? `Paired (${cfg.telegramLabel})` : 'Telegram active'))
          : (serverAlertCaps.telegramPaired
              ? `Paired (${serverAlertCaps.telegramLabel || 'Telegram'}) • 1-Click`
              : (serverAlertCaps.telegramConfigured
                  ? '1-click .env relay ready'
                  : (serverAlertCaps.telegramBotConfigured ? `@${serverAlertCaps.telegramBotUsername || 'Bot'} • tap Start` : 'Set TELEGRAM_BOT_TOKEN in .env')));
      }
      if (tgBadge) tgBadge.textContent = hasTg ? '✓ Active' : (serverAlertCaps.telegramBotConfigured ? (serverAlertCaps.telegramConfigured ? '1-Click' : 'Pair') : '1-Click');

      const dcBtn = document.getElementById('btnOneClickDiscord');
      const dcSub = document.getElementById('ocDcSub');
      const dcBadge = document.getElementById('ocDcBadge');
      const hasDc = Boolean(cfg.useManagedDiscord && serverAlertCaps.discordPaired);
      if (dcBtn) dcBtn.classList.toggle('connected', hasDc);
      if (dcSub) {
        dcSub.textContent = hasDc
          ? `Paired (${serverAlertCaps.discordLabel || cfg.discordLabel || 'Discord'})`
          : (serverAlertCaps.discordPaired
              ? `Paired (${serverAlertCaps.discordLabel || 'Discord'}) • 1-Click`
              : (serverAlertCaps.discordOAuthConfigured ? '1-click Authorize Discord' : 'Pair your Discord'));
      }
      if (dcBadge) dcBadge.textContent = hasDc ? '✓ Active' : (serverAlertCaps.discordPaired ? '1-Click' : 'Pair');

      const tgUnpair = document.getElementById('btnTgUnpair');
      if (tgUnpair) tgUnpair.style.display = serverAlertCaps.telegramPaired ? '' : 'none';
      const dcUnpair = document.getElementById('btnDcUnpair');
      if (dcUnpair) dcUnpair.style.display = serverAlertCaps.discordPaired ? '' : 'none';
    }

    async function refreshAlertCapabilities() {
      try {
        const res = await fetch('/api/alerts/capabilities', { headers: getAlertOwnerHeaders(false) });
        if (res.ok) {
          const d = await res.json();
          if (d && d.ok) serverAlertCaps = d;
        }
      } catch {}
      syncOneClickAlertUI();
    }

    async function dispatchAlertWebhook(title, message, explicitCfg = null) {
      const cfg = explicitCfg || loadAlertWebhooks();
      const authEmail = (typeof currentAuthUser !== 'undefined' && currentAuthUser && currentAuthUser.email) ? currentAuthUser.email : '';
      const payload = {
        ...cfg,
        emailTo: cfg.useManagedEmail && authEmail ? authEmail : undefined,
        title,
        message
      };
      const hasAny = payload.useManagedDiscord || payload.useManagedTelegram || payload.useManagedEmail;
      if (!hasAny) return { ok: false, skipped: true };
      try {
        const res = await fetch('/api/alerts/webhook', {
          method: 'POST',
          headers: getAlertOwnerHeaders(true),
          body: JSON.stringify(payload)
        });
        return await res.json();
      } catch (err) {
        return { ok: false, error: err.message };
      }
    }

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

    document.getElementById('btnOneClickEmail')?.addEventListener('click', async () => {
      const st = document.getElementById('whStatusText');
      await refreshAlertCapabilities();
      const cfg = loadAlertWebhooks();
      const authEmail = (typeof currentAuthUser !== 'undefined' && currentAuthUser && currentAuthUser.email) ? currentAuthUser.email : '';
      if (cfg.useManagedEmail) {
        persistAlertWebhooks({ ...cfg, useManagedEmail: false });
        syncOneClickAlertUI();
        if (st) { st.style.color = '#94a3b8'; st.textContent = 'Email alerts turned off.'; }
        return;
      }
      if (!authEmail) {
        if (typeof openAuthModal === 'function') openAuthModal();
        else document.getElementById('btnOpenAuthModal')?.click();
        if (st) { st.style.color = '#38bdf8'; st.textContent = 'Sign in with Google to receive alerts on your email.'; }
        return;
      }
      persistAlertWebhooks({ ...cfg, useManagedEmail: true });
      syncOneClickAlertUI();
      if (st) { st.style.color = '#34d399'; st.textContent = `✓ Email alerts enabled (${authEmail})!`; }
    });

    document.getElementById('btnOneClickTelegram')?.addEventListener('click', async () => {
      const st = document.getElementById('whStatusText');
      if (tgPairPollTimer) { clearInterval(tgPairPollTimer); tgPairPollTimer = null; }
      await refreshAlertCapabilities();
      const cfg = loadAlertWebhooks();
      if (cfg.useManagedTelegram) {
        persistAlertWebhooks({ ...cfg, useManagedTelegram: false, telegramLabel: '' });
        syncOneClickAlertUI();
        if (st) { st.style.color = '#94a3b8'; st.textContent = 'Telegram alerts turned off.'; }
        return;
      }
      if (serverAlertCaps.telegramPaired || serverAlertCaps.telegramConfigured) {
        persistAlertWebhooks({ ...cfg, useManagedTelegram: true, telegramLabel: serverAlertCaps.telegramLabel || '' });
        syncOneClickAlertUI();
        if (st) { st.style.color = '#34d399'; st.textContent = `✓ Telegram alerts enabled (${serverAlertCaps.telegramLabel || 'paired'})!`; }
        return;
      }
      if (st) { st.style.color = '#38bdf8'; st.textContent = 'Opening Telegram Bot to pair your account...'; }
      try {
        const res = await fetch('/api/alerts/telegram/pair', { headers: getAlertOwnerHeaders(false) });
        const data = await res.json();
        if (data && data.ok && data.deepLink) {
          window.open(data.deepLink, '_blank', 'noopener');
          if (st) { st.style.color = '#fbbf24'; st.textContent = `Tap START in Telegram (@${data.botUsername})... waiting`; }
          let tries = 0;
          tgPairPollTimer = setInterval(async () => {
            tries++;
            if (tries > 30) {
              clearInterval(tgPairPollTimer); tgPairPollTimer = null;
              if (st) { st.style.color = '#94a3b8'; st.textContent = 'Telegram pair timed out — tap Telegram Bot again.'; }
              return;
            }
            try {
              const pRes = await fetch('/api/alerts/telegram/poll?code=' + encodeURIComponent(data.code), {
                headers: getAlertOwnerHeaders(false)
              });
              const pData = await pRes.json();
              if (pData && pData.ok && pData.connected) {
                clearInterval(tgPairPollTimer); tgPairPollTimer = null;
                persistAlertWebhooks({
                  ...loadAlertWebhooks(),
                  telegramLabel: pData.label || 'Telegram',
                  useManagedTelegram: true
                });
                await refreshAlertCapabilities();
                if (st) { st.style.color = '#34d399'; st.textContent = `✓ Telegram paired (${pData.label || 'your chat'})!`; }
              }
            } catch {}
          }, 2000);
          return;
        }
        if (st) { st.style.color = '#fbbf24'; st.textContent = 'Set TELEGRAM_BOT_TOKEN in .env.'; }
      } catch (err) {
        if (st) { st.style.color = '#f87171'; st.textContent = err.message; }
      }
    });

    document.getElementById('btnOneClickDiscord')?.addEventListener('click', async () => {
      const st = document.getElementById('whStatusText');
      const pop = document.getElementById('dcPairPopover');
      await refreshAlertCapabilities();
      const cfg = loadAlertWebhooks();
      if (cfg.useManagedDiscord && serverAlertCaps.discordPaired) {
        persistAlertWebhooks({ ...cfg, useManagedDiscord: false });
        syncOneClickAlertUI();
        if (st) { st.style.color = '#94a3b8'; st.textContent = 'Discord alerts turned off.'; }
        return;
      }
      if (serverAlertCaps.discordPaired) {
        persistAlertWebhooks({ ...cfg, useManagedDiscord: true });
        syncOneClickAlertUI();
        if (st) { st.style.color = '#34d399'; st.textContent = `✓ Discord alerts enabled (${serverAlertCaps.discordLabel || 'paired'})!`; }
        return;
      }

      if (st) { st.style.color = '#38bdf8'; st.textContent = 'Starting Discord pairing...'; }
      try {
        const res = await fetch('/api/alerts/discord/pair', { headers: getAlertOwnerHeaders(false) });
        const data = await res.json();
        if (data && data.ok && data.mode === 'oauth' && data.authUrl) {
          window.open(data.authUrl, 'cp_discord_oauth', 'width=520,height=680');
          if (st) { st.style.color = '#fbbf24'; st.textContent = 'Authorize ChartPhisher in Discord popup...'; }
          return;
        }
        // Smart clipboard pair if user already copied their Discord Webhook URL
        let clipText = '';
        if (navigator.clipboard && navigator.clipboard.readText) {
          try { clipText = (await navigator.clipboard.readText()).trim(); } catch {}
        }
        if (/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\/\d{15,24}\/[A-Za-z0-9_-]{20,}$/i.test(clipText)) {
          const pRes = await fetch('/api/alerts/discord/pair-webhook', {
            method: 'POST',
            headers: getAlertOwnerHeaders(true),
            body: JSON.stringify({ webhookUrl: clipText })
          });
          const pData = await pRes.json();
          if (pRes.ok && pData.ok) {
            persistAlertWebhooks({ ...loadAlertWebhooks(), useManagedDiscord: true });
            await refreshAlertCapabilities();
            if (pop) pop.style.display = 'none';
            if (st) { st.style.color = '#34d399'; st.textContent = '✓ Your Discord channel paired & active!'; }
            return;
          }
        }
        if (pop) {
          pop.style.display = 'flex';
          document.getElementById('dcPairInput')?.focus();
        }
        if (st) { st.style.color = '#fbbf24'; st.textContent = 'Paste your own Discord Webhook URL above to pair your account.'; }
      } catch (err) {
        if (st) { st.style.color = '#f87171'; st.textContent = err.message; }
      }
    });

    window.addEventListener('message', async (ev) => {
      if (ev.origin !== window.location.origin) return;
      if (ev.data && ev.data.type === 'cp_discord_paired') {
        persistAlertWebhooks({ ...loadAlertWebhooks(), useManagedDiscord: true });
        await refreshAlertCapabilities();
        const st = document.getElementById('whStatusText');
        if (st) { st.style.color = '#34d399'; st.textContent = `✓ Discord paired (${ev.data.label || 'connected'})!`; }
      }
    });

    document.getElementById('btnDcPairCancel')?.addEventListener('click', () => {
      const pop = document.getElementById('dcPairPopover');
      const inp = document.getElementById('dcPairInput');
      if (inp) inp.value = '';
      if (pop) pop.style.display = 'none';
    });

    document.getElementById('btnDcPairSave')?.addEventListener('click', async () => {
      const st = document.getElementById('whStatusText');
      const inp = document.getElementById('dcPairInput');
      const pop = document.getElementById('dcPairPopover');
      const webhookUrl = (inp?.value || '').trim();
      if (!webhookUrl) {
        if (st) { st.style.color = '#f87171'; st.textContent = 'Paste a Discord Webhook URL first.'; }
        return;
      }
      try {
        const res = await fetch('/api/alerts/discord/pair-webhook', {
          method: 'POST',
          headers: getAlertOwnerHeaders(true),
          body: JSON.stringify({ webhookUrl })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Discord pairing failed');
        if (inp) inp.value = '';
        if (pop) pop.style.display = 'none';
        persistAlertWebhooks({ ...loadAlertWebhooks(), useManagedDiscord: true });
        await refreshAlertCapabilities();
        if (st) { st.style.color = '#34d399'; st.textContent = '✓ Your Discord channel paired privately!'; }
      } catch (err) {
        if (st) { st.style.color = '#f87171'; st.textContent = err.message; }
      }
    });

    document.getElementById('btnTgUnpair')?.addEventListener('click', async () => {
      await fetch('/api/alerts/telegram/disconnect', { method: 'POST', headers: getAlertOwnerHeaders(true), body: '{}' }).catch(() => {});
      persistAlertWebhooks({ ...loadAlertWebhooks(), useManagedTelegram: false, telegramLabel: '' });
      await refreshAlertCapabilities();
      const st = document.getElementById('whStatusText');
      if (st) { st.style.color = '#94a3b8'; st.textContent = 'Telegram unpaired.'; }
    });

    document.getElementById('btnDcUnpair')?.addEventListener('click', async () => {
      await fetch('/api/alerts/discord/disconnect', { method: 'POST', headers: getAlertOwnerHeaders(true), body: '{}' }).catch(() => {});
      persistAlertWebhooks({ ...loadAlertWebhooks(), useManagedDiscord: false });
      await refreshAlertCapabilities();
      const st = document.getElementById('whStatusText');
      if (st) { st.style.color = '#94a3b8'; st.textContent = 'Discord unpaired.'; }
    });

    document.getElementById('btnToggleWebhookPanel')?.addEventListener('click', () => {
      const panel = document.getElementById('alertWebhookPanel');
      if (!panel) return;
      panel.classList.toggle('open');
      if (panel.classList.contains('open')) refreshAlertCapabilities();
    });

    window.getAlertOwnerHeaders = getAlertOwnerHeaders;
    window.loadAlertWebhooks = loadAlertWebhooks;
    window.refreshAlertCapabilities = refreshAlertCapabilities;
    window.getActiveAlertOwnerUid = () => serverAlertCaps.ownerUid || ('anon:' + getAlertClientId());

    // Purge any legacy plain-text secrets on boot & hydrate capabilities
    loadAlertWebhooks();
    refreshAlertCapabilities();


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

      if (avEl) {
        avEl.textContent = '';
        avEl.style.background = 'transparent';
        avEl.innerHTML = (typeof renderMarketIconHtml === 'function') ? renderMarketIconHtml(sym, 38) : '';
      }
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

