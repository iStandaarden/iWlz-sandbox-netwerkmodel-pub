// ═══════════════════════════════════════════════════════════════════
// fixtures/lr.js — Leveringsregister-records per casus
// ───────────────────────────────────────────────────────────────────
// Exporteert acht record-arrays:
//   • clients            — LR-Client per unieke cliënt (opgehaald uit
//                          registry, geen casus-tag; net als BR-clients)
//   • leveringen         — 1..N per casus, één per Bemiddelingspecificatie
//   • leveringperiodes   — 1..N per levering
//   • behandelingperiodes — 0..N (alleen bij aanbieders die behandeling
//                          leveren)
//   • uitstelperiodes    — 0..N (overbrugging/wacht)
//   • verzoeken          — 0..N (bij verzoek voor toewijzingswijziging)
//   • verzoekAanbieders  — 0..N per verzoek
//   • afstels            — 0..N Afstel-records (casus 16H)
//
// Elk record heeft een `casus`-tag. Cross-register-koppelingen via
// registry.uuid() (bemiddelingspecificatieID komt uit br.js).
//
// Codelijstwaarden (verifieerd tegen iwlz-specs/):
//   COD165 toewijzingSoort/soortToewijzing : 1 (Regulier), 3 (Overbrugging)
//   COD578 leveringsvorm                    : 2 (PGB), 4 (Verblijf), 5 (VPT), 7 (MPT), 8 (DTV)
//   COD167 leveringsstatus                  : 2 (Wacht op voorkeur), 7 (Actief plaatsen)
//   COD168 leveringsstatusClassificatie     : 12 (Voorkeuraanbieder leidend), 13 (Specifieke locatie/woonwens)
//   COD1005 beeindigingReden                : 19 (Levering definitief beëindigd, toewijzing sluiten)
//   COD1006 (uitstel-reden)                 : conform casus
//   COD260  ja/nee/opname/doelmatig/verantwoord: 1 (Ja), 2 (Nee)
//   COD1007 reden afstel                    : 12 (cliënt wil niet), 21 (overdracht toewijzing)
//   COD1010 toeslagreden                    : 2 (PTZ), 11 (non-invasieve beademing)
//
// §4-correcties uit casuistiek-analyse.md verwerkt:
//   • Casus 09 / 11 / 12 / 13B: toeslagreden = COD1010-code (11 of 2);
//     doelmatig = "2" (Nee) — LRG0036.
// ═══════════════════════════════════════════════════════════════════

const {
  uuid,
  clientVoorCasus,
  CLIENTEN,
  agb,
} = require('./registry');

// ── Helpers ─────────────────────────────────────────────────────────
function lev({ casus, seq = 1, bsSeq = 1 }) {
  const client = clientVoorCasus(casus);
  return {
    casus,
    leveringID: uuid('Levering', casus, seq),
    bemiddelingspecificatieID: uuid('Bemiddelingspecificatie', casus, bsSeq),
    clientID: client.clientID,
    _client: client,
  };
}

function lp({ casus, seq = 1, bsSeq = 1, ingangsdatum, vaststellingMoment,
              sleuteldatum = null, einddatum = null,
              beeindigingReden = null, aanbiederBestemming = null }) {
  return {
    casus,
    leveringperiodeID: uuid('Leveringperiode', casus, seq),
    leveringID: uuid('Levering', casus, bsSeq),   // koppel aan levering met dezelfde seq als bsSeq
    ingangsdatum,
    vaststellingMoment,
    sleuteldatum,
    einddatum,
    beeindigingReden,
    aanbiederBestemming,
  };
}

function bhp({ casus, seq = 1, lpSeq = 1, ingangsdatum, einddatum = null }) {
  return {
    casus,
    behandelingperiodeID: uuid('Behandelingperiode', casus, seq),
    leveringperiodeID: uuid('Leveringperiode', casus, lpSeq),
    ingangsdatum,
    einddatum,
  };
}

function up({ casus, seq = 1, bsSeq = 1, ingangsdatum, vaststellingMoment,
              reden, leveringsstatus, leveringsstatusClassificatie,
              einddatum = null }) {
  return {
    casus,
    uitstelperiodeID: uuid('Uitstelperiode', casus, seq),
    leveringID: uuid('Levering', casus, bsSeq),
    ingangsdatum,
    vaststellingMoment,
    reden,
    leveringsstatus,
    leveringsstatusClassificatie,
    einddatum,
  };
}

function verz({ casus, seq = 1, bsSeq = 1, verzoekdatum, product, toewijzingSoort = '1',
                leveringsvorm, volume = null, eenheid = null, frequentie = null,
                doelmatig = null, toeslagreden = null,
                verantwoord = null }) {
  return {
    casus,
    verzoekID: uuid('Verzoek', casus, seq),
    leveringID: uuid('Levering', casus, bsSeq),
    verzoekdatum,
    product,
    toewijzingSoort,
    leveringsvorm,
    volume,
    eenheid,
    frequentie,
    doelmatig,
    toeslagreden,
    verantwoord,
  };
}

function va({ casus, seq = 1, vSeq = 1, aanbieder, toewijzingIngangsdatum,
              toewijzingEinddatum = null, toewijzingPercentage, opname = null,
              regiehouder }) {
  return {
    casus,
    verzoekAanbiederID: uuid('VerzoekAanbieder', casus, seq),
    verzoekID: uuid('Verzoek', casus, vSeq),
    aanbieder,
    toewijzingIngangsdatum,
    toewijzingEinddatum,
    toewijzingPercentage,
    opname,
    regiehouder,
  };
}

