// ═══════════════════════════════════════════════════════════════════
// opvang-runner.js — Orchestreer opvang-run met externe leverancier
// (ITEM-0077 Fase 4 — AC 12..14)
// ───────────────────────────────────────────────────────────────────
// Volledige lus voor de thin-slice FLOW-ZA-01 / BR:
//
//   1. TRIGGER — de sandbox stuurt via de bestaande `triggerEchtEnd2End`-
//      keten (adresboek → token → PEP `/notificatie`) een notificatie naar
//      het notificatie-endpoint van de leverancier. Adresboek wijst naar
//      `{leveranciersAgb}_NOTIFICATIE_TST` (zie onboarding-pagina in Fase 5).
//
//   2. ACK — we wachten tot de leverancier HTTP 200 antwoordt op zijn
//      notificatie-endpoint. Uitblijven → `ackStatus: 'timeout'`.
//
//   3. OPVANG — per stap (strikt in-volgorde) lezen we de opvang-buffer via
//      `wachtOpOpvang(agb, { correlatieVar, correlatieWaarde, vanafIndex,
//      tijdvensterMs })`. Cursor voorkomt collision bij dezelfde
//      correlatieWaarde (GAP-2 opgelost).
//
//   4. MATCH — `matchStap({ stapDef, inboundEntry, agb })` valideert de
//      opgevangen body tegen de flow-definitie.
//
//   5. CHAIN — stap 3 gebruikt `wlzIndicatieID` uit de response van stap 1
//      (jsonpad-extractie via de bestaande `raadpleger.jsonpad`).
//
//   6. RAPPORTAGE — per stap {status, queryId, fout?, capturedAt}. Status-
//      waarden per stap: `ontvangen_geldig` / `ontvangen_ongeldig` /
//      `niet_ontvangen`. Bij `ontvangen_ongeldig` of `niet_ontvangen` breekt
//      de flow af; resterende stappen worden NIET gewacht.
//
// Buiten scope (thin-slice): meerdere gelijktijdige runs, vrije-volgorde,
// FLOW-ZA-02..08, LR/regiehouder. Voor die uitbreidingen erven latere
// flows het opvang-contract kosteloos.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const fetchClient = require('../fetch-client');

const registry     = require('./registry');
const opvangBuf    = require('./opvang-ontvanger');
const { matchStap }= require('./opvang-matcher');
const raadpleger   = require('./raadpleger');
const triggerMod   = require('./trigger');
const runner       = require('./runner');
const mockGraphqlMod = require('../mock-graphql');

// ═══════════════════════════════════════════════════════════════════
// ITEM-0102 · fase 3b — per-stap verwacht-vs-werkelijk voor scherm C2
// ───────────────────────────────────────────────────────────────────
// De reis-UI (scherm C2, raadpleeg-stap) toont per stap de verwachte
// GraphQL-query + variabelen náást de werkelijke query + variabelen die
// de leverancier heeft verstuurd. Bij afwijking rendert scherm C2 een
// verschillenanalyse — één rij per afwijkende key.
//
// De opvang-runner is de enige bron die tegelijk de spec-verwachting
// (`stapDef.queryTemplate`, `stapDef.operatienaam`, fixture-variabelen)
// EN het opgevangen verzoek in handen heeft. We rijgen daarom bij elke
// hit-push (`ontvangen_geldig`, `ontvangen_ongeldig` match-fail,
// `ontvangen_ongeldig` chain-fail) vier extra velden aan het stap-record:
//   - verwachteQuery       : stapDef.queryTemplate
//   - werkelijkeQuery      : hit.entry.request?.query
//   - verwachteVariabelen  : fixtureVarsVoorStap (correlatie + fixture)
//   - werkelijkeVariabelen : hit.entry.request?.variables
// Bij `ontvangen_ongeldig` ook `verschil[]` — op VARIABELE-NIVEAU: per
// afwijkende key in verwachteVariabelen vs werkelijkeVariabelen één
// entry `{veld, verwacht, werkelijk}`; operatienaam-mismatch → een
// extra entry `{veld:'operatienaam', verwacht, werkelijk}`.
//
// Backward-compat: bestaande stap-record-velden (`stap, queryId, status,
// capturedAt, fout, reden`) blijven ongewijzigd. Statussen
// `overgeslagen`, `niet_ontvangen` en `tijdslimiet_overschreden` krijgen
// NIET de nieuwe velden — er is geen hit om te vergelijken.
// ═══════════════════════════════════════════════════════════════════

/**
 * Diep-gelijk voor variabele-vergelijking. Behandelt null/undefined als
 * gelijk (beide "afwezig") en gebruikt JSON-stringify voor objecten en
 * arrays. Bewust minimalistisch: variabelen zijn ondiepe scalars, of in
 * uitzonderingen een array van objecten (bijv. subjectList).
 */
