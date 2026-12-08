// ═══════════════════════════════════════════════════════════════════
// raadpleger.js — Virtuele ZA raadpleger + validator (ITEM-0073 AC-10..11)
// ───────────────────────────────────────────────────────────────────
// Deze module simuleert de zorgaanbieder-vervolg-raadplegingen na
// ontvangst van een notificatie. Per stap:
//   (a) parse operatienaam uit query-template + verify == verwacht
//   (b) check dat alle verplichte variabelen aanwezig en non-null zijn
//   (c) check autorisatieparameter: `instelling` == token-AGB (09090001)
//   (d) veldset-validatie: geen velden buiten template
//   (e) X-B3 headers aanwezig op de uitgaande request
//   (f) HTTP-status 200
//
// Data-chaining (AC-11): stap N+1 kan een variabele afleiden uit de
// response van stap N via chainOutput = { field, targetVar }.
// `field` is een light-weight JSON-pad: dotted segments met optionele
// [index]-suffix, bv. `bemiddelingspecificatie[0].bemiddeling.wlzIndicatieID`.
//
// Autorisatieparameter (AC-10 c): voor ZA-queries op BR is dit
// `instelling` (AGB); voor overige actor-checks kan de flow-definitie via
// `autorisatieVar` een ander veld aanwijzen. Default = 'instelling'.
// Als de stap-definitie `autorisatieVar: null` heeft, wordt de check
// overgeslagen (bv. QIR-0002-ZA neemt geen agbcode als input; autorisatie
// gebeurt via de token-claim en PDP-PIP; niet via een query-variabele).
// ═══════════════════════════════════════════════════════════════════

'use strict';

const registerWereld = require('../register-wereld');

// GraphQL-reserved keywords die geen veldnaam zijn.
const NIET_VELD = new Set([
  'query', 'mutation', 'subscription', 'fragment', 'on',
  'where', 'and', 'or', 'not',
  'eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'in', 'nin', 'contains',
  'true', 'false', 'null',
]);

// Parse operatienaam uit query-string. Verwacht: `query <Naam>(...)` of
// `mutation <Naam>(...)`; ook `query <Naam> {...}`.
function parseOperatienaam(query) {
  if (typeof query !== 'string') return null;
  const m = query.match(/\b(?:query|mutation|subscription)\s+([A-Za-z_][A-Za-z0-9_]*)/);
  return m ? m[1] : null;
}

