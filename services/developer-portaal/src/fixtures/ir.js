// ═══════════════════════════════════════════════════════════════════
// fixtures/ir.js — Indicatieregister-records per casus
// ───────────────────────────────────────────────────────────────────
// Levert een array van WlzIndicatie-records, elk met genest
// `grondslag` en `geindiceerdZorgzwaartepakket` per casus die IR raakt
// (zie master-index in docs/testdata/casuistiek-analyse.md §2). Elk
// record draagt een `casus`-tag zodat filtering per casuscode altijd
// werkt.
//
// Codelijstwaarden verifieerd tegen iwlz-specs/:
//   COD163 (zzpCode), COD736 (grondslag), COD999 (voorkeurClient),
//   COD998 (financiering — hier "1" = Wlz).
//
// §4-correcties uit casuistiek-analyse.md verwerkt:
//   • Casus 14: `voorkeurClient=6` (Combinatie PGB/MPT) blijft — bevestigd
//     geldig via COD999.
//   • Casus 15A: grondslag "01" (somatisch), zoals bron-tabel registreert
//     (context noemde afwijkende grondslag; conform besluit "neem
//     geregistreerde waarde").
//   • Casus 03A: datum-reeks doorlopend met 03B-1 (ingangsdatum
//     03-08-2026).
//   • Casus 01B (ZZP0/999): GEEN Grondslag-record (IRG0026).
// ═══════════════════════════════════════════════════════════════════

const {
  uuid,
  clientVoorCasus,
} = require('./registry');

// Hulpje: bouw een WlzIndicatie-record met defaults en optionele
// overrides. Alle records krijgen `besluitnummer: 1` en
// `financiering: "1"` (Wlz), tenzij expliciet overschreven.
function ind({ casus, afgiftedatum, ingangsdatum, einddatum = null, grondslagen = [], zzp, meerzorg = null }) {
  const client = clientVoorCasus(casus);
  return {
    casus,
    wlzindicatieID: uuid('WlzIndicatie', casus),
    bsn: client.bsn,
    besluitnummer: 1,
    soortWlzindicatie: '1',                // COD169: 1 = Regulier
    afgiftedatum,
    ingangsdatum,
    einddatum,
    meerzorg,
    initieelVerantwoordelijkZorgkantoor: client.uzovi,
    vervaldatum: null,
    grondslag: grondslagen.map((g, i) => ({
      grondslagID: uuid('Grondslag', casus, i + 1),
      grondslag: g,
      volgorde: i + 1,
    })),
    geindiceerdZorgzwaartepakket: [{
      geindiceerdZorgzwaartepakketID: uuid('GeindiceerdZorgzwaartepakket', casus),
      zzpCode: zzp.code,
      ingangsdatum,
      einddatum: zzp.einddatum || null,
      voorkeurClient: zzp.voorkeurClient || null,
      instellingVoorkeur: zzp.instellingVoorkeur || null,
      financiering: '1',   // COD998: 1 = Wlz (RS008: max. 1 positie)
      commentaar: null,
    }],
    clientID: client.clientID,
    _client: client,   // interne hint voor Client-resolver; niet in SDL
  };
}

