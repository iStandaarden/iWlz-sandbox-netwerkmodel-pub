// ═══════════════════════════════════════════════════════════════════
// aan-de-slag.js — Startscherm "Aan de slag"
// ───────────────────────────────────────────────────────────────────
// ITEM-0162 fase E — drie route-stations met feit-gebaseerde status:
//   • Station 1 — Aansluiten: GET /api/modus/overzicht → agbs met
//     heeftExternAdres. Aantal aangesloten AGB's telt.
//   • Station 2 — Verkennen: localStorage['lean-playground-eerste-query']
//     bevat '1' na de eerste succesvolle uitvoering in de playground.
//   • Station 3 — Zelf testen: localStorage['ketentest-reis-historie']
//     JSON-array met afgeronde reizen (max 9). Deze stap combineert
//     na ITEM-0162 zowel het ijkpunt (referentie) als de eigen-software-
//     vergelijker op één scherm.
//
// De casus-ingang leest twee compacte casus-rijen uit de canonieke
// bron `/api/voorbeelddata` (response-veld `registry.casuistiek`,
// opgeleverd door ITEM-0149).
//
// Init-naam MOET `init_aan_de_slag` zijn (app.js r166:
//   window[`init_${pageName.replace(/-/g, '_')}`]).
// ═══════════════════════════════════════════════════════════════════

'use strict';

// ── Sleutels + constanten ────────────────────────────────────────────
const LS_PLAYGROUND_EERSTE_QUERY = 'lean-playground-eerste-query';
const LS_KETENTEST_HISTORIE      = 'ketentest-reis-historie';
const TOTAAL_REIZEN              = 9;

// ── Shared helper: telling van "wat is een leverancier-actie?" ───────
// Zie lean-vinkje.js voor de definitie. In Node wordt de module als
// CommonJS geresolved; in de browser hangt hij op window.LeanVinkje
// (script-volgorde in index.html laadt lean-vinkje.js eerst).
const _LeanVinkje = (typeof module !== 'undefined' && module.exports)
  ? require('./lean-vinkje')
  : ((typeof window !== 'undefined' && window.LeanVinkje) ? window.LeanVinkje : null);

function _telLeverancierAgbs(agbs, lrAan) {
  if (_LeanVinkje && typeof _LeanVinkje.telLeverancierAgbs === 'function') {
    return _LeanVinkje.telLeverancierAgbs(agbs, lrAan);
  }
  // Fallback zonder module — telt niets. Dit pad zou niet voor mogen
  // komen; lean-vinkje.js hoort altijd geladen te zijn.
  return 0;
}

// ── Statustekst-helpers (unit-testbaar, AC-20) ───────────────────────
// Elke helper krijgt de rauwe feiten binnen en geeft een object terug
// met { tekst, afgerond } zodat de renderer weet of het stapnummer
// groen mag kleuren.
//
// statusStation1 filtert de agbs-lijst op ECHTE leverancier-actie:
// endpoints op sandbox-interne hosts (ref-*, developer-portaal, ...)
// tellen niet mee. Zonder deze filter zou een sandbox-installatie met
// vroegere ITEM-0086 ref-ZA-registraties valselijk "afgerond" tonen.
// Zie ticket ITEM-0150 herwerk-ronde sectie 5 punt (b).

function statusStation1(agbs, lrAan) {
  const aangesloten = _telLeverancierAgbs(agbs, lrAan);
  if (aangesloten === 0) {
    return { tekst: 'Nog niet gestart', afgerond: false };
  }
  const enkelvoud = aangesloten === 1;
  return {
    tekst: `Afgerond: ${aangesloten} AGB${enkelvoud ? '' : "'s"} aangesloten`,
    afgerond: true,
  };
}

function statusStation2(vlag) {
  if (vlag) return { tekst: 'Gedaan', afgerond: true };
  return {
    tekst: 'Nog niet gestart, gedaan na je eerste query',
    afgerond: false,
  };
}

