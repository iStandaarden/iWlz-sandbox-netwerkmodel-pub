// ═══════════════════════════════════════════════════════════════════
// modus-schakelaar.js — Zone-modus-schakelaar per AGB (ITEM-0094)
// ───────────────────────────────────────────────────────────────────
// Herschrijft — vlak vóór een run — het adresboek-record
// `{AGB}_NOTIFICATIE_TST` (of `{AGB}_REGISTER_TST`) naar het juiste
// doel afhankelijk van de zone:
//
//   Zone 1 (referentie):   REFERENTIE_NOTIFICATIE_ENDPOINT (self-play)
//   Zone 2 (opvang):       externNotificatieEndpoint uit mode-store
//   Zone 2 (bronhouder):   externRegisterEndpoint uit mode-store
//
// De schakelaar volgt het bestaande onboarding-leverancier-patroon:
// eerst PUT (idempotente update); bij HTTP 404 alsnog POST (nieuwe
// record). Zo werkt de schakelaar zonder aanname over de
// startconditie van het adresboek — de sandbox mag verse zijn (record
// bestaat niet) én de sandbox mag na onboarding het record al hebben
// (record bestaat wel).
//
// RACE-CONDITIE (bewuste beperking, memory ITEM-0094 refinement):
//   Twee gelijktijdige runs voor dezelfde AGB kunnen op de
//   adresboek-write klobberen (bv. run A schakelt naar referentie
//   terwijl run B naar extern schakelt). De schakelaar heeft geen
//   blocking lock omdat (a) de LEAN conformiteitstest per definitie
//   lokaal en per leverancier draait, (b) de UI runs sequentieel
//   start, en (c) een run-queue per AGB voegt complexiteit toe zonder
//   proportioneel voordeel. Elke schakel-actie wordt gelogd zodat de
//   klobber traceerbaar is als hij zich toch voordoet.
//
// ── Per-partij routing bij reis-start (ITEM-0117) ─────────────────
// `schakelPartijenVoorReis` generaliseert de schakelaar naar de OVERIGE
// partijen van een casus (ZK-UZOVI + eventueel andere-aanbieder-AGB).
// De leveranciersAgb blijft via `schakelNaarExtern` gaan (bewaart AC-13
// source-inspectie + AGB_NIET_GEONBOARD-tak). Hergebruikt hetzelfde
// `bouwNotificatieRecord`-skelet: de identificator-prefix wordt
// `{UZOVI}_NOTIFICATIE_TST` voor ZK-partijen en `{AGB}_NOTIFICATIE_TST`
// voor andere-aanbieder-partijen. Systeemrollen NOTIFICATIE_BEMIDDELING +
// NOTIFICATIE_LEVERING blijven identiek (memory
// reference_storage_format_schuld_multi_service: één storage-vorm).
// ═══════════════════════════════════════════════════════════════════

'use strict';

const fetchClient = require('./fetch-client');
const modusStore = require('./modus-store');

// ── Adresboek-record-vormen (spec-conforme skeletten) ──────────────
//
// Gespiegeld aan public/js/onboarding-leverancier.js `bouwRecord()` en
// `bouwRecordRegistratie()`. Twee systeemrollen op NOTIFICATIE_TST
// (BEMIDDELING + LEVERING, zie ITEM-0092 en adresboek-README voorbeeld 3);
// één systeemrol REGISTER op REGISTER_TST.

const AUTH_ENDPOINT_NOTIFICATIE = 'http://pep:4004/notificatie';
// ITEM-0166 Fase B2 (AC E3) — De bronhouder-raadpleging is nu PEP-gemedieerd
// (ITEM-0078 vervolgstap): `AUTH_ENDPOINT_REGISTER` wijst naar de PEP-entry
// `http://pep:4004/lr/graphql`. De route-naam is ENTRY-POINT, geen wereld-
// signaal — na Fase C bepaalt de PEP de proxy-target aan de hand van de
// audience-claim in het binnenkomende token (`resourceEndpointuri` uit
// dit adresboek-record). De fail-loud `.invalid`-TLD blijft van toepassing
// voor andere plekken waar een endpoint niet-gewird is; hier is de wire
// afgerond met dit ticket.
const AUTH_ENDPOINT_REGISTER = 'http://pep:4004/lr/graphql';
// Backward-compat alias voor code/tests die de oude naam nog gebruiken.
const AUTH_ENDPOINT_REGISTER_PLACEHOLDER = AUTH_ENDPOINT_REGISTER;
const TOKEN_ENDPOINT = 'http://auth-server:4002/token';

