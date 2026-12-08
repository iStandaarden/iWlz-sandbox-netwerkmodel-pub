// ═══════════════════════════════════════════════════════════════════
// reis-runner.js — Dispatcher voor de reis-engine (ITEM-0100 · fase 2b)
// ───────────────────────────────────────────────────────────────────
// De reis-runner voert per reis één situatie tegelijk uit en delegeert
// naar de bestaande, ongewijzigde runners:
//
//   staptype 'ontvangend'  → voerOpvangRunUit    (opvang-runner.js)
//   staptype 'bronhouder'  → voerBronhouderRunUit (bronhouder-runner.js)
//   staptype 'informerend' → voerBronhouderRunUit (holle pass)
//
// Bij elke situatie wordt de geregistreerde flow uit de registry
// opgehaald en shallow-gecopiëerd met het reis-anker overheen:
//   { ...flow, fixtureRef: anker.fixtureRef, virtueleZaAgb: anker.virtueleZaAgb }
// De geregistreerde flow blijft ongewijzigd; alleen de per-run-kopie
// draagt de reis-specifieke waardes. Bestaande FLOW-ZA-01/S1-losstaande
// tests blijven ongestoord (AC-9).
//
// Deze module maakt de reis-runner ook verantwoordelijk voor de
// auto-voortgang binnen één GET /api/reis/status-poll:
//   - opeenvolgende ontvangend-situaties lopen achter elkaar door
//     zonder tussenpoll (AC-10);
//   - een bronhouder/informerend-situatie wordt alleen gestart wanneer
//     er een nieuwe entry op de FIFO-buffer beschikbaar is (AC-11);
//     anders retourneert de runner status:'wacht-op-leverancier'.
//
// De runner mag de sessie-Map niet lekken buiten dit module en houdt
// zich strikt aan het contract van `reis-sessie.js`.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const { voerOpvangRunUit }     = require('./opvang-runner');
const { voerBronhouderRunUit } = require('../bronhouder-runner');
const bronhouderOntvanger      = require('../bronhouder-ontvanger');
const registry                 = require('./registry');
const reisSessie               = require('./reis-sessie');
const reisDefinitie            = require('./reis-definitie');

// Vaste tijdvenster voor bronhouder-situaties met synthetische ontvanger.
// De synth-ontvanger retourneert direct uit de buffer; de wacht is
// symbolisch. Zelfde waarde als in server.js /api/bronhouder/luister/status.
const SYNTH_TIJDVENSTER_MS = 1;

/**
 * Dispatch één situatie naar de juiste runner. Deze functie is
 * expliciet geëxporteerd omdat de unit-tests er direct op prikken
 * (AC-8: verifieer welke runner per staptype wordt aangeroepen).
 *
 * @param {object} args
 * @param {string} args.flowId
 * @param {string} args.staptype        — 'ontvangend'|'bronhouder'|'informerend'
 * @param {object} args.anker           — { fixtureRef, virtueleZaAgb }
 * @param {string} args.leveranciersAgb
 * @param {object} args.ctx             — flow-runner context
 * @param {object} [args.injecties]     — voor opvang-runner (unit-tests)
 * @param {object} [args.overrides]     — { opvangFn?, bronhouderFn?, registry? }
 *                                        — injecteerbare runner-functies (tests)
 * @returns {Promise<object>}           — het runner-record (opvang of bronhouder)
 */
