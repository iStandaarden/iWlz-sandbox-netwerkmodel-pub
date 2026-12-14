// ═══════════════════════════════════════════════════════════════════
// modus-store.js — mode-store voor de zone-modus-schakelaar (ITEM-0094)
// ───────────────────────────────────────────────────────────────────
// De sandbox heeft TWEE notificatie-ontvangers voor dezelfde AGB:
//
//   Zone 1 (referentie, self-play):  /api/flowtest/ontvang-notificatie
//   Zone 2 (opvang, geonboarde leverancier): bijv. http://host.docker.internal:8080/notif
//
// Dat botst op één gedeeld adresboek-record `{AGB}_NOTIFICATIE_TST`.
// Deze store bewaart PER AGB de EXTERN-doelen (Zone 2). Vóór elke run
// schrijft de modus-schakelaar het adresboek-record naar het juiste doel
// afhankelijk van de zone. De REFERENTIE-defaults zijn hardcoded
// constanten (onder), want die zijn stack-breed identiek.
//
// Persistentie (ITEM-0114):
// De store is file-backed op een deploy-overlevende bind-mount
// (`./services/developer-portaal/data:/app/data` in docker-compose.yml).
// Bij een rebuild van de developer-portaal-container blijft de leverancier-
// onboarding staan — anders zou de LEAN-reis stoppen op `niet_ontvangen`
// omdat `{AGB}_NOTIFICATIE_TST` na herstart weer op de passieve referentie-
// ontvanger wijst.
//
// Pad-resolutie is LUI (bij elke I/O), niet gecachet bij module-load. Dat
// laat unit-tests via `process.env.MODUS_STORE_DATA_DIR` een uniek tmp-pad
// injecteren nadat de module al is `require()`d.
//
// Race-conditie: twee gelijktijdige runs voor DEZELFDE AGB kunnen
// klobberen op de adresboek-write. Bewuste keuze: geen blocking lock,
// wél log-waarschuwing bij elke switch (via modus-schakelaar). De UI
// start runs sequentieel; parallelle CLI-aanroepen zijn een gedocumenteerd
// eigen-risico van de gebruiker.
//
// Locking bij parallelle writes naar het JSON-bestand is buiten scope
// (bewuste keuze; de UI start runs sequentieel).
// ═══════════════════════════════════════════════════════════════════

'use strict';

const fs   = require('node:fs');
const path = require('node:path');

// ── Referentie-defaults (hardcoded constanten) ──────────────────────
//
// De Zone-1 referentie-ontvanger is de sandbox zelf. Deze URL is de
// interne Docker-name; alle registers en portalen die vanuit het
// docker-netwerk notificeren gebruiken deze host+poort.
const REFERENTIE_NOTIFICATIE_ENDPOINT =
  'http://developer-portaal:3010/api/flowtest/ontvang-notificatie';

// Voor het REGISTER-record is er geen referentie-default (Zone-1
// afnemer-runner gebruikt hardcoded mock-routes en raakt het adresboek
// niet; Zone-1 bronhouder-referentie gebruikt een gesimuleerde
// adresboek-URL). Alleen Zone-2 bronhouder-run raakt {AGB}_REGISTER_TST.
const REFERENTIE_REGISTER_ENDPOINT = null;

// ── Store: Map<agb, { externNotificatieEndpoint, externRegisterEndpoint }> ─
const _store = new Map();

// ── Partij-switch-store (ITEM-0129) ─────────────────────────────────
//
// Naast de AGB-endpoint-Map bewaart de mode-store per identificator
// (AGB, in de toekomst mogelijk UZOVI) een "ik speel deze partij ook"-vlag.
// De reis-UI schrijft deze per partij weg via `POST /api/modus/partij-switch`;
// het downloadbare adresboek (ITEM-0128) en `/api/reis/start` (ITEM-0117)
// lezen dezelfde bron zodat de leverancier de switch slechts éénmaal hoeft
// te zetten (memory `project_downloadbaar_adresboek_modestore_gedreven`).
//
// Vorm per entry:
//   Map<identificator: string, { speelIkOok: boolean, leveranciersAgb: string|null }>
//
// `leveranciersAgb` legt de context vast: als de leverancier `speelIkOok:true`
// heeft geactiveerd vanuit sessie voor leveranciersAgb X, dan gaan
// notificaties voor deze identificator naar het extern-endpoint van X uit
// `_store`. Bij switch-uit blijft de entry bewaard met `speelIkOok:false`
// als expliciete markering (i.p.v. verwijderen) zodat de UI een prefill
// kan tonen (ITEM-0130).
//
// Aparte structuur van `_store` — niet mengen in de AGB-Map — omdat het
// een fundamenteel ander ding is (partij-schakelstand, niet een endpoint-
// tuple). `_hydrateOnce` behandelt beide expliciet; `_persisteer` schrijft
// ze als top-level key `_partijSwitches` naast de AGB-entries.
const _switches = new Map();

