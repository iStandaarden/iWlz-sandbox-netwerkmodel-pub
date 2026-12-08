'use strict';
/**
 * authzen.js — AuthZEN NL Gov Preprocessor (PEP-zijde)
 *
 * Queries (versie C): één evaluation per gevraagd veld met
 * `resource.properties.policy_ids` (array). De PDP combineert de regelset per
 * veld met cheap-first ordening en short-circuit. Mutations (zendNotificatie/
 * zendMelding) en het PDP_SERVICE-pad gebruiken het enkelvoudige
 * `policy_id`-pad: meerdere evaluations met dezelfde resource.id, één per
 * kandidaat-regel; dispatch via `opa/policies/main.rego`.
 *
 * PEP-aggregatie: OR BINNEN een resource.id (allow zodra één evaluation
 * decision:true), AND OVER resource.ids (hele verzoek allow als alle resources
 * allow zijn). Cruciaal voor mutations met meerdere kandidaat-regels.
 *
 * Verantwoordelijkheden:
 *   1. Boxcar-bericht-bouw voor queries en mutations (subject/action/context/options/evaluations)
 *   2. @authz-directive-traversal over de GraphQL-selectionSet
 *   3. vars.today-auto-injectie in resolvedArguments
 *   4. PEP-aggregatie van PDP-evaluations (OR binnen resource.id, AND over resource.ids)
 *
 * Positie:  PEP → [Preprocessor] → PDP /access/v1/evaluation → OPA
 *
 * Spec-bronnen:
 *   - NLGov AuthZEN profiel (Logius) → iwlz-specs/authzen-nlgov/
 *     · information-model.md, access-evaluation-api.md
 *   - iWlz-profilering RFC0052 versie C: docs/rfc0052/versie-C-per-veld/RFC0052-versie-C.md
 *     · §2.3 PEP-aggregatie (AND-over-velden)
 *     · §3.5 Evaluations (policy_ids-array)
 *     · §4.4 Preprocessor-traversal (één evaluation per veld)
 *     · §5 PDP-evaluatie (combinatie + short-circuit binnen één veld)
 *   - Vorige versie (referentie): docs/rfc0052/versie-B-per-regel/RFC0052-versie-B.md
 *
 * De pre-versie-B callers (`callPdpViaAuthZEN`, `callPdpNotificatieViaAuthZEN`)
 * zijn verwijderd in ITEM-0048. De live PEP-routes bouwen rechtstreeks een
 * boxcar-bericht en aggregeren de PDP-response via `aggregateVersieBResponse`.
 */

const {
  parse: gqlParse,
  Kind,
}  = require('graphql');
const logger = require('./logger');
const {
  loadAllSchemas,
  getCandidateRules,
  getMutationRules,
} = require('./schema-loader');

// ═══════════════════════════════════════════════════════════════════════════
// Versie-B (ITEM-0046): BOXCAR-BERICHT-BOUWER + PEP-AGGREGATIE
//
// Spec: docs/rfc0052/versie-B-per-regel/RFC0052-versie-B.md
//   - §3.1 Subject          — organization_type + agb/uzovi/kvk + scopes + act
//   - §3.2 Action           — graphql:query | graphql:mutation; resolvedArguments
//                             als platte dot-pad-map; vars.today auto-injectie
//   - §3.3 Context          — time + traceparent + audience (sandbox: X-B3-TraceId/SpanId
//                             ipv traceparent, conform ITEM-0043 keuze 7)
//   - §3.4 Options          — evaluations_semantic = "execute_all"
//   - §3.5 Evaluations      — { resource.type="graphql_field", resource.id, policy_id }
//   - §4.4  Preprocessor-traversal — veld-directive wint van type-directive
//   - §5.3  PEP-aggregatie — OR binnen resource.id, AND over resource.ids;
//                             deny → HTTP 403 + audit-log + X-B3-TraceId header
// ═══════════════════════════════════════════════════════════════════════════

