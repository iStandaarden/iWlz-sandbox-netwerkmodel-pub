// ═══════════════════════════════════════════════════════════════════
// voorbeelddata.js , "Casuïstiek & testdata" (ITEM-0149 fase B + herwerk)
// ───────────────────────────────────────────────────────────────────
// Laadt /api/voorbeelddata en groepeert de 30 casussen per casuslijn.
// Per casuslijn: één casuskaart met:
//   • kop: cliëntnaam + lijn-titel + neutrale "casuslijn NN"-badge
//   • één doorlopende omschrijving (basis-omschrijving van hoofdstuk 1
//     + slotzin over vervolghoofdstukken opgebouwd uit hun titels;
//     uitsluitend herleidbare inhoud, geen verzonnen elementen)
//   • één hoofdstukken-tijdlijn: aaneengesloten blokjes met code, titel
//     en datumbereik (berekend uit fixtures); klik = wissel selectie,
//     geselecteerd blokje krijgt de paars-lichte "actueel"-stijl
//   • één actieknoppen-rij voor het geselecteerde hoofdstuk
//   • één data-sectie "Gegevens hoofdstuk <code> , …" , vier registers
//     (Cliënt, IR, BR, LR) elk als <details>, standaard INGEKLAPT met
//     kopregel "registernaam · N velden/records"; uitgeklapt een
//     compacte veldrijen-weergave (labels klein in kapitalen, waarden
//     in monospace waar het codes/UUIDs zijn).
//
// Zijstrepen-verbod (plan §5, commit 9a77f2405): géén decoratieve
// border-left/right-accenten op kaarten, lijst-items of menu-items.
// De casuskaart heeft alleen de rand-rondom van .card + afgeronde hoeken.
//
// Datagestuurde tellers (AC-B2): {n} casussen · {m} casuslijnen · {k}
// cliënten , afgeleid uit registry.casuistiek + registry.clienten
// (niet hardcoded).
//
// Bronnen:
//   - registry.casuistiek     , canonieke casuïstiek-bron (ITEM-0149 A)
//   - registry.clienten       , cliëntenlijst (uniek per nr)
//   - registry.casusClient    , casus → cliënt-nr
//   - ir/br/lr fixtures       , voor data-sectie én datumbereik-tijdlijn
// ═══════════════════════════════════════════════════════════════════

// ── Codelijst-labels (compact) , bewust naast renderCasus() bewaard ─
const LABELS = {
  leveringsvorm: {
    // COD578-leveringsvorm , kort-abbreviaties uit de parens van de
    // spec-documentatie ('2': 'PGB' uit "Persoonsgebonden budget (PGB)",
    // enz.). Code '9' krijgt de LETTERLIJKE spec-doc-label omdat de eerder
    // gebruikte kort-vorm 'GVT' NIET in COD578 voorkomt (ITEM-0207,
    // COD578.md r33: "9 | Verkeerde bed (VKB)"). De drift-guard in
    // voorbeelddata.test.js borgt dat elke label substring is van de
    // spec-doc-label , invented abbreviaties (zoals 'GVT') vallen door.
    '2': 'PGB', '4': 'Verblijf', '5': 'VPT', '7': 'MPT', '8': 'DTV', '9': 'Verkeerde bed (VKB)',
  },
  zzpCode: {
    '753': '4VV', '754': '5VV', '755': '6VV',
    '783': '4LVG', '804': '3VG', '808': '5VG', '810': '6VG',
    '826': '4LG', '828': '5LG', '999': 'ZZP0 (Partnerverblijf)',
  },
  grondslag: {
    '01': 'Somatische ziekte/aandoening',
    '02': 'Psychogeriatrische ziekte/aandoening',
    '03': 'Psychiatrische aandoening, psychische stoornis',
    '04': 'Lichamelijke handicap (functiestoornis)',
    '05': 'Verstandelijke handicap (functiestoornis)',
  },
  voorkeurClient: {
    '2': 'PGB', '4': 'Verblijf', '5': 'VPT', '6': 'Combinatie PGB/MPT', '7': 'MPT', '8': 'DTV',
  },
  regierol: {
    '1': 'Coördinator zorg thuis', '2': 'Dossierhouder',
  },
  soortToewijzing: {
    '1': 'Regulier', '3': 'Overbrugging',
  },
  jaNee: {
    '1': 'Ja', '2': 'Nee',
  },
  redenIntrekking: {
    '4': 'Overplaatsing', '5': 'Wijziging leveringsvorm', '8': 'Verhuizing',
  },
  leveringsstatus: {
    '2': 'Actief', '7': 'Beëindigd',
  },
  leveringsstatusClassificatie: {
    '12': 'Wacht op voorkeur', '13': 'Wacht op specifieke locatie',
  },
  toeslagreden: {
    '2': 'Palliatief Terminale Zorg', '11': 'Non-invasieve beademing',
  },
  beeindigingReden: {
    '19': 'Overplaatsing binnen Wlz',
  },
};

