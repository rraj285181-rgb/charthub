const crypto = require('crypto');
const https = require('https');

let cachedAccessToken = { token: '', expiresAt: 0, cacheKey: '' };
const sessionUserCache = new Map(); // token -> { uid, user, cachedAt, expiresAt }
const SESSION_SOFT_CACHE_TTL_MS = 5 * 60 * 1000;

function cacheSessionEntry(token, uid, user, expiresAt) {
  if (!token || !uid || !user) return;
  if (sessionUserCache.size > 500) {
    const oldest = sessionUserCache.keys().next().value;
    if (oldest) sessionUserCache.delete(oldest);
  }
  sessionUserCache.set(token, {
    uid,
    user,
    cachedAt: Date.now(),
    expiresAt: Number(expiresAt) || (Date.now() + 30 * 24 * 60 * 60 * 1000)
  });
}

function httpsJsonRequest(targetUrl, { method = 'GET', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const reqHeaders = { ...headers };
    if (body !== null && body !== undefined && !reqHeaders['Content-Length']) {
      reqHeaders['Content-Length'] = Buffer.byteLength(body);
    }
    const req = https.request({
      hostname: parsed.hostname,
      port: parsed.port || 443,
      path: parsed.pathname + parsed.search,
      method,
      headers: reqHeaders,
      timeout: 6000
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let data = null;
        try { data = text ? JSON.parse(text) : null; } catch { data = text; }
        resolve({ status: res.statusCode || 0, ok: res.statusCode >= 200 && res.statusCode < 300, data });
      });
    });
    req.on('timeout', () => req.destroy(new Error('Firestore request timeout')));
    req.on('error', reject);
    if (body !== null && body !== undefined) req.write(body);
    req.end();
  });
}

function parseServiceAccount() {
  const rawJson = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawJson) {
    try {
      const decoded = rawJson.startsWith('{') ? rawJson : Buffer.from(rawJson, 'base64').toString('utf8');
      const parsed = JSON.parse(decoded);
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: String(parsed.project_id).trim(),
          clientEmail: String(parsed.client_email).trim(),
          privateKey: String(parsed.private_key).replace(/\\n/g, '\n')
        };
      }
    } catch (e) {
      console.warn('[Firestore] Invalid FIREBASE_SERVICE_ACCOUNT_JSON:', e.message);
    }
  }
  const projectId = String(process.env.FIREBASE_PROJECT_ID || '').trim();
  const clientEmail = String(process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = String(process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  if (projectId && clientEmail && privateKey) {
    return { projectId, clientEmail, privateKey };
  }
  return null;
}

function requireFirestoreConfig() {
  const sa = parseServiceAccount();
  if (!sa) {
    throw new Error('Firebase Cloud Firestore credentials are not configured (set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY)');
  }
  return { backend: 'firestore', projectId: sa.projectId, sa };
}

function getFirebaseBackendInfo() {
  const sa = parseServiceAccount();
  return {
    backend: 'firestore',
    projectId: sa ? sa.projectId : '',
    sa
  };
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function getGoogleAccessToken(sa) {
  const cacheKey = `${sa.projectId}:${sa.clientEmail}`;
  if (cachedAccessToken.token && cachedAccessToken.cacheKey === cacheKey && Date.now() < cachedAccessToken.expiresAt - 60000) {
    return cachedAccessToken.token;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(JSON.stringify({
    iss: sa.clientEmail,
    scope: 'https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token',
    exp: nowSec + 3600,
    iat: nowSec
  }));

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  signer.end();
  const signature = base64UrlEncode(signer.sign(sa.privateKey));
  const assertion = `${header}.${claim}.${signature}`;

  const formBody = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion
  }).toString();

  const res = await httpsJsonRequest('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formBody
  });
  const data = res.data || {};
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || `Google OAuth token failed (${res.status})`);
  }

  cachedAccessToken = {
    token: data.access_token,
    expiresAt: Date.now() + ((Number(data.expires_in) || 3600) * 1000),
    cacheKey
  };
  return cachedAccessToken.token;
}

