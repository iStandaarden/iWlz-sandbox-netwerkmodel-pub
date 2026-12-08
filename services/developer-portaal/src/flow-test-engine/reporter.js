// ═══════════════════════════════════════════════════════════════════
// reporter.js — Tekstrapport per flow-run (ITEM-0073 AC-18)
// ───────────────────────────────────────────────────────────────────
// Hergebruikt het patroon uit conformiteits-checker/reporter.js: per
// flow een blok (id, trigger, mode, status, duurMs), per stap een regel
// (stap-nr, queryId, status, duurMs, fout), afsluitende samenvatting.
// ═══════════════════════════════════════════════════════════════════

'use strict';

function samenvatFlows(resultaten) {
  const totaal       = resultaten.length;
  const geslaagd     = resultaten.filter(r => r.status === 'pass').length;
  const gefaald      = resultaten.filter(r => r.status === 'fail').length;
  const overgeslagen = resultaten.filter(r => r.status === 'overgeslagen').length;
  return { totaal, geslaagd, gefaald, overgeslagen };
}

function samenvatStappen(flow) {
  const stappen = flow.stappen || [];
  const totaal       = stappen.length;
  const pass         = stappen.filter(s => s.status === 'pass').length;
  const fail         = stappen.filter(s => s.status === 'fail').length;
  const overgeslagen = stappen.filter(s => s.status === 'overgeslagen').length;
  return { totaal, pass, fail, overgeslagen };
}

function bepaalExitCode(resultaten) {
  const s = samenvatFlows(resultaten);
  return s.gefaald > 0 ? 1 : 0;
}

function formatteerTekst(resultaten) {
  const regels = [];
  for (const flow of resultaten) {
    const mark = flow.status === 'pass' ? 'PASS'
               : flow.status === 'fail' ? 'FAIL'
               : 'SKIP';
    regels.push('');
    regels.push(`[${mark}] ${flow.flowId}  mode=${flow.mode}  ${flow.duurMs}ms  trigger=${flow.trigger}`);
    if (flow.reden) regels.push(`       reden: ${flow.reden}`);
    if (flow.fout)  regels.push(`       fout: ${flow.fout}`);
    if (flow.ackStatus) regels.push(`       ack: ${flow.ackStatus}`);

    for (const stap of flow.stappen || []) {
      const smark = stap.status === 'pass' ? 'PASS'
                  : stap.status === 'fail' ? 'FAIL'
                  : 'SKIP';
      const ms = String(stap.duurMs ?? 0).padStart(5);
      const qid = String(stap.queryId || stap.stap || '-').padEnd(14);
      let regel = `       - [${smark}] ${qid} ${ms}ms`;
      if (stap.status === 'fail' && stap.fout) regel += `  fout: ${stap.fout}`;
      if (stap.status === 'overgeslagen' && stap.reden) regel += `  reden: ${stap.reden}`;
      regels.push(regel);
    }
    const s = samenvatStappen(flow);
    if (s.totaal > 0) {
      regels.push(`       stappen: ${s.pass}/${s.totaal} pass, ${s.fail} fail, ${s.overgeslagen} skip`);
    }
  }
  const s = samenvatFlows(resultaten);
  regels.push('');
  regels.push(`Samenvatting: ${s.geslaagd}/${s.totaal} pass, ${s.gefaald} fail, ${s.overgeslagen} skip`);
  return regels.join('\n');
}

function bouwRapport(resultaten) {
  return {
    resultaten,
    samenvatting: samenvatFlows(resultaten),
    tekst:        formatteerTekst(resultaten),
  };
}

module.exports = {
  samenvatFlows,
  samenvatStappen,
  bepaalExitCode,
  formatteerTekst,
  bouwRapport,
};
