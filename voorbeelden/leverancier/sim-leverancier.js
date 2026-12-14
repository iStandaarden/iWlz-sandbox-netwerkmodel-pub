'use strict';
// Voorbeeld-leverancier: minimale zorgaanbieder-software die tegen de
// sandbox test. Geen productiecode; bedoeld om te laten zien wat je
// software moet doen.
// - Ontvangt notificaties op http://localhost:9876/notificatie (andere poort: PORT=...)
// - Leest het gedownloade test-adresboek voor PEP-URL en audience
// - Vraagt per register een token aan en raadpleegt via de PEP:
//   QBR-0001-ZA → QBR-0003-ZA/QBR-0002-ZA → QIR-0002-ZA
//   en bij een notificatie over een regiehouder: QBR-0009-ZAr
// Gebruik: node voorbeelden/leverancier/sim-leverancier.js <AGB> <adresboek.json>
// Zie README.md in deze map.
const http = require('http');
const fs = require('fs');
const crypto = require('crypto');

const path = require('path');
// De query-teksten volgen de iStandaarden-templates; we lenen ze van de
// voorbeeldflow FLOW-ZA-01 van het developer-portaal.
const Q = require(path.join(__dirname, '../../services/developer-portaal/src/flow-test-engine/flows/flow-za-01.js'));
// QBR-0009-ZAr (regiehouder) komt uit de voorbeeldflow FLOW-ZA-04.
const { QBR_0009_ZAr } = require(path.join(__dirname, '../../services/developer-portaal/src/flow-test-engine/flows/flow-za-04.js'));

const AGB = process.argv[2] || '09090001';
const PORT = Number(process.env.PORT || 9876);
const adresboek = JSON.parse(fs.readFileSync(process.argv[3] || path.join(process.cwd(), 'adresboek.json'), 'utf8'));
const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);

function record(id) {
  const r = adresboek.electronicServices.find((s) => s.gegevensdienstId === id);
  if (!r) throw new Error(`adresboek mist ${id}`);
  return {
    pep: r.authorizationEndpoint.authorizationEndpointuri,
    token: r.tokenEndpoint.tokenEndpointuri,
    audience: r.systeemrollen[0].resourceEndpoint.resourceEndpointuri,
  };
}

const SCOPES = {
  br: 'registers/wlzbemiddelingsregister/bemiddelingen/bemiddeling:read',
  ir: 'registers/wlzindicatieregister/indicaties/indicatie:read',
};

