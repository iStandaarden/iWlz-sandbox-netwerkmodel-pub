// ═══════════════════════════════════════════════════════════════════
// onboarding-leverancier.js , Software aansluiten (ITEM-0185 herontwerp)
// ───────────────────────────────────────────────────────────────────
// De pagina is heringedeeld op twee adresseringsrichtingen:
//   Blok 1 (uitgaand): registreer jouw software-adressen , chip-multi-
//     select voor AGB's, notificatie- en LR-endpoint, registreer-knop
//     in de blok-kop. Adresboek-records `{AGB}_NOTIFICATIE_TST`
//     (systeemrollen NOTIFICATIE_BEMIDDELING + NOTIFICATIE_LEVERING) +
//     optioneel `{AGB}_REGISTER_TST` (systeemrolcode REGISTER).
//   Blok 2 (inkomend): adressen van de sandbox , download-knop
//     bovenaan, koppelinstructies als accordions.
//   Status-lijst onderaan (zonder checkbox-kolom).
//
// Twee onafhankelijke filter-staten:
//   PICKER_FILTER  , voor de chip-picker in Blok 1
//   ACTIEF_FILTER  , voor de status-lijst onderaan
// updateBulkUi() werkt beide tellingen bij (`onb-picker-telling` op
// PICKER_FILTER, `onb-lijst-filter-telling` op ACTIEF_FILTER).
//
// Init-functie: `init_onboarding_leverancier` (underscore-conventie).
// ═══════════════════════════════════════════════════════════════════

'use strict';