async function voerSituatieUit(args) {
  const {
    flowId,
    staptype,
    anker,
    leveranciersAgb,
    ctx,
    injecties = {},
    overrides = {},
  } = args;

  const opvangFn     = overrides.opvangFn     || voerOpvangRunUit;
  const bronhouderFn = overrides.bronhouderFn || voerBronhouderRunUit;
  const reg          = overrides.registry     || registry;

  // ITEM-0156 herwerk — accepteer een expliciete flow-override. De reis-
  // runner instantieert voor S7-VERZOEK de flow dynamisch met de juiste
  // `andereAanbiederInSandbox`-waarde op basis van externGespeeldRollen
  // (trigger-niveau extern-gespeeld i.p.v. situatie-niveau skip). Zonder
  // override valt de dispatcher terug op de registry-lookup — bestaand
  // pad voor alle andere flows.
  const flow = overrides.flow || reg.get(flowId);
  if (!flow) {
    throw new Error(`voerSituatieUit: onbekende flowId '${flowId}'`);
  }
  // AC-9: shallow-copy met anker-override; de registry-flow wordt niet
  // gemuteerd. `flow.fixtureRef` en `flow.virtueleZaAgb` in de registry
  // blijven hun default-waarde (01A / 09090001) houden.
  const flowMetAnker = {
    ...flow,
    fixtureRef:     anker.fixtureRef,
    virtueleZaAgb:  anker.virtueleZaAgb,
  };

  if (staptype === 'ontvangend') {
    return opvangFn(flowMetAnker, leveranciersAgb, ctx, injecties);
  }
  if (staptype === 'bronhouder' || staptype === 'informerend') {
    // AC-11: informerend-situaties gebruiken dezelfde bronhouder-runner
    // (de holle pass wordt in `voerBronhouderRunUit` afgehandeld op basis
    // van flow.informerend). Beide takken lopen via ctx.ontvanger.
    return bronhouderFn(flowMetAnker, leveranciersAgb, ctx);
  }
  throw new Error(`voerSituatieUit: onbekend staptype '${staptype}'`);
}

/**
 * Voer de reis stap-voor-stap door. Wordt vanuit `GET /api/reis/status`
 * aangeroepen. Loopt door alle opeenvolgende ontvangend-situaties in
 * één keer (AC-10); stopt bij een bronhouder/informerend-situatie
 * wanneer de FIFO-buffer geen nieuwe entry bevat (AC-11).
 *
 * @param {object} args
 * @param {string} args.leveranciersAgb
 * @param {object} args.ctxOntvangend   — ctx voor opvang-runner (mode=echt)
 * @param {object} args.ctxBronhouder   — ctx-basis voor bronhouder-runner
 *                                        (bevat adresboekUrl; ontvanger + tijdvenster
 *                                        worden per situatie ingevuld)
 * @param {object} [args.overrides]     — {opvangFn, bronhouderFn, bufferLezer}
 * @returns {Promise<{sessie:object, actie:string}>}
 *   actie ∈ {'voortgang', 'wacht-op-leverancier', 'voltooid', 'gestopt', 'verlopen', 'geen-sessie'}
 */
