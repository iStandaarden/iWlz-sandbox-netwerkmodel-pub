// ═══════════════════════════════════════════════════════════════════
// reis-sessie.js — In-memory reis-sessie voor de ketentest-reis
// (ITEM-0100, Reis-engine 2b · fase 2b)
// ───────────────────────────────────────────────────────────────────
// De reis-sessie houdt de lopende voortgang van één ketentest-reis
// bij. Het patroon is overgenomen van
// `bronhouder-luister-sessie.js` (ITEM-0096):
//   - één sessie in een module-scoped Map (key = leveranciers-AGB);
//   - lazy timeout (geen actieve timer);
//   - injecteerbare klok (`nu`-parameter) voor deterministische tests.
//
// Belangrijke velden per sessie:
//   - casustype               : 'A'..'I'
//   - leveranciersAgb         : AGB van de zorgaanbieder-leverancier
//   - cursor                  : index van de eerstvolgende situatie
//   - resultaten              : per afgeronde situatie een record
//   - gecorreleerdeIDs        : bemiddelingspecificatieID + wlzIndicatieID +
//                               anker (fixtureRef, virtueleZaAgb),
//                               eenmalig via `bouwFixtureData` bij start
//   - bronhouderBufferCursor  : cursor op de FIFO-buffer per AGB in
//                               `bronhouder-ontvanger.js#perAgb`. Bij start
//                               initialiseren op de HUIDIGE bufferlengte,
//                               zodat pre-reis-notificaties worden
//                               overgeslagen (analoog aan `volgendeIndex`
//                               in bronhouder-luister-sessie).
//   - status                  : 'actief' | 'gestopt' | 'verlopen' | 'voltooid'
//   - startedAt / stopAt      : epoch-ms
//
// De reis-sessie hergebruikt `maakSynthetischeOntvanger` uit
// `bronhouder-luister-sessie.js` (geëxporteerd op regel 227). We
// exporteren hem hier door zodat callers alleen deze module hoeven
// te importeren.
//
// Buiten scope (net als ITEM-0096): persistentie over server-herstart
// (in-memory volstaat) en meerdere gelijktijdige reizen voor dezelfde
// AGB (dubbele start reset conform AC-5).
// ═══════════════════════════════════════════════════════════════════

'use strict';

const luisterSessie = require('../bronhouder-luister-sessie');
const runner        = require('./runner');
const reisDefinitie = require('./reis-definitie');

// 4 uur veiligheids-timeout. Een reis kan lang wachten op de
// leverancier (handmatige bronhouder-stappen zonder tijdslimiet), maar
// een vergeten sessie ruimen we op om geheugen te sparen.
const SESSIE_DUUR_MS = 4 * 60 * 60 * 1000;

// Map<agb, sessie>. Sleutel = leverancier-AGB (string). Er is per AGB
// maximaal één actieve reis.
const sessies = new Map();

// Standaard-bufferLezer: leest de buffer van bronhouder-ontvanger.js.
// We wrappen in een functie om circulaire require's te voorkomen en om
// de import te vermijden wanneer alleen unit-tests met een injectie draaien.
function defaultBufferLezer(agb) {
  const ontvanger = require('../bronhouder-ontvanger');
  return ontvanger._internal.perAgbView().get(agb) || [];
}

/**
 * Bereken de gecorreleerde IDs uit het anker via `bouwFixtureData`. Dit
 * gebeurt eenmalig bij `startReis`; alle situaties in de reis delen
 * dezelfde ID-set (rode draad `bemiddelingspecificatieID`).
 */
function _bepaalGecorreleerdeIDs(fixtures, anker) {
  const data = runner.bouwFixtureData(fixtures, anker.fixtureRef, anker.virtueleZaAgb);
  return {
    bemiddelingspecificatieID: data.bemiddelingspecificatieID,
    wlzIndicatieID:            data.wlzIndicatieID,
    fixtureRef:                anker.fixtureRef,
    virtueleZaAgb:             anker.virtueleZaAgb,
  };
}

