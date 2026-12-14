// ═══════════════════════════════════════════════════════════════════
// modus-routes.js — Express-mount voor de mode-store HTTP-endpoints
// (ITEM-0094 AC-2, AC-10; ITEM-0095 bulk-onboarding AC 8-9)
// ───────────────────────────────────────────────────────────────────
// Drie routes:
//   POST /api/modus/extern-registreer — leverancier voedt de mode-store
//                                       voor één AGB (aangeroepen door
//                                       de single-registratie-flow, blijft
//                                       ongewijzigd voor API-compat).
//   POST /api/modus/bulk-registreer   — bulk-variant: één notificatie-
//                                       endpoint (en optioneel LR-endpoint)
//                                       toegepast op een lijst AGB's. Voert
//                                       per AGB de adresboek-POST→409→PUT
//                                       uit én update de mode-store atomair.
//                                       Standaard overslaan bij bestaande
//                                       entry (opt-in overschrijven).
//   GET  /api/modus/overzicht         — casus-aanbieder-set + status per AGB
//                                       (retourneert al `externNotificatieEndpoint`
//                                       en `externRegisterEndpoint` voor de
//                                       fijnmazige indicator + openklap).
//
// De routes staan in een aparte module (i.p.v. inline in server.js) zodat
// ze zonder de rest van de developer-portaal server-context in een
// tijdelijke Express-app kunnen worden gemount voor unit-tests (patroon
// gespiegeld aan mock-adresboek.js).
// ═══════════════════════════════════════════════════════════════════

'use strict';

const fs   = require('node:fs');
const os   = require('node:os');
const path = require('node:path');

const modusStore = require('./modus-store');
const { AANBIEDERS } = require('./fixtures/registry');
// ITEM-0156 AC-2 — server-side helper voor adresboek-fallback-status.
// De reis-UI leest hier een boolean uit en dupliceert géén host-logica.
const { bepaalNotificatieRouteFallback } = require('./test-adresboek');

// ═══════════════════════════════════════════════════════════════════
// ITEM-0115 — Test-guard-endpoints voor isolatie van de persistente
// mode-store (`/app/data/modus-store.json`).
// ───────────────────────────────────────────────────────────────────
// Twee endpoints (`POST /api/modus/test-begin` en `POST /api/modus/test-end`)
// staan alleen open als de container-env-var `TEST_MODUS_RESET_ENABLED`
// exact `'true'` is; anders retourneren beide HTTP 404 (de handlers
// bestaan effectief niet zonder opt-in). Bedoeld voor de Playwright-
// reis-suite en echt-pad-verificaties die anders schrijven naar de
// bind-mount-store van de gebruiker (regressie ITEM-0114 → ITEM-0111).
//
// Werking:
//   test-begin (opt-in):
//     - onthoud de HUIDIGE `process.env.MODUS_STORE_DATA_DIR` (module-var)
//     - zet de env-var op een uniek tmp-pad (`os.tmpdir()/modus-store-...`)
//     - roep `modusStore._resetVoorTest()` aan → in-memory Map leeg,
//       `_hydrated` gereset; volgende I/O leest lui het (nog niet bestaande)
//       tmp-bestand, `_persisteer()` maakt de map aan bij eerste write.
//   test-end (opt-in):
//     KRITIEKE VOLGORDE (QA-refinement-punt 1):
//     (1) `_resetVoorTest()` aanroepen TERWIJL de env-var nog op tmp staat
//         → verwijdert `<tmp>/modus-store.json`, NIET `/app/data/modus-store.json`.
//     (2) `fs.rmSync(tmpDir, { recursive: true, force: true })` → tmp-map weg
//         (QA-refinement-punt 2: `_resetVoorTest` doet zelf geen dir-cleanup).
//     (3) PAS DAARNA de originele env-var herstellen. De eerstvolgende
//         store-toegang leest de originele gebruikers-onboarding lui in via
//         `_hydrateOnce()`.
//     Als je stap (3) vóór stap (1) doet, wist `_resetVoorTest()` de ECHTE
//     `/app/data/modus-store.json` — dat is de destructieve bug die QA-pre
//     benoemde. Vermijd dat.
//
// Guard-var default in docker-compose.yml: `false`.
// ═══════════════════════════════════════════════════════════════════

