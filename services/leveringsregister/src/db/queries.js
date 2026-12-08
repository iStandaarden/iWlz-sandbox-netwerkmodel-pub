'use strict';
// db/queries.js — SQL-functies voor het Leveringsregister
// Kolomnamen conform 001_schema.sql
//
// Fase 5 wijzigingen:
//   - upsertLevering: verantwoordelijk_zorgkantoor + uitvoerend_zorgkantoor toegevoegd
//   - logNotificatie: nieuw — logt notificatie in notificaties_log
//   - updateNotificatieStatus: nieuw — werkt status bij na verzending
const pool = require('./index');

// ============================================================
// Client
// ============================================================
async function getClientById(clientId) {
  const r = await pool.query('SELECT * FROM client WHERE client_id = $1', [clientId]);
  return r.rows[0] || null;
}

async function upsertClient({ bsn, agbCode }) {
  const r = await pool.query(
    `INSERT INTO client (bsn, agb_code)
     VALUES ($1, $2)
     ON CONFLICT (bsn, agb_code) DO UPDATE SET gewijzigd_op = NOW()
     RETURNING *`,
    [bsn, agbCode]
  );
  return r.rows[0];
}

// ============================================================
// Levering — Fase 5: verantwoordelijk_zorgkantoor + uitvoerend_zorgkantoor
// ============================================================
async function getLeveringById(leveringId) {
  const r = await pool.query('SELECT * FROM levering WHERE levering_id = $1', [leveringId]);
  return r.rows[0] || null;
}

async function getLeveringenByBemiddelingspecificatieId(bemiddelingspecificatieId) {
  const r = await pool.query(
    'SELECT * FROM levering WHERE bemiddelingspecificatie_id = $1 ORDER BY aangemaakt_op DESC',
    [bemiddelingspecificatieId]
  );
  return r.rows;
}

async function getLeveringenByClientId(clientId) {
  const r = await pool.query(
    'SELECT * FROM levering WHERE client_id = $1 ORDER BY aangemaakt_op DESC',
    [clientId]
  );
  return r.rows;
}

async function upsertLevering({ leveringId, clientId, bemiddelingspecificatieId, verantwoordelijkZorgkantoor, uitvoerendZorgkantoor, agbCode }) {
  // ITEM-0040: verantwoordelijkZorgkantoor is verplicht (LR-spec notificatie-routing).
  // Resolver-validatie + DB NOT NULL-constraint (002-migratie) bewaken dit; deze functie
  // krijgt nooit meer een null/undefined verantwoordelijkZorgkantoor van een legitieme caller.
  // Defense-in-depth: gooi expliciet als de waarde toch ontbreekt.
  if (!verantwoordelijkZorgkantoor) {
    throw new Error('upsertLevering: verantwoordelijkZorgkantoor ontbreekt (ITEM-0040)');
  }
  const r = await pool.query(
    `INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor, agb_code)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (levering_id) DO UPDATE SET
       client_id = EXCLUDED.client_id,
       bemiddelingspecificatie_id = EXCLUDED.bemiddelingspecificatie_id,
       verantwoordelijk_zorgkantoor = EXCLUDED.verantwoordelijk_zorgkantoor,
       uitvoerend_zorgkantoor = COALESCE(EXCLUDED.uitvoerend_zorgkantoor, levering.uitvoerend_zorgkantoor),
       gewijzigd_op = NOW()
     RETURNING *`,
    [leveringId, clientId, bemiddelingspecificatieId, verantwoordelijkZorgkantoor, uitvoerendZorgkantoor || null, agbCode]
  );
  return r.rows[0];
}

// ============================================================
// Leveringperiode
// ============================================================
async function getLeveringperiodeById(leveringperiodeId) {
  const r = await pool.query(
    'SELECT * FROM leveringperiode WHERE leveringperiode_id = $1',
    [leveringperiodeId]
  );
  return r.rows[0] || null;
}

