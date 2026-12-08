// ═══════════════════════════════════════════════════════════════════
// registry.js — Registratie-API voor flow-tests (ITEM-0073 Fase A)
// ───────────────────────────────────────────────────────────────────
// De flow-test-engine is een sandbox-zelftest van het netwerkmodel: hij
// simuleert de afnemer-rol (Zorgaanbieder) van een end-to-end flow —
// notificatie ontvangen (ack) + verwachte raadpleging(en) uitvoeren en
// valideren. Zie AC-2 (ITEM-0073 sectie 3).
//
// Elke flow registreert zichzelf via registerFlow(). De runner leest de
// registry en voert de flow-fn uit onder een schakelaar-configuratie:
//
//   registerFlow({
//     id,                     // 'FLOW-ZA-01'
//     trigger,                // eventType-string
//     fixtureRef,             // casus-ID uit fixtures/registry.js (bv. '01A')
//     verwachteRaadplegingen, // ordered array (mag leeg zijn)
//     lrAfhankelijk,          // bool — of dit een LR-flow is
//     tijdvensterMs,          // optioneel, default 5000
//   })
//
// Ontwerpregel: dubbele flow-id → Error. Voorkomt stille overschrijving
// bij dubbele require.
//
// De registry is module-scoped state. reset() geeft clean-slate voor
// unit-tests; de productie-CLI en HTTP-endpoint roepen reset() nooit
// expliciet aan.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const flows = new Map();

const REGISTERS_TOEGESTAAN = new Set(['ir', 'br', 'lr']);
const TIJDVENSTER_DEFAULT_MS = 5000;

function valideerRaadpleging(flowId, seq, r) {
  if (!r || typeof r !== 'object') {
    throw new Error(`registerFlow[${flowId}]: verwachteRaadplegingen[${seq}] moet object zijn`);
  }
  if (!r.queryId || typeof r.queryId !== 'string') {
    throw new Error(`registerFlow[${flowId}]: verwachteRaadplegingen[${seq}].queryId (string) verplicht`);
  }
  if (!r.register || !REGISTERS_TOEGESTAAN.has(r.register)) {
    throw new Error(`registerFlow[${flowId}]: verwachteRaadplegingen[${seq}].register moet 'ir'|'br'|'lr' zijn (kreeg: '${r.register}')`);
  }
  if (!r.operatienaam || typeof r.operatienaam !== 'string') {
    throw new Error(`registerFlow[${flowId}]: verwachteRaadplegingen[${seq}].operatienaam (string) verplicht`);
  }
  if (!Array.isArray(r.verplichteVariabelen) || r.verplichteVariabelen.length === 0) {
    throw new Error(`registerFlow[${flowId}]: verwachteRaadplegingen[${seq}].verplichteVariabelen (niet-lege array) verplicht`);
  }
  if (typeof r.queryTemplate !== 'string' || !r.queryTemplate.trim()) {
    throw new Error(`registerFlow[${flowId}]: verwachteRaadplegingen[${seq}].queryTemplate (niet-lege string) verplicht`);
  }
  // Optionele lrAfhankelijk-flag per stap; default false (BR/IR-stap).
  if ('lrAfhankelijk' in r && typeof r.lrAfhankelijk !== 'boolean') {
    throw new Error(`registerFlow[${flowId}]: verwachteRaadplegingen[${seq}].lrAfhankelijk (boolean) verplicht als aanwezig`);
  }
  // chainOutput is optioneel; als aanwezig moet hij compleet zijn
  if (r.chainOutput) {
    if (typeof r.chainOutput.field !== 'string' || typeof r.chainOutput.targetVar !== 'string') {
      throw new Error(`registerFlow[${flowId}]: verwachteRaadplegingen[${seq}].chainOutput vereist {field, targetVar}`);
    }
  }
  // varianten: sommige stappen kennen twee query-templates die beide toelaatbaar
  // zijn (bv. QBR-0003-ZA of QBR-0002-ZA voor stap 2 van FLOW-ZA-01). Als
  // `varianten` aanwezig is, is het een array met per variant {queryId,
  // verplichteVariabelen, queryTemplate}; de engine kiest bij uitvoering
  // via `varianteKiezer(ctx)` of default de eerste variant.
  if (r.varianten) {
    if (!Array.isArray(r.varianten) || r.varianten.length === 0) {
      throw new Error(`registerFlow[${flowId}]: verwachteRaadplegingen[${seq}].varianten (niet-lege array) verplicht als aanwezig`);
    }
    for (const [vi, v] of r.varianten.entries()) {
      if (!v.queryId || !v.queryTemplate || !Array.isArray(v.verplichteVariabelen)) {
        throw new Error(`registerFlow[${flowId}]: verwachteRaadplegingen[${seq}].varianten[${vi}] mist velden`);
      }
    }
  }
  // ITEM-0077 Fase 1 — Opvang-contract additief.
  // `correlatieVar`: naam van de GraphQL-variabele waarmee een inbound
  //   opvang-request aan de lopende run wordt gekoppeld (bv.
  //   'bemiddelingspecificatieID' of 'wlzIndicatieID'). Simulatie negeert dit
  //   veld; de opvang-runner gebruikt het om `wachtOpOpvang` op te lossen.
  // `variantHerkenner`: functie die een inbound body classificeert wanneer
  //   meerdere varianten dezelfde operatienaam hebben (bv. QBR-0002 vs
  //   QBR-0003). Simulatie kiest via `varianteKiezer(ctx)` op fixture-data;
  //   opvang-matcher classificeert via `variantHerkenner(request)` op de
  //   binnenkomende body.
  if ('correlatieVar' in r) {
    if (typeof r.correlatieVar !== 'string' || r.correlatieVar.trim() === '') {
      throw new Error(`registerFlow[${flowId}]: verwachteRaadplegingen[${seq}].correlatieVar moet niet-lege string zijn`);
    }
  }
  if ('variantHerkenner' in r) {
    if (typeof r.variantHerkenner !== 'function') {
      throw new Error(`registerFlow[${flowId}]: verwachteRaadplegingen[${seq}].variantHerkenner moet functie zijn`);
    }
  }
}

