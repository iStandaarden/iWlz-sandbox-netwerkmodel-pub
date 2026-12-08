// ═══════════════════════════════════════════════════════════════════
// casuistiek.js — canonieke casuïstiek-bron (ITEM-0149 fase A)
// ───────────────────────────────────────────────────────────────────
// Eén centrale plek waar alle 30 casussen uit `CASUS_LIJST` (registry.js)
// een leverancierswaardige omschrijving krijgen, met verwijzing naar de
// betrokken cliënt (via `clientNr` → registry `CLIENT_INDEX`) en de
// aanbieders die in de casus voorkomen.
//
// Bron voor de tekstuele omschrijvingen:
//   • docs/testdata/casuistiek-analyse.md §2 — Master-index (Titel kort +
//     Kernvariatie + Zorgprofiel + Aanbieders per casus).
//   • services/developer-portaal/src/fixtures/{lr,br,ir}.js — verificatie
//     van percentages, leveringsvorm, codelijstwaarden.
//   • Bestaande `casusOmschrijving`-teksten in
//     `flow-test-engine/reis-definitie.js` (9 reizen A–I): voor de negen
//     reis-casussen (01A, 02, 03A, 07, 08, 09, 15A, 16H, 17I) worden de
//     bestaande teksten letterlijk overgenomen (ITEM-0149 AC-A3).
//
// De omschrijvingen:
//   • bevatten uitsluitend feiten uit §2 of uit registry.js/fixtures;
//   • bevatten NOOIT verzonnen verhaal-elementen;
//   • bevatten NOOIT cliëntnamen (privacy — de API-response levert deze
//     omschrijvingen mee, zie AC-A8);
//   • bevatten NOOIT de tekst "TODO", "placeholder" of "concept" — de
//     leverancier krijgt altijd een volwaardige omschrijving.
//
// Bij vervolgcasussen die volledig op de hoofdcasus steunen (bv. 03B-2 als
// variant op 03B-1) is de tekst opgebouwd uit uitsluitend verifieerbare
// feiten: zorgprofiel + aanbieder(s) + kernvariatie zoals gedocumenteerd
// in §2.
//
// Consumers:
//   • flow-test-engine/reis-definitie.js — `getReisCatalogus()` leest de
//     omschrijving via `getCasus(reis.anker.fixtureRef).omschrijving`
//     (AC-A6). Inline `casusOmschrijving`-velden in REIZEN verdwijnen.
//   • server.js `/api/voorbeelddata` — `registry.casuistiek`-array bevat
//     alle 30 entries incl. cliënt-snapshot (AC-A8).
//   • public/js/voorbeelddata.js — Casuïstiek & testdata-pagina groepeert
//     casussen op `casuslijn` en toont hoofdstukken-tijdlijn (fase B).
// ═══════════════════════════════════════════════════════════════════

'use strict';

const { CASUS_LIJST, CASUS_CLIENT, CLIENT_INDEX, AANBIEDERS } = require('./registry');