function deriveOrganizationType(claims) {
  // ITEM-0051 Blok H, AC16: PDP_SERVICE-pad eerst.
  //
  // PDP_SERVICE-tokens (OPA-eigen PIP-flow, sub `opa-pdp-service`) hebben geen
  // kvk/uzovi/agb-velden — `claims.rol` is via SYSTEM_SUBS al gezet op
  // 'PDP_SERVICE' in extractNidClaims (jwt.js). Zonder deze check zou
  // deriveOrganizationType `null` retourneren, waardoor OPA0001-BR/-IR/-LR
  // (`organization_type == "PDP_SERVICE"`) faalt en de PIP-call wordt geweigerd.
  //
  // Plaatsing vóór de kvk/uzovi/agb-checks: een PDP_SERVICE-token kan in
  // theorie meeliftende uzovi/agb-velden hebben (bv. bij toekomstige
  // delegatie-flows); de rol-claim is dan leidend.
  if (claims.rol === 'PDP_SERVICE') return 'PDP_SERVICE';
  if (claims.kvk)      return 'CIZ';
  if (claims.uzovi)    return 'ZORGKANTOOR';
  if (claims.agb_code || claims.agb) return 'ZORGAANBIEDER';
  if (claims.instantie_type === 'VECOZO') return 'VECOZO';
  return null;
}

function buildVersieBSubject(claims) {
  const orgType = deriveOrganizationType(claims);
  const properties = {
    organization_type: orgType,
    scopes:            claims.scopes || [],
  };
  if (claims.agb_code || claims.agb) properties.agb   = claims.agb_code || claims.agb;
  if (claims.uzovi)                   properties.uzovi = claims.uzovi;
  if (claims.kvk)                     properties.kvk   = claims.kvk;
  if (claims.act)                     properties.act   = claims.act;
  return {
    type: 'organization',
    id:   claims.client_id || claims.sub || 'onbekend',
    properties,
  };
}

/**
 * Vlak een where-tree (object) uit naar `where.<dot-pad>.<op>` keys.
 * AC2: gebruik dot-notatie incl. array-indexering (and.0.…, or.1.…).
 */
function flattenWhere(prefix, value, out) {
  if (value === null || value === undefined) {
    out[prefix] = value;
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => flattenWhere(`${prefix}.${i}`, v, out));
    return;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      flattenWhere(`${prefix}.${k}`, v, out);
    }
    return;
  }
  // scalar (string, number, boolean)
  out[prefix] = value;
}

function buildResolvedArguments(variables = {}, whereTree, contextTime) {
  const out = {};
  // 1. Vlak de where-tree uit (alle filter-keys).
  if (whereTree && typeof whereTree === 'object') {
    for (const [k, v] of Object.entries(whereTree)) {
      flattenWhere(`where.${k}`, v, out);
    }
  }
  // 2. Voeg vars.<naam> toe voor elke gedeclareerde variabele.
  //    Object-input (bv. zendNotificatie(notificatieInput: $input) waar $input
  //    een NotificatieInput-object is) wordt ook plat-uitgepakt op top-level
  //    veldnaam — anders heeft de PDP geen vars.eventType etc. om mee te
  //    matchen tegen de NTF-rules.
  for (const [name, value] of Object.entries(variables || {})) {
    out[`vars.${name}`] = value;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [fieldName, fieldValue] of Object.entries(value)) {
        out[`vars.${fieldName}`] = fieldValue;
      }
    }
  }
  // 3. AC3: auto-injectie van vars.today (datum-component van context.time, YYYY-MM-DD).
  //    Wint van een eventueel door de aanroeper meegegeven vars.today (PEP is leidend).
  if (contextTime) {
    const d = new Date(contextTime);
    if (!Number.isNaN(d.getTime())) {
      const yyyy = d.getUTCFullYear();
      const mm   = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dd   = String(d.getUTCDate()).padStart(2, '0');
      out['vars.today'] = `${yyyy}-${mm}-${dd}`;
    }
  }
  return out;
}