// ═══════════════════════════════════════════════════════════════════
// ITEM-0157 Fase B · vertaalNaarDockerHost
// ───────────────────────────────────────────────────────────────────
// De leverancier mag `http://localhost:*`-adressen registreren. De mode-
// store bewaart die as-is: vanuit de LEVERANCIER-applicatie klopt dat
// adres. De sandbox draait echter in Docker, waar `localhost` de
// container zelf is. Voor UITGAAND verkeer vanuit de sandbox (adresboek-
// writes voor `{AGB}_NOTIFICATIE_TST` en `{AGB}_REGISTER_TST`) vervangen
// we de hostnaam daarom door de host-machine zoals Docker die kent:
// `host.docker.internal` (zelfde advies als op de onboarding-pagina).
// Poort en pad van de leverancier blijven ONGEWIJZIGD.
//
// Overschrijfbaar via `LEVERANCIER_HOST` (bijv. als de leverancier-
// software zelf in een container op het iwlz-network draait).
// Op Linux vereist host.docker.internal een `extra_hosts`-regel
// (`host.docker.internal:host-gateway`); die staat in docker-compose.yml.
//
// De helper laat niet-localhost-URLs ongewijzigd (idempotent). Alleen
// de sandbox-uitgaande schrijf-paden (schakelNaarExtern,
// schakelRegisterNaarExtern, schakelPartijenVoorReis en de aanbieder-
// switch) roepen deze helper aan. De mode-store en het downloadbare
// adresboek (test-adresboek.js) doen dat NIET: daar blijven localhost-
// adressen staan zodat de leverancier zijn eigen software correct kan
// configureren.
// ═══════════════════════════════════════════════════════════════════

const STANDAARD_LEVERANCIER_HOST = 'host.docker.internal';

function leverancierHost() {
  return process.env.LEVERANCIER_HOST || STANDAARD_LEVERANCIER_HOST;
}

