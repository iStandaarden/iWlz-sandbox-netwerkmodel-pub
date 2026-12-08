// ═══════════════════════════════════════════════════════════════════
// spec-regelmotor.js — ITEM-0147 Fase A · per-record regeltoetser
// ───────────────────────────────────────────────────────────────────
// Gedeelde motor die per LR-antwoord-record toetst welke intra-record
// gegevensregels (LRG-serie) van toepassing zijn en met welke uitkomst.
// Werkt op de shape die de leverancier-LR retourneert (spec-conforme
// wrapper `data.<operatie>[]`, zie bronhouder-runner.js `toetsResponse`).
//
// Bronnen:
//   • services/developer-portaal/src/fixtures/spec-regeltabellen.json
//     (gegenereerd via `node scripts/extract-spec-regeltabellen.js`;
//     bevat Dan-tabellen voor LRG0013/LRG0014 én de canonieke uitleg-
//     tekst per regelcode uit iwlz-specs/leveringsregister-1/regels/
//     gegevensregel/*.md ## Canoniek).
//   • fixtures-spec-conformance.test.js hergebruikt deze motor voor de
//     LR-biconditionelen + Uitstelperiode-tabelchecks; de guard-
//     uitkomsten blijven bit-identiek (KF-teller ongewijzigd).
//
// Terminologie (LEAN-plan §5 + AC 1):
//   • conform                          — regel geraakt, precondition en
//                                        inhoud voldoen.
//   • overtreden                       — regel geraakt, precondition
//                                        aanwezig, inhoud voldoet niet.
//                                        `uitleg` is de canonieke spec-
//                                        tekst uit uitlegPerRegelcode.
//   • niet-toetsbaar-op-dit-antwoord   — precondition-veld ontbreekt in
//                                        het record; regel-uitkomst
//                                        niet bepaald.
//
// Contract:
//   • `toetsRecordInhoud(record, klassenaam, tabellen)` is een PURE
//     functie (geen side-effects, deterministisch). Retourneert altijd
//     `{ getoetst: Array<...> }`; nooit throws.
//   • Klassenaam zonder scope → lege `getoetst`-array (backward-compat;
//     bijv. VerzoekAanbieder, Afstel, Behandelingperiode).
//
// AC-verankering:
//   • AC 1  (LRG0014 beide richtingen, niet-toetsbaar-uitkomst)
//   • AC 6  (datagestuurde scope-mapping per klassenaam)
//   • AC 13 (uitleg uit JSON, motor hardcodeert nooit)
// ═══════════════════════════════════════════════════════════════════

'use strict';

const fs   = require('node:fs');
const path = require('node:path');

