// ═══════════════════════════════════════════════════════════════════
// bronhouder-referentie-producer.js — Zone-1-referentie voor S7-S9
// (ITEM-0089 Fase A, ITEM-0090 volledige casuïstiek)
// ───────────────────────────────────────────────────────────────────
// Producent-laag die de al-bestaande `bronhouder-runner.voerBronhouderRunUit`
// voedt met gesimuleerde artefacten, zodat de leverancier in Zone 1 een
// spec-conform ijkpunt ("zo hoort het") ziet voor het bronhouder-spoor
// (S7-S9), gespiegeld aan de afnemer-referentie (S1-S4).
//
// Voor RAADPLEGENDE situaties (10 stuks) worden drie artefacten
// samengesteld, letterlijk uit de flow-definitie:
//   1. De uitgaande notificatie-payload (afzenderIDType AGB, ontvangerIDType
//      UZOVI, subject `Levering/{uuid}`, recordID `{prefix}/{uuid}`,
//      eventType uit flow.triggers[0].trigger).
//   2. De QLR-query = `flow.bronhouderRaadpleging.queryTemplate` — de runner
//      kopieert die LETTERLIJK naar `stappen[1].queryTemplate`
//      (bronhouder-runner.js r465), zodat er hier GEEN tweede kopie hoeft
//      te worden gehouden (memory reference_flow_query_template_volledig).
//   3. De LR-response als array-vormige spec-conforme fixture, gevuld met
//      de VOLLEDIGE selectieset per QLR-type (ITEM-0090). De casus is per
//      queryId vast (01A-Dennenrust, 07-De Boomgaard, 03A-overbrugging,
//      03B-1-intrekking); alle UUIDs zijn deterministisch afgeleid via
//      `registry.uuid(klasse, casus, seq)` zodat de notificatie ÉN de
//      response op dezelfde vaste IDs draaien (harde randvoorwaarde:
//      runner-`toetsResponse` doet `.find()` op de correlatievar).
//
// Voor INFORMERENDE situaties (4 stuks, `flow.informerend===true`) is er
// alléén de notificatie: de runner slaat stap 2+3 dan zelf over (holle
// pass, architectuurdoc §5.5). Er wordt geen `http.post` uitgevoerd.
//
// Injection-punten (bronhouder-runner.js):
//   - `ctx.ontvanger.wachtOpBronhouderNotificatie` (r368): retourneert
//     synchroon de gesimuleerde payload, geen wachttijd.
//   - `ctx.http.get`  (r150 via `haalLeverancierLrEndpoint`): fake adresboek-
//     record met GENESTE `systeemrollen[0].resourceEndpoint.resourceEndpointuri`
//     (QA-refinement aanvulling A — platte shape valt stil op RAADPLEGING_MISLUKT).
//   - `ctx.http.post` (r170): geeft de array-vormige LR-fixture terug.
//
// Ook expliciet: de bronhouder-runner.js is NIET gewijzigd (AC-16).
// Ook `fixtures/lr.js` en `fixtures/registry.js` blijven ongewijzigd
// (AC-12/16) — de producer bouwt de volledige selectieset inline, want
// drie van de tien flow-types vragen data die in lr.js ontbreekt
// (verzoekAanbieder voor Dennenrust-AGB, afstel-fixtures, en de
// broken leveringID-link in uitstelperiode 03A).
//
// Spec-verankering:
//   - iwlz-specs/generiek/schema.md — IDTypeEnum (AGB / UZOVI)
//   - iwlz-specs/leveringsregister-1/graphql/schema.md — `[Type!]` array-shape
//     (fundament voor fixture-response, ITEM-0088)
//   - iwlz-specs/leveringsregister-1/graphql/queries/**/QLR-000{2,3,4,6,7,8}-*.md
//   - iwlz-specs/leveringsregister-1/codelijsten/COD{165,167,168,578,1005,1006,1007}.md
//   - docs/opvang-modus/lean-conformiteit-architectuur.md — §3 richting B
//     (driedelige toets), §5.5 (holle pass, informerende situaties)
// ═══════════════════════════════════════════════════════════════════

'use strict';

const crypto = require('node:crypto');
const { voerBronhouderRunUit } = require('./bronhouder-runner');
const registry = require('./fixtures/registry');

// ─── Sandbox-conventies voor de gesimuleerde ontvanger ─────────────────
// Vaste waarden zodat de referentie deterministisch is; deze waarden
// raken geen echte OPA-checks (referentie-flow is volledig gemockt).
const SIMULATED_UZOVI = '5555';                       // fictieve ZK-UZOVI
const SIMULATED_AANBIEDER_ONTVANGER = '09090099';     // andere AGB (voor `_AANBIEDER`-triggers)
const SIMULATED_MOCK_LR_URL = 'https://sandbox-referentie/mock-lr/graphql';
const SIMULATED_ADRESBOEK_URL = 'http://sandbox-referentie/adresboek';

// ─── ITEM-0090: casus-mapping per flow ─────────────────────────────────
// Vaste casus-toewijzing per bronhouder-flow, afgeleid uit sectie-3 van
// ITEM-0090. De casus bepaalt welke UUIDs en welk cliëntprofiel de
// notificatie- én response-fixtures gebruiken. Consistentie tussen de
// twee is een harde randvoorwaarde: de runner-`toetsResponse` doet een
// `.find()` op de correlatievar en die MOET matchen.
//
// Raadplegende flows (10) mappen op één van vier casus:
//   • 01A     — Dennenrust verblijf (verblijf + behandeling)
//   • 07      — De Boomgaard VPT-verzoek
//   • 03A     — overbrugging thuis (uitstelperiode actief)
//   • 03B-1   — intrekking overbrugging (afstel)
//
// Informerende flows (4) delen dezelfde casus als hun raadplegende
// tegenhanger; hun IDs worden alleen in de notificatie-payload gebruikt.
const CASUS_PER_FLOW = {
  'S7-AANMELDEN-VERZOEKAANBIEDER': '01A',
  'S7-VERZOEK-ZK':                 '07',
  // ITEM-0156 — S7-VERZOEK is de geünificeerde flow (Verzoek + VerzoekAanbieder
  // in één handeling). Referentie draait op casus 02 (multi-aanbieder De Molen +
  // Zeezorg) omdat die casus BEIDE VA-varianten (eigen + andere) dekt en dus
  // de multi-trigger-fixture (twee notificaties) representeert. Voor de sub-
  // runs binnen `_voerMultiTriggerRunUit` blijft dit één casus-anker, de UUIDs
  // per trigger worden per-trigger afgeleid via `_klasseUitPrefix`.
  'S7-VERZOEK':                    '02',
  'S8-LEVERING-START':             '01A',
  'S9-LEVERING-GEWIJZIGD':         '01A',
  'S9-BEHANDELING-NIEUW':          '01A',
  'S9-BEHANDELING-GEWIJZIGD':      '01A',
  'S9-UITSTEL-NIEUW':              '03A',
  'S9-UITSTEL-GEWIJZIGD':          '03A',
  'S9-AFSTEL-NIEUW':               '03B-1',
  'S9-AFSTEL-GEWIJZIGD':           '03B-1',
  // Informerende (STOP) flows — casus arbitrary maar deterministisch.
  'S8-LEVERING-STOP':              '01A',
  'S9-BEHANDELING-STOP':           '01A',
  'S9-UITSTEL-STOP':               '03A',
  'S9-AFSTEL-STOP':                '03B-1',
};