async function getLeveringperiodesByLeveringId(leveringId) {
  const r = await pool.query(
    'SELECT * FROM leveringperiode WHERE levering_id = $1 ORDER BY ingangsdatum DESC',
    [leveringId]
  );
  return r.rows;
}

async function upsertLeveringperiode(data) {
  const {
    leveringperiodeId, leveringId, ingangsdatum, vaststellingMoment,
    sleuteldatum, einddatum, beeindigingReden, aanbiederBestemming, agbCode,
  } = data;
  // ITEM-0041: `(xmax = 0) AS is_nieuw` vervangt tijdstempel-heuristiek in mutations.js.
  // PostgreSQL-doc: `xmax = 0` betekent dat de rij door deze transactie is INSERTed
  // (geen prior MVCC-versie); `xmax != 0` betekent dat de rij is UPDATEd.
  // Deterministisch op DB-niveau, geen race-window bij batch-sync/hersync.
  // Werkt uitsluitend voor `ON CONFLICT ... DO UPDATE SET` (deze upsert); bij
  // `DO NOTHING` zou `RETURNING` 0 rijen leveren — niet van toepassing hier.
  // Zie ook: [[reference_toggle_pattern_negatief_bewijs]] voor test-mechaniek.
  const r = await pool.query(
    `INSERT INTO leveringperiode (
       leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment,
       sleuteldatum, einddatum, beeindiging_reden, aanbieder_bestemming, agb_code
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (leveringperiode_id) DO UPDATE SET
       ingangsdatum        = EXCLUDED.ingangsdatum,
       vaststelling_moment = EXCLUDED.vaststelling_moment,
       sleuteldatum        = EXCLUDED.sleuteldatum,
       einddatum           = EXCLUDED.einddatum,
       beeindiging_reden   = EXCLUDED.beeindiging_reden,
       aanbieder_bestemming = EXCLUDED.aanbieder_bestemming,
       gewijzigd_op        = NOW()
     RETURNING *, (xmax = 0) AS is_nieuw`,
    [leveringperiodeId, leveringId, ingangsdatum, vaststellingMoment,
     sleuteldatum || null, einddatum || null, beeindigingReden || null,
     aanbiederBestemming || null, agbCode]
  );
  return r.rows[0];
}

async function deleteLeveringperiode(leveringperiodeId) {
  const r = await pool.query(
    'DELETE FROM leveringperiode WHERE leveringperiode_id = $1 RETURNING *',
    [leveringperiodeId]
  );
  return r.rows[0] || null;
}

// ============================================================
// BehandelingPeriode
// ============================================================
async function getBehandelingperiodeById(behandelingperiodeId) {
  const r = await pool.query(
    'SELECT * FROM behandelingperiode WHERE behandelingperiode_id = $1',
    [behandelingperiodeId]
  );
  return r.rows[0] || null;
}

async function getBehandelingperiodesByLeveringperiodeId(leveringperiodeId) {
  const r = await pool.query(
    'SELECT * FROM behandelingperiode WHERE leveringperiode_id = $1 ORDER BY ingangsdatum',
    [leveringperiodeId]
  );
  return r.rows;
}

async function upsertBehandelingperiode(data) {
  const { behandelingperiodeId, leveringperiodeId, ingangsdatum, einddatum, agbCode } = data;
  // ITEM-0041: zie comment bij upsertLeveringperiode voor uitleg `(xmax = 0) AS is_nieuw`.
  const r = await pool.query(
    `INSERT INTO behandelingperiode (behandelingperiode_id, leveringperiode_id, ingangsdatum, einddatum, agb_code)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (behandelingperiode_id) DO UPDATE SET
       ingangsdatum = EXCLUDED.ingangsdatum,
       einddatum    = EXCLUDED.einddatum,
       gewijzigd_op = NOW()
     RETURNING *, (xmax = 0) AS is_nieuw`,
    [behandelingperiodeId, leveringperiodeId, ingangsdatum, einddatum || null, agbCode]
  );
  return r.rows[0];
}