async function verwerkVolgendeSituaties(args) {
  const {
    leveranciersAgb,
    ctxOntvangend,
    ctxBronhouder,
    overrides = {},
  } = args;

  const sessie = reisSessie._leesLive(leveranciersAgb);
  if (!sessie) {
    return { sessie: null, actie: 'geen-sessie' };
  }
  // Lazy expiry: 4-uur timeout controleren voordat we werk doen.
  const nu = Date.now();
  if (sessie.status === 'actief' && nu >= sessie.stopAt) {
    sessie.status = 'verlopen';
  }
  if (sessie.status !== 'actief') {
    return { sessie: reisSessie.getReisSessie(leveranciersAgb), actie: sessie.status };
  }

  const reis = reisDefinitie.getReis(sessie.casustype);
  // getReis is bij `startReis` al gevalideerd; deze check is een vangnet
  // voor de nooit-verwachte race waar de definitie is verwijderd.
  if (!reis) {
    return { sessie: reisSessie.getReisSessie(leveranciersAgb), actie: 'geen-sessie' };
  }

  // Bufferlezer: bij tests injecteerbaar, in productie leest hij de
  // bronhouder-ontvanger.
  const bufferLezer = overrides.bufferLezer
    || (agb => bronhouderOntvanger._internal.perAgbView().get(agb) || []);

  // ITEM-0105 AC-7 — registry-override consistent met `voerSituatieUit`.
  // De runner haalt hieruit de verwachte trigger van elke bronhouder-
  // situatie om buffer-entries te filteren op eventType.
  const reg = overrides.registry || registry;

  // Auto-voortgang-loop. Beëindigt zodra we een bronhouder/informerend-
  // situatie zonder nieuwe notificatie tegenkomen, of de reis voltooid is.
  let actie = 'voortgang';
  while (sessie.status === 'actief' && sessie.cursor < sessie.totaalSituaties) {
    const situatie = reis.situaties[sessie.cursor];
    const staptype = situatie.staptype;
    const situatieIndex = sessie.cursor;

    if (staptype === 'ontvangend') {
      // AC-10: opeenvolgende ontvangend-situaties lopen automatisch door.
      // De opvang-runner haalt zijn ack + raadplegingen zelf uit de
      // trigger-keten (echte HTTP naar de leverancier). Er is géén
      // buffer-check nodig — dat is precies het onderscheid met
      // bronhouder-situaties.
      const record = await _voerSituatieMetSituatieIndex({
        situatie,
        situatieIndex,
        anker: reis.anker,
        leveranciersAgb,
        ctx: ctxOntvangend,
        runnerNaam: 'opvangFn',
        overrides,
      });
      reisSessie._registreerAfgerondeSituatie(sessie, record);
      // Bij fail blijft de reis actief (`status` op sessie); de UI beslist
      // of de user opnieuw wil starten. In eerste iteratie: doorlopen zoals
      // opgegeven; latere iteratie kan `bij-fail-stoppen`-vlag krijgen.
      continue;
    }

    // ITEM-0156 herwerk — trigger-niveau extern-gespeeld voor multi-trigger
    // situaties. Bij S7-VERZOEK (Verzoek + VerzoekAanbieder) is een van de
    // triggers gericht aan de andere aanbieder; wanneer de leverancier die
    // partij zelf speelt, VERVALT alleen die trigger. De ZK-notificatie
    // MOET nog steeds worden verwacht en verwerkt (user-eis: "er gaat er
    // altijd 1 naar het zorgkantoor"). We instantiëren de flow ter plekke
    // met `andereAanbiederInSandbox = !externRol`; de single-trigger tak
    // in de bronhouder-runner leest per-trigger `bronhouderRaadpleging`
    // van de ZK-entry.
    //
    // Voor niet-multi-trigger situaties (staptype='bronhouder' met een
    // enkelvoudige partij-rol; huidige catalog kent er geen behalve
    // S7-VERZOEK) blijft de bestaande situatie-brede skip-guard hieronder
    // van kracht — de HELE notificatie gaat immers naar de extern-gespeelde
    // partij en de sandbox observeert hem niet.
    let flowOverrideVoorSituatie = null;
    const externRolActief = situatie.partijRol
      && Array.isArray(sessie.externGespeeldRollen)
      && sessie.externGespeeldRollen.includes(situatie.partijRol);
    if (situatie.flowId === 'S7-VERZOEK') {
      // Lazy require om circulaire-referentie te vermijden (flows/index
      // require't registry.js; deze runner require't beide indirect).
      const flowS7Verzoek = require('./flows/flow-s7-verzoek');
      flowOverrideVoorSituatie = flowS7Verzoek.definitie({
        andereAanbiederInSandbox: !externRolActief,
      });
    }

    // ITEM-0118 AC-6 — auto-neutraal bij extern-gespeelde partijRol,
    // uitsluitend voor NIET-multi-trigger situaties. Bij S7-VERZOEK is
    // hierboven een flow-override gebouwd; de situatie loopt normaal
    // door via de bronhouder-runner.
    if (!flowOverrideVoorSituatie
        && externRolActief) {
      const record = {
        situatieIndex,
        flowId:   situatie.flowId,
        staptype: situatie.staptype,
        status:   'overgeslagen',
        duurMs:   0,
        stappen:  [],
        reden:    `Partij-rol '${situatie.partijRol}' wordt door de leverancier zelf gespeeld — sandbox observeert deze notificatie niet.`,
      };
      reisSessie._registreerAfgerondeSituatie(sessie, record);
      continue;
    }

    // ITEM-0158 D3 — LR-uit: sla bronhouder + informerend stappen over met
    // `status:'overgeslagen'` en `reden:'lr-uit'`. De runner leest de
    // LR-snapshot van de reis-sessie (niet de live mode-store), zodat de
    // strip-dimming in de UI en het overslaan in de runner voor een
    // gegeven reis-run ALTIJD dezelfde stand gebruiken (coherentie-eis).
    if (sessie.lrAan !== true
        && (staptype === 'bronhouder' || staptype === 'informerend')) {
      const record = {
        situatieIndex,
        flowId:   situatie.flowId,
        staptype: situatie.staptype,
        status:   'overgeslagen',
        duurMs:   0,
        stappen:  [],
        reden:    'lr-uit',
      };
      reisSessie._registreerAfgerondeSituatie(sessie, record);
      continue;
    }

    // Bronhouder of informerend: is er een nieuwe entry op de buffer?
    const buffer = bufferLezer(leveranciersAgb) || [];
    if (buffer.length <= sessie.bronhouderBufferCursor) {
      // Geen nieuwe notificatie voor deze reis; wacht op leverancier.
      actie = 'wacht-op-leverancier';
      break;
    }

    // ITEM-0216 — Buffer-lookahead bij eventType-mismatch. De runner
    // scant vanaf `bronhouderBufferCursor` vooruit naar de eerste entry
    // waarvan het `eventType` matcht met de verwachte trigger van de
    // situatie-flow. Tussenliggende geldig-maar-niet-verwachte entries
    // (bijv. de spec-conforme GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR die
    // per LRB0038 vóór de nieuwe leveringperiode uit ref-lr komt) laten
    // de reis NIET vastlopen. Ze worden geregistreerd op het step-
    // record via `overgeslagenBufferEntries` (informatief uitlaatkanaal;
    // zie sectie 5 van ITEM-0216 en aansluiting in ITEM-0217).
    //
    // Voorheen (ITEM-0105 AC-7/AC-9) bleef de runner strikt op de
    // cursor-positie hangen bij mismatch — dat blokkeerde spec-conform
    // gebruiksscenario 03A (Wachten + overbrugging) permanent.
    //
    // De registry legt bronhouder/informerend-flows aan via `triggers[]`
    // (registry.js r.288 zet `flow.trigger = null` bij aanwezig triggers).
    // Voor enkelvoudige flows blijft `flow.trigger` gevuld. De `??`-
    // operator kiest tussen de twee vormen zonder een lege string te
    // interpreteren als niet-gezet.
    //
    // Backward-compat: als een buffer-entry GEEN eventType heeft (bijv.
    // in bestaande unit-tests die de synth-ontvanger direct injecteren
    // met alleen payload/headers), telt hij ALS match. Zo blijft de
    // bestaande AC-11-test met payload.eventType (i.p.v. entry.eventType)
    // ongestoord.
    //
    // ITEM-0156 herwerk — override wint van registry-lookup zodat de per-
    // situatie geïnstantieerde multi-trigger flow (S7-VERZOEK met de juiste
    // triggers.length) hier ook zichtbaar is voor de buffer-reservatie.
    const flowVoorSituatie = flowOverrideVoorSituatie || reg.get(situatie.flowId);
    const verwachteTrigger = flowVoorSituatie
      ? (flowVoorSituatie.trigger ?? flowVoorSituatie.triggers?.[0]?.trigger)
      : null;

    const { matchOffset, overgeslagen } = _zoekBufferMatch(
      buffer, sessie.bronhouderBufferCursor, verwachteTrigger,
    );

    if (matchOffset === -1) {
      // Geen match tussen de cursor en het einde van de buffer. We
      // wachten totdat de leverancier de verwachte notificatie
      // aflevert. `bufferMismatch` reflecteert de eerste tussenliggende
      // niet-matchende entry (zodat de UI amber-chip kan tonen); indien
      // er geen entries met eventType zijn, blijft het veld null.
      const eerste = overgeslagen[0];
      sessie.bufferMismatch = eerste
        ? {
            verwacht:  verwachteTrigger,
            ontvangen: eerste.eventType,
            ontvanger: eerste.ontvanger,
          }
        : null;
      actie = 'wacht-op-leverancier';
      break;
    }

    // Match gevonden. Wis eventuele bufferMismatch — de UI moet de
    // steady-state amber-chip weer opruimen bij de volgende poll.
    sessie.bufferMismatch = null;

    // Advance de bronhouder-cursor naar de match-positie. Tussenliggende
    // entries (`overgeslagen`) zijn niet gebruikt als stapresultaat maar
    // wel expliciet "voorbijgegaan" — ze horen niet meer bij vervolg-
    // situaties. Voor casus 03A is dit correct: GEWIJZIGDE_UITSTELPERIODE
    // is spec-conform en informatief, maar géén reisstap.
    sessie.bronhouderBufferCursor = matchOffset;

    // ITEM-0156 — multi-trigger flows (S7-VERZOEK) consumeren N buffer-
    // entries in één situatie (N = flow.triggers.length). We reserveren
    // vooraf N indices vanaf de match-positie; de synth-ontvanger
    // advanceert intern per sub-run.
    const triggerCount = Array.isArray(flowVoorSituatie?.triggers)
      ? flowVoorSituatie.triggers.length
      : 1;
    const index = reisSessie._reserveerBronhouderIndex(sessie);
    for (let k = 1; k < triggerCount; k++) reisSessie._reserveerBronhouderIndex(sessie);
    const synth = reisSessie.maakSynthetischeOntvanger(bufferLezer, index);
    const ctx = {
      ...ctxBronhouder,
      ontvanger:     synth,
      tijdvensterMs: SYNTH_TIJDVENSTER_MS,
    };
    const record = await _voerSituatieMetSituatieIndex({
      situatie,
      situatieIndex,
      anker: reis.anker,
      leveranciersAgb,
      ctx,
      runnerNaam: 'bronhouderFn',
      overrides,
      flowOverride: flowOverrideVoorSituatie,
    });
    // ITEM-0216 — informatief uitlaatkanaal voor overgeslagen entries.
    // Alleen aanwezig wanneer de lookahead daadwerkelijk entries heeft
    // gepasseerd; anders wordt het veld niet gezet (additief, oudere
    // consumers ongestoord). ITEM-0217 (renderMismatchChip aansluiting)
    // leest zowel `sessie.bufferMismatch` (steady-state) als
    // `record.overgeslagenBufferEntries` (per-situatie).
    if (record && overgeslagen.length > 0) {
      record.overgeslagenBufferEntries = overgeslagen;
    }
    reisSessie._registreerAfgerondeSituatie(sessie, record);
  }

  if (sessie.status === 'voltooid') {
    actie = 'voltooid';
  }
  return {
    sessie: reisSessie.getReisSessie(leveranciersAgb),
    actie,
  };
}

