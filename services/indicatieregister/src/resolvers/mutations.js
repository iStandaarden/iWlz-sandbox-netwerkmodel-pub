// resolvers/mutations.js — alle Mutation resolvers
const db      = require('../db/queries');
const { GraphQLError } = require('graphql');
const logger  = require('../logger');
const { mapIndicatie } = require('./queries');
const notif   = require('../notifications/service');

// ============================================================
// IRB0005 / IRB0031: CIZ registreert volledig indicatiedossier
// ============================================================
async function indicatieAanmaken(_, { input }, { actor, ipAdres }) {
  if (!actor) throw new GraphQLError('Authenticatie vereist', {
    extensions: { code: 'UNAUTHENTICATED' }
  });

  if (actor.rol !== 'CIZ') {
    throw new GraphQLError('Alleen CIZ mag indicaties aanmaken (IRB0031)', {
      extensions: { code: 'FORBIDDEN' }
    });
  }

  // IRB0003: min. 1 grondslag verplicht
  if (!input.grondslagen || input.grondslagen.length === 0) {
    return {
      succes: false,
      indicatie: null,
      foutmelding: 'IRB0003: Minimaal één grondslag is verplicht'
    };
  }

  // IRB0003: min. 1 ZZP verplicht
  if (!input.zzps || input.zzps.length === 0) {
    return {
      succes: false,
      indicatie: null,
      foutmelding: 'IRB0003: Minimaal één geïndiceerd zorgzwaartepakket is verplicht'
    };
  }

  try {
    // Stap 1: Client aanmaken of bijwerken (IRB0014: BSN verplicht)
    const client = await db.upsertClient(input.client);

    // Stap 2: Indicatie aanmaken
    const indicatie = await db.createIndicatie(client.client_id, {
      ...input.indicatie,
      bsn: input.client.bsn
    });

    // Stap 3: Grondslagen opslaan (IRB0008: volgorde verplicht)
    await db.createGrondslagen(indicatie.wlz_indicatie_id, input.grondslagen);

    // Stap 4: ZZPs opslaan (IRB0024: geldigheid ZZP bepaalt geldigheid indicatie)
    for (const zzp of input.zzps) {
      await db.createZzp(indicatie.wlz_indicatie_id, zzp);
    }

    // Stap 5: Stoornissen opslaan (optioneel)
    if (input.stoornissen) {
      for (const stoornis of input.stoornissen) {
        await db.createStoornis(indicatie.wlz_indicatie_id, stoornis);
      }
    }

    // Stap 5b: StoornisScores opslaan (IR-2 spec: hangt direct onder WlzIndicatie, niet onder Stoornis)
    if (input.stoornisScores && input.stoornisScores.length > 0) {
      await db.createStoornisScores(indicatie.wlz_indicatie_id, input.stoornisScores);
    }

    // Stap 5c: Beperkingen opslaan (incl. geneste beperkingScores per beperking)
    // IndicatieDossierInput.beperkingen accepteert een lijst BeperkingInput;
    // BeperkingScore hangt onder Beperking via beperkingID (zie IR-2 ERD).
    if (input.beperkingen && input.beperkingen.length > 0) {
      for (const b of input.beperkingen) {
        const beperking = await db.createBeperking(indicatie.wlz_indicatie_id, b);
        if (b.beperkingScores && b.beperkingScores.length > 0) {
          await db.createBeperkingScores(beperking.beperking_id, b.beperkingScores);
        }
      }
    }

    // Stap 6: Wzd opslaan (IRB0029 — optioneel)
    if (input.wzd) {
      // WzdInput is één object (internal-schema.js); een lijst blijft ook werken.
      for (const w of [].concat(input.wzd)) {
        await db.pool?.query(
          `INSERT INTO wzd (wlz_indicatie_id, wzd_verklaring, ingangsdatum, einddatum)
           VALUES ($1, $2, $3, $4)`,
          [indicatie.wlz_indicatie_id, w.wzdVerklaring, w.ingangsdatum, w.einddatum || null]
        ).catch(() => {}); // Wzd is optioneel
      }
    }

    // Stap 7: Audit log
    await db.writeAuditLog({
      actor:       actor.name || actor.sub,
      partijId:    actor.partij_id || 'CIZ001',
      actie:       'INDICATIE_AANGEMAAKT',
      entiteitType: 'WlzIndicatie',
      entiteitId:  indicatie.wlz_indicatie_id,
      waardeNa:    indicatie,
      ipAdres,
    });

    logger.info('Indicatie aangemaakt', {
      wlzIndicatieId: indicatie.wlz_indicatie_id,
      besluitnummer: indicatie.besluitnummer,
      uzovi: indicatie.initieel_verantwoordelijk_zorgkantoor
    });

    // NIEUWE_INDICATIE_ZORGKANTOOR: notificeer initieel verantwoordelijk ZK (via PEP)
    notif.notificeerNieuweIndicatie(
      indicatie.wlz_indicatie_id,
      indicatie.initieel_verantwoordelijk_zorgkantoor
    ).catch(err => logger.error('IR notificeerNieuweIndicatie mislukt', { error: err.message }));

    return {
      succes:     true,
      indicatie:  mapIndicatie(indicatie),
      foutmelding: null
    };

  } catch (err) {
    logger.error('Indicatie aanmaken mislukt', { error: err.message });

    // IRB0023: uniek besluitnummer per cliënt
    if (err.code === '23505' && err.constraint === 'uq_wlz_indicatie_besluit') {
      return {
        succes: false,
        indicatie: null,
        foutmelding: 'IRB0023: Besluitnummer is niet uniek voor deze cliënt'
      };
    }

    return {
      succes:     false,
      indicatie:  null,
      foutmelding: `Technische fout: ${err.message}`
    };
  }
}

