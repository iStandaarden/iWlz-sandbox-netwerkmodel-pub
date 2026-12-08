'use strict';
const { Pool, types } = require('pg');
const logger = require('../logger');

// RS050: DATE kolommen als string retourneren (LDT_Datum = local-date, geen timezone-conversie)
types.setTypeParser(1082, val => val); // OID 1082 = PostgreSQL DATE → 'YYYY-MM-DD'

const pool = new Pool({
  host:     process.env.DB_HOST     || 'db-leveringsregister',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'db_leveringsregister',
  user:     process.env.DB_USER     || 'lr_user',
  password: process.env.DB_PASSWORD || 'lr_secret',
  max:      20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  logger.error('Onverwachte PG pool fout', { error: err.message });
});

// Test verbinding bij opstarten (zoals bemiddelingsregister/src/db/index.js)
pool.query('SELECT 1').then(() => {
  logger.info('Database verbinding OK', {
    host: process.env.DB_HOST || 'db-leveringsregister',
    database: process.env.DB_NAME || 'db_leveringsregister',
  });
}).catch(err => {
  logger.error('Database verbinding mislukt', { error: err.message });
});

module.exports = pool;