function esc(s) {
  if (s == null) return '';
  return String(s).replace(/[&<>"']/g, (m) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[m]));
}

function label(codeKind, code) {
  if (code == null) return '';
  const lbl = LABELS[codeKind] && LABELS[codeKind][code];
  return lbl
    ? `${esc(code)} <span class="text-muted" style="font-size:.85em">(${esc(lbl)})</span>`
    : esc(code);
}

function formatPercentage(honderdstePct) {
  if (honderdstePct == null) return '';
  if (typeof honderdstePct !== 'number' || Number.isNaN(honderdstePct)) return '';
  const procent = honderdstePct / 100;
  const nl = String(procent).replace('.', ',');
  return `${nl}%`;
}

function clientNaam(client) {
  if (!client) return '(cliënt onbekend)';
  const stukjes = [
    client.voornamen,
    client.voorvoegselGeslachtsnaam,
    client.geslachtsnaam,
  ].filter(Boolean);
  return stukjes.join(' ');
}

// ── Data-container: gevuld tijdens init ─────────────────────────────
let DATA = null;

// ── Datagestuurde tellers (AC-B2) ─────────────────────────────────────
/**
 * Bereken tellers uit de casuïstiek-array (30 / 17 / 18 op huidige data).
 * NIET hardcoded , de aantallen volgen de data.
 *
 * @param {Array<{casuslijn:string}>} casuistiek
 * @param {Array<{nr:number}>} clienten
 * @returns {{casussen:number, casuslijnen:number, clienten:number}}
 */
function berekenTellers(casuistiek, clienten) {
  const casussen = Array.isArray(casuistiek) ? casuistiek.length : 0;
  const uniekeLijnen = new Set();
  const uniekeClienten = new Set();
  if (Array.isArray(casuistiek)) {
    for (const c of casuistiek) {
      if (c && typeof c.casuslijn === 'string') uniekeLijnen.add(c.casuslijn);
    }
  }
  if (Array.isArray(clienten)) {
    for (const c of clienten) {
      if (c && c.nr != null) uniekeClienten.add(c.nr);
    }
  }
  return {
    casussen,
    casuslijnen: uniekeLijnen.size,
    clienten:    uniekeClienten.size,
  };
}

// Groepeer casussen per casuslijn. Retourneert array in casuslijn-
// volgorde van eerste voorkomen; per groep de casussen op oplopende
// hoofdstuk-index.
function groepeerCasusPerCasuslijn(casuistiek) {
  const groepen = new Map();
  const volgorde = [];
  for (const c of casuistiek) {
    if (!groepen.has(c.casuslijn)) {
      groepen.set(c.casuslijn, []);
      volgorde.push(c.casuslijn);
    }
    groepen.get(c.casuslijn).push(c);
  }
  return volgorde.map((lijn) => ({
    casuslijn: lijn,
    casussen:  groepen.get(lijn).slice().sort((a, b) => a.hoofdstuk - b.hoofdstuk),
  }));
}

// ── Aanbieder-lookup helper ─────────────────────────────────────────
function aanbNaam(agb) {
  if (agb == null || agb === '') return agb;
  const a = DATA.registry.aanbieders.find((x) => x.agb === agb);
  return a ? `${a.naam} (AGB ${agb})` : agb;
}

// ── Datumbereik-berekening per casus ─────────────────────────────────
// Verzamelt alle ISO-datums (YYYY-MM-DD) die voor deze casus in de
// fixtures voorkomen en retourneert { start, eind } als sorteerbare
// strings, of null als er niets is. Wordt gebruikt voor het tijdlijn-
// blokje. Feiten-gebaseerd , geen verzonnen datums.
function berekenDatumbereikCasus(casusCode) {
  const dates = [];
  const push = (v) => {
    if (v && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) dates.push(v);
  };
  const ir  = DATA.ir.records.filter((r) => r.casus === casusCode);
  const bem = DATA.br.bemiddelingen.filter((r) => r.casus === casusCode);
  const bs  = DATA.br.bemiddelingspecificaties.filter((r) => r.casus === casusCode);
  const rh  = DATA.br.regiehouders.filter((r) => r.casus === casusCode);
  const lp  = DATA.lr.leveringperiodes.filter((r) => r.casus === casusCode);
  const bhp = DATA.lr.behandelingperiodes.filter((r) => r.casus === casusCode);
  const up  = DATA.lr.uitstelperiodes.filter((r) => r.casus === casusCode);
  const vz  = DATA.lr.verzoeken.filter((r) => r.casus === casusCode);
  const va  = DATA.lr.verzoekAanbieders.filter((r) => r.casus === casusCode);

  ir.forEach((r) => { push(r.afgiftedatum); push(r.ingangsdatum); push(r.einddatum); });
  bem.forEach((r) => push(r.verantwoordelijkheidIngangsdatum));
  bs.forEach((r) => { push(r.toewijzingIngangsdatum); push(r.toewijzingEinddatum); });
  rh.forEach((r) => push(r.ingangsdatum));
  lp.forEach((r) => { push(r.ingangsdatum); push(r.einddatum); push(r.sleuteldatum); });
  bhp.forEach((r) => { push(r.ingangsdatum); push(r.einddatum); });
  up.forEach((r) => { push(r.ingangsdatum); push(r.einddatum); });
  vz.forEach((r) => push(r.verzoekdatum));
  va.forEach((r) => push(r.toewijzingIngangsdatum));

  if (dates.length === 0) return null;
  const sorted = dates.slice().sort();
  return { start: sorted[0], eind: sorted[sorted.length - 1] };
}

const MAAND_KORT = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun',
                    'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

function formatDatumKort(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MAAND_KORT[m - 1]} ${y}`;
}

function formatDatumBereik(bereik) {
  if (!bereik) return '';
  const { start, eind } = bereik;
  if (start === eind) return formatDatumKort(start);
  const [ys, ms, ds] = start.split('-').map(Number);
  const [ye, me, de] = eind.split('-').map(Number);
  if (ys === ye) {
    return `${ds} ${MAAND_KORT[ms - 1]} – ${de} ${MAAND_KORT[me - 1]} ${ye}`;
  }
  return `${formatDatumKort(start)} – ${formatDatumKort(eind)}`;
}

// ── Compacte veldrij-helpers ────────────────────────────────────────
// Rendert één label/waarde-rij; waarde krijgt zelf de <code>-wrap waar
// nodig (BSN, UUIDs). De veldrij zelf blijft neutraal.
function veldRij(lbl, valHtml) {
  return `<div class="cst-vld"><span class="cst-vld-lbl">${esc(lbl)}</span><span class="cst-vld-val">${valHtml}</span></div>`;
}

// ── ID-cel: verkorte UUID + kopieerknop ─────────────────────────────
// ITEM-0149 herwerk-3 (2026-07-16, bevinding 5 uit test-ronde 2):
// leverancier moet correlatie-IDs (bemiddelingspecificatieID,
// leveringperiodeID, behandelingperiodeID, uitstelperiodeID) die
// elders in de ketentest-reis als "Gecorreleerde IDs" verschijnen,
// kunnen terugvinden én kopiëren op deze testdata-pagina. Weergave:
// laatste 12 tekens (het betekenisdragende deel volgens registry.u()
// = casusSuffix+seq) tussen <code>, met titelattribuut = volledige
// UUID; kopieerknop bevat de volledige waarde in data-kopieer-value.
// De delegated handler `bindKopieerClicks` (renderPagina) roept de
// globale window.kopieer() uit app.js aan , zelfde toast-gedrag als
// de kr-kopieer-btn-knoppen in ketentest-reis.js.
function idCel(uuid) {
  if (uuid == null || uuid === '') return '-';
  const vol = String(uuid);
  const kort = vol.length > 12 ? vol.slice(-12) : vol;
  const escVol = esc(vol);
  const prefix = vol.length > 12 ? '&hellip;' : '';
  return `<span class="cst-idcel">`
    + `<code class="cst-id" title="${escVol}">${prefix}${esc(kort)}</code>`
    + `<button type="button" class="cst-kopieer-btn"`
    + ` data-kopieer-value="${escVol}"`
    + ` aria-label="Kopieer ${escVol} naar klembord">Kopieer</button>`
    + `</span>`;
}

// ── Registerblok (details, standaard ingeklapt) ─────────────────────
// summaryTellingTekst is bijv. "1 record · 12 velden" of "3 rijen".
function registerBlok(naam, summaryTellingTekst, bodyHtml) {
  return `
    <details class="cst-reg">
      <summary class="cst-reg-sum">
        <strong>${esc(naam)}</strong>
        <span class="cst-reg-telling">${esc(summaryTellingTekst)}</span>
      </summary>
      <div class="cst-reg-body">${bodyHtml}</div>
    </details>
  `;
}

// Compacte tabel voor register-lijsten (BS, RH, LP, etc.) , smalle rijen,
// header-cellen klein-kapitaal. Verwacht: kolomkoppen-array + rows-array
// van array-strings.
function compactTabel(koppen, rijen) {
  return `
    <table class="cst-tab">
      <thead><tr>${koppen.map((k) => `<th>${k}</th>`).join('')}</tr></thead>
      <tbody>
        ${rijen.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  `;
}

// ── Data-sectie: renderCasusCompact ─────────────────────────────────
// Vier registers (Cliënt, IR, BR, LR) als <details>, standaard
// ingeklapt. Geen velden weggelaten , alleen compacter getoond.
function renderCasusCompact(casusCode) {
  const clientNr = DATA.registry.casusClient[casusCode];
  const client = DATA.registry.clienten.find((c) => c.nr === clientNr);
  const regio = client && DATA.registry.regios[client.uzovi];

  const ir  = DATA.ir.records.filter((r) => r.casus === casusCode);
  const bem = DATA.br.bemiddelingen.filter((r) => r.casus === casusCode);
  const bs  = DATA.br.bemiddelingspecificaties.filter((r) => r.casus === casusCode);
  const rh  = DATA.br.regiehouders.filter((r) => r.casus === casusCode);
  const lev = DATA.lr.leveringen.filter((r) => r.casus === casusCode);
  const lp  = DATA.lr.leveringperiodes.filter((r) => r.casus === casusCode);
  const bhp = DATA.lr.behandelingperiodes.filter((r) => r.casus === casusCode);
  const up  = DATA.lr.uitstelperiodes.filter((r) => r.casus === casusCode);
  const vz  = DATA.lr.verzoeken.filter((r) => r.casus === casusCode);
  const va  = DATA.lr.verzoekAanbieders.filter((r) => r.casus === casusCode);

  // ── Cliëntblok ───────────────────────────────────────────────────
  const clientBlok = client ? registerBlok(
    'Cliënt',
    `${esc(clientNaam(client))} · 5 velden`,
    [
      veldRij('BSN', `<code>${esc(client.bsn)}</code>`),
      veldRij('Geboortedatum', esc(client.geboortedatum || '-')),
      veldRij('UZOVI-regio', `${esc(client.uzovi)} · ${esc(regio?.concessie || '')} · ${esc(regio?.woonplaats || '')}`),
      veldRij('Postcode / woonplaats', `${esc(client.postcode)} · ${esc(client.woonplaats)}`),
      veldRij('Cluster', esc(regio?.cluster || '')),
    ].join(''),
  ) : '';

  // ── IR-blok ──────────────────────────────────────────────────────
  const irBody = ir.map((w) => [
    veldRij('WlzIndicatieID', `<code>${esc(w.wlzindicatieID)}</code>`),
    veldRij('Afgiftedatum', esc(w.afgiftedatum)),
    veldRij('Ingangsdatum', esc(w.ingangsdatum)),
    veldRij('Einddatum', esc(w.einddatum || '-')),
    veldRij('Initieel verantw. ZK', esc(w.initieelVerantwoordelijkZorgkantoor)),
    veldRij('Grondslagen', w.grondslag.length
      ? w.grondslag.map((g) => `${label('grondslag', g.grondslag)} (volgorde ${g.volgorde})`).join(' · ')
      : '<em>geen (IRG0026 , Partnerverblijf)</em>'),
    veldRij('Zorgprofiel', w.geindiceerdZorgzwaartepakket.map((z) =>
      `${label('zzpCode', z.zzpCode)} · voorkeur: ${label('voorkeurClient', z.voorkeurClient)} bij ${esc(aanbNaam(z.instellingVoorkeur) || '-')}`,
    ).join('<br>')),
  ].join('')).join('<div class="cst-reg-scheider"></div>');
  const irBlok = ir.length ? registerBlok(
    'Indicatieregister',
    `${ir.length} record · 7 velden`,
    irBody,
  ) : '';

  // ── BR-blok ──────────────────────────────────────────────────────
  const bemRijen = bem.map((b) => [
    veldRij('BemiddelingID', `<code>${esc(b.bemiddelingID)}</code>`),
    veldRij('WlzIndicatieID', `<code>${esc(b.wlzIndicatieID)}</code>`),
    veldRij('Verantw. Zorgkantoor', esc(b.verantwoordelijkZorgkantoor)),
    veldRij('Ingangsdatum', esc(b.verantwoordelijkheidIngangsdatum)),
  ].join('')).join('<div class="cst-reg-scheider"></div>');

  // ITEM-0149 herwerk-3 (bevinding 5) , bemiddelingspecificatieID als
  // eerste kolom, zodat de leverancier het ID uit "Gecorreleerde IDs"
  // in de ketentest-reis hier kan terugvinden en kopiëren.
  const bsTabel = bs.length ? `
    <div class="cst-tab-kop">Bemiddelingspecificaties · ${bs.length} rij${bs.length === 1 ? '' : 'en'}</div>
    ${compactTabel(
      ['bemiddelingspecificatieID', 'Leveringsvorm', 'ZZP', 'Ingang', 'Eind', 'Instelling', '%', 'PGB %', 'Opname', 'Soort', 'Intrekking'],
      bs.map((b) => [
        idCel(b.bemiddelingspecificatieID),
        label('leveringsvorm', b.leveringsvorm),
        label('zzpCode', b.zzpCode),
        esc(b.toewijzingIngangsdatum),
        esc(b.toewijzingEinddatum || '-'),
        esc(aanbNaam(b.instelling) || '-'),
        b.percentage != null ? esc(formatPercentage(b.percentage)) : '-',
        b.pgbPercentage != null ? esc(formatPercentage(b.pgbPercentage)) : '-',
        b.opname ? label('jaNee', b.opname) : '-',
        label('soortToewijzing', b.soortToewijzing),
        b.redenIntrekking ? label('redenIntrekking', b.redenIntrekking) : '-',
      ]),
    )}
  ` : '';

  const rhTabel = rh.length ? `
    <div class="cst-tab-kop">Regiehouder(s) · ${rh.length} rij${rh.length === 1 ? '' : 'en'}</div>
    ${compactTabel(
      ['Instelling', 'Regierol', 'Ingangsdatum'],
      rh.map((r) => [esc(aanbNaam(r.instelling)), label('regierol', r.regierol), esc(r.ingangsdatum)]),
    )}
  ` : '';

  const brTelling = `${bem.length} bemiddeling${bem.length === 1 ? '' : 'en'} · ${bs.length} spec${bs.length === 1 ? '' : 's'}${rh.length ? ` · ${rh.length} regiehouder${rh.length === 1 ? '' : 's'}` : ''}`;
  const brBlok = bem.length ? registerBlok(
    'Bemiddelingsregister',
    brTelling,
    `${bemRijen}${bsTabel}${rhTabel}`,
  ) : '';

  // ── LR-blok ──────────────────────────────────────────────────────
  // ITEM-0149 herwerk-3 (bevinding 5) , BS-ID hernoemd naar
  // bemiddelingspecificatieID (zelfde benaming als het
  // "Gecorreleerde IDs"-paneel van de ketentest-reis) en getoond
  // via idCel() zodat de leverancier de correlatie-ID kan kopiëren.
  const levTabel = lev.length ? `
    <div class="cst-tab-kop">Levering(en) · ${lev.length} rij${lev.length === 1 ? '' : 'en'}</div>
    ${compactTabel(
      ['LeveringID', 'bemiddelingspecificatieID'],
      lev.map((l) => [`<code>${esc(l.leveringID)}</code>`, idCel(l.bemiddelingspecificatieID)]),
    )}
  ` : '';

  // ITEM-0149 herwerk-3 (bevinding 5) , leveringperiodeID als eerste
  // kolom (correlatie met "Gecorreleerde IDs" in de reis).
  const lpTabel = lp.length ? `
    <div class="cst-tab-kop">Leveringperiodes · ${lp.length} rij${lp.length === 1 ? '' : 'en'}</div>
    ${compactTabel(
      ['leveringperiodeID', 'Ingangsdatum', 'Sleuteldatum', 'Einddatum', 'Beëindigingsreden'],
      lp.map((p) => [
        idCel(p.leveringperiodeID),
        esc(p.ingangsdatum),
        esc(p.sleuteldatum || '-'),
        esc(p.einddatum || '-'),
        p.beeindigingReden ? label('beeindigingReden', p.beeindigingReden) : '-',
      ]),
    )}
  ` : '';

  // ITEM-0149 herwerk-3 (bevinding 5) , behandelingperiodeID als
  // eerste kolom.
  const bhpTabel = bhp.length ? `
    <div class="cst-tab-kop">Behandelingperiodes · ${bhp.length} rij${bhp.length === 1 ? '' : 'en'}</div>
    ${compactTabel(
      ['behandelingperiodeID', 'Ingangsdatum', 'Einddatum'],
      bhp.map((p) => [idCel(p.behandelingperiodeID), esc(p.ingangsdatum), esc(p.einddatum || '-')]),
    )}
  ` : '';

  // ITEM-0149 herwerk-3 (bevinding 5) , uitstelperiodeID als eerste
  // kolom.
  const upTabel = up.length ? `
    <div class="cst-tab-kop">Uitstelperiodes · ${up.length} rij${up.length === 1 ? '' : 'en'}</div>
    ${compactTabel(
      ['uitstelperiodeID', 'Ingangsdatum', 'Status', 'Classificatie', 'Einddatum'],
      up.map((u) => [
        idCel(u.uitstelperiodeID),
        esc(u.ingangsdatum),
        label('leveringsstatus', u.leveringsstatus),
        label('leveringsstatusClassificatie', u.leveringsstatusClassificatie),
        esc(u.einddatum || '-'),
      ]),
    )}
  ` : '';

  const vzTabel = vz.length ? `
    <div class="cst-tab-kop">Verzoek(en) · ${vz.length} rij${vz.length === 1 ? '' : 'en'}</div>
    ${compactTabel(
      ['Verzoekdatum', 'Product', 'Leveringsvorm', 'Doelmatig', 'Toeslagreden', 'Verantwoord'],
      vz.map((v) => [
        esc(v.verzoekdatum),
        label('zzpCode', v.product),
        label('leveringsvorm', v.leveringsvorm),
        v.doelmatig ? label('jaNee', v.doelmatig) : '-',
        v.toeslagreden ? label('toeslagreden', v.toeslagreden) : '-',
        v.verantwoord ? label('jaNee', v.verantwoord) : '-',
      ]),
    )}
  ` : '';

  const vaTabel = va.length ? `
    <div class="cst-tab-kop">VerzoekAanbieder(s) · ${va.length} rij${va.length === 1 ? '' : 'en'}</div>
    ${compactTabel(
      ['Aanbieder', 'Ingangsdatum', '%', 'Opname', 'Regiehouder'],
      va.map((a) => [
        esc(aanbNaam(a.aanbieder)),
        esc(a.toewijzingIngangsdatum),
        esc(formatPercentage(a.toewijzingPercentage)),
        a.opname ? label('jaNee', a.opname) : '-',
        label('regierol', a.regiehouder),
      ]),
    )}
  ` : '';

  const lrDelen = [];
  if (lev.length) lrDelen.push(`${lev.length} levering${lev.length === 1 ? '' : 'en'}`);
  if (lp.length)  lrDelen.push(`${lp.length} leveringperiode${lp.length === 1 ? '' : 's'}`);
  if (bhp.length) lrDelen.push(`${bhp.length} behandelingperiode${bhp.length === 1 ? '' : 's'}`);
  if (up.length)  lrDelen.push(`${up.length} uitstelperiode${up.length === 1 ? '' : 's'}`);
  if (vz.length)  lrDelen.push(`${vz.length} verzoek${vz.length === 1 ? '' : 'en'}`);
  if (va.length)  lrDelen.push(`${va.length} verzoekaanbieder${va.length === 1 ? '' : 's'}`);
  const lrTelling = lrDelen.join(' · ');
  const lrHeeftData = lev.length || lp.length || bhp.length || up.length || vz.length;
  const lrBlok = lrHeeftData ? registerBlok(
    'Leveringsregister',
    lrTelling,
    `${levTabel}${lpTabel}${bhpTabel}${upTabel}${vzTabel}${vaTabel}`,
  ) : '';

  return `${clientBlok}${irBlok}${brBlok}${lrBlok}`;
}

// ── Actief-blok (voor geselecteerd hoofdstuk) ───────────────────────
// Bevat: één actieknoppen-rij + data-sectie kop + renderCasusCompact.
// Wordt bij tijdlijn-klik geheel opnieuw gerenderd.
//
// ITEM-0151 herwerk (2026-07-17): alle drie de actieknoppen linken naar
// de SPA-URL (`/?param=X#pagenaam`) i.p.v. het rauwe HTML-fragment
// (`/pages/pagenaam.html?param=X`). Het fragment wordt door express.static
// zonder de SPA-shell (index.html + app.js) geserveerd, waardoor de
// bijbehorende JS nooit initialiseert en de kiezers op "Laden…" blijven.
// De klik-interceptor `bindActieClicks` onderschept binnen de SPA en
// roept window.navigeer aan; de href blijft in SPA-vorm zodat right-click
// / open-in-new-tab en no-JS ook werken (dan komt de browser via / bij
// index.html terecht).
function renderActiefBlok(casus) {
  const speelKnop = casus.reisType ? `
    <a class="btn btn-primary btn-sm"
       href="/?casustype=${esc(casus.reisType)}#ketentest-reis"
       data-navigeer-page="ketentest-reis"
       data-casustype="${esc(casus.reisType)}"
       data-casus="${esc(casus.code)}">Speel de reis: Casus ${esc(casus.code)} &rarr;</a>
  ` : '';
  return `
    <div class="cst-actieknoppen">
      <!-- URL-parameter ?casus={code} zodat de playground bij initialisatie
           de juiste casus voorselecteert. SPA-URL + klik-interceptor
           (bindActieClicks) zorgen dat window.navigeer wordt aangeroepen en
           de SPA-shell geladen blijft. -->
      <a class="btn btn-outline btn-sm"
         href="/?casus=${esc(casus.code)}#lean-gql-playground"
         data-navigeer-page="lean-gql-playground"
         data-casus="${esc(casus.code)}">Probeer de query (vooringevuld) &rarr;</a>
      ${speelKnop}
    </div>
    <div class="cst-data-kop">
      Gegevens hoofdstuk <strong>${esc(casus.code)}</strong>:
      <span class="cst-data-kop-titel">${esc(casus.titel)}</span>
    </div>
    <div class="cst-data-body">${renderCasusCompact(casus.code)}</div>
  `;
}

// ── Casuslijn-kaart (AC-B4/B5/B7) ────────────────────────────────────
// ITEM-0149 herwerk (2026-07-16): één doorlopende omschrijving, één
// tijdlijn met klikbare hoofdstuk-blokjes, één actieknoppen-rij en één
// data-sectie voor het geselecteerde hoofdstuk. Geen sub-blokken per
// casus meer; geen dubbele kop, geen decoratieve zijstreep.
function renderCasuslijnKaart(groep) {
  const eerste = groep.casussen[0];
  const primaireClientNr = DATA.registry.casusClient[eerste.code];
  const primaireClient = DATA.registry.clienten.find((c) => c.nr === primaireClientNr);
  const naam = primaireClient ? clientNaam(primaireClient) : '(cliënt onbekend)';

  // Kop: cliëntnaam + lijn-titel (uit eerste hoofdstuk, letterlijk zodat
  // acroniemen als MPT/VPT/DTV correct blijven , geen toLowerCase()).
  const kopTekst = `${naam} , ${eerste.titel}`;

  // Doorlopende omschrijving: basis (h1) + optionele slotzin over
  // vervolghoofdstukken, opgebouwd uit hun bestaande titels
  // (uitsluitend herleidbare inhoud; geen verzonnen elementen).
  const vervolg = groep.casussen.slice(1);
  const slotzin = vervolg.length > 0
    ? ' Vervolg in ' + vervolg
      .map((c) => `hoofdstuk ${c.code} (${c.titel})`)
      .join(' en ') + '.'
    : '';
  const omschrijvingHtml = `<p class="cst-omschrijving">${esc(eerste.omschrijving)}${esc(slotzin)}</p>`;

  // Hoofdstukken-tijdlijn: één blokje per casus, met code+titel+datum
  // bereik. Eerste hoofdstuk is default "actueel". Klik wisselt de
  // selectie (zie click-delegatie in renderPagina).
  const tijdlijnHtml = groep.casussen.map((c, idx) => {
    const bereik = berekenDatumbereikCasus(c.code);
    const datumTekst = formatDatumBereik(bereik);
    const isActueel = idx === 0;
    return `
      <button type="button"
              class="cst-hoofdstuk ${isActueel ? 'actueel' : ''}"
              data-casus-code="${esc(c.code)}">
        <strong>${esc(c.code)} &middot; ${esc(c.titel)}</strong>
        ${datumTekst ? `<span class="cst-hoofdstuk-datum">${esc(datumTekst)}</span>` : ''}
      </button>
    `;
  }).join('');

  return `
    <section class="card cst-casuskaart mb-2" data-lijn-id="${esc(groep.casuslijn)}">
      <div class="card-header cst-casuskaart-kop">
        <h3 class="cst-casuskaart-titel">${esc(kopTekst)}</h3>
        <span class="cst-badge">casuslijn ${esc(groep.casuslijn)}</span>
      </div>
      <div class="card-body">
        ${omschrijvingHtml}
        <div class="cst-tijdlijn">${tijdlijnHtml}</div>
        <div class="cst-actief-blok" data-cst-actief>
          ${renderActiefBlok(eerste)}
        </div>
      </div>
    </section>
  `;
}

// Injecteer eenmalig de casuïstiek-specifieke CSS. Verwijst naar
// bestaande CSS-variabelen (--border, --text-muted, --surface, etc.)
// zodat we buiten stijl-token-schema blijven. GEEN border-left of
// border-right op kaarten (plan §5, commit 9a77f2405) , nadruk via
// achtergrond of rand-rondom.
function injectCasuistiekStijl() {
  if (document.getElementById('cst-stijl')) return;
  const s = document.createElement('style');
  s.id = 'cst-stijl';
  s.textContent = `
    .cst-casuskaart { padding: 0; }
    .cst-casuskaart .card-header { border-bottom: 1px solid var(--kleur-lijn); }
    .cst-casuskaart-kop { display:flex; align-items:baseline; gap:.75rem; flex-wrap:wrap; }
    .cst-casuskaart-titel { margin:0; font-size:1.02rem; font-weight:600; line-height:1.35; }
    .cst-badge { display:inline-block; padding:.15rem .55rem; font-size:.72rem;
                 border:1px solid var(--kleur-lijn-sterk); border-radius:0;
                 color:var(--kleur-gedempt); background:transparent;
                 white-space:nowrap; text-transform:none; letter-spacing:normal;
                 margin-left:auto; }
    .cst-omschrijving { font-size:.88rem; color:var(--kleur-inkt-2);
                        line-height:1.55; margin: 0 0 .85rem; max-width: 92ch; }

    /* Tijdlijn: aaneengesloten blokjes, geselecteerd blokje paars-licht. */
    .cst-tijdlijn { display:flex; gap:0; align-items:stretch; margin:0 0 .85rem;
                    flex-wrap:wrap; }
    .cst-hoofdstuk { border:1px solid var(--kleur-lijn);
                     background: var(--kleur-vlak-zacht);
                     padding: .5rem .75rem; font-size:.78rem; min-width:170px;
                     text-align:left; cursor:pointer;
                     color: var(--kleur-inkt); font-family: inherit;
                     display:flex; flex-direction:column; gap:.15rem; }
    .cst-hoofdstuk:not(:first-child) { border-left:none; }
    .cst-hoofdstuk:first-child { border-radius: 0; }
    .cst-hoofdstuk:last-child { border-radius: 0 6px 6px 0; }
    .cst-hoofdstuk:only-child { border-radius: 0; }
    .cst-hoofdstuk strong { display:block; font-size:.78rem; font-weight:600; }
    .cst-hoofdstuk-datum { color: var(--kleur-gedempt); font-size:.72rem; }
    .cst-hoofdstuk.actueel { background: var(--kleur-vlak-zacht); border-color:var(--kleur-lijn); }
    .cst-hoofdstuk.actueel strong { color: var(--kleur-paars); }
    .cst-hoofdstuk:focus-visible { outline: 2px solid var(--kleur-paars); outline-offset:1px; }

    /* Actief-blok: actieknoppen + data-kop + data-body. */
    .cst-actief-blok { }
    .cst-actieknoppen { display:flex; flex-wrap:wrap; gap:.4rem; margin: 0 0 .8rem; }
    .cst-data-kop { font-size:.78rem; text-transform:uppercase;
                    letter-spacing:.05em; color: var(--kleur-gedempt);
                    padding:.4rem .6rem; background: var(--kleur-vlak-zacht);
                    border:1px solid var(--kleur-lijn);
                    border-radius: 0; margin: 0; }
    .cst-data-kop strong { color: var(--kleur-inkt); }
    .cst-data-kop-titel { text-transform:none; letter-spacing:normal;
                           color: var(--kleur-inkt); font-weight:500; }
    .cst-data-body { border:1px solid var(--kleur-lijn);
                     border-top:none; border-radius: 0 0 6px 6px;
                     padding: 0; overflow:hidden; }

    /* Register-details (Cliënt/IR/BR/LR), standaard ingeklapt. */
    .cst-reg { border-bottom: 1px solid var(--kleur-lijn); }
    .cst-reg:last-child { border-bottom:none; }
    .cst-reg-sum { list-style:none; cursor:pointer; padding:.45rem .75rem;
                   font-size:.85rem; display:flex; gap:.55rem;
                   align-items:baseline; user-select:none; }
    .cst-reg-sum::-webkit-details-marker { display:none; }
    .cst-reg-sum::before { content:'▸'; color: var(--kleur-gedempt);
                            font-size:.72rem; transition:transform .12s ease; }
    .cst-reg[open] > .cst-reg-sum::before { transform: rotate(90deg); }
    .cst-reg-sum strong { color: var(--kleur-inkt); font-weight:600; }
    .cst-reg-telling { color: var(--kleur-gedempt); font-size:.78rem; }
    .cst-reg-body { padding:.15rem 0 .35rem; background: var(--kleur-wit); }
    .cst-reg-scheider { height:1px; margin:.15rem .75rem; background: var(--kleur-lijn); }

    /* Compacte veldrij (label / waarde), 4-6px verticaal. */
    .cst-vld { display:grid; grid-template-columns: 200px 1fr; gap:.5rem;
               padding: 5px 12px; font-size:.8rem; align-items:baseline;
               border-bottom: 1px solid var(--kleur-lijn); }
    .cst-vld:last-child { border-bottom:none; }
    .cst-vld-lbl { font-size:.68rem; text-transform:uppercase;
                    letter-spacing:.06em; color: var(--kleur-gedempt);
                    font-weight:600; }
    .cst-vld-val { color: var(--kleur-inkt); word-break: break-word; }
    .cst-vld-val code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                        font-size:.75rem; background:var(--kleur-vlak-zacht); padding:1px 5px;
                        border-radius:0; }

    /* Compacte tabel (BS/RH/LP/etc.). */
    .cst-tab-kop { font-size:.7rem; text-transform:uppercase;
                    letter-spacing:.05em; color: var(--kleur-gedempt);
                    padding: .4rem .75rem .2rem; font-weight:600; }
    .cst-tab { width:100%; border-collapse:collapse; font-size:.78rem; }
    .cst-tab th, .cst-tab td { padding: 4px 8px; text-align:left;
                                border-bottom:1px solid var(--kleur-lijn);
                                vertical-align: top; }
    .cst-tab th { font-size:.66rem; text-transform:uppercase;
                   letter-spacing:.05em; color: var(--kleur-gedempt);
                   font-weight:600; background: var(--kleur-vlak-zacht); }
    .cst-tab td code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                        font-size:.72rem; background:var(--kleur-vlak-zacht); padding:1px 4px;
                        border-radius:0; }
    .cst-tab tr:last-child td { border-bottom:none; }

    /* ITEM-0149 herwerk-3 (bevinding 5) , ID-cel met verkorte UUID +
       kopieerknop; blijft binnen de compacte tabelrij-hoogte (24px). */
    .cst-idcel { display:inline-flex; align-items:center; gap:4px;
                  white-space:nowrap; }
    .cst-idcel .cst-id { font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                          font-size:.72rem; background:var(--kleur-vlak-zacht); padding:1px 5px;
                          border-radius:0; cursor:help; }
    .cst-kopieer-btn { font-family: inherit; font-size:.66rem; padding:1px 6px;
                        border:1px solid var(--kleur-lijn-sterk); border-radius:0;
                        background:var(--kleur-wit); color: var(--kleur-gedempt);
                        cursor:pointer; line-height:1.3; }
    .cst-kopieer-btn:hover { background:var(--kleur-vlak-zacht); color: var(--kleur-inkt); }
    .cst-kopieer-btn:focus-visible { outline: 2px solid var(--kleur-paars); outline-offset:1px; }

    /* ITEM-0151 herwerk (A6): korte achtergrond-highlight nadat een
       deep-link (?casus=X) naar de betreffende casuskaart heeft gescrolld.
       Achtergrond-fade, GEEN border-left/right-accent (plan §5). */
    .cst-casuskaart--flash { background: var(--kleur-vlak-zacht); transition: background 1200ms ease-out; }
  `;
  document.head.appendChild(s);
}

// ── Click-delegatie: tijdlijn-selectie wisselt actief hoofdstuk ─────
function bindTijdlijnClicks(root) {
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('.cst-hoofdstuk');
    if (!btn) return;
    const casusCode = btn.dataset.casusCode;
    if (!casusCode) return;
    const kaart = btn.closest('.cst-casuskaart');
    if (!kaart) return;
    // Update actueel-class in de tijdlijn.
    kaart.querySelectorAll('.cst-hoofdstuk').forEach((b) => b.classList.remove('actueel'));
    btn.classList.add('actueel');
    // Zoek casus-entry en re-render actief-blok.
    const casuistiek = (DATA && DATA.registry && DATA.registry.casuistiek) || [];
    const casus = casuistiek.find((c) => c.code === casusCode);
    const actiefEl = kaart.querySelector('[data-cst-actief]');
    if (casus && actiefEl) {
      actiefEl.innerHTML = renderActiefBlok(casus);
    }
  });
}

// ── Click-delegatie: actieknoppen (SPA-navigatie, ITEM-0151 herwerk) ──
// Onderschept klikken op elk anker met [data-navigeer-page] binnen de
// actieknoppen-rij, roept window.navigeer aan zodat de SPA-shell blijft
// laden en de bijbehorende page-JS initialiseert. Zonder deze interceptor
// zou de browser een full-reload doen naar `/pages/<page>.html?...`, wat
// slechts het rauwe HTML-fragment retourneert (zie renderActiefBlok
// commentaar). Query-parameters worden via history.replaceState in de
// URL geplaatst, zodat pagina-scripts ze via location.search kunnen lezen.
function bindActieClicks(root) {
  root.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-navigeer-page]');
    if (!a) return;
    // Alleen intercepten als window.navigeer beschikbaar is; anders
    // fallback naar de href (die zelf al SPA-vorm heeft, /?…#pagenaam).
    if (typeof window === 'undefined' || typeof window.navigeer !== 'function') return;
    e.preventDefault();
    const page   = a.dataset.navigeerPage;
    const casus  = a.dataset.casus || '';
    const type   = a.dataset.casustype || '';
    // Bouw querystring uit expliciete params (niet uit href parseren, om
    // encoding-issues te vermijden). Alleen niet-lege waarden meenemen.
    const params = new URLSearchParams();
    if (casus) params.set('casus', casus);
    if (type)  params.set('casustype', type);
    const qs = params.toString();
    try {
      history.replaceState(null, '', (qs ? `?${qs}` : '') + `#${page}`);
    } catch { /* noop */ }
    window.navigeer(page);
  });
}

