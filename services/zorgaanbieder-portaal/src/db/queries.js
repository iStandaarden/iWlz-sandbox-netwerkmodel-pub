// db/queries.js — Zorgaanbieder-portaal
// CRUD queries voor 26 tabellen (6 lagen)
// Kolomnamen geverifieerd tegen gedeployde 001_schema.sql (2026-03-21)
// Alle tabellen zijn multitenant (agb_code)
'use strict';
const pool   = require('./index');
const logger = require('../logger');

// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  LAAG 1: NOTIFICATIES                                                    ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

async function slaNotificatieOp({ eventType, register, referentieId, payload, agbCode }) {
  const r = await pool.query(
    `INSERT INTO ontvangen_notificatie (event_type, register, referentie_id, payload, agb_code)
     VALUES ($1, $2, $3, $4, $5) RETURNING notificatie_id`,
    [eventType, register, referentieId, JSON.stringify(payload), agbCode || null]
  );
  return r.rows[0].notificatie_id;
}

async function getNotificaties({ agbCode, limit = 100, register, status } = {}) {
  const conds = []; const params = [];
  if (agbCode)  { params.push(agbCode);  conds.push(`agb_code=$${params.length}`); }
  if (register) { params.push(register); conds.push(`register=$${params.length}`); }
  if (status)   { params.push(status);   conds.push(`status=$${params.length}`); }
  params.push(limit);
  const w = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  return (await pool.query(`SELECT * FROM ontvangen_notificatie ${w} ORDER BY ontvangen_op DESC LIMIT $${params.length}`, params)).rows;
}

async function getNotificatiesVoorClient({ agbCode, bsn, bemiddelingIds = [], limit = 50 } = {}) {
  const conds = [`agb_code = $1`]; const params = [agbCode];
  const ors = [];
  if (bsn) { params.push(`%${bsn}%`); ors.push(`payload::text LIKE $${params.length}`); }
  bemiddelingIds.forEach(id => { params.push(`%${id}%`); ors.push(`payload::text LIKE $${params.length}`); });
  if (ors.length) conds.push(`(${ors.join(' OR ')})`);
  params.push(limit);
  return (await pool.query(
    `SELECT * FROM ontvangen_notificatie WHERE ${conds.join(' AND ')} ORDER BY ontvangen_op DESC LIMIT $${params.length}`, params
  )).rows;
}

async function getNieuwNotificaties(limit = 10) {
  // ITEM-0028: filter op `volgende_poging_na` zodat ingeplande retries pas
  // worden opgepikt als hun wachttijd is verstreken. NULL = geen retry-uitstel
  // (= direct ophalen, oude gedrag).
  return (await pool.query(
    `SELECT * FROM ontvangen_notificatie
     WHERE status='NIEUW'
       AND (volgende_poging_na IS NULL OR volgende_poging_na <= NOW())
     ORDER BY ontvangen_op ASC
     LIMIT $1 FOR UPDATE SKIP LOCKED`, [limit]
  )).rows;
}

// ITEM-0028: retry-bookkeeping voor ontvangen_notificatie.
// Verhoogt `pogingen` met 1, zet status terug naar 'NIEUW' en plant de
// volgende poging in NOW() + intervalSeconden seconden. Retourneert het
// nieuwe `pogingen`-getal.
async function planRetryNotificatie(id, intervalSeconden = 30) {
  const r = await pool.query(
    `UPDATE ontvangen_notificatie
        SET status='NIEUW',
            verwerkt_op=NULL,
            fout_melding=NULL,
            pogingen = pogingen + 1,
            volgende_poging_na = NOW() + ($2 || ' seconds')::interval
      WHERE notificatie_id=$1
      RETURNING pogingen`,
    [id, String(intervalSeconden)]
  );
  return r.rows[0]?.pogingen ?? 0;
}

async function markeerInBehandeling(id) {
  await pool.query(`UPDATE ontvangen_notificatie SET status='IN_BEHANDELING', verwerkt_op=NULL WHERE notificatie_id=$1`, [id]);
}
async function markeerVerwerkt(id) {
  await pool.query(`UPDATE ontvangen_notificatie SET status='VERWERKT', verwerkt_op=NOW() WHERE notificatie_id=$1`, [id]);
}
async function markeerFout(id, reden) {
  await pool.query(`UPDATE ontvangen_notificatie SET status='FOUT', verwerkt_op=NOW(), fout_melding=$2 WHERE notificatie_id=$1`, [id, reden||null]);
}
async function resetNotificatie(id) {
  await pool.query(`UPDATE ontvangen_notificatie SET status='NIEUW', verwerkt_op=NULL, fout_melding=NULL WHERE notificatie_id=$1`, [id]);
}

async function telNotificatiesPerStatus(agbCode) {
  const q = agbCode
    ? { text: `SELECT status, COUNT(*)::int AS aantal FROM ontvangen_notificatie WHERE agb_code=$1 GROUP BY status`, values: [agbCode] }
    : { text: `SELECT status, COUNT(*)::int AS aantal FROM ontvangen_notificatie GROUP BY status`, values: [] };
  return (await pool.query(q)).rows;
}

// Verzonden
//
// ITEM-0039: `ontvangerIdType` is verplicht en moet expliciet door de caller
// worden meegegeven; pre-fix viel hij stil terug op `'UZOVI'`. Dat was voor 13
// van 14 LR-notificatietypes (alle `*_ZORGKANTOOR`) toevallig correct, maar
// fout voor `NIEUW_VERZOEKAANBIEDER_AANBIEDER` waar de ontvanger een
// zorgaanbieder is (IDType = `'AGB'`). Een stille default maskeerde de fout
// en maakte het type-foutprofiel afhankelijk van caller-discipline.
//
// Functie heeft momenteel geen callers in services/ (zie QA-pre-bevinding A
// in ITEM-0039) — deze guard is defensief voor toekomstig gebruik (cluster
// ITEM-0038/ITEM-0039: stille defaults op DB-laag worden vervangen door
// expliciete parameterisering).
//
// Spec-anker: `iwlz-specs/generiek/schema.md` — `enum IDTypeEnum { AGB, BSN,
// KVK, OIN, UZOVI }` (let op: de waarde is `'AGB'`, niet `'AGBCODE'` zoals
// sommige notificatie-MDs informatief vermelden; de generieke GraphQL-spec
// is leidend conform CLAUDE.md bron-hiërarchie 1).
//
// Toggle `APPLY_PRE_ITEM_0039_UZOVI_DEFAULT` simuleert het pre-fix gedrag
// (default vult `'UZOVI'` bij ontbrekende waarde) voor unit-test-negatief-
// bewijs. Geen productie-effect; default = false. Wordt op call-time gelezen
// zodat een test de env-var kan setten ná require('./queries').
const GELDIGE_ID_TYPES = ['AGB', 'BSN', 'KVK', 'OIN', 'UZOVI'];

async function slaVerzondenNotificatieOp({ eventType, referentieId, agbCode, ontvangerId, ontvangerIdType, payload }) {
  if (process.env.APPLY_PRE_ITEM_0039_UZOVI_DEFAULT === 'true') {
    // Pre-fix simulatie: stille fallback naar 'UZOVI' bij ontbrekende waarde.
    return (await pool.query(
      `INSERT INTO verzonden_notificatie (event_type, referentie_id, agb_code, ontvanger_id, ontvanger_id_type, payload)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING notificatie_id`,
      [eventType, referentieId, agbCode, ontvangerId, ontvangerIdType||'UZOVI', JSON.stringify(payload)]
    )).rows[0].notificatie_id;
  }

  if (!ontvangerIdType) {
    throw new Error(
      'slaVerzondenNotificatieOp: ontvangerIdType is verplicht; geef expliciet ' +
      '"AGB" of "UZOVI" (zie iwlz-specs/generiek/schema.md IDTypeEnum)'
    );
  }
  if (!GELDIGE_ID_TYPES.includes(ontvangerIdType)) {
    throw new Error(
      `slaVerzondenNotificatieOp: ontvangerIdType "${ontvangerIdType}" is ongeldig; ` +
      `toegestane waarden: ${GELDIGE_ID_TYPES.join(', ')} (IDTypeEnum, ` +
      `iwlz-specs/generiek/schema.md)`
    );
  }
  return (await pool.query(
    `INSERT INTO verzonden_notificatie (event_type, referentie_id, agb_code, ontvanger_id, ontvanger_id_type, payload)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING notificatie_id`,
    [eventType, referentieId, agbCode, ontvangerId, ontvangerIdType, JSON.stringify(payload)]
  )).rows[0].notificatie_id;
}

