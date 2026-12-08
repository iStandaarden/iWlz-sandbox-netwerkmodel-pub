// db/filterBuilder.js — GraphQL FilterInput naar SQL
// Conform de *FilterInput-types in Bemiddelingregister.graphql (spec v1.1.1)
//
// Ondersteunt:
//   - and/or (ook genest), op entiteit- én op veld-niveau (StringOperationFilterInput)
//   - alle spec-operators, zie SCALAR_OPS en de string-operators hieronder
//   - relatiefilters: een enkelvoudige relatie (bijv. Bemiddelingspecificatie.bemiddeling)
//     en een lijstrelatie met some/all/none/any (bijv. Bemiddeling.bemiddelingspecificatie),
//     vertaald naar EXISTS-subqueries
//
// Fail-closed: een filterveld of operator die hier niet vertaald kan worden
// geeft een fout (BAD_USER_INPUT), nooit een stil genegeerde voorwaarde.
// Voorheen werd een onbekend veld overgeslagen. Daardoor matchten de PIP-
// queries van de PDP (bijv. LRA0002: bemiddelingspecificatie met
// bemiddeling.verantwoordelijkZorgkantoor = uzovi) op elke bestaande
// bemiddelingspecificatie, en kreeg elk zorgkantoor toegang.
//
// Spec operators mapping:
//   eq  → =        neq  → !=       gt  → >        ngt  → <=
//   gte → >=       ngte → <        lt  → <        nlt  → >=
//   lte → <=       nlte → >        in  → IN       nin  → NOT IN
//   contains → LIKE '%...%'        ncontains → NOT LIKE '%...%'
//   startsWith → LIKE '...%'       nstartsWith → NOT LIKE '...%'
//   endsWith → LIKE '%...'         nendsWith → NOT LIKE '%...'
'use strict';

const { GraphQLError } = require('graphql');

const SCALAR_OPS = {
  eq:   '=',
  neq:  '!=',
  gt:   '>',
  ngt:  '<=',   // not greater than
  gte:  '>=',
  ngte: '<',    // not greater than or equal
  lt:   '<',
  nlt:  '>=',   // not less than
  lte:  '<=',
  nlte: '>',    // not less than or equal
};

const LIKE_OPS = {
  contains:    ['LIKE',     (v) => `%${v}%`],
  ncontains:   ['NOT LIKE', (v) => `%${v}%`],
  startsWith:  ['LIKE',     (v) => `${v}%`],
  nstartsWith: ['NOT LIKE', (v) => `${v}%`],
  endsWith:    ['LIKE',     (v) => `%${v}`],
  nendsWith:   ['NOT LIKE', (v) => `%${v}`],
};

// ─── Kolom-maps per entiteit (GQL-veld → kolom, zie migrations/001_initial.sql) ──

const BEMIDDELING_COLUMNS = {
  bemiddelingID:                    'bemiddeling_id',
  wlzIndicatieID:                   'wlz_indicatie_id',
  verantwoordelijkZorgkantoor:      'verantwoordelijk_zorgkantoor',
  verantwoordelijkheidIngangsdatum: 'verantwoordelijkheid_ingangsdatum',
  verantwoordelijkheidEinddatum:    'verantwoordelijkheid_einddatum',
};

const SPEC_COLUMNS = {
  bemiddelingspecificatieID: 'bemiddelingspecificatie_id',
  bemiddelingID:             'bemiddeling_id',
  leveringsvorm:             'leveringsvorm',
  zzpCode:                   'zzp_code',
  toewijzingIngangsdatum:    'toewijzing_ingangsdatum',
  toewijzingEinddatum:       'toewijzing_einddatum',
  instelling:                'instelling',
  uitvoerendZorgkantoor:     'uitvoerend_zorgkantoor',
  vaststellingMoment:        'vaststelling_moment',
  percentage:                'percentage',
  pgbPercentage:             'pgb_percentage',
  opname:                    'opname',
  redenIntrekking:           'reden_intrekking',
  etmalen:                   'etmalen',
  instellingBestemming:      'instelling_bestemming',
  soortToewijzing:           'soort_toewijzing',
};

const OVERDRACHT_COLUMNS = {
  overdrachtID:                'overdracht_id',
  bemiddelingID:               'bemiddeling_id',
  verantwoordelijkZorgkantoor: 'verantwoordelijk_zorgkantoor',
  overdrachtDatum:             'overdrachtdatum',
  verhuisDatum:                'verhuisdatum',
  vaststellingMoment:          'vaststelling_moment',
};

const OVERDRACHTSPECIFICATIE_COLUMNS = {
  overdrachtspecificatieID:           'overdrachtspecificatie_id',
  bemiddelingspecificatieID:          'bemiddelingspecificatie_id',
  leveringsstatus:                    'leveringsstatus',
  leveringsstatusClassificatie:       'leveringsstatus_classificatie',
  oorspronkelijkeToewijzingEinddatum: 'oorspronkelijke_toewijzing_einddatum',
};

