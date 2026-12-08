// ═══════════════════════════════════════════════════════════════════
// mock-graphql.js — fixture-gevoede GraphQL-mock voor BR / IR / LR
// ───────────────────────────────────────────────────────────────────
// Bouwt per register een executable schema uit een vendor-SDL in
// mock-schemas/ en levert resolvers die gebruik maken van de
// voorbeelddata-fixtures uit ./fixtures. Bedoeld voor de lean GraphQL
// Playground (modus "Direct (mock, geen auth)"): een spec-valide query
// levert een schema-conform JSON-antwoord uit de casuïstiek-set,
// zonder token of PEP.
//
// Historie:
//   ITEM-0068 introduceerde deze mock met @graphql-tools/mock (auto-
//   waarden). ITEM-0069 vervangt die auto-mock door fixture-gevoede
//   resolvers: elk record uit fixtures/ir.js, /br.js, /lr.js is
//   herkenbaar en samenhangend. Schema-validatie blijft intact via
//   makeExecutableSchema — een onbekend veld geeft nog steeds een
//   GraphQL-validatiefout.
//
// Filter-support: de resolvers honoreren `where`-filters op de zes
// curated queries uit lean-gql-playground.js:
//   BR: bemiddelingspecificatie {bemiddelingspecificatieID, instelling,
//                                uitvoerendZorgkantoor}
//   IR: wlzIndicatie {wlzindicatieID, initieelVerantwoordelijkZorgkantoor,
//                     bsn, besluitnummer, afgiftedatum, ingangsdatum}
//   LR: levering {leveringID, bemiddelingspecificatieID, clientID}
//   LR: leveringperiode {leveringperiodeID, leveringID, ingangsdatum, …}
//       met nested `levering(where: {bemiddelingspecificatieID:{eq}})`
//
// Onbekende UUID's geven [] (list) of null (scalair) terug zonder
// runtime-fout (C3).
// ═══════════════════════════════════════════════════════════════════

const fs   = require('fs');
const path = require('path');
const { graphql } = require('graphql');
const { makeExecutableSchema } = require('@graphql-tools/schema');

const fixtures = require('./fixtures');
const { registry, br, ir, lr } = fixtures;

const SCHEMAS_DIR = path.join(__dirname, '..', 'mock-schemas');

// ── ITEM-0079: runtime AGB-alias voor opvang-flow ──────────────────
// Een externe leverancier heeft een eigen AGB die niet in de fixture-set
// voorkomt. Zonder alias zou een QBR-0001-ZA met
// `where.instelling.eq = vendor_agb` een lege lijst retourneren
// (fixture casus 01A heeft `instelling = '09090001'`), waardoor de
// chain-extractie in de opvang-runner faalt.
//
// Oplossing (spec-neutraal): de opvang-runner registreert vóór een run
// een mapping `vendor_agb → fixture_agb`. De BR-resolver detecteert bij
// `where.instelling.eq = vendor_agb` of er een alias actief is en
// filtert intern op de fixture-AGB. In de response wordt `instelling`
// terug overschreven naar `vendor_agb` zodat de leverancier zijn eigen
// AGB terugziet. OPA BRA0001 (pip:null self-attestation) blijft
// werken op de where-argumenten en is ongewijzigd.
//
// Autorisatie NIET verzwakt: OPA dwingt
// `where.bemiddelingspecificatieID.eq` af als required filter (spec
// BRA0001, `required_filter_keys`), waardoor de vendor uitsluitend het
// specifieke fixture-record ziet. Zonder actieve alias gedraagt de
// resolver zich identiek aan het oude gedrag (lege lijst voor een
// onbekend vendor-AGB).
//
// Scope: alleen `Query.bemiddelingspecificatie` (top-level) is
// alias-bewust. Nested `Bemiddeling.bemiddelingspecificatie` (via
// QBR-0003-ZA stap 2) is alias-blind en toont `instelling` uit de
// fixture; dit is een bewust geaccepteerde sandbox-beperking omdat de
// opvang-runner de inhoud van stap 2 niet valideert (buiten scope voor
// ITEM-0079).
const opvangAgbAliases = new Map();

