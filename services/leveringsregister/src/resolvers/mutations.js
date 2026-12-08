// resolvers/mutations.js — Mutation resolvers Leveringsregister
// Interne mutations voor bronhouder (ZA) via /internal/graphql
// LRB0002: aanbieder is bronhouder
// LRB0006: alleen aanbieder voor wie toewijzing bestemd is mag registreren
//
// Fase 5: na elke upsert/delete worden notificaties getriggerd conform LRB0017-LRB0058
// Notificaties worden fire-and-forget verstuurd (geen blokkering van de mutation response)
//
// Geraadpleegde bronnen:
//   - LRB0017/0019/0020 (leveringperiode notificaties)
//   - LRB0028/0030/0031 (behandelingperiode notificaties)
//   - LRB0036/0038/0039 (uitstelperiode notificaties)
//   - LRB0043/0044/0045 (afstel notificaties)
//   - LRB0055 (verzoek notificatie — alleen verantwoordelijk ZK)
//   - LRB0058 (verzoekAanbieder notificatie — naar aanbieder)
//   - 001_schema.sql (kolomnamen levering: verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
//   - notifications/service.js (alle notificatiefuncties)
'use strict';

const db     = require('../db/queries');
const logger = require('../logger');
const { GraphQLError } = require('graphql');
const {
  mapClient, mapLevering, mapLeveringperiode, mapBehandelingperiode,
  mapUitstelperiode, mapAfstel, mapVerzoek, mapVerzoekAanbieder,
} = require('./queries');
const notif = require('../notifications/service');

