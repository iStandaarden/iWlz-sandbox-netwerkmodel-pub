#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════
// cli.js — CLI-runner voor de flow-test-engine (ITEM-0073 AC-17)
// ───────────────────────────────────────────────────────────────────
// Gebruik:
//   node services/developer-portaal/src/flow-test-engine/cli.js
//   node .../cli.js --flow FLOW-ZA-01
//   node .../cli.js --mode gefaked
//   node .../cli.js --lr-aan
//
// Exit-codes (AC-17):
//   0  alles pass of overgeslagen
//   1  minstens één fail
//   2  fatale fout
//
// Env-vars (override via CLI mogelijk):
//   FTE_LR_AAN=true             LR-schakelaar aan
//   DEV_PORTAL_URL=...          URL van dit developer-portaal
//   PEP_URL=...                 URL van PEP (default: http://pep:4004)
//   ADRESBOEK_URL=...           URL van adresboek (default: http://adresboek:4000)
//   NID_AUTH_URL=...            URL van auth-server (default: http://auth-server:4002)
// ═══════════════════════════════════════════════════════════════════

'use strict';

const { runAll } = require('./runner');
const { bouwRapport, bepaalExitCode, formatteerTekst } = require('./reporter');
const flowsIndex = require('./flows');

function parseArgs(argv) {
  const opts = {
    mode: 'echt',
    filter: {},
    lrAan: undefined,
    verbose: false,
    // Default: run via het HTTP-endpoint van developer-portaal. Reden:
    // de notificatie-ontvanger-state (ITEM-0073 AC-6) leeft in het
    // proces van de HTTP-server. Als de CLI in-process draait, komen
    // notificaties bij een andere Map-instantie terecht dan de CLI polt.
    // Met --in-process forceer je in-process draaien (bruikbaar voor
    // pure gefaked-runs zonder HTTP-loopback).
    viaHttp: true,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case '--flow':
      case '-f':
        opts.filter.flowId = argv[++i];
        break;
      case '--mode':
      case '-m':
        opts.mode = argv[++i];
        break;
      case '--lr-aan':
        opts.lrAan = true;
        break;
      case '--lr-uit':
        opts.lrAan = false;
        break;
      case '--verbose':
      case '-v':
        opts.verbose = true;
        break;
      case '--in-process':
        opts.viaHttp = false;
        break;
      case '--http-url':
        opts.httpUrl = argv[++i];
        break;
      case '--help':
      case '-h':
        console.log(`Gebruik: node cli.js [opties]

Opties:
  --flow FLOW-ZA-01        Filter op één flow-ID
  --mode echt|gefaked      Modus (default: echt)
  --lr-aan / --lr-uit      Override LR-schakelaar (env: FTE_LR_AAN)
  --in-process             Draai runner in eigen proces (default: via HTTP)
  --http-url URL           Alternatieve URL voor developer-portaal
                           (default: env DEV_PORTAL_URL of http://localhost:3010)
  --verbose | -v           Extra debug-output
  --help | -h              Deze hulp

Voorbeelden:
  node cli.js
  node cli.js --flow FLOW-ZA-01
  node cli.js --mode gefaked --lr-aan
  node cli.js --flow FLOW-ZA-03
`);
        process.exit(0);
    }
  }
  return opts;
}

async function runViaHttp(opts) {
  const fetchClient = require('../fetch-client');
  const basis = opts.httpUrl
    || process.env.DEV_PORTAL_URL
    || 'http://localhost:3010';
  const url = `${basis.replace(/\/+$/, '')}/api/flowtest/run`;
  const body = {
    mode:   opts.mode,
    lrAan:  opts.lrAan,
    flowId: opts.filter.flowId || undefined,
  };
  const resp = await fetchClient.post(url, body, {
    headers: { 'Content-Type': 'application/json' },
    validateStatus: () => true,
    timeout: 60000,
  });
  if (resp.status !== 200) {
    throw new Error(`HTTP ${resp.status} van ${url}: ${JSON.stringify(resp.data)}`);
  }
  if (resp.data.tekst) return { tekst: resp.data.tekst, resultaten: resp.data.resultaten };
  return { tekst: formatteerTekst(resp.data.resultaten || []), resultaten: resp.data.resultaten || [] };
}

async function main() {
  const opts = parseArgs(process.argv);

  // LR-schakelaar-resolutie: CLI > env > default(false).
  if (typeof opts.lrAan !== 'boolean') {
    const env = (process.env.FTE_LR_AAN || '').toLowerCase();
    opts.lrAan = env === 'true' || env === '1' || env === 'ja';
  }

  console.log(`Flow-test-engine — modus: ${opts.mode}  (${opts.viaHttp ? 'via HTTP' : 'in-process'})`);
  console.log(`LR-schakelaar: ${opts.lrAan ? 'AAN' : 'UIT'}`);
  if (opts.filter.flowId) console.log(`Filter flow: ${opts.filter.flowId}`);
  console.log('');

  let resultaten;
  if (opts.viaHttp) {
    const uit = await runViaHttp(opts);
    console.log(uit.tekst);
    resultaten = uit.resultaten;
  } else {
    // Registreer alle referentie-flows en run in-process.
    flowsIndex.registreerAlle();
    resultaten = await runAll(opts);
    const rapport = bouwRapport(resultaten);
    console.log(rapport.tekst);
  }

  return bepaalExitCode(resultaten);
}

if (require.main === module) {
  main().then(
    code => process.exit(code),
    err => {
      console.error('Fatale fout:', err.message);
      if (process.env.FTE_VERBOSE || process.env.CT_VERBOSE) console.error(err.stack);
      process.exit(2);
    }
  );
}

module.exports = { parseArgs, main };
