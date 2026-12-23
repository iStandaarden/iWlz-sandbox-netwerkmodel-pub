// codelijsten.js — codelijsten voor het Zorgaanbieder-portaal
//
// BRON: de vault (iwlz-specs/<productset>/codelijsten/COD*.md), via
// GET /api/codelijsten (shared/codelijsten-loader.js). Hier staat per lijst
// alleen welke COD hij is; laadCodelijsten() in codelijsten-sync.js vult CL
// bij het opstarten (init() in index.html wacht daarop). Zonder COD-nummer
// en dus hier vast: de matrix van LRI0003 en de hulplijsten onderaan.
// Plan: docs/beheer/plannen/a7-codelijsten-uit-de-vault.md (besluit E-4).
'use strict';

// Sleutel in CL → COD-nummer, of [COD, productset] voor de lijst van één
// register. Zonder productset geldt de volgorde LR, BR, IR (besluit E-1).
const CL_COD = {
  leveringsvorm: 'COD578',                      // Leveringsvorm
  zzpCode: 'COD163',                            // Zorgzwaartepakket
  soortToewijzing: 'COD165',                    // Soort toewijzing
  leveringsstatus: 'COD167',                    // Leveringsstatus
  leveringsstatusClassificatie: 'COD168',       // Leveringsstatus Classificatie
  jaNee: 'COD260',                              // Ja of nee
  redenBeeindigingLevering: 'COD1005',          // Reden beëindiging levering
  redenUitstelLevering: 'COD1006',              // Reden uitstel levering
  redenAfstelLevering: 'COD1007',               // Reden afstel levering
  eenheid: 'COD1008',                           // Eenheid
  frequentie: 'COD1009',                        // Frequentie
  toeslagreden: 'COD1010',                      // Toeslagreden verzoek
  regierol: 'COD1004',                          // Regierol
  soortRelatie: 'COD472',                       // Soort relatie
  geslacht: 'COD046',                           // Geslacht
  geboortedatumgebruik: 'COD170',               // Datumgebruik
  naamgebruik: 'COD700',                        // Naamgebruik
  adressoort: 'COD757',                         // Soort adres
  leefeenheid: 'COD478',                        // Leefeenheid
  communicatievorm: 'COD747',                   // Communicatievorm
  redenIntrekking: 'COD172',                    // Reden intrekking
  etmalen: 'COD755',                            // Etmalen
  rolContactpersoon: 'COD1003',                 // Rol
  relatie: 'COD1002',                           // Relatie
  land: 'COD032',                               // Land
  soortIndicatie: 'COD169',                     // Soort indicatie
  grondslag: 'COD736',                          // Grondslag zorg
  beperkingCategorie: 'COD539',                 // Beperking
  beperkingDuur: 'COD749',                      // Duur
  prognose: 'COD737',                           // Prognose
  diagnoseCodelijst: 'COD392',                  // Diagnosecodelijst
  diagnoseSubCodelijst: 'COD770',               // Subcode diagnosecodelijst
  ziektebeeldICD: 'COD923',                     // ICD10/DSMIV (subset)
  ziektebeeldIQ: 'COD924',                      // IQ
  ziektebeeldICF: 'COD925',                     // ICF
  financiering: 'COD998',                       // Financiering
  voorkeurClient: 'COD999',                     // Voorkeur cliënt
  wzdVerklaring: 'COD127',                      // WzdVerklaring
  burgerlijkeStaat: 'COD366',                   // Burgerlijke staat
  leefeenheidIR: ['COD478', 'indicatieregister-2'], // Leefeenheid (IR)
};

const CL = {
  // Gevuld door laadCodelijsten() voor elke sleutel in CL_COD.
  ...Object.fromEntries(Object.keys(CL_COD).map((k) => [k, {}])),

  // Toegestane combinaties leveringsstatus → classificatie
  // Bron: LRI0003 in informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/regels/invulinstructie/
  // Validatie: LRG0013 (leveringsstatus bij reden) + LRG0014 (classificatie bij leveringsstatus)
  leveringsstatusClassificatieMatrix: {
    '6': ['01','02','03','04','05','06','07','08','20'],  // Urgent plaatsen
    '7': ['09','10','11','12'],                            // Actief plaatsen
    '2': ['13','14','15','16','17','18','19'],              // Wacht op voorkeur
    '3': ['13','14','15','16','17','18','19'],              // Wacht uit voorzorg
    // Statussen 1 (Actief wachtend), 4 (In zorg), 5 (Einde zorgvraag) → GEEN classificatie
  },
};

// ═══════════════════════════════════════════════════════════════════════════
// Helper functies
// ═══════════════════════════════════════════════════════════════════════════

