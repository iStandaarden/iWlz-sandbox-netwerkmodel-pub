// ═══════════════════════════════════════════════════════════════════
// registry.js — cliënten, aanbieders, regio-mapping en UUID-constanten
// ───────────────────────────────────────────────────────────────────
// Deze module is de identiteits-basis van de lean voorbeelddata-fixtures
// (ITEM-0069). Bron:
//
//   - docs/testdata/identiteiten-ketentestplan.md — regio-mapping
//     (Bijlage 2 = BSN-ranges per concessiehouder-cluster;
//      Bijlage 4 = whitelisted postcode per UZOVI-regio).
//   - docs/testdata/casuistiek-analyse.md §3 — 16 cliënten en
//     18 aanbieders uit de 28 casus, plus casus-master-index.
//   - Archief/Casuistiek/Nieuwe casuistiek/casus *.md — per-casus
//     bron voor namen en geboortedata.
//
// Regel: de UZOVI-regio van een cliënt bepaalt de whitelisted
// postcode/woonplaats, de BSN-range en de waarden voor
// `verantwoordelijkZorgkantoor` / `initieelVerantwoordelijkZorgkantoor`.
// Primaire regio is 5508 (VGZ Nijmegen, Zorgmatch-cluster). Ten minste
// 10 van de 16 cliënten zitten in 5508; de rest is bewust gespreid over
// andere Zorgmatch- en Menzis-regio's om de regio→BSN-koppeling te
// illustreren (Besluit 1, PO-herziening 2).
//
// UZOVI 5509 komt hier NIET meer voor: de sandbox verlaat 5509 (de
// casus noemen het zorgkantoor niet bij naam en het ketentestplan
// gebruikt de officiële regiocodes).
// ═══════════════════════════════════════════════════════════════════

// ── Regio-mapping (Bijlage 4 ketentestplan) ─────────────────────────
// Iedere regel: UZOVI → concessie, whitelisted postcode/woonplaats en
// het BSN-cluster waaruit BSN's voor cliënten uit deze regio geput
// mogen worden. Ranges per cluster (Bijlage 2):
//   Delphi     : 999900006 – 999901096  (DSW, Eno)
//   Menzis     : 999911004 – 999912100  (Menzis)
//   Zorgmatch  : 999922002 – 999923092  (CZ, VGZ, ZKr, Z&Z)
//
// LET OP: de Delphi-bovengrens is fotografisch onzeker in de bron; de
// waarde 999901096 volgt de logica van blokken van 100 vanaf 999900006.
// De canonieke bron blijft het Excel-bestand "Bijlage 2: Fictieve BSNs"
// bij het Landelijk ketentestplan Bemiddelingsregister iWlz — dev
// verifieert die vóór definitieve toewijzing (AC A3). De hier gekozen
// BSN's zitten ruim binnen alle clusters (offset +010..+030), zodat een
// eventuele bijstelling van een grens hen niet uit range brengt.
const REGIOS = {
  '5501': { concessie: 'Menzis',              cluster: 'Menzis',     postcode: '9723 AB', woonplaats: 'Groningen' },
  '5504': { concessie: 'Zilveren Kruis',      cluster: 'Zorgmatch',  postcode: '8000 AJ', woonplaats: 'Zwolle' },
  '5505': { concessie: 'Menzis',              cluster: 'Menzis',     postcode: '7511 JH', woonplaats: 'Enschede' },
  '5507': { concessie: 'Menzis',              cluster: 'Menzis',     postcode: '6709 DZ', woonplaats: 'Wageningen' },
  '5508': { concessie: 'VGZ',                 cluster: 'Zorgmatch',  postcode: '6505 HZ', woonplaats: 'Nijmegen' },
  '5515': { concessie: 'Zilveren Kruis Agis', cluster: 'Zorgmatch',  postcode: '1014 AG', woonplaats: 'Amsterdam' },
  '5517': { concessie: 'Zorg en Zekerheid',   cluster: 'Zorgmatch',  postcode: '2332 KG', woonplaats: 'Leiden' },
  '5519': { concessie: 'DSW',                 cluster: 'Delphi',     postcode: '3119 XT', woonplaats: 'Schiedam' },
  '5524': { concessie: 'VGZ',                 cluster: 'Zorgmatch',  postcode: '4203 NS', woonplaats: 'Gorinchem' },
  '5525': { concessie: 'CZ',                  cluster: 'Zorgmatch',  postcode: '4461 HS', woonplaats: 'Goes' },
  '5531': { concessie: 'CZ',                  cluster: 'Zorgmatch',  postcode: '6131 KM', woonplaats: 'Sittard' },
  '5532': { concessie: 'ENO',                 cluster: 'Delphi',     postcode: '7418 EV', woonplaats: 'Deventer' },
  '5533': { concessie: 'Zilveren Kruis DFZ',  cluster: 'Zorgmatch',  postcode: '8913 HR', woonplaats: 'Leeuwarden' },
};