function buildVersieBContext({ time, trace = {}, audience, pipMockUrl }) {
  // Sandbox-afwijking conform ITEM-0043 keuze 7 (zie ook RFC0052-versie-B §3.3):
  // X-B3-TraceId/SpanId ipv W3C traceparent. Overstap naar traceparent volgt
  // onder VOLG-E4 (W3C trace-context-transitie). Audit-correlatie bij deny
  // gebeurt via dezelfde X-B3-TraceId-header in de 403-response.
  const ctx = {
    time:           time,
    'X-B3-TraceId': trace.traceId || '',
    'X-B3-SpanId':  trace.spanId  || '',
    audience:       audience || null,
  };
  // ITEM-0071: mock-adresboek-URL doorgeven aan OPA/PIP-flow. Alleen aanwezig
  // wanneer de PEP in mockMode draait (`/{ir,br,lr}-mock/graphql`). De OPA
  // helpers.rego leest deze waarde als override op de bootstrap-adresboek-URL,
  // zodat de PIP cross-register-lookups in de lean sandbox naar de mock-
  // fixtures gaan i.p.v. de echte, lege register-DB. Echte routes zetten dit
  // veld NIET → helpers.rego valt terug op data.iwlz.config.adresboek_url.
  if (typeof pipMockUrl === 'string' && pipMockUrl !== '') {
    ctx.pip_adresboek_url = pipMockUrl;
  }
  return ctx;
}

/**
 * Loop door de selectionSet en bouw per veld evaluations op basis van
 * @authz-directives. Per gevraagd veld ÉÉN evaluation met
 * `resource.properties.policy_ids` als array van kandidaat-regels
 * (RFC0052 versie C §3.5 / §4.4). Velden zonder enige rule worden
 * overgeslagen (zoals voorheen: 0 evaluations leidt tot deny via de
 * aggregaat).
 *
 * @param {string} reg            "br" | "ir" | "lr"
 * @param {Object} selectionSet   AST-knoop met selections
 * @param {string} parentTypeName entry-type (bv. "Query" of "Bemiddelingspecificatie")
 * @param {string[]} idPath       canonical pad-componenten vanaf Query.<rootVeld>
 * @param {Array} out             accumulator
 * @param {Object} typeOfField    map { "<ParentType>.<fieldName>": "<ChildType>" }
 */
function walkSelections(reg, selectionSet, parentTypeName, idPath, out, typeOfField) {
  if (!selectionSet || !selectionSet.selections) return;
  for (const sel of selectionSet.selections) {
    if (sel.kind !== Kind.FIELD) continue;
    const fieldName = sel.name.value;
    const nextIdPath = [...idPath, fieldName];
    const resourceId = nextIdPath.join('.');
    const rules = getCandidateRules(reg, parentTypeName, fieldName);
    if (rules.length > 0) {
      out.push({
        resource: {
          type:       'graphql_field',
          id:         resourceId,
          properties: { policy_ids: rules },
        },
      });
    }
    // Recurseer naar sub-velden als er een verder-bekend childType is.
    const childTypeKey = `${parentTypeName}.${fieldName}`;
    const childType = typeOfField[childTypeKey];
    if (childType && sel.selectionSet) {
      walkSelections(reg, sel.selectionSet, childType, nextIdPath, out, typeOfField);
    }
  }
}

/**
 * Bouw een eenvoudige map { "<ParentType>.<fieldName>": "<ChildType>" } uit
 * een geparste schema-document. Lijst- en NonNull-wrappers worden uitgepakt
 * tot de naamtype.
 */
function buildFieldTypeMap(doc) {
  const out = {};
  if (!doc) return out;
  const unwrap = (typeNode) => {
    while (typeNode.kind === Kind.NON_NULL_TYPE || typeNode.kind === Kind.LIST_TYPE) {
      typeNode = typeNode.type;
    }
    return typeNode.kind === Kind.NAMED_TYPE ? typeNode.name.value : null;
  };
  for (const def of doc.definitions) {
    if (def.kind !== Kind.OBJECT_TYPE_DEFINITION) continue;
    for (const field of def.fields || []) {
      const childTypeName = unwrap(field.type);
      if (childTypeName) {
        out[`${def.name.value}.${field.name.value}`] = childTypeName;
      }
    }
  }
  return out;
}

/**
 * Verzamel `where`-argumenten van sub-velden in een geneste tree onder
 * mergedWhere. Het pad volgt de GraphQL-selectie zonder de root-veldnaam
 * (die zit al impliciet in de top-level where), conform de prefix-vorm
 * die de OPA-rules gebruiken (bv. "where.bemiddeling.client.contactpersoon").
 */
