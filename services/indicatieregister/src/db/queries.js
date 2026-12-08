// db/queries.js — SQL-functies Indicatieregister
// Kolomnamen 1-op-1 conform 001_schema.sql
// Geen aannames: elke alias expliciet gedocumenteerd
const pool = require('./index');

// ============================================================
// Client
// Tabel: client — PK: client_id
// ============================================================

async function getClientById(clientId) {
  const r = await pool.query(`SELECT * FROM client WHERE client_id = $1`, [clientId]);
  return r.rows[0] || null;
}

async function upsertClient(data) {
  // Inputveld-namen volgen spec-graphql ClientInput (camelCase per
  // iwlz-specs/indicatieregister-2/graphql/Indicatieregister.graphql).
  // DB-kolomnamen zijn snake_case per 001_initial.sql.
  const {
    bsn, geheimeClient, geboorteDatum, geboortedatumGebruik,
    geslacht, burgerlijkeStaat, geslachtsnaam, voorvoegselGeslachtsnaam,
    partnernaam, voorvoegselPartnernaam, voornamen, roepnaam,
    voorletters, naamGebruik, leefeenheid, agbcodeHuisarts,
    communicatieVorm, taal, commentaar,
  } = data;
  // Bestaande cliënt (zelfde BSN): alleen meegegeven velden overschrijven;
  // een ontbrekend veld houdt de bestaande waarde. De aanvulling gebeurt al in
  // VALUES, omdat PostgreSQL NOT NULL controleert vóór ON CONFLICT. Zo kan het
  // CIZ een nieuw indicatiebesluit vastleggen met alleen het BSN.
  // geheime_client is LDT_JaNee (1 = ja, 2 = nee); default '2'.
  const r = await pool.query(
    `INSERT INTO client (
       bsn, geheime_client, geboortedatum, geboortedatumgebruik,
       geslacht, burgerlijke_staat, geslachtsnaam, voorvoegsel_geslachtsnaam,
       partnernaam, voorvoegsel_partnernaam, voornamen, roepnaam,
       voorletters, naamgebruik, leefeenheid, huisarts,
       communicatievorm, taal, commentaar
     ) VALUES (
       $1::varchar,
       COALESCE($2, (SELECT geheime_client FROM client WHERE bsn = $1::varchar), '2'),
       COALESCE($3, (SELECT geboortedatum FROM client WHERE bsn = $1::varchar)),
       COALESCE($4, (SELECT geboortedatumgebruik FROM client WHERE bsn = $1::varchar)),
       COALESCE($5, (SELECT geslacht FROM client WHERE bsn = $1::varchar)),
       COALESCE($6, (SELECT burgerlijke_staat FROM client WHERE bsn = $1::varchar)),
       COALESCE($7, (SELECT geslachtsnaam FROM client WHERE bsn = $1::varchar)),
       COALESCE($8, (SELECT voorvoegsel_geslachtsnaam FROM client WHERE bsn = $1::varchar)),
       COALESCE($9, (SELECT partnernaam FROM client WHERE bsn = $1::varchar)),
       COALESCE($10, (SELECT voorvoegsel_partnernaam FROM client WHERE bsn = $1::varchar)),
       COALESCE($11, (SELECT voornamen FROM client WHERE bsn = $1::varchar)),
       COALESCE($12, (SELECT roepnaam FROM client WHERE bsn = $1::varchar)),
       COALESCE($13, (SELECT voorletters FROM client WHERE bsn = $1::varchar)),
       COALESCE($14, (SELECT naamgebruik FROM client WHERE bsn = $1::varchar)),
       COALESCE($15, (SELECT leefeenheid FROM client WHERE bsn = $1::varchar)),
       COALESCE($16, (SELECT huisarts FROM client WHERE bsn = $1::varchar)),
       COALESCE($17, (SELECT communicatievorm FROM client WHERE bsn = $1::varchar)),
       COALESCE($18, (SELECT taal FROM client WHERE bsn = $1::varchar)),
       COALESCE($19, (SELECT commentaar FROM client WHERE bsn = $1::varchar))
     )
     ON CONFLICT (bsn) DO UPDATE SET
       geheime_client             = EXCLUDED.geheime_client,
       geboortedatum              = EXCLUDED.geboortedatum,
       geboortedatumgebruik       = EXCLUDED.geboortedatumgebruik,
       geslacht                   = EXCLUDED.geslacht,
       burgerlijke_staat          = EXCLUDED.burgerlijke_staat,
       geslachtsnaam              = EXCLUDED.geslachtsnaam,
       voorvoegsel_geslachtsnaam  = EXCLUDED.voorvoegsel_geslachtsnaam,
       partnernaam                = EXCLUDED.partnernaam,
       voorvoegsel_partnernaam    = EXCLUDED.voorvoegsel_partnernaam,
       voornamen                  = EXCLUDED.voornamen,
       roepnaam                   = EXCLUDED.roepnaam,
       voorletters                = EXCLUDED.voorletters,
       naamgebruik                = EXCLUDED.naamgebruik,
       leefeenheid                = EXCLUDED.leefeenheid,
       huisarts                   = EXCLUDED.huisarts,
       communicatievorm           = EXCLUDED.communicatievorm,
       taal                       = EXCLUDED.taal,
       commentaar                 = EXCLUDED.commentaar,
       gewijzigd_op = NOW()
     RETURNING *`,
    [bsn, geheimeClient ?? null, geboorteDatum, geboortedatumGebruik,
     geslacht, burgerlijkeStaat, geslachtsnaam, voorvoegselGeslachtsnaam,
     partnernaam, voorvoegselPartnernaam, voornamen, roepnaam,
     voorletters, naamGebruik, leefeenheid, agbcodeHuisarts,
     communicatieVorm, taal, commentaar],
  );
  return r.rows[0];
}