// Afstel-factory (LR-klasse Afstel, iwlz-specs/leveringsregister-1/klassen/Afstel.md).
// Sleutelattributen: afstelID + leveringID + afsteldatum (GGR0016).
// Regels: LRG0017 (Levering.soortToewijzing='1'), LRG0018 (afsteldatum niet
// in de toekomst), LRG0019 (aanbiederBestemming ⟺ reden='21'),
// LRG0020 (AGB-code aanbiederBestemming geldig).
function afs({ casus, seq = 1, bsSeq = 1, afsteldatum, vaststellingMoment,
               reden, aanbiederBestemming = null }) {
  return {
    casus,
    afstelID: uuid('Afstel', casus, seq),
    leveringID: uuid('Levering', casus, bsSeq),
    afsteldatum,
    vaststellingMoment,
    reden,
    aanbiederBestemming,
  };
}

// ── LR-clients (identiek aan BR-clients, aparte kopie voor de LR-SDL) ─
const clients = CLIENTEN.map(c => ({
  casus: null,
  clientID: c.clientID,
  bsn: c.bsn,
  _naam: c.naam,
}));

// ── Leveringen ────────────────────────────────────────────────────────
// Per casus: 1..N leveringen, één per BS die daadwerkelijk wordt
// geleverd. De volgorde volgt de BS-volgorde uit br.js (bsSeq).
const leveringen = [
  lev({ casus:'01A', seq:1, bsSeq:1 }),
  lev({ casus:'01B', seq:1, bsSeq:1 }),
  lev({ casus:'02',  seq:1, bsSeq:1 }),                  // De Molen (opname)
  lev({ casus:'02',  seq:2, bsSeq:2 }),                  // Zeezorg (dagbesteding)
  // 03A/04A/5A/5B/6A/15A seq:1 — Levering-records voor de voorkeur-BS
  // (wacht op opname). ITEM-0144 fase B (PO-besluit keuze 6): conceptueel
  // bestaan deze Leveringen als drager van de Uitstelperiode/Verzoek; ze
  // hebben geen Leveringperiode omdat de cliënt nog niet wordt geleverd.
  lev({ casus:'03A', seq:1, bsSeq:1 }),                  // voorkeur-Levering (wacht op Berkenbos)
  lev({ casus:'03A', seq:2, bsSeq:2 }),                  // MPT-overbrugging BS2
  lev({ casus:'03B-1', seq:1, bsSeq:1 }),                // overbrugging BS beëindigd
  lev({ casus:'03B-2', seq:1, bsSeq:1 }),
  lev({ casus:'04A', seq:1, bsSeq:1 }),                  // voorkeur-Levering (wacht op Duinzicht)
  lev({ casus:'04A', seq:2, bsSeq:2 }),                  // dagbesteding overbrugging
  lev({ casus:'04B', seq:1, bsSeq:1 }),                  // Duinzicht opname
  lev({ casus:'04B', seq:2, bsSeq:2 }),                  // De Zorghoeve dagbesteding voortzetten
  lev({ casus:'5A',  seq:1, bsSeq:1 }),                  // voorkeur-Levering (wacht op De Sprong Verblijf)
  lev({ casus:'5A',  seq:2, bsSeq:2 }),                  // MPT-overbrugging De Sprong
  lev({ casus:'5B',  seq:1, bsSeq:1 }),                  // voorkeur-Levering (wacht op De Sprong Verblijf)
  lev({ casus:'5B',  seq:2, bsSeq:2 }),                  // VPT-overbrugging De Sprong
  lev({ casus:'6A',  seq:1, bsSeq:1 }),                  // voorkeur-Levering (wacht op Zonzicht)
  lev({ casus:'6A',  seq:2, bsSeq:2 }),                  // Veldzicht overbrugging (opname)
  lev({ casus:'6B-1', seq:1, bsSeq:1 }),
  lev({ casus:'6B-2', seq:1, bsSeq:1 }),
  lev({ casus:'07',  seq:1, bsSeq:1 }),                  // BS1 Verblijf → beëindigd
  lev({ casus:'07',  seq:2, bsSeq:2 }),                  // BS2 VPT
  lev({ casus:'08',  seq:1, bsSeq:1 }),
  lev({ casus:'09',  seq:1, bsSeq:1 }),
  lev({ casus:'10A', seq:1, bsSeq:1 }),
  lev({ casus:'10A', seq:2, bsSeq:2 }),
  lev({ casus:'10B', seq:1, bsSeq:1 }),
  lev({ casus:'10B', seq:2, bsSeq:2 }),
  lev({ casus:'11',  seq:1, bsSeq:1 }),
  lev({ casus:'11',  seq:2, bsSeq:2 }),
  lev({ casus:'11',  seq:3, bsSeq:3 }),
  lev({ casus:'12',  seq:1, bsSeq:1 }),
  lev({ casus:'13A', seq:1, bsSeq:1 }),
  lev({ casus:'13B', seq:1, bsSeq:1 }),
  lev({ casus:'13C', seq:1, bsSeq:1 }),
  lev({ casus:'13C', seq:2, bsSeq:2 }),
  lev({ casus:'13D-1', seq:1, bsSeq:1 }),
  lev({ casus:'13D-2', seq:1, bsSeq:1 }),
  lev({ casus:'14',  seq:3, bsSeq:3 }),                  // MPT-BS3 wordt geleverd (BS2 is PGB, geen levering)
  lev({ casus:'15A', seq:1, bsSeq:1 }),                  // voorkeur-Levering (wacht op Dennenrust)
  lev({ casus:'15A', seq:2, bsSeq:2 }),                  // MPT-overbrugging De Zorghoeve
  // 15B — Levering wijst naar BS2 (Verblijf Dennenrust, ITEM-0144 fase B);
  // BS1 (MPT-overbrugging De Zorghoeve) heeft geen Levering, wordt via
  // redenIntrekking='4' (Overplaatsing) afgemeld op de Bemiddelings-BS.
  lev({ casus:'15B', seq:1, bsSeq:2 }),                  // opname Dennenrust
  // 16H — Afstel-scenario. Twee aparte Leveringen (één per BS), elk drager
  // van precies één Afstel (QLR-0008-ZK: max 1 afstel per levering).
  lev({ casus:'16H', seq:1, bsSeq:1 }),                  // Berkenbos → afstel reden 12
  lev({ casus:'16H', seq:2, bsSeq:2 }),                  // Zonzicht  → afstel reden 21
  // 17I — DTV. Eén Levering die de DTV-BS opvolgt.
  lev({ casus:'17I', seq:1, bsSeq:1 }),
];

