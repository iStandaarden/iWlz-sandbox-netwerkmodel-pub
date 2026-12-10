// adresboek/src/index.js
// iWlz Adresboek REST API — conform RFC0003
// Tijdelijk alternatief voor ZorgAB tot die beschikbaar is voor iWlz

const express    = require('express');
const cors       = require('cors');
const fs         = require('fs');
const path       = require('path');

const { emitInspector }       = require('./inspector');
const { tracingMiddleware }   = require('./tracing');
const { extractSourceComponent } = require('./source-component');
const adminRoutes             = require('./admin');


const app  = express();
const PORT = parseInt(process.env.PORT || '4000');

// traceId en spanId worden gezet door tracingMiddleware (RFC0022a §3.1.2).
// flowType is inspector-specifiek en wordt hier lokaal uitgelezen.
function traceFromReq(req) {
  return {
    traceId:  req.trace.traceId,
    spanId:   req.trace.spanId,
    flowType: req.headers['x-inspector-flow'] || 'raadpleging',
  };
}

// Voegt sourceComponent toe aan data wanneer X-Source-Component-header
// aanwezig is. Wordt door OPA's helpers.rego-PIP-keten meegegeven zodat de
// Live Inspector de afzender (OPA) kan tonen i.p.v. "?".
function withSourceComponent(data, req) {
  const sc = extractSourceComponent(req);
  if (sc === undefined) return data;
  return { ...data, sourceComponent: sc };
}

// Data bestand (in productie: vervangen door database of ZorgAB-koppeling)
const DATA_FILE = process.env.DATA_FILE ||
  path.join(__dirname, '../data/iwlz_services.json');

const ZA_NOTIFICATIE_URL = process.env.ZA_NOTIFICATIE_URL ||
  'http://zorgaanbieder-portaal:3002/api/notificaties';
const ZA_LR_URL = process.env.ZA_LR_URL ||
  'http://leveringsregister:3006/graphql';
const OMGEVING = process.env.OMGEVING || 'TST';
const AGB_REGEX = /^\d{8}$/;

// ============================================================
// Data laden — bestand opnieuw inlezen bij elke aanroep (demo)
// ============================================================
function loadServices() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw).electronicServices || [];
  } catch (err) {
    console.error('Fout bij laden adresboek data:', err.message);
    return [];
  }
}

// ============================================================
// Dynamische ZA-entry — productie-analoog
//
// In productie registreert elke ZA zich in ZorgAB en is daarna
// adresseerbaar voor alle partijen. In deze simulatie geldt:
// ELKE geldige 8-cijferige AGB-code is automatisch adresseerbaar.
// Geen whitelist — net als in productie.
// ============================================================
function generateZaEntry(agb) {
  return {
    description:      `DEMO OMGEVING - Notificatie-endpoint Zorgaanbieder AGB ${agb}`,
    gegevensdienstId: `${agb}_NOTIFICATIE_${OMGEVING}`,
    weergavenaam:     `DEMO - Notificaties voor ZA ${agb}`,
    authorizationEndpoint: {
      authorizationEndpointuri: 'http://pep:4004/notificatie',
    },
    tokenEndpoint: {
      tokenEndpointuri: 'http://auth-server:4002/token',
    },
    systeemrollen: [
      {
        systeemrolcode:  'NOTIFICATIE_INDICATIE',
        resourceEndpoint: { resourceEndpointuri: ZA_NOTIFICATIE_URL },
      },
      {
        systeemrolcode:  'NOTIFICATIE_BEMIDDELING',
        resourceEndpoint: { resourceEndpointuri: ZA_NOTIFICATIE_URL },
      },
      {
        systeemrolcode:  'NOTIFICATIE_LEVERING',
        resourceEndpoint: { resourceEndpointuri: ZA_NOTIFICATIE_URL },
      },
    ],
  };
}