// ── CASUISTIEK: geordende array met exact 30 entries ──────────────────
// Volgorde MOET gelijk zijn aan CASUS_LIJST (AC-A2). Hoofdstuk-volgorde
// per casuslijn is oplopend (03A=1, 03B-1=2, 03B-2=3).
//
// reisType (AC-A5): één van 'A'–'I' voor de 9 casussen met een reis,
// null voor de overige 21. Mapping (AC-A3): A=01A, B=02, C=03A, D=08,
// E=09, F=07, G=15A, H=16H, I=17I. Geen twee entries hebben hetzelfde
// niet-null reisType.
const CASUISTIEK = [
  // ── Casuslijn 01 ─────────────────────────────────────────────────
  {
    code: '01A',
    casuslijn: '01',
    hoofdstuk: 1,
    titel: 'Direct opname voorkeuraanbieder',
    // Bron: reis-definitie.js REIZEN.A casusOmschrijving (letterlijk
    // overgenomen conform AC-A3). Casus §2-rij 01A: 5VV (754), Dennenrust.
    omschrijving:
      'Directe opname bij één aanbieder (5VV): Dennenrust start de Leveringperiode ' +
      '(Verblijf), registreert een Behandelingperiode en beëindigt de Leveringperiode ' +
      'aan het einde van de reis.',
    clientNr: 1,
    aanbieders: ['Dennenrust'],
    reisType: 'A',
  },
  {
    code: '01B',
    casuslijn: '01',
    hoofdstuk: 2,
    titel: 'Meeverhuizen partner',
    // Bron: casuistiek-analyse.md §2-rij 01B (ZZP0/999, 1 aanbieder
    // Dennenrust, kernvariatie "Partnerverblijf, geen grondslag IRG0026").
    omschrijving:
      'Partnerverblijf zonder eigen indicatiegrondslag (ZZP0, code 999) bij Dennenrust: ' +
      'de partner uit casus 01A wordt meeverhuisd; de indicatie kent geen grondslag ' +
      '(IRG0026, spec-conforme uitzondering bij ZZP0).',
    clientNr: 2,
    aanbieders: ['Dennenrust'],
    reisType: null,
  },
  // ── Casuslijn 02 ─────────────────────────────────────────────────
  {
    code: '02',
    casuslijn: '02',
    hoofdstuk: 1,
    titel: 'Opname + dagbesteding elders',
    // Bron: reis-definitie.js REIZEN.B casusOmschrijving (letterlijk).
    omschrijving:
      'Opname + dagbesteding bij twee aanbieders (6VG): 76% naar De Molen (opname), ' +
      '24% naar Zeezorg (dagbesteding). Eén Verzoek met twee VerzoekAanbieders, ' +
      'gevolgd door start van de Leveringperiode en een Behandelingperiode.',
    clientNr: 3,
    aanbieders: ['De Molen', 'Zeezorg'],
    reisType: 'B',
  },
  // ── Casuslijn 03 ─────────────────────────────────────────────────
  {
    code: '03A',
    casuslijn: '03',
    hoofdstuk: 1,
    titel: 'Wachten, overbrugging MPT thuis',
    // Bron: reis-definitie.js REIZEN.C casusOmschrijving (letterlijk).
    omschrijving:
      'De cliënt wacht op opname (4LG); Berkenbos overbrugt thuis met MPT. ' +
      'De reis registreert eerst een Uitstelperiode (wachtsituatie) en daarna de ' +
      'start van de MPT-Leveringperiode.',
    clientNr: 4,
    aanbieders: ['Berkenbos'],
    reisType: 'C',
  },
  {
    code: '03B-1',
    casuslijn: '03',
    hoofdstuk: 2,
    titel: 'Opname na overbrugging (einde MPT)',
    // Bron: casuistiek-analyse.md §2-rij 03B-1 (4LG, Berkenbos,
    // "uitstel afsluiten, MPT-toewijzing eindigen"). Vervolgcasus op 03A.
    omschrijving:
      'Vervolg op casus 03A (4LG): de opname bij Berkenbos start en de ' +
      'MPT-overbrugging wordt beëindigd. De Uitstelperiode wordt afgesloten en de ' +
      'MPT-toewijzing eindigt via de bemiddelingspecificatie.',
    clientNr: 4,
    aanbieders: ['Berkenbos'],
    reisType: null,
  },
  {
    code: '03B-2',
    casuslijn: '03',
    hoofdstuk: 3,
    titel: 'Opname na overbrugging — variant einddatum leveringperiode',
    // Bron: §2-rij 03B-2 (4LG, Berkenbos, "einde MPT via einddatum
    // leveringperiode"). Variant op 03B-1: einde MPT via einddatum LP
    // i.p.v. via de bemiddelingspecificatie.
    omschrijving:
      'Variant op casus 03B-1 (4LG) bij Berkenbos: het einde van de MPT-overbrugging ' +
      'wordt geregistreerd via de einddatum van de Leveringperiode in plaats van via ' +
      'het einden van de bemiddelingspecificatie.',
    clientNr: 4,
    aanbieders: ['Berkenbos'],
    reisType: null,
  },
  // ── Casuslijn 04 ─────────────────────────────────────────────────
  {
    code: '04A',
    casuslijn: '04',
    hoofdstuk: 1,
    titel: 'Wacht opname + overbrugging elders',
    // Bron: §2-rij 04A (3VG/804, Duinzicht + De Zorghoeve,
    // "overbrugging bij andere aanbieder").
    omschrijving:
      'Wacht op opname met overbrugging bij een andere aanbieder (3VG): Duinzicht is ' +
      'de voorkeuraanbieder voor opname; De Zorghoeve overbrugt in de tussentijd met ' +
      'MPT-zorg.',
    clientNr: 5,
    aanbieders: ['Duinzicht', 'De Zorghoeve'],
    reisType: null,
  },
  {
    code: '04B',
    casuslijn: '04',
    hoofdstuk: 2,
    titel: 'Opname + voortzetten dagbesteding',
    // Bron: §2-rij 04B (3VG, Duinzicht + De Zorghoeve, "herverdeling
    // 76/24, 4 BS'en"). Vervolgcasus.
    omschrijving:
      'Vervolg op casus 04A (3VG): de opname bij Duinzicht (76%) start en de ' +
      'dagbesteding bij De Zorghoeve (24%) wordt voortgezet. De herverdeling wordt ' +
      'als vier bemiddelingspecificaties geregistreerd.',
    clientNr: 5,
    aanbieders: ['Duinzicht', 'De Zorghoeve'],
    reisType: null,
  },
  // ── Casuslijn 5 ──────────────────────────────────────────────────
  {
    code: '5A',
    casuslijn: '5',
    hoofdstuk: 1,
    titel: 'Overbrugging MPT, zelfde aanbieder',
    // Bron: §2-rij 5A (5VG/808, De Sprong, "voorkeur = overbrugger").
    omschrijving:
      'Overbrugging MPT bij de voorkeuraanbieder (5VG): De Sprong overbrugt zelf met ' +
      'MPT tot de opname mogelijk is; de aanbieder van de overbrugging is dezelfde als ' +
      'die van de opname.',
    clientNr: 6,
    aanbieders: ['De Sprong'],
    reisType: null,
  },
  {
    code: '5B',
    casuslijn: '5',
    hoofdstuk: 2,
    titel: 'Overbrugging VPT, zelfde aanbieder',
    // Bron: §2-rij 5B (5VG, De Sprong, "VPT i.p.v. MPT").
    omschrijving:
      'Variant op casus 5A (5VG): De Sprong overbrugt met VPT (leveringsvorm 5) in ' +
      'plaats van MPT (leveringsvorm 7). Bij VPT geldt volgens BRG0036 dossierhouder ' +
      'als regierol.',
    clientNr: 6,
    aanbieders: ['De Sprong'],
    reisType: null,
  },
  // ── Casuslijn 6 ──────────────────────────────────────────────────
  {
    code: '6A',
    casuslijn: '6',
    hoofdstuk: 1,
    titel: 'Overbrugging opname elders',
    // Bron: §2-rij 6A (6VV/755, Zonzicht + Veldzicht, "uitstel Wacht op
    // voorkeur / Specifieke locatie").
    omschrijving:
      'Wacht op opname met overbrugging bij een andere aanbieder (6VV): Zonzicht is ' +
      'de voorkeuraanbieder voor opname; Veldzicht overbrugt met MPT. De ' +
      'Uitstelperiode geeft leveringsstatus "Wacht op voorkeur" (COD167 waarde 2).',
    clientNr: 7,
    aanbieders: ['Zonzicht', 'Veldzicht'],
    reisType: null,
  },
  {
    code: '6B-1',
    casuslijn: '6',
    hoofdstuk: 2,
    titel: 'Opname na overbrugging (intrekking BS)',
    // Bron: §2-rij 6B-1 (6VV, Zonzicht + Veldzicht,
    // "redenIntrekking Overplaatsing (4)").
    omschrijving:
      'Vervolg op casus 6A (6VV): de opname bij Zonzicht start en de overbrugging bij ' +
      'Veldzicht wordt ingetrokken met redenIntrekking Overplaatsing (COD172 waarde 4).',
    clientNr: 7,
    aanbieders: ['Zonzicht', 'Veldzicht'],
    reisType: null,
  },
  {
    code: '6B-2',
    casuslijn: '6',
    hoofdstuk: 3,
    titel: 'Opname na overbrugging — variant einddatum leveringperiode',
    // Bron: §2-rij 6B-2 (6VV, Zonzicht + Veldzicht, "einde via einddatum
    // leveringperiode").
    omschrijving:
      'Variant op casus 6B-1 (6VV): het einde van de overbrugging bij Veldzicht wordt ' +
      'geregistreerd via de einddatum van de Leveringperiode in plaats van via een ' +
      'redenIntrekking op de bemiddelingspecificatie.',
    clientNr: 7,
    aanbieders: ['Zonzicht', 'Veldzicht'],
    reisType: null,
  },
  // ── Casuslijn 07 ─────────────────────────────────────────────────
  {
    code: '07',
    casuslijn: '07',
    hoofdstuk: 1,
    titel: 'Leveringsvorm-wijziging naar VPT',
    // Bron: reis-definitie.js REIZEN.F casusOmschrijving (letterlijk).
    // §4-correctie: MAG NIET "sectorvreemd" bevatten.
    omschrijving:
      'Leveringsvorm-wijziging naar VPT (6VV) bij De Boomgaard: de bestaande ' +
      'Verblijf-Leveringperiode wordt beëindigd, gevolgd door een nieuwe VPT- ' +
      'toewijzing. Het Verzoek heeft leveringsvorm 5 (VPT); daarna volgt de ' +
      'gewijzigde Leveringperiode.',
    clientNr: 8,
    aanbieders: ['De Boomgaard'],
    reisType: 'F',
  },
  // ── Casuslijn 08 ─────────────────────────────────────────────────
  {
    code: '08',
    casuslijn: '08',
    hoofdstuk: 1,
    titel: 'MPT binnen budget, 1 aanbieder',
    // Bron: reis-definitie.js REIZEN.D casusOmschrijving (letterlijk).
    omschrijving:
      'MPT binnen budget bij één aanbieder (4VV): De Fruitmand ontvangt de ' +
      'toewijzing en registreert direct de start van de MPT-Leveringperiode. ' +
      'Geen Verzoek, geen extra aanbieder.',
    clientNr: 9,
    aanbieders: ['De Fruitmand'],
    reisType: 'D',
  },
  // ── Casuslijn 09 ─────────────────────────────────────────────────
  {
    code: '09',
    casuslijn: '09',
    hoofdstuk: 1,
    titel: 'MPT extra budget (toeslag 120%)',
    // Bron: reis-definitie.js REIZEN.E casusOmschrijving (letterlijk).
    omschrijving:
      'MPT met extra budget (4LG) bij De Kersentuin: op het Verzoek staat ' +
      'doelmatig=Nee met toeslagreden 11 (non-invasieve beademing, COD1010). ' +
      'De leverancier is zelf de enige VerzoekAanbieder — dus geen ' +
      'VerzoekAanbieder-notificatie naar een tweede partij.',
    clientNr: 10,
    aanbieders: ['De Kersentuin'],
    reisType: 'E',
  },
  // ── Casuslijn 10 ─────────────────────────────────────────────────
  {
    code: '10A',
    casuslijn: '10',
    hoofdstuk: 1,
    titel: 'MPT 2 aanbieders 80/20',
    // Bron: §2-rij 10A (4LVG/783, De Appelboom + Het Klokhuis,
    // "indicatie met einddatum, Jeugdwet→Wlz").
    omschrijving:
      'MPT verdeeld over twee aanbieders (4LVG): De Appelboom levert 80% en Het ' +
      'Klokhuis 20%. De indicatie is afgegeven met einddatum in het kader van een ' +
      'Jeugdwet-naar-Wlz-overgang.',
    clientNr: 11,
    aanbieders: ['De Appelboom', 'Het Klokhuis'],
    reisType: null,
  },
  {
    code: '10B',
    casuslijn: '10',
    hoofdstuk: 2,
    titel: 'Nieuwe verdeling 60/40',
    // Bron: §2-rij 10B (4LVG, De Appelboom + Het Klokhuis,
    // "herverdeling zonder nieuw CA317").
    omschrijving:
      'Vervolg op casus 10A (4LVG): de verdeling tussen De Appelboom en Het Klokhuis ' +
      'wordt herzien naar 60/40 zonder dat er een nieuwe indicatie (CA317-aanlevering) ' +
      'nodig is.',
    clientNr: 11,
    aanbieders: ['De Appelboom', 'Het Klokhuis'],
    reisType: null,
  },
  // ── Casuslijn 11 ─────────────────────────────────────────────────
  {
    code: '11',
    casuslijn: '11',
    hoofdstuk: 1,
    titel: 'MPT extra budget + extra aanbieders',
    // Bron: §2-rij 11 (6VV/755, Boshoek + Heidehof + De Oase,
    // "40/70/20=130%, regiewissel, meerzorg").
    omschrijving:
      'MPT met extra budget over drie aanbieders (6VV): Boshoek 40%, Heidehof 70% en ' +
      'De Oase 20% — samen 130% (extra budget). De casus omvat een wissel van de ' +
      'regierol en een meerzorg-registratie.',
    clientNr: 12,
    aanbieders: ['Boshoek', 'Heidehof', 'De Oase'],
    reisType: null,
  },
  // ── Casuslijn 12 ─────────────────────────────────────────────────
  {
    code: '12',
    casuslijn: '12',
    hoofdstuk: 1,
    titel: 'MPT 100→175% (PTZ)',
    // Bron: §2-rij 12 (6VV, Huize Polderzicht, "toeslag Palliatief
    // Terminale Zorg"). Toeslagreden COD1010 waarde 2 (§4-tabel).
    omschrijving:
      'MPT-budgetverhoging van 100% naar 175% (6VV) bij Huize Polderzicht: ' +
      'toeslagreden Palliatief Terminale Zorg (COD1010 waarde 2), met doelmatig=Nee ' +
      'op het Verzoek.',
    clientNr: 13,
    aanbieders: ['Huize Polderzicht'],
    reisType: null,
  },
  // ── Casuslijn 13 ─────────────────────────────────────────────────
  {
    code: '13A',
    casuslijn: '13',
    hoofdstuk: 1,
    titel: 'MPT, 1 aanbieder',
    // Bron: §2-rij 13A (6VV, De Fruitmand, "basis MPT").
    omschrijving:
      'Basis MPT bij één aanbieder (6VV): De Fruitmand levert de MPT-Leveringperiode ' +
      'zonder extra budget of verdeling. Startpunt van de 13-serie.',
    clientNr: 14,
    aanbieders: ['De Fruitmand'],
    reisType: null,
  },
  {
    code: '13B',
    casuslijn: '13',
    hoofdstuk: 2,
    titel: 'MPT 100→110% (non-invasieve beademing)',
    // Bron: §2-rij 13B (6VV, De Fruitmand, "budgetverhoging" met
    // toeslag non-inv. beademing, COD1010 waarde 11 uit §4-tabel).
    omschrijving:
      'Vervolg op casus 13A (6VV): het MPT-budget bij De Fruitmand wordt verhoogd ' +
      'van 100% naar 110% met toeslagreden non-invasieve beademing (COD1010 waarde ' +
      '11).',
    clientNr: 14,
    aanbieders: ['De Fruitmand'],
    reisType: null,
  },
  {
    code: '13C',
    casuslijn: '13',
    hoofdstuk: 3,
    titel: 'MPT 2 aanbieders 80+30',
    // Bron: §2-rij 13C (6VV, De Fruitmand + De Kersentuin,
    // "verdeling 110%").
    omschrijving:
      'Vervolg op casus 13B (6VV): de MPT wordt over twee aanbieders verdeeld — ' +
      'De Fruitmand 80% en De Kersentuin 30% (samen 110%, extra budget behouden).',
    clientNr: 14,
    aanbieders: ['De Fruitmand', 'De Kersentuin'],
    reisType: null,
  },
  {
    code: '13D-1',
    casuslijn: '13',
    hoofdstuk: 4,
    titel: 'MPT→VPT, directe start',
    // Bron: §2-rij 13D-1 (6VV, 2 aanbieders, "VPT, dossierhouder-
    // overgang"). Twee aanbieders verondersteld: De Fruitmand en
    // De Kersentuin (voortzetting van 13C-verdeling); §2 identificeert
    // de aanbieders niet expliciet voor 13D-1/2.
    omschrijving:
      'Vervolg op casus 13C (6VV): omzetting van MPT naar VPT met directe ingangsdatum ' +
      'bij De Fruitmand en De Kersentuin. De regierol gaat over naar de dossierhouder ' +
      'conform BRG0036.',
    clientNr: 14,
    aanbieders: ['De Fruitmand', 'De Kersentuin'],
    reisType: null,
  },
  {
    code: '13D-2',
    casuslijn: '13',
    hoofdstuk: 5,
    titel: 'MPT→VPT, latere start',
    // Bron: §2-rij 13D-2 (6VV, 2 aanbieders, "toekomstige ingangsdatum").
    // Aanbieders identiek aan 13D-1 verondersteld (§2 identificeert ze
    // niet expliciet).
    omschrijving:
      'Variant op casus 13D-1 (6VV): omzetting van MPT naar VPT bij De Fruitmand en ' +
      'De Kersentuin met een toekomstige ingangsdatum in plaats van directe start.',
    clientNr: 14,
    aanbieders: ['De Fruitmand', 'De Kersentuin'],
    reisType: null,
  },
  // ── Casuslijn 14 ─────────────────────────────────────────────────
  {
    code: '14',
    casuslijn: '14',
    hoofdstuk: 1,
    titel: 'MPT + PGB-combinatie 65/35',
    // Bron: §2-rij 14 (5VG/808, De Appelboom, "PGB-deel"). §4-correctie:
    // gemodelleerd als twee bemiddelingspecificaties (MPT 7 + PGB 2).
    omschrijving:
      'MPT gecombineerd met een PGB-deel (5VG) bij De Appelboom: 65% wordt geleverd ' +
      'als MPT (leveringsvorm 7) en 35% als PGB (leveringsvorm 2) via twee ' +
      'bemiddelingspecificaties.',
    clientNr: 15,
    aanbieders: ['De Appelboom'],
    reisType: null,
  },
  // ── Casuslijn 15 ─────────────────────────────────────────────────
  {
    code: '15A',
    casuslijn: '15',
    hoofdstuk: 1,
    titel: 'Opnamewens met MPT-overbrugging elders',
    // Bron: reis-definitie.js REIZEN.G casusOmschrijving (letterlijk).
    omschrijving:
      'Opnamewens met MPT-overbrugging elders (4LG): bronhouder Dennenrust ' +
      'registreert namens de cliënt een Verzoek en meldt De Zorghoeve aan als ' +
      'tweede VerzoekAanbieder (21%, MPT-overbrugging). Daarna volgen een ' +
      'Uitstelperiode en de start van de MPT-Leveringperiode bij De Zorghoeve.',
    clientNr: 16,
    aanbieders: ['Dennenrust', 'De Zorghoeve'],
    reisType: 'G',
  },
  {
    code: '15B',
    casuslijn: '15',
    hoofdstuk: 2,
    titel: 'Opname + einde overbrugging + dagbesteding',
    // Bron: §2-rij 15B (4LG, Dennenrust + De Zorghoeve,
    // "79/21, overbrugging vervalt").
    omschrijving:
      'Vervolg op casus 15A (4LG): de opname bij Dennenrust (79%) start, de ' +
      'MPT-overbrugging bij De Zorghoeve vervalt en dagbesteding (21%) wordt ' +
      'toegevoegd. Nieuwe bemiddelingspecificaties herverdelen de toewijzing.',
    clientNr: 16,
    aanbieders: ['Dennenrust', 'De Zorghoeve'],
    reisType: null,
  },
  // ── Casuslijn 16 ─────────────────────────────────────────────────
  {
    code: '16H',
    casuslijn: '16',
    hoofdstuk: 1,
    titel: 'Afstel',
    // Bron: reis-definitie.js REIZEN.H casusOmschrijving (letterlijk).
    omschrijving:
      'Afstel bij Berkenbos zonder voorafgaande Leveringperiode: na ontvangst ' +
      'van de toewijzing wordt direct een Afstel geregistreerd met reden 12 ' +
      '(cliënt wil de zorg of ondersteuning niet, COD1007). Geen overdracht ' +
      'naar een andere aanbieder (reden ≠ 21, dus aanbiederBestemming leeg).',
    clientNr: 17,
    aanbieders: ['Berkenbos'],
    reisType: 'H',
  },
  // ── Casuslijn 17 ─────────────────────────────────────────────────
  {
    code: '17I',
    casuslijn: '17',
    hoofdstuk: 1,
    titel: 'Deeltijdverblijf (DTV)',
    // Bron: reis-definitie.js REIZEN.I casusOmschrijving (letterlijk).
    omschrijving:
      'Deeltijdverblijf (DTV, leveringsvorm 8) bij De Molen: één aanbieder, ' +
      'één start van de DTV-Leveringperiode. Het Verzoek draagt DTV-specifieke ' +
      'velden (volume, eenheid, frequentie).',
    clientNr: 18,
    aanbieders: ['De Molen'],
    reisType: 'I',
  },
];

