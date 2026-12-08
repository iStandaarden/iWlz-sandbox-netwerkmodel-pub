// ══════════ STATE ══════════
const state = {
  toewijzingen: [], regiehouders: [], notificaties: [],
  bemiddelingCache: {}, agbCode: null,
};

// ══════════ API HELPERS (stuurt X-AGB-Code mee) ══════════
function agbHeaders() {
  const h = { 'Content-Type': 'application/json' };
  if (state.agbCode) h['X-AGB-Code'] = state.agbCode;
  return h;
}

async function api(url, opts = {}) {
  // Voeg AGB header toe aan elke request
  opts.headers = { ...(opts.headers || {}), ...agbHeaders() };
  const r = await fetch(url, opts);
  const j = await r.json().catch(() => ({ error: 'HTTP ' + r.status }));
  if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
  return j;
}
async function apiPost(url, body) {
  return api(url, { method: 'POST', body: JSON.stringify(body) });
}
async function apiPut(url, body) {
  return api(url, { method: 'PUT', body: JSON.stringify(body) });
}

// ══════════ INSTELLING SWITCHER ══════════
function wisselInstelling(agbCode) {
  if (!agbCode) return;
  state.agbCode = agbCode;
  // ITEM-0030: persist de keuze in localStorage zodat een harde refresh
  // (Cmd+Shift+R) niet terugvalt op instellingen[0] (zie selector-init in index.html).
  try { localStorage.setItem('iwlz_agb', agbCode); } catch {}
  state.toewijzingen = [];
  state.bemiddelingCache = {};
  state.notificaties = [];
  // Herlaad huidige view
  const activeView = document.querySelector('main > div.active')?.id?.replace('v-', '');
  if (activeView === 'toewijzingen')  laadToewijzingen();
  if (activeView === 'regiehouders')  laadToewijzingenEnRegiehouders();
  if (activeView === 'dashboard')     laadDashboard();
  if (activeView === 'notificaties')  laadNotificaties();
  // Badge bijwerken: herlaad altijd notificaties voor correcte badge-telling
  else laadNotificatiesBadge();
}

// ══════════ DOM HELPERS ══════════
function v(id)       { return document.getElementById(id)?.value || ''; }
function sv(id, val) { const el = document.getElementById(id); if (el) el.value = val || ''; }
function msgEl(id, type, text) {
  const e = document.getElementById(id);
  if (e) e.innerHTML = text ? `<div class="msg msg-${type}">${text}</div>` : '';
}
function togEntity(header) {
  header.classList.toggle('open');
  header.nextElementSibling?.classList.toggle('open');
}
function detailTab(prefix, idx, btn) {
  btn.closest('.detail-panel').querySelectorAll('.detail-pane').forEach((p, i) => p.classList.toggle('active', i === idx));
  btn.closest('.detail-panel').querySelectorAll('.detail-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
}

// ══════════ DATA HELPERS ══════════
function fmt(d)      { if (!d) return ''; if (d instanceof Date) return d.toISOString().slice(0, 10); return String(d).slice(0, 10); }
function today()     { return fmt(new Date()); }
function mono(s)     { return `<span style="font-family:var(--mono);font-size:.75rem">${s || '—'}</span>`; }
function shortId(id) { return id?.slice(0, 8) + '…' || '—'; }
function mask(bsn)   { return bsn?.length >= 4 ? '***' + bsn.slice(-4) : '***'; }

const LV_LABEL = { '2':'PGB','4':'Verblijf','5':'VPT','7':'MPT','8':'DTV','9':'VKB' }; // COD578
const LV_CLASS = { '2':'lv-pgb','4':'lv-badge','5':'lv-vpt','7':'lv-mpt','8':'lv-badge','9':'lv-badge' }; // COD578
const SOORT_LABEL = { '1':'Regulier','3':'Overbrugging','5':'Administratief' }; // COD165 — LET OP: geen 2 of 4
const REGIEROL_LABEL = { '1':'Coordinator zorg thuis','2':'Dossierhouder' }; // COD1004

function lvBadge(lv) {
  return `<span class="${LV_CLASS[lv] || 'lv-badge'}">${LV_LABEL[lv] || lv || '—'}</span>`;
}

// ══════════ NAV ══════════
function nav(view, btn) {
  document.querySelectorAll('main > div').forEach(d => d.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('v-' + view)?.classList.add('active');
  if (btn) btn.classList.add('active');
  if (view === 'toewijzingen') laadToewijzingen();
  if (view === 'regiehouders') laadToewijzingenEnRegiehouders();
  if (view === 'notificaties') laadNotificaties();
  if (view === 'info')         renderInfo();
}