// ── Leveringperiodes ─────────────────────────────────────────────────
const leveringperiodes = [
  // 01A seq:1: initiële opname bij Dennenrust. LRG0002 vereist aansluiting
  // met LP seq:2; daarom krijgt LP1 een einddatum (2026-06-09) en LP2 start
  // aansluitend op 2026-06-10 (ITEM-0144 fase B, PO-besluit keuze 3).
  // LRG0043: einddatum en beeindigingReden beide gevuld.
  lp({ casus:'01A', seq:1, bsSeq:1, ingangsdatum:'2026-05-10', sleuteldatum:'2026-05-08',
       einddatum:'2026-06-09',
       beeindigingReden:'19',
       vaststellingMoment:'2026-05-11T09:00:00.000+02:00' }),
  // 01A seq:2: aansluitende continuering (ITEM-0113 beëindigde variant).
  // Zelfde Levering (bsSeq:1), eigen leveringperiodeID, ingangsdatum
  // 2026-06-10 (LP1.einddatum + 1 dag), einddatum + beeindigingReden '19'
  // (COD1005: Levering definitief beëindigd, toewijzing sluiten — LRI0006).
  // LRG0007: einddatum ≥ ingangsdatum. LRG0008: einddatum ≤ vandaag.
  lp({ casus:'01A', seq:2, bsSeq:1, ingangsdatum:'2026-06-10',
       einddatum:'2026-07-10',
       beeindigingReden:'19',
       vaststellingMoment:'2026-07-11T09:00:00.000+02:00' }),

  // 01B: partner
  lp({ casus:'01B', seq:1, bsSeq:1, ingangsdatum:'2026-08-10', sleuteldatum:'2026-08-06',
       vaststellingMoment:'2026-08-10T09:00:00.000+02:00' }),

  // 02: BS1 De Molen opname + BS2 Zeezorg dagbesteding
  lp({ casus:'02', seq:1, bsSeq:1, ingangsdatum:'2026-05-21', sleuteldatum:'2026-05-19',
       vaststellingMoment:'2026-05-22T09:00:00.000+02:00' }),
  lp({ casus:'02', seq:2, bsSeq:2, ingangsdatum:'2026-05-18',
       vaststellingMoment:'2026-05-21T09:00:00.000+02:00' }),

  // 03A: MPT-overbrugging start
  lp({ casus:'03A', seq:2, bsSeq:2, ingangsdatum:'2026-08-04',
       vaststellingMoment:'2026-08-04T09:00:00.000+02:00' }),

  // 03B-1: einde overbrugging via intrekking (BS heeft eind, LP eind door beëindiging)
  // ITEM-0144 fase C herwerk (BRG0023 Optie B): BS start '2026-08-16' (na 03A
  // BS2-eind '08-15'); LP.ingangsdatum ≥ BS.toewijzingIngangsdatum (LRG0001).
  lp({ casus:'03B-1', seq:1, bsSeq:1, ingangsdatum:'2026-08-17',
       einddatum:'2026-10-13',
       beeindigingReden:'19',        // COD1005: 19
       vaststellingMoment:'2026-10-14T09:00:00.000+02:00' }),

  // 03B-2: einde overbrugging via einddatum LP (geen intrekking BS).
  // beeindigingReden '19' (COD1005) — de overbrugging stopt definitief
  // zonder overplaatsing (LRI0006). LRG0043-conform.
  // ITEM-0144 fase C herwerk (BRG0023 Optie B): BS 03B-2 verschoven naar
  // '2026-10-15..2026-11-15' zodat de opeenvolgende episode-lijn 03A → 03B-1
  // → 03B-2 spec-conform aansluit; LP volgt de BS-datums.
  lp({ casus:'03B-2', seq:1, bsSeq:1, ingangsdatum:'2026-10-16',
       einddatum:'2026-11-14',
       beeindigingReden:'19',
       vaststellingMoment:'2026-11-15T09:00:00.000+02:00' }),

  // 04A: dagbesteding De Zorghoeve
  lp({ casus:'04A', seq:2, bsSeq:2, ingangsdatum:'2026-06-05',
       vaststellingMoment:'2026-06-05T09:00:00.000+02:00' }),

  // 04B: Duinzicht opname + De Zorghoeve dagbesteding voortzetten.
  // LRG0001: LP.ingangsdatum ≥ gekoppelde BS.toewijzingIngangsdatum.
  // BS1 en BS2 04B hebben beide toewijzingIngangsdatum 2026-08-15 (br.js);
  // LP2 (De Zorghoeve dagbesteding) start op de BS-toewijzingsdatum.
  lp({ casus:'04B', seq:1, bsSeq:1, ingangsdatum:'2026-08-20', sleuteldatum:'2026-08-18',
       vaststellingMoment:'2026-08-20T09:00:00.000+02:00' }),
  lp({ casus:'04B', seq:2, bsSeq:2, ingangsdatum:'2026-08-15',
       vaststellingMoment:'2026-08-20T09:00:00.000+02:00' }),

  // 5A: MPT-overbrugging start
  lp({ casus:'5A', seq:2, bsSeq:2, ingangsdatum:'2026-04-12',
       vaststellingMoment:'2026-04-12T09:00:00.000+02:00' }),

  // 5B: VPT-overbrugging start
  lp({ casus:'5B', seq:2, bsSeq:2, ingangsdatum:'2026-04-12',
       vaststellingMoment:'2026-04-12T09:00:00.000+02:00' }),

  // 6A: Veldzicht overbrugging (opname elders)
  lp({ casus:'6A', seq:2, bsSeq:2, ingangsdatum:'2026-05-22', sleuteldatum:'2026-05-21',
       vaststellingMoment:'2026-05-22T09:00:00.000+02:00' }),

  // 6B-1: einde overbrugging (BS ingetrokken)
  // ITEM-0144 fase C herwerk (BRG0023 Optie B): BS 6B-1 verschoven naar
  // '2026-07-01..2026-07-10' (opeenvolging na 6A BS2-eind '2026-06-30'); LP
  // volgt BS-datums, LRG0001 verplicht LP.ingangsdatum ≥ BS.toewijzingIngangsdatum.
  lp({ casus:'6B-1', seq:1, bsSeq:1, ingangsdatum:'2026-07-02', sleuteldatum:'2026-07-01',
       einddatum:'2026-07-09',
       beeindigingReden:'19',
       vaststellingMoment:'2026-07-10T09:00:00.000+02:00' }),

  // 6B-2: einde via LP einddatum. beeindigingReden '19' (COD1005) —
  // levering stopt definitief, geen overplaatsing (LRI0006). LRG0043-conform.
  // ITEM-0144 fase C herwerk (BRG0023 Optie B): BS 6B-2 verschoven naar
  // '2026-07-11..2026-07-20' (opeenvolging na 6B-1-eind '2026-07-10').
  lp({ casus:'6B-2', seq:1, bsSeq:1, ingangsdatum:'2026-07-12', sleuteldatum:'2026-07-11',
       einddatum:'2026-07-19',
       beeindigingReden:'19',
       vaststellingMoment:'2026-07-20T09:00:00.000+02:00' }),

  // 07: BS1 Verblijf start dan end + BS2 VPT start.
  // beeindigingReden '19' (COD1005) — het Verblijf stopt bij Dennenrust
  // en de zorg gaat verder als VPT bij De Boomgaard (BS2). LRI0006:
  // waarde 19 is toepasselijk want geen overplaatsing ongewijzigd
  // (leveringsvorm wisselt Verblijf → VPT) en er is een Verzoek voor
  // andere zorg — precies de combinatie die code 19 toestaat.
  lp({ casus:'07', seq:1, bsSeq:1, ingangsdatum:'2026-06-12',
       einddatum:'2026-07-05',
       beeindigingReden:'19',
       vaststellingMoment:'2026-07-06T09:00:00.000+02:00' }),
  lp({ casus:'07', seq:2, bsSeq:2, ingangsdatum:'2026-07-05',
       vaststellingMoment:'2026-07-06T09:00:00.000+02:00' }),

  // 08: MPT De Fruitmand
  lp({ casus:'08', seq:1, bsSeq:1, ingangsdatum:'2026-04-16',
       vaststellingMoment:'2026-04-16T09:00:00.000+02:00' }),

  // 09: MPT De Kersentuin
  lp({ casus:'09', seq:1, bsSeq:1, ingangsdatum:'2026-05-06',
       vaststellingMoment:'2026-05-06T09:00:00.000+02:00' }),

  // 10A: MPT 80/20
  lp({ casus:'10A', seq:1, bsSeq:1, ingangsdatum:'2026-05-02',
       vaststellingMoment:'2026-05-02T09:00:00.000+02:00' }),
  lp({ casus:'10A', seq:2, bsSeq:2, ingangsdatum:'2026-05-02',
       vaststellingMoment:'2026-05-02T09:00:00.000+02:00' }),

  // 10B: nieuwe verdeling — nieuwe LP-start
  lp({ casus:'10B', seq:1, bsSeq:1, ingangsdatum:'2026-09-01',
       vaststellingMoment:'2026-09-01T09:00:00.000+02:00' }),
  lp({ casus:'10B', seq:2, bsSeq:2, ingangsdatum:'2026-09-01',
       vaststellingMoment:'2026-09-01T09:00:00.000+02:00' }),

  // 11: 40/70/20
  lp({ casus:'11', seq:1, bsSeq:1, ingangsdatum:'2026-03-16',
       vaststellingMoment:'2026-03-16T09:00:00.000+02:00' }),
  lp({ casus:'11', seq:2, bsSeq:2, ingangsdatum:'2026-03-16',
       vaststellingMoment:'2026-03-16T09:00:00.000+02:00' }),
  lp({ casus:'11', seq:3, bsSeq:3, ingangsdatum:'2026-03-16',
       vaststellingMoment:'2026-03-16T09:00:00.000+02:00' }),

  // 12: PTZ 175% Huize Polderzicht
  lp({ casus:'12', seq:1, bsSeq:1, ingangsdatum:'2026-04-02',
       vaststellingMoment:'2026-04-02T09:00:00.000+02:00' }),

  // 13A: MPT De Fruitmand
  lp({ casus:'13A', seq:1, bsSeq:1, ingangsdatum:'2026-02-11',
       vaststellingMoment:'2026-02-11T09:00:00.000+02:00' }),

  // 13B: verhoging 110%
  lp({ casus:'13B', seq:1, bsSeq:1, ingangsdatum:'2026-03-02',
       vaststellingMoment:'2026-03-02T09:00:00.000+02:00' }),

  // 13C: 80/30 verdeling
  lp({ casus:'13C', seq:1, bsSeq:1, ingangsdatum:'2026-05-02',
       vaststellingMoment:'2026-05-02T09:00:00.000+02:00' }),
  lp({ casus:'13C', seq:2, bsSeq:2, ingangsdatum:'2026-05-02',
       vaststellingMoment:'2026-05-02T09:00:00.000+02:00' }),

  // 13D-1: VPT directe start
  lp({ casus:'13D-1', seq:1, bsSeq:1, ingangsdatum:'2026-06-01',
       vaststellingMoment:'2026-06-01T09:00:00.000+02:00' }),

  // 13D-2: VPT — LP-ingang geharmoniseerd op 2026-08-01 conform LRG0003
  // (ingangsdatum ≤ vaststellingMoment). Zie br.js casus 13D-2 voor context.
  lp({ casus:'13D-2', seq:1, bsSeq:1, ingangsdatum:'2026-08-01',
       vaststellingMoment:'2026-08-01T09:00:00.000+02:00' }),

  // 14: MPT 65% BS3 (BS2 PGB heeft geen LP)
  lp({ casus:'14', seq:3, bsSeq:3, ingangsdatum:'2026-06-15',
       vaststellingMoment:'2026-06-15T09:00:00.000+02:00' }),

  // 15A: MPT-overbrugging De Zorghoeve
  lp({ casus:'15A', seq:2, bsSeq:2, ingangsdatum:'2026-05-12',
       vaststellingMoment:'2026-05-12T09:00:00.000+02:00' }),

  // 15B: opname Dennenrust
  lp({ casus:'15B', seq:1, bsSeq:1, ingangsdatum:'2026-08-05', sleuteldatum:'2026-08-03',
       vaststellingMoment:'2026-08-05T09:00:00.000+02:00' }),

  // 16H — Afstel-scenario zonder Leveringperiode (ITEM-0144 fase B, PO-
  // besluit optie A): elke 16H-Levering bevat alleen een Afstel-record.
  // LRG0002 (aansluiting/overlap) is dan niet van toepassing want er is
  // geen voorafgaande LP om op aan te sluiten. Type H reis wijzigt van
  // S1→S8→S9-AFSTEL naar S1→S9-AFSTEL (zie reis-definitie.js REIZEN.H).

  // 17I: DTV-levering
  lp({ casus:'17I', seq:1, bsSeq:1, ingangsdatum:'2026-04-22',
       vaststellingMoment:'2026-04-22T09:00:00.000+02:00' }),
];