const CLUSTER_BSN_RANGE = {
  Delphi:    { van: 999900006, tot: 999901096 },
  Menzis:    { van: 999911004, tot: 999912100 },
  Zorgmatch: { van: 999922002, tot: 999923092 },
};

// ── 16 cliënten (casuistiek-analyse §3) ─────────────────────────────
// Elke cliënt krijgt een UZOVI-regio; postcode en BSN-cluster volgen.
// De primaire regio 5508 (VGZ Nijmegen) telt 12 cliënten (≥10 zoals
// Besluit 1). Vier cliënten zijn gespreid over andere regio's:
//   - Mevrouw Romer (11)   → 5504 (Zilveren Kruis Zwolle)
//   - Mevrouw Jansen (12)  → 5515 (ZK Agis Amsterdam)
//   - Mevrouw Tuin (13A–D) → 5501 (Menzis Groningen) — enige Menzis-cliënt
//   - Stijn Pit (14)       → 5525 (CZ Goes) — PGB-combinatie
// BSN-toewijzing: cluster-basis + kleine offset zodat elke waarde uniek
// is en aantoonbaar binnen het cluster valt (AC A3).
const CLIENTEN = [
  { nr: 1,  clientID: '11111111-0000-0000-0000-000000000001', naam: 'De heer H. Visser',      geslachtsnaam: 'Visser',       voornamen: 'Hendrik',   voorletters: 'H.',   geslacht: '1', geboortedatum: '1935-09-10', uzovi: '5508' },
  { nr: 2,  clientID: '11111111-0000-0000-0000-000000000002', naam: 'Mevrouw A. Visser',     geslachtsnaam: 'Visser',       voornamen: 'Anna',      voorletters: 'A.',   geslacht: '2', geboortedatum: '1938-04-22', uzovi: '5508' },
  { nr: 3,  clientID: '11111111-0000-0000-0000-000000000003', naam: 'Dirk Boonstra',         geslachtsnaam: 'Boonstra',     voornamen: 'Dirk',      voorletters: 'D.',   geslacht: '1', geboortedatum: '2008-06-16', uzovi: '5508' },
  { nr: 4,  clientID: '11111111-0000-0000-0000-000000000004', naam: 'De heer J. de Groot',   geslachtsnaam: 'Groot',        voorvoegselGeslachtsnaam: 'de', voornamen: 'Jan', voorletters: 'J.', geslacht: '1', geboortedatum: '1951-03-02', uzovi: '5508' },
  { nr: 5,  clientID: '11111111-0000-0000-0000-000000000005', naam: 'Myrthe de Wit',         geslachtsnaam: 'Wit',          voorvoegselGeslachtsnaam: 'de', voornamen: 'Myrthe', voorletters: 'M.', geslacht: '2', geboortedatum: '2008-04-20', uzovi: '5508' },
  { nr: 6,  clientID: '11111111-0000-0000-0000-000000000006', naam: 'Anouk Hoving',          geslachtsnaam: 'Hoving',       voornamen: 'Anouk',     voorletters: 'A.',   geslacht: '2', geboortedatum: '1997-07-06', uzovi: '5508' },
  { nr: 7,  clientID: '11111111-0000-0000-0000-000000000007', naam: 'De heer M. Çelik',      geslachtsnaam: 'Çelik',        voornamen: 'Mehmet',    voorletters: 'M.',   geslacht: '1', geboortedatum: '1938-01-01', uzovi: '5508' },
  { nr: 8,  clientID: '11111111-0000-0000-0000-000000000008', naam: 'De heer P. van der Steen', geslachtsnaam: 'Steen',   voorvoegselGeslachtsnaam: 'van der', voornamen: 'Piet', voorletters: 'P.', geslacht: '1', geboortedatum: '1942-05-15', uzovi: '5508' },
  { nr: 9,  clientID: '11111111-0000-0000-0000-000000000009', naam: 'Mevrouw M. Coolen',     geslachtsnaam: 'Coolen',       voornamen: 'Maria',     voorletters: 'M.',   geslacht: '2', geboortedatum: '1948-11-17', uzovi: '5508' },
  { nr: 10, clientID: '11111111-0000-0000-0000-000000000010', naam: 'Yvonne Bakermans',     geslachtsnaam: 'Bakermans',    voornamen: 'Yvonne',    voorletters: 'Y.',   geslacht: '2', geboortedatum: '1995-08-08', uzovi: '5508' },
  { nr: 11, clientID: '11111111-0000-0000-0000-000000000011', naam: 'Kees Schouten',         geslachtsnaam: 'Schouten',     voornamen: 'Kees',      voorletters: 'K.',   geslacht: '1', geboortedatum: '2008-05-01', uzovi: '5508' },
  { nr: 12, clientID: '11111111-0000-0000-0000-000000000012', naam: 'Mevrouw R. Romer',     geslachtsnaam: 'Romer',        voornamen: 'Roos',      voorletters: 'R.',   geslacht: '2', geboortedatum: '1971-03-13', uzovi: '5504' },
  { nr: 13, clientID: '11111111-0000-0000-0000-000000000013', naam: 'Mevrouw G. Jansen',    geslachtsnaam: 'Jansen',       voornamen: 'Greetje',   voorletters: 'G.',   geslacht: '2', geboortedatum: '1933-04-14', uzovi: '5515' },
  { nr: 14, clientID: '11111111-0000-0000-0000-000000000014', naam: 'Mevrouw T. Tuin',      geslachtsnaam: 'Tuin',         voornamen: 'Trui',      voorletters: 'T.',   geslacht: '2', geboortedatum: '1955-02-10', uzovi: '5501' },
  { nr: 15, clientID: '11111111-0000-0000-0000-000000000015', naam: 'Stijn Pit',             geslachtsnaam: 'Pit',          voornamen: 'Stijn',     voorletters: 'S.',   geslacht: '1', geboortedatum: '1996-09-05', uzovi: '5525' },
  { nr: 16, clientID: '11111111-0000-0000-0000-000000000016', naam: 'Mevrouw K. Bos',       geslachtsnaam: 'Bos',          voornamen: 'Karin',     voorletters: 'K.',   geslacht: '2', geboortedatum: '1962-11-30', uzovi: '5508' },
  // Cliënten 17 en 18 zijn toegevoegd voor casus 16H (Afstel) en 17I (DTV);
  // beiden in de primaire regio 5508 (Zorgmatch-cluster) zodat de BSN's
  // aantoonbaar binnen CLUSTER_BSN_RANGE.Zorgmatch (999922002–999923092) vallen.
  { nr: 17, clientID: '11111111-0000-0000-0000-000000000017', naam: 'De heer T. Berg',       geslachtsnaam: 'Berg',         voornamen: 'Thijs',     voorletters: 'T.',   geslacht: '1', geboortedatum: '1957-01-19', uzovi: '5508' },
  { nr: 18, clientID: '11111111-0000-0000-0000-000000000018', naam: 'Mevrouw L. Willemsen', geslachtsnaam: 'Willemsen',    voornamen: 'Lisa',      voorletters: 'L.',   geslacht: '2', geboortedatum: '1965-07-25', uzovi: '5508' },
];

