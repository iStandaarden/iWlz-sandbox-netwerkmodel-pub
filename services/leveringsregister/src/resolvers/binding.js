// resolvers/binding.js — where-filters volledig toepassen en de koppeling
// aan de bemiddelingspecificatie afdwingen
//
// De PDP beslist bij een zorgkantoor op de bemiddelingspecificatieID uit de
// query (LRA0001/LRA0002/LRA0004, PIP-check in het BR). Bij QLR-0004/0006/
// 0007/0008/0010-ZK zoekt de root het record op zijn eigen ID; de
// bemiddelingspecificatieID staat alleen op het geneste veld
// levering(where: { bemiddelingspecificatieID }). Het register moet dan zelf
// nagaan dat het record bij díe bemiddelingspecificatie hoort: "alleen
// toegang tot gegevens van de Leveringsperiode ... waaraan de
// Leveringsperiode via Levering is gekoppeld" (UCLR-0006-toegangscontrole,
// idem UCLR-0004/0007/0008/0010). Anders leest een zorgkantoor met zijn
// eigen bemiddelingspecificatieID elk record waarvan het het ID kent.
//
// Daarnaast koos elke root-resolver één where-sleutel en negeerde de rest.
// Nu gelden alle sleutels (AND); een sleutel of operator die de resolver
// niet kan toepassen geeft BAD_USER_INPUT in plaats van stil te verdwijnen.

'use strict';

const { GraphQLError, valueFromASTUntyped } = require('graphql');

function filterFout(bericht) {
  return new GraphQLError(`Filter niet ondersteund: ${bericht}`, { extensions: { code: 'BAD_USER_INPUT' } });
}

/**
 * Leest de where van een root-query: alleen { veld: { eq } } op de velden in
 * `kolommen` ({ gqlVeld: kolom }). Geeft [[kolom, waarde], ...] terug.
 */
function eqFilters(where, kolommen) {
  const uit = [];
  for (const [veld, ops] of Object.entries(where || {})) {
    if (ops === undefined || ops === null) continue;
    const kolom = kolommen[veld];
    if (!kolom) throw filterFout(`veld ${veld}`);
    for (const [op, waarde] of Object.entries(ops)) {
      if (waarde === undefined) continue;
      if (op !== 'eq' || waarde === null) throw filterFout(`operator ${veld}.${op}`);
      uit.push([kolom, waarde]);
    }
  }
  return uit;
}

const voldoet = (row, filters) => filters.every(([kolom, waarde]) => row && String(row[kolom]) === String(waarde));

// Waarde die nooit gelijk is aan een echte bemiddelingspecificatieID.
const ONBEPAALD = Symbol('bemiddelingspecificatieID onbepaald');

/**
 * Alle bemiddelingspecificatieID's uit levering(where: { bemiddelingspecificatieID: { eq } })
 * in de selectie van het root-veld, op elke diepte (QLR-0010-ZK: onder leveringperiode).
 *
 * graphql 17: info.variableValues is { sources, coerced }; de waarden staan in
 * .coerced (in graphql 16 was het de map zelf). Fail-closed: staat er een
 * bemiddelingspecificatieID in de query die niet te bepalen is, dan geeft dit
 * ONBEPAALD terug, zodat bindAanSpec niets doorlaat in plaats van de binding
 * stil over te slaan.
 */
function specIdsUitSelectie(info) {
  const variabelen = info?.variableValues?.coerced ?? info?.variableValues ?? {};
  const ids = new Set();
  const fragmenten = new Set();
  const loop = (selectionSet) => {
    for (const sel of selectionSet?.selections || []) {
      if (sel.kind === 'FragmentSpread') {
        if (fragmenten.has(sel.name.value)) continue;
        fragmenten.add(sel.name.value);
        loop(info.fragments?.[sel.name.value]?.selectionSet);
        continue;
      }
      if (sel.kind === 'Field' && sel.name.value === 'levering') {
        const arg = (sel.arguments || []).find((a) => a.name.value === 'where');
        const where = arg && valueFromASTUntyped(arg.value, variabelen);
        if (where && 'bemiddelingspecificatieID' in where) {
          const id = where.bemiddelingspecificatieID?.eq;
          ids.add(id === undefined || id === null || id === '' ? ONBEPAALD : String(id));
        }
      }
      loop(sel.selectionSet);
    }
  };
  for (const node of info?.fieldNodes || []) loop(node.selectionSet);
  return [...ids];
}

/**
 * Houdt alleen de rijen over waarvan de levering bij elke bemiddelingspecificatieID
 * uit de selectie hoort. leveringVan(row) geeft de levering-rij (of null).
 */
async function bindAanSpec(rows, info, leveringVan) {
  const ids = specIdsUitSelectie(info);
  if (!ids.length) return rows;
  const uit = [];
  for (const row of rows) {
    const lev = await leveringVan(row);
    if (lev && ids.every((id) => id === String(lev.bemiddelingspecificatie_id))) uit.push(row);
  }
  return uit;
}

module.exports = { eqFilters, voldoet, specIdsUitSelectie, bindAanSpec, filterFout, ONBEPAALD };