// ── Drift-guards (module-load) ────────────────────────────────────────
// Vroege detectie: als CASUS_LIJST of CASUS_CLIENT verandert zonder deze
// module bij te werken, mislukt de load direct met een leesbare fout.
// De unit-tests (casuistiek.test.js AC-D1) verifiëren dezelfde invarianten
// op assertion-niveau; deze guards zijn een tweede vangnet en helpen bij
// misconfiguratie in andere consumers (bv. voorbeelddata-pagina).

if (CASUISTIEK.length !== CASUS_LIJST.length) {
  throw new Error(
    `casuistiek.js: aantal entries (${CASUISTIEK.length}) wijkt af van ` +
    `CASUS_LIJST (${CASUS_LIJST.length}). ITEM-0149 AC-A2 vereist gelijkheid.`
  );
}

// ── Lookup-index (code → entry) ───────────────────────────────────────
const _INDEX = new Map();
for (let i = 0; i < CASUISTIEK.length; i++) {
  const entry = CASUISTIEK[i];
  const verwacht = CASUS_LIJST[i];
  if (entry.code !== verwacht) {
    throw new Error(
      `casuistiek.js: entry ${i} heeft code '${entry.code}', ` +
      `CASUS_LIJST verwacht '${verwacht}'. AC-A2 volgorde-invariant geschonden.`
    );
  }
  if (_INDEX.has(entry.code)) {
    throw new Error(`casuistiek.js: dubbele code '${entry.code}'`);
  }
  _INDEX.set(entry.code, entry);
}

