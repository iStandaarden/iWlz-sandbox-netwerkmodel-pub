#!/usr/bin/env node
'use strict';
// ═══════════════════════════════════════════════════════════════════
// ketencontrole.js — speelt een herindicatie door de hele keten af
// ───────────────────────────────────────────────────────────────────
// Tegen een draaiende stack, via "Bronhouder spelen" in het developer-
// portaal en de PEP. Controleert wat de test-wizard niet raakt: de
// bronhouder-mutaties van IR, BR en LR, de notificaties die de registers
// zelf sturen, en raadplegen via de PEP met de spec-queries.
//
//   1. testdata laden
//   2. CIZ: nieuw indicatiebesluit voor casus 01B, eerdere besluiten laten
//      vervallen (IRB0032, IRI0009)  → NIEUWE_ en VERVALLEN_INDICATIE_
//      ZORGKANTOOR bij UZOVI 5508
//   3. zorgkantoor: toewijzing zonder bemiddeling wordt geweigerd (409)
//   4. zorgkantoor: bemiddeling aanmaken (BRB0013, BRG0019)
//   5. zorgkantoor: toewijzing aan 09090001 → NIEUWE_BEMIDDELING-
//      SPECIFICATIE_ZORGAANBIEDER bij AGB 09090001
//   6. zorgaanbieder 09090001 raadpleegt via de PEP de toewijzing
//      (QBR-0001-ZA) en het nieuwe besluit (QIR-0002-ZA); niet betrokken
//      zorgaanbieder 09090002 krijgt 403 (IRA0003); zorgkantoor 5515 met
//      de eigen uzovi in QIR-0001-ZKi krijgt geen indicatie (IRA0001)
//   7. zorgkantoor 5508 geeft in casus 01A (indicatie en bemiddeling lopen
//      al) zorgaanbieder 12345678 twee toewijzingen en het regiehouder-
//      schap; het zorgaanbieder-portaal (AGB 12345678) verwerkt de
//      notificaties zelf, maakt cliënt en leveringen aan en synchroniseert
//      ze naar het LR (QLR-0003-ZK)
//   8. in het portaal, telkens sync → notificatie van het LR aan 5508 →
//      spec-query: levering A start (leveringsperiode QLR-0006-ZK,
//      behandelingsperiode QLR-0010-ZK, verzoek QLR-0004-ZK met
//      verzoekaanbieder 09090001 QLR-0002-ZA, periode beëindigen met reden
//      19); niet betrokken zorgkantoor 5515 krijgt 403 (LRA0001/LRA0002) en
//      met een eigen toewijzing een lege lijst; levering B start niet
//      (uitstelperiode QLR-0007-ZK, beëindigen, afstel QLR-0008-ZK)
//   9. testdata opnieuw laden (beginstand), tenzij --laat-staan
//
// Gebruik:  node scripts/ketencontrole.js [--laat-staan]
// Omgeving: DEV_PORTAL_URL (http://localhost:3010), PEP_URL (http://localhost:4004),
//           ZA_PORTAL_URL (http://localhost:3002)
// Exit 1 als een controle faalt.
// ═══════════════════════════════════════════════════════════════════

const fs = require('fs');
const path = require('path');

const DEV = (process.env.DEV_PORTAL_URL || 'http://localhost:3010').replace(/\/+$/, '');
const PEP = (process.env.PEP_URL || 'http://localhost:4004').replace(/\/+$/, '');
const ZAP = (process.env.ZA_PORTAL_URL || 'http://localhost:3002').replace(/\/+$/, '');
const SPECS = path.join(__dirname, '..', 'iwlz-specs');
const LAAT_STAAN = process.argv.includes('--laat-staan');