function valideerTriggerEntry(flowId, seq, e) {
  if (!e || typeof e !== 'object') {
    throw new Error(`registerFlow[${flowId}]: triggers[${seq}] moet object zijn`);
  }
  if (typeof e.trigger !== 'string' || !e.trigger) {
    throw new Error(`registerFlow[${flowId}]: triggers[${seq}].trigger (string) verplicht`);
  }
  if (typeof e.recordIdPrefix !== 'string' || !e.recordIdPrefix) {
    throw new Error(`registerFlow[${flowId}]: triggers[${seq}].recordIdPrefix (string) verplicht`);
  }
  if (!Array.isArray(e.verwachteRaadplegingen)) {
    throw new Error(`registerFlow[${flowId}]: triggers[${seq}].verwachteRaadplegingen (array) verplicht`);
  }
  for (const [i, r] of e.verwachteRaadplegingen.entries()) {
    valideerRaadpleging(`${flowId}#triggers[${seq}]`, i, r);
  }
  // ITEM-0156 — optionele per-trigger `bronhouderRaadpleging`. Wanneer
  // aanwezig moet hij dezelfde vorm hebben als de flow-level raadpleging.
  // De multi-trigger bronhouder-flow (S7-VERZOEK) hangt hier vanaf; het
  // top-level `bronhouderRaadpleging`-veld is dan afwezig (AC-4).
  if ('bronhouderRaadpleging' in e && e.bronhouderRaadpleging != null) {
    if (typeof e.bronhouderRaadpleging !== 'object') {
      throw new Error(
        `registerFlow[${flowId}]: triggers[${seq}].bronhouderRaadpleging moet object zijn`
      );
    }
    if (typeof e.bronhouderRaadpleging.query === 'string' && !e.bronhouderRaadpleging.query.trim()) {
      throw new Error(
        `registerFlow[${flowId}]: triggers[${seq}].bronhouderRaadpleging.query is leeg`
      );
    }
    // Volledige raadplegings-validatie (queryId/register/operatienaam/etc.);
    // hergebruikt valideerRaadpleging.
    valideerRaadpleging(
      `${flowId}#triggers[${seq}].bronhouderRaadpleging`, 0, e.bronhouderRaadpleging
    );
  }
}

