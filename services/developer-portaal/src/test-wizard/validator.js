// validator.js — Pure assertion engine voor testscenario-validatie
// Geen I/O, geen side effects, geen externe dependencies
'use strict';

// ── JSONPath-achtige dot/bracket navigatie ────────────────────────────────────
// Ondersteunt:
//   "data.wlzIndicatie[0].bsn"            — dot/bracket navigatie
//   "br.find(bsn=999990019).field"        — array filter (eerste match)
//   "br.find(bsn=999&agb=123).field"      — meerdere filters (AND)
function resolveJsonPath(obj, pathString) {
  if (obj == null || !pathString) return undefined;

  // Tokenize: split op dots maar NIET binnen find()-haakjes
  const tokens = [];
  let buf = '';
  let depth = 0;
  for (const ch of pathString.replace(/\[(\d+)\]/g, '.$1')) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === '.' && depth === 0) {
      if (buf) tokens.push(buf);
      buf = '';
    } else {
      buf += ch;
    }
  }
  if (buf) tokens.push(buf);

  let current = obj;
  for (const token of tokens) {
    if (current == null) return undefined;

    // find(key=value&key2=value2) — zoek eerste match in array
    const findMatch = token.match(/^find\((.+)\)$/);
    if (findMatch) {
      if (!Array.isArray(current)) return undefined;
      const filters = findMatch[1].split('&').map(f => {
        const [k, v] = f.split('=');
        return { key: k, value: v };
      });
      current = current.find(item =>
        filters.every(f => String(item[f.key]) === f.value)
      );
    } else {
      current = current[token];
    }
  }
  return current;
}

// ── Operator-implementaties ──────────────────────────────────────────────────
const operators = {
  equals(actual, expected) {
    if (typeof actual === 'object' && actual !== null) {
      return JSON.stringify(actual) === JSON.stringify(expected);
    }
    return actual === expected;
  },

  not_null(actual) {
    return actual !== null && actual !== undefined;
  },

  not_empty_array(actual) {
    return Array.isArray(actual) && actual.length > 0;
  },

  array_length(actual, expected) {
    return Array.isArray(actual) && actual.length === expected;
  },

  in(actual, expected) {
    return Array.isArray(expected) && expected.includes(actual);
  },

  matches_regex(actual, expected) {
    try {
      return new RegExp(expected).test(String(actual));
    } catch {
      return false;
    }
  },

  contains(actual, expected) {
    return String(actual).includes(String(expected));
  },

  is_uuid(actual) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(actual));
  },

  is_date(actual) {
    return /^\d{4}-\d{2}-\d{2}$/.test(String(actual)) && !isNaN(Date.parse(actual));
  },

  greater_than(actual, expected) {
    return Number(actual) > Number(expected);
  },

  less_than(actual, expected) {
    return Number(actual) < Number(expected);
  },

  is_absent(actual) {
    return actual === undefined;
  },
};

// ── Hoofdfunctie ─────────────────────────────────────────────────────────────
// response: { status: number, data: object }
// assertions: array van { path, operator, value?, description }
// Retourneert array van resultaatobjecten
function validate(response, assertions) {
  if (!assertions || !Array.isArray(assertions)) return [];

  return assertions.map(assertion => {
    const { path, operator, value: expected, description } = assertion;

    // http_status is speciaal: checkt response.status, niet een pad in de data
    if (operator === 'http_status') {
      const actual = response.status;
      return {
        path: 'http_status',
        operator,
        expected,
        actual,
        pass: actual === expected,
        description: description || `HTTP status is ${expected}`,
        error: null,
      };
    }

    // Onbekende operator
    if (!operators[operator]) {
      return {
        path,
        operator,
        expected,
        actual: undefined,
        pass: false,
        description,
        error: `Onbekende operator: '${operator}'`,
      };
    }

    const actual = resolveJsonPath(response.data, path);

    // Pad niet gevonden (behalve bij is_absent — daar is undefined juist succesvol)
    if (actual === undefined && operator !== 'is_absent') {
      return {
        path,
        operator,
        expected,
        actual: undefined,
        pass: false,
        description,
        error: `Pad '${path}' niet gevonden in response`,
      };
    }

    const pass = operators[operator](actual, expected);

    return {
      path,
      operator,
      expected,
      actual,
      pass,
      description,
      error: null,
    };
  });
}

module.exports = { validate, resolveJsonPath };
