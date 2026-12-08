// resolvers/queries.js — Query resolvers Indicatieregister
// Conform officiële iStandaarden spec v1.7.0 / Indicatieregister 2
const db  = require('../db/queries');
const { GraphQLError } = require('graphql');
const logger = require('../logger');

// where-veld → kolom (WlzIndicatieFilterInput; het schema kent alleen eq).
const WHERE_KOLOMMEN = {
  wlzindicatieID:                      'wlz_indicatie_id',
  initieelVerantwoordelijkZorgkantoor: 'initieel_verantwoordelijk_zorgkantoor',
  bsn:                                 'bsn',
  besluitnummer:                       'besluitnummer',
  afgiftedatum:                        'afgiftedatum',
  ingangsdatum:                        'ingangsdatum',
};

// Alle where-velden als AND-voorwaarde: [[kolom, waarde], ...]. Een veld of
// operator die hier niet bekend is geeft BAD_USER_INPUT (nooit overslaan).
function eqFilters(where) {
  const uit = [];
  for (const [veld, ops] of Object.entries(where || {})) {
    if (ops === undefined || ops === null) continue;
    const kolom = WHERE_KOLOMMEN[veld];
    if (!kolom) throw new GraphQLError(`Filter niet ondersteund: veld ${veld}`, { extensions: { code: 'BAD_USER_INPUT' } });
    for (const [op, waarde] of Object.entries(ops)) {
      if (waarde === undefined) continue;
      if (op !== 'eq' || waarde === null) {
        throw new GraphQLError(`Filter niet ondersteund: operator ${veld}.${op}`, { extensions: { code: 'BAD_USER_INPUT' } });
      }
      uit.push([kolom, waarde]);
    }
  }
  return uit;
}
const voldoet = (row, filters) => filters.every(([kolom, waarde]) => String(row[kolom]) === String(waarde));

const queries = {

  health: () => 'OK',

  // ============================================================
  // wlzIndicatie(where: WlzIndicatieFilterInput): [WlzIndicatie!]!
  // Conform officiële spec — filter-gebaseerde query
  // IRA0001: ZK verantwoordelijk op afgiftedatum
  // IRA0002: ZK uitvoerend
  // IRA0003: ZA met actieve toewijzing
  // IRA0004: ZK verantwoordelijk via overdracht
  // ============================================================
  wlzIndicatie: async (_, { where }, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', {
      extensions: { code: 'UNAUTHENTICATED' }
    });

    // Filter bepaalt welke indicatie(s) opgehaald worden. De takken hieronder
    // kiezen kandidaten op één sleutel; daarna gelden alle where-velden.
    // IRA0001 heeft geen PIP-check: de PDP vergelijkt alleen
    // initieelVerantwoordelijkZorgkantoor uit de query met de uzovi in het
    // token. Negeerde het register dat veld naast wlzindicatieID, dan kon elk
    // zorgkantoor met zijn eigen uzovi elke indicatie raadplegen.
    const filter = where || {};
    const filters = eqFilters(where);

    // Ophalen op basis van filter
    let indicaties = [];

    if (filter.wlzindicatieID?.eq) {
      const row = await db.getIndicatieById(filter.wlzindicatieID.eq);
      if (row) indicaties = [row];
    } else if (filter.bsn?.eq) {
      indicaties = await db.getIndicatiesByBsn(filter.bsn.eq);
    } else if (filter.initieelVerantwoordelijkZorgkantoor?.eq) {
      indicaties = await db.getIndicatiesByZorgkantoor(
        filter.initieelVerantwoordelijkZorgkantoor.eq
      );
    } else if (actor.rol === 'ZORGKANTOOR' && actor.uzovi) {
      // Geen filter → eigen ZK
      indicaties = await db.getIndicatiesByZorgkantoor(actor.uzovi);
    } else if (actor.rol === 'CIZ') {
      indicaties = await db.getIndicatiesByZorgkantoor('%');
    } else {
      throw new GraphQLError('Filter vereist voor deze query', {
        extensions: { code: 'BAD_USER_INPUT' }
      });
    }

    // Autorisatie afgehandeld door PEP/PDP. WHERE-filter in de query
    // bepaalt welke indicaties de aanroeper mag zien.
    return indicaties.filter((r) => voldoet(r, filters)).map(mapIndicatie);
  },

  // Intern — developer portaal testgevallen-tab
  // Geen OPA check — alleen beschikbaar via /internal/graphql (X-Internal-Secret)
  testgevallen: async (_, __, { actor }) => {
    if (!actor) throw new GraphQLError('Authenticatie vereist', { extensions: { code: 'UNAUTHENTICATED' } });
    const rows = await db.getTestgevallen();
    return rows.map(r => ({
      wlzIndicatieID: r.wlz_indicatie_id,
      ingangsdatum:   r.ingangsdatum,
      einddatum:      r.einddatum,
      besluitnummer:  r.besluitnummer,
      afgiftedatum:   r.afgiftedatum,
      uzovi:          r.uzovi,
      bsn:            r.bsn,
      geslachtsnaam:  r.geslachtsnaam || null,
      voornamen:      r.voornamen     || null,
    }));
  },
};