// ============================================================
// Dynamische ZA Leveringsregister-entry — conform adresboek spec
//
// ZA is bronhouder van het Leveringsregister.
// gegevensdienstId: {AGB}_REGISTER_{OMGEVING}
// systeemrolcode: REGISTER
// authorizationEndpointuri: PEP /lr/graphql (cross-partij)
// resourceEndpointuri: leveringsregister /graphql
// ============================================================
function generateZaRegisterEntry(agb) {
  return {
    description:      `DEMO OMGEVING - Leveringsregister Zorgaanbieder AGB ${agb}`,
    gegevensdienstId: `${agb}_REGISTER_${OMGEVING}`,
    weergavenaam:     `DEMO - Leveringsregister voor ZA ${agb}`,
    authorizationEndpoint: {
      authorizationEndpointuri: 'http://pep:4004/lr/graphql',
    },
    tokenEndpoint: {
      tokenEndpointuri: 'http://auth-server:4002/token',
    },
    systeemrollen: [
      {
        systeemrolcode:  'REGISTER',
        resourceEndpoint: { resourceEndpointuri: ZA_LR_URL },
      },
    ],
  };
}

// Resolve een gegevensdienstId: bestand heeft prioriteit, anders
// dynamisch genereren voor ZA-patronen:
//   {8cijfers}_NOTIFICATIE_{OMGEVING} → notificatie-entry
//   {8cijfers}_REGISTER_{OMGEVING}    → leveringsregister-entry (ZA = bronhouder LR)
function resolveService(gegevensdienstId) {
  const services = loadServices();
  const bestand = services.find(
    s => s.gegevensdienstId.toUpperCase() === gegevensdienstId.toUpperCase()
  );
  if (bestand) return bestand;

  const parts = gegevensdienstId.split('_');
  if (parts.length === 3 && AGB_REGEX.test(parts[0])) {
    if (parts[1] === 'NOTIFICATIE') return generateZaEntry(parts[0]);
    if (parts[1] === 'REGISTER')    return generateZaRegisterEntry(parts[0]);
  }
  return null;
}

app.use(cors());
app.use(express.json());
// Express 5 laat req.body undefined zonder (JSON-)body; {} houdt het Express 4-gedrag vast.
app.use((req, _res, next) => { req.body ??= {}; next(); });

