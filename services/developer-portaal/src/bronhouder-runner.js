// ═══════════════════════════════════════════════════════════════════
// bronhouder-runner.js — Runner voor het bronhouder-spoor (ITEM-0086 Fase C)
// ───────────────────────────────────────────────────────────────────
// Orchestreert de driedelige S7-toets:
//   Stap 1  Notificatie:  wachten op inbound `NIEUW_VERZOEKAANBIEDER_AANBIEDER`
//                         voor de opgegeven AGB via bronhouder-ontvanger.
//   Stap 2  Raadpleging:  POST QLR-0002-ZA naar `resourceEndpointuri` uit
//                         het adresboek-record `{AGB}_REGISTER_TST`.
//   Stap 3  Response:     spec-veldset + record-correlatie (verzoekAanbiederID
//                         + aanbieder gelijk aan wat in de trigger stond).
//
// Eindoordeel = alle drie geslaagd → GESLAAGD, anders AFGEKEURD (per AC-10/11).
//
// Sandbox-vereenvoudiging (thin-slice):
//   - Geen sandbox-side token/PEP voor de leverancier-LR-raadpleging. De
//     placeholder `.invalid`-authorization uit ITEM-0078 blijft ongewijzigd
//     en de guard-test in onboarding-leverancier.test.js blijft groen
//     (AC-9). De PEP-gemedieerde variant is een volgticket.
//   - De ontvangst-weg (leverancier → sandbox) werkt WEL via beide wegen
//     (direct en via PEP `/notificatie`), dat is de andere kant van de
//     driedelige toets en wordt getoetst door aparte end-to-end tests.
//
// Spec-verankering (geverifieerd 2026-07-10):
//   - iwlz-specs/leveringsregister-1/graphql/queries/aanbieder/QLR-0002-ZA.md
//   - iwlz-specs/leveringsregister-1/raadplegen/use-cases/UCLR-0002.md
//   - iwlz-specs/leveringsregister-1/graphql/notificaties/
//     NIEUW_VERZOEKAANBIEDER_AANBIEDER.md
//   - docs/opvang-modus/lean-conformiteit-architectuur.md §3 richting B
// ═══════════════════════════════════════════════════════════════════

'use strict';

// Cursor-status: driedelig, elk als aparte stap in het resultaat-record.
// Waarden bewust human-readable in Nederlands zodat het launcher-UI-detail
// direct leesbaar is voor de leverancier.
const STAP_STATUS = {
  ONTVANGEN_GELDIG:    'ontvangen_geldig',
  ONTVANGEN_ONGELDIG:  'ontvangen_ongeldig',
  NIET_ONTVANGEN:      'niet_ontvangen',
  RAADPLEGING_GESLAAGD: 'raadpleging_geslaagd',
  RAADPLEGING_MISLUKT:  'raadpleging_mislukt',
  RESPONSE_GELDIG:     'response_geldig',
  RESPONSE_ONGELDIG:   'response_ongeldig',
  OVERGESLAGEN:        'overgeslagen',
};

const EINDOORDEEL = {
  GESLAAGD:          'GESLAAGD',
  AFGEKEURD:         'AFGEKEURD',
  NIET_ONTVANGEN:    'NIET_ONTVANGEN',
  // ITEM-0147 Fase B — inhoudelijke overtreding (AC 8). Onderscheiden van
  // AFGEKEURD (vorm/correlatie-fout) zodat de UI/rapport het inhoudelijke
  // karakter kan tonen. resultaten[i].status wordt door reis-runner.js
  // vertaald via `eindoordeel === 'GESLAAGD' ? 'pass' : 'fail'`, dus
  // INHOUD_OVERTREDEN → fail zonder aparte wiring in reis-runner.
  INHOUD_OVERTREDEN: 'INHOUD_OVERTREDEN',
};

// Standaard-tijdvenster voor de luister-sessie. 15 s zodat de leverancier
// tijd heeft om zijn software te triggeren; identiek aan S1/S2/S4.
const DEFAULT_TIJDVENSTER_MS = 15000;

// ITEM-0140 fase 3a — transparantie-velden voor notificatie-ontvangst.
// Analoog aan `_opvangTransparantieVoorStap` in flow-test-engine/opvang-
// runner.js (r197-216), maar voor het bronhouder-spoor (leverancier stuurt
// NIEUW_*-notificatie naar de sandbox).
//
// Discriminator-vlag = `viaBronhouderOntvanger:true`. Dat blijft de
// ondubbelzinnige discriminator waarop `_renderStapTransparantie` in
// ketentest-reis.js r1630-1641 zich baseert; die tak wordt vóór de
// `viaPep`-tak gecontroleerd, zodat stap1 altijd in de bronhouder-
// ontvangst-render valt, ook wanneer `viaPep` óók op de stap staat.
//
// ITEM-0180 — `viaPep` wordt HIER wél gepropageerd op de stap (uit
// `entry.viaPep`, gezet door bronhouder-ontvanger.bewaar op basis van de
// `claims`-header) zodat de bronhouder-ontvangst-render het route-label
// datagestuurd kan maken (RFC0014 §4.1.3: notificatie via
// `authorizationEndpointuri` = PEP zet `claims`-header). `viaPep` is
// hier informatief voor het label, niet discriminator; die rol houdt
// `viaBronhouderOntvanger`.
//
// Bron per veld:
//   - viaPep          : entry.viaPep (bool). true wanneer de leverancier
//                       via PEP notificeerde (claims-header aanwezig),
//                       false bij directe POST.
//   - inboundTraceId  : entry.headers['x-b3-traceid'] (bronhouder-ontvanger
//                       normaliseert alle header-sleutels naar lowercase via
//                       `normaliseerHeaders`, dus het lowercase-pad is
//                       stabiel; `null` wanneer de leverancier geen X-B3-
//                       header stuurt).
//   - opvangEndpoint  : ctx.ontvangstEndpoint (optioneel; de caller in
//                       server.js zet het op de host-bereikbare URL van
//                       `/api/bronhouder/ontvang-notificatie`); `null` als
//                       niet gezet.
//   - inboundHttpStatus: ALTIJD `null`. Het endpoint retourneert altijd 200
//                       bij een geldige notificatie (bronhouder-ontvanger
//                       .js r390-392) en de status wordt NIET opgeslagen in
//                       de entry. Eerlijk-by-design; de UI toont dan
//                       "niet beschikbaar".
//
// Deze helper wordt UITSLUITEND aangeroepen wanneer er een geldige `entry`
// is (na de niet-ontvangen-guard in `voerBronhouderRunUit`). Analoog aan
// de "wordt daar niet aangeroepen bij niet-ontvangst"-guard in de opvang-
// runner: stap-records met status `niet_ontvangen` krijgen deze velden
// NIET.
function _bronhouderOntvangstTransparantie(entry, ctx) {
  const headers = (entry && entry.headers) || {};
  const inboundTraceId = headers['x-b3-traceid']
                      || headers['X-B3-TraceId']
                      || null;
  const opvangEndpoint = (ctx && typeof ctx.ontvangstEndpoint === 'string' && ctx.ontvangstEndpoint)
    ? ctx.ontvangstEndpoint
    : null;
  return {
    viaBronhouderOntvanger: true,
    viaPep: entry && entry.viaPep === true,
    opvangEndpoint,
    inboundTraceId,
    inboundHttpStatus: null,
  };
}

