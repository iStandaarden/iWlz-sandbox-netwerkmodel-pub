// codelijsten-sync.js — fetch-first met fallback (B3/B4)
//
// Haalt bij paginalast de actuele codelijsten op uit /api/codelijsten
// (gegenereerd door shared/codelijsten-loader.js, bron: iStandaarden GitHub)
// en augmenteert het bestaande CL-object in codelijsten.js.
//
// Bij netwerkfout of HTTP-fout: niets — de hardcoded waarden in
// codelijsten.js blijven leidend (geen breaking change).
//
// Mapping COD → CL-key: alleen voor codelijsten waarvan zorgaanbieder-
// portaal frontend al een lokale weergave heeft. Andere codelijsten zijn
// na sync beschikbaar via window.IWLZ_CODELIJSTEN voor toekomstige code.

(function () {
  'use strict';

  const COD_TO_CL = {
    COD046: 'geslacht',           // 0=Onbekend, 1=Mannelijk, 2=Vrouwelijk
    COD163: 'zzpCode',            // ZZP-codes
    COD165: 'soortToewijzing',    // 1=Regulier, 3=Overbrugging, 5=Administratief
    COD260: 'jaNee',              // 1=Ja, 2=Nee
    COD478: 'leefeenheid',        // IRB0001
    COD578: 'leveringsvorm',      // 2=PGB, 4=Verblijf, 5=VPT, etc.
    COD700: 'naamgebruik',        // E=Eigen, etc.
    COD757: 'adressoort',
  };

  async function syncCodelijsten() {
    try {
      const r = await fetch('/api/codelijsten');
      if (!r.ok) return;
      const j = await r.json();
      if (!j.success || !j.data) return;
      window.IWLZ_CODELIJSTEN = j.data;

      // Augmenteer bestaande CL waar mapping bestaat. Bestaande hardcoded
      // waarden worden overschreven door verse API-data; nieuwe waarden
      // komen erbij.
      if (typeof window.CL !== 'object') return;
      for (const [cod, clKey] of Object.entries(COD_TO_CL)) {
        const list = j.data[cod];
        if (!Array.isArray(list)) continue;
        if (!window.CL[clKey] || typeof window.CL[clKey] !== 'object') continue;
        for (const [code, label] of list) {
          window.CL[clKey][code] = label;
        }
      }
      // Drift-detectie in console (devhulp, niet user-facing)
      detectDrift(j.data);
    } catch (err) {
      // Stille fallback — hardcoded blijft staan
      if (window.console && console.debug) {
        console.debug('[codelijsten-sync] fallback op hardcoded:', err.message);
      }
    }
  }

  function detectDrift(api) {
    if (!window.CL || typeof window.CL !== 'object') return;
    const drift = [];
    for (const [cod, clKey] of Object.entries(COD_TO_CL)) {
      const list = api[cod];
      const local = window.CL[clKey];
      if (!Array.isArray(list) || !local) continue;
      for (const [code, label] of list) {
        if (local[code] !== undefined && local[code] !== label) {
          drift.push(`${cod}:${code}: lokaal "${local[code]}" → API "${label}"`);
        }
      }
    }
    if (drift.length && window.console) {
      console.info('[codelijsten-sync] drift gedetecteerd, API-waarden gebruikt:', drift);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncCodelijsten);
  } else {
    syncCodelijsten();
  }
})();