async function token(reg, rec) {
  const r = await fetch(rec.token, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-client-id': 'voorbeeld-leverancier' },
    body: JSON.stringify({ grant_type: 'client_credentials', scope: SCOPES[reg], audience: rec.audience,
      access_token: { sub: `agbcode:${AGB}` } }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(`token ${reg}: ${JSON.stringify(j)}`);
  return j.access_token;
}

async function vraag(reg, rec, query, variables) {
  const t = await token(reg, rec);
  const r = await fetch(rec.pep, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${t}`,
      'x-b3-traceid': crypto.randomBytes(16).toString('hex'), 'x-b3-spanid': crypto.randomBytes(8).toString('hex'), 'x-b3-sampled': '1' },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json().catch(() => ({}));
  log(`  ${reg} → ${rec.pep} [aud ${rec.audience}] HTTP ${r.status}`, j.errors ? JSON.stringify(j.errors).slice(0, 200) : '');
  return j.data || {};
}

function dagAmsterdam(ts) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date(ts));
}

// UCBR-0002_3: de overlappende bemiddelingspecificaties. Heeft de eigen
// toewijzing een einddatum, dan QBR-0002-ZA (met $toewijzingEinddatum),
// anders QBR-0003-ZA.
async function overlappend(br, bsId, eigen, soort) {
  const v = { bemiddelingspecificatieID: bsId, instelling: AGB, toewijzingIngangsdatum: eigen.toewijzingIngangsdatum,
    vaststellingMoment: eigen.vaststellingMoment, dagVaststellingMoment: dagAmsterdam(eigen.vaststellingMoment) };
  let q = Q.QBR_0003_ZA, naam = 'QBR-0003-ZA';
  if (eigen.toewijzingEinddatum) { q = Q.QBR_0002_ZA; naam = 'QBR-0002-ZA'; v.toewijzingEinddatum = eigen.toewijzingEinddatum; }
  const d = await vraag('br', br, q, v);
  log(`  ${naam} (${soort}):`, (d.bemiddelingspecificatie || []).length, 'resultaat');
}

async function verwerk(payload) {
  const recordID = payload?.subjectList?.[0]?.recordID || '';
  log('notificatie', payload.eventType, recordID);
  // Notificatie over een regiehouder (recordID Regiehouder/{UUID}):
  // QBR-0009-ZAr met het regiehouderID en het eigen AGB.
  const rh = recordID.match(/^Regiehouder\/(.+)$/i);
  if (rh) {
    if (payload.afzenderIDType !== 'UZOVI' || !/^\d{4}$/.test(payload.afzenderID || '')) {
      log('  afzender is geen zorgkantoor (UZOVI); niets te doen'); return;
    }
    const brRh = record(`${payload.afzenderID}_REGISTER_TST`);
    const d = await vraag('br', brRh, QBR_0009_ZAr, { regiehouderID: rh[1], instelling: AGB });
    const r = d.regiehouder?.[0];
    log('  QBR-0009-ZAr:', r ? `gevonden, regierol ${r.regierol}` : 'LEEG');
    return;
  }
  const m = recordID.match(/Bemiddelingspecificatie\/(.+)$/i) || recordID.match(/^([0-9a-f-]{36})$/i);
  if (!m) { log('  geen bemiddelingspecificatie in recordID; niets te doen'); return; }
  const bsId = m[1];
  // Het Bemiddelingsregister-record hoort bij het zorgkantoor dat de
  // notificatie stuurt: afzenderID (UZOVI) → {UZOVI}_REGISTER_TST.
  if (payload.afzenderIDType !== 'UZOVI' || !/^\d{4}$/.test(payload.afzenderID || '')) {
    log('  afzender is geen zorgkantoor (UZOVI); niets te doen'); return;
  }
  const br = record(`${payload.afzenderID}_REGISTER_TST`);
  const ir = record('CIZ_REGISTER_TST');
  if (/INFORMATIEVE/.test(payload.eventType || '')) {
    // Informatief: alleen QBR-0003-ZA. De variabelen komen bij een echte
    // leverancier uit de eigen administratie; de simulator haalt ze buiten
    // de opvang om op (gewone PEP-route /br/graphql).
    const eigen = { ...br, pep: br.pep.replace('/br-opvang/', '/br/') };
    const d0 = await vraag('br', eigen, Q.QBR_0001_ZA, { bemiddelingspecificatieID: bsId, instelling: AGB });
    const b0 = d0.bemiddelingspecificatie?.[0];
    if (!b0) { log('  eigen administratie: niets gevonden'); return; }
    await overlappend(br, bsId, b0, 'informatief');
    return;
  }
  const d1 = await vraag('br', br, Q.QBR_0001_ZA, { bemiddelingspecificatieID: bsId, instelling: AGB });
  const bs = d1.bemiddelingspecificatie?.[0];
  log('  QBR-0001-ZA:', bs ? `gevonden, wlzIndicatieID ${bs.bemiddeling?.wlzIndicatieID}` : 'LEEG');
  if (!bs) return;
  await overlappend(br, bsId, bs, 'eigen');
  const d3 = await vraag('ir', ir, Q.QIR_0002_ZA, { wlzIndicatieID: bs.bemiddeling.wlzIndicatieID });
  log('  QIR-0002-ZA:', (d3.wlzIndicatie || []).length, 'resultaat');
}

http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    let j = {};
    try { j = JSON.parse(body || '{}'); } catch (_) { /* leeg */ }
    const payload = j.variables?.notificatieInput || j.variables || j;
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ data: { zendNotificatie: { notificatieID: `sim-${Date.now()}` } } }));
    verwerk(payload).catch((e) => log('FOUT', e.message));
  });
}).listen(PORT, () => log(`voorbeeld-leverancier AGB ${AGB} luistert op :${PORT}/notificatie`));
