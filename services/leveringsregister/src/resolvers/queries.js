// resolvers/queries.js — Query resolvers Leveringsregister
// Conform officiële iStandaarden spec leveringsregister.graphql
//
// Root queries (7):
//   levering(where)          — QLR-0001-ZA, QLR-0009-ZK
//   leveringperiode(where)   — QLR-0006-ZK
//   behandelingperiode(where) — QLR-0010-ZK
//   uitstelperiode(where)    — QLR-0007-ZK
//   afstel(where)            — QLR-0008-ZK
//   verzoek(where)           — QLR-0004-ZK
//   verzoekAanbieder(where)  — QLR-0002-ZA
//
// Geraadpleegde bronnen:
//   - leveringsregister.graphql (officieel schema — leidend)
//   - Query templates QLR-0001 t/m QLR-0010
//   - 001_schema.sql (kolomnamen)
//   - Autorisatieregels LRA0001 t/m LRA0006
'use strict';

const db     = require('../db/queries');
const pool   = require('../db/index');
const { eqFilters, voldoet, bindAanSpec } = require('./binding');
const logger = require('../logger');
const { GraphQLError } = require('graphql');

// ============================================================
// Mappers — DB snake_case → GQL camelCase
// Kolomnamen geverifieerd tegen 001_schema.sql
// ============================================================
function mapClient(row) {
  if (!row) return null;
  return {
    clientID: row.client_id,
    bsn:      row.bsn,
  };
}

function mapLevering(row) {
  if (!row) return null;
  return {
    leveringID:                row.levering_id,
    bemiddelingspecificatieID: row.bemiddelingspecificatie_id,
    _clientId:                 row.client_id,      // intern voor field resolver
    _agbCode:                  row.agb_code,        // intern voor field resolver
  };
}

function mapLeveringperiode(row) {
  if (!row) return null;
  return {
    leveringperiodeID:  row.leveringperiode_id,
    ingangsdatum:       row.ingangsdatum,
    vaststellingMoment: row.vaststelling_moment,
    sleuteldatum:       row.sleuteldatum || null,
    einddatum:          row.einddatum || null,
    beeindigingReden:   row.beeindiging_reden || null,
    aanbiederBestemming: row.aanbieder_bestemming || null,
    _leveringId:        row.levering_id,           // intern voor field resolver
  };
}

function mapBehandelingperiode(row) {
  if (!row) return null;
  return {
    behandelingperiodeID: row.behandelingperiode_id,
    ingangsdatum:         row.ingangsdatum,
    einddatum:            row.einddatum || null,
    _leveringperiodeId:   row.leveringperiode_id,  // intern voor field resolver
  };
}

function mapUitstelperiode(row) {
  if (!row) return null;
  return {
    uitstelperiodeID:            row.uitstelperiode_id,
    ingangsdatum:                row.ingangsdatum,
    vaststellingMoment:          row.vaststelling_moment,
    reden:                       row.reden,
    leveringsstatus:             row.leveringsstatus,
    leveringsstatusClassificatie: row.leveringsstatus_classificatie,
    einddatum:                   row.einddatum || null,
    _leveringId:                 row.levering_id,  // intern voor field resolver
  };
}

function mapAfstel(row) {
  if (!row) return null;
  return {
    afstelID:            row.afstel_id,
    afsteldatum:         row.afsteldatum,
    vaststellingMoment:  row.vaststelling_moment,
    reden:               row.reden,
    aanbiederBestemming: row.aanbieder_bestemming || null,
    _leveringId:         row.levering_id,          // intern voor field resolver
  };
}

function mapVerzoek(row) {
  if (!row) return null;
  return {
    verzoekID:       row.verzoek_id,
    verzoekdatum:    row.verzoekdatum,
    product:         row.product,
    toewijzingSoort: row.toewijzing_soort,
    leveringsvorm:   row.leveringsvorm,
    volume:          row.volume != null ? parseFloat(row.volume) : null,
    eenheid:         row.eenheid || null,
    frequentie:      row.frequentie || null,
    doelmatig:       row.doelmatig || null,
    toeslagreden:    row.toeslagreden || null,
    verantwoord:     row.verantwoord || null,
    _leveringId:     row.levering_id,              // intern voor field resolver
    _verzoekId:      row.verzoek_id,               // intern voor verzoekAanbieders
  };
}