const CASUS = '01B';
const ZA = '09090001';
// Partijen zonder relatie met de geraadpleegde gegevens: moeten 403 krijgen.
const ZA_ANDER = '09090002';
// Zorgkantoor zonder relatie met casus 01B (initieel verantwoordelijk is 5508).
const ZK_ANDER_IR = '5515';
// Stap 7-8: het zorgaanbieder-portaal (eigen AGB 12345678) krijgt in casus
// 01A twee toewijzingen. Daar lopen indicatie en bemiddeling al, zodat een
// levering kan starten (LRG0003: geen ingangsdatum in de toekomst).
const LR_CASUS = '01A';
const AANBIEDER = '12345678';
// Zorgkantoor zonder relatie met casus 01A, met een eigen toewijzing in de
// basisset: daarmee komt het door de PIP-check van het BR.
const ZK_ANDER_LR = '5515';
const ZK_ANDER_LR_SPEC = 'a0000002-0022-4000-a000-000000000010';

let fouten = 0;
let geladen = false;
function controle(cond, wat, detail) {
  if (cond) console.log(`  ✓ ${wat}`);
  else { fouten++; console.log(`  ✗ ${wat}${detail ? `\n      ${detail}` : ''}`); }
  return cond;
}
function stap(titel) { console.log(`\n${titel}`); }

async function json(url, init) {
  const r = await fetch(url, init);
  const body = await r.json().catch(() => ({}));
  return { status: r.status, body };
}
const post = (url, body) => json(url, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}),
});
const bronhouder = (actie, body) => post(`${DEV}/api/bronhouder-spelen/${actie}`, { casus: CASUS, ...body });

// Query-template letterlijk uit de spec-vault (```graphql-blok).
function specQuery(relPad) {
  const md = fs.readFileSync(path.join(SPECS, relPad), 'utf8');
  const m = md.match(/```graphql\n([\s\S]*?)```/);
  if (!m) throw new Error(`Geen graphql-blok in ${relPad}`);
  return m[1];
}

// Wacht tot een ontvanger een notificatie met dit eventType en recordID meldt
// die na `sinds` binnenkwam (een eerdere run kan hetzelfde record al gemeld
// hebben, bij vaste ID's uit de testdata).
async function wachtOpNotificatie(lijstUrl, eventType, recordDeel, ms = 15000, sinds = 0) {
  const einde = Date.now() + ms;
  while (Date.now() < einde) {
    const { body } = await json(lijstUrl);
    const n = (Array.isArray(body) ? body : []).find((x) =>
      x.eventType === eventType && String(x.recordID || '').includes(recordDeel)
      && Date.parse(x.ontvangenAt) >= sinds);
    if (n) return n;
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}

function datum(d) { return d.toISOString().slice(0, 10); }

const vraag = async (pad, tok, query, variables) => json(`${PEP}${pad}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${tok}` },
  body: JSON.stringify({ query, variables }),
});
async function token(doel, afzender) {
  const t = await post(`${DEV}/api/token/genereer`,
    { doelOrganisatieId: doel, functionaliteit: 'REGISTER', afzenderOrganisatieId: afzender });
  return t.body.access_token || t.body.token || t.body.nidToken;
}

// Is `agb` op Software aansluiten geregistreerd als eigen software, dan
// zet elke actie van Bronhouder spelen zijn notificaties in het adresboek
// naar die software, en komen ze nooit bij de ontvanger van de sandbox.
// Liever vooraf één duidelijke melding dan een onbegrijpelijke fout halverwege.
async function registratieAlsEigenSoftware(agb) {
  let antwoord;
  try {
    antwoord = await json(`${DEV}/api/modus/overzicht`);
  } catch (_) {
    return null; // portaal niet bereikbaar: de controles zelf melden het wel
  }
  const a = ((antwoord.body && antwoord.body.agbs) || []).find((x) => x && x.agb === agb);
  return a && a.externNotificatieEndpoint ? a.externNotificatieEndpoint : null;
}

