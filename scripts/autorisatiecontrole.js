#!/usr/bin/env node
'use strict';
// ═══════════════════════════════════════════════════════════════════
// autorisatiecontrole.js — krijgt een niet-betrokken partij gegevens?
// ───────────────────────────────────────────────────────────────────
// Per autorisatieregel (BRA, IRA, LRA in opa/policies/rules) en de
// spec-query die erbij hoort, via de PEP tegen een draaiende stack:
//
//   controle       de betrokken partij met de juiste waarden  → gegevens
//   ontbreekt      de sleutel waarop de PDP beslist ontbreekt → 403
//   eigen waarde   een niet-betrokken partij vult in de sleutel die de PDP
//                  met het token vergelijkt zijn eigen code in, met het ID
//                  van andermans record                       → geen gegevens
//   buitenstaander een niet-betrokken partij met de juiste waarden, bij
//                  regels met een PIP-check in het BR          → 403
//   eigen toewijzing  (LR) een niet-betrokken zorgkantoor met zijn eigen
//                  bemiddelingspecificatie en andermans record → geen gegevens
//
// "Geen gegevens" = 403, of 200 met alleen lege resultaatlijsten.
//
// Elk lek dat hiermee gevonden is, had dezelfde vorm: de PDP beslist op een
// waarde uit de query en het register paste die waarde niet toe.
//
// Testgevallen worden gekozen uit de testdata (seed/testdata, basisset en
// casuïstiek) op wie er betrokken is, niet op vaste ID's; waarden die pas
// bij het laden ontstaan (vaststellingMoment) komen uit het register zelf.
// Alleen lezen: de testdata blijft ongewijzigd.
//
// Gebruik:  node scripts/autorisatiecontrole.js [--filter BRA0001] [-v]
// Omgeving: DEV_PORTAL_URL (http://localhost:3010), PEP_URL (http://localhost:4004)
// Exit 1 als een controle faalt, 2 als de testdata niet geladen is.
// ═══════════════════════════════════════════════════════════════════

const fs = require('fs');
const path = require('path');
const { laadModel } = require('./lib/testdata-model');

const DEV = (process.env.DEV_PORTAL_URL || 'http://localhost:3010').replace(/\/+$/, '');
const PEP = (process.env.PEP_URL || 'http://localhost:4004').replace(/\/+$/, '');
const SPECS = path.join(__dirname, '..', 'iwlz-specs');
const FILTER = (() => { const i = process.argv.indexOf('--filter'); return i > 0 ? process.argv[i + 1] : null; })();
const VERBOSE = process.argv.includes('-v');

// Kandidaten voor "niet betrokken": de eerste zonder relatie met het record wordt gekozen.
const ZA_KANDIDATEN = ['12345678', '87654321', '11223344', '09090018', '09090017'];
const ZK_KANDIDATEN = ['5515', '5501', '5504', '5525', '5508'];
const PAD = { br: '/br/graphql', ir: '/ir/graphql', lr: '/lr/graphql' };

// ─── Testdata ─────────────────────────────────────────────────────────────────

const M = laadModel();
const per = (rijen, sleutel) => new Map(rijen.map((r) => [r[sleutel], r]));
const BEM = per(M.br.bemiddeling, 'bemiddeling_id');
const SPEC = per(M.br.bemiddelingspecificatie, 'bemiddelingspecificatie_id');
const LEV = per(M.lr.levering, 'levering_id');
const LP = per(M.lr.leveringperiode, 'leveringperiode_id');
const VZ = per(M.lr.verzoek, 'verzoek_id');
const IND = per(M.ir.wlz_indicatie, 'wlz_indicatie_id');

const specsVan = (bemId) => M.br.bemiddelingspecificatie.filter((s) => s.bemiddeling_id === bemId);
const rhVan = (bemId) => M.br.regiehouder.filter((r) => r.bemiddeling_id === bemId);
const odVan = (bemId) => (M.br.overdracht || []).filter((o) => o.bemiddeling_id === bemId);
const bemsVanIndicatie = (wlzId) => M.br.bemiddeling.filter((b) => b.wlz_indicatie_id === wlzId);

// Alle partijen die bij een bemiddeling betrokken zijn (ZK's en AGB's).
function betrokkenBij(bemId) {
  const b = BEM.get(bemId);
  const zk = new Set([b.verantwoordelijk_zorgkantoor]);
  const za = new Set();
  for (const s of specsVan(bemId)) { zk.add(s.uitvoerend_zorgkantoor); za.add(s.instelling); }
  for (const r of rhVan(bemId)) za.add(r.instelling);
  for (const o of odVan(bemId)) zk.add(o.verantwoordelijk_zorgkantoor);
  // LR: aanbieders van leveringen en verzoeken bij specs van deze bemiddeling
  for (const l of M.lr.levering.filter((x) => SPEC.get(x.bemiddelingspecificatie_id)?.bemiddeling_id === bemId)) {
    za.add(l.agb_code);
    for (const v of M.lr.verzoek.filter((x) => x.levering_id === l.levering_id)) {
      for (const va of M.lr.verzoekaanbieder.filter((x) => x.verzoek_id === v.verzoek_id)) za.add(va.aanbieder);
    }
  }
  return { zk, za };
}
// Bij een indicatie: alle bemiddelingen ervan, plus het initieel verantwoordelijk ZK.
function betrokkenBijIndicatie(wlzId) {
  const zk = new Set([IND.get(wlzId).initieel_verantwoordelijk_zorgkantoor]);
  const za = new Set();
  for (const b of bemsVanIndicatie(wlzId)) {
    const x = betrokkenBij(b.bemiddeling_id);
    x.zk.forEach((v) => zk.add(v)); x.za.forEach((v) => za.add(v));
  }
  return { zk, za };
}
const buiten = (kandidaten, betrokken) => kandidaten.find((k) => !betrokken.has(k));