const CLIENT_COLUMNS = {
  clientID:         'client_id',
  bsn:              'bsn',
  leefeenheid:      'leefeenheid',
  huisarts:         'huisarts',
  communicatievorm: 'communicatievorm',
  taal:             'taal',
};

const CONTACTPERSOON_COLUMNS = {
  contactpersoonID:         'contactpersoon_id',
  relatienummer:            'relatienummer',
  volgorde:                 'volgorde',
  soortRelatie:             'soort_relatie',
  rol:                      'rol',
  relatie:                  'relatie',
  geslachtsnaam:            'geslachtsnaam',
  voorvoegselGeslachtsnaam: 'voorvoegsel_geslachtsnaam',
  partnernaam:              'partnernaam',
  voorvoegselPartnernaam:   'voorvoegsel_partnernaam',
  voornamen:                'voornamen',
  voorletters:              'voorletters',
  roepnaam:                 'roepnaam',
  naamgebruik:              'naamgebruik',
  geslacht:                 'geslacht',
  geboortedatum:            'geboortedatum',
  geboortedatumgebruik:     'geboortedatumgebruik',
  ingangsdatum:             'ingangsdatum',
  einddatum:                'einddatum',
};

const CONTACTGEGEVENS_COLUMNS = {
  clientContactgegevensID:         'contactgegevens_id',
  contactpersoonContactgegevensID: 'contactgegevens_id',
  adressoort:                      'adressoort',
  straatnaam:                      'straatnaam',
  huisnummer:                      'huisnummer',
  huisletter:                      'huisletter',
  huisnummertoevoeging:            'huisnummertoevoeging',
  postcode:                        'postcode',
  plaatsnaam:                      'plaatsnaam',
  land:                            'land',
  aanduidingWoonadres:             'aanduiding_woonadres',
  emailadres:                      'emailadres',
  telefoonnummer01:                'telefoonnummer_01',
  landnummer01:                    'landnummer_01',
  telefoonnummer02:                'telefoonnummer_02',
  landnummer02:                    'landnummer_02',
  ingangsdatum:                    'ingangsdatum',
  einddatum:                       'einddatum',
};

const REGIEHOUDER_COLUMNS = {
  regiehouderID: 'regiehouder_id',
  bemiddelingID: 'bemiddeling_id',
  instelling:    'instelling',
  ingangsdatum:  'ingangsdatum',
  einddatum:     'einddatum',
  regierol:      'regierol',
};

// ─── Entiteiten en relaties ────────────────────────────────────────────────────
// koppeling: [kolom in de buitenste rij, kolom in de gerelateerde rij].
// lijst: true voor ListFilterInputTypeOf*-relaties (some/all/none/any).

const rel = (entiteit, buiten, binnen, lijst = false) => ({ entiteit, koppeling: [buiten, binnen], lijst });

const ENTITEITEN = {
  bemiddeling: {
    tabel: 'bemiddeling', kolommen: BEMIDDELING_COLUMNS,
    relaties: {
      client:                  rel('client', 'client_id', 'client_id'),
      bemiddelingspecificatie: rel('bemiddelingspecificatie', 'bemiddeling_id', 'bemiddeling_id', true),
      overdracht:              rel('overdracht', 'bemiddeling_id', 'bemiddeling_id'),
      regiehouder:             rel('regiehouder', 'bemiddeling_id', 'bemiddeling_id', true),
    },
  },
  bemiddelingspecificatie: {
    tabel: 'bemiddelingspecificatie', kolommen: SPEC_COLUMNS,
    relaties: {
      bemiddeling:            rel('bemiddeling', 'bemiddeling_id', 'bemiddeling_id'),
      overdrachtspecificatie: rel('overdrachtspecificatie', 'bemiddelingspecificatie_id', 'bemiddelingspecificatie_id'),
    },
  },
  overdracht: {
    tabel: 'overdracht', kolommen: OVERDRACHT_COLUMNS,
    relaties: {
      overdrachtspecificatie: rel('overdrachtspecificatie', 'overdracht_id', 'overdracht_id', true),
      bemiddeling:            rel('bemiddeling', 'bemiddeling_id', 'bemiddeling_id'),
    },
  },
  overdrachtspecificatie: {
    tabel: 'overdrachtspecificatie', kolommen: OVERDRACHTSPECIFICATIE_COLUMNS,
    relaties: {
      overdracht:              rel('overdracht', 'overdracht_id', 'overdracht_id'),
      bemiddelingspecificatie: rel('bemiddelingspecificatie', 'bemiddelingspecificatie_id', 'bemiddelingspecificatie_id'),
    },
  },
  regiehouder: {
    tabel: 'regiehouder', kolommen: REGIEHOUDER_COLUMNS,
    relaties: { bemiddeling: rel('bemiddeling', 'bemiddeling_id', 'bemiddeling_id') },
  },
  client: {
    tabel: 'client', kolommen: CLIENT_COLUMNS,
    relaties: {
      bemiddeling:     rel('bemiddeling', 'client_id', 'client_id', true),
      contactgegevens: rel('contactgegevens', 'client_id', 'client_id', true),
      contactpersoon:  rel('contactpersoon', 'client_id', 'client_id', true),
    },
  },
  contactpersoon: {
    tabel: 'contactpersoon', kolommen: CONTACTPERSOON_COLUMNS,
    relaties: {
      client:          rel('client', 'client_id', 'client_id'),
      contactgegevens: rel('contactgegevens', 'contactpersoon_id', 'contactpersoon_id', true),
    },
  },
  // Client- en ContactpersoonContactgegevens delen de tabel contactgegevens
  contactgegevens: {
    tabel: 'contactgegevens', kolommen: CONTACTGEGEVENS_COLUMNS,
    relaties: {
      client:         rel('client', 'client_id', 'client_id'),
      contactpersoon: rel('contactpersoon', 'contactpersoon_id', 'contactpersoon_id'),
    },
  },
};