// ============================================================
// ContactPersoon
// Tabel: contact_persoon — PK: contact_persoon_id, FK: client_id
// ============================================================

async function getContactpersonenByClient(clientId) {
  const r = await pool.query(
    `SELECT * FROM contact_persoon WHERE client_id = $1 ORDER BY volgorde ASC`,
    [clientId],
  );
  return r.rows;
}

// ============================================================
// ContactGegevens + geneste Adres / Telefoon / Email
// Tabel: contactgegevens — FK: client_id | contact_persoon_id
// Tabel: adres            — FK: contactgegevens_id; kolom: huisnummertoevoeging, landcode, aanduiding_woonadres
// Tabel: telefoon         — FK: contactgegevens_id
// Tabel: email            — FK: contactgegevens_id
//
// Aliassen expliciet zodat mapContactGegevens in resolvers/queries.js
// altijd de juiste property-naam ontvangt.
// ============================================================

const CONTACTGEGEVENS_SELECT = `
  SELECT
    cg.contactgegevens_id,
    cg.client_id,
    cg.contact_persoon_id,
    -- adres (alias adres_soort zodat mapContactGegevens r.adres_soort leest)
    a.adres_id,
    a.adressoort                          AS adres_soort,
    a.straatnaam,
    a.huisnummer,
    a.huisletter,
    a.huisnummertoevoeging                AS huisnummertoevoeging,
    a.postcode,
    a.plaatsnaam,
    a.landcode                            AS landcode,
    a.aanduiding_woonadres,
    a.ingangsdatum                        AS adres_ingangsdatum,
    a.einddatum                           AS adres_einddatum,
    -- telefoon
    t.telefoon_id,
    t.telefoonnummer,
    t.landnummer,
    t.ingangsdatum                        AS telefoon_ingangsdatum,
    t.einddatum                           AS telefoon_einddatum,
    -- email
    e.email_id,
    e.emailadres,
    e.ingangsdatum                        AS email_ingangsdatum,
    e.einddatum                           AS email_einddatum
  FROM contactgegevens cg
  LEFT JOIN adres    a ON a.contactgegevens_id = cg.contactgegevens_id
  LEFT JOIN telefoon t ON t.contactgegevens_id = cg.contactgegevens_id
  LEFT JOIN email    e ON e.contactgegevens_id = cg.contactgegevens_id
`;

async function getContactgegevensByClient(clientId) {
  const r = await pool.query(CONTACTGEGEVENS_SELECT + `WHERE cg.client_id = $1`, [clientId]);
  return r.rows;
}

async function getContactgegevensByContactpersoon(contactPersoonId) {
  const r = await pool.query(CONTACTGEGEVENS_SELECT + `WHERE cg.contact_persoon_id = $1`, [contactPersoonId]);
  return r.rows;
}

// ============================================================
// WlzIndicatie
// Tabel: wlz_indicatie — PK: wlz_indicatie_id
// ============================================================