// ── ITEM-0157 Fase D · PEP-switch (journey-brede keuze) ─────────────
//
// De reis-UI (`public/js/ketentest-reis.js`) laat de leverancier kiezen
// of hij "Via PEP" of "Direct (geen PEP)" wil testen. De keuze is
// journey-braed (van toepassing op de gehele reis en het downloadbare
// adresboek dat hij tijdens die reis meeneemt), niet per-stap. De
// mode-store bewaart één boolean als sound-of-truth. Default `true`
// (spec-conform RFC0014-flow).
//
// Vorm: `{ pepAan: boolean }`. Aparte structuur van `_store` en
// `_switches` — het is een globale reis-modus, niet een per-partij
// endpoint-tuple. `_hydrateOnce` behandelt hem expliciet; `_persisteer`
// schrijft de sleutel `_pepSwitch` naar het JSON-bestand.
let _pepSwitch = { pepAan: true };

// ── ITEM-0158 · LR-switch (aansluit-instelling: LR aan of uit) ──────
//
// De onboarding-pagina "Software aansluiten" bewaart per leverancier
// of hij LR-raadplegingen én -notificaties wil oefenen (LR aan) of nog
// niet (LR uit). Standaard UIT: veel leveranciers sluiten eerst aan op
// BR en IR en pas later op LR. De ketentest-reis en de losse
// conformiteitstest lezen dezelfde bron zodat losse test en reis
// nooit divergeren.
//
// Vorm: `{ lrAan: boolean }`. Zelfde patroon als `_pepSwitch`:
// persisteren alleen bij afwijking van de default (default = false, we
// schrijven `_lrSwitch: { lrAan: true }` uitsluitend wanneer lrAan
// gezet is). Bestaande mode-store-JSON-bestanden zonder LR-switch
// blijven daarmee ongewijzigd.
let _lrSwitch = { lrAan: false };

// Lazy-hydrate vlag: op eerste read/write leest de store het
// persistentiebestand in (als het bestaat). Reset door `_resetVoorTest`.
let _hydrated = false;

/**
 * Resolvet het persistentiebestand-pad LUI bij elke I/O. NOOIT cachen
 * bij module-load: unit-tests zetten `MODUS_STORE_DATA_DIR` NA het require
 * (setup-regel na de require-blokken; zie AC-4 in ITEM-0114). Zonder
 * env-var is de default `/app/data` — dat is de bind-mount uit
 * docker-compose.yml.
 */
function _bestandspad() {
  const dir = process.env.MODUS_STORE_DATA_DIR || '/app/data';
  return path.join(dir, 'modus-store.json');
}

/**
 * Laad bij eerste I/O de state van disk. Idempotent; geen-op als het
 * bestand niet bestaat (verse start). Corrupte JSON wordt gelogd maar
 * gooit niet — de leverancier kan opnieuw onboarden.
 */