(function () {
  function $(id) { return document.getElementById(id); }

  // ── State ────────────────────────────────────────────────────────
  let ALLE_AGBS = [];              // [{agb, naam, heeftExternAdres, externNotificatieEndpoint, externRegisterEndpoint}, ...]
  let SELECTIE = new Set();        // Set<agb-string>
  let LAATSTE_RESULTATEN = new Map();
  let ACTIEF_FILTER = 'alle';      // status-lijst-filter (onafhankelijk van PICKER_FILTER)
  let PICKER_FILTER = 'alle';      // picker-filter in Blok 1 (onafhankelijk van ACTIEF_FILTER)

  // ── Feedback-helpers ────────────────────────────────────────────
  function toonFout(tekst) {
    const el = $('onb-fout');
    if (!el) return;
    $('onb-fout-tekst').textContent = tekst;
    el.style.display = 'flex';
  }

  function verbergFout() {
    const el = $('onb-fout');
    if (el) el.style.display = 'none';
  }

  // ── Validatie ────────────────────────────────────────────────────
  function valideerAgb(agb) {
    if (!agb) return 'AGB-code is verplicht';
    if (!/^[A-Za-z0-9-]{4,32}$/.test(agb)) {
      return 'AGB-code moet 4..32 tekens zijn (letters/cijfers/koppelteken)';
    }
    return null;
  }

  function valideerUrl(url) {
    if (!url) return 'Notificatie-endpoint is verplicht';
    try {
      new URL(url);
      return null;
    } catch {
      return 'Ongeldige URL , verwacht bv. `https://mijn-leverancier.example.nl/notificaties`';
    }
  }

  // ── ITEM-0157 AC-11 · localhost-detectie + melding-tekst ───────
  function bepaalLocalhostMelding(notificatieEndpoint, lrEndpoint) {
    function isLocalhost(url) {
      if (typeof url !== 'string' || !url) return false;
      try {
        const u = new URL(url);
        return u.hostname === 'localhost' || u.hostname === '127.0.0.1';
      } catch { return false; }
    }
    const notifLocalhost = isLocalhost(notificatieEndpoint);
    const lrLocalhost    = isLocalhost(lrEndpoint);
    if (!notifLocalhost && !lrLocalhost) return { toon: false, tekst: '' };
    let tekst =
      'Je hebt een localhost-adres opgegeven. Dat is bereikbaar vanuit ' +
      'jouw eigen applicatie. De sandbox draait in een container, waar ' +
      'localhost naar de sandbox zélf verwijst; ';
    if (notifLocalhost) {
      tekst +=
        'daarom benadert de sandbox jouw notificatie-endpoint via ' +
        'host.docker.internal (jouw machine, met dezelfde poort en pad).';
    } else {
      tekst +=
        'daarom benadert de sandbox jouw leveringsregister-endpoint via ' +
        'host.docker.internal (jouw machine, met dezelfde poort en pad).';
    }
    return { toon: true, tekst };
  }

  function updateLocalhostMelding() {
    if (typeof document === 'undefined') return;
    const el = $('onb-localhost-melding');
    if (!el) return;
    const notif = ($('onb-endpoint') && $('onb-endpoint').value.trim()) || '';
    const lr    = ($('onb-lr-endpoint') && $('onb-lr-endpoint').value.trim()) || '';
    const res = bepaalLocalhostMelding(notif, lr);
    if (res.toon) {
      el.textContent = res.tekst;
      el.style.display = 'block';
    } else {
      el.textContent = '';
      el.style.display = 'none';
    }
  }

  // ── ITEM-0159 · PEP-switch adresboek-her-download-melding ──────────
  function bepaalPepAdresboekMelding(ok) {
    if (ok !== true) {
      return { toon: false, tekst: '', linkUrl: '', linkTekst: '', downloadNaam: '' };
    }
    return {
      toon: true,
      tekst:
        'Het adresboek is gewijzigd door deze schakelaar. Download het ' +
        'opnieuw zodat je software de nieuwe adressen gebruikt.',
      linkUrl: '/api/test-adresboek',
      linkTekst: 'Download bijgewerkt iwlz_services.json',
      downloadNaam: 'iwlz_services.json',
    };
  }

  function updatePepAdresboekMelding(ok) {
    if (typeof document === 'undefined') return;
    const el = $('onb-pep-adresboek-melding');
    if (!el) return;
    const res = bepaalPepAdresboekMelding(ok);
    if (res.toon) {
      const escLink = res.linkUrl.replace(/"/g, '&quot;');
      const escNaam = res.downloadNaam.replace(/"/g, '&quot;');
      el.innerHTML =
        `<p style="margin:0 0 .4rem 0">${res.tekst}</p>` +
        `<a class="btn btn-secondary" href="${escLink}" ` +
        `download="${escNaam}" ` +
        `style="display:inline-block;font-size:.82rem;padding:.35rem .7rem">` +
        `${res.linkTekst}</a>`;
      el.style.display = 'block';
    } else {
      el.innerHTML = '';
      el.style.display = 'none';
    }
  }

  // ── Adresboek-record-bouwers (regressie-invariant) ──────────────
  function bouwRecord(agb, notificatieEndpoint) {
    return {
      gegevensdienstId: `${agb}_NOTIFICATIE_TST`,
      authorizationEndpoint: {
        authorizationEndpointuri: 'http://pep:4004/notificatie',
      },
      tokenEndpoint: {
        tokenEndpointuri: 'http://auth-server:4002/token',
      },
      systeemrollen: [
        {
          systeemrolcode: 'NOTIFICATIE_BEMIDDELING',
          resourceEndpoint: {
            resourceEndpointuri: notificatieEndpoint,
          },
        },
        {
          systeemrolcode: 'NOTIFICATIE_LEVERING',
          resourceEndpoint: {
            resourceEndpointuri: notificatieEndpoint,
          },
        },
      ],
    };
  }

  // FAIL-LOUD PLACEHOLDER voor authorizationEndpointuri van REGISTER-record.
  const LR_AUTH_PLACEHOLDER = 'http://nog-niet-beschikbaar.invalid/lr-leverancier';

  function bouwRecordRegistratie(agb, lrEndpoint) {
    return {
      gegevensdienstId: `${agb}_REGISTER_TST`,
      authorizationEndpoint: {
        authorizationEndpointuri: LR_AUTH_PLACEHOLDER,
      },
      tokenEndpoint: {
        tokenEndpointuri: 'http://auth-server:4002/token',
      },
      systeemrollen: [{
        systeemrolcode: 'REGISTER',
        resourceEndpoint: {
          resourceEndpointuri: lrEndpoint,
        },
      }],
    };
  }

  // ── berekenKoppelUrls (koppelinstructies Blok 2) ────────────────
  const REGISTER_SCOPES = {
    br: 'registers/wlzbemiddelingsregister/bemiddelingen/bemiddeling:read',
    ir: 'registers/wlzindicatieregister/indicaties/indicatie:read',
    lr: 'registers/wlzleveringsregister/leveringen/levering:read',
  };

  // Host-poorten van de echte registers (docker-compose-defaults). Via PEP
  // is de audience het echte register; de PEP vertaalt localhost:<poort>.
  // Direct (zonder PEP) blijft de voorbeelddata van het portaal.
  const REGISTER_HOST_POORT = { ir: 4001, br: 3003, lr: 3006 };

  function berekenKoppelUrls(host) {
    const h = host || 'localhost';
    const mkRegister = (kort) => {
      const mockUrl = `http://${h}:3010/mock/${kort}/graphql`;
      return {
        audience: `http://${h}:${REGISTER_HOST_POORT[kort]}/graphql`,
        pepUrl:   `http://${h}:4004/${kort}-opvang/graphql`,
        mockUrl:  mockUrl,
        scope:    REGISTER_SCOPES[kort],
      };
    };
    return {
      tokenUrl:   `http://${h}:4002/token`,
      br: mkRegister('br'),
      ir: mkRegister('ir'),
      lr: mkRegister('lr'),
    };
  }

  function vulKoppelUrls() {
    if (typeof window === 'undefined' || !window.location) return;
    const host = window.location.hostname || 'localhost';
    const urls = berekenKoppelUrls(host);
    const setTxt = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };
    setTxt('onb-url-token', urls.tokenUrl);
    setTxt('onb-url-audience', urls.br.audience);
    setTxt('onb-url-pep',      urls.br.pepUrl);
    setTxt('onb-url-mock',     urls.br.mockUrl);
    setTxt('onb-url-ir-audience', urls.ir.audience);
    setTxt('onb-url-ir-pep',      urls.ir.pepUrl);
    setTxt('onb-url-ir-mock',     urls.ir.mockUrl);
    setTxt('onb-url-ir-scope',    urls.ir.scope);
    setTxt('onb-url-lr-audience', urls.lr.audience);
    setTxt('onb-url-lr-pep',      urls.lr.pepUrl);
    setTxt('onb-url-lr-mock',     urls.lr.mockUrl);
    setTxt('onb-url-lr-scope',    urls.lr.scope);
    const pre = $('onb-url-opvangrun');
    if (pre) {
      pre.textContent =
        `POST ${window.location.origin}/api/opvang/run\n` +
        'Content-Type: application/json\n\n' +
        '{ "agb": "<AGB>", "flowId": "FLOW-ZA-01" }';
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // AGB-selectie , chip-multiselect (Blok 1) + status-lijst (onderaan)
  // ═══════════════════════════════════════════════════════════════

  // Filter-predikaat. Wordt gebruikt door zowel de picker (met
  // PICKER_FILTER) als de status-lijst (met ACTIEF_FILTER).
  function isZichtbaarInFilter(entry, filter) {
    if (filter === 'leeg')     return !entry.externNotificatieEndpoint;
    if (filter === 'ingevuld') return !!entry.externNotificatieEndpoint;
    return true; // 'alle'
  }

  // Zichtbare AGB's per filter-set. `filter` is optioneel , default
  // is de picker-filter (deze functie wordt gedeeld door select-all).
  function zichtbareAgbs(filter) {
    const f = filter || PICKER_FILTER;
    return ALLE_AGBS.filter(a => isZichtbaarInFilter(a, f));
  }

  function zichtbareAgbSet(filter) {
    return new Set(zichtbareAgbs(filter).map(a => a.agb));
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[c]));
  }

  // ── Live samenvatting boven de knop ─────────────────────────────
  function bouwSamenvattingTekst() {
    const selectie = [...SELECTIE];
    if (selectie.length === 0) {
      return 'Selecteer eerst één of meer AGB\'s.';
    }
    const naamVoor = (agb) => {
      const entry = ALLE_AGBS.find(a => a.agb === agb);
      return entry ? entry.naam : agb;
    };
    const namen = selectie.map(naamVoor);
    let lijst;
    if (namen.length === 1) {
      lijst = namen[0];
    } else if (namen.length === 2) {
      lijst = `${namen[0]} en ${namen[1]}`;
    } else if (namen.length === 3) {
      lijst = `${namen[0]}, ${namen[1]} en ${namen[2]}`;
    } else {
      lijst = `${namen[0]}, ${namen[1]} en ${namen.length - 2} andere`;
    }
    const n = selectie.length;
    return `Deze endpoints registreren we voor ${n === 1 ? 'de geselecteerde AGB' : `de ${n} geselecteerde AGB's`}: ${lijst}.`;
  }

  function overschrijfGevallen() {
    const selectie = [...SELECTIE];
    return selectie
      .map(agb => ALLE_AGBS.find(a => a.agb === agb))
      .filter(a => a && a.externNotificatieEndpoint);
  }

  // ── Chip-container (Blok 1) ─────────────────────────────────────
  function renderChips() {
    const wrap = $('onb-chip-container');
    if (!wrap) return;
    const knop = $('onb-picker-toggle');
    // Ruim bestaande chips + leeg-tekst; behoud picker-knop.
    wrap.querySelectorAll('.onb-chip, .onb-chip-leeg').forEach(n => n.remove());
    const selectie = [...SELECTIE];
    if (selectie.length === 0) {
      const leeg = document.createElement('span');
      leeg.className = 'text-muted onb-chip-leeg';
      leeg.textContent = 'Nog geen AGB gekozen.';
      wrap.insertBefore(leeg, knop || null);
      return;
    }
    for (const agb of selectie) {
      const entry = ALLE_AGBS.find(a => a.agb === agb);
      const naam = entry ? entry.naam : '';
      const chip = document.createElement('span');
      chip.className = 'onb-chip';
      chip.dataset.agb = agb;
      chip.innerHTML =
        `<b>${escapeHtml(agb)}</b> ${escapeHtml(naam)}` +
        ` <span class="onb-chip-x" role="button" tabindex="0" aria-label="Verwijder ${escapeHtml(agb)}">✕</span>`;
      const x = chip.querySelector('.onb-chip-x');
      x.addEventListener('click', () => {
        SELECTIE.delete(agb);
        renderChips();
        renderPicker();
        updateBulkUi();
      });
      wrap.insertBefore(chip, knop || null);
    }
  }

  // ── Picker-lijst (Blok 1) ───────────────────────────────────────
  function renderPicker() {
    const list = $('onb-picker-list');
    if (!list) return;
    list.innerHTML = '';
    if (!ALLE_AGBS || ALLE_AGBS.length === 0) {
      const leeg = document.createElement('div');
      leeg.className = 'text-muted';
      leeg.style.cssText = 'padding:.35rem .65rem;font-size:.78rem';
      leeg.textContent = 'Geen casus-aanbieders bekend.';
      list.appendChild(leeg);
      return;
    }
    const zichtbaar = zichtbareAgbs(PICKER_FILTER);
    for (const a of zichtbaar) {
      const row = document.createElement('label');
      row.className = 'onb-picker-row';
      row.dataset.agb = a.agb;
      const cbx = document.createElement('input');
      cbx.type = 'checkbox';
      cbx.id = `onb-chk-${a.agb}`;
      cbx.checked = SELECTIE.has(a.agb);
      cbx.addEventListener('change', () => {
        if (cbx.checked) SELECTIE.add(a.agb);
        else SELECTIE.delete(a.agb);
        renderChips();
        updateBulkUi();
      });
      const code = document.createElement('code');
      code.textContent = a.agb;
      const naam = document.createElement('span');
      naam.textContent = a.naam;
      const status = document.createElement('span');
      status.className = 'onb-picker-st';
      status.innerHTML = fijnmazigeIndicatorHtml(a);
      row.appendChild(cbx);
      row.appendChild(code);
      row.appendChild(naam);
      row.appendChild(status);
      list.appendChild(row);
    }
  }

  function togglePicker(open) {
    const picker = $('onb-picker');
    const knop = $('onb-picker-toggle');
    if (!picker || !knop) return;
    const nu = picker.style.display !== 'none';
    const nieuw = typeof open === 'boolean' ? open : !nu;
    picker.style.display = nieuw ? 'block' : 'none';
    knop.setAttribute('aria-expanded', nieuw ? 'true' : 'false');
    if (nieuw) renderPicker();
  }

  // ── UI-update (chips + samenvatting + knop + tellingen) ────────
  function updateBulkUi() {
    const samen = $('onb-samenvatting-tekst');
    if (samen) samen.textContent = bouwSamenvattingTekst();

    // Dynamisch knop-label + disabled + inline reden.
    const knop = $('onb-registreer');
    const reden = $('onb-registreer-reden');
    const endpoint = ($('onb-endpoint') && $('onb-endpoint').value.trim()) || '';
    const n = SELECTIE.size;

    if (knop) {
      if (n === 0) knop.textContent = 'Registreer';
      else if (n === 1) knop.textContent = 'Registreer voor 1 AGB';
      else knop.textContent = `Registreer voor ${n} AGB's`;
    }

    let redenTekst = '';
    let mag = true;
    if (n === 0) { mag = false; redenTekst = 'Selecteer minstens één AGB'; }
    else if (!endpoint) { mag = false; redenTekst = 'Vul een geldig notificatie-endpoint in'; }
    else if (valideerUrl(endpoint)) { mag = false; redenTekst = 'Vul een geldig notificatie-endpoint in'; }
    if (knop) knop.disabled = !mag;
    if (reden) reden.textContent = redenTekst;

    // Overschrijf-preview.
    const overschrijfCbx = $('onb-overschrijven');
    const preview = $('onb-overschrijf-preview');
    if (preview) {
      const gevallen = overschrijfGevallen();
      const nieuweUrl = endpoint;
      if (overschrijfCbx && overschrijfCbx.checked && gevallen.length > 0 && nieuweUrl) {
        const rijen = gevallen.map(a =>
          `<div><code>${a.agb}</code> (${escapeHtml(a.naam)}): ` +
          `<code>${escapeHtml(a.externNotificatieEndpoint)}</code> → ` +
          `<code>${escapeHtml(nieuweUrl)}</code></div>`
        ).join('');
        const preview1 = `<div style="font-weight:600;margin-bottom:.25rem">` +
          `Overschrijven , oud → nieuw (${gevallen.length}):</div>`;
        preview.innerHTML = preview1 + rijen;
        preview.style.display = 'block';
      } else {
        preview.style.display = 'none';
        preview.innerHTML = '';
      }
    }

    // Picker-telling , op basis van PICKER_FILTER.
    const pickerTel = $('onb-picker-telling');
    if (pickerTel) {
      const zichtbaar = zichtbareAgbs(PICKER_FILTER).length;
      const totaal = ALLE_AGBS.length;
      pickerTel.textContent = `${zichtbaar} van ${totaal} zichtbaar · ${SELECTIE.size} geselecteerd`;
    }

    // Lijst-telling , op basis van ACTIEF_FILTER (statuslijst onderaan).
    const lijstTel = $('onb-lijst-filter-telling');
    if (lijstTel) {
      const zichtbaar = zichtbareAgbs(ACTIEF_FILTER).length;
      const totaal = ALLE_AGBS.length;
      lijstTel.textContent = `${zichtbaar} van ${totaal} zichtbaar · ${SELECTIE.size} geselecteerd`;
    }

    // Alles-checkbox (in de picker) , leest zichtbaarheid o.b.v.
    // PICKER_FILTER; select-all werkt alleen op de picker.
    const alleCbx = $('onb-selecteer-alle');
    if (alleCbx) {
      const zichtbaar = zichtbareAgbSet(PICKER_FILTER);
      const zichtbaarInSelectie = [...zichtbaar].filter(a => SELECTIE.has(a));
      alleCbx.checked = zichtbaar.size > 0 && zichtbaarInSelectie.length === zichtbaar.size;
      alleCbx.indeterminate = zichtbaarInSelectie.length > 0 && zichtbaarInSelectie.length < zichtbaar.size;
    }
  }

  // ── Status-lijst rendering (geen checkbox-kolom) ────────────────
  function renderOverzicht() {
    const tbody = $('onb-overzicht-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    if (!ALLE_AGBS || ALLE_AGBS.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="6" class="text-muted" style="text-align:center;padding:.5rem">' +
        'Geen casus-aanbieders bekend.</td></tr>';
      return;
    }
    for (const a of ALLE_AGBS) {
      const zichtbaar = isZichtbaarInFilter(a, ACTIEF_FILTER);

      const tr = document.createElement('tr');
      tr.dataset.agb = a.agb;
      tr.dataset.rij = 'hoofd';
      if (!zichtbaar) tr.style.display = 'none';

      // (0) chevron
      const tdChev = document.createElement('td');
      const chev = document.createElement('button');
      chev.type = 'button';
      chev.className = 'btn btn-secondary';
      chev.style.padding = '.05rem .35rem';
      chev.style.fontSize = '.72rem';
      chev.setAttribute('aria-label', 'Openklap adresboek-inzicht');
      chev.setAttribute('aria-expanded', 'false');
      chev.textContent = '▸';
      chev.addEventListener('click', () => toggleDetail(a.agb, chev));
      tdChev.appendChild(chev);

      // (1) AGB-code
      const tdAgb = document.createElement('td');
      tdAgb.innerHTML = `<code>${escapeHtml(a.agb)}</code>`;

      // (2) naam
      const tdNaam = document.createElement('td');
      tdNaam.textContent = a.naam;

      // (3) fijnmazige indicator "Notificatie ✓ · LR ,"
      const tdInd = document.createElement('td');
      tdInd.dataset.veld = 'indicator';
      tdInd.innerHTML = fijnmazigeIndicatorHtml(a);

      // (4) resultaat-label
      const tdRes = document.createElement('td');
      tdRes.dataset.veld = 'resultaat';
      tdRes.innerHTML = resultaatLabelHtml(LAATSTE_RESULTATEN.get(a.agb));

      // (5) Bewerken-knop
      const tdBew = document.createElement('td');
      const knop = document.createElement('button');
      knop.type = 'button';
      knop.className = 'btn btn-secondary';
      knop.style.padding = '.15rem .5rem';
      knop.style.fontSize = '.72rem';
      knop.textContent = 'Bewerken';
      knop.addEventListener('click', () => bewerkAgb(a.agb));
      tdBew.appendChild(knop);
      // Registratie verwijderen: de AGB is daarna weer een sandbox-partij.
      if (a.heeftExternAdres) {
        const weg = document.createElement('button');
        weg.type = 'button';
        weg.className = 'btn btn-secondary';
        weg.style.padding = '.15rem .5rem';
        weg.style.fontSize = '.72rem';
        weg.style.marginLeft = '.35rem';
        weg.textContent = 'Verwijderen';
        weg.title = 'Registratie verwijderen; notificaties gaan weer naar de sandbox';
        weg.addEventListener('click', () => verwijderAgb(a.agb));
        tdBew.appendChild(weg);
      }

      tr.appendChild(tdChev);
      tr.appendChild(tdAgb);
      tr.appendChild(tdNaam);
      tr.appendChild(tdInd);
      tr.appendChild(tdRes);
      tr.appendChild(tdBew);
      tbody.appendChild(tr);

      // Verborgen detail-rij voor de openklap.
      const detail = document.createElement('tr');
      detail.dataset.agb = a.agb;
      detail.dataset.rij = 'detail';
      detail.style.display = 'none';
      const tdDet = document.createElement('td');
      tdDet.colSpan = 6;
      tdDet.style.background = 'var(--kleur-vlak-zacht)';
      tdDet.style.padding = '.5rem .75rem';
      tdDet.innerHTML = openklapInhoudHtml(a);
      detail.appendChild(tdDet);
      tbody.appendChild(detail);
    }
  }

  // Fijnmazige indicator "Notificatie ✓ · LR ,"
  function fijnmazigeIndicatorHtml(a) {
    const notifOk = !!a.externNotificatieEndpoint;
    const lrOk    = !!a.externRegisterEndpoint;
    const merk = (label, ok) => {
      const kleur = ok ? 'var(--status-gelukt)' : 'var(--kleur-gedempt)';
      const sym = ok ? '✓' : ',';
      return `<span style="color:${kleur};font-weight:${ok ? '600' : '400'}">${label} ${sym}</span>`;
    };
    return `${merk('Notificatie', notifOk)} <span class="text-muted">·</span> ${merk('LR', lrOk)}`;
  }

  // Resultaat-label na een bulk-run.
  function resultaatLabelHtml(res) {
    if (!res) return '<span class="text-muted" style="font-size:.72rem">,</span>';
    const kleur = ({
      nieuw: 'var(--status-gelukt)',
      overschreven: 'var(--status-bezig)',
      overgeslagen_ongewijzigd: 'var(--kleur-gedempt)',
      mislukt: 'var(--status-fout)',
    })[res.status] || 'var(--kleur-gedempt)';
    const label = ({
      nieuw: 'Nieuw',
      overschreven: 'Bijgewerkt',
      overgeslagen_ongewijzigd: 'Overgeslagen',
      mislukt: `Mislukt${res.reden ? ': ' + escapeHtml(res.reden) : ''}`,
    })[res.status] || res.status;
    return `<span style="color:${kleur};font-weight:600;font-size:.75rem">${label}</span>`;
  }

  // Openklap-inhoud per rij (endpoints per systeemrol).
  function openklapInhoudHtml(a) {
    const notif = a.externNotificatieEndpoint || null;
    const reg   = a.externRegisterEndpoint    || null;
    const val = (v) => v
      ? `<code>${escapeHtml(v)}</code>`
      : '<span class="text-muted">niet ingevuld</span>';
    return `
      <div style="font-size:.75rem;font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:var(--text-muted);margin-bottom:.35rem">
        Geregistreerde endpoints per systeemrol (bron: mode-store)
      </div>
      <table class="table table-tight" style="font-size:.78rem;margin:0">
        <tbody>
          <tr>
            <td style="width:60%"><code>${a.agb}_NOTIFICATIE_TST</code> , <code>NOTIFICATIE_BEMIDDELING</code></td>
            <td>${val(notif)}</td>
          </tr>
          <tr>
            <td><code>${a.agb}_NOTIFICATIE_TST</code> , <code>NOTIFICATIE_LEVERING</code></td>
            <td>${val(notif)}</td>
          </tr>
          <tr>
            <td><code>${a.agb}_REGISTER_TST</code> , <code>REGISTER</code></td>
            <td>${val(reg)}</td>
          </tr>
        </tbody>
      </table>
    `;
  }

  // Openklap-toggle in de status-lijst.
  function toggleDetail(agb, chevBtn) {
    const tbody = $('onb-overzicht-tbody');
    if (!tbody) return;
    const detail = tbody.querySelector(`tr[data-rij="detail"][data-agb="${agb}"]`);
    if (!detail) return;
    const open = detail.style.display !== 'none';
    detail.style.display = open ? 'none' : 'table-row';
    if (chevBtn) {
      chevBtn.textContent = open ? '▸' : '▾';
      chevBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
    }
  }

  // ── Bewerken = N=1-variant, laadt AGB in Blok 1 ────────────────
  async function verwijderAgb(agb) {
    if (typeof window !== 'undefined' && typeof window.confirm === 'function'
        && !window.confirm(`Registratie van AGB ${agb} verwijderen? Notificaties voor deze AGB gaan daarna weer naar de sandbox.`)) {
      return;
    }
    const status = $('onb-overzicht-status');
    try {
      const resp = await fetch('/api/modus/extern-verwijder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agb }),
      });
      const j = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        if (status) status.textContent = `Verwijderen mislukt: ${j.error || `HTTP ${resp.status}`}`;
        return;
      }
      await vulOverzicht({ behoudResultaten: true });
      if (status) status.textContent = `Registratie van AGB ${agb} verwijderd; notificaties gaan weer naar de sandbox.`;
      if (typeof window !== 'undefined' && window.LeanVinkje && typeof window.LeanVinkje.actualiseer === 'function') {
        window.LeanVinkje.actualiseer();
      }
    } catch (err) {
      if (status) status.textContent = `Netwerk-fout: ${err.message}`;
    }
  }

  function bewerkAgb(agb) {
    SELECTIE = new Set([agb]);
    // Chips + picker-rijen updaten. De picker klapt NIET automatisch
    // open (AC-I1 e): er staat al één chip zichtbaar.
    renderChips();
    renderPicker();
    updateBulkUi();
    // Scroll naar de kop van Blok 1 (AC-I1 c) + focus op notificatie-
    // endpoint (AC-I1 d).
    const blok = $('onb-blok-registreer');
    if (blok && typeof blok.scrollIntoView === 'function') {
      blok.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    const inp = $('onb-endpoint');
    if (inp && typeof inp.focus === 'function') {
      inp.focus();
    }
  }

  // ── Select-all (respecteert PICKER_FILTER) ─────────────────────
  function toggleSelecteerAlle(bron) {
    const zichtbaar = zichtbareAgbSet(PICKER_FILTER);
    if (bron.checked) {
      for (const agb of zichtbaar) SELECTIE.add(agb);
    } else {
      for (const agb of zichtbaar) SELECTIE.delete(agb);
    }
    renderChips();
    renderPicker();
    updateBulkUi();
  }

  // ── Picker-filter-wisseling (Blok 1) ───────────────────────────
  function zetPickerFilter(waarde) {
    PICKER_FILTER = waarde;
    renderPicker();
    updateBulkUi();
  }

  // ── Status-lijst-filter-wisseling (onderaan) ───────────────────
  function zetFilter(waarde) {
    ACTIEF_FILTER = waarde;
    // Selectie NIET wissen bij filter-wisseling; wel de zichtbaarheid
    // per rij updaten.
    const tbody = $('onb-overzicht-tbody');
    if (tbody) {
      for (const a of ALLE_AGBS) {
        const tr = tbody.querySelector(`tr[data-rij="hoofd"][data-agb="${a.agb}"]`);
        const det = tbody.querySelector(`tr[data-rij="detail"][data-agb="${a.agb}"]`);
        const zichtbaar = isZichtbaarInFilter(a, ACTIEF_FILTER);
        if (tr) tr.style.display = zichtbaar ? '' : 'none';
        if (det && !zichtbaar) det.style.display = 'none';
      }
    }
    updateBulkUi();
  }

  // ═══════════════════════════════════════════════════════════════
  // Bulk-registratie POST , ITEM-0154 fase B (AC-B1..B4)
  // ═══════════════════════════════════════════════════════════════

  function berekenResultaatSamenvatting(resultaten) {
    if (!Array.isArray(resultaten)) {
      return { tekst: '', volledigSucces: false, aangesloten: 0, totaal: 0, mislukt: 0 };
    }
    const totaal = resultaten.length;
    const mislukt = resultaten.filter((r) => r && r.status === 'mislukt').length;
    const aangesloten = totaal - mislukt;
    return {
      tekst: `${aangesloten} van ${totaal} aangesloten`,
      volledigSucces: totaal > 0 && mislukt === 0,
      aangesloten,
      totaal,
      mislukt,
    };
  }

  function zetKnopBezig(bezig) {
    const knop = $('onb-registreer');
    if (!knop) return;
    if (bezig) {
      knop.disabled = true;
      knop.dataset.bezig = 'true';
      const spinner =
        '<span class="onb-spinner" aria-hidden="true" ' +
        'style="display:inline-block;width:.9em;height:.9em;margin-right:.4em;' +
        'background:currentColor;' +
        '-webkit-mask:url(/img/lucide/loader-circle.svg) center/contain no-repeat;' +
        'mask:url(/img/lucide/loader-circle.svg) center/contain no-repeat;' +
        'vertical-align:-.15em;animation:onb-spin 0.9s linear infinite"></span>';
      knop.innerHTML = spinner + 'Registreren…';
    } else {
      knop.dataset.bezig = 'false';
      knop.textContent = 'Registreer';
      updateBulkUi();
    }
  }

  function ensureSpinnerCss() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('onb-spinner-css')) return;
    const st = document.createElement('style');
    st.id = 'onb-spinner-css';
    st.textContent =
      '@keyframes onb-spin { to { transform: rotate(360deg); } }\n' +
      '#onb-registreer:active:not(:disabled) { transform: scale(0.97); transition: transform 80ms ease-out; }\n';
    document.head.appendChild(st);
  }

  function verbergUitkomstKaarten() {
    for (const id of ['onb-uitkomst-succes', 'onb-uitkomst-deels']) {
      const el = $(id);
      if (el) el.remove();
    }
  }

  function toonDeelsMislukt(samen, resultatenMap) {
    const anker = $('onb-registreer-status');
    if (!anker || !anker.parentElement) return;
    const card = document.createElement('div');
    card.id = 'onb-uitkomst-deels';
    card.className = 'kaart';
    card.style.cssText =
      'border:1px solid var(--status-waarschuwing);background:var(--kleur-wit);border-radius:0;' +
      'padding:.75rem 1rem;margin-top:.75rem;max-width:680px';
    const mislukteRijen = [...resultatenMap.entries()]
      .filter(([, r]) => r && r.status === 'mislukt');
    const rijenHtml = mislukteRijen.map(([agb, r]) => {
      const entry = ALLE_AGBS.find((a) => a.agb === agb);
      const naam = entry ? entry.naam : agb;
      const reden = r.reden ? escapeHtml(r.reden) : 'reden onbekend';
      return `<li style="margin:.25rem 0">
        <strong>${escapeHtml(naam)}</strong> (<code>${escapeHtml(agb)}</code>) ,
        ${reden}.
        <a href="#" class="link onb-herstel-link" data-agb="${escapeHtml(agb)}"
           style="margin-left:.35rem">probeer ${escapeHtml(naam)} opnieuw</a>
      </li>`;
    }).join('');
    card.innerHTML =
      `<h4 style="margin:0 0 .5rem;font-size:.95rem">${escapeHtml(samen.tekst)}</h4>` +
      `<p style="margin:.25rem 0;font-size:.85rem">Voor ${samen.mislukt} van de ${samen.totaal} AGB('s) ging het mis. Per rij een reden en een herstel-actie:</p>` +
      `<ul style="margin:.25rem 0 .5rem 1.1rem;padding:0;font-size:.85rem">${rijenHtml}</ul>`;
    anker.parentElement.appendChild(card);
    card.querySelectorAll('.onb-herstel-link').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        bewerkAgb(a.dataset.agb);
      });
    });
  }

  function toonVolledigSucces(samen) {
    const anker = $('onb-registreer-status');
    if (!anker || !anker.parentElement) return;
    const card = document.createElement('div');
    card.id = 'onb-uitkomst-succes';
    card.className = 'kaart';
    card.style.cssText =
      'border:1px solid var(--status-gelukt);background:var(--kleur-wit);border-radius:0;' +
      'padding:.75rem 1rem;margin-top:.75rem;max-width:680px';
    card.innerHTML =
      `<h4 style="margin:0 0 .5rem;font-size:.95rem">Geregistreerd , ${escapeHtml(samen.tekst)}</h4>` +
      `<p style="margin:.25rem 0;font-size:.85rem">In stap 3 (Ketentest-reis of Losse situatie testen) ontvang je op deze endpoints je eerste notificatie.</p>` +
      `<div class="actieknoppen" style="margin-top:.5rem">` +
      `  <a class="btn btn-secondary btn-sm" href="#onboarding-leverancier" data-onb-controleer>Controleer je vermelding in het adresboek</a>` +
      `</div>`;
    anker.parentElement.appendChild(card);
    const ctrl = card.querySelector('[data-onb-controleer]');
    if (ctrl) {
      ctrl.addEventListener('click', (e) => {
        e.preventDefault();
        // De adresboek-inhoud staat in blok 2 van deze pagina: ververs de
        // tabellen, klap de aanbieders open en scroll ernaartoe.
        if (typeof window.init_test_adresboek === 'function') window.init_test_adresboek();
        const acc = document.getElementById('onb-adresboek-aanbieders');
        if (acc) { acc.open = true; acc.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      });
    }
  }

  async function voerBulkRegistratieUit() {
    verbergFout();
    verbergUitkomstKaarten();
    ensureSpinnerCss();
    const endpoint = ($('onb-endpoint') && $('onb-endpoint').value.trim()) || '';
    const lrEndpoint = ($('onb-lr-endpoint') && $('onb-lr-endpoint').value.trim()) || '';
    const overschrijven = !!($('onb-overschrijven') && $('onb-overschrijven').checked);

    const foutUrl = valideerUrl(endpoint);
    if (foutUrl) return toonFout(foutUrl);
    if (lrEndpoint) {
      const foutLr = valideerUrl(lrEndpoint);
      if (foutLr) return toonFout(`Leveringsregister-endpoint: ${foutLr}`);
    }
    const agbs = [...SELECTIE];
    if (agbs.length === 0) return toonFout('Selecteer minstens één AGB.');

    LAATSTE_RESULTATEN = new Map();
    for (const agb of agbs) werkResultaatCelBij(agb, null);

    const status = $('onb-registreer-status');
    if (status) status.textContent = `Registreren voor ${agbs.length} AGB('s)…`;
    zetKnopBezig(true);

    const alleResultaten = [];
    try {
      for (const agb of agbs) {
        let res;
        try {
          const resp = await fetch('/api/modus/bulk-registreer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              agbs: [agb],
              notificatieEndpoint: endpoint,
              registerEndpoint: lrEndpoint || null,
              overschrijven,
            }),
          });
          if (!resp.ok) {
            const tekst = await resp.text();
            res = { agb, status: 'mislukt', reden: `HTTP ${resp.status}: ${tekst.slice(0, 200)}` };
          } else {
            const data = await resp.json();
            const eersteResultaat = (data.resultaten || [])[0];
            res = eersteResultaat || { agb, status: 'mislukt', reden: 'lege response' };
            if (!res.agb) res.agb = agb;
          }
        } catch (err) {
          res = { agb, status: 'mislukt', reden: `Netwerk-fout: ${err.message}` };
        }
        LAATSTE_RESULTATEN.set(res.agb, res);
        alleResultaten.push(res);
        werkResultaatCelBij(res.agb, res);
      }
    } finally {
      zetKnopBezig(false);
    }

    // Mislukte rijen behouden selectie; succesvolle rijen deselecteren.
    for (const [agb, res] of LAATSTE_RESULTATEN.entries()) {
      if (res.status !== 'mislukt') SELECTIE.delete(agb);
    }

    // Overzicht opnieuw laden zodat fijnmazige indicator + openklap
    // bijgewerkt worden op basis van de nieuwe mode-store-stand.
    await vulOverzicht({ behoudResultaten: true });

    const samen = berekenResultaatSamenvatting(alleResultaten);
    if (status) {
      const map = { nieuw: 0, overschreven: 0, overgeslagen_ongewijzigd: 0, mislukt: 0 };
      for (const r of alleResultaten) map[r.status] = (map[r.status] || 0) + 1;
      status.textContent =
        `Klaar. ${map.nieuw} nieuw · ${map.overschreven} bijgewerkt · ` +
        `${map.overgeslagen_ongewijzigd} overgeslagen · ${map.mislukt} mislukt.`;
    }
    if (samen.volledigSucces) {
      toonVolledigSucces(samen);
    } else if (samen.mislukt > 0) {
      toonDeelsMislukt(samen, LAATSTE_RESULTATEN);
    }
  }

  function werkResultaatCelBij(agb, res) {
    const tbody = $('onb-overzicht-tbody');
    if (!tbody) return;
    const tr = tbody.querySelector(`tr[data-rij="hoofd"][data-agb="${agb}"]`);
    if (!tr) return;
    const cel = tr.querySelector('td[data-veld="resultaat"]');
    if (cel) cel.innerHTML = resultaatLabelHtml(res);
  }

  // ═══════════════════════════════════════════════════════════════
  // Overzicht laden (bij page-load én na een bulk-run)
  // ═══════════════════════════════════════════════════════════════
  async function vulOverzicht(opts) {
    const behoud = opts && opts.behoudResultaten;
    const status = $('onb-overzicht-status');
    if (status) status.textContent = 'Laden…';
    try {
      const resp = await fetch('/api/modus/overzicht');
      if (!resp.ok) {
        if (status) status.textContent = `Fout bij laden (HTTP ${resp.status}).`;
        return;
      }
      const data = await resp.json();
      ALLE_AGBS = data.agbs || [];
      if (!behoud) LAATSTE_RESULTATEN = new Map();
      renderOverzicht();
      renderChips();
      renderPicker();
      updateBulkUi();
      if (status) status.textContent = '';
    } catch (err) {
      if (status) status.textContent = `Netwerk-fout: ${err.message}`;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // ITEM-0158 · Aansluit-schakelaars (LR + PEP) , bediening
  // ═══════════════════════════════════════════════════════════════

  async function _haalPepSwitchStand() {
    try {
      const r = await fetch('/api/modus/pep-switch');
      if (!r || !r.ok) return true;
      const j = await r.json();
      return j.pepAan === true;
    } catch (_) { return true; }
  }

  async function _zetPepSwitchStand(pepAan) {
    try {
      const r = await fetch('/api/modus/pep-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pepAan: pepAan === true }),
      });
      return !!(r && r.ok);
    } catch (_) { return false; }
  }

  async function _haalLrSwitchStand() {
    try {
      const r = await fetch('/api/modus/lr-switch');
      if (!r || !r.ok) return false;
      const j = await r.json();
      return j.lrAan === true;
    } catch (_) { return false; }
  }

  async function _zetLrSwitchStand(lrAan) {
    try {
      const r = await fetch('/api/modus/lr-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lrAan: lrAan === true }),
      });
      return !!(r && r.ok);
    } catch (_) { return false; }
  }

  function _renderPepSwitchUi(pepAan) {
    const wrap = $('onb-pep-switch');
    if (!wrap) return;
    const knoppen = wrap.querySelectorAll('button[data-pep]');
    knoppen.forEach((b) => {
      const actief = (b.dataset.pep === 'aan') === (pepAan === true);
      b.setAttribute('aria-pressed', actief ? 'true' : 'false');
      b.style.background = actief ? 'var(--kleur-vlak-zacht)' : 'transparent';
      b.style.fontWeight = actief ? '600' : 'normal';
    });
  }

  function _renderLrSwitchUi(lrAan) {
    const wrap = $('onb-lr-switch');
    if (!wrap) return;
    const knoppen = wrap.querySelectorAll('button[data-lr]');
    knoppen.forEach((b) => {
      const actief = (b.dataset.lr === 'aan') === (lrAan === true);
      b.setAttribute('aria-pressed', actief ? 'true' : 'false');
      b.style.background = actief ? 'var(--kleur-vlak-zacht)' : 'transparent';
      b.style.fontWeight = actief ? '600' : 'normal';
    });
  }

  function _bindPepSwitch() {
    const wrap = $('onb-pep-switch');
    if (!wrap || wrap._onbBound) return;
    wrap._onbBound = true;
    wrap.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-pep]');
      if (!btn) return;
      const nieuw = btn.dataset.pep === 'aan';
      _renderPepSwitchUi(nieuw); // optimistic
      const ok = await _zetPepSwitchStand(nieuw);
      if (ok) {
        // ITEM-0159 , geslaagde omzetting herschrijft het adresboek.
        updatePepAdresboekMelding(true);
      } else {
        // Rollback naar actuele server-stand (ITEM-0159 AC-2).
        updatePepAdresboekMelding(false);
        const actueel = await _haalPepSwitchStand();
        _renderPepSwitchUi(actueel);
      }
    });
  }

  function _bindLrSwitch() {
    const wrap = $('onb-lr-switch');
    if (!wrap || wrap._onbBound) return;
    wrap._onbBound = true;
    wrap.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-lr]');
      if (!btn) return;
      const nieuw = btn.dataset.lr === 'aan';
      _renderLrSwitchUi(nieuw); // optimistic
      const ok = await _zetLrSwitchStand(nieuw);
      if (!ok) {
        const actueel = await _haalLrSwitchStand();
        _renderLrSwitchUi(actueel);
      }
      // Met LR uit is een LR-adres niet nodig: het zijbalk-vinkje telt dan anders.
      if (window.LeanVinkje) window.LeanVinkje.actualiseer();
      // ITEM-0159 AC-12 , LR-switch triggert BEWUST GEEN her-download-
      // melding: het downloadbare adresboek wijzigt niet door deze
      // schakelaar.
    });
  }

  async function _initAansluitSchakelaars() {
    const [pepAan, lrAan] = await Promise.all([
      _haalPepSwitchStand(),
      _haalLrSwitchStand(),
    ]);
    _renderPepSwitchUi(pepAan);
    _renderLrSwitchUi(lrAan);
    _bindPepSwitch();
    _bindLrSwitch();
  }

  // ═══════════════════════════════════════════════════════════════
  // Init
  // ═══════════════════════════════════════════════════════════════
  function init_onboarding_leverancier() {
    vulKoppelUrls();
    vulOverzicht();
    _initAansluitSchakelaars();
    // Adresboek-tabellen in blok 2 (test-adresboek.js, preload in index.html).
    if (typeof window.init_test_adresboek === 'function') window.init_test_adresboek();

    // ITEM-0154 AC-B5 , bronhouder-tooltip toepassen op elk
    // data-bronhouder-tooltip="sandbox-naar-jouw-register"-element.
    if (typeof window !== 'undefined'
        && window.LeanTooltip
        && typeof window.LeanTooltip.pasBronhouderTooltipToe === 'function') {
      window.LeanTooltip.pasBronhouderTooltipToe(document);
    }

    // Registreer-knop
    const knop = $('onb-registreer');
    if (knop) knop.addEventListener('click', voerBulkRegistratieUit);

    // Endpoint-velden
    const endpoint = $('onb-endpoint');
    if (endpoint) {
      endpoint.addEventListener('input', () => { updateBulkUi(); updateLocalhostMelding(); });
      endpoint.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && knop && !knop.disabled) {
          e.preventDefault();
          voerBulkRegistratieUit();
        }
      });
    }
    const lrEndpoint = $('onb-lr-endpoint');
    if (lrEndpoint) lrEndpoint.addEventListener('input', () => { updateBulkUi(); updateLocalhostMelding(); });
    updateLocalhostMelding();

    // Overschrijven-vinkje
    const over = $('onb-overschrijven');
    if (over) over.addEventListener('change', updateBulkUi);

    // Picker: toggle-knop
    const pickerToggle = $('onb-picker-toggle');
    if (pickerToggle) pickerToggle.addEventListener('click', () => togglePicker());

    // Picker: alles-checkbox
    const alleCbx = $('onb-selecteer-alle');
    if (alleCbx) alleCbx.addEventListener('change', () => toggleSelecteerAlle(alleCbx));

    // Picker-filter-radio's (Blok 1) , onafhankelijk van de lijst-filter.
    for (const val of ['alle', 'leeg', 'ingevuld']) {
      const radio = $(`onb-picker-filter-${val}`);
      if (radio) radio.addEventListener('change', () => zetPickerFilter(val));
    }

    // Lijst-filter-radio's (status-lijst onderaan) , onafhankelijk.
    for (const val of ['alle', 'leeg', 'ingevuld']) {
      const radio = $(`onb-lijst-filter-${val}`);
      if (radio) radio.addEventListener('change', () => zetFilter(val));
    }
  }

  // Expose voor SPA-loader.
  if (typeof window !== 'undefined') {
    window.init_onboarding_leverancier = init_onboarding_leverancier;
  }

  // Node/test-export: zuivere helpers (geen DOM-code).
  if (typeof module !== 'undefined' && typeof module.exports !== 'undefined') {
    module.exports._internal = {
      valideerAgb,
      valideerUrl,
      bouwRecord,
      berekenKoppelUrls,
      bouwRecordRegistratie,
      LR_AUTH_PLACEHOLDER,
      berekenResultaatSamenvatting,
      bepaalLocalhostMelding,
      bepaalPepAdresboekMelding,
      updatePepAdresboekMelding,
      _haalPepSwitchStand,
      _zetPepSwitchStand,
      _haalLrSwitchStand,
      _zetLrSwitchStand,
      _renderPepSwitchUi,
      _renderLrSwitchUi,
      _bindPepSwitch,
      _bindLrSwitch,
      _initAansluitSchakelaars,
    };
  }
})();
