// internal-schema.js — interne (niet-spec) GraphQL-extensies voor BR
//
// ITEM-0045 verving `schema.js` integraal door de spec-conforme RFC0052 versie-B-SDL.
// De BR-service biedt daarnaast intern aanvullende queries (portaal-koppeling,
// developer-portaal testgevallen, health-check) en alle mutations
// (ZK-bronhouder-schrijfoperaties). Die staan los van het officiële
// koppelvlak en worden hier toegevoegd via `extend type Query` en een
// eigen `type Mutation`.
//
// Het spec-conforme schema (schema.js) blijft hiermee zuiver voor
// ITEM-0046 (PEP @authz-traversal) en de regressietest in
// schema.spec-conformantie.test.js. Yoga (intern) ontvangt beide SDL-strings.

const { parse } = require('graphql');

const internalTypeDefs = parse(`
  extend type Query {
    bemiddelingenByZorgkantoor: [Bemiddeling!]!
    bemiddelingByWlzIndicatieId(wlzIndicatieID: UUID!): Bemiddeling
    actieveToewijzingenVoorInstelling: [Bemiddelingspecificatie!]!
    alleInstellingen: [String!]!
    testgevallen: [BrTestgeval!]!
    regiehouderTestgevallen: [BrRegiehouderTestgeval!]!
    overdrachtTestgevallen: [BrOverdrachtTestgeval!]!
    clientById(clientID: UUID!): Client
    health: String
  }

  # ============================================================
  # Input types — CIZ/ZK schrijfoperaties (niet in raadpleeg-spec)
  # ============================================================
  input MaakBemiddelingInput {
    bsn:                              String!
    wlzIndicatieID:                   UUID!
    verantwoordelijkZorgkantoor:      String!
    verantwoordelijkheidIngangsdatum: Date!
    leefeenheid:      String
    huisarts:         String
    communicatievorm: String
    taal:             String
  }

  input RegistreerToewijzingInput {
    bemiddelingID:          UUID!
    leveringsvorm:          String!
    zzpCode:                String!
    toewijzingIngangsdatum: Date!
    instelling:             String!
    uitvoerendZorgkantoor:  String
    toewijzingEinddatum:    Date
    percentage:             Int
    opname:                 String
    soortToewijzing:        String!
    pgbPercentage:          Int
    etmalen:                String
    instellingBestemming:   String
    vaststellingMoment:     DateTime!
  }

  input RegistreerRegiehouderInput {
    bemiddelingID:  UUID!
    instelling:     String!
    regierol:       String!
    ingangsdatum:   Date!
    einddatum:      Date
  }

  input ToewijzingBeeindigInput {
    toewijzingEinddatum: Date!
    redenIntrekking:     String!
  }

  input ClientInput {
    bsn:              String!
    leefeenheid:      String
    huisarts:         String
    communicatievorm: String
    taal:             String
  }

  input ClientBijwerkenInput {
    leefeenheid:      String
    huisarts:         String
    communicatievorm: String
    taal:             String
  }

  input ContactpersoonInput {
    clientID:                  UUID!
    relatienummer:             String!
    volgorde:                  Int
    soortRelatie:              String!
    rol:                       String
    relatie:                   String
    geslachtsnaam:             String
    voorvoegselGeslachtsnaam:  String
    partnernaam:               String
    voorvoegselPartnernaam:    String
    voornamen:                 String
    voorletters:               String
    roepnaam:                  String
    naamgebruik:               String
    geslacht:                  String
    geboortedatum:             Date
    geboortedatumgebruik:      String
    ingangsdatum:              Date
    einddatum:                 Date
  }

  input ContactgegevensInput {
    clientID:              UUID
    contactpersoonID:      UUID
    straatnaam:            String
    huisnummer:            Int
    huisletter:            String
    huisnummertoevoeging:  String
    aanduidingWoonadres:   String
    postcode:              String
    plaatsnaam:            String
    land:                  String
    adressoort:            String!
    telefoonnummer01:      String
    landnummer01:          String
    telefoonnummer02:      String
    landnummer02:          String
    emailadres:            String
    ingangsdatum:          Date
    einddatum:             Date
  }

  input OverdrachtInput {
    bemiddelingID:               UUID!
    verantwoordelijkZorgkantoor: String!
    overdrachtDatum:             Date!
    verhuisDatum:                Date
    vaststellingMoment:          DateTime!
    specificaties:               [OverdrachtspecificatieInput!]
  }

  input OverdrachtspecificatieInput {
    bemiddelingspecificatieID:          UUID!
    leveringsstatus:                    String!
    leveringsstatusClassificatie:       String
    oorspronkelijkeToewijzingEinddatum: Date
  }

  input ContactpersoonBijwerkenInput {
    volgorde:                  Int
    soortRelatie:              String
    rol:                       String
    geslachtsnaam:             String
    voorvoegselGeslachtsnaam:  String
    partnernaam:               String
    voorvoegselPartnernaam:    String
    voornamen:                 String
    voorletters:               String
    roepnaam:                  String
    naamgebruik:               String
    geslacht:                  String
    geboortedatum:             Date
    geboortedatumgebruik:      String
    ingangsdatum:              Date
    einddatum:                 Date
  }

  input ContactgegevensBijwerkenInput {
    adressoort:            String
    straatnaam:            String
    huisnummer:            Int
    huisletter:            String
    postcode:              String
    plaatsnaam:            String
    land:                  String
    telefoonnummer01:      String
    telefoonnummer02:      String
    emailadres:            String
    ingangsdatum:          Date
    einddatum:             Date
  }

  input BemiddelingBijwerkenInput {
    verantwoordelijkheidIngangsdatum: Date
    verantwoordelijkheidEinddatum:    Date
  }

  input BemiddelingspecificatieBijwerkenInput {
    toewijzingEinddatum:  Date
    redenIntrekking:      String
    percentage:           Int
    etmalen:              String
    pgbPercentage:        Int
    opname:               String
  }

  input RegiehouderBijwerkenInput {
    regierol:     String
    ingangsdatum: Date
    einddatum:    Date
  }

  input OverdrachtBijwerkenInput {
    overdrachtDatum: Date
    verhuisDatum:    Date
  }

  # ============================================================
  # Mutations — ZK bronhouder operaties
  # ============================================================
  type Mutation {
    clientAanmaken(input: ClientInput!): Client!
    clientBijwerken(clientID: UUID!, input: ClientBijwerkenInput!): Client!
    contactpersoonAanmaken(input: ContactpersoonInput!): Contactpersoon!
    contactgegevensAanmaken(input: ContactgegevensInput!): ClientContactgegevens!
    bemiddelingAanmaken(input: MaakBemiddelingInput!): Bemiddeling!
    bemiddelingspecificatieAanmaken(input: RegistreerToewijzingInput!): Bemiddelingspecificatie!
    toewijzingBeeindigen(
      bemiddelingspecificatieID: UUID!
      input: ToewijzingBeeindigInput!
    ): Bemiddelingspecificatie!
    overdrachtAanmaken(input: OverdrachtInput!): Overdracht!
    regiehouderVastleggen(input: RegistreerRegiehouderInput!): Regiehouder!
    contactpersoonBijwerken(contactpersoonID: UUID!, input: ContactpersoonBijwerkenInput!): Contactpersoon!
    contactgegevensBijwerken(clientContactgegevensID: UUID!, input: ContactgegevensBijwerkenInput!): ClientContactgegevens!
    bemiddelingBijwerken(bemiddelingID: UUID!, input: BemiddelingBijwerkenInput!): Bemiddeling!
    bemiddelingspecificatieBijwerken(bemiddelingspecificatieID: UUID!, input: BemiddelingspecificatieBijwerkenInput!): Bemiddelingspecificatie!
    regiehouderBijwerken(regiehouderID: UUID!, input: RegiehouderBijwerkenInput!): Regiehouder!
    bemiddelingspecificatieVerwijderen(bemiddelingspecificatieID: UUID!): Boolean!
    regiehouderVerwijderen(regiehouderID: UUID!): Boolean!
    overdrachtBijwerken(overdrachtID: UUID!, input: OverdrachtBijwerkenInput!): Overdracht!
    overdrachtVerwijderen(overdrachtID: UUID!): Boolean!
  }

  # ============================================================
  # Sandbox-types voor developer-portaal testgevallen
  # ============================================================
  type BrTestgeval {
    uzovi:                      String!
    agbCode:                    String!
    bemiddelingspecificatieID:  UUID!
    toewijzingIngangsdatum:     Date!
    toewijzingEinddatum:        Date
    vaststellingMoment:         DateTime!
    uitvoerendZorgkantoor:      String!
    wlzIndicatieID:             UUID!
    bsn:                        String!
  }

  type BrRegiehouderTestgeval {
    regiehouderID:    UUID!
    agbCode:          String!
    uzovi:            String!
    wlzIndicatieID:   UUID!
    ingangsdatum:     Date!
    einddatum:        Date
    regierol:         String!
  }

  type BrOverdrachtTestgeval {
    overdrachtID:              UUID!
    uzovi:                     String!
    verantwoordelijkNieuwZk:   String!
    overdrachtDatum:           Date!
    wlzIndicatieID:            UUID!
  }
`);

module.exports = internalTypeDefs;
