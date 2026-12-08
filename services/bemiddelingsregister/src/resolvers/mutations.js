// resolvers/mutations.js — Mutation resolvers Bemiddelingsregister
// Conform spec v1.1.1 — ID velden bijgewerkt naar UUID
const db     = require('../db/queries');
const pool   = require('../db/index');
const notif  = require('../notifications/service');
const { GraphQLError } = require('graphql');
const logger      = require('../logger');
const { _mappers } = require('./queries');
const { mapBemiddeling, mapSpecificatie, mapRegiehouder, mapClient } = _mappers;

function mapContactpersoon(row) {
  if (!row) return null;
  return {
    contactpersoonID:          row.contactpersoon_id,
    _clientId:                 row.client_id,
    relatienummer:             row.relatienummer != null ? String(row.relatienummer) : null,
    volgorde:                  row.volgorde,
    soortRelatie:              row.soort_relatie,
    rol:                       row.rol || null,
    relatie:                   row.relatie || null,
    geslachtsnaam:             row.geslachtsnaam || null,
    voorvoegselGeslachtsnaam:  row.voorvoegsel_geslachtsnaam || null,
    partnernaam:               row.partnernaam || null,
    voorvoegselPartnernaam:    row.voorvoegsel_partnernaam || null,
    voornamen:                 row.voornamen || null,
    voorletters:               row.voorletters || null,
    roepnaam:                  row.roepnaam || null,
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
    aanduidingWoonadres:     row.aanduiding_woonadres || null,
    postcode:                row.postcode || null,
    plaatsnaam:              row.plaatsnaam || null,
    land:                    row.land || null,
    emailadres:              row.emailadres || null,
    telefoonnummer01:        row.telefoonnummer_01 || null,
    landnummer01:            row.landnummer_01 || null,
    telefoonnummer02:        row.telefoonnummer_02 || null,
    landnummer02:            row.landnummer_02 || null,
    ingangsdatum:            row.ingangsdatum || null,
    einddatum:               row.einddatum || null,
  };
}

function mapOverdracht(row, specificaties = []) {
  if (!row) return null;
  return {
    overdrachtID:                row.overdracht_id,
    _bemiddelingId:              row.bemiddeling_id,
    verantwoordelijkZorgkantoor: row.verantwoordelijk_zorgkantoor,
    vaststellingMoment:          row.vaststelling_moment,
    overdrachtDatum:             row.overdrachtdatum,   // DB kolom → spec veldnaam
    verhuisDatum:                row.verhuisdatum,
    overdrachtspecificatie: specificaties.map(s => ({
      overdrachtspecificatieID:           s.overdrachtspecificatie_id,
      _bemiddelingspecificatieId:         s.bemiddelingspecificatie_id,
      leveringsstatus:                    s.leveringsstatus,
      leveringsstatusClassificatie:       s.leveringsstatus_classificatie,
      oorspronkelijkeToewijzingEinddatum: s.oorspronkelijke_toewijzing_einddatum,
    })),
  };
}

const CLIENT_OPERATIES = new Set([
  'clientAanmaken', 'clientBijwerken', 'contactpersoonAanmaken', 'contactgegevensAanmaken'
]);

async function authorize(actor, operatie, context = {}) {
  // Autorisatie is al afgehandeld door PEP/PDP vóór dit punt.
  // Intern endpoint: actor.is_internal → verkeer gaat niet via PEP,
  // beveiliging loopt via X-Internal-Secret + Docker-netwerk isolatie.
  // Geen verdere OPA check — BR is bronhouder, oordeelt niet over toegang.
  if (actor?.is_internal) {
    logger.debug('authorize: intern verzoek', { operatie, uzovi: actor.uzovi });
  }
}