async function getIndicatieById(wlzIndicatieId) {
  const r = await pool.query(
    `SELECT * FROM wlz_indicatie WHERE wlz_indicatie_id = $1`,
    [wlzIndicatieId],
  );
  return r.rows[0] || null;
}

async function getIndicatiesByBsn(bsn) {
  const r = await pool.query(
    `SELECT * FROM wlz_indicatie WHERE bsn = $1 ORDER BY afgiftedatum DESC`,
    [bsn],
  );
  return r.rows;
}

async function getIndicatiesByZorgkantoor(uzovi) {
  const r = await pool.query(
    `SELECT * FROM wlz_indicatie
      WHERE initieel_verantwoordelijk_zorgkantoor = $1
        AND (vervaldatum IS NULL OR vervaldatum >= CURRENT_DATE)
      ORDER BY afgiftedatum DESC`,
    [uzovi],
  );
  return r.rows;
}

async function createIndicatie(clientId, data) {
  const {
    bsn, besluitnummer, afgiftedatum, ingangsdatum,
    einddatum, meerzorg, initieelVerantwoordelijkZorgkantoor, commentaar,
  } = data;
  // Spec-veldnaam is soortWlzindicatie (Indicatieregister.graphql, COD169);
  // soortWlzIndicatie (informatiemodel-spelling) blijft geaccepteerd.
  const soortWlzIndicatie = data.soortWlzindicatie ?? data.soortWlzIndicatie;
  const r = await pool.query(
    `INSERT INTO wlz_indicatie (
       client_id, bsn, besluitnummer, soort_wlz_indicatie,
       afgiftedatum, ingangsdatum, einddatum, meerzorg,
       initieel_verantwoordelijk_zorgkantoor, commentaar
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING *`,
    [clientId, bsn, besluitnummer, soortWlzIndicatie,
     afgiftedatum, ingangsdatum, einddatum || null, meerzorg || null,  // IRI0007: '1' of leeg
     initieelVerantwoordelijkZorgkantoor, commentaar || null],
  );
  return r.rows[0];
}

async function updateIndicatie(wlzIndicatieId, data) {
  const fields = [];
  const values = [];
  let i = 1;
  const allowed = [
    ['soort_wlz_indicatie', data.soortWlzindicatie ?? data.soortWlzIndicatie],
    ['einddatum',           data.einddatum],
    ['meerzorg',            data.meerzorg],
    ['commentaar',          data.commentaar],
  ];
  for (const [col, val] of allowed) {
    if (val !== undefined) { fields.push(`${col} = $${i++}`); values.push(val); }
  }
  if (fields.length === 0) throw new Error('Geen velden om te updaten');
  fields.push(`gewijzigd_op = NOW()`);
  values.push(wlzIndicatieId);
  const r = await pool.query(
    `UPDATE wlz_indicatie SET ${fields.join(', ')} WHERE wlz_indicatie_id = $${i} RETURNING *`,
    values,
  );
  return r.rows[0] || null;
}

async function setVervaldatum(wlzIndicatieId, vervaldatum) {
  const r = await pool.query(
    `UPDATE wlz_indicatie SET vervaldatum = $1, gewijzigd_op = NOW()
      WHERE wlz_indicatie_id = $2 RETURNING *`,
    [vervaldatum, wlzIndicatieId],
  );
  return r.rows[0] || null;
}

// ============================================================
// Grondslag
// Tabel: grondslag — PK: grondslag_id, FK: wlz_indicatie_id
// ============================================================

async function getGrondslagenByIndicatie(wlzIndicatieId) {
  const r = await pool.query(
    `SELECT * FROM grondslag WHERE wlz_indicatie_id = $1 ORDER BY volgorde ASC`,
    [wlzIndicatieId],
  );
  return r.rows;
}

async function createGrondslagen(wlzIndicatieId, grondslagen) {
  await pool.query(`DELETE FROM grondslag WHERE wlz_indicatie_id = $1`, [wlzIndicatieId]);
  const rows = [];
  for (const g of grondslagen) {
    const r = await pool.query(
      `INSERT INTO grondslag (wlz_indicatie_id, grondslag, volgorde) VALUES ($1,$2,$3) RETURNING *`,
      [wlzIndicatieId, g.grondslag, g.volgorde],
    );
    rows.push(r.rows[0]);
  }
  return rows;
}

