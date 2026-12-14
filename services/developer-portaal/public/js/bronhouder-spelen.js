// ═══════════════════════════════════════════════════════════════════
// bronhouder-spelen.js — pagina "Bronhouder spelen"
// ───────────────────────────────────────────────────────────────────
// Kies een casus, bekijk de stand in IR en BR en voer als zorgkantoor of
// CIZ een wijziging door via /api/bronhouder-spelen (src/bronhouder-
// spelen.js). Het register stuurt daarna zelf de notificaties.
//
// De pure helpers (velden per actie, body bouwen) zijn ook in node
// bruikbaar voor bronhouder-spelen-ui.test.js.
// ═══════════════════════════════════════════════════════════════════

const BS_CODES = {
  leveringsvorm: [['4', 'Verblijf'], ['5', 'Volledig pakket thuis (VPT)'], ['7', 'Modulair pakket thuis (MPT)'],
                  ['2', 'Persoonsgebonden budget (PGB)'], ['8', 'Deeltijdverblijf (DTV)'], ['9', 'Verkeerde bed (VKB)']],
  soortToewijzing: [['1', 'Regulier'], ['3', 'Overbrugging'], ['5', 'Administratief']],
  redenIntrekking: [['1', 'Cliënt overleden'], ['2', 'Negatief indicatiebesluit'], ['3', 'Herindicatie'],
                    ['4', 'Overplaatsing'], ['5', 'Wijziging leveringsvorm'], ['6', 'Uitstroom'],
                    ['7', 'Andere aanbieder heeft de cliënt in zorg genomen'], ['8', 'Verhuizing']],
  regierol: [['2', 'Dossierhouder'], ['1', 'Coördinator zorg thuis']],
  opname: [['', '(ongewijzigd)'], ['1', 'Ja'], ['2', 'Nee']],
  // Indicatieregister (iwlz-specs/indicatieregister-2/codelijsten)
  soortWlzindicatie: [['1', 'CIZ indicatie'], ['2', 'BJZ indicatie'], ['3', 'CIZ/BJZ indicatie'], ['4', 'Experimenten']],
  grondslag: [['01', 'Somatische ziekte/aandoening'], ['02', 'Psychogeriatrische ziekte/aandoening'],
              ['03', 'Psychiatrische aandoening, psychische stoornis'], ['04', 'Lichamelijke handicap'],
              ['05', 'Verstandelijke handicap'], ['06', 'Zintuiglijke handicap'], ['07', 'Psychosociale problemen']],
  financiering: [['1', 'Wlz'], ['2', 'Wlz, voorheen Wlz-indiceerbaar'], ['3', 'Subsidieregeling'], ['4', 'Anders']],
  meerzorg: [['', '(niet ingevuld)'], ['1', 'Ja'], ['2', 'Nee']],
  vorigeVervallen: [['1', 'Ja, dag vóór de ingangsdatum (IRI0009)'], ['2', 'Nee']],
};

function bsVandaag() {
  return new Date().toISOString().slice(0, 10);
}

