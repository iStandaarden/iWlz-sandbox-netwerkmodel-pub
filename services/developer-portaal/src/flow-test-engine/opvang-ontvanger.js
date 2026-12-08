// ═══════════════════════════════════════════════════════════════════
// opvang-ontvanger.js — Buffer voor opgevangen leverancier-requests
// (ITEM-0077 Fase 2 — AC 7)
// ───────────────────────────────────────────────────────────────────
// PEP `/br-opvang/graphql` verstuurt na elke opgevangen leverancier-request
// een fire-and-forget POST met `{ agb, register, request, response,
// capturedAt }` naar deze module (via `/api/opvang/ontvang-request`). De
// opvang-runner (ITEM-0077 Fase 4) leest daaruit met `wachtOpOpvang` en
// past `correlatieVar` + `variantHerkenner` toe uit de flow-definitie.
//
// Ontwerp-invarianten (QA-refinement):
//
//   - **GAP-1 opgelost:** Buffer is gekeyd op AGB alleen. PEP kent
//     `correlatieVar` NIET — die kennis leeft in de flow-definitie. De
//     runner geeft `{ correlatieVar, correlatieWaarde, vanafIndex }` mee
//     aan `wachtOpOpvang`; de buffer zoekt intern in de FIFO-lijst.
//
//   - **GAP-2 opgelost:** Stap 1 en stap 2 van FLOW-ZA-01 gebruiken dezelfde
//     `correlatieWaarde` (bemiddelingspecificatieID uit de trigger). Zonder
//     consume-mechanisme zou stap 2 dezelfde entry als stap 1 krijgen. De
//     buffer markeert een entry als `verwerkt=true` bij match, en de runner
//     houdt `cursorIndex` bij zodat stap N+1 alleen entries na de cursor
//     ziet.
//
//   - **GAP-3 opgelost:** Capture-hook in PEP wordt ná de proxy-response
//     afgevuurd (zie `services/pep/src/opvang-capture.js`). De request-body
//     hier bevat dus altijd zowel `request` als `response`.
//
// De buffer is module-scoped state (net als notificatie-ontvanger). `reset-
// Buffer()` geeft clean-slate voor unit-tests; productie roept `reset-
// Buffer()` per opvang-run aan om cross-run vervuiling te voorkomen.
// ═══════════════════════════════════════════════════════════════════

'use strict';

// perAgb: Map<agb, Array<{ request, response, capturedAt, verwerkt }>>
// FIFO op aankomsttijdstip. `verwerkt` markeert een reeds gematchte entry
// zodat stap-collisions op dezelfde correlatiesleutel niet dubbel matchen.
const perAgb = new Map();

/**
 * Voeg een opvang-entry toe aan de FIFO-lijst voor deze AGB. Geen kennis
 * van `correlatieVar` — die wordt door de runner toegepast via `wachtOp-
 * Opvang`.
 *
 * @param {string} agb    — AGB-code uit JWT sub-claim (mag null zijn: entry
 *                          wordt dan bewust NIET opgeslagen; PEP-capture-hook
 *                          zal altijd een agb hebben, maar een defect token
 *                          moet niet crashen).
 * @param {object} entry  — { request, response, capturedAt } (vorm van
 *                          PEP `bouwCaptureEntry`; `verwerkt` wordt hier
 *                          toegevoegd).
 * @returns {object|null} — De opgeslagen entry incl. `verwerkt: false`,
 *                          of null als agb ontbreekt.
 */
function bewaarOpvangEntry(agb, entry) {
  if (!agb || typeof agb !== 'string') return null;
  if (!entry || typeof entry !== 'object') return null;
  const opgeslagen = {
    request:    entry.request || {},
    response:   entry.response || {},
    capturedAt: entry.capturedAt || new Date().toISOString(),
    verwerkt:   false,
  };
  if (!perAgb.has(agb)) perAgb.set(agb, []);
  perAgb.get(agb).push(opgeslagen);
  return opgeslagen;
}

