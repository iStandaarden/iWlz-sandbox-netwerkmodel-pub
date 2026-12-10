// syncWorker.js — Synchroniseert za_* tabellen naar het Leveringsregister
//
// Intern mechanisme (Regel 4): ZA-portaal → LR /internal/graphql
// Geen PEP/token — beveiligd via X-Internal-Secret + Docker netwerk
// LRB0002: aanbieder is bronhouder van het Leveringsregister
//
// Verwerking in dependency-volgorde:
//   1. Client       — geen afhankelijkheden
//   2. Levering     — afhankelijk van Client (centrale_register_id)
//   3. Leveringperiode — afhankelijk van Levering (za_levering_id)
//   4. BehandelingPeriode — afhankelijk van Leveringperiode (za_leveringperiode_id)
//   5. Uitstelperiode — afhankelijk van Levering (za_levering_id)
//   6. Afstel       — afhankelijk van Levering (za_levering_id)
//   7. Verzoek      — afhankelijk van Levering (za_levering_id)
//   8. VerzoekAanbieder — afhankelijk van Verzoek (za_verzoek_id)
//
// Geraadpleegde bronnen:
//   - LRB0002 (bronhouderschap ZA)
//   - LR schema.js (mutation input types)
//   - LR mutations.js (upsert + verwijderen mutations)
//   - LR index.js (X-Internal-Secret + X-Agb-Code headers)
//   - za db/queries.js (getSyncQueue, markeerSyncBezig, markeerGesynchroniseerd, markeerSyncFout)
//   - notificatieWorker.js (worker pattern: poll, batch, mark)
'use strict';

const fetchClient  = require('../fetch-client');
const logger = require('../logger');
const { generateTraceId } = require('../tracing');
// emitInspector bewust NIET gebruikt: sync is intern verkeer (binnen één partij),
// de Live Inspector is alleen bedoeld voor cross-partij verkeer via PEP.
const db     = require('../db/queries');
const pool   = require('../db/index');

const LR_INTERNAL_URL  = process.env.LR_INTERNAL_URL  || 'http://leveringsregister:3006/internal/graphql';
const LR_SECRET        = process.env.LR_INTERNAL_SECRET || 'lr_internal_secret_dev';
const FALLBACK_AGB     = process.env.OWN_AGB           || '12345678';
const POLL_INTERVAL    = parseInt(process.env.SYNC_POLL_MS || '8000');
const BATCH_SIZE       = 10;

let running = false;

