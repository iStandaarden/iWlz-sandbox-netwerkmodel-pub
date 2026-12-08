// ═══════════════════════════════════════════════════════════════════
// reis-definitie.js — Declaratieve catalogus van ketentest-reizen A–I
// (ITEM-0100, Reis-engine 2b · fase 2b)
// ───────────────────────────────────────────────────────────────────
// De reis-definitie legt per casustype (A t/m I) vast welke situaties
// (S-flows) in welke volgorde worden doorlopen, met welk casus-anker
// (fixtureRef + virtueleZaAgb) en welk staptype elke situatie heeft.
//
// Normatieve bron: docs/opvang-modus/ketentest-reis-ontwerp.md §6.
//
// Anker-waardes zijn geverifieerd tegen:
//   - services/developer-portaal/src/fixtures/registry.js (AGB-index)
//   - services/developer-portaal/src/fixtures/br.js       (casus 15A/16H/17I)
//
// Alle flow-IDs komen letterlijk overeen met een geregistreerde flow uit
// services/developer-portaal/src/flow-test-engine/flows/index.js. De reis-
// runner haalt de flow via registry.get(flowId) op en past een shallow
// override toe met de anker-waardes (fixtureRef + virtueleZaAgb). De
// geregistreerde flow wordt niet gemuteerd (AC-9).
//
// Staptype-conventie (afgeleid van flow-definities):
//   - 'ontvangend'  : sandbox stuurt notificatie, leverancier raadpleegt terug
//                     (opvang-runner-pad; standaard spoor 'afnemer').
//   - 'bronhouder'  : leverancier verstuurt notificatie, sandbox raadpleegt
//                     leverancier-LR (bronhouder-runner-pad).
//   - 'informerend' : bronhouder-notificatie zonder vervolg-raadpleging
//                     (holle pass, bronhouder-runner-pad met informerend:true).
//
// ── Partij-declaratie per reis (ITEM-0117) ────────────────────────
//
// Elk casustype declareert `partijen[]`: de betrokken partijen wier
// adresboek-record bij reis-start via de modus-schakelaar wordt gezet.
// Doel: bij S7 (Type B/E/F/G) landt de NIEUW_VERZOEKAANBIEDER_AANBIEDER-
// notificatie voor de tweede aanbieder ook in de sandbox (default) i.p.v.
// bij ref-za, en het zorgkantoor-verkeer (S1/S8/S9) landt bij de sandbox.
//
// Elk partij-object bevat precies vier velden (AC-2):
//   - rol               : 'leveranciersAgb' | 'zorgkantoor' | 'andere-aanbieder'
//   - identificator     : AGB- of UZOVI-code als string
//   - identificatorType : 'AGB' | 'UZOVI'
//   - defaultBestemming : 'extern' (leveranciersAgb) | 'sandbox' (overigen)
//
// Alle 9 casustypen delen ZK UZOVI 5508 (geverifieerd tegen fixtures/
// registry.js CASUS_CLIENT — cliënten van alle fixtureRefs hebben
// `uzovi: '5508'`). Type B declareert extra andere-aanbieder AGB 09090003
// (Zeezorg, 24% verdeling in casus 02, lr.js regels 499–502); Type G
// declareert extra andere-aanbieder AGB 09090006 (De Zorghoeve, 21% BS2
// in casus 15A, br.js regels 425–433).
// ═══════════════════════════════════════════════════════════════════

'use strict';

// Registry-imports voor `display`-afleiding (ITEM-0101 · fase 3a). De
// display-sectie per reis bevat cliëntnaam+BSN (via `clientVoorCasus`) en
// aanbiedernaam+AGB (via `AANBIEDERS.find`). Zo wordt de UI gevoed uit één
// stabiele bron in plaats van hardcoded strings — verifieerbaar tegen
// `fixtures/registry.js` (aanbieder-index) en `fixtures/br.js` (fixtureRef →
// cliënt). QA-refinement notitie A.
const { clientVoorCasus, AANBIEDERS, uuid } = require('../fixtures/registry');

// ITEM-0136 — LR-fixture-import voor de per-situatie fixtureWaarden-helper.
// De fixtures zijn READ-ONLY: de helper leest records en projecteert veld-
// waarden; er wordt NIETS gemuteerd (memory reference_immutable_seed_runtime_writeable).
const lrFixtures = require('../fixtures/lr');

// ITEM-0149 fase A — casusOmschrijving komt voortaan uit de canonieke
// casuïstiek-bron (`fixtures/casuistiek.js`). REIZEN bevat geen inline
// `casusOmschrijving`-velden meer; `getReisCatalogus()` leest de tekst
// via `getCasus(reis.anker.fixtureRef).omschrijving` (AC-A6).
const {
  getCasus,
  // ITEM-0153 fase C AC-C2 — casuslijn-uitbreiding op de catalogus-response.
  getCasuslijn,
  getVolgendeCasusInLijn,
  getTotaalHoofdstukken,
} = require('../fixtures/casuistiek');

const CASUSTYPEN = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];

// ── Partij-declaratie-helpers (ITEM-0117 AC-2/3, ITEM-0119 AC-1) ─────
// De leveranciersAgb-partij heeft ALTIJD defaultBestemming 'extern';
// alle overige partijen 'sandbox'. Deze helpers maken dat contract
// grep-baar in de reisdefinities hieronder.
//
// ITEM-0119 — `naam` per partij toevoegen zodat de reis-UI de partij-
// naam kan tonen in het partij-overzicht (mockup §2) en de schakelaar-
// tekst ("De sandbox speelt Zeezorg"). Namen worden afgeleid via een
// AANBIEDERS-lookup (fixture-single-source), NOOIT hardcoded. Voor de
// ZK-partij (UZOVI 5508) is er geen naam in de fixtures beschikbaar,
// dus `naam: null`. De UI valt in dat geval terug op de identificator.
function _naamVoorAgb(agb) {
  const rec = AANBIEDERS.find((a) => a.agb === agb);
  return rec ? rec.naam : null;
}
function leveranciersAgbPartij(agb) {
  return {
    rol:               'leveranciersAgb',
    identificator:     agb,
    identificatorType: 'AGB',
    defaultBestemming: 'extern',
    naam:              _naamVoorAgb(agb),
  };
}
function zorgkantoorPartij(uzovi) {
  return {
    rol:               'zorgkantoor',
    identificator:     uzovi,
    identificatorType: 'UZOVI',
    defaultBestemming: 'sandbox',
    naam:              null, // Geen UZOVI-naam in fixtures beschikbaar.
  };
}
function andereAanbiederPartij(agb) {
  return {
    rol:               'andere-aanbieder',
    identificator:     agb,
    identificatorType: 'AGB',
    defaultBestemming: 'sandbox',
    naam:              _naamVoorAgb(agb),
  };
}