function registerOpvangAgbAlias(vendorAgb, fixtureAgb) {
  if (typeof vendorAgb !== 'string' || !vendorAgb) {
    throw new Error('registerOpvangAgbAlias: vendorAgb (string) verplicht');
  }
  if (typeof fixtureAgb !== 'string' || !fixtureAgb) {
    throw new Error('registerOpvangAgbAlias: fixtureAgb (string) verplicht');
  }
  opvangAgbAliases.set(vendorAgb, fixtureAgb);
}

function clearOpvangAgbAlias(vendorAgb) {
  if (typeof vendorAgb !== 'string' || !vendorAgb) return;
  opvangAgbAliases.delete(vendorAgb);
}

function getOpvangAgbAlias(vendorAgb) {
  if (typeof vendorAgb !== 'string' || !vendorAgb) return null;
  return opvangAgbAliases.get(vendorAgb) || null;
}

function _resetOpvangAgbAliases() {
  opvangAgbAliases.clear();
}

// ── Filter-helper ───────────────────────────────────────────────────
// De vendor-SDL's gebruiken input-objects zoals `UuidOperationFilterInput`
// met velden `{ eq, in, ... }`. De curated queries gebruiken uitsluitend
// `eq`. Deze helper past `eq` toe op een veldwaarde en signaleert
// mismatch. Onbekende operators (in/gt/…) zijn nog niet nodig; ze zijn
// bewust een no-op zodat toevoegingen niet stilletjes de resultaten
// versmallen.
function matchScalarFilter(waarde, filter) {
  if (filter == null) return true;
  if (typeof filter !== 'object') return true;
  if ('eq' in filter && filter.eq != null) return waarde === filter.eq;
  return true;                       // andere operators: nog geen check
}

// Recursief `where`-object toepassen op één record. Voor elk sleutel-
// veld van het filter zoekt hij `record[sleutel]`. Nested filter-inputs
// (bv. `bemiddeling: BemiddelingFilterInput` binnen
// `BemiddelingspecificatieFilterInput`) worden overgeslagen op deze
// laag — die worden door de object-resolver zelf afgehandeld.
function matchWhere(record, where, scalarVelden) {
  if (!where) return true;
  for (const veld of scalarVelden) {
    if (!(veld in where)) continue;
    if (!matchScalarFilter(record[veld], where[veld])) return false;
  }
  return true;
}

// ── Resolver-fabrieken per register ─────────────────────────────────