// RFC0022a §3.1.2 — X-B3-TraceId en X-B3-SpanId extraheren of genereren
app.use(tracingMiddleware);

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`, req.query);
  next();
});

// ITEM-0221 — reset-to-seed beheerroute, in aparte module (guard-vriendelijk).
adminRoutes.mount(app);

// ============================================================
// GET /health
// ============================================================
app.get('/health', (req, res) => {
  const services = loadServices();
  res.json({
    status: 'OK',
    service: 'adresboek',
    aantalDienstenInBestand: services.length,
    dynamisch: `Alle {AGB}_NOTIFICATIE_${OMGEVING} en {AGB}_REGISTER_${OMGEVING} lookups worden automatisch opgelost`,
    tijdstip: new Date().toISOString()
  });
});

// ============================================================
// GET /services
// Geeft alle geregistreerde elektronische diensten terug
//
// Query parameters (alle optioneel, combineerbaar):
//   organisatieId   — bijv. CIZ, 3311, 12345678
//   functionaliteit — REGISTER | NOTIFICATIE | MELDING
//   omgeving        — TST | ACC | PRD
//   systeemrolcode  — REGISTER | NOTIFICATIE_INDICATIE | NOTIFICATIE_BEMIDDELING | NOTIFICATIE_LEVERING | MELDING
// ============================================================
app.get('/services', (req, res) => {
  const trace = traceFromReq(req);
  let services = loadServices();
  const { organisatieId, functionaliteit, omgeving, systeemrolcode } = req.query;

  emitInspector({
    traceId: trace.traceId, spanId: trace.spanId,
    component: 'adres', fase: 'request', type: trace.flowType, stap: 'ontvangen',
    data: withSourceComponent({ endpoint: '/services', organisatieId, functionaliteit, omgeving, systeemrolcode, request_headers: req.headers }, req),
  });

  // Filter op onderdelen van gegevensdienstId (formaat: ORGID_FUNC_ENV)
  if (organisatieId || functionaliteit || omgeving) {
    services = services.filter(s => {
      const parts = s.gegevensdienstId.split('_');
      // gegevensdienstId kan meerdere _ bevatten (bijv. NOTIFICATIE_INDICATIE)
      // Conventie: eerste deel = organisatieId, laatste = omgeving, middelste = functionaliteit
      const orgId  = parts[0];
      const env    = parts[parts.length - 1];
      const func   = parts.slice(1, parts.length - 1).join('_');

      if (organisatieId && orgId.toUpperCase() !== organisatieId.toUpperCase()) return false;
      if (functionaliteit && func.toUpperCase() !== functionaliteit.toUpperCase()) return false;
      if (omgeving && env.toUpperCase() !== omgeving.toUpperCase()) return false;
      return true;
    });
  }

  // Filter op systeemrolcode binnen de systeemrollen van een dienst
  if (systeemrolcode) {
    services = services.filter(s =>
      s.systeemrollen?.some(r =>
        r.systeemrolcode.toUpperCase() === systeemrolcode.toUpperCase()
      )
    );
  }

  res.json({
    _totaal: services.length,
    electronicServices: services
  });
  emitInspector({
    traceId: trace.traceId, spanId: trace.spanId,
    component: 'adres', fase: 'response', type: trace.flowType, stap: 'lijst_gevonden',
    data: withSourceComponent({ aantalResultaten: services.length, organisatieId, functionaliteit, omgeving,
            response_body: { _totaal: services.length, electronicServices: services } }, req),
  });
});

// ============================================================
// GET /services/:gegevensdienstId
// Geeft één specifieke dienst terug op basis van gegevensdienstId
// ============================================================
app.get('/services/:gegevensdienstId', (req, res) => {
  const trace = traceFromReq(req);
  const { gegevensdienstId } = req.params;

  emitInspector({
    traceId: trace.traceId, spanId: trace.spanId,
    component: 'adres', fase: 'request', type: trace.flowType, stap: 'ontvangen',
    data: withSourceComponent({ endpoint: '/services/:id', gegevensdienstId, request_headers: req.headers }, req),
  });

  const dienst = resolveService(gegevensdienstId);
  if (!dienst) {
    const errorBody = {
      error: 'DIENST_NIET_GEVONDEN',
      message: `Geen dienst gevonden met gegevensdienstId: ${gegevensdienstId}`,
      hint: 'ZA-entries worden automatisch gegenereerd voor patroon {8cijfers}_NOTIFICATIE_{OMGEVING} en {8cijfers}_REGISTER_{OMGEVING}',
    };
    emitInspector({
      traceId: trace.traceId, spanId: trace.spanId,
      component: 'adres', fase: 'error', type: trace.flowType, stap: 'niet_gevonden',
      data: withSourceComponent({ gegevensdienstId, foutcode: 'DIENST_NIET_GEVONDEN', response_body: errorBody }, req),
    });
    return res.status(404).json(errorBody);
  }
  emitInspector({
    traceId: trace.traceId, spanId: trace.spanId,
    component: 'adres', fase: 'response', type: trace.flowType, stap: 'dienst_gevonden',
    data: withSourceComponent({
      gegevensdienstId: dienst.gegevensdienstId,
      weergavenaam:     dienst.weergavenaam,
      aantalRollen:     dienst.systeemrollen?.length,
      response_body:    dienst,
    }, req),
  });
  res.json(dienst);
});

// ============================================================
// GET /services/:gegevensdienstId/endpoint/:systeemrolcode
// Hulpendpoint: geeft direct het resourceEndpointuri terug voor
// een specifieke systeemrolcode — handig voor applicaties die
// snel het juiste adres willen opzoeken
// ============================================================
app.get('/services/:gegevensdienstId/endpoint/:systeemrolcode', (req, res) => {
  const trace = traceFromReq(req);
  const { gegevensdienstId, systeemrolcode } = req.params;

  emitInspector({
    traceId: trace.traceId, spanId: trace.spanId,
    component: 'adres', fase: 'request', type: trace.flowType, stap: 'ontvangen',
    data: withSourceComponent({ endpoint: '/services/:id/endpoint/:rol', gegevensdienstId, systeemrolcode, request_headers: req.headers }, req),
  });

  const dienst = resolveService(gegevensdienstId);
  if (!dienst) {
    const errorBody = {
      error: 'DIENST_NIET_GEVONDEN',
      message: `Geen dienst gevonden met gegevensdienstId: ${gegevensdienstId}`,
    };
    emitInspector({
      traceId: trace.traceId, spanId: trace.spanId,
      component: 'adres', fase: 'error', type: trace.flowType, stap: 'niet_gevonden',
      data: withSourceComponent({ gegevensdienstId, systeemrolcode, foutcode: 'DIENST_NIET_GEVONDEN', response_body: errorBody }, req),
    });
    return res.status(404).json(errorBody);
  }

  const rol = dienst.systeemrollen?.find(
    r => r.systeemrolcode.toUpperCase() === systeemrolcode.toUpperCase()
  );

  if (!rol) {
    const errorBody = {
      error: 'SYSTEEMROL_NIET_GEVONDEN',
      message: `Systeemrolcode ${systeemrolcode} niet gevonden in dienst ${gegevensdienstId}`,
      beschikbareRollen: dienst.systeemrollen?.map(r => r.systeemrolcode),
    };
    emitInspector({
      traceId: trace.traceId, spanId: trace.spanId,
      component: 'adres', fase: 'error', type: trace.flowType, stap: 'rol_niet_gevonden',
      data: withSourceComponent({
        gegevensdienstId, systeemrolcode,
        foutcode: 'SYSTEEMROL_NIET_GEVONDEN',
        beschikbareRollen: dienst.systeemrollen?.map(r => r.systeemrolcode),
        response_body: errorBody,
      }, req),
    });
    return res.status(404).json(errorBody);
  }

  const result = {
    gegevensdienstId:        dienst.gegevensdienstId,
    systeemrolcode:          rol.systeemrolcode,
    resourceEndpointuri:     rol.resourceEndpoint.resourceEndpointuri,
    authorizationEndpointuri: dienst.authorizationEndpoint.authorizationEndpointuri,
    tokenEndpointuri:        dienst.tokenEndpoint.tokenEndpointuri
  };

  emitInspector({
    traceId: trace.traceId, spanId: trace.spanId,
    component: 'adres', fase: 'response', type: trace.flowType, stap: 'endpoint_gevonden',
    data: withSourceComponent({
      gegevensdienstId:         result.gegevensdienstId,
      systeemrolcode:           result.systeemrolcode,
      resourceEndpointuri:      result.resourceEndpointuri,
      authorizationEndpointuri: result.authorizationEndpointuri,
      tokenEndpointuri:         result.tokenEndpointuri,
      response_headers:         res.getHeaders(),
      response_body:            result,
    }, req),
  });

  res.json(result);
});

// ============================================================
// POST /services (beheer — alleen intern netwerk)
// Voegt een nieuwe dienst toe aan de lijst
// In productie: vervangen door ZorgAB-beheerinterface
// ============================================================
app.post('/services', (req, res) => {
  const { gegevensdienstId, description, weergavenaam,
          authorizationEndpoint, tokenEndpoint, systeemrollen } = req.body;

  if (!gegevensdienstId || !authorizationEndpoint || !tokenEndpoint || !systeemrollen) {
    return res.status(400).json({
      error: 'VALIDATIEFOUT',
      message: 'Verplichte velden ontbreken: gegevensdienstId, authorizationEndpoint, tokenEndpoint, systeemrollen'
    });
  }

  // Valideer gegevensdienstId formaat: ORG_FUNC_ENV
  const parts = gegevensdienstId.split('_');
  if (parts.length < 3) {
    return res.status(400).json({
      error: 'VALIDATIEFOUT',
      message: 'gegevensdienstId moet het formaat [OrganisatieID]_[Functionaliteit]_[Omgeving] hebben'
    });
  }

  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const data = JSON.parse(raw);

    // Controleer op dubbele gegevensdienstId
    const bestaand = data.electronicServices.find(
      s => s.gegevensdienstId.toUpperCase() === gegevensdienstId.toUpperCase()
    );
    if (bestaand) {
      return res.status(409).json({
        error: 'AL_BESTAAT',
        message: `gegevensdienstId ${gegevensdienstId} bestaat al. Gebruik PUT om te wijzigen.`
      });
    }

    const nieuweDienst = {
      description:           description || '',
      gegevensdienstId,
      weergavenaam:          weergavenaam || gegevensdienstId,
      authorizationEndpoint,
      tokenEndpoint,
      systeemrollen
    };

    data.electronicServices.push(nieuweDienst);
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));

    res.status(201).json(nieuweDienst);
  } catch (err) {
    res.status(500).json({ error: 'INTERNE_FOUT', message: err.message });
  }
});

// ============================================================
// PUT /services/:gegevensdienstId (beheer — alleen intern netwerk)
// Overschrijft een bestaande dienst volledig
// ============================================================
app.put('/services/:gegevensdienstId', (req, res) => {
  const id = req.params.gegevensdienstId;
  const { description, weergavenaam,
          authorizationEndpoint, tokenEndpoint, systeemrollen } = req.body;

  if (!authorizationEndpoint || !tokenEndpoint || !systeemrollen) {
    return res.status(400).json({
      error: 'VALIDATIEFOUT',
      message: 'Verplichte velden ontbreken: authorizationEndpoint, tokenEndpoint, systeemrollen'
    });
  }

  try {
    const raw  = fs.readFileSync(DATA_FILE, 'utf-8');
    const data = JSON.parse(raw);
    const idx  = data.electronicServices.findIndex(
      s => s.gegevensdienstId.toUpperCase() === id.toUpperCase()
    );

    if (idx === -1) {
      return res.status(404).json({
        error: 'DIENST_NIET_GEVONDEN',
        message: `Geen dienst gevonden met gegevensdienstId: ${id}`
      });
    }

    const bijgewerkt = {
      description:           description || data.electronicServices[idx].description,
      gegevensdienstId:      data.electronicServices[idx].gegevensdienstId,
      weergavenaam:          weergavenaam || data.electronicServices[idx].weergavenaam,
      authorizationEndpoint,
      tokenEndpoint,
      systeemrollen
    };

    data.electronicServices[idx] = bijgewerkt;
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
    res.json(bijgewerkt);
  } catch (err) {
    res.status(500).json({ error: 'INTERNE_FOUT', message: err.message });
  }
});

// ============================================================
// DELETE /services/:gegevensdienstId (beheer — alleen intern netwerk)
// Verwijdert een dienst uit de lijst
// ============================================================
app.delete('/services/:gegevensdienstId', (req, res) => {
  const id = req.params.gegevensdienstId;

  try {
    const raw  = fs.readFileSync(DATA_FILE, 'utf-8');
    const data = JSON.parse(raw);
    const idx  = data.electronicServices.findIndex(
      s => s.gegevensdienstId.toUpperCase() === id.toUpperCase()
    );

    if (idx === -1) {
      return res.status(404).json({
        error: 'DIENST_NIET_GEVONDEN',
        message: `Geen dienst gevonden met gegevensdienstId: ${id}`
      });
    }

    const verwijderd = data.electronicServices.splice(idx, 1)[0];
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
    res.json({ verwijderd: true, gegevensdienstId: verwijderd.gegevensdienstId });
  } catch (err) {
    res.status(500).json({ error: 'INTERNE_FOUT', message: err.message });
  }
});

// ============================================================
// Server starten
// ============================================================
app.listen(PORT, '0.0.0.0', (err) => {
  if (err) throw err; // Express 5: listen-fout (bv. poort bezet) komt hier i.p.v. als exceptie
  const services = loadServices();
  console.log(`\n✅ iWlz Adresboek gestart (conform RFC0003)`);
  console.log(`   Port  : ${PORT}`);
  console.log(`   Diensten in bestand: ${services.length}`);
  console.log(`   Dynamisch: alle {AGB}_NOTIFICATIE_${OMGEVING} + {AGB}_REGISTER_${OMGEVING} lookups automatisch opgelost`);
  console.log(`   ZA notificatie-endpoint: ${ZA_NOTIFICATIE_URL}`);
  console.log(`\n   Beschikbare endpoints:`);
  console.log(`   GET  http://0.0.0.0:${PORT}/services`);
  console.log(`   GET  http://0.0.0.0:${PORT}/services/:gegevensdienstId`);
  console.log(`   GET  http://0.0.0.0:${PORT}/services/:gegevensdienstId/endpoint/:systeemrolcode`);
  console.log(`   GET  http://0.0.0.0:${PORT}/health`);
  console.log(`\n   Filter voorbeelden:`);
  console.log(`   GET  /services?organisatieId=5509&functionaliteit=NOTIFICATIE&omgeving=TST`);
  console.log(`   GET  /services?systeemrolcode=NOTIFICATIE_INDICATIE`);
  console.log('');
});