/**
 * Start een nieuwe reis voor de opgegeven leverancier + casustype. Een
 * bestaande sessie voor dezelfde AGB wordt overschreven (AC-5).
 *
 * @param {object} opts
 * @param {string} opts.casustype              — 'A'..'I'
 * @param {string} opts.leveranciersAgb        — AGB (sleutel)
 * @param {object} opts.fixtures               — fixtures/index-object (br/ir/lr/registry)
 * @param {Function} [opts.bufferLezer]        — agb => Array<entry>, default: bronhouder-ontvanger
 * @param {number}   [opts.nu]                 — klok-injectie
 * @param {string[]} [opts.externGespeeldRollen] — ITEM-0118 AC-5. Lijst van
 *   partijRollen (bv. `['andere-aanbieder']`) die de leverancier zelf speelt.
 *   Situaties met een `partijRol` in deze lijst worden door de reis-runner
 *   auto-neutraal gemarkeerd (buffer-wait wordt overgeslagen), omdat de
 *   bijbehorende notificatie niet naar de sandbox gaat.
 * @returns {object} sessie-snapshot (copy, geen live-referentie)
 */
function startReis({ casustype, leveranciersAgb, fixtures, bufferLezer, nu, externGespeeldRollen, lrAan }) {
  if (!casustype || typeof casustype !== 'string') {
    throw new Error('startReis: casustype (string) verplicht');
  }
  if (!leveranciersAgb || typeof leveranciersAgb !== 'string') {
    throw new Error('startReis: leveranciersAgb (string) verplicht');
  }
  if (!fixtures) {
    throw new Error('startReis: fixtures verplicht');
  }
  const reis = reisDefinitie.getReis(casustype);
  if (!reis) {
    throw new Error(`startReis: onbekend casustype '${casustype}'`);
  }

  const lezer = typeof bufferLezer === 'function'
    ? bufferLezer
    : defaultBufferLezer;

  // AC-5: bronhouderBufferCursor = huidige bufferlengte. Analoog aan
  // volgendeIndex = bufferLengte in bronhouder-luister-sessie:startSessie.
  // Alleen notificaties die NA reis-start binnenkomen tellen mee.
  const bufferLengte = (lezer(leveranciersAgb) || []).length;

  const gecorreleerdeIDs = _bepaalGecorreleerdeIDs(fixtures, reis.anker);

  const t = typeof nu === 'number' ? nu : Date.now();
  // ITEM-0118 AC-5 — sanitize + dedup de externGespeeldRollen-lijst. Alleen
  // strings, geen dubbelen. De reis-runner gebruikt deze lijst om per
  // situatie te bepalen of hij de opvang moet overslaan.
  const rollen = Array.isArray(externGespeeldRollen)
    ? Array.from(new Set(externGespeeldRollen.filter((r) => typeof r === 'string' && r.length > 0)))
    : [];
  const sessie = {
    casustype,
    leveranciersAgb,
    cursor:                 0,
    resultaten:             [],
    gecorreleerdeIDs,
    bronhouderBufferCursor: bufferLengte,
    externGespeeldRollen:   rollen,
    // ITEM-0158 — snapshot van de LR-schakelaar bij reis-start. De
    // reis-runner leest deze waarde en niet de live mode-store, zodat
    // de strip-dimming (UI) en het overslaan (runner) voor een gegeven
    // reis-run altijd dezelfde stand gebruiken (AC-D3).
    // Default `true` voor backward-compat: bestaande callers die
    // `startReis` zonder `lrAan`-arg aanroepen krijgen de volledige
    // reis (inclusief bronhouder/informerend). Alleen server.js
    // `/api/reis/start` geeft expliciet de mode-store-stand mee.
    lrAan:                  lrAan !== false,
    status:                 'actief',
    startedAt:              t,
    stopAt:                 t + SESSIE_DUUR_MS,
    totaalSituaties:        reis.situaties.length,
  };
  sessies.set(leveranciersAgb, sessie);
  // Bewaar de lezer per sessie zodat de reis-runner er zonder aparte
  // opzoek-omweg bij kan. Niet in het snapshot: functies horen niet in
  // een JSON-responsemodel thuis.
  sessie._bufferLezer = lezer;
  return _snapshot(sessie);
}