async function getVerzondenNotificaties({ agbCode, limit = 100 } = {}) {
  return (await pool.query(
    `SELECT * FROM verzonden_notificatie WHERE agb_code=$1 ORDER BY aangemaakt_op DESC LIMIT $2`, [agbCode, limit]
  )).rows;
}

// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  LAAG 2: BR-CACHE                                                        ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

async function upsertBrClient({ clientId, bsn, leefeenheid, huisarts, communicatievorm, taal, agbCode, notificatieId }) {
  return (await pool.query(
    `INSERT INTO br_cache_client (client_id, bsn, leefeenheid, huisarts, communicatievorm, taal, agb_code, notificatie_id, opgehaald_op)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
     ON CONFLICT (client_id, agb_code) DO UPDATE SET bsn=$2, leefeenheid=$3, huisarts=$4, communicatievorm=$5, taal=$6, notificatie_id=$8, opgehaald_op=NOW()
     RETURNING *`,
    [clientId, bsn, leefeenheid||null, huisarts||null, communicatievorm||null, taal||null, agbCode, notificatieId||null]
  )).rows[0];
}

async function getBrClientsByAgb(agbCode) {
  return (await pool.query(`SELECT * FROM br_cache_client WHERE agb_code=$1 ORDER BY opgehaald_op DESC`, [agbCode])).rows;
}

async function getBrClientByBsn(bsn, agbCode) {
  return (await pool.query(`SELECT * FROM br_cache_client WHERE bsn=$1 AND agb_code=$2`, [bsn, agbCode])).rows[0] || null;
}

// ITEM-0037: meervoudige variant van getBrClientByBsn.
//
// Achtergrond: in het BR zijn zorgkantoren gescheiden registers — elk ZK kent
// zijn eigen `clientID` voor dezelfde BSN en deelt die niet met andere ZK's.
// Bij een dossieroverdracht (cliënt verhuist van ZK A naar ZK B) ontstaat dus
// een NIEUWE br_cache_client-rij met een eigen clientID, terwijl de oude rij
// (met de bemiddeling die op einddatum wordt gezet) blijft bestaan. ZA-zijde
// is de plek waar deze meervoudigheid wordt verzoend, want de ZA kent beide
// ZK's via eigen ontvangen notificatie-stroom (UZOVI-discriminator, ITEM-0011).
//
// `getBrClientByBsn` (enkelvoud) retourneerde arbitrair de eerste rij zonder
// ORDER BY — daardoor toonde het dossier in de UI alleen bemiddelingen van
// één van de ZK's. Deze functie geeft ALLE rijen terug, gesorteerd op
// `opgehaald_op DESC` voor deterministische volgorde (nieuwste cache-update
// eerst). Callers itereren over de lijst en aggregeren bemiddelingen +
// contactpersonen + contactgegevens + regiehouders per clientID.
//
// User-besluit (ITEM-0037, 2026-06-01): "Zorgkantoren kennen elkaars clientID
// niet in het BR... zijn gescheiden registers. Is toevallig nu niet zo, maar
// in praktijk wel. Dus oplossing is A." (Fix op ZA-zijde, niet in BR-centraal.)
async function getBrClientsByBsn(bsn, agbCode) {
  return (await pool.query(
    `SELECT * FROM br_cache_client WHERE bsn=$1 AND agb_code=$2 ORDER BY opgehaald_op DESC`,
    [bsn, agbCode]
  )).rows;
}

async function upsertBrBemiddeling({ bemiddelingId, clientId, wlzIndicatieId, verantwoordelijkZorgkantoor, verantwoordelijkheidIngangsdatum, verantwoordelijkheidEinddatum, agbCode, notificatieId }) {
  return (await pool.query(
    `INSERT INTO br_cache_bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, verantwoordelijkheid_einddatum, agb_code, notificatie_id, opgehaald_op)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
     ON CONFLICT (bemiddeling_id, agb_code) DO UPDATE SET client_id=$2, wlz_indicatie_id=$3, verantwoordelijk_zorgkantoor=$4, verantwoordelijkheid_ingangsdatum=$5, verantwoordelijkheid_einddatum=$6, notificatie_id=$8, opgehaald_op=NOW()
     RETURNING *`,
    [bemiddelingId, clientId, wlzIndicatieId, verantwoordelijkZorgkantoor, verantwoordelijkheidIngangsdatum, verantwoordelijkheidEinddatum||null, agbCode, notificatieId||null]
  )).rows[0];
}

async function getBrBemiddelingenByClient(clientId, agbCode) {
  return (await pool.query(
    `SELECT * FROM br_cache_bemiddeling WHERE client_id=$1 AND agb_code=$2 ORDER BY verantwoordelijkheid_ingangsdatum DESC`, [clientId, agbCode]
  )).rows;
}

async function upsertBrSpec(s) {
  return (await pool.query(
    `INSERT INTO br_cache_bemiddelingspecificatie (
       bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling,
       uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, toewijzing_einddatum,
       percentage, opname, reden_intrekking, etmalen, instelling_bestemming, soort_toewijzing,
       agb_code, notificatie_id, opgehaald_op
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,NOW())
     ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO UPDATE SET
       bemiddeling_id=$2, leveringsvorm=$3, zzp_code=$4, instelling=$5,
       uitvoerend_zorgkantoor=$6, vaststelling_moment=$7, toewijzing_ingangsdatum=$8,
       toewijzing_einddatum=$9, percentage=$10, opname=$11, reden_intrekking=$12,
       etmalen=$13, instelling_bestemming=$14, soort_toewijzing=$15,
       agb_code=$16, notificatie_id=$17, opgehaald_op=NOW()
     RETURNING *`,
    [s.bemiddelingspecificatieId, s.bemiddelingId, s.leveringsvorm, s.zzpCode, s.instelling,
     s.uitvoerendZorgkantoor, s.vaststellingMoment, s.toewijzingIngangsdatum, s.toewijzingEinddatum||null,
     s.percentage||null, s.opname||null, s.redenIntrekking||null, s.etmalen||null,
     s.instellingBestemming||null, s.soortToewijzing, s.agbCode, s.notificatieId||null]
  )).rows[0];
}

async function markeerBrSpecVerwijderd(specId) {
  await pool.query(`UPDATE br_cache_bemiddelingspecificatie SET verwijderd=TRUE, opgehaald_op=NOW() WHERE bemiddelingspecificatie_id=$1`, [specId]);
}

// ITEM-0038: `instelling` als afzonderlijke parameter ($3) i.p.v. hergebruik van $2.
//
// Achtergrond: pre-fix gebruikte de query `... agb_code=$2 AND instelling=$2 ...`
// waarbij `agbCode` zowel de multi-tenant discriminator-kolom (cache-tenant)
// als de inhoudelijke toewijzende `instelling`-filter vulde. Voor de enige
// productie-caller (dossier-overzicht in routes/api.js) waren beide waarden
// per definitie gelijk (eigen AGB = toewijzende instelling), dus het werkte
// toevallig. Een toekomstige caller die `agbCode` en de te filteren
// `instelling` verschillend wil zetten, kreeg stil een onjuiste resultset.
//
// Spec-anker: BRA0001 — "Dan moet die zorgaanbieder als instelling in de
// Bemiddelingspecificatie zijn opgenomen". De `instelling`-filter is
// inhoudelijk verschillend van de cache-tenant `agb_code` en moet onafhankelijk
// parameteriseerbaar zijn. Bron: iwlz-specs/bemiddelingsregister-1/regels/
// autorisatieregel/BRA0001.md.
//
// Toggle `APPLY_PRE_ITEM_0038_DUBBELE_PARAMETER` simuleert het pre-fix gedrag
// voor unit-test-negatief-bewijs (geen productie-effect; default = false).
// Wordt op call-time gelezen zodat een test de env-var kan setten ná
// require('./queries').
async function getBrSpecsByBemiddeling(bemiddelingId, agbCode, instelling) {
  if (process.env.APPLY_PRE_ITEM_0038_DUBBELE_PARAMETER === 'true') {
    // Pre-fix simulatie: instelling hergebruikt $2 (agbCode), `instelling`-argument genegeerd.
    return (await pool.query(
      `SELECT * FROM br_cache_bemiddelingspecificatie WHERE bemiddeling_id=$1 AND agb_code=$2 AND instelling=$2 AND verwijderd=FALSE ORDER BY toewijzing_ingangsdatum DESC`,
      [bemiddelingId, agbCode]
    )).rows;
  }
  return (await pool.query(
    `SELECT * FROM br_cache_bemiddelingspecificatie WHERE bemiddeling_id=$1 AND agb_code=$2 AND instelling=$3 AND verwijderd=FALSE ORDER BY toewijzing_ingangsdatum DESC`,
    [bemiddelingId, agbCode, instelling]
  )).rows;
}

