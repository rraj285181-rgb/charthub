/**
 * 24/7 Server-Side Alerts Bridge (#3)
 * Syncs alert rules to /api/alerts/rules so Telegram/Discord/Email/Webhook alerts fire even when browser is closed.
 */
const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export function initServerAlertsUI({ getWebhookConfig, getHeaders, showToast }) {
  const resolveHeaders = (withJson = false) => {
    if (typeof getHeaders === 'function') return getHeaders(withJson);
    return withJson ? { 'Content-Type': 'application/json' } : {};
  };
  const form = document.getElementById('alertCreateForm');
  const createRow = form ? form.querySelector('.alert-create-row') : null;
  const listHeader = document.querySelector('#alertsModal .alert-list-header');
  if (!form || !createRow || !listHeader) return;

  // Inject "24/7 Server Alert" toggle inside alertCreateForm
  if (!document.getElementById('chkAlertServer24x7')) {
    const label = document.createElement('label');
    label.style.cssText = 'display:inline-flex;align-items:center;gap:6px;font-size:11px;color:#38bdf8;font-weight:700;cursor:pointer;margin-right:auto;';
    label.innerHTML = `<input type="checkbox" id="chkAlertServer24x7" checked style="accent-color:#2962ff;"> <span>24/7 Server Alert (Runs even when closed)</span>`;
    createRow.style.display = 'flex';
    createRow.style.alignItems = 'center';
    createRow.style.justifyContent = 'space-between';
    createRow.style.gap = '10px';
    createRow.prepend(label);
  }

  // Remove any previously injected Server Alerts rules list box if present
  document.getElementById('serverAlertsSection')?.remove();

  const refreshServerAlerts = async () => {
    try {
      const r = await fetch('/api/alerts/rules', { headers: resolveHeaders(false) });
      const d = await r.json();
      const rules = (d && Array.isArray(d.rules)) ? d.rules : [];
      const cntEl = document.getElementById('srvAlertsCount');
      const listEl = document.getElementById('serverAlertsList');
      if (cntEl) cntEl.textContent = String(rules.filter(x => x.active).length);
      if (!listEl) return;
      if (rules.length === 0) {
        listEl.innerHTML = `<div style="font-size:11px;color:#64748b;padding:4px 0;">No 24/7 server rules yet.</div>`;
        return;
      }
      listEl.innerHTML = rules.map(rule => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:6px;background:#060709;border:1px solid ${rule.active ? '#1e293b' : '#18181b'};font-size:11px;">
          <div style="min-width:0;">
            <strong style="color:#f8fafc;">${escHtml(rule.symbol)}</strong>
            <span style="color:#94a3b8;margin-left:6px;">${escHtml(rule.condition)} ${escHtml(rule.target || '')}</span>
            <span style="margin-left:6px;padding:1px 5px;border-radius:4px;font-size:9.5px;font-weight:700;background:${rule.active ? 'rgba(16,185,129,0.16)' : 'rgba(148,163,184,0.15)'};color:${rule.active ? '#34d399' : '#94a3b8'};">${rule.active ? 'ACTIVE' : 'TRIGGERED'}</span>
          </div>
          <button type="button" class="alert-mini-btn danger" data-del-srv-alert="${escHtml(rule.id)}" style="padding:2px 6px;font-size:10px;">✕</button>
        </div>
      `).join('');

      listEl.querySelectorAll('[data-del-srv-alert]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-del-srv-alert');
          await fetch(`/api/alerts/rules?id=${encodeURIComponent(id)}`, { method: 'DELETE', headers: resolveHeaders(false) });
          refreshServerAlerts();
        });
      });
    } catch {}
  };

  document.getElementById('btnRefreshServerAlerts')?.addEventListener('click', refreshServerAlerts);
  document.getElementById('btnOpenAlerts')?.addEventListener('click', refreshServerAlerts);

  form.addEventListener('submit', async () => {
    const chk = document.getElementById('chkAlertServer24x7');
    if (!chk || !chk.checked) return;

    const symbol = (document.getElementById('alertSymbolInput')?.value || '').trim().toUpperCase();
    const condition = document.getElementById('alertConditionSelect')?.value || 'crossing';
    const target = parseFloat(document.getElementById('alertPriceInput')?.value || '0');
    const frequency = document.getElementById('alertFrequencySelect')?.value || 'once';
    const message = (document.getElementById('alertMessageInput')?.value || '').trim();
    const channels = typeof getWebhookConfig === 'function' ? getWebhookConfig() : {};

    const supported = ['crossing', 'crossing_up', 'crossing_down', 'rsi_lt', 'rsi_gt', 'ema_cross_up', 'ema_cross_dn'];
    if (!symbol || !supported.includes(condition)) return;

    try {
      const res = await fetch('/api/alerts/rules', {
        method: 'POST',
        headers: resolveHeaders(true),
        body: JSON.stringify({ symbol, condition, target, frequency, message, channels })
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        if (typeof showToast === 'function') {
          showToast('24/7 Server Alert Saved', `${symbol} (${condition} ${target}) active on server`);
        }
        setTimeout(refreshServerAlerts, 150);
      }
    } catch {}
  });

  window.refreshServerAlerts = refreshServerAlerts;
  refreshServerAlerts();
}
