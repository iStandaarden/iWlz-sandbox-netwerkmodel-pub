// ═══════════════════════════════════════════════════════════════════
// flowtest-ui.js , gedeelde UI-helpers voor de flow-tests
// ───────────────────────────────────────────────────────────────────
// Voorheen conformiteit-launcher.js (een eigen pagina). Die pagina en
// de doorverwijzing ervan zijn weg; wat overblijft is de bibliotheek
// die losse-situatie-testen.js via window._cflApi gebruikt: state,
// resultaat-renderers, bronhouder-luistersessie en afleverfout-
// diagnostiek. Preload in index.html.
//
// Endpoints (server.js):
//   GET  /api/conformiteit/tests, GET /api/flowtest/flows
//   POST /api/conformiteit/run,   POST /api/flowtest/run
// ═══════════════════════════════════════════════════════════════════

// ── Double-load guard: app.js voegt de JS elke keer opnieuw toe ─────
if (typeof window !== 'undefined' && window._cflLoaded) {
  // al geladen: niets te doen
} else {
if (typeof window !== 'undefined') window._cflLoaded = true;

// ── State (per pagina-mount) ─────────────────────────────────────────
const state = {
  ctTests:   [],      // array van CT-metadata
  flows:     [],      // array van flow-metadata
  gekozen:   null,    // { kind: 'ct'|'flow', item }
  mode:      'gefaked',  // 'echt' | 'gefaked' (default per AC-12)
  lrAan:     false,   // boolean (default per AC-12)
  loading:   false,   // true tijdens run
  // ITEM-0077 Fase 6 , Opvang-run state.
  // `opvangActief` schakelt de framing van `detailKopFraming` naar
  // "Opgevangen leverancier-verzoek" (AC-21).
  opvangActief: false,
  opvangLoading: false,
  // ITEM-0096 , Bronhouder luister-sessie state (Zone 2, S7).
  // `luisterActief` markeert een lopende sessie (start/stop-toggle).
  // `luisterPollTimer` is de setInterval-handle die elke 1 s de status
  // opvraagt; buiten een actieve sessie is deze null (AC-14).
  // `luisterAgb` en `luisterFlowId` bewaren de context voor de stop-call.
  // `luisterAantalResultaten` telt de al gerenderde driedelige records
  // zodat we bij een nieuwe poll incrementeel kunnen renderen.
  luisterActief: false,
  luisterPollTimer: null,
  luisterAgb: null,
  luisterFlowId: null,
  luisterAantalResultaten: 0,
};

// ── DOM-helpers ──────────────────────────────────────────────────────
function $(id) { return document.getElementById(id); }

function escapeHtml(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ── Fetch-helpers ────────────────────────────────────────────────────


// ── Render: keuzelijst ───────────────────────────────────────────────

function renderFlowLijst() {
  const el = $('cfl-flow-lijst');
  if (!el) return;
  // ITEM-0083 (Optie A) , filter interne bouwstenen weg. Zone 1
  // Praktijksituaties toont uitsluitend user-facing bedrijfssituaties
  // (S1/S2/S3). FLOW-ZA-01/02/03 blijven in de registry en werken via
  // /api/opvang/run, maar zijn niet los kiesbaar in de launcher.
  // ITEM-0089 , bronhouder-spoor (S7-S9) heeft nu WEL een Zone-1-referentie
  // (POST /api/bronhouder/referentie). Bij LR=aan tonen we de bronhouder-
  // situaties gespiegeld aan de afnemer-referentie; bij LR=uit blijven ze
  // verborgen (situatie-niveau LR-schakelaar, architectuurdoc §5.3).
  // Zone 2 blijft voor bronhouder de luister-sessie bieden.
  const zichtbaar = state.flows.filter(
    (f) => !f.intern && (f.spoor !== 'bronhouder' || state.lrAan)
  );
  if (zichtbaar.length === 0) {
    el.innerHTML = '<div class="text-muted" style="font-size:.82rem">Geen flows geregistreerd.</div>';
    return;
  }
  el.innerHTML = zichtbaar.map((f) => scenarioKnop({
    kind:  'flow',
    id:    f.id,
    titel: f.beschrijving || f.id,
    tags:  [
      { label: `${f.aantalRaadplegingen} raadpl.`, klasse: 'nav-tag' },
      f.lrAfhankelijk ? { label: 'LR', klasse: 'nav-tag beta' } : null,
    ].filter(Boolean),
    meta:  '',
    lrAfh: !!f.lrAfhankelijk,
  })).join('');
  pasLrDimmingToe();
}

// ITEM-0083 (Optie A) B-5 , Zone 2 opvang-flow-select wordt dynamisch
// gevuld vanuit /api/flowtest/flows, gefilterd op `!f.intern`. option.value
// = f.id zodat runOpvang() `flowSel.value` correct als flowId doorgeeft aan
// /api/opvang/run (QA-refinement notitie 2).
// ITEM-0086 , extra client-side filter: bij LR-uit hide situatie-niveau
// LR-flows (spoor='bronhouder' met lrAfhankelijk:true). Server-side filter
// via `?lrAan=` is primair; deze is defense-in-depth (AC-6).
function renderOpvangFlowSelect() {
  const sel = $('cfl-opvang-flow');
  if (!sel) return;
  const zichtbaar = state.flows
    .filter((f) => !f.intern)
    .filter((f) => state.lrAan || !f.lrAfhankelijk);
  if (zichtbaar.length === 0) {
    sel.innerHTML = '<option value="">Geen situaties beschikbaar</option>';
    return;
  }
  sel.innerHTML = zichtbaar.map((f) => {
    const titel = f.beschrijving || f.id;
    // ITEM-0086 , spoor-label in de dropdown zodat de leverancier ziet welk
    // spoor hij kiest (afnemer = opvang-run, bronhouder = luister-sessie).
    const spoorLabel = f.spoor === 'bronhouder' ? ' (bronhouder , luister-sessie)' : '';
    return `<option value="${escapeHtml(f.id)}" data-spoor="${escapeHtml(f.spoor || 'afnemer')}">${escapeHtml(titel)}${spoorLabel}</option>`;
  }).join('');
  // Trigger update van de UI-hint (knop + instructie) na herrender
  bijwerkOpvangUiVoorSpoor();
}

// ITEM-0086 Fase D , Zone 2 UI schakelt tussen twee modi op basis van de
// spoor-eigenschap van de geselecteerde flow:
//   - spoor='afnemer'    : bestaande opvang-run , leverancier doet raadplegingen
//   - spoor='bronhouder' : luister-sessie , sandbox wacht op notificatie
function huidigeGekozenFlowInSelect() {
  const sel = $('cfl-opvang-flow');
  if (!sel) return null;
  const id = sel.value;
  return state.flows.find(f => f.id === id) || null;
}

function bijwerkOpvangUiVoorSpoor() {
  const flow = huidigeGekozenFlowInSelect();
  const knop = $('cfl-opvang-run');
  const modusVeld = $('cfl-opvang-modus-veld');
  const hintEl = $('cfl-opvang-bronhouder-hint');
  if (!flow) return;
  const isBronhouder = flow.spoor === 'bronhouder';
  if (knop) {
    // ITEM-0096: bronhouder is nu een Start/Stop-toggle. Label volgt de
    // sessie-state; buiten actieve sessie is het label "Luister-sessie starten".
    if (isBronhouder) {
      knop.textContent = state.luisterActief ? 'Stop luisteren' : 'Luister-sessie starten';
    } else {
      knop.textContent = 'Start opvang-run';
    }
  }
  // Notificatie-modus (direct/via-PEP) is alleen relevant voor het AFNEMER-
  // spoor (sandbox stuurt de notificatie). Bij bronhouder-spoor stuurt de
  // leverancier zélf, dus verberg de radio.
  if (modusVeld) {
    modusVeld.style.display = isBronhouder ? 'none' : '';
  }
  // Toon de instructie-hint voor de leverancier bij bronhouder-spoor.
  if (hintEl) {
    if (isBronhouder) {
      const host = (typeof window !== 'undefined' && window.location) ? window.location.host : 'localhost:3010';
      hintEl.style.display = '';
      const trigger = flow.triggers?.[0]?.trigger || 'NIEUW_VERZOEKAANBIEDER_AANBIEDER';
      // ITEM-0087 , informerende flows (VERWIJDERDE_*) hebben géén
      // vervolg-raadpleging. Toon dan geen QLR-verwijzing maar een
      // holle-pass-boodschap.
      const staart = flow.informerend
        ? 'Na ontvangst valideert de sandbox alleen de notificatie-vorm (informerend , spec-zin "op de hoogte is van"). Geen vervolg-raadpleging.'
        : 'Na ontvangst raadpleegt de sandbox jouw LR en toetst de response.';
      // ITEM-0096: geen aftel-tijd meer; sessie loopt door tot de user
      // op "Stop luisteren" klikt of de 10-min-veiligheidstimeout aftreedt.
      hintEl.innerHTML =
        '<span class="alert-icon" aria-hidden="true" style="display:inline-block;width:16px;height:16px;background:currentColor;mask:url(\'/img/lucide/radio.svg\') center/contain no-repeat;-webkit-mask:url(\'/img/lucide/radio.svg\') center/contain no-repeat"></span>' +
        '<div>' +
        '<strong>Luister-sessie.</strong> Klik op "Luister-sessie starten" om de sandbox ' +
        `te wapenen voor jouw AGB. Zonder tijdslimiet-druk: stuur je geldige ` +
        `<code>${escapeHtml(trigger)}</code>-notificatie op het moment dat het jou past ` +
        'vanuit jouw software naar ' +
        `<code>http://${escapeHtml(host)}/api/bronhouder/ontvang-notificatie</code> (direct) ` +
        `of via PEP (audience=die URL). ${staart} ` +
        'De sessie sluit je zelf af met "Stop luisteren"; een veiligheidstimeout ' +
        'sluit vergeten sessies na 10 minuten.' +
        '</div>';
    } else {
      hintEl.style.display = 'none';
      hintEl.innerHTML = '';
    }
  }
}

// LR uit → LR-afhankelijke scenario's zichtbaar dimmen (worden overgeslagen).
function pasLrDimmingToe() {
  document.querySelectorAll('.cfl-keuze[data-lr-afh]').forEach((btn) => {
    btn.classList.toggle('scenario-gedimd', !state.lrAan);
    btn.title = state.lrAan ? '' : 'LR-afhankelijk , wordt overgeslagen zolang LR uit staat';
  });
}

function scenarioKnop({ kind, id, titel, tags, meta, lrAfh }) {
  const tagsHtml = tags.map((t) => `<span class="${t.klasse}">${escapeHtml(t.label)}</span>`).join(' ');
  return `
    <button type="button" class="btn btn-outline btn-sm cfl-keuze" role="radio" aria-checked="false"
            data-kind="${kind}" data-id="${escapeHtml(id)}"${lrAfh ? ' data-lr-afh="1"' : ''}
            style="text-align:left;padding:.5rem .6rem;display:block;width:100%">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:.5rem">
        <strong style="font-size:.84rem;line-height:1.3">${escapeHtml(titel)}</strong>
        <span style="display:flex;gap:.25rem;flex:none">${tagsHtml}</span>
      </div>
      ${meta ? `<div style="font-size:.7rem;color:var(--text-muted);margin-top:.2rem">Volgens <span style="font-family:var(--font-mono, monospace)">${escapeHtml(meta)}</span></div>` : ''}
      ${lrAfh ? `<div class="cfl-lr-note">Vereist het Leveringsregister , zet hieronder 'LR raadplegen' op Aan.</div>` : ''}
    </button>
  `;
}

function markeerActieveKnop() {
  document.querySelectorAll('.cfl-keuze').forEach((btn) => {
    const kind = btn.dataset.kind;
    const id   = btn.dataset.id;
    const actief = state.gekozen && state.gekozen.kind === kind && idVanItem(state.gekozen.item) === id;
    btn.classList.toggle('actief', !!actief);
    btn.setAttribute('aria-checked', actief ? 'true' : 'false');
  });
}

function idVanItem(item) {
  return item.ctId || item.id;
}

// ── Render: fixture-info naast de knoppen ────────────────────────────
function renderFixtureInfo() {
  const el = $('cfl-fixture-info');
  if (!el) return;
  if (!state.gekozen) {
    el.innerHTML = '<div class="text-muted">Kies een scenario om de fixture te zien.</div>';
    return;
  }
  const { kind, item } = state.gekozen;
  if (kind === 'ct') {
    el.innerHTML = `
      <div><strong>${escapeHtml(item.titel)}</strong></div>
      <div class="text-muted">Werkt met ingebouwde voorbeelddata , geen database nodig.</div>
    `;
  } else {
    el.innerHTML = `
      <div><strong>${escapeHtml(item.beschrijving)}</strong></div>
      <div class="text-muted">Voorbeeldcasus: ${escapeHtml(item.casusOmschrijving)}</div>
    `;
  }
}

// ── Render: knoppen enable/disable + status ──────────────────────────
function renderRunKnop() {
  const btn = $('cfl-run');
  const status = $('cfl-run-status');
  if (!btn || !status) return;
  if (state.loading) {
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Bezig…';
    status.textContent = 'Run loopt, engine-endpoint aangeroepen…';
    return;
  }
  btn.textContent = state.gekozen ? 'Voer referentie uit' : 'Kies eerst een test';
  btn.disabled = !state.gekozen;
  status.textContent = state.gekozen
    ? `Klaar: ${state.mode === 'echt' ? 'volledige keten' : 'ingebouwde referentie'}, Leveringsregister ${state.lrAan ? 'aan' : 'uit'}.`
    : '';
}

function updateModusUitleg() {
  const el = $('cfl-modus-uitleg');
  if (!el) return;
  el.textContent = state.mode === 'echt'
    ? 'Via jouw software: loopt echt langs adresboek, token en PEP, precies zoals productie.'
    : 'Ingebouwde referentie: draait tegen de referentie-implementatie zonder de keten. Snel en self-contained.';
}

// ── Schakelaar-handlers ──────────────────────────────────────────────


function bindKeuzeKlik() {
  if (document._cflKeuzeBound) return;   // voorkom dubbele listener bij re-mount
  document._cflKeuzeBound = true;
  document.addEventListener('click', (e) => {
    const knop = e.target.closest('.cfl-keuze');
    if (!knop) return;
    const kind = knop.dataset.kind;
    const id   = knop.dataset.id;
    let item = null;
    if (kind === 'ct')   item = state.ctTests.find((t) => t.ctId === id);
    if (kind === 'flow') item = state.flows.find((f) => f.id === id);
    if (!item) return;
    state.gekozen = { kind, item };
    _cflOnScenarioKeuze();
    markeerActieveKnop();
    renderFixtureInfo();
    renderRunKnop();
    toonPreview();
  });
}

// ── Run-handler ──────────────────────────────────────────────────────

async function veiligJson(res) {
  try { return await res.json(); }
  catch { return null; }
}

// ── Render: resultaatpaneel ──────────────────────────────────────────
function leegResultaat() {
  const el = $('cfl-resultaat');
  const sam = $('cfl-samenvatting');
  if (el) el.innerHTML = '<div class="text-muted" style="font-size:.85rem">Nog geen run uitgevoerd voor dit scenario.</div>';
  if (sam) sam.textContent = '';
}

// Uitleg "wat deze test doet" in het resultaatpaneel, vóór de run.
function toonPreview() {
  const el = $('cfl-resultaat');
  const sam = $('cfl-samenvatting');
  if (sam) sam.textContent = '';
  if (!el) return;
  if (!state.gekozen) { leegResultaat(); return; }
  const { kind, item } = state.gekozen;
  if (kind === 'ct') {
    const rol = item.richting === 'bronhouder'
      ? 'Dit toetst wat jouw software zelf verstuurt (bronhouder-kant).'
      : 'Dit toetst een aanroep van jouw software naar de sandbox (afnemer-kant).';
    el.innerHTML = `
      <div class="cfl-preview">
        <div><strong>Wat deze test controleert</strong></div>
        <div style="margin-top:.35rem">${escapeHtml(item.titel)}.</div>
        <div style="margin-top:.35rem;color:var(--text-muted)">${escapeHtml(rol)}</div>
        <div style="margin-top:.35rem;color:var(--text-muted)">In <strong>Ingebouwde referentie</strong> draait deze eis tegen de referentie-implementatie; in <strong>Via jouw software</strong> is een aangesloten leverancier nodig.</div>
        <div style="margin-top:.6rem">Druk op <strong>Voer referentie uit</strong> om te starten.</div>
      </div>`;
  } else {
    const n = item.aantalRaadplegingen || 0;
    const raad = n === 0
      ? 'Daarna hoeft er niets opgevraagd te worden , alleen bevestigen.'
      : `Daarna voert jouw software ${n} raadpleging${n > 1 ? 'en' : ''} uit; hieronder zie je na afloop per stap of dat klopt.`;
    el.innerHTML = `
      <div class="cfl-preview">
        <div><strong>Wat er gebeurt in deze praktijksituatie</strong></div>
        <div style="margin-top:.35rem">De sandbox stuurt jouw software een notificatie: <em>${escapeHtml(item.beschrijving)}</em>. Jouw software moet die bevestigen (ack). ${escapeHtml(raad)}</div>
        <div style="margin-top:.6rem">Druk op <strong>Voer referentie uit</strong> om te starten.</div>
      </div>`;
  }
}

function toonBezigInResultaat() {
  setResultaatTitel();
  const el = $('cfl-resultaat');
  if (el) el.innerHTML = '<div class="text-muted" style="display:flex;align-items:center;gap:.5rem"><span class="spinner"></span> Scenario draait…</div>';
  const sam = $('cfl-samenvatting');
  if (sam) sam.textContent = '';
}

function toonRunFout(msg) {
  const el = $('cfl-resultaat');
  if (!el) return;
  el.innerHTML = `
    <div class="alert alert-error">
      <span class="alert-icon nav-icon-lucide" aria-hidden="true" style="mask-image:url('/img/lucide/x.svg');-webkit-mask-image:url('/img/lucide/x.svg');background:var(--status-fout);display:inline-block;width:16px;height:16px;mask-repeat:no-repeat;mask-position:center;mask-size:contain;-webkit-mask-repeat:no-repeat;-webkit-mask-position:center;-webkit-mask-size:contain"></span>
      <div>
        <strong>Run mislukt.</strong>
        <div style="margin-top:.25rem;font-family:var(--font-mono, monospace);font-size:.78rem">${escapeHtml(msg)}</div>
      </div>
    </div>
  `;
  const sam = $('cfl-samenvatting');
  if (sam) sam.textContent = 'Fout';
}

function statusBadge(status) {
  // status uit engines: 'PASS' | 'FAIL' | 'OVERGESLAGEN' (of 'PASS_OF_SKIP' etc.)
  const upper = String(status || '').toUpperCase();
  let klasse = 'nav-tag';
  if (upper === 'PASS')          klasse = 'nav-tag';
  else if (upper === 'FAIL')     klasse = 'nav-tag beta';
  else if (upper === 'OVERGESLAGEN' || upper === 'SKIP') klasse = 'nav-tag';
  return `<span class="${klasse}" style="text-transform:uppercase">${escapeHtml(upper || '?')}</span>`;
}

function badgeKleur(status) {
  const upper = String(status || '').toUpperCase();
  if (upper === 'PASS') return 'var(--status-gelukt)';
  if (upper === 'FAIL') return 'var(--status-fout)';
  return 'var(--kleur-gedempt)';
}

function badge(status) {
  const kleur = badgeKleur(status);
  return `<span style="display:inline-block;padding:.1rem .5rem;border-radius:0;
    background:${kleur};color:var(--kleur-wit);font-size:.7rem;font-weight:600;text-transform:uppercase">
    ${escapeHtml(String(status || '?').toUpperCase())}</span>`;
}

function samenvatTekst(sam, resultaten) {
  if (!sam) return '';
  const p = typeof sam.geslaagd === 'number' ? sam.geslaagd : 0;
  const f = typeof sam.gefaald === 'number'  ? sam.gefaald  : 0;
  const s = typeof sam.overgeslagen === 'number' ? sam.overgeslagen : 0;
  // AC-15: "totale duurMs van de run". De engine-samenvatting bevat
  // dat veld (nog) niet; sommeer daarom de per-record durations zelf.
  let d = typeof sam.duurMs === 'number' ? sam.duurMs : null;
  if (d == null && Array.isArray(resultaten)) {
    d = resultaten.reduce((tot, r) => {
      const eigen = typeof r.duurMs === 'number' ? r.duurMs : 0;
      const stapDur = Array.isArray(r.stappen)
        ? r.stappen.reduce((t2, st) => t2 + (typeof st.duurMs === 'number' ? st.duurMs : 0), 0)
        : 0;
      return tot + eigen + stapDur;
    }, 0);
  }
  const parts = [`${p} pass`, `${f} fail`];
  if (s > 0) parts.push(`${s} overgeslagen`);
  if (d != null) parts.push(`${d} ms`);
  return parts.join(' · ');
}

// Menselijke uitleg waarom een test is overgeslagen (met call-to-action).
function skipUitleg(reden) {
  if (!reden) return 'Deze test is overgeslagen.';
  if (reden === 'leverancierConfig ontbreekt') {
    return "In modus 'Via jouw software' toetst deze eis een gekoppelde leverancier , die is in deze sandbox niet aangesloten. "
         + "Kies modus 'Ingebouwde referentie' om de eis tegen de referentie-implementatie te draaien.";
  }
  if (/LR-schakelaar staat UIT/.test(reden)) {
    return "Deze test heeft het Leveringsregister nodig. Zet 'LR raadplegen' op Aan.";
  }
  const m = reden.match(/ecModi: ([^)]+)/);
  if (m) {
    const modi = m[1].replace(/echt/g, 'Via jouw software').replace(/gefaked/g, 'Ingebouwde referentie');
    return `Deze test draait alleen in modus: ${modi}.`;
  }
  return reden;
}

// "Wat is er uitgevoerd"-regel op basis van de gebruikte instellingen.
function runContextTekst() {
  if (state.opvangActief) {
    return `Uitgevoerd , <strong>opvang van jouw eigen software</strong> (echt verkeer).`;
  }
  const modus = state.mode === 'echt' ? 'Via jouw software' : 'Ingebouwde referentie';
  return `Uitgevoerd , modus <strong>${modus}</strong>, Leveringsregister <strong>${state.lrAan ? 'aan' : 'uit'}</strong>.`;
}

// Rechter-kaart-titel volgt welke run draaide: referentie of opgevangen leverancier-verkeer.
// ITEM-0089 , bij een bronhouder-selectie tonen we een aparte titel die de
// referentie benoemt (AC-11): niet "Luister-sessie-resultaat" (dat is Zone 2),
// niet "Opgevangen leverancier-verkeer" (dat is Zone 2 met echt verkeer).
function setResultaatTitel() {
  const t = document.getElementById('cfl-resultaat-titel');
  if (!t) return;
  if (state.opvangActief) {
    t.textContent = 'Opgevangen leverancier-verkeer';
  } else if (state.gekozen && state.gekozen.kind === 'flow' &&
             state.gekozen.item && state.gekozen.item.spoor === 'bronhouder') {
    t.textContent = 'Bronhouder-referentie-resultaat';
  } else {
    t.textContent = 'Referentie-resultaat';
  }
}

function toonCtResultaat(json) {
  const el = $('cfl-resultaat');
  const sam = $('cfl-samenvatting');
  if (!el) return;
  const alle = Array.isArray(json.resultaten) ? json.resultaten : [];
  // Verberg tests die alleen door de ctId-filter zijn overgeslagen: die horen
  // niet bij deze run (de gebruiker koos één test).
  const resultaten = alle.filter(r => !(r.status === 'overgeslagen' && r.reden === 'filter ctId'));
  const sv = {
    geslaagd:     resultaten.filter(r => r.status === 'pass').length,
    gefaald:      resultaten.filter(r => r.status === 'fail').length,
    overgeslagen: resultaten.filter(r => r.status === 'overgeslagen').length,
  };
  if (sam) sam.textContent = samenvatTekst(sv, resultaten);
  if (resultaten.length === 0) {
    el.innerHTML = `<div class="cfl-run-context">${runContextTekst()}</div><div class="text-muted">Geen resultaten teruggegeven.</div>`;
    return;
  }
  el.innerHTML = `<div class="cfl-run-context">${runContextTekst()}</div>` + resultaten.map((r, ri) => `
    <div class="card mb-2 reveal" style="border:1px solid var(--kleur-lijn);animation-delay:${ri * 60}ms">
      <div class="card-body" style="padding:.75rem">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem">
          <div>
            <strong>${escapeHtml(r.titel || r.ctId || '')}</strong>
          </div>
          ${badge(r.status)}
        </div>
        ${r.specRef ? `<div style="font-size:.72rem;color:var(--text-muted);margin-top:.25rem">Spec: <code>${escapeHtml(r.specRef)}</code></div>` : ''}
        ${r.status === 'overgeslagen' ? `<div class="cfl-skip-reden">${escapeHtml(skipUitleg(r.reden))}</div>` : ''}
        ${typeof r.duurMs === 'number' && r.status !== 'overgeslagen' ? `<div style="font-size:.72rem;color:var(--text-muted)">Duur: ${r.duurMs} ms</div>` : ''}
        ${r.fout ? `<div class="alert alert-error" style="margin-top:.5rem;font-size:.78rem"><span class="alert-icon nav-icon-lucide" aria-hidden="true" style="mask-image:url('/img/lucide/x.svg');-webkit-mask-image:url('/img/lucide/x.svg');background:var(--status-fout);display:inline-block;width:16px;height:16px;mask-repeat:no-repeat;mask-position:center;mask-size:contain;-webkit-mask-repeat:no-repeat;-webkit-mask-position:center;-webkit-mask-size:contain"></span><div>${escapeHtml(r.fout)}</div></div>` : ''}
        ${Array.isArray(r.opmerkingen) && r.opmerkingen.length > 0
          ? `<ul style="margin:.4rem 0 0 1rem;padding:0;font-size:.78rem">${r.opmerkingen.map((o) => `<li>${escapeHtml(o)}</li>`).join('')}</ul>`
          : ''}
      </div>
    </div>
  `).join('');
}

// Menselijke omschrijving per raadpleeg-query (de code blijft als spec-verwijzing).
const QUERY_LABELS = {
  'QBR-0001-ZA': 'Eigen bemiddelingspecificatie raadplegen',
  'QBR-0002-ZA': 'Overlappende bemiddelingspecificaties raadplegen',
  'QBR-0003-ZA': 'Overlappende bemiddelingspecificaties raadplegen',
  'QBR-0009-ZAr': 'Regiehouder raadplegen',
  'QIR-0002-ZA': 'Onderliggende indicatie raadplegen',
  'QLR-0001-ZA': 'Levering raadplegen',
  'QLR-0002-ZA': 'Verzoek raadplegen',
};
function queryLabel(queryId) {
  return QUERY_LABELS[queryId] || (queryId || 'Raadpleging');
}

// Bevragingen waarvan de spec-basis nog niet vaststaat (voorlopig). Het label
// hoort bij de BEVRAGING, niet bij de flow-naam. QLR-0001-ZA: UCLR-0001 CAUTION
// (PIP-toegangscontrole nog niet getoetst, query kan nog wijzigen).
const VOORLOPIGE_QUERIES = new Set(['QLR-0001-ZA']);
function queryIsVoorlopig(queryId) {
  return VOORLOPIGE_QUERIES.has(queryId);
}

// ── ITEM-0076: uitklapbaar request/response-detail per flow-stap ────

// Renders het request-blok "Query (GraphQL)".
function detailBlokQuery(request) {
  const bron = request && request.query;
  const inhoud = bron
    ? `<pre class="cfl-detail-mono">${escapeHtml(bron)}</pre>`
    : `<div class="cfl-detail-onbekend">Deze sandbox-run legt dit nog niet vast</div>`;
  return `
    <div class="cfl-detail-blok">
      <div class="cfl-detail-label">Query (GraphQL)</div>
      ${inhoud}
    </div>
  `;
}

// Renders het request-blok "Variabelen (JSON)".
function detailBlokVars(request) {
  const bron = request ? request.variables : null;
  const inhoud = bron
    ? `<pre class="cfl-detail-mono">${escapeHtml(JSON.stringify(bron, null, 2))}</pre>`
    : `<div class="cfl-detail-onbekend">Deze sandbox-run legt dit nog niet vast</div>`;
  return `
    <div class="cfl-detail-blok">
      <div class="cfl-detail-label">Variabelen (JSON)</div>
      ${inhoud}
    </div>
  `;
}

// Renders het request-blok "X-B3 tracing" (traceId + spanId op aparte regels).
function detailBlokTracing(request) {
  const t = request && request.tracing;
  const inhoud = t
    ? `<pre class="cfl-detail-mono">traceId: ${escapeHtml(t.traceId || '')}\nspanId:  ${escapeHtml(t.spanId || '')}</pre>`
    : `<div class="cfl-detail-onbekend">Deze sandbox-run legt dit nog niet vast</div>`;
  return `
    <div class="cfl-detail-blok">
      <div class="cfl-detail-label">X-B3 tracing</div>
      ${inhoud}
    </div>
  `;
}

// Renders het request-regel (URL) , met -mock-segment ongefilterd zichtbaar.
function detailBlokUrl(request) {
  const url = request && request.url;
  if (!url) return '';
  const reg = request.register ? `<span class="cfl-detail-tag">${escapeHtml(request.register.toUpperCase())}</span>` : '';
  return `
    <div class="cfl-detail-blok cfl-detail-blok-url">
      <div class="cfl-detail-label">Doel-URL</div>
      <div class="cfl-detail-mono cfl-detail-url">${reg} ${escapeHtml(url)}</div>
    </div>
  `;
}

// Renders het response-blok. AC-6 semantiek:
//   response.gestubd === true         → label "gestubd , geen live HTTP-respons (referentie-antwoord)" + JSON
//   response.gestubd falsy + data     → JSON zonder extra label
//   responseData werkelijk null/undef → "Deze sandbox-run legt dit nog niet vast"
function detailBlokResponse(response) {
  if (!response) {
    return `
      <div class="cfl-detail-blok">
        <div class="cfl-detail-label">Response</div>
        <div class="cfl-detail-onbekend">Deze sandbox-run legt dit nog niet vast</div>
      </div>
    `;
  }
  const isGestubd = response.gestubd === true;
  const heeftData = response.responseData != null;
  const httpKop = typeof response.httpStatus === 'number'
    ? `<span class="cfl-detail-sublabel">HTTP ${response.httpStatus}</span>`
    : '';
  const gestubdLabel = isGestubd
    ? `<div class="cfl-detail-sublabel">gestubd , geen live HTTP-respons (referentie-antwoord)</div>`
    : '';
  if (!heeftData && !isGestubd) {
    return `
      <div class="cfl-detail-blok">
        <div class="cfl-detail-label">Response</div>
        ${httpKop}
        <div class="cfl-detail-onbekend">Deze sandbox-run legt dit nog niet vast</div>
      </div>
    `;
  }
  const tekst = heeftData ? JSON.stringify(response.responseData, null, 2) : 'null';
  return `
    <div class="cfl-detail-blok">
      <div class="cfl-detail-label">Response</div>
      ${httpKop}
      ${gestubdLabel}
      <pre class="cfl-detail-mono">${escapeHtml(tekst)}</pre>
    </div>
  `;
}

// Kop-framing conform AC-7 (ITEM-0074) , normatief en niet te verwijderen.
// ITEM-0077 Fase 6 , omgedraaide framing: bij opvang-run tonen we het écht
// opgevangen leverancier-verkeer centraal en het spec-referentieverzoek als
// vergelijking. De term "Gesimuleerd" verschijnt NIET bij het opvang-verkeer
// (AC-21 normatief).
function detailKopFraming() {
  if (state.opvangActief) {
    return `
      <div class="cfl-detail-koptekst">
        <strong>Opgevangen leverancier-verzoek</strong>
        <div>Dit is het écht ontvangen verzoek van jouw aangesloten software (via de opvang-route op PEP). Ernaast: het verwachte verzoek uit de spec-referentie.</div>
      </div>
    `;
  }
  return `
    <div class="cfl-detail-koptekst">
      <strong>Gesimuleerd referentieverkeer (sandbox)</strong>
      <div>Referentie-verzoek van de gesimuleerde zorgaanbieder , zo hoort jouw software dit te versturen. Dit is niet het verkeer van een aangesloten leverancier.</div>
    </div>
  `;
}

// Bepaal of een stap überhaupt een uitklap-detail heeft (request- of response-veld).
function stapHeeftDetail(s) {
  return !!(s && (s.request || s.response));
}

// Rendert één flow-stap-rij inclusief chevron-toggle en detail-paneel.
function renderFlowStap(s, i, flowIdx) {
  const heeftDetail = stapHeeftDetail(s);
  const panelId = `cfl-stap-detail-${flowIdx}-${i}`;
  const chevronKnop = heeftDetail
    ? `<button type="button" class="cfl-stap-toggle" aria-expanded="false" aria-controls="${panelId}" data-stap-toggle="${panelId}" title="Toon verzonden verzoek en ontvangen antwoord"><span class="cfl-stap-chevron nav-icon-lucide" aria-hidden="true" style="mask-image:url('/img/lucide/chevron-right.svg');-webkit-mask-image:url('/img/lucide/chevron-right.svg')"></span></button>`
    : '';
  const detailPaneel = heeftDetail ? `
    <div id="${panelId}" class="cfl-stap-detail" role="region" aria-label="Referentieverzoek en -antwoord voor stap ${i + 1}">
      <div class="cfl-stap-detail-inner">
        ${detailKopFraming()}
        ${detailBlokUrl(s.request)}
        ${detailBlokQuery(s.request)}
        ${detailBlokVars(s.request)}
        ${detailBlokTracing(s.request)}
        ${detailBlokResponse(s.response)}
      </div>
    </div>
  ` : '';
  return `
    <div class="cfl-stap-rij reveal" style="animation-delay:${(i + 1) * 70}ms">
      <div class="cfl-stap-hoofd">
        <div>
          <div style="font-size:.78rem"><strong>Stap ${i + 1}: ${escapeHtml(queryLabel(s.queryId))}</strong>${queryIsVoorlopig(s.queryId) ? ' <span title="Spec nog niet definitief, UCLR-0001 CAUTION" style="font-size:.66rem;font-weight:600;color:var(--status-waarschuwing);background:var(--kleur-vlak-zacht);padding:.05rem .35rem;border-radius:0;vertical-align:middle">voorlopig</span>' : ''}</div>
          <div style="font-size:.68rem;color:var(--text-muted)">volgens <span style="font-family:var(--font-mono, monospace)">${escapeHtml(s.queryId || '?')}</span>${typeof s.duurMs === 'number' ? ` · ${s.duurMs} ms` : ''}</div>
          ${s.fout ? `<div style="font-size:.72rem;color:var(--status-fout);margin-top:.15rem">${escapeHtml(s.fout)}</div>` : ''}
          ${s.reden ? `<div style="font-size:.72rem;color:var(--text-muted);margin-top:.15rem">${escapeHtml(s.reden)}</div>` : ''}
        </div>
        <div class="cfl-stap-hoofd-rechts">
          ${badge(s.status)}
          ${chevronKnop}
        </div>
      </div>
      ${detailPaneel}
    </div>
  `;
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0164 , afleverfout-toelichting bij een niet-200 notificatie-ack
// ───────────────────────────────────────────────────────────────────
// Bij een afleverfout van een notificatie (bijv. HTTP 404 omdat het
// pad in het notificatie-adres niet klopt) liet de tooling voorheen
// alleen de kale statuscode zien. Deze helper geeft, datagestuurd op
// basis van de statuscode of ack-status, een korte diagnose met een
// concrete oplossingstekst, zodat de leverancier de fout zelf kan
// opsporen zonder terug te moeten naar de chat.
//
// Additief: bij een geslaagde aflevering (HTTP 200) is de terugwaarde
// een lege string en verandert er niets aan de bestaande render.
//
// Terminologie: "notificatie" (nooit "melding". Melding is de aparte
// zendMelding-mutatie die deze sandbox niet gebruikt).
//
// @param {object} arg
// @param {number|null} arg.httpStatus , HTTP-status van het ack-antwoord,
//   of null bij timeout / geen antwoord.
// @param {string|null} arg.ackStatus  , de engine-classificatie
//   ('pass' | 'non-200' | 'timeout' | 'trigger-fout' | null).
// @returns {string} HTML-fragment met de toelichting, of '' als de
//   aflevering geslaagd was (HTTP 200) of te weinig data is.
// ═══════════════════════════════════════════════════════════════════
function bouwAfleverfoutToelichting(arg) {
  const httpStatus = arg && arg.httpStatus != null ? Number(arg.httpStatus) : null;
  const ackStatus  = arg && arg.ackStatus ? String(arg.ackStatus) : null;
  // Groene tak: geslaagde aflevering → geen toelichting.
  if (httpStatus === 200) return '';
  let titel;
  let oorzaak;
  let oplossing;
  if (httpStatus === 404) {
    titel     = 'Afleverfout: HTTP 404, pad niet gevonden';
    oorzaak   = 'Het pad in het notificatie-adres klopt niet, of de ontvangende software draait niet op de opgegeven poort.';
    oplossing = 'Controleer bij "Software aansluiten" of het notificatie-adres eindigt op <code>/api/notificaties</code> (meervoud) en of jouw software daadwerkelijk luistert op de opgegeven host en poort.';
  } else if (httpStatus === 401 || httpStatus === 403) {
    titel     = `Afleverfout: HTTP ${httpStatus}, autorisatie geweigerd`;
    oorzaak   = 'De ontvanger accepteerde het token niet, of het policy-enforcement point (PEP) blokkeerde de call.';
    oplossing = 'Controleer de token-configuratie (audience, scopes, geldigheid) en of de PEP-instelling voor deze notificatie-route klopt.';
  } else if (ackStatus === 'timeout' || (httpStatus == null && ackStatus && ackStatus !== 'pass')) {
    titel     = 'Afleverfout: geen antwoord ontvangen';
    oorzaak   = 'De ontvanger reageerde niet binnen het tijdvenster, mogelijk niet bereikbaar op de opgegeven host of poort.';
    oplossing = 'Controleer of jouw software draait en bereikbaar is op de host en poort uit het notificatie-adres.';
  } else if (typeof httpStatus === 'number') {
    titel     = `Afleverfout: HTTP ${httpStatus}`;
    oorzaak   = 'De ontvanger gaf een fout-status terug op de notificatie.';
    oplossing = 'Zie de response-body in het detail-paneel hieronder voor de foutmelding van jouw software.';
  } else {
    return '';
  }
  return `
    <div class="cfl-afleverfout-toelichting" role="note" style="margin-top:.35rem;padding:.5rem .6rem;border:1px solid var(--status-fout);background:var(--kleur-wit);border-radius:0">
      <div style="font-size:.78rem;font-weight:600;color:var(--status-fout)">${escapeHtml(titel)}</div>
      <div style="font-size:.72rem;margin-top:.15rem"><strong>Vermoedelijke oorzaak.</strong> ${oorzaak}</div>
      <div style="font-size:.72rem;margin-top:.15rem"><strong>Oplossing.</strong> ${oplossing}</div>
    </div>
  `;
}

// Uitklapbare ack-regel: toont de verzonden notificatie + het antwoord (ack)
// dat de ontvanger teruggaf. Hergebruikt het chevron/detail-patroon (ITEM-0076).
function renderAckRij(r, flowIdx) {
  if (r.ackStatus == null) return '';
  const d = r.ackDetail || {};
  const heeftDetail = !!(d.request != null || d.response != null || d.httpStatus != null);
  const panelId = `cfl-ack-detail-${flowIdx}`;
  const chevronKnop = heeftDetail
    ? `<button type="button" class="cfl-stap-toggle" aria-expanded="false" aria-controls="${panelId}" data-stap-toggle="${panelId}" title="Toon verzonden notificatie en het ack-antwoord"><span class="cfl-stap-chevron nav-icon-lucide" aria-hidden="true" style="mask-image:url('/img/lucide/chevron-right.svg');-webkit-mask-image:url('/img/lucide/chevron-right.svg')"></span></button>`
    : '';
  const reqBlok = d.request != null
    ? `<div class="cfl-detail-blok"><div class="cfl-detail-label">Verzonden notificatie</div><pre class="cfl-detail-mono">${escapeHtml(JSON.stringify(d.request, null, 2))}</pre></div>`
    : '';
  const respBlok = heeftDetail
    ? detailBlokResponse({ httpStatus: d.httpStatus, responseData: d.response })
    : '';
  const detailPaneel = heeftDetail ? `
    <div id="${panelId}" class="cfl-stap-detail" role="region" aria-label="Notificatie en ack-antwoord">
      <div class="cfl-stap-detail-inner">
        <div class="cfl-detail-koptekst"><strong>Ack , bevestiging van de notificatie</strong><div>De sandbox stuurde de notificatie; hieronder het antwoord (ack) dat de ontvanger teruggaf.</div></div>
        ${reqBlok}
        ${respBlok}
      </div>
    </div>` : '';
  const sub = [
    typeof r.duurMs === 'number' ? `${r.duurMs} ms` : '',
    d.httpStatus != null ? `HTTP ${d.httpStatus}` : '',
  ].filter(Boolean).join(' · ');
  // ITEM-0164 , bij een afleverfout een leesbare diagnose tonen; bij HTTP 200
  // levert de helper een lege string en verandert er niets aan de render.
  const foutToelichting = bouwAfleverfoutToelichting({
    httpStatus: d.httpStatus,
    ackStatus:  r.ackStatus,
  });
  return `
    <div class="cfl-stap-rij">
      <div class="cfl-stap-hoofd">
        <div>
          <div style="font-size:.78rem"><strong>Ack</strong> <span style="color:var(--text-muted)">(bevestiging notificatie)</span></div>
          ${sub ? `<div style="font-size:.68rem;color:var(--text-muted)">${escapeHtml(sub)}</div>` : ''}
        </div>
        <div class="cfl-stap-hoofd-rechts">
          ${badge(r.ackStatus)}
          ${chevronKnop}
        </div>
      </div>
      ${foutToelichting}
      ${detailPaneel}
    </div>
  `;
}

function toonFlowResultaat(json) {
  const el = $('cfl-resultaat');
  const sam = $('cfl-samenvatting');
  if (!el) return;
  const flowNaam = state.gekozen && state.gekozen.item ? state.gekozen.item.beschrijving : '';
  const resultaten = Array.isArray(json.resultaten) ? json.resultaten : [];
  if (sam) sam.textContent = samenvatTekst(json.samenvatting, resultaten);
  if (resultaten.length === 0) {
    el.innerHTML = `<div class="cfl-run-context">${runContextTekst()}</div><div class="text-muted">Geen flow-resultaten teruggegeven.</div>`;
    return;
  }
  el.innerHTML = `<div class="cfl-run-context">${runContextTekst()}</div>` + resultaten.map((r, flowIdx) => {
    const stappen = Array.isArray(r.stappen) ? r.stappen : [];
    // AC-9: ack-only flow (0 stappen) toont bestaande melding , geen uitklap-skelet.
    const stappenHtml = stappen.length === 0
      ? '<div class="text-muted" style="font-size:.78rem;margin-top:.3rem">Geen raadpleegstappen (ack-only flow).</div>'
      : stappen.map((s, i) => renderFlowStap(s, i, flowIdx)).join('');
    return `
      <div class="card mb-2 reveal" style="border:1px solid var(--kleur-lijn)">
        <div class="card-body" style="padding:.75rem">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem">
            <div>
              <strong>${escapeHtml(flowNaam || r.flowId || '')}</strong>
            </div>
            ${badge(r.status)}
          </div>
          ${r.fout ? `<div class="alert alert-error" style="margin-top:.5rem;font-size:.78rem"><span class="alert-icon nav-icon-lucide" aria-hidden="true" style="mask-image:url('/img/lucide/x.svg');-webkit-mask-image:url('/img/lucide/x.svg');background:var(--status-fout);display:inline-block;width:16px;height:16px;mask-repeat:no-repeat;mask-position:center;mask-size:contain;-webkit-mask-repeat:no-repeat;-webkit-mask-position:center;-webkit-mask-size:contain"></span><div>${escapeHtml(r.fout)}</div></div>` : ''}
          <div style="margin-top:.5rem">${renderAckRij(r, flowIdx)}${stappenHtml}</div>
        </div>
      </div>
    `;
  }).join('');
}

// Event-delegation voor de chevron-toggle. Guard voorkomt dubbele listener
// bij re-mount, analoog aan `bindKeuzeKlik`.
function bindStapToggle() {
  if (document._cflStapToggleBound) return;
  document._cflStapToggleBound = true;
  document.addEventListener('click', (e) => {
    const knop = e.target.closest('[data-stap-toggle]');
    if (!knop) return;
    const panelId = knop.dataset.stapToggle;
    if (!panelId) return;
    const panel = document.getElementById(panelId);
    if (!panel) return;
    const openNu = knop.getAttribute('aria-expanded') === 'true';
    knop.setAttribute('aria-expanded', openNu ? 'false' : 'true');
    panel.classList.toggle('open', !openNu);
  });
}

// ── ITEM-0077 Fase 6 , Opvang-run ────────────────────────────────
// De opvang-run rendert hetzelfde flow-record als /api/flowtest/run, maar
// met omgedraaide framing: het echt-opgevangen leverancier-verkeer staat
// centraal en de spec-referentie is de vergelijking. `state.opvangActief`
// stuurt `detailKopFraming` aan (AC-21 normatief).
// ITEM-0078 Fase E , lees de notificatie-modus-radio.
// Retourneert 'via-pep' (default) of 'direct'. Server valideert.
function leesNotificatieModus() {
  const nodes = document.querySelectorAll('input[name="cfl-opvang-notif-modus"]');
  for (const n of nodes) {
    if (n.checked) return n.value === 'direct' ? 'direct' : 'via-pep';
  }
  return 'via-pep';
}

async function runOpvang() {
  const agbInput = $('cfl-opvang-agb');
  const flowSel  = $('cfl-opvang-flow');
  const statusEl = $('cfl-opvang-status');
  const agb    = agbInput ? agbInput.value.trim() : '';
  const flowId = flowSel ? flowSel.value : 'FLOW-ZA-01';
  const flow   = state.flows.find(f => f.id === flowId);
  const isBronhouder = flow && flow.spoor === 'bronhouder';
  const notificatieModus = leesNotificatieModus();
  if (!agb) {
    if (statusEl) statusEl.textContent = 'AGB-code verplicht.';
    return;
  }

  // ITEM-0096 , Bronhouder-spoor: aan/uit-schakelaar in plaats van
  // eenmalige run. Toggle op basis van huidige sessie-state.
  if (isBronhouder) {
    if (state.luisterActief) {
      await stopBronhouderLuisterSessie();
    } else {
      await startBronhouderLuisterSessie({ agb, flowId });
    }
    return;
  }

  if (state.opvangLoading) return;
  state.opvangLoading = true;
  if (statusEl) {
    statusEl.textContent = `Opvang-run draait (notificatie ${notificatieModus === 'direct' ? 'direct naar leverancier' : 'via PEP'})…`;
  }
  state.opvangActief = true;
  toonBezigInResultaat();
  try {
    const resp = await fetch('/api/opvang/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agb, flowId, notificatieModus }),
    });
    const json = await veiligJson(resp);
    if (!resp.ok) {
      toonRunFout((json && json.error) ? json.error : `HTTP ${resp.status}`);
      return;
    }
    // De opvang-runner retourneert één flow-record. Wrap in de
    // /api/flowtest/run-vorm zodat `toonFlowResultaat` hem kan renderen.
    const wrapped = {
      resultaten: [json],
      samenvatting: {
        geslaagd: json.status === 'pass' ? 1 : 0,
        gefaald:  json.status === 'fail' ? 1 : 0,
        duurMs:   json.duurMs || 0,
      },
    };
    toonFlowResultaat(wrapped);
    if (statusEl) statusEl.textContent = `Klaar , status ${json.status}`;
  } catch (err) {
    toonRunFout(err.message || String(err));
  } finally {
    state.opvangLoading = false;
  }
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0096 , Bronhouder luister-sessie (Zone 2, S7 aan/uit-schakelaar)
// ───────────────────────────────────────────────────────────────────
// De vaste 15 s-wacht van /api/bronhouder/run is vervangen door een door
// de user gestuurde start/stop-toggle. De sandbox blijft "gewapend" tot
// de user zelf stopt of de 10-min-veiligheidstimeout aftreedt.
//
// UI-elementen (dynamisch aangemaakt, geen HTML-wijziging nodig):
//   #cfl-luister-indicator   , "Aan het luisteren voor AGB … Geen tijdslimiet."
//   #cfl-luister-verlopen    , "Sessie verlopen na 10 minuten"-melding
// De bestaande knop #cfl-opvang-run dient als toggle: label wordt door
// `bijwerkOpvangUiVoorSpoor` en `zetLuisterUi` beheerd.
// ═══════════════════════════════════════════════════════════════════

function zetLuisterUi(actief) {
  state.luisterActief = actief;
  const knop = $('cfl-opvang-run');
  const statusEl = $('cfl-opvang-status');
  const indicator = zorgVoorLuisterIndicator();
  if (knop) {
    knop.textContent = actief ? 'Stop luisteren' : 'Luister-sessie starten';
  }
  if (indicator) {
    if (actief) {
      // AC-10: live-indicator zonder aftel-countdown.
      indicator.style.display = '';
      indicator.innerHTML =
        '<span class="alert-icon" aria-hidden="true" style="display:inline-block;width:16px;height:16px;background:currentColor;mask:url(\'/img/lucide/headphones.svg\') center/contain no-repeat;-webkit-mask:url(\'/img/lucide/headphones.svg\') center/contain no-repeat"></span>' +
        '<div><strong>Aan het luisteren voor AGB ' + escapeHtml(state.luisterAgb || '') +
        '</strong> , stuur nu je notificatie vanuit je eigen applicatie. Geen tijdslimiet.</div>';
    } else {
      indicator.style.display = 'none';
      indicator.innerHTML = '';
    }
  }
  if (!actief && statusEl && !statusEl.textContent.includes('verlopen')) {
    statusEl.textContent = '';
  }
}

function zorgVoorLuisterIndicator() {
  let el = $('cfl-luister-indicator');
  if (el) return el;
  const anker = $('cfl-opvang-status');
  if (!anker || !anker.parentNode) return null;
  el = document.createElement('div');
  el.id = 'cfl-luister-indicator';
  el.className = 'alert alert-info';
  el.style.cssText = 'display:none;margin-top:.5rem;font-size:.82rem';
  anker.parentNode.insertBefore(el, anker);
  return el;
}

function toonSessieVerlopen() {
  const statusEl = $('cfl-opvang-status');
  if (statusEl) {
    statusEl.textContent =
      'Sessie verlopen na 10 minuten. Start een nieuwe sessie als je wilt doorgaan.';
  }
  const indicator = zorgVoorLuisterIndicator();
  if (indicator) {
    indicator.style.display = '';
    indicator.innerHTML =
      '<span class="alert-icon" aria-hidden="true" style="display:inline-block;width:16px;height:16px;background:currentColor;mask:url(\'/img/lucide/clock.svg\') center/contain no-repeat;-webkit-mask:url(\'/img/lucide/clock.svg\') center/contain no-repeat"></span>' +
      '<div><strong>Sessie verlopen na 10 minuten.</strong> Start een nieuwe sessie als je wilt doorgaan.</div>';
  }
}

async function startBronhouderLuisterSessie({ agb, flowId }) {
  const statusEl = $('cfl-opvang-status');
  state.luisterAgb = agb;
  state.luisterFlowId = flowId;
  state.luisterAantalResultaten = 0;
  if (statusEl) statusEl.textContent = 'Sessie starten…';
  try {
    const resp = await fetch('/api/bronhouder/luister/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agb, flowId }),
    });
    const json = await veiligJson(resp);
    if (!resp.ok) {
      toonRunFout((json && json.error) ? json.error : `HTTP ${resp.status}`);
      return;
    }
    zetLuisterUi(true);
    state.opvangActief = true;
    if (statusEl) statusEl.textContent = `Sessie actief , luisteren voor AGB ${agb}.`;
    startLuisterPoll();
  } catch (err) {
    toonRunFout(err.message || String(err));
  }
}

async function stopBronhouderLuisterSessie() {
  stopLuisterPoll();
  const agb = state.luisterAgb;
  const statusEl = $('cfl-opvang-status');
  if (agb) {
    try {
      await fetch('/api/bronhouder/luister/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agb }),
      });
    } catch (_err) { /* stop is best-effort */ }
  }
  zetLuisterUi(false);
  if (statusEl) statusEl.textContent = 'Sessie gestopt.';
}