// Casus-label voor UI-weergave (AC-14). Geen backlog-/ticket-refs
// (memory feedback_geen_backlog_refs_in_ui): alleen casus-code + naam +
// korte kwalificatie.
const CASUS_LABEL = {
  '01A':   'Casus 01A — Dennenrust (verblijf + behandeling)',
  '07':    'Casus 07 — De Boomgaard (VPT-verzoek zorgkantoor)',
  '03A':   'Casus 03A — overbrugging thuis (uitstelperiode actief)',
  '03B-1': 'Casus 03B-1 — intrekking overbrugging (afstel)',
  '02':    'Casus 02 — De Molen + Zeezorg (multi-aanbieder Verzoek)',
};

// Trigger-naam-conventie in de spec:
//   *_AANBIEDER   → ontvanger is een andere aanbieder (AGB)
//   *_ZORGKANTOOR → ontvanger is een zorgkantoor (UZOVI)
// S7-AANMELDEN-VERZOEKAANBIEDER is de enige aanbieder-gerichte notificatie
// in de huidige 14-flow set; alle overige (S7-VERZOEK-ZK, S8, S9) gaan naar
// een ZK-ontvanger.
function bepaalOntvanger(trigger) {
  if (typeof trigger === 'string' && trigger.endsWith('_AANBIEDER')) {
    return { ontvangerIDType: 'AGB', ontvangerID: SIMULATED_AANBIEDER_ONTVANGER };
  }
  return { ontvangerIDType: 'UZOVI', ontvangerID: SIMULATED_UZOVI };
}

// GraphQL-conventie: root-veld = lowercase-first van PascalCase-operatienaam.
// `VerzoekAanbieder` → `verzoekAanbieder`, `Leveringperiode` → `leveringperiode`.
function camelCase(pascalCase) {
  if (!pascalCase || typeof pascalCase !== 'string') return '';
  return pascalCase.charAt(0).toLowerCase() + pascalCase.slice(1);
}

// ─── deterministische UUID-helper ──────────────────────────────────────
// `registry.uuid` dekt alle bekende klassen inclusief `Afstel` sinds de
// prefix `'e'` in KLASSE_PREFIX is opgenomen (afstel-fixtures beschikbaar
// vanaf casus 16H). De lokale Afstel-tak hieronder produceert exact
// dezelfde UUID als `registry.uuid('Afstel', casus, seq)`; hij blijft
// bewust behouden als vangnet mocht de klasse in de toekomst uit
// KLASSE_PREFIX verdwijnen en om lokaal onafhankelijk aantoonbaar te zijn.
function casusUuid(klasse, casus, seq = 1) {
  if (klasse === 'Afstel') {
    const suffix = registry.casusSuffix(casus);
    const p8 = 'eeeeeeee';
    const p4 = 'eeee';
    const tail = (suffix + String(seq).padStart(9, '0')).slice(-12).padStart(12, '0');
    return `${p8}-${p4}-${p4}-${p4}-${tail}`;
  }
  return registry.uuid(klasse, casus, seq);
}

// Bepaal de recordID-klasse uit de recordIdPrefix van de flow-trigger.
// Bij een onbekende prefix (zou nu niet moeten voorkomen) valt de helper
// terug op een random UUID — dan is de flow gewoon niet
// spec-geregistreerd voor deterministische fixtures.
function _klasseUitPrefix(prefix) {
  switch (prefix) {
    case 'VerzoekAanbieder':   return 'VerzoekAanbieder';
    case 'Verzoek':            return 'Verzoek';
    case 'Leveringperiode':    return 'Leveringperiode';
    case 'Behandelingperiode': return 'Behandelingperiode';
    case 'Uitstelperiode':     return 'Uitstelperiode';
    case 'Afstel':             return 'Afstel';
    default:                   return null;
  }
}

// ─── ITEM-0113 / ITEM-0179 / ITEM-0182: seq per flow ───────────────────
// Sommige flows kiezen een specifieke leveringperiode-variant uit lr.js.
// S9-LEVERING-GEWIJZIGD prikt op de bestaande LP van casus 01A (seq:1);
// die krijgt in lr.js een `einddatum` (2026-06-09) + `beeindigingReden`
// '19' (COD1005: definitief beëindigd) mee, waardoor de referentie-run
// een spec-conform einde-levering-scenario dekt (LRG0043 richting 1).
//
// ITEM-0179 legde in `flow-test-engine/reis-definitie.js` vast dat de
// ketentest-reis-instructiekaart voor "Gewijzigde leveringperiode" LP
// seq:1 toont ("wijziging op de bestaande LP"). ITEM-0182 trekt de
// losse-situatie-referentie ("Zo hoort het") gelijk zodat beide
// contexten dezelfde `leveringperiodeID` en `einddatum` tonen.
//
// LP seq:2 blijft in lr.js aanwezig voor LRG0002-aansluiting (2026-06-10
// als opvolger), maar wordt niet meer geselecteerd voor deze flow.
// Overige flows gebruiken seq:1 (default).
const SEQ_PER_FLOW = {
  'S9-LEVERING-GEWIJZIGD': 1,
};

