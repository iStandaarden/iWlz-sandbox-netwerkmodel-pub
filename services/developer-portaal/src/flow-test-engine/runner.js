// ═══════════════════════════════════════════════════════════════════
// runner.js — Orkestreert een flow-uitvoering (ITEM-0073 AC-13, AC-14)
// ───────────────────────────────────────────────────────────────────
// Per flow-uitvoering:
//   1. LR-schakelaar + skip-logica (AC-3)
//   2. fixture-data ophalen op basis van fixtureRef (AC-5)
//   3. token verkrijgen (echt: via auth-server; gefaked: stub)
//   4. notificatie triggeren + ontvangst afwachten (ack)
//   5. verwachte raadplegingen sequentieel afhandelen met data-chaining
//   6. stap-records + flow-record opbouwen (AC-14)
//   7. tijdslimiet (AC-13) op totale flow-duur
//
// AC-11 (data-chaining): een stap-N+1 kan variabelen krijgen die de
// runner uit de response van stap N heeft geëxtraheerd via `chainOutput`.
// De runner accumuleert deze in `chainedVars`.
//
// AC-3 (LR-schakelaar): een raadpleging met `lrAfhankelijk: true` bij
// LR-uit → status 'overgeslagen'. Een hele flow met `lrAfhankelijk: true`
// bij LR-uit → status 'overgeslagen'.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const fetchClient     = require('../fetch-client');
const registry  = require('./registry');
const ontvanger = require('./notificatie-ontvanger');
const raadpleger = require('./raadpleger');
const triggerMod = require('./trigger');

// Haal fixture-data voor een casus op — retourneert
// { bemiddelingspecificatieID, bemiddelingID, wlzIndicatieID, uzovi, vaststellingMoment,
//   toewijzingIngangsdatum, toewijzingEinddatum, dagVaststellingMoment,
//   virtueleZaAgb, regiehouderID }.
//
// ITEM-0082 AC-4a — Voor Laag-2-situatie S1 (Nieuwe toewijzing) heeft de
// regiehouder-atoom (A-REGIEH-NIEUW / QBR-0009-ZAr) een `regiehouderID` nodig.
// We resolven de UUID uit `br.regiehouders` voor casus=fixtureRef +
// instelling===virtueleZaAgb. Voor casussen zonder passende regiehouder blijft
// het veld `null` — bestaande FLOW-ZA-01/02/03 gebruiken het niet.
function bouwFixtureData(fixtures, fixtureRef, virtueleZaAgb) {
  const br = fixtures?.br;
  if (!br || !Array.isArray(br.bemiddelingspecificaties)) {
    throw new Error(`Fixtures ontbreken of hebben geen bemiddelingspecificaties`);
  }
  // Zoek eerste BS voor de casus die de virtuele-ZA-AGB als instelling
  // heeft. Zo weten we zeker dat de raadpleging autorisatiematch met de
  // token-claim (agb == virtueleZaAgb).
  const bs = br.bemiddelingspecificaties.find(x =>
    x.casus === fixtureRef && x.instelling === virtueleZaAgb
  ) || br.bemiddelingspecificaties.find(x => x.casus === fixtureRef);
  if (!bs) {
    throw new Error(`Geen BR-bemiddelingspecificatie gevonden voor casus '${fixtureRef}'`);
  }
  const bem = br.bemiddelingen.find(b => b.bemiddelingID === bs.bemiddelingID);
  const vaststellingMoment = bs.vaststellingMoment;
  const dagVaststellingMoment = vaststellingMoment ? vaststellingMoment.slice(0, 10) : null;

  // ITEM-0082 AC-4a: regiehouderID-lookup voor de S1-regiehouder-atoom.
  // Zoek casus + eigen AGB; als er geen exacte match is, val terug op eerste
  // regiehouder-entry van de casus (defensief). Bij ontbrekende fixture blijft
  // het veld null.
  const regiehouders = Array.isArray(br.regiehouders) ? br.regiehouders : [];
  const rh = regiehouders.find(x => x.casus === fixtureRef && x.instelling === virtueleZaAgb)
          || regiehouders.find(x => x.casus === fixtureRef)
          || null;

  // ITEM-0085 AC-8 — informatiefBemiddelingspecificatieID voor S4 stap 2
  // (QLR-0001-ZA, verplichte variabele `bemiddelingspecificatieIDInformatief`).
  //
  // Sandbox-fixture-trick voor casus 01A (zie flow-s4.js voor motivatie): de
  // informatieve bemspec-ID wordt gelijkgesteld aan de eigen bemspec-ID zodat
  // beide S4-stappen op de bestaande 01A fixture-set werken zonder autorisatie-
  // schending en zonder een nieuwe casus met een tweede AGB. De LR-fixture
  // heeft al een levering voor deze UUID (lr.leveringen casus 01A). Voor
  // toekomstige S4-casus met échte informatieve BS van andere aanbieder kan
  // dit veld eenvoudig een aparte lookup krijgen — kandidaat-veld op
  // fixture-records — zonder de kandidaten-map in fixtureVarsVoorStap te
  // hoeven aanpassen.
  const informatiefBemiddelingspecificatieID = bs.bemiddelingspecificatieID;

  return {
    // ITEM-0173 Fase 1 (AC 1.1) — `fixtureRef` doorgeven aan
    // `bouwTriggerPayloadVoorAtoom` zodat de LR-recordIdPrefixen hun
    // deterministische UUIDs via `registry.uuid(klasse, fixtureRef, 1)`
    // kunnen bouwen. Zonder dit veld crasht de S7/S8/S9-run met
    // "onbekend recordIdPrefix" of "fixtureRef ontbreekt".
    fixtureRef,
    bemiddelingspecificatieID: bs.bemiddelingspecificatieID,
    bemiddelingID:             bs.bemiddelingID,
    wlzIndicatieID:            bem ? bem.wlzIndicatieID : null,
    uzovi:                     bem ? bem.verantwoordelijkZorgkantoor : bs.uitvoerendZorgkantoor,
    instelling:                bs.instelling,
    toewijzingIngangsdatum:    bs.toewijzingIngangsdatum,
    toewijzingEinddatum:       bs.toewijzingEinddatum,
    vaststellingMoment,
    dagVaststellingMoment,
    virtueleZaAgb,
    regiehouderID:             rh ? rh.regiehouderID : null,
    informatiefBemiddelingspecificatieID,
  };
}