// Module-var voor opgeslagen originele env-var-waarde tijdens een
// test-begin/test-end-cyclus. Wanneer null → geen actieve testsessie.
let _origModusStoreDir = null;
let _testTmpDir = null;

function _testResetIngeschakeld() {
  return process.env.TEST_MODUS_RESET_ENABLED === 'true';
}

// Sentinel om te onderscheiden of `_origModusStoreDir` al is gezet (kan
// legitiem `undefined` zijn wanneer de env-var vóór test-begin niet was
// gezet). `null` = geen actieve sessie, sentinelvrij nog niet bewaard.
let _origBewaard = false;

function _handleTestBegin(req, res) {
  if (!_testResetIngeschakeld()) {
    return res.status(404).json({ error: 'Not Found' });
  }
  // ITEM-0126 — dubbele-begin-defensie: als er al een actieve sessie is,
  // bewaar dan NIET het reeds-actieve tmp-pad als `_origModusStoreDir`,
  // want dan zou test-end de env-var herstellen naar tmp i.p.v. het echte
  // origineel (/app/data of de per-testbestand-tmp). Ruim in dat geval de
  // oude tmp-map op en start een verse sessie met de ECHTE origineel-
  // waarde nog steeds bewaard.
  if (_testTmpDir !== null) {
    console.warn(
      `[modus-store] test-begin: dubbele begin gedetecteerd — oude tmp-map ` +
      `${_testTmpDir} opruimen; ECHTE origineel-env (${_origModusStoreDir === undefined ? '<undefined>' : _origModusStoreDir}) blijft bewaard.`
    );
    try {
      fs.rmSync(_testTmpDir, { recursive: true, force: true });
    } catch (err) {
      console.warn(
        `[modus-store] test-begin: opruimen oude tmp-map faalde (${err.message}); doorgaan.`
      );
    }
  } else {
    // Verse sessie: sla huidige env-var-waarde op (kan undefined zijn →
    // default `/app/data`).
    _origModusStoreDir = process.env.MODUS_STORE_DATA_DIR;
    _origBewaard = true;
  }
  // Uniek tmp-pad: os.tmpdir() + timestamp + pid + random-hex, om botsingen
  // tussen concurrent test-runs binnen dezelfde container uit te sluiten.
  const rand = Math.random().toString(36).slice(2, 10);
  _testTmpDir = path.join(
    os.tmpdir(),
    `modus-store-playwright-${Date.now()}-${process.pid}-${rand}`,
  );
  process.env.MODUS_STORE_DATA_DIR = _testTmpDir;
  // In-memory clear + hydrate-vlag reset (lui bestandspad → tmp).
  modusStore._resetVoorTest();
  console.log(
    `[modus-store] test-begin: MODUS_STORE_DATA_DIR → ${_testTmpDir} ` +
    `(origineel bewaard: ${_origModusStoreDir === undefined ? '<undefined>' : _origModusStoreDir})`
  );
  return res.status(200).json({ ok: true, tmpDir: _testTmpDir });
}

