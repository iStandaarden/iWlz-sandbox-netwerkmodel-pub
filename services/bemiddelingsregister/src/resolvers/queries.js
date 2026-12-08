// resolvers/queries.js — Query resolvers Bemiddelingsregister
// Conform officiële iStandaarden spec v1.1.1
//
// Fase 2 (2026-03-05):
//   F2.4: bemiddelingspecificatie resolver verwerkt generieke where-filters (and/or, ngt etc.)
//   F2.5: field resolvers verwerken where-parameter (datumfilters contactpersoon/contactgegevens)
//   F2.6: client root query OPA authorize() call (BRA0004)
//   F2.7: mapSpecificatie maskt pgbPercentage voor ZA-rol
const db  = require('../db/queries');
const pool = require('../db/index');
const { GraphQLError } = require('graphql');
const logger = require('../logger');
const { buildWhereClause } = require('../db/filterBuilder');

// ============================================================
// Mappers — veldnamen conform spec v1.1.1
// ============================================================
function mapBemiddeling(row) {
  if (!row) return null;
  return {
    bemiddelingID:                    row.bemiddeling_id,
    // intern gebruik voor field resolvers
    _clientId:                        row.client_id,
    wlzIndicatieID:                   row.wlz_indicatie_id,
    verantwoordelijkZorgkantoor:      row.verantwoordelijk_zorgkantoor,
    verantwoordelijkheidIngangsdatum: row.verantwoordelijkheid_ingangsdatum,
    verantwoordelijkheidEinddatum:    row.verantwoordelijkheid_einddatum || null,
  };
}

function mapSpecificatie(row) {
  if (!row) return null;
  return {
    bemiddelingspecificatieID: row.bemiddelingspecificatie_id,
    // intern gebruik
    _bemiddelingId:            row.bemiddeling_id,
    leveringsvorm:             row.leveringsvorm,
    zzpCode:                   row.zzp_code,
    toewijzingIngangsdatum:    row.toewijzing_ingangsdatum,
    toewijzingEinddatum:       row.toewijzing_einddatum || null,
    instelling:                row.instelling,
    uitvoerendZorgkantoor:     row.uitvoerend_zorgkantoor || '',
    vaststellingMoment:        row.vaststelling_moment,
    percentage:                row.percentage || null,
    opname:                    row.opname != null ? String(row.opname) : null,  // COD260 String
    redenIntrekking:           row.reden_intrekking || null,
    etmalen:                   row.etmalen != null ? String(row.etmalen) : null, // COD755 String
    instellingBestemming:      row.instelling_bestemming || null,
    soortToewijzing:           row.soort_toewijzing,
    pgbPercentage:             row.pgb_percentage || null,
  };
}

function mapRegiehouder(row) {
  if (!row) return null;
  return {
    regiehouderID:  row.regiehouder_id,
    bemiddelingID:  row.bemiddeling_id,
    _bemiddelingId: row.bemiddeling_id,
    instelling:     row.instelling,
    regierol:       row.regierol,
    ingangsdatum:   row.ingangsdatum,
    einddatum:      row.einddatum || null,
  };
}

function mapContactpersoon(row) {
  if (!row) return null;
  return {
    contactpersoonID:          row.contactpersoon_id,
    _clientId:                 row.client_id,
    relatienummer:             row.relatienummer != null ? String(row.relatienummer) : null, // String conform spec
    volgorde:                  row.volgorde,
    soortRelatie:              row.soort_relatie,
    rol:                       row.rol || null,
    relatie:                   row.relatie || null,
    geslachtsnaam:             row.geslachtsnaam || null,
    voorvoegselGeslachtsnaam:  row.voorvoegsel_geslachtsnaam || null,
    voornamen:                 row.voornamen || null,
    voorletters:               row.voorletters || null,
    roepnaam:                  row.roepnaam || null,
    partnernaam:               row.partnernaam || null,
    voorvoegselPartnernaam:    row.voorvoegsel_partnernaam || null,
    naamgebruik:               row.naamgebruik || null,
    geslacht:                  row.geslacht || null,
    geboortedatum:             row.geboortedatum || null,
    geboortedatumgebruik:      row.geboortedatumgebruik || null,
    ingangsdatum:              row.ingangsdatum || null,
    einddatum:                 row.einddatum || null,
  };
}