// ITEM-0162 fase E — Station 3 combineert het (voorheen aparte) referentie-
// station en het "zelf testen"-station. De voortgang leest de ketentest-
// reis-historie: elke gespeelde reis in localStorage['ketentest-reis-historie']
// telt mee (max 9 casustypen A..I). De logica erft van het vervallen
// statusStation4.
function statusStation3(historie) {
  const aantal = Array.isArray(historie) ? historie.length : 0;
  if (aantal === 0) {
    return {
      tekst: `Nog niet gestart, 0 van ${TOTAAL_REIZEN} reizen`,
      afgerond: false,
    };
  }
  const afgerond = aantal >= TOTAAL_REIZEN;
  return {
    tekst: `${aantal} van ${TOTAAL_REIZEN} reizen gespeeld`,
    afgerond,
  };
}

// ── Casus-selectie voor de start-rijen (AC-19) ───────────────────────
// We willen twee compacte rijen: bij voorkeur een enkelvoudige casus
// (01A) en een casuslijn (03) — zoals de mockup toont. De helper geeft
// exact twee rijen terug op basis van de casuistiek-lijst uit
// /api/voorbeelddata; bij minder dan twee items wordt teruggevallen op
// wat er wel is.

function kiesStartCasussen(casuistiek) {
  if (!Array.isArray(casuistiek) || casuistiek.length === 0) return [];
  // Prefereer casus 01A; anders eerste enkelvoudige casus (hoofdstuk 1
  // in een casuslijn met exact één hoofdstuk).
  const perLijn = new Map();
  for (const c of casuistiek) {
    if (!c || !c.casuslijn) continue;
    if (!perLijn.has(c.casuslijn)) perLijn.set(c.casuslijn, []);
    perLijn.get(c.casuslijn).push(c);
  }
  // Eerste keuze: casus 01A of de eerste casus in de eerste enkelvoudige lijn.
  const eersteEnkelvoudig =
    casuistiek.find((c) => c.code === '01A') ||
    casuistiek.find(
      (c) =>
        c.hoofdstuk === 1 && (perLijn.get(c.casuslijn) || []).length === 1
    ) ||
    casuistiek[0];
  // Tweede keuze: casuslijn 03 (03A) of de eerste casuslijn met meer dan
  // één hoofdstuk, verschillend van de eerste keuze.
  const tweedeCasuslijn =
    casuistiek.find(
      (c) => c.code === '03A' && c.casuslijn !== eersteEnkelvoudig.casuslijn
    ) ||
    casuistiek.find(
      (c) =>
        c.hoofdstuk === 1 &&
        (perLijn.get(c.casuslijn) || []).length > 1 &&
        c.casuslijn !== eersteEnkelvoudig.casuslijn
    ) ||
    casuistiek.find((c) => c.code !== eersteEnkelvoudig.code);
  const uit = [];
  if (eersteEnkelvoudig) uit.push(rijMetVormEnkelvoudig(eersteEnkelvoudig));
  if (tweedeCasuslijn) {
    const lijn = perLijn.get(tweedeCasuslijn.casuslijn) || [tweedeCasuslijn];
    uit.push(rijMetVormLijn(tweedeCasuslijn, lijn));
  }
  return uit;
}

function rijMetVormEnkelvoudig(c) {
  return {
    label: `Casus ${c.code}${c.client ? ' · ' + c.client.naam : ''}`,
    omschrijving: c.omschrijving || c.titel || '',
    doel: 'voorbeelddata',
  };
}

function rijMetVormLijn(c, lijn) {
  const aantal = lijn.length;
  const clientNaam = c.client ? c.client.naam : '';
  return {
    label:
      `Casuslijn ${c.casuslijn}` + (clientNaam ? ' · ' + clientNaam : ''),
    omschrijving:
      (c.omschrijving || c.titel || '') +
      (aantal > 1 ? ` (${aantal} hoofdstukken)` : ''),
    doel: 'voorbeelddata',
  };
}

// ── DOM-rendering ────────────────────────────────────────────────────
function toonStationStatus(scope, station, resultaat) {
  const stEl = scope.querySelector(
    `.ads-station[data-station="${station}"]`
  );
  if (!stEl) return;
  const statusEl = stEl.querySelector(`.ads-status[data-status="${station}"]`);
  if (statusEl) statusEl.textContent = resultaat.tekst;
  stEl.classList.toggle('is-afgerond', !!resultaat.afgerond);
  const nrEl = stEl.querySelector('[data-nr]');
  if (nrEl) nrEl.textContent = resultaat.afgerond ? '✓' : String(station);
}