// ── Scope-mapping klassenaam → regelcodes ─────────────────────────────
// Synchroon met REGELCODES_IN_SCOPE in scripts/extract-spec-regeltabellen.js.
// Uitbreiding = èn hier èn in het extract-script bijwerken. Bewust
// gedupliceerd zodat het JSON-artefact zelfstandig valideerbaar blijft
// zonder de motor te laden.
//
// ITEM-0178 Deel B — scope uitgebreid van 12 naar 20 codes. De 8
// toegevoegde LRG's zijn intra-record (registerbeperking) en toetsbaar
// op de leverancier-LR-response. Uitgesloten regels dragen commentaar
// met de uitsluitingsreden zodat "leeg" een gedocumenteerd besluit is,
// geen omissie (AC 13).
const REGELS_PER_KLASSE = {
  // Leveringperiode: LRG0004 en LRG0005 vereisen Bemiddelingspecificatie.
  // leveringsvorm/toewijzingIngangsdatum uit BR (registeroverstijgend);
  // LRG0010 vereist een externe AGB-codelijst. Buiten scope.
  Leveringperiode: ['LRG0003', 'LRG0006', 'LRG0007', 'LRG0008', 'LRG0009', 'LRG0043'],
  // Uitstelperiode: LRG0011 vereist beeindigingReden van voorgaande
  // Leveringperiode (cross-record). LRG0012 en LRG0016 vereisen BR-data
  // (Bemiddelingspecificatie.toewijzingIngangsdatum). Buiten scope.
  Uitstelperiode:  ['LRG0013', 'LRG0014', 'LRG0015'],
  // Verzoek: LRG0024 vereist Regiehouder-relatie in BR (registeroverstijgend).
  // Buiten scope.
  Verzoek: [
    'LRG0025', 'LRG0026', 'LRG0027', 'LRG0030', 'LRG0031', 'LRG0032', 'LRG0033',
    'LRG0034', 'LRG0035', 'LRG0036', 'LRG0037',
  ],
  // VerzoekAanbieder: LRG0028, LRG0029, LRG0038 vereisen alle VerzoekAanbieders
  // per Verzoek in één pass (multi-record; buiten intra-record-scope).
  // LRG0039 vereist externe AGB-codelijst. LRG0042 vereist Verzoek.leveringsvorm
  // (registeroverstijgend); huidige S7-ZA query bevraagt geen parent Verzoek.
  // Buiten scope.
  VerzoekAanbieder: ['LRG0040', 'LRG0041'],
  // Afstel: LRG0017 en LRG0018 vereisen Bemiddelingspecificatie.soortToewijzing
  // resp. toewijzingIngangsdatum uit BR. LRG0020 vereist externe AGB-codelijst.
  // Buiten scope.
  Afstel: ['LRG0019'],
  // Behandelingperiode: LRG0021 vereist Bemiddelingspecificatie.leveringsvorm en
  // opname uit BR. LRG0022 vereist parent Leveringperiode.ingangsdatum/einddatum
  // (cross-record). Buiten scope.
  Behandelingperiode: ['LRG0023'],
  // Levering: LRG0001 vereist Bemiddelingspecificatie.toewijzingIngangsdatum/
  // toewijzingEinddatum uit BR (registeroverstijgend). LRG0002 vereist alle
  // aaneengesloten periodes binnen één Levering (multi-record en register-
  // overstijgend). Beide buiten intra-record LR-response-scope; lege array is
  // een gedocumenteerd besluit.
  Levering: [],
};

function regelcodesVoorKlasse(klassenaam) {
  const arr = REGELS_PER_KLASSE[klassenaam];
  return Array.isArray(arr) ? arr.slice() : [];
}

// ── Fail-fast loader voor spec-regeltabellen.json ─────────────────────
let _tabellenCache = null;

function laadSpecRegeltabellen() {
  if (_tabellenCache !== null) return _tabellenCache;
  const jsonPad = path.join(__dirname, 'spec-regeltabellen.json');
  if (!fs.existsSync(jsonPad)) {
    throw new Error(
      `spec-regeltabellen.json ontbreekt op ${jsonPad}. ` +
      `Draai eerst: node scripts/extract-spec-regeltabellen.js`
    );
  }
  _tabellenCache = JSON.parse(fs.readFileSync(jsonPad, 'utf8'));
  return _tabellenCache;
}

// Test-helper: gooi cache leeg (voor unit-tests die andere tabellen
// injecteren).
function _resetCache() {
  _tabellenCache = null;
}

// ── Interne helpers ───────────────────────────────────────────────────
function _gevuld(v) {
  return v !== null && v !== undefined && v !== '';
}

function _uitleg(tabellen, code) {
  if (!tabellen || !tabellen.uitlegPerRegelcode) return '';
  return typeof tabellen.uitlegPerRegelcode[code] === 'string'
    ? tabellen.uitlegPerRegelcode[code]
    : '';
}

function _conform(code, extra) {
  return { regelcode: code, uitkomst: 'conform', ...(extra || {}) };
}

function _overtreden(code, uitleg, extra) {
  return {
    regelcode: code,
    uitkomst:  'overtreden',
    uitleg:    typeof uitleg === 'string' ? uitleg : '',
    ...(extra || {}),
  };
}

function _nietToetsbaar(code, extra) {
  return {
    regelcode: code,
    uitkomst:  'niet-toetsbaar-op-dit-antwoord',
    ...(extra || {}),
  };
}

// ── Per-regel toetslogica ─────────────────────────────────────────────
// Elke case is bewust hardcoded conform Fase-A analyse: klasse-(b)
// biconditionelen laten zich niet uit een Dan-tabel afleiden. De
// canonieke uitleg-tekst komt UITSLUITEND uit het JSON-artefact
// (AC 13 — motor hardcodeert nooit).

