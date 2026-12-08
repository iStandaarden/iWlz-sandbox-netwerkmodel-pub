// codelijsten.js — Alle codelijsten voor het Zorgaanbieder-portaal
//
// BRONNEN (geverifieerd 2026-03-21):
//   LR: informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/codelijsten/
//   BR: informatiemodel.istandaarden.nl/iwlz/netwerk/bemiddelingsregister-1/codelijsten/
//
// REGEL: codelijsten zijn HARDCODED. Alle waarden komen 1-op-1 uit de spec.
// Bij elke codelijst staat de bron-URL.
'use strict';

const CL = {

  // ═══════════════════════════════════════════════════════════════════════════
  // LEVERINGSREGISTER codelijsten
  // ═══════════════════════════════════════════════════════════════════════════

  // COD578: Leveringsvorm
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/codelijsten/cod578/
  leveringsvorm: {
    '2': 'Persoonsgebonden budget (PGB)',
    '4': 'Verblijf',
    '5': 'Volledig pakket thuis (VPT)',
    '7': 'Modulair Pakket Thuis (MPT)',
    '8': 'Deeltijdverblijf (DTV)',
    '9': 'Verkeerde bed (VKB)',
  },

  // COD163: Zorgzwaartepakket (ZZP-code) — gebruikt als LDT_Product in Verzoek
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/codelijsten/cod163/
  zzpCode: {
    '190': '9VV A: Geriatrische revalidatiezorg',
    '191': '9VV B: Herstelgerichte behandeling met verpleging en verzorging',
    '750': '1VV: Beschut wonen met enige begeleiding',
    '751': '2VV: Beschut wonen met begeleiding en verzorging',
    '752': '3VV: Beschut wonen met begeleiding en intensieve verzorging',
    '753': '4VV: Beschut wonen met intensieve begeleiding en uitgebreide verzorging',
    '754': '5VV: Beschermd wonen met intensieve dementiezorg',
    '755': '6VV: Beschermd wonen met intensieve verzorging en verpleging',
    '756': '7VV: Beschermd wonen met zeer intensieve zorg, met nadruk op begeleiding',
    '757': '8VV: Beschermd wonen met zeer intensieve zorg, met nadruk op verzorging/verpleging',
    '758': '9VV: Herstelgerichte behandeling met verpleging en verzorging',
    '759': '10VV: Beschermd verblijf met intensieve palliatief-terminale zorg',
    '760': '1GGZ C: Beschermd wonen met begeleiding',
    '762': '2GGZ C: Gestructureerd beschermd wonen met uitgebreide begeleiding',
    '764': '3GGZ C: Beschermd wonen met intensieve begeleiding',
    '766': '4GGZ B: Voortgezet verblijf met intensieve begeleiding en verzorging',
    '768': '5GGZ B: Voortgezet verblijf met intensieve begeleiding en gedragsregulering',
    '770': '6GGZ B: Voortgezet verblijf met intensieve begeleiding en intensieve verpleging en verzorging',
    '772': '7GGZ B: Beveiligd voortgezet verblijf met zeer intensieve begeleiding',
    '780': '1LVG: Wonen met enige behandeling en begeleiding',
    '781': '2LVG: Wonen met behandeling en begeleiding',
    '782': '3LVG: Wonen met intensieve behandeling en begeleiding, kleine groep',
    '783': '4LVG: Wonen met zeer intensieve behandeling en begeleiding',
    '784': '5LVG: Besloten wonen met zeer intensieve behandeling en begeleiding',
    '790': '1SGLVG: Behandeling in een SGLVG-behandelcentrum',
    '800': '1VG: Wonen met enige begeleiding',
    '802': '2VG: Wonen met begeleiding',
    '804': '3VG: Wonen met begeleiding en verzorging',
    '806': '4VG: Wonen met begeleiding en intensieve verzorging',
    '808': '5VG: Wonen met intensieve begeleiding en intensieve verzorging',
    '810': '6VG: Wonen met intensieve begeleiding, verzorging en gedragsregulering',
    '812': '7VG: (Besloten) wonen met zeer intensieve begeleiding, verzorging en gedragsregulering',
    '814': '8VG: Wonen met begeleiding en volledige verzorging en verpleging',
    '820': '1LG: Wonen met enige begeleiding en enige verzorging',
    '822': '2LG: Wonen met begeleiding en enige verzorging',
    '824': '3LG: Wonen met enige begeleiding en verzorging',
    '826': '4LG: Wonen met begeleiding en verzorging',
    '828': '5LG: Wonen met begeleiding en intensieve verzorging',
    '830': '6LG: Wonen met intensieve begeleiding en intensieve verzorging',
    '832': '7LG: Wonen met zeer intensieve begeleiding en zeer intensieve verzorging',
    '840': '1ZGvis: Wonen met enige begeleiding en enige verzorging',
    '842': '2ZGvis: Wonen met begeleiding en enige verzorging',
    '844': '3ZGvis: Wonen met intensieve begeleiding en verzorging',
    '846': '4ZGvis: Wonen met intensieve begeleiding en intensieve verzorging',
    '848': '5ZGvis: Wonen met zeer intensieve begeleiding en zeer intensieve verzorging',
    '850': '1ZGaud: Wonen met begeleiding en enige verzorging',
    '852': '2ZGaud: Wonen met intensieve begeleiding en verzorging',
    '854': '3ZGaud: Wonen met intensieve begeleiding en intensieve verzorging',
    '856': '4ZGaud: Wonen met intensieve begeleiding en enige verzorging',
    '860': '1GGZ B: Voortgezet verblijf met begeleiding',
    '862': '2GGZ B: Voortgezet verblijf met structuur en uitgebreide begeleiding',
    '864': '3GGZ B: Voortgezet verblijf met intensieve begeleiding',
    '866': '4GGZ C: Gestructureerd beschermd wonen met intensieve begeleiding en verzorging',
    '868': '5GGZ C: Beschermd wonen met intensieve begeleiding en gedragsregulering',
    '870': '6GGZ C: Beschermd wonen met intensieve begeleiding en intensieve verpleging en verzorging',
    '880': '1GGZ W: Wonen met intensieve begeleiding',
    '882': '2GGZ W: Wonen met intensieve begeleiding en verzorging',
    '884': '3GGZ W: Wonen met intensieve begeleiding en gedragsregulering',
    '886': '4GGZ W: Wonen met intensieve begeleiding en intensieve verpleging en verzorging',
    '888': '5GGZ W: Beveiligd Wonen vanwege extreme gedragsproblematiek met zeer intensieve begeleiding',
    '996': 'Wlz Indiceerbaar',
    '997': 'PGB: ZZP-code voor start en stop PGB Wlz-indiceerbaren aan CAK',
    '998': 'ZZPX: Onbepaald zorgzwaartepakket',
    '999': 'ZZP0: Partnerverblijf',
  },

  // COD165: Soort toewijzing
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/codelijsten/cod165/
  soortToewijzing: {
    '1': 'Regulier',
    '3': 'Overbrugging',
    '5': 'Administratief',
  },

  // COD167: Leveringsstatus
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/codelijsten/cod167/
  leveringsstatus: {
    '1': 'Actief wachtend',
    '2': 'Wacht op voorkeur',
    '3': 'Wacht uit voorzorg',
    '4': 'In zorg',
    '5': 'Einde zorgvraag',
    '6': 'Urgent plaatsen',
    '7': 'Actief plaatsen',
  },

  // COD168: Leveringsstatus Classificatie
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/codelijsten/cod168/
  leveringsstatusClassificatie: {
    '01': 'Geen passend crisisbed beschikbaar',
    '02': 'Doorstroom crisisbed',
    '03': 'Doorstroom ziekenhuis (ZH)',
    '04': 'Doorstroom eerstelijnsverblijf (ELV)',
    '05': 'Doorstroom geriatrische revalidatiezorg (GRZ)',
    '06': 'Palliatief terminale zorg (PTZ)',
    '07': 'Art. 28a (WZD)',
    '08': 'Rechterlijke machtiging of Zorgmachtiging (RM/ZM)',
    '09': 'Dreigende crisis (thuis)',
    '10': 'Niet passende zorg',
    '11': '(Tijdelijk) andere aanbieder bespreekbaar',
    '12': 'Voorkeuraanbieder leidend',
    '13': 'Specifieke locatie/woonwens',
    '14': 'Specifieke locatie/gespecialiseerde zorg',
    '15': 'Partneropname',
    '16': 'Logeren',
    '17': 'Specifieke geografische redenen',
    '18': 'Doorstroom naar geclusterd wonen VPT',
    '19': 'Geen aanvullende wens(en)',
    '20': 'Doorstroom Klinische GGZ',
  },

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

  // COD260: Ja of nee
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/codelijsten/cod260/
  jaNee: {
    '1': 'Ja',
    '2': 'Nee',
  },

  // COD1005: Reden beëindiging levering
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/codelijsten/cod1005/
  redenBeeindigingLevering: {
    '17': 'Overplaatsing',
    '19': 'Levering zorg of ondersteuning is definitief beëindigd (toewijzing sluiten)',
    '20': 'Levering zorg of ondersteuning is tijdelijk beëindigd (toewijzing aanhouden)',
    '23': 'Nieuwe toewijzing',
  },

  // COD1006: Reden uitstel levering
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/codelijsten/cod1006/
  redenUitstelLevering: {
    '12': 'Cliënt wil nu de zorg of ondersteuning nog niet',
    '18': 'Aanbieder kan nu de zorg of ondersteuning nog niet leveren',
  },

  // COD1007: Reden afstel levering
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/codelijsten/cod1007/
  redenAfstelLevering: {
    '12': 'Cliënt wil de zorg of ondersteuning niet',
    '21': 'Overdracht toewijzing',
  },

  // COD1008: Eenheid
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/codelijsten/cod1008/
  eenheid: {
    '14': 'Etmaal',
  },

  // COD1009: Frequentie (ISO-8601)
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/codelijsten/cod1009/
  frequentie: {
    'P1W': 'Per week',
  },

  // COD1010: Toeslagreden
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/leveringsregister-1/codelijsten/cod1010/
  toeslagreden: {
    '1':  'Extra overbruggingszorg',
    '2':  'Palliatief terminale zorg',
    '3':  'Meerzorg',
    '4':  'Extra budget voor behandeling',
    '5':  'Overig',
    '6':  'Gespecialiseerd Verpleegkundig Handelen (GVH)',
    '7':  'Combinatie van EKT en extra behandeling',
    '8':  'Thuiswonend kind met ontwikkelperspectief < 18 jaar',
    '9':  'Maatwerk in verband met dure dagbesteding, dagbehandeling en/of individuele behandeling',
    '10': 'Logeren',
    '11': 'Non-invasieve beademing',
    '12': 'Invasieve beademing',
    '15': 'Combinatie van EKT en extra behandeling',
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // BEMIDDELINGSREGISTER codelijsten
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/bemiddelingsregister-1/codelijsten/
  // LET OP: BR codelijsten (COD472, COD046, etc.) moeten nog individueel
  // geverifieerd worden tegen de BR codelijsten pagina's in volgende sessie.
  // Onderstaande waarden zijn overgenomen uit het (inmiddels verwijderde) ZK-portaal.
  // ═══════════════════════════════════════════════════════════════════════════

  // COD1004: Regierol
  regierol: { '1': 'Dossierhouder', '2': 'Coördinator zorg thuis' },

  // COD472: Soort relatie contactpersoon
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/indicatieregister-2/codelijsten/cod472/
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/bemiddelingsregister-1/codelijsten/cod472/
  // Identiek in IR en BR (geverifieerd via browser 2026-03-25)
  soortRelatie: {
    '03': 'Curator (juridisch)', '04': 'Financieel (gemachtigd)',
    '05': 'Financieel (toetsing)', '06': 'Leefeenheid',
    '07': 'Hulpverlener', '08': 'Specialist', '09': 'Anders',
    '10': 'Ouder', '11': 'Voogd', '12': 'Partner/echtgeno(o)t(e)',
    '13': 'Pleegouder', '14': 'Bewindvoerder', '15': 'Mentor',
    '16': 'Zoon/dochter', '17': 'Familielid', '18': 'Gezinslid',
    '19': 'Buur', '20': 'Vriend(in)/kennis', '21': 'Clientondersteuner',
    '22': 'Huisarts', '23': 'Erven van', '24': 'Werkgever', '25': 'Wijkcoach',
  },

  // COD046: Geslacht
  // COD046: Geslacht
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/indicatieregister-2/codelijsten/cod046/
  // Identiek in IR en BR (geverifieerd via browser 2026-03-25)
  geslacht: { '0': 'Onbekend', '1': 'Mannelijk', '2': 'Vrouwelijk' },

  // COD170: Geboortedatumgebruik
  // COD170: Datumgebruik (geboortedatumgebruik)
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/bemiddelingsregister-1/codelijsten/cod170/
  // Identiek in IR en BR (geverifieerd via browser 2026-03-25)
  geboortedatumgebruik: {
    '1': 'Dag onbekend; alleen maand en jaar gebruiken',
    '2': 'Dag en maand onbekend; alleen jaar gebruiken',
    '3': 'Dag, maand en jaar onbekend; onbekende datum',
  },

  // COD700: Naamgebruik
  // COD700: Naamgebruik
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/indicatieregister-2/codelijsten/cod700/
  // Identiek in IR en BR (geverifieerd via browser 2026-03-25)
  naamgebruik: {
    '1': 'Eigen naam',
    '2': 'Naam echtgenoot of geregistreerd partner of alternatieve naam',
    '3': 'Naam echtgenoot of geregistreerd partner gevolgd door eigen naam',
    '4': 'Eigen naam gevolgd door naam echtgenoot of geregistreerd partner',
    '5': 'Pseudoniem',
    '6': 'Niet-natuurlijk persoon',
  },

  // COD757: Adressoort
  // COD757: Soort adres
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/indicatieregister-2/codelijsten/cod757/
  // Identiek in IR en BR (geverifieerd via browser 2026-03-25)
  adressoort: {
    '01': 'BRP-adres',
    '02': 'Correspondentie-adres',
    '03': 'Verblijfadres',
    '04': 'Tijdelijk verblijfadres',
  },

  // COD478: Leefeenheid
  // COD478: Leefeenheid
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/bemiddelingsregister-1/codelijsten/cod478/
  // Identiek in IR en BR (geverifieerd via browser 2026-03-25)
  leefeenheid: {
    '1': 'Woont alleen en zelfstandig',
    '2': 'Woont als kind bij ouder(s)',
    '3': 'Huishouden met uitsluitend partner',
    '4': 'Huishouden met partner en kinderen',
    '5': 'Huishouden van volwassene met kind(eren)',
    '6': 'Ander meerpersoonshuishouden',
    '7': 'Woont in zorginstelling met verblijf',
    '9': 'Onbekend',
  },

  // COD747: Communicatievorm
  // COD747: Communicatievorm
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/bemiddelingsregister-1/codelijsten/cod747/
  // Identiek in IR en BR (geverifieerd via browser 2026-03-25)
  communicatievorm: {
    '1': 'Tolk taal',
    '2': 'Doventolk',
    '3': 'Doofblindentolk',
  },

  // COD172: Reden intrekking (BR)
  redenIntrekking: {
    '01': 'Herindicatie', '02': 'Overplaatsing', '03': 'Correctie',
    '04': 'Overlijden', '05': 'Op verzoek cliënt', '99': 'Overig',
  },

  // COD755: Etmalen (BR)
  etmalen: {
    '01': '1 etmaal', '02': '2 etmalen', '03': '3 etmalen', '04': '4 etmalen',
    '05': '5 etmalen', '06': '6 etmalen', '07': '7 etmalen',
  },

  // COD1003: Rol contactpersoon
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/indicatieregister-2/codelijsten/cod1003/
  // Identiek in IR en BR (geverifieerd via browser 2026-03-25)
  rolContactpersoon: {
    '01': 'Eerste relatie/contactpersoon', '02': 'Tweede relatie/contactpersoon',
    '03': 'Curator (juridisch)', '04': 'Financieel (gemachtigd)',
    '05': 'Financieel (toetsing)', '06': 'Leefeenheid',
    '07': 'Hulpverlener', '09': 'Anders', '11': 'Voogd',
    '14': 'Bewindvoerder', '15': 'Mentor', '19': 'Buur',
    '20': 'Vriend(in)/kennis', '21': 'Cliëntondersteuner',
    '23': 'Contactpersoon', '24': 'Wettelijk vertegenwoordiger',
    '100001': 'Mantelzorger', '100002': 'Geestelijk verzorger',
    '100003': 'Tolk', '100004': 'Advocaat',
  },

  // COD1002: Relatie (familiaire relatie contactpersoon tot client)
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/indicatieregister-2/codelijsten/cod1002/
  // Identiek in IR en BR (geverifieerd via browser 2026-03-25)
  relatie: {
    'ADOPTF': 'Adoptievader', 'ADOPTM': 'Adoptiemoeder',
    'AUNT': 'Tante', 'BRO': 'Broer', 'BROINLAW': 'Zwager',
    'COUSN': 'Neef/nicht (zoon/dochter oom/tante)',
    'DAUC': 'Dochter', 'DAUFOST': 'Pleegdochter', 'DAUINLAW': 'Schoondochter',
    'DOMPART': 'Partner',
    'FTH': 'Vader', 'FTHFOST': 'Pleegvader', 'FTHINLAW': 'Schoonvader',
    'GGRFTH': 'Overgrootvader', 'GGRMTH': 'Overgrootmoeder',
    'GRFTH': 'Opa', 'GRMTH': 'Oma',
    'GRNDDAU': 'Kleindochter', 'GRNDSON': 'Kleinzoon',
    'HUSB': 'Echtgenoot',
    'MTH': 'Moeder', 'MTHFOST': 'Pleegmoeder', 'MTHINLAW': 'Schoonmoeder',
    'NEPHEW': 'Neef (zoon van broer/zus)', 'NIECE': 'Nicht (dochter van broer/zus)',
    'OTH': 'Anders',
    'SIS': 'Zuster', 'SISINLAW': 'Schoonzuster',
    'SONC': 'Zoon', 'SONFOST': 'Pleegzoon', 'SONINLAW': 'Schoonzoon',
    'STPFTH': 'Stiefvader', 'STPMTH': 'Stiefmoeder',
    'UNCLE': 'Oom', 'WIFE': 'Echtgenote',
  },

  // COD032: Land (subset — volledige lijst te groot voor hardcoding)
  land: {
    '6030': 'Nederland', '5010': 'België', '7003': 'Duitsland',
    '5016': 'Frankrijk', '6039': 'Verenigd Koninkrijk', '9999': 'Onbekend',
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // INDICATIEREGISTER codelijsten
  // Bron: informatiemodel.istandaarden.nl/iwlz/netwerk/indicatieregister-2/
  // Bron: ciz-codelijsten.js (versie 1.1.0 — 2026-03-09)
  // ═══════════════════════════════════════════════════════════════════════════

  // COD169: Soort indicatie
  soortIndicatie: { '1': 'CIZ indicatie', '4': 'Experimenten' },

  // COD736: Grondslag zorg
  grondslag: {
    '01': 'Somatische ziekte/aandoening',
    '02': 'Psychogeriatrische ziekte/aandoening',
    '03': 'Psychiatrische aandoening, psychische stoornis',
    '04': 'Lichamelijke handicap (functiestoornis)',
    '05': 'Verstandelijke handicap (functiestoornis)',
    '06': 'Zintuiglijke handicap (functiestoornis)',
    '07': 'Psychosociale problemen',
  },

  // COD539: Beperking (categorie)
  beperkingCategorie: {
    '1': 'Sociale redzaamheid',
    '2': 'Mobiliteit',
    '3': 'Persoonlijke zorg',
    '4': 'Huishoudelijk leven',
    '5': 'Sociale relaties en maatschappelijk leven',
    '6': 'Deelname aan leren, werken',
  },

  // COD749: Duur (beperking)
  beperkingDuur: {
    '1': 'Korter dan drie maanden',
    '2': 'Drie tot zes maanden',
    '3': 'Zes tot twaalf maanden',
    '4': 'Langer dan een jaar',
  },

  // COD737: Prognose
  prognose: {
    '1': 'Uitzicht op volledig herstel binnen 1 jaar',
    '2': 'Uitzicht op gedeeltelijk herstel/verbetering binnen 1 jaar',
    '3': 'De gezondheidstoestand blijft hetzelfde',
    '4': 'Er wordt een verslechtering verwacht binnen 1 jaar',
    '5': 'Onbekend; prognose niet beschikbaar of niet mogelijk',
  },

  // COD392: Diagnosecodelijst
  diagnoseCodelijst: {
    '014': 'ICD-10',
    '019': 'DSM-IV',
    '021': 'ICF',
    '022': 'IQ',
    '023': 'Visueel',
    '024': 'Auditief',
  },

  // COD770: Subcode diagnosecodelijst
  diagnoseSubCodelijst: {
    '01': 'Mentaal', '02': 'Zintuiglijk', '03': 'Fysiek',
    '04': '1e aandoening', '05': '2e aandoening', '06': '3e aandoening',
    '07': 'As I', '08': 'As II', '09': 'As III', '10': 'As IV', '11': 'As V',
    '12': 'Visueel', '13': 'Auditief',
  },

  // COD923: Ziektebeeld ICD-10/DSM-IV subset
  ziektebeeldICD: {
    '01': 'Bep. infectieziekten en parasitaire aandoeningen',
    '02': 'Nieuwvormingen (tumoren)',
    '03': 'Ziekten van bloed en immuunsysteem',
    '04': 'Endocriene ziekten en voedings/stofw.stoornissen',
    '05': 'Psychische stoornissen en gedragsstoornissen',
    '06': 'Ziekten van zenuwstelsel',
    '07': 'Ziekten van oog en adnexen',
    '08': 'Ziekten van oor en processus mastoidus',
    '09': 'Ziekten van hart en vaatstelsel',
    '10': 'Ziekten van ademhalingsstelsel',
    '11': 'Ziekten van spijsverteringsstelsel',
    '12': 'Ziekten van huid en subcutis',
    '13': 'Ziekten van botspierweefsel en bindweefsel',
    '14': 'Ziekten van urogenitaal stelsel',
    '15': 'Zwangerschap, bevalling en kraambed',
    '16': 'Aandoeningen met oorsprong in perinatale periode',
    '17': 'Congenitale afw, misvormingen en chromos. afw.',
    '18': 'Overige symptomen, bevindingen, uitslagen',
    '19': 'Letsel en gevolgen van uitwendige oorzaken',
    '20': 'Uitwendige oorzaken van ziekte en sterfte',
    '21': 'Gezondheidstoestand beïnvloedende factoren',
  },

  // COD924: IQ
  ziektebeeldIQ: {
    'b117.0': 'Laag begaafd / moeilijk lerend',
    'b117.1': 'Lichte verstandelijke beperking',
    'b117.2': 'Matige verstandelijke beperking',
    'b117.3': 'Ernstige verstandelijke beperking',
    'b117.4': 'Zeer ernstige verstandelijke beperking',
    'b117.9': 'Niet gespecificeerd',
  },

  // COD925: ICF (selectie)
  ziektebeeldICF: {
    'b110': 'Bewustzijn', 'b114': 'Oriëntatie', 'b117': 'Intellectuele functies',
    'b122': 'Globale psychosociale functies', 'b126': 'Temperament en persoonlijkheid',
    'b130': 'Energie en driften', 'b134': 'Slaap', 'b140': 'Aandacht',
    'b144': 'Geheugen', 'b147': 'Psychomotorische functies', 'b152': 'Stemming',
    'b156': 'Perceptie', 'b160': 'Denken', 'b164': 'Hogere cognitieve functies',
    'b210': 'Visuele functies', 'b230': 'Hoorfuncties', 'b310': 'Stem',
    'b320': 'Articulatie', 'b410': 'Hartfuncties', 'b415': 'Bloedvaten',
    'b420': 'Bloeddruk', 'b440': 'Ademhaling', 'b455': 'Inspanningstolerantie',
    'b510': 'Opname van voedsel', 'b525': 'Defecatie', 'b540': 'Algemene metabole functies',
    'b610': 'Productie en opslag van urine', 'b620': 'Urinelozing',
    'b710': 'Mobiliteit van gewrichten', 'b749': 'Spierfuncties',
    'b760': 'Controle van willekeurige bewegingen', 'b849': 'Functies van huid',
  },

  // COD998: Financiering
  financiering: {
    '1': 'Wlz', '2': 'Wlz voorheen Wlz-indiceerbaar', '3': 'Subsidieregeling', '4': 'Anders',
  },

  // COD999: Voorkeur cliënt
  voorkeurClient: {
    '2': 'PGB', '3': 'Zorg thuis (niet nader gespecificeerd)', '4': 'Verblijf',
    '5': 'VPT', '6': 'Combinatie PGB/MPT', '7': 'MPT', '8': 'VPT/PGB',
    '9': 'Verblijf/PGB', '10': 'DTV',
  },

  // COD127: WZD-verklaring
  wzdVerklaring: {
    '1': 'Opname op basis van artikel 21 is aan de orde',
    '2': 'Opname op basis van artikel 21 is niet aan de orde',
    '3': 'Niet aan de orde; er is sprake van bereidheid',
    '4': 'Niet aan de orde; er is sprake van verzet',
    '9': 'Onbekend',
  },

  // COD366: Burgerlijke staat
  burgerlijkeStaat: {
    '1': 'Ongehuwd', '2': 'Gehuwd', '4': 'Weduwe/weduwnaar',
    '5': 'Geregistreerd partner', '7': 'Achtergebleven geregistreerd partner',
    '9': 'Ongehuwd (eventueel eerder gehuwd geweest)',
  },

  // COD478: Leefeenheid (IR-versie)
  leefeenheidIR: {
    '1': 'Woont alleen en zelfstandig',
    '2': 'Woont als kind bij ouder(s)',
    '3': 'Huishouden met uitsluitend partner',
    '4': 'Huishouden met partner en kinderen',
    '5': 'Huishouden van volwassene met kinderen',
    '6': 'Ander meerpersoonshuishouden',
    '7': 'Woont in zorginstelling met verblijf',
    '9': 'Onbekend',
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

// Zorgkantoor naam lookup — COD001 (bron: informatiemodel.istandaarden.nl/iwlz/estafette/2.4/codelijsten/cod001/)
const ZK_NAMEN = {
  // Zilveren Kruis regio's (oude UZOVI-codes zorgverzekeraars)
  '3301':'Zilveren Kruis (Amsterdam)','3302':'Zilveren Kruis (Apeldoorn)',
  '3304':'Zilveren Kruis (Groningen)','3305':'Zilveren Kruis (Rotterdam)',
  '3306':'Zilveren Kruis (Kennemerland)','3307':'Zilveren Kruis (Noord-Holland Noord)',
  '3308':'Zilveren Kruis (Utrecht)','3310':'Zilveren Kruis (Zuid-Holland Noord)',
  '3311':'Zilveren Kruis (Zaanstreek/Waterland)','3313':'Zilveren Kruis (Drenthe)',
  // COD001: Zorgkantoor regiocodes
  '5501':'Zorgkantoor Groningen','5502':'Zorgkantoor Friesland',
  '5503':'Zorgkantoor Drenthe','5504':'Zorgkantoor Zwolle',
  '5505':'Zorgkantoor Twente','5506':'Zorgkantoor Apeldoorn, Zutphen e.o.',
  '5507':'Zorgkantoor Arnhem','5508':'Zorgkantoor Nijmegen',
  '5509':'Zorgkantoor Utrecht','5510':'Zorgkantoor Flevoland',
  '5511':'Zorgkantoor \'t Gooi','5512':'Zorgkantoor Noord-Holland Noord',
  '5513':'Zorgkantoor Kennemerland','5514':'Zorgkantoor Zaanstreek/Waterland',
  '5515':'Zorgkantoor Amsterdam','5516':'Zorgkantoor Amstelland en De Meerlanden',
  '5517':'Zorgkantoor Zuid-Holland Noord','5518':'Zorgkantoor Haaglanden',
  '5519':'Zorgkantoor Delft Westland Oostland','5520':'Zorgkantoor Midden-Holland',
  '5521':'Zorgkantoor Rotterdam','5523':'Zorgkantoor Zuid-Hollandse Eilanden',
  '5524':'Zorgkantoor Waardenland','5525':'Zorgkantoor Zeeland',
  '5526':'Zorgkantoor West-Brabant','5527':'Zorgkantoor Midden-Brabant',
  '5528':'Zorgkantoor Noordoost Brabant','5529':'Zorgkantoor Zuidoost-Brabant',
  '5530':'Zorgkantoor Noord- en Midden Limburg','5531':'Zorgkantoor Zuid-Limburg',
  '5532':'Zorgkantoor Midden-IJssel','5533':'Zorgkantoor Friesland',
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
