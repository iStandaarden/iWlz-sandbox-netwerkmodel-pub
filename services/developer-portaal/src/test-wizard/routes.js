// routes.js — Express routes voor de Test Wizard API
'use strict';

const express = require('express');
const path    = require('path');
const fs      = require('fs');
const fetchClient   = require('../fetch-client');

const { runScenario }   = require('./runner');
const { createReporter } = require('./reporter');
const { generateTokenInternal } = require('../token-helper');

const SCENARIOS_DIR = path.join(__dirname, 'scenarios');

// ID-sanitatie: alleen letters, cijfers, underscore, streepje
const VALID_ID = /^[A-Za-z0-9_-]+$/;

// ── Scenario's laden ─────────────────────────────────────────────────────────
// Dynamisch: leest alle *.json bestanden uit scenarios/ (behalve _catalog.json)
function loadScenarioList() {
  const files = fs.readdirSync(SCENARIOS_DIR).filter(f =>
    f.endsWith('.json') && !f.startsWith('_')
  );
  return files.map(f => {
    const data = JSON.parse(fs.readFileSync(path.join(SCENARIOS_DIR, f), 'utf8'));
    return {
      id: data.id,
      title: data.title,
      category: data.category,
      description: data.description,
      role: data.role,
      actor_id: data.actor_id,
    };
  });
}