/**
 * Lees de reis-sessie voor een leverancier. Werkt met of zonder AGB-key:
 * wanneer `agb` wordt weggelaten pakt hij de EERSTE (en enige) sessie —
 * de reis-UI kent nog geen multi-AGB-scenario. Retourneert null wanneer
 * er geen sessie is.
 *
 * @param {string} [agb]
 * @param {object} [opts]
 * @param {number} [opts.nu] — klok-injectie (lazy expiry-check)
 * @returns {object|null}
 */
function getReisSessie(agb, opts = {}) {
  const sessie = _resolveSessie(agb);
  if (!sessie) return null;
  const t = typeof opts.nu === 'number' ? opts.nu : Date.now();
  if (sessie.status === 'actief' && t >= sessie.stopAt) {
    // Lazy expiry: verlopen is een terminale toestand.
    sessie.status = 'verlopen';
  }
  return _snapshot(sessie);
}

/**
 * Interne variant die de live-sessie retourneert (geen kopie). Alleen
 * voor gebruik binnen deze module en de reis-runner (die de sessie
 * muteert: cursor++, bufferCursor++, resultaten.push).
 */
function _leesLive(agb) {
  return _resolveSessie(agb);
}

function _resolveSessie(agb) {
  if (agb) return sessies.get(agb) || null;
  // Voor de reis-UI is er maximaal één actieve sessie tegelijk; pak de
  // eerste. Bij multi-tenant uitbreiding zal de UI expliciet een AGB
  // meegeven.
  const eerste = sessies.values().next();
  return eerste.done ? null : eerste.value;
}

/**
 * Stop de reis-sessie handmatig. Volgende polls retourneren 'gestopt'.
 *
 * @param {string} [agb]
 * @returns {object|null} snapshot van de gestopte sessie, of null wanneer
 *   er geen sessie was.
 */
function stopReis(agb) {
  const sessie = _resolveSessie(agb);
  if (!sessie) return null;
  sessie.status = 'gestopt';
  return _snapshot(sessie);
}

/**
 * Reset alle reizen (test-hook).
 */
function resetReis() {
  sessies.clear();
}

/**
 * Voeg een record toe aan de resultaten van de sessie en hoog de cursor
 * op. Interne helper voor de reis-runner.
 *
 * ITEM-0105 AC-3/AC-4 — idempotent per `situatieIndex` + cursor-clamp:
 *   - Als `sessie.resultaten` al een entry heeft met dezelfde
 *     `record.situatieIndex`, wordt de push overgeslagen en de cursor
 *     niet verhoogd. Dit is de laatste vangnet-guard bovenop `_inFlight`
 *     voor de theoretische race waarbij twee polls exact-gelijktijdig de
 *     lock passeren.
 *   - `cursor` wordt na ophogen begrensd op `totaalSituaties`
 *     (`Math.min(cursor + 1, totaalSituaties)`). Status 'voltooid' wordt
 *     uitsluitend gezet wanneer `cursor === totaalSituaties` na een
 *     GELDIGE push (dus niet bij een dedup-hit).
 *
 * @param {object} sessie      — live sessie-object
 * @param {object} record      — situatie-record ({situatieIndex, ...})
 * @returns {boolean}          — true als er daadwerkelijk gepusht is;
 *                               false bij dedup-hit (idempotentie).
 */