function _hydrateOnce() {
  if (_hydrated) return;
  _hydrated = true;
  const bestand = _bestandspad();
  if (!fs.existsSync(bestand)) return;
  try {
    const raw = fs.readFileSync(bestand, 'utf8');
    const obj = JSON.parse(raw);
    if (obj && typeof obj === 'object') {
      for (const [key, value] of Object.entries(obj)) {
        // ITEM-0129 — top-level `_partijSwitches` is een expliciete
        // sub-structuur, geen AGB-entry. Zonder deze tak zou de generieke
        // AGB-lus deze key stilzwijgend overslaan (geen
        // `externNotificatieEndpoint`) en zouden switches niet hydraten.
        if (key === '_partijSwitches') {
          if (value && typeof value === 'object') {
            for (const [id, entry] of Object.entries(value)) {
              if (entry && typeof entry === 'object' && typeof entry.speelIkOok === 'boolean') {
                _switches.set(id, {
                  speelIkOok:      entry.speelIkOok,
                  leveranciersAgb: (typeof entry.leveranciersAgb === 'string' && entry.leveranciersAgb)
                    ? entry.leveranciersAgb
                    : null,
                });
              }
            }
          }
          continue;
        }
        // ITEM-0157 Fase D — PEP-switch journey-brede keuze.
        if (key === '_pepSwitch') {
          if (value && typeof value === 'object' && typeof value.pepAan === 'boolean') {
            _pepSwitch = { pepAan: value.pepAan };
          }
          continue;
        }
        // ITEM-0158 — LR-switch aansluit-instelling. Ontbrekende of niet-
        // boolean waarde valt terug op default (`false`); geen crash.
        if (key === '_lrSwitch') {
          if (value && typeof value === 'object' && typeof value.lrAan === 'boolean') {
            _lrSwitch = { lrAan: value.lrAan };
          }
          continue;
        }
        if (value && typeof value === 'object' && value.externNotificatieEndpoint) {
          _store.set(key, {
            externNotificatieEndpoint: value.externNotificatieEndpoint,
            externRegisterEndpoint:    value.externRegisterEndpoint || null,
          });
        }
      }
    }
  } catch (err) {
    // Corrupt of onleesbaar: log en start leeg. Leverancier onboardt opnieuw.
    console.warn(
      `[modus-store] persistentiebestand ${bestand} onleesbaar (${err.message}); start leeg.`,
    );
  }
}

/**
 * Schrijf de huidige state naar disk. `mkdirSync(dir, { recursive: true })`
 * is een vangnet zodat de eerste write slaagt als de data-directory nog
 * niet bestaat (bijv. verse test-run met tmp-pad).
 */
function _persisteer() {
  const bestand = _bestandspad();
  const dir     = path.dirname(bestand);
  fs.mkdirSync(dir, { recursive: true });
  const obj = Object.fromEntries(_store.entries());
  // ITEM-0129 — voeg _partijSwitches alleen toe als er iets bewaard is.
  // Zo blijven bestaande modus-store.json-bestanden zonder switches netjes
  // dezelfde inhoud houden (geen lege sub-object-schaduw in de bind-mount).
  if (_switches.size > 0) {
    obj._partijSwitches = Object.fromEntries(_switches.entries());
  }
  // ITEM-0157 Fase D — PEP-switch alleen persisteren wanneer hij afwijkt
  // van de default (pepAan=true). Zo blijven bestaande mode-store-JSON
  // bestanden ongewijzigd zolang de leverancier de switch niet omzet.
  if (_pepSwitch.pepAan === false) {
    obj._pepSwitch = { pepAan: false };
  }
  // ITEM-0158 — LR-switch alleen persisteren wanneer hij afwijkt van de
  // default (lrAan=false). Analoog aan het PEP-patroon: bestaande mode-
  // store-JSON zonder LR-switch blijft byte-identiek zolang de
  // leverancier LR niet aanzet.
  if (_lrSwitch.lrAan === true) {
    obj._lrSwitch = { lrAan: true };
  }
  fs.writeFileSync(bestand, JSON.stringify(obj, null, 2), 'utf8');
}

/**
 * Registreer de EXTERN-doelen voor een AGB. Overschrijft eventueel
 * eerdere registratie voor deze AGB (idempotent — de leverancier kan
 * zijn onboarding herhalen zonder eerst te verwijderen).
 *
 * Schrijft na de in-memory set de volledige state naar het JSON-bestand,
 * zodat een developer-portaal-rebuild de onboarding niet wist.
 *
 * @param {string} agb
 * @param {{externNotificatieEndpoint: string, externRegisterEndpoint?: string|null}} doelen
 */
