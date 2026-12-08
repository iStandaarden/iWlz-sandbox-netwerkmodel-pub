// ═══════════════════════════════════════════════════════════════════
// stubs.js — Gefaked-modus stubs voor de flow-test-engine (ITEM-0073)
// ───────────────────────────────────────────────────────────────────
// Hergebruikt de RFC0014-conforme stub-token en stub-adresboek-entry
// uit de conformiteits-checker-harness (ITEM-0072). Duplicatie voorkomen
// door direct te re-exporteren. Als de harness later gestript wordt,
// blijft deze module een dunne facade en kan hij zonder impact lokaal
// worden vervangen.
// ═══════════════════════════════════════════════════════════════════

'use strict';

// Direct hergebruik van conformiteits-checker/stubs.js.
// - fakedToken(...) — spec-conform RFC0014 §4.1.4.1 payload
// - fakedAdresboekEntry(...) — spiegelbeeld van iwlz_services.json-entry
// - fakedPepResponse(...) — kale GraphQL-response-vorm
const gedeeld = require('../conformiteits-checker/stubs');

module.exports = {
  fakedToken:          gedeeld.fakedToken,
  fakedAdresboekEntry: gedeeld.fakedAdresboekEntry,
  fakedPepResponse:    gedeeld.fakedPepResponse,
  fakedNestedJwt:      gedeeld.fakedNestedJwt,
  base64url:           gedeeld.base64url,
};