function collectNestedWheres(selectionSet, pathParts, mergedWhere, variables) {
  if (!selectionSet || !selectionSet.selections) return;
  for (const sel of selectionSet.selections) {
    if (sel.kind !== Kind.FIELD) continue;
    const fieldName = sel.name.value;
    const subPath = [...pathParts, fieldName];
    const whereArg = (sel.arguments || []).find((a) => a.name.value === 'where');
    if (whereArg) {
      const whereValue = astValueToJs(whereArg.value, variables);
      if (whereValue && typeof whereValue === 'object') {
        let cursor = mergedWhere;
        for (let i = 0; i < subPath.length - 1; i++) {
          const seg = subPath[i];
          if (cursor[seg] === undefined || cursor[seg] === null || typeof cursor[seg] !== 'object') {
            cursor[seg] = {};
          }
          cursor = cursor[seg];
        }
        const last = subPath[subPath.length - 1];
        cursor[last] = { ...(cursor[last] && typeof cursor[last] === 'object' ? cursor[last] : {}), ...whereValue };
      }
    }
    if (sel.selectionSet) {
      collectNestedWheres(sel.selectionSet, subPath, mergedWhere, variables);
    }
  }
}

/**
 * Bouw een versie-B AuthZEN boxcar-bericht voor een GraphQL-query.
 *
 * @param {Object}  args
 * @param {Object}  args.claims       JWT-claims (uit parseToken)
 * @param {string}  args.gqlQuery     ruwe GraphQL-query-string
 * @param {Object}  args.variables    GraphQL-variabelen
 * @param {string}  args.register     "br" | "ir" | "lr"
 * @param {string}  args.audience     audience-string voor context.audience
 * @param {Object}  args.trace        { traceId, spanId }
 * @param {string}  [args.time]       override voor context.time (test-injectie)
 * @param {string}  [args.pipMockUrl] ITEM-0071: mock-adresboek-basis-URL voor
 *                                     PIP-lookups in mock-modus. Wordt via
 *                                     context.pip_adresboek_url doorgegeven aan
 *                                     OPA. Alleen gebruikt door de PEP mock-
 *                                     routes; echte routes laten dit weg.
 * @returns {Object}                  AuthZEN-bericht (versie B)
 */
