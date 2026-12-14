// ═══════════════════════════════════════════════════════════════════
// losse-situatie-testen.js — pagina-init (ITEM-0162 fase A-D)
// ───────────────────────────────────────────────────────────────────
// Stap 3 in de leveranciersroute. Eén scherm met twee tabs:
//   • "Zo hoort het" — het ijkpunt, altijd gespeeld door de sandbox
//     (mode='gefaked'). Compact enkelvoudige kolom per stap. Er is geen
//     modus-schakelaar; ijkpunt is per definitie referentie-verkeer.
//   • "Test met mijn software" — vergrendeld tot minstens één AGB in de
//     mode-store zowel notificatie-adres als LR-raadpleeg-adres heeft.
//     Aangesloten: per stap een twee-kolommen-vergelijker (ijkpunt ↔
//     jouw software) met "komt overeen" of "wijkt af" + veld-diagnose.
//     Bij afleverfouten (bijv. HTTP 404 op de notificatie) roept de tab
//     de gedeelde helper `bouwAfleverfoutToelichting` uit
//     flowtest-ui.js (ITEM-0164) aan — geen eigen mapping.
//
// Situatie-keuze is een eigen dropdown-component met richting-stippen:
// indigo = "in" (sandbox notificeert jou), teal = "uit" (jij notificeert).
// De volledige situatielijst blijft; LR-afhankelijke situaties (bronhouder-
// spoor) worden verborgen bij LR-uit — consistent met het huidige gedrag.
//
// Init-naam MOET init_losse_situatie_testen zijn.
// ═══════════════════════════════════════════════════════════════════

'use strict';