// Data-chaining: strip 'VerzoekAanbieder/'-prefix van recordID en extract
// UUID-deel. Retourneert null bij ongeldige input.
//
// Legacy helper: sinds ITEM-0087 wordt data-chaining generiek gedreven door
// `flow.bronhouderRaadpleging.dataChaining` (zie `chainVariabelen`). Deze
// helper blijft geëxporteerd zodat bestaande unit-tests niet breken.
function extraheerVerzoekAanbiederIdUitRecordId(recordID) {
  return stripPrefixOfNull(recordID, 'VerzoekAanbieder/');
}

// Generieke prefix-strip: `stripPrefixOfNull('Leveringperiode/xyz',
// 'Leveringperiode/') → 'xyz'`. Retourneert null bij fout formaat, zodat
// de runner een leesbare data-chaining-fout kan geven.
function stripPrefixOfNull(waarde, prefix) {
  if (typeof waarde !== 'string') return null;
  if (typeof prefix !== 'string' || !prefix) return null;
  if (!waarde.startsWith(prefix)) return null;
  const rest = waarde.slice(prefix.length);
  if (!rest) return null;
  return rest;
}

// Generieke data-chaining: leest per verplichte variabele uit de notificatie-
// payload. `dataChaining` is een object `{ <varnaam>: { bron, stripPrefix? } }`
// waar bron één van 'recordID' | 'subject' | 'afzenderID' | 'ontvangerID' is.
// Retourneert een `variables`-object (voor de GraphQL-query) of `{ error }`
// als een van de variabelen niet kan worden afgeleid.
//
// Bronnen:
//   - 'recordID'   : payload.subjectList[0].recordID  (bijv. `Verzoek/{id}`)
//   - 'subject'    : payload.subjectList[0].subject   (bijv. `Levering/{id}`)
//   - 'afzenderID' : payload.afzenderID (AGB van de bronhouder-verzender)
//   - 'ontvangerID': payload.ontvangerID (AGB/UZOVI van de ontvanger van
//     de notificatie — bij _AANBIEDER-triggers is dat de raadplegende
//     aanbieder, bij _ZORGKANTOOR-triggers het raadplegende ZK)
//
// Als `stripPrefix` is opgegeven wordt die prefix afgesneden; anders wordt
// de ruwe waarde gebruikt (bijv. voor `aanbieder` uit ontvangerID).
//
// Spec-verankering (ITEM-0087 AC-8, AC-11, AC-14; ITEM-0121):
//   S7-ZA → { verzoekAanbiederID: recordID('VerzoekAanbieder/'), aanbieder: ontvangerID }
//     (ontvangerID = raadplegende aanbieder; ITEM-0121 correctie op afzenderID)
//   S7-VERZOEK-ZK → { verzoekID: recordID('Verzoek/'), bemiddelingspecificatieID: subject('Levering/') }
//   S8/S9 leveringperiode-types → { leveringperiodeID: recordID('Leveringperiode/'), bemiddelingspecificatieID: subject('Levering/') }
//   S9 behandelingperiode-types → { behandelingperiodeID: recordID('Behandelingperiode/'), bemiddelingspecificatieID: subject('Levering/') }
//   S9 uitstelperiode-types → { uitstelperiodeID: recordID('Uitstelperiode/'), bemiddelingspecificatieID: subject('Levering/') }
//   S9 afstel-types → { afstelID: recordID('Afstel/'), bemiddelingspecificatieID: subject('Levering/') }
function chainVariabelen(payload, dataChaining) {
  const variables = {};
  const errors = [];
  const sl0 = payload?.subjectList?.[0] || {};
  for (const [naam, cfg] of Object.entries(dataChaining || {})) {
    let waarde = null;
    if (cfg.bron === 'recordID')        waarde = sl0.recordID;
    else if (cfg.bron === 'subject')    waarde = sl0.subject;
    else if (cfg.bron === 'afzenderID') waarde = payload?.afzenderID;
    else if (cfg.bron === 'ontvangerID') waarde = payload?.ontvangerID;
    else { errors.push(`Onbekende bron '${cfg.bron}' voor variabele '${naam}'`); continue; }

    if (cfg.stripPrefix) {
      const val = stripPrefixOfNull(waarde, cfg.stripPrefix);
      if (!val) {
        errors.push(
          `Variabele '${naam}' kon niet worden afgeleid: bron=${cfg.bron} ` +
          `mist prefix '${cfg.stripPrefix}' of is leeg (waarde=${JSON.stringify(waarde)})`
        );
        continue;
      }
      variables[naam] = val;
    } else {
      if (typeof waarde !== 'string' || !waarde) {
        errors.push(`Variabele '${naam}' kon niet worden afgeleid: bron=${cfg.bron} is leeg`);
        continue;
      }
      variables[naam] = waarde;
    }
  }
  if (errors.length > 0) return { error: errors.join('; ') };
  return { variables };
}

// Lowercase-first-char helper voor de operatienaam → root-veld conversie.
// `Verzoek` → `verzoek`, `VerzoekAanbieder` → `verzoekAanbieder`,
// `Leveringperiode` → `leveringperiode`, etc. (spec-conventie: GraphQL-
// veldnamen zijn camelCase, types zijn PascalCase).
function operatienaamNaarVeld(operatienaam) {
  if (!operatienaam || typeof operatienaam !== 'string') return null;
  return operatienaam.charAt(0).toLowerCase() + operatienaam.slice(1);
}