// ============================================================
// Field resolvers voor WlzIndicatie (geneste data)
// Veldnamen conform spec v1.7.0
// ============================================================
const wlzIndicatieFieldResolvers = {

  // grondslag (was: grondslagen)
  grondslag: async (indicatie) => {
    const rows = await db.getGrondslagenByIndicatie(indicatie.wlzindicatieID);
    return rows.map(r => ({
      grondslagID: r.grondslag_id,
      grondslag:   r.grondslag,
      volgorde:    r.volgorde,
    }));
  },

  // geindiceerdZorgzwaartepakket (was: zzps)
  geindiceerdZorgzwaartepakket: async (indicatie) => {
    const rows = await db.getZzpsByIndicatie(indicatie.wlzindicatieID);
    return rows.map(r => ({
      geindiceerdZorgzwaartepakketID: r.geindiceerd_zzp_id,
      zzpCode:                        r.zzp_code,
      ingangsdatum:                   r.ingangsdatum,
      einddatum:                      r.einddatum,
      voorkeurClient:                 r.voorkeur_client,
      instellingVoorkeur:             r.instelling_voorkeur,
      financiering:                   r.financiering,
      commentaar:                     r.commentaar,
    }));
  },

  // stoornis (was: stoornissen)
  stoornis: async (indicatie) => {
    const rows = await db.getStorenisByIndicatie(indicatie.wlzindicatieID);
    return rows.map(r => ({
      stoornisID:           r.stoornis_id,
      grondslag:            r.grondslag,
      diagnoseCodelijst:    r.diagnose_codelijst,
      diagnoseSubCodelijst: r.diagnose_subcodelijst,
      ziektebeeldStoornis:  r.ziektebeeld_stoornis,
      prognose:             r.prognose,
      commentaar:           r.commentaar,
    }));
  },

  // stoornisScore — IR-2 spec: StoornisScore hangt direct onder WlzIndicatie via wlzIndicatieID
  stoornisScore: async (indicatie) => {
    const rows = await db.getStoornisScoresByIndicatie(indicatie.wlzindicatieID);
    return rows.map(r => ({
      stoornisScoreID: r.stoornis_score_id,
      stoornisVraag:   r.stoornis_vraag,
      stoornisScore:   r.stoornis_score,
      commentaar:      r.commentaar,
    }));
  },

  // beperking
  beperking: async (indicatie) => {
    const rows = await db.getBeperkingByIndicatie(indicatie.wlzindicatieID);
    return rows.map(r => ({
      beperkingID: r.beperking_id,
      categorie:   r.categorie,
      duur:        r.duur,
      commentaar:  r.commentaar,
    }));
  },

  // wzd — enkelvoud (was: array)
  wzd: async (indicatie) => {
    const rows = await db.getWzdByIndicatie(indicatie.wlzindicatieID);
    if (!rows || rows.length === 0) return null;
    const r = rows[0];
    return {
      wzdID:         r.wzd_id,
      wzdVerklaring: r.wzd_verklaring,
      ingangsdatum:  r.ingangsdatum,
      einddatum:     r.einddatum,
    };
  },

  client: async (indicatie) => {
    const row = await db.getClientById(indicatie.clientId);
    if (!row) return null;
    return mapClient(row);
  },
};

