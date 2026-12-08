#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════
// cli.js — CLI-runner voor de conformiteits-checker-harness (ITEM-0072)
// ───────────────────────────────────────────────────────────────────
// Gebruik:
//   node services/developer-portaal/src/conformiteits-checker/cli.js
//   node .../cli.js --mode gefaked
//   node .../cli.js --richting afnemer
//   node .../cli.js --ct-id CT-B.1
//   node .../cli.js --lr-aan
//   node .../cli.js --leverancier-url https://... --leverancier-token-url ...
//
// Env-vars (fallback op CLI):
//   CT_LR_AAN=true              LR-schakelaar aan
//   CT_LR_RESOURCE_URL=...      Leverancier LR-resource-endpoint
//   CT_LR_TOKEN_URL=...         Leverancier token-endpoint
//   CT_LEVERANCIER_AGB=...      Leverancier AGB-code
//   DEV_PORTAL_URL=...          URL van dit developer-portaal (default: localhost:3010)
//   PEP_URL=...                 URL van PEP (default: http://pep:4004)
//   NID_AUTH_URL=...            URL van auth-server (default: http://auth-server:4002)
//
// Exit codes (AC-16):
//   0  alle tests pass (of overgeslagen) — geen fails
//   1  minstens één fail
//   2  fatale fout (registratie, config, onverwacht)
// ═══════════════════════════════════════════════════════════════════

'use strict';

const { runAll } = require('./runner');
const { bouwRapport } = require('./reporter');

// Fase C introduceert de tests/-directory met referentie-CT-tests;
// lazy-loaded zodat cli.js zonder tests-map (Fase A stand-alone) blijft
// laden voor argument-parsing en unit-tests op parseArgs.
function ladenTests() {
  try { return require('./tests'); }
  catch { return { registreerAlle: () => [] }; }
}

function parseArgs(argv) {
  const opts = {
    mode: 'echt',
    filter: {},
    lrAan: undefined,
    leverancierConfig: {},
    verbose: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case '--mode':
      case '-m':
        opts.mode = argv[++i];
        break;
      case '--richting':
        opts.filter.richting = argv[++i];
        break;
      case '--ct-id':
        opts.filter.ctId = argv[++i];
        break;
      case '--lr-aan':
        opts.lrAan = true;
        break;
      case '--lr-uit':
        opts.lrAan = false;
        break;
      case '--leverancier-url':
        opts.leverancierConfig.resourceUrl = argv[++i];
        break;
      case '--leverancier-token-url':
        opts.leverancierConfig.tokenUrl = argv[++i];
        break;
      case '--leverancier-agb':
        opts.leverancierConfig.agb = argv[++i];
        break;
      case '--verbose':
      case '-v':
        opts.verbose = true;
        break;
      case '--help':
      case '-h':
        console.log(`Gebruik: node cli.js [opties]

Opties:
  --mode echt|gefaked      Modus per run (default: echt)
  --richting afnemer|bronhouder
                           Filter tests op richting
  --ct-id CT-X.N           Voer alleen deze test uit
  --lr-aan / --lr-uit      Override LR-schakelaar (env: CT_LR_AAN)
  --leverancier-url URL    LR-resource-endpoint van leverancier
  --leverancier-token-url URL   Token-endpoint van leverancier
  --leverancier-agb CODE   AGB-code van leverancier
  --verbose | -v           Extra output
  --help | -h              Deze hulp

Voorbeelden:
  node cli.js
  node cli.js --mode gefaked
  node cli.js --richting afnemer
  node cli.js --lr-aan
  node cli.js --ct-id CT-B.1
`);
        process.exit(0);
    }
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv);

  // Registreer alle CT-tests (idempotent). In Fase A/B is deze map er
  // nog niet; dan is de test-set leeg en toont de runner "0 tests".
  ladenTests().registreerAlle();

  console.log(`Conformiteits-checker — modus: ${opts.mode}`);
  const lrAanEff = typeof opts.lrAan === 'boolean' ? opts.lrAan : ((process.env.CT_LR_AAN || '').toLowerCase() === 'true');
  console.log(`LR-schakelaar: ${lrAanEff ? 'AAN' : 'UIT'}`);
  if (opts.filter.richting) console.log(`Filter richting: ${opts.filter.richting}`);
  if (opts.filter.ctId)     console.log(`Filter ctId: ${opts.filter.ctId}`);
  console.log('');

  const resultaten = await runAll(opts);
  const rapport = bouwRapport(resultaten);
  console.log(rapport.tekst);

  const heeftFails = rapport.samenvatting.gefaald > 0;
  return heeftFails ? 1 : 0;
}

if (require.main === module) {
  main().then(
    code => process.exit(code),
    err => {
      console.error('Fatale fout:', err.message);
      if (process.env.CT_VERBOSE) console.error(err.stack);
      process.exit(2);
    }
  );
}

module.exports = { parseArgs, main };