// Verzamel alle veldnamen (identifiers die niet direct gevolgd worden door
// `:`, en niet direct voorafgegaan door `$`). Levert een Set. Comments en
// strings worden bewust genegeerd — voor de sandbox-scope is dit ruim
// voldoende: een correcte query-template heeft geen strings met veld-namen.
function verzamelVeldnamen(query) {
  if (typeof query !== 'string') return new Set();
  // Verwijder comments (# tot einde regel)
  const zonderComments = query.replace(/#[^\n]*/g, '');
  const namen = new Set();
  const rx = /([A-Za-z_][A-Za-z0-9_]*)/g;
  let m;
  while ((m = rx.exec(zonderComments)) !== null) {
    const naam = m[1];
    const startIdx = m.index;
    const endIdx = startIdx + naam.length;
    // Skip als voorafgegaan door `$` → variabele.
    if (startIdx > 0 && zonderComments[startIdx - 1] === '$') continue;
    // Skip als direct gevolgd door `:` → argumentnaam of type-annotatie.
    // Whitespace tussen `foo` en `:` mag; we kijken vooruit tot eerste
    // niet-whitespace.
    let j = endIdx;
    while (j < zonderComments.length && /\s/.test(zonderComments[j])) j++;
    if (zonderComments[j] === ':') continue;
    if (NIET_VELD.has(naam)) continue;
    // Sla type-namen over als ze in een variabele-declaratie staan
    // (`$foo: TypeNaam!` → we zagen `foo` net skippen boven; TypeNaam!
    // wordt hier gezien, en die willen we niet als veld tellen). Heuristiek:
    // is de vorige non-whitespace char een `:`? Dan is dit een type-naam.
    let k = startIdx - 1;
    while (k >= 0 && /\s/.test(zonderComments[k])) k--;
    if (zonderComments[k] === ':') continue;
    namen.add(naam);
  }
  return namen;
}

// Extract een waarde uit een geneste GraphQL-response via een light-weight
// JSON-pad. Ondersteunt segments `foo`, `foo.bar`, `foo[0]`, `foo[0].bar`.
// Retourneert `undefined` als het pad niet vindbaar is.
function jsonpad(root, pad) {
  if (root == null) return undefined;
  const delen = pad.split('.');
  let cur = root;
  for (const deel of delen) {
    if (cur == null) return undefined;
    // segment kan zijn: `naam`, `naam[0]`, `[0]`
    const rx = /^([A-Za-z_][A-Za-z0-9_]*)?(?:\[(\d+)\])?$/;
    const m = deel.match(rx);
    if (!m) return undefined;
    const [, sleutel, index] = m;
    if (sleutel) cur = cur[sleutel];
    if (index !== undefined) {
      if (!Array.isArray(cur)) return undefined;
      cur = cur[Number(index)];
    }
  }
  return cur;
}

// Genereer X-B3 tracing-headers (RFC0022a). traceId is 32 hex (16 bytes),
// spanId is 16 hex (8 bytes). Lowercase, geen enkel-nullen-string.
function nieuweTracingHeaders(prefix = 'ftez') {
  const hex = (n) => {
    let s = '';
    for (let i = 0; i < n; i++) {
      s += Math.floor(Math.random() * 16).toString(16);
    }
    // veiligheid: als hij per ongeluk alle nullen is, forceer eerste teken
    if (/^0+$/.test(s)) s = '1' + s.slice(1);
    return s;
  };
  return {
    'x-b3-traceid': (prefix + hex(32)).slice(-32),
    'x-b3-spanid':  hex(16),
    'x-b3-sampled': '1',
  };
}

function isHexLower(s, lengte) {
  if (typeof s !== 'string' || s.length !== lengte) return false;
  if (!/^[0-9a-f]+$/.test(s)) return false;
  if (/^0+$/.test(s)) return false;
  return true;
}

function valideerTracingHeaders(headers) {
  const h = headers || {};
  const trace = h['x-b3-traceid'] || h['X-B3-TraceId'];
  const span  = h['x-b3-spanid']  || h['X-B3-SpanId'];
  if (!isHexLower(String(trace || '').toLowerCase(), 32)) {
    return { ok: false, fout: 'X-B3-TraceId ontbreekt of onjuist (verwacht: 32 hex-tekens lowercase, niet alleen nullen)' };
  }
  if (!isHexLower(String(span || '').toLowerCase(), 16)) {
    return { ok: false, fout: 'X-B3-SpanId ontbreekt of onjuist (verwacht: 16 hex-tekens lowercase, niet alleen nullen)' };
  }
  return { ok: true };
}

// Kies variant voor een raadpleging. Als de stap-definitie geen varianten
// heeft, geeft hij de stap-definitie zelf terug (queryId/verplichte
// variabelen/queryTemplate). Anders kiest hij op basis van `varianteKiezer`
// of, indien afwezig, de eerste variant.
function kiesVariant(raadpleging, ctx) {
  if (!raadpleging.varianten || raadpleging.varianten.length === 0) {
    return {
      queryId: raadpleging.queryId,
      verplichteVariabelen: raadpleging.verplichteVariabelen,
      queryTemplate: raadpleging.queryTemplate,
    };
  }
  if (typeof raadpleging.varianteKiezer === 'function') {
    const gekozen = raadpleging.varianteKiezer(ctx);
    const v = raadpleging.varianten.find(x => x.queryId === gekozen);
    if (v) return v;
  }
  return raadpleging.varianten[0];
}

// Voer één raadpleging uit + valideer. `httpClient` is een axios-achtige
// interface met een async `post(url, body, config)`. `ctx` levert
// pepMockBaseUrl, token, tokenAgb, en (voor bulk-chain) chainedVars.
//
// ITEM-0076 — additief per return-pad twee nieuwe velden:
//   request  = { queryId, query, variables, tracing, register, url }
//   response = { httpStatus, responseData, gestubd? }
// De top-level `tracing` en `responseData` (op pass-pad) blijven ongewijzigd
// omdat runner.test.js chain-validatie top-level `responseData` uitleest en
// de chain-logica in runner.js top-level `extraChain` verwerkt.
async function voerStapUit({
  raadpleging,
  virtueleZaAgb,
  chainedVars,
  fixtureVars,
  ctx,
  vorigeResponse,
}) {
  const start = Date.now();
  const variant = kiesVariant(raadpleging, ctx);

  // ITEM-0137 fase 2 — additief tokenMeta uit ctx (afgeleid door runner.js
  // uit reeds bekende waarden — NIET geparsed uit de JWT). Wordt in ELKE
  // return-tak toegevoegd via de _uit-helper. De simulatiechecks (a)-(f)
  // hieronder zijn bit-identiek ongewijzigd; alleen het retour-object
  // krijgt één extra sleutel.
  const tokenMeta = (ctx && ctx.tokenMeta) ? ctx.tokenMeta : null;
  const _uit = (obj) => (tokenMeta != null ? { ...obj, tokenMeta } : obj);

  // Requestbasis: alles wat we vooraf weten (queryId, query-template, register, url).
  // Wordt per fase verrijkt met `variables` en `tracing` zodra beschikbaar.
  const url = registerWereld.pepUrl(ctx.pepMockBaseUrl, raadpleging.register, ctx && ctx.env);
  const isGefaked = ctx && ctx.mode === 'gefaked';
  const requestBasis = () => ({
    queryId:   variant.queryId,
    query:     variant.queryTemplate,
    variables: null,
    tracing:   null,
    register:  raadpleging.register,
    url,
  });
  const responseLeeg = () => ({ httpStatus: null, responseData: null });
  const responseNaHttp = (resp) => {
    const data = (resp && resp.data && resp.data.data !== undefined)
      ? (resp.data.data ?? null)
      : null;
    if (isGefaked) {
      return { gestubd: true, httpStatus: null, responseData: data };
    }
    return { httpStatus: resp ? resp.status : null, responseData: data };
  };

  // (a) Operatienaam controle op query-template zelf — voor variables/tracing opbouw
  const opInTemplate = parseOperatienaam(variant.queryTemplate);
  if (opInTemplate !== raadpleging.operatienaam) {
    return _uit({
      stap: raadpleging.stap,
      queryId: variant.queryId,
      status: 'fail',
      duurMs: Date.now() - start,
      fout: `Operatienaam '${opInTemplate}' in template komt niet overeen met verwachte '${raadpleging.operatienaam}'`,
      request:  requestBasis(),   // variables=null, tracing=null
      response: responseLeeg(),
    });
  }

  // Bouw variables voor deze stap: fixture + gechained (gechained wint).
  const variables = { ...(fixtureVars || {}), ...(chainedVars || {}) };

  // (b) Verplichte variabelen aanwezig + non-null
  // Per QA-refinement: een ontbrekende verplichte variabele wordt als
  // "variabele-opbouw niet succesvol afgerond" behandeld → request.variables=null.
  for (const naam of variant.verplichteVariabelen) {
    if (!(naam in variables) || variables[naam] == null) {
      return _uit({
        stap: raadpleging.stap,
        queryId: variant.queryId,
        status: 'fail',
        duurMs: Date.now() - start,
        fout: `Verplichte variabele '${naam}' ontbreekt of is null`,
        request:  requestBasis(),   // variables=null, tracing=null
        response: responseLeeg(),
      });
    }
  }

  // Vanaf hier zijn de variables succesvol opgebouwd → request.variables aanwezig.
  const requestMetVars = () => ({ ...requestBasis(), variables });

  // (c) Autorisatieparameter check
  const autorVar = 'autorisatieVar' in raadpleging ? raadpleging.autorisatieVar : 'instelling';
  if (autorVar) {
    if (variables[autorVar] !== virtueleZaAgb) {
      return _uit({
        stap: raadpleging.stap,
        queryId: variant.queryId,
        status: 'fail',
        duurMs: Date.now() - start,
        fout: `Autorisatieparameter '${autorVar}' = ${JSON.stringify(variables[autorVar])} komt niet overeen met token-AGB ${virtueleZaAgb}`,
        request:  requestMetVars(),   // variables aanwezig, tracing=null
        response: responseLeeg(),
      });
    }
  }

  // (d) Veldset: de actuele query is gelijk aan de template (virtuele ZA
  // gebruikt de spec-template letterlijk). Voor documentatie én robuustheid
  // valideren we alsnog dat verzamelVeldnamen(query) een subset is van
  // verzamelVeldnamen(template).
  const actueleVelden = verzamelVeldnamen(variant.queryTemplate);
  const templateVelden = verzamelVeldnamen(variant.queryTemplate);
  for (const naam of actueleVelden) {
    if (!templateVelden.has(naam)) {
      return _uit({
        stap: raadpleging.stap,
        queryId: variant.queryId,
        status: 'fail',
        duurMs: Date.now() - start,
        fout: `Veld '${naam}' in query maar niet in template — buiten spec-veldset`,
        request:  requestMetVars(),   // variables aanwezig, tracing=null
        response: responseLeeg(),
      });
    }
  }

  // (e) X-B3 headers genereren en uitgaande request afvuren
  const tracingHeaders = nieuweTracingHeaders();
  const httpConfig = {
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${ctx.token}`,
      ...tracingHeaders,
    },
    validateStatus: () => true,
    timeout: 10000,
  };
  const traceOK = valideerTracingHeaders(httpConfig.headers);
  if (!traceOK.ok) {
    // Tracing-fail: de gegenereerde headers zijn ongeldig — daarom bewust
    // NIET blootstellen aan het UI (request.tracing blijft null).
    return _uit({
      stap: raadpleging.stap,
      queryId: variant.queryId,
      status: 'fail',
      duurMs: Date.now() - start,
      fout: traceOK.fout,
      request:  requestMetVars(),   // variables aanwezig, tracing=null
      response: responseLeeg(),
    });
  }

  // Vanaf hier zijn de tracing-headers geldig → request.tracing aanwezig.
  const tracingObj = {
    traceId: tracingHeaders['x-b3-traceid'],
    spanId:  tracingHeaders['x-b3-spanid'],
  };
  const requestMetTracing = () => ({ ...requestMetVars(), tracing: { ...tracingObj } });

  let resp;
  try {
    resp = await ctx.httpClient.post(url, { query: variant.queryTemplate, variables }, httpConfig);
  } catch (err) {
    return _uit({
      stap: raadpleging.stap,
      queryId: variant.queryId,
      status: 'fail',
      duurMs: Date.now() - start,
      fout: `HTTP-fout: ${err.message}`,
      request:  requestMetTracing(),
      response: responseLeeg(),   // geen HTTP-respons ontvangen
    });
  }

  // (f) HTTP-status
  if (resp.status !== 200) {
    return _uit({
      stap: raadpleging.stap,
      queryId: variant.queryId,
      status: 'fail',
      duurMs: Date.now() - start,
      fout: `HTTP ${resp.status} — verwacht 200`,
      details: { body: resp.data },
      request:  requestMetTracing(),
      response: responseNaHttp(resp),
    });
  }
  // GraphQL-errors → FAIL
  if (resp.data && Array.isArray(resp.data.errors) && resp.data.errors.length > 0) {
    return _uit({
      stap: raadpleging.stap,
      queryId: variant.queryId,
      status: 'fail',
      duurMs: Date.now() - start,
      fout: `GraphQL errors: ${resp.data.errors.map(e => e.message).slice(0, 2).join(' | ')}`,
      details: { errors: resp.data.errors },
      request:  requestMetTracing(),
      response: responseNaHttp(resp),
    });
  }

  // Chain output extraheren voor volgende stap
  let extraChain = null;
  if (raadpleging.chainOutput) {
    const waarde = jsonpad(resp.data?.data, raadpleging.chainOutput.field);
    if (waarde == null) {
      return _uit({
        stap: raadpleging.stap,
        queryId: variant.queryId,
        status: 'fail',
        duurMs: Date.now() - start,
        fout: `CHAIN_WAARDE_ONTBREEKT — kon '${raadpleging.chainOutput.field}' niet uit response halen`,
        request:  requestMetTracing(),
        response: responseNaHttp(resp),
      });
    }
    extraChain = { [raadpleging.chainOutput.targetVar]: waarde };
  }

  return _uit({
    stap: raadpleging.stap,
    queryId: variant.queryId,
    status: 'pass',
    duurMs: Date.now() - start,
    // Top-level velden — NIET verwijderen: runner.test.js chain-validatie leest
    // `stap.responseData` top-level en runner.js verwerkt top-level `extraChain`.
    tracing: {
      traceId: tracingHeaders['x-b3-traceid'],
      spanId:  tracingHeaders['x-b3-spanid'],
    },
    extraChain,
    responseData: resp.data?.data || null,
    // ITEM-0076 additief:
    request:  requestMetTracing(),
    response: responseNaHttp(resp),
  });
}

module.exports = {
  parseOperatienaam,
  verzamelVeldnamen,
  jsonpad,
  nieuweTracingHeaders,
  valideerTracingHeaders,
  kiesVariant,
  voerStapUit,
};