function _handleTestEind(req, res) {
  if (!_testResetIngeschakeld()) {
    return res.status(404).json({ error: 'Not Found' });
  }
  // ITEM-0126 — SESSIE-GUARD (data-loss-primaire fix): als er GEEN actieve
  // testsessie is (_testTmpDir === null), dan wijst de env-var op de
  // ECHTE productie/persistente store (/app/data of de per-testbestand-
  // tmp). `_resetVoorTest()` zou daar dan het bestand wissen — dat is
  // precies de bug die deze route eerder verborg. Idempotente no-op
  // teruggeven; env-var + in-memory store blijven ongemoeid.
  if (_testTmpDir === null) {
    console.warn(
      '[modus-store] test-end: geen actieve testsessie (_testTmpDir === null); ' +
      'idempotente no-op — echte store blijft ongemoeid (ITEM-0126).'
    );
    return res.status(200).json({ ok: true, actief: false });
  }
  // KRITIEKE VOLGORDE — zie handler-comment boven.
  // (1) Reset in-memory + wis het tmp-bestand TERWIJL de env-var nog op tmp staat.
  modusStore._resetVoorTest();
  // (2) Verwijder de tmp-map expliciet (`_resetVoorTest` doet dit niet zelf).
  try {
    fs.rmSync(_testTmpDir, { recursive: true, force: true });
  } catch (err) {
    // Log maar gooi niet — de tmp-cleanup mag de finally-tak van tests
    // nooit breken. `force: true` slikt ENOENT al.
    console.warn(
      `[modus-store] test-end: tmp-map cleanup faalde (${err.message}); doorgaan.`
    );
  }
  // (3) PAS NU de originele env-var herstellen. De eerstvolgende store-
  //     I/O zal via `_hydrateOnce()` de originele bind-mount-inhoud inlezen.
  if (_origModusStoreDir === undefined) {
    delete process.env.MODUS_STORE_DATA_DIR;
  } else {
    process.env.MODUS_STORE_DATA_DIR = _origModusStoreDir;
  }
  const bewaardTmp = _testTmpDir;
  _origModusStoreDir = null;
  _origBewaard = false;
  _testTmpDir = null;
  console.log(
    `[modus-store] test-end: MODUS_STORE_DATA_DIR hersteld ` +
    `(tmp ${bewaardTmp} opgeruimd).`
  );
  return res.status(200).json({ ok: true, actief: true });
}

// ── Adresboek-URL (env override voor unit-tests) ────────────────────
// Runtime standaard = interne Docker-name; unit-tests injecteren een
// mock-URL via env-var vóór het inladen van de mount. Ontkoppelt de
// bulk-route van de echte adresboek-container.
const ADRESBOEK_URL_DEFAULT = 'http://adresboek:4000';

function _adresboekUrl() {
  return process.env.MODUS_ROUTES_ADRESBOEK_URL || ADRESBOEK_URL_DEFAULT;
}

// ── Adresboek-record-vormen (herbruikt uit modus-schakelaar.js) ─────
// Bewuste kopie i.p.v. import: modus-schakelaar exposeert deze via
// _internal (test-hook) en we willen geen semantische koppeling
// forceren. Bij wijziging: beide plekken bijwerken (zie ITEM-0092 voor
// twee-systeemrollen-invariant NOTIFICATIE_BEMIDDELING + NOTIFICATIE_LEVERING).
//
// ITEM-0219 · scope-borging — `_bouwNotificatieRecord` is AGB-only.
// De bulk-registreer-lus verderop itereert uitsluitend over
// `body.agbs` (AGB-strings, 8 cijfers, zorgaanbieders); er is GEEN
// codepad in deze file dat een UZOVI-identificator naar deze builder
// stuurt. De twee-rollen-vorm (BEMIDDELING + LEVERING) is hier dus
// correct. UZOVI-writes lopen via `modus-schakelaar.schakelPartijenVoorReis`
// en gebruiken daar `bouwNotificatieRecordUzowi` (drie rollen). Voeg
// hier GEEN UZOVI-schrijfpad toe zonder aparte scope-uitbreiding.
const AUTH_ENDPOINT_NOTIFICATIE = 'http://pep:4004/notificatie';
const AUTH_ENDPOINT_REGISTER_PLACEHOLDER =
  'http://nog-niet-beschikbaar.invalid/lr-leverancier';
const TOKEN_ENDPOINT = 'http://auth-server:4002/token';

function _bouwNotificatieRecord(agb, endpoint) {
  return {
    gegevensdienstId: `${agb}_NOTIFICATIE_TST`,
    authorizationEndpoint: { authorizationEndpointuri: AUTH_ENDPOINT_NOTIFICATIE },
    tokenEndpoint:         { tokenEndpointuri: TOKEN_ENDPOINT },
    systeemrollen: [
      { systeemrolcode: 'NOTIFICATIE_BEMIDDELING',
        resourceEndpoint: { resourceEndpointuri: endpoint } },
      { systeemrolcode: 'NOTIFICATIE_LEVERING',
        resourceEndpoint: { resourceEndpointuri: endpoint } },
    ],
  };
}

