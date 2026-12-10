// index.js — Express + GraphQL Yoga opstartpunt Leveringsregister
// Conform architectuurregels:
//   - Cross-partij: /graphql met PEP claims-header guard
//   - Intern: /internal/graphql met X-Internal-Secret + X-Agb-Code
//   - LRB0002: aanbieder is bronhouder
//
// Geraadpleegde bronnen:
//   - bemiddelingsregister/src/index.js (referentie-architectuur)
//   - Overdracht-document (architectuurregels)
'use strict';

const express     = require('express');
const cors        = require('cors');

const typeDefs         = require('./schema');
const internalTypeDefs = require('./internal-schema');
const resolvers   = require('./resolvers');
const logger      = require('./logger');
const { tracingMiddleware } = require('./tracing');
const { emitInspector }     = require('./inspector');
const { extractSourceComponent } = require('./source-component');
const { maakYogaServers } = require('./yoga');

const PORT = parseInt(process.env.PORT || '3006');

/**
 * pickResolversForTypeDefs — filtert een resolvers-object zodat alleen
 * type/field-combinaties overblijven die in de meegegeven typeDefs voorkomen.
 * Gebruikt om externalResolvers af te leiden uit het volledige resolvers-object:
 * Mutation-velden, Lr*Testgeval-types en interne Query-velden (health,
 * testgevallen, leveringperiodeTestgevallen, ...) komen niet voor in het
 * spec-conforme schema en moeten dus niet aan de externe Yoga-instance worden
 * meegegeven — createSchema (@graphql-tools makeExecutableSchema) raised anders "defined in resolvers,
 * but not in schema". Scalars in het schema krijgen hun volledige
 * resolver-implementatie mee.
 */
function pickResolversForTypeDefs(allResolvers, typeDefsDoc) {
  const allowedTypes = new Map();
  for (const def of typeDefsDoc.definitions) {
    if (def.kind === 'ObjectTypeDefinition' || def.kind === 'ObjectTypeExtension') {
      const name = def.name.value;
      if (!allowedTypes.has(name)) allowedTypes.set(name, new Set());
      for (const f of (def.fields || [])) allowedTypes.get(name).add(f.name.value);
    } else if (def.kind === 'ScalarTypeDefinition') {
      allowedTypes.set(def.name.value, null);
    }
  }
  const out = {};
  for (const [typeName, typeResolvers] of Object.entries(allResolvers)) {
    if (!allowedTypes.has(typeName)) continue;
    const allowedFields = allowedTypes.get(typeName);
    if (allowedFields === null) {
      out[typeName] = typeResolvers;
      continue;
    }
    const filtered = {};
    for (const fname of Object.keys(typeResolvers)) {
      if (allowedFields.has(fname)) filtered[fname] = typeResolvers[fname];
    }
    if (Object.keys(filtered).length > 0) out[typeName] = filtered;
  }
  return out;
}

// ============================================================
// Actor from PEP claims header (cross-partij)
// ============================================================
async function actorFromRequest(req) {
  const claimsRaw = req.headers['claims'];
  if (claimsRaw) {
    try {
      const claims = JSON.parse(claimsRaw);
      if (claims.rol) {
        return {
          sub:       claims.sub      || null,
          rol:       claims.rol,
          partij_id: claims.sub      || null,
          uzovi:     claims.uzovi    || null,
          agb_code:  claims.agb_code || null,
          name:      claims.uzovi || claims.agb_code || claims.sub || 'PEP-actor',
        };
      }
    } catch (e) { /* ongeldige claims header */ }
  }
  return null;
}

// ============================================================
// Actor from internal request (ZA-bronhouder via /internal/graphql)
// LRB0002: aanbieder is bronhouder — X-Agb-Code header
// ============================================================
const INTERNAL_SECRET = process.env.INTERNAL_SECRET || 'lr_internal_secret_dev';