module.exports = {

  // ============================================================
  // bemiddelingAanmaken — BRB0013
  // ============================================================
  bemiddelingAanmaken: async (_, { input }, { actor, ipAdres }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });

    await authorize(actor, 'bemiddelingAanmaken', {
      verantwoordelijk_zorgkantoor: actor.uzovi,
    });

    try {
      const client = await db.upsertClient({
        bsn:              input.bsn,
        leefeenheid:      input.leefeenheid || null,
        huisarts:         input.huisarts || null,
        communicatievorm: input.communicatievorm || null,
        taal:             input.taal || null,
        uzovi:            actor.uzovi,
      });

      // BRB0013 multitenant check: filter op actor.uzovi zodat elk virtueel ZK-register
      // onafhankelijk is. ZK 5532 mag prima een bemiddeling aanmaken voor hetzelfde
      // wlzIndicatieID als ZK 5518 — dat zijn aparte (virtuele) registers.
      const bestaand = await db.getBemiddelingByWlzIndicatieId(input.wlzIndicatieID, actor.uzovi);
      if (bestaand) {
        logger.warn('Bemiddeling bestaat al voor wlzIndicatieID (zelfde ZK)', {
          wlzIndicatieID: input.wlzIndicatieID, uzovi: actor.uzovi,
        });
        throw new GraphQLError(
          `Er bestaat al een bemiddeling voor wlzIndicatieID ${input.wlzIndicatieID}`,
          { extensions: { code: 'CONFLICT' } }
        );
      }

      const bemiddeling = await db.createBemiddeling({
        clientId:                        client.client_id,
        wlzIndicatieId:                  input.wlzIndicatieID,
        verantwoordelijkZorgkantoor:     actor.uzovi,
        verantwoordelijkheidIngangsdatum: input.verantwoordelijkheidIngangsdatum||null,
      });

      await db.logAudit(
        actor.sub, actor.uzovi || actor.partij_id,
        'AANMAKEN', 'bemiddeling', bemiddeling.bemiddeling_id,
        null, bemiddeling, ipAdres
      );

      logger.info('Bemiddeling aangemaakt (BRB0013)', {
        bemiddelingID:  bemiddeling.bemiddeling_id,
        wlzIndicatieID: input.wlzIndicatieID,
        uzovi:          actor.uzovi,
      });

      bemiddeling.bsn = client.bsn;
      return mapBemiddeling(bemiddeling);

    } catch (err) {
      logger.error('bemiddelingAanmaken mislukt', { error: err.message });
      throw err;
    }
  },

  // ============================================================
  // bemiddelingspecificatieAanmaken — BRB0014/BRB0015
  // ============================================================
  bemiddelingspecificatieAanmaken: async (_, { input }, { actor, ipAdres }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });

    const bemiddeling = await db.getBemiddelingById(input.bemiddelingID);
    if (!bemiddeling) throw new GraphQLError('Bemiddeling niet gevonden', { extensions: { code: 'NOT_FOUND' } });

    await authorize(actor, 'bemiddelingspecificatieAanmaken', {
      verantwoordelijk_zorgkantoor: bemiddeling.verantwoordelijk_zorgkantoor,
    });

    try {
      const specificatie = await db.createBemiddelingspecificatie({
        bemiddelingId:          input.bemiddelingID,
        leveringsvorm:          input.leveringsvorm,
        zzpCode:                input.zzpCode,
        toewijzingIngangsdatum: input.toewijzingIngangsdatum,
        toewijzingEinddatum:    input.toewijzingEinddatum || null,
        instelling:             input.instelling,
        uitvoerendZorgkantoor:  input.uitvoerendZorgkantoor || null,
        percentage:             input.percentage || null,
        opname:                 input.opname !== undefined ? input.opname : null,
        soortToewijzing:        input.soortToewijzing,
        pgbPercentage:          input.pgbPercentage || null,
        etmalen:                input.etmalen || null,
        instellingBestemming:   input.instellingBestemming || null,
        vaststellingMoment:     input.vaststellingMoment,  // BRI0005: ZK-waarde
      });

      await db.logAudit(
        actor.sub, actor.uzovi || actor.partij_id,
        'AANMAKEN', 'bemiddelingspecificatie', specificatie.bemiddelingspecificatie_id,
        null, specificatie, ipAdres
      );

      logger.info('Bemiddelingspecificatie aangemaakt (BRB0014)', {
        bemiddelingspecificatieID: specificatie.bemiddelingspecificatie_id,
        instelling:                input.instelling,
        bemiddelingID:             input.bemiddelingID,
      });

      notif.notificeerZorgaanbiederToewijzing(specificatie, bemiddeling)
        .catch(err => logger.error('BRB0015 notificatie mislukt', { error: err.message }));

      // BRB0015b: Informatieve notificaties naar overlappende ZA's
      notif.notificeerInformatieveZorgaanbieders(specificatie, bemiddeling)
        .catch(err => logger.error('BRB0015b informatieve notificatie mislukt', { error: err.message }));

      // BRB0070: Notificeer uitvoerend ZK (conditioneel: alleen als uitvoerend ≠ verantwoordelijk)
      notif.notificeerNieuweSpecZorgkantoor(specificatie, bemiddeling)
        .catch(err => logger.error('BRB0070 notificatie mislukt', { error: err.message }));

      return mapSpecificatie(specificatie);

    } catch (err) {
      logger.error('bemiddelingspecificatieAanmaken mislukt', { error: err.message });
      throw err;
    }
  },

  // ============================================================
  // toewijzingBeeindigen — BRB0061
  // ============================================================
  toewijzingBeeindigen: async (_, { bemiddelingspecificatieID, input }, { actor, ipAdres }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });

    const specificatie = await db.getBemiddelingspecificatieById(bemiddelingspecificatieID);
    if (!specificatie) throw new GraphQLError('Specificatie niet gevonden', { extensions: { code: 'NOT_FOUND' } });

    const bemiddeling = await db.getBemiddelingById(specificatie.bemiddeling_id);

    await authorize(actor, 'toewijzingBeeindigen', {
      verantwoordelijk_zorgkantoor: bemiddeling?.verantwoordelijk_zorgkantoor,
    });

    try {
      const waardeVoor = { ...specificatie };
      const bijgewerkt = await db.updateBemiddelingspecificatie(
        bemiddelingspecificatieID,
        { toewijzingEinddatum: input.toewijzingEinddatum, redenIntrekking: input.redenIntrekking }
      );

      await db.logAudit(
        actor.sub, actor.uzovi || actor.partij_id,
        'BEËINDIGEN', 'bemiddelingspecificatie', bemiddelingspecificatieID,
        waardeVoor, bijgewerkt, ipAdres
      );

      logger.info('Toewijzing beëindigd (BRB0061)', { bemiddelingspecificatieID });

      // BRB0068: Notificeer ZA na wijziging spec (BRB0061 is een wijziging → GEWIJZIGDE notificatie)
      notif.notificeerGewijzigdeSpecZorgaanbieder(bijgewerkt, bemiddeling)
        .catch(err => logger.error('BRB0068 notificatie mislukt (toewijzingBeeindigen)', { error: err.message }));

      // BRB0071: Notificeer uitvoerend ZK (conditioneel)
      notif.notificeerGewijzigdeSpecZorgkantoor(bijgewerkt, bemiddeling)
        .catch(err => logger.error('BRB0071 notificatie mislukt (toewijzingBeeindigen)', { error: err.message }));

      return mapSpecificatie(bijgewerkt);

    } catch (err) {
      logger.error('toewijzingBeeindigen mislukt', { error: err.message });
      throw err;
    }
  },

  // ============================================================
  // regiehouderVastleggen — BRB0043/BRB0058
  // ============================================================
  regiehouderVastleggen: async (_, { input }, { actor, ipAdres }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });

    const bemiddeling = await db.getBemiddelingById(input.bemiddelingID);
    if (!bemiddeling) throw new GraphQLError('Bemiddeling niet gevonden', { extensions: { code: 'NOT_FOUND' } });

    await authorize(actor, 'regiehouderVastleggen', {
      verantwoordelijk_zorgkantoor: bemiddeling.verantwoordelijk_zorgkantoor,
    });

    try {
      const regiehouder = await db.createRegiehouder({
        bemiddelingId: input.bemiddelingID,
        instelling:    input.instelling,
        regierol:      input.regierol,
        ingangsdatum:  input.ingangsdatum,
        einddatum:     input.einddatum || null,
      });

      await db.logAudit(
        actor.sub, actor.uzovi || actor.partij_id,
        'AANMAKEN', 'regiehouder', regiehouder.regiehouder_id,
        null, regiehouder, ipAdres
      );

      logger.info('Regiehouder vastgelegd (BRB0043)', {
        regiehouderID:  regiehouder.regiehouder_id,
        instelling:     input.instelling,
        bemiddelingID:  input.bemiddelingID,
      });

      notif.notificeerZorgaanbiederRegiehouder(regiehouder, bemiddeling)
        .catch(err => logger.error('BRB0058 notificatie mislukt', { error: err.message }));

      return mapRegiehouder(regiehouder);

    } catch (err) {
      logger.error('regiehouderVastleggen mislukt', { error: err.message });
      throw err;
    }
  },

  // ============================================================
  // clientAanmaken — BRB0009/BRB0010/BRB0011
  // ============================================================
  clientAanmaken: async (_, { input }, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
    await authorize(actor, 'clientAanmaken', { verantwoordelijk_zorgkantoor: actor.uzovi });

    try {
      const client = await db.createClient({
        bsn: input.bsn, leefeenheid: input.leefeenheid || null,
        huisarts: input.huisarts || null,
        communicatievorm: input.communicatievorm || null,
        taal: input.taal || null,
        uzovi: actor.uzovi,
      });
      if (!client) throw new Error('db.createClient retourneerde geen rij');
      logger.info('Client aangemaakt', { clientID: client.client_id });
      return mapClient(client);
    } catch (err) {
      logger.error('clientAanmaken mislukt', { error: err.message });
      throw new GraphQLError('Client aanmaken mislukt: ' + err.message, { extensions: { code: 'INTERNAL_SERVER_ERROR' } });
    }
  },

  // ============================================================
  // clientBijwerken — BRB0011
  // ============================================================
  clientBijwerken: async (_, { clientID, input }, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
    await authorize(actor, 'clientBijwerken', { verantwoordelijk_zorgkantoor: actor.uzovi });
    const client = await db.updateClient(clientID, input);
    if (!client) throw new GraphQLError('Client niet gevonden', { extensions: { code: 'NOT_FOUND' } });
    return mapClient(client);
  },

  // ============================================================
  // contactpersoonAanmaken — BRB0002/BRB0003/BRB0004
  // ============================================================
  contactpersoonAanmaken: async (_, { input }, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
    await authorize(actor, 'contactpersoonAanmaken', { verantwoordelijk_zorgkantoor: actor.uzovi });
    const cp = await db.createContactpersoon(input);
    logger.info('Contactpersoon aangemaakt', { contactpersoonID: cp.contactpersoon_id });
    return mapContactpersoon(cp);
  },

  // ============================================================
  // contactgegevensAanmaken — BRB0006/BRB0007
  // ============================================================
  contactgegevensAanmaken: async (_, { input }, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
    await authorize(actor, 'contactgegevensAanmaken', { verantwoordelijk_zorgkantoor: actor.uzovi });
    const cg = await db.createContactgegevens(input);
    logger.info('Contactgegevens aangemaakt', { clientContactgegevensID: cg.contactgegevens_id });
    return mapClientContactgegevens(cg);
  },

  // ============================================================
  // overdrachtAanmaken — BRB0052/BRB0053
  // ============================================================
  overdrachtAanmaken: async (_, { input }, { actor, ipAdres }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });

    const bemiddeling = await db.getBemiddelingById(input.bemiddelingID);
    if (!bemiddeling) throw new GraphQLError('Bemiddeling niet gevonden', { extensions: { code: 'NOT_FOUND' } });

    await authorize(actor, 'bemiddelingAanmaken', {
      verantwoordelijk_zorgkantoor: bemiddeling.verantwoordelijk_zorgkantoor,
    });

    const overdracht = await db.createOverdracht({
      bemiddelingId:               input.bemiddelingID,
      verantwoordelijkZorgkantoor: input.verantwoordelijkZorgkantoor,
      overdrachtdatum:             input.overdrachtDatum,
      verhuisdatum:                input.verhuisDatum,
      vaststellingMoment:          input.vaststellingMoment,  // BRI0005: ZK-waarde
    });

    const specificaties = [];
    for (const spec of (input.specificaties || [])) {
      const os = await db.createOverdrachtspecificatie({
        overdrachtId:                       overdracht.overdracht_id,
        bemiddelingspecificatieId:          spec.bemiddelingspecificatieID,
        leveringsstatus:                    spec.leveringsstatus,
        leveringsstatusClassificatie:       spec.leveringsstatusClassificatie,
        oorspronkelijkeToewijzingEinddatum: spec.oorspronkelijkeToewijzingEinddatum,
      });
      specificaties.push(os);
    }

    await db.logAudit(actor.sub, actor.uzovi, 'AANMAKEN', 'overdracht', overdracht.overdracht_id, null, overdracht, ipAdres);
    logger.info('Overdracht aangemaakt (BRB0052)', { overdrachtID: overdracht.overdracht_id });

    notif.notificeerNieuwZorgkantoorOverdracht(overdracht, bemiddeling)
      .catch(err => logger.error('BRB0053 notificatie mislukt', { error: err.message }));

    return mapOverdracht(overdracht, specificaties);
  },
};