if (typeof window !== 'undefined' && window._lstLoaded) {
  window.init_losse_situatie_testen = window._lstInitFn || function () {};
} else {
if (typeof window !== 'undefined') window._lstLoaded = true;

function $(id) { return document.getElementById(id); }
function api() { return (typeof window !== 'undefined' && window._cflApi) || {}; }
function esc(s) {
  return api().escapeHtml ? api().escapeHtml(s) : String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0171 AC 5 / ITEM-0173 AC 2b.3 — Notificatie-labelmap
// ───────────────────────────────────────────────────────────────────
// De koptekst van elke notificatiestap wordt afgeleid van het eventType.
//
// BR-entries (vier): letterlijk afgeleid uit het `aanleiding`-veld van
// iwlz-specs/bemiddelingsregister-1/graphql/notificaties/*.md
// (geverifieerd 2026-07-19). Spelling "bemiddelingspecificatie" is één
// 's' conform spec.
//
// LR-entries (veertien, ITEM-0173): het `aanleiding`-veld is `null` in
// alle LR-notificatie-MDs (iwlz-specs/leveringsregister-1/graphql/
// notificaties/*.md), dus is het label afgeleid van de eventType-code
// zelf ({actie} {entiteit}, lowercase). Consistent met de BR-conventie.
//
// De labelmap wordt in twee weergavelagen gebruikt:
//   • navigatiekolom (stapNaamVoorItem) — vervangt de vaste tekst voor
//     de notificatie-navrow.
//   • detail-paneel (<h4> in renderAckDetailPane) — vervangt de
//     hardcoded koptekst.
//
// Onbekende eventTypes vallen terug op de generieke tekst; een drift-
// guard-test in losse-situatie-testen.test.js kruist deze map met de
// eventTypes uit flow-s1.js/flow-s2.js én de S7/S8/S9-bronhouder-flows
// zodat nieuwe triggers niet stilzwijgend op de terugval belanden.
// ═══════════════════════════════════════════════════════════════════
const NOTIF_LABEL_FALLBACK = 'De sandbox stuurt de notificatie';
const NOTIF_LABEL_MAP = {
  // BR-entries — aanleiding uit MD.
  GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER: 'Notificatie: gewijzigde bemiddelingspecificatie',
  GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER:             'Notificatie: gewijzigde regiehouder',
  NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER:     'Notificatie: nieuwe bemiddelingspecificatie',
  NIEUWE_REGIEHOUDER_ZORGAANBIEDER:                 'Notificatie: nieuwe regiehouder',
  // LR-entries (ITEM-0173) — afgeleid van eventType-code want aanleiding
  // is null in de LR-notificatie-MDs.
  NIEUW_VERZOEKAANBIEDER_AANBIEDER:                'Notificatie: nieuw verzoekaanbieder',
  NIEUW_VERZOEK_ZORGKANTOOR:                       'Notificatie: nieuw verzoek',
  NIEUWE_LEVERINGPERIODE_ZORGKANTOOR:              'Notificatie: nieuwe leveringperiode',
  VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR:         'Notificatie: verwijderde leveringperiode',
  GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR:          'Notificatie: gewijzigde leveringperiode',
  NIEUW_AFSTEL_ZORGKANTOOR:                        'Notificatie: nieuw afstel',
  GEWIJZIGD_AFSTEL_ZORGKANTOOR:                    'Notificatie: gewijzigd afstel',
  VERWIJDERD_AFSTEL_ZORGKANTOOR:                   'Notificatie: verwijderd afstel',
  NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR:           'Notificatie: nieuwe behandelingperiode',
  GEWIJZIGDE_BEHANDELINGPERIODE_ZORGKANTOOR:       'Notificatie: gewijzigde behandelingperiode',
  VERWIJDERDE_BEHANDELINGPERIODE_ZORGKANTOOR:      'Notificatie: verwijderde behandelingperiode',
  NIEUWE_UITSTELPERIODE_ZORGKANTOOR:               'Notificatie: nieuwe uitstelperiode',
  GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR:           'Notificatie: gewijzigde uitstelperiode',
  VERWIJDERDE_UITSTELPERIODE_ZORGKANTOOR:          'Notificatie: verwijderde uitstelperiode',
};
function notifLabelVoorEventType(eventType) {
  if (typeof eventType === 'string'
      && Object.prototype.hasOwnProperty.call(NOTIF_LABEL_MAP, eventType)) {
    return NOTIF_LABEL_MAP[eventType];
  }
  return NOTIF_LABEL_FALLBACK;
}

// ── State ────────────────────────────────────────────────────────────
const state = {
  agbs: [],
  flows: [],
  gekozenAgb: '',
  gekozenFlowId: '',
  // ITEM-0203 AC-8/AC-11 — casus-selector state. `gekozenCasus` wordt bij
  // init op DEFAULT_CASUS_LST ('01A') gezet en bij elke wissel bijgewerkt.
  // `data` bevat de /api/voorbeelddata-response (registry + ir/br/lr) en
  // wordt gebruikt om de situatie-dropdown datagestuurd te enablen/disablen
  // (situatieBeschikbaar) en om de AGB af te leiden (agbVoorCasus).
  gekozenCasus: '',
  data: null,
  lrAan: false,
  notificatieModus: 'via-pep',
  tab: 'ref',           // 'ref' | 'test'
  onboard: false,       // minstens één AGB notif+LR compleet
  // ITEM-0212 — referentie-cache met geldigheidssleutel. Vervangt de vroegere
  // directe cache op state (los resultaat zonder sleutel). De sleutel `{ flowId, casus, lrAan,
  // notificatieModus }` wordt bij `_setRefCache` vastgelegd; `_getRefCache`
  // vergelijkt bij iedere aanroep alle vier dimensies met de actuele state en
  // retourneert null bij mismatch. Bij situatie- of casus-wissel raakt de
  // cache dus automatisch ongeldig — geen aparte null-set nodig, geen race-
  // condities. `_refCache: null` = geen (geldige) cache aanwezig.
  _refCache: null,
  eigenResultaat: null,
};

// ITEM-0212 AC-1/AC-2 — getter/setter voor de referentie-cache.
// _getRefCache retourneert `resultaat` alleen als alle vier dimensies gelijk
// zijn aan de actuele state; anders null. Bewust een pure lookup (geen side-
// effect): consumenten die null krijgen doen alsnog de fetch en roepen daarna
// `_setRefCache(nieuw)` aan.
function _getRefCache() {
  const c = state._refCache;
  if (!c || !c.sleutel) return null;
  const s = c.sleutel;
  if (s.flowId          !== state.gekozenFlowId)    return null;
  if (s.casus           !== state.gekozenCasus)     return null;
  if (s.lrAan           !== state.lrAan)            return null;
  if (s.notificatieModus !== state.notificatieModus) return null;
  return c.resultaat;
}
function _setRefCache(resultaat) {
  if (resultaat == null) {
    state._refCache = null;
    return;
  }
  state._refCache = {
    sleutel: {
      flowId:           state.gekozenFlowId,
      casus:            state.gekozenCasus,
      lrAan:            state.lrAan,
      notificatieModus: state.notificatieModus,
    },
    resultaat,
  };
}

// ITEM-0212 AC-5 — helper: reset #lst-test-resultaat naar de initiële
// placeholder-tekst uit losse-situatie-testen.html (r210-215). Kiezen we
// bewust boven leegmaken: de placeholder vertelt de gebruiker wat hij moet
// doen na de wissel ("Kies een casus, kies een situatie en druk op Test
// opnieuw."). Consumenten: situatie- en casus-wissel-handlers.
function _resetTestResultaatNaarPlaceholder() {
  const resEl = (typeof document !== 'undefined')
    ? document.getElementById('lst-test-resultaat') : null;
  if (!resEl) return;
  resEl.innerHTML =
    '<div class="text-muted" style="font-size:.85rem">' +
    'Kies een casus, kies een situatie en druk op <strong>Test opnieuw</strong>. ' +
    'Links het ijkpunt, rechts wat jouw software deed.' +
    '</div>';
  const statusEl = document.getElementById('lst-status-test');
  if (statusEl) statusEl.textContent = '';
}

// ITEM-0212 AC-6 — inline-bevestiging bij wissel tijdens actieve luister-sessie.
// User-besluit (2026-07-23): Optie B (bevestigen, geen stille stop). Toont een
// alert-DIV met twee knoppen. GEEN `window.confirm` — die blokkeert de UI. De
// banner wordt bovenaan #lst-tab-test geprepend zodat hij zichtbaar is voor
// beide kiezers (situatie-dropdown en casus-select). Consumenten mogen op
// `#lst-wissel-bevestiging` selecteren voor tests.
function _toonWisselBevestiging(onBevestig, onAnnuleer) {
  if (typeof document === 'undefined') { onAnnuleer(); return; }
  const oud = document.getElementById('lst-wissel-bevestiging');
  if (oud && oud.parentNode) oud.parentNode.removeChild(oud);
  // Bewust via createElement + appendChild, niet innerHTML — dat werkt zowel
  // in de browser als in test-DOM-stubs zonder HTML-parser.
  const banner = document.createElement('div');
  banner.id = 'lst-wissel-bevestiging';
  banner.className = 'alert alert-warning lst-wissel-bevestiging';
  banner.setAttribute('role', 'alertdialog');

  const body = document.createElement('div');
  body.className = 'alert-body';
  const strong = document.createElement('strong');
  strong.textContent = 'Er loopt nu een luister-sessie.';
  body.appendChild(strong);
  const bodyRest = document.createElement('span');
  bodyRest.textContent = ' Als je nu wisselt, stopt de sessie. Weet je zeker dat je dat wilt?';
  body.appendChild(bodyRest);
  banner.appendChild(body);

  const acties = document.createElement('div');
  acties.className = 'alert-actions';
  acties.style.display = 'flex';
  acties.style.gap = '.5rem';
  acties.style.marginTop = '.5rem';

  const bevestigBtn = document.createElement('button');
  bevestigBtn.type = 'button';
  bevestigBtn.id = 'lst-wissel-bevestig-btn';
  bevestigBtn.className = 'btn btn-primary btn-sm';
  bevestigBtn.textContent = 'Stoppen en wisselen';
  acties.appendChild(bevestigBtn);

  const annuleerBtn = document.createElement('button');
  annuleerBtn.type = 'button';
  annuleerBtn.id = 'lst-wissel-annuleer-btn';
  annuleerBtn.className = 'btn btn-secondary btn-sm';
  annuleerBtn.textContent = 'Annuleren';
  acties.appendChild(annuleerBtn);

  banner.appendChild(acties);

  const container = document.getElementById('lst-tab-test') || document.body;
  if (container.insertBefore && container.firstChild) {
    container.insertBefore(banner, container.firstChild);
  } else if (container.appendChild) {
    container.appendChild(banner);
  }
  const sluit = () => {
    if (banner.parentNode) banner.parentNode.removeChild(banner);
  };
  bevestigBtn.addEventListener('click', () => { sluit(); onBevestig(); });
  annuleerBtn.addEventListener('click', () => { sluit(); onAnnuleer(); });
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0203 — SITUATIE_FIXTURE: datagestuurde koppeling casus ↔ situatie
// ───────────────────────────────────────────────────────────────────
// Voor elke user-facing flow-id definieert de mapping welke fixture-
// collectie in /api/voorbeelddata (pad in state.data) én welk key-veld
// de "record aanwezig voor deze casus"-check gebruikt. Analoog aan
// QUERY_FIXTURE in lean-gql-playground.js (~r1009).
//
// Regel per entry:
//   pad:      ['<register>', '<collectie>'] — resolvet via reduce naar
//             de array in state.data
//   keyVeld:  spec-verifieerde primary-key op de record (mag niet null
//             of leeg zijn wil de casus "beschikbaar" gelden)
//   type:     leesbaar type-label voor de disabled-toelichting ("geen
//             uitstel bij casus 07"). Niet spec-gedreven maar UX-tekst.
//
// Verificatie: alle 19 non-intern flow-ids uit
// flow-test-engine/flows/*.js zijn gedekt. Interne flows (FLOW-ZA-01/
// 02/03) staan bewust NIET in de mapping: die zijn niet zichtbaar in
// de dropdown en zouden anders vals-alarm veroorzaken. De drift-guard
// (AC-12) waarschuwt bij een nieuwe non-intern flow zonder mapping.
// ═══════════════════════════════════════════════════════════════════
const DEFAULT_CASUS_LST = '01A';

const SITUATIE_FIXTURE = {
  // S1–S4 · BR bemiddelingspecificatie-toewijzingen.
  'S1-NIEUWE-TOEWIJZING':          { pad: ['br', 'bemiddelingspecificaties'], keyVeld: 'instelling',           type: 'toewijzing' },
  'S2-GEWIJZIGDE-TOEWIJZING':      { pad: ['br', 'bemiddelingspecificaties'], keyVeld: 'instelling',           type: 'toewijzing' },
  'S3-VERWIJDERDE-TOEWIJZING':     { pad: ['br', 'bemiddelingspecificaties'], keyVeld: 'instelling',           type: 'toewijzing' },
  'S4-INFORMATIEVE-TOEWIJZING':    { pad: ['br', 'bemiddelingspecificaties'], keyVeld: 'instelling',           type: 'toewijzing' },
  // S7 · Verzoek (bronhouder ZK: gebruikt lr.verzoeken; ZA-varianten
  // gebruiken lr.verzoekAanbieders — beide moeten aanwezig zijn wil de
  // casus de VerzoekAanbieder-flow ondersteunen).
  'S7-VERZOEK-ZK':                 { pad: ['lr', 'verzoeken'],                keyVeld: 'verzoekID',            type: 'verzoek' },
  'S7-VERZOEK':                    { pad: ['lr', 'verzoekAanbieders'],        keyVeld: 'verzoekAanbiederID',   type: 'verzoek' },
  'S7-AANMELDEN-VERZOEKAANBIEDER': { pad: ['lr', 'verzoekAanbieders'],        keyVeld: 'verzoekAanbiederID',   type: 'verzoek' },
  // S8/S9 · Leveringperiode.
  'S8-LEVERING-START':             { pad: ['lr', 'leveringperiodes'],         keyVeld: 'leveringperiodeID',    type: 'levering' },
  'S8-LEVERING-STOP':              { pad: ['lr', 'leveringperiodes'],         keyVeld: 'leveringperiodeID',    type: 'levering' },
  'S9-LEVERING-GEWIJZIGD':         { pad: ['lr', 'leveringperiodes'],         keyVeld: 'leveringperiodeID',    type: 'levering' },
  // S9 · Behandelingperiode.
  'S9-BEHANDELING-NIEUW':          { pad: ['lr', 'behandelingperiodes'],      keyVeld: 'behandelingperiodeID', type: 'behandeling' },
  'S9-BEHANDELING-GEWIJZIGD':      { pad: ['lr', 'behandelingperiodes'],      keyVeld: 'behandelingperiodeID', type: 'behandeling' },
  'S9-BEHANDELING-STOP':           { pad: ['lr', 'behandelingperiodes'],      keyVeld: 'behandelingperiodeID', type: 'behandeling' },
  // S9 · Uitstelperiode.
  'S9-UITSTEL-NIEUW':              { pad: ['lr', 'uitstelperiodes'],          keyVeld: 'uitstelperiodeID',     type: 'uitstel' },
  'S9-UITSTEL-GEWIJZIGD':          { pad: ['lr', 'uitstelperiodes'],          keyVeld: 'uitstelperiodeID',     type: 'uitstel' },
  'S9-UITSTEL-STOP':               { pad: ['lr', 'uitstelperiodes'],          keyVeld: 'uitstelperiodeID',     type: 'uitstel' },
  // S9 · Afstel (server.js /api/voorbeelddata levert lr.afstels sinds
  // ITEM-0203 AC-1; voor 2026-07-22 was dit veld afwezig).
  'S9-AFSTEL-NIEUW':               { pad: ['lr', 'afstels'],                  keyVeld: 'afstelID',             type: 'afstel' },
  'S9-AFSTEL-GEWIJZIGD':           { pad: ['lr', 'afstels'],                  keyVeld: 'afstelID',             type: 'afstel' },
  'S9-AFSTEL-STOP':                { pad: ['lr', 'afstels'],                  keyVeld: 'afstelID',             type: 'afstel' },
};

// situatieBeschikbaar — datagestuurde check: heeft de gekozen casus
// minstens één record in de vereiste collectie met een niet-lege keyVeld?
// Onbekende flowId (geen SITUATIE_FIXTURE-entry) → true (bewust buiten
// scope). Geen data / geen casus → true (nog niet geladen, niet-blokkerend).
function situatieBeschikbaar(flowId, casusCode, data) {
  const spec = SITUATIE_FIXTURE[flowId];
  if (!spec) return true;
  if (!data || !casusCode) return true;
  const collectie = spec.pad.reduce((acc, p) => (acc && acc[p]) || null, data);
  if (!Array.isArray(collectie)) return false;
  return collectie.some((rec) =>
    rec && rec.casus === casusCode
    && rec[spec.keyVeld] != null && rec[spec.keyVeld] !== ''
  );
}

// disabledTekstVoor — leesbare toelichting voor een niet-beschikbare
// situatie. Volgt patroon "geen [type] bij casus [code]" (AC-5).
function disabledTekstVoor(flowId, casusCode) {
  const spec = SITUATIE_FIXTURE[flowId];
  const type = (spec && spec.type) || 'data';
  return `geen ${type} bij casus ${casusCode}`;
}

// agbVoorCasus — leidt de casus-AGB af conform AC-11 · Optie A: de eerste
// aanbieder uit `casuistiek[casus].aanbieders` → registry.aanbieders → agb.
// Bij multi-aanbieder casussen (o.a. 02, 04A/04B, 12, 13B/C/D) is dat
// BEWUST de eerste aanbieder, mits die in deze casus een bemiddeling-
// specificatie heeft. In 6B-1/6B-2 staat Zonzicht (voorkeuraanbieder) eerst,
// maar heeft alleen Veldzicht (overbrugging) een bemiddelingspecificatie;
// met het Zonzicht-AGB vond QBR-0001-ZA niets. Daarom: de eerste aanbieder
// mét bemiddelingspecificatie in de casus, anders de eerste aanbieder.
// Retourneert '' als er geen aanbieder afleidbaar is; de aanroeper logt dan
// een console.warn.
function agbVoorCasus(casus, data) {
  if (!data || !data.registry || !casus) return '';
  const casuistiek = Array.isArray(data.registry.casuistiek) ? data.registry.casuistiek : [];
  const c = casuistiek.find((x) => x.code === casus);
  const namen = (c && Array.isArray(c.aanbieders)) ? c.aanbieders : [];
  if (namen.length === 0) return '';
  const aanbieders = Array.isArray(data.registry.aanbieders) ? data.registry.aanbieders : [];
  const agbs = namen.map((n) => {
    const a = aanbieders.find((x) => x.naam === n);
    return (a && a.agb) || '';
  });
  const bss = (data.br && Array.isArray(data.br.bemiddelingspecificaties)) ? data.br.bemiddelingspecificaties : [];
  const metBs = agbs.find((agb) => agb && bss.some((b) => b && b.casus === casus && b.instelling === agb));
  return metBs || agbs[0] || '';
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0204 — Rolbalk-constanten + datagestuurde tekst-derivatie
// ───────────────────────────────────────────────────────────────────
// De rolbalk (#lst-rolbalk) toont onder de configstrip en boven de
// tabs: "Jouw rol" + "Verwacht", afgeleid uit state.gekozenCasus,
// state.gekozenAgb, state.gekozenFlowId en state.data.
//
// Codelijst-constanten:
//   • COD578_LEVERINGSVORM_LABEL — LETTERLIJK conform
//     iwlz-specs/leveringsregister-1/codelijsten/COD578.md. Code '9'
//     is "Verkeerde bed (VKB)" (NIET "GVT" of alleen "VKB"; QA-refinement).
//   • COD578_LEVERINGSVORM_KORT — de compacte afkorting voor de
//     rolbalk-tekst (PGB/Verblijf/VPT/MPT/DTV/VKB), afgeleid van het
//     spec-label. Alleen voor UX-compactheid.
//   • COD163_ZORGPROFIEL_LABEL — kort-label per zzp-code (het deel VÓÓR
//     de dubbelepunt in COD163.md, bv. "6VV" uit "6VV: Beschermd wonen
//     met intensieve verzorging en verpleging"). Alleen codes die in de
//     fixtures (br.js/lr.js) voorkomen zijn opgenomen; de drift-guard-
//     test (ITEM-0204 AC-15) kruist dit met COD163.md én met de
//     fixture-codes zodat toevoegingen niet stilzwijgend op fallback
//     belanden.
//
// Voorbeelddata.js kent al een `LABELS.zzpCode`/`LABELS.leveringsvorm`,
// maar die map is (a) incompleet ('9': 'GVT' — pre-existing bug uit spec-
// oogpunt, buiten scope van dit ticket) en (b) niet drift-guarded. We
// bouwen daarom een eigen minimale map hier, met unit-test die borgt dat
// codes en labels overeenkomen met de spec en met de fixtures.
// ═══════════════════════════════════════════════════════════════════
const COD578_LEVERINGSVORM_LABEL = {
  '2': 'Persoonsgebonden budget (PGB)',
  '4': 'Verblijf',
  '5': 'Volledig pakket thuis (VPT)',
  '7': 'Modulair Pakket Thuis (MPT)',
  '8': 'Deeltijdverblijf (DTV)',
  '9': 'Verkeerde bed (VKB)',
};
const COD578_LEVERINGSVORM_KORT = {
  '2': 'PGB',
  '4': 'Verblijf',
  '5': 'VPT',
  '7': 'MPT',
  '8': 'DTV',
  '9': 'VKB',
};
const COD163_ZORGPROFIEL_LABEL = {
  '753': '4VV',
  '754': '5VV',
  '755': '6VV',
  '783': '4LVG',
  '804': '3VG',
  '808': '5VG',
  '810': '6VG',
  '826': '4LG',
  '828': '5LG',
  '999': 'ZZP0',
};

// ═══════════════════════════════════════════════════════════════════
// ITEM-0205 — Codelijst-labelmaps voor de Voorbeeldrun-veldtabellen
// ───────────────────────────────────────────────────────────────────
// Elke constante volgt de conventie van COD578/COD163 uit ITEM-0204:
// waarden LETTERLIJK uit iwlz-specs/*/codelijsten/COD###.md, drift-guard-
// test asserteert dat de constante gelijk is aan wat in de MD-tabel staat.
//
// Uitzonderingen bewust NIET opgenomen (QA-refinement punt 3):
//   • COD001 (uitvoerendZorgkantoor)                    — dynamische UZOVI-lijst
//   • LDT_AgbCode / LDT_iWlzAgbCode                     — institutionele codes
// Deze velden tonen de rauwe waarde zonder decodering.
// ═══════════════════════════════════════════════════════════════════
const COD165_SOORT_TOEWIJZING_LABEL = {
  '1': 'Regulier',
  '3': 'Overbrugging',
  '5': 'Administratief',
};
const COD260_JA_NEE_LABEL = {
  '1': 'Ja',
  '2': 'Nee',
};
const COD172_REDEN_INTREKKING_LABEL = {
  '1': 'Client overleden',
  '2': 'Negatief indicatiebesluit',
  '3': 'Herindicatie',
  '4': 'Overplaatsing',
  '5': 'Wijziging leveringsvorm',
  '6': 'Uitstroom',
  '7': 'Andere aanbieder heeft de cliënt in zorg genomen',
  '8': 'Verhuizing',
};
const COD755_ETMALEN_LABEL = {
  '3,5': '3,5 Etmalen',
  '4,0': '4 Etmalen',
  '4,5': '4,5 Etmalen',
};
const COD1005_REDEN_BEEIND_LABEL = {
  '17': 'Overplaatsing',
  '19': 'Levering zorg of ondersteuning is definitief beëindigd (toewijzing sluiten)',
  '20': 'Levering zorg of ondersteuning is tijdelijk beëindigd (toewijzing aanhouden)',
  '23': 'Nieuwe toewijzing',
};
const COD1006_REDEN_UITSTEL_LABEL = {
  '12': 'Cliënt wil nu de zorg of ondersteuning nog niet',
  '18': 'Aanbieder kan nu de zorg of ondersteuning nog niet leveren',
};
const COD1007_REDEN_AFSTEL_LABEL = {
  '12': 'Cliënt wil de zorg of ondersteuning niet',
  '21': 'Overdracht toewijzing',
};
const COD167_LEVERINGSSTATUS_LABEL = {
  '1': 'Actief wachtend',
  '2': 'Wacht op voorkeur',
  '3': 'Wacht uit voorzorg',
  '4': 'In zorg',
  '5': 'Einde zorgvraag',
  '6': 'Urgent plaatsen',
  '7': 'Actief plaatsen',
};
const COD168_STATUS_CLASSIF_LABEL = {
  '01': 'Geen passend crisisbed beschikbaar',
  '02': 'Doorstroom crisisbed',
  '03': 'Doorstroom ziekenhuis (ZH)',
  '04': 'Doorstroom eerstelijnsverblijf (ELV)',
  '05': 'Doorstroom geriatrische revalidatiezorg (GRZ)',
  '06': 'Palliatief terminale zorg (PTZ)',
  '07': 'Art. 28a (WZD)',
  '08': 'Rechterlijke machtiging of Zorgmachtiging (RM/ZM)',
  '09': 'Dreigende crisis (thuis)',
  '10': 'Niet passende zorg',
  '11': '(Tijdelijk) andere aanbieder bespreekbaar',
  '12': 'Voorkeuraanbieder leidend',
  '13': 'Specifieke locatie/woonwens',
  '14': 'Specifieke locatie/gespecialiseerde zorg',
  '15': 'Partneropname',
  '16': 'Logeren',
  '17': 'Specifieke geografische redenen',
  '18': 'Doorstroom naar geclusterd wonen VPT',
  '19': 'Geen aanvullende wens(en)',
  '20': 'Doorstroom Klinische GGZ',
};
const COD1008_EENHEID_LABEL = {
  '14': 'Etmaal',
};
const COD1009_FREQUENTIE_LABEL = {
  'P1W': 'Per week',
};
const COD1010_TOESLAGREDEN_LABEL = {
  '1':  'Extra overbruggingszorg',
  '2':  'Palliatief terminale zorg',
  '3':  'Meerzorg',
  '4':  'Extra budget voor behandeling',
  '5':  'Overig',
  '6':  'Gespecialiseerd Verpleegkundig Handelen (GVH)',
  '7':  'Combinatie van EKT en extra behandeling',
  '8':  'Thuiswonend kind met ontwikkelperspectief < 18 jaar',
  '9':  'Maatwerk in verband met dure dagbesteding, dagbehandeling en/of individuele behandeling',
  '10': 'Logeren',
  '11': 'Non-invasieve beademing',
  '12': 'Invasieve beademing',
  '15': 'Combinatie van EKT en extra behandeling',
};

// _nlDatum(iso) → "5 juli 2026" ─────────────────────────────────────
// Datumformat conform mockup ("verzoekdatum 5 juli 2026"). Accepteert
// ISO-strings zoals '2026-07-05' of '2026-07-05T09:00:00.000+02:00';
// leest uitsluitend het datum-deel. Onbekende invoer → '' zodat de
// verwacht-tekst niet stiekem NaN-datums toont.
const _NL_MAANDEN = [
  'januari', 'februari', 'maart', 'april', 'mei', 'juni',
  'juli', 'augustus', 'september', 'oktober', 'november', 'december',
];
function _nlDatum(iso) {
  if (!iso || typeof iso !== 'string') return '';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  const dag = Number(m[3]);
  const maand = _NL_MAANDEN[Number(m[2]) - 1];
  if (!maand || !dag) return '';
  return `${dag} ${maand} ${m[1]}`;
}

// _nlDatumTijd(iso) → "5 juli 2026 · 10:30" ─────────────────────────
// ITEM-0205 AC-16 — Voor LDT_DatumTijd-velden (vaststellingMoment in
// Bemiddelingspecificatie, Leveringperiode, Uitstelperiode en Afstel).
// Datum-deel via _nlDatum, tijd als HH:MM (24-uurs). Onbekende invoer of
// invoer zonder tijdcomponent → alleen datum (of '' bij ongeldige datum).
function _nlDatumTijd(iso) {
  const datum = _nlDatum(iso);
  if (!datum) return '';
  if (typeof iso !== 'string') return datum;
  const tijd = iso.match(/T(\d{2}):(\d{2})/);
  if (!tijd) return datum;
  return `${datum} · ${tijd[1]}:${tijd[2]}`;
}

// _formatPercentageTweeDecimalen(honderdstePct) → "100,00%" of "9,00%"
// ITEM-0205 AC-15 — LDT_Percentage-waarden in honderdste procenten
// (10000 = 100,00%). De Voorbeeldrun-veldtabel toont het decimaal-formaat
// met NL-komma en altijd twee decimalen (formule: (val/100).toFixed(2)).
// Verschilt van _formatPercentage (rolbalk) die compact "100%" toont.
function _formatPercentageTweeDecimalen(honderdstePct) {
  if (honderdstePct == null) return '';
  const n = Number(honderdstePct);
  if (!Number.isFinite(n)) return '';
  return `${(n / 100).toFixed(2).replace('.', ',')}%`;
}

// _rolbalkRecordVoor(flowId, casus, data) → record|null ─────────────
// Zelfde datagestuurde lookup als situatieBeschikbaar: eerste record in
// SITUATIE_FIXTURE.pad waar rec.casus === casus en het keyVeld gevuld is.
function _rolbalkRecordVoor(flowId, casus, data) {
  const spec = SITUATIE_FIXTURE[flowId];
  if (!spec || !data || !casus) return null;
  const collectie = spec.pad.reduce((acc, p) => (acc && acc[p]) || null, data);
  if (!Array.isArray(collectie)) return null;
  return collectie.find((r) =>
    r && r.casus === casus
    && r[spec.keyVeld] != null && r[spec.keyVeld] !== '') || null;
}

// _jouwRolTekst(flow, agb) → HTML-string ───────────────────────────
// AC-3/AC-4: bronhouder-flows → "Zorgaanbieder [AGB] (bronhouder van
// het Leveringsregister)"; afnemer-flows → "Zorgaanbieder [AGB]
// (afnemer bij het Bemiddelingsregister)". Bij lege AGB of geen flow
// terugval op "(onbekend)".
function _jouwRolTekst(flow, agb) {
  if (!flow || !agb) return '(onbekend)';
  const rol = flow.spoor === 'bronhouder'
    ? 'bronhouder van het Leveringsregister'
    : 'afnemer bij het Bemiddelingsregister';
  return `Zorgaanbieder <b>${esc(agb)}</b> (${esc(rol)})`;
}

// _verwachtTekst(flowId, casus, agb, data) → HTML-string ───────────
// AC-5 t/m AC-11: per situatie-type een datagestuurd samengestelde zin
// die het primaire record en de cross-lookups uit state.data leest.
// Geen eigen HTTP-verzoek (AC-17). Fallback bij ontbrekend record: "(onbekend)".
function _verwachtTekst(flowId, casus, agb, data) {
  const spec = SITUATIE_FIXTURE[flowId];
  if (!spec) return '(onbekend)';
  const rec = _rolbalkRecordVoor(flowId, casus, data);
  if (!rec) return '(onbekend)';
  switch (spec.type) {
    case 'verzoek':      return _verwachtVerzoek(rec, spec, agb, data);
    case 'levering':     return _verwachtLevering(rec);
    case 'behandeling':  return _verwachtBehandeling(rec);
    case 'uitstel':      return _verwachtUitstel(rec);
    case 'afstel':       return _verwachtAfstel(rec);
    case 'toewijzing':   return _verwachtToewijzing(rec);
    default:             return '(onbekend)';
  }
}

// AC-5/AC-6 — Verzoek-samenvatting. Twee paden:
//   • ['lr','verzoeken']         → rec = Verzoek; percentage via
//     cross-lookup verzoekID → data.lr.verzoekAanbieders[]. Aanbieder
//     = state.gekozenAgb (op het verzoek-record staat GEEN agbCode,
//     QA-refinement). Zorgprofiel via COD163 op rec.product.
//   • ['lr','verzoekAanbieders'] → rec = VerzoekAanbieder;
//     bijbehorend Verzoek via rec.verzoekID → data.lr.verzoeken[].
//     Aanbieder-AGB uit rec.aanbieder; percentage direct van rec.
// Tekst-shape conform mockup:
//   "Verzoek VPT (zorgprofiel 6VV/755) voor 100% aan aanbieder 09090010,
//    verzoekdatum 5 juli 2026."
function _verwachtVerzoek(rec, spec, agb, data) {
  const collectieNaam = spec.pad[1];
  let verzoek;
  let aanbieder;
  let percentage;
  if (collectieNaam === 'verzoeken') {
    verzoek = rec;
    aanbieder = agb || '';
    // Cross-lookup toewijzingPercentage via verzoek.verzoekID.
    percentage = _percentageBijVerzoek(rec.verzoekID, data, aanbieder);
  } else {
    // verzoekAanbieders-pad.
    aanbieder = rec.aanbieder || '';
    percentage = rec.toewijzingPercentage != null
      ? _formatPercentage(rec.toewijzingPercentage)
      : '';
    const verzoeken = (data && data.lr && Array.isArray(data.lr.verzoeken))
      ? data.lr.verzoeken : [];
    verzoek = verzoeken.find((v) => v && v.verzoekID === rec.verzoekID) || null;
  }
  if (!verzoek) return '(onbekend)';
  const vormKort = COD578_LEVERINGSVORM_KORT[verzoek.leveringsvorm]
    || verzoek.leveringsvorm || '';
  const zzpLabel = COD163_ZORGPROFIEL_LABEL[verzoek.product] || null;
  const zorgprofiel = zzpLabel
    ? `${zzpLabel}/${verzoek.product}`
    : (verzoek.product || '');
  const datum = _nlDatum(verzoek.verzoekdatum);
  // Bouw stukjes zodat ontbrekende waarden nette weglating leveren.
  const stukjes = [];
  stukjes.push(`Verzoek <b>${esc(vormKort)}</b>`);
  if (zorgprofiel) stukjes.push(`(zorgprofiel ${esc(zorgprofiel)})`);
  if (percentage)  stukjes.push(`voor <b>${esc(percentage)}</b>`);
  if (aanbieder)   stukjes.push(`aan aanbieder <b>${esc(aanbieder)}</b>`);
  const kern = stukjes.join(' ');
  const staart = datum ? `, verzoekdatum <b>${esc(datum)}</b>` : '';
  return `${kern}${staart}.`;
}

// _percentageBijVerzoek — cross-lookup verzoek → verzoekAanbieders.
// Als er meerdere VA's zijn voor hetzelfde verzoek, kies eerst de VA
// met dezelfde aanbieder als de casus-AGB; anders de eerste. Het
// server-side veld wordt geleverd als integer (LDT_Percentage, 0-10000
// honderdste procenten conform LRG0041); deel door 100 voor procent.
function _percentageBijVerzoek(verzoekID, data, voorkeurAgb) {
  if (!verzoekID || !data || !data.lr || !Array.isArray(data.lr.verzoekAanbieders)) return '';
  const vas = data.lr.verzoekAanbieders.filter((v) => v && v.verzoekID === verzoekID);
  if (vas.length === 0) return '';
  const gekozen = (voorkeurAgb && vas.find((v) => v.aanbieder === voorkeurAgb)) || vas[0];
  if (gekozen.toewijzingPercentage == null) return '';
  return _formatPercentage(gekozen.toewijzingPercentage);
}

// _formatPercentage(honderdstePct) → "100%" of "76%"
// LDT_Percentage-waarden zijn integers in honderdste procenten
// (10000 = 100,00%). De rolbalk toont een compacte weergave zonder
// twee-decimalen; de mockup toont "100%".
function _formatPercentage(honderdstePct) {
  if (honderdstePct == null) return '';
  const n = Number(honderdstePct);
  if (!Number.isFinite(n)) return '';
  const procent = n / 100;
  // Toon integer indien geen decimaal, anders decimaal met komma.
  if (Number.isInteger(procent)) return `${procent}%`;
  return `${String(procent).replace('.', ',')}%`;
}

// AC-7 — Levering-samenvatting (S8-LEVERING-START/STOP, S9-LEVERING-GEWIJZIGD).
function _verwachtLevering(rec) {
  const van = _nlDatum(rec.ingangsdatum);
  const tot = rec.einddatum ? _nlDatum(rec.einddatum) : '';
  if (!van) return '(onbekend)';
  if (tot) return `Leveringperiode van <b>${esc(van)}</b> tot <b>${esc(tot)}</b>.`;
  return `Leveringperiode ingangsdatum <b>${esc(van)}</b>.`;
}

// AC-8 — Behandelingperiode.
function _verwachtBehandeling(rec) {
  const van = _nlDatum(rec.ingangsdatum);
  if (!van) return '(onbekend)';
  return `Behandelingperiode ingangsdatum <b>${esc(van)}</b>.`;
}

// AC-9 — Uitstelperiode.
function _verwachtUitstel(rec) {
  const van = _nlDatum(rec.ingangsdatum);
  if (!van) return '(onbekend)';
  return `Uitstelperiode ingangsdatum <b>${esc(van)}</b>.`;
}

// AC-10 — Afstel (LR-klasse Afstel; datum-veld is afsteldatum).
function _verwachtAfstel(rec) {
  const dat = _nlDatum(rec.afsteldatum);
  if (!dat) return '(onbekend)';
  return `Afstel op <b>${esc(dat)}</b>.`;
}

// AC-11 — Toewijzing (BR-Bemiddelingspecificatie, S1-S4).
function _verwachtToewijzing(rec) {
  const vormKort = COD578_LEVERINGSVORM_KORT[rec.leveringsvorm]
    || rec.leveringsvorm || '';
  const zzpLabel = COD163_ZORGPROFIEL_LABEL[rec.zzpCode] || null;
  const zorgprofiel = zzpLabel
    ? `${zzpLabel}/${rec.zzpCode}`
    : (rec.zzpCode || '');
  const van = _nlDatum(rec.toewijzingIngangsdatum);
  const stukjes = [`Toewijzing <b>${esc(vormKort)}</b>`];
  if (zorgprofiel) stukjes.push(`(zorgprofiel ${esc(zorgprofiel)})`);
  if (van)         stukjes.push(`ingangsdatum <b>${esc(van)}</b>`);
  return `${stukjes.join(' ')}.`;
}

// renderRolbalk — vult #lst-rolbalk met de actuele "Jouw rol" en
// "Verwacht"-teksten. AC-12: bij geen data / geen record laat de
// balk zichtbaar met "(onbekend)"-fallback; niet verbergen of uit de
// DOM verwijderen.
function renderRolbalk() {
  const el = $('lst-rolbalk');
  if (!el) return;
  const flow = huidigeFlow();
  const rol = _jouwRolTekst(flow, state.gekozenAgb);
  const verwacht = _verwachtTekst(state.gekozenFlowId, state.gekozenCasus,
    state.gekozenAgb, state.data);
  el.innerHTML =
    `<span><span class="lab">Jouw rol</span> ${rol}</span>` +
    `<span><span class="lab">Verwacht</span> ${verwacht}</span>`;
}

// ── Luister-sessie-state (ITEM-0178 Deel C, AC 14-17) ────────────────
// Vervangt de vroegere blocking `POST /api/bronhouder/run` (15 s
// server-side wacht) door de niet-blokkerende start/status/stop-API. De
// veiligheidstimeout in `bronhouder-luister-sessie.js` is 4 uur (gelijk
// aan de ketenreis in `reis-sessie.js`). AC-16: geen visuele aftelling.
const luisterState = {
  actief: false,
  pollTimer: null,
  agb: null,
  flowId: null,
  aantalResultaten: 0,
};
const LUISTER_POLL_MS = 1500;

// ── Filter: AGB-lijst voor keuzelijst (behoud gedrag) ────────────────
function filterLeverancierAgbs(agbs) {
  if (!Array.isArray(agbs)) return [];
  const isLev = (typeof window !== 'undefined' && window.LeanVinkje &&
                 typeof window.LeanVinkje.isLeverancierEndpoint === 'function')
    ? window.LeanVinkje.isLeverancierEndpoint
    : (() => false);
  return agbs.filter((a) => a && a.heeftExternAdres && isLev(a.externNotificatieEndpoint));
}

// ── Waarden vergelijken ──────────────────────────────────────────────
// Gelijk als de tekst gelijk is, of als het twee ISO 8601 datum-tijden
// mét tijdzone zijn die hetzelfde moment aanduiden
// (2026-05-07T09:00:00.000+02:00 = 2026-05-07T07:00:00.000Z). Zelfde regel
// als _diepGelijk in flow-test-engine/opvang-runner.js.
const DATUMTIJD_MET_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;
function waardenGelijk(a, b) {
  const sa = String(a);
  const sb = String(b);
  if (sa === sb) return true;
  if (!DATUMTIJD_MET_ZONE.test(sa) || !DATUMTIJD_MET_ZONE.test(sb)) return false;
  const ta = Date.parse(sa);
  const tb = Date.parse(sb);
  return !Number.isNaN(ta) && ta === tb;
}

// ── Aansluitings-check (AC-2/AC-3) ───────────────────────────────────
// Twee niveaus, naar wat de situatie van de leverancier vraagt:
// - isAgbAangesloten: een externe notificatie-URL in de mode-store. Genoeg
//   voor afnemer-situaties (de sandbox notificeert, de leverancier
//   raadpleegt); /api/opvang/run heeft niet meer nodig. Hierop gaat het
//   tabblad "Test met mijn software" open.
// - isAgbBronhouderAangesloten: daarnaast een externe LR-raadpleeg-URL.
//   Nodig voor bronhouder-situaties, waarin de sandbox het LR van de
//   leverancier raadpleegt (systeemrol `REGISTER`, `externRegisterEndpoint`).
function heeftUrl(v) {
  return typeof v === 'string' && v.trim() !== '';
}
function isAgbAangesloten(a) {
  if (!a || typeof a !== 'object') return false;
  return heeftUrl(a.externNotificatieEndpoint);
}
function isAgbBronhouderAangesloten(a) {
  return isAgbAangesloten(a) && heeftUrl(a.externRegisterEndpoint);
}
function heeftAangeslotenAgb(agbs) {
  if (!Array.isArray(agbs)) return false;
  const kwalificeert = filterLeverancierAgbs(agbs);
  return kwalificeert.some(isAgbAangesloten);
}

// ── Fetch helpers ────────────────────────────────────────────────────
async function haalAgbOverzicht() {
  const res = await fetch('/api/modus/overzicht', { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`GET /api/modus/overzicht → HTTP ${res.status}`);
  const j = await res.json();
  return Array.isArray(j && j.agbs) ? j.agbs : [];
}

async function haalLrSwitchStand() {
  try {
    const r = await fetch('/api/modus/lr-switch');
    if (!r || !r.ok) return false;
    const j = await r.json();
    return j.lrAan === true;
  } catch (_) { return false; }
}

async function haalNotificatieModus() {
  // De read-only indicator drijft op de gedeelde PEP-switch in de
  // mode-store (bediening op Software aansluiten). pepAan=true → via
  // PEP; pepAan=false → direct naar leverancier (test-modus).
  // Bij fout of ontbrekende data valt de helper terug op 'via-pep'.
  try {
    const r = await fetch('/api/modus/pep-switch');
    if (!r || !r.ok) return 'via-pep';
    const j = await r.json();
    return j && j.pepAan === false ? 'direct' : 'via-pep';
  } catch (_) { return 'via-pep'; }
}

async function haalFlows() {
  const q = state.lrAan ? '?lrAan=true' : '?lrAan=false';
  const res = await fetch(`/api/flowtest/flows${q}`);
  if (!res.ok) throw new Error(`GET /api/flowtest/flows → HTTP ${res.status}`);
  return res.json();
}

// ITEM-0203 AC-3 — voorbeelddata-fetch voor de casus↔situatie-kiezer.
// Response = { registry:{clienten, aanbieders, casuistiek, ...}, ir, br,
// lr:{...leveringperiodes, uitstelperiodes, verzoeken, verzoekAanbieders,
// behandelingperiodes, afstels (AC-1)} }. Bij een fetch-fout retourneert
// null zodat init de foutbanner kan tonen en de kiezer terugvalt op een
// lege casus-lijst.
async function haalVoorbeelddata() {
  const res = await fetch('/api/voorbeelddata', { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`GET /api/voorbeelddata → HTTP ${res.status}`);
  return res.json();
}

// ITEM-0206 A3 — de client-side call naar /api/reis/catalogus (voormalige
// `haalReisCatalogus`) en de bijbehorende `_fixtureWaardenVoorFlowId`-lookup
// zijn verwijderd. Het "Registreer record"-vak leest sinds ITEM-0206 AC-4/AC-5
// rechtstreeks uit state.data + KLASSE_VELDSPEC via `_klasseBlokkenVoorFlowId`
// + `renderKlasseVeldTabel` — identiek aan de Voorbeeldrun-tab en zonder
// de bug-2-gap waardoor S7-VERZOEK-ZK geen fixtureWaarden ophaalde.

// ── LR + notificatie-modus indicators renderen ───────────────────────
function renderLrIndicator(lrAan) {
  const el = $('lst-lr-stand');
  if (!el) return;
  el.textContent = lrAan === true ? 'LR: aan' : 'LR: uit';
  el.setAttribute('data-stand', lrAan === true ? 'aan' : 'uit');
}
function renderNotificatieIndicator(modus) {
  const el = $('lst-notif-modus-stand');
  if (!el) return;
  el.textContent = modus === 'direct' ? 'direct' : 'via PEP';
  el.setAttribute('data-stand', modus === 'direct' ? 'direct' : 'via-pep');
}

// ── Aansluit-staat schakelen op de root ──────────────────────────────
function zetOnboardAttribuut() {
  const root = document.querySelector('.lst-root');
  if (!root) return;
  root.setAttribute('data-lst-onboard', state.onboard ? 'ja' : 'nee');
}

// ── Casus-select rendering (ITEM-0203 AC-4 + ITEM-0210 AC-1..7) ──────
// Vult #lst-casus uit state.data.registry.casuistiek (30 entries) in
// fixture-volgorde. Default DEFAULT_CASUS_LST ('01A'). Bij lege casus-
// lijst (fetch-fout) valt de select terug op een enkele "Aan het laden"-
// optie en wordt disabled gezet — de foutbanner is intussen zichtbaar
// (init-fallback).
//
// ITEM-0210 — optie-formaat:
//   • Eerste stap of losse casus  → "{code} · {naam} — {titel}"
//   • Vervolgstap in dezelfde reeks → "↳ {code} — {titel}" (zonder naam)
//   • Ontbrekende titel → "— {titel}"-staart vervalt (geen loze streep).
// Vervolgstap-detectie is puur lokaal: dezelfde `casuslijn` als de VOOR-
// GAANDE casus in de gerenderde lijst én `hoofdstuk > 1`. Zo krijgt een
// casuslijn met maar één casus (07, 08, 09, 11, 12, 14, 16H, 17I, ...)
// nooit een ↳ — ook al staat `hoofdstuk: 1` gelijk aan de eerste stap
// van een reeks. De volgorde blijft ongewijzigd (AC-3).
//
// Elk <option> krijgt een `title`-attribuut met de volledige `omschrij-
// ving` (leeg indien afwezig) zodat de precieze delta hoverbaar is
// zonder de optie-tekst te verlengen (AC-4). De `value` blijft de kale
// casuscode (AC-6, regressie).
function renderCasusSelect() {
  const sel = $('lst-casus');
  if (!sel) return;
  const casussen = state.data && state.data.registry
    && Array.isArray(state.data.registry.casuistiek)
      ? state.data.registry.casuistiek
      : [];
  if (casussen.length === 0) {
    sel.innerHTML = '<option value="">Aan het laden</option>';
    sel.disabled = true;
    return;
  }
  sel.disabled = false;
  sel.innerHTML = casussen.map((c, idx) => {
    const vorige = idx > 0 ? casussen[idx - 1] : null;
    // Vervolgstap: zelfde casuslijn als voorgaande casus + hoofdstuk > 1.
    // Null-safe: als casuslijn/hoofdstuk ontbreekt, geen ↳-prefix.
    const isVervolg = !!(vorige
      && c.casuslijn != null && vorige.casuslijn != null
      && String(c.casuslijn) === String(vorige.casuslijn)
      && Number(c.hoofdstuk || 0) > 1);
    const titel     = c.titel ? String(c.titel) : '';
    const titelStaart = titel ? `: ${esc(titel)}` : '';
    // title-attribuut altijd aanwezig; leeg als omschrijving ontbreekt.
    const titleAttr = ` title="${esc(c.omschrijving || '')}"`;
    let tekst;
    if (isVervolg) {
      tekst = `↳ ${esc(c.code)}${titelStaart}`;
    } else {
      const naam = (c.client && c.client.naam) || '';
      tekst = `${esc(c.code)} · ${esc(naam)}${titelStaart}`;
    }
    return `<option value="${esc(c.code)}"${titleAttr}>${tekst}</option>`;
  }).join('');
  if (!state.gekozenCasus || !casussen.some((c) => c.code === state.gekozenCasus)) {
    state.gekozenCasus = DEFAULT_CASUS_LST;
  }
  sel.value = state.gekozenCasus;
}

// ── Situatie-dropdown (eigen component) ──────────────────────────────
// AC-6 t/m AC-8: eigen dropdown met richting-stip en beschrijvende naam,
// geen S-code als primaire tekst. LR-afhankelijke bronhouder-flows
// blijven verborgen bij LR-uit (situatie-niveau filter).

function zichtbareFlows() {
  return state.flows
    .filter((f) => !f.intern)
    .filter((f) => state.lrAan || !f.lrAfhankelijk);
}

// Situatie-naam zonder S-code, afgeleid van beschrijving/id.
// Ondersteunde vormen:
//   "S1-NIEUWE-TOEWIJZING · Nieuwe toewijzing" → "Nieuwe toewijzing"
//   "S7: Aanmelden als verzoekaanbieder"       → "Aanmelden als verzoekaanbieder"
//   "S3-VERWIJDERDE-TOEWIJZING"                → "VERWIJDERDE-TOEWIJZING"
//   "Reeds beschrijvend"                        → "Reeds beschrijvend"
function situatieNaam(flow) {
  const rauw = flow && (flow.beschrijving || flow.id) || '';
  const s = String(rauw).trim();
  // 1) Bevat een middle-dot separator " · "? Neem het deel erna.
  const dotIdx = s.indexOf(' · ');
  if (dotIdx >= 0) {
    const na = s.slice(dotIdx + 3).trim();
    if (na) return na;
  }
  // 2) Strip een leidend "S<n>-CODE-CODE" of "S<n>: " prefix.
  return s
    .replace(/^\s*S\d+\s*:\s*/i, '')
    .replace(/^\s*S\d+-/i, '')
    .trim();
}
function situatieRichting(flow) {
  // Bronhouder-spoor = "uit" (jij notificeert); afnemer-spoor = "in".
  return (flow && flow.spoor === 'bronhouder') ? 'uit' : 'in';
}
function situatieSubtekst(flow) {
  if (!flow) return '';
  if (flow.spoor === 'bronhouder') {
    return flow.informerend
      ? 'jij notificeert, de sandbox valideert · luister-sessie'
      : 'jij notificeert, de sandbox raadpleegt jouw LR · luister-sessie';
  }
  return 'de sandbox notificeert jou, daarna raadpleeg jij';
}

function renderSituatieDropdown() {
  const menu = document.querySelector('[data-lst-dd-menu]');
  const trigger = document.querySelector('.lst-dd-trigger');
  const lbl = trigger ? trigger.querySelector('[data-lst-lbl-nm]') : null;
  const dot = trigger ? trigger.querySelector('[data-lst-lbl-dot]') : null;
  if (!menu || !trigger) return;
  const zichtbaar = zichtbareFlows();
  if (zichtbaar.length === 0) {
    menu.innerHTML = '<div class="text-muted" style="padding:.4rem .55rem;font-size:.78rem">Geen situaties beschikbaar</div>';
    if (lbl) lbl.textContent = 'Geen situaties';
    return;
  }
  // ITEM-0203 AC-5/AC-7 — per situatie datagestuurd enabled/disabled
  // op basis van SITUATIE_FIXTURE + state.gekozenCasus. Disabled-opties
  // blijven zichtbaar; de subtekst wordt vervangen door "geen [type] bij
  // casus [code]" en de option krijgt het disabled-attribuut (AC-5).
  menu.innerHTML = zichtbaar.map((f) => {
    const rich = situatieRichting(f);
    const nm   = situatieNaam(f);
    const beschikbaar = situatieBeschikbaar(f.id, state.gekozenCasus, state.data);
    const sub  = beschikbaar
      ? situatieSubtekst(f)
      : disabledTekstVoor(f.id, state.gekozenCasus);
    const sel  = (f.id === state.gekozenFlowId && beschikbaar) ? ' sel' : '';
    const dis  = beschikbaar ? '' : ' disabled';
    const disAttr = beschikbaar ? '' : ' disabled aria-disabled="true"';
    return `
      <button type="button" class="lst-dd-opt${sel}${dis}" role="option"
              data-lst-dd-opt data-flow-id="${esc(f.id)}"
              data-richting="${rich}"${disAttr}>
        <span class="lst-opt-dot lst-opt-dot-${rich}"></span>
        <span class="lst-opt-txt">
          <span class="lst-opt-nm">${esc(nm)}</span>
          <span class="lst-opt-sub">${esc(sub)}</span>
        </span>
        <span class="lst-opt-check" aria-hidden="true">✓</span>
      </button>`;
  }).join('');
  // ITEM-0203 AC-10 — Selectie-behoud met fallback:
  //   • huidige gekozenFlowId beschikbaar voor de casus → behoud
  //   • niet meer beschikbaar → wissel naar eerste enabled optie
  //   • geen enkele enabled optie → trigger-label "Geen situaties
  //                                  beschikbaar voor deze casus"
  const beschikbaarLijst = zichtbaar.filter((f) =>
    situatieBeschikbaar(f.id, state.gekozenCasus, state.data));
  const huidigBeschikbaar = state.gekozenFlowId
    && beschikbaarLijst.some((f) => f.id === state.gekozenFlowId);
  if (!huidigBeschikbaar) {
    state.gekozenFlowId = beschikbaarLijst.length > 0 ? beschikbaarLijst[0].id : '';
  }
  if (beschikbaarLijst.length === 0) {
    if (lbl) lbl.textContent = 'Geen situaties beschikbaar voor deze casus';
    bijwerkSpoorUi();
    return;
  }
  const gekozen = beschikbaarLijst.find((f) => f.id === state.gekozenFlowId)
    || beschikbaarLijst[0];
  if (lbl) lbl.textContent = situatieNaam(gekozen);
  if (dot) {
    dot.classList.remove('lst-dot-in', 'lst-dot-uit');
    dot.classList.add(`lst-dot-${situatieRichting(gekozen)}`);
  }
  bijwerkSpoorUi();
}

// ITEM-0212 AC-3/AC-5/AC-6 — voer de situatie-wissel daadwerkelijk door.
// State wijzigen, dropdown-label bijwerken, eigenResultaat legen en de test-
// resultaatzone terugzetten naar de placeholder-tekst. De cache-invalidatie
// gebeurt automatisch: de sleutel {flowId, ...} matcht niet meer met de
// actuele state, dus _getRefCache() retourneert null bij de volgende run.
function _voerSituatieWisselDoor(id, opt, menu, trigger, dd) {
  state.gekozenFlowId = id;
  // ITEM-0212 AC-3 — eigenResultaat legen zodat de vergelijker-kolom "Jouw
  // software" niet de uitkomst van een vorige run toont na de wissel.
  state.eigenResultaat = null;
  // Ver-select in het menu.
  if (menu && menu.querySelectorAll) {
    menu.querySelectorAll('.lst-dd-opt').forEach(o => o.classList.remove('sel'));
  }
  if (opt && opt.classList) opt.classList.add('sel');
  // Trigger-label bijwerken.
  const flow = state.flows.find(f => f.id === id);
  if (trigger) {
    const lbl = trigger.querySelector('[data-lst-lbl-nm]');
    const dot = trigger.querySelector('[data-lst-lbl-dot]');
    if (lbl) lbl.textContent = situatieNaam(flow);
    if (dot) {
      dot.classList.remove('lst-dot-in', 'lst-dot-uit');
      dot.classList.add(`lst-dot-${situatieRichting(flow)}`);
    }
    trigger.setAttribute('aria-expanded', 'false');
  }
  if (dd && dd.classList) dd.classList.remove('open');
  bijwerkSpoorUi();
  // ITEM-0204 AC-2 — rolbalk bijwerken bij situatie-wissel (code-pad C).
  renderRolbalk();
  // ITEM-0212 AC-5 — resultaatzone terug naar de instructie-placeholder.
  _resetTestResultaatNaarPlaceholder();
}

function bindSituatieDropdown() {
  const dd = document.getElementById('lst-situatie-dd');
  if (!dd || dd._lstBound) return;
  dd._lstBound = true;
  const trigger = dd.querySelector('.lst-dd-trigger');
  const menu    = dd.querySelector('[data-lst-dd-menu]');
  if (!trigger || !menu) return;
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = dd.classList.toggle('open');
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  menu.addEventListener('click', (e) => {
    const opt = e.target.closest('[data-lst-dd-opt]');
    if (!opt) return;
    // ITEM-0203 AC-5 — disabled-opties zijn niet-kiesbaar. We negeren de
    // click voordat state.gekozenFlowId wijzigt zodat de default-selectie
    // niet stiekem naar een niet-beschikbare situatie kan springen.
    if (opt.hasAttribute('disabled') || (opt.classList && opt.classList.contains('disabled'))) {
      return;
    }
    const id = opt.getAttribute('data-flow-id');
    if (!id) return;
    if (id === state.gekozenFlowId) return;  // niets te wisselen
    // ITEM-0212 AC-6 — bij actieve luister-sessie: eerst bevestigen.
    // Anders: direct doorvoeren. State en DOM zijn op dit moment ongewijzigd
    // (de klik heeft niets bijgewerkt buiten het menu-openen). Bij Annuleren
    // hoeft er dus niets teruggezet te worden.
    const doeWissel = () => _voerSituatieWisselDoor(id, opt, menu, trigger, dd);
    if (luisterState && luisterState.actief) {
      _toonWisselBevestiging(
        // Stoppen en wisselen: stop de sessie via de bestaande route en voer
        // dan de wissel door (cache-invalidatie volgt automatisch via de
        // AC-1-sleutel omdat state.gekozenFlowId wijzigt).
        async () => {
          try { await stopLuisterSessieVoorTest(); } catch (_) { /* stille stop */ }
          doeWissel();
        },
        // Annuleren: NIETS wijzigen. State en DOM (dropdown-label) zijn
        // ongewijzigd; luister-sessie blijft doorlopen.
        () => { /* no-op — sessie ongemoeid */ },
      );
      return;
    }
    doeWissel();
  });
  document.addEventListener('click', (e) => {
    if (!dd.contains(e.target)) {
      dd.classList.remove('open');
      trigger.setAttribute('aria-expanded', 'false');
    }
  });
}

function huidigeFlow() {
  return state.flows.find((f) => f.id === state.gekozenFlowId) || null;
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0201 — Luister-console toestand-helpers
// ───────────────────────────────────────────────────────────────────
// Zeven toestanden (AC-6 tabel):
//   idle     — grijs kop, Lucide headphones-icoon, geen pulse
//   listen   — blauw kop, Lucide headphones-icoon + .lst-pulse
//   ok       — groen kop, typografisch ✓
//   mis      — rood kop, typografisch ✗
//   verlopen — amber kop, typografisch ⏱
// Elk aanroep wist eerst alle toestand-klassen en zet er precies één,
// zodat er nooit twee tegelijk actief zijn (AC-6 invariant).
// Iconen voor idle/listen worden via CSS mask-image met currentColor
// gerenderd (ITEM-0230, ZIN-huisstijl); ✓/✗/⏱ blijven typografisch.
// ═══════════════════════════════════════════════════════════════════
const _LST_CONSOLE_STATES = [
  'lst-console-idle', 'lst-console-listen', 'lst-console-ok',
  'lst-console-mis', 'lst-console-verlopen',
];
const _LST_STATE_ICON = {
  'lst-console-idle':     { lucide: 'headphones' },
  'lst-console-listen':   { lucide: 'headphones' },
  'lst-console-ok':       { text: '✓' },
  'lst-console-mis':      { text: '✗' },
  'lst-console-verlopen': { text: '⏱' },
};
function _zetConsoleToestand(klasseNaam, titel, sub) {
  const cons = $('lst-luister-console');
  if (!cons) return;
  // Console visible → block. bijwerkSpoorUi verbergt hem weer voor
  // afnemer-flows; deze helper zet dus altijd op zichtbaar zodra hij
  // wordt aangeroepen (start/stop/poll geven bewijs dat er een sessie
  // loopt of net eindigde — dan HOORT het vak zichtbaar te zijn).
  cons.style.display = '';
  _LST_CONSOLE_STATES.forEach((k) => {
    if (cons.classList && typeof cons.classList.remove === 'function') cons.classList.remove(k);
  });
  if (cons.classList && typeof cons.classList.add === 'function') cons.classList.add(klasseNaam);
  const titelEl = cons.querySelector ? cons.querySelector('.lst-console-titel') : null;
  const subEl   = cons.querySelector ? cons.querySelector('.lst-console-sub')   : null;
  if (titelEl) titelEl.textContent = typeof titel === 'string' ? titel : '';
  if (subEl)   subEl.textContent   = typeof sub   === 'string' ? sub   : '';
  const ic = cons.querySelector ? cons.querySelector('.lst-state-ic') : null;
  if (ic) {
    const spec = _LST_STATE_ICON[klasseNaam] || { lucide: 'headphones' };
    if (spec.lucide) {
      // Lucide-icoon via mask-image + currentColor (ITEM-0230). Geen textContent.
      ic.textContent = '';
      if (ic.style) {
        const url = `/img/lucide/${spec.lucide}.svg`;
        ic.style.display = 'inline-block';
        ic.style.width = '16px';
        ic.style.height = '16px';
        ic.style.background = 'currentColor';
        ic.style.mask = `url('${url}') center/contain no-repeat`;
        ic.style.webkitMask = `url('${url}') center/contain no-repeat`;
      }
    } else {
      // Typografisch teken (✓/✗/⏱): mask wissen, tekst zetten.
      if (ic.style) {
        ic.style.mask = '';
        ic.style.webkitMask = '';
        ic.style.background = '';
      }
      ic.textContent = spec.text || '';
    }
    if (klasseNaam === 'lst-console-listen') {
      if (ic.classList && typeof ic.classList.add === 'function') ic.classList.add('lst-pulse');
    } else {
      if (ic.classList && typeof ic.classList.remove === 'function') ic.classList.remove('lst-pulse');
    }
  }
}

// Renderen van de console-body-inhoud voor de listen-toestand (endpoint-
// instructie + wachtindicator). Vervangt de vroegere #lst-bronhouder-hint-
// tekst; de tekst zegt uitsluitend "jouw eigen software" (geen verwijzing
// naar localhost:3102 of een testdata-knop, AC-8).
function _renderConsoleListenBody(flow) {
  const bodyEl = $('lst-console-body');
  if (!bodyEl) return;
  const host = (typeof window !== 'undefined' && window.location) ? window.location.host : 'localhost:3010';
  const trigger = (flow && flow.triggers && flow.triggers[0] && flow.triggers[0].trigger)
    || (flow && flow.trigger) || 'NIEUW_VERZOEKAANBIEDER_AANBIEDER';
  bodyEl.innerHTML =
    `<p class="lst-console-sendline">Laat nu <b>jouw eigen software</b> de <b>${esc(trigger)}</b>-notificatie naar de sandbox sturen:</p>` +
    `<span class="lst-console-endpoint">POST http://${esc(host)}/api/bronhouder/ontvang-notificatie</span>` +
    `<div class="lst-console-waitline"><span class="spinner"></span> Wachten op je notificatie. Deze zone vult zich automatisch zodra hij binnenkomt. Een veiligheidstimeout sluit vergeten sessies na 4 uur.</div>` +
    // Test-resultaat-doel (leeg tot _renderLaatsteLuisterResultaat vult).
    // De renderer gebruikt $('lst-test-resultaat') → we plaatsen het
    // element hier in de console-body zodat AC-9 klopt.
    `<div id="lst-test-resultaat" tabindex="-1" class="lst-test-resultaat"></div>`;
}

// Renderen van de idle-body (voor eerste bezoek of na stop).
function _renderConsoleIdleBody() {
  const bodyEl = $('lst-console-body');
  if (!bodyEl) return;
  bodyEl.innerHTML =
    `<p class="lst-console-sendline">Druk op <b>Start luister-sessie</b> om te beginnen. De sandbox luistert daarna op elke geldige notificatie vanuit jouw software.</p>` +
    `<div id="lst-test-resultaat" tabindex="-1" class="lst-test-resultaat"></div>`;
}

// ITEM-0201 — verplaats #lst-run-test naar de console-kop bij bronhouder-
// flow, en terug naar .lst-knopbalk bij afnemer-flow (Beslispunt 2 Optie
// A: één knop in de DOM, geen tweede). De verplaatsing gebeurt met
// appendChild (idempotent: als de knop al op de doel-plek staat is dit
// een no-op). #lst-status-test blijft in .lst-knopbalk (bronhouder-
// toestand toont via de console-kop, niet via statusEl → AC-11).
function _verplaatsRunTestNaarConsole() {
  const knop = $('lst-run-test');
  const kop  = document.querySelector('#lst-luister-console .lst-console-kop');
  if (!knop || !kop) return;
  if (knop.parentNode === kop) return;
  kop.appendChild(knop);
}

// ITEM-0206 AC-7 — casus-AGB-check helper.
// Retourneert true als de casus-AGB (state.gekozenAgb) specifiek is
// aangesloten. false = onboard-globaal ja, maar deze casus-AGB heeft geen
// aansluiting → instructie-banner + early-exit.
//
// De check is bewust STRENGER dan state.onboard: die vlag is "minstens één
// AGB compleet"; hier vragen we specifiek naar de casus-afgeleide AGB.
function _isCasusAgbAangesloten() {
  if (!state.gekozenAgb) return false;
  const agbs = Array.isArray(state.agbs) ? state.agbs : [];
  const a = agbs.find((x) => x && x.agb === state.gekozenAgb);
  // Alleen gebruikt voor bronhouder-situaties: daar is ook het
  // LR-raadpleeg-adres nodig.
  return isAgbBronhouderAangesloten(a);
}

// ITEM-0206 AC-7 — rendert de casus-AGB-instructie in .lst-vergelijker, boven
// de knopbalk. Element-id #lst-casus-agb-instructie zodat bijwerkSpoorUi hem
// idempotent kan (her)renderen bij elke situatie/casus-wissel. Verwijdert
// het element wanneer de check slaagt (of geen bronhouder-flow).
function _renderCasusAgbBanner(flow) {
  const vergelijker = document.querySelector('.lst-vergelijker');
  if (!vergelijker) return;
  let el = document.getElementById('lst-casus-agb-instructie');
  const isBronhouder = flow && flow.spoor === 'bronhouder';
  const tonen = isBronhouder && state.onboard === true && !_isCasusAgbAangesloten();
  if (!tonen) {
    if (el && el.parentNode) el.parentNode.removeChild(el);
    return;
  }
  const agb = state.gekozenAgb || '(onbekend)';
  const html = `
    <div id="lst-casus-agb-instructie" class="alert alert-info lst-casus-agb-instructie" style="margin-bottom:.5rem">
      <span class="alert-icon">ℹ</span>
      <div>
        <strong>Sluit AGB ${esc(agb)} aan om deze casus te testen.</strong>
        Ga naar Software aansluiten en voeg het notificatie-adres én LR-raadpleeg-adres in voor AGB ${esc(agb)}.
      </div>
    </div>`;
  if (!el) {
    // Plaats bovenaan de .lst-vergelijker (boven registreer-vak / knopbalk).
    const tijdelijk = document.createElement('div');
    tijdelijk.innerHTML = html;
    const nieuwEl = tijdelijk.firstElementChild;
    if (nieuwEl && vergelijker.firstChild) {
      vergelijker.insertBefore(nieuwEl, vergelijker.firstChild);
    } else if (nieuwEl) {
      vergelijker.appendChild(nieuwEl);
    }
  } else {
    el.outerHTML = html;
  }
}
function _verplaatsRunTestNaarKnopbalk() {
  const knop = $('lst-run-test');
  const bal  = $('lst-knopbalk');
  if (!knop || !bal) return;
  if (knop.parentNode === bal) return;
  // Insert vóór de statusEl indien aanwezig.
  const statusEl = $('lst-status-test');
  if (statusEl && statusEl.parentNode === bal) {
    bal.insertBefore(knop, statusEl);
  } else {
    bal.appendChild(knop);
  }
}

function bijwerkSpoorUi() {
  const flow = huidigeFlow();
  const knopRef = $('lst-run-ref');
  const knopTest = $('lst-run-test');
  const hint = $('lst-bronhouder-hint');
  const invulEl = $('lst-lr-invulinstructies');
  const registreerVak = $('lst-registreer-vak');
  const console_ = $('lst-luister-console');
  const resultaatkaart = $('lst-resultaatkaart');
  if (!flow) return;
  const isBronhouder = flow.spoor === 'bronhouder';
  if (knopRef) {
    // Voorbeeldrun-tab draait altijd de sandbox-referentie (ITEM-0205: label
    // "Voer voorbeeldrun uit" — neutraler dan "Voer referentie uit" want er
    // zijn soms bewuste afwijkingen van het spec-ideaalplaatje).
    knopRef.textContent = 'Voer voorbeeldrun uit';
  }
  if (knopTest) {
    // ITEM-0178 Deel C — toggle-tekst gebaseerd op luister-sessie-state.
    // Bronhouder + actief → "Stop luisteren"; anders "Start luister-sessie".
    // Afnemer-spoor houdt "Test opnieuw" (blocking opvang-run).
    if (isBronhouder) {
      knopTest.textContent = luisterState.actief ? 'Stop luisteren' : 'Start luister-sessie';
    } else {
      knopTest.textContent = 'Test opnieuw';
    }
  }
  // ITEM-0201 AC-10 — #lst-bronhouder-hint verborgen voor bronhouder-flows
  // (de instructie staat nu in de console-body via _renderConsoleListenBody).
  if (hint) {
    hint.style.display = 'none';
    hint.innerHTML = '';
  }
  // ITEM-0201 AC-3 — invul-instructies (renderInvulInstructies) worden voor
  // bronhouder-flows NIET meer aangeroepen. De "Registreer record"-inhoud
  // staat nu in #lst-registreer-vak via renderVeldTabel. Voor afnemer-flows
  // was dit blok altijd al leeg — status ongewijzigd.
  if (invulEl) {
    invulEl.style.display = 'none';
    invulEl.innerHTML = '';
  }

  if (isBronhouder) {
    // ── Bronhouder: registreer-vak + console tonen; knop naar console ──
    if (registreerVak) {
      registreerVak.style.display = '';
      // AC-4 — bij situatiewisseling standaard open (tot een resultaat
      // binnenkomt, dan zet _renderLaatsteLuisterResultaat open=false).
      registreerVak.open = true;
      // ITEM-0206 AC-4/AC-5 — vul #lst-registreer-body via de casus-model
      // pipeline (_klasseBlokkenVoorFlowId + renderKlasseVeldTabel), identiek
      // aan de Voorbeeldrun-tab. Vervangt de oude KetentestReis.renderVeldTabel-
      // aanroep + _fixtureWaardenVoorFlowId-catalogus-lookup (bug 2: die
      // catalogus bevatte alleen S7-VERZOEK, niet S7-VERZOEK-ZK, waardoor
      // alle waardecellen leeg bleven). AC-6: lege blokken-array → info-tekst.
      const body = $('lst-registreer-body');
      if (body) {
        const blokken = _klasseBlokkenVoorFlowId(flow.id, state.data, state.gekozenCasus);
        if (blokken.length === 0) {
          body.innerHTML = '<div class="lst-vb-leeg-info">Geen record beschikbaar voor deze casus.</div>';
        } else {
          body.innerHTML = blokken.map((b) =>
            renderKlasseVeldTabel(b.klasse, b.record, KLASSE_VELDSPEC[b.klasse])
          ).join('');
        }
      }
    }
    if (resultaatkaart) resultaatkaart.style.display = 'none';
    if (console_) {
      _verplaatsRunTestNaarConsole();
      // Console-toestand hangt af van of er een luister-sessie loopt.
      if (luisterState.actief) {
        _zetConsoleToestand('lst-console-listen', 'Aan het luisteren...',
          state.gekozenAgb ? `Voor AGB ${state.gekozenAgb} · nog geen notificatie ontvangen` : '');
        _renderConsoleListenBody(flow);
      } else {
        _zetConsoleToestand('lst-console-idle', 'Klaar om te luisteren', '');
        _renderConsoleIdleBody();
      }
    }
  } else {
    // ── Afnemer: registreer-vak + console verbergen; knop terug naar
    //           knopbalk; originele .lst-resultaatkaart weer zichtbaar ──
    if (registreerVak) {
      registreerVak.style.display = 'none';
      registreerVak.open = false;
    }
    if (console_) {
      console_.style.display = 'none';
      // Reset console-toestand naar idle voor een volgende situatiewisseling.
      _LST_CONSOLE_STATES.forEach((k) => {
        if (console_.classList && typeof console_.classList.remove === 'function') {
          console_.classList.remove(k);
        }
      });
      if (console_.classList && typeof console_.classList.add === 'function') {
        console_.classList.add('lst-console-idle');
      }
    }
    _verplaatsRunTestNaarKnopbalk();
    if (resultaatkaart) resultaatkaart.style.display = '';
    // AC-12 — #lst-run-test en #lst-status-test functioneren ongewijzigd
    // voor afnemer; de tekst is al gezet hierboven.
  }
  // ITEM-0206 AC-7 — proactieve casus-AGB-check-banner boven de knopbalk.
  // Alleen zichtbaar voor bronhouder-flows als state.onboard true is maar de
  // casus-AGB (state.gekozenAgb) niet specifiek aangesloten is.
  _renderCasusAgbBanner(flow);
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0178 Deel A — Invulinstructies-render (AC 1-5)
// ───────────────────────────────────────────────────────────────────
// Toont per bronhouder-situatie welke LR-klassen/velden de leverancier
// in zijn eigen LR moet registreren (structuur-only; géén concrete UUIDs
// of datums). De veldcatalogus wordt geladen uit het gedeelde
// `lr-veldcatalogus.js` (window.LrVeldCatalogus of require in Node).
// Bij informerende bronhouder-situaties (VERWIJDERD/STOP) staat geen
// veldtabel; in dat geval toont de renderer alleen de kort-tekst.
// ═══════════════════════════════════════════════════════════════════
function _lrVeldCatalogus() {
  if (typeof window !== 'undefined' && window.LrVeldCatalogus) {
    return window.LrVeldCatalogus;
  }
  if (typeof require === 'function') {
    try { return require('./lr-veldcatalogus'); } catch (_) { /* ignore */ }
  }
  return { veldTabellenVoorFlowId: () => [], raadpleegSleutelsVoorFlowId: () => [] };
}

function renderInvulInstructies(flow) {
  if (!flow) return '';
  // AC-3: informerende bronhouder-situatie — geen veldtabel.
  if (flow.informerend) {
    return `
      <div class="lst-invul-titel">Wat je in je LR registreert</div>
      <div class="lst-invul-info">
        Informerende notificatie, geen vervolg-raadpleging. Registreer het
        record en stuur de notificatie.
      </div>`;
  }
  const cat = _lrVeldCatalogus();
  const tabellen = typeof cat.veldTabellenVoorFlowId === 'function'
    ? cat.veldTabellenVoorFlowId(flow.id) || []
    : [];
  const sleutels = typeof cat.raadpleegSleutelsVoorFlowId === 'function'
    ? cat.raadpleegSleutelsVoorFlowId(flow.id) || []
    : [];
  if (tabellen.length === 0) {
    return `
      <div class="lst-invul-titel">Wat je in je LR registreert</div>
      <div class="lst-invul-info">
        Geen veldstructuur bekend voor deze situatie${flow.id ? ' (flowId ' + esc(flow.id) + ')' : ''}.
      </div>`;
  }
  const klassenHtml = tabellen.map((k) => _renderInvulKlasse(k)).join('');
  const sleutelsHtml = (sleutels.length > 0) ? `
    <div class="lst-invul-sleutels">
      <div class="lst-invul-sleutels-kop">Raadpleeg-sleutels (uit jouw notificatie)</div>
      <ul>
        ${sleutels.map((s) =>
          `<li><code>${esc(s.variabele)}</code>: ${esc(s.uitleg)}</li>`).join('')}
      </ul>
    </div>` : '';
  return `
    <div class="lst-invul-titel">Wat je in je LR registreert</div>
    <div class="lst-invul-info">
      Registreer deze klasse${tabellen.length > 1 ? 'n' : ''} in jouw eigen LR
      met eigen UUIDs en datums. De sandbox bevraagt jouw LR daarna met de
      onderstaande sleutels uit jouw notificatie.
    </div>
    ${klassenHtml}
    ${sleutelsHtml}`;
}

// AC-5 — veldtabel toont structuur (type/verplicht/regel), géén concrete
// fixture-waarden.
function _renderInvulKlasse(klasse) {
  if (!klasse || !Array.isArray(klasse.velden)) return '';
  const rijen = klasse.velden.map((v) => {
    const multKlasse = v.verplicht ? 'lst-invul-mult-verplicht' : 'lst-invul-mult-optioneel';
    const multTxt    = v.verplicht ? 'verplicht' : 'optioneel';
    return `
      <tr>
        <td><code>${esc(v.naam)}</code></td>
        <td><code>${esc(v.type)}</code></td>
        <td class="${multKlasse}">${multTxt}</td>
        <td>${esc(v.regel || '')}</td>
      </tr>`;
  }).join('');
  return `
    <div class="lst-invul-klasse">
      <div class="lst-invul-klasse-kop">Klasse: ${esc(klasse.klasse)}</div>
      ${klasse.klasseRegel ? `<div class="lst-invul-klasse-regel">Klasse-regel: ${esc(klasse.klasseRegel)}</div>` : ''}
      <table class="lst-invul-tab">
        <thead>
          <tr><th>Veld</th><th>Datatype</th><th>Multipliciteit</th><th>Regel</th></tr>
        </thead>
        <tbody>${rijen}</tbody>
      </table>
    </div>`;
}

// ── Tab-wissel (volledig client-side, AC-4) ──────────────────────────
function zetTab(nieuw) {
  if (nieuw !== 'ref' && nieuw !== 'test') return;
  // Tab 2 is niet aanklikbaar zolang niet aangesloten.
  if (nieuw === 'test' && !state.onboard) return;
  state.tab = nieuw;
  const root = document.querySelector('.lst-root');
  if (root) root.setAttribute('data-lst-tab', nieuw);
  document.querySelectorAll('.lst-tab').forEach((b) => {
    const actief = b.getAttribute('data-lst-tab-knop') === nieuw;
    b.classList.toggle('lst-tab-actief', actief);
    b.setAttribute('aria-selected', actief ? 'true' : 'false');
  });
}
function bindTabs() {
  document.querySelectorAll('.lst-tab').forEach((b) => {
    if (b._lstBound) return;
    b._lstBound = true;
    b.addEventListener('click', () => {
      zetTab(b.getAttribute('data-lst-tab-knop'));
    });
  });
}

// ── Referentie-run (tab 1) ───────────────────────────────────────────
async function runReferentie() {
  const flow = huidigeFlow();
  const statusEl = $('lst-status-ref');
  const resEl    = $('lst-ref-resultaat');
  if (!flow) {
    if (statusEl) statusEl.textContent = 'Kies eerst een situatie.';
    return;
  }
  // ITEM-0165 Fase E — de referentie-tab volgt de PEP-schakelaar.
  //   • via-pep  → mode='echt'    (auth-server-token + PEP-post, echt token)
  //   • direct   → mode='gefaked' (direct naar ontvanger, geen PEP, geen token)
  // De hardcoded 'gefaked'-waarde is vervallen.
  const mode = state.notificatieModus === 'via-pep' ? 'echt' : 'gefaked';
  // Zet _cflApi.state gelijk aan de gekozen run-mode (AC-E4), zodat gedeelde
  // renderers de correcte bedoeling van de lopende run kennen.
  const cflState = api().state;
  if (cflState) {
    cflState.mode = mode;
    cflState.lrAan = state.lrAan;
    cflState.opvangActief = false;
  }
  if (statusEl) statusEl.textContent = 'Aan het laden';
  if (resEl) {
    resEl.innerHTML = '<div class="text-muted" style="display:flex;align-items:center;gap:.5rem"><span class="spinner"></span> Referentie draait</div>';
  }
  try {
    // ITEM-0209 — casus + AGB meesturen zodat de server de run parametriseert
    // op de gekozen casus (i.p.v. de default 01A/09090001). Zonder deze twee
    // velden zou de Voorbeeldrun altijd casus 01A/AGB 09090001 tonen, ongeacht
    // de UI-keuze — dat was de bug uit dit ticket.
    const casusVars = {
      fixtureRef:    state.gekozenCasus || undefined,
      virtueleZaAgb: state.gekozenAgb   || undefined,
    };
    let response;
    if (flow.spoor === 'bronhouder') {
      response = await fetch('/api/bronhouder/referentie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flowId: flow.id, ...casusVars }),
      });
    } else {
      response = await fetch('/api/flowtest/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, lrAan: state.lrAan, flowId: flow.id, ...casusVars }),
      });
    }
    const json = api().veiligJson ? await api().veiligJson(response) : await response.json();
    if (!response.ok) {
      const msg = (json && json.error) ? json.error : `HTTP ${response.status}`;
      if (resEl) {
        resEl.innerHTML = `<div class="alert alert-error"><span class="alert-icon">✗</span><div><strong>Run mislukt.</strong> ${esc(msg)}</div></div>`;
      }
      if (statusEl) statusEl.textContent = 'Fout';
      return;
    }
    // AC-14: bewaar het referentie-resultaat op de state zodat de
    // vergelijker in tab 2 het kan hergebruiken zonder tweede run.
    // ITEM-0212 AC-2 — schrijven via _setRefCache (legt sleutel vast).
    _setRefCache(json);
    if (cflState) cflState.laatsteReferentieResultaat = json;
    renderReferentieResultaat(json, flow);
    if (statusEl) {
      const dur = (json && (json.duurMs || (json.samenvatting && json.samenvatting.duurMs))) || null;
      statusEl.textContent = dur != null ? `Klaar: ${dur} ms` : 'Klaar';
    }
  } catch (err) {
    if (resEl) {
      resEl.innerHTML = `<div class="alert alert-error"><span class="alert-icon">✗</span><div><strong>Run mislukt.</strong> ${esc(err.message || String(err))}</div></div>`;
    }
    if (statusEl) statusEl.textContent = 'Fout';
  }
}

// ── Vergelijker-run (tab 2) ──────────────────────────────────────────
// ITEM-0175 → ITEM-0178 Deel C. Vertakking op `flow.spoor`:
//   • bronhouder (S7-S9) → luister-sessie via de niet-blokkerende
//     start/status/stop-API. Bij een klik terwijl er GEEN sessie actief
//     is voor deze AGB: start. Bij een klik terwijl er WEL een sessie
//     actief is: stop. Server-side `startSessie` overschrijft bij
//     dubbele start voor dezelfde AGB (AC-17, gedrag komt uit
//     `bronhouder-luister-sessie.js`).
//   • afnemer (S1-S4) → bestaande opvang-run + `renderVergelijker`
//     (blocking, geen wijziging).
async function runVergelijker() {
  const flow = huidigeFlow();
  const statusEl = $('lst-status-test');
  const resEl    = $('lst-test-resultaat');
  if (!flow || !state.gekozenAgb) {
    if (statusEl) statusEl.textContent = 'Kies eerst een AGB en een situatie.';
    return;
  }
  const isBronhouder = flow.spoor === 'bronhouder';

  // ITEM-0178 Deel C — bronhouder-tak volgt de luister-sessie-API i.p.v.
  // de blocking `POST /api/bronhouder/run`. AC-14.
  if (isBronhouder) {
    if (luisterState.actief) {
      await stopLuisterSessieVoorTest();
    } else {
      await startLuisterSessieVoorTest();
    }
    return;
  }

  // ── Afnemer-tak (S1-S4): blocking opvang-run, ongewijzigd ──────────
  // Zorg voor een ijkpunt om tegen te vergelijken (AC-14 hergebruik).
  // ITEM-0212 AC-2 — hergebruik alleen als de cache-sleutel klopt.
  let referentie = _getRefCache();
  if (!referentie) {
    if (statusEl) statusEl.textContent = 'Ijkpunt laden';
    try {
      // ITEM-0165 Fase E — afnemer volgt de PEP-schakelaar (zie runReferentie).
      const modeVoorRef = state.notificatieModus === 'via-pep' ? 'echt' : 'gefaked';
      // ITEM-0209 — casus + AGB meesturen zodat beide tabs op dezelfde
      // casus draaien (test-tab hergebruikt anders een default-01A-referentie).
      const casusVarsRef = {
        fixtureRef:    state.gekozenCasus || undefined,
        virtueleZaAgb: state.gekozenAgb   || undefined,
      };
      const r = await fetch('/api/flowtest/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: modeVoorRef, lrAan: state.lrAan, flowId: flow.id, ...casusVarsRef }),
      });
      referentie = api().veiligJson ? await api().veiligJson(r) : await r.json();
      // ITEM-0212 AC-2 — schrijven via _setRefCache (legt sleutel vast).
      _setRefCache(referentie);
    } catch (_) { referentie = null; }
  }
  const loopTekst = 'Vergelijking loopt';
  if (statusEl) statusEl.textContent = loopTekst;
  if (resEl) {
    resEl.innerHTML = `<div class="text-muted" style="display:flex;align-items:center;gap:.5rem"><span class="spinner"></span> ${esc(loopTekst)}</div>`;
  }
  try {
    const resp = await fetch('/api/opvang/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agb: state.gekozenAgb,
        flowId: flow.id,
        notificatieModus: state.notificatieModus,
        // ITEM-0209 — test-tab-run parametriseren op de gekozen casus.
        fixtureRef:    state.gekozenCasus || undefined,
        virtueleZaAgb: state.gekozenAgb   || undefined,
      }),
    });
    const json = api().veiligJson ? await api().veiligJson(resp) : await resp.json();
    if (!resp.ok) {
      const msg = (json && json.error) ? json.error : `HTTP ${resp.status}`;
      if (resEl) {
        resEl.innerHTML = `<div class="alert alert-error"><span class="alert-icon">✗</span><div><strong>Test mislukt.</strong> ${esc(msg)}</div></div>`;
      }
      if (statusEl) statusEl.textContent = 'Fout';
      return;
    }
    state.eigenResultaat = json;
    renderVergelijker(referentie, json, flow);
    const dur = json && json.duurMs;
    const stapsMis = telAfwijkendeStappen(referentie, json);
    const stapsMisTxt = stapsMis === 1 ? '1 stap afwijkend' : `${stapsMis} stappen afwijkend`;
    if (statusEl) statusEl.textContent = `Klaar: ${stapsMisTxt}${dur != null ? ' · ' + dur + ' ms' : ''}`;
  } catch (err) {
    if (resEl) {
      resEl.innerHTML = `<div class="alert alert-error"><span class="alert-icon">✗</span><div><strong>Test mislukt.</strong> ${esc(err.message || String(err))}</div></div>`;
    }
    if (statusEl) statusEl.textContent = 'Fout';
  }
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0178 Deel C — Luister-sessie API (AC 14-17)
// ───────────────────────────────────────────────────────────────────
// Start: POST /api/bronhouder/luister/start   (sessie voor AGB wapen)
// Poll : GET  /api/bronhouder/luister/status  (elke 1,5 s)
// Stop : POST /api/bronhouder/luister/stop
// De blocking route `POST /api/bronhouder/run` blijft server-side
// bestaan (AC-18) voor backward-compat, maar de frontend gebruikt hem
// niet meer op deze tab. Renderer blijft `renderBronhouderVergelijker`
// zodat de shape-detectie (stap.status/errors) ongewijzigd is.
// ═══════════════════════════════════════════════════════════════════
async function startLuisterSessieVoorTest() {
  const flow = huidigeFlow();
  const statusEl = $('lst-status-test');
  if (!flow || !state.gekozenAgb) return;
  // ITEM-0206 AC-8 — early-exit guard: als de casus-AGB niet specifiek
  // aangesloten is, GEEN /api/bronhouder/luister/start (die zou een sessie
  // starten voor een AGB die je notificatie nooit kan ontvangen omdat het
  // adres ontbreekt). In plaats daarvan: console naar `lst-console-mis`
  // met titel "AGB niet aangesloten"; defensie-in-diepte naast de
  // proactieve banner uit AC-7.
  if (!_isCasusAgbAangesloten()) {
    _zetConsoleToestand('lst-console-mis', 'AGB niet aangesloten',
      `Sluit AGB ${state.gekozenAgb} aan via Software aansluiten.`);
    return;
  }
  // Ijkpunt laden zodat renderBronhouderVergelijker een referentie heeft.
  // ITEM-0212 AC-2 — cache-gate via _getRefCache: alleen hergebruiken als de
  // sleutel {flowId, casus, lrAan, notificatieModus} nog klopt. Zo krijgt de
  // luister-sessie na een situatie-wissel altijd een verse referentie.
  if (!_getRefCache()) {
    if (statusEl) statusEl.textContent = 'Ijkpunt laden';
    try {
      // ITEM-0209 — casus + AGB meesturen zodat het ijkpunt op dezelfde
      // casus draait als de luister-sessie.
      const r = await fetch('/api/bronhouder/referentie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          flowId: flow.id,
          fixtureRef:    state.gekozenCasus || undefined,
          virtueleZaAgb: state.gekozenAgb   || undefined,
        }),
      });
      const rj = api().veiligJson ? await api().veiligJson(r) : await r.json();
      // ITEM-0212 AC-2 — schrijven via _setRefCache (legt sleutel vast).
      _setRefCache(rj);
    } catch (_) { /* geen ijkpunt is niet-fataal — vergelijker rendert dan zonder ref-kolom */ }
  }
  // ITEM-0201 AC-11 — geen bronhouder-status meer op #lst-status-test; de
  // toestand komt in de console-kop. Zorg dat de statusEl-tekst leeg is
  // (zodat oud-tekst uit vorige interacties niet blijft staan).
  if (statusEl) statusEl.textContent = '';
  try {
    const resp = await fetch('/api/bronhouder/luister/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agb: state.gekozenAgb,
        flowId: flow.id,
        // ITEM-0209 — casus + AGB naar de sessie zodat elke `/status`-poll de
        // geparametriseerde flow reconstrueert (i.p.v. de default-registratie).
        fixtureRef:    state.gekozenCasus || undefined,
        virtueleZaAgb: state.gekozenAgb   || undefined,
      }),
    });
    const json = api().veiligJson ? await api().veiligJson(resp) : await resp.json();
    if (!resp.ok) {
      const msg = (json && json.error) ? json.error : `HTTP ${resp.status}`;
      // AC-6 — start-mislukt → console-mis met titel "Start mislukt".
      _zetConsoleToestand('lst-console-mis', 'Start mislukt', esc(msg));
      const bodyEl = $('lst-console-body');
      if (bodyEl) {
        bodyEl.innerHTML =
          `<div class="alert alert-error"><span class="alert-icon">✗</span><div><strong>Start mislukt.</strong> ${esc(msg)}</div></div>` +
          `<div id="lst-test-resultaat" tabindex="-1" class="lst-test-resultaat"></div>`;
      }
      return;
    }
    luisterState.actief   = true;
    luisterState.agb      = state.gekozenAgb;
    luisterState.flowId   = flow.id;
    luisterState.aantalResultaten = 0;
    // Bijwerken toont de listen-body (endpoint-instructie + wachtindicator).
    bijwerkSpoorUi();
    _startLuisterPoll();
  } catch (err) {
    const msg = err && (err.message || String(err));
    _zetConsoleToestand('lst-console-mis', 'Start mislukt', esc(msg));
    const bodyEl = $('lst-console-body');
    if (bodyEl) {
      bodyEl.innerHTML =
        `<div class="alert alert-error"><span class="alert-icon">✗</span><div><strong>Start mislukt.</strong> ${esc(msg)}</div></div>` +
        `<div id="lst-test-resultaat" tabindex="-1" class="lst-test-resultaat"></div>`;
    }
  }
}

