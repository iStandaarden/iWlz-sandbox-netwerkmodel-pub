// ═══════════════════════════════════════════════════════════════════
// bronhouder-luister-sessie.js — Aan/uit-schakelaar voor de Zone-2
//                                 luister-sessie (ITEM-0096).
// ───────────────────────────────────────────────────────────────────
// Vervangt het vaste 15 s-tijdvenster van `POST /api/bronhouder/run`
// door een door de user gestuurde start/stop-sessie. De user klikt
// "Luister-sessie starten", stuurt op zijn eigen moment een geldige
// bronhouder-notificatie, ziet het driedelige resultaat verschijnen en
// klikt zelf "Stop luisteren". Een veiligheids-timeout van 4 uur sluit
// vergeten sessies af (lazy expiry — geen actieve timer). Gelijk aan
// het ketenreis-venster (`flow-test-engine/reis-sessie.js`); ITEM-0178
// Deel C — was 10 minuten, te kort voor echte leverancier-software.
//
// Architectuur (QA-geverifieerd, zie qa-refinement ITEM-0096):
//   - Sessie-state per AGB: één entry per AGB in een Map.
//   - `volgendeIndex` is de cursor op de FIFO-buffer per AGB in
//     `bronhouder-ontvanger.js#perAgb`. Bij start wordt hij op de huidige
//     bufferlengte gezet — pre-sessie-notificaties worden overgeslagen.
//   - Bij een status-poll: als `buffer.length > volgendeIndex` is er een
//     nieuwe notificatie. We hogen de cursor op VÓÓR de await om double-
//     evaluation bij near-concurrent polls te voorkomen (QA-tip).
//   - We roepen `voerBronhouderRunUit` aan met een SYNTHETISCHE ontvanger
//     die de buffer-entry direct teruggeeft (geen wacht). Het injection-
//     point `ctx.ontvanger` uit `bronhouder-runner.js:368` blijft
//     ongewijzigd — de runner-code raken we niet aan.
//   - Sessie blijft "gewapend" na een ontvangen notificatie; een tweede
//     notificatie op de volgende buffer-index wordt eveneens geëvalueerd.
//   - 4-uur-timeout (ITEM-0178 Deel C): server-side `stopAt` = now + 4 h.
//     Bij poll na `stopAt` → status 'verlopen' + sessie opruimen. Gelijk
//     aan het ketenreis-venster in `reis-sessie.js`; het te-korte
//     10-minuten-venster uit ITEM-0096 was in de praktijk niet werkbaar
//     voor echte leverancier-software (compileren, deployen, triggeren).
//   - Dubbele start voor dezelfde AGB: reset (overschrijven), conform AC-7.
//
// Modus-schakelaar (ITEM-0094) coëxistentie:
//   - `schakelRegisterNaarExtern(agb)` wordt eenmalig aangeroepen bij
//     start (in server.js). Stop/verloop zetten het adresboek-record
//     NIET terug (AC-17). QA bevestigde dat `_REGISTER_TST` en
//     `_NOTIFICATIE_TST` gescheiden zijn en Zone-1 runs op de virtuele
//     AGB draaien — de referentie/extern-records raken elkaar niet.
//
// Buiten scope (per PO):
//   - Persistentie over server-herstart (in-memory volstaat voor LEAN).
//   - Meerdere gelijktijdige sessies voor dezelfde AGB met lock-mechaniek.
//   - Teardown van adresboek-routing bij stop/verloop.
// ═══════════════════════════════════════════════════════════════════

'use strict';

// ITEM-0178 Deel C — was 10 * 60 * 1000 (10 minuten). Nu 4 uur, gelijk
// aan `SESSIE_DUUR_MS` in `flow-test-engine/reis-sessie.js`. Zonder deze
// verhoging valt de luister-sessie voor echte leverancier-software voor-
// tijdig om (compileren + deployen + triggeren duurt vaak langer dan
// 10 min). Lazy expiry blijft ongewijzigd (geen actieve timer).
const SESSIE_DUUR_MS = 4 * 60 * 60 * 1000; // 4 uur (AC-15).