function loadScenario(id) {
  const filePath = path.join(SCENARIOS_DIR, `${id}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

// ── Factory: retourneert { scenarioRouter, reportRouter } ────────────────────
module.exports = function createTestWizardRoutes(config) {
  const {
    PEP_URL, ADRESBOEK_URL,
    BR_URL, IR_URL, LR_URL,
    BR_INTERNAL_SECRET, IR_INTERNAL_SECRET, LR_INTERNAL_SECRET,
  } = config;

  const reporter = createReporter();

  // Testdata ophalen (zelfde logica als /api/intern/testgevallen)
  async function fetchTestdata() {
    const brHeaders = { 'X-Internal-Secret': BR_INTERNAL_SECRET, 'Content-Type': 'application/json' };
    const irHeaders = { 'X-Internal-Secret': IR_INTERNAL_SECRET, 'Content-Type': 'application/json' };
    const lrHeaders = { 'X-Internal-Secret': LR_INTERNAL_SECRET, 'Content-Type': 'application/json' };

    const [brResp, irResp, regiehouderResp,
           lrResp, lrLpResp, lrUpResp, lrAfResp, lrVzResp, lrVaResp] = await Promise.all([
      fetchClient.post(`${BR_URL}/internal/graphql`, {
        query: `{ testgevallen {
          uzovi agbCode bemiddelingspecificatieID
          toewijzingIngangsdatum toewijzingEinddatum
          vaststellingMoment uitvoerendZorgkantoor
          wlzIndicatieID bsn
        } }`,
      }, { headers: brHeaders }),
      fetchClient.post(`${IR_URL}/internal/graphql`, {
        query: `{ testgevallen {
          wlzIndicatieID ingangsdatum einddatum
          besluitnummer afgiftedatum uzovi bsn
        } }`,
      }, { headers: irHeaders }),
      fetchClient.post(`${BR_URL}/internal/graphql`, {
        query: `{ regiehouderTestgevallen {
          regiehouderID agbCode uzovi wlzIndicatieID
          ingangsdatum einddatum regierol
        } }`,
      }, { headers: brHeaders }),
      // LR testgevallen
      fetchClient.post(`${LR_URL}/internal/graphql`, {
        query: `{ testgevallen {
          leveringID bemiddelingspecificatieID agbCode
          verantwoordelijkZorgkantoor uitvoerendZorgkantoor bsn
        } }`,
      }, { headers: lrHeaders }),
      fetchClient.post(`${LR_URL}/internal/graphql`, {
        query: `{ leveringperiodeTestgevallen {
          leveringperiodeID leveringID bemiddelingspecificatieID
          ingangsdatum einddatum agbCode
          verantwoordelijkZorgkantoor uitvoerendZorgkantoor bsn
        } }`,
      }, { headers: lrHeaders }),
      fetchClient.post(`${LR_URL}/internal/graphql`, {
        query: `{ uitstelperiodeTestgevallen {
          uitstelperiodeID leveringID bemiddelingspecificatieID
          ingangsdatum reden leveringsstatus agbCode
          verantwoordelijkZorgkantoor uitvoerendZorgkantoor bsn
        } }`,
      }, { headers: lrHeaders }),
      fetchClient.post(`${LR_URL}/internal/graphql`, {
        query: `{ afstelTestgevallen {
          afstelID leveringID bemiddelingspecificatieID
          afsteldatum reden agbCode
          verantwoordelijkZorgkantoor uitvoerendZorgkantoor bsn
        } }`,
      }, { headers: lrHeaders }),
      fetchClient.post(`${LR_URL}/internal/graphql`, {
        query: `{ verzoekTestgevallen {
          verzoekID leveringID bemiddelingspecificatieID
          verzoekdatum product leveringsvorm agbCode
          verantwoordelijkZorgkantoor bsn
        } }`,
      }, { headers: lrHeaders }),
      fetchClient.post(`${LR_URL}/internal/graphql`, {
        query: `{ verzoekAanbiederTestgevallen {
          verzoekAanbiederID verzoekID aanbieder
          leveringID bemiddelingspecificatieID
          toewijzingIngangsdatum regiehouder agbCode bsn
        } }`,
      }, { headers: lrHeaders }),
    ]);

    return {
      br: brResp.data?.data?.testgevallen || [],
      ir: irResp.data?.data?.testgevallen || [],
      regiehouder: regiehouderResp.data?.data?.regiehouderTestgevallen || [],
      lr: lrResp.data?.data?.testgevallen || [],
      lrLeveringperiode: lrLpResp.data?.data?.leveringperiodeTestgevallen || [],
      lrUitstelperiode: lrUpResp.data?.data?.uitstelperiodeTestgevallen || [],
      lrAfstel: lrAfResp.data?.data?.afstelTestgevallen || [],
      lrVerzoek: lrVzResp.data?.data?.verzoekTestgevallen || [],
      lrVerzoekAanbieder: lrVaResp.data?.data?.verzoekAanbiederTestgevallen || [],
    };
  }

  // Token genereren voor een scenario
  async function generateToken(params, traceId) {
    return generateTokenInternal(params, { adresboekUrl: ADRESBOEK_URL, traceId });
  }

  // Context voor de runner
  function buildContext() {
    return { pepUrl: PEP_URL, generateToken, fetchTestdata };
  }

  // ── Scenario Router ──────────────────────────────────────────────────────
  const scenarioRouter = express.Router();

  // GET / — lijst van alle scenario's
  scenarioRouter.get('/', (req, res) => {
    try {
      let scenarios = loadScenarioList();

      // Optionele filter op rol
      if (req.query.role) {
        const role = req.query.role.toLowerCase();
        scenarios = scenarios.filter(s => s.role.toLowerCase() === role);
      }

      res.json({ scenarios, total: scenarios.length });
    } catch (err) {
      res.status(500).json({ error: `Scenario's laden mislukt: ${err.message}` });
    }
  });

  // GET /:id — detail van één scenario
  scenarioRouter.get('/:id', (req, res) => {
    const { id } = req.params;
    if (!VALID_ID.test(id)) {
      return res.status(400).json({ error: `Ongeldig scenario-ID: '${id}'` });
    }

    const scenario = loadScenario(id);
    if (!scenario) {
      return res.status(404).json({ error: `Scenario '${id}' niet gevonden` });
    }

    res.json(scenario);
  });

  // POST /:id/run — scenario uitvoeren en valideren
  scenarioRouter.post('/:id/run', async (req, res) => {
    const { id } = req.params;
    if (!VALID_ID.test(id)) {
      return res.status(400).json({ error: `Ongeldig scenario-ID: '${id}'` });
    }

    const scenario = loadScenario(id);
    if (!scenario) {
      return res.status(404).json({ error: `Scenario '${id}' niet gevonden` });
    }

    try {
      const overrides = {};
      if (req.body && req.body.query)     overrides.query = req.body.query;
      if (req.body && req.body.variables) overrides.variables = req.body.variables;

      const result = await runScenario(scenario, buildContext(), overrides);
      reporter.record(result);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: `Scenario uitvoeren mislukt: ${err.message}` });
    }
  });

  // ── Report Router ────────────────────────────────────────────────────────
  const reportRouter = express.Router();

  // GET / — geaggregeerd testrapport
  reportRouter.get('/', (req, res) => {
    try {
      const totalScenarios = loadScenarioList().length;
      res.json(reporter.getReport(totalScenarios));
    } catch (err) {
      res.status(500).json({ error: `Rapport genereren mislukt: ${err.message}` });
    }
  });

  // DELETE / — reset resultaten
  reportRouter.delete('/', (req, res) => {
    reporter.clear();
    res.json({ success: true, message: 'Testresultaten gewist' });
  });

  // ── Testdata Router ──────────────────────────────────────────────────────
  const testdataRouter = express.Router();

  // GET / — testdata ophalen (voor pre-resolutie van template-variabelen)
  testdataRouter.get('/', async (req, res) => {
    try {
      const testdata = await fetchTestdata();
      res.json(testdata);
    } catch (err) {
      res.status(500).json({ error: `Testdata ophalen mislukt: ${err.message}` });
    }
  });

  return { scenarioRouter, reportRouter, testdataRouter };
};
