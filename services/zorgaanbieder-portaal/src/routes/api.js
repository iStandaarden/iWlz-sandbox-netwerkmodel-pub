// routes/api.js — Zorgaanbieder-portaal API
//
// HERSCHREVEN voor 26-tabel structuur (2026-03-21)
// Alle endpoints werken met functies uit db/queries.js
// Geen verwijzingen naar oude tabellen (toewijzing_cache, toewijzing_opgeslagen, etc.)
//
// Geraadpleegde bronnen:
//   001_schema.sql (26 tabellen, 6 lagen)
//   queries.js (alle CRUD functies)
//   LR autorisatiematrix: LRA0005 (Levering t/m Afstel), LRA0006 (Verzoek+VerzoekAanbieder)
//   BR autorisatiematrix: BRA0001/0002 (Spec), BRA0004 (Contact), BRA0005/0012 (Regiehouder)
//   LR invulinstructies: LRI0003 (leveringsstatus/classificatie matrix)
//   LR GQL schema: Leveringsregister.graphql
//   BR GQL client: bemiddelingsregister.js (QBR-0001-ZA t/m QBR-0009-ZAr)
//   IR GQL client: indicatieregister.js (IRA0003)
'use strict';

const express = require('express');
const router  = express.Router();
const db      = require('../db/queries');
// shared/codelijsten-loader bevindt zich op /app/shared in de container
// (volume-mount in docker-compose.yml). Vanuit src/routes/api.js: ../../shared.
const codelijsten = require('../../shared/codelijsten-loader');
const br      = require('../graphql/bemiddelingsregister');
const ir      = require('../graphql/indicatieregister');
const lr      = require('../graphql/leveringsregister');
const { getToken, getTokenVoorAgb } = require('../auth/nid');
const logger  = require('../logger');

const OWN_AGB = process.env.OWN_AGB || '12345678';

// Helper: haal agbCode uit header of fallback
function agb(req) {
  return req.headers['x-agb-code'] || OWN_AGB;
}

// Timezone-safe datum helpers voor GQL variabelen
// PostgreSQL DATE → pg driver retourneert Date object in lokale timezone
// GQL Date! verwacht "YYYY-MM-DD", GQL DateTime! verwacht ISO string
function toDateStr(val) {
  if (!val) return null;
  if (typeof val === 'string') return val.substring(0, 10);
  if (val instanceof Date) {
    return `${val.getFullYear()}-${String(val.getMonth()+1).padStart(2,'0')}-${String(val.getDate()).padStart(2,'0')}`;
  }
  return String(val).substring(0, 10);
}