async function stopLuisterSessieVoorTest() {
  _stopLuisterPoll();
  const agb = luisterState.agb;
  const statusEl = $('lst-status-test');
  if (agb) {
    try {
      await fetch('/api/bronhouder/luister/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agb }),
      });
    } catch (_) { /* stop is best-effort */ }
  }
  luisterState.actief = false;
  luisterState.agb = null;
  luisterState.flowId = null;
  bijwerkSpoorUi();
  // ITEM-0201 AC-6 — sessie gestopt → console-idle met titel "Sessie gestopt".
  // AC-11 — geen bronhouder-toestand op statusEl meer; wel leegmaken zodat
  // eventuele oude tekst niet blijft staan.
  _zetConsoleToestand('lst-console-idle', 'Sessie gestopt', '');
  if (statusEl) statusEl.textContent = '';
}

function _startLuisterPoll() {
  _stopLuisterPoll();
  const t = setInterval(_pollLuisterStatus, LUISTER_POLL_MS);
  // Node/tests: laat de event loop kunnen sluiten ondanks de interval.
  // In de browser is `t` een number en heeft geen `.unref()`; noop.
  if (t && typeof t === 'object' && typeof t.unref === 'function') t.unref();
  luisterState.pollTimer = t;
}

function _stopLuisterPoll() {
  if (luisterState.pollTimer) {
    clearInterval(luisterState.pollTimer);
    luisterState.pollTimer = null;
  }
}

async function _pollLuisterStatus() {
  const agb = luisterState.agb;
  if (!agb) { _stopLuisterPoll(); return; }
  const statusEl = $('lst-status-test');
  try {
    const resp = await fetch(`/api/bronhouder/luister/status?agb=${encodeURIComponent(agb)}`);
    if (!resp.ok) {
      if (resp.status === 404) {
        // Geen sessie meer op de server (bv. serverrestart).
        _stopLuisterPoll();
        luisterState.actief = false;
        bijwerkSpoorUi();
        // ITEM-0201 AC-6 — mis-toestand voor "sessie weg" (rood/mis).
        _zetConsoleToestand('lst-console-mis', 'Sessie niet meer aanwezig', '');
        if (statusEl) statusEl.textContent = '';
      }
      return;
    }
    const json = api().veiligJson ? await api().veiligJson(resp) : await resp.json();
    if (!json) return;
    if (json.status === 'verlopen') {
      _stopLuisterPoll();
      luisterState.actief = false;
      bijwerkSpoorUi();
      _zetConsoleToestand('lst-console-verlopen', 'Sessie verlopen (4 uur)', '');
      if (statusEl) statusEl.textContent = '';
      return;
    }
    if (json.status === 'gestopt') {
      _stopLuisterPoll();
      luisterState.actief = false;
      bijwerkSpoorUi();
      _zetConsoleToestand('lst-console-idle', 'Sessie gestopt', '');
      if (statusEl) statusEl.textContent = '';
      const resultaten = Array.isArray(json.resultaten) ? json.resultaten : [];
      if (resultaten.length > 0) _renderLaatsteLuisterResultaat(resultaten);
      return;
    }
    const resultaten = Array.isArray(json.resultaten) ? json.resultaten : [];
    if (resultaten.length > luisterState.aantalResultaten) {
      _renderLaatsteLuisterResultaat(resultaten);
      luisterState.aantalResultaten = resultaten.length;
      // ITEM-0201 AC-6 — console-toestand na resultaat: ok bij GESLAAGD,
      // mis bij AFGEKEURD/INHOUD_OVERTREDEN/NIET_ONTVANGEN. Titel ("Geslaagd ·
      // notificatie #N" / "Afgekeurd — wijkt af van ijkpunt" / etc.) is
      // spec-tabel-conform. Cumulatieve teller in de sub-tekst.
      const laatste = resultaten[resultaten.length - 1];
      const eindoordeel = laatste && laatste.eindoordeel;
      const klasse = _consoleKlasseVoorEindoordeel(eindoordeel);
      const titel = _consoleTitelVoorEindoordeel(eindoordeel, resultaten.length);
      _zetConsoleToestand(klasse, titel,
        `Voor AGB ${agb} · notificatie #${resultaten.length}`);
      // AC-11 — geen bronhouder-toestand meer op statusEl.
      if (statusEl) statusEl.textContent = '';
      // ITEM-0213 AC-1 · AC-6 · AC-7 — werk de waitline-node IN-PLACE bij:
      // spinner-span verdwijnt, tekst gaat naar een bevestigende variant die
      // aangeeft dat de sessie doorloopt. NIET de body opnieuw renderen —
      // _renderLaatsteLuisterResultaat heeft #lst-test-resultaat net gevuld.
      _zetWaitlineNaResultaat(eindoordeel);
    }
  } catch (_) { /* volgende tick pikt hem op */ }
}

// ITEM-0201 — mapping eindoordeel → console-toestand-klasse en -titel.
// Spec-tabel AC-6:
//   GESLAAGD                     → lst-console-ok      · "Geslaagd · notificatie #N"
//   AFGEKEURD / INHOUD_OVERTREDEN → lst-console-mis     · "Afgekeurd — wijkt af van ijkpunt"
//   NIET_ONTVANGEN               → lst-console-mis     · "Niet ontvangen — tijdvenster verstreken"
// Onbekend → mis met de raw eindoordeel-string, zodat een onverwachte
// enum-waarde nog wel als "iets ging mis"-toestand zichtbaar is.
function _consoleKlasseVoorEindoordeel(eindoordeel) {
  if (eindoordeel === 'GESLAAGD') return 'lst-console-ok';
  return 'lst-console-mis';
}
function _consoleTitelVoorEindoordeel(eindoordeel, notifNr) {
  if (eindoordeel === 'GESLAAGD') return `Geslaagd · notificatie #${notifNr}`;
  if (eindoordeel === 'NIET_ONTVANGEN') return 'Niet ontvangen (tijdvenster verstreken)';
  if (eindoordeel === 'AFGEKEURD' || eindoordeel === 'INHOUD_OVERTREDEN') {
    return 'Afgekeurd, wijkt af van ijkpunt';
  }
  return eindoordeel ? String(eindoordeel) : 'Onbekend';
}

// ITEM-0213 — waitline-tekst na een binnenkomend resultaat.
// De console-body wordt EENMALIG gerenderd bij sessiestart
// (_renderConsoleListenBody, r1161). Bij een binnenkomend resultaat vult
// _renderLaatsteLuisterResultaat de #lst-test-resultaat-node ín die body.
// Een re-render van de body zou dat wissen; daarom werken we alleen de
// .lst-console-waitline-node in-place bij. Vervangen we bovendien de volledige
// innerHTML zodat het `<span class="spinner">` daadwerkelijk verdwijnt
// (alleen textContent zetten laat de spinner-span staan en door-animeren).
// De sessie blijft actief; de tekst wijst dat expliciet aan.
function _zetWaitlineNaResultaat(eindoordeel) {
  const bodyEl = $('lst-console-body');
  if (!bodyEl || typeof bodyEl.querySelector !== 'function') return;
  const waitline = bodyEl.querySelector('.lst-console-waitline');
  if (!waitline) return;
  let icoon = '✓';
  let tekst = 'Verwerkt. Stuur gerust een volgende notificatie, of druk op Stop luisteren.';
  if (eindoordeel === 'AFGEKEURD' || eindoordeel === 'INHOUD_OVERTREDEN') {
    icoon = 'ℹ';
    tekst = 'Ontvangen maar afgewezen. Stuur een volgende notificatie, of druk op Stop luisteren.';
  } else if (eindoordeel === 'NIET_ONTVANGEN') {
    icoon = 'ℹ';
    tekst = 'Geen notificatie binnen het tijdvenster ontvangen. De sessie blijft actief; stuur een volgende, of druk op Stop luisteren.';
  } else if (eindoordeel !== 'GESLAAGD' && eindoordeel != null) {
    // Onbekende enum-waarde valt hier — sessie blijft draaien.
    icoon = 'ℹ';
    tekst = 'Notificatie ontvangen. De sessie blijft actief; stuur een volgende, of druk op Stop luisteren.';
  }
  waitline.innerHTML =
    `<span class="lst-waitline-icoon" aria-hidden="true">${esc(icoon)}</span> ${esc(tekst)}`;
}

function _renderLaatsteLuisterResultaat(resultaten) {
  const flow = huidigeFlow();
  if (!flow) return;
  const laatste = resultaten[resultaten.length - 1];
  state.eigenResultaat = laatste;
  // ITEM-0201 AC-4 — bij het eerste luister-resultaat klapt het
  // "Registreer record"-vak automatisch in. Verlaagt visuele ruis; de
  // leverancier kan handmatig heropenen (native <details>-gedrag).
  const registreerVak = $('lst-registreer-vak');
  if (registreerVak) registreerVak.open = false;
  // ITEM-0212 AC-2 — lezen via _getRefCache: als de sleutel niet matcht
  // (bijv. gebruiker wisselde tussen twee poll-tikken van casus/situatie) dan
  // rendert de vergelijker zonder ref-kolom i.p.v. tegen een verkeerde
  // referentie. Vermijd het misleidende conformiteitsoordeel dat de bug van
  // ITEM-0212 opleverde.
  renderBronhouderVergelijker(_getRefCache(), laatste, flow);
}

