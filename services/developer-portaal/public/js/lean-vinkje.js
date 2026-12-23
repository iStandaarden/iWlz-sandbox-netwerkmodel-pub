// ═══════════════════════════════════════════════════════════════════
// lean-vinkje.js — telling + zijbalk-vinkje voor station 1 (ITEM-0150
// herwerk-ronde punt 1+2)
// ───────────────────────────────────────────────────────────────────
// Structurele waarborg voor station 1 én het zijbalk-vinkje naast
// "Software aansluiten":
//
// WAT TELT ALS LEVERANCIER-ACTIE?
// Een registratie waarvan het `externNotificatieEndpoint` naar een
// echte leverancier-applicatie wijst. GEEN leverancier-aansluiting is
// alleen een endpoint dat naar de SANDBOX-KERN wijst: de sandbox-
// ontvanger (`developer-portaal`) waar de sandbox notificaties zelf
// opvangt, plus de sandbox-eigen voorzieningen (`adresboek`, `pep`,
// `pdp`, de registers, de sandbox-eigen portalen).
//
// Elke andere host telt als leverancier-aansluiting, ook een docker-
// hostnaam van leverancier-software die zelf in een container draait.
//
// Deze afspraak vervangt géén herkomst-kenmerk in de store (die bestaat
// niet en zou een schema-migratie vergen); ze is bewust een URL-host-
// gebaseerde heuristiek.
//
// Deze module wordt geladen VÓÓR nav-profielen.js zodat elke pagina op
// bootstrap het vinkje kan actualiseren (feit-gebaseerd, zelfde bron
// als station 1). aan-de-slag.js hergebruikt de helpers voor station 1.
// ═══════════════════════════════════════════════════════════════════

'use strict';

// Sandbox-KERN-hostnamen: de sandbox-ontvanger + de sandbox-eigen
// voorzieningen. Endpoints hierop tellen NIET als leverancier-actie.
const SANDBOX_INTERNE_HOSTS = new Set([
  'developer-portaal',
  'adresboek',
  'auth-server',
  'pep',
  'pdp',
  'bemiddelingsregister',
  'indicatieregister',
  'leveringsregister',
  'zorgaanbieder-portaal',
]);

/**
 * Bepaalt of een notificatie-endpoint als leverancier-aansluiting telt.
 * Alleen endpoints naar de sandbox-kern (`SANDBOX_INTERNE_HOSTS`) tellen
 * NIET; elke andere host telt als leverancier.
 *
 * @param {string|null|undefined} url
 * @returns {boolean}
 */
function isLeverancierEndpoint(url) {
  if (typeof url !== 'string' || !url) return false;
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    return false;
  }
  if (!host) return false;
  if (SANDBOX_INTERNE_HOSTS.has(host)) return false;
  return true;
}

/**
 * Filter en tel AGB-overzicht-entries die een VOLLEDIGE leverancier-
 * aansluiting zijn. Staat de schakelaar *Leveringsregister* uit, dan volstaat
 * het notificatie-endpoint: de LR-stappen worden dan overgeslagen en een
 * LR-adres is niet nodig. Staat hij aan, dan zijn er TWEE adressen nodig: een notificatie-endpoint (waar de sandbox de leverancier
 * notificeert) én een LR-raadpleegadres (de leverancier is bronhouder van
 * het Leveringsregister en beantwoordt raadpleegvragen). Een AGB telt dan
 * pas als aangesloten wanneer BEIDE endpoints naar een echte leverancier
 * wijzen. Zo blijft de teller consistent met de "Notificatie ✓ · LR ✓"-
 * indicator in de onboarding-tabel: een rij met "LR —" telt niet mee.
 *
 * @param {Array<{externNotificatieEndpoint?:string|null, externRegisterEndpoint?:string|null}>} agbs
 * @param {boolean} [lrAan=true] — stand van de schakelaar *Leveringsregister*
 * @returns {number}
 */
function telLeverancierAgbs(agbs, lrAan = true) {
  if (!Array.isArray(agbs)) return 0;
  let n = 0;
  for (const a of agbs) {
    if (!a) continue;
    if (!isLeverancierEndpoint(a.externNotificatieEndpoint)) continue;
    if (lrAan && !isLeverancierEndpoint(a.externRegisterEndpoint)) continue;
    n++;
  }
  return n;
}

/**
 * Lees de stand van de schakelaar *Leveringsregister*. Bij een fout `true`:
 * dan geldt de strenge telling en verschijnt er nooit onterecht een vinkje.
 *
 * @param {Function} [fetchFn]  — optioneel; test-injectie voor `fetch`
 * @returns {Promise<boolean>}
 */
async function haalLrAan(fetchFn) {
  try {
    const r = await (fetchFn || fetch)('/api/modus/lr-switch', { headers: { Accept: 'application/json' } });
    if (!r || !r.ok) return true;
    const j = await r.json();
    return !(j && j.lrAan === false);
  } catch {
    return true;
  }
}

/**
 * Fetch /api/modus/overzicht en werk het zijbalk-vinkje bij op basis van
 * het aantal echte leverancier-aansluitingen. Idempotent en veilig bij
 * ontbrekend DOM-element.
 *
 * @param {Function} [fetchFn]  — optioneel; test-injectie voor `fetch`
 */
async function actualiseerLeanVinkje(fetchFn) {
  if (typeof document === 'undefined') return;
  const vink = document.querySelector('[data-lean-vinkje="onboarding-leverancier"]');
  if (!vink) return;
  const doFetch = fetchFn || (typeof fetch === 'function' ? fetch : null);
  if (!doFetch) return;
  try {
    const r = await doFetch('/api/modus/overzicht', {
      headers: { Accept: 'application/json' },
    });
    if (!r || !r.ok) {
      vink.hidden = true;
      return;
    }
    const j = await r.json();
    const n = telLeverancierAgbs(j && j.agbs, await haalLrAan(doFetch));
    vink.hidden = n === 0;
  } catch {
    vink.hidden = true;
  }
}

// ── Browser export ────────────────────────────────────────────────────
if (typeof window !== 'undefined') {
  window.LeanVinkje = {
    isLeverancierEndpoint,
    telLeverancierAgbs,
    haalLrAan,
    actualiseer: actualiseerLeanVinkje,
    SANDBOX_INTERNE_HOSTS,
  };
}

// ── Node/CommonJS export voor unit-tests ─────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    isLeverancierEndpoint,
    telLeverancierAgbs,
    haalLrAan,
    actualiseerLeanVinkje,
    SANDBOX_INTERNE_HOSTS,
  };
}