function _bouwRegisterRecord(agb, endpoint) {
  return {
    gegevensdienstId: `${agb}_REGISTER_TST`,
    authorizationEndpoint: { authorizationEndpointuri: AUTH_ENDPOINT_REGISTER_PLACEHOLDER },
    tokenEndpoint:         { tokenEndpointuri: TOKEN_ENDPOINT },
    systeemrollen: [
      { systeemrolcode: 'REGISTER',
        resourceEndpoint: { resourceEndpointuri: endpoint } },
    ],
  };
}

function _valideerBody(body) {
  const agb = body && body.agb;
  const notificatieEndpoint = body && body.notificatieEndpoint;
  const registerEndpoint = (body && body.registerEndpoint) || null;
  if (!agb || typeof agb !== 'string') {
    return { fout: '`agb` (string) verplicht' };
  }
  if (!notificatieEndpoint || typeof notificatieEndpoint !== 'string') {
    return { fout: '`notificatieEndpoint` (string) verplicht' };
  }
  try {
    new URL(notificatieEndpoint);
  } catch {
    return { fout: '`notificatieEndpoint` moet een geldige URL zijn' };
  }
  if (registerEndpoint) {
    try {
      new URL(registerEndpoint);
    } catch {
      return { fout: '`registerEndpoint` moet een geldige URL zijn' };
    }
  }
  return { agb, notificatieEndpoint, registerEndpoint };
}

function _handleExternRegistreer(req, res) {
  const parsed = _valideerBody(req.body || {});
  if (parsed.fout) return res.status(400).json({ error: parsed.fout });
  modusStore.registreerExtern(parsed.agb, {
    externNotificatieEndpoint: parsed.notificatieEndpoint,
    externRegisterEndpoint: parsed.registerEndpoint,
  });
  console.log(
    `[modus-store] AGB ${parsed.agb} extern-doelen geregistreerd ` +
    `(notif=${parsed.notificatieEndpoint}` +
    (parsed.registerEndpoint ? `, register=${parsed.registerEndpoint}` : '') +
    ')'
  );
  return res.status(200).json({ ok: true, agb: parsed.agb });
}

// Verwijder de registratie van een AGB als eigen software en zet het
// adresboek terug op de sandbox: notificaties naar de eigen ontvanger, en
// had de AGB een eigen LR-adres, dan {AGB}_REGISTER_TST weer naar het LR
// van de sandbox. Body: { agb }.
async function _handleExternVerwijder(req, res) {
  const agb = req.body && req.body.agb;
  if (!agb || typeof agb !== 'string') {
    return res.status(400).json({ error: '`agb` (string) verplicht' });
  }
  const doelen = modusStore.getExternDoelen(agb);
  if (!doelen) {
    return res.status(404).json({ error: `AGB ${agb} is niet geregistreerd als eigen software` });
  }
  modusStore.verwijderExtern(agb);
  console.log(`[modus-store] AGB ${agb} registratie verwijderd`);
  const modusSchakelaar = require('./modus-schakelaar');
  const adresboekUrl = _adresboekUrl();
  try {
    await modusSchakelaar.schakelNaarReferentie(agb, { adresboekUrl });
    if (doelen.externRegisterEndpoint) {
      await modusSchakelaar.schakelRegisterNaarSandbox(agb, { adresboekUrl });
    }
  } catch (err) {
    console.warn(`[modus-store] adresboek terugzetten voor ${agb} faalde: ${err.message}`);
    return res.status(502).json({
      ok: false, agb,
      error: `Registratie verwijderd, maar het adresboek terugzetten mislukte: ${err.message}`,
    });
  }
  return res.status(200).json({ ok: true, agb });
}

