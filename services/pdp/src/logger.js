'use strict';
const winston = require('winston');

module.exports = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(({ timestamp, level, message, ...meta }) =>
      `${timestamp} [${level.toUpperCase()}] [pdp] ${message}${
        Object.keys(meta).length ? ' ' + JSON.stringify(meta) : ''
      }`
    )
  ),
  transports: [new winston.transports.Console()],
});