// ─── ITEM-0090: haalCasusIds — vervanger van genereerUuids ─────────────
// Retourneert deterministische UUIDs op basis van de casus-mapping.
// `bemuuid` = Bemiddelingspecificatie-UUID (voor `subject: Levering/{...}`).
// `recuuid` = klasse-UUID uit recordIdPrefix (voor
// `recordID: {prefix}/{...}`). Beide zijn identiek tussen runs — de
// referentie is nu stabiel per flow, geen willekeur meer (AC-1).
// ITEM-0113 / ITEM-0182: `recSeq` respecteert SEQ_PER_FLOW zodat
// S9-LEVERING-GEWIJZIGD LP seq:1 uit lr.js selecteert (de bestaande LP
// die met een `einddatum` + `beeindigingReden` wordt gewijzigd). Dat
// spiegelt de ketentest-reis-instructiekaart (ITEM-0179).
//
// ITEM-0156 — extra parameter `triggerEntry`. Voor multi-trigger flows
// (S7-VERZOEK) bepaalt de trigger-entry welke recordIdPrefix + UUID wordt
// gebruikt. Zonder deze parameter valt de helper terug op `flow.triggers[0]`
// (backward-compat voor bestaande single-trigger flows).
function haalCasusIds(flow, triggerEntry) {
  // ITEM-0209 — bij expliciete casus-parametrisatie (server.js casus-override
  // via `bouwGeparametriseerdeFlow`) draagt de flow-instantie een
  // `_casusOverride: true`-marker; dan is `flow.fixtureRef` leidend boven de
  // default-mapping. Zonder marker valt de helper terug op
  // CASUS_PER_FLOW[flow.id] (backward-compat: bestaande registry-defaults
  // dragen `fixtureRef = '01A'`, maar de producer heeft casus-specifieke
  // hardcoded records voor S7-VERZOEK-ZK='07', S9-UITSTEL-*='03A', etc.).
  const casus = (flow && flow._casusOverride && flow.fixtureRef)
    || CASUS_PER_FLOW[flow.id];
  const entry = triggerEntry || (flow.triggers && flow.triggers[0]) || {};
  const prefix = entry.recordIdPrefix;
  const klasse = _klasseUitPrefix(prefix);
  const recSeq = SEQ_PER_FLOW[flow.id] || 1;
  if (!casus || !klasse) {
    // Onbekende flow — val terug op willekeurige UUIDs zodat oudere paden
    // niet stilvallen. De testregistratie (AC-12) telt exact 14 flows en
    // die staan allemaal in CASUS_PER_FLOW, dus dit pad wordt in praktijk
    // niet geraakt.
    return {
      bemuuid:     crypto.randomUUID(),
      verzoekuuid: crypto.randomUUID(),
      recuuid:     crypto.randomUUID(),
      casus:       casus || null,
    };
  }
  return {
    bemuuid:     registry.uuid('Bemiddelingspecificatie', casus, 1),
    // ITEM-0156 herwerk (iter-3) — Verzoek-UUID nodig als subject-bron voor
    // NIEUW_VERZOEKAANBIEDER_AANBIEDER (spec:
    // iwlz-specs/leveringsregister-1/graphql/notificaties/
    // NIEUW_VERZOEKAANBIEDER_AANBIEDER.md § Inhoud: subject = Verzoek/{VerzoekID}).
    // Deterministisch per casus; casussen zonder Verzoek in de fixture
    // produceren toch een stabiele UUID (geen throw). Alleen consumers die
    // NIEUW_VERZOEKAANBIEDER_AANBIEDER opstellen gebruiken deze waarde.
    verzoekuuid: casusUuid('Verzoek', casus, 1),
    recuuid:     casusUuid(klasse, casus, recSeq),
    casus,
  };
}

// Bouw de gesimuleerde notificatie-payload uit de flow-definitie.
// Spec-anker: iwlz-specs/generiek/schema.md IDTypeEnum, en de per-notificatie
// MD onder iwlz-specs/leveringsregister-1/graphql/notificaties/.
//
// ITEM-0156 — extra parameter `triggerEntry`. Voor multi-trigger flows
// (S7-VERZOEK) bepaalt de trigger-entry welke eventType/recordIdPrefix wordt
// gebruikt. Zonder deze parameter valt de helper terug op `flow.triggers[0]`
// (backward-compat).
//
// ITEM-0156 herwerk (iter-3) — subject-keuze per trigger/eventType.
// Vóór deze fix gebruikte de payload UNIVERSEEL `Levering/{bemuuid}` als
// subject. De spec eist per eventType een eigen subject-shape (bewijs:
// iwlz-specs/leveringsregister-1/graphql/notificaties/*.md § Inhoud):
//   - NIEUW_VERZOEK_ZORGKANTOOR         → Levering/{bemiddelingspecificatieID}
//   - NIEUW_VERZOEKAANBIEDER_AANBIEDER  → Verzoek/{VerzoekID}
// De keuze staat expliciet uit in `_bepaalSubject`; niet-Verzoek-triggers
// vallen door op de Levering-default (backward-compat voor S8/S9).
function _bepaalSubject(trigger, uuids) {
  if (trigger === 'NIEUW_VERZOEKAANBIEDER_AANBIEDER') {
    return `Verzoek/${uuids.verzoekuuid}`;
  }
  // Default: alle _ZORGKANTOOR-triggers + informerende STOP-triggers.
  return `Levering/${uuids.bemuuid}`;
}

function bouwGesimuleerdeNotificatiePayload(flow, uuids, triggerEntry) {
  const t = triggerEntry || (flow.triggers && flow.triggers[0]) || {};
  const { ontvangerIDType, ontvangerID } = bepaalOntvanger(t.trigger);
  return {
    eventType:       t.trigger,
    afzenderID:      flow.virtueleZaAgb,
    afzenderIDType:  'AGB',
    ontvangerID,
    ontvangerIDType,
    timestamp:       new Date().toISOString(),
    subjectList: [{
      subject:  _bepaalSubject(t.trigger, uuids),
      recordID: `${t.recordIdPrefix}/${uuids.recuuid}`,
    }],
  };
}

// Reken uit welke variabelen de runner uit deze notificatie zal
// afleiden. Bij dataChaining volgt dit exact het runner-pad; zonder
// dataChaining is dit het legacy S7-ZA-pad (verzoekAanbiederID + aanbieder).
//
// ITEM-0121 — `ontvangerID` (parameter) is beschikbaar als bron voor
// dataChaining (spiegelt bronhouder-runner.chainVariabelen). De legacy
// S7-ZA-fallback gebruikt ontvangerID voor `aanbieder` (spec-conform,
// spiegelt bronhouder-runner.js LEGACY-pad).
//
// ITEM-0156 — extra parameter `br`. Bij multi-trigger flows leest de
// runner de BR uit de trigger-entry (i.p.v. flow-level); we spiegelen
// dat hier zodat de referentie-producer voor S7-VERZOEK BEIDE trigger-
// BR's correct kan doorlopen. Zonder `br` valt de helper terug op
// `flow.bronhouderRaadpleging`.
function bepaalVerwachteVariabelen(flow, uuids, agb, ontvangerID, br) {
  if (flow.informerend) return null;
  const raadpleging = br || flow.bronhouderRaadpleging;
  if (!raadpleging) return null;
  if (raadpleging.dataChaining) {
    const vars = {};
    for (const [naam, cfg] of Object.entries(raadpleging.dataChaining)) {
      if (cfg.bron === 'recordID')        vars[naam] = uuids.recuuid;
      else if (cfg.bron === 'subject')    vars[naam] = uuids.bemuuid;
      else if (cfg.bron === 'afzenderID') vars[naam] = agb;
      else if (cfg.bron === 'ontvangerID') vars[naam] = ontvangerID;
    }
    return vars;
  }
  // Legacy S7-ZA-pad (bronhouder-runner.js LEGACY-branch).
  return {
    verzoekAanbiederID: uuids.recuuid,
    aanbieder:          ontvangerID || agb,   // ITEM-0121: ontvangerID heeft voorrang
  };
}

// ─── ITEM-0090: casus-specifieke sub-record-builders ───────────────────
// Elke helper produceert een spec-conforme sub-node conform de SDL. Codes
// zijn geverifieerd tegen iwlz-specs/leveringsregister-1/codelijsten/:
//   COD165 toewijzingSoort           : 1 (Regulier), 3 (Overbrugging), 5 (Administratief)
//   COD578 leveringsvorm             : 2 (PGB), 4 (Verblijf), 5 (VPT), 7 (MPT), 8 (DTV), 9 (VKB)
//   COD167 leveringsstatus           : ..., 2 (Wacht op voorkeur), ...
//   COD168 leveringsstatusClassificatie : ..., 12 (Voorkeuraanbieder leidend), ...
//   COD1005 beeindigingReden         : 17, 19, 20, 23
//   COD1006 uitstel-reden            : 12, 18
//   COD1007 afstel-reden             : 12 (Cliënt wil de zorg niet), 21 (Overdracht toewijzing)