// ── Eindoordeel-label voor de bronhouder-statusbalk (AC-10) ──────────
// Vertaalt EINDOORDEEL-enum uit bronhouder-runner.js naar leesbare tekst.
function eindoordeelLabel(eindoordeel) {
  switch (eindoordeel) {
    case 'GESLAAGD':          return 'Geslaagd';
    case 'AFGEKEURD':         return 'Afgekeurd';
    case 'NIET_ONTVANGEN':    return 'Niet ontvangen (tijdvenster verstreken)';
    case 'INHOUD_OVERTREDEN': return 'Inhoud overtreden';
    default:                  return eindoordeel ? String(eindoordeel) : 'Onbekend';
  }
}

// ── Referentie-resultaat renderen (tab 1) ────────────────────────────
function stapMetaVoor(stap, flow) {
  const richting = (stap && stap.spoor === 'bronhouder') || (flow && flow.spoor === 'bronhouder')
    ? 'uit' : 'in';
  return richting;
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0205 — KLASSE_VELDSPEC: veldspecificatie per iWlz-klasse
// ───────────────────────────────────────────────────────────────────
// Data-object met per klasse de geordende lijst van attributen. Elke
// entry:
//   naam       — attribuutnaam in spec-camelCase (letterlijk uit
//                iwlz-specs/<productset>/klassen/<Klasse>.md)
//   verplicht  — true bij multipliciteit 1, false bij [0..1]
//   decodeer   — optionele functie(waarde) → decoded label of null
//                (voor codelijst-velden, percentage-velden en LDT_DatumTijd)
//
// Alle veldaantallen zijn geverifieerd tegen de klasse-MD's (frontmatter-
// veld `aantal-attributen`). Volgorde volgt de spec-tabel. De constante
// wordt door renderKlasseVeldTabel gelezen en door ITEM-0206 hergebruikt
// voor de vergelijker-kolom "Voorbeeldrun".
// ═══════════════════════════════════════════════════════════════════

// Decodeer-helpers: waarde → tekst-label voor de grijze "· label"-tekst
// achter de rauwe waarde. Retourneren null bij onbekende input zodat
// renderKlasseVeldTabel de grijze tekst weglaat (negatief geval).
function _decodeerCod163(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD163_ZORGPROFIEL_LABEL, String(val)))
    ? COD163_ZORGPROFIEL_LABEL[String(val)] : null;
}
function _decodeerCod578(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD578_LEVERINGSVORM_LABEL, String(val)))
    ? COD578_LEVERINGSVORM_LABEL[String(val)] : null;
}
function _decodeerCod165(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD165_SOORT_TOEWIJZING_LABEL, String(val)))
    ? COD165_SOORT_TOEWIJZING_LABEL[String(val)] : null;
}
function _decodeerCod260(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD260_JA_NEE_LABEL, String(val)))
    ? COD260_JA_NEE_LABEL[String(val)] : null;
}
function _decodeerCod172(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD172_REDEN_INTREKKING_LABEL, String(val)))
    ? COD172_REDEN_INTREKKING_LABEL[String(val)] : null;
}
function _decodeerCod755(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD755_ETMALEN_LABEL, String(val)))
    ? COD755_ETMALEN_LABEL[String(val)] : null;
}
function _decodeerCod1005(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD1005_REDEN_BEEIND_LABEL, String(val)))
    ? COD1005_REDEN_BEEIND_LABEL[String(val)] : null;
}
function _decodeerCod1006(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD1006_REDEN_UITSTEL_LABEL, String(val)))
    ? COD1006_REDEN_UITSTEL_LABEL[String(val)] : null;
}
function _decodeerCod1007(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD1007_REDEN_AFSTEL_LABEL, String(val)))
    ? COD1007_REDEN_AFSTEL_LABEL[String(val)] : null;
}
function _decodeerCod167(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD167_LEVERINGSSTATUS_LABEL, String(val)))
    ? COD167_LEVERINGSSTATUS_LABEL[String(val)] : null;
}
function _decodeerCod168(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD168_STATUS_CLASSIF_LABEL, String(val)))
    ? COD168_STATUS_CLASSIF_LABEL[String(val)] : null;
}
function _decodeerCod1008(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD1008_EENHEID_LABEL, String(val)))
    ? COD1008_EENHEID_LABEL[String(val)] : null;
}
function _decodeerCod1009(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD1009_FREQUENTIE_LABEL, String(val)))
    ? COD1009_FREQUENTIE_LABEL[String(val)] : null;
}
function _decodeerCod1010(val) {
  return (val != null && Object.prototype.hasOwnProperty.call(COD1010_TOESLAGREDEN_LABEL, String(val)))
    ? COD1010_TOESLAGREDEN_LABEL[String(val)] : null;
}
// Percentage-decoder: rauwe waarde blijft ongewijzigd getoond, decoded
// tekst is "NN,NN%" via _formatPercentageTweeDecimalen. AC-15.
function _decodeerPercentage(val) {
  if (val == null) return null;
  const t = _formatPercentageTweeDecimalen(val);
  return t || null;
}
// LDT_DatumTijd-decoder: rauwe ISO-timestamp blijft ongewijzigd; decoded
// tekst is "5 juli 2026 · 10:30" via _nlDatumTijd. AC-16.
function _decodeerDatumTijd(val) {
  if (!val) return null;
  const t = _nlDatumTijd(val);
  return t || null;
}
// LDT_Datum-decoder: rauwe ISO-datum ("2026-07-05") blijft ongewijzigd;
// decoded tekst is "5 juli 2026" via _nlDatum. AC-16 (dev-iteratie 2):
// vóór deze fix hadden LDT_Datum-velden geen decodeer-koppeling en
// toonde renderKlasseVeldTabel alleen de rauwe ISO-string. Alle LDT_Datum-
// velden in KLASSE_VELDSPEC (Verzoek.verzoekdatum, Bemiddelingspecificatie
// .toewijzingIngangsdatum/toewijzingEinddatum, VerzoekAanbieder
// .toewijzingIngangsdatum/toewijzingEinddatum, Leveringperiode
// .ingangsdatum/sleuteldatum/einddatum, Behandelingperiode.ingangsdatum/
// einddatum, Uitstelperiode.ingangsdatum/einddatum, Afstel.afsteldatum)
// gebruiken deze helper. Datatype-verificatie via grep op
// iwlz-specs/{leveringsregister-1,bemiddelingsregister-1}/elementen/*.md
// (frontmatter `datatype: "[[LDT_Datum]]"`).
function _decodeerDatum(val) {
  if (!val) return null;
  const t = _nlDatum(val);
  return t || null;
}

const KLASSE_VELDSPEC = {
  Bemiddelingspecificatie: [
    { naam: 'bemiddelingspecificatieID', verplicht: true  },
    { naam: 'bemiddelingID',             verplicht: true  },
    { naam: 'leveringsvorm',             verplicht: true,  decodeer: _decodeerCod578 },
    { naam: 'zzpCode',                   verplicht: true,  decodeer: _decodeerCod163 },
    { naam: 'toewijzingIngangsdatum',    verplicht: true,  decodeer: _decodeerDatum },
    { naam: 'instelling',                verplicht: false },
    // uitvoerendZorgkantoor: COD001 bewust NIET gedecodeerd (dynamische
    // UZOVI-lijst; QA-refinement punt 3). Rauwe waarde blijft zichtbaar.
    { naam: 'uitvoerendZorgkantoor',     verplicht: true  },
    { naam: 'vaststellingMoment',        verplicht: true,  decodeer: _decodeerDatumTijd },
    { naam: 'toewijzingEinddatum',       verplicht: false, decodeer: _decodeerDatum },
    { naam: 'percentage',                verplicht: false, decodeer: _decodeerPercentage },
    { naam: 'opname',                    verplicht: false, decodeer: _decodeerCod260 },
    { naam: 'redenIntrekking',           verplicht: false, decodeer: _decodeerCod172 },
    { naam: 'etmalen',                   verplicht: false, decodeer: _decodeerCod755 },
    { naam: 'instellingBestemming',      verplicht: false },
    { naam: 'soortToewijzing',           verplicht: true,  decodeer: _decodeerCod165 },
    { naam: 'pgbPercentage',             verplicht: false, decodeer: _decodeerPercentage },
  ],
  Verzoek: [
    { naam: 'verzoekID',                 verplicht: true  },
    { naam: 'leveringID',                verplicht: true  },
    { naam: 'verzoekdatum',              verplicht: true,  decodeer: _decodeerDatum },
    { naam: 'product',                   verplicht: true,  decodeer: _decodeerCod163 },
    { naam: 'toewijzingSoort',           verplicht: true,  decodeer: _decodeerCod165 },
    { naam: 'leveringsvorm',             verplicht: true,  decodeer: _decodeerCod578 },
    { naam: 'volume',                    verplicht: false },
    { naam: 'eenheid',                   verplicht: false, decodeer: _decodeerCod1008 },
    { naam: 'frequentie',                verplicht: false, decodeer: _decodeerCod1009 },
    { naam: 'doelmatig',                 verplicht: false, decodeer: _decodeerCod260 },
    { naam: 'toeslagreden',              verplicht: false, decodeer: _decodeerCod1010 },
    { naam: 'verantwoord',               verplicht: false, decodeer: _decodeerCod260 },
  ],
  VerzoekAanbieder: [
    { naam: 'verzoekAanbiederID',        verplicht: true  },
    { naam: 'verzoekID',                 verplicht: true  },
    { naam: 'aanbieder',                 verplicht: true  },
    { naam: 'toewijzingIngangsdatum',    verplicht: true,  decodeer: _decodeerDatum },
    { naam: 'toewijzingEinddatum',       verplicht: false, decodeer: _decodeerDatum },
    { naam: 'toewijzingPercentage',      verplicht: true,  decodeer: _decodeerPercentage },
    { naam: 'opname',                    verplicht: false, decodeer: _decodeerCod260 },
    { naam: 'regiehouder',               verplicht: true,  decodeer: _decodeerCod260 },
  ],
  Leveringperiode: [
    { naam: 'leveringperiodeID',         verplicht: true  },
    { naam: 'leveringID',                verplicht: true  },
    { naam: 'ingangsdatum',              verplicht: true,  decodeer: _decodeerDatum },
    { naam: 'vaststellingMoment',        verplicht: true,  decodeer: _decodeerDatumTijd },
    { naam: 'sleuteldatum',              verplicht: false, decodeer: _decodeerDatum },
    { naam: 'einddatum',                 verplicht: false, decodeer: _decodeerDatum },
    { naam: 'beeindigingReden',          verplicht: false, decodeer: _decodeerCod1005 },
    { naam: 'aanbiederBestemming',       verplicht: false },
  ],
  Behandelingperiode: [
    { naam: 'behandelingperiodeID',      verplicht: true  },
    { naam: 'leveringperiodeID',         verplicht: true  },
    { naam: 'ingangsdatum',              verplicht: true,  decodeer: _decodeerDatum },
    { naam: 'einddatum',                 verplicht: false, decodeer: _decodeerDatum },
  ],
  Uitstelperiode: [
    { naam: 'uitstelperiodeID',          verplicht: true  },
    { naam: 'leveringID',                verplicht: true  },
    { naam: 'ingangsdatum',              verplicht: true,  decodeer: _decodeerDatum },
    { naam: 'vaststellingMoment',        verplicht: true,  decodeer: _decodeerDatumTijd },
    { naam: 'reden',                     verplicht: true,  decodeer: _decodeerCod1006 },
    { naam: 'leveringsstatus',           verplicht: true,  decodeer: _decodeerCod167  },
    { naam: 'leveringsstatusClassificatie', verplicht: true, decodeer: _decodeerCod168 },
    { naam: 'einddatum',                 verplicht: false, decodeer: _decodeerDatum },
  ],
  Afstel: [
    { naam: 'afstelID',                  verplicht: true  },
    { naam: 'leveringID',                verplicht: true  },
    { naam: 'afsteldatum',               verplicht: true,  decodeer: _decodeerDatum },
    { naam: 'vaststellingMoment',        verplicht: true,  decodeer: _decodeerDatumTijd },
    { naam: 'reden',                     verplicht: true,  decodeer: _decodeerCod1007 },
    { naam: 'aanbiederBestemming',       verplicht: false },
  ],
};

// ── renderKlasseVeldTabel ────────────────────────────────────────────
// ITEM-0205 AC-11/AC-18/AC-19. Rendert één klasse-blok: klassekop met
// veldaantal + tabel met ALLE velden uit de spec-veldset. Lege waarden
// tonen "—" (met .leeg-klasse); optionele decodeer-functie voegt grijze
// tekst "· <label>" toe naast de rauwe waarde. Verplichte velden krijgen
// een rode "*" achter de naam. Geëxporteerd via _internal zodat ITEM-0206
// deze helper hergebruikt voor de vergelijker-kolom "Voorbeeldrun".
function renderKlasseVeldTabel(klassenaam, record, veldSpec) {
  const spec = Array.isArray(veldSpec) ? veldSpec : (KLASSE_VELDSPEC[klassenaam] || []);
  const rec = record || {};
  const kop = `
    <div class="lst-vb-klasse-kop">${esc(klassenaam)} <span class="n">: ${spec.length} velden</span></div>`;
  const rijen = spec.map((v) => {
    const waarde = rec[v.naam];
    const heeftWaarde = waarde != null && waarde !== '';
    let waardeCel;
    if (heeftWaarde) {
      let waardeHtml = esc(String(waarde));
      if (typeof v.decodeer === 'function') {
        const label = v.decodeer(waarde);
        if (label) {
          waardeHtml += ` <span class="lst-vb-decode">· ${esc(label)}</span>`;
        }
      }
      waardeCel = `<td class="waarde">${waardeHtml}</td>`;
    } else {
      waardeCel = `<td class="waarde leeg">—</td>`;
    }
    const req = v.verplicht ? '<span class="lst-vb-req">*</span>' : '';
    return `<tr><td class="veld">${esc(v.naam)} ${req}</td>${waardeCel}</tr>`;
  }).join('');
  return `${kop}<table class="lst-vb-veld-tabel"><tbody>${rijen}</tbody></table>`;
}

// ── _klasseBlokkenVoorFlowId ─────────────────────────────────────────
// AC-8/AC-10. Bepaalt per SITUATIE_FIXTURE-type de te tonen klasse(n) en
// haalt per klasse het bijbehorende record uit state.data, gefilterd op
// state.gekozenCasus. Retourneert een array van {klasse, record}-paren
// (record kan null zijn — dan toont renderKlasseVeldTabel alle velden
// als "—"). Bij ontbrekende data of casus retourneert een lege array;
// de aanroeper toont dan de "Geen record beschikbaar"-info-tekst.
function _klasseBlokkenVoorFlowId(flowId, data, casus) {
  const spec = SITUATIE_FIXTURE[flowId];
  if (!spec || !data || !casus) return [];
  const collectie = spec.pad.reduce((acc, p) => (acc && acc[p]) || null, data);
  if (!Array.isArray(collectie)) return [];
  const eersteRec = collectie.find((r) =>
    r && r.casus === casus
    && r[spec.keyVeld] != null && r[spec.keyVeld] !== '');
  if (!eersteRec) return [];
  switch (spec.type) {
    case 'toewijzing': {
      return [{ klasse: 'Bemiddelingspecificatie', record: eersteRec }];
    }
    case 'levering': {
      return [{ klasse: 'Leveringperiode', record: eersteRec }];
    }
    case 'behandeling': {
      return [{ klasse: 'Behandelingperiode', record: eersteRec }];
    }
    case 'uitstel': {
      return [{ klasse: 'Uitstelperiode', record: eersteRec }];
    }
    case 'afstel': {
      return [{ klasse: 'Afstel', record: eersteRec }];
    }
    case 'verzoek': {
      // S7-VERZOEK-ZK: rec = Verzoek + alle bijbehorende VerzoekAanbieders
      //                via verzoekID-cross-lookup.
      // S7-VERZOEK / S7-AANMELDEN: rec = VerzoekAanbieder + parent Verzoek
      //                via verzoekID-lookup.
      const collectieNaam = spec.pad[1];
      if (collectieNaam === 'verzoeken') {
        const vas = (data.lr && Array.isArray(data.lr.verzoekAanbieders))
          ? data.lr.verzoekAanbieders.filter((v) => v && v.verzoekID === eersteRec.verzoekID)
          : [];
        const blokken = [{ klasse: 'Verzoek', record: eersteRec }];
        for (const va of vas) {
          blokken.push({ klasse: 'VerzoekAanbieder', record: va });
        }
        return blokken;
      }
      // verzoekAanbieders-pad
      const verzoeken = (data.lr && Array.isArray(data.lr.verzoeken)) ? data.lr.verzoeken : [];
      const parent = verzoeken.find((v) => v && v.verzoekID === eersteRec.verzoekID) || null;
      const blokken = [];
      if (parent) blokken.push({ klasse: 'Verzoek', record: parent });
      blokken.push({ klasse: 'VerzoekAanbieder', record: eersteRec });
      return blokken;
    }
    default:
      return [];
  }
}

// ── _klasseBlokkenUitBronhouderResponse (ITEM-0206 E4) ──────────────
// Extracteert per SITUATIE_FIXTURE.type de klasse-blokken uit een
// bronhouder-raadpleeg-responseData (`stap2.response.responseData`).
// Symmetrisch met `_klasseBlokkenVoorFlowId` (die uit state.data leest),
// maar over de RESPONSE — dus over wat de raadpleging feitelijk heeft
// opgehaald. Retourneert [{klasse, record}, ...]; velden die de spec-
// query NIET selecteert komen als undefined terug (rendert als "—").
//
// Extractie-logica (ITEM-0206 AC-11, projectleider-beslissing A2):
//   • Verzoek-response: root = `responseData.verzoek[0]`. `leveringID`
//     staat GENEST op `verzoek[0].levering[0].leveringID` (of, bij
//     schema-variant, `verzoek[0].levering.leveringID` — beide vormen
//     komen voor) en wordt HIER geëxtraheerd zodat de Verzoek-subtabel
//     de waarde toont i.p.v. "—". VerzoekAanbieder-records komen uit
//     `verzoek[0].verzoekAanbieders[]`; `verzoekID` op VerzoekAanbieder
//     is NIET geselecteerd door QLR-0004-ZK en toont dus legitiem "—".
//   • VerzoekAanbieder-response (QLR-0002-ZA): root =
//     `responseData.verzoekAanbieder[0]`, parent Verzoek nested als
//     `verzoekAanbieder[0].verzoek`.
//   • Overige klassen (leveringperiode/behandelingperiode/uitstelperiode/
//     afstel): root = `responseData.<operatienaam-lowercase>[0]`.
function _klasseBlokkenUitBronhouderResponse(flow, responseData) {
  if (!flow || !responseData || typeof responseData !== 'object') return [];
  const spec = SITUATIE_FIXTURE[flow.id];
  if (!spec) return [];

  // Levering kan array-vorm ("levering: [{...}]") of object-vorm
  // ("levering: {...}") hebben — hangt af van of de spec-query
  // een where-filter gebruikt. Beide vormen accepteren.
  function _leesLeveringID(verzoekRec) {
    if (!verzoekRec) return null;
    const lev = verzoekRec.levering;
    if (Array.isArray(lev)) return (lev[0] && lev[0].leveringID) || null;
    if (lev && typeof lev === 'object') return lev.leveringID || null;
    return null;
  }

  switch (spec.type) {
    case 'verzoek': {
      // Pad A: operatienaam=Verzoek → responseData.verzoek[0] met
      // verzoekAanbieders[] genest (S7-VERZOEK-ZK, S7-VERZOEK single-trigger).
      if (Array.isArray(responseData.verzoek) && responseData.verzoek[0]) {
        const v = responseData.verzoek[0];
        const leveringID = _leesLeveringID(v);
        // Zet leveringID op de Verzoek-record zodat KLASSE_VELDSPEC[Verzoek]
        // hem in de subtabel toont (spec-veld, ophalen uit geneste node).
        const verzoekRec = leveringID != null
          ? Object.assign({}, v, { leveringID })
          : v;
        const blokken = [{ klasse: 'Verzoek', record: verzoekRec }];
        const vas = Array.isArray(v.verzoekAanbieders) ? v.verzoekAanbieders : [];
        for (const va of vas) {
          blokken.push({ klasse: 'VerzoekAanbieder', record: va });
        }
        return blokken;
      }
      // Pad B: operatienaam=VerzoekAanbieder → responseData.verzoekAanbieder[0]
      // met parent verzoek genest (S7-AANMELDEN-VERZOEKAANBIEDER, QLR-0002-ZA).
      if (Array.isArray(responseData.verzoekAanbieder) && responseData.verzoekAanbieder[0]) {
        const va = responseData.verzoekAanbieder[0];
        const blokken = [];
        if (va.verzoek) {
          const v = va.verzoek;
          const leveringID = _leesLeveringID(v);
          const verzoekRec = leveringID != null
            ? Object.assign({}, v, { leveringID })
            : v;
          blokken.push({ klasse: 'Verzoek', record: verzoekRec });
        }
        blokken.push({ klasse: 'VerzoekAanbieder', record: va });
        return blokken;
      }
      return [];
    }
    case 'levering': {
      const arr = responseData.leveringperiode;
      if (Array.isArray(arr) && arr[0]) return [{ klasse: 'Leveringperiode', record: arr[0] }];
      return [];
    }
    case 'behandeling': {
      const arr = responseData.behandelingperiode;
      if (Array.isArray(arr) && arr[0]) return [{ klasse: 'Behandelingperiode', record: arr[0] }];
      return [];
    }
    case 'uitstel': {
      const arr = responseData.uitstelperiode;
      if (Array.isArray(arr) && arr[0]) return [{ klasse: 'Uitstelperiode', record: arr[0] }];
      return [];
    }
    case 'afstel': {
      const arr = responseData.afstel;
      if (Array.isArray(arr) && arr[0]) return [{ klasse: 'Afstel', record: arr[0] }];
      return [];
    }
    case 'toewijzing': {
      const arr = responseData.bemiddelingspecificatie;
      if (Array.isArray(arr) && arr[0]) return [{ klasse: 'Bemiddelingspecificatie', record: arr[0] }];
      return [];
    }
    default:
      return [];
  }
}

// ── _renderKlasseVergelijkerBlok (ITEM-0206 E4) ──────────────────────
// AC-11/AC-12. Rendert één klasse-blok in de vergelijker: twee kolommen
// (Voorbeeldrun links, Jouw software rechts), veld-voor-veld. Bad-klasse
// op de jij-cel wanneer de waardes verschillen of de jij-waarde ontbreekt
// terwijl de ref-waarde bestaat. Beide leeg → neutrale "—"-cel.
function _renderKlasseVergelijkerBlok(klasse, refRecord, eigRecord) {
  const spec = KLASSE_VELDSPEC[klasse] || [];
  const ref = refRecord || {};
  const eig = eigRecord || {};
  const kop = `
    <div class="lst-vb-klasse-kop">${esc(klasse)} <span class="n">: ${spec.length} velden</span></div>`;

  function _celInhoud(waarde, decodeer) {
    const heeftWaarde = waarde != null && waarde !== '';
    if (!heeftWaarde) {
      return { html: `<td class="waarde leeg">—</td>`, leeg: true };
    }
    let waardeHtml = esc(String(waarde));
    if (typeof decodeer === 'function') {
      const label = decodeer(waarde);
      if (label) {
        waardeHtml += ` <span class="lst-vb-decode">· ${esc(label)}</span>`;
      }
    }
    return { html: `<td class="waarde">${waardeHtml}</td>`, leeg: false };
  }

  const rijen = spec.map((v) => {
    const req = v.verplicht ? '<span class="lst-vb-req">*</span>' : '';
    const refCel = _celInhoud(ref[v.naam], v.decodeer);
    const eigCel = _celInhoud(eig[v.naam], v.decodeer);
    // Bad-markering op jij-cel: waarden verschillen (met beide leeg → neutraal),
    // of jij-waarde ontbreekt terwijl ref-waarde bestaat.
    const beideLeeg = refCel.leeg && eigCel.leeg;
    const jijAfwijkend = !beideLeeg
      && (eigCel.leeg || !waardenGelijk(ref[v.naam], eig[v.naam]));
    const eigCelHtml = jijAfwijkend
      ? eigCel.html.replace('<td class="waarde', '<td class="waarde bad')
                   .replace('<td class="waarde leeg', '<td class="waarde leeg bad')
      : eigCel.html;
    return `<tr>
      <td class="veld">${esc(v.naam)} ${req}</td>
      ${refCel.html}
      ${eigCelHtml}
    </tr>`;
  }).join('');

  return `${kop}
    <table class="lst-vb-veld-tabel lst-vb-vergelijker-tabel"><tbody>
      <tr class="lst-vb-vergelijker-koprij">
        <td class="veld"></td>
        <td class="waarde lst-vb-vergelijker-kop-ref"><span class="lst-col-dot"></span> Voorbeeldrun</td>
        <td class="waarde lst-vb-vergelijker-kop-jij"><span class="lst-col-dot"></span> Jouw software</td>
      </tr>
      ${rijen}
    </tbody></table>`;
}

// ── stapHintVoorItem ─────────────────────────────────────────────────
// AC-5. Bouwt de "— hint"-tekst achter de stapnaam. Voor raad-stap:
// queryId + HTTP-status. Voor ack-stap: eventType + afzender→ontvanger.
// Voor toets-stap: "gegevensregels tegen de opgehaalde velden".
function _stapHintVoorItem(it) {
  if (it.kind === 'raad') {
    const stap = it.stap || {};
    const qid = stap.queryId || '';
    const http = (stap.response && typeof stap.response.httpStatus === 'number')
      ? stap.response.httpStatus : null;
    const stukjes = [];
    if (qid) stukjes.push(qid);
    if (http != null) stukjes.push(`HTTP ${http}`);
    return stukjes.join(' · ');
  }
  if (it.kind === 'ack') {
    const ad = it.ackDetail || (it.rec && it.rec.ackDetail) || null;
    const p = (ad && ad.payload) || {};
    const evt = p.eventType || '';
    let route = '';
    if (p.afzenderID || p.ontvangerID) {
      const afz = (p.afzenderIDType && p.afzenderID)
        ? `${p.afzenderIDType} ${p.afzenderID}` : (p.afzenderID || '');
      const ont = (p.ontvangerIDType && p.ontvangerID)
        ? `${p.ontvangerIDType} ${p.ontvangerID}` : (p.ontvangerID || '');
      if (afz && ont) route = `afzender ${afz} → ontvanger ${ont}`;
    }
    return [evt, route].filter(Boolean).join(', ');
  }
  if (it.kind === 'toets') {
    return 'gegevensregels tegen de opgehaalde velden';
  }
  return '';
}

// ── stapNaamVoorReferentieItem ───────────────────────────────────────
// Voorbeeldrun-eigen stapnaam (kort). Voor raad: "Raadpleging <register>".
// Voor ack: notifLabelVoorEventType. Voor toets: stap.naam of "Response-toets".
function _stapNaamVoorRefItem(it) {
  if (it.kind === 'ack') {
    const ad = it.ackDetail || (it.rec && it.rec.ackDetail) || null;
    const evt = ad && ad.payload && ad.payload.eventType;
    return notifLabelVoorEventType(evt);
  }
  if (it.kind === 'toets') {
    return (it.stap && it.stap.naam) || 'Response-toets';
  }
  const stap = it.stap || {};
  if (api().queryLabel && stap.queryId) return api().queryLabel(stap.queryId);
  return stap.queryId || stap.naam || 'Raadpleging';
}

// ── Toets-uitkomsten renderen (AC-6) ─────────────────────────────────
// Leest de toets-status uit stap.status (RESPONSE_GELDIG / RESPONSE_ONGELDIG)
// en de per-regel-uitkomsten uit stap.regelResultaten indien beschikbaar
// (bronhouder-runner-shape). Bij afwezige regelResultaten toont het blok
// alleen de overall status, wat consistent is met stap.errors[] semantiek.
function _renderToetsUitkomsten(stap) {
  if (!stap) return '';
  const regels = Array.isArray(stap.regelResultaten) ? stap.regelResultaten : [];
  if (regels.length === 0) {
    const status = stap.status;
    if (status === 'response_geldig') {
      return `<div class="lst-vb-leeg-info">Response voldoet aan de spec-veldset en record-correlatie.</div>`;
    }
    if (status === 'response_ongeldig') {
      const errs = Array.isArray(stap.errors) ? stap.errors : [];
      const errLijst = errs.length > 0
        ? errs.map((e) => `<div class="lst-vb-leeg-info" style="color:var(--status-fout)">${esc(e)}</div>`).join('')
        : '';
      return `<div class="lst-vb-leeg-info" style="color:var(--status-fout)">Response-toets ongeldig${stap.reden ? ': ' + esc(stap.reden) : ''}.</div>${errLijst}`;
    }
    return `<div class="lst-vb-leeg-info">(toets nog niet uitgevoerd)</div>`;
  }
  const rijen = regels.map((r) => {
    const code = (r && r.code) || '';
    const omschr = (r && r.omschrijving) || '';
    const uitkomst = (r && r.uitkomst) || '';
    const klasse = uitkomst === 'geldig' ? 'ok' : 'fout';
    const teken = uitkomst === 'geldig' ? '✓' : '✗';
    const label = code + (omschr ? ` (${omschr})` : '');
    return `<tr><td class="regel">${esc(label)}</td><td class="uitkomst ${klasse}">${teken} ${esc(uitkomst)}</td></tr>`;
  }).join('');
  return `<table class="lst-vb-regel-tabel"><tbody>${rijen}</tbody></table>`;
}

// ITEM-0208 — Master-detail-layout hersteld op de Voorbeeldrun-tab.
// Vervangt de lineaire stap-blokken uit ITEM-0205 (regressie) door de
// oorspronkelijke twee-koloms-indeling: links een navigatie-rij per stap
// (renderNavRow), rechts één actief detailpaneel per stap (renderDetail-
// Pane) met alle technische secties (adres, token, headers, query,
// variabelen, response). De eerste stap is standaard actief.
//
// Boven de zes technische secties toont renderRaadDetailPane bovendien
// de gedecodeerde klasse-veldtabel uit ITEM-0205 (via
// _klasseBlokkenUitBronhouderResponse + renderKlasseVeldTabel), zodat
// zowel de functionele als de technische informatie zichtbaar blijft.
//
// De stapItems-logica (bronhouder single-trigger, afnemer single/multi-
// trigger) blijft identiek aan ITEM-0165/0171/0173.
function renderReferentieResultaat(json, flow) {
  const el = $('lst-ref-resultaat');
  if (!el) return;
  const rec = eersteResultaatRecord(json);
  const stappen = Array.isArray(rec && rec.stappen) ? rec.stappen : [];
  const heeftAck = !!(rec && rec.ackStatus != null);
  const acks = Array.isArray(rec && rec.acks) ? rec.acks : [];
  const isMultiTrigger = acks.length > 1;
  const isBronhouder = !!(flow && flow.spoor === 'bronhouder');
  const stapItems = [];
  if (isBronhouder && !isMultiTrigger) {
    if (stappen.length > 0) {
      const s0 = stappen[0];
      const ackDetail = {
        payload:     s0.ontvangenPayload || null,
        headers:     s0.headers || null,
        httpStatus:  s0.status === 'ontvangen_geldig' ? 200 : null,
        adresRecord: null,
        tokenBody:   null,
        tokenUrl:    null,
        pepUrl:      null,
        response:    null,
      };
      stapItems.push({ kind: 'ack', rec, flow, ackDetail });
    }
    for (let i = 1; i < stappen.length; i++) {
      if (i === 2) {
        stapItems.push({ kind: 'toets', stap: stappen[i], index: i, flow });
      } else {
        stapItems.push({ kind: 'raad', stap: stappen[i], index: i, flow });
      }
    }
  } else if (isMultiTrigger) {
    for (let i = 0; i < acks.length; i++) {
      const ackDetail = (acks[i] && acks[i].ackDetail) || null;
      stapItems.push({ kind: 'ack', rec, flow, ackDetail });
      stappen.forEach((s, idx) => {
        if (s && s.atoomIdx === i) {
          stapItems.push({ kind: 'raad', stap: s, index: idx, flow });
        }
      });
    }
  } else {
    if (heeftAck) {
      const ackDetail = (rec && rec.ackDetail) || null;
      stapItems.push({ kind: 'ack', rec, flow, ackDetail });
    }
    stappen.forEach((s, i) => stapItems.push({ kind: 'raad', stap: s, index: i, flow }));
  }

  const marker = '<span class="lst-ref-marker">Gesimuleerd referentieverkeer (sandbox)</span>';
  const kop = `
    <div class="lst-sit-head">
      <h3 class="lst-sit-title">${esc(situatieNaam(flow))}</h3>
    </div>
    <p class="lst-sit-sub">Zo verloopt deze situatie met de referentie-software.</p>`;

  let body;
  if (stapItems.length === 0) {
    body = '<div class="text-muted" style="font-size:.85rem">Geen stappen (ack-only).</div>';
  } else {
    const navHtml = stapItems.map((it, idx) => renderNavRow(it, idx + 1)).join('');
    const paneHtml = stapItems.map((it, idx) => renderDetailPane(it, idx + 1)).join('');
    body = `
      <div class="lst-md">
        <div class="lst-md-nav" role="tablist" aria-label="Stappen">
          <div class="lst-md-nav-kop">Stappen</div>
          ${navHtml}
        </div>
        <div class="lst-md-detail" data-lst-md-detail tabindex="0">
          ${paneHtml}
        </div>
      </div>`;
  }

  el.innerHTML = marker + kop + body;
  if (stapItems.length > 0) bindMasterDetail(el);
}

// ITEM-0171 AC 4/5 — Notificatie-navrow leest `it.ackDetail` (direct op
// het stap-item, per atoom bij multi-trigger) en gebruikt de labelmap
// voor de koptekst. Bij multi-trigger toont elke ack-navrow zijn eigen
// eventType als sub-tekst; single-trigger blijft functioneel gelijk aan
// het pre-ticket gedrag (zelfde eventType, zelfde koptekst-fallback).
function stapNaamVoorItem(it) {
  if (it.kind === 'ack') {
    const ad = it.ackDetail || (it.rec && it.rec.ackDetail) || null;
    const evt = ad && ad.payload && ad.payload.eventType;
    return notifLabelVoorEventType(evt);
  }
  if (it.kind === 'toets') {
    // ITEM-0173 Fase 2c AC 2c.5 — de Response-toets-stap heeft geen queryId;
    // toon `stap.naam` (bronhouder-runner zet 'Response-toets (spec-veldset +
    // record-correlatie)' op r704) met defensieve fallback op 'Response-toets'.
    return (it.stap && it.stap.naam) || 'Response-toets';
  }
  const stap = it.stap;
  // ITEM-0173 AC 2b.4 — bij ontbrekend queryId (bronhouder-runner stap 3
  // "Response-toets ...") niet naar hardcoded 'Raadpleging'-fallback, maar
  // eerst naar `stap.naam` van het runner-record. Volgorde: queryId (via
  // queryLabel-map) → naam → 'Raadpleging'.
  if (api().queryLabel && stap.queryId) return api().queryLabel(stap.queryId);
  return stap.queryId || stap.naam || 'Raadpleging';
}