function _toetsRegel(code, record, tabellen) {
  const uitleg = _uitleg(tabellen, code);
  switch (code) {
    // ── Leveringperiode ─────────────────────────────────────────────
    case 'LRG0003': {
      // Ingangsdatum in Leveringperiode mag niet in de toekomst liggen.
      // Precondition (Gegeven-clause spec-MD): vaststellingMoment
      // aanwezig op record. `ingangsdatum` is 1..1 in Leveringperiode;
      // afwezigheid ervan is een structurele registerbeperking en
      // wordt als 'overtreden' geregistreerd (AC 1 slot).
      if (!_gevuld(record.vaststellingMoment)) {
        return _nietToetsbaar(code);
      }
      if (!_gevuld(record.ingangsdatum)) {
        return _overtreden(code, uitleg);
      }
      const vsd = String(record.vaststellingMoment).slice(0, 10);
      const ok = String(record.ingangsdatum) <= vsd;
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0006': {
      // ITEM-0178 Deel B — Sleuteldatum < ingangsdatum in Leveringperiode.
      // Triggert ALS sleuteldatum aanwezig is; anders regel niet geraakt.
      // Ontbrekende ingangsdatum bij aanwezige sleuteldatum = niet-toetsbaar.
      if (!_gevuld(record.sleuteldatum)) return _conform(code);
      if (!_gevuld(record.ingangsdatum)) return _nietToetsbaar(code);
      const ok = String(record.sleuteldatum) < String(record.ingangsdatum);
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0007': {
      // Einddatum in Leveringperiode moet ≥ ingangsdatum in Leveringperiode.
      // Regel triggert ALS einddatum aanwezig is; ontbrekende einddatum
      // = open periode → conform (regel niet geraakt).
      if (!_gevuld(record.ingangsdatum)) return _nietToetsbaar(code);
      if (!_gevuld(record.einddatum))    return _conform(code);
      const ok = String(record.einddatum) >= String(record.ingangsdatum);
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0008': {
      // ITEM-0178 Deel B — Einddatum ≤ vaststellingMoment (beide op
      // Leveringperiode-record). Regel triggert ALS einddatum aanwezig is;
      // ontbrekende einddatum → conform. Zonder vaststellingMoment kan de
      // toets niet worden uitgevoerd (structureel 1..1 in de klasse; als
      // toch afwezig → niet-toetsbaar). Vaststellingmoment is een
      // datum+tijd (LDT_DatumTijd); vergelijking op de datum-portie (eerste
      // 10 karakters) is het conservatieve pad, analoog aan LRG0003.
      if (!_gevuld(record.einddatum))          return _conform(code);
      if (!_gevuld(record.vaststellingMoment)) return _nietToetsbaar(code);
      const vsd = String(record.vaststellingMoment).slice(0, 10);
      const ok = String(record.einddatum) <= vsd;
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0009': {
      // beeindigingReden='17' (Overplaatsing) ⟺ aanbiederBestemming
      // gevuld. Biconditioneel; geldt in beide richtingen.
      const isReden17 = record.beeindigingReden === '17';
      const heeftAB   = _gevuld(record.aanbiederBestemming);
      return (isReden17 === heeftAB) ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0043': {
      // einddatum gevuld ⟺ beeindigingReden gevuld.
      const heeftEind = _gevuld(record.einddatum);
      const heeftRed  = _gevuld(record.beeindigingReden);
      return (heeftEind === heeftRed) ? _conform(code) : _overtreden(code, uitleg);
    }
    // ── Uitstelperiode ──────────────────────────────────────────────
    case 'LRG0013': {
      // Leveringsstatus toegestaan bij reden (Dan-tabel).
      // Preconditions: reden én leveringsstatus aanwezig. Ontbrekend
      // → niet-toetsbaar. Reden buiten tabel-scope → conform.
      if (!_gevuld(record.reden))            return _nietToetsbaar(code);
      if (!_gevuld(record.leveringsstatus))  return _nietToetsbaar(code);
      const tab = (tabellen && tabellen.danTabellen && tabellen.danTabellen.LRG0013) || {};
      const toegestaan = tab[String(record.reden)];
      if (!Array.isArray(toegestaan))        return _conform(code);
      const ok = toegestaan.includes(String(record.leveringsstatus));
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0014': {
      // Twee sub-uitkomsten (AC 1):
      //   'dan-tabel' — leveringsstatus → classificatie via Dan-tabel
      //   'koppel'    — leveringsstatus gevuld ⟺ classificatie gevuld
      // Beide worden ALS AFZONDERLIJKE getoetst-entries geretourneerd
      // zodat de guard-refactor per KF-ID kan discriminaren:
      //   dan-tabel-overtreden → LRG0014-<uid>
      //   koppel-overtreden    → LRG0014-koppel-<uid>
      // De UI aggregeert beide onder één LRG0014-regel (Fase C).
      const entries = [];
      const sGevuld = _gevuld(record.leveringsstatus);
      const cGevuld = _gevuld(record.leveringsstatusClassificatie);
      // Dan-tabel-richting (voorwaarts).
      if (!sGevuld || !cGevuld) {
        entries.push(_nietToetsbaar(code, { richting: 'dan-tabel' }));
      } else {
        const tab = (tabellen && tabellen.danTabellen && tabellen.danTabellen.LRG0014) || {};
        const toegestaan = tab[String(record.leveringsstatus)];
        const ok = Array.isArray(toegestaan)
          ? toegestaan.includes(String(record.leveringsstatusClassificatie))
          : false;
        entries.push(
          ok
            ? _conform(code, { richting: 'dan-tabel' })
            : _overtreden(code, uitleg, { richting: 'dan-tabel' })
        );
      }
      // Koppel-richting (biconditioneel).
      const okKoppel = sGevuld === cGevuld;
      entries.push(
        okKoppel
          ? _conform(code, { richting: 'koppel' })
          : _overtreden(code, uitleg, { richting: 'koppel' })
      );
      return entries;
    }
    case 'LRG0015': {
      // Einddatum in Uitstelperiode ≥ ingangsdatum in Uitstelperiode.
      if (!_gevuld(record.ingangsdatum)) return _nietToetsbaar(code);
      if (!_gevuld(record.einddatum))    return _conform(code);
      const ok = String(record.einddatum) >= String(record.ingangsdatum);
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    // ── Verzoek ─────────────────────────────────────────────────────
    case 'LRG0025': {
      // ITEM-0178 Deel B — verzoekdatum ≤ datum van registratie.
      // De klasse `Verzoek` heeft géén eigen vaststellingMoment-veld
      // (bevestigd tegen iwlz-specs/leveringsregister-1/klassen/Verzoek.md);
      // LRG0003's precondition-patroon op `record.vaststellingMoment`
      // (Leveringperiode) is dus niet van toepassing.
      //
      // Injectiemechanisme: `bronhouder-runner.js` stap 3 vult
      // `tabellen.serverDatum` met de server-datum (YYYY-MM-DD) op het
      // moment van raadpleging. De motor-signature `(record, klassenaam,
      // tabellen)` is ongewijzigd — `tabellen` bestaat al als loader-object.
      //
      // Bewuste benadering (expliciet gedocumenteerd in AC 12 en in de
      // Deel B-scope-analyse): de registratiedatum van het Verzoek is
      // niet aanwezig in de LR-response; de sandbox benadert die door
      // het raadpleeg-moment. Een leverancier die een `verzoekdatum` in
      // de toekomst opslaat, faalt LRG0025 — dat is het doel van de regel.
      if (!_gevuld(record.verzoekdatum)) return _nietToetsbaar(code);
      const ref = tabellen && typeof tabellen.serverDatum === 'string'
        ? tabellen.serverDatum
        : null;
      if (!ref) return _nietToetsbaar(code);
      const ok = String(record.verzoekdatum) <= ref;
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0026': {
      // toewijzingSoort ≠ '5' (Administratief).
      if (!_gevuld(record.toewijzingSoort)) return _nietToetsbaar(code);
      const ok = String(record.toewijzingSoort) !== '5';
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0027': {
      // leveringsvorm ∉ {'2' PGB, '9' VKB}.
      if (!_gevuld(record.leveringsvorm)) return _nietToetsbaar(code);
      const lv = String(record.leveringsvorm);
      const ok = lv !== '2' && lv !== '9';
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0030': {
      // eenheid gevuld ⟺ volume gevuld.
      const heeftE = _gevuld(record.eenheid);
      const heeftV = _gevuld(record.volume);
      return (heeftE === heeftV) ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0031': {
      // ITEM-0178 Deel B / ITEM-0181 fix — eenheid='14' (Etmaal) ⇒
      // volume ∈ {3.5, 4.0, 4.5}. Precondition-veld: eenheid. Afwezig →
      // niet-toetsbaar. eenheid≠'14' → conform (regel triggert niet).
      // Volume-vergelijking is numeriek: LDT_Volume heeft primitive Float
      // (iwlz-specs/leveringsregister-1/datatypen/LDT_Volume.md) en een
      // GraphQL Float-response levert JSON-getal 4 voor 4.0, waarvoor
      // String(4) === '4' (niet '4.0'). De waarden 3.5/4.0/4.5 zijn
      // exact representeerbaar in IEEE 754, dus === is veilig. Bestaande
      // string-fixtures (bv. lr.js: volume:'4.0') blijven groen omdat
      // Number('4.0') === 4.0. Guards: ontbrekend/leeg volume of niet-
      // numerieke waarde → overtreden (geen toegestane waarde).
      if (!_gevuld(record.eenheid)) return _nietToetsbaar(code);
      if (record.eenheid !== '14')  return _conform(code);
      if (!_gevuld(record.volume))  return _overtreden(code, uitleg);
      const n = Number(record.volume);
      const ok = n === 3.5 || n === 4.0 || n === 4.5;
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0032': {
      // leveringsvorm='8' (DTV) ⟺ eenheid gevuld.
      const isDTV = record.leveringsvorm === '8';
      const heeft = _gevuld(record.eenheid);
      return (isDTV === heeft) ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0033': {
      // eenheid gevuld ⟺ frequentie gevuld.
      const heeftE = _gevuld(record.eenheid);
      const heeftF = _gevuld(record.frequentie);
      return (heeftE === heeftF) ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0034': {
      // eenheid='14' (Etmaal) ⇒ frequentie='P1W' (Per week).
      // Precondition-veld: eenheid (Gegeven: Verzoek met eenheid). Bij
      // afwezigheid → niet-toetsbaar. eenheid !== '14' → conform (regel
      // vuurt niet).
      if (!_gevuld(record.eenheid)) return _nietToetsbaar(code);
      if (record.eenheid !== '14')  return _conform(code);
      const ok = record.frequentie === 'P1W';
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0035': {
      // leveringsvorm ∈ {'7' MPT, '8' DTV} ⟺ doelmatig gevuld.
      const eist  = record.leveringsvorm === '7' || record.leveringsvorm === '8';
      const heeft = _gevuld(record.doelmatig);
      return (eist === heeft) ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0036': {
      // doelmatig='2' (Nee) ⟺ toeslagreden gevuld.
      const eist  = record.doelmatig === '2';
      const heeft = _gevuld(record.toeslagreden);
      return (eist === heeft) ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0037': {
      // leveringsvorm ∈ {'7' MPT, '8' DTV} ⟺ verantwoord gevuld.
      const eist  = record.leveringsvorm === '7' || record.leveringsvorm === '8';
      const heeft = _gevuld(record.verantwoord);
      return (eist === heeft) ? _conform(code) : _overtreden(code, uitleg);
    }
    // ── VerzoekAanbieder ────────────────────────────────────────────
    case 'LRG0040': {
      // ITEM-0178 Deel B — toewijzingEinddatum ≥ toewijzingIngangsdatum.
      // Regel triggert ALS toewijzingEinddatum aanwezig is; ontbreken =
      // open toewijzing → conform. Ontbrekende toewijzingIngangsdatum bij
      // aanwezige toewijzingEinddatum = niet-toetsbaar.
      if (!_gevuld(record.toewijzingEinddatum))    return _conform(code);
      if (!_gevuld(record.toewijzingIngangsdatum)) return _nietToetsbaar(code);
      const ok = String(record.toewijzingEinddatum) >= String(record.toewijzingIngangsdatum);
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    case 'LRG0041': {
      // ITEM-0178 Deel B — toewijzingPercentage in hele procenten.
      // LDT_Percentage is een Integer in honderdste procenten (9000 = 90%,
      // 9050 = 90,50%). Spec-tekst "laatste twee posities met nullen"
      // vertaalt naar deelbaar door 100. Precondition-veld: toewijzing-
      // Percentage. Afwezig → niet-toetsbaar (feld is 1..1 in de klasse
      // maar zonder waarde kan niet getoetst worden).
      if (!_gevuld(record.toewijzingPercentage)) return _nietToetsbaar(code);
      const n = Number(record.toewijzingPercentage);
      if (!Number.isFinite(n) || !Number.isInteger(n)) {
        // Niet-numeriek of niet-integer: strikt geïnterpreteerd is de
        // ingevulde waarde geen geldig LDT_Percentage; markeren als
        // overtreding zodat het lek zichtbaar wordt (fail-loud).
        return _overtreden(code, uitleg);
      }
      const ok = (n % 100) === 0;
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    // ── Afstel ──────────────────────────────────────────────────────
    case 'LRG0019': {
      // ITEM-0178 Deel B — biconditioneel: reden='21' ⟺ aanbiederBestemming
      // gevuld. Anders (reden='12' Onterecht toegewezen of leeg) mag
      // aanbiederBestemming NIET gevuld zijn.
      const isReden21 = record.reden === '21';
      const heeftAB   = _gevuld(record.aanbiederBestemming);
      return (isReden21 === heeftAB) ? _conform(code) : _overtreden(code, uitleg);
    }
    // ── Behandelingperiode ──────────────────────────────────────────
    case 'LRG0023': {
      // ITEM-0178 Deel B — einddatum ≥ ingangsdatum in Behandelingperiode.
      // Regel triggert ALS einddatum aanwezig is; ontbrekende einddatum
      // = open behandeling → conform. Ontbrekende ingangsdatum bij
      // aanwezige einddatum = niet-toetsbaar (structureel 1..1).
      if (!_gevuld(record.einddatum))    return _conform(code);
      if (!_gevuld(record.ingangsdatum)) return _nietToetsbaar(code);
      const ok = String(record.einddatum) >= String(record.ingangsdatum);
      return ok ? _conform(code) : _overtreden(code, uitleg);
    }
    default:
      return _nietToetsbaar(code);
  }
}

// ── Publiek contract ──────────────────────────────────────────────────
function toetsRecordInhoud(record, klassenaam, tabellen) {
  // Defensief: nooit gooien. Ontbrekende input → lege lijst zodat de
  // caller een consistent shape terugkrijgt.
  if (record == null || typeof record !== 'object') return { klassenaam, getoetst: [] };
  if (typeof klassenaam !== 'string' || klassenaam.length === 0) {
    return { klassenaam: null, getoetst: [] };
  }
  const codes = regelcodesVoorKlasse(klassenaam);
  if (codes.length === 0) return { klassenaam, getoetst: [] };
  const getoetst = [];
  for (const code of codes) {
    const res = _toetsRegel(code, record, tabellen);
    if (Array.isArray(res)) getoetst.push(...res);
    else getoetst.push(res);
  }
  return { klassenaam, getoetst };
}

// ── Aggregatie voor UI/rapport ────────────────────────────────────────
// Collapse per regelcode: bij LRG0014 zijn er twee sub-entries (dan-tabel
// + koppel). Voor UI-render nemen we per regelcode de WORST uitkomst
// (overtreden > niet-toetsbaar > conform). Wanneer worst = 'overtreden'
// pakken we de eerste overtreden-uitleg. Voor de rapport-lijst wil je
// dan één rij per regelcode zien.
function aggregeerPerRegelcode(getoetst) {
  const arr = Array.isArray(getoetst) ? getoetst : [];
  const perCode = new Map();
  const rangorde = { 'overtreden': 3, 'niet-toetsbaar-op-dit-antwoord': 2, 'conform': 1 };
  for (const entry of arr) {
    if (!entry || typeof entry !== 'object') continue;
    const code = entry.regelcode;
    if (!code) continue;
    const rangCurr = rangorde[entry.uitkomst] || 0;
    const cur = perCode.get(code);
    if (!cur || (rangorde[cur.uitkomst] || 0) < rangCurr) {
      perCode.set(code, {
        regelcode: code,
        uitkomst:  entry.uitkomst,
        ...(entry.uitleg ? { uitleg: entry.uitleg } : {}),
      });
    }
  }
  return Array.from(perCode.values());
}

module.exports = {
  toetsRecordInhoud,
  regelcodesVoorKlasse,
  aggregeerPerRegelcode,
  laadSpecRegeltabellen,
  REGELS_PER_KLASSE,
  _resetCache,
};

// Browser-fallback: als de motor ooit in de browser wordt geladen (via
// `require`-shim), expose een read-only-object op window. In de huidige
// architectuur draait de motor UITSLUITEND server-side (in bronhouder-
// runner.js); dit is een voorbereidende hook.
if (typeof window !== 'undefined' && !window.specRegelmotor) {
  window.specRegelmotor = {
    toetsRecordInhoud,
    regelcodesVoorKlasse,
    aggregeerPerRegelcode,
  };
}