function buildVersieBQueryMessage({ claims, gqlQuery, variables = {}, register, audience, trace = {}, time, pipMockUrl }) {
  loadAllSchemas();
  const ast = gqlParse(gqlQuery);
  const op = ast.definitions.find((d) => d.kind === Kind.OPERATION_DEFINITION);
  if (!op) throw new Error('buildVersieBQueryMessage: geen OperationDefinition gevonden');
  if (op.operation !== 'query') throw new Error(`buildVersieBQueryMessage: operationType="${op.operation}" — gebruik buildVersieBMutationMessage voor mutations`);

  const contextTime = time || new Date().toISOString();
  const doc = require('./schema-loader').getDocumentForRegister(register);
  const typeOfField = buildFieldTypeMap(doc);

  // Bouw evaluations door de selectionSet te traverseren vanaf "Query".
  const evaluations = [];

  // ITEM-0051 Blok I, AC21: PDP_SERVICE-tokens (OPA-eigen PIP-flow, sub
  // `opa-pdp-service`) krijgen geen @authz-gebaseerde BRA/IRA/LRA-evaluations.
  // Die rules eisen `organization_type ∈ {ZORGAANBIEDER, ZORGKANTOOR, CIZ}` en
  // sluiten PDP_SERVICE per definitie uit → alle evaluations falen → HTTP 403 →
  // OPA's `_pip_try_entry` faalt → PIP_UNAVAILABLE op IRA0003/LRA*-rules.
  //
  // Voor de PIP-sub-call van OPA naar PEP vervangen we de @authz-traversal door
  // één vaste evaluation met policy_ids-array `["OPA0001-<REG>"]`. De
  // OPA0001-rules (`opa/policies/rules/opa0001-{br,ir,lr}.rego`) autoriseren
  // PDP_SERVICE expliciet en hebben `pip: null` (geen recursieve PIP-call).
  // Daardoor slaagt de OPA-evaluatie en kan de PIP-keten doorlopen.
  //
  // ITEM-0060: schema-conform met RFC0052 versie C. De versie-C `bericht.schema.json`
  // staat in ResourceProperties alleen `policy_ids` (array, additionalProperties:
  // false) toe. Eerder gebruikte deze tak een enkelvoudige `policy_id` op het
  // backward-compat-pad in main.rego; dat liep functioneel goed maar week af van
  // het eigen versie-C-schema. Met de array-vorm wordt deze evaluation door OPA
  // via `_is_versie_c` naar de versie-C-tak gerouteerd — `evaluate_field_for`
  // pakt de één-element-array op, de cheap-groep (pip:null) dispatcht naar
  // OPA0001-<REG>, en bij allow stopt de keten.
  //
  // resource.id krijgt een veld-segment "opaPip" zodat het bericht-schema-
  // pattern `^(Query|Mutation)(\.[a-zA-Z][a-zA-Z0-9_]*)+$` slaagt (eerste teken
  // van het segment MOET een letter zijn). main.rego gebruikt resource.id niet
  // inhoudelijk voor dispatch — de policy_ids-array bepaalt welke rules
  // geëvalueerd worden.
  if (claims && claims.rol === 'PDP_SERVICE') {
    evaluations.push({
      resource: {
        type:       'graphql_field',
        id:         'Query.opaPip',
        properties: { policy_ids: [`OPA0001-${String(register || '').toUpperCase()}`] },
      },
    });
  } else {
    walkSelections(register, op.selectionSet, 'Query', ['Query'], evaluations, typeOfField);
  }

  // Bouw resolvedArguments. mergedWhere bevat zowel top-level where-keys van de
  // root-selectie als geneste where-clauses op sub-velden (bv. client.contactpersoon(where:),
  // bemiddeling.bemiddelingspecificatie(where:), bemiddeling.regiehouder(where:)).
  // Sub-where wordt geplant op het pad zonder de root-veldnaam, zodat OPA-rules
  // de prefix-vorm "where.bemiddeling.client.contactpersoon" kunnen matchen.
  const mergedWhere = {};
  for (const sel of op.selectionSet.selections) {
    if (sel.kind !== Kind.FIELD) continue;
    // Top-level where van het root-veld.
    const whereArg = (sel.arguments || []).find((a) => a.name.value === 'where');
    if (whereArg) {
      const whereValue = astValueToJs(whereArg.value, variables);
      if (whereValue && typeof whereValue === 'object') {
        Object.assign(mergedWhere, whereValue);
      }
    }
    // Geneste where-clauses op sub-velden. Pad-prefix is leeg (we slaan de
    // root-veldnaam over) zodat eerste niveau-veld direct in mergedWhere komt.
    if (sel.selectionSet) {
      collectNestedWheres(sel.selectionSet, [], mergedWhere, variables);
    }
  }
  const resolvedArguments = buildResolvedArguments(variables, mergedWhere, contextTime);

  return {
    subject:  buildVersieBSubject(claims),
    action:   { name: 'graphql:query', resolvedArguments },
    context:  buildVersieBContext({ time: contextTime, trace, audience, pipMockUrl }),
    options:  { evaluations_semantic: 'execute_all' },
    evaluations,
  };
}

/**
 * Bouw een versie-B AuthZEN boxcar-bericht voor een GraphQL-mutation.
 *
 * Mutation-pad: leest @authz op `Mutation.<fieldName>` in Netwerkpunt.graphql
 * (zie AC9). zendNotificatie → 3 evaluations (NTFBR0001/NTFIR0001/NTFLR0001).
 * zendMelding → 0 evaluations (default-deny via PDP, NRA0002 onder ITEM-0049).
 */
