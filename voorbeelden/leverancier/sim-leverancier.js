'use strict';
// Voorbeeld-leverancier: minimale zorgaanbieder-software die tegen de
// sandbox test. Geen productiecode; bedoeld om te laten zien wat je
// software moet doen.
// - Ontvangt notificaties op http://localhost:9876/notificatie (andere poort: PORT=...)
// - Leest het gedownloade test-adresboek voor PEP-URL en audience
// - Vraagt per register een token aan en raadpleegt via de PEP:
//   QBR-0001-ZA → QBR-0003-ZA/QBR-0002-ZA → QIR-0002-ZA
//   en bij een notificatie over een regiehouder: QBR-0009-ZAr
// Zelfstandig: alleen Node 18+ nodig, geen npm-pakketten en geen andere
// bestanden uit de sandbox. Het script kan dus overal staan.
// Gebruik: node sim-leverancier.js <AGB> <adresboek.json>
// Zie README.md in deze map.
const http = require('http');
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const AGB = process.argv[2] || '09090001';
const PORT = Number(process.env.PORT || 9876);
let adresboek = null; // wordt in main() ingelezen
const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);

function record(id) {
  const r = adresboek.electronicServices.find((s) => s.gegevensdienstId === id);
  if (!r) throw new Error(`adresboek mist ${id}`);
  return {
    pep: r.authorizationEndpoint.authorizationEndpointuri,
    token: r.tokenEndpoint.tokenEndpointuri,
    audience: r.systeemrollen[0].resourceEndpoint.resourceEndpointuri,
  };
}

const SCOPES = {
  br: 'registers/wlzbemiddelingsregister/bemiddelingen/bemiddeling:read',
  ir: 'registers/wlzindicatieregister/indicaties/indicatie:read',
};

