// db/queries.js — alle SQL-functies voor het Bemiddelingsregister
const pool = require('./index');

// ============================================================
// Client
// ============================================================

async function getClientById(clientId) {
  const result = await pool.query(
    `SELECT * FROM client WHERE client_id = $1`,
    [clientId]
  );
  return result.rows[0] || null;
}

async function upsertClient(clientData) {
  const { bsn, leefeenheid, huisarts, communicatievorm, taal, uzovi } = clientData;
  const result = await pool.query(
    `INSERT INTO client (bsn, leefeenheid, huisarts, communicatievorm, taal, uzovi)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (bsn, uzovi) DO UPDATE SET
       leefeenheid      = COALESCE(EXCLUDED.leefeenheid, client.leefeenheid),
       huisarts         = COALESCE(EXCLUDED.huisarts, client.huisarts),
       communicatievorm = COALESCE(EXCLUDED.communicatievorm, client.communicatievorm),
       taal             = COALESCE(EXCLUDED.taal, client.taal),
       gewijzigd_op     = NOW()
     RETURNING *`,
    [bsn, leefeenheid, huisarts, communicatievorm, taal, uzovi]
  );
  return result.rows[0];
}

// ============================================================
// Bemiddeling
// ============================================================

async function getBemiddelingById(bemiddelingId) {
  const result = await pool.query(
    `SELECT b.*, c.bsn
     FROM bemiddeling b
     JOIN client c ON b.client_id = c.client_id
     WHERE b.bemiddeling_id = $1`,
    [bemiddelingId]
  );
  return result.rows[0] || null;
}

async function getBemiddelingenByZorgkantoor(uzovi) {
  const result = await pool.query(
    `SELECT b.*, c.bsn
     FROM bemiddeling b
     JOIN client c ON b.client_id = c.client_id
     WHERE b.verantwoordelijk_zorgkantoor = $1
     ORDER BY b.aangemaakt_op DESC`,
    [uzovi]
  );
  return result.rows;
}

async function getBemiddelingenByBsn(bsn) {
  const result = await pool.query(
    `SELECT b.*, c.bsn
     FROM bemiddeling b
     JOIN client c ON b.client_id = c.client_id
     WHERE c.bsn = $1
     ORDER BY b.aangemaakt_op DESC`,
    [bsn]
  );
  return result.rows;
}

async function getBemiddelingByWlzIndicatieId(wlzIndicatieId, uzovi = null) {
  // Multitenant: filter op uzovi zodat elk virtueel ZK-register onafhankelijk is.
  // Zonder uzovi-filter zou ZK 5532 de bemiddeling van ZK 5518 zien en BRB0013
  // onterecht blokkeren. In productie zijn dit 31 fysiek gescheiden registers.
  //
  // BRA0011/QBR-0010-CIZ: als uzovi NULL (CIZ-raadpleging), retourneer ALLE
  // bemiddelingen voor deze wlzIndicatieID — CIZ moet alle betrokken ZK's
  // kunnen vinden (huidig, voormalig, toekomstig via overdracht). IRB0033.
  const result = await pool.query(
    `SELECT b.*, c.bsn
     FROM bemiddeling b
     JOIN client c ON b.client_id = c.client_id
     WHERE b.wlz_indicatie_id = $1
       AND ($2::text IS NULL OR b.verantwoordelijk_zorgkantoor = $2)`,
    [wlzIndicatieId, uzovi]
  );
  // CIZ (uzovi=null) krijgt alle rijen; ZK krijgt alleen de eigen bemiddeling
  if (!uzovi) return result.rows;       // array — alle betrokken ZK's
  return result.rows[0] || null;         // enkele rij — backwards compat
}