function buildVersieBMutationMessage({ claims, gqlQuery, variables = {}, audience, trace = {}, time }) {
  loadAllSchemas();
  const ast = gqlParse(gqlQuery);
  const op = ast.definitions.find((d) => d.kind === Kind.OPERATION_DEFINITION);
  if (!op) throw new Error('buildVersieBMutationMessage: geen OperationDefinition gevonden');
  if (op.operation !== 'mutation') throw new Error(`buildVersieBMutationMessage: operationType="${op.operation}" — gebruik buildVersieBQueryMessage voor queries`);

  const contextTime = time || new Date().toISOString();
  const evaluations = [];
  for (const sel of op.selectionSet.selections) {
    if (sel.kind !== Kind.FIELD) continue;
    const fieldName = sel.name.value;
    const resourceId = `Mutation.${fieldName}`;
    const rules = getMutationRules(fieldName);
    for (const rule of rules) {
      evaluations.push({
        resource: {
          type:       'graphql_field',
          id:         resourceId,
          properties: { policy_id: rule },
        },
      });
    }
  }

  // resolvedArguments voor mutations: input-variabelen + vars.today.
  // Mutation-payloads hebben geen `where`-tree.
  const resolvedArguments = buildResolvedArguments(variables, null, contextTime);

  return {
    subject:  buildVersieBSubject(claims),
    action:   { name: 'graphql:mutation', resolvedArguments },
    context:  buildVersieBContext({ time: contextTime, trace, audience }),
    options:  { evaluations_semantic: 'execute_all' },
    evaluations,
  };
}

/**
 * PEP-aggregatie conform RFC0052 versie-B §2.3 / §5.3 en versie-C §2.3 / §6.3.
 *
 * Twee aggregatie-assen:
 *   - BINNEN één `resource.id` → OR: de resource is toegestaan zodra
 *     MINSTENS één evaluation `decision: true` is. Nodig voor mutations
 *     met meerdere kandidaat-regels op dezelfde resource.id (bv.
 *     `Mutation.zendNotificatie` met `@authz(rules: ["NTFBR0001",
 *     "NTFIR0001","NTFLR0001"])`: één rule allow is voldoende).
 *   - OVER `resource.id`s → AND: het hele verzoek is toegestaan als
 *     alle resources allow zijn. Eén of meer denied resources → HTTP 403.
 *
 * Versie-C-queries hebben per veld exact één evaluation (combinatie +
 * short-circuit gebeurt in OPA), dus OR van één element = AND van één
 * element — gedrag onveranderd voor versie C.
 *
 * Bij allow neemt `perField[fieldId].granted_by` de waarde van de eerste
 * true-evaluation voor die resource over (uit `context.granted_by`).
 * Bij volledige deny (geen enkele true) wordt `reason_admin` overgenomen
 * uit de eerste false-evaluation met een reason_admin (uit `context.reason_admin`).
 * Beide zijn audit-velden — niet bedoeld voor weergave aan de eindgebruiker.
 *
 * HTTP-uitkomst:
 *   - allFieldsAllowed → HTTP 200, query door naar resource-server
 *   - één of meer denied → HTTP 403 + X-B3-TraceId-correlatie-header
 *
 * @param {Object}   args
 * @param {Object}   args.requestMessage   het uitgaande AuthZEN-bericht
 * @param {Object}   args.pdpResponse      { evaluations: [...] }
 * @param {Object}   args.trace            { traceId, spanId }
 * @returns {Object} aggregaat-resultaat
 */