function firestoreDocUrl(info, collection, docId) {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(info.projectId)}/databases/(default)/documents/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
}

async function firestoreGetJsonDoc(info, collection, docId) {
  const token = await getGoogleAccessToken(info.sa);
  const url = firestoreDocUrl(info, collection, docId);
  const res = await httpsJsonRequest(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (res.status === 404) return null;
  const data = res.data;
  if (!res.ok) {
    throw new Error((data && data.error && data.error.message) || `Firestore HTTP ${res.status}`);
  }
  const fields = (data && data.fields) || {};
  let parsed = null;
  if (fields.json && typeof fields.json.stringValue === 'string') {
    try {
      parsed = JSON.parse(fields.json.stringValue);
    } catch {
      return null;
    }
    if (parsed && typeof parsed === 'object') {
      if (fields.plan && (fields.plan.stringValue === 'pro' || fields.plan.stringValue === 'free')) {
        parsed.plan = fields.plan.stringValue;
      }
      if (fields.email && typeof fields.email.stringValue === 'string' && fields.email.stringValue) {
        parsed.email = fields.email.stringValue;
      }
    }
    return parsed;
  }
  if (fields.uid && typeof fields.uid.stringValue === 'string') {
    return { uid: fields.uid.stringValue };
  }
  return null;
}

async function firestoreSetJsonDoc(info, collection, docId, payload, extraStrings = {}) {
  const token = await getGoogleAccessToken(info.sa);
  const url = firestoreDocUrl(info, collection, docId);
  const fields = {
    json: { stringValue: JSON.stringify(payload) },
    updatedAt: { stringValue: new Date().toISOString() }
  };
  for (const [k, v] of Object.entries(extraStrings)) {
    if (v !== undefined && v !== null) fields[k] = { stringValue: String(v) };
  }
  const res = await httpsJsonRequest(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ fields })
  });
  const data = res.data;
  if (!res.ok) {
    throw new Error((data && data.error && data.error.message) || `Firestore write HTTP ${res.status}`);
  }
  return true;
}

async function dbGetUser(uid) {
  if (!uid) return null;
  const info = requireFirestoreConfig();
  return await firestoreGetJsonDoc(info, 'chartphisher_users', uid);
}

async function dbSaveUser(user) {
  if (!user || !user.id) throw new Error('Invalid user object');
  const info = requireFirestoreConfig();
  await firestoreSetJsonDoc(info, 'chartphisher_users', user.id, user, {
    email: user.email || '',
    plan: user.plan || 'free'
  });
  for (const [tok, entry] of sessionUserCache.entries()) {
    if (entry && entry.uid === user.id) {
      entry.user = user;
      entry.cachedAt = Date.now();
    }
  }
  return user;
}

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

async function dbCreateSession(token, uid) {
  if (!token || !uid) throw new Error('Invalid session');
  const info = requireFirestoreConfig();
  const now = Date.now();
  const record = { uid, createdAt: new Date(now).toISOString(), expiresAt: now + SESSION_TTL_MS };
  await firestoreSetJsonDoc(info, 'chartphisher_sessions', token, record, { uid });
  return record;
}

