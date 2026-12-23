'use strict';
// ═══════════════════════════════════════════════════════════════════
// bronhouder-spelen.js — de sandbox speelt CIZ of het zorgkantoor
// ───────────────────────────────────────────────────────────────────
// Vervangt het CIZ-portaal en het zorgkantoor-portaal. De gebruiker kiest
// een casus en voert als bronhouder een wijziging door. De wijziging gaat
// naar het interne endpoint van het register (`/internal/graphql`, alleen
// bereikbaar binnen het Docker-netwerk, X-Internal-Secret). Het register
// verstuurt daarna zelf de notificaties (CLAUDE.md: notificaties komen uit
// de bronhouder-registers, niet uit een portaal).
//
// Het productiekoppelvlak (`/graphql` achter de PEP) wordt niet gebruikt
// en niet aangeraakt.
//
// Codelijst-waarden (gecontroleerd tegen iwlz-specs/bemiddelingsregister-1):
//   leveringsvorm   COD578  2 4 5 7 8 9
//   soortToewijzing COD165  1 3 5
//   redenIntrekking COD172  1..8
//   regierol        COD1004 1 2
//   opname          LDT_JaNee (COD 1/2)
// en tegen iwlz-specs/indicatieregister-2:
//   soortWlzindicatie COD169  1..4
//   grondslag         COD736  01..07
//   financiering      COD998  1..4
//   zzpCode           COD163  3 posities (RS010)
//   besluitnummer     LDT_Besluitnummer 1..999999999 (RS042, RS006)
//   meerzorg          LDT_JaNee 1/2
// Bedrijfsregels (BRB*) controleert het register zelf; een weigering komt
// als foutmelding terug.
// ═══════════════════════════════════════════════════════════════════

const CODES = {
  leveringsvorm:   ['2', '4', '5', '7', '8', '9'],
  soortToewijzing: ['1', '3', '5'],
  redenIntrekking: ['1', '2', '3', '4', '5', '6', '7', '8'],
  regierol:        ['1', '2'],
  opname:          ['1', '2'],
  soortWlzindicatie: ['1', '2', '3', '4'],
  grondslag:         ['01', '02', '03', '04', '05', '06', '07'],
  financiering:      ['1', '2', '3', '4'],
  meerzorg:          ['1', '2'],
  vorigeVervallen:   ['1', '2'],
};