// Client-record uit de identiteits-registry (clientID + bsn conform LR-SDL).
function _clientNode(casus) {
  const c = registry.clientVoorCasus(casus);
  return { clientID: c.clientID, bsn: c.bsn };
}

// Leveringperiode-node voor casus 01A (Dennenrust verblijf + behandeling).
function _leveringperiode01A() {
  return {
    leveringperiodeID:   registry.uuid('Leveringperiode', '01A', 1),
    ingangsdatum:        '2026-05-10',
    vaststellingMoment:  '2026-05-11T09:00:00.000+02:00',
    sleuteldatum:        '2026-05-08',
    einddatum:           null,
    beeindigingReden:    null,
    aanbiederBestemming: null,
    behandelingperiodes: [{
      behandelingperiodeID: registry.uuid('Behandelingperiode', '01A', 1),
      ingangsdatum:         '2026-05-10',
      einddatum:            null,
    }],
  };
}

// Leveringperiode-node voor casus 01A — gewijzigde variant (seq:1, ITEM-0182).
// Zelfde LP als seq:1, aangevuld met einddatum + beeindigingReden '19'
// (COD1005: definitief beëindigd, LRI0006). Waarden spiegelen lr.js seq:1
// (`einddatum: '2026-06-09'`), zodat de losse-situatie-referentie ("Zo
// hoort het") consistent is met de ketentest-reis-instructiekaart die
// dezelfde LP seq:1 toont (ITEM-0179). Deterministisch gecorreleerd via
// registry.uuid('Leveringperiode', '01A', 1) — matcht met de recuuid die
// haalCasusIds voor S9-LEVERING-GEWIJZIGD produceert (SEQ_PER_FLOW=1).
function _leveringperiode01A_beeindigd() {
  return {
    leveringperiodeID:   registry.uuid('Leveringperiode', '01A', 1),
    ingangsdatum:        '2026-05-10',
    vaststellingMoment:  '2026-06-10T09:00:00.000+02:00',
    sleuteldatum:        '2026-05-08',
    einddatum:           '2026-06-09',
    beeindigingReden:    '19',                          // COD1005
    aanbiederBestemming: null,
    behandelingperiodes: [{
      behandelingperiodeID: registry.uuid('Behandelingperiode', '01A', 1),
      ingangsdatum:         '2026-05-10',
      einddatum:            '2026-06-09',
    }],
  };
}

// Leveringperiode-node voor casus 03B-1 (intrekking overbrugging).
// LP wordt beëindigd per '2026-10-13' met beeindigingReden '19'
// (COD1005: definitief beëindigd). Geen behandelingperiodes bij een
// overbrugging.
function _leveringperiode03B1() {
  return {
    leveringperiodeID:   registry.uuid('Leveringperiode', '03B-1', 1),
    ingangsdatum:        '2026-08-17',  // moet gelijk zijn aan fixtures/lr.js 03B-1 LP (één testset, één waarheid)
    vaststellingMoment:  '2026-10-14T09:00:00.000+02:00',
    sleuteldatum:        null,
    einddatum:           '2026-10-13',
    beeindigingReden:    '19',                          // COD1005
    aanbiederBestemming: null,
    behandelingperiodes: [],
  };
}

// Uitstelperiode-node voor casus 03A (overbrugging thuis wachtend op
// Verblijf Berkenbos). LRG0014: bij leveringsstatus '2' (Wacht op
// voorkeur) zijn classificaties 13-19 toegestaan; '13' = Specifieke
// locatie/woonwens past narratief bij "wacht op Berkenbos".
function _uitstelperiode03A() {
  return {
    uitstelperiodeID:              registry.uuid('Uitstelperiode', '03A', 1),
    ingangsdatum:                  '2026-08-04',
    vaststellingMoment:            '2026-08-04T09:00:00.000+02:00',
    reden:                         '18',                // COD1006
    leveringsstatus:               '2',                 // COD167
    leveringsstatusClassificatie:  '13',                // COD168 (LRG0014)
    einddatum:                     null,
  };
}

// Levering-node voor casus 01A (Dennenrust verblijf). Uitstel/afstel leeg
// want deze casus loopt schoon: verblijf begint na sleuteldatum, geen
// wacht en geen afstel.
function _levering01A() {
  return {
    leveringID:                 registry.uuid('Levering', '01A', 1),
    bemiddelingspecificatieID:  registry.uuid('Bemiddelingspecificatie', '01A', 1),
    client:                     _clientNode('01A'),
    leveringperiodes:           [_leveringperiode01A()],
    uitstelperiodes:            [],
    afstel:                     null,
  };
}

// Levering-node voor casus 03A (overbrugging thuis) — leveringperiodes []
// omdat de overbrugging pure uitstel is en de LP-koppeling in lr.js voor
// bsSeq:1 ontbreekt. Voor de referentie is dit spec-consistent: een
// levering die alleen uitstel heeft, kan lege leveringperiodes hebben.
function _levering03A() {
  return {
    leveringID:                 registry.uuid('Levering', '03A', 1),
    bemiddelingspecificatieID:  registry.uuid('Bemiddelingspecificatie', '03A', 1),
    client:                     _clientNode('03A'),
    leveringperiodes:           [],
    uitstelperiodes:            [_uitstelperiode03A()],
    afstel:                     null,
  };
}

// Levering-node voor casus 03B-1 (intrekking overbrugging). LP is
// beëindigd; het afstel-record hangt er in QLR-0008-ZK BEWUST niet aan
// (spec-annotatie: "afstel hoeft niet extra opgevraagd te worden ...").
// Voor QLR-0007-ZK/0003-ZK zou afstel wel aanwezig zijn — daar gebruiken
// we dit sub-record niet.
function _levering03B1({ metAfstel = false } = {}) {
  const lev = {
    leveringID:                 registry.uuid('Levering', '03B-1', 1),
    bemiddelingspecificatieID:  registry.uuid('Bemiddelingspecificatie', '03B-1', 1),
    client:                     _clientNode('03B-1'),
    leveringperiodes:           [_leveringperiode03B1()],
    uitstelperiodes:            [],
  };
  if (metAfstel) {
    lev.afstel = _afstel03B1();
  }
  return lev;
}

// Verzoek-node voor casus 01A. Dennenrust levert Verblijf; het "verzoek"
// is hier synthetisch (bestaat niet als apart record in lr.js voor 01A)
// maar spec-conform gevuld met casus-consistente data.
function _verzoek01A() {
  return {
    verzoekID:       registry.uuid('Verzoek', '01A', 1),
    verzoekdatum:    '2026-05-08',
    product:         '755',                    // Verblijf-product (fictief)
    toewijzingSoort: '1',                      // COD165: Regulier
    leveringsvorm:   '4',                      // COD578: Verblijf
    volume:          null,
    eenheid:         null,
    frequentie:      null,
    // LRG0035/LRG0037: doelmatig en verantwoord moeten LEEG zijn wanneer
    // leveringsvorm ∉ {'7','8'} (MPT/DTV). Voor Verblijf (lv=4) → null.
    // Was voorheen '1' (COD260 Ja) — spec-drift die door de spec-regelmotor
    // (ITEM-0147) aan het licht is gekomen.
    doelmatig:       null,
    toeslagreden:    null,
    verantwoord:     null,
    verzoekAanbieders: [{
      verzoekAanbiederID:     registry.uuid('VerzoekAanbieder', '01A', 1),
      aanbieder:              '09090001',      // Dennenrust
      toewijzingIngangsdatum: '2026-05-10',
      toewijzingEinddatum:    null,
      // LRG0041 / LDT_Percentage: 10000 = 100,00% (honderdste procenten).
      // Single-aanbieder Verblijf → volledige toewijzing. ITEM-0124.
      toewijzingPercentage:   10000,
      opname:                 '1',
      regiehouder:            '1',
    }],
    levering: {
      leveringID: registry.uuid('Levering', '01A', 1),
      client:     _clientNode('01A'),
    },
  };
}