async function dbDeleteSession(token) {
  if (!token || typeof token !== 'string' || !/^[a-f0-9]{24,128}$/i.test(token)) return false;
  sessionUserCache.delete(token);
  const info = requireFirestoreConfig();
  const accessToken = await getGoogleAccessToken(info.sa);
  const url = firestoreDocUrl(info, 'chartphisher_sessions', token);
  const res = await httpsJsonRequest(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  return res.ok || res.status === 404;
}

async function dbGetSessionUser(token) {
  if (!token || typeof token !== 'string' || !/^[a-f0-9]{24,128}$/i.test(token)) return null;
  const cached = sessionUserCache.get(token);
  if (cached && cached.expiresAt > Date.now() && (Date.now() - cached.cachedAt) < SESSION_SOFT_CACHE_TTL_MS) {
    return { uid: cached.uid, user: cached.user };
  }
  try {
    const info = requireFirestoreConfig();
    const sess = await firestoreGetJsonDoc(info, 'chartphisher_sessions', token);
    const uid = sess && sess.uid ? sess.uid : null;
    if (!uid) {
      sessionUserCache.delete(token);
      return null;
    }
    const exp = Number(sess.expiresAt) || (sess.createdAt ? Date.parse(sess.createdAt) + SESSION_TTL_MS : 0);
    if (!exp || Date.now() > exp) {
      sessionUserCache.delete(token);
      return null;
    }
    const user = await firestoreGetJsonDoc(info, 'chartphisher_users', uid);
    if (!user) return null;
    cacheSessionEntry(token, uid, user, exp);
    return { uid, user };
  } catch (err) {
    // Only tolerate transient Firestore outages for up to 1 hour on an already-verified session
    if (cached && cached.expiresAt > Date.now() && (Date.now() - cached.cachedAt) < (60 * 60 * 1000)) {
      return { uid: cached.uid, user: cached.user };
    }
    throw err;
  }
}

async function dbFindUserByEmail(email) {
  const lower = String(email || '').trim().toLowerCase();
  if (!lower) return null;
  const info = requireFirestoreConfig();
  const token = await getGoogleAccessToken(info.sa);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(info.projectId)}/databases/(default)/documents:runQuery`;
  const res = await httpsJsonRequest(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'chartphisher_users' }],
        where: { fieldFilter: { field: { fieldPath: 'email' }, op: 'EQUAL', value: { stringValue: lower } } },
        limit: 1
      }
    })
  });
  if (!res.ok) {
    throw new Error((res.data && res.data.error && res.data.error.message) || `Firestore query HTTP ${res.status}`);
  }
  if (!Array.isArray(res.data)) return null;
  const row = res.data.find(r => r && r.document && r.document.fields);
  if (!row) return null;
  const fields = row.document.fields;
  let parsed = null;
  if (fields.json && typeof fields.json.stringValue === 'string') {
    try {
      parsed = JSON.parse(fields.json.stringValue);
    } catch {
      return null;
    }
    if (parsed && typeof parsed === 'object') {
      if (fields.plan && (fields.plan.stringValue === 'pro' || fields.plan.stringValue === 'free')) {
        parsed.plan = fields.plan.stringValue;
      }
      if (fields.email && typeof fields.email.stringValue === 'string' && fields.email.stringValue) {
        parsed.email = fields.email.stringValue;
      }
    }
  }
  return parsed;
}

async function dbGetPaymentRecord(paymentId) {
  const cleanId = String(paymentId || '').trim().replace(/[^A-Za-z0-9_-]/g, '');
  if (!cleanId) return null;
  const info = requireFirestoreConfig();
  return await firestoreGetJsonDoc(info, 'chartphisher_payments', cleanId);
}

async function dbMarkPaymentUsed(paymentId, record) {
  const cleanId = String(paymentId || '').trim().replace(/[^A-Za-z0-9_-]/g, '');
  if (!cleanId) throw new Error('Invalid payment ID');
  const info = requireFirestoreConfig();
  await firestoreSetJsonDoc(info, 'chartphisher_payments', cleanId, record || { paymentId: cleanId, usedAt: new Date().toISOString() }, {
    uid: (record && record.uid) || '',
    email: (record && record.email) || ''
  });
  return true;
}

async function dbHealthCheck() {
  const info = requireFirestoreConfig();
  await firestoreSetJsonDoc(info, 'chartphisher_meta', 'health', { ok: true, ts: Date.now() });
  return {
    backend: 'firestore',
    projectId: info.projectId,
    vercelEnv: Boolean(process.env.VERCEL),
    persistentAcrossDeploys: true,
    ok: true,
    status: 'Firebase Cloud Firestore connected'
  };
}

module.exports = {
  getFirebaseBackendInfo,
  dbGetUser,
  dbSaveUser,
  dbFindUserByEmail,
  dbCreateSession,
  dbDeleteSession,
  dbGetSessionUser,
  dbGetPaymentRecord,
  dbMarkPaymentUsed,
  dbHealthCheck
};
