/**
 * Shared Server-Sent Events (SSE) Market Stream Consumer (#6)
 * Shares a single upstream server WebSocket across all tabs/clients.
 */
class MarketStreamClient {
  constructor() {
    this.es = null;
    this.symbols = new Set();
    this.listeners = new Set();
    this.alertListeners = new Set();
    this.connected = false;
    this.reconnectTimer = null;
  }

  subscribe(symbols = []) {
    let changed = false;
    for (const s of symbols) {
      const clean = String(s || '').toUpperCase().trim();
      if (clean && !this.symbols.has(clean)) {
        this.symbols.add(clean);
        changed = true;
      }
    }
    if (changed || !this.es) {
      this.connect();
    }
  }

  onTick(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onServerAlert(fn) {
    this.alertListeners.add(fn);
    return () => this.alertListeners.delete(fn);
  }

  connect() {
    clearTimeout(this.reconnectTimer);
    if (this.es) {
      try { this.es.close(); } catch {}
      this.es = null;
    }

    const list = Array.from(this.symbols).slice(0, 30);
    const qs = list.length ? `?symbols=${encodeURIComponent(list.join(','))}` : '';
    try {
      const es = new EventSource(`/api/stream${qs}`);
      this.es = es;

      es.addEventListener('hello', (e) => {
        this.connected = true;
        try {
          const data = JSON.parse(e.data);
          if (Array.isArray(data.snapshot)) {
            data.snapshot.forEach(t => this.listeners.forEach(fn => fn(t)));
          }
        } catch {}
      });

      es.addEventListener('tick', (e) => {
        try {
          const tick = JSON.parse(e.data);
          this.listeners.forEach(fn => fn(tick));
        } catch {}
      });

      es.addEventListener('alert', (e) => {
        try {
          const alertEv = JSON.parse(e.data);
          this.alertListeners.forEach(fn => fn(alertEv));
        } catch {}
      });

      es.onerror = () => {
        this.connected = false;
        try { es.close(); } catch {}
        this.es = null;
        this.reconnectTimer = setTimeout(() => this.connect(), 6000);
      };
    } catch {
      this.connected = false;
    }
  }
}

export const marketStream = new MarketStreamClient();