async function createBemiddeling(data) {
  const {
    clientId, wlzIndicatieId, verantwoordelijkZorgkantoor,
    verantwoordelijkheidIngangsdatum
  } = data;
  const result = await pool.query(
    `INSERT INTO bemiddeling
       (client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor,
        verantwoordelijkheid_ingangsdatum)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [clientId, wlzIndicatieId, verantwoordelijkZorgkantoor, verantwoordelijkheidIngangsdatum]
  );
  return result.rows[0];
}

// ============================================================
// Bemiddelingspecificatie
// ============================================================

async function getBemiddelingspecificatieById(id) {
  const result = await pool.query(
    `SELECT * FROM bemiddelingspecificatie WHERE bemiddelingspecificatie_id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

async function getBemiddelingspecificatiesByBemiddeling(bemiddelingId) {
  const result = await pool.query(
    `SELECT * FROM bemiddelingspecificatie
     WHERE bemiddeling_id = $1
     ORDER BY toewijzing_ingangsdatum DESC`,
    [bemiddelingId]
  );
  return result.rows;
}

async function existsPgbSpec(bemiddelingId) {
  const r = await pool.query(
    `SELECT EXISTS(
       SELECT 1 FROM bemiddelingspecificatie
       WHERE bemiddeling_id=$1 AND leveringsvorm='2'
     ) AS heeft_pgb`,
    [bemiddelingId]
  );
  return r.rows[0].heeft_pgb;
}

async function getActieveBemiddelingspecificatiesByInstelling(agbCode) {
  const result = await pool.query(
    `SELECT bs.*, b.wlz_indicatie_id, b.verantwoordelijk_zorgkantoor, c.bsn
     FROM bemiddelingspecificatie bs
     JOIN bemiddeling b ON bs.bemiddeling_id = b.bemiddeling_id
     JOIN client c ON b.client_id = c.client_id
     WHERE bs.instelling = $1
       AND bs.toewijzing_ingangsdatum <= CURRENT_DATE
       AND (bs.toewijzing_einddatum IS NULL OR bs.toewijzing_einddatum >= CURRENT_DATE)
     ORDER BY bs.toewijzing_ingangsdatum DESC`,
    [agbCode]
  );
  return result.rows;
}

async function createBemiddelingspecificatie(data) {
  const {
    bemiddelingId, leveringsvorm, zzpCode, toewijzingIngangsdatum,
    instelling, uitvoerendZorgkantoor, toewijzingEinddatum,
    percentage, opname, soortToewijzing, pgbPercentage, etmalen,
    instellingBestemming, vaststellingMoment,
  } = data;
  const result = await pool.query(
    `INSERT INTO bemiddelingspecificatie
       (bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum,
        instelling, uitvoerend_zorgkantoor, toewijzing_einddatum,
        percentage, opname, soort_toewijzing, pgb_percentage, etmalen,
        instelling_bestemming, vaststelling_moment)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
     RETURNING *`,
    [
      bemiddelingId, leveringsvorm, zzpCode, toewijzingIngangsdatum,
      instelling, uitvoerendZorgkantoor || null, toewijzingEinddatum || null,
      percentage != null ? Math.round(parseFloat(percentage)) : null,   // BRI0006: honderdste procenten = altijd geheel getal
      opname || null,
      soortToewijzing,
      pgbPercentage != null ? Math.round(parseFloat(pgbPercentage)) : null, // BRI0006: idem
      etmalen || null,
      instellingBestemming || null,
      vaststellingMoment,
    ]
  );
  return result.rows[0];
}

async function updateBemiddelingspecificatie(id, data) {
  const { toewijzingEinddatum, redenIntrekking, percentage, pgbPercentage } = data;
  const result = await pool.query(
    `UPDATE bemiddelingspecificatie
     SET toewijzing_einddatum = $2,
         reden_intrekking     = $3,
         percentage           = $4,
         pgb_percentage       = $5,
         gewijzigd_op         = NOW()
     WHERE bemiddelingspecificatie_id = $1
     RETURNING *`,
    [
      id,
      toewijzingEinddatum || null,
      redenIntrekking     || null,
      percentage != null ? Math.round(parseFloat(percentage)) : null,   // BRI0006: honderdste procenten = altijd geheel getal
      pgbPercentage != null ? Math.round(parseFloat(pgbPercentage)) : null, // BRI0006: idem
    ]
  );
  return result.rows[0] || null;
}

// ============================================================
// Regiehouder
// ============================================================


async function getRegiehouderById(id) {
  const result = await pool.query(
    `SELECT * FROM regiehouder WHERE regiehouder_id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

async function getRegiehoudersByBemiddeling(bemiddelingId) {
  const result = await pool.query(
    `SELECT * FROM regiehouder
     WHERE bemiddeling_id = $1
     ORDER BY ingangsdatum DESC`,
    [bemiddelingId]
  );
  return result.rows;
}

// BRA0012: ZA raadpleegt eigen regierol op instelling (AGB-code)
async function getRegiehoudersByInstelling(agbCode) {
  const result = await pool.query(
    `SELECT r.*
     FROM regiehouder r
     WHERE r.instelling = $1
       AND (r.einddatum IS NULL OR r.einddatum >= CURRENT_DATE)
     ORDER BY r.ingangsdatum DESC`,
    [agbCode]
  );
  return result.rows;
}

async function createRegiehouder(data) {
  const { bemiddelingId, instelling, regierol, ingangsdatum, einddatum } = data;
  const result = await pool.query(
    `INSERT INTO regiehouder (bemiddeling_id, instelling, regierol, ingangsdatum, einddatum)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [bemiddelingId, instelling, regierol, ingangsdatum, einddatum || null]
  );
  return result.rows[0];
}

// ============================================================
// Contactpersonen en -gegevens
// ============================================================

async function getContactpersonenByClient(clientId) {
  const result = await pool.query(
    `SELECT * FROM contactpersoon WHERE client_id = $1 ORDER BY volgorde`,
    [clientId]
  );
  return result.rows;
}

async function getContactgegevensByClient(clientId) {
  const result = await pool.query(
    `SELECT * FROM contactgegevens WHERE client_id = $1`,
    [clientId]
  );
  return result.rows;
}

// ============================================================
// Audit log
// ============================================================

async function logAudit(actor, partijId, actie, entiteitType, entiteitId, waardeVoor, waardeNa, ipAdres) {
  await pool.query(
    `INSERT INTO audit_log
       (actor, partij_id, actie, entiteit_type, entiteit_id,
        waarde_voor, waarde_na, ip_adres)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [actor, partijId, actie, entiteitType, entiteitId,
     waardeVoor ? JSON.stringify(waardeVoor) : null,
     waardeNa ? JSON.stringify(waardeNa) : null,
     ipAdres || null]
  );
}

// ============================================================
// Notificaties log
// ============================================================

async function logNotificatie(eventType, bronEntiteitId, ontvanger, payload, httpStatus, status) {
  const result = await pool.query(
    `INSERT INTO notificaties_log
       (event_type, bron_entiteit_id, ontvanger, payload, http_status, status)
     VALUES ($1,$2,$3,$4,$5,$6)
     RETURNING notificatie_id`,
    [eventType, bronEntiteitId, ontvanger, JSON.stringify(payload), httpStatus, status]
  );
  return result.rows[0].notificatie_id;
}

async function updateNotificatieStatus(notificatieId, httpStatus, status) {
  await pool.query(
    `UPDATE notificaties_log
     SET http_status = $2, status = $3::VARCHAR,
         bevestigd_op = CASE WHEN $3::VARCHAR = 'ACKNOWLEDGED' THEN NOW() ELSE bevestigd_op END
     WHERE notificatie_id = $1`,
    [notificatieId, httpStatus, status]
  );
}

// ============================================================
// Client
// ============================================================
async function createClient({ bsn, leefeenheid, huisarts, communicatievorm, taal, uzovi }) {
  const r = await pool.query(
    `INSERT INTO client (bsn, leefeenheid, huisarts, communicatievorm, taal, uzovi)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (bsn, uzovi) DO UPDATE SET
       leefeenheid=EXCLUDED.leefeenheid, huisarts=EXCLUDED.huisarts,
       communicatievorm=EXCLUDED.communicatievorm, taal=EXCLUDED.taal,
       gewijzigd_op=NOW()
     RETURNING *`,
    [bsn, leefeenheid||null, huisarts||null, communicatievorm||null, taal||null, uzovi||null]
  );
  return r.rows[0];
}

async function updateClient(clientId, { leefeenheid, huisarts, communicatievorm, taal }) {
  const r = await pool.query(
    `UPDATE client SET leefeenheid=$2, huisarts=$3, communicatievorm=$4, taal=$5, gewijzigd_op=NOW()
     WHERE client_id=$1 RETURNING *`,
    [clientId, leefeenheid||null, huisarts||null, communicatievorm||null, taal||null]
  );
  return r.rows[0];
}


async function getClientenByZorgkantoor(uzovi) {
  // BRA0002: ZK mag alleen cliënten zien waarvoor het verantwoordelijk is
  // Een cliënt hoort bij een ZK als er een bemiddeling bestaat met
  // verantwoordelijk_zorgkantoor = uzovi (BRB0012)
  const r = await pool.query(
    `SELECT DISTINCT c.*
     FROM client c
     JOIN bemiddeling b ON b.client_id = c.client_id
     WHERE b.verantwoordelijk_zorgkantoor = $1
     ORDER BY c.aangemaakt_op DESC`,
    [uzovi]
  );
  return r.rows;
}

// ============================================================
// Contactpersoon
// ============================================================
async function createContactpersoon(data) {
  const r = await pool.query(
    `INSERT INTO contactpersoon
       (client_id, relatienummer, volgorde, soort_relatie, rol, relatie,
        geslachtsnaam, voorvoegsel_geslachtsnaam, partnernaam, voorvoegsel_partnernaam,
        voornamen, voorletters, roepnaam, naamgebruik, geslacht,
        geboortedatum, geboortedatumgebruik, ingangsdatum, einddatum)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
     RETURNING *`,
    [
      data.clientID || data.clientId, data.relatienummer, data.volgorde, data.soortRelatie,
      data.rol||null, data.relatie||null, data.geslachtsnaam||null,
      data.voorvoegselGeslachtsnaam||null, data.partnernaam||null,
      data.voorvoegselPartnernaam||null, data.voornamen||null, data.voorletters||null,
      data.roepnaam||null, data.naamgebruik||null, data.geslacht||null,
      data.geboortedatum||null, data.geboortedatumgebruik||null,
      data.ingangsdatum||null, data.einddatum||null,
    ]
  );
  return r.rows[0];
}

async function getContactpersonenByClient(clientId) {
  const r = await pool.query(
    'SELECT * FROM contactpersoon WHERE client_id=$1 ORDER BY volgorde',
    [clientId]
  );
  return r.rows;
}

// ============================================================
// Contactgegevens
// ============================================================
async function createContactgegevens(data) {
  const r = await pool.query(
    `INSERT INTO contactgegevens
       (client_id, contactpersoon_id, straatnaam, huisnummer, huisletter,
        huisnummertoevoeging, aanduiding_woonadres, postcode, plaatsnaam,
        land, adressoort, telefoonnummer_01, landnummer_01, telefoonnummer_02,
        landnummer_02, emailadres, ingangsdatum, einddatum)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
     RETURNING *`,
    [
      data.clientID||data.clientId||null, data.contactpersoonID||data.contactpersoonId||null,
      data.straatnaam||null, data.huisnummer||null, data.huisletter||null,
      data.huisnummertoevoeging||null, data.aanduidingWoonadres||null,
      data.postcode||null, data.plaatsnaam||null, data.land||null,
      data.adressoort, data.telefoonnummer01||null, data.landnummer01||null,
      data.telefoonnummer02||null, data.landnummer02||null, data.emailadres||null,
      data.ingangsdatum||null, data.einddatum||null,
    ]
  );
  return r.rows[0];
}

async function getContactgegevensByClient(clientId) {
  const r = await pool.query(
    'SELECT * FROM contactgegevens WHERE client_id=$1 ORDER BY ingangsdatum DESC NULLS LAST',
    [clientId]
  );
  return r.rows;
}

async function getContactgegevensByContactpersoon(contactpersoonId) {
  const r = await pool.query(
    'SELECT * FROM contactgegevens WHERE contactpersoon_id=$1',
    [contactpersoonId]
  );
  return r.rows;
}

// ============================================================
// Overdracht
// ============================================================
async function createOverdracht({ bemiddelingId, verantwoordelijkZorgkantoor, overdrachtdatum, verhuisdatum, vaststellingMoment }) {
  const r = await pool.query(
    `INSERT INTO overdracht (bemiddeling_id, verantwoordelijk_zorgkantoor, overdrachtdatum, verhuisdatum, vaststelling_moment)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [bemiddelingId, verantwoordelijkZorgkantoor, overdrachtdatum, verhuisdatum||null, vaststellingMoment]
  );
  return r.rows[0];
}

async function createOverdrachtspecificatie({ overdrachtId, bemiddelingspecificatieId, leveringsstatus, leveringsstatusClassificatie, oorspronkelijkeToewijzingEinddatum }) {
  const r = await pool.query(
    `INSERT INTO overdrachtspecificatie
       (overdracht_id, bemiddelingspecificatie_id, leveringsstatus,
        leveringsstatus_classificatie, oorspronkelijke_toewijzing_einddatum)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [overdrachtId, bemiddelingspecificatieId, leveringsstatus||null,
     leveringsstatusClassificatie||null, oorspronkelijkeToewijzingEinddatum||null]
  );
  return r.rows[0];
}

async function getOverdrachtenByBemiddeling(bemiddelingId) {
  const r = await pool.query(
    'SELECT * FROM overdracht WHERE bemiddeling_id=$1 ORDER BY overdrachtdatum DESC',
    [bemiddelingId]
  );
  return r.rows;
}

// BRA0010/0013: PIP raadpleegt overdracht op overdrachtID
async function getOverdrachtById(overdrachtId) {
  const r = await pool.query(
    'SELECT * FROM overdracht WHERE overdracht_id=$1',
    [overdrachtId]
  );
  return r.rows[0] || null;
}

async function getOverdrachtspecificatiesByOverdracht(overdrachtId) {
  const r = await pool.query(
    'SELECT * FROM overdrachtspecificatie WHERE overdracht_id=$1',
    [overdrachtId]
  );
  return r.rows;
}

// ============================================================
// Overdracht — Bijwerken / Verwijderen + cascade
// Sandbox-extensie; spec heeft géén overdracht-mutations,
// maar wel notificaties GEWIJZIGDE_/VERWIJDERDE_OVERDRACHT_ZORGKANTOOR
// die zonder deze mutaties nooit getriggerd kunnen worden.
// Alle functies accepteren een optionele transactional client (pool.connect()),
// zodat de resolver één BEGIN/COMMIT om de cascade kan zetten.
// ============================================================

async function updateOverdracht(client, overdrachtId, data) {
  const exec = client || pool;
  const keyMap = {
    verantwoordelijkZorgkantoor: 'verantwoordelijk_zorgkantoor',
    overdrachtdatum:             'overdrachtdatum',
    verhuisdatum:                'verhuisdatum',
    vaststellingMoment:          'vaststelling_moment',
  };
  const fields = [];
  const values = [];
  let idx = 2;
  for (const [key, col] of Object.entries(keyMap)) {
    if (data[key] !== undefined) {
      fields.push(`${col} = $${idx++}`);
      values.push(data[key] !== '' ? data[key] : null);
    }
  }
  if (!fields.length) {
    const r = await exec.query('SELECT * FROM overdracht WHERE overdracht_id=$1', [overdrachtId]);
    return r.rows[0] || null;
  }
  const r = await exec.query(
    `UPDATE overdracht SET ${fields.join(', ')} WHERE overdracht_id=$1 RETURNING *`,
    [overdrachtId, ...values]
  );
  return r.rows[0] || null;
}

async function deleteOverdracht(client, overdrachtId) {
  const exec = client || pool;
  // FK overdrachtspecificatie.overdracht_id heeft GEEN ON DELETE CASCADE
  // (zie migrations/001_initial.sql regel 487). Explicit vangnet.
  await exec.query('DELETE FROM overdrachtspecificatie WHERE overdracht_id=$1', [overdrachtId]);
  const r = await exec.query(
    'DELETE FROM overdracht WHERE overdracht_id=$1 RETURNING *',
    [overdrachtId]
  );
  return r.rows[0] || null;
}

// Cascade bij wijziging overdrachtdatum: schuif bemiddeling.verantwoordelijkheid_einddatum mee
// als die was gezet op `oudeDatum - 1` (heuristiek BRG0021 + BRB0055).
// Bij verwijdering: nieuweDatum=null → zet einddatum terug op NULL.
// Bekend risico: een handmatig gezette einddatum die toevallig samenvalt met
// `oudeDatum - 1` schuift onbedoeld mee. Acceptabel voor sandbox; toekomstig
// herkomst-tracking via 002_*.sql kan dit dichten.
async function cascadeBemiddelingEinddatum(client, bemiddelingId, oudeDatum, nieuweDatum, verantwZK) {
  const exec = client || pool;
  if (nieuweDatum) {
    const r = await exec.query(
      `UPDATE bemiddeling
       SET verantwoordelijkheid_einddatum = $2::date - INTERVAL '1 day',
           gewijzigd_op = NOW()
       WHERE bemiddeling_id = $1
         AND verantwoordelijkheid_einddatum = $3::date - INTERVAL '1 day'
         AND verantwoordelijk_zorgkantoor = $4
       RETURNING *`,
      [bemiddelingId, nieuweDatum, oudeDatum, verantwZK]
    );
    return r.rows;
  }
  const r = await exec.query(
    `UPDATE bemiddeling
     SET verantwoordelijkheid_einddatum = NULL,
         gewijzigd_op = NOW()
     WHERE bemiddeling_id = $1
       AND verantwoordelijkheid_einddatum = $2::date - INTERVAL '1 day'
       AND verantwoordelijk_zorgkantoor = $3
     RETURNING *`,
    [bemiddelingId, oudeDatum, verantwZK]
  );
  return r.rows;
}

// Cascade bij wijziging overdrachtdatum: schuif bemiddelingspecificatie.toewijzing_einddatum mee
// als die was gezet op `oudeDatum - 1` (BRB0055-handeling).
// Retourneert lijst aangepaste specs zodat de resolver per spec een
// GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER (BRB0068) kan triggeren.
async function cascadeSpecEinddatums(client, bemiddelingId, oudeDatum, nieuweDatum) {
  const exec = client || pool;
  const r = await exec.query(
    `UPDATE bemiddelingspecificatie
     SET toewijzing_einddatum = $2::date - INTERVAL '1 day',
         gewijzigd_op = NOW()
     WHERE bemiddeling_id = $1
       AND toewijzing_einddatum = $3::date - INTERVAL '1 day'
     RETURNING *`,
    [bemiddelingId, nieuweDatum, oudeDatum]
  );
  return r.rows;
}

// BRG0046: oorspronkelijke_toewijzing_einddatum moet leeg of >= overdrachtdatum.
// Bij verschuiving van overdrachtdatum naar later: tilden NULL of >= nieuweDatum laten;
// einddatums < nieuweDatum optillen naar nieuweDatum.
async function cascadeOverdrachtspec(client, overdrachtId, nieuweDatum) {
  const exec = client || pool;
  const r = await exec.query(
    `UPDATE overdrachtspecificatie
     SET oorspronkelijke_toewijzing_einddatum = $2
     WHERE overdracht_id = $1
       AND oorspronkelijke_toewijzing_einddatum IS NOT NULL
       AND oorspronkelijke_toewijzing_einddatum < $2
     RETURNING *`,
    [overdrachtId, nieuweDatum]
  );
  return r.rows;
}


// ============================================================
// Update functies (aanvulling — waren niet geëxporteerd)
// ============================================================

async function updateContactpersoon(contactpersoonId, data) {
  const fields = [];
  const values = [];
  let idx = 2;

  const allowed = [
    'soort_relatie','rol','relatie','geslachtsnaam','voorvoegsel_geslachtsnaam',
    'partnernaam','voorvoegsel_partnernaam','voornamen','voorletters','roepnaam',
    'naamgebruik','geslacht','geboortedatum','geboortedatumgebruik',
    'ingangsdatum','einddatum','volgorde'
  ];
  const keyMap = {
    soortRelatie:'soort_relatie', rol:'rol', relatie:'relatie',
    geslachtsnaam:'geslachtsnaam', voorvoegselGeslachtsnaam:'voorvoegsel_geslachtsnaam',
    partnernaam:'partnernaam', voorvoegselPartnernaam:'voorvoegsel_partnernaam',
    voornamen:'voornamen', voorletters:'voorletters', roepnaam:'roepnaam',
    naamgebruik:'naamgebruik', geslacht:'geslacht',
    geboortedatum:'geboortedatum', geboortedatumgebruik:'geboortedatumgebruik',
    ingangsdatum:'ingangsdatum', einddatum:'einddatum', volgorde:'volgorde',
  };

  for (const [key, col] of Object.entries(keyMap)) {
    if (data[key] !== undefined) {
      fields.push(`${col} = $${idx++}`);
      values.push(data[key] !== '' ? data[key] : null);
    }
  }
  if (!fields.length) {
    const r = await pool.query('SELECT * FROM contactpersoon WHERE contactpersoon_id=$1', [contactpersoonId]);
    return r.rows[0] || null;
  }

  const r = await pool.query(
    `UPDATE contactpersoon SET ${fields.join(', ')} WHERE contactpersoon_id=$1 RETURNING *`,
    [contactpersoonId, ...values]
  );
  return r.rows[0] || null;
}

async function updateContactgegevens(contactgegevensId, data) {
  const keyMap = {
    straatnaam:'straatnaam', huisnummer:'huisnummer', huisletter:'huisletter',
    huisnummertoevoeging:'huisnummertoevoeging', aanduidingWoonadres:'aanduiding_woonadres',
    postcode:'postcode', plaatsnaam:'plaatsnaam', land:'land', adressoort:'adressoort',
    telefoonnummer01:'telefoonnummer_01', landnummer01:'landnummer_01',
    telefoonnummer02:'telefoonnummer_02', landnummer02:'landnummer_02',
    emailadres:'emailadres', ingangsdatum:'ingangsdatum', einddatum:'einddatum',
  };
  const fields = [];
  const values = [];
  let idx = 2;
  for (const [key, col] of Object.entries(keyMap)) {
    if (data[key] !== undefined) {
      fields.push(`${col} = $${idx++}`);
      values.push(data[key] !== '' ? data[key] : null);
    }
  }
  if (!fields.length) {
    const r = await pool.query('SELECT * FROM contactgegevens WHERE contactgegevens_id=$1', [contactgegevensId]);
    return r.rows[0] || null;
  }
  const r = await pool.query(
    `UPDATE contactgegevens SET ${fields.join(', ')} WHERE contactgegevens_id=$1 RETURNING *`,
    [contactgegevensId, ...values]
  );
  return r.rows[0] || null;
}

async function updateBemiddeling(bemiddelingId, data) {
  const keyMap = {
    verantwoordelijkZorgkantoor:'verantwoordelijk_zorgkantoor',
    verantwoordelijkheidIngangsdatum:'verantwoordelijkheid_ingangsdatum',
    verantwoordelijkheidEinddatum:'verantwoordelijkheid_einddatum',
  };
  const fields = [];
  const values = [];
  let idx = 2;
  for (const [key, col] of Object.entries(keyMap)) {
    if (data[key] !== undefined) {
      fields.push(`${col} = $${idx++}`);
      values.push(data[key] !== '' ? data[key] : null);
    }
  }
  fields.push(`gewijzigd_op = NOW()`);
  const r = await pool.query(
    `UPDATE bemiddeling SET ${fields.join(', ')} WHERE bemiddeling_id=$1 RETURNING *`,
    [bemiddelingId, ...values]
  );
  return r.rows[0] || null;
}

async function updateRegiehouder(regiehouderID, data) {
  const keyMap = {
    instelling:'instelling', regierol:'regierol',
    ingangsdatum:'ingangsdatum', einddatum:'einddatum',
  };
  const fields = [];
  const values = [];
  let idx = 2;
  for (const [key, col] of Object.entries(keyMap)) {
    if (data[key] !== undefined) {
      fields.push(`${col} = $${idx++}`);
      values.push(data[key] !== '' ? data[key] : null);
    }
  }
  if (!fields.length) {
    const r = await pool.query('SELECT * FROM regiehouder WHERE regiehouder_id=$1', [regiehouderID]);
    return r.rows[0] || null;
  }
  const r = await pool.query(
    `UPDATE regiehouder SET ${fields.join(', ')} WHERE regiehouder_id=$1 RETURNING *`,
    [regiehouderID, ...values]
  );
  return r.rows[0] || null;
}

async function getAlleInstellingen() {
  const r = await pool.query(
    `SELECT DISTINCT instelling FROM bemiddelingspecificatie ORDER BY instelling`
  );
  return r.rows.map(row => row.instelling);
}

async function getBemiddelingenByClient(clientId) {
  const r = await pool.query(
    `SELECT b.*, c.bsn FROM bemiddeling b
     JOIN client c ON b.client_id = c.client_id
     WHERE b.client_id = $1 ORDER BY b.aangemaakt_op DESC`,
    [clientId]
  );
  return r.rows;
}


// ============================================================
// BRB0069/BRB0072: Verwijderen Bemiddelingspecificatie
// ============================================================

async function deleteBemiddelingspecificatie(id) {
  const result = await pool.query(
    `DELETE FROM bemiddelingspecificatie WHERE bemiddelingspecificatie_id = $1 RETURNING *`,
    [id]
  );
  return result.rows[0] || null;
}

// ============================================================
// BRB0073: Verwijderen Regiehouder
// ============================================================

async function deleteRegiehouder(id) {
  const result = await pool.query(
    `DELETE FROM regiehouder WHERE regiehouder_id = $1 RETURNING *`,
    [id]
  );
  return result.rows[0] || null;
}

// ============================================================
// getTestgevallen — intern, developer portaal testgevallen-tab
// Geeft per actieve bemiddelingspecificatie de sleutel-IDs terug
// ============================================================
async function getTestgevallen() {
  const r = await pool.query(`
    SELECT
      b.verantwoordelijk_zorgkantoor   AS uzovi,
      bs.instelling                     AS agb_code,
      bs.bemiddelingspecificatie_id,
      bs.toewijzing_ingangsdatum,
      bs.toewijzing_einddatum,
      bs.vaststelling_moment,
      bs.uitvoerend_zorgkantoor,
      b.wlz_indicatie_id,
      c.bsn
    FROM bemiddelingspecificatie bs
    JOIN bemiddeling b  ON bs.bemiddeling_id = b.bemiddeling_id
    JOIN client c       ON b.client_id = c.client_id
    WHERE (bs.toewijzing_einddatum IS NULL OR bs.toewijzing_einddatum >= CURRENT_DATE)
      -- Zonder instelling (PGB, leveringsvorm 2) geen ZA-testgeval; agbCode is
      -- verplicht in BrTestgeval en één NULL zou de hele lijst laten vallen.
      AND bs.instelling IS NOT NULL
    ORDER BY b.verantwoordelijk_zorgkantoor, bs.instelling, bs.toewijzing_ingangsdatum DESC
  `);
  return r.rows;
}

// getRegiehouderTestgevallen — intern, developer portaal testgevallen
// ============================================================
async function getRegiehouderTestgevallen() {
  const r = await pool.query(`
    SELECT
      r.regiehouder_id,
      r.instelling                      AS agb_code,
      r.ingangsdatum,
      r.einddatum,
      r.regierol,
      b.verantwoordelijk_zorgkantoor    AS uzovi,
      b.wlz_indicatie_id
    FROM regiehouder r
    JOIN bemiddeling b ON b.bemiddeling_id = r.bemiddeling_id
    WHERE r.einddatum IS NULL OR r.einddatum >= CURRENT_DATE
    ORDER BY b.verantwoordelijk_zorgkantoor, r.instelling
  `);
  return r.rows;
}

// getOverdrachtTestgevallen — intern, developer portaal testgevallen
// ============================================================
async function getOverdrachtTestgevallen() {
  const r = await pool.query(`
    SELECT
      o.overdracht_id,
      b.verantwoordelijk_zorgkantoor    AS uzovi,
      o.verantwoordelijk_zorgkantoor    AS nieuw_verantwoordelijk_zk,
      o.overdrachtdatum,
      b.wlz_indicatie_id
    FROM overdracht o
    JOIN bemiddeling b ON b.bemiddeling_id = o.bemiddeling_id
    ORDER BY o.overdrachtdatum DESC
  `);
  return r.rows;
}

module.exports = {
  getBemiddelingById,
  getBemiddelingenByZorgkantoor,
  getBemiddelingenByBsn,
  getBemiddelingByWlzIndicatieId,
  getBemiddelingspecificatieById,
  getBemiddelingspecificatiesByBemiddeling,
  existsPgbSpec,
  getActieveBemiddelingspecificatiesByInstelling,
  createBemiddelingspecificatie,
  updateBemiddelingspecificatie,
  getRegiehoudersByBemiddeling,
  getRegiehoudersByInstelling,
  createRegiehouder,
  logAudit,
  logNotificatie,
  updateNotificatieStatus,
  createClient,
  updateClient,
  getClientById,
  getClientenByZorgkantoor,
  upsertClient,
  createBemiddeling,
  createContactpersoon,
  getContactpersonenByClient,
  createContactgegevens,
  getContactgegevensByClient,
  getContactgegevensByContactpersoon,
  createOverdracht,
  createOverdrachtspecificatie,
  getOverdrachtenByBemiddeling,
  getOverdrachtById,
  getOverdrachtspecificatiesByOverdracht,
  updateOverdracht,
  deleteOverdracht,
  cascadeBemiddelingEinddatum,
  cascadeSpecEinddatums,
  cascadeOverdrachtspec,
  updateContactpersoon,
  updateContactgegevens,
  updateBemiddeling,
  updateRegiehouder,
  getAlleInstellingen,
  getBemiddelingenByClient,
  deleteBemiddelingspecificatie,
  getRegiehouderById,
  deleteRegiehouder,
  getTestgevallen,
  getRegiehouderTestgevallen,
  getOverdrachtTestgevallen,
};
