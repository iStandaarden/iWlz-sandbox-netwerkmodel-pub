// runner.js — Voert één testscenario uit via PEP en valideert het resultaat
'use strict';

const fetchClient = require('../fetch-client');
const { generateTraceId } = require('../tracing');
const { b3Headers } = require('../token-helper');
const { validate, resolveJsonPath } = require('./validator');

// ── Template-variabelen resolven ─────────────────────────────────────────────
// Vervangt {{testdata.ir[0].wlzIndicatieID}} met echte waarden uit testdata
function resolveTemplateVariables(obj, testdata) {
  if (obj == null) return obj;
  if (typeof obj === 'string') {
    return obj.replace(/\{\{testdata\.(.+?)\}\}/g, (match, path) => {
      const val = resolveJsonPath(testdata, path);
      if (val == null) throw new Error(`Template-variabele '${match}' kon niet worden opgelost (waarde is ${val})`);
      return val;
    });
  }
  if (Array.isArray(obj)) {
    return obj.map(item => resolveTemplateVariables(item, testdata));
  }
  if (typeof obj === 'object') {
    const result = {};
    for (const [key, val] of Object.entries(obj)) {
      result[key] = resolveTemplateVariables(val, testdata);
    }
    return result;
  }
  return obj;
}

// PEP routing: register lang-naam → kort prefix
const REGISTER_TO_PEP = {
  indicatieregister:    'ir',
  bemiddelingsregister: 'br',
  leveringsregister:    'lr',
};

// ── Token-params afleiden uit scenario ───────────────────────────────────────
// Bepaalt doelOrganisatieId, functionaliteit en afzenderOrganisatieId
function deriveTokenParams(scenario) {
  const endpoint = scenario.steps[0]?.endpoint || '';
  const register = endpoint.split('/').find(s =>
    ['indicatieregister', 'bemiddelingsregister', 'leveringsregister'].includes(s)
  );

  // doelOrganisatieId hangt af van het register:
  // - IR → doel = CIZ (de bronhouder van het indicatieregister)
  // - BR → doel = verantwoordelijk ZK (uzovi), uit scenario.doel_organisatie_id
  // - LR → doel = ZA (agb)
  let doelOrganisatieId = scenario.doel_organisatie_id; // expliciete override
  if (!doelOrganisatieId) {
    if (register === 'indicatieregister')      doelOrganisatieId = 'CIZ';
    else if (register === 'bemiddelingsregister') doelOrganisatieId = scenario.doel_organisatie_id || scenario.actor_id;
    else if (register === 'leveringsregister')    doelOrganisatieId = scenario.actor_id;
    else doelOrganisatieId = scenario.actor_id;
  }

  // token_override: wrong_register → genereer token voor het ANDERE register
  if (scenario.token_override === 'wrong_register') {
    if (register === 'bemiddelingsregister') {
      doelOrganisatieId = 'CIZ'; // IR-token i.p.v. BR-token
    } else {
      doelOrganisatieId = scenario.doel_organisatie_id || '5515';
    }
  }

  return {
    doelOrganisatieId,
    functionaliteit: 'REGISTER',
    afzenderOrganisatieId: scenario.actor_id,
  };
}

