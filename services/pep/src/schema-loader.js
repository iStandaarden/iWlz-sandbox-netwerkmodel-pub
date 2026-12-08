'use strict';
/**
 * schema-loader.js — RFC0052 versie-B
 *
 * Laadt de vier geannoteerde GraphQL-schema's met @authz-directives uit
 * `docs/rfc0052/versie-B-per-regel/` bij PEP-startup en cachet de geparste
 * documenten + per-type/per-veld directive-maps in memory.
 *
 * Bronbestanden:
 *   - Bemiddelingregister.graphql
 *   - Indicatieregister.graphql
 *   - Leveringsregister.graphql
 *   - Netwerkpunt.graphql                (voor Mutation.zendNotificatie / zendMelding)
 *
 * De PEP zoekt eerst een container-kopie in services/pep/spec-reference/
 * (analoog aan registers) en valt anders terug op de host-vault relatief
 * aan src/.  Live-stack-mount valt onder ITEM-0048.
 *
 * Publieke API:
 *   loadAllSchemas()                          → { reg, schema, fieldRules(typeName, fieldName) }
 *   getCandidateRules(parentType, fieldName)  → string[]
 *   getMutationRules(fieldName)               → string[]
 *   getSchemaForRegister(reg)                 → GraphQLSchema | undefined
 *   getRegisterForOperation(op, target)       → "br" | "ir" | "lr" | "notif"
 *
 * Spec-bron: docs/rfc0052/versie-B-per-regel/RFC0052-versie-B.md §4.4
 */

const fs = require('node:fs');
const path = require('node:path');
const { parse, buildSchema, GraphQLObjectType } = require('graphql');

const SCHEMA_FILES = {
  br:    'Bemiddelingregister.graphql',
  ir:    'Indicatieregister.graphql',
  lr:    'Leveringsregister.graphql',
  notif: 'Netwerkpunt.graphql',
};

const CACHE = {
  schemas: {},      // { br: GraphQLSchema, ... }
  documents: {},    // { br: DocumentNode, ... }
  fieldRules: {},   // { "<reg>:<TypeName>.<fieldName>": [rules] }
  typeRules: {},    // { "<reg>:<TypeName>":               [rules] }
  loaded: false,
};

// ─── Bestandspad-resolutie ──────────────────────────────────────────────────

function findSchemaFile(fileName) {
  const candidates = [
    path.join(__dirname, '..', 'spec-reference', fileName),
    path.join('/app', 'spec-reference', fileName),
  ];
  if (process.env.IWLZ_VERSIE_B_DIR) {
    candidates.push(path.join(process.env.IWLZ_VERSIE_B_DIR, fileName));
  }
  // host-vault relatief aan src/  (services/pep/src/ → docs/rfc0052/versie-B-per-regel/)
  candidates.push(path.join(__dirname, '..', '..', '..', 'docs', 'rfc0052', 'versie-B-per-regel', fileName));
  return candidates.find((p) => fs.existsSync(p));
}

// ─── Directive-extractie ────────────────────────────────────────────────────

function extractAuthzRules(directives = []) {
  const rules = [];
  for (const d of directives) {
    if (d.name.value !== 'authz') continue;
    const arg = (d.arguments || []).find((a) => a.name.value === 'rules');
    if (!arg || arg.value.kind !== 'ListValue') continue;
    for (const v of arg.value.values) {
      if (v.kind === 'StringValue') rules.push(v.value);
    }
  }
  return rules;
}

function indexDocument(reg, doc) {
  for (const def of doc.definitions) {
    if (def.kind !== 'ObjectTypeDefinition') continue;
    const typeName = def.name.value;
    const typeRules = extractAuthzRules(def.directives);
    if (typeRules.length > 0 || (def.directives || []).some((d) => d.name.value === 'authz')) {
      CACHE.typeRules[`${reg}:${typeName}`] = typeRules;
    }
    for (const field of def.fields || []) {
      const fieldDirectives = (field.directives || []).filter((d) => d.name.value === 'authz');
      if (fieldDirectives.length === 0) continue;
      // Veld-niveau directive: vervangt type-niveau (RFC0052-versie-B §4.3).
      // Leeg-rules-array (@authz(rules: [])) wordt expliciet vastgelegd:
      // dan staat het veld in het schema maar zonder kandidaat-rules → 0 evaluations.
      CACHE.fieldRules[`${reg}:${typeName}.${field.name.value}`] = extractAuthzRules(fieldDirectives);
    }
  }
}

// ─── Public API ─────────────────────────────────────────────────────────────

function loadAllSchemas() {
  if (CACHE.loaded) return CACHE;
  for (const [reg, fileName] of Object.entries(SCHEMA_FILES)) {
    const filePath = findSchemaFile(fileName);
    if (!filePath) {
      throw new Error(`schema-loader: bestand ${fileName} niet gevonden in spec-reference of docs/rfc0052/versie-B-per-regel/`);
    }
    const sdl = fs.readFileSync(filePath, 'utf-8');
    const doc = parse(sdl);
    CACHE.documents[reg] = doc;
    // buildSchema valideert SDL; we negeren validate-fail bij Netwerkpunt
    // (geen Query-velden buiten _empty) door soepel te zijn.
    try {
      CACHE.schemas[reg] = buildSchema(sdl);
    } catch (err) {
      // Niet-fataal: PEP gebruikt vooral de AST voor traversal, niet GraphQLSchema-objecten.
      CACHE.schemas[reg] = null;
    }
    indexDocument(reg, doc);
  }
  CACHE.loaded = true;
  return CACHE;
}

/**
 * Bepaal kandidaat-rules voor een gevraagd veld conform §4.3/§4.4:
 * 1. Veld-niveau directive aanwezig? → die zijn canoniek (geen merge).
 * 2. Anders: type-niveau directive.
 * 3. Geen van beide? → lege array (veld is geen restricted-veld).
 */
function getCandidateRules(reg, parentType, fieldName) {
  if (!CACHE.loaded) loadAllSchemas();
  const fieldKey = `${reg}:${parentType}.${fieldName}`;
  if (Object.prototype.hasOwnProperty.call(CACHE.fieldRules, fieldKey)) {
    return CACHE.fieldRules[fieldKey];
  }
  const typeKey = `${reg}:${parentType}`;
  if (Object.prototype.hasOwnProperty.call(CACHE.typeRules, typeKey)) {
    return CACHE.typeRules[typeKey];
  }
  return [];
}

/**
 * Specifiek voor Mutation-pad: leest @authz op Mutation.<fieldName> in
 * Netwerkpunt.graphql.
 */
function getMutationRules(fieldName) {
  return getCandidateRules('notif', 'Mutation', fieldName);
}

function getSchemaForRegister(reg) {
  if (!CACHE.loaded) loadAllSchemas();
  return CACHE.schemas[reg];
}

function getDocumentForRegister(reg) {
  if (!CACHE.loaded) loadAllSchemas();
  return CACHE.documents[reg];
}

/**
 * Reset cache — uitsluitend voor unit-tests die schema-files dynamisch
 * willen herladen.
 */
function _resetCache() {
  CACHE.schemas = {};
  CACHE.documents = {};
  CACHE.fieldRules = {};
  CACHE.typeRules = {};
  CACHE.loaded = false;
}

module.exports = {
  loadAllSchemas,
  getCandidateRules,
  getMutationRules,
  getSchemaForRegister,
  getDocumentForRegister,
  _resetCache,
  SCHEMA_FILES,
};
