// ═══════════════════════════════════════════════════════════════════
// fixtures/br.js — Bemiddelingsregister-records per casus
// ───────────────────────────────────────────────────────────────────
// Exporteert vier gescheiden record-arrays:
//   • clients       — één BR-Client per unieke cliënt uit registry
//   • bemiddelingen — één Bemiddeling per casus (koppelt Client aan
//     de WlzIndicatie uit IR)
//   • bemiddelingspecificaties — 1..N BS per casus
//   • regiehouders  — 1..N Regiehouder per casus
//
// Elk register-record draagt een `casus`-tag. Cross-register-koppelingen
// (`wlzIndicatieID`, cliëntID) worden opgevraagd via de registry-uuid()
// helper zodat IR ↔ BR ↔ LR consistent zijn.
//
// Codelijstwaarden (verifieerd tegen iwlz-specs/):
//   COD578 leveringsvorm       : 2 (PGB), 4 (Verblijf), 5 (VPT), 7 (MPT)
//   COD163 zzpCode             : conform casus (753/754/755/783/804/808/810/826/828/999)
//   COD165 soortToewijzing     : 1 (Regulier), 3 (Overbrugging)
//   COD260 opname/meerzorg     : 1 (Ja), 2 (Nee)
//   COD172 redenIntrekking     : 4 (Overplaatsing), 5 (Wijziging leveringsvorm)
//   COD1004 regierol           : 1 (Coördinator zorg thuis), 2 (Dossierhouder)
//
// §4-correcties uit casuistiek-analyse.md verwerkt:
//   • Casus 14: PGB-combinatie → drie BS'en, NIET leveringsvorm 6.
//     BS1 = MPT 7 (placeholder, beëindigd);
//     BS2 = PGB 2 (definitief, pgbPercentage 35);
//     BS3 = MPT 7 (definitief, percentage 65).
//   • Casus 07: GEEN `classificatie`-veld op BS; redenIntrekking = 5
//     (Wijziging leveringsvorm, COD172), niet 8.
//   • Casus 5B: VPT-overbrugging → regierol 2 (Dossierhouder), niet 1
//     (BRG0036: dossierhouder verplicht bij VPT).
// ═══════════════════════════════════════════════════════════════════

const {
  uuid,
  clientVoorCasus,
  CLIENTEN,
  agb,
} = require('./registry');

// ── Helpers ─────────────────────────────────────────────────────────

// Bemiddeling per casus. Cliënt-info + WlzIndicatie-UUID komen mee.
function bem(casus, verantwoordelijkheidIngangsdatum, verantwoordelijkheidEinddatum = null) {
  const client = clientVoorCasus(casus);
  // Vervolgcasus (03B-1 e.d.) verwijzen naar de IR-indicatie van de
  // hoofd-casus (03A). Master-index: welke casus IR bevatten is bekend
  // uit CASUS_LIJST-context. Simpelste keuze: als er GEEN eigen IR-
  // record is (casus zonder Registers-kolom IR), laat wlzIndicatieID
  // verwijzen naar het IR-record van de hoofd-casus.
  const wlzIRcasus = irCasusVoor(casus);
  return {
    casus,
    bemiddelingID: uuid('Bemiddeling', casus),
    wlzIndicatieID: uuid('WlzIndicatie', wlzIRcasus),
    verantwoordelijkZorgkantoor: client.uzovi,
    verantwoordelijkheidIngangsdatum,
    verantwoordelijkheidEinddatum,
    _client: client,
    clientID: client.clientID,
  };
}

// Vervolgcasus → hoofd-casus met IR-record.
function irCasusVoor(casus) {
  const map = {
    '01A': '01A', '01B': '01B', '02': '02',
    '03A': '03A', '03B-1': '03A', '03B-2': '03A',
    '04A': '04A', '04B': '04A',
    '5A':  '5A',  '5B':  '5A',
    '6A':  '6A',  '6B-1': '6A', '6B-2': '6A',
    '07':  '07',  '08':  '08',  '09':  '09',
    '10A': '10A', '10B': '10A',
    '11':  '11',  '12':  '13A',
    '13A': '13A', '13B': '13A', '13C': '13A', '13D-1': '13A', '13D-2': '13A',
    '14':  '14',  '15A': '15A', '15B': '15A',
    '16H': '16H', '17I': '17I',
  };
  return map[casus] || casus;
}

// BemiddelingsSpecificatie-factory.
function bs({ casus, seq = 1, leveringsvorm, zzpCode, toewijzingIngangsdatum, vaststellingMoment,
             instelling, percentage = null, pgbPercentage = null, opname = null,
             redenIntrekking = null, etmalen = null, soortToewijzing = '1',
             toewijzingEinddatum = null, uitvoerendZorgkantoor }) {
  return {
    casus,
    bemiddelingspecificatieID: uuid('Bemiddelingspecificatie', casus, seq),
    leveringsvorm,
    zzpCode,
    toewijzingIngangsdatum,
    toewijzingEinddatum,
    instelling,
    uitvoerendZorgkantoor,
    vaststellingMoment,
    percentage,
    pgbPercentage,
    opname,
    redenIntrekking,
    etmalen,
    instellingBestemming: null,
    soortToewijzing,
    bemiddelingID: uuid('Bemiddeling', casus),  // link naar Bemiddeling
  };
}

// Regiehouder-factory.
function rh({ casus, seq = 1, instelling, regierol, ingangsdatum, einddatum = null }) {
  return {
    casus,
    regiehouderID: uuid('Regiehouder', casus, seq),
    instelling,
    ingangsdatum,
    einddatum,
    regierol,
    bemiddelingID: uuid('Bemiddeling', casus),
  };
}

