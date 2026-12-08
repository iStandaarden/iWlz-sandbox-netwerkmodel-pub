// db/index.js — PostgreSQL connection pool
const { Pool } = require('pg');
const pg = require('pg');
const logger = require('../logger');

// RS050: DATE kolommen als string retourneren (LDT_Datum = local-date, geen timezone-conversie)
pg.types.setTypeParser(1082, val => val); // OID 1082 = PostgreSQL DATE

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'db_indicatieregister',
  user:     process.env.DB_USER     || 'ir_user',
  password: process.env.DB_PASSWORD || 'ir_secret',
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  logger.error('Onverwachte PostgreSQL fout', { error: err.message });
});

// Verbinding testen bij opstart
pool.connect()
  .then(client => {
    logger.info('PostgreSQL verbinding OK', { database: process.env.DB_NAME });
    client.release();
  })
  .catch(err => {
    logger.error('PostgreSQL verbinding mislukt', { error: err.message });
  });

module.exports = pool;
