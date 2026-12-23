// iWlz Developer Portaal — Express BFF
const express = require('express');
const path    = require('path');
const fetchClient   = require('./fetch-client');

// shared/codelijsten-loader bevindt zich op /app/shared in de container
// (volume-mount in docker-compose.yml). Vanuit src/server.js: ../shared.
const codelijsten = require('../shared/codelijsten-loader');

const app  = express();
const PORT = parseInt(process.env.PORT || '3010');

const NID_AUTH_URL  = process.env.NID_AUTH_URL  || 'http://auth-server:4002';
const PEP_URL       = process.env.PEP_URL       || 'http://pep:4004';
const ADRESBOEK_URL = process.env.ADRESBOEK_URL || 'http://adresboek:4000';
const BR_URL        = process.env.BR_URL        || 'http://bemiddelingsregister:3003';
const IR_URL        = process.env.IR_URL        || 'http://indicatieregister:4001';
const LR_URL        = process.env.LR_URL        || 'http://leveringsregister:3006';
const BR_INTERNAL_SECRET = process.env.BR_INTERNAL_SECRET || 'br_internal_secret_dev';
const IR_INTERNAL_SECRET = process.env.IR_INTERNAL_SECRET || 'ir_internal_secret_dev';
const LR_INTERNAL_SECRET = process.env.LR_INTERNAL_SECRET || 'lr_internal_secret_dev';

app.use(express.json());
// Express 5 laat req.body undefined zonder (JSON-)body; {} houdt het Express 4-gedrag vast.
app.use((req, _res, next) => { req.body ??= {}; next(); });
app.use(express.static(path.join(__dirname, '../public')));

// ── Health ──────────────────────────────────────────────────────────────────
app.get('/health', (req, res) =>
  res.json({ status: 'ok', service: 'developer-portaal', timestamp: new Date().toISOString() })
);