// Afstel-node voor casus 03B-1. Reden '12' uit COD1007 = "Cliënt wil de
// zorg of ondersteuning niet". aanbiederBestemming null want er is geen
// vervolg-aanbieder.
function _afstel03B1() {
  return {
    afstelID:            casusUuid('Afstel', '03B-1', 1),
    afsteldatum:         '2026-10-14',
    vaststellingMoment:  '2026-10-14T09:00:00.000+02:00',
    reden:               '12',                 // COD1007
    aanbiederBestemming: null,
  };
}

// ─── ITEM-0090: bouwLrResponseRecord — volledige selectieset per QLR ──
// Schakelt op `br.queryId`. Geen mock-graphql-route: de producer levert
// het record inline zodat correlatie (haalCasusIds → notificatie-payload)
// en selectieset (spec-templates) op één plek deterministisch worden.
// Reden voor inline (NIET via mock-graphql/lr.js): drie flow-types
// vragen data die in lr.js ontbreekt (verzoekAanbieder voor Dennenrust,
// afstel-records, uitstelperiode 03A leveringID-link) — zie ITEM-0090
// sectie-3 QA-verificatie.
function bouwLrResponseRecord(flow, verwacht, agb, triggerBr) {
  // ITEM-0156 — bij multi-trigger flows lezen we de BR uit de trigger-entry
  // (via `triggerBr`); bij single-trigger flows blijft flow-level BR de bron.
  const br = triggerBr || flow.bronhouderRaadpleging;
  const correlatieVars = Array.isArray(br.correlatieVars) && br.correlatieVars.length > 0
    ? br.correlatieVars
    : (br.correlatieVar ? [br.correlatieVar] : []);

  switch (br.queryId) {
    // ───── QLR-0002-ZA (S7-AANMELDEN-VERZOEKAANBIEDER, casus 01A) ─────
    // Correlatie: verzoekAanbiederID + aanbieder (ITEM-0121: dataChaining
    // maps `aanbieder` op notificatie.ontvangerID → verwacht.aanbieder is
    // gelijk aan de raadplegende aanbieder-AGB, NIET aan afzender-`agb`).
    // Runner correleert op beide sleutels; response-record MOET dus de
    // ontvanger-AGB dragen om te matchen.
    case 'QLR-0002-ZA':
      return {
        verzoekAanbiederID:     verwacht.verzoekAanbiederID,
        aanbieder:              verwacht.aanbieder,
        toewijzingIngangsdatum: '2026-05-10',
        toewijzingEinddatum:    null,
        // LRG0041 / LDT_Percentage: 10000 = 100,00% (honderdste procenten,
        // single-aanbieder casus-01A Verblijf). ITEM-0124.
        toewijzingPercentage:   10000,
        opname:                 '1',
        regiehouder:            '1',
        verzoek:                _verzoek01A(),
      };

    // ───── QLR-0004-ZK (S7-VERZOEK-ZK, casus 07) ──────────────────────
    // Correlatie: verzoekID (via where-filter op top-level verzoek).
    case 'QLR-0004-ZK':
      return {
        verzoekID:       verwacht.verzoekID,
        verzoekdatum:    '2026-07-05',
        product:         '755',
        toewijzingSoort: '1',                          // COD165: Regulier
        leveringsvorm:   '5',                          // COD578: VPT
        volume:          null,
        eenheid:         null,
        frequentie:      null,
        // LRG0035/LRG0037: doelmatig en verantwoord MOETEN LEEG zijn bij
        // leveringsvorm ∉ {'7','8'}. Casus 07 is VPT (lv=5) → beide null.
        // Voorheen '1' (COD260 Ja) — spec-drift die door de spec-regelmotor
        // (ITEM-0147) aan het licht is gekomen.
        doelmatig:       null,
        toeslagreden:    null,
        verantwoord:     null,
        verzoekAanbieders: [{
          verzoekAanbiederID:     registry.uuid('VerzoekAanbieder', '07', 1),
          aanbieder:              '09090010',          // De Boomgaard
          toewijzingIngangsdatum: '2026-07-05',
          toewijzingEinddatum:    null,
          // LRG0041 / LDT_Percentage: 10000 = 100,00% (honderdste procenten,
          // single-aanbieder casus-07 VPT). Consistent met de lr.js-fixture
          // (`services/developer-portaal/src/fixtures/lr.js`) voor casus-07.
          // ITEM-0124.
          toewijzingPercentage:   10000,
          opname:                 null,
          regiehouder:            '1',
        }],
        levering: {
          leveringID:                registry.uuid('Levering', '07', 1),
          bemiddelingspecificatieID: verwacht.bemiddelingspecificatieID,
          client:                    _clientNode('07'),
        },
      };

    // ───── QLR-0006-ZK (S8-LEVERING-START / S9-LEVERING-GEWIJZIGD, 01A) ─
    // Correlatie: leveringperiodeID (via top-level where-filter).
    // ITEM-0113 / ITEM-0182: discrimineer op flow.id. S8 = actieve LP
    // (seq:1, geen einddatum). S9 = dezelfde LP na wijziging (seq:1 in
    // lr.js, nu mét einddatum '2026-06-09' + beeindigingReden '19').
    // Beide varianten zijn spec-conform LRG0043. De keuze voor seq:1
    // spiegelt de ketentest-reis-instructiekaart (ITEM-0179): een
    // gewijzigde leveringperiode is een MUTATIE op de bestaande LP,
    // niet een nieuwe periode. LP seq:2 in lr.js dient uitsluitend voor
    // LRG0002-aansluiting en wordt niet meer geselecteerd voor deze flow.
    case 'QLR-0006-ZK': {
      const isGewijzigd = flow.id === 'S9-LEVERING-GEWIJZIGD';
      const lpNode      = isGewijzigd ? _leveringperiode01A_beeindigd() : _leveringperiode01A();
      return {
        ...lpNode,
        // Overrule leveringperiodeID zodat correlatie zeker matcht met
        // de recuuid uit de notificatie-payload.
        leveringperiodeID: verwacht.leveringperiodeID,
        levering: {
          ..._levering01A(),
          // Overrule bemiddelingspecificatieID naar de bemuuid uit de
          // notificatie (nested `levering(where:bemiddelingspecificatieID)`).
          bemiddelingspecificatieID: verwacht.bemiddelingspecificatieID,
          // Zorg dat de eerste leveringperiode óók de correlatievar draagt
          // en dezelfde variant heeft als het top-level record.
          leveringperiodes: [{
            ...lpNode,
            leveringperiodeID: verwacht.leveringperiodeID,
          }],
        },
      };
    }

    // ───── QLR-0010-ZK (S9-BEHANDELING-NIEUW / -GEWIJZIGD, casus 01A) ─
    // Correlatie: behandelingperiodeID (via top-level where-filter).
    // Root = behandelingperiode; daaronder één leveringperiode (object,
    // geen lijst) met de levering (where: bemiddelingspecificatieID).
    case 'QLR-0010-ZK': {
      const lp = _leveringperiode01A();
      const bp = { ...lp.behandelingperiodes[0], behandelingperiodeID: verwacht.behandelingperiodeID };
      const lpNode = { ...lp, behandelingperiodes: [bp] };
      return {
        ...bp,
        leveringperiode: {
          ...lpNode,
          levering: {
            ..._levering01A(),
            bemiddelingspecificatieID: verwacht.bemiddelingspecificatieID,
            leveringperiodes: [lpNode],
          },
        },
      };
    }

    // ───── QLR-0007-ZK (S9-UITSTEL-NIEUW / -GEWIJZIGD, casus 03A) ─────
    // Correlatie: uitstelperiodeID (via top-level where-filter).
    case 'QLR-0007-ZK': {
      const uitstel = _uitstelperiode03A();
      return {
        ...uitstel,
        uitstelperiodeID: verwacht.uitstelperiodeID,
        levering: {
          ..._levering03A(),
          bemiddelingspecificatieID: verwacht.bemiddelingspecificatieID,
          uitstelperiodes: [{
            ..._uitstelperiode03A(),
            uitstelperiodeID: verwacht.uitstelperiodeID,
          }],
        },
      };
    }

    // ───── QLR-0008-ZK (S9-AFSTEL-NIEUW / -GEWIJZIGD, casus 03B-1) ────
    // Correlatie: afstelID (via top-level where-filter). Afstel NIET
    // nested in levering (spec-annotatie in QLR-0008-ZK.md).
    case 'QLR-0008-ZK': {
      const afstel = _afstel03B1();
      return {
        ...afstel,
        afstelID: verwacht.afstelID,
        levering: {
          // _levering03B1 zonder `metAfstel:true` — afstel is NIET nested.
          ..._levering03B1(),
          bemiddelingspecificatieID: verwacht.bemiddelingspecificatieID,
        },
      };
    }

    // ───── Onbekende queryId — behoudt oude minimale shape ────────────
    // Dit pad is defensief: nieuwe QLR-types die nog geen inline fixture
    // hebben blijven functioneel (correlatievelden aanwezig) tot er een
    // volgticket bijkomt.
    default: {
      const rec = {};
      for (const v of correlatieVars) rec[v] = verwacht[v];
      if (!br.dataChaining) {
        rec.aanbieder             = agb;
        rec.toewijzingIngangsdatum = '2026-10-14';
      }
      return rec;
    }
  }
}

