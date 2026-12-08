// ═══════════════════════════════════════════════════════════════════
// reporter.js — Aggregatie en samenvatting (ITEM-0072 AC-7)
// ───────────────────────────────────────────────────────────────────
// Per test-record: { ctId, titel, richting, specRef, status, duurMs, ... }
// Samenvatting: totaal, geslaagd, gefaald, overgeslagen. De CLI-runner
// gebruikt deze module om exit-codes te bepalen (AC-16).
// ═══════════════════════════════════════════════════════════════════

'use strict';

function samenvat(resultaten) {
  const totaal      = resultaten.length;
  const geslaagd    = resultaten.filter(r => r.status === 'pass').length;
  const gefaald     = resultaten.filter(r => r.status === 'fail').length;
  const overgeslagen = resultaten.filter(r => r.status === 'overgeslagen').length;
  return { totaal, geslaagd, gefaald, overgeslagen };
}

function bepaalExitCode(resultaten) {
  const s = samenvat(resultaten);
  if (s.gefaald > 0) return 1;
  return 0;
}

function formatteerTekst(resultaten) {
  const regels = [];
  for (const r of resultaten) {
    const mark = r.status === 'pass' ? 'PASS'
               : r.status === 'fail' ? 'FAIL'
               : 'SKIP';
    const ms = String(r.duurMs).padStart(5);
    const richting = (r.richting || '-').padEnd(10);
    let regel = `  [${mark}] ${r.ctId.padEnd(12)} ${richting} ${ms}ms  ${r.titel}`;
    if (r.status === 'fail') {
      regel += `\n         fout: ${r.fout}`;
      regel += `\n         spec: ${r.specRef}`;
    } else if (r.status === 'overgeslagen') {
      regel += `\n         reden: ${r.reden}`;
    }
    if (r.opmerkingen && r.opmerkingen.length) {
      regel += `\n         opmerkingen: ${r.opmerkingen.join('; ')}`;
    }
    regels.push(regel);
  }
  const s = samenvat(resultaten);
  regels.push('');
  regels.push(`Samenvatting: ${s.geslaagd}/${s.totaal} geslaagd, ${s.gefaald} gefaald, ${s.overgeslagen} overgeslagen`);
  return regels.join('\n');
}

function bouwRapport(resultaten) {
  return {
    resultaten,
    samenvatting: samenvat(resultaten),
    tekst: formatteerTekst(resultaten),
  };
}

module.exports = {
  samenvat,
  bepaalExitCode,
  formatteerTekst,
  bouwRapport,
};