// Resource-URL per register (audience-bron). De audience in het token is
// per RFC0014 §4.1.3 de URL van de RESOURCE-server; het POST-doel van de
// raadpleeg-stap is de PEP. Sinds "echte registers leidend" is de
// resource-URL die van het echte register; met REGISTER_WERELD=mock weer
// die van de developer-portaal-mock. Zie
// ../register-wereld.js. `mockResourceUrl` blijft geëxporteerd voor
// bestaande callers en tests.
const registerWereld = require('../register-wereld');
const { mockResourceUrl } = registerWereld;
function resourceUrl(register, env) {
  return registerWereld.resourceUrl(register, env);
}

// Vraag een register-raadplegings-token aan voor de virtuele ZA. In
// gefaked-modus gebruiken we de stub-token uit conformiteits-checker/
// stubs.js. In echt-modus vragen we een token aan bij de auth-server
// met scope voor het register.
//
// ITEM-0166 Fase B — De audience is de mock-resource-URL (RFC0014 §4.1.3):
// de URL van de RESOURCE-server, niet van de PEP. De PEP-mock-URL blijft
// het HTTP-doel van de raadpleeg-stap in `raadpleger.js`.
async function verkrijgToken(register, virtueleZaAgb, ctx) {
  const audience = resourceUrl(register, ctx?.env);
  if (ctx.mode === 'gefaked') {
    const t = ctx.stubs.token({
      sub: `agbcode:${virtueleZaAgb}`,
      audience,
      scope: registerScope(register),
    });
    return t.access_token;
  }
  const http = ctx.httpClient || fetchClient;
  const resp = await http.post(`${ctx.authServerUrl}/token`, {
    grant_type: 'client_credentials',
    scope:      registerScope(register),
    audience,
    access_token: { sub: `agbcode:${virtueleZaAgb}` },
  }, {
    headers: { 'Content-Type': 'application/json', 'x-client-id': 'flow-test-engine' },
    timeout: 5000,
  });
  const token = resp.data?.access_token || resp.data?.token;
  if (!token) throw new Error(`Kon geen access_token verkrijgen voor register ${register}`);
  return token;
}