// BSN per cliënt op basis van cluster + kleine offset. De offset volgt
// het cliëntnummer zodat elke waarde uniek is en aantoonbaar binnen de
// bijbehorende range zit. Zie CLUSTER_BSN_RANGE hierboven.
//   5508/5504/5515/5525 → Zorgmatch (basis 999922010 + nr, of 999922050
//   voor 5504/5515/5525 om ze visueel te onderscheiden)
//   5501 → Menzis (basis 999911010 + nr)
const BSN_PER_CLIENT = {
  1:  '999922010',
  2:  '999922011',
  3:  '999922012',
  4:  '999922013',
  5:  '999922014',
  6:  '999922015',
  7:  '999922016',
  8:  '999922017',
  9:  '999922018',
  10: '999922019',
  11: '999922020',
  12: '999922050', // 5504 Zorgmatch
  13: '999922060', // 5515 Zorgmatch
  14: '999911020', // 5501 Menzis
  15: '999922070', // 5525 Zorgmatch
  16: '999922021',
  17: '999922022', // 5508 Zorgmatch — casus 16H (Afstel)
  18: '999922023', // 5508 Zorgmatch — casus 17I (DTV)
};

// Kruistabel voor snel opzoeken.
const CLIENT_INDEX = {};
for (const c of CLIENTEN) {
  c.bsn = BSN_PER_CLIENT[c.nr];
  const regio = REGIOS[c.uzovi];
  c.postcode = regio.postcode;
  c.woonplaats = regio.woonplaats;
  CLIENT_INDEX[c.nr] = c;
}