// ISO 8601 datum-tijd mét expliciete tijdzone (Z of ±hh:mm). Alleen dan is
// het moment eenduidig en mogen twee schrijfwijzen als gelijk gelden:
// 2026-05-07T09:00:00.000+02:00 en 2026-05-07T07:00:00.000Z zijn hetzelfde
// moment. Zonder tijdzone blijft het een gewone tekstvergelijking.
const DATUMTIJD_MET_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;
function _zelfdeMoment(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (!DATUMTIJD_MET_ZONE.test(a) || !DATUMTIJD_MET_ZONE.test(b)) return false;
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  return !Number.isNaN(ta) && ta === tb;
}

function _diepGelijk(a, b) {
  if (a === b) return true;
  if (a == null && b == null) return true;
  if (a == null || b == null) return false;
  if (_zelfdeMoment(a, b)) return true;
  if (typeof a !== 'object' && typeof b !== 'object') return false;
  try { return JSON.stringify(a) === JSON.stringify(b); }
  catch (_) { return false; }
}

/**
 * Bereken de verschil-lijst tussen verwachte en werkelijke variabelen.
 * Per key in de UNION die niet diep-gelijk is → één entry. Wanneer
 * `operatienaamMismatch === true` volgt een extra entry met
 * `veld: 'operatienaam'`.
 *
 * @param {object} verwacht  — { <naam>: <waarde>, ... }
 * @param {object} werkelijk — { <naam>: <waarde>, ... }
 * @param {object} [opts]
 * @param {boolean} [opts.operatienaamMismatch]
 * @param {string}  [opts.opNaamVerwacht]
 * @param {string}  [opts.opNaamWerkelijk]
 * @returns {Array<{veld:string, verwacht:*, werkelijk:*}>}
 */
function berekenVerschil(verwacht, werkelijk, opts = {}) {
  const uit = [];
  const v = verwacht || {};
  const w = werkelijk || {};
  const keys = new Set([...Object.keys(v), ...Object.keys(w)]);
  for (const key of keys) {
    if (!_diepGelijk(v[key], w[key])) {
      uit.push({ veld: key, verwacht: v[key], werkelijk: w[key] });
    }
  }
  if (opts.operatienaamMismatch) {
    uit.push({
      veld:      'operatienaam',
      verwacht:  opts.opNaamVerwacht,
      werkelijk: opts.opNaamWerkelijk,
    });
  }
  return uit;
}

/**
 * Bouw verwachte + werkelijke query + variabelen voor één stap. `hit` is
 * het `wachtOpOpvang`-resultaat; `stapDef` de flow-stap-definitie;
 * `fixtureData` en `chainedVars` leveren de expected variabelen.
 * Retourneert vier velden die additief op het stap-record worden gezet
 * en (optioneel) een `operatienaamMismatch`-vlag voor `berekenVerschil`.
 */
function _bouwStapVerwachting({ stapDef, fixtureData, chainedVars, hit }) {
  const werkelijkeQuery = hit?.entry?.request?.query || null;
  const werkelijkeVariabelen = hit?.entry?.request?.variables || null;
  const verwachteQuery = stapDef.queryTemplate || null;

  // Verwachte variabelen: fixture + chainedVars, gefilterd op de
  // verplichte variabelen van de stap-def. Zo is de vergelijking scherp
  // op de spec-verwachting — extra keys die de leverancier meestuurt
  // vallen als "verwacht undefined" op, wat scherm C2 correct rendert.
  let verwachteVariabelen = null;
  try {
    const gemerged = { ...(fixtureData || {}) };
    // fixture-mapping via runner.fixtureVarsVoorStap: die accepteert
    // `raadpleging`-object en levert een netjes gemapped variabelen-map.
    const fixtureVars = runner.fixtureVarsVoorStap(stapDef, gemerged) || {};
    verwachteVariabelen = { ...fixtureVars };
    // Chain-variabelen (bv. wlzIndicatieID uit stap 1) overrulen de
    // fixture-fallback wanneer beschikbaar.
    //
    // ITEM-0197 — filter chain-sleutels op de door de stap-def GEDECLAREERDE
    // variabelen (`fixtureVars` = de sleutels uit `verplichteVariabelen` van
    // de gekozen variant). Zonder deze filter lekken sleutels als
    // `wlzIndicatieID` (chain-uitvoer van stap 1) in de verwachting van
    // stap 2 (QBR-0003-ZA) die de variabele niet declareert; de vergelijker
    // markeert het dan vals als "ontbreekt". Voor stappen die de variabele
    // wél declareren (bv. QIR-0002-ZA in stap 3) blijft de chain-override
    // werken want de sleutel is dan aanwezig in `fixtureVars`.
    if (chainedVars) {
      for (const [k, v] of Object.entries(chainedVars)) {
        if (v != null && (k in fixtureVars)) verwachteVariabelen[k] = v;
      }
    }
  } catch (_) {
    verwachteVariabelen = null;
  }

  // Operatienaam-vergelijking: spec-verwachting is stapDef.operatienaam;
  // werkelijk uit de query-string van de leverancier.
  const opNaamVerwacht  = stapDef.operatienaam || null;
  const opNaamWerkelijk = raadpleger.parseOperatienaam(werkelijkeQuery);
  const operatienaamMismatch =
    opNaamVerwacht != null && opNaamWerkelijk != null &&
    opNaamVerwacht !== opNaamWerkelijk;

  return {
    verwachteQuery,
    werkelijkeQuery,
    verwachteVariabelen,
    werkelijkeVariabelen,
    opNaamVerwacht,
    opNaamWerkelijk,
    operatienaamMismatch,
  };
}

