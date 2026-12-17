/**
 * Live Broker Execution Panel (#4)
 * Adds Live Broker mode (Delta India, Binance Spot/Futures, Zerodha Kite, DhanHQ) inside #paperTradeModal.
 */
const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export function initLiveBrokerUI({ getActiveSymbol, getLatestPrice, showToast }) {
  const modalBody = document.querySelector('#paperTradeModal .modal-body');
  if (!modalBody || document.getElementById('liveBrokerModeBar')) return;

  const BROKER_FIELDS = {
    delta: [
      { key: 'apiKey', label: 'Delta API Key', type: 'text', placeholder: 'Your Delta API Key' },
      { key: 'apiSecret', label: 'Delta API Secret', type: 'password', placeholder: 'Your Delta API Secret' }
    ],
    binance_spot: [
      { key: 'apiKey', label: 'Binance API Key', type: 'text', placeholder: 'Binance Spot API Key' },
      { key: 'apiSecret', label: 'Binance API Secret', type: 'password', placeholder: 'Binance Secret Key' }
    ],
    binance_futures: [
      { key: 'apiKey', label: 'Binance Futures Key', type: 'text', placeholder: 'Binance Futures API Key' },
      { key: 'apiSecret', label: 'Binance Futures Secret', type: 'password', placeholder: 'Binance Futures Secret' }
    ],
    zerodha: [
      { key: 'apiKey', label: 'Kite API Key', type: 'text', placeholder: 'Kite Connect API Key' },
      { key: 'accessToken', label: 'Kite Access Token', type: 'password', placeholder: 'Daily Kite Access Token' }
    ],
    dhan: [
      { key: 'clientId', label: 'Dhan Client ID', type: 'text', placeholder: 'Dhan Client ID' },
      { key: 'accessToken', label: 'Dhan Access Token', type: 'password', placeholder: 'Dhan JWT Access Token' }
    ],
    upstox: [
      { key: 'apiKey', label: 'Upstox Client ID', type: 'text', placeholder: 'Upstox API Key / Client ID' },
      { key: 'accessToken', label: 'Upstox Access Token', type: 'password', placeholder: 'Upstox Bearer Token' }
    ]
  };

  let sessionId = '';
  let connectedBroker = '';
  let isDryRun = false;
  let latestState = null;

  const normalizeSym = (s) => String(s || '').toUpperCase().trim()
    .replace(/^BINANCE_(USDM|COINM):/i, '')
    .replace(/\.NS$|\.BO$/i, '');

  const notifyCharts = () => {
    if (typeof window !== 'undefined' && typeof window.redrawAllChartsForBroker === 'function') {
      window.redrawAllChartsForBroker();
    }
  };

  const modeBar = document.createElement('div');
  modeBar.id = 'liveBrokerModeBar';
  modeBar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid #1e2330;';
  modeBar.innerHTML = `
    <div style="display:flex;gap:6px;">
      <button type="button" class="cal-tab active" id="btnTabPaperMode">📈 Paper ($100K Sim)</button>
      <button type="button" class="cal-tab" id="btnTabLiveBrokerMode">⚡ Live Broker API</button>
    </div>
    <span id="liveBrokerHeaderBadge" style="font-size:11px;color:#94a3b8;">Mode: Simulated Paper</span>
  `;

  // Wrap existing modalBody children into paperPane
  const existingChildren = Array.from(modalBody.children);
  const paperPane = document.createElement('div');
  paperPane.id = 'paperTradeSimPane';
  existingChildren.forEach(ch => paperPane.appendChild(ch));

  const livePane = document.createElement('div');
  livePane.id = 'liveBrokerExecPane';
  livePane.style.display = 'none';
  livePane.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;padding:10px;border-radius:8px;background:#060709;border:1px solid #1e2330;">
      <div>
        <label style="font-size:10px;color:#94a3b8;font-weight:700;">SELECT BROKER</label>
        <select class="alert-select" id="lbBrokerSelect" style="width:100%;margin-top:3px;">
          <option value="delta">Delta Exchange India (Crypto F&amp;O)</option>
          <option value="binance_spot">Binance Spot</option>
          <option value="binance_futures">Binance USDT-M Futures</option>
          <option value="zerodha">Zerodha Kite Connect (NSE/BSE)</option>
          <option value="dhan">DhanHQ v2 (NSE/BSE/F&amp;O)</option>
          <option value="upstox">Upstox v2 (NSE/BSE/F&amp;O)</option>
        </select>
      </div>
      <div style="display:flex;flex-direction:column;justify-content:flex-end;gap:6px;">
        <label style="display:flex;align-items:center;gap:6px;font-size:11px;color:#cbd5e1;cursor:pointer;">
          <input type="checkbox" id="lbDryRunChk" checked style="accent-color:#2962ff;">
          <span>Safe Dry-Run Mode (Test without real money)</span>
        </label>
        <div style="display:flex;gap:6px;">
          <button type="button" class="tv-btn primary" id="btnLbConnect" style="flex:1;justify-content:center;">Connect Broker</button>
          <button type="button" class="tv-btn" id="btnLbOAuth" style="display:none;color:#38bdf8;border-color:#1e3a5f;" title="1-Click OAuth Redirect Login">🔐 1-Click OAuth</button>
          <button type="button" class="tv-btn" id="btnLbDisconnect" style="display:none;color:#f87171;">Disconnect</button>
        </div>
      </div>
      <div id="lbCredFields" style="grid-column:1 / -1;display:grid;grid-template-columns:1fr 1fr;gap:8px;"></div>
      <div id="lbStatusMsg" style="grid-column:1 / -1;font-size:11px;color:#94a3b8;">Credentials stay in server memory for this session only.</div>
    </div>

    <div id="lbAccountBox" style="display:none;">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border-radius:7px;background:#060709;border:1px solid #1e293b;margin-bottom:10px;">
        <div>
          <span style="font-size:10.5px;color:#94a3b8;">AVAILABLE BALANCE</span>
          <div id="lbBalanceVal" style="font-size:15px;font-weight:800;color:#34d399;">--</div>
        </div>
        <button type="button" class="alert-mini-btn" id="btnLbRefreshState">↻ Refresh Account</button>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:6px;margin-bottom:8px;">
        <div><label style="font-size:10px;color:#94a3b8;font-weight:700;">SYMBOL</label><input type="text" id="lbSymInput" class="cp-auth-input" style="margin-bottom:0;"></div>
        <div><label style="font-size:10px;color:#94a3b8;font-weight:700;">ORDER TYPE</label><select class="alert-select" id="lbOrderType" style="width:100%;"><option value="MARKET">MARKET</option><option value="LIMIT">LIMIT</option></select></div>
        <div><label style="font-size:10px;color:#94a3b8;font-weight:700;">QTY</label><input type="number" step="any" id="lbQtyInput" value="1" class="cp-auth-input" style="margin-bottom:0;"></div>
        <div><label style="font-size:10px;color:#94a3b8;font-weight:700;">LIMIT PRICE</label><input type="number" step="any" id="lbLimitPrice" placeholder="Market" class="cp-auth-input" style="margin-bottom:0;"></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:6px;margin-bottom:10px;align-items:end;">
        <div><label style="font-size:10px;color:#f87171;font-weight:700;">STOP LOSS</label><input type="number" step="any" id="lbSlPrice" placeholder="Optional" class="cp-auth-input" style="margin-bottom:0;"></div>
        <div><label style="font-size:10px;color:#34d399;font-weight:700;">TAKE PROFIT</label><input type="number" step="any" id="lbTpPrice" placeholder="Optional" class="cp-auth-input" style="margin-bottom:0;"></div>
        <div><label style="font-size:10px;color:#fbbf24;font-weight:700;">TRAIL OFFSET</label><input type="number" step="any" id="lbTrailOffset" placeholder="0 (Trailing)" class="cp-auth-input" style="margin-bottom:0;"></div>
        <label style="display:inline-flex;align-items:center;gap:5px;font-size:11px;color:#cbd5e1;padding-bottom:6px;cursor:pointer;" title="One-Cancels-Other: hitting SL automatically cancels TP & vice versa"><input type="checkbox" id="lbOcoChk" checked style="accent-color:#2962ff;"><span>OCO</span></label>
      </div>

      <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;">
        <input type="text" id="lbSecurityId" class="cp-auth-input" placeholder="Dhan Security ID (optional)" style="margin-bottom:0;max-width:190px;display:none;">
        <button type="button" class="tv-btn" id="btnLbBuy" style="flex:1;background:#089981;color:#fff;justify-content:center;font-weight:700;">LIVE BUY</button>
        <button type="button" class="tv-btn" id="btnLbSell" style="flex:1;background:#f23645;color:#fff;justify-content:center;font-weight:700;">LIVE SELL</button>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <div style="font-size:11px;font-weight:700;color:#94a3b8;margin-bottom:4px;">POSITIONS</div>
          <div class="cp-bt-trades-wrap" style="max-height:145px;">
            <table class="cp-bt-table"><thead><tr><th>Symbol</th><th>Side</th><th>Qty</th><th>P&amp;L</th></tr></thead><tbody id="lbPosBody"></tbody></table>
          </div>
        </div>
        <div>
          <div style="font-size:11px;font-weight:700;color:#94a3b8;margin-bottom:4px;">OPEN ORDERS</div>
          <div class="cp-bt-trades-wrap" style="max-height:145px;">
            <table class="cp-bt-table"><thead><tr><th>Symbol</th><th>Side</th><th>Qty</th><th>Price</th><th></th></tr></thead><tbody id="lbOrdersBody"></tbody></table>
          </div>
        </div>
      </div>
    </div>
  `;

  modalBody.appendChild(modeBar);
  modalBody.appendChild(paperPane);
  modalBody.appendChild(livePane);

  const renderCredInputs = () => {
    const b = document.getElementById('lbBrokerSelect')?.value || 'delta';
    const fields = BROKER_FIELDS[b] || [];
    const wrap = document.getElementById('lbCredFields');
    const secInput = document.getElementById('lbSecurityId');
    if (secInput) secInput.style.display = b === 'dhan' ? 'block' : 'none';
    const oauthBtn = document.getElementById('btnLbOAuth');
    if (oauthBtn) oauthBtn.style.display = (b === 'zerodha' || b === 'upstox') ? 'inline-flex' : 'none';
    if (!wrap) return;
    wrap.innerHTML = fields.map(f => `
      <div>
        <label style="font-size:10px;color:#94a3b8;font-weight:700;">${f.label}</label>
        <input type="${f.type}" class="cp-auth-input" data-lb-cred="${f.key}" placeholder="${f.placeholder}" autocomplete="off" style="margin-bottom:0;margin-top:2px;">
      </div>
    `).join('');
  };

  renderCredInputs();
  document.getElementById('lbBrokerSelect')?.addEventListener('change', renderCredInputs);

  const tabPaper = document.getElementById('btnTabPaperMode');
  const tabLive = document.getElementById('btnTabLiveBrokerMode');
  tabPaper?.addEventListener('click', () => {
    tabPaper.classList.add('active');
    tabLive?.classList.remove('active');
    paperPane.style.display = '';
    livePane.style.display = 'none';
  });
  tabLive?.addEventListener('click', () => {
    tabLive.classList.add('active');
    tabPaper?.classList.remove('active');
    paperPane.style.display = 'none';
    livePane.style.display = '';
    const symInput = document.getElementById('lbSymInput');
    if (symInput && !symInput.value && typeof getActiveSymbol === 'function') {
      symInput.value = getActiveSymbol() || 'BTCUSDT';
    }
  });

  const renderAccountState = (data) => {
    const accBox = document.getElementById('lbAccountBox');
    const balEl = document.getElementById('lbBalanceVal');
    const posBody = document.getElementById('lbPosBody');
    const ordBody = document.getElementById('lbOrdersBody');
    if (!data || !data.state) return;
    latestState = data.state;
    isDryRun = Boolean(data.dryRun);

    if (accBox) accBox.style.display = '';
    if (balEl) balEl.textContent = data.state.balanceLabel || '--';

    if (posBody) {
      const pos = data.state.positions || [];
      posBody.innerHTML = pos.length
        ? pos.map(p => `<tr><td>${escHtml(p.symbol)}</td><td>${escHtml(p.side)}</td><td>${escHtml(p.qty)}</td><td style="color:${Number(p.pnl) >= 0 ? '#34d399' : '#f87171'};">${Number(p.pnl || 0).toFixed(2)}</td></tr>`).join('')
        : '<tr><td colspan="4" style="text-align:center;color:#64748b;">No open positions</td></tr>';
    }

    if (ordBody) {
      const ords = data.state.orders || [];
      ordBody.innerHTML = ords.length
        ? ords.map(o => `<tr><td>${escHtml(o.symbol)}</td><td>${escHtml(o.side)}</td><td>${escHtml(o.qty)}</td><td>${escHtml(o.price || 'MKT')}</td><td><button type="button" class="alert-mini-btn danger" data-lb-cancel="${escHtml(o.id)}" data-lb-sym="${escHtml(o.symbol)}" style="padding:1px 5px;font-size:10px;">✕</button></td></tr>`).join('')
        : '<tr><td colspan="5" style="text-align:center;color:#64748b;">No open orders</td></tr>';

      ordBody.querySelectorAll('[data-lb-cancel]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const orderId = btn.getAttribute('data-lb-cancel');
          const symbol = btn.getAttribute('data-lb-sym');
          await fetch('/api/broker/cancel', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId, orderId, symbol })
          });
          refreshState();
        });
      });
    }
    notifyCharts();
  };

  const refreshState = async () => {
    if (!sessionId) return;
    const st = document.getElementById('lbStatusMsg');
    try {
      const r = await fetch(`/api/broker/state?sessionId=${encodeURIComponent(sessionId)}`);
      const d = await r.json();
      if (r.ok && d.ok) renderAccountState(d);
      else if (st) { st.style.color = '#f87171'; st.textContent = d.error || 'Refresh failed'; }
    } catch (err) {
      if (st) { st.style.color = '#f87171'; st.textContent = err.message; }
    }
  };

  document.getElementById('btnLbConnect')?.addEventListener('click', async () => {
    const broker = document.getElementById('lbBrokerSelect')?.value || 'delta';
    const dryRun = Boolean(document.getElementById('lbDryRunChk')?.checked);
    const credentials = {};
    document.querySelectorAll('[data-lb-cred]').forEach(inp => {
      credentials[inp.getAttribute('data-lb-cred')] = inp.value.trim();
    });
    const st = document.getElementById('lbStatusMsg');
    if (st) { st.style.color = '#38bdf8'; st.textContent = 'Connecting to broker...'; }
    try {
      const r = await fetch('/api/broker/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ broker, credentials, dryRun })
      });
      const d = await r.json();
      if (!r.ok || !d.ok) {
        if (st) { st.style.color = '#f87171'; st.textContent = d.error || 'Connection failed'; }
        return;
      }
      sessionId = d.sessionId;
      connectedBroker = d.broker;
      if (st) { st.style.color = '#34d399'; st.textContent = `✓ Connected to ${d.broker.toUpperCase()} (${d.dryRun ? 'Dry-Run' : 'LIVE'})`; }
      const hdr = document.getElementById('liveBrokerHeaderBadge');
      if (hdr) hdr.textContent = `Connected: ${d.broker.toUpperCase()}${d.dryRun ? ' (Dry-Run)' : ' (LIVE)'}`;
      const disBtn = document.getElementById('btnLbDisconnect');
      if (disBtn) disBtn.style.display = '';
      renderAccountState(d);
    } catch (err) {
      if (st) { st.style.color = '#f87171'; st.textContent = err.message; }
    }
  });

  document.getElementById('btnLbDisconnect')?.addEventListener('click', async () => {
    if (sessionId) {
      await fetch('/api/broker/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId })
      });
    }
    sessionId = '';
    connectedBroker = '';
    isDryRun = false;
    latestState = null;
    notifyCharts();
    const accBox = document.getElementById('lbAccountBox');
    if (accBox) accBox.style.display = 'none';
    const disBtn = document.getElementById('btnLbDisconnect');
    if (disBtn) disBtn.style.display = 'none';
    const hdr = document.getElementById('liveBrokerHeaderBadge');
    if (hdr) hdr.textContent = 'Mode: Simulated Paper';
    const st = document.getElementById('lbStatusMsg');
    if (st) { st.style.color = '#94a3b8'; st.textContent = 'Disconnected.'; }
  });

  document.getElementById('btnLbOAuth')?.addEventListener('click', async () => {
    const broker = document.getElementById('lbBrokerSelect')?.value || 'zerodha';
    const apiKey = document.querySelector('[data-lb-cred="apiKey"]')?.value.trim() || '';
    const apiSecret = window.prompt(`Enter ${broker.toUpperCase()} API Secret (leave blank if configured on server env):`, '') ?? '';
    const st = document.getElementById('lbStatusMsg');
    try {
      const r = await fetch('/api/broker/oauth/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ broker, apiKey, apiSecret })
      });
      const d = await r.json();
      if (!r.ok || !d.ok || !d.authUrl) {
        if (st) { st.style.color = '#f87171'; st.textContent = d.error || 'OAuth start failed'; }
        return;
      }
      window.open(d.authUrl, 'cp_broker_oauth', 'width=560,height=700');
      if (st) { st.style.color = '#38bdf8'; st.textContent = 'Complete broker login in the popup window...'; }
    } catch (err) {
      if (st) { st.style.color = '#f87171'; st.textContent = err.message; }
    }
  });

  window.addEventListener('message', (ev) => {
    if (ev.origin !== window.location.origin) return;
    const d = ev.data;
    if (!d || d.type !== 'cp_broker_oauth') return;
    const st = document.getElementById('lbStatusMsg');
    if (d.ok && d.sessionId) {
      sessionId = d.sessionId;
      connectedBroker = d.broker;
      if (st) { st.style.color = '#34d399'; st.textContent = `✓ OAuth Connected to ${String(d.broker).toUpperCase()} (LIVE)`; }
      const hdr = document.getElementById('liveBrokerHeaderBadge');
      if (hdr) hdr.textContent = `Connected: ${String(d.broker).toUpperCase()} (LIVE)`;
      const disBtn = document.getElementById('btnLbDisconnect');
      if (disBtn) disBtn.style.display = '';
      renderAccountState(d);
    } else if (st) {
      st.style.color = '#f87171';
      st.textContent = d.error || 'OAuth login failed';
    }
  });

  document.getElementById('btnLbRefreshState')?.addEventListener('click', refreshState);

  const sendOrder = async (side) => {
    if (!sessionId) return;
    const symbol = (document.getElementById('lbSymInput')?.value || '').trim().toUpperCase();
    const orderType = document.getElementById('lbOrderType')?.value || 'MARKET';
    const qty = parseFloat(document.getElementById('lbQtyInput')?.value || '1');
    const limitPx = parseFloat(document.getElementById('lbLimitPrice')?.value || '0');
    const sl = parseFloat(document.getElementById('lbSlPrice')?.value || '0') || null;
    const tp = parseFloat(document.getElementById('lbTpPrice')?.value || '0') || null;
    const trailOffset = parseFloat(document.getElementById('lbTrailOffset')?.value || '0') || 0;
    const oco = Boolean(document.getElementById('lbOcoChk')?.checked);
    const securityId = (document.getElementById('lbSecurityId')?.value || '').trim();
    const px = orderType === 'LIMIT' ? limitPx : (typeof getLatestPrice === 'function' ? getLatestPrice() : 0);
    const st = document.getElementById('lbStatusMsg');

    try {
      const r = await fetch('/api/broker/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, symbol, side, orderType, qty, price: px, sl, tp, trailOffset, oco, securityId })
      });
      const d = await r.json();
      if (r.ok && d.ok) {
        if (st) { st.style.color = '#34d399'; st.textContent = `✓ ${side} order placed (${d.orderId || 'ok'})`; }
        if (typeof showToast === 'function') showToast(`${connectedBroker.toUpperCase()} Order`, `${side} ${qty} ${symbol} submitted`);
        refreshState();
      } else {
        if (st) { st.style.color = '#f87171'; st.textContent = d.error || 'Order failed'; }
      }
    } catch (err) {
      if (st) { st.style.color = '#f87171'; st.textContent = err.message; }
    }
  };

  document.getElementById('btnLbBuy')?.addEventListener('click', () => sendOrder('BUY'));
  document.getElementById('btnLbSell')?.addEventListener('click', () => sendOrder('SELL'));

  // Expose live broker bridge for chart drag-to-modify orders & overlay rendering
  window.__liveBrokerBridge = {
    isConnected: () => Boolean(sessionId),
    getBrokerName: () => connectedBroker,
    isDryRun: () => isDryRun,
    getState: () => latestState,
    getOrdersForSymbol: (chartSym) => {
      if (!sessionId || !latestState || !Array.isArray(latestState.orders)) return [];
      const target = normalizeSym(chartSym);
      return latestState.orders.filter(o => normalizeSym(o.symbol) === target);
    },
    getPositionsForSymbol: (chartSym) => {
      if (!sessionId || !latestState || !Array.isArray(latestState.positions)) return [];
      const target = normalizeSym(chartSym);
      return latestState.positions.filter(p => normalizeSym(p.symbol) === target);
    },
    placeBracketOrder: async ({ symbol, side, qty, entry, sl, tp, orderType = 'LIMIT' }) => {
      if (!sessionId) return { ok: false, error: 'Not connected' };
      const sym = normalizeSym(symbol || (typeof getActiveSymbol === 'function' ? getActiveSymbol() : ''));
      const cleanQty = Math.max(0.0001, Number(Number(qty || 1).toFixed(4)));
      try {
        const r = await fetch('/api/broker/order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, symbol: sym, side, orderType, qty: cleanQty, price: entry, sl, tp })
        });
        const d = await r.json();
        if (r.ok && d.ok) {
          if (typeof showToast === 'function') {
            showToast(`${connectedBroker.toUpperCase()} Bracket Order`, `${side} ${cleanQty} ${sym} @ ${entry} (SL ${sl} / TP ${tp})`);
          }
          await refreshState();
        } else if (typeof showToast === 'function') {
          showToast('Broker Order Failed', d.error || 'Rejected');
        }
        return d;
      } catch (err) {
        if (typeof showToast === 'function') showToast('Broker Order Error', err.message);
        return { ok: false, error: err.message };
      }
    },
    modifyOrderPrice: async (orderId, newPrice) => {
      if (!sessionId || !latestState) return { ok: false, error: 'Not connected' };
      const ord = (latestState.orders || []).find(o => String(o.id) === String(orderId));
      if (!ord) return { ok: false, error: 'Order not found' };
      const prevPrice = ord.price;
      ord.price = newPrice;
      notifyCharts();
      try {
        const r = await fetch('/api/broker/modify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            orderId: ord.id,
            symbol: ord.symbol,
            side: ord.side,
            qty: ord.qty,
            price: newPrice,
            orderType: ord.type || 'LIMIT'
          })
        });
        const d = await r.json();
        if (!r.ok || !d.ok) {
          ord.price = prevPrice;
          notifyCharts();
          if (typeof showToast === 'function') showToast('Broker Modify Failed', d.error || 'Rejected');
          return d;
        }
        if (typeof showToast === 'function') {
          showToast(`${connectedBroker.toUpperCase()} Order Modified`, `${ord.side} ${ord.qty} ${ord.symbol} @ ${newPrice}`);
        }
        await refreshState();
        return d;
      } catch (err) {
        ord.price = prevPrice;
        notifyCharts();
        if (typeof showToast === 'function') showToast('Broker Modify Error', err.message);
        return { ok: false, error: err.message };
      }
    }
  };

  window.__placeOrderFromPositionTool = (chart, d) => {
    if (!chart || !d || typeof chart.normalizePositionDrawing !== 'function') return;
    const norm = chart.normalizePositionDrawing(d);
    const side = norm.isLong ? 'LONG' : 'SHORT';
    if (window.__liveBrokerBridge && window.__liveBrokerBridge.isConnected()) {
      return window.__liveBrokerBridge.placeBracketOrder({
        symbol: chart.symbol,
        side: norm.isLong ? 'BUY' : 'SELL',
        qty: norm.qty,
        entry: norm.entry,
        sl: norm.slPrice,
        tp: norm.tpPrice,
        orderType: 'LIMIT'
      });
    }
    if (typeof window.__executePositionDrawingOrder === 'function') {
      return window.__executePositionDrawingOrder(chart, side, norm.entry, norm.slPrice, norm.tpPrice, norm.qty);
    }
  };
}