// Vraag adresboek-record `{AGB}_REGISTER_TST` op en return de eerste
// `REGISTER`-systeemrol `resourceEndpointuri` samen met de token-URL.
// httpFn is injecteerbaar voor unit-tests (`{ get(url) → { data } }`);
// default = fetchClient.
//
// ITEM-0166 Fase B (AC B4/B5) — retourneert nu ook `tokenEndpointuri` uit
// dezelfde adresboek-entry. De bronhouder-runner heeft die nodig om een
// token aan te vragen bij de auth-server van deze leverancier (federatief
// model) met audience = resourceEndpointuri. De audience mag NOOIT de
// PEP-URL (authorizationEndpointuri) zijn — dat was pre-ITEM-0166.
async function haalLeverancierLrEndpoint(agb, ctx) {
  const adresboekUrl = ctx.adresboekUrl;
  const httpFn = ctx.http || require('./fetch-client');
  const gegevensdienstId = `${agb}_REGISTER_TST`;
  const url = `${adresboekUrl}/services/${encodeURIComponent(gegevensdienstId)}`;
  const resp = await httpFn.get(url, { timeout: 5000 });
  const service = resp.data;
  const systeemrol = (service.systeemrollen || [])
    .find(r => (r.systeemrolcode || '').toUpperCase() === 'REGISTER');
  if (!systeemrol) {
    throw new Error(`Adresboek-record '${gegevensdienstId}' heeft geen REGISTER-systeemrol`);
  }
  const uri = systeemrol.resourceEndpoint?.resourceEndpointuri;
  if (!uri) {
    throw new Error(`Adresboek-record '${gegevensdienstId}' REGISTER-rol mist resourceEndpointuri`);
  }
  const tokenEndpointuri = service.tokenEndpoint?.tokenEndpointuri || null;
  const authorizationEndpointuri = service.authorizationEndpoint?.authorizationEndpointuri || null;
  return { uri, gegevensdienstId, tokenEndpointuri, authorizationEndpointuri };
}

// ITEM-0166 Fase B2 — Register-scope voor de LR-raadpleging (leveringsregister).
// Één plek voor de scope-constante zodat token-aanvraag en (toekomstige) PIP-
// keten dezelfde string dragen.
const LR_SCOPE = 'registers/wlzleveringsregister/leveringen/levering:read';

// PEP-schakelaar entry-point voor bronhouder-raadpleging via PEP (Fase B2).
// De route-naam is entry-point, geen wereld-signaal: na Fase C bepaalt de
// PEP de proxy-target aan de hand van de audience-claim in het token.
const PEP_LR_ENTRYPOINT = 'http://pep:4004/lr/graphql';

// ITEM-0184 — Leidt het token-subject datagestuurd af uit het `ontvangerIDType`
// van de notificatie-payload. De notificatie-ontvanger is de raadplegende
// partij (niet de bronhouder-afzender), dus zijn IDType bepaalt welke rol
// OPA aan het subject toekent bij de LR-raadpleging.
//
// Mapping (spec-conform, geverifieerd tegen leveringsregister-1/raadplegen/
// autorisatiematrix.md + QLR-0006-ZK.md `actor: Zorgkantoor`):
//   - UZOVI → `uzovi:{ontvangerID}`      → OPA-rol ZORGKANTOOR (LRA0001/0002)
//   - AGB   → `agbcode:{ontvangerID}`    → OPA-rol ZORGAANBIEDER (LRA0005/0006)
//
// Fallback (ontvangerIDType ontbreekt of onbekend): `agbcode:{ontvangerID}`
// zodat de S7-VerzoekAanbieder-flow (AGB) niet regresseert als een externe
// flow-definitie het IDType niet meelevert. `bronhouder-ontvanger.js` r263-270
// dwingt af dat `ontvangerIDType` een geldige IDTypeEnum-waarde is en
// `ontvangerID` niet-leeg is voordat een payload wordt opgeslagen; de
// fallback beschermt tegen edge-cases (tests, oudere fixtures).
function _afleidTokenSubject(ontvangerIDType, ontvangerID) {
  if (!ontvangerID || typeof ontvangerID !== 'string') {
    throw new Error(
      '_afleidTokenSubject: ontvangerID (string) verplicht — payload zonder ontvangerID kan geen raadpleeg-token dragen'
    );
  }
  if (ontvangerIDType === 'UZOVI') return `uzovi:${ontvangerID}`;
  // AGB en fallback: raadpleger is een zorgaanbieder.
  return `agbcode:${ontvangerID}`;
}

// Vraag een token aan bij de auth-server van de leverancier voor een
// bronhouder-raadpleging. audience = resourceEndpointuri (RFC0014 §4.1.3);
// scope = LR read. Retourneert de raw access_token-string.
//
// ITEM-0184 — het subject wordt afgeleid uit `ontvangerIDType`/`ontvangerID`
// van de notificatie-payload (de raadplegende partij), NIET uit de afzender-
// AGB van de bronhouder. Zie `_afleidTokenSubject` voor de mapping.
async function _verkrijgLeverancierLrToken(tokenEndpointuri, audience, ontvangerIDType, ontvangerID, ctx) {
  const httpFn = ctx.http || require('./fetch-client');
  const subject = _afleidTokenSubject(ontvangerIDType, ontvangerID);
  const resp = await httpFn.post(tokenEndpointuri, {
    grant_type: 'client_credentials',
    scope:      LR_SCOPE,
    audience,
    access_token: { sub: subject },
  }, {
    headers: { 'Content-Type': 'application/json', 'x-client-id': 'bronhouder-runner' },
    timeout: 5000,
  });
  const token = resp.data?.access_token || resp.data?.token;
  if (!token) throw new Error('Kon geen access_token verkrijgen voor bronhouder-LR-raadpleging');
  return { token, subject };
}

// Roep de leverancier-LR aan met de bronhouder-raadpleging-query.
//
// ITEM-0166 Fase B2 — Twee takken op basis van de PEP-schakelaar:
//   - PEP AAN  (bearerToken meegegeven, viaPep=true) → POST naar de
//     PEP-entry `http://pep:4004/lr/graphql` met Bearer-token; PEP proxied
//     op basis van audience-claim (Fase C) door naar de leverancier-LR.
//   - PEP UIT  (bearerToken=null) → directe call zonder Authorization-
//     header (huidig thin-slice sandbox-gedrag, ITEM-0078).
//
// De HTTP-target-URL wordt bepaald door de caller via `targetUrl`; de
// bearerToken parameter (optioneel) triggert de Authorization-header.
async function roepLeverancierLrAan(targetUrl, queryTemplate, variables, ctx, bearerToken) {
  const httpFn = ctx.http || require('./fetch-client');
  const headers = { 'Content-Type': 'application/json' };
  if (bearerToken) headers['Authorization'] = `Bearer ${bearerToken}`;
  try {
    const resp = await httpFn.post(
      targetUrl,
      { query: queryTemplate, variables },
      {
        headers,
        timeout: 10000,
        validateStatus: () => true,
      },
    );
    return {
      ok:         resp.status === 200 && !resp.data?.errors,
      httpStatus: resp.status,
      body:       resp.data,
      error:      null,
    };
  } catch (err) {
    return {
      ok:         false,
      httpStatus: null,
      body:       null,
      error:      err.message || String(err),
    };
  }
}