function stapSubVoorItem(it) {
  if (it.kind === 'ack') {
    // Neem het eventType uit de payload zodat de sub-tekst een echt spec-
    // veld is (bijv. NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER).
    const ad = it.ackDetail || (it.rec && it.rec.ackDetail) || null;
    return (ad && ad.payload && ad.payload.eventType) ? ad.payload.eventType : '';
  }
  if (it.kind === 'toets') {
    // Toets-stap heeft geen queryId; toon een korte sub-omschrijving.
    return 'spec-veldset + record-correlatie';
  }
  return it.stap.queryId || '';
}

function stapStatusVoorItem(it) {
  if (it.kind === 'ack') {
    const ad = it.ackDetail || (it.rec && it.rec.ackDetail) || null;
    const http = ad && ad.httpStatus;
    return typeof http === 'number' ? http : null;
  }
  if (it.kind === 'toets') {
    // ITEM-0173 Fase 2c AC 2c.5 — toets-stap heeft geen HTTP-status maar een
    // domein-status. Retourneer een korte string die `renderNavRow` naar een
    // eigen tekst-badge vertaalt. Enum-waarden komen uit STAP_STATUS in
    // bronhouder-runner.js (RESPONSE_GELDIG='response_geldig',
    // RESPONSE_ONGELDIG='response_ongeldig').
    const s = it.stap && it.stap.status;
    if (s === 'response_geldig')   return 'geslaagd';
    if (s === 'response_ongeldig') return 'ongeldig';
    return null;
  }
  const http = it.stap && it.stap.response && it.stap.response.httpStatus;
  return typeof http === 'number' ? http : null;
}

function stapRichtingVoorItem(it) {
  if (it.kind === 'ack') {
    // ITEM-0173 AC 2b.8 — bronhouder-notificatie is UITGAAND vanuit
    // sandbox-perspectief (de sandbox simuleert de aanbieder die de
    // notificatie verstuurt). Voor afnemer-flows blijft de notificatie
    // INKOMEND (sandbox stuurt naar zelf-gespeelde ontvanger, die
    // ontvangt).
    return (it.flow && it.flow.spoor === 'bronhouder') ? 'uit' : 'in';
  }
  if (it.kind === 'toets') {
    // Toets = intern proces zonder externe partij; bewust dezelfde richting
    // als een raadpleeg-stap ('uit') zodat de navigatiebol-styling consistent
    // blijft met de rest van de bronhouder-referentie.
    return stapMetaVoor(it.stap, it.flow);
  }
  return stapMetaVoor(it.stap, it.flow);
}

function renderNavRow(it, nr) {
  const naam = stapNaamVoorItem(it);
  const sub  = stapSubVoorItem(it);
  const http = stapStatusVoorItem(it);
  const rich = stapRichtingVoorItem(it);
  let statHtml = '';
  if (http === 200) {
    statHtml = `<span class="lst-md-stat ok">✓ ${esc(http)}</span>`;
  } else if (typeof http === 'number') {
    statHtml = `<span class="lst-md-stat fout">✗ ${esc(http)}</span>`;
  } else if (http === 'geslaagd') {
    // ITEM-0173 Fase 2c AC 2c.5 — tekstbadge voor de Response-toets-stap. Deze
    // stap heeft geen HTTP-status; badge maakt de uitkomst leesbaar zonder
    // HTTP-kennis. Zelfde CSS-klasse als de HTTP-badge voor visuele
    // consistentie.
    statHtml = '<span class="lst-md-stat ok">✓ geslaagd</span>';
  } else if (http === 'ongeldig') {
    statHtml = '<span class="lst-md-stat fout">✗ ongeldig</span>';
  } else {
    statHtml = '<span class="lst-md-stat">—</span>';
  }
  return `
    <button type="button" class="lst-md-navrow${nr === 1 ? ' actief' : ''}" data-lst-md-step="${nr}" aria-selected="${nr === 1 ? 'true' : 'false'}">
      <span class="lst-md-bol lst-md-bol-${rich}">${nr}</span>
      <span class="lst-md-txt">
        <span class="lst-md-nm">${esc(naam)}</span>
        <span class="lst-md-sub">${esc(sub)}</span>
      </span>
      ${statHtml}
    </button>`;
}

function renderDetailPane(it, nr) {
  if (it.kind === 'ack') return renderAckDetailPane(it.rec, it.flow, nr, it.ackDetail || null);
  if (it.kind === 'toets') return renderToetsDetailPane(it.stap, it.flow, nr);
  return renderRaadDetailPane(it.stap, it.flow, nr);
}

function bindMasterDetail(root) {
  const navrows = root.querySelectorAll('.lst-md-navrow');
  const panes = root.querySelectorAll('.lst-md-detailpane');
  const detailKolom = root.querySelector('.lst-md-detail');
  navrows.forEach((row) => {
    row.addEventListener('click', () => {
      const nr = row.getAttribute('data-lst-md-step');
      navrows.forEach((r) => {
        r.classList.remove('actief');
        r.setAttribute('aria-selected', 'false');
      });
      row.classList.add('actief');
      row.setAttribute('aria-selected', 'true');
      panes.forEach((p) => {
        const paneNr = p.getAttribute('data-lst-md-pane');
        p.classList.toggle('actief', paneNr === nr);
      });
      if (detailKolom) detailKolom.scrollTop = 0;
    });
  });
  // Toon-ruwe-token knoppen
  root.querySelectorAll('[data-lst-md-token-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = root.querySelector(`[data-lst-md-token-code="${btn.getAttribute('data-lst-md-token-toggle')}"]`);
      if (!target) return;
      if (target.hasAttribute('hidden')) {
        target.removeAttribute('hidden');
        btn.textContent = 'Verberg token ▴';
      } else {
        target.setAttribute('hidden', '');
        btn.textContent = 'Toon ruwe token (JWT-string) ▾';
      }
    });
  });
  // Kopieer-knoppen: kopieer de textContent van het gekoppelde element.
  root.querySelectorAll('[data-lst-md-kopieer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = root.querySelector(`[data-lst-md-kopieer-bron="${btn.getAttribute('data-lst-md-kopieer')}"]`);
      if (!target) return;
      const tekst = (target.textContent || '').trim();
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(tekst).catch(() => {});
      }
      const oud = btn.textContent;
      btn.textContent = '✓ gekopieerd';
      setTimeout(() => { btn.textContent = oud; }, 1200);
    });
  });
}

// ── Detail-paneel: notificatiestap ─────────────────────────────────
// ITEM-0171 AC 4/5 — `ackDetailOverride` laat de multi-trigger-tak de
// `ackDetail` van het specifieke atoom doorgeven (`rec.acks[i].ackDetail`)
// zonder de bestaande single-trigger-signature te breken. Bij afwezige
// override valt de functie terug op `rec.ackDetail` (single-trigger of
// legacy). De `<h4>` toont het labelmap-label voor het eventType.
function renderAckDetailPane(rec, flow, nr, ackDetailOverride) {
  const d = ackDetailOverride || (rec && rec.ackDetail) || {};
  const http = typeof d.httpStatus === 'number' ? d.httpStatus : null;
  const label = notifLabelVoorEventType(d.payload && d.payload.eventType);
  const foutBlok = renderFoutBlok(http);
  const adresSectie = renderAdresSectie('ack', d.adresRecord || null, d.tokenUrl || null, d.pepUrl || null, null);
  const tokenSectie = renderTokenSectie('ack', d.tokenBody || null, null, `ack-${nr}`);
  const headersSectie = renderHeadersSectie(d.headers || null, 'ack');
  const notifSectie = renderVerzondenNotificatieSectie(d.payload || null, `ack-notif-${nr}`);
  const responseSectie = renderResponseSectie(http, d.response == null ? null : d.response, `ack-resp-${nr}`);
  // ITEM-0173 AC 2b.7 — spoor-bewuste richting-tekst. Bronhouder-flow =
  // sandbox simuleert de aanbieder die verstuurt; sandbox ontvangt en
  // bevestigt. Afnemer-flow = sandbox verstuurt naar zelf-gespeelde
  // ontvanger; aanbieder bevestigt.
  const isBronhouder = !!(flow && flow.spoor === 'bronhouder');
  const richtingTekst = isBronhouder
    ? 'De sandbox simuleert de aanbieder/bronhouder die de notificatie verstuurt; de sandbox ontvangt en bevestigt de notificatie met HTTP 200.'
    : 'De sandbox stuurt de notificatie naar de zelf-gespeelde ontvanger; de aanbieder hoort deze te bevestigen met HTTP 200.';
  // ITEM-0173 QA dev-note — de detail-kop-bol is óók spoor-bewust
  // (bronhouder = uit, afnemer = in), consistent met de navigatieball-
  // richting in stapRichtingVoorItem (AC 2b.8).
  const bolKlasse = isBronhouder ? 'lst-md-bol-uit' : 'lst-md-bol-in';
  return `
    <div class="lst-md-detailpane${nr === 1 ? ' actief' : ''}" data-lst-md-pane="${nr}">
      <div class="lst-md-detail-kop">
        <span class="lst-md-bol ${bolKlasse}" style="width:1.5rem;height:1.5rem">${nr}</span>
        <h4>${esc(label)}</h4>
      </div>
      <p class="lst-md-detail-richting">${esc(richtingTekst)}</p>
      ${foutBlok}
      ${adresSectie}
      ${tokenSectie}
      ${headersSectie}
      ${notifSectie}
      ${responseSectie}
    </div>`;
}

// ── Detail-paneel: raadpleegstap ────────────────────────────────────
function renderRaadDetailPane(stap, flow, nr) {
  // ITEM-0173 AC 2b.4 — bij ontbrekend queryId (bronhouder-runner stap 3
  // "Response-toets ...") niet naar 'Raadpleging'-fallback, maar eerst
  // naar `stap.naam`. Volgorde: queryLabel(queryId) → queryId → naam →
  // 'Raadpleging'.
  let label;
  if (api().queryLabel && stap.queryId) {
    label = api().queryLabel(stap.queryId);
  } else {
    label = stap.queryId || stap.naam || 'Raadpleging';
  }
  const req = stap.request || {};
  const resp = stap.response || {};
  const http = typeof resp.httpStatus === 'number' ? resp.httpStatus : null;
  const foutBlok = renderFoutBlok(http);
  // ITEM-0208 — Klasse-veldtabel-sectie bovenin (was uit ITEM-0205
  // lineaire render). Extractie via _klasseBlokkenUitBronhouderResponse
  // op de response-data van deze raadpleeg-stap; per klasse rendert
  // renderKlasseVeldTabel de volledige spec-veldset met decodering
  // (COD163, COD578, NL-datums, "—" bij lege velden). Zonder afleidbaar
  // klasse-record wordt de sectie weggelaten (AC-5) en blijven de zes
  // technische secties gewoon staan.
  const klasseBlokken = _klasseBlokkenUitBronhouderResponse(flow, resp.responseData || null);
  const klasseSectie = klasseBlokken.length > 0
    ? `
    <div class="lst-md-sectie">
      <div class="lst-md-sectie-kop">Klasse-veldset (gedecodeerd)</div>
      <div class="lst-md-sectie-body">
        ${klasseBlokken.map((b) =>
          renderKlasseVeldTabel(b.klasse, b.record, KLASSE_VELDSPEC[b.klasse])
        ).join('')}
      </div>
    </div>`
    : '';
  // ITEM-0166 correctie 1 — De master-detail toont PEP-endpoint en
  // Resource-endpoint als twee VERSCHILLENDE waarden. `req.url` is het
  // feitelijke POST-doel (= PEP-URL), dus mag NIET als resource-URL
  // worden getoond (dat gaf twee identieke rijen). De runner zet
  // `req.resourceUrl` op de spec-conforme audience-URL (RFC0014 §4.1.3);
  // die tonen we hier als Resource-endpoint.
  const adresSectie = renderAdresSectie('raad', req.adresRecord || null, req.tokenUrl || null, req.pepUrl || null, req.resourceUrl || null);
  const tokenSectie = renderTokenSectie('raad', stap.tokenBody || null, stap.tokenMeta || null, `raad-${nr}`);
  const headersSectie = renderHeadersSectie(req.headers || null, 'raad');
  const querySectie = renderQuerySectie(req.query || '', `raad-query-${nr}`);
  const varsSectie = renderVariabelenSectie(req.variables == null ? null : req.variables, `raad-vars-${nr}`);
  const responseSectie = renderResponseSectie(http, resp.responseData == null ? null : resp.responseData, `raad-resp-${nr}`);
  const richtingTekst = 'Jouw software → sandbox: de aanbieder raadpleegt het register om zijn eigen registratie op te halen.';
  return `
    <div class="lst-md-detailpane" data-lst-md-pane="${nr}">
      <div class="lst-md-detail-kop">
        <span class="lst-md-bol lst-md-bol-uit" style="width:1.5rem;height:1.5rem">${nr}</span>
        <h4>${esc(label)}</h4>
        <span class="lst-md-qid">${esc(stap.queryId || '')}</span>
      </div>
      <p class="lst-md-detail-richting">${esc(richtingTekst)}</p>
      ${foutBlok}
      ${klasseSectie}
      ${adresSectie}
      ${tokenSectie}
      ${headersSectie}
      ${querySectie}
      ${varsSectie}
      ${responseSectie}
    </div>`;
}

// ── Detail-paneel: response-toetsstap (ITEM-0173 Fase 2c AC 2c.5) ────
// De bronhouder-runner stopt na de raadpleging (stap 2) niet: hij toetst
// de response ook nog op spec-veldset + record-correlatie. Die toets is
// een intern proces, geen HTTP-call. `renderRaadDetailPane` verwacht een
// `stap.response.httpStatus` en zou zonder die shape via `renderFoutBlok
// (null)` "Afleverfout: geen antwoord ontvangen" tonen — misleidend voor
// de leverancier. Deze renderer toont alleen de status-gedreven uitkomst:
// bij `RESPONSE_GELDIG` een groene "geslaagd"-sectie met korte omschrijving,
// bij `RESPONSE_ONGELDIG` de reden/errors.
//
// Deze renderer heeft GEEN adres-, token-, headers-, query-, variabelen-
// of response-sectie omdat er geen externe partij bij een toets betrokken
// is; alle informatie zit al in stap 2 (raadpleging).
function renderToetsDetailPane(stap, flow, nr) {
  const label = (stap && stap.naam) || 'Response-toets';
  const status = stap && stap.status;
  let uitkomstHtml;
  if (status === 'response_geldig') {
    uitkomstHtml = `
      <div class="lst-md-sectie">
        <div class="lst-md-sectie-kop">Response-toets geslaagd</div>
        <div class="lst-md-sectie-body">
          <p style="margin:0;font-size:.88rem;color:var(--status-gelukt)">
            Response voldoet aan de spec-veldset en de record-correlatie:
            elk verplicht veld is aanwezig en de teruggegeven record-ID
            komt overeen met de ID uit de trigger-payload.
          </p>
        </div>
      </div>`;
  } else if (status === 'response_ongeldig') {
    const reden = stap && stap.reden;
    const errors = Array.isArray(stap && stap.errors) ? stap.errors : [];
    const errList = errors.length > 0
      ? `<ul style="margin:.4rem 0 0 1rem;padding:0;font-size:.85rem">${errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul>`
      : '';
    const redenBlok = reden
      ? `<p style="margin:0;font-size:.88rem;color:var(--status-fout)">${esc(reden)}</p>`
      : '';
    uitkomstHtml = `
      <div class="lst-md-sectie">
        <div class="lst-md-sectie-kop">Response-toets ongeldig</div>
        <div class="lst-md-sectie-body">
          ${redenBlok}
          ${errList}
        </div>
      </div>`;
  } else {
    uitkomstHtml = `
      <div class="lst-md-sectie">
        <div class="lst-md-sectie-kop">Response-toets</div>
        <div class="lst-md-sectie-body">
          <div class="text-muted" style="font-size:.85rem">(toets nog niet uitgevoerd)</div>
        </div>
      </div>`;
  }
  const richtingTekst = 'Interne stap in de sandbox: de referentie toetst of de zelf-gespeelde LR-response aan de spec-veldset voldoet en of de record-correlatie klopt.';
  return `
    <div class="lst-md-detailpane" data-lst-md-pane="${nr}">
      <div class="lst-md-detail-kop">
        <span class="lst-md-bol lst-md-bol-uit" style="width:1.5rem;height:1.5rem">${nr}</span>
        <h4>${esc(label)}</h4>
      </div>
      <p class="lst-md-detail-richting">${esc(richtingTekst)}</p>
      ${uitkomstHtml}
    </div>`;
}

// ── Sectie-renderers ────────────────────────────────────────────────
function renderAdresSectie(kind, adresRecord, tokenUrl, pepUrl, resourceUrl) {
  const rec = adresRecord || {};
  const gd  = rec.gegevensdienstId || '(niet beschikbaar)';
  const wg  = rec.weergavenaam     || '(niet beschikbaar)';
  const de  = rec.description      || '(niet beschikbaar)';
  const sr  = rec.systeemrolcode   || '(niet beschikbaar)';
  const tu  = tokenUrl             || '(niet beschikbaar)';
  const pu  = pepUrl               || '(niet beschikbaar)';
  // Voor de notificatiestap heeft de trigger geen aparte resource-URL naast
  // het notificatie-endpoint; toon dan het notificatieEndpoint als
  // resource-endpoint zodat de leverancier ziet waar de sandbox naartoe
  // POST'ed.
  const ru = resourceUrl
    || (rec && rec.notificatieEndpoint)
    || '(niet beschikbaar)';
  return `
    <div class="lst-md-sectie">
      <div class="lst-md-sectie-kop">Adres (adresboek-record)</div>
      <div class="lst-md-sectie-body">
        <div class="lst-md-kv"><span class="k">gegevensdienstId</span><span class="v">${esc(gd)}</span></div>
        <div class="lst-md-kv"><span class="k">weergavenaam</span><span class="v">${esc(wg)}</span></div>
        <div class="lst-md-kv"><span class="k">description</span><span class="v">${esc(de)}</span></div>
        <div class="lst-md-kv"><span class="k">systeemrolcode</span><span class="v">${esc(sr)}</span></div>
        <div class="lst-md-kv"><span class="k">Token-endpoint (autorisatieserver)</span><span class="v">${esc(tu)}</span></div>
        <div class="lst-md-kv"><span class="k">PEP-endpoint (authorization)</span><span class="v">${esc(pu)}</span></div>
        <div class="lst-md-kv"><span class="k">Resource-endpoint</span><span class="v">${esc(ru)}</span></div>
      </div>
    </div>`;
}

function renderTokenSectie(kind, tokenBody, tokenMeta, id) {
  // Decodeer met de bestaande decodeJwt-helper. Faalt de decode, dan is de
  // fallback tokenMeta (afgeleide claims) leidend.
  let decoded = null;
  const decodeer = (typeof window !== 'undefined' && typeof window.decodeJwt === 'function')
    ? window.decodeJwt
    : (typeof decodeJwt === 'function' ? decodeJwt : null);
  if (tokenBody && decodeer) {
    try { decoded = decodeer(tokenBody); } catch { decoded = null; }
  }
  // Geen token: eerlijke tekst, geen knoppen.
  if (!tokenBody || !decoded) {
    if (kind === 'ack') {
      // Notificatiestap zonder token = PEP-uit (direct-modus).
      return `
        <div class="lst-md-sectie">
          <div class="lst-md-sectie-kop">Token (OAuth 2.0 client-credentials)</div>
          <div class="lst-md-sectie-body">
            <div class="text-muted" style="font-size:.82rem">Geen token, notificatie direct gepost, zonder PEP.</div>
          </div>
        </div>`;
    }
    // Raadpleegstap zonder decodeerbare token: toon fallback uit tokenMeta.
    return renderTokenSectieFallback(tokenMeta);
  }
  // Beide aanwezig — toon Header, Payload en Samenvatting via decodeJwt.
  const header  = decoded.header  || {};
  const payload = decoded.payload || {};
  const alg     = header.alg || (tokenMeta && tokenMeta.alg) || '—';
  const kopBadge = ' <span class="lst-md-sandbox-badge">sandbox-token</span>';
  const rijen = tokenSamvatRijen(header, payload);
  return `
    <div class="lst-md-sectie">
      <div class="lst-md-sectie-kop">Token (OAuth 2.0 client-credentials)${kopBadge}
        <button type="button" class="lst-md-kopi" data-lst-md-kopieer="${esc(id)}">kopieer token</button>
      </div>
      <div class="lst-md-sectie-body">
        <div class="lst-md-subkop">Header</div>
        <pre class="lst-md-pre">${esc(JSON.stringify(header, null, 2))}</pre>
        <div class="lst-md-subkop">Payload · alle claims</div>
        <pre class="lst-md-pre">${esc(JSON.stringify(payload, null, 2))}</pre>
        <div class="lst-md-subkop">Samenvatting</div>
        <div class="lst-md-samvat">${rijen}</div>
        <button type="button" class="lst-md-toon-token" data-lst-md-token-toggle="${esc(id)}">Toon ruwe token (JWT-string) ▾</button>
        <pre class="lst-md-token-code" data-lst-md-token-code="${esc(id)}" data-lst-md-kopieer-bron="${esc(id)}" hidden>${esc(tokenBody)}</pre>
      </div>
    </div>`;
}

function renderTokenSectieFallback(tokenMeta) {
  if (!tokenMeta || typeof tokenMeta !== 'object') {
    return `
      <div class="lst-md-sectie">
        <div class="lst-md-sectie-kop">Token (OAuth 2.0 client-credentials)</div>
        <div class="lst-md-sectie-body">
          <div class="text-muted" style="font-size:.82rem">(token niet beschikbaar)</div>
        </div>
      </div>`;
  }
  // Toon een op-afgeleide-basis token-sectie (fallback wanneer tokenBody
  // ontbreekt of niet gedecodeerd kon worden).
  const header  = { alg: tokenMeta.alg || 'RS256', typ: 'JWT', kid: tokenMeta.kid || 'nid-sandbox' };
  const payload = {
    iss:   tokenMeta.iss   || null,
    sub:   tokenMeta.sub   || null,
    aud:   tokenMeta.audience || null,
    scope: tokenMeta.scope || null,
    iat:   tokenMeta.iat   || null,
    exp:   tokenMeta.exp   || null,
  };
  const rijen = tokenSamvatRijen(header, payload);
  return `
    <div class="lst-md-sectie">
      <div class="lst-md-sectie-kop">Token (OAuth 2.0 client-credentials)</div>
      <div class="lst-md-sectie-body">
        <div class="lst-md-subkop">Header</div>
        <pre class="lst-md-pre">${esc(JSON.stringify(header, null, 2))}</pre>
        <div class="lst-md-subkop">Payload · alle claims</div>
        <pre class="lst-md-pre">${esc(JSON.stringify(payload, null, 2))}</pre>
        <div class="lst-md-subkop">Samenvatting</div>
        <div class="lst-md-samvat">${rijen}</div>
      </div>
    </div>`;
}

function tokenSamvatRijen(header, payload) {
  const h = header || {};
  const p = payload || {};
  const rolOfSub = (p.rol && String(p.rol).trim() !== '') ? p.rol : (p.sub || '—');
  const iatTekst = formatteerUnixTs(p.iat);
  const expInfo  = formatteerExpMetBadge(p.exp);
  const alg      = h.alg || '—';
  return `
    <div class="k">rol / sub</div><div class="v">${esc(rolOfSub)}</div>
    <div class="k">uitgegeven (iat)</div><div class="v">${esc(iatTekst)}</div>
    <div class="k">verloopt (exp)</div><div class="v">${expInfo}</div>
    <div class="k">algoritme</div><div class="v">${esc(alg)}</div>`;
}

function formatteerUnixTs(ts) {
  if (ts == null) return '—';
  const helper = (typeof window !== 'undefined' && typeof window.formatDatum === 'function')
    ? window.formatDatum
    : (typeof formatDatum === 'function' ? formatDatum : null);
  if (helper) return helper(ts);
  try {
    return new Date(typeof ts === 'number' ? ts * 1000 : ts).toISOString();
  } catch { return '—'; }
}

function formatteerExpMetBadge(exp) {
  if (exp == null) return '—';
  const tekst = formatteerUnixTs(exp);
  const nu = Math.floor(Date.now() / 1000);
  const expSec = typeof exp === 'number' ? exp : Math.floor(new Date(exp).getTime() / 1000);
  const verlopen = expSec && expSec < nu;
  const badge = verlopen
    ? '<span class="lst-md-badge fout">verlopen</span>'
    : '<span class="lst-md-badge ok">geldig</span>';
  return `${esc(tekst)} ${badge}`;
}

