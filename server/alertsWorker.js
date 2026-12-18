const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ALERTS_FILE = path.join(__dirname, '..', 'data', 'server_alerts.json');

class AlertsWorker {
  constructor() {
    this.rules = [];
    this.lastPrices = new Map();
    this.running = false;
    this.timer = null;
    this.marketHub = null;
    this.dispatchWebhook = null;
    this.fetchCandlesForSymbol = null;
    this.loadRules();
  }

  ensureDataDir() {
    const dir = path.dirname(ALERTS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  loadRules() {
    try {
      if (fs.existsSync(ALERTS_FILE)) {
        const raw = fs.readFileSync(ALERTS_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.rules = parsed;
        }
      }
    } catch (err) {
      console.warn('[AlertsWorker] Failed to load rules:', err.message);
      this.rules = [];
    }
  }

  saveRules() {
    try {
      this.ensureDataDir();
      const tmp = ALERTS_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.rules, null, 2), 'utf8');
      fs.renameSync(tmp, ALERTS_FILE);
    } catch (err) {
      // Read-only filesystems (e.g., serverless) stay in-memory safely
      console.warn('[AlertsWorker] Could not persist rules to disk:', err.message);
    }
  }

  listRules(ownerUid = null) {
    const filterOwner = ownerUid ? String(ownerUid).trim() : '';
    const rows = filterOwner
      ? this.rules.filter(r => r.ownerUid === filterOwner)
      : this.rules;
    return rows.map(r => ({
      ...r,
      // Mask sensitive tokens and webhook URLs when listing in API responses
      channels: r.channels ? {
        ...r.channels,
        telegramBotToken: r.channels.telegramBotToken ? '***configured***' : '',
        telegramChatId: r.channels.telegramChatId ? '***paired***' : '',
        discordWebhookUrl: r.channels.discordWebhookUrl ? '***configured***' : '',
        discordUserId: r.channels.discordUserId ? '***paired***' : '',
        customWebhookUrl: r.channels.customWebhookUrl ? '***configured***' : ''
      } : {}
    }));
  }