// ============================================================
// Field resolvers voor Client
// ============================================================
const clientFieldResolvers = {
  contactPersoon: async (client) => {
    const rows = await db.getContactpersonenByClient(client.clientID);
    return rows.map(r => ({
      contactPersoonID:         r.contact_persoon_id,
      relatieNummer:            r.relatienummer,
      volgorde:                 r.volgorde,
      soortRelatie:             r.soort_relatie,
      rol:                      r.rol,
      relatie:                  r.relatie,
      voornamen:                r.voornamen,
      roepnaam:                 r.roepnaam,
      voorletters:              r.voorletters,
      geslachtsnaam:            r.geslachtsnaam,
      voorvoegselGeslachtsnaam: r.voorvoegsel_geslachtsnaam,
      partnernaam:              r.partnernaam,
      voorvoegselPartnernaam:   r.voorvoegsel_partnernaam,
      naamGebruik:              r.naamgebruik,
      geslacht:                 r.geslacht,
      geboorteDatum:            r.geboortedatum,
      geboortedatumGebruik:     r.geboortedatumgebruik,
      ingangsdatum:             r.ingangsdatum,
      einddatum:                r.einddatum,
      clientID:                 r.client_id,
    }));
  },

  contactGegevens: async (client) => {
    const rows = await db.getContactgegevensByClient(client.clientID);
    return rows.map(mapContactGegevens);
  },
};

// ============================================================
// Field resolvers voor ContactPersoon
// ============================================================
const contactPersoonFieldResolvers = {
  contactGegevens: async (cp) => {
    const rows = await db.getContactgegevensByContactpersoon(cp.contactPersoonID);
    return rows.map(mapContactGegevens);
  },
};

// ============================================================
// Helpers
// ============================================================

// buildOpaContext — bouwt de OPA-input context op per indicatie
//
// IRA0001: initieel_verantwoordelijk_zorgkantoor komt UIT de IR-database
//          (niet van de aanroepende partij — die kan dit niet beïnvloeden)
//
// IRA0002: OPA doet zelf een PIP-call naar BR op basis van wlz_indicatie_id
// IRA0003: OPA doet zelf een PIP-call naar BR op basis van wlz_indicatie_id
// IRA0004: OPA doet zelf een PIP-call naar BR op basis van wlz_indicatie_id
//
// Er worden GEEN soft-context velden meegegeven die de aanroeper
// zelf kan sturen — alle verificatie vindt plaats in OPA (via DB of PIP).
function buildOpaContext(actor, indicatie) {
  return {
    // IRA0001 — waarde uit IR-database, niet uit het request
    initieel_verantwoordelijk_zorgkantoor: indicatie.initieel_verantwoordelijk_zorgkantoor,
    // IRA0002/IRA0003/IRA0004 — OPA gebruikt dit ID voor PIP-calls naar BR
    wlz_indicatie_id: indicatie.wlz_indicatie_id,
  };
}