// UZOVI 5508 (spec: verantwoordelijk ZK voor alle 9 fixtureRefs, zie
// registry.js CASUS_CLIENT). Constante om drift te voorkomen.
const ZK_UZOVI = '5508';

// ── REIZEN ────────────────────────────────────────────────────────────
// Per reis: id, casustype, korte kernbeschrijving, anker (fixtureRef +
// primaire AGB), en de geordende `situaties[]`. §6 van het ontwerpdocument
// is de normatieve bron.

const REIZEN = {
  // Type A · Directe opname, 1 aanbieder (Verblijf).
  // §6-reis: S1 → S8 → S9-behandeling → S9-levering-gewijzigd (einde levering).
  //
  // ITEM-0109 — De afsluiter is een einde-levering. Een einde levering =
  // einddatum + beeindigingReden zetten op de bestaande Leveringperiode
  // (LRG0043), spec-conform gevolgd door GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR
  // en een verplichte QLR-0006-ZK raadpleging (UCLR-0006 stap 2:
  // "Wacht op notificatie NIEUWE_LEVERINGPERIODE_ZORGKANTOOR of
  // GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR"; de VERWIJDERDE staat daar
  // expliciet niet). S8-LEVERING-STOP (VERWIJDERDE, informerend) is en blijft
  // een geldige record-deletie-situatie voor andere scenario's — niet voor
  // Type A's afsluiter.
  A: {
    id:        'REIS-A',
    casustype: 'A',
    kern:      'Directe opname, 1 aanbieder (Verblijf)',
    // ITEM-0149 fase A — casusOmschrijving is verhuisd naar
    // `fixtures/casuistiek.js` (canonieke bron). `getReisCatalogus()`
    // leest via `getCasus(reis.anker.fixtureRef).omschrijving`.
    anker:     { fixtureRef: '01A', virtueleZaAgb: '09090001' }, // Dennenrust
    partijen: [
      leveranciersAgbPartij('09090001'), // Dennenrust
      zorgkantoorPartij(ZK_UZOVI),       // UZOVI 5508
    ],
    situaties: [
      { flowId: 'S1-NIEUWE-TOEWIJZING',      staptype: 'ontvangend' },
      { flowId: 'S8-LEVERING-START',         staptype: 'bronhouder' },
      { flowId: 'S9-BEHANDELING-NIEUW',      staptype: 'bronhouder' },
      { flowId: 'S9-LEVERING-GEWIJZIGD',     staptype: 'bronhouder' },
    ],
  },

  // Type B · Multi-aanbieder verdeling (De Molen 76% + Zeezorg 24%).
  // §6-reis: S1 → S4 → S7-VERZOEK → S8 → S9-behandeling.
  // Primaire AGB = De Molen (grootste percentage in casus 02).
  //
  // ITEM-0156 — S7 is spec-conform ÉÉN reisstap (Verzoek + VerzoekAanbieder
  // in één handeling per LRB0046/0047 + LRI0005). De leverancier registreert
  // beide entiteiten en verstuurt in één keer:
  //   1. ALTIJD  NIEUW_VERZOEK_ZORGKANTOOR         → ZK 5508
  //   2. Per andere-aanbieder-VA NIEUW_VERZOEKAANBIEDER_AANBIEDER
  //                              → Zeezorg (09090003, andere-aanbieder)
  // Wanneer de andere-aanbieder-partij op 'extern' staat (leverancier speelt
  // Zeezorg zelf), ontvangt de sandbox de VerzoekAanbieder-notificatie NIET
  // en toetst hij die stap niet — de flow-engine ondersteunt dat via de
  // `andereAanbiederInSandbox`-parameter (multi-trigger).
  B: {
    id:        'REIS-B',
    casustype: 'B',
    kern:      'Multi-aanbieder verdeling',
    // ITEM-0149 fase A — casusOmschrijving verhuisd naar casuistiek.js
    // (canonieke bron via getCasus('02').omschrijving).
    anker:     { fixtureRef: '02', virtueleZaAgb: '09090002' }, // De Molen
    partijen: [
      leveranciersAgbPartij('09090002'), // De Molen (76%)
      zorgkantoorPartij(ZK_UZOVI),       // UZOVI 5508
      andereAanbiederPartij('09090003'), // Zeezorg (24%) — tweede VerzoekAanbieder S7
    ],
    situaties: [
      { flowId: 'S1-NIEUWE-TOEWIJZING',            staptype: 'ontvangend' },
      { flowId: 'S4-INFORMATIEVE-TOEWIJZING',      staptype: 'ontvangend' },
      { flowId: 'S7-VERZOEK',                      staptype: 'bronhouder',
        // ITEM-0156 — koppelen aan de andere-aanbieder-partij voor de
        // bestemmings-chip (partijRol='andere-aanbieder') én voor de
        // per-reis-parameter andereAanbiederAgb (draaischijf voor de
        // reis-runner die S7-VERZOEK met de juiste multi-trigger config
        // opstart op basis van partijOverrides).
        partijRol: 'andere-aanbieder',
        andereAanbiederAgb: '09090003' },
      { flowId: 'S8-LEVERING-START',               staptype: 'bronhouder' },
      { flowId: 'S9-BEHANDELING-NIEUW',            staptype: 'bronhouder' },
    ],
  },

  // Type C · Wachten + overbrugging (uitstel).
  // §6-reis: S1 → S9-uitstel → S8.
  C: {
    id:        'REIS-C',
    casustype: 'C',
    kern:      'Wachten + overbrugging (uitstel)',
    // ITEM-0149 fase A — casusOmschrijving verhuisd naar casuistiek.js
    // (canonieke bron via getCasus('03A').omschrijving).
    anker:     { fixtureRef: '03A', virtueleZaAgb: '09090004' }, // Berkenbos
    partijen: [
      leveranciersAgbPartij('09090004'), // Berkenbos
      zorgkantoorPartij(ZK_UZOVI),       // UZOVI 5508
    ],
    situaties: [
      { flowId: 'S1-NIEUWE-TOEWIJZING',   staptype: 'ontvangend' },
      { flowId: 'S9-UITSTEL-NIEUW',       staptype: 'bronhouder' },
      { flowId: 'S8-LEVERING-START',      staptype: 'bronhouder' },
    ],
  },

  // Type D · MPT binnen budget, 1 aanbieder.
  // §6-reis: S1 → S8.
  D: {
    id:        'REIS-D',
    casustype: 'D',
    kern:      'MPT binnen budget, 1 aanbieder',
    // ITEM-0149 fase A — casusOmschrijving verhuisd naar casuistiek.js
    // (canonieke bron via getCasus('08').omschrijving).
    anker:     { fixtureRef: '08', virtueleZaAgb: '09090011' }, // De Fruitmand
    partijen: [
      leveranciersAgbPartij('09090011'), // De Fruitmand
      zorgkantoorPartij(ZK_UZOVI),       // UZOVI 5508
    ],
    situaties: [
      { flowId: 'S1-NIEUWE-TOEWIJZING',  staptype: 'ontvangend' },
      { flowId: 'S8-LEVERING-START',     staptype: 'bronhouder' },
    ],
  },

  // Type E · Extra budget / toeslag.
  // §6-reis: S1 → S7-VERZOEK → S8.
  //
  // ITEM-0156 — Type E heeft één VerzoekAanbieder = leveranciersAgb zelf
  // (casus 09 VA1 De Kersentuin). Er is geen "andere aanbieder"; de flow
  // draait met andereAanbiederInSandbox=false, alleen de ZK-notificatie
  // (NIEUW_VERZOEK_ZORGKANTOOR → ZK 5508) wordt verwacht. LRI0005 blijft
  // van toepassing: de eigen VA moet mee in de registratie.
  E: {
    id:        'REIS-E',
    casustype: 'E',
    kern:      'Extra budget / toeslag',
    // ITEM-0149 fase A — casusOmschrijving verhuisd naar casuistiek.js
    // (canonieke bron via getCasus('09').omschrijving).
    anker:     { fixtureRef: '09', virtueleZaAgb: '09090012' }, // De Kersentuin
    // Type E: leveranciersAgb IS zelf de enige VerzoekAanbieder (casus 09
    // VA1 De Kersentuin). Geen 2e aanbieder-partij.
    partijen: [
      leveranciersAgbPartij('09090012'), // De Kersentuin
      zorgkantoorPartij(ZK_UZOVI),       // UZOVI 5508
    ],
    situaties: [
      { flowId: 'S1-NIEUWE-TOEWIJZING',            staptype: 'ontvangend' },
      { flowId: 'S7-VERZOEK',                      staptype: 'bronhouder',
        // ITEM-0156 — geen andere aanbieder; multi-trigger valt terug op
        // enkelvoud (alleen ZK-notificatie).
        andereAanbiederAgb: null },
      { flowId: 'S8-LEVERING-START',               staptype: 'bronhouder' },
    ],
  },

  // Type F · Leveringsvorm-wijziging (naar VPT).
  // §6-reis: S1 → S8 → S2 → S7-VERZOEK-ZK → S9-levering.
  //
  // ITEM-0118 — analoog aan Type E: leveranciersAgb IS zelf de enige
  // VerzoekAanbieder (casus 07 VA1 De Boomgaard). NIEUW_VERZOEKAANBIEDER_AANBIEDER
  // zou naar de leverancier zelf gaan → nooit naar de sandbox. Vervangen door
  // S7-VERZOEK-ZK. Situatiecount blijft 5. `groep: 'S7'` op de vervangende
  // situatie.
  F: {
    id:        'REIS-F',
    casustype: 'F',
    kern:      'Leveringsvorm-wijziging (naar VPT)',
    // ITEM-0149 fase A — casusOmschrijving verhuisd naar casuistiek.js
    // (canonieke bron via getCasus('07').omschrijving). §4-correctie:
    // tekst mag "sectorvreemd" niet bevatten — dat is in casuistiek.js
    // afgedwongen én in reis-definitie.test.js AC-5.
    anker:     { fixtureRef: '07', virtueleZaAgb: '09090010' }, // De Boomgaard
    // Type F: leveranciersAgb IS zelf de enige VerzoekAanbieder (casus 07
    // VA1 De Boomgaard). Geen 2e aanbieder-partij.
    partijen: [
      leveranciersAgbPartij('09090010'), // De Boomgaard
      zorgkantoorPartij(ZK_UZOVI),       // UZOVI 5508
    ],
    situaties: [
      { flowId: 'S1-NIEUWE-TOEWIJZING',            staptype: 'ontvangend' },
      { flowId: 'S8-LEVERING-START',               staptype: 'bronhouder' },
      { flowId: 'S2-GEWIJZIGDE-TOEWIJZING',        staptype: 'ontvangend' },
      { flowId: 'S7-VERZOEK',                      staptype: 'bronhouder',
        // ITEM-0156 — geen andere aanbieder (leverancier = enige VA).
        andereAanbiederAgb: null },
      { flowId: 'S9-LEVERING-GEWIJZIGD',           staptype: 'bronhouder' },
    ],
  },

  // Type G · Bronhouder ≠ aanbieder (opnamewens + MPT-overbrugging).
  // §6-reis: S1 → S7-VERZOEK → S9-uitstel → S8.
  // Primaire AGB = Dennenrust (opname-aanbieder, 79%) in casus 15A.
  //
  // ITEM-0156 — S7 is één processtap (Verzoek + VerzoekAanbieder in één
  // handeling per LRB0046/0047 + LRI0005). partijRol='andere-aanbieder'
  // koppelt aan De Zorghoeve zodat de bestemmings-chip mee kan draaien.
  G: {
    id:        'REIS-G',
    casustype: 'G',
    kern:      'Bronhouder ≠ aanbieder',
    // ITEM-0149 fase A — casusOmschrijving verhuisd naar casuistiek.js
    // (canonieke bron via getCasus('15A').omschrijving).
    anker:     { fixtureRef: '15A', virtueleZaAgb: '09090001' }, // Dennenrust
    partijen: [
      leveranciersAgbPartij('09090001'), // Dennenrust (79%, BS1)
      zorgkantoorPartij(ZK_UZOVI),       // UZOVI 5508
      andereAanbiederPartij('09090006'), // De Zorghoeve (21%, BS2) — S7-VerzoekAanbieder
    ],
    situaties: [
      { flowId: 'S1-NIEUWE-TOEWIJZING',            staptype: 'ontvangend' },
      { flowId: 'S7-VERZOEK',                      staptype: 'bronhouder',
        partijRol: 'andere-aanbieder',
        andereAanbiederAgb: '09090006' },
      { flowId: 'S9-UITSTEL-NIEUW',                staptype: 'bronhouder' },
      { flowId: 'S8-LEVERING-START',               staptype: 'bronhouder' },
    ],
  },

  // Type H · Afstel zonder voorafgaande Leveringperiode.
  // §6-reis: S1 → S9-AFSTEL (ITEM-0144 fase B, PO-besluit optie A).
  // Fixture 16H: BS1 = Berkenbos (100%, seq 1) → primaire AGB. De
  // Leveringperiodes zijn uit de fixtures verwijderd (afstel = nooit
  // gestart); Type H reis heeft daardoor geen S8-LEVERING-START meer.
  H: {
    id:        'REIS-H',
    casustype: 'H',
    kern:      'Afstel',
    // ITEM-0149 fase A — casusOmschrijving verhuisd naar casuistiek.js
    // (canonieke bron via getCasus('16H').omschrijving). AC-6-invariant
    // (uitsluitend BS1 Berkenbos, geen Zonzicht) blijft afdwingbaar via
    // reis-definitie.test.js.
    anker:     { fixtureRef: '16H', virtueleZaAgb: '09090004' }, // Berkenbos
    partijen: [
      leveranciersAgbPartij('09090004'), // Berkenbos (100%, BS1)
      zorgkantoorPartij(ZK_UZOVI),       // UZOVI 5508
    ],
    situaties: [
      { flowId: 'S1-NIEUWE-TOEWIJZING',  staptype: 'ontvangend' },
      { flowId: 'S9-AFSTEL-NIEUW',       staptype: 'bronhouder' },
    ],
  },

  // Type I · Deeltijdverblijf (DTV, leveringsvorm 8).
  // §6-reis: S1 → S8.
  // Fixture 17I: BS1 = De Molen (100%) → primaire AGB.
  I: {
    id:        'REIS-I',
    casustype: 'I',
    kern:      'Deeltijdverblijf (DTV)',
    // ITEM-0149 fase A — casusOmschrijving verhuisd naar casuistiek.js
    // (canonieke bron via getCasus('17I').omschrijving).
    anker:     { fixtureRef: '17I', virtueleZaAgb: '09090002' }, // De Molen
    // Type I heeft géén S7 — enkel leveranciersAgb + ZK 5508.
    partijen: [
      leveranciersAgbPartij('09090002'), // De Molen (100%, BS1)
      zorgkantoorPartij(ZK_UZOVI),       // UZOVI 5508
    ],
    situaties: [
      { flowId: 'S1-NIEUWE-TOEWIJZING',  staptype: 'ontvangend' },
      { flowId: 'S8-LEVERING-START',     staptype: 'bronhouder' },
    ],
  },
};