// IRI0009: vervaldatum = de dag vóór de ingangsdatum van het nieuwe besluit.
function dagErvoor(datum) {
  const d = new Date(`${datum}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// IRI0009: alle besluiten van de cliënt zonder vervaldatum waarvan de
// einddatum (als die er is) na de vervaldatum ligt (IRG0030).
function teVervallen(indicaties, nieuwId, vervaldatum) {
  return (indicaties || []).filter((x) => x.wlzindicatieID !== nieuwId && !x.vervaldatum
    && (!x.einddatum || x.einddatum > vervaldatum));
}

const DATUM_RX = /^\d{4}-\d{2}-\d{2}$/;
const AGB_RX = /^\d{8}$/;
const UUID_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function config(env = process.env) {
  return {
    brUrl:    `${(env.BR_URL || 'http://bemiddelingsregister:3003').replace(/\/+$/, '')}/internal/graphql`,
    irUrl:    `${(env.IR_URL || 'http://indicatieregister:4001').replace(/\/+$/, '')}/internal/graphql`,
    brSecret: env.BR_INTERNAL_SECRET || 'br_internal_secret_dev',
    irSecret: env.IR_INTERNAL_SECRET || 'ir_internal_secret_dev',
  };
}

// Casus → bemiddeling uit de testdata (alleen voor de ID's; de actuele
// stand komt uit de registers).
function casusAnker(casus) {
  const br = require('./fixtures/br');
  const bem = (br.bemiddelingen || []).find((b) => b.casus === casus);
  if (!bem) return null;
  return {
    casus,
    bemiddelingID:  bem.bemiddelingID,
    wlzIndicatieID: bem.wlzIndicatieID,
    uzovi:          String(bem.verantwoordelijkZorgkantoor),
    client:         bem._client ? { naam: bem._client.naam, bsn: bem._client.bsn } : null,
  };
}

async function gql(url, secret, query, variables, extraHeaders = {}, fetchImpl = fetch) {
  const r = await fetchImpl(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-internal-secret': secret, ...extraHeaders },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json().catch(() => ({}));
  if (j.errors && j.errors.length) {
    const e = new Error(j.errors.map((x) => x.message).join('; '));
    e.status = 422;
    throw e;
  }
  if (!r.ok) {
    const e = new Error(`HTTP ${r.status} van het register`);
    e.status = 502;
    throw e;
  }
  return j.data || {};
}

const Q_BEMIDDELING = `query($id: UUID!) {
  bemiddelingByWlzIndicatieId(wlzIndicatieID: $id) {
    bemiddelingID wlzIndicatieID verantwoordelijkZorgkantoor verantwoordelijkheidIngangsdatum
    bemiddelingspecificatie {
      bemiddelingspecificatieID leveringsvorm zzpCode toewijzingIngangsdatum toewijzingEinddatum
      instelling uitvoerendZorgkantoor percentage opname soortToewijzing redenIntrekking vaststellingMoment
    }
    regiehouder { regiehouderID instelling regierol ingangsdatum einddatum }
  }
}`;

const Q_INDICATIES_CLIENT = `query($bsn: String!) {
  wlzIndicatie(where: { bsn: { eq: $bsn } }) {
    wlzindicatieID besluitnummer afgiftedatum ingangsdatum einddatum vervaldatum
    geindiceerdZorgzwaartepakket { zzpCode }
  }
}`;

const Q_INDICATIE = `query($id: UUID!) {
  wlzIndicatie(where: { wlzindicatieID: { eq: $id } }) {
    wlzindicatieID bsn initieelVerantwoordelijkZorgkantoor besluitnummer soortWlzindicatie afgiftedatum ingangsdatum einddatum vervaldatum meerzorg
    geindiceerdZorgzwaartepakket { zzpCode ingangsdatum einddatum instellingVoorkeur }
  }
}`;

function fout(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

function eis(cond, message) {
  if (!cond) throw fout(400, message);
}

// Zet het notificatie-adres van geregistreerde zorgaanbieders om naar hun
// eigen software (zoals /api/opvang/run en /api/reis/start dat doen), zodat
// de notificatie van het register daar aankomt. Niet-geregistreerde AGB's
// blijven bij het ontvangstpunt van de sandbox.
async function standaardSchakelaar(agbs, env = process.env) {
  const modusStore = require('./modus-store');
  const modusSchakelaar = require('./modus-schakelaar');
  const adresboekUrl = env.ADRESBOEK_URL || 'http://adresboek:4000';
  const omgezet = [];
  for (const agb of agbs) {
    const doelen = modusStore.getExternDoelen(agb);
    if (!doelen || !doelen.externNotificatieEndpoint) continue;
    await modusSchakelaar.schakelNaarExtern(agb, { adresboekUrl });
    omgezet.push(agb);
  }
  return omgezet;
}

function maakBronhouder({ env = process.env, fetchImpl = fetch, schakelaar = standaardSchakelaar } = {}) {
  const cfg = config(env);
  const br = (query, variables, uzovi) =>
    gql(cfg.brUrl, cfg.brSecret, query, variables, uzovi ? { 'x-uzovi': uzovi } : {}, fetchImpl);
  const ir = (query, variables) => gql(cfg.irUrl, cfg.irSecret, query, variables, {}, fetchImpl);

  function anker(casus) {
    const a = casusAnker(casus);
    if (!a) throw fout(404, `Onbekende casus '${casus}'`);
    return a;
  }

  // Werkt de gebruiker op een andere indicatie dan die van de casus (bijv.
  // een herindicatie die hier als CIZ is vastgelegd), dan moet die van
  // dezelfde cliënt zijn. De bemiddeling erbij komt uit het BR.
  async function kiesIndicatie(a, id) {
    if (!id || id === a.wlzIndicatieID) return a;
    eis(UUID_RX.test(id), '`wlzIndicatieID` is geen UUID');
    const ind = ((await ir(Q_INDICATIE, { id })).wlzIndicatie || [])[0];
    if (!ind || !a.client || ind.bsn !== a.client.bsn) {
      throw fout(404, 'Deze indicatie hoort niet bij de cliënt van de casus');
    }
    const bem = (await br(Q_BEMIDDELING, { id }, a.uzovi)).bemiddelingByWlzIndicatieId;
    return { ...a, wlzIndicatieID: id, bemiddelingID: bem ? bem.bemiddelingID : null, gekozenIndicatie: ind };
  }

  async function stand(casus, indicatieId) {
    const a = await kiesIndicatie(anker(casus), indicatieId);
    const [b, i, alle] = await Promise.all([
      br(Q_BEMIDDELING, { id: a.wlzIndicatieID }, a.uzovi),
      ir(Q_INDICATIE, { id: a.wlzIndicatieID }),
      a.client?.bsn ? ir(Q_INDICATIES_CLIENT, { bsn: a.client.bsn }) : { wlzIndicatie: [] },
    ]);
    // Andere indicatiebesluiten van dezelfde cliënt (bijv. een herindicatie
    // die je hier als CIZ hebt vastgelegd), nieuwste besluit eerst.
    const overige = (alle.wlzIndicatie || [])
      .filter((x) => x.wlzindicatieID !== a.wlzIndicatieID)
      .sort((x, y) => Number(y.besluitnummer) - Number(x.besluitnummer));
    const { gekozenIndicatie, ...kern } = a;
    return { ...kern, ankerWlzIndicatieID: casusAnker(casus).wlzIndicatieID,
             bemiddeling: b.bemiddelingByWlzIndicatieId || null,
             indicatie: (i.wlzIndicatie || [])[0] || null, overigeIndicaties: overige };
  }

  // Controleert dat een bemiddelingspecificatie bij deze casus hoort.
  async function eigenSpec(a, id) {
    eisBemiddeling(a);
    eis(UUID_RX.test(id || ''), '`bemiddelingspecificatieID` ontbreekt of is geen UUID');
    const b = (await br(Q_BEMIDDELING, { id: a.wlzIndicatieID }, a.uzovi)).bemiddelingByWlzIndicatieId;
    const spec = b && (b.bemiddelingspecificatie || []).find((s) => s.bemiddelingspecificatieID === id);
    if (!spec) throw fout(404, 'Deze toewijzing hoort niet bij de gekozen casus');
    return spec;
  }

  // Na de invoercontrole, vóór de mutatie: zorgaanbieders die de
  // notificatie (kunnen) krijgen zijn de gekozen AGB en de zorgaanbieders
  // met een toewijzing in de casus (informatieve notificaties, BRB0015b).
  async function schakelBetrokkenen(a, extraAgb) {
    const b = (await br(Q_BEMIDDELING, { id: a.wlzIndicatieID }, a.uzovi)).bemiddelingByWlzIndicatieId;
    const agbs = new Set((b?.bemiddelingspecificatie || []).map((x) => x.instelling).filter(Boolean));
    if (AGB_RX.test(extraAgb || '')) agbs.add(extraAgb);
    a.jouwSoftware = await schakelaar([...agbs], env);
  }

  // Zorgkantoor-acties op een toewijzing of regiehouder hebben een
  // bemiddeling nodig voor de gekozen indicatie.
  function eisBemiddeling(a) {
    if (!a.bemiddelingID) {
      throw fout(409, 'Voor deze indicatie is nog geen bemiddeling. Kies eerst "Bemiddeling aanmaken".');
    }
  }

  const acties = {
    // ── Zorgkantoor (bronhouder Bemiddelingsregister) ──────────────
    // BRB0013: na de notificatie van een nieuw indicatiebesluit legt het
    // zorgkantoor de ingang van een nieuwe verantwoordelijkheid vast.
    // BRG0019: verantwoordelijkheidIngangsdatum = afgiftedatum van de
    // indicatie (geen overdracht). Hier geen notificatie: de spec kent er
    // geen voor een nieuwe bemiddeling.
    async 'zk/bemiddeling'(a) {
      if (a.bemiddelingID) throw fout(409, 'Voor deze indicatie bestaat al een bemiddeling');
      const ind = a.gekozenIndicatie
        || ((await ir(Q_INDICATIE, { id: a.wlzIndicatieID })).wlzIndicatie || [])[0];
      if (!ind) throw fout(404, 'Indicatie niet gevonden in het Indicatieregister');
      if (ind.initieelVerantwoordelijkZorgkantoor !== a.uzovi) {
        throw fout(422, `Zorgkantoor ${a.uzovi} is niet het initieel verantwoordelijk zorgkantoor van deze indicatie (${ind.initieelVerantwoordelijkZorgkantoor})`);
      }
      const d = await br(`mutation($input: MaakBemiddelingInput!) {
        bemiddelingAanmaken(input: $input) { bemiddelingID wlzIndicatieID verantwoordelijkheidIngangsdatum }
      }`, { input: { bsn: a.client.bsn, wlzIndicatieID: a.wlzIndicatieID,
                     verantwoordelijkZorgkantoor: a.uzovi,
                     verantwoordelijkheidIngangsdatum: ind.afgiftedatum } }, a.uzovi);
      return { resultaat: d.bemiddelingAanmaken, notificatie: null };
    },

    async 'zk/toewijzing'(a, b) {
      eisBemiddeling(a);
      eis(AGB_RX.test(b.instelling || ''), 'AGB zorgaanbieder moet een AGB-code van 8 cijfers zijn');
      eis(CODES.leveringsvorm.includes(b.leveringsvorm), '`leveringsvorm` moet een waarde uit COD578 zijn');
      eis(/^\d{3}$/.test(b.zzpCode || ''), '`zzpCode` moet een zorgprofiel van 3 cijfers zijn (COD163)');
      eis(CODES.soortToewijzing.includes(b.soortToewijzing), '`soortToewijzing` moet een waarde uit COD165 zijn');
      eis(DATUM_RX.test(b.toewijzingIngangsdatum || ''), '`toewijzingIngangsdatum` moet een datum (JJJJ-MM-DD) zijn');
      if (b.opname != null && b.opname !== '') eis(CODES.opname.includes(b.opname), '`opname` moet 1 (ja) of 2 (nee) zijn');
      const input = {
        bemiddelingID:          a.bemiddelingID,
        leveringsvorm:          b.leveringsvorm,
        zzpCode:                b.zzpCode,
        toewijzingIngangsdatum: b.toewijzingIngangsdatum,
        instelling:             b.instelling,
        uitvoerendZorgkantoor:  a.uzovi,
        soortToewijzing:        b.soortToewijzing,
        percentage:             b.percentage != null && b.percentage !== '' ? Number(b.percentage) : 10000,
        opname:                 b.opname || null,
        vaststellingMoment:     new Date().toISOString(),
      };
      await schakelBetrokkenen(a, b.instelling);
      const d = await br(`mutation($input: RegistreerToewijzingInput!) {
        bemiddelingspecificatieAanmaken(input: $input) { bemiddelingspecificatieID instelling toewijzingIngangsdatum }
      }`, { input }, a.uzovi);
      return { resultaat: d.bemiddelingspecificatieAanmaken, notificatie: 'NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER' };
    },

    async 'zk/wijzigen'(a, b) {
      await eigenSpec(a, b.bemiddelingspecificatieID);
      const input = {};
      if (b.percentage != null && b.percentage !== '') {
        eis(/^\d+$/.test(String(b.percentage)), '`percentage` moet een geheel getal zijn (10000 = 100%)');
        input.percentage = Number(b.percentage);
      }
      if (b.opname != null && b.opname !== '') {
        eis(CODES.opname.includes(b.opname), '`opname` moet 1 (ja) of 2 (nee) zijn');
        input.opname = b.opname;
      }
      eis(Object.keys(input).length > 0, 'Geef minstens een nieuw percentage of opname op');
      await schakelBetrokkenen(a);
      const d = await br(`mutation($id: UUID!, $input: BemiddelingspecificatieBijwerkenInput!) {
        bemiddelingspecificatieBijwerken(bemiddelingspecificatieID: $id, input: $input) { bemiddelingspecificatieID percentage opname }
      }`, { id: b.bemiddelingspecificatieID, input }, a.uzovi);
      return { resultaat: d.bemiddelingspecificatieBijwerken, notificatie: 'GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER' };
    },

    async 'zk/beeindigen'(a, b) {
      await eigenSpec(a, b.bemiddelingspecificatieID);
      eis(DATUM_RX.test(b.toewijzingEinddatum || ''), '`toewijzingEinddatum` moet een datum (JJJJ-MM-DD) zijn');
      eis(CODES.redenIntrekking.includes(b.redenIntrekking), '`redenIntrekking` moet een waarde uit COD172 zijn');
      await schakelBetrokkenen(a);
      const d = await br(`mutation($id: UUID!, $input: ToewijzingBeeindigInput!) {
        toewijzingBeeindigen(bemiddelingspecificatieID: $id, input: $input) { bemiddelingspecificatieID toewijzingEinddatum redenIntrekking }
      }`, { id: b.bemiddelingspecificatieID,
            input: { toewijzingEinddatum: b.toewijzingEinddatum, redenIntrekking: b.redenIntrekking } }, a.uzovi);
      return { resultaat: d.toewijzingBeeindigen, notificatie: 'GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER' };
    },

    async 'zk/verwijderen'(a, b) {
      await eigenSpec(a, b.bemiddelingspecificatieID);
      await schakelBetrokkenen(a);
      const d = await br(`mutation($id: UUID!) { bemiddelingspecificatieVerwijderen(bemiddelingspecificatieID: $id) }`,
        { id: b.bemiddelingspecificatieID }, a.uzovi);
      return { resultaat: { verwijderd: d.bemiddelingspecificatieVerwijderen === true },
               notificatie: 'VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER' };
    },

    async 'zk/regiehouder'(a, b) {
      eisBemiddeling(a);
      eis(AGB_RX.test(b.instelling || ''), 'AGB zorgaanbieder moet een AGB-code van 8 cijfers zijn');
      eis(CODES.regierol.includes(b.regierol), '`regierol` moet een waarde uit COD1004 zijn');
      eis(DATUM_RX.test(b.ingangsdatum || ''), '`ingangsdatum` moet een datum (JJJJ-MM-DD) zijn');
      await schakelBetrokkenen(a, b.instelling);
      const d = await br(`mutation($input: RegistreerRegiehouderInput!) {
        regiehouderVastleggen(input: $input) { regiehouderID instelling regierol ingangsdatum }
      }`, { input: { bemiddelingID: a.bemiddelingID, instelling: b.instelling, regierol: b.regierol,
                     ingangsdatum: b.ingangsdatum } }, a.uzovi);
      return { resultaat: d.regiehouderVastleggen, notificatie: 'NIEUWE_REGIEHOUDER_ZORGAANBIEDER' };
    },

    // ── CIZ (bronhouder Indicatieregister) ─────────────────────────
    // Nieuw indicatiebesluit voor de cliënt van de casus (bijv. een
    // herindicatie). Het IR stuurt NIEUWE_INDICATIE_ZORGKANTOOR naar het
    // initieel verantwoordelijk zorgkantoor: het zorgkantoor van de casus.
    async 'ciz/nieuw'(a, b) {
      eis(a.client && a.client.bsn, 'Deze casus heeft geen cliënt met BSN');
      const besluitnummer = Number(b.besluitnummer);
      eis(/^\d+$/.test(String(b.besluitnummer || '')) && besluitnummer >= 1 && besluitnummer <= 999999999,
        '`besluitnummer` moet een geheel getal van 1 tot en met 999999999 zijn');
      const soort = b.soortWlzindicatie || '1';
      eis(CODES.soortWlzindicatie.includes(soort), '`soortWlzindicatie` moet een waarde uit COD169 zijn');
      eis(DATUM_RX.test(b.afgiftedatum || ''), '`afgiftedatum` moet een datum (JJJJ-MM-DD) zijn');
      eis(DATUM_RX.test(b.ingangsdatum || ''), '`ingangsdatum` moet een datum (JJJJ-MM-DD) zijn');
      if (b.einddatum) {
        eis(DATUM_RX.test(b.einddatum), '`einddatum` moet een datum (JJJJ-MM-DD) zijn');
        eis(b.einddatum >= b.ingangsdatum, '`einddatum` mag niet vóór de ingangsdatum liggen (GGR0013)');
      }
      if (b.meerzorg) eis(CODES.meerzorg.includes(b.meerzorg), '`meerzorg` moet 1 (ja) of 2 (nee) zijn');
      if (b.vorigeVervallen) eis(CODES.vorigeVervallen.includes(b.vorigeVervallen), '`vorigeVervallen` moet 1 (ja) of 2 (nee) zijn');
      eis(CODES.grondslag.includes(b.grondslag), '`grondslag` moet een waarde uit COD736 zijn');
      eis(/^\d{3}$/.test(b.zzpCode || ''), '`zzpCode` moet een zorgprofiel van 3 cijfers zijn (COD163)');
      const financiering = b.financiering || '1';
      eis(CODES.financiering.includes(financiering), '`financiering` moet een waarde uit COD998 zijn');

      const indicatie = {
        besluitnummer, soortWlzindicatie: soort, afgiftedatum: b.afgiftedatum, ingangsdatum: b.ingangsdatum,
        initieelVerantwoordelijkZorgkantoor: a.uzovi,
      };
      if (b.einddatum) indicatie.einddatum = b.einddatum;
      if (b.meerzorg) indicatie.meerzorg = b.meerzorg;
      // IRG0025: het zorgzwaartepakket begint op de ingangsdatum van de indicatie.
      const zzp = { zzpCode: b.zzpCode, ingangsdatum: b.ingangsdatum, financiering };
      if (b.einddatum) zzp.einddatum = b.einddatum;

      const d = await ir(`mutation($input: IndicatieDossierInput!) {
        indicatieAanmaken(input: $input) { succes foutmelding indicatie { wlzindicatieID besluitnummer } }
      }`, { input: {
        client: { bsn: a.client.bsn },
        indicatie,
        grondslagen: [{ grondslag: b.grondslag, volgorde: 1 }],
        zzps: [zzp],
      } });
      const r = d.indicatieAanmaken || {};
      if (r.succes !== true) throw fout(422, r.foutmelding || 'Het Indicatieregister weigerde het besluit');
      const resultaat = { succes: true, ...(r.indicatie || {}) };
      const notificaties = ['NIEUWE_INDICATIE_ZORGKANTOOR'];

      // Herindicatie in één stap (IRB0032, IRI0009): de eerdere besluiten
      // laten vervallen. Het nieuwe besluit staat er al; lukt het vervallen
      // niet, dan meldt het resultaat dat per besluit.
      if (b.vorigeVervallen === '1') {
        const vervaldatum = dagErvoor(b.ingangsdatum);
        const alle = (await ir(Q_INDICATIES_CLIENT, { bsn: a.client.bsn })).wlzIndicatie || [];
        resultaat.vervallen = [];
        for (const oud of teVervallen(alle, resultaat.wlzindicatieID, vervaldatum)) {
          const v = (await ir(`mutation($id: UUID!, $datum: Date!) {
            vervaldatumRegistreren(wlzindicatieID: $id, vervaldatum: $datum) { succes foutmelding }
          }`, { id: oud.wlzindicatieID, datum: vervaldatum })).vervaldatumRegistreren || {};
          resultaat.vervallen.push({ wlzindicatieID: oud.wlzindicatieID, besluitnummer: oud.besluitnummer,
            vervaldatum, succes: v.succes === true, foutmelding: v.foutmelding || null });
        }
        if (resultaat.vervallen.some((x) => x.succes)) notificaties.push('VERVALLEN_INDICATIE_ZORGKANTOOR');
      }
      return { resultaat, notificatie: notificaties.join(' en '), notificaties };
    },

    async 'ciz/vervallen'(a, b) {
      eis(DATUM_RX.test(b.vervaldatum || ''), '`vervaldatum` moet een datum (JJJJ-MM-DD) zijn');
      const d = await ir(`mutation($id: UUID!, $datum: Date!) {
        vervaldatumRegistreren(wlzindicatieID: $id, vervaldatum: $datum) { succes foutmelding }
      }`, { id: a.wlzIndicatieID, datum: b.vervaldatum });
      // IR meldt een weigering (bijv. IRB0032: vervaldatum al geregistreerd)
      // in het resultaat, niet als GraphQL-fout.
      const r = d.vervaldatumRegistreren || {};
      if (r.succes !== true) throw fout(422, r.foutmelding || 'Het Indicatieregister weigerde de wijziging');
      return { resultaat: { succes: true }, notificatie: 'VERVALLEN_INDICATIE_ZORGKANTOOR' };
    },
  };

  async function voerUit(actie, body = {}) {
    const fn = acties[actie];
    if (!fn) throw fout(404, `Onbekende actie '${actie}'`);
    eis(typeof body.casus === 'string' && body.casus, '`casus` ontbreekt');
    const a = await kiesIndicatie(anker(body.casus), body.wlzIndicatieID);
    a.jouwSoftware = [];
    const uit = await fn(a, body);
    return { actie, casus: a.casus, rol: actie.startsWith('ciz/') ? 'CIZ' : `Zorgkantoor ${a.uzovi}`,
             jouwSoftware: a.jouwSoftware, ...uit };
  }

  return { stand, voerUit, acties: Object.keys(acties) };
}

function mount(app, opts = {}) {
  const b = maakBronhouder(opts);
  const stuur = (res, err) =>
    res.status(err.status || 500).json({ error: err.message || String(err) });

  app.get('/api/bronhouder-spelen/casus/:casus', async (req, res) => {
    try { res.json(await b.stand(req.params.casus, req.query.indicatie)); } catch (err) { stuur(res, err); }
  });
  app.post('/api/bronhouder-spelen/:rol/:actie', async (req, res) => {
    try { res.json(await b.voerUit(`${req.params.rol}/${req.params.actie}`, req.body || {})); }
    catch (err) { stuur(res, err); }
  });
  return b;
}

module.exports = { mount, maakBronhouder, casusAnker, CODES, standaardSchakelaar, dagErvoor, teVervallen };