// ── Behandelingperiodes ───────────────────────────────────────────────
// Alleen bij aanbieders die behandeling leveren (Verblijf-casus met
// dossierhouder die zelf behandeling doet).
const behandelingperiodes = [
  bhp({ casus:'01A', seq:1, lpSeq:1, ingangsdatum:'2026-05-10' }),
  bhp({ casus:'02',  seq:1, lpSeq:1, ingangsdatum:'2026-05-21' }),   // De Molen behandeling
  bhp({ casus:'04B', seq:1, lpSeq:1, ingangsdatum:'2026-08-20' }),   // Duinzicht behandeling
  bhp({ casus:'07',  seq:1, lpSeq:1, ingangsdatum:'2026-06-12', einddatum:'2026-07-05' }),
  bhp({ casus:'15B', seq:1, lpSeq:1, ingangsdatum:'2026-08-05' }),
];

// ── Uitstelperiodes ───────────────────────────────────────────────────
// Overbrugging / wachten. leveringsstatus 2 = wacht op voorkeur (COD167),
// 7 = actief plaatsen. leveringsstatusClassificatie 12 = voorkeuraanbieder
// leidend (COD168), 13 = specifieke locatie/woonwens.
// LRG0014 (COD168): bij leveringsstatus '2' (Wacht op voorkeur) zijn
// classificaties 13-19 toegestaan; code '12' is uitsluitend geldig bij
// status '7' (Actief plaatsen). Casus 03A/04A/5A/5B/15A gebruiken code
// '13' (Specifieke locatie/woonwens): elke casus heeft een aantoonbare
// instelling- of locatievoorkeur (Berkenbos, Duinzicht, De Sprong,
// Dennenrust). 6A stond al op '13'.
const uitstelperiodes = [
  // 03A: MPT-overbrugging thuis wachtend op Verblijf Berkenbos
  up({ casus:'03A', seq:1, bsSeq:1, ingangsdatum:'2026-08-04',
       vaststellingMoment:'2026-08-04T09:00:00.000+02:00',
       reden:'18',                    // COD1006: aanbieder kan nu de zorg of ondersteuning nog niet leveren
       leveringsstatus:'2',
       leveringsstatusClassificatie:'13' }),

  // 04A: dagbesteding als overbrugging voor opname Duinzicht
  up({ casus:'04A', seq:1, bsSeq:1, ingangsdatum:'2026-06-05',
       vaststellingMoment:'2026-06-05T09:00:00.000+02:00',
       reden:'18',
       leveringsstatus:'2',
       leveringsstatusClassificatie:'13' }),

  // 5A/5B: overbrugging bij zelfde aanbieder De Sprong
  up({ casus:'5A', seq:1, bsSeq:1, ingangsdatum:'2026-04-12',
       vaststellingMoment:'2026-04-12T09:00:00.000+02:00',
       reden:'18',
       leveringsstatus:'2',
       leveringsstatusClassificatie:'13' }),
  // ITEM-0144 fase C herwerk (BRG0023 Optie B): 5B BS1 (Verblijf-wachten
  // De Sprong) verschoven naar '2026-06-01' zodat 5A BS1 op '2026-05-31'
  // kan sluiten; UP.ingangsdatum ≥ BS.toewijzingIngangsdatum (LRG0001).
  up({ casus:'5B', seq:1, bsSeq:1, ingangsdatum:'2026-06-02',
       vaststellingMoment:'2026-06-02T09:00:00.000+02:00',
       reden:'18',
       leveringsstatus:'2',
       leveringsstatusClassificatie:'13' }),

  // 6A: overbrugging opname elders (wacht op specifieke locatie)
  up({ casus:'6A', seq:1, bsSeq:1, ingangsdatum:'2026-05-22',
       vaststellingMoment:'2026-05-22T09:00:00.000+02:00',
       reden:'18',
       leveringsstatus:'2',
       leveringsstatusClassificatie:'13' }),

  // 15A: overbrugging bij andere aanbieder wachtend op Dennenrust
  up({ casus:'15A', seq:1, bsSeq:1, ingangsdatum:'2026-05-12',
       vaststellingMoment:'2026-05-12T09:00:00.000+02:00',
       reden:'18',
       leveringsstatus:'2',
       leveringsstatusClassificatie:'13' }),
];

