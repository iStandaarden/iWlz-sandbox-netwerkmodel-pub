// db/index.js — PostgreSQL connection pool
const { Pool } = require('pg');
const pg = require('pg');
const logger = require('../logger');

// RS050: DATE kolommen als string retourneren (LDT_Datum = local-date, geen timezone-conversie)
// Zonder deze parser maakt pg er een JS Date object van, waardoor timezone-shift optreedt
// (bijv. 2026-03-19 in DB → 2026-03-18 in response als container in CET draait)
pg.types.setTypeParser(1082, val => val); // OID 1082 = PostgreSQL DATE

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'db_bemiddelingsregister',
  user:     process.env.DB_USER     || 'br_user',
  password: process.env.DB_PASSWORD || 'br_secret',
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('connect', () => {
  logger.debug('Nieuwe DB verbinding geopend');
});

pool.on('error', (err) => {
  logger.error('Onverwachte DB fout', { error: err.message });
});

// Test verbinding bij opstarten
pool.query('SELECT 1').then(() => {
  logger.info('Database verbinding OK', {
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'db_bemiddelingsregister',
  });
}).catch(err => {
  logger.error('Database verbinding mislukt', { error: err.message });
});

module.exports = pool;