async function getEigenBrSpecs(agbCode) {
  return (await pool.query(
    `SELECT s.*, b.wlz_indicatie_id, b.verantwoordelijk_zorgkantoor, b.client_id, c.bsn
     FROM br_cache_bemiddelingspecificatie s
     JOIN br_cache_bemiddeling b ON b.bemiddeling_id = s.bemiddeling_id AND b.agb_code = s.agb_code
     JOIN br_cache_client c ON c.client_id = b.client_id AND c.agb_code = b.agb_code
     WHERE s.agb_code=$1 AND s.instelling=$1 AND s.verwijderd=FALSE
     ORDER BY s.toewijzing_ingangsdatum DESC`, [agbCode]
  )).rows;
}

async function getInformatieveBrSpecs(bemiddelingId, eigenAgb) {
  return (await pool.query(
    `SELECT * FROM br_cache_bemiddelingspecificatie WHERE bemiddeling_id=$1 AND agb_code=$2 AND instelling!=$2 AND verwijderd=FALSE ORDER BY toewijzing_ingangsdatum DESC`,
    [bemiddelingId, eigenAgb]
  )).rows;
}

// Contactpersoon
async function upsertBrContactpersoon(cp) {
  return (await pool.query(
    `INSERT INTO br_cache_contactpersoon (
       contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, rol, relatie,
       geslachtsnaam, voorvoegsel_geslachtsnaam, partnernaam, voorvoegsel_partnernaam,
       voornamen, voorletters, roepnaam, naamgebruik, geslacht,
       geboortedatum, geboortedatumgebruik, ingangsdatum, einddatum,
       agb_code, notificatie_id, opgehaald_op
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,NOW())
     ON CONFLICT (contactpersoon_id, agb_code) DO UPDATE SET
       client_id=$2, relatienummer=$3, volgorde=$4, soort_relatie=$5, rol=$6, relatie=$7,
       geslachtsnaam=$8, voorvoegsel_geslachtsnaam=$9, partnernaam=$10, voorvoegsel_partnernaam=$11,
       voornamen=$12, voorletters=$13, roepnaam=$14, naamgebruik=$15, geslacht=$16,
       geboortedatum=$17, geboortedatumgebruik=$18, ingangsdatum=$19, einddatum=$20,
       agb_code=$21, notificatie_id=$22, opgehaald_op=NOW()
     RETURNING *`,
    [cp.contactpersoonId, cp.clientId, cp.relatienummer, cp.volgorde||null,
     cp.soortRelatie, cp.rol||null, cp.relatie||null,
     cp.geslachtsnaam||null, cp.voorvoegselGeslachtsnaam||null,
     cp.partnernaam||null, cp.voorvoegselPartnernaam||null,
     cp.voornamen||null, cp.voorletters||null, cp.roepnaam||null,
     cp.naamgebruik||null, cp.geslacht||null,
     cp.geboortedatum||null, cp.geboortedatumgebruik||null,
     cp.ingangsdatum, cp.einddatum||null, cp.agbCode, cp.notificatieId||null]
  )).rows[0];
}

async function getBrContactpersonenByClient(clientId, agbCode) {
  return (await pool.query(
    `SELECT * FROM br_cache_contactpersoon WHERE client_id=$1 AND agb_code=$2 ORDER BY volgorde ASC NULLS LAST`, [clientId, agbCode]
  )).rows;
}

// Contactgegevens
async function upsertBrContactgegevens(cg) {
  return (await pool.query(
    `INSERT INTO br_cache_contactgegevens (
       contactgegevens_id, client_id, contactpersoon_id, adressoort,
       straatnaam, huisnummer, huisletter, huisnummertoevoeging, aanduiding_woonadres,
       postcode, plaatsnaam, land, telefoonnummer_01, landnummer_01,
       telefoonnummer_02, landnummer_02, emailadres, ingangsdatum, einddatum,
       agb_code, notificatie_id, opgehaald_op
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,NOW())
     ON CONFLICT (contactgegevens_id, agb_code) DO UPDATE SET
       client_id=$2, contactpersoon_id=$3, adressoort=$4,
       straatnaam=$5, huisnummer=$6, huisletter=$7, huisnummertoevoeging=$8,
       aanduiding_woonadres=$9, postcode=$10, plaatsnaam=$11, land=$12,
       telefoonnummer_01=$13, landnummer_01=$14, telefoonnummer_02=$15, landnummer_02=$16,
       emailadres=$17, ingangsdatum=$18, einddatum=$19,
       agb_code=$20, notificatie_id=$21, opgehaald_op=NOW()
     RETURNING *`,
    [cg.contactgegevensId, cg.clientId||null, cg.contactpersoonId||null,
     cg.adressoort, cg.straatnaam||null, cg.huisnummer||null,
     cg.huisletter||null, cg.huisnummertoevoeging||null, cg.aanduidingWoonadres||null,
     cg.postcode||null, cg.plaatsnaam||null, cg.land||null,
     cg.telefoonnummer01||null, cg.landnummer01||null,
     cg.telefoonnummer02||null, cg.landnummer02||null,
     cg.emailadres||null, cg.ingangsdatum, cg.einddatum||null,
     cg.agbCode, cg.notificatieId||null]
  )).rows[0];
}

async function getBrContactgegevensByClient(clientId, agbCode) {
  return (await pool.query(
    `SELECT * FROM br_cache_contactgegevens WHERE client_id=$1 AND contactpersoon_id IS NULL AND agb_code=$2 ORDER BY ingangsdatum DESC`, [clientId, agbCode]
  )).rows;
}

async function getBrContactgegevensByContactpersoon(contactpersoonId, agbCode) {
  return (await pool.query(
    `SELECT * FROM br_cache_contactgegevens WHERE contactpersoon_id=$1 AND agb_code=$2 ORDER BY ingangsdatum DESC`, [contactpersoonId, agbCode]
  )).rows;
}

// Regiehouder
async function upsertBrRegiehouder(rh) {
  return (await pool.query(
    `INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, einddatum, agb_code, notificatie_id, opgehaald_op)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
     ON CONFLICT (regiehouder_id, agb_code) DO UPDATE SET bemiddeling_id=$2, instelling=$3, regierol=$4, ingangsdatum=$5, einddatum=$6, notificatie_id=$8, opgehaald_op=NOW()
     RETURNING *`,
    [rh.regiehoulderId, rh.bemiddelingId, rh.instelling, rh.regierol, rh.ingangsdatum, rh.einddatum||null, rh.agbCode, rh.notificatieId||null]
  )).rows[0];
}

async function getBrRegiehoudersByClient(clientId, agbCode) {
  return (await pool.query(
    `SELECT rh.* FROM br_cache_regiehouder rh JOIN br_cache_bemiddeling b ON b.bemiddeling_id=rh.bemiddeling_id AND b.agb_code=rh.agb_code
     WHERE b.client_id=$1 AND rh.agb_code=$2 ORDER BY rh.ingangsdatum`, [clientId, agbCode]
  )).rows;
}

async function isRegiehouder(agbCode, clientId) {
  const r = await pool.query(
    `SELECT 1 FROM br_cache_regiehouder rh JOIN br_cache_bemiddeling b ON b.bemiddeling_id=rh.bemiddeling_id AND b.agb_code=rh.agb_code
     WHERE b.client_id=$1 AND rh.instelling=$2 AND rh.agb_code=$2 AND rh.einddatum IS NULL LIMIT 1`, [clientId, agbCode]
  );
  return r.rows.length > 0;
}

// LRB0051 + LRG0024: Alle actieve regiehouders voor een client op een bepaalde datum
// Retourneert regiehouder-records met regierol, zodat de wizard weet welke leveringsvormen
// zijn toegestaan (COD1004: 1=Coördinator zorg thuis→MPT, 2=Dossierhouder→Verblijf/VPT/DTV)
// Geraadpleegde bronnen: br_cache_regiehouder (BR ERD), LRG0024, LRI0005
async function getActieveRegiehouders(agbCode, clientId, peildatum) {
  return (await pool.query(
    `SELECT rh.regiehouder_id, rh.bemiddeling_id, rh.instelling, rh.regierol,
            rh.ingangsdatum, rh.einddatum
     FROM br_cache_regiehouder rh
     JOIN br_cache_bemiddeling b ON b.bemiddeling_id = rh.bemiddeling_id AND b.agb_code = rh.agb_code
     WHERE b.client_id = $1
       AND rh.agb_code = $2
       AND rh.ingangsdatum <= $3
       AND (rh.einddatum IS NULL OR rh.einddatum >= $3)
     ORDER BY rh.ingangsdatum`, [clientId, agbCode, peildatum]
  )).rows;
}

// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  LAAG 3: IR-CACHE (JSONB)                                                ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

