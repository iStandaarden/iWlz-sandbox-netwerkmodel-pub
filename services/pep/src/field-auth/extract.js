'use strict';
/**
 * field-auth/extract.js — GraphQL veldnaam-extractor
 *
 * Lichtgewicht tokenizer zonder externe dependencies.
 * Extraheert alle gevraagde veldnamen uit een GraphQL-query.
 * Gebruikt door de PEP voor veldniveau-autorisatiecontrole.
 *
 * Ondersteunt:
 *   - Geneste selection sets (recursief)
 *   - Aliassen  (alias: veldNaam → veldNaam wordt geregistreerd)
 *   - Inline fragments (... on TypeName { ... })
 *   - Fragment spreads (...fragmentName — velden worden NIET geëxtraheerd;
 *     named fragments worden server-side opgelost, niet in queries van portalen)
 *   - Argumenten (overgeslagen — identifier in argpositie is geen veldnaam)
 *   - Variabelen, directives (overgeslagen)
 *   - Query/mutation/subscription keyword + operatienaam
 *
 * Beperkingen (acceptabel voor iWlz gebruik):
 *   - Named fragments: velden van ...SpreadName worden niet geïnspecteerd.
 *     De iWlz-portalen sturen geen named fragments; inline fragments wel.
 *   - Type-context: er is geen schema-tracking. Veldnamen worden flat
 *     verzameld. Zie matrix.js voor de toelichting hierop.
 */

// ─── Tokenizer ───────────────────────────────────────────────────────────────

/**
 * Tokeniseer een GQL-querystring naar een array van tokens.
 * Strips comments en string-literals voor verwerking.
 *
 * Tokens: '{' | '}' | '(' | ')' | ':' | '...' | '@name' | '$name' | identifier
 */
function tokenize(query) {
  // Verwijder line comments (# ...)
  let q = query.replace(/#[^\n]*/g, ' ');
  // Verwijder block strings (""" ... """)
  q = q.replace(/"""[\s\S]*?"""/g, '""');
  // Verwijder reguliere string literals
  q = q.replace(/"(?:[^"\\]|\\.)*"/g, '""');

  const tokens = [];
  let i = 0;

  while (i < q.length) {
    const ch = q[i];

    // Whitespace en komma's overslaan
    if (/[\s,]/.test(ch)) { i++; continue; }

    // Fragment spread / inline fragment indicator
    if (q.slice(i, i + 3) === '...') { tokens.push('...'); i += 3; continue; }

    // Enkelteken-tokens
    if (ch === '{' || ch === '}' || ch === '(' || ch === ')' || ch === ':') {
      tokens.push(ch); i++; continue;
    }

    // Variabelen ($name)
    if (ch === '$') {
      let j = i + 1;
      while (j < q.length && /[\w]/.test(q[j])) j++;
      tokens.push(q.slice(i, j));
      i = j;
      continue;
    }

    // Directives (@name)
    if (ch === '@') {
      let j = i + 1;
      while (j < q.length && /[\w]/.test(q[j])) j++;
      tokens.push(q.slice(i, j));
      i = j;
      continue;
    }

    // Identifiers en trefwoorden
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < q.length && /[\w]/.test(q[j])) j++;
      tokens.push(q.slice(i, j));
      i = j;
      continue;
    }

    // Overige tekens (!, =, [, ], |, ...) overslaan
    i++;
  }

  return tokens;
}

// ─── Veldnamen extraheren ────────────────────────────────────────────────────

/**
 * Extraheer alle veldnamen uit een GraphQL-querystring.
 *
 * @param {string} query — GraphQL query/mutation string
 * @returns {Set<string>} — set van veldnamen (lowercase-sensitive, exact zoals in schema)
 */
function extractFieldNames(query) {
  if (!query || typeof query !== 'string') return new Set();

  const tokens = tokenize(query);
  const fields  = new Set();

  let i          = 0;
  let depth      = 0;   // { } nesting niveau
  let parenDepth = 0;   // ( ) nesting niveau (argumenten)

  while (i < tokens.length) {
    const tok = tokens[i];

    // ── Argumentenblok: alles overslaan tot matching ) ────────────────────
    if (parenDepth > 0) {
      if (tok === '(') { parenDepth++; i++; continue; }
      if (tok === ')') { parenDepth--; i++; continue; }
      i++;
      continue;
    }

    // ── Nesting bijhouden ─────────────────────────────────────────────────
    if (tok === '{') { depth++; i++; continue; }
    if (tok === '}') { depth--; i++; continue; }
    if (tok === '(') { parenDepth++; i++; continue; }

    // ── Buiten selection set (depth 0): operatiedeclaratie overslaan ──────
    // Hier staan: query/mutation/subscription keyword, operatienaam,
    // variabeledeclaraties. Geen veldnamen.
    if (depth === 0) { i++; continue; }

    // ── Binnen selection set (depth >= 1) ─────────────────────────────────

    // Fragment spread of inline fragment
    if (tok === '...') {
      i++;
      if (i < tokens.length) {
        if (tokens[i] === 'on') {
          // Inline fragment: ... on TypeName { ... }
          // Sla 'on' en de typenaam over; de { wordt door depth-tracking opgepakt
          i += 2;
        } else if (/^[A-Za-z_]/.test(tokens[i])) {
          // Named fragment spread: ...FragmentName
          // Velden van named fragments worden niet geïnspecteerd (zie JSDoc)
          i++;
        }
      }
      continue;
    }

    // Directives: @skip, @include, @deprecated — overslaan
    if (tok.startsWith('@')) { i++; continue; }

    // Variabelen in selection sets: uitzonderlijk maar veilig overslaan
    if (tok.startsWith('$')) { i++; continue; }

    // Operatietrefwoorden die toch op diepte 1 verschijnen: overslaan
    if (tok === 'query' || tok === 'mutation' || tok === 'subscription' || tok === 'fragment') {
      i++; continue;
    }

    // ── Identifier: veldnaam of alias ─────────────────────────────────────
    if (/^[A-Za-z_]/.test(tok)) {
      const nextTok = tokens[i + 1];

      if (nextTok === ':') {
        // Alias-patroon: aliasNaam: veldNaam
        // aliasNaam wordt overgeslagen, veldNaam wordt geregistreerd
        i += 2; // sla aliasNaam en ':' over
        if (i < tokens.length && /^[A-Za-z_]/.test(tokens[i])) {
          fields.add(tokens[i]);
          i++;
        }
      } else {
        // Gewone veldnaam
        fields.add(tok);
        i++;
      }
      continue;
    }

    i++;
  }

  return fields;
}

module.exports = { extractFieldNames };