function _registreerAfgerondeSituatie(sessie, record) {
  const nieuweIndex = typeof record?.situatieIndex === 'number'
    ? record.situatieIndex
    : null;
  // Dedup: als de resultaten-array al een entry met deze situatieIndex
  // bevat, is deze registratie een duplicaat (twee parallelle verwerkingen).
  // Niet pushen, cursor niet ophogen — de eerste registratie is bindend.
  if (nieuweIndex != null &&
      sessie.resultaten.some(r => r && r.situatieIndex === nieuweIndex)) {
    return false;
  }
  sessie.resultaten.push(record);
  // AC-4 cursor-clamp: nooit voorbij totaalSituaties.
  sessie.cursor = Math.min(sessie.cursor + 1, sessie.totaalSituaties);
  if (sessie.cursor === sessie.totaalSituaties) {
    sessie.status = 'voltooid';
  }
  // ITEM-0112 — post-registratie hook: leveringID vullen zodra S8 GESLAAGD.
  // MOET ná de push staan zodat het snapshot van de zojuist afgeronde situatie
  // en de bijbehorende gecorreleerde-IDs consistent zijn.
  _updateLeveringIDNaS8(sessie, record);
  return true;
}

/**
 * ITEM-0112 — vul `leveringID` in de gecorreleerde-IDs-snapshot na een
 * geslaagde S8-LEVERING-START-situatie.
 *
 * Bron (geverifieerd):
 *   - flow-s8-start.js declareert `bronhouderRaadpleging.queryId = QLR-0006-ZK`
 *     die `leveringperiode.levering.leveringID` teruglevert
 *     (spec: iwlz-specs/leveringsregister-1/graphql/schema.md, type Levering.leveringID: UUID!).
 *   - `bronhouder-runner.js` slaat de gematchte leveringperiode op in
 *     `runnerRecord.stappen[nr=3].record`; via reis-runner staat dit in
 *     `record.runnerRecord`.
 *   - We slaan de bare UUID op, spiegel-symmetrisch met bemiddelingspecificatieID
 *     en wlzIndicatieID (geen `Levering/`-prefix).
 *
 * Anti-fallback: geen `|| null` op ontbrekend veld (memory
 * reference_null_fallback_anti_patroon). Ontbrekend `leveringID` bij een
 * GESLAAGD-eindoordeel is een spec-inbreuk van de leverancier-LR
 * (Levering.leveringID is `UUID!`). We loggen een waarschuwing en laten
 * `leveringID` afwezig, zodat de UI de placeholder blijft tonen — geen
 * verzonnen waarde.
 *
 * @param {object} sessie  — live sessie-object
 * @param {object} record  — reis-record dat zojuist is geregistreerd
 */
function _updateLeveringIDNaS8(sessie, record) {
  if (!record || record.flowId !== 'S8-LEVERING-START') return;
  if (record.status !== 'pass') return;
  const rr = record.runnerRecord;
  if (!rr || rr.eindoordeel !== 'GESLAAGD') return;
  const stappen = Array.isArray(rr.stappen) ? rr.stappen : [];
  const stap3 = stappen.find((s) => s && s.nr === 3);
  const leveringperiode = stap3 ? stap3.record : null;
  const leveringID = leveringperiode
    && leveringperiode.levering
    && leveringperiode.levering.leveringID;
  if (typeof leveringID === 'string' && leveringID.length > 0) {
    sessie.gecorreleerdeIDs.leveringID = leveringID;
    return;
  }
  // Anti-fallback: NIET zetten. Log als diagnostiek — GESLAAGD zonder
  // leveringID betekent dat de leverancier-LR een spec-conforme UUID! niet
  // heeft geleverd.
  // eslint-disable-next-line no-console
  console.warn(
    '[reis-sessie] S8-LEVERING-START GESLAAGD maar leveringID ontbreekt in ' +
    'QLR-0006-ZK-response — placeholder blijft in UI staan'
  );
}

/**
 * ITEM-0105 AC-1/AC-2 — synchrone in-flight-lock per sessie.
 *
 * Semantiek: één actieve verwerking per sessie. Wanneer een tweede poll
 * arriveert terwijl de eerste nog loopt, moet die tweede poll de huidige
 * snapshot retourneren zonder `verwerkVolgendeSituaties` opnieuw te
 * starten. De flag zit op de live sessie (niet op het snapshot) zodat
 * hij niet naar de HTTP-client lekt.
 *
 * Node.js garandeert atomiciteit van deze synchrone check+set (event
 * loop draait één callback tegelijk); tussen `if (sessie._inFlight)` en
 * `sessie._inFlight = true` kan geen andere microtaak inbreken.
 *
 * @param {string} [agb]
 * @returns {boolean} true als de lock verkregen is; false bij bestaande
 *   in-flight, geen sessie of niet-actieve sessie.
 */