function mapVerzoekAanbieder(row) {
  if (!row) return null;
  return {
    verzoekAanbiederID:   row.verzoekaanbieder_id,
    aanbieder:            row.aanbieder,
    toewijzingIngangsdatum: row.toewijzing_ingangsdatum,
    toewijzingEinddatum:  row.toewijzing_einddatum || null,
    toewijzingPercentage: row.toewijzing_percentage,
    opname:               row.opname || null,
    regiehouder:          row.regiehouder,
    _verzoekId:           row.verzoek_id,           // intern voor field resolver
  };
}

// ============================================================
// Auth helper
// ============================================================
function requireActor(actor) {
  if (!actor) {
    throw new GraphQLError('Authenticatie vereist', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
}

// ============================================================
// Root queries
// ============================================================
const queryResolvers = {
  health: () => 'OK',

  // ── Intern: testgevallen voor developer portaal ────────────
  // Geraadpleegde bronnen: 001_schema.sql (kolomnamen), BR testgevallen patroon
  testgevallen: async () => {
    const r = await pool.query(`
      SELECT l.levering_id, l.bemiddelingspecificatie_id, l.agb_code,
             l.verantwoordelijk_zorgkantoor, l.uitvoerend_zorgkantoor,
             c.bsn
      FROM levering l
      JOIN client c ON c.client_id = l.client_id
      ORDER BY l.agb_code, c.bsn
    `);
    return r.rows.map(row => ({
      leveringID:                 row.levering_id,
      bemiddelingspecificatieID:  row.bemiddelingspecificatie_id,
      agbCode:                    row.agb_code,
      verantwoordelijkZorgkantoor: row.verantwoordelijk_zorgkantoor,
      uitvoerendZorgkantoor:      row.uitvoerend_zorgkantoor,
      bsn:                        row.bsn,
    }));
  },

  leveringperiodeTestgevallen: async () => {
    const r = await pool.query(`
      SELECT lp.leveringperiode_id, lp.levering_id, lp.ingangsdatum, lp.einddatum, lp.agb_code,
             l.bemiddelingspecificatie_id, l.verantwoordelijk_zorgkantoor, l.uitvoerend_zorgkantoor,
             c.bsn
      FROM leveringperiode lp
      JOIN levering l ON l.levering_id = lp.levering_id
      JOIN client c ON c.client_id = l.client_id
      ORDER BY lp.ingangsdatum DESC
    `);
    return r.rows.map(row => ({
      leveringperiodeID:          row.leveringperiode_id,
      leveringID:                 row.levering_id,
      bemiddelingspecificatieID:  row.bemiddelingspecificatie_id,
      ingangsdatum:               row.ingangsdatum,
      einddatum:                  row.einddatum,
      agbCode:                    row.agb_code,
      verantwoordelijkZorgkantoor: row.verantwoordelijk_zorgkantoor,
      uitvoerendZorgkantoor:      row.uitvoerend_zorgkantoor,
      bsn:                        row.bsn,
    }));
  },

  uitstelperiodeTestgevallen: async () => {
    const r = await pool.query(`
      SELECT up.uitstelperiode_id, up.levering_id, up.ingangsdatum,
             up.reden, up.leveringsstatus, up.agb_code,
             l.bemiddelingspecificatie_id, l.verantwoordelijk_zorgkantoor, l.uitvoerend_zorgkantoor,
             c.bsn
      FROM uitstelperiode up
      JOIN levering l ON l.levering_id = up.levering_id
      JOIN client c ON c.client_id = l.client_id
      ORDER BY up.ingangsdatum DESC
    `);
    return r.rows.map(row => ({
      uitstelperiodeID:           row.uitstelperiode_id,
      leveringID:                 row.levering_id,
      bemiddelingspecificatieID:  row.bemiddelingspecificatie_id,
      ingangsdatum:               row.ingangsdatum,
      reden:                      row.reden,
      leveringsstatus:            row.leveringsstatus,
      agbCode:                    row.agb_code,
      verantwoordelijkZorgkantoor: row.verantwoordelijk_zorgkantoor,
      uitvoerendZorgkantoor:      row.uitvoerend_zorgkantoor,
      bsn:                        row.bsn,
    }));
  },

  afstelTestgevallen: async () => {
    const r = await pool.query(`
      SELECT a.afstel_id, a.levering_id, a.afsteldatum, a.reden, a.agb_code,
             l.bemiddelingspecificatie_id, l.verantwoordelijk_zorgkantoor, l.uitvoerend_zorgkantoor,
             c.bsn
      FROM afstel a
      JOIN levering l ON l.levering_id = a.levering_id
      JOIN client c ON c.client_id = l.client_id
      ORDER BY a.afsteldatum DESC
    `);
    return r.rows.map(row => ({
      afstelID:                   row.afstel_id,
      leveringID:                 row.levering_id,
      bemiddelingspecificatieID:  row.bemiddelingspecificatie_id,
      afsteldatum:                row.afsteldatum,
      reden:                      row.reden,
      agbCode:                    row.agb_code,
      verantwoordelijkZorgkantoor: row.verantwoordelijk_zorgkantoor,
      uitvoerendZorgkantoor:      row.uitvoerend_zorgkantoor,
      bsn:                        row.bsn,
    }));
  },

  verzoekTestgevallen: async () => {
    const r = await pool.query(`
      SELECT v.verzoek_id, v.levering_id, v.verzoekdatum, v.product,
             v.leveringsvorm, v.agb_code,
             l.bemiddelingspecificatie_id, l.verantwoordelijk_zorgkantoor,
             c.bsn
      FROM verzoek v
      JOIN levering l ON l.levering_id = v.levering_id
      JOIN client c ON c.client_id = l.client_id
      ORDER BY v.verzoekdatum DESC
    `);
    return r.rows.map(row => ({
      verzoekID:                  row.verzoek_id,
      leveringID:                 row.levering_id,
      bemiddelingspecificatieID:  row.bemiddelingspecificatie_id,
      verzoekdatum:               row.verzoekdatum,
      product:                    row.product,
      leveringsvorm:              row.leveringsvorm,
      agbCode:                    row.agb_code,
      verantwoordelijkZorgkantoor: row.verantwoordelijk_zorgkantoor,
      bsn:                        row.bsn,
    }));
  },

  verzoekAanbiederTestgevallen: async () => {
    const r = await pool.query(`
      SELECT va.verzoekaanbieder_id, va.verzoek_id, va.aanbieder,
             va.toewijzing_ingangsdatum, va.regiehouder, va.agb_code,
             v.levering_id, l.bemiddelingspecificatie_id, c.bsn
      FROM verzoekaanbieder va
      JOIN verzoek v ON v.verzoek_id = va.verzoek_id
      JOIN levering l ON l.levering_id = v.levering_id
      JOIN client c ON c.client_id = l.client_id
      ORDER BY va.toewijzing_ingangsdatum DESC
    `);
    return r.rows.map(row => ({
      verzoekAanbiederID:        row.verzoekaanbieder_id,
      verzoekID:                 row.verzoek_id,
      aanbieder:                 row.aanbieder,
      leveringID:                row.levering_id,
      bemiddelingspecificatieID: row.bemiddelingspecificatie_id,
      toewijzingIngangsdatum:    row.toewijzing_ingangsdatum,
      regiehouder:               row.regiehouder,
      agbCode:                   row.agb_code,
      bsn:                       row.bsn,
    }));
  },

  // ── Root-queries op de spec-koppelvlakken ──────────────────
  // Elke resolver haalt kandidaten op via één ID-sleutel en past daarna alle
  // where-sleutels toe (eqFilters/voldoet). Bij een geneste
  // levering(where: { bemiddelingspecificatieID }) houdt bindAanSpec alleen
  // records over die bij die bemiddelingspecificatie horen (zie binding.js).

  // ── levering ─────────────────────────────────────────────
  // QLR-0001-ZA / QLR-0009-ZK: where: { bemiddelingspecificatieID: { eq } }
  levering: async (_, { where }, { actor }) => {
    requireActor(actor);
    const filters = eqFilters(where, { leveringID: 'levering_id', bemiddelingspecificatieID: 'bemiddelingspecificatie_id', clientID: 'client_id' });
    const f = Object.fromEntries(filters);
    let rows = [];
    if (f.levering_id) {
      const row = await db.getLeveringById(f.levering_id);
      if (row) rows = [row];
    } else if (f.bemiddelingspecificatie_id) {
      rows = await db.getLeveringenByBemiddelingspecificatieId(f.bemiddelingspecificatie_id);
    } else if (f.client_id) {
      rows = await db.getLeveringenByClientId(f.client_id);
    }
    // Geen filter zonder ID → lege lijst (spec vereist altijd een where-filter)
    return rows.filter((r) => voldoet(r, filters)).map(mapLevering);
  },

  // ── leveringperiode ──────────────────────────────────────
  // QLR-0006-ZK: where: { leveringperiodeID: { eq } } + levering(where: { bemiddelingspecificatieID })
  leveringperiode: async (_, { where }, { actor }, info) => {
    requireActor(actor);
    const filters = eqFilters(where, { leveringperiodeID: 'leveringperiode_id', leveringID: 'levering_id' });
    const f = Object.fromEntries(filters);
    let rows = [];
    if (f.leveringperiode_id) {
      const row = await db.getLeveringperiodeById(f.leveringperiode_id);
      if (row) rows = [row];
    } else if (f.levering_id) {
      rows = await db.getLeveringperiodesByLeveringId(f.levering_id);
    }
    rows = await bindAanSpec(rows.filter((r) => voldoet(r, filters)), info, (r) => db.getLeveringById(r.levering_id));
    return rows.map(mapLeveringperiode);
  },

  // ── behandelingperiode ──────────────────────────────────
  // QLR-0010-ZK: where: { behandelingperiodeID: { eq } }
  //              + leveringperiode { levering(where: { bemiddelingspecificatieID }) }
  behandelingperiode: async (_, { where }, { actor }, info) => {
    requireActor(actor);
    const filters = eqFilters(where, { behandelingperiodeID: 'behandelingperiode_id', leveringperiodeID: 'leveringperiode_id' });
    const f = Object.fromEntries(filters);
    let rows = [];
    if (f.behandelingperiode_id) {
      const row = await db.getBehandelingperiodeById(f.behandelingperiode_id);
      if (row) rows = [row];
    } else if (f.leveringperiode_id) {
      rows = await db.getBehandelingperiodesByLeveringperiodeId(f.leveringperiode_id);
    }
    rows = await bindAanSpec(rows.filter((r) => voldoet(r, filters)), info, async (r) => {
      const lp = await db.getLeveringperiodeById(r.leveringperiode_id);
      return lp && db.getLeveringById(lp.levering_id);
    });
    return rows.map(mapBehandelingperiode);
  },

  // ── uitstelperiode ──────────────────────────────────────
  // QLR-0007-ZK: where: { uitstelperiodeID: { eq } } + levering(where: { bemiddelingspecificatieID })
  uitstelperiode: async (_, { where }, { actor }, info) => {
    requireActor(actor);
    const filters = eqFilters(where, { uitstelperiodeID: 'uitstelperiode_id', leveringID: 'levering_id' });
    const f = Object.fromEntries(filters);
    let rows = [];
    if (f.uitstelperiode_id) {
      const row = await db.getUitstelperiodeById(f.uitstelperiode_id);
      if (row) rows = [row];
    } else if (f.levering_id) {
      rows = await db.getUitstelperiodesByLeveringId(f.levering_id);
    }
    rows = await bindAanSpec(rows.filter((r) => voldoet(r, filters)), info, (r) => db.getLeveringById(r.levering_id));
    return rows.map(mapUitstelperiode);
  },

  // ── afstel ───────────────────────────────────────────────
  // QLR-0008-ZK: where: { afstelID: { eq } } + levering(where: { bemiddelingspecificatieID })
  afstel: async (_, { where }, { actor }, info) => {
    requireActor(actor);
    const filters = eqFilters(where, { afstelID: 'afstel_id', leveringID: 'levering_id' });
    const f = Object.fromEntries(filters);
    let rows = [];
    if (f.afstel_id) {
      const row = await db.getAfstelById(f.afstel_id);
      if (row) rows = [row];
    } else if (f.levering_id) {
      const row = await db.getAfstelByLeveringId(f.levering_id);
      if (row) rows = [row];
    }
    rows = await bindAanSpec(rows.filter((r) => voldoet(r, filters)), info, (r) => db.getLeveringById(r.levering_id));
    return rows.map(mapAfstel);
  },

  // ── verzoek ──────────────────────────────────────────────
  // QLR-0004-ZK: where: { verzoekID: { eq } } + levering(where: { bemiddelingspecificatieID })
  verzoek: async (_, { where }, { actor }, info) => {
    requireActor(actor);
    const filters = eqFilters(where, { verzoekID: 'verzoek_id', leveringID: 'levering_id' });
    const f = Object.fromEntries(filters);
    let rows = [];
    if (f.verzoek_id) {
      const row = await db.getVerzoekById(f.verzoek_id);
      if (row) rows = [row];
    } else if (f.levering_id) {
      rows = await db.getVerzoekenByLeveringId(f.levering_id);
    }
    rows = await bindAanSpec(rows.filter((r) => voldoet(r, filters)), info, (r) => db.getLeveringById(r.levering_id));
    return rows.map(mapVerzoek);
  },

  // ── verzoekAanbieder ─────────────────────────────────────
  // QLR-0002-ZA: where: { verzoekAanbiederID: { eq }, aanbieder: { eq } }
  verzoekAanbieder: async (_, { where }, { actor }, info) => {
    requireActor(actor);
    const filters = eqFilters(where, { verzoekAanbiederID: 'verzoekaanbieder_id', verzoekID: 'verzoek_id', aanbieder: 'aanbieder' });
    const f = Object.fromEntries(filters);
    let rows = [];
    if (f.verzoekaanbieder_id) {
      const row = await db.getVerzoekAanbiederById(f.verzoekaanbieder_id);
      if (row) rows = [row];
    } else if (f.verzoek_id) {
      rows = await db.getVerzoekAanbiedersByVerzoekId(f.verzoek_id);
    }
    // Geen filter zonder ID → lege lijst (spec vereist altijd verzoekAanbiederID)
    rows = await bindAanSpec(rows.filter((r) => voldoet(r, filters)), info, async (r) => {
      const v = await db.getVerzoekById(r.verzoek_id);
      return v && db.getLeveringById(v.levering_id);
    });
    return rows.map(mapVerzoekAanbieder);
  },
};

// ============================================================
// Field resolvers — geneste relaties conform spec
// ============================================================
const fieldResolvers = {
  // ── Client ───────────────────────────────────────────────
  Client: {
    leveringen: async (parent) => {
      const rows = await db.getLeveringenByClientId(parent.clientID);
      return rows.map(mapLevering);
    },
  },

  // ── Levering ─────────────────────────────────────────────
  Levering: {
    client: async (parent) => {
      const row = await db.getClientById(parent._clientId);
      return mapClient(row);
    },
    leveringperiodes: async (parent) => {
      const rows = await db.getLeveringperiodesByLeveringId(parent.leveringID);
      return rows.map(mapLeveringperiode);
    },
    uitstelperiodes: async (parent) => {
      const rows = await db.getUitstelperiodesByLeveringId(parent.leveringID);
      return rows.map(mapUitstelperiode);
    },
    afstel: async (parent) => {
      const row = await db.getAfstelByLeveringId(parent.leveringID);
      return mapAfstel(row);
    },
    verzoeken: async (parent) => {
      const rows = await db.getVerzoekenByLeveringId(parent.leveringID);
      return rows.map(mapVerzoek);
    },
  },

  // ── Leveringperiode ──────────────────────────────────────
  Leveringperiode: {
    behandelingperiodes: async (parent) => {
      const rows = await db.getBehandelingperiodesByLeveringperiodeId(parent.leveringperiodeID);
      return rows.map(mapBehandelingperiode);
    },
    levering: async (parent) => {
      const row = await db.getLeveringById(parent._leveringId);
      return mapLevering(row);
    },
  },

  // ── BehandelingPeriode ───────────────────────────────────
  BehandelingPeriode: {
    leveringperiode: async (parent) => {
      const row = await db.getLeveringperiodeById(parent._leveringperiodeId);
      return mapLeveringperiode(row);
    },
  },

  // ── Uitstelperiode ──────────────────────────────────────
  Uitstelperiode: {
    levering: async (parent) => {
      const row = await db.getLeveringById(parent._leveringId);
      return mapLevering(row);
    },
  },

  // ── Afstel ──────────────────────────────────────────────
  Afstel: {
    levering: async (parent) => {
      const row = await db.getLeveringById(parent._leveringId);
      return mapLevering(row);
    },
  },

  // ── Verzoek ─────────────────────────────────────────────
  Verzoek: {
    verzoekAanbieders: async (parent) => {
      const rows = await db.getVerzoekAanbiedersByVerzoekId(parent._verzoekId || parent.verzoekID);
      return rows.map(mapVerzoekAanbieder);
    },
    levering: async (parent) => {
      const row = await db.getLeveringById(parent._leveringId);
      return mapLevering(row);
    },
  },

  // ── VerzoekAanbieder ────────────────────────────────────
  VerzoekAanbieder: {
    verzoek: async (parent) => {
      const row = await db.getVerzoekById(parent._verzoekId);
      return mapVerzoek(row);
    },
  },
};

module.exports = {
  queryResolvers,
  fieldResolvers,
  // Export mappers for use in mutations.js
  mapClient,
  mapLevering,
  mapLeveringperiode,
  mapBehandelingperiode,
  mapUitstelperiode,
  mapAfstel,
  mapVerzoek,
  mapVerzoekAanbieder,
};