function registerScope(register) {
  switch (register) {
    case 'br': return 'registers/wlzbemiddelingsregister/bemiddelingen/bemiddeling:read';
    case 'ir': return 'registers/wlzindicatieregister/indicaties/indicatie:read';
    case 'lr': return 'registers/wlzleveringsregister/leveringen/levering:read';
    default: throw new Error(`Onbekend register: ${register}`);
  }
}

// ITEM-0165 — deterministische adresboek-record voor de referentie-UI.
// De runner gebruikt PEP-mock-URL's (`${pepMockBaseUrl}/${register}-mock/graphql`),
// dus voert geen adresboek-lookup uit voor raadpleegstappen. Voor de
// leverancier-UI construeren we het record hier uit reeds bekende waarden,
// volgens hetzelfde patroon als de seed in services/adresboek/data/iwlz_services.json:
//   • BR  → bronhouder = ZK-UZOVI      (fixtureData.uzovi)
//   • IR  → bronhouder = 'CIZ'
//   • LR  → bronhouder = ZA-AGB        (virtueleZaAgb)
// Systeemrolcode is altijd 'REGISTER' voor register-raadplegingen.
function bouwAdresRecordVoorRegister(register, fixtureData, virtueleZaAgb) {
  let bronhouderId;
  let registerNaam;
  if (register === 'br') {
    bronhouderId = String(fixtureData.uzovi);
    registerNaam = `Wlz Bemiddelingsregister ZK UZOVI ${bronhouderId}`;
  } else if (register === 'ir') {
    bronhouderId = 'CIZ';
    registerNaam = 'Wlz Indicatieregister (CIZ bronhouder)';
  } else if (register === 'lr') {
    bronhouderId = String(virtueleZaAgb);
    registerNaam = `Wlz Leveringsregister voor AGB ${bronhouderId}`;
  } else {
    return null;
  }
  return {
    gegevensdienstId: `${bronhouderId}_REGISTER_TST`,
    weergavenaam:     `DEMO - ${registerNaam}`,
    description:      `DEMO OMGEVING - ${registerNaam}`,
    systeemrolcode:   'REGISTER',
  };
}

// Beoordelen of een flow (met al zijn stappen) overgeslagen moet worden
// vanwege de LR-schakelaar.
function moetFlowOverslaan(flow, ctx) {
  if (flow.lrAfhankelijk && !ctx.lrAan) {
    return { skip: true, reden: `LR-schakelaar UIT en flow.lrAfhankelijk=true` };
  }
  // Als álle raadpleeg-stappen LR-afhankelijk zijn en LR uit staat, ook
  // hele flow overslaan. Voor 0-raadplegingen-flow (bv. FLOW-ZA-03)
  // triggert deze regel niet.
  const stappen = flow.verwachteRaadplegingen || [];
  if (!ctx.lrAan && stappen.length > 0 && stappen.every(s => s.lrAfhankelijk === true)) {
    return { skip: true, reden: `alle stappen LR-afhankelijk en LR-schakelaar UIT` };
  }
  return { skip: false };
}