function _tryAcquireInFlight(agb) {
  const sessie = _resolveSessie(agb);
  if (!sessie) return false;
  if (sessie._inFlight === true) return false;
  sessie._inFlight = true;
  return true;
}

/**
 * ITEM-0105 AC-2 — vrijgeven van de in-flight-lock. Idempotent en
 * defensief: geen sessie → no-op. Wordt door de aanroeper in een
 * `finally`-blok geplaatst, zodat de flag ook bij een exception in de
 * verwerking altijd gewist wordt.
 */
function _releaseInFlight(agb) {
  const sessie = _resolveSessie(agb);
  if (sessie) sessie._inFlight = false;
}

/**
 * Reserveer een bronhouder-buffer-evaluatie: lees de cursor-waarde en
 * hoog hem VÓÓR de await op. Analoog aan `reserveerEvaluatie` in
 * bronhouder-luister-sessie.js:162. Zo voorkomen we double-evaluation
 * bij twee opeenvolgende bronhouder-situaties in dezelfde reis (AC-11).
 *
 * @param {object} sessie
 * @returns {number} de gereserveerde index (oude waarde)
 */
function _reserveerBronhouderIndex(sessie) {
  const index = sessie.bronhouderBufferCursor;
  sessie.bronhouderBufferCursor += 1;
  return index;
}

/**
 * Kopieer een sessie voor externe consumers (route-response, tests).
 * Functie-velden worden uitgesloten.
 *
 * ITEM-0119 fase 2 — `bufferMismatch` wordt door de reis-runner gezet
 * wanneer de FIFO-buffer een entry bevat waarvan het eventType niet
 * matcht met de verwachte trigger van de actieve situatie. Vorm:
 * `{ verwacht, ontvangen, ontvanger }` of `null`. De UI toont dan een
 * informatieve amber-chip (NOOIT rood, NOOIT als fail geteld).
 */
function _snapshot(sessie) {
  return {
    casustype:              sessie.casustype,
    leveranciersAgb:        sessie.leveranciersAgb,
    cursor:                 sessie.cursor,
    totaalSituaties:        sessie.totaalSituaties,
    status:                 sessie.status,
    resultaten:             sessie.resultaten.slice(),
    gecorreleerdeIDs:       { ...sessie.gecorreleerdeIDs },
    bronhouderBufferCursor: sessie.bronhouderBufferCursor,
    externGespeeldRollen:   Array.isArray(sessie.externGespeeldRollen)
      ? sessie.externGespeeldRollen.slice()
      : [],
    bufferMismatch:         sessie.bufferMismatch || null,
    startedAt:              sessie.startedAt,
    stopAt:                 sessie.stopAt,
    // ITEM-0158 — snapshot van de LR-schakelaar bij reis-start. De UI leest
    // deze waarde in de reis-indicator zodat strip-dimming (client) en
    // overslaan (server-runner) altijd dezelfde stand gebruiken (AC-D3).
    lrAan:                  sessie.lrAan === true,
  };
}

module.exports = {
  SESSIE_DUUR_MS,
  startReis,
  getReisSessie,
  stopReis,
  resetReis,
  // Doorgegeven uit bronhouder-luister-sessie.js zodat callers één
  // module hoeven te importeren.
  maakSynthetischeOntvanger: luisterSessie.maakSynthetischeOntvanger,
  // Interne hooks voor de reis-runner + tests.
  _leesLive,
  _registreerAfgerondeSituatie,
  _reserveerBronhouderIndex,
  // ITEM-0105 — in-flight-lock hooks voor server.js (/api/reis/status).
  _tryAcquireInFlight,
  _releaseInFlight,
};
