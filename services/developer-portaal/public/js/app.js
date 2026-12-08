// ═══════════════════════════════════════════════════════════════════
// iWlz Developer Portaal: app.js
// Routing, navigatie, page-loading, gedeelde state
// ═══════════════════════════════════════════════════════════════════

// ── Gedeelde state ───────────────────────────────────────────────
const App = {
  currentPage: null,
  loadedScripts: new Set(),

  // Actief token (ingesteld door snel-token, gebruikt door playground)
  activeToken: null,
  activeRol: null,
  activeId: null
};

// ── Navigatie ────────────────────────────────────────────────────
const navItems = document.querySelectorAll('.nav-item[data-page]');

navItems.forEach(btn => {
  btn.addEventListener('click', () => {
    const page = btn.dataset.page;
    navigeer(page);
  });
});

async function navigeer(pageName) {
  if (App.currentPage === pageName) return;

  // Actief markeren in sidebar
  navItems.forEach(b => b.classList.toggle('active', b.dataset.page === pageName));

  // Hash bijwerken (back-button support)
  history.pushState({ page: pageName }, '', `#${pageName}`);

  await laadPagina(pageName);
}

// Back/forward browser
window.addEventListener('popstate', (e) => {
  const page = e.state?.page || paginaUitHash();
  if (page) laadPagina(page, false);
});

function paginaUitHash() {
  const h = location.hash.replace('#', '');
  return h || standaardStartPagina();
}

// De sandbox kent één route (leveranciersroute); die begint bij "Aan de slag".
function standaardStartPagina() {
  return 'aan-de-slag';
}

// Beschikbaar maken voor pagina-scripts (o.a. voetstap-navigatie).
if (typeof window !== 'undefined') {
  window.navigeer = navigeer;
  window.paginaUitHash = paginaUitHash;
  window.standaardStartPagina = standaardStartPagina;
}

// ── Werk-schermen met opt-in "vaste bediening bovenin" (ITEM-0161) ─
// De router zet de klasse `page--fill` op #page-container bij deze
// pagina's; lees-schermen blijven de normale document-scroll gebruiken.
// ITEM-0185: `onboarding-leverancier` is uit deze set gehaald. Het herontwerp
// verving de vaste-bediening-lay-out (`page-fill-root` + interne `data-scroll-zone`)
// door één natuurlijke pagina-scroll. Een pagina in deze set krijgt
// `page--fill` (vaste hoogte + `overflow:hidden`) en MOET zelf een
// `page-fill-root`-scrollzone hebben; zonder die zone wordt de content
// afgekapt zonder scrollbar. De invariant (fill-pagina ⇔ page-fill-root in de
// HTML) wordt geborgd in `page-fill-router.test.js`.
const PAGE_FILL_PAGES = new Set([
  'lean-gql-playground',
  'ketentest-reis',
  'losse-situatie-testen'
]);

function paginaHeeftVasteBediening(pageName) {
  return PAGE_FILL_PAGES.has(pageName);
}

if (typeof window !== 'undefined') {
  window.paginaHeeftVasteBediening = paginaHeeftVasteBediening;
  window.PAGE_FILL_PAGES = PAGE_FILL_PAGES;
}

// ── Pagina laden ─────────────────────────────────────────────────
async function laadPagina(pageName, updateHistory = false) {
  const container  = document.getElementById('page-container');
  const loader     = document.getElementById('page-loader');

  loader.classList.add('visible');

  // ITEM-0161: Zet/verwijder `page--fill` vóór de innerHTML-injectie
  // zodat de CSS de nieuwe pagina meteen in de flex-keten opneemt en
  // scrollen niet éérst als document-scroll zichtbaar wordt.
  if (paginaHeeftVasteBediening(pageName)) {
    container.classList.add('page--fill');
  } else {
    container.classList.remove('page--fill');
  }

  try {
    const res = await fetch(`/pages/${pageName}.html`);
    if (!res.ok) throw new Error(`Pagina niet gevonden: ${pageName}`);

    const html = await res.text();
    // SPA-fallback detectie: server stuurt index.html voor onbekende paths
    if (/^\s*<!doctype\s+html|^\s*<html\b/i.test(html)) {
      throw new Error(`Pagina niet gevonden: ${pageName}`);
    }
    container.innerHTML = html;

    // Laad bijbehorende JS als die nog niet geladen is
    await laadPaginaScript(pageName);

    // Roep init-functie van de pagina aan als die bestaat
    const initFn = window[`init_${pageName.replace(/-/g, '_')}`];
    if (typeof initFn === 'function') initFn();

    // Auto-init voor pages die alleen een tab-component nodig hebben.
    // Markeer de tabs-container met `data-auto-tabs` om dit te activeren.
    container.querySelectorAll('[data-auto-tabs]').forEach(el => initTabs(el));

    App.currentPage = pageName;

  } catch (err) {
    // Bij een fout willen we de foutmelding wél scrollbaar: haal
    // `page--fill` weg zodat de shell zijn normale document-scroll
    // teruggeeft.
    container.classList.remove('page--fill');
    container.innerHTML = `
      <div class="page-header">
        <div class="page-breadcrumb">Developer Portaal</div>
        <h1>Pagina niet beschikbaar</h1>
        <p class="page-subtitle">${err.message}</p>
      </div>
      <div class="alert alert-warning">
        <span class="alert-icon nav-icon-lucide" aria-hidden="true" style="mask-image:url('/img/lucide/triangle-alert.svg');-webkit-mask-image:url('/img/lucide/triangle-alert.svg');background:var(--status-waarschuwing);display:inline-block;width:16px;height:16px;mask-repeat:no-repeat;mask-position:center;mask-size:contain;-webkit-mask-repeat:no-repeat;-webkit-mask-position:center;-webkit-mask-size:contain"></span>
        <div>Deze module is nog niet gebouwd. Kom terug zodra hij beschikbaar is.</div>
      </div>`;
    App.currentPage = pageName;
  } finally {
    loader.classList.remove('visible');
  }
}