function requireInternalActor(actor) {
  if (!actor || !actor.is_internal) {
    throw new GraphQLError('Intern endpoint vereist geldige X-Internal-Secret + X-Agb-Code', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
}

// Helper: haal levering op met ZK-codes — nodig voor notificaties
async function getLeveringMetZK(leveringId) {
  const lev = await db.getLeveringById(leveringId);
  if (!lev) {
    logger.warn('Notificatie: levering niet gevonden', { leveringId });
    return null;
  }
  return lev;
}

// Helper: haal levering op via leveringperiode → levering
async function getLeveringViaLeveringperiode(leveringperiodeId) {
  const lp = await db.getLeveringperiodeById(leveringperiodeId);
  if (!lp) return null;
  return getLeveringMetZK(lp.levering_id);
}

// ITEM-0041: het onderscheid INSERT vs UPDATE wordt nu deterministisch geleverd door de
// upsert-queries in db/queries.js via `RETURNING (xmax = 0) AS is_nieuw`. PostgreSQL-doc:
// `xmax = 0` betekent dat de huidige transactie de rij heeft INSERTed (geen prior versie);
// `xmax != 0` betekent dat de rij is UPDATEd. Race-vrij op DB-niveau.
// Caller-code gebruikt `row.is_nieuw` direct.
//
// Toggle `APPLY_PRE_ITEM_0041_TIMESTAMP_HEURISTIEK=1` activeert het pre-fix-gedrag voor
// permanent negatief-bewijs in mutations.test.js (zie [[reference_toggle_pattern_negatief_bewijs]]).
// Met de toggle wordt de oude tijdstempel-heuristiek toegepast en wordt `row.is_nieuw`
// genegeerd; dit toont aan dat de fix het standaardgedrag wijzigde.
function isNieuw(row) {
  if (process.env.APPLY_PRE_ITEM_0041_TIMESTAMP_HEURISTIEK === '1') {
    // Pre-ITEM-0041-pad: heuristiek op tijdstempels (race-condition < 1s).
    if (!row.aangemaakt_op || !row.gewijzigd_op) return true;
    const aangemaakt = new Date(row.aangemaakt_op).getTime();
    const gewijzigd  = new Date(row.gewijzigd_op).getTime();
    return Math.abs(gewijzigd - aangemaakt) < 1000;
  }
  // Default (post-fix): vertrouw op `is_nieuw` uit `RETURNING (xmax = 0)`.
  return row.is_nieuw === true;
}

const mutationResolvers = {
  // ── Client ───────────────────────────────────────────────
  clientUpsert: async (_, { input }, { actor }) => {
    requireInternalActor(actor);
    const row = await db.upsertClient({ bsn: input.bsn, agbCode: actor.agb_code });
    logger.info('LR intern: client upsert', { bsn: input.bsn.substring(0, 3) + '******', agb: actor.agb_code });
    return mapClient(row);
  },

  // ── Levering ─────────────────────────────────────────────
  // ITEM-0040: pre-DB-validatie op verantwoordelijkZorgkantoor.
  // Spec-anker (iwlz-specs/leveringsregister-1/graphql/notificaties/README.md):
  //   "Een bronhouder is verplicht om de voor die partij gespecificeerde notificaties te verzorgen."
  // Zonder deze waarde kunnen alle 13 ZK-notificatietypes (LRB0017-LRB0055) niet gerouteerd worden;
  // first-line-of-defense (GraphQL-schema String! + resolver-validatie) is de tegenmaatregel.
  // Anti-patroon `|| null` is verwijderd (memory: reference_null_fallback_anti_patroon).
  leveringUpsert: async (_, { input }, { actor }) => {
    requireInternalActor(actor);
    if (!input.verantwoordelijkZorgkantoor || String(input.verantwoordelijkZorgkantoor).trim() === '') {
      throw new GraphQLError('verantwoordelijkZorgkantoor is verplicht', {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }
    const row = await db.upsertLevering({
      leveringId:               input.leveringID,
      clientId:                 input.clientID,
      bemiddelingspecificatieId: input.bemiddelingspecificatieID,
      verantwoordelijkZorgkantoor: input.verantwoordelijkZorgkantoor,
      uitvoerendZorgkantoor:       input.uitvoerendZorgkantoor || null,
      agbCode:                  actor.agb_code,
    });
    logger.info('LR intern: levering upsert', {
      leveringID: input.leveringID, agb: actor.agb_code,
      verantwoordelijkZK: input.verantwoordelijkZorgkantoor,
      uitvoerendZK: input.uitvoerendZorgkantoor || 'n.v.t.',
    });
    return mapLevering(row);
  },

  // ── Leveringperiode ──────────────────────────────────────
  // LRB0016: ZA legt Leveringperiode vast
  // LRB0017: na registratie → NIEUWE_LEVERINGPERIODE_ZORGKANTOOR
  // LRB0019: na wijziging  → GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR
  leveringperiodeUpsert: async (_, { input }, { actor }) => {
    requireInternalActor(actor);
    const row = await db.upsertLeveringperiode({
      leveringperiodeId:   input.leveringperiodeID,
      leveringId:          input.leveringID,
      ingangsdatum:        input.ingangsdatum,
      vaststellingMoment:  input.vaststellingMoment,
      sleuteldatum:        input.sleuteldatum,
      einddatum:           input.einddatum,
      beeindigingReden:    input.beeindigingReden,
      aanbiederBestemming: input.aanbiederBestemming,
      agbCode:             actor.agb_code,
    });
    logger.info('LR intern: leveringperiode upsert', {
      leveringperiodeID: input.leveringperiodeID, agb: actor.agb_code,
    });

    // Fase 5: notificatie (fire-and-forget)
    const levering = await getLeveringMetZK(input.leveringID);
    if (levering) {
      const fn = isNieuw(row)
        ? notif.notificeerNieuweLeveringperiode
        : notif.notificeerGewijzigdeLeveringperiode;
      fn(levering, row.leveringperiode_id).catch(err =>
        logger.error('Notificatie leveringperiode mislukt', { error: err.message })
      );
    }

    return mapLeveringperiode(row);
  },

  // LRB0020: na verwijderen → VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR
  leveringperiodeVerwijderen: async (_, { leveringperiodeID }, { actor }) => {
    requireInternalActor(actor);
    // Haal levering OP VÓÓR delete (leveringperiode → levering_id)
    const lp = await db.getLeveringperiodeById(leveringperiodeID);
    const levering = lp ? await getLeveringMetZK(lp.levering_id) : null;

    const deleted = await db.deleteLeveringperiode(leveringperiodeID);
    if (!deleted) {
      throw new GraphQLError(`Leveringperiode ${leveringperiodeID} niet gevonden`, {
        extensions: { code: 'NOT_FOUND' },
      });
    }
    logger.info('LR intern: leveringperiode verwijderd', { leveringperiodeID, agb: actor.agb_code });

    // Fase 5: notificatie
    if (levering) {
      notif.notificeerVerwijderdeLeveringperiode(levering, leveringperiodeID).catch(err =>
        logger.error('Notificatie verwijderde leveringperiode mislukt', { error: err.message })
      );
    }

    return true;
  },

  // ── BehandelingPeriode ───────────────────────────────────
  // LRB0025/LRB0028: registratie + notificatie
  // LRB0030: na wijziging
  behandelingperiodeUpsert: async (_, { input }, { actor }) => {
    requireInternalActor(actor);
    const row = await db.upsertBehandelingperiode({
      behandelingperiodeId: input.behandelingperiodeID,
      leveringperiodeId:    input.leveringperiodeID,
      ingangsdatum:         input.ingangsdatum,
      einddatum:            input.einddatum,
      agbCode:              actor.agb_code,
    });
    logger.info('LR intern: behandelingperiode upsert', {
      behandelingperiodeID: input.behandelingperiodeID, agb: actor.agb_code,
    });

    // Fase 5: notificatie — behandelingperiode → leveringperiode → levering
    const levering = await getLeveringViaLeveringperiode(input.leveringperiodeID);
    if (levering) {
      const fn = isNieuw(row)
        ? notif.notificeerNieuweBehandelingperiode
        : notif.notificeerGewijzigdeBehandelingperiode;
      fn(levering, row.behandelingperiode_id).catch(err =>
        logger.error('Notificatie behandelingperiode mislukt', { error: err.message })
      );
    }

    return mapBehandelingperiode(row);
  },

  // LRB0031: na verwijderen
  behandelingperiodeVerwijderen: async (_, { behandelingperiodeID }, { actor }) => {
    requireInternalActor(actor);
    // Haal keten op VÓÓR delete: behandelingperiode → leveringperiode → levering
    const bp = await db.getBehandelingperiodeById(behandelingperiodeID);
    const levering = bp ? await getLeveringViaLeveringperiode(bp.leveringperiode_id) : null;

    const deleted = await db.deleteBehandelingperiode(behandelingperiodeID);
    if (!deleted) {
      throw new GraphQLError(`BehandelingPeriode ${behandelingperiodeID} niet gevonden`, {
        extensions: { code: 'NOT_FOUND' },
      });
    }
    logger.info('LR intern: behandelingperiode verwijderd', { behandelingperiodeID, agb: actor.agb_code });

    if (levering) {
      notif.notificeerVerwijderdeBehandelingperiode(levering, behandelingperiodeID).catch(err =>
        logger.error('Notificatie verwijderde behandelingperiode mislukt', { error: err.message })
      );
    }

    return true;
  },

  // ── Uitstelperiode ──────────────────────────────────────
  // LRB0034/LRB0036: registratie + notificatie
  // LRB0038: na wijziging
  uitstelperiodeUpsert: async (_, { input }, { actor }) => {
    requireInternalActor(actor);
    const row = await db.upsertUitstelperiode({
      uitstelperiodeId:             input.uitstelperiodeID,
      leveringId:                   input.leveringID,
      ingangsdatum:                 input.ingangsdatum,
      vaststellingMoment:           input.vaststellingMoment,
      reden:                        input.reden,
      leveringsstatus:              input.leveringsstatus,
      leveringsstatusClassificatie: input.leveringsstatusClassificatie,
      einddatum:                    input.einddatum,
      agbCode:                      actor.agb_code,
    });
    logger.info('LR intern: uitstelperiode upsert', {
      uitstelperiodeID: input.uitstelperiodeID, agb: actor.agb_code,
    });

    // Fase 5: notificatie
    const levering = await getLeveringMetZK(input.leveringID);
    if (levering) {
      const fn = isNieuw(row)
        ? notif.notificeerNieuweUitstelperiode
        : notif.notificeerGewijzigdeUitstelperiode;
      fn(levering, row.uitstelperiode_id).catch(err =>
        logger.error('Notificatie uitstelperiode mislukt', { error: err.message })
      );
    }

    return mapUitstelperiode(row);
  },

  // LRB0039: na verwijderen
  uitstelperiodeVerwijderen: async (_, { uitstelperiodeID }, { actor }) => {
    requireInternalActor(actor);
    const up = await db.getUitstelperiodeById(uitstelperiodeID);
    const levering = up ? await getLeveringMetZK(up.levering_id) : null;

    const deleted = await db.deleteUitstelperiode(uitstelperiodeID);
    if (!deleted) {
      throw new GraphQLError(`Uitstelperiode ${uitstelperiodeID} niet gevonden`, {
        extensions: { code: 'NOT_FOUND' },
      });
    }
    logger.info('LR intern: uitstelperiode verwijderd', { uitstelperiodeID, agb: actor.agb_code });

    if (levering) {
      notif.notificeerVerwijderdeUitstelperiode(levering, uitstelperiodeID).catch(err =>
        logger.error('Notificatie verwijderde uitstelperiode mislukt', { error: err.message })
      );
    }

    return true;
  },

  // ── Afstel ──────────────────────────────────────────────
  // LRB0042/LRB0043: registratie + notificatie
  // LRB0044: na wijziging
  afstelUpsert: async (_, { input }, { actor }) => {
    requireInternalActor(actor);
    const row = await db.upsertAfstel({
      afstelId:            input.afstelID,
      leveringId:          input.leveringID,
      afsteldatum:         input.afsteldatum,
      vaststellingMoment:  input.vaststellingMoment,
      reden:               input.reden,
      aanbiederBestemming: input.aanbiederBestemming,
      agbCode:             actor.agb_code,
    });
    logger.info('LR intern: afstel upsert', {
      afstelID: input.afstelID, agb: actor.agb_code,
    });

    // Fase 5: notificatie
    const levering = await getLeveringMetZK(input.leveringID);
    if (levering) {
      const fn = isNieuw(row)
        ? notif.notificeerNieuwAfstel
        : notif.notificeerGewijzigdAfstel;
      fn(levering, row.afstel_id).catch(err =>
        logger.error('Notificatie afstel mislukt', { error: err.message })
      );
    }

    return mapAfstel(row);
  },

  // LRB0045: na verwijderen
  afstelVerwijderen: async (_, { afstelID }, { actor }) => {
    requireInternalActor(actor);
    const af = await db.getAfstelById(afstelID);
    const levering = af ? await getLeveringMetZK(af.levering_id) : null;

    const deleted = await db.deleteAfstel(afstelID);
    if (!deleted) {
      throw new GraphQLError(`Afstel ${afstelID} niet gevonden`, {
        extensions: { code: 'NOT_FOUND' },
      });
    }
    logger.info('LR intern: afstel verwijderd', { afstelID, agb: actor.agb_code });

    if (levering) {
      notif.notificeerVerwijderdAfstel(levering, afstelID).catch(err =>
        logger.error('Notificatie verwijderd afstel mislukt', { error: err.message })
      );
    }

    return true;
  },

  // ── Verzoek ─────────────────────────────────────────────
  // LRB0046/LRB0047: registratie door regiehouder
  // LRB0055: na registratie → NIEUW_VERZOEK_ZORGKANTOOR (alleen verantwoordelijk ZK)
  // LRB0056: verzoek mag niet gewijzigd worden → alleen insert triggert notificatie
  verzoekUpsert: async (_, { input }, { actor }) => {
    requireInternalActor(actor);
    const row = await db.upsertVerzoek({
      verzoekId:       input.verzoekID,
      leveringId:      input.leveringID,
      verzoekdatum:    input.verzoekdatum,
      product:         input.product,
      toewijzingSoort: input.toewijzingSoort,
      leveringsvorm:   input.leveringsvorm,
      volume:          input.volume,
      eenheid:         input.eenheid,
      frequentie:      input.frequentie,
      doelmatig:       input.doelmatig,
      toeslagreden:    input.toeslagreden,
      verantwoord:     input.verantwoord,
      agbCode:         actor.agb_code,
    });
    logger.info('LR intern: verzoek upsert', {
      verzoekID: input.verzoekID, agb: actor.agb_code,
    });

    // Fase 5: LRB0055 — alleen bij INSERT (LRB0056: verzoek mag niet gewijzigd worden)
    if (isNieuw(row)) {
      const levering = await getLeveringMetZK(input.leveringID);
      if (levering) {
        notif.notificeerNieuwVerzoek(levering, row.verzoek_id).catch(err =>
          logger.error('Notificatie nieuw verzoek mislukt', { error: err.message })
        );
      }
    }

    return mapVerzoek(row);
  },

  verzoekVerwijderen: async (_, { verzoekID }, { actor }) => {
    requireInternalActor(actor);
    const deleted = await db.deleteVerzoek(verzoekID);
    if (!deleted) {
      throw new GraphQLError(`Verzoek ${verzoekID} niet gevonden`, {
        extensions: { code: 'NOT_FOUND' },
      });
    }
    logger.info('LR intern: verzoek verwijderd', { verzoekID, agb: actor.agb_code });
    // Geen verwijder-notificatie voor Verzoek in spec
    return true;
  },

  // ── VerzoekAanbieder ────────────────────────────────────
  // LRB0058: na registratie → NIEUW_VERZOEKAANBIEDER_AANBIEDER
  verzoekAanbiederUpsert: async (_, { input }, { actor }) => {
    requireInternalActor(actor);
    const row = await db.upsertVerzoekAanbieder({
      verzoekaanbiederId:    input.verzoekAanbiederID,
      verzoekId:             input.verzoekID,
      aanbieder:             input.aanbieder,
      toewijzingIngangsdatum: input.toewijzingIngangsdatum,
      toewijzingEinddatum:   input.toewijzingEinddatum,
      toewijzingPercentage:  input.toewijzingPercentage,
      opname:                input.opname,
      regiehouder:           input.regiehouder,
      agbCode:               actor.agb_code,
    });
    logger.info('LR intern: verzoekAanbieder upsert', {
      verzoekAanbiederID: input.verzoekAanbiederID, aanbieder: input.aanbieder, agb: actor.agb_code,
    });

    // Fase 5: LRB0058 — alleen bij INSERT
    if (isNieuw(row)) {
      // Haal levering op via verzoek → levering
      const verzoek = await db.getVerzoekById(input.verzoekID);
      if (verzoek) {
        const levering = await getLeveringMetZK(verzoek.levering_id);
        if (levering) {
          notif.notificeerNieuweVerzoekAanbieder(levering, input.verzoekID, row).catch(err =>
            logger.error('Notificatie verzoekAanbieder mislukt', { error: err.message })
          );
        }
      }
    }

    return mapVerzoekAanbieder(row);
  },

  verzoekAanbiederVerwijderen: async (_, { verzoekAanbiederID }, { actor }) => {
    requireInternalActor(actor);
    const deleted = await db.deleteVerzoekAanbieder(verzoekAanbiederID);
    if (!deleted) {
      throw new GraphQLError(`VerzoekAanbieder ${verzoekAanbiederID} niet gevonden`, {
        extensions: { code: 'NOT_FOUND' },
      });
    }
    logger.info('LR intern: verzoekAanbieder verwijderd', { verzoekAanbiederID, agb: actor.agb_code });
    // Geen verwijder-notificatie voor VerzoekAanbieder in spec
    return true;
  },
};

module.exports = { mutationResolvers };
