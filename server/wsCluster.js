// Optional Zero-Dependency Redis Pub/Sub Cluster Broadcaster (RESP2 over built-in net.Socket)
// Activated when REDIS_URL (e.g. redis://127.0.0.1:6379) is configured; no-op in single-node mode.

const net = require('net');
const tls = require('tls');
const os = require('os');

function encodeRespCommand(args) {
  const parts = [`*${args.length}\r\n`];
  for (const arg of args) {
    const s = String(arg);
    parts.push(`$${Buffer.byteLength(s, 'utf8')}\r\n${s}\r\n`);
  }
  return parts.join('');
}

function parseRespPubSubStream(state) {
  const messages = [];
  let buf = state.buffer;
  while (buf.length > 0) {
    // Expect *3\r\n$<len>\r\nmessage\r\n$<len>\r\n<channel>\r\n$<len>\r\n<payload>\r\n
    const firstCr = buf.indexOf('\r\n');
    if (firstCr === -1) break;
    const head = buf.slice(0, firstCr).toString('utf8');
    if (!head.startsWith('*')) {
      buf = buf.slice(firstCr + 2);
      continue;
    }
    const count = parseInt(head.slice(1), 10);
    if (!Number.isFinite(count) || count <= 0) {
      buf = buf.slice(firstCr + 2);
      continue;
    }
    let pos = firstCr + 2;
    const items = [];
    let incomplete = false;
    for (let k = 0; k < count; k++) {
      if (pos >= buf.length) { incomplete = true; break; }
      const lineEnd = buf.indexOf('\r\n', pos);
      if (lineEnd === -1) { incomplete = true; break; }
      const desc = buf.slice(pos, lineEnd).toString('utf8');
      pos = lineEnd + 2;
      if (desc.startsWith('$')) {
        const len = parseInt(desc.slice(1), 10);
        if (len < 0) {
          items.push(null);
        } else {
          if (buf.length < pos + len + 2) { incomplete = true; break; }
          items.push(buf.slice(pos, pos + len).toString('utf8'));
          pos += len + 2;
        }
      } else {
        items.push(desc.slice(1));
      }
    }
    if (incomplete) break;
    buf = buf.slice(pos);
    if (items.length === 3 && items[0] === 'message' && items[1] && items[2] !== undefined && items[2] !== null) {
      messages.push({ channel: items[1], payload: items[2] });
    }
  }
  state.buffer = buf;
  return messages;
}

function parseRespPubSubFrames(bufferStr) {
  const state = { buffer: Buffer.isBuffer(bufferStr) ? bufferStr : Buffer.from(String(bufferStr || ''), 'utf8') };
  return parseRespPubSubStream(state);
}

function createClusterBus({ redisUrl = process.env.REDIS_URL || '', channel = 'chartphisher:market:ticks', onMessage = null } = {}) {
  const cleanUrl = String(redisUrl || '').trim();
  const instanceId = `${os.hostname()}-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
  let pubSock = null;
  let subSock = null;
  let connected = false;
  let stopped = false;
  let reconnectTimer = null;

  if (!cleanUrl) {
    return {
      enabled: false,
      instanceId,
      publish: () => false,
      isConnected: () => false,
      stop: () => {}
    };
  }

  let host = '127.0.0.1';
  let port = 6379;
  let username = '';
  let password = '';
  let useTls = false;
  try {
    const parsed = new URL(cleanUrl);
    useTls = parsed.protocol === 'rediss:';
    host = parsed.hostname || '127.0.0.1';
    port = Number(parsed.port) || 6379;
    username = decodeURIComponent(parsed.username || '');
    password = decodeURIComponent(parsed.password || '');
  } catch {}

  const makeSocket = (onConnect) => useTls
    ? tls.connect({ host, port, servername: host }, onConnect)
    : net.createConnection({ host, port }, onConnect);

  const authArgs = () => {
    if (!password) return null;
    return username && username !== 'default' ? ['AUTH', username, password] : ['AUTH', password];
  };

  const scheduleReconnect = () => {
    if (stopped || reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, 3000);
    if (reconnectTimer.unref) reconnectTimer.unref();
  };

  const connect = () => {
    if (stopped) return;
    try {
      const subState = { buffer: Buffer.alloc(0) };
      pubSock = makeSocket(() => {
        const auth = authArgs();
        if (auth) pubSock.write(encodeRespCommand(auth));
        pubSock.write(encodeRespCommand(['PING']));
      });
      pubSock.on('data', (chunk) => {
        const s = chunk.toString('utf8');
        if (!connected && (s.includes('+PONG') || s.includes('+OK'))) {
          connected = true;
        }
      });
      pubSock.on('error', () => { connected = false; });
      pubSock.on('close', () => {
        connected = false;
        scheduleReconnect();
      });

      subSock = makeSocket(() => {
        const auth = authArgs();
        if (auth) subSock.write(encodeRespCommand(auth));
        subSock.write(encodeRespCommand(['SUBSCRIBE', channel]));
      });
      subSock.on('data', (chunk) => {
        subState.buffer = Buffer.concat([subState.buffer, chunk]);
        const frames = parseRespPubSubStream(subState);
        for (const f of frames) {
          try {
            const parsed = JSON.parse(f.payload);
            if (parsed && parsed.origin !== instanceId && typeof onMessage === 'function') {
              onMessage(parsed.data);
            }
          } catch {}
        }
      });
      subSock.on('error', () => {});
      subSock.on('close', () => {
        scheduleReconnect();
      });
    } catch {}
  };

  return {
    enabled: true,
    instanceId,
    connect,
    isConnected: () => connected,
    publish: (data) => {
      if (!pubSock || !connected) return false;
      try {
        const msg = JSON.stringify({ origin: instanceId, data });
        pubSock.write(encodeRespCommand(['PUBLISH', channel, msg]));
        return true;
      } catch {
        return false;
      }
    },
    stop: () => {
      stopped = true;
      clearTimeout(reconnectTimer);
      try { pubSock?.destroy(); } catch {}
      try { subSock?.destroy(); } catch {}
      connected = false;
    }
  };
}

module.exports = {
  encodeRespCommand,
  parseRespPubSubFrames,
  createClusterBus
};