async function deleteBehandelingperiode(behandelingperiodeId) {
  const r = await pool.query(
    'DELETE FROM behandelingperiode WHERE behandelingperiode_id = $1 RETURNING *',
    [behandelingperiodeId]
  );
  return r.rows[0] || null;
}

// ============================================================
// Uitstelperiode
// ============================================================
async function getUitstelperiodeById(uitstelperiodeId) {
  const r = await pool.query(
    'SELECT * FROM uitstelperiode WHERE uitstelperiode_id = $1',
    [uitstelperiodeId]
  );
  return r.rows[0] || null;
}

async function getUitstelperiodesByLeveringId(leveringId) {
  const r = await pool.query(
    'SELECT * FROM uitstelperiode WHERE levering_id = $1 ORDER BY ingangsdatum DESC',
    [leveringId]
  );
  return r.rows;
}

async function upsertUitstelperiode(data) {
  const {
    uitstelperiodeId, leveringId, ingangsdatum, vaststellingMoment,
    reden, leveringsstatus, leveringsstatusClassificatie, einddatum, agbCode,
  } = data;
  // ITEM-0041: zie comment bij upsertLeveringperiode voor uitleg `(xmax = 0) AS is_nieuw`.
  const r = await pool.query(
    `INSERT INTO uitstelperiode (
       uitstelperiode_id, levering_id, ingangsdatum, vaststelling_moment,
       reden, leveringsstatus, leveringsstatus_classificatie, einddatum, agb_code
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (uitstelperiode_id) DO UPDATE SET
       ingangsdatum                  = EXCLUDED.ingangsdatum,
       vaststelling_moment           = EXCLUDED.vaststelling_moment,
       reden                         = EXCLUDED.reden,
       leveringsstatus               = EXCLUDED.leveringsstatus,
       leveringsstatus_classificatie = EXCLUDED.leveringsstatus_classificatie,
       einddatum                     = EXCLUDED.einddatum,
       gewijzigd_op                  = NOW()
     RETURNING *, (xmax = 0) AS is_nieuw`,
    [uitstelperiodeId, leveringId, ingangsdatum, vaststellingMoment,
     reden, leveringsstatus, leveringsstatusClassificatie, einddatum || null, agbCode]
  );
  return r.rows[0];
}

async function deleteUitstelperiode(uitstelperiodeId) {
  const r = await pool.query(
    'DELETE FROM uitstelperiode WHERE uitstelperiode_id = $1 RETURNING *',
    [uitstelperiodeId]
  );
  return r.rows[0] || null;
}

// ============================================================
// Afstel (0..1 per Levering)
// ============================================================
async function getAfstelById(afstelId) {
  const r = await pool.query(
    'SELECT * FROM afstel WHERE afstel_id = $1',
    [afstelId]
  );
  return r.rows[0] || null;
}

async function getAfstelByLeveringId(leveringId) {
  const r = await pool.query(
    'SELECT * FROM afstel WHERE levering_id = $1',
    [leveringId]
  );
  return r.rows[0] || null;
}

async function upsertAfstel(data) {
  const {
    afstelId, leveringId, afsteldatum, vaststellingMoment,
    reden, aanbiederBestemming, agbCode,
  } = data;
  // ITEM-0041: zie comment bij upsertLeveringperiode voor uitleg `(xmax = 0) AS is_nieuw`.
  const r = await pool.query(
    `INSERT INTO afstel (
       afstel_id, levering_id, afsteldatum, vaststelling_moment,
       reden, aanbieder_bestemming, agb_code
     ) VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (afstel_id) DO UPDATE SET
       afsteldatum          = EXCLUDED.afsteldatum,
       vaststelling_moment  = EXCLUDED.vaststelling_moment,
       reden                = EXCLUDED.reden,
       aanbieder_bestemming = EXCLUDED.aanbieder_bestemming,
       gewijzigd_op         = NOW()
     RETURNING *, (xmax = 0) AS is_nieuw`,
    [afstelId, leveringId, afsteldatum, vaststellingMoment,
     reden, aanbiederBestemming || null, agbCode]
  );
  return r.rows[0];
}