function startLuisterPoll() {
  stopLuisterPoll();
  // AC-14: interval van 1 s. Buiten actieve sessie geen timers.
  state.luisterPollTimer = setInterval(pollLuisterStatus, 1000);
}

function stopLuisterPoll() {
  if (state.luisterPollTimer) {
    clearInterval(state.luisterPollTimer);
    state.luisterPollTimer = null;
  }
}

async function pollLuisterStatus() {
  const agb = state.luisterAgb;
  if (!agb) { stopLuisterPoll(); return; }
  try {
    const resp = await fetch(`/api/bronhouder/luister/status?agb=${encodeURIComponent(agb)}`);
    if (!resp.ok) {
      // 404 = geen sessie meer op de server (bv. serverrestart). Netjes afsluiten.
      if (resp.status === 404) {
        stopLuisterPoll();
        zetLuisterUi(false);
      }
      return;
    }
    const json = await veiligJson(resp);
    if (!json) return;
    if (json.status === 'verlopen') {
      // AC-12: poll stopt, indicator vervangen door verlopen-melding,
      // knop reset naar "Luister-sessie starten".
      stopLuisterPoll();
      zetLuisterUi(false);
      toonSessieVerlopen();
      return;
    }
    if (json.status === 'gestopt') {
      stopLuisterPoll();
      zetLuisterUi(false);
      return;
    }
    // status === 'luisteren'. Check op nieuwe resultaten.
    const resultaten = Array.isArray(json.resultaten) ? json.resultaten : [];
    if (resultaten.length > state.luisterAantalResultaten) {
      // Nieuwe evaluaties , render alle (bestaande + nieuwe) cumulatief.
      renderBronhouderResultatenLijst(resultaten);
      state.luisterAantalResultaten = resultaten.length;
      const statusEl = $('cfl-opvang-status');
      if (statusEl) {
        const laatste = resultaten[resultaten.length - 1];
        statusEl.textContent = `Notificatie #${resultaten.length} opgevangen , eindoordeel ${laatste.eindoordeel}. Sessie blijft aan.`;
      }
    }
  } catch (_err) {
    // Netwerkfout tijdens poll: negeer stil , de volgende tick pikt hem op.
  }
}

