// reporter.js — In-memory testresultaat-aggregatie
'use strict';

function createReporter() {
  // scenarioId → result object
  const results = new Map();

  return {
    // Sla resultaat op (overschrijft vorige run van hetzelfde scenario)
    record(result) {
      results.set(result.scenarioId, result);
    },

    // Haal enkel scenario-resultaat op
    getScenarioResult(scenarioId) {
      return results.get(scenarioId) || null;
    },

    // Geaggregeerd rapport over alle uitgevoerde scenario's
    getReport(totalScenarioCount) {
      const all = Array.from(results.values());

      // Groepeer per categorie
      const catMap = new Map();
      for (const r of all) {
        const cat = r.category || 'Overig';
        if (!catMap.has(cat)) catMap.set(cat, []);
        catMap.get(cat).push({
          id: r.scenarioId,
          title: r.title,
          role: r.role,
          passed: r.passed,
          timestamp: r.timestamp,
          duration_ms: r.duration_ms,
          error: r.error,
        });
      }

      const categories = [];
      for (const [name, scenarios] of catMap) {
        const passed = scenarios.filter(s => s.passed).length;
        categories.push({
          name,
          total: scenarios.length,
          passed,
          failed: scenarios.length - passed,
          scenarios,
        });
      }

      const totalPassed = all.filter(r => r.passed).length;
      const totalFailed = all.length - totalPassed;
      const total = totalScenarioCount || all.length;

      return {
        timestamp: new Date().toISOString(),
        summary: {
          total,
          run: all.length,
          passed: totalPassed,
          failed: totalFailed,
          not_run: total - all.length,
          pass_percentage: all.length > 0 ? Math.round((totalPassed / all.length) * 1000) / 10 : 0,
        },
        categories,
        failures: all
          .filter(r => !r.passed)
          .map(r => ({
            scenarioId: r.scenarioId,
            title: r.title,
            category: r.category,
            error: r.error,
            failedAssertions: (r.assertions || []).filter(a => !a.pass),
          })),
      };
    },

    // Reset alle resultaten
    clear() {
      results.clear();
    },

    // Aantal opgeslagen resultaten
    get size() {
      return results.size;
    },
  };
}

module.exports = { createReporter };