// Een eigen, lopende toewijzing van zorgkantoor `zk` (verantwoordelijk én uitvoerend).
function eigenSpecZk(zk) {
  return M.br.bemiddelingspecificatie.find((s) => s.uitvoerend_zorgkantoor === zk
    && BEM.get(s.bemiddeling_id).verantwoordelijk_zorgkantoor === zk && !s.toewijzing_einddatum);
}

// Kies het eerste record waarvoor `ok` waar is; gooit als er geen is.
function kies(wat, rijen, ok) {
  const r = rijen.find(ok);
  if (!r) throw new Error(`geen testdata: ${wat}`);
  return r;
}
const specVanLevering = (levId) => SPEC.get(LEV.get(levId)?.bemiddelingspecificatie_id);
const lopend = (s) => s && !s.toewijzing_einddatum;

// ─── HTTP ─────────────────────────────────────────────────────────────────────

async function json(url, init) {
  const r = await fetch(url, init);
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
const tokens = new Map();
async function token(doel, afzender) {
  const k = `${doel}|${afzender}`;
  if (!tokens.has(k)) {
    const t = await json(`${DEV}/api/token/genereer`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ doelOrganisatieId: doel, functionaliteit: 'REGISTER', afzenderOrganisatieId: afzender }),
    });
    const tok = t.body.access_token || t.body.token || t.body.nidToken;
    if (!tok) throw new Error(`geen token voor ${afzender} → ${doel}: ${JSON.stringify(t.body).slice(0, 200)}`);
    tokens.set(k, tok);
  }
  return tokens.get(k);
}
async function vraag(register, afzender, doel, query, variables) {
  return json(`${PEP}${PAD[register]}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await token(doel, afzender)}` },
    body: JSON.stringify({ query, variables }),
  });
}

function specQuery(rel) {
  const md = fs.readFileSync(path.join(SPECS, rel), 'utf8');
  // Het eerste graphql-blok met een operatie: in sommige spec-bestanden staat
  // een tweede ```graphql-regel binnen het eerste blok (QIR-0005-ZKn).
  const blok = md.split('```graphql\n').slice(1).map((b) => b.split('```')[0])
    .find((b) => /^\s*query\b/m.test(b));
  if (!blok) throw new Error(`Geen graphql-blok met een query in ${rel}`);
  return blok;
}
const Q = {
  QBR1: 'bemiddelingsregister-1/graphql/queries/zorgaanbieder/QBR-0001-ZA.md',
  QBR2: 'bemiddelingsregister-1/graphql/queries/zorgaanbieder/QBR-0002-ZA.md',
  QBR3: 'bemiddelingsregister-1/graphql/queries/zorgaanbieder/QBR-0003-ZA.md',
  QBR9: 'bemiddelingsregister-1/graphql/queries/zorgaanbieder/QBR-0009-ZAr.md',
  QBR4: 'bemiddelingsregister-1/graphql/queries/zorgkantoor/QBR-0004-ZKu.md',
  QBR5: 'bemiddelingsregister-1/graphql/queries/zorgkantoor/QBR-0005-ZKu.md',
  QBR6: 'bemiddelingsregister-1/graphql/queries/zorgkantoor/QBR-0006-ZKu.md',
  QBR7: 'bemiddelingsregister-1/graphql/queries/zorgkantoor/QBR-0007-ZKn.md',
  QBR8: 'bemiddelingsregister-1/graphql/queries/zorgkantoor/QBR-0008-ZKn.md',
  QBR10: 'bemiddelingsregister-1/graphql/queries/ciz/QBR-0010-CIZ.md',
  QBR11: 'bemiddelingsregister-1/graphql/queries/ciz/QBR-0011-CIZ.md',
  QIR1: 'indicatieregister-2/graphql/queries/zorgkantoor/QIR-0001-ZKi.md',
  QIR2: 'indicatieregister-2/graphql/queries/zorgaanbieder/QIR-0002-ZA.md',
  QIR3: 'indicatieregister-2/graphql/queries/zorgkantoor/QIR-0003-ZKn.md',
  QIR4: 'indicatieregister-2/graphql/queries/zorgkantoor/QIR-0004-ZKu.md',
  QIR5: 'indicatieregister-2/graphql/queries/zorgkantoor/QIR-0005-ZKn.md',
  QLR1: 'leveringsregister-1/graphql/queries/aanbieder/QLR-0001-ZA.md',
  QLR1a: 'leveringsregister-1/graphql/queries/aanbieder/QLR-0001_1-ZA.md',
  QLR1b: 'leveringsregister-1/graphql/queries/aanbieder/QLR-0001_2_ZA.md',
  QLR9: 'leveringsregister-1/graphql/queries/zorgkantoor/QLR-0009-ZK.md',
  QLR2: 'leveringsregister-1/graphql/queries/aanbieder/QLR-0002-ZA.md',
  QLR3: 'leveringsregister-1/graphql/queries/zorgkantoor/QLR-0003-ZK.md',
  QLR4: 'leveringsregister-1/graphql/queries/zorgkantoor/QLR-0004-ZK.md',
  QLR6: 'leveringsregister-1/graphql/queries/zorgkantoor/QLR-0006-ZK.md',
  QLR7: 'leveringsregister-1/graphql/queries/zorgkantoor/QLR-0007-ZK.md',
  QLR8: 'leveringsregister-1/graphql/queries/zorgkantoor/QLR-0008-ZK.md',
  QLR10: 'leveringsregister-1/graphql/queries/zorgkantoor/QLR-0010-ZK.md',
};
const naamVan = (rel) => path.basename(rel, '.md');