/** "code — omschrijving", of alleen code als onbekend */
function cl(lijst, code) {
  if (code === null || code === undefined || code === '') return '—';
  const key = String(code);
  const omschr = CL[lijst]?.[key];
  return omschr ? `${key} — ${omschr}` : key;
}

/** Alleen omschrijving, fallback code */
function clOmschr(lijst, code) {
  if (code === null || code === undefined || code === '') return '';
  return CL[lijst]?.[String(code)] || String(code);
}

/** [{value, label}] voor select dropdown */
function clOpties(lijst) {
  const l = CL[lijst];
  if (!l) return [];
  return Object.entries(l).map(([k, v]) => ({ value: k, label: `${k} — ${v}` }));
}

/** Toegestane classificaties voor een leveringsstatus (LRI0003). Null = geen classificatie. */
function classificatiesVoorStatus(leveringsstatus) {
  const codes = CL.leveringsstatusClassificatieMatrix[String(leveringsstatus)];
  if (!codes) return null;
  return codes.map(c => ({ value: c, label: cl('leveringsstatusClassificatie', c) }));
}

/** Is classificatie verplicht voor deze leveringsstatus? (LRG0014) */
function classificatieVerplicht(leveringsstatus) {
  return CL.leveringsstatusClassificatieMatrix.hasOwnProperty(String(leveringsstatus));
}

// AGB naam lookup — wordt runtime gevuld via Tabelbeheer API
const AGB_NAMEN = {};
function agbNaam(agb) { return agb ? (AGB_NAMEN[agb] || `Instelling ${agb}`) : '—'; }
function registreerAgbNaam(agb, naam) { if (agb && naam) AGB_NAMEN[agb] = naam; }

// Zorgkantoor naam lookup: COD001 uit de vault (zie laadCodelijsten), plus vaste UZOVI-codes
const ZK_NAMEN = {
  // Zilveren Kruis regio's (oude UZOVI-codes zorgverzekeraars)
  '3301':'Zilveren Kruis (Amsterdam)','3302':'Zilveren Kruis (Apeldoorn)',
  '3304':'Zilveren Kruis (Groningen)','3305':'Zilveren Kruis (Rotterdam)',
  '3306':'Zilveren Kruis (Kennemerland)','3307':'Zilveren Kruis (Noord-Holland Noord)',
  '3308':'Zilveren Kruis (Utrecht)','3310':'Zilveren Kruis (Zuid-Holland Noord)',
  '3311':'Zilveren Kruis (Zaanstreek/Waterland)','3313':'Zilveren Kruis (Drenthe)',
  // De zorgkantoorregio's (COD001) vult laadCodelijsten() uit de vault.
  // Overige zorgverzekeraar-gerelateerde codes
  '7070':'CZ (Haaglanden)','7071':'CZ (West-Brabant)','7072':'CZ (Zuidoost-Brabant)',
  '7073':'CZ (Zeeland)','7074':'CZ (Zuid-Limburg)',
  '8801':'Menzis (Groningen)','8802':'Menzis (Twente)','8805':'Menzis (Friesland)',
  '8816':'Zorg en Zekerheid (Zuid-Holland Noord)','8818':'Zorg en Zekerheid (Amstelland/Meerlanden)',
  '9901':'Salland (Deventer)','9903':'ENO (Flevoland)',
};
function zkNaam(uzovi) { return uzovi ? (ZK_NAMEN[uzovi] || `Zorgkantoor ${uzovi}`) : '—'; }

// Ziektebeeld lookup per diagnoseCodelijst (COD392 → COD923/924/925)
// Gebruik: clZiektebeeld('014', '05') → "05 — Psychische stoornissen en gedragsstoornissen"
const ZIEKTEBEELD_MAP = { '014':'ziektebeeldICD','019':'ziektebeeldICD','021':'ziektebeeldICF','022':'ziektebeeldIQ' };
function clZiektebeeld(diagnoseCodelijst, ziektebeeldCode) {
  if (!ziektebeeldCode) return '—';
  const lijstKey = ZIEKTEBEELD_MAP[String(diagnoseCodelijst)];
  if (lijstKey) return cl(lijstKey, ziektebeeldCode);
  return String(ziektebeeldCode); // fallback: geen bekende codelijst
}

// ═══════════════════════════════════════════════════════════════════════════
// AGB namen laden (async, uit statische JSON)
// ═══════════════════════════════════════════════════════════════════════════
async function loadAgbNamen() {
  try {
    const r = await fetch('/data/agb-namen.json');
    if (!r.ok) { console.warn('agb-namen.json niet beschikbaar:', r.status); return; }
    const map = await r.json();
    Object.entries(map).forEach(([agb, naam]) => registreerAgbNaam(agb, naam));
    console.log(`AGB namen geladen: ${Object.keys(AGB_NAMEN).length} instellingen`);
  } catch (e) { console.warn('Fout bij laden AGB namen:', e); }
}
