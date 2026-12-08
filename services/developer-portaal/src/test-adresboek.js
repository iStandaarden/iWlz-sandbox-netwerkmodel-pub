// ═══════════════════════════════════════════════════════════════════
// test-adresboek.js — Download-test-adresboek generator (spec-conform)
// ───────────────────────────────────────────────────────────────────
// Server-side generatie van een gecureerde adresboek-kopie in exact het
// `iwlz_services.json`-format (iwlz-specs/adresboek/README.md). De
// leverancier neemt deze in zijn eigen lokale adresboek op zodat zijn
// software ontvangers/registers naar de sandbox resolvet.
//
// ITEM-0157 — spec-conform herontwerp (2026-07-17):
// -------------------------------------------------------------------
// De negen vroeger geleverde constructen (`MOCK-BR_REGISTER_TST`,
// `PEP-MOCK-IR_REGISTER_TST`, `PEP-OPVANG-LR_REGISTER_TST` c.s.) zijn
// GEEN spec-conforme diensten. Volgens iwlz-specs/adresboek/README.md
// §1 OrganisatieID mag het segment vóór de eerste `_` uitsluitend
// gelijk zijn aan `CIZ`, een AGB-code (8 cijfers, zorgaanbieder) of een
// UZOVI-code (4 cijfers, zorgkantoor). Een leverancier kan
// `MOCK-BR_REGISTER_TST` nooit resolven met zijn eigen software.
//
// Vanaf ITEM-0157 emit deze generator UITSLUITEND spec-conforme
// entries:
//   - `CIZ_REGISTER_TST`          — IR-bronhouder CIZ (1×)
//   - `{UZOVI}_REGISTER_TST`      — BR-bronhouder per zorgkantoor uit de
//                                    casuïstiek (5501, 5504, 5508, 5515, 5525)
//   - `{UZOVI}_NOTIFICATIE_TST`   — ZK-notificatie-ontvanger per zorgkantoor
//                                    met TWEE systeemrollen
//                                    (NOTIFICATIE_BEMIDDELING +
//                                    NOTIFICATIE_LEVERING, project-
//                                    extensie voor LR-notificaties).
//   - `{AGB}_REGISTER_TST`        — 18× LR-bronhouder per aanbieder
//   - `{AGB}_NOTIFICATIE_TST`     — 18× notificatie-ontvanger per aanbieder
//
// Totaal 1 + 2 × 5 UZOVI + 2 × 18 AGB = 47 records. De mock- en PEP-opvang-URLs die vroeger een eigen
// dienst hadden bewegen naar de endpoint-waarden ín die spec-conforme
// records: `authorizationEndpointuri` (PEP-URL bij PEP-aan; direct de
// mock bij PEP-uit) en `resourceEndpointuri` (mock-URL bij PEP-aan;
// gelijk aan authorization bij PEP-uit).
//
// ITEM-0157 · Fase D — PEP-switch als journey-brede keuze:
// -------------------------------------------------------------------
// De vijfde parameter `pepAan` (default `true`) bepaalt de endpoint-
// structuur van elk record:
//
//   pepAan=true  (spec-conform, RFC0014 volledige OAuth-flow):
//     - authorizationEndpointuri = PEP-URL (bijv.
//       `http://{host}:4004/ir-opvang/graphql` voor CIZ_REGISTER_TST,
//       `http://{host}:4004/notificatie` voor notificatie-records).
//     - resourceEndpointuri      = mock-URL of leverancier-URL achter
//       de PEP (bijv. `http://{host}:3010/mock/ir/graphql`).
//     - tokenEndpointuri         = auth-server-URL
//       (`http://{host}:4002/token`).
//
//   pepAan=false (directe call, geen PEP, geen token):
//     - authorizationEndpointuri = resourceEndpointuri (direct de resource).
//     - resourceEndpointuri      = mock-URL / leverancier-URL / sandbox-
//       ontvanger, zoals PEP-aan.
//     - tokenEndpointuri         = auth-server-URL (blijft niet-leeg
//       voor spec-conforme schema-vorm; leverancier gebruikt hem niet
//       bij PEP-uit).
//
// Spec-basis: iwlz-specs/adresboek/README.md schema-tabel:
//   authorizationEndpoint = PEP Endpoint
//   tokenEndpoint         = Autorisatieserver endpoint
//   resourceEndpoint      = Resource server Endpoint
//
// De PEP-switch persisteert server-side in de mode-store
// (`modus-store.getPepSwitch()`) en wordt door `/api/modus/pep-switch`
// aangestuurd (modus-routes.js). De handler leest hem lui bij elke
// download-request.
//
// Ontwerpprincipes:
//   - Host-bereikbaar: alle URLs op basis van `req.headers.host`. Als
//     de leverancier het portaal via `localhost:3010` benadert, komen
//     alle URLs ook op `localhost:...`.
//   - Geen interne Docker-namen (bemiddelingsregister:3003, pep:4004,
//     auth-server:4002, developer-portaal:3010). Extra defense: als de
//     mode-store een leverancier-endpoint bevat dat een interne Docker-
//     naam gebruikt, valt de generator terug op de sandbox-ontvanger.
//
// Onderscheid met services/adresboek/data/iwlz_services.json:
//   Dat is het RUNTIME-adresboek van de sandbox (interne Docker-namen,
//   voor sandbox → sandbox verkeer). Blijft ongewijzigd. Dit endpoint
//   levert een APARTE, host-bereikbare kopie voor de leverancier.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const { AANBIEDERS } = require('./fixtures/registry');