// BR-resolvers
function brResolvers() {
  // Snel-opzoek tabellen
  const clientById = new Map(br.clients.map(c => [c.clientID, c]));
  const bemById    = new Map(br.bemiddelingen.map(b => [b.bemiddelingID, b]));

  return {
    Query: {
      client(_, { where }) {
        // De curated queries filteren client niet aan de wortel.
        // Ondersteun clientID + bsn voor compleetheid.
        return br.clients.filter(c => matchWhere(c, where, ['clientID', 'bsn']));
      },
      bemiddeling(_, { where }) {
        return br.bemiddelingen.filter(b => matchWhere(b, where,
          ['bemiddelingID', 'wlzIndicatieID', 'verantwoordelijkZorgkantoor',
           'verantwoordelijkheidIngangsdatum', 'verantwoordelijkheidEinddatum']));
      },
      bemiddelingspecificatie(_, { where }) {
        // ITEM-0079: alias-detectie op top-level `where.instelling.eq`.
        // Wanneer een actieve opvang-run een vendor-AGB heeft geregi-
        // streerd, filter dan intern op de fixture-AGB en herschrijf
        // `instelling` in de teruggegeven records naar de vendor-AGB.
        // Zonder alias: ongewijzigd gedrag. Nested
        // `Bemiddeling.bemiddelingspecificatie` (in QBR-0003-ZA stap 2)
        // gebruikt een aparte resolver en is bewust alias-blind — de
        // opvang-runner valideert de inhoud van stap 2 niet, dus die
        // data-inconsistentie is buiten scope voor ITEM-0079.
        const scalarVelden = ['bemiddelingspecificatieID', 'leveringsvorm', 'zzpCode',
           'toewijzingIngangsdatum', 'toewijzingEinddatum', 'instelling',
           'uitvoerendZorgkantoor', 'vaststellingMoment', 'percentage',
           'pgbPercentage', 'opname', 'redenIntrekking', 'etmalen',
           'instellingBestemming', 'soortToewijzing'];
        const vendorAgb = where?.instelling?.eq;
        const fixtureAgb = vendorAgb ? getOpvangAgbAlias(vendorAgb) : null;
        if (fixtureAgb && fixtureAgb !== vendorAgb) {
          // Herbouw de where met de fixture-AGB in `instelling.eq`, filter,
          // en herschrijf `instelling` naar de vendor-AGB in de response.
          const patchedWhere = { ...where, instelling: { ...where.instelling, eq: fixtureAgb } };
          const matches = br.bemiddelingspecificaties.filter(bs => matchWhere(bs, patchedWhere, scalarVelden));
          return matches.map(bs => ({ ...bs, instelling: vendorAgb }));
        }
        return br.bemiddelingspecificaties.filter(bs => matchWhere(bs, where, scalarVelden));
      },
      overdracht() { return []; },
      regiehouder(_, { where }) {
        // ITEM-0082 AC-7 — analoog aan de bemiddelingspecificatie-resolver
        // past de regiehouder-resolver de opvang-AGB-alias toe: bij een
        // actieve run met alias `vendorAgb → fixtureAgb` filtert de resolver
        // intern op `fixtureAgb` en herschrijft `instelling` in de response
        // terug naar `vendorAgb`. Nested `Bemiddeling.regiehouder` blijft
        // alias-blind (buiten scope). Cleanup: de gedeelde `opvangAgbAliases`
        // Map wordt in het `finally`-blok van `voerOpvangRunUit` gewist —
        // dezelfde alias-API dus symmetrisch met de bemspec-resolver.
        const scalarVelden = ['regiehouderID', 'instelling', 'ingangsdatum', 'einddatum', 'regierol'];
        const vendorAgb = where?.instelling?.eq;
        const fixtureAgb = vendorAgb ? getOpvangAgbAlias(vendorAgb) : null;
        if (fixtureAgb && fixtureAgb !== vendorAgb) {
          const patchedWhere = { ...where, instelling: { ...where.instelling, eq: fixtureAgb } };
          const matches = br.regiehouders.filter(r => matchWhere(r, patchedWhere, scalarVelden));
          return matches.map(r => ({ ...r, instelling: vendorAgb }));
        }
        return br.regiehouders.filter(r => matchWhere(r, where, scalarVelden));
      },
    },
    Bemiddeling: {
      client(parent) {
        return clientById.get(parent.clientID) || null;
      },
      bemiddelingspecificatie(parent) {
        return br.bemiddelingspecificaties.filter(bs => bs.bemiddelingID === parent.bemiddelingID);
      },
      regiehouder(parent) {
        return br.regiehouders.filter(r => r.bemiddelingID === parent.bemiddelingID);
      },
      overdracht() { return null; },
    },
    Bemiddelingspecificatie: {
      bemiddeling(parent) {
        return bemById.get(parent.bemiddelingID) || null;
      },
      overdrachtspecificatie() { return null; },
    },
    Regiehouder: {
      bemiddeling(parent) {
        return bemById.get(parent.bemiddelingID) || null;
      },
    },
    Client: {
      bemiddeling(parent) {
        return br.bemiddelingen.filter(b => b.clientID === parent.clientID);
      },
      contactpersoon() { return []; },
      contactgegevens() { return []; },
    },
  };
}

// IR-resolvers
function irResolvers() {
  return {
    Query: {
      wlzIndicatie(_, { where }) {
        return ir.records.filter(r => matchWhere(r, where,
          ['wlzindicatieID', 'initieelVerantwoordelijkZorgkantoor',
           'bsn', 'besluitnummer', 'afgiftedatum', 'ingangsdatum']));
      },
    },
    WlzIndicatie: {
      client(parent) {
        const c = parent._client;
        if (!c) return null;
        return {
          clientID: c.clientID,
          bsn: c.bsn,
          geheimeClient: '2',              // COD260: 2 = Nee
          geboorteDatum: c.geboortedatum,
          geboortedatumGebruik: null,
          geslacht: c.geslacht,
          burgerlijkeStaat: null,
          geslachtsnaam: c.geslachtsnaam,
          voorvoegselGeslachtsnaam: c.voorvoegselGeslachtsnaam || null,
          partnernaam: null,
          voorvoegselPartnernaam: null,
          voornamen: c.voornamen,
          roepnaam: null,
          voorletters: c.voorletters,
          naamGebruik: '1',                // COD700: 1 = Eigen naam
          leefeenheid: '1',                // COD478; verplicht in het echte IR
          agbcodeHuisarts: null,
          communicatieVorm: null,
          taal: null,                      // GGR0003: alleen bij communicatieVorm '1'
          commentaar: null,
          contactPersoon: [],
          contactGegevens: [],
        };
      },
    },
    Grondslag: {
      // 'id' deprecated → gebruik grondslagID
    },
    GeindiceerdZorgzwaartepakket: {
      // idem — het veld heet geindiceerdZorgzwaartepakketID
    },
  };
}