// ── Verzoeken + VerzoekAanbieders ─────────────────────────────────────
// §4-correctie: toeslagreden als COD1010-code + doelmatig=2 wanneer
// toeslag aanwezig (LRG0036).
const verzoeken = [
  // 02: dagbesteding verzoek 76/24 De Molen + Zeezorg
  // LRG0035 + LRG0037: leveringsvorm '4' (Verblijf) → doelmatig en verantwoord
  // MOETEN LEEG (null) zijn — de biconditionaliteit geldt ⟺ leveringsvorm '7'/'8'.
  verz({ casus:'02', seq:1, bsSeq:1, verzoekdatum:'2026-05-18',
         product:'810', leveringsvorm:'4' }),

  // 04A: verzoek dagbesteding overbrugging (leveringsvorm '4')
  // LRG0035/LRG0037: doelmatig/verantwoord leeg bij lv=4.
  verz({ casus:'04A', seq:1, bsSeq:1, verzoekdatum:'2026-06-02',
         product:'804', leveringsvorm:'4' }),

  // 07: verzoek sectorvreemde toewijzing VPT 6VV (leveringsvorm '5')
  // LRG0035/LRG0037: doelmatig/verantwoord leeg bij lv=5.
  verz({ casus:'07', seq:1, bsSeq:1, verzoekdatum:'2026-07-05',
         product:'755', leveringsvorm:'5' }),

  // 09: MPT extra budget 120% — non-invasieve beademing
  // §4: toeslagreden=11 (COD1010), doelmatig=2
  verz({ casus:'09', seq:1, bsSeq:1, verzoekdatum:'2026-05-05',
         product:'826', leveringsvorm:'7',
         doelmatig:'2', toeslagreden:'11', verantwoord:'1' }),

  // 11: MPT extra budget 130% — non-inv beademing
  verz({ casus:'11', seq:1, bsSeq:1, verzoekdatum:'2026-03-15',
         product:'755', leveringsvorm:'7',
         doelmatig:'2', toeslagreden:'11', verantwoord:'1' }),

  // 12: MPT verhoging 100→175% PTZ
  // §4: toeslagreden=2 (Palliatief Terminale Zorg, COD1010), doelmatig=2
  verz({ casus:'12', seq:1, bsSeq:1, verzoekdatum:'2026-04-01',
         product:'755', leveringsvorm:'7',
         doelmatig:'2', toeslagreden:'2', verantwoord:'1' }),

  // 13B: MPT verhoging 100→110% — non-inv beademing
  verz({ casus:'13B', seq:1, bsSeq:1, verzoekdatum:'2026-03-01',
         product:'755', leveringsvorm:'7',
         doelmatig:'2', toeslagreden:'11', verantwoord:'1' }),

  // 10B: nieuwe verdeling 60/40 — geen toeslag maar wél verzoek
  verz({ casus:'10B', seq:1, bsSeq:1, verzoekdatum:'2026-09-01',
         product:'783', leveringsvorm:'7', doelmatig:'1', verantwoord:'1' }),

  // 13D-1: MPT→VPT verzoek directe start (leveringsvorm '5' VPT)
  // LRG0035/LRG0037: doelmatig/verantwoord leeg bij lv=5.
  verz({ casus:'13D-1', seq:1, bsSeq:1, verzoekdatum:'2026-06-01',
         product:'755', leveringsvorm:'5' }),

  // 13D-2: MPT→VPT verzoek toekomstige start (leveringsvorm '5' VPT)
  // LRG0035/LRG0037: doelmatig/verantwoord leeg bij lv=5.
  verz({ casus:'13D-2', seq:1, bsSeq:1, verzoekdatum:'2026-08-01',
         product:'755', leveringsvorm:'5' }),

  // 14: verzoek PGB+MPT combinatie (basis, geen toeslag)
  verz({ casus:'14', seq:1, bsSeq:3, verzoekdatum:'2026-06-10',
         product:'808', leveringsvorm:'7', doelmatig:'1', verantwoord:'1' }),

  // 15A: verzoek MPT-overbrugging (bronhouder is Dennenrust; via De Zorghoeve).
  // LRG0035 + LRG0037: leveringsvorm '4' (Verblijf) → doelmatig en verantwoord
  // MOETEN LEEG (null) zijn — de biconditionaliteit geldt ⟺ leveringsvorm '7'/'8'.
  verz({ casus:'15A', seq:1, bsSeq:1, verzoekdatum:'2026-05-11',
         product:'826', leveringsvorm:'4' }),

  // 17I — DTV-verzoek. leveringsvorm '8' (COD578, Deeltijdverblijf).
  // LRG0042 verplicht `opname` op alle VerzoekAanbieders; LRG0029 vereist
  // dat voor iedere dag van alle toewijzingperiodes precies één VA
  // `opname='1'` heeft.
  // LRG0032: leveringsvorm '8' ⟺ eenheid gevuld. LRG0030/LRG0033 (bicond):
  // volume/frequentie gevuld ⟺ eenheid gevuld. LRG0031: bij eenheid '14'
  // (Etmaal, COD1008) MOET volume ∈ {'3.5','4.0','4.5'}. LRG0034: bij
  // eenheid '14' MOET frequentie 'P1W' (Per week).
  // LRG0035/LRG0037: leveringsvorm '8' → doelmatig en verantwoord gevuld.
  verz({ casus:'17I', seq:1, bsSeq:1, verzoekdatum:'2026-04-20',
         product:'755', leveringsvorm:'8',
         eenheid:'14', volume:'4.0', frequentie:'P1W',
         doelmatig:'1', verantwoord:'1' }),
];

