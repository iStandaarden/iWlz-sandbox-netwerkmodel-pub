// ═══════════════════════════════════════════════════════════════════
// nav-profielen.js — zijbalk-initialisatie
// ───────────────────────────────────────────────────────────────────
// De sandbox kent één profiel: de leveranciersroute ("lean"). Alle
// nav-items staan direct in public/index.html (.sidebar-lean); er is
// geen profiel-schakelaar en niets wordt verborgen.
//
// Een pagina toevoegen aan de zijbalk:
//   1. public/pages/<naam>.html (+ optioneel public/js/<naam>.js met
//      een functie init_<naam_met_underscores>)
//   2. een <button class="nav-item nav-lean" data-page="<naam>"> in
//      public/index.html
//
// Dit bestand actualiseert bij het laden het zijbalk-vinkje bij
// "Software aansluiten" (lean-vinkje.js moet vóór dit bestand laden).
// ═══════════════════════════════════════════════════════════════════

(function () {
  function init() {
    if (window.LeanVinkje && typeof window.LeanVinkje.actualiseer === 'function') {
      window.LeanVinkje.actualiseer();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
