// ═══════════════════════════════════════════════════════════════════
// casus-per-aanbieder.js — pure helpers voor de aanbieders-tabel op
// de test-adresboek-pagina (ITEM-0154 fase A, AC-A14 + AC-A15).
// ───────────────────────────────────────────────────────────────────
// De aanbieders-tabel toont per AGB:
//   • naam + "jouw AGB"-badge (uit mode-store-status)
//   • speelt in: klikbare casus-links (afgeleid van CASUISTIEK-array)
//   • notificaties gaan naar: cel-tekst afgeleid van adresboek-record
//
// Deze module bevat de zuivere afleidingen; DOM-rendering staat in
// public/js/test-adresboek.js. Beide consumeren dezelfde primitieven.
//
// AC-A14 · berekenCasussenPerAanbieder(casuistiek, aanbieders):
//   • pure functie zonder I/O
//   • retourneert per aanbieder-naam een geordende array casuscodes
//   • functionele correctheid — Dennenrust → resultaat bevat '01A';
//                              Berkenbos → resultaat bevat '03A'
//   • cross-source drift-detectie — een aanbieder-naam in casuistiek
//     die niet bestaat in aanbieders MOET fail-loud gaan (Error)
//     ipv stil geen entries retourneren. Zo ontstaat er geen
//     lege "Speelt in"-kolom door een typo in casuistiek.js.
//
// AC-A15 · bouwAanbiedersTabelRij(aanbieder, adresboekPayload, opties):
//   • rij-object bevat notificatie-URL (resourceEndpointuri van het
//     {AGB}_NOTIFICATIE_TST-record).
//   • test met gestubde payload: 09090001 → resourceEndpointuri van
//     het 09090001_NOTIFICATIE_TST-record in de stub.
// ═══════════════════════════════════════════════════════════════════

'use strict';

/**
 * Bouw een map { aanbiederNaam → [casuscodes] } uit de canonieke
 * casuïstiek-bron. Elke naam in een `entry.aanbieders`-array MOET
 * bestaan in `aanbieders` (registry) — anders gooit de functie een
 * Error met beide bronnen, zodat naam-drift meteen zichtbaar wordt.
 *
 * @param {Array<{code:string, aanbieders:string[]}>} casuistiek
 * @param {Array<{naam:string, agb:string}>} aanbieders
 * @returns {Object<string, string[]>} naam → casuscodes in registervolgorde
 * @throws {Error} als een aanbieder-naam in casuistiek niet in aanbieders staat
 */
function berekenCasussenPerAanbieder(casuistiek, aanbieders) {
  if (!Array.isArray(casuistiek)) {
    throw new TypeError('berekenCasussenPerAanbieder: casuistiek MOET array zijn');
  }
  if (!Array.isArray(aanbieders)) {
    throw new TypeError('berekenCasussenPerAanbieder: aanbieders MOET array zijn');
  }
  // Alle bekende aanbieder-namen — gebruikt voor drift-check + init.
  const bekendeNamen = new Set();
  for (const a of aanbieders) {
    if (a && typeof a.naam === 'string') bekendeNamen.add(a.naam);
  }
  // Initialiseer lege arrays zodat elke bekende aanbieder in de output
  // voorkomt (aanbieders die in geen enkele casus meedoen krijgen []).
  const result = {};
  for (const naam of bekendeNamen) result[naam] = [];
  // Vul op basis van casuistiek. Cross-source drift: onbekende namen
  // gooien direct (AC-A14 clausule c).
  for (const entry of casuistiek) {
    if (!entry || !Array.isArray(entry.aanbieders)) continue;
    for (const naam of entry.aanbieders) {
      if (!bekendeNamen.has(naam)) {
        throw new Error(
          `Aanbieder-naam-drift: '${naam}' in casus '${entry.code}' bestaat NIET in AANBIEDERS (registry.js). ` +
          `Controleer of de naam in casuistiek.js exact overeenkomt met AANBIEDERS[*].naam. ` +
          `Bekende namen: ${[...bekendeNamen].sort().join(', ')}.`,
        );
      }
      result[naam].push(entry.code);
    }
  }
  return result;
}