// Map<agb, sessie>. Sleutel = leverancier-AGB (string).
// sessie = {
//   flowId,
//   startedAt,       // epoch-ms
//   stopAt,          // epoch-ms (start + SESSIE_DUUR_MS)
//   volgendeIndex,   // cursor op perAgb-buffer
//   resultaten: [],  // array van driedelige records
//   status,          // 'luisteren' | 'gestopt' | 'verlopen'
//   bezig,           // vlag: er loopt een evaluatie
// }
const sessies = new Map();

/**
 * Start een luister-sessie voor de opgegeven AGB. Als er al een sessie
 * bestaat voor deze AGB, wordt hij overschreven (AC-7).
 *
 * ITEM-0209 — `fixtureRef` + `virtueleZaAgb` zijn optioneel: wanneer
 * meegegeven bewaart de sessie ze zodat de `/status`-handler bij elke
 * poll dezelfde geparametriseerde flow kan reconstrueren (i.p.v. de
 * default-registratie). Zonder deze velden blijft de bestaande semantiek.
 *
 * @param {{agb: string, flowId: string, bufferLengte: number, nu?: number,
 *          fixtureRef?: string, virtueleZaAgb?: string}} opts
 * @returns {{status:'luisteren', agb:string}}
 */
function startSessie({ agb, flowId, bufferLengte, nu, fixtureRef, virtueleZaAgb }) {
  if (!agb || typeof agb !== 'string') {
    throw new Error('startSessie: agb (string) verplicht');
  }
  if (!flowId || typeof flowId !== 'string') {
    throw new Error('startSessie: flowId (string) verplicht');
  }
  const t = typeof nu === 'number' ? nu : Date.now();
  const startIndex = Number.isInteger(bufferLengte) && bufferLengte >= 0 ? bufferLengte : 0;
  sessies.set(agb, {
    flowId,
    // ITEM-0209 — casus-parametrisatie voor `/status`-reconstructie.
    fixtureRef:    typeof fixtureRef === 'string' && fixtureRef.trim() !== ''
                   ? fixtureRef : null,
    virtueleZaAgb: typeof virtueleZaAgb === 'string' && virtueleZaAgb.trim() !== ''
                   ? virtueleZaAgb : null,
    startedAt:     t,
    stopAt:        t + SESSIE_DUUR_MS,
    volgendeIndex: startIndex,
    resultaten:    [],
    status:        'luisteren',
    bezig:         false,
  });
  return { status: 'luisteren', agb };
}

/**
 * Stop de sessie handmatig. Volgende polls retourneren 'gestopt'.
 *
 * @param {string} agb
 * @returns {{status:'gestopt', agb:string} | null} null als er geen sessie was.
 */
function stopSessie(agb) {
  const s = sessies.get(agb);
  if (!s) return null;
  s.status = 'gestopt';
  return { status: 'gestopt', agb };
}

/**
 * Verwijder een sessie-entry (bijvoorbeeld na verloop).
 * @param {string} agb
 */
function verwijderSessie(agb) {
  sessies.delete(agb);
}

/**
 * Lees de sessie voor testen/inspectie.
 * @param {string} agb
 */
function leesSessie(agb) {
  return sessies.get(agb) || null;
}

/**
 * Bepaal de statuspoll-uitkomst voor een AGB. Deze functie beslist ALLEEN
 * over toestand-transities die geen evaluatie nodig hebben (verlopen,
 * gestopt, geen-nieuwe-notificatie). Zij muteert eventueel `volgendeIndex`
 * NIET zelf — de aanroeper doet dat vóór de await van `voerBronhouderRunUit`
 * om double-evaluation te voorkomen.
 *
 * Retourneert een object met een van deze vormen:
 *   { soort: 'geen-sessie' }
 *   { soort: 'verlopen',  agb }
 *   { soort: 'gestopt',   agb, resultaten }
 *   { soort: 'nieuwe-notificatie', agb, index, sessie }
 *   { soort: 'wachten',   agb, resultaten }
 *
 * @param {{agb:string, bufferLengte:number, nu?:number}} opts
 */