function renderHeadersSectie(headers, kind) {
  if (!headers || typeof headers !== 'object' || Object.keys(headers).length === 0) {
    if (kind === 'ack') {
      return `
        <div class="lst-md-sectie">
          <div class="lst-md-sectie-kop">Headers (volledig)</div>
          <div class="lst-md-sectie-body">
            <div class="text-muted" style="font-size:.82rem">Geen headers vastgelegd, notificatie direct gepost, zonder PEP.</div>
          </div>
        </div>`;
    }
    return `
      <div class="lst-md-sectie">
        <div class="lst-md-sectie-kop">Headers (volledig)</div>
        <div class="lst-md-sectie-body">
          <div class="text-muted" style="font-size:.82rem">(headers niet beschikbaar)</div>
        </div>
      </div>`;
  }
  // Sorteer op een leesbare volgorde: Authorization, Content-Type, X-B3-*, rest.
  const volgorde = ['Authorization', 'Content-Type', 'X-B3-TraceId', 'X-B3-SpanId', 'X-B3-Sampled'];
  const sleutels = Object.keys(headers);
  sleutels.sort((a, b) => {
    const ia = volgorde.indexOf(a);
    const ib = volgorde.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
  const regels = sleutels.map(k => `${k}: ${headers[k]}`).join('\n');
  return `
    <div class="lst-md-sectie">
      <div class="lst-md-sectie-kop">Headers (volledig)</div>
      <div class="lst-md-sectie-body">
        <pre class="lst-md-pre">${esc(regels)}</pre>
      </div>
    </div>`;
}

function renderQuerySectie(query, id) {
  const tekst = query && String(query).length > 0 ? String(query) : '(geen query)';
  return `
    <div class="lst-md-sectie">
      <div class="lst-md-sectie-kop">Query (volledig)
        <button type="button" class="lst-md-kopi" data-lst-md-kopieer="${esc(id)}">kopieer</button>
      </div>
      <div class="lst-md-sectie-body">
        <pre class="lst-md-pre" data-lst-md-kopieer-bron="${esc(id)}">${esc(tekst)}</pre>
      </div>
    </div>`;
}

function renderVariabelenSectie(vars, id) {
  const tekst = (vars && typeof vars === 'object' && Object.keys(vars).length > 0)
    ? JSON.stringify(vars, null, 2)
    : '(geen)';
  return `
    <div class="lst-md-sectie">
      <div class="lst-md-sectie-kop">Variabelen (volledig)
        <button type="button" class="lst-md-kopi" data-lst-md-kopieer="${esc(id)}">kopieer</button>
      </div>
      <div class="lst-md-sectie-body">
        <pre class="lst-md-pre" data-lst-md-kopieer-bron="${esc(id)}">${esc(tekst)}</pre>
      </div>
    </div>`;
}

function renderVerzondenNotificatieSectie(payload, id) {
  const tekst = payload
    ? JSON.stringify(payload, null, 2)
    : '(payload niet beschikbaar)';
  return `
    <div class="lst-md-sectie">
      <div class="lst-md-sectie-kop">Verzonden notificatie (volledig)
        <button type="button" class="lst-md-kopi" data-lst-md-kopieer="${esc(id)}">kopieer</button>
      </div>
      <div class="lst-md-sectie-body">
        <pre class="lst-md-pre" data-lst-md-kopieer-bron="${esc(id)}">${esc(tekst)}</pre>
      </div>
    </div>`;
}

function renderResponseSectie(httpStatus, data, id) {
  const badge = httpStatus === 200
    ? `<span class="lst-md-badge ok">HTTP 200</span>`
    : (typeof httpStatus === 'number'
        ? `<span class="lst-md-badge fout">HTTP ${esc(httpStatus)}</span>`
        : `<span class="lst-md-badge fout">geen antwoord</span>`);
  const tekst = data == null
    ? '(geen response-body)'
    : (typeof data === 'string' ? data : JSON.stringify(data, null, 2));
  return `
    <div class="lst-md-sectie">
      <div class="lst-md-sectie-kop">Response ${badge}
        <button type="button" class="lst-md-kopi" data-lst-md-kopieer="${esc(id)}">kopieer</button>
      </div>
      <div class="lst-md-sectie-body">
        <pre class="lst-md-pre" data-lst-md-kopieer-bron="${esc(id)}">${esc(tekst)}</pre>
      </div>
    </div>`;
}

function renderFoutBlok(httpStatus) {
  // ITEM-0165 Fase D — hergebruik van de gedeelde helper voor niet-200.
  const cflApi = api();
  const help = cflApi && cflApi.bouwAfleverfoutToelichting;
  if (typeof help !== 'function') return '';
  const html = help({ httpStatus, ackStatus: httpStatus === 200 ? 'pass' : 'non-200' });
  if (!html) return '';
  return `<div class="lst-md-foutblok">${html}</div>`;
}

function veldParen(data) {
  if (!data || typeof data !== 'object') return [];
  const out = [];
  const zoek = (obj, prefix) => {
    for (const k of Object.keys(obj)) {
      const v = obj[k];
      if (v === null) continue;
      if (typeof v === 'object' && !Array.isArray(v)) {
        zoek(v, prefix ? `${prefix}.${k}` : k);
      } else if (!Array.isArray(v)) {
        out.push({ k: prefix ? `${prefix}.${k}` : k, v: String(v) });
      }
    }
  };
  zoek(data, '');
  // Beperk het aantal getoonde velden om compact te blijven.
  return out.slice(0, 6);
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0177 — afnemer-vergelijker op de VERZOEK-as
// ───────────────────────────────────────────────────────────────────
// De opvang-runner (opvang-runner.js) produceert per raadpleegstap:
//   { verwachteQuery, werkelijkeQuery, verwachteVariabelen,
//     werkelijkeVariabelen, verschil?, status, queryId, ... }
// De vergelijker in dit bestand las eerder `stap.response.responseData`
// (bronhouder-shape) en toonde daardoor twee lege kolommen met een
// valse "✓ komt overeen" voor afnemer-flows (S1-S4). Dit patroon
// detecteert de opvang-shape en vergelijkt op VERZOEK-niveau: welke
// variabelen stuurde de leverancier tegen wat de spec verwacht.
//
// AC-1 — `isAfnemerStap(stap)`
//   true zodra een van beide verwacht*-velden is gezet (opvang-shape);
//   false bij bronhouder-shape (`response.responseData`).
//
// AC-9 — `variabeleParen(vars)`
//   Aparte helper naast `veldParen` zodat het bronhouder-pad (dat
//   `veldParen` blijft gebruiken) niet muteert. Arrays worden compact
//   samengevat als `sleutel: (N item[s])` in plaats van overgeslagen.
// ═══════════════════════════════════════════════════════════════════
function isAfnemerStap(stap) {
  if (!stap || typeof stap !== 'object') return false;
  return stap.verwachteQuery != null || stap.verwachteVariabelen != null;
}

function variabeleParen(vars) {
  if (!vars || typeof vars !== 'object' || Array.isArray(vars)) return [];
  const out = [];
  for (const k of Object.keys(vars)) {
    const v = vars[k];
    if (v === null || v === undefined) {
      out.push({ k, v: '(niet aanwezig)' });
    } else if (Array.isArray(v)) {
      // AC-9 — array-waarde: compact `sleutel: (N item[s])` i.p.v. overslaan.
      out.push({ k, v: `(${v.length} item${v.length === 1 ? '' : 's'})` });
    } else if (typeof v === 'object') {
      // Genest object: compacte JSON-samenvatting.
      let s;
      try { s = JSON.stringify(v); } catch (_) { s = '[object]'; }
      out.push({ k, v: s });
    } else {
      out.push({ k, v: String(v) });
    }
  }
  return out;
}

// ── Vergelijker-rendering (tab 2) ────────────────────────────────────
// Per-stap vergelijking van referentie en eigen software.
// AC-18/19: gelijke sleutelwaarden → "✓ komt overeen"; afwijkende
// waarden → "✗ wijkt af" met veld-toelichting.
//
// ITEM-0177 — bij een opvang-runner-stap (afnemer, verwachteQuery of
// verwachteVariabelen aanwezig) delegeren we naar `vergelijkAfnemerStap`;
// bij bronhouder-shape blijft het bestaande response.responseData-pad
// ongewijzigd zodat AC-18/AC-19 en AC-8 (bronhouder-stap 2) groen blijven.
function vergelijkStap(refStap, eigenStap) {
  if (isAfnemerStap(refStap) || isAfnemerStap(eigenStap)) {
    return vergelijkAfnemerStap(refStap, eigenStap);
  }
  const refVelden = veldParen(refStap && refStap.response && refStap.response.responseData);
  const eigVelden = veldParen(eigenStap && eigenStap.response && eigenStap.response.responseData);
  const eigMap = new Map(eigVelden.map(v => [v.k, v.v]));
  const verschillen = [];
  for (const rv of refVelden) {
    const ev = eigMap.get(rv.k);
    if (ev == null) verschillen.push({ veld: rv.k, verwacht: rv.v, kreeg: null, reden: 'ontbreekt' });
    else if (!waardenGelijk(ev, rv.v)) verschillen.push({ veld: rv.k, verwacht: rv.v, kreeg: ev, reden: 'wijkt-af' });
  }
  return { gelijk: verschillen.length === 0, verschillen, refVelden, eigVelden };
}

// AC-2 — opvang-shape (afnemer). De opvang-runner is bronhouder van de
// verwacht-vs-werkelijk-berekening; wij normaliseren zijn verschil[]-
// entries naar het bestaande `{veld,verwacht,kreeg,reden}`-format zodat
// `renderVeldToelichting` (r1720 origineel) zonder aanpassing werkt en
// AC-19 (bronhouder-verschillen[0].reden === 'wijkt-af') groen blijft.
function vergelijkAfnemerStap(refStap, eigenStap) {
  // Zowel refStap als eigStap kunnen opvang-shape zijn (bij vergelijking
  // van twee opvang-runs). In productie is refStap doorgaans een
  // flowtest-runner-stap (bronhouder-shape) en eigStap een opvang-runner-
  // stap; dan komt de spec-verwachting uit eigStap.verwachteVariabelen.
  const bron = isAfnemerStap(eigenStap) ? eigenStap : refStap;
  const verwacht  = (bron && bron.verwachteVariabelen)  || {};
  const werkelijk = (eigenStap && eigenStap.werkelijkeVariabelen) || {};
  const refVelden = variabeleParen(verwacht);
  const eigVelden = variabeleParen(werkelijk);

  // Prefer opvang-runner verschil[] (bit-identiek aan spec-oordeel);
  // fallback = directe vergelijking (voor stappen zonder diff-berekening).
  let verschillen;
  if (Array.isArray(eigenStap && eigenStap.verschil) && eigenStap.verschil.length > 0) {
    verschillen = eigenStap.verschil.map((entry) => {
      const kreeg = (entry.werkelijk === undefined) ? null : entry.werkelijk;
      const reden = (kreeg == null) ? 'ontbreekt' : 'wijkt-af';
      return {
        veld:     entry.veld,
        verwacht: entry.verwacht,
        kreeg,
        reden,
      };
    });
  } else {
    verschillen = [];
    const eigMap = new Map(eigVelden.map(v => [v.k, v.v]));
    for (const rv of refVelden) {
      const ev = eigMap.has(rv.k) ? eigMap.get(rv.k) : null;
      if (ev == null || ev === '(niet aanwezig)') {
        verschillen.push({ veld: rv.k, verwacht: rv.v, kreeg: null, reden: 'ontbreekt' });
      } else if (!waardenGelijk(ev, rv.v)) {
        verschillen.push({ veld: rv.k, verwacht: rv.v, kreeg: ev, reden: 'wijkt-af' });
      }
    }
    // Extra sleutels die alleen aan werkelijk-kant staan → "wijkt-af".
    const refKeys = new Set(refVelden.map(v => v.k));
    for (const ev of eigVelden) {
      if (!refKeys.has(ev.k)) {
        verschillen.push({ veld: ev.k, verwacht: null, kreeg: ev.v, reden: 'wijkt-af' });
      }
    }
  }

  // AC-7 — status-guard: bij `ontvangen_ongeldig` mag NOOIT groen worden
  // getoond, ook als de fallback-vergelijking geen verschillen zag (bijv.
  // bij een fout die niet in de variabelen zit, zoals operatienaam of
  // ontbrekende trace-header). Voorkomt regressie op het gemelde valse
  // "✓ komt overeen".
  const status = eigenStap && eigenStap.status;
  const forceerMis = status === 'ontvangen_ongeldig' || status === 'niet_ontvangen';
  const gelijk = !forceerMis && verschillen.length === 0;

  return {
    gelijk,
    verschillen,
    refVelden,
    eigVelden,
    isAfnemer:       true,
    verwachteQuery:  (bron && bron.verwachteQuery) || null,
    werkelijkeQuery: (eigenStap && eigenStap.werkelijkeQuery) || null,
  };
}

function telAfwijkendeStappen(referentie, eigen) {
  const refRec = eersteResultaatRecord(referentie);
  const eigRec = eersteResultaatRecord(eigen);
  const refStappen = Array.isArray(refRec && refRec.stappen) ? refRec.stappen : [];
  const eigStappen = Array.isArray(eigRec && eigRec.stappen) ? eigRec.stappen : [];
  let mis = 0;
  for (let i = 0; i < refStappen.length; i++) {
    const v = vergelijkStap(refStappen[i], eigStappen[i]);
    if (!v.gelijk) mis++;
  }
  return mis;
}

function eersteResultaatRecord(json) {
  if (!json) return null;
  if (Array.isArray(json.resultaten) && json.resultaten.length > 0) return json.resultaten[0];
  if (json.stappen || json.ackStatus != null) return json;
  return null;
}

function renderVergelijker(referentie, eigen, flow) {
  const el = $('lst-test-resultaat');
  if (!el) return;
  const refRec = eersteResultaatRecord(referentie);
  const eigRec = eersteResultaatRecord(eigen);
  const refStappen = Array.isArray(refRec && refRec.stappen) ? refRec.stappen : [];
  const eigStappen = Array.isArray(eigRec && eigRec.stappen) ? eigRec.stappen : [];

  const kop = `
    <div class="lst-sit-head">
      <h3 class="lst-sit-title">${esc(situatieNaam(flow))}</h3>
    </div>
    <p class="lst-sit-sub">Links het ijkpunt, rechts wat jouw software deed. Groen = gelijk, rood = wijkt af met uitleg.</p>`;

  // Ack-vergelijking bovenaan.
  const ackHtml = renderAckVergelijking(refRec, eigRec);

  const stapsHtml = refStappen.map((refS, i) => {
    const eigS = eigStappen[i];
    const v = vergelijkStap(refS, eigS);
    return renderStapVergelijking(refS, eigS, v, i + 1, flow);
  }).join('');

  el.innerHTML = kop + ackHtml + stapsHtml;
}

// ── Bronhouder-vergelijker (ITEM-0175) ───────────────────────────────
// Aparte renderer voor het bronhouder-spoor (S7-S9). De bronhouder-runner
// (`bronhouder-runner.js`) produceert een fundamenteel andere shape dan de
// afnemer-opvang-runner:
//   • stap 1 (Notificatie-ontvangst) heeft `status` in plaats van `ackStatus`
//     en géén `response.responseData`
//   • stap 2 (Raadpleging leverancier-LR) heeft `response.{httpStatus,responseData}`
//   • stap 3 (Response-toets) heeft `errors[]`/`record` in plaats van
//     `response.responseData`
// Hergebruik van de afnemer-`renderVergelijker` zou tot valse "✓ komt
// overeen"-verdicten leiden op stap 1 en stap 3, omdat `vergelijkStap` daar
// beide keer een lege veldenset zou vinden. Deze renderer toont per stap
// de juiste velden in dezelfde twee-koloms lay-out (`lst-cols` /
// `lst-col-ref` / `lst-col-jij`).
function renderBronhouderVergelijker(referentie, eigen, flow) {
  const el = $('lst-test-resultaat');
  if (!el) return;

  const kop = `
    <div class="lst-sit-head">
      <h3 class="lst-sit-title">${esc(situatieNaam(flow))}</h3>
    </div>
    <p class="lst-sit-sub">Links het ijkpunt, rechts wat jouw software deed. Groen = gelijk, rood = wijkt af met uitleg.</p>`;

  // AC-12 — Multi-trigger graceful afhandeling. Op dit moment uitsluitend
  // S7-VERZOEK met `andereAanbiederInSandbox:true`. De bronhouder-runner
  // levert dan `runs[]` in plaats van een enkelvoudig `stappen[]`; een
  // volledige twee-trigger vergelijker is een volgticket.
  const eigRecRaw = eersteResultaatRecord(eigen);
  if (eigRecRaw && Array.isArray(eigRecRaw.runs) && eigRecRaw.runs.length > 1) {
    el.innerHTML = kop + `
      <div class="alert alert-info">
        <span class="alert-icon">ℹ</span>
        <div>Multi-trigger vergelijking wordt niet ondersteund in deze weergave.</div>
      </div>`;
    return;
  }

  // AC-11 — NIET_ONTVANGEN early exit: stap 2 en 3 zijn overgeslagen en
  // dragen geen informatie, dus tonen we een leesbare tekst zonder lege
  // stap-rijen.
  if (eigRecRaw && eigRecRaw.eindoordeel === 'NIET_ONTVANGEN') {
    el.innerHTML = kop + `
      <div class="alert alert-error">
        <span class="alert-icon">✗</span>
        <div><strong>Geen notificatie ontvangen.</strong> De sandbox heeft binnen het tijdvenster geen notificatie van jouw software ontvangen. Trigger de notificatie opnieuw en start de luister-sessie opnieuw.</div>
      </div>`;
    return;
  }

  const refRec = eersteResultaatRecord(referentie);
  const eigRec = eigRecRaw;
  const refSt  = Array.isArray(refRec && refRec.stappen) ? refRec.stappen : [];
  const eigSt  = Array.isArray(eigRec && eigRec.stappen) ? eigRec.stappen : [];

  const stap1Html = renderBronhouderStap1(refSt[0], eigSt[0]);
  const stap2Html = renderBronhouderStap2(refSt[1], eigSt[1], flow);
  const stap3Html = renderBronhouderStap3(refSt[2], eigSt[2]);
  el.innerHTML = kop + stap1Html + stap2Html + stap3Html;
}

// AC-7 — stap 1 notificatie-ontvangst (bronhouder-shape: `status`).
//
// ITEM-0180 → ITEM-0214 — het route-label per kolom is nu VOLLEDIG
// datagestuurd op `viaPep`. Historisch (ITEM-0180) toonde de referentie-
// kolom hardgecodeerd "via PEP", omdat de referentie-runner altijd via
// PEP notificeerde. Sinds ITEM-0214 volgt de voorbeeldrun de PEP-
// schakelaar (net als de echte run) en zet de producer via
// `bouwOntvangerMock` de `viaPep`-vlag datagestuurd. Beide kolommen
// gebruiken nu dezelfde expressie:
//   viaPep === true  → "via PEP"
//   viaPep === false → "Direct — geen PEP-tussenkomst"
//   afwezig          → "—" (backward-compat voor records van vóór
//                      ITEM-0214; ook overgeslagen/niet-ontvangen tak)
function renderBronhouderStap1(refStap, eigStap) {
  const eigStatus = eigStap && eigStap.status;
  let jijBadge   = '(overgeslagen)';
  let jijVerdict = '';
  let jijKlasse  = '';
  if (eigStatus === 'ontvangen_geldig') {
    jijBadge   = 'ontvangen_geldig';
    jijVerdict = '✓ komt overeen';
    jijKlasse  = 'lst-verdict-ok';
  } else if (eigStatus === 'niet_ontvangen') {
    jijBadge   = 'niet ontvangen (tijdvenster verstreken)';
    jijVerdict = '✗ wijkt af';
    jijKlasse  = 'lst-verdict-mis';
  } else if (eigStatus === 'ontvangen_ongeldig') {
    jijBadge   = 'ontvangen_ongeldig';
    jijVerdict = '✗ wijkt af';
    jijKlasse  = 'lst-verdict-mis';
  } else if (eigStatus && eigStatus !== 'overgeslagen') {
    jijBadge = String(eigStatus);
  }
  // ITEM-0214 AC-11 — helper voor route-label. Zowel ref- als jouw-kolom
  // gebruiken dezelfde tri-state expressie op `viaPep`. De "—"-fallback
  // is bewust: oudere opgeslagen records zonder viaPep-veld mogen NIET
  // stilzwijgend "Direct" tonen (valse security-indicatie).
  function routeLabel(stap) {
    if (stap && stap.viaPep === true)  return 'via PEP';
    if (stap && stap.viaPep === false) return 'Direct, geen PEP-tussenkomst';
    return '—';
  }
  const refRouteLabel = routeLabel(refStap);
  const eigRouteLabel = routeLabel(eigStap);
  const jijMisKlasse = jijKlasse === 'lst-verdict-mis' ? ' lst-mis' : '';
  // ITEM-0211 AC-1/2 — "Toon alle informatie"-uitklap. Zelfde patroon en
  // CSS als de afnemer-run (ITEM-0193). Bij overgeslagen/niet-ontvangen zit
  // er geen ontvangen payload op de stap; de helper toont dan overal
  // "(niet beschikbaar)" — eerlijk, geen verzonnen waarde.
  const uitklap = _bouwBronhouderStap1Uitklap(refStap, eigStap, 1);
  return `
    <div class="lst-stapkop">
      <span class="lst-bol lst-bol-uit">1</span>
      <span class="lst-stap-naam">Notificatie-ontvangst</span>
    </div>
    <div class="lst-cols">
      <div class="lst-col lst-col-ref">
        <div class="lst-col-label"><span class="lst-col-dot"></span> Voorbeeldrun</div>
        <p class="lst-q">status: <b>ontvangen_geldig</b></p>
        <p class="lst-q">route: <b>${esc(refRouteLabel)}</b></p>
      </div>
      <div class="lst-col lst-col-jij${jijMisKlasse}">
        <div class="lst-col-label"><span class="lst-col-dot"></span> Jouw software</div>
        <p class="lst-q">status: <b>${esc(jijBadge)}</b></p>
        <p class="lst-q">route: <b>${esc(eigRouteLabel)}</b></p>
        ${jijVerdict ? `<span class="lst-verdict ${jijKlasse}">${jijVerdict}</span>` : ''}
      </div>
    </div>
    ${uitklap}`;
}

// AC-8 — stap 2 raadpleging leverancier-LR (bronhouder-shape:
// `response.{httpStatus,responseData}`, gedeeld met afnemer-runner).
// ITEM-0206 AC-10/11/12/13 — signatuur uitgebreid met `flow` zodat de veld-
// vergelijking bij beide HTTP=200 de volledige KLASSE_VELDSPEC-veldenlijst
// per klasse hergebruikt (identiek aan Voorbeeldrun-tab), i.p.v. de
// vergelijkStap-subset. Extractie via `_klasseBlokkenUitBronhouderResponse`.
function renderBronhouderStap2(refStap, eigStap, flow) {
  const refHttp   = refStap && refStap.response && refStap.response.httpStatus;
  const eigStatus = eigStap && eigStap.status;
  const eigHttp   = eigStap && eigStap.response && eigStap.response.httpStatus;
  // ITEM-0211 AC-4 — query-id in de stapkop, symmetrisch met de afnemer-run
  // (`renderStapVergelijking` toont `→ <code>QBR-0001-ZA</code>`). Bron:
  // beide runs zetten `stap2.queryId` (bronhouder-runner.js r737). Wanneer
  // stap 2 overgeslagen is (stap 1 niet-ontvangen) valt de queryId weg;
  // dan tonen we alleen "Raadpleging leverancier-LR" zonder query-id.
  const queryId = (refStap && refStap.queryId) || (eigStap && eigStap.queryId) || '';
  const queryIdHtml = queryId
    ? `<span class="lst-stap-rich">→ <code>${esc(queryId)}</code></span>`
    : '';
  const kop = `
    <div class="lst-stapkop">
      <span class="lst-bol lst-bol-uit">2</span>
      <span class="lst-stap-naam">Raadpleging leverancier-LR</span>
      ${queryIdHtml}
    </div>`;
  // ITEM-0211 AC-3/5 — "Toon alle informatie"-uitklap. Wordt in ALLE takken
  // getoond (ook overgeslagen/mislukt/beide-200) zodat de leverancier
  // altijd kan zien welke query met welke variabelen naar welk endpoint
  // is gedaan (of, bij overgeslagen, dat er niets ging).
  const uitklap = _bouwBronhouderStap2Uitklap(refStap, eigStap, 2);
  if (eigStatus === 'overgeslagen' || eigStatus == null) {
    return kop + `
      <div class="lst-cols">
        <div class="lst-col lst-col-ref">
          <div class="lst-col-label"><span class="lst-col-dot"></span> Voorbeeldrun</div>
          <p class="lst-q">HTTP <b>${esc(refHttp == null ? '—' : refHttp)}</b></p>
        </div>
        <div class="lst-col lst-col-jij">
          <div class="lst-col-label"><span class="lst-col-dot"></span> Jouw software</div>
          <p class="lst-q">(overgeslagen, stap 1 was niet geldig)</p>
        </div>
      </div>
      ${uitklap}`;
  }
  if (eigStatus === 'raadpleging_mislukt') {
    const reden = eigStap && eigStap.reden ? `: ${esc(eigStap.reden)}` : '';
    return kop + `
      <div class="lst-cols">
        <div class="lst-col lst-col-ref">
          <div class="lst-col-label"><span class="lst-col-dot"></span> Voorbeeldrun</div>
          <p class="lst-q">HTTP <b>${esc(refHttp == null ? '—' : refHttp)}</b></p>
        </div>
        <div class="lst-col lst-col-jij lst-mis">
          <div class="lst-col-label"><span class="lst-col-dot"></span> Jouw software</div>
          <p class="lst-q">HTTP <b>${esc(eigHttp == null ? '—' : eigHttp)}</b></p>
          <span class="lst-verdict lst-verdict-mis">✗ raadpleging mislukt${reden}</span>
        </div>
      </div>
      ${uitklap}`;
  }
  // Beide 200 → veld-vergelijking via KLASSE_VELDSPEC (volledige veldenlijst
  // per klasse-blok — ITEM-0206 AC-11).
  if (refHttp === 200 && eigHttp === 200
      && eigStap && eigStap.response && eigStap.response.responseData) {
    const refData = refStap.response.responseData;
    const eigData = eigStap.response.responseData;
    // Blokken uit de referentie-response (leidend voor de klasse-set); de
    // eig-blokken worden per-klasse gematcht (eerste record per klasse).
    const refBlokken = _klasseBlokkenUitBronhouderResponse(flow, refData);
    const eigBlokken = _klasseBlokkenUitBronhouderResponse(flow, eigData);
    // Per klasse-index koppelen aan het eig-blok met dezelfde index in
    // dezelfde klasse. Bij VerzoekAanbieder met meerdere records: index-op-
    // index koppelen (fallback null bij ontbreken).
    const eigIndexPerKlasse = new Map();
    const blokken = refBlokken.map((rb) => {
      const idx = eigIndexPerKlasse.get(rb.klasse) || 0;
      eigIndexPerKlasse.set(rb.klasse, idx + 1);
      // Zoek het n-de eig-blok met dezelfde klasse.
      const gelijk = eigBlokken.filter((eb) => eb.klasse === rb.klasse);
      const eigRec = gelijk[idx] ? gelijk[idx].record : null;
      return { klasse: rb.klasse, refRecord: rb.record, eigRecord: eigRec };
    });
    // Verschil-telling voor verdict-badge (afwijking op minstens één veld
    // in enig klasse-blok → "✗ wijkt af"; anders "✓ komt overeen").
    let afwijkingen = 0;
    for (const b of blokken) {
      const spec = KLASSE_VELDSPEC[b.klasse] || [];
      for (const v of spec) {
        const r = b.refRecord && b.refRecord[v.naam];
        const e = b.eigRecord && b.eigRecord[v.naam];
        const rLeeg = r == null || r === '';
        const eLeeg = e == null || e === '';
        if (rLeeg && eLeeg) continue;
        if (rLeeg !== eLeeg) { afwijkingen += 1; continue; }
        if (!waardenGelijk(r, e)) afwijkingen += 1;
      }
    }
    const jijMisKlasse = afwijkingen > 0 ? ' lst-mis' : '';
    const verdictKlasse = afwijkingen > 0 ? 'lst-verdict-mis' : 'lst-verdict-ok';
    const verdictTekst  = afwijkingen > 0 ? '✗ wijkt af' : '✓ komt overeen';
    const blokkenHtml = blokken.length > 0
      ? blokken.map((b) => _renderKlasseVergelijkerBlok(b.klasse, b.refRecord, b.eigRecord)).join('')
      : '<div class="lst-vb-leeg-info">Geen records in de response, geen veld-vergelijking mogelijk.</div>';
    return kop + `
      <div class="lst-cols lst-cols-full">
        <p class="lst-q lst-q-http-samvat">
          HTTP <b>200</b> aan beide zijden, vergelijking op alle spec-velden per klasse
          (Voorbeeldrun vs Jouw software).
          <span class="lst-verdict ${verdictKlasse}">${verdictTekst}</span>
        </p>
        ${blokkenHtml}
        <div class="lst-vb-hint">
          <span class="lst-col-dot" style="background:var(--kleur-paars)"></span> Voorbeeldrun
          &nbsp;·&nbsp;
          <span class="lst-col-dot" style="background:var(--kleur-lint-blauw)"></span> Jouw software
          &nbsp;·&nbsp; rood = wijkt af of ontbreekt.
        </div>
      </div>
      ${uitklap}`;
  }
  // Verschillende HTTP-status.
  const gelijk = refHttp === eigHttp;
  const jijKlasse = gelijk ? '' : ' lst-mis';
  const verdictKlasse = gelijk ? 'lst-verdict-ok' : 'lst-verdict-mis';
  const verdictTekst  = gelijk ? '✓ komt overeen' : '✗ wijkt af';
  return kop + `
    <div class="lst-cols">
      <div class="lst-col lst-col-ref">
        <div class="lst-col-label"><span class="lst-col-dot"></span> Voorbeeldrun</div>
        <p class="lst-q">HTTP <b>${esc(refHttp == null ? '—' : refHttp)}</b></p>
      </div>
      <div class="lst-col lst-col-jij${jijKlasse}">
        <div class="lst-col-label"><span class="lst-col-dot"></span> Jouw software</div>
        <p class="lst-q">HTTP <b>${esc(eigHttp == null ? '—' : eigHttp)}</b></p>
        <span class="lst-verdict ${verdictKlasse}">${verdictTekst}</span>
      </div>
    </div>
    ${uitklap}`;
}

// AC-9 — stap 3 response-toets (bronhouder-shape: `errors[]`/`record`).
// ITEM-0178 Deel B — voegt sub-sectie "Gegevensregels" toe op basis van
// `eigStap.regelToetsing` (server-side gevuld door de spec-regelmotor
// via `bronhouder-runner.js` stap 3). AC 7-10.
function renderBronhouderStap3(refStap, eigStap) {
  const eigStatus = eigStap && eigStap.status;
  const kop = `
    <div class="lst-stapkop">
      <span class="lst-bol lst-bol-uit">3</span>
      <span class="lst-stap-naam">Response-toets</span>
    </div>`;
  let jijBadge   = '(overgeslagen)';
  let jijVerdict = '';
  let jijKlasse  = '';
  let errorsHtml = '';
  if (eigStatus === 'response_geldig') {
    jijBadge   = '✓ geldig';
    jijVerdict = '✓ komt overeen';
    jijKlasse  = 'lst-verdict-ok';
  } else if (eigStatus === 'response_ongeldig') {
    jijBadge   = '✗ ongeldig';
    jijVerdict = '✗ wijkt af';
    jijKlasse  = 'lst-verdict-mis';
    const errs = Array.isArray(eigStap && eigStap.errors) ? eigStap.errors : [];
    if (errs.length > 0) {
      errorsHtml = '<ul class="lst-errors">' +
        errs.map(e => `<li>${esc(e)}</li>`).join('') +
        '</ul>';
    }
  } else if (eigStatus && eigStatus !== 'overgeslagen') {
    jijBadge = String(eigStatus);
  }
  const jijMisKlasse = jijKlasse === 'lst-verdict-mis' ? ' lst-mis' : '';
  // AC 7-10 — regeltoetsings-render alleen bij response_geldig of
  // response_ongeldig (bij `overgeslagen` staat er per definitie geen
  // regelToetsing). Rendering hergebruikt UITSLUITEND het server-veld
  // `stap3.regelToetsing`; er is geen tweede regel-implementatie in
  // de frontend.
  const regelsHtml = (eigStatus === 'response_geldig' || eigStatus === 'response_ongeldig')
    ? renderRegelToetsing(eigStap && eigStap.regelToetsing)
    : '';
  // ITEM-0211 AC-6 — "Toon alle informatie"-uitklap. Toont het gecorreleerde
  // record, de toets-fouten (vorm/correlatie) en de regeltoetsing in de
  // uitklap-stijl van de afnemer-run. De bestaande badge + `renderRegelToetsing`
  // in de jij-kolom blijven staan (twee-lagen weergave).
  const uitklap = _bouwBronhouderStap3Uitklap(refStap, eigStap, 3);
  return kop + `
    <div class="lst-cols">
      <div class="lst-col lst-col-ref">
        <div class="lst-col-label"><span class="lst-col-dot"></span> Voorbeeldrun</div>
        <p class="lst-q">status: <b>response_geldig</b></p>
      </div>
      <div class="lst-col lst-col-jij${jijMisKlasse}">
        <div class="lst-col-label"><span class="lst-col-dot"></span> Jouw software</div>
        <p class="lst-q">status: <b>${esc(jijBadge)}</b></p>
        ${errorsHtml}
        ${jijVerdict ? `<span class="lst-verdict ${jijKlasse}">${jijVerdict}</span>` : ''}
        ${regelsHtml}
      </div>
    </div>
    ${uitklap}`;
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0178 Deel B — RegelToetsing-render (AC 7-10)
// ───────────────────────────────────────────────────────────────────
// Rendert `stap3.regelToetsing.getoetst` (spec-regelmotor uitkomst) als
// per-regel lijst met code + uitkomst-label + uitleg. Aggregatie: één
// rij per regelcode (worst-uitkomst wint); LRG0014 twee-entries worden
// door `aggregeerPerRegelcode` in de motor gemapt. In de frontend
// duplicate we die aggregatie hier op basis van dezelfde regels
// (worst > niet-toetsbaar > conform) zodat de motor niet in de browser
// hoeft te draaien (memory reference_defense_in_depth_data_integriteit;
// spec-regelmotor.js draait server-side, zie architectuurcomment).
// ═══════════════════════════════════════════════════════════════════
function renderRegelToetsing(regelToetsing) {
  if (!regelToetsing || regelToetsing.motorFout) {
    // AC-10: neutrale tekst zonder foutklasse.
    return `
      <div class="lst-regels-blok">
        <div class="lst-regels-titel">Gegevensregels</div>
        <div class="lst-regels-onbeschikbaar">Regeltoetsing niet beschikbaar.</div>
      </div>`;
  }
  const getoetst = Array.isArray(regelToetsing.getoetst) ? regelToetsing.getoetst : [];
  if (getoetst.length === 0) {
    return `
      <div class="lst-regels-blok">
        <div class="lst-regels-titel">Gegevensregels</div>
        <div class="lst-regels-onbeschikbaar">Geen gegevensregels van toepassing op deze klasse.</div>
      </div>`;
  }
  const geaggregeerd = _aggregeerRegelUitkomsten(getoetst);
  const overtreden = geaggregeerd.filter(g => g.uitkomst === 'overtreden');
  // AC-9: alleen conform + niet-toetsbaar → groene samenvatting.
  if (overtreden.length === 0) {
    return `
      <div class="lst-regels-blok">
        <div class="lst-regels-titel">Gegevensregels</div>
        <span class="lst-regels-samvat-ok">✓ Alle getoetste gegevensregels conform</span>
      </div>`;
  }
  // AC 7-8: per regel de code + uitkomst-label + uitleg-tekst.
  const items = geaggregeerd.map((g) => {
    const label = _regelUitkomstLabel(g.uitkomst);
    const klasse = _regelUitkomstKlasse(g.uitkomst);
    const uitleg = (g.uitkomst === 'overtreden' && g.uitleg)
      ? `<div class="lst-regel-uitleg">${esc(g.uitleg)}</div>` : '';
    return `
      <li>
        <div>
          <span class="lst-regel-code">${esc(g.regelcode)}</span>
          <span class="${klasse}"> · ${esc(label)}</span>
        </div>
        ${uitleg}
      </li>`;
  }).join('');
  return `
    <div class="lst-regels-blok">
      <div class="lst-regels-titel">Gegevensregels (${overtreden.length} overtreding${overtreden.length === 1 ? '' : 'en'})</div>
      <ul class="lst-regels-lijst">${items}</ul>
    </div>`;
}

function _regelUitkomstLabel(uitkomst) {
  if (uitkomst === 'conform')      return 'conform';
  if (uitkomst === 'overtreden')   return 'overtreden';
  return 'niet-toetsbaar op dit antwoord';
}
function _regelUitkomstKlasse(uitkomst) {
  if (uitkomst === 'conform')    return 'lst-regel-uitkomst-conform';
  if (uitkomst === 'overtreden') return 'lst-regel-uitkomst-overtreden';
  return 'lst-regel-uitkomst-nietToetsbaar';
}
// Aggregatie in de frontend spiegelt `aggregeerPerRegelcode` in
// `spec-regelmotor.js` (worst-uitkomst per regelcode). Bewust
// gedupliceerd (defense-in-depth): de server-side motor voedt
// `regelToetsing.getoetst`, de UI presenteert de per-code-collapse.
function _aggregeerRegelUitkomsten(getoetst) {
  const rang = { 'overtreden': 3, 'niet-toetsbaar-op-dit-antwoord': 2, 'conform': 1 };
  const perCode = new Map();
  for (const g of getoetst) {
    if (!g || !g.regelcode) continue;
    const rc = g.regelcode;
    const rc_rang = rang[g.uitkomst] || 0;
    const cur = perCode.get(rc);
    if (!cur || (rang[cur.uitkomst] || 0) < rc_rang) {
      perCode.set(rc, {
        regelcode: rc,
        uitkomst:  g.uitkomst,
        ...(g.uitleg ? { uitleg: g.uitleg } : {}),
      });
    }
  }
  return Array.from(perCode.values());
}

function renderAckVergelijking(refRec, eigRec) {
  if (!eigRec || eigRec.ackStatus == null) return '';
  const refHttp = (refRec && refRec.ackDetail && refRec.ackDetail.httpStatus != null)
    ? refRec.ackDetail.httpStatus : 200;
  const eigHttp = (eigRec && eigRec.ackDetail && eigRec.ackDetail.httpStatus != null)
    ? eigRec.ackDetail.httpStatus : null;
  const dur = eigRec && typeof eigRec.duurMs === 'number' ? ` · ${eigRec.duurMs} ms` : '';
  const gelijk = eigHttp === refHttp;
  const verdictKlasse = gelijk ? 'lst-verdict-ok' : 'lst-verdict-mis';
  const verdictTekst  = gelijk ? '✓ komt overeen' : '✗ wijkt af';
  const jijKlasse = gelijk ? '' : ' lst-mis';
  const cflApi = api();
  const toelichting = !gelijk && cflApi.bouwAfleverfoutToelichting
    ? cflApi.bouwAfleverfoutToelichting({ httpStatus: eigHttp, ackStatus: eigRec.ackStatus })
    : '';
  // ITEM-0193 — één "Toon alle informatie"-uitklap voor de ack-stap.
  // Vijf secties: Adres, Token, Headers, Notificatie-payload, Antwoord.
  const toonAllesSectie = _bouwAckUitklap(refRec, eigRec, 1);
  return `
    <div class="lst-stapkop">
      <span class="lst-bol lst-bol-in">1</span>
      <span class="lst-stap-naam">Notificatie ontvangen</span>
    </div>
    <div class="lst-cols">
      <div class="lst-col lst-col-ref">
        <div class="lst-col-label"><span class="lst-col-dot"></span> Voorbeeldrun</div>
        <p class="lst-q">HTTP <b>${esc(refHttp)}</b></p>
      </div>
      <div class="lst-col lst-col-jij${jijKlasse}">
        <div class="lst-col-label"><span class="lst-col-dot"></span> Jouw software</div>
        <p class="lst-q">HTTP <b>${esc(eigHttp == null ? '—' : eigHttp)}</b>${dur}</p>
        <span class="lst-verdict ${verdictKlasse}">${verdictTekst}</span>
      </div>
    </div>
    ${toonAllesSectie}
    ${toelichting}`;
}

function renderStapVergelijking(refStap, eigStap, verdict, nr, flow) {
  const richting = stapMetaVoor(refStap, flow);
  const queryId  = (refStap && refStap.queryId) || (eigStap && eigStap.queryId) || '';
  const label    = api().queryLabel ? api().queryLabel(queryId) : (queryId || 'Raadpleging');

  // ITEM-0177 — afnemer-pad (opvang-runner-shape): variabelen-kolommen +
  // inklapbare query-sectie (AC-4 + AC-4b).
  if (verdict.isAfnemer) {
    const eigMap = new Map(verdict.eigVelden.map(v => [v.k, v.v]));
    const refKv = verdict.refVelden.map(v =>
      `<span class="lst-kv"><b>${esc(v.k)}</b> = ${esc(v.v)}</span>`
    ).join('');
    const eigKv = verdict.refVelden.map(v => {
      const ev = eigMap.has(v.k) ? eigMap.get(v.k) : null;
      const gelijk = ev != null && ev !== '(niet aanwezig)' && waardenGelijk(ev, v.v);
      const cls = gelijk ? 'lst-kv' : 'lst-kv bad';
      const toon = (ev == null) ? '(niet aanwezig)' : String(ev);
      return `<span class="${cls}"><b>${esc(v.k)}</b> = ${esc(toon)}</span>`;
    }).join('');
    // Extra sleutels die alleen aan werkelijk-kant staan (leverancier stuurt
    // meer dan de spec verwacht) → bad-span, zodat ze niet stil worden gemist.
    const refKeys = new Set(verdict.refVelden.map(v => v.k));
    const extraJij = verdict.eigVelden
      .filter(ev => !refKeys.has(ev.k))
      .map(ev => `<span class="lst-kv bad"><b>${esc(ev.k)}</b> = ${esc(ev.v)}</span>`)
      .join('');
    const jijKvHtml = (eigKv + extraJij) || '<span class="lst-kv bad">(geen variabelen)</span>';

    const jijKlasse     = verdict.gelijk ? '' : ' lst-mis';
    const verdictKlasse = verdict.gelijk ? 'lst-verdict-ok' : 'lst-verdict-mis';
    const verdictTekst  = verdict.gelijk ? '✓ komt overeen' : '✗ wijkt af';
    const toel = verdict.gelijk ? '' : renderVeldToelichting(verdict.verschillen, refStap || eigStap);

    // ITEM-0193 — één "Toon alle informatie"-uitklap per stap (default dicht),
    // vervangt de losse renderQueryUitklap (ITEM-0177 AC-4b). Zes secties
    // sectie-voor-sectie op gelijke hoogte naast elkaar (Adres, Token,
    // Headers, Query, Variabelen, Response).
    const toonAllesSectie = _bouwRaadUitklap(refStap, eigStap, verdict, nr);

    return `
    <div class="lst-stapkop">
      <span class="lst-bol lst-bol-${richting}">${esc(nr)}</span>
      <span class="lst-stap-naam">${esc(label)}</span>
      <span class="lst-stap-rich">→ <code>${esc(queryId)}</code></span>
    </div>
    <div class="lst-cols">
      <div class="lst-col lst-col-ref">
        <div class="lst-col-label"><span class="lst-col-dot"></span> Voorbeeldrun</div>
        ${refKv || '<span class="lst-kv">(geen variabelen)</span>'}
      </div>
      <div class="lst-col lst-col-jij${jijKlasse}">
        <div class="lst-col-label"><span class="lst-col-dot"></span> Jouw software</div>
        ${jijKvHtml}
        <span class="lst-verdict ${verdictKlasse}">${verdictTekst}</span>
      </div>
    </div>
    ${toonAllesSectie}
    ${toel}`;
  }

  // Bronhouder-shape (bestaand pad, zonder aanpassing) — defensief bewaard
  // voor het geval renderStapVergelijking ooit met bronhouder-stappen wordt
  // aangeroepen. In productie roept `renderBronhouderVergelijker` de eigen
  // stap-renderers aan; `renderVergelijker` is afnemer-only.
  const refKv = verdict.refVelden.map(v => `<span class="lst-kv"><b>${esc(v.k)}</b> = ${esc(v.v)}</span>`).join('');
  const eigKv = verdict.refVelden.map(v => {
    const ev = (eigStap && eigStap.response && eigStap.response.responseData) ? veldWaarde(eigStap.response.responseData, v.k) : null;
    const gelijk = ev != null && waardenGelijk(ev, v.v);
    const cls = gelijk ? 'lst-kv' : 'lst-kv bad';
    const toon = ev == null ? '(niet aanwezig)' : String(ev);
    return `<span class="${cls}"><b>${esc(v.k)}</b> = ${esc(toon)}</span>`;
  }).join('');
  const jijKlasse = verdict.gelijk ? '' : ' lst-mis';
  const verdictKlasse = verdict.gelijk ? 'lst-verdict-ok' : 'lst-verdict-mis';
  const verdictTekst  = verdict.gelijk ? '✓ komt overeen' : '✗ wijkt af';
  const toel = verdict.gelijk ? '' : renderVeldToelichting(verdict.verschillen, refStap);
  return `
    <div class="lst-stapkop">
      <span class="lst-bol lst-bol-${richting}">${esc(nr)}</span>
      <span class="lst-stap-naam">${esc(label)}</span>
      <span class="lst-stap-rich">→ <code>${esc(queryId)}</code></span>
    </div>
    <div class="lst-cols">
      <div class="lst-col lst-col-ref">
        <div class="lst-col-label"><span class="lst-col-dot"></span> Voorbeeldrun</div>
        ${refKv || '<span class="lst-kv">(geen response-velden)</span>'}
      </div>
      <div class="lst-col lst-col-jij${jijKlasse}">
        <div class="lst-col-label"><span class="lst-col-dot"></span> Jouw software</div>
        ${eigKv || '<span class="lst-kv bad">(geen response-velden)</span>'}
        <span class="lst-verdict ${verdictKlasse}">${verdictTekst}</span>
      </div>
    </div>
    ${toel}`;
}

// ── ITEM-0193 · "Toon alle informatie"-uitklap ─────────────────────
// Vervangt `renderQueryUitklap` (ITEM-0177 AC-4b). Per stap één
// `<details class="lst-toon-alles">`, standaard dicht. Uitgeklapt: de
// detail sectie-voor-sectie op gelijke hoogte naast elkaar in een
// 2-koloms grid-rij (referentie links, jouw software rechts).
//
// Sectie-set:
//   • raadpleegstap: Adres, Token, Headers, Query, Variabelen, Response
//   • ack-stap (notificatie): Adres, Token, Headers, Notificatie-payload,
//     Antwoord
//
// De ref-cellen putten uit de bestaande referentie-stap-shape (identiek
// aan de "Zo hoort het"-tab, zie `renderRaadDetailPane` / `renderAckDetailPane`);
// de jij-cellen putten uit `werkelijkToken` / `werkelijkeHeaders` /
// `werkelijkeQuery` / `werkelijkeVariabelen` / `werkelijkAntwoord` /
// `inboundHttpStatus` / `opvangEndpoint` (raadpleegstap) of hergebruiken
// `refRec.ackDetail` (ack-stap; "ontvangen == verzonden" — de sandbox is
// de verzender). Voor `werkelijkToken`: strip het "Bearer "-prefix vóór
// `decodeJwt`.
//
// Verschil-markering (AC-8): jij-cel krijgt de `bad`-klasse op:
//   • Query    → wanneer verwachteQuery !== werkelijkeQuery (beide niet null)
//   • Variabelen → wanneer !verdict.gelijk && verschillen.length > 0
//   • Response  → wanneer !verdict.gelijk
// Token, Headers en Adres krijgen géén rode markering (geen spec-vergelijking).

function _cmpCelLabel(zijde, tekst) {
  // Label per cel — kleur/dot uit CSS (.lst-cmp-cel-label + .ref/.jij).
  return `<div class="lst-cmp-cel-label"><span class="lst-cmp-cel-dot"></span> ${esc(tekst)}</div>`;
}

function _cmpCel(zijde, labelTekst, badKlasse, bodyHtml) {
  // Eén cel binnen de 2-koloms grid-rij (`lst-cmp-paar`). `zijde` = 'ref' | 'jij'.
  // `badKlasse` (alleen relevant voor 'jij') toevoegen als het rode kader
  // getriggerd wordt door de bestaande verdict-logica.
  const klasse = `lst-cmp-cel ${esc(zijde)}${badKlasse ? ' bad' : ''}`;
  return `<div class="${klasse}">${_cmpCelLabel(zijde, labelTekst)}${bodyHtml}</div>`;
}

function _cmpSectie(sectieNaam, refCelHtml, jijCelHtml) {
  // Één sectierij: sectie-kop boven een 2-koloms grid-rij (`display:grid;
  // grid-template-columns:1fr 1fr` uit CSS). Zelfde grid-rij → offsetHeight
  // van beide cellen automatisch gelijk (AC-5).
  return `
    <div class="lst-cmp">
      <div class="lst-cmp-kop">${esc(sectieNaam)}</div>
      <div class="lst-cmp-paar">
        ${refCelHtml}${jijCelHtml}
      </div>
    </div>`;
}

// Strip "Bearer "-prefix voor `decodeJwt`. Case-insensitief, met of zonder
// spatie ná Bearer. Null-safe.
function _stripBearer(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const m = raw.match(/^\s*Bearer\s+(.+)$/i);
  return m ? m[1].trim() : raw.trim();
}

function _decodeVeilig(rawJwt) {
  if (!rawJwt) return null;
  const decodeer = (typeof window !== 'undefined' && typeof window.decodeJwt === 'function')
    ? window.decodeJwt
    : (typeof decodeJwt === 'function' ? decodeJwt : null);
  if (!decodeer) return null;
  try { return decodeer(rawJwt); } catch { return null; }
}

// ITEM-0195 · AC-1 — vertaal interne container-URL naar host-view.
// De leverancier ziet in de browser altijd de host-bereikbare vorm (localhost
// op deze sandbox); container-hostnames als `developer-portaal:3010` of
// `pep:4004` zijn een sandbox-interne detail. Behoud scheme, poort en pad;
// vervang alleen de hostname door `window.location.hostname` (fallback
// 'localhost' als er geen `window.location` is, bv. in de node-testcontext).
// Bij niet-parseerbare of null-invoer geven we de originele waarde ongewijzigd
// terug — eerlijk boven cosmetisch. Zelfde patroon als `test-adresboek.js`
// r261-269 (`vulHostFragmenten` gebruikt `window.location.host`).
function _internNaarHost(url) {
  if (url == null) return url;
  if (typeof url !== 'string' || url.length === 0) return url;
  let parsed;
  try { parsed = new URL(url); }
  catch { return url; }
  const hostnaam = (typeof window !== 'undefined' && window.location && window.location.hostname)
    ? window.location.hostname
    : 'localhost';
  parsed.hostname = hostnaam;
  return parsed.toString();
}

// ── Cell-content builders per sectie ─────────────────────────────────
// Elke builder retourneert alléén de body-HTML (geen wrapper); de wrapper
// (label + cel-klasse) wordt door `_cmpCel` toegevoegd.

function _bouwCelAdres(adresRecord, tokenUrl, pepUrl, resourceUrl) {
  const rec = adresRecord || {};
  const gd  = rec.gegevensdienstId || '(niet beschikbaar)';
  const wg  = rec.weergavenaam     || '(niet beschikbaar)';
  const de  = rec.description      || '(niet beschikbaar)';
  const sr  = rec.systeemrolcode   || '(niet beschikbaar)';
  const tu  = tokenUrl             || '(niet beschikbaar)';
  const pu  = pepUrl               || '(niet beschikbaar)';
  const ru  = resourceUrl          || (rec && rec.notificatieEndpoint) || '(niet beschikbaar)';
  return `
    <div class="lst-md-kv"><span class="k">gegevensdienstId</span><span class="v">${esc(gd)}</span></div>
    <div class="lst-md-kv"><span class="k">weergavenaam</span><span class="v">${esc(wg)}</span></div>
    <div class="lst-md-kv"><span class="k">description</span><span class="v">${esc(de)}</span></div>
    <div class="lst-md-kv"><span class="k">systeemrolcode</span><span class="v">${esc(sr)}</span></div>
    <div class="lst-md-kv"><span class="k">Token-endpoint</span><span class="v">${esc(tu)}</span></div>
    <div class="lst-md-kv"><span class="k">PEP-endpoint</span><span class="v">${esc(pu)}</span></div>
    <div class="lst-md-kv"><span class="k">Resource-endpoint</span><span class="v">${esc(ru)}</span></div>`;
}

// Jij-cel raadpleegstap: het adresboek is aan leverancier-kant niet
// direct af te leiden uit het opgevangen verzoek. Wat we WEL weten:
//   - `opvangEndpoint` — het endpoint waar de leverancier NAARTOE POSTte;
//     dat is de PEP-opvang-capture-route. Getoond als PEP-endpoint.
//   - `aud` — de audience-claim uit het gedecodeerde werkelijkToken. Per
//     RFC0014 §4.1.3 is de audience van een raadpleeg-token altijd een
//     resource-URL (het register-endpoint), NIET een gegevensdienstId.
//     Getoond als Resource-endpoint (in host-view).
// Beide URLs worden via `_internNaarHost` naar de host-bereikbare vorm
// vertaald (localhost:*), zodat de leverancier dezelfde adressen ziet die
// hun software werkelijk aanroept. Zie ticket ITEM-0195 AC-2..AC-5.
// gegevensdienstId is niet uit het verzoek af te leiden (geen reverse-lookup
// via het adresboek; aud is een URL, geen identifier per §Opbouw
// gegevensdienstId in iwlz-specs/adresboek/README.md).
function _bouwCelAdresJij(opvangEndpoint, aud) {
  const pepEndpoint = (opvangEndpoint != null)
    ? _internNaarHost(opvangEndpoint)
    : '(niet uit het verzoek af te leiden)';
  const resourceEndpoint = (aud != null)
    ? _internNaarHost(aud)
    : '(niet uit het verzoek af te leiden)';
  return `
    <div class="lst-md-kv"><span class="k">gegevensdienstId</span><span class="v">(niet uit het verzoek af te leiden)</span></div>
    <div class="lst-md-kv"><span class="k">weergavenaam</span><span class="v">(niet uit het verzoek af te leiden)</span></div>
    <div class="lst-md-kv"><span class="k">description</span><span class="v">(niet uit het verzoek af te leiden)</span></div>
    <div class="lst-md-kv"><span class="k">systeemrolcode</span><span class="v">(niet uit het verzoek af te leiden)</span></div>
    <div class="lst-md-kv"><span class="k">Token-endpoint</span><span class="v">(niet uit het verzoek af te leiden)</span></div>
    <div class="lst-md-kv"><span class="k">PEP-endpoint</span><span class="v">${esc(pepEndpoint)}</span></div>
    <div class="lst-md-kv"><span class="k">Resource-endpoint</span><span class="v">${esc(resourceEndpoint)}</span></div>`;
}

// ITEM-0195 · AC-7/8/9 — optionele `payloadOverride` (object|null): sleutels
// die worden gemerged over de gedecodeerde payload vóór `JSON.stringify` in de
// "Payload · alle claims"-weergave. Uitsluitend gebruikt in de jij-token-cel
// van de raadpleeg-uitklap om de `aud`-claim in host-view te tonen zodat die
// letterlijk gelijk is aan de Resource-endpoint. De "Toon ruwe token"-toggle
// toont ALTIJD het ongewijzigde originele JWT (`rawJwt`) — dat is de bewuste
// transparantielaag. Bestaande aanroepen zonder derde parameter (ref-token
// raadpleeg r2527, beide ack-tokens r2648/r2649) gedragen zich strikt
// ongewijzigd.
function _bouwCelToken(rawJwt, leegTekst, payloadOverride) {
  const decoded = _decodeVeilig(rawJwt);
  if (!decoded) {
    return `<div class="text-muted" style="font-size:.82rem">${esc(leegTekst || '(geen token beschikbaar)')}</div>`;
  }
  const header  = decoded.header  || {};
  const payload = decoded.payload || {};
  const payloadWeergave = (payloadOverride && typeof payloadOverride === 'object')
    ? Object.assign({}, payload, payloadOverride)
    : payload;
  const rijen = tokenSamvatRijen(header, payload);
  // <details class="lst-cmp-ruw"> gebruikt native browser-behavior — geen JS-
  // binding nodig in de Test-tab (bindMasterDetail draait alleen op de
  // "Zo hoort het"-tab).
  return `
    <div class="lst-md-subkop">Payload · alle claims</div>
    <pre class="lst-md-pre">${esc(JSON.stringify(payloadWeergave, null, 2))}</pre>
    <div class="lst-md-subkop">Samenvatting</div>
    <div class="lst-md-samvat">${rijen}</div>
    <details class="lst-cmp-ruw">
      <summary>Toon ruwe token (JWT-string) &#9662;</summary>
      <pre class="lst-md-token-code">${esc(rawJwt)}</pre>
    </details>`;
}

function _bouwCelHeaders(headers, leegTekst) {
  if (!headers || typeof headers !== 'object' || Object.keys(headers).length === 0) {
    return `<div class="text-muted" style="font-size:.82rem">${esc(leegTekst || '(geen headers beschikbaar)')}</div>`;
  }
  const volgorde = ['authorization', 'Authorization', 'content-type', 'Content-Type',
                    'x-b3-traceid', 'X-B3-TraceId', 'x-b3-spanid', 'X-B3-SpanId',
                    'x-b3-sampled', 'X-B3-Sampled'];
  const sleutels = Object.keys(headers).filter(k => headers[k] != null);
  sleutels.sort((a, b) => {
    const ia = volgorde.indexOf(a);
    const ib = volgorde.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
  const regels = sleutels.map(k => `${k}: ${headers[k]}`).join('\n');
  return `<pre class="lst-md-pre">${esc(regels)}</pre>`;
}

function _bouwCelQuery(queryTekst, leegTekst) {
  const tekst = queryTekst && String(queryTekst).length > 0
    ? String(queryTekst)
    : (leegTekst || '(geen query)');
  return `<pre class="lst-md-pre">${esc(tekst)}</pre>`;
}

function _bouwCelVariabelen(vars, leegTekst) {
  const tekst = (vars && typeof vars === 'object' && Object.keys(vars).length > 0)
    ? JSON.stringify(vars, null, 2)
    : (leegTekst || '(geen variabelen)');
  return `<pre class="lst-md-pre">${esc(tekst)}</pre>`;
}

function _bouwCelResponse(httpStatus, data, leegTekst) {
  const badge = httpStatus === 200
    ? `<span class="lst-md-badge ok">HTTP 200</span>`
    : (typeof httpStatus === 'number'
        ? `<span class="lst-md-badge fout">HTTP ${esc(httpStatus)}</span>`
        : `<span class="lst-md-badge fout">geen antwoord</span>`);
  let tekst;
  if (data == null) {
    tekst = leegTekst || '(geen response-body)';
  } else if (typeof data === 'string') {
    tekst = data;
  } else {
    try { tekst = JSON.stringify(data, null, 2); }
    catch { tekst = String(data); }
  }
  return `${badge}<pre class="lst-md-pre" style="margin-top:.35rem">${esc(tekst)}</pre>`;
}

function _bouwCelNotifPayload(payload, leegTekst) {
  const tekst = payload
    ? JSON.stringify(payload, null, 2)
    : (leegTekst || '(payload niet beschikbaar)');
  return `<pre class="lst-md-pre">${esc(tekst)}</pre>`;
}

function _bouwCelAntwoordRef() {
  return `<div class="lst-md-kv"><span class="k">Verwacht</span><span class="v">HTTP 200</span></div>`;
}

function _bouwCelAntwoordJij(httpStatus, duurMs) {
  const statusTekst = httpStatus == null
    ? '—'
    : `${httpStatus}`;
  const dur = typeof duurMs === 'number' ? ` (${duurMs} ms)` : '';
  return `
    <div class="lst-md-kv"><span class="k">Status</span><span class="v">${esc(statusTekst)}</span></div>
    <div class="lst-md-kv"><span class="k">Verwerkt in</span><span class="v">${esc(typeof duurMs === 'number' ? `${duurMs} ms` : '—')}</span></div>`;
}

// Bouw de complete `<details>`-uitklap met alle secties.
// `secties` = array van {naam, refCelHtml, jijCelHtml}.
function renderToonAllesUitklap(nr, secties) {
  const rows = secties.map(s =>
    _cmpSectie(s.naam, s.refCelHtml, s.jijCelHtml)
  ).join('');
  return `
    <details class="lst-toon-alles" data-lst-toon-alles="${esc(nr)}">
      <summary>Toon alle informatie</summary>
      <div class="lst-toon-alles-body">
        ${rows}
      </div>
    </details>`;
}

// Bouw de uitklap voor een raadpleegstap. Zes secties: Adres, Token,
// Headers, Query, Variabelen, Response. Ref-cel uit `refStap` (bestaande
// referentie-stap-shape); jij-cel uit `werkelijkToken` / `werkelijkeHeaders`
// / `werkelijkeQuery` / `werkelijkeVariabelen` / `werkelijkAntwoord` /
// `inboundHttpStatus` / `opvangEndpoint`.
//
// AC-8 bad-koppeling: Query = verwacht !== werkelijk (beide niet null);
// Variabelen = !verdict.gelijk && verschillen.length > 0; Response =
// !verdict.gelijk. Token/Headers/Adres geen rode markering.
function _bouwRaadUitklap(refStap, eigStap, verdict, nr) {
  const rs = refStap || {};
  const es = eigStap || {};
  const req = rs.request || {};
  const resp = rs.response || {};

  // Adres
  const refAdresBody = _bouwCelAdres(
    req.adresRecord || null,
    req.tokenUrl    || null,
    req.pepUrl      || null,
    req.resourceUrl || null,
  );
  // ITEM-0195 · AC-6 — uitleg-tekst LETTERLIJK bij de "Zo hoort het"-adrescel.
  // De ref-cel toont de interne sandbox-adressen (container-hostnames zoals
  // `pep:4004` / `developer-portaal:3010`); de jij-cel toont de host-view
  // (localhost:*) die de leverancier vanuit de browser bereikt. Analoog aan
  // `refAdresBodyMetUitleg` in `_bouwAckUitklap` (ITEM-0194 Blok C).
  const refAdresBodyMetUitleg = refAdresBody
    + `\n      <div class="lst-md-uitleg">Dit zijn de interne sandbox-adressen. Jouw software bereikt hetzelfde register via localhost.</div>`;
  // Jij-adres: Resource-endpoint is de aud-claim uit het werkelijkToken (de
  // register-URL waar de raadpleging voor bedoeld was); PEP-endpoint is de
  // opvang-capture-route. Beide worden in host-view getoond. Zie AC-2..AC-5.
  const gedecodeerdWerkelijk = _decodeVeilig(_stripBearer(es.werkelijkToken));
  const gdUitAud = (gedecodeerdWerkelijk && gedecodeerdWerkelijk.payload)
    ? gedecodeerdWerkelijk.payload.aud
    : null;
  const jijAdresBody = _bouwCelAdresJij(es.opvangEndpoint || null, gdUitAud);

  // Token
  const refTokenBody = _bouwCelToken(rs.tokenBody || null, '(geen token beschikbaar)');
  const werkelijkRaw = _stripBearer(es.werkelijkToken || null);
  // ITEM-0195 · AC-7/8 — geef `payloadOverride` mee met de aud in host-view
  // zodat de Payload-weergave dezelfde waarde toont als de Resource-endpoint
  // in de Adres-jij-cel. De "Toon ruwe token"-toggle blijft het originele
  // JWT-string tonen (transparantielaag, AC-9).
  const audHostView = gdUitAud ? _internNaarHost(gdUitAud) : null;
  const jijTokenBody = _bouwCelToken(
    werkelijkRaw,
    '(geen token ontvangen)',
    audHostView ? { aud: audHostView } : null,
  );

  // Headers
  const refHeadersBody = _bouwCelHeaders(req.headers || null, '(geen headers)');
  const jijHeadersBody = _bouwCelHeaders(es.werkelijkeHeaders || null, '(geen headers ontvangen)');

  // Query — AC-8: bad wanneer beide niet-leeg en verschillend.
  const verwachteQ = verdict.verwachteQuery ? String(verdict.verwachteQuery) : '';
  const werkelijkeQ = verdict.werkelijkeQuery ? String(verdict.werkelijkeQuery) : '';
  const queryBad = verwachteQ.length > 0 && werkelijkeQ.length > 0 && verwachteQ !== werkelijkeQ;
  const refQueryBody = _bouwCelQuery(verwachteQ || (req.query || ''), '(geen query)');
  const jijQueryBody = _bouwCelQuery(werkelijkeQ, '(geen query ontvangen)');

  // Variabelen — AC-8: bad wanneer !verdict.gelijk && verschillen > 0.
  const varsBad = !verdict.gelijk && Array.isArray(verdict.verschillen) && verdict.verschillen.length > 0;
  const verwachteVars = (rs && rs.verwachteVariabelen)  || req.variables || {};
  const werkelijkeVars = es.werkelijkeVariabelen || null;
  const refVarsBody = _bouwCelVariabelen(verwachteVars, '(geen variabelen)');
  const jijVarsBody = _bouwCelVariabelen(werkelijkeVars, '(geen variabelen ontvangen)');

  // Response — AC-8: bad wanneer !verdict.gelijk.
  const responseBad = !verdict.gelijk;
  const refHttp = typeof resp.httpStatus === 'number' ? resp.httpStatus : null;
  const refResponseBody = _bouwCelResponse(refHttp, resp.responseData == null ? null : resp.responseData);
  const eigHttp = typeof es.inboundHttpStatus === 'number' ? es.inboundHttpStatus : null;
  let werkelijkAntwoordParsed = es.werkelijkAntwoord;
  if (typeof werkelijkAntwoordParsed === 'string') {
    try { werkelijkAntwoordParsed = JSON.parse(werkelijkAntwoordParsed); }
    catch { /* laat als string */ }
  }
  const jijResponseBody = _bouwCelResponse(eigHttp, werkelijkAntwoordParsed == null ? null : werkelijkAntwoordParsed, '(geen antwoord ontvangen)');

  const secties = [
    {
      naam: 'Adres (adresboek-record)',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refAdresBodyMetUitleg),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, jijAdresBody),
    },
    {
      naam: 'Token (OAuth 2.0 client-credentials)',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refTokenBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, jijTokenBody),
    },
    {
      naam: 'Headers',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refHeadersBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, jijHeadersBody),
    },
    {
      naam: 'Query',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refQueryBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', queryBad, jijQueryBody),
    },
    {
      naam: 'Variabelen',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refVarsBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', varsBad, jijVarsBody),
    },
    {
      naam: 'Response',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refResponseBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', responseBad, jijResponseBody),
    },
  ];
  return renderToonAllesUitklap(nr, secties);
}

// Bouw de uitklap voor een ack-stap (notificatie ontvangen). Vijf secties:
// Adres, Token, Headers, Notificatie-payload, Antwoord.
//
// Ref-cellen: uit `refRec.ackDetail` (referentie-runner-shape:
// `{adresRecord, tokenBody, headers, payload, httpStatus, tokenUrl, pepUrl}`).
//
// Jij-cellen (ITEM-0198 Punt D + Beslispunt H, user-bevestigd 2026-07-21):
//   • Token en Headers uit de OPVANG-run (`eigRec.ackDetail.request.headers.*`,
//     opvang-runner-shape). Reden: de referentie-run self-playt naar de
//     flowtest-ontvanger (aud=flowtest, ref-trace), de opvang-run levert naar
//     het leverancier-endpoint (aud=jouw endpoint, opvang-trace). Hergebruik
//     van refDetail zou de leverancier verkeerde headers/aud tonen.
//   • Notificatie-payload BLIJFT `refPayload` (ontvangen == verzonden voor de
//     payload-body: de sandbox stuurt dezelfde payload naar beide ontvangers).
//     Zie AC-10.
//   • Antwoord uit `eigRec.ackDetail.httpStatus` + `eigRec.duurMs`.
//
// Jij-adres (ITEM-0198 Punt 1b): 7 velden symmetrisch met ref-cel en
// raadpleeg-jij-cel. Via-PEP: uit `eigDetail.adresRecord`. Direct-modus:
// alleen gegevensdienstId + notificatieEndpoint aanwezig → 5 overige velden
// tonen "(niet beschikbaar)". Resource-endpoint blijft uit de mode-store
// (ITEM-0194 AC-9): docker-internal `ref-za:*`/`developer-portaal:*` mag
// NOOIT lekken naar de jij-cel.
function _bouwAckUitklap(refRec, eigRec, nr) {
  const refDetail = (refRec && refRec.ackDetail) || {};
  const eigDetail = (eigRec && eigRec.ackDetail) || {};
  const refAdres  = refDetail.adresRecord || null;
  const eigAdres  = eigDetail.adresRecord || null;
  const refToken  = refDetail.tokenBody   || null;
  const refHead   = refDetail.headers     || null;
  const refPayload= refDetail.payload     || null;

  // ITEM-0198 · Punt D — opvang-run request-shape: trigger.js zet voor
  // triggerEchtEnd2End `request = {url, variables, headers: {Authorization:
  // 'Bearer <JWT>', 'Content-Type', X-B3-*}, query}`; voor
  // triggerDirectNaarLeverancier `request = {url, variables}` (GEEN headers).
  // De afwezigheid van `request.headers` is dus onze direct-modus-detector.
  const eigRequest    = eigDetail.request || {};
  const eigReqHeaders = eigRequest.headers || null;
  const eigAuthRaw    = (eigReqHeaders && eigReqHeaders.Authorization) || null;
  const eigTokenRaw   = eigAuthRaw ? _stripBearer(eigAuthRaw) : null;

  const refAdresBody = _bouwCelAdres(refAdres, refDetail.tokenUrl || null, refDetail.pepUrl || null, null);

  // ITEM-0194 · Blok C — uitleg-tekst LETTERLIJK bij de "Zo hoort het"-adrescel.
  // Waarom die afwijkt: de referentie-run stuurt de notificatie naar zichzelf
  // (self-play flowtest-ontvanger), de "Test met mijn software"-run stuurt naar
  // het leverancier-endpoint. `_bouwCelAdres` zelf blijft ongewijzigd; de
  // uitleg wordt hier direct onder de body toegevoegd binnen de `_cmpCel`-cel.
  const refAdresBodyMetUitleg = refAdresBody
    + `\n      <div class="lst-md-uitleg">De testsuite stuurt de referentie-notificatie naar zichzelf; de 'Test met mijn software'-run gaat naar jouw notificatieadres. Daardoor wijkt dit adres af.</div>`;

  // ITEM-0198 · Punt 1b (AC-1..AC-4) — Jij-adres: 7 velden.
  // Via-PEP: weergavenaam/description/systeemrolcode/tokenEndpoint/
  // authorizationEndpoint uit `eigAdres` (opvang-runner heeft
  // triggerUit.adresboek doorgegeven, zie opvang-runner r453-458).
  // Token-endpoint en PEP-endpoint via `_internNaarHost` (host-view): de
  // leverancier ziet `localhost:*`, niet de docker-internal hostnamen.
  // Resource-endpoint blijft uit de mode-store (ITEM-0194 AC-9): de door de
  // leverancier zelf geregistreerde `localhost:*`-URL — de opgevangen
  // `ref-za:*`-URL zou verwarrend zijn en de AC-9-regressietest breken.
  // Direct-modus: `eigAdres` heeft alleen gegevensdienstId + notificatieEndpoint;
  // de 5 overige velden tonen `(niet beschikbaar)` (eerlijk: bewust niet
  // opgeslagen door triggerDirectNaarLeverancier).
  const jijAdresBody = (() => {
    const agbEntry = (Array.isArray(state.agbs) && state.gekozenAgb)
      ? state.agbs.find((a) => a && a.agb === state.gekozenAgb)
      : null;
    const externEndpoint = (agbEntry && typeof agbEntry.externNotificatieEndpoint === 'string'
                            && agbEntry.externNotificatieEndpoint.trim() !== '')
      ? agbEntry.externNotificatieEndpoint
      : null;
    const gd = (eigAdres && eigAdres.gegevensdienstId)
      || (agbEntry && agbEntry.externGegevensdienstId)
      || (refAdres && refAdres.gegevensdienstId)
      || '(niet beschikbaar)';
    const wg = (eigAdres && eigAdres.weergavenaam)   || '(niet beschikbaar)';
    const de = (eigAdres && eigAdres.description)    || '(niet beschikbaar)';
    const sr = (eigAdres && eigAdres.systeemrolcode) || '(niet beschikbaar)';
    const tu = (eigAdres && eigAdres.tokenEndpoint)
      ? _internNaarHost(eigAdres.tokenEndpoint)
      : '(niet beschikbaar)';
    const pu = (eigAdres && eigAdres.authorizationEndpoint)
      ? _internNaarHost(eigAdres.authorizationEndpoint)
      : '(niet beschikbaar)';
    const ru = externEndpoint || '(niet beschikbaar)';
    return `
      <div class="lst-md-kv"><span class="k">gegevensdienstId</span><span class="v">${esc(gd)}</span></div>
      <div class="lst-md-kv"><span class="k">weergavenaam</span><span class="v">${esc(wg)}</span></div>
      <div class="lst-md-kv"><span class="k">description</span><span class="v">${esc(de)}</span></div>
      <div class="lst-md-kv"><span class="k">systeemrolcode</span><span class="v">${esc(sr)}</span></div>
      <div class="lst-md-kv"><span class="k">Token-endpoint</span><span class="v">${esc(tu)}</span></div>
      <div class="lst-md-kv"><span class="k">PEP-endpoint</span><span class="v">${esc(pu)}</span></div>
      <div class="lst-md-kv"><span class="k">Resource-endpoint</span><span class="v">${esc(ru)}</span></div>`;
  })();

  // ITEM-0198 · Punt D (AC-5..AC-8) — jij-token uit de opvang-run.
  // De aud in de leesbare payload-weergave staat in host-view via
  // `payloadOverride` (zelfde patroon als de raadpleeg-jij-token-cel in
  // `_bouwRaadUitklap`, ITEM-0195 AC-7). Zo is `aud` letterlijk gelijk aan de
  // Resource-endpoint in de jij-adrescel (AC-7). De "Toon ruwe token"-toggle
  // toont ALTIJD het ongewijzigde originele JWT (transparantielaag).
  // Direct-modus: geen Authorization-header → cel toont
  // `(geen token, direct ontvangen)`.
  const refTokenBody = _bouwCelToken(refToken, '(geen token beschikbaar)');
  const eigDecoded = _decodeVeilig(eigTokenRaw);
  const eigAudHostView = (eigDecoded && eigDecoded.payload && eigDecoded.payload.aud != null)
    ? _internNaarHost(eigDecoded.payload.aud)
    : null;
  const jijTokenBody = _bouwCelToken(
    eigTokenRaw,
    '(geen token, direct ontvangen)',
    eigAudHostView ? { aud: eigAudHostView } : null,
  );

  // ITEM-0198 · Punt D + Beslispunt H (AC-9) — jij-headers uit de opvang-run
  // (`eigReqHeaders`), NIET refRec.ackDetail.headers. Reden analoog aan het
  // token: de referentie-run heeft andere Authorization (aud=flowtest) en
  // andere X-B3-tracing-waarden. Hergebruik van refDetail.headers zou de
  // leverancier de headers van de referentie-run tonen in plaats van die van
  // zijn eigen opvang. Direct-modus: `request.headers` afwezig →
  // `(geen headers, direct ontvangen)`.
  const refHeadersBody = _bouwCelHeaders(refHead, '(geen headers)');
  const jijHeadersBody = _bouwCelHeaders(eigReqHeaders, '(geen headers, direct ontvangen)');

  // ITEM-0198 · AC-10 — payload BLIJFT gedeeld. De sandbox stuurt exact
  // dezelfde payload-body naar zowel de flowtest-ontvanger (referentie) als
  // het leverancier-endpoint (opvang). "Ontvangen == verzonden" geldt voor
  // de payload — dat is de kern-invariant die ITEM-0193 GAP-1 sloot.
  const refPayloadBody = _bouwCelNotifPayload(refPayload, '(payload niet beschikbaar)');
  const jijPayloadBody = _bouwCelNotifPayload(refPayload, '(payload niet ontvangen)');

  const refAntwoordBody = _bouwCelAntwoordRef();
  const eigHttp = typeof eigDetail.httpStatus === 'number' ? eigDetail.httpStatus : null;
  const eigDuur = typeof eigRec?.duurMs === 'number' ? eigRec.duurMs : null;
  const jijAntwoordBody = _bouwCelAntwoordJij(eigHttp, eigDuur);

  const secties = [
    {
      naam: 'Adres (adresboek-record)',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refAdresBodyMetUitleg),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, jijAdresBody),
    },
    {
      naam: 'Token (OAuth 2.0 client-credentials)',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refTokenBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software (ontvangen)', false, jijTokenBody),
    },
    {
      naam: 'Headers',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refHeadersBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software (ontvangen)', false, jijHeadersBody),
    },
    {
      naam: 'Notificatie-payload',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refPayloadBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software (ontvangen)', false, jijPayloadBody),
    },
    {
      naam: 'Antwoord',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refAntwoordBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, jijAntwoordBody),
    },
  ];
  return renderToonAllesUitklap(nr, secties);
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0211 · "Toon alle informatie"-uitklap voor de bronhouder-run
// ───────────────────────────────────────────────────────────────────
// De afnemer-run (notificatie NAAR jouw software) heeft sinds ITEM-0193 per
// stap een "Toon alle informatie"-uitklap via `_bouwAckUitklap` /
// `_bouwRaadUitklap`. De bronhouder-run (notificatie VAN jouw software) had
// alleen een statusregel + veldvergelijking. ITEM-0211 haalt de gelijkstand
// terug met drie helpers, één per stap, in dezelfde CSS-taal (`lst-cmp-*`,
// `lst-toon-alles`, `lst-md-*`) zodat beide sporen identiek aanvoelen.
//
// Waarom een aparte helper i.p.v. `_bouwRaadUitklap` (afnemer)?
//   • De afnemer-shape leest `werkelijkToken` / `werkelijkeHeaders` /
//     `werkelijkeQuery` / `werkelijkeVariabelen` / `werkelijkAntwoord` van
//     de OPVANG-run (opvang-runner shape). De bronhouder-runner heeft die
//     velden NIET — bronhouder-stap-shape is `stap.request.*` en
//     `stap.response.*` (zie bronhouder-runner.js `stap2.request`/`stap2.response`).
//   • De afnemer-uitklap gebruikt `verdict.gelijk`/`verdict.verschillen` voor
//     bad-markering per veld. De bronhouder-run heeft geen verdict-object;
//     de veldvergelijking staat in `renderBronhouderStap2` ernaast. De
//     bronhouder-uitklap is puur transparantie zonder bad-cellen.
//
// Gedeelde cel-builders (hergebruikt): `_bouwCelHeaders`, `_bouwCelQuery`,
// `_bouwCelVariabelen`, `_bouwCelResponse`, `_bouwCelNotifPayload`,
// `_bouwCelToken`, `_cmpCel`, `_cmpSectie`, `renderToonAllesUitklap`.
// ═══════════════════════════════════════════════════════════════════