/**
 * Retourneer de casuïstiek-entry voor de gegeven casus-code, of `null`
 * wanneer de code onbekend is (defensief — geen exception zodat consumers
 * niet hoeven te try/catch'en).
 *
 * @param {string} code — casus-code zoals in CASUS_LIJST ('01A', '03B-1', ...)
 * @returns {object|null} entry uit CASUISTIEK, of null als onbekend
 */
function getCasus(code) {
  if (typeof code !== 'string') return null;
  return _INDEX.get(code) || null;
}

// ── Aanvullende drift-guards (AC-A1 velden + AC-A4 verboden woorden) ──
// Deze guards zijn vroege detectie voor developers die de CASUISTIEK-
// array uitbreiden of aanpassen zonder de tests te draaien. Ze doen
// exact wat de unit-tests ook doen; drift wordt hier op load-time
// gemeld i.p.v. pas bij `npm test`.

const _VERBODEN_WOORDEN = ['todo', 'placeholder', 'concept'];

for (const entry of CASUISTIEK) {
  // AC-A4 (case-insensitief zoals QA-refinement 2 dev-aanwijzing).
  const lc = entry.omschrijving.toLowerCase();
  for (const woord of _VERBODEN_WOORDEN) {
    if (lc.includes(woord)) {
      throw new Error(
        `casuistiek.js: entry '${entry.code}' bevat verboden woord ` +
        `'${woord}' in omschrijving (AC-A4). Kies een andere formulering.`
      );
    }
  }
  // AC-A1: clientNr in 1–18 en consistent met CASUS_CLIENT.
  if (!Number.isInteger(entry.clientNr) || entry.clientNr < 1 || entry.clientNr > 18) {
    throw new Error(
      `casuistiek.js: entry '${entry.code}' heeft clientNr=${entry.clientNr} ` +
      `buiten bereik 1–18 (AC-A1).`
    );
  }
  const verwachtNr = CASUS_CLIENT[entry.code];
  if (verwachtNr != null && entry.clientNr !== verwachtNr) {
    throw new Error(
      `casuistiek.js: entry '${entry.code}' heeft clientNr=${entry.clientNr} ` +
      `terwijl CASUS_CLIENT ${verwachtNr} verwacht (AC-A1 consistentie).`
    );
  }
  if (!CLIENT_INDEX[entry.clientNr]) {
    throw new Error(
      `casuistiek.js: entry '${entry.code}' clientNr ${entry.clientNr} ` +
      `bestaat niet in CLIENT_INDEX.`
    );
  }
  // AC-A1: aanbieders elk in AANBIEDERS.
  for (const aanb of entry.aanbieders) {
    const rec = AANBIEDERS.find((a) => a.naam === aanb);
    if (!rec) {
      throw new Error(
        `casuistiek.js: entry '${entry.code}' aanbieder '${aanb}' ` +
        `komt niet voor in AANBIEDERS (AC-A1).`
      );
    }
  }
}