// Een toewijzing zoals het BR hem nu heeft (vaststellingMoment ontstaat bij het laden),
// opgehaald door het uitvoerend zorgkantoor.
const live = new Map();
async function liveSpec(s) {
  if (!live.has(s.bemiddelingspecificatie_id)) {
    const r = await vraag('br', s.uitvoerend_zorgkantoor, s.uitvoerend_zorgkantoor,
      `query($id: UUID!, $zk: String!) { bemiddelingspecificatie(where: { bemiddelingspecificatieID: { eq: $id }, uitvoerendZorgkantoor: { eq: $zk } }) {
        bemiddelingspecificatieID instelling uitvoerendZorgkantoor toewijzingIngangsdatum toewijzingEinddatum vaststellingMoment } }`,
      { id: s.bemiddelingspecificatie_id, zk: s.uitvoerend_zorgkantoor });
    const rij = r.body.data?.bemiddelingspecificatie?.[0];
    if (!rij) throw new Error(`toewijzing ${s.bemiddelingspecificatie_id} niet in het BR (testdata geladen?): ${JSON.stringify(r.body).slice(0, 200)}`);
    live.set(s.bemiddelingspecificatie_id, rij);
  }
  return live.get(s.bemiddelingspecificatie_id);
}
// Variabelen voor de QBR-queries met datumfilters (QBR-0002/0003/0005/0006).
// Ophalen is vervangbaar, zodat de unit-test de gevallen zonder stack kan opbouwen.
let haalSpec = liveSpec;
async function specVars(s) {
  const l = await haalSpec(s);
  return {
    bemiddelingspecificatieID: l.bemiddelingspecificatieID, instelling: l.instelling,
    uitvoerendZorgkantoor: l.uitvoerendZorgkantoor, toewijzingIngangsdatum: l.toewijzingIngangsdatum,
    toewijzingEinddatum: l.toewijzingEinddatum, vaststellingMoment: l.vaststellingMoment,
    dagVaststellingMoment: String(l.vaststellingMoment).slice(0, 10),
  };
}

// ─── Testgevallen per regel ──────────────────────────────────────────────────
// Elk geval: { soort, register, query, afzender, doel, vars, verwacht } met
// verwacht 'data' | '403' | 'geen'.

// Betrokken partij die via haar eigen toewijzing andere toewijzingen opvraagt,
// zonder het overlapfilter van BRA0002/BRA0007.
const anderen = (veld) => `query($id: UUID!, $wie: String!) { bemiddelingspecificatie(where: { bemiddelingspecificatieID: { eq: $id } ${veld}: { eq: $wie } }) { bemiddelingspecificatieID bemiddeling { bemiddelingspecificatie { bemiddelingspecificatieID instelling } } } }`;
const ZA_SPEC_KERN = 'query($id: UUID!) { bemiddelingspecificatie(where: { bemiddelingspecificatieID: { eq: $id } }) { bemiddelingspecificatieID } }';