// Render cumulatief: eerste record via bestaande `renderBronhouderResultaat`
// (behoudt titel/samenvatting), extra records eronder aangeplakt.
function renderBronhouderResultatenLijst(resultaten) {
  if (!resultaten.length) return;
  // Render laatste record via bestaande renderer (die vult titel + samenvatting).
  const laatste = resultaten[resultaten.length - 1];
  renderBronhouderResultaat(laatste);
  // Extra records (indien meer dan 1) toevoegen boven het laatste record.
  if (resultaten.length > 1) {
    const el = $('cfl-resultaat');
    if (!el) return;
    // Bouw een lijst van eerder-record-blokken (index 0 t/m len-2).
    const eerdere = resultaten.slice(0, -1).map((rec, i) => (
      '<details class="cfl-eerder-resultaat" style="margin-bottom:.5rem" ' +
        (i === resultaten.length - 2 ? '' : '') + '>' +
        '<summary style="cursor:pointer;font-size:.78rem;color:var(--text-muted)">' +
          'Eerdere notificatie #' + (i + 1) + ' , eindoordeel ' + escapeHtml(rec.eindoordeel || '') +
        '</summary>' +
        '<pre style="background:var(--kleur-vlak-zacht);padding:.5rem;border-radius:0;overflow:auto;font-size:.72rem;max-height:220px">' +
          escapeHtml(JSON.stringify(rec, null, 2)) +
        '</pre>' +
      '</details>'
    )).join('');
    // Plaats eerdere records vooraan.
    el.innerHTML =
      '<div style="font-size:.78rem;color:var(--text-muted);margin-bottom:.4rem">' +
        'Cumulatief: ' + resultaten.length + ' opgevangen notificatie(s) in deze sessie.' +
      '</div>' +
      eerdere +
      '<div style="margin-top:.6rem;font-weight:600;font-size:.78rem">Meest recente:</div>' +
      el.innerHTML;
  }
}