async function upsertIndicatieCache(wlzIndicatieId, bsn, snapshot, agbCode) {
  await pool.query(
    `INSERT INTO indicatie_cache (wlz_indicatie_id, bsn, snapshot, agb_code, opgehaald_op)
     Values ($1,$2,$3,$4,NOW()) ON CONFLICT (wlz_indicatie_id, agb_code) DO UPDATE SET bsn=$2, snapshot=$3, opgehaald_op=NOW()`,
    [wlzIndicatieId, bsn||null, JSON.stringify(snapshot), agbCode]
  );
}

async function getIndicatieCache(wlzIndicatieId, agbCode) {
  const q = agbCode
    ? `SELECT * FROM indicatie_cache WHERE wlz_indicatie_id=$1 AND agb_code=$2`
    : `SELECT * FROM indicatie_cache WHERE wlz_indicatie_id=$1 ORDER BY opgehaald_op DESC LIMIT 1`;
  const params = agbCode ? [wlzIndicatieId, agbCode] : [wlzIndicatieId];
  const r = (await pool.query(q, params)).rows[0];
  if (!r) return null;
  return { ...r, snapshot: typeof r.snapshot === 'string' ? JSON.parse(r.snapshot) : r.snapshot };
}

// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  LAAG 4: ZA-BRONHOUDER (Leveringsregister)                               ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// za_client
async function createZaClient(bsn, agbCode) {
  return (await pool.query(
    `INSERT INTO za_client (bsn, agb_code) VALUES ($1,$2)
     ON CONFLICT (bsn, agb_code) DO UPDATE SET gewijzigd_op=NOW() RETURNING *`, [bsn, agbCode]
  )).rows[0];
}
async function getZaClients(agbCode) {
  return (await pool.query(`SELECT * FROM za_client WHERE agb_code=$1 ORDER BY aangemaakt_op DESC`, [agbCode])).rows;
}
async function getZaClientByBsn(bsn, agbCode) {
  return (await pool.query(`SELECT * FROM za_client WHERE bsn=$1 AND agb_code=$2`, [bsn, agbCode])).rows[0] || null;
}
async function getZaClientById(id) {
  return (await pool.query(`SELECT * FROM za_client WHERE za_client_id=$1`, [id])).rows[0] || null;
}

// za_levering
// Fase 5: verantwoordelijk_zorgkantoor + uitvoerend_zorgkantoor opslaan
// zodat de syncWorker ze kan meesturen naar het LR voor notificatie-routing
async function createZaLevering(zaClientId, bemiddelingspecificatieId, agbCode, verantwoordelijkZorgkantoor, uitvoerendZorgkantoor) {
  return (await pool.query(
    `INSERT INTO za_levering (za_client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [zaClientId, bemiddelingspecificatieId, agbCode, verantwoordelijkZorgkantoor || null, uitvoerendZorgkantoor || null]
  )).rows[0];
}

// Fase 5: ZK-codes ophalen uit BR-cache op basis van bemiddelingspecificatieID
// verantwoordelijkZorgkantoor zit op br_cache_bemiddeling
// uitvoerendZorgkantoor zit op br_cache_bemiddelingspecificatie
async function getZkCodesVoorSpec(bemiddelingspecificatieId, agbCode) {
  const r = await pool.query(
    `SELECT b.verantwoordelijk_zorgkantoor, s.uitvoerend_zorgkantoor
     FROM br_cache_bemiddelingspecificatie s
     JOIN br_cache_bemiddeling b ON b.bemiddeling_id = s.bemiddeling_id AND b.agb_code = s.agb_code
     WHERE s.bemiddelingspecificatie_id = $1 AND s.agb_code = $2
     LIMIT 1`,
    [bemiddelingspecificatieId, agbCode]
  );
  return r.rows[0] || { verantwoordelijk_zorgkantoor: null, uitvoerend_zorgkantoor: null };
}
async function getZaLeveringenByClient(zaClientId) {
  return (await pool.query(`SELECT * FROM za_levering WHERE za_client_id=$1 ORDER BY aangemaakt_op DESC`, [zaClientId])).rows;
}
async function getZaLeveringBySpec(specId, agbCode) {
  return (await pool.query(`SELECT * FROM za_levering WHERE bemiddelingspecificatie_id=$1 AND agb_code=$2`, [specId, agbCode])).rows[0] || null;
}

// za_leveringperiode
async function createZaLeveringperiode(d) {
  return (await pool.query(
    `INSERT INTO za_leveringperiode (za_levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, einddatum, beeindiging_reden, aanbieder_bestemming, agb_code)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [d.zaLeveringId, d.ingangsdatum, d.vaststellingMoment||new Date().toISOString(), d.sleuteldatum||null, d.einddatum||null, d.beeindigingReden||null, d.aanbiederBestemming||null, d.agbCode]
  )).rows[0];
}
async function updateZaLeveringperiode(id, d) {
  return (await pool.query(
    `UPDATE za_leveringperiode SET einddatum=$2, beeindiging_reden=$3, aanbieder_bestemming=$4, sync_status='WACHT_OP_SYNC', mutatie_type='WIJZIGEN', gewijzigd_op=NOW()
     WHERE za_leveringperiode_id=$1 RETURNING *`,
    [id, d.einddatum||null, d.beeindigingReden||null, d.aanbiederBestemming||null]
  )).rows[0] || null;
}
async function getZaLeveringperiodes(zaLeveringId) {
  return (await pool.query(`SELECT * FROM za_leveringperiode WHERE za_levering_id=$1 ORDER BY ingangsdatum DESC`, [zaLeveringId])).rows;
}

// za_behandelingperiode
async function createZaBehandelingperiode(d) {
  return (await pool.query(
    `INSERT INTO za_behandelingperiode (za_leveringperiode_id, ingangsdatum, einddatum, agb_code) VALUES ($1,$2,$3,$4) RETURNING *`,
    [d.zaLeveringperiodeId, d.ingangsdatum, d.einddatum||null, d.agbCode]
  )).rows[0];
}
async function getZaBehandelingperiodes(zaLeveringperiodeId) {
  return (await pool.query(`SELECT * FROM za_behandelingperiode WHERE za_leveringperiode_id=$1 ORDER BY ingangsdatum DESC`, [zaLeveringperiodeId])).rows;
}

// za_uitstelperiode
async function createZaUitstelperiode(d) {
  return (await pool.query(
    `INSERT INTO za_uitstelperiode (za_levering_id, ingangsdatum, vaststelling_moment, reden, leveringsstatus, leveringsstatus_classificatie, einddatum, agb_code)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [d.zaLeveringId, d.ingangsdatum, d.vaststellingMoment||new Date().toISOString(), d.reden, d.leveringsstatus, d.leveringsstatusClassificatie, d.einddatum||null, d.agbCode]
  )).rows[0];
}
async function getZaUitstelperiodes(zaLeveringId) {
  return (await pool.query(`SELECT * FROM za_uitstelperiode WHERE za_levering_id=$1 ORDER BY ingangsdatum DESC`, [zaLeveringId])).rows;
}
async function updateZaUitstelperiode(id, d) {
  return (await pool.query(
    `UPDATE za_uitstelperiode SET einddatum=$2, sync_status='WACHT_OP_SYNC', mutatie_type='WIJZIGEN', gewijzigd_op=NOW()
     WHERE za_uitstelperiode_id=$1 RETURNING *`,
    [id, d.einddatum||null]
  )).rows[0] || null;
}

// za_afstel
async function createZaAfstel(d) {
  return (await pool.query(
    `INSERT INTO za_afstel (za_levering_id, afsteldatum, vaststelling_moment, reden, aanbieder_bestemming, agb_code) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [d.zaLeveringId, d.afsteldatum, d.vaststellingMoment||new Date().toISOString(), d.reden, d.aanbiederBestemming||null, d.agbCode]
  )).rows[0];
}
async function getZaAfstel(zaLeveringId) {
  return (await pool.query(`SELECT * FROM za_afstel WHERE za_levering_id=$1`, [zaLeveringId])).rows[0] || null;
}