// ── Cliënten ────────────────────────────────────────────────────────
// Eén BR-Client per unieke cliënt (18 records sinds ITEM-0144 fase C
// herwerk: BRG0023 Optie B, variant-casus delen root-cliënt). BR-Client
// heeft geen `casus`-veld op record-niveau — hij hoort bij de
// bemiddelingen. Voor filterbaarheid krijgt elke Client tóch een
// casus-lijst zodat de Voorbeelddata-pagina cliënten per casus kan tonen.
//
// ITEM-0144 fase C: taal is null omdat communicatievorm ook null is
// (GGR0003 biconditioneel: taal gevuld ⟺ communicatievorm='1').
const clients = CLIENTEN.map(c => ({
  casus: null,   // Client is casus-onafhankelijk; filtering gaat via Bemiddeling
  clientID: c.clientID,
  bsn: c.bsn,
  leefeenheid: null,
  huisarts: null,
  communicatievorm: null,
  taal: null,
  _naam: c.naam,
}));

// ── Bemiddelingen ────────────────────────────────────────────────────
// ITEM-0144 fase C: verantwoordelijkheidIngangsdatum vullen met
// WlzIndicatie.afgiftedatum (BRG0019 primair pad — geen Overdracht in
// fixture-set). BRG0021: einddatum vullen met WlzIndicatie.einddatum bij
// herindicaties (10A/10B: einddatum 2029-04-30).
const bemiddelingen = [
  bem('01A', '2026-05-07'),
  bem('01B', '2026-08-06'),
  bem('02',  '2026-05-17'),
  bem('03A', '2026-07-30'),
  bem('03B-1', '2026-07-30'),
  bem('03B-2', '2026-07-30'),
  bem('04A', '2026-06-01'),
  bem('04B', '2026-06-01'),
  bem('5A',  '2026-04-10'),
  bem('5B',  '2026-04-10'),
  bem('6A',  '2026-05-20'),
  bem('6B-1', '2026-05-20'),
  bem('6B-2', '2026-05-20'),
  bem('07',  '2026-06-09'),
  bem('08',  '2026-04-15'),
  bem('09',  '2026-05-05'),
  // 10A/10B: herindicatie met einddatum 2029-04-30 (BRG0021).
  bem('10A', '2026-04-01', '2029-04-30'),
  bem('10B', '2026-04-01', '2029-04-30'),
  bem('11',  '2026-03-15'),
  bem('12',  '2026-02-10'),
  bem('13A', '2026-02-10'),
  bem('13B', '2026-02-10'),
  bem('13C', '2026-02-10'),
  bem('13D-1', '2026-02-10'),
  bem('13D-2', '2026-02-10'),
  bem('14',  '2026-06-01'),
  bem('15A', '2026-05-10'),
  bem('15B', '2026-05-10'),
  bem('16H', '2026-03-01'),
  bem('17I', '2026-04-14'),
];

// Uitvoerend zorgkantoor per casus = verantwoordelijkZorgkantoor van
// de cliënt (geen ZK-overdracht in de set).
function uzoviVan(casus) {
  return clientVoorCasus(casus).uzovi;
}

