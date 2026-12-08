'use strict';
/**
 * routing.js — PEP-routing-helpers (ITEM-0048 fase 3, VOLG-E6; ITEM-0070 fase A)
 *
 * Bevat drie pure functies die de PEP-routing afhandelen:
 *
 *   - `resolveRegisterTarget(register, env)` — bepaalt de upstream-URL voor een
 *     register-route. PRIMAIR routing-mechanisme voor `/ir/graphql`, `/br/graphql`,
 *     `/lr/graphql` (URL-pad → register-URL via env-vars). Vervangt het oude
 *     aud-claim-als-targetUrl-pad dat een PEP→PEP-loop opleverde bij sandbox-
 *     tokens met `audience=http://pep:4004/<reg>/graphql` (zie ITEM-0048 fase 2).
 *
 *   - `resolveMockTarget(register, env)` — bepaalt de mock-URL voor de lean-
 *     sandbox-routes `/ir-mock/graphql`, `/br-mock/graphql`, `/lr-mock/graphql`
 *     (ITEM-0070). Analoog aan `resolveRegisterTarget` maar wijst naar de
 *     developer-portaal-mock (ITEM-0069) i.p.v. het echte register. De volledige
 *     token+PDP+veld-autorisatie-keten blijft ongewijzigd; alleen de laatste
 *     hop (proxyRequest) wijkt af. Het `audience`-veld in het AuthZEN-bericht
 *     blijft de echte register-URL (via `resolveRegisterTarget`) zodat scope-
 *     en PDP-evaluatie identiek verlopen aan de echte routes.
 *
 *   - `audWijstNaarPep(aud)` — loop-detectie voor de notificatie-route. Voorkomt
 *     dat een notificatie met `aud` naar PEP zelf via PEP terug naar PEP wordt
 *     doorgestuurd (recursieve loop). Wordt ook gebruikt als policy-anomaly-
 *     signaal op de register-routes (defense-in-depth).
 *
 * Alle functies zijn unit-testbaar (zie routing.test.js).
 */

/**
 * Resolveer de upstream register-URL voor een PEP-route op basis van URL-pad.
 *
 * @param {string} register — 'indicatieregister' | 'bemiddelingsregister' | 'leveringsregister'
 * @param {object} [env]    — process.env-equivalent (default: process.env)
 * @returns {string|null}   — Volledige upstream-URL of null bij onbekend register.
 */
function resolveRegisterTarget(register, env = process.env) {
  const map = {
    indicatieregister:    env.INDICATIEREGISTER_URL    || 'http://indicatieregister:4001/graphql',
    bemiddelingsregister: env.BEMIDDELINGSREGISTER_URL || 'http://bemiddelingsregister:3003/graphql',
    leveringsregister:    env.LEVERINGSREGISTER_URL    || 'http://leveringsregister:3006/graphql',
  };
  return map[register] || null;
}

/**
 * Resolveer de mock-target-URL voor een PEP mock-route (ITEM-0070 fase A).
 *
 * De mock-routes `/ir-mock/graphql`, `/br-mock/graphql`, `/lr-mock/graphql`
 * doorlopen dezelfde middleware-keten als de echte routes (mTLS, token,
 * scope-check, PDP versie-B boxcar, veldniveau-autorisatie) maar forwarden
 * na afloop naar de developer-portaal-mock (ITEM-0069) i.p.v. het echte
 * register. Zo krijgt de lean GraphQL Playground in PEP-modus dezelfde
 * fixture-data als in mock-modus, mét de volledige token+PEP+autorisatie-
 * keten.
 *
 * @param {string} register — 'indicatieregister' | 'bemiddelingsregister' | 'leveringsregister'
 * @param {object} [env]    — process.env-equivalent (default: process.env)
 * @returns {string|null}   — Volledige mock-URL of null bij onbekend register.
 */
function resolveMockTarget(register, env = process.env) {
  const map = {
    indicatieregister:    env.MOCK_INDICATIEREGISTER_URL    || 'http://developer-portaal:3010/mock/ir/graphql',
    bemiddelingsregister: env.MOCK_BEMIDDELINGSREGISTER_URL || 'http://developer-portaal:3010/mock/br/graphql',
    leveringsregister:    env.MOCK_LEVERINGSREGISTER_URL    || 'http://developer-portaal:3010/mock/lr/graphql',
  };
  return map[register] || null;
}

/**
 * Detecteert of een aud-claim naar PEP zelf wijst.
 *
 * Een aud-claim die naar PEP zelf wijst is geldig voor de register-routes
 * (caller presenteert token aan PEP en geeft `audience=http://pep:4004/<reg>/graphql`
 * mee bij token-aanvraag — conform RFC0014 §4.1.3). Maar bij gebruik als
 * `targetUrl` van een downstream proxy-call ontstaat een recursieve PEP→PEP-
 * loop (zonder Authorization-header op de tweede hop → 401).
 *
 * Heuristiek: hostname is exact `pep` (Docker-netwerk-naam) of `localhost`/
 * `127.0.0.1` op poort 4004 (PEP-host-binding). Een willekeurige externe URL
 * die toevallig pad `/notificatie` heeft (bijv. `koppelpunt.iwlz.nl`) is GEEN
 * loop-poging — de pad-check alleen is dus te breed.
 *
 * @param {string} aud — JWT aud-claim (URL-string)
 * @returns {boolean}
 */
function audWijstNaarPep(aud) {
  if (typeof aud !== 'string' || !aud) return false;
  try {
    const url = new URL(aud);
    // Docker-netwerk-hostname is exact "pep".
    if (url.hostname === 'pep') return true;
    // Lokale host-binding van PEP (PEP_HOST_PORT default 4004).
    const pepHostPort = process.env.PEP_HOST_PORT || '4004';
    if ((url.hostname === 'localhost' || url.hostname === '127.0.0.1')
        && url.port === pepHostPort) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

module.exports = { resolveRegisterTarget, resolveMockTarget, audWijstNaarPep };