const verzoekAanbieders = [
  // 02: De Molen 76,00% + Zeezorg 24,00%.
  // LRG0041 (LDT_Percentage) — waarde in honderdste procenten (0–10000):
  // 7600 = 76,00%, 2400 = 24,00%. Consistent met ref-lr-seed (ITEM-0120).
  va({ casus:'02', seq:1, vSeq:1, aanbieder:agb('De Molen'), toewijzingIngangsdatum:'2026-05-17',
       toewijzingPercentage:7600, opname:'1', regiehouder:'1' }),
  va({ casus:'02', seq:2, vSeq:1, aanbieder:agb('Zeezorg'),   toewijzingIngangsdatum:'2026-05-17',
       toewijzingPercentage:2400, opname:'2', regiehouder:'2' }),

  // 04A: Duinzicht (voorkeur) + De Zorghoeve (dagbesteding overbrugging).
  // LRG0041: 7600 = 76,00% (Duinzicht), 2400 = 24,00% (De Zorghoeve).
  va({ casus:'04A', seq:1, vSeq:1, aanbieder:agb('Duinzicht'),    toewijzingIngangsdatum:'2026-06-01',
       toewijzingPercentage:7600, opname:'1', regiehouder:'1' }),
  va({ casus:'04A', seq:2, vSeq:1, aanbieder:agb('De Zorghoeve'), toewijzingIngangsdatum:'2026-06-01',
       toewijzingPercentage:2400, opname:'2', regiehouder:'2' }),

  // 07: De Boomgaard 100% VPT — LRG0041: 10000 = 100,00% (single-aanbieder).
  va({ casus:'07', seq:1, vSeq:1, aanbieder:agb('De Boomgaard'), toewijzingIngangsdatum:'2026-07-05',
       toewijzingPercentage:10000, regiehouder:'1' }),

  // 09: De Kersentuin 120% (MPT extra budget, non-invasieve beademing).
  // LRG0041: 12000 = 120,00%.
  va({ casus:'09', seq:1, vSeq:1, aanbieder:agb('De Kersentuin'), toewijzingIngangsdatum:'2026-05-05',
       toewijzingPercentage:12000, regiehouder:'1' }),

  // 11: Boshoek 40% + Heidehof 70% + De Oase 20% (som 130% met toeslag).
  // LRG0041: 4000, 7000, 2000 (honderdste procenten).
  va({ casus:'11', seq:1, vSeq:1, aanbieder:agb('Boshoek'),  toewijzingIngangsdatum:'2026-03-15',
       toewijzingPercentage:4000, regiehouder:'2' }),
  va({ casus:'11', seq:2, vSeq:1, aanbieder:agb('Heidehof'), toewijzingIngangsdatum:'2026-03-15',
       toewijzingPercentage:7000, regiehouder:'1' }),
  va({ casus:'11', seq:3, vSeq:1, aanbieder:agb('De Oase'),  toewijzingIngangsdatum:'2026-03-15',
       toewijzingPercentage:2000, regiehouder:'2' }),

  // 12: Huize Polderzicht 175% (PTZ). LRG0041: 17500 = 175,00%.
  va({ casus:'12', seq:1, vSeq:1, aanbieder:agb('Huize Polderzicht'), toewijzingIngangsdatum:'2026-04-01',
       toewijzingPercentage:17500, regiehouder:'1' }),

  // 13B: De Fruitmand 110% (verhoging non-inv beademing). LRG0041: 11000.
  va({ casus:'13B', seq:1, vSeq:1, aanbieder:agb('De Fruitmand'), toewijzingIngangsdatum:'2026-03-01',
       toewijzingPercentage:11000, regiehouder:'1' }),

  // 10B: De Appelboom 60% + Het Klokhuis 40% (nieuwe verdeling).
  // LRG0041: 6000 + 4000 = 10000 (som 100%).
  va({ casus:'10B', seq:1, vSeq:1, aanbieder:agb('De Appelboom'), toewijzingIngangsdatum:'2026-09-01',
       toewijzingPercentage:6000, regiehouder:'1' }),
  va({ casus:'10B', seq:2, vSeq:1, aanbieder:agb('Het Klokhuis'), toewijzingIngangsdatum:'2026-09-01',
       toewijzingPercentage:4000, regiehouder:'2' }),

  // 13D-1: De Fruitmand VPT (single-aanbieder). LRG0041: 10000 = 100,00%.
  va({ casus:'13D-1', seq:1, vSeq:1, aanbieder:agb('De Fruitmand'), toewijzingIngangsdatum:'2026-06-01',
       toewijzingPercentage:10000, regiehouder:'1' }),

  // 13D-2: De Fruitmand VPT (single-aanbieder). LRG0041: 10000.
  // toewijzingIngangsdatum geharmoniseerd op 2026-08-01 conform LRG0001
  // (VA-datum ≥ BS.toewijzingIngangsdatum 2026-08-01).
  va({ casus:'13D-2', seq:1, vSeq:1, aanbieder:agb('De Fruitmand'), toewijzingIngangsdatum:'2026-08-01',
       toewijzingPercentage:10000, regiehouder:'1' }),

  // 14: De Appelboom 65% (MPT-deel; BS2 PGB 35% zit niet in LR). LRG0041: 6500.
  va({ casus:'14', seq:1, vSeq:1, aanbieder:agb('De Appelboom'), toewijzingIngangsdatum:'2026-06-15',
       toewijzingPercentage:6500, regiehouder:'1' }),

  // 15A: De Zorghoeve overbrugging.
  // LRG0041 — 2100 = 21,00% (honderdste procenten). LRG0042 — leveringsvorm
  // '4' (Verblijf) verplicht opname (COD260: '2' = Nee, De Zorghoeve is de
  // overbrugger, geen opname). Consistent met ref-lr-seed casus-15A
  // (ITEM-0120): percentage 2100, opname '2', regiehouder '2'.
  va({ casus:'15A', seq:1, vSeq:1, aanbieder:agb('De Zorghoeve'), toewijzingIngangsdatum:'2026-05-12',
       toewijzingPercentage:2100, opname:'2', regiehouder:'2' }),

  // 17I — DTV twee-aanbieders-opzet.
  //   VA1: De Molen, opname '1' (Ja, COD260) — de verblijfsaanbieder;
  //   VA2: Zeezorg, opname '2' (Nee) — de tweede deeltijdaanbieder.
  // Beide VA's hebben dezelfde toewijzingIngangsdatum en geen einddatum,
  // zodat op iedere dag exact één VA (VA1) `opname='1'` heeft (LRG0029).
  // LRG0041: 6000 + 4000 = 10000 (60,00% + 40,00% = 100,00%).
  va({ casus:'17I', seq:1, vSeq:1, aanbieder:agb('De Molen'), toewijzingIngangsdatum:'2026-04-22',
       toewijzingPercentage:6000, opname:'1', regiehouder:'2' }),
  va({ casus:'17I', seq:2, vSeq:1, aanbieder:agb('Zeezorg'),  toewijzingIngangsdatum:'2026-04-22',
       toewijzingPercentage:4000, opname:'2', regiehouder:'1' }),
];