async function token(reg, rec) {
  const r = await fetch(rec.token, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-client-id': 'voorbeeld-leverancier' },
    body: JSON.stringify({ grant_type: 'client_credentials', scope: SCOPES[reg], audience: rec.audience,
      access_token: { sub: `agbcode:${AGB}` } }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(`token ${reg}: ${JSON.stringify(j)}`);
  return j.access_token;
}

async function vraag(reg, rec, query, variables) {
  const t = await token(reg, rec);
  const r = await fetch(rec.pep, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${t}`,
      'x-b3-traceid': crypto.randomBytes(16).toString('hex'), 'x-b3-spanid': crypto.randomBytes(8).toString('hex'), 'x-b3-sampled': '1' },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json().catch(() => ({}));
  log(`  ${reg} → ${rec.pep} [aud ${rec.audience}] HTTP ${r.status}`, j.errors ? JSON.stringify(j.errors).slice(0, 200) : '');
  return j.data || {};
}

function dagAmsterdam(ts) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date(ts));
}

// UCBR-0002_3: de overlappende bemiddelingspecificaties. Heeft de eigen
// toewijzing een einddatum, dan QBR-0002-ZA (met $toewijzingEinddatum),
// anders QBR-0003-ZA.
async function overlappend(br, bsId, eigen, soort) {
  const v = { bemiddelingspecificatieID: bsId, instelling: AGB, toewijzingIngangsdatum: eigen.toewijzingIngangsdatum,
    vaststellingMoment: eigen.vaststellingMoment, dagVaststellingMoment: dagAmsterdam(eigen.vaststellingMoment) };
  let q = QBR_0003_ZA, naam = 'QBR-0003-ZA';
  if (eigen.toewijzingEinddatum) { q = QBR_0002_ZA; naam = 'QBR-0002-ZA'; v.toewijzingEinddatum = eigen.toewijzingEinddatum; }
  const d = await vraag('br', br, q, v);
  log(`  ${naam} (${soort}):`, (d.bemiddelingspecificatie || []).length, 'resultaat');
}

async function verwerk(payload) {
  const recordID = payload?.subjectList?.[0]?.recordID || '';
  log('notificatie', payload.eventType, recordID);
  // Notificatie over een regiehouder (recordID Regiehouder/{UUID}):
  // QBR-0009-ZAr met het regiehouderID en het eigen AGB.
  const rh = recordID.match(/^Regiehouder\/(.+)$/i);
  if (rh) {
    if (payload.afzenderIDType !== 'UZOVI' || !/^\d{4}$/.test(payload.afzenderID || '')) {
      log('  afzender is geen zorgkantoor (UZOVI); niets te doen'); return;
    }
    const brRh = record(`${payload.afzenderID}_REGISTER_TST`);
    const d = await vraag('br', brRh, QBR_0009_ZAr, { regiehouderID: rh[1], instelling: AGB });
    const r = d.regiehouder?.[0];
    log('  QBR-0009-ZAr:', r ? `gevonden, regierol ${r.regierol}` : 'LEEG');
    return;
  }
  const m = recordID.match(/Bemiddelingspecificatie\/(.+)$/i) || recordID.match(/^([0-9a-f-]{36})$/i);
  if (!m) { log('  geen bemiddelingspecificatie in recordID; niets te doen'); return; }
  const bsId = m[1];
  // Het Bemiddelingsregister-record hoort bij het zorgkantoor dat de
  // notificatie stuurt: afzenderID (UZOVI) → {UZOVI}_REGISTER_TST.
  if (payload.afzenderIDType !== 'UZOVI' || !/^\d{4}$/.test(payload.afzenderID || '')) {
    log('  afzender is geen zorgkantoor (UZOVI); niets te doen'); return;
  }
  const br = record(`${payload.afzenderID}_REGISTER_TST`);
  const ir = record('CIZ_REGISTER_TST');
  if (/INFORMATIEVE/.test(payload.eventType || '')) {
    // Informatief: alleen QBR-0003-ZA. De variabelen komen bij een echte
    // leverancier uit de eigen administratie; de simulator haalt ze buiten
    // de opvang om op (gewone PEP-route /br/graphql).
    const eigen = { ...br, pep: br.pep.replace('/br-opvang/', '/br/') };
    const d0 = await vraag('br', eigen, QBR_0001_ZA, { bemiddelingspecificatieID: bsId, instelling: AGB });
    const b0 = d0.bemiddelingspecificatie?.[0];
    if (!b0) { log('  eigen administratie: niets gevonden'); return; }
    await overlappend(br, bsId, b0, 'informatief');
    return;
  }
  const d1 = await vraag('br', br, QBR_0001_ZA, { bemiddelingspecificatieID: bsId, instelling: AGB });
  const bs = d1.bemiddelingspecificatie?.[0];
  log('  QBR-0001-ZA:', bs ? `gevonden, wlzIndicatieID ${bs.bemiddeling?.wlzIndicatieID}` : 'LEEG');
  if (!bs) return;
  await overlappend(br, bsId, bs, 'eigen');
  const d3 = await vraag('ir', ir, QIR_0002_ZA, { wlzIndicatieID: bs.bemiddeling.wlzIndicatieID });
  log('  QIR-0002-ZA:', (d3.wlzIndicatie || []).length, 'resultaat');
}

function main() {
  adresboek = JSON.parse(fs.readFileSync(process.argv[3] || path.join(process.cwd(), 'adresboek.json'), 'utf8'));
  http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      let j = {};
      try { j = JSON.parse(body || '{}'); } catch (_) { /* leeg */ }
      const payload = j.variables?.notificatieInput || j.variables || j;
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ data: { zendNotificatie: { notificatieID: `sim-${Date.now()}` } } }));
      verwerk(payload).catch((e) => log('FOUT', e.message));
    });
  }).listen(PORT, () => log(`voorbeeld-leverancier AGB ${AGB} luistert op :${PORT}/notificatie`));
}

// ---------------------------------------------------------------------------
// Query-teksten, letterlijk overgenomen uit de iStandaarden-templates
// (zelfde tekst als de voorbeeldflows van het developer-portaal; een test
// in de sandbox bewaakt dat ze gelijk blijven).
// ---------------------------------------------------------------------------

const QBR_0001_ZA = `query Bemiddelingspecificatie(
  $bemiddelingspecificatieID: UUID!
  $instelling: String!
) {
  bemiddelingspecificatie(
    where: {
      bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }
      instelling: { eq: $instelling }
    }
  ) {
    bemiddelingspecificatieID
    leveringsvorm
    zzpCode
    toewijzingIngangsdatum
    toewijzingEinddatum
    instelling
    uitvoerendZorgkantoor
    vaststellingMoment
    percentage
    opname
    redenIntrekking
    etmalen
    instellingBestemming
    soortToewijzing
    bemiddeling {
      bemiddelingID
      wlzIndicatieID
      verantwoordelijkZorgkantoor
      verantwoordelijkheidIngangsdatum
      verantwoordelijkheidEinddatum
      client {
        bsn
        clientID
        taal
        communicatievorm
        huisarts
        leefeenheid
      }
    }
  }
}`;

const QBR_0003_ZA = `query Bemiddelingspecificatie(
  $bemiddelingspecificatieID: UUID!
  $instelling: String!
  $toewijzingIngangsdatum: Date!
  $vaststellingMoment: DateTime!
  $dagVaststellingMoment: Date!
) {
  bemiddelingspecificatie(
    where: {
      bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }
      instelling: { eq: $instelling }
      toewijzingIngangsdatum: { eq: $toewijzingIngangsdatum }
      vaststellingMoment: { eq: $vaststellingMoment }
      toewijzingEinddatum: { eq: null }
    }
  ) {
    bemiddelingspecificatieID
    leveringsvorm
    zzpCode
    toewijzingIngangsdatum
    toewijzingEinddatum
    instelling
    uitvoerendZorgkantoor
    vaststellingMoment
    percentage
    opname
    redenIntrekking
    etmalen
    instellingBestemming
    soortToewijzing
    bemiddeling {
      bemiddelingID
      wlzIndicatieID
      verantwoordelijkZorgkantoor
      verantwoordelijkheidIngangsdatum
      verantwoordelijkheidEinddatum
      client {
        bsn
        contactpersoon(
          where: {
            and: [
              {
                or: [
                  { einddatum: { eq: null } }
                  { einddatum: { gte: $toewijzingIngangsdatum } }
                  { einddatum: { gte: $dagVaststellingMoment } }
                ]
              }
            ]
          }
        ) {
          contactpersoonID
          relatienummer
          volgorde
          soortRelatie
          rol
          relatie
          geslachtsnaam
          voorvoegselGeslachtsnaam
          partnernaam
          voorvoegselPartnernaam
          voornamen
          voorletters
          roepnaam
          naamgebruik
          geslacht
          geboortedatum
          geboortedatumgebruik
          ingangsdatum
          einddatum
          contactgegevens(
            where: {
              and:  [
                {
                  or: [
                    { einddatum: { eq: null } }
                    { einddatum: { gte: $toewijzingIngangsdatum } }
                    { einddatum: { gte: $dagVaststellingMoment } }
                  ]
                }
              ]
            }
          ) {
            contactpersoonContactgegevensID
            adressoort
            straatnaam
            huisnummer
            huisletter
            huisnummertoevoeging
            postcode
            plaatsnaam
            land
            aanduidingWoonadres
            emailadres
            telefoonnummer01
            landnummer01
            telefoonnummer02
            landnummer02
            ingangsdatum
            einddatum
          }
        }
        leefeenheid
        huisarts
        communicatievorm
        taal
        contactgegevens(
          where: {
            and: [
              {
                or: [
                  { einddatum: { eq: null } }
                  { einddatum: { gte: $toewijzingIngangsdatum } }
                  { einddatum: { gte: $dagVaststellingMoment } }
                ]
              }
            ]
          }
        ) {
          clientContactgegevensID
          adressoort
          straatnaam
          huisnummer
          huisletter
          huisnummertoevoeging
          postcode
          plaatsnaam
          land
          aanduidingWoonadres
          emailadres
          telefoonnummer01
          landnummer01
          telefoonnummer02
          landnummer02
          ingangsdatum
          einddatum
        }
        clientID
      }
      bemiddelingspecificatie(
        where: {
          and: [
            {
              or: [
                { toewijzingEinddatum: { eq: null } }
                { toewijzingEinddatum: { gte: $toewijzingIngangsdatum } }
                { toewijzingEinddatum: { gte: $dagVaststellingMoment } }
              ]
            }
          ]
        }
      ) {
        bemiddelingspecificatieID
        leveringsvorm
        zzpCode
        toewijzingIngangsdatum
        toewijzingEinddatum
        instelling
        uitvoerendZorgkantoor
        vaststellingMoment
        percentage
        opname
        redenIntrekking
        etmalen
        instellingBestemming
        soortToewijzing
      }
      regiehouder(
          where: {
            and: [
              {
                or: [
                  { einddatum: { eq: null } }
                  { einddatum: { gte: $toewijzingIngangsdatum } }
                  { einddatum: { gte: $dagVaststellingMoment } }
                ]
              }
            ]
          }
        ) {
          regiehouderID
          instelling
          ingangsdatum
          einddatum
          regierol
        }
    }
  }
}`;

const QBR_0002_ZA = `query Bemiddelingspecificatie(
  $bemiddelingspecificatieID: UUID!
  $instelling: String!
  $toewijzingIngangsdatum: Date!
  $vaststellingMoment: DateTime!
  $dagVaststellingMoment: Date!
  $toewijzingEinddatum: Date!
) {
  bemiddelingspecificatie(
    where: {
      bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }
      instelling: { eq: $instelling }
      toewijzingIngangsdatum: { eq: $toewijzingIngangsdatum }
      vaststellingMoment: { eq: $vaststellingMoment }
      toewijzingEinddatum: { eq: $toewijzingEinddatum }
    }
  ) {
    bemiddelingspecificatieID
    leveringsvorm
    zzpCode
    toewijzingIngangsdatum
    toewijzingEinddatum
    instelling
    uitvoerendZorgkantoor
    vaststellingMoment
    percentage
    opname
    redenIntrekking
    etmalen
    instellingBestemming
    soortToewijzing
    bemiddeling {
      bemiddelingID
      wlzIndicatieID
      verantwoordelijkZorgkantoor
      verantwoordelijkheidIngangsdatum
      verantwoordelijkheidEinddatum
      client {
        bsn
        contactpersoon(
          where: {
            and: [
              {
                or: [
                  { einddatum: { eq: null } }
                  { einddatum: { gte: $toewijzingIngangsdatum } }
                  { einddatum: { gte: $dagVaststellingMoment } }
                ]
              }
              { ingangsdatum: { ngt: $toewijzingEinddatum } }
            ]
          }
        ) {
          contactpersoonID
          relatienummer
          volgorde
          soortRelatie
          rol
          relatie
          geslachtsnaam
          voorvoegselGeslachtsnaam
          partnernaam
          voorvoegselPartnernaam
          voornamen
          voorletters
          roepnaam
          naamgebruik
          geslacht
          geboortedatum
          geboortedatumgebruik
          ingangsdatum
          einddatum
          contactgegevens(
            where: {
              and: [
                {
                  or: [
                    { einddatum: { eq: null } }
                    { einddatum: { gte: $toewijzingIngangsdatum } }
                    { einddatum: { gte: $dagVaststellingMoment } }
                  ]
                }
                { ingangsdatum: { ngt: $toewijzingEinddatum } }
              ]
            }
          ) {
            contactpersoonContactgegevensID
            adressoort
            straatnaam
            huisnummer
            huisletter
            huisnummertoevoeging
            postcode
            plaatsnaam
            land
            aanduidingWoonadres
            emailadres
            telefoonnummer01
            landnummer01
            telefoonnummer02
            landnummer02
            ingangsdatum
            einddatum
          }
        }
        leefeenheid
        huisarts
        communicatievorm
        taal
        contactgegevens(
          where: {
            and: [
              {
                or: [
                  { einddatum: { eq: null } }
                  { einddatum: { gte: $toewijzingIngangsdatum } }
                  { einddatum: { gte: $dagVaststellingMoment } }
                ]
              }
              { ingangsdatum: { ngt: $toewijzingEinddatum } }
            ]
          }
        ) {
          clientContactgegevensID
          adressoort
          straatnaam
          huisnummer
          huisletter
          huisnummertoevoeging
          postcode
          plaatsnaam
          land
          aanduidingWoonadres
          emailadres
          telefoonnummer01
          landnummer01
          telefoonnummer02
          landnummer02
          ingangsdatum
          einddatum
        }
        clientID
      }
      bemiddelingspecificatie(
        where: {
          and: [
            {
              or: [
                { toewijzingEinddatum: { eq: null } }
                { toewijzingEinddatum: { gte: $toewijzingIngangsdatum } }
                { toewijzingEinddatum: { gte: $dagVaststellingMoment } }
              ]
            }
            { toewijzingIngangsdatum: { ngt: $toewijzingEinddatum } }
          ]
        }
      ) {
        bemiddelingspecificatieID
        leveringsvorm
        zzpCode
        toewijzingIngangsdatum
        toewijzingEinddatum
        instelling
        uitvoerendZorgkantoor
        vaststellingMoment
        percentage
        opname
        redenIntrekking
        etmalen
        instellingBestemming
        soortToewijzing
      }
      regiehouder(
        where: {
          and: [
            {
              or: [
                { einddatum: { eq: null } }
                { einddatum: { gte: $toewijzingIngangsdatum } }
                { einddatum: { gte: $dagVaststellingMoment } }
              ]
            }
            { ingangsdatum: { ngt: $toewijzingEinddatum } }
          ]
        }
      ) {
        regiehouderID
        instelling
        ingangsdatum
        einddatum
        regierol
      }
    }
  }
}`;

const QIR_0002_ZA = `query WlzIndicatie(
    $wlzIndicatieID: UUID!
) {
    wlzIndicatie(
        where: {
            wlzindicatieID: {eq: $wlzIndicatieID}
        }
    ) {
        wlzindicatieID
        bsn
        besluitnummer
        soortWlzindicatie
        afgiftedatum
        ingangsdatum
        einddatum
        meerzorg
        initieelVerantwoordelijkZorgkantoor
        vervaldatum
        commentaar
        grondslag {
            grondslagID
            grondslag
            volgorde
        }
        geindiceerdZorgzwaartepakket {
            geindiceerdZorgzwaartepakketID
            zzpCode
            ingangsdatum
            einddatum
            voorkeurClient
            instellingVoorkeur
            financiering
            commentaar
        }
        beperking {
            beperkingID
            categorie
            duur
            commentaar
            beperkingScore {
                beperkingScoreID
                beperkingVraag
                beperkingScore
                commentaar
            }
        }
        stoornis {
            stoornisID
            grondslag
            diagnoseCodelijst
            diagnoseSubCodelijst
            ziektebeeldStoornis
            prognose
            commentaar
        }
        stoornisScore {
            stoornisScoreID
            stoornisVraag
            stoornisScore
            commentaar
        }
        wzd {
            wzdID
            wzdVerklaring
            ingangsdatum
            einddatum
        }
        client {
            clientID
            bsn
            geheimeClient
            geboorteDatum
            geboortedatumGebruik
            geslacht
            burgerlijkeStaat
            geslachtsnaam
            voorvoegselGeslachtsnaam
            partnernaam
            voorvoegselPartnernaam
            voornamen
            roepnaam
            voorletters
            naamGebruik
            leefeenheid
            agbcodeHuisarts
            communicatieVorm
            taal
            commentaar
            contactGegevens {
                contactGegevensID
                adres {
                    adresID
                    adresSoort
                    straatnaam
                    huisnummer
                    huisletter
                    huisnummerToevoeging
                    postcode
                    plaatsnaam
                    landCode
                    aanduidingWoonadres
                    ingangsdatum
                    einddatum
                }
                email {
                    emailID
                    emailadres
                    ingangsdatum
                    einddatum
                }
                telefoon {
                    telefoonID
                    telefoonnummer
                    landnummer
                    ingangsdatum
                    einddatum
                }
            }
            contactPersoon {
                contactPersoonID
                relatieNummer
                volgorde
                soortRelatie
                rol
                relatie
                voornamen
                roepnaam
                voorletters
                geslachtsnaam
                voorvoegselGeslachtsnaam
                partnernaam
                voorvoegselPartnernaam
                naamGebruik
                geslacht
                geboorteDatum
                geboortedatumGebruik
                ingangsdatum
                einddatum
                contactGegevens {
                    contactGegevensID
                    adres {
                        adresID
                        adresSoort
                        straatnaam
                        huisnummer
                        huisletter
                        huisnummerToevoeging
                        postcode
                        plaatsnaam
                        landCode
                        aanduidingWoonadres
                        ingangsdatum
                        einddatum
                    }
                    email {
                        emailID
                        emailadres
                        ingangsdatum
                        einddatum
                    }
                    telefoon {
                        telefoonID
                        telefoonnummer
                        landnummer
                        ingangsdatum
                        einddatum
                    }
                }
            }
        }
    }
}`;

const QBR_0009_ZAr = `query Regiehouder(
  $regiehouderID: UUID!
  $instelling: String!
) {
  regiehouder(
    where: {
      regiehouderID: { eq: $regiehouderID }
      instelling: { eq: $instelling }
    }
  ) {
    regiehouderID
    instelling
    ingangsdatum
    einddatum
    regierol
    bemiddeling {
      bemiddelingID
      wlzIndicatieID
      verantwoordelijkZorgkantoor
      verantwoordelijkheidIngangsdatum
      verantwoordelijkheidEinddatum
      client {
        bsn
        clientID
        taal
        communicatievorm
        huisarts
        leefeenheid
      }
    }
  }
}`;

module.exports = { QBR_0001_ZA, QBR_0003_ZA, QBR_0002_ZA, QIR_0002_ZA, QBR_0009_ZAr };

if (require.main === module) main();