// ── Bemiddelingspecificaties ────────────────────────────────────────
const bemiddelingspecificaties = [
  // 01A: 1 BS Verblijf 100% Dennenrust
  bs({ casus:'01A', leveringsvorm:'4', zzpCode:'754', toewijzingIngangsdatum:'2026-05-07',
       vaststellingMoment:'2026-05-07T09:00:00.000+02:00',
       instelling:agb('Dennenrust'), percentage:10000, opname:'1',
       uitvoerendZorgkantoor:uzoviVan('01A') }),

  // 01B: 1 BS Verblijf 100% Dennenrust (partner, ZZP0)
  bs({ casus:'01B', leveringsvorm:'4', zzpCode:'999', toewijzingIngangsdatum:'2026-08-06',
       vaststellingMoment:'2026-08-06T09:00:00.000+02:00',
       instelling:agb('Dennenrust'), percentage:10000, opname:'1',
       uitvoerendZorgkantoor:uzoviVan('01B') }),

  // 02: BS1 Verblijf De Molen 76% (na wijziging), BS2 Verblijf Zeezorg 24% dagbesteding
  bs({ casus:'02', seq:1, leveringsvorm:'4', zzpCode:'810', toewijzingIngangsdatum:'2026-05-17',
       vaststellingMoment:'2026-05-18T09:00:00.000+02:00',
       instelling:agb('De Molen'), percentage:7600, opname:'1',
       uitvoerendZorgkantoor:uzoviVan('02') }),
  bs({ casus:'02', seq:2, leveringsvorm:'4', zzpCode:'810', toewijzingIngangsdatum:'2026-05-17',
       vaststellingMoment:'2026-05-18T09:00:00.000+02:00',
       instelling:agb('Zeezorg'), percentage:2400, opname:'2',
       uitvoerendZorgkantoor:uzoviVan('02') }),

  // 03A: BS1 Verblijf Berkenbos 100% (voorkeur, wachtend) + BS2 MPT overbrugging 100% Berkenbos
  // ITEM-0144 fase C herwerk (BRG0023 Optie B): 03A/03B-1/03B-2 delen
  // client 4 (De Groot). BS2 (MPT-overbrugging lv=7 Berkenbos zzp=826) krijgt
  // einddatum '2026-08-15' zodat 03B-1 (zelfde combinatie) daarna kan
  // starten op '2026-08-16'. 03A BS1 (lv=4) is een aparte combinatie en
  // blijft open (voorkeur-wachten, geen conflict).
  bs({ casus:'03A', seq:1, leveringsvorm:'4', zzpCode:'826', toewijzingIngangsdatum:'2026-08-03',
       vaststellingMoment:'2026-08-03T09:00:00.000+02:00',
       instelling:agb('Berkenbos'), percentage:10000, opname:'1',
       uitvoerendZorgkantoor:uzoviVan('03A') }),
  bs({ casus:'03A', seq:2, leveringsvorm:'7', zzpCode:'826', toewijzingIngangsdatum:'2026-08-03',
       toewijzingEinddatum:'2026-08-15',
       vaststellingMoment:'2026-08-03T09:00:00.000+02:00',
       instelling:agb('Berkenbos'), percentage:10000,
       soortToewijzing:'3',    // Overbrugging (COD165)
       uitvoerendZorgkantoor:uzoviVan('03A') }),

  // 03B-1: einde overbrugging BS (via redenIntrekking Overplaatsing)
  // Episode 2 na 03A: BS start '2026-08-16' (dag na 03A BS2-eind), intrekking
  // op '2026-10-14' (originele einddatum blijft).
  bs({ casus:'03B-1', seq:1, leveringsvorm:'7', zzpCode:'826', toewijzingIngangsdatum:'2026-08-16',
       toewijzingEinddatum:'2026-10-14',
       vaststellingMoment:'2026-10-14T09:00:00.000+02:00',
       instelling:agb('Berkenbos'), percentage:10000,
       redenIntrekking:'4',    // COD172: Overplaatsing
       soortToewijzing:'3',
       uitvoerendZorgkantoor:uzoviVan('03B-1') }),

  // 03B-2: einde overbrugging via einddatum leveringperiode (BS krijgt einddatum)
  // Episode 3 na 03B-1: BS start '2026-10-15' (dag na 03B-1-eind), einddatum
  // '2026-11-15' (dezelfde 1-maandse "einde-overbrugging-demonstratie" als
  // 03B-1, verschoven).
  bs({ casus:'03B-2', seq:1, leveringsvorm:'7', zzpCode:'826', toewijzingIngangsdatum:'2026-10-15',
       toewijzingEinddatum:'2026-11-15',
       vaststellingMoment:'2026-11-15T09:00:00.000+02:00',
       instelling:agb('Berkenbos'), percentage:10000,
       soortToewijzing:'3',
       uitvoerendZorgkantoor:uzoviVan('03B-2') }),

  // 04A: BS1 Verblijf Duinzicht wachtend + BS2 Verblijf De Zorghoeve overbrugging + BS3 dagbesteding
  // ITEM-0144 fase C herwerk (BRG0023 Optie B): 04A/04B delen client 5 (De
  // Wit). 04A BS1/BS2 sluiten op '2026-08-14' zodat 04B op '2026-08-15' de
  // opvolger kan zijn (herverdeling na opname Duinzicht).
  bs({ casus:'04A', seq:1, leveringsvorm:'4', zzpCode:'804', toewijzingIngangsdatum:'2026-06-01',
       toewijzingEinddatum:'2026-08-14',
       vaststellingMoment:'2026-06-01T09:00:00.000+02:00',
       instelling:agb('Duinzicht'), percentage:7600, opname:'1',
       uitvoerendZorgkantoor:uzoviVan('04A') }),
  bs({ casus:'04A', seq:2, leveringsvorm:'4', zzpCode:'804', toewijzingIngangsdatum:'2026-06-01',
       toewijzingEinddatum:'2026-08-14',
       vaststellingMoment:'2026-06-01T09:00:00.000+02:00',
       instelling:agb('De Zorghoeve'), percentage:2400, opname:'2',
       soortToewijzing:'3',    // dagbesteding als overbrugging
       uitvoerendZorgkantoor:uzoviVan('04A') }),

  // 04B: herverdeling 76/24 na opname Duinzicht (BS1 stijgt/blijft; dagbesteding continueert)
  bs({ casus:'04B', seq:1, leveringsvorm:'4', zzpCode:'804', toewijzingIngangsdatum:'2026-08-15',
       vaststellingMoment:'2026-08-15T09:00:00.000+02:00',
       instelling:agb('Duinzicht'), percentage:7600, opname:'1',
       uitvoerendZorgkantoor:uzoviVan('04B') }),
  bs({ casus:'04B', seq:2, leveringsvorm:'4', zzpCode:'804', toewijzingIngangsdatum:'2026-08-15',
       vaststellingMoment:'2026-08-15T09:00:00.000+02:00',
       instelling:agb('De Zorghoeve'), percentage:2400, opname:'2',
       uitvoerendZorgkantoor:uzoviVan('04B') }),

  // 5A: BS Verblijf voorkeur + BS MPT overbrugging bij zelfde aanbieder (De Sprong)
  // ITEM-0144 fase C herwerk (BRG0023 Optie B): 5A/5B delen client 6 (Hoving).
  // De Verblijf-BS'en (lv=4 De Sprong zzp=808) overlappen tussen 5A en 5B.
  // 5A BS1 sluit '2026-05-31' zodat 5B BS1 op '2026-06-01' de opvolger kan
  // zijn (latere episode: variant met VPT-overbrugging). 5A BS2 (lv=7) en
  // 5B BS2 (lv=5) hebben verschillende leveringsvorm en vallen niet onder
  // BRG0023 t.o.v. elkaar; 5B BS2 blijft op '2026-04-10' starten.
  bs({ casus:'5A', seq:1, leveringsvorm:'4', zzpCode:'808', toewijzingIngangsdatum:'2026-04-10',
       toewijzingEinddatum:'2026-05-31',
       vaststellingMoment:'2026-04-10T09:00:00.000+02:00',
       instelling:agb('De Sprong'), percentage:10000, opname:'1',
       uitvoerendZorgkantoor:uzoviVan('5A') }),
  bs({ casus:'5A', seq:2, leveringsvorm:'7', zzpCode:'808', toewijzingIngangsdatum:'2026-04-10',
       vaststellingMoment:'2026-04-10T09:00:00.000+02:00',
       instelling:agb('De Sprong'), percentage:10000,
       soortToewijzing:'3',
       uitvoerendZorgkantoor:uzoviVan('5A') }),

  // 5B: BS Verblijf voorkeur + BS VPT overbrugging bij zelfde aanbieder
  // §4-correctie: VPT-overbrugging krijgt Regiehouder regierol=2 (Dossierhouder)
  // ITEM-0144 fase C herwerk: 5B BS1 start '2026-06-01' (dag na 5A BS1-eind).
  bs({ casus:'5B', seq:1, leveringsvorm:'4', zzpCode:'808', toewijzingIngangsdatum:'2026-06-01',
       vaststellingMoment:'2026-06-01T09:00:00.000+02:00',
       instelling:agb('De Sprong'), percentage:10000, opname:'1',
       uitvoerendZorgkantoor:uzoviVan('5B') }),
  bs({ casus:'5B', seq:2, leveringsvorm:'5', zzpCode:'808', toewijzingIngangsdatum:'2026-04-10',
       vaststellingMoment:'2026-04-10T09:00:00.000+02:00',
       instelling:agb('De Sprong'), percentage:10000,
       soortToewijzing:'3',
       uitvoerendZorgkantoor:uzoviVan('5B') }),

  // 6A: BS Verblijf voorkeur Zonzicht (wacht) + BS Verblijf overbrugging Veldzicht
  // ITEM-0144 fase C herwerk (BRG0023 Optie B): 6A/6B-1/6B-2 delen client 7
  // (Çelik). BS2 (lv=4 Veldzicht zzp=755) conflicteert met 6B-1 en 6B-2
  // (zelfde combinatie). 6A BS2 sluit '2026-06-30' zodat 6B-1 op '2026-07-01'
  // de opvolger kan zijn.
  // 6A BS1 (Zonzicht) is uniek in de groep (client, lv=4, zzp=755, Zonzicht)
  // en blijft open (wachten op voorkeur).
  bs({ casus:'6A', seq:1, leveringsvorm:'4', zzpCode:'755', toewijzingIngangsdatum:'2026-05-20',
       vaststellingMoment:'2026-05-20T09:00:00.000+02:00',
       instelling:agb('Zonzicht'), percentage:10000, opname:'1',
       uitvoerendZorgkantoor:uzoviVan('6A') }),
  bs({ casus:'6A', seq:2, leveringsvorm:'4', zzpCode:'755', toewijzingIngangsdatum:'2026-05-20',
       toewijzingEinddatum:'2026-06-30',
       vaststellingMoment:'2026-05-20T09:00:00.000+02:00',
       instelling:agb('Veldzicht'), percentage:10000, opname:'1',
       soortToewijzing:'3',
       uitvoerendZorgkantoor:uzoviVan('6A') }),

  // 6B-1: overbrugging intrekken (redenIntrekking=4 Overplaatsing)
  // Episode 2 na 6A: start '2026-07-01' (dag na 6A BS2-eind), intrekking
  // '2026-07-10' (kort venster, representeert einde overbrugging via intrekking).
  bs({ casus:'6B-1', seq:1, leveringsvorm:'4', zzpCode:'755', toewijzingIngangsdatum:'2026-07-01',
       toewijzingEinddatum:'2026-07-10',
       vaststellingMoment:'2026-07-10T09:00:00.000+02:00',
       instelling:agb('Veldzicht'), percentage:10000, opname:'1',
       redenIntrekking:'4',
       soortToewijzing:'3',
       uitvoerendZorgkantoor:uzoviVan('6B-1') }),

  // 6B-2: einde via einddatum leveringperiode (BS geen redenIntrekking)
  // Episode 3 na 6B-1: start '2026-07-11' (dag na 6B-1-eind), einddatum
  // '2026-07-20' (alternatieve einde-methode-demonstratie).
  bs({ casus:'6B-2', seq:1, leveringsvorm:'4', zzpCode:'755', toewijzingIngangsdatum:'2026-07-11',
       toewijzingEinddatum:'2026-07-20',
       vaststellingMoment:'2026-07-20T09:00:00.000+02:00',
       instelling:agb('Veldzicht'), percentage:10000, opname:'1',
       soortToewijzing:'3',
       uitvoerendZorgkantoor:uzoviVan('6B-2') }),

  // 07 — Sectorvreemd. BS1 Verblijf 5LG → ingetrokken op 05-07 met
  // redenIntrekking=5 (Wijziging leveringsvorm, COD172). §4-correctie:
  // GEEN classificatie-veld (bestaat niet in spec), redenIntrekking=5
  // (niet 8).
  bs({ casus:'07', seq:1, leveringsvorm:'4', zzpCode:'828', toewijzingIngangsdatum:'2026-06-09',
       toewijzingEinddatum:'2026-07-05',
       vaststellingMoment:'2026-07-05T09:00:00.000+02:00',
       instelling:agb('De Boomgaard'), percentage:10000, opname:'1',
       redenIntrekking:'5',
       uitvoerendZorgkantoor:uzoviVan('07') }),
  // BS2 VPT 6VV (nieuwe leveringsvorm) — geen classificatie-veld.
  bs({ casus:'07', seq:2, leveringsvorm:'5', zzpCode:'755', toewijzingIngangsdatum:'2026-07-05',
       vaststellingMoment:'2026-07-05T09:00:00.000+02:00',
       instelling:agb('De Boomgaard'), percentage:10000,
       uitvoerendZorgkantoor:uzoviVan('07') }),

  // 08 — MPT binnen budget, 1 aanbieder
  bs({ casus:'08', leveringsvorm:'7', zzpCode:'753', toewijzingIngangsdatum:'2026-04-15',
       vaststellingMoment:'2026-04-15T09:00:00.000+02:00',
       instelling:agb('De Fruitmand'), percentage:10000,
       uitvoerendZorgkantoor:uzoviVan('08') }),

  // 09 — MPT extra budget 120% non-invasieve beademing
  bs({ casus:'09', leveringsvorm:'7', zzpCode:'826', toewijzingIngangsdatum:'2026-05-05',
       vaststellingMoment:'2026-05-05T09:00:00.000+02:00',
       instelling:agb('De Kersentuin'), percentage:12000,
       uitvoerendZorgkantoor:uzoviVan('09') }),

  // 10A — MPT 80/20 De Appelboom + Het Klokhuis
  // ITEM-0144 fase C herwerk (BRG0023 Optie B): 10A/10B delen client 11
  // (Schouten). 10A sluit '2026-08-31' zodat 10B op '2026-09-01' de
  // opvolger kan zijn (nieuwe verdeling 60/40).
  bs({ casus:'10A', seq:1, leveringsvorm:'7', zzpCode:'783', toewijzingIngangsdatum:'2026-05-01',
       toewijzingEinddatum:'2026-08-31',
       vaststellingMoment:'2026-05-01T09:00:00.000+02:00',
       instelling:agb('De Appelboom'), percentage:8000,
       uitvoerendZorgkantoor:uzoviVan('10A') }),
  bs({ casus:'10A', seq:2, leveringsvorm:'7', zzpCode:'783', toewijzingIngangsdatum:'2026-05-01',
       toewijzingEinddatum:'2026-08-31',
       vaststellingMoment:'2026-05-01T09:00:00.000+02:00',
       instelling:agb('Het Klokhuis'), percentage:2000,
       uitvoerendZorgkantoor:uzoviVan('10A') }),

  // 10B — nieuwe verdeling 60/40 (herverdeling — beide BS'en aangepast)
  bs({ casus:'10B', seq:1, leveringsvorm:'7', zzpCode:'783', toewijzingIngangsdatum:'2026-09-01',
       vaststellingMoment:'2026-09-01T09:00:00.000+02:00',
       instelling:agb('De Appelboom'), percentage:6000,
       uitvoerendZorgkantoor:uzoviVan('10B') }),
  bs({ casus:'10B', seq:2, leveringsvorm:'7', zzpCode:'783', toewijzingIngangsdatum:'2026-09-01',
       vaststellingMoment:'2026-09-01T09:00:00.000+02:00',
       instelling:agb('Het Klokhuis'), percentage:4000,
       uitvoerendZorgkantoor:uzoviVan('10B') }),

  // 11 — 6VV MPT 40/70/20 = 130%, drie aanbieders
  bs({ casus:'11', seq:1, leveringsvorm:'7', zzpCode:'755', toewijzingIngangsdatum:'2026-03-15',
       vaststellingMoment:'2026-03-15T09:00:00.000+02:00',
       instelling:agb('Boshoek'), percentage:4000,
       uitvoerendZorgkantoor:uzoviVan('11') }),
  bs({ casus:'11', seq:2, leveringsvorm:'7', zzpCode:'755', toewijzingIngangsdatum:'2026-03-15',
       vaststellingMoment:'2026-03-15T09:00:00.000+02:00',
       instelling:agb('Heidehof'), percentage:7000,
       uitvoerendZorgkantoor:uzoviVan('11') }),
  bs({ casus:'11', seq:3, leveringsvorm:'7', zzpCode:'755', toewijzingIngangsdatum:'2026-03-15',
       vaststellingMoment:'2026-03-15T09:00:00.000+02:00',
       instelling:agb('De Oase'), percentage:2000,
       uitvoerendZorgkantoor:uzoviVan('11') }),

  // 12 — 6VV MPT 100%→175% verhoging (PTZ). 1 BS bij Huize Polderzicht
  bs({ casus:'12', leveringsvorm:'7', zzpCode:'755', toewijzingIngangsdatum:'2026-04-01',
       vaststellingMoment:'2026-04-01T09:00:00.000+02:00',
       instelling:agb('Huize Polderzicht'), percentage:17500,
       uitvoerendZorgkantoor:uzoviVan('12') }),

  // 13A — 6VV MPT 100% De Fruitmand
  // ITEM-0144 fase C herwerk (BRG0023 Optie B): 13A/13B/13C/13D-1/13D-2 delen
  // client 14 (Tuin). MPT-BS'en aan De Fruitmand (lv=7 zzp=755) volgen elkaar
  // op als opeenvolgende episodes; elke root-BS krijgt een einddatum daags
  // vóór de volgende start. 13C BS1 blijft open (geen opvolger meer op lv=7
  // De Fruitmand — 13D-1/13D-2 zijn lv=5 en vallen niet onder BRG0023 t.o.v.
  // 13C). 13D-1 sluit '2026-07-31' vóór 13D-2 op '2026-08-01'.
  bs({ casus:'13A', leveringsvorm:'7', zzpCode:'755', toewijzingIngangsdatum:'2026-02-10',
       toewijzingEinddatum:'2026-02-28',
       vaststellingMoment:'2026-02-10T09:00:00.000+02:00',
       instelling:agb('De Fruitmand'), percentage:10000,
       uitvoerendZorgkantoor:uzoviVan('13A') }),

  // 13B — MPT verhoging 100%→110% non-inv beademing
  bs({ casus:'13B', leveringsvorm:'7', zzpCode:'755', toewijzingIngangsdatum:'2026-03-01',
       toewijzingEinddatum:'2026-04-30',
       vaststellingMoment:'2026-03-01T09:00:00.000+02:00',
       instelling:agb('De Fruitmand'), percentage:11000,
       uitvoerendZorgkantoor:uzoviVan('13B') }),

  // 13C — MPT 2 aanbieders 80/30 = 110%
  bs({ casus:'13C', seq:1, leveringsvorm:'7', zzpCode:'755', toewijzingIngangsdatum:'2026-05-01',
       vaststellingMoment:'2026-05-01T09:00:00.000+02:00',
       instelling:agb('De Fruitmand'), percentage:8000,
       uitvoerendZorgkantoor:uzoviVan('13C') }),
  bs({ casus:'13C', seq:2, leveringsvorm:'7', zzpCode:'755', toewijzingIngangsdatum:'2026-05-01',
       vaststellingMoment:'2026-05-01T09:00:00.000+02:00',
       instelling:agb('De Kersentuin'), percentage:3000,
       uitvoerendZorgkantoor:uzoviVan('13C') }),

  // 13D-1 — MPT→VPT directe start
  bs({ casus:'13D-1', seq:1, leveringsvorm:'5', zzpCode:'755', toewijzingIngangsdatum:'2026-06-01',
       toewijzingEinddatum:'2026-07-31',
       vaststellingMoment:'2026-06-01T09:00:00.000+02:00',
       instelling:agb('De Fruitmand'), percentage:10000,
       uitvoerendZorgkantoor:uzoviVan('13D-1') }),

  // 13D-2 — MPT→VPT (verzoekdatum 2026-08-01). LRG0003 verbiedt LP-ingang
  // in de toekomst t.o.v. vaststellingMoment (2026-08-01), dus alle 13D-2-
  // datums geharmoniseerd op 2026-08-01 (BS-toewijzing, RH-ingang, LP-
  // ingang, VA-ingang). Narratief blijft: latere start dan 13D-1 (verzoek
  // 2026-06-01) → 13D-2 verzoek 2026-08-01.
  bs({ casus:'13D-2', seq:1, leveringsvorm:'5', zzpCode:'755', toewijzingIngangsdatum:'2026-08-01',
       vaststellingMoment:'2026-08-01T09:00:00.000+02:00',
       instelling:agb('De Fruitmand'), percentage:10000,
       uitvoerendZorgkantoor:uzoviVan('13D-2') }),

  // 14 — PGB-combinatie. §4-correctie: geen leveringsvorm 6. Drie BS'en:
  //   BS1 = MPT 7 100% (placeholder, meteen beëindigd op datum verdeling)
  //   BS2 = PGB 2, pgbPercentage=35 (definitief)
  //   BS3 = MPT 7 65% (definitief)
  bs({ casus:'14', seq:1, leveringsvorm:'7', zzpCode:'808', toewijzingIngangsdatum:'2026-06-01',
       toewijzingEinddatum:'2026-06-14',
       vaststellingMoment:'2026-06-01T09:00:00.000+02:00',
       instelling:agb('De Appelboom'), percentage:10000,
       redenIntrekking:'5',  // COD172: Wijziging leveringsvorm
       uitvoerendZorgkantoor:uzoviVan('14') }),
  bs({ casus:'14', seq:2, leveringsvorm:'2', zzpCode:'808', toewijzingIngangsdatum:'2026-06-15',
       vaststellingMoment:'2026-06-15T09:00:00.000+02:00',
       instelling:null,                    // PGB → geen instelling
       pgbPercentage:3500,                 // BRG0049 (LDT_Percentage: honderdste procenten)
       uitvoerendZorgkantoor:uzoviVan('14') }),
  bs({ casus:'14', seq:3, leveringsvorm:'7', zzpCode:'808', toewijzingIngangsdatum:'2026-06-15',
       vaststellingMoment:'2026-06-15T09:00:00.000+02:00',
       instelling:agb('De Appelboom'), percentage:6500,
       uitvoerendZorgkantoor:uzoviVan('14') }),

  // 15A — Opnamewens Dennenrust + MPT-overbrugging De Zorghoeve (bronhouder ≠ aanbieder)
  // ITEM-0144 fase C herwerk (BRG0023 Optie B): 15A/15B delen client 16 (Bos).
  // 15A BS1 (Verblijf Dennenrust lv=4) sluit '2026-07-31' zodat 15B BS2
  // (Verblijf Dennenrust lv=4 opname=1) op '2026-08-01' de opvolger kan zijn
  // (opname bij Dennenrust). 15A BS2 (MPT-overbrugging De Zorghoeve lv=7)
  // sluit '2026-06-30' zodat 15B BS1 (De Zorghoeve lv=7 intrekking) op
  // '2026-07-01' de opvolger kan zijn.
  bs({ casus:'15A', seq:1, leveringsvorm:'4', zzpCode:'826', toewijzingIngangsdatum:'2026-05-10',
       toewijzingEinddatum:'2026-07-31',
       vaststellingMoment:'2026-05-10T09:00:00.000+02:00',
       instelling:agb('Dennenrust'), percentage:7900, opname:'1',
       uitvoerendZorgkantoor:uzoviVan('15A') }),
  bs({ casus:'15A', seq:2, leveringsvorm:'7', zzpCode:'826', toewijzingIngangsdatum:'2026-05-10',
       toewijzingEinddatum:'2026-06-30',
       vaststellingMoment:'2026-05-10T09:00:00.000+02:00',
       instelling:agb('De Zorghoeve'), percentage:2100,
       soortToewijzing:'3',
       uitvoerendZorgkantoor:uzoviVan('15A') }),

  // 15B — opname bij Dennenrust; MPT-overbrugging (BS1) wordt ingetrokken
  // en de opname bij Dennenrust wordt via BS2 (Verblijf, opname=1) toegewezen.
  // ITEM-0144 fase B: LRG0004/LRG0021 vereisen lv='4' + opname='1' voor de
  // BS waaraan de LP met sleuteldatum en de Behandelingperiode gekoppeld
  // zijn. De 15B-Levering wijst nu naar BS2 (zie lr.js).
  // ITEM-0144 fase C herwerk (BRG0023 Optie B): BS1 start '2026-07-01' (dag
  // na 15A BS2-eind), intrekking op '2026-08-01' (originele einddatum blijft).
  bs({ casus:'15B', seq:1, leveringsvorm:'7', zzpCode:'826', toewijzingIngangsdatum:'2026-07-01',
       toewijzingEinddatum:'2026-08-01',
       vaststellingMoment:'2026-08-01T09:00:00.000+02:00',
       instelling:agb('De Zorghoeve'), percentage:2100,
       redenIntrekking:'4',   // Overplaatsing
       soortToewijzing:'3',
       uitvoerendZorgkantoor:uzoviVan('15B') }),
  // 15B seq:2 — eigen Verblijf-BS (Dennenrust), opname=1. LRG0004/LRG0021
  // conform. BRG0036 dossierhouder-dekking geborgd door RH 15B Dennenrust
  // regierol='2' met ingangsdatum 2026-08-01 (dekt hele BS2-periode).
  bs({ casus:'15B', seq:2, leveringsvorm:'4', zzpCode:'826', toewijzingIngangsdatum:'2026-08-01',
       vaststellingMoment:'2026-08-01T09:00:00.000+02:00',
       instelling:agb('Dennenrust'), percentage:10000, opname:'1',
       uitvoerendZorgkantoor:uzoviVan('15B') }),

  // 16H — Afstel-scenario. Twee reguliere BS'en (soortToewijzing '1',
  // default) elk aan een eigen Levering; per Levering exact één Afstel
  // (QLR-0008-ZK: "er kan maar 1 afstel per levering zijn").
  //   BS1: Berkenbos       → wordt afgesteld met reden '12' (cliënt wil niet)
  //   BS2: Zonzicht        → wordt afgesteld met reden '21' (overdracht)
  // Beide voldoen aan LRG0017 (soortToewijzing '1' verplicht voor Afstel).
  bs({ casus:'16H', seq:1, leveringsvorm:'4', zzpCode:'754', toewijzingIngangsdatum:'2026-03-05',
       vaststellingMoment:'2026-03-05T09:00:00.000+02:00',
       instelling:agb('Berkenbos'), percentage:10000, opname:'1',
       uitvoerendZorgkantoor:uzoviVan('16H') }),
  bs({ casus:'16H', seq:2, leveringsvorm:'4', zzpCode:'754', toewijzingIngangsdatum:'2026-03-05',
       vaststellingMoment:'2026-03-05T09:00:00.000+02:00',
       instelling:agb('Zonzicht'), percentage:10000, opname:'1',
       uitvoerendZorgkantoor:uzoviVan('16H') }),

  // 17I — DTV-scenario. Eén BS met leveringsvorm '8' (COD578,
  // Deeltijdverblijf) en soortToewijzing '1' (Regulier). LRG0042 verplicht
  // opname bij DTV; die zit op VerzoekAanbieder-niveau (zie lr.js).
  // ITEM-0144 fase C: BRG0031 vereist etmalen gevuld bij leveringsvorm '8'
  // (biconditioneel: lv='8' ⟺ etmalen gevuld). Waarde 3 representeert
  // drie DTV-etmalen per week, consistent met LR-Verzoek volume '4.0'
  // eenheid '14' P1W (LRG0030-0034 cascade).
  bs({ casus:'17I', seq:1, leveringsvorm:'8', zzpCode:'755', toewijzingIngangsdatum:'2026-04-20',
       vaststellingMoment:'2026-04-20T09:00:00.000+02:00',
       instelling:agb('De Molen'), percentage:10000, opname:'1', etmalen:3,
       uitvoerendZorgkantoor:uzoviVan('17I') }),
];