// ============================================================
// Bijwerken resolvers
// ============================================================
module.exports.contactpersoonBijwerken = async (_, { contactpersoonID, input }, { actor }) => {
  if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
  await authorize(actor, 'contactpersoonAanmaken', { verantwoordelijk_zorgkantoor: actor.uzovi });
  const row = await db.updateContactpersoon(contactpersoonID, input);
  if (!row) throw new GraphQLError('Contactpersoon niet gevonden', { extensions: { code: 'NOT_FOUND' } });
  return mapContactpersoon(row);
};

module.exports.contactgegevensBijwerken = async (_, { clientContactgegevensID, input }, { actor }) => {
  if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
  await authorize(actor, 'contactgegevensAanmaken', { verantwoordelijk_zorgkantoor: actor.uzovi });
  const row = await db.updateContactgegevens(clientContactgegevensID, input);
  if (!row) throw new GraphQLError('Contactgegevens niet gevonden', { extensions: { code: 'NOT_FOUND' } });
  return mapClientContactgegevens(row);
};

module.exports.bemiddelingBijwerken = async (_, { bemiddelingID, input }, { actor }) => {
  if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
  await authorize(actor, 'bemiddelingAanmaken', { verantwoordelijk_zorgkantoor: actor.uzovi });
  const row = await db.updateBemiddeling(bemiddelingID, input);
  if (!row) throw new GraphQLError('Bemiddeling niet gevonden', { extensions: { code: 'NOT_FOUND' } });
  return mapBemiddeling(row);
};