function actorFromInternalRequest(req) {
  const secret = req.headers['x-internal-secret'];
  if (!secret || secret !== INTERNAL_SECRET) return null;
  const agbCode = req.headers['x-agb-code'] || null;
  return {
    sub:         agbCode ? `agb:${agbCode}` : 'internal',
    rol:         'ZORGAANBIEDER',
    partij_id:   agbCode ? `agb:${agbCode}` : null,
    uzovi:       null,
    agb_code:    agbCode,
    name:        `ZA ${agbCode} (intern)`,
    is_internal: true,
  };
}

/**
 * internalContext — GraphQL-context voor /internal/graphql.
 * req._internalActor is gezet door de X-Internal-Secret-guard in start().
 */
async function internalContext({ req }) {
  return {
    actor: req._internalActor,
    mtlsClientDn: null,
    mtlsClientCn: null,
    ipAdres: req.headers['x-real-ip'] || req.ip,
  };
}

/**
 * externalContext — GraphQL-context voor /graphql (PEP-ingang).
 * Yoga geeft bij de Express-adapter de Node-request mee als `req`.
 */
async function externalContext({ req }) {
  const actor = await actorFromRequest(req);
  const traceId = req.trace?.traceId || null;
  // ITEM-0058 Fase E — bij PIP-call draagt PEP X-Source-Component over;
  // tag het query_ontvangen-event zodat de Live Inspector deze leg als
  // deel van de PIP-keten kan tonen (symmetrisch met BR/IR).
  const sourceComponent = extractSourceComponent(req);

  const mtlsClientDn = req.headers['x-ssl-client-dn'] || null;
  const mtlsClientCn = req.headers['x-ssl-client-cn'] || null;

  if (actor) {
    logger.debug('Verzoek ontvangen', {
      actor: actor.sub,
      rol:   actor.rol,
      uzovi: actor.uzovi,
      agb:   actor.agb_code,
      mtlsClientCn,
    });
  }

  // Inspector: LR ontvangt raadpleging van PEP
  emitInspector({
    traceId,
    component: 'lr',
    fase:      'response',
    type:      'raadpleging',
    stap:      'query_ontvangen',
    data: {
      operatie:        req.body?.operationName || null,
      rol:             actor?.rol              || null,
      uzovi:           actor?.uzovi            || null,
      agb_code:        actor?.agb_code         || null,
      request_headers: req.headers,
      request_body:    req.body,
      ...(sourceComponent ? { sourceComponent } : {}),
    },
  });

  return {
    actor,
    traceId,
    mtlsClientDn,
    mtlsClientCn,
    ipAdres: req.headers['x-real-ip'] || req.ip,
  };
}