// ── Casus-scroll na deep-link (?casus=X, ITEM-0151 herwerk A6) ────────
// Pure helper: zoekt de casuslijn-id die bij een casuscode hoort, zodat
// de scroll-target [data-lijn-id="…"] deterministisch te bepalen is
// zonder DOM. Retourneert null als de code niet in de casuistiek zit.
function resolveCasusLijnId(casusCode, casuistiek) {
  if (!casusCode || !Array.isArray(casuistiek)) return null;
  const c = casuistiek.find((x) => x && x.code === casusCode);
  return c && typeof c.casuslijn === 'string' ? c.casuslijn : null;
}

// Leest de casus-code uit URL-parameter (?casus=X) of legacy hash-vorm
// (#voorbeelddata?casus=X, ingezet door lean-gql-playground.js vóór
// deze herwerk). Pure functie voor unit-test.
function leesCasusUitLocatie(loc) {
  if (!loc) return null;
  const search = typeof loc.search === 'string' ? loc.search : '';
  if (search) {
    try {
      const usp = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      const v = usp.get('casus');
      if (v) return v;
    } catch { /* noop */ }
  }
  const hash = typeof loc.hash === 'string' ? loc.hash : '';
  const idx = hash.indexOf('?');
  if (idx >= 0) {
    try {
      const usp = new URLSearchParams(hash.slice(idx + 1));
      const v = usp.get('casus');
      if (v) return v;
    } catch { /* noop */ }
  }
  return null;
}