// ITEM-0086 Fase D , Renderer voor het driedelige bronhouder-run-record.
// Retourneert het resultaat-paneel met per stap (notificatie / raadpleging /
// response-toets) een badge + uitklapbare details.
function renderBronhouderResultaat(rec) {
  const el = $('cfl-resultaat');
  const titelEl = $('cfl-resultaat-titel');
  const samEl = $('cfl-samenvatting');
  if (titelEl) titelEl.textContent = 'Luister-sessie-resultaat';
  if (samEl) {
    samEl.innerHTML = `Eindoordeel <strong>${escapeHtml(rec.eindoordeel)}</strong> ` +
                      `· ${rec.duurMs || 0} ms`;
  }
  if (!el) return;
  const stappenHtml = (rec.stappen || []).map((s) => {
    const kleur = (s.status && (s.status.includes('geldig') || s.status.includes('geslaagd'))) ? 'success'
                : (s.status === 'overgeslagen') ? 'muted' : 'error';
    return `
      <div class="card" style="margin-bottom:.5rem">
        <div class="card-body" style="padding:.6rem .75rem">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem">
            <strong style="font-size:.85rem">Stap ${s.nr}: ${escapeHtml(s.naam || '')}</strong>
            <span class="badge badge-${kleur}" style="font-size:.7rem">${escapeHtml(s.status || '')}</span>
          </div>
          ${s.reden ? `<div class="text-muted" style="font-size:.78rem;margin-top:.3rem">${escapeHtml(s.reden)}</div>` : ''}
          <details style="margin-top:.35rem;font-size:.78rem">
            <summary style="cursor:pointer;color:var(--text-muted)">Details</summary>
            <pre style="background:var(--kleur-vlak-zacht);padding:.5rem;border-radius:0;overflow:auto;font-size:.72rem;max-height:220px">${escapeHtml(JSON.stringify(s, null, 2))}</pre>
          </details>
        </div>
      </div>
    `;
  }).join('');
  el.innerHTML = `
    <div style="margin-bottom:.6rem;font-size:.82rem">
      <strong>${escapeHtml(rec.flowId)}</strong> · AGB ${escapeHtml(rec.agb)} ·
      trigger <code>${escapeHtml(rec.verwachteTrigger || '')}</code>
    </div>
    ${stappenHtml}
  `;
}