function _bouwOverzicht() {
  return AANBIEDERS.map((a) => {
    const doelen = modusStore.getExternDoelen(a.agb);
    return {
      agb: a.agb,
      naam: a.naam,
      heeftExternAdres: !!(doelen && doelen.externNotificatieEndpoint),
      externNotificatieEndpoint: doelen ? doelen.externNotificatieEndpoint : null,
      externRegisterEndpoint:    doelen ? doelen.externRegisterEndpoint : null,
    };
  });
}

// ITEM-0156 AC-2 — actieve partij-switches met server-side afgeleide
// adresboek-fallback-status. De reis-UI leest deze lijst bij page-load
// (via GET /api/modus/overzicht) zodat de waarschuwing bij een andere-
// aanbieder-rij ook zichtbaar is zonder eerst een toggle-actie te doen.
// Alleen actieve switches (speelIkOok=true) verschijnen: uitgezette
// switches leveren geen fallback-scenario meer op.
function _bouwPartijSwitchesMetFallback() {
  const alle = modusStore.getAllePartijSwitches();
  const uit  = [];
  for (const identificator of Object.keys(alle)) {
    const sw = alle[identificator];
    if (!sw || sw.speelIkOok !== true) continue;
    const status = bepaalNotificatieRouteFallback(
      identificator,
      true,
      sw.leveranciersAgb || null,
      modusStore.getExternDoelen,
    );
    uit.push({
      identificator,
      speelIkOok: true,
      leveranciersAgb: sw.leveranciersAgb || null,
      notificatieRouteFallbackNaarSandbox: status.valtTerugOpSandbox === true,
      reden: status.reden,
    });
  }
  return uit;
}

function _handleOverzicht(req, res) {
  return res.json({
    agbs: _bouwOverzicht(),
    // ITEM-0156 AC-2 — nieuwe rij naast `agbs` (backward-compat: bestaande
    // consumers negeren onbekende velden). Vult de reis-UI bij page-load.
    partijSwitches: _bouwPartijSwitchesMetFallback(),
  });
}

// ═══════════════════════════════════════════════════════════════════
// POST /api/modus/bulk-registreer — ITEM-0095 AC-8, AC-9
// ───────────────────────────────────────────────────────────────────
// Body: { agbs: string[], notificatieEndpoint: string,
//         registerEndpoint?: string|null, overschrijven?: boolean }
//
// Per AGB doorloopt de handler:
//   (a) URL-validatie op notificatieEndpoint (en registerEndpoint indien
//       opgegeven);
//   (b) mode-store-check: bestaat er al een externNotificatieEndpoint
//       voor deze AGB én is `overschrijven !== true` → status
//       `overgeslagen_ongewijzigd`, geen adresboek-schrijf, geen
//       mode-store-update;
//   (c) anders: POST → 409 → PUT op {AGB}_NOTIFICATIE_TST (twee
//       systeemrollen — BEMIDDELING + LEVERING, ITEM-0092);
//   (d) indien registerEndpoint opgegeven: idem op {AGB}_REGISTER_TST
//       (systeemrolcode REGISTER);
//   (e) update mode-store via registreerExtern;
//   (f) status = `nieuw` (eerste keer) of `overschreven` (bestond al).
//
// Response: { resultaten: [{ agb, status, reden? }] } waarbij status
// exact één van: `nieuw` | `overschreven` | `overgeslagen_ongewijzigd` |
// `mislukt`. Reden bevat de foutmelding bij `mislukt`.
//
// Overslaan-default staat server-side afgedwongen: een directe API-call
// zonder `overschrijven: true` mag bestaande entries niet platslaan.
// ═══════════════════════════════════════════════════════════════════