// Bepaal welke fixture-variabelen elke stap krijgt op basis van zijn
// verplichteVariabelen-namen. Dit is een generieke mapping die alle
// FLOW-ZA-01/03-stappen dekt.
function fixtureVarsVoorStap(raadpleging, fixtureData) {
  const vars = {};
  // Alle mogelijke variabelen die uit de fixture kunnen komen:
  const kandidaten = {
    bemiddelingspecificatieID: fixtureData.bemiddelingspecificatieID,
    instelling:                fixtureData.virtueleZaAgb,
    toewijzingIngangsdatum:    fixtureData.toewijzingIngangsdatum,
    vaststellingMoment:        fixtureData.vaststellingMoment,
    dagVaststellingMoment:     fixtureData.dagVaststellingMoment,
    toewijzingEinddatum:       fixtureData.toewijzingEinddatum,
    // wlzIndicatieID wordt via chaining ingevuld; alleen als fallback
    wlzIndicatieID:            fixtureData.wlzIndicatieID,
    // ITEM-0082 AC-4b — regiehouderID nodig voor QBR-0009-ZAr (A-REGIEH-NIEUW
    // in S1). Zonder deze sleutel loopt de lus over `verplichteVariabelen`
    // en slaat de variabele over, waardoor de mock-graphql-call in
    // gefaked-modus een lege variabelenset krijgt en AC-8 zou zakken.
    regiehouderID:             fixtureData.regiehouderID,
    // ITEM-0085 AC-8 — bemiddelingspecificatieIDInformatief voor QLR-0001-ZA
    // (S4 stap 2). Zonder deze sleutel krijgt de mock-graphql-call in
    // gefaked-modus een lege variabelenset en zou stap 2 zakken op
    // "Verplichte variabele 'bemiddelingspecificatieIDInformatief' ontbreekt".
    // De bronwaarde komt uit `bouwFixtureData.informatiefBemiddelingspecificatieID`
    // (sandbox-trick: gelijk aan `bemiddelingspecificatieID` voor casus 01A).
    bemiddelingspecificatieIDInformatief: fixtureData.informatiefBemiddelingspecificatieID,
  };
  const variant = raadpleger.kiesVariant(raadpleging, { fixtureData });
  for (const naam of variant.verplichteVariabelen) {
    if (naam in kandidaten) vars[naam] = kandidaten[naam];
  }
  return vars;
}

// Interne hulp: bouw de trigger-atoom-lijst waarover de runner itereert.
// Enkelvoudig pad (bestaand): één atoom uit `flow.trigger` +
//   `flow.verwachteRaadplegingen`. Meervoudig pad (ITEM-0082 S1+): elke entry
// uit `flow.triggers[]` wordt een atoom.
function atomenVoorFlow(flow) {
  if (Array.isArray(flow.triggers) && flow.triggers.length > 0) {
    return flow.triggers.map(e => ({
      trigger:        e.trigger,
      recordIdPrefix: e.recordIdPrefix,
      verwachteRaadplegingen: e.verwachteRaadplegingen || [],
    }));
  }
  return [{
    trigger:        flow.trigger,
    recordIdPrefix: 'Bemiddelingspecificatie',   // legacy single-trigger default
    verwachteRaadplegingen: flow.verwachteRaadplegingen || [],
  }];
}