// za_verzoek + za_verzoekaanbieder
async function createZaVerzoek(d) {
  return (await pool.query(
    `INSERT INTO za_verzoek (za_levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, volume, eenheid, frequentie, doelmatig, toeslagreden, verantwoord, agb_code)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [d.zaLeveringId, d.verzoekdatum, d.product, d.toewijzingSoort, d.leveringsvorm, d.volume||null, d.eenheid||null, d.frequentie||null, d.doelmatig||null, d.toeslagreden||null, d.verantwoord||null, d.agbCode]
  )).rows[0];
}
async function createZaVerzoekaanbieder(d) {
  return (await pool.query(
    `INSERT INTO za_verzoekaanbieder (za_verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_einddatum, toewijzing_percentage, opname, regiehouder, agb_code)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [d.zaVerzoekId, d.aanbieder, d.toewijzingIngangsdatum, d.toewijzingEinddatum||null, d.toewijzingPercentage, d.opname||null, d.regiehouder, d.agbCode]
  )).rows[0];
}
async function getZaVerzoeken(zaLeveringId) {
  return (await pool.query(`SELECT * FROM za_verzoek WHERE za_levering_id=$1 ORDER BY verzoekdatum DESC`, [zaLeveringId])).rows;
}
async function getZaVerzoekaanbieders(zaVerzoekId) {
  return (await pool.query(`SELECT * FROM za_verzoekaanbieder WHERE za_verzoek_id=$1 ORDER BY toewijzing_ingangsdatum`, [zaVerzoekId])).rows;
}

// ── Stap 6: LR-cache verzoeken voor mij (cross-partij via PEP) ──────────────
// LRA0006: aanbieder mag Verzoek+VerzoekAanbieder raadplegen waar zij als instelling in voorkomen
// Geraadpleegde bronnen: lr_cache_verzoekaanbieder, lr_cache_verzoek, lr_cache_levering, lr_cache_client
async function getLrCacheVerzoekenVoorMij(agbCode) {
  return (await pool.query(
    `SELECT va.*, v.verzoekdatum, v.product, v.toewijzing_soort, v.leveringsvorm,
            v.volume, v.eenheid, v.frequentie, v.doelmatig, v.toeslagreden, v.verantwoord,
            l.levering_id, c.bsn AS client_bsn, c.client_id
     FROM lr_cache_verzoekaanbieder va
     JOIN lr_cache_verzoek v ON v.verzoek_id = va.verzoek_id AND v.agb_code = va.agb_code
     JOIN lr_cache_levering l ON l.levering_id = v.levering_id
     JOIN lr_cache_client c ON c.client_id = l.client_id
     WHERE va.aanbieder = $1 AND va.agb_code = $1
     ORDER BY v.verzoekdatum DESC`, [agbCode]
  )).rows;
}

// Verzoek-voor-mij notificaties: NIEUW_VERZOEKAANBIEDER_AANBIEDER events
async function getVerzoekVoorMijNotificaties(agbCode) {
  return (await pool.query(
    `SELECT * FROM ontvangen_notificatie
     WHERE agb_code = $1
       AND event_type = 'NIEUW_VERZOEKAANBIEDER_AANBIEDER'
       AND register = 'LEVERINGSREGISTER'
     ORDER BY ontvangen_op DESC`, [agbCode]
  )).rows;
}

// LR-cache verzoeken voor mij waarvoor de ZA nog géén eigen za_client heeft.
// Doel: verzoeken voor onbekende cliënten zichtbaar maken op portaalniveau,
// los van het cliëntdossier (dat alleen bestaat ná za_client-registratie).
// Acceptatie van het verzoek loopt later via een BR-spec → registreer-flow.
async function getLrCacheVerzoekenNieuweClienten(agbCode) {
  return (await pool.query(
    `SELECT va.*, v.verzoekdatum, v.product, v.toewijzing_soort, v.leveringsvorm,
            v.volume, v.eenheid, v.frequentie, v.doelmatig, v.toeslagreden, v.verantwoord,
            l.levering_id, c.bsn AS client_bsn, c.client_id
     FROM lr_cache_verzoekaanbieder va
     JOIN lr_cache_verzoek v ON v.verzoek_id = va.verzoek_id AND v.agb_code = va.agb_code
     JOIN lr_cache_levering l ON l.levering_id = v.levering_id
     JOIN lr_cache_client c ON c.client_id = l.client_id
     WHERE va.aanbieder = $1 AND va.agb_code = $1
       AND NOT EXISTS (SELECT 1 FROM za_client zc WHERE zc.bsn = c.bsn AND zc.agb_code = $1)
     ORDER BY v.verzoekdatum DESC`, [agbCode]
  )).rows;
}

// Voor een gegeven verzoekAanbiederID: bepaal of er al een za_client bestaat
// voor de bijbehorende BSN. Gebruikt om vanuit een notificatie naar het juiste
// scherm te navigeren (bestaand cliëntdossier vs. portaal-niveau lijst).
async function getVerzoekVoorMijLocatie(agbCode, vaId) {
  const r = await pool.query(
    `SELECT va.verzoekaanbieder_id, c.bsn, zc.za_client_id
     FROM lr_cache_verzoekaanbieder va
     JOIN lr_cache_verzoek v ON v.verzoek_id = va.verzoek_id AND v.agb_code = va.agb_code
     JOIN lr_cache_levering l ON l.levering_id = v.levering_id
     JOIN lr_cache_client c ON c.client_id = l.client_id
     LEFT JOIN za_client zc ON zc.bsn = c.bsn AND zc.agb_code = $1
     WHERE va.verzoekaanbieder_id = $2 AND va.agb_code = $1`,
    [agbCode, vaId]
  );
  return r.rows[0] || null;
}

// ── LR-cache: verzoek voor mij opslaan (LRA0006) ──────────────────────────
// pepData = verzoekAanbiederById() response (QLR-0002-ZA):
//   { verzoekAanbiederID, aanbieder, ..., verzoek: { verzoekID, ..., levering: { leveringID, client: {clientID, bsn} } } }
// agbCode = eigen instelling (multitenant key)
// notificatieId = ontvangen_notificatie.notificatie_id (optioneel, voor traceerbaarheid)
async function saveLrCacheVerzoekVoorMij(pepData, agbCode, notificatieId = null) {
  // ITEM-0028:
  //   - vroege returns produceren een logger.warn met reden + beschikbare velden
  //   - retourneert true bij succes, false bij overslaan (was: undefined)
  if (!pepData?.verzoek?.verzoekID) {
    logger.warn('saveLrCacheVerzoekVoorMij: verzoekID ontbreekt in pepData', {
      notificatieId,
      agbCode,
      heeftVerzoek: !!pepData?.verzoek,
    });
    return false;
  }

  const verzoek = pepData.verzoek;
  const levering = verzoek.levering;
  if (!levering?.leveringID || !levering?.client?.clientID) {
    logger.warn('saveLrCacheVerzoekVoorMij: leveringID of clientID ontbreekt in QLR-0002-ZA response', {
      notificatieId,
      agbCode,
      verzoekID:  verzoek.verzoekID,
      leveringID: levering?.leveringID ?? null,
      clientID:   levering?.client?.clientID ?? null,
    });
    return false;
  }

  // 1. Client upsert (cross-instelling — agb_code van bestaand record behouden)
  await pool.query(
    `INSERT INTO lr_cache_client (client_id, bsn, agb_code, opgehaald_op)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (client_id) DO UPDATE SET bsn = $2, opgehaald_op = NOW()`,
    [levering.client.clientID, levering.client.bsn, agbCode]
  );

  // 2. Levering upsert (cross-instelling — agb_code van bestaand record behouden)
  await pool.query(
    `INSERT INTO lr_cache_levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, notificatie_id, opgehaald_op)
     VALUES ($1, $2, NULL, $3, $4, NOW())
     ON CONFLICT (levering_id) DO UPDATE SET opgehaald_op = NOW()`,
    [levering.leveringID, levering.client.clientID, agbCode, notificatieId]
  );

  // 3. Verzoek (delete + re-insert voor idempotentie)
  await pool.query(`DELETE FROM lr_cache_verzoek WHERE verzoek_id = $1 AND agb_code = $2`,
    [verzoek.verzoekID, agbCode]);
  await pool.query(
    `INSERT INTO lr_cache_verzoek
     (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm,
      volume, eenheid, frequentie, doelmatig, toeslagreden, verantwoord,
      agb_code, notificatie_id, opgehaald_op)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14, NOW())`,
    [verzoek.verzoekID, levering.leveringID, verzoek.verzoekdatum,
     verzoek.product, verzoek.toewijzingSoort, verzoek.leveringsvorm,
     verzoek.volume||null, verzoek.eenheid||null, verzoek.frequentie||null,
     verzoek.doelmatig||null, verzoek.toeslagreden||null, verzoek.verantwoord||null,
     agbCode, notificatieId]
  );

  // 4. VerzoekAanbieders (alle, niet alleen eigen — frontend toont wie er in het verzoek zitten)
  for (const va of (verzoek.verzoekAanbieders || [])) {
    await pool.query(
      `INSERT INTO lr_cache_verzoekaanbieder
       (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_einddatum,
        toewijzing_percentage, opname, regiehouder, agb_code, notificatie_id, opgehaald_op)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, NOW())
       ON CONFLICT (verzoekaanbieder_id) DO UPDATE SET
        toewijzing_ingangsdatum = $4, toewijzing_einddatum = $5,
        toewijzing_percentage = $6, opname = $7, regiehouder = $8, opgehaald_op = NOW()`,
      [va.verzoekAanbiederID, verzoek.verzoekID, va.aanbieder,
       va.toewijzingIngangsdatum, va.toewijzingEinddatum||null,
       va.toewijzingPercentage, va.opname||null, va.regiehouder,
       agbCode, notificatieId]
    );
  }

  // ITEM-0028: expliciete success-return zodat caller (notificatieWorker) een
  // betrouwbaar signaal heeft om alleen "opgeslagen" te loggen bij echte opslag.
  return true;
}