async function laadPaginaScript(pageName) {
  const scriptId = `script-${pageName}`;
  if (App.loadedScripts.has(pageName)) return;

  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = `/js/${pageName}.js?v=${Date.now()}`;
    script.id  = scriptId;
    script.onload  = () => { App.loadedScripts.add(pageName); resolve(); };
    script.onerror = () => resolve(); // Geen JS = prima, pagina werkt zelf
    document.body.appendChild(script);
  });
}

// ── Health check ─────────────────────────────────────────────────
async function checkHealth() {
  const dot  = document.getElementById('status-dot');
  const text = document.getElementById('status-text');
  try {
    const r = await fetch('/health');
    const j = await r.json();
    if (j.status === 'ok') {
      dot.className  = 'status-dot';
      text.textContent = 'Verbonden';
    } else throw new Error();
  } catch {
    dot.className  = 'status-dot error';
    text.textContent = 'Niet verbonden';
  }
}

// ── Gedeelde hulpfuncties (beschikbaar voor alle pagina's) ────────

// Simpele JSON syntax highlighting
function highlightJson(obj) {
  const json = typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2);
  return json
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, match => {
      if (/^"/.test(match)) {
        if (/:$/.test(match)) return `<span class="tok-key">${match}</span>`;
        return `<span class="tok-str">${match}</span>`;
      }
      if (/true|false/.test(match)) return `<span class="tok-bool">${match}</span>`;
      if (/null/.test(match))       return `<span class="tok-null">${match}</span>`;
      return `<span class="tok-num">${match}</span>`;
    });
}

// JWT decoderen (client-side, geen verificatie)
function decodeJwt(token) {
  try {
    const parts = token.trim().split('.');
    if (parts.length < 2) throw new Error('Geen geldig JWT formaat (verwacht 3 delen)');
    const decode = str => JSON.parse(atob(str.replace(/-/g, '+').replace(/_/g, '/')));
    return {
      header:    decode(parts[0]),
      payload:   decode(parts[1]),
      signature: parts[2] || '',
      raw:       { header: parts[0], payload: parts[1], signature: parts[2] }
    };
  } catch (e) {
    throw new Error(`JWT decoderen mislukt: ${e.message}`);
  }
}

// Datum formatteren
function formatDatum(ts) {
  if (!ts) return '—';
  const d = new Date(typeof ts === 'number' ? ts * 1000 : ts);
  return d.toLocaleString('nl-NL', { dateStyle: 'medium', timeStyle: 'short' });
}

// Relatieve tijd
function tijdGeleden(ts) {
  const nu  = Date.now();
  const dan = typeof ts === 'number' ? ts * 1000 : new Date(ts).getTime();
  const sec = Math.round((nu - dan) / 1000);
  if (sec < 60)   return `${sec}s geleden`;
  if (sec < 3600) return `${Math.round(sec/60)}m geleden`;
  return `${Math.round(sec/3600)}u geleden`;
}

// Kopieer naar klembord
async function kopieer(tekst, knop) {
  try {
    await navigator.clipboard.writeText(tekst);
    if (knop) {
      const oud = knop.innerHTML;
      knop.innerHTML = '<span class="nav-icon-lucide" aria-hidden="true" style="mask-image:url(\'/img/lucide/check.svg\');-webkit-mask-image:url(\'/img/lucide/check.svg\');background:var(--status-gelukt);display:inline-block;width:14px;height:14px;mask-repeat:no-repeat;mask-position:center;mask-size:contain;-webkit-mask-repeat:no-repeat;-webkit-mask-position:center;-webkit-mask-size:contain;vertical-align:middle"></span> Gekopieerd';
      setTimeout(() => { knop.innerHTML = oud; }, 1500);
    }
  } catch {
    // Fallback
    const el = document.createElement('textarea');
    el.value = tekst;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
  }
}

// Tab-wisseling
function initTabs(container) {
  const knoppen = container.querySelectorAll('.tab-btn');
  const panels  = container.querySelectorAll('.tab-panel');
  knoppen.forEach(knop => {
    knop.addEventListener('click', () => {
      const target = knop.dataset.tab;
      knoppen.forEach(k => k.classList.toggle('active', k.dataset.tab === target));
      panels.forEach(p => p.classList.toggle('active', p.dataset.tab === target));
    });
  });
  // Activeer eerste
  if (knoppen.length) knoppen[0].click();
}

// ── Bootstrap ────────────────────────────────────────────────────
(async function bootstrap() {
  checkHealth();
  setInterval(checkHealth, 30_000);

  // Herstel laatste pagina uit URL-hash of start bij "Aan de slag"
  const startPagina = paginaUitHash();
  navItems.forEach(b => b.classList.toggle('active', b.dataset.page === startPagina));
  await laadPagina(startPagina);
})();
