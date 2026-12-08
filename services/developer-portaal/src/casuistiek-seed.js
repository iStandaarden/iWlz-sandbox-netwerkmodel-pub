'use strict';
// ═══════════════════════════════════════════════════════════════════
// casuistiek-seed.js — casuïstiek-fixtures als SQL voor de echte registers
// ───────────────────────────────────────────────────────────────────
// De developer-portaal-fixtures (src/fixtures: 18 cliënten, 30 casussen)
// zijn de bron voor de nep-registers (/mock/{ir,br,lr}/graphql). Deze
// module zet dezelfde data om naar INSERT-SQL voor de echte register-
// databases (IR, BR, LR), zodat beide werelden dezelfde cliënten tonen.
//
// Eén bron: scripts/genereer-casuistiek-seed.js schrijft de uitvoer naar
// seed/testdata/casuistiek/<register>.{seed,reset}.sql; die bestanden
// laadt scripts/seed-testdata.sh én de testdata-knop in het portaal.
// casuistiek-seed.test.js bewaakt dat de bestanden niet achterlopen.
//
// Afwijkingen van de fixtures, alleen waar het datamodel het vereist:
//   • IR-client: leefeenheid '1' (COD478), naamgebruik '1' (COD700),
//     geheime_client '2' = Nee (COD260) — verplicht in IR, niet in de
//     fixtures. Geen adres: ook de nep-IR geeft geen contactgegevens.
//   • BR-client: uzovi uit registry.CLIENTEN (multitenant: uniek op
//     bsn+uzovi; elke bemiddeling hoort bij de woonregio van de cliënt).
//   • LR-client is per AGB (uniek op bsn+agb_code). De eerste
//     (cliënt, AGB)-combinatie houdt het fixture-clientID; volgende
//     combinaties krijgen een deterministisch afgeleid UUID.
//   • Lege velden blijven weg uit de INSERT en krijgen de kolom-default
//     (meestal NULL).
//   • LR agb_code = instelling van de bemiddelingspecificatie;
//     verantwoordelijk/uitvoerend zorgkantoor uit BR.
// ═══════════════════════════════════════════════════════════════════

const crypto = require('crypto');
const fixtures = require('./fixtures');

// ── SQL-helpers ─────────────────────────────────────────────────────
function lit(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return `'${String(v).replace(/'/g, "''")}'`;
}

// Lege waarden (null/undefined) blijven weg uit de INSERT, zodat de
// kolom-default geldt.
function insert(tabel, rij) {
  const kolommen = Object.keys(rij).filter(k => rij[k] !== null && rij[k] !== undefined);
  return `INSERT INTO ${tabel} (${kolommen.join(', ')})\n  VALUES (${kolommen.map(k => lit(rij[k])).join(', ')});`;
}

function strOfNull(v) {
  return v === null || v === undefined ? null : String(v);
}