// ── ITEM-0089 , Zone 1 bronhouder-referentie-renderer ────────────────
// Rendert het driedelige referentie-record uit /api/bronhouder/referentie
// met de drie artefact-blokken (notificatie / QLR-query / LR-array-response)
// + het driedelige stap-oordeel + eindoordeel. Voor informerende flows:
// notificatie + holle-pass-toelichting (geen query/response).
//
// AC-10 normatief , het label "Ingebouwde referentie (gesimuleerd)" wordt
// expliciet in de DOM getoond (memory feedback_sandbox_gesimuleerd_verkeer_framing_normatief).
function renderBronhouderReferentieResultaat(rec) {
  setResultaatTitel();
  const el   = $('cfl-resultaat');
  const sam  = $('cfl-samenvatting');
  const meta = rec.referentieMeta || {};
  const isInformerend = !!(state.gekozen && state.gekozen.item && state.gekozen.item.informerend);

  if (sam) {
    sam.innerHTML = `Eindoordeel <strong>${escapeHtml(rec.eindoordeel)}</strong>` +
                    ` · ${typeof rec.duurMs === 'number' ? rec.duurMs : 0} ms`;
  }
  if (!el) return;

  // Framing-label (normatief AC-10). "Ingebouwde referentie (gesimuleerd)"
  // MOET expliciet in de DOM staan.
  const label = meta.label || 'Ingebouwde referentie (gesimuleerd)';
  const framing = `
    <div class="cfl-detail-koptekst">
      <strong>${escapeHtml(label)}</strong>
      <div>Referentie-run voor het bronhouder-spoor , zo hoort jouw software
      dit als LR-bronhouder te doen. Dit is niet het verkeer van een
      aangesloten leverancier.</div>
    </div>
  `;

  // Stap-oordeel (driedelig).
  const stappenHtml = (rec.stappen || []).map((s) => {
    const kleur = (s.status && (String(s.status).includes('geldig') || String(s.status).includes('geslaagd')))
                    ? 'success'
                    : (s.status === 'overgeslagen') ? 'muted' : 'error';
    return `
      <div class="cfl-stap-rij">
        <div class="cfl-stap-hoofd">
          <div>
            <div style="font-size:.78rem"><strong>Stap ${s.nr}: ${escapeHtml(s.naam || '')}</strong></div>
            ${s.reden ? `<div style="font-size:.72rem;color:var(--text-muted);margin-top:.15rem">${escapeHtml(s.reden)}</div>` : ''}
          </div>
          <div class="cfl-stap-hoofd-rechts">
            <span class="badge badge-${kleur}" style="font-size:.7rem">${escapeHtml(s.status || '')}</span>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Artefact-blokken. Per raadplegende flow: notificatie + QLR-query + LR-array-response.
  // Per informerende flow: notificatie + holle-pass-toelichting.
  const notificatieBlok = `
    <div class="cfl-detail-blok">
      <div class="cfl-detail-label">1. Uitgaande notificatie (spec-conform)</div>
      <pre class="cfl-detail-mono">${escapeHtml(JSON.stringify(meta.notificatiePayload || null, null, 2))}</pre>
    </div>
  `;
  let queryBlok = '';
  let responseBlok = '';
  if (isInformerend) {
    queryBlok = `
      <div class="cfl-detail-blok">
        <div class="cfl-detail-label">2 + 3. Vervolg-raadpleging</div>
        <div class="cfl-detail-onbekend">
          Informerende notificatie , spec-zin "op de hoogte is van".
          Geen vervolg-raadpleging vereist (holle pass, architectuurdoc §5.5).
        </div>
      </div>
    `;
  } else {
    queryBlok = `
      <div class="cfl-detail-blok">
        <div class="cfl-detail-label">2. QLR-query (spec-conform, letterlijk uit de flow-definitie)</div>
        <pre class="cfl-detail-mono">${escapeHtml(meta.queryTemplate || '')}</pre>
        ${meta.queryVariabelen ? `<div class="cfl-detail-sublabel">Variabelen (data-chaining):</div>
        <pre class="cfl-detail-mono">${escapeHtml(JSON.stringify(meta.queryVariabelen, null, 2))}</pre>` : ''}
      </div>
    `;
    responseBlok = `
      <div class="cfl-detail-blok">
        <div class="cfl-detail-label">3. LR-response (array-vorm, spec-conform)</div>
        <pre class="cfl-detail-mono">${escapeHtml(JSON.stringify((meta.lrResponse && meta.lrResponse.data) || null, null, 2))}</pre>
      </div>
    `;
  }

  el.innerHTML = `
    <div class="cfl-run-context">Uitgevoerd , <strong>bronhouder-referentie</strong> (ingebouwd, gesimuleerd).</div>
    ${framing}
    <div style="margin:.8rem 0 .4rem;font-size:.82rem">
      <strong>${escapeHtml(rec.flowId)}</strong> · AGB ${escapeHtml(rec.agb)} ·
      trigger <code>${escapeHtml(rec.verwachteTrigger || '')}</code>
    </div>
    <div style="margin-top:.4rem">${stappenHtml}</div>
    <div style="margin-top:.8rem">
      ${notificatieBlok}
      ${queryBlok}
      ${responseBlok}
    </div>
  `;
}


// Reset `opvangActief` zodra de gebruiker een simulatie-run start of van
// scenariokeuze verandert , anders zou het framing-label per ongeluk aan
// simulatie-verkeer blijven plakken.
// ITEM-0089 , bij een bronhouder-flow-selectie forceren we modus 'gefaked'
// en verbergen we de modus-schakelaar: er is voor bronhouder geen echte
// externe LR in de referentie (de sandbox speelt hem). Bij een niet-bronhouder-
// selectie herstellen we de zichtbaarheid (geen doorval , memory
// reference_handler_tak_doorval_guard).
function _cflOnScenarioKeuze() {
  state.opvangActief = false;
  pasBronhouderModusZichtbaarheidToe();
}

// ITEM-0089 , Bronhouder-selectie forceert modus 'gefaked' en verbergt de
// modus-schakelaar. Andere selecties (CT, afnemer-flow) herstellen het.
// EXPLICIETE if/else voor beide takken (geen doorval, memory
// reference_handler_tak_doorval_guard).
function pasBronhouderModusZichtbaarheidToe() {
  const wrap = $('cfl-modus');
  const uitleg = $('cfl-modus-uitleg');
  const isBronhouder = !!(
    state.gekozen &&
    state.gekozen.kind === 'flow' &&
    state.gekozen.item &&
    state.gekozen.item.spoor === 'bronhouder'
  );
  if (isBronhouder) {
    state.mode = 'gefaked';
    if (wrap) {
      wrap.style.display = 'none';
      wrap.setAttribute('aria-hidden', 'true');
    }
    if (uitleg) {
      uitleg.textContent =
        'Bronhouder-referentie draait altijd tegen de ingebouwde referentie ' +
        '(gesimuleerd) , er is geen echte externe LR aangesloten.';
    }
    // Sync knop-styling met de gefaked-tab (voor eventueel later zichtbaar maken).
    if (wrap) {
      wrap.querySelectorAll('[data-modus]').forEach((b) => {
        b.classList.toggle('actief', b.dataset.modus === 'gefaked');
      });
    }
  } else {
    if (wrap) {
      wrap.style.display = '';
      wrap.removeAttribute('aria-hidden');
    }
    updateModusUitleg();
  }
}

if (typeof window !== 'undefined') {
  // Gedeelde helpers voor losse-situatie-testen (en ketentest-reis).
  // Zonder duplicatie
  // van logica: de nieuwe pagina-JS'jes hangen aan dezelfde state en
  // gebruiken de bestaande renderers voor het resultaatpaneel + Zone 2.
  window._cflApi = {
    state,
    escapeHtml,
    veiligJson,
    badge,
    badgeKleur,
    statusBadge,
    samenvatTekst,
    skipUitleg,
    // Fixture / preview / result renderers:
    renderFixtureInfo,
    toonPreview,
    toonBezigInResultaat,
    toonRunFout,
    toonCtResultaat,
    toonFlowResultaat,
    renderBronhouderReferentieResultaat,
    renderBronhouderResultaat,
    renderBronhouderResultatenLijst,
    // Bronhouder-luister-sessie:
    zetLuisterUi,
    toonSessieVerlopen,
    startBronhouderLuisterSessie,
    stopBronhouderLuisterSessie,
    startLuisterPoll,
    stopLuisterPoll,
    // Framing:
    detailKopFraming,
    setResultaatTitel,
    updateModusUitleg,
    pasBronhouderModusZichtbaarheidToe,
    // Helpers voor Zone 2 hint:
    bijwerkOpvangUiVoorSpoor,
    leesNotificatieModus,
    // Stap-toggle (chevron):
    bindStapToggle,
    // Query-label voor CT/flow-info:
    queryLabel,
    queryIsVoorlopig,
    // ITEM-0164 , gedeelde afleverfout-diagnostiek. De losse-situatie-testen-
    // pagina (ITEM-0162 fase D) roept deze helper aan voor de vergelijker;
    // eigen diagnostiek-tekst in losse-situatie-testen.js is een fout.
    bouwAfleverfoutToelichting,
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    // Voor unit-tests: expose de pure helpers.
    _internal: {
      state, samenvatTekst, badgeKleur, statusBadge, escapeHtml,
      // ITEM-0077 Fase 6 , voor framing-test.
      detailKopFraming,
      // ITEM-0083 (Optie A) , voor filter-tests op Zone 1 + Zone 2.
      renderFlowLijst, renderOpvangFlowSelect,
      // ITEM-0089 , voor bronhouder-referentie-tests.
      renderBronhouderReferentieResultaat,
      pasBronhouderModusZichtbaarheidToe,
      setResultaatTitel,
      // ITEM-0096 , luister-sessie helpers voor UI-unit-tests.
      zetLuisterUi,
      toonSessieVerlopen,
      renderBronhouderResultatenLijst,
      // ITEM-0164 , afleverfout-toelichting voor UI-unit-tests.
      bouwAfleverfoutToelichting,
      renderAckRij,
      // Interne toggle-helpers zodat tests state kunnen resetten.
      _resetLuisterState: () => {
        if (state.luisterPollTimer) {
          clearInterval(state.luisterPollTimer);
          state.luisterPollTimer = null;
        }
        state.luisterActief = false;
        state.luisterAgb = null;
        state.luisterFlowId = null;
        state.luisterAantalResultaten = 0;
      },
    },
  };
}

} // ── einde double-load guard else-tak ────────────────────────────