// Zorgkantoren (UZOVI) uit de casuïstiek: verantwoordelijk of uitvoerend
// zorgkantoor in de BR-testdata. Per UZOVI een {UZOVI}_REGISTER_TST (BR-
// bronhouder) en een {UZOVI}_NOTIFICATIE_TST. Software zoekt het BR-record
// op via de afzenderID (UZOVI) van de notificatie; vroeger stond alleen
// 5508 erin, waardoor casussen bij andere zorgkantoren niet te resolven waren.
function casusUzovis() {
  const br = require('./fixtures/br');
  const s = new Set();
  for (const b of br.bemiddelingen || []) if (b && b.verantwoordelijkZorgkantoor) s.add(String(b.verantwoordelijkZorgkantoor));
  for (const b of br.bemiddelingspecificaties || []) if (b && b.uitvoerendZorgkantoor) s.add(String(b.uitvoerendZorgkantoor));
  return [...s].filter((u) => /^\d{4}$/.test(u)).sort();
}
const UZOVIS = casusUzovis();

// Extract hostnaam (zonder poort) uit de Host-header. Als de Host-header
// `localhost:3010` bevat, geven we `localhost` terug. Fallback naar
// `localhost` als de header ontbreekt.
function parseHostnaam(hostHeader) {
  if (!hostHeader || typeof hostHeader !== 'string') return 'localhost';
  const withoutPort = hostHeader.split(':')[0];
  return withoutPort || 'localhost';
}

// Canonieke bron: `public/js/lean-vinkje.js` SANDBOX_INTERNE_HOSTS. Elke
// wijziging aan één van beide lijsten MOET aan de andere kant meelopen;
// de drift-guard-test in `test-adresboek.test.js` faalt hard bij divergentie.
//
// Alleen sandbox-eigen hosts staan hier; elke andere host (ook leverancier-
// software in een eigen container) telt als extern.
const INTERNE_HOST_NAMEN = [
  'developer-portaal',
  'adresboek',
  'auth-server',
  'pep',
  'pdp',
  'bemiddelingsregister',
  'indicatieregister',
  'leveringsregister',
  'zorgaanbieder-portaal',
];