async function gevallen({ specOphalen } = {}) {
  haalSpec = specOphalen || liveSpec;
  const G = [];
  const add = (regels, g) => G.push({ regels, ...g });

  // ── BR, zorgaanbieder (BRA0001/0002/0004/0005): instelling = agb uit het token
  const open = kies('lopende toewijzing met een niet-betrokken aanbieder', M.br.bemiddelingspecificatie,
    (s) => lopend(s) && buiten(ZA_KANDIDATEN, betrokkenBij(s.bemiddeling_id).za) && /^6/.test(s.bemiddelingspecificatie_id));
  const eind = kies('beëindigde toewijzing (binnen de toegangstermijn) met een niet-betrokken aanbieder', M.br.bemiddelingspecificatie,
    (s) => s.toewijzing_einddatum && s.toewijzing_einddatum >= `${new Date().getUTCFullYear() - 1}-06-01`
      && buiten(ZA_KANDIDATEN, betrokkenBij(s.bemiddeling_id).za));
  for (const [regels, q, s] of [[['BRA0001'], Q.QBR1, open], [['BRA0002'], Q.QBR2, eind], [['BRA0004', 'BRA0005'], Q.QBR3, open]]) {
    const v = await specVars(s);
    const za = buiten(ZA_KANDIDATEN, betrokkenBij(s.bemiddeling_id).za);
    add(regels, { soort: 'controle', register: 'br', query: q, afzender: s.instelling, doel: s.uitvoerend_zorgkantoor, vars: v, verwacht: 'data' });
    add(regels, { soort: 'eigen waarde', register: 'br', query: q, afzender: za, doel: s.uitvoerend_zorgkantoor, vars: { ...v, instelling: za }, verwacht: 'geen' });
  }
  add(['BRA0001', 'BRA0002', 'BRA0004', 'BRA0005'], { soort: 'ontbreekt (instelling)', register: 'br', query: ZA_SPEC_KERN,
    afzender: open.instelling, doel: open.uitvoerend_zorgkantoor, vars: { id: open.bemiddelingspecificatie_id }, verwacht: '403' });

  add(['BRA0002'], { soort: 'andere toewijzingen zonder overlapfilter', register: 'br', query: anderen('instelling'),
    afzender: open.instelling, doel: open.uitvoerend_zorgkantoor, vars: { id: open.bemiddelingspecificatie_id, wie: open.instelling }, verwacht: '403' });

  // ── BR, regiehouder (BRA0012): instelling = agb uit het token
  const rh = kies('regiehouder met een niet-betrokken aanbieder', M.br.regiehouder,
    (r) => buiten(ZA_KANDIDATEN, betrokkenBij(r.bemiddeling_id).za));
  {
    const za = buiten(ZA_KANDIDATEN, betrokkenBij(rh.bemiddeling_id).za);
    const zk = BEM.get(rh.bemiddeling_id).verantwoordelijk_zorgkantoor;
    add(['BRA0012'], { soort: 'controle', register: 'br', query: Q.QBR9, afzender: rh.instelling, doel: zk,
      vars: { regiehouderID: rh.regiehouder_id, instelling: rh.instelling }, verwacht: 'data' });
    add(['BRA0012'], { soort: 'eigen waarde', register: 'br', query: Q.QBR9, afzender: za, doel: zk,
      vars: { regiehouderID: rh.regiehouder_id, instelling: za }, verwacht: 'geen' });
    add(['BRA0012'], { soort: 'ontbreekt (instelling)', register: 'br',
      query: 'query($id: UUID!) { regiehouder(where: { regiehouderID: { eq: $id } }) { regiehouderID } }',
      afzender: rh.instelling, doel: zk, vars: { id: rh.regiehouder_id }, verwacht: '403' });
  }

  // ── BR, uitvoerend zorgkantoor (BRA0006-0009): uitvoerendZorgkantoor = uzovi uit het token
  const eindZk = kies('beëindigde toewijzing (binnen de toegangstermijn) met een niet-betrokken zorgkantoor', M.br.bemiddelingspecificatie,
    (s) => s.toewijzing_einddatum && s.toewijzing_einddatum >= `${new Date().getUTCFullYear() - 1}-06-01`
      && buiten(ZK_KANDIDATEN, betrokkenBij(s.bemiddeling_id).zk));
  for (const [regels, q, s] of [[['BRA0006'], Q.QBR4, open], [['BRA0007'], Q.QBR5, eindZk], [['BRA0008', 'BRA0009'], Q.QBR6, open]]) {
    const v = await specVars(s);
    const zk = buiten(ZK_KANDIDATEN, betrokkenBij(s.bemiddeling_id).zk);
    add(regels, { soort: 'controle', register: 'br', query: q, afzender: s.uitvoerend_zorgkantoor, doel: s.uitvoerend_zorgkantoor, vars: v, verwacht: 'data' });
    add(regels, { soort: 'eigen waarde', register: 'br', query: q, afzender: zk, doel: zk, vars: { ...v, uitvoerendZorgkantoor: zk }, verwacht: 'geen' });
  }
  add(['BRA0006', 'BRA0007', 'BRA0008', 'BRA0009'], { soort: 'ontbreekt (uitvoerendZorgkantoor)', register: 'br', query: ZA_SPEC_KERN,
    afzender: open.uitvoerend_zorgkantoor, doel: open.uitvoerend_zorgkantoor, vars: { id: open.bemiddelingspecificatie_id }, verwacht: '403' });

  add(['BRA0007'], { soort: 'andere toewijzingen zonder overlapfilter', register: 'br', query: anderen('uitvoerendZorgkantoor'),
    afzender: open.uitvoerend_zorgkantoor, doel: open.uitvoerend_zorgkantoor,
    vars: { id: open.bemiddelingspecificatie_id, wie: open.uitvoerend_zorgkantoor }, verwacht: '403' });

  // ── BR, nieuw verantwoordelijk zorgkantoor (BRA0010/0013): verantwoordelijkZorgkantoor = uzovi
  const od = kies('overdracht', M.br.overdracht || [], () => true);
  {
    const zk = buiten(ZK_KANDIDATEN, betrokkenBij(od.bemiddeling_id).zk);
    const v = { overdrachtID: od.overdracht_id, verantwoordelijkZorgkantoor: od.verantwoordelijk_zorgkantoor, overdrachtDatum: od.overdrachtdatum,
      overdrachtDatumMinus1Dag: new Date(Date.parse(od.overdrachtdatum) - 864e5).toISOString().slice(0, 10) };
    for (const [regels, q] of [[['BRA0010'], Q.QBR7], [['BRA0013'], Q.QBR8]]) {
      add(regels, { soort: 'controle', register: 'br', query: q, afzender: od.verantwoordelijk_zorgkantoor, doel: od.verantwoordelijk_zorgkantoor, vars: v, verwacht: 'data' });
      add(regels, { soort: 'eigen waarde', register: 'br', query: q, afzender: zk, doel: zk, vars: { ...v, verantwoordelijkZorgkantoor: zk }, verwacht: 'geen' });
    }
    add(['BRA0010', 'BRA0013'], { soort: 'ontbreekt (verantwoordelijkZorgkantoor)', register: 'br',
      query: 'query($id: UUID!) { overdracht(where: { overdrachtID: { eq: $id } }) { overdrachtID } }',
      afzender: od.verantwoordelijk_zorgkantoor, doel: od.verantwoordelijk_zorgkantoor, vars: { id: od.overdracht_id }, verwacht: '403' });
  }

  // ── BR, CIZ (BRA0011): alleen het CIZ
  {
    const b = BEM.get(open.bemiddeling_id);
    const zk = buiten(ZK_KANDIDATEN, betrokkenBij(b.bemiddeling_id).zk);
    add(['BRA0011'], { soort: 'controle', register: 'br', query: Q.QBR10, afzender: 'CIZ', doel: b.verantwoordelijk_zorgkantoor,
      vars: { wlzIndicatieID: b.wlz_indicatie_id }, verwacht: 'data' });
    add(['BRA0011'], { soort: 'buitenstaander (geen CIZ)', register: 'br', query: Q.QBR10, afzender: zk, doel: zk,
      vars: { wlzIndicatieID: b.wlz_indicatie_id }, verwacht: '403' });
    add(['BRA0011'], { soort: 'ontbreekt (wlzIndicatieID)', register: 'br',
      query: 'query($id: UUID!) { bemiddeling(where: { bemiddelingID: { eq: $id } }) { bemiddelingID } }',
      afzender: 'CIZ', doel: b.verantwoordelijk_zorgkantoor, vars: { id: b.bemiddeling_id }, verwacht: '403' });
  }

  // ── BR, CIZ (BRA0014): de uitvoerende zorgkantoren bij een indicatie.
  // Alleen de matrixvelden: bemiddelingID, wlzIndicatieID, uitvoerendZorgkantoor.
  {
    const b = BEM.get(open.bemiddeling_id);
    const zk = buiten(ZK_KANDIDATEN, betrokkenBij(b.bemiddeling_id).zk);
    const id = { wlzIndicatieID: b.wlz_indicatie_id };
    add(['BRA0014'], { soort: 'controle', register: 'br', query: Q.QBR11, afzender: 'CIZ', doel: b.verantwoordelijk_zorgkantoor, vars: id, verwacht: 'data' });
    add(['BRA0014'], { soort: 'buitenstaander (geen CIZ)', register: 'br', query: Q.QBR11, afzender: zk, doel: zk, vars: id, verwacht: '403' });
    add(['BRA0014'], { soort: 'ontbreekt (wlzIndicatieID)', register: 'br',
      query: 'query($id: UUID!) { bemiddeling(where: { bemiddelingID: { eq: $id } }) { bemiddelingspecificatie { uitvoerendZorgkantoor } } }',
      afzender: 'CIZ', doel: b.verantwoordelijk_zorgkantoor, vars: { id: b.bemiddeling_id }, verwacht: '403' });
    add(['BRA0014'], { soort: 'veld buiten de matrix (instelling)', register: 'br',
      query: 'query($w: UUID!) { bemiddeling(where: { wlzIndicatieID: { eq: $w } }) { bemiddelingspecificatie { uitvoerendZorgkantoor instelling } } }',
      afzender: 'CIZ', doel: b.verantwoordelijk_zorgkantoor, vars: { w: b.wlz_indicatie_id }, verwacht: '403' });
    add(['BRA0014'], { soort: 'root-query zonder wlzIndicatieID', register: 'br',
      query: 'query($zk: String!) { bemiddelingspecificatie(where: { uitvoerendZorgkantoor: { eq: $zk } }) { uitvoerendZorgkantoor } }',
      afzender: 'CIZ', doel: b.verantwoordelijk_zorgkantoor, vars: { zk: open.uitvoerend_zorgkantoor }, verwacht: '403' });
  }

  // ── IR (IRA0001-0004)
  const ind = kies('indicatie met bemiddeling en een niet-betrokken zorgkantoor en aanbieder', M.ir.wlz_indicatie,
    (i) => bemsVanIndicatie(i.wlz_indicatie_id).some((b) => specsVan(b.bemiddeling_id).some(lopend))
      && buiten(ZK_KANDIDATEN, betrokkenBijIndicatie(i.wlz_indicatie_id).zk)
      && buiten(ZA_KANDIDATEN, betrokkenBijIndicatie(i.wlz_indicatie_id).za));
  {
    const bt = betrokkenBijIndicatie(ind.wlz_indicatie_id);
    const zk = buiten(ZK_KANDIDATEN, bt.zk);
    const za = buiten(ZA_KANDIDATEN, bt.za);
    const initieel = ind.initieel_verantwoordelijk_zorgkantoor;
    const spec = bemsVanIndicatie(ind.wlz_indicatie_id).flatMap((b) => specsVan(b.bemiddeling_id)).find(lopend);
    const id = { wlzIndicatieID: ind.wlz_indicatie_id };
    add(['IRA0001'], { soort: 'controle', register: 'ir', query: Q.QIR1, afzender: initieel, doel: 'CIZ', vars: { ...id, initieelVerantwoordelijkZorgkantoor: initieel }, verwacht: 'data' });
    add(['IRA0001'], { soort: 'eigen waarde', register: 'ir', query: Q.QIR1, afzender: zk, doel: 'CIZ', vars: { ...id, initieelVerantwoordelijkZorgkantoor: zk }, verwacht: 'geen' });
    add(['IRA0001', 'IRA0002', 'IRA0003', 'IRA0004'], { soort: 'ontbreekt (wlzindicatieID)', register: 'ir',
      query: 'query($zk: String!) { wlzIndicatie(where: { initieelVerantwoordelijkZorgkantoor: { eq: $zk } }) { wlzindicatieID } }',
      afzender: initieel, doel: 'CIZ', vars: { zk: initieel }, verwacht: '403' });
    // Hier is het uitvoerend ook het initieel zorgkantoor; IRA0002 als enige
    // route staat onder "Enige route" hieronder.
    add(['IRA0002'], { soort: 'controle', register: 'ir', query: Q.QIR4, afzender: spec.uitvoerend_zorgkantoor, doel: 'CIZ', vars: id, verwacht: 'data' });
    add(['IRA0002'], { soort: 'buitenstaander', register: 'ir', query: Q.QIR4, afzender: zk, doel: 'CIZ', vars: id, verwacht: '403' });
    add(['IRA0003'], { soort: 'controle', register: 'ir', query: Q.QIR2, afzender: spec.instelling, doel: 'CIZ', vars: id, verwacht: 'data' });
    add(['IRA0003'], { soort: 'buitenstaander', register: 'ir', query: Q.QIR2, afzender: za, doel: 'CIZ', vars: id, verwacht: '403' });
  }
  {
    // IRA0004: nieuw verantwoordelijk zorgkantoor na overdracht
    const b = BEM.get(od.bemiddeling_id);
    const zk = buiten(ZK_KANDIDATEN, betrokkenBijIndicatie(b.wlz_indicatie_id).zk);
    const id = { wlzIndicatieID: b.wlz_indicatie_id };
    add(['IRA0004'], { soort: 'controle', register: 'ir', query: Q.QIR3, afzender: od.verantwoordelijk_zorgkantoor, doel: 'CIZ', vars: id, verwacht: 'data' });
    add(['IRA0004'], { soort: 'buitenstaander', register: 'ir', query: Q.QIR3, afzender: zk, doel: 'CIZ', vars: id, verwacht: '403' });

    // IRA0001, route QIR-0005-ZKn (UCIR-0005): het nieuwe zorgkantoor haalt met de
    // vier gegevens uit de ZK31 alleen de wlzIndicatieID op. Sandbox-interpretatie,
    // zie opa/policies/rules/ira0001.rego: het template vraagt de hele indicatie,
    // die blijft dicht (die volgt via QIR-0003-ZKn, IRA0004).
    const i = IND.get(b.wlz_indicatie_id);
    const vier = { bsn: i.bsn, besluitnummer: Number(i.besluitnummer), afgiftedatum: i.afgiftedatum, ingangsdatum: i.ingangsdatum };
    const alleenId = (keys) => `query(${keys.map((k) => `$${k}: ${k === 'besluitnummer' ? 'Int!' : k === 'bsn' ? 'String!' : 'Date!'}`).join(', ')}) {
      wlzIndicatie(where: { ${keys.map((k) => `${k}: { eq: $${k} }`).join(' ')} }) { wlzindicatieID } }`;
    const nieuw = od.verantwoordelijk_zorgkantoor;
    add(['IRA0001'], { soort: 'controle QIR-0005 (alleen wlzindicatieID, nieuw verantwoordelijk)', register: 'ir',
      query: alleenId(Object.keys(vier)), afzender: nieuw, doel: 'CIZ', vars: vier, verwacht: 'data' });
    add(['IRA0001'], { soort: 'QIR-0005-template (hele indicatie) blijft dicht', register: 'ir', query: Q.QIR5,
      afzender: nieuw, doel: 'CIZ', vars: vier, verwacht: '403' });
    add(['IRA0001'], { soort: 'QIR-0005 zonder ingangsdatum', register: 'ir', query: alleenId(['bsn', 'besluitnummer', 'afgiftedatum']),
      afzender: nieuw, doel: 'CIZ', vars: { bsn: vier.bsn, besluitnummer: vier.besluitnummer, afgiftedatum: vier.afgiftedatum }, verwacht: '403' });
    add(['IRA0001'], { soort: 'QIR-0005 met een verkeerde ingangsdatum', register: 'ir', query: alleenId(Object.keys(vier)),
      afzender: nieuw, doel: 'CIZ', vars: { ...vier, ingangsdatum: '1900-01-01' }, verwacht: 'geen' });
  }

  // ── LR, zorgkantoor (LRA0001-0004)
  // Een LR-record bij een toewijzing waar het zorgkantoor verantwoordelijk is,
  // plus een niet-betrokken zorgkantoor met een eigen lopende toewijzing.
  const zkGevallen = [
    [['LRA0001', 'LRA0002'], Q.QLR6, 'leveringperiodeID', M.lr.leveringperiode, 'leveringperiode_id', (r) => r.levering_id],
    [['LRA0001', 'LRA0002'], Q.QLR7, 'uitstelperiodeID', M.lr.uitstelperiode, 'uitstelperiode_id', (r) => r.levering_id],
    [['LRA0001', 'LRA0002'], Q.QLR8, 'afstelID', M.lr.afstel, 'afstel_id', (r) => r.levering_id],
    [['LRA0001', 'LRA0002'], Q.QLR10, 'behandelingperiodeID', M.lr.behandelingperiode, 'behandelingperiode_id', (r) => LP.get(r.leveringperiode_id)?.levering_id],
    [['LRA0003'], Q.QLR4, 'verzoekID', M.lr.verzoek, 'verzoek_id', (r) => r.levering_id],
  ];
  for (const [regels, q, idVar, rijen, pk, levVan] of zkGevallen) {
    const rij = kies(`${naamVan(q)}: record met een niet-betrokken zorgkantoor`, rijen, (r) => {
      const s = specVanLevering(levVan(r));
      return s && buiten(ZK_KANDIDATEN, betrokkenBij(s.bemiddeling_id).zk) && eigenSpecZk(buiten(ZK_KANDIDATEN, betrokkenBij(s.bemiddeling_id).zk));
    });
    const s = specVanLevering(levVan(rij));
    const zkEigen = BEM.get(s.bemiddeling_id).verantwoordelijk_zorgkantoor;
    const zk = buiten(ZK_KANDIDATEN, betrokkenBij(s.bemiddeling_id).zk);
    const aanbieder = LEV.get(levVan(rij)).agb_code;
    const v = { [idVar]: rij[pk], bemiddelingspecificatieID: s.bemiddelingspecificatie_id };
    add(regels, { soort: 'controle', register: 'lr', query: q, afzender: zkEigen, doel: aanbieder, vars: v, verwacht: 'data' });
    add(regels, { soort: 'buitenstaander', register: 'lr', query: q, afzender: zk, doel: aanbieder, vars: v, verwacht: '403' });
    add(regels, { soort: 'eigen toewijzing', register: 'lr', query: q, afzender: zk, doel: aanbieder,
      vars: { ...v, bemiddelingspecificatieID: eigenSpecZk(zk).bemiddelingspecificatie_id }, verwacht: 'geen' });
  }
  {
    const lev = kies('levering met een niet-betrokken zorgkantoor', M.lr.levering, (l) => {
      const s = SPEC.get(l.bemiddelingspecificatie_id);
      return s && buiten(ZK_KANDIDATEN, betrokkenBij(s.bemiddeling_id).zk);
    });
    const s = SPEC.get(lev.bemiddelingspecificatie_id);
    const zk = buiten(ZK_KANDIDATEN, betrokkenBij(s.bemiddeling_id).zk);
    const v = { bemiddelingspecificatieID: s.bemiddelingspecificatie_id };
    // QLR-0003-ZK is de algemene zorgkantoorquery: LRA0001 (uitvoerend) en LRA0002 (verantwoordelijk).
    add(['LRA0001', 'LRA0002'], { soort: 'controle', register: 'lr', query: Q.QLR3, afzender: BEM.get(s.bemiddeling_id).verantwoordelijk_zorgkantoor, doel: lev.agb_code, vars: v, verwacht: 'data' });
    add(['LRA0001', 'LRA0002'], { soort: 'buitenstaander', register: 'lr', query: Q.QLR3, afzender: zk, doel: lev.agb_code, vars: v, verwacht: '403' });
    const lp = kies('leveringsperiode', M.lr.leveringperiode, (r) => r.levering_id === lev.levering_id || specVanLevering(r.levering_id)?.bemiddeling_id === s.bemiddeling_id);
    add(['LRA0001', 'LRA0002', 'LRA0003', 'LRA0004'], { soort: 'ontbreekt (bemiddelingspecificatieID)', register: 'lr',
      query: 'query($id: UUID!) { leveringperiode(where: { leveringperiodeID: { eq: $id } }) { leveringperiodeID } }',
      afzender: BEM.get(specVanLevering(lp.levering_id).bemiddeling_id).verantwoordelijk_zorgkantoor, doel: lev.agb_code,
      vars: { id: lp.leveringperiode_id }, verwacht: '403' });
  }

  // ── LR, zorgkantoor informatief (LRA0004, QLR-0009-ZK, UCLR-0009): het
  // zorgkantoor is uitvoerend op een eigen toewijzing in dezelfde bemiddeling,
  // die in tijd overlapt met de opgevraagde. Gekozen zo dat het niet
  // verantwoordelijk is en niet uitvoerend op de opgevraagde (dan gelden
  // LRA0002/LRA0001): LRA0004 is de enige route.
  {
    let gekozen = null;
    for (const t of M.br.bemiddelingspecificatie.filter(lopend)) {
      if (!M.lr.levering.some((l) => l.bemiddelingspecificatie_id === t.bemiddelingspecificatie_id)) continue;
      const b = BEM.get(t.bemiddeling_id);
      const eigen = specsVan(t.bemiddeling_id).find((e) => lopend(e) && e.uitvoerend_zorgkantoor !== t.uitvoerend_zorgkantoor
        && e.uitvoerend_zorgkantoor !== b.verantwoordelijk_zorgkantoor);
      if (eigen) { gekozen = { t, eigen }; break; }
    }
    if (!gekozen) throw new Error('geen testdata: bemiddeling met toewijzingen van twee uitvoerende zorgkantoren (LRA0004)');
    const { t, eigen } = gekozen;
    const lev = M.lr.levering.find((l) => l.bemiddelingspecificatie_id === t.bemiddelingspecificatie_id);
    const zk = buiten(ZK_KANDIDATEN, betrokkenBij(t.bemiddeling_id).zk);
    const v = { bemiddelingspecificatieID: t.bemiddelingspecificatie_id };
    add(['LRA0004'], { soort: 'enige route (uitvoerend op een eigen, overlappende toewijzing)', register: 'lr', query: Q.QLR9,
      afzender: eigen.uitvoerend_zorgkantoor, doel: lev.agb_code, vars: v, verwacht: 'data', enigeRoute: true });
    add(['LRA0004'], { soort: 'buitenstaander', register: 'lr', query: Q.QLR9, afzender: zk, doel: lev.agb_code, vars: v, verwacht: '403' });
  }

  // ── LR, zorgaanbieder informatief (LRA0005): de aanbieder heeft een toewijzing in dezelfde bemiddeling
  {
    const lev = kies('levering bij een bemiddeling met een tweede aanbieder', M.lr.levering, (l) => {
      const s = SPEC.get(l.bemiddelingspecificatie_id);
      return s && specsVan(s.bemiddeling_id).some((x) => x.instelling !== l.agb_code)
        && buiten(ZA_KANDIDATEN, betrokkenBij(s.bemiddeling_id).za);
    });
    const s = SPEC.get(lev.bemiddelingspecificatie_id);
    const ander = specsVan(s.bemiddeling_id).find((x) => x.instelling !== lev.agb_code).instelling;
    const za = buiten(ZA_KANDIDATEN, betrokkenBij(s.bemiddeling_id).za);
    const v = { bemiddelingspecificatieIDInformatief: s.bemiddelingspecificatie_id };
    add(['LRA0005'], { soort: 'controle', register: 'lr', query: Q.QLR1, afzender: ander, doel: lev.agb_code, vars: v, verwacht: 'data' });
    // QLR-0001_1/_2-ZA: dezelfde uitvoerbare query; de varianten beschrijven de
    // PIP-controle met een beëindigde of een lopende eigen toewijzing.
    add(['LRA0005'], { soort: 'controle (variant _1)', register: 'lr', query: Q.QLR1a, afzender: ander, doel: lev.agb_code, vars: v, verwacht: 'data' });
    add(['LRA0005'], { soort: 'controle (variant _2)', register: 'lr', query: Q.QLR1b, afzender: ander, doel: lev.agb_code, vars: v, verwacht: 'data' });
    add(['LRA0005'], { soort: 'buitenstaander', register: 'lr', query: Q.QLR1, afzender: za, doel: lev.agb_code, vars: v, verwacht: '403' });
  }

  // ── LR, verzoekaanbieder (LRA0006): aanbieder = agb uit het token
  {
    const va = kies('verzoekaanbieder met een niet-betrokken aanbieder', M.lr.verzoekaanbieder, (r) => {
      const s = specVanLevering(VZ.get(r.verzoek_id)?.levering_id);
      return s && buiten(ZA_KANDIDATEN, betrokkenBij(s.bemiddeling_id).za);
    });
    const s = specVanLevering(VZ.get(va.verzoek_id).levering_id);
    const za = buiten(ZA_KANDIDATEN, betrokkenBij(s.bemiddeling_id).za);
    add(['LRA0006'], { soort: 'controle', register: 'lr', query: Q.QLR2, afzender: va.aanbieder, doel: va.aanbieder,
      vars: { verzoekAanbiederID: va.verzoekaanbieder_id, aanbieder: va.aanbieder }, verwacht: 'data' });
    add(['LRA0006'], { soort: 'eigen waarde', register: 'lr', query: Q.QLR2, afzender: za, doel: za,
      vars: { verzoekAanbiederID: va.verzoekaanbieder_id, aanbieder: za }, verwacht: 'geen' });
    add(['LRA0006'], { soort: 'ontbreekt (aanbieder)', register: 'lr',
      query: 'query($id: UUID!) { verzoekAanbieder(where: { verzoekAanbiederID: { eq: $id } }) { verzoekAanbiederID } }',
      afzender: va.aanbieder, doel: va.aanbieder, vars: { id: va.verzoekaanbieder_id }, verwacht: '403' });
  }
  // ── Enige route: uitvoerend ≠ verantwoordelijk zorgkantoor (BRB0070)
  // De zorgaanbieder heeft een contract met een zorgkantoor in een andere regio.
  // Het uitvoerend zorgkantoor is dan niet initieel of verantwoordelijk en heeft
  // geen overdracht ontvangen: alleen IRA0002 (IR) en LRA0001 (LR) geven het
  // toegang. Omgekeerd krijgt het verantwoordelijk zorgkantoor de LR-gegevens
  // alleen via LRA0002.
  {
    const s = kies('lopende toewijzing met een uitvoerend zorgkantoor dat nergens anders bij betrokken is, met leverings- en behandelingsperiode',
      M.br.bemiddelingspecificatie, (x) => {
        const b = BEM.get(x.bemiddeling_id);
        const u = x.uitvoerend_zorgkantoor;
        const lp = M.lr.leveringperiode.find((r) => LEV.get(r.levering_id)?.bemiddelingspecificatie_id === x.bemiddelingspecificatie_id);
        return lopend(x) && u !== b.verantwoordelijk_zorgkantoor
          && u !== IND.get(b.wlz_indicatie_id)?.initieel_verantwoordelijk_zorgkantoor
          && !bemsVanIndicatie(b.wlz_indicatie_id).some((bb) => bb.verantwoordelijk_zorgkantoor === u
            || odVan(bb.bemiddeling_id).some((o) => o.verantwoordelijk_zorgkantoor === u))
          && lp && M.lr.behandelingperiode.some((r) => r.leveringperiode_id === lp.leveringperiode_id);
      });
    const b = BEM.get(s.bemiddeling_id);
    const uitv = s.uitvoerend_zorgkantoor;
    const verantw = b.verantwoordelijk_zorgkantoor;
    const lev = M.lr.levering.find((l) => l.bemiddelingspecificatie_id === s.bemiddelingspecificatie_id);
    const lp = M.lr.leveringperiode.find((r) => r.levering_id === lev.levering_id);
    const bp = M.lr.behandelingperiode.find((r) => r.leveringperiode_id === lp.leveringperiode_id);
    const spec = s.bemiddelingspecificatie_id;
    const enig = { enigeRoute: true };
    add(['IRA0002'], { soort: 'enige route (uitvoerend, niet initieel)', register: 'ir', query: Q.QIR4, afzender: uitv, doel: 'CIZ',
      vars: { wlzIndicatieID: b.wlz_indicatie_id }, verwacht: 'data', ...enig });
    add(['LRA0001'], { soort: 'enige route (uitvoerend, niet verantwoordelijk)', register: 'lr', query: Q.QLR6, afzender: uitv, doel: lev.agb_code,
      vars: { leveringperiodeID: lp.leveringperiode_id, bemiddelingspecificatieID: spec }, verwacht: 'data', ...enig });
    add(['LRA0001'], { soort: 'enige route (uitvoerend, niet verantwoordelijk)', register: 'lr', query: Q.QLR10, afzender: uitv, doel: lev.agb_code,
      vars: { behandelingperiodeID: bp.behandelingperiode_id, bemiddelingspecificatieID: spec }, verwacht: 'data', ...enig });
    add(['LRA0002'], { soort: 'enige route (verantwoordelijk, niet uitvoerend)', register: 'lr', query: Q.QLR6, afzender: verantw, doel: lev.agb_code,
      vars: { leveringperiodeID: lp.leveringperiode_id, bemiddelingspecificatieID: spec }, verwacht: 'data', ...enig });
    // BR: het uitvoerend zorgkantoor ziet de toewijzing; het verantwoordelijk
    // zorgkantoor niet via de query voor uitvoerende zorgkantoren.
    const v = await specVars(s);
    add(['BRA0006'], { soort: 'controle (uitvoerend ≠ verantwoordelijk)', register: 'br', query: Q.QBR4, afzender: uitv, doel: uitv, vars: v, verwacht: 'data' });
    add(['BRA0006'], { soort: 'eigen waarde (verantwoordelijk, niet uitvoerend)', register: 'br', query: Q.QBR4, afzender: verantw, doel: verantw,
      vars: { ...v, uitvoerendZorgkantoor: verantw }, verwacht: 'geen' });
  }
  return G;
}