// ── 18 aanbieders (casuistiek-analyse §3) ───────────────────────────
// AGB per aanbieder: 8-cijferige fictieve reeks 09090001–09090018 in
// registervolgorde. Bewust hoge series-1 (09) om onbedoelde botsingen
// met echte AGB-adressen te vermijden. clientID-veld is bewust
// afwezig — een aanbieder is geen Client.
const AANBIEDERS = [
  { nr: 1,  naam: 'Dennenrust',          agb: '09090001' },
  { nr: 2,  naam: 'De Molen',            agb: '09090002' },
  { nr: 3,  naam: 'Zeezorg',             agb: '09090003' },
  { nr: 4,  naam: 'Berkenbos',           agb: '09090004' },
  { nr: 5,  naam: 'Duinzicht',           agb: '09090005' },
  { nr: 6,  naam: 'De Zorghoeve',        agb: '09090006' },
  { nr: 7,  naam: 'De Sprong',           agb: '09090007' },
  { nr: 8,  naam: 'Zonzicht',            agb: '09090008' },
  { nr: 9,  naam: 'Veldzicht',           agb: '09090009' },
  { nr: 10, naam: 'De Boomgaard',        agb: '09090010' },
  { nr: 11, naam: 'De Fruitmand',        agb: '09090011' },
  { nr: 12, naam: 'De Kersentuin',       agb: '09090012' },
  { nr: 13, naam: 'De Appelboom',        agb: '09090013' },
  { nr: 14, naam: 'Het Klokhuis',        agb: '09090014' },
  { nr: 15, naam: 'Boshoek',             agb: '09090015' },
  { nr: 16, naam: 'Heidehof',            agb: '09090016' },
  { nr: 17, naam: 'De Oase',             agb: '09090017' },
  { nr: 18, naam: 'Huize Polderzicht',   agb: '09090018' },
];

const AANBIEDER_INDEX = {};
for (const a of AANBIEDERS) {
  AANBIEDER_INDEX[a.naam] = a;
}

// Handige AGB-lookup per naam voor de per-register fixtures.
function agb(naam) {
  const a = AANBIEDER_INDEX[naam];
  if (!a) throw new Error(`Onbekende aanbieder in registry: ${naam}`);
  return a.agb;
}

// ── UUID-constanten per casus ────────────────────────────────────────
// Deterministische UUID-patronen zodat cross-register-koppelingen
// exact matchen (Fase A5: `wlzIndicatieID` in BR/LR = `wlzindicatieID`
// van hetzelfde WlzIndicatie-record in IR).
//
// Segment-conventie (v4 UUID-vorm, laatste 12 cijfers dragen betekenis):
//   Klasse-prefix    | betekenis
//   -----------------+-----------------------------------------------
//   22222222-2222-…  | WlzIndicatie
//   33333333-3333-…  | Grondslag
//   44444444-4444-…  | GeindiceerdZorgzwaartepakket
//   55555555-5555-…  | Bemiddeling
//   66666666-6666-…  | Bemiddelingspecificatie
//   77777777-7777-…  | Regiehouder
//   88888888-8888-…  | Levering
//   99999999-9999-…  | Leveringperiode
//   aaaaaaaa-aaaa-…  | Behandelingperiode
//   bbbbbbbb-bbbb-…  | Uitstelperiode
//   cccccccc-cccc-…  | Verzoek
//   dddddddd-dddd-…  | VerzoekAanbieder
//
// Laatste 12 cijfers = casusnummer 3 dec-posities + subvolgorde 9
// dec-posities (bv. 01A → '01a', 03B-1 → '3b1'), zodat elke waarde
// uniek is per casus + entiteit-volgorde.
function u(prefix, casusSuffix, seq = 1) {
  // UUID v4-vorm: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx (36 tekens).
  // Segment 1-4 zijn puur decoratief (herhaald hex-teken van de
  // klasse-prefix) — de betekenis zit in segment 5 (casusnummer +
  // subvolgorde). Dat volstaat voor identificatie binnen deze
  // sandbox-fixture-set en houdt de string spec-conform hex.
  const p8 = String(prefix).repeat(8).slice(0, 8);
  const p4 = String(prefix).repeat(4).slice(0, 4);
  const tail = String(casusSuffix).padStart(3, '0') + String(seq).padStart(9, '0');
  return `${p8}-${p4}-${p4}-${p4}-${tail.slice(-12).padStart(12, '0')}`;
}

