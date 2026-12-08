// ═══════════════════════════════════════════════════════════════════
// fixtures-spec-conformance.known-failures.js — ITEM-0143
// ───────────────────────────────────────────────────────────────────
// Bevindingen-lijst voor de spec-conformance-guard. Elke entry is een
// bekende, geaccepteerde overtreding van een kruisveld-regel. De lijst
// mag uitsluitend KRIMPEN: een nieuwe overtreding wordt hard rood; een
// gefixte bevinding die nog op de lijst staat maakt de meta-test rood
// met de melding 'KF <id> is OPGELOST'.
//
// De remediatie-tickets (ITEM-0144 en ITEM-0145) verwijderen entries één
// voor één tot de lijst leeg is; op dat moment is de guard volledig groen.
//
// ID-format: `<REGELCODE>-<record-uuid>[-<veldnaam>]`.
//   • `<record-uuid>` = deterministische UUID uit registry.uuid()
//     (uitstelperiodeID, verzoekID, bemiddelingspecificatieID, ...).
//     Array-positie is NOOIT onderdeel van een ID: een fixture-mutatie
//     mag een ID nooit naar een ander record doen wijzen.
//   • Uitzondering: GGR0001 (BSN 11-proef) → `GGR0001-<bsn>`.
//   • Uitzondering: FK-orphan → `FK-<KIND>-<childID>` (kind-record is
//     het orphan-record; parent bestaat niet).
//
// Bron: docs/testdata/spec-audit-fixtures-2026-07-15.md (audit-run
// 2026-07-15, alle regel-MDs gelezen) — plus de programmatische
// herverificatie in ITEM-0143 (dev-run 2026-07-15). Het exacte aantal
// entries kan afwijken van de audit-tally; afwijkingen zijn
// gedocumenteerd in sectie 5 van ITEM-0143.
//
// LRG0002-overlap-anker: bij twee overlappende periodes op één Levering
// is het anker (voor de KF-ID) de UUID van de LATER-STARTENDE periode
// (de 'volgende' in de spec-taal van LRG0002: 'iedere volgende
// Leveringperiode'). Zo blijft het ID stabiel wanneer ITEM-0144 de
// eerdere periode ongewijzigd laat en de latere verwijdert.
// ═══════════════════════════════════════════════════════════════════