// AC-1/2 — stap 1: notificatie-ontvangst.
// Bron per veld (bronhouder-runner.js r548-557 + bronhouder-ontvanger.js r311-319):
//   • ontvangenPayload      : entry.payload (volledige notificatie-payload)
//   • headers               : entry.headers (incl. authorization + x-b3-*)
//   • viaPep                : entry.viaPep (bool)
//   • inboundTraceId        : entry.headers['x-b3-traceid']
//   • opvangEndpoint        : ctx.ontvangstEndpoint (server.js zet dit)
// Bij ontbreken (bv. stap overgeslagen) → "(niet beschikbaar)"; NOOIT een
// verzonnen waarde (AC-2 eerlijk).
function _bouwBronhouderStap1Uitklap(refStap, eigStap, nr) {
  const rs = refStap || {};
  const es = eigStap || {};

  // Payload — de volledige ontvangen JSON. Bij ontbrekende payload:
  // eerlijke leegtoestand.
  const refPayload = rs.ontvangenPayload || null;
  const eigPayload = es.ontvangenPayload || null;
  const refPayloadBody = _bouwCelNotifPayload(refPayload, '(payload niet beschikbaar)');
  const eigPayloadBody = _bouwCelNotifPayload(eigPayload, '(payload niet beschikbaar)');

  // Notificatie-metadata (eventType, afzenderID/IDType, ontvangerID/IDType,
  // subjectList) — samenvatting boven de ruwe payload.
  function _metaCel(payload) {
    if (!payload || typeof payload !== 'object') {
      return `<div class="text-muted" style="font-size:.82rem">(notificatie-metadata niet beschikbaar)</div>`;
    }
    const et  = payload.eventType    || '(niet beschikbaar)';
    const az  = payload.afzenderID   || '(niet beschikbaar)';
    const azt = payload.afzenderIDType || '(niet beschikbaar)';
    const on  = payload.ontvangerID  || '(niet beschikbaar)';
    const ont = payload.ontvangerIDType || '(niet beschikbaar)';
    const sl  = Array.isArray(payload.subjectList) ? payload.subjectList : [];
    const sub = (sl[0] && sl[0].subject)  || '(niet beschikbaar)';
    const rid = (sl[0] && sl[0].recordID) || '(niet beschikbaar)';
    return `
      <div class="lst-md-kv"><span class="k">eventType</span><span class="v">${esc(et)}</span></div>
      <div class="lst-md-kv"><span class="k">afzenderID</span><span class="v">${esc(az)}</span></div>
      <div class="lst-md-kv"><span class="k">afzenderIDType</span><span class="v">${esc(azt)}</span></div>
      <div class="lst-md-kv"><span class="k">ontvangerID</span><span class="v">${esc(on)}</span></div>
      <div class="lst-md-kv"><span class="k">ontvangerIDType</span><span class="v">${esc(ont)}</span></div>
      <div class="lst-md-kv"><span class="k">subjectList[0].subject</span><span class="v">${esc(sub)}</span></div>
      <div class="lst-md-kv"><span class="k">subjectList[0].recordID</span><span class="v">${esc(rid)}</span></div>`;
  }
  const refMetaBody = _metaCel(refPayload);
  const eigMetaBody = _metaCel(eigPayload);

  // Headers — inclusief authorization + x-b3-*. Bij ontbrekende headers
  // (bv. overgeslagen stap): eerlijke leegtoestand.
  const refHeaders = rs.headers || null;
  const eigHeaders = es.headers || null;
  const refHeadersBody = _bouwCelHeaders(refHeaders, '(geen headers beschikbaar)');
  const eigHeadersBody = _bouwCelHeaders(eigHeaders, '(geen headers beschikbaar)');

  // Token (ontvangen Bearer uit authorization-header). Zowel Authorization
  // met hoofdletter als lowercase kunnen in de headers zitten (headers zijn
  // door bronhouder-ontvanger.normaliseerHeaders al lowercase gemaakt, maar
  // de referentie-mock zet ze soms met hoofdletter). Case-insensitief lezen.
  function _authUit(headers) {
    if (!headers || typeof headers !== 'object') return null;
    return headers['authorization'] || headers['Authorization'] || null;
  }
  const refTokenRaw = _stripBearer(_authUit(refHeaders));
  const eigTokenRaw = _stripBearer(_authUit(eigHeaders));
  const refTokenBody = _bouwCelToken(refTokenRaw, '(geen token, direct ontvangen)');
  const eigTokenBody = _bouwCelToken(eigTokenRaw, '(geen token, direct ontvangen)');

  // Route + inbound trace + opvang-endpoint.
  function _routeCel(stap) {
    if (!stap || typeof stap !== 'object') {
      return `<div class="text-muted" style="font-size:.82rem">(route niet beschikbaar)</div>`;
    }
    const route = stap.viaPep === true
      ? 'via PEP'
      : stap.viaPep === false
        ? 'Direct, geen PEP-tussenkomst'
        : '(niet beschikbaar)';
    const trace = stap.inboundTraceId || '(niet beschikbaar)';
    const endpoint = stap.opvangEndpoint ? _internNaarHost(stap.opvangEndpoint) : '(niet beschikbaar)';
    return `
      <div class="lst-md-kv"><span class="k">route</span><span class="v">${esc(route)}</span></div>
      <div class="lst-md-kv"><span class="k">X-B3-TraceId</span><span class="v">${esc(trace)}</span></div>
      <div class="lst-md-kv"><span class="k">ontvangst-endpoint</span><span class="v">${esc(endpoint)}</span></div>`;
  }
  const refRouteBody = _routeCel(rs);
  const eigRouteBody = _routeCel(es);

  const secties = [
    {
      naam: 'Notificatie-metadata',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refMetaBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigMetaBody),
    },
    {
      naam: 'Notificatie-payload (volledig)',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refPayloadBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigPayloadBody),
    },
    {
      naam: 'Token (uit Authorization-header)',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refTokenBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigTokenBody),
    },
    {
      naam: 'Ontvangen headers',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refHeadersBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigHeadersBody),
    },
    {
      naam: 'Route',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refRouteBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigRouteBody),
    },
  ];
  return renderToonAllesUitklap(nr, secties);
}

