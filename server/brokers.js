const https = require('https');
const crypto = require('crypto');

const sessions = new Map();
const BROKER_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_BROKER_SESSIONS = 200;

function pruneExpiredSessions() {
  const now = Date.now();
  for (const [sid, s] of sessions.entries()) {
    if (!s || (now - s.createdAt) > BROKER_SESSION_TTL_MS) {
      sessions.delete(sid);
    }
  }
  while (sessions.size >= MAX_BROKER_SESSIONS) {
    const oldest = sessions.keys().next().value;
    sessions.delete(oldest);
  }
}

function httpsRequest(targetUrl, { method = 'GET', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const reqHeaders = {
      'User-Agent': 'ChartPhisher-Terminal/1.0',
      ...headers
    };
    if (body !== null && body !== undefined && !reqHeaders['Content-Length']) {
      reqHeaders['Content-Length'] = Buffer.byteLength(body);
    }
    const req = https.request({
      hostname: parsed.hostname,
      port: parsed.port || 443,
      path: parsed.pathname + parsed.search,
      method,
      headers: reqHeaders,
      timeout: 15000
    }, (res) => {
      const chunks = [];
      let totalBytes = 0;
      let aborted = false;
      res.on('data', (c) => {
        if (aborted) return;
        totalBytes += c.length;
        if (totalBytes > 2 * 1024 * 1024) {
          aborted = true;
          req.destroy(new Error('Broker API response too large'));
          return;
        }
        chunks.push(c);
      });
      res.on('end', () => {
        if (aborted) return;
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
        resolve({ status: res.statusCode || 0, ok: res.statusCode >= 200 && res.statusCode < 300, data: json });
      });
    });
    req.on('timeout', () => req.destroy(new Error('Broker API timeout')));
    req.on('error', reject);
    if (body !== null && body !== undefined) req.write(body);
    req.end();
  });
}

function assertSafeBrokerToken(val, label = 'identifier') {
  const s = String(val || '').trim();
  if (!s || s.includes('..') || s.includes('/') || s.includes('\\') || /[\x00-\x1f]/.test(s)) {
    throw new Error(`Invalid ${label}`);
  }
  return s;
}

function hmacSha256(secret, payload) {
  return crypto.createHmac('sha256', String(secret)).update(String(payload)).digest('hex');
}