/**
 * ITEM-0216 — Zoek in de FIFO-buffer vanaf `cursor` de eerste entry
 * waarvan het `eventType` matcht met `verwachteTrigger`. Retourneert de
 * offset van de match en een lijst van tussenliggende, informatieve
 * overgeslagen entries.
 *
 * Match-semantiek:
 *   - `verwachteTrigger` is null/undefined → elke entry matcht (backward-
 *     compat voor unit-tests zonder eventType op de flow).
 *   - Entry zonder `eventType` (top-level) matcht altijd (backward-compat
 *     voor unit-tests die alleen `payload` + `headers` injecteren, o.a.
 *     ITEM-0100 AC-11 en AC-12).
 *   - Entry met eventType === verwachteTrigger → match.
 *   - Entry met eventType !== verwachteTrigger → overgeslagen (informatief).
 *
 * @param {Array<object>} buffer            — per-AGB FIFO-buffer
 * @param {number}        cursor            — start-index (inclusief)
 * @param {string|null}   verwachteTrigger  — eventType-verwachting van de flow
 * @returns {{matchOffset:number, overgeslagen:Array<{eventType:string,ontvanger:string|null}>}}
 *          `matchOffset` = -1 wanneer geen match is gevonden tot einde buffer.
 */
function _zoekBufferMatch(buffer, cursor, verwachteTrigger) {
  const overgeslagen = [];
  for (let i = cursor; i < buffer.length; i++) {
    const entry = buffer[i];
    if (!entry) {
      // Defensief: sla een lege slot over, blijf zoeken.
      continue;
    }
    // Backward-compat: entry zonder top-level eventType telt als match.
    // Wanneer er geen verwachteTrigger is (niet-getypeerde flow), matcht
    // eveneens de huidige entry direct.
    if (!verwachteTrigger || entry.eventType == null || entry.eventType === verwachteTrigger) {
      return { matchOffset: i, overgeslagen };
    }
    // Mismatch: registreer informatief en scan door.
    overgeslagen.push({
      eventType: entry.eventType,
      ontvanger: (entry.payload && typeof entry.payload.ontvangerID === 'string')
        ? entry.payload.ontvangerID
        : null,
    });
  }
  return { matchOffset: -1, overgeslagen };
}