async function main() {
  console.log(`Ketencontrole tegen ${DEV} (PEP ${PEP}, zorgaanbieder-portaal ${ZAP})`);

  const eigen = await registratieAlsEigenSoftware(ZA);
  if (!controle(!eigen, `AGB ${ZA} is niet geregistreerd als eigen software`,
    `AGB ${ZA} staat op Software aansluiten geregistreerd met notificatie-adres ${eigen}. ` +
    `Notificaties voor ${ZA} gaan dan naar die software en niet naar de sandbox. ` +
    `Verwijder de registratie (Software aansluiten, Overzicht van je koppelingen, Verwijderen) ` +
    `en start de ketencontrole opnieuw.`)) return;

  stap('1. Testdata laden');
  const laden = await post(`${DEV}/api/testdata/laden`);
  if (!controle(laden.status === 200 && laden.body.ok === true, 'testdata geladen', JSON.stringify(laden.body).slice(0, 300))) return;
  geladen = true;

  const stand0 = await json(`${DEV}/api/bronhouder-spelen/casus/${CASUS}`);
  if (!controle(stand0.status === 200 && stand0.body.indicatie, `casus ${CASUS} heeft een indicatie`, JSON.stringify(stand0.body).slice(0, 300))) return;
  const oud = stand0.body.indicatie;
  const uzovi = stand0.body.uzovi;

  stap('2. CIZ: nieuw indicatiebesluit, eerdere besluiten laten vervallen');
  const vandaag = new Date();
  const ingang = new Date(Date.UTC(vandaag.getUTCFullYear(), vandaag.getUTCMonth() + 1, 1));
  const vervaldatum = datum(new Date(ingang.getTime() - 86400000));
  const nieuw = await bronhouder('ciz/nieuw', {
    besluitnummer: String(Number(oud.besluitnummer) + 1), afgiftedatum: datum(vandaag), ingangsdatum: datum(ingang),
    grondslag: '02', zzpCode: '755', vorigeVervallen: '1',
  });
  const nieuwId = nieuw.body.resultaat?.wlzindicatieID;
  if (!controle(nieuw.status === 200 && nieuwId, 'nieuw besluit vastgelegd', JSON.stringify(nieuw.body).slice(0, 300))) return;
  const vervallen = nieuw.body.resultaat.vervallen || [];
  controle(vervallen.length === 1 && vervallen[0].wlzindicatieID === oud.wlzindicatieID
    && vervallen[0].succes && vervallen[0].vervaldatum === vervaldatum,
    `besluit ${oud.besluitnummer} vervallen per ${vervaldatum} (IRI0009)`, JSON.stringify(vervallen));
  const partij = `${DEV}/api/sandbox-partij/notificaties`;
  const nNieuw = await wachtOpNotificatie(partij, 'NIEUWE_INDICATIE_ZORGKANTOOR', nieuwId);
  controle(nNieuw && nNieuw.ontvanger === `UZOVI ${uzovi}` && nNieuw.afzender === 'KVK 62253778',
    `NIEUWE_INDICATIE_ZORGKANTOOR van CIZ bij UZOVI ${uzovi}`, JSON.stringify(nNieuw));
  const nVerv = await wachtOpNotificatie(partij, 'VERVALLEN_INDICATIE_ZORGKANTOOR', oud.wlzindicatieID);
  controle(nVerv && nVerv.ontvanger === `UZOVI ${uzovi}`, `VERVALLEN_INDICATIE_ZORGKANTOOR bij UZOVI ${uzovi}`, JSON.stringify(nVerv));

  const toewijzing = {
    wlzIndicatieID: nieuwId, instelling: ZA, leveringsvorm: '4', zzpCode: '755',
    soortToewijzing: '1', toewijzingIngangsdatum: datum(ingang),
  };

  stap('3. Zorgkantoor: toewijzing zonder bemiddeling');
  const zonder = await bronhouder('zk/toewijzing', toewijzing);
  controle(zonder.status === 409 && /Bemiddeling aanmaken/.test(zonder.body.error || ''),
    'geweigerd met 409 en verwijzing naar "Bemiddeling aanmaken"', JSON.stringify(zonder.body));

  stap('4. Zorgkantoor: bemiddeling aanmaken');
  const bem = await bronhouder('zk/bemiddeling', { wlzIndicatieID: nieuwId });
  controle(bem.status === 200 && bem.body.resultaat?.bemiddelingID && bem.body.notificatie === null,
    'bemiddeling aangemaakt, zonder notificatie', JSON.stringify(bem.body).slice(0, 300));
  controle(bem.body.resultaat?.verantwoordelijkheidIngangsdatum === datum(vandaag),
    'verantwoordelijkheid vanaf de afgiftedatum (BRG0019)', JSON.stringify(bem.body.resultaat));
  const nogEens = await bronhouder('zk/bemiddeling', { wlzIndicatieID: nieuwId });
  controle(nogEens.status === 409, 'tweede bemiddeling geweigerd (409)', JSON.stringify(nogEens.body));

  stap(`5. Zorgkantoor: toewijzing aan ${ZA}`);
  const tw = await bronhouder('zk/toewijzing', toewijzing);
  const specId = tw.body.resultaat?.bemiddelingspecificatieID;
  if (!controle(tw.status === 200 && specId, 'toewijzing vastgelegd', JSON.stringify(tw.body).slice(0, 300))) return;
  if ((tw.body.jouwSoftware || []).includes(ZA)) {
    console.log(`  – AGB ${ZA} is geregistreerd voor eigen software; de notificatie gaat daarheen en wordt hier niet gecontroleerd`);
  } else {
    const nZa = await wachtOpNotificatie(`${DEV}/api/flowtest/ontvangen-notificaties`,
      'NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER', specId);
    controle(nZa && nZa.ontvanger === `AGB ${ZA}` && nZa.afzender === `UZOVI ${uzovi}`,
      `NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER van UZOVI ${uzovi} bij AGB ${ZA}`, JSON.stringify(nZa));
  }

  stap(`6. Zorgaanbieder ${ZA} raadpleegt via de PEP`);
  const br = await vraag('/br/graphql', await token(uzovi, ZA),
    specQuery('bemiddelingsregister-1/graphql/queries/zorgaanbieder/QBR-0001-ZA.md'),
    { bemiddelingspecificatieID: specId, instelling: ZA });
  const spec = br.body.data?.bemiddelingspecificatie?.[0];
  controle(br.status === 200 && spec?.bemiddelingspecificatieID === specId && spec.zzpCode === '755',
    'QBR-0001-ZA: de nieuwe toewijzing', JSON.stringify(br.body).slice(0, 300));
  const ir = await vraag('/ir/graphql', await token('CIZ', ZA),
    specQuery('indicatieregister-2/graphql/queries/zorgaanbieder/QIR-0002-ZA.md'),
    { wlzIndicatieID: nieuwId });
  const ind = ir.body.data?.wlzIndicatie?.[0];
  controle(ir.status === 200 && ind?.wlzindicatieID === nieuwId && ind.initieelVerantwoordelijkZorgkantoor === uzovi,
    'QIR-0002-ZA: het nieuwe indicatiebesluit', JSON.stringify(ir.body).slice(0, 300));
  // Niet betrokken zorgaanbieder: de PIP-check van IRA0003 in het BR weigert
  const irAnder = await vraag('/ir/graphql', await token('CIZ', ZA_ANDER),
    specQuery('indicatieregister-2/graphql/queries/zorgaanbieder/QIR-0002-ZA.md'),
    { wlzIndicatieID: nieuwId });
  controle(irAnder.status === 403 && !irAnder.body.data,
    `QIR-0002-ZA: niet betrokken zorgaanbieder ${ZA_ANDER} wordt geweigerd (IRA0003)`, JSON.stringify(irAnder.body).slice(0, 300));
  // IRA0001 heeft geen PIP-check: de PDP vergelijkt initieelVerantwoordelijkZorgkantoor
  // uit de query met het token. Een ander zorgkantoor dat zijn eigen uzovi invult,
  // komt door de PDP; het IR moet dan geen indicatie geven.
  const irZk = await vraag('/ir/graphql', await token('CIZ', ZK_ANDER_IR),
    specQuery('indicatieregister-2/graphql/queries/zorgkantoor/QIR-0001-ZKi.md'),
    { wlzIndicatieID: nieuwId, initieelVerantwoordelijkZorgkantoor: ZK_ANDER_IR });
  controle(irZk.status === 200 && Array.isArray(irZk.body.data?.wlzIndicatie) && irZk.body.data.wlzIndicatie.length === 0,
    `QIR-0001-ZKi: zorgkantoor ${ZK_ANDER_IR} met de eigen uzovi in het filter krijgt het besluit van ${uzovi} niet`,
    JSON.stringify(irZk.body).slice(0, 300));

  await leveringen();
}