function registreerExtern(agb, doelen) {
  if (!agb || typeof agb !== 'string') {
    throw new Error('registreerExtern: agb (string) verplicht');
  }
  if (!doelen || typeof doelen !== 'object') {
    throw new Error('registreerExtern: doelen (object) verplicht');
  }
  const notif = doelen.externNotificatieEndpoint;
  if (!notif || typeof notif !== 'string') {
    throw new Error('registreerExtern: externNotificatieEndpoint (string) verplicht');
  }
  const register = doelen.externRegisterEndpoint || null;
  _hydrateOnce();
  _store.set(agb, {
    externNotificatieEndpoint: notif,
    externRegisterEndpoint: register,
  });
  _persisteer();
}

/**
 * Verwijder de registratie van een AGB als eigen software. Daarna geldt de
 * AGB weer als sandbox-partij: Bronhouder spelen en de opvang schakelen hem
 * niet meer naar een extern adres.
 * @param {string} agb
 * @returns {boolean} true als er een registratie was
 */
function verwijderExtern(agb) {
  if (!agb || typeof agb !== 'string') {
    throw new Error('verwijderExtern: agb (string) verplicht');
  }
  _hydrateOnce();
  const was = _store.delete(agb);
  if (was) _persisteer();
  return was;
}

/**
 * @param {string} agb
 * @returns {{externNotificatieEndpoint: string, externRegisterEndpoint: string|null}|null}
 */
function getExternDoelen(agb) {
  if (!agb) return null;
  _hydrateOnce();
  return _store.get(agb) || null;
}

/**
 * @param {string} agb
 * @returns {boolean}
 */
function heeftExternAdres(agb) {
  const d = getExternDoelen(agb);
  return !!(d && d.externNotificatieEndpoint);
}

/**
 * Voor debug/UI: geef alle geregistreerde AGB's terug.
 * @returns {string[]}
 */
function alleGeregistreerdeAgbs() {
  _hydrateOnce();
  return [...(_store.keys())];
}

// ── Partij-switch API (ITEM-0129) ───────────────────────────────────

/**
 * Zet de "ik speel deze partij ook"-vlag voor een identificator. Idempotent:
 * herhaald aanroepen met dezelfde argumenten overschrijft de entry zonder
 * error. Persisteert direct naar `modus-store.json`.
 *
 * @param {string} identificator          AGB (of, later, UZOVI) van de partij
 * @param {boolean} speelIkOok            true → leverancier vangt notificaties af
 * @param {string} [leveranciersAgb]      AGB van de leverancier-sessie die deze
 *                                        switch heeft gezet; nodig om het extern-
 *                                        endpoint uit `_store` op te zoeken bij
 *                                        de generator (ITEM-0128 tak b).
 */
function zetPartijSwitch(identificator, speelIkOok, leveranciersAgb) {
  if (!identificator || typeof identificator !== 'string') {
    throw new Error('zetPartijSwitch: identificator (string) verplicht');
  }
  if (typeof speelIkOok !== 'boolean') {
    throw new Error('zetPartijSwitch: speelIkOok (boolean) verplicht');
  }
  const lev = (typeof leveranciersAgb === 'string' && leveranciersAgb) ? leveranciersAgb : null;
  _hydrateOnce();
  _switches.set(identificator, { speelIkOok, leveranciersAgb: lev });
  _persisteer();
}

/**
 * @param {string} identificator
 * @returns {{speelIkOok: boolean, leveranciersAgb: string|null}|null}
 */
function getPartijSwitch(identificator) {
  if (!identificator) return null;
  _hydrateOnce();
  return _switches.get(identificator) || null;
}

/**
 * Retourneert een plain-object-snapshot van alle switches. Aangeroepen door
 * de test-adresboek-generator (1× buiten de aanbieder-loop, zie
 * `test-adresboek.js`) en door `/api/reis/start` voor de aanvulling op de
 * `partijOverrides` uit de request-body (ITEM-0117-integratie).
 *
 * @returns {Object<string, {speelIkOok: boolean, leveranciersAgb: string|null}>}
 */
function getAllePartijSwitches() {
  _hydrateOnce();
  return Object.fromEntries(_switches.entries());
}