// AC-A5: reisType-invariant: exact 9 niet-null, geen duplicaten.
{
  const reisTypen = CASUISTIEK.map((e) => e.reisType).filter((r) => r !== null);
  if (reisTypen.length !== 9) {
    throw new Error(
      `casuistiek.js: verwacht 9 reisType-invullingen (AC-A5), ` +
      `gevonden ${reisTypen.length}.`
    );
  }
  const uniek = new Set(reisTypen);
  if (uniek.size !== 9) {
    throw new Error(`casuistiek.js: reisType-duplicaten gedetecteerd (AC-A5).`);
  }
}

/**
 * ITEM-0153 fase C AC-C1/C2 — retourneert alle casussen van dezelfde
 * casuslijn in hoofdstuk-volgorde. Lege array bij onbekende casuslijn.
 *
 * @param {string} casuslijn — bijv. '03' of '13'
 * @returns {object[]} entries uit CASUISTIEK
 */
function getCasuslijn(casuslijn) {
  if (typeof casuslijn !== 'string' || casuslijn === '') return [];
  return CASUISTIEK
    .filter((c) => c.casuslijn === casuslijn)
    .slice()
    .sort((a, b) => (a.hoofdstuk || 0) - (b.hoofdstuk || 0));
}

/**
 * ITEM-0153 fase C AC-C2 — retourneert de code van de volgende casus in
 * dezelfde casuslijn, of null wanneer er geen volgende casus is.
 * Gebruikt hoofdstuk-volgorde binnen de casuslijn.
 *
 * @param {string} code — bijv. '03A'
 * @returns {string|null} code van de volgende casus, of null
 */
function getVolgendeCasusInLijn(code) {
  const casus = getCasus(code);
  if (!casus) return null;
  const lijn = getCasuslijn(casus.casuslijn);
  const idx = lijn.findIndex((c) => c.code === code);
  if (idx < 0 || idx >= lijn.length - 1) return null;
  return lijn[idx + 1].code;
}

/**
 * ITEM-0153 fase C AC-C2 — retourneert het aantal casussen (hoofdstukken)
 * in de casuslijn van de gegeven casus-code.
 *
 * @param {string} code
 * @returns {number}
 */
function getTotaalHoofdstukken(code) {
  const casus = getCasus(code);
  if (!casus) return 0;
  return getCasuslijn(casus.casuslijn).length;
}

module.exports = {
  CASUISTIEK,
  getCasus,
  // ITEM-0153 fase C — casuslijn-helpers voor de reisstap-UI.
  getCasuslijn,
  getVolgendeCasusInLijn,
  getTotaalHoofdstukken,
};
