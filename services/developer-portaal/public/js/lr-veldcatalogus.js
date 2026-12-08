// ═══════════════════════════════════════════════════════════════════
// lr-veldcatalogus.js — Gedeelde LR-veldcatalogus (ITEM-0178)
// ───────────────────────────────────────────────────────────────────
// Eén bron voor:
//   • LR_VELD_KLASSEN     — per LR-klasse (Verzoek, VerzoekAanbieder,
//                            Leveringperiode, Behandelingperiode,
//                            Uitstelperiode, Afstel) de veldenlijst met
//                            LDT-type, verplicht/optioneel-status en
//                            regelverwijzingen.
//   • LR_VELDCATALOGUS    — mapping bronhouder-flowId → klasse-namen
//                            (spec-conforme volgorde).
//   • veldTabellenVoorFlowId(flowId) — resolver die de per-klasse-
//                            veldtabellen ophaalt voor een flowId.
//
// Gebruikt door:
//   • public/js/ketentest-reis.js  (renderVeldTabel — scherm C3).
//   • public/js/losse-situatie-testen.js (invulinstructies-blok in de
//     "Test met mijn software"-tab, ITEM-0178 Deel A).
//
// De catalogus beschrijft de STRUCTUUR, niet casus-specifieke WAARDEN
// (de leverancier vult die zelf in zijn systeem in; de sandbox toetst
// het resultaat via de bronhouder-runner na ontvangst van de notificatie).
//
// Informerende bronhouder-varianten (VERWIJDERD/STOP) komen NIET in de
// catalogus: die situaties hebben geen vervolg-raadpleging en dus geen
// per-veld invoertabel (spec-anker: "op de hoogte is van" in de
// notificatie-MDs; scherm C3 toont alleen de ack-bevestigingstekst).
//
// Spec-anker (per klasse):
//   • iwlz-specs/leveringsregister-1/klassen/VerzoekAanbieder.md
//     (klasse-regels LRG0028, LRG0029, LRG0038, LRG0042; veld-regels
//     LRG0039, LRG0040, LRG0041, LRG0042, LRI0005)
//   • iwlz-specs/leveringsregister-1/klassen/Verzoek.md
//     (klasse-regels LRG0024; veld-regels LRG0025..0037)
//   • iwlz-specs/leveringsregister-1/klassen/Leveringperiode.md
//     (veld-regels LRG0003..0010, LRG0043; LRI0004/LRI0006)
//   • iwlz-specs/leveringsregister-1/klassen/Behandelingperiode.md
//     (klasse-regels LRG0021, LRG0022; veld-regel LRG0023)
//   • iwlz-specs/leveringsregister-1/klassen/Uitstelperiode.md
//     (klasse-regel LRG0011; veld-regels LRG0012..0016;
//     LRI0003/LRI0007/LRI0009)
//   • iwlz-specs/leveringsregister-1/klassen/Afstel.md
//     (klasse-regel LRG0017; veld-regels LRG0018..0020; LRI0008;
//     codelijst COD1007 via LDT_RedenAfstelLevering)
// ═══════════════════════════════════════════════════════════════════