async function voerFlowUit(flow, ctx) {
  const start = Date.now();
  const record = {
    flowId:    flow.id,
    trigger:   flow.trigger,     // null voor multi-trigger; blijft voor single-trigger
    mode:      ctx.mode,
    lrAan:     ctx.lrAan,
    status:    'pass',
    duurMs:    0,
    ackStatus: null,             // enkelvoudig pad; multi-trigger schrijft ook `acks`
    stappen:   [],
    tijdvensterMs: flow.tijdvensterMs,
  };

  // Skip-logica op flow-niveau
  const skip = moetFlowOverslaan(flow, ctx);
  if (skip.skip) {
    record.status = 'overgeslagen';
    record.reden  = skip.reden;
    record.duurMs = Date.now() - start;
    return record;
  }

  // Fixture-data (één keer per flow — alle atomen delen dezelfde casus).
  let fixtureData;
  try {
    fixtureData = bouwFixtureData(ctx.fixtures, flow.fixtureRef, flow.virtueleZaAgb);
  } catch (err) {
    record.status = 'fail';
    record.fout   = err.message;
    record.duurMs = Date.now() - start;
    return record;
  }

  // Reset ontvanger-buffer voor deze run (voorkomt kruis-vervuiling)
  ontvanger.resetBuffer();

  // ITEM-0082 — één gedeeld tijdvensterMs-budget vanaf `start` voor de HELE
  // run (alle triggers + stappen samen). Zie AC-4c.
  const atomen = atomenVoorFlow(flow);
  const isMulti = Array.isArray(flow.triggers) && flow.triggers.length > 0;
  if (isMulti) record.triggers = [];
  if (isMulti) record.acks = [];

  // Sequentieel de raadplegingen uitvoeren (chain en tokens gedeeld over alle
  // atomen). Chain-out van atoom 1 is beschikbaar in atoom 2 — dat is de
  // gewenste semantiek voor toekomstige situaties; S1 gebruikt het niet.
  const chainedVars = {};
  const tokenPerRegister = {};
  let stapCounter = 0;

  for (const [atoomIdx, atoom] of atomen.entries()) {
    // ── Notificatie voor dit atoom triggeren ─────────────────────────
    const payload = isMulti
      ? triggerMod.bouwTriggerPayloadVoorAtoom(atoom, fixtureData)
      : triggerMod.bouwTriggerPayload({ flow, fixtureData });
    const expectedRecordId = payload.subjectList[0].recordID;
    let triggerUit;
    try {
      triggerUit = await triggerMod.trigger({
        flow, payload, ctx,
        // Meegeven voor triggerEchtEnd2End: eventType-detectie zit al in de
        // functie zelf (uses payload.eventType), dus geen extra veld nodig.
      });
    } catch (err) {
      record.status = 'fail';
      record.fout   = `Notificatie-trigger mislukt: ${err.message}`;
      if (isMulti) {
        record.acks.push({ trigger: atoom.trigger, ackStatus: 'trigger-fout', fout: err.message });
      }
      record.duurMs = Date.now() - start;
      return record;
    }
    record.triggerHttpStatus = triggerUit.httpStatus;   // laatste trigger
    // ITEM-0165 Fase E — ackDetail bevat nu ook token, adres en headers voor
    // de referentie-UI. Bij PEP-aan (mode='echt', triggerEchtEnd2End) is
    // triggerUit.accessToken de raw JWT-string die naar de auth-server is
    // opgehaald; bij PEP-uit (mode='gefaked', triggerGefaked) is dit veld
    // afwezig en blijft tokenBody null. Zie AC-C-doc voor de sandbox-only
    // versoepeling van de ITEM-0137-lijn (runner.js:359-362 origineel).
    const ackDetail = {
      request:     triggerUit.request || null,
      httpStatus:  triggerUit.httpStatus ?? null,
      response:    triggerUit.ackBody ?? null,
      // Notificatie-payload (volledig) — bron voor de "Verzonden notificatie"-
      // sectie op de referentie-tab.
      payload,
      // Adresboek-record + endpoints — bron voor de "Adres"-sectie.
      adresRecord: triggerUit.adresboek || null,
      tokenUrl:    (triggerUit.adresboek && triggerUit.adresboek.tokenEndpoint) || null,
      pepUrl:      (triggerUit.adresboek && triggerUit.adresboek.authorizationEndpoint) || null,
      // Headers — hergebruik wat trigger.js daadwerkelijk heeft verstuurd.
      headers:     (triggerUit.request && triggerUit.request.headers) || null,
      // ITEM-0165 AC-E2 — raw JWT-string bij PEP-aan, null bij PEP-uit.
      // Zie AC-C-doc voor de gedocumenteerde sandbox-only versoepeling van
      // ITEM-0137. Betreft één van de drie gelijkwaardige raw-JWT-plekken;
      // de andere twee (stap.tokenBody + stap.request.headers.Authorization)
      // worden hieronder gezet op elke raadpleegstap.
      tokenBody:   triggerUit.accessToken ?? null,
    };
    record.ackDetail = ackDetail;                        // laatste; multi-trigger telt `acks`

    // Ack afwachten via ontvanger-buffer
    const remaining = () => Math.max(0, flow.tijdvensterMs - (Date.now() - start));
    const entry = await ontvanger.wachtOpNotificatie(expectedRecordId, remaining(), 25);
    if (!entry) {
      record.status = 'fail';
      record.ackStatus = 'timeout';
      record.fout = `Notificatie op ${expectedRecordId} niet ontvangen binnen tijdvenster ${flow.tijdvensterMs}ms`;
      if (isMulti) record.acks.push({ trigger: atoom.trigger, ackStatus: 'timeout', ackDetail });
      record.duurMs = Date.now() - start;
      return record;
    }
    if (triggerUit.httpStatus !== 200) {
      record.status = 'fail';
      record.ackStatus = 'non-200';
      record.fout = `Notificatie-ack HTTP ${triggerUit.httpStatus} (verwacht 200)`;
      if (isMulti) record.acks.push({ trigger: atoom.trigger, ackStatus: 'non-200', ackDetail });
      record.duurMs = Date.now() - start;
      return record;
    }
    if (atoomIdx === 0) {
      record.ackStatus = 'pass';                  // enkelvoudig pad ongewijzigd
      record.ackOntvangenAt = entry.ontvangenAt;
    }
    if (isMulti) {
      record.triggers.push({ trigger: atoom.trigger, recordId: expectedRecordId });
      record.acks.push({ trigger: atoom.trigger, ackStatus: 'pass', ackDetail });
    }

    // Nul-raadplegingen-pad (AC-12): dit atoom heeft geen stappen; door naar
    // het volgende atoom (of einde run).
    if (!atoom.verwachteRaadplegingen || atoom.verwachteRaadplegingen.length === 0) {
      continue;
    }

    // ── Raadplegingen voor dit atoom ─────────────────────────────────
    for (const r of atoom.verwachteRaadplegingen) {
      stapCounter += 1;
      const stapNr = stapCounter;
      const rMetStap = { ...r, stap: stapNr };
      // LR-schakelaar per stap (AC-3)
      if (r.lrAfhankelijk === true && !ctx.lrAan) {
        const overgeslagen = {
          stap: stapNr, queryId: r.queryId, status: 'overgeslagen',
          duurMs: 0, reden: 'LR-schakelaar UIT — stap.lrAfhankelijk=true',
        };
        if (isMulti) overgeslagen.atoomIdx = atoomIdx;
        record.stappen.push(overgeslagen);
        continue;
      }
      // Tijdslimiet vóór stap-start
      if (Date.now() - start > flow.tijdvensterMs) {
        const overgeslagen = {
          stap: stapNr, queryId: r.queryId, status: 'overgeslagen',
          duurMs: 0, reden: 'TIJDSLIMIET_OVERSCHREDEN',
        };
        if (isMulti) overgeslagen.atoomIdx = atoomIdx;
        record.stappen.push(overgeslagen);
        continue;
      }

      // Token voor register
      if (!tokenPerRegister[r.register]) {
        try {
          tokenPerRegister[r.register] = await verkrijgToken(r.register, flow.virtueleZaAgb, ctx);
        } catch (err) {
          const tokenFail = {
            stap: stapNr, queryId: r.queryId, status: 'fail',
            duurMs: 0, fout: `Token-aanvraag ${r.register} mislukt: ${err.message}`,
          };
          if (isMulti) tokenFail.atoomIdx = atoomIdx;
          record.stappen.push(tokenFail);
          continue;
        }
      }

      const fixtureVars = fixtureVarsVoorStap(r, fixtureData);
      // ITEM-0137 fase 2 — tokenMeta afgeleid uit REEDS BEKENDE waarden:
      // `sub` = agbcode van de virtuele ZA (identiek aan het claim-veld dat
      // `verkrijgToken` doorgeeft aan auth-server), `scope` uit de bestaande
      // geëxporteerde `registerScope`-helper, `audience` = de PEP-mock-URL
      // waarnaar de stap POST'ed. GEEN JWT-parsing: de raw token in
      // tokenMeta zelf blijft afwezig (raadpleger.js AC-10-invariant intact).
      // ITEM-0165 — tokenMeta uitgebreid met iss/alg/kid/iat/exp als fallback
      // voor de referentie-UI wanneer de gedecodeerde JWT niet beschikbaar is.
      // Zodra `stap.tokenBody` succesvol wordt gedecodeerd, zijn de werkelijke
      // claims uit het token leidend (zie AC-C2, AC-C3).
      const nuSec = Math.floor(Date.now() / 1000);
      const sandboxTtl = 300;
      // ITEM-0166 Fase B (AC B8) — tokenMeta.audience uit dezelfde helper
      // als `verkrijgToken` (mockResourceUrl). De weergave in de master-
      // detail toont daarmee spec-conform de RESOURCE-URL en niet meer
      // de PEP-URL.
      const tokenMeta = {
        sub:      `agbcode:${flow.virtueleZaAgb}`,
        scope:    registerScope(r.register),
        audience: resourceUrl(r.register, ctx?.env),
        iss:      ctx.authServerUrl,
        alg:      'RS256',
        kid:      'nid-sandbox',
        iat:      nuSec,
        exp:      nuSec + sandboxTtl,
      };
      const stapCtx = {
        pepMockBaseUrl: ctx.pepMockBaseUrl,
        token:          tokenPerRegister[r.register],
        httpClient:     ctx.httpClient || fetchClient,
        lrAan:          ctx.lrAan,
        mode:           ctx.mode,
        tokenMeta,
        // De variantkiezer (QBR-0003-ZA of QBR-0002-ZA, UCBR-0002_3) kiest op
        // de casusgegevens: met een toewijzingEinddatum is het QBR-0002-ZA.
        // Zonder fixtureData koos hij altijd de eerste variant.
        fixtureData,
      };
      const uit = await raadpleger.voerStapUit({
        raadpleging: rMetStap,
        virtueleZaAgb: flow.virtueleZaAgb,
        fixtureVars,
        chainedVars,
        ctx: stapCtx,
      });
      // ═════════════════════════════════════════════════════════════════
      // ITEM-0165 — Sandbox-only versoepeling van de ITEM-0137-lijn.
      // ─────────────────────────────────────────────────────────────────
      // Origineel (runner.js:359-362 vóór dit ticket): "de raw token
      // (`tokenPerRegister[r.register]`) MAG NOOIT in tokenMeta of het
      // stap-record terechtkomen (AC-10 negatief bewijs)."
      //
      // Deze bewuste versoepeling raakt DRIE gelijkwaardige velden — alle
      // drie zijn raw-JWT-blootstellingen aan dezelfde referentie-UI en
      // vallen onder DEZELFDE sandbox-only-motivatie:
      //   1. `stap.tokenBody`
      //      → gebruikt door de Token-sectie (raadpleegstap) van de
      //        referentie-UI om Header + Payload + Samenvatting te tonen
      //        via decodeJwt() + de "Toon ruwe token"-uitklap.
      //   2. `stap.request.headers.Authorization`
      //      → gebruikt door de Headers-sectie (raadpleegstap) van de
      //        referentie-UI. Toont wat er daadwerkelijk in de Bearer-header
      //        is verstuurd naar PEP.
      //   3. `ackDetail.tokenBody` (hierboven gezet)
      //      → gebruikt door de Token-sectie (notificatiestap, alleen bij
      //        PEP-aan) van de referentie-UI. Bij PEP-uit is dit veld null.
      //
      // Onderbouwing:
      //   • Sandbox-only: dit is een niet-productie-ontwikkelomgeving.
      //   • Kortlevende tokens (~5 s TTL) voor fictieve subjecten.
      //   • De leverancier-software is lokaal en staat onder eigen beheer.
      //   • Er is geen onvertrouwde derde partij bij betrokken.
      //   • Pedagogische leerwaarde: de leverancier kan zijn eigen token
      //     ernaast leggen en decoderen tegen de gouden standaard.
      //
      // BELANGRIJK — de ITEM-0137-beperking blijft ONGEWIJZIGD voor alle
      // andere code-paden. Met name `raadpleger.js` neemt de raw JWT nog
      // steeds NIET op in zijn return-object (zie raadpleger.test.js:411-438,
      // AC-10 negatief bewijs). PEP, echt-verkeer richting leverancier en
      // logs blijven ook onaangetast — deze drie velden leven uitsluitend
      // op het stap-record dat door de sandbox-UI wordt gerenderd.
      // ═════════════════════════════════════════════════════════════════
      uit.tokenBody = tokenPerRegister[r.register] || null;
      if (!uit.request) uit.request = {};
      if (!uit.request.headers) uit.request.headers = {};
      uit.request.headers['Content-Type'] = 'application/json';
      if (uit.tokenBody) {
        uit.request.headers['Authorization'] = `Bearer ${uit.tokenBody}`;
      }
      if (uit.request.tracing) {
        uit.request.headers['X-B3-TraceId'] = uit.request.tracing.traceId;
        uit.request.headers['X-B3-SpanId']  = uit.request.tracing.spanId;
        uit.request.headers['X-B3-Sampled'] = '1';
      }
      uit.request.tokenUrl   = `${ctx.authServerUrl}/token`;
      uit.request.pepUrl     = registerWereld.pepUrl(ctx.pepMockBaseUrl, r.register, ctx?.env);
      // ITEM-0166 correctie 1 — Resource-URL apart meegeven. `req.url` blijft
      // het feitelijke POST-doel (de PEP), maar de master-detail toont
      // spec-conform de RESOURCE-URL (RFC0014 §4.1.3) als "Resource-endpoint".
      // Zonder dit veld leest de frontend `req.url` (= PEP-URL) en zou de
      // adres-sectie PEP-endpoint en Resource-endpoint identiek tonen.
      uit.request.resourceUrl = resourceUrl(r.register, ctx?.env);
      uit.request.adresRecord = bouwAdresRecordVoorRegister(r.register, fixtureData, flow.virtueleZaAgb);
      // ITEM-0171 AC 1 — bij multi-trigger flows (`flow.triggers[]`) krijgt
      // elk stap-record een `atoomIdx` (nul-gebaseerd) zodat de referentie-
      // master-detail-frontend per trigger-atoom kan groeperen: eerst de
      // notificatie uit `rec.acks[i]`, daarna de raadpleeg-stappen met
      // `stap.atoomIdx === i`. Single-trigger flows blijven ongewijzigd
      // (`atoomIdx` afwezig; `rec.acks` ontbreekt), zie AC 1 + AC 6.
      if (isMulti) uit.atoomIdx = atoomIdx;
      record.stappen.push(uit);

      if (uit.status === 'fail') {
        record.duurMs = Date.now() - start;
        const heeftFail = record.stappen.some(s => s.status === 'fail');
        if (heeftFail) record.status = 'fail';
        return record;
      }
      if (uit.extraChain) Object.assign(chainedVars, uit.extraChain);
    }
  }

  // Eindstatus: pass alleen als alle stappen pass (of overgeslagen)
  const heeftFail = record.stappen.some(s => s.status === 'fail');
  if (heeftFail) record.status = 'fail';

  // Tijdslimiet (AC-13)
  record.duurMs = Date.now() - start;
  if (record.duurMs > flow.tijdvensterMs) {
    record.status = 'fail';
    record.fout   = 'TIJDSLIMIET_OVERSCHREDEN';
  }

  return record;
}