module.exports.bemiddelingspecificatieBijwerken = async (_, { bemiddelingspecificatieID, input }, { actor }) => {
  if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
  await authorize(actor, 'bemiddelingspecificatieAanmaken', { verantwoordelijk_zorgkantoor: actor.uzovi });
  const row = await db.updateBemiddelingspecificatie(bemiddelingspecificatieID, input);
  if (!row) throw new GraphQLError('Specificatie niet gevonden', { extensions: { code: 'NOT_FOUND' } });

  // BRB0068: Notificeer ZA na wijziging spec
  const bemiddeling = await db.getBemiddelingById(row.bemiddeling_id).catch(() => null);
  if (bemiddeling) {
    notif.notificeerGewijzigdeSpecZorgaanbieder(row, bemiddeling)
      .catch(err => logger.error('BRB0068 notificatie mislukt (bijwerken)', { error: err.message }));
    // BRB0071: Notificeer uitvoerend ZK (conditioneel)
    notif.notificeerGewijzigdeSpecZorgkantoor(row, bemiddeling)
      .catch(err => logger.error('BRB0071 notificatie mislukt (bijwerken)', { error: err.message }));
  }

  return mapSpecificatie(row);
};

module.exports.regiehouderBijwerken = async (_, { regiehouderID, input }, { actor }) => {
  if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
  await authorize(actor, 'regiehouderVastleggen', { verantwoordelijk_zorgkantoor: actor.uzovi });
  const row = await db.updateRegiehouder(regiehouderID, input);
  if (!row) throw new GraphQLError('Regiehouder niet gevonden', { extensions: { code: 'NOT_FOUND' } });

  // BRB0059: Notificeer ZA na wijziging regiehouder (altijd wijziging van de periode)
  const bemiddeling = await db.getBemiddelingById(row.bemiddeling_id).catch(() => null);
  if (bemiddeling) {
    notif.notificeerGewijzigdeRegiehouder(row, bemiddeling)
      .catch(err => logger.error('BRB0059 notificatie mislukt', { error: err.message }));
  }

  return mapRegiehouder(row);
};