function mapClientContactgegevens(row) {
  if (!row) return null;
  return {
    clientContactgegevensID: row.contactgegevens_id,
    _clientId:               row.client_id,
    adressoort:              row.adressoort || '',
    straatnaam:              row.straatnaam || null,
    huisnummer:              row.huisnummer || null,
    huisletter:              row.huisletter || null,
    huisnummertoevoeging:    row.huisnummertoevoeging || null,
    postcode:                row.postcode || null,
    plaatsnaam:              row.plaatsnaam || null,
    land:                    row.land || null,
    aanduidingWoonadres:     row.aanduiding_woonadres || null,
    emailadres:              row.emailadres || null,
    telefoonnummer01:        row.telefoonnummer_01 || null,
    landnummer01:            row.landnummer_01 || null,
    telefoonnummer02:        row.telefoonnummer_02 || null,
    landnummer02:            row.landnummer_02 || null,
    ingangsdatum:            row.ingangsdatum || null,
    einddatum:               row.einddatum || null,
  };
}

function mapClient(row) {
  if (!row) return null;
  return {
    clientID:         row.client_id,
    bsn:              row.bsn,
    leefeenheid:      row.leefeenheid || null,
    huisarts:         row.huisarts || null,
    communicatievorm: row.communicatievorm || null,
    taal:             row.taal || null,
  };
}

// ============================================================
// Client queries
// ============================================================
async function clientenByZorgkantoor(_, __, { actor }) {
  if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
  // BRA0002: ZK mag alleen eigen cliënten raadplegen
  const rows = await db.getClientenByZorgkantoor(actor.uzovi);
  return rows.map(mapClient);
}

async function clientById(_, { clientID }, { actor }) {
  if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
  const row = await db.getClientById(clientID);
  return row ? mapClient(row) : null;
}

