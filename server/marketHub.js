const tls = require('tls');
const crypto = require('crypto');
const EventEmitter = require('events');
const { createClusterBus } = require('./wsCluster');

/**
 * Shared Market Cache, Request Deduplicator & Upstream WebSocket -> SSE Fan-Out Hub.
 * Zero external npm dependencies (uses Node built-in tls/crypto/events).
 */
class MarketHub extends EventEmitter {
  constructor() {
    super();
    this.setMaxListeners(500);
    this.cache = new Map();
    this.inFlight = new Map();
    this.latestTicks = new Map();
    this.orderflowBuckets = new Map();
    this.sseClients = new Set();
    this.subscribedSymbols = new Set(['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT']);
    this.wsSocket = null;
    this.wsConnected = false;
    this.wsBuffer = Buffer.alloc(0);
    this.reconnectTimer = null;
    this.heartbeatTimer = null;
    this.restFallbackTimer = null;
    this.running = false;
    this.clusterBus = createClusterBus({
      onMessage: (tick) => {
        if (tick && tick.symbol && Number.isFinite(tick.price)) {
          this.updateTick(tick.symbol, tick.price, { ...tick, fromCluster: true });
        }
      }
    });
    this.stats = {
      cacheHits: 0,
      cacheMisses: 0,
      dedupedRequests: 0,
      upstreamTicks: 0,
      sseBroadcasts: 0
    };
  }

  getCached(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    this.stats.cacheHits++;
    return entry.value;
  }

  setCached(key, value, ttlMs = 5000) {
    if (this.cache.size > 1200) {
      // Prune oldest 200 entries to keep memory bounded
      let count = 0;
      for (const k of this.cache.keys()) {
        this.cache.delete(k);
        if (++count >= 200) break;
      }
    }
    this.cache.set(key, { value, expiresAt: Date.now() + ttlMs });
    return value;
  }