// Verpak het record in de spec-conforme array-shape
// (`{ status:200, data:{ data:{ [veld]:[record] } } }`), ITEM-0088-shape.
//
// ITEM-0156 — extra parameter `triggerBr`. Bij multi-trigger flows draagt
// elke trigger-entry een eigen BR (queryTemplate/operatienaam); die geeft
// de root-veldnaam. Bij single-trigger flows blijft flow-level BR leidend.
function bouwLrResponse(flow, verwacht, agb, triggerBr) {
  const br  = triggerBr || flow.bronhouderRaadpleging;
  const veld = camelCase(br.operatienaam);
  const rec  = bouwLrResponseRecord(flow, verwacht, agb, triggerBr);
  return {
    status: 200,
    data: {
      data: {
        [veld]: [rec],
      },
    },
  };
}

// Adresboek-mock: GENESTE structuur (QA-refinement aanvulling A). Een platte
// mock levert `systeemrol=undefined` en RAADPLEGING_MISLUKT voor alle 10
// raadplegende flows.
//
// ITEM-0214 AC-3 — voeg `tokenEndpoint.tokenEndpointuri` toe. Zonder dit veld
// gooit de bronhouder-runner bij PEP AAN "mist tokenEndpointuri" (r683) en
// faalt de referentie-run met RAADPLEGING_MISLUKT. De URL gebruikt de
// .invalid-TLD (memory reference_fail_loud_invalid_placeholder): mocht de
// mock ooit wegvallen, dan faalt een échte HTTP-call gegarandeerd — geen
// stille regressie naar een echte auth-server. Bij PEP UIT (default) is dit
// veld irrelevant: de runner leest tokenEndpointuri pas na de PEP-check.
const SIMULATED_TOKEN_ENDPOINT_URI = 'https://sandbox-referentie.invalid/token';

function bouwGesimuleerdAdresboekRecord() {
  return {
    status: 200,
    data: {
      systeemrollen: [
        {
          systeemrolcode:  'REGISTER',
          resourceEndpoint: { resourceEndpointuri: SIMULATED_MOCK_LR_URL },
        },
      ],
      tokenEndpoint: { tokenEndpointuri: SIMULATED_TOKEN_ENDPOINT_URI },
    },
  };
}

// fetchClient-achtige ctx.http-mock met call-counter voor de test-assert
// "informerend → 0 posts" (AC-5).
//
// ITEM-0156 — `lrResponsePerOperatienaam` is een map { operatienaam →
// lrResponse } zodat multi-trigger flows twee ver­schillende responses
// kunnen leveren. Bij ontbrekende map valt de mock terug op single-response.
// De runner post naar één endpoint (het adresboek-endpoint) met de query
// als body; we discrimineren op de query-tekst.
//
// ITEM-0214 AC-4 — token-post-tak. Bij PEP AAN post de runner ook naar de
// token-endpoint (bronhouder-runner.js r291) met body
// `{ grant_type: 'client_credentials', scope, audience, access_token }`.
// Die post MOET geretourneerd worden als `{ status:200, data:{ access_token }}`
// anders faalt de runner op "Kon geen access_token verkrijgen" (r301).
// De token-post wordt NIET geteld in `postCount` — de bestaande AC-4/5-tests
// tellen `aantalHttpPosts` als "aantal LR-raadplegingen", zodat de baseline
// "informerend → 0 posts / raadplegend → 1 per trigger" niet regresseert
// wanneer pepAan=true is.
//
// Discriminator (memory feedback_discriminator_returnwaarde_casing_guard):
// een body zonder `grant_type` en met `query`-veld is een LR-post.
// Een body met exact `grant_type: 'client_credentials'` is een token-post.
// Beide takken hebben expliciete tests in
// `bronhouder-referentie-producer.test.js` (ITEM-0214).
function bouwHttpMock(lrResponse, lrResponsePerOperatienaam) {
  let postCount = 0;
  return {
    async get(_url, _cfg) {
      return bouwGesimuleerdAdresboekRecord();
    },
    async post(_url, body, _cfg) {
      // ITEM-0214 — token-post discriminator: retourneer een gesimuleerd
      // access_token en tel de call NIET (bewaart aantalHttpPosts=1 per
      // LR-raadpleging). Zonder deze tak faalt de runner bij pepAan=true
      // op "Kon geen access_token verkrijgen".
      if (body && body.grant_type === 'client_credentials') {
        return {
          status: 200,
          data: { access_token: 'gesimuleerd-referentie-token' },
        };
      }
      postCount++;
      if (lrResponsePerOperatienaam && body && typeof body.query === 'string') {
        // Match op de query-header met woord-grens: "query Verzoek(" i.p.v.
        // "query Verzoek" (dat matcht óók "query VerzoekAanbieder"). Voor de
        // multi-trigger flow (S7-VERZOEK) is dit onderscheid nodig — beide
        // operatienamen delen de prefix "Verzoek".
        for (const [operatienaam, resp] of Object.entries(lrResponsePerOperatienaam)) {
          if (body.query.includes(`query ${operatienaam}(`)) return resp;
        }
      }
      return lrResponse;
    },
    _getPostCount() { return postCount; },
  };
}