function aggregateVersieBResponse({ requestMessage, pdpResponse, trace = {} }) {
  const reqEvals = requestMessage.evaluations || [];
  const respEvals = (pdpResponse && pdpResponse.evaluations) || [];

  // Aggregatie BINNEN een resource.id: OR — een resource is toegestaan zodra
  // MINSTENS één evaluation `decision: true` is. Aggregatie OVER resource.ids:
  // AND — het hele verzoek is toegestaan als alle resources toegestaan zijn.
  //
  // Voor versie-C-queries levert dit hetzelfde gedrag op als AND-per-resource:
  // er is per veld exact één evaluation (combinatie + short-circuit zit in OPA),
  // dus OR van één element = AND van één element.
  //
  // Voor mutations met enkelvoudige `policy_id` (zendNotificatie heeft drie
  // kandidaat-NTF-regels op één `Mutation.zendNotificatie`-resource) is OR
  // noodzakelijk: het verzoek is toegestaan zodra één van de regels allow geeft.
  //
  // `granted_by` = `context.granted_by` van de eerste true-evaluation voor die
  // resource. `reason_admin` wordt alleen overgenomen als ALLE evaluations voor
  // de resource false zijn (volledige deny); dan komt het uit de eerste
  // false-evaluation met een reason_admin.
  const perField = {};   // resource.id → { allowed: bool, granted_by?: string,
                          //                 reason_admin?: object, auditDetails: [...] }
  // Pass 1: verzamel auditDetails per resource.id en tel true/false.
  for (let i = 0; i < reqEvals.length; i++) {
    const fieldId = reqEvals[i].resource.id;
    const policyIds = reqEvals[i].resource.properties?.policy_ids;
    const policyId  = reqEvals[i].resource.properties?.policy_id;
    const resp = respEvals[i] || { decision: false };
    const decision = resp.decision === true;
    if (!perField[fieldId]) {
      perField[fieldId] = { allowed: false, auditDetails: [] };
    }
    const grantedBy   = resp.context?.granted_by   || null;
    const reasonAdmin = resp.context?.reason_admin || null;
    perField[fieldId].auditDetails.push({
      policy_ids:   Array.isArray(policyIds) ? policyIds : undefined,
      policy_id:    policyId || undefined,
      decision,
      granted_by:   grantedBy,
      reason_admin: reasonAdmin,
    });
  }

  // Pass 2: bereken per resource OR(decisions), kies granted_by/reason_admin.
  for (const entry of Object.values(perField)) {
    const trueDetail  = entry.auditDetails.find((d) => d.decision === true);
    if (trueDetail) {
      entry.allowed = true;
      if (trueDetail.granted_by) entry.granted_by = trueDetail.granted_by;
    } else {
      entry.allowed = false;
      const firstFalseWithReason = entry.auditDetails.find((d) => d.reason_admin);
      if (firstFalseWithReason) entry.reason_admin = firstFalseWithReason.reason_admin;
    }
  }

  let allFieldsAllowed = true;
  const deniedFields = [];
  for (const [fieldId, entry] of Object.entries(perField)) {
    if (!entry.allowed) {
      allFieldsAllowed = false;
      deniedFields.push(fieldId);
    }
  }

  // Bijzonder geval: lege evaluations-array (bv. zendMelding met @authz(rules: [])).
  // Per spec §3.4 (execute_all) is een lege array geen impliciete allow; deny-by-default
  // geldt dat een mutation zonder toegekende rules niet zonder PDP-akkoord doorgang
  // kan vinden. ITEM-0049 voegt NRA0002 toe voor zendMelding; zolang dat ticket
  // open is, gedraagt de PEP zich expliciet als deny voor zo'n mutation.
  if (reqEvals.length === 0) {
    allFieldsAllowed = false;
  }

  if (!allFieldsAllowed) {
    const auditLog = {
      level:           'warn',
      type:            'authzen_deny',
      trace_id:        trace.traceId || '',
      span_id:         trace.spanId  || '',
      denied_fields:   deniedFields,
      per_field:       perField,
    };
    logger.warn('PEP-aggregatie (versie C): deny', auditLog);
    return {
      httpStatus:        403,
      correlationHeader: { 'X-B3-TraceId': trace.traceId || '' },
      auditLog,
      perField,
    };
  }
  return {
    httpStatus: 200,
    perField,
  };
}

// ─── Kleine AST-helper voor where-argumenten ────────────────────────────────

function astValueToJs(node, variables) {
  if (!node) return null;
  switch (node.kind) {
    case Kind.STRING:
    case Kind.ENUM:
      return node.value;
    case Kind.INT:
      return parseInt(node.value, 10);
    case Kind.FLOAT:
      return parseFloat(node.value);
    case Kind.BOOLEAN:
      return node.value;
    case Kind.NULL:
      return null;
    case Kind.VARIABLE:
      return Object.prototype.hasOwnProperty.call(variables, node.name.value)
        ? variables[node.name.value]
        : undefined;
    case Kind.LIST:
      return node.values.map((v) => astValueToJs(v, variables));
    case Kind.OBJECT: {
      const out = {};
      for (const f of node.fields) {
        out[f.name.value] = astValueToJs(f.value, variables);
      }
      return out;
    }
    default:
      return null;
  }
}

module.exports = {
  // versie-B (RFC0052) — live in PEP-routes na ITEM-0048
  buildVersieBQueryMessage,
  buildVersieBMutationMessage,
  aggregateVersieBResponse,
  // intern voor tests
  _buildVersieBSubject:     buildVersieBSubject,
  _buildResolvedArguments:  buildResolvedArguments,
  _deriveOrganizationType:  deriveOrganizationType,
};