function mapIndicatie(row) {
  return {
    // Spec veldnamen (lowercase i in wlzindicatieID)
    wlzindicatieID:                      row.wlz_indicatie_id,
    // Bewaar ook camelCase voor field resolvers die clientId/wlzIndicatieId nodig hebben
    clientId:                            row.client_id,
    bsn:                                 row.bsn,
    besluitnummer:                       row.besluitnummer,
    soortWlzindicatie:                   row.soort_wlz_indicatie,
    afgiftedatum:                        row.afgiftedatum,
    ingangsdatum:                        row.ingangsdatum,
    einddatum:                           row.einddatum,
    meerzorg:                            row.meerzorg != null ? String(row.meerzorg) : null,
    initieelVerantwoordelijkZorgkantoor: row.initieel_verantwoordelijk_zorgkantoor,
    vervaldatum:                         row.vervaldatum,
    commentaar:                          row.commentaar,
  };
}

function mapClient(row) {
  return {
    clientID:                  row.client_id,
    bsn:                       row.bsn,
    geheimeClient:             row.geheime_client != null ? String(row.geheime_client) : '2',
    geboorteDatum:             row.geboortedatum,
    geboortedatumGebruik:      row.geboortedatumgebruik,
    geslacht:                  row.geslacht,
    burgerlijkeStaat:          row.burgerlijke_staat,
    geslachtsnaam:             row.geslachtsnaam,
    voorvoegselGeslachtsnaam:  row.voorvoegsel_geslachtsnaam,
    partnernaam:               row.partnernaam,
    voorvoegselPartnernaam:    row.voorvoegsel_partnernaam,
    voornamen:                 row.voornamen,
    roepnaam:                  row.roepnaam,
    voorletters:               row.voorletters,
    naamGebruik:               row.naamgebruik,
    leefeenheid:               row.leefeenheid,
    agbcodeHuisarts:           row.huisarts || row.agbcode_huisarts,
    communicatieVorm:          row.communicatievorm,
    taal:                      row.taal,
    commentaar:                row.commentaar,
  };
}

function mapContactGegevens(r) {
  return {
    contactGegevensID: r.contactgegevens_id,
    clientID:          r.client_id,
    // SQL-alias: contact_persoon_id (niet contactpersoon_id)
    contactPersoonID:  r.contact_persoon_id,
    adres: r.adres_id ? {
      adresID:              r.adres_id,
      adresSoort:           r.adres_soort,
      straatnaam:           r.straatnaam,
      huisnummer:           r.huisnummer,
      huisletter:           r.huisletter,
      // kolom in DB: huisnummertoevoeging (geen underscore in midden)
      huisnummerToevoeging: r.huisnummertoevoeging,
      postcode:             r.postcode,
      plaatsnaam:           r.plaatsnaam,
      // SQL-alias: landcode
      landCode:             r.landcode,
      aanduidingWoonadres:  r.aanduiding_woonadres,
      ingangsdatum:         r.adres_ingangsdatum,
      einddatum:            r.adres_einddatum,
    } : null,
    telefoon: r.telefoon_id ? {
      telefoonID:     r.telefoon_id,
      telefoonnummer: r.telefoonnummer,
      landnummer:     r.landnummer,
      ingangsdatum:   r.telefoon_ingangsdatum,
      einddatum:      r.telefoon_einddatum,
    } : null,
    email: r.email_id ? {
      emailID:      r.email_id,
      emailadres:   r.emailadres,
      ingangsdatum: r.email_ingangsdatum,
      einddatum:    r.email_einddatum,
    } : null,
  };
}

// Beperking type resolver — beperkingScore ophalen per beperking
const BeperkingResolver = {
  beperkingScore: async (beperking) => {
    const rows = await db.getBeperkingScoreByBeperking(beperking.beperkingID);
    return rows.map(r => ({
      beperkingScoreID: r.beperking_score_id,
      beperkingVraag:   r.beperking_vraag,
      beperkingScore:   r.beperking_score,
      commentaar:       r.commentaar,
    }));
  },
};

module.exports = {
  eqFilters, voldoet,
  queries,
  wlzIndicatieFieldResolvers,
  clientFieldResolvers,
  contactPersoonFieldResolvers,
  BeperkingResolver,
  mapIndicatie,
};
