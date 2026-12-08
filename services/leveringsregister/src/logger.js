// logger.js — Winston logger (identiek in IR/BR/LR)
// Elke logregel krijgt de servicenaam mee (uit package.json, dat de
// Dockerfile meekopieert), zodat logs van de registers uit elkaar te houden zijn.
const winston = require('winston');
const { name: service } = require('../package.json');

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  defaultMeta: { service },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

module.exports = logger;