// AC-3/4/5 — stap 2: raadpleging leverancier-LR.
// Bron per veld (bronhouder-runner.js r737-772 + ITEM-0211 verrijking):
//   • queryId               : stap2.queryId
//   • queryTemplate/query   : stap2.queryTemplate / stap2.request.query
//   • variables             : stap2.variables / stap2.request.variables
//   • leverancierEndpoint   : stap2.leverancierEndpoint (resourceEndpointuri)
//   • pepEntrypoint         : stap2.pepEntrypoint (PEP AAN) / null (PEP UIT)
//   • request.targetUrl     : de daadwerkelijke URL waar de POST heenging
//   • request.headers       : de HTTP-headers die naar de LR zijn gestuurd
//   • request.tokenBody     : raw Bearer-token (PEP AAN) of null (PEP UIT)
//   • response.httpStatus   : HTTP-status van de LR-response
//   • response.responseData : body.data uit de LR-response
//   • responseBody          : ruwe body incl. errors[] (fallback voor uitklap)
function _bouwBronhouderStap2Uitklap(refStap, eigStap, nr) {
  const rs = refStap || {};
  const es = eigStap || {};

  // Query-id + query + variabelen — voor beide runs.
  const refQuery = (rs.request && rs.request.query) || rs.queryTemplate || '';
  const eigQuery = (es.request && es.request.query) || es.queryTemplate || '';
  const refVars  = (rs.request && rs.request.variables) || rs.variables || null;
  const eigVars  = (es.request && es.request.variables) || es.variables || null;
  const refQueryBody = _bouwCelQuery(refQuery, '(geen query beschikbaar)');
  const eigQueryBody = _bouwCelQuery(eigQuery, '(geen query beschikbaar)');
  const refVarsBody  = _bouwCelVariabelen(refVars, '(geen variabelen beschikbaar)');
  const eigVarsBody  = _bouwCelVariabelen(eigVars, '(geen variabelen beschikbaar)');

  // Endpoint — welke URL werd effectief aangeroepen.
  function _endpointCel(stap) {
    if (!stap || typeof stap !== 'object') {
      return `<div class="text-muted" style="font-size:.82rem">(endpoint niet beschikbaar)</div>`;
    }
    const via = stap.viaPep === true
      ? 'via PEP'
      : stap.viaPep === false
        ? 'Direct, geen PEP-tussenkomst'
        : '(niet beschikbaar)';
    const target = (stap.request && stap.request.targetUrl) || null;
    const targetLabel = target ? _internNaarHost(target) : '(niet beschikbaar)';
    const pepEp  = stap.pepEntrypoint ? _internNaarHost(stap.pepEntrypoint) : '(niet van toepassing)';
    const lr     = stap.leverancierEndpoint ? _internNaarHost(stap.leverancierEndpoint) : '(niet beschikbaar)';
    const gd     = stap.gegevensdienstId || '(niet beschikbaar)';
    return `
      <div class="lst-md-kv"><span class="k">Route</span><span class="v">${esc(via)}</span></div>
      <div class="lst-md-kv"><span class="k">POST-URL (effectief)</span><span class="v">${esc(targetLabel)}</span></div>
      <div class="lst-md-kv"><span class="k">Leverancier-LR</span><span class="v">${esc(lr)}</span></div>
      <div class="lst-md-kv"><span class="k">PEP-entrypoint</span><span class="v">${esc(pepEp)}</span></div>
      <div class="lst-md-kv"><span class="k">gegevensdienstId</span><span class="v">${esc(gd)}</span></div>`;
  }
  const refEndpointBody = _endpointCel(rs);
  const eigEndpointBody = _endpointCel(es);

  // Token — raw Bearer (bij PEP AAN) + tokenMeta-samenvatting.
  function _tokenCel(stap) {
    if (!stap || typeof stap !== 'object') {
      return `<div class="text-muted" style="font-size:.82rem">(token niet beschikbaar)</div>`;
    }
    const raw = (stap.request && stap.request.tokenBody) || null;
    if (!raw) {
      const meta = stap.tokenMeta;
      if (!meta) {
        return `<div class="text-muted" style="font-size:.82rem">(geen token, directe call, PEP UIT)</div>`;
      }
      // Meta zonder raw token — toon endpoint/audience/scope/subject.
      const ep  = meta.endpoint || '(niet beschikbaar)';
      const aud = meta.audience || '(niet beschikbaar)';
      const sc  = meta.scope    || '(niet beschikbaar)';
      const sub = meta.subject  || '(niet beschikbaar)';
      return `
        <div class="lst-md-kv"><span class="k">Token-endpoint</span><span class="v">${esc(ep)}</span></div>
        <div class="lst-md-kv"><span class="k">audience</span><span class="v">${esc(aud)}</span></div>
        <div class="lst-md-kv"><span class="k">scope</span><span class="v">${esc(sc)}</span></div>
        <div class="lst-md-kv"><span class="k">subject</span><span class="v">${esc(sub)}</span></div>`;
    }
    return _bouwCelToken(raw, '(geen token beschikbaar)');
  }
  const refTokenBody = _tokenCel(rs);
  const eigTokenBody = _tokenCel(es);

  // Headers.
  const refHeaders = (rs.request && rs.request.headers) || null;
  const eigHeaders = (es.request && es.request.headers) || null;
  const refHeadersBody = _bouwCelHeaders(refHeaders, '(geen headers beschikbaar)');
  const eigHeadersBody = _bouwCelHeaders(eigHeaders, '(geen headers beschikbaar)');

  // Response — VOLLEDIGE ruwe response van de LR (inclusief errors[] als
  // die er zijn). Als `responseBody` (raw) bestaat gebruiken we die,
  // anders `response.responseData`.
  const refHttp = (rs.response && rs.response.httpStatus) || rs.httpStatus || null;
  const eigHttp = (es.response && es.response.httpStatus) || es.httpStatus || null;
  const refBody = rs.responseBody != null
    ? rs.responseBody
    : (rs.response && rs.response.responseData != null ? { data: rs.response.responseData } : null);
  const eigBody = es.responseBody != null
    ? es.responseBody
    : (es.response && es.response.responseData != null ? { data: es.response.responseData } : null);
  const refResponseBody = _bouwCelResponse(refHttp, refBody, '(geen response beschikbaar)');
  const eigResponseBody = _bouwCelResponse(eigHttp, eigBody, '(geen response beschikbaar)');

  const secties = [
    {
      naam: 'Endpoint (waar ging de raadpleging heen)',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refEndpointBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigEndpointBody),
    },
    {
      naam: 'Token (OAuth 2.0 client-credentials)',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refTokenBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigTokenBody),
    },
    {
      naam: 'Meegestuurde headers',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refHeadersBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigHeadersBody),
    },
    {
      naam: 'GraphQL-query',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refQueryBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigQueryBody),
    },
    {
      naam: 'Variabelen',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refVarsBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigVarsBody),
    },
    {
      naam: 'Response (volledig, ruw)',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refResponseBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigResponseBody),
    },
  ];
  return renderToonAllesUitklap(nr, secties);
}

// AC-6 — stap 3: response-toets. Toont de toets-details: het gecorreleerde
// record dat is getoetst, eventuele errors, en de motor-uitkomst per regel
// (die staat al in `renderRegelToetsing` — hier hergebruikt).
// Bron per veld (bronhouder-runner.js r812-813 + r853):
//   • stap3.record         : het gecorreleerde LR-record (na eerste-match)
//   • stap3.errors         : errors uit toetsResponse (vorm/correlatie)
//   • stap3.regelToetsing  : uitkomst van de spec-regelmotor (LRG-toetsen)
function _bouwBronhouderStap3Uitklap(refStap, eigStap, nr) {
  const rs = refStap || {};
  const es = eigStap || {};

  function _errorsCel(errors) {
    if (!Array.isArray(errors) || errors.length === 0) {
      return `<div class="text-muted" style="font-size:.82rem">(geen toets-fouten, vorm en correlatie in orde)</div>`;
    }
    const items = errors.map((e) => `<li>${esc(String(e))}</li>`).join('');
    return `<ul class="lst-errors">${items}</ul>`;
  }
  function _recordCel(record) {
    if (!record || typeof record !== 'object') {
      return `<div class="text-muted" style="font-size:.82rem">(geen gecorreleerd record beschikbaar)</div>`;
    }
    let tekst;
    try { tekst = JSON.stringify(record, null, 2); }
    catch { tekst = String(record); }
    return `<pre class="lst-md-pre">${esc(tekst)}</pre>`;
  }
  function _regelsCel(rt) {
    if (!rt || typeof rt !== 'object') {
      return `<div class="text-muted" style="font-size:.82rem">(regeltoetsing niet uitgevoerd)</div>`;
    }
    // Hergebruik `renderRegelToetsing` voor de per-regel-lijst; wikkel in de
    // cel-body zodat de sectie-kop van _cmpSectie de titel draagt.
    return renderRegelToetsing(rt);
  }

  const refErrorsBody = _errorsCel(rs.errors);
  const eigErrorsBody = _errorsCel(es.errors);
  const refRecordBody = _recordCel(rs.record);
  const eigRecordBody = _recordCel(es.record);
  const refRegelsBody = _regelsCel(rs.regelToetsing);
  const eigRegelsBody = _regelsCel(es.regelToetsing);

  const secties = [
    {
      naam: 'Toets-fouten (vorm + correlatie)',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refErrorsBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigErrorsBody),
    },
    {
      naam: 'Gecorreleerd record (waarop de regelmotor draait)',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refRecordBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigRecordBody),
    },
    {
      naam: 'Regeltoetsing (spec-regelmotor)',
      refCelHtml: _cmpCel('ref', 'Voorbeeldrun', false, refRegelsBody),
      jijCelHtml: _cmpCel('jij', 'Jouw software', false, eigRegelsBody),
    },
  ];
  return renderToonAllesUitklap(nr, secties);
}

function veldWaarde(data, pad) {
  if (!data || typeof data !== 'object') return null;
  const delen = String(pad).split('.');
  let cur = data;
  for (const d of delen) {
    if (cur == null || typeof cur !== 'object') return null;
    cur = cur[d];
  }
  if (cur == null) return null;
  if (typeof cur === 'object') return null;
  return cur;
}

function renderVeldToelichting(verschillen, refStap) {
  if (!verschillen || verschillen.length === 0) return '';
  const eerste = verschillen[0];
  const queryId = refStap && refStap.queryId ? refStap.queryId : 'de raadpleeg-query';
  const oplossing = eerste.reden === 'ontbreekt'
    ? `Voeg veld <code>${esc(eerste.veld)}</code> toe aan je selectieset in ${esc(queryId)}.`
    : `Controleer de waarde van <code>${esc(eerste.veld)}</code>: het ijkpunt geeft <code>${esc(eerste.verwacht)}</code>, jouw software gaf <code>${esc(String(eerste.kreeg))}</code>.`;
  const extras = verschillen.length > 1
    ? `<span class="lst-fix">Nog ${verschillen.length - 1} veld${verschillen.length - 1 === 1 ? '' : 'en'} wijken af; corrigeer één voor één.</span>`
    : '';
  return `
    <div class="lst-toel">
      <b>Verschil op veld <code>${esc(eerste.veld)}</code>.</b>
      <span class="lst-fix">${oplossing}</span>
      ${extras}
    </div>`;
}

// ── Bindings ─────────────────────────────────────────────────────────
// ITEM-0203 AC-4/AC-8/AC-11 — bindCasusSelect: bij elke casus-wissel:
//   1. state.gekozenCasus bijwerken;
//   2. state.gekozenAgb afleiden via agbVoorCasus (Optie A: casus dicteert
//      AGB; console.warn bij geen aanbieder);
//   3. renderSituatieDropdown opnieuw draaien voor datagestuurde
//      enable/disable van situatie-opties (AC-10-behoud/wisseling).
function bindCasusSelect() {
  const sel = $('lst-casus');
  if (!sel || sel._lstBound) return;
  sel._lstBound = true;
  sel.addEventListener('change', () => {
    // ITEM-0212 AC-6 — de browser heeft sel.value AL gewijzigd voordat deze
    // handler draait; state.gekozenCasus bevat nog de oude waarde. Bij
    // Annuleren moeten we sel.value expliciet terugzetten (QA-A4).
    const nieuweCasus = sel.value;
    if (nieuweCasus === state.gekozenCasus) return;
    const doeWissel = () => _voerCasusWisselDoor(nieuweCasus);
    if (luisterState && luisterState.actief) {
      _toonWisselBevestiging(
        async () => {
          try { await stopLuisterSessieVoorTest(); } catch (_) { /* stille stop */ }
          doeWissel();
        },
        // Annuleren: sel.value terugzetten op state.gekozenCasus zodat de
        // dropdown zichtbaar de oude waarde toont (QA-A4). Verder niets
        // wijzigen — luister-sessie ongemoeid, cache intact.
        () => {
          try { sel.value = state.gekozenCasus; } catch (_) { /* stille */ }
        },
      );
      return;
    }
    doeWissel();
  });
}

// ITEM-0212 AC-3/AC-5/AC-6 — voer de casus-wissel daadwerkelijk door.
// Cache-invalidatie via de sleutel: _getRefCache() retourneert null zodra
// state.gekozenCasus mismatcht. eigenResultaat expliciet legen zodat de
// vergelijker-kolom "Jouw software" niet vervuild raakt. Placeholder-tekst
// terugplaatsen zodat de gebruiker ziet wat er nu moet gebeuren.
function _voerCasusWisselDoor(nieuweCasus) {
  state.gekozenCasus = nieuweCasus;
  const agb = agbVoorCasus(state.gekozenCasus, state.data);
  if (agb) {
    state.gekozenAgb = agb;
  } else {
    state.gekozenAgb = '';
    console.warn(
      `[losse-situatie-testen] geen aanbieder-AGB af te leiden voor casus ${state.gekozenCasus}`,
    );
  }
  // ITEM-0212 AC-3 — eigenResultaat legen (niet de uitkomst van de vorige
  // casus laten hangen in de "Jouw software"-kolom).
  state.eigenResultaat = null;
  renderSituatieDropdown();
  // ITEM-0204 AC-2 — rolbalk bijwerken bij casus-wissel (code-pad B).
  renderRolbalk();
  // ITEM-0212 AC-5 — resultaatzone terug naar de instructie-placeholder.
  _resetTestResultaatNaarPlaceholder();
}
function bindRunKnoppen() {
  const knopRef = $('lst-run-ref');
  if (knopRef && !knopRef._lstBound) {
    knopRef._lstBound = true;
    knopRef.addEventListener('click', runReferentie);
  }
  const knopTest = $('lst-run-test');
  if (knopTest && !knopTest._lstBound) {
    knopTest._lstBound = true;
    knopTest.addEventListener('click', runVergelijker);
  }
}

// ── Init ────────────────────────────────────────────────────────────
async function initPagina() {
  if (typeof window !== 'undefined' && !window._cflApi) {
    console.error('[losse-situatie-testen] window._cflApi ontbreekt (laadvolgorde-fout)');
  }
  // Reset state.
  state.agbs = [];
  state.flows = [];
  state.gekozenAgb = '';
  state.gekozenFlowId = '';
  // ITEM-0203 AC-8 — reset casus-state.
  state.gekozenCasus = '';
  state.data = null;
  state.lrAan = false;
  state.notificatieModus = 'via-pep';
  state.tab = 'ref';
  state.onboard = false;
  // ITEM-0212 AC-2 — reset de referentie-cache bij pagina-init.
  state._refCache = null;
  state.eigenResultaat = null;

  // Reset _cflApi.state voor de gedeelde helpers.
  const cflState = api().state;
  if (cflState) {
    cflState.gekozen = null;
    cflState.mode = 'gefaked';
    cflState.opvangActief = false;
    if (api().stopLuisterPoll) api().stopLuisterPoll();
    cflState.luisterActief = false;
    cflState.luisterAgb = null;
    cflState.luisterFlowId = null;
    cflState.luisterAantalResultaten = 0;
  }

  bindCasusSelect();
  bindSituatieDropdown();
  bindTabs();
  bindRunKnoppen();
  if (api().bindStapToggle) api().bindStapToggle();

  const foutEl = $('lst-fout');
  const foutTekst = $('lst-fout-tekst');
  try {
    state.lrAan = await haalLrSwitchStand();
    state.notificatieModus = await haalNotificatieModus();
    if (cflState) cflState.lrAan = state.lrAan;
    renderLrIndicator(state.lrAan);
    renderNotificatieIndicator(state.notificatieModus);
    const [agbs, flows] = await Promise.all([haalAgbOverzicht(), haalFlows()]);
    state.agbs = agbs;
    state.flows = Array.isArray(flows) ? flows : [];
    // ITEM-0206 A3 — de reis-catalogus init-call (haalReisCatalogus) is
    // vervallen. Sinds ITEM-0206 AC-4/AC-5 leest het "Registreer record"-vak
    // rechtstreeks uit state.data + KLASSE_VELDSPEC (casus-model pipeline),
    // dus /api/reis/catalogus is geen dependency meer. De functie zelf is
    // ook uit de source verwijderd; state.reisCatalogus blijft niet meer bestaan.
    // ITEM-0203 AC-3 — voorbeelddata ophalen voor de kiezer. Fetchfout laat
    // de rest van de init doorgaan (best-effort), maar toont de foutbanner
    // en levert een lege casus-lijst (renderCasusSelect handelt dat af).
    try {
      state.data = await haalVoorbeelddata();
    } catch (dataErr) {
      state.data = null;
      if (foutEl && foutTekst) {
        foutTekst.textContent = 'Kon voorbeelddata niet ophalen: '
          + (dataErr.message || String(dataErr));
        foutEl.style.display = 'flex';
      }
    }
    // ITEM-0203 AC-8/AC-11 — default-casus + afgeleide AGB.
    state.gekozenCasus = DEFAULT_CASUS_LST;
    const defAgb = agbVoorCasus(state.gekozenCasus, state.data);
    if (defAgb) {
      state.gekozenAgb = defAgb;
    } else {
      state.gekozenAgb = '';
      console.warn(
        `[losse-situatie-testen] geen aanbieder-AGB af te leiden voor casus ${state.gekozenCasus}`,
      );
    }
    state.onboard = heeftAangeslotenAgb(state.agbs);
    zetOnboardAttribuut();
    if (foutEl && state.data) foutEl.style.display = 'none';
    renderCasusSelect();
    renderSituatieDropdown();
    // ITEM-0204 AC-2 — rolbalk initieel vullen (code-pad A: init).
    renderRolbalk();
    // Start altijd op tab "Zo hoort het" (AC-1).
    zetTab('ref');
  } catch (err) {
    if (foutEl && foutTekst) {
      foutTekst.textContent = err.message || String(err);
      foutEl.style.display = 'flex';
    }
  }
}

if (typeof window !== 'undefined') {
  window._lstInitFn = initPagina;
  window.init_losse_situatie_testen = initPagina;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    _internal: {
      filterLeverancierAgbs,
      waardenGelijk,
      isAgbAangesloten,
      isAgbBronhouderAangesloten,
      heeftAangeslotenAgb,
      // ITEM-0203 — casus↔situatie-kiezer helpers.
      SITUATIE_FIXTURE,
      DEFAULT_CASUS_LST,
      situatieBeschikbaar,
      disabledTekstVoor,
      agbVoorCasus,
      haalVoorbeelddata,
      renderCasusSelect,
      renderSituatieDropdown,
      bindCasusSelect,
      // ITEM-0212 — referentie-cache met geldigheidssleutel + wissel-helpers.
      _getRefCache,
      _setRefCache,
      _resetTestResultaatNaarPlaceholder,
      _toonWisselBevestiging,
      _voerSituatieWisselDoor,
      _voerCasusWisselDoor,
      state,
      // ITEM-0178 Deel C — luister-sessie-state + helpers.
      luisterState,
      LUISTER_POLL_MS,
      startLuisterSessieVoorTest,
      stopLuisterSessieVoorTest,
      _startLuisterPoll,
      _stopLuisterPoll,
      _pollLuisterStatus,
      _renderLaatsteLuisterResultaat,
      bijwerkSpoorUi,
      // ITEM-0178 Deel A — invulinstructies-render.
      renderInvulInstructies,
      _renderInvulKlasse,
      _lrVeldCatalogus,
      // ITEM-0201 — console-state-helpers (reis-catalogus + fixture-lookup
      // zijn na ITEM-0206 A3 verwijderd; het registreer-vak leest via de
      // casus-model-pipeline uit state.data).
      _zetConsoleToestand,
      // ITEM-0206 — casus-AGB-check helpers (E3).
      _isCasusAgbAangesloten,
      _renderCasusAgbBanner,
      _LST_CONSOLE_STATES,
      _LST_STATE_ICON,
      _consoleKlasseVoorEindoordeel,
      _consoleTitelVoorEindoordeel,
      // ITEM-0213 — waitline-in-place-update na binnenkomend resultaat.
      _zetWaitlineNaResultaat,
      _renderConsoleListenBody,
      _renderConsoleIdleBody,
      _verplaatsRunTestNaarConsole,
      _verplaatsRunTestNaarKnopbalk,
      haalLrSwitchStand,
      haalNotificatieModus,
      renderLrIndicator,
      renderNotificatieIndicator,
      zichtbareFlows,
      situatieNaam,
      situatieRichting,
      situatieSubtekst,
      veldParen,
      veldWaarde,
      vergelijkStap,
      // ITEM-0177 — afnemer-vergelijker op VERZOEK-as (variabelen + query).
      isAfnemerStap,
      variabeleParen,
      vergelijkAfnemerStap,
      // ITEM-0193 — nieuwe "Toon alle informatie"-uitklap-renderers en
      // cell-builders (geëxporteerd voor unit-tests: bad-klasse-koppeling,
      // leegtoestand, ack-hergebruik van refRec.ackDetail).
      renderToonAllesUitklap,
      _bouwRaadUitklap,
      _bouwAckUitklap,
      _bouwCelAdres,
      _bouwCelAdresJij,
      _bouwCelToken,
      _bouwCelHeaders,
      _bouwCelQuery,
      _bouwCelVariabelen,
      _bouwCelResponse,
      _bouwCelNotifPayload,
      _stripBearer,
      // ITEM-0195 — host-view URL-vertaling voor de raadpleeg-jij-adrescel.
      _internNaarHost,
      telAfwijkendeStappen,
      eersteResultaatRecord,
      renderVergelijker,
      // ITEM-0175 — bronhouder-vergelijker + run-orchestrator + eindoordeel-
      // label; via `_internal` geëxporteerd zodat de fetch-mock- en render-
      // tests de echte functies kunnen aanroepen (source-asserts alleen zijn
      // onvoldoende voor routing-AC's, zie QA-refinement).
      renderBronhouderVergelijker,
      renderBronhouderStap1,
      renderBronhouderStap2,
      renderBronhouderStap3,
      // ITEM-0211 — "Toon alle informatie"-uitklap-helpers voor de bronhouder-
      // run (spiegel van de afnemer-uitklappen ITEM-0193). Elk retourneert
      // een compleet <details>-fragment; hergebruikt de bestaande cel-builders
      // (`_bouwCelHeaders`, `_bouwCelQuery`, `_bouwCelVariabelen`,
      // `_bouwCelResponse`, `_bouwCelNotifPayload`, `_bouwCelToken`).
      _bouwBronhouderStap1Uitklap,
      _bouwBronhouderStap2Uitklap,
      _bouwBronhouderStap3Uitklap,
      // ITEM-0178 Deel B — regeltoetsings-render + aggregatie.
      renderRegelToetsing,
      _aggregeerRegelUitkomsten,
      _regelUitkomstLabel,
      _regelUitkomstKlasse,
      // ITEM-0209 — runReferentie geëxporteerd voor unit-tests van de
      // casus-parametrisatie (body-inhoud van beide fetch-takken).
      runReferentie,
      runVergelijker,
      eindoordeelLabel,
      renderVeldToelichting,
      renderAckVergelijking,
      zetTab,
      // ITEM-0165 — master-detail renderers voor de referentie-tab.
      renderReferentieResultaat,
      renderAckDetailPane,
      renderRaadDetailPane,
      // ITEM-0173 Fase 2c — response-toets renderer voor de bronhouder-
      // referentie (stap 3 als kind: 'toets').
      renderToetsDetailPane,
      renderAdresSectie,
      renderTokenSectie,
      renderTokenSectieFallback,
      renderHeadersSectie,
      renderQuerySectie,
      renderVariabelenSectie,
      renderVerzondenNotificatieSectie,
      renderResponseSectie,
      renderFoutBlok,
      tokenSamvatRijen,
      renderNavRow,
      // ITEM-0171 — labelmap + helper geëxporteerd voor de drift-guard-test
      // (kruist keys met de eventTypes uit flow-s1.js/flow-s2.js).
      NOTIF_LABEL_MAP,
      NOTIF_LABEL_FALLBACK,
      notifLabelVoorEventType,
      // ITEM-0204 — rolbalk-helpers + codelijst-constanten voor unit-tests
      // (jouwRol per spoor, verwacht per situatie-type, COD163/COD578
      // drift-guard).
      COD578_LEVERINGSVORM_LABEL,
      COD578_LEVERINGSVORM_KORT,
      COD163_ZORGPROFIEL_LABEL,
      // ITEM-0205 — codelijst-constanten voor de Voorbeeldrun-veldtabellen +
      // drift-guard-tests. Elke constante is letterlijk uit de spec-MD.
      COD165_SOORT_TOEWIJZING_LABEL,
      COD260_JA_NEE_LABEL,
      COD172_REDEN_INTREKKING_LABEL,
      COD755_ETMALEN_LABEL,
      COD1005_REDEN_BEEIND_LABEL,
      COD1006_REDEN_UITSTEL_LABEL,
      COD1007_REDEN_AFSTEL_LABEL,
      COD167_LEVERINGSSTATUS_LABEL,
      COD168_STATUS_CLASSIF_LABEL,
      COD1008_EENHEID_LABEL,
      COD1009_FREQUENTIE_LABEL,
      COD1010_TOESLAGREDEN_LABEL,
      // ITEM-0205 — veldspec + render-helpers voor de Voorbeeldrun-tab
      // (renderKlasseVeldTabel wordt door ITEM-0206 hergebruikt voor de
      // vergelijker-kolom "Voorbeeldrun").
      KLASSE_VELDSPEC,
      renderKlasseVeldTabel,
      _klasseBlokkenVoorFlowId,
      // ITEM-0206 E4 — vergelijker-response-extractor + klasse-blok-renderer.
      _klasseBlokkenUitBronhouderResponse,
      _renderKlasseVergelijkerBlok,
      _nlDatum,
      _nlDatumTijd,
      _decodeerDatum,
      _decodeerDatumTijd,
      _formatPercentageTweeDecimalen,
      _rolbalkRecordVoor,
      _jouwRolTekst,
      _verwachtTekst,
      _verwachtVerzoek,
      _verwachtLevering,
      _verwachtBehandeling,
      _verwachtUitstel,
      _verwachtAfstel,
      _verwachtToewijzing,
      _percentageBijVerzoek,
      _formatPercentage,
      renderRolbalk,
    },
  };
}

} // ── einde double-load guard else-tak ────────────────────────────