(function () {
  'use strict';

  const LR_VELD_KLASSEN = {
    VerzoekAanbieder: {
      klasse:  'VerzoekAanbieder',
      velden: [
        { naam: 'verzoekAanbiederID',     type: 'LDT_UUID',       verplicht: true,  regel: 'RS038 (UUID v4)' },
        { naam: 'verzoekID',              type: 'LDT_UUID',       verplicht: true,  regel: 'RS038 (UUID v4)' },
        { naam: 'aanbieder',              type: 'LDT_AgbCode',    verplicht: true,  regel: 'LRG0039 (AGB-code geldig op toewijzingIngangsdatum)' },
        { naam: 'toewijzingIngangsdatum', type: 'LDT_Datum',      verplicht: true,  regel: 'RS050 (ISO 8601)' },
        { naam: 'toewijzingEinddatum',    type: 'LDT_Datum',      verplicht: false, regel: 'LRG0040 (≥ toewijzingIngangsdatum)' },
        { naam: 'toewijzingPercentage',   type: 'LDT_Percentage', verplicht: true,  regel: 'LRG0041 (hele procenten)' },
        { naam: 'opname',                 type: 'LDT_JaNee',      verplicht: false, regel: 'LRG0042 (verplicht bij leveringsvorm 4 of 8) + LRG0028/LRG0029' },
        { naam: 'regiehouder',            type: 'LDT_JaNee',      verplicht: true,  regel: 'LRI0005 (invulinstructie)' },
      ],
    },
    Verzoek: {
      klasse:  'Verzoek',
      velden: [
        { naam: 'verzoekID',        type: 'LDT_UUID',            verplicht: true,  regel: 'RS038 (UUID v4)' },
        { naam: 'leveringID',       type: 'LDT_UUID',            verplicht: true,  regel: 'RS038 (UUID v4)' },
        { naam: 'verzoekdatum',     type: 'LDT_Datum',           verplicht: true,  regel: 'LRG0025 (niet in de toekomst) + RS050' },
        { naam: 'product',          type: 'LDT_Product',         verplicht: true,  regel: 'GGR0014 (codelijst)' },
        { naam: 'toewijzingSoort',  type: 'LDT_SoortToewijzing', verplicht: true,  regel: 'LRG0026 (niet code 5 Administratief)' },
        { naam: 'leveringsvorm',    type: 'LDT_Leveringsvorm',   verplicht: true,  regel: 'LRG0027 (niet code 2 PGB of 9 VKB)' },
        { naam: 'volume',           type: 'LDT_Volume',          verplicht: false, regel: 'LRG0030 (bij eenheid) + LRG0031 (Etmaal → 3.5/4.0/4.5)' },
        { naam: 'eenheid',          type: 'LDT_Eenheid',         verplicht: false, regel: 'LRG0032 (verplicht bij leveringsvorm 8 DTV)' },
        { naam: 'frequentie',       type: 'LDT_Frequentie',      verplicht: false, regel: 'LRG0033 + LRG0034 (Etmaal → P1W)' },
        { naam: 'doelmatig',        type: 'LDT_JaNee',           verplicht: false, regel: 'LRG0035 (verplicht bij leveringsvorm 7 MPT of 8 DTV)' },
        { naam: 'toeslagreden',     type: 'LDT_ToeslagReden',    verplicht: false, regel: 'LRG0036 (verplicht bij doelmatig=2 Nee)' },
        { naam: 'verantwoord',      type: 'LDT_JaNee',           verplicht: false, regel: 'LRG0037 (verplicht bij leveringsvorm 7 MPT of 8 DTV)' },
      ],
      klasseRegel: 'LRG0024 (Verzoek moet horen bij een Regiehouder)',
    },
    Leveringperiode: {
      klasse:  'Leveringperiode',
      velden: [
        { naam: 'leveringperiodeID',   type: 'LDT_UUID',                    verplicht: true,  regel: 'RS038 (UUID v4)' },
        { naam: 'leveringID',          type: 'LDT_UUID',                    verplicht: true,  regel: 'RS038 (UUID v4)' },
        { naam: 'ingangsdatum',        type: 'LDT_Datum',                   verplicht: true,  regel: 'LRG0003 (niet in de toekomst) + RS050' },
        { naam: 'vaststellingMoment',  type: 'LDT_DatumTijd',               verplicht: true,  regel: 'GGR0018 (niet in de toekomst) + LRI0004' },
        { naam: 'sleuteldatum',        type: 'LDT_Datum',                   verplicht: false, regel: 'LRG0004/0005/0006 (alleen bij leveringsvorm 4 Verblijf; ≥ toewijzingIngangsdatum; < ingangsdatum)' },
        { naam: 'einddatum',           type: 'LDT_Datum',                   verplicht: false, regel: 'LRG0007 (≥ ingangsdatum) + LRG0008 (niet in de toekomst)' },
        { naam: 'beeindigingReden',    type: 'LDT_RedenBeeindigingLevering', verplicht: false, regel: 'LRG0043 (verplicht bij einddatum) + LRI0006' },
        { naam: 'aanbiederBestemming', type: 'LDT_AgbCode',                 verplicht: false, regel: 'LRG0009 (verplicht bij beeindigingReden=17 Overplaatsing) + LRG0010' },
      ],
    },
    Behandelingperiode: {
      klasse:  'Behandelingperiode',
      velden: [
        { naam: 'behandelingperiodeID', type: 'LDT_UUID',  verplicht: true,  regel: 'RS038 (UUID v4)' },
        { naam: 'leveringperiodeID',    type: 'LDT_UUID',  verplicht: true,  regel: 'RS038 (UUID v4)' },
        { naam: 'ingangsdatum',         type: 'LDT_Datum', verplicht: true,  regel: 'RS050 (ISO 8601)' },
        { naam: 'einddatum',            type: 'LDT_Datum', verplicht: false, regel: 'LRG0023 (≥ ingangsdatum)' },
      ],
      klasseRegel: 'LRG0021 (alleen bij leveringsvorm 4 Verblijf én opname=1 Ja) + LRG0022 (binnen Leveringperiode) + LRI0002',
    },
    Uitstelperiode: {
      klasse:  'Uitstelperiode',
      velden: [
        { naam: 'uitstelperiodeID',              type: 'LDT_UUID',                          verplicht: true,  regel: 'RS038 (UUID v4)' },
        { naam: 'leveringID',                    type: 'LDT_UUID',                          verplicht: true,  regel: 'RS038 (UUID v4)' },
        { naam: 'ingangsdatum',                  type: 'LDT_Datum',                         verplicht: true,  regel: 'LRG0012 (niet in de toekomst, tenzij = toewijzingIngangsdatum) + RS050' },
        { naam: 'vaststellingMoment',            type: 'LDT_DatumTijd',                     verplicht: true,  regel: 'GGR0018 (niet in de toekomst) + LRI0004' },
        { naam: 'reden',                         type: 'LDT_RedenUitstelLevering',          verplicht: true,  regel: 'GGR0014 (codelijst) + LRI0007' },
        { naam: 'leveringsstatus',               type: 'LDT_Leveringsstatus',               verplicht: true,  regel: 'LRG0013 (toegestaan bij reden) + LRI0009' },
        { naam: 'leveringsstatusClassificatie',  type: 'LDT_LeveringsstatusClassificatie',  verplicht: true,  regel: 'LRG0014 (toegestaan bij leveringsstatus) + LRI0003' },
        { naam: 'einddatum',                     type: 'LDT_Datum',                         verplicht: false, regel: 'LRG0015 (≥ ingangsdatum) + LRG0016' },
      ],
      klasseRegel: 'LRG0011 (alleen na Leveringperiode met beeindigingReden=20 tijdelijk beeindigd)',
    },
    Afstel: {
      klasse:  'Afstel',
      velden: [
        { naam: 'afstelID',            type: 'LDT_UUID',                verplicht: true,  regel: 'RS038 (UUID v4)' },
        { naam: 'leveringID',          type: 'LDT_UUID',                verplicht: true,  regel: 'RS038 (UUID v4)' },
        { naam: 'afsteldatum',         type: 'LDT_Datum',               verplicht: true,  regel: 'LRG0018 (niet in de toekomst, tenzij = toewijzingIngangsdatum) + RS050' },
        { naam: 'vaststellingMoment',  type: 'LDT_DatumTijd',           verplicht: true,  regel: 'GGR0018 (niet in de toekomst) + LRI0004' },
        { naam: 'reden',               type: 'LDT_RedenAfstelLevering', verplicht: true,  regel: 'GGR0014 (codelijst COD1007: 12/21) + LRI0008' },
        { naam: 'aanbiederBestemming', type: 'LDT_AgbCode',             verplicht: false, regel: 'LRG0019 (verplicht bij reden=21 Overdracht) + LRG0020' },
      ],
      klasseRegel: 'LRG0017 (Levering mag alleen Afstel bevatten bij soortToewijzing=1 Regulier)',
    },
  };

  // Mapping bronhouder-flowId → één of meer klasse-namen (spec-conforme
  // volgorde). S7-AANMELDEN-VERZOEKAANBIEDER registreert twee entiteiten
  // (VerzoekAanbieder + Verzoek). S7-VERZOEK-ZK registreert alleen een
  // `Verzoek` (spec: notificatie NIEUW_VERZOEK_ZORGKANTOOR, trigger "de
  // registratie van een `Verzoek` in het Leveringsregister",
  // subjectList.recordID = Verzoek/{VerzoekID}). Voor Types E en F is
  // S7-VERZOEK-ZK de enige S7-situatie (de leverancier IS zelf de enige
  // VerzoekAanbieder, dus geen aparte S7-AANMELDEN); zonder deze entry
  // zou de Verzoek-aanbieder-kaart voor die casus geen veldtabel tonen.
  // De informerende varianten (VERWIJDERD/STOP) staan bewust NIET in
  // deze mapping: geen invoertabel.
  const LR_VELDCATALOGUS = {
    // ITEM-0156 — geünificeerde S7-VERZOEK: Verzoek eerst, dan VerzoekAanbieder-
    // records (één blok per VA-fixture in de multi-record projectie). LRI0005
    // regelt de volgorde ("eerst de Verzoek-entiteit invullen en daarna de
    // VerzoekAanbieder-entiteit(en)").
    'S7-VERZOEK':                    ['Verzoek', 'VerzoekAanbieder'],
    // Backward-compat archief-render (oude S7-varianten).
    'S7-AANMELDEN-VERZOEKAANBIEDER': ['VerzoekAanbieder', 'Verzoek'],
    'S7-VERZOEK-ZK':                 ['Verzoek'],
    'S8-LEVERING-START':             ['Leveringperiode'],
    'S9-LEVERING-GEWIJZIGD':         ['Leveringperiode'],
    'S9-BEHANDELING-NIEUW':          ['Behandelingperiode'],
    'S9-BEHANDELING-GEWIJZIGD':      ['Behandelingperiode'],
    'S9-UITSTEL-NIEUW':              ['Uitstelperiode'],
    'S9-UITSTEL-GEWIJZIGD':          ['Uitstelperiode'],
    'S9-AFSTEL-NIEUW':               ['Afstel'],
    'S9-AFSTEL-GEWIJZIGD':           ['Afstel'],
  };

  /**
   * Retourneer de per-klasse veldtabellen voor een bronhouder-flowId, of
   * een lege array bij een onbekend flowId (defensief; de renderer toont
   * dan geen tabel en rendert geen uncaught exception).
   */
  function veldTabellenVoorFlowId(flowId) {
    const klassenNamen = LR_VELDCATALOGUS[flowId];
    if (!Array.isArray(klassenNamen)) return [];
    return klassenNamen.map((naam) => LR_VELD_KLASSEN[naam]).filter(Boolean);
  }

  // ── ITEM-0178 Deel A — raadpleeg-sleutel-uitleg per situatie ───────
  // Voor bronhouder-situaties met een vervolg-raadpleging (niet-
  // informerend) legt de invulinstructies-render uit welk veld uit de
  // notificatie de sandbox gebruikt om de leverancier-LR te bevragen.
  // Bron: `iwlz-specs/leveringsregister-1/graphql/notificaties/*.md`
  // (subjectList + ontvangerID) en `iwlz-specs/leveringsregister-1/
  // graphql/queries/aanbieder/*.md` (query-variabelen).
  //
  // Statisch per flowId zodat de tekst zonder server-round-trip
  // renderbaar is (AC-4: instructie past zich direct aan).
  const LR_RAADPLEEG_SLEUTELS = {
    'S7-VERZOEK': [
      { variabele: 'verzoekID', uitleg: 'UUID uit subjectList[0].recordID (na weghalen van "Verzoek/").' },
      { variabele: 'aanbieder', uitleg: 'AGB-code uit ontvangerID (identificatie van jouw aanbieder-instantie).' },
    ],
    'S7-AANMELDEN-VERZOEKAANBIEDER': [
      { variabele: 'verzoekAanbiederID', uitleg: 'UUID uit subjectList[0].recordID (na weghalen van "VerzoekAanbieder/").' },
      { variabele: 'aanbieder',          uitleg: 'AGB-code uit ontvangerID (identificatie van jouw aanbieder-instantie).' },
    ],
    'S7-VERZOEK-ZK': [
      { variabele: 'verzoekID', uitleg: 'UUID uit subjectList[0].recordID (na weghalen van "Verzoek/").' },
      { variabele: 'aanbieder', uitleg: 'AGB-code uit ontvangerID (identificatie van jouw aanbieder-instantie).' },
    ],
    'S8-LEVERING-START': [
      { variabele: 'leveringperiodeID', uitleg: 'UUID uit subjectList[0].recordID (na weghalen van "Leveringperiode/").' },
      { variabele: 'aanbieder',         uitleg: 'AGB-code uit ontvangerID.' },
    ],
    'S9-LEVERING-GEWIJZIGD': [
      { variabele: 'leveringperiodeID', uitleg: 'UUID uit subjectList[0].recordID.' },
      { variabele: 'aanbieder',         uitleg: 'AGB-code uit ontvangerID.' },
    ],
    'S9-BEHANDELING-NIEUW': [
      { variabele: 'behandelingperiodeID', uitleg: 'UUID uit subjectList[0].recordID.' },
      { variabele: 'aanbieder',            uitleg: 'AGB-code uit ontvangerID.' },
    ],
    'S9-BEHANDELING-GEWIJZIGD': [
      { variabele: 'behandelingperiodeID', uitleg: 'UUID uit subjectList[0].recordID.' },
      { variabele: 'aanbieder',            uitleg: 'AGB-code uit ontvangerID.' },
    ],
    'S9-UITSTEL-NIEUW': [
      { variabele: 'uitstelperiodeID', uitleg: 'UUID uit subjectList[0].recordID.' },
      { variabele: 'aanbieder',        uitleg: 'AGB-code uit ontvangerID.' },
    ],
    'S9-UITSTEL-GEWIJZIGD': [
      { variabele: 'uitstelperiodeID', uitleg: 'UUID uit subjectList[0].recordID.' },
      { variabele: 'aanbieder',        uitleg: 'AGB-code uit ontvangerID.' },
    ],
    'S9-AFSTEL-NIEUW': [
      { variabele: 'afstelID',  uitleg: 'UUID uit subjectList[0].recordID.' },
      { variabele: 'aanbieder', uitleg: 'AGB-code uit ontvangerID.' },
    ],
    'S9-AFSTEL-GEWIJZIGD': [
      { variabele: 'afstelID',  uitleg: 'UUID uit subjectList[0].recordID.' },
      { variabele: 'aanbieder', uitleg: 'AGB-code uit ontvangerID.' },
    ],
  };

  function raadpleegSleutelsVoorFlowId(flowId) {
    const arr = LR_RAADPLEEG_SLEUTELS[flowId];
    return Array.isArray(arr) ? arr.slice() : [];
  }

  const exportObject = {
    LR_VELD_KLASSEN,
    LR_VELDCATALOGUS,
    LR_RAADPLEEG_SLEUTELS,
    veldTabellenVoorFlowId,
    raadpleegSleutelsVoorFlowId,
  };

  if (typeof window !== 'undefined') {
    window.LrVeldCatalogus = exportObject;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportObject;
  }
})();