// Ontvanger-mock: retourneert de gesimuleerde notificatie synchroon.
// tijdvensterMs speelt geen rol (runner krijgt onmiddellijke ontvangst).
//
// ITEM-0156 — `payloadPerTrigger` is een map { triggerNaam → payload } zodat
// multi-trigger flows per sub-run de juiste notificatie terugkrijgen. De
// runner van S7-VERZOEK zet `subFlow.triggers = [entry]`, dus zijn call
// naar `wachtOpBronhouderNotificatie` verwacht de trigger van die entry.
// De mock inspecteert `flow.triggers[0].trigger` van de sub-flow niet direct
// (het is een `_agb`-call), dus we spoelen de payloads sequentieel af in de
// volgorde waarin ze worden opgevraagd.
//
// ITEM-0214 AC-5 — derde parameter `pepAan` (boolean). De mock zet
// `viaPep: pepAan === true` op elke ontvangst-entry; de runner propageert
// via `_bronhouderOntvangstTransparantie` (bronhouder-runner.js r116) naar
// `stap1.viaPep`. Zonder deze injectie zou stap 1 altijd viaPep=false tonen,
// ook wanneer de referentie via PEP loopt. Voor de multi-trigger-variant
// MOET `_maakMultiTriggerReferentieRun` deze parameter ook doorgeven (QA-
// refinement aanvulling B); anders krijgen de sub-runs geen viaPep-signaal.
function bouwOntvangerMock(payload, payloadQueue, pepAan) {
  const wachtrij = Array.isArray(payloadQueue) ? [...payloadQueue] : null;
  const viaPep = pepAan === true;
  return {
    async wachtOpBronhouderNotificatie(_agb, _tijdvensterMs, _pollMs) {
      const gekozen = wachtrij && wachtrij.length > 0
        ? wachtrij.shift()
        : payload;
      return {
        payload: gekozen,
        headers: {
          'x-b3-traceid': 'gesimuleerde-referentie',
          'x-b3-spanid':  'referentie-producer',
        },
        // ITEM-0214 AC-5 — datagestuurd op de referentie-schakelaar; de runner
        // leest deze vlag in `_bronhouderOntvangstTransparantie`.
        viaPep,
      };
    },
  };
}

// Hoofdfunctie: bouwt de gesimuleerde artefacten, voedt de runner, verrijkt
// het resultaat-record met een `referentieMeta`-blok zodat de UI de drie
// artefacten kan renderen zonder ze zelf opnieuw te bouwen.
//
// `opties.responseOverride(record, flow, verwacht)`: optioneel test-hook
// om de LR-response bewust te corrupteren (AC-13 negatief bewijs). De
// override krijgt het spec-conforme record en mag het aanpassen; retourneert
// het volledige `{ status, data }`-object.
//
// ITEM-0214 — `opties.pepAan` (boolean). USER-BESLUIT: de referentie volgt
// voortaan de PEP-schakelaar, net als de echte run. Bij true loopt de
// referentie via het interne PEP-entrypoint (met gesimuleerde token-
// metadata + tokenMeta-uitklap in de UI); bij false direct. De discriminator
// zit in `bronhouder-runner.js` r669-674 (`ctx.pepAan` heeft precedentie
// boven `ctx.modusStore.getPepSwitch()`); de producer voedt uitsluitend
// `ctx.pepAan` en raakt de runner NIET (AC-10).
async function maakReferentieRun(flow, opties) {
  if (!flow || flow.spoor !== 'bronhouder') {
    throw new Error(
      `maakReferentieRun: flow MOET spoor='bronhouder' hebben, kreeg '${flow && flow.spoor}'`
    );
  }

  // ITEM-0214 — pepAan wordt gepropageerd naar de runner én naar de
  // ontvanger-mock (voor stap1.viaPep). `opties.pepAan` MAG afwezig zijn:
  // dan valt de runner-discriminator terug op default false (backward-compat
  // met alle bestaande tests). Alleen een expliciete `true` triggert de
  // PEP-tak. Non-boolean waarden worden afgewezen zodat casting-fouten (bv.
  // 'true'-string uit een form-body) niet stil doorwerken.
  const pepAan = (opties && opties.pepAan === true);

  // ITEM-0156 — multi-trigger flow (S7-VERZOEK) draagt per trigger een eigen
  // BR + eigen notificatie. We bouwen per trigger een payload + LR-response,
  // voeden ze aan de multi-trigger runner, en aggregeren de referentieMeta
  // met arrays i.p.v. single fields. Backward-compat voor bestaande consumers:
  // primaire velden (notificatiePayload / lrResponse / queryTemplate /
  // queryVariabelen) wijzen naar de EERSTE trigger; het `perTrigger[]`-veld
  // draagt de volledige set.
  const isMultiTrigger = Array.isArray(flow.triggers) && flow.triggers.length > 1;
  if (isMultiTrigger) {
    return await _maakMultiTriggerReferentieRun(flow, opties);
  }

  const agb   = flow.virtueleZaAgb;
  const uuids = haalCasusIds(flow);

  const payload  = bouwGesimuleerdeNotificatiePayload(flow, uuids);
  // ITEM-0121 — geef `ontvangerID` mee zodat de dataChaining-verwachte
  // waarde (voor S7 `aanbieder`) exact spiegelt wat de runner uit de
  // payload afleidt (payload.ontvangerID). Zonder deze param zou de
  // referentie-fixture met een verkeerde aanbieder-AGB komen en zou de
  // runner-correlatie in de bronhouder-run falen.
  const verwacht = bepaalVerwachteVariabelen(flow, uuids, agb, payload.ontvangerID);

  let lrResponse = null;
  if (!flow.informerend) {
    if (opties && typeof opties.responseOverride === 'function') {
      const specConformRecord = bouwLrResponseRecord(flow, verwacht, agb);
      lrResponse = opties.responseOverride(specConformRecord, flow, verwacht);
    } else {
      lrResponse = bouwLrResponse(flow, verwacht, agb);
    }
  }

  const ontvanger = bouwOntvangerMock(payload, null, pepAan);
  const http      = bouwHttpMock(lrResponse);

  const record = await voerBronhouderRunUit(flow, agb, {
    adresboekUrl:  SIMULATED_ADRESBOEK_URL,
    ontvanger,
    http,
    tijdvensterMs: 1,   // geen wacht — mock retourneert direct
    // ITEM-0214 — expliciete pepAan-injectie (discriminator-precedentie 1;
    // bronhouder-runner.js r669-674). We geven bewust `ctx.pepAan` mee i.p.v.
    // `ctx.modusStore` zodat de producer deterministisch blijft en niet
    // afhankelijk wordt van de globale mode-store-state. De server-handler
    // leest zelf uit de mode-store en geeft de boolean-waarde door.
    pepAan,
  });

  // ITEM-0214 AC-8 — wis stap2.request.tokenBody na de run zodat de UI-
  // uitklap (_tokenCel in losse-situatie-testen.js r4699-4721) de tokenMeta-
  // fallback rendert (endpoint/audience/scope/subject) in plaats van een
  // niet-decodeerbare nep-string. De runner zet daar een fake-token neer
  // ('gesimuleerd-referentie-token'); dat lijkt op een raw Bearer maar
  // is geen echte JWT en zou dus als raw hex worden getoond. Bij pepAan=false
  // is tokenBody sowieso al null en heeft de wis-operatie geen effect.
  if (pepAan && record.stappen && record.stappen[1] && record.stappen[1].request) {
    record.stappen[1].request.tokenBody = null;
  }

  // Normatief framing-label (memory feedback_sandbox_gesimuleerd_verkeer_framing_normatief).
  // De UI-renderer leest dit veld om het "Ingebouwde referentie (gesimuleerd)"-label
  // in de DOM te tonen (AC-10). ITEM-0090 voegt `casusLabel` toe (AC-14).
  record.referentieMeta = {
    gesimuleerd:        true,
    label:              'Ingebouwde referentie (gesimuleerd)',
    casusLabel:         CASUS_LABEL[uuids.casus] || null,
    notificatiePayload: payload,
    lrResponse,                                                  // null bij informerende flow
    queryTemplate:      flow.bronhouderRaadpleging
      ? flow.bronhouderRaadpleging.queryTemplate
      : null,
    queryVariabelen:    verwacht,                                // null bij informerende flow
    aantalHttpPosts:    http._getPostCount(),                    // AC-5: 0 bij informerend
    aantalHttpGets:     null,   // (verzamelaar niet nodig — get is triviaal en 1x per raadpleging)
  };

  return record;
}