// ============================================================
// IRB0033: CIZ wijzigt indicatie
// ============================================================
async function indicatieWijzigen(_, args, { actor, ipAdres }) {
  // Het (interne) schema noemt het argument `wlzindicatieID`; oudere
  // aanroepen gebruikten `wlzIndicatieId`. Zonder deze regel was het
  // argument via GraphQL altijd undefined ("Indicatie niet gevonden").
  const { input } = args;
  const wlzIndicatieId = args.wlzindicatieID ?? args.wlzIndicatieId;
  if (!actor) throw new GraphQLError('Authenticatie vereist', {
    extensions: { code: 'UNAUTHENTICATED' }
  });

  if (actor.rol !== 'CIZ') {
    throw new GraphQLError('Alleen CIZ mag indicaties wijzigen (IRB0031)', {
      extensions: { code: 'FORBIDDEN' }
    });
  }

  const huidig = await db.getIndicatieById(wlzIndicatieId);
  if (!huidig) {
    return { succes: false, indicatie: null, foutmelding: 'Indicatie niet gevonden' };
  }

  try {
    const bijgewerkt = await db.updateIndicatie(wlzIndicatieId, input);

    await db.writeAuditLog({
      actor:       actor.name || actor.sub,
      partijId:    actor.partij_id || 'CIZ001',
      actie:       'INDICATIE_GEWIJZIGD',
      entiteitType: 'WlzIndicatie',
      entiteitId:  wlzIndicatieId,
      waardeBefore: huidig,
      waardeNa:    bijgewerkt,
      ipAdres,
    });

    return { succes: true, indicatie: mapIndicatie(bijgewerkt), foutmelding: null };

  } catch (err) {
    logger.error('Indicatie wijzigen mislukt', { error: err.message });
    return { succes: false, indicatie: null, foutmelding: err.message };
  }
}