/**
 * ITEM-0155 fase A AC 1 — kap een geserialiseerd antwoord af op de
 * 50 KB-grens (51 200 tekens). Bij overschrijding wordt de eerste
 * 51 200 tekens bewaard en een marker toegevoegd zodat de leverancier
 * weet dat het antwoord ingekort is. Pure functie, DOM-loos.
 */
const AFKAP_MARKER_ANTWOORD = '\n[antwoord ingekort — eerste 50 KB bewaard]';
const AFKAP_GRENS_ANTWOORD = 51200;
function _afkapAntwoord(str) {
  if (typeof str !== 'string') return '';
  if (str.length <= AFKAP_GRENS_ANTWOORD) return str;
  return str.slice(0, AFKAP_GRENS_ANTWOORD) + AFKAP_MARKER_ANTWOORD;
}

/**
 * ITEM-0155 fase A AC 1 — serialiseer `hit.entry.response?.data` naar
 * een string (JSON) en kap deze af op de 50 KB-grens. Null bij afwezig
 * response.data. Wordt door de drie hit-push-punten aangeroepen zodat
 * ITEM-0155 archief-teruglezen een bewaard antwoord kan tonen.
 */
function _serialiseerWerkelijkAntwoord(hit) {
  const data = hit && hit.entry && hit.entry.response ? hit.entry.response.data : undefined;
  if (data === undefined || data === null) return null;
  try {
    const raw = typeof data === 'string' ? data : JSON.stringify(data);
    return _afkapAntwoord(raw);
  } catch (err) {
    return `[antwoord kon niet worden geserialiseerd: ${String(err && err.message || err)}]`;
  }
}

/**
 * ITEM-0137 fase 3 — bouw transparantie-velden voor een opgevangen
 * hit-stap-record. Puur, DOM-loos, injecteerbaar in tests.
 *
 * De inbound-headers en response-status komen uit `bouwCaptureEntry`
 * (pep/src/opvang-capture.js). De opvangEndpoint is afgeleid van
 * register + ctx.pepMockBaseUrl zodat hij niet als string-literal in de
 * runner staat (ITEM-0137 AC-13).
 *
 * ITEM-0193 — additief uitgebreid met `werkelijkToken` (raw Authorization-
 * header, doorgaans "Bearer <JWT>") en `werkelijkeHeaders` (volledige
 * inbound-headers-object). De losse-situatie-testen-UI (Test-tab, Token- en
 * Headers-sectie) leest deze om de "Jouw software"-cellen te vullen. De
 * PEP-uitbreiding in `bouwCaptureEntry` (ITEM-0193) legt beide bronnen vast.
 * Wanneer een header afwezig is: veld = null (geen crash, geen verzonnen data).
 *
 * Stap-records met status `niet_ontvangen`, `overgeslagen`,
 * `neutraal_optioneel` en `tijdslimiet_overschreden` krijgen deze
 * velden NIET — deze helper wordt daar niet aangeroepen (er is geen
 * `hit`).
 *
 * @param {object} stapDef  — flow-stap-definitie (register nodig)
 * @param {object} hit      — `wachtOpOpvang`-resultaat met `entry.request/response`
 * @param {object} ctx      — flow-context (pepMockBaseUrl nodig)
 * @returns {{viaPep:true, opvangEndpoint:string|null, inboundTraceId:string|null, inboundHttpStatus:number|null, werkelijkToken:string|null, werkelijkeHeaders:object|null}}
 */