function veiligParse(json) {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function renderCasusRijen(scope, rijen) {
  const houder = scope.querySelector('#ads-casus-rijen');
  if (!houder) return;
  houder.innerHTML = '';
  for (const r of rijen) {
    const rij = document.createElement('div');
    rij.className = 'ads-casus-rij';
    const b = document.createElement('b');
    b.textContent = r.label;
    const s = document.createElement('span');
    s.className = 'ads-casus-tag';
    s.textContent = r.omschrijving;
    const a = document.createElement('a');
    a.className = 'ads-casus-link';
    a.href = '#voorbeelddata';
    a.textContent = 'bekijk casus →';
    a.addEventListener('click', (e) => {
      e.preventDefault();
      if (typeof navigeer === 'function') navigeer(r.doel || 'voorbeelddata');
      else location.hash = '#' + (r.doel || 'voorbeelddata');
    });
    rij.appendChild(b);
    rij.appendChild(s);
    rij.appendChild(a);
    houder.appendChild(rij);
  }
  // Rij "Alle casussen" — volledige casuïstiek-pagina.
  const alles = document.createElement('div');
  alles.className = 'ads-casus-rij ads-casus-rij-alles';
  const b = document.createElement('b');
  b.textContent = 'Alle casussen';
  const s = document.createElement('span');
  s.className = 'ads-casus-tag';
  s.textContent =
    'de volledige casuïstiek, per casus met data, queries en reizen';
  const a = document.createElement('a');
  a.className = 'ads-casus-link';
  a.href = '#voorbeelddata';
  a.textContent = 'naar Casuïstiek & testdata →';
  a.addEventListener('click', (e) => {
    e.preventDefault();
    if (typeof navigeer === 'function') navigeer('voorbeelddata');
    else location.hash = '#voorbeelddata';
  });
  alles.appendChild(b);
  alles.appendChild(s);
  alles.appendChild(a);
  houder.appendChild(alles);
}

// ── Init (browser) ────────────────────────────────────────────────────
// ── Testdata in de registers (laden / leegmaken) ─────────────────────
// Server: GET /api/testdata/status, POST /api/testdata/{laden,leegmaken}
// (src/testdata-beheer.js). Pure helpers hieronder zijn ook in Node
// testbaar.
function formatTestdataTelling(reg) {
  if (!reg) return '';
  if (reg.fout) return `${reg.label}: niet bereikbaar`;
  const c = reg.clienten === 1 ? 'cliënt' : 'cliënten';
  return `${reg.label}: ${reg.clienten} ${c}, ${reg.aantal} ${reg.eenheid}`;
}

function testdataMelding(actie, uitkomst) {
  if (!uitkomst || !uitkomst.ok) {
    const fout = (uitkomst && (uitkomst.fout
      || ((uitkomst.resultaten || []).find(r => !r.ok) || {}).fout)) || 'onbekende fout';
    const db = ((uitkomst && uitkomst.resultaten) || []).find(r => !r.ok);
    return { tekst: `Mislukt${db ? ` in ${db.label}` : ''}: ${fout}`, fout: true };
  }
  return { tekst: actie === 'laden' ? 'Testdata geladen.' : 'Testdata verwijderd.', fout: false };
}

function _escape(t) {
  return String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderTestdataTellingen(scope, registers) {
  const ul = scope.querySelector('#ads-testdata-tellingen');
  if (!ul) return;
  if (!registers || !registers.length) { ul.innerHTML = '<li>Geen tellingen beschikbaar.</li>'; return; }
  ul.innerHTML = registers.map(r => {
    const [label, rest] = formatTestdataTelling(r).split(': ');
    return `<li${r.fout ? ' class="is-fout"' : ''}><strong>${_escape(label)}</strong>: ${_escape(rest)}</li>`;
  }).join('');
}

async function initTestdataBlok(scope) {
  const blok = scope.querySelector('#ads-testdata');
  if (!blok) return;
  const melding = blok.querySelector('#ads-testdata-melding');
  const knoppen = [...blok.querySelectorAll('[data-testdata-actie]')];
  const toon = (tekst, soort) => {
    if (!melding) return;
    melding.textContent = tekst;
    melding.classList.toggle('is-fout', soort === 'fout');
    melding.classList.toggle('is-gelukt', soort === 'gelukt');
  };

  try {
    const r = await fetch('/api/testdata/status', { headers: { Accept: 'application/json' } });
    renderTestdataTellingen(scope, r.ok ? (await r.json()).registers : []);
  } catch {
    renderTestdataTellingen(scope, []);
  }

  for (const knop of knoppen) {
    knop.addEventListener('click', async () => {
      const actie = knop.dataset.testdataActie;
      if (actie === 'leegmaken'
          && !window.confirm('Alle testcliënten uit de registers en portalen verwijderen?')) return;
      knoppen.forEach(k => { k.disabled = true; });
      toon(actie === 'laden' ? 'Bezig met laden…' : 'Bezig met leegmaken…');
      try {
        const r = await fetch(`/api/testdata/${actie}`, { method: 'POST', headers: { Accept: 'application/json' } });
        const j = await r.json().catch(() => ({ ok: false, fout: `HTTP ${r.status}` }));
        const m = testdataMelding(actie, j);
        toon(m.tekst, m.fout ? 'fout' : 'gelukt');
        if (j.registers) renderTestdataTellingen(scope, j.registers);
      } catch (err) {
        toon(`Mislukt: ${err.message}`, 'fout');
      } finally {
        knoppen.forEach(k => { k.disabled = false; });
      }
    });
  }
}

async function init_aan_de_slag() {
  if (typeof document === 'undefined') return;
  const scope = document.querySelector('.ads-page') || document;

  // Station 2 en 3 uit localStorage.
  try {
    const vlag = localStorage.getItem(LS_PLAYGROUND_EERSTE_QUERY);
    toonStationStatus(scope, 2, statusStation2(!!vlag));
  } catch {
    toonStationStatus(scope, 2, statusStation2(false));
  }
  try {
    const rauw = localStorage.getItem(LS_KETENTEST_HISTORIE);
    const historie = rauw ? veiligParse(rauw) : [];
    toonStationStatus(scope, 3, statusStation3(historie || []));
  } catch {
    toonStationStatus(scope, 3, statusStation3([]));
  }

  // Station 1: server-side.
  try {
    const r = await fetch('/api/modus/overzicht', { headers: { Accept: 'application/json' } });
    if (r.ok) {
      const j = await r.json();
      const lrAan = _LeanVinkje ? await _LeanVinkje.haalLrAan() : true;
      toonStationStatus(scope, 1, statusStation1(j.agbs || [], lrAan));
    } else {
      toonStationStatus(scope, 1, statusStation1([]));
    }
  } catch {
    toonStationStatus(scope, 1, statusStation1([]));
  }

  // Testdata-blok: tellingen + laad/leegmaak-knoppen.
  initTestdataBlok(scope);

  // Casus-ingang: uit /api/voorbeelddata (registry.casuistiek).
  try {
    const r = await fetch('/api/voorbeelddata', {
      headers: { Accept: 'application/json' },
    });
    if (r.ok) {
      const j = await r.json();
      const casuistiek = (j && j.registry && j.registry.casuistiek) || [];
      renderCasusRijen(scope, kiesStartCasussen(casuistiek));
    } else {
      renderCasusRijen(scope, []);
    }
  } catch {
    renderCasusRijen(scope, []);
  }
}

// ── Registratie (browser) ────────────────────────────────────────────
if (typeof window !== 'undefined') {
  window.init_aan_de_slag = init_aan_de_slag;
}

// ── Export voor Node-tests ────────────────────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    statusStation1,
    statusStation2,
    statusStation3,
    kiesStartCasussen,
    formatTestdataTelling,
    testdataMelding,
    LS_PLAYGROUND_EERSTE_QUERY,
    LS_KETENTEST_HISTORIE,
    TOTAAL_REIZEN,
  };
}
