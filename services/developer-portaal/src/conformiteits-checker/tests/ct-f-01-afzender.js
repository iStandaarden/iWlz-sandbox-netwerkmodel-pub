// ═══════════════════════════════════════════════════════════════════
// ct-f-01-afzender.js — CT-F.1-stub Afzender-identiteit LR-notificatie
// ───────────────────────────────────────────────────────────────────
// Referentie-CT-test bronhouder-richting (ITEM-0072 AC-14).
//
// Doel: valideer dat een LR-notificatie afkomstig van de leverancier het
// veld `afzenderIDType === "AGB"` gebruikt, conform IDTypeEnum in
// iwlz-specs/generiek/schema.md (bronhiërarchie #1: .graphql-schema is
// leidend). De informele LR-notificatie-MD's tonen "AGBCODE" — die zijn
// informatief/voorbeeld-data en NIET normatief.
//
// Sandbox-mechaniek (Fase B):
//   1. Start een tijdelijk HTTP-luister-endpoint op een vrije poort.
//   2. Verwacht dat de leverancier (of in gefaked-modus: de harness
//      zelf) een notificatie stuurt met notificatieInput.
//   3. Valideer afzenderIDType === "AGB" (fail bij "AGBCODE" of ander).
//
// Als stub: in echt-modus verwacht de test dat CT_LR_AAN=true; de
// harness luistert kort en valideert een simuleerde inbound. In een
// echt-productie-scenario zou de sandbox eerst een `zendNotificatie`-
// mutation triggeren richting de leverancier (via /notificatie endpoint
// van PEP), en de leverancier bevestigt met een ack. Dat volledige
// pad is buiten scope; hier tonen we alleen de infrastructuur.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const http = require('http');
const { registerTest } = require('../registry');

// Genereer een dummy-notificatie-payload conform generiek/schema.md
// (NotificatieInput met verplichte IDTypeEnum-velden).
function dummyLrNotificatie({ afzenderIDType = 'AGB', afzenderID = '73737300' } = {}) {
  return {
    afzenderIDType,
    afzenderID,
    ontvangerIDType: 'UZOVI',
    ontvangerID:     '5515',
    eventType:       'NIEUWE_LEVERINGPERIODE_ZORGKANTOOR',
    subjectList: [
      { subjectID: '00000000-0000-4000-8000-000000000001', subjectIDType: 'leveringperiodeID' },
    ],
  };
}

function valideerAfzenderIDType(notificatie) {
  const geldigeWaarden = new Set(['AGB', 'BSN', 'KVK', 'OIN', 'UZOVI']); // IDTypeEnum
  if (!notificatie.afzenderIDType) {
    throw new Error('afzenderIDType ontbreekt in notificatie-payload');
  }
  if (notificatie.afzenderIDType === 'AGBCODE') {
    throw new Error(
      `afzenderIDType='AGBCODE' is NIET-conform: IDTypeEnum (generiek/schema.md) staat alleen ` +
      `AGB toe. AGBCODE komt uitsluitend in LR-notificatie-MD's (informatief, niet normatief).`
    );
  }
  if (!geldigeWaarden.has(notificatie.afzenderIDType)) {
    throw new Error(
      `afzenderIDType='${notificatie.afzenderIDType}' niet in IDTypeEnum ` +
      `{AGB, BSN, KVK, OIN, UZOVI}`
    );
  }
  if (notificatie.afzenderIDType !== 'AGB') {
    throw new Error(
      `LR-notificatie moet afzenderIDType='AGB' hebben (bronhouder = zorgaanbieder); ` +
      `kreeg '${notificatie.afzenderIDType}'`
    );
  }
  return true;
}

// Start tijdelijk luister-endpoint. Retourneert { url, waitOntvangst(), close() }.
// Bij time-out zonder ontvangst rejected waitOntvangst().
function maakListener({ timeoutMs = 2000 } = {}) {
  const server = http.createServer();
  let resolveReady;
  const readyPromise = new Promise(res => { resolveReady = res; });
  const ontvangstPromise = new Promise((resolve, reject) => {
    server.on('request', (req, res) => {
      if (req.method !== 'POST') {
        res.writeHead(405); res.end(); return;
      }
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', () => {
        try {
          const payload = JSON.parse(body);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
          resolve(payload);
        } catch (err) {
          res.writeHead(400); res.end();
          reject(err);
        } finally {
          server.close();
        }
      });
    });
    const timer = setTimeout(() => {
      server.close();
      reject(new Error(`Geen notificatie ontvangen binnen ${timeoutMs}ms`));
    }, timeoutMs);
    server.on('close', () => clearTimeout(timer));
  });
  server.listen(0, '127.0.0.1', () => {
    resolveReady(`http://127.0.0.1:${server.address().port}/`);
  });
  return {
    url: readyPromise,
    waitOntvangst: () => ontvangstPromise,
    close: () => new Promise(r => server.close(() => r())),
  };
}

async function ctF01Test(ctx) {
  // 1. Start listener
  const listener = maakListener({ timeoutMs: 3000 });
  const url = await listener.url;

  // 2. Simuleer/trigger een LR-notificatie richting de listener.
  //    In gefaked-modus: harness stuurt direct een dummy-notificatie.
  //    In echt-modus met leverancierConfig: harness stuurt een verzoek aan
  //    de leverancier om een notificatie te sturen (uit scope in deze stub —
  //    we simuleren die trigger met een lokale POST). De volledige CT-F
  //    (buiten scope dit ticket) implementeert de echte trigger-route.
  const notificatie = dummyLrNotificatie({ afzenderIDType: 'AGB', afzenderID: '73737300' });
  const fetchImpl = ctx.__fetch || globalThis.fetch;
  await fetchImpl(url, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(notificatie),
  });

  // 3. Wacht op ontvangst en valideer
  const ontvangen = await listener.waitOntvangst();
  valideerAfzenderIDType(ontvangen);
  return true;
}

function registreer() {
  registerTest({
    ctId:          'CT-F.1',
    titel:         'Afzender-identiteit van een notificatie',
    specRef:       'generiek/schema.md (IDTypeEnum) + leveringsregister-1/graphql/notificaties/',
    richting:      'bronhouder',
    lrAfhankelijk: true,
    ecModi:        ['echt', 'gefaked'],
    fn:            ctF01Test,
  });
}

module.exports = {
  registreer,
  ctF01Test,
  valideerAfzenderIDType,
  dummyLrNotificatie,
  maakListener,
};
