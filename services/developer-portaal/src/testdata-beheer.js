'use strict';
// ═══════════════════════════════════════════════════════════════════
// testdata-beheer.js — testdata laden / leegmaken vanuit het portaal
// ───────────────────────────────────────────────────────────────────
// Doet hetzelfde als scripts/seed-testdata.sh, maar vanuit de knop op
// "Aan de slag". Leest dezelfde SQL-bestanden (seed/testdata, in de
// container gemount op TESTDATA_DIR) en voert ze per database uit in
// één transactie:
//   • basisset   — 7 cliënten in IR, BR, LR en ZA-portaal;
//   • casuïstiek — 18 cliënten / 30 casussen in IR, BR en LR
//                  (gegenereerd uit src/fixtures, zie casuistiek-seed.js).
//
// Sandbox-beheer, geen iWlz-koppelvlak: de data gaat rechtstreeks in de
// databases, zonder PEP en zonder notificaties. Leegmaken verwijdert
// alleen rijen van de testcliënten (op BSN), nooit andere data.
// ═══════════════════════════════════════════════════════════════════

const fs = require('fs');
const path = require('path');

const TESTDATA_DIR = process.env.TESTDATA_DIR || '/app/seed';

// Volgorde: bronregisters eerst, dan de portaal-databases (als het script).
const DATABASES = [
  { naam: 'indicatieregister',    label: 'Indicatieregister',     env: 'IR', db: 'db_indicatieregister',    gebruiker: 'ir_user', wachtwoord: 'ir_secret' },
  { naam: 'bemiddelingsregister', label: 'Bemiddelingsregister',  env: 'BR', db: 'db_bemiddelingsregister', gebruiker: 'br_user', wachtwoord: 'br_secret' },
  { naam: 'leveringsregister',    label: 'Leveringsregister',     env: 'LR', db: 'db_leveringsregister',    gebruiker: 'lr_user', wachtwoord: 'lr_secret' },
  { naam: 'zorgaanbieder',        label: 'Zorgaanbieder-portaal', env: 'ZA', db: 'db_zorgaanbieder',        gebruiker: 'za_user', wachtwoord: 'za_secret' },
];

// Tellingen voor de status op de pagina: totaal aantal cliënten plus de
// hoofdentiteit van elk register. De portaal-databases tellen niet mee.
const TELLINGEN = {
  indicatieregister:    { tabel: 'wlz_indicatie', label: 'indicaties' },
  bemiddelingsregister: { tabel: 'bemiddeling',   label: 'bemiddelingen' },
  leveringsregister:    { tabel: 'levering',      label: 'leveringen' },
};

// BSN's van de casuïstiek (dezelfde bron als casuistiek-seed.js).
function casusBsns() {
  return require('./fixtures').registry.CLIENTEN.map(c => c.bsn);
}

function verbindingVoor(d, env = process.env) {
  return {
    host:     env[`DB_${d.env}_HOST`] || `db-${d.naam}`,
    port:     Number(env[`DB_${d.env}_PORT`] || 5432),
    database: d.db,
    user:     env[`DB_${d.env}_USER`] || d.gebruiker,
    password: env[`DB_${d.env}_PASSWORD`] || d.wachtwoord,
  };
}

// Bestanden per database: eerst beide resets, dan (bij laden) beide seeds.
function bestandenVoor(naam, modus, dir = TESTDATA_DIR) {
  const sets = [dir];
  if (fs.existsSync(path.join(dir, 'casuistiek', `${naam}.reset.sql`))) sets.push(path.join(dir, 'casuistiek'));
  const lijst = sets.map(s => path.join(s, `${naam}.reset.sql`));
  if (modus === 'laden') lijst.push(...sets.map(s => path.join(s, `${naam}.seed.sql`)));
  return lijst;
}

// Einddatum van de historische cliënt (basisset, cliënt 6): de laatste dag
// van de maand vóór het laadmoment. Een vaste datum valt na verloop van tijd
// buiten de inzagetermijn van de zorgaanbieder (BRA0002, BRA0004, BRA0005).
function seedEinddatum(moment) {
  const d = new Date(moment);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0)).toISOString().slice(0, 10);
}