function _opvangTransparantieVoorStap(stapDef, hit, ctx) {
  const register = stapDef?.register || null;
  const base = (ctx && ctx.pepMockBaseUrl) || '';
  const opvangEndpoint = (register && base)
    ? `${base}/${register}-opvang/graphql`
    : null;
  const inboundHeaders = hit?.entry?.request?.headers || {};
  const inboundTraceId = inboundHeaders['x-b3-traceid']
                      || inboundHeaders['X-B3-TraceId']
                      || null;
  const inboundHttpStatus = (hit?.entry?.response?.status != null)
    ? hit.entry.response.status
    : null;
  // ITEM-0193 — Authorization-header (raw "Bearer <JWT>"). Express lowercased
  // headers, dus `authorization`-key is de norm; `Authorization` als fallback
  // voor spy-clients die niet-genormaliseerde input geven.
  const werkelijkToken = inboundHeaders.authorization
                      || inboundHeaders.Authorization
                      || null;
  // ITEM-0193 — volledige inbound-headers-object (zoals door `bouwCaptureEntry`
  // bewaard). null bij ontbrekend request-object (geen crash, eerlijke leeg-
  // toestand voor de UI).
  const werkelijkeHeaders = hit?.entry?.request?.headers || null;
  return {
    viaPep: true,
    opvangEndpoint,
    inboundTraceId,
    inboundHttpStatus,
    werkelijkToken,
    werkelijkeHeaders,
  };
}

/**
 * Bepaal de correlatieWaarde voor een stap.
 *
 *  - Stap 1 en 2 correleren op de bemiddelingspecificatieID uit de trigger.
 *  - Stap 3 correleert op de wlzIndicatieID die uit stap 1 gechaind wordt.
 *  - Anders: undefined (moet fail geven).
 *
 * @param {object} stapDef
 * @param {object} triggerPayload  — bouwTriggerPayload-uitvoer
 * @param {object} chainedVars     — accumulerende chain-uitvoer per stap
 * @returns {*}
 */
function correlatieWaardeVoorStap(stapDef, triggerPayload, chainedVars) {
  if (!stapDef.correlatieVar) return undefined;
  if (stapDef.correlatieVar === 'bemiddelingspecificatieID') {
    // Trigger-recordID is `Bemiddelingspecificatie/{UUID}` — strip prefix.
    const rid = triggerPayload?.subjectList?.[0]?.recordID || '';
    const m = rid.match(/^Bemiddelingspecificatie\/(.+)$/);
    return m ? m[1] : null;
  }
  if (stapDef.correlatieVar === 'regiehouderID') {
    // ITEM-0082 AC-6 — Trigger-recordID is `Regiehouder/{UUID}` (A-REGIEH-NIEUW).
    // Strip de `Regiehouder/`-prefix; per-trigger-payload komt via de runner
    // die per atoom-entry de bijbehorende payload doorgeeft.
    const rid = triggerPayload?.subjectList?.[0]?.recordID || '';
    const m = rid.match(/^Regiehouder\/(.+)$/);
    return m ? m[1] : null;
  }
  if (stapDef.correlatieVar === 'bemiddelingspecificatieIDInformatief') {
    // ITEM-0085 AC-5 — Trigger-recordID is `Bemiddelingspecificatie/{UUID}`
    // (A-INFORMATIEF, notificatie over informatieve bemspec van andere ZA).
    // Extractie-logica is identiek aan de `bemiddelingspecificatieID`-case;
    // alleen de sleutel waarop in de vendor-request wordt gecorreleerd
    // verschilt (QLR-0001-ZA gebruikt `$bemiddelingspecificatieIDInformatief`).
    const rid = triggerPayload?.subjectList?.[0]?.recordID || '';
    const m = rid.match(/^Bemiddelingspecificatie\/(.+)$/);
    return m ? m[1] : null;
  }
  // Chaining (bv. wlzIndicatieID uit stap-1 response).
  return chainedVars?.[stapDef.correlatieVar];
}

/**
 * ITEM-0082 — atomen-lijst voor een flow (enkelvoudig pad ongewijzigd).
 * Bij `flow.triggers[]` levert elke entry een atoom; anders één atoom uit
 * `flow.trigger` + `flow.verwachteRaadplegingen`.
 *
 * ITEM-0105 AC-10 — propageer `optioneel: e.optioneel || false` naast de
 * bestaande velden. Zonder deze copy is `atoom.optioneel` in de atoom-lus
 * altijd `undefined`, en is het `neutraal_optioneel`-pad dode code
 * ongeacht de markering in `flow-s1.js`/`flow-s2.js`.
 */
function _atomenVoorFlow(flow) {
  if (Array.isArray(flow.triggers) && flow.triggers.length > 0) {
    return flow.triggers.map(e => ({
      trigger:        e.trigger,
      recordIdPrefix: e.recordIdPrefix,
      verwachteRaadplegingen: e.verwachteRaadplegingen || [],
      optioneel:      e.optioneel || false,   // ← ITEM-0105 AC-10
    }));
  }
  return [{
    trigger:        flow.trigger,
    recordIdPrefix: 'Bemiddelingspecificatie',
    verwachteRaadplegingen: flow.verwachteRaadplegingen || [],
    optioneel:      false,
  }];
}