// LR-resolvers
function lrResolvers() {
  const clientById = new Map(lr.clients.map(c => [c.clientID, c]));
  const levById    = new Map(lr.leveringen.map(l => [l.leveringID, l]));

  return {
    Query: {
      levering(_, { where }) {
        return lr.leveringen.filter(l => matchWhere(l, where,
          ['leveringID', 'bemiddelingspecificatieID', 'clientID']));
      },
      leveringperiode(_, { where }) {
        return lr.leveringperiodes.filter(lp => matchWhere(lp, where,
          ['leveringperiodeID', 'leveringID', 'ingangsdatum',
           'vaststellingMoment', 'sleuteldatum', 'einddatum',
           'beeindigingReden', 'aanbiederBestemming']));
      },
      behandelingperiode(_, { where }) {
        return lr.behandelingperiodes.filter(bhp => matchWhere(bhp, where,
          ['behandelingperiodeID', 'leveringperiodeID']));
      },
      uitstelperiode(_, { where }) {
        return lr.uitstelperiodes.filter(u => matchWhere(u, where,
          ['uitstelperiodeID', 'leveringID', 'ingangsdatum',
           'vaststellingMoment', 'reden', 'leveringsstatus',
           'leveringsstatusClassificatie', 'einddatum']));
      },
      afstel() { return []; },
      verzoek(_, { where }) {
        return lr.verzoeken.filter(v => matchWhere(v, where,
          ['verzoekID', 'leveringID', 'verzoekdatum', 'product',
           'toewijzingSoort', 'leveringsvorm', 'volume', 'eenheid',
           'frequentie', 'doelmatig', 'toeslagreden', 'verantwoord']));
      },
      verzoekAanbieder(_, { where }) {
        return lr.verzoekAanbieders.filter(a => matchWhere(a, where,
          ['verzoekAanbiederID', 'verzoekID', 'aanbieder',
           'toewijzingIngangsdatum', 'toewijzingEinddatum',
           'toewijzingPercentage', 'opname', 'regiehouder']));
      },
    },
    Levering: {
      client(parent) {
        return clientById.get(parent.clientID) || null;
      },
      leveringperiodes(parent, { where }) {
        return lr.leveringperiodes.filter(lp =>
          lp.leveringID === parent.leveringID &&
          matchWhere(lp, where, ['leveringperiodeID', 'leveringID',
            'ingangsdatum', 'vaststellingMoment', 'sleuteldatum',
            'einddatum', 'beeindigingReden', 'aanbiederBestemming']));
      },
      uitstelperiodes(parent, { where }) {
        return lr.uitstelperiodes.filter(u =>
          u.leveringID === parent.leveringID &&
          matchWhere(u, where, ['uitstelperiodeID', 'leveringID',
            'ingangsdatum', 'vaststellingMoment', 'reden',
            'leveringsstatus', 'leveringsstatusClassificatie', 'einddatum']));
      },
      afstel() { return null; },
      verzoeken(parent, { where }) {
        return lr.verzoeken.filter(v =>
          v.leveringID === parent.leveringID &&
          matchWhere(v, where, ['verzoekID', 'leveringID', 'verzoekdatum',
            'product', 'toewijzingSoort', 'leveringsvorm', 'volume', 'eenheid',
            'frequentie', 'doelmatig', 'toeslagreden', 'verantwoord']));
      },
    },
    Leveringperiode: {
      behandelingperiodes(parent) {
        return lr.behandelingperiodes.filter(bhp => bhp.leveringperiodeID === parent.leveringperiodeID);
      },
      // ITEM-0187 H1-B: SDL declareert Leveringperiode.levering als
      // `Levering!` (non-null). Retourneer daarom altijd de levering die
      // hoort bij parent.leveringID, ongeacht een filter-mismatch op het
      // `where`-argument. Null-teruggeven schendt de non-null-declaratie
      // en wist door GraphQL-null-propagatie de gehele response. De filter-
      // parameter is bij een to-one-relatie in de mock niet betekenisvol:
      // er is precies één levering per LP en die staat vast via de FK.
      // Consumers die op filter-mismatch willen reageren zijn zelf
      // verantwoordelijk (waardoor de query-vorm blijft werken).
      levering(parent /*, { where } */) {
        return levById.get(parent.leveringID);
      },
    },
    BehandelingPeriode: {
      leveringperiode(parent) {
        return lr.leveringperiodes.find(lp => lp.leveringperiodeID === parent.leveringperiodeID) || null;
      },
    },
    Uitstelperiode: {
      levering(parent) {
        return levById.get(parent.leveringID) || null;
      },
    },
    Afstel: {
      levering(parent) {
        return levById.get(parent.leveringID) || null;
      },
    },
    Verzoek: {
      levering(parent) {
        return levById.get(parent.leveringID) || null;
      },
      verzoekAanbieders(parent) {
        return lr.verzoekAanbieders.filter(a => a.verzoekID === parent.verzoekID);
      },
    },
    VerzoekAanbieder: {
      verzoek(parent) {
        return lr.verzoeken.find(v => v.verzoekID === parent.verzoekID) || null;
      },
    },
    Client: {
      leveringen(parent) {
        return lr.leveringen.filter(l => l.clientID === parent.clientID);
      },
    },
  };
}