// Casusnummer → suffix-token voor tail-encodering.
// Vervolgcasus (01B, 03B-1, ...) delen de HOOFD-casus-cliënt maar
// hebben eigen entity-UUIDs.
const CASUS_LIJST = [
  '01A', '01B', '02', '03A', '03B-1', '03B-2', '04A', '04B',
  '5A', '5B', '6A', '6B-1', '6B-2', '07', '08', '09',
  '10A', '10B', '11', '12', '13A', '13B', '13C', '13D-1', '13D-2',
  '14', '15A', '15B',
  // Casus 16H = Afstel-scenario (Type H), 17I = Deeltijdverblijf (Type I).
  // Toegevoegd aan het EINDE zodat bestaande casusSuffix-indices ongewijzigd
  // blijven en alle bestaande UUIDs stabiel zijn.
  '16H', '17I',
];

// Encode een casuscode naar een numerieke suffix voor de UUID-tail.
// De encoding hoeft niet compact te zijn, alleen uniek en stabiel:
//   letters   → ascii-cijferpositie
//   koppelteken → 0
// Voorbeeld: '13D-1' → '13' + '4' (D-1 gecodeerd)
function casusSuffix(casus) {
  const idx = CASUS_LIJST.indexOf(casus);
  if (idx < 0) throw new Error(`Onbekende casus: ${casus}`);
  return String(idx + 1).padStart(3, '0');
}

// Publieke helper voor per-register fixtures: `uuid('WlzIndicatie', '01A')`.
const KLASSE_PREFIX = {
  WlzIndicatie:                '2',
  Grondslag:                   '3',
  GeindiceerdZorgzwaartepakket: '4',
  Bemiddeling:                 '5',
  Bemiddelingspecificatie:     '6',
  Regiehouder:                 '7',
  Levering:                    '8',
  Leveringperiode:             '9',
  Behandelingperiode:          'a',
  Uitstelperiode:              'b',
  Verzoek:                     'c',
  VerzoekAanbieder:            'd',
  Afstel:                      'e',
};

function uuid(klasse, casus, seq = 1) {
  const prefix = KLASSE_PREFIX[klasse];
  if (!prefix) throw new Error(`Geen UUID-prefix voor klasse ${klasse}`);
  return u(prefix, casusSuffix(casus), seq);
}

// Master-index: casus → hoofd-cliëntnummer. Vervolgcasus (01B, 03B-1,
// 03B-2, 04B, 5B, 6B-1, 6B-2, 10B, 13B, 13C, 13D-1, 13D-2, 15B) delen
// de cliënt van de originele (root-)casus. Onder ITEM-0144 fase C
// (herwerk, BRG0023 Optie B) zijn variant-casus opeenvolgende episodes
// in het verhaal van dezelfde cliënt — geen aparte personen. Overlap
// per (clientID, zzpCode, leveringsvorm, instelling) wordt daarmee
// opgelost via einddatums op de root-BS'en en, waar variant en root
// dezelfde ingangsdatum deelden, door de variant-BS-ingangsdatum een
// dag na de root-einddatum te leggen (zie br.js).
// 01B is nog steeds een uitzondering (partner van client 1) → eigen cliënt 2.
const CASUS_CLIENT = {
  '01A':  1, '01B':  2, '02':   3,
  '03A':  4, '03B-1': 4, '03B-2': 4,
  '04A':  5, '04B':  5,
  '5A':   6, '5B':   6,
  '6A':   7, '6B-1': 7, '6B-2': 7,
  '07':   8, '08':   9, '09':  10,
  '10A': 11, '10B': 11,
  '11':  12, '12':  13,
  '13A': 14, '13B': 14, '13C': 14, '13D-1': 14, '13D-2': 14,
  '14':  15, '15A': 16, '15B': 16,
  '16H': 17, '17I': 18,
};

// Cliënt voor een gegeven casuscode. Handig voor de per-register
// fixtures om altijd de juiste `Client` te selecteren.
function clientVoorCasus(casus) {
  const nr = CASUS_CLIENT[casus];
  if (!nr) throw new Error(`Geen cliënt-mapping voor casus ${casus}`);
  return CLIENT_INDEX[nr];
}

// ── Exports ─────────────────────────────────────────────────────────
module.exports = {
  REGIOS,
  CLUSTER_BSN_RANGE,
  CLIENTEN,
  CLIENT_INDEX,
  BSN_PER_CLIENT,
  AANBIEDERS,
  AANBIEDER_INDEX,
  CASUS_LIJST,
  CASUS_CLIENT,
  KLASSE_PREFIX,
  agb,
  uuid,
  casusSuffix,
  clientVoorCasus,
};