// ── Alle IR-records ────────────────────────────────────────────────
// Alleen casus die IR raken (kolom "Registers" in master-index).
// Vervolgcasus zonder IR (03B-1, 03B-2, 04B, 6B-1, 6B-2, 10B, 12, 13B,
// 13C, 15B) staan hier NIET.
const records = [
  // Casus 01A — 5VV Verblijf
  ind({
    casus: '01A',
    afgiftedatum: '2026-05-07',
    ingangsdatum: '2026-05-07',
    grondslagen: ['02'],                    // Psychogeriatrische ziekte/aandoening
    zzp: { code: '754', voorkeurClient: '4', instellingVoorkeur: '09090001' }, // 5VV, Verblijf, Dennenrust
  }),

  // Casus 01B — ZZP0 (Partnerverblijf), GEEN grondslag (IRG0026)
  ind({
    casus: '01B',
    afgiftedatum: '2026-08-06',
    ingangsdatum: '2026-08-06',
    grondslagen: [],
    zzp: { code: '999', voorkeurClient: '4', instellingVoorkeur: '09090001' },
  }),

  // Casus 02 — 6VG, twee grondslagen
  ind({
    casus: '02',
    afgiftedatum: '2026-05-17',
    ingangsdatum: '2026-05-17',
    grondslagen: ['05', '03'],              // Verstandelijk (functiestoornis) + Psychiatrisch
    zzp: { code: '810', voorkeurClient: '4', instellingVoorkeur: '09090002' }, // 6VG, De Molen
  }),

  // Casus 03A — 4LG, overbrugging MPT thuis (Berkenbos)
  // Datum-reeks aangepast conform §4: 03B-1 is intern consistent
  // (toewijzing 03-08-2026, einddatum 02-08-2027). 03A gebruikt dezelfde
  // reeks voor consistentie.
  ind({
    casus: '03A',
    afgiftedatum: '2026-07-30',
    ingangsdatum: '2026-08-03',
    grondslagen: ['04'],                    // Lichamelijke handicap (functiestoornis)
    zzp: { code: '826', voorkeurClient: '4', instellingVoorkeur: '09090004' }, // 4LG, Berkenbos
  }),

  // Casus 04A — 3VG, wachten opname (Duinzicht) + dagbesteding elders
  ind({
    casus: '04A',
    afgiftedatum: '2026-06-01',
    ingangsdatum: '2026-06-01',
    grondslagen: ['05'],                    // Verstandelijke handicap (functiestoornis)
    zzp: { code: '804', voorkeurClient: '4', instellingVoorkeur: '09090005' }, // 3VG, Duinzicht
  }),

  // Casus 5A — 5VG, overbrugging MPT bij zelfde aanbieder (De Sprong)
  ind({
    casus: '5A',
    afgiftedatum: '2026-04-10',
    ingangsdatum: '2026-04-10',
    grondslagen: ['05'],
    zzp: { code: '808', voorkeurClient: '4', instellingVoorkeur: '09090007' }, // 5VG, De Sprong
  }),

  // Casus 5B heeft géén eigen WlzIndicatie: dezelfde indicatie als 5A
  // (de VPT-overbrugging is een vervolg-bemiddeling onder hetzelfde
  // CIZ-besluit; br.js irCasusVoor verwijst '5B' naar '5A').

  // Casus 6A — 6VV, overbrugging opname bij andere aanbieder (Veldzicht)
  ind({
    casus: '6A',
    afgiftedatum: '2026-05-20',
    ingangsdatum: '2026-05-20',
    grondslagen: ['02'],                    // Psychogeriatrisch
    zzp: { code: '755', voorkeurClient: '4', instellingVoorkeur: '09090008' }, // 6VV, Zonzicht = voorkeur
  }),

  // Casus 07 — 5LG (Verblijf), later omgezet naar 6VV VPT
  ind({
    casus: '07',
    afgiftedatum: '2026-06-09',
    ingangsdatum: '2026-06-09',
    grondslagen: ['04'],                    // Lichamelijke handicap (functiestoornis)
    zzp: { code: '828', voorkeurClient: '4', instellingVoorkeur: '09090010' }, // 5LG, De Boomgaard
  }),

  // Casus 08 — 4VV MPT
  ind({
    casus: '08',
    afgiftedatum: '2026-04-15',
    ingangsdatum: '2026-04-15',
    grondslagen: ['02'],
    zzp: { code: '753', voorkeurClient: '7', instellingVoorkeur: '09090011' }, // 4VV, MPT, De Fruitmand
  }),

  // Casus 09 — 4LG MPT met toeslag non-invasieve beademing
  ind({
    casus: '09',
    afgiftedatum: '2026-05-05',
    ingangsdatum: '2026-05-05',
    grondslagen: ['04'],
    zzp: { code: '826', voorkeurClient: '7', instellingVoorkeur: '09090012' }, // 4LG, MPT, De Kersentuin
  }),

  // Casus 10A — 4LVG MPT 80/20 verdeling (De Appelboom + Het Klokhuis)
  // Jeugdwet→Wlz-overgang: einddatum aanwezig (herindicatie).
  // IRG0024: "De grootste einddatum in GeindiceerdZorgzwaartepakket moet
  // gelijk zijn aan einddatum in WlzIndicatie." — GZZP.einddatum gelijk
  // aan WlzIndicatie.einddatum (2029-04-30).
  ind({
    casus: '10A',
    afgiftedatum: '2026-04-01',
    ingangsdatum: '2026-05-01',              // 18e verjaardag Kees Schouten
    einddatum: '2029-04-30',                 // herindicatie na 3 jaar
    grondslagen: ['05'],                     // Verstandelijke handicap (functiestoornis)
    zzp: { code: '783', einddatum: '2029-04-30', voorkeurClient: '7', instellingVoorkeur: '09090013' }, // 4LVG, MPT, De Appelboom
  }),

  // Casus 11 — 6VV MPT met toeslag + extra aanbieders (Boshoek/Heidehof/De Oase)
  ind({
    casus: '11',
    afgiftedatum: '2026-03-15',
    ingangsdatum: '2026-03-15',
    grondslagen: ['02'],
    zzp: { code: '755', voorkeurClient: '7', instellingVoorkeur: '09090015' }, // 6VV, MPT, Boshoek
  }),

  // Casus 13A — 6VV MPT, 1 aanbieder (De Fruitmand)
  ind({
    casus: '13A',
    afgiftedatum: '2026-02-10',
    ingangsdatum: '2026-02-10',
    grondslagen: ['02'],
    zzp: { code: '755', voorkeurClient: '7', instellingVoorkeur: '09090011' },
  }),

  // Casus 14 — 5VG MPT + PGB-combinatie
  // §4: voorkeurClient=6 (Combinatie PGB/MPT) blijft geldig (COD999).
  // Grondslag: 01 (somatisch), conform §4 "neem geregistreerde waarde"
  // (context noemde lichamelijk/verstandelijk; IR-tabel registreerde
  // somatisch — dat blijft leidend).
  ind({
    casus: '14',
    afgiftedatum: '2026-06-01',
    ingangsdatum: '2026-06-01',
    grondslagen: ['01'],
    zzp: { code: '808', voorkeurClient: '6', instellingVoorkeur: '09090013' }, // 5VG, Combinatie PGB/MPT, De Appelboom
  }),

  // Casus 15A — 4LG, overbrugging MPT elders (bronhouder ≠ aanbieder)
  // §4: grondslag "01" (geregistreerde waarde uit IR-tabel).
  ind({
    casus: '15A',
    afgiftedatum: '2026-05-10',
    ingangsdatum: '2026-05-10',
    grondslagen: ['01'],
    zzp: { code: '826', voorkeurClient: '4', instellingVoorkeur: '09090001' }, // 4LG, Verblijf, Dennenrust
  }),

  // Casus 16H — Afstel-scenario (Type H). 5VV Verblijf; twee reguliere
  // Bemiddelingspecificaties (soortToewijzing '1') met elk hun eigen
  // Levering + Afstel. Deze WlzIndicatie draagt beide BS-ketens.
  ind({
    casus: '16H',
    afgiftedatum: '2026-03-01',
    ingangsdatum: '2026-03-05',
    grondslagen: ['02'],                    // Psychogeriatrische ziekte/aandoening
    zzp: { code: '754', voorkeurClient: '4', instellingVoorkeur: '09090001' }, // 5VV, Verblijf, Dennenrust
  }),

  // Casus 17I — DTV-scenario (Type I). 6VV met leveringsvorm 8
  // (Deeltijdverblijf, COD578) in de BR-BS + LR-Verzoek. IR-record zelf
  // is een gewone Wlz-indicatie; DTV is een LR/BR-eigenschap.
  ind({
    casus: '17I',
    afgiftedatum: '2026-04-14',
    ingangsdatum: '2026-04-20',
    grondslagen: ['02'],
    zzp: { code: '755', voorkeurClient: '4', instellingVoorkeur: '09090002' }, // 6VV, De Molen
  }),
];

module.exports = { records };