/**
 * Interne helper: draai één situatie via `voerSituatieUit` en wikkel het
 * runner-record in de reis-record-vorm (AC-12).
 */
async function _voerSituatieMetSituatieIndex({
  situatie,
  situatieIndex,
  anker,
  leveranciersAgb,
  ctx,
  runnerNaam,
  overrides,
  flowOverride = null,
}) {
  const t0 = Date.now();
  let runnerRecord;
  let status = 'pass';
  try {
    runnerRecord = await voerSituatieUit({
      flowId:          situatie.flowId,
      staptype:        situatie.staptype,
      anker,
      leveranciersAgb,
      ctx,
      overrides: {
        opvangFn:     runnerNaam === 'opvangFn'     ? overrides.opvangFn     : undefined,
        bronhouderFn: runnerNaam === 'bronhouderFn' ? overrides.bronhouderFn : undefined,
        // ITEM-0156 herwerk — expliciete flow-override wint van de
        // registry-lookup in `voerSituatieUit`. Voor S7-VERZOEK bevat
        // deze de dynamisch geïnstantieerde flow met de juiste
        // `andereAanbiederInSandbox`-parameter.
        flow:         flowOverride || undefined,
      },
    });
  } catch (err) {
    runnerRecord = { fout: err.message };
    status = 'fail';
  }
  // Vertaal runner-status naar reis-record-status. De opvang-runner
  // gebruikt {'pass','fail'}; de bronhouder-runner gebruikt
  // eindoordeel {'GESLAAGD','AFGEKEURD','NIET_ONTVANGEN'}.
  if (runnerRecord && status === 'pass') {
    if (typeof runnerRecord.status === 'string') {
      status = runnerRecord.status === 'pass' ? 'pass' : 'fail';
    } else if (typeof runnerRecord.eindoordeel === 'string') {
      status = runnerRecord.eindoordeel === 'GESLAAGD' ? 'pass' : 'fail';
    }
  }
  return {
    situatieIndex,
    flowId:   situatie.flowId,
    staptype: situatie.staptype,
    status,
    duurMs:   Date.now() - t0,
    stappen:  Array.isArray(runnerRecord?.stappen) ? runnerRecord.stappen : [],
    runnerRecord,
  };
}

module.exports = {
  voerSituatieUit,
  verwerkVolgendeSituaties,
  SYNTH_TIJDVENSTER_MS,
  // ITEM-0216 — geëxporteerd voor unit-tests op de lookahead-helper.
  _zoekBufferMatch,
};
