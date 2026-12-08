// ═══════════════════════════════════════════════════════════════════
// test-adresboek.js , pagina-JS voor de Test-adresboek-pagina
// (ITEM-0154 fase A , mockup 5)
// ───────────────────────────────────────────────────────────────────
// Één bron, twee consumenten: de tabellen op de pagina en de download-
// knop halen ALLE data uit dezelfde /api/test-adresboek-response
// (AC-A10, "de download is exact deze tabel"). De extern-doelen-flag
// per AGB ("jouw AGB"-badge) komt uit /api/modus/overzicht , dezelfde
// bron als de onboarding-pagina.
//
// Twee tabellen:
//   • Aanbieders , 18 rijen, één per AANBIEDER-entry. Kolommen:
//     Aanbieder + optioneel "jouw AGB"-badge, AGB, Speelt in
//     (klikbare casus-links), Notificaties gaan naar (mode-store
//     endpoint of "sandbox-ontvanger · tijdens een ketentest-reis:
//     jouw geregistreerde endpoint" , de reis-omleiding uit ITEM-0153).
//   • Register-endpoints , 3 rijen (BR/IR/LR PEP-opvang-URLs).
//
// Init: init_test_adresboek (underscore-conventie voor SPA-loader).
// Node-export van pure helpers via require.cache-veilig module.exports.
// ═══════════════════════════════════════════════════════════════════

'use strict';

