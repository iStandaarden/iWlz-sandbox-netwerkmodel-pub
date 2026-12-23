// codelijsten-sync.js — vult de codelijsten uit /api/codelijsten
//
// laadCodelijsten() haalt de codelijsten op (shared/codelijsten-loader.js,
// bron: de vault iwlz-specs/<productset>/codelijsten/) en vult daarmee elke
// lijst in CL die in CL_COD staat (codelijsten.js). De inhoud wordt
// vervangen, niet aangevuld: het portaal toont alleen de waarden van het
// informatiemodel. init() in index.html wacht hierop vóór het eerste scherm.
//
// Lukt het ophalen niet, dan blijven de lijsten leeg en tonen cl() en
// clOmschr() de code zonder omschrijving, in plaats van een verkeerd label.
//
// Alle opgehaalde lijsten staan daarna ook in window.IWLZ_CODELIJSTEN.
'use strict';

async function haalCodelijsten(productset) {
  const url = productset
    ? `/api/codelijsten?productset=${encodeURIComponent(productset)}`
    : '/api/codelijsten';
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const j = await r.json();
  if (!j.success || !j.data) throw new Error(`${url}: geen data`);
  return j.data;
}

function vervang(doel, lijst) {
  for (const k of Object.keys(doel)) delete doel[k];
  for (const [code, label] of lijst) doel[code] = label;
}

async function laadCodelijsten() {
  try {
    const standaard = await haalCodelijsten();
    window.IWLZ_CODELIJSTEN = standaard;

    const perRegister = {};
    const registers = [...new Set(Object.values(CL_COD).filter(Array.isArray).map(([, ps]) => ps))];
    for (const ps of registers) perRegister[ps] = await haalCodelijsten(ps);

    const ontbreekt = [];
    for (const [sleutel, bron] of Object.entries(CL_COD)) {
      const [cod, ps] = Array.isArray(bron) ? bron : [bron, null];
      const lijst = (ps ? perRegister[ps] : standaard)[cod];
      if (!Array.isArray(lijst)) { ontbreekt.push(ps ? `${cod} (${ps})` : cod); continue; }
      vervang(CL[sleutel], lijst);
    }
    // Zorgkantoorregio's (COD001) bij de vaste UZOVI-codes in ZK_NAMEN
    for (const [code, naam] of standaard.COD001 || []) ZK_NAMEN[code] = naam;

    if (ontbreekt.length) console.warn('[codelijsten] niet gevonden in /api/codelijsten:', ontbreekt.join(', '));
  } catch (err) {
    console.warn('[codelijsten] ophalen mislukt, codes worden zonder omschrijving getoond:', err.message);
  }
}