  isSafeHttpsUrl(rawUrl) {
    try {
      const u = new URL(String(rawUrl || '').trim());
      if (u.protocol !== 'https:' || u.username || u.password) return false;
      const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
      if (!h || h === 'localhost' || h === '0.0.0.0' || h === '::' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) return false;
      if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(h)) return false;
      if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return false;
      if (/^(fe80:|fc00:|fd[0-9a-f]{2}:|ff[0-9a-f]{2}:|::ffff:)/.test(h)) return false;
      return !/^\d+$/.test(h) && !/^0x/i.test(h);
    } catch {
      return false;
    }
  }

  upsertRule(input = {}, callerOwnerUid = null) {
    const symbol = String(input.symbol || '').toUpperCase().trim();
    const condition = String(input.condition || 'crossing').trim();
    const ALLOWED_CONDITIONS = new Set(['crossing', 'crossing_up', 'crossing_down', 'rsi_lt', 'rsi_gt', 'ema_cross_up', 'ema_cross_dn']);
    if (!ALLOWED_CONDITIONS.has(condition)) {
      throw new Error(`Unsupported condition: ${condition}`);
    }
    const target = Number(input.target);
    if (!symbol || symbol.length > 32) throw new Error('Valid symbol is required');
    if (!Number.isFinite(target) && !['ema_cross_up', 'ema_cross_dn'].includes(condition)) {
      throw new Error('Valid numeric target/level is required');
    }

    const ownerUid = String(callerOwnerUid || input.ownerUid || '').trim().slice(0, 128);
    const id = input.id ? String(input.id).slice(0, 64) : ('srv_' + crypto.randomBytes(6).toString('hex'));
    const existingIdx = this.rules.findIndex(r => r.id === id);
    if (existingIdx >= 0 && this.rules[existingIdx].ownerUid && this.rules[existingIdx].ownerUid !== ownerUid) {
      const err = new Error('Forbidden: cannot modify another user alert rule');
      err.statusCode = 403;
      throw err;
    }
    if (this.rules.length >= 200 && existingIdx < 0) {
      throw new Error('Maximum server alert rule limit (200) reached');
    }

    const prevCh = existingIdx >= 0 && this.rules[existingIdx].channels ? this.rules[existingIdx].channels : {};
    const inCh = input.channels || {};
    const resolveSecret = (rawVal, prevVal) => {
      const s = String(rawVal || '').trim();
      if (s === '***configured***' || s === '***paired***') return prevVal || '';
      return s;
    };
    const nextDiscord = resolveSecret(inCh.discordWebhookUrl, prevCh.discordWebhookUrl);
    if (nextDiscord && !/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//i.test(nextDiscord)) {
      throw new Error('Discord Webhook URL must start with https://discord.com/api/webhooks/');
    }
    const nextCustom = resolveSecret(inCh.customWebhookUrl, prevCh.customWebhookUrl);
    if (nextCustom && !this.isSafeHttpsUrl(nextCustom)) {
      throw new Error('Custom Webhook URL must be a valid public HTTPS URL');
    }

    const rule = {
      id,
      ownerUid: existingIdx >= 0 ? (this.rules[existingIdx].ownerUid || ownerUid) : ownerUid,
      symbol,
      exchange: String(input.exchange || 'auto').toLowerCase(),
      condition,
      target: Number.isFinite(target) ? target : 0,
      frequency: input.frequency === 'every' ? 'every' : 'once',
      message: String(input.message || '').slice(0, 300),
      active: input.active !== false,
      triggerCount: existingIdx >= 0 ? (this.rules[existingIdx].triggerCount || 0) : 0,
      lastTriggeredAt: existingIdx >= 0 ? (this.rules[existingIdx].lastTriggeredAt || null) : null,
      createdAt: existingIdx >= 0 ? this.rules[existingIdx].createdAt : new Date().toISOString(),
      expiresAt: input.expiresAt || null,
      channels: {
        emailTo: String(inCh.emailTo || '').trim(),
        useManagedEmail: Boolean(inCh.useManagedEmail),
        telegramChatId: resolveSecret(inCh.telegramChatId, prevCh.telegramChatId),
        telegramBotToken: resolveSecret(inCh.telegramBotToken, prevCh.telegramBotToken),
        useManagedTelegram: Boolean(inCh.useManagedTelegram),
        discordWebhookUrl: nextDiscord,
        discordUserId: resolveSecret(inCh.discordUserId, prevCh.discordUserId),
        useManagedDiscord: Boolean(inCh.useManagedDiscord),
        customWebhookUrl: nextCustom
      }
    };

    if (existingIdx >= 0) {
      this.rules[existingIdx] = rule;
    } else {
      this.rules.unshift(rule);
    }
    this.saveRules();

    if (this.marketHub && /^[A-Z0-9]{4,14}(USDT|USDC|BUSD|BTC)$/.test(symbol)) {
      this.marketHub.addSymbols([symbol]);
    }
    return {
      ...rule,
      channels: {
        ...rule.channels,
        telegramBotToken: rule.channels.telegramBotToken ? '***configured***' : '',
        telegramChatId: rule.channels.telegramChatId ? '***paired***' : '',
        discordWebhookUrl: rule.channels.discordWebhookUrl ? '***configured***' : '',
        discordUserId: rule.channels.discordUserId ? '***paired***' : '',
        customWebhookUrl: rule.channels.customWebhookUrl ? '***configured***' : ''
      }
    };
  }

  deleteRule(id, callerOwnerUid = null) {
    const before = this.rules.length;
    const targetId = String(id || '');
    const owner = callerOwnerUid ? String(callerOwnerUid).trim() : '';
    this.rules = this.rules.filter(r => {
      if (r.id !== targetId) return true;
      if (r.ownerUid && r.ownerUid !== owner) return true;
      if (owner && r.ownerUid !== owner) return true;
      return false;
    });
    if (this.rules.length !== before) {
      this.saveRules();
      return true;
    }
    return false;
  }

  calcRSI(closes, period = 14) {
    if (!Array.isArray(closes)) return null;
    const clean = closes.map(Number).filter(Number.isFinite);
    if (clean.length < period + 2) return null;
    let gains = 0, losses = 0;
    for (let i = 1; i <= period; i++) {
      const diff = clean[i] - clean[i - 1];
      if (diff >= 0) gains += diff;
      else losses -= diff;
    }
    let avgGain = gains / period;
    let avgLoss = losses / period;
    for (let i = period + 1; i < clean.length; i++) {
      const diff = clean[i] - clean[i - 1];
      avgGain = (avgGain * (period - 1) + (diff > 0 ? diff : 0)) / period;
      avgLoss = (avgLoss * (period - 1) + (diff < 0 ? -diff : 0)) / period;
    }
    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  calcEMA(closes, period) {
    if (!Array.isArray(closes) || closes.length < period) return [];
    const k = 2 / (period + 1);
    const out = [closes[0]];
    for (let i = 1; i < closes.length; i++) {
      out.push(closes[i] * k + out[i - 1] * (1 - k));
    }
    return out;
  }

  checkPriceCondition(rule, price, prevPrice) {
    const target = Number(rule.target);
    if (!Number.isFinite(price) || !Number.isFinite(target)) return false;
    const prev = Number.isFinite(prevPrice) ? prevPrice : price;
    switch (rule.condition) {
      case 'crossing':
        return (prev < target && price >= target) || (prev > target && price <= target) ||
          (target !== 0 && Math.abs(price - target) / Math.abs(target) < 0.0002);
      case 'crossing_up':
        return prev <= target && price >= target && price > prev;
      case 'crossing_down':
        return prev >= target && price <= target && price < prev;
      default:
        return false;
    }
  }

  async triggerRule(rule, currentPrice, detailText) {
    const now = Date.now();
    // 60s cooldown for recurring alerts
    if (rule.lastTriggeredAt && (now - new Date(rule.lastTriggeredAt).getTime()) < 60000) {
      return;
    }

    rule.triggerCount = (rule.triggerCount || 0) + 1;
    rule.lastTriggeredAt = new Date(now).toISOString();
    if (rule.frequency !== 'every') {
      rule.active = false;
    }
    this.saveRules();

    const title = `🚨 24/7 Server Alert: ${rule.symbol}`;
    const body = `${rule.symbol} ${detailText} (Price: ${currentPrice})${rule.message ? '\nNote: ' + rule.message : ''}`;

    if (this.marketHub) {
      this.marketHub.broadcastSSE('alert', {
        id: rule.id,
        ownerUid: rule.ownerUid || '',
        symbol: rule.symbol,
        condition: rule.condition,
        target: rule.target,
        price: currentPrice,
        message: rule.message,
        triggeredAt: rule.lastTriggeredAt
      });
    }

    if (this.dispatchWebhook && rule.channels) {
      try {
        await this.dispatchWebhook({
          ...rule.channels,
          ownerUid: rule.ownerUid || '',
          title,
          message: body
        });
      } catch (err) {
        console.warn('[AlertsWorker] Notification dispatch failed:', err.message);
      }
    }
  }

  async onTick(tick) {
    if (!tick || !tick.symbol || !Number.isFinite(tick.price)) return;
    const prev = this.lastPrices.get(tick.symbol);
    if (this.lastPrices.size > 1000) {
      const oldest = this.lastPrices.keys().next().value;
      this.lastPrices.delete(oldest);
    }
    this.lastPrices.set(tick.symbol, tick.price);

    const matching = this.rules.filter(r => r.active && r.symbol === tick.symbol);
    for (const rule of matching) {
      if (rule.expiresAt && Date.now() > new Date(rule.expiresAt).getTime()) {
        rule.active = false;
        this.saveRules();
        continue;
      }
      if (['crossing', 'crossing_up', 'crossing_down'].includes(rule.condition)) {
        if (this.checkPriceCondition(rule, tick.price, prev)) {
          await this.triggerRule(rule, tick.price, `${rule.condition} ${rule.target}`);
        }
      }
    }
  }

  async evaluateAll() {
    const activeRules = this.rules.filter(r => r.active);
    if (activeRules.length === 0) return { evaluated: 0, triggered: 0 };

    let triggered = 0;
    const bySymbol = new Map();
    for (const r of activeRules) {
      if (r.expiresAt && Date.now() > new Date(r.expiresAt).getTime()) {
        r.active = false;
        this.saveRules();
        continue;
      }
      if (!bySymbol.has(r.symbol)) bySymbol.set(r.symbol, []);
      bySymbol.get(r.symbol).push(r);
    }

    for (const [symbol, rules] of bySymbol.entries()) {
      const needsTech = rules.some(r => ['rsi_lt', 'rsi_gt', 'ema_cross_up', 'ema_cross_dn'].includes(r.condition));
      let candles = null;
      let latestPrice = this.marketHub ? (this.marketHub.getLatestTick(symbol)?.price || null) : null;

      if ((needsTech || !latestPrice) && this.fetchCandlesForSymbol) {
        try {
          candles = await this.fetchCandlesForSymbol(symbol, rules[0].exchange || 'auto');
          if (Array.isArray(candles) && candles.length > 0) {
            latestPrice = candles[candles.length - 1][4];
            if (this.marketHub) this.marketHub.updateTick(symbol, latestPrice, { source: 'alerts-poll', _skipAlert: true });
          }
        } catch {}
      }

      if (!Number.isFinite(latestPrice)) continue;
      const prev = this.lastPrices.get(symbol);
      if (this.lastPrices.size > 1000) {
        const oldest = this.lastPrices.keys().next().value;
        this.lastPrices.delete(oldest);
      }
      this.lastPrices.set(symbol, latestPrice);

      const closes = Array.isArray(candles) ? candles.map(c => c[4]) : [];
      const rsiVal = (needsTech && closes.length >= 16) ? this.calcRSI(closes, 14) : null;
      const ema9 = (needsTech && closes.length >= 22) ? this.calcEMA(closes, 9) : [];
      const ema21 = (needsTech && closes.length >= 22) ? this.calcEMA(closes, 21) : [];

      for (const rule of rules) {
        let hit = false;
        let detail = `${rule.condition} ${rule.target}`;
        if (['crossing', 'crossing_up', 'crossing_down'].includes(rule.condition)) {
          hit = this.checkPriceCondition(rule, latestPrice, prev);
        } else if (rule.condition === 'rsi_lt' && rsiVal !== null) {
          hit = rsiVal < rule.target;
          detail = `RSI(14)=${rsiVal.toFixed(2)} < ${rule.target}`;
        } else if (rule.condition === 'rsi_gt' && rsiVal !== null) {
          hit = rsiVal > rule.target;
          detail = `RSI(14)=${rsiVal.toFixed(2)} > ${rule.target}`;
        } else if (rule.condition === 'ema_cross_up' && ema9.length >= 2 && ema21.length >= 2) {
          const n = ema9.length - 1;
          hit = ema9[n - 1] <= ema21[n - 1] && ema9[n] > ema21[n];
          detail = 'EMA 9/21 Bull Cross';
        } else if (rule.condition === 'ema_cross_dn' && ema9.length >= 2 && ema21.length >= 2) {
          const n = ema9.length - 1;
          hit = ema9[n - 1] >= ema21[n - 1] && ema9[n] < ema21[n];
          detail = 'EMA 9/21 Bear Cross';
        }

        if (hit) {
          triggered++;
          await this.triggerRule(rule, latestPrice, detail);
        }
      }
    }

    return { evaluated: activeRules.length, triggered };
  }

  start({ marketHub, dispatchWebhook, fetchCandlesForSymbol } = {}) {
    this.marketHub = marketHub || this.marketHub;
    this.dispatchWebhook = dispatchWebhook || this.dispatchWebhook;
    this.fetchCandlesForSymbol = fetchCandlesForSymbol || this.fetchCandlesForSymbol;

    if (this.running) return;
    this.running = true;

    if (this.marketHub) {
      const syms = this.rules.filter(r => r.active).map(r => r.symbol);
      if (syms.length > 0) this.marketHub.addSymbols(syms);
      if (!this._onTickBound) {
        this._onTickBound = (tick) => {
          if (tick && tick._skipAlert) return;
          this.onTick(tick).catch(() => {});
        };
      }
      this.marketHub.off ? this.marketHub.off('tick', this._onTickBound) : this.marketHub.removeListener('tick', this._onTickBound);
      this.marketHub.on('tick', this._onTickBound);
    }

    this._evaluating = false;
    this.timer = setInterval(() => {
      if (this._evaluating) return;
      this._evaluating = true;
      this.evaluateAll().catch(() => {}).finally(() => { this._evaluating = false; });
    }, 15000);
    if (this.timer.unref) this.timer.unref();
  }

  stop() {
    this.running = false;
    clearInterval(this.timer);
    if (this.marketHub && this._onTickBound) {
      this.marketHub.removeListener('tick', this._onTickBound);
    }
  }
}

module.exports = new AlertsWorker();