/**
 * Voer een opvang-run uit voor één flow en één leverancier-AGB.
 *
 * @param {object} flow                — registry-flow-object (met correlatieVar/volgorde)
 * @param {string} leveranciersAgb     — AGB van de leverancier
 * @param {object} ctx                 — build via `bouwContext({mode:'echt', ...})`
 * @param {object} [injecties]         — test-injectie (buffer, matcher, trigger)
 * @returns {Promise<object>}          — flow-record met stappen + statussen
 */
async function voerOpvangRunUit(flow, leveranciersAgb, ctx, injecties = {}) {
  const buf        = injecties.buffer || opvangBuf;
  const doMatch    = injecties.matchStap || matchStap;
  const doTrigger  = injecties.triggerFn || triggerMod.trigger;
  const bouwPayload = injecties.bouwTriggerPayload || triggerMod.bouwTriggerPayload;
  const bouwFixture = injecties.bouwFixtureData || runner.bouwFixtureData;
  // ITEM-0079: alias-API-injectie zodat unit-tests de mock-graphql-module
  // kunnen stubben zonder require.cache-manipulatie.
  const mockGraphql = injecties.mockGraphql || mockGraphqlMod;

  const start = Date.now();
  const record = {
    flowId:    flow.id,
    modus:     'opvang',
    status:    'pass',
    ackStatus: null,
    stappen:   [],
    duurMs:    0,
    tijdvensterMs: flow.tijdvensterMs,
  };

  // ── ITEM-0079: AGB-alias voor de duur van deze run ──
  // De externe leverancier heeft een eigen AGB die niet in de fixture-set
  // voorkomt. Zonder deze alias zou de vendor-query op de mock-BR een
  // lege lijst retourneren en zou stap 1 als `ontvangen_ongeldig` worden
  // gerapporteerd (chain-veld ontbreekt). We mappen daarom
  // `leveranciersAgb → flow.virtueleZaAgb` (= fixture-instelling van casus
  // 01A). De alias wordt in het `finally`-blok altijd verwijderd,
  // ongeacht pass, fail of exception, zodat er geen lek is naar
  // `/mock/br/graphql` of andere opvang-runs (AC-8/9).
  //
  // Sinds "echte registers leidend" geldt de alias alleen nog met
  // REGISTER_WERELD=mock. Tegen de echte registers ziet een ander AGB de
  // casusgegevens niet: dan stopt de run met een duidelijke melding
  // (register-wereld.controleerCasusAgb). De routes weigeren dit al vooraf;
  // dit is de vangnet-tak voor andere aanroepers.
  const fixtureAgb = flow.virtueleZaAgb;
  const agbMelding = require('../register-wereld').controleerCasusAgb(leveranciersAgb, fixtureAgb, ctx && ctx.env);
  if (agbMelding) {
    record.status = 'fail';
    record.fout = agbMelding;
    record.duurMs = Date.now() - start;
    return record;
  }
  let aliasGeregistreerd = false;
  if (fixtureAgb && leveranciersAgb && leveranciersAgb !== fixtureAgb) {
    mockGraphql.registerOpvangAgbAlias(leveranciersAgb, fixtureAgb);
    aliasGeregistreerd = true;
  }

  try {

  // Reset buffer voor deze run (voorkomt cross-run vervuiling; buiten scope
  // van thin-slice: gelijktijdige runs). Test-injecties kunnen dit
  // uitschakelen (`skipBufferReset: true`) om entries vooraf te injecteren.
  if (!injecties.skipBufferReset) {
    buf.resetBuffer();
  }

  // Fixture-data voor de trigger-payload. Adresboek-lookup gebruikt
  // `{leveranciersAgb}_NOTIFICATIE_TST` (via triggerEchtEnd2End); de
  // fixture bepaalt bemiddelingspecificatieID, uzovi (afzender-ZK), etc.
  let fixtureData;
  try {
    fixtureData = bouwFixture(ctx.fixtures, flow.fixtureRef, leveranciersAgb);
  } catch (err) {
    record.status = 'fail';
    record.fout = `Fixture-lookup mislukt: ${err.message}`;
    record.duurMs = Date.now() - start;
    return record;
  }

  // ITEM-0082 — atomen-lijst (enkelvoudig pad ongewijzigd; meervoudig pad
  // itereert over `flow.triggers[]`). De atoom-payload wordt per iteratie
  // gebouwd; alle atomen delen `chainedVars` en één gedeeld tijdvenster.
  const atomen = _atomenVoorFlow(flow);
  const isMulti = Array.isArray(flow.triggers) && flow.triggers.length > 0;
  if (isMulti) record.acks = [];

  const chainedVars = {};
  let cursorIndex = 0;
  let stapCounter = 0;
  let flowAfgebroken = false;

  for (const atoom of atomen) {
    if (flowAfgebroken) break;

    // ── Payload per atoom (single of multi) ──
    const triggerPayload = isMulti
      ? require('./trigger').bouwTriggerPayloadVoorAtoom(atoom, fixtureData)
      : bouwPayload({ flow, fixtureData });

    // ── 1. TRIGGER ──
    let triggerUit;
    try {
      triggerUit = await doTrigger({ flow, payload: triggerPayload, ctx });
    } catch (err) {
      record.status = 'fail';
      record.ackStatus = record.ackStatus || 'trigger-fout';
      record.fout = `Trigger-fout: ${err.message}`;
      if (isMulti) record.acks.push({ trigger: atoom.trigger, ackStatus: 'trigger-fout', fout: err.message });
      record.duurMs = Date.now() - start;
      return record;
    }
    record.triggerHttpStatus = triggerUit.httpStatus;   // laatste; multi telt `acks`
    // ITEM-0194 · Blok A — ackDetail bewaart óók het adresboek-record dat de
    // trigger heeft gebruikt (`triggerUit.adresboek`). Analoog aan de
    // referentie-runner (runner.js r354). Zonder dit veld valt de "Jouw
    // software"-adrescel in `_bouwAckUitklap` (losse-situatie-testen.js)
    // terug op het referentie-adres, wat het verkeerde endpoint toont.
    // Additief; bestaande velden ongewijzigd.
    const ackDetail = {
      request:     triggerUit.request || null,
      httpStatus:  triggerUit.httpStatus ?? null,
      response:    triggerUit.ackBody ?? null,
      adresRecord: triggerUit.adresboek || null,
    };
    record.ackDetail = ackDetail;

    // ── 2. ACK ──
    if (triggerUit.httpStatus === 200) {
      if (!record.ackStatus) record.ackStatus = 'pass';
      if (isMulti) record.acks.push({ trigger: atoom.trigger, ackStatus: 'pass', ackDetail });
    } else if (triggerUit.httpStatus === null || triggerUit.httpStatus === undefined) {
      // ITEM-0105 AC-11 — ACK-timeout op een OPTIONEEL atoom is neutraal.
      // Spec (UCBR-0009): "kan raadplegen" + precondition regierol. De
      // leverancier is niet per definitie regiehouder; ACK-timeout kan
      // legitiem zijn ("notificatie leidde niet tot een raadpleging").
      // Markeer de stappen van dit atoom als `neutraal_optioneel`, breek
      // NIET af en zet `record.status` NIET op 'fail' — de atoom-lus
      // loopt door naar het volgende atoom.
      if (atoom.optioneel === true) {
        if (isMulti) record.acks.push({
          trigger: atoom.trigger, ackStatus: 'timeout-optioneel', ackDetail,
        });
        for (const stapDef of (atoom.verwachteRaadplegingen || [])) {
          stapCounter += 1;
          record.stappen.push({
            stap: stapCounter, queryId: stapDef.queryId,
            status: 'neutraal_optioneel',
            reden: 'Optionele notificatie niet ge-ACK-t (leverancier is geen regiehouder)',
            verwachteQuery: stapDef.queryTemplate || null,
          });
        }
        continue;
      }
      record.ackStatus = 'timeout';
      record.status = 'fail';
      record.fout = `Notificatie-ack niet ontvangen`;
      if (isMulti) record.acks.push({ trigger: atoom.trigger, ackStatus: 'timeout', ackDetail });
      record.duurMs = Date.now() - start;
      return record;
    } else {
      // AC-12 — non-200 = leverancier reageerde expliciet met een fout.
      // Optionaliteit beschermt tegen "niet getriggerd", niet tegen
      // "fout getriggerd" → altijd fail, ook bij `optioneel: true`.
      record.ackStatus = 'non-200';
      record.status = 'fail';
      record.fout = `Notificatie-ack HTTP ${triggerUit.httpStatus} (verwacht 200 van leverancier)`;
      if (isMulti) record.acks.push({ trigger: atoom.trigger, ackStatus: 'non-200', ackDetail });
      record.duurMs = Date.now() - start;
      return record;
    }

    // ── 3. OPVANG per stap (strikt in-volgorde) ──
    const stappen = atoom.verwachteRaadplegingen || [];
    for (const stapDef of stappen) {
      stapCounter += 1;
      const stapNr = stapCounter;
      // ITEM-0102 · fase 3b — verwachte-context altijd toevoegen aan het
      // stap-record. `verwachteQuery` en `verwachteVariabelen` zijn een
      // vaste spec-verwachting die de UI ook wil tonen wanneer er geen
      // leverancier-verzoek is aangekomen (dan verschijnt aan de rechter-
      // kant "geen verzoek ontvangen" in scherm C2). Werkelijke velden
      // komen pas erbij zodra er een hit is (zie verder onder).
      const verwachteVarsBasis = (() => {
        try {
          const fx = { ...(fixtureData || {}) };
          const fixtureVars = runner.fixtureVarsVoorStap(stapDef, fx) || {};
          const v = { ...fixtureVars };
          // ITEM-0197 — zie toelichting in `_bouwStapVerwachting`. Filter
          // chain-sleutels op de door de stap-def gedeclareerde variabelen
          // zodat statussen `niet_ontvangen`, `overgeslagen` en
          // `neutraal_optioneel` dezelfde spec-scherpe verwachting krijgen
          // als `ontvangen_*`.
          if (chainedVars) {
            for (const [k, val] of Object.entries(chainedVars)) {
              if (val != null && (k in fixtureVars)) v[k] = val;
            }
          }
          return v;
        } catch (_) { return null; }
      })();

      // ITEM-0085 AC-4 — per-stap LR-schakelaar-skip. Symmetrisch met
      // runner.js (r. 303-309): bij LR-uit een stap met `lrAfhankelijk:true`
      // niet in de buffer verwachten én niet op wachten. Cursor NIET
      // voortbewegen (er is geen inbound entry). Vóór de tijdvenster-check
      // zodat de skip niet als TIJDSLIMIET_OVERSCHREDEN wordt geadministreerd.
      if (stapDef.lrAfhankelijk === true && !ctx.lrAan) {
        record.stappen.push({
          stap: stapNr, queryId: stapDef.queryId,
          status: 'overgeslagen',
          duurMs: 0,
          reden: 'LR-schakelaar UIT — stap.lrAfhankelijk=true',
          verwachteQuery:      stapDef.queryTemplate || null,
          verwachteVariabelen: verwachteVarsBasis,
        });
        continue;
      }
      const restMs = Math.max(0, flow.tijdvensterMs - (Date.now() - start));
      if (restMs === 0) {
        record.stappen.push({
          stap: stapNr, queryId: stapDef.queryId,
          status: 'niet_ontvangen',
          fout: 'TIJDSLIMIET_OVERSCHREDEN',
          verwachteQuery:      stapDef.queryTemplate || null,
          verwachteVariabelen: verwachteVarsBasis,
        });
        record.status = 'fail';
        flowAfgebroken = true;
        break;
      }

      const cw = correlatieWaardeVoorStap(stapDef, triggerPayload, chainedVars);
      if (cw == null) {
        record.stappen.push({
          stap: stapNr, queryId: stapDef.queryId,
          status: 'niet_ontvangen',
          fout: `Kan correlatieWaarde voor '${stapDef.correlatieVar}' niet bepalen (chain-invoer ontbreekt)`,
          verwachteQuery:      stapDef.queryTemplate || null,
          verwachteVariabelen: verwachteVarsBasis,
        });
        record.status = 'fail';
        flowAfgebroken = true;
        break;
      }

      const hit = await buf.wachtOpOpvang(leveranciersAgb, {
        correlatieVar:    stapDef.correlatieVar,
        correlatieWaarde: cw,
        vanafIndex:       cursorIndex,
        tijdvensterMs:    restMs,
        pollMs:           25,
      });
      if (!hit) {
        // ITEM-0105 AC-11 — geen inbound raadpleging op een OPTIONEEL atoom
        // is neutraal ("notificatie leidde niet tot een raadpleging"). Zet
        // `record.status` NIET op fail; markeer de stap als
        // `neutraal_optioneel` en beëindig de stap-lus voor dit atoom (de
        // atoom-lus loopt door naar het volgende atoom).
        if (atoom.optioneel === true) {
          record.stappen.push({
            stap: stapNr, queryId: stapDef.queryId,
            status: 'neutraal_optioneel',
            reden: `Optionele raadpleging niet ontvangen binnen tijdvenster (${stapDef.correlatieVar}=${cw})`,
            verwachteQuery:      stapDef.queryTemplate || null,
            verwachteVariabelen: verwachteVarsBasis,
          });
          break;
        }
        record.stappen.push({
          stap: stapNr, queryId: stapDef.queryId,
          status: 'niet_ontvangen',
          fout: `Geen leverancier-request opgevangen op ${stapDef.correlatieVar}=${cw} binnen tijdvenster`,
          verwachteQuery:      stapDef.queryTemplate || null,
          verwachteVariabelen: verwachteVarsBasis,
        });
        record.status = 'fail';
        flowAfgebroken = true;
        break;
      }
      // Cursor voortbewegen zodat stap N+1 alleen entries ná deze match ziet.
      cursorIndex = hit.index + 1;

      // ── 4. MATCH ──
      const uit = doMatch({
        stapDef,
        inboundEntry: hit.entry,
        agb: leveranciersAgb,
      });
      // ITEM-0102 · fase 3b — verwacht-vs-werkelijk voor scherm C2.
      // Hit-push-punten (match-fail, geldig, chain-fail) krijgen alle
      // vier extra velden; `verschil[]` alleen bij `ontvangen_ongeldig`.
      const verw = _bouwStapVerwachting({ stapDef, fixtureData, chainedVars, hit });

      // ITEM-0137 fase 3 — transparantie-context. Voor hit-stap-records
      // additief: `viaPep:true`, `opvangEndpoint`, `inboundTraceId`
      // (uit de PEP-capture-headers, bouwCaptureEntry) en `inboundHttpStatus`
      // (proxy-response die de leverancier kreeg). Geen PEP-wijziging: alles
      // zit al in `hit.entry` via `bouwCaptureEntry`.
      const opvangTransparantie = _opvangTransparantieVoorStap(stapDef, hit, ctx);
      // ITEM-0155 fase A AC 1 — werkelijkAntwoord additief per stap-record
      // (geserialiseerde response-body, 50 KB afkap). Wordt door archief-
      // teruglezen (renderHistorieHerbekijk) getoond onder "Antwoord (bewaard)".
      // Bestaande records zonder dit veld renderen een backward-compat-placeholder.
      const werkelijkAntwoord = _serialiseerWerkelijkAntwoord(hit);

      if (uit.status === 'fail') {
        const verschil = berekenVerschil(
          verw.verwachteVariabelen,
          verw.werkelijkeVariabelen,
          {
            operatienaamMismatch: verw.operatienaamMismatch,
            opNaamVerwacht:       verw.opNaamVerwacht,
            opNaamWerkelijk:      verw.opNaamWerkelijk,
          },
        );
        record.stappen.push({
          stap: stapNr, queryId: uit.queryId,
          status: 'ontvangen_ongeldig',
          fout: uit.fout,
          capturedAt: hit.entry.capturedAt,
          verwachteQuery:       verw.verwachteQuery,
          werkelijkeQuery:      verw.werkelijkeQuery,
          verwachteVariabelen:  verw.verwachteVariabelen,
          werkelijkeVariabelen: verw.werkelijkeVariabelen,
          verschil,
          ...opvangTransparantie,
          werkelijkAntwoord,
        });
        record.status = 'fail';
        flowAfgebroken = true;
        break;
      }
      record.stappen.push({
        stap: stapNr, queryId: uit.queryId,
        status: 'ontvangen_geldig',
        capturedAt: hit.entry.capturedAt,
        verwachteQuery:       verw.verwachteQuery,
        werkelijkeQuery:      verw.werkelijkeQuery,
        verwachteVariabelen:  verw.verwachteVariabelen,
        werkelijkeVariabelen: verw.werkelijkeVariabelen,
        ...opvangTransparantie,
        werkelijkAntwoord,
      });

      // ── 5. CHAIN — extract wlzIndicatieID uit stap 1 response voor stap 3 ──
      if (stapDef.chainOutput) {
        const waarde = raadpleger.jsonpad(hit.entry.response?.data, stapDef.chainOutput.field);
        if (waarde == null) {
          // Chain-fail: zelfde verwacht-vs-werkelijk-context maar met
          // een aparte verschil-lijst met één entry over het chain-veld.
          record.stappen.push({
            stap: stapNr, queryId: uit.queryId,
            status: 'ontvangen_ongeldig',
            fout: `Chain-veld '${stapDef.chainOutput.field}' niet gevonden in response`,
            verwachteQuery:       verw.verwachteQuery,
            werkelijkeQuery:      verw.werkelijkeQuery,
            verwachteVariabelen:  verw.verwachteVariabelen,
            werkelijkeVariabelen: verw.werkelijkeVariabelen,
            verschil: [{
              veld:      `response.${stapDef.chainOutput.field}`,
              verwacht:  '(waarde niet null)',
              werkelijk: null,
            }],
            ...opvangTransparantie,
            werkelijkAntwoord,
          });
          record.status = 'fail';
          flowAfgebroken = true;
          break;
        }
        chainedVars[stapDef.chainOutput.targetVar] = waarde;
      }
    }
  }

  record.duurMs = Date.now() - start;
  return record;

  } finally {
    // ITEM-0079: alias strikt per run — altijd wissen, ook bij fail,
    // timeout of exception. Idempotent bij herhaald aanroepen.
    if (aliasGeregistreerd) {
      mockGraphql.clearOpvangAgbAlias(leveranciersAgb);
    }
  }
}

module.exports = {
  voerOpvangRunUit,
  correlatieWaardeVoorStap,
  // ITEM-0102 · fase 3b — pure helpers voor unit-tests van scherm C2.
  berekenVerschil,
  _bouwStapVerwachting,
  // ITEM-0137 fase 3 — pure helper voor transparantie-velden op hit-records.
  _opvangTransparantieVoorStap,
  // ITEM-0155 fase A AC 1 — afkap-helper voor werkelijkAntwoord.
  _afkapAntwoord,
  _serialiseerWerkelijkAntwoord,
  AFKAP_GRENS_ANTWOORD,
  AFKAP_MARKER_ANTWOORD,
};