function maandBegin(d, delta) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + delta, 1)); }

async function leveringen() {
  const casus = await json(`${DEV}/api/bronhouder-spelen/casus/${LR_CASUS}`);
  const bemLr = casus.body.bemiddeling;
  if (!controle(casus.status === 200 && bemLr, `casus ${LR_CASUS} heeft een bemiddeling`, JSON.stringify(casus.body).slice(0, 300))) return;
  const zk = casus.body.uzovi;
  const bsn = casus.body.client.bsn;
  // Start: eerste dag van vorige maand, niet vóór de verantwoordelijkheid
  const start = [datum(maandBegin(new Date(), -1)), bemLr.verantwoordelijkheidIngangsdatum].sort()[1];
  const gisteren = datum(new Date(Date.now() - 86400000));
  const vandaag = datum(new Date());
  const bh = (actie, body) => post(`${DEV}/api/bronhouder-spelen/${actie}`, { casus: LR_CASUS, ...body });

  stap(`7. Zorgkantoor ${zk}: twee toewijzingen en regiehouderschap voor ${AANBIEDER} (casus ${LR_CASUS})`);
  // A: de levering start. B: de levering start niet (uitstel, dan afstel).
  const specs = {};
  for (const [naam, leveringsvorm] of [['A', '4'], ['B', '5']]) {
    const tw = await bh('zk/toewijzing', {
      instelling: AANBIEDER, leveringsvorm, zzpCode: casus.body.indicatie.geindiceerdZorgzwaartepakket[0].zzpCode,
      soortToewijzing: '1', toewijzingIngangsdatum: start,
    });
    specs[naam] = tw.body.resultaat?.bemiddelingspecificatieID;
    if (!controle(tw.status === 200 && specs[naam], `toewijzing ${naam} (leveringsvorm ${leveringsvorm}) vanaf ${start}`,
      JSON.stringify(tw.body).slice(0, 300))) return;
  }
  // LRB0051: alleen de regiehouder mag een verzoek indienen; 1 = coördinator zorg thuis (COD1004)
  const rh = await bh('zk/regiehouder', { instelling: AANBIEDER, regierol: '1', ingangsdatum: start });
  if (!controle(rh.status === 200 && rh.body.resultaat?.regiehouderID, `${AANBIEDER} regiehouder vanaf ${start}`,
    JSON.stringify(rh.body).slice(0, 300))) return;

  // Het portaal verwerkt NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER zelf:
  // dossier ophalen (QBR-0001/0003-ZA, QIR-0002-ZA), cliënt en levering
  // aanmaken, en die synchroniseren naar het LR.
  const za = (pad, init = {}) => json(`${ZAP}${pad}`,
    { ...init, headers: { 'content-type': 'application/json', 'x-agb-code': AANBIEDER, ...(init.headers || {}) } });
  let dossier = null;
  const einde = Date.now() + 45000;
  while (Date.now() < einde) {
    const lijst = await za('/api/clienten');
    const zc = (lijst.body.data || []).find((c) => c.bsn === bsn);
    if (zc) {
      const d = (await za(`/api/clienten/${zc.za_client_id}`)).body.data;
      const lev = (id) => (d.leveringen || []).find((l) => l.bemiddelingspecificatie_id === id && l.sync_status === 'GESYNCHRONISEERD');
      const isRegie = (d.regiehouders || []).some((r) => r.instelling === AANBIEDER);
      if (lev(specs.A) && lev(specs.B) && isRegie) { dossier = { client: zc.za_client_id, A: lev(specs.A), B: lev(specs.B) }; break; }
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  if (!controle(dossier, 'het portaal heeft beide leveringen aangemaakt en naar het LR gesynchroniseerd',
    'niet binnen 45 s; zie de log van zorgaanbieder-portaal (notificatie-worker, sync-worker)')) return;
  const tokZk = await token(AANBIEDER, zk);
  for (const naam of ['A', 'B']) {
    const r = await vraag('/lr/graphql', tokZk, specQuery('leveringsregister-1/graphql/queries/zorgkantoor/QLR-0003-ZK.md'),
      { bemiddelingspecificatieID: specs[naam] });
    controle(r.status === 200 && r.body.data?.levering?.[0]?.leveringID === dossier[naam].centrale_register_id,
      `QLR-0003-ZK: zorgkantoor ${zk} ziet levering ${naam} in het LR`, JSON.stringify(r.body).slice(0, 300));
  }

  stap(`8. Zorgaanbieder ${AANBIEDER}: leveringsgegevens via het zorgaanbieder-portaal`);
  // Telkens: portaal legt vast → sync naar het LR → notificatie van het LR →
  // het zorgkantoor raadpleegt via de PEP met de spec-query.
  const actie = (a) => zaActie({ ...a, zk, client: dossier.client });

  // Levering A start op de ingangsdatum van de toewijzing
  const lp = await actie({
    wat: 'A: leveringsperiode vastleggen', methode: 'POST', pad: 'leveringperiode',
    body: { zaLeveringId: dossier.A.za_levering_id, ingangsdatum: start },
    idVan: (d) => d.za_leveringperiode_id, eventType: 'NIEUWE_LEVERINGPERIODE_ZORGKANTOOR',
    query: 'zorgkantoor/QLR-0006-ZK.md', idVar: 'leveringperiodeID', specId: specs.A,
    klopt: (r) => r.ingangsdatum === start && !r.einddatum,
  });
  if (!lp) return;
  await actie({
    wat: 'A: behandelingsperiode vastleggen', methode: 'POST', pad: 'behandelingperiode',
    body: { zaLeveringperiodeId: lp.za_leveringperiode_id, ingangsdatum: start, einddatum: gisteren },
    idVan: (d) => d.za_behandelingperiode_id, eventType: 'NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR',
    query: 'zorgkantoor/QLR-0010-ZK.md', idVar: 'behandelingperiodeID', specId: specs.A,
    klopt: (r) => r.ingangsdatum === start && r.einddatum === gisteren,
  });
  // Verzoek om MPT door regiehouder AANBIEDER (LRB0051), met een tweede
  // aanbieder (09090001) die zelf genotificeerd wordt (LRB0058).
  const ingangVerzoek = datum(maandBegin(new Date(), 1));
  const verzoek = await actie({
    wat: 'A: verzoek om MPT indienen', methode: 'POST', pad: 'verzoek',
    body: {
      zaLeveringId: dossier.A.za_levering_id, verzoekdatum: vandaag, product: '810',
      toewijzingSoort: '1', leveringsvorm: '7', doelmatig: '1', verantwoord: '1',
      verzoekaanbieders: [
        { aanbieder: AANBIEDER, toewijzingIngangsdatum: ingangVerzoek, toewijzingPercentage: 6000, regiehouder: '1' },
        { aanbieder: ZA, toewijzingIngangsdatum: ingangVerzoek, toewijzingPercentage: 4000, regiehouder: '2' },
      ],
    },
    idVan: (d) => (d.verzoek || d).za_verzoek_id, eventType: 'NIEUW_VERZOEK_ZORGKANTOOR',
    query: 'zorgkantoor/QLR-0004-ZK.md', idVar: 'verzoekID', specId: specs.A,
    klopt: (r) => r.product === '810' && r.leveringsvorm === '7',
  });
  const va = (verzoek?.aanbieders || verzoek?.verzoekaanbieders || []).find((a) => a.aanbieder === ZA);
  if (controle(va, `verzoekaanbieder ${ZA} aangemaakt`, JSON.stringify(verzoek).slice(0, 300))) {
    const sindsVa = Date.now() - 60000; // vóór de verzoek-actie
    const nVa = await wachtOpNotificatie(`${DEV}/api/flowtest/ontvangen-notificaties`,
      'NIEUW_VERZOEKAANBIEDER_AANBIEDER', va.za_verzoekaanbieder_id, 45000, sindsVa);
    controle(nVa && nVa.ontvanger === `AGB ${ZA}` && nVa.afzender === `AGB ${AANBIEDER}`,
      `NIEUW_VERZOEKAANBIEDER_AANBIEDER van AGB ${AANBIEDER} bij AGB ${ZA}`, JSON.stringify(nVa));
    const r = await vraag('/lr/graphql', await token(AANBIEDER, ZA),
      specQuery('leveringsregister-1/graphql/queries/aanbieder/QLR-0002-ZA.md'),
      { verzoekAanbiederID: va.za_verzoekaanbieder_id, aanbieder: ZA });
    controle(r.status === 200 && r.body.data?.verzoekAanbieder?.[0]?.toewijzingPercentage === 4000,
      `QLR-0002-ZA: aanbieder ${ZA} ziet de aanvraag`, JSON.stringify(r.body).slice(0, 300));
  }
  // Einddatum gisteren: niet in de toekomst (LRG0008); reden verplicht bij een
  // einddatum (LRG0043), 19 = levering definitief beëindigd (COD1005, LRI0006).
  await actie({
    wat: `A: leveringsperiode beëindigen per ${gisteren}`, methode: 'PUT', pad: `leveringperiode/${lp.za_leveringperiode_id}`,
    body: { einddatum: gisteren, beeindigingReden: '19' },
    idVan: () => lp.za_leveringperiode_id, eventType: 'GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR',
    query: 'zorgkantoor/QLR-0006-ZK.md', idVar: 'leveringperiodeID', specId: specs.A,
    klopt: (r) => r.einddatum === gisteren && r.beeindigingReden === '19',
  });
  const qlr6 = specQuery('leveringsregister-1/graphql/queries/zorgkantoor/QLR-0006-ZK.md');
  // Niet betrokken zorgkantoor: de PIP-checks van LRA0001/LRA0002 in het BR weigeren
  const lrAnder = await vraag('/lr/graphql', await token(AANBIEDER, ZK_ANDER_LR), qlr6,
    { leveringperiodeID: lp.za_leveringperiode_id, bemiddelingspecificatieID: specs.A });
  controle(lrAnder.status === 403 && !lrAnder.body.data,
    `QLR-0006-ZK: niet betrokken zorgkantoor ${ZK_ANDER_LR} wordt geweigerd (LRA0001/LRA0002)`, JSON.stringify(lrAnder.body).slice(0, 300));
  // Met een eigen toewijzing komt het door de PDP; het LR geeft de periode
  // niet, want die hoort bij een andere bemiddelingspecificatie (UCLR-0006)
  const lrEigen = await vraag('/lr/graphql', await token(AANBIEDER, ZK_ANDER_LR), qlr6,
    { leveringperiodeID: lp.za_leveringperiode_id, bemiddelingspecificatieID: ZK_ANDER_LR_SPEC });
  controle(lrEigen.status === 200 && Array.isArray(lrEigen.body.data?.leveringperiode) && lrEigen.body.data.leveringperiode.length === 0,
    `QLR-0006-ZK: zorgkantoor ${ZK_ANDER_LR} met een eigen toewijzing krijgt de periode niet (koppeling aan de bemiddelingspecificatie)`,
    JSON.stringify(lrEigen.body).slice(0, 300));

  // Levering B: de cliënt wacht (uitstel vanaf de toewijzing), wil de zorg
  // daarna niet meer: uitstel beëindigen, aansluitend afstel (LRI0006,
  // LRI0008, LRG0002). Uitstel: reden 18, status 7, classificatie 12
  // (COD1006, COD167, COD168); afstel: reden 12, cliënt wil de zorg niet (COD1007).
  const up = await actie({
    wat: 'B: uitstelperiode vastleggen', methode: 'POST', pad: 'uitstelperiode',
    body: { zaLeveringId: dossier.B.za_levering_id, ingangsdatum: start, reden: '18', leveringsstatus: '7', leveringsstatusClassificatie: '12' },
    idVan: (d) => d.za_uitstelperiode_id, eventType: 'NIEUWE_UITSTELPERIODE_ZORGKANTOOR',
    query: 'zorgkantoor/QLR-0007-ZK.md', idVar: 'uitstelperiodeID', specId: specs.B,
    klopt: (r) => r.ingangsdatum === start && !r.einddatum,
  });
  if (!up) return;
  await actie({
    wat: `B: uitstelperiode beëindigen per ${gisteren}`, methode: 'PUT', pad: `uitstelperiode/${up.za_uitstelperiode_id}`,
    body: { einddatum: gisteren },
    idVan: () => up.za_uitstelperiode_id, eventType: 'GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR',
    query: 'zorgkantoor/QLR-0007-ZK.md', idVar: 'uitstelperiodeID', specId: specs.B,
    klopt: (r) => r.einddatum === gisteren,
  });
  await actie({
    wat: 'B: afstel vastleggen', methode: 'POST', pad: 'afstel',
    body: { zaLeveringId: dossier.B.za_levering_id, afsteldatum: vandaag, reden: '12' },
    idVan: (d) => d.za_afstel_id, eventType: 'NIEUW_AFSTEL_ZORGKANTOOR',
    query: 'zorgkantoor/QLR-0008-ZK.md', idVar: 'afstelID', specId: specs.B,
    klopt: (r) => r.afsteldatum === vandaag && r.reden === '12',
  });
}

// Eén actie in het zorgaanbieder-portaal (als AANBIEDER), gevolgd door de
// notificatie van het LR aan zorgkantoor `zk` en raadplegen door dat
// zorgkantoor. Records die het portaal nieuw aanmaakt hebben in het LR
// hetzelfde ID. Geeft de portaal-data terug.
async function zaActie({ wat, methode, pad, body, idVan, eventType, query, idVar, specId, klopt, zk, client }) {
  const sinds = Date.now() - 2000;
  const res = await json(`${ZAP}/api/clienten/${client}/${pad}`, {
    method: methode,
    headers: { 'content-type': 'application/json', 'x-agb-code': AANBIEDER },
    body: JSON.stringify(body),
  });
  const id = res.body.success && idVan(res.body.data);
  if (!controle(res.status === 200 && id, `${wat}: vastgelegd in het portaal`, JSON.stringify(res.body).slice(0, 300))) return null;
  const n = await wachtOpNotificatie(`${DEV}/api/sandbox-partij/notificaties`, eventType, id, 45000, sinds);
  controle(n && n.ontvanger === `UZOVI ${zk}` && n.afzender === `AGB ${AANBIEDER}`,
    `${eventType} bij UZOVI ${zk}`,
    n ? JSON.stringify(n) : 'geen notificatie binnen 45 s; zie de log van zorgaanbieder-portaal (sync naar het LR)');
  const r = await vraag('/lr/graphql', await token(AANBIEDER, zk),
    specQuery(`leveringsregister-1/graphql/queries/${query}`), { [idVar]: id, bemiddelingspecificatieID: specId });
  const rij = Object.values(r.body.data || {})[0]?.[0];
  controle(r.status === 200 && rij?.[idVar] === id && klopt(rij),
    `${query.split('/')[1].replace('.md', '')}: zorgkantoor ${zk} ziet het resultaat`, JSON.stringify(r.body).slice(0, 300));
  return res.body.data;
}

// Ook na een fout of afbreking: beginstand herstellen.
async function herstel() {
  if (LAAT_STAAN || !geladen) return;
  stap('9. Testdata opnieuw laden (beginstand)');
  try {
    const terug = await post(`${DEV}/api/testdata/laden`);
    controle(terug.status === 200 && terug.body.ok === true, 'beginstand hersteld');
  } catch (err) {
    controle(false, 'beginstand hersteld', err.message);
  }
}

main()
  .catch((err) => { fouten++; console.log(`\n✗ Afgebroken: ${err.message}`); })
  .then(herstel)
  .finally(() => {
    console.log(fouten ? `\nKetencontrole: ${fouten} controle(s) gefaald` : '\nKetencontrole: alles geslaagd');
    process.exit(fouten ? 1 : 0);
  });