// Scroll na render naar de casuskaart van de opgegeven casus, activeer
// het bijbehorende tijdlijn-blokje (zodat de gegevens-sectie klopt), en
// geef een korte achtergrond-highlight (~1200 ms). GEEN border-accent
// (plan §5). Roept programmatisch de bestaande tijdlijn-click aan zodat
// alle DOM-side-effects (actueel-class + re-render actief-blok) blijven
// gecentraliseerd in bindTijdlijnClicks.
function scrollNaarCasus(casusCode) {
  if (!casusCode) return;
  const casuistiek = (DATA && DATA.registry && DATA.registry.casuistiek) || [];
  const lijnId = resolveCasusLijnId(casusCode, casuistiek);
  if (!lijnId) return;
  const kaart = document.querySelector(`[data-lijn-id="${CSS.escape(lijnId)}"]`);
  if (!kaart) return;
  // Klik op de bijbehorende tijdlijn-knop zodat actief-blok wisselt.
  const knop = kaart.querySelector(`.cst-hoofdstuk[data-casus-code="${CSS.escape(casusCode)}"]`);
  if (knop && !knop.classList.contains('actueel')) {
    knop.click();
  }
  // Instant scroll (block:'start') zodat de kaart direct in beeld staat;
  // een korte timeout laat een eventuele re-render (renderActiefBlok
  // herschrijft de sub-boom) eerst afronden. Instant i.p.v. smooth omdat
  // deep-links traditioneel meteen aanleveren en smooth over 30 casuslijnen
  // (~6000 px) traag voelt.
  setTimeout(() => {
    try { kaart.scrollIntoView({ behavior: 'auto', block: 'start' }); }
    catch { kaart.scrollIntoView(); }
    kaart.classList.add('cst-casuskaart--flash');
    setTimeout(() => kaart.classList.remove('cst-casuskaart--flash'), 1200);
  }, 30);
}

