// ═══════════════════════════════════════════════════════════════════
// lean-richting-badge.js — datagestuurde richting-badge (ITEM-0152 AC-8)
// ───────────────────────────────────────────────────────────────────
// De teller "N raadpl." verdwijnt; in plaats daarvan tonen we een
// richting-badge in pijl-notatie, kleurloos (categorie/modus-labels
// blijven neutraal omlijnd; kleur is uitsluitend voor uitkomsten —
// zie lean-samenhang-plan.md §5).
//
// De afleiding is een PURE functie die de bestaande flow-velden
// `spoor`, `informerend` en `aantalRaadplegingen` leest — GEEN nieuwe
// flags. Twee tekst-maps voor de twee pagina's:
//   REFERENTIE_TEKSTMAP    — referentie-pagina, sandbox handelt
//   LOSSE_SITUATIE_TEKSTMAP — losse-situatie-pagina, leverancier handelt
//
// Beide maps hebben dezelfde vier patronen (AC-8):
//   • afnemer + aantal > 0    → "X → register · N×"
//   • afnemer + aantal === 0  → "alleen notificatie — geen raadpleging"
//   • bronhouder + !informerend → "sandbox → Y register"
//   • bronhouder + informerend  → "alleen notificatie — geen raadpleging"
//
// Voor CT-tests bestaat een aparte, eenvoudige mapping op basis van het
// `richting`-veld ('afnemer' | 'bronhouder'); die tekst is niet uit AC-8
// afgeleid (CT-tests hebben geen raadpleeg-teller of informerend-vlag).
// ═══════════════════════════════════════════════════════════════════

'use strict';

// ── Tekst-maps ───────────────────────────────────────────────────────
// Elke waarde is een template met plaatshouder ${N} voor het aantal
// raadplegingen. De template-vervanging gebeurt in `richtingTekstVoor`.

const REFERENTIE_TEKSTMAP = Object.freeze({
  afnemerMetRaadpleging:
    'zorgaanbieder (sandbox) → register · ${N}×, straks doet jouw software dit',
  afnemerZonderRaadpleging:
    'alleen notificatie, geen raadpleging',
  bronhouderRaadplegend:
    'sandbox → leveringsregister van de aanbieder',
  bronhouderInformerend:
    'alleen notificatie, geen raadpleging',
  ctAfnemer:
    'afnemer → register (CT-eis)',
  ctBronhouder:
    'bronhouder → register (CT-eis)',
});

const LOSSE_SITUATIE_TEKSTMAP = Object.freeze({
  afnemerMetRaadpleging:
    'jouw software → register · ${N}×',
  afnemerZonderRaadpleging:
    'alleen notificatie, geen raadpleging',
  bronhouderRaadplegend:
    'sandbox → jouw leveringsregister',
  bronhouderInformerend:
    'alleen notificatie, geen raadpleging',
});

// ── Pure afleidingsfunctie ───────────────────────────────────────────
// `flow` is het records uit /api/flowtest/flows:
//   { spoor: 'afnemer' | 'bronhouder', informerend: boolean,
//     aantalRaadplegingen: number, ... }
// `tekstMap` is een van bovenstaande maps.
function richtingTekstVoor(flow, tekstMap) {
  if (!flow || !tekstMap) return '';
  const spoor = flow.spoor === 'bronhouder' ? 'bronhouder' : 'afnemer';
  const informerend = !!flow.informerend;
  const n = Number.isFinite(flow.aantalRaadplegingen) ? flow.aantalRaadplegingen : 0;

  let template;
  if (spoor === 'afnemer') {
    template = n > 0 ? tekstMap.afnemerMetRaadpleging : tekstMap.afnemerZonderRaadpleging;
  } else {
    template = informerend ? tekstMap.bronhouderInformerend : tekstMap.bronhouderRaadplegend;
  }
  return String(template || '').replace('${N}', String(n));
}

// CT-tests: eenvoudig op basis van richting-veld. Geen raadpleeg-teller.
// De keuzemap kan de referentie-map zijn (ctAfnemer / ctBronhouder), of
// een minimalistische fallback als de tekst-map die sleutels niet heeft.
function richtingTekstVoorCt(ct, tekstMap) {
  if (!ct || !tekstMap) return '';
  const richting = ct.richting === 'bronhouder' ? 'bronhouder' : 'afnemer';
  if (richting === 'afnemer') return tekstMap.ctAfnemer || 'afnemer → register';
  return tekstMap.ctBronhouder || 'bronhouder → register';
}

// ── Export ────────────────────────────────────────────────────────────
if (typeof window !== 'undefined') {
  window.LeanRichtingBadge = {
    REFERENTIE_TEKSTMAP,
    LOSSE_SITUATIE_TEKSTMAP,
    richtingTekstVoor,
    richtingTekstVoorCt,
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    REFERENTIE_TEKSTMAP,
    LOSSE_SITUATIE_TEKSTMAP,
    richtingTekstVoor,
    richtingTekstVoorCt,
  };
}