// ============================================================
// GeindiceerdZorgzwaartepakket
// Tabel: geindiceerd_zorgzwaartepakket — PK: geindiceerd_zzp_id, FK: wlz_indicatie_id
// ============================================================

async function getZzpsByIndicatie(wlzIndicatieId) {
  const r = await pool.query(
    `SELECT * FROM geindiceerd_zorgzwaartepakket
      WHERE wlz_indicatie_id = $1 ORDER BY ingangsdatum ASC`,
    [wlzIndicatieId],
  );
  return r.rows;
}

async function createZzp(wlzIndicatieId, data) {
  const { zzpCode, ingangsdatum, einddatum, voorkeurClient, instellingVoorkeur, financiering, commentaar } = data;
  const r = await pool.query(
    `INSERT INTO geindiceerd_zorgzwaartepakket (
       wlz_indicatie_id, zzp_code, ingangsdatum, einddatum,
       voorkeur_client, instelling_voorkeur, financiering, commentaar
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [wlzIndicatieId, zzpCode, ingangsdatum, einddatum || null,
     voorkeurClient || null, instellingVoorkeur || null, financiering || null, commentaar || null],
  );
  return r.rows[0];
}

// ============================================================
// Stoornis
// Tabel: stoornis — PK: stoornis_id, FK: wlz_indicatie_id
// ============================================================

async function getStorenisByIndicatie(wlzIndicatieId) {
  const r = await pool.query(
    `SELECT * FROM stoornis WHERE wlz_indicatie_id = $1`,
    [wlzIndicatieId],
  );
  return r.rows;
}

async function createStoornis(wlzIndicatieId, data) {
  const { grondslag, diagnoseCodelijst, diagnoseSubcodelijst, ziektebeeldStoornis, prognose, commentaar } = data;
  const r = await pool.query(
    `INSERT INTO stoornis (
       wlz_indicatie_id, grondslag, diagnose_codelijst,
       diagnose_subcodelijst, ziektebeeld_stoornis, prognose, commentaar
     ) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [wlzIndicatieId, grondslag, diagnoseCodelijst || null,
     diagnoseSubcodelijst || null, ziektebeeldStoornis || null, prognose || null, commentaar || null],
  );
  return r.rows[0];
}

// ============================================================
// StoornisScore — IR-2 spec: hangt direct onder WlzIndicatie via wlzIndicatieID.
// Sleutel: stoornis_score_id, wlz_indicatie_id, stoornis_vraag.
// ============================================================

async function getStoornisScoresByIndicatie(wlzIndicatieId) {
  const r = await pool.query(
    `SELECT * FROM stoornis_score
      WHERE wlz_indicatie_id = $1
      ORDER BY stoornis_score_id`,
    [wlzIndicatieId],
  );
  return r.rows;
}

async function createStoornisScores(wlzIndicatieId, scores) {
  const rows = [];
  for (const sc of scores) {
    const r = await pool.query(
      `INSERT INTO stoornis_score (wlz_indicatie_id, stoornis_vraag, stoornis_score, commentaar)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [wlzIndicatieId, sc.stoornisVraag, sc.stoornisScore, sc.commentaar || null],
    );
    rows.push(r.rows[0]);
  }
  return rows;
}

// ============================================================
// Beperking
// Tabel: beperking — PK: beperking_id, FK: wlz_indicatie_id
// ============================================================

async function getBeperkingByIndicatie(wlzIndicatieId) {
  const r = await pool.query(
    `SELECT * FROM beperking WHERE wlz_indicatie_id = $1 ORDER BY beperking_id`,
    [wlzIndicatieId],
  );
  return r.rows;
}

async function createBeperking(wlzIndicatieId, data) {
  const { categorie, duur, commentaar } = data;
  const r = await pool.query(
    `INSERT INTO beperking (wlz_indicatie_id, categorie, duur, commentaar)
     VALUES ($1,$2,$3,$4) RETURNING *`,
    [wlzIndicatieId, categorie, duur || null, commentaar || null],
  );
  return r.rows[0];
}

// ============================================================
// BeperkingScore
// Tabel: beperking_score — PK: beperking_score_id, FK: beperking_id (NIET wlz_indicatie_id!)
// ============================================================

async function getBeperkingScoreByBeperking(beperkingId) {
  const r = await pool.query(
    `SELECT * FROM beperking_score WHERE beperking_id = $1 ORDER BY beperking_score_id`,
    [beperkingId],
  );
  return r.rows;
}

async function createBeperkingScores(beperkingId, scores) {
  const rows = [];
  for (const sc of scores) {
    const r = await pool.query(
      `INSERT INTO beperking_score (beperking_id, beperking_vraag, beperking_score, commentaar)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [beperkingId, sc.beperkingVraag, sc.beperkingScore, sc.commentaar || null],
    );
    rows.push(r.rows[0]);
  }
  return rows;
}

