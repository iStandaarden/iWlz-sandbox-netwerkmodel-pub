// ═══════════════════════════════════════════════════════════════════
// ketentest-reis.js — Reis-UI (schermen A/B/C1/C2/C3/D) — ITEM-0101/-0102
// ───────────────────────────────────────────────────────────────────
// Scherm A: kies een testgeval uit de catalogus (9 reistypen A-I). Uw
// software speelt tijdens de reis de aanbieder uit het testgeval; het
// aanbieder-AGB van de casus is dan meteen de routeringssleutel voor
// notificatie-ontvangst. Correct-by-construction: cliënt, BSN én
// aanbieder-AGB komen uit de catalogus — er is GEEN vrij AGB-invoerveld
// meer (ITEM-0097 UX-correctie).
//
// Scherm B: situatie-tijdlijn met staptype-badges, gecorreleerde IDs en
// auto-voortgang via `GET /api/reis/status`-poll. Poll-interval: 3 s.
// Bewaard-indicator + sessie-herstel via `localStorage['ketentest-reis-agb']`.
//
// Schermen C1/C2/C3 (ITEM-0102 · fase 3b): detail-paneel per situatie,
// geopend door een klik op een afgeronde of actieve situatie in scherm B.
//   - C1 notificatie-blok: opgemaakte JSON-payload van de notificatie
//     (`ackDetail.request` bij ontvangend, `stappen[0].ontvangenPayload`
//     bij bronhouder) + ack-status.
//   - C2 raadpleeg-blok: verwachte GraphQL-query + variabelen náást de
//     werkelijke uit het leverancier-verzoek; bij afwijking het
//     `verschil[]` als per-veld tabel (uit opvang-runner) of de errors[]
//     van de bronhouder-runner als genummerde lijst.
//   - C3 luister-blok: instructietekst + spec-conforme per-veld
//     invoertabel voor het door de leverancier te registreren LR-record.
//     Veldcatalogus is statisch (zie VELDCATALOGUS_C3 onder), geverifieerd
//     tegen `iwlz-specs/leveringsregister-1/klassen/`.
//
// Scherm D (ITEM-0102 · fase 3b): eindoordeel bij terminale reis-status
// `voltooid` — per situatie geslaagd/afgekeurd, totaaloordeel en een
// "Rapport downloaden"-knop (JSON-download van de sessie-snapshot).
//
// Endpoints (server.js):
//   GET  /api/reis/catalogus  → statische 9-reizen-catalogus (fase 3a)
//   POST /api/reis/start      → start sessie
//   GET  /api/reis/status?agb=… → poll (auto-voortgang)
//   POST /api/reis/stop       → sessie handmatig stoppen
//
// Init-naam MOET `init_ketentest_reis` zijn (app.js r166:
//   window[`init_${pageName.replace(/-/g, '_')}`]).
// ═══════════════════════════════════════════════════════════════════

// ── Double-load guard: app.js voegt de JS elke keer opnieuw toe ─────
if (typeof window !== 'undefined' && window._krLoaded) {
  window.init_ketentest_reis = window._krInitFn || function () {};
} else {
if (typeof window !== 'undefined') window._krLoaded = true;

// ── Constanten ───────────────────────────────────────────────────────
const POLL_MS = 3000;
const LS_KEY  = 'ketentest-reis-agb';
// ITEM-0103 · fase 4 — aparte sleutel voor afgeronde reizen. Volledig los
// van LS_KEY: andere naam, ander doel (array van reis-records), aparte
// schrijver (scherm E + terminale-status-hook), aparte wis-actie.
const LS_HISTORIE_KEY = 'ketentest-reis-historie';
const TERMINAL_STATUSES = new Set(['voltooid', 'gestopt', 'verlopen']);

// Vaste flow-label-tabel — kort en leesbaar. Bron: `flow-test-engine/flows/`
// (elke flow-*.js heeft een `beschrijving`). We spiegelen die hier zodat de
// UI zonder extra API-call een reispad kan renderen. Onbekende flow-IDs
// worden as-is getoond (nooit een lege string, geen hardcoded aannames).
const FLOW_LABEL = {
  'S1-NIEUWE-TOEWIJZING':          'Nieuwe toewijzing',
  'S2-GEWIJZIGDE-TOEWIJZING':      'Gewijzigde toewijzing',
  'S3-VERWIJDERDE-TOEWIJZING':     'Verwijderde toewijzing',
  'S4-INFORMATIEVE-TOEWIJZING':    'Informatieve toewijzing',
  // ITEM-0156 — geünificeerde S7-VERZOEK is nu de canonieke reisstap.
  // De twee losse labels blijven staan voor backward-compat archief-render
  // (AC-19); de reis-catalog gebruikt nog uitsluitend 'S7-VERZOEK'.
  'S7-VERZOEK':                    'Verzoek aanbieder',
  'S7-AANMELDEN-VERZOEKAANBIEDER': 'Verzoek aanbieder',
  'S7-VERZOEK-ZK':                 'Verzoek aanbieder',
  'S8-LEVERING-START':             'Leveringperiode start',
  'S8-LEVERING-STOP':              'Verwijderde leveringperiode',
  'S9-BEHANDELING-NIEUW':          'Nieuwe behandelingperiode',
  'S9-BEHANDELING-GEWIJZIGD':      'Gewijzigde behandelingperiode',
  'S9-BEHANDELING-STOP':           'Verwijderde behandelingperiode',
  'S9-LEVERING-GEWIJZIGD':         'Gewijzigde leveringperiode',
  'S9-UITSTEL-NIEUW':              'Nieuwe uitstelperiode',
  'S9-UITSTEL-GEWIJZIGD':          'Gewijzigde uitstelperiode',
  'S9-UITSTEL-STOP':               'Verwijderde uitstelperiode',
  'S9-AFSTEL-NIEUW':               'Nieuw afstel',
  'S9-AFSTEL-GEWIJZIGD':           'Gewijzigd afstel',
  'S9-AFSTEL-STOP':                'Verwijderd afstel',
};

// Staptype-mapping — CSS-klasse + leesbaar label.
const STAPTYPE_KLASSE = {
  ontvangend:  'kr-staptype-ontvangend',
  bronhouder:  'kr-staptype-bronhouder',
  informerend: 'kr-staptype-informerend',
};

// ── Pure helpers (test-baar zonder DOM) ──────────────────────────────

/**
 * Retourneer het display-label voor een staptype. Onbekende typen geven
 * een lege string terug (defensief: onbekend type levert een lege badge).
 */
function staptypeLabel(staptype) {
  if (staptype === 'ontvangend')  return 'ontvangend';
  if (staptype === 'bronhouder')  return 'bronhouder';
  if (staptype === 'informerend') return 'informerend';
  return '';
}

/**
 * Retourneer de CSS-klasse voor de staptype-badge. Onbekend → lege string.
 */
function staptypeKlasse(staptype) {
  return STAPTYPE_KLASSE[staptype] || '';
}

/**
 * Vertaal een flow-id naar een korte leesbare titel voor het reispad. Wanneer
 * de flow-id niet in de tabel staat retourneren we de id zelf (defensief).
 */
function flowLabel(flowId) {
  if (typeof flowId !== 'string' || flowId === '') return '';
  return FLOW_LABEL[flowId] || flowId;
}

/**
 * Bouw het leesbare reispad-label uit een situaties-array: labels
 * gescheiden door " → ". Wordt gebruikt in het informatieve zijpaneel.
 */
function reisPadFormatter(situaties) {
  if (!Array.isArray(situaties) || situaties.length === 0) return '';
  return situaties
    .map((s) => flowLabel(s && s.flowId))
    .filter((x) => x !== '')
    .join(' → ');
}

/**
 * Leid het routerings-AGB af uit een catalogus-entry. De reis-UI kent
 * geen vrij AGB-invoerveld meer (ITEM-0097 UX-correctie): tijdens de reis
 * speelt de leverancier de aanbieder uit het testgeval, dus het
 * `display.aanbieder.agb`-anker is de routeringssleutel.
 *
 * @param {object|null} reis — catalogus-entry (state.gekozen)
 * @returns {string} 8-cijferig aanbieder-AGB, of lege string bij onbekend
 */
function casusAgbUitReis(reis) {
  if (!reis || typeof reis !== 'object') return '';
  const agb = reis.display && reis.display.aanbieder && reis.display.aanbieder.agb;
  return typeof agb === 'string' ? agb : '';
}

/**
 * Retourneer de tijdlijn-status per situatie op basis van de cursor:
 *   index <  cursor → 'afgerond'
 *   index == cursor → 'actief'
 *   index >  cursor → 'toekomst'
 */
function tijdlijnStatus(situatieIndex, cursor) {
  if (situatieIndex < cursor) return 'afgerond';
  if (situatieIndex === cursor) return 'actief';
  return 'toekomst';
}

// ── ITEM-0104 — Status-weergave-mapping (wachten ≠ fail) ─────────────
//
// Pure helpers voor de kleurcodering en Nederlandse termen in de tijdlijn
// én het eindoordeel. Alle drie zijn testbaar zonder DOM.
//
// KERN-USER-EIS: een wachtende situatie mag NOOIT als fail worden getoond
// of geteld. De 'wacht-op-leverancier'-categorie is amber/neutraal
// (violet, conform de bestaande .kr-wacht-indicator), niet rood.

/**
 * Bepaal de weergave-categorie voor een tijdlijn-situatie op basis van de
 * runtime-status. Retourneert één van:
 *   'toekomstig'          — index > cursor (grijs, geen meta-tekst)
 *   'wacht-op-leverancier' — cursor-situatie, geen record binnen (violet/amber)
 *   'geslaagd'            — afgerond, resultaat.status === 'pass' (groen)
 *   'overgeslagen'        — afgerond, resultaat.status === 'overgeslagen'
 *                           (neutraal-grijs; partij-rol wordt door de
 *                           leverancier zelf gespeeld — zie
 *                           `flow-test-engine/reis-runner.js` r198-212)
 *   'afgekeurd'           — afgerond, fail + eindoordeel AFGEKEURD (rood)
 *   'niet-ontvangen'      — afgerond, fail + eindoordeel NIET_ONTVANGEN (rood)
 *   'afgerond'            — defensieve fallback (afgerond zonder resultaat)
 *
 * @param {'afgerond'|'actief'|'toekomst'} positie — uit tijdlijnStatus
 * @param {object|null} resultaat — resultaten[i] uit /api/reis/status
 * @param {boolean} wachtOpLeverancier — snapshot.status === 'wacht-op-leverancier'
 *   op de cursor. Optioneel: de helper leidt 'wachten' ook af uit
 *   `positie === 'actief' && !resultaat` (poll-race-guard).
 */
function tijdlijnCategorie(positie, resultaat, wachtOpLeverancier) {
  if (positie === 'toekomst') return 'toekomstig';
  if (positie === 'actief') {
    // Actief zonder record → we wachten. NOOIT fail-categorie.
    // Zowel de expliciete `wacht-op-leverancier`-snapshot als het
    // ontbreken van `resultaat` (poll-race) leiden tot dezelfde categorie.
    if (wachtOpLeverancier || !resultaat) return 'wacht-op-leverancier';
    return 'afgerond'; // defensieve fallback (zeldzaam pad)
  }
  // positie === 'afgerond'
  if (!resultaat) return 'afgerond';
  if (resultaat.status === 'pass') return 'geslaagd';
  // ITEM-0142 — 'overgeslagen'-record: geen leverancier-actie in deze
  // situatie (partij-rol wordt door de leverancier zelf gespeeld). Bron:
  // `flow-test-engine/reis-runner.js` r198-212 zet `status:'overgeslagen'`
  // zonder buffer-check. Neutraal-grijs, NOOIT groen: geen echte pass.
  if (resultaat.status === 'overgeslagen') return 'overgeslagen';
  if (resultaat.status === 'fail') {
    const eind = resultaat.runnerRecord ? resultaat.runnerRecord.eindoordeel : null;
    if (eind === 'NIET_ONTVANGEN') return 'niet-ontvangen';
    // ITEM-0147 Fase C AC 16 — nieuw eindoordeel INHOUD_OVERTREDEN krijgt
    // eigen categorie. Backward-compat: onbekende eindoordelen vallen
    // door naar 'afgekeurd' (bestaand fallback-pad).
    if (eind === 'INHOUD_OVERTREDEN') return 'inhoud-overtreden';
    // AFGEKEURD of onbekend fail → conservatief 'afgekeurd' (rood, mét reden).
    return 'afgekeurd';
  }
  return 'afgerond';
}

/**
 * Vertaal een tijdlijn-categorie naar de Nederlandse meta-tekst.
 * Toekomstige situaties leveren een lege string (geen meta getoond).
 * De letterlijke strings 'pass' en 'fail' komen NOOIT terug.
 */
function tijdlijnLabel(categorie) {
  switch (categorie) {
    case 'geslaagd':             return 'geslaagd';
    case 'afgekeurd':            return 'afgekeurd';
    case 'niet-ontvangen':       return 'niet ontvangen';
    case 'wacht-op-leverancier': return 'wacht op leverancier';
    // ITEM-0142 — overgeslagen: partij-rol wordt door de leverancier zelf
    // gespeeld; de sandbox observeert deze situatie niet. Neutraal-grijs.
    case 'overgeslagen':         return 'overgeslagen';
    // ITEM-0147 Fase C AC 16 — inhoudelijke overtreding tegen een
    // gegevensregel; label expliciet in kleine letters conform LEAN §5.
    case 'inhoud-overtreden':    return 'inhoud overtreden';
    case 'afgerond':             return 'afgerond';
    case 'toekomstig':           return '';
    default:                     return '';
  }
}

/**
 * Vertaal een tijdlijn-categorie naar de CSS-klasse voor de meta-span.
 * Groen = geslaagd; rood = afgekeurd/niet-ontvangen; violet = wachtend;
 * lege klasse = neutraal (fallback / toekomst).
 */
function tijdlijnMetaKlasse(categorie) {
  switch (categorie) {
    case 'geslaagd':             return 'kr-meta-geslaagd';
    case 'afgekeurd':            return 'kr-meta-afgekeurd';
    case 'niet-ontvangen':       return 'kr-meta-niet-ontvangen';
    case 'wacht-op-leverancier': return 'kr-meta-wachtend';
    // ITEM-0142 — neutraal-grijs voor overgeslagen (geen groen/rood).
    case 'overgeslagen':         return 'kr-meta-overgeslagen';
    // ITEM-0147 Fase C AC 16 — inhoudelijke overtreding: eigen klasse in
    // de rode familie, orthogonaal aan afgekeurd zodat CSS-styling
    // (border/hover) onderscheidend kan zijn zonder duplicatie.
    case 'inhoud-overtreden':    return 'kr-meta-inhoud-overtreden';
    default:                     return '';
  }
}

/**
 * Bepaal welk detail-blok gerenderd moet worden voor een situatie in de
 * reis. Pure beslissings-logica; de caller doet DOM/render. Retourneert
 * één van:
 *   'C3-veldtabel'    — actief bronhouder zonder record (wachten)
 *   'C3-informerend'  — actief informerend zonder record (holle pass)
 *   'C1C2-ontvangend' — afgerond ontvangend
 *   'C1C2-bronhouder' — afgerond bronhouder of informerend
 *   'onbekend'        — geen match → caller toont fallback-melding
 *
 * KERN-USER-EIS (ITEM-0104 AC-3): 'C3-veldtabel'/'C3-informerend' berusten
 * op `runnerRecord == null`, NIET op `snapshot.status`. Zo blijft de
 * C3-instructie zichtbaar ook bij een poll-race waarin snapshot.status al
 * is bijgewerkt van 'wacht-op-leverancier' naar 'actief'.
 */
function detailBlokVoorSituatie(positie, runnerRecord, staptype) {
  const geenRecord = runnerRecord === null || runnerRecord === undefined;
  if (positie === 'actief' && geenRecord && staptype === 'bronhouder')  return 'C3-veldtabel';
  if (positie === 'actief' && geenRecord && staptype === 'informerend') return 'C3-informerend';
  if (positie === 'afgerond' && staptype === 'ontvangend')              return 'C1C2-ontvangend';
  if (positie === 'afgerond'
      && (staptype === 'bronhouder' || staptype === 'informerend'))     return 'C1C2-bronhouder';
  return 'onbekend';
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0153 fase A/B — Pure helpers voor reisstap-tegels + statusregel
// ───────────────────────────────────────────────────────────────────
// Leidend document: docs/opvang-modus/lean-samenhang-plan.md §5 +
// docs/opvang-modus/lean-samenhang-ontwerp.mockup.html mockup 4.
// De helpers zijn DOM-loos en via `module.exports._internal` testbaar
// zonder DOM. Zie ketentest-reis-ui.test.js voor unit-tests.
// ═══════════════════════════════════════════════════════════════════

/**
 * ITEM-0153 fase A AC-A3 — leid de "wie handelt"-subregel af uit een
 * situatie (staptype + flowId). Pijl-notatie conform plan §5 kleur-semantiek.
 * PURE functie zonder DOM.
 *
 * Basis-mapping (staptype):
 *   ontvangend  → "zorgkantoor → jouw software"
 *   bronhouder  → "jij registreert, jouw software notificeert"
 *   informerend → "alleen notificatie"
 *
 * FlowId-overrides (fijner dan alleen staptype):
 *   S7-VERZOEK-ZK                 → "jij verzoekt → zorgkantoor"
 *   S7-AANMELDEN-VERZOEKAANBIEDER → "jij meldt aan → andere aanbieder"
 *
 * Onbekend/leeg → lege string (defensief).
 *
 * @param {object|null} situatie — {staptype, flowId}
 * @returns {string}
 */
function wieHandeltAfleiding(situatie) {
  if (!situatie || typeof situatie !== 'object') return '';
  const staptype = typeof situatie.staptype === 'string' ? situatie.staptype : '';
  const flowId   = typeof situatie.flowId === 'string' ? situatie.flowId : '';
  // FlowId-specifieke overrides (fijner dan staptype-basis).
  // ITEM-0156 — S7-VERZOEK bundelt beide handelingen: Verzoek + VerzoekAanbieder
  // in één stap. De richting-badge weerspiegelt dat.
  if (flowId === 'S7-VERZOEK')                    return 'jij verzoekt → zorgkantoor + andere aanbieder';
  if (flowId === 'S7-AANMELDEN-VERZOEKAANBIEDER') return 'jij meldt aan → andere aanbieder';
  if (flowId === 'S7-VERZOEK-ZK')                 return 'jij verzoekt → zorgkantoor';
  if (staptype === 'ontvangend')  return 'zorgkantoor → jouw software';
  if (staptype === 'bronhouder')  return 'jij registreert, jouw software notificeert';
  if (staptype === 'informerend') return 'alleen notificatie';
  return '';
}

/**
 * ITEM-0153 fase A AC-A11 — leid de tegel-status af (visuele klasse).
 * Retourwaarden:
 *   'slot'                 — positie === 'toekomst' → vergrendeld
 *   'wacht-op-leverancier' — actief + wacht-op-leverancier-snapshot
 *   'bezig'                — actief zonder wacht (sandbox verwerkt)
 *   'overgeslagen'         — afgerond, resultaat.status === 'overgeslagen'
 *   'afgekeurd' | 'niet-ontvangen' | 'inhoud-overtreden' — afgerond en mislukt
 *   'geslaagd'             — afgerond en geslaagd
 *
 * PURE functie zonder DOM.
 *
 * @param {'afgerond'|'actief'|'toekomst'} positie
 * @param {object|null} resultaat — resultaten[i] uit /api/reis/status
 * @param {boolean} wachtOpLeverancier — snapshot.status === 'wacht-op-leverancier'
 * @returns {'geslaagd'|'overgeslagen'|'afgekeurd'|'niet-ontvangen'|'inhoud-overtreden'|'bezig'|'wacht-op-leverancier'|'slot'}
 */
function tegelStatusAfleiding(positie, resultaat, wachtOpLeverancier) {
  if (positie === 'toekomst') return 'slot';
  if (positie === 'actief') {
    if (wachtOpLeverancier === true) return 'wacht-op-leverancier';
    return 'bezig';
  }
  // Afgerond: de tegel toont de echte uitslag, met dezelfde indeling als het
  // eindoordeel. Zonder bewaard resultaat blijft het "geslaagd" (voltooid).
  const categorie = tijdlijnCategorie(positie, resultaat, false);
  return categorie === 'afgerond' ? 'geslaagd' : categorie;
}

const MISLUKTE_TEGELS = new Set(['afgekeurd', 'niet-ontvangen', 'inhoud-overtreden']);

/** Uitleg bij een overgeslagen reisstap: waarom is hij niet uitgevoerd? */
function overgeslagenUitleg(resultaat) {
  const reden = resultaat && typeof resultaat.reden === 'string' ? resultaat.reden : '';
  if (reden === 'lr-uit') {
    return 'Deze reisstap is overgeslagen, omdat je Leveringsregister uit staat. Zet het aan op de pagina Software aansluiten als je deze stap wilt testen.';
  }
  return reden
    ? `Deze reisstap is overgeslagen. ${reden}`
    : 'Deze reisstap is overgeslagen.';
}

/**
 * ITEM-0153 fase B AC-B2 — leid de statusregel-fase af uit de snapshot-
 * state en de actieve situatie. Bepaalt welke van de vier fasen zichtbaar
 * is bij een bronhouder-reisstap:
 *   'wachten'   — geen record binnen, wacht-op-leverancier
 *   'ontvangen' — notificatie ontvangen, ID gelezen (stap1 pass, stap2 nog niet)
 *   'gestart'   — controle-raadpleging gestart (stap2 loopt)
 *   'resultaat' — eindresultaat binnen
 *   ''         — niet-bronhouder of geen relevante staat (leeg)
 *
 * PURE functie zonder DOM.
 *
 * @param {object|null} snapshot — sessie-snapshot
 * @param {object|null} situatie — actieve situatie uit catalogusEntry.situaties[i]
 * @param {object|null} resultaat — resultaten[i] (optioneel)
 * @returns {'wachten'|'ontvangen'|'gestart'|'resultaat'|''}
 */
function statusregelFaseAfleiding(snapshot, situatie, resultaat) {
  if (!situatie || typeof situatie !== 'object') return '';
  const staptype = situatie.staptype;
  if (staptype !== 'bronhouder' && staptype !== 'informerend') return '';
  // Fase 4: eindresultaat aanwezig (record met stappen én eindoordeel).
  if (resultaat && resultaat.runnerRecord) {
    const rr = resultaat.runnerRecord;
    if (typeof rr.eindoordeel === 'string' && rr.eindoordeel.length > 0) return 'resultaat';
    // Fase 3: raadpleging gestart (stap2 aanwezig, geen eindoordeel).
    const stappen = Array.isArray(rr.stappen) ? rr.stappen : [];
    if (stappen.length >= 2) return 'gestart';
    // Fase 2: notificatie ontvangen, ID gelezen (stap1 pass, stap2 nog niet).
    if (stappen.length >= 1) return 'ontvangen';
  }
  // Fase 1: wachten (default bij bronhouder-actief zonder record).
  if (snapshot && snapshot.status === 'wacht-op-leverancier') return 'wachten';
  return 'wachten';
}

/**
 * ITEM-0153 fase A — bepaal of een reisstap-index vergrendeld is voor
 * interactie. Vergrendel-logica: positie 'toekomst' → true (slot);
 * 'afgerond'/'actief' → false. PURE functie zonder DOM.
 *
 * @param {number} reisstapIndex
 * @param {number} cursor
 * @returns {boolean}
 */
function reisstapVergrendeld(reisstapIndex, cursor) {
  if (!Number.isInteger(reisstapIndex) || !Number.isInteger(cursor)) return true;
  return reisstapIndex > cursor;
}

/**
 * ITEM-0153 fase C AC-C3 — AGB-brug-zin uit één bron. Verschijnt op
 * scherm A bij elke casuskaart én op scherm B in de lead-alinea:
 * "Notificaties van [aanbiedernaam] gaan tijdens deze reis naar jouw
 * geregistreerde endpoint". Datagestuurd uit catalogusEntry.display.
 *
 * PURE functie zonder DOM.
 *
 * @param {object|null} catalogusEntry
 * @returns {string}
 */
function agbBrugZin(catalogusEntry) {
  if (!catalogusEntry || !catalogusEntry.display || !catalogusEntry.display.aanbieder) return '';
  const naam = catalogusEntry.display.aanbieder.naam || '';
  const agb = catalogusEntry.display.aanbieder.agb || '';
  if (!naam && !agb) return '';
  const aanduiding = naam ? `${naam}${agb ? ` (AGB ${agb})` : ''}` : `AGB ${agb}`;
  return `Notificaties van ${aanduiding} gaan tijdens deze reis naar jouw geregistreerde endpoint.`;
}

/**
 * ITEM-0153 fase C AC-C4 — bouw de vervolgcasus-blok HTML. Drie varianten
 * op basis van vervolgCasusCode:
 *   - null              → lege string (geen vervolg)
 *   - reisType aanwezig → "Speel straks Casus [code] →" knop
 *   - reisType null     → "Bekijk Casus [code] in de casuïstiek →" link
 *
 * PURE functie zonder DOM.
 *
 * @param {object|null} catalogusEntry
 * @returns {string} HTML-fragment of ''
 */
function _renderVervolgblokHtml(catalogusEntry) {
  if (!catalogusEntry) return '';
  const vervolg = catalogusEntry.vervolgCasusCode;
  if (typeof vervolg !== 'string' || vervolg.length === 0) return '';
  const lijn = Array.isArray(catalogusEntry.casuslijn) ? catalogusEntry.casuslijn : [];
  const entry = lijn.find((c) => c.code === vervolg);
  const titel = entry ? entry.titel : '';
  const heeftReis = entry && typeof entry.reisType === 'string' && entry.reisType.length > 0;
  const label = heeftReis
    ? `Speel straks Casus ${vervolg} →`
    : `Bekijk Casus ${vervolg} in de casuïstiek →`;
  const knop = heeftReis
    ? `<button type="button" class="btn btn-secondary btn-sm" data-vervolgcasus="${escapeHtml(vervolg)}">${escapeHtml(label)}</button>`
    : `<a class="link" href="/#voorbeelddata?casus=${encodeURIComponent(vervolg)}" data-vervolgcasus="${escapeHtml(vervolg)}">${escapeHtml(label)}</a>`;
  return `
    <div class="kr-vervolgblok" role="note">
      <h5>De casuslijn gaat verder</h5>
      <p>${escapeHtml(`Casus ${vervolg}${titel ? ': ' + titel : ''}`)} bouwt voort op wat je zojuist hebt geregistreerd.</p>
      ${knop}
    </div>
  `;
}

/**
 * Tel de afgeronde-situatie-resultaten op naar een samenvatting voor het
 * eindoordeel (scherm D + herbekijk). Geeft altijd Nederlandse termen en
 * bevat NOOIT de string 'niet geslaagd' — een wachtende of ongedraaide
 * situatie zit per definitie niet in resultaten[] bij status 'voltooid'.
 */
function eindoordeelSamenvatting(resultaten) {
  const arr = Array.isArray(resultaten) ? resultaten : [];
  let geslaagd = 0, afgekeurd = 0, nietOntvangen = 0, overgeslagen = 0, inhoudOvertreden = 0;
  // ITEM-0158 D4/QA-Aanvulling-1 — discriminatie op `reden` bij
  // overgeslagen-records. Twee subtellers zodat de eindoordeel-tekst kan
  // discrimineren:
  //   • overgeslagen_lrUit         : reden === 'lr-uit' (leverancier heeft
  //                                  LR niet aangesloten)
  //   • overgeslagen_leverancier   : anders (bestaande "partij speelde je
  //                                  zelf"-tak, ITEM-0141/0142).
  let overgeslagenLrUit = 0;
  let overgeslagenLeverancier = 0;
  for (const r of arr) {
    const cat = tijdlijnCategorie('afgerond', r || null, false);
    if (cat === 'geslaagd')                geslaagd++;
    else if (cat === 'afgekeurd')          afgekeurd++;
    else if (cat === 'niet-ontvangen')     nietOntvangen++;
    else if (cat === 'overgeslagen') {
      overgeslagen++;
      // Reden staat op het reis-record dat door de reis-runner is opgeslagen
      // (reis-runner.js registreert `record.reden` bij overslaan).
      const reden = r && typeof r.reden === 'string' ? r.reden : '';
      if (reden === 'lr-uit') overgeslagenLrUit++;
      else                    overgeslagenLeverancier++;
    }
    // ITEM-0147 Fase C AC 17 — INHOUD_OVERTREDEN telt in EIGEN bucket
    // en NIET in de afgekeurd-teller (afgekeurd blijft voor vorm/
    // correlatie-fouten). De bucket verschijnt in de samenvattings-
    // tekst uitsluitend wanneer inhoudOvertreden > 0.
    else if (cat === 'inhoud-overtreden')  inhoudOvertreden++;
  }
  const totaal = arr.length;
  const allesOk = totaal > 0 && (geslaagd + overgeslagen) === totaal && geslaagd > 0;
  let tekst;
  if (totaal === 0) {
    tekst = 'Reis afgerond zonder gedraaide situaties.';
  } else if (allesOk) {
    if (overgeslagen === 0) {
      tekst = `Alle situaties geslaagd (${geslaagd}/${totaal}).`;
    } else if (overgeslagenLrUit > 0 && overgeslagenLeverancier === 0) {
      // Alleen LR-uit overgeslagen: benoem de LR-reden expliciet en
      // vermijd de misleidende "deze partij speelde je zelf"-tekst.
      tekst = `Reis geslaagd: ${geslaagd} geslaagd · ${overgeslagen} overgeslagen (LR-stappen overgeslagen wegens LR-uit).`;
    } else if (overgeslagenLrUit > 0 && overgeslagenLeverancier > 0) {
      // Gemengd: beide redenen benoemen zodat leverancier ziet dat er
      // twee soorten overslaan hebben gespeeld.
      tekst = `Reis geslaagd: ${geslaagd} geslaagd · ${overgeslagen} overgeslagen (LR-stappen en leverancier-gespeelde partijen).`;
    } else {
      // Bestaande tak — overgeslagen zonder reden 'lr-uit'
      // (ITEM-0141/0142). Onveranderd zodat de bestaande tests r.1560-1563
      // groen blijven.
      tekst = `Reis geslaagd: ${geslaagd} geslaagd · ${overgeslagen} overgeslagen (deze partij speelde je zelf).`;
    }
  } else {
    const delen = [`${geslaagd} geslaagd`, `${afgekeurd} afgekeurd`];
    if (nietOntvangen    > 0) delen.push(`${nietOntvangen} niet ontvangen`);
    if (inhoudOvertreden > 0) delen.push(`${inhoudOvertreden} inhoud overtreden`);
    if (overgeslagen     > 0) delen.push(`${overgeslagen} overgeslagen`);
    tekst = `Reis voltooid: ${delen.join(' · ')}.`;
  }
  return {
    geslaagd,
    afgekeurd,
    nietOntvangen,
    inhoudOvertreden,
    overgeslagen,
    // ITEM-0158 — subtellers geëxporteerd voor testbaarheid en verdere
    // UI-uitbreidingen die willen discrimineren.
    overgeslagenLrUit,
    overgeslagenLeverancier,
    totaal,
    tekst,
    // ITEM-0215 — `allesOk` exporteren zodat `_rapportHtml` (rapport-badge)
    // en `_renderRapportInline` (herbekijk-scherm) dezelfde bron van waarheid
    // gebruiken als `renderEindoordeel` (scherm-D). Vóór deze fix las
    // `_rapportHtml` `samenv.allesOk` als `undefined` → altijd rode
    // "afgekeurd"-badge, ook bij een reis met uitsluitend geslaagde
    // reisstappen. `renderEindoordeel` bleef correct omdat het
    // `klasseTotaal` leest, dat wél in het returnobject stond.
    allesOk,
    klasseTotaal: allesOk ? 'kr-eindoordeel-ok' : 'kr-eindoordeel-fail',
    icoon:        allesOk ? '✓' : '⚠',
  };
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0103 · fase 4 — Historie-opslag (pure helpers)
// ───────────────────────────────────────────────────────────────────
// Reis-records worden bewaard in localStorage[LS_HISTORIE_KEY] als
// JSON-array. Pure helpers hier zijn testbaar zonder DOM; ze werken op
// arrays en records, de localStorage-lees/schrijf-laag zit onder deze
// helpers (`leesHistorie` / `wisHistorie` / `slaTerminaleReisOp`).
// ═══════════════════════════════════════════════════════════════════

/**
 * Formatteer een epoch-ms timestamp als `YYYY-MM-DD HH:MM` (lokale tijd).
 * Onbekende/ongeldige input → lege string (defensief; de UI toont dan
 * "onbekend" of "—" naar keuze van de caller).
 */
function datumLabel(startedAt) {
  if (startedAt == null) return '';
  const n = typeof startedAt === 'number' ? startedAt : Number(startedAt);
  if (!Number.isFinite(n)) return '';
  const d = new Date(n);
  if (Number.isNaN(d.getTime())) return '';
  const jaar  = d.getFullYear();
  const maand = String(d.getMonth() + 1).padStart(2, '0');
  const dag   = String(d.getDate()).padStart(2, '0');
  const uur   = String(d.getHours()).padStart(2, '0');
  const min   = String(d.getMinutes()).padStart(2, '0');
  return `${jaar}-${maand}-${dag} ${uur}:${min}`;
}

/**
 * Voeg een reis-record toe aan de bestaande array, met een dedup-guard op
 * (leveranciersAgb, startedAt). Wanneer een record met dezelfde sleutel
 * al bestaat, retourneert deze functie de originele array ongewijzigd —
 * dit voorkomt dubbele records bij meerdere poll-hits op dezelfde
 * terminale status.
 *
 * PURE: input-array wordt niet gemuteerd; retour is een nieuwe array
 * (spread) of dezelfde referentie bij dedup-hit.
 *
 * @param {object} record       — reis-record om toe te voegen
 * @param {object[]} bestaande  — huidige historie-array
 * @returns {object[]} nieuwe of ongewijzigde array
 */
function voegReisToeAanHistorie(record, bestaande) {
  const arr = Array.isArray(bestaande) ? bestaande : [];
  if (!record || typeof record !== 'object') return arr;
  const agb = record.leveranciersAgb;
  const startedAt = record.startedAt;
  if (agb == null || startedAt == null) return arr;
  const alBekend = arr.some((r) => r
    && r.leveranciersAgb === agb
    && r.startedAt === startedAt);
  if (alBekend) return arr;
  return [...arr, record];
}

/**
 * Lees de historie-array uit localStorage. Retourneert een lege array bij
 * parse-fout, ontbrekende sleutel, of wanneer localStorage niet beschikbaar
 * is (bijv. server-side unit-test zonder DOM-stub). Nooit throw.
 */
function leesHistorie() {
  try {
    const store = _getLocalStorage();
    if (!store) return [];
    const raw = store.getItem(LS_HISTORIE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

/**
 * Schrijf een historie-array terug naar localStorage.
 *
 * ITEM-0155 fase A AC 1 — quota-pad: de stille `catch (_) {}` uit de
 * eerdere versie is vervangen door:
 *   1. `console.warn` met foutobject → altijd zichtbaar in devtools zodat
 *      ontwikkelaars quota- of privacy-problemen kunnen diagnosticeren.
 *   2. Zichtbare, tijdelijke UI-melding via `toonHistorieQuotaMelding()` →
 *      de leverancier ziet dat het verloop van deze reis niet volledig
 *      bewaard is. Stateless: geen persistent state vereist.
 * Ontbrekende localStorage (typeof undefined) blijft stille no-op — dan
 * is er geen wrongdoing, alleen een niet-ondersteunde omgeving (Node
 * unit-test zonder stub).
 */
function schrijfHistorie(arr) {
  const store = _getLocalStorage();
  if (!store) return;
  try {
    store.setItem(LS_HISTORIE_KEY, JSON.stringify(Array.isArray(arr) ? arr : []));
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn('[ketentest-reis] geschiedenis kon niet worden opgeslagen:', err);
    try { toonHistorieQuotaMelding(); } catch (_) { /* defensief */ }
  }
}

/**
 * ITEM-0155 fase A AC 1 — toon een tijdelijke, zichtbare melding wanneer
 * `schrijfHistorie` faalt (quota-fout of gelijkwaardig). Stateless: geen
 * persistent-state vereist; als het meldingsblok al zichtbaar is wordt
 * de teller opnieuw op 0 gezet. De melding verdwijnt vanzelf na 8s.
 * Werkt zowel binnen scherm B (kr-b-quota-melding) als scherm E
 * (kr-e-quota-melding); is-verwant blok wordt aangemaakt als het niet
 * bestaat.
 */
function toonHistorieQuotaMelding() {
  if (typeof document === 'undefined') return;
  const tekst = 'Het verloop van deze reis kon niet volledig bewaard worden.';
  let el = document.getElementById('kr-quota-melding');
  if (!el) {
    el = document.createElement('div');
    el.id = 'kr-quota-melding';
    el.className = 'kr-quota-melding';
    el.setAttribute('role', 'status');
    // Boven scherm B/E-content: eerste sectie-container van scherm B of scherm E.
    const anker = document.getElementById('kr-scherm-b')
      || document.getElementById('kr-scherm-e')
      || document.body;
    if (anker && anker.parentNode) {
      anker.parentNode.insertBefore(el, anker);
    }
  }
  el.textContent = tekst;
  el.style.display = '';
  if (el._krTimer) clearTimeout(el._krTimer);
  el._krTimer = setTimeout(() => {
    if (el && el.parentNode) el.style.display = 'none';
  }, 8000);
}

/**
 * Wis de historie: schrijft een lege array terug. Raakt LS_KEY (lopende
 * reis) NIET aan — dat is AC-8. In-memory state.actieveReis blijft
 * eveneens onaangeroerd omdat deze functie alleen localStorage schrijft.
 */
function wisHistorie() {
  try {
    const store = _getLocalStorage();
    if (!store) return;
    store.setItem(LS_HISTORIE_KEY, JSON.stringify([]));
  } catch (_) {}
}

/**
 * Bouw een reis-record uit een sessie-snapshot + catalogus-entry. Wordt
 * gebruikt op het moment dat de reis een terminale status bereikt. De
 * catalogusEntry is nodig voor herbekijken (situaties-array), aangezien
 * de server-snapshot deze niet bevat (zie QA-refinement aandachtspunt 1).
 *
 * @param {object} snap             — sessie-snapshot uit /api/reis/status
 * @param {object|null} catalogusEntry — state.catalogus.find-match
 * @param {number} [nu]             — epoch-ms voor eindedAt (test-inject)
 * @returns {object} reis-record
 */
function bouwReisRecord(snap, catalogusEntry, nu) {
  if (!snap || typeof snap !== 'object') return null;
  const eindedAt = typeof nu === 'number' ? nu : Date.now();
  const resultaten = Array.isArray(snap.resultaten) ? snap.resultaten : [];
  // ITEM-0155 fase A AC 2 — pre-compute totaalReisstappen en faalReisstap.
  // Bron: groepeerSituatiesVoorKaarten(catalogusEntry.situaties) — dezelfde
  // groepering als de tegel-strip zodat archief-lijst en tegels dezelfde
  // eenheid tellen. Bij ontbrekende catalogusEntry/situaties fallen we terug
  // op null (AC 2 backward-compat: renderHistorieLijst toont dan
  // "— van — reisstappen" zonder te crashen).
  let totaalReisstappen = null;
  let faalReisstap = null;
  if (catalogusEntry && Array.isArray(catalogusEntry.situaties) && catalogusEntry.situaties.length > 0) {
    const kaarten = groepeerSituatiesVoorKaarten(catalogusEntry.situaties);
    totaalReisstappen = kaarten.length;
    // Zoek de eerste kaart met een niet-pass resultaat op één van haar
    // situatie-indexen; retourneer 1-based positie in de kaart-array.
    for (let k = 0; k < kaarten.length; k++) {
      const kaart = kaarten[k];
      let hasFail = false;
      for (const idx of kaart.situatieIndexen) {
        const r = resultaten.find((res) => res && res.situatieIndex === idx);
        if (r && r.status !== 'pass' && r.status !== 'overgeslagen') {
          hasFail = true;
          break;
        }
      }
      if (hasFail) { faalReisstap = k + 1; break; }
    }
  }
  return {
    casustype:        snap.casustype,
    // ITEM-0149 fase C AC-C2 — casusNaam persisteren in het reis-record
    // zodat scherm-E-herbekijk en rapport-generator na een reload ook
    // 'Casus 03A' tonen. Voor records van vóór deze wijziging valt de UI
    // terug op 'Casus ' + casustype (zie AC-C1 fallback).
    casusNaam:        catalogusEntry ? (catalogusEntry.casusNaam || '') : '',
    // ITEM-0149 fase C AC-C3 — fixtureRef persisteren zodat
    // rapport-bestandsnaam 'reis-01A-…' oplevert (i.p.v. 'reis-A-…').
    // Fallback in downloadRapport op casustype voor pre-fase-C records.
    fixtureRef:       catalogusEntry ? (catalogusEntry.fixtureRef || '') : '',
    kern:             catalogusEntry ? catalogusEntry.kern : '',
    leveranciersAgb:  snap.leveranciersAgb,
    startedAt:        snap.startedAt,
    eindedAt,
    status:           snap.status,
    cursor:           snap.cursor,
    totaalSituaties:  snap.totaalSituaties,
    // ITEM-0155 fase A AC 2 — reisstap-telling in dezelfde eenheid als de
    // tegels; null bij ontbrekende catalogus (backward-compat).
    totaalReisstappen,
    faalReisstap,
    resultaten,
    gecorreleerdeIDs: snap.gecorreleerdeIDs || {},
    catalogusEntry:   catalogusEntry || null,
  };
}

/**
 * Vertaal een reis-status naar een leesbaar oordeel-label.
 *   - voltooid + alle resultaten pass of overgeslagen           → "geslaagd"
 *   - voltooid + ≥1 INHOUD_OVERTREDEN op runnerRecord           → "inhoud overtreden"
 *   - voltooid + ≥1 niet-pass zonder INHOUD_OVERTREDEN          → "niet geslaagd"
 *   - gestopt                                                    → "gestopt"
 *   - verlopen                                                   → "verlopen"
 *   - anders                                                     → status as-is
 *
 * ITEM-0147 Fase C AC 18 — inhoudelijke overtreding krijgt in het
 * archief een eigen badge-label ("inhoud overtreden") zodat de
 * leverancier onderscheid ziet met technisch-mislukte reizen. Backward-
 * compat: records zonder eindoordeel-veld of onbekende eindoordelen
 * gedragen zich als voorheen (val terug op "niet geslaagd" bij ≥1
 * niet-pass, "geslaagd" bij alle-pass).
 */
function historieOordeel(record) {
  if (!record) return '';
  if (record.status === 'gestopt')  return 'gestopt';
  if (record.status === 'verlopen') return 'verlopen';
  if (record.status === 'voltooid') {
    const resultaten = Array.isArray(record.resultaten) ? record.resultaten : [];
    if (resultaten.length === 0) return 'geslaagd';
    // Overgeslagen stappen (bv. LR uit) zijn geen fout: niet meetellen, net als
    // in het eindoordeel en in faalReisstap.
    const niet = resultaten.filter((r) => !(r && (r.status === 'pass' || r.status === 'overgeslagen')));
    if (niet.length === 0) return 'geslaagd';
    // AC 18 — discrimineer INHOUD_OVERTREDEN op eindoordeel van elk
    // runnerRecord; wanneer alle niet-pass-resultaten INHOUD_OVERTREDEN
    // hebben, tonen we het onderscheidende label.
    const alleInhoud = niet.every(
      (r) => r && r.runnerRecord && r.runnerRecord.eindoordeel === 'INHOUD_OVERTREDEN'
    );
    if (alleInhoud) return 'inhoud overtreden';
    return 'niet geslaagd';
  }
  return String(record.status || '');
}

/**
 * Render de scherm-E lijst — records nieuwste-eerst. Pure helper: input →
 * HTML-string. Lege input rendert de lege-staat-melding (AC-5).
 *
 * @param {object[]} records — historie-array
 * @returns {string} HTML-fragment
 */
function renderHistorieLijst(records) {
  const arr = Array.isArray(records) ? records : [];
  if (arr.length === 0) {
    return `
      <div class="kr-historie-leeg">
        Nog geen afgeronde reizen bewaard.
        Zodra je een ketentest voltooit, verschijnt die hier terug.
      </div>
    `;
  }
  // Sorteer nieuwste-eerst (kopie, niet muteren).
  const gesorteerd = arr.slice().sort((a, b) => {
    const na = a && typeof a.startedAt === 'number' ? a.startedAt : 0;
    const nb = b && typeof b.startedAt === 'number' ? b.startedAt : 0;
    return nb - na;
  });
  // ITEM-0155 fase A AC 3 — lijst conform mockup 7 frame 1:
  // - titelregel: casus-naam en kern
  // - meta: cliënt-naam (uit catalogusEntry.display.client.naam) + leveranciers-AGB + tijd
  // - rechts: uitkomst-badge (groen "geslaagd" / rood "afgekeurd") + reisstap-telling
  //     * geslaagd → "N van M reisstappen" (N = totaalReisstappen, M = totaalReisstappen)
  //     * afgekeurd → "gefaald op reisstap N" (faalReisstap)
  // - twee knoppen: "bekijk verloop →" en "rapport →"
  // Backward-compat (AC 2): totaalReisstappen/faalReisstap kunnen null zijn
  // op pre-ITEM-0155-records; toon dan "— van — reisstappen" zonder crash.
  // Geen border-left/zijstreep; kleur uitsluitend op de badge (plan §5).
  return gesorteerd.map((r) => {
    const oordeel = historieOordeel(r);
    const isGeslaagd = oordeel === 'geslaagd';
    const badgeKlasse = isGeslaagd ? 'kr-historie-badge-geslaagd' : 'kr-historie-badge-afgekeurd';
    const badgeLabel = isGeslaagd ? 'geslaagd' : 'afgekeurd';
    const datum = datumLabel(r.startedAt) || 'onbekend';
    // Casus-naam + kern (frame 1: "Casus 03A — Wachten op opname, thuis overbrugd").
    const casusNaam = r.casusNaam || ('Casus ' + (r.casustype || '—'));
    const kern = r.kern || '';
    // Cliënt-naam uit catalogusEntry.display.client.naam. Fallback op leeg
    // (geen invented tekst, niet in de mockup-tekst → weglaten).
    const clientNaam = r.catalogusEntry
      && r.catalogusEntry.display
      && r.catalogusEntry.display.client
      && r.catalogusEntry.display.client.naam
      ? r.catalogusEntry.display.client.naam
      : '';
    const agb = r.leveranciersAgb || '';
    // Reisstap-telling (AC 2 backward-compat: null → "—").
    const totaalTxt = (r.totaalReisstappen != null) ? String(r.totaalReisstappen) : '—';
    let rechtsTxt;
    if (isGeslaagd) {
      rechtsTxt = `${totaalTxt} van ${totaalTxt} reisstappen`;
    } else {
      rechtsTxt = (r.faalReisstap != null)
        ? `gefaald op reisstap ${r.faalReisstap}`
        : `van ${totaalTxt} reisstappen`;
    }
    const historieKey = escapeHtml((agb || '') + '|' + (r.startedAt || ''));
    // Titel-tekst combineert casus-naam en kern. In frame 1:
    // "<b>Casus 03A — Wachten op opname, thuis overbrugd</b>".
    const titelTekst = kern
      ? `${casusNaam}: ${kern}`
      : casusNaam;
    // Meta-regel: cliënt · AGB · tijd (weglating bij ontbrekende cliënt).
    const metaOnderdelen = [];
    if (clientNaam) metaOnderdelen.push(clientNaam);
    if (agb) metaOnderdelen.push(`AGB ${agb}`);
    metaOnderdelen.push(datum);
    const metaRegel = metaOnderdelen.join(' · ');
    return `
      <div class="kr-historie-item" data-historie-key="${historieKey}">
        <div class="kr-historie-item-hoofd">
          <div class="kr-historie-item-tekst">
            <div class="kr-historie-item-titel">${escapeHtml(titelTekst)}</div>
            <div class="kr-historie-item-meta">${escapeHtml(metaRegel)}</div>
          </div>
          <div class="kr-historie-item-uitkomst">
            <span class="kr-historie-badge ${badgeKlasse}">${escapeHtml(badgeLabel)}</span>
            <span class="kr-historie-item-telling">${escapeHtml(rechtsTxt)}</span>
          </div>
        </div>
        <div class="kr-historie-item-acties">
          <button type="button" class="kr-historie-actie" data-historie-actie="verloop" data-historie-key="${historieKey}">bekijk verloop →</button>
          <button type="button" class="kr-historie-actie" data-historie-actie="rapport" data-historie-key="${historieKey}">rapport →</button>
        </div>
      </div>
    `;
  }).join('');
}

/**
 * Render de herbekijk-sectie (scherm-D-stijl eindoordeel) voor een
 * opgeslagen record. Gebruikt `renderEindoordeel` voor de voltooide-reis-
 * variant. Voor gestopt/verlopen reizen retourneert `renderEindoordeel`
 * een lege string (guard op status === 'voltooid'); in dat geval renderen
 * we een fallback-melding zodat de gebruiker geen leeg paneel ziet
 * (QA-refinement aandachtspunt 2).
 *
 * @param {object} record — reis-record uit historie
 * @returns {string} HTML-fragment
 */
function renderHistorieHerbekijk(record, modus) {
  if (!record) {
    return `<div class="kr-herbekijk-fallback">Geen reis-gegevens beschikbaar.</div>`;
  }
  const situaties = record.catalogusEntry && Array.isArray(record.catalogusEntry.situaties)
    ? record.catalogusEntry.situaties
    : [];
  // ITEM-0155 fase A/B — drie modi:
  //   'rapport'  (Fase A) → HTML-rapport frame m7c inline.
  //   'verloop'  (Fase B) → reisstap-tegels read-only, frame m7b.
  //   default    (backward-compat) → oude eindoordeel-view, ongewijzigd.
  if (modus === 'rapport') return _renderRapportInline(record, situaties);
  if (modus === 'verloop') return _renderHerbekijkVerloop(record, situaties);
  // Backward-compat default (ITEM-0103 gedrag): eindoordeel-scherm-D-stijl.
  const eindoordeelHtml = renderEindoordeel(record, situaties);
  if (eindoordeelHtml) return eindoordeelHtml;
  // Fallback voor gestopt/verlopen (renderEindoordeel returnt leeg).
  const statusUitleg = record.status === 'gestopt'
    ? 'Deze reis is handmatig gestopt voordat alle situaties waren afgerond.'
    : record.status === 'verlopen'
      ? 'Deze reis is verlopen na de sessie-timeout voordat alle situaties waren afgerond.'
      : 'Voor deze reis is geen volledig eindoordeel beschikbaar.';
  return `
    <div class="kr-herbekijk-fallback">
      <strong>Geen volledig eindoordeel beschikbaar.</strong><br>
      ${escapeHtml(statusUitleg)}
      Voortgang bij afsluiten: ${escapeHtml(String(record.cursor || 0))} van
      ${escapeHtml(String(record.totaalSituaties || 0))} situaties.
    </div>
  `;
}

/**
 * ITEM-0155 fase A AC 6/10 — inline HTML-rapport (frame m7c) in het
 * scherm-E-detail-blok. Strip <html>/<head> en gebruikt alleen de body-
 * inhoud + de scoped <style>-regels van _rapportHtml.
 */
function _renderRapportInline(record, situaties) {
  const rapportHtml = _rapportHtml(record, situaties);
  const bodyMatch = rapportHtml.match(/<body>([\s\S]*)<\/body>/i);
  const styleMatch = rapportHtml.match(/<style>([\s\S]*?)<\/style>/i);
  const stijl = styleMatch ? `<style>${styleMatch[1]}</style>` : '';
  const inhoud = bodyMatch ? bodyMatch[1] : rapportHtml;
  return `<div class="kr-herbekijk-rapport">${stijl}${inhoud}</div>`;
}

/**
 * ITEM-0155 fase B AC 12/13/14/15/16 — teruglees-weergave:
 *   - Permanente archiefbalk (AC 14): "Teruglezen, gespeeld [datum]
 *     · [badge] N van M reisstappen".
 *   - Reisstap-tegels read-only via `_renderStappenStripHtml` (AC 12) met
 *     archief-snapshot (cursor = totaalReisstappen zodat alle tegels
 *     'klaar' zijn en klikbaar).
 *   - Vergrendel-logica UIT: elke tegel bereikbaar (AC 12).
 *   - Archief-tegel-stijl `.kr-staptegel-archief-open` (AC 13): neutrale
 *     grijze ring, GEEN paarse "bezig"-ring.
 *   - Archief-weergave animatie-vrij (AC 15).
 *   - Stap-paneel: "Wat er gebeurde" + "Antwoord (bewaard)" + transparantie (AC 16).
 *
 * @param {object} record — reis-record met catalogusEntry, resultaten, etc.
 * @param {object[]} situaties
 * @returns {string} HTML-fragment
 */
function _renderHerbekijkVerloop(record, situaties) {
  // Archief-snapshot: alle tegels 'klaar', geen wacht-modus.
  const totaalKaarten = record.totaalReisstappen != null
    ? record.totaalReisstappen
    : (Array.isArray(situaties) && situaties.length > 0
        ? groepeerSituatiesVoorKaarten(situaties).length
        : (record.totaalSituaties || 0));
  const cursorHoog = Array.isArray(situaties) ? situaties.length : (record.cursor || 0);
  const archiefSnapshot = {
    cursor: cursorHoog,
    status: record.status || 'voltooid',
    resultaten: Array.isArray(record.resultaten) ? record.resultaten : [],
  };
  // Uitkomst-badge voor archiefbalk (AC 14).
  const oordeel = historieOordeel(record);
  const isGeslaagd = oordeel === 'geslaagd';
  const badgeKl = isGeslaagd ? 'kr-r-badge-groen' : 'kr-r-badge-rood';
  const badgeLbl = isGeslaagd ? 'geslaagd' : 'afgekeurd';
  const datum = datumLabel(record.startedAt) || 'onbekend';
  // AC 12/13 — reisstap-tegels via de bestaande helper. De archief-mode
  // wordt aangeduid via een wrapper-klasse en een neutrale open-tegel (AC 13):
  // in plaats van state.actieveReisstapIndex geven we een dedicated
  // gekozen-index mee (default = 0).
  const gekozenIdx = Number.isInteger(state.actieveReisstapIndex) && state.actieveReisstapIndex >= 0
    ? state.actieveReisstapIndex
    : 0;
  const tegelStripHtml = _renderStappenStripHtml(
    { situaties: Array.isArray(situaties) ? situaties : [] },
    archiefSnapshot,
    /*wachtOpLeverancier*/ false,
    gekozenIdx,
  );
  // Bewerk de gekozen tegel: geef hem de archief-open-klasse (AC 13) en
  // vervang de status-tekst "na reisstap N" (niet van toepassing in
  // archief) door "✓ geslaagd · geopend" of "✗ afgekeurd · geopend".
  // We passen dit direct in de HTML aan zodat we geen tweede render-pad
  // hoeven toe te voegen.
  const tegelStripArchief = _bewerkTegelsVoorArchief(tegelStripHtml, gekozenIdx, archiefSnapshot);

  // Stap-paneel voor de geopende tegel.
  const stapPaneel = _renderArchiefStapPaneel(record, situaties, gekozenIdx);

  const totaalTekst = `${totaalKaarten} van ${totaalKaarten} reisstappen`;
  return `
    <div class="kr-archief" data-archief-actief="true">
      <div class="kr-archiefbalk">Teruglezen, gespeeld ${escapeHtml(datum)} · <span class="kr-r-badge ${badgeKl}">${escapeHtml(badgeLbl)}</span> ${escapeHtml(totaalTekst)}</div>
      ${tegelStripArchief}
      ${stapPaneel}
    </div>
  `;
}

/**
 * ITEM-0155 fase B AC 13 — voeg de archief-open-klasse toe aan de gekozen
 * tegel en overschrijf de tegel-status door "✓ geslaagd · geopend" of
 * "✗ afgekeurd · geopend". Werkt op de HTML-string die door
 * `_renderStappenStripHtml` is geproduceerd; is DOM-loos.
 */
function _bewerkTegelsVoorArchief(html, gekozenIdx, snapshot) {
  if (typeof html !== 'string' || html.length === 0) return html;
  const resultaten = Array.isArray(snapshot.resultaten) ? snapshot.resultaten : [];
  // Alle tegels de archief-klasse geven (zonder de paarse "nu"-klasse). We
  // vervangen `.staptegel.nu` door `.staptegel.klaar` (in archief bestaat
  // "nu" niet). Ook `.gekozen` wordt vervangen door `.kr-staptegel-archief-open`.
  let uit = html;
  // Voor de gekozen tegel: markeer als archief-open, zet status "✓/✗ · geopend".
  const resultaatGekozen = resultaten.find((r) => r && r.situatieIndex === gekozenIdx);
  const categorie = tijdlijnCategorie('afgerond', resultaatGekozen || null, false);
  const statusTekst = categorie === 'geslaagd' ? '✓ geslaagd · geopend'
    : categorie === 'overgeslagen' ? 'overgeslagen · geopend'
    : `✗ ${MISLUKTE_TEGELS.has(categorie) ? tijdlijnLabel(categorie) : 'afgekeurd'} · geopend`;
  // Vervang binnen de gekozen tegel (data-reisstap-index="{idx}") de
  // status-tekst en voeg de archief-open-klasse toe.
  const tegelRegex = new RegExp(
    `(<button[^>]*data-reisstap-index="${gekozenIdx}"[^>]*class="[^"]*)([^"]*)"`,
  );
  uit = uit.replace(
    new RegExp(`(<button[^>]*class=")([^"]*)("[^>]*data-reisstap-index="${gekozenIdx}")`),
    (m, p1, klasses, p3) => {
      const nieuweKlasse = klasses.replace(/\s+gekozen\b/, '') + ' kr-staptegel-archief-open';
      return `${p1}${nieuweKlasse}"${p3}`;
    },
  );
  // Overschrijf de tegelstatus-inhoud van de gekozen tegel.
  const statusRegex = new RegExp(
    `(<button[^>]*data-reisstap-index="${gekozenIdx}"[^>]*>[\\s\\S]*?<span class="tegelstatus">)[^<]*(</span>)`,
  );
  uit = uit.replace(statusRegex, `$1${escapeHtml(statusTekst)}$2`);
  return uit;
}

/**
 * ITEM-0155 fase B AC 16 — archief-stap-paneel: "Wat er gebeurde" + "Antwoord
 * (bewaard)" + transparantie voor de gekozen reisstap-index.
 */
function _renderArchiefStapPaneel(record, situaties, gekozenIdx) {
  const sit = Array.isArray(situaties) && situaties[gekozenIdx] ? situaties[gekozenIdx] : null;
  if (!sit) return '<div class="kr-archief-stappaneel"><em>Geen reisstap-detail beschikbaar.</em></div>';
  const naam = flowLabel(sit.flowId) || sit.flowId || '';
  const resultaten = Array.isArray(record.resultaten) ? record.resultaten : [];
  const resultaat = resultaten.find((r) => r && r.situatieIndex === gekozenIdx) || null;
  if (resultaat && resultaat.status === 'overgeslagen') {
    return `
    <div class="kr-archief-stappaneel" data-reisstap="${gekozenIdx}">
      <div class="kr-archief-stappaneel-kop">Reisstap ${gekozenIdx + 1} · ${escapeHtml(naam)}</div>
      <div class="kr-slot-uitleg">${escapeHtml(overgeslagenUitleg(resultaat))}</div>
    </div>
  `;
  }
  const rr = resultaat ? (resultaat.runnerRecord || {}) : {};
  const stappen = Array.isArray(rr.stappen) ? rr.stappen : [];

  // "Wat er gebeurde"-blok — raadpleging-naam, endpoint, token-scope, controle.
  // Selecteer de eerste hit-stap (ontvangen_geldig of ontvangen_ongeldig).
  const hitStap = stappen.find((st) => st && (st.status === 'ontvangen_geldig' || st.status === 'ontvangen_ongeldig'));
  const raadplegingNaam = hitStap ? (queryOperatieNaam(hitStap.queryId) || _stapnaamVoorRaadpleeg(hitStap)) : '';
  const raadplegingCode = hitStap ? (hitStap.queryId || '') : '';
  const endpoint = hitStap ? (hitStap.opvangEndpoint || (hitStap.request && hitStap.request.url) || '') : '';
  const tokenScope = hitStap && hitStap.tokenMeta ? (hitStap.tokenMeta.scope || '') : '';
  const controleTekst = hitStap
    ? (hitStap.status === 'ontvangen_geldig'
        ? 'het juiste record kwam terug (correlatie klopt, verplichte velden aanwezig)'
        : 'het record wijkt af van wat verwacht werd')
    : 'geen raadpleging bewaard voor deze reisstap';

  // "Antwoord (bewaard)"-blok — werkelijkAntwoord uitklapbaar; bij ontbreken
  // een backward-compat-placeholder (AC 1 backward-compat).
  const werkelijkAntwoord = hitStap ? hitStap.werkelijkAntwoord : null;
  let antwoordBlok;
  if (werkelijkAntwoord != null) {
    antwoordBlok = `
      <details class="kr-archief-antwoord">
        <summary>Bewaarde response uitklappen</summary>
        <pre>${escapeHtml(String(werkelijkAntwoord))}</pre>
      </details>
    `;
  } else {
    antwoordBlok = `<div class="kr-archief-antwoord-leeg">Antwoord niet beschikbaar (opgespeeld vóór deze update).</div>`;
  }

  // Transparantie-paneel (bestaand blok, ongewijzigd hergebruikt).
  const transparantie = hitStap ? _renderStapTransparantie(hitStap) : '';

  return `
    <div class="kr-archief-stappaneel" data-reisstap="${gekozenIdx}">
      <div class="kr-archief-stappaneel-kop">Reisstap ${gekozenIdx + 1} · ${escapeHtml(naam)}</div>
      <div class="kr-archief-kolommen">
        <div class="kr-r-blok">
          <div class="kr-r-blok-kop">Wat er gebeurde</div>
          <div class="kr-r-blok-inhoud">
            <div><b>Raadpleging:</b> ${raadplegingNaam ? escapeHtml(raadplegingNaam) : '(geen)'}${raadplegingCode ? ` · <code>${escapeHtml(raadplegingCode)}</code>` : ''}</div>
            <div><b>Endpoint:</b> ${endpoint ? `<code>${escapeHtml(endpoint)}</code>` : '(geen)'}</div>
            <div><b>Token:</b> ${tokenScope ? `geldig · scope <code>${escapeHtml(tokenScope)}</code>` : '(geen scope bewaard)'}</div>
            <div><b>Gecontroleerd:</b> ${escapeHtml(controleTekst)}</div>
          </div>
        </div>
        <div class="kr-r-blok">
          <div class="kr-r-blok-kop">Antwoord (bewaard)</div>
          <div class="kr-r-blok-inhoud">${antwoordBlok}</div>
        </div>
      </div>
      ${transparantie ? `<div class="kr-archief-transparantie">${transparantie}</div>` : ''}
    </div>
  `;
}

// Internal: localStorage-shim. In Node (unit-tests) kan een globale stub
// worden geïnstalleerd via `globalThis.localStorage = { getItem, setItem }`.
function _getLocalStorage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch (_) {}
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch (_) {}
  return null;
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0102 · fase 3b — C3-veldcatalogus per bronhouder-flowId
// ───────────────────────────────────────────────────────────────────
// Statische spec-catalogus van de te registreren LR-records per
// bronhouder-flow. Voedt scherm C3.
//
// ITEM-0178 Deel A — de veldcatalogus is verhuisd naar het gedeelde
// bestand `public/js/lr-veldcatalogus.js` zodat losse-situatie-testen
// dezelfde structuur kan renderen zonder duplicatie. De lokale namen
// `VELD_KLASSEN` en `VELDCATALOGUS_C3` blijven bestaan als hergebruikte
// aliassen op de gedeelde export (backward-compat voor de bestaande
// renderers en unit-tests via `_internal`). Een drift-guard-test
// (`lr-veldcatalogus.test.js`) borgt dat dit bestand GEEN eigen kopie
// van de const-blokken bevat.
// ═══════════════════════════════════════════════════════════════════

const _LR_VELDCAT =
  (typeof window !== 'undefined' && window.LrVeldCatalogus)
    ? window.LrVeldCatalogus
    : (typeof require === 'function'
        ? require('./lr-veldcatalogus')
        : { LR_VELD_KLASSEN: {}, LR_VELDCATALOGUS: {}, veldTabellenVoorFlowId: () => [] });

const VELD_KLASSEN            = _LR_VELDCAT.LR_VELD_KLASSEN;
const VELDCATALOGUS_C3        = _LR_VELDCAT.LR_VELDCATALOGUS;
const veldTabellenVoorFlowId  = _LR_VELDCAT.veldTabellenVoorFlowId;

// ═══════════════════════════════════════════════════════════════════
// ITEM-0139 fase 2a — "Nu jij"-teksten per bronhouder-flowId
// ───────────────────────────────────────────────────────────────────
// Eén zin plain-language in de actieve gebiedende wijs, per flowId in
// VELDCATALOGUS_C3. De sub-blok "Nu jij" toont de leverancier in één
// oogopslag wat hij in zijn eigen software moet doen — zonder flowId-
// codes, ITEM-nummers of .pipeline-paden (AC-2, AC-13). Ontbreekt een
// entry, dan valt de renderer terug op NU_JIJ_TEKST_FALLBACK.
// ═══════════════════════════════════════════════════════════════════
const NU_JIJ_TEKSTEN = {
  // ITEM-0156 — geünificeerde S7-VERZOEK-instructie. LRI0005 legt volgorde
  // vast: eerst Verzoek, daarna VerzoekAanbieder(s). Neutrale toon, geen
  // achterhaalde flowId-referenties.
  'S7-VERZOEK':
    'Registreer eerst het Verzoek en daarna de VerzoekAanbieder(s) in uw leveringsregister, en stuur de notificatie(s) naar de sandbox.',
  'S7-AANMELDEN-VERZOEKAANBIEDER':
    'Registreer een VerzoekAanbieder én het bijbehorende Verzoek in uw leveringsregister en stuur de notificatie naar de sandbox.',
  'S7-VERZOEK-ZK':
    'Registreer een Verzoek in uw leveringsregister en stuur de notificatie naar de sandbox.',
  'S8-LEVERING-START':
    'Registreer de start van de levering (Leveringperiode) in uw leveringsregister en stuur de notificatie naar de sandbox.',
  'S9-LEVERING-GEWIJZIGD':
    'Registreer de gewijzigde Leveringperiode in uw leveringsregister en stuur de notificatie naar de sandbox.',
  'S9-BEHANDELING-NIEUW':
    'Registreer een nieuwe Behandelingperiode in uw leveringsregister en stuur de notificatie naar de sandbox.',
  'S9-BEHANDELING-GEWIJZIGD':
    'Registreer de gewijzigde Behandelingperiode in uw leveringsregister en stuur de notificatie naar de sandbox.',
  'S9-UITSTEL-NIEUW':
    'Registreer een nieuwe Uitstelperiode in uw leveringsregister en stuur de notificatie naar de sandbox.',
  'S9-UITSTEL-GEWIJZIGD':
    'Registreer de gewijzigde Uitstelperiode in uw leveringsregister en stuur de notificatie naar de sandbox.',
  'S9-AFSTEL-NIEUW':
    'Registreer een Afstel in uw leveringsregister en stuur de notificatie naar de sandbox.',
  'S9-AFSTEL-GEWIJZIGD':
    'Registreer het gewijzigde Afstel in uw leveringsregister en stuur de notificatie naar de sandbox.',
};

const NU_JIJ_TEKST_FALLBACK =
  'Registreer het bovenstaande record in uw leveringsregister en stuur de bijbehorende notificatie naar de sandbox.';

/**
 * Retourneer de "Nu jij"-zin voor een bronhouder-flowId, of de generieke
 * fallback wanneer geen entry gedefinieerd is (AC-2: nooit lege DOM-node).
 */
function nuJijTekst(flowId) {
  const t = NU_JIJ_TEKSTEN[flowId];
  return (typeof t === 'string' && t.length > 0) ? t : NU_JIJ_TEKST_FALLBACK;
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0139 fase 2b — Veldklassificatie (systeem-gegenereerd)
// ───────────────────────────────────────────────────────────────────
// Onderscheid tussen leverancier-invoervelden en systeem-gegenereerde
// velden. Drie sub-klassen (QA-geverifieerde tabel, sectie 3 AC-7):
//   'gegenereerd'  — verse PK die de leverancier-software aanmaakt bij
//                    het aanmaken van het record zelf (chip "automatisch
//                    gegenereerd").
//   'overgenomen'  — FK die de leverancier hergebruikt uit een eerder
//                    record (chip "overgenomen (correlatie)").
//   'vastlegging'  — vaststellingMoment (LDT_DatumTijd) op Levering-
//                    periode, Uitstelperiode en Afstel. Grondslag
//                    [[GGR0018]]: ≤ registratiemoment. Chip
//                    "automatisch gezet bij vastlegging". Altijd
//                    systeem-gegenereerd (het registratiemoment) —
//                    ook in productie; nooit handmatige invoer.
//   'invoer'       — leverancier-invoerveld (default). Krijgt WEL een
//                    verplicht-indicator wanneer verplicht:true.
//
// Alle drie auto-sub-klassen tonen GEEN verplicht-indicator, ook al staat
// verplicht:true in VELD_KLASSEN (AC-9). DOM-test bewijst beide kanten:
// positief (verzoekAanbiederID → kr-auto-veld) én negatief (aanbieder
// LDT_AgbCode → GEEN kr-auto-veld, WEL verplicht-indicator; AC-10, AC-11).
// ═══════════════════════════════════════════════════════════════════
const AUTO_VELD_KLASSIFICATIE = {
  VerzoekAanbieder:   { verzoekAanbiederID:   'gegenereerd', verzoekID:         'overgenomen' },
  Verzoek:            { verzoekID:            'gegenereerd', leveringID:        'overgenomen' },
  Leveringperiode:    { leveringperiodeID:    'gegenereerd', leveringID:        'overgenomen' },
  Behandelingperiode: { behandelingperiodeID: 'gegenereerd', leveringperiodeID: 'overgenomen' },
  Uitstelperiode:     { uitstelperiodeID:     'gegenereerd', leveringID:        'overgenomen' },
  Afstel:             { afstelID:             'gegenereerd', leveringID:        'overgenomen' },
};

const VELD_CHIP_LABELS = {
  gegenereerd: 'automatisch gegenereerd',
  overgenomen: 'overgenomen (correlatie)',
  vastlegging: 'automatisch gezet bij vastlegging',
};

/**
 * Bepaal de veldklassificatie ('gegenereerd' | 'overgenomen' |
 * 'vastlegging' | 'invoer') voor een veld binnen een klasse. Bron:
 * QA-geverifieerde tabel in ticket-sectie 3, AC-7 + AC-8.
 *
 * @param {string} klasseNaam — bv. 'VerzoekAanbieder'
 * @param {string} veldNaam   — bv. 'verzoekID'
 * @param {string} veldType   — bv. 'LDT_UUID'
 * @returns {'gegenereerd' | 'overgenomen' | 'vastlegging' | 'invoer'}
 */
function veldKlassificatie(klasseNaam, veldNaam, veldType) {
  if (veldNaam === 'vaststellingMoment' && veldType === 'LDT_DatumTijd') {
    return 'vastlegging';
  }
  const mapping = AUTO_VELD_KLASSIFICATIE[klasseNaam];
  if (mapping && mapping[veldNaam]) {
    return mapping[veldNaam];
  }
  return 'invoer';
}

/**
 * Vertaal een klassificatie naar het chip-label. Voor 'invoer' → null
 * (geen chip). Bron: QA-tabel; teksten zijn user-facing en mogen niet
 * afwijken van de gedefinieerde strings.
 */
function veldChipLabel(klassificatie) {
  return VELD_CHIP_LABELS[klassificatie] || null;
}

/**
 * ITEM-0140 fase 3d — bron-entiteit-afleiding voor 'overgenomen'-velden.
 * Strip achtergestelde 'ID' en capitalize eerste letter, zodat
 * `leveringID → Levering`, `verzoekID → Verzoek`, `leveringperiodeID →
 * Leveringperiode`. De helper is puur (input → string of null) zonder
 * hardcoded lookup-tabel: elk nieuw FK-veld dat op `-ID` eindigt werkt
 * automatisch. Retourneert `null` wanneer de veldnaam niet op `ID`
 * eindigt of leeg blijft na strippen (defensief).
 *
 * @param {string} veldNaam
 * @returns {string|null}
 */
function _bronEntiteitVoorOvergenomen(veldNaam) {
  if (typeof veldNaam !== 'string' || veldNaam.length === 0) return null;
  if (!veldNaam.endsWith('ID')) return null;
  const stam = veldNaam.slice(0, -2);
  if (stam.length === 0) return null;
  return stam.charAt(0).toUpperCase() + stam.slice(1);
}

// ── HTML-escape (klein en herhaalbaar) ───────────────────────────────
function escapeHtml(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0102 · fase 3b — pure render-helpers voor detail-schermen
// ───────────────────────────────────────────────────────────────────
// C1 notificatie-blok, C2 raadpleeg-blok + verschilblok, C3 veldtabel,
// D eindoordeel. Alle helpers zijn PURE FUNCTIES (input → string) zonder
// DOM-afhankelijkheid, geëxporteerd via `module.exports._internal` voor
// unit-tests. Zie ketentest-reis-ui.test.js.
// ═══════════════════════════════════════════════════════════════════

/**
 * Leesbare weergave van een JSON-waarde in een <pre>-blok. Bij `null` /
 * `undefined` toont een defensieve tekst; niet een lege container.
 *
 * ITEM-0106 — String-waarden (bijv. multi-line GraphQL-query) worden
 * DIRECT in de <pre> gerenderd zonder JSON.stringify. Voorheen werden
 * newlines in de query dan geëscaped als letterlijke `\n`. `escapeHtml`
 * raakt newlines niet, dus echte regelafbrekingen blijven behouden.
 * Objecten en arrays behouden hun leesbare stringify-formatting.
 */
function _jsonBlok(waarde, leegLabel) {
  if (waarde == null) {
    return `<div class="kr-detail-onbekend">${escapeHtml(leegLabel || 'geen inhoud beschikbaar')}</div>`;
  }
  if (typeof waarde === 'string') {
    return `<pre class="kr-detail-mono">${escapeHtml(waarde)}</pre>`;
  }
  let tekst;
  try { tekst = JSON.stringify(waarde, null, 2); }
  catch (_) { tekst = String(waarde); }
  return `<pre class="kr-detail-mono">${escapeHtml(tekst)}</pre>`;
}

/**
 * Ack-status leesbaar maken. Waarden komen uit opvang-runner.ackStatus
 * (`'pass'`, `'timeout'`, `'non-200'`, `'trigger-fout'`) of van de
 * bronhouder-runner (`'GESLAAGD'`, `'AFGEKEURD'`, `'NIET_ONTVANGEN'`).
 */
function ackStatusLabel(waarde) {
  const map = {
    pass:              'ontvangen (HTTP 200)',
    timeout:           'time-out (geen ack)',
    'non-200':         'HTTP-fout (geen 200)',
    'trigger-fout':    'trigger-fout',
    GESLAAGD:          'GESLAAGD',
    AFGEKEURD:         'AFGEKEURD',
    NIET_ONTVANGEN:    'NIET_ONTVANGEN',
  };
  if (waarde == null) return '(onbekend)';
  return map[waarde] || String(waarde);
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0141 4c AC-14 — QUERY_OPERATIE_NAAM: query-code → leesbare naam
// ───────────────────────────────────────────────────────────────────
// Statische mapping van queryId (bv. QLR-0006-ZK) naar de spec-conforme
// operatie-naam (bv. "Leveringperiode"). Bron: elk query-artefact in
// iwlz-specs/*/graphql/queries/*/<code>.md draagt frontmatter
// `operatie-naam:` die de GraphQL-root-query benoemt (bv. "Levering",
// "Leveringperiode", "Bemiddelingspecificatie"). Deze mapping wordt in de
// UI gebruikt om de leesbare beschrijving vóór de code-tag te zetten:
// "Raadpleging N — Leveringperiode  QLR-0006-ZK" i.p.v. "Stap N · QLR-0006-ZK".
// Onbekende queryId's krijgen een lege operatie-naam; de code blijft dan
// primair (defensief fall-back).
// ═══════════════════════════════════════════════════════════════════
const QUERY_OPERATIE_NAAM = {
  'QLR-0001-ZA':  'Levering',
  'QLR-0002-ZA':  'VerzoekAanbieder',
  'QLR-0004-ZK':  'Verzoek',
  'QLR-0006-ZK':  'Leveringperiode',
  'QLR-0007-ZK':  'Uitstelperiode',
  'QLR-0008-ZK':  'Afstel',
  'QLR-0010-ZK':  'Behandelingperiode',
  'QBR-0001-ZA':  'Bemiddelingspecificatie',
  'QBR-0002-ZA':  'Bemiddelingspecificatie',
  'QBR-0003-ZA':  'Bemiddelingspecificatie',
  'QBR-0009-ZAr': 'Regiehouder',
  'QIR-0002-ZA':  'WlzIndicatie',
};

/**
 * Retourneer de spec-conforme operatie-naam voor een query-code, of een
 * lege string bij onbekende codes (defensief; caller toont dan alleen
 * de code als kop).
 *
 * @param {string} queryId — bv. 'QLR-0006-ZK'
 * @returns {string} operatie-naam (bv. 'Leveringperiode') of ''
 */
function queryOperatieNaam(queryId) {
  if (typeof queryId !== 'string' || queryId === '') return '';
  return QUERY_OPERATIE_NAAM[queryId] || '';
}

/**
 * Render C1 — notificatie-payload + ack-status als één blok. Werkt voor
 * beide sporen: ontvangend (`ackDetail.request` als payload,
 * `ackStatus`) en bronhouder (`stappen[0].ontvangenPayload`,
 * `eindoordeel`).
 *
 * @param {object} arg
 * @param {*} arg.payload   — request-payload of ontvangen notificatie
 * @param {string} arg.ackTekst — leesbare status
 * @returns {string} HTML-fragment
 */
function renderNotificatieBlok({ payload, ackTekst, transparantieStap } = {}) {
  // Belangrijke velden apart uitlichten (spec-conforme velden uit
  // notificatie-schema): eventType, afzenderID, ontvangerID, subjectList.
  const p = payload && typeof payload === 'object' ? payload : null;
  const eventType   = p ? (p.eventType   || '') : '';
  const afzenderID  = p ? (p.afzenderID  || '') : '';
  const ontvangerID = p ? (p.ontvangerID || '') : '';
  const sl0 = p && Array.isArray(p.subjectList) ? p.subjectList[0] : null;
  const recordID = sl0 ? (sl0.recordID || '') : '';
  const subject  = sl0 ? (sl0.subject  || '') : '';

  // ITEM-0140 fase 3b — payload-annotaties. Spec-verankerde teksten voor de
  // twee sleutel-annotaties op de subjectList-entry:
  //   recordID → "het op te halen record" (spec NIEUW_VERZOEKAANBIEDER_
  //              AANBIEDER en NIEUW_VERZOEK_ZORGKANTOOR).
  //   subject  → "context/ouder" (bovenliggende entiteit).
  // De leverancier ziet dan direct welk record hij moet raadplegen en wat
  // de bovenliggende context is. Verzoekaanbiederid wordt indirect
  // uitgelicht doordat het als recordID-annotatie op de S7-notificatie
  // verschijnt. Zie AC-13/14/16.
  //
  // ITEM-0140 fase 3d — AC-15: recordID is een ID-blok met CSS-klasse
  // `tabular-nums` én een kopieerknop. `opts.kopieerbaar:true` schakelt
  // beide in; andere kernvelden blijven een kale <code>-lopende-tekst
  // (fase-4-scope voor kopieerknoppen op bemiddelingspecificatieID /
  // wlzIndicatieID / leveringID; AC-15-scope is exclusief recordID).
  // Data-attribuut-contract (`data-kopieer-value`) laat de delegated
  // handler `bindKopieerKnoppen` (r4520 e.v.) de bestaande globale
  // `kopieer()`-helper uit app.js:276 aanroepen — zelfde stijl/gedrag
  // als de andere kopieerknoppen in het portaal (bv. gql-playground).
  const kernrij = (label, waarde, annotatie, opts) => {
    if (!waarde) return '';
    const kop = `<span class="kr-detail-key">${escapeHtml(label)}${annotatie ? ` <span class="kr-detail-annotatie">: ${escapeHtml(annotatie)}</span>` : ''}</span>`;
    if (opts && opts.kopieerbaar === true) {
      // ID-blok: tabular-nums-klasse + kopieerknop met data-attribuut.
      return `<div class="kr-detail-rij"><div class="kr-detail-idblok">${kop}<code class="tabular-nums kr-recordid-code">${escapeHtml(waarde)}</code><button type="button" class="btn btn-sm kr-kopieer-btn kr-kopieer-recordid" data-kopieer-value="${escapeHtml(waarde)}" data-kopieer-label="${escapeHtml(label)}" aria-label="Kopieer ${escapeHtml(label)} naar klembord">Kopieer</button></div></div>`;
    }
    return `<div class="kr-detail-rij">${kop}<code>${escapeHtml(waarde)}</code></div>`;
  };

  const kern = p
    ? `<div class="kr-detail-kernvelden">
         ${kernrij('eventType',   eventType)}
         ${kernrij('afzenderID',  afzenderID)}
         ${kernrij('ontvangerID', ontvangerID)}
         ${kernrij('subjectList[0].recordID', recordID, 'het op te halen record', { kopieerbaar: true })}
         ${kernrij('subjectList[0].subject',  subject,  'context/ouder')}
       </div>`
    : '';

  // ITEM-0140 fase 3a — transparantie-blok bovenaan de notificatie-detail.
  // Discriminator-orthogonaliteit (AC-5/AC-6/AC-8):
  //   viaBronhouderOntvanger:true → bronhouder-spoor (leverancier stuurt
  //     naar sandbox; render "Direct — geen PEP-tussenkomst"). LET OP:
  //     het endpoint accepteert óók PEP-geforwarde GraphQL-varianten
  //     (bronhouder-ontvanger.js r9-11), maar het label dekt de
  //     PRIMAIRE directe REST-POST — dat is de reguliere leverancier-flow.
  //   request.url present → ontvangend-spoor (ackDetail doorgegeven; de
  //     sandbox POST naar de leverancier-notificatie-ontvanger).
  //     ackDetail.httpStatus staat TOP-LEVEL, NIET geneste in .response
  //     (opvang-runner-uitvoer, AC-6). Dedicated helper reads dat pad.
  //   null/undefined → geen transparantie-blok (backward-compat, AC-8).
  let transparantieBlok = '';
  if (transparantieStap && typeof transparantieStap === 'object') {
    if (transparantieStap.viaBronhouderOntvanger === true) {
      transparantieBlok = _renderBronhouderOntvangstTransparantie(transparantieStap);
    } else if (transparantieStap.request && typeof transparantieStap.request.url === 'string') {
      transparantieBlok = _renderNotificatieAckTransparantie(transparantieStap);
    }
  }

  // ITEM-0140 fase 3a — JSON-payload als inklapbaar `<details>` wanneer
  // het transparantie-blok bovenaan staat: de leverancier ziet dan eerst
  // de leesbare kernvelden + annotaties + endpoint/trace, en de ruwe
  // JSON alleen op verzoek. Zonder transparantieStap (backward-compat,
  // AC-3) blijft de payload zoals hij was — identieke output vóór
  // deze wijziging.
  const payloadSectie = transparantieBlok
    ? `<details class="kr-detail-payload-toggle">
         <summary>Payload (JSON), klik om te tonen</summary>
         ${_jsonBlok(payload, 'Geen notificatie-payload beschikbaar (bijv. bij een time-out of trigger-fout).')}
       </details>`
    : `<div class="kr-detail-label">Payload (JSON)</div>
       ${_jsonBlok(payload, 'Geen notificatie-payload beschikbaar (bijv. bij een time-out of trigger-fout).')}`;

  // ITEM-0110 — titel "Notificatie ontvangen". iWlz-notificatie is een
  // netwerkmodel-event; "melding" is een aparte term (foutmelding /
  // iWLZFOUTMELDING). Voorheen ITEM-0106 gebruikte "M-woord" (verwarrend).
  //
  // ITEM-0141 4c AC-13 — plain-language uitleg: geen "bronhouder-spoor"/
  // "ontvangend-spoor"-jargon in de user-facing tekst. De rol-informatie
  // (endpoint/afzender) staat al in het transparantie-blok hieronder.
  return `
    <div class="kr-detail-blok">
      <div class="kr-detail-titel">Notificatie ontvangen</div>
      <div class="kr-detail-uitleg">
        De sandbox stuurde jou de notificatie, of jij stuurde hem naar de
        sandbox. In beide gevallen bevestigt de ontvanger via HTTP 200 dat
        het systeem de notificatie heeft ontvangen.
      </div>
      ${transparantieBlok}
      ${kern}
      ${payloadSectie}
      <div class="kr-detail-label">Ack-status</div>
      <div class="kr-detail-status"><code>${escapeHtml(ackTekst || '(onbekend)')}</code></div>
    </div>
  `;
}

/**
 * Render C2 — raadpleeg-blok met verwacht náást werkelijk. Wanneer
 * `werkelijkeQuery`/`werkelijkeVariabelen` afwezig zijn (bijv. status
 * `niet_ontvangen`), rendert het blok een uitleg zonder JSON-payload.
 *
 * @param {object} stap  — stap-record uit runnerRecord.stappen[n]
 * @returns {string} HTML-fragment
 */
function renderRaadpleegBlok(stap) {
  if (!stap || typeof stap !== 'object') {
    return `<div class="kr-detail-blok"><div class="kr-detail-onbekend">Geen raadpleeg-stap.</div></div>`;
  }
  const heeftVerwacht = stap.verwachteQuery != null || stap.verwachteVariabelen != null;
  const heeftHit      = stap.werkelijkeQuery != null || stap.werkelijkeVariabelen != null;
  // ITEM-0141 4c AC-14 — plain-language: leesbare stap-naam primair, query-ID
  // secundair als <code>-tag. De queryId (bv. QLR-0006-ZK) wordt gemapt naar
  // een spec-conforme operatie-naam via QUERY_OPERATIE_NAAM (bron:
  // iwlz-specs/*/graphql/queries/*/<code>.md frontmatter `operatie-naam`).
  // Onbekende codes vallen terug op de code zelf zodat er nooit een lege
  // titel verschijnt.
  const stapNr    = stap.stap || '';
  const queryId   = stap.queryId || '';
  const opNaam    = queryOperatieNaam(queryId);
  const opvangKop = `Raadpleging ${escapeHtml(String(stapNr))}${opNaam ? `: ${escapeHtml(opNaam)}` : ''}${queryId ? ` <code class="kr-detail-querycode">${escapeHtml(queryId)}</code>` : ''}`;
  // ITEM-0106 — neutraal_optioneel: een niet-getriggerde optionele
  // raadpleging wordt neutraal (grijs) gerenderd, NOOIT rood. Geen
  // "afwijking"-taal, geen kr-detail-verschil-fail. Sluit aan op
  // ITEM-0105-D (opvang-runner markeert de stap; record.status blijft pass).
  if (stap.status === 'neutraal_optioneel') {
    return `
      <div class="kr-detail-blok">
        <div class="kr-detail-titel">${opvangKop}</div>
        <div class="kr-detail-onbekend">
          Optionele raadpleging niet getriggerd, de notificatie leidde
          niet tot een raadpleging.
        </div>
      </div>
    `;
  }
  // AC-2 defensive: bestaande stap-records zonder verwachteQuery (bv. na
  // timeout in oude runs) tonen alleen een leesbare melding — geen
  // uncaught exception. ITEM-0137 (AC-9): raadpleger-records (met
  // `request.url`) hebben géén `verwachteQuery` maar krijgen wél de
  // transparantie-sectie zodat endpoint/register/token/trace-ID zichtbaar
  // zijn. Zelfde geldt voor opvang-records met `viaPep === true` in de
  // defensieve tak.
  if (!heeftVerwacht && !heeftHit) {
    const trans = _renderStapTransparantie(stap);
    return `
      <div class="kr-detail-blok">
        <div class="kr-detail-titel">${opvangKop}</div>
        ${trans}
        <div class="kr-detail-onbekend">Geen verzoek ontvangen${stap.fout ? ': ' + escapeHtml(stap.fout) : '.'}</div>
      </div>
    `;
  }
  // ITEM-0137 fase 2/3 — transparantiesectie bovenaan. Twee spoortypes
  // worden orthogonaal gediscrimineerd: raadpleger-records op `request.url`,
  // opvang-records op `viaPep === true`. De condities zijn wederzijds
  // exclusief (raadpleger-records hebben geen `viaPep`; opvang-records
  // hebben geen `request.url`), maar we hanteren `else if` zodat een
  // toekomstige velduitbreiding nooit tot dubbel-rendering leidt.
  const transparantieBlok = _renderStapTransparantie(stap);
  // AC-6: altijd de twee-kolom layout tonen wanneer we minstens de
  // spec-verwachting hebben. Rechts vullen we met een leesbare melding
  // als de leverancier geen verzoek stuurde.
  return `
    <div class="kr-detail-blok">
      <div class="kr-detail-titel">Raadpleging: ${opvangKop}</div>
      <div class="kr-detail-uitleg">
        Links: de spec-verwachting (queryTemplate + berekende variabelen op
        basis van het testgeval). Rechts: het GraphQL-verzoek dat de
        leverancier daadwerkelijk stuurde.
      </div>
      ${transparantieBlok}
      <div class="kr-detail-tweekolom">
        <div>
          <div class="kr-detail-label">Verwachte query</div>
          ${_jsonBlok(stap.verwachteQuery, 'Geen spec-template geregistreerd.')}
          <div class="kr-detail-label">Verwachte variabelen</div>
          ${_jsonBlok(stap.verwachteVariabelen, 'Geen verwachte variabelen berekend.')}
        </div>
        <div>
          <div class="kr-detail-label">Werkelijke query</div>
          ${_jsonBlok(stap.werkelijkeQuery, stap.fout || 'Geen verzoek ontvangen op deze stap.')}
          <div class="kr-detail-label">Werkelijke variabelen</div>
          ${_jsonBlok(stap.werkelijkeVariabelen, 'Geen variabelen in het leverancier-verzoek.')}
        </div>
      </div>
      ${renderVerschilBlok(stap)}
    </div>
  `;
}

// ITEM-0137 fase 2/3 — orthogonale discriminatie tussen raadpleger-pad
// (afnemer, records met `stap.request?.url`) en opvang-pad (records met
// `stap.viaPep === true`). ITEM-0140 fase 3a — derde tak:
// `stap.viaBronhouderOntvanger === true` (bronhouder-spoor notificatie-
// ontvangst, gezet door bronhouder-runner._bronhouderOntvangstTransparantie).
// De drie takken zijn wederzijds exclusief per constructie: raadpleger-
// records hebben geen `viaPep`/`viaBronhouderOntvanger`; opvang-records
// hebben geen `request.url`/`viaBronhouderOntvanger`; bronhouder-ontvangst-
// records hebben geen `request.url`/`viaPep`. Retourneert lege string
// wanneer alle drie condities falen (bijv. neutraal_optioneel of andere
// legacy-vormen zonder transparantie-data). AC-17: geen crash, geen
// "undefined".
function _renderStapTransparantie(stap) {
  if (!stap || typeof stap !== 'object') return '';
  const heeftRaadplegerUrl = stap.request && typeof stap.request.url === 'string';
  if (heeftRaadplegerUrl) {
    return _renderAfnemerTransparantie(stap);
  } else if (stap.viaBronhouderOntvanger === true) {
    return _renderBronhouderOntvangstTransparantie(stap);
  } else if (stap.viaPep === true) {
    return _renderOpvangTransparantie(stap);
  }
  return '';
}

// ITEM-0137 fase 2 — afnemer-transparantie (raadpleger-pad). Toont
// endpoint (`request.url`), register (`request.register`), route-label
// afgeleid van `tokenMeta != null`, token-identificatie sub/scope/audience
// (NOOIT de raw JWT), X-B3 trace-ID en HTTP-status. Alle waarden komen uit
// het bestaande stap-record — de raw token zit NIET in `request` (alleen
// `queryId/query/variables/tracing/register/url` — zie raadpleger.js
// requestBasis()) en ook niet in `tokenMeta` (afgeleide claims).
function _renderAfnemerTransparantie(stap) {
  const req = stap.request || {};
  const resp = stap.response || {};
  const endpoint = req.url || null;
  const register = req.register || null;
  const traceId  = (req.tracing && req.tracing.traceId) || null;
  const status   = (resp.httpStatus != null) ? String(resp.httpStatus) : 'geen HTTP-response ontvangen';
  // Route-label: datagestuurd via _transparantieRouteLabel op een virtueel
  // { viaPep, tokenMeta }-object. Voor raadpleger-pad is `viaPep:true`
  // (er wordt daadwerkelijk via PEP-mock geroepen); ontbreekt tokenMeta
  // dan toont het label "Via PEP — token vereist".
  const label = _transparantieRouteLabel({ viaPep: true, tokenMeta: stap.tokenMeta || null });
  const tokenSectie = _transparantieTokenSectie(stap.tokenMeta || null);
  const registerLabel = register ? register.toUpperCase() : null;
  return `
    <div class="kr-detail-transparantie">
      <div><span class="kr-detail-label">Endpoint:</span> ${endpoint ? escapeHtml(endpoint) : '<span class="kr-detail-onbekend">niet beschikbaar</span>'}</div>
      <div><span class="kr-detail-label">Register:</span> ${registerLabel ? escapeHtml(registerLabel) : '<span class="kr-detail-onbekend">niet beschikbaar</span>'}</div>
      <div><span class="kr-detail-label">Route:</span> ${escapeHtml(label)}</div>
      ${tokenSectie}
      <div><span class="kr-detail-label">X-B3 trace-ID:</span> ${traceId ? `<code>${escapeHtml(traceId)}</code>` : '<span class="kr-detail-onbekend">niet beschikbaar</span>'}</div>
      <div><span class="kr-detail-label">HTTP-status:</span> ${escapeHtml(status)}</div>
    </div>
  `;
}

// ITEM-0137 fase 3 — opvang-transparantie (leverancier stuurt zelf naar
// sandbox-PEP-mock; via `bouwCaptureEntry` opgevangen). Toont
// opvang-endpoint, "Via PEP-mock — token vereist" (leverancier-token
// wordt NIET geparsed), inbound X-B3 trace-ID en HTTP-status. AC-17:
// records die de nieuwe velden missen renderen geen sectie.
function _renderOpvangTransparantie(stap) {
  const endpoint  = stap.opvangEndpoint || null;
  const traceId   = stap.inboundTraceId || null;
  const status    = (stap.inboundHttpStatus != null)
    ? String(stap.inboundHttpStatus)
    : 'niet ontvangen';
  return `
    <div class="kr-detail-transparantie">
      <div><span class="kr-detail-label">Leverancier stuurt naar:</span> ${endpoint ? escapeHtml(endpoint) : '<span class="kr-detail-onbekend">niet beschikbaar</span>'}</div>
      <div><span class="kr-detail-label">Route:</span> Via PEP-mock, token vereist</div>
      <div><span class="kr-detail-label">X-B3 trace-ID (inbound):</span> ${traceId ? `<code>${escapeHtml(traceId)}</code>` : '<span class="kr-detail-onbekend">niet ontvangen</span>'}</div>
      <div><span class="kr-detail-label">HTTP-status (sandbox-antwoord aan leverancier):</span> ${escapeHtml(status)}</div>
    </div>
  `;
}

// ITEM-0140 fase 3a — bronhouder-ontvangst-transparantie. Leverancier stuurt
// zijn NIEUW_*-notificatie naar het sandbox-endpoint
// `POST /api/bronhouder/ontvang-notificatie` (server.js r2020;
// bronhouder-ontvanger.js). De ontvangst-route accepteert beide varianten:
//   - directe POST (leverancier zonder PEP)
//   - via PEP (RFC0014 §4.1.3: authorizationEndpointuri = pep/notificatie;
//     PEP forwardt met een `claims`-header vanuit `proxy.js` r43).
//
// ITEM-0180 — route-label is datagestuurd op `stap.viaPep`, gezet door
// `_bronhouderOntvangstTransparantie` in bronhouder-runner.js op basis
// van `entry.viaPep` (de bronhouder-ontvanger tagt de entry aan de hand
// van de aanwezigheid van de `claims`-header). Het hardcoded label
// "Direct — geen PEP-tussenkomst" gaf een vals beeld bij pepAan=true;
// vervangen door een tweewegs-label.
//
// null-fallbacks (AC-4/AC-7):
//   opvangEndpoint  = null → "niet beschikbaar"
//   inboundTraceId  = null → "niet ontvangen"
//   inboundHttpStatus = null → "niet beschikbaar" (eerlijk; de status
//     wordt niet in de entry opgeslagen, het endpoint retourneert
//     altijd 200 bij een geldige notificatie).
function _renderBronhouderOntvangstTransparantie(stap) {
  const endpoint = stap.opvangEndpoint || null;
  const traceId  = stap.inboundTraceId || null;
  const status   = (stap.inboundHttpStatus != null)
    ? String(stap.inboundHttpStatus)
    : 'niet beschikbaar';
  // ITEM-0180 — datagestuurd label. `stap.viaPep === true` is de expliciete
  // check (evenals bij `_renderStapTransparantie` r1637); ontbrekend of
  // false → default "Direct — geen PEP-tussenkomst".
  const routeLabel = stap.viaPep === true
    ? 'via PEP (RFC0014 §4.1.3)'
    : 'Direct, geen PEP-tussenkomst';
  return `
    <div class="kr-detail-transparantie">
      <div><span class="kr-detail-label">Leverancier stuurt naar:</span> ${endpoint ? escapeHtml(endpoint) : '<span class="kr-detail-onbekend">niet beschikbaar</span>'}</div>
      <div><span class="kr-detail-label">Route:</span> ${escapeHtml(routeLabel)}</div>
      <div><span class="kr-detail-label">X-B3 trace-ID (inbound):</span> ${traceId ? `<code>${escapeHtml(traceId)}</code>` : '<span class="kr-detail-onbekend">niet ontvangen</span>'}</div>
      <div><span class="kr-detail-label">HTTP-status (sandbox-antwoord):</span> ${escapeHtml(status)}</div>
    </div>
  `;
}

// ITEM-0140 fase 3a — ackDetail-transparantie voor het ontvangend-spoor.
// Dedicated render-helper omdat `ackDetail.httpStatus` TOP-LEVEL staat
// (opvang-runner-uitvoer, r388-393) en NIET geneste in `.response.
// httpStatus` zoals bij raadpleger-records (raadpleger.js requestBasis()).
// Direct `_renderAfnemerTransparantie` aanroepen zou "geen HTTP-response
// ontvangen" tonen — bug. AC-6 schrijft top-level pad voor.
//
// De ackDetail-shape bevat geen `tracing`-veld (opvang-runner slaat
// alleen url + variables op in `request`). AC-6: bij afwezige traceId
// tonen we "niet beschikbaar" — geen crash.
function _renderNotificatieAckTransparantie(ackDetail) {
  const req = (ackDetail && ackDetail.request) || {};
  const endpoint = req.url || null;
  const traceId  = (req.tracing && req.tracing.traceId) || null;
  const status   = (ackDetail && ackDetail.httpStatus != null)
    ? String(ackDetail.httpStatus)
    : 'niet beschikbaar';
  return `
    <div class="kr-detail-transparantie">
      <div><span class="kr-detail-label">Sandbox stuurt naar:</span> ${endpoint ? escapeHtml(endpoint) : '<span class="kr-detail-onbekend">niet beschikbaar</span>'}</div>
      <div><span class="kr-detail-label">X-B3 trace-ID:</span> ${traceId ? `<code>${escapeHtml(traceId)}</code>` : '<span class="kr-detail-onbekend">niet beschikbaar</span>'}</div>
      <div><span class="kr-detail-label">HTTP-status (ack van leverancier):</span> ${escapeHtml(status)}</div>
    </div>
  `;
}

/**
 * Render de verschilsectie onder een C2-blok. Semantiek:
 *   - status 'ontvangen_geldig' → "Conform spec".
 *   - status 'ontvangen_ongeldig' + verschil[]-lengte > 0 → tabel.
 *   - status 'ontvangen_ongeldig' + verschil[]-lengte 0 → generieke tekst
 *     (afwijking gedetecteerd maar niet op variabele-niveau, bijv. veldset).
 *
 * @param {object} stap — stap-record uit opvang-runner
 * @returns {string} HTML-fragment (of lege string)
 */
function renderVerschilBlok(stap) {
  if (!stap) return '';
  if (stap.status === 'ontvangen_geldig') {
    return `<div class="kr-detail-verschil-ok">Conform spec, geen afwijkingen op variabele-niveau.</div>`;
  }
  if (stap.status !== 'ontvangen_ongeldig') return '';
  const rijen = Array.isArray(stap.verschil) ? stap.verschil : [];
  if (rijen.length === 0) {
    return `
      <div class="kr-detail-verschil-fail">
        Afwijking gedetecteerd (${escapeHtml(stap.fout || 'zonder specifieke rede')}),
        maar niet op variabele-niveau. Zie de query-vergelijking hierboven.
      </div>
    `;
  }
  return `
    <div class="kr-detail-verschil-fail">Afwijkingen (${rijen.length}):</div>
    <table class="kr-detail-tabel">
      <thead>
        <tr><th>Veld</th><th>Verwacht</th><th>Werkelijk</th></tr>
      </thead>
      <tbody>
        ${rijen.map((r) => `
          <tr>
            <td><code>${escapeHtml(r.veld || '')}</code></td>
            <td><code>${escapeHtml(_toKort(r.verwacht))}</code></td>
            <td><code>${escapeHtml(_toKort(r.werkelijk))}</code></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function _toKort(waarde) {
  if (waarde == null) return '(afwezig)';
  if (typeof waarde === 'string') return waarde;
  try { return JSON.stringify(waarde); }
  catch (_) { return String(waarde); }
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0136 — fixture-waarde-formatters per LDT-type
// ───────────────────────────────────────────────────────────────────
// De server-side helper `_bouwFixtureWaardenVoorSituaties` in
// `flow-test-engine/reis-definitie.js` levert RAW fixture-waarden aan
// per situatie (aandachtspunt C). De frontend formatteert per veld-
// type in `VELD_KLASSEN` (vb. `LDT_Percentage` → `formatToewijzing-
// PercentageInstructie(waarde)`, `LDT_JaNee` → "1 (Ja)" / "2 (Nee)").
//
// Spec-labels (AC-18):
//   - COD260  Ja/Nee                     : 1=Ja, 2=Nee
//   - COD578  Leveringsvorm              : 2=PGB, 4=Verblijf, 5=VPT,
//                                           7=MPT, 8=DTV, 9=VKB
//   - COD165  SoortToewijzing            : 1=Regulier, 3=Overbrugging,
//                                           5=Administratief
//   - COD167  Leveringsstatus            : 1=Actief wachtend,
//                                           2=Wacht op voorkeur,
//                                           3=Wacht uit voorzorg,
//                                           4=In zorg, 5=Einde zorgvraag,
//                                           6=Urgent plaatsen,
//                                           7=Actief plaatsen
//   - COD168  LeveringsstatusClassificatie : (o.a.) 12=Voorkeuraanbieder
//                                           leidend, 13=Specifieke
//                                           locatie/woonwens
//   - COD1005 RedenBeeindiging           : 17/19/20/23 (spec-literale
//                                           labels, incl. "(toewijzing
//                                           sluiten)"/"(toewijzing aan-
//                                           houden)" bij 19/20)
//   - COD1006 RedenUitstelLevering       : 12/18 (spec-literale labels,
//                                           incl. "nu" + "zorg of onder-
//                                           steuning")
//   - COD1007 RedenAfstelLevering        : 12/21 (spec-literale labels,
//                                           incl. "zorg of ondersteuning"
//                                           bij 12)
//   - COD1010 ToeslagReden               : (o.a.) 2=PTZ, 11=Non-invasieve
//                                           beademing
// Alleen codes die in fixtures/lr.js voorkomen krijgen een label; overige
// waarden vallen terug op alleen de code (defensief; toont geen mislei-
// dende label). Geen verzonnen labels.
// ═══════════════════════════════════════════════════════════════════

const CODELIJST_LABELS = {
  LDT_JaNee: {
    '1': 'Ja',
    '2': 'Nee',
  },
  LDT_Leveringsvorm: {
    '2': 'PGB',
    '4': 'Verblijf',
    '5': 'VPT',
    '7': 'MPT',
    '8': 'DTV',
    '9': 'VKB',
  },
  LDT_SoortToewijzing: {
    '1': 'Regulier',
    '3': 'Overbrugging',
    '5': 'Administratief',
  },
  LDT_Leveringsstatus: {
    '1': 'Actief wachtend',
    '2': 'Wacht op voorkeur',
    '3': 'Wacht uit voorzorg',
    '4': 'In zorg',
    '5': 'Einde zorgvraag',
    '6': 'Urgent plaatsen',
    '7': 'Actief plaatsen',
  },
  LDT_LeveringsstatusClassificatie: {
    '12': 'Voorkeuraanbieder leidend',
    '13': 'Specifieke locatie/woonwens',
  },
  // COD1005 — spec-literal labels (QA-final correctie ITEM-0136-iter-1):
  // waarden 19/20 dragen de instructie "(toewijzing sluiten)"/"(toewijzing
  // aanhouden)" LETTERLIJK in de spec-omschrijving; die MOET mee getoond
  // worden (AC-11: geen vrije inkorting). Bron:
  // iwlz-specs/leveringsregister-1/codelijsten/COD1005.md.
  LDT_RedenBeeindigingLevering: {
    '17': 'Overplaatsing',
    '19': 'Levering zorg of ondersteuning is definitief beëindigd (toewijzing sluiten)',
    '20': 'Levering zorg of ondersteuning is tijdelijk beëindigd (toewijzing aanhouden)',
    '23': 'Nieuwe toewijzing',
  },
  // COD1006 — spec-literal (QA-final correctie): het bijwoord "nu" en de
  // frase "zorg of ondersteuning" komen letterlijk uit de codelijst-MD
  // (iwlz-specs/leveringsregister-1/codelijsten/COD1006.md).
  LDT_RedenUitstelLevering: {
    '12': 'Cliënt wil nu de zorg of ondersteuning nog niet',
    '18': 'Aanbieder kan nu de zorg of ondersteuning nog niet leveren',
  },
  // COD1007 — spec-literal (QA-final correctie): "zorg of ondersteuning"
  // conform iwlz-specs/leveringsregister-1/codelijsten/COD1007.md.
  LDT_RedenAfstelLevering: {
    '12': 'Cliënt wil de zorg of ondersteuning niet',
    '21': 'Overdracht toewijzing',
  },
  LDT_ToeslagReden: {
    '2':  'Palliatief terminale zorg',
    '11': 'Non-invasieve beademing',
  },
};

/**
 * Formatteer een raw fixture-waarde tot een leesbare cel-string voor de
 * Waarde-kolom in de "Registreer record"-kaart. AC-11 (uniform per veld-
 * type):
 *   - undefined (geen fixture-record of veld ontbreekt) → ''
 *   - null (optioneel veld leeg in fixture)             → '—'
 *   - LDT_UUID                                          → '(gegenereerd)'
 *   - LDT_Percentage                                    → helper (raw + mens)
 *   - LDT_JaNee / codelijst met label                   → 'code (label)'
 *   - LDT_Datum / LDT_DatumTijd / overige               → raw string
 *
 * @param {*} rawWaarde
 * @param {string} veldType — één van de LDT_*-types in VELD_KLASSEN
 * @returns {string}
 */
function formatFixtureWaarde(rawWaarde, veldType) {
  if (rawWaarde === undefined) return '';
  if (rawWaarde === null) return '—';
  if (veldType === 'LDT_UUID') return '(gegenereerd)';
  if (veldType === 'LDT_Percentage') {
    return formatToewijzingPercentageInstructie(rawWaarde);
  }
  const codeLabels = CODELIJST_LABELS[veldType];
  if (codeLabels) {
    const code = String(rawWaarde);
    const label = codeLabels[code];
    return label ? `${code} (${label})` : code;
  }
  // LDT_Datum, LDT_DatumTijd, LDT_AgbCode, LDT_Product, overige: raw.
  return String(rawWaarde);
}

/**
 * Render C3 — invoerkaart met drie vaste sub-blokken (ITEM-0139 fase 2a):
 *   1. "Nu jij" — één zin in leveranciers-taal (actieve gebiedende wijs)
 *      per bronhouder-flowId. Ontbreekt een entry → generieke fallback.
 *   2. "Waarden die je invult" — per klasse een 2-koloms tabel
 *      (veldnaam + waarde). Datatype, verplicht-status en regelcode(s)
 *      verhuizen naar een ⓘ-tooltip per veld — bereikbaar via focus +
 *      hover, aria-label, en title-attribuut (AC-3).
 *   3. "Sandbox-reactie" — uitkomst-statement met de wacht-to-do-tekst
 *      ("Zodra jij het echt stuurt, kleurt deze stap groen.") + korte
 *      uitleg wat de sandbox daarna doet (AC-4).
 *
 * ITEM-0139 fase 2b — systeem-gegenereerde veldklasse: velden met de
 * klassificatie 'gegenereerd', 'overgenomen' of 'vastlegging' krijgen de
 * CSS-klasse `kr-auto-veld`, een chip met het klassificatie-label, en
 * TONEN GEEN verplicht-indicator (ook al is verplicht:true). Leverancier-
 * invoervelden (klassificatie 'invoer') met verplicht:true tonen WEL een
 * `.kr-veld-verplicht`-asterisk (AC-9, AC-10).
 *
 * Voor `informerend: true` en onbekende flowId's blijft het pre-ticket-
 * gedrag intact (informerende ack-tekst / "geen veldtabel"-notitie) —
 * geen sub-blok-structuur; die geldt alleen voor bronhouder-flow met
 * VELDCATALOGUS_C3-entry (AC-1).
 *
 * @param {object} arg
 * @param {string} arg.flowId
 * @param {boolean} [arg.informerend]  — dan alleen ack-tekst, geen tabel
 * @param {object}  [arg.fixtureWaarden] — {klasse → {veld → rawWaarde}}
 * @returns {string} HTML-fragment
 */
function renderVeldTabel({ flowId, informerend, fixtureWaarden } = {}) {
  if (informerend) {
    // ITEM-0106 — "Informerende notificatie" i.p.v. interne "C3 · Luister-stap".
    return `
      <div class="kr-detail-blok">
        <div class="kr-detail-titel">Informerende notificatie</div>
        <div class="kr-detail-uitleg">
          Informerende notificatie: er hoeft geen extra record te worden
          geregistreerd. De sandbox bevestigt de ontvangst zodra uw systeem
          de notificatie verstuurt.
        </div>
      </div>
    `;
  }
  const tabellen = veldTabellenVoorFlowId(flowId);
  if (tabellen.length === 0) {
    // ITEM-0106 — "Registreer record" i.p.v. interne "C3 · Luister-stap".
    return `
      <div class="kr-detail-blok">
        <div class="kr-detail-titel">Registreer record</div>
        <div class="kr-detail-onbekend">
          Geen veldtabel bekend voor deze stap${flowId ? ' (flowId ' + escapeHtml(flowId) + ')' : ''}.
        </div>
      </div>
    `;
  }
  const toonWaarde = fixtureWaarden && typeof fixtureWaarden === 'object';
  // Sub-blok 2 — "Waarden die je invult": 2-koloms veldnaam+waarde per
  // klasse. Datatype/verplicht/regel verhuizen naar een ⓘ-tooltip.
  //
  // Projectleider-bevinding 2026-07-15 (semantische v2-check): binnen dit
  // sub-blok worden de velden gesplitst in twee visueel gescheiden
  // groepen, datagestuurd op basis van `veldKlassificatie`:
  //   Groep 1 — "Waarden die je invult" (invoervelden, klassificatie
  //             'invoer'): concrete fixture-waarde + verplicht-indicator
  //             waar van toepassing. Geen aparte groepskop — de sub-blok-
  //             titel dekt de context (voorkomt redundante kop).
  //   Groep 2 — "Automatisch — door jouw software gezet" (chip-dragende
  //             velden: 'gegenereerd', 'overgenomen', 'vastlegging'):
  //             expliciete groepskop, gedempte stijl, chip + "(gegenereerd)".
  // Redesign-doc (Zone B): "systeem-gegenereerde velden apart" van de
  // invulwaarden. Klasse zonder één van beide groepen → alleen relevante
  // groep, geen lege kop.
  const bouwVeldrij = (klasse, v, klasseFixture, heeftFixtureVoorKlasse) => {
    const klassificatie = veldKlassificatie(klasse.klasse, v.naam, v.type);
    const isAuto = klassificatie !== 'invoer';
    const chipLabel = veldChipLabel(klassificatie);
    // Verplicht-indicator ALLEEN op leverancier-invoervelden (AC-9,
    // AC-10). Auto-velden tonen geen asterisk ook al is verplicht:true.
    const verplichtIndicator = (!isAuto && v.verplicht)
      ? '<span class="kr-veld-verplicht" aria-label="verplicht" title="verplicht veld">*</span>'
      : '';
    // Tooltip-inhoud: datatype + verplicht-status + regelcode(s).
    // vaststellingMoment is ALTIJD systeem-gegenereerd (het registratie-
    // moment, GGR0018: niet in de toekomst) — ook in productie zet de
    // software van de aanbieder dit; niemand vult handmatig een timestamp.
    const verplichtTekst = v.verplicht ? 'verplicht' : 'optioneel';
    const regelTekst = v.regel || '';
    const tooltipAria = `${v.type} · ${verplichtTekst}${regelTekst ? ' · ' + regelTekst : ''}`;
    const chipHtml = chipLabel
      ? `<span class="kr-veld-chip kr-veld-chip-${klassificatie}">${escapeHtml(chipLabel)}</span>`
      : '';
    const raw = heeftFixtureVoorKlasse ? klasseFixture[v.naam] : undefined;
    // Consistentie-regel (user-bevinding 2026-07-15): een veld dat een
    // systeem-chip draagt ('gegenereerd', 'overgenomen', 'vastlegging')
    // MAG in de waarde-cel geen concrete voorgeschreven waarde tonen —
    // anders spreekt de waarde de chip tegen ("automatisch gezet" vs.
    // een letterlijke timestamp).
    //
    // ITEM-0140 fase 3d — differentiatie per sub-klassificatie:
    //   'gegenereerd' → "(gegenereerd)": leverancier-software genereert
    //     de sleutel bij het aanmaken van het record zelf (RS038 UUID v4).
    //   'overgenomen' → "(overnemen van jouw <BronEntiteit>)": FK die de
    //     leverancier hergebruikt uit een eerder record — de tekst wijst
    //     naar de bron-entiteit (bijv. leveringID → Levering,
    //     verzoekID → Verzoek, leveringperiodeID → Leveringperiode).
    //     Bron-entiteit is af te leiden uit de veldnaam via
    //     `_bronEntiteitVoorOvergenomen`.
    //   'vastlegging' → "(gegenereerd)" (ongewijzigd): vaststellingMoment
    //     zet de software bij vastlegging (GGR0018 ≤ registratiemoment).
    // LDT_DatumTijd (vaststellingMoment) wordt hier expliciet naar
    // "(gegenereerd)" gedwongen — óók als de fixture-object een timestamp
    // bevat.
    let waardeCel;
    if (isAuto) {
      if (klassificatie === 'overgenomen') {
        const bron = _bronEntiteitVoorOvergenomen(v.naam);
        waardeCel = bron
          ? `(overnemen van jouw ${escapeHtml(bron)})`
          : '(overnemen)';
      } else {
        // 'gegenereerd' + 'vastlegging' → beide "(gegenereerd)".
        waardeCel = '(gegenereerd)';
      }
    } else {
      waardeCel = escapeHtml(formatFixtureWaarde(raw, v.type));
    }
    const rijKlasse = isAuto ? 'kr-veldrij kr-auto-veld' : 'kr-veldrij';
    return `
            <tr class="${rijKlasse}">
              <td class="kr-veldnaam-cel">
                <code>${escapeHtml(v.naam)}</code>${verplichtIndicator}
                <span class="kr-veld-tooltip" role="button" tabindex="0" title="${escapeHtml(tooltipAria)}" aria-label="${escapeHtml('Extra info: ' + tooltipAria)}">ⓘ<span class="kr-veld-tooltip-inhoud"><span class="kr-veld-tooltip-regel"><span class="kr-veld-tooltip-key">Datatype</span> <code>${escapeHtml(v.type)}</code></span><span class="kr-veld-tooltip-regel"><span class="kr-veld-tooltip-key">Verplicht</span> ${verplichtTekst}</span>${regelTekst ? `<span class="kr-veld-tooltip-regel"><span class="kr-veld-tooltip-key">Regel</span> ${escapeHtml(regelTekst)}</span>` : ''}</span></span>
                ${chipHtml}
              </td>
              <td class="kr-veldwaarde-cel">${waardeCel}</td>
            </tr>
          `;
  };

  // ITEM-0156 — helper om één klasse-blok te renderen op basis van één
  // fixture-record. Wordt hergebruikt voor de multi-VA-uitrol (Type B
  // S7-VERZOEK: eigen VA + andere VA renderen elk hun eigen blok).
  const renderKlasseBlokVoorRecord = (klasse, klasseFixture, klasseIndex, totaalRecords) => {
    const heeftFixtureVoorKlasse = klasseFixture !== null;
    const invoerVelden = klasse.velden.filter((v) =>
      veldKlassificatie(klasse.klasse, v.naam, v.type) === 'invoer');
    const autoVelden = klasse.velden.filter((v) =>
      veldKlassificatie(klasse.klasse, v.naam, v.type) !== 'invoer');
    const invoerRijen = invoerVelden
      .map((v) => bouwVeldrij(klasse, v, klasseFixture, heeftFixtureVoorKlasse))
      .join('');
    const autoRijen = autoVelden
      .map((v) => bouwVeldrij(klasse, v, klasseFixture, heeftFixtureVoorKlasse))
      .join('');
    const invoerGroep = invoerVelden.length > 0
      ? `
      <div class="kr-veldgroep kr-veldgroep-invoer">
        <table class="kr-veldtabel">
          <tbody>${invoerRijen}</tbody>
        </table>
      </div>`
      : '';
    const autoGroep = autoVelden.length > 0
      ? `
      <div class="kr-veldgroep kr-veldgroep-auto">
        <div class="kr-veldgroep-kop">Automatisch, door jouw software gezet</div>
        <table class="kr-veldtabel kr-veldtabel-auto">
          <tbody>${autoRijen}</tbody>
        </table>
      </div>`
      : '';
    // Bij multi-record (meerdere VA's) tonen we een discreet volgnummer in
    // het klasse-label. Bij single-record blijft het label ongewijzigd.
    const suffix = totaalRecords > 1 ? ` (${klasseIndex + 1} van ${totaalRecords})` : '';
    return `
    <div class="kr-detail-klasse">
      <div class="kr-detail-label">Klasse ${escapeHtml(klasse.klasse)}${suffix} (${klasse.velden.length} velden)</div>
      ${klasse.klasseRegel ? `<div class="kr-detail-klasseregel">Klasse-regel: ${escapeHtml(klasse.klasseRegel)}</div>` : ''}${invoerGroep}${autoGroep}
    </div>
  `;
  };

  const klasseBlokken = tabellen.map((klasse) => {
    const raw = toonWaarde && fixtureWaarden[klasse.klasse]
      ? fixtureWaarden[klasse.klasse]
      : null;
    // ITEM-0156 — array-mode ondersteunen (multi-VA: eigen + andere).
    // Single-record blijft object; array is een lijst van records van
    // dezelfde klasse (bijv. Type B S7-VERZOEK: eigen VA De Molen +
    // andere VA Zeezorg). We renderen dan één blok per record.
    if (Array.isArray(raw) && raw.length > 0) {
      return raw
        .map((rec, i) => renderKlasseBlokVoorRecord(klasse, rec, i, raw.length))
        .join('');
    }
    return renderKlasseBlokVoorRecord(klasse, raw, 0, 1);
  }).join('');
  // Sub-blok 1 — "Nu jij": één zin in leveranciers-taal per flowId.
  const nuJijZin = escapeHtml(nuJijTekst(flowId));
  // Sub-blok 3 — "Sandbox-reactie": uitkomst-statement + wacht-to-do-tekst.
  // ITEM-0138 AC-13 borgt de exacte string "Zodra jij het echt stuurt,
  // kleurt deze stap groen." — behouden binnen dit sub-blok (AC-4).
  // ITEM-0106 outer wrapper "Registreer record" blijft behouden voor
  // backward-compat met ITEM-0106 AC-7 assert (r1656 in test-file).
  return `
    <div class="kr-detail-blok">
      <div class="kr-detail-titel">Registreer record</div>
      <div class="kr-subblok kr-nu-jij">
        <div class="kr-subblok-titel">Nu jij</div>
        <p class="kr-subblok-uitleg">${nuJijZin}</p>
      </div>
      <div class="kr-subblok kr-waarden">
        <div class="kr-subblok-titel">Waarden die je invult</div>
        ${klasseBlokken}
      </div>
      <div class="kr-subblok kr-sandbox-reactie">
        <div class="kr-subblok-titel">Sandbox-reactie</div>
        <p class="kr-subblok-uitleg">Zodra jij het echt stuurt, kleurt deze stap groen. De sandbox raadpleegt daarna uw leveringsregister om te toetsen of het record correct is geregistreerd.</p>
      </div>
    </div>
  `;
}

/**
 * Render scherm D — eindoordeel per situatie + totaaloordeel. Alleen
 * relevant bij terminale reis-status `voltooid`. Retourneert lege string
 * wanneer de reis nog actief is (scherm B blijft dan volle breedte).
 *
 * @param {object} snapshot   — reis-sessie-snapshot uit /api/reis/status
 * @param {object[]} situaties — catalogusEntry.situaties[]
 * @returns {string} HTML-fragment
 */
function renderEindoordeel(snapshot, situaties) {
  if (!snapshot || snapshot.status !== 'voltooid') return '';
  const resultaten = Array.isArray(snapshot.resultaten) ? snapshot.resultaten : [];
  // ITEM-0104 AC-2 — samenvatting via pure helper. Formulering: "X geslaagd
  // · Y afgekeurd" (+ optioneel "· Z niet ontvangen"). NOOIT "niet geslaagd"
  // en nooit een fail-telling die wachtende situaties meerekent (die zitten
  // per definitie niet in resultaten[] bij status 'voltooid').
  const samenv = eindoordeelSamenvatting(resultaten);

  // ITEM-0106 — itereer over de catalogus-situaties (bron van waarheid voor
  // volgorde) en match het resultaat via situatieIndex. Voorheen liep de
  // iteratie over `resultaten`, waardoor een out-of-order array de rijen
  // in verkeerde volgorde toonde (of situaties zonder resultaat gemist
  // werden). Ontbrekend resultaat → null-guards vullen "—" in.
  // Fallback: als `situaties` leeg is (bv. herbekijk zonder catalogusEntry),
  // vallen we terug op de resultaten-array-lengte zodat de tabel niet leeg
  // blijft. Sortering van resultaten op situatieIndex garandeert stabiele
  // volgorde.
  let situatieArr = Array.isArray(situaties) ? situaties : [];
  if (situatieArr.length === 0 && resultaten.length > 0) {
    const gesorteerd = resultaten
      .slice()
      .sort((a, b) => (a.situatieIndex || 0) - (b.situatieIndex || 0));
    situatieArr = gesorteerd.map((r) => ({ flowId: r.flowId, staptype: r.staptype }));
  }
  const rijen = situatieArr.map((sit, i) => {
    const r = resultaten.find((res) => res && res.situatieIndex === i) || null;
    const label = sit ? flowLabel(sit.flowId) : (r && r.flowId ? flowLabel(r.flowId) : '');
    // Per-rij oordeel via dezelfde categorie-mapping als de tijdlijn.
    const cat = tijdlijnCategorie('afgerond', r, false);
    const oordeel = tijdlijnLabel(cat) || 'afgerond';
    const rijKlasse = cat === 'geslaagd' ? 'kr-eindoordeel-rij-ok' : 'kr-eindoordeel-rij-fail';
    const duur = r && typeof r.duurMs === 'number' ? `${r.duurMs} ms` : '—';
    return `
      <tr class="${rijKlasse}">
        <td>${i + 1}. ${escapeHtml(label)}</td>
        <td>${escapeHtml(oordeel)}</td>
        <td>${escapeHtml(duur)}</td>
      </tr>
    `;
  }).join('');

  return `
    <div class="card kr-eindoordeel">
      <div class="card-header">
        <h3>Eindoordeel</h3>
      </div>
      <div class="card-body">
        <div class="alert ${samenv.klasseTotaal}">
          <span class="alert-icon">${samenv.icoon}</span>
          <div>${escapeHtml(samenv.tekst)}</div>
        </div>
        <table class="kr-detail-tabel">
          <thead>
            <tr><th>Situatie</th><th>Oordeel</th><th>Duur</th></tr>
          </thead>
          <tbody>${rijen}</tbody>
        </table>
        <div style="margin-top:.75rem">
          <button id="kr-download-rapport" class="btn btn-outline">Rapport downloaden</button>
        </div>
      </div>
    </div>
  `;
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0119 — Reis-UI: partij-overzicht, schakelaar, flow-diagrammen
// ───────────────────────────────────────────────────────────────────
// Alle helpers hieronder zijn PURE (input → string) en geëxporteerd via
// `_internal` voor unit-tests. Neem de mockup-structuur uit
// `docs/opvang-modus/reis-routing-ontwerp.mockup.html` 1:1 over: teal =
// jouw software (--jij), indigo = de sandbox (--sandbox). Er komen GEEN
// framework-achtige constructen bij: vanilla JS + template-strings.
// ═══════════════════════════════════════════════════════════════════

/**
 * Rol-label voor het partij-overzicht (mockup §2). Retourneert de
 * gebruiker-vriendelijke rol-benaming voor de kolom "rol".
 */
function partijRolLabel(rol) {
  if (rol === 'leveranciersAgb')   return 'Jouw software';
  if (rol === 'zorgkantoor')       return 'Zorgkantoor';
  if (rol === 'andere-aanbieder')  return 'Andere aanbieder';
  return '';
}

/**
 * Naam of fall-back voor een partij. Wanneer `naam` een niet-lege string
 * is, retourneert die. Anders valt de helper terug op de identificator
 * (mockup-consistente fall-back voor UI-teksten). Zo blijven zowel het
 * partij-overzicht als de schakelaar-knoppen leesbaar wanneer de
 * fixtures geen naam kennen (bijv. de ZK UZOVI 5508).
 */
function partijNaamOfIdentificator(partij) {
  if (!partij || typeof partij !== 'object') return '';
  if (typeof partij.naam === 'string' && partij.naam.length > 0) {
    return partij.naam;
  }
  return typeof partij.identificator === 'string' ? partij.identificator : '';
}

/**
 * Bepaal de bestemming (jij/sandbox) voor een partij op basis van
 * defaultBestemming + de door de gebruiker aangegeven override. `extern`
 * → 'jij' (jouw software), `sandbox` → 'sandbox'. Wanneer de gebruiker
 * "Ik speel [naam] ook" heeft aangevinkt, wordt de sandbox-bestemming
 * omgezet naar 'jij'.
 *
 * @param {object} partij
 * @param {object[]} partijOverrides
 * @returns {'jij'|'sandbox'}
 */
function partijBestemming(partij, partijOverrides) {
  if (!partij) return 'sandbox';
  if (partij.rol === 'leveranciersAgb' || partij.defaultBestemming === 'extern') {
    return 'jij';
  }
  const overrides = Array.isArray(partijOverrides) ? partijOverrides : [];
  const o = overrides.find((x) => x && x.identificator === partij.identificator);
  if (o && o.speelIkOok === true) return 'jij';
  return 'sandbox';
}

/**
 * Render de routerings-legenda (mockup §1). Twee blokken naast elkaar
 * met de bestemmings-kleuren. Retourneert een HTML-string; caller
 * plaatst dit in de scherm-B-container.
 */
function renderRoutingLegenda() {
  return `
    <div class="kr-legenda-card">
      <div class="kr-dest kr-dest-jij">
        <h4><span class="kr-dot kr-dot-jij"></span> Naar jouw software</h4>
        <p>Notificaties die <b>jij</b> moet ontvangen komen binnen op het endpoint dat je bij onboarden hebt opgegeven. En jij verstuurt vanuit deze AGB. Dit is de partij die jouw software speelt.</p>
      </div>
      <div class="kr-dest kr-dest-sandbox">
        <h4><span class="kr-dot kr-dot-sandbox"></span> Naar de sandbox</h4>
        <p>Alles wat jij naar <b>andere</b> partijen stuurt (het zorgkantoor, een andere aanbieder) vangt de sandbox op. Alleen zo kan de reis laten zien dat je bericht klopt en erop terug-raadplegen.</p>
      </div>
    </div>
  `;
}

/**
 * Render één partij-rij voor het partij-overzicht (mockup §2). Wanneer
 * de partij een andere-aanbieder is, komt er ook een `.kr-switch` met
 * twee knoppen. Anders alleen een chip.
 *
 * @param {object} partij      — { rol, identificator, identificatorType, defaultBestemming, naam }
 * @param {object[]} partijOverrides — huidige switch-state
 * @returns {string} HTML-string
 */
function renderPartijRij(partij, partijOverrides, partijSwitchStatus) {
  if (!partij) return '';
  const rolLbl = partijRolLabel(partij.rol);
  const naam = typeof partij.naam === 'string' && partij.naam.length > 0
    ? partij.naam
    : '';
  const idType = partij.identificatorType || '';
  const idCode = partij.identificator || '';
  const naamHtml = naam
    ? `<span class="kr-partij-naam">${escapeHtml(naam)}</span>`
    : '';
  const bestemming = partijBestemming(partij, partijOverrides);
  const chipHtml = _bestemmingsChip(bestemming);

  // Schakelaar alleen voor andere-aanbieder-partijen. Fall-back tekst
  // op identificator wanneer naam null is (herzien AC-6).
  let schakelaarHtml = '';
  // ITEM-0156 AC-2 — neutrale waarschuwing wanneer speelIkOok=true én de
  // server-side status meldt dat de download-route op de sandbox terugvalt
  // (leverancier is nog niet geonboard). Geen kleur, geen alert; puur uitleg.
  let waarschuwingHtml = '';
  if (partij.rol === 'andere-aanbieder') {
    const naamOfCode = partijNaamOfIdentificator(partij);
    const sandboxActief = bestemming !== 'jij';
    schakelaarHtml = `
      <div class="kr-switch" role="group" aria-label="Wie speelt ${escapeHtml(naamOfCode)}?"
           data-partij-identificator="${escapeHtml(idCode)}">
        <button type="button" class="kr-seg${sandboxActief ? ' kr-seg-actief' : ''}"
                data-mode="sandbox" aria-pressed="${sandboxActief ? 'true' : 'false'}">
          <span class="kr-seg-dot"></span> De sandbox speelt ${escapeHtml(naamOfCode)}
        </button>
        <button type="button" class="kr-seg${!sandboxActief ? ' kr-seg-actief' : ''}"
                data-mode="jij" aria-pressed="${!sandboxActief ? 'true' : 'false'}">
          <span class="kr-seg-dot"></span> Ik speel ${escapeHtml(naamOfCode)} ook
        </button>
      </div>
    `;
    // Alleen bij ACTIEVE override + server-side fallback. `partijSwitchStatus`
    // is een map identificator → { notificatieRouteFallbackNaarSandbox }. De
    // parameter mag undefined zijn (backward-compat oude callers); zonder
    // status → geen waarschuwing.
    if (!sandboxActief && partijSwitchStatus && typeof partijSwitchStatus === 'object') {
      const status = partijSwitchStatus[idCode];
      if (status && status.notificatieRouteFallbackNaarSandbox === true) {
        waarschuwingHtml = renderPartijAdresboekWaarschuwing(true);
      }
    }
  }

  return `
    <div class="kr-partij" data-partij-identificator="${escapeHtml(idCode)}">
      <span class="kr-partij-rol">${escapeHtml(rolLbl)}</span>
      ${naamHtml}<code class="kr-partij-code">${escapeHtml(idType)} ${escapeHtml(idCode)}</code>
      <span class="kr-partij-spacer"></span>
      ${partij.rol === 'andere-aanbieder' ? schakelaarHtml : chipHtml}
      ${waarschuwingHtml}
    </div>
  `;
}

/**
 * ITEM-0156 · AC-2 — Adresboek-fallback-waarschuwing bij een partij-rij.
 *
 * Zichtbaar wanneer de leverancier `speelIkOok=true` heeft gezet voor een
 * andere-aanbieder én zijn eigen onboarding-endpoint (nog) ontbreekt of
 * intern is. Het downloadbare adresboek valt dan stilzwijgend terug op de
 * sandbox-ontvanger (correct backend-gedrag, zie test-adresboek.js § tak c
 * en `bevatInterneHost`-guard). De AC-2-tekst legt dit uit zonder als
 * fout te ogen: geen kleur, geen alert-rol, `role="note"` conform
 * lean-samenhang §5.
 *
 * Server-side `bepaalNotificatieRouteFallback` (test-adresboek.js) bepaalt
 * de vlag; de UI dupliceert géén host-logica.
 *
 * @param {boolean} waarschuwing — strikt `true` toont het element
 * @returns {string} HTML-fragment of lege string
 */
function renderPartijAdresboekWaarschuwing(waarschuwing) {
  if (waarschuwing !== true) return '';
  return `
    <p class="kr-partij-adresboek-waarschuwing" role="note">
      Het downloadbare adresboek verwijst nog naar de sandbox, omdat uw eigen onboarding-endpoint nog niet is opgegeven.
      Geef uw endpoint op en download het adresboek opnieuw.
    </p>
  `;
}

/**
 * Bestemmings-chip HTML (teal = jouw software, indigo = de sandbox).
 * Gedeeld tussen partij-overzicht en flow-diagram-stap.
 */
function _bestemmingsChip(bestemming) {
  if (bestemming === 'jij') {
    return `<span class="kr-chip kr-chip-jij"><span class="kr-dot kr-dot-jij"></span> naar jouw software</span>`;
  }
  return `<span class="kr-chip kr-chip-sandbox"><span class="kr-dot kr-dot-sandbox"></span> naar de sandbox</span>`;
}

/**
 * Render het volledige partij-overzicht: één rij per partij + eventueel
 * hint-tekst onderaan (mockup .switch-hint).
 *
 * @param {object} catalogusEntry — reis-catalogus-entry
 * @param {object[]} partijOverrides — huidige switch-state
 * @returns {string} HTML-string
 */
/**
 * ITEM-0140 fase 3c — Read-only partijen-sectie voor de rechter context-rail.
 * Toont per betrokken partij minimaal de rol (partijRolLabel) en de
 * identificator (AGB/UZOVI/KVK, met naam-fall-back via
 * partijNaamOfIdentificator). GEEN schakelaar — die zit links in het
 * partij-overzicht (renderPartijOverzicht). Dit vermijdt dubbele
 * interactie en houdt de rail statisch tijdens de reis (AC-24).
 *
 * catalogusEntry=null/undefined → lege string (AC-23: geen crash, geen
 * lege `<div>` die de layout breekt).
 *
 * @param {object} catalogusEntry  — reis-catalogus-entry met `partijen[]`
 * @returns {string} HTML-fragment voor een `<dl>` (rijenreeks) of ''
 */
function renderRailPartijen(catalogusEntry) {
  if (!catalogusEntry || typeof catalogusEntry !== 'object') return '';
  const partijen = Array.isArray(catalogusEntry.partijen)
    ? catalogusEntry.partijen
    : [];
  if (partijen.length === 0) return '';
  return partijen.map((p) => {
    const rol = partijRolLabel(p.rol) || '(onbekende rol)';
    // ITEM-0141 4e AC-20/21 — ZK-dubbeling fix: wanneer partij.naam null is
    // valt `partijNaamOfIdentificator(p)` terug op de bare identificator
    // ('5508' voor UZOVI). Die identificator staat óók al in de code-tag
    // eronder ('UZOVI 5508'). Toon de naam-span dan NIET; er blijft dan
    // exact één weergave over ("Zorgkantoor · UZOVI 5508").
    const heeftEchteNaam = typeof p.naam === 'string' && p.naam.length > 0;
    const naamSpan = heeftEchteNaam
      ? `<span class="kr-rail-partij-naam">${escapeHtml(p.naam)}</span>`
      : '';
    const type = (typeof p.identificatorType === 'string' && p.identificatorType) || '';
    const identStr = type
      ? `${type} ${p.identificator || ''}`.trim()
      : (p.identificator || '');
    return `
      <dt>${escapeHtml(rol)}</dt>
      <dd class="kr-rail-partij">
        ${naamSpan}
        ${identStr ? `<code class="kr-rail-partij-code">${escapeHtml(identStr)}</code>` : ''}
      </dd>
    `;
  }).join('');
}

function renderPartijOverzicht(catalogusEntry, partijOverrides, heeftSwitchOmzetting, reisActief, partijSwitchStatus) {
  if (!catalogusEntry) return '';
  const partijen = Array.isArray(catalogusEntry.partijen)
    ? catalogusEntry.partijen
    : [];
  if (partijen.length === 0) return '';
  const rijen = partijen.map((p) => renderPartijRij(p, partijOverrides, partijSwitchStatus)).join('');
  const heeftSwitch = partijen.some((p) => p && p.rol === 'andere-aanbieder');
  const hint = heeftSwitch
    ? `<p class="kr-switch-hint">Speel je een andere aanbieder ook zelf in je software? Zet de schakelaar om, dan komt dat verkeer bij jouw software binnen in plaats van bij de sandbox.</p>`
    : '';
  const downloadHint = renderPartijSwitchDownloadHint(heeftSwitchOmzetting === true);
  // ITEM-0156 herwerk AC-2b — mid-reis-toggle informatietekst. Wordt
  // getoond zodra er een actieve reis loopt: neutrale toon (geen kleur,
  // geen afwijkingssignaal), conform lean-samenhang §5.
  const midReisInfo = renderMidReisToggleInfo(reisActief === true);
  return `
    <div class="kr-partijen-card">
      <div class="kr-partijen-lijst">${rijen}</div>
      ${hint}
      ${downloadHint}
      ${midReisInfo}
    </div>
  `;
}

/**
 * Pure render-helper (ITEM-0130 AC-16). Wanneer de leverancier in deze
 * sessie ten minste één schakelaar heeft omgezet, verschijnt een
 * zichtbare download-knop voor het bijgewerkte test-adresboek plus een
 * korte uitleg waarom de routering en het adresboek samenhangen. Bij
 * `false` levert de helper een lege string, zodat het overzicht in de
 * uitgangssituatie ongewijzigd blijft.
 *
 * @param {boolean} heeftSwitch — is er in deze sessie een schakelaar omgezet?
 * @returns {string} HTML-fragment of lege string
 */
function renderPartijSwitchDownloadHint(heeftSwitch) {
  if (heeftSwitch !== true) return '';
  // ITEM-0159 — directe strekking gelijkgetrokken met de PEP-switch-melding
  // op de onboarding-pagina: één zin over de aanleiding + directe link.
  return `
    <div class="kr-switch-download-hint" role="note">
      <p class="kr-switch-download-uitleg">
        Het adresboek is gewijzigd door deze schakelaar. Download het
        opnieuw zodat je software de nieuwe adressen gebruikt.
      </p>
      <a class="btn btn-secondary kr-switch-download-knop"
         href="/api/test-adresboek"
         download="iwlz_services.json">
        Download bijgewerkt <code>iwlz_services.json</code>
      </a>
    </div>
  `;
}

/**
 * ITEM-0156 herwerk · AC-2b — Mid-reis toggle informatietekst.
 *
 * Zichtbaar zodra er een actieve reis loopt, ongeacht of de leverancier
 * een schakelaar heeft omgezet. Motivatie: `bindPartijSchakelaar` heeft
 * een guard `if (state.actieveReis) return;` die de interne routering
 * ongewijzigd laat wanneer de leverancier midden in een reis een schakelaar
 * omzet. De informatietekst maakt dit gedrag transparant en herleidbaar,
 * zonder de leverancier af te leiden met een afwijkingssignaal (kleur
 * neutraal; conform lean-samenhang §5).
 *
 * De tekst is bewust vast; hij toont GEEN informatie over de omgezette
 * schakelaar zelf, alleen over het moment waarop wijzigingen effect
 * krijgen.
 *
 * @param {boolean} reisActief
 * @returns {string} HTML-fragment of lege string
 */
function renderMidReisToggleInfo(reisActief) {
  if (reisActief !== true) return '';
  return `
    <p class="kr-midreis-toggle-info" role="note">
      Routeringsinstellingen worden verwerkt bij de start van een reis.
      Wijzigingen gelden vanaf de volgende reis.
    </p>
  `;
}

// ── Flow-diagram-catalogus ──────────────────────────────────────────
// Per flowId een lichte spec-conforme beschrijving voor het flow-
// diagram (mockup §3). Elke `stappen[]`-entry heeft:
//   richting  : 'in' (sandbox → jou) of 'uit' (jij → sandbox / partij)
//   vanRol    : 'sandbox' | 'leveranciersAgb' | 'sandbox-zorgkantoor'
//   naarRol   : 'leveranciersAgb' | 'zorgkantoor' | 'andere-aanbieder'
//   msg       : HTML-fragment (mag inline <code> voor eventType/queryIds)
//   noot      : optionele achtergrondtekst
//   partijRol : rol-koppeling voor de bestemmings-chip in schakelbare
//               stappen (mockup S7-stap 2 = Zeezorg-stap)
//   velden    : (S7 stap 3) veld-instructies als key-value pairs
//
// De catalogus dekt de 10 unieke flow-IDs die voorkomen in de 9 reizen.
// Onbekende flows renderen een minimale fallback-stap zonder crash.
const FLOW_DIAGRAM = {
  'S1-NIEUWE-TOEWIJZING': {
    uitleg: 'De sandbox stuurt jou een notificatie en jij raadpleegt terug. Zo begint de reis: het zorgkantoor wijst de cliënt aan jou toe.',
    stappen: [
      { richting: 'in',  vanRol: 'zorgkantoor', naarRol: 'leveranciersAgb',
        msg: 'Notificatie <code>NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER</code>: een nieuwe toewijzing voor de cliënt.' },
      { richting: 'uit', vanRol: 'leveranciersAgb', naarRol: 'sandbox',
        msg: 'Je haalt de toewijzing op: <code>QBR-0001-ZA</code>, <code>QBR-0003-ZA</code>, <code>QIR-0002-ZA</code>.' },
    ],
  },
  'S2-GEWIJZIGDE-TOEWIJZING': {
    uitleg: 'De sandbox stuurt jou een notificatie over een wijziging in de toewijzing en jij raadpleegt terug.',
    stappen: [
      { richting: 'in',  vanRol: 'zorgkantoor', naarRol: 'leveranciersAgb',
        msg: 'Notificatie <code>GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER</code>.' },
      { richting: 'uit', vanRol: 'leveranciersAgb', naarRol: 'sandbox',
        msg: 'Je haalt de gewijzigde toewijzing op: <code>QBR-0003-ZA</code>.' },
    ],
  },
  'S4-INFORMATIEVE-TOEWIJZING': {
    uitleg: 'De sandbox stuurt jou een informatieve notificatie. Die bevestigt de verdeling; je hoeft niet per se opnieuw te raadplegen.',
    stappen: [
      { richting: 'in',  vanRol: 'zorgkantoor', naarRol: 'leveranciersAgb',
        msg: 'Informatieve notificatie over dezelfde toewijzing.' },
      { richting: 'uit', vanRol: 'leveranciersAgb', naarRol: 'sandbox',
        optioneel: true,
        msg: 'Eventueel opnieuw raadplegen: <code>QBR-0003-ZA</code>.',
        noot: 'Deze gegevens heb je al in de vorige stap opgehaald. Raadpleeg je niet opnieuw, dan is dat prima: de reis markeert dit <b>neutraal</b>, niet als fout.' },
    ],
  },
  'S8-LEVERING-START': {
    uitleg: 'Jij registreert een leveringperiode en meldt die aan het zorgkantoor. De sandbox vangt de notificatie op en raadpleegt jouw Leveringsregister.',
    stappen: [
      { richting: 'uit', vanRol: 'leveranciersAgb', naarRol: 'zorgkantoor',
        msg: 'Notificatie <code>NIEUWE_LEVERINGPERIODE_ZORGKANTOOR</code>.' },
      { richting: 'in',  vanRol: 'sandbox', naarRol: 'leveranciersAgb',
        msg: 'De sandbox raadpleegt jouw LR: <code>QLR-0006-ZK</code> (Leveringperiode).' },
    ],
  },
  'S9-BEHANDELING-NIEUW': {
    uitleg: 'Jij registreert een behandelingperiode en meldt die aan het zorgkantoor. Zelfde patroon als leveringperiode-start.',
    stappen: [
      { richting: 'uit', vanRol: 'leveranciersAgb', naarRol: 'zorgkantoor',
        msg: 'Notificatie <code>NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR</code>.' },
      { richting: 'in',  vanRol: 'sandbox', naarRol: 'leveranciersAgb',
        msg: 'De sandbox raadpleegt de behandelingperiode bij jou.' },
    ],
  },
  'S9-LEVERING-GEWIJZIGD': {
    uitleg: 'Jij registreert een wijziging (bv. einde levering) op de bestaande leveringperiode. De sandbox verifieert via QLR-0006-ZK.',
    stappen: [
      { richting: 'uit', vanRol: 'leveranciersAgb', naarRol: 'zorgkantoor',
        msg: 'Notificatie <code>GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR</code>.' },
      { richting: 'in',  vanRol: 'sandbox', naarRol: 'leveranciersAgb',
        msg: 'De sandbox raadpleegt: <code>QLR-0006-ZK</code>.' },
    ],
  },
  'S9-UITSTEL-NIEUW': {
    uitleg: 'Jij registreert een uitstelperiode (overbrugging). De sandbox verifieert via QLR-0009-ZK.',
    stappen: [
      { richting: 'uit', vanRol: 'leveranciersAgb', naarRol: 'zorgkantoor',
        msg: 'Notificatie <code>NIEUWE_UITSTELPERIODE_ZORGKANTOOR</code>.' },
      { richting: 'in',  vanRol: 'sandbox', naarRol: 'leveranciersAgb',
        msg: 'De sandbox raadpleegt de uitstelperiode bij jou.' },
    ],
  },
  'S9-AFSTEL-NIEUW': {
    uitleg: 'Jij registreert een afstel. De sandbox verifieert de reden (COD1007).',
    stappen: [
      { richting: 'uit', vanRol: 'leveranciersAgb', naarRol: 'zorgkantoor',
        msg: 'Notificatie <code>NIEUW_AFSTEL_ZORGKANTOOR</code>.' },
      { richting: 'in',  vanRol: 'sandbox', naarRol: 'leveranciersAgb',
        msg: 'De sandbox raadpleegt jouw LR: het afstel.' },
    ],
  },
};

// Speciale S7-groep — gecombineerde stappen van S7-VERZOEK-ZK +
// S7-AANMELDEN-VERZOEKAANBIEDER als één "Verzoek aanbieder"-kaart.
// Wordt geproduceerd door `bouwFlowDiagramS7` op basis van de partijen[]
// (zodat AGB/UZOVI-codes en namen dynamisch worden ingevuld). De
// stap-3-velden ("aanbieder = 09090003 (Zeezorg)", "toewijzingPercentage
// = 2400 (24%)", ...) komen uit een casustype-specifieke tabel. Voor onbekende
// casustypen valt de UI terug op alleen de verplichte velden zonder
// concrete waardes.
// ITEM-0124 — waarden staan in honderdste procenten (LDT_Percentage /
// LRG0041, 0–10000). De UI toont "raw (mens-notatie)" via
// `formatToewijzingPercentageInstructie` zodat de leverancier ziet
// wat hij letterlijk in het veld moet insturen én wat het betekent.
//
// ITEM-0136 AC-15 — deze tabel is bewust redundant met de per-situatie
// `fixtureWaarden.VerzoekAanbieder.toewijzingPercentage` uit de server-
// side helper `_bouwFixtureWaardenVoorSituaties` (reis-definitie.js).
// Beide stromen putten uit dezelfde bron (lr.js VerzoekAanbieder-fixtures
// voor casus '02' en '15A') en beide passeren via `formatToewijzing-
// PercentageInstructie` — de weergave-string is dus per definitie
// identiek. De S7-diagram-samenvatting blijft staan als korte visuele
// overview; de canonieke Waarde-cel per veld staat in de record-kaart.
// Wanneer een lr.js-percentage wijzigt, MOET deze tabel gelijk mee
// gecorrigeerd worden (of de tabel te vervangen door een fixture-lookup
// in een volgticket).
const S7_FIXTURE_VELDEN = {
  // Type B — casus 02, VA1 De Molen 76% (7600), VA2 Zeezorg 24% (2400).
  B: { toewijzingPercentage: 2400 },
  // Type G — casus 15A, BS1 Dennenrust 79% (7900), BS2 De Zorghoeve 21% (2100).
  G: { toewijzingPercentage: 2100 },
};

// Pure helper: honderdste-procenten → "raw (mens-notatie)" voor UI-labels.
// Bijv. 2400 → "2400 (24%)". 10000 → "10000 (100%)". 17500 → "17500 (175%)".
// Wordt gebruikt in `laatsteStap.velden` voor de S7-kaart. Testbaar via
// `_internal`.
function formatToewijzingPercentageInstructie(honderdstePct) {
  if (honderdstePct == null) return '(uit casus)';
  if (typeof honderdstePct !== 'number' || Number.isNaN(honderdstePct)) return '(uit casus)';
  const procent = honderdstePct / 100;
  // NL-decimaal: punt → komma. Geen kunstmatige nullen.
  const nl = String(procent).replace('.', ',');
  return `${honderdstePct} (${nl}%)`;
}

/**
 * Zoek de partij in `partijen[]` op basis van rol. Retourneert `null`
 * wanneer geen match. Voor 'sandbox-zorgkantoor' / 'sandbox' rollen
 * die niet in partijen[] staan, retourneert het een pseudo-object met
 * ZK-info uit de partij lijst.
 */
function _vindPartij(partijen, rol) {
  if (!Array.isArray(partijen)) return null;
  return partijen.find((p) => p && p.rol === rol) || null;
}

/**
 * Bouw de partij-beschrijving voor een flow-diagram-stap (van/naar).
 * Retourneert de tekst zoals in de mockup: "De sandbox (zorgkantoor)",
 * "jouw software", "Aanbieder [naam] [AGB]", enzovoort.
 */
function _partijBeschrijving(rol, partijen, richting) {
  if (rol === 'leveranciersAgb') return 'jouw software';
  if (rol === 'sandbox')          return 'de sandbox';
  const partij = _vindPartij(partijen, rol);
  if (rol === 'zorgkantoor') {
    // Voor de "van"-kolom bij binnenkomende notificaties: "De sandbox
    // (zorgkantoor UZOVI XXXX)". Voor de "naar"-kolom bij uitgaande
    // notificaties: "Zorgkantoor UZOVI XXXX".
    const code = partij ? partij.identificator : '';
    if (richting === 'in') {
      return `De sandbox (zorgkantoor${code ? ' UZOVI ' + code : ''})`;
    }
    return `Zorgkantoor${code ? ' UZOVI ' + code : ''}`;
  }
  if (rol === 'andere-aanbieder') {
    const naam = partij && typeof partij.naam === 'string' && partij.naam.length > 0
      ? partij.naam
      : '';
    const code = partij ? partij.identificator : '';
    if (naam) return `Aanbieder ${naam} (AGB ${code})`;
    return code ? `Aanbieder AGB ${code}` : 'Aanbieder';
  }
  return '';
}

/**
 * Bouw het flow-diagram-object voor de S7-groep (mockup §3 S7-kaart).
 * Combineert drie stappen: (1) NIEUW_VERZOEK_ZORGKANTOOR → ZK,
 * (2) NIEUW_VERZOEKAANBIEDER_AANBIEDER → 2e aanbieder,
 * (3) sandbox raadpleegt jouw LR: QLR-0002-ZA + QLR-0004-ZK.
 *
 * @param {object} catalogusEntry — reis-catalogus-entry
 * @returns {{uitleg:string,stappen:object[]}}
 */
function bouwFlowDiagramS7(catalogusEntry, partijOverrides) {
  const partijen = catalogusEntry && Array.isArray(catalogusEntry.partijen)
    ? catalogusEntry.partijen
    : [];
  const andere = _vindPartij(partijen, 'andere-aanbieder');
  const casustype = catalogusEntry && catalogusEntry.casustype;
  const fixture = S7_FIXTURE_VELDEN[casustype] || {};
  const andereNaam = andere && typeof andere.naam === 'string' && andere.naam.length > 0
    ? andere.naam
    : '';
  const andereCode = andere ? andere.identificator : '';
  // Voor Type E/F is er geen andere-aanbieder (leverancier IS zelf de
  // enige VerzoekAanbieder). Dan reduceren we naar één stap.
  const heeftAndereAanbieder = !!andere;
  // ITEM-0156 AC-15 — bestemmingsafhankelijke toetsing: als de andere-
  // aanbieder-partij op 'extern' staat (leverancier speelt die aanbieder
  // zelf), ontvangt de sandbox de NIEUW_VERZOEKAANBIEDER_AANBIEDER NIET.
  // Dan tonen we alleen de ZK-stap plus een neutrale transparantie-zin
  // (buiten de toetsings-badges, geen rood, geen "gemist").
  const overrides = Array.isArray(partijOverrides) ? partijOverrides : [];
  const andereOverride = heeftAndereAanbieder
    ? overrides.find((o) => o && o.identificator === andere.identificator)
    : null;
  const andereAanbiederExtern = !!(andereOverride && andereOverride.bestemming === 'extern');
  const andereAanbiederInSandbox = heeftAndereAanbieder && !andereAanbiederExtern;

  const stappen = [
    {
      richting: 'uit', vanRol: 'leveranciersAgb', naarRol: 'zorgkantoor',
      msg: 'Notificatie <code>NIEUW_VERZOEK_ZORGKANTOOR</code>. Trigger: je registreert een <b>Verzoek</b>. subjectList: <code>Levering/{bemiddelingspecificatieID}</code> + <code>Verzoek/{verzoekID}</code>.',
    },
  ];
  if (andereAanbiederInSandbox) {
    stappen.push({
      richting: 'uit', vanRol: 'andere-aanbieder', naarRol: 'andere-aanbieder',
      // partijRol koppelt aan de schakelaar zodat de chip wisselt.
      partijRol: 'andere-aanbieder',
      msg: 'Notificatie <code>NIEUW_VERZOEKAANBIEDER_AANBIEDER</code>. Trigger: je registreert een <b>VerzoekAanbieder</b>. subjectList: <code>Verzoek/{verzoekID}</code> + <code>VerzoekAanbieder/{verzoekAanbiederID}</code>.',
    });
  }
  const laatsteStap = {
    richting: 'in', vanRol: 'sandbox', naarRol: 'leveranciersAgb',
    msg: andereAanbiederInSandbox
      ? 'De sandbox raadpleegt jouw LR: <code>QLR-0002-ZA</code> (VerzoekAanbieder) en <code>QLR-0004-ZK</code> (Verzoek). Beide antwoorden worden aan de spec getoetst.'
      : 'De sandbox raadpleegt jouw LR: <code>QLR-0004-ZK</code> (Verzoek).',
  };
  if (andereAanbiederInSandbox) {
    laatsteStap.velden = [
      { label: 'aanbieder',            waarde: andereCode + (andereNaam ? ' (' + andereNaam + ')' : ''), verplicht: true },
      { label: 'toewijzingPercentage', waarde: formatToewijzingPercentageInstructie(fixture.toewijzingPercentage), verplicht: true },
      { label: 'regiehouder',          waarde: 'Nee',                                                    verplicht: true },
      { label: 'verzoekID',            waarde: 'uit stap 1',                                             verplicht: true },
    ];
    laatsteStap.veldNoot = 'Deze velden zijn de kernvelden van de VerzoekAanbieder-registratie. De reis toont ze hier concreet, zodat je niet zelf hoeft te raden welke aanbieder-AGB of welk percentage hoort.';
  }
  stappen.push(laatsteStap);

  const diagram = {
    code:   'S7',
    titel:  'Verzoek aanbieder',
    uitleg: andereAanbiederInSandbox
      ? 'Jij registreert een Verzoek plus een VerzoekAanbieder en verstuurt twee notificaties. Je vraagt de andere aanbieder om een deel van de zorg te leveren, en informeert het zorgkantoor. De sandbox vangt beide notificaties op en raadpleegt daarna jouw Leveringsregister.'
      : 'Jij registreert een Verzoek en informeert het zorgkantoor. De sandbox vangt de notificatie op en raadpleegt daarna jouw Leveringsregister.',
    stappen,
  };
  // ITEM-0156 AC-15 — transparantie-zin wanneer de andere-aanbieder op
  // 'extern' staat. Neutrale toon, buiten de toetsings-badges, geen kleur,
  // geen "gemist"/rood label. De renderer plaatst deze zin ná de laatste
  // stap (niet als afwijkingssignaal).
  if (heeftAndereAanbieder && andereAanbiederExtern) {
    const naamOfCode = andereNaam || andereCode || 'de andere aanbieder';
    diagram.transparantie =
      `U verstuurt <code>NIEUW_VERZOEKAANBIEDER_AANBIEDER</code> naar uzelf ` +
      `als ${naamOfCode}. De sandbox valideert dit onderdeel niet.`;
  }
  return diagram;
}

/**
 * Groepeer de situaties uit een catalogus-entry in kaarten. Situaties
 * met `groep:'S7'` worden samengevoegd in ONE kaart (mockup §3 S7-kaart).
 * Overige situaties krijgen elk hun eigen kaart. De volgorde volgt de
 * catalogus-situatie-index.
 *
 * @param {object[]} situaties — situaties uit catalogusEntry.situaties
 * @returns {Array<{code:string,titel:string,situatieIndexen:number[]}>}
 */
function groepeerSituatiesVoorKaarten(situaties) {
  if (!Array.isArray(situaties)) return [];
  const kaarten = [];
  const gebruikteIndexen = new Set();
  for (let i = 0; i < situaties.length; i++) {
    if (gebruikteIndexen.has(i)) continue;
    const sit = situaties[i];
    if (!sit) continue;
    if (sit.groep === 'S7') {
      // Verzamel ALLE opeenvolgende groep:'S7'-situaties (bewuste
      // aggregatie op groep-veld, NIET op flowId-prefix — ITEM-0118
      // contract). Types E/F hebben één-situatie-groep; Types B/G twee.
      const indexen = [i];
      gebruikteIndexen.add(i);
      let j = i + 1;
      while (j < situaties.length && situaties[j] && situaties[j].groep === 'S7') {
        indexen.push(j);
        gebruikteIndexen.add(j);
        j++;
      }
      kaarten.push({
        code:            'S7',
        titel:           'Verzoek aanbieder',
        situatieIndexen: indexen,
      });
      continue;
    }
    kaarten.push({
      code:            _kortCode(sit.flowId),
      titel:           flowLabel(sit.flowId),
      situatieIndexen: [i],
    });
  }
  return kaarten;
}

/**
 * Leid een korte code af uit een flowId (bijv. 'S1-NIEUWE-TOEWIJZING' →
 * 'S1'). Voor S8/S9-varianten: pak alles vóór het eerste koppelteken.
 */
function _kortCode(flowId) {
  if (typeof flowId !== 'string' || flowId.length === 0) return '';
  const idx = flowId.indexOf('-');
  return idx > 0 ? flowId.slice(0, idx) : flowId;
}

/**
 * Bouw het flow-diagram-object voor een kaart. Voor S7-groepen delegeert
 * de helper aan `bouwFlowDiagramS7`; anders leest hij de statische
 * FLOW_DIAGRAM-tabel op basis van de flowId.
 *
 * @param {object} kaart          — uit `groepeerSituatiesVoorKaarten`
 * @param {object} catalogusEntry — voor partijen[]
 * @returns {{uitleg:string,stappen:object[]}}
 */
function bouwFlowDiagram(kaart, catalogusEntry, partijOverrides) {
  if (!kaart || !catalogusEntry) return { uitleg: '', stappen: [] };
  if (kaart.code === 'S7') return bouwFlowDiagramS7(catalogusEntry, partijOverrides);
  const situaties = Array.isArray(catalogusEntry.situaties)
    ? catalogusEntry.situaties : [];
  const idx = kaart.situatieIndexen[0];
  const sit = situaties[idx];
  const flowId = sit && sit.flowId;
  const beschr = FLOW_DIAGRAM[flowId];
  if (!beschr) {
    return { uitleg: '', stappen: [] };
  }
  return {
    uitleg:  beschr.uitleg || '',
    stappen: (beschr.stappen || []).map((s) => ({ ...s })),
  };
}

/**
 * Render het flow-diagram als HTML-string (mockup §3-structuur:
 * `.kr-stroom`/`.kr-stap`/`.kr-rail`/`.kr-bol.uit|.in`/`.kr-lijn`/
 * `.kr-richting`/`.kr-msg`/`.kr-noot`/`.kr-velden`).
 *
 * @param {object} diagram         — { uitleg, stappen[] }
 * @param {object} catalogusEntry  — voor partij-namen/codes
 * @param {object[]} partijOverrides — voor bestemmings-chip
 * @returns {string} HTML-string
 */
function renderFlowDiagram(diagram, catalogusEntry, partijOverrides) {
  if (!diagram || !Array.isArray(diagram.stappen) || diagram.stappen.length === 0) {
    return '';
  }
  const partijen = catalogusEntry && Array.isArray(catalogusEntry.partijen)
    ? catalogusEntry.partijen : [];
  const uitleg = diagram.uitleg
    ? `<p class="kr-rol-uitleg">${diagram.uitleg}</p>`
    : '';
  const stappenHtml = diagram.stappen.map((stap, i) => {
    const bolKlasse = stap.richting === 'in' ? 'kr-bol-in' : 'kr-bol-uit';
    const isLaatste = i === diagram.stappen.length - 1;
    const lijnHtml = !isLaatste ? '<div class="kr-lijn"></div>' : '';
    const vanTekst = _partijBeschrijving(stap.vanRol, partijen, stap.richting);
    const naarTekst = _partijBeschrijving(stap.naarRol, partijen, stap.richting);
    // Bestemmings-chip: gebruik override wanneer aanwezig, anders default.
    let bestemming;
    if (stap.partijRol) {
      const partij = _vindPartij(partijen, stap.partijRol);
      bestemming = partij ? partijBestemming(partij, partijOverrides) : 'sandbox';
    } else if (stap.richting === 'in') {
      bestemming = 'jij';
    } else if (stap.optioneel) {
      bestemming = 'sandbox';
    } else {
      // Voor uitgaande (uit-)stappen: bestemming = naarRol-partij.
      if (stap.naarRol === 'leveranciersAgb') {
        bestemming = 'jij';
      } else {
        const partij = _vindPartij(partijen, stap.naarRol);
        bestemming = partij ? partijBestemming(partij, partijOverrides) : 'sandbox';
      }
    }
    const chipHtml = _bestemmingsChip(bestemming);
    // Noot: schakelaar-gerelateerde noot voor andere-aanbieder-stappen,
    // óf handmatig gedefinieerde noot.
    let noot = '';
    if (stap.partijRol === 'andere-aanbieder') {
      const partij = _vindPartij(partijen, 'andere-aanbieder');
      const naamOfCode = partijNaamOfIdentificator(partij);
      if (bestemming === 'jij') {
        noot = `<div class="kr-noot"><b>Jij speelt ${escapeHtml(naamOfCode)} ook</b>, dus deze notificatie komt binnen op jouw eigen software. De sandbox toetst hem dan niet.</div>`;
      } else {
        noot = `<div class="kr-noot">De sandbox speelt ${escapeHtml(naamOfCode)}, dus deze notificatie landt bij de sandbox en de reis toont hem. Zet de schakelaar bij ${escapeHtml(naamOfCode)} om als je ${escapeHtml(naamOfCode)} zelf wilt spelen.</div>`;
      }
    } else if (stap.noot) {
      noot = `<div class="kr-noot kr-noot-neutraal">${stap.noot}</div>`;
    }
    // Velden-blok (S7 stap 3): key-value-pairs.
    let veldenHtml = '';
    if (Array.isArray(stap.velden) && stap.velden.length > 0) {
      veldenHtml = `
        <div class="kr-velden">
          ${stap.velden.map((v) => `
            <span class="kr-kv"><b>${escapeHtml(v.label)}</b> = <code>${escapeHtml(v.waarde)}</code></span>
          `).join('')}
        </div>
      `;
      if (stap.veldNoot) {
        veldenHtml += `<div class="kr-noot kr-noot-neutraal">${escapeHtml(stap.veldNoot)}</div>`;
      }
    }
    return `
      <div class="kr-stap">
        <div class="kr-rail">
          <div class="kr-bol ${bolKlasse}">${i + 1}</div>
          ${lijnHtml}
        </div>
        <div class="kr-stap-body">
          <div class="kr-richting">
            <span class="kr-van">${escapeHtml(vanTekst)}</span>
            <span class="kr-naar-arrow">→</span>
            <span class="kr-naar">${escapeHtml(naarTekst)}</span>
            ${chipHtml}
          </div>
          <p class="kr-msg">${stap.msg || ''}</p>
          ${noot}
          ${veldenHtml}
        </div>
      </div>
    `;
  }).join('');
  // ITEM-0156 AC-15 — transparantie-zin ná de stappen (buiten de toetsings-
  // structuur, neutrale toon). Wordt geset door bouwFlowDiagramS7 wanneer
  // de andere-aanbieder op 'extern' staat. Geen kleurcodering, geen
  // afwijkingssignaal — puur informatief.
  const transparantieHtml = (typeof diagram.transparantie === 'string' && diagram.transparantie.length > 0)
    ? `<p class="kr-transparantie" role="note">${diagram.transparantie}</p>`
    : '';
  return `
    ${uitleg}
    <div class="kr-stroom">
      ${stappenHtml}
    </div>
    ${transparantieHtml}
  `;
}

/**
 * Render de mismatch-amber-chip (ITEM-0119 fase 2 AC-20). Wordt in de
 * situatie-kaart getoond wanneer de status-snapshot `bufferMismatch`
 * meegeeft: "verwacht {verwacht} naar {ontvanger}, ontvangen {ontvangen}".
 * NOOIT rood, NOOIT als fail geteld — kleur is amber/informatief.
 *
 * @param {object|null} mismatch — { verwacht, ontvangen, ontvanger }
 * @returns {string} HTML-string (leeg wanneer mismatch afwezig)
 */
function renderMismatchChip(mismatch) {
  if (!mismatch || typeof mismatch !== 'object') return '';
  const verwacht = typeof mismatch.verwacht === 'string' ? mismatch.verwacht : '';
  const ontvangen = typeof mismatch.ontvangen === 'string' ? mismatch.ontvangen : '';
  const ontvanger = typeof mismatch.ontvanger === 'string' && mismatch.ontvanger.length > 0
    ? mismatch.ontvanger
    : 'onbekend';
  if (!verwacht || !ontvangen) return '';
  return `
    <div class="kr-mismatch-chip" role="status">
      <span class="kr-mismatch-icoon">⚠</span>
      verwacht <code>${escapeHtml(verwacht)}</code> naar <code>${escapeHtml(ontvanger)}</code>,
      ontvangen <code>${escapeHtml(ontvangen)}</code>
    </div>
  `;
}

// ── State ────────────────────────────────────────────────────────────
const state = {
  catalogus:     [],
  gekozen:       null,      // catalogus-entry
  // Routerings-AGB: automatisch afgeleid uit state.gekozen (aanbieder-AGB
  // van het testgeval). GEEN user-input. Wordt gezet in bindCatalogusKlik
  // en door probeerSessieHerstel bij re-open van een bestaande reis.
  leveranciersAgb: '',
  actieveReis:   null,      // laatste status-snapshot van scherm B
  pollTimer:     null,
  scherm:        'A',       // 'A' | 'B' | 'E'
  // ITEM-0102 · fase 3b — index van de situatie waarvan het detail-paneel
  // (C1/C2/C3) open staat, of `null` wanneer het paneel gesloten is.
  geopendSituatie: null,
  // ITEM-0110 — geopende deelstap-rij BINNEN een situatie-kaart, of `null`
  // wanneer geen deelstap-detail is uitgeklapt. `{ situatie, stap }`. Beide
  // states (geopendSituatie + geopendeStap) overleven de 3s-poll-re-render
  // (memory reference_detail_restore_await_patroon).
  geopendeStap: null,
  // ITEM-0103 · fase 4 — historie-state:
  //   herbekijk         → geopend record voor herbekijk-detail (of null)
  //   wisBevestiging    → true zodra "Wis eerdere reizen" is geklikt,
  //                       reset op annuleer/uitvoeren
  //   opgeslagenReizen  → snelle in-memory Set van dedup-sleutels om
  //                       overbodige localStorage-writes te voorkomen
  //                       binnen dezelfde pagina-sessie
  herbekijk:        null,
  // ITEM-0155 fase A/B — 'verloop' toont het archief-tegel-scherm (fase B);
  // 'rapport' toont het herbouwde HTML-rapport. Reset op terug-naar-lijst.
  herbekijkModus:   'verloop',
  wisBevestiging:   false,
  opgeslagenReizen: new Set(),
  // ITEM-0119 — partij-overrides voor de per-partij schakelaar op scherm A.
  // Vorm: [{ identificator, speelIkOok:true|false }, ...]. Wordt bij
  // `POST /api/reis/start` meegestuurd; conform ITEM-0117-backend-contract.
  // Reset bij nieuwe reis / catalogus-wissel.
  partijOverrides:  [],
  // Sessie-vlag: is er tijdens deze casus-sessie ten minste één schakelaar
  // omgezet (in beide richtingen)? Zodra dit true is, toont het partij-
  // overzicht een zichtbare download-hint voor het bijgewerkte test-
  // adresboek. Reset bij catalogus-wissel en op "Nieuwe reis"; blijft
  // staan bij een terugzetting naar de sandbox (de leverancier kan
  // vaker schakelen en heeft nog steeds een bijgewerkt adresboek).
  heeftSwitchOmzetting: false,
  // ITEM-0156 AC-2 — server-side afgeleide fallback-status per actieve
  // switch. Vorm: { [identificator]: { notificatieRouteFallbackNaarSandbox:
  // boolean } }. Gevuld bij page-load uit `GET /api/modus/overzicht` en
  // bijgewerkt na elke `POST /api/modus/partij-switch`. Op basis hiervan
  // toont `renderPartijRij` de neutrale adresboek-waarschuwing zonder in
  // de frontend host- of mode-store-logica te dupliceren.
  partijSwitchStatus: {},
  // ITEM-0153 fase A — index van de reisstap die in het stap-paneel wordt
  // getoond. null = volg cursor bij eerste render; daarna alleen expliciete
  // klik of "Volgende ›"-knop wijzigt de waarde. GEEN auto-navigatie (AC-A14).
  actieveReisstapIndex: null,
  // ITEM-0153 fase A AC-A6 — laatste vergrendel-hint-tekst voor de aria-
  // live-region. Wordt geleegd na een render-cyclus zonder klik.
  slotHint: '',
  // ITEM-0158 — snapshot van de aansluit-schakelaars die deze reis-run
  // gebruikt. Wordt bij page-load (initPagina) uit de mode-store gelezen
  // en gedeeld tussen de strip-dimming, de indicator-render binnen de
  // lopende reis, en (via /api/reis/start) de reis-runner. Zo blijven
  // strip en runner voor een gegeven reis-run consistent (AC-D3).
  lrAanSnapshot:  false,
  pepAanSnapshot: true,
};

// ── DOM-helpers ──────────────────────────────────────────────────────
function $(id) { return document.getElementById(id); }

// ITEM-0153 fase A AC-A9 — kruimelpad datagestuurd. Zonder actieve reis
// blijft de basiskruimel staan (statisch in de HTML). Zodra een reis actief
// is: "ZELF TESTEN › KETENTEST-REIS › CASUS [naam]". Casus-naam uit
// catalogusEntry.casusNaam (bijv. "Casus 03A") — geen fallback op casustype-
// letter (AC-C5 terminologie-conformiteit).
function updateBreadcrumb(catalogusEntry) {
  const el = document.querySelector('.page-breadcrumb');
  if (!el) return;
  if (state.actieveReis && catalogusEntry) {
    const casusNaam = catalogusEntry.casusNaam || `Casus ${catalogusEntry.casustype || ''}`;
    el.textContent = `Aan de slag › Stap 3 · Zelf testen › Ketentest-reis › ${casusNaam}`;
  } else {
    el.textContent = 'Aan de slag › Stap 3 · Zelf testen › Ketentest-reis';
  }
}

// ITEM-0153 fase A AC-A6 — toon een aria-live-hint wanneer een vergrendelde
// (slot) tegel wordt geklikt. Nooit stilte. Het woord "wacht" wordt bewust
// vermeden (gereserveerd voor het echte wachten op de sandbox).
function toonSlotHint(reisstapNummer) {
  const el = $('kr-slot-hint');
  if (!el) return;
  state.slotHint = `Beschikbaar zodra reisstap ${reisstapNummer} is afgerond.`;
  el.textContent = state.slotHint;
}

// ITEM-0153 fase C AC-C1 — casuslijn-strip in de kop: horizontale rij
// hoofdstuk-elementen. Verborgen bij enkelvoudige casus.
function renderCasuslijnStrip(catalogusEntry) {
  const el = $('kr-casuslijn-strip');
  if (!el) return;
  if (!catalogusEntry || !Array.isArray(catalogusEntry.casuslijn) || catalogusEntry.casuslijn.length <= 1) {
    el.innerHTML = '';
    el.style.display = 'none';
    return;
  }
  el.style.display = '';
  const totaal = catalogusEntry.totaalHoofdstukken || catalogusEntry.casuslijn.length;
  const stukken = catalogusEntry.casuslijn.map((h, i) => {
    const actueel = catalogusEntry.hoofdstukNr === (h.hoofdstuk || (i + 1));
    const klasse = actueel ? 'hoofdstuk actueel' : 'hoofdstuk';
    const codeLabel = h.code || '';
    const titel = h.titel || '';
    return `<div class="${klasse}"><b>${escapeHtml(codeLabel)}${titel ? ' · ' + escapeHtml(titel) : ''}</b>`
      + `<span class="hoofdstuk-nr">hoofdstuk ${i + 1} van ${totaal}</span></div>`;
  }).join('');
  el.innerHTML = `<div class="hoofdstukken" role="list" aria-label="Casuslijn">${stukken}</div>`;
}

// ── Fetch-helpers ────────────────────────────────────────────────────
async function haalCatalogus() {
  const res = await fetch('/api/reis/catalogus');
  if (!res.ok) throw new Error(`GET /api/reis/catalogus → HTTP ${res.status}`);
  return res.json();
}

async function startReis(casustype, leveranciersAgb, partijOverrides) {
  // ITEM-0119 — stuur alleen actieve overrides (speelIkOok:true) mee. De
  // backend (ITEM-0117) verwacht [{ identificator, speelIkOok }, ...].
  // Filter defensief op strings + boolean om een malformed request te
  // voorkomen wanneer state.partijOverrides door de UI verkeerd is gevuld.
  const actieveOverrides = Array.isArray(partijOverrides)
    ? partijOverrides
        .filter((o) => o && typeof o.identificator === 'string' && o.speelIkOok === true)
        .map((o) => ({ identificator: o.identificator, speelIkOok: true }))
    : [];
  const body = { casustype, leveranciersAgb };
  if (actieveOverrides.length > 0) body.partijOverrides = actieveOverrides;
  const res = await fetch('/api/reis/start', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json && json.error ? json.error : `HTTP ${res.status}`);
  }
  return json;
}

async function haalStatus(agb) {
  const url = '/api/reis/status?agb=' + encodeURIComponent(agb);
  const res = await fetch(url);
  if (res.status === 404) return { _leeg: true };
  if (!res.ok) throw new Error(`GET /api/reis/status → HTTP ${res.status}`);
  return res.json();
}

async function stopReis(leveranciersAgb) {
  const res = await fetch('/api/reis/stop', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ leveranciersAgb }),
  });
  if (!res.ok && res.status !== 204) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json && json.error ? json.error : `HTTP ${res.status}`);
  }
}

/**
 * ITEM-0156 AC-2 — bij page-load status van actieve switches ophalen. De
 * server (via `_bouwPartijSwitchesMetFallback`) levert per actieve switch
 * de vlag `notificatieRouteFallbackNaarSandbox`. Deze wordt in
 * `state.partijSwitchStatus` opgeslagen zodat `renderPartijRij` de
 * neutrale waarschuwing kan tonen, ook zonder dat de leverancier eerst
 * de schakelaar heeft omgezet in deze sessie.
 *
 * Faalt nooit hard: netwerk- of parse-fout laat de status leeg en de UI
 * gaat verder zonder waarschuwing (defensief, geen crash).
 */
// ═══════════════════════════════════════════════════════════════════
// ITEM-0157 · Fase D — PEP-switch (journey-brede keuze)
// ───────────────────────────────────────────────────────────────────
// Twee-knops-toggle "Via PEP" / "Direct (geen PEP)" op scherm A. State
// leeft server-side in de mode-store; UI leest bij page-load en zet bij
// klik. De adresboek-generator (test-adresboek.js) volgt dezelfde
// mode-store-bron zodat downloadbare adresboek altijd in-sync is met
// de reis-modus.
// ═══════════════════════════════════════════════════════════════════

async function haalPepSwitch() {
  try {
    const r = await fetch('/api/modus/pep-switch');
    if (!r || !r.ok) return true; // default via PEP
    const json = await r.json();
    return json.pepAan === true;
  } catch (_) { return true; }
}

// ITEM-0158 — Bediening van de PEP-switch is verhuisd naar
// "Software aansluiten"; hier resteert alleen de read-only lezer
// (`haalPepSwitch`) én de LR-lezer (`haalLrSwitch`) voor de
// indicator + reis-runner-consistency.

async function haalLrSwitch() {
  try {
    const r = await fetch('/api/modus/lr-switch');
    if (!r || !r.ok) return false; // default LR uit
    const json = await r.json();
    return json.lrAan === true;
  } catch (_) { return false; }
}

// ── Read-only aansluit-indicator (scherm A + lopende reis) ─────────
function renderAansluitIndicator(pepAan, lrAan) {
  const stelIn = (id, tekstAan, tekstUit, aan) => {
    const el = $(id);
    if (!el) return;
    el.textContent = aan ? tekstAan : tekstUit;
    el.setAttribute('data-stand', aan ? 'aan' : 'uit');
  };
  // Scherm A.
  stelIn('kr-aansluit-lr',  'LR: aan',  'LR: uit',  lrAan === true);
  stelIn('kr-aansluit-pep', 'PEP: via PEP', 'PEP: direct', pepAan === true);
  // Lopende reis (scherm B). Gescheiden IDs zodat de snapshot van de
  // reis expliciet zichtbaar is los van de scherm-A-indicator.
  stelIn('kr-aansluit-lr-reis',  'LR: aan',  'LR: uit',  lrAan === true);
  stelIn('kr-aansluit-pep-reis', 'PEP: via PEP', 'PEP: direct', pepAan === true);
}

async function haalPartijSwitchStatus() {
  try {
    const res = await fetch('/api/modus/overzicht');
    if (!res || !res.ok) return {};
    const json = await res.json();
    const lijst = Array.isArray(json && json.partijSwitches) ? json.partijSwitches : [];
    const map = {};
    for (const sw of lijst) {
      if (sw && typeof sw.identificator === 'string' && sw.identificator.length > 0) {
        map[sw.identificator] = {
          notificatieRouteFallbackNaarSandbox: sw.notificatieRouteFallbackNaarSandbox === true,
          reden: sw.reden || null,
        };
      }
    }
    return map;
  } catch (_) {
    return {};
  }
}

// ── Render: scherm A ─────────────────────────────────────────────────
function renderCatalogusLijst() {
  const el = $('kr-catalogus');
  if (!el) return;
  if (state.catalogus.length === 0) {
    el.innerHTML = '<div class="text-muted" style="font-size:.82rem">Geen reistypen beschikbaar.</div>';
    return;
  }
  el.innerHTML = state.catalogus.map((r) => {
    const actief = state.gekozen && state.gekozen.casustype === r.casustype;
    const clientNaam = (r.display && r.display.client && r.display.client.naam) || '';
    const clientBsn  = (r.display && r.display.client && r.display.client.bsn)  || '';
    const aanbNaam   = (r.display && r.display.aanbieder && r.display.aanbieder.naam) || '';
    const aanbAgb    = (r.display && r.display.aanbieder && r.display.aanbieder.agb)  || '';
    // ITEM-0141 4a AC-3 — casusOmschrijving als sub-tekst op de reis-keuze-
    // kaart (mens-taal naast de code). Type-code en kern-tekst blijven ervoor;
    // de omschrijving komt eronder als extra leesniveau, niet in de plaats.
    const omschrijving = typeof r.casusOmschrijving === 'string' ? r.casusOmschrijving : '';
    return `
      <button type="button" class="btn btn-outline btn-sm cfl-keuze${actief ? ' actief' : ''}"
              role="radio" aria-checked="${actief ? 'true' : 'false'}"
              data-casustype="${escapeHtml(r.casustype)}"
              style="text-align:left;padding:.55rem .6rem;display:block;width:100%">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:.5rem">
          <strong style="font-size:.86rem;line-height:1.3">${escapeHtml(r.casusNaam || ('Casus ' + r.casustype))}: ${escapeHtml(r.kern)}</strong>
        </div>
        ${omschrijving ? `<div class="kr-reis-omschrijving" style="font-size:.76rem;color:var(--kleur-gedempt);margin-top:.35rem;line-height:1.35;white-space:normal">${escapeHtml(omschrijving)}</div>` : ''}
        <div style="font-size:.74rem;color:var(--kleur-gedempt);margin-top:.25rem">
          Cliënt: ${escapeHtml(clientNaam)} (BSN ${escapeHtml(clientBsn)})
          <br>Aanbieder: ${escapeHtml(aanbNaam)} (AGB ${escapeHtml(aanbAgb)})
        </div>
      </button>
    `;
  }).join('');
}

function renderInfoPanel() {
  const el = $('kr-info-panel');
  if (!el) return;
  if (!state.gekozen) {
    el.innerHTML = '<div class="text-muted" style="font-size:.82rem">Kies links een reis om cliënt, aanbieder en reispad te zien.</div>';
    return;
  }
  const r = state.gekozen;
  // ITEM-0153 fase C AC-C3 — AGB-brug-zin uit één bron. Wordt hier én in
  // renderStapPaneel/renderSchermB-subtitel gebruikt (geen twee aparte
  // strings).
  const brugZin = agbBrugZin(r);
  const clientNaam = (r.display && r.display.client && r.display.client.naam) || '';
  const clientBsn  = (r.display && r.display.client && r.display.client.bsn)  || '';
  const aanbNaam   = (r.display && r.display.aanbieder && r.display.aanbieder.naam) || '';
  const aanbAgb    = (r.display && r.display.aanbieder && r.display.aanbieder.agb)  || '';
  const pad = reisPadFormatter(r.situaties);
  // ITEM-0119 — routerings-legenda + partij-overzicht + schakelaar
  // zichtbaar op scherm A zodat de gebruiker VÓÓR reis-start weet welke
  // partijen betrokken zijn en de sandbox/eigen-software-keuze kan zetten.
  // Dezelfde helpers worden opnieuw gebruikt op scherm B (renderSchermB).
  const legendaHtml = renderRoutingLegenda();
  // ITEM-0156 herwerk AC-2b — 4e arg: `reisActief` bepaalt of de mid-reis-
  // toggle informatietekst wordt gerenderd (state.actieveReis coerced naar
  // boolean).
  // ITEM-0156 AC-2 — geef de per-partij fallback-status door (server-side
  // afgeleide vlag). Zonder status blijft de rij ongewijzigd.
  const partijOverzichtHtml = renderPartijOverzicht(r, state.partijOverrides, state.heeftSwitchOmzetting, Boolean(state.actieveReis), state.partijSwitchStatus);
  // ITEM-0141 4a AC-3 — casusOmschrijving ook in het info-panel van scherm A
  // (rechterkolom bij reis-keuze). Dezelfde canonieke bron als de kaart-lijst.
  const omschrijving = typeof r.casusOmschrijving === 'string' ? r.casusOmschrijving : '';
  el.innerHTML = `
    <div class="kr-info-titel">${escapeHtml(r.casusNaam || ('Casus ' + r.casustype))}: ${escapeHtml(r.kern)}</div>
    ${omschrijving ? `<div class="kr-info-omschrijving" style="font-size:.8rem;color:var(--kleur-gedempt);margin:.35rem 0 .5rem;line-height:1.4">${escapeHtml(omschrijving)}</div>` : ''}
    ${brugZin ? `<div class="kr-agb-brug" style="font-size:.8rem;color:var(--kleur-paars);background:var(--kleur-vlak-zacht);border:1px solid var(--kleur-lijn-sterk);padding:.45rem .55rem;margin:.35rem 0 .5rem">${escapeHtml(brugZin)}</div>` : ''}
    <table class="kr-info-tabel">
      <tr><th>Cliënt</th><td>${escapeHtml(clientNaam)}</td></tr>
      <tr><th>BSN</th><td><code>${escapeHtml(clientBsn)}</code></td></tr>
      <tr><th>Aanbieder</th><td>${escapeHtml(aanbNaam)}</td></tr>
      <tr><th>AGB testgeval</th><td><code>${escapeHtml(aanbAgb)}</code></td></tr>
      <tr><th>Aantal situaties</th><td>${r.situaties.length}</td></tr>
    </table>
    <div class="text-muted" style="font-size:.72rem;font-weight:600;letter-spacing:.05em;text-transform:uppercase;margin-top:.75rem">Routering</div>
    ${legendaHtml}
    <div class="text-muted" style="font-size:.72rem;font-weight:600;letter-spacing:.05em;text-transform:uppercase;margin-top:.75rem">Partijen in deze reis</div>
    ${partijOverzichtHtml}
    <div class="text-muted" style="font-size:.72rem;font-weight:600;letter-spacing:.05em;text-transform:uppercase;margin-top:.5rem">Reispad</div>
    <div class="kr-info-pad">${escapeHtml(pad)}</div>
  `;
}

function renderStartKnop() {
  const knop = $('kr-start');
  if (!knop) return;
  // Start-knop is enabled zodra een reis is gekozen — het routerings-AGB
  // komt uit de catalogus, niet uit een invoerveld (ITEM-0097).
  knop.disabled = !state.gekozen;
}

// ── Render: scherm B ─────────────────────────────────────────────────
function renderSchermB() {
  const s = state.actieveReis;
  const titel = $('kr-b-titel');
  const sub   = $('kr-b-subtitel');
  const voort = $('kr-b-voortgang');
  const bewaardBadge = $('kr-bewaard-badge');
  const eindBlok  = $('kr-b-eindstatus');
  const eindIcon  = $('kr-b-eindstatus-icon');
  const eindTekst = $('kr-b-eindstatus-tekst');
  const nieuwBtn = $('kr-nieuw');
  const stopBtn  = $('kr-stop');
  if (!s) return;
  const catalogusEntry = state.catalogus.find((r) => r.casustype === s.casustype);
  const kern = catalogusEntry ? catalogusEntry.kern : '';
  // ITEM-0141 4a AC-4 — casusOmschrijving in scherm B's kopcontext.
  // De vertrouwde titel "Reis-overzicht — Type X" blijft; de omschrijving
  // wordt aan de subtitel toegevoegd zodat de leverancier ook op scherm B
  // direct ziet wat hij inhoudelijk test.
  const omschrijving = catalogusEntry && typeof catalogusEntry.casusOmschrijving === 'string'
    ? catalogusEntry.casusOmschrijving
    : '';
  // ITEM-0149 fase C AC-C1 — user-facing "Type X" wordt "Casus YY". Bron:
  // catalogusEntry.casusNaam (bevat 'Casus 03A' etc.); fallback 'Casus '+s.casustype.
  if (titel) titel.textContent = `Reis-overzicht: ${(catalogusEntry && catalogusEntry.casusNaam) || ('Casus ' + s.casustype)}`;
  // ITEM-0153 fase C AC-C3 — AGB-brug-zin als eerste subtitel-fragment
  // (dezelfde bron als op scherm A: `agbBrugZin`). Volgt op de kern-tekst
  // en de casusOmschrijving.
  const brugZin = agbBrugZin(catalogusEntry);
  if (sub)   sub.textContent   = [
    kern || '',
    omschrijving,
    brugZin,
    `Leveranciers-AGB: ${s.leveranciersAgb}`,
  ].filter((x) => x && x.length > 0).join(' · ');

  // Voortgangstekst.
  const terminaal = TERMINAL_STATUSES.has(s.status);
  const wachtOpLeverancier = s.status === 'wacht-op-leverancier';
  if (voort) {
    // ITEM-0155 fase A AC 4 — terminologie "situatie" → "reisstap" in de
    // voortgangsbalk. Plan §5: archief en rapport tellen en benoemen in
    // reisstappen. Aantallen komen bij voorkeur uit de kaart-groepering
    // (totaalReisstappen ≡ groepeerSituatiesVoorKaarten(situaties).length)
    // die dezelfde eenheid gebruikt als de tegels; fallback op
    // totaalSituaties voor edge-cases (geen catalogusEntry).
    const kaarten = catalogusEntry && Array.isArray(catalogusEntry.situaties)
      ? groepeerSituatiesVoorKaarten(catalogusEntry.situaties)
      : [];
    const totaalReis = kaarten.length || s.totaalSituaties;
    // reisstap-cursor: hoeveel kaarten zijn volledig afgerond?
    let reisstapCursor = 0;
    if (kaarten.length > 0) {
      for (const kaart of kaarten) {
        const laatste = kaart.situatieIndexen[kaart.situatieIndexen.length - 1];
        if (s.cursor > laatste) reisstapCursor++;
        else break;
      }
    } else {
      reisstapCursor = s.cursor;
    }
    if (terminaal) {
      voort.textContent = `Reis afgerond (${reisstapCursor} van ${totaalReis} reisstappen).`;
    } else if (wachtOpLeverancier) {
      voort.textContent = `Wacht op notificatie vanuit uw eigen software (reisstap ${Math.min(reisstapCursor + 1, totaalReis)} van ${totaalReis}).`;
    } else {
      voort.textContent = `Reisstap ${reisstapCursor} van ${totaalReis} afgerond.`;
    }
  }

  // Bewaard-indicator: aan bij niet-terminale statussen; uit bij terminaal.
  if (bewaardBadge) bewaardBadge.style.display = terminaal ? 'none' : '';

  // Eindstatus-banner.
  if (eindBlok && eindTekst && eindIcon) {
    if (terminaal) {
      eindBlok.style.display = '';
      let klasse = 'alert-info';
      let icoon  = 'ℹ';
      let boodschap = '';
      if (s.status === 'voltooid') {
        klasse = 'alert-success'; icoon = '✓';
        boodschap = `Reis voltooid: alle ${s.totaalSituaties} reisstappen afgerond.`;
      } else if (s.status === 'gestopt') {
        klasse = 'alert-warning'; icoon = '⏸';
        boodschap = 'Reis handmatig gestopt.';
      } else if (s.status === 'verlopen') {
        klasse = 'alert-warning'; icoon = '⌛';
        boodschap = 'Sessie verlopen na veiligheidstimeout.';
      }
      eindBlok.className = 'alert ' + klasse;
      eindIcon.textContent = icoon;
      eindTekst.textContent = boodschap;
    } else {
      eindBlok.style.display = 'none';
    }
  }

  // Actie-knoppen.
  if (stopBtn) stopBtn.style.display = terminaal ? 'none' : '';
  if (nieuwBtn) nieuwBtn.style.display = terminaal ? '' : 'none';

  // Gecorreleerde IDs.
  const idBemspec = $('kr-id-bemspec');
  const idWlzind  = $('kr-id-wlzind');
  const idLev     = $('kr-id-leveringid');
  const gids = s.gecorreleerdeIDs || {};
  if (idBemspec) idBemspec.innerHTML = `<code>${escapeHtml(gids.bemiddelingspecificatieID || '—')}</code>`;
  if (idWlzind)  idWlzind.innerHTML  = `<code>${escapeHtml(gids.wlzIndicatieID || '—')}</code>`;
  // ITEM-0110 AC-17 / ITEM-0112 — leveringID wordt server-side gevuld
  // zodra de S8-LEVERING-START-situatie GESLAAGD is afgerond (uit de
  // QLR-0006-ZK-raadpleging op leverancier-LR; `_updateLeveringIDNaS8` in
  // reis-sessie.js r277). Vóór S8 en bij een AFGEKEURD S8 blijft de
  // placeholder staan.
  // ITEM-0140 AC-21 — placeholder-tekst aangevuld met concrete uitleg
  // "beschikbaar na S8 (zorgaanbieder registreert Levering)" zodat de
  // leverancier weet wanneer en waarom de waarde verschijnt.
  if (idLev) {
    if (gids.leveringID) {
      idLev.innerHTML = `<code>${escapeHtml(gids.leveringID)}</code>`;
    } else {
      idLev.innerHTML = `<span class="kr-id-placeholder">Beschikbaar na reisstap 8 (zorgaanbieder registreert Levering)</span>`;
    }
  }

  // ITEM-0140 fase 3c — read-only partijen-sectie in de rechter context-
  // rail (boven "Gecorreleerde IDs"). Synchroon met legenda + partij-
  // overzicht (`renderPartijOverzicht`) links, zodat de leverancier
  // altijd ziet met wie de reis loopt zonder in het detail-paneel te
  // hoeven kijken. GEEN schakelaar (die zit links).
  const railPartijenEl = $('kr-rail-partijen');
  if (railPartijenEl) railPartijenEl.innerHTML = renderRailPartijen(catalogusEntry);

  // ITEM-0153 fase A — Reisstap-tegels (mockup 4). Vervangt de kaart-strip
  // uit ITEM-0138 door één klikbare tegel per reisstap (situatie).
  renderStappenStrip(catalogusEntry, s, wachtOpLeverancier);

  // ITEM-0153 fase C AC-C1 — casuslijn-strip bovenaan (hoofdstukken van de
  // casuslijn waar de actieve reis in past). Verborgen bij enkelvoudige casus.
  renderCasuslijnStrip(catalogusEntry);

  // ITEM-0153 fase A AC-A9 — kruimelpad datagestuurd bijwerken:
  // "ZELF TESTEN › KETENTEST-REIS › CASUS [naam]".
  updateBreadcrumb(catalogusEntry);

  // ITEM-0153 fase A AC-A13 — routerings-legenda + partij-overzicht
  // behouden een vaste, zichtbare plek op scherm B (functionaliteitsbehoud).
  const legendaEl = $('kr-routerings-legenda');
  if (legendaEl) legendaEl.innerHTML = renderRoutingLegenda();
  const partijEl = $('kr-partij-overzicht');
  // ITEM-0156 herwerk AC-2b — reisActief-vlag doorgeven zodat de mid-reis-
  // toggle informatietekst zichtbaar is zodra de reis loopt (scherm B).
  if (partijEl) partijEl.innerHTML = renderPartijOverzicht(catalogusEntry, state.partijOverrides, state.heeftSwitchOmzetting, Boolean(state.actieveReis), state.partijSwitchStatus);

  // ITEM-0153 fase A — Stap-paneel (ÉÉN reisstap tegelijk). Vervangt de
  // multi-situatie tijdlijn.
  renderStapPaneel(catalogusEntry, s, wachtOpLeverancier);

  // ITEM-0102 · fase 3b — detail-paneel (C1/C2/C3) + scherm D eindoordeel.
  renderDetailPaneel(catalogusEntry, s);
  renderSchermD(catalogusEntry, s);
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0155 fase B AC 17 (e/f) — Opruiming van ITEM-0138 kaart-strip
// ───────────────────────────────────────────────────────────────────
// De ITEM-0138 kaart-strip (`_renderKaartStripHtml`, `_kaartPositie`,
// `_kaartBadge`, `renderStapStrip`) is uit deze file verwijderd. De
// reisstap-tegels van ITEM-0153 (`renderStappenStrip` +
// `_renderStappenStripHtml`) zijn nu de enige strip-renderer. Motivatie:
// de tegels vervangen de kaart-strip in de UI (mockup 4/7), de kaart-
// helpers waren dode code na fase A/B, en het onderscheid was verwarrend
// voor lezers. Regressie-guards in ketentest-reis-ui.test.js borgen dat
// de klasses/functies niet ongemerkt terugkeren.
// ═══════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════
// ITEM-0153 fase A — Reisstap-tegels (mockup 4)
// ───────────────────────────────────────────────────────────────────
// De .stappenstrip vervangt de kaart-strip: één klikbare tegel per
// reisstap (situatie), niet per S7-groep. Vergrendelde tegels tonen
// "na reisstap N" met opacity 0.55; klik toont een aria-live-hint.
// Afgeronde tegels zijn aanklikbaar voor read-only terugkijken.
// Actieve/wachtende tegels zijn de "nu"-tegel (paars-accent).
//
// De pure helper `_renderStappenStripHtml` is DOM-loos testbaar; wordt
// gedeeld met ITEM-0155 (archief read-only) via `_internal`-export
// (AC-A11).
// ═══════════════════════════════════════════════════════════════════

/**
 * ITEM-0153 fase A AC-A2/A11 — pure helper voor de reisstap-strip HTML.
 * Eén .staptegel per catalogusEntry.situaties[i]:
 *   - tegelnr (circelvormig, 1..N)
 *   - naam in casus-taal (flowLabel(flowId))
 *   - wie-handelt subregel (pijl-notatie via wieHandeltAfleiding)
 *   - tegel-status "✓ geslaagd" / "✗ afgekeurd" / "overgeslagen" / "● bezig" / "na reisstap N"
 *
 * Klasses volgens AC-A4: .staptegel (neutraal), .staptegel.nu (actief),
 * .staptegel.klaar (geslaagd), .staptegel.fout (mislukt), .staptegel.slot (vergrendeld). Bij een
 * expliciet gekozen index krijgt de tegel .gekozen.
 *
 * @param {object|null} catalogusEntry
 * @param {object|null} snapshot        — /api/reis/status-response
 * @param {boolean} wachtOpLeverancier
 * @param {number|null} gekozenIndex    — state.actieveReisstapIndex
 * @returns {string} HTML-string, of '' bij lege input
 */
function _renderStappenStripHtml(catalogusEntry, snapshot, wachtOpLeverancier, gekozenIndex, lrAan) {
  const situaties = (catalogusEntry && Array.isArray(catalogusEntry.situaties))
    ? catalogusEntry.situaties : [];
  if (situaties.length === 0) return '';
  const cursor = (snapshot && Number.isInteger(snapshot.cursor)) ? snapshot.cursor : 0;
  const resultaten = (snapshot && Array.isArray(snapshot.resultaten)) ? snapshot.resultaten : [];
  const totaal = situaties.length;
  // ITEM-0158 — LR-uit dimt LR-stappen (staptype 'bronhouder' + 'informerend').
  // Default `true` zodat bestaande callers zonder param dezelfde weergave
  // krijgen als vóór dit ticket (regressie-neutraal).
  const lrActief = lrAan !== false;
  const isLrStap = (sit) => sit && (sit.staptype === 'bronhouder' || sit.staptype === 'informerend');
  // Vergrendel-label reflecteert de laatste NIET-gedimde stap. Bij lrActief
  // pakken we `cursor + 1` (bestaand gedrag); bij LR-uit zoeken we het
  // hoogste 1-gebaseerde nummer ≤ cursor van een ACTIEVE stap. Zo verwijst
  // "na reisstap N" nooit naar een gedimde stap.
  let effectieveGrensLabel = cursor + 1;
  if (!lrActief) {
    // Zoek de eerstvolgende actieve stap ná cursor die niet gedimd is.
    // De grens is de POSITIE van de laatste stap die actief zou zijn.
    // Concreet: label = (highest actieve index ≤ cursor) + 1.
    let hoogsteActieveNr = 0;
    for (let k = 0; k <= cursor && k < totaal; k++) {
      if (!isLrStap(situaties[k])) hoogsteActieveNr = k + 1;
    }
    if (hoogsteActieveNr > 0) effectieveGrensLabel = hoogsteActieveNr;
    // Anders (alleen LR-stappen vóór cursor): laat bestaand gedrag intact
    // om te voorkomen dat het label naar '0' zakt.
  }
  const stukken = [];
  for (let i = 0; i < totaal; i++) {
    const sit = situaties[i];
    const positie = i < cursor ? 'afgerond' : (i === cursor ? 'actief' : 'toekomst');
    const resultaat = resultaten.find((r) => r && r.situatieIndex === i) || null;
    const tegelStatus = tegelStatusAfleiding(positie, resultaat, wachtOpLeverancier === true);
    const isGekozen = Number.isInteger(gekozenIndex) && gekozenIndex === i;
    const gedimd = !lrActief && isLrStap(sit);
    const klasseArr = ['staptegel'];
    if (tegelStatus === 'geslaagd') klasseArr.push('klaar'); // overgeslagen blijft neutraal, niet groen
    else if (MISLUKTE_TEGELS.has(tegelStatus)) klasseArr.push('fout');
    else if (tegelStatus === 'bezig' || tegelStatus === 'wacht-op-leverancier') klasseArr.push('nu');
    else if (tegelStatus === 'slot') klasseArr.push('slot');
    if (isGekozen) klasseArr.push('gekozen');
    if (gedimd) klasseArr.push('staptegel-lr-uit');
    const naam = flowLabel(sit.flowId) || sit.flowId || '';
    const wieHandelt = wieHandeltAfleiding(sit);
    let statusTekst;
    if (tegelStatus === 'geslaagd') statusTekst = '✓ geslaagd';
    else if (tegelStatus === 'overgeslagen') statusTekst = 'overgeslagen';
    else if (MISLUKTE_TEGELS.has(tegelStatus)) statusTekst = `✗ ${tijdlijnLabel(tegelStatus)}`;
    else if (tegelStatus === 'bezig' || tegelStatus === 'wacht-op-leverancier') statusTekst = '● bezig';
    // ITEM-0153 herwerk — cursor is 0-gebaseerd; het label toont het
    // 1-gebaseerde reisstap-nummer dat afgerond moet zijn voordat de
    // volgende reisstap actief wordt. Consistent met de slot-hint
    // (`toonSlotHint(cursor + 1)`).
    // ITEM-0158 D2 — bij LR-uit gebruiken we `effectieveGrensLabel`
    // (laatste actieve stap) zodat "na reisstap N" nooit naar een
    // gedimde LR-stap wijst.
    else statusTekst = `na reisstap ${effectieveGrensLabel}`;
    const klikbaar = tegelStatus !== 'slot';
    // AC-A10: <button>-tegels; slot krijgt aria-disabled (niet disabled) zodat
    // de hint-handler wél kan vuren; actieve tegel draagt aria-current="step".
    const ariaAttrs = klikbaar ? '' : ' aria-disabled="true"';
    const ariaCurrent = (tegelStatus === 'bezig' || tegelStatus === 'wacht-op-leverancier') ? ' aria-current="step"' : '';
    // ITEM-0158 D1 — extra title-tak: expliciet duidelijk maken dat de
    // gedimde stap wordt overgeslagen wegens LR-uit (accessibility).
    const titelKern = `Reisstap ${i + 1} · ${naam}`;
    const titel = gedimd
      ? `${titelKern}, overgeslagen wegens LR-uit (wijzigen op Software aansluiten)`
      : titelKern;
    stukken.push(
      `<button type="button" class="${klasseArr.join(' ')}"`
      + ` data-reisstap-index="${i}"${ariaAttrs}${ariaCurrent}`
      + ` title="${escapeHtml(titel)}">`
      + `<span class="tegelnr">${escapeHtml(String(i + 1))}</span>`
      + `<b>${escapeHtml(naam)}</b>`
      + `<span class="tegelsub">${escapeHtml(wieHandelt)}</span>`
      + `<span class="tegelstatus">${escapeHtml(statusTekst)}</span>`
      + `</button>`
    );
  }
  return `<div class="stappenstrip" role="list" aria-label="Reisstap-strip">${stukken.join('')}</div>`;
}

/**
 * ITEM-0153 fase A — DOM-schrijver voor de reisstap-strip. Delegeert de
 * HTML-opbouw aan `_renderStappenStripHtml` (pure helper) en vult de
 * #kr-situatie-strip container.
 *
 * Klik-navigatie zit in `bindStapStripKlik`: klik op een klaar-tegel
 * zet `state.actieveReisstapIndex` naar de index (read-only view). Klik
 * op slot toont een hint in de aria-live-region.
 */
function renderStappenStrip(catalogusEntry, snapshot, wachtOpLeverancier) {
  const el = $('kr-situatie-strip');
  if (!el) return;
  const situaties = (catalogusEntry && Array.isArray(catalogusEntry.situaties))
    ? catalogusEntry.situaties : [];
  if (situaties.length === 0) {
    el.innerHTML = '';
    el.style.display = 'none';
    return;
  }
  el.style.display = '';
  el.innerHTML = _renderStappenStripHtml(
    catalogusEntry,
    snapshot,
    wachtOpLeverancier === true,
    state.actieveReisstapIndex,
    // ITEM-0158 — LR-snapshot van deze reis-run bepaalt de strip-dimming.
    // Coherentie-eis (AC-D3): strip en runner gebruiken dezelfde stand.
    state.lrAanSnapshot === true,
  );
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0110 — Deelstap-render-helper (pure, DOM-loos)
// ───────────────────────────────────────────────────────────────────
// Vertaalt een catalogus-situatie + runner-resultaat naar een lijst van
// deelstap-rijen. Elke rij: { type, badge, naam, queryId, status,
// statusKlasse, statusLabel }. Ontvangend spoor: rij 0 = notificatie-ack
// (uit runnerRecord.ackDetail + ackStatus), rijen 1..n = de raadplegingen
// uit runnerRecord.stappen[]. Bronhouder spoor: rij 0 = notificatie-
// ontvangst (stappen[0].naam + status), rij 1 = raadpleging (stappen[1]).
// stappen[2] (response-toets) is geen aparte rij — hij is detail van rij 1.
// Wachtende actieve situatie (geen record): retourneert een lege lijst
// (de kaart toont dan een wacht-indicator).
// Geen crash bij null/undefined input.
// ═══════════════════════════════════════════════════════════════════

/**
 * Vertaal een `queryId` en/of `operatienaam` naar een korte leesbare
 * stapnaam. `operatienaam` heeft voorrang (bijv. "Bemiddelingspecificatie");
 * anders valt de helper terug op de queryId zelf (bijv. "QBR-0001-ZA")
 * — of een fallback "Raadpleging" als beide ontbreken.
 */
function _stapnaamVoorRaadpleeg(stap) {
  if (!stap || typeof stap !== 'object') return 'Raadpleging';
  if (typeof stap.operatienaam === 'string' && stap.operatienaam !== '') {
    return stap.operatienaam;
  }
  if (typeof stap.queryId === 'string' && stap.queryId !== '') {
    return stap.queryId;
  }
  return 'Raadpleging';
}

/**
 * Vertaal een opvang-runner ackStatus of bronhouder-runner status naar een
 * korte label + CSS-klasse voor de status-indicator rechts in de deelstap-rij.
 * Onbekende status → neutrale "—" (geen crash).
 */
function _statusIndicator(status) {
  const st = typeof status === 'string' ? status : '';
  if (st === 'pass' || st === 'GESLAAGD' || st === 'RAADPLEGING_GESLAAGD'
      || st === 'ontvangen_geldig') {
    return { label: 'geslaagd', klasse: 'kr-deelstap-status-ok' };
  }
  if (st === 'fail' || st === 'AFGEKEURD' || st === 'RAADPLEGING_MISLUKT'
      || st === 'ontvangen_ongeldig' || st === 'non-200' || st === 'trigger-fout') {
    return { label: 'afgekeurd', klasse: 'kr-deelstap-status-fail' };
  }
  if (st === 'NIET_ONTVANGEN' || st === 'timeout' || st === 'niet_ontvangen') {
    return { label: 'niet ontvangen', klasse: 'kr-deelstap-status-fail' };
  }
  if (st === 'neutraal_optioneel' || st === 'timeout-optioneel'
      || st === 'OVERGESLAGEN') {
    return { label: 'niet getriggerd', klasse: 'kr-deelstap-status-neutraal' };
  }
  return { label: '', klasse: '' };
}

/**
 * Bouw de deelstap-rijen voor één situatie. PURE functie zonder DOM:
 * input = catalogusSituatie + resultaat (of null bij nog niet gedraaid).
 *
 *   - Ontvangend, afgerond:
 *       rij 0 = { type:'notificatie', naam:'Notificatie ontvangen' + eventType,
 *                 status:'ack ✓' | timeout, ... }
 *       rijen 1..n = { type:'raadpleeg', naam:operatienaam, queryId, status }
 *   - Bronhouder, afgerond:
 *       rij 0 = { type:'notificatie', naam:'Notificatie-ontvangst', status }
 *       rij 1 = { type:'raadpleeg',   naam:'Raadpleging leverancier-LR',
 *                 queryId:stap2.queryId, status:stap2.status }
 *       (stap3 = response-toets zit als detail van rij 1)
 *   - Wachtende actieve situatie (geen record): [].
 *
 * @param {object} sit — catalogus-situatie (moet flowId + staptype hebben)
 * @param {object|null} resultaat — resultaten[i] uit /api/reis/status
 * @returns {Array<object>} deelstap-rijen (mogelijk leeg)
 */
function deelstapRijenVoorSituatie(sit, resultaat) {
  if (!sit || typeof sit !== 'object') return [];
  const runnerRecord = resultaat ? resultaat.runnerRecord : null;
  if (!runnerRecord) return [];
  const staptype = sit.staptype;
  if (staptype === 'ontvangend' || staptype === 'informerend') {
    return _deelstapRijenOntvangend(runnerRecord, staptype);
  }
  if (staptype === 'bronhouder') {
    return _deelstapRijenBronhouder(runnerRecord);
  }
  return [];
}

function _deelstapRijenOntvangend(runnerRecord, staptype) {
  const rijen = [];
  // Rij 0 — notificatie-ack.
  const ackPayload = runnerRecord.ackDetail ? runnerRecord.ackDetail.request : null;
  const eventType = ackPayload && ackPayload.eventType ? String(ackPayload.eventType) : '';
  const naamNotif = 'Notificatie'
    + (eventType ? ': ' + eventType : '');
  const ackStatus = runnerRecord.ackStatus;
  let ackLabel;
  if (ackStatus === 'pass') ackLabel = 'ack ✓';
  else if (ackStatus === 'timeout') ackLabel = 'time-out';
  else if (ackStatus === 'timeout-optioneel') ackLabel = 'time-out (optioneel)';
  else if (ackStatus === 'non-200') ackLabel = 'HTTP-fout';
  else if (ackStatus === 'trigger-fout') ackLabel = 'trigger-fout';
  else ackLabel = _statusIndicator(ackStatus).label || '—';
  const ackKlasse = ackStatus === 'pass'
    ? 'kr-deelstap-status-ok'
    : (ackStatus === 'timeout-optioneel' ? 'kr-deelstap-status-neutraal'
       : (ackStatus ? 'kr-deelstap-status-fail' : ''));
  rijen.push({
    type:         'notificatie',
    badgeLabel:   'notificatie',
    badgeKlasse:  'kr-staptype-notificatie',
    naam:         naamNotif,
    queryId:      '',
    statusLabel:  ackLabel,
    statusKlasse: ackKlasse,
  });
  // Informerend: geen raadplegingen — voeg een neutrale rij toe die de
  // "geen vervolg-raadpleging"-uitleg geeft (AC-4).
  if (staptype === 'informerend') {
    rijen.push({
      type:         'raadpleeg',
      badgeLabel:   'raadpleeg',
      badgeKlasse:  'kr-staptype-raadpleeg',
      naam:         'Raadpleging overgeslagen (informerend)',
      queryId:      '',
      statusLabel:  'niet getriggerd',
      statusKlasse: 'kr-deelstap-status-neutraal',
    });
    return rijen;
  }
  // Rijen 1..n — raadpleeg-stappen uit runnerRecord.stappen[].
  const stappen = Array.isArray(runnerRecord.stappen) ? runnerRecord.stappen : [];
  for (const stap of stappen) {
    const ind = _statusIndicator(stap && stap.status);
    rijen.push({
      type:         'raadpleeg',
      badgeLabel:   'raadpleeg',
      badgeKlasse:  'kr-staptype-raadpleeg',
      naam:         _stapnaamVoorRaadpleeg(stap),
      queryId:      (stap && stap.queryId) || '',
      statusLabel:  ind.label,
      statusKlasse: ind.klasse,
    });
  }
  return rijen;
}

function _deelstapRijenBronhouder(runnerRecord) {
  const rijen = [];
  const stappen = Array.isArray(runnerRecord.stappen) ? runnerRecord.stappen : [];
  const stap1 = stappen[0] || null;
  const stap2 = stappen[1] || null;
  // Rij 0 — notificatie-ontvangst.
  const ind1 = _statusIndicator(stap1 && stap1.status);
  rijen.push({
    type:         'notificatie',
    badgeLabel:   'notificatie',
    badgeKlasse:  'kr-staptype-notificatie',
    naam:         (stap1 && stap1.naam) || 'Notificatie-ontvangst',
    queryId:      '',
    statusLabel:  ind1.label,
    statusKlasse: ind1.klasse,
  });
  // Rij 1 — raadpleging leverancier-LR (stap2). stap3 (response-toets) is
  // detail van rij 1, geen aparte rij.
  if (stap2) {
    const ind2 = _statusIndicator(stap2.status);
    const naam = stap2.naam
      ? String(stap2.naam).replace(/\s*\(Q[A-Z]+-\d+-Z[A-Z]?\)$/, '').trim()
      : 'Raadpleging leverancier-LR';
    rijen.push({
      type:         'raadpleeg',
      badgeLabel:   'raadpleeg',
      badgeKlasse:  'kr-staptype-raadpleeg',
      naam:         naam || 'Raadpleging leverancier-LR',
      queryId:      stap2.queryId || '',
      statusLabel:  ind2.label,
      statusKlasse: ind2.klasse,
    });
  }
  return rijen;
}

/**
 * Render één deelstap-rij als HTML-string. Klikbaar wanneer er detail
 * beschikbaar is (= altijd, want zelfs een lege rij toont een "geen inhoud"
 * blok in het inline detail). Geopende rij (state.geopendeStap) krijgt
 * .kr-deelstap-open. ITEM-0110 AC-9.
 */
function _renderDeelstapRij(rij, situatieIndex, stapIndex, isOpen) {
  const badgeHtml = rij.badgeLabel
    ? `<span class="kr-staptype ${escapeHtml(rij.badgeKlasse || '')}">${escapeHtml(rij.badgeLabel)}</span>`
    : '';
  const statusHtml = rij.statusLabel
    ? `<span class="kr-deelstap-status ${escapeHtml(rij.statusKlasse || '')}">${escapeHtml(rij.statusLabel)}</span>`
    : '';
  const queryHtml = rij.queryId
    ? `<code class="kr-deelstap-query">${escapeHtml(rij.queryId)}</code>`
    : '';
  const openMarker = isOpen ? ' kr-deelstap-open' : '';
  return `
    <div class="kr-deelstap${openMarker}" role="button" tabindex="0"
         data-situatie-index="${situatieIndex}" data-stap-index="${stapIndex}"
         data-stap-type="${escapeHtml(rij.type || '')}">
      ${badgeHtml}
      <span class="kr-deelstap-naam">${escapeHtml(rij.naam || '')}</span>
      ${queryHtml}
      ${statusHtml}
    </div>
  `;
}

/**
 * Render het inline detail-blok voor een geopende deelstap-rij BINNEN een
 * situatie-kaart. Hergebruikt de bestaande _renderDetailOntvangend /
 * _renderDetailBronhouder helpers, maar filtert op de gekozen rij:
 *   - stap 0 op ontvangend/informerend/bronhouder → notificatie-blok
 *     (renderNotificatieBlok).
 *   - stap n>0 op ontvangend → renderRaadpleegBlok(runnerRecord.stappen[n-1]).
 *   - stap 1 op bronhouder → volledig raadpleeg-blok (stap2 + stap3-errors).
 *
 * PURE STRING (input → HTML). Geen DOM-write.
 */
function _renderDeelstapDetail(situatie, runnerRecord, stapIndex) {
  if (!runnerRecord) return `<div class="kr-detail-onbekend">Geen runner-record beschikbaar.</div>`;
  const staptype = situatie.staptype;
  if (staptype === 'ontvangend' || staptype === 'informerend') {
    if (stapIndex === 0) {
      const payload = runnerRecord.ackDetail ? runnerRecord.ackDetail.request : null;
      const ackTekst = ackStatusLabel(runnerRecord.ackStatus);
      // ITEM-0140 fase 3a — ackDetail als transparantieStap. Het
      // discriminator-pad `request.url` triggert de dedicated
      // `_renderNotificatieAckTransparantie` in `renderNotificatieBlok`
      // (top-level httpStatus, AC-6-fix).
      const transparantieStap = runnerRecord.ackDetail || null;
      return renderNotificatieBlok({ payload, ackTekst, transparantieStap });
    }
    const stappen = Array.isArray(runnerRecord.stappen) ? runnerRecord.stappen : [];
    const stap = stappen[stapIndex - 1] || null;
    if (!stap) return `<div class="kr-detail-onbekend">Geen deelstap-detail beschikbaar.</div>`;
    return renderRaadpleegBlok(stap);
  }
  if (staptype === 'bronhouder') {
    const stappen = Array.isArray(runnerRecord.stappen) ? runnerRecord.stappen : [];
    if (stapIndex === 0) {
      const stap1 = stappen[0] || null;
      const payload = stap1 ? stap1.ontvangenPayload : null;
      const ackTekst = ackStatusLabel(runnerRecord.eindoordeel);
      // ITEM-0140 fase 3a — stap1 als transparantieStap. Bronhouder-runner
      // heeft daar `viaBronhouderOntvanger:true` + `opvangEndpoint` +
      // `inboundTraceId` + `inboundHttpStatus:null` op gezet (via
      // `_bronhouderOntvangstTransparantie`). De discriminator triggert
      // `_renderBronhouderOntvangstTransparantie` met route-label
      // "Direct — geen PEP-tussenkomst".
      return renderNotificatieBlok({ payload, ackTekst, transparantieStap: stap1 });
    }
    // stapIndex === 1 → toon ALLEEN het raadpleeg-blok (stap2 + stap3-errors),
    // niet ook de notificatie-blok (die zit al in stap 0).
    return _renderBronhouderRaadpleegBlok(runnerRecord);
  }
  return `<div class="kr-detail-onbekend">Geen deelstap-detail beschikbaar.</div>`;
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0155 fase B AC 17 (f) — renderTijdlijn verwijderd
// ───────────────────────────────────────────────────────────────────
// De ITEM-0110 multi-situatie tijdlijn () is vervangen
// door het reisstap-tegel-paneel van ITEM-0153 ();
// de _krTest-alias  blijft ongewijzigd
// voor legacy Playwright-hooks.
// ═══════════════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════════════
// ITEM-0153 fase A/B — Stap-paneel (mockup 4)
// ───────────────────────────────────────────────────────────────────
// Het stap-paneel toont ÉÉN reisstap tegelijk (die uit
// state.actieveReisstapIndex, of de cursor bij eerste render).
// Structuur (AC-A7):
//   - label: "Reisstap N van M · [context-label]"
//   - h4:    instructietekst / naam van de reisstap
//   - inhoud: bestaande C1/C2/C3-render-helpers, ongewijzigd
//   - statusregel (fase B): fasen "wacht op jouw notificatie… Ns" →
//     "notificatie ontvangen, ID gelezen" → "controle-raadpleging
//     gestart" → resultaat
//   - foutstate-blokken (fase B AC-B3/B5): 'verlopen' + RAADPLEGING_MISLUKT
//   - voet: '‹ Reisstap N-1' + eventueel 'Volgende: reisstap N+1 →'
//     (AC-A14: verschijnt pas na een geslaagde reisstap, expliciete klik)
// ═══════════════════════════════════════════════════════════════════

/**
 * ITEM-0153 fase A AC-A7 — bepaal het context-label bovenaan het paneel
 * op basis van positie + staptype + wacht-toestand.
 * PURE functie zonder DOM.
 */
function _stapPaneelContextLabel(positie, situatie, wachtOpLeverancier, resultaat) {
  if (!situatie) return '';
  if (positie === 'afgerond' && resultaat && resultaat.status === 'overgeslagen') return 'Overgeslagen';
  const staptype = situatie.staptype;
  if (positie === 'afgerond') {
    return staptype === 'ontvangend' ? 'Sandbox heeft genotificeerd' : 'Jij hebt geregistreerd';
  }
  if (positie === 'actief') {
    if (staptype === 'ontvangend') return 'Sandbox notificeert';
    if (wachtOpLeverancier === true) return 'Nu jij';
    return 'Sandbox raadpleegt';
  }
  return 'Vergrendeld';
}

/**
 * ITEM-0153 fase B AC-B1/B2 — render de statusregel voor een bronhouder-
 * reisstap. Vier fasen (wachten/ontvangen/gestart/resultaat). Bij fase
 * 'wachten' toont hij een oplopende secondenteller (data-attribuut zodat
 * de bind-handler hem elke seconde kan bijwerken).
 *
 * AC-B1 negatief bewijs: er wordt GEEN <button> of <input type="submit">
 * met "start controle"/"check nu" gerenderd. De helper produceert alleen
 * tekst + spinner-icoon.
 *
 * @param {string} fase — 'wachten'|'ontvangen'|'gestart'|'resultaat'|''
 * @param {object|null} situatie
 * @param {number} secondenGewacht — clientside teller
 * @returns {string} HTML-fragment (leeg wanneer fase === '')
 */
function _renderStatusregel(fase, situatie, secondenGewacht) {
  if (fase === '') return '';
  const eventLabel = situatie && situatie.flowId
    ? flowLabel(situatie.flowId)
    : '';
  let inhoud;
  if (fase === 'wachten') {
    const sec = Number.isInteger(secondenGewacht) ? secondenGewacht : 0;
    const eventFragment = eventLabel ? ` "${escapeHtml(eventLabel)}"` : '';
    inhoud = `<span class="kr-statusregel-spinner" aria-hidden="true"></span>`
      + `<span>wacht op jouw notificatie${eventFragment}… `
      + `<span class="kr-statusregel-sec" data-statusregel-sec>${sec}</span>s</span>`;
  } else if (fase === 'ontvangen') {
    inhoud = `<span>✓ notificatie ontvangen, ID gelezen</span>`;
  } else if (fase === 'gestart') {
    inhoud = `<span>→ controle-raadpleging gestart</span>`;
  } else {
    inhoud = `<span>eindresultaat</span>`;
  }
  return `<div class="kr-statusregel" data-statusregel-fase="${escapeHtml(fase)}" aria-live="polite">${inhoud}</div>`;
}

/**
 * ITEM-0153 fase B AC-B3 — foutstate voor sessie-verlopen. Toont een
 * beschrijvende tekst + "Opnieuw proberen" + koppelinstructies-link.
 */
function _renderVerlopenFoutstate() {
  return `
    <div class="kr-foutstate kr-foutstate-verlopen" role="alert">
      <div class="kr-foutstate-icoon" aria-hidden="true">⌛</div>
      <div class="kr-foutstate-inhoud">
        <div class="kr-foutstate-titel">Sessie verlopen, de sandbox heeft langer gewacht dan toegestaan</div>
        <p class="kr-foutstate-uitleg">
          De sandbox houdt een sessie 4 uur open. Binnen dat venster kwam er
          geen notificatie binnen op het geregistreerde endpoint.
        </p>
        <div class="kr-foutstate-acties">
          <button type="button" class="btn btn-primary btn-sm" data-actie="verlopen-herstart">
            Opnieuw proberen
          </button>
          <a class="btn btn-outline btn-sm" href="#" onclick="navigeer('software-aansluiten');return false;">
            Controleer koppelinstructies (stap 1)
          </a>
        </div>
      </div>
    </div>
  `;
}

/**
 * ITEM-0153 fase B AC-B5 — foutstate voor RAADPLEGING_MISLUKT. Toont
 * letterlijke foutinformatie uit stap2 (statuscode + foutmelding) plus
 * "Opnieuw proberen" + koppelinstructies-link. GEEN nieuwe snapshot-
 * velden — leest uitsluitend bestaande stap2.httpStatus + stap2.reden.
 *
 * Visueel onderscheiden van sessie-verlopen (AC-B3) én van een inhoudelijk
 * afgekeurd eindoordeel (kr-eindoordeel-fail).
 */
function _renderRaadplegingFoutstate(runnerRecord) {
  if (!runnerRecord) return '';
  const stappen = Array.isArray(runnerRecord.stappen) ? runnerRecord.stappen : [];
  const stap2 = stappen[1] || null;
  if (!stap2 || stap2.status !== 'raadpleging_mislukt') return '';
  const httpStatus = (stap2.httpStatus != null) ? String(stap2.httpStatus) : '—';
  const reden = typeof stap2.reden === 'string' ? stap2.reden : (typeof stap2.error === 'string' ? stap2.error : '');
  // ITEM-0155 fase A AC 5 — knoptekst "Ververs de status" (was "Opnieuw
  // proberen") + nieuwe toelichting (letterlijk uit AC 5): het notificeren
  // is het startsein. De HTTP-status/foutmelding-sectie en de
  // koppelinstructies-link blijven ongewijzigd.
  return `
    <div class="kr-foutstate kr-foutstate-raadpleging" role="alert">
      <div class="kr-foutstate-icoon" aria-hidden="true">✗</div>
      <div class="kr-foutstate-inhoud">
        <div class="kr-foutstate-titel">Controle-raadpleging mislukt</div>
        <p class="kr-foutstate-uitleg">
          Ververs de status om de actuele stand te zien. De sandbox
          controleert pas opnieuw zodra jouw software opnieuw notificeert
          (de notificatie is het startsein).
        </p>
        <dl class="kr-foutstate-details">
          <dt>HTTP-status</dt><dd><code>${escapeHtml(httpStatus)}</code></dd>
          <dt>Foutmelding</dt><dd>${reden ? escapeHtml(reden) : '<span class="text-muted">geen aanvullende reden gerapporteerd</span>'}</dd>
        </dl>
        <div class="kr-foutstate-acties">
          <button type="button" class="btn btn-primary btn-sm" data-actie="raadpleging-herstart">
            Ververs de status
          </button>
          <a class="btn btn-outline btn-sm" href="#" onclick="navigeer('software-aansluiten');return false;">
            Controleer koppelinstructies (stap 1)
          </a>
        </div>
      </div>
    </div>
  `;
}

/**
 * ITEM-0153 fase A AC-A7 — hoofd-renderer voor het stap-paneel. Toont
 * ÉÉN reisstap uit de reis. Vervangt de multi-situatie tijdlijn in het
 * nieuwe lean-samenhang-ontwerp.
 *
 * Gebruikt de bestaande C1/C2/C3-content-helpers ongewijzigd:
 *   - renderVeldTabel (actief-wachtend bronhouder)
 *   - _renderDetailOntvangend / _renderDetailBronhouder (afgeronde reisstap)
 *
 * @param {object|null} catalogusEntry
 * @param {object|null} snapshot
 * @param {boolean} wachtOpLeverancier
 */
function renderStapPaneel(catalogusEntry, snapshot, wachtOpLeverancier) {
  const el = $('kr-tijdlijn'); // hergebruik van bestaande container-id
  if (!el) return;
  const situaties = catalogusEntry ? catalogusEntry.situaties : [];
  if (!Array.isArray(situaties) || situaties.length === 0) {
    el.innerHTML = '';
    return;
  }
  const totaal = situaties.length;
  const cursor = snapshot ? snapshot.cursor : 0;
  // AC-A5/A14: gebruik state.actieveReisstapIndex; default = cursor bij
  // eerste render. Poll-updates raken deze niet aan (geen auto-navigatie).
  let idx = state.actieveReisstapIndex;
  if (!Number.isInteger(idx) || idx < 0 || idx >= totaal) {
    idx = Math.min(Math.max(cursor, 0), totaal - 1);
  }
  const sit = situaties[idx];
  const positie = idx < cursor ? 'afgerond' : (idx === cursor ? 'actief' : 'toekomst');
  const resultaten = (snapshot && Array.isArray(snapshot.resultaten)) ? snapshot.resultaten : [];
  const resultaat = resultaten.find((r) => r && r.situatieIndex === idx) || null;
  const runnerRecord = resultaat ? resultaat.runnerRecord : null;

  // Paneel-kop: teller + context-label + naam
  const contextLabel = _stapPaneelContextLabel(positie, sit, wachtOpLeverancier === true, resultaat);
  const paneelTeller = `Reisstap ${idx + 1} van ${totaal} · ${contextLabel}`;
  const naam = flowLabel(sit.flowId) || sit.flowId || '';

  // Instructie (h4). Voor bronhouder-actief-wachtend: registreer-instructie;
  // ontvangend: sandbox notificeert; anders: naam als titel.
  let instructie = naam;
  if (positie === 'actief' && sit.staptype === 'bronhouder' && wachtOpLeverancier === true) {
    instructie = `Registreer het record en laat jouw software de notificatie "${escapeHtml(naam)}" versturen`;
  } else if (positie === 'actief' && sit.staptype === 'informerend') {
    instructie = `Informerende notificatie: ${escapeHtml(naam)}`;
  }

  // Inhoud opbouwen: verschillende weergaven per detailBlok-categorie
  let inhoud = '';
  const detailBlok = detailBlokVoorSituatie(positie, runnerRecord, sit.staptype);
  if (positie === 'afgerond' && resultaat && resultaat.status === 'overgeslagen') {
    inhoud = `<div class="kr-slot-uitleg">${escapeHtml(overgeslagenUitleg(resultaat))}</div>`;
  } else if (detailBlok === 'C3-veldtabel') {
    inhoud = renderVeldTabel({
      flowId: sit.flowId,
      informerend: false,
      fixtureWaarden: sit.fixtureWaarden,
    });
  } else if (detailBlok === 'C3-informerend') {
    inhoud = renderVeldTabel({ flowId: sit.flowId, informerend: true });
  } else if (detailBlok === 'C1C2-ontvangend') {
    inhoud = _renderDetailOntvangend(runnerRecord);
  } else if (detailBlok === 'C1C2-bronhouder') {
    inhoud = _renderDetailBronhouder(runnerRecord, sit);
  } else if (positie === 'toekomst') {
    // Slot: vergrendelde reisstap read-only benaderd → toon uitleg zonder
    // interactie (niet-gebruikelijk: klik op slot in de strip triggert
    // hint, niet paneel-wissel).
    inhoud = `<div class="kr-slot-uitleg">Deze reisstap wordt beschikbaar zodra de vorige is afgerond.</div>`;
  }

  // Fase B AC-B1/B2 — statusregel voor bronhouder-reisstappen. Alleen bij
  // actief + niet-terminaal (bij afgerond volstaat de inhoud zelf).
  let statusregelHtml = '';
  if (positie === 'actief' && (sit.staptype === 'bronhouder' || sit.staptype === 'informerend')) {
    const fase = statusregelFaseAfleiding(snapshot, sit, resultaat);
    // Alleen 'wachten' krijgt de seconden-teller; overige fasen tonen
    // een statische tekst.
    const nu = Date.now();
    const startedAt = (snapshot && Number.isFinite(snapshot.startedAt)) ? snapshot.startedAt : nu;
    const secondenGewacht = Math.max(0, Math.floor((nu - startedAt) / 1000));
    statusregelHtml = _renderStatusregel(fase, sit, secondenGewacht);
  }

  // Fase B AC-B3/B5 — foutstate-blokken.
  let foutstateHtml = '';
  if (snapshot && snapshot.status === 'verlopen') {
    foutstateHtml = _renderVerlopenFoutstate();
  } else if (runnerRecord && runnerRecord.eindoordeel === 'AFGEKEURD') {
    // Alleen tonen wanneer stap2.status === 'raadpleging_mislukt' (dat is
    // het RAADPLEGING_MISLUKT-pad; content-checks maken keuze).
    foutstateHtml = _renderRaadplegingFoutstate(runnerRecord);
  }

  // ITEM-0217 — mismatch-chip: sluit renderMismatchChip aan op het
  // renderpad. bufferMismatch wordt door de runner gezet zodra de per-AGB
  // FIFO-buffer een entry heeft met een eventType != verwachteTrigger
  // (reis-runner.js r310); de runner wist hem bij een match (r323). We
  // renderen de chip ALLEEN op de actieve stap (positie === 'actief').
  // In de praktijk is bufferMismatch bij een afgeronde stap altijd null,
  // maar de expliciete conditie beschermt tegen navigatie- of poll-race
  // edge-cases waarbij een stale snapshot alsnog een bufferMismatch draagt.
  let mismatchChipHtml = '';
  if (positie === 'actief' && snapshot && snapshot.bufferMismatch) {
    mismatchChipHtml = renderMismatchChip(snapshot.bufferMismatch);
  }

  // Fase A AC-B4: eindresultaat-blok (samenvatting inline in paneel) —
  // alleen bij afgerond, met binnenkomst-animatie. Details staan al in
  // 'inhoud' (via _renderDetailOntvangend/bronhouder); hier voegen we
  // een korte kop-samenvatting toe wanneer er een resultaat is.
  let eindresultaatKop = '';
  if (positie === 'afgerond' && runnerRecord && typeof runnerRecord.eindoordeel === 'string') {
    const eind = runnerRecord.eindoordeel;
    const klasse = eind === 'GESLAAGD' ? 'kr-eindresultaat-ok' : 'kr-eindresultaat-fail';
    const icoon  = eind === 'GESLAAGD' ? '✓' : '⚠';
    // ITEM-0147 Fase C AC 16 — expliciet label voor INHOUD_OVERTREDEN
    // ("Reisstap inhoud overtreden") zodat de leverancier direct het
    // onderscheid ziet met een technisch afgekeurde reisstap.
    let label;
    if (eind === 'GESLAAGD')           label = 'Reisstap geslaagd';
    else if (eind === 'AFGEKEURD')     label = 'Reisstap afgekeurd';
    else if (eind === 'INHOUD_OVERTREDEN') label = 'Reisstap inhoud overtreden';
    else                                label = 'Reisstap voltooid';
    eindresultaatKop = `<div class="kr-eindresultaat kr-eindresultaat-fade ${klasse}" role="status">`
      + `<span class="kr-eindresultaat-icoon" aria-hidden="true">${icoon}</span>`
      + `<span class="kr-eindresultaat-tekst">${escapeHtml(label)}</span>`
      + `</div>`;
  }

  // Paneel-voet (AC-A7 d): vorige links + "Volgende ›" rechts na geslaagde reisstap
  const heeftVorige = idx > 0;
  const heeftVolgende = idx < totaal - 1;
  // AC-A14: 'Volgende' verschijnt alleen na een geslaagde reisstap
  // (positie 'afgerond' → idx < cursor → volgende reisstap ontgrendeld).
  const toonVolgendeKnop = heeftVolgende && positie === 'afgerond';
  const vorigeNaam = heeftVorige ? (flowLabel(situaties[idx - 1].flowId) || situaties[idx - 1].flowId || '') : '';
  const volgendeNaam = heeftVolgende ? (flowLabel(situaties[idx + 1].flowId) || situaties[idx + 1].flowId || '') : '';
  const voetLinks = heeftVorige
    ? `<button type="button" class="btn btn-outline btn-sm" data-paneel-nav="vorige">‹ Reisstap ${idx} · ${escapeHtml(vorigeNaam)}</button>`
    : `<span class="text-muted" style="font-size:.78rem">Eerste reisstap</span>`;
  const voetRechts = toonVolgendeKnop
    ? `<button type="button" class="btn btn-primary btn-sm" data-paneel-nav="volgende">Volgende: reisstap ${idx + 2} · ${escapeHtml(volgendeNaam)} →</button>`
    : (heeftVolgende
        ? `<span class="text-muted" style="font-size:.78rem">Volgende reisstap ontgrendelt na afronding.</span>`
        : `<span class="text-muted" style="font-size:.78rem">Laatste reisstap</span>`);

  el.innerHTML = `
    <div class="stappaneel" data-reisstap-index="${idx}">
      <div class="stappaneel-kop">
        <span class="stappaneel-teller">${escapeHtml(paneelTeller)}</span>
      </div>
      <h4 class="stappaneel-instructie">${escapeHtml(naam)}</h4>
      ${positie === 'actief' && sit.staptype === 'bronhouder' && wachtOpLeverancier
        ? `<p class="stappaneel-uitleg">Registreer in jouw systeem het record en laat jouw software de notificatie versturen. Die notificatie is het startsein.</p>`
        : ''}
      ${eindresultaatKop}
      ${statusregelHtml}
      ${foutstateHtml}
      ${mismatchChipHtml}
      <div class="stappaneel-inhoud">${inhoud}</div>
      <div class="stappaneel-voet">
        <div class="stappaneel-voet-links">${voetLinks}</div>
        <div class="stappaneel-voet-rechts">${voetRechts}</div>
      </div>
    </div>
  `;
}

/**
 * ITEM-0110 — na de herbouw is het losse detail-paneel niet langer de
 * primaire detail-container voor de tijdlijn. Details renderen inline
 * binnen het stap-paneel (`renderStapPaneel`). Deze functie houdt het
 * bestaande element leeg en verborgen zodat er nooit een dubbele render
 * (paneel-inline + los paneel) ontstaat.
 *
 * De DOM-node blijft bestaan voor backward-compat (nog niet-gemigreerde
 * bindings, en om AC-10 expliciet te verifiëren: display === 'none').
 * Voorheen was dit de C1/C2/C3-container; die logica is nu inline via
 * `renderStapPaneel` + `_renderDeelstapDetail`.
 */
function renderDetailPaneel(catalogusEntry, snapshot) {
  const el = $('kr-detail-paneel');
  if (!el) return;
  el.innerHTML = '';
  el.style.display = 'none';
}

// Detail voor afgeronde ontvangend-situatie: C1 (payload + ackStatus) +
// C2 (per raadpleeg-stap).
function _renderDetailOntvangend(runnerRecord) {
  if (!runnerRecord) {
    return `<div class="kr-detail-onbekend">Geen runner-record beschikbaar.</div>`;
  }
  const payload = runnerRecord.ackDetail ? runnerRecord.ackDetail.request : null;
  const ackTekst = ackStatusLabel(runnerRecord.ackStatus);
  // ITEM-0140 fase 3a — ackDetail als transparantieStap zodat het
  // notificatie-blok endpoint + ack-status + trace toont (AC-6).
  const c1 = renderNotificatieBlok({ payload, ackTekst, transparantieStap: runnerRecord.ackDetail || null });
  const stappen = Array.isArray(runnerRecord.stappen) ? runnerRecord.stappen : [];
  const c2 = stappen.map((s) => renderRaadpleegBlok(s)).join('');
  return c1 + c2;
}

// Detail voor afgeronde bronhouder-situatie: C1 uit ontvangen payload +
// C2 op basis van de bronhouder-runner (stappen[1] = raadpleging,
// stappen[2] = response-toets). AFGEKEURD → toon errors[] als
// genummerde lijst; GESLAAGD → "Alle velden conform spec".
function _renderDetailBronhouder(runnerRecord, situatie) {
  if (!runnerRecord) {
    return `<div class="kr-detail-onbekend">Geen runner-record beschikbaar.</div>`;
  }
  const stappen = Array.isArray(runnerRecord.stappen) ? runnerRecord.stappen : [];
  const stap1 = stappen[0] || null;
  const payload = stap1 ? stap1.ontvangenPayload : null;
  const ackTekst = ackStatusLabel(runnerRecord.eindoordeel);
  // ITEM-0140 fase 3a — stap1 als transparantieStap. Bronhouder-runner
  // heeft daar `viaBronhouderOntvanger:true` + `opvangEndpoint` +
  // `inboundTraceId` op gezet (AC-1) — de renderer kiest via de
  // orthogonale discriminator de "Direct — geen PEP-tussenkomst"-tak
  // (AC-5).
  const c1 = renderNotificatieBlok({ payload, ackTekst, transparantieStap: stap1 });
  const c2 = _renderBronhouderRaadpleegBlok(runnerRecord);
  return c1 + c2;
}

// ITEM-0110 — pure helper voor de bronhouder-raadpleeg-detail-blok (stap2 +
// stap3-errors). Uitgefactoreerd zodat het inline deelstap-detail alleen dit
// blok kan tonen (zonder de C1 notificatie-blok ervoor). Wordt hergebruikt
// door _renderDetailBronhouder en _renderDeelstapDetail.
//
// ITEM-0137 fase 1 — transparantie-sectie toegevoegd bovenaan het blok.
// Toont werkelijk endpoint-adres, adresboek-record, HTTP-status en een
// datagestuurd route-label. Het label leest `stap2.viaPep`/`stap2.tokenMeta`
// en is dus NIET gehardcodeerd op "bronhouder-stap" — een toekomstige
// PEP-gemedieerde variant hoeft alleen die twee velden anders te zetten.
function _renderBronhouderRaadpleegBlok(runnerRecord) {
  const stappen = Array.isArray(runnerRecord.stappen) ? runnerRecord.stappen : [];
  const stap2 = stappen[1] || null;
  const stap3 = stappen[2] || null;
  const transparantieBlok = _renderBronhouderTransparantie(stap2);
  const queryBlok = stap2
    ? `
      <div class="kr-detail-tweekolom">
        <div>
          <div class="kr-detail-label">QueryTemplate</div>
          ${_jsonBlok(stap2.queryTemplate, 'Geen query-template opgeslagen.')}
          <div class="kr-detail-label">Variabelen</div>
          ${_jsonBlok(stap2.variables, 'Geen variabelen opgeslagen.')}
        </div>
        <div>
          <div class="kr-detail-label">Response (leverancier-LR)</div>
          ${_jsonBlok(stap2.responseBody, 'Geen response ontvangen.')}
        </div>
      </div>
    `
    : `<div class="kr-detail-onbekend">Geen raadpleging uitgevoerd (informerend of afgebroken).</div>`;

  const errors = stap3 && Array.isArray(stap3.errors) ? stap3.errors : [];
  let verschilSectie = '';
  if (runnerRecord.eindoordeel === 'GESLAAGD') {
    verschilSectie = `<div class="kr-detail-verschil-ok">Alle velden conform spec.</div>`;
  } else if (runnerRecord.eindoordeel === 'AFGEKEURD') {
    if (errors.length === 0) {
      verschilSectie = `<div class="kr-detail-verschil-fail">Afgekeurd zonder specifieke veld-fouten.</div>`;
    } else {
      verschilSectie = `
        <div class="kr-detail-verschil-fail">Afwijkingen (${errors.length}):</div>
        <ol class="kr-detail-errors">
          ${errors.map((e) => `<li>${escapeHtml(String(e))}</li>`).join('')}
        </ol>
      `;
    }
  } else if (runnerRecord.eindoordeel === 'INHOUD_OVERTREDEN') {
    // ITEM-0147 Fase C AC 11 — bij inhoudelijke overtreding vervangt de
    // regeltoetsings-sectie het traditionele verschil-blok; vorm/
    // correlatie waren immers wél geldig. De regel-lijst-render staat
    // hieronder als aparte sectie zodat de layout consistent blijft.
    verschilSectie = `<div class="kr-detail-verschil-fail">De inhoud van het record overtreedt één of meer gegevensregels. Zie Regeltoetsing hieronder.</div>`;
  }

  // ITEM-0147 Fase C AC 11/12/13 — regeltoetsings-sectie in stap-paneel.
  // Toont per getoetste regel de regelcode + uitkomst-badge; bij
  // 'overtreden' de canonieke uitleg. Regels met 'niet-toetsbaar-op-dit-
  // antwoord' worden NIET getoond (data blijft op stap3.regelToetsing).
  const regeltoetsingSectie = _renderRegeltoetsingBlok(stap3);

  return `
    <div class="kr-detail-blok">
      <div class="kr-detail-titel">Raadpleging leverancier-LR${stap2 && stap2.queryId ? ' · ' + escapeHtml(stap2.queryId) : ''}</div>
      <div class="kr-detail-uitleg">
        Nadat uw systeem de notificatie heeft verstuurd, raadpleegt de
        sandbox uw leveringsregister met de opgegeven query. De response
        wordt getoetst tegen de spec-veldset en op record-correlatie.
      </div>
      ${transparantieBlok}
      ${queryBlok}
      ${verschilSectie}
      ${regeltoetsingSectie}
    </div>
  `;
}

// ITEM-0147 Fase C AC 11-15 — render de regeltoetsings-sectie voor het
// stap-paneel. Werkt op één stap-record (typisch stap3). Filter
// 'niet-toetsbaar-op-dit-antwoord' uit; aggregeer LRG0014-sub-entries
// per regelcode. Bij ontbrekend/undefined regelToetsing → lege string
// (AC 15 backward-compat: geen crash, geen aspirationele tekst).
function _renderRegeltoetsingBlok(stap) {
  if (!stap || !stap.regelToetsing) return '';
  const arr = Array.isArray(stap.regelToetsing.getoetst) ? stap.regelToetsing.getoetst : [];
  if (arr.length === 0) return '';
  const rangorde = { 'overtreden': 3, 'conform': 1 };
  const perCode = new Map();
  for (const g of arr) {
    if (!g || !g.regelcode) continue;
    if (g.uitkomst === 'niet-toetsbaar-op-dit-antwoord') continue; // AC 11 filter
    const rangCurr = rangorde[g.uitkomst] || 0;
    const cur = perCode.get(g.regelcode);
    if (!cur || (rangorde[cur.uitkomst] || 0) < rangCurr) {
      perCode.set(g.regelcode, {
        regelcode: g.regelcode,
        uitkomst:  g.uitkomst,
        ...(g.uitleg ? { uitleg: g.uitleg } : {}),
      });
    }
  }
  const rijen = Array.from(perCode.values()).sort((a, b) => {
    const ra = a.uitkomst === 'overtreden' ? 0 : 1;
    const rb = b.uitkomst === 'overtreden' ? 0 : 1;
    if (ra !== rb) return ra - rb;
    return a.regelcode.localeCompare(b.regelcode);
  });
  if (rijen.length === 0) return '';
  const items = rijen.map((r) => {
    const badge = r.uitkomst === 'overtreden'
      ? `<span class="kr-regeltoets-badge overtreden">overtreden</span>`
      : `<span class="kr-regeltoets-badge conform">conform</span>`;
    const uitleg = r.uitkomst === 'overtreden' && r.uitleg
      ? `<span class="kr-regeltoets-uitleg">${escapeHtml(r.uitleg)}</span>`
      : '';
    return `
      <li class="kr-regeltoets-item">
        <code class="kr-regeltoets-code">${escapeHtml(r.regelcode)}</code>
        ${badge}
        ${uitleg}
      </li>
    `;
  }).join('');
  return `
    <div class="kr-detail-regeltoets" data-regeltoetsing>
      <div class="kr-detail-label">Regeltoetsing</div>
      <ul class="kr-regeltoets-lijst">${items}</ul>
    </div>
  `;
}

// ITEM-0137 fase 1 — transparantie-sectie voor het bronhouder-blok. Puur op
// stap2-gegevens. Fallback "endpoint niet beschikbaar" wanneer de sandbox-
// runner nog niet zo ver was of een historisch stap-record de nieuwe
// velden niet bevat (borgt de bestaande ITEM-0136 AC-6 helper-test).
//
// Route-label is DATAGESTUURD via `_transparantieRouteLabel`; NOOIT
// gehardcodeerd op "bronhouder". Zie ook `_renderAfnemerTransparantie` /
// `_renderOpvangTransparantie` in fase 2/3 die dezelfde label-helper gebruiken.
function _renderBronhouderTransparantie(stap2) {
  if (!stap2) {
    return `
      <div class="kr-detail-transparantie">
        <div class="kr-detail-label">Endpoint</div>
        <div class="kr-detail-onbekend">endpoint niet beschikbaar</div>
      </div>
    `;
  }
  const endpoint = stap2.leverancierEndpoint || null;
  const gegevensdienstId = stap2.gegevensdienstId || null;
  const httpStatus = (stap2.httpStatus != null) ? String(stap2.httpStatus) : 'geen HTTP-response ontvangen';
  const label = _transparantieRouteLabel(stap2);
  const tokenSectie = _transparantieTokenSectie(stap2.tokenMeta);
  const foutRegel = (stap2.reden || stap2.error)
    ? `<div><span class="kr-detail-label">Reden:</span> ${escapeHtml(String(stap2.reden || stap2.error))}</div>`
    : '';
  return `
    <div class="kr-detail-transparantie">
      <div><span class="kr-detail-label">Endpoint:</span> ${endpoint ? escapeHtml(endpoint) : '<span class="kr-detail-onbekend">endpoint niet beschikbaar</span>'}</div>
      <div><span class="kr-detail-label">Adresboek-record:</span> ${gegevensdienstId ? escapeHtml(gegevensdienstId) : '<span class="kr-detail-onbekend">niet beschikbaar</span>'}</div>
      <div><span class="kr-detail-label">Route:</span> ${escapeHtml(label)}</div>
      ${tokenSectie}
      <div><span class="kr-detail-label">HTTP-status:</span> ${escapeHtml(httpStatus)}</div>
      ${foutRegel}
    </div>
  `;
}

// ITEM-0137 — datagestuurd route-label. Leest UITSLUITEND `viaPep` +
// `tokenMeta` op het bron-object; NOOIT het staptype of de flow-id. Zo
// bewijst een injectie-test (AC-12) dat het label niet gehardcodeerd is
// op spoortype.
function _transparantieRouteLabel(bron) {
  if (!bron) return 'Route onbekend';
  if (bron.viaPep === true) {
    return bron.tokenMeta != null
      ? 'Via PEP, met token'
      : 'Via PEP, token vereist';
  }
  // viaPep falsy én tokenMeta null → directe call
  if (bron.tokenMeta == null) {
    return 'Directe call (geen PEP, geen token)';
  }
  // Overige combinaties: neutraal beschrijvend, geen aanname.
  return 'Directe call, met token';
}

// ITEM-0137 — token-identificerende claims (sub, scope, audience). NOOIT
// de volledige token-string. Onbekende sleutels (bv. `_rawToken`) worden
// bewust NIET gerenderd — dat borgt AC-10 (negatief bewijs).
function _transparantieTokenSectie(tokenMeta) {
  if (tokenMeta == null || typeof tokenMeta !== 'object') return '';
  const claims = [];
  if (tokenMeta.sub)      claims.push(`<div><span class="kr-detail-label">Token · sub:</span> <code>${escapeHtml(String(tokenMeta.sub))}</code></div>`);
  if (tokenMeta.scope)    claims.push(`<div><span class="kr-detail-label">Token · scope:</span> <code>${escapeHtml(String(tokenMeta.scope))}</code></div>`);
  if (tokenMeta.audience) claims.push(`<div><span class="kr-detail-label">Token · audience:</span> <code>${escapeHtml(String(tokenMeta.audience))}</code></div>`);
  return claims.join('');
}

/**
 * Render scherm D onder scherm B wanneer de reis terminale status
 * `voltooid` heeft.
 */
function renderSchermD(catalogusEntry, snapshot) {
  const el = $('kr-eindoordeel');
  if (!el) return;
  const situaties = catalogusEntry ? catalogusEntry.situaties : [];
  const html = renderEindoordeel(snapshot, situaties);
  // ITEM-0153 fase C AC-C4 — vervolgcasus-blok appenden bij voltooide
  // reis. Datagestuurd: catalogusEntry.vervolgCasusCode (kan null zijn).
  const vervolgHtml = (snapshot && snapshot.status === 'voltooid')
    ? _renderVervolgblokHtml(catalogusEntry)
    : '';
  if (!html && !vervolgHtml) {
    el.innerHTML = '';
    el.style.display = 'none';
    return;
  }
  el.style.display = '';
  el.innerHTML = (html || '') + (vervolgHtml || '');
  // ITEM-0141 4e AC-24 — éénmalige "geslaagd"-transitie. Zet de
  // fade-klasse alleen wanneer we NIET al eerder in deze reis in
  // allesOk-toestand zaten. `applyEindoordeelTransitie` bewaakt de
  // idempotentie via een module-scope Set op sessie-sleutel.
  applyEindoordeelTransitie(el, snapshot);
  // Bind download-knop (idempotent — nieuwe innerHTML → nieuwe knop).
  // ITEM-0106 — geef catalogusEntry.situaties door voor het HTML-rapport.
  const knop = $('kr-download-rapport');
  if (knop) {
    knop.addEventListener('click', () => downloadRapport(snapshot, situaties));
  }
  // ITEM-0153 fase C AC-C4 — vervolgcasus-navigatie: klik op de knop
  // navigeert naar scherm A van die casus. Voor "bekijk casuïstiek"-link
  // volgt de browser gewoon de href.
  const vervolgKnop = el.querySelector('button[data-vervolgcasus]');
  if (vervolgKnop) {
    vervolgKnop.addEventListener('click', () => {
      const code = vervolgKnop.dataset.vervolgcasus;
      // Zet de reis-catalogus in de state naar de vervolgcasus door de
      // huidige reis te sluiten en de nieuwe casus in te laden.
      const entry = state.catalogus.find((r) => r.fixtureRef === code);
      if (entry) {
        state.gekozen = entry;
        state.actieveReis = null;
        state.actieveReisstapIndex = null;
        state.scherm = 'A';
        renderCatalogusLijst();
        renderInfoPanel();
        renderStartKnop();
        const schA = $('kr-scherm-a');
        const schB = $('kr-scherm-b');
        if (schA) schA.style.display = '';
        if (schB) schB.style.display = 'none';
      }
    });
  }
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0141 4e AC-24 — éénmalige eindoordeel-transitie
// ───────────────────────────────────────────────────────────────────
// De CSS-klasse `.kr-transitie-fade` wordt slechts éénmalig per sessie
// toegevoegd aan het eindoordeel-blok wanneer allesOk voor het eerst
// wahr wordt. Bij elke volgende poll (`renderSchermD` wordt onder de
// 3-seconden-poll opnieuw aangeroepen) blijft de klasse gezet maar
// wordt NIET opnieuw toegevoegd. Idempotentie-guard: een module-Set
// die per (leveranciersAgb, startedAt) onthoudt of we de transitie al
// hebben toegepast.
//
// De motion-guard (@media prefers-reduced-motion) staat in de CSS —
// gebruikers met reduced-motion-voorkeur krijgen de klasse wél, maar
// geen visuele animatie (AC-24). De klasse-idempotentie is orthogonaal
// aan de motion-guard.
// ═══════════════════════════════════════════════════════════════════
const _eindoordeelTransitieToegepast = new Set();

function _reisSessieSleutel(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return null;
  const agb = snapshot.leveranciersAgb || '';
  const t   = snapshot.startedAt || '';
  return `${agb}|${t}`;
}

function applyEindoordeelTransitie(el, snapshot) {
  if (!el || typeof el.querySelector !== 'function') return;
  const okEl = el.querySelector('.kr-eindoordeel-ok');
  if (!okEl) return; // niet allesOk (fail-eindoordeel) — geen animatie
  const sleutel = _reisSessieSleutel(snapshot);
  if (sleutel === null) return;
  if (_eindoordeelTransitieToegepast.has(sleutel)) return; // AC-24 idempotent
  _eindoordeelTransitieToegepast.add(sleutel);
  // classList.add is idempotent op DOM-niveau (dubbele klasse-toevoeging
  // is een no-op), maar we bewaken hier extra op sessie-sleutel zodat
  // een re-render na poll de animatie NIET herstart.
  okEl.classList.add('kr-transitie-fade');
}

/**
 * Genereer een leesbaar HTML-rapport en start een browser-download.
 * ITEM-0106 — voorheen was dit een JSON-dump die juist de details stript.
 * Nu een leesbaar HTML-bestand met per situatie: uitslag (geslaagd /
 * afgekeurd / neutraal / niet ontvangen), reden bij afkeuring, en de
 * verschillenanalyse uit `runnerRecord.stappen[].verschil[]`/`.reden`/
 * `.fout`/`.errors[]`. Bestandsnaam `reis-<casustype>-<YYYY-MM-DD>.html`.
 *
 * @param {object} snapshot   — sessie-snapshot of historie-record
 * @param {object[]} situaties — catalogusEntry.situaties[] (voor volgorde
 *   + flowLabel); fallback: afgeleid uit resultaten.
 */
function downloadRapport(snapshot, situaties) {
  if (!snapshot) return;
  // ITEM-0149 fase C AC-C3 — bestandsnaam gebruikt de bare casus-code
  // (fixtureRef, bijv. '01A'/'03A') in plaats van het interne
  // casustype ('A'/'C'). fixtureRef is in het reis-record en/of de
  // sessie-snapshot beschikbaar; fallback op casustype voor pre-fase-C
  // opgeslagen records.
  const id = snapshot.fixtureRef || snapshot.casustype;
  const bestandsnaam = _bestandsnaamRapport(id, new Date());
  const html = _rapportHtml(snapshot, situaties || []);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = bestandsnaam;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

function _bestandsnaamRapport(id, datum) {
  // ITEM-0149 fase C AC-C3 — `id` is voortaan bij voorkeur de bare
  // casus-code (`fixtureRef` uit de catalogus, bv. '01A'/'03A').
  // Signature blijft `(id, datum)` (backward-compat): een aanroep met
  // een interne casustype-letter ('A', 'C') werkt nog steeds en levert
  // dan een oude-stijl-naam. Aanroepers na fase C geven fixtureRef.
  const d = datum instanceof Date ? datum : new Date();
  const jaar  = d.getFullYear();
  const maand = String(d.getMonth() + 1).padStart(2, '0');
  const dag   = String(d.getDate()).padStart(2, '0');
  // ITEM-0106 — .html i.p.v. .json (leesbaar rapport).
  return `reis-${id || 'onbekend'}-${jaar}-${maand}-${dag}.html`;
}

/**
 * ITEM-0155 fase A AC 6/7/8/9/10/11 — leesbaar HTML-rapport per reisstap.
 *
 * Vervangt de holle ITEM-0106-samenvatting ("Alle stappen geslaagd." /
 * "Verwerk bovenstaande afwijkingen") door een gestructureerd rapport
 * conform mockup 7 frame m7c:
 *
 *   1. Casus-kop (tabel):
 *      - Casus (naam + kern)
 *      - Cliënt/rol (naam, BSN, aanbieder-AGB)
 *      - Gespeeld (datum + tijd)
 *      - Eindoordeel (badge + faal-locatie in reisstappen bij afgekeurd)
 *
 *   2. Per reisstap een stap-paneel:
 *      - reisstap-naam als sectie-kop (= kaart.titel uit
 *        groepeerSituatiesVoorKaarten, AC 7 — NIET de flowId-code)
 *      - technische duiding als subkop (welke raadpleging faalde)
 *      - Bij GESLAAGD: één feiten-alinea (wat er is gebeurd en gecheckt)
 *      - Bij AFGEKEURD: twee kolommen "Verwacht (feit)" / "Werkelijk
 *        (feit)" + "Toon het exacte verzoek (headers + curl)"-blok +
 *        amber "Duiding (waarschijnlijke oorzaak) + wat nu" +
 *        "Opnieuw testen"-knop met eerlijke herstart-toelichting.
 *      - Reisstappen die niet bereikt zijn tonen "niet uitgevoerd".
 *
 * Styling AC 9: geen border-lefts — border rondom in passende kleur.
 * AC 11: bevat GEEN zichtbare "Straks..."-tekst over regeltoetsing; wel
 * een uitgecommentarieerde placeholder als aanhaaknoop voor ITEM-0147.
 *
 * PURE FUNCTIE (input → string) zonder DOM-afhankelijkheid, geëxporteerd
 * via `_internal` voor unit-tests.
 *
 * @param {object} snapshot   — reis-record of sessie-snapshot
 * @param {object[]} situaties — catalogusEntry.situaties[]; leidend voor volgorde
 * @returns {string} volledig HTML-document
 */
function _rapportHtml(snapshot, situaties) {
  const s = snapshot || {};
  const resultaten = Array.isArray(s.resultaten) ? s.resultaten : [];
  // Volgorde: catalogus-situaties leidend; fallback op sortering
  // resultaten.situatieIndex zodat we altijd een rij per reisstap tonen.
  let situatieArr = Array.isArray(situaties) ? situaties.slice() : [];
  if (situatieArr.length === 0 && resultaten.length > 0) {
    const gesorteerd = resultaten
      .slice()
      .sort((a, b) => (a.situatieIndex || 0) - (b.situatieIndex || 0));
    situatieArr = gesorteerd.map((r) => ({ flowId: r.flowId, staptype: r.staptype }));
  }
  // AC 7 — kaart-groepering: één reisstap per kaart (S7 = één kaart).
  // De titel per kaart is de tegel-naam (kaart.titel), NIET de flowId.
  const kaarten = groepeerSituatiesVoorKaarten(situatieArr);
  const cursor = Number.isInteger(s.cursor) ? s.cursor : 0;

  // ── Casus-kop (AC 6): tabel met casus, cliënt/rol, gespeeld, eindoordeel ──
  const casusNaam = String(s.casusNaam || ('Casus ' + (s.casustype || '—')));
  const kern = s.kern || (s.catalogusEntry && s.catalogusEntry.kern) || '';
  // Cliënt / aanbieder-info uit catalogusEntry.display (mockup m7c: "De heer J.
  // de Groot (BSN 999922013) · gespeeld als Berkenbos (AGB 09090004)").
  const catalogusEntry = s.catalogusEntry || null;
  const client = catalogusEntry && catalogusEntry.display && catalogusEntry.display.client;
  const aanbieder = catalogusEntry && catalogusEntry.display && catalogusEntry.display.aanbieder;
  const clientTekst = client
    ? `${client.naam || ''}${client.bsn ? ` (BSN ${client.bsn})` : ''}`.trim()
    : '';
  const aanbiederTekst = aanbieder
    ? `${aanbieder.naam || ''}${aanbieder.agb ? ` (AGB ${aanbieder.agb})` : ''}`.trim()
    : (s.leveranciersAgb ? `AGB ${s.leveranciersAgb}` : '');
  const rolTekst = [clientTekst, aanbiederTekst && `gespeeld als ${aanbiederTekst}`]
    .filter(Boolean).join(' · ');
  const gespeeldTekst = _rapportGespeeldTekst(s.startedAt, s.eindedAt);
  // Eindoordeel: geslaagd of afgekeurd + faal-locatie in reisstappen.
  const samenv = eindoordeelSamenvatting(resultaten);
  const isGeslaagd = samenv.allesOk;
  const eindBadgeKl = isGeslaagd ? 'kr-r-badge-groen' : 'kr-r-badge-rood';
  const eindBadgeLbl = isGeslaagd ? 'geslaagd' : 'afgekeurd';
  // Faal-locatie: 1-based kaart-index met eerste fail. Bereken via kaarten.
  let faalReisstap = null;
  if (!isGeslaagd) {
    for (let k = 0; k < kaarten.length; k++) {
      const kaart = kaarten[k];
      let hasFail = false;
      for (const idx of kaart.situatieIndexen) {
        const r = resultaten.find((res) => res && res.situatieIndex === idx);
        if (r && r.status !== 'pass' && r.status !== 'overgeslagen') {
          hasFail = true; break;
        }
      }
      if (hasFail) { faalReisstap = k + 1; break; }
    }
  }
  let eindOordeelTekst;
  if (isGeslaagd) {
    eindOordeelTekst = `${kaarten.length} van ${kaarten.length} reisstappen geslaagd`;
  } else if (faalReisstap != null) {
    const nietUitgevoerd = kaarten.length - faalReisstap;
    const nietTekst = nietUitgevoerd > 0
      ? `; ${nietUitgevoerd === 1 ? 'reisstap' : 'reisstappen'} ${_reisstapVolgordeTekst(faalReisstap + 1, kaarten.length)} niet uitgevoerd`
      : '';
    eindOordeelTekst = `gefaald op reisstap ${faalReisstap}${nietTekst}`;
  } else {
    eindOordeelTekst = '';
  }

  const kop = `
    <header>
      <h1>Ketentest-rapport <button type="button" class="kr-r-download" data-actie="download-rapport">Download als HTML</button></h1>
      <table class="kr-r-kop">
        <tbody>
          <tr><th>Casus</th><td><b>${escapeHtml(casusNaam)}</b>${kern ? ': ' + escapeHtml(kern) : ''}</td></tr>
          <tr><th>Cliënt / rol</th><td>${escapeHtml(rolTekst || '—')}</td></tr>
          <tr><th>Gespeeld</th><td>${escapeHtml(gespeeldTekst)}</td></tr>
          <tr><th>Eindoordeel</th><td><span class="kr-r-badge ${eindBadgeKl}">${escapeHtml(eindBadgeLbl)}</span>${eindOordeelTekst ? ': ' + escapeHtml(eindOordeelTekst) : ''}</td></tr>
        </tbody>
      </table>
    </header>
  `;

  // Per kaart een sectie (AC 6/7): de kaart is de reisstap-eenheid.
  const kaartSecties = kaarten.map((kaart, k) => {
    // Vind resultaten voor alle situatie-indexen van de kaart.
    const kaartResultaten = kaart.situatieIndexen
      .map((idx) => resultaten.find((r) => r && r.situatieIndex === idx))
      .filter(Boolean);
    // Kaart-positie: bereikt (cursor > laatsteIdx) of niet.
    const eerste = kaart.situatieIndexen[0];
    const laatste = kaart.situatieIndexen[kaart.situatieIndexen.length - 1];
    let kaartCat;
    if (kaartResultaten.length === 0) {
      // Niet bereikt (cursor te laag).
      kaartCat = 'niet-uitgevoerd';
    } else if (kaartResultaten.every((r) => r.status === 'overgeslagen')) {
      kaartCat = 'overgeslagen';
    } else if (kaartResultaten.every((r) => r.status === 'pass' || r.status === 'overgeslagen')) {
      kaartCat = 'geslaagd';
    } else {
      kaartCat = 'afgekeurd';
    }
    // ITEM-0147 Fase C AC 19 — bepaal kaartCat overrule voor
    // inhoudelijke overtreding. Wanneer ≥1 kaartResultaat een
    // runnerRecord met eindoordeel INHOUD_OVERTREDEN heeft, categoriseren
    // we de kaart als 'inhoud-overtreden' (rood, eigen sectie-kop).
    const heeftInhoud = kaartResultaten.some((r) =>
      r && r.runnerRecord && r.runnerRecord.eindoordeel === 'INHOUD_OVERTREDEN'
    );
    if (kaartCat === 'afgekeurd' && heeftInhoud) kaartCat = 'inhoud-overtreden';
    return _rapportKaartSectie(k + 1, kaart, kaartResultaten, kaartCat, situatieArr, faalReisstap);
  }).join('\n');

  // AC 9 — CSS: geen border-lefts. Border rondom in passende uitkomst-kleur.
  // AC 11 — een uitgecommentarieerde aanhaaknoop voor ITEM-0147 (regeltoetsing).
  const stijl = `
    body { font-family: "Fira Sans", Calibri, Verdana, Arial, sans-serif;
           color: #0a0a0a; max-width: 900px; margin: 2em auto; padding: 0 1.5em;
           line-height: 1.55; }
    h1 { font-size: 1.6rem; margin: 0 0 .5em; display:flex; align-items:center; gap:12px; flex-wrap:wrap; color: #0a0a0a; }
    h2 { font-size: 1.05rem; margin: 0 0 .35em; color: #2a2f2c; }
    header { margin-bottom: 1.5em; }
    table.kr-r-kop { border-collapse: collapse; margin: .75em 0 0; max-width: 640px; }
    table.kr-r-kop th { text-align: left; padding: .35em .6em .35em 0; color: #5b6360; font-weight: 500; width: 10em; vertical-align: top; }
    table.kr-r-kop td { padding: .35em 0; vertical-align: top; color: #2a2f2c; }
    .kr-r-badge { display: inline-block; font-weight: 700; padding: .1em .55em; font-size: .85em; background: #ffffff; }
    .kr-r-badge-groen { color: #0a7470; border: 1px solid #0a7470; }
    .kr-r-badge-rood { color: #b42318; border: 1px solid #b42318; }
    .kr-r-badge-grijs { color: #5b6360; border: 1px solid #5b6360; }
    .kr-r-download { padding: .25em .8em; font-size: .8rem; background: #ffffff; border: 1px solid #c9ccc4; color: #275937; cursor: pointer; font-weight: 600; }
    /* Border rondom (geen border-left); kleur onderscheidt uitkomst. ZIN-patroon: wit vlak + gekleurde omlijning. */
    .kr-r-stap { margin-top: 1.25em; padding: 1em 1.15em; background: #ffffff;
                border: 1px solid #e6e7e3; }
    .kr-r-stap.geslaagd { border-color: #0a7470; background: #ffffff; }
    .kr-r-stap.afgekeurd { border-color: #b42318; background: #ffffff; }
    /* Inhoud overtreden: zelfde ZIN-fout-omlijning, tekst-kop in fout-rood. */
    .kr-r-stap.inhoud-overtreden { border-color: #b42318; background: #ffffff; }
    .kr-r-stap.inhoud-overtreden .kr-r-stap-kop { color: #b42318; }
    .kr-r-stap.niet-uitgevoerd { border-color: #c9ccc4; background: #f5f7f4; color: #5b6360; }
    /* Regel-lijst per overtreden of conforme regel: één rij per
       regelcode met code, status-badge en uitleg. Kleur alleen op de
       uitkomst-badge (LEAN-plan). */
    .kr-r-regeltoets { margin-top: 12px; }
    .kr-r-regeltoets-kop { padding: 5px 12px; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #5b6360; }
    .kr-r-regel { display: grid; grid-template-columns: auto auto 1fr; gap: 8px; padding: .35em .6em; align-items: baseline; border-top: 1px solid #e6e7e3; }
    .kr-r-regel-code { font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; font-weight: 600; color: #2a2f2c; }
    .kr-r-regel-badge { display: inline-block; font-weight: 600; padding: .05em .45em; font-size: .78em; background: #ffffff; }
    .kr-r-regel-badge.conform    { color: #0a7470; border: 1px solid #0a7470; }
    .kr-r-regel-badge.overtreden { color: #b42318; border: 1px solid #b42318; }
    .kr-r-regel-uitleg { color: #2a2f2c; font-size: .9em; }
    .kr-r-stap-kop { font-size: 10.5px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; }
    .kr-r-stap.geslaagd .kr-r-stap-kop { color: #0a7470; }
    .kr-r-stap.afgekeurd .kr-r-stap-kop { color: #b42318; }
    .kr-r-stap-subkop { font-size: .82em; color: #5b6360; margin: .2em 0 .5em; font-weight: 500; }
    .kr-r-feit { font-size: .95em; color: #2a2f2c; margin: .35em 0; }
    .kr-r-kolommen { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
    .kr-r-blok { border: 1px solid #e6e7e3; background: #ffffff; padding: 0; }
    .kr-r-blok-kop { padding: 5px 12px; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #5b6360; background: #f5f7f4; border-bottom: 1px solid #e6e7e3; }
    .kr-r-blok-inhoud { padding: 9px 12px; font-size: .95em; color: #2a2f2c; }
    .kr-r-duiding { border: 1px solid #a14f00; background: #ffffff; margin-top: 10px; }
    .kr-r-duiding-kop { padding: 5px 12px; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #a14f00; }
    .kr-r-duiding-inhoud { padding: 9px 12px; font-size: .95em; color: #2a2f2c; }
    .kr-r-toon-verzoek { margin: .35em 0; font-size: .9em; }
    .kr-r-toon-verzoek details { border: 1px dashed #c9ccc4; padding: 6px 10px; background: #f5f7f4; }
    .kr-r-toon-verzoek summary { cursor: pointer; color: #275937; font-weight: 600; }
    .kr-r-toon-verzoek pre { margin: .5em 0 0; padding: 8px 10px; background: #0d1418; color: #d6dcd2; overflow-x: auto; font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; font-size: .82em; }
    .kr-r-hertest { margin-top: 12px; padding: 10px 12px; background: #ffffff; border: 1px solid #c9ccc4; }
    .kr-r-hertest button { background: #275937; color: #ffffff; border: none; padding: .5em 1em; cursor: pointer; font-weight: 600; }
    .kr-r-hertest-toelichting { display: block; margin-top: .35em; color: #5b6360; font-size: .85em; }
    code { font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
           background: #f5f7f4; padding: .05em .3em; font-size: .9em; }
  `;
  // AC 11 aanhaaknoop (voor de latere regeltoetsing): een aparte
  // rapport-sectie na het stap-paneel-blok kan hier komen (klasse
  // .kr-r-regeltoets). Nu bewust GEEN zichtbare "Straks…"-tekst en GEEN
  // backlog-refs in de gerenderde CSS/HTML.

  return `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<title>Ketentest-rapport: ${escapeHtml(casusNaam)}</title>
<style>${stijl}</style>
</head>
<body>
${kop}
<main>
${kaartSecties}
</main>
</body>
</html>
`;
}

// ── Rapport-helpers ─────────────────────────────────────────────────

/**
 * ITEM-0155 fase A AC 6 — gespeeld-tekst voor de casus-kop, formaat
 * "14 juli 2026, 16:44 – 16:52". Bij afwezige eindedAt wordt het
 * enkelvoud getoond (alleen startdatum + tijd).
 */
function _rapportGespeeldTekst(startedAt, eindedAt) {
  const startDatum = datumLabel(startedAt);
  if (!startDatum) return 'onbekend';
  if (eindedAt && typeof eindedAt === 'number' && Number.isFinite(eindedAt)) {
    const eind = new Date(eindedAt);
    const uur = String(eind.getHours()).padStart(2, '0');
    const min = String(eind.getMinutes()).padStart(2, '0');
    return `${startDatum} – ${uur}:${min}`;
  }
  return startDatum;
}

function _reisstapVolgordeTekst(startInclusief, totaal) {
  if (startInclusief > totaal) return '';
  if (startInclusief === totaal) return String(totaal);
  return `${startInclusief} tot en met ${totaal}`;
}

/**
 * ITEM-0155 fase A AC 6/7 — één stap-sectie in het rapport. Werkt op
 * kaart-niveau (S7 = één sectie).
 */
function _rapportKaartSectie(reisstapNr, kaart, kaartResultaten, kaartCat, situatieArr, faalReisstap) {
  const reisstapNaam = kaart.titel || '(reisstap zonder naam)';
  // AC 6 — reisstappen die niet bereikt zijn tonen "niet uitgevoerd".
  if (kaartCat === 'niet-uitgevoerd') {
    return `
      <section class="kr-r-stap niet-uitgevoerd" data-reisstap="${reisstapNr}">
        <div class="kr-r-stap-kop">Reisstap ${reisstapNr} · niet uitgevoerd</div>
        <h2>${escapeHtml(reisstapNaam)}</h2>
        <p class="kr-r-feit">Deze reisstap is niet uitgevoerd omdat een eerdere reisstap afgekeurd werd.</p>
      </section>
    `;
  }
  if (kaartCat === 'overgeslagen') {
    return `
      <section class="kr-r-stap niet-uitgevoerd" data-reisstap="${reisstapNr}">
        <div class="kr-r-stap-kop">Reisstap ${reisstapNr} · overgeslagen</div>
        <h2>${escapeHtml(reisstapNaam)}</h2>
        <p class="kr-r-feit">${escapeHtml(overgeslagenUitleg(kaartResultaten[0]))}</p>
      </section>
    `;
  }
  if (kaartCat === 'geslaagd') {
    // Feiten-alinea uit stappen (welke raadpleging, endpoint, wat gecontroleerd).
    const feit = _rapportKaartFeitGeslaagd(kaart, kaartResultaten, situatieArr);
    // ITEM-0147 Fase C AC 14 — bij een geslaagde reisstap kunnen conforme
    // regeltoetsingen ook zichtbaar zijn (transparantie welke regels
    // getoetst zijn). Filtert 'niet-toetsbaar' weg conform AC 19.
    const regelBlok = _rapportRegeltoetsingBlok(kaartResultaten);
    return `
      <section class="kr-r-stap geslaagd" data-reisstap="${reisstapNr}">
        <div class="kr-r-stap-kop">Reisstap ${reisstapNr} · geslaagd</div>
        <h2>${escapeHtml(reisstapNaam)}</h2>
        ${feit}
        ${regelBlok}
      </section>
    `;
  }
  // ITEM-0147 Fase C AC 19 — inhoudelijke overtreding: eigen sectie-kop
  // "Inhoud overtreden", klasse `.inhoud-overtreden`, regel-lijst per
  // overtreden EN conform regel (AC 19 slot). 'niet-toetsbaar' entries
  // worden NIET opgenomen in het rapport (data zit wel op stap3.regelToetsing).
  if (kaartCat === 'inhoud-overtreden') {
    return _rapportKaartSectieInhoudOvertreden(reisstapNr, kaart, kaartResultaten, reisstapNaam, situatieArr);
  }
  // AFGEKEURD — verwacht/werkelijk kolommen + toon-verzoek + duiding + hertest.
  return _rapportKaartSectieAfgekeurd(reisstapNr, kaart, kaartResultaten, reisstapNaam, situatieArr);
}

// ITEM-0147 Fase C AC 19 — sectie voor een reisstap met INHOUD_OVERTREDEN.
// Toon één blok "Regeltoetsing" met alle geraakte regels (overtreden +
// conform), plus een korte feiten-alinea over WAT er is gebeurd. Geen
// verwacht/werkelijk-kolommen (die zijn voor vorm/HTTP-fouten).
function _rapportKaartSectieInhoudOvertreden(reisstapNr, kaart, kaartResultaten, reisstapNaam, situatieArr) {
  const feiten = [];
  for (const r of kaartResultaten) {
    const sit = situatieArr[r.situatieIndex];
    const flowNaam = sit ? (flowLabel(sit.flowId) || sit.flowId) : (r.flowId || '');
    if (r.runnerRecord && r.runnerRecord.eindoordeel === 'INHOUD_OVERTREDEN') {
      feiten.push(`Jouw software notificeerde "${escapeHtml(flowNaam)}" en de sandbox raadpleegde het geregistreerde record. De vorm en correlatie klopten, maar de inhoud overtreedt één of meer gegevensregels.`);
    }
  }
  const regelBlok = _rapportRegeltoetsingBlok(kaartResultaten);
  const hertestBlok = `
    <div class="kr-r-hertest" data-reisstap="${reisstapNr}">
      <button type="button" data-actie="hertest-reis">Opnieuw testen</button>
      <span class="kr-r-hertest-toelichting">Dit start de reis opnieuw. Reisstap ${reisstapNr} is het aandachtspunt.</span>
    </div>
  `;
  return `
    <section class="kr-r-stap inhoud-overtreden" data-reisstap="${reisstapNr}">
      <div class="kr-r-stap-kop">Reisstap ${reisstapNr} · inhoud overtreden</div>
      <h2>${escapeHtml(reisstapNaam)}</h2>
      ${feiten.map((f) => `<p class="kr-r-feit">${f}</p>`).join('')}
      ${regelBlok}
      ${hertestBlok}
    </section>
  `;
}

// ITEM-0147 Fase C AC 11/13/14/19 — pure helper die de regeltoetsing-lijst
// rendert voor een sectie. Neemt alle stap-records uit runnerRecord.stappen
// die een `regelToetsing`-veld hebben. Filtert 'niet-toetsbaar' uit conform
// AC 11 (UI/rapport) — de data blijft aanwezig op stap3.regelToetsing voor
// ITEM-0148 (dekkingsoverzicht). Aggregeert LRG0014-sub-entries tot één rij
// per regelcode (worst-uitkomst wint).
function _rapportRegeltoetsingBlok(kaartResultaten) {
  const rijen = _verzamelRegeltoetsingRijen(kaartResultaten);
  if (rijen.length === 0) return '';
  const items = rijen.map((r) => {
    const badge = r.uitkomst === 'overtreden'
      ? `<span class="kr-r-regel-badge overtreden">overtreden</span>`
      : `<span class="kr-r-regel-badge conform">conform</span>`;
    const uitleg = r.uitkomst === 'overtreden' && r.uitleg
      ? `<span class="kr-r-regel-uitleg">${escapeHtml(r.uitleg)}</span>`
      : `<span class="kr-r-regel-uitleg"></span>`;
    return `
      <div class="kr-r-regel">
        <span class="kr-r-regel-code">${escapeHtml(r.regelcode)}</span>
        ${badge}
        ${uitleg}
      </div>
    `;
  }).join('');
  return `
    <div class="kr-r-regeltoets">
      <div class="kr-r-regeltoets-kop">Regeltoetsing</div>
      ${items}
    </div>
  `;
}

// Aggregatie-helper: verzamelt alle regelToetsing-entries van alle
// stap-records in de kaart, filtert 'niet-toetsbaar-op-dit-antwoord' UIT
// (data blijft op stap3.regelToetsing zelf staan; presentatie filtert),
// aggregeert LRG0014-sub-entries per regelcode met worst-uitkomst-wins.
function _verzamelRegeltoetsingRijen(kaartResultaten) {
  const rangorde = { 'overtreden': 3, 'conform': 1 };
  const perCode = new Map();
  for (const r of kaartResultaten) {
    const rr = r && r.runnerRecord;
    if (!rr || !Array.isArray(rr.stappen)) continue;
    for (const stap of rr.stappen) {
      const rt = stap && stap.regelToetsing;
      if (!rt || !Array.isArray(rt.getoetst)) continue;
      for (const g of rt.getoetst) {
        if (!g || !g.regelcode) continue;
        if (g.uitkomst === 'niet-toetsbaar-op-dit-antwoord') continue; // AC 11
        const rangCurr = rangorde[g.uitkomst] || 0;
        const cur = perCode.get(g.regelcode);
        if (!cur || (rangorde[cur.uitkomst] || 0) < rangCurr) {
          perCode.set(g.regelcode, {
            regelcode: g.regelcode,
            uitkomst:  g.uitkomst,
            ...(g.uitleg ? { uitleg: g.uitleg } : {}),
          });
        }
      }
    }
  }
  // Sorteer: overtreden eerst, dan conform; binnen groep op regelcode
  // (stabiele volgorde in rapport).
  return Array.from(perCode.values()).sort((a, b) => {
    const ra = a.uitkomst === 'overtreden' ? 0 : 1;
    const rb = b.uitkomst === 'overtreden' ? 0 : 1;
    if (ra !== rb) return ra - rb;
    return a.regelcode.localeCompare(b.regelcode);
  });
}

function _rapportKaartFeitGeslaagd(kaart, kaartResultaten, situatieArr) {
  // Combineer stappen uit alle resultaten. Bij ontvangend-notificatie:
  // "Jouw software ontving de notificatie ... en bevestigde de ontvangst".
  // Bij bronhouder-raadpleging: "Jouw software raadpleegde ... Gecontroleerd: ...".
  const feiten = [];
  for (const resultaat of kaartResultaten) {
    const sit = situatieArr[resultaat.situatieIndex];
    if (!sit) continue;
    const rr = resultaat.runnerRecord || {};
    const stappen = Array.isArray(rr.stappen) ? rr.stappen : [];
    if (sit.staptype === 'ontvangend') {
      // Ontvangend spoor: sandbox stuurt notificatie, jouw software raadpleegt.
      const raadpleegStappen = stappen.filter((st) => st && st.status === 'ontvangen_geldig');
      if (raadpleegStappen.length > 0) {
        const laatste = raadpleegStappen[raadpleegStappen.length - 1];
        const opNaam = queryOperatieNaam(laatste.queryId) || _stapnaamVoorRaadpleeg(laatste);
        const endpoint = laatste.opvangEndpoint || '';
        feiten.push(`Jouw software raadpleegde ${escapeHtml(opNaam)} via <code>${escapeHtml(endpoint)}</code>. Gecontroleerd: het antwoord bevatte de verwachte record-identificatie en verplichte velden.`);
      } else if (rr.ackStatus === 'pass') {
        const flowNaam = flowLabel(sit.flowId) || sit.flowId;
        feiten.push(`Jouw software ontving de notificatie "${escapeHtml(flowNaam)}" en bevestigde de ontvangst binnen het tijdvenster.`);
      }
    } else {
      // Bronhouder/informerend: jouw software notificeerde, sandbox raadpleegde.
      const flowNaam = flowLabel(sit.flowId) || sit.flowId;
      feiten.push(`Jouw software notificeerde "${escapeHtml(flowNaam)}" en de sandbox controleerde het geregistreerde record op jouw endpoint. Gecontroleerd: correlatie klopte en verplichte velden waren aanwezig.`);
    }
  }
  if (feiten.length === 0) return '';
  return feiten.map((f) => `<p class="kr-r-feit">${f}</p>`).join('');
}

function _rapportKaartSectieAfgekeurd(reisstapNr, kaart, kaartResultaten, reisstapNaam, situatieArr) {
  // Kies de EERSTE failing stap van de kaart voor de sectiekop-subkop en verwacht/werkelijk-kolom.
  let failStap = null;
  let failResultaat = null;
  for (const resultaat of kaartResultaten) {
    if (resultaat.status === 'pass') continue;
    const rr = resultaat.runnerRecord || {};
    const stappen = Array.isArray(rr.stappen) ? rr.stappen : [];
    const stap = stappen.find((st) => st && (st.status === 'ontvangen_ongeldig' || st.status === 'niet_ontvangen' || st.status === 'raadpleging_mislukt' || st.status === 'trigger-fout'));
    if (stap) { failStap = stap; failResultaat = resultaat; break; }
    if (rr.fout || resultaat.fout) { failResultaat = resultaat; break; }
  }
  // Subkop (AC 7 — technische duiding). Naam van query + hoe die faalde.
  const failQueryNaam = failStap ? (queryOperatieNaam(failStap.queryId) || _stapnaamVoorRaadpleeg(failStap)) : '';
  const failQueryCode = failStap ? (failStap.queryId || '') : '';
  const subkopTekst = failQueryCode
    ? `de controle-raadpleging ${escapeHtml(failQueryNaam)} (${escapeHtml(failQueryCode)}) kwam niet door zoals verwacht`
    : (failResultaat && failResultaat.status === 'fail' ? 'de controle bracht een afwijking aan het licht' : 'de reisstap faalde');

  // Verwacht (feit) — kort beschrijvend uit stap/verschil.
  let verwachtTekst = 'Een HTTP 200 met het verwachte record (correlatie klopt, verplichte velden aanwezig).';
  // Werkelijk (feit) — statuscode + foutmelding letterlijk.
  let werkelijkTekst = '—';
  let werkelijkExtra = '';
  if (failStap) {
    const httpStatus = (failStap.inboundHttpStatus != null)
      ? failStap.inboundHttpStatus
      : (failStap.httpStatus != null ? failStap.httpStatus : null);
    const reden = failStap.reden || failStap.fout || '';
    if (httpStatus != null) {
      werkelijkTekst = `Jouw endpoint antwoordde <b>HTTP ${escapeHtml(String(httpStatus))}</b>.`;
    } else if (failStap.status === 'niet_ontvangen') {
      werkelijkTekst = 'Er kwam binnen het tijdvenster geen verzoek binnen op de sandbox.';
    } else if (reden) {
      werkelijkTekst = escapeHtml(String(reden));
    }
    if (reden && httpStatus != null) {
      werkelijkExtra = ` Foutmelding, letterlijk: <code>${escapeHtml(String(reden))}</code>.`;
    }
    // Verwacht-tekst nauwkeuriger maken bij chain-fail of match-fail.
    const verschil = Array.isArray(failStap.verschil) ? failStap.verschil : [];
    if (verschil.length > 0) {
      const eerste = verschil[0];
      if (eerste && eerste.veld) {
        verwachtTekst = `Het veld <code>${escapeHtml(String(eerste.veld))}</code> moest de waarde <code>${escapeHtml(_toKort(eerste.verwacht))}</code> hebben.`;
      }
    }
  } else if (failResultaat && (failResultaat.fout || (failResultaat.runnerRecord && failResultaat.runnerRecord.fout))) {
    const fout = failResultaat.fout || failResultaat.runnerRecord.fout;
    werkelijkTekst = escapeHtml(String(fout));
  }

  // Toon-verzoek: <details> met headers + curl-approximatie uit stap.werkelijkeQuery.
  const toonVerzoekBlok = _rapportToonVerzoek(failStap);

  // Amber duiding — gedifferentieerd naar HTTP-status.
  const duidingTekst = _rapportDuiding(failStap);

  // AC 8 — "Opnieuw testen"-knop met eerlijke herstart-toelichting.
  const hertestBlok = `
    <div class="kr-r-hertest" data-reisstap="${reisstapNr}">
      <button type="button" data-actie="hertest-reis">Opnieuw testen</button>
      <span class="kr-r-hertest-toelichting">Dit start de reis opnieuw. Reisstap ${reisstapNr} is het aandachtspunt.</span>
    </div>
  `;

  return `
    <section class="kr-r-stap afgekeurd" data-reisstap="${reisstapNr}">
      <div class="kr-r-stap-kop">Reisstap ${reisstapNr} · afgekeurd</div>
      <h2>${escapeHtml(reisstapNaam)}</h2>
      <div class="kr-r-stap-subkop">${subkopTekst}</div>
      <div class="kr-r-kolommen">
        <div class="kr-r-blok">
          <div class="kr-r-blok-kop">Verwacht (feit)</div>
          <div class="kr-r-blok-inhoud">${verwachtTekst}</div>
        </div>
        <div class="kr-r-blok">
          <div class="kr-r-blok-kop">Werkelijk (feit)</div>
          <div class="kr-r-blok-inhoud">${werkelijkTekst}${werkelijkExtra}${toonVerzoekBlok}</div>
        </div>
      </div>
      <div class="kr-r-duiding">
        <div class="kr-r-duiding-kop">Duiding (waarschijnlijke oorzaak) + wat nu</div>
        <div class="kr-r-duiding-inhoud">${duidingTekst}</div>
      </div>
      ${hertestBlok}
    </section>
  `;
}

/**
 * Bouw het "Toon het exacte verzoek (headers + curl)"-blok uit een
 * failing stap-record. Werkt op basis van werkelijkeQuery + werkelijke
 * variabelen. Bij ontbrekende data valt de helper terug op een lege
 * string (geen leeg <details>).
 */
function _rapportToonVerzoek(failStap) {
  if (!failStap) return '';
  const endpoint = failStap.opvangEndpoint || (failStap.request && failStap.request.url) || '';
  const query = failStap.werkelijkeQuery || (failStap.request && failStap.request.query) || '';
  const vars = failStap.werkelijkeVariabelen || (failStap.request && failStap.request.variables) || null;
  const traceId = failStap.inboundTraceId || null;
  if (!endpoint && !query) return '';
  // curl-approximatie (headers + payload).
  const headers = [
    'Content-Type: application/json',
    'Authorization: Bearer <token>',
    traceId ? `X-B3-TraceId: ${traceId}` : null,
  ].filter(Boolean);
  const payload = JSON.stringify({ query: query || '', variables: vars || {} }, null, 2);
  const curl = [
    `curl -X POST '${endpoint || 'https://<endpoint>'}' \\`,
    ...headers.map((h) => `  -H '${h}' \\`),
    `  -d '${payload.replace(/\n/g, '\\n')}'`,
  ].join('\n');
  return `
    <div class="kr-r-toon-verzoek">
      <details>
        <summary>Toon het exacte verzoek (headers + curl) →</summary>
        <pre>${escapeHtml(curl)}</pre>
      </details>
    </div>
  `;
}

/**
 * Genereer een amber duiding-tekst voor de afgekeurde reisstap. Werkt
 * per HTTP-status (401/403/404/5xx) met een concrete hersteltip; bij
 * onbekende status een generieke "controleer het exacte verzoek"-hint.
 */
function _rapportDuiding(failStap) {
  if (!failStap) {
    return 'Controleer of jouw software de verwachte reactie geeft op deze reisstap. Gebruik het exacte verzoek uit de kolom "Werkelijk" hierboven om het probleem lokaal na te spelen.';
  }
  const status = (failStap.inboundHttpStatus != null)
    ? Number(failStap.inboundHttpStatus)
    : (failStap.httpStatus != null ? Number(failStap.httpStatus) : null);
  if (status === 401 || status === 403) {
    return 'De sandbox stuurde het token mee in de <code>Authorization</code>-header conform de koppelinstructies; jouw software wees het verzoek af vóór de GraphQL-verwerking. Controleer of jouw endpoint de <code>Authorization: Bearer</code>-header accepteert (zie Software aansluiten, stap 1). Controleer het zelf met het exacte verzoek hierboven.';
  }
  if (status === 404) {
    return 'De sandbox raadpleegde het opgegeven record maar jouw endpoint gaf HTTP 404 terug. Controleer of het record echt onder deze ID in jouw register is geregistreerd en dat jouw route dit ID accepteert.';
  }
  if (status && status >= 500) {
    return 'Jouw endpoint gaf een serverfout terug (5xx). Controleer de logs van jouw software voor een stacktrace of onverwerkte exceptie; gebruik het exacte verzoek hierboven om lokaal te reproduceren.';
  }
  if (failStap.status === 'niet_ontvangen') {
    return 'De sandbox heeft geen inbound verzoek van jouw software gezien binnen het tijdvenster. Controleer of jouw software de notificatie verwerkt en direct daarna raadpleegt op de sandbox-endpoint.';
  }
  const verschil = Array.isArray(failStap.verschil) ? failStap.verschil : [];
  if (verschil.length > 0) {
    return 'De sandbox ontving jouw verzoek maar de waarde in een van de velden week af van wat verwacht werd (zie de kolom "Verwacht" hierboven). Controleer de mapping in jouw software richting het correlatieveld.';
  }
  return 'Controleer of jouw software de verwachte reactie geeft op deze reisstap. Gebruik het exacte verzoek uit de kolom "Werkelijk" hierboven om het probleem lokaal na te spelen.';
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0103 · fase 4 — Terminale-status-hook + scherm E rendering
// ═══════════════════════════════════════════════════════════════════

/**
 * Sla een terminale reis eenmalig op in de historie. Wordt aangeroepen
 * vanuit `startPollen` (poll-hit terminale status) en `bindStopKnop`
 * (handmatig gestopt). Dedup via (leveranciersAgb, startedAt) in
 * `voegReisToeAanHistorie` + een in-memory Set-sleutel om overbodige
 * localStorage-writes binnen dezelfde pagina-sessie te voorkomen.
 */
function slaTerminaleReisOp(snap) {
  if (!snap || !TERMINAL_STATUSES.has(snap.status)) return;
  if (snap.leveranciersAgb == null || snap.startedAt == null) return;
  const key = snap.leveranciersAgb + '|' + snap.startedAt;
  if (state.opgeslagenReizen.has(key)) return;
  const catalogusEntry = state.catalogus.find((r) => r.casustype === snap.casustype) || null;
  const record = bouwReisRecord(snap, catalogusEntry);
  if (!record) return;
  const bestaande = leesHistorie();
  const nieuw = voegReisToeAanHistorie(record, bestaande);
  if (nieuw !== bestaande) {
    schrijfHistorie(nieuw);
  }
  // Markeer als opgeslagen — ook bij dedup-hit; scheelt herhaalde reads.
  state.opgeslagenReizen.add(key);
}

/**
 * Render scherm E — lijst-weergave of herbekijk-detail.
 * De zichtbaarheid van scherm E zelf wordt door `toonScherm('E')` bepaald.
 */
function renderSchermE() {
  const lijstBlok  = $('kr-scherm-e-lijst');
  const detailBlok = $('kr-scherm-e-detail');
  const lijstEl    = $('kr-historie-lijst');
  const bevestigEl = $('kr-wis-bevestig');
  const wisStatusEl = $('kr-wis-status');
  const wisKnop    = $('kr-wis-historie');
  const inhoudEl   = $('kr-herbekijk-inhoud');
  const titelEl    = $('kr-herbekijk-titel');
  const subEl      = $('kr-herbekijk-sub');
  const records = leesHistorie();

  if (state.herbekijk != null) {
    // Detail-weergave.
    const record = _vindHerbekijkRecord(records, state.herbekijk);
    if (!record) {
      // Record verdween (bijv. door wis in een andere tab) — terug naar lijst.
      state.herbekijk = null;
      renderSchermE();
      return;
    }
    if (lijstBlok)  lijstBlok.style.display  = 'none';
    if (detailBlok) detailBlok.style.display = '';
    // ITEM-0155 fase A/B — titel + subtitel per modus:
    //   verloop → "Casus 03A · Teruglezen"
    //   rapport → "Casus 03A · Rapport"
    const modus = state.herbekijkModus === 'rapport' ? 'rapport' : 'verloop';
    const casusNaamTxt = record.casusNaam || ('Casus ' + (record.casustype || ''));
    const modusTxt = modus === 'rapport' ? 'Rapport' : 'Teruglezen';
    if (titelEl) titelEl.textContent = `${casusNaamTxt} · ${modusTxt}`;
    if (subEl) {
      const datum = datumLabel(record.startedAt) || 'onbekend';
      subEl.textContent = `${record.kern || ''} · AGB: ${record.leveranciersAgb || ''} · gespeeld ${datum}`;
    }
    if (inhoudEl) inhoudEl.innerHTML = renderHistorieHerbekijk(record, modus);
    // Bind knoppen binnen de rapport-weergave (download-knop + hertest).
    if (modus === 'rapport') {
      _bindRapportKnoppen(record);
    } else {
      // Verloop-modus: bind archief-tegel-klik-handler.
      _bindArchiefTegelKlik(record);
    }
  } else {
    // Lijst-weergave.
    if (lijstBlok)  lijstBlok.style.display  = '';
    if (detailBlok) detailBlok.style.display = 'none';
    if (lijstEl) lijstEl.innerHTML = renderHistorieLijst(records);
    if (bevestigEl) bevestigEl.style.display = state.wisBevestiging ? '' : 'none';
    if (wisKnop) wisKnop.disabled = records.length === 0 || state.wisBevestiging;
    if (wisStatusEl) wisStatusEl.textContent = records.length === 0
      ? ''
      : `${records.length} bewaard`;
  }
}

/**
 * Zoek een record in de historie-array op basis van een dedup-sleutel
 * (`leveranciersAgb|startedAt`). Wordt gebruikt door de herbekijk-mode
 * omdat de sortering in `renderHistorieLijst` niet gepersisteerd wordt.
 */
/**
 * ITEM-0155 fase A AC 10 — bind de download-knop in het rapport en de
 * "Opnieuw testen"-knoppen op afgekeurde reisstappen. De download roept
 * `downloadRapport` aan (met dezelfde inhoud als in de inline-weergave).
 * De hertest-knop start een nieuwe reis met `POST /api/reis/start` — geen
 * cursor-skip (AC 8: eerlijke herstart).
 */
function _bindRapportKnoppen(record) {
  const inhoudEl = $('kr-herbekijk-inhoud');
  if (!inhoudEl) return;
  const situatiesHerbekijk = record.catalogusEntry && Array.isArray(record.catalogusEntry.situaties)
    ? record.catalogusEntry.situaties
    : [];
  const dl = inhoudEl.querySelector('button[data-actie="download-rapport"]');
  if (dl) {
    dl.addEventListener('click', () => downloadRapport(record, situatiesHerbekijk));
  }
  // Backward-compat: eventuele #kr-download-rapport blijft ook werken.
  const legacyDl = $('kr-download-rapport');
  if (legacyDl) {
    legacyDl.addEventListener('click', () => downloadRapport(record, situatiesHerbekijk));
  }
  // AC 8 — hertest-knoppen op afgekeurde reisstappen. Start dezelfde
  // casus opnieuw via /api/reis/start (herstart; geen cursor-skip).
  const hertestKnoppen = inhoudEl.querySelectorAll('button[data-actie="hertest-reis"]');
  hertestKnoppen.forEach((knop) => {
    knop.addEventListener('click', async () => {
      try {
        const casustype = record.casustype;
        const agb = record.leveranciersAgb;
        if (!casustype || !agb) return;
        // Stop eventuele actieve reis stil (best-effort).
        try { await stopReis(agb); } catch (_) { /* stille no-op */ }
        const gestart = await startReis(casustype, agb, []);
        state.actieveReis = gestart;
        state.actieveReisstapIndex = null;
        state.herbekijk = null;
        state.herbekijkModus = 'verloop';
        toonScherm('B');
        renderSchermB();
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('[ketentest-reis] hertest-reis faalde:', err && err.message);
      }
    });
  });
}

/**
 * ITEM-0155 fase B AC 12 — bind klik-handler op de reisstap-tegels in
 * de archief-weergave. Alle tegels zijn bereikbaar (geen slot); klik
 * update `state.actieveReisstapIndex` en re-rendert het archief.
 */
function _bindArchiefTegelKlik(record) {
  const inhoudEl = $('kr-herbekijk-inhoud');
  if (!inhoudEl) return;
  inhoudEl.addEventListener('click', (e) => {
    const tegel = e.target.closest('.staptegel[data-reisstap-index]');
    if (!tegel) return;
    const idx = parseInt(tegel.dataset.reisstapIndex, 10);
    if (Number.isNaN(idx)) return;
    state.actieveReisstapIndex = idx;
    renderSchermE();
  });
}

function _vindHerbekijkRecord(records, key) {
  if (!Array.isArray(records) || key == null) return null;
  return records.find((r) => {
    if (!r) return false;
    return (r.leveranciersAgb + '|' + r.startedAt) === key;
  }) || null;
}

// ── Scherm-wissel ────────────────────────────────────────────────────
function toonScherm(naam) {
  state.scherm = naam;
  const a = $('kr-scherm-a');
  const b = $('kr-scherm-b');
  const e = $('kr-scherm-e');
  if (a) a.style.display = naam === 'A' ? '' : 'none';
  if (b) b.style.display = naam === 'B' ? '' : 'none';
  if (e) e.style.display = naam === 'E' ? '' : 'none';
  // Tab-actief-styling volgt de zichtbare sectie.
  const tabHuidige = $('kr-tab-huidige');
  const tabEerdere = $('kr-tab-eerdere');
  if (tabHuidige && tabEerdere) {
    const eerdereActief = naam === 'E';
    tabHuidige.classList.toggle('kr-tab-actief', !eerdereActief);
    tabEerdere.classList.toggle('kr-tab-actief',  eerdereActief);
    tabHuidige.setAttribute('aria-selected', String(!eerdereActief));
    tabEerdere.setAttribute('aria-selected', String(eerdereActief));
  }
}

// ── Bindings ─────────────────────────────────────────────────────────
function bindCatalogusKlik() {
  const el = $('kr-catalogus');
  if (!el) return;
  el.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-casustype]');
    if (!btn) return;
    const type = btn.dataset.casustype;
    state.gekozen = state.catalogus.find((r) => r.casustype === type) || null;
    // Auto-vul routerings-AGB uit het testgeval (ITEM-0097). Zo werkt de
    // rest van de flow (start, poll, stop) ongewijzigd door.
    state.leveranciersAgb = casusAgbUitReis(state.gekozen);
    // ITEM-0119 — reset schakelaar-state bij wissel van casus (de overrides
    // horen bij een specifieke reis; niet doorlopen naar een ander casustype).
    state.partijOverrides = [];
    // ITEM-0130 — de download-hint hoort bij de vorige casus-sessie; bij
    // wissel van casus start de leverancier opnieuw zonder omgezette
    // schakelaars (AC-12).
    state.heeftSwitchOmzetting = false;
    renderCatalogusLijst();
    renderInfoPanel();
    renderStartKnop();
  });
}

function bindStartKnop() {
  const knop = $('kr-start');
  if (!knop) return;
  knop.addEventListener('click', async () => {
    if (!state.gekozen) {
      renderStartKnop();
      return;
    }
    // Routerings-AGB komt uit de catalogus, niet uit een invoerveld.
    const casusAgb = casusAgbUitReis(state.gekozen);
    if (!casusAgb) {
      renderStartKnop();
      return;
    }
    state.leveranciersAgb = casusAgb;
    const foutBlok  = $('kr-start-fout');
    const foutTekst = $('kr-start-fout-tekst');
    if (foutBlok) foutBlok.style.display = 'none';
    if (foutTekst) foutTekst.textContent = '';
    knop.disabled = true;
    try {
      const startResp = await startReis(
        state.gekozen.casustype,
        casusAgb,
        state.partijOverrides,
      );
      try { localStorage.setItem(LS_KEY, casusAgb); } catch (_) {}
      // Zet direct een minimale sessie-snapshot uit de start-response
      // zodat scherm B onmiddellijk rendert. De eerste status-poll kan
      // 15+ seconden blokkeren (S1 opvang-tijdvenster) — die wachten we
      // NIET af voor de scherm-wissel.
      state.actieveReis = {
        casustype:              startResp.casustype,
        // ITEM-0149 fase C — casusNaam + fixtureRef uit de catalogusEntry
        // meenemen zodat scherm B/D en de rapport-generator ook tijdens
        // een lopende reis (vóór persist naar historie) 'Casus 03A' en
        // 'reis-03A-…' opleveren i.p.v. 'A'.
        casusNaam:              (state.gekozen && state.gekozen.casusNaam) || '',
        fixtureRef:             (state.gekozen && state.gekozen.fixtureRef) || '',
        leveranciersAgb:        startResp.leveranciersAgb,
        cursor:                 0,
        totaalSituaties:        startResp.totaalSituaties,
        status:                 startResp.status,
        resultaten:             [],
        gecorreleerdeIDs:       startResp.gecorreleerdeIDs || {},
      };
      toonScherm('B');
      renderSchermB();
      startPollen();
    } catch (err) {
      if (foutBlok) foutBlok.style.display = '';
      if (foutTekst) foutTekst.textContent = err.message || String(err);
      knop.disabled = false;
    }
  });
}

function bindStopKnop() {
  const knop = $('kr-stop');
  if (!knop) return;
  knop.addEventListener('click', async () => {
    const agb = state.actieveReis ? state.actieveReis.leveranciersAgb : (state.leveranciersAgb || '').trim();
    if (!agb) return;
    knop.disabled = true;
    try {
      await stopReis(agb);
      stopPollen();
      try { localStorage.removeItem(LS_KEY); } catch (_) {}
      // Refresh status om terminale banner te tonen.
      const snap = await haalStatus(agb);
      if (snap && !snap._leeg) {
        state.actieveReis = _verrijkMetCatalogus(snap);
      } else if (state.actieveReis) {
        state.actieveReis = { ...state.actieveReis, status: 'gestopt' };
      }
      // ITEM-0103 · fase 4 — bewaar de gestopte reis in scherm-E-historie
      // (AC-1: terminale statussen omvatten 'gestopt').
      if (state.actieveReis) slaTerminaleReisOp(state.actieveReis);
      renderSchermB();
    } catch (err) {
      console.error('[ketentest-reis] stop:', err);
    } finally {
      knop.disabled = false;
    }
  });
}

function bindStapStripKlik() {
  const el = $('kr-situatie-strip');
  if (!el) return;
  // ITEM-0153 fase A AC-A5/A6/A10 — klik op tegel:
  //   - klaar/nu → zet state.actieveReisstapIndex + re-render paneel
  //   - slot → toon aria-live-hint (nooit stilte, AC-A6)
  // Slot draagt aria-disabled="true" (geen `disabled`-attribuut) zodat
  // de hint-handler wel kan vuren.
  const verwerkTegelKlik = (tegel) => {
    if (!tegel) return;
    const idx = parseInt(tegel.dataset.reisstapIndex, 10);
    if (Number.isNaN(idx)) return;
    if (tegel.getAttribute('aria-disabled') === 'true') {
      // AC-A6: hint met reisstap-nummer waarop de vergrendeling verwijst.
      // Dat is het volgende nummer na de laatst-voltooide reisstap = cursor.
      const s = state.actieveReis;
      const cursor = s && Number.isInteger(s.cursor) ? s.cursor : 0;
      toonSlotHint(cursor + 1);
      return;
    }
    state.actieveReisstapIndex = idx;
    renderSchermB();
  };
  // ITEM-0155 AC 17 (d) — de backward-compat-fallback voor de oude
  // kaart-strip-selector uit ITEM-0138 is verwijderd; de kaart-strip
  // bestaat niet meer sinds fase B. Regressie-guard in
  // ketentest-reis-ui.test.js borgt dat de selector niet terugkeert.
  el.addEventListener('click', (e) => {
    const tegel = e.target.closest('.staptegel[data-reisstap-index]');
    if (tegel) verwerkTegelKlik(tegel);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const tegel = e.target.closest('.staptegel[data-reisstap-index]');
    if (tegel) {
      e.preventDefault();
      verwerkTegelKlik(tegel);
    }
  });
}

// ITEM-0153 fase A AC-A7 — klik-handler voor de paneel-voet (‹ vorige /
// volgende ›). AC-A14 negatief bewijs: alleen expliciete klik navigeert.
function bindStapPaneelNav() {
  const el = $('kr-tijdlijn'); // hergebruikte container
  if (!el) return;
  el.addEventListener('click', (e) => {
    const knop = e.target.closest('button[data-paneel-nav]');
    if (!knop) return;
    const richting = knop.dataset.paneelNav;
    const huidig = Number.isInteger(state.actieveReisstapIndex)
      ? state.actieveReisstapIndex
      : (state.actieveReis && Number.isInteger(state.actieveReis.cursor) ? state.actieveReis.cursor : 0);
    if (richting === 'vorige') {
      state.actieveReisstapIndex = Math.max(0, huidig - 1);
    } else if (richting === 'volgende') {
      state.actieveReisstapIndex = huidig + 1;
    }
    renderSchermB();
  });
  // ITEM-0153 fase B AC-B3 — "Opnieuw proberen"-knoppen in de foutstates.
  // Verlopen → stop + start dezelfde reis opnieuw. Raadpleging-mislukt →
  // sessie blijft; herhaling gebeurt door de leverancier zelf (opnieuw
  // notificeren). We tonen daarom een informatieve toast/reset zonder
  // sessie-herstart in dat pad.
  el.addEventListener('click', async (e) => {
    const knop = e.target.closest('button[data-actie]');
    if (!knop) return;
    const actie = knop.dataset.actie;
    if (actie === 'verlopen-herstart') {
      const s = state.actieveReis;
      if (!s || !state.gekozen) return;
      try {
        await stopReis(s.leveranciersAgb).catch(() => {});
        const gestart = await startReis(state.gekozen.casustype, s.leveranciersAgb, state.partijOverrides);
        state.actieveReis = gestart;
        state.actieveReisstapIndex = null;
        renderSchermB();
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('[ketentest-reis] verlopen-herstart faalde:', err.message);
      }
    } else if (actie === 'raadpleging-herstart') {
      // Reset alleen de weergave — nieuwe notificatie/raadpleging vindt
      // plaats zodra de leverancier zelf opnieuw notificeert.
      state.actieveReisstapIndex = null;
      renderSchermB();
    }
  });
}

// ITEM-0153 fase B AC-B2 — clientside secondenteller voor de statusregel.
// Werkt onafhankelijk van de POLL_MS server-poll: 1s-tick alleen op de
// zichtbare data-statusregel-sec span. Reduceert ook re-renders.
let _statusregelTimer = null;
function startStatusregelTimer() {
  if (_statusregelTimer !== null) return;
  _statusregelTimer = setInterval(() => {
    const spans = document.querySelectorAll('[data-statusregel-sec]');
    if (spans.length === 0) return;
    const s = state.actieveReis;
    if (!s || !Number.isFinite(s.startedAt)) return;
    const sec = Math.max(0, Math.floor((Date.now() - s.startedAt) / 1000));
    spans.forEach((span) => { span.textContent = String(sec); });
  }, 1000);
}
function stopStatusregelTimer() {
  if (_statusregelTimer !== null) {
    clearInterval(_statusregelTimer);
    _statusregelTimer = null;
  }
}

function bindTijdlijnKlik() {
  const el = $('kr-tijdlijn');
  if (!el) return;
  // Klik-handler: onderscheid tussen deelstap-klik (nested) en situatie-
  // toggle (kop of body). Deelstap heeft voorrang zodat een klik BINNEN de
  // opengeslagen kaart niet de kaart zelf sluit.
  el.addEventListener('click', (e) => {
    const deel = e.target.closest('.kr-deelstap[data-situatie-index][data-stap-index]');
    if (deel) {
      e.stopPropagation();
      const sIdx = parseInt(deel.dataset.situatieIndex, 10);
      const jIdx = parseInt(deel.dataset.stapIndex, 10);
      if (Number.isNaN(sIdx) || Number.isNaN(jIdx)) return;
      // Toggle: klik op al-geopende deelstap sluit het detail.
      const zelfde = state.geopendeStap
        && state.geopendeStap.situatie === sIdx
        && state.geopendeStap.stap === jIdx;
      state.geopendeStap = zelfde ? null : { situatie: sIdx, stap: jIdx };
      renderSchermB();
      return;
    }
    const li = e.target.closest('li.kr-klikbaar[data-situatie-index]');
    if (!li) return;
    const idx = parseInt(li.dataset.situatieIndex, 10);
    if (Number.isNaN(idx)) return;
    // Klik op de kop (of body buiten de deelstappen) toggle de situatie.
    // Bij sluiten (idx === geopendSituatie) resetten we ook geopendeStap
    // om resterende inline detail-blokken te verwijderen bij heropenen.
    if (state.geopendSituatie === idx) {
      state.geopendSituatie = null;
      state.geopendeStap = null;
    } else {
      state.geopendSituatie = idx;
      state.geopendeStap = null;
    }
    renderSchermB();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const deel = e.target.closest('.kr-deelstap[data-situatie-index][data-stap-index]');
    if (deel) {
      e.preventDefault();
      const sIdx = parseInt(deel.dataset.situatieIndex, 10);
      const jIdx = parseInt(deel.dataset.stapIndex, 10);
      if (Number.isNaN(sIdx) || Number.isNaN(jIdx)) return;
      const zelfde = state.geopendeStap
        && state.geopendeStap.situatie === sIdx
        && state.geopendeStap.stap === jIdx;
      state.geopendeStap = zelfde ? null : { situatie: sIdx, stap: jIdx };
      renderSchermB();
      return;
    }
    const li = e.target.closest('li.kr-klikbaar[data-situatie-index]');
    if (!li) return;
    e.preventDefault();
    const idx = parseInt(li.dataset.situatieIndex, 10);
    if (Number.isNaN(idx)) return;
    if (state.geopendSituatie === idx) {
      state.geopendSituatie = null;
      state.geopendeStap = null;
    } else {
      state.geopendSituatie = idx;
      state.geopendeStap = null;
    }
    renderSchermB();
  });
}

/**
 * ITEM-0130 — bouw de body voor `POST /api/modus/partij-switch`. Puur:
 * geen fetch, geen state. `leveranciersAgb` verschijnt in de body alleen
 * wanneer het een niet-lege string is (AC-9).
 *
 * @param {string} identificator — AGB van de andere aanbieder
 * @param {boolean} speelIkOok — true bij "Ik speel X ook", false bij terugzetten
 * @param {string|undefined|null} leveranciersAgb — eigen AGB van de leverancier
 * @returns {object} body voor de POST
 */
function bouwPartijSwitchBody(identificator, speelIkOok, leveranciersAgb) {
  const body = { identificator, speelIkOok: speelIkOok === true };
  if (typeof leveranciersAgb === 'string' && leveranciersAgb.length > 0) {
    body.leveranciersAgb = leveranciersAgb;
  }
  return body;
}

/**
 * ITEM-0130 — meld een schakelaar-omzetting bij de modus-store. Faalt
 * nooit hard: bij netwerk- of HTTP-fout retourneren we `{ ok:false,
 * fout }` zodat de caller de lokale UI-state gewoon kan bijwerken en
 * een gebruiksvriendelijke melding kan tonen. De caller is
 * verantwoordelijk voor de UI-fallback (AC-13).
 *
 * @param {Function} fetchImpl — fetch-implementatie (dependency-injected voor tests)
 * @param {string} identificator — AGB van de andere aanbieder
 * @param {boolean} speelIkOok — richting van de omzetting
 * @param {string|undefined|null} leveranciersAgb
 * @returns {Promise<{ok:boolean, fout?:string}>}
 */
async function stuurPartijSwitchNaarModus(fetchImpl, identificator, speelIkOok, leveranciersAgb) {
  const body = bouwPartijSwitchBody(identificator, speelIkOok, leveranciersAgb);
  try {
    const res = await fetchImpl('/api/modus/partij-switch', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(body),
    });
    if (!res || !res.ok) {
      const status = res && typeof res.status === 'number' ? res.status : '?';
      return { ok: false, fout: `HTTP ${status}` };
    }
    // ITEM-0156 AC-2 — lees de server-side afgeleide fallback-status uit
    // de response zodat de caller de UI-waarschuwing kan bijwerken zonder
    // een extra call naar `/api/modus/overzicht`.
    let payload = null;
    try {
      if (typeof res.json === 'function') payload = await res.json();
    } catch (_) { payload = null; }
    return {
      ok: true,
      notificatieRouteFallbackNaarSandbox: !!(payload && payload.notificatieRouteFallbackNaarSandbox === true),
    };
  } catch (err) {
    return { ok: false, fout: (err && err.message) ? err.message : 'netwerk-fout' };
  }
}

/**
 * ITEM-0119 — bind clicks op de per-partij `.kr-switch`. Werkt op beide
 * hosting-panelen (scherm A #kr-info-panel + scherm B #kr-partij-
 * overzicht) via een gedelegeerde document-scoped listener op klasse.
 * De keuze wordt in `state.partijOverrides` bewaard en wordt op
 * `POST /api/reis/start` meegestuurd. Ná start wordt de state bevroren
 * (backend heeft de adresboek-records al geschreven).
 *
 * ITEM-0130 — bij elke omzetting (in beide richtingen) wordt de modus-
 * store aangeroepen via `POST /api/modus/partij-switch`. `state.
 * partijOverrides` wordt ALTIJD lokaal bijgewerkt, ook als de API-call
 * mislukt (AC-13, geen crash). De sessie-vlag `heeftSwitchOmzetting`
 * onthoudt dat er iets geschakeld is, zodat het partij-overzicht een
 * download-hint voor het bijgewerkte adresboek toont (AC-10/12).
 */
function bindPartijSchakelaar() {
  document.addEventListener('click', (e) => {
    const seg = e.target.closest('.kr-seg[data-mode]');
    if (!seg) return;
    const wrap = seg.closest('.kr-switch[data-partij-identificator]');
    if (!wrap) return;
    // Blokkeer wijzigingen zodra de reis actief is: de backend heeft de
    // adresboek-records al geschreven met de start-request-shape.
    // Zowel de lokale state-update, de API-call als de download-hint
    // moeten geblokkeerd blijven (AC-14).
    if (state.actieveReis) return;
    const identificator = wrap.dataset.partijIdentificator;
    const mode = seg.dataset.mode; // 'sandbox' | 'jij'
    if (!identificator || (mode !== 'sandbox' && mode !== 'jij')) return;
    const speelIkOok = mode === 'jij';
    const bestaande = state.partijOverrides.filter((o) => o.identificator !== identificator);
    if (speelIkOok) {
      bestaande.push({ identificator, speelIkOok: true });
    }
    // Lokale UI-state ALTIJD eerst bijwerken — ook als de API straks
    // faalt, wil de leverancier de knop zien reageren (AC-13).
    state.partijOverrides = bestaande;
    state.heeftSwitchOmzetting = true;

    // Meld de omzetting bij de modus-store. Fire-and-forget; de UI
    // reageert onmiddellijk. Bij fout tonen we een korte melding.
    stuurPartijSwitchNaarModus(fetch, identificator, speelIkOok, state.leveranciersAgb)
      .then((resultaat) => {
        if (resultaat && resultaat.ok) {
          wisPartijSwitchFoutmelding();
          // ITEM-0156 AC-2 — verwerk de server-side afgeleide fallback-status
          // in de UI-state. Bij `speelIkOok=false` verdwijnt de status voor
          // deze partij (geen waarschuwing meer). Bij `speelIkOok=true` slaan
          // we de vlag op zodat `renderPartijRij` weet of de download-route
          // op de sandbox terugvalt.
          if (speelIkOok) {
            state.partijSwitchStatus = Object.assign({}, state.partijSwitchStatus, {
              [identificator]: {
                notificatieRouteFallbackNaarSandbox: resultaat.notificatieRouteFallbackNaarSandbox === true,
              },
            });
          } else {
            const kopie = Object.assign({}, state.partijSwitchStatus);
            delete kopie[identificator];
            state.partijSwitchStatus = kopie;
          }
          // Re-render partij-overzicht zodat de waarschuwing meteen zichtbaar
          // wordt na het bevestigen door de server (niet pas bij page-load).
          const partijEl2 = $('kr-partij-overzicht');
          if (partijEl2 && state.gekozen) {
            partijEl2.innerHTML = renderPartijOverzicht(state.gekozen, state.partijOverrides, state.heeftSwitchOmzetting, Boolean(state.actieveReis), state.partijSwitchStatus);
          }
          return;
        }
        toonPartijSwitchFoutmelding(resultaat && resultaat.fout ? resultaat.fout : 'onbekend');
      })
      .catch(() => {
        toonPartijSwitchFoutmelding('netwerk-fout');
      });

    // Re-render partij-overzicht + info-panel + tijdlijn (voor de
    // bestemmings-chip in het flow-diagram).
    renderInfoPanel();
    const partijEl = $('kr-partij-overzicht');
    if (partijEl && state.gekozen) {
      // ITEM-0156 herwerk AC-2b — reisActief-vlag ook meegeven bij re-render
      // vanuit de schakelaar-bindings (na een toggle-actie).
      partijEl.innerHTML = renderPartijOverzicht(state.gekozen, state.partijOverrides, state.heeftSwitchOmzetting, Boolean(state.actieveReis), state.partijSwitchStatus);
    }
    if (state.actieveReis) renderSchermB();
  });
}

/**
 * ITEM-0130 — korte, gebruiksvriendelijke foutmelding wanneer de
 * modus-store-call mislukt. Geen crash, geen technische stack-trace.
 * De lokale schakelaar-state is al bijgewerkt; de leverancier weet
 * alleen dat de sandbox de omzetting nog niet heeft geregistreerd en
 * kan het opnieuw proberen door de switch nog eens om te zetten.
 *
 * Rendert een klein inline notice-element aan de bovenkant van het
 * partij-overzicht. Bij een volgende geslaagde omzetting wordt het
 * element weer weggehaald.
 *
 * @param {string} fout — korte technische fout-omschrijving voor console
 */
function toonPartijSwitchFoutmelding(fout) {
  try {
    // eslint-disable-next-line no-console
    console.warn('[reis-switch] modus-store niet bereikbaar:', fout);
  } catch (_) {}
  const partijEl = $('kr-partij-overzicht');
  if (!partijEl) return;
  let notice = partijEl.querySelector('.kr-switch-api-fout');
  if (!notice) {
    notice = document.createElement('div');
    notice.className = 'kr-switch-api-fout alert alert-warning';
    notice.setAttribute('role', 'alert');
    partijEl.insertBefore(notice, partijEl.firstChild);
  }
  notice.textContent =
    'De omzetting is lokaal opgeslagen, maar kon niet worden doorgegeven ' +
    'aan de sandbox. Probeer het zo dadelijk opnieuw door de schakelaar ' +
    'nog eens om te zetten.';
}

/**
 * ITEM-0130 — verwijder een eventueel eerder getoond foutmelding-element
 * uit het partij-overzicht. Aangeroepen na een geslaagde omzetting.
 */
function wisPartijSwitchFoutmelding() {
  const partijEl = $('kr-partij-overzicht');
  if (!partijEl) return;
  const notice = partijEl.querySelector('.kr-switch-api-fout');
  if (notice && notice.parentNode) notice.parentNode.removeChild(notice);
}

function bindDetailSluitKlik() {
  const paneel = $('kr-detail-paneel');
  if (!paneel) return;
  paneel.addEventListener('click', (e) => {
    if (e.target.closest('#kr-detail-sluit')) {
      state.geopendSituatie = null;
      renderSchermB();
    }
  });
}

/**
 * ITEM-0140 fase 3d — AC-15: delegated click-handler voor de recordID-
 * kopieerknop (en toekomstige `.kr-kopieer-btn`-knoppen in de detail-
 * blokken). Leest `data-kopieer-value` en delegeert naar de globale
 * `kopieer(tekst, knop)`-helper uit app.js:276 (zelfde toast-gedrag als
 * andere kopieerknoppen in het portaal).
 *
 * Document-level delegatie: nieuwe knoppen die render-cycli opleveren
 * (bijv. na poll-update) hebben geen aparte binding nodig.
 */
function bindKopieerKnoppen() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.kr-kopieer-btn');
    if (!btn) return;
    const waarde = btn.dataset.kopieerValue;
    if (typeof waarde !== 'string' || waarde.length === 0) return;
    const kopieerFn = (typeof window !== 'undefined' && typeof window.kopieer === 'function')
      ? window.kopieer
      : (typeof kopieer === 'function' ? kopieer : null);
    if (kopieerFn) {
      kopieerFn(waarde, btn);
    }
  });
}

function bindNieuweReisKnop() {
  const knop = $('kr-nieuw');
  if (!knop) return;
  knop.addEventListener('click', () => {
    state.actieveReis = null;
    state.geopendSituatie = null;
    state.geopendeStap = null;
    // ITEM-0119 — reset schakelaar-state bij nieuwe reis.
    state.partijOverrides = [];
    // ITEM-0130 — de sessie-vlag hoort bij de vorige reis; op "Nieuwe reis"
    // start de leverancier opnieuw en verdwijnt de download-hint (AC-12).
    state.heeftSwitchOmzetting = false;
    try { localStorage.removeItem(LS_KEY); } catch (_) {}
    toonScherm('A');
    // Herstel selectie leeg voor een frisse start.
    state.gekozen = null;
    renderCatalogusLijst();
    renderInfoPanel();
    renderStartKnop();
  });
}

// ── ITEM-0103 · fase 4 — Tab-navigatie, wis-bevestiging, herbekijk ──

function bindTabs() {
  const huidige = $('kr-tab-huidige');
  const eerdere = $('kr-tab-eerdere');
  if (huidige) {
    huidige.addEventListener('click', () => {
      // Terug naar A of B afhankelijk van actieve reis.
      state.herbekijk = null;
      state.wisBevestiging = false;
      toonScherm(state.actieveReis ? 'B' : 'A');
    });
  }
  if (eerdere) {
    eerdere.addEventListener('click', () => {
      state.herbekijk = null;
      state.wisBevestiging = false;
      toonScherm('E');
      renderSchermE();
    });
  }
}

function bindHistorieLijstKlik() {
  const el = $('kr-historie-lijst');
  if (!el) return;
  el.addEventListener('click', (e) => {
    // ITEM-0155 fase A AC 3 — twee acties per record:
    //   - "bekijk verloop →" opent de tegel-strip read-only (archief) →
    //     state.herbekijkModus = 'verloop'
    //   - "rapport →" opent het herbouwde rapport (frame 3) →
    //     state.herbekijkModus = 'rapport'
    const actie = e.target.closest('[data-historie-actie]');
    if (actie) {
      state.herbekijkModus = actie.dataset.historieActie === 'rapport' ? 'rapport' : 'verloop';
      state.herbekijk = actie.dataset.historieKey;
      renderSchermE();
      return;
    }
    const btn = e.target.closest('[data-historie-key]');
    if (!btn) return;
    // Klik op de lijst-tekst (zonder actie-knop): default verloop-mode.
    state.herbekijkModus = 'verloop';
    state.herbekijk = btn.dataset.historieKey;
    renderSchermE();
  });
}

function bindHerbekijkTerugKnop() {
  const knop = $('kr-herbekijk-terug');
  if (!knop) return;
  knop.addEventListener('click', () => {
    state.herbekijk = null;
    renderSchermE();
  });
}

function bindWisHistorieKnop() {
  const wisKnop     = $('kr-wis-historie');
  const okKnop      = $('kr-wis-bevestig-ok');
  const annuleerKnop = $('kr-wis-bevestig-annuleer');
  if (wisKnop) {
    wisKnop.addEventListener('click', () => {
      state.wisBevestiging = true;
      renderSchermE();
    });
  }
  if (annuleerKnop) {
    annuleerKnop.addEventListener('click', () => {
      state.wisBevestiging = false;
      renderSchermE();
    });
  }
  if (okKnop) {
    okKnop.addEventListener('click', () => {
      wisHistorie();
      // Vergeet in-memory opgeslagen-set zodat een lopende reis na wissen
      // opnieuw kan worden bewaard bij haar volgende terminale hit.
      state.opgeslagenReizen = new Set();
      state.wisBevestiging = false;
      state.herbekijk = null;
      renderSchermE();
    });
  }
}

// ── Verrijk-helper: catalogus-metadata (casusNaam, fixtureRef) ────────
// De server-side snapshot bevat alleen het interne casustype ('A', 'C', …).
// De UI én de rapport-generator hebben na ITEM-0149 fase C behoefte aan
// casusNaam ('Casus 03A') en fixtureRef ('03A'). Deze helper injecteert
// die twee velden uit `state.catalogus` — géén server-round-trip.
function _verrijkMetCatalogus(snap) {
  if (!snap || typeof snap !== 'object') return snap;
  const entry = Array.isArray(state.catalogus)
    ? state.catalogus.find((r) => r.casustype === snap.casustype)
    : null;
  if (!entry) return snap;
  return {
    ...snap,
    casusNaam:  entry.casusNaam  || snap.casusNaam  || '',
    fixtureRef: entry.fixtureRef || snap.fixtureRef || '',
  };
}

// ── Poll-loop ────────────────────────────────────────────────────────
function startPollen() {
  stopPollen();
  state.pollTimer = setInterval(async () => {
    const agb = state.actieveReis ? state.actieveReis.leveranciersAgb : null;
    if (!agb) { stopPollen(); return; }
    try {
      const snap = await haalStatus(agb);
      if (!snap || snap._leeg) return;
      state.actieveReis = _verrijkMetCatalogus(snap);
      renderSchermB();
      if (TERMINAL_STATUSES.has(snap.status)) {
        // ITEM-0103 · fase 4 — bewaar afgeronde reis in scherm-E-historie
        // vóór het opruimen van de lopende-reis-sleutel (AC-1/AC-2).
        slaTerminaleReisOp(state.actieveReis);
        stopPollen();
        try { localStorage.removeItem(LS_KEY); } catch (_) {}
      }
    } catch (err) {
      console.error('[ketentest-reis] poll:', err);
    }
  }, POLL_MS);
}

function stopPollen() {
  if (state.pollTimer) {
    clearInterval(state.pollTimer);
    state.pollTimer = null;
  }
}

// ── Sessie-herstel ───────────────────────────────────────────────────
async function probeerSessieHerstel() {
  let bewaarde = null;
  try { bewaarde = localStorage.getItem(LS_KEY); } catch (_) {}
  if (!bewaarde) return false;
  try {
    const snap = await haalStatus(bewaarde);
    if (!snap || snap._leeg) {
      // Sessie bestaat niet meer server-side → localStorage opruimen.
      try { localStorage.removeItem(LS_KEY); } catch (_) {}
      return false;
    }
    // Niet-terminale status → direct scherm B.
    if (!TERMINAL_STATUSES.has(snap.status)) {
      state.actieveReis = _verrijkMetCatalogus(snap);
      state.leveranciersAgb = bewaarde;
      toonScherm('B');
      renderSchermB();
      startPollen();
      return true;
    }
    // Terminale status → localStorage opruimen (indicator "bewaard" hoort weg).
    try { localStorage.removeItem(LS_KEY); } catch (_) {}
    return false;
  } catch (err) {
    console.error('[ketentest-reis] herstel:', err);
    return false;
  }
}

// ── Init ─────────────────────────────────────────────────────────────
async function initPagina() {
  // Reset state bij (her)navigatie zodat een tweede bezoek clean start.
  state.catalogus = [];
  state.gekozen = null;
  state.leveranciersAgb = '';
  state.actieveReis = null;
  state.geopendSituatie = null;
  state.geopendeStap = null;
  state.herbekijk = null;
  state.wisBevestiging = false;
  state.opgeslagenReizen = new Set();
  state.partijOverrides = [];
  stopPollen();
  toonScherm('A');

  // 1. Catalogus laden.
  const foutBlok  = $('kr-lijst-fout');
  const foutTekst = $('kr-lijst-fout-tekst');
  try {
    const cat = await haalCatalogus();
    state.catalogus = Array.isArray(cat) ? cat : [];
    if (foutBlok) foutBlok.style.display = 'none';
  } catch (err) {
    if (foutBlok) foutBlok.style.display = '';
    if (foutTekst) foutTekst.textContent = `Catalogus laden mislukt: ${err.message || err}`;
  }

  // ITEM-0156 AC-2 — status van reeds actieve partij-switches ophalen zodat
  // de adresboek-waarschuwing ook bij page-load zichtbaar is (dus niet
  // uitsluitend direct na een toggle-actie). Faalt nooit hard: bij fout
  // blijft `state.partijSwitchStatus` leeg en toont de UI geen waarschuwing.
  try {
    state.partijSwitchStatus = await haalPartijSwitchStatus();
  } catch (_) {
    state.partijSwitchStatus = {};
  }

  // ITEM-0158 — Read-only aansluit-indicator: haal LR + PEP tegelijk op
  // uit de gedeelde mode-store en render beide pills (scherm A én reis).
  // Bediening leeft uitsluitend op "Software aansluiten".
  try {
    const [pepAan, lrAan] = await Promise.all([haalPepSwitch(), haalLrSwitch()]);
    renderAansluitIndicator(pepAan, lrAan);
    // Bewaar de reis-snapshot-stand van LR voor de strip-dimming en
    // de coherentie-eis in AC-D3 (indicator + strip uit dezelfde bron).
    state.lrAanSnapshot = lrAan === true;
    state.pepAanSnapshot = pepAan === true;
  } catch (_) {
    renderAansluitIndicator(true, false);
    state.lrAanSnapshot = false;
    state.pepAanSnapshot = true;
  }

  // ITEM-0149 fase B AC-B6 — URL-parameter `casustype` uitlezen. Bij
  // match op een casustype in de catalogus wordt de bijbehorende reis
  // voorgeselecteerd. Geen match of ontbrekende param: pagina laadt
  // normaal zonder fout.
  try {
    if (typeof window !== 'undefined' && window.location && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      const preType = params.get('casustype');
      if (preType) {
        const match = state.catalogus.find((r) => r.casustype === preType);
        if (match) {
          state.gekozen = match;
          state.leveranciersAgb = casusAgbUitReis(match);
        }
      }
    }
  } catch (_) { /* URL-parse-fout: negeer stil */ }

  renderCatalogusLijst();
  renderInfoPanel();
  renderStartKnop();

  // 2. Bindings.
  bindCatalogusKlik();
  bindStartKnop();
  bindStopKnop();
  bindNieuweReisKnop();
  // ITEM-0102 · fase 3b — klik-to-detail voor scherm C1/C2/C3.
  bindTijdlijnKlik();
  bindDetailSluitKlik();
  // ITEM-0106 — stap-strip klik-navigatie.
  bindStapStripKlik();
  // ITEM-0153 fase A/B — stap-paneel-voet-navigatie + foutstate-actieknoppen.
  bindStapPaneelNav();
  // ITEM-0153 fase B AC-B2 — clientside secondenteller voor de statusregel.
  startStatusregelTimer();
  // ITEM-0119 — per-partij bestemmings-schakelaar (mockup §2).
  bindPartijSchakelaar();
  // ITEM-0140 fase 3d — kopieerknoppen op recordID (AC-15) en toekomstige
  // ID-blokken. Document-level delegatie zodat poll-re-render blijft werken.
  bindKopieerKnoppen();
  // ITEM-0103 · fase 4 — tab-navigatie + historie-bindings voor scherm E.
  bindTabs();
  bindHistorieLijstKlik();
  bindHerbekijkTerugKnop();
  bindWisHistorieKnop();

  // 3. Sessie-herstel (AC-14).
  await probeerSessieHerstel();
}

// Expose de init-functie op window (app.js hangt hem daar aan).
if (typeof window !== 'undefined') {
  window.init_ketentest_reis = initPagina;
  window._krInitFn = initPagina;
  // ITEM-0201 — stabiele window-export van de vier pure render-helpers voor
  // hergebruik door losse-situatie-testen.js (bronhouder-UX-herontwerp
  // "Registreer record" in ketentest-reis-stijl). Alleen deze vier: de rest
  // van de module blijft privé voor de reis-pagina. Preload van dit bestand
  // in index.html geeft losse-situatie-testen toegang, dankzij de
  // double-load-guard hoger in dit bestand (window._krLoaded). Geen
  // duplicatie van renderers: één bron van waarheid voor de veldtabel-stijl.
  window.KetentestReis = {
    renderVeldTabel,
    nuJijTekst,
    NU_JIJ_TEKSTEN,
    formatFixtureWaarde,
    veldKlassificatie,
  };
  // ITEM-0106 — test-hooks voor Playwright. Non-normatief: alleen gebruikt
  // in end-to-end tests om DOM-render te bewijzen zonder een 30+ seconden-
  // reis te draaien. Bevat GEEN mutations of interne API's — alleen
  // getters/setters op state en herhaal-bare render-triggers.
  // ITEM-0155 fase B AC 17 (f) — legacy _krTest-aliassen renderStapStrip/
  // renderTijdlijn zijn verwijderd; de wrapper-functies bestaan niet meer.
  // Playwright-tests gebruiken de canonieke renderStappenStrip/renderStapPaneel.
  window._krTest = {
    getState:        () => state,
    setState:        (patch) => Object.assign(state, patch || {}),
    renderSchermB,
    renderStappenStrip,
    renderStapPaneel,
    renderEindoordeel,
    downloadRapport,
  };
}

// ── CommonJS-export voor unit-tests ──────────────────────────────────
// In Node is `typeof window === 'undefined'` → deze module wordt zonder
// DOM geladen. Alleen pure helpers zijn testbaar (memory
// reference_service_unit_test_patroon).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    _internal: {
      FLOW_LABEL,
      STAPTYPE_KLASSE,
      staptypeLabel,
      staptypeKlasse,
      flowLabel,
      reisPadFormatter,
      casusAgbUitReis,
      tijdlijnStatus,
      // ITEM-0104 — status→weergave-mapping helpers (wachten ≠ fail).
      tijdlijnCategorie,
      tijdlijnLabel,
      tijdlijnMetaKlasse,
      detailBlokVoorSituatie,
      eindoordeelSamenvatting,
      escapeHtml,
      // ITEM-0102 · fase 3b — pure helpers voor C1/C2/C3/D.
      VELDCATALOGUS_C3,
      VELD_KLASSEN,
      veldTabellenVoorFlowId,
      ackStatusLabel,
      // ITEM-0139 fase 2 — Nu-jij-teksten + veldklassificatie helpers.
      NU_JIJ_TEKSTEN,
      NU_JIJ_TEKST_FALLBACK,
      nuJijTekst,
      AUTO_VELD_KLASSIFICATIE,
      VELD_CHIP_LABELS,
      veldKlassificatie,
      veldChipLabel,
      // ITEM-0140 fase 3d — bron-entiteit-afleiding voor 'overgenomen'-velden.
      _bronEntiteitVoorOvergenomen,
      // ITEM-0124 — S7 veld-instructie percentage (honderdste procenten → raw + mens-notatie).
      S7_FIXTURE_VELDEN,
      formatToewijzingPercentageInstructie,
      bouwFlowDiagramS7,
      // ITEM-0136 — fixture-waarde-formatters + codelijst-labels voor de
      // 5e "Waarde"-kolom in renderVeldTabel.
      CODELIJST_LABELS,
      formatFixtureWaarde,
      renderNotificatieBlok,
      renderRaadpleegBlok,
      // ITEM-0141 4c — queryId → operatie-naam (bron: spec-frontmatter).
      queryOperatieNaam,
      // ITEM-0141 4e AC-24 — éénmalige eindoordeel-transitie (idempotent).
      applyEindoordeelTransitie,
      _eindoordeelTransitieToegepast,
      renderVerschilBlok,
      renderVeldTabel,
      renderEindoordeel,
      _bestandsnaamRapport,
      // ITEM-0106 — leesbaar HTML-rapport + string-render van _jsonBlok.
      _rapportHtml,
      // ITEM-0155 fase A — rapport-helpers (pure, DOM-loos).
      _rapportGespeeldTekst,
      _rapportKaartSectie,
      _rapportKaartSectieAfgekeurd,
      _rapportKaartFeitGeslaagd,
      _rapportToonVerzoek,
      _rapportDuiding,
      _jsonBlok,
      // ITEM-0155 fase B AC 17 (e) — _renderKaartStripHtml/_kaartPositie/
      // _kaartBadge/renderStapStrip/renderTijdlijn zijn uit de source
      // verwijderd. Hun functionaliteit is opgegaan in de reisstap-tegels
      // (_renderStappenStripHtml/renderStappenStrip/renderStapPaneel).
      // ITEM-0153 fase A/B — nieuwe reisstap-tegel + stap-paneel-helpers.
      wieHandeltAfleiding,
      tegelStatusAfleiding,
      overgeslagenUitleg,
      statusregelFaseAfleiding,
      reisstapVergrendeld,
      _renderStappenStripHtml,
      renderStappenStrip,
      renderStapPaneel,
      _stapPaneelContextLabel,
      _renderStatusregel,
      _renderVerlopenFoutstate,
      _renderRaadplegingFoutstate,
      renderCasuslijnStrip,
      updateBreadcrumb,
      // ITEM-0153 fase C — AGB-brug + vervolgcasus.
      agbBrugZin,
      _renderVervolgblokHtml,
      // ITEM-0110 — deelstap-render-helpers (pure, DOM-loos).
      deelstapRijenVoorSituatie,
      _renderDeelstapRij,
      _renderDeelstapDetail,
      _renderBronhouderRaadpleegBlok,
      // ITEM-0147 Fase C — regeltoetsings-render (pure, DOM-loos).
      _renderRegeltoetsingBlok,
      _verzamelRegeltoetsingRijen,
      _rapportRegeltoetsingBlok,
      _rapportKaartSectieInhoudOvertreden,
      // ITEM-0137 — transparantie-render-helpers (pure, DOM-loos).
      _renderBronhouderTransparantie,
      _renderStapTransparantie,
      _renderAfnemerTransparantie,
      _renderOpvangTransparantie,
      // ITEM-0140 fase 3a — bronhouder-ontvangst + notificatie-ack.
      _renderBronhouderOntvangstTransparantie,
      _renderNotificatieAckTransparantie,
      // ITEM-0140 fase 3d — delegated kopieerknop-handler (AC-15).
      bindKopieerKnoppen,
      _transparantieRouteLabel,
      _transparantieTokenSectie,
      _stapnaamVoorRaadpleeg,
      _statusIndicator,
      // ITEM-0103 · fase 4 — historie-helpers.
      LS_HISTORIE_KEY,
      datumLabel,
      voegReisToeAanHistorie,
      leesHistorie,
      wisHistorie,
      schrijfHistorie,
      bouwReisRecord,
      historieOordeel,
      renderHistorieLijst,
      renderHistorieHerbekijk,
      // ITEM-0119 — flow-diagrammen, partij-overzicht, schakelaar, mismatch.
      FLOW_DIAGRAM,
      S7_FIXTURE_VELDEN,
      partijRolLabel,
      partijNaamOfIdentificator,
      partijBestemming,
      renderRoutingLegenda,
      renderPartijRij,
      renderPartijOverzicht,
      // ITEM-0140 fase 3c — read-only rail-partijen (rechter context-rail).
      renderRailPartijen,
      // ITEM-0130 — download-hint + modus-store-integratie voor de switch.
      renderPartijSwitchDownloadHint,
      // ITEM-0156 herwerk AC-2b — mid-reis toggle informatietekst.
      renderMidReisToggleInfo,
      // ITEM-0156 herwerk AC-2 — adresboek-fallback-waarschuwing bij partij-rij.
      renderPartijAdresboekWaarschuwing,
      haalPartijSwitchStatus,
      bouwPartijSwitchBody,
      stuurPartijSwitchNaarModus,
      // ITEM-0157 Fase D — PEP-switch helpers.
      haalPepSwitch,
      // ITEM-0158 — LR-switch helpers + read-only aansluit-indicator.
      // De bediening van beide schakelaars is verhuisd naar
      // "Software aansluiten"; hier resteren alleen read-only lezers.
      haalLrSwitch,
      renderAansluitIndicator,
      _bestemmingsChip,
      groepeerSituatiesVoorKaarten,
      bouwFlowDiagram,
      bouwFlowDiagramS7,
      renderFlowDiagram,
      renderMismatchChip,
    },
  };
}

}
