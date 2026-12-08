'use strict';
/**
 * gql.js — GraphQL body parsing en operatie-extractie
 *
 * Extraheert het eerste selectieveld uit een GraphQL query.
 * OPA-policies controleren input.operatie op de veldnaam (bijv.
 * "wlzIndicatie", "bemiddeling"), NIET de operatienaam.
 *
 * Ondersteunde patronen:
 *   { wlzIndicatie { ... } }
 *   query { wlzIndicatie { ... } }
 *   query($id: UUID!) { wlzIndicatie { ... } }
 *   query GetIndicatie($id: UUID!) { wlzIndicatie { ... } }
 *   query GetIndicatie { wlzIndicatie { ... } }
 */

function extractOperatie(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Body is geen geldig JSON object' };
  }

  const query = body.query;
  if (!query || typeof query !== 'string' || query.trim().length === 0) {
    return { ok: false, error: 'GraphQL query ontbreekt of is leeg' };
  }

  // Strip #-commentaarregels vóór verwerking.
  // GraphQL spec staat comments toe (§2.1.7); de PEP moet die negeren.
  const stripped = query
    .split('\n')
    .filter(l => !l.trim().startsWith('#'))
    .join('\n')
    .trim();

  const isGql = /^(query|mutation|subscription|{)/i.test(stripped);
  if (!isGql) {
    return { ok: false, error: 'Ongeldige GraphQL query syntax' };
  }

  // Zoek het eerste { en extraheer de eerste identifier daarna.
  // Dit is altijd de veldnaam (operatie) conform de OPA-policies.
  //
  // Verwijder eerst het query/mutation/subscription keyword + optionele
  // operatienaam + optionele variabeledeclaratie om dan { te vinden.
  //
  // Patroon:
  //   (query|mutation)?   — optioneel keyword
  //   (\s+Name)?          — optionele operatienaam
  //   (\(...\))?          — optionele variabeledeclaraties
  //   \s*{                — openende brace
  //   \s*([A-Za-z_]...)   — eerste veldnaam  ← dit is de operatie

  const match = stripped.match(
    /^(?:(?:query|mutation|subscription)(?:\s+[A-Za-z_][A-Za-z0-9_]*)?(?:\s*\([^)]*\))?\s*)?\{[\s,]*([A-Za-z_][A-Za-z0-9_]*)/i
  );

  if (!match) {
    return { ok: true, operatie: 'unknown' };
  }

  return { ok: true, operatie: match[1] };
}

module.exports = { extractOperatie };