// ============================================================
// IRB0032: CIZ registreert vervaldatum
// ============================================================
async function vervaldatumRegistreren(_, args, { actor, ipAdres }) {
  // Het (interne) schema noemt het argument `wlzindicatieID`; oudere
  // aanroepen gebruikten `wlzIndicatieId`. Zonder deze regel was het
  // argument via GraphQL altijd undefined ("Indicatie niet gevonden").
  const { vervaldatum } = args;
  const wlzIndicatieId = args.wlzindicatieID ?? args.wlzIndicatieId;
  if (!actor) throw new GraphQLError('Authenticatie vereist', {
    extensions: { code: 'UNAUTHENTICATED' }
  });

  if (actor.rol !== 'CIZ') {
    throw new GraphQLError('Alleen CIZ mag een vervaldatum registreren (IRB0031)', {
      extensions: { code: 'FORBIDDEN' }
    });
  }

  const huidig = await db.getIndicatieById(wlzIndicatieId);
  if (!huidig) {
    return { succes: false, indicatie: null, foutmelding: 'Indicatie niet gevonden' };
  }

  if (huidig.vervaldatum) {
    // Vervaldatum bestaat al — gebruik wijzigenoperatie
    return {
      succes: false,
      indicatie: null,
      foutmelding: 'IRB0032: Vervaldatum is al geregistreerd. Gebruik vervaldatumWijzigen.'
    };
  }

  try {
    const bijgewerkt = await db.setVervaldatum(wlzIndicatieId, vervaldatum);

    await db.writeAuditLog({
      actor:        actor.name || actor.sub,
      partijId:     actor.partij_id || 'CIZ001',
      actie:        'VERVALDATUM_GEREGISTREERD',
      entiteitType: 'WlzIndicatie',
      entiteitId:   wlzIndicatieId,
      waardeBefore: { vervaldatum: null },
      waardeNa:     { vervaldatum },
      ipAdres,
    });

    // VERVALLEN_INDICATIE_ZORGKANTOOR: notificeer alle betrokken ZK's (IRB0033)
    // notifications/service.js raadpleegt BR via PEP (QBR-0010-CIZ) om
    // alle betrokken ZK's te vinden (huidig, voormalig, toekomstig via overdracht).
    notif.notificeerVervallenIndicatie(
      wlzIndicatieId,
      bijgewerkt.initieel_verantwoordelijk_zorgkantoor
    ).catch(err => logger.error('IR notificeerVervallenIndicatie mislukt', { error: err.message }));

    return { succes: true, indicatie: mapIndicatie(bijgewerkt), foutmelding: null };

  } catch (err) {
    logger.error('Vervaldatum registreren mislukt', { error: err.message });
    return { succes: false, indicatie: null, foutmelding: err.message };
  }
}

// ============================================================
// IRB0032: CIZ wijzigt vervaldatum
// ============================================================
async function vervaldatumWijzigen(_, args, { actor, ipAdres }) {
  // Het (interne) schema noemt het argument `wlzindicatieID`; oudere
  // aanroepen gebruikten `wlzIndicatieId`. Zonder deze regel was het
  // argument via GraphQL altijd undefined ("Indicatie niet gevonden").
  const { vervaldatum } = args;
  const wlzIndicatieId = args.wlzindicatieID ?? args.wlzIndicatieId;
  if (!actor) throw new GraphQLError('Authenticatie vereist', {
    extensions: { code: 'UNAUTHENTICATED' }
  });

  if (actor.rol !== 'CIZ') {
    throw new GraphQLError('Alleen CIZ mag een vervaldatum wijzigen (IRB0031)', {
      extensions: { code: 'FORBIDDEN' }
    });
  }

  const huidig = await db.getIndicatieById(wlzIndicatieId);
  if (!huidig) {
    return { succes: false, indicatie: null, foutmelding: 'Indicatie niet gevonden' };
  }

  try {
    const bijgewerkt = await db.setVervaldatum(wlzIndicatieId, vervaldatum);

    await db.writeAuditLog({
      actor:        actor.name || actor.sub,
      partijId:     actor.partij_id || 'CIZ001',
      actie:        'VERVALDATUM_GEWIJZIGD',
      entiteitType: 'WlzIndicatie',
      entiteitId:   wlzIndicatieId,
      waardeBefore: { vervaldatum: huidig.vervaldatum },
      waardeNa:     { vervaldatum },
      ipAdres,
    });

    // VERVALLEN_INDICATIE_ZORGKANTOOR: ook bij WIJZIGEN moet de notificatie uit.
    // Spec iwlz-specs/indicatieregister-2/graphql/notificaties/VERVALLEN_INDICATIE_ZORGKANTOOR.md:
    // "De trigger voor de notificatie is: het registreren, wijzigen of verwijderen van de vervaldatum."
    notif.notificeerVervallenIndicatie(
      wlzIndicatieId,
      bijgewerkt.initieel_verantwoordelijk_zorgkantoor
    ).catch(err => logger.error('IR notificeerVervallenIndicatie mislukt', { error: err.message }));

    return { succes: true, indicatie: mapIndicatie(bijgewerkt), foutmelding: null };

  } catch (err) {
    logger.error('Vervaldatum wijzigen mislukt', { error: err.message });
    return { succes: false, indicatie: null, foutmelding: err.message };
  }
}

module.exports = {
  indicatieAanmaken,
  indicatieWijzigen,
  vervaldatumRegistreren,
  vervaldatumWijzigen,
};