async function deleteAfstel(afstelId) {
  const r = await pool.query(
    'DELETE FROM afstel WHERE afstel_id = $1 RETURNING *',
    [afstelId]
  );
  return r.rows[0] || null;
}

// ============================================================
// Verzoek
// ============================================================
async function getVerzoekById(verzoekId) {
  const r = await pool.query(
    'SELECT * FROM verzoek WHERE verzoek_id = $1',
    [verzoekId]
  );
  return r.rows[0] || null;
}

async function getVerzoekenByLeveringId(leveringId) {
  const r = await pool.query(
    'SELECT * FROM verzoek WHERE levering_id = $1 ORDER BY verzoekdatum DESC',
    [leveringId]
  );
  return r.rows;
}

async function upsertVerzoek(data) {
  const {
    verzoekId, leveringId, verzoekdatum, product, toewijzingSoort,
    leveringsvorm, volume, eenheid, frequentie, doelmatig, toeslagreden,
    verantwoord, agbCode,
  } = data;
  // ITEM-0041: zie comment bij upsertLeveringperiode voor uitleg `(xmax = 0) AS is_nieuw`.
  // LRB0056: verzoek mag niet gewijzigd worden — `is_nieuw === false` op hersync betekent
  // dus correct: geen LRB0055-notificatie opnieuw verzenden voor hetzelfde verzoekID.
  const r = await pool.query(
    `INSERT INTO verzoek (
       verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort,
       leveringsvorm, volume, eenheid, frequentie, doelmatig, toeslagreden,
       verantwoord, agb_code
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     ON CONFLICT (verzoek_id) DO UPDATE SET
       verzoekdatum    = EXCLUDED.verzoekdatum,
       product         = EXCLUDED.product,
       toewijzing_soort = EXCLUDED.toewijzing_soort,
       leveringsvorm   = EXCLUDED.leveringsvorm,
       volume          = EXCLUDED.volume,
       eenheid         = EXCLUDED.eenheid,
       frequentie      = EXCLUDED.frequentie,
       doelmatig       = EXCLUDED.doelmatig,
       toeslagreden    = EXCLUDED.toeslagreden,
       verantwoord     = EXCLUDED.verantwoord,
       gewijzigd_op    = NOW()
     RETURNING *, (xmax = 0) AS is_nieuw`,
    [verzoekId, leveringId, verzoekdatum, product, toewijzingSoort,
     leveringsvorm, volume || null, eenheid || null, frequentie || null,
     doelmatig || null, toeslagreden || null, verantwoord || null, agbCode]
  );
  return r.rows[0];
}

async function deleteVerzoek(verzoekId) {
  const r = await pool.query(
    'DELETE FROM verzoek WHERE verzoek_id = $1 RETURNING *',
    [verzoekId]
  );
  return r.rows[0] || null;
}

// ============================================================
// VerzoekAanbieder
// ============================================================
async function getVerzoekAanbiederById(verzoekaanbiederId) {
  const r = await pool.query(
    'SELECT * FROM verzoekaanbieder WHERE verzoekaanbieder_id = $1',
    [verzoekaanbiederId]
  );
  return r.rows[0] || null;
}

async function getVerzoekAanbiedersByVerzoekId(verzoekId) {
  const r = await pool.query(
    'SELECT * FROM verzoekaanbieder WHERE verzoek_id = $1 ORDER BY toewijzing_ingangsdatum',
    [verzoekId]
  );
  return r.rows;
}