// Draai alle geregistreerde flows (of subset via filter). Levert array
// van flow-records.
//
// ITEM-0209 — `opts.flowOverride` (optioneel): draai deze specifieke,
// geparametriseerde flow-instantie i.p.v. iets uit de gedeelde registry.
// Server.js gebruikt dit voor de casus-override (fixtureRef/virtueleZaAgb
// meegegeven door de losse-situatie-testen-UI). Wanneer gezet, wordt
// `opts.filter` genegeerd (de flow-override is per definitie de gekozen
// flow).
async function runAll(opts = {}) {
  const { bouwContext } = require('./context');
  const flows = opts.flowOverride ? [opts.flowOverride] : registry.getAll();
  const filter = opts.flowOverride ? {} : (opts.filter || {});

  const ctx = bouwContext({
    mode:           opts.mode || 'echt',
    lrAan:          typeof opts.lrAan === 'boolean' ? opts.lrAan : false,
    pepMockBaseUrl: opts.pepMockBaseUrl,
    authServerUrl:  opts.authServerUrl,
    adresboekUrl:   opts.adresboekUrl,
    devPortalUrl:   opts.devPortalUrl,
    fixtures:       opts.fixtures,
    httpClient:     opts.httpClient,
  });

  const resultaten = [];
  for (const flow of flows) {
    if (filter.flowId && flow.id !== filter.flowId) continue;
    resultaten.push(await voerFlowUit(flow, ctx));
  }
  return resultaten;
}

module.exports = {
  runAll,
  voerFlowUit,
  bouwFixtureData,
  fixtureVarsVoorStap,
  moetFlowOverslaan,
  registerScope,
  verkrijgToken,
  // ITEM-0166 Fase B — geëxporteerd voor unit-tests en voor consumers
  // die de mock-resource-URL nodig hebben (spiegelt resolveMockTarget).
  mockResourceUrl,
  resourceUrl,
};