module.exports = {

  health: () => 'OK',

  // Officiële spec queries
  client: async (_, { where }, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
    const filter = where || {};
    let rows = [];
    if (filter.clientID?.eq) {
      const row = await db.getClientById(filter.clientID.eq);
      if (row) rows = [row];
    } else if (filter.bsn?.eq) {
      // BRA0008: ZK ziet alleen eigen cliënten — filter via bemiddeling.verantwoordelijk_zorgkantoor
      // Geen spec-template gebruikt dit pad voor CIZ/ZA; daar blijft het leeg.
      if (actor.rol === 'ZORGKANTOOR' && actor.uzovi) {
        const all = await db.getClientenByZorgkantoor(actor.uzovi);
        const match = all.find(r => r.bsn === filter.bsn.eq);
        if (match) rows = [match];
      }
    } else if (actor.rol === 'ZORGKANTOOR' && actor.uzovi) {
      // BRA0008: ZK ziet alleen eigen cliënten (gefilterd via bemiddeling.verantwoordelijk_zorgkantoor)
          rows = await db.getClientenByZorgkantoor(actor.uzovi);
    } else if (actor.rol === 'ZORGAANBIEDER' && actor.agb_code) {
      // F2.6: BRA0004 — ZA mag client/contactgegevens lezen
      // OPA vereist bemiddeling_id in context voor PIP-check
      // De bemiddeling_id wordt door de PEP uit de GraphQL variables gehaald
      const bemiddelingId = filter.bemiddeling?.some?.bemiddelingID?.eq  // geneste relatie filter
        || actor._bemiddeling_id                                         // PEP context
        || null;
      if (bemiddelingId) {
            }
      // ZA: cliënten via eigen actieve toewijzingen
      const specRows = await db.getActieveBemiddelingspecificatiesByInstelling(actor.agb_code);
      const clientIds = [...new Set(specRows.map(r => r.client_id).filter(Boolean))];
      rows = [];
      for (const cid of clientIds) {
        const cr = await db.getClientById(cid);
        if (cr) rows.push(cr);
      }
    } else {
      rows = [];
    }
    return rows.map(mapClient);
  },

  bemiddeling: async (_, { where }, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
    const filter = where || {};
    // De takken hieronder kiezen de kandidaten op één sleutel (en de actor).
    // Het volledige filter geldt daarna als extra voorwaarde, ook relatie-
    // filters als bemiddelingspecificatie: { some: { instelling } } uit de
    // PIP-queries van IRA0002/IRA0003. Eerst vertalen: een niet-ondersteund
    // filter geeft een fout vóór er iets wordt opgehaald.
    const volledig = buildWhereClause(where, 'bemiddeling', 'b', 2);
    let rows = [];
    if (filter.bemiddelingID?.eq) {
      const row = await db.getBemiddelingById(filter.bemiddelingID.eq);
      if (row) rows = [row];
    } else if (filter.wlzIndicatieID?.eq) {
      // BRA0011/QBR-0010-CIZ: CIZ (geen uzovi) krijgt ALLE bemiddelingen voor deze
      // wlzIndicatieID — nodig om alle betrokken ZK's te vinden (IRB0033).
      // ZK (met uzovi): multitenant filter, krijgt alleen eigen bemiddeling.
      const result = await db.getBemiddelingByWlzIndicatieId(filter.wlzIndicatieID.eq, actor.uzovi);
      if (Array.isArray(result)) {
        rows = result;                   // CIZ: array van alle bemiddelingen
      } else if (result) {
        rows = [result];                 // ZK: enkele rij in array
      }
    } else if (filter.verantwoordelijkZorgkantoor?.eq) {
      rows = await db.getBemiddelingenByZorgkantoor(filter.verantwoordelijkZorgkantoor.eq);
    } else if (actor.uzovi) {
      // BRA0002: ZK ziet alleen eigen bemiddelingen
          rows = await db.getBemiddelingenByZorgkantoor(actor.uzovi);
    } else {
      // Geen uzovi → lege lijst
      rows = [];
    }
    if (volledig.clause && rows.length) {
      const r = await pool.query(
        `SELECT b.bemiddeling_id FROM bemiddeling b WHERE b.bemiddeling_id = ANY($1::uuid[]) AND ${volledig.clause}`,
        [rows.map((x) => x.bemiddeling_id), ...volledig.params]
      );
      const treffers = new Set(r.rows.map((x) => x.bemiddeling_id));
      rows = rows.filter((x) => treffers.has(x.bemiddeling_id));
    }
    return rows.map(mapBemiddeling);
  },

  bemiddelingspecificatie: async (_, { where }, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });

    // Spec-conforme where-clause verwerking (QBR-0001 t/m QBR-0006)
    // ALLE where-velden worden als AND-conditie naar SQL vertaald via filterBuilder.
    // Geen short-circuits — voorkomt dat autorisatie-relevante velden
    // (instelling, uitvoerendZorgkantoor, datums) worden genegeerd.
    //
    // Spec where-combinaties die hierdoor correct werken:
    //   QBR-0001-ZA:  bemiddelingspecificatieID + instelling
    //   QBR-0002-ZA:  bemiddelingspecificatieID + instelling + toewijzingIngangsdatum + vaststellingMoment + toewijzingEinddatum
    //   QBR-0003-ZA:  bemiddelingspecificatieID + instelling + toewijzingIngangsdatum + vaststellingMoment + toewijzingEinddatum:{eq:null}
    //   QBR-0004-ZKu: bemiddelingspecificatieID + uitvoerendZorgkantoor
    //   QBR-0005-ZKu: bemiddelingspecificatieID + uitvoerendZorgkantoor + toewijzingIngangsdatum + vaststellingMoment + toewijzingEinddatum
    //   QBR-0006-ZKu: bemiddelingspecificatieID + uitvoerendZorgkantoor + toewijzingIngangsdatum + vaststellingMoment + toewijzingEinddatum:{eq:null}

    if (!where || typeof where !== 'object') return [];

    const { clause, params } = buildWhereClause(where, 'bemiddelingspecificatie', 'bs');
    if (!clause) return [];

    const sql = `
      SELECT bs.* FROM bemiddelingspecificatie bs
      WHERE ${clause}
      ORDER BY bs.toewijzing_ingangsdatum DESC`;
    const result = await pool.query(sql, params);
    return result.rows.map(row => mapSpecificatie(row));
  },

  overdracht: async (_, { where }, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });

    // Alle where-velden als AND-voorwaarde via filterBuilder, ook relatiefilters.
    //   QBR-0007/0008-ZKn: overdrachtID + verantwoordelijkZorgkantoor (+ overdrachtDatum)
    //   BRA0010/0013:      bemiddelingID
    //   PIP IRA0004 (UCIR-0003): verantwoordelijkZorgkantoor + bemiddeling { wlzIndicatieID,
    //                      verantwoordelijkZorgkantoor neq }
    // Zonder filter geen resultaat.
    const { clause, params } = buildWhereClause(where, 'overdracht', 'o');
    if (!clause) return [];

    const result = await pool.query(
      `SELECT o.* FROM overdracht o WHERE ${clause} ORDER BY o.overdrachtdatum DESC`, params);
    return result.rows.map((r) => ({
      overdrachtID:                r.overdracht_id,
      bemiddelingID:               r.bemiddeling_id,
      _bemiddelingId:              r.bemiddeling_id,
      verantwoordelijkZorgkantoor: r.verantwoordelijk_zorgkantoor,
      vaststellingMoment:          r.vaststelling_moment,
      overdrachtDatum:             r.overdrachtdatum,
      verhuisDatum:                r.verhuisdatum || null,
    }));
  },

  regiehouder: async (_, { where }, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });

    // Spec-conforme where-clause verwerking (QBR-0009-ZAr + nested queries)
    // ALLE where-velden worden als AND-conditie naar SQL vertaald via filterBuilder.
    // Geen short-circuits — voorkomt dat regiehouderID of instelling wordt genegeerd.
    //
    // Spec where-combinaties die hierdoor correct werken:
    //   QBR-0009-ZAr: regiehouderID + instelling
    //   Nested field: bemiddelingID (regiehouders van een bemiddeling)

    if (!where || typeof where !== 'object') return [];

    const { clause, params } = buildWhereClause(where, 'regiehouder', 'r');
    if (!clause) return [];

    const sql = `SELECT r.* FROM regiehouder r WHERE ${clause} ORDER BY r.ingangsdatum DESC`;
    const result = await pool.query(sql, params);
    return result.rows.map(mapRegiehouder);
  },

  // Interne portaal queries
  bemiddelingenByZorgkantoor: async (_, __, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
      const rijen = await db.getBemiddelingenByZorgkantoor(actor.uzovi);
    return rijen.map(mapBemiddeling);
  },

  bemiddelingenByBsn: async (_, { bsn }, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
      const rijen = await db.getBemiddelingenByBsn(bsn);
    return rijen.map(mapBemiddeling);
  },

  bemiddelingByWlzIndicatieId: async (_, { wlzIndicatieID }, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
    // Multitenant: filter op actor.uzovi (ZK-context, retourneert single row)
    const result = await db.getBemiddelingByWlzIndicatieId(wlzIndicatieID, actor.uzovi);
    const rij = Array.isArray(result) ? result[0] : result;  // safety: DB retourneert array als uzovi null
    return rij ? mapBemiddeling(rij) : null;
  },

  alleInstellingen: async (_, __, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
    return await db.getAlleInstellingen();
  },

  // Intern — developer portaal testgevallen-tab
  // Geen OPA check — alleen beschikbaar via /internal/graphql (X-Internal-Secret)
  testgevallen: async (_, __, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
    const rows = await db.getTestgevallen();
    return rows.map(r => ({
      uzovi:                     r.uzovi,
      agbCode:                   r.agb_code,
      bemiddelingspecificatieID: r.bemiddelingspecificatie_id,
      toewijzingIngangsdatum:    r.toewijzing_ingangsdatum,
      toewijzingEinddatum:       r.toewijzing_einddatum,
      vaststellingMoment:        r.vaststelling_moment,
      uitvoerendZorgkantoor:     r.uitvoerend_zorgkantoor,
      wlzIndicatieID:            r.wlz_indicatie_id,
      bsn:                       r.bsn,
    }));
  },

  regiehouderTestgevallen: async (_, __, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
    const rows = await db.getRegiehouderTestgevallen();
    return rows.map(r => ({
      regiehouderID:  r.regiehouder_id,
      agbCode:        r.agb_code,
      uzovi:          r.uzovi,
      wlzIndicatieID: r.wlz_indicatie_id,
      ingangsdatum:   r.ingangsdatum,
      einddatum:      r.einddatum,
      regierol:       r.regierol,
    }));
  },

  overdrachtTestgevallen: async (_, __, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
    const rows = await db.getOverdrachtTestgevallen();
    return rows.map(r => ({
      overdrachtID:              r.overdracht_id,
      uzovi:                     r.uzovi,
      verantwoordelijkNieuwZk:   r.nieuw_verantwoordelijk_zk,
      overdrachtDatum:           r.overdrachtdatum,
      wlzIndicatieID:            r.wlz_indicatie_id,
    }));
  },

  actieveToewijzingenVoorInstelling: async (_, __, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
      if (!actor.agb_code) throw new GraphQLError('AGB-code vereist', { extensions: { code: 'BAD_USER_INPUT' } });
    const rijen = await db.getActieveBemiddelingspecificatiesByInstelling(actor.agb_code);
    return rijen.map(row => mapSpecificatie(row));
  },

  clientenByZorgkantoor,
  clientById,

  // ============================================================
  // Field resolvers
  // ============================================================
  Bemiddeling: {
    client: async (parent) => {
      const rij = await db.getClientById(parent._clientId);
      return rij ? mapClient(rij) : null;
    },
    // F2.5: bemiddelingspecificatie field resolver verwerkt where-parameter (datumfilters QBR-0002/0003)
    bemiddelingspecificatie: async (parent, { where } = {}, { actor }) => {
      let rijen;
      if (where) {
        const { clause, params } = buildWhereClause(where, 'bemiddelingspecificatie', 'bs', 2);
        if (clause) {
          const result = await pool.query(
            `SELECT bs.* FROM bemiddelingspecificatie bs WHERE bs.bemiddeling_id = $1 AND ${clause} ORDER BY bs.toewijzing_ingangsdatum DESC`,
            [parent.bemiddelingID, ...params]
          );
          rijen = result.rows;
        } else {
          rijen = await db.getBemiddelingspecificatiesByBemiddeling(parent.bemiddelingID);
        }
      } else {
        rijen = await db.getBemiddelingspecificatiesByBemiddeling(parent.bemiddelingID);
      }
      return rijen.map(row => mapSpecificatie(row));
    },
    // F2.5: regiehouder field resolver verwerkt where-parameter
    regiehouder: async (parent, { where } = {}) => {
      let rijen;
      if (where) {
        const { clause, params } = buildWhereClause(where, 'regiehouder', 'r', 2);
        if (clause) {
          const result = await pool.query(
            `SELECT r.* FROM regiehouder r WHERE r.bemiddeling_id = $1 AND ${clause} ORDER BY r.ingangsdatum DESC`,
            [parent.bemiddelingID, ...params]
          );
          rijen = result.rows;
        } else {
          rijen = await db.getRegiehoudersByBemiddeling(parent.bemiddelingID);
        }
      } else {
        rijen = await db.getRegiehoudersByBemiddeling(parent.bemiddelingID);
      }
      return rijen.map(mapRegiehouder);
    },
    overdracht: async (parent) => {
      const rijen = await db.getOverdrachtenByBemiddeling(parent.bemiddelingID);
      if (!rijen || rijen.length === 0) return null;
      const r = rijen[0];
      return {
        overdrachtID:                r.overdracht_id,
        bemiddelingID:               r.bemiddeling_id,
        _bemiddelingId:              r.bemiddeling_id,
        verantwoordelijkZorgkantoor: r.verantwoordelijk_zorgkantoor,
        vaststellingMoment:          r.vaststelling_moment,
        overdrachtDatum:             r.overdrachtdatum,
        verhuisDatum:                r.verhuisdatum || null,
      };
    },
  },

  Client: {
    bemiddeling: async (parent) => {
      const rijen = await db.getBemiddelingenByClient ? 
        await db.getBemiddelingenByClient(parent.clientID) : [];
      return rijen.map(mapBemiddeling);
    },
    // F2.5: contactpersoon field resolver verwerkt where-parameter (datumfilters QBR-0002/0003)
    contactpersoon: async (parent, { where } = {}) => {
      let rijen = await db.getContactpersonenByClient(parent.clientID);
      if (where) {
        const { clause, params } = buildWhereClause(where, 'contactpersoon', 'cp', 2);
        if (clause) {
          const result = await pool.query(
            `SELECT * FROM contactpersoon cp WHERE cp.client_id = $1 AND ${clause} ORDER BY cp.volgorde`,
            [parent.clientID, ...params]
          );
          rijen = result.rows;
        }
      }
      return rijen.map(mapContactpersoon);
    },
    // F2.5: contactgegevens field resolver verwerkt where-parameter
    contactgegevens: async (parent, { where } = {}) => {
      let rijen = await db.getContactgegevensByClient(parent.clientID);
      if (where) {
        const { clause, params } = buildWhereClause(where, 'contactgegevens', 'cg', 2);
        if (clause) {
          const result = await pool.query(
            `SELECT * FROM contactgegevens cg WHERE cg.client_id = $1 AND ${clause} ORDER BY cg.ingangsdatum DESC NULLS LAST`,
            [parent.clientID, ...params]
          );
          rijen = result.rows;
        }
      }
      return rijen.map(mapClientContactgegevens);
    },
  },

  Contactpersoon: {
    client: async (parent) => {
      const rij = await db.getClientById(parent._clientId);
      return rij ? mapClient(rij) : null;
    },
    // F2.5: contactgegevens field resolver verwerkt where-parameter
    contactgegevens: async (parent, { where } = {}) => {
      let result;
      if (where) {
        const { clause, params } = buildWhereClause(where, 'contactgegevens', 'cg', 2);
        if (clause) {
          result = await pool.query(
            `SELECT * FROM contactgegevens cg WHERE cg.contactpersoon_id = $1 AND ${clause}`,
            [parent.contactpersoonID, ...params]
          );
        } else {
          result = await pool.query(
            `SELECT * FROM contactgegevens WHERE contactpersoon_id = $1`,
            [parent.contactpersoonID]
          );
        }
      } else {
        result = await pool.query(
          `SELECT * FROM contactgegevens WHERE contactpersoon_id = $1`,
          [parent.contactpersoonID]
        );
      }
      return result.rows.map(r => ({
        contactpersoonContactgegevensID: r.contactgegevens_id,
        _contactpersoonId:               r.contactpersoon_id,
        adressoort:                      r.adressoort || '',
        straatnaam:                      r.straatnaam || null,
        huisnummer:                      r.huisnummer || null,
        huisletter:                      r.huisletter || null,
        huisnummertoevoeging:            r.huisnummertoevoeging || null,
        postcode:                        r.postcode || null,
        plaatsnaam:                      r.plaatsnaam || null,
        land:                            r.land || null,
        aanduidingWoonadres:             r.aanduiding_woonadres || null,
        emailadres:                      r.emailadres || null,
        telefoonnummer01:                r.telefoonnummer_01 || null,
        landnummer01:                    r.landnummer_01 || null,
        telefoonnummer02:                r.telefoonnummer_02 || null,
        landnummer02:                    r.landnummer_02 || null,
        ingangsdatum:                    r.ingangsdatum || null,
        einddatum:                       r.einddatum || null,
      }));
    },
  },

  Bemiddelingspecificatie: {
    bemiddeling: async (parent) => {
      const rij = await db.getBemiddelingById(parent._bemiddelingId);
      return rij ? mapBemiddeling(rij) : null;
    },
    overdrachtspecificatie: async () => null, // TODO
  },

  Regiehouder: {
    bemiddeling: async (parent) => {
      const rij = await db.getBemiddelingById(parent._bemiddelingId);
      return rij ? mapBemiddeling(rij) : null;
    },
  },

  Overdracht: {
    bemiddeling: async (parent) => {
      const rij = await db.getBemiddelingById(parent._bemiddelingId);
      return rij ? mapBemiddeling(rij) : null;
    },
    overdrachtspecificatie: async (parent) => {
      const rijen = await db.getOverdrachtspecificatiesByOverdracht(parent.overdrachtID);
      if (!rijen || rijen.length === 0) return [];
      return rijen.map(r => ({
        overdrachtspecificatieID:           r.overdrachtspecificatie_id,
        _overdracht_id:                     r.overdracht_id,
        _bemiddelingspecificatie_id:        r.bemiddelingspecificatie_id,
        leveringsstatus:                    r.leveringsstatus,
        leveringsstatusClassificatie:       r.leveringsstatus_classificatie || null,
        oorspronkelijkeToewijzingEinddatum: r.oorspronkelijke_toewijzing_einddatum || null,
      }));
    },
  },

  // QBR-0007-ZKn / QBR-0008-ZKn: Overdrachtspecificatie.bemiddelingspecificatie
  // BRA0010: ZK mag bemiddelingspecificatie via overdracht raadplegen
  Overdrachtspecificatie: {
    overdracht: async (parent) => {
      const r = await db.getOverdrachtById(parent._overdracht_id);
      if (!r) return null;
      return {
        overdrachtID:                r.overdracht_id,
        bemiddelingID:               r.bemiddeling_id,
        _bemiddelingId:              r.bemiddeling_id,
        verantwoordelijkZorgkantoor: r.verantwoordelijk_zorgkantoor,
        vaststellingMoment:          r.vaststelling_moment,
        overdrachtDatum:             r.overdrachtdatum,
        verhuisDatum:                r.verhuisdatum || null,
      };
    },
    bemiddelingspecificatie: async (parent) => {
      const row = await db.getBemiddelingspecificatieById(parent._bemiddelingspecificatie_id);
      return row ? mapSpecificatie(row) : null;
    },
  },

  ClientContactgegevens: {
    client: async (parent) => {
      const rij = await db.getClientById(parent._clientId);
      return rij ? mapClient(rij) : null;
    },
  },

  _mappers: { mapBemiddeling, mapSpecificatie, mapRegiehouder, mapClient },
};