async function upsertVerzoekAanbieder(data) {
  const {
    verzoekaanbiederId, verzoekId, aanbieder, toewijzingIngangsdatum,
    toewijzingEinddatum, toewijzingPercentage, opname, regiehouder, agbCode,
  } = data;
  // ITEM-0041: zie comment bij upsertLeveringperiode voor uitleg `(xmax = 0) AS is_nieuw`.
  // LRB0058 stuurt alleen op INSERT — `is_nieuw === false` op hersync betekent dus correct
  // geen herhaalde NIEUW_VERZOEKAANBIEDER_AANBIEDER-notificatie.
  const r = await pool.query(
    `INSERT INTO verzoekaanbieder (
       verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum,
       toewijzing_einddatum, toewijzing_percentage, opname, regiehouder, agb_code
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (verzoekaanbieder_id) DO UPDATE SET
       aanbieder                = EXCLUDED.aanbieder,
       toewijzing_ingangsdatum  = EXCLUDED.toewijzing_ingangsdatum,
       toewijzing_einddatum     = EXCLUDED.toewijzing_einddatum,
       toewijzing_percentage    = EXCLUDED.toewijzing_percentage,
       opname                   = EXCLUDED.opname,
       regiehouder              = EXCLUDED.regiehouder,
       gewijzigd_op             = NOW()
     RETURNING *, (xmax = 0) AS is_nieuw`,
    [verzoekaanbiederId, verzoekId, aanbieder, toewijzingIngangsdatum,
     toewijzingEinddatum || null, toewijzingPercentage, opname || null,
     regiehouder, agbCode]
  );
  return r.rows[0];
}

async function deleteVerzoekAanbieder(verzoekaanbiederId) {
  const r = await pool.query(
    'DELETE FROM verzoekaanbieder WHERE verzoekaanbieder_id = $1 RETURNING *',
    [verzoekaanbiederId]
  );
  return r.rows[0] || null;
}

// ============================================================
// Notificatie logging — Fase 5
// Conform 001_schema.sql notificaties_log tabel
// ============================================================
async function logNotificatie(eventType, bronEntiteitId, ontvanger, ontvangerIdType, afzender, afzenderIdType, payload, httpStatus, status) {
  const r = await pool.query(
    `INSERT INTO notificaties_log (
       event_type, bron_entiteit_id, ontvanger, ontvanger_id_type,
       afzender, afzender_id_type, payload, http_status, status
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING notificatie_id`,
    [eventType, bronEntiteitId, ontvanger, ontvangerIdType || 'UZOVI',
     afzender, afzenderIdType || 'AGB', JSON.stringify(payload), httpStatus, status || 'PENDING']
  );
  return r.rows[0]?.notificatie_id || null;
}

async function updateNotificatieStatus(notificatieId, httpStatus, status) {
  await pool.query(
    `UPDATE notificaties_log SET
       http_status = COALESCE($2, http_status),
       status = $3::VARCHAR,
       bevestigd_op = CASE WHEN $3::VARCHAR = 'ACKNOWLEDGED' THEN NOW() ELSE bevestigd_op END
     WHERE notificatie_id = $1`,
    [notificatieId, httpStatus, status]
  );
}

module.exports = {
  // Client
  getClientById, upsertClient,
  // Levering
  getLeveringById, getLeveringenByBemiddelingspecificatieId,
  getLeveringenByClientId, upsertLevering,
  // Leveringperiode
  getLeveringperiodeById, getLeveringperiodesByLeveringId,
  upsertLeveringperiode, deleteLeveringperiode,
  // BehandelingPeriode
  getBehandelingperiodeById, getBehandelingperiodesByLeveringperiodeId,
  upsertBehandelingperiode, deleteBehandelingperiode,
  // Uitstelperiode
  getUitstelperiodeById, getUitstelperiodesByLeveringId,
  upsertUitstelperiode, deleteUitstelperiode,
  // Afstel
  getAfstelById, getAfstelByLeveringId, upsertAfstel, deleteAfstel,
  // Verzoek
  getVerzoekById, getVerzoekenByLeveringId, upsertVerzoek, deleteVerzoek,
  // VerzoekAanbieder
  getVerzoekAanbiederById, getVerzoekAanbiedersByVerzoekId,
  upsertVerzoekAanbieder, deleteVerzoekAanbieder,
  // Notificatie logging (Fase 5)
  logNotificatie, updateNotificatieStatus,
};