// ============================================================
// BRB0069/BRB0072: Verwijder Bemiddelingspecificatie
// ============================================================
module.exports.bemiddelingspecificatieVerwijderen = async (_, { bemiddelingspecificatieID }, { actor }) => {
  if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
  await authorize(actor, 'bemiddelingspecificatieAanmaken', { verantwoordelijk_zorgkantoor: actor.uzovi });

  // Haal spec op vóór verwijdering (voor notificaties)
  const row = await db.getBemiddelingspecificatieById(bemiddelingspecificatieID);
  if (!row) throw new GraphQLError('Specificatie niet gevonden', { extensions: { code: 'NOT_FOUND' } });

  const bemiddeling = await db.getBemiddelingById(row.bemiddeling_id).catch(() => null);

  // Verwijder uit BR
  await db.deleteBemiddelingspecificatie(bemiddelingspecificatieID);

  // BRB0069: Notificeer ZA na verwijdering spec
  // BRB0072: Notificeer uitvoerend ZK (conditioneel: alleen als uitvoerend ≠ verantwoordelijk)
  if (bemiddeling) {
    notif.notificeerVerwijderdeSpecZorgaanbieder(row, bemiddeling)
      .catch(err => logger.error('BRB0069 notificatie mislukt (verwijderen)', { error: err.message }));
    notif.notificeerVerwijderdeSpecZorgkantoor(row, bemiddeling)
      .catch(err => logger.error('BRB0072 notificatie mislukt (verwijderen)', { error: err.message }));
  }

  return true;
};