// ── Codelijsten — runtime ingelezen uit iwlz-specs/<productset>/codelijsten/ ─────────
// Bron: shared/codelijsten-loader.js. Optioneel: ?id=COD046 voor één lijst,
// ?productset=<naam> voor de lijsten van één register (zonder: LR, BR, IR).
app.get('/api/codelijsten', (req, res) => {
  try {
    const ps = req.query.productset;
    if (ps && !codelijsten.productsets().includes(ps)) {
      return res.status(400).json({ success: false, error: `Onbekende productset ${ps}; kies uit ${codelijsten.productsets().join(', ')}` });
    }
    if (req.query.id) {
      const list = codelijsten.get(req.query.id, ps);
      if (!list) return res.status(404).json({ success: false, error: `Codelijst ${req.query.id} niet gevonden` });
      return res.json({ success: true, data: list, meta: codelijsten.meta(req.query.id, ps) });
    }
    const all = codelijsten.all(ps);
    const meta = Object.fromEntries(Object.keys(all).map(k => [k, codelijsten.meta(k, ps)]));
    res.json({ success: true, data: all, meta });
  } catch (err) {
    console.error('[devportaal] /api/codelijsten:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Token: genereer een nID token — RFC0014 Client Credentials flow ─────────
//
// Conform RFC0014 §4.1 (autorisatieserver) + iWlz-adresboek-public schema.
//
// Body:
//   doelOrganisatieId    — CIZ | {uzovi 4 cijfers} | {agb 8 cijfers}
//                          Bepaalt het adresboek-entry en de scope (ontvanger)
//   functionaliteit      — REGISTER | NOTIFICATIE | MELDING
//   afzenderOrganisatieId — CIZ | {uzovi} | {agb}
//                          Wordt de sub in het token (wie vraagt aan)
//
// Flow:
//   1. Detecteer ID-type van doel en afzender op basis van waarde:
//        "CIZ"     → type CIZ   (literal)
//        4 cijfers → type uzovi
//        8 cijfers → type agbcode
//   2. Bepaal scope (RFC0014 §4.1.2):
//        REGISTER  + doel=CIZ    → registers/wlzindicatieregister/indicaties/indicatie:read
//        REGISTER  + doel=uzovi  → registers/wlzbemiddelingsregister/bemiddelingen/bemiddeling:read
//        NOTIFICATIE + doel=uzovi → organisaties/zorgkantoor/notificaties/notificatie:create
//        NOTIFICATIE + doel=agb   → organisaties/zorgaanbieder/notificaties/notificatie:create
//        MELDING   + doel=CIZ    → organisaties/indicatieorgaan/meldingen/melding:create
//        MELDING   + doel=uzovi  → organisaties/zorgkantoor/meldingen/melding:create
//        MELDING   + doel=agb    → organisaties/zorgaanbieder/meldingen/melding:create
//   3. Adresboek-lookup: GET /services/{doelOrganisatieId}_{functionaliteit}_TST
//        → tokenEndpointuri   (waar token aanvragen)
//        → resourceEndpointuri via eerste systeemrol die past bij functionaliteit
//          (= audience per RFC0014 §4.1.3: afgeschermde URL van de resource-server)
//   4. Bouw sub voor afzender:
//        type CIZ     → "CIZ"
//        type uzovi   → "uzovi:{afzenderOrganisatieId}"
//        type agbcode → "agbcode:{afzenderOrganisatieId}"
//   5. POST RFC0014 actor-request naar tokenEndpointuri:
//        { grant_type, scope, audience, access_token: { sub } }
//        met header x-client-id: "developer-portaal"
//        (auth-server authenticateClient() vereist client-identificatie)
//
// Omgeving: altijd TST (werkafspraak developer-portaal sandbox)
//
const {
  detecteerIdType,
  bepaalScope,
  bepaalSub,
  bepaalMockAudienceUrl,
  naarEchteAudience,
  generateTokenInternal,
  b3Headers,
} = require('./token-helper');
const { generateTraceId, isValidId } = require('./tracing');

// X-B3 doorgeven (RFC0022a): /api/token/genereer start per raadpleging een
// trace (of neemt een inkomende over) en geeft die terug in X-B3-TraceId; de
// GraphQL Playground stuurt hem mee bij /api/gql/uitvoer. Zo verschijnen
// adresboek-lookup, tokenaanvraag en PEP-call als één flow in de Live Inspector.
// Elke downstream-call krijgt een eigen span-ID (b3Headers in token-helper).
// Geen of ongeldig trace-ID: niets meesturen, de ontvanger start dan zelf een trace.
function b3Door(req) {
  return b3Headers(String(req.get('x-b3-traceid') || '').toLowerCase());
}

app.post('/api/token/genereer', async (req, res) => {
  // Eén trace voor adresboek-lookup en tokenaanvraag: een geldige inkomende
  // X-B3-TraceId, anders een nieuwe uit de OpenTelemetry SDK (RFC0022a §3.1.1).
  // De playground leest hem uit de response-header en stuurt hem mee naar
  // /api/gql/uitvoer, zodat de hele raadpleging één flow is.
  const inkomendeTrace = String(req.get('x-b3-traceid') || '').toLowerCase();
  const traceId = isValidId(inkomendeTrace, 32) ? inkomendeTrace : generateTraceId();
  res.set('X-B3-TraceId', traceId);
  const { doelOrganisatieId, functionaliteit, afzenderOrganisatieId, expires_in, useMock, useEcht } = req.body || {};

  if (!doelOrganisatieId || !functionaliteit || !afzenderOrganisatieId) {
    return res.status(400).json({
      error: 'doelOrganisatieId, functionaliteit en afzenderOrganisatieId zijn verplicht'
    });
  }

  // Stap 1: ID-type detectie
  const doelType      = detecteerIdType(doelOrganisatieId);
  const afzenderType  = detecteerIdType(afzenderOrganisatieId);

  if (!doelType) {
    return res.status(400).json({
      error: `doelOrganisatieId '${doelOrganisatieId}' niet herkend. Verwacht: CIZ, 4-cijferige uzovi of 8-cijferige agb-code.`
    });
  }
  if (!afzenderType) {
    return res.status(400).json({
      error: `afzenderOrganisatieId '${afzenderOrganisatieId}' niet herkend. Verwacht: CIZ, 4-cijferige uzovi of 8-cijferige agb-code.`
    });
  }

  // Stap 2: scope bepalen
  const scope = bepaalScope(doelType, functionaliteit);
  if (!scope) {
    return res.status(400).json({
      error: `Geen geldige scope voor combinatie doel-type '${doelType}' + functionaliteit '${functionaliteit}'.`
    });
  }

  // Stap 3: adresboek-lookup
  const gegevensdienstId = `${doelOrganisatieId.toUpperCase()}_${functionaliteit.toUpperCase()}_TST`;
  let service;
  try {
    const abResp = await fetchClient.get(
      `${ADRESBOEK_URL}/services/${encodeURIComponent(gegevensdienstId)}`,
      { headers: b3Headers(traceId) }
    );
    service = abResp.data;
  } catch (err) {
    const status = err.response?.status || 502;
    return res.status(status).json({
      error: `Adresboek-lookup mislukt voor '${gegevensdienstId}'`,
      detail: err.response?.data || err.message
    });
  }

  const tokenEndpointuri = service.tokenEndpoint?.tokenEndpointuri;

  // Audience = resourceEndpointuri van de eerste passende systeemrol
  // Voor NOTIFICATIE: beide rollen (NOTIFICATIE_INDICATIE / NOTIFICATIE_BEMIDDELING)
  // verwijzen naar hetzelfde endpoint — neem de eerste beschikbare.
  const func = functionaliteit.toUpperCase();
  const systeemrol = service.systeemrollen?.find(r =>
    r.systeemrolcode.toUpperCase().startsWith(func)
  );
  let audience = systeemrol?.resourceEndpoint?.resourceEndpointuri;

  // ITEM-0166 Fase B (AC B9) — mock-tak. Wanneer de playground `useMock=true`
  // meesturt en de functionaliteit een register-raadpleging is (functionaliteit
  // === 'REGISTER'), overriden we de audience naar de mock-resource-URL van
  // het register dat past bij het doelOrganisatieId-type. De tokenEndpointuri
  // blijft uit het sandbox-adresboek komen (auth-server ongewijzigd).
  //
  // De map-lookup zit in `bepaalMockAudienceUrl` (token-helper.js) zodat de
  // sleutel-casing (`detecteerIdType` retourneert lower-case `'uzovi'` en
  // `'agbcode'`) op één plek is vastgelegd en unit-testbaar is. Een eerdere
  // lokale MOCK_URLS-map gebruikte per abuis `'UZOVI'`/`'AGB'` en viel stil
  // terug op de sandbox-URL — zie ITEM-0166 test-verslag.
  if (useMock === true && func === 'REGISTER') {
    const mockAud = bepaalMockAudienceUrl(doelType);
    if (mockAud) audience = mockAud;
  }
  // Playground: echte registers (zie naarEchteAudience in token-helper.js).
  if (useEcht === true && useMock !== true && func === 'REGISTER') {
    audience = naarEchteAudience(audience, doelType);
  }

  if (!tokenEndpointuri || !audience) {
    return res.status(502).json({
      error: `Adresboek-entry '${gegevensdienstId}' is incompleet: tokenEndpoint of resourceEndpoint ontbreekt.`,
      gegevensdienstId
    });
  }

  // Stap 4: sub opbouwen
  const sub = bepaalSub(afzenderType, afzenderOrganisatieId);

  // Stap 5: RFC0014 actor-request
  // expires_in: optioneel — alleen meesturen als expliciet opgegeven door de playground
  const tokenBody = {
    grant_type:   'client_credentials',
    scope,
    audience,
    access_token: { sub },
    ...(expires_in ? { expires_in: parseInt(expires_in) } : {}),
  };

  try {
    const tokenResp = await fetchClient.post(tokenEndpointuri, tokenBody, {
      headers: {
        'Content-Type': 'application/json',
        'x-client-id':  'developer-portaal',
        ...b3Headers(traceId),
      }
    });

    res.json({
      ...tokenResp.data,
      _meta: {
        gegevensdienstId,
        tokenEndpoint: tokenEndpointuri,
        audience,
        scope,
        sub
      }
    });
  } catch (err) {
    const status = err.response?.status || 502;
    res.status(status).json({
      error: 'Token-aanvraag bij auth-server mislukt',
      detail: err.response?.data || err.message
    });
  }
});

// ── GraphQL proxy (stuurt door via PEP met meegegeven token) ────────────────
// Body: { token, register: 'br'|'ir'|'lr', query, variables, useMock? }
//
// ITEM-0070 fase B: optionele `useMock: true` schakelt naar de PEP mock-route
// `/{register}-mock/graphql` i.p.v. `/{register}/graphql`. De PEP doorloopt
// dan de volledige token+PDP+veldniveau-autorisatie-keten en forwardt na
// afloop naar de developer-portaal-mock (ITEM-0069 fixture-endpoint) i.p.v.
// het echte register. Zo krijgt de lean Playground in PEP-modus fixture-data
// mét spec-conforme keten. Zonder `useMock`: bestaand gedrag ongewijzigd.
const { bepaalPepEndpoint } = require('./gql-uitvoer');
app.post('/api/gql/uitvoer', async (req, res) => {
  const { token, register, query, variables, useMock } = req.body || {};
  if (!token || !register || !query)
    return res.status(400).json({ error: 'token, register en query zijn verplicht' });
  const endpoint = bepaalPepEndpoint(PEP_URL, register, useMock);
  try {
    const r = await fetchClient.post(endpoint, { query, variables }, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...b3Door(req) }
    });
    res.json(r.data);
  } catch (err) {
    const status = err.response?.status || 502;
    res.status(status).json(err.response?.data || { error: err.message });
  }
});

// ─── Inspector event collector + SSE stream ─────────────────────────────────

const INSPECTOR_SECRET = process.env.INSPECTOR_SECRET || 'inspector_secret_dev';

// In-memory ring buffer: laatste 200 events bewaren
const MAX_EVENTS = 200;
const inspectorEvents = [];

// SSE-clients (open verbindingen)
const sseClients = new Set();

// ── POST /api/inspector/event — ontvangt events van PEP, PDP, OPA, registers ──────
app.post('/api/inspector/event', (req, res) => {
  const secret = req.headers['x-inspector-secret'];
  if (secret !== INSPECTOR_SECRET) {
    return res.status(403).json({ error: 'Niet geautoriseerd' });
  }

  const event = req.body;
  if (!event || !event.traceId) {
    return res.status(400).json({ error: 'traceId verplicht' });
  }

  // Timestamp garanderen
  if (!event.timestamp) event.timestamp = new Date().toISOString();

  // Opslaan in ring buffer
  inspectorEvents.push(event);
  if (inspectorEvents.length > MAX_EVENTS) inspectorEvents.shift();

  // Broadcasten naar alle open SSE-clients
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  for (const client of sseClients) {
    try { client.write(payload); } catch { sseClients.delete(client); }
  }

  res.status(202).end();
});

// ── GET /api/inspector/events — alle opgeslagen events (voor initieel laden) ─
app.get('/api/inspector/events', (req, res) => {
  res.json(inspectorEvents);
});

// ── GET /api/inspector/stream — SSE live stream ──────────────────────────────
app.get('/api/inspector/stream', (req, res) => {
  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // nginx buffering uitschakelen
  res.flushHeaders();

  // Stuur heartbeat elke 20 seconden zodat de verbinding niet time-out gaat
  const heartbeat = setInterval(() => {
    try { res.write(': heartbeat\n\n'); } catch { clearInterval(heartbeat); }
  }, 20_000);

  sseClients.add(res);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

// ── DELETE /api/inspector/events — buffer leegmaken (dev-knop) ───────────────
app.delete('/api/inspector/events', (req, res) => {
  inspectorEvents.length = 0;
  res.json({ ok: true });
});
// ── Test Wizard routes ──────────────────────────────────────────────────────
const { scenarioRouter, reportRouter, testdataRouter } = require('./test-wizard/routes')({
  PEP_URL, ADRESBOEK_URL, NID_AUTH_URL,
  BR_URL, IR_URL, LR_URL,
  BR_INTERNAL_SECRET, IR_INTERNAL_SECRET, LR_INTERNAL_SECRET,
});
app.use('/api/test-scenarios', scenarioRouter);
app.use('/api/test-report', reportRouter);
app.use('/api/test-testdata', testdataRouter);

// ── Testdata laden / leegmaken (knop op "Aan de slag") ─────────────────────
// Zelfde SQL als scripts/seed-testdata.sh; zie src/testdata-beheer.js.
const testdataBeheer = require('./testdata-beheer').maakBeheer();
// De ketentest-reis en de voorbeeldrun (Via PEP) raadplegen de echte
// registers (register-wereld.js). Zonder casuïstiek daarin geven alle
// raadplegingen 0 resultaten: weiger dan met een duidelijke melding.
// Met REGISTER_WERELD=mock (voorbeelddata) is er niets te controleren.
async function weigerZonderCasuistiek(res, extra = {}) {
  if (require('./register-wereld').registerWereld() === 'mock') return false;
  const { geladen, ontbreekt } = await testdataBeheer.casuistiekGeladen();
  if (geladen) return false;
  res.status(409).json({
    ...extra,
    code: 'TESTDATA_ONTBREEKT',
    error: 'Laad eerst de testdata: de casuïstiek ontbreekt in ' + ontbreekt.join(', ') +
      '. Klik op Aan de slag → Testdata laden (of draai scripts/seed-testdata.sh).',
  });
  return true;
}

app.get('/api/testdata/status', async (_req, res) => {
  res.json(await testdataBeheer.status());
});
for (const actie of ['laden', 'leegmaken']) {
  app.post(`/api/testdata/${actie}`, async (_req, res) => {
    try {
      const uitkomst = await testdataBeheer[actie]();
      res.status(uitkomst.ok ? 200 : 500).json({ ...uitkomst, ...(await testdataBeheer.status()) });
    } catch (err) {
      res.status(err.status || 500).json({ ok: false, fout: err.message });
    }
  });
}

// ── Lean-mock GraphQL (POST /mock/:register/graphql — geen auth) ────────────
// Spec-conforme in-memory mock voor BR / IR / LR uit vendor-SDL's in
// mock-schemas/. Alleen voor de lean GraphQL Playground modus "Direct".
// Documentatie: services/developer-portaal/mock-schemas/README.md.
require('./mock-graphql').mount(app);

// ── Mock-adresboek (GET /mock/adresboek/services — geen auth, ITEM-0071) ────
// Levert een adresboek-compatible dienstenlijst met drie REGISTER-entries
// (BR, IR, LR) waarvan `authorizationEndpoint.authorizationEndpointuri` wijst
// naar de mock-GraphQL-endpoints van dit portaal en `tokenEndpoint.
// tokenEndpointuri` naar de echte auth-server. Bedoeld voor de OPA/PIP
// cross-register-lookup in mock-modus: helpers.rego bouwt de URL als
// `sprintf("%s/services", [_adresboek_url])`. De PEP zet _adresboek_url bij
// de `/-mock`-routes op `http://developer-portaal:3010/mock/adresboek` via
// `input.context.pip_adresboek_url`, waarna dit endpoint bereikt wordt.
// Documentatie en unit-tests: mock-adresboek.js + mock-adresboek.test.js.
require('./mock-adresboek').mount(app);

// ── Bronhouder spelen (vervangt CIZ- en zorgkantoor-portaal) ───────────────
// Wijzigingen als CIZ of zorgkantoor via de interne endpoints van IR/BR;
// de registers sturen zelf de notificaties. Zie src/bronhouder-spelen.js.
require('./bronhouder-spelen').mount(app);
require('./sandbox-partij-ontvanger').mount(app);

// ── Voorbeelddata-fixtures (GET /api/voorbeelddata — geen auth) ─────────────
// Serveert de lean-mock-fixture-set (ITEM-0069) als één JSON-object voor
// de Voorbeelddata-pagina. Read-only. Interne hulp-velden (`_client`,
// `_naam`) worden uit de dump gefilterd zodat het contract compact blijft.
app.get('/api/voorbeelddata', (_req, res) => {
  const { registry, ir, br, lr } = require('./fixtures');
  // ITEM-0149 fase A AC-A8 — casuïstiek-array (30 entries) meesturen.
  // Elke element bevat code/casuslijn/hoofdstuk/titel/omschrijving/reisType
  // + cliënt-snapshot ({naam, bsn}) uit clientVoorCasus. Interne velden
  // (clientNr) worden niet gepubliceerd.
  const { CASUISTIEK } = require('./fixtures/casuistiek');
  const casuistiek = CASUISTIEK.map((c) => {
    const client = registry.clientVoorCasus(c.code);
    return {
      code:         c.code,
      casuslijn:    c.casuslijn,
      hoofdstuk:    c.hoofdstuk,
      titel:        c.titel,
      omschrijving: c.omschrijving,
      reisType:     c.reisType,
      aanbieders:   c.aanbieders.slice(),
      client:       { naam: client.naam, bsn: client.bsn },
    };
  });
  const stripInternals = (obj) => {
    if (Array.isArray(obj)) return obj.map(stripInternals);
    if (obj && typeof obj === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(obj)) {
        if (k.startsWith('_')) continue;
        out[k] = stripInternals(v);
      }
      return out;
    }
    return obj;
  };
  res.json({
    registry: {
      clienten:    registry.CLIENTEN,
      aanbieders:  registry.AANBIEDERS,
      regios:      registry.REGIOS,
      casus:       registry.CASUS_LIJST,
      casusClient: registry.CASUS_CLIENT,
      casuistiek,
    },
    ir: { records: stripInternals(ir.records) },
    br: {
      clients:                stripInternals(br.clients),
      bemiddelingen:          stripInternals(br.bemiddelingen),
      bemiddelingspecificaties: stripInternals(br.bemiddelingspecificaties),
      regiehouders:           stripInternals(br.regiehouders),
    },
    lr: {
      clients:            stripInternals(lr.clients),
      leveringen:         stripInternals(lr.leveringen),
      leveringperiodes:   stripInternals(lr.leveringperiodes),
      behandelingperiodes: stripInternals(lr.behandelingperiodes),
      uitstelperiodes:    stripInternals(lr.uitstelperiodes),
      verzoeken:          stripInternals(lr.verzoeken),
      verzoekAanbieders:  stripInternals(lr.verzoekAanbieders),
      // ITEM-0203 AC-1 — `lr.afstels` additief meesturen zodat de casus↔
      // situatie-kiezer op de losse-situatie-testen-pagina S9-AFSTEL-*
      // datagestuurd enabled/disabled kan maken (analoog aan de andere
      // LR-collecties). Bestaande consumers (lean-gql-playground,
      // test-adresboek, aan-de-slag, voorbeelddata) lezen `afstels` niet;
      // de toevoeging is puur additief.
      afstels:            stripInternals(lr.afstels),
    },
  });
});

// ── Conformiteits-checker: list-endpoint (GET /api/conformiteit/tests) ─────
// ITEM-0074 Fase A. Dunne wrapper om conformiteits-checker/registry.getAll().
// De launcher-UI (conformiteit-launcher) haalt zo dynamisch de beschikbare
// CT-tests op zonder scenario-namen in de front-end te hardcoderen.
//
// Bewuste strip: `fn` (async function, niet serialiseerbaar en niet relevant
// voor de UI). Toegevoegd: `fixtureRef: null` — CT-tests gebruiken geen
// fixture uit `fixtures/registry.js` (in tegenstelling tot flows).
app.get('/api/conformiteit/tests', (req, res) => {
  try {
    const registry = require('./conformiteits-checker/registry');
    const { registreerAlle } = require('./conformiteits-checker/tests');
    registreerAlle(); // idempotent (module-scoped vlag in tests/index.js)
    const alles = registry.getAll().map((t) => ({
      ctId:          t.ctId,
      titel:         t.titel,
      specRef:       t.specRef,
      richting:      t.richting,
      lrAfhankelijk: t.lrAfhankelijk,
      ecModi:        [...t.ecModi],
      fixtureRef:    null,
    }));
    res.json(alles);
  } catch (err) {
    console.error('[devportaal] /api/conformiteit/tests:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Flow-test-engine: list-endpoint (GET /api/flowtest/flows) ──────────────
// ITEM-0074 Fase A. Dunne wrapper om flow-test-engine/registry.getAll().
//
// Bewuste strip: `verwachteRaadplegingen` (te uitgebreid voor een lijst;
// alleen `aantalRaadplegingen` gaat naar de client).
// Toegevoegd server-side: `aantalRaadplegingen` en `casusOmschrijving`
// (`clientVoorCasus(fixtureRef).naam` + `AANBIEDERS.find(a => a.agb ===
// virtueleZaAgb).naam` uit `src/fixtures/registry.js`).
app.get('/api/flowtest/flows', (req, res) => {
  try {
    const registry = require('./flow-test-engine/registry');
    const flowsIndex = require('./flow-test-engine/flows');
    const fixtures = require('./fixtures/registry');
    flowsIndex.registreerAlle(); // idempotent (registry.get(id) guard)

    // ITEM-0086 AC-6 — API-filter voor situatie-niveau LR-schakelaar.
    // Query-param `lrAan=true|false` (default `false`); situaties met
    // `lrAfhankelijk:true` op situatie-niveau (S7-S9) worden verborgen bij
    // LR-uit. Voor STAP-niveau LR-conditionaliteit (S4) blijft de situatie
    // zichtbaar; alleen de LR-stap wordt door de runner overgeslagen.
    // De client-side filter (conformiteit-launcher.js) is de tweede
    // defensielaag (API-filter + UI-filter conform AC-6).
    const lrAan = req.query.lrAan === 'true';

    const alles = registry.getAll()
      .filter((f) => lrAan || !f.lrAfhankelijk)
      .map((f) => {
      let casusOmschrijving = '';
      // ITEM-0152 fase B — casus prominent per situatie (AC 9 + AC 11).
      // Naast de bestaande `casusOmschrijving` (backward-compat) leveren we
      // drie los-getypeerde velden zodat de front-end ze zichtbaar
      // structureert: `casusCode` = de casus-code (bv. "01A"),
      // `casusClientNaam` = de naam van de cliënt uit
      // `fixtures.clientVoorCasus(fixtureRef).naam`, `casusAanbiedernaam`
      // = de naam van de virtuele aanbieder (of `AGB ${agb}` als fallback).
      let casusCode = f.fixtureRef || '';
      let casusClientNaam = '';
      let casusAanbiedernaam = '';
      try {
        const client = fixtures.clientVoorCasus(f.fixtureRef);
        const aanbieder = fixtures.AANBIEDERS.find((a) => a.agb === f.virtueleZaAgb);
        const aanbNaam = aanbieder ? aanbieder.naam : `AGB ${f.virtueleZaAgb}`;
        casusOmschrijving = `${client.naam} — ${aanbNaam}`;
        casusClientNaam = client.naam;
        casusAanbiedernaam = aanbNaam;
      } catch (e) {
        // Onbekende fixtureRef mag de list-respons niet blokkeren;
        // toon een leesbare fallback zodat de UI blijft werken.
        casusOmschrijving = `Onbekende casus ${f.fixtureRef}`;
        casusClientNaam = '';
        casusAanbiedernaam = f.virtueleZaAgb ? `AGB ${f.virtueleZaAgb}` : '';
      }
      // ITEM-0082 — multi-trigger flow (Laag-2-bedrijfssituatie) heeft
      // `f.triggers[]` en een lege `verwachteRaadplegingen`. Tel dan de som
      // over alle trigger-entries; anders behoud enkelvoudig gedrag.
      const aantalRaadplegingen = Array.isArray(f.triggers) && f.triggers.length > 0
        ? f.triggers.reduce((n, e) => n + (e.verwachteRaadplegingen?.length || 0), 0)
        : f.verwachteRaadplegingen.length;
      return {
        id:                    f.id,
        beschrijving:          f.beschrijving,
        trigger:               f.trigger,
        triggers:              Array.isArray(f.triggers)
                                 ? f.triggers.map(e => ({ trigger: e.trigger, recordIdPrefix: e.recordIdPrefix }))
                                 : null,
        fixtureRef:            f.fixtureRef,
        lrAfhankelijk:         f.lrAfhankelijk,
        aantalRaadplegingen,
        virtueleZaAgb:         f.virtueleZaAgb,
        casusOmschrijving,
        // ITEM-0152 fase B AC 11 — casus prominent per situatie:
        casusCode,
        casusClientNaam,
        casusAanbiedernaam,
        tijdvensterMs:         f.tijdvensterMs,
        // ITEM-0083 (Optie A) — interne bouwstenen krijgen `intern: true`.
        // De launcher-JS filtert user-facing lijsten op `!f.intern` (Zone 1
        // Praktijksituaties, Zone 2 opvang-select). Atomen (FLOW-ZA-01/02/03)
        // blijven adresseerbaar via de API zelf; alleen niet los kiesbaar.
        intern:                !!f.intern,
        // ITEM-0086 — `spoor` markeert richting-A (afnemer) vs richting-B
        // (bronhouder). De launcher-UI schakelt op basis hiervan tussen
        // de opvang-run (afnemer) en de luister-sessie (bronhouder).
        spoor:                 f.spoor || 'afnemer',
        // ITEM-0087 — `informerend` markeert een bronhouder-flow zonder
        // vervolg-raadpleging (holle pass). UI toont deze als één-staps in
        // plaats van driedelige toets.
        informerend:           !!f.informerend,
      };
    });
    res.json(alles);
  } catch (err) {
    console.error('[devportaal] /api/flowtest/flows:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Conformiteits-checker (POST /api/conformiteit/run — ITEM-0072) ─────────
// AC-15: delegeert aan dezelfde runner-kern als de CLI. Body-parameters
// (optioneel): { mode, lrAan, filter: { richting?, ctId? } }.
// Response: { success, resultaten, samenvatting }.
//
// Test-registraties worden bij eerste aanroep idempotent geladen (het
// duplicaat-guard in registry.js voorkomt dubbele registratie bij
// herhaalde require).
app.post('/api/conformiteit/run', async (req, res) => {
  try {
    const { runAll } = require('./conformiteits-checker/runner');
    const { samenvat } = require('./conformiteits-checker/reporter');
    const { registreerAlle } = require('./conformiteits-checker/tests');
    registreerAlle();

    const body = req.body || {};
    const opts = {
      mode:              body.mode || 'echt',
      lrAan:             typeof body.lrAan === 'boolean' ? body.lrAan : undefined,
      filter:            body.filter || {},
      leverancierConfig: body.leverancierConfig || undefined,
      // Server-side default: het portaal zit binnen het Docker-netwerk,
      // dus interne hostnames werken; buiten Docker override via env.
      devPortalUrl:      process.env.DEV_PORTAL_URL || `http://localhost:${PORT}`,
    };

    const resultaten = await runAll(opts);
    const samenvatting = samenvat(resultaten);
    res.json({
      success: samenvatting.gefaald === 0,
      resultaten,
      samenvatting,
    });
  } catch (err) {
    console.error('[devportaal] /api/conformiteit/run:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── ITEM-0209 · Casus-parametrisatie voor flow-runs ─────────────────────
// De losse-situatie-testen-UI stuurt bij elke run de gekozen casus mee
// (`fixtureRef`) én de casus-AGB (`virtueleZaAgb`). Zonder deze override
// gebruiken de S-flows hun default (`01A`/`09090001`), waardoor de gekozen
// casus alleen in de UI-rolbalk zichtbaar was en niet in de daadwerkelijke
// run — dat is de bug uit ITEM-0209.
//
// De helper zelf leeft in `flow-test-engine/geparametriseerde-flow-bouwer.js`
// (dev-iteratie 2, ITEM-0209): uitgefactoreerd voor testbaarheid + expliciete
// vooraf-validatie van `fixtureRef` tegen `fixtures/registry.js CASUS_LIJST`
// (AC-6: HTTP 400 i.p.v. 500 bij onbekende casus). Retourneert `{ flow, error }`
// waarbij `error` een object is met `{ status, message }` voor de HTTP-respons.
//
// Backward-compat: als `body` geen `fixtureRef` én geen `virtueleZaAgb`
// bevat, blijft de bestaande `registry.get(flowId)` het uitgangspunt. Zo
// blijven directe API-consumenten (CLI, curl) zonder wijziging werken.
const { bouwGeparametriseerdeFlow } = require('./flow-test-engine/geparametriseerde-flow-bouwer');

// ── Flow-test-engine (ITEM-0073) ─────────────────────────────────────────
// Mount de virtuele-ZA notificatie-ontvanger op /api/flowtest/ontvang-notificatie.
// Registreer alle referentie-flows (idempotent) én expose een HTTP-endpoint
// om een flow-run vanuit een externe caller (curl, UI, test-scripts) te
// starten. In het opgestarte proces wordt de registry alleen gevuld; de
// runner leest hem bij elke aanroep opnieuw.
try {
  const notificatieOntvanger = require('./flow-test-engine/notificatie-ontvanger');
  notificatieOntvanger.mount(app);
} catch (err) {
  console.error('[devportaal] flow-test-engine notificatie-ontvanger mount:', err.message);
}

// ── Bronhouder-spoor ontvanger (ITEM-0086 Fase A) ────────────────────────
// Mount POST /api/bronhouder/ontvang-notificatie. Ontvangt notificaties
// van de leverancier (spoor='bronhouder', richting B). Functioneel
// GESCHEIDEN van /api/flowtest/ontvang-notificatie (richting A: sandbox
// stuurt naar virtuele-ZA). Zie bronhouder-ontvanger.js voor onderscheid.
try {
  const bronhouderOntvanger = require('./bronhouder-ontvanger');
  bronhouderOntvanger.mount(app);
} catch (err) {
  console.error('[devportaal] bronhouder-ontvanger mount:', err.message);
}

// ── Download-test-adresboek (ITEM-0086 Fase E) ───────────────────────────
// Mount GET /api/test-adresboek. Server-side generatie van een gecureerde
// adresboek-kopie in het exact `iwlz_services.json`-format met host-
// bereikbare URLs (op basis van req.headers.host). Geen interne Docker-
// namen. Bedoeld als downloadbaar bestand voor de leverancier zodat hij
// zijn lokale adresboek direct kan invullen tegen de sandbox.
try {
  const testAdresboek = require('./test-adresboek');
  testAdresboek.mount(app);
} catch (err) {
  console.error('[devportaal] test-adresboek mount:', err.message);
}

// ── ITEM-0077 Fase 2 — Opvang-ontvanger ────────────────────────────
// Mount POST /api/opvang/ontvang-request. Ontvangt fire-and-forget capture-
// POSTs van PEP `/br-opvang/graphql` en slaat ze op in een AGB-gekeyde
// FIFO-buffer. De opvang-runner (Fase 4) leest via `wachtOpOpvang`.
try {
  const opvangOntvanger = require('./flow-test-engine/opvang-ontvanger');
  opvangOntvanger.mount(app);
} catch (err) {
  console.error('[devportaal] flow-test-engine opvang-ontvanger mount:', err.message);
}

// ── ITEM-0077 Fase 4 — Opvang-run endpoint ─────────────────────────
// Start een opvang-run voor een externe leverancier. Body: { agb, flowId }.
// Retourneert het flow-record met per-stap statussen (ontvangen_geldig /
// ontvangen_ongeldig / niet_ontvangen). Zelfde JSON-vorm als
// /api/flowtest/run zodat de launcher-UI de resultaten via de bestaande
// ITEM-0076-stap-inspectie kan renderen (Fase 6 verandert alleen de framing).
app.post('/api/opvang/run', async (req, res) => {
  try {
    const flowsIndex   = require('./flow-test-engine/flows');
    const { bouwContext } = require('./flow-test-engine/context');
    const { voerOpvangRunUit } = require('./flow-test-engine/opvang-runner');
    const modusSchakelaar = require('./modus-schakelaar');
    flowsIndex.registreerAlle();

    const body = req.body || {};
    const agb    = body.agb;
    const flowId = body.flowId;
    if (!agb || typeof agb !== 'string') {
      return res.status(400).json({ error: '`agb` (string) verplicht in body' });
    }
    if (!flowId || typeof flowId !== 'string') {
      return res.status(400).json({ error: '`flowId` (string) verplicht in body' });
    }
    // ITEM-0209 — casus-override via body.fixtureRef + body.virtueleZaAgb.
    const { flow, error: flowErr } = bouwGeparametriseerdeFlow(flowId, body);
    if (flowErr) return res.status(flowErr.status).json({ error: flowErr.message });

    const agbMelding = require('./register-wereld').controleerCasusAgb(agb, flow.virtueleZaAgb);
    if (agbMelding) return res.status(400).json({ code: 'AGB_NIET_VAN_CASUS', error: agbMelding });
    if (await weigerZonderCasuistiek(res)) return;

    // ITEM-0094 AC-4 — Zone-2 opvang: schakel {AGB}_NOTIFICATIE_TST naar
    // de EXTERN-ontvanger uit de mode-store. Als de AGB niet is geonboard
    // (mode-store leeg voor deze AGB) → HTTP 400 met leesbare melding.
    try {
      await modusSchakelaar.schakelNaarExtern(agb, { adresboekUrl: ADRESBOEK_URL });
    } catch (err) {
      if (err.code === 'AGB_NIET_GEONBOARD') {
        return res.status(400).json({ error: err.message });
      }
      console.error('[devportaal] /api/opvang/run schakelaar-fout:', err.message);
      return res.status(502).json({ error: `adresboek-schakelaar mislukt: ${err.message}` });
    }
    // ITEM-0078 Fase E — notificatieModus schakelaar.
    // 'via-pep' (default): trigger via de complete auth-keten (adresboek →
    //   token → PEP `/notificatie`) conform triggerEchtEnd2End.
    // 'direct'          : trigger rechtstreeks naar het leverancier-endpoint
    //   zonder token/PEP (test-modus). Adresboek-lookup blijft nodig om het
    //   endpoint per leverancier te bepalen; Authorization-header ontbreekt.
    const notificatieModus =
      body.notificatieModus === 'direct' ? 'direct' : 'via-pep';

    const ctx = bouwContext({
      mode:  'echt',
      lrAan: false,
      pepMockBaseUrl: process.env.PEP_URL || 'http://pep:4004',
      authServerUrl:  process.env.NID_AUTH_URL || 'http://auth-server:4002',
      adresboekUrl:   process.env.ADRESBOEK_URL || 'http://adresboek:4000',
      devPortalUrl:   process.env.DEV_PORTAL_URL || `http://developer-portaal:${PORT}`,
    });
    // notificatieModus is een sandbox-extensie op ctx (niet in bouwContext-
    // signature) — plain-JS-object toestaat directe assignment. Trigger-
    // dispatcher leest `ctx.notificatieModus` en dispatcht.
    ctx.notificatieModus = notificatieModus;

    const record = await voerOpvangRunUit(flow, agb, ctx);
    record.notificatieModus = notificatieModus;   // rapport transparant
    return res.json(record);
  } catch (err) {
    console.error('[devportaal] /api/opvang/run:', err);
    return res.status(500).json({ error: err.message });
  }
});

// ── Bronhouder-runner (ITEM-0086 Fase C) ─────────────────────────────
// Start een luister-sessie voor het bronhouder-spoor (S7). Body:
// { agb, flowId }. De runner wacht op een geldige notificatie voor de
// opgegeven AGB, haalt het leverancier-LR-endpoint uit het adresboek
// (`{AGB}_REGISTER_TST`), stuurt QLR-0002-ZA en toetst de response.
// Retourneert een driedelig record (notificatie / raadpleging / response).
app.post('/api/bronhouder/run', async (req, res) => {
  try {
    const flowsIndex   = require('./flow-test-engine/flows');
    const ontvanger    = require('./bronhouder-ontvanger');
    const { voerBronhouderRunUit } = require('./bronhouder-runner');
    const modusSchakelaar = require('./modus-schakelaar');
    flowsIndex.registreerAlle();

    const body = req.body || {};
    const agb    = body.agb;
    const flowId = body.flowId;
    if (!agb || typeof agb !== 'string') {
      return res.status(400).json({ error: '`agb` (string) verplicht in body' });
    }
    if (!flowId || typeof flowId !== 'string') {
      return res.status(400).json({ error: '`flowId` (string) verplicht in body' });
    }
    // ITEM-0209 — casus-override via body.fixtureRef + body.virtueleZaAgb.
    const { flow, error: flowErr } = bouwGeparametriseerdeFlow(flowId, body);
    if (flowErr) return res.status(flowErr.status).json({ error: flowErr.message });
    if (flow.spoor !== 'bronhouder') {
      return res.status(400).json({
        error: `Flow '${flowId}' heeft spoor='${flow.spoor}'. Bronhouder-run vereist ` +
               `spoor='bronhouder' (S7-S9). Voor afnemer-flows: gebruik /api/opvang/run.`,
      });
    }

    const tijdvensterMs = typeof body.tijdvensterMs === 'number' && body.tijdvensterMs > 0
      ? body.tijdvensterMs
      : flow.tijdvensterMs;

    // ITEM-0094 AC-5 — Zone-2 bronhouder: schakel {AGB}_REGISTER_TST naar
    // de EXTERN-register-endpoint uit de mode-store (no-op als niet gezet).
    try {
      await modusSchakelaar.schakelRegisterNaarExtern(agb, { adresboekUrl: ADRESBOEK_URL });
    } catch (err) {
      console.error('[devportaal] /api/bronhouder/run schakelaar-fout:', err.message);
      return res.status(502).json({ error: `adresboek-schakelaar mislukt: ${err.message}` });
    }

    // ITEM-0140 fase 3a — host-bereikbaar endpoint voor het transparantie-
    // paneel. De runner zet dit veld additief op stap1 (via
    // `_bronhouderOntvangstTransparantie`); het detail-paneel in de UI
    // toont "Leverancier stuurt naar: <endpoint>". Gebruikt de exacte
    // host waarop de client de sandbox bereikt (protocol + host uit de
    // inkomende request) zodat de leverancier een direct bruikbare URL
    // ziet, niet de interne Docker-hostname.
    const ontvangstEndpoint = `${req.protocol}://${req.get('host')}/api/bronhouder/ontvang-notificatie`;
    // ITEM-0166 Fase B2 — productie-injectie van modus-store zodat de
    // bronhouder-runner de PEP-schakelaar leest.
    const modusStore = require('./modus-store');
    const record = await voerBronhouderRunUit(flow, agb, {
      adresboekUrl:  ADRESBOEK_URL,
      ontvanger,
      tijdvensterMs,
      ontvangstEndpoint,
      modusStore,
    });
    return res.json(record);
  } catch (err) {
    console.error('[devportaal] /api/bronhouder/run:', err);
    return res.status(500).json({ error: err.message });
  }
});

// ── Bronhouder-luister-sessie (ITEM-0096) ────────────────────────────
// Aan/uit-schakelaar voor het bronhouder-spoor. Vervangt de vaste 15 s-
// wacht van `POST /api/bronhouder/run` door een door de user gestuurde
// start/stop-sessie. Endpoint-drieluik:
//   POST /api/bronhouder/luister/start   → wapen sessie voor AGB
//   GET  /api/bronhouder/luister/status  → poll; retourneert wachten,
//                                          nieuw driedelig resultaat,
//                                          verlopen, gestopt of 404
//   POST /api/bronhouder/luister/stop    → sessie handmatig sluiten
//
// `POST /api/bronhouder/run` blijft ongewijzigd beschikbaar (AC-8) voor
// backward-compat (directe API-consumenten, CLI, oude scripts).
// Zie bronhouder-luister-sessie.js voor de sessie-mechaniek.

app.post('/api/bronhouder/luister/start', async (req, res) => {
  try {
    const flowsIndex   = require('./flow-test-engine/flows');
    const ontvanger    = require('./bronhouder-ontvanger');
    const luister      = require('./bronhouder-luister-sessie');
    const modusSchakelaar = require('./modus-schakelaar');
    flowsIndex.registreerAlle();

    const body = req.body || {};
    const agb    = body.agb;
    const flowId = body.flowId;
    if (!agb || typeof agb !== 'string') {
      return res.status(400).json({ error: '`agb` (string) verplicht in body' });
    }
    if (!flowId || typeof flowId !== 'string') {
      return res.status(400).json({ error: '`flowId` (string) verplicht in body' });
    }
    // ITEM-0209 — casus-override via body.fixtureRef + body.virtueleZaAgb.
    // Voor de luister-sessie moeten deze waarden ook naar de sessie-state,
    // zodat de latere `/status`-evaluatie dezelfde geparametriseerde flow
    // opnieuw kan bouwen (zie handler hieronder).
    const { flow, error: flowErr } = bouwGeparametriseerdeFlow(flowId, body);
    if (flowErr) return res.status(flowErr.status).json({ error: flowErr.message });
    if (flow.spoor !== 'bronhouder') {
      return res.status(400).json({
        error: `Flow '${flowId}' heeft spoor='${flow.spoor}'. Luister-sessie vereist ` +
               `spoor='bronhouder' (S7-S9).`,
      });
    }

    // ITEM-0094 AC-5 — Zone-2 bronhouder: schakel {AGB}_REGISTER_TST naar de
    // EXTERN-register-endpoint uit de mode-store. Eenmalig bij start (AC-17),
    // niet per notificatie. Geen teardown bij stop/verloop.
    try {
      await modusSchakelaar.schakelRegisterNaarExtern(agb, { adresboekUrl: ADRESBOEK_URL });
    } catch (err) {
      console.error('[devportaal] /api/bronhouder/luister/start schakelaar-fout:', err.message);
      return res.status(502).json({ error: `adresboek-schakelaar mislukt: ${err.message}` });
    }

    // Bufferlengte NU vaststellen — pre-sessie notificaties worden overgeslagen.
    const perAgb = ontvanger._internal.perAgbView();
    const bufferLengte = (perAgb.get(agb) || []).length;
    // ITEM-0209 — casus-parametrisatie bewaren op de sessie-state zodat de
    // `/status`-handler bij elke poll dezelfde geparametriseerde flow kan
    // reconstrueren (bouwGeparametriseerdeFlow). Alleen doorgeven als de
    // caller ze meestuurde; anders blijven de defaults van de flow-module.
    const startOpts = { agb, flowId, bufferLengte };
    if (typeof body.fixtureRef === 'string' && body.fixtureRef.trim() !== '') {
      startOpts.fixtureRef = body.fixtureRef;
    }
    if (typeof body.virtueleZaAgb === 'string' && body.virtueleZaAgb.trim() !== '') {
      startOpts.virtueleZaAgb = body.virtueleZaAgb;
    }
    const uit = luister.startSessie(startOpts);
    return res.json(uit);
  } catch (err) {
    console.error('[devportaal] /api/bronhouder/luister/start:', err);
    return res.status(500).json({ error: err.message });
  }
});

app.get('/api/bronhouder/luister/status', async (req, res) => {
  try {
    const flowsIndex   = require('./flow-test-engine/flows');
    const ontvanger    = require('./bronhouder-ontvanger');
    const luister      = require('./bronhouder-luister-sessie');
    const { voerBronhouderRunUit } = require('./bronhouder-runner');
    flowsIndex.registreerAlle();

    const agb = typeof req.query.agb === 'string' ? req.query.agb.trim() : '';
    if (!agb) {
      return res.status(400).json({ error: '`agb` query-parameter verplicht' });
    }

    // Bufferlengte peilen om te bepalen of er een nieuwe notificatie is.
    const perAgb = ontvanger._internal.perAgbView();
    const bufferLengte = (perAgb.get(agb) || []).length;

    const poll = luister.bepaalPollResultaat({ agb, bufferLengte });
    if (poll.soort === 'geen-sessie') {
      return res.status(404).json({ error: `Geen actieve luister-sessie voor AGB ${agb}` });
    }
    if (poll.soort === 'verlopen') {
      return res.json({ status: 'verlopen', agb });
    }
    if (poll.soort === 'gestopt') {
      return res.json({ status: 'gestopt', agb, resultaten: poll.resultaten });
    }
    if (poll.soort === 'wachten') {
      return res.json({ status: 'luisteren', agb, resultaten: poll.resultaten });
    }

    // 'nieuwe-notificatie': evalueer via voerBronhouderRunUit met een
    // synthetische ontvanger. QA-tip: reserveerEvaluatie hoogt volgendeIndex
    // op VÓÓR de await zodat near-concurrent polls dezelfde entry niet
    // dubbel evalueren.
    const sessieState = luister.leesSessie(agb);
    // ITEM-0209 — herbouw de flow met de casus-parametrisatie uit de sessie-
    // state, zodat de bronhouder-run in de test-tab dezelfde casus draait
    // als de bijbehorende Voorbeeldrun. Zonder deze reconstructie zou de
    // luister-poll teruggevallen op de default-registratie (01A/09090001).
    const { flow, error: flowErr } = bouwGeparametriseerdeFlow(
      sessieState.flowId,
      {
        fixtureRef:    sessieState.fixtureRef,
        virtueleZaAgb: sessieState.virtueleZaAgb,
      },
    );
    if (flowErr || !flow) {
      return res.status(500).json({
        error: `Sessie-flow '${sessieState.flowId}' kon niet worden opgebouwd${flowErr ? `: ${flowErr.message}` : ''}`,
      });
    }
    const index = poll.index;
    luister.reserveerEvaluatie(agb);

    const synth = luister.maakSynthetischeOntvanger(
      lookupAgb => (ontvanger._internal.perAgbView().get(lookupAgb) || []),
      index,
    );
    // ITEM-0140 fase 3a — zie /api/bronhouder/run: identieke host-bereikbare
    // URL voor het transparantie-paneel. Bij de luister-sessie loopt elke
    // poll opnieuw door voerBronhouderRunUit, dus het endpoint hoort ook
    // hier bij de ctx.
    const ontvangstEndpoint = `${req.protocol}://${req.get('host')}/api/bronhouder/ontvang-notificatie`;
    // ITEM-0166 Fase B2 — productie-injectie van modus-store.
    const modusStore = require('./modus-store');
    let record;
    try {
      record = await voerBronhouderRunUit(flow, agb, {
        adresboekUrl: ADRESBOEK_URL,
        ontvanger:    synth,
        tijdvensterMs: 1, // synth-ontvanger returnt direct; venster is irrelevant
        ontvangstEndpoint,
        modusStore,
      });
    } catch (err) {
      console.error('[devportaal] /api/bronhouder/luister/status evaluatie-fout:', err.message);
      luister.voegResultaatToe(agb, {
        eindoordeel: 'AFGEKEURD',
        fout: err.message,
      });
      return res.status(500).json({ error: err.message });
    }
    luister.voegResultaatToe(agb, record);
    // Retourneer de volledige lijst zodat de UI cumulatief kan renderen.
    const state = luister.leesSessie(agb);
    return res.json({
      status: 'luisteren',
      agb,
      resultaten: state ? state.resultaten.slice() : [record],
    });
  } catch (err) {
    console.error('[devportaal] /api/bronhouder/luister/status:', err);
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/bronhouder/luister/stop', async (req, res) => {
  try {
    const luister = require('./bronhouder-luister-sessie');
    const body = req.body || {};
    const agb  = body.agb;
    if (!agb || typeof agb !== 'string') {
      return res.status(400).json({ error: '`agb` (string) verplicht in body' });
    }
    const uit = luister.stopSessie(agb);
    if (!uit) {
      return res.status(404).json({ error: `Geen actieve luister-sessie voor AGB ${agb}` });
    }
    return res.json(uit);
  } catch (err) {
    console.error('[devportaal] /api/bronhouder/luister/stop:', err);
    return res.status(500).json({ error: err.message });
  }
});

// ── Ketentest-reis (ITEM-0100, Reis-engine 2b) ───────────────────────
// De reis-engine orchestreert een reeks S-flows als één cliënt-reis
// door de keten. De drie endpoints delen een in-memory reis-sessie
// (`reis-sessie.js`) per leverancier-AGB. De dispatcher-logica staat
// in `reis-runner.js`; de casustype-catalogus (A-I) in `reis-definitie.js`.
//
//   GET  /api/reis/catalogus → statische catalogus (9 reistypen A-I, met
//                              display + situaties). Voedt scherm A van de
//                              reis-UI (ITEM-0101).
//   POST /api/reis/start   → open sessie, seed gecorreleerde IDs uit anker
//   GET  /api/reis/status  → poll — voert opeenvolgende ontvangend-situaties
//                            automatisch uit (AC-10); wacht bij een
//                            bronhouder-situatie op een nieuwe FIFO-entry
//                            (AC-11)
//   POST /api/reis/stop    → sessie handmatig sluiten (HTTP 204)

// ITEM-0101 AC-1/2 — catalogus-endpoint voor scherm A. Retourneert altijd
// precies 9 objecten (A t/m I, in vaste volgorde). Zie
// `reis-definitie.getReisCatalogus()` voor de opbouw. Statisch: geen
// afhankelijkheid van sessie-state of runtime-data.
app.get('/api/reis/catalogus', (req, res) => {
  try {
    const reisDefinitie = require('./flow-test-engine/reis-definitie');
    return res.json(reisDefinitie.getReisCatalogus());
  } catch (err) {
    console.error('[devportaal] /api/reis/catalogus:', err);
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/reis/start', async (req, res) => {
  try {
    const flowsIndex     = require('./flow-test-engine/flows');
    const reisSessie     = require('./flow-test-engine/reis-sessie');
    const reisDefinitie  = require('./flow-test-engine/reis-definitie');
    const fixtures       = require('./fixtures');
    const modusSchakelaar = require('./modus-schakelaar');
    flowsIndex.registreerAlle();

    const body = req.body || {};
    const casustype       = body.casustype;
    const leveranciersAgb = body.leveranciersAgb;
    if (!leveranciersAgb || typeof leveranciersAgb !== 'string') {
      return res.status(400).json({ error: '`leveranciersAgb` (string) verplicht in body' });
    }
    if (!casustype || typeof casustype !== 'string' || !reisDefinitie.getReis(casustype)) {
      return res.status(400).json({
        error: `\`casustype\` moet één van ${reisDefinitie.getCasustypen().join(',')} zijn`,
      });
    }

    const reisAnker = reisDefinitie.getReis(casustype).anker || {};
    const reisAgbMelding = require('./register-wereld').controleerCasusAgb(leveranciersAgb, reisAnker.virtueleZaAgb);
    if (reisAgbMelding) return res.status(400).json({ code: 'AGB_NIET_VAN_CASUS', error: reisAgbMelding });
    if (await weigerZonderCasuistiek(res)) return;

    // ITEM-0114 Deel B — Zone-2 reis: schakel {AGB}_NOTIFICATIE_TST naar het
    // leverancier-endpoint uit de (persistente) mode-store, VÓÓRDAT de sessie
    // wordt gestart. Zo blijft er bij een fouttak (niet geonboard, adresboek
    // onbereikbaar) geen half-gestarte reis-sessie hangen.
    try {
      await modusSchakelaar.schakelNaarExtern(leveranciersAgb, { adresboekUrl: ADRESBOEK_URL });
    } catch (err) {
      if (err.code === 'AGB_NIET_GEONBOARD') {
        return res.status(400).json({
          error:
            `AGB ${leveranciersAgb} is nog niet aangesloten — registreer eerst je notificatie-endpoint ` +
            `op de pagina Software aansluiten (stap 1).`,
        });
      }
      console.error('[devportaal] /api/reis/start schakelaar-fout:', err.message);
      return res.status(502).json({ error: `adresboek-schakelaar mislukt: ${err.message}` });
    }

    // Schakel ook {AGB}_REGISTER_TST naar het leverancier-LR-endpoint, zodat de
    // sandbox de leverancier-LR kan raadplegen bij de bronhouder-stappen van de
    // reis (S8/S9). Zonder deze stap leest de raadpleging de statische seed
    // (de `.invalid`-placeholder) → AggregateError. No-op als de leverancier
    // (nog) geen register-endpoint heeft geonboard.
    try {
      await modusSchakelaar.schakelRegisterNaarExtern(leveranciersAgb, { adresboekUrl: ADRESBOEK_URL });
    } catch (err) {
      console.error('[devportaal] /api/reis/start register-schakelaar-fout:', err.message);
      return res.status(502).json({ error: `adresboek-schakelaar (register) mislukt: ${err.message}` });
    }

    // ITEM-0117 — Per-partij routing. Schakel voor de OVERIGE betrokken
    // partijen van de casus (ZK-UZOVI + eventueel andere-aanbieder-AGB) het
    // adresboek-record naar de sandbox-ontvanger, tenzij de leverancier per
    // partij `speelIkOok:true` heeft opgegeven (dan → leverancier-endpoint).
    // Zonder deze stap lekt bij S7 de NIEUW_VERZOEKAANBIEDER_AANBIEDER-
    // notificatie naar `ref-za` i.p.v. naar de reis-engine (Zeezorg
    // 09090003 bij Type B; De Zorghoeve 09090006 bij Type G).
    //
    // ITEM-0129 — Merge mode-store-switches met de request-body-overrides.
    // De reis-UI kan een switch op twee manieren doorgeven:
    //   (1) via `POST /api/modus/partij-switch` (persistent in de mode-store,
    //       ook zichtbaar in het downloadbare adresboek);
    //   (2) via `partijOverrides` in de request-body (backward-compat met
    //       ITEM-0117/0119, request-scope).
    // Request-body wint bij conflict (zelfde identificator in beide bronnen):
    // dat behoudt de bestaande client-flow en maakt de override expliciet
    // per reis. `partijOverrides` afwezig én lege array beide → aanvullen
    // uit de store (QA-punt C).
    const reis = reisDefinitie.getReis(casustype);
    const partijen = Array.isArray(reis.partijen) ? reis.partijen : [];
    const bodyOverrides = Array.isArray(body.partijOverrides) ? body.partijOverrides : [];
    const modusStore    = require('./modus-store');
    let allePartijSwitches = {};
    try {
      allePartijSwitches = modusStore.getAllePartijSwitches() || {};
    } catch (err) {
      console.warn('[devportaal] /api/reis/start: getAllePartijSwitches faalde:', err.message);
    }
    // Bouw de gemergde lijst: request-body first (wint), dan aanvullen uit
    // de mode-store. Alleen entries met `speelIkOok:true` uit de store zijn
    // relevant (false = "expliciet niet spelen" = default sandbox-tak).
    const bodyIds = new Set(
      bodyOverrides
        .filter(o => o && typeof o.identificator === 'string')
        .map(o => o.identificator),
    );
    const partijOverrides = [...bodyOverrides];
    for (const [id, sw] of Object.entries(allePartijSwitches)) {
      if (bodyIds.has(id)) continue;                    // request-body wint
      if (!sw || sw.speelIkOok !== true) continue;      // alleen actieve switches
      partijOverrides.push({ identificator: id, speelIkOok: true });
    }
    try {
      await modusSchakelaar.schakelPartijenVoorReis(partijen, {
        adresboekUrl:    ADRESBOEK_URL,
        leveranciersAgb: leveranciersAgb,
        partijOverrides: partijOverrides,
      });
    } catch (err) {
      console.error('[devportaal] /api/reis/start partij-schakelaar-fout:', err.message);
      return res.status(502).json({ error: `adresboek-schakelaar (partijen) mislukt: ${err.message}` });
    }

    // ITEM-0118 AC-5 — leid de externGespeeldRollen-lijst af uit de
    // `partijOverrides` uit de request-body en de `partijen[]` uit de
    // reis-definitie. Voor elke override met `speelIkOok: true` zoeken we
    // in de reis-definitie de bijbehorende partij (op identificator) en
    // pakken diens rol (bv. 'andere-aanbieder'). De rol is de sleutel die
    // de reis-runner leest om buffer-wait over te slaan; identificator is
    // niet stabiel genoeg (kan tussen casustypes verschillen).
    const externGespeeldRollen = [];
    for (const o of partijOverrides) {
      if (!o || o.speelIkOok !== true) continue;
      if (typeof o.identificator !== 'string') continue;
      const partij = partijen.find((p) => p && p.identificator === o.identificator);
      if (partij && typeof partij.rol === 'string' && partij.rol !== 'leveranciersAgb') {
        externGespeeldRollen.push(partij.rol);
      }
    }

    // ITEM-0158 D3 — snapshot van de LR-schakelaar bij reis-start. De
    // reis-runner leest deze waarde, niet de live mode-store, zodat de
    // strip-dimming (UI) en het overslaan (runner) consistent blijven voor
    // een gegeven reis-run — ook wanneer de leverancier tijdens de reis
    // de schakelaar op "Software aansluiten" verandert.
    let lrAanSnapshot = false;
    try {
      lrAanSnapshot = modusStore.getLrSwitch() === true;
    } catch (err) {
      console.warn('[devportaal] /api/reis/start: getLrSwitch faalde:', err.message);
    }

    let sessie;
    try {
      sessie = reisSessie.startReis({
        casustype,
        leveranciersAgb,
        fixtures,
        externGespeeldRollen,
        lrAan: lrAanSnapshot,
      });
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
    return res.json({
      status:               sessie.status,
      casustype:            sessie.casustype,
      leveranciersAgb:      sessie.leveranciersAgb,
      totaalSituaties:      sessie.totaalSituaties,
      gecorreleerdeIDs:     sessie.gecorreleerdeIDs,
      externGespeeldRollen: sessie.externGespeeldRollen,
      // ITEM-0158 — LR-snapshot terug naar de UI zodat de reis-indicator
      // de EXACTE waarde toont die de runner gebruikt (AC-D3-coherentie).
      lrAan:                sessie.lrAan === true,
    });
  } catch (err) {
    console.error('[devportaal] /api/reis/start:', err);
    return res.status(500).json({ error: err.message });
  }
});

app.get('/api/reis/status', async (req, res) => {
  try {
    const flowsIndex   = require('./flow-test-engine/flows');
    const reisSessie   = require('./flow-test-engine/reis-sessie');
    const reisRunner   = require('./flow-test-engine/reis-runner');
    const { bouwContext } = require('./flow-test-engine/context');
    flowsIndex.registreerAlle();

    const agb = typeof req.query.agb === 'string' ? req.query.agb.trim() : undefined;
    const bestaande = reisSessie.getReisSessie(agb);
    if (!bestaande) {
      return res.status(404).json({ error: 'Geen actieve reis-sessie' });
    }

    // Reeds in terminale toestand → geef alleen state terug, geen werk.
    if (bestaande.status !== 'actief') {
      return res.json(bestaande);
    }

    // ITEM-0105 AC-1 — Concurrency-lock. De UI pollt elke 3 s maar S1
    // duurt ~15 s (`tijdvensterMs:15000`); zonder lock zou een tweede
    // poll `verwerkVolgendeSituaties` opnieuw starten en cursor/resultaten
    // door laten schieten ("6 van 4"). We proberen de per-sessie
    // in-flight-lock te grijpen; slaagt dat niet, dan retourneren we
    // meteen de huidige snapshot zonder werk te doen.
    const inFlight = reisSessie._tryAcquireInFlight(bestaande.leveranciersAgb);
    if (!inFlight) {
      return res.json(bestaande);
    }

    // Bouw ctx voor beide runner-paden. `mode: 'echt'` volgt hetzelfde
    // patroon als /api/opvang/run: de opvang-runner triggert via
    // adresboek → auth-server → PEP naar het leverancier-endpoint. De
    // bronhouder-runner leest uit de FIFO-buffer en raadpleegt het
    // leverancier-LR via het adresboek.
    try {
      const ctxOntvangend = bouwContext({
        mode:  'echt',
        lrAan: false,
        pepMockBaseUrl: process.env.PEP_URL || 'http://pep:4004',
        authServerUrl:  process.env.NID_AUTH_URL || 'http://auth-server:4002',
        adresboekUrl:   ADRESBOEK_URL,
        devPortalUrl:   process.env.DEV_PORTAL_URL || `http://developer-portaal:${PORT}`,
      });
      const ctxBronhouder = {
        adresboekUrl: ADRESBOEK_URL,
      };

      const uit = await reisRunner.verwerkVolgendeSituaties({
        leveranciersAgb: bestaande.leveranciersAgb,
        ctxOntvangend,
        ctxBronhouder,
      });
      if (!uit.sessie) {
        return res.status(404).json({ error: 'Geen actieve reis-sessie' });
      }
      // AC-11: wanneer we op de leverancier wachten, expliciet in de
      // status-body markeren zodat de UI dat kan tonen.
      const responsBody = { ...uit.sessie };
      if (uit.actie === 'wacht-op-leverancier') {
        responsBody.status = 'wacht-op-leverancier';
      }
      return res.json(responsBody);
    } finally {
      // ITEM-0105 AC-2 — flag ALTIJD vrijgeven, ook bij fout of
      // uitzondering in de verwerking of in de response-serialisatie.
      reisSessie._releaseInFlight(bestaande.leveranciersAgb);
    }
  } catch (err) {
    console.error('[devportaal] /api/reis/status:', err);
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/reis/stop', async (req, res) => {
  try {
    const reisSessie = require('./flow-test-engine/reis-sessie');
    const body = req.body || {};
    const agb  = typeof body.leveranciersAgb === 'string' ? body.leveranciersAgb : undefined;
    const uit = reisSessie.stopReis(agb);
    if (!uit) {
      return res.status(404).json({ error: 'Geen actieve reis-sessie' });
    }
    return res.status(204).end();
  } catch (err) {
    console.error('[devportaal] /api/reis/stop:', err);
    return res.status(500).json({ error: err.message });
  }
});

// ── Bronhouder-referentie (Zone 1, ITEM-0089) ────────────────────────
// Producer-gebaseerde referentie-runner voor het bronhouder-spoor (S7-S9),
// gespiegeld aan de afnemer-referentie (S1-S4 via /api/flowtest/run).
// Body: { flowId }. Onbekende flowId of flowId met spoor !== 'bronhouder'
// geeft HTTP 400 (AC-6). Het endpoint gebruikt géén AGB uit de body: de
// referentie draait op `flow.virtueleZaAgb` (gespec-conforme aanbieder).
// Zie bronhouder-referentie-producer.js voor de artefact-opbouw.
app.post('/api/bronhouder/referentie', async (req, res) => {
  try {
    const flowsIndex = require('./flow-test-engine/flows');
    const { maakReferentieRun } = require('./bronhouder-referentie-producer');
    flowsIndex.registreerAlle();

    const body   = req.body || {};
    const flowId = body.flowId;
    if (!flowId || typeof flowId !== 'string') {
      return res.status(400).json({ error: '`flowId` (string) verplicht in body' });
    }
    // ITEM-0209 — casus-override via body.fixtureRef + body.virtueleZaAgb.
    const { flow, error: flowErr } = bouwGeparametriseerdeFlow(flowId, body);
    if (flowErr) return res.status(flowErr.status).json({ error: flowErr.message });
    if (flow.spoor !== 'bronhouder') {
      return res.status(400).json({
        error: `Flow '${flowId}' heeft spoor='${flow.spoor}'. Bronhouder-referentie vereist ` +
               `spoor='bronhouder' (S7-S9). Voor afnemer-referentie: gebruik /api/flowtest/run.`,
      });
    }

    // ITEM-0214 — de referentie volgt voortaan de PEP-schakelaar, net als
    // de echte run (r2261 en r2416 lezen `modusStore` voor `voerBronhouderRunUit`).
    // USER-BESLUIT: bij PEP AAN loopt de voorbeeldrun via de interne PEP-entry
    // met gesimuleerde token-metadata; bij PEP UIT direct. De discriminator
    // zit in bronhouder-runner.js r669-674; we voeden hier de expliciete
    // boolean uit de mode-store (precedentie 1).
    const modusStore = require('./modus-store');
    const pepAan = modusStore.getPepSwitch() === true;

    const record = await maakReferentieRun(flow, { pepAan });
    return res.json(record);
  } catch (err) {
    console.error('[devportaal] /api/bronhouder/referentie:', err);
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/flowtest/run', async (req, res) => {
  try {
    const { runAll } = require('./flow-test-engine/runner');
    const { bouwRapport } = require('./flow-test-engine/reporter');
    const flowsIndex = require('./flow-test-engine/flows');
    const flowRegistry = require('./flow-test-engine/registry');
    const modusSchakelaar = require('./modus-schakelaar');
    flowsIndex.registreerAlle();

    const body = req.body || {};
    const opts = {
      mode:         body.mode  || 'echt',
      lrAan:        typeof body.lrAan === 'boolean' ? body.lrAan : false,
      filter:       body.flowId ? { flowId: body.flowId } : {},
      devPortalUrl: process.env.DEV_PORTAL_URL || `http://developer-portaal:${PORT}`,
    };

    // ITEM-0209 — casus-override via body.fixtureRef + body.virtueleZaAgb.
    // Vereist `body.flowId` (per definitie: één casus-geparametriseerde
    // flow tegelijk). Zonder override valt runAll terug op de gedeelde
    // registry (backward-compat voor CLI en test-wizard).
    const heeftCasusOverride =
      (typeof body.fixtureRef === 'string' && body.fixtureRef.trim() !== '')
      || (typeof body.virtueleZaAgb === 'string' && body.virtueleZaAgb.trim() !== '');
    if (heeftCasusOverride) {
      if (!body.flowId || typeof body.flowId !== 'string') {
        return res.status(400).json({
          success: false,
          error: '`flowId` (string) verplicht wanneer `fixtureRef` of `virtueleZaAgb` is meegegeven',
        });
      }
      const { flow, error: flowErr } = bouwGeparametriseerdeFlow(body.flowId, body);
      if (flowErr) return res.status(flowErr.status).json({ success: false, error: flowErr.message });
      opts.flowOverride = flow;
    }

    if (opts.mode === 'echt' && await weigerZonderCasuistiek(res, { success: false })) return;

    // ITEM-0094 AC-3 — Zone-1 referentie: schakel {AGB}_NOTIFICATIE_TST
    // van iedere unieke virtuele-ZA-AGB in de te draaien flow(s) naar de
    // referentie-ontvanger (self-play, /api/flowtest/ontvang-notificatie).
    // Idempotent: overschrijft altijd, ongeacht startconditie adresboek.
    if (opts.mode === 'echt') {
      // ITEM-0209 — bij casus-override telt uitsluitend die ene flow (de
      // registry-lijst zou nog steeds de default-AGB bevatten). Zonder
      // override valt de schakelaar-loop terug op de bestaande lijst.
      let relevant;
      if (opts.flowOverride) {
        relevant = [opts.flowOverride];
      } else {
        const alleFlows = flowRegistry.getAll();
        const filterId  = body.flowId;
        relevant  = filterId ? alleFlows.filter(f => f.id === filterId) : alleFlows;
      }
      const uniekeAgbs = new Set(relevant.map(f => f.virtueleZaAgb).filter(Boolean));
      for (const agb of uniekeAgbs) {
        try {
          await modusSchakelaar.schakelNaarReferentie(agb, { adresboekUrl: ADRESBOEK_URL });
        } catch (err) {
          console.error('[devportaal] /api/flowtest/run schakelaar-fout:', err.message);
          return res.status(502).json({
            success: false,
            error: `adresboek-schakelaar mislukt voor AGB ${agb}: ${err.message}`,
          });
        }
      }
    }

    const resultaten = await runAll(opts);
    const rapport    = bouwRapport(resultaten);
    return res.json({
      success: rapport.samenvatting.gefaald === 0,
      resultaten,
      samenvatting: rapport.samenvatting,
      tekst: rapport.tekst,
    });
  } catch (err) {
    console.error('[devportaal] /api/flowtest/run:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ── ITEM-0094 — Zone-modus-schakelaar routes ─────────────────────────
// POST /api/modus/extern-registreer: leverancier heeft geonboard →
// registreer de extern-doelen in de mode-store. De schakelaar leest deze
// vóór elke Zone-2 run en herschrijft het adresboek atomair.
// GET  /api/modus/overzicht: onboarding-overzicht (AC-10, ~18 aanbieders
// uit fixtures/registry.js AANBIEDERS-lijst).
try {
  const modusRoutes = require('./modus-routes');
  modusRoutes.mount(app);
} catch (err) {
  console.error('[devportaal] modus-routes mount:', err.message);
}

// ── Catch-all: altijd index.html teruggeven (SPA routing) ──────────────────
// Onbekende /api/*-paden krijgen HTTP 404 in plaats van de SPA-fallback,
// zodat verwijderde endpoints (zoals de oude rego-editor-routes uit
// ITEM-0063) niet stilzwijgend index.html teruggeven.
app.get('/{*splat}', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: `Onbekende API-route: ${req.path}` });
  }
  return res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.listen(PORT, '0.0.0.0', (err) => {
  if (err) throw err; // Express 5: listen-fout (bv. poort bezet) komt hier i.p.v. als exceptie
  console.log(`[developer-portaal] Gestart op http://0.0.0.0:${PORT}`);
});