function toDateTimeStr(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  INSTELLINGEN                                                             ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// GET /api/instellingen — bekende AGB-codes uit de database
router.get('/instellingen', async (req, res) => {
  try {
    const codes = await db.getBekendeInstellingen();
    // Voeg ENV-codes toe als ze er nog niet in zitten
    const envCodes = process.env.ZA_AGB_CODES
      ? process.env.ZA_AGB_CODES.split(',').map(s => s.trim()).filter(Boolean)
      : process.env.ZA_AGB_CODE
        ? [process.env.ZA_AGB_CODE.trim()]
        : ['12345678'];
    const allCodes = [...new Set([...envCodes, ...codes])];

    const data = allCodes.map(agbCode => ({
      agbCode,
      naam: `Instelling ${agbCode}`,
    }));

    // Optioneel: verrijk met naam via Tabelbeheer
    if (process.env.TABELBEHEER_URL && data.length > 0) {
      try {
        const fetchClient = require('../fetch-client');
        const r = await fetchClient.get(
          `${process.env.TABELBEHEER_URL}/public/api/zorgaanbieders`,
          { timeout: 3000, headers: { Accept: 'application/json' } }
        );
        const lookup = {};
        (r.data || []).forEach(za => {
          if (za.agbCode || za.agbcode) lookup[za.agbCode || za.agbcode] = za.naam || za.naamInstelling;
        });
        data.forEach(item => {
          if (lookup[item.agbCode]) item.naam = lookup[item.agbCode];
        });
      } catch { /* Tabelbeheer onbereikbaar — houd placeholder */ }
    }

    res.json({ success: true, count: data.length, data });
  } catch (e) {
    logger.error('GET /instellingen fout', { error: e.message });
    res.status(500).json({ success: false, error: e.message });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  DASHBOARD                                                                ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// GET /api/dashboard — statistieken voor de actieve instelling
router.get('/dashboard', async (req, res) => {
  try {
    const stats = await db.getDashboardStats(agb(req));
    res.json({ success: true, data: stats });
  } catch (err) {
    logger.error('GET /dashboard fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  INBOX — nieuwe toewijzingen (specs zonder za_client)                     ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// GET /api/inbox — toewijzingen waarvoor nog geen za_client bestaat
router.get('/inbox', async (req, res) => {
  try {
    const rows = await db.getInboxSpecs(agb(req));
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    logger.error('GET /inbox fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/inbox/registreer — registreer client + levering voor een toewijzing
// Body: { bsn, bemiddelingspecificatieId }
router.post('/inbox/registreer', async (req, res) => {
  try {
    const agbCode = agb(req);
    const { bsn, bemiddelingspecificatieId } = req.body;
    if (!bsn || !bemiddelingspecificatieId) {
      return res.status(400).json({ success: false, error: 'bsn en bemiddelingspecificatieId zijn verplicht' });
    }

    // 1. za_client aanmaken (of bestaande ophalen via UPSERT)
    const zaClient = await db.createZaClient(bsn, agbCode);

    // 2. Check of er al een levering bestaat voor deze spec
    const bestaand = await db.getZaLeveringBySpec(bemiddelingspecificatieId, agbCode);
    if (bestaand) {
      return res.json({ success: true, data: { zaClient, zaLevering: bestaand, bestaand: true } });
    }

    // 3. za_levering aanmaken — Fase 5: ZK-codes ophalen uit BR-cache voor notificatie-routing
    const zkCodes = await db.getZkCodesVoorSpec(bemiddelingspecificatieId, agbCode);
    const zaLevering = await db.createZaLevering(
      zaClient.za_client_id, bemiddelingspecificatieId, agbCode,
      zkCodes.verantwoordelijk_zorgkantoor, zkCodes.uitvoerend_zorgkantoor
    );

    logger.info('Inbox: client + levering geregistreerd', {
      bsn, bemiddelingspecificatieId, zaClientId: zaClient.za_client_id, zaLeveringId: zaLevering.za_levering_id,
    });

    res.json({ success: true, data: { zaClient, zaLevering, bestaand: false } });
  } catch (err) {
    logger.error('POST /inbox/registreer fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  CLIENTEN — overzicht + cliëntdossier                                     ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// GET /api/clienten — overzicht met badges
router.get('/clienten', async (req, res) => {
  try {
    const rows = await db.getClientenOverzicht(agb(req));
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    logger.error('GET /clienten fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/clienten/:id — compleet cliëntdossier (alle lagen)
// :id = za_client_id (UUID)
router.get('/clienten/:id', async (req, res) => {
  try {
    const agbCode = agb(req);
    const zaClient = await db.getZaClientById(req.params.id);
    if (!zaClient) return res.status(404).json({ success: false, error: 'Cliënt niet gevonden' });

    const bsn = zaClient.bsn;

    // ── BR-cache (laag 2) ──
    // ITEM-0037: meerdere br_cache_client-rijen per BSN+AGB mogelijk, één per
    // ZK-tenant (ZK's zijn gescheiden registers met eigen clientID per BSN).
    // We aggregeren bemiddelingen + contactpersonen + contactgegevens +
    // regiehouders over alle clientIDs zodat na dossieroverdracht de UI ook
    // de nieuwe bemiddeling toont.
    const brClients = await db.getBrClientsByBsn(bsn, agbCode);
    const brClient = brClients[0] || null;

    let bemiddelingen = [], specs = [], contactpersonen = [], clientContactgegevens = [], regiehouders = [];
    if (brClients.length) {
      const seenBem = new Set(), seenCp = new Set(), seenCg = new Set(), seenRh = new Set();
      for (const brc of brClients) {
        const brClientId = brc.client_id;

        const bems = await db.getBrBemiddelingenByClient(brClientId, agbCode);
        for (const bem of bems) {
          if (seenBem.has(bem.bemiddeling_id)) continue;
          seenBem.add(bem.bemiddeling_id);
          bemiddelingen.push(bem);
        }

        const cps = await db.getBrContactpersonenByClient(brClientId, agbCode);
        for (const cp of cps) {
          if (seenCp.has(cp.contactpersoon_id)) continue;
          seenCp.add(cp.contactpersoon_id);
          contactpersonen.push(cp);
        }

        const cgs = await db.getBrContactgegevensByClient(brClientId, agbCode);
        for (const cg of cgs) {
          if (seenCg.has(cg.contactgegevens_id)) continue;
          seenCg.add(cg.contactgegevens_id);
          clientContactgegevens.push(cg);
        }

        const rhs = await db.getBrRegiehoudersByClient(brClientId, agbCode);
        for (const rh of rhs) {
          if (seenRh.has(rh.regiehouder_id)) continue;
          seenRh.add(rh.regiehouder_id);
          regiehouders.push(rh);
        }
      }
      // Frontend sorteert bemiddelingen op verantwoordelijkheid_ingangsdatum DESC
      // voor consistente default-selectie (zie public/index.html r. 1083-1086).
      bemiddelingen.sort((a, b) => {
        const da = a.verantwoordelijkheid_ingangsdatum || '';
        const db_ = b.verantwoordelijkheid_ingangsdatum || '';
        if (da === db_) return 0;
        return da < db_ ? 1 : -1;
      });

      // Specs per bemiddeling + informatieve specs
      for (const bem of bemiddelingen) {
        // ITEM-0038: derde argument `instelling` is hier `agbCode` (eigen instelling)
        // omdat dossier-overzicht eigen specs toont. Voorheen vulde de query
        // `instelling` impliciet uit $2; nu expliciet doorgegeven (BRA0001).
        const eigenSpecs = await db.getBrSpecsByBemiddeling(bem.bemiddeling_id, agbCode, agbCode);
        const informatieveSpecs = await db.getInformatieveBrSpecs(bem.bemiddeling_id, agbCode);
        specs.push(...eigenSpecs.map(s => ({ ...s, _eigen: true })));
        specs.push(...informatieveSpecs.map(s => ({ ...s, _eigen: false })));
      }

      // Contactgegevens per contactpersoon
      for (const cp of contactpersonen) {
        cp._contactgegevens = await db.getBrContactgegevensByContactpersoon(cp.contactpersoon_id, agbCode);
      }
    }

    // ── IR-cache (laag 3) ──
    let indicatie = null;
    if (bemiddelingen.length > 0) {
      const wlzId = bemiddelingen[0].wlz_indicatie_id;
      if (wlzId) indicatie = await db.getIndicatieCache(wlzId, agbCode);
    }

    // ── ZA-bronhouder (laag 4) ──
    const leveringen = await db.getZaLeveringenByClient(zaClient.za_client_id);

    // Per levering: periodes, uitstel, afstel, verzoeken
    const leveringenCompleet = [];
    for (const lev of leveringen) {
      const leveringperiodes = await db.getZaLeveringperiodes(lev.za_levering_id);

      // Per leveringperiode: behandelingperiodes
      for (const lp of leveringperiodes) {
        lp._behandelingperiodes = await db.getZaBehandelingperiodes(lp.za_leveringperiode_id);
      }

      const uitstelperiodes = await db.getZaUitstelperiodes(lev.za_levering_id);
      const afstel = await db.getZaAfstel(lev.za_levering_id);
      const verzoeken = await db.getZaVerzoeken(lev.za_levering_id);

      // Per verzoek: verzoekaanbieders
      for (const vz of verzoeken) {
        vz._verzoekaanbieders = await db.getZaVerzoekaanbieders(vz.za_verzoek_id);
      }

      // Koppel spec-info uit BR-cache
      const brSpec = specs.find(s => s.bemiddelingspecificatie_id === lev.bemiddelingspecificatie_id && s._eigen);

      leveringenCompleet.push({
        ...lev,
        _brSpec: brSpec || null,
        _leveringperiodes: leveringperiodes,
        _uitstelperiodes: uitstelperiodes,
        _afstel: afstel,
        _verzoeken: verzoeken,
      });
    }

    // ── Notificaties voor deze cliënt ──
    const bemiddelingIds = bemiddelingen.map(b => b.bemiddeling_id);
    const notificaties = await db.getNotificatiesVoorClient({ agbCode, bsn, bemiddelingIds, limit: 20 });

    // ── LR-cache: informatieve leveringsstatussen (LRA0005) ──
    // Specs van andere aanbieders → lr_cache data als beschikbaar
    const informatieveSpecIds = specs.filter(s => !s._eigen).map(s => s.bemiddelingspecificatie_id);
    const informatieveLeveringen = await db.getLrCacheInformatieveLeveringen(informatieveSpecIds, agbCode);

    res.json({
      success: true,
      data: {
        // Basis
        zaClient,
        brClient: brClient || null,

        // BR-cache
        bemiddelingen,
        specs,
        contactpersonen,
        clientContactgegevens,
        regiehouders,

        // IR-cache
        indicatie,

        // ZA-bronhouder (leveringen met alle sub-entiteiten)
        leveringen: leveringenCompleet,

        // LR-cache (informatieve leveringsstatussen van andere aanbieders)
        informatieveLeveringen,

        // Notificaties
        notificaties,
      },
    });
  } catch (err) {
    logger.error('GET /clienten/:id fout', { error: err.message, id: req.params.id });
    res.status(500).json({ success: false, error: err.message });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  VERNIEUW DOSSIER — BR via PEP → br_cache_* vullen                      ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// POST /api/clienten/:id/vernieuw-dossier
// Haalt volledige bemiddeling op via QBR-0002/QBR-0003 en vult alle br_cache_* tabellen
router.post('/clienten/:id/vernieuw-dossier', async (req, res) => {
  try {
    const agbCode = agb(req);
    const zaClient = await db.getZaClientById(req.params.id);
    if (!zaClient) return res.status(404).json({ success: false, error: 'Cliënt niet gevonden' });

    // Zoek een levering om de bemiddelingspecificatieId te vinden
    const leveringen = await db.getZaLeveringenByClient(zaClient.za_client_id);
    if (!leveringen.length) {
      return res.status(422).json({ success: false, error: 'Geen leveringen gevonden — registreer eerst via inbox' });
    }

    // Pak eerste levering, haal spec-info uit BR-cache
    const specId = leveringen[0].bemiddelingspecificatie_id;
    const brSpec = (await db.getEigenBrSpecs(agbCode)).find(s => s.bemiddelingspecificatie_id === specId);

    if (!brSpec) {
      // Fallback: haal alleen de spec op via QBR-0001-ZA
      // We hebben de bronhouder UZOVI nodig — die staat in de bemiddeling
      return res.status(422).json({
        success: false,
        error: 'Spec niet in BR-cache. Wacht tot de notificatie-worker de data heeft opgehaald.',
      });
    }

    const toewijzingIngangsdatum = toDateStr(brSpec.toewijzing_ingangsdatum);
    const vaststellingMoment     = toDateTimeStr(brSpec.vaststelling_moment);
    const toewijzingEinddatum    = toDateStr(brSpec.toewijzing_einddatum);
    const dagVaststellingMoment  = toDateStr(brSpec.vaststelling_moment);
    const bronhouderUzovi        = brSpec.uitvoerend_zorgkantoor;

    // Bepaal QBR-0002 of QBR-0003
    let volledigDossier;
    if (toewijzingEinddatum) {
      volledigDossier = await br.volledigDossierMetEinddatum(
        specId, agbCode, toewijzingIngangsdatum, vaststellingMoment,
        dagVaststellingMoment, toewijzingEinddatum, bronhouderUzovi,
        req.trace?.traceId
      );
    } else {
      volledigDossier = await br.volledigDossierZonderEinddatum(
        specId, agbCode, toewijzingIngangsdatum, vaststellingMoment,
        dagVaststellingMoment, bronhouderUzovi,
        req.trace?.traceId
      );
    }

    if (!volledigDossier) {
      return res.status(404).json({ success: false, error: 'Volledig dossier niet gevonden in BR' });
    }

    // Verwerk response → upsert in alle br_cache_* tabellen
    const bem    = volledigDossier.bemiddeling || {};
    const client = bem.client || {};
    let opgeslagen = { client: false, bemiddeling: false, specs: 0, contactpersonen: 0, contactgegevens: 0, regiehouders: 0 };

    // Client
    if (client.clientID) {
      await db.upsertBrClient({
        clientId: client.clientID, bsn: client.bsn,
        leefeenheid: client.leefeenheid, huisarts: client.huisarts,
        communicatievorm: client.communicatievorm, taal: client.taal,
        agbCode, notificatieId: null,
      });
      opgeslagen.client = true;
    }

    // Bemiddeling
    if (bem.bemiddelingID) {
      await db.upsertBrBemiddeling({
        bemiddelingId: bem.bemiddelingID, clientId: client.clientID,
        wlzIndicatieId: bem.wlzIndicatieID,
        verantwoordelijkZorgkantoor: bem.verantwoordelijkZorgkantoor,
        verantwoordelijkheidIngangsdatum: bem.verantwoordelijkheidIngangsdatum,
        verantwoordelijkheidEinddatum: bem.verantwoordelijkheidEinddatum,
        agbCode, notificatieId: null,
      });
      opgeslagen.bemiddeling = true;
    }

    // Specs (eigen + informatieve via BRA0002)
    for (const s of (bem.bemiddelingspecificatie || [])) {
      await db.upsertBrSpec({
        bemiddelingspecificatieId: s.bemiddelingspecificatieID,
        bemiddelingId: bem.bemiddelingID,
        leveringsvorm: s.leveringsvorm, zzpCode: s.zzpCode,
        instelling: s.instelling, uitvoerendZorgkantoor: s.uitvoerendZorgkantoor,
        vaststellingMoment: s.vaststellingMoment,
        toewijzingIngangsdatum: s.toewijzingIngangsdatum,
        toewijzingEinddatum: s.toewijzingEinddatum,
        percentage: s.percentage, opname: s.opname,
        redenIntrekking: s.redenIntrekking, etmalen: s.etmalen,
        instellingBestemming: s.instellingBestemming,
        soortToewijzing: s.soortToewijzing,
        agbCode, notificatieId: null,
      });
      opgeslagen.specs++;
    }

    // Contactpersonen (BRA0004)
    for (const cp of (client.contactpersoon || [])) {
      await db.upsertBrContactpersoon({
        contactpersoonId: cp.contactpersoonID || cp.contactPersoonID,
        clientId: client.clientID,
        relatienummer: cp.relatienummer || cp.relatieNummer,
        volgorde: cp.volgorde, soortRelatie: cp.soortRelatie,
        rol: cp.rol, relatie: cp.relatie,
        geslachtsnaam: cp.geslachtsnaam,
        voorvoegselGeslachtsnaam: cp.voorvoegselGeslachtsnaam,
        partnernaam: cp.partnernaam,
        voorvoegselPartnernaam: cp.voorvoegselPartnernaam,
        voornamen: cp.voornamen, voorletters: cp.voorletters,
        roepnaam: cp.roepnaam, naamgebruik: cp.naamgebruik || cp.naamGebruik,
        geslacht: cp.geslacht,
        geboortedatum: cp.geboortedatum || cp.geboorteDatum,
        geboortedatumgebruik: cp.geboortedatumgebruik || cp.geboortedatumGebruik,
        ingangsdatum: cp.ingangsdatum, einddatum: cp.einddatum,
        agbCode, notificatieId: null,
      });
      opgeslagen.contactpersonen++;

      // Contactgegevens van contactpersoon
      for (const cg of (cp.contactgegevens || [])) {
        await db.upsertBrContactgegevens({
          contactgegevensId: cg.contactpersoonContactgegevensID || cg.contactgegevensID,
          clientId: null, contactpersoonId: cp.contactpersoonID || cp.contactPersoonID,
          adressoort: cg.adressoort, straatnaam: cg.straatnaam,
          huisnummer: cg.huisnummer, huisletter: cg.huisletter,
          huisnummertoevoeging: cg.huisnummertoevoeging,
          aanduidingWoonadres: cg.aanduidingWoonadres,
          postcode: cg.postcode, plaatsnaam: cg.plaatsnaam, land: cg.land,
          telefoonnummer01: cg.telefoonnummer01, landnummer01: cg.landnummer01,
          telefoonnummer02: cg.telefoonnummer02, landnummer02: cg.landnummer02,
          emailadres: cg.emailadres,
          ingangsdatum: cg.ingangsdatum, einddatum: cg.einddatum,
          agbCode, notificatieId: null,
        });
        opgeslagen.contactgegevens++;
      }
    }

    // Contactgegevens van client zelf (BRA0004)
    for (const cg of (client.contactgegevens || [])) {
      await db.upsertBrContactgegevens({
        contactgegevensId: cg.clientContactgegevensID || cg.contactgegevensID,
        clientId: client.clientID, contactpersoonId: null,
        adressoort: cg.adressoort, straatnaam: cg.straatnaam,
        huisnummer: cg.huisnummer, huisletter: cg.huisletter,
        huisnummertoevoeging: cg.huisnummertoevoeging,
        aanduidingWoonadres: cg.aanduidingWoonadres,
        postcode: cg.postcode, plaatsnaam: cg.plaatsnaam, land: cg.land,
        telefoonnummer01: cg.telefoonnummer01, landnummer01: cg.landnummer01,
        telefoonnummer02: cg.telefoonnummer02, landnummer02: cg.landnummer02,
        emailadres: cg.emailadres,
        ingangsdatum: cg.ingangsdatum, einddatum: cg.einddatum,
        agbCode, notificatieId: null,
      });
      opgeslagen.contactgegevens++;
    }

    // Regiehouders (BRA0005)
    for (const rh of (bem.regiehouder || [])) {
      await db.upsertBrRegiehouder({
        regiehoulderId: rh.regiehouderID,
        bemiddelingId: bem.bemiddelingID,
        instelling: rh.instelling, regierol: rh.regierol,
        ingangsdatum: rh.ingangsdatum, einddatum: rh.einddatum,
        agbCode, notificatieId: null,
      });
      opgeslagen.regiehouders++;
    }

    logger.info('Dossier vernieuwd via BR', { zaClientId: req.params.id, opgeslagen });
    res.json({ success: true, data: { opgeslagen } });
  } catch (err) {
    logger.error('POST /vernieuw-dossier fout', { error: err.message, id: req.params.id });
    const status = err.message.includes('Niet geautoriseerd') ? 403 : 500;
    res.status(status).json({ success: false, error: err.message });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  VERNIEUW INDICATIE — IR via PEP → indicatie_cache                       ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// POST /api/clienten/:id/vernieuw-indicatie
router.post('/clienten/:id/vernieuw-indicatie', async (req, res) => {
  try {
    const agbCode = agb(req);
    const zaClient = await db.getZaClientById(req.params.id);
    if (!zaClient) return res.status(404).json({ success: false, error: 'Cliënt niet gevonden' });

    // Vind wlzIndicatieId via BR-cache bemiddeling.
    // ITEM-0037: aggregeer over alle br_cache_client-rijen (één per ZK-tenant)
    // en sorteer op verantwoordelijkheid_ingangsdatum DESC zodat bemiddelingen[0]
    // de nieuwste bemiddeling is — ook na ZK-overdracht. De wlzIndicatieId is
    // ZK-onafhankelijk (cliënt heeft één Wlz-indicatie), maar door expliciet de
    // nieuwste bemiddeling te kiezen blijft de route robuust als de ZK wisselt.
    const brClients = await db.getBrClientsByBsn(zaClient.bsn, agbCode);
    if (!brClients.length) {
      return res.status(422).json({ success: false, error: 'Client niet in BR-cache. Vernieuw eerst het dossier.' });
    }
    let bemiddelingen = [];
    const seenBemId = new Set();
    for (const brc of brClients) {
      const bems = await db.getBrBemiddelingenByClient(brc.client_id, agbCode);
      for (const bem of bems) {
        if (seenBemId.has(bem.bemiddeling_id)) continue;
        seenBemId.add(bem.bemiddeling_id);
        bemiddelingen.push(bem);
      }
    }
    if (!bemiddelingen.length) {
      return res.status(422).json({ success: false, error: 'Geen bemiddeling in cache — vernieuw eerst het dossier' });
    }
    bemiddelingen.sort((a, b) => {
      const da = a.verantwoordelijkheid_ingangsdatum || '';
      const db_ = b.verantwoordelijkheid_ingangsdatum || '';
      if (da === db_) return 0;
      return da < db_ ? 1 : -1;
    });

    const wlzIndicatieId = bemiddelingen[0].wlz_indicatie_id;
    if (!wlzIndicatieId) {
      return res.status(422).json({ success: false, error: 'Geen wlzIndicatieId in bemiddeling' });
    }

    // IRA0003: volledige indicatie via PEP
    const indicatie = await ir.wlzIndicatie(wlzIndicatieId, agbCode, req.trace?.traceId);
    if (!indicatie) {
      return res.status(404).json({ success: false, error: 'Indicatie niet gevonden in IR' });
    }

    // Opslaan als JSONB snapshot
    await db.upsertIndicatieCache(wlzIndicatieId, zaClient.bsn, indicatie, agbCode);

    logger.info('Indicatie vernieuwd via IR', { zaClientId: req.params.id, wlzIndicatieId });
    res.json({ success: true, data: { wlzIndicatieId, opgehaald: true } });
  } catch (err) {
    logger.error('POST /vernieuw-indicatie fout', { error: err.message, id: req.params.id });
    const status = err.message.includes('Niet geautoriseerd') || err.message.includes('IRA0003') ? 403 : 500;
    res.status(status).json({ success: false, error: err.message });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  INFORMATIEVE LEVERINGSSTATUS — LRA0005 via PEP → Leveringsregister     ║
// ║                                                                           ║
// ║  Cross-partij: haalt leveringsstatus op van andere aanbieder via PEP.    ║
// ║  NOOIT uit lokale DB — de andere aanbieder is bronhouder.               ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// POST /api/clienten/:id/informatieve-leveringsstatus
// Body: { bemiddelingspecificatieId, bronhouderAgb }
// Retourneert: leveringsstatus conform QLR-0001-ZA (leveringperiodes, uitstelperiodes, afstel)
router.post('/clienten/:id/informatieve-leveringsstatus', async (req, res) => {
  try {
    const agbCode = agb(req);
    const { bemiddelingspecificatieId, bronhouderAgb } = req.body;
    if (!bemiddelingspecificatieId || !bronhouderAgb) {
      return res.status(400).json({ success: false, error: 'bemiddelingspecificatieId en bronhouderAgb zijn verplicht' });
    }

    logger.info('Informatieve leveringsstatus ophalen via PEP → LR (QLR-0001-ZA)', {
      agbCode, bemiddelingspecificatieId, bronhouderAgb,
    });

    const levering = await lr.leveringBySpec(bemiddelingspecificatieId, agbCode, bronhouderAgb, req.trace?.traceId);

    if (!levering) {
      return res.json({ success: true, data: null, _bron: 'LR via PEP', _beschikbaar: true });
    }

    // Opslaan in lr_cache voor toekomstige cache-first weergave
    try {
      await db.saveLrCacheFromPep(levering, bemiddelingspecificatieId, agbCode);
      logger.info('LR-cache bijgewerkt na PEP-ophaling', { bemiddelingspecificatieId, leveringID: levering.leveringID });
    } catch (cacheErr) {
      logger.warn('LR-cache opslaan mislukt (niet-blokkerend)', { error: cacheErr.message });
    }

    res.json({ success: true, data: levering, _bron: 'LR via PEP', _beschikbaar: true });
  } catch (err) {
    logger.warn('Informatieve leveringsstatus ophalen mislukt (LR mogelijk niet bereikbaar)', {
      error: err.message, id: req.params.id,
    });
    res.json({ success: false, error: err.message, _bron: 'LR via PEP', _beschikbaar: false });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  VERZOEKEN VOOR MIJ — LRA0006 via PEP → Leveringsregister              ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// POST /api/verzoek-voor-mij
// Body: { verzoekAanbiederID, bronhouderAgb }
router.post('/verzoek-voor-mij', async (req, res) => {
  try {
    const agbCode = agb(req);
    const { verzoekAanbiederID, bronhouderAgb } = req.body;
    if (!verzoekAanbiederID || !bronhouderAgb) {
      return res.status(400).json({ success: false, error: 'verzoekAanbiederID en bronhouderAgb zijn verplicht' });
    }

    logger.info('Verzoek voor mij ophalen via PEP → LR (QLR-0002-ZA)', {
      agbCode, verzoekAanbiederID, bronhouderAgb,
    });

    const va = await lr.verzoekAanbiederById(verzoekAanbiederID, agbCode, bronhouderAgb, req.trace?.traceId);
    res.json({ success: true, data: va, _bron: 'LR via PEP' });
  } catch (err) {
    logger.warn('Verzoek voor mij ophalen mislukt', { error: err.message });
    res.json({ success: false, error: err.message, _bron: 'LR via PEP', _beschikbaar: false });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  REGIEHOUDER-INFO — voor Verzoek-wizard (LRB0051 + LRG0024)            ║
// ║                                                                           ║
// ║  Retourneert actieve regiehouders voor een client op een peildatum,      ║
// ║  inclusief regierol (COD1004). Frontend gebruikt dit om:                 ║
// ║    1. Verzoek-knop te tonen/verbergen (LRB0051)                         ║
// ║    2. Leveringsvorm-opties te beperken bij meerdere regiehouders (LRG0024)║
// ║    3. Regiehouder-vlag per VerzoekAanbieder te bepalen (LRI0005)        ║
// ║  Bron: br_cache_regiehouder (BR-cache, opgehaald via PEP)              ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// GET /api/clienten/:id/regiehouder-info?peildatum=YYYY-MM-DD
router.get('/clienten/:id/regiehouder-info', async (req, res) => {
  try {
    const agbCode = agb(req);
    const zaClient = await db.getZaClientById(req.params.id);
    if (!zaClient) return res.status(404).json({ success: false, error: 'Cliënt niet gevonden' });

    // ITEM-0037: aggregeer regiehouders over alle br_cache_client-rijen
    // (één per ZK-tenant). Anders missen we de regiehouder van het nieuwe
    // ZK direct na een dossieroverdracht — wat de LRB0051-check op
    // verzoek-indienen ten onrechte zou blokkeren.
    const brClients = await db.getBrClientsByBsn(zaClient.bsn, agbCode);
    if (!brClients.length) {
      return res.json({ success: true, data: { regiehouders: [], isRegiehouder: false, toegestaanLeveringsvormen: [] } });
    }

    const peildatum = req.query.peildatum || new Date().toISOString().substring(0, 10);
    const regiehouders = [];
    const seenRhId = new Set();
    for (const brc of brClients) {
      const rhs = await db.getActieveRegiehouders(agbCode, brc.client_id, peildatum);
      for (const rh of rhs) {
        if (seenRhId.has(rh.regiehouder_id)) continue;
        seenRhId.add(rh.regiehouder_id);
        regiehouders.push(rh);
      }
    }

    // LRB0051: is de ingelogde instelling regiehouder?
    const eigenRegiehouders = regiehouders.filter(r => r.instelling === agbCode);
    const isRegie = eigenRegiehouders.length > 0;

    // LRG0024: welke leveringsvormen zijn toegestaan?
    // Als er maar 1 actieve regiehouder is → alle leveringsvormen
    // Als er meerdere actieve regiehouders zijn → leveringsvorm moet passen bij regierol
    // COD1004: 1=Coördinator zorg thuis→leveringsvorm 7(MPT)
    //          2=Dossierhouder→leveringsvorm 4(Verblijf), 5(VPT), 8(DTV)
    let toegestaanLeveringsvormen = [];
    if (isRegie) {
      if (regiehouders.length === 1) {
        // Eén regiehouder → elke leveringsvorm toegestaan (excl. PGB/VKB per LRG0027)
        toegestaanLeveringsvormen = ['4', '5', '7', '8'];
      } else {
        // Meerdere regiehouders → beperkt per regierol
        for (const rh of eigenRegiehouders) {
          if (rh.regierol === '1') toegestaanLeveringsvormen.push('7');         // Coördinator zorg thuis → MPT
          if (rh.regierol === '2') toegestaanLeveringsvormen.push('4', '5', '8'); // Dossierhouder → Verblijf/VPT/DTV
        }
        toegestaanLeveringsvormen = [...new Set(toegestaanLeveringsvormen)];
      }
    }

    res.json({
      success: true,
      data: {
        regiehouders,
        eigenRegiehouders,
        isRegiehouder: isRegie,
        meerdereRegiehouders: regiehouders.length > 1,
        toegestaanLeveringsvormen,
        peildatum,
      },
    });
  } catch (err) {
    logger.error('GET /regiehouder-info fout', { error: err.message, id: req.params.id });
    res.status(500).json({ success: false, error: err.message });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  LR-FORMULIER ENDPOINTS (ZA-bronhouder, laag 4)                          ║
// ║                                                                           ║
// ║  Alle writes gaan naar za_* tabellen (lokaal-eerst).                     ║
// ║  sync_status start op WACHT_OP_SYNC.                                     ║
// ║  Sync naar centraal LR gebeurt later via sync-worker (toekomstig).       ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// POST /api/clienten/:id/leveringperiode
// Body: { zaLeveringId, ingangsdatum, sleuteldatum?, einddatum?, beeindigingReden?, aanbiederBestemming? }
router.post('/clienten/:id/leveringperiode', async (req, res) => {
  try {
    const agbCode = agb(req);
    const d = req.body;
    if (!d.zaLeveringId || !d.ingangsdatum) {
      return res.status(400).json({ success: false, error: 'zaLeveringId en ingangsdatum zijn verplicht' });
    }
    const row = await db.createZaLeveringperiode({ ...d, agbCode });
    res.json({ success: true, data: row });
  } catch (err) {
    logger.error('POST leveringperiode fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/clienten/:id/leveringperiode/:lpid — beëindig/wijzig leveringperiode
// Body: { einddatum?, beeindigingReden?, aanbiederBestemming? }
router.put('/clienten/:id/leveringperiode/:lpid', async (req, res) => {
  try {
    const row = await db.updateZaLeveringperiode(req.params.lpid, req.body);
    if (!row) return res.status(404).json({ success: false, error: 'Leveringperiode niet gevonden' });
    res.json({ success: true, data: row });
  } catch (err) {
    logger.error('PUT leveringperiode fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/clienten/:id/uitstelperiode/:upid — beëindig uitstelperiode
// Body: { einddatum }
router.put('/clienten/:id/uitstelperiode/:upid', async (req, res) => {
  try {
    const row = await db.updateZaUitstelperiode(req.params.upid, req.body);
    if (!row) return res.status(404).json({ success: false, error: 'Uitstelperiode niet gevonden' });
    res.json({ success: true, data: row });
  } catch (err) {
    logger.error('PUT uitstelperiode fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/clienten/:id/behandelingperiode
// Body: { zaLeveringperiodeId, ingangsdatum, einddatum? }
router.post('/clienten/:id/behandelingperiode', async (req, res) => {
  try {
    const agbCode = agb(req);
    const d = req.body;
    if (!d.zaLeveringperiodeId || !d.ingangsdatum) {
      return res.status(400).json({ success: false, error: 'zaLeveringperiodeId en ingangsdatum zijn verplicht' });
    }
    const row = await db.createZaBehandelingperiode({ ...d, agbCode });
    res.json({ success: true, data: row });
  } catch (err) {
    logger.error('POST behandelingperiode fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/clienten/:id/uitstelperiode
// Body: { zaLeveringId, ingangsdatum, reden, leveringsstatus, leveringsstatusClassificatie, einddatum? }
// Validatie: LRI0003 leveringsstatus/classificatie matrix
router.post('/clienten/:id/uitstelperiode', async (req, res) => {
  try {
    const agbCode = agb(req);
    const d = req.body;
    if (!d.zaLeveringId || !d.ingangsdatum || !d.reden || !d.leveringsstatus || !d.leveringsstatusClassificatie) {
      return res.status(400).json({
        success: false,
        error: 'zaLeveringId, ingangsdatum, reden, leveringsstatus en leveringsstatusClassificatie zijn verplicht',
      });
    }
    const row = await db.createZaUitstelperiode({ ...d, agbCode });
    res.json({ success: true, data: row });
  } catch (err) {
    logger.error('POST uitstelperiode fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/clienten/:id/afstel
// Body: { zaLeveringId, afsteldatum, reden, aanbiederBestemming? }
router.post('/clienten/:id/afstel', async (req, res) => {
  try {
    const agbCode = agb(req);
    const d = req.body;
    if (!d.zaLeveringId || !d.afsteldatum || !d.reden) {
      return res.status(400).json({ success: false, error: 'zaLeveringId, afsteldatum en reden zijn verplicht' });
    }
    const row = await db.createZaAfstel({ ...d, agbCode });
    res.json({ success: true, data: row });
  } catch (err) {
    logger.error('POST afstel fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/clienten/:id/verzoek
// Body: { zaLeveringId, verzoekdatum, product, toewijzingSoort, leveringsvorm, volume?, eenheid?,
//          frequentie?, doelmatig?, toeslagreden?, verantwoord?,
//          verzoekaanbieders: [{ aanbieder, toewijzingIngangsdatum, toewijzingEinddatum?,
//                                toewijzingPercentage, opname?, regiehouder }] }
//
// Server-side validatie (defense in depth — frontend valideert ook):
//   LRB0051: alleen regiehouder mag verzoek indienen
//   LRG0025: verzoekdatum ≤ vandaag
//   LRG0026: toewijzingSoort ≠ '5' (Administratief)
//   LRG0027: leveringsvorm ≠ '2' (PGB) en ≠ '9' (VKB)
//   LRG0030-0037: conditionele velden op basis van leveringsvorm
//   LRG0040: toewijzingEinddatum ≥ toewijzingIngangsdatum
//   LRG0041: toewijzingPercentage in hele procenten
//   LRG0042: opname verplicht bij Verblijf/DTV
//   LRB0056: verzoek mag niet gewijzigd worden (geen edit endpoint)
router.post('/clienten/:id/verzoek', async (req, res) => {
  try {
    const agbCode = agb(req);
    const d = req.body;
    const fouten = [];

    // ── Required fields ──
    if (!d.zaLeveringId)    fouten.push('zaLeveringId is verplicht');
    if (!d.verzoekdatum)    fouten.push('verzoekdatum is verplicht');
    if (!d.product)         fouten.push('product is verplicht');
    if (!d.toewijzingSoort) fouten.push('toewijzingSoort is verplicht');
    if (!d.leveringsvorm)   fouten.push('leveringsvorm is verplicht');
    if (!d.verzoekaanbieders || !d.verzoekaanbieders.length) {
      fouten.push('Minimaal één verzoekaanbieder is verplicht');
    }
    if (fouten.length) return res.status(400).json({ success: false, error: fouten.join('; ') });

    // ── LRG0025: verzoekdatum ≤ vandaag ──
    const vandaag = new Date().toISOString().substring(0, 10);
    if (d.verzoekdatum > vandaag) fouten.push('LRG0025: Verzoekdatum mag niet in de toekomst liggen');

    // ── LRG0026: toewijzingSoort ≠ '5' ──
    if (d.toewijzingSoort === '5') fouten.push('LRG0026: ToewijzingSoort mag niet Administratief (5) zijn');

    // ── LRG0027: leveringsvorm ≠ '2' en ≠ '9' ──
    if (d.leveringsvorm === '2' || d.leveringsvorm === '9') {
      fouten.push('LRG0027: Leveringsvorm mag niet PGB (2) of VKB (9) zijn');
    }

    // ── LRG0032/0030/0033: conditionele velden ──
    const lv = d.leveringsvorm;
    if (lv === '8') {
      if (!d.eenheid)    fouten.push('LRG0032: Eenheid is verplicht bij DTV');
      if (!d.doelmatig)  fouten.push('LRG0035: Doelmatig is verplicht bij DTV');
      if (!d.verantwoord) fouten.push('LRG0037: Verantwoord is verplicht bij DTV');
    } else if (lv === '7') {
      if (d.eenheid) fouten.push('LRG0032: Eenheid moet leeg zijn bij MPT');
      if (!d.doelmatig) fouten.push('LRG0035: Doelmatig is verplicht bij MPT');
      if (!d.verantwoord) fouten.push('LRG0037: Verantwoord is verplicht bij MPT');
    } else {
      if (d.eenheid) fouten.push('LRG0032: Eenheid moet leeg zijn bij deze leveringsvorm');
      if (d.doelmatig) fouten.push('LRG0035: Doelmatig moet leeg zijn bij deze leveringsvorm');
      if (d.verantwoord) fouten.push('LRG0037: Verantwoord moet leeg zijn bij deze leveringsvorm');
    }

    if (d.eenheid) {
      if (!d.volume) fouten.push('LRG0030: Volume is verplicht als eenheid gevuld is');
      if (!d.frequentie) fouten.push('LRG0033: Frequentie is verplicht als eenheid gevuld is');
      if (d.eenheid === '14') {
        if (d.volume && !['3.5', '4.0', '4.5'].includes(String(d.volume))) {
          fouten.push('LRG0031: Volume moet 3.5, 4.0 of 4.5 zijn bij eenheid Etmaal');
        }
        if (d.frequentie && d.frequentie !== 'P1W') {
          fouten.push('LRG0034: Frequentie moet P1W zijn bij eenheid Etmaal');
        }
      }
    } else {
      if (d.volume) fouten.push('LRG0030: Volume moet leeg zijn als eenheid leeg is');
      if (d.frequentie) fouten.push('LRG0033: Frequentie moet leeg zijn als eenheid leeg is');
    }

    // ── LRG0036: toeslagreden ──
    if (d.doelmatig === '2' && !d.toeslagreden) {
      fouten.push('LRG0036: Toeslagreden is verplicht als doelmatig = Nee');
    }
    if (d.doelmatig !== '2' && d.toeslagreden) {
      fouten.push('LRG0036: Toeslagreden moet leeg zijn als doelmatig ≠ Nee');
    }

    // ── VerzoekAanbieder validaties ──
    if (d.verzoekaanbieders) {
      d.verzoekaanbieders.forEach((va, i) => {
        const prefix = `VA${i + 1}`;
        if (!va.aanbieder || !/^\d{8}$/.test(va.aanbieder)) fouten.push(`${prefix}: AGB-code moet 8 cijfers zijn`);
        if (!va.toewijzingIngangsdatum) fouten.push(`${prefix}: toewijzingIngangsdatum is verplicht`);
        if (va.toewijzingEinddatum && va.toewijzingIngangsdatum && va.toewijzingEinddatum < va.toewijzingIngangsdatum) {
          fouten.push(`${prefix} LRG0040: toewijzingEinddatum moet ≥ toewijzingIngangsdatum zijn`);
        }
        if (va.toewijzingPercentage == null) fouten.push(`${prefix}: toewijzingPercentage is verplicht`);
        if (va.toewijzingPercentage != null && va.toewijzingPercentage % 100 !== 0) {
          fouten.push(`${prefix} LRG0041: toewijzingPercentage moet in hele procenten (x100) zijn`);
        }
        if (!va.regiehouder) fouten.push(`${prefix}: regiehouder (ja/nee) is verplicht`);
        // LRG0042: opname verplicht bij Verblijf/DTV
        if ((lv === '4' || lv === '8') && !va.opname) {
          fouten.push(`${prefix} LRG0042: Opname is verplicht bij Verblijf/DTV`);
        }
        if (lv !== '4' && lv !== '8' && va.opname) {
          fouten.push(`${prefix} LRG0042: Opname moet leeg zijn bij deze leveringsvorm`);
        }
      });
    }

    if (fouten.length) return res.status(400).json({ success: false, error: fouten.join('; '), fouten });

    // ── LRB0051: regiehouder check (server-side) ──
    // ITEM-0037: aggregeer regiehouders over alle br_cache_client-rijen
    // (één per ZK-tenant). Bij dossieroverdracht zit de regiehouder van het
    // nieuwe ZK op de nieuwe client_id; zonder aggregatie zou LRB0051 een
    // legitiem verzoek blokkeren.
    const zaClient = await db.getZaClientById(req.params.id);
    if (zaClient) {
      const brClients = await db.getBrClientsByBsn(zaClient.bsn, agbCode);
      if (brClients.length) {
        const eigenRh = [];
        const seenRhId = new Set();
        for (const brc of brClients) {
          const rhs = await db.getActieveRegiehouders(agbCode, brc.client_id, d.verzoekdatum);
          for (const rh of rhs) {
            if (seenRhId.has(rh.regiehouder_id)) continue;
            seenRhId.add(rh.regiehouder_id);
            eigenRh.push(rh);
          }
        }
        const isRegie = eigenRh.some(r => r.instelling === agbCode);
        if (!isRegie) {
          return res.status(403).json({ success: false, error: 'LRB0051: Alleen een regiehouder mag een verzoek indienen' });
        }
      }
    }

    // 1. Verzoek aanmaken
    const verzoek = await db.createZaVerzoek({ ...d, agbCode });

    // 2. Verzoekaanbieders aanmaken
    const aanbieders = [];
    for (const va of d.verzoekaanbieders) {
      const row = await db.createZaVerzoekaanbieder({
        zaVerzoekId: verzoek.za_verzoek_id,
        aanbieder: va.aanbieder,
        toewijzingIngangsdatum: va.toewijzingIngangsdatum,
        toewijzingEinddatum: va.toewijzingEinddatum,
        toewijzingPercentage: va.toewijzingPercentage,
        opname: va.opname,
        regiehouder: va.regiehouder,
        agbCode,
      });
      aanbieders.push(row);
    }

    logger.info('Verzoek aangemaakt', {
      zaVerzoekId: verzoek.za_verzoek_id, aantalAanbieders: aanbieders.length,
    });
    res.json({ success: true, data: { verzoek, verzoekaanbieders: aanbieders } });
  } catch (err) {
    logger.error('POST verzoek fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  VERZOEKEN VOOR MIJ — overzicht (stap 6)                                 ║
// ║                                                                           ║
// ║  Combineert twee bronnen:                                                ║
// ║  1. lr_cache_verzoekaanbieder (al opgehaald via PEP/notificatie-worker) ║
// ║  2. Ontvangen notificaties NIEUW_VERZOEKAANBIEDER_AANBIEDER             ║
// ║  Cross-partij: detail altijd via PEP (POST /verzoek-voor-mij)           ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// GET /api/verzoeken-voor-mij — alle verzoeken waar deze instelling als VerzoekAanbieder voorkomt
router.get('/verzoeken-voor-mij', async (req, res) => {
  try {
    const agbCode = agb(req);
    const [cached, notificaties] = await Promise.all([
      db.getLrCacheVerzoekenVoorMij(agbCode),
      db.getVerzoekVoorMijNotificaties(agbCode),
    ]);

    // Notificaties die nog niet in cache staan (op basis van referentie_id = verzoekAanbiederID)
    const cachedIds = new Set(cached.map(c => c.verzoekaanbieder_id));
    const onverwerkt = notificaties
      .filter(n => !cachedIds.has(n.referentie_id))
      .map(n => ({
        _bron: 'notificatie',
        notificatie_id: n.notificatie_id,
        verzoekAanbiederID: n.referentie_id,
        event_type: n.event_type,
        ontvangen_op: n.ontvangen_op,
        status: n.status,
        payload: n.payload,
      }));

    res.json({
      success: true,
      data: {
        cached: cached.map(c => ({ ...c, _bron: 'lr_cache' })),
        onverwerkt,
        totaal: cached.length + onverwerkt.length,
      },
    });
  } catch (err) {
    logger.error('GET /verzoeken-voor-mij fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/verzoeken-nieuwe-clienten — verzoeken voor BSNs zonder eigen za_client
// Toont openstaande LR-verzoekaanbieder records waarvoor nog geen cliëntdossier
// bestaat. Detail blijft via PEP/lr_cache; geen acceptatie-actie hier — die
// volgt later via een BR-spec → registreer-flow.
router.get('/verzoeken-nieuwe-clienten', async (req, res) => {
  try {
    const agbCode = agb(req);
    const cached = await db.getLrCacheVerzoekenNieuweClienten(agbCode);
    res.json({ success: true, count: cached.length, data: cached });
  } catch (err) {
    logger.error('GET /verzoeken-nieuwe-clienten fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/verzoek-voor-mij-locatie/:vaId — bepaalt route vanuit notificatie
// Retourneert za_client_id (indien BSN al bekend) zodat de UI kan kiezen
// tussen cliëntdossier-pad of portaal-niveau lijst.
router.get('/verzoek-voor-mij-locatie/:vaId', async (req, res) => {
  try {
    const agbCode = agb(req);
    const row = await db.getVerzoekVoorMijLocatie(agbCode, req.params.vaId);
    if (!row) return res.json({ success: false, error: 'VerzoekAanbieder niet gevonden in lr_cache' });
    res.json({
      success: true,
      data: { vaId: row.verzoekaanbieder_id, bsn: row.bsn, zaClientId: row.za_client_id || null },
    });
  } catch (err) {
    logger.error('GET /verzoek-voor-mij-locatie fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  SYNCHRONISATIE                                                           ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// GET /api/sync/queue — records die nog gesynchroniseerd moeten worden (vier-ogen review)
router.get('/sync/queue', async (req, res) => {
  try {
    const rows = await db.getSyncQueue(agb(req));
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    logger.error('GET /sync/queue fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/sync/stats — sync statistieken per entiteittype (stap 7)
router.get('/sync/stats', async (req, res) => {
  try {
    const stats = await db.getSyncQueueStats(agb(req));
    res.json({ success: true, data: stats });
  } catch (err) {
    logger.error('GET /sync/stats fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/sync/retry — reset een SYNC_FOUT record naar WACHT_OP_SYNC (stap 7)
// Body: { tabel, pkKolom, id }
router.post('/sync/retry', async (req, res) => {
  try {
    const { tabel, pkKolom, id } = req.body;
    if (!tabel || !pkKolom || !id) {
      return res.status(400).json({ success: false, error: 'tabel, pkKolom en id zijn verplicht' });
    }
    await db.resetSyncRecord(tabel, pkKolom, id);
    logger.info('Sync retry', { tabel, pkKolom, id });
    res.json({ success: true });
  } catch (err) {
    logger.error('POST /sync/retry fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  NOTIFICATIES (portal UI endpoints)                                       ║
// ║  POST /api/notificaties staat in routes/notificaties.js                   ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// GET /api/notificaties/ontvangen
router.get('/notificaties/ontvangen', async (req, res) => {
  try {
    const rows = await db.getNotificaties({ agbCode: agb(req), limit: 200 });
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/notificaties/verzonden
router.get('/notificaties/verzonden', async (req, res) => {
  try {
    const rows = await db.getVerzondenNotificaties({ agbCode: agb(req), limit: 200 });
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  INDICATIE (directe raadpleging via PEP — IRA0003)                        ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

router.get('/indicaties/:id', async (req, res) => {
  try {
    const agbCode = agb(req);

    // Eerst lokale cache proberen
    const cached = await db.getIndicatieCache(req.params.id, agbCode);
    if (cached) {
      return res.json({ success: true, data: cached.snapshot, _uitCache: true });
    }

    // Niet in cache: ophalen via PEP
    const indicatie = await ir.wlzIndicatie(req.params.id, agbCode, req.trace?.traceId);
    if (!indicatie) return res.status(404).json({ success: false, error: 'Niet gevonden' });

    // Cache bijwerken
    await db.upsertIndicatieCache(req.params.id, indicatie.bsn || indicatie.client?.bsn, indicatie, agbCode);

    res.json({ success: true, data: indicatie });
  } catch (err) {
    const status = err.message.includes('Niet geautoriseerd') || err.message.includes('IRA0003') ? 403 : 500;
    res.status(status).json({ success: false, error: err.message });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  DEVELOPER ENDPOINTS                                                      ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// GET /api/developer/token — haal actueel token op
router.get('/developer/token', async (req, res) => {
  try {
    const agbCode = req.query.agb || req.headers['x-agb-code'];
    const token = agbCode ? await getTokenVoorAgb(agbCode) : await getToken();
    res.json({ success: true, token, agbCode: agbCode || null });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/developer/decode — decodeer een JWT
router.post('/developer/decode', async (req, res) => {
  try {
    const fetchClient = require('../fetch-client');
    const NID_URL = process.env.NID_AUTH_URL || 'http://auth-server:4002';
    const r = await fetchClient.post(`${NID_URL}/introspect`, { token: req.body.token },
      { headers: { 'Content-Type': 'application/json' }, timeout: 5000 });
    res.json({ success: true, data: r.data });
  } catch (err) {
    res.status(502).json({ success: false, error: err.message });
  }
});

// POST /api/developer/reset — leeg alle lokale ZA tabellen (alleen dev/test)
router.post('/developer/reset', async (req, res) => {
  try {
    const pool = require('../db/index');
    // Volgorde: eerst child-tabellen, dan parents (CASCADE lost meeste op maar expliciete volgorde is veiliger)
    await pool.query(`
      TRUNCATE TABLE
        za_verzoekaanbieder,
        za_verzoek,
        za_afstel,
        za_uitstelperiode,
        za_behandelingperiode,
        za_leveringperiode,
        za_levering,
        za_client,
        lr_cache_verzoekaanbieder,
        lr_cache_verzoek,
        lr_cache_afstel,
        lr_cache_uitstelperiode,
        lr_cache_behandelingperiode,
        lr_cache_leveringperiode,
        lr_cache_levering,
        lr_cache_client,
        indicatie_cache,
        br_cache_regiehouder,
        br_cache_contactgegevens,
        br_cache_contactpersoon,
        br_cache_bemiddelingspecificatie,
        br_cache_bemiddeling,
        br_cache_client,
        verzonden_notificatie,
        ontvangen_notificatie
      RESTART IDENTITY CASCADE
    `);

    // Ook het centrale Leveringsregister leegmaken (ZA is bronhouder LR)
    let lrBericht = '';
    try {
      const { Pool } = require('pg');
      const lrPool = new Pool({
        host:     process.env.DB_LR_HOST     || 'db-leveringsregister',
        port:     parseInt(process.env.DB_LR_PORT || '5432'),
        database: process.env.DB_LR_NAME     || 'db_leveringsregister',
        user:     process.env.DB_LR_USER     || 'lr_user',
        password: process.env.DB_LR_PASSWORD || 'lr_secret',
        max: 1,
        connectionTimeoutMillis: 3000,
      });
      await lrPool.query(`
        TRUNCATE TABLE
          verzoekaanbieder,
          verzoek,
          afstel,
          uitstelperiode,
          behandelingperiode,
          leveringperiode,
          levering,
          client,
          notificaties_log
        RESTART IDENTITY CASCADE
      `);
      await lrPool.end();
      lrBericht = ' + Leveringsregister leeggemaakt';
    } catch (lrErr) {
      lrBericht = ` (LR reset mislukt: ${lrErr.message})`;
    }

    res.json({ success: true, bericht: `ZA database leeggemaakt — alle 25 tabellen getruncated (za_instellingen bewaard)${lrBericht}` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});


// ╔═══════════════════════════════════════════════════════════════════════════╗
// ║  CODELIJSTEN — runtime ingelezen uit de vault                             ║
// ║  Bron: iwlz-specs/<productset>/codelijsten/CODnnn.md                      ║
// ║  Loader: shared/codelijsten-loader.js                                     ║
// ╚═══════════════════════════════════════════════════════════════════════════╝

// GET /api/codelijsten — alle codelijsten, of één specifieke met ?id=COD163;
// ?productset=<naam> voor de lijsten van één register (zonder: LR, BR, IR)
router.get('/codelijsten', (req, res) => {
  try {
    const ps = req.query.productset;
    if (ps && !codelijsten.productsets().includes(ps)) {
      return res.status(400).json({ success: false, error: `Onbekende productset ${ps}; kies uit ${codelijsten.productsets().join(', ')}` });
    }
    if (req.query.id) {
      const list = codelijsten.get(req.query.id, ps);
      if (!list) return res.status(404).json({ success: false, error: `Codelijst ${req.query.id} niet gevonden` });
      return res.json({ success: true, data: list, meta: codelijsten.meta(req.query.id, ps) });
    }
    const all = codelijsten.all(ps);
    const meta = Object.fromEntries(Object.keys(all).map(k => [k, codelijsten.meta(k, ps)]));
    res.json({ success: true, data: all, meta });
  } catch (err) {
    logger.error('GET /codelijsten fout', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});


module.exports = router;