// ============================================================
// BRB0073: Verwijder Regiehouder
// ============================================================
module.exports.regiehouderVerwijderen = async (_, { regiehouderID }, { actor }) => {
  if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
  await authorize(actor, 'regiehouderVastleggen', { verantwoordelijk_zorgkantoor: actor.uzovi });

  // Haal regiehouder op vóór verwijdering (voor notificaties)
  const row = await db.getRegiehouderById(regiehouderID);
  if (!row) throw new GraphQLError('Regiehouder niet gevonden', { extensions: { code: 'NOT_FOUND' } });

  const bemiddeling = await db.getBemiddelingById(row.bemiddeling_id).catch(() => null);

  // Verwijder uit BR
  await db.deleteRegiehouder(regiehouderID);

  // BRB0073: Notificeer ZA na verwijdering regiehouder
  if (bemiddeling) {
    notif.notificeerVerwijderdeRegiehouder(row, bemiddeling)
      .catch(err => logger.error('BRB0073 notificatie mislukt (verwijderen)', { error: err.message }));
  }

  return true;
};

// ============================================================
// overdrachtBijwerken + overdrachtVerwijderen — sandbox-extensie
// Triggeren GEWIJZIGDE_/VERWIJDERDE_OVERDRACHT_ZORGKANTOOR notificaties.
// Tijdslot: hard blokkeren als overdrachtdatum <= today (audit-integriteit
// BRG0042/BRB0055). Hele cascade in één transactie.
// ============================================================