module.exports = [
  // ── Fase 5a: LRG0013 / LRG0014 / LRG0024 ─────────────────────────────

  // LRG0014 — ITEM-0144 fase B: opgelost. Casus 03A/04A/5A/5B/15A hebben
  // nu classificatie '13' (Specifieke locatie/woonwens) bij status '2',
  // conform LRG0014 Dan-tabel. LRG0013-omgekeerde-richting-controle is
  // integraal geverifieerd tijdens fase B.

  // LRG0024 — ITEM-0144 fase B: opgelost. Regiehouder 13D-2 geharmoniseerd
  // op ingangsdatum 2026-08-01 (verzoekdatum), zodat de RH geldig is op de
  // verzoekdatum. Zie br.js casus 13D-2.

  // ── Fase 5b: biconditionelen + FK-integriteit ────────────────────────

  // LRG0032 / LRG0035 / LRG0037 — ITEM-0144 fase A: opgelost.
  // Casus 17I Verzoek heeft nu eenheid '14' + volume '4.0' + frequentie 'P1W'
  // (LRG0030-0034 cascade); vijf lv=4/5-Verzoeken (02/04A/07/13D-1/13D-2)
  // hebben doelmatig/verantwoord op null.

  // BRG0031 — ITEM-0144 fase C: opgelost. Casus 17I BS heeft nu etmalen=3
  // (drie DTV-etmalen per week, consistent met LR-Verzoek volume/eenheid).

  // GGR0003 — ITEM-0144 fase C: opgelost. Alle BR-Clients hebben taal=null
  // omdat communicatievorm ook null is (GGR0003 biconditioneel: taal
  // gevuld ⟺ communicatievorm='1').

  // FK-orphans (UP + Verzoek → Levering) — ITEM-0144 fase B: opgelost.
  // Zes voorkeur-BS-Levering-records aangemaakt voor 03A/04A/5A/5B/6A/15A
  // (deterministische UUIDs die de UP's en 04A/15A-Verzoeken al referenden).
  // Deze Leveringen dragen geen Leveringperiode (cliënt wacht nog).

  // ── Fase 5c: datum-invarianten + BRG0051-schaal + BSN 11-proef ───────

  // LRG0003 — ITEM-0144 fase B: opgelost. LP 13D-2 ingangsdatum
  // geharmoniseerd op 2026-08-01 (gelijk aan vaststellingMoment). Zie
  // lr.js casus 13D-2.

  // LRG0001 — ITEM-0144 fase A: opgelost. Casus 04B LP2 (De Zorghoeve)
  // heeft ingangsdatum 2026-08-15 gelijk aan BS.toewijzingIngangsdatum.

  // LRG0002: overlap-scan per Levering. Anker = later-startende periode
  // (spec: 'iedere volgende Leveringperiode').
  // LRG0002 01A — ITEM-0144 fase B: opgelost. LP1 einddatum 2026-06-09
  // + beeindigingReden '19'; LP2 start aansluitend op 2026-06-10.

  // LRG0002 16H — ITEM-0144 fase B (Optie A): opgelost. Beide 16H-LPs
  // verwijderd; Type H reis is nu S1→S9-AFSTEL (geen LP-tussenstap).

  // BRG0051 — ITEM-0144 fase C: opgelost. Alle BS.percentage- en
  // pgbPercentage-waarden zijn ×100 conform LDT_Percentage/BRG0051
  // (honderdste procenten). Consumer-scan uitgevoerd: voorbeelddata.js
  // display via formatPercentage-helper; fixtures.test.js en
  // mock-graphql.test.js pgbPercentage-asserts bijgewerkt naar 3500.

  // ── Fase 5d: cross-register-joins ────────────────────────────────────

  // LRG0004 + LRG0021 — ITEM-0144 fase B: opgelost. Casus 15B heeft nu een
  // eigen Verblijf-BS (seq=2, lv='4', opname='1') waaraan de 15B-Levering
  // via bsSeq:2 wijst. Sleuteldatum + Behandelingperiode zijn nu spec-
  // conform gekoppeld aan een Verblijf-BS.

  // BRG0019 — ITEM-0144 fase C: opgelost. Zeven Bemiddelingen
  // (03A, 03B-1, 03B-2, 10A, 10B, 16H, 17I) hebben
  // verantwoordelijkheidIngangsdatum nu gelijk aan de afgiftedatum
  // van de gekoppelde WlzIndicatie (ir.js).

  // BRG0021 — ITEM-0144 fase C: opgelost. Bemiddelingen 10A/10B hebben
  // verantwoordelijkheidEinddatum 2029-04-30 (= WlzIndicatie.einddatum
  // van de herindicatie).

  // BRG0036 — ITEM-0144 fase C: opgelost. Casus 6B-1 en 6B-2 hebben nu
  // een aanvullende Regiehouder(regierol=2) instelling=Veldzicht die de
  // BS-periode 2026-05-20..2026-07-10 dekt.

  // BRG0040 — ITEM-0144 fase C: opgelost. De zes MPT-BS'en (03A BS2,
  // 03B-1, 03B-2, 5A BS2, 15A BS2, 15B) hebben nu elk een aanvullende
  // Regiehouder(regierol=1, Coordinator zorg thuis) die de BS-periode
  // dekt (BRG0040 biconditioneel: lv='7' ⟺ regierol=1-dekking).

  // GGR0001: 11-proef op registry-BSN's. 17 van 18 BSN's falen.
  ...[
    '999922010','999922011','999922012','999922013',
    '999922015','999922016','999922017','999922018',
    '999922019','999922020','999922050','999922060',
    '999911020','999922070','999922021','999922022','999922023',
  ].map(bsn => ({
    id: `GGR0001-${bsn}`,
    regel: 'GGR0001',
    beschrijving: `BSN ${bsn} faalt de 11-proef (gewogen som mod 11 ≠ 0)`,
  })),
];