// ── Afstels ─────────────────────────────────────────────────────────
// Casus 16H (Type H) — twee Afstel-records, elk aan een eigen Levering.
// COD1007-redenen:
//   12 = Cliënt wil de zorg of ondersteuning niet (geen aanbiederBestemming)
//   21 = Overdracht toewijzing (aanbiederBestemming verplicht, LRG0019)
// Zowel afsteldatum als vaststellingMoment liggen in het verleden (LRG0018 +
// GGR0018). aanbiederBestemming '09090001' = Dennenrust uit registry
// (LRG0020: AGB-code geldig binnen de sandbox-reeks 09090001–09090018).
const afstels = [
  afs({ casus:'16H', seq:1, bsSeq:1,
        afsteldatum:'2026-03-12',
        vaststellingMoment:'2026-03-13T09:00:00.000+02:00',
        reden:'12' }),
  afs({ casus:'16H', seq:2, bsSeq:2,
        afsteldatum:'2026-03-12',
        vaststellingMoment:'2026-03-13T09:00:00.000+02:00',
        reden:'21',
        aanbiederBestemming:agb('Dennenrust') }),
];

module.exports = {
  clients,
  leveringen,
  leveringperiodes,
  behandelingperiodes,
  uitstelperiodes,
  verzoeken,
  verzoekAanbieders,
  afstels,
};