// ── Stap 7: Sync statistieken + retry ───────────────────────────────────────
async function getSyncQueueStats(agbCode) {
  const tabellen = [
    'za_client', 'za_levering', 'za_leveringperiode', 'za_behandelingperiode',
    'za_uitstelperiode', 'za_afstel', 'za_verzoek', 'za_verzoekaanbieder',
  ];
  const typeNamen = {
    za_client: 'Client', za_levering: 'Levering', za_leveringperiode: 'Leveringperiode',
    za_behandelingperiode: 'Behandelingperiode', za_uitstelperiode: 'Uitstelperiode',
    za_afstel: 'Afstel', za_verzoek: 'Verzoek', za_verzoekaanbieder: 'VerzoekAanbieder',
  };
  const stats = [];
  for (const t of tabellen) {
    const r = await pool.query(
      `SELECT sync_status, COUNT(*)::int AS aantal
       FROM ${t} WHERE agb_code=$1 GROUP BY sync_status`, [agbCode]
    );
    const perStatus = Object.fromEntries(r.rows.map(row => [row.sync_status, row.aantal]));
    const totaal = r.rows.reduce((s, row) => s + row.aantal, 0);
    if (totaal > 0) {
      stats.push({
        tabel: t, type: typeNamen[t],
        wacht: perStatus.WACHT_OP_SYNC || 0,
        bezig: perStatus.IN_BEHANDELING || 0,
        gesync: perStatus.GESYNCHRONISEERD || 0,
        fout: perStatus.SYNC_FOUT || 0,
        totaal,
      });
    }
  }
  return stats;
}

async function resetSyncRecord(tabel, pkKolom, id) {
  const toegestaan = [
    'za_client', 'za_levering', 'za_leveringperiode', 'za_behandelingperiode',
    'za_uitstelperiode', 'za_afstel', 'za_verzoek', 'za_verzoekaanbieder',
  ];
  if (!toegestaan.includes(tabel)) throw new Error(`Ongeldige tabel: ${tabel}`);
  await pool.query(
    `UPDATE ${tabel} SET sync_status='WACHT_OP_SYNC', sync_fout_melding=NULL, gewijzigd_op=NOW() WHERE ${pkKolom}=$1`, [id]
  );
}

// Sync queue (bestaand)
async function getSyncQueue(agbCode) {
  const tabellen = [
    { t: 'za_client', pk: 'za_client_id', type: 'Client' },
    { t: 'za_levering', pk: 'za_levering_id', type: 'Levering' },
    { t: 'za_leveringperiode', pk: 'za_leveringperiode_id', type: 'Leveringperiode' },
    { t: 'za_behandelingperiode', pk: 'za_behandelingperiode_id', type: 'Behandelingperiode' },
    { t: 'za_uitstelperiode', pk: 'za_uitstelperiode_id', type: 'Uitstelperiode' },
    { t: 'za_afstel', pk: 'za_afstel_id', type: 'Afstel' },
    { t: 'za_verzoek', pk: 'za_verzoek_id', type: 'Verzoek' },
    { t: 'za_verzoekaanbieder', pk: 'za_verzoekaanbieder_id', type: 'VerzoekAanbieder' },
  ];
  const results = [];
  for (const { t, pk, type } of tabellen) {
    const r = await pool.query(
      `SELECT *, '${type}' AS record_type, '${pk}' AS pk_kolom FROM ${t} WHERE agb_code=$1 AND sync_status IN ('WACHT_OP_SYNC','SYNC_FOUT') ORDER BY aangemaakt_op ASC`, [agbCode]
    );
    results.push(...r.rows);
  }
  return results.sort((a, b) => new Date(a.aangemaakt_op) - new Date(b.aangemaakt_op));
}

async function markeerSyncBezig(tabel, pkKolom, id) {
  await pool.query(`UPDATE ${tabel} SET sync_status='IN_BEHANDELING', gewijzigd_op=NOW() WHERE ${pkKolom}=$1`, [id]);
}
async function markeerGesynchroniseerd(tabel, pkKolom, id, centraleRegisterId) {
  await pool.query(`UPDATE ${tabel} SET sync_status='GESYNCHRONISEERD', centrale_register_id=$2, sync_tijdstip=NOW(), gewijzigd_op=NOW() WHERE ${pkKolom}=$1`, [id, centraleRegisterId]);
}
async function markeerSyncFout(tabel, pkKolom, id, fout) {
  await pool.query(`UPDATE ${tabel} SET sync_status='SYNC_FOUT', sync_fout_melding=$2, sync_pogingen=sync_pogingen+1, gewijzigd_op=NOW() WHERE ${pkKolom}=$1`, [id, fout]);
}

// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  LAAG 6: CONFIG                                                           ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

async function getInstelling(sleutel) {
  return (await pool.query(`SELECT waarde FROM za_instellingen WHERE sleutel=$1`, [sleutel])).rows[0]?.waarde || null;
}

// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  AGGREGATIE / DASHBOARD / OVERZICHTEN                                     ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