/**
 * Bouw voor één aanbieder de rij-data voor de aanbieders-tabel op de
 * test-adresboek-pagina. Extraheert de notificatie-URL uit het
 * `{AGB}_NOTIFICATIE_TST`-record in het adresboek-payload.
 *
 * @param {{naam:string, agb:string}} aanbieder
 * @param {{electronicServices: Array}} adresboekPayload
 * @param {object} [opties]
 * @param {string[]} [opties.casussen]  — [casuscodes] die deze aanbieder speelt
 * @param {string|null} [opties.externNotificatieEndpoint] — mode-store waarde
 * @returns {{agb:string, naam:string, casussen:string[], notificatieUrl:string|null,
 *           externAangesloten:boolean, externEndpoint:string|null}}
 */
function bouwAanbiedersTabelRij(aanbieder, adresboekPayload, opties = {}) {
  if (!aanbieder || typeof aanbieder.agb !== 'string' || typeof aanbieder.naam !== 'string') {
    throw new TypeError('bouwAanbiedersTabelRij: aanbieder {agb, naam} verplicht');
  }
  const services = (adresboekPayload && Array.isArray(adresboekPayload.electronicServices))
    ? adresboekPayload.electronicServices : [];
  const notifRec = services.find(
    (s) => s && s.gegevensdienstId === `${aanbieder.agb}_NOTIFICATIE_TST`,
  );
  let notificatieUrl = null;
  if (notifRec && Array.isArray(notifRec.systeemrollen) && notifRec.systeemrollen[0]
      && notifRec.systeemrollen[0].resourceEndpoint
      && typeof notifRec.systeemrollen[0].resourceEndpoint.resourceEndpointuri === 'string') {
    notificatieUrl = notifRec.systeemrollen[0].resourceEndpoint.resourceEndpointuri;
  }
  const externEndpoint = (opties && typeof opties.externNotificatieEndpoint === 'string')
    ? opties.externNotificatieEndpoint
    : null;
  return {
    agb: aanbieder.agb,
    naam: aanbieder.naam,
    casussen: Array.isArray(opties && opties.casussen) ? opties.casussen : [],
    notificatieUrl,
    externAangesloten: !!externEndpoint,
    externEndpoint,
  };
}

/**
 * Bouw voor de register-endpoints-tabel de drie rij-objecten (BR/IR/LR
 * PEP-opvang-URLs). Bron: de spec-conforme `PEP-OPVANG-{BR,IR,LR}_REGISTER_TST`-
 * records uit dezelfde adresboek-payload.
 *
 * @param {{electronicServices: Array}} adresboekPayload
 * @returns {Array<{label:string, gegevensdienstId:string, url:string|null}>}
 */
function bouwRegisterEndpointRijen(adresboekPayload) {
  const services = (adresboekPayload && Array.isArray(adresboekPayload.electronicServices))
    ? adresboekPayload.electronicServices : [];
  const zoek = (id) => {
    const rec = services.find((s) => s && s.gegevensdienstId === id);
    if (!rec || !Array.isArray(rec.systeemrollen) || !rec.systeemrollen[0]) return null;
    const uri = rec.systeemrollen[0].resourceEndpoint
      && rec.systeemrollen[0].resourceEndpoint.resourceEndpointuri;
    return typeof uri === 'string' ? uri : null;
  };
  return [
    { label: 'Bemiddelingsregister via PEP-opvang',
      gegevensdienstId: 'PEP-OPVANG-BR_REGISTER_TST',
      url: zoek('PEP-OPVANG-BR_REGISTER_TST') },
    { label: 'Indicatieregister via PEP-opvang',
      gegevensdienstId: 'PEP-OPVANG-IR_REGISTER_TST',
      url: zoek('PEP-OPVANG-IR_REGISTER_TST') },
    { label: 'Leveringsregister via PEP-opvang',
      gegevensdienstId: 'PEP-OPVANG-LR_REGISTER_TST',
      url: zoek('PEP-OPVANG-LR_REGISTER_TST') },
  ];
}

module.exports = {
  berekenCasussenPerAanbieder,
  bouwAanbiedersTabelRij,
  bouwRegisterEndpointRijen,
};