async function start() {
  const app = express();

  app.use(cors());
  app.use(express.json());
  // Express 5 laat req.body undefined zonder (JSON-)body; {} houdt het Express 4-gedrag vast.
  app.use((req, _res, next) => { req.body ??= {}; next(); });

  // RFC0022a §3.1.2 — X-B3-TraceId en X-B3-SpanId extraheren of genereren
  app.use(tracingMiddleware);

  // ============================================================
  // Health endpoint — Docker healthcheck
  // ============================================================
  app.get('/health', (req, res) => {
    res.json({
      status:    'OK',
      service:   'leveringsregister',
      tijdstip:  new Date().toISOString(),
    });
  });

  // ============================================================
  // GraphQL Yoga — twee onafhankelijke instances per ITEM-0045 AC9
  // externalYoga: alleen spec-conform schema (typeDefs) — voor /graphql (PEP-ingang)
  // internalYoga: spec + sandbox-extensies (typeDefs + internalTypeDefs) — voor /internal/graphql
  // Resolvers worden voor de externe instance gefilterd op velden/types die in
  // het spec-schema voorkomen; mutations en sandbox-types blijven uitsluitend
  // op het interne endpoint beschikbaar. Servergedrag: zie ./yoga.js
  // ============================================================
  const externalResolvers = pickResolversForTypeDefs(resolvers, typeDefs);
  const { externalYoga, internalYoga } = maakYogaServers({
    typeDefs,
    internalTypeDefs,
    externalResolvers,
    resolvers,
    externalContext,
    internalContext,
    logger,
  });

  // ============================================================
  // Intern reset endpoint — DEV/TEST ONLY
  // Truncate alle LR tabellen (volgorde: kind naar ouder)
  // ============================================================
  app.post('/internal/reset', async (req, res) => {
    const secret = req.headers['x-internal-secret'];
    if (secret !== INTERNAL_SECRET) {
      return res.status(401).json({ error: 'Ongeldige X-Internal-Secret' });
    }
    try {
      const pool = require('./db/index');
      await pool.query(`
        TRUNCATE TABLE
          verzoekaanbieder,
          verzoek,
          afstel,
          uitstelperiode,
          behandelingperiode,
          leveringperiode,
          notificaties_log,
          audit_log,
          levering,
          client
        CASCADE
      `);
      const telRes = await pool.query(
        `SELECT 'client' AS t, COUNT(*) FROM client
         UNION ALL SELECT 'levering', COUNT(*) FROM levering
         UNION ALL SELECT 'leveringperiode', COUNT(*) FROM leveringperiode
         UNION ALL SELECT 'uitstelperiode', COUNT(*) FROM uitstelperiode
         UNION ALL SELECT 'afstel', COUNT(*) FROM afstel
         UNION ALL SELECT 'verzoek', COUNT(*) FROM verzoek
         UNION ALL SELECT 'verzoekaanbieder', COUNT(*) FROM verzoekaanbieder`
      );
      logger.info('LR intern: alle tabellen geleegd via /internal/reset');
      res.json({ success: true, tellingen: telRes.rows });
    } catch (err) {
      logger.error('LR intern reset mislukt', { error: err.message });
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ============================================================
  // Intern GraphQL endpoint — uitsluitend voor bronhouder (ZA eigen LR)
  // Beveiligd via X-Internal-Secret + X-Agb-Code + Docker netwerk
  // ============================================================
  app.use('/internal/graphql', (req, res, next) => {
    const actor = actorFromInternalRequest(req);
    if (!actor) {
      logger.warn('LR intern: ongeldige of ontbrekende X-Internal-Secret', {
        ip: req.headers['x-real-ip'] || req.ip,
      });
      return res.status(401).json({
        errors: [{ message: 'Intern endpoint vereist geldige X-Internal-Secret header' }],
      });
    }
    req._internalActor = actor;
    next();
  });

  app.use(internalYoga.graphqlEndpoint, internalYoga);

  // ============================================================
  // GraphQL endpoint met authenticatie context
  // PEP-guard: weiger direct verkeer zonder claims header
  // ============================================================
  app.use('/graphql', (req, res, next) => {
    const claimsRaw = req.headers['claims'];
    let valid = false;
    if (claimsRaw) {
      try { valid = !!JSON.parse(claimsRaw)?.rol; } catch (_) {}
    }
    if (!valid) {
      logger.warn('LR: directe aanroep zonder geldige claims header geblokkeerd', {
        ip: req.headers['x-real-ip'] || req.ip,
        heeftAuth: !!req.headers['authorization'],
      });
      return res.status(401).json({
        errors: [{ message: 'Authenticatie vereist — aanroep moet via PEP lopen' }],
      });
    }
    next();
  });

  app.use(externalYoga.graphqlEndpoint, externalYoga);

  // ============================================================
  // Server starten
  // ============================================================
  app.listen(PORT, '0.0.0.0', (err) => {
    if (err) throw err; // Express 5: listen-fout (bv. poort bezet) komt hier i.p.v. als exceptie
    logger.info('Leveringsregister gestart', {
      port:      PORT,
      graphql:   `http://0.0.0.0:${PORT}/graphql`,
      internal:  `http://0.0.0.0:${PORT}/internal/graphql`,
      health:    `http://0.0.0.0:${PORT}/health`,
      omgeving:  process.env.NODE_ENV || 'development',
    });
  });
}

start().catch(err => {
  logger.error('Opstarten mislukt', { error: err.message, stack: err.stack });
  process.exit(1);
});