(function () {
  function $(id) { return document.getElementById(id); }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  // ── Pure helpers (ook Node-testbaar via module.exports) ────────
  //
  // berekenCasussenPerAanbieder + bouwAanbiedersTabelRij +
  // bouwRegisterEndpointRijen leven server-side in
  // services/developer-portaal/src/casus-per-aanbieder.js. Voor de
  // browser-context krijgen we de aanbieders + casuïstiek als JSON
  // via de /api/voorbeelddata-response (registry.casuistiek +
  // registry.aanbieders). De browser doet zelf geen drift-assertion:
  // dat is de verantwoordelijkheid van de Node-side unit-test
  // (casus-per-aanbieder.test.js AC-A14b). Wel loggen we een console-
  // warning wanneer een naam-drift optreedt in productie, zodat de
  // ontwikkelaar signalen krijgt.

  function berekenCasussenPerAanbiederBrowser(casuistiek, aanbieders) {
    if (!Array.isArray(casuistiek) || !Array.isArray(aanbieders)) return {};
    const bekend = new Set(aanbieders.map((a) => a && a.naam).filter(Boolean));
    const out = {};
    for (const naam of bekend) out[naam] = [];
    for (const entry of casuistiek) {
      if (!entry || !Array.isArray(entry.aanbieders)) continue;
      for (const naam of entry.aanbieders) {
        if (!bekend.has(naam)) {
          // Signalering conform AC-A14c , browser gooit niet, maar
          // console.error zodat naam-drift ondanks fail-safe zichtbaar is.
          try {
            console.error(
              `[test-adresboek] naam-drift: aanbieder '${naam}' in casus '${entry.code}' bestaat NIET ` +
              `in de registry-aanbieders. Los op door casuistiek.js of registry.js bij te trekken.`,
            );
          } catch (_) { /* noop */ }
          continue;
        }
        out[naam].push(entry.code);
      }
    }
    return out;
  }

  function vindNotificatieUrl(payload, agb) {
    const services = (payload && Array.isArray(payload.electronicServices))
      ? payload.electronicServices : [];
    const rec = services.find((s) => s && s.gegevensdienstId === `${agb}_NOTIFICATIE_TST`);
    if (!rec || !Array.isArray(rec.systeemrollen) || !rec.systeemrollen[0]) return null;
    const rp = rec.systeemrollen[0].resourceEndpoint;
    return (rp && typeof rp.resourceEndpointuri === 'string') ? rp.resourceEndpointuri : null;
  }

  function vindRegisterUrl(payload, gegevensdienstId) {
    const services = (payload && Array.isArray(payload.electronicServices))
      ? payload.electronicServices : [];
    const rec = services.find((s) => s && s.gegevensdienstId === gegevensdienstId);
    if (!rec || !Array.isArray(rec.systeemrollen) || !rec.systeemrollen[0]) return null;
    const rp = rec.systeemrollen[0].resourceEndpoint;
    return (rp && typeof rp.resourceEndpointuri === 'string') ? rp.resourceEndpointuri : null;
  }

  // ── Render aanbieders-tabel (18 rijen) ─────────────────────────
  //
  // Cel-inhoud (AC-A6 t/m AC-A10):
  //   [0] Aanbieder naam + "jouw AGB"-badge als externAangesloten
  //   [1] AGB (code)
  //   [2] Speelt in , casus-links "casus 01A" (klikbaar naar
  //       ?casus=CODE#voorbeelddata) of "vrije test-AGB , voor losse
  //       situaties en vrij oefenen"
  //   [3] Notificaties gaan naar , extern endpoint (aangesloten) OF
  //       "sandbox-ontvanger · tijdens een ketentest-reis: jouw
  //       geregistreerde endpoint" (mockup 5 annotatie 1)

  function bouwCasusCel(casussen) {
    if (!Array.isArray(casussen) || casussen.length === 0) {
      return '<span class="text-muted" style="font-size:.78rem">vrije test-AGB , voor losse situaties en vrij oefenen</span>';
    }
    return casussen.map((code) => {
      const safe = escapeHtml(code);
      // Deep-link naar Casuïstiek & testdata; navigeer() is SPA-router.
      return `<a href="/?casus=${encodeURIComponent(code)}#voorbeelddata"
                 data-navigeer-page="voorbeelddata"
                 data-casus="${safe}"
                 class="ta-casus-link">casus ${safe}</a>`;
    }).join(', ');
  }

  function bouwNotifCel(rij) {
    if (rij.externAangesloten && rij.externEndpoint) {
      const safe = escapeHtml(rij.externEndpoint);
      return `<code style="font-size:.78rem">${safe}</code> <span class="text-muted" style="font-size:.72rem">(aangesloten in stap 1)</span>`;
    }
    // Reis-omleiding (mockup 5 annotatie 1 + AC-A9) , bronhouder-
    // tooltip via data-attribuut zodat AC-B5 hem oppikt.
    return (
      '<span data-bronhouder-tooltip="sandbox-naar-jouw-register">' +
        'sandbox-ontvanger' +
      '</span> ' +
      '<span class="text-muted" style="font-size:.72rem;font-style:italic">' +
        '· tijdens een ketentest-reis: jouw geregistreerde endpoint.' +
      '</span>'
    );
  }

  function renderAanbiedersTabel(rijen) {
    const tbody = $('ta-aanbieders-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    if (!rijen || rijen.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="4" class="text-muted" style="text-align:center;padding:.5rem">' +
        'Geen aanbieders gevonden.</td></tr>';
      return;
    }
    for (const rij of rijen) {
      const tr = document.createElement('tr');
      tr.dataset.agb = rij.agb;
      const badge = rij.externAangesloten
        ? ' <span class="badge" style="display:inline-block;padding:0 .35em;margin-left:.35em;border:1px solid var(--kleur-lijn-sterk);border-radius:0;font-size:.7em;color: var(--kleur-inkt-2)">jouw AGB</span>'
        : '';
      tr.innerHTML =
        `<td>${escapeHtml(rij.naam)}${badge}</td>` +
        `<td><code>${escapeHtml(rij.agb)}</code></td>` +
        `<td>${bouwCasusCel(rij.casussen)}</td>` +
        `<td data-veld="notif">${bouwNotifCel(rij)}</td>`;
      tbody.appendChild(tr);
    }
  }

  function renderRegisterTabel(payload) {
    const tbody = $('ta-registers-tbody');
    if (!tbody) return;
    // ITEM-0157 · Fase A , spec-conforme register-records. De vroegere
    // MOCK-/PEP-MOCK-/PEP-OPVANG-varianten zijn verwijderd; hun URLs
    // leven nu in de endpoint-waarden van de spec-conforme records
    // (zie iwlz-specs/adresboek/README.md §1 OrganisatieID).
    //
    // IR-bronhouder = CIZ (altijd, spec-conform);
    // BR-bronhouder = het verantwoordelijke zorgkantoor (UZOVI-code): één
    //   rij per {UZOVI}_REGISTER_TST in het adresboek (de zorgkantoren uit
    //   de casuïstiek). Alle 18 LR-bronhouders staan al in de aanbieders-
    //   tabel hierboven (per AGB).
    const uzoviRijen = ((payload && payload.electronicServices) || [])
      .map((s) => s && s.gegevensdienstId)
      .filter((id) => typeof id === 'string' && /^\d{4}_REGISTER_TST$/.test(id))
      .map((id) => ({
        label: `Bemiddelingsregister (bronhouder ZK-UZOVI ${id.slice(0, 4)})`,
        gegevensdienstId: id,
      }));
    const rijen = [
      { label: 'Indicatieregister (bronhouder CIZ)',
        gegevensdienstId: 'CIZ_REGISTER_TST' },
      ...uzoviRijen,
    ];
    tbody.innerHTML = '';
    for (const r of rijen) {
      const url = vindRegisterUrl(payload, r.gegevensdienstId);
      const tr = document.createElement('tr');
      tr.dataset.gegevensdienstId = r.gegevensdienstId;
      tr.innerHTML =
        `<td>${escapeHtml(r.label)}</td>` +
        `<td><code style="font-size:.78rem">${escapeHtml(r.gegevensdienstId)}</code></td>` +
        `<td>${url ? `<code style="font-size:.78rem">${escapeHtml(url)}</code>` : '<span class="text-muted">,</span>'}</td>`;
      tbody.appendChild(tr);
    }
  }

  // ── AC-B5 · bronhouder-tooltip aan elke "sandbox → jouw register"-
  //           vermelding koppelen (title-attribuut). Wordt na elke render
  //           opnieuw uitgevoerd zodat nieuwe DOM-nodes ook een tooltip
  //           krijgen. De canonieke zin (BRONHOUDER_TOOLTIP) en de helper
  //           `pasBronhouderTooltipToe` leven in public/js/lean-tooltip.js
  //           zodat de onboarding-pagina dezelfde bron gebruikt (ITEM-0154
  //           AC-B5 herwerk , zonder logica-duplicatie).
  //
  // Browser: window.LeanTooltip is pre-loaded in index.html.
  // Node: we require het bestand direct (CommonJS export).
  const _leanTooltipMod =
    (typeof window !== 'undefined' && window.LeanTooltip)
      ? window.LeanTooltip
      : (typeof require === 'function'
          ? require('./lean-tooltip.js')
          : { BRONHOUDER_TOOLTIP: '', pasBronhouderTooltipToe: () => 0 });
  const BRONHOUDER_TOOLTIP = _leanTooltipMod.BRONHOUDER_TOOLTIP;
  const pasBronhouderTooltipToe = _leanTooltipMod.pasBronhouderTooltipToe;

  // ── Ophalen + samenstellen ─────────────────────────────────────

  async function haalAdresboek() {
    const resp = await fetch('/api/test-adresboek');
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
  }

  async function haalVoorbeelddata() {
    const resp = await fetch('/api/voorbeelddata');
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
  }

  async function haalModusOverzicht() {
    const resp = await fetch('/api/modus/overzicht');
    if (!resp.ok) return { agbs: [] };
    return resp.json();
  }

  async function laad() {
    const status = $('ta-aanbieders-status');
    if (status) status.textContent = 'Laden…';
    try {
      const [adresboek, voorbeeld, overzicht] = await Promise.all([
        haalAdresboek(),
        haalVoorbeelddata(),
        haalModusOverzicht(),
      ]);
      const reg = (voorbeeld && voorbeeld.registry) || {};
      const aanbieders = Array.isArray(reg.aanbieders) ? reg.aanbieders : [];
      const casuistiek = Array.isArray(reg.casuistiek) ? reg.casuistiek : [];
      const externIndex = new Map(
        (overzicht.agbs || []).map((a) => [a.agb, a.externNotificatieEndpoint || null]),
      );
      const casussenKaart = berekenCasussenPerAanbiederBrowser(casuistiek, aanbieders);
      const rijen = aanbieders.map((a) => ({
        agb: a.agb,
        naam: a.naam,
        casussen: casussenKaart[a.naam] || [],
        notificatieUrl: vindNotificatieUrl(adresboek, a.agb),
        externAangesloten: !!externIndex.get(a.agb),
        externEndpoint: externIndex.get(a.agb) || null,
      }));
      renderAanbiedersTabel(rijen);
      renderRegisterTabel(adresboek);
      pasBronhouderTooltipToe(document);
      if (status) status.textContent = '';
    } catch (err) {
      if (status) status.textContent = `Kon adresboek niet laden: ${err.message}`;
    }
  }

  function vulHostFragmenten() {
    if (typeof window === 'undefined' || !window.location) return;
    const host = window.location.host || 'localhost:3010';
    const hostEl = $('ta-host');
    if (hostEl) hostEl.textContent = host;
    const curlEl = $('ta-curl');
    if (curlEl) curlEl.textContent = `curl http://${host}/api/test-adresboek -o iwlz_services.json`;
    const curlLiveEl = $('ta-curl-live');
    if (curlLiveEl) curlLiveEl.textContent = `curl http://${host}/api/test-adresboek`;
  }

  // Click-delegatie voor casus-links (analoog aan voorbeelddata.js
  // bindActieClicks): onderschept clicks in de aanbieders-tabel en
  // routeert via window.navigeer (SPA-router) i.p.v. full-reload.
  function bindCasusLinkClicks() {
    const tbody = $('ta-aanbieders-tbody');
    if (!tbody) return;
    tbody.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-navigeer-page]');
      if (!a) return;
      if (typeof window === 'undefined' || typeof window.navigeer !== 'function') return;
      e.preventDefault();
      const page  = a.dataset.navigeerPage;
      const casus = a.dataset.casus || '';
      const params = new URLSearchParams();
      if (casus) params.set('casus', casus);
      const qs = params.toString();
      try {
        history.replaceState(null, '', (qs ? `?${qs}` : '') + `#${page}`);
      } catch (_) { /* noop */ }
      window.navigeer(page);
    });
  }

  function init_test_adresboek() {
    vulHostFragmenten();
    // Eerst render + host-fragmenten synchroon; laad() is async.
    laad().then(() => { bindCasusLinkClicks(); });
  }

  if (typeof window !== 'undefined') {
    window.init_test_adresboek = init_test_adresboek;
  }

  if (typeof module !== 'undefined' && typeof module.exports !== 'undefined') {
    module.exports._internal = {
      berekenCasussenPerAanbiederBrowser,
      vindNotificatieUrl,
      vindRegisterUrl,
      bouwCasusCel,
      bouwNotifCel,
      pasBronhouderTooltipToe,
      BRONHOUDER_TOOLTIP,
      escapeHtml,
    };
  }
})();