async function _handleBulkRegistreer(req, res) {
  const body = req.body || {};
  const agbs = body.agbs;
  const notif = body.notificatieEndpoint;
  const registerEndpoint = body.registerEndpoint || null;
  const overschrijven = body.overschrijven === true;

  if (!Array.isArray(agbs) || agbs.length === 0) {
    return res.status(400).json({ error: '`agbs` (niet-lege array) verplicht' });
  }
  if (!notif || typeof notif !== 'string') {
    return res.status(400).json({ error: '`notificatieEndpoint` (string) verplicht' });
  }
  try { new URL(notif); }
  catch { return res.status(400).json({ error: '`notificatieEndpoint` moet een geldige URL zijn' }); }
  if (registerEndpoint) {
    try { new URL(registerEndpoint); }
    catch { return res.status(400).json({ error: '`registerEndpoint` moet een geldige URL zijn' }); }
  }

  const adresboekBase = _adresboekUrl();
  const resultaten = [];
  for (const rawAgb of agbs) {
    const agb = typeof rawAgb === 'string' ? rawAgb.trim() : '';
    if (!agb) {
      resultaten.push({ agb: rawAgb, status: 'mislukt', reden: 'lege AGB' });
      continue;
    }
    try {
      const bestaand = modusStore.getExternDoelen(agb);
      const bestaandNotif = bestaand && bestaand.externNotificatieEndpoint;

      if (bestaandNotif && !overschrijven) {
        resultaten.push({ agb, status: 'overgeslagen_ongewijzigd' });
        continue;
      }

      // (c) adresboek-schrijf notificatie-record
      await _schrijfAdresboekRecord(adresboekBase, _bouwNotificatieRecord(agb, notif));
      // (d) optioneel LR-register-record
      if (registerEndpoint) {
        await _schrijfAdresboekRecord(adresboekBase, _bouwRegisterRecord(agb, registerEndpoint));
      }
      // (e) mode-store
      modusStore.registreerExtern(agb, {
        externNotificatieEndpoint: notif,
        externRegisterEndpoint: registerEndpoint,
      });

      resultaten.push({
        agb,
        status: bestaandNotif ? 'overschreven' : 'nieuw',
      });
    } catch (err) {
      resultaten.push({
        agb,
        status: 'mislukt',
        reden: (err && err.message) ? err.message : String(err),
      });
    }
  }

  console.log(
    `[modus-store] bulk-registratie: ${resultaten.length} AGB('s) verwerkt ` +
    `(nieuw=${resultaten.filter(r => r.status === 'nieuw').length}, ` +
    `overschreven=${resultaten.filter(r => r.status === 'overschreven').length}, ` +
    `overgeslagen=${resultaten.filter(r => r.status === 'overgeslagen_ongewijzigd').length}, ` +
    `mislukt=${resultaten.filter(r => r.status === 'mislukt').length})`
  );

  return res.status(200).json({ resultaten });
}