  async cachedFetch(key, ttlMs, fetcher) {
    const hit = this.getCached(key);
    if (hit !== null) return hit;

    if (this.inFlight.has(key)) {
      this.stats.dedupedRequests++;
      return this.inFlight.get(key);
    }

    this.stats.cacheMisses++;
    const promise = (async () => {
      try {
        const val = await fetcher();
        if (val !== null && val !== undefined) {
          this.setCached(key, val, ttlMs);
        }
        return val;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }

  updateTick(symbol, price, meta = {}) {
    const sym = String(symbol || '').toUpperCase().trim();
    const px = Number(price);
    if (!sym || !Number.isFinite(px) || px <= 0) return;

    const prev = this.latestTicks.get(sym);
    const tick = {
      symbol: sym,
      price: px,
      prevPrice: prev ? prev.price : px,
      changePct: meta.changePct !== undefined ? Number(meta.changePct) : (prev ? prev.changePct : 0),
      high: meta.high !== undefined ? Number(meta.high) : (prev ? prev.high : px),
      low: meta.low !== undefined ? Number(meta.low) : (prev ? prev.low : px),
      volume: meta.volume !== undefined ? Number(meta.volume) : (prev ? prev.volume : 0),
      source: meta.source || 'hub',
      ts: Date.now()
    };
    if (this.latestTicks.size > 2000 && !this.latestTicks.has(sym)) {
      const oldest = this.latestTicks.keys().next().value;
      this.latestTicks.delete(oldest);
    }
    this.latestTicks.set(sym, tick);
    this.stats.upstreamTicks++;
    if (!meta._skipAlert) {
      this.emit('tick', tick);
    }
    this.broadcastSSE('tick', tick);
    if (!meta.fromCluster && this.clusterBus && this.clusterBus.enabled) {
      this.clusterBus.publish(tick);
    }
  }

  getLatestTick(symbol) {
    return this.latestTicks.get(String(symbol || '').toUpperCase().trim()) || null;
  }

  /**
   * Records an individual trade tick (e.g. Binance @aggTrade or NSE/Polygon WS trade print)
   * into bounded 1-minute per-price-level orderflow footprint buckets.
   */
  recordTickTrade(symbol, rawPrice, rawQty, isBuyerMaker = false, tsMs = Date.now()) {
    const sym = String(symbol || '').toUpperCase().trim();
    const price = Number(rawPrice);
    const qty = Number(rawQty);
    if (!sym || !Number.isFinite(price) || price <= 0 || !Number.isFinite(qty) || qty <= 0) return null;

    if (!this.orderflowBuckets.has(sym)) {
      if (this.orderflowBuckets.size >= 30) {
        this.orderflowBuckets.delete(this.orderflowBuckets.keys().next().value);
      }
      this.orderflowBuckets.set(sym, new Map());
    }
    const symMap = this.orderflowBuckets.get(sym);
    const tsSec = Math.floor((Number(tsMs) > 1e11 ? Number(tsMs) : Number(tsMs) * 1000) / 60000) * 60;
    let bucket = symMap.get(tsSec);
    if (!bucket) {
      if (symMap.size >= 180) {
        symMap.delete(symMap.keys().next().value);
      }
      bucket = { time: tsSec, buyVol: 0, sellVol: 0, bins: new Map() };
      symMap.set(tsSec, bucket);
    }

    const step = Math.pow(10, Math.floor(Math.log10(price)) - 3);
    const safeStep = Number.isFinite(step) && step > 0 ? step : 0.01;
    const priceBin = Number((Math.round(price / safeStep) * safeStep).toPrecision(8));
    let lvl = bucket.bins.get(priceBin);
    if (!lvl) {
      if (bucket.bins.size >= 80) {
        // Merge into nearest existing level if extremely volatile single minute
        const firstKey = bucket.bins.keys().next().value;
        lvl = bucket.bins.get(firstKey);
      } else {
        lvl = { buyVol: 0, sellVol: 0 };
        bucket.bins.set(priceBin, lvl);
      }
    }

    if (isBuyerMaker) {
      bucket.sellVol += qty;
      lvl.sellVol += qty;
    } else {
      bucket.buyVol += qty;
      lvl.buyVol += qty;
    }
    return bucket;
  }

  /**
   * Aggregates 1-minute live tick orderflow buckets into target chart timeframe (`tfMinutes`).
   */
  getFootprintBars(symbol, tfMinutes = 15, limit = 60) {
    const sym = String(symbol || '').toUpperCase().trim();
    const symMap = this.orderflowBuckets.get(sym);
    if (!symMap || symMap.size === 0) return [];

    const tfSec = Math.max(60, Math.round(Number(tfMinutes) || 15) * 60);
    const rolled = new Map();
    for (const mBucket of symMap.values()) {
      const parentTs = Math.floor(mBucket.time / tfSec) * tfSec;
      let target = rolled.get(parentTs);
      if (!target) {
        target = { time: parentTs, buyVol: 0, sellVol: 0, bins: new Map() };
        rolled.set(parentTs, target);
      }
      target.buyVol += mBucket.buyVol;
      target.sellVol += mBucket.sellVol;
      for (const [px, bVal] of mBucket.bins.entries()) {
        const cur = target.bins.get(px) || { buyVol: 0, sellVol: 0 };
        cur.buyVol += bVal.buyVol;
        cur.sellVol += bVal.sellVol;
        target.bins.set(px, cur);
      }
    }

    const sorted = Array.from(rolled.values())
      .sort((a, b) => a.time - b.time)
      .slice(-Math.max(1, Math.min(200, Number(limit) || 60)));

    return sorted.map((bar) => {
      let pocPrice = null;
      let maxLvlVol = -1;
      const levels = [];
      for (const [price, lv] of bar.bins.entries()) {
        const tot = lv.buyVol + lv.sellVol;
        if (tot > maxLvlVol) {
          maxLvlVol = tot;
          pocPrice = price;
        }
        levels.push({ price, buyVol: Number(lv.buyVol.toFixed(4)), sellVol: Number(lv.sellVol.toFixed(4)) });
      }
      levels.sort((a, b) => a.price - b.price);
      return {
        time: bar.time,
        buyVol: Number(bar.buyVol.toFixed(4)),
        sellVol: Number(bar.sellVol.toFixed(4)),
        delta: Number((bar.buyVol - bar.sellVol).toFixed(4)),
        pocPrice,
        isRealTick: true,
        levels
      };
    });
  }

  addSymbols(symbols = []) {
    let added = false;
    for (const s of symbols) {
      const clean = String(s || '').toUpperCase().replace(/[^A-Z0-9._-]/g, '');
      if (clean && !this.subscribedSymbols.has(clean) && this.subscribedSymbols.size < 40) {
        this.subscribedSymbols.add(clean);
        added = true;
      }
    }
    if (added && this.running) {
      this.reconnectUpstreamWS();
    }
  }

  broadcastSSE(eventName, payload) {
    if (this.sseClients.size === 0) return;
    const safeEvent = String(eventName || 'message').replace(/[\r\n]+/g, '');
    const msg = `event: ${safeEvent}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.sseClients) {
      if (client.symbols && payload.symbol && !client.symbols.has(payload.symbol)) {
        continue;
      }
      try {
        client.res.write(msg);
        this.stats.sseBroadcasts++;
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  handleSSEConnection(req, res, parsedUrl) {
    if (this.sseClients.size >= 500) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Too many active stream subscribers' }));
      return;
    }
    const rawSyms = String((parsedUrl.query && parsedUrl.query.symbols) || '').trim();
    const symList = rawSyms
      ? rawSyms.split(',').map(s => s.trim().toUpperCase()).filter(Boolean)
      : [];

    if (symList.length > 0) {
      const binanceCandidates = symList.filter(s => /^[A-Z0-9]{4,14}(USDT|USDC|BUSD|BTC)$/.test(s));
      if (binanceCandidates.length > 0) this.addSymbols(binanceCandidates);
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    });

    const client = {
      res,
      symbols: symList.length > 0 ? new Set(symList) : null
    };
    this.sseClients.add(client);

    // Send initial snapshot of known ticks
    const snapshot = [];
    for (const [sym, tick] of this.latestTicks.entries()) {
      if (!client.symbols || client.symbols.has(sym)) snapshot.push(tick);
    }
    res.write(`event: hello\ndata: ${JSON.stringify({ ok: true, wsConnected: this.wsConnected, snapshot })}\n\n`);

    req.on('close', () => {
      this.sseClients.delete(client);
    });
    res.on('close', () => {
      this.sseClients.delete(client);
    });
    res.on('error', () => {
      this.sseClients.delete(client);
    });
  }

  start({ fetchJson } = {}) {
    if (this.running) return;
    this.running = true;
    this._fetchJson = fetchJson || null;
    if (this.clusterBus && this.clusterBus.enabled) this.clusterBus.connect();
    this.connectUpstreamWS();

    this.heartbeatTimer = setInterval(() => {
      for (const client of this.sseClients) {
        try {
          client.res.write(`: ping ${Date.now()}\n\n`);
        } catch {
          this.sseClients.delete(client);
        }
      }
    }, 15000);

    // REST ticker fallback every 6s if WS is not connected
    this._restInFlight = false;
    this.restFallbackTimer = setInterval(async () => {
      if (this.wsConnected || !this._fetchJson || this._restInFlight) return;
      this._restInFlight = true;
      try {
        const syms = Array.from(this.subscribedSymbols).filter(s => s.endsWith('USDT')).slice(0, 20);
        if (syms.length === 0) return;
        const url = `https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(syms))}`;
        const arr = await this._fetchJson(url);
        if (Array.isArray(arr)) {
          for (const item of arr) {
            this.updateTick(item.symbol, parseFloat(item.lastPrice), {
              changePct: parseFloat(item.priceChangePercent),
              high: parseFloat(item.highPrice),
              low: parseFloat(item.lowPrice),
              volume: parseFloat(item.volume),
              source: 'rest-fallback'
            });
          }
        }
      } catch {
        // Ignore transient upstream network errors
      } finally {
        this._restInFlight = false;
      }
    }, 6000);
    if (this.restFallbackTimer.unref) this.restFallbackTimer.unref();
    if (this.heartbeatTimer.unref) this.heartbeatTimer.unref();
  }

  stop() {
    this.running = false;
    clearTimeout(this.reconnectTimer);
    clearInterval(this.heartbeatTimer);
    clearInterval(this.restFallbackTimer);
    if (this.clusterBus) this.clusterBus.stop();
    this.closeUpstreamWS();
  }

  closeUpstreamWS() {
    this.wsConnected = false;
    if (this.wsSocket) {
      const sock = this.wsSocket;
      this.wsSocket = null;
      try { sock.removeAllListeners(); } catch {}
      try { sock.destroy(); } catch {}
    }
    this.wsBuffer = Buffer.alloc(0);
  }

  reconnectUpstreamWS() {
    this.closeUpstreamWS();
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.connectUpstreamWS(), 400);
  }

  connectUpstreamWS() {
    if (!this.running) return;
    this.closeUpstreamWS();

    const syms = Array.from(this.subscribedSymbols)
      .filter(s => /^[A-Z0-9]{4,14}$/.test(s))
      .slice(0, 30);
    const tickerStreams = syms.map(s => `${s.toLowerCase()}@miniTicker`);
    const aggTradeStreams = syms.filter(s => s.endsWith('USDT')).slice(0, 6).map(s => `${s.toLowerCase()}@aggTrade`);
    const streams = [...tickerStreams, ...aggTradeStreams];
    if (streams.length === 0) return;

    const path = `/stream?streams=${streams.join('/')}`;
    const key = crypto.randomBytes(16).toString('base64');
    const socket = tls.connect({ host: 'stream.binance.com', port: 9443, servername: 'stream.binance.com' });
    this.wsSocket = socket;

    let handshakeDone = false;
    socket.on('connect', () => {
      const req = [
        `GET ${path} HTTP/1.1`,
        'Host: stream.binance.com:9443',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Key: ${key}`,
        'Sec-WebSocket-Version: 13',
        '',
        ''
      ].join('\r\n');
      socket.write(req);
    });

    socket.on('data', (chunk) => {
      this.wsBuffer = Buffer.concat([this.wsBuffer, chunk]);
      if (!handshakeDone) {
        const hdrEnd = this.wsBuffer.indexOf('\r\n\r\n');
        if (hdrEnd === -1) return;
        const headerText = this.wsBuffer.slice(0, hdrEnd).toString('utf8');
        const expectedAccept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
        const acceptMatch = headerText.match(/^Sec-WebSocket-Accept:\s*(.+)$/im);
        if (!/^HTTP\/1\.1 101 /i.test(headerText) || !acceptMatch || acceptMatch[1].trim() !== expectedAccept) {
          this.scheduleReconnect();
          return;
        }
        handshakeDone = true;
        this.wsConnected = true;
        this.wsBuffer = this.wsBuffer.slice(hdrEnd + 4);
      }
      this.drainFrames();
    });

    socket.on('error', () => {
      this.wsConnected = false;
    });

    socket.on('close', () => {
      this.wsConnected = false;
      if (this.running) this.scheduleReconnect();
    });
  }

  scheduleReconnect() {
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.connectUpstreamWS(), 5000);
  }

  sendMaskedFrame(opcode, payloadBuf = Buffer.alloc(0)) {
    if (!this.wsSocket || this.wsSocket.destroyed) return;
    const safeBuf = Buffer.isBuffer(payloadBuf) ? payloadBuf : Buffer.from(payloadBuf || '');
    if (safeBuf.length > 65535) return; // Control/client frames capped at 65KB
    const len = safeBuf.length;
    const mask = crypto.randomBytes(4);
    let header;
    if (len < 126) {
      header = Buffer.alloc(6);
      header[0] = 0x80 | opcode;
      header[1] = 0x80 | len;
      mask.copy(header, 2);
    } else {
      header = Buffer.alloc(8);
      header[0] = 0x80 | opcode;
      header[1] = 0x80 | 126;
      header.writeUInt16BE(len, 2);
      mask.copy(header, 4);
    }
    const masked = Buffer.alloc(len);
    for (let i = 0; i < len; i++) masked[i] = safeBuf[i] ^ mask[i % 4];
    try { this.wsSocket.write(Buffer.concat([header, masked])); } catch {}
  }

  drainFrames() {
    while (this.wsBuffer.length >= 2) {
      const b0 = this.wsBuffer[0];
      const b1 = this.wsBuffer[1];
      const opcode = b0 & 0x0f;
      const isMasked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (this.wsBuffer.length < 4) return;
        payloadLen = this.wsBuffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (this.wsBuffer.length < 10) return;
        const bigLen = Number(this.wsBuffer.readBigUInt64BE(2));
        if (!Number.isFinite(bigLen) || bigLen > 10 * 1024 * 1024) {
          this.closeUpstreamWS();
          return;
        }
        payloadLen = bigLen;
        offset = 10;
      }

      const maskLen = isMasked ? 4 : 0;
      if (this.wsBuffer.length < offset + maskLen + payloadLen) return;

      let payload = this.wsBuffer.slice(offset + maskLen, offset + maskLen + payloadLen);
      if (isMasked) {
        const mask = this.wsBuffer.slice(offset, offset + 4);
        const unmasked = Buffer.alloc(payloadLen);
        for (let i = 0; i < payloadLen; i++) unmasked[i] = payload[i] ^ mask[i % 4];
        payload = unmasked;
      }
      this.wsBuffer = this.wsBuffer.slice(offset + maskLen + payloadLen);

      if (opcode === 0x8) {
        this.closeUpstreamWS();
        return;
      } else if (opcode === 0x9) {
        this.sendMaskedFrame(0xA, payload);
      } else if (opcode === 0x1) {
        try {
          const msg = JSON.parse(payload.toString('utf8'));
          const d = msg && msg.data ? msg.data : msg;
          if (d && d.e === 'aggTrade' && d.s && d.p && d.q) {
            const tradePx = parseFloat(d.p);
            const tradeQty = parseFloat(d.q);
            this.recordTickTrade(d.s, tradePx, tradeQty, Boolean(d.m), Number(d.T) || Date.now());
            this.updateTick(d.s, tradePx, { source: 'binance-aggtrade' });
          } else if (d && d.s && d.c) {
            const closePx = parseFloat(d.c);
            const openPx = parseFloat(d.o);
            const pct = openPx > 0 ? ((closePx - openPx) / openPx) * 100 : 0;
            this.updateTick(d.s, closePx, {
              changePct: pct,
              high: parseFloat(d.h),
              low: parseFloat(d.l),
              volume: parseFloat(d.v),
              source: 'binance-ws'
            });
          }
        } catch {}
      }
    }
  }

  getStats() {
    return {
      ...this.stats,
      wsConnected: this.wsConnected,
      sseClients: this.sseClients.size,
      trackedSymbols: this.latestTicks.size,
      cacheSize: this.cache.size
    };
  }
}

module.exports = new MarketHub();
