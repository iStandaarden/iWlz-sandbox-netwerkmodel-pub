// ═══════════════════════════════════════════════════════════════════
// opvang-matcher.js — Valideer inbound leverancier-request tegen stap-def
// (ITEM-0077 Fase 3 — AC 9..11)
// ───────────────────────────────────────────────────────────────────
// De simulatie-runner (`raadpleger.voerStapUit`) genereert een uitgaande
// request zelf en valideert vervolgens (a) operatienaam, (b) verplichte
// variabelen, (c) autorisatie-var == AGB, (d) veldset ⊆ template, (e) X-B3-
// headers, (f) HTTP 200. In opvang-modus is de invoer omgedraaid: de
// leverancier stuurt een request naar `/br-opvang/graphql`, PEP legt hem
// vast (via `bouwCaptureEntry`) en de matcher voert dezelfde checks uit op
// die INBOUND body. Helpers worden hergebruikt uit `raadpleger.js` via
// `require` (geen kopie).
//
// Ontwerp-invariant: de simulatielogica (checks a-f) van `raadpleger.js` is
// bit-identiek ongewijzigd. Sinds ITEM-0137 fase 2 krijgt `voerStapUit`
// wel additief een `tokenMeta`-veld op elk retour-object, maar dat raakt
// de simulatie-controles niet — de matcher voert dezelfde controles op de
// INBOUND body uit via dezelfde helpers.
//
// Variant-herkenning: als de stap-definitie een `variantHerkenner(request)`
// heeft (Fase 1), wordt die functie op de INBOUND body toegepast om de
// juiste variant (verplichteVariabelen + queryTemplate) te kiezen. Ontbreekt
// hij, dan gebruikt de matcher `kiesVariant(raadpleging, {})` — dat kiest
// de eerste variant, wat voor stappen zonder varianten (bv. QBR-0001-ZA)
// gewoon de stap zelf teruggeeft.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const {
  parseOperatienaam,
  verzamelVeldnamen,
  valideerTracingHeaders,
  kiesVariant,
} = require('./raadpleger');

/**
 * Valideer een opgevangen leverancier-request tegen één stap-definitie.
 *
 * @param {object} arg
 * @param {object} arg.stapDef      — één `verwachteRaadplegingen[i]` uit een flow.
 * @param {object} arg.inboundEntry — { request: { query, variables, headers },
 *                                      response: { status, data } } zoals
 *                                      opgeslagen door de opvang-buffer.
 * @param {string} arg.agb          — AGB-code van de leverancier (uit buffer-
 *                                     sleutel, niet uit variables).
 * @returns {{status:'pass'|'fail', queryId:string, fout?:string, gekozenVariant?:string}}
 */
function matchStap({ stapDef, inboundEntry, agb }) {
  const request  = inboundEntry?.request  || {};
  const response = inboundEntry?.response || {};
  const variables = request.variables || {};
  const headers = request.headers || {};

  // Kies variant. Als de flow-definitie een `variantHerkenner` heeft,
  // classificeren we op de inbound body (opvang-pad); anders vallen we
  // terug op `kiesVariant` uit raadpleger.js (levert bij afwezigheid van
  // varianten de stap zelf terug — bv. QBR-0001-ZA, QIR-0002-ZA).
  let variant;
  let gekozenQueryId;
  if (typeof stapDef.variantHerkenner === 'function' && Array.isArray(stapDef.varianten)) {
    gekozenQueryId = stapDef.variantHerkenner(request);
    const gevonden = stapDef.varianten.find(v => v.queryId === gekozenQueryId);
    if (!gevonden) {
      return {
        status: 'fail',
        queryId: gekozenQueryId || stapDef.queryId,
        fout: `variantHerkenner koos '${gekozenQueryId}' maar dat is geen bekende variant`,
      };
    }
    variant = gevonden;
  } else {
    variant = kiesVariant(stapDef, {});
    gekozenQueryId = variant.queryId;
  }

  // (a) Operatienaam op de INBOUND query == verwachte operatienaam op de stap.
  const opInBody = parseOperatienaam(request.query);
  if (opInBody !== stapDef.operatienaam) {
    return {
      status: 'fail',
      queryId: gekozenQueryId,
      fout: `Operatienaam '${opInBody}' in leverancier-request komt niet overeen met verwachte '${stapDef.operatienaam}'`,
    };
  }

  // (b) Verplichte variabelen: aanwezig en non-null.
  for (const naam of variant.verplichteVariabelen) {
    if (!(naam in variables) || variables[naam] == null) {
      return {
        status: 'fail',
        queryId: gekozenQueryId,
        fout: `Verplichte variabele '${naam}' ontbreekt of is null in leverancier-request`,
      };
    }
  }

  // (c) Autorisatie-variabele == AGB. Default 'instelling'; als de stap-
  // def expliciet `autorisatieVar: null` heeft (cross-register QIR-0002-ZA),
  // slaan we deze check over — autorisatie loopt daar via de PDP-PIP.
  const autorVar = 'autorisatieVar' in stapDef ? stapDef.autorisatieVar : 'instelling';
  if (autorVar) {
    if (variables[autorVar] !== agb) {
      return {
        status: 'fail',
        queryId: gekozenQueryId,
        fout: `Autorisatieparameter '${autorVar}' = ${JSON.stringify(variables[autorVar])} komt niet overeen met leverancier-AGB ${agb}`,
      };
    }
  }

  // (d) Veldset: verzamelVeldnamen(inbound query) ⊆ verzamelVeldnamen(template).
  const inboundVelden  = verzamelVeldnamen(request.query);
  const templateVelden = verzamelVeldnamen(variant.queryTemplate);
  for (const naam of inboundVelden) {
    if (!templateVelden.has(naam)) {
      return {
        status: 'fail',
        queryId: gekozenQueryId,
        fout: `Veld '${naam}' in leverancier-request maar niet in spec-template — buiten spec-veldset`,
      };
    }
  }

  // (e) X-B3 tracing-headers.
  const traceOK = valideerTracingHeaders(headers);
  if (!traceOK.ok) {
    return {
      status: 'fail',
      queryId: gekozenQueryId,
      fout: `X-B3 tracing-header ontbreekt of onjuist: ${traceOK.fout}`,
    };
  }

  // (f) HTTP-status (de proxy-response; de leverancier krijgt hem later
  // teruggestuurd van PEP). Ongeldig als niet 200.
  if (response.status !== 200) {
    return {
      status: 'fail',
      queryId: gekozenQueryId,
      fout: `HTTP ${response.status} — verwacht 200 op /br-opvang/graphql`,
    };
  }

  return {
    status: 'pass',
    queryId: gekozenQueryId,
    gekozenVariant: gekozenQueryId,
  };
}

module.exports = {
  matchStap,
};