// ── Hoofdfunctie: voer scenario uit ──────────────────────────────────────────
// scenario: het geparsde JSON scenario-object
// context: { pepUrl, generateToken, fetchTestdata }
async function runScenario(scenario, context, overrides = {}) {
  const startTime = Date.now();
  const result = {
    scenarioId: scenario.id,
    title: scenario.title,
    category: scenario.category,
    role: scenario.role,
    timestamp: new Date().toISOString(),
    duration_ms: 0,
    steps: [],
    assertions: [],
    passed: false,
    passedCount: 0,
    failedCount: 0,
    totalAssertions: 0,
    error: null,
  };

  try {
    // 1. Testdata ophalen
    let testdata;
    try {
      testdata = await context.fetchTestdata();
    } catch (err) {
      result.error = `Testdata niet beschikbaar: ${err.message}`;
      result.duration_ms = Date.now() - startTime;
      return result;
    }

    // Eén trace per scenario (RFC0022a X-B3): adresboek-lookup, tokenaanvraag
    // en PEP-calls verschijnen in de Live Inspector als één flow.
    const traceId = generateTraceId();   // via OpenTelemetry SDK (RFC0022a §3.1.1)

    // 2. Token genereren (tenzij token_override is ingesteld)
    let token = null;
    let tokenMeta = null;
    if (scenario.token_override !== null && scenario.token_override !== 'none') {
      try {
        const tokenParams = deriveTokenParams(scenario);
        const tokenResult = await context.generateToken(tokenParams, traceId);
        token = tokenResult.access_token;
        tokenMeta = tokenResult._meta;
      } catch (err) {
        result.error = `Token-generatie mislukt: ${err.message}`;
        result.duration_ms = Date.now() - startTime;
        return result;
      }
    }

    // 3. Stappen uitvoeren
    let lastResponse = null;
    for (const step of scenario.steps) {
      const stepStart = Date.now();

      // Query: override of scenario-default
      const activeQuery = overrides.query || step.query;

      // Variabelen: override (skip template resolution) of resolve uit testdata
      let resolvedVariables;
      if (overrides.variables) {
        resolvedVariables = overrides.variables;
      } else {
        try {
          resolvedVariables = resolveTemplateVariables(step.variables || {}, testdata);
        } catch (err) {
          result.error = `Variabelen resolven mislukt bij stap ${step.step}: ${err.message}`;
          result.duration_ms = Date.now() - startTime;
          return result;
        }
      }

      // Register uit endpoint halen (bijv. /pep/bemiddelingsregister/graphql → br)
      const registerLong = step.endpoint.split('/').find(s =>
        ['indicatieregister', 'bemiddelingsregister', 'leveringsregister'].includes(s)
      ) || 'indicatieregister';
      const pepPrefix = REGISTER_TO_PEP[registerLong] || 'ir';

      const url = `${context.pepUrl}/${pepPrefix}/graphql`;

      // GraphQL request
      const headers = { 'Content-Type': 'application/json', ...b3Headers(traceId) };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      let response;
      try {
        response = await fetchClient.post(
          url,
          { query: activeQuery, variables: resolvedVariables },
          { headers, validateStatus: () => true, timeout: 10000 }
        );
      } catch (err) {
        // Netwerk/timeout fout — geen HTTP response
        result.steps.push({
          step: step.step,
          endpoint: step.endpoint,
          url,
          http_status: null,
          duration_ms: Date.now() - stepStart,
          error: err.message,
          request: { query: activeQuery, variables: resolvedVariables },
          response: null,
        });
        result.error = `Stap ${step.step} netwerk-fout: ${err.message}`;
        result.duration_ms = Date.now() - startTime;
        return result;
      }

      lastResponse = { status: response.status, data: response.data };

      result.steps.push({
        step: step.step,
        endpoint: step.endpoint,
        url,
        http_status: response.status,
        duration_ms: Date.now() - stepStart,
        request: { query: activeQuery, variables: resolvedVariables },
        response: response.data,
      });
    }

    // 4. Valideren
    if (lastResponse && scenario.expected_result?.assertions) {
      result.assertions = validate(lastResponse, scenario.expected_result.assertions);
      result.passedCount = result.assertions.filter(a => a.pass).length;
      result.failedCount = result.assertions.filter(a => !a.pass).length;
      result.totalAssertions = result.assertions.length;
      result.passed = result.failedCount === 0;
    }

    if (tokenMeta) result.token_meta = tokenMeta;

  } catch (err) {
    result.error = `Onverwachte fout: ${err.message}`;
  }

  result.duration_ms = Date.now() - startTime;
  return result;
}

module.exports = { runScenario };