// ── Click-delegatie: kopieerknop-cellen (ID-correlatie) ────────────
// ITEM-0149 herwerk-3 (bevinding 5) , delegated handler voor de
// .cst-kopieer-btn-knoppen in de datatabellen. Leest data-kopieer-value
// (volledige UUID) en delegeert naar de globale window.kopieer()-helper
// uit app.js (zelfde toast-gedrag als de kr-kopieer-btn-knoppen in
// ketentest-reis.js). Document-level bubbling: hoeft niet per re-render
// opnieuw te binden (renderActiefBlok herschrijft alleen de sub-boom).
function bindKopieerClicks(root) {
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('.cst-kopieer-btn');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const waarde = btn.dataset.kopieerValue;
    if (typeof waarde !== 'string' || waarde.length === 0) return;
    const kopieerFn = (typeof window !== 'undefined' && typeof window.kopieer === 'function')
      ? window.kopieer
      : null;
    if (kopieerFn) kopieerFn(waarde, btn);
  });
}

function renderPagina() {
  const $lead = document.getElementById('cst-lead');
  const $uit  = document.getElementById('cst-uitvoer');
  if (!$lead || !$uit) return;

  const casuistiek = (DATA.registry && DATA.registry.casuistiek) || [];
  const clienten   = (DATA.registry && DATA.registry.clienten)   || [];
  const t = berekenTellers(casuistiek, clienten);

  // AC-B2 , introtekst-lead datagestuurd.
  $lead.innerHTML =
    `De casuïstiek van deze sandbox: <strong>${t.casussen} casussen</strong> ` +
    `in <strong>${t.casuslijnen} casuslijnen</strong>, over ` +
    `<strong>${t.clienten} cliënten</strong>. Wat je hier ziet is exact wat de ` +
    `registers teruggeven als jouw software ze bevraagt.`;

  const groepen = groepeerCasusPerCasuslijn(casuistiek);
  $uit.innerHTML = groepen.map(renderCasuslijnKaart).join('');
  bindTijdlijnClicks($uit);
  bindKopieerClicks($uit);
  bindActieClicks($uit);
}