function bepaalPollResultaat({ agb, bufferLengte, nu }) {
  const s = sessies.get(agb);
  if (!s) return { soort: 'geen-sessie' };
  const t = typeof nu === 'number' ? nu : Date.now();
  if (s.status === 'gestopt') {
    return { soort: 'gestopt', agb, resultaten: s.resultaten.slice() };
  }
  if (t >= s.stopAt) {
    // Lazy expiry: sessie is verlopen. Ruim op.
    sessies.delete(agb);
    return { soort: 'verlopen', agb };
  }
  if (s.bezig) {
    // Een parallelle poll evalueert nu al. Deze poll rapporteert wat er is.
    return { soort: 'wachten', agb, resultaten: s.resultaten.slice() };
  }
  if (bufferLengte > s.volgendeIndex) {
    return { soort: 'nieuwe-notificatie', agb, index: s.volgendeIndex, sessie: s };
  }
  return { soort: 'wachten', agb, resultaten: s.resultaten.slice() };
}

/**
 * Markeer de sessie als "bezig" en verhoog `volgendeIndex` VÓÓR de
 * evaluatie. Aanroeper moet daarna `voegResultaatToe` aanroepen met het
 * record. Twee near-concurrent polls op dezelfde index zien dan verschillende
 * `volgendeIndex`-waarden.
 *
 * @param {string} agb
 */
function reserveerEvaluatie(agb) {
  const s = sessies.get(agb);
  if (!s) return;
  s.bezig = true;
  s.volgendeIndex += 1;
}

/**
 * Voeg een evaluatie-record toe en zet `bezig` weer op false. Als de
 * sessie tussentijds is gestopt of verlopen, wordt het record alsnog
 * bewaard maar de status blijft ongewijzigd — de UI ziet de terminal
 * status via de volgende poll.
 */
function voegResultaatToe(agb, record) {
  const s = sessies.get(agb);
  if (!s) return;
  s.resultaten.push(record);
  s.bezig = false;
}

/**
 * Maak een synthetische ontvanger die bij aanroep ONMIDDELLIJK de entry
 * uit de FIFO-buffer op `index` teruggeeft. Geen polling, geen wacht. Zo
 * hergebruiken we `voerBronhouderRunUit` (bronhouder-runner.js) zonder de
 * runner-code aan te raken.
 *
 * ITEM-0156 — bij meerdere opeenvolgende aanroepen (multi-trigger flows
 * zoals S7-VERZOEK) advanceren we de cursor intern zodat elke sub-run
 * de VOLGENDE buffer-entry pakt i.p.v. dezelfde. Voor single-trigger
 * flows is dit ongewijzigd (één call).
 *
 * @param {Function} bufferLezer — retourneert `Array<entry>` voor een AGB.
 * @param {number}   index       — start-cursor in de buffer.
 */
function maakSynthetischeOntvanger(bufferLezer, index) {
  let huidig = index;
  return {
    wachtOpBronhouderNotificatie: async (agb /*, tijdvensterMs, pollMs */) => {
      const lijst = bufferLezer(agb) || [];
      const entry = lijst[huidig] || null;
      if (entry) huidig += 1;
      return entry;
    },
  };
}

/**
 * Reset alle sessies (test-hook).
 */
function resetAlle() {
  sessies.clear();
}

/**
 * Read-only kopie van de Map (test-hook).
 */
function getStateView() {
  const out = {};
  for (const [agb, s] of sessies.entries()) {
    out[agb] = { ...s, resultaten: s.resultaten.slice() };
  }
  return out;
}

module.exports = {
  SESSIE_DUUR_MS,
  startSessie,
  stopSessie,
  verwijderSessie,
  leesSessie,
  bepaalPollResultaat,
  reserveerEvaluatie,
  voegResultaatToe,
  maakSynthetischeOntvanger,
  resetAlle,
  getStateView,
};