function filterFout(bericht) {
  return new GraphQLError(`Filter niet ondersteund: ${bericht}`, { extensions: { code: 'BAD_USER_INPUT' } });
}

// ─── Vertaling ────────────────────────────────────────────────────────────────
// ctx: { params, offset, aliasNr }. Elke functie geeft een SQL-expressie terug,
// of '' als het filter geen voorwaarde oplegt.

function param(ctx, waarde) {
  ctx.params.push(waarde);
  return `$${ctx.offset + ctx.params.length - 1}`;
}

function logisch(lijst, verbinding, vertaal, pad) {
  if (!Array.isArray(lijst)) throw filterFout(`${pad} verwacht een lijst`);
  // Een leeg deelfilter is altijd waar. Bij OR blijft het als TRUE staan, zodat
  // de parameters van de andere takken in de SQL blijven voorkomen.
  const delen = lijst.map(vertaal).map((d) => (d || (verbinding === 'OR' ? 'TRUE' : '')));
  const gevuld = delen.filter(Boolean);
  if (!gevuld.length) return verbinding === 'OR' ? 'FALSE' : '';
  return `(${gevuld.join(` ${verbinding} `)})`;
}

function vertaalVeld(ops, kolom, ctx, pad) {
  if (typeof ops !== 'object' || Array.isArray(ops)) throw filterFout(`${pad} verwacht een operator-object`);
  const delen = [];
  for (const [op, waarde] of Object.entries(ops)) {
    if (waarde === undefined) continue;
    const opPad = `${pad}.${op}`;

    if (op === 'and' || op === 'or') {
      if (waarde === null) continue;
      const d = logisch(waarde, op.toUpperCase(), (sub) => vertaalVeld(sub, kolom, ctx, opPad), opPad);
      if (d) delen.push(d);
      continue;
    }

    if (waarde === null) {
      if (op === 'eq') delen.push(`${kolom} IS NULL`);
      else if (op === 'neq') delen.push(`${kolom} IS NOT NULL`);
      else throw filterFout(`${opPad}: null alleen bij eq/neq`);
      continue;
    }
    if (SCALAR_OPS[op]) { delen.push(`${kolom} ${SCALAR_OPS[op]} ${param(ctx, waarde)}`); continue; }
    if (op === 'in' || op === 'nin') {
      if (!Array.isArray(waarde)) throw filterFout(`${opPad} verwacht een lijst`);
      if (!waarde.length) { delen.push(op === 'in' ? 'FALSE' : 'TRUE'); continue; }
      const ph = waarde.map((w) => param(ctx, w)).join(',');
      delen.push(`${kolom} ${op === 'in' ? 'IN' : 'NOT IN'} (${ph})`);
      continue;
    }
    if (LIKE_OPS[op]) {
      const [sqlOp, patroon] = LIKE_OPS[op];
      delen.push(`${kolom} ${sqlOp} ${param(ctx, patroon(waarde))}`);
      continue;
    }
    throw filterFout(`operator ${opPad}`);
  }
  return delen.join(' AND ');
}