async function init_voorbeelddata() {
  injectCasuistiekStijl();
  const $uit = document.getElementById('cst-uitvoer');
  if (!$uit) return;
  try {
    const res = await fetch('/api/voorbeelddata');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    DATA = await res.json();
  } catch (err) {
    $uit.innerHTML = `<div class="card" style="padding:1.25rem;color:var(--red)">Kan casuïstiek niet laden: ${esc(err.message || err)}</div>`;
    return;
  }
  renderPagina();
  // ITEM-0151 herwerk (A6): deep-link ?casus=X scrollt naar de kaart en
  // geeft een korte achtergrond-highlight. Legacy hash-vorm
  // (#voorbeelddata?casus=X) wordt eveneens herkend zodat de bestaande
  // "zie casus →"-link in lean-gql-playground.js meteen meelift.
  try {
    const casus = leesCasusUitLocatie(typeof location !== 'undefined' ? location : null);
    if (casus) scrollNaarCasus(casus);
  } catch { /* noop */ }
}

if (typeof window !== 'undefined') {
  window.init_voorbeelddata = init_voorbeelddata;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    LABELS,
    esc,
    label,
    clientNaam,
    formatPercentage,
    // ITEM-0149 fase B , helpers voor unit-test.
    berekenTellers,
    groepeerCasusPerCasuslijn,
    // ITEM-0149 herwerk , datumbereik-helpers voor unit-test.
    formatDatumKort,
    formatDatumBereik,
    // ITEM-0149 herwerk-3 (bevinding 5) , ID-correlatie helpers +
    // renderCasusCompact voor unit-test-assertie op de datasectie.
    idCel,
    renderCasusCompact,
    // ITEM-0151 herwerk (2026-07-17) , actieknop-SPA-navigatie + deep-link
    // scroll. renderActiefBlok geëxposeerd voor href-assertie; pure
    // helpers voor deep-link-parsing en casus→casuslijn-resolutie.
    renderActiefBlok,
    resolveCasusLijnId,
    leesCasusUitLocatie,
    _setDataForTest: (d) => { DATA = d; },
  };
}