// psql-variabelen :'seed_moment' en :'seed_einddatum' (zie seed-testdata.sh)
// als letterlijke waarde.
function vulSeedVariabelen(sql, moment) {
  return sql.replace(/:'seed_moment'/g, `'${moment}'`)
    .replace(/:'seed_einddatum'/g, `'${seedEinddatum(moment)}'`);
}

function seedMomentNu(nu = new Date()) {
  return nu.toISOString().replace(/\.\d{3}Z$/, '.000Z');
}

function maakBeheer({ Client = require('pg').Client, dir = TESTDATA_DIR, env = process.env } = {}) {
  let bezig = false;

  async function metClient(d, fn) {
    const c = new Client({ ...verbindingVoor(d, env), connectionTimeoutMillis: 5000 });
    await c.connect();
    try { return await fn(c); } finally { await c.end().catch(() => {}); }
  }

  // modus: 'laden' (reset + seed) of 'leegmaken' (alleen reset).
  async function voerUit(modus) {
    if (bezig) { const e = new Error('Er loopt al een laad- of leegmaakactie.'); e.status = 409; throw e; }
    bezig = true;
    const moment = seedMomentNu();
    const resultaten = [];
    try {
      for (const d of DATABASES) {
        const sql = bestandenVoor(d.naam, modus, dir)
          .map(f => fs.readFileSync(f, 'utf8')).join('\n');
        try {
          await metClient(d, async c => {
            await c.query('BEGIN');
            try {
              await c.query(vulSeedVariabelen(sql, moment));
              await c.query('COMMIT');
            } catch (err) {
              await c.query('ROLLBACK').catch(() => {});
              throw err;
            }
          });
          resultaten.push({ database: d.naam, label: d.label, ok: true });
        } catch (err) {
          resultaten.push({ database: d.naam, label: d.label, ok: false, fout: err.message });
          break;   // als het script: stoppen bij de eerste fout
        }
      }
    } finally {
      bezig = false;
    }
    return { modus, ok: resultaten.length === DATABASES.length && resultaten.every(r => r.ok), resultaten };
  }

  async function status() {
    const registers = [];
    for (const d of DATABASES.filter(x => TELLINGEN[x.naam])) {
      const t = TELLINGEN[d.naam];
      try {
        const r = await metClient(d, c => c.query(
          `SELECT (SELECT count(*) FROM client)::int AS clienten, (SELECT count(*) FROM ${t.tabel})::int AS aantal`));
        registers.push({ database: d.naam, label: d.label, clienten: r.rows[0].clienten,
          aantal: r.rows[0].aantal, eenheid: t.label });
      } catch (err) {
        registers.push({ database: d.naam, label: d.label, fout: err.message });
      }
    }
    return { registers, bezig };
  }

  // Staat de casuïstiek in IR, BR en LR? De ketentest-reis en de losse
  // situaties raadplegen sinds "echte registers leidend" de echte registers;
  // zonder casuïstiek geven alle raadplegingen 0 resultaten.
  async function casuistiekGeladen() {
    const bsns = casusBsns();
    const ontbreekt = [];
    for (const d of DATABASES.filter(x => TELLINGEN[x.naam])) {
      try {
        const r = await metClient(d, c => c.query(
          'SELECT count(*)::int AS clienten FROM client WHERE bsn = ANY($1)', [bsns]));
        if (!(r.rows[0].clienten > 0)) ontbreekt.push(d.label);
      } catch (err) {
        ontbreekt.push(`${d.label} (${err.message})`);
      }
    }
    return { geladen: ontbreekt.length === 0, ontbreekt };
  }

  return { laden: () => voerUit('laden'), leegmaken: () => voerUit('leegmaken'), status, casuistiekGeladen };
}

module.exports = { maakBeheer, _internal: { DATABASES, casusBsns, bestandenVoor, vulSeedVariabelen, seedEinddatum, seedMomentNu, verbindingVoor } };
