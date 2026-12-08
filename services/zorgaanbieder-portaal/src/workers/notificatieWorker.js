// notificatieWorker.js — Verwerkt ontvangen notificaties in het ZA portaal
//
// HERSCHREVEN voor 26-tabel structuur (2026-03-21)
// UITGEBREID met twee-staps BR raadpleging (2026-03-22)
//
// Twee-staps patroon conform UCBR-0002_3-raadplegen.md:
//   Stap 1: QBR-0001-ZA → spec + bemiddeling + client (basis)
//   Stap 2: QBR-0002-ZA (met einddatum) of QBR-0003-ZA (zonder einddatum)
//           → alle informatieve specs, contactpersonen, contactgegevens, regiehouders
//   Stap 3: QIR-0002-ZA → indicatie (JSONB) voor clientnaam + indicatiegegevens
//           (niet-kritiek: mag falen, gebruiker kan via /vernieuw-indicatie alsnog ophalen)
//
// Geraadpleegde bronnen:
//   queries.js (alle upsert functies)
//   bemiddelingsregister.js (QBR-0001-ZA, QBR-0002-ZA, QBR-0003-ZA, QBR-0009-ZAr)
//   indicatieregister.js (QIR-0002-ZA — wlzIndicatie)
//   BR autorisatiematrix (BRA0001, BRA0002, BRA0004, BRA0005, BRA0012)
//   RFC0008 (notificatie payload structuur)
//   iWlz-bemiddeling/raadplegen/zorgaanbieder/UCBR-0002_3-raadplegen.md
//   iWlz-bemiddeling/gql-query/zorgaanbieder/QBR-0001-ZA.graphql
//   iWlz-bemiddeling/gql-query/zorgaanbieder/QBR-0002-ZA.graphql
//   iWlz-bemiddeling/gql-query/zorgaanbieder/QBR-0003-ZA.graphql
//   iWlz-bemiddeling/gql-query/zorgaanbieder/QBR-0009-ZAr.graphql
//   iWlz-indicatie/gql-query/zorgaanbieder/QIR-0002-ZA.graphql
//
// EventTypes die ZA ontvangt (7 stuks, alle VERPLICHT vanuit BR):
//   - NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER
//   - GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER
//   - VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER
//   - NIEUWE_REGIEHOUDER_ZORGAANBIEDER
//   - GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER
//   - VERWIJDERDE_REGIEHOUDER_ZORGAANBIEDER
//   - INFORMATIEVE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER
//
// EventType die ZA ontvangt vanuit LR (1 stuk):
//   - NIEUW_VERZOEKAANBIEDER_AANBIEDER
'use strict';

const logger = require('../logger');
const { generateTraceId } = require('../tracing');
const db     = require('../db/queries');
const {
  specificatieById,
  volledigDossierMetEinddatum,
  volledigDossierZonderEinddatum,
  regiehouderById,
} = require('../graphql/bemiddelingsregister');
const { wlzIndicatie: fetchWlzIndicatie } = require('../graphql/indicatieregister');
const { leveringBySpec: fetchLeveringBySpec, verzoekAanbiederById: fetchVerzoekAanbiederById } = require('../graphql/leveringsregister');

const FALLBACK_AGB = process.env.OWN_AGB || '12345678';
const POLL_INTERVAL  = parseInt(process.env.NOTIF_POLL_MS || '5000');
const BATCH_SIZE     = 5;

// Timezone-safe datum helpers voor GQL variabelen
// PostgreSQL DATE → pg driver retourneert Date object in lokale timezone
// GQL Date! verwacht "YYYY-MM-DD", GQL DateTime! verwacht ISO string
function toDateStr(val) {
  if (!val) return null;
  if (typeof val === 'string') {
    // "2026-03-22" of "2026-03-22T09:39:24.985Z" → "2026-03-22"
    return val.substring(0, 10);
  }
  if (val instanceof Date) {
    // Gebruik lokale datum om timezone drift te voorkomen
    // (pg driver retourneert DATE als Date object in lokale timezone)
    return `${val.getFullYear()}-${String(val.getMonth()+1).padStart(2,'0')}-${String(val.getDate()).padStart(2,'0')}`;
  }
  return String(val).substring(0, 10);
}