// ── Datum helpers (identiek aan notificatieWorker) ──────────────────────────
function toDateStr(val) {
  if (!val) return null;
  if (typeof val === 'string') return val.substring(0, 10);
  if (val instanceof Date) {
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

// ── GraphQL helper ──────────────────────────────────────────────────────────
async function lrMutation(query, variables, agbCode, traceId) {
  const headers = {
    'Content-Type':      'application/json',
    'X-Internal-Secret': LR_SECRET,
    'X-Agb-Code':        agbCode,
    'X-B3-TraceId':      traceId,
  };

  const r = await fetchClient.post(LR_INTERNAL_URL, { query, variables }, { headers, timeout: 10000 });

  if (r.data.errors?.length) {
    const msg = r.data.errors.map(e => e.message).join('; ');
    throw new Error(`LR GraphQL fout: ${msg}`);
  }

  return r.data.data;
}

// ── Centrale ID's ───────────────────────────────────────────────────────────
// Elk za_*-record bewaart in centrale_register_id het ID dat het record in
// het LR heeft. Voor records die dit portaal zelf aanmaakt is dat gelijk aan
// het eigen za_*-ID (de worker upsert met dat UUID), maar voor de geseede
// basisset en andere elders aangemaakte records niet. Stuur daarom altijd
// het centrale ID mee, voor het record zelf én voor de ouder; anders faalt
// een wijziging op een bestaand record (foreign key in het LR).
function eigenId(record, pk) {
  return record.centrale_register_id || record[pk];
}

const OUDER_TABEL = {
  za_levering:        'za_levering_id',
  za_leveringperiode: 'za_leveringperiode_id',
  za_verzoek:         'za_verzoek_id',
};

async function centraalId(tabel, zaId) {
  if (!zaId) return null;
  const pk = OUDER_TABEL[tabel];
  if (!pk) throw new Error(`Onbekende oudertabel ${tabel}`);
  const r = await pool.query(`SELECT centrale_register_id FROM ${tabel} WHERE ${pk} = $1`, [zaId]);
  return r.rows[0]?.centrale_register_id || zaId;
}

// ── Parent-ID resolvers ─────────────────────────────────────────────────────
// Resolve za_client → centrale_register_id (= clientID in LR)
async function resolveClientId(zaClientId) {
  const r = await pool.query(
    `SELECT centrale_register_id FROM za_client WHERE za_client_id = $1`, [zaClientId]
  );
  return r.rows[0]?.centrale_register_id || null;
}

// Resolve za_levering → za_levering_id (= leveringID in LR, want upsert met eigen UUID)
// + clientID via za_client.centrale_register_id
// + Fase 5: verantwoordelijk_zorgkantoor + uitvoerend_zorgkantoor voor notificaties
async function resolveLeveringDeps(zaLeveringId) {
  const r = await pool.query(
    `SELECT zl.za_levering_id, zl.bemiddelingspecificatie_id, zc.centrale_register_id AS client_id,
            zl.verantwoordelijk_zorgkantoor, zl.uitvoerend_zorgkantoor
     FROM za_levering zl
     JOIN za_client zc ON zc.za_client_id = zl.za_client_id
     WHERE zl.za_levering_id = $1`, [zaLeveringId]
  );
  return r.rows[0] || null;
}

// Resolve za_verzoek → za_verzoek_id (= verzoekID) + leveringID
async function resolveVerzoekDeps(zaVerzoekId) {
  const r = await pool.query(
    `SELECT zv.za_verzoek_id, zv.za_levering_id AS levering_id
     FROM za_verzoek zv WHERE zv.za_verzoek_id = $1`, [zaVerzoekId]
  );
  return r.rows[0] || null;
}

// ── Type-specifieke sync functies ───────────────────────────────────────────

async function syncClient(record, traceId) {
  const agb = record.agb_code || FALLBACK_AGB;
  const data = await lrMutation(
    `mutation($input: ClientInput!) { clientUpsert(input: $input) { clientID bsn } }`,
    { input: { bsn: record.bsn } },
    agb, traceId,
  );
  return data.clientUpsert.clientID;
}

async function syncLevering(record, traceId) {
  const agb = record.agb_code || FALLBACK_AGB;
  const deps = await resolveLeveringDeps(record.za_levering_id);
  if (!deps?.client_id) throw new Error(`Client nog niet gesynchroniseerd voor levering ${record.za_levering_id}`);

  const data = await lrMutation(
    `mutation($input: LeveringInput!) { leveringUpsert(input: $input) { leveringID } }`,
    { input: {
      leveringID: eigenId(record, 'za_levering_id'),
      clientID: deps.client_id,
      bemiddelingspecificatieID: record.bemiddelingspecificatie_id,
      // Fase 5: ZK-codes meesturen voor notificatie-routing (LRB0017-LRB0058)
      verantwoordelijkZorgkantoor: deps.verantwoordelijk_zorgkantoor || null,
      uitvoerendZorgkantoor: deps.uitvoerend_zorgkantoor || null,
    }},
    agb, traceId,
  );
  return data.leveringUpsert.leveringID;
}

async function syncLeveringperiode(record, traceId) {
  const agb = record.agb_code || FALLBACK_AGB;
  const data = await lrMutation(
    `mutation($input: LeveringperiodeInput!) { leveringperiodeUpsert(input: $input) { leveringperiodeID } }`,
    { input: {
      leveringperiodeID:   eigenId(record, 'za_leveringperiode_id'),
      leveringID:          await centraalId('za_levering', record.za_levering_id),
      ingangsdatum:        toDateStr(record.ingangsdatum),
      vaststellingMoment:  toDateTimeStr(record.vaststelling_moment),
      sleuteldatum:        toDateStr(record.sleuteldatum),
      einddatum:           toDateStr(record.einddatum),
      beeindigingReden:    record.beeindiging_reden || null,
      aanbiederBestemming: record.aanbieder_bestemming || null,
    }},
    agb, traceId,
  );
  return data.leveringperiodeUpsert.leveringperiodeID;
}

async function syncBehandelingperiode(record, traceId) {
  const agb = record.agb_code || FALLBACK_AGB;
  const data = await lrMutation(
    `mutation($input: BehandelingperiodeInput!) { behandelingperiodeUpsert(input: $input) { behandelingperiodeID } }`,
    { input: {
      behandelingperiodeID: eigenId(record, 'za_behandelingperiode_id'),
      leveringperiodeID:    await centraalId('za_leveringperiode', record.za_leveringperiode_id),
      ingangsdatum:         toDateStr(record.ingangsdatum),
      einddatum:            toDateStr(record.einddatum),
    }},
    agb, traceId,
  );
  return data.behandelingperiodeUpsert.behandelingperiodeID;
}

async function syncUitstelperiode(record, traceId) {
  const agb = record.agb_code || FALLBACK_AGB;
  const data = await lrMutation(
    `mutation($input: UitstelperiodeInput!) { uitstelperiodeUpsert(input: $input) { uitstelperiodeID } }`,
    { input: {
      uitstelperiodeID:             eigenId(record, 'za_uitstelperiode_id'),
      leveringID:                   await centraalId('za_levering', record.za_levering_id),
      ingangsdatum:                 toDateStr(record.ingangsdatum),
      vaststellingMoment:           toDateTimeStr(record.vaststelling_moment),
      reden:                        record.reden,
      leveringsstatus:              record.leveringsstatus,
      leveringsstatusClassificatie: record.leveringsstatus_classificatie,
      einddatum:                    toDateStr(record.einddatum),
    }},
    agb, traceId,
  );
  return data.uitstelperiodeUpsert.uitstelperiodeID;
}

async function syncAfstel(record, traceId) {
  const agb = record.agb_code || FALLBACK_AGB;
  const data = await lrMutation(
    `mutation($input: AfstelInput!) { afstelUpsert(input: $input) { afstelID } }`,
    { input: {
      afstelID:            eigenId(record, 'za_afstel_id'),
      leveringID:          await centraalId('za_levering', record.za_levering_id),
      afsteldatum:         toDateStr(record.afsteldatum),
      vaststellingMoment:  toDateTimeStr(record.vaststelling_moment),
      reden:               record.reden,
      aanbiederBestemming: record.aanbieder_bestemming || null,
    }},
    agb, traceId,
  );
  return data.afstelUpsert.afstelID;
}

async function syncVerzoek(record, traceId) {
  const agb = record.agb_code || FALLBACK_AGB;
  const data = await lrMutation(
    `mutation($input: VerzoekInput!) { verzoekUpsert(input: $input) { verzoekID } }`,
    { input: {
      verzoekID:       eigenId(record, 'za_verzoek_id'),
      leveringID:      await centraalId('za_levering', record.za_levering_id),
      verzoekdatum:    toDateStr(record.verzoekdatum),
      product:         record.product,
      toewijzingSoort: record.toewijzing_soort,
      leveringsvorm:   record.leveringsvorm,
      volume:          record.volume || null,
      eenheid:         record.eenheid || null,
      frequentie:      record.frequentie || null,
      doelmatig:       record.doelmatig || null,
      toeslagreden:    record.toeslagreden || null,
      verantwoord:     record.verantwoord || null,
    }},
    agb, traceId,
  );
  return data.verzoekUpsert.verzoekID;
}

async function syncVerzoekAanbieder(record, traceId) {
  const agb = record.agb_code || FALLBACK_AGB;
  const data = await lrMutation(
    `mutation($input: VerzoekAanbiederInput!) { verzoekAanbiederUpsert(input: $input) { verzoekAanbiederID } }`,
    { input: {
      verzoekAanbiederID:    eigenId(record, 'za_verzoekaanbieder_id'),
      verzoekID:             await centraalId('za_verzoek', record.za_verzoek_id),
      aanbieder:             record.aanbieder,
      toewijzingIngangsdatum: toDateStr(record.toewijzing_ingangsdatum),
      toewijzingEinddatum:   toDateStr(record.toewijzing_einddatum),
      toewijzingPercentage:  record.toewijzing_percentage,
      opname:                record.opname || null,
      regiehouder:           record.regiehouder,
    }},
    agb, traceId,
  );
  return data.verzoekAanbiederUpsert.verzoekAanbiederID;
}

// ── Dispatch per record_type ────────────────────────────────────────────────
const SYNC_HANDLER = {
  Client:             { fn: syncClient,             tabel: 'za_client',             pk: 'za_client_id' },
  Levering:           { fn: syncLevering,           tabel: 'za_levering',           pk: 'za_levering_id' },
  Leveringperiode:    { fn: syncLeveringperiode,    tabel: 'za_leveringperiode',    pk: 'za_leveringperiode_id' },
  Behandelingperiode: { fn: syncBehandelingperiode, tabel: 'za_behandelingperiode', pk: 'za_behandelingperiode_id' },
  Uitstelperiode:     { fn: syncUitstelperiode,     tabel: 'za_uitstelperiode',     pk: 'za_uitstelperiode_id' },
  Afstel:             { fn: syncAfstel,             tabel: 'za_afstel',             pk: 'za_afstel_id' },
  Verzoek:            { fn: syncVerzoek,            tabel: 'za_verzoek',            pk: 'za_verzoek_id' },
  VerzoekAanbieder:   { fn: syncVerzoekAanbieder,   tabel: 'za_verzoekaanbieder',   pk: 'za_verzoekaanbieder_id' },
};

// Volgorde van verwerking (dependency order)
const TYPE_ORDER = [
  'Client', 'Levering', 'Leveringperiode', 'Behandelingperiode',
  'Uitstelperiode', 'Afstel', 'Verzoek', 'VerzoekAanbieder',
];

// ── Eén sync-ronde ──────────────────────────────────────────────────────────
async function pollOnce() {
  if (running) return;
  running = true;

  try {
    const agbCodes = await db.getBekendeInstellingen();
    if (!agbCodes.length) { running = false; return; }

    for (const agb of agbCodes) {
      const queue = await db.getSyncQueue(agb);
      if (!queue.length) continue;

      // Sorteer op dependency-volgorde, dan op aangemaakt_op
      queue.sort((a, b) => {
        const orderA = TYPE_ORDER.indexOf(a.record_type);
        const orderB = TYPE_ORDER.indexOf(b.record_type);
        if (orderA !== orderB) return orderA - orderB;
        return new Date(a.aangemaakt_op) - new Date(b.aangemaakt_op);
      });

      // Verwerk maximaal BATCH_SIZE per ronde per AGB
      const batch = queue.slice(0, BATCH_SIZE);
      const traceId = generateTraceId();

      logger.info('Sync worker: batch starten', {
        agb, batchSize: batch.length, totaal: queue.length, traceId,
      });

      for (const record of batch) {
        const handler = SYNC_HANDLER[record.record_type];
        if (!handler) {
          logger.warn('Sync worker: onbekend record_type', { record_type: record.record_type });
          continue;
        }

        const recordId = record[handler.pk];

        try {
          await db.markeerSyncBezig(handler.tabel, handler.pk, recordId);

          const centraleId = await handler.fn(record, traceId);

          await db.markeerGesynchroniseerd(handler.tabel, handler.pk, recordId, centraleId);

          logger.info('Sync worker: record gesynchroniseerd', {
            type: record.record_type, recordId, centraleId, agb,
          });
        } catch (err) {
          logger.error('Sync worker: record sync mislukt', {
            type: record.record_type, recordId, agb, error: err.message,
          });
          await db.markeerSyncFout(handler.tabel, handler.pk, recordId, err.message);
        }
      }
    }
  } catch (err) {
    logger.error('Sync worker: poll fout', { error: err.message });
  } finally {
    running = false;
  }
}

// ── Starten / stoppen ────────────────────────────────────────────────────────
let intervalHandle = null;

function start() {
  if (intervalHandle) return;
  logger.info('Sync worker gestart', {
    pollIntervalMs: POLL_INTERVAL,
    lrUrl: LR_INTERNAL_URL,
    fallbackAgb: FALLBACK_AGB,
  });
  // Eerste poll na 15s (LR en DB moeten klaar zijn)
  setTimeout(() => {
    pollOnce();
    intervalHandle = setInterval(pollOnce, POLL_INTERVAL);
  }, 15_000);
}

function stop() {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
    logger.info('Sync worker gestopt');
  }
}

module.exports = { start, stop, SYNC_HANDLER, eigenId, centraalId };