// ── Schema-bouwer ────────────────────────────────────────────────────
function buildMockSchema(register) {
  const bestandsnaam = `${register}.graphql`;
  const volledig = path.join(SCHEMAS_DIR, bestandsnaam);
  if (!fs.existsSync(volledig)) {
    throw new Error(`Mock-SDL ontbreekt: ${bestandsnaam}`);
  }
  const typeDefs = fs.readFileSync(volledig, 'utf8');
  let resolvers;
  switch (register) {
    case 'br': resolvers = brResolvers(); break;
    case 'ir': resolvers = irResolvers(); break;
    case 'lr': resolvers = lrResolvers(); break;
    default:
      throw new Error(`Onbekend register: ${register}`);
  }
  return makeExecutableSchema({ typeDefs, resolvers });
}

// ── Registry ─────────────────────────────────────────────────────────
const REGISTERS = ['br', 'ir', 'lr'];
const cache = {};

function prepareAll() {
  for (const r of REGISTERS) {
    cache[r] = buildMockSchema(r);
  }
  return cache;
}

function getSchema(register) {
  if (!REGISTERS.includes(register)) return null;
  if (!cache[register]) cache[register] = buildMockSchema(register);
  return cache[register];
}

// ── Express-handler ─────────────────────────────────────────────────
async function handleMockRequest(req, res) {
  const register = req.params.register;
  const schema = getSchema(register);
  if (!schema) {
    return res.status(400).json({
      errors: [{ message: `Onbekend register '${register}'. Verwacht: br | ir | lr.` }],
    });
  }

  const { query, variables, operationName } = req.body || {};
  if (!query || typeof query !== 'string') {
    return res.status(400).json({
      errors: [{ message: 'GraphQL body verplicht: { query: string, variables?, operationName? }' }],
    });
  }

  try {
    const result = await graphql({
      schema,
      source: query,
      variableValues: variables || undefined,
      operationName: operationName || undefined,
    });
    return res.json(result);
  } catch (err) {
    return res.status(500).json({
      errors: [{ message: `Mock-GraphQL fout: ${err.message}` }],
    });
  }
}

function mount(app) {
  prepareAll();
  for (const r of REGISTERS) {
    app.post(`/mock/${r}/graphql`, (req, res) => {
      req.params.register = r;
      return handleMockRequest(req, res);
    });
  }
}

module.exports = {
  buildMockSchema,
  getSchema,
  prepareAll,
  handleMockRequest,
  mount,
  REGISTERS,
  matchScalarFilter,
  matchWhere,
  // ITEM-0079: alias-API voor opvang-runner
  registerOpvangAgbAlias,
  clearOpvangAgbAlias,
  getOpvangAgbAlias,
  _resetOpvangAgbAliases,
};