// ITEM-0209 — pure normalisatie/validatie zonder Map-side-effect. Wordt
// door `registerFlow` gebruikt (registry-side-effect) én door consumers die
// een geparametriseerde flow-instantie willen bouwen zonder de gedeelde
// registry te muteren (bv. server.js `bouwGeparametriseerdeFlow` voor de
// casus-override in de referentie/test-tab-runs).
function bouwFlowObject(def) {
  if (!def || typeof def !== 'object') {
    throw new Error('bouwFlowObject: definitie-object verplicht');
  }
  const { id, trigger, triggers, fixtureRef, verwachteRaadplegingen, lrAfhankelijk } = def;

  if (!id || typeof id !== 'string') {
    throw new Error('bouwFlowObject: id (string) verplicht');
  }

  // ITEM-0082 — additief `triggers[]`-model voor Laag-2-bedrijfssituaties.
  // Twee registratievormen worden geaccepteerd:
  //   (a) enkelvoudig: `trigger: string` + `verwachteRaadplegingen: array` op
  //       top-niveau. Bestaande FLOW-ZA-01/02/03 gebruiken dit pad ongewijzigd.
  //   (b) meervoudig:  `triggers: [entry, entry, ...]` waarbij elke entry een
  //       eigen `trigger`, `recordIdPrefix` en `verwachteRaadplegingen` heeft.
  //       De runner/opvang-runner itereren over de entries; bij afwezigheid van
  //       `triggers` blijft het enkelvoudige pad actief.
  // Beide vormen worden hier gevalideerd; ze zijn wederzijds uitsluitend
  // (`trigger` en `triggers` mogen niet allebei aanwezig zijn).
  const heeftTriggers = Array.isArray(triggers);
  if (heeftTriggers && trigger != null) {
    throw new Error(`bouwFlowObject[${id}]: kies één van 'trigger' of 'triggers[]', niet beide`);
  }
  if (!heeftTriggers) {
    if (!trigger || typeof trigger !== 'string') {
      throw new Error(`bouwFlowObject[${id}]: trigger (string) verplicht`);
    }
    if (!Array.isArray(verwachteRaadplegingen)) {
      throw new Error(`bouwFlowObject[${id}]: verwachteRaadplegingen (array) verplicht`);
    }
  } else {
    if (triggers.length === 0) {
      throw new Error(`bouwFlowObject[${id}]: triggers[] moet minimaal één entry bevatten`);
    }
    if (verwachteRaadplegingen != null) {
      throw new Error(`bouwFlowObject[${id}]: bij triggers[] mag verwachteRaadplegingen niet op top-niveau staan`);
    }
    for (const [i, e] of triggers.entries()) valideerTriggerEntry(id, i, e);
    // ITEM-0156 C1 — mutual-exclusivity op flow-niveau. De regel geldt
    // UITSLUITEND wanneer `triggers.length > 1`. Bij één-entry triggers[]
    // is een top-level `bronhouderRaadpleging` het bestaande hybride pad
    // (flow-s7-zk.js, S8/S9 varianten) en blijft geldig — dat pad wordt
    // in dit ticket NIET aangeraakt.
    if (triggers.length > 1 && def.bronhouderRaadpleging != null) {
      throw new Error(
        `bouwFlowObject[${id}]: bij triggers[] met meer dan één entry ` +
        `mag bronhouderRaadpleging niet op top-niveau staan ` +
        `(gebruik per-trigger bronhouderRaadpleging)`
      );
    }
  }

  if (!fixtureRef || typeof fixtureRef !== 'string') {
    throw new Error(`bouwFlowObject[${id}]: fixtureRef (string) verplicht`);
  }
  if (typeof lrAfhankelijk !== 'boolean') {
    throw new Error(`bouwFlowObject[${id}]: lrAfhankelijk (boolean) verplicht`);
  }
  if (!heeftTriggers) {
    for (const [i, r] of verwachteRaadplegingen.entries()) {
      valideerRaadpleging(id, i, r);
    }
  }

  const tijdvensterMs = typeof def.tijdvensterMs === 'number' && def.tijdvensterMs > 0
    ? def.tijdvensterMs
    : TIJDVENSTER_DEFAULT_MS;

  // ITEM-0077 Fase 1 — Flow-niveau `volgorde` (additief).
  // 'strikt' = opvang-runner wacht per stap strikt in-volgorde (thin-slice).
  // 'vrij' = latere uitbreiding (buiten scope thin-slice).
  // Default 'strikt' zodat FLOW-ZA-01/02/03 zonder expliciete `volgorde` het
  // spec-conforme sequentiële gedrag houden. Simulatie negeert dit veld.
  let volgorde = 'strikt';
  if ('volgorde' in def) {
    if (typeof def.volgorde !== 'string' || (def.volgorde !== 'strikt' && def.volgorde !== 'vrij')) {
      throw new Error(`bouwFlowObject[${id}]: volgorde moet 'strikt' of 'vrij' zijn (kreeg: ${JSON.stringify(def.volgorde)})`);
    }
    volgorde = def.volgorde;
  }

  // ITEM-0083 (Optie A) — additief `intern`-vlag.
  // `intern: true` markeert een flow als interne bouwsteen: hij blijft in de
  // registry (zodat Laag-2-situaties hem hergebruiken) en is via de HTTP-API
  // adresseerbaar, maar wordt in de user-facing keuzelijsten in de
  // conformiteit-launcher weggefilterd. Zie ticket ITEM-0083 sectie 3 (B-1
  // t/m B-5). Default false zodat bestaande registraties zonder wijziging
  // zichtbaar blijven.
  let intern = false;
  if ('intern' in def) {
    if (typeof def.intern !== 'boolean') {
      throw new Error(`bouwFlowObject[${id}]: intern (boolean) verplicht als aanwezig`);
    }
    intern = def.intern;
  }

  // ITEM-0086 — additief `spoor`-veld ('afnemer' | 'bronhouder', default
  // 'afnemer'). Onderscheidt de richting van de flow:
  //   - 'afnemer'    : richting A — sandbox is bronhouder, leverancier is
  //                    afnemer. De opvang-runner draait; de leverancier
  //                    ontvangt notificaties + stuurt raadplegingen.
  //   - 'bronhouder' : richting B — leverancier is bronhouder, sandbox is
  //                    ontvanger. De bronhouder-runner draait; de sandbox
  //                    ontvangt notificaties + stuurt raadplegingen naar de
  //                    leverancier-LR. Zie docs/opvang-modus/lean-
  //                    conformiteit-architectuur.md §3 richting B.
  // Bestaande flows (FLOW-ZA-01..07, S1..S4) hoeven niets te wijzigen; ze
  // krijgen automatisch spoor 'afnemer'.
  let spoor = 'afnemer';
  if ('spoor' in def) {
    if (typeof def.spoor !== 'string' || (def.spoor !== 'afnemer' && def.spoor !== 'bronhouder')) {
      throw new Error(`bouwFlowObject[${id}]: spoor moet 'afnemer' of 'bronhouder' zijn (kreeg: ${JSON.stringify(def.spoor)})`);
    }
    spoor = def.spoor;
  }

  // ITEM-0086 — additief `bronhouderRaadpleging` voor spoor='bronhouder':
  // de spec-conforme raadpleging die de sandbox NAAR de leverancier-LR
  // stuurt na ontvangst van een geldige notificatie. Structuur identiek aan
  // een entry in `verwachteRaadplegingen` (queryId, register, operatienaam,
  // verplichteVariabelen, queryTemplate). Wordt door de bronhouder-runner
  // (Fase C) letterlijk gebruikt. Voor spoor='afnemer' is dit veld niet
  // toegestaan (zou verwarring geven met verwachteRaadplegingen).
  let bronhouderRaadpleging = null;
  if ('bronhouderRaadpleging' in def && def.bronhouderRaadpleging != null) {
    if (spoor !== 'bronhouder') {
      throw new Error(`bouwFlowObject[${id}]: bronhouderRaadpleging alleen toegestaan bij spoor='bronhouder'`);
    }
    valideerRaadpleging(id, 'bronhouderRaadpleging', def.bronhouderRaadpleging);
    bronhouderRaadpleging = { ...def.bronhouderRaadpleging };
    // ITEM-0087 — bewaar `dataChaining` (object) en `correlatieVars` (array)
    // zodat de bronhouder-runner ze na de deep-copy nog kan lezen. Zonder
    // deze deep-copy zou de spread hierboven complexe waardes verliezen op
    // referentie-niveau (voor arrays/objects blijft de referentie hetzelfde,
    // wat OK is voor deze read-only velden — expliciet vermelden ivm
    // memory reference_lrafhankelijk_registry_deep_copy).
    if (def.bronhouderRaadpleging.dataChaining) {
      // Deep-copy per variabele — objectstructuur is klein en homogeen.
      const dc = {};
      for (const [k, v] of Object.entries(def.bronhouderRaadpleging.dataChaining)) {
        dc[k] = { ...v };
      }
      bronhouderRaadpleging.dataChaining = dc;
    }
    if (Array.isArray(def.bronhouderRaadpleging.correlatieVars)) {
      bronhouderRaadpleging.correlatieVars = [...def.bronhouderRaadpleging.correlatieVars];
    }
  }

  // ITEM-0087 — additief `informerend`-vlag voor spoor='bronhouder'-flows
  // zonder vervolg-raadpleging (holle pass, spec-zin "op de hoogte is van").
  // Verplicht bij spoor='bronhouder' + géén bronhouderRaadpleging (anders
  // zou de runner Error geven). Voor spoor='afnemer' niet toegestaan.
  let informerend = false;
  if ('informerend' in def) {
    if (typeof def.informerend !== 'boolean') {
      throw new Error(`bouwFlowObject[${id}]: informerend (boolean) verplicht als aanwezig`);
    }
    informerend = def.informerend;
    if (informerend && spoor !== 'bronhouder') {
      throw new Error(`bouwFlowObject[${id}]: informerend=true alleen toegestaan bij spoor='bronhouder'`);
    }
    if (informerend && bronhouderRaadpleging) {
      throw new Error(`bouwFlowObject[${id}]: informerend=true én bronhouderRaadpleging is een tegenstelling (holle pass = geen raadpleging)`);
    }
  }
  // ITEM-0156 C2 — de nieuwe multi-trigger flow (S7-VERZOEK) heeft geen
  // flow-level `bronhouderRaadpleging`. In dat geval MOET elke trigger-
  // entry een eigen `bronhouderRaadpleging` dragen; alleen dan is
  // spoor='bronhouder' geldig zonder informerend=true.
  const alleTriggersHebbenEigenBr = heeftTriggers
    && triggers.every((e) => e && e.bronhouderRaadpleging != null);
  if (spoor === 'bronhouder' && !bronhouderRaadpleging && !informerend
      && !alleTriggersHebbenEigenBr) {
    throw new Error(
      `bouwFlowObject[${id}]: spoor='bronhouder' vereist óf flow-level ` +
      `bronhouderRaadpleging, óf per-trigger bronhouderRaadpleging op ` +
      `elke triggers[]-entry, óf informerend=true`
    );
  }

  const flow = {
    id,
    // Enkelvoudig pad: `trigger` blijft de leidende constante. Meervoudig pad:
    // `trigger` is null, `triggers[]` bevat de per-atoom-definities.
    trigger: heeftTriggers ? null : trigger,
    triggers: heeftTriggers
      ? triggers.map(e => {
          const kopie = {
            ...e,
            verwachteRaadplegingen: e.verwachteRaadplegingen.map(r => ({ ...r })),
          };
          // ITEM-0156 — per-trigger `bronhouderRaadpleging` deep-copiëren
          // zodat `dataChaining` (object) en `correlatieVars` (array) na de
          // spread nog leesbaar zijn voor de bronhouder-runner. Zelfde
          // patroon als de flow-level deep-copy hieronder (memory
          // reference_lrafhankelijk_registry_deep_copy).
          if (e.bronhouderRaadpleging != null) {
            const br = { ...e.bronhouderRaadpleging };
            if (e.bronhouderRaadpleging.dataChaining) {
              const dc = {};
              for (const [k, v] of Object.entries(e.bronhouderRaadpleging.dataChaining)) {
                dc[k] = { ...v };
              }
              br.dataChaining = dc;
            }
            if (Array.isArray(e.bronhouderRaadpleging.correlatieVars)) {
              br.correlatieVars = [...e.bronhouderRaadpleging.correlatieVars];
            }
            kopie.bronhouderRaadpleging = br;
          }
          return kopie;
        })
      : null,
    fixtureRef,
    verwachteRaadplegingen: heeftTriggers
      ? []                                                    // top-level leeg voor multi-trigger
      : verwachteRaadplegingen.map(r => ({ ...r })),
    lrAfhankelijk,
    tijdvensterMs,
    virtueleZaAgb: def.virtueleZaAgb || '09090001', // Dennenrust (fixtures/registry.js)
    beschrijving: def.beschrijving || '',
    volgorde,
    intern,
    spoor,
    bronhouderRaadpleging,
    informerend,
  };
  return flow;
}

// Wrapper: ITEM-0209 — de duplicaat-check + Map-write leven hier; de
// validatie/normalisatie zelf is uitgeplaatst naar `bouwFlowObject` zodat
// consumers een verse flow-instantie kunnen bouwen zonder de gedeelde
// registry te muteren (server.js casus-override).
function registerFlow(def) {
  if (def && typeof def === 'object' && typeof def.id === 'string' && flows.has(def.id)) {
    throw new Error(`registerFlow: duplicaat flow-id '${def.id}' — elke flow moet uniek zijn`);
  }
  const flow = bouwFlowObject(def);
  flows.set(flow.id, flow);
  return flow;
}

function getAll() { return [...flows.values()]; }
function get(id) { return flows.get(id) || null; }
function reset() { flows.clear(); }
function size() { return flows.size; }

module.exports = {
  registerFlow,
  // ITEM-0209 — pure normalisatie zonder Map-side-effect voor de casus-
  // override in server.js (parametriseerbare referentie/test-tab-runs).
  bouwFlowObject,
  getAll,
  get,
  reset,
  size,
  REGISTERS_TOEGESTAAN,
  TIJDVENSTER_DEFAULT_MS,
};