// ============================================================
// Wzd
// Tabel: wzd — PK: wzd_id, FK: wlz_indicatie_id
// ============================================================

async function getWzdByIndicatie(wlzIndicatieId) {
  const r = await pool.query(
    `SELECT * FROM wzd WHERE wlz_indicatie_id = $1`,
    [wlzIndicatieId],
  );
  return r.rows;
}

// ============================================================
// Audit log
// ============================================================

async function writeAuditLog(entry) {
  const { actor, partijId, actie, entiteitType, entiteitId, waardeBefore, waardeNa, ipAdres } = entry;
  await pool.query(
    `INSERT INTO audit_log (actor, partij_id, actie, entiteit_type, entiteit_id, waarde_voor, waarde_na, ip_adres)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [actor, partijId, actie, entiteitType, entiteitId,
     waardeBefore ? JSON.stringify(waardeBefore) : null,
     waardeNa     ? JSON.stringify(waardeNa)     : null,
     ipAdres || null],
  );
}

// ============================================================
// Notificaties log
// ============================================================

async function writeNotificatieLog(entry) {
  const { eventType, wlzIndicatieId, ontvanger, payload, status } = entry;
  const r = await pool.query(
    `INSERT INTO notificaties_log (event_type, wlz_indicatie_id, ontvanger, payload, status)
     VALUES ($1,$2,$3,$4,$5) RETURNING notificatie_id`,
    [eventType, wlzIndicatieId, ontvanger, JSON.stringify(payload), status || 'WACHT'],
  );
  return r.rows[0].notificatie_id;
}

async function updateNotificatieStatus(notificatieId, httpStatus, status) {
  await pool.query(
    `UPDATE notificaties_log
        SET http_status  = $1,
            status       = $2::VARCHAR,
            bevestigd_op = CASE WHEN $2::VARCHAR = 'BEVESTIGD' THEN NOW() ELSE NULL END
      WHERE notificatie_id = $3`,
    [httpStatus, status, notificatieId],
  );
}

// ============================================================
// getTestgevallen — intern, developer portaal testgevallen-tab
// ============================================================
async function getTestgevallen() {
  const r = await pool.query(`
    SELECT
      wi.wlz_indicatie_id,
      wi.ingangsdatum,
      wi.einddatum,
      wi.besluitnummer,
      wi.afgiftedatum,
      wi.initieel_verantwoordelijk_zorgkantoor AS uzovi,
      c.bsn,
      c.geslachtsnaam,
      c.voornamen
    FROM wlz_indicatie wi
    JOIN client c ON wi.client_id = c.client_id
    WHERE wi.vervaldatum IS NULL OR wi.vervaldatum >= CURRENT_DATE
    ORDER BY wi.ingangsdatum DESC
  `);
  return r.rows;
}

// ============================================================
// Exports
// ============================================================

module.exports = {
  // Client
  getClientById,
  upsertClient,
  // ContactPersoon
  getContactpersonenByClient,
  // ContactGegevens
  getContactgegevensByClient,
  getContactgegevensByContactpersoon,
  // WlzIndicatie
  getIndicatieById,
  getIndicatiesByBsn,
  getIndicatiesByZorgkantoor,
  createIndicatie,
  updateIndicatie,
  setVervaldatum,
  // Grondslag
  getGrondslagenByIndicatie,
  createGrondslagen,
  // GeindiceerdZorgzwaartepakket
  getZzpsByIndicatie,
  createZzp,
  // Stoornis
  getStorenisByIndicatie,
  createStoornis,
  // StoornisScore
  getStoornisScoresByIndicatie,
  createStoornisScores,
  // Beperking
  getBeperkingByIndicatie,
  createBeperking,
  // BeperkingScore
  getBeperkingScoreByBeperking,
  createBeperkingScores,
  // Wzd
  getWzdByIndicatie,
  // Logs
  writeAuditLog,
  writeNotificatieLog,
  updateNotificatieStatus,
  // Intern
  getTestgevallen,
};