// Gedeelde pre-checks: bestaat de overdracht, mag deze actor muteren, en is
// het tijdslot nog open? Returnt het overdracht- en bemiddeling-record plus
// de oude datum als ISO-string voor cascade-heuristiek.
async function assertWijzigbareOverdracht(actor, overdrachtID, mutatieLabel) {
  if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });

  const overdracht = await db.getOverdrachtById(overdrachtID);
  if (!overdracht) throw new GraphQLError('Overdracht niet gevonden', { extensions: { code: 'NOT_FOUND' } });

  const bemiddeling = await db.getBemiddelingById(overdracht.bemiddeling_id);
  if (!bemiddeling) throw new GraphQLError('Bemiddeling niet gevonden', { extensions: { code: 'NOT_FOUND' } });

  if (!actor.is_internal && actor.uzovi && actor.uzovi !== bemiddeling.verantwoordelijk_zorgkantoor) {
    throw new GraphQLError(`Alleen het huidig verantwoordelijke ZK mag een overdracht ${mutatieLabel}`, {
      extensions: { code: 'FORBIDDEN' }
    });
  }

  const vandaag = new Date(); vandaag.setUTCHours(0, 0, 0, 0);
  const oudeDatum = String(overdracht.overdrachtdatum); // 'YYYY-MM-DD' (RS050)
  if (new Date(oudeDatum + 'T00:00:00Z') <= vandaag) {
    throw new GraphQLError(`Overdrachtdatum is verstreken — ${mutatieLabel} niet meer toegestaan (BRG0042/BRB0055)`, {
      extensions: { code: 'PRECONDITION_FAILED' }
    });
  }

  return { overdracht, bemiddeling, oudeDatum, vandaag };
}