/**
 * Zoek synchroon in de buffer naar de eerste niet-verwerkte entry ≥ vanaf-
 * Index die matcht op `entry.request.variables[correlatieVar] === correlatie-
 * Waarde`. Markeert de gevonden entry als `verwerkt: true`. Retourneert
 * `{ entry, index }` of null.
 *
 * @param {string} agb
 * @param {object} opts
 * @param {string} opts.correlatieVar
 * @param {*}      opts.correlatieWaarde
 * @param {number} [opts.vanafIndex=0]
 * @returns {{entry: object, index: number} | null}
 */
function zoekOnverwerkteMatch(agb, { correlatieVar, correlatieWaarde, vanafIndex = 0 }) {
  const lijst = perAgb.get(agb);
  if (!lijst) return null;
  for (let i = Math.max(0, vanafIndex); i < lijst.length; i++) {
    const e = lijst[i];
    if (e.verwerkt) continue;
    const waarde = e.request?.variables?.[correlatieVar];
    if (waarde === correlatieWaarde) {
      e.verwerkt = true;
      return { entry: e, index: i };
    }
  }
  return null;
}

/**
 * Poll-promise die op de buffer wacht tot een matchende entry aankomt of
 * het tijdvenster verstrijkt. 25 ms poll-interval (gelijk aan notificatie-
 * ontvanger).
 *
 * @param {string} agb
 * @param {object} opts
 * @param {string} opts.correlatieVar
 * @param {*}      opts.correlatieWaarde
 * @param {number} [opts.vanafIndex=0]
 * @param {number} [opts.tijdvensterMs=5000]
 * @param {number} [opts.pollMs=25]
 * @returns {Promise<{entry, index} | null>}
 */
function wachtOpOpvang(agb, {
  correlatieVar,
  correlatieWaarde,
  vanafIndex = 0,
  tijdvensterMs = 5000,
  pollMs = 25,
}) {
  return new Promise(resolve => {
    // Eerst synchroon zoeken — een reeds aanwezige entry hoeft niet te wachten.
    const nu = zoekOnverwerkteMatch(agb, { correlatieVar, correlatieWaarde, vanafIndex });
    if (nu) return resolve(nu);
    const einde = Date.now() + tijdvensterMs;
    const timer = setInterval(() => {
      const m = zoekOnverwerkteMatch(agb, { correlatieVar, correlatieWaarde, vanafIndex });
      if (m) {
        clearInterval(timer);
        return resolve(m);
      }
      if (Date.now() >= einde) {
        clearInterval(timer);
        return resolve(null);
      }
    }, pollMs);
  });
}

/**
 * Leeg de hele buffer. Wordt door de opvang-runner aan het begin van elke
 * run aangeroepen om cross-run vervuiling te voorkomen.
 */
function resetBuffer() {
  perAgb.clear();
}

/**
 * Debug-helper: retourneer alle entries voor een AGB (inclusief `verwerkt`-
 * status). Wordt door tests en UI gebruikt om buffer-inhoud te inspecteren.
 */
function inspectBuffer(agb) {
  if (!agb) {
    const alles = {};
    for (const [k, v] of perAgb.entries()) alles[k] = v.slice();
    return alles;
  }
  const lijst = perAgb.get(agb);
  return lijst ? lijst.slice() : [];
}

/**
 * Express-handler voor `POST /api/opvang/ontvang-request`. Extraheert `agb`
 * uit de body en delegeert naar `bewaarOpvangEntry`. Antwoordt altijd HTTP
 * 200 (fire-and-forget bij afzender-zijde; ontvanger antwoordt idem).
 */
function handler(req, res) {
  const body = req.body || {};
  const agb = body.agb;
  bewaarOpvangEntry(agb, {
    request:    body.request,
    response:   body.response,
    capturedAt: body.capturedAt,
  });
  return res.status(200).json({ ok: true });
}

/**
 * Mount op een Express-app. Default-pad `/api/opvang/ontvang-request` komt
 * overeen met de default OPVANG_ONTVANGER_URL in PEP.
 */
function mount(app, pad = '/api/opvang/ontvang-request') {
  app.post(pad, handler);
  return { pad, handler };
}

module.exports = {
  bewaarOpvangEntry,
  wachtOpOpvang,
  resetBuffer,
  inspectBuffer,
  handler,
  mount,
  // exposed voor unit-tests van zoek-strategie
  _zoekOnverwerkteMatch: zoekOnverwerkteMatch,
};