// Response-toets: HTTP 200 + spec-veldset + record-correlatie.
//
// LEGACY signatuur (ITEM-0086, backward-compat): `toetsResponse(body, verwacht)`
// zonder `opts`. Daarin is de root gefixeerd op `data.verzoekAanbieder`
// en zijn verplichteVelden `['verzoekAanbiederID', 'aanbieder',
// 'toewijzingIngangsdatum']`. Correlatie op verzoekAanbiederID + aanbieder.
//
// NIEUW (ITEM-0087, S8/S9 uitrol): `toetsResponse(body, verwacht, opts)`
// waar `opts.operatienaam` de PascalCase-typenaam is (Verzoek, Levering,
// Leveringperiode, Uitstelperiode, Afstel) → root-veld via camelCase
// conversie, en `opts.correlatieVars` een lijst variabele-namen die
// MOETEN matchen tussen verwacht en response-record.
//
// ITEM-0088 array-shape (2026-07-10): de LR-SDL retourneert voor alle zes
// root-query-velden een array (`[Type!]`), zie
// `iwlz-specs/leveringsregister-1/graphql/schema.md` regels 104-119. Beide
// paden normaliseren daarom naar array (single-object wordt intern
// verpakt zodat oudere consumers niet breken) en selecteren het eerste
// element waarvan de correlatie-sleutel(s) overeenkomen met wat uit de
// notificatie is afgeleid. Lege array, geen match of ontbrekend verwacht
// veld → RESPONSE_ONGELDIG met veldnaam in de foutmelding. Eerste-match is
// voldoende: de WHERE-filter op UUID-velden dwingt globale uniciteit af.
function toetsResponse(responseBody, verwacht, opts) {
  // Backward-compat: als geen opts, gedraag als de ITEM-0086 versie.
  if (!opts) {
    const errors = [];
    const rawVa = responseBody?.data?.verzoekAanbieder;
    if (rawVa == null) {
      errors.push('Response mist `data.verzoekAanbieder` (spec-conforme wrapper)');
      return { ok: false, errors };
    }
    // ITEM-0088: normaliseer naar array (SDL: `[VerzoekAanbieder!]`).
    const lijstVa = Array.isArray(rawVa) ? rawVa : [rawVa];
    if (lijstVa.length === 0) {
      errors.push(
        `Response.data.verzoekAanbieder is een lege array (0 elementen); ` +
        `geen correlerend record voor verzoekAanbiederID='${verwacht.verzoekAanbiederID}'`
      );
      return { ok: false, errors };
    }
    // Selecteer eerste-match op verzoekAanbiederID (AC-2). Niet blindelings [0].
    const va = lijstVa.find(el => el && el.verzoekAanbiederID === verwacht.verzoekAanbiederID);
    if (!va) {
      errors.push(
        `Response.data.verzoekAanbieder bevat geen element met ` +
        `verzoekAanbiederID='${verwacht.verzoekAanbiederID}' ` +
        `(${lijstVa.length} element(en) ontvangen)`
      );
      return { ok: false, errors };
    }
    const verplicht = ['verzoekAanbiederID', 'aanbieder', 'toewijzingIngangsdatum'];
    for (const v of verplicht) {
      if (!(v in va)) errors.push(`Response mist verplicht veld \`${v}\` (spec QLR-0002-ZA)`);
    }
    if (va.aanbieder !== verwacht.aanbieder) {
      errors.push(
        `Response.aanbieder '${va.aanbieder}' MOET gelijk zijn aan ` +
        `trigger.afzenderID (aanbieder-AGB) '${verwacht.aanbieder}'`
      );
    }
    return { ok: errors.length === 0, errors, record: va };
  }

  // NIEUW (ITEM-0087) — generieke response-toets.
  const errors = [];
  const veld = operatienaamNaarVeld(opts.operatienaam);
  if (!veld) {
    errors.push(`Kan operatienaam niet omzetten naar root-veld: ${opts.operatienaam}`);
    return { ok: false, errors };
  }
  const raw = responseBody?.data?.[veld];
  if (raw == null) {
    errors.push(`Response mist \`data.${veld}\` (spec-conforme wrapper, operatienaam=${opts.operatienaam})`);
    return { ok: false, errors };
  }
  const correlatieVars = Array.isArray(opts.correlatieVars) && opts.correlatieVars.length > 0
    ? opts.correlatieVars
    : (opts.correlatieVar ? [opts.correlatieVar] : []);
  // ITEM-0088: normaliseer naar array (SDL: elk root-veld is `[Type!]`).
  const lijst = Array.isArray(raw) ? raw : [raw];
  if (lijst.length === 0) {
    const verwachting = correlatieVars.length > 0
      ? correlatieVars.map(v => `${v}='${verwacht[v]}'`).join(', ')
      : '(geen correlatieVars gedeclareerd)';
    errors.push(
      `Response.data.${veld} is een lege array (0 elementen); ` +
      `geen correlerend record voor ${verwachting}`
    );
    return { ok: false, errors };
  }
  // Selecteer eerste-match op ALLE correlatieVars (AC-3). Niet blindelings [0].
  const rec = lijst.find(el => el && correlatieVars.every(v => el[v] === verwacht[v]));
  if (!rec) {
    const verwachting = correlatieVars.length > 0
      ? correlatieVars.map(v => `${v}='${verwacht[v]}'`).join(', ')
      : '(geen correlatieVars gedeclareerd)';
    errors.push(
      `Response.data.${veld} bevat geen element waarvan alle correlatie-variabelen ` +
      `overeenkomen met de trigger (verwacht: ${verwachting}; ` +
      `${lijst.length} element(en) ontvangen)`
    );
    return { ok: false, errors };
  }
  // Aanwezigheids-check op het geselecteerde element blijft nuttig voor de
  // "veld ontbreekt volledig"-melding met veldnaam (AC-6-analoog voor het
  // enkele-element-geval).
  for (const v of correlatieVars) {
    if (!(v in rec)) {
      errors.push(`Response mist verplicht correlatie-veld \`${v}\` (spec ${opts.queryId || veld})`);
      continue;
    }
    if (rec[v] !== verwacht[v]) {
      errors.push(
        `Response.${v} '${rec[v]}' MOET gelijk zijn aan trigger.${v} '${verwacht[v]}'`
      );
    }
  }
  return { ok: errors.length === 0, errors, record: rec };
}