// Deterministisch UUID (v4-vorm) uit een sleutel; zelfde sleutel → zelfde UUID.
function afgeleidUuid(sleutel) {
  const h = crypto.createHash('md5').update(sleutel).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

// ── Afgeleide structuren ────────────────────────────────────────────
function bouwModel(fx = fixtures) {
  const { registry, ir, br, lr } = fx;
  const clientPerId = new Map(registry.CLIENTEN.map(c => [c.clientID, c]));
  const specPerId = new Map(br.bemiddelingspecificaties.map(s => [s.bemiddelingspecificatieID, s]));
  const bemPerId = new Map(br.bemiddelingen.map(b => [b.bemiddelingID, b]));

  // LR: client-rij per (clientID, AGB), in volgorde van de leveringen.
  const lrClientPerPaar = new Map();   // `${clientID}|${agb}` → client_id
  const gebruikteFixtureIds = new Set();
  const leveringen = lr.leveringen.map(l => {
    const spec = specPerId.get(l.bemiddelingspecificatieID);
    if (!spec) throw new Error(`levering ${l.leveringID}: onbekende bemiddelingspecificatie ${l.bemiddelingspecificatieID}`);
    const bem = bemPerId.get(spec.bemiddelingID);
    if (!bem) throw new Error(`bemiddelingspecificatie ${spec.bemiddelingspecificatieID}: onbekende bemiddeling`);
    const agb = spec.instelling;
    if (!agb) throw new Error(`levering ${l.leveringID}: bemiddelingspecificatie zonder instelling`);
    const paar = `${l.clientID}|${agb}`;
    if (!lrClientPerPaar.has(paar)) {
      const id = gebruikteFixtureIds.has(l.clientID) ? afgeleidUuid(`lr-client:${paar}`) : l.clientID;
      gebruikteFixtureIds.add(l.clientID);
      lrClientPerPaar.set(paar, id);
    }
    return { l, spec, bem, agb, lrClientId: lrClientPerPaar.get(paar) };
  });
  const leveringInfo = new Map(leveringen.map(x => [x.l.leveringID, x]));

  const bsns = [...new Set(registry.CLIENTEN.map(c => c.bsn))].sort();
  return { registry, ir, br, lr, clientPerId, lrClientPerPaar, leveringen, leveringInfo, bsns };
}

// ── Kop + reset (per register) ──────────────────────────────────────
function kop(titel, model) {
  return [
    '-- ═══════════════════════════════════════════════════════════════════',
    `-- ${titel}`,
    '-- ───────────────────────────────────────────────────────────────────',
    '-- GEGENEREERD — niet met de hand wijzigen. Bron: de casuïstiek-fixtures',
    '-- van het developer-portaal (services/developer-portaal/src/fixtures).',
    '-- Opnieuw maken: node scripts/genereer-casuistiek-seed.js',
    `-- ${model.registry.CLIENTEN.length} cliënten, ${model.br.bemiddelingen.length} bemiddelingen, ${model.lr.leveringen.length} leveringen.`,
    '-- ═══════════════════════════════════════════════════════════════════',
    '',
  ].join('\n');
}

function bsnLijst(model) {
  return model.bsns.map(lit).join(',');
}

// ── IR ──────────────────────────────────────────────────────────────
function irSql(model) {
  const regels = [kop('Casuïstiek laden: Indicatieregister (IR)', model)];
  const irClientIds = new Set(model.ir.records.map(r => r.clientID));
  for (const c of model.registry.CLIENTEN.filter(c => irClientIds.has(c.clientID))) {
    regels.push(insert('client', {
      client_id: c.clientID, bsn: c.bsn, geheime_client: '2',
      geboortedatum: c.geboortedatum, geslacht: c.geslacht,
      geslachtsnaam: c.geslachtsnaam, voorvoegsel_geslachtsnaam: c.voorvoegselGeslachtsnaam || null,
      voornamen: c.voornamen, voorletters: c.voorletters,
      naamgebruik: '1', leefeenheid: '1',
    }));
  }
  regels.push('');
  for (const r of model.ir.records) {
    regels.push(`-- casus ${r.casus}`);
    regels.push(insert('wlz_indicatie', {
      wlz_indicatie_id: r.wlzindicatieID, client_id: r.clientID, bsn: r.bsn,
      besluitnummer: r.besluitnummer, soort_wlz_indicatie: r.soortWlzindicatie,
      afgiftedatum: r.afgiftedatum, ingangsdatum: r.ingangsdatum, einddatum: r.einddatum,
      meerzorg: r.meerzorg, initieel_verantwoordelijk_zorgkantoor: r.initieelVerantwoordelijkZorgkantoor,
      vervaldatum: r.vervaldatum,
    }));
    for (const g of r.grondslag || []) {
      regels.push(insert('grondslag', {
        grondslag_id: g.grondslagID, wlz_indicatie_id: r.wlzindicatieID,
        grondslag: g.grondslag, volgorde: g.volgorde,
      }));
    }
    for (const z of r.geindiceerdZorgzwaartepakket || []) {
      regels.push(insert('geindiceerd_zorgzwaartepakket', {
        geindiceerd_zzp_id: z.geindiceerdZorgzwaartepakketID, wlz_indicatie_id: r.wlzindicatieID,
        zzp_code: z.zzpCode, ingangsdatum: z.ingangsdatum, einddatum: z.einddatum,
        voorkeur_client: z.voorkeurClient, instelling_voorkeur: z.instellingVoorkeur,
        financiering: z.financiering, commentaar: z.commentaar,
      }));
    }
  }
  const b = bsnLijst(model);
  const sub = `SELECT wlz_indicatie_id FROM wlz_indicatie WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN (${b}))`;
  const reset = [
    kop('Casuïstiek verwijderen: Indicatieregister (IR)', model),
    `DELETE FROM grondslag WHERE wlz_indicatie_id IN (${sub});`,
    `DELETE FROM geindiceerd_zorgzwaartepakket WHERE wlz_indicatie_id IN (${sub});`,
    `DELETE FROM wlz_indicatie WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN (${b}));`,
    `DELETE FROM client WHERE bsn IN (${b});`,
  ];
  return { seed: regels.join('\n') + '\n', reset: reset.join('\n') + '\n' };
}

// ── BR ──────────────────────────────────────────────────────────────
function brSql(model) {
  const regels = [kop('Casuïstiek laden: Bemiddelingsregister (BR)', model)];
  for (const c of model.br.clients) {
    const reg = model.clientPerId.get(c.clientID);
    if (!reg) throw new Error(`BR-client ${c.clientID} ontbreekt in registry.CLIENTEN`);
    regels.push(insert('client', {
      client_id: c.clientID, bsn: c.bsn, leefeenheid: c.leefeenheid, huisarts: c.huisarts,
      communicatievorm: c.communicatievorm, taal: c.taal, uzovi: reg.uzovi,
    }));
  }
  regels.push('');
  for (const bem of model.br.bemiddelingen) {
    regels.push(`-- casus ${bem.casus}`);
    regels.push(insert('bemiddeling', {
      bemiddeling_id: bem.bemiddelingID, client_id: bem.clientID, wlz_indicatie_id: bem.wlzIndicatieID,
      verantwoordelijk_zorgkantoor: bem.verantwoordelijkZorgkantoor,
      verantwoordelijkheid_ingangsdatum: bem.verantwoordelijkheidIngangsdatum,
      verantwoordelijkheid_einddatum: bem.verantwoordelijkheidEinddatum,
    }));
    for (const s of model.br.bemiddelingspecificaties.filter(s => s.bemiddelingID === bem.bemiddelingID)) {
      regels.push(insert('bemiddelingspecificatie', {
        bemiddelingspecificatie_id: s.bemiddelingspecificatieID, bemiddeling_id: s.bemiddelingID,
        leveringsvorm: s.leveringsvorm, zzp_code: s.zzpCode,
        toewijzing_ingangsdatum: s.toewijzingIngangsdatum, toewijzing_einddatum: s.toewijzingEinddatum,
        instelling: s.instelling, uitvoerend_zorgkantoor: s.uitvoerendZorgkantoor,
        vaststelling_moment: s.vaststellingMoment, percentage: s.percentage, pgb_percentage: s.pgbPercentage,
        opname: s.opname, reden_intrekking: s.redenIntrekking, etmalen: strOfNull(s.etmalen),
        instelling_bestemming: s.instellingBestemming, soort_toewijzing: s.soortToewijzing,
      }));
    }
    for (const r of model.br.regiehouders.filter(r => r.bemiddelingID === bem.bemiddelingID)) {
      regels.push(insert('regiehouder', {
        regiehouder_id: r.regiehouderID, bemiddeling_id: r.bemiddelingID, instelling: r.instelling,
        regierol: r.regierol, ingangsdatum: r.ingangsdatum, einddatum: r.einddatum,
      }));
    }
  }
  const b = bsnLijst(model);
  const bemSub = `SELECT b.bemiddeling_id FROM bemiddeling b JOIN client c ON b.client_id = c.client_id WHERE c.bsn IN (${b})`;
  const reset = [
    kop('Casuïstiek verwijderen: Bemiddelingsregister (BR)', model),
    `DELETE FROM regiehouder WHERE bemiddeling_id IN (${bemSub});`,
    `DELETE FROM bemiddelingspecificatie WHERE bemiddeling_id IN (${bemSub});`,
    `DELETE FROM bemiddeling WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN (${b}));`,
    `DELETE FROM client WHERE bsn IN (${b});`,
  ];
  return { seed: regels.join('\n') + '\n', reset: reset.join('\n') + '\n' };
}

// ── LR ──────────────────────────────────────────────────────────────
function lrSql(model) {
  const regels = [kop('Casuïstiek laden: Leveringsregister (LR)', model)];
  for (const [paar, id] of model.lrClientPerPaar) {
    const [clientID, agb] = paar.split('|');
    regels.push(insert('client', { client_id: id, bsn: model.clientPerId.get(clientID).bsn, agb_code: agb }));
  }
  regels.push('');
  const agbVan = leveringID => {
    const x = model.leveringInfo.get(leveringID);
    if (!x) throw new Error(`onbekende levering ${leveringID}`);
    return x.agb;
  };
  const lpPerId = new Map(model.lr.leveringperiodes.map(p => [p.leveringperiodeID, p]));
  for (const { l, spec, bem, agb, lrClientId } of model.leveringen) {
    regels.push(`-- casus ${l.casus}`);
    regels.push(insert('levering', {
      levering_id: l.leveringID, client_id: lrClientId, bemiddelingspecificatie_id: l.bemiddelingspecificatieID,
      agb_code: agb, verantwoordelijk_zorgkantoor: bem.verantwoordelijkZorgkantoor,
      uitvoerend_zorgkantoor: spec.uitvoerendZorgkantoor,
    }));
  }
  regels.push('');
  for (const p of model.lr.leveringperiodes) {
    regels.push(insert('leveringperiode', {
      leveringperiode_id: p.leveringperiodeID, levering_id: p.leveringID, ingangsdatum: p.ingangsdatum,
      vaststelling_moment: p.vaststellingMoment, sleuteldatum: p.sleuteldatum, einddatum: p.einddatum,
      beeindiging_reden: p.beeindigingReden, aanbieder_bestemming: p.aanbiederBestemming,
      agb_code: agbVan(p.leveringID),
    }));
  }
  for (const b of model.lr.behandelingperiodes) {
    const lp = lpPerId.get(b.leveringperiodeID);
    if (!lp) throw new Error(`behandelingperiode ${b.behandelingperiodeID}: onbekende leveringperiode`);
    regels.push(insert('behandelingperiode', {
      behandelingperiode_id: b.behandelingperiodeID, leveringperiode_id: b.leveringperiodeID,
      ingangsdatum: b.ingangsdatum, einddatum: b.einddatum, agb_code: agbVan(lp.leveringID),
    }));
  }
  for (const u of model.lr.uitstelperiodes) {
    regels.push(insert('uitstelperiode', {
      uitstelperiode_id: u.uitstelperiodeID, levering_id: u.leveringID, ingangsdatum: u.ingangsdatum,
      vaststelling_moment: u.vaststellingMoment, reden: u.reden, leveringsstatus: u.leveringsstatus,
      leveringsstatus_classificatie: u.leveringsstatusClassificatie, einddatum: u.einddatum,
      agb_code: agbVan(u.leveringID),
    }));
  }
  const verzoekPerId = new Map(model.lr.verzoeken.map(v => [v.verzoekID, v]));
  for (const v of model.lr.verzoeken) {
    regels.push(insert('verzoek', {
      verzoek_id: v.verzoekID, levering_id: v.leveringID, verzoekdatum: v.verzoekdatum, product: v.product,
      toewijzing_soort: v.toewijzingSoort, leveringsvorm: v.leveringsvorm, volume: v.volume, eenheid: v.eenheid,
      frequentie: v.frequentie, doelmatig: v.doelmatig, toeslagreden: v.toeslagreden, verantwoord: v.verantwoord,
      agb_code: agbVan(v.leveringID),
    }));
  }
  for (const va of model.lr.verzoekAanbieders) {
    const v = verzoekPerId.get(va.verzoekID);
    if (!v) throw new Error(`verzoekaanbieder ${va.verzoekAanbiederID}: onbekend verzoek`);
    regels.push(insert('verzoekaanbieder', {
      verzoekaanbieder_id: va.verzoekAanbiederID, verzoek_id: va.verzoekID, aanbieder: va.aanbieder,
      toewijzing_ingangsdatum: va.toewijzingIngangsdatum, toewijzing_einddatum: va.toewijzingEinddatum,
      toewijzing_percentage: va.toewijzingPercentage, opname: va.opname, regiehouder: va.regiehouder,
      agb_code: agbVan(v.leveringID),
    }));
  }
  for (const a of model.lr.afstels) {
    regels.push(insert('afstel', {
      afstel_id: a.afstelID, levering_id: a.leveringID, afsteldatum: a.afsteldatum,
      vaststelling_moment: a.vaststellingMoment, reden: a.reden, aanbieder_bestemming: a.aanbiederBestemming,
      agb_code: agbVan(a.leveringID),
    }));
  }
  const b = bsnLijst(model);
  const lev = `SELECT levering_id FROM levering WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN (${b}))`;
  const reset = [
    kop('Casuïstiek verwijderen: Leveringsregister (LR)', model),
    `DELETE FROM behandelingperiode WHERE leveringperiode_id IN (SELECT leveringperiode_id FROM leveringperiode WHERE levering_id IN (${lev}));`,
    `DELETE FROM leveringperiode WHERE levering_id IN (${lev});`,
    `DELETE FROM verzoekaanbieder WHERE verzoek_id IN (SELECT verzoek_id FROM verzoek WHERE levering_id IN (${lev}));`,
    `DELETE FROM verzoek WHERE levering_id IN (${lev});`,
    `DELETE FROM uitstelperiode WHERE levering_id IN (${lev});`,
    `DELETE FROM afstel WHERE levering_id IN (${lev});`,
    `DELETE FROM levering WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN (${b}));`,
    `DELETE FROM client WHERE bsn IN (${b});`,
  ];
  return { seed: regels.join('\n') + '\n', reset: reset.join('\n') + '\n' };
}

// ── Zorgaanbieder-portaal ───────────────────────────────────────────
// De casuïstiek heeft geen portaalgegevens, maar het portaal maakt ze wel
// aan zodra een casus een toewijzing aan zijn AGB krijgt (notificatie-
// worker: cliënt, levering, caches). Het LR verwijdert de casus-cliënten
// bij elke reset; zonder deze reset bleven ze in het portaal staan, met
// sync_status GESYNCHRONISEERD, en faalde de volgende sync naar het LR op
// levering_client_id_fkey. Zelfde verwijderingen als
// seed/testdata/zorgaanbieder.reset.sql; onderliggende za_-tabellen gaan
// mee via ON DELETE CASCADE.
function zaSql(model) {
  const b = bsnLijst(model);
  const zaClient = `SELECT za_client_id FROM za_client WHERE bsn IN (${b})`;
  const zaLevering = `SELECT za_levering_id FROM za_levering WHERE za_client_id IN (${zaClient})`;
  const brClient = `SELECT client_id FROM br_cache_client WHERE bsn IN (${b})`;
  const reset = [
    kop('Casuïstiek verwijderen: Zorgaanbieder-portaal (lokale DB + caches)', model),
    `DELETE FROM lr_cache_client WHERE bsn IN (${b});`,
    `DELETE FROM za_verzoekaanbieder WHERE za_verzoek_id IN (SELECT za_verzoek_id FROM za_verzoek WHERE za_levering_id IN (${zaLevering}));`,
    `DELETE FROM za_verzoek WHERE za_levering_id IN (${zaLevering});`,
    `DELETE FROM za_afstel WHERE za_levering_id IN (${zaLevering});`,
    `DELETE FROM za_levering WHERE za_client_id IN (${zaClient});`,
    `DELETE FROM za_client WHERE bsn IN (${b});`,
    `DELETE FROM br_cache_regiehouder WHERE bemiddeling_id IN (SELECT bemiddeling_id FROM br_cache_bemiddeling WHERE client_id IN (${brClient}));`,
    `DELETE FROM br_cache_contactgegevens WHERE client_id IN (${brClient}) OR contactpersoon_id IN (SELECT contactpersoon_id FROM br_cache_contactpersoon WHERE client_id IN (${brClient}));`,
    `DELETE FROM br_cache_contactpersoon WHERE client_id IN (${brClient});`,
    `DELETE FROM br_cache_bemiddelingspecificatie WHERE bemiddeling_id IN (SELECT bemiddeling_id FROM br_cache_bemiddeling WHERE client_id IN (${brClient}));`,
    `DELETE FROM br_cache_bemiddeling WHERE client_id IN (${brClient});`,
    `DELETE FROM br_cache_client WHERE bsn IN (${b});`,
    `DELETE FROM indicatie_cache WHERE bsn IN (${b});`,
  ];
  const seed = [kop('Casuïstiek laden: Zorgaanbieder-portaal', model),
    '-- Geen gegevens: het portaal haalt ze zelf op na een notificatie.'];
  return { seed: seed.join('\n') + '\n', reset: reset.join('\n') + '\n' };
}

/**
 * Genereert seed- en reset-SQL per register.
 * @returns {{indicatieregister:{seed,reset}, bemiddelingsregister:{seed,reset}, leveringsregister:{seed,reset}, zorgaanbieder:{seed,reset}}}
 */
function genereerCasuistiekSql(fx = fixtures) {
  const model = bouwModel(fx);
  return {
    indicatieregister: irSql(model),
    bemiddelingsregister: brSql(model),
    leveringsregister: lrSql(model),
    zorgaanbieder: zaSql(model),
  };
}

module.exports = { genereerCasuistiekSql, _internal: { lit, insert, afgeleidUuid, bouwModel } };