// Velden per actie. `spec: true` = keuze uit de toewijzingen van de casus;
// `leeg: true` = optionele datum zonder voorinvulling; `type: 'info'` =
// alleen uitleg, geen invoer.
function bsVeldenVoor(actie) {
  switch (actie) {
    case 'zk/bemiddeling': return [
      { naam: 'verantwoordelijkheid', label: 'Verantwoordelijkheid vanaf', type: 'info',
        tekst: 'afgiftedatum van de indicatie (BRG0019)' },
    ];
    case 'zk/toewijzing': return [
      { naam: 'instelling', label: 'AGB zorgaanbieder', type: 'agb' },
      { naam: 'leveringsvorm', label: 'Leveringsvorm', opties: BS_CODES.leveringsvorm },
      { naam: 'zzpCode', label: 'Zorgprofiel', type: 'zzp' },
      { naam: 'soortToewijzing', label: 'Soort toewijzing', opties: BS_CODES.soortToewijzing },
      { naam: 'toewijzingIngangsdatum', label: 'Ingangsdatum', type: 'date' },
    ];
    case 'zk/wijzigen': return [
      { naam: 'bemiddelingspecificatieID', label: 'Toewijzing', spec: true },
      { naam: 'percentage', label: 'Percentage (10000 = 100%)', type: 'text' },
      { naam: 'opname', label: 'Opname', opties: BS_CODES.opname },
    ];
    case 'zk/beeindigen': return [
      { naam: 'bemiddelingspecificatieID', label: 'Toewijzing', spec: true },
      { naam: 'toewijzingEinddatum', label: 'Einddatum', type: 'date' },
      { naam: 'redenIntrekking', label: 'Reden', opties: BS_CODES.redenIntrekking },
    ];
    case 'zk/verwijderen': return [
      { naam: 'bemiddelingspecificatieID', label: 'Toewijzing', spec: true },
    ];
    case 'zk/regiehouder': return [
      { naam: 'instelling', label: 'AGB zorgaanbieder', type: 'agb' },
      { naam: 'regierol', label: 'Regierol', opties: BS_CODES.regierol },
      { naam: 'ingangsdatum', label: 'Ingangsdatum', type: 'date' },
    ];
    case 'ciz/nieuw': return [
      { naam: 'besluitnummer', label: 'Besluitnummer', type: 'besluit' },
      { naam: 'soortWlzindicatie', label: 'Soort indicatie', opties: BS_CODES.soortWlzindicatie },
      { naam: 'afgiftedatum', label: 'Afgiftedatum', type: 'date' },
      { naam: 'ingangsdatum', label: 'Ingangsdatum', type: 'date' },
      { naam: 'einddatum', label: 'Einddatum (optioneel)', type: 'date', leeg: true },
      { naam: 'grondslag', label: 'Grondslag', opties: BS_CODES.grondslag },
      { naam: 'zzpCode', label: 'Zorgprofiel', type: 'zzp' },
      { naam: 'financiering', label: 'Financiering', opties: BS_CODES.financiering },
      { naam: 'meerzorg', label: 'Meerzorg', opties: BS_CODES.meerzorg },
      { naam: 'vorigeVervallen', label: 'Eerdere besluiten laten vervallen', opties: BS_CODES.vorigeVervallen },
    ];
    case 'ciz/vervallen': return [
      { naam: 'vervaldatum', label: 'Vervaldatum', type: 'date' },
    ];
    default: return [];
  }
}

// Voorstel voor een nieuw besluitnummer: één hoger dan het hoogste
// besluitnummer van de cliënt (uniek per cliënt, IRB0023).
function bsVolgendBesluitnummer(stand) {
  const nummers = [stand?.indicatie, ...(stand?.overigeIndicaties || [])]
    .filter(Boolean).map((x) => Number(x.besluitnummer) || 0);
  return String(Math.max(0, ...nummers) + 1);
}

// Keuzelijst met de indicaties van de cliënt: de gekozen indicatie en de
// overige, oudste besluit eerst; de indicatie van de casus krijgt "(casus)".
function bsIndicatieOpties(stand) {
  if (!stand) return [];
  return [stand.indicatie, ...(stand.overigeIndicaties || [])]
    .filter(Boolean)
    .sort((x, y) => Number(x.besluitnummer) - Number(y.besluitnummer))
    .map((x) => ({
      waarde: x.wlzindicatieID,
      label: `Besluit ${x.besluitnummer} · ingang ${x.ingangsdatum}${x.vervaldatum ? ' · vervallen' : ''}` +
        `${x.wlzindicatieID === stand.ankerWlzIndicatieID ? ' (casus)' : ''}`,
    }));
}

// Body voor POST /api/bronhouder-spelen/<actie>: casus + ingevulde velden
// (lege optionele velden weglaten).
function bsBouwBody(casus, waarden) {
  const body = { casus };
  for (const [k, v] of Object.entries(waarden || {})) {
    if (v != null && String(v).trim() !== '') body[k] = String(v).trim();
  }
  return body;
}

function bsEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function init_bronhouder_spelen() {
  const $ = (id) => document.getElementById(id);
  const casusSel = $('bs-casus');
  const actieSel = $('bs-actie');
  const velden = $('bs-velden');
  const standEl = $('bs-stand');
  const kopEl = $('bs-kop');
  const resEl = $('bs-resultaat');
  const indicatieSel = $('bs-indicatie');
  if (!casusSel || !actieSel) return;

  let data = null;   // /api/voorbeelddata
  let stand = null;  // /api/bronhouder-spelen/casus/:casus
  let gekozenIndicatie = null; // null = indicatie van de casus

  const aanbiederNaam = (agb) => {
    const a = (data?.registry?.aanbieders || []).find((x) => x.agb === agb);
    return a ? `${agb} (${a.naam})` : agb;
  };

  function renderStand() {
    if (!stand) { standEl.innerHTML = '<span class="text-muted">Kies een casus.</span>'; return; }
    kopEl.innerHTML = `Cliënt: <strong>${bsEsc(stand.client?.naam || '')}</strong> · BSN ${bsEsc(stand.client?.bsn || '')}` +
      ` · zorgkantoor <code>${bsEsc(stand.uzovi)}</code>`;
    const ind = stand.indicatie;
    const specs = stand.bemiddeling?.bemiddelingspecificatie || [];
    const rhs = stand.bemiddeling?.regiehouder || [];
    const indHtml = ind
      ? `<p style="margin:0 0 .5rem"><strong>Indicatie</strong> (Indicatieregister): besluit ${bsEsc(ind.besluitnummer)},
         ingang ${bsEsc(ind.ingangsdatum)}${ind.einddatum ? `, einde ${bsEsc(ind.einddatum)}` : ''}${ind.vervaldatum ? `, <strong>vervallen per ${bsEsc(ind.vervaldatum)}</strong>` : ''},
         zorgprofiel ${bsEsc((ind.geindiceerdZorgzwaartepakket || []).map((z) => z.zzpCode).join(', '))}</p>`
      : '<p class="text-muted">Geen indicatie gevonden. Laad de testdata op <em>Aan de slag</em>.</p>';
    const overige = stand.overigeIndicaties || [];
    const overigeHtml = overige.length
      ? `<p style="margin:0 0 .25rem"><strong>Andere indicatiebesluiten</strong> van deze cliënt:</p><ul style="margin:0 0 .5rem">${overige.map((x) =>
          `<li>besluit ${bsEsc(x.besluitnummer)}, ingang ${bsEsc(x.ingangsdatum)}${x.einddatum ? `, einde ${bsEsc(x.einddatum)}` : ''}${x.vervaldatum ? `, vervallen per ${bsEsc(x.vervaldatum)}` : ''},
           zorgprofiel ${bsEsc((x.geindiceerdZorgzwaartepakket || []).map((z) => z.zzpCode).join(', '))}
           <span class="text-muted" style="font-size:.78rem">(${bsEsc(x.wlzindicatieID)})</span></li>`).join('')}</ul>`
      : '';
    const specRijen = specs.map((s) => `<tr>
        <td>${bsEsc(aanbiederNaam(s.instelling))}</td><td>${bsEsc(s.leveringsvorm)}</td><td>${bsEsc(s.zzpCode)}</td>
        <td>${bsEsc(s.toewijzingIngangsdatum)}</td><td>${bsEsc(s.toewijzingEinddatum || '')}</td>
        <td>${bsEsc(s.percentage)}</td><td>${bsEsc(s.redenIntrekking || '')}</td>
        <td><code style="font-size:.75rem">${bsEsc(s.bemiddelingspecificatieID)}</code></td></tr>`).join('');
    const rhRijen = rhs.map((r) => `<li>${bsEsc(aanbiederNaam(r.instelling))}: regierol ${bsEsc(r.regierol)},
        vanaf ${bsEsc(r.ingangsdatum)}${r.einddatum ? ` tot ${bsEsc(r.einddatum)}` : ''}</li>`).join('');
    standEl.innerHTML = indHtml + overigeHtml +
      `<p style="margin:.5rem 0 .25rem"><strong>Toewijzingen</strong> (Bemiddelingsregister)</p>` +
      (specs.length
        ? `<table class="table" style="font-size:.82rem"><thead><tr><th>Zorgaanbieder</th><th>Leveringsvorm</th>
            <th>Zorgprofiel</th><th>Ingang</th><th>Einde</th><th>Percentage</th><th>Reden intrekking</th><th>bemiddelingspecificatieID</th></tr></thead>
            <tbody>${specRijen}</tbody></table>`
        : (stand.bemiddeling ? '<p class="text-muted">Geen toewijzingen.</p>'
          : '<p class="text-muted">Voor deze indicatie is nog geen bemiddeling. Kies <em>Bemiddeling aanmaken voor deze indicatie</em>.</p>')) +
      `<p style="margin:.5rem 0 .25rem"><strong>Regiehouders</strong></p>` +
      (rhs.length ? `<ul style="margin:0">${rhRijen}</ul>` : '<p class="text-muted">Geen regiehouders.</p>');
  }

  function renderVelden() {
    const specs = stand?.bemiddeling?.bemiddelingspecificatie || [];
    const zzp = (stand?.indicatie?.geindiceerdZorgzwaartepakket || [])[0]?.zzpCode || '';
    velden.innerHTML = bsVeldenVoor(actieSel.value).map((v) => {
      let input;
      if (v.type === 'info') {
        input = `<span style="font-size:.85rem">${bsEsc(v.tekst)}${stand?.indicatie?.afgiftedatum ? `: <strong>${bsEsc(stand.indicatie.afgiftedatum)}</strong>` : ''}</span>`;
      } else if (v.spec) {
        input = `<select data-veld="${v.naam}" style="width:360px">${specs.map((s) =>
          `<option value="${bsEsc(s.bemiddelingspecificatieID)}">${bsEsc(aanbiederNaam(s.instelling))} · vanaf ${bsEsc(s.toewijzingIngangsdatum)}${s.toewijzingEinddatum ? ` t/m ${bsEsc(s.toewijzingEinddatum)}` : ''}</option>`).join('')}</select>`;
      } else if (v.opties) {
        input = `<select data-veld="${v.naam}">${v.opties.map(([w, l]) =>
          `<option value="${bsEsc(w)}">${w ? `${bsEsc(w)} · ` : ''}${bsEsc(l)}</option>`).join('')}</select>`;
      } else if (v.type === 'date') {
        input = `<input type="date" data-veld="${v.naam}" value="${v.leeg ? '' : bsVandaag()}">`;
      } else if (v.type === 'besluit') {
        input = `<input type="text" data-veld="${v.naam}" value="${bsEsc(bsVolgendBesluitnummer(stand))}" style="width:8rem">`;
      } else if (v.type === 'zzp') {
        input = `<input type="text" data-veld="${v.naam}" value="${bsEsc(zzp)}" style="width:6rem">`;
      } else if (v.type === 'agb') {
        input = `<input type="text" data-veld="${v.naam}" list="bs-agbs" placeholder="09090001" style="width:9rem">`;
      } else {
        input = `<input type="text" data-veld="${v.naam}" style="width:9rem">`;
      }
      return `<div class="field"><label>${bsEsc(v.label)}</label>${input}</div>`;
    }).join('') +
      `<datalist id="bs-agbs">${(data?.registry?.aanbieders || []).map((a) =>
        `<option value="${bsEsc(a.agb)}">${bsEsc(a.naam)}</option>`).join('')}</datalist>`;
  }

  async function laadStand() {
    resEl.innerHTML = '';
    standEl.innerHTML = '<span class="text-muted">Laden…</span>';
    try {
      const q = gekozenIndicatie ? `?indicatie=${encodeURIComponent(gekozenIndicatie)}` : '';
      const r = await fetch(`/api/bronhouder-spelen/casus/${encodeURIComponent(casusSel.value)}${q}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      stand = j;
      indicatieSel.innerHTML = bsIndicatieOpties(stand).map((o) =>
        `<option value="${bsEsc(o.waarde)}"${o.waarde === stand.wlzIndicatieID ? ' selected' : ''}>${bsEsc(o.label)}</option>`).join('');
    } catch (err) {
      stand = null;
      standEl.innerHTML = `<div class="alert alert-error">Stand ophalen mislukt: ${bsEsc(err.message)}</div>`;
    }
    if (stand) renderStand();
    renderVelden();
  }

  async function voerUit() {
    const waarden = {};
    velden.querySelectorAll('[data-veld]').forEach((el) => { waarden[el.dataset.veld] = el.value; });
    const knop = $('bs-uitvoeren');
    knop.disabled = true;
    resEl.innerHTML = '';
    try {
      const body = bsBouwBody(casusSel.value, waarden);
      if (stand && stand.wlzIndicatieID !== stand.ankerWlzIndicatieID) body.wlzIndicatieID = stand.wlzIndicatieID;
      const r = await fetch(`/api/bronhouder-spelen/${actieSel.value}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      // Na een nieuw indicatiebesluit werk je verder op die indicatie
      // (bijv. om als zorgkantoor de bemiddeling aan te maken).
      if (j.resultaat?.wlzindicatieID) gekozenIndicatie = j.resultaat.wlzindicatieID;
      const nieuw = j.resultaat?.wlzindicatieID
        ? ` Nieuwe indicatie: besluit ${bsEsc(j.resultaat.besluitnummer)}, <code>${bsEsc(j.resultaat.wlzindicatieID)}</code>.`
        : j.resultaat?.bemiddelingspecificatieID && actieSel.value === 'zk/toewijzing'
          ? ` Nieuwe toewijzing: bemiddelingspecificatieID <code>${bsEsc(j.resultaat.bemiddelingspecificatieID)}</code>.`
          : '';
      const vervallen = j.resultaat?.vervallen;
      const vervalTekst = !vervallen ? ''
        : vervallen.length === 0 ? ' Er was geen eerder besluit om te laten vervallen.'
        : ` Vervallen per ${bsEsc(vervallen[0].vervaldatum)}: ${vervallen.map((v) => v.succes
            ? `besluit ${bsEsc(v.besluitnummer)}`
            : `besluit ${bsEsc(v.besluitnummer)} <strong>niet</strong> (${bsEsc(v.foutmelding || 'geweigerd')})`).join(', ')}.`;
      const notif = j.notificatie
        ? `${vervalTekst} Het register stuurt nu ${(j.notificaties || [j.notificatie]).map((n) => `<code>${bsEsc(n)}</code>`).join(' en ')} naar de betrokken partijen.`
        : ' Hier hoort volgens de spec geen notificatie bij.';
      resEl.innerHTML = `<div class="alert alert-success">Doorgevoerd als ${bsEsc(j.rol)}.${nieuw}${notif}${(j.jouwSoftware || []).length
          ? ` Notificaties voor AGB ${bsEsc(j.jouwSoftware.join(', '))} gaan naar jouw software.`
          : ''} Volg het in de <em>Live Inspector</em>.</div>`;
      const melding = resEl.innerHTML;
      await laadStand();
      resEl.innerHTML = melding;
    } catch (err) {
      resEl.innerHTML = `<div class="alert alert-error">Niet doorgevoerd: ${bsEsc(err.message)}</div>`;
    } finally {
      knop.disabled = false;
    }
  }

  actieSel.addEventListener('change', renderVelden);
  casusSel.addEventListener('change', () => { gekozenIndicatie = null; laadStand(); });
  indicatieSel.addEventListener('change', () => { gekozenIndicatie = indicatieSel.value; laadStand(); });
  $('bs-ververs').addEventListener('click', laadStand);
  $('bs-uitvoeren').addEventListener('click', voerUit);

  (async () => {
    try {
      data = await (await fetch('/api/voorbeelddata')).json();
    } catch (_) { data = null; }
    const casussen = data?.registry?.casuistiek || [];
    casusSel.innerHTML = casussen.map((c) =>
      `<option value="${bsEsc(c.code)}">${bsEsc(c.code)} · ${bsEsc(c.titel)}</option>`).join('');
    if (casussen.length) laadStand(); else renderVelden();
  })();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { BS_CODES, bsVeldenVoor, bsBouwBody, bsEsc, bsVolgendBesluitnummer, bsIndicatieOpties };
}