function vertaalNaarDockerHost(url, dockerHost = leverancierHost()) {
  if (typeof url !== 'string' || !url) return url;
  let u;
  try { u = new URL(url); } catch { return url; }
  if (u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') return url;
  u.hostname = dockerHost;
  return u.toString();
}

function bouwNotificatieRecord(agb, endpoint) {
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

// ── ITEM-0219 · UZOVI-variant met NOTIFICATIE_INDICATIE (drie rollen) ──
//
// Achtergrond: zorgkantoren (UZOVI-identificatoren, 4 cijfers) zijn
// ontvanger van BR-, LR- én IR-notificaties. Het spec-conforme record
// dat de dynamische adresboek-generator bouwt (`adresboek/src/index.js
// generateZaEntry`) én de seeds voor alle andere UZOVI-entries bevatten
// alle drie systeemrolcodes: NOTIFICATIE_INDICATIE (IR), _BEMIDDELING
// (BR) en _LEVERING (LR).
//
// De schakel-write van `schakelPartijenVoorReis` moet deze drie rollen
// voor UZOVI-partijen behouden. Zorgaanbieders (AGB, 8 cijfers) blijven
// exact twee rollen houden: _BEMIDDELING + _LEVERING. Regressie-guard
// in `onboarding-leverancier.test.js:103-117` legt vast dat AGB nooit
// NOTIFICATIE_INDICATIE mag krijgen; die guard blijft ongewijzigd.
function bouwNotificatieRecordUzowi(uzowi, endpoint) {
  return {
    gegevensdienstId: `${uzowi}_NOTIFICATIE_TST`,
    authorizationEndpoint: { authorizationEndpointuri: AUTH_ENDPOINT_NOTIFICATIE },
    tokenEndpoint:         { tokenEndpointuri: TOKEN_ENDPOINT },
    systeemrollen: [
      { systeemrolcode: 'NOTIFICATIE_INDICATIE',
        resourceEndpoint: { resourceEndpointuri: endpoint } },
      { systeemrolcode: 'NOTIFICATIE_BEMIDDELING',
        resourceEndpoint: { resourceEndpointuri: endpoint } },
      { systeemrolcode: 'NOTIFICATIE_LEVERING',
        resourceEndpoint: { resourceEndpointuri: endpoint } },
    ],
  };
}

function bouwRegisterRecord(agb, endpoint) {
  return {
    gegevensdienstId: `${agb}_REGISTER_TST`,
    // ITEM-0166 Fase B2 (AC E3) — authorizationEndpointuri is de PEP-entry
    // waar de sandbox-consument zijn Bearer-token aan aflevert. De feitelijke
    // proxy-bestemming volgt uit de audience-claim (= resourceEndpointuri
    // hieronder), niet uit de route-naam.
    authorizationEndpoint: { authorizationEndpointuri: AUTH_ENDPOINT_REGISTER },
    tokenEndpoint:         { tokenEndpointuri: TOKEN_ENDPOINT },
    systeemrollen: [
      { systeemrolcode: 'REGISTER',
        resourceEndpoint: { resourceEndpointuri: endpoint } },
    ],
  };
}

// ── Uniciteitstoets (ITEM-0166 Fase C AC C9) ─────────────────────────
//
// Invariant: "één adres, precies één adresboek". De PEP audience-routering
// (Fase C) bouwt Set M (mock-adresboek) en Set S (sandbox-adresboek). Als
// dezelfde `resourceEndpointuri` in beide sets voorkomt, kan de PEP de
// wereld niet eenduidig bepalen. Deze schrijftijdcontrole weigert een
// sandbox-write die zou botsen met een reeds bestaand mock-adres.
//
// De adresboek-service zelf hoeft niet gewijzigd te worden. De controle
// leeft hier omdat alle sandbox-writes via `schrijfAdresboekRecord` gaan.
//
// De mock-adresboek-URL is de basis-URL zonder `/services`; voeg toe.
const MOCK_ADRESBOEK_URL = process.env.MOCK_ADRESBOEK_URL
  || 'http://developer-portaal:3010/mock/adresboek';

async function _mockAdresboekResources(http) {
  const client = http || fetchClient;
  try {
    const resp = await client.get(`${MOCK_ADRESBOEK_URL}/services`, { timeout: 3000 });
    const services = resp.data?.electronicServices || [];
    const set = new Set();
    for (const svc of services) {
      for (const r of (svc.systeemrollen || [])) {
        const uri = r.resourceEndpoint?.resourceEndpointuri;
        if (typeof uri === 'string' && uri) set.add(uri);
      }
    }
    return set;
  } catch (_) {
    // Mock-adresboek onbereikbaar: sla de controle over. Rationale: de
    // schrijftijdcontrole is een extra vangnet; de PEP-runtime-fail-loud
    // (AUDIENCE_NOT_FOUND) blijft de definitieve grens.
    return new Set();
  }
}

// ITEM-0166 Fase C AC C9 — Expliciete uitzondering op de uniciteits-
// invariant. Alleen mock-LR is OPZETTELIJK aanwezig in beide adresboeken:
// de sandbox-runtime-consumers (LR-service) lookuppen de sandbox-mock-LR-
// URL in het sandbox-adresboek als "aanbieder-switch UIT"-default
// (ITEM-0157 AC-13 · `schrijfAanbiederSwitchNaarSandboxAdresboek` zet
// `registerUrl = SANDBOX_MOCK_LR_URL` bij switch UIT). Sinds "echte
// registers leidend" is die default het echte LR (`sandboxLrUrl()`); de
// mock-LR komt alleen nog in het sandbox-adresboek met REGISTER_WERELD=mock.
//
// Waarom alleen LR? De aanbieder-switch werkt UITSLUITEND op AGB-partijen
// (`_isAgbIdentificator`, 8 cijfers, scope-besluit AC-12). CIZ (IR-
// bronhouder) en UZOVI (BR-bronhouder) worden bewust NIET geschakeld — die
// blijven altijd aan de sandbox-kant. Er wordt daarom nooit een mock-IR-
// of mock-BR-URL als `resourceEndpointuri` in het sandbox-adresboek
// geschreven, dus die adressen kunnen ook nooit botsen met de mock-set.
//
// De PEP herkent SANDBOX_MOCK_LR_URL in stap 1 van het drielaags wereld-
// bepalings-mechanisme (Fase C) als een constante-match op
// `resolveMockTarget('lr')` — resulterend in mock-wereld — zonder Set S-
// opzoeking. Er ontstaat dus geen conflict: de wereld-bepaling is
// eenduidig ook al staat het adres in beide adresboeken.
//
// De literal is in-file gedupliceerd (SANDBOX_MOCK_LR_URL is verderop
// gedefinieerd) om circulaire hoisting-verwarring te voorkomen.
const _TOEGESTANE_OVERLAP_URLS = new Set([
  'http://developer-portaal:3010/mock/lr/graphql',
]);

// ── Idempotente PUT-of-POST helper ──────────────────────────────────
//
// De schakelaar moet werken ongeacht of het record al bestaat. Volgorde:
//   1. Uniciteitstoets (Fase C AC C9): weiger als een `resourceEndpointuri`
//      van dit record al in het mock-adresboek voorkomt.
//   2. PUT /services/:id met de complete record-body.
//   3. Bij HTTP 404 (record bestaat nog niet): POST /services met
//      dezelfde body om het te creëren.
//
// fetchClient throwt (net als fetchClient) bij non-2xx: gebruik `validateStatus` zodat we het 404-
// pad zelf kunnen afhandelen zonder try/catch-nesting.
async function schrijfAdresboekRecord({ adresboekUrl, record, http }) {
  const client = http || fetchClient;
  const id = record.gegevensdienstId;

  // Uniciteitstoets: sandbox-writes mogen geen mock-resource-URL raken.
  // Alleen actief wanneer de doel-URL NIET zelf een mock-adresboek is.
  // Uitzondering: `_TOEGESTANE_OVERLAP_URLS` (sandbox-runtime-defaults die
  // met opzet naar de mock-URL wijzen; wereld-bepaling blijft eenduidig
  // via stap 1 constante-match).
  if (adresboekUrl !== MOCK_ADRESBOEK_URL) {
    const mockSet = await _mockAdresboekResources(client);
    if (mockSet.size > 0) {
      for (const r of (record.systeemrollen || [])) {
        const uri = r.resourceEndpoint?.resourceEndpointuri;
        if (uri && mockSet.has(uri) && !_TOEGESTANE_OVERLAP_URLS.has(uri)) {
          const err = new Error(
            `Weigering — resourceEndpointuri '${uri}' bestaat al in het mock-adresboek. ` +
            `Invariant "één adres, precies één adresboek" (ITEM-0166 Fase C AC C9) ` +
            `verhindert dat dit adres ook in het sandbox-adresboek verschijnt.`,
          );
          err.code = 'ADRES_BOTST_MET_MOCK';
          throw err;
        }
      }
    }
  }

  const putResp = await client.put(
    `${adresboekUrl}/services/${encodeURIComponent(id)}`,
    record,
    { validateStatus: (s) => (s >= 200 && s < 300) || s === 404 },
  );
  if (putResp.status === 404) {
    await client.post(`${adresboekUrl}/services`, record);
  }
}

// ── Publieke schakel-acties ────────────────────────────────────────

/**
 * Zet {AGB}_NOTIFICATIE_TST op de referentie-ontvanger (Zone 1).
 * @param {string} agb
 * @param {{adresboekUrl: string, http?: object, logger?: object}} opts
 */
async function schakelNaarReferentie(agb, opts) {
  const endpoint = modusStore.REFERENTIE_NOTIFICATIE_ENDPOINT;
  const record = bouwNotificatieRecord(agb, endpoint);
  await schrijfAdresboekRecord({
    adresboekUrl: opts.adresboekUrl,
    record,
    http: opts.http,
  });
  (opts.logger || console).log(
    `[modus-schakelaar] AGB ${agb}: modus=referentie, adresboek bijgewerkt ` +
    `(${record.gegevensdienstId} → ${endpoint})`,
  );
}

/**
 * Zet {AGB}_NOTIFICATIE_TST op de extern-endpoint uit de mode-store (Zone 2).
 * Gooit een AGB_NIET_GEONBOARD-error als de mode-store geen extern-endpoint
 * kent voor deze AGB — de aanroeper (server.js) vertaalt dat naar HTTP 400.
 * @param {string} agb
 * @param {{adresboekUrl: string, http?: object, logger?: object}} opts
 */
async function schakelNaarExtern(agb, opts) {
  const doelen = modusStore.getExternDoelen(agb);
  if (!doelen || !doelen.externNotificatieEndpoint) {
    const err = new Error(
      `AGB ${agb} is niet geonboard — stel het externe adres in via het onboarding-overzicht.`,
    );
    err.code = 'AGB_NIET_GEONBOARD';
    throw err;
  }
  // ITEM-0157 Fase B: mode-store bewaart localhost as-is; op de
  // sandbox-uitgaande write-kant vertalen we localhost → leverancier-host
  // (host.docker.internal). Poort en pad blijven behouden.
  const endpoint = vertaalNaarDockerHost(doelen.externNotificatieEndpoint);
  const record = bouwNotificatieRecord(agb, endpoint);
  await schrijfAdresboekRecord({
    adresboekUrl: opts.adresboekUrl,
    record,
    http: opts.http,
  });
  (opts.logger || console).log(
    `[modus-schakelaar] AGB ${agb}: modus=extern, adresboek bijgewerkt ` +
    `(${record.gegevensdienstId} → ${endpoint})`,
  );
}

/**
 * Zet {AGB}_REGISTER_TST op de extern-register-endpoint uit de mode-store
 * (Zone 2 bronhouder-run). No-op als de mode-store geen register-endpoint
 * kent voor deze AGB (mode-store kan gevuld zijn met alleen een
 * notificatie-endpoint; de leverancier registreert LR-endpoint apart).
 * @param {string} agb
 * @param {{adresboekUrl: string, http?: object, logger?: object}} opts
 */
async function schakelRegisterNaarExtern(agb, opts) {
  const doelen = modusStore.getExternDoelen(agb);
  if (!doelen || !doelen.externRegisterEndpoint) {
    (opts.logger || console).log(
      `[modus-schakelaar] AGB ${agb}: modus=extern (register), geen register-endpoint ` +
      `in mode-store — schakelaar is no-op. Adresboek-record blijft ongewijzigd.`,
    );
    return;
  }
  // localhost → leverancier-host, net als bij het notificatie-endpoint.
  const endpoint = vertaalNaarDockerHost(doelen.externRegisterEndpoint);
  const record = bouwRegisterRecord(agb, endpoint);
  await schrijfAdresboekRecord({
    adresboekUrl: opts.adresboekUrl,
    record,
    http: opts.http,
  });
  (opts.logger || console).log(
    `[modus-schakelaar] AGB ${agb}: modus=extern (register), adresboek bijgewerkt ` +
    `(${record.gegevensdienstId} → ${endpoint})`,
  );
}

/**
 * Zet {AGB}_REGISTER_TST terug op het Leveringsregister van de sandbox, na
 * het verwijderen van een registratie met eigen LR-adres.
 * @param {string} agb
 * @param {{adresboekUrl: string, http?: object, logger?: object}} opts
 */
async function schakelRegisterNaarSandbox(agb, opts) {
  const endpoint = sandboxLrUrl();
  const record = bouwRegisterRecord(agb, endpoint);
  await schrijfAdresboekRecord({
    adresboekUrl: opts.adresboekUrl,
    record,
    http: opts.http,
  });
  (opts.logger || console).log(
    `[modus-schakelaar] AGB ${agb}: modus=sandbox (register), adresboek bijgewerkt ` +
    `(${record.gegevensdienstId} → ${endpoint})`,
  );
}

// ── Per-partij schakelaar bij reis-start (ITEM-0117) ────────────────
//
// SANDBOX-ontvangst-endpoint = de bronhouder-ontvanger van het developer-
// portaal. Interne Docker-naam: alle sandbox-services (BR/IR/LR) sturen
// vanuit het Docker-netwerk hun notificaties hier naartoe. Voor het echte
// pad (mode=echt) betekent dit: de sandbox → sandbox notificatie landt
// altijd in de reis-engine. Alleen bij override `speelIkOok:true` gaat
// het adres naar het geonboarde leverancier-endpoint uit de mode-store.
const SANDBOX_ONTVANG_ENDPOINT =
  'http://developer-portaal:3010/api/bronhouder/ontvang-notificatie';

/**
 * Schrijf per NIET-leveranciersAgb-partij van een reis het spec-conforme
 * `{identificator}_NOTIFICATIE_TST`-record. De leveranciersAgb-partij
 * wordt hier bewust overgeslagen — die is al door `schakelNaarExtern`
 * aan het extern-endpoint van de leverancier gekoppeld (server.js
 * `/api/reis/start`).
 *
 * Bestemming per partij:
 *   - override.speelIkOok === true  → leverancier-endpoint (extern, uit
 *                                      mode-store van de leveranciersAgb)
 *   - anders                        → SANDBOX_ONTVANG_ENDPOINT
 *
 * @param {Array<{rol:string, identificator:string, identificatorType:string, defaultBestemming:string}>} partijen
 *        Complete `partijen[]` uit de reis-definitie (leveranciersAgb wordt
 *        overgeslagen; overige partijen worden achtereenvolgens geschreven).
 * @param {object} opts
 * @param {string} opts.adresboekUrl
 * @param {string} opts.leveranciersAgb  AGB waarvoor mode-store het extern-
 *        endpoint bewaart. Nodig voor speelIkOok-overrides.
 * @param {Array<{identificator:string, speelIkOok:boolean}>} [opts.partijOverrides]
 * @param {object} [opts.http]    fetchClient-achtige client (unit-tests injecteren mock)
 * @param {object} [opts.logger]
 */
async function schakelPartijenVoorReis(partijen, opts) {
  if (!Array.isArray(partijen)) {
    throw new Error('schakelPartijenVoorReis: partijen (array) verplicht');
  }
  if (!opts || typeof opts.adresboekUrl !== 'string') {
    throw new Error('schakelPartijenVoorReis: opts.adresboekUrl (string) verplicht');
  }
  const logger = opts.logger || console;

  // Overrides indexeren op identificator (last-one-wins voor duplicaten).
  const overrideMap = new Map();
  for (const o of (opts.partijOverrides || [])) {
    if (o && typeof o.identificator === 'string') {
      overrideMap.set(o.identificator, o.speelIkOok === true);
    }
  }

  // Leverancier-endpoint alleen ophalen als er tenminste één actieve
  // override is; anders zou een pure-sandbox-reis onnodig de mode-store
  // hydrateren.
  let leverancierEndpoint = null;
  const heeftActieveOverride = [...overrideMap.values()].some((v) => v);
  if (heeftActieveOverride && typeof opts.leveranciersAgb === 'string') {
    const doelen = modusStore.getExternDoelen(opts.leveranciersAgb);
    if (doelen && doelen.externNotificatieEndpoint) {
      // ITEM-0157 Fase B: localhost → leverancier-host op sandbox-uitgaande write.
      leverancierEndpoint = vertaalNaarDockerHost(doelen.externNotificatieEndpoint);
    }
  }

  for (const partij of partijen) {
    if (!partij || partij.rol === 'leveranciersAgb') continue;
    if (typeof partij.identificator !== 'string' || !partij.identificator) {
      throw new Error(
        `schakelPartijenVoorReis: partij zonder identificator: ${JSON.stringify(partij)}`,
      );
    }

    let doelEndpoint;
    let bestemming;
    if (overrideMap.get(partij.identificator) === true && leverancierEndpoint) {
      doelEndpoint = leverancierEndpoint;
      bestemming   = 'leverancier (override)';
    } else {
      doelEndpoint = SANDBOX_ONTVANG_ENDPOINT;
      bestemming   = 'sandbox';
    }

    // ITEM-0219 — rolbewuste rollijst.
    //   AGB-partij (8 cijfers, zorgaanbieder) → twee rollen
    //   (NOTIFICATIE_BEMIDDELING + NOTIFICATIE_LEVERING).
    //   Niet-AGB (UZOVI/zorgkantoor) → drie rollen (idem + NOTIFICATIE_INDICATIE),
    //   zodat IR-notificaties naar het zorgkantoor niet meer
    //   SYSTEEMROL_NIET_GEVONDEN krijgen bij de adresboek-lookup.
    const bouwer = _isAgbIdentificator(partij.identificator)
      ? bouwNotificatieRecord
      : bouwNotificatieRecordUzowi;
    const record = bouwer(partij.identificator, doelEndpoint);
    await schrijfAdresboekRecord({
      adresboekUrl: opts.adresboekUrl,
      record,
      http: opts.http,
    });
    logger.log(
      `[modus-schakelaar] partij rol=${partij.rol} ${partij.identificatorType}=${partij.identificator}: ` +
      `bestemming=${bestemming}, adresboek bijgewerkt ` +
      `(${record.gegevensdienstId} → ${doelEndpoint})`,
    );
  }
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0157 · Fase C — aanbieder-switch schrijft BEIDE records naar
// het sandbox-runtime-adresboek
// ───────────────────────────────────────────────────────────────────
// Wanneer de leverancier in de reis-UI "ik speel AGB X ook zelf" omzet
// (POST /api/modus/partij-switch), MOET de sandbox-eigen routing (BR/
// IR/LR die op http://adresboek:4000 lookupt) meebewegen:
//
//   - `{AGB}_NOTIFICATIE_TST` — bestemming van notificaties naar de
//     aanbieder. Aan → leverancier-endpoint; uit → sandbox-ontvanger.
//   - `{AGB}_REGISTER_TST`    — bestemming van LR-raadplegingen naar
//     de aanbieder. Aan → leverancier-endpoint; uit → sandbox-mock
//     LR-route (`http://developer-portaal:3010/mock/lr/graphql`).
//
// UZOVI (zorgkantoor) beweegt NIET mee: het zorgkantoor staat altijd
// aan de sandbox-kant (scope-besluit AC-12). Discriminatie op AGB-
// formaat (8 cijfers) i.p.v. UZOVI (4 cijfers).
//
// Prioriteitsvolgorde voor de leverancier-URL (identiek aan
// bouwTestAdresboek tak a/b):
//   (a) eigen onboarding van de AGB zelf → eigen extern-endpoint
//   (b) partij-switch leveranciersAgb-endpoint
//
// Fase B-vertaallaag `vertaalNaarDockerHost` wordt hier toegepast: als
// het leverancier-endpoint localhost bevat, wordt het naar de leverancier-
// host (host.docker.internal) vertaald (poort/pad behouden). Dat is essentieel omdat het sandbox-
// runtime-adresboek gelezen wordt door services in het docker-netwerk.
// ═══════════════════════════════════════════════════════════════════

// Sandbox-mock LR-graphql route (identiek aan test-adresboek.js
// mockBase/lr/graphql). Interne Docker-URL — het sandbox-runtime-
// adresboek is voor interne consumers.
const SANDBOX_MOCK_LR_URL = 'http://developer-portaal:3010/mock/lr/graphql';

// Sandbox-kant default voor `{AGB}_REGISTER_TST` wanneer de leverancier
// geen eigen LR heeft: sinds "echte registers leidend" het echte LR
// (REGISTER_WERELD=mock → weer de mock-LR). Zie register-wereld.js.
function sandboxLrUrl() {
  return require('./register-wereld').resourceUrl('lr');
}

function _isAgbIdentificator(identificator) {
  return typeof identificator === 'string' && /^\d{8}$/.test(identificator);
}

function _bepaalLeverancierEndpoints(identificator, leveranciersAgb, storeLookup) {
  // Retourneert `{ notif, register }` waar beide waarden EITHER een
  // host-bereikbare URL van de leverancier zijn (mode-store), OR null.
  // Tak (a) — eigen onboarding van de AGB heeft voorrang op tak (b).
  const lookup = (typeof storeLookup === 'function') ? storeLookup : null;
  const uit = { notif: null, register: null };
  if (!lookup) return uit;

  let eigen = null;
  try { eigen = lookup(identificator); } catch (_) { eigen = null; }
  if (eigen && typeof eigen.externNotificatieEndpoint === 'string') {
    uit.notif = eigen.externNotificatieEndpoint;
  }
  if (eigen && typeof eigen.externRegisterEndpoint === 'string') {
    uit.register = eigen.externRegisterEndpoint;
  }
  if (uit.notif && uit.register) return uit;

  // Tak (b) — leveranciersAgb-endpoint voor ontbrekende velden.
  if (typeof leveranciersAgb === 'string' && leveranciersAgb) {
    let lev = null;
    try { lev = lookup(leveranciersAgb); } catch (_) { lev = null; }
    if (lev && !uit.notif && typeof lev.externNotificatieEndpoint === 'string') {
      uit.notif = lev.externNotificatieEndpoint;
    }
    if (lev && !uit.register && typeof lev.externRegisterEndpoint === 'string') {
      uit.register = lev.externRegisterEndpoint;
    }
  }
  return uit;
}

/**
 * Schrijf beide records ({AGB}_NOTIFICATIE_TST + {AGB}_REGISTER_TST)
 * naar het sandbox-runtime-adresboek. Voor UZOVI-identifiers is dit
 * een no-op met warn-log (scope-besluit AC-12).
 *
 * @param {string} identificator          AGB (8 cijfers verwacht)
 * @param {boolean} speelIkOok            true → leverancier-endpoint;
 *                                        false → sandbox-defaults
 * @param {object} opts
 * @param {string} [opts.leveranciersAgb] context voor tak-(b)-lookup
 * @param {string} opts.adresboekUrl      sandbox-adresboek-URL
 * @param {object} [opts.http]            fetchClient-achtige client (unit-tests)
 * @param {object} [opts.logger]
 */
async function schrijfAanbiederSwitchNaarSandboxAdresboek(identificator, speelIkOok, opts) {
  const logger = (opts && opts.logger) || console;
  if (!identificator || typeof identificator !== 'string') {
    logger.warn('[modus-schakelaar] schrijfAanbiederSwitchNaarSandboxAdresboek: identificator ontbreekt; overgeslagen.');
    return { geschreven: [] };
  }
  if (!_isAgbIdentificator(identificator)) {
    // Scope AC-12: UZOVI (of andere non-AGB) beweegt NIET mee. Log en
    // return zonder writes.
    logger.log(
      `[modus-schakelaar] aanbieder-switch: ${identificator} is geen AGB (8 cijfers) — ` +
      `geen sandbox-adresboek-write (UZOVI/andere partij blijft aan sandbox-kant).`,
    );
    return { geschreven: [] };
  }
  const adresboekUrl = opts && opts.adresboekUrl;
  if (!adresboekUrl || typeof adresboekUrl !== 'string') {
    logger.warn(
      '[modus-schakelaar] schrijfAanbiederSwitchNaarSandboxAdresboek: adresboekUrl ontbreekt; overgeslagen.',
    );
    return { geschreven: [] };
  }

  let notifUrl;
  let registerUrl;
  if (speelIkOok === true) {
    // Leverancier-URLs opzoeken via mode-store (tak a/b) + vertaallaag.
    const eps = _bepaalLeverancierEndpoints(
      identificator,
      opts.leveranciersAgb || null,
      modusStore.getExternDoelen,
    );
    notifUrl    = vertaalNaarDockerHost(eps.notif)    || SANDBOX_ONTVANG_ENDPOINT;
    registerUrl = vertaalNaarDockerHost(eps.register) || sandboxLrUrl();
  } else {
    notifUrl    = SANDBOX_ONTVANG_ENDPOINT;
    registerUrl = sandboxLrUrl();
  }

  const notifRec    = bouwNotificatieRecord(identificator, notifUrl);
  const registerRec = bouwRegisterRecord(identificator, registerUrl);

  try {
    await schrijfAdresboekRecord({ adresboekUrl, record: notifRec,    http: opts.http });
    await schrijfAdresboekRecord({ adresboekUrl, record: registerRec, http: opts.http });
    logger.log(
      `[modus-schakelaar] aanbieder-switch sandbox-adresboek: ${identificator} ` +
      `(speelIkOok=${speelIkOok}) → notif=${notifUrl}, register=${registerUrl}`,
    );
    return { geschreven: [notifRec.gegevensdienstId, registerRec.gegevensdienstId] };
  } catch (err) {
    logger.warn(
      `[modus-schakelaar] sandbox-adresboek-write voor ${identificator} mislukt: ${err.message}; ` +
      'mode-store blijft correct.',
    );
    return { geschreven: [], fout: err.message };
  }
}

module.exports = {
  schakelNaarReferentie,
  schakelNaarExtern,
  schakelRegisterNaarExtern,
  schakelRegisterNaarSandbox,
  schakelPartijenVoorReis,
  // ITEM-0157 Fase B — localhost↔leverancier-host-vertaallaag (pure helper).
  vertaalNaarDockerHost,
  // ITEM-0157 Fase C — aanbieder-switch schrijft beide records naar sandbox.
  schrijfAanbiederSwitchNaarSandboxAdresboek,
  // interne helpers geëxporteerd voor unit-tests
  _internal: {
    bouwNotificatieRecord,
    // ITEM-0219 — UZOVI-variant met drie rollen (inclusief NOTIFICATIE_INDICATIE).
    bouwNotificatieRecordUzowi,
    bouwRegisterRecord,
    schrijfAdresboekRecord,
    AUTH_ENDPOINT_NOTIFICATIE,
    AUTH_ENDPOINT_REGISTER_PLACEHOLDER,
    AUTH_ENDPOINT_REGISTER,
    TOKEN_ENDPOINT,
    MOCK_ADRESBOEK_URL,
    _mockAdresboekResources,
    _TOEGESTANE_OVERLAP_URLS,
    SANDBOX_ONTVANG_ENDPOINT,
    SANDBOX_MOCK_LR_URL,
    sandboxLrUrl,
    // ITEM-0157 Fase B — doel-host voor localhost-adressen.
    leverancierHost,
    STANDAARD_LEVERANCIER_HOST,
    // ITEM-0157 Fase C — discriminator + tak-(a)/(b)-resolver.
    _isAgbIdentificator,
    _bepaalLeverancierEndpoints,
  },
};