function bevatInterneHost(url) {
  if (typeof url !== 'string') return false;
  for (const naam of INTERNE_HOST_NAMEN) {
    if (new RegExp(`://${naam}(?::\\d+)?(?:/|$)`).test(url)) return true;
  }
  return false;
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0157 AC-1 · Drift-vangnet regex voor gegevensdienstId-opbouw
// ───────────────────────────────────────────────────────────────────
// Spec: iwlz-specs/adresboek/README.md §1 OrganisatieID en §2/§3.
// OrganisatieID mag ALLEEN `CIZ` | UZOVI (4 cijfers) | AGB (8 cijfers).
// Functionaliteit: REGISTER | NOTIFICATIE | MELDING.
// Omgeving: PRD | TST | ACC.
// Separator: `_` (uit de drie spec-voorbeelden — zie QA-refinement §A).
// ═══════════════════════════════════════════════════════════════════
const GEGEVENSDIENST_ID_REGEX =
  /^(CIZ|\d{4}|\d{8})_(REGISTER|NOTIFICATIE|MELDING)_(PRD|TST|ACC)$/;

/**
 * Bouw de complete test-adresboek payload op basis van host + poorten uit
 * env (met dev-defaults zoals in CLAUDE.md `docker-compose.yml`).
 *
 * @param {string} hostnaam                — hostnaam uit de Host-header (zonder poort)
 * @param {object} [ports]                 — poort-overrides
 * @param {function} [getExternDoelen]     — optionele mode-store-lookup
 *   `(agb: string) => { externNotificatieEndpoint, externRegisterEndpoint } | null`
 * @param {function} [getAllePartijSwitches] — optionele partij-switch-lookup
 * @param {boolean} [pepAan=true]          — journey-brede PEP-switch (ITEM-0157 Fase D).
 *   `true`  → authorizationEndpoint = PEP-URL, resourceEndpoint = mock/leverancier-URL.
 *   `false` → authorizationEndpoint == resourceEndpoint (directe call, geen PEP).
 */
function bouwTestAdresboek(
  hostnaam,
  ports = {},
  getExternDoelen = null,
  getAllePartijSwitches = null,
  pepAan = true,
) {
  const dev  = ports.DEV_HOST_PORT  || '3010';
  const auth = ports.AUTH_HOST_PORT || '4002';
  const pep  = ports.PEP_HOST_PORT  || '4004';
  const mockBase = `http://${hostnaam}:${dev}/mock`;
  // Resource-URL's van de registers voor de leverancier. Via PEP: de echte
  // registers zoals ze vanaf de host bereikbaar zijn (de PEP vertaalt
  // localhost:<registerpoort> naar het interne register). Direct (geen PEP):
  // de voorbeelddata van het developer-portaal — een echt register is zonder
  // PEP niet bereikbaar. REGISTER_WERELD=mock houdt ook Via PEP op de mock.
  const echt = pepAan === true && require('./register-wereld').registerWereld() === 'echt';
  const registerResource = {
    ir: echt ? `http://${hostnaam}:${ports.IR_HOST_PORT || '4001'}/graphql` : `${mockBase}/ir/graphql`,
    br: echt ? `http://${hostnaam}:${ports.BR_HOST_PORT || '3003'}/graphql` : `${mockBase}/br/graphql`,
    lr: echt ? `http://${hostnaam}:${ports.LR_HOST_PORT || '3006'}/graphql` : `${mockBase}/lr/graphql`,
  };
  const pepBase  = `http://${hostnaam}:${pep}`;
  const authUrl  = `http://${hostnaam}:${auth}/token`;
  const bronhouderOntvangerUrl = `http://${hostnaam}:${dev}/api/bronhouder/ontvang-notificatie`;
  // PEP-notificatie-endpoint per RFC0014 / iwlz-specs/adresboek/README.md
  // (single PEP-notificatie route in de sandbox voor alle bronhouders).
  const pepNotificatieUrl = `${pepBase}/notificatie`;

  const services = [];

  // Helper: bouw endpoint-tuple conform PEP-switch. De caller levert:
  //   - pepAuth: de auth-URL wanneer PEP AAN staat (bijv. de opvang-route).
  //   - resource: de resource-URL (mock / leverancier / sandbox-ontvanger).
  // Bij PEP UIT: authorizationEndpoint == resourceEndpoint == resource.
  //
  // AC-5 (spec-conforme drie-velden): tokenEndpointuri is altijd
  // gevuld met de auth-server-URL. AC-18 laat een lege string toe voor
  // pepAan=false; we kiezen bewust voor de auth-URL zodat het schema-
  // veld niet-leeg blijft en de leverancier eventueel later dezelfde
  // record met PEP-aan kan gebruiken zonder tokenEndpoint te verrijken.
  function endpointTuple(pepAuth, resource) {
    if (pepAan === true) {
      return {
        authorizationEndpoint: { authorizationEndpointuri: pepAuth },
        tokenEndpoint:         { tokenEndpointuri: authUrl },
        resource,
      };
    }
    return {
      authorizationEndpoint: { authorizationEndpointuri: resource },
      tokenEndpoint:         { tokenEndpointuri: authUrl },
      resource,
    };
  }

  // ── CIZ_REGISTER_TST — IR-bronhouder CIZ (1×) ───────────────────
  //
  // pepAan=true : auth = PEP /ir-opvang/graphql, resource = echt IR (host-poort)
  // pepAan=false: auth = resource = mock /ir/graphql
  {
    const t = endpointTuple(`${pepBase}/ir-opvang/graphql`, registerResource.ir);
    services.push({
      description:      pepAan
        ? 'TEST-ADRESBOEK - IR-bronhouder CIZ via PEP-opvang (echt Indicatieregister)'
        : 'TEST-ADRESBOEK - IR-bronhouder CIZ direct (mock, geen PEP)',
      gegevensdienstId: 'CIZ_REGISTER_TST',
      weergavenaam:     pepAan ? 'TEST - IR CIZ via PEP' : 'TEST - IR CIZ direct',
      authorizationEndpoint: t.authorizationEndpoint,
      tokenEndpoint:         t.tokenEndpoint,
      systeemrollen: [{
        systeemrolcode:   'REGISTER',
        resourceEndpoint: { resourceEndpointuri: t.resource },
      }],
    });
  }

  // ── {UZOVI}_REGISTER_TST — BR-bronhouder per zorgkantoor ──────────
  for (const uzovi of UZOVIS) {
    const t = endpointTuple(`${pepBase}/br-opvang/graphql`, registerResource.br);
    services.push({
      description:      pepAan
        ? `TEST-ADRESBOEK - BR-bronhouder ZK-UZOVI ${uzovi} via PEP-opvang (echt Bemiddelingsregister)`
        : `TEST-ADRESBOEK - BR-bronhouder ZK-UZOVI ${uzovi} direct (mock, geen PEP)`,
      gegevensdienstId: `${uzovi}_REGISTER_TST`,
      weergavenaam:     pepAan ? `TEST - BR ZK ${uzovi} via PEP` : `TEST - BR ZK ${uzovi} direct`,
      authorizationEndpoint: t.authorizationEndpoint,
      tokenEndpoint:         t.tokenEndpoint,
      systeemrollen: [{
        systeemrolcode:   'REGISTER',
        resourceEndpoint: { resourceEndpointuri: t.resource },
      }],
    });
  }

  // ── ITEM-0129 · Partij-switch snapshot (1× buiten de aanbieder-loop) ─
  //
  // Prioriteitsvolgorde per AGB voor `notifUrl`:
  //   (a) eigen onboarding gevonden via `getExternDoelen(agb)` en host-
  //       bereikbaar → eigen extern-endpoint.
  //   (b) partij-switch met `speelIkOok:true` voor deze AGB én de
  //       `leveranciersAgb` uit de switch is geonboard → dat endpoint.
  //   (c) anders → sandbox-ontvanger.
  let switchesSnapshot = null;
  if (typeof getAllePartijSwitches === 'function') {
    try {
      const raw = getAllePartijSwitches();
      if (raw && typeof raw === 'object') switchesSnapshot = raw;
    } catch (err) {
      console.warn(`[test-adresboek] getAllePartijSwitches faalde: ${err.message}`);
    }
  }

  // ── ITEM-0128 · Per-AGB {AGB}_REGISTER_TST + {AGB}_NOTIFICATIE_TST ─────
  //
  // Loop over alle 18 AANBIEDERS uit `fixtures/registry.js`.
  for (const aanbieder of AANBIEDERS) {
    const agb = aanbieder.agb;
    const naam = aanbieder.naam;

    // ── {AGB}_REGISTER_TST — LR-bronhouder van deze aanbieder ─────
    //
    // ITEM-0157 Fase C: de aanbieder-switch kan het LR-register-adres
    // per AGB naar het leverancier-endpoint richten. Prioriteit:
    //   (a) eigen onboarding externRegisterEndpoint → leverancier-URL
    //   (b) partij-switch → leveranciersAgb externRegisterEndpoint
    //   (c) sandbox-default → echt LR (Via PEP) / mock LR (Direct)
    let lrResource = registerResource.lr;
    let lrBron = echt
      ? 'sandbox-LR (geen leverancier-register-onboarding)'
      : 'sandbox-mock (geen leverancier-register-onboarding)';
    let lrGekozen = false;
    if (typeof getExternDoelen === 'function') {
      let doelen = null;
      try { doelen = getExternDoelen(agb); }
      catch (err) {
        console.warn(`[test-adresboek] getExternDoelen(${agb}) LR faalde: ${err.message}`);
      }
      const eigen = doelen && doelen.externRegisterEndpoint;
      if (typeof eigen === 'string' && eigen && !bevatInterneHost(eigen)) {
        lrResource = eigen;
        lrBron = 'mode-store externRegisterEndpoint (eigen onboarding)';
        lrGekozen = true;
      }
    }
    if (!lrGekozen && switchesSnapshot && typeof getExternDoelen === 'function') {
      const sw = switchesSnapshot[agb];
      if (sw && sw.speelIkOok === true && typeof sw.leveranciersAgb === 'string' && sw.leveranciersAgb) {
        let lev = null;
        try { lev = getExternDoelen(sw.leveranciersAgb); }
        catch (err) {
          console.warn(`[test-adresboek] switch-lookup LR getExternDoelen faalde: ${err.message}`);
        }
        const levReg = lev && lev.externRegisterEndpoint;
        if (typeof levReg === 'string' && levReg && !bevatInterneHost(levReg)) {
          lrResource = levReg;
          lrBron = `partij-switch → leveranciersAgb ${sw.leveranciersAgb} externRegisterEndpoint`;
        }
      }
    }
    {
      const t = endpointTuple(`${pepBase}/lr-opvang/graphql`, lrResource);
      services.push({
        description:      `TEST-ADRESBOEK - LR-bronhouder ZA-AGB ${agb} (${naam}) — ${lrBron}`,
        gegevensdienstId: `${agb}_REGISTER_TST`,
        weergavenaam:     `TEST - LR AGB ${agb} (${naam})`,
        authorizationEndpoint: t.authorizationEndpoint,
        tokenEndpoint:         t.tokenEndpoint,
        systeemrollen: [{
          systeemrolcode:   'REGISTER',
          resourceEndpoint: { resourceEndpointuri: t.resource },
        }],
      });
    }

    // ── {AGB}_NOTIFICATIE_TST — notificatie-ontvanger van deze aanbieder ─
    let notifUrl = bronhouderOntvangerUrl;
    let notifBron = 'sandbox-ontvanger (geen onboarding, geen switch-context)';
    let notifGekozen = false;
    if (typeof getExternDoelen === 'function') {
      let doelen = null;
      try { doelen = getExternDoelen(agb); }
      catch (err) {
        console.warn(`[test-adresboek] getExternDoelen(${agb}) NOTIF faalde: ${err.message}`);
      }
      const extern = doelen && doelen.externNotificatieEndpoint;
      if (typeof extern === 'string' && extern && !bevatInterneHost(extern)) {
        notifUrl = extern;
        notifBron = 'mode-store externNotificatieEndpoint (eigen onboarding)';
        notifGekozen = true;
      } else if (extern && bevatInterneHost(extern)) {
        console.warn(
          `[test-adresboek] AGB ${agb}: mode-store bevat interne URL ` +
          `(${extern}); val terug op sandbox-ontvanger.`
        );
      }
    }
    if (!notifGekozen && switchesSnapshot && typeof getExternDoelen === 'function') {
      const sw = switchesSnapshot[agb];
      if (sw && sw.speelIkOok === true && typeof sw.leveranciersAgb === 'string' && sw.leveranciersAgb) {
        let lev = null;
        try { lev = getExternDoelen(sw.leveranciersAgb); }
        catch (err) {
          console.warn(`[test-adresboek] switch-lookup NOTIF getExternDoelen faalde: ${err.message}`);
        }
        const levExtern = lev && lev.externNotificatieEndpoint;
        if (typeof levExtern === 'string' && levExtern && !bevatInterneHost(levExtern)) {
          notifUrl = levExtern;
          notifBron = `partij-switch → leveranciersAgb ${sw.leveranciersAgb} extern-endpoint`;
        } else if (levExtern && bevatInterneHost(levExtern)) {
          console.warn(
            `[test-adresboek] AGB ${agb}: switch-leveranciersAgb ${sw.leveranciersAgb} ` +
            `heeft interne URL (${levExtern}); val terug op sandbox-ontvanger.`
          );
        }
      }
    }
    {
      const t = endpointTuple(pepNotificatieUrl, notifUrl);
      services.push({
        description:      `TEST-ADRESBOEK - Notificatie-ontvanger AGB ${agb} (${naam}) — ${notifBron}`,
        gegevensdienstId: `${agb}_NOTIFICATIE_TST`,
        weergavenaam:     `TEST - Notificatie AGB ${agb} (${naam})`,
        authorizationEndpoint: t.authorizationEndpoint,
        tokenEndpoint:         t.tokenEndpoint,
        systeemrollen: [{
          systeemrolcode:   'NOTIFICATIE_LEVERING',
          resourceEndpoint: { resourceEndpointuri: t.resource },
        }],
      });
    }
  }

  // ── {UZOVI}_NOTIFICATIE_TST — ZK-ontvanger per zorgkantoor ──────────
  //
  // QA-refinement aanvulling B (2026-07-17): een zorgkantoor ontvangt BR-
  // notificaties, dus NOTIFICATIE_BEMIDDELING is spec-conform (zie
  // iwlz-specs/adresboek/README.md §Opbouw systeemrolcode).
  //
  // ITEM-0219 (2026-08-26): een zorgkantoor is óók ontvanger van IR-
  // notificaties (indicatieregister/notifications/service.js lookupt
  // `${uzovi}_NOTIFICATIE_TST` met systeemrolcode NOTIFICATIE_INDICATIE).
  // De runtime-adresboek-schrijver (modus-schakelaar
  // `bouwNotificatieRecordUzowi`) produceert daarom voor UZOVI drie
  // rollen; de downloadbare generator hieronder volgt datzelfde
  // rolbewuste patroon.
  //
  // De sandbox gebruikt project-extensie NOTIFICATIE_LEVERING voor LR-
  // notificaties. Alle drie de rollen krijgen dezelfde resource-URL:
  // de sandbox-ontvanger (UZOVI-scope buiten scope van mode-store, zie
  // ITEM-0129).
  for (const uzovi of UZOVIS) {
    const t = endpointTuple(pepNotificatieUrl, bronhouderOntvangerUrl);
    services.push({
      description:      `TEST-ADRESBOEK - Sandbox notificatie-ontvanger ZK-UZOVI ${uzovi} (spec-conforme naam)`,
      gegevensdienstId: `${uzovi}_NOTIFICATIE_TST`,
      weergavenaam:     `TEST - Sandbox ZK-ontvanger ${uzovi}`,
      authorizationEndpoint: t.authorizationEndpoint,
      tokenEndpoint:         t.tokenEndpoint,
      systeemrollen: [
        {
          systeemrolcode:   'NOTIFICATIE_INDICATIE',
          resourceEndpoint: { resourceEndpointuri: t.resource },
        },
        {
          systeemrolcode:   'NOTIFICATIE_BEMIDDELING',
          resourceEndpoint: { resourceEndpointuri: t.resource },
        },
        {
          systeemrolcode:   'NOTIFICATIE_LEVERING',
          resourceEndpoint: { resourceEndpointuri: t.resource },
        },
      ],
    });
  }

  return {
    _comment: 'iWlz TEST-adresboek — gegenereerd voor leverancier-conformiteits-test. Geen productie-adressen.',
    _versie:  '0.3',
    _gegenereerd: new Date().toISOString(),
    _host: hostnaam,
    _pepAan: pepAan,
    _bron: 'GET /api/test-adresboek — developer-portaal (ITEM-0157 spec-conform, mode-store-gedreven)',
    electronicServices: services,
  };
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0156 AC-2 · bepaalNotificatieRouteFallback (ongewijzigd)
// ═══════════════════════════════════════════════════════════════════
function bepaalNotificatieRouteFallback(identificator, speelIkOok, leveranciersAgb, getExternDoelen) {
  if (speelIkOok !== true) {
    return { valtTerugOpSandbox: false, reden: 'geen-switch' };
  }

  const lookup = (typeof getExternDoelen === 'function') ? getExternDoelen : null;

  if (lookup && identificator) {
    let eigen = null;
    try { eigen = lookup(identificator); } catch (_) { eigen = null; }
    const eigenUri = eigen && eigen.externNotificatieEndpoint;
    if (typeof eigenUri === 'string' && eigenUri.length > 0 && !bevatInterneHost(eigenUri)) {
      return { valtTerugOpSandbox: false, reden: 'eigen-onboarding-agb' };
    }
  }

  if (lookup && typeof leveranciersAgb === 'string' && leveranciersAgb.length > 0) {
    let lev = null;
    try { lev = lookup(leveranciersAgb); } catch (_) { lev = null; }
    const levUri = lev && lev.externNotificatieEndpoint;
    if (typeof levUri === 'string' && levUri.length > 0) {
      if (bevatInterneHost(levUri)) {
        return { valtTerugOpSandbox: true, reden: 'interne-host-guard' };
      }
      return { valtTerugOpSandbox: false, reden: 'leverancier-endpoint' };
    }
  }

  return { valtTerugOpSandbox: true, reden: 'geen-extern-endpoint' };
}

// Express-handler: leest `req.headers.host`, bouwt payload (met mode-store
// als adres-bron), retourneert `Content-Type: application/json` +
// `Content-Disposition: attachment` zodat browser-download werkt.
function handler(req, res) {
  const hostnaam = parseHostnaam(req.headers?.host);
  let getExternDoelen = null;
  let getAllePartijSwitches = null;
  let pepAan = true;
  try {
    const modusStore = require('./modus-store');
    getExternDoelen       = modusStore.getExternDoelen;
    getAllePartijSwitches = modusStore.getAllePartijSwitches;
    // ITEM-0157 Fase D — PEP-switch uit mode-store. Lui gelezen: elke
    // download-request reflecteert de huidige switch-stand zonder
    // container-herstart. Ontbreekt de functie of gooit hij → default `true`.
    if (typeof modusStore.getPepSwitch === 'function') {
      try { pepAan = modusStore.getPepSwitch(); }
      catch (_) { pepAan = true; }
    }
  } catch (err) {
    console.error('[test-adresboek] modus-store niet geladen:', err.message);
  }
  const payload = bouwTestAdresboek(
    hostnaam,
    {
      DEV_HOST_PORT:  process.env.DEV_HOST_PORT_EXPOSED  || '3010',
      AUTH_HOST_PORT: process.env.AUTH_HOST_PORT_EXPOSED || '4002',
      PEP_HOST_PORT:  process.env.PEP_HOST_PORT_EXPOSED  || '4004',
      IR_HOST_PORT:   process.env.IR_HOST_PORT_EXPOSED   || '4001',
      BR_HOST_PORT:   process.env.BR_HOST_PORT_EXPOSED   || '3003',
      LR_HOST_PORT:   process.env.LR_HOST_PORT_EXPOSED   || '3006',
    },
    getExternDoelen,
    getAllePartijSwitches,
    pepAan,
  );
  res.setHeader('Content-Type',        'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="iwlz_services.json"');
  res.status(200).send(JSON.stringify(payload, null, 2));
}

function mount(app, pad = '/api/test-adresboek') {
  app.get(pad, handler);
  return { pad, handler };
}

module.exports = {
  mount,
  handler,
  bouwTestAdresboek,
  parseHostnaam,
  bevatInterneHost,
  INTERNE_HOST_NAMEN,
  GEGEVENSDIENST_ID_REGEX,
  bepaalNotificatieRouteFallback,
  UZOVIS,
};
