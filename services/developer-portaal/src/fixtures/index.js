// ═══════════════════════════════════════════════════════════════════
// fixtures/index.js — loader voor de lean voorbeelddata-fixtures
// ───────────────────────────────────────────────────────────────────
// Exporteert `{ ir, br, lr, registry }`. Elk register-object bevat
// arrays van records met een `casus`-veld, klaar voor consumptie door
// de mock-resolvers (mock-graphql.js) en de Voorbeelddata-pagina.
//
// Deze module doet geen dataverwerking; hij verzamelt alleen. Filter-
// logica leeft in de resolvers zelf (Fase C) en in de pagina zelf
// (Fase D).
// ═══════════════════════════════════════════════════════════════════

const registry = require('./registry');
const ir = require('./ir');
const br = require('./br');
const lr = require('./lr');

module.exports = { registry, ir, br, lr };