module.exports.overdrachtBijwerken = async (_, { overdrachtID, input }, { actor, ipAdres }) => {
  const { overdracht, bemiddeling, oudeDatum, vandaag } =
    await assertWijzigbareOverdracht(actor, overdrachtID, 'wijzigen');

  const nieuweDatumStr = String(input.overdrachtDatum ?? oudeDatum);
  const nieuweVerhuis  = input.verhuisDatum ?? overdracht.verhuisdatum;
  const verhuisStr     = nieuweVerhuis ? String(nieuweVerhuis) : null;

  // BRG0042: nieuwe overdrachtdatum moet in de toekomst liggen
  if (new Date(nieuweDatumStr + 'T00:00:00Z') <= vandaag) {
    throw new GraphQLError('Nieuwe overdrachtdatum moet in de toekomst liggen (BRG0042)', {
      extensions: { code: 'PRECONDITION_FAILED' }
    });
  }

  // BRB0051: overdrachtdatum > verhuisdatum (UTC-vergelijking, niet TZ-afhankelijk)
  if (verhuisStr && new Date(nieuweDatumStr + 'T00:00:00Z') <= new Date(verhuisStr + 'T00:00:00Z')) {
    throw new GraphQLError('Overdrachtdatum moet ná de verhuisdatum liggen (BRB0051)', {
      extensions: { code: 'PRECONDITION_FAILED' }
    });
  }

  // BRG0043: bij PGB-spec moet overdrachtdatum 1 januari zijn
  if (!/^\d{4}-01-01$/.test(nieuweDatumStr) && await db.existsPgbSpec(overdracht.bemiddeling_id)) {
    throw new GraphQLError('Bemiddeling bevat een PGB-specificatie — overdrachtdatum moet 1 januari zijn (BRG0043)', {
      extensions: { code: 'PRECONDITION_FAILED' }
    });
  }

  const datumWijzigt   = nieuweDatumStr !== oudeDatum;
  const verhuisWijzigt = verhuisStr !== (overdracht.verhuisdatum ? String(overdracht.verhuisdatum) : null);

  // No-op: niets te wijzigen → niet aan vaststellingMoment + audit + notificatie raken
  if (!datumWijzigt && !verhuisWijzigt) {
    const huidigeSpecs = await db.getOverdrachtspecificatiesByOverdracht(overdrachtID);
    return mapOverdracht(overdracht, huidigeSpecs);
  }

  const client = await pool.connect();
  let nieuweOverdracht;
  let gecascadeerdeSpecs = [];
  try {
    await client.query('BEGIN');

    nieuweOverdracht = await db.updateOverdracht(client, overdrachtID, {
      overdrachtdatum:    nieuweDatumStr,
      verhuisdatum:       nieuweVerhuis,
      vaststellingMoment: new Date().toISOString(),
    });

    if (datumWijzigt) {
      await db.cascadeBemiddelingEinddatum(
        client, overdracht.bemiddeling_id, oudeDatum, nieuweDatumStr,
        bemiddeling.verantwoordelijk_zorgkantoor
      );
      gecascadeerdeSpecs = await db.cascadeSpecEinddatums(
        client, overdracht.bemiddeling_id, oudeDatum, nieuweDatumStr
      );
      await db.cascadeOverdrachtspec(client, overdrachtID, nieuweDatumStr);
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    logger.error('overdrachtBijwerken transactie mislukt', { error: err.message });
    throw err;
  } finally {
    client.release();
  }

  await db.logAudit(
    actor.sub, actor.uzovi || actor.partij_id,
    'WIJZIGEN', 'overdracht', overdrachtID,
    overdracht, nieuweOverdracht, ipAdres
  );
  logger.info('Overdracht bijgewerkt', { overdrachtID, datumWijzigt, cascadeSpecs: gecascadeerdeSpecs.length });

  notif.notificeerGewijzigdeOverdrachtZorgkantoor(nieuweOverdracht, bemiddeling)
    .catch(err => logger.error('GEWIJZIGDE_OVERDRACHT_ZORGKANTOOR mislukt', { error: err.message }));

  // BRB0068/BRB0071: per gecascadeerde spec ook ZA + uitvoerend ZK notificeren
  for (const spec of gecascadeerdeSpecs) {
    notif.notificeerGewijzigdeSpecZorgaanbieder(spec, bemiddeling)
      .catch(err => logger.error('BRB0068 cascade-notif mislukt', { error: err.message }));
    notif.notificeerGewijzigdeSpecZorgkantoor(spec, bemiddeling)
      .catch(err => logger.error('BRB0071 cascade-notif mislukt', { error: err.message }));
  }

  const nieuweSpecs = await db.getOverdrachtspecificatiesByOverdracht(overdrachtID);
  return mapOverdracht(nieuweOverdracht, nieuweSpecs);
};

module.exports.overdrachtVerwijderen = async (_, { overdrachtID }, { actor, ipAdres }) => {
  const { overdracht, bemiddeling, oudeDatum } =
    await assertWijzigbareOverdracht(actor, overdrachtID, 'verwijderen');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await db.deleteOverdracht(client, overdrachtID);
    // BRG0021-rollback: bemiddeling.verantwoordelijkheid_einddatum → NULL als
    // afgeleid van deze overdracht. Spec-einddatums (BRB0055-intrekkingen)
    // blijven staan (handmatige ZK-actie, geen automatische rollback).
    await db.cascadeBemiddelingEinddatum(
      client, overdracht.bemiddeling_id, oudeDatum, null,
      bemiddeling.verantwoordelijk_zorgkantoor
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    logger.error('overdrachtVerwijderen transactie mislukt', { error: err.message });
    throw err;
  } finally {
    client.release();
  }

  await db.logAudit(
    actor.sub, actor.uzovi || actor.partij_id,
    'VERWIJDEREN', 'overdracht', overdrachtID,
    overdracht, null, ipAdres
  );
  logger.info('Overdracht verwijderd', { overdrachtID });

  notif.notificeerVerwijderdeOverdrachtZorgkantoor(overdracht, bemiddeling)
    .catch(err => logger.error('VERWIJDERDE_OVERDRACHT_ZORGKANTOOR mislukt', { error: err.message }));

  return true;
};
