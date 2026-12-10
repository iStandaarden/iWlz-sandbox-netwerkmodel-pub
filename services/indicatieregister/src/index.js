// index.js — Express + GraphQL Yoga opstartpunt
const express     = require('express');
const cors        = require('cors');

const typeDefs         = require('./schema');
const internalTypeDefs = require('./internal-schema');
const resolvers   = require('./resolvers');
const logger      = require('./logger');
const { tracingMiddleware } = require('./tracing');
const { emitInspector } = require('./inspector');
const { extractSourceComponent } = require('./source-component');
const { maakYogaServers } = require('./yoga');

const PORT = parseInt(process.env.PORT || '4001');

const INTERNAL_SECRET = process.env.INTERNAL_SECRET || 'ir_internal_secret_dev';

/**
 * pickResolversForTypeDefs — filtert een resolvers-object zodat alleen
 * type/field-combinaties overblijven die in de meegegeven typeDefs voorkomen.
 * Gebruikt om externalResolvers af te leiden uit het volledige resolvers-object:
 * Mutation-velden, IrTestgeval en interne Query-velden (health, testgevallen)
 * komen niet voor in het spec-conforme schema en moeten dus niet aan de
 * externe Yoga-instance worden meegegeven — createSchema (@graphql-tools makeExecutableSchema) raised anders
 * "defined in resolvers, but not in schema". Scalars in het schema krijgen
 * hun volledige resolver-implementatie mee.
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

/**
/**
 * actorFromRequest — leest actor uitsluitend uit de 'claims' header
 * die de PEP samenstelt (Fase 4+).
 *
 * De Authorization header wordt niet meer geaccepteerd als auth-bron.
 * Alle requests moeten via de PEP lopen — directe aanroepen zonder
 * geldige claims-header worden afgewezen.
 */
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

/**
 * actorFromInternalRequest — voor developer-portaal intern endpoint
 * Beveiligd met X-Internal-Secret header + Docker-netwerk isolatie.
 * Krijgt rol CIZ zodat de testgevallen-query alle indicaties ziet.
 */
function actorFromInternalRequest(req) {
  const secret = req.headers['x-internal-secret'];
  if (!secret || secret !== INTERNAL_SECRET) return null;
  return {
    sub:         'internal',
    rol:         'CIZ',
    partij_id:   null,
    uzovi:       null,
    agb_code:    null,
    name:        'Intern (developer-portaal)',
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
  // deel van de PIP-keten kan tonen (symmetrisch met BR/LR).
  const sourceComponent = extractSourceComponent(req);

  // mTLS client identiteit (uit Nginx headers)
  const mtlsClientDn = req.headers['x-ssl-client-dn'] || null;
  const mtlsClientCn = req.headers['x-ssl-client-cn'] || null;

  if (actor) {
    logger.debug('Verzoek ontvangen', {
      actor: actor.sub,
      rol: actor.rol,
      mtlsClientCn,
    });
  }

  // Inspector: IR ontvangt raadpleging van PEP (CIZ, ZK of ZA)
  emitInspector({
    traceId,
    component: 'ir',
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
  // Health endpoint — voor Docker healthcheck
  // ============================================================
  app.get('/health', (req, res) => {
    res.json({ status: 'OK', service: 'indicatieregister', tijdstip: new Date().toISOString() });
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
  // GraphQL endpoint met authenticatie context
  // ============================================================

  // ============================================================
  // Intern GraphQL endpoint — uitsluitend voor developer-portaal
  // Fase 4 guard geldt NIET — beveiligd via X-Internal-Secret + Docker netwerk
  // ============================================================
  app.use('/internal/graphql', (req, res, next) => {
    const actor = actorFromInternalRequest(req);
    if (!actor) {
      logger.warn('IR intern: ongeldige of ontbrekende X-Internal-Secret', {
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

  // Fase 4 guard: weiger direct verkeer zonder PEP-claims header met HTTP 401.
  // Alle legitieme aanroepen lopen via de PEP, die altijd een geldige claims
  // header meegeeft. Directe aanroepen op het register worden hiermee geblokkeerd
  // ongeacht welke Authorization header wordt meegestuurd.
  app.use('/graphql', (req, res, next) => {
    const claimsRaw = req.headers['claims'];
    let valid = false;
    if (claimsRaw) {
      try { valid = !!JSON.parse(claimsRaw)?.rol; } catch (_) {}
    }
    if (!valid) {
      logger.warn('IR: directe aanroep zonder geldige claims header geblokkeerd', {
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
    logger.info(`Indicatieregister gestart`, {
      port: PORT,
      graphql: `http://0.0.0.0:${PORT}/graphql`,
      health: `http://0.0.0.0:${PORT}/health`,
      omgeving: process.env.NODE_ENV || 'development',
    });
  });
}

start().catch(err => {
  logger.error('Opstarten mislukt', { error: err.message, stack: err.stack });
  process.exit(1);
});