// ITEM-0156 — multi-trigger referentie-run. Voor S7-VERZOEK (Verzoek +
// VerzoekAanbieder in één processtap) bouwen we PER TRIGGER een eigen
// notificatie + LR-response, voeden ze aan de multi-trigger runner
// (`_voerMultiTriggerRunUit`) en aggregeren het resultaat.
//
// ITEM-0214 — `opties.pepAan` propageren naar zowel `bouwOntvangerMock`
// (voor stap1.viaPep in beide sub-runs — QA-refinement aanvulling B) als
// naar `ctx.pepAan` (voor stap2.viaPep, tokenMeta, pepEntrypoint). Zonder
// deze propagatie mist de multi-trigger-run de viaPep-injectie op één of
// beide sub-runs.
async function _maakMultiTriggerReferentieRun(flow, opties) {
  const agb = flow.virtueleZaAgb;
  const pepAan = (opties && opties.pepAan === true);

  const perTrigger = [];
  const payloadQueue = [];
  const lrResponsePerOperatienaam = {};
  for (const entry of flow.triggers) {
    const uuids = haalCasusIds(flow, entry);
    const payload = bouwGesimuleerdeNotificatiePayload(flow, uuids, entry);
    const verwacht = bepaalVerwachteVariabelen(
      flow, uuids, agb, payload.ontvangerID, entry.bronhouderRaadpleging,
    );
    const lrResponse = bouwLrResponse(flow, verwacht, agb, entry.bronhouderRaadpleging);
    payloadQueue.push(payload);
    lrResponsePerOperatienaam[entry.bronhouderRaadpleging.operatienaam] = lrResponse;
    perTrigger.push({
      trigger:            entry.trigger,
      notificatiePayload: payload,
      queryTemplate:      entry.bronhouderRaadpleging.queryTemplate,
      queryVariabelen:    verwacht,
      lrResponse,
    });
  }

  // ITEM-0214 QA-refinement aanvulling B — pepAan-parameter aan de
  // ontvanger-mock zodat de viaPep-vlag op elke entry uit de payloadQueue
  // wordt gezet (één instance van de mock levert aan beide sub-runs).
  const ontvanger = bouwOntvangerMock(payloadQueue[0], payloadQueue, pepAan);
  const http      = bouwHttpMock(null, lrResponsePerOperatienaam);

  const record = await voerBronhouderRunUit(flow, agb, {
    adresboekUrl:  SIMULATED_ADRESBOEK_URL,
    ontvanger,
    http,
    tijdvensterMs: 1,
    pepAan,
  });

  // ITEM-0214 AC-8 — wis tokenBody op elke sub-run met request-object. Bij
  // multi-trigger heeft `record.stappen` 6 entries (2×3); stap 1 en 4 zijn
  // notificatie-ontvangst (geen request), stap 2 en 5 zijn raadplegingen
  // (met request.tokenBody bij pepAan=true).
  if (pepAan && Array.isArray(record.stappen)) {
    for (const stap of record.stappen) {
      if (stap && stap.request && 'tokenBody' in stap.request) {
        stap.request.tokenBody = null;
      }
    }
  }

  // Primaire velden = eerste trigger (backward-compat). `perTrigger[]` bevat
  // het volledige overzicht dat de UI kan renderen voor beide notificaties.
  const eerste = perTrigger[0];
  record.referentieMeta = {
    gesimuleerd:        true,
    label:              'Ingebouwde referentie (gesimuleerd)',
    // ITEM-0209 — casus-override respecteren (spiegelt haalCasusIds).
    casusLabel:         CASUS_LABEL[
      (flow && flow._casusOverride && flow.fixtureRef) || CASUS_PER_FLOW[flow.id]
    ] || null,
    notificatiePayload: eerste ? eerste.notificatiePayload : null,
    lrResponse:         eerste ? eerste.lrResponse : null,
    queryTemplate:      eerste ? eerste.queryTemplate : null,
    queryVariabelen:    eerste ? eerste.queryVariabelen : null,
    aantalHttpPosts:    http._getPostCount(),
    aantalHttpGets:     null,
    perTrigger,
  };
  return record;
}

module.exports = {
  maakReferentieRun,
  // Exports voor unit-tests:
  bouwGesimuleerdeNotificatiePayload,
  bepaalVerwachteVariabelen,
  bouwLrResponse,
  bouwLrResponseRecord,
  bouwGesimuleerdAdresboekRecord,
  bepaalOntvanger,
  camelCase,
  haalCasusIds,
  casusUuid,
  CASUS_PER_FLOW,
  CASUS_LABEL,
  SEQ_PER_FLOW,
  SIMULATED_UZOVI,
  SIMULATED_AANBIEDER_ONTVANGER,
  SIMULATED_MOCK_LR_URL,
  SIMULATED_ADRESBOEK_URL,
};
