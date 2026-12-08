#!/usr/bin/env node
// services/developer-portaal/src/test-wizard/cli.js
//
// CLI-runner voor alle test-wizard scenarios. Roept de HTTP-API van
// het developer-portaal aan (POST /api/test-scenarios/<id>/run) en
// aggregeert pass/fail.
//
// Gebruik:
//   node services/developer-portaal/src/test-wizard/cli.js
//   node services/developer-portaal/src/test-wizard/cli.js --filter AUTH
//   DEV_PORTAL_URL=http://localhost:3010 node ... cli.js
//
// Exit codes:
//   0  alle scenarios geslaagd
//   1  minstens één scenario gefaald
//   2  fout bij opstarten of bij ophalen scenario-lijst
//
// Bedoeld voor:
//   - CI smoke-workflow (.github/workflows/smoke.yml)
//   - lokale validatie ná een wijziging
//   - regressietests in een release-procedure (zie docs/RELEASES.md)

'use strict';

const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.DEV_PORTAL_URL || 'http://localhost:3010';
const SCENARIOS_DIR = path.resolve(__dirname, 'scenarios');

function parseArgs(argv) {
  const opts = { filter: null, verbose: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--filter' && argv[i + 1]) {
      opts.filter = argv[++i];
    } else if (a === '--verbose' || a === '-v') {
      opts.verbose = true;
    } else if (a === '--help' || a === '-h') {
      console.log('Gebruik: node cli.js [--filter <prefix>] [--verbose]');
      process.exit(0);
    }
  }
  return opts;
}

async function listScenarios(filter) {
  if (!fs.existsSync(SCENARIOS_DIR)) {
    throw new Error(`Scenarios-map ontbreekt: ${SCENARIOS_DIR}`);
  }
  const files = fs.readdirSync(SCENARIOS_DIR).filter(f => f.endsWith('.json'));
  const ids = [];
  for (const f of files) {
    try {
      const s = JSON.parse(fs.readFileSync(path.join(SCENARIOS_DIR, f), 'utf-8'));
      if (s.id && (!filter || s.id.startsWith(filter))) {
        ids.push({ id: s.id, title: s.title || '', category: s.category || '' });
      }
    } catch {
      // skip corrupte JSON
    }
  }
  return ids.sort((a, b) => a.id.localeCompare(b.id));
}

async function runOne(id) {
  const start = Date.now();
  try {
    const r = await fetch(`${BASE_URL}/api/test-scenarios/${id}/run`, { method: 'POST' });
    const body = await r.json().catch(() => ({}));
    const ms = Date.now() - start;
    // runScenario() levert `passed` (boolean) — zie runner.js. Een ontbrekend
    // veld telt als gefaald; voorheen telde elk 200-antwoord als geslaagd.
    const passed = r.status === 200 && body.passed === true;
    return { id, passed, status: r.status, body, ms };
  } catch (err) {
    return { id, passed: false, status: 0, error: err.message, ms: Date.now() - start };
  }
}

async function main() {
  const opts = parseArgs(process.argv);
  console.log(`Test-runner, base URL: ${BASE_URL}`);
  if (opts.filter) console.log(`Filter: id begint met "${opts.filter}"`);

  const scenarios = await listScenarios(opts.filter);
  console.log(`Scenarios: ${scenarios.length}`);
  if (scenarios.length === 0) {
    console.log('Niets te doen.');
    return 0;
  }

  let pass = 0, fail = 0;
  const failed = [];
  for (const s of scenarios) {
    const r = await runOne(s.id);
    const mark = r.passed ? '✓' : '✗';
    process.stdout.write(`  ${mark} ${s.id.padEnd(20)} ${String(r.ms).padStart(5)}ms`);
    if (r.passed) {
      pass++;
      console.log('');
    } else {
      fail++;
      const reason = r.error || (r.body && (r.body.error || r.body.message)) || `HTTP ${r.status}`;
      console.log(`  (${String(reason).slice(0, 80)})`);
      if (opts.verbose) {
        console.log('    body:', JSON.stringify(r.body).slice(0, 200));
      }
      failed.push({ id: s.id, reason });
    }
  }

  console.log('');
  console.log(`Resultaat: ${pass}/${scenarios.length} geslaagd${fail ? `, ${fail} gefaald` : ''}`);
  if (failed.length) {
    console.log('');
    console.log('Gefaald:');
    failed.forEach(f => console.log(`  - ${f.id}: ${f.reason}`));
  }

  return fail === 0 ? 0 : 1;
}

main().then(
  code => process.exit(code),
  err => { console.error('Fatale fout:', err.message); process.exit(2); }
);