// ---------- DELTA EXCHANGE INDIA ----------
async function deltaSigned(creds, method, path, query = '', bodyObj = null) {
  const ts = String(Math.floor(Date.now() / 1000));
  const bodyStr = bodyObj ? JSON.stringify(bodyObj) : '';
  const prehash = `${method}${ts}${path}${query}${bodyStr}`;
  const sig = hmacSha256(creds.apiSecret, prehash);
  const url = `https://api.india.delta.exchange${path}${query}`;
  return httpsRequest(url, {
    method,
    headers: {
      'api-key': creds.apiKey,
      'timestamp': ts,
      'signature': sig,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: bodyStr || null
  });
}

async function deltaState(creds) {
  const [balRes, posRes, ordRes] = await Promise.all([
    deltaSigned(creds, 'GET', '/v2/wallet/balances'),
    deltaSigned(creds, 'GET', '/v2/positions/margined'),
    deltaSigned(creds, 'GET', '/v2/orders', '?state=open')
  ]);
  if (!balRes.ok) throw new Error((balRes.data && balRes.data.error && balRes.data.error.code) || 'Delta auth failed');
  if (!posRes.ok || !ordRes.ok) throw new Error('Delta positions/orders fetch failed');
  const balances = (balRes.data && balRes.data.result) || [];
  const mainBal = balances.find(b => b.asset_symbol === 'USD' || b.asset_symbol === 'USDT') || balances[0] || {};
  const positions = ((posRes.data && posRes.data.result) || []).map(p => ({
    symbol: p.product_symbol || String(p.product_id),
    side: Number(p.size) >= 0 ? 'BUY' : 'SELL',
    qty: Math.abs(Number(p.size) || 0),
    entryPrice: Number(p.entry_price) || 0,
    pnl: Number(p.unrealized_pnl) || 0
  }));
  const orders = ((ordRes.data && ordRes.data.result) || []).map(o => ({
    id: String(o.id),
    symbol: o.product_symbol || String(o.product_id),
    side: String(o.side || '').toUpperCase(),
    type: String(o.order_type || '').toUpperCase(),
    qty: Number(o.size) || 0,
    price: Number(o.limit_price) || 0,
    status: o.state
  }));
  return {
    balanceLabel: `${Number(mainBal.available_balance || 0).toFixed(2)} ${mainBal.asset_symbol || 'USD'}`,
    equity: Number(mainBal.balance || 0),
    positions,
    orders
  };
}

async function deltaPlaceOrder(creds, order) {
  const sym = assertSafeBrokerToken(order.symbol, 'symbol').toUpperCase();
  const prodRes = await httpsRequest(`https://api.india.delta.exchange/v2/products/${encodeURIComponent(sym)}`);
  const prodId = prodRes.data && prodRes.data.result && prodRes.data.result.id;
  if (!prodId) throw new Error(`Delta product not found for ${sym}`);
  const sizeNum = Number(order.qty);
  if (!Number.isFinite(sizeNum) || sizeNum <= 0) throw new Error('Valid positive Delta contract size is required');
  const payload = {
    product_id: prodId,
    size: Math.max(1, Math.round(sizeNum)),
    side: order.side.toLowerCase(),
    order_type: order.orderType === 'LIMIT' ? 'limit_order' : 'market_order'
  };
  if (order.orderType === 'LIMIT' && order.price > 0) {
    payload.limit_price = String(order.price);
  }
  if (Number.isFinite(Number(order.sl)) && Number(order.sl) > 0) {
    payload.bracket_stop_loss_price = String(order.sl);
  }
  if (Number.isFinite(Number(order.tp)) && Number(order.tp) > 0) {
    payload.bracket_take_profit_price = String(order.tp);
  }
  const res = await deltaSigned(creds, 'POST', '/v2/orders', '', payload);
  if (!res.ok) throw new Error((res.data && JSON.stringify(res.data.error || res.data)) || 'Delta order rejected');
  return { orderId: String(res.data?.result?.id || ''), raw: res.data?.result };
}

async function deltaModifyOrder(creds, order) {
  const sym = assertSafeBrokerToken(order.symbol || 'BTCUSD', 'symbol').toUpperCase();
  const prodRes = await httpsRequest(`https://api.india.delta.exchange/v2/products/${encodeURIComponent(sym)}`);
  const prodId = prodRes.data && prodRes.data.result && prodRes.data.result.id;
  if (!prodId) throw new Error(`Delta product not found for ${sym}`);
  const oidNum = Number(order.orderId);
  const payload = {
    id: Number.isFinite(oidNum) ? oidNum : String(order.orderId),
    product_id: prodId,
    limit_price: String(order.price)
  };
  if (order.qty !== undefined && order.qty !== null && Number.isFinite(Number(order.qty)) && Number(order.qty) > 0) {
    payload.size = Math.max(1, Math.round(Number(order.qty)));
  }
  const res = await deltaSigned(creds, 'PUT', '/v2/orders', '', payload);
  if (!res.ok) throw new Error((res.data && JSON.stringify(res.data.error || res.data)) || 'Delta modify failed');
  return { orderId: String(res.data?.result?.id || order.orderId), price: Number(order.price), raw: res.data?.result };
}

async function deltaCancelOrder(creds, orderId, symbol) {
  const sym = assertSafeBrokerToken(symbol || 'BTCUSD', 'symbol').toUpperCase();
  const prodRes = await httpsRequest(`https://api.india.delta.exchange/v2/products/${encodeURIComponent(sym)}`);
  const prodId = prodRes.data && prodRes.data.result && prodRes.data.result.id;
  if (!prodId) throw new Error(`Delta product not found for ${sym}`);
  const oidNum = Number(orderId);
  const res = await deltaSigned(creds, 'DELETE', '/v2/orders', '', { id: Number.isFinite(oidNum) ? oidNum : String(orderId), product_id: prodId });
  if (!res.ok) throw new Error('Delta cancel failed');
  return { cancelled: true };
}

// ---------- BINANCE SPOT / FUTURES ----------
async function binanceSigned(creds, isFutures, method, path, params = {}) {
  const base = isFutures ? 'https://fapi.binance.com' : 'https://api.binance.com';
  const qsParams = new URLSearchParams({ ...params, timestamp: String(Date.now()), recvWindow: '5000' });
  const sig = hmacSha256(creds.apiSecret, qsParams.toString());
  qsParams.append('signature', sig);
  const url = `${base}${path}?${qsParams.toString()}`;
  return httpsRequest(url, {
    method,
    headers: { 'X-MBX-APIKEY': creds.apiKey }
  });
}

async function binanceState(creds, isFutures) {
  if (isFutures) {
    const [accRes, posRes, ordRes] = await Promise.all([
      binanceSigned(creds, true, 'GET', '/fapi/v2/account'),
      binanceSigned(creds, true, 'GET', '/fapi/v2/positionRisk'),
      binanceSigned(creds, true, 'GET', '/fapi/v1/openOrders')
    ]);
    if (!accRes.ok) throw new Error((accRes.data && accRes.data.msg) || 'Binance Futures auth failed');
    if (!posRes.ok || !ordRes.ok) throw new Error('Binance Futures positions/orders fetch failed');
    const positions = (Array.isArray(posRes.data) ? posRes.data : [])
      .filter(p => Number(p.positionAmt) !== 0)
      .map(p => ({
        symbol: p.symbol,
        side: Number(p.positionAmt) > 0 ? 'BUY' : 'SELL',
        qty: Math.abs(Number(p.positionAmt)),
        entryPrice: Number(p.entryPrice),
        pnl: Number(p.unRealizedProfit)
      }));
    const orders = (Array.isArray(ordRes.data) ? ordRes.data : []).map(o => ({
      id: String(o.orderId),
      symbol: o.symbol,
      side: o.side,
      type: o.type,
      qty: Number(o.origQty),
      price: Number(o.price),
      status: o.status
    }));
    return {
      balanceLabel: `${Number(accRes.data.availableBalance || 0).toFixed(2)} USDT`,
      equity: Number(accRes.data.totalMarginBalance || 0),
      positions,
      orders
    };
  }

  const [accRes, ordRes] = await Promise.all([
    binanceSigned(creds, false, 'GET', '/api/v3/account'),
    binanceSigned(creds, false, 'GET', '/api/v3/openOrders')
  ]);
  if (!accRes.ok) throw new Error((accRes.data && accRes.data.msg) || 'Binance Spot auth failed');
  const balances = (accRes.data && accRes.data.balances) || [];
  const usdt = balances.find(b => b.asset === 'USDT') || { free: '0' };
  const positions = balances
    .filter(b => b.asset !== 'USDT' && (Number(b.free) + Number(b.locked)) > 0.0001)
    .slice(0, 15)
    .map(b => ({
      symbol: b.asset,
      side: 'HOLD',
      qty: Number(b.free) + Number(b.locked),
      entryPrice: 0,
      pnl: 0
    }));
  const orders = (Array.isArray(ordRes.data) ? ordRes.data : []).map(o => ({
    id: String(o.orderId),
    symbol: o.symbol,
    side: o.side,
    type: o.type,
    qty: Number(o.origQty),
    price: Number(o.price),
    status: o.status
  }));
  return {
    balanceLabel: `${Number(usdt.free || 0).toFixed(2)} USDT`,
    equity: Number(usdt.free || 0) + Number(usdt.locked || 0),
    positions,
    orders
  };
}

async function binancePlaceOrder(creds, isFutures, order) {
  const path = isFutures ? '/fapi/v1/order' : '/api/v3/order';
  const params = {
    symbol: order.symbol.toUpperCase(),
    side: order.side.toUpperCase(),
    type: order.orderType === 'LIMIT' ? 'LIMIT' : 'MARKET',
    quantity: String(order.qty)
  };
  if (order.orderType === 'LIMIT') {
    params.timeInForce = 'GTC';
    params.price = String(order.price);
  }
  const res = await binanceSigned(creds, isFutures, 'POST', path, params);
  if (!res.ok) throw new Error((res.data && res.data.msg) || 'Binance order rejected');
  const mainOrderId = String(res.data?.orderId || '');
  const oppSide = order.side.toUpperCase() === 'BUY' ? 'SELL' : 'BUY';
  const bracketWarnings = [];
  let slOrderId = null;
  let tpOrderId = null;

  const placeChild = async (kind, triggerPx) => {
    const pxNum = Number(triggerPx);
    if (!Number.isFinite(pxNum) || pxNum <= 0) return null;
    try {
      const childParams = isFutures
        ? {
            symbol: order.symbol.toUpperCase(),
            side: oppSide,
            type: kind === 'SL' ? 'STOP_MARKET' : 'TAKE_PROFIT_MARKET',
            stopPrice: String(pxNum),
            closePosition: 'true',
            workingType: 'MARK_PRICE'
          }
        : {
            symbol: order.symbol.toUpperCase(),
            side: oppSide,
            type: kind === 'SL' ? 'STOP_LOSS_LIMIT' : 'TAKE_PROFIT_LIMIT',
            quantity: String(order.qty),
            price: String(pxNum),
            stopPrice: String(pxNum),
            timeInForce: 'GTC'
          };
      const childRes = await binanceSigned(creds, isFutures, 'POST', path, childParams);
      if (!childRes.ok) {
        bracketWarnings.push(`${kind}: ${(childRes.data && childRes.data.msg) || 'rejected'}`);
        return null;
      }
      return String(childRes.data?.orderId || '');
    } catch (e) {
      bracketWarnings.push(`${kind}: ${e.message}`);
      return null;
    }
  };

  if (Number(order.sl) > 0) slOrderId = await placeChild('SL', order.sl);
  if (Number(order.tp) > 0) tpOrderId = await placeChild('TP', order.tp);

  const out = { orderId: mainOrderId, raw: res.data };
  if (slOrderId) out.slOrderId = slOrderId;
  if (tpOrderId) out.tpOrderId = tpOrderId;
  if (bracketWarnings.length) out.bracketWarnings = bracketWarnings;
  return out;
}

async function binanceModifyOrder(creds, isFutures, order) {
  const sym = assertSafeBrokerToken(order.symbol, 'symbol').toUpperCase();
  let side = order.side ? String(order.side).toUpperCase() : '';
  let qty = Number(order.qty);
  if (!['BUY', 'SELL'].includes(side) || !Number.isFinite(qty) || qty <= 0) {
    const queryPath = isFutures ? '/fapi/v1/openOrder' : '/api/v3/openOrder';
    const existingRes = await binanceSigned(creds, isFutures, 'GET', queryPath, {
      symbol: sym,
      orderId: String(order.orderId)
    });
    if (!existingRes.ok || !existingRes.data) {
      throw new Error('Could not look up existing Binance order side/quantity before modify');
    }
    if (!['BUY', 'SELL'].includes(side)) side = String(existingRes.data.side || '').toUpperCase();
    if (!Number.isFinite(qty) || qty <= 0) qty = Number(existingRes.data.origQty);
  }
  if (!['BUY', 'SELL'].includes(side) || !Number.isFinite(qty) || qty <= 0) {
    throw new Error('Valid symbol, side (BUY/SELL), and positive quantity required for Binance modify');
  }
  // Binance Spot/Futures: atomic cancel + re-place LIMIT order at new price
  await binanceCancelOrder(creds, isFutures, order.orderId, sym);
  const replaced = await binancePlaceOrder(creds, isFutures, {
    symbol: sym,
    side,
    orderType: 'LIMIT',
    qty,
    price: order.price
  });
  return { ...replaced, replacedOrderId: String(order.orderId), price: Number(order.price) };
}

async function binanceCancelOrder(creds, isFutures, orderId, symbol) {
  const path = isFutures ? '/fapi/v1/order' : '/api/v3/order';
  const res = await binanceSigned(creds, isFutures, 'DELETE', path, {
    symbol: String(symbol || '').toUpperCase(),
    orderId: String(orderId)
  });
  if (!res.ok) throw new Error((res.data && res.data.msg) || 'Binance cancel failed');
  return { cancelled: true };
}

// ---------- ZERODHA KITE CONNECT ----------
async function kiteRequest(creds, method, path, formObj = null) {
  const body = formObj ? new URLSearchParams(formObj).toString() : null;
  const headers = {
    'X-Kite-Version': '3',
    'Authorization': `token ${creds.apiKey}:${creds.accessToken}`
  };
  if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  return httpsRequest(`https://api.kite.trade${path}`, { method, headers, body });
}

async function kiteState(creds) {
  const [mRes, pRes, oRes] = await Promise.all([
    kiteRequest(creds, 'GET', '/user/margins'),
    kiteRequest(creds, 'GET', '/portfolio/positions'),
    kiteRequest(creds, 'GET', '/orders')
  ]);
  if (!mRes.ok) throw new Error((mRes.data && mRes.data.message) || 'Kite Connect auth failed');
  const eqCash = Number(mRes.data?.data?.equity?.available?.live_balance || 0);
  const netPos = (pRes.data?.data?.net || []).filter(p => Number(p.quantity) !== 0).map(p => ({
    symbol: p.tradingsymbol,
    side: Number(p.quantity) > 0 ? 'BUY' : 'SELL',
    qty: Math.abs(Number(p.quantity)),
    entryPrice: Number(p.average_price) || 0,
    pnl: Number(p.pnl) || 0
  }));
  const orders = (oRes.data?.data || [])
    .filter(o => ['OPEN', 'TRIGGER PENDING'].includes(String(o.status || '').toUpperCase()))
    .map(o => ({
      id: String(o.order_id),
      symbol: o.tradingsymbol,
      side: o.transaction_type,
      type: o.order_type,
      qty: Number(o.quantity) || 0,
      price: Number(o.price) || 0,
      status: o.status
    }));
  return {
    balanceLabel: `₹${eqCash.toFixed(2)}`,
    equity: eqCash,
    positions: netPos,
    orders
  };
}

async function kitePlaceOrder(creds, order) {
  const cleanSym = order.symbol.toUpperCase().replace(/\.NS$|\.BO$/i, '');
  const form = {
    exchange: order.exchange || 'NSE',
    tradingsymbol: cleanSym,
    transaction_type: order.side.toUpperCase(),
    quantity: String(Math.max(1, Math.round(Number(order.qty) || 1))),
    product: order.product || 'MIS',
    order_type: order.orderType === 'LIMIT' ? 'LIMIT' : 'MARKET',
    validity: 'DAY'
  };
  if (order.orderType === 'LIMIT' && order.price > 0) form.price = String(order.price);
  const res = await kiteRequest(creds, 'POST', '/orders/regular', form);
  if (!res.ok) throw new Error((res.data && res.data.message) || 'Kite order rejected');
  const mainOrderId = String(res.data?.data?.order_id || '');
  const oppSide = order.side.toUpperCase() === 'BUY' ? 'SELL' : 'BUY';
  const bracketWarnings = [];
  let slOrderId = null;
  let tpOrderId = null;

  if (Number(order.sl) > 0) {
    try {
      const slRes = await kiteRequest(creds, 'POST', '/orders/regular', {
        exchange: order.exchange || 'NSE',
        tradingsymbol: cleanSym,
        transaction_type: oppSide,
        quantity: form.quantity,
        product: form.product,
        order_type: 'SL-M',
        trigger_price: String(Number(order.sl)),
        validity: 'DAY'
      });
      if (slRes.ok) slOrderId = String(slRes.data?.data?.order_id || '');
      else bracketWarnings.push(`SL: ${(slRes.data && slRes.data.message) || 'rejected'}`);
    } catch (e) { bracketWarnings.push(`SL: ${e.message}`); }
  }
  if (Number(order.tp) > 0) {
    try {
      const tpRes = await kiteRequest(creds, 'POST', '/orders/regular', {
        exchange: order.exchange || 'NSE',
        tradingsymbol: cleanSym,
        transaction_type: oppSide,
        quantity: form.quantity,
        product: form.product,
        order_type: 'LIMIT',
        price: String(Number(order.tp)),
        validity: 'DAY'
      });
      if (tpRes.ok) tpOrderId = String(tpRes.data?.data?.order_id || '');
      else bracketWarnings.push(`TP: ${(tpRes.data && tpRes.data.message) || 'rejected'}`);
    } catch (e) { bracketWarnings.push(`TP: ${e.message}`); }
  }

  const out = { orderId: mainOrderId, raw: res.data };
  if (slOrderId) out.slOrderId = slOrderId;
  if (tpOrderId) out.tpOrderId = tpOrderId;
  if (bracketWarnings.length) out.bracketWarnings = bracketWarnings;
  return out;
}

async function kiteModifyOrder(creds, order) {
  const form = {
    order_type: 'LIMIT',
    price: String(order.price)
  };
  if (Number.isFinite(Number(order.qty)) && Number(order.qty) > 0) {
    form.quantity = String(Math.max(1, Math.round(Number(order.qty))));
  }
  const res = await kiteRequest(creds, 'PUT', `/orders/regular/${encodeURIComponent(order.orderId)}`, form);
  if (!res.ok) throw new Error((res.data && res.data.message) || 'Kite modify failed');
  return { orderId: String(res.data?.data?.order_id || order.orderId), price: Number(order.price), raw: res.data };
}

async function kiteCancelOrder(creds, orderId) {
  const res = await kiteRequest(creds, 'DELETE', `/orders/regular/${encodeURIComponent(orderId)}`);
  if (!res.ok) throw new Error((res.data && res.data.message) || 'Kite cancel failed');
  return { cancelled: true };
}

// ---------- DHANHQ v2 ----------
async function dhanRequest(creds, method, path, bodyObj = null) {
  const body = bodyObj ? JSON.stringify(bodyObj) : null;
  return httpsRequest(`https://api.dhan.co/v2${path}`, {
    method,
    headers: {
      'access-token': creds.accessToken,
      'client-id': creds.clientId,
      'Content-Type': 'application/json'
    },
    body
  });
}

async function dhanState(creds) {
  const [fRes, pRes, oRes] = await Promise.all([
    dhanRequest(creds, 'GET', '/fundlimit'),
    dhanRequest(creds, 'GET', '/positions'),
    dhanRequest(creds, 'GET', '/orders')
  ]);
  if (!fRes.ok) throw new Error((fRes.data && (fRes.data.errorMessage || fRes.data.message)) || 'DhanHQ auth failed');
  const avail = Number(fRes.data?.availabelBalance || fRes.data?.availableBalance || 0);
  const positions = (Array.isArray(pRes.data) ? pRes.data : [])
    .filter(p => Number(p.netQty) !== 0)
    .map(p => ({
      symbol: p.tradingSymbol,
      side: Number(p.netQty) > 0 ? 'BUY' : 'SELL',
      qty: Math.abs(Number(p.netQty)),
      entryPrice: Number(p.costPrice) || 0,
      pnl: Number(p.unrealizedProfit) || 0
    }));
  const orders = (Array.isArray(oRes.data) ? oRes.data : [])
    .filter(o => ['PENDING', 'TRANSIT'].includes(String(o.orderStatus || '').toUpperCase()))
    .map(o => ({
      id: String(o.orderId),
      symbol: o.tradingSymbol,
      side: o.transactionType,
      type: o.orderType,
      qty: Number(o.quantity) || 0,
      price: Number(o.price) || 0,
      status: o.orderStatus
    }));
  return {
    balanceLabel: `₹${avail.toFixed(2)}`,
    equity: avail,
    positions,
    orders
  };
}

async function dhanPlaceOrder(creds, order) {
  if (!order.securityId) {
    throw new Error('DhanHQ requires securityId (e.g. 1333 for HDFCBANK) in Advanced/Security ID field');
  }
  const payload = {
    dhanClientId: creds.clientId,
    transactionType: order.side.toUpperCase(),
    exchangeSegment: order.exchangeSegment || 'NSE_EQ',
    productType: order.product || 'INTRADAY',
    orderType: order.orderType === 'LIMIT' ? 'LIMIT' : 'MARKET',
    validity: 'DAY',
    securityId: String(order.securityId),
    quantity: Math.max(1, Math.round(Number(order.qty) || 1)),
    price: order.orderType === 'LIMIT' ? Number(order.price) : 0
  };
  const res = await dhanRequest(creds, 'POST', '/orders', payload);
  if (!res.ok) throw new Error((res.data && (res.data.errorMessage || JSON.stringify(res.data))) || 'DhanHQ order rejected');
  const mainOrderId = String(res.data?.orderId || '');
  const oppSide = order.side.toUpperCase() === 'BUY' ? 'SELL' : 'BUY';
  const bracketWarnings = [];
  let slOrderId = null;
  let tpOrderId = null;

  if (Number(order.sl) > 0) {
    try {
      const slRes = await dhanRequest(creds, 'POST', '/orders', {
        dhanClientId: creds.clientId,
        transactionType: oppSide,
        exchangeSegment: payload.exchangeSegment,
        productType: payload.productType,
        orderType: 'STOP_LOSS_MARKET',
        validity: 'DAY',
        securityId: payload.securityId,
        quantity: payload.quantity,
        price: 0,
        triggerPrice: Number(order.sl)
      });
      if (slRes.ok) slOrderId = String(slRes.data?.orderId || '');
      else bracketWarnings.push(`SL: ${(slRes.data && slRes.data.errorMessage) || 'rejected'}`);
    } catch (e) { bracketWarnings.push(`SL: ${e.message}`); }
  }
  if (Number(order.tp) > 0) {
    try {
      const tpRes = await dhanRequest(creds, 'POST', '/orders', {
        dhanClientId: creds.clientId,
        transactionType: oppSide,
        exchangeSegment: payload.exchangeSegment,
        productType: payload.productType,
        orderType: 'LIMIT',
        validity: 'DAY',
        securityId: payload.securityId,
        quantity: payload.quantity,
        price: Number(order.tp)
      });
      if (tpRes.ok) tpOrderId = String(tpRes.data?.orderId || '');
      else bracketWarnings.push(`TP: ${(tpRes.data && tpRes.data.errorMessage) || 'rejected'}`);
    } catch (e) { bracketWarnings.push(`TP: ${e.message}`); }
  }

  const out = { orderId: mainOrderId, raw: res.data };
  if (slOrderId) out.slOrderId = slOrderId;
  if (tpOrderId) out.tpOrderId = tpOrderId;
  if (bracketWarnings.length) out.bracketWarnings = bracketWarnings;
  return out;
}

async function dhanModifyOrder(creds, order) {
  const payload = {
    dhanClientId: creds.clientId,
    orderId: String(order.orderId),
    orderType: 'LIMIT',
    validity: 'DAY',
    price: Number(order.price)
  };
  if (Number.isFinite(Number(order.qty)) && Number(order.qty) > 0) {
    payload.quantity = Math.max(1, Math.round(Number(order.qty)));
  }
  const res = await dhanRequest(creds, 'PUT', `/orders/${encodeURIComponent(order.orderId)}`, payload);
  if (!res.ok) throw new Error((res.data && (res.data.errorMessage || JSON.stringify(res.data))) || 'DhanHQ modify failed');
  return { orderId: String(res.data?.orderId || order.orderId), price: Number(order.price), raw: res.data };
}

async function dhanCancelOrder(creds, orderId) {
  const res = await dhanRequest(creds, 'DELETE', `/orders/${encodeURIComponent(orderId)}`);
  if (!res.ok) throw new Error('DhanHQ cancel failed');
  return { cancelled: true };
}

// ---------- UPSTOX v2 ----------
async function upstoxRequest(creds, method, path, bodyObj = null) {
  const body = bodyObj ? JSON.stringify(bodyObj) : null;
  const headers = {
    'Accept': 'application/json',
    'Authorization': `Bearer ${creds.accessToken}`
  };
  if (body) headers['Content-Type'] = 'application/json';
  return httpsRequest(`https://api.upstox.com/v2${path}`, { method, headers, body });
}

async function upstoxState(creds) {
  const [fRes, pRes, oRes] = await Promise.all([
    upstoxRequest(creds, 'GET', '/user/get-funds-and-margin?segment=SEC'),
    upstoxRequest(creds, 'GET', '/portfolio/short-term-positions'),
    upstoxRequest(creds, 'GET', '/order/retrieve-all')
  ]);
  if (!fRes.ok) throw new Error((fRes.data && (fRes.data.errors?.[0]?.message || fRes.data.message)) || 'Upstox auth failed');
  const eq = Number(fRes.data?.data?.equity?.available_margin || 0);
  const positions = (Array.isArray(pRes.data?.data) ? pRes.data.data : [])
    .filter(p => Number(p.quantity) !== 0)
    .map(p => ({
      symbol: p.tradingsymbol || p.instrument_token,
      side: Number(p.quantity) > 0 ? 'BUY' : 'SELL',
      qty: Math.abs(Number(p.quantity)),
      entryPrice: Number(p.average_price) || 0,
      pnl: Number(p.pnl) || 0
    }));
  const orders = (Array.isArray(oRes.data?.data) ? oRes.data.data : [])
    .filter(o => ['open', 'trigger pending', 'validation pending'].includes(String(o.status || '').toLowerCase()))
    .map(o => ({
      id: String(o.order_id),
      symbol: o.tradingsymbol || o.instrument_token,
      side: String(o.transaction_type || '').toUpperCase(),
      type: String(o.order_type || '').toUpperCase(),
      qty: Number(o.quantity) || 0,
      price: Number(o.price) || 0,
      status: o.status
    }));
  return { balanceLabel: `₹${eq.toFixed(2)}`, equity: eq, positions, orders };
}

async function upstoxPlaceOrder(creds, order) {
  const token = order.instrumentToken || order.securityId || order.symbol;
  const payload = {
    quantity: Math.max(1, Math.round(Number(order.qty) || 1)),
    product: order.product || 'I',
    validity: 'DAY',
    price: order.orderType === 'LIMIT' ? Number(order.price) : 0,
    instrument_token: String(token),
    order_type: order.orderType === 'LIMIT' ? 'LIMIT' : 'MARKET',
    transaction_type: order.side.toUpperCase(),
    disclosed_quantity: 0,
    trigger_price: 0,
    is_amo: false
  };
  const res = await upstoxRequest(creds, 'POST', '/order/place', payload);
  if (!res.ok) throw new Error((res.data && (res.data.errors?.[0]?.message || JSON.stringify(res.data))) || 'Upstox order rejected');
  return { orderId: String(res.data?.data?.order_id || ''), raw: res.data };
}

async function upstoxModifyOrder(creds, order) {
  const res = await upstoxRequest(creds, 'PUT', '/order/modify', {
    order_id: String(order.orderId),
    order_type: 'LIMIT',
    validity: 'DAY',
    price: Number(order.price),
    quantity: Math.max(1, Math.round(Number(order.qty) || 1)),
    trigger_price: 0
  });
  if (!res.ok) throw new Error((res.data && res.data.errors?.[0]?.message) || 'Upstox modify failed');
  return { orderId: String(res.data?.data?.order_id || order.orderId), price: Number(order.price) };
}

async function upstoxCancelOrder(creds, orderId) {
  const res = await upstoxRequest(creds, 'DELETE', `/order/cancel?order_id=${encodeURIComponent(orderId)}`);
  if (!res.ok) throw new Error('Upstox cancel failed');
  return { cancelled: true };
}

// ---------- OAUTH 1-CLICK LOGIN STATE ----------
const oauthPending = new Map();
const OAUTH_TTL_MS = 10 * 60 * 1000;

function pruneOAuthStates() {
  const now = Date.now();
  for (const [k, v] of oauthPending.entries()) {
    if (!v || (now - v.createdAt) > OAUTH_TTL_MS) oauthPending.delete(k);
  }
  while (oauthPending.size >= 200) {
    oauthPending.delete(oauthPending.keys().next().value);
  }
}

function createBrokerOAuthStart({ broker, apiKey = '', apiSecret = '', redirectUri = '' } = {}) {
  pruneOAuthStates();
  const id = String(broker || '').toLowerCase().trim();
  const envKeys = {
    zerodha: { k: process.env.KITE_API_KEY || '', s: process.env.KITE_API_SECRET || '' },
    upstox: { k: process.env.UPSTOX_CLIENT_ID || '', s: process.env.UPSTOX_CLIENT_SECRET || '' },
    dhan: { k: process.env.DHAN_CLIENT_ID || '', s: '' }
  };
  const cfg = envKeys[id];
  if (!cfg) throw new Error(`OAuth login is supported for: zerodha, upstox, dhan (not ${broker})`);
  const resolvedKey = String(apiKey || cfg.k || '').trim();
  const resolvedSecret = String(apiSecret || cfg.s || '').trim();
  if (!resolvedKey) {
    throw new Error(`Missing ${id.toUpperCase()} API Key / Client ID (supply in dialog or set server env var)`);
  }

  const state = crypto.randomBytes(18).toString('hex');
  oauthPending.set(state, { broker: id, apiKey: resolvedKey, apiSecret: resolvedSecret, redirectUri, createdAt: Date.now() });

  let authUrl = '';
  if (id === 'zerodha') {
    authUrl = `https://kite.zerodha.com/connect/login?v=3&api_key=${encodeURIComponent(resolvedKey)}&redirect_params=${encodeURIComponent('state=' + state + '&broker=zerodha')}`;
  } else if (id === 'upstox') {
    authUrl = `https://api.upstox.com/v2/login/authorization/dialog?response_type=code&client_id=${encodeURIComponent(resolvedKey)}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(state)}`;
  } else if (id === 'dhan') {
    authUrl = `https://web.dhan.co/?client_id=${encodeURIComponent(resolvedKey)}&state=${encodeURIComponent(state)}`;
  }
  return { ok: true, broker: id, state, authUrl };
}

async function completeBrokerOAuthCallback({ state = '', request_token = '', code = '' } = {}) {
  pruneOAuthStates();
  const pending = oauthPending.get(String(state || ''));
  if (!pending) throw new Error('Invalid or expired OAuth state token');
  oauthPending.delete(String(state));

  if (pending.broker === 'zerodha') {
    if (!request_token) throw new Error('Missing request_token from Kite Connect redirect');
    if (!pending.apiSecret) throw new Error('Kite API Secret required to exchange request_token');
    const checksum = crypto.createHash('sha256').update(pending.apiKey + request_token + pending.apiSecret).digest('hex');
    const form = new URLSearchParams({
      api_key: pending.apiKey,
      request_token: String(request_token),
      checksum
    }).toString();
    const res = await httpsRequest('https://api.kite.trade/session/token', {
      method: 'POST',
      headers: { 'X-Kite-Version': '3', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form
    });
    const accessToken = res.data?.data?.access_token;
    if (!res.ok || !accessToken) {
      throw new Error((res.data && res.data.message) || 'Kite OAuth token exchange failed');
    }
    return connectBroker({ broker: 'zerodha', credentials: { apiKey: pending.apiKey, accessToken }, dryRun: false });
  }

  if (pending.broker === 'upstox') {
    if (!code) throw new Error('Missing authorization code from Upstox redirect');
    if (!pending.apiSecret) throw new Error('Upstox Client Secret required to exchange code');
    const form = new URLSearchParams({
      code: String(code),
      client_id: pending.apiKey,
      client_secret: pending.apiSecret,
      redirect_uri: pending.redirectUri || '',
      grant_type: 'authorization_code'
    }).toString();
    const res = await httpsRequest('https://api.upstox.com/v2/login/authorization/token', {
      method: 'POST',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form
    });
    const accessToken = res.data?.access_token;
    if (!res.ok || !accessToken) {
      throw new Error((res.data && res.data.errors?.[0]?.message) || 'Upstox OAuth token exchange failed');
    }
    return connectBroker({ broker: 'upstox', credentials: { apiKey: pending.apiKey, accessToken }, dryRun: false });
  }

  throw new Error(`OAuth callback exchange not applicable for ${pending.broker}`);
}

// ---------- SESSION MANAGER ----------
async function connectBroker({ broker, credentials = {}, dryRun = false }) {
  pruneExpiredSessions();
  const id = String(broker || '').toLowerCase().trim();
  const validBrokers = ['delta', 'binance_spot', 'binance_futures', 'zerodha', 'dhan', 'upstox'];
  if (!validBrokers.includes(id)) {
    throw new Error(`Unsupported broker: ${broker}. Supported: ${validBrokers.join(', ')}`);
  }
  if (!dryRun) {
    const c = credentials || {};
    if ((id === 'delta' || id.startsWith('binance')) && (!c.apiKey || !c.apiSecret)) {
      throw new Error('API Key and API Secret are required for live connection');
    }
    if (id === 'zerodha' && (!c.apiKey || !c.accessToken)) {
      throw new Error('Kite API Key and Access Token are required');
    }
    if (id === 'dhan' && (!c.clientId || !c.accessToken)) {
      throw new Error('Dhan Client ID and Access Token are required');
    }
    if (id === 'upstox' && !c.accessToken) {
      throw new Error('Upstox Access Token is required');
    }
  }

  const isInr = id === 'zerodha' || id === 'dhan' || id === 'upstox';
  const sessionId = 'brk_' + crypto.randomBytes(12).toString('hex');
  const session = {
    sessionId,
    broker: id,
    dryRun: Boolean(dryRun),
    credentials,
    dryOrders: [],
    dryPositions: [],
    dryEquity: isInr ? 100000 : 10000,
    dryRealized: 0,
    createdAt: Date.now()
  };

  let state;
  if (session.dryRun) {
    state = {
      balanceLabel: `${isInr ? '₹' : '$'}${session.dryEquity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Dry-Run)`,
      equity: session.dryEquity,
      realized: 0,
      positions: [],
      orders: []
    };
  } else {
    state = await fetchBrokerState(session);
  }

  sessions.set(sessionId, session);
  return { sessionId, broker: id, dryRun: session.dryRun, state };
}

async function fetchBrokerState(session) {
  if (!session) throw new Error('Broker session not found');
  if (session.dryRun) {
    const isInr = session.broker === 'zerodha' || session.broker === 'dhan' || session.broker === 'upstox';
    const eq = Number((session.dryEquity + (session.dryRealized || 0)).toFixed(2));
    return {
      balanceLabel: `${isInr ? '₹' : '$'}${eq.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Dry-Run)`,
      equity: eq,
      realized: Number((session.dryRealized || 0).toFixed(2)),
      positions: session.dryPositions,
      orders: session.dryOrders
    };
  }
  const c = session.credentials;
  switch (session.broker) {
    case 'delta': return deltaState(c);
    case 'binance_spot': return binanceState(c, false);
    case 'binance_futures': return binanceState(c, true);
    case 'zerodha': return kiteState(c);
    case 'dhan': return dhanState(c);
    case 'upstox': return upstoxState(c);
    default: throw new Error('Unsupported broker');
  }
}

async function getSessionState(sessionId) {
  const s = sessions.get(String(sessionId || ''));
  if (!s || (Date.now() - s.createdAt) > BROKER_SESSION_TTL_MS) {
    if (s) sessions.delete(s.sessionId);
    throw new Error('Session expired or not connected');
  }
  const state = await fetchBrokerState(s);
  return { sessionId: s.sessionId, broker: s.broker, dryRun: s.dryRun, state };
}

async function placeBrokerOrder(sessionId, order) {
  const s = sessions.get(String(sessionId || ''));
  if (!s || (Date.now() - s.createdAt) > BROKER_SESSION_TTL_MS) {
    if (s) sessions.delete(s.sessionId);
    throw new Error('Broker not connected');
  }
  if (!order || !order.symbol || !order.side) throw new Error('Symbol and side required');
  const side = String(order.side).toUpperCase();
  if (side !== 'BUY' && side !== 'SELL') throw new Error('Order side must be BUY or SELL');
  const qty = Number(order.qty);
  if (!Number.isFinite(qty) || qty <= 0) throw new Error('Valid positive quantity is required');
  const orderType = String(order.orderType || 'MARKET').toUpperCase() === 'LIMIT' ? 'LIMIT' : 'MARKET';
  const price = Number(order.price);
  if (orderType === 'LIMIT' && (!Number.isFinite(price) || price <= 0)) {
    throw new Error('Valid positive Limit Price is required for LIMIT orders');
  }
  const rawSl = Number(order.sl);
  const rawTp = Number(order.tp);
  const rawTrailOff = Number(order.trailOffset);
  const rawTrailPct = Number(order.trailPct);
  const trailOffset = Number.isFinite(rawTrailOff) && rawTrailOff > 0 ? rawTrailOff : 0;
  const trailPct = Number.isFinite(rawTrailPct) && rawTrailPct > 0 ? rawTrailPct : 0;
  let sl = Number.isFinite(rawSl) && rawSl > 0 ? rawSl : null;
  if (!sl && (trailOffset > 0 || trailPct > 0) && Number.isFinite(price) && price > 0) {
    sl = side === 'BUY'
      ? (trailOffset > 0 ? price - trailOffset : price * (1 - trailPct / 100))
      : (trailOffset > 0 ? price + trailOffset : price * (1 + trailPct / 100));
  }
  const tp = Number.isFinite(rawTp) && rawTp > 0 ? rawTp : null;
  const oco = order.oco !== false && Boolean(sl && tp);
  const cleanOrder = {
    ...order,
    symbol: assertSafeBrokerToken(order.symbol, 'symbol').toUpperCase(),
    side,
    qty,
    orderType,
    price,
    sl,
    tp,
    oco,
    trailOffset,
    trailPct
  };

  if (s.dryRun) {
    const oid = 'dry_' + crypto.randomBytes(4).toString('hex');
    const oppSide = cleanOrder.side === 'BUY' ? 'SELL' : 'BUY';
    const ocoGroup = oco ? ('oco_' + oid) : null;
    const trail = (trailOffset > 0 || trailPct > 0)
      ? { offset: trailOffset, pct: trailPct, peakPrice: cleanOrder.price || 0, entrySide: cleanOrder.side }
      : null;
    let slOrderId = null;
    let tpOrderId = null;
    if (cleanOrder.orderType === 'LIMIT') {
      s.dryOrders.push({
        id: oid,
        ocoGroup,
        symbol: cleanOrder.symbol,
        side: cleanOrder.side,
        type: 'LIMIT',
        qty: cleanOrder.qty,
        price: cleanOrder.price,
        sl: cleanOrder.sl,
        tp: cleanOrder.tp,
        status: 'OPEN (DRY-RUN)'
      });
    } else {
      s.dryPositions.push({
        id: oid,
        ocoGroup,
        symbol: cleanOrder.symbol,
        side: cleanOrder.side,
        qty: cleanOrder.qty,
        entryPrice: cleanOrder.price || 0,
        sl: cleanOrder.sl,
        tp: cleanOrder.tp,
        pnl: 0
      });
    }
    if (cleanOrder.sl) {
      slOrderId = 'dry_sl_' + crypto.randomBytes(4).toString('hex');
      s.dryOrders.push({
        id: slOrderId,
        parentOrderId: oid,
        ocoGroup,
        trail,
        tag: 'SL',
        symbol: cleanOrder.symbol,
        side: oppSide,
        type: 'STOP_MARKET',
        qty: cleanOrder.qty,
        price: cleanOrder.sl,
        status: trail ? 'TRAILING SL (DRY-RUN)' : 'ARMED SL (DRY-RUN)'
      });
    }
    if (cleanOrder.tp) {
      tpOrderId = 'dry_tp_' + crypto.randomBytes(4).toString('hex');
      s.dryOrders.push({
        id: tpOrderId,
        parentOrderId: oid,
        ocoGroup,
        tag: 'TP',
        symbol: cleanOrder.symbol,
        side: oppSide,
        type: 'TAKE_PROFIT_MARKET',
        qty: cleanOrder.qty,
        price: cleanOrder.tp,
        status: 'ARMED TP (DRY-RUN)'
      });
    }
    return { ok: true, dryRun: true, orderId: oid, slOrderId, tpOrderId, ocoGroup };
  }

  const c = s.credentials;
  switch (s.broker) {
    case 'delta': return { ok: true, ...(await deltaPlaceOrder(c, cleanOrder)) };
    case 'binance_spot': return { ok: true, ...(await binancePlaceOrder(c, false, cleanOrder)) };
    case 'binance_futures': return { ok: true, ...(await binancePlaceOrder(c, true, cleanOrder)) };
    case 'zerodha': return { ok: true, ...(await kitePlaceOrder(c, cleanOrder)) };
    case 'dhan': return { ok: true, ...(await dhanPlaceOrder(c, cleanOrder)) };
    case 'upstox': return { ok: true, ...(await upstoxPlaceOrder(c, cleanOrder)) };
    default: throw new Error('Unsupported broker');
  }
}

async function modifyBrokerOrder(sessionId, order) {
  const s = sessions.get(String(sessionId || ''));
  if (!s || (Date.now() - s.createdAt) > BROKER_SESSION_TTL_MS) {
    if (s) sessions.delete(s.sessionId);
    throw new Error('Broker not connected');
  }
  if (!order || !order.orderId) throw new Error('orderId is required');
  assertSafeBrokerToken(order.orderId, 'orderId');
  const price = Number(order.price);
  if (!Number.isFinite(price) || price <= 0) throw new Error('Valid positive price is required');

  if (s.dryRun) {
    const target = s.dryOrders.find(o => o.id === String(order.orderId));
    if (!target) throw new Error(`Order ${order.orderId} not found`);
    target.price = price;
    if (Number.isFinite(Number(order.qty)) && Number(order.qty) > 0) {
      target.qty = Number(order.qty);
    }
    return { ok: true, dryRun: true, orderId: target.id, price: target.price };
  }

  const c = s.credentials;
  const payload = { ...order, price };
  switch (s.broker) {
    case 'delta': return { ok: true, ...(await deltaModifyOrder(c, payload)) };
    case 'binance_spot': return { ok: true, ...(await binanceModifyOrder(c, false, payload)) };
    case 'binance_futures': return { ok: true, ...(await binanceModifyOrder(c, true, payload)) };
    case 'zerodha': return { ok: true, ...(await kiteModifyOrder(c, payload)) };
    case 'dhan': return { ok: true, ...(await dhanModifyOrder(c, payload)) };
    case 'upstox': return { ok: true, ...(await upstoxModifyOrder(c, payload)) };
    default: throw new Error('Unsupported broker');
  }
}

async function cancelBrokerOrder(sessionId, orderId, symbol) {
  const s = sessions.get(String(sessionId || ''));
  if (!s || (Date.now() - s.createdAt) > BROKER_SESSION_TTL_MS) {
    if (s) sessions.delete(s.sessionId);
    throw new Error('Broker not connected');
  }
  const cleanOrderId = assertSafeBrokerToken(orderId, 'orderId');
  if (s.dryRun) {
    s.dryOrders = s.dryOrders.filter(o => o.id !== cleanOrderId && o.parentOrderId !== cleanOrderId);
    return { ok: true, cancelled: true };
  }
  const c = s.credentials;
  switch (s.broker) {
    case 'delta': return { ok: true, ...(await deltaCancelOrder(c, cleanOrderId, symbol)) };
    case 'binance_spot': return { ok: true, ...(await binanceCancelOrder(c, false, cleanOrderId, symbol)) };
    case 'binance_futures': return { ok: true, ...(await binanceCancelOrder(c, true, cleanOrderId, symbol)) };
    case 'zerodha': return { ok: true, ...(await kiteCancelOrder(c, cleanOrderId)) };
    case 'dhan': return { ok: true, ...(await dhanCancelOrder(c, cleanOrderId)) };
    case 'upstox': return { ok: true, ...(await upstoxCancelOrder(c, cleanOrderId)) };
    default: throw new Error('Unsupported broker');
  }
}

/**
 * Evaluates live ticks against Dry-Run LIMIT fills, Trailing Stop-Loss ratcheting,
 * and OCO (One-Cancels-Other) protective SL/TP execution.
 */
async function processBrokerAutomationTick(symbol, rawPrice) {
  const sym = String(symbol || '').toUpperCase().trim();
  const price = Number(rawPrice);
  if (!sym || !Number.isFinite(price) || price <= 0) return { triggered: [] };
  const triggered = [];

  for (const s of sessions.values()) {
    if (!s || !s.dryRun) continue;

    // 1. Update open position mark-to-market unrealized P&L
    for (const p of s.dryPositions) {
      if (p.symbol !== sym) continue;
      if (p.entryPrice > 0) {
        p.pnl = p.side === 'BUY' ? (price - p.entryPrice) * p.qty : (p.entryPrice - price) * p.qty;
      }
    }

    // 2. Fill pending LIMIT entry orders when crossed
    for (let i = s.dryOrders.length - 1; i >= 0; i--) {
      const o = s.dryOrders[i];
      if (o.symbol !== sym || o.type !== 'LIMIT') continue;
      const shouldFill = o.side === 'BUY' ? (price <= o.price) : (price >= o.price);
      if (!shouldFill) continue;
      s.dryOrders.splice(i, 1);
      s.dryPositions.push({
        id: o.id,
        ocoGroup: o.ocoGroup || null,
        symbol: o.symbol,
        side: o.side,
        qty: o.qty,
        entryPrice: o.price,
        sl: o.sl || null,
        tp: o.tp || null,
        pnl: 0
      });
      triggered.push({ sessionId: s.sessionId, event: 'LIMIT_FILL', orderId: o.id, price: o.price });
    }

    // 3. Ratchet Trailing Stop-Loss orders (never loosens)
    for (const o of s.dryOrders) {
      if (o.symbol !== sym || o.tag !== 'SL' || !o.trail) continue;
      const tr = o.trail;
      const isLongPos = tr.entrySide === 'BUY' || o.side === 'SELL';
      if (isLongPos) {
        if (!tr.peakPrice || price > tr.peakPrice) {
          tr.peakPrice = price;
          const nextSl = tr.offset > 0 ? (price - tr.offset) : (price * (1 - tr.pct / 100));
          if (nextSl > o.price) {
            o.price = Number(nextSl.toFixed(6));
            const pos = s.dryPositions.find(p => p.id === o.parentOrderId || (p.ocoGroup && p.ocoGroup === o.ocoGroup));
            if (pos) pos.sl = o.price;
          }
        }
      } else {
        if (!tr.peakPrice || price < tr.peakPrice) {
          tr.peakPrice = price;
          const nextSl = tr.offset > 0 ? (price + tr.offset) : (price * (1 + tr.pct / 100));
          if (nextSl < o.price) {
            o.price = Number(nextSl.toFixed(6));
            const pos = s.dryPositions.find(p => p.id === o.parentOrderId || (p.ocoGroup && p.ocoGroup === o.ocoGroup));
            if (pos) pos.sl = o.price;
          }
        }
      }
    }

    // 4. Execute OCO SL / TP protective orders and auto-cancel opposite OCO sibling
    const closedGroups = new Set();
    for (let i = 0; i < s.dryOrders.length; i++) {
      const o = s.dryOrders[i];
      if (o.symbol !== sym || (o.tag !== 'SL' && o.tag !== 'TP')) continue;
      if (o.ocoGroup && closedGroups.has(o.ocoGroup)) continue;

      const posIdx = s.dryPositions.findIndex(p =>
        p.symbol === sym && (p.id === o.parentOrderId || (o.ocoGroup && p.ocoGroup === o.ocoGroup))
      );
      if (posIdx === -1) continue; // Wait until parent LIMIT fills into an open position

      const pos = s.dryPositions[posIdx];
      const isLongPos = pos.side === 'BUY';
      const hit = o.tag === 'SL'
        ? (isLongPos ? price <= o.price : price >= o.price)
        : (isLongPos ? price >= o.price : price <= o.price);

      if (hit) {
        const realized = pos.entryPrice > 0
          ? (isLongPos ? (o.price - pos.entryPrice) * pos.qty : (pos.entryPrice - o.price) * pos.qty)
          : 0;
        s.dryRealized = (s.dryRealized || 0) + realized;
        s.dryPositions.splice(posIdx, 1);
        if (o.ocoGroup) closedGroups.add(o.ocoGroup);
        triggered.push({
          sessionId: s.sessionId,
          event: o.tag === 'SL' ? 'OCO_SL_HIT' : 'OCO_TP_HIT',
          orderId: o.id,
          ocoGroup: o.ocoGroup,
          fillPrice: o.price,
          realized
        });
      }
    }

    if (closedGroups.size > 0) {
      s.dryOrders = s.dryOrders.filter(o => !o.ocoGroup || !closedGroups.has(o.ocoGroup));
    }
  }
  return { triggered };
}

function disconnectBroker(sessionId) {
  return sessions.delete(String(sessionId || ''));
}

module.exports = {
  connectBroker,
  createBrokerOAuthStart,
  completeBrokerOAuthCallback,
  getSessionState,
  placeBrokerOrder,
  modifyBrokerOrder,
  cancelBrokerOrder,
  processBrokerAutomationTick,
  disconnectBroker
};
