// iWlz Zorgaanbieder Portaal — BFF voor zorgaanbieder-medewerkers
const express = require('express');
const path    = require('path');
const logger  = require('./logger');
const { tracingMiddleware } = require('./tracing');

const app  = express();
const PORT = parseInt(process.env.PORT || '3002');

app.use(express.json());
// Express 5 laat req.body undefined zonder (JSON-)body; {} houdt het Express 4-gedrag vast.
app.use((req, _res, next) => { req.body ??= {}; next(); });

// RFC0022a §3.1.2 — X-B3-TraceId en X-B3-SpanId extraheren of genereren
app.use(tracingMiddleware);

app.use(express.static(path.join(__dirname, '../public')));

const apiRouter          = require('./routes/api');
const notificatiesRouter = require('./routes/notificaties');

app.use('/api',              apiRouter);
app.use('/api/notificaties', notificatiesRouter);

app.get('/health', (req, res) =>
  res.json({ status: 'ok', service: 'zorgaanbieder-portaal', timestamp: new Date().toISOString() })
);

app.get('/{*splat}', (req, res) =>
  res.sendFile(path.join(__dirname, '../public/index.html'))
);

app.listen(PORT, '0.0.0.0', (err) => {
  if (err) throw err; // Express 5: listen-fout (bv. poort bezet) komt hier i.p.v. als exceptie
  logger.info('Zorgaanbieder Portaal gestart', {
    port: PORT,
    ui:   `http://0.0.0.0:${PORT}`,
    api:  `http://0.0.0.0:${PORT}/api`,
  });

  // Start notificatie-worker (Fase 7c) — los van de web server zodat een worker-crash
  // de server niet neert
  try {
    const worker = require('./workers/notificatieWorker');
    worker.start();
  } catch (err) {
    logger.error('Notificatie-worker kon niet starten', { error: err.message });
  }

  // Start sync-worker (Fase 4) — synchroniseert za_* tabellen naar Leveringsregister
  // LRB0002: ZA is bronhouder LR, intern mechanisme (Regel 4)
  try {
    const syncWorker = require('./workers/syncWorker');
    syncWorker.start();
  } catch (err) {
    logger.error('Sync-worker kon niet starten', { error: err.message });
  }
});