// Hoofdrun. `flow` = flow-record uit registry (met bronhouderRaadpleging).
// `agb` = leverancier-AGB die notificatie stuurt.
// `ctx` = { adresboekUrl, ontvanger, tijdvensterMs?, http? }.
//
// ITEM-0087 uitrol: `bronhouderRaadpleging` mag `null` zijn — dan is de
// situatie INFORMEREND (holle pass, geen vervolg-raadpleging). Stap 2 en 3
// worden dan overgeslagen met status `overgeslagen`, en het eindoordeel
// wordt GESLAAGD zodra stap 1 (notificatie-ontvangst) geldig is.
// Spec-anker voor holle pass: architectuurdoc §5.5 + notificatie-MDs met
// "op de hoogte is van" (VERWIJDERDE_* eventtypes).
async function voerBronhouderRunUit(flow, agb, ctx) {
  const t0 = Date.now();
  const tijdvensterMs = ctx.tijdvensterMs || flow.tijdvensterMs || DEFAULT_TIJDVENSTER_MS;

  if (flow.spoor !== 'bronhouder') {
    throw new Error(
      `voerBronhouderRunUit: flow '${flow.id}' heeft spoor='${flow.spoor}', verwacht 'bronhouder'`
    );
  }
  // ITEM-0087: informerende situaties (holle pass) hebben géén
  // bronhouderRaadpleging. `informerend:true` op de flow-definitie markeert
  // dit expliciet zodat een ontbrekende `bronhouderRaadpleging` niet stil
  // wordt geaccepteerd als bug maar bewust als holle pass.
  //
  // ITEM-0156 C3 — nieuw pad: multi-trigger flows dragen `bronhouderRaadpleging`
  // PER TRIGGER-ENTRY (i.p.v. flow-level). De check accepteert de flow als
  // óf flow-level BR aanwezig is, óf elke trigger-entry een BR heeft, óf
  // informerend.
  const alleTriggersHebbenEigenBr = Array.isArray(flow.triggers)
    && flow.triggers.length > 0
    && flow.triggers.every((e) => e && e.bronhouderRaadpleging != null);
  if (!flow.bronhouderRaadpleging && !flow.informerend && !alleTriggersHebbenEigenBr) {
    throw new Error(`voerBronhouderRunUit: flow '${flow.id}' mist bronhouderRaadpleging`);
  }
  if (!agb || typeof agb !== 'string') {
    throw new Error('voerBronhouderRunUit: agb (string) verplicht');
  }

  // ITEM-0156 — multi-trigger pad. Wanneer meer dan één trigger-entry
  // bestaat, doorlopen we ELKE entry als aparte bronhouder-run met eigen
  // BR-raadpleging + eigen stap3-record. Het samengestelde eindrecord
  // (met `runs[]`) draagt het worst-case eindoordeel.
  if (Array.isArray(flow.triggers) && flow.triggers.length > 1) {
    return await _voerMultiTriggerRunUit(flow, agb, ctx, t0, tijdvensterMs);
  }

  const triggerEntry = flow.triggers?.[0];
  const verwachteTrigger = triggerEntry?.trigger;
  const verwachtRecordPrefix = triggerEntry?.recordIdPrefix;

  const record = {
    flowId:         flow.id,
    spoor:          'bronhouder',
    agb,
    startedAt:      new Date().toISOString(),
    tijdvensterMs,
    verwachteTrigger,
    verwachtRecordPrefix,
    stappen: [],
    eindoordeel: null,
    duurMs:      null,
  };

  // ─── Stap 1: notificatie-ontvangst ────────────────────────────────
  const stap1 = {
    nr:    1,
    naam:  'Notificatie-ontvangst',
    status: null,
  };
  const entry = await ctx.ontvanger.wachtOpBronhouderNotificatie(agb, tijdvensterMs, 25);
  if (!entry) {
    stap1.status = STAP_STATUS.NIET_ONTVANGEN;
    stap1.reden  = `Geen ${verwachteTrigger}-notificatie voor AGB ${agb} binnen ${tijdvensterMs} ms`;
    record.stappen.push(stap1);
    // Stap 2 + 3 overgeslagen bij niet-ontvangst.
    record.stappen.push({ nr: 2, naam: 'Raadpleging leverancier-LR', status: STAP_STATUS.OVERGESLAGEN });
    record.stappen.push({ nr: 3, naam: 'Response-toets',              status: STAP_STATUS.OVERGESLAGEN });
    record.eindoordeel = EINDOORDEEL.NIET_ONTVANGEN;
    record.duurMs = Date.now() - t0;
    return record;
  }

  stap1.status = STAP_STATUS.ONTVANGEN_GELDIG;
  stap1.ontvangenPayload = entry.payload;
  stap1.headers = entry.headers;
  // ITEM-0140 fase 3a — additief transparantie-blok voor de UI. Zet
  // discriminator + inbound-trace + opvangEndpoint op stap1 zodat het
  // ketentest-reis-detail-paneel via `_renderStapTransparantie` de
  // "Direct — geen PEP-tussenkomst"-tak kan renderen. Alle velden zijn
  // additief; bestaande stap1-consumenten (fixture-shape, notificatie-
  // toets) raken niet.
  Object.assign(stap1, _bronhouderOntvangstTransparantie(entry, ctx));
  record.stappen.push(stap1);

  // ─── Informerende flow (holle pass) ──────────────────────────────
  // Stap 2 + 3 overgeslagen; eindoordeel = GESLAAGD zolang notificatie
  // geldig is. Spec-anker: notificatie-MDs met "op de hoogte is van" (S8/S9
  // VERWIJDERDE_* eventtypes) + architectuurdoc §5.5.
  if (flow.informerend) {
    record.stappen.push({
      nr: 2, naam: 'Raadpleging leverancier-LR',
      status: STAP_STATUS.OVERGESLAGEN,
      reden: 'Informerende notificatie — geen vervolg-raadpleging vereist (spec: "op de hoogte is van")',
    });
    record.stappen.push({
      nr: 3, naam: 'Response-toets',
      status: STAP_STATUS.OVERGESLAGEN,
      reden: 'Informerende notificatie — geen response te toetsen',
    });
    record.eindoordeel = EINDOORDEEL.GESLAAGD;
    record.duurMs = Date.now() - t0;
    return record;
  }

  // ─── Data-chaining (generiek uit flow.bronhouderRaadpleging.dataChaining) ─
  // ITEM-0156 — bij een één-entry `triggers[]` met per-trigger BR (S7-VERZOEK
  // waar `andereAanbiederInSandbox=false`) lezen we de BR uit `triggerEntry`
  // in plaats van flow-level. Beide paden voeden dezelfde runner-code.
  const br = flow.bronhouderRaadpleging || triggerEntry?.bronhouderRaadpleging;
  let variables = null;
  if (br.dataChaining) {
    // Nieuwe, generieke path (ITEM-0087): flow-definitie declareert per
    // variabele bron + prefix.
    const chained = chainVariabelen(entry.payload, br.dataChaining);
    if (chained.error) {
      stap1.status = STAP_STATUS.ONTVANGEN_ONGELDIG;
      stap1.reden  = `Data-chaining mislukt — ${chained.error}`;
      record.stappen.push({ nr: 2, naam: 'Raadpleging leverancier-LR', status: STAP_STATUS.OVERGESLAGEN });
      record.stappen.push({ nr: 3, naam: 'Response-toets',              status: STAP_STATUS.OVERGESLAGEN });
      record.eindoordeel = EINDOORDEEL.AFGEKEURD;
      record.duurMs = Date.now() - t0;
      return record;
    }
    variables = chained.variables;
  } else {
    // LEGACY path (ITEM-0086 S7): hardcoded VerzoekAanbieder-chaining.
    //
    // ITEM-0121 — dit pad is sinds flow-s7.js zijn eigen `dataChaining`
    // heeft gekregen effectief dead code voor de bronhouder-flows in de
    // registry (alle flows hebben nu dataChaining). Het blijft staan als
    // vangnet voor externe flow-definities zonder dataChaining. De
    // aanbieder-afleiding is bewust gelijkgetrokken met de spec:
    // `ontvangerID` (raadplegende aanbieder) i.p.v. `afzenderID` (bronhouder).
    // Zie NIEUW_VERZOEKAANBIEDER_AANBIEDER.md ("Stel de notificatie op voor:
    // de aanbieder die geregistreerd is onder `aanbieder` in
    // `VerzoekAanbieder`" — dat is de ontvanger van de notificatie).
    const recordID = entry.payload?.subjectList?.[0]?.recordID;
    const verzoekAanbiederID = extraheerVerzoekAanbiederIdUitRecordId(recordID);
    const aanbieder = entry.payload?.ontvangerID;
    if (!verzoekAanbiederID || !aanbieder) {
      stap1.status = STAP_STATUS.ONTVANGEN_ONGELDIG;
      stap1.reden  = 'Data-chaining mislukt — verzoekAanbiederID of aanbieder ontbreekt in payload';
      record.stappen.push({ nr: 2, naam: 'Raadpleging leverancier-LR', status: STAP_STATUS.OVERGESLAGEN });
      record.stappen.push({ nr: 3, naam: 'Response-toets',              status: STAP_STATUS.OVERGESLAGEN });
      record.eindoordeel = EINDOORDEEL.AFGEKEURD;
      record.duurMs = Date.now() - t0;
      return record;
    }
    variables = { verzoekAanbiederID, aanbieder };
  }

  // ─── Stap 2: leverancier-LR raadpleging ──────────────────────────
  const stap2 = {
    nr:    2,
    naam:  `Raadpleging leverancier-LR (${br.queryId})`,
    status: null,
  };
  let leverancierEndpoint;
  let leverancierTokenEndpoint = null;
  try {
    const info = await haalLeverancierLrEndpoint(agb, ctx);
    leverancierEndpoint = info.uri;
    leverancierTokenEndpoint = info.tokenEndpointuri;
    stap2.leverancierEndpoint = leverancierEndpoint;
    stap2.gegevensdienstId    = info.gegevensdienstId;
  } catch (err) {
    // Zonder adresboek-lookup kunnen we geen keuze maken tussen PEP AAN/UIT
    // qua audience-bron; markeer stap2 als afgekeurd zonder viaPep-vlag.
    stap2.viaPep    = false;
    stap2.tokenMeta = null;
    stap2.status = STAP_STATUS.RAADPLEGING_MISLUKT;
    stap2.reden  = `Adresboek-lookup mislukt: ${err.message}`;
    record.stappen.push(stap2);
    record.stappen.push({ nr: 3, naam: 'Response-toets', status: STAP_STATUS.OVERGESLAGEN });
    record.eindoordeel = EINDOORDEEL.AFGEKEURD;
    record.duurMs = Date.now() - t0;
    return record;
  }

  // ITEM-0166 Fase B2 (AC E1/E2/E4) — PEP-schakelaar bepaalt de raadpleeg-
  // tak. Bij PEP AAN gaat de call via `http://pep:4004/lr/graphql` met een
  // Bearer-token (audience = resourceEndpointuri). Bij PEP UIT blijft het
  // huidige thin-slice sandbox-gedrag: directe call zonder token.
  //
  // ITEM-0137 fase 1 — transparantie: `viaPep` en `tokenMeta` staan
  // datagestuurd op stap2 zodat de UI-render-tak zich niet op spoortype
  // baseert. Bij PEP UIT is tokenMeta null; bij PEP AAN volledig gevuld.
  //
  // Discriminator-precedentie (van hoog naar laag):
  //   1. ctx.pepAan (expliciet boolean, tests + interne overrides)
  //   2. ctx.modusStore.getPepSwitch() (productie: server.js injecteert
  //      require('./modus-store'))
  //   3. default false (backward-compat voor tests zonder expliciete keuze)
  let pepAan = false;
  if (typeof ctx.pepAan === 'boolean') {
    pepAan = ctx.pepAan;
  } else if (ctx.modusStore && typeof ctx.modusStore.getPepSwitch === 'function') {
    pepAan = ctx.modusStore.getPepSwitch() === true;
  }

  let bearerToken = null;
  let targetUrl = leverancierEndpoint;
  if (pepAan) {
    if (!leverancierTokenEndpoint) {
      stap2.viaPep    = false;
      stap2.tokenMeta = null;
      stap2.status = STAP_STATUS.RAADPLEGING_MISLUKT;
      stap2.reden  = `PEP AAN maar adresboek-record '${stap2.gegevensdienstId}' mist tokenEndpointuri`;
      record.stappen.push(stap2);
      record.stappen.push({ nr: 3, naam: 'Response-toets', status: STAP_STATUS.OVERGESLAGEN });
      record.eindoordeel = EINDOORDEEL.AFGEKEURD;
      record.duurMs = Date.now() - t0;
      return record;
    }
    // ITEM-0184 — subject datagestuurd uit notificatie-`ontvangerIDType`/
    // `ontvangerID`. De ONTVANGER van de notificatie is de raadplegende
    // partij; zijn IDType bepaalt de OPA-rol (UZOVI → ZORGKANTOOR voor
    // LRA0001/0002; AGB → ZORGAANBIEDER voor LRA0003/0004). NIET de
    // afzender-AGB (`agb`) gebruiken — dat is de bronhouder-verzender en
    // levert een verkeerde rol op de ZK-raadpleeg-tak.
    let tokenSubject = null;
    try {
      const tokenResult = await _verkrijgLeverancierLrToken(
        leverancierTokenEndpoint,
        leverancierEndpoint,
        entry.payload?.ontvangerIDType,
        entry.payload?.ontvangerID,
        ctx,
      );
      bearerToken  = tokenResult.token;
      tokenSubject = tokenResult.subject;
    } catch (err) {
      stap2.viaPep    = true;
      stap2.tokenMeta = null;
      stap2.status = STAP_STATUS.RAADPLEGING_MISLUKT;
      stap2.reden  = `Token-aanvraag bij ${leverancierTokenEndpoint} mislukt: ${err.message}`;
      record.stappen.push(stap2);
      record.stappen.push({ nr: 3, naam: 'Response-toets', status: STAP_STATUS.OVERGESLAGEN });
      record.eindoordeel = EINDOORDEEL.AFGEKEURD;
      record.duurMs = Date.now() - t0;
      return record;
    }
    targetUrl = PEP_LR_ENTRYPOINT;
    stap2.viaPep    = true;
    stap2.tokenMeta = {
      endpoint: leverancierTokenEndpoint,
      audience: leverancierEndpoint,   // = resourceEndpointuri, spec-conform
      scope:    LR_SCOPE,
      // ITEM-0184 additief — observability van het afgeleide subject
      // (ITEM-0137-stijl transparantie). De UI en het testverslag kunnen
      // hierop rendereren om aan te tonen welke rol OPA aan de raadpleger
      // toekent.
      subject:  tokenSubject,
    };
  } else {
    // PEP UIT: directe call zonder token (thin-slice sandbox-gedrag).
    stap2.viaPep    = false;
    stap2.tokenMeta = null;
  }
  stap2.pepEntrypoint = pepAan ? PEP_LR_ENTRYPOINT : null;

  stap2.queryId       = br.queryId;
  stap2.operatienaam  = br.operatienaam;
  stap2.variables     = variables;
  stap2.queryTemplate = br.queryTemplate;

  // ITEM-0173 Fase 2c AC 2c.2 — `stap2.request` sub-object zodat de
  // referentie-master-detail-renderer (`renderRaadDetailPane` in losse-
  // situatie-testen.js r854) de query- en variabelen-secties correct kan
  // vullen via `req.query`/`req.variables`. Symmetrisch met de afnemer-
  // runner (`raadpleger.js` bouwt `stap.request = { query, variables, ... }`).
  // De bestaande flat-velden `stap2.queryTemplate`/`stap2.variables` blijven
  // staan voor backward-compat met bestaande consumers.
  //
  // ITEM-0211 A/B — verrijk `stap2.request` met de daadwerkelijk verzonden
  // HTTP-headers, de raw Bearer-token (bij PEP AAN) en de target-URL waar de
  // raadpleging naartoe ging. De losse-situatie-testen-uitklap ("Toon alle
  // informatie" op de bronhouder-stap 2) heeft deze velden nodig om de
  // leverancier te tonen wat er exact naar de LR is gestuurd. Additief:
  // bestaande consumers (renderRaadDetailPane, response-toets) raken niet.
  const _uitgaandeHeaders = { 'Content-Type': 'application/json' };
  if (bearerToken) _uitgaandeHeaders['Authorization'] = `Bearer ${bearerToken}`;
  stap2.request = {
    query:     br.queryTemplate,
    variables: variables,
    // ITEM-0211 A/B — additive; PEP UIT: geen Authorization, geen tokenBody.
    headers:   _uitgaandeHeaders,
    tokenBody: bearerToken || null,
    targetUrl,
  };

  const raadpleging = await roepLeverancierLrAan(targetUrl, br.queryTemplate, variables, ctx, bearerToken);
  stap2.httpStatus = raadpleging.httpStatus;
  stap2.responseBody = raadpleging.body;
  // ITEM-0173 Fase 2c AC 2c.1 — `stap2.response` sub-object zodat de
  // referentie-master-detail-renderer (`renderRaadDetailPane` r842-843) de
  // HTTP-status en response-data correct kan lezen. Symmetrisch met de
  // afnemer-runner (`raadpleger.js` `responseNaHttp` retourneert
  // `{ httpStatus, responseData: resp.data.data ?? null }`).
  //
  // `raadpleging.body` = `resp.data` uit `roepLeverancierLrAan` r288. De
  // referentie-mock `bouwLrResponse` retourneert `{ status:200, data:{ data:
  // { [veld]:[rec] } } }`, dus `raadpleging.body.data = { [veld]:[rec] }` —
  // exact het formaat dat `renderResponseSectie` verwacht als payload.
  stap2.response = {
    httpStatus:   raadpleging.httpStatus,
    responseData: (raadpleging.body && raadpleging.body.data != null)
                    ? raadpleging.body.data
                    : null,
  };
  if (raadpleging.error) stap2.error = raadpleging.error;

  if (!raadpleging.ok) {
    stap2.status = STAP_STATUS.RAADPLEGING_MISLUKT;
    stap2.reden  = raadpleging.error
      ? `HTTP-fout: ${raadpleging.error}`
      : `HTTP ${raadpleging.httpStatus}${raadpleging.body?.errors ? ' met GraphQL-errors' : ''}`;
    record.stappen.push(stap2);
    record.stappen.push({ nr: 3, naam: 'Response-toets', status: STAP_STATUS.OVERGESLAGEN });
    record.eindoordeel = EINDOORDEEL.AFGEKEURD;
    record.duurMs = Date.now() - t0;
    return record;
  }
  stap2.status = STAP_STATUS.RAADPLEGING_GESLAAGD;
  record.stappen.push(stap2);

  // ─── Stap 3: response-toets ──────────────────────────────────────
  const stap3 = {
    nr:    3,
    naam:  'Response-toets (spec-veldset + record-correlatie)',
    status: null,
  };

  // Twee toets-paden — nieuw generiek (S7-ZK, S8, S9) vs. legacy S7-ZA.
  // Selector: heeft de flow `dataChaining` (nieuw) of niet (legacy).
  let toets;
  if (br.dataChaining) {
    // Nieuw generiek pad: correlate on br.correlatieVars (of br.correlatieVar
    // als fallback), root-veld via camelCase van br.operatienaam.
    toets = toetsResponse(raadpleging.body, variables, {
      operatienaam:   br.operatienaam,
      correlatieVars: br.correlatieVars,
      correlatieVar:  br.correlatieVar,
      queryId:        br.queryId,
    });
  } else {
    // Legacy pad (ITEM-0086 S7): toetsResponse zonder opts.
    toets = toetsResponse(raadpleging.body, variables);
  }
  stap3.errors = toets.errors;
  stap3.record = toets.record;
  if (!toets.ok) {
    stap3.status = STAP_STATUS.RESPONSE_ONGELDIG;
    stap3.reden  = toets.errors.join('; ');
    record.stappen.push(stap3);
    record.eindoordeel = EINDOORDEEL.AFGEKEURD;
    record.duurMs = Date.now() - t0;
    return record;
  }
  stap3.status = STAP_STATUS.RESPONSE_GELDIG;

  // ─── ITEM-0147 Fase B — inhoudelijke regeltoetsing ────────────────
  // Nadat vorm + correlatie geslaagd zijn (`RESPONSE_GELDIG`), voert de
  // gedeelde spec-regelmotor de intra-record LRG-toetsing uit op het
  // gecorreleerde record. Uitkomsten worden ALTIJD volledig vastgelegd
  // (`stap3.regelToetsing`), inclusief 'conform' en 'niet-toetsbaar-op-
  // dit-antwoord' — de UI/rapport filtert op presentatie-laag, de data
  // is compleet voor ITEM-0148 (dekkingsoverzicht regels × reizen).
  //
  // AC 7  — regelToetsing op stap3-record.
  // AC 8  — minimaal één 'overtreden' → eindoordeel INHOUD_OVERTREDEN
  //         (blijft anders GESLAAGD; AFGEKEURD/NIET_ONTVANGEN paden
  //         raken NIET aan de motor).
  // AC 9  — regelToetsing NIET aanwezig bij informerend / stap
  //         overgeslagen / response_ongeldig; wordt afgedwongen doordat
  //         de motor UITSLUITEND in dit late pad wordt aangeroepen.
  // AC 13 — motor levert `uitleg` uit het JSON-artefact zonder eigen
  //         formulering; `regelToetsing` bevat dat veld één-op-één.
  try {
    const motor = require('./fixtures/spec-regelmotor');
    // ITEM-0178 Deel B — LRG0025 (verzoekdatum ≤ registratiedatum) heeft
    // geen eigen vaststellingMoment-veld op de klasse Verzoek. Als
    // benadering geeft de runner de server-datum op raadpleeg-moment
    // mee via `tabellen.serverDatum`. De motor-signature is ongewijzigd
    // (`tabellen` was al parameter 3). Registratiemoment ≈ raadpleeg-
    // moment — expliciete keuze, geen verborgen aanname (zie AC 12).
    const basisTabellen = motor.laadSpecRegeltabellen();
    const tabellen = Object.assign({}, basisTabellen, {
      serverDatum: new Date().toISOString().slice(0, 10),
    });
    stap3.regelToetsing = motor.toetsRecordInhoud(
      toets.record,
      br.operatienaam,
      tabellen,
    );
  } catch (err) {
    // De motor moet nooit gooien; als het toch gebeurt (bv. corrupt
    // JSON-artefact of ontbrekende file) noteren we de fout op het
    // stap-record en laten het eindoordeel GESLAAGD (geen automatische
    // afkeuring op een tooling-defect).
    stap3.regelToetsing = {
      klassenaam: br.operatienaam,
      getoetst:   [],
      motorFout:  err && err.message ? err.message : String(err),
    };
  }
  record.stappen.push(stap3);

  const overtredingen = Array.isArray(stap3.regelToetsing.getoetst)
    ? stap3.regelToetsing.getoetst.filter(g => g && g.uitkomst === 'overtreden')
    : [];
  if (overtredingen.length > 0) {
    record.eindoordeel = EINDOORDEEL.INHOUD_OVERTREDEN;
  } else {
    record.eindoordeel = EINDOORDEEL.GESLAAGD;
  }
  record.duurMs = Date.now() - t0;
  return record;
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0156 — Multi-trigger bronhouder-run
// ───────────────────────────────────────────────────────────────────
// Wordt uitsluitend gebruikt voor flows met meer dan één trigger-entry
// (op dit moment: S7-VERZOEK met `andereAanbiederInSandbox=true`). Voor
// ELKE trigger draaien we een aparte single-trigger run — de per-trigger
// `bronhouderRaadpleging` wordt gemapt op flow-level zodat de bestaande
// runner-logica ongewijzigd blijft. De runs worden verzameld in
// `record.runs[]` (per trigger) en er wordt een overkoepelend eindoordeel
// berekend (worst-case). Stap-records blijven onaangetast op de sub-run.
//
// Regeltoetsing (ITEM-0147) blijft per run gescheiden: elke run krijgt
// zijn eigen `stap3.regelToetsing` op de klasse van de bijbehorende
// bronhouder-raadpleging (Verzoek resp. VerzoekAanbieder). AC-5b.
// ═══════════════════════════════════════════════════════════════════
async function _voerMultiTriggerRunUit(flow, agb, ctx, t0, tijdvensterMs) {
  const runs = [];
  for (const entry of flow.triggers) {
    // Map de per-trigger-entry naar een "tijdelijk" flow-object dat de
    // bestaande single-trigger runner-code kan verwerken. We kopiëren alles
    // behalve `triggers[]` (vervangen door de enkele entry) en zetten
    // `bronhouderRaadpleging` op flow-niveau voor deze sub-run.
    const subFlow = {
      ...flow,
      triggers: [entry],
      bronhouderRaadpleging: entry.bronhouderRaadpleging || null,
    };
    // Recursief aanroepen: nu heeft de sub-flow triggers.length===1 en
    // valt de runner in het bestaande single-trigger pad.
    // eslint-disable-next-line no-await-in-loop
    const subRecord = await voerBronhouderRunUit(subFlow, agb, ctx);
    runs.push({
      trigger:        entry.trigger,
      recordIdPrefix: entry.recordIdPrefix,
      eindoordeel:    subRecord.eindoordeel,
      stappen:        subRecord.stappen,
      duurMs:         subRecord.duurMs,
    });
  }

  // Overkoepelend eindoordeel = worst-case:
  //   NIET_ONTVANGEN   > INHOUD_OVERTREDEN > AFGEKEURD > GESLAAGD
  // NIET_ONTVANGEN wint want een gemiste notificatie is fataler dan een
  // inhoudelijke overtreding op de andere run.
  const oordelen = runs.map((r) => r.eindoordeel);
  let eindoordeel = EINDOORDEEL.GESLAAGD;
  if (oordelen.includes(EINDOORDEEL.NIET_ONTVANGEN)) {
    eindoordeel = EINDOORDEEL.NIET_ONTVANGEN;
  } else if (oordelen.includes(EINDOORDEEL.INHOUD_OVERTREDEN)) {
    eindoordeel = EINDOORDEEL.INHOUD_OVERTREDEN;
  } else if (oordelen.includes(EINDOORDEEL.AFGEKEURD)) {
    eindoordeel = EINDOORDEEL.AFGEKEURD;
  }

  return {
    flowId:      flow.id,
    spoor:       'bronhouder',
    agb,
    startedAt:   new Date(t0).toISOString(),
    tijdvensterMs,
    // Multi-trigger records dragen `runs[]` in plaats van het enkele
    // `stappen[]`-pad. Consumers die op `stappen[]` rekenen (bijv.
    // deelstap-render in ketentest-reis.js) moeten `runs[]` ook kunnen
    // renderen — of ze bekijken de eerste run als representant.
    runs,
    // Backward-compat: som van alle stappen achter elkaar, zodat oude
    // renderers/rapport-lagen die alleen `stappen[]` lezen niet crashen.
    // De volgorde volgt de trigger-volgorde.
    stappen: runs.flatMap((r) => r.stappen || []),
    eindoordeel,
    duurMs: Date.now() - t0,
  };
}

module.exports = {
  voerBronhouderRunUit,
  extraheerVerzoekAanbiederIdUitRecordId,
  stripPrefixOfNull,
  chainVariabelen,
  operatienaamNaarVeld,
  haalLeverancierLrEndpoint,
  roepLeverancierLrAan,
  toetsResponse,
  _bronhouderOntvangstTransparantie,
  _voerMultiTriggerRunUit,
  _afleidTokenSubject,
  _verkrijgLeverancierLrToken,
  STAP_STATUS,
  EINDOORDEEL,
  DEFAULT_TIJDVENSTER_MS,
};
