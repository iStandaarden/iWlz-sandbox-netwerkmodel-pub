const { Pool, types } = require('pg');
const logger   = require('../logger');

// ── RS050 + GraphQL LocalDate compliance ────────────────────────────────────
// PostgreSQL DATE (OID 1082) moet als 'YYYY-MM-DD' string worden geretourneerd,
// niet als JavaScript Date object. Zonder deze override converteert node-postgres
// DATE naar een JS Date in de lokale tijdzone, waardoor JSON-serialisatie een
// UTC timestamp oplevert die één dag kan afwijken (bijv. '2026-03-24' → 
// '2026-03-23T23:00:00.000Z' in CET → frontend toont 23 i.p.v. 24).
// Ref: informatiemodel.istandaarden.nl RS050, scalars.graphql.org/andimarek/local-date
types.setTypeParser(1082, val => val);   // DATE  → 'YYYY-MM-DD'

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'db_zorgaanbieder',
  user:     process.env.DB_USER     || 'za_user',
  password: process.env.DB_PASSWORD || 'za_secret',
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', err => logger.error('DB fout', { error: err.message }));

pool.query('SELECT 1').then(() => {
  logger.info('Database verbinding OK', {
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'db_zorgaanbieder',
  });
}).catch(err => logger.error('Database verbinding mislukt', { error: err.message }));

module.exports = pool;