// POST → 409 → PUT helper. Gebruikt fetch rechtstreeks i.p.v. fetchClient om de
// module dependency-vrij te houden voor unit-tests; de adresboek-URL wordt
// door de test via env-var naar een in-proces mock geleid.
async function _schrijfAdresboekRecord(adresboekBase, record) {
  const id = record.gegevensdienstId;
  const postResp = await fetch(`${adresboekBase}/services`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(record),
  });
  if (postResp.status === 409) {
    const putResp = await fetch(
      `${adresboekBase}/services/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      },
    );
    if (!putResp.ok) {
      const tekst = await putResp.text();
      throw new Error(`PUT ${id} mislukt (HTTP ${putResp.status}): ${tekst.slice(0, 200)}`);
    }
    return;
  }
  if (!postResp.ok) {
    const tekst = await postResp.text();
    throw new Error(`POST ${id} mislukt (HTTP ${postResp.status}): ${tekst.slice(0, 200)}`);
  }
}

// ═══════════════════════════════════════════════════════════════════
// POST /api/modus/partij-switch — ITEM-0129
// ───────────────────────────────────────────────────────────────────
// Body: { identificator: string, speelIkOok: boolean, leveranciersAgb?: string }
//
// Persisteert de "ik speel deze partij ook"-vlag in de mode-store en werkt
// het sandbox-runtime-adresboek bij voor AGB-partijen (zie stap 2 in de
// handler). Idempotent: herhaalde POST met dezelfde argumenten heeft geen
// zichtbaar effect.
// ═══════════════════════════════════════════════════════════════════

function _valideerPartijSwitchBody(body) {
  const identificator   = body && body.identificator;
  const speelIkOok      = body && body.speelIkOok;
  const leveranciersAgb = (body && typeof body.leveranciersAgb === 'string' && body.leveranciersAgb)
    ? body.leveranciersAgb
    : null;
  if (!identificator || typeof identificator !== 'string') {
    return { fout: '`identificator` (string) verplicht' };
  }
  if (typeof speelIkOok !== 'boolean') {
    return { fout: '`speelIkOok` (boolean) verplicht' };
  }
  return { identificator, speelIkOok, leveranciersAgb };
}

async function _handlePartijSwitch(req, res) {
  const parsed = _valideerPartijSwitchBody(req.body || {});
  if (parsed.fout) return res.status(400).json({ error: parsed.fout });

  // (1) Mode-store bijwerken (idempotent).
  modusStore.zetPartijSwitch(parsed.identificator, parsed.speelIkOok, parsed.leveranciersAgb);
  console.log(
    `[modus-store] partij-switch ${parsed.identificator} → speelIkOok=${parsed.speelIkOok}` +
    (parsed.leveranciersAgb ? ` (leveranciersAgb=${parsed.leveranciersAgb})` : ''),
  );

  // (2) ITEM-0157 Fase C — sandbox-runtime-adresboek bijwerken voor AGB-
  //     switches. Zonder deze write blijft de sandbox-eigen routing (BR/IR/
  //     LR die op http://adresboek:4000 lookupt) op sandbox-defaults staan,
  //     ook als de leverancier "ik speel X ook zelf" heeft geactiveerd. UZOVI
  //     is out-of-scope (AC-12) — de helper is een no-op bij niet-AGB. Graceful:
  //     de mode-store-update slaagt hoe dan ook; sandbox-adresboek-fout wordt
  //     gelogd maar niet aan de caller doorgegeven.
  const sandboxAdresboekUrl = _adresboekUrl();
  if (sandboxAdresboekUrl) {
    try {
      const modusSchakelaar = require('./modus-schakelaar');
      await modusSchakelaar.schrijfAanbiederSwitchNaarSandboxAdresboek(
        parsed.identificator,
        parsed.speelIkOok,
        {
          adresboekUrl:    sandboxAdresboekUrl,
          leveranciersAgb: parsed.leveranciersAgb || null,
        },
      );
    } catch (err) {
      console.warn(
        `[modus-store] sandbox-adresboek-update voor ${parsed.identificator} faalde: ${err.message}; ` +
        'HTTP 200 blijft (mode-store is bijgewerkt).',
      );
    }
  }

  // ITEM-0156 AC-2 — bereken server-side of het downloadbare adresboek voor
  // deze partij effectief op de sandbox-ontvanger terugvalt. De reis-UI
  // toont dan een neutrale waarschuwing bij de partij-rij. Zelfde regels
  // als bouwTestAdresboek (tak a/b/c) via de gedeelde helper.
  const fallbackStatus = bepaalNotificatieRouteFallback(
    parsed.identificator,
    parsed.speelIkOok,
    parsed.leveranciersAgb,
    modusStore.getExternDoelen,
  );

  return res.status(200).json({
    identificator:   parsed.identificator,
    speelIkOok:      parsed.speelIkOok,
    leveranciersAgb: parsed.leveranciersAgb,
    updated:         true,
    // ITEM-0156 AC-2 — server-side afgeleid; frontend leest boolean.
    notificatieRouteFallbackNaarSandbox: fallbackStatus.valtTerugOpSandbox === true,
    notificatieRouteFallbackReden:       fallbackStatus.reden,
  });
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0157 · Fase D — PEP-switch (journey-brede keuze)
// ───────────────────────────────────────────────────────────────────
// GET  /api/modus/pep-switch — retourneert huidige stand `{ pepAan }`.
// POST /api/modus/pep-switch — persisteert stand `{ pepAan: boolean }`.
//
// De mode-store is de één-bron-van-waarheid; de adresboek-generator
// (test-adresboek.js handler) leest hem lui bij elke download-request.
// De reis-UI (ketentest-reis.js) toont een journey-brede schakelaar en
// haalt/zet via deze routes.
// ═══════════════════════════════════════════════════════════════════

function _handleGetPepSwitch(req, res) {
  return res.status(200).json({ pepAan: modusStore.getPepSwitch() === true });
}

async function _handleZetPepSwitch(req, res) {
  const body = req.body || {};
  if (typeof body.pepAan !== 'boolean') {
    return res.status(400).json({ error: '`pepAan` (boolean) verplicht' });
  }
  modusStore.zetPepSwitch(body.pepAan);
  console.log(`[modus-store] pep-switch → pepAan=${body.pepAan}`);
  return res.status(200).json({ pepAan: body.pepAan, updated: true });
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0158 · LR-switch (aansluit-instelling)
// ───────────────────────────────────────────────────────────────────
// GET  /api/modus/lr-switch — retourneert huidige stand `{ lrAan }`.
// POST /api/modus/lr-switch — persisteert stand `{ lrAan: boolean }`.
//
// Analoog aan de PEP-routes: de mode-store is de één-bron-van-waarheid;
// de onboarding-pagina "Software aansluiten" schrijft, en de ketentest-
// reis + de losse conformiteitstest lezen dezelfde bron. Standaard UIT.
// ═══════════════════════════════════════════════════════════════════

function _handleGetLrSwitch(req, res) {
  return res.status(200).json({ lrAan: modusStore.getLrSwitch() === true });
}

async function _handleZetLrSwitch(req, res) {
  const body = req.body || {};
  if (typeof body.lrAan !== 'boolean') {
    return res.status(400).json({ error: '`lrAan` (boolean) verplicht' });
  }
  modusStore.zetLrSwitch(body.lrAan);
  console.log(`[modus-store] lr-switch → lrAan=${body.lrAan}`);
  return res.status(200).json({ lrAan: body.lrAan, updated: true });
}

function mount(app) {
  app.post('/api/modus/extern-registreer', _handleExternRegistreer);
  app.post('/api/modus/extern-verwijder',  _handleExternVerwijder);
  app.post('/api/modus/bulk-registreer',   _handleBulkRegistreer);
  app.post('/api/modus/partij-switch',     _handlePartijSwitch);
  app.get('/api/modus/overzicht', _handleOverzicht);
  // ITEM-0157 Fase D — PEP-switch read/write.
  app.get ('/api/modus/pep-switch', _handleGetPepSwitch);
  app.post('/api/modus/pep-switch', _handleZetPepSwitch);
  // ITEM-0158 — LR-switch read/write (aansluit-instelling).
  app.get ('/api/modus/lr-switch', _handleGetLrSwitch);
  app.post('/api/modus/lr-switch', _handleZetLrSwitch);
  // ITEM-0115 — test-guard-endpoints (opt-in via TEST_MODUS_RESET_ENABLED).
  app.post('/api/modus/test-begin', _handleTestBegin);
  app.post('/api/modus/test-end',   _handleTestEind);
}

module.exports = {
  mount,
  // Interne helpers voor unit-tests (geen deel van publiek contract).
  _internal: {
    _valideerBody,
    _valideerPartijSwitchBody,
    _bouwOverzicht,
    _handleExternRegistreer,
    _handleOverzicht,
    _handleBulkRegistreer,
    _handlePartijSwitch,
    _bouwNotificatieRecord,
    _bouwRegisterRecord,
    _schrijfAdresboekRecord,
    _adresboekUrl,
    _handleTestBegin,
    _handleTestEind,
    _testResetIngeschakeld,
    // ITEM-0157 Fase D — PEP-switch handlers.
    _handleGetPepSwitch,
    _handleZetPepSwitch,
    // ITEM-0158 — LR-switch handlers.
    _handleGetLrSwitch,
    _handleZetLrSwitch,
  },
};