/**
 * Uitsluitend voor unit-tests: leeg de store én verwijder het
 * persistentiebestand van de huidige testcontext. Graceful: gooit
 * geen fout als het bestand niet bestaat (`fs.rmSync(..., { force: true })`).
 *
 * ITEM-0126 — defense-in-depth: verwijder NOOIT de productie-default
 * `/app/data/modus-store.json`. Als `MODUS_STORE_DATA_DIR` niet is
 * gezet (of exact op `/app/data` staat), zit er geen test-context in
 * de weg en zou een reset de ECHTE persistente store wissen. In-memory
 * clear + hydrate-vlag reset mogen wel — die zijn niet destructief.
 * Alle unit-tests in dit repo zetten `MODUS_STORE_DATA_DIR` op een
 * uniek tmp-pad per bestand (zie AC-4 in ITEM-0114) en worden dus
 * NIET door deze guard geraakt.
 */
function _resetVoorTest() {
  _store.clear();
  // ITEM-0129 — óók de partij-switch-structuur wissen. Zonder deze regel
  // lekken switches uit een eerdere test in de volgende test-run door.
  _switches.clear();
  // ITEM-0157 Fase D — PEP-switch resetten naar default (pepAan=true).
  _pepSwitch = { pepAan: true };
  // ITEM-0158 — LR-switch resetten naar default (lrAan=false).
  _lrSwitch = { lrAan: false };
  _hydrated = false;
  const dir = process.env.MODUS_STORE_DATA_DIR;
  const isProdDefault = !dir || dir === '/app/data';
  if (isProdDefault) {
    console.warn(
      '[modus-store] _resetVoorTest: data-dir is productie-default ' +
      `(${dir || '<undefined→/app/data>'}); bestand-cleanup overgeslagen ` +
      '(defense-in-depth ITEM-0126).'
    );
    return;
  }
  const bestand = _bestandspad();
  fs.rmSync(bestand, { force: true });
}

// ── ITEM-0157 Fase D · PEP-switch API ───────────────────────────────

/**
 * Retourneer de journey-brede PEP-switch-stand. Default `true` (spec-
 * conform RFC0014-flow: authorization via PEP, resource erachter,
 * token vereist).
 *
 * @returns {boolean} pepAan
 */
function getPepSwitch() {
  _hydrateOnce();
  return _pepSwitch.pepAan === true;
}

/**
 * Zet de journey-brede PEP-switch. Persisteert direct naar
 * `modus-store.json`. Idempotent.
 *
 * @param {boolean} pepAan  true → via PEP, false → direct (geen PEP)
 */
function zetPepSwitch(pepAan) {
  if (typeof pepAan !== 'boolean') {
    throw new Error('zetPepSwitch: pepAan (boolean) verplicht');
  }
  _hydrateOnce();
  _pepSwitch = { pepAan };
  _persisteer();
}

// ── ITEM-0158 · LR-switch API ────────────────────────────────────────

/**
 * Retourneer de aansluit-instelling LR aan of uit. Default `false` — de
 * leverancier moet de LR-verbinding actief aanzetten op "Software
 * aansluiten" nadat hij zijn Leveringsregister heeft aangesloten.
 *
 * @returns {boolean} lrAan
 */
function getLrSwitch() {
  _hydrateOnce();
  return _lrSwitch.lrAan === true;
}

/**
 * Zet de aansluit-instelling LR aan of uit. Persisteert direct naar
 * `modus-store.json`; idempotent.
 *
 * @param {boolean} lrAan  true → LR-fase actief, false → LR-stappen worden
 *                         overgeslagen (default bij verse start).
 */
function zetLrSwitch(lrAan) {
  if (typeof lrAan !== 'boolean') {
    throw new Error('zetLrSwitch: lrAan (boolean) verplicht');
  }
  _hydrateOnce();
  _lrSwitch = { lrAan };
  _persisteer();
}

module.exports = {
  REFERENTIE_NOTIFICATIE_ENDPOINT,
  REFERENTIE_REGISTER_ENDPOINT,
  registreerExtern,
  verwijderExtern,
  getExternDoelen,
  heeftExternAdres,
  alleGeregistreerdeAgbs,
  // ITEM-0129 — partij-switch API
  zetPartijSwitch,
  getPartijSwitch,
  getAllePartijSwitches,
  // ITEM-0157 Fase D — PEP-switch API (journey-brede keuze)
  getPepSwitch,
  zetPepSwitch,
  // ITEM-0158 — LR-switch API (aansluit-instelling)
  getLrSwitch,
  zetLrSwitch,
  _resetVoorTest,
};