// ── Regiehouders ────────────────────────────────────────────────────
// Regel: bij Verblijf/VPT → Dossierhouder (2, BRG0036), bij MPT →
// Coordinator zorg thuis (1, BRG0040). Voor casus met opname elders is
// de opname-aanbieder de dossierhouder.
const regiehouders = [
  rh({ casus:'01A', instelling:agb('Dennenrust'),   regierol:'2', ingangsdatum:'2026-05-07' }),
  rh({ casus:'01B', instelling:agb('Dennenrust'),   regierol:'2', ingangsdatum:'2026-08-06' }),
  rh({ casus:'02',  instelling:agb('De Molen'),     regierol:'2', ingangsdatum:'2026-05-17' }),
  rh({ casus:'03A', instelling:agb('Berkenbos'),    regierol:'2', ingangsdatum:'2026-08-03' }),
  // ITEM-0144 fase C: BRG0040 vereist regierol=1 op MPT-overbrugging-BS.
  rh({ casus:'03A', seq:2, instelling:agb('Berkenbos'), regierol:'1', ingangsdatum:'2026-08-03' }),
  rh({ casus:'03B-1', instelling:agb('Berkenbos'),  regierol:'2', ingangsdatum:'2026-08-03' }),
  rh({ casus:'03B-1', seq:2, instelling:agb('Berkenbos'), regierol:'1', ingangsdatum:'2026-08-03' }),
  rh({ casus:'03B-2', instelling:agb('Berkenbos'),  regierol:'2', ingangsdatum:'2026-08-03' }),
  rh({ casus:'03B-2', seq:2, instelling:agb('Berkenbos'), regierol:'1', ingangsdatum:'2026-08-03' }),
  rh({ casus:'04A', instelling:agb('Duinzicht'),    regierol:'2', ingangsdatum:'2026-06-01' }),
  rh({ casus:'04B', instelling:agb('Duinzicht'),    regierol:'2', ingangsdatum:'2026-08-15' }),
  rh({ casus:'5A',  instelling:agb('De Sprong'),    regierol:'2', ingangsdatum:'2026-04-10' }),
  // ITEM-0144 fase C: BRG0040 vereist regierol=1 op 5A MPT-overbrugging BS2.
  rh({ casus:'5A',  seq:2, instelling:agb('De Sprong'), regierol:'1', ingangsdatum:'2026-04-10' }),
  // §4-correctie casus 5B: VPT-overbrugging → Dossierhouder (BRG0036).
  rh({ casus:'5B',  instelling:agb('De Sprong'),    regierol:'2', ingangsdatum:'2026-04-10' }),
  rh({ casus:'6A',  instelling:agb('Veldzicht'),    regierol:'2', ingangsdatum:'2026-05-20' }),
  // ITEM-0144 fase C: BRG0036 vereist regierol=2 tijdens hele BS-periode
  // (2026-05-20..2026-07-10). Bestaande Zonzicht-RH begint pas op 07-10
  // (na intrekking). Aanvullende Veldzicht-RH dekt de BS-periode.
  rh({ casus:'6B-1', instelling:agb('Veldzicht'),   regierol:'2', ingangsdatum:'2026-05-20', einddatum:'2026-07-10' }),
  rh({ casus:'6B-1', seq:2, instelling:agb('Zonzicht'), regierol:'2', ingangsdatum:'2026-07-10' }),
  rh({ casus:'6B-2', instelling:agb('Veldzicht'),   regierol:'2', ingangsdatum:'2026-05-20', einddatum:'2026-07-10' }),
  rh({ casus:'6B-2', seq:2, instelling:agb('Zonzicht'), regierol:'2', ingangsdatum:'2026-07-10' }),
  rh({ casus:'07',  instelling:agb('De Boomgaard'), regierol:'2', ingangsdatum:'2026-06-09' }),
  rh({ casus:'08',  instelling:agb('De Fruitmand'), regierol:'1', ingangsdatum:'2026-04-15' }),
  rh({ casus:'09',  instelling:agb('De Kersentuin'), regierol:'1', ingangsdatum:'2026-05-05' }),
  rh({ casus:'10A', instelling:agb('De Appelboom'), regierol:'1', ingangsdatum:'2026-05-01' }),
  rh({ casus:'10B', instelling:agb('De Appelboom'), regierol:'1', ingangsdatum:'2026-09-01' }),
  rh({ casus:'11',  instelling:agb('Heidehof'),     regierol:'1', ingangsdatum:'2026-03-15' }),
  rh({ casus:'12',  instelling:agb('Huize Polderzicht'), regierol:'1', ingangsdatum:'2026-04-01' }),
  rh({ casus:'13A', instelling:agb('De Fruitmand'), regierol:'1', ingangsdatum:'2026-02-10' }),
  rh({ casus:'13B', instelling:agb('De Fruitmand'), regierol:'1', ingangsdatum:'2026-03-01' }),
  rh({ casus:'13C', instelling:agb('De Fruitmand'), regierol:'1', ingangsdatum:'2026-05-01' }),
  // 13D-1/2: MPT→VPT → dossierhouder-overgang bij nieuwe leveringsvorm
  rh({ casus:'13D-1', instelling:agb('De Fruitmand'), regierol:'2', ingangsdatum:'2026-06-01' }),
  // 13D-2: RH geharmoniseerd op 2026-08-01 conform LRG0024 (Regiehouder
  // moet geldig zijn op verzoekdatum 2026-08-01).
  rh({ casus:'13D-2', instelling:agb('De Fruitmand'), regierol:'2', ingangsdatum:'2026-08-01' }),
  rh({ casus:'14',  instelling:agb('De Appelboom'), regierol:'1', ingangsdatum:'2026-06-01' }),
  rh({ casus:'15A', instelling:agb('Dennenrust'),   regierol:'2', ingangsdatum:'2026-05-10' }),
  // ITEM-0144 fase C: BRG0040 vereist regierol=1 op 15A MPT-overbrugging BS2.
  rh({ casus:'15A', seq:2, instelling:agb('De Zorghoeve'), regierol:'1', ingangsdatum:'2026-05-10' }),
  rh({ casus:'15B', instelling:agb('Dennenrust'),   regierol:'2', ingangsdatum:'2026-08-01' }),
  // ITEM-0144 fase C: BRG0040 vereist regierol=1 op 15B MPT-overbrugging BS1
  // (intrekking, periode 2026-05-10..2026-08-01).
  rh({ casus:'15B', seq:2, instelling:agb('De Zorghoeve'), regierol:'1', ingangsdatum:'2026-05-10', einddatum:'2026-08-01' }),
  // 16H — Afstel-scenario. Voor de fixture volstaat één Regiehouder-record
  // op Bemiddeling-niveau (Verblijf → dossierhouder, BRG0036).
  rh({ casus:'16H', instelling:agb('Berkenbos'),   regierol:'2', ingangsdatum:'2026-03-05' }),
  // 17I — DTV. Verblijfs-gerelateerde levering → dossierhouder.
  rh({ casus:'17I', instelling:agb('De Molen'),    regierol:'2', ingangsdatum:'2026-04-20' }),
];

module.exports = { clients, bemiddelingen, bemiddelingspecificaties, regiehouders };