function toDateTimeStr(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

let running = false;

// ─── Payload parsing conform RFC0008 ──────────────────────────────────────────

/**
 * Parse RFC0008 notificatie-payload.
 * Ondersteunt zowel het spec-formaat (subjectList) als het oude interne formaat.
 */
function parseNotificatiePayload(rawPayload) {
  let payload;
  try {
    payload = typeof rawPayload === 'string' ? JSON.parse(rawPayload) : rawPayload;
  } catch {
    payload = {};
  }

  // RFC0008 spec formaat: subjectList array
  if (payload?.subjectList?.length) {
    const subject0 = payload.subjectList[0];
    return {
      agbCode:          payload.ontvangerID || FALLBACK_AGB,
      bemiddelingID:    parseSubjectId(subject0.subject, 'Bemiddeling'),
      recordID:         subject0.recordID || null,
      specID:           parseSubjectId(subject0.recordID, 'Bemiddelingspecificatie'),
      regiehouderID:    parseSubjectId(subject0.recordID, 'Regiehouder'),
      afzenderID:       payload.afzenderID || null,
      afzenderIDType:   payload.afzenderIDType || null,
      timestamp:        payload.timestamp || null,
    };
  }

  // Backward compat: oud intern formaat
  const data = payload?.data || payload;
  return {
    agbCode:       data?.instelling || data?.ontvangerID || FALLBACK_AGB,
    bemiddelingID: data?.bemiddelingId || data?.bemiddelingID || null,
    specID:        data?.bemiddelingspecificatieId || data?.bemiddelingspecificatieID || null,
    regiehouderID: data?.regiehoulderId || data?.regiehouderID || null,
    recordID:      null,
    afzenderID:    data?.afzenderID || null,
    afzenderIDType: null,
    timestamp:     data?.timestamp || null,
  };
}

/**
 * Parse subject/recordID string: "Prefix/{uuid}" → uuid, of null als prefix niet matcht.
 */
function parseSubjectId(str, prefix) {
  if (!str || typeof str !== 'string') return null;
  const parts = str.split('/');
  if (parts.length === 2 && parts[0] === prefix) return parts[1];
  return null;
}

// ─── Helpers: verwerk BR-response naar br_cache_* tabellen ──────────────────

/**
 * Sla client + bemiddeling + spec op uit een QBR-0001-ZA response.
 * De response bevat spec → bemiddeling → client (genest).
 */
async function opslaanSpecResponse(spec, agbCode, notificatieId) {
  if (!spec) return;

  const bem    = spec.bemiddeling || {};
  const client = bem.client || {};

  // 1. Client → br_cache_client
  if (client.clientID) {
    await db.upsertBrClient({
      clientId: client.clientID,
      bsn: client.bsn,
      leefeenheid: client.leefeenheid || null,
      huisarts: client.huisarts || null,
      communicatievorm: client.communicatievorm || null,
      taal: client.taal || null,
      agbCode,
      notificatieId,
    });
  }

  // 2. Bemiddeling → br_cache_bemiddeling
  if (bem.bemiddelingID && client.clientID) {
    await db.upsertBrBemiddeling({
      bemiddelingId: bem.bemiddelingID,
      clientId: client.clientID,
      wlzIndicatieId: bem.wlzIndicatieID,
      verantwoordelijkZorgkantoor: bem.verantwoordelijkZorgkantoor,
      verantwoordelijkheidIngangsdatum: bem.verantwoordelijkheidIngangsdatum,
      verantwoordelijkheidEinddatum: bem.verantwoordelijkheidEinddatum || null,
      agbCode,
      notificatieId,
    });
  }

  // 3. Spec → br_cache_bemiddelingspecificatie
  await db.upsertBrSpec({
    bemiddelingspecificatieId: spec.bemiddelingspecificatieID,
    bemiddelingId: bem.bemiddelingID,
    leveringsvorm: spec.leveringsvorm,
    zzpCode: spec.zzpCode,
    instelling: spec.instelling,
    uitvoerendZorgkantoor: spec.uitvoerendZorgkantoor,
    vaststellingMoment: spec.vaststellingMoment,
    toewijzingIngangsdatum: spec.toewijzingIngangsdatum,
    toewijzingEinddatum: spec.toewijzingEinddatum || null,
    percentage: spec.percentage || null,
    opname: spec.opname || null,
    redenIntrekking: spec.redenIntrekking || null,
    etmalen: spec.etmalen || null,
    instellingBestemming: spec.instellingBestemming || null,
    soortToewijzing: spec.soortToewijzing,
    agbCode,
    notificatieId,
  });
}


/**
 * Sla alle sub-entiteiten op uit een QBR-0002-ZA of QBR-0003-ZA response.
 * De response bevat spec → bemiddeling → client (met contactgegevens, contactpersonen),
 *                         → bemiddelingspecificatie[] (informatief),
 *                         → regiehouder[]
 *
 * Dit is dezelfde logica als vernieuw-dossier in api.js, maar dan vanuit de worker.
 *
 * Geraadpleegde bronnen:
 *   api.js vernieuw-dossier (regels 329-448) — identieke upsert-logica
 *   BRA0002 (informatieve specs), BRA0004 (contactgegevens), BRA0005 (regiehouders)
 */
async function opslaanVolledigDossierResponse(volledigSpec, agbCode, notificatieId) {
  if (!volledigSpec) return { specs: 0, contactpersonen: 0, contactgegevens: 0, regiehouders: 0 };

  const bem    = volledigSpec.bemiddeling || {};
  const client = bem.client || {};
  const result = { specs: 0, contactpersonen: 0, contactgegevens: 0, regiehouders: 0 };

  // Client + bemiddeling zijn al opgeslagen door opslaanSpecResponse (stap 1).
  // Hier updaten we client met eventuele extra velden (leefeenheid, huisarts etc.)
  if (client.clientID) {
    await db.upsertBrClient({
      clientId: client.clientID,
      bsn: client.bsn,
      leefeenheid: client.leefeenheid || null,
      huisarts: client.huisarts || null,
      communicatievorm: client.communicatievorm || null,
      taal: client.taal || null,
      agbCode,
      notificatieId,
    });
  }

  // Informatieve + eigen specs (BRA0002)
  for (const s of (bem.bemiddelingspecificatie || [])) {
    await db.upsertBrSpec({
      bemiddelingspecificatieId: s.bemiddelingspecificatieID,
      bemiddelingId: bem.bemiddelingID,
      leveringsvorm: s.leveringsvorm, zzpCode: s.zzpCode,
      instelling: s.instelling, uitvoerendZorgkantoor: s.uitvoerendZorgkantoor,
      vaststellingMoment: s.vaststellingMoment,
      toewijzingIngangsdatum: s.toewijzingIngangsdatum,
      toewijzingEinddatum: s.toewijzingEinddatum || null,
      percentage: s.percentage || null, opname: s.opname || null,
      redenIntrekking: s.redenIntrekking || null, etmalen: s.etmalen || null,
      instellingBestemming: s.instellingBestemming || null,
      soortToewijzing: s.soortToewijzing,
      agbCode, notificatieId,
    });
    result.specs++;
  }

  // Contactpersonen + hun contactgegevens (BRA0004)
  for (const cp of (client.contactpersoon || [])) {
    await db.upsertBrContactpersoon({
      contactpersoonId: cp.contactpersoonID || cp.contactPersoonID,
      clientId: client.clientID,
      relatienummer: cp.relatienummer || cp.relatieNummer,
      volgorde: cp.volgorde, soortRelatie: cp.soortRelatie,
      rol: cp.rol, relatie: cp.relatie,
      geslachtsnaam: cp.geslachtsnaam,
      voorvoegselGeslachtsnaam: cp.voorvoegselGeslachtsnaam,
      partnernaam: cp.partnernaam,
      voorvoegselPartnernaam: cp.voorvoegselPartnernaam,
      voornamen: cp.voornamen, voorletters: cp.voorletters,
      roepnaam: cp.roepnaam, naamgebruik: cp.naamgebruik || cp.naamGebruik,
      geslacht: cp.geslacht,
      geboortedatum: cp.geboortedatum || cp.geboorteDatum,
      geboortedatumgebruik: cp.geboortedatumgebruik || cp.geboortedatumGebruik,
      ingangsdatum: cp.ingangsdatum, einddatum: cp.einddatum || null,
      agbCode, notificatieId,
    });
    result.contactpersonen++;

    // Contactgegevens van deze contactpersoon
    for (const cg of (cp.contactgegevens || [])) {
      await db.upsertBrContactgegevens({
        contactgegevensId: cg.contactpersoonContactgegevensID || cg.contactgegevensID,
        clientId: null, contactpersoonId: cp.contactpersoonID || cp.contactPersoonID,
        adressoort: cg.adressoort, straatnaam: cg.straatnaam,
        huisnummer: cg.huisnummer, huisletter: cg.huisletter,
        huisnummertoevoeging: cg.huisnummertoevoeging,
        aanduidingWoonadres: cg.aanduidingWoonadres,
        postcode: cg.postcode, plaatsnaam: cg.plaatsnaam, land: cg.land,
        telefoonnummer01: cg.telefoonnummer01, landnummer01: cg.landnummer01,
        telefoonnummer02: cg.telefoonnummer02, landnummer02: cg.landnummer02,
        emailadres: cg.emailadres,
        ingangsdatum: cg.ingangsdatum, einddatum: cg.einddatum || null,
        agbCode, notificatieId,
      });
      result.contactgegevens++;
    }
  }

  // Contactgegevens van client zelf (BRA0004)
  for (const cg of (client.contactgegevens || [])) {
    await db.upsertBrContactgegevens({
      contactgegevensId: cg.clientContactgegevensID || cg.contactgegevensID,
      clientId: client.clientID, contactpersoonId: null,
      adressoort: cg.adressoort, straatnaam: cg.straatnaam,
      huisnummer: cg.huisnummer, huisletter: cg.huisletter,
      huisnummertoevoeging: cg.huisnummertoevoeging,
      aanduidingWoonadres: cg.aanduidingWoonadres,
      postcode: cg.postcode, plaatsnaam: cg.plaatsnaam, land: cg.land,
      telefoonnummer01: cg.telefoonnummer01, landnummer01: cg.landnummer01,
      telefoonnummer02: cg.telefoonnummer02, landnummer02: cg.landnummer02,
      emailadres: cg.emailadres,
      ingangsdatum: cg.ingangsdatum, einddatum: cg.einddatum || null,
      agbCode, notificatieId,
    });
    result.contactgegevens++;
  }

  // Regiehouders (BRA0005)
  for (const rh of (bem.regiehouder || [])) {
    await db.upsertBrRegiehouder({
      regiehoulderId: rh.regiehouderID,
      bemiddelingId: bem.bemiddelingID,
      instelling: rh.instelling, regierol: rh.regierol,
      ingangsdatum: rh.ingangsdatum, einddatum: rh.einddatum || null,
      agbCode, notificatieId,
    });
    result.regiehouders++;
  }

  return result;
}


/**
 * Sla regiehouder op uit een QBR-0009-ZAr response in br_cache_regiehouder.
 *
 * De QBR-0009-ZAr-query is sinds ITEM-0062 ingekort tot de vijf BRA0012-scalars
 * (regiehouderID, instelling, ingangsdatum, einddatum, regierol). Bemiddeling
 * en Client worden via deze functie NIET meer ge-upsert: die data wordt al
 * gevuld door opslaanSpecResponse + opslaanVolledigDossierResponse via de
 * bemiddelingspecificatie-flow (QBR-0001/0002-ZA met BRA0001/BRA0002), de
 * enige route die er autorisatorisch recht op heeft.
 *
 * br_cache_regiehouder.bemiddeling_id is NOT NULL (migratie 001_initial.sql
 * r.174). De caller is verantwoordelijk voor het leveren van een geldige
 * bemiddelingId uit de notificatie-payload (parsed.bemiddelingID).
 */
async function opslaanRegiehouderResponse(rh, bemiddelingId, agbCode, notificatieId) {
  if (!rh) return;

  await db.upsertBrRegiehouder({
    regiehoulderId: rh.regiehouderID,
    bemiddelingId,
    instelling: rh.instelling,
    regierol: rh.regierol,
    ingangsdatum: rh.ingangsdatum,
    einddatum: rh.einddatum || null,
    agbCode,
    notificatieId,
  });
}


// ─── Verwerk één notificatie ──────────────────────────────────────────────────

async function verwerkNotificatie(notif) {
  const { notificatie_id: id, event_type: eventType } = notif;
  const parsed = parseNotificatiePayload(notif.payload);

  // RFC0022a §3.1.6: worker is originator — genereer TraceId per verwerking
  const traceId = generateTraceId();

  logger.info('Worker: verwerk notificatie', { id, eventType, agb: parsed.agbCode, bemId: parsed.bemiddelingID });

  switch (eventType) {

    // ═══════════════════════════════════════════════════════════════════════════
    // NIEUWE of GEWIJZIGDE bemiddelingspecificatie (BRA0001)
    //
    // Twee-staps patroon conform UCBR-0002_3-raadplegen.md:
    //   Stap 1: QBR-0001-ZA → spec + bemiddeling + client (basis)
    //   Stap 2: QBR-0002-ZA of QBR-0003-ZA → informatieve specs,
    //           contactpersonen, contactgegevens, regiehouders
    //
    // Where-parameters voor stap 2 komen uit het QBR-0001-ZA resultaat:
    //   toewijzingIngangsdatum, toewijzingEinddatum, vaststellingMoment
    // ═══════════════════════════════════════════════════════════════════════════
    case 'NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER':
    case 'GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER':
    case 'BEMIDDELINGSPECIFICATIE_GEREGISTREERD': {
      try {
        const agb    = parsed.agbCode;
        const specID = parsed.specID;

        if (!specID) {
          logger.warn('Worker: specID ontbreekt in subjectList', { id, eventType });
          await db.markeerFout(id, 'specID ontbreekt in subjectList');
          return;
        }

        // ── Stap 1: QBR-0001-ZA ──
        // Ophalen via verplichte filters bemiddelingspecificatieID + instelling
        const spec = await specificatieById(specID, agb, parsed.afzenderID, traceId);

        if (!spec) {
          logger.warn('Worker: spec niet gevonden of niet geautoriseerd (QBR-0001-ZA)', {
            id, specID, agb,
          });
          await db.markeerFout(id, `QBR-0001-ZA: spec ${specID} niet gevonden voor agb ${agb}`);
          return;
        }

        // Opslaan basis: spec + bemiddeling + client
        await opslaanSpecResponse(spec, agb, id);
        logger.info('Worker: stap 1 — spec opgeslagen via QBR-0001-ZA', { specID, agb });

        // ── Stap 2: QBR-0002-ZA of QBR-0003-ZA ──
        // Parameters uit stap 1 resultaat (conform UCBR-0002_3 stap 4-6)
        // toDateStr/toDateTimeStr: timezone-safe conversie voor GQL Date!/DateTime!
        const toewijzingIngangsdatum = toDateStr(spec.toewijzingIngangsdatum);
        const vaststellingMoment     = toDateTimeStr(spec.vaststellingMoment);
        const toewijzingEinddatum    = toDateStr(spec.toewijzingEinddatum);
        const dagVaststellingMoment  = toDateStr(spec.vaststellingMoment);
        const bronhouderUzovi        = spec.uitvoerendZorgkantoor || parsed.afzenderID;

        let volledigDossier = null;
        let queryNaam = '';

        try {
          if (toewijzingEinddatum) {
            // Stap 6: QBR-0002-ZA (spec heeft toewijzingEinddatum)
            queryNaam = 'QBR-0002-ZA';
            volledigDossier = await volledigDossierMetEinddatum(
              specID, agb,
              toewijzingIngangsdatum, vaststellingMoment,
              dagVaststellingMoment, toewijzingEinddatum,
              bronhouderUzovi, traceId
            );
          } else {
            // Stap 5: QBR-0003-ZA (spec heeft GEEN toewijzingEinddatum)
            queryNaam = 'QBR-0003-ZA';
            volledigDossier = await volledigDossierZonderEinddatum(
              specID, agb,
              toewijzingIngangsdatum, vaststellingMoment,
              dagVaststellingMoment,
              bronhouderUzovi, traceId
            );
          }
        } catch (stap2Err) {
          // Stap 2 mag falen — stap 1 data is al opgeslagen.
          // Gebruiker kan later via /vernieuw-dossier alsnog ophalen.
          logger.warn(`Worker: stap 2 (${queryNaam}) mislukt — stap 1 data bewaard`, {
            id, specID, agb, error: stap2Err.message,
          });
        }

        if (volledigDossier) {
          const saved = await opslaanVolledigDossierResponse(volledigDossier, agb, id);
          logger.info(`Worker: stap 2 — volledig dossier opgeslagen via ${queryNaam}`, {
            specID, agb, ...saved,
          });
        }

        // ── Stap 3: QIR-0002-ZA — Indicatie ophalen voor clientnaam ──
        // De naam van de cliënt zit alleen in het IR (niet in het BR).
        // wlzIndicatieID komt uit stap 1 (spec.bemiddeling.wlzIndicatieID).
        // BSN komt uit stap 1 (spec.bemiddeling.client.bsn).
        const bem = spec.bemiddeling || {};
        const wlzIndicatieId = bem.wlzIndicatieID;
        const bsn = bem.client?.bsn;
        if (wlzIndicatieId) {
          try {
            const indicatie = await fetchWlzIndicatie(wlzIndicatieId, agb, traceId);
            if (indicatie) {
              await db.upsertIndicatieCache(wlzIndicatieId, bsn, indicatie, agb);
              logger.info('Worker: stap 3 — indicatie opgeslagen via QIR-0002-ZA', {
                specID, agb, wlzIndicatieId,
              });
            } else {
              logger.warn('Worker: stap 3 — indicatie niet gevonden in IR', {
                specID, agb, wlzIndicatieId,
              });
            }
          } catch (irErr) {
            // IR fetch mag falen — niet-kritiek. Gebruiker kan via /vernieuw-indicatie alsnog ophalen.
            logger.warn('Worker: stap 3 (QIR-0002-ZA) mislukt — niet-kritiek', {
              id, specID, agb, wlzIndicatieId, error: irErr.message,
            });
          }
        }

        // ── Stap 4: Auto-create za_client + za_levering ──────────────────────
        // Bij NIEUWE toewijzing: levering direct aanmaken zodat de gebruiker
        // meteen leveringperiodes etc. kan registreren zonder handmatige stap.
        // Bij GEWIJZIGDE: levering bestaat al — createZaClient doet UPSERT.
        if (eventType === 'NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER' ||
            eventType === 'BEMIDDELINGSPECIFICATIE_GEREGISTREERD') {
          try {
            const zaClient = await db.createZaClient(bsn, agb);
            const bestaandeLev = await db.getZaLeveringBySpec(specID, agb);
            if (!bestaandeLev) {
              const zkCodes = await db.getZkCodesVoorSpec(specID, agb);
              const zaLevering = await db.createZaLevering(
                zaClient.za_client_id, specID, agb,
                zkCodes.verantwoordelijk_zorgkantoor, zkCodes.uitvoerend_zorgkantoor
              );
              logger.info('Worker: stap 4 — za_levering auto-aangemaakt', {
                specID, agb, zaLeveringId: zaLevering.za_levering_id,
              });
            } else {
              logger.debug('Worker: stap 4 — za_levering bestaat al', { specID, agb });
            }
          } catch (levErr) {
            // Auto-create mag falen — niet-kritiek. Gebruiker kan alsnog handmatig via inbox.
            logger.warn('Worker: stap 4 (auto-create za_levering) mislukt — niet-kritiek', {
              id, specID, agb, error: levErr.message,
            });
          }
        }

        await db.markeerVerwerkt(id);
      } catch (err) {
        logger.error('Worker: spec ophalen mislukt', { id, error: err.message });
        await db.markeerFout(id, err.message);
      }
      break;
    }


    // ═══════════════════════════════════════════════════════════════════════════
    // INFORMATIEVE spec — van een andere ZA in dezelfde bemiddeling
    // De informatieve spec-data komt mee in stap 2 (QBR-0002/QBR-0003).
    // Bij een INFORMATIEVE notificatie is de data dus al opgehaald als de
    // eigen spec-notificatie eerder verwerkt is.
    // Voorlopig: markeer verwerkt.
    // ═══════════════════════════════════════════════════════════════════════════
    case 'INFORMATIEVE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER': {
      try {
        const agb              = parsed.agbCode;
        const informatiefSpecId = parsed.specID;
        const bemiddelingId     = parsed.bemiddelingID;

        if (!informatiefSpecId) {
          logger.warn('Worker: INFORMATIEVE notificatie zonder specID', { id });
          await db.markeerVerwerkt(id);
          break;
        }

        // Informatieve spec-data komt mee via stap 2 van de eigen spec-verwerking.
        // Daarnaast: LR-cache vernieuwen voor deze informatieve spec
        // zodat de leveringsstatus direct beschikbaar is zonder PEP-klik.
        // bronhouderAgb = de instelling uit de informatieve spec (de andere aanbieder)
        try {
          // Haal instelling (bronhouderAgb) op uit br_cache
          const brSpecs = await db.getInformatieveBrSpecs(bemiddelingId, agb);
          const brSpec = brSpecs.find(s => s.bemiddelingspecificatie_id === informatiefSpecId);
          if (brSpec?.instelling) {
            const lrData = await fetchLeveringBySpec(informatiefSpecId, agb, brSpec.instelling, traceId);
            if (lrData) {
              await db.saveLrCacheFromPep(lrData, informatiefSpecId, agb);
              logger.info('Worker: LR-cache bijgewerkt voor informatieve spec', {
                informatiefSpecId, bronhouder: brSpec.instelling,
              });
            }
          }
        } catch (lrErr) {
          // LR niet beschikbaar is verwacht — niet-blokkerend
          logger.debug('Worker: LR-cache refresh mislukt (niet-blokkerend)', {
            informatiefSpecId, error: lrErr.message,
          });
        }

        logger.info('Worker: informatieve spec verwerkt', {
          informatiefSpecId, bemiddelingId, agb,
        });
        await db.markeerVerwerkt(id);
      } catch (err) {
        logger.error('Worker: informatieve spec verwerken mislukt', { id, error: err.message });
        await db.markeerFout(id, err.message);
      }
      break;
    }


    // ═══════════════════════════════════════════════════════════════════════════
    // VERWIJDERDE spec — markeer als verwijderd in br_cache
    // Geen nieuwe BR-aanroep nodig — de spec bestaat niet meer
    // ═══════════════════════════════════════════════════════════════════════════
    case 'VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER': {
      try {
        const specID = parsed.specID;
        if (specID) {
          await db.markeerBrSpecVerwijderd(specID);
          logger.info('Worker: spec gemarkeerd als verwijderd', { specID });
        } else {
          logger.warn('Worker: VERWIJDERDE notificatie zonder specID', { id });
        }
        await db.markeerVerwerkt(id);
      } catch (err) {
        logger.error('Worker: verwijderde spec verwerken mislukt', { id, error: err.message });
        await db.markeerFout(id, err.message);
      }
      break;
    }


    // ═══════════════════════════════════════════════════════════════════════════
    // NIEUWE of GEWIJZIGDE regiehouder (BRA0012)
    // Ophalen via QBR-0009-ZAr → opslaan in br_cache_regiehouder
    //
    // bemiddelingID komt uit de notificatie-payload (subjectList[0].subject =
    // "Bemiddeling/{bemiddelingID}"), niet uit de QBR-0009-ZAr-response: dat
    // subtree is sinds ITEM-0062 uit de query verwijderd omdat BRA0012 het niet
    // dekt. br_cache_regiehouder.bemiddeling_id is NOT NULL — zonder
    // bemiddelingID in de payload weigeren we de notificatie expliciet (FOUT).
    // ═══════════════════════════════════════════════════════════════════════════
    case 'NIEUWE_REGIEHOUDER_ZORGAANBIEDER':
    case 'GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER': {
      try {
        const agb          = parsed.agbCode;
        const rhID         = parsed.regiehouderID;
        const bemiddelingId = parsed.bemiddelingID;

        if (!rhID) {
          logger.warn('Worker: regiehouderID ontbreekt in subjectList', { id, eventType });
          await db.markeerFout(id, 'regiehouderID ontbreekt in subjectList');
          return;
        }

        if (!bemiddelingId) {
          logger.warn('Worker: bemiddelingID ontbreekt in subjectList — kan br_cache_regiehouder niet vullen (NOT NULL FK)', {
            id, eventType, rhID, agb,
          });
          await db.markeerFout(id, 'bemiddelingID ontbreekt in subjectList (verplicht voor br_cache_regiehouder.bemiddeling_id NOT NULL)');
          return;
        }

        // QBR-0009-ZAr: ophalen via verplichte filters regiehouderID + instelling
        const regiehouder = await regiehouderById(rhID, agb, parsed.afzenderID, traceId);

        if (!regiehouder) {
          logger.warn('Worker: regiehouder niet gevonden of niet geautoriseerd (QBR-0009-ZAr)', {
            id, rhID, agb,
          });
          await db.markeerFout(id, `QBR-0009-ZAr: regiehouder ${rhID} niet gevonden voor agb ${agb}`);
          return;
        }

        // Opslaan in br_cache_regiehouder. bemiddelingId komt uit de payload,
        // niet uit de query (zie commentaar boven opslaanRegiehouderResponse).
        await opslaanRegiehouderResponse(regiehouder, bemiddelingId, agb, id);

        logger.info('Worker: regiehouder opgeslagen in br_cache via QBR-0009-ZAr', { rhID, agb, bemiddelingId });
        await db.markeerVerwerkt(id);
      } catch (err) {
        logger.error('Worker: regiehouder ophalen mislukt (QBR-0009-ZAr)', { id, error: err.message });
        await db.markeerFout(id, err.message);
      }
      break;
    }


    // ═══════════════════════════════════════════════════════════════════════════
    // VERWIJDERDE regiehouder — geen BR-aanroep nodig
    // ═══════════════════════════════════════════════════════════════════════════
    case 'VERWIJDERDE_REGIEHOUDER_ZORGAANBIEDER': {
      logger.info('Worker: regiehouder verwijderd ontvangen', { regiehouderID: parsed.regiehouderID });
      await db.markeerVerwerkt(id);
      break;
    }


    // ═══════════════════════════════════════════════════════════════════════════
    // LR-notificatie: NIEUW_VERZOEKAANBIEDER_AANBIEDER
    // ═══════════════════════════════════════════════════════════════════════════
    // LRB0058: na registratie VerzoekAanbieder → de aanbieder waarvoor de toewijzing is aangevraagd
    // LRA0006: aanbieder mag Verzoek+VerzoekAanbieder raadplegen waar zij als instelling in voorkomen
    // Payload: subject = "Verzoek/{verzoekId}", recordID = "VerzoekAanbieder/{vaId}"
    // afzenderID = AGB van de registrerende regiehouder (= bronhouder LR)
    case 'NIEUW_VERZOEKAANBIEDER_AANBIEDER': {
      const vaId = parseSubjectId(parsed.recordID, 'VerzoekAanbieder');
      const bronhouderAgb = parsed.afzenderID;
      const eigenAgb = parsed.agbCode;

      logger.info('Worker: LR notificatie NIEUW_VERZOEKAANBIEDER_AANBIEDER', {
        id, agb: eigenAgb, vaId, bronhouderAgb,
      });

      if (!vaId || !bronhouderAgb) {
        logger.warn('Worker: verzoekAanbiederID of bronhouderAgb ontbreekt in payload', { id, vaId, bronhouderAgb });
        await db.markeerFout(id, 'VerzoekAanbiederID of bronhouderAgb ontbreekt in notificatie payload');
        break;
      }

      // ITEM-0028: retry-mechanisme voor race-window tussen LR-sync-commit en
      // notificatie-verwerking. Wanneer saveLrCacheVerzoekVoorMij false
      // retourneert (vroege return wegens ontbrekend levering.client), plant de
      // worker een retry in via planRetryNotificatie (max 3 pogingen, interval
      // 30 sec). Pas na de derde mislukking → FOUT. De poll-query
      // getNieuwNotificaties filtert op volgende_poging_na, dus de uitgestelde
      // notificatie wordt pas opnieuw opgepikt nadat de wachttijd is verstreken.
      const MAX_RETRY_POGINGEN     = 3;
      const RETRY_INTERVAL_SECONDS = 30;

      try {
        // Ophalen via PEP → LR (QLR-0002-ZA / LRA0006)
        const pepData = await fetchVerzoekAanbiederById(vaId, eigenAgb, bronhouderAgb, traceId);
        if (pepData?.verzoek) {
          const opgeslagen = await db.saveLrCacheVerzoekVoorMij(pepData, eigenAgb, id);
          if (opgeslagen === true) {
            logger.info('Worker: verzoek voor mij opgeslagen in lr_cache', {
              id, vaId, verzoekID: pepData.verzoek.verzoekID,
              aanbieders: (pepData.verzoek.verzoekAanbieders || []).length,
            });
            await db.markeerVerwerkt(id);
          } else {
            // saveLrCacheVerzoekVoorMij retourneerde false → race-window (bijv.
            // levering.client nog niet stabiel in LR). Plan retry.
            const huidigePogingen = Number(notif.pogingen) || 0;
            if (huidigePogingen + 1 >= MAX_RETRY_POGINGEN) {
              const reden = `QLR-0002-ZA: levering.client ontbreekt na ${MAX_RETRY_POGINGEN} pogingen`;
              logger.warn('Worker: saveLrCacheVerzoekVoorMij definitief mislukt na max pogingen', {
                id, vaId, pogingen: huidigePogingen + 1, reden,
              });
              await db.markeerFout(id, reden);
            } else {
              const nieuwePogingen = await db.planRetryNotificatie(id, RETRY_INTERVAL_SECONDS);
              logger.warn('Worker: saveLrCacheVerzoekVoorMij niet opgeslagen (zie eerdere warn voor details)', {
                id, vaId, pogingen: nieuwePogingen,
                volgendePoging: `over ${RETRY_INTERVAL_SECONDS}s`,
              });
            }
          }
        } else {
          logger.warn('Worker: QLR-0002-ZA leeg resultaat', { id, vaId, bronhouderAgb });
          await db.markeerVerwerkt(id);
        }
      } catch (err) {
        // Niet-kritiek: notificatie is ontvangen, data ophalen kan later opnieuw
        logger.warn('Worker: QLR-0002-ZA ophalen mislukt (niet kritiek)', { id, vaId, error: err.message });
        await db.markeerVerwerkt(id);
      }

      break;
    }


    // ═══════════════════════════════════════════════════════════════════════════
    // Onbekend eventType — markeer verwerkt zodat de queue niet blokkeert
    // ═══════════════════════════════════════════════════════════════════════════
    default: {
      logger.info(`Worker: onbekend eventType '${eventType}' — markeer verwerkt`, { id });
      await db.markeerVerwerkt(id);
    }
  }
}

// ─── Poll-lus ────────────────────────────────────────────────────────────────

async function pollOnce() {
  if (running) return;
  running = true;
  try {
    const notificaties = await db.getNieuwNotificaties(BATCH_SIZE);
    for (const notif of notificaties) {
      await db.markeerInBehandeling(notif.notificatie_id);
      try {
        await verwerkNotificatie(notif);
      } catch (err) {
        logger.error('Worker: onverwachte fout', { id: notif.notificatie_id, error: err.message });
        await db.markeerFout(notif.notificatie_id, err.message).catch(() => {});
      }
    }
  } catch (err) {
    logger.error('Worker: poll fout', { error: err.message });
  } finally {
    running = false;
  }
}

// ─── Starten / stoppen ────────────────────────────────────────────────────────

let intervalHandle = null;

function start() {
  if (intervalHandle) return;
  logger.info('Notificatie-worker gestart', { pollIntervalMs: POLL_INTERVAL, fallbackAgb: FALLBACK_AGB });
  // Eerste poll na 10s (geeft DB tijd om klaar te zijn)
  setTimeout(() => {
    pollOnce();
    intervalHandle = setInterval(pollOnce, POLL_INTERVAL);
  }, 10_000);
}

function stop() {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
    logger.info('Notificatie-worker gestopt');
  }
}

module.exports = { start, stop };