/**
 * Retourneer de lijst met alle bekende casustypen in vaste volgorde.
 * @returns {string[]}
 */
function getCasustypen() {
  return CASUSTYPEN.slice();
}

/**
 * Retourneer de reis-definitie voor het opgegeven casustype, of null
 * wanneer het type onbekend is.
 *
 * @param {string} type
 * @returns {object|null}
 */
function getReis(type) {
  if (typeof type !== 'string') return null;
  return REIZEN[type] || null;
}

// ── Display-metadata per reis (ITEM-0101 · fase 3a) ──────────────────
// De reis-selectie-UI (scherm A) toont cliëntnaam+BSN en aanbiedernaam+AGB
// naast elke reis. In plaats van deze strings in de HTML te hardcoderen
// (memory reference_immutable_seed_runtime_writeable) leiden we ze hier
// af uit dezelfde bron als de fixtures:
//   - cliënt   : clientVoorCasus(fixtureRef) → { naam, bsn }
//   - aanbieder: AANBIEDERS.find(a.agb === virtueleZaAgb) → { naam, agb }
// Zo blijft één stabiele bron (registry.js) leidend voor de UI-labels.
function _bouwDisplayVoorReis(reis) {
  const client    = clientVoorCasus(reis.anker.fixtureRef);
  const aanbieder = AANBIEDERS.find((a) => a.agb === reis.anker.virtueleZaAgb);
  if (!aanbieder) {
    throw new Error(
      `Onbekende virtueleZaAgb ${reis.anker.virtueleZaAgb} voor reis ${reis.id}`
    );
  }
  return {
    client:    { naam: client.naam,    bsn: client.bsn },
    aanbieder: { naam: aanbieder.naam, agb: aanbieder.agb },
  };
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0136 — fixture-waarden per (casustype, flowId)
// ───────────────────────────────────────────────────────────────────
// De "Registreer record"-kaart in de reis-UI (renderVeldTabel in
// ketentest-reis.js) toont per veld welke technische regel geldt. Deze
// helper voegt de concrete scenario-waarde uit `src/fixtures/lr.js` toe:
// de leverancier ziet zo niet alleen "verplicht + LDT_Datum + LRG0003"
// maar ook de concrete datum-string die hij letterlijk in zijn eigen
// LR-systeem moet registreren.
//
// Structuur van de sleutel-tabel: `FIXTURE_KEYS[casustype][flowId]` is
// een array van sleutel-objecten (één per klasse die op de kaart wordt
// getoond). Elk object heeft:
//   - klasse       : de LR-klasse-naam (moet overeenkomen met
//                    `VELDCATALOGUS_C3[flowId]` in de frontend).
//   - fixtureType  : 'lp' | 'bhp' | 'up' | 'verz' | 'va' | 'afs'
//                    (bepaalt uit welke array van `lr.js` we lezen).
//   - seq          : sleutel voor de fixture-record; wordt gecombineerd
//                    met casustype (fixtureRef) via
//                    `uuid(klasse, fixtureRef, seq)`. Zie QA-refinement
//                    aandachtspunt B: `lp()`/`up()`/`bhp()`/`va()`/
//                    `afs()`-factories slaan `seq` niet op als property;
//                    de lookup gaat dus via de *ID*, niet via `seq`.
//   - aanbieder    : uitsluitend voor `va`-records bij multi-aanbieder-
//                    casus (Type B: '09090003' Zeezorg; Type G:
//                    '09090006' De Zorghoeve). De VerzoekAanbieder wordt
//                    dan geselecteerd via
//                    `verzoekAanbieders.find(v => v.casus === fixtureRef
//                     && v.aanbieder === aanbieder)`.
//
// Aandachtspunt D (QA-refinement) — Type A heeft twee Leveringperiodes
// voor casus '01A': seq:1 (initieel, S8-LEVERING-START) en seq:2
// (beëindigd met einddatum + beeindigingReden '19', S9-LEVERING-
// GEWIJZIGD). Een verwissel geeft géén fout, alleen verkeerde waarden.
// De keuze wordt per (casustype, flowId) expliciet vastgelegd en
// gecommentarieerd.
//
// Aandachtspunt E (QA-refinement) — de tabel bevat UITSLUITEND per-
// (casustype, flowId) sleutel-indices; er staan geen concrete waarden
// (datums, codes, percentages) in deze tabel of in de helper.
//
// Spec-verificatie (AC-18): codelijst-waarden in de fixture zijn geldig
// per lr.js-header (regel 19-28) en tegen `iwlz-specs/leveringsregister-1/
// codelijsten/`: COD578 (Leveringsvorm 4/5/7/8), COD1006 (12/18),
// COD1007 (12/21), COD165 (1/3), COD167 (2/7), COD168 (12/13), COD260
// (1/2), COD1005 (17/19/20/23), COD1010 (2/11). Voor Uitstelperiode.reden
// is COD1006 de codelijst (waarde '18' = "Aanbieder kan nu de zorg of
// ondersteuning nog niet leveren").
// ═══════════════════════════════════════════════════════════════════

const FIXTURE_KEYS = {
  // Type A · Directe opname Dennenrust (fixtureRef='01A').
  // S8-LEVERING-START toont de initiële LP (seq:1); S9-LEVERING-
  // GEWIJZIGD toont de beëindigde variant (seq:2 met einddatum +
  // beeindigingReden uit COD1005). Verwissel = verkeerde waarden zonder
  // fout (aandachtspunt D). Concrete datums/redenen staan uitsluitend
  // in lr.js.
  A: {
    // ITEM-0179 — LP seq:1 in `lr.js` heeft `einddatum` en `beeindigingReden`
    // gevuld voor de LRG0002-aansluiting op LP seq:2 (ITEM-0144). De
    // startende reisstap moet echter een OPEN periode tonen. Daarom
    // filtert `verbergVelden` deze twee attributen uit de projectie voor
    // S8-LEVERING-START (kaart-weergave), terwijl LP seq:1 in `lr.js`
    // volledig gevuld blijft (LRG0002/0007/0043 geborgd in DB-eindtoestand).
    'S8-LEVERING-START':      [{
      klasse: 'Leveringperiode', fixtureType: 'lp', seq: 1,
      verbergVelden: ['einddatum', 'beeindigingReden'],
    }],
    'S9-BEHANDELING-NIEUW':   [{ klasse: 'Behandelingperiode', fixtureType: 'bhp', seq: 1 }],
    // ITEM-0179 — S9-LEVERING-GEWIJZIGD toont de LP die de leverancier
    // wijzigt: dezelfde LP als in stap 2 (seq:1), nu mét einddatum
    // '2026-06-09' en beeindigingReden '19'. Conform flow
    // GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR: wijziging van de bestaande
    // periode (niet een nieuwe seq:2). LP seq:2 (aansluitende continuering)
    // blijft in `lr.js` t.b.v. LRG0002-demonstratie via data-seeder/inspector.
    'S9-LEVERING-GEWIJZIGD':  [{ klasse: 'Leveringperiode', fixtureType: 'lp', seq: 1 }],
  },
  // Type B · Multi-aanbieder De Molen (76%) + Zeezorg (24%), casus '02'.
  // De Molen (virtueleZaAgb '09090002') is BS1 → LP seq:1.
  //
  // ITEM-0156 — S7-VERZOEK toont in één reisstap: Verzoek (seq:1) + eigen VA
  // (De Molen 76%, seq:1 casus 02) + andere VA (Zeezorg 09090003, 24%,
  // seq:2). Beide VerzoekAanbieders worden op de registratie-kaart geëxposeerd
  // via `fixtureWaarden.VerzoekAanbieder`- projecties. Voor casus 02 bevat
  // `lr.js` deze twee VA-records (seq:1 De Molen, seq:2 Zeezorg) — de
  // renderer selecteert per rij een keuze uit de meervoudige klasse-array.
  // Backward-compat: de oude flowIds blijven staan zodat archief-records met
  // OUDE structuur nog renderen (AC-19).
  B: {
    'S7-VERZOEK': [
      { klasse: 'Verzoek',          fixtureType: 'verz', seq: 1 },
      { klasse: 'VerzoekAanbieder', fixtureType: 'va',   aanbieder: '09090002' },
      { klasse: 'VerzoekAanbieder', fixtureType: 'va',   aanbieder: '09090003' },
    ],
    // Backward-compat (archief/terugkijken) — AC-19: oude records met de
    // twee losse S7-situaties blijven renderen. Deze mappings zijn NIET
    // meer actief in de reis-catalogus.
    'S7-VERZOEK-ZK':                [{ klasse: 'Verzoek', fixtureType: 'verz', seq: 1 }],
    'S7-AANMELDEN-VERZOEKAANBIEDER': [
      { klasse: 'VerzoekAanbieder', fixtureType: 'va', aanbieder: '09090003' },
      { klasse: 'Verzoek',           fixtureType: 'verz', seq: 1 },
    ],
    'S8-LEVERING-START':      [{ klasse: 'Leveringperiode', fixtureType: 'lp', seq: 1 }],
    'S9-BEHANDELING-NIEUW':   [{ klasse: 'Behandelingperiode', fixtureType: 'bhp', seq: 1 }],
  },
  // Type C · Wachten + overbrugging, casus '03A'. De enige LP voor 03A
  // is seq:2 (MPT-overbrugging Berkenbos, virtueleZaAgb '09090004').
  // De Uitstelperiode staat op seq:1.
  C: {
    'S9-UITSTEL-NIEUW':  [{ klasse: 'Uitstelperiode', fixtureType: 'up', seq: 1 }],
    'S8-LEVERING-START': [{ klasse: 'Leveringperiode', fixtureType: 'lp', seq: 2 }],
  },
  // Type D · MPT De Fruitmand, casus '08'. Eén LP seq:1.
  D: {
    'S8-LEVERING-START': [{ klasse: 'Leveringperiode', fixtureType: 'lp', seq: 1 }],
  },
  // Type E · Extra budget MPT De Kersentuin, casus '09'. Leverancier is
  // zelf de enige VerzoekAanbieder; S7-VERZOEK draagt Verzoek + eigen VA
  // (De Kersentuin AGB 09090012). ITEM-0156.
  E: {
    'S7-VERZOEK': [
      { klasse: 'Verzoek',          fixtureType: 'verz', seq: 1 },
      { klasse: 'VerzoekAanbieder', fixtureType: 'va',   aanbieder: '09090012' },
    ],
    // Backward-compat archief.
    'S7-VERZOEK-ZK':     [{ klasse: 'Verzoek', fixtureType: 'verz', seq: 1 }],
    'S8-LEVERING-START': [{ klasse: 'Leveringperiode', fixtureType: 'lp', seq: 1 }],
  },
  // Type F · Leveringsvorm-wijziging naar VPT, casus '07'. De Boomgaard
  // (virtueleZaAgb '09090010') is BS2 → LP seq:2 (VPT start). BS1
  // (Dennenrust seq:1) heeft einddatum + beeindigingReden '19' maar
  // valt buiten de reis van De Boomgaard; de S9-LEVERING-GEWIJZIGD hier
  // toont opnieuw De Boomgaard's LP (seq:2).
  //
  // ITEM-0156 — S7-VERZOEK toont Verzoek + eigen VA (De Boomgaard 09090010).
  F: {
    'S8-LEVERING-START':      [{ klasse: 'Leveringperiode', fixtureType: 'lp', seq: 2 }],
    'S7-VERZOEK': [
      { klasse: 'Verzoek',          fixtureType: 'verz', seq: 1 },
      { klasse: 'VerzoekAanbieder', fixtureType: 'va',   aanbieder: '09090010' },
    ],
    'S7-VERZOEK-ZK':          [{ klasse: 'Verzoek', fixtureType: 'verz', seq: 1 }],
    'S9-LEVERING-GEWIJZIGD':  [{ klasse: 'Leveringperiode', fixtureType: 'lp', seq: 2 }],
  },
  // Type G · Bronhouder ≠ aanbieder Dennenrust (BS1) + De Zorghoeve (BS2),
  // casus '15A'. De enige LP voor 15A is seq:2 (MPT-overbrugging bij De
  // Zorghoeve). Uitstelperiode seq:1.
  //
  // ITEM-0156 — S7-VERZOEK toont Verzoek + andere VA (De Zorghoeve
  // 09090006). Volgens LRI0005 zou de regiehouder-VA (Dennenrust zelf)
  // ook mee moeten — casus 15A bevat echter geen aparte VA-entry voor
  // Dennenrust (Dennenrust is regiehouder maar heeft geen eigen
  // toewijzings-percentage in de BS-verdeling; de VA-lijst voor 15A start
  // bij Zeezorg/De Zorghoeve). AC-9 accepteert dit expliciet: alleen de
  // andere-aanbieder-VA (De Zorghoeve) is aanwezig in de fixture.
  G: {
    'S7-VERZOEK': [
      { klasse: 'Verzoek',          fixtureType: 'verz', seq: 1 },
      { klasse: 'VerzoekAanbieder', fixtureType: 'va',   aanbieder: '09090006' },
    ],
    // Backward-compat archief.
    'S7-VERZOEK-ZK': [{ klasse: 'Verzoek', fixtureType: 'verz', seq: 1 }],
    'S7-AANMELDEN-VERZOEKAANBIEDER': [
      { klasse: 'VerzoekAanbieder', fixtureType: 'va', aanbieder: '09090006' },
      { klasse: 'Verzoek',           fixtureType: 'verz', seq: 1 },
    ],
    'S9-UITSTEL-NIEUW':  [{ klasse: 'Uitstelperiode', fixtureType: 'up', seq: 1 }],
    'S8-LEVERING-START': [{ klasse: 'Leveringperiode', fixtureType: 'lp', seq: 2 }],
  },
  // Type H · Afstel Berkenbos, casus '16H'. ITEM-0144 fase B (optie A):
  // 16H-Leveringen bevatten alleen Afstels (geen LP), dus enkel
  // S9-AFSTEL-NIEUW; S8-LEVERING-START is uit de Type H reis verwijderd.
  // virtueleZaAgb '09090004' Berkenbos = BS1 → Afstel seq:1 (reden '12',
  // geen aanbiederBestemming). Afstel seq:2 (Zonzicht, reden '21' met
  // aanbiederBestemming) valt buiten deze reis.
  H: {
    'S9-AFSTEL-NIEUW':   [{ klasse: 'Afstel', fixtureType: 'afs', seq: 1 }],
  },
  // Type I · Deeltijdverblijf De Molen, casus '17I'. Eén LP seq:1.
  I: {
    'S8-LEVERING-START': [{ klasse: 'Leveringperiode', fixtureType: 'lp', seq: 1 }],
  },
};

/**
 * Zoek een fixture-record op via de sleutel-definitie. Retourneert `null`
 * wanneer geen record matcht (bv. onbekende fixtureRef/seq combinatie);
 * de helper werpt dan geen exception maar levert een leeg object (AC-2).
 *
 * Lookup gaat ALTIJD via de ID (uuid-afgeleid) voor lp/bhp/up/verz/afs of
 * via (casus, aanbieder) voor va-records (aandachtspunt B: factories
 * slaan `seq` niet op).
 *
 * @param {string} fixtureRef
 * @param {object} sleutel — {klasse, fixtureType, seq?, aanbieder?}
 * @returns {object|null}
 */
function _zoekFixtureRecord(fixtureRef, sleutel) {
  const { fixtureType, seq, aanbieder } = sleutel;
  // Guard: unknown fixtureRef zou `casusSuffix` (registry.js) laten gooien.
  // AC-2 vereist: geen exception, maar `null` (helper→leeg object).
  const _uuid = (klasse, ref, s) => {
    try { return uuid(klasse, ref, s); } catch (_) { return null; }
  };
  if (fixtureType === 'lp') {
    const id = _uuid('Leveringperiode', fixtureRef, seq);
    if (!id) return null;
    return lrFixtures.leveringperiodes.find((l) => l.leveringperiodeID === id) || null;
  }
  if (fixtureType === 'bhp') {
    const id = _uuid('Behandelingperiode', fixtureRef, seq);
    if (!id) return null;
    return lrFixtures.behandelingperiodes.find((b) => b.behandelingperiodeID === id) || null;
  }
  if (fixtureType === 'up') {
    const id = _uuid('Uitstelperiode', fixtureRef, seq);
    if (!id) return null;
    return lrFixtures.uitstelperiodes.find((u) => u.uitstelperiodeID === id) || null;
  }
  if (fixtureType === 'verz') {
    const id = _uuid('Verzoek', fixtureRef, seq);
    if (!id) return null;
    return lrFixtures.verzoeken.find((v) => v.verzoekID === id) || null;
  }
  if (fixtureType === 'afs') {
    const id = _uuid('Afstel', fixtureRef, seq);
    if (!id) return null;
    return lrFixtures.afstels.find((a) => a.afstelID === id) || null;
  }
  if (fixtureType === 'va') {
    // Multi-aanbieder selectie via (casus, aanbieder) — de VA-records
    // van de andere-aanbieder in casus B/G. Aandachtspunt: nooit alleen
    // op casus filteren (dan krijg je meerdere rijen).
    if (typeof aanbieder === 'string') {
      return lrFixtures.verzoekAanbieders.find(
        (v) => v.casus === fixtureRef && v.aanbieder === aanbieder
      ) || null;
    }
    if (typeof seq === 'number') {
      const id = _uuid('VerzoekAanbieder', fixtureRef, seq);
      if (!id) return null;
      return lrFixtures.verzoekAanbieders.find((v) => v.verzoekAanbiederID === id) || null;
    }
    return null;
  }
  return null;
}

/**
 * Set van veldnamen per klasse die als UUID-placeholder ("(gegenereerd)"
 * of "uit stap 1") worden getoond in plaats van de raw fixture-UUID
 * (AC-11 LDT_UUID). De frontend leest zelf VELD_KLASSEN en beslist per
 * type — de helper stuurt de raw waarden (UUID-string). Frontend maakt er
 * de placeholder van op basis van v.type === 'LDT_UUID'. Deze constante
 * dient uitsluitend als self-documentatie voor lezers van de helper.
 */

/**
 * Bouw per situatie het `fixtureWaarden`-object voor een reis.
 *
 * Retourneer een array (één entry per situatie in `reis.situaties`,
 * zelfde volgorde). Elke entry bevat een `fixtureWaarden`-object van de
 * vorm `{ [klasse]: { [veld]: rawWaarde } }`. Klassen zonder fixture-
 * koppeling krijgen een leeg object. UUID-velden worden als raw UUID-
 * string doorgegeven (frontend rendert placeholder op basis van veld-
 * type). Percentage-velden blijven number; datum/codelijst blijven
 * string. De frontend formatteert per LDT-type (aandachtspunt C).
 *
 * @param {object} reis — reis-definitie (uit REIZEN)
 * @returns {Array<{fixtureWaarden: object}>}
 */
function _bouwFixtureWaardenVoorSituaties(reis) {
  const fixtureRef = reis && reis.anker && reis.anker.fixtureRef;
  const perCasus = FIXTURE_KEYS[reis && reis.casustype] || {};
  return reis.situaties.map((situatie) => {
    const sleutels = perCasus[situatie.flowId] || [];
    const fixtureWaarden = {};
    for (const sleutel of sleutels) {
      const record = _zoekFixtureRecord(fixtureRef, sleutel);
      if (!record) {
        // Onbekende fixtureRef/seq → leeg object voor deze klasse (AC-2:
        // "levert een leeg object" bij ontbrekende koppeling). Wanneer we
        // hier al een array voor de klasse hebben (bijv. meerdere VA-
        // sleutels waarvan één niet resolvet), blijft de bestaande waarde
        // staan.
        if (!(sleutel.klasse in fixtureWaarden)) {
          fixtureWaarden[sleutel.klasse] = {};
        }
        continue;
      }
      // Filter interne velden (`casus`, `_client`) uit de projectie.
      // ITEM-0179 — Optioneel `verbergVelden`: array van veldnamen die uit
      // de kaart-weergave verdwijnen (bijv. LP seq:1 einddatum bij
      // S8-LEVERING-START zodat de starthandeling een open periode toont).
      // De filtering is puur projectie-niveau; het onderliggende `lr.js`-
      // record blijft ongewijzigd zodat spec-regels op de dataset intact
      // blijven (LRG0002/0007/0043).
      const verbergSet = Array.isArray(sleutel.verbergVelden)
        ? new Set(sleutel.verbergVelden)
        : null;
      const veldWaarden = {};
      for (const [key, value] of Object.entries(record)) {
        if (key === 'casus' || key.startsWith('_')) continue;
        if (verbergSet && verbergSet.has(key)) continue;
        veldWaarden[key] = value;
      }
      // ITEM-0156 — meerdere records van dezelfde klasse (bijv. Type B
      // S7-VERZOEK: eigen VA + andere VA) worden geconsolideerd tot een
      // array. Single record blijft object (backward-compat: bestaande
      // consumers lezen `.klasse.veld` direct).
      if (sleutel.klasse in fixtureWaarden) {
        const bestaand = fixtureWaarden[sleutel.klasse];
        const isBestaandObjectMetVelden = bestaand
          && typeof bestaand === 'object'
          && !Array.isArray(bestaand)
          && Object.keys(bestaand).length > 0;
        if (isBestaandObjectMetVelden) {
          fixtureWaarden[sleutel.klasse] = [bestaand, veldWaarden];
        } else if (Array.isArray(bestaand)) {
          fixtureWaarden[sleutel.klasse] = [...bestaand, veldWaarden];
        } else {
          // Leeg object → vervangen door dit record (eerste hit).
          fixtureWaarden[sleutel.klasse] = veldWaarden;
        }
      } else {
        fixtureWaarden[sleutel.klasse] = veldWaarden;
      }
    }
    return { fixtureWaarden };
  });
}

/**
 * Retourneer de reis-catalogus voor de UI: een array van precies 9
 * objecten (A t/m I, in vaste volgorde) met `casustype`, `kern`,
 * `display` (cliënt + aanbieder), `partijen[]` (ITEM-0119 AC-1) en
 * `situaties[]` (flowId + staptype + groep + partijRol).
 *
 * `partijen[]` — spec-conforme kopie van `reis.partijen` per reis. Elke
 * entry bevat `{rol, identificator, identificatorType, defaultBestemming,
 * naam}`. Deze data voedt scherm B's partij-overzicht (mockup §2),
 * routerings-legenda en de per-partij bestemmings-schakelaar.
 *
 * Het `groep`-veld (ITEM-0118 AC-16) is `null` voor situaties zonder
 * groep-toewijzing, of een string ('S7') wanneer de situatie tot een
 * gedeelde UI-groep behoort. ITEM-0119 groepeert hierop, i.p.v. op
 * fragile flowId-prefix-parsing.
 *
 * Het `partijRol`-veld (ITEM-0119 AC-2) is `null` voor situaties zonder
 * partij-rol-koppeling, of de string-waarde uit de raw-situatie (bijv.
 * `'andere-aanbieder'` op S7-AANMELDEN). De UI gebruikt dit veld om per
 * flow-diagram-stap de bijbehorende partij op te zoeken en de
 * bestemmings-chip aan te sturen wanneer de schakelaar wordt omgezet.
 *
 * Deze functie is het contract van `GET /api/reis/catalogus` (AC-1).
 *
 * ITEM-0149 fase A AC-A7 — de response bevat naast `casusOmschrijving` óók
 * `casusNaam` ('Casus 03A') en `fixtureRef` ('03A'). Consumers (o.a.
 * `_bestandsnaamRapport`) kunnen `fixtureRef` direct lezen zonder de
 * casusNaam-string te parsen.
 *
 * @returns {Array<{casustype:string,kern:string,casusOmschrijving:string,casusNaam:string,fixtureRef:string,display:object,partijen:Array<object>,situaties:Array<object>}>}
 */
function getReisCatalogus() {
  return CASUSTYPEN.map((type) => {
    const reis = REIZEN[type];
    const partijen = Array.isArray(reis.partijen) ? reis.partijen : [];
    // ITEM-0136 — per situatie een `fixtureWaarden`-object opnemen.
    // Zelfde volgorde en lengte als `reis.situaties`. Voor situaties
    // zonder fixture-koppeling (bv. ontvangend, of een flowId die niet
    // in `FIXTURE_KEYS[type]` staat) is `fixtureWaarden` een leeg object.
    // De helper werpt nooit een exception (AC-2).
    const perSituatieFixture = _bouwFixtureWaardenVoorSituaties(reis);
    // ITEM-0149 fase A — canonieke casuïstiek-bron. De reis-definitie
    // leest de omschrijving voortaan via `getCasus(fixtureRef).omschrijving`
    // (AC-A6). Defensieve fallback op lege string wanneer een fixtureRef
    // (verkeerd) niet in casuistiek.js voorkomt — tests moeten dan falen
    // (zie casuistiek.test.js AC-A2 + reis-definitie.test.js AC-1).
    const fixtureRef = reis.anker && reis.anker.fixtureRef;
    const casusEntry = getCasus(fixtureRef);
    const casusOmschrijving = casusEntry && typeof casusEntry.omschrijving === 'string'
      ? casusEntry.omschrijving
      : '';
    // ITEM-0149 fase A AC-A7 — casusNaam en fixtureRef expliciet in de
    // catalogus-response zodat de UI en `_bestandsnaamRapport` het label
    // en de bare code direct kunnen lezen zonder de string te parsen.
    const casusNaam = fixtureRef ? `Casus ${fixtureRef}` : '';

    // ITEM-0153 fase C AC-C2 — casuslijn-hoofdstukken additief. De reis-UI
    // toont de casuslijn-strip bovenaan (mockup 4). Backward-compatible:
    // bestaande velden (casusOmschrijving, casusNaam, fixtureRef, display,
    // partijen, situaties) blijven identiek.
    const lijnEntries = fixtureRef ? getCasuslijn(casusEntry ? casusEntry.casuslijn : '') : [];
    const casuslijn = lijnEntries.map((c) => ({
      code:      c.code,
      titel:     c.titel,
      hoofdstuk: c.hoofdstuk,
      reisType:  c.reisType,
    }));
    const hoofdstukNr = casusEntry && Number.isInteger(casusEntry.hoofdstuk)
      ? casusEntry.hoofdstuk : null;
    const totaalHoofdstukken = fixtureRef ? getTotaalHoofdstukken(fixtureRef) : 0;
    const vervolgCasusCode = fixtureRef ? getVolgendeCasusInLijn(fixtureRef) : null;

    return {
      casustype: reis.casustype,
      kern:      reis.kern,
      casusOmschrijving,
      casusNaam,
      fixtureRef: typeof fixtureRef === 'string' ? fixtureRef : '',
      // ITEM-0153 fase C AC-C2 — nieuwe additieve velden.
      casuslijn,
      hoofdstukNr,
      totaalHoofdstukken,
      vervolgCasusCode,
      display:   _bouwDisplayVoorReis(reis),
      partijen:  partijen.map((p) => ({
        rol:               p.rol,
        identificator:     p.identificator,
        identificatorType: p.identificatorType,
        defaultBestemming: p.defaultBestemming,
        naam:              typeof p.naam === 'string' ? p.naam : null,
      })),
      situaties: reis.situaties.map((s, i) => ({
        flowId:         s.flowId,
        staptype:       s.staptype,
        groep:          typeof s.groep === 'string' ? s.groep : null,
        partijRol:      typeof s.partijRol === 'string' ? s.partijRol : null,
        fixtureWaarden: perSituatieFixture[i].fixtureWaarden,
      })),
    };
  });
}

module.exports = {
  CASUSTYPEN,
  REIZEN,
  getCasustypen,
  getReis,
  getReisCatalogus,
  // ITEM-0136 — helper + tabel geëxposeerd t.b.v. unit-tests.
  _internal: {
    FIXTURE_KEYS,
    _bouwFixtureWaardenVoorSituaties,
    _zoekFixtureRecord,
  },
};