// ─── Uitvoeren ────────────────────────────────────────────────────────────────

// Lege resultaten: elke root-waarde is een lege lijst of null.
const leeg = (body) => body && body.data && Object.values(body.data).every((v) => v == null || (Array.isArray(v) && v.length === 0));
const heeftData = (body) => body && body.data && Object.values(body.data).some((v) => Array.isArray(v) ? v.length > 0 : v != null);

function beoordeel(g, r) {
  if (g.verwacht === 'data') return r.status === 200 && heeftData(r.body) && !r.body.errors;
  if (g.verwacht === '403') return r.status === 403;
  return r.status === 403 || (r.status === 200 && leeg(r.body));
}

async function main() {
  console.log(`Autorisatiecontrole tegen ${DEV} (PEP ${PEP})`);
  let lijst;
  try {
    lijst = await gevallen();
  } catch (err) {
    console.log(`\n✗ ${err.message}`);
    return 2;
  }
  if (FILTER) lijst = lijst.filter((g) => g.regels.some((r) => r.startsWith(FILTER)));
  let fouten = 0;
  let regelNu = '';
  for (const g of lijst) {
    const kop = g.regels.join(', ');
    if (kop !== regelNu) { console.log(`\n${kop}`); regelNu = kop; }
    const query = g.query.startsWith('query') ? g.query : specQuery(g.query);
    const r = await vraag(g.register, g.afzender, g.doel, query, g.vars);
    const ok = beoordeel(g, r);
    if (!ok) fouten++;
    const wat = g.query.startsWith('query') ? 'kernquery' : naamVan(g.query);
    const verwacht = { data: 'gegevens', 403: '403', geen: 'geen gegevens' }[g.verwacht];
    console.log(`  ${ok ? '✓' : '✗'} ${g.soort}: ${wat} als ${g.afzender} → ${r.status}${ok ? '' : ` (verwacht ${verwacht})`}`);
    if (!ok || VERBOSE) console.log(`      ${JSON.stringify(g.vars)}\n      ${JSON.stringify(r.body).slice(0, 300)}`);
  }
  console.log(fouten ? `\nAutorisatiecontrole: ${fouten} van ${lijst.length} controle(s) gefaald` : `\nAutorisatiecontrole: alle ${lijst.length} controles geslaagd`);
  return fouten ? 1 : 0;
}

if (require.main === module) {
  main().then((code) => process.exit(code), (err) => { console.log(`\n✗ Afgebroken: ${err.stack || err.message}`); process.exit(1); });
}

module.exports = { gevallen, beoordeel };