function subquery(relatie, alias, filter, ctx, pad, negeerFilter = false) {
  const doel = ENTITEITEN[relatie.entiteit];
  const sub = `r${++ctx.aliasNr}`;
  const [buiten, binnen] = relatie.koppeling;
  const koppel = `${sub}.${binnen} = ${alias}.${buiten}`;
  const voorwaarde = filter ? vertaalEntiteit(filter, doel, sub, ctx, pad) : '';
  if (negeerFilter && !voorwaarde) return '';
  const where = !voorwaarde ? koppel
    : negeerFilter ? `${koppel} AND NOT COALESCE((${voorwaarde}), FALSE)`
      : `${koppel} AND (${voorwaarde})`;
  return `EXISTS (SELECT 1 FROM ${doel.tabel} ${sub} WHERE ${where})`;
}

function vertaalRelatie(relatie, waarde, alias, ctx, pad) {
  if (typeof waarde !== 'object' || Array.isArray(waarde)) throw filterFout(`${pad} verwacht een filter-object`);
  if (!relatie.lijst) return subquery(relatie, alias, waarde, ctx, pad);

  const delen = [];
  for (const [op, sub] of Object.entries(waarde)) {
    if (sub === undefined || sub === null) continue;
    const opPad = `${pad}.${op}`;
    if (op === 'some') delen.push(subquery(relatie, alias, sub, ctx, opPad));
    else if (op === 'none') delen.push(`NOT ${subquery(relatie, alias, sub, ctx, opPad)}`);
    else if (op === 'all') {
      // all: geen gerelateerde rij die niet aan het filter voldoet (leeg filter = altijd waar)
      const s = subquery(relatie, alias, sub, ctx, opPad, true);
      if (s) delen.push(`NOT ${s}`);
    } else if (op === 'any') delen.push(sub ? subquery(relatie, alias, null, ctx, opPad) : `NOT ${subquery(relatie, alias, null, ctx, opPad)}`);
    else throw filterFout(`operator ${opPad}`);
  }
  return delen.join(' AND ');
}

function vertaalEntiteit(where, entiteit, alias, ctx, pad) {
  if (typeof where !== 'object' || where === null || Array.isArray(where)) {
    throw filterFout(`${pad || 'where'} verwacht een filter-object`);
  }
  const delen = [];
  for (const [sleutel, waarde] of Object.entries(where)) {
    if (waarde === undefined || waarde === null) continue;
    const veldPad = pad ? `${pad}.${sleutel}` : sleutel;

    if (sleutel === 'and' || sleutel === 'or') {
      const d = logisch(waarde, sleutel.toUpperCase(), (sub) => vertaalEntiteit(sub, entiteit, alias, ctx, veldPad), veldPad);
      if (d) delen.push(d);
      continue;
    }
    const kolom = entiteit.kolommen[sleutel];
    if (kolom) {
      const d = vertaalVeld(waarde, alias ? `${alias}.${kolom}` : kolom, ctx, veldPad);
      if (d) delen.push(d);
      continue;
    }
    const relatie = entiteit.relaties && entiteit.relaties[sleutel];
    if (relatie) {
      if (!alias) throw filterFout(`${veldPad}: relatiefilter vereist een tabel-alias`);
      const d = vertaalRelatie(relatie, waarde, alias, ctx, veldPad);
      if (d) delen.push(d);
      continue;
    }
    throw filterFout(`veld ${veldPad}`);
  }
  return delen.join(' AND ');
}

/**
 * Bouw een SQL WHERE clause + params uit een GraphQL FilterInput object.
 *
 * @param {Object} where - GraphQL FilterInput object
 * @param {string|Object} entiteit - sleutel uit ENTITEITEN (met relaties), of een
 *   kolom-map { gqlVeld: kolom } (alleen kolommen, geen relaties)
 * @param {string} tableAlias - SQL tabel-alias (bijv. 'bs'); nodig voor relatiefilters
 * @param {number} paramOffset - nummer van de eerste $-parameter
 * @returns {{ clause: string, params: any[] }}
 * @throws {GraphQLError} BAD_USER_INPUT bij een veld of operator die niet vertaald kan worden
 */
function buildWhereClause(where, entiteit, tableAlias = '', paramOffset = 1) {
  if (!where || typeof where !== 'object') return { clause: '', params: [] };
  const model = typeof entiteit === 'string' ? ENTITEITEN[entiteit] : { kolommen: entiteit, relaties: {} };
  if (!model) throw new Error(`Onbekende entiteit: ${entiteit}`);
  const ctx = { params: [], offset: paramOffset, aliasNr: 0 };
  const clause = vertaalEntiteit(where, model, tableAlias, ctx, '');
  return { clause, params: clause ? ctx.params : [] };
}

module.exports = {
  buildWhereClause,
  ENTITEITEN,
  BEMIDDELING_COLUMNS,
  SPEC_COLUMNS,
  OVERDRACHT_COLUMNS,
  CONTACTPERSOON_COLUMNS,
  CONTACTGEGEVENS_COLUMNS,
  REGIEHOUDER_COLUMNS,
};