async function getDashboardStats(agbCode) {
  const [clienten, specs, leveringen, notifStats, inboxNieuw, clientenActie, syncQ, verzoekenNieuw] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS n FROM za_client WHERE agb_code=$1`, [agbCode]),
    pool.query(`SELECT COUNT(*)::int AS n FROM br_cache_bemiddelingspecificatie WHERE agb_code=$1 AND verwijderd=FALSE`, [agbCode]),
    pool.query(`SELECT COUNT(*)::int AS n FROM za_levering WHERE agb_code=$1`, [agbCode]),
    telNotificatiesPerStatus(agbCode),
    // inboxNieuw: specs in BR-cache waarvoor nog GEEN za_client bestaat (inbox)
    pool.query(
      `SELECT COUNT(*)::int AS n FROM br_cache_bemiddelingspecificatie s
       JOIN br_cache_bemiddeling b ON b.bemiddeling_id=s.bemiddeling_id AND b.agb_code=s.agb_code
       JOIN br_cache_client c ON c.client_id=b.client_id AND c.agb_code=b.agb_code
       WHERE s.agb_code=$1 AND s.instelling=$1 AND s.verwijderd=FALSE
         AND NOT EXISTS (SELECT 1 FROM za_client zc WHERE zc.bsn=c.bsn AND zc.agb_code=$1)`, [agbCode]),
    // clientenActie: za_clients met minstens 1 spec ZONDER levering
    pool.query(
      `SELECT COUNT(DISTINCT zc.za_client_id)::int AS n FROM za_client zc
       JOIN br_cache_client bc ON bc.bsn=zc.bsn AND bc.agb_code=$1
       JOIN br_cache_bemiddeling bm ON bm.client_id=bc.client_id AND bm.agb_code=$1
       JOIN br_cache_bemiddelingspecificatie s ON s.bemiddeling_id=bm.bemiddeling_id AND s.agb_code=$1 AND s.instelling=$1 AND s.verwijderd=FALSE
       WHERE zc.agb_code=$1
         AND NOT EXISTS (SELECT 1 FROM za_levering zl WHERE zl.bemiddelingspecificatie_id=s.bemiddelingspecificatie_id AND zl.agb_code=$1)`, [agbCode]),
    pool.query(
      `SELECT COUNT(*)::int AS n FROM (
         SELECT 1 FROM za_client WHERE agb_code=$1 AND sync_status IN ('WACHT_OP_SYNC','SYNC_FOUT')
         UNION ALL SELECT 1 FROM za_levering WHERE agb_code=$1 AND sync_status IN ('WACHT_OP_SYNC','SYNC_FOUT')
         UNION ALL SELECT 1 FROM za_leveringperiode WHERE agb_code=$1 AND sync_status IN ('WACHT_OP_SYNC','SYNC_FOUT')
         UNION ALL SELECT 1 FROM za_uitstelperiode WHERE agb_code=$1 AND sync_status IN ('WACHT_OP_SYNC','SYNC_FOUT')
         UNION ALL SELECT 1 FROM za_afstel WHERE agb_code=$1 AND sync_status IN ('WACHT_OP_SYNC','SYNC_FOUT')
         UNION ALL SELECT 1 FROM za_verzoek WHERE agb_code=$1 AND sync_status IN ('WACHT_OP_SYNC','SYNC_FOUT')
       ) sub`, [agbCode]),
    pool.query(
      `SELECT COUNT(*)::int AS n FROM lr_cache_verzoekaanbieder va
       JOIN lr_cache_verzoek v ON v.verzoek_id = va.verzoek_id AND v.agb_code = va.agb_code
       JOIN lr_cache_levering l ON l.levering_id = v.levering_id
       JOIN lr_cache_client c ON c.client_id = l.client_id
       WHERE va.aanbieder=$1 AND va.agb_code=$1
         AND NOT EXISTS (SELECT 1 FROM za_client zc WHERE zc.bsn=c.bsn AND zc.agb_code=$1)`, [agbCode]),
  ]);
  const nm = Object.fromEntries(notifStats.map(r => [r.status, r.aantal]));
  return {
    clienten: clienten.rows[0].n, toewijzingen: specs.rows[0].n, leveringen: leveringen.rows[0].n,
    inboxNieuw: inboxNieuw.rows[0].n,
    clientenActie: clientenActie.rows[0].n,
    actieVereist: inboxNieuw.rows[0].n + clientenActie.rows[0].n,
    syncQueue: syncQ.rows[0].n,
    verzoekenNieuw: verzoekenNieuw.rows[0].n,
    notificaties: { nieuw: nm.NIEUW||0, inBehandeling: nm.IN_BEHANDELING||0, verwerkt: nm.VERWERKT||0, fout: nm.FOUT||0 },
  };
}

async function getInboxSpecs(agbCode) {
  return (await pool.query(
    `SELECT s.*, b.wlz_indicatie_id, b.verantwoordelijk_zorgkantoor, b.client_id, c.bsn
     FROM br_cache_bemiddelingspecificatie s
     JOIN br_cache_bemiddeling b ON b.bemiddeling_id=s.bemiddeling_id AND b.agb_code=s.agb_code
     JOIN br_cache_client c ON c.client_id=b.client_id AND c.agb_code=b.agb_code
     WHERE s.agb_code=$1 AND s.instelling=$1 AND s.verwijderd=FALSE
       AND NOT EXISTS (SELECT 1 FROM za_client zc WHERE zc.bsn=c.bsn AND zc.agb_code=$1)
     ORDER BY s.opgehaald_op DESC`, [agbCode]
  )).rows;
}

async function getClientenOverzicht(agbCode) {
  return (await pool.query(
    `SELECT zc.*,
       ic.snapshot AS indicatie_snapshot,
       (SELECT COUNT(*) FROM za_levering zl WHERE zl.za_client_id=zc.za_client_id) AS aantal_leveringen,
       (SELECT COUNT(*)
        FROM br_cache_bemiddelingspecificatie s
        JOIN br_cache_bemiddeling bm ON bm.bemiddeling_id=s.bemiddeling_id AND bm.agb_code=s.agb_code
        JOIN br_cache_client bc ON bc.client_id=bm.client_id AND bc.bsn=zc.bsn AND bc.agb_code=$1
        WHERE s.agb_code=$1 AND s.verwijderd=FALSE
       ) AS aantal_toewijzingen,
       (SELECT COUNT(*)
        FROM br_cache_bemiddelingspecificatie s2
        JOIN br_cache_bemiddeling bm2 ON bm2.bemiddeling_id=s2.bemiddeling_id AND bm2.agb_code=s2.agb_code
        JOIN br_cache_client bc2 ON bc2.client_id=bm2.client_id AND bc2.bsn=zc.bsn AND bc2.agb_code=$1
        WHERE s2.agb_code=$1 AND s2.instelling=$1 AND s2.verwijderd=FALSE
          AND NOT EXISTS (SELECT 1 FROM za_levering zl2 WHERE zl2.bemiddelingspecificatie_id=s2.bemiddelingspecificatie_id AND zl2.agb_code=$1)
       ) AS nieuwe_toewijzingen
     FROM za_client zc
     LEFT JOIN LATERAL (
       SELECT snapshot FROM indicatie_cache
       WHERE bsn=zc.bsn AND agb_code=$1
       ORDER BY opgehaald_op DESC LIMIT 1
     ) ic ON true
     WHERE zc.agb_code=$1 ORDER BY zc.aangemaakt_op DESC`, [agbCode]
  )).rows;
}

async function getBekendeInstellingen() {
  return (await pool.query(`
    SELECT DISTINCT agb_code FROM (
      SELECT DISTINCT agb_code FROM br_cache_bemiddelingspecificatie WHERE agb_code IS NOT NULL
      UNION SELECT DISTINCT agb_code FROM za_client WHERE agb_code IS NOT NULL
      UNION SELECT DISTINCT agb_code FROM ontvangen_notificatie WHERE agb_code IS NOT NULL
    ) sub WHERE agb_code ~ '^\\d{8}$' ORDER BY agb_code
  `)).rows.map(r => r.agb_code);
}

// ── Stap 8: LR-cache informatieve leveringsstatus (LRA0005) ─────────────────
// Cache-first: data uit lr_cache tonen, op verzoek via PEP verversen
// Bij INFORMATIEVE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER notificatie: auto-refresh
//
// Conform ERD Leveringsregister:
//   Client → Levering (1..*) → Leveringperiode (0..*) → BehandelingPeriode (0..*)
//                             → Uitstelperiode (0..*)
//                             → Afstel (0..1)
// Verzoek/VerzoekAanbieder zijn NIET zichtbaar via LRA0005 (autorisatiematrix)

// Schrijf PEP-resultaat naar lr_cache_* tabellen (UPSERT + targeted-DELETE strategie)
//
// ITEM-0035: vroeger deed deze functie `DELETE FROM lr_cache_levering` + INSERT,
// waardoor de FK-CASCADE ook `lr_cache_verzoek` en `lr_cache_verzoekaanbieder`
// wegveegde (FK-constraints in 001_initial.sql r. 1458 en 1482, beide ON DELETE
// CASCADE). LRA0005 retourneert echter géén verzoek-data (zie autorisatiematrix,
// comment hierboven), dus de re-insert kon die rijen niet herstellen.
//
// Nieuwe strategie:
//   1. Expliciete DELETE op `lr_cache_leveringperiode` (CASCADE → behandelingperiode),
//      `lr_cache_uitstelperiode` en `lr_cache_afstel` — vervangt het sub-tabel-deel
//      van de oude CASCADE zonder verzoek-data te raken.
//   2. UPSERT op `lr_cache_levering` (ON CONFLICT (levering_id) DO UPDATE).
//   3. `lr_cache_verzoek` en `lr_cache_verzoekaanbieder` worden NIET aangeraakt.
async function saveLrCacheFromPep(pepData, bemiddelingspecificatieId, agbCode) {
  // pepData = leveringBySpec() response: { leveringID, client: {clientID, bsn}, leveringperiodes, uitstelperiodes, afstel }
  if (!pepData?.leveringID) return;

  const leveringId = pepData.leveringID;

  // 1. Targeted DELETE op sub-tabellen (vervangt het sub-deel van de oude CASCADE).
  //    `lr_cache_behandelingperiode` hoeft NIET expliciet — leveringperiode-CASCADE
  //    veegt die automatisch (FK-constraint r. 1386, ON DELETE CASCADE).
  //    `lr_cache_verzoek` en `lr_cache_verzoekaanbieder` blijven bewust intact;
  //    die horen niet bij LRA0005-scope.
  await pool.query(`DELETE FROM lr_cache_leveringperiode WHERE levering_id = $1`, [leveringId]);
  await pool.query(`DELETE FROM lr_cache_uitstelperiode  WHERE levering_id = $1`, [leveringId]);
  await pool.query(`DELETE FROM lr_cache_afstel          WHERE levering_id = $1`, [leveringId]);

  // 2. Client upsert (kan al bestaan van een andere levering)
  await pool.query(
    `INSERT INTO lr_cache_client (client_id, bsn, agb_code, opgehaald_op)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (client_id) DO UPDATE SET bsn = $2, opgehaald_op = NOW()`,
    [pepData.client.clientID, pepData.client.bsn, agbCode]
  );

  // 3. Levering UPSERT (ITEM-0035: was DELETE+INSERT, nu ON CONFLICT DO UPDATE).
  //    bemiddelingspecificatie_id wordt door deze LRA0005-aanroep gevuld; een eerder
  //    `saveLrCacheVerzoekVoorMij` heeft die NULL gelaten, dus DO UPDATE moet hem
  //    nu wél overschrijven (anders mist de informatieve leveringsstatus zijn anker).
  await pool.query(
    `INSERT INTO lr_cache_levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, opgehaald_op)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (levering_id) DO UPDATE SET
       client_id = $2,
       bemiddelingspecificatie_id = $3,
       agb_code = $4,
       opgehaald_op = NOW()`,
    [leveringId, pepData.client.clientID, bemiddelingspecificatieId, agbCode]
  );

  // 4. Leveringperiodes + behandelingperiodes
  for (const lp of (pepData.leveringperiodes || [])) {
    await pool.query(
      `INSERT INTO lr_cache_leveringperiode
       (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, einddatum, beeindiging_reden, aanbieder_bestemming, agb_code, opgehaald_op)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, NOW())`,
      [lp.leveringperiodeID, leveringId, lp.ingangsdatum, lp.vaststellingMoment,
       lp.sleuteldatum||null, lp.einddatum||null, lp.beeindigingReden||null, lp.aanbiederBestemming||null, agbCode]
    );
    for (const bp of (lp.behandelingperiodes || [])) {
      await pool.query(
        `INSERT INTO lr_cache_behandelingperiode
         (behandelingperiode_id, leveringperiode_id, ingangsdatum, einddatum, agb_code, opgehaald_op)
         VALUES ($1,$2,$3,$4,$5, NOW())`,
        [bp.behandelingperiodeID, lp.leveringperiodeID, bp.ingangsdatum, bp.einddatum||null, agbCode]
      );
    }
  }

  // 5. Uitstelperiodes
  for (const up of (pepData.uitstelperiodes || [])) {
    await pool.query(
      `INSERT INTO lr_cache_uitstelperiode
       (uitstelperiode_id, levering_id, ingangsdatum, vaststelling_moment, reden, leveringsstatus, leveringsstatus_classificatie, einddatum, agb_code, opgehaald_op)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, NOW())`,
      [up.uitstelperiodeID, leveringId, up.ingangsdatum, up.vaststellingMoment,
       up.reden, up.leveringsstatus, up.leveringsstatusClassificatie, up.einddatum||null, agbCode]
    );
  }

  // 6. Afstel (0..1)
  if (pepData.afstel) {
    const af = pepData.afstel;
    await pool.query(
      `INSERT INTO lr_cache_afstel
       (afstel_id, levering_id, afsteldatum, vaststelling_moment, reden, aanbieder_bestemming, agb_code, opgehaald_op)
       VALUES ($1,$2,$3,$4,$5,$6,$7, NOW())`,
      [af.afstelID, leveringId, af.afsteldatum, af.vaststellingMoment,
       af.reden, af.aanbiederBestemming||null, agbCode]
    );
  }
}

// Lees lr_cache voor een specifieke bemiddelingspecificatie (informatieve levering)
async function getLrCacheLeveringBySpec(bemiddelingspecificatieId, agbCode) {
  const levR = await pool.query(
    `SELECT l.*, c.bsn FROM lr_cache_levering l
     JOIN lr_cache_client c ON c.client_id = l.client_id
     WHERE l.bemiddelingspecificatie_id = $1 AND l.agb_code = $2`,
    [bemiddelingspecificatieId, agbCode]
  );
  if (!levR.rows.length) return null;
  const lev = levR.rows[0];

  // Leveringperiodes + behandelingperiodes
  const lps = (await pool.query(
    `SELECT * FROM lr_cache_leveringperiode WHERE levering_id = $1 ORDER BY ingangsdatum DESC`,
    [lev.levering_id]
  )).rows;
  for (const lp of lps) {
    lp._behandelingperiodes = (await pool.query(
      `SELECT * FROM lr_cache_behandelingperiode WHERE leveringperiode_id = $1 ORDER BY ingangsdatum DESC`,
      [lp.leveringperiode_id]
    )).rows;
  }

  // Uitstelperiodes
  const ups = (await pool.query(
    `SELECT * FROM lr_cache_uitstelperiode WHERE levering_id = $1 ORDER BY ingangsdatum DESC`,
    [lev.levering_id]
  )).rows;

  // Afstel
  const afstelR = await pool.query(
    `SELECT * FROM lr_cache_afstel WHERE levering_id = $1`, [lev.levering_id]
  );
  const afstel = afstelR.rows[0] || null;

  return {
    leveringID: lev.levering_id,
    bemiddelingspecificatieID: lev.bemiddelingspecificatie_id,
    client: { clientID: lev.client_id, bsn: lev.bsn },
    leveringperiodes: lps.map(lp => ({
      leveringperiodeID: lp.leveringperiode_id,
      ingangsdatum: lp.ingangsdatum,
      vaststellingMoment: lp.vaststelling_moment,
      sleuteldatum: lp.sleuteldatum,
      einddatum: lp.einddatum,
      beeindigingReden: lp.beeindiging_reden,
      aanbiederBestemming: lp.aanbieder_bestemming,
      behandelingperiodes: (lp._behandelingperiodes || []).map(bp => ({
        behandelingperiodeID: bp.behandelingperiode_id,
        ingangsdatum: bp.ingangsdatum,
        einddatum: bp.einddatum,
      })),
    })),
    uitstelperiodes: ups.map(up => ({
      uitstelperiodeID: up.uitstelperiode_id,
      ingangsdatum: up.ingangsdatum,
      vaststellingMoment: up.vaststelling_moment,
      reden: up.reden,
      leveringsstatus: up.leveringsstatus,
      leveringsstatusClassificatie: up.leveringsstatus_classificatie,
      einddatum: up.einddatum,
    })),
    afstel: afstel ? {
      afstelID: afstel.afstel_id,
      afsteldatum: afstel.afsteldatum,
      vaststellingMoment: afstel.vaststelling_moment,
      reden: afstel.reden,
      aanbiederBestemming: afstel.aanbieder_bestemming,
    } : null,
    _bron: 'lr_cache',
    _opgehaaldOp: lev.opgehaald_op,
  };
}

// Alle informatieve leveringsstatussen uit lr_cache voor specs van andere aanbieders
async function getLrCacheInformatieveLeveringen(specIds, agbCode) {
  if (!specIds.length) return [];
  const results = [];
  for (const specId of specIds) {
    const cached = await getLrCacheLeveringBySpec(specId, agbCode);
    if (cached) results.push(cached);
  }
  return results;
}

// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  EXPORTS                                                                  ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

module.exports = {
  // Notificaties
  slaNotificatieOp, getNotificaties, getNotificatiesVoorClient,
  getNieuwNotificaties, markeerInBehandeling, markeerVerwerkt, markeerFout, resetNotificatie, telNotificatiesPerStatus,
  planRetryNotificatie,
  slaVerzondenNotificatieOp, getVerzondenNotificaties,
  // BR-cache
  upsertBrClient, getBrClientsByAgb, getBrClientByBsn, getBrClientsByBsn,
  upsertBrBemiddeling, getBrBemiddelingenByClient,
  upsertBrSpec, markeerBrSpecVerwijderd, getBrSpecsByBemiddeling, getEigenBrSpecs, getInformatieveBrSpecs,
  upsertBrContactpersoon, getBrContactpersonenByClient,
  upsertBrContactgegevens, getBrContactgegevensByClient, getBrContactgegevensByContactpersoon,
  upsertBrRegiehouder, getBrRegiehoudersByClient, isRegiehouder, getActieveRegiehouders,
  // IR-cache
  upsertIndicatieCache, getIndicatieCache,
  // ZA bronhouder
  createZaClient, getZaClients, getZaClientByBsn, getZaClientById,
  createZaLevering, getZaLeveringenByClient, getZaLeveringBySpec, getZkCodesVoorSpec,
  createZaLeveringperiode, updateZaLeveringperiode, getZaLeveringperiodes,
  createZaBehandelingperiode, getZaBehandelingperiodes,
  createZaUitstelperiode, getZaUitstelperiodes, updateZaUitstelperiode,
  createZaAfstel, getZaAfstel,
  createZaVerzoek, createZaVerzoekaanbieder, getZaVerzoeken, getZaVerzoekaanbieders,
  // LR-cache verzoeken voor mij (stap 6)
  getLrCacheVerzoekenVoorMij, getVerzoekVoorMijNotificaties, saveLrCacheVerzoekVoorMij,
  getLrCacheVerzoekenNieuweClienten, getVerzoekVoorMijLocatie,
  // LR-cache informatieve leveringsstatus (stap 8 — LRA0005)
  saveLrCacheFromPep, getLrCacheLeveringBySpec, getLrCacheInformatieveLeveringen,
  // Sync
  getSyncQueue, getSyncQueueStats, resetSyncRecord, markeerSyncBezig, markeerGesynchroniseerd, markeerSyncFout,
  // Config
  getInstelling,
  // Dashboard + overzichten
  getDashboardStats, getInboxSpecs, getClientenOverzicht, getBekendeInstellingen,
};
