// ═══════════════════════════════════════════════════════════════════
// lean-tooltip.js — gedeelde bronhouder-tooltip (ITEM-0154 AC-B5 herwerk)
// ───────────────────────────────────────────────────────────────────
// Kort verhaal: elke "sandbox → jouw register"-vermelding op de lean-
// pagina's krijgt dezelfde bronhouder-uitleg als title-attribuut. De
// canonieke zin en de applicatie-functie leven op één plek zodat elk
// nieuw element met `data-bronhouder-tooltip="sandbox-naar-jouw-register"`
// automatisch dezelfde tekst krijgt.
//
// Consumers:
//   • public/js/test-adresboek.js   → roept aan in init_test_adresboek
//   • public/js/onboarding-leverancier.js → roept aan in init_onboarding_leverancier
//
// SPA-loader-conventie: dit script wordt in index.html pre-loaded (net
// als lean-vinkje.js) zodat window.LeanTooltip beschikbaar is voordat
// een pagina-init draait.
//
// Node/test-export: hetzelfde patroon als lean-vinkje.js (module.exports
// + window-export met dubbele guard). Unit-test in
// src/lean-tooltip.test.js voedt de functie een DOM-stub.
// ═══════════════════════════════════════════════════════════════════

'use strict';

/**
 * De canonieke bronhouder-uitleg — één zin, wordt overal als title-tekst
 * gebruikt. Spec-anker: Architectuur.md §Bronhouderschap ("de deelnemer
 * met de rol Zorgaanbieder is bronhouder van het Zorgleveringregister")
 * en de bronhouder-rol impliceert het BEANTWOORDEN van raadplegingen,
 * niet het uitvoeren daarvan. Zin is spec-conform: leverancier is
 * bronhouder, sandbox is raadpleger (identiek aan het zorgkantoor in
 * productie). Aligneert met de AC-A1-alinea op de aansluit-pagina.
 */
const BRONHOUDER_TOOLTIP =
  'Jij bent bronhouder van het Leveringsregister; de sandbox raadpleegt ' +
  'jouw register, zoals het zorgkantoor dat in productie doet.';

/**
 * Zet het title-attribuut op elke node binnen `root` (default document)
 * die het attribuut `data-bronhouder-tooltip="sandbox-naar-jouw-register"`
 * draagt en nog geen title heeft. Idempotent en veilig bij ontbrekende
 * DOM (Node-context zonder document → no-op).
 *
 * @param {ParentNode|Document|null} [root]
 * @returns {number}  aantal nodes waarop een title is gezet
 */
function pasBronhouderTooltipToe(root) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope || typeof scope.querySelectorAll !== 'function') return 0;
  const nodes = scope.querySelectorAll('[data-bronhouder-tooltip="sandbox-naar-jouw-register"]');
  let n = 0;
  for (const node of nodes) {
    if (typeof node.getAttribute !== 'function' || typeof node.setAttribute !== 'function') continue;
    if (!node.getAttribute('title')) {
      node.setAttribute('title', BRONHOUDER_TOOLTIP);
      n++;
    }
  }
  return n;
}

// ── Browser export ────────────────────────────────────────────────────
if (typeof window !== 'undefined') {
  window.LeanTooltip = {
    BRONHOUDER_TOOLTIP,
    pasBronhouderTooltipToe,
  };
}

// ── Node/CommonJS export voor unit-tests ─────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    BRONHOUDER_TOOLTIP,
    pasBronhouderTooltipToe,
  };
}
