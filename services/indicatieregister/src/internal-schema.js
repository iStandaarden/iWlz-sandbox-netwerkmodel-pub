// internal-schema.js — interne (niet-spec) GraphQL-extensies voor IR
//
// ITEM-0045 verving `schema.js` integraal door de spec-conforme RFC0052 versie-B-SDL.
// Mutations en sandbox-extensies (developer-portaal testgevallen, health) blijven
// hier behouden zodat de service runtime ongewijzigd functioneert.

const { parse } = require('graphql');

const internalTypeDefs = parse(`
  extend type Query {
    health: String!
    testgevallen: [IrTestgeval!]!
  }

  # ============================================================
  # Input types — CIZ schrijfoperaties
  # ============================================================
  input ClientInput {
    bsn:                       String!
    geheimeClient:             String
    geboorteDatum:             Date
    geboortedatumGebruik:      String
    geslacht:                  String
    burgerlijkeStaat:          String
    geslachtsnaam:             String
    voorvoegselGeslachtsnaam:  String
    partnernaam:               String
    voorvoegselPartnernaam:    String
    voornamen:                 String
    roepnaam:                  String
    voorletters:               String
    naamGebruik:               String
    leefeenheid:               String
    agbcodeHuisarts:           String
    communicatieVorm:          String
    taal:                      String
    commentaar:                String
  }

  input WlzIndicatieInput {
    besluitnummer:                       Int!
    soortWlzindicatie:                   String!
    afgiftedatum:                        Date!
    ingangsdatum:                        Date!
    einddatum:                           Date
    meerzorg:                            String
    initieelVerantwoordelijkZorgkantoor: String!
    commentaar:                          String
  }

  input GrondslagInput {
    grondslag: String!
    volgorde:  Int!
  }

  input ZzpInput {
    zzpCode:            String!
    ingangsdatum:       Date!
    einddatum:          Date
    voorkeurClient:     String
    instellingVoorkeur: String
    financiering:       String
    commentaar:         String
  }

  input StoornisInput {
    grondslag:            String!
    diagnoseCodelijst:    String
    diagnoseSubCodelijst: String
    ziektebeeldStoornis:  String
    prognose:             String
    commentaar:           String
  }

  input StoornisScoreInput {
    stoornisVraag: String!
    stoornisScore: String!
    commentaar:    String
  }

  input BeperkingInput {
    categorie:  String!
    duur:       String
    commentaar: String
  }

  input BeperkingScoreInput {
    beperkingVraag: String!
    beperkingScore: String!
    commentaar:     String
  }

  input WzdInput {
    wzdVerklaring: String!
    ingangsdatum:  Date
    einddatum:     Date
  }

  input IndicatieDossierInput {
    client:         ClientInput!
    indicatie:      WlzIndicatieInput!
    grondslagen:    [GrondslagInput!]!
    zzps:           [ZzpInput!]!
    stoornissen:    [StoornisInput!]
    stoornisScores: [StoornisScoreInput!]
    beperkingen:    [BeperkingInput!]
    wzd:            WzdInput
  }

  input IndicatieWijzigInput {
    soortWlzindicatie: String
    einddatum:         Date
    meerzorg:          String
    commentaar:        String
  }

  # ============================================================
  # Resultaattypen
  # ============================================================
  type IndicatieDossierResult {
    succes:      Boolean!
    indicatie:   WlzIndicatie
    foutmelding: String
  }

  # ============================================================
  # Mutations — CIZ bronhouder operaties
  # ============================================================
  type Mutation {
    indicatieAanmaken(input: IndicatieDossierInput!): IndicatieDossierResult!

    indicatieWijzigen(
      wlzindicatieID: UUID!
      input:          IndicatieWijzigInput!
    ): IndicatieDossierResult!

    vervaldatumRegistreren(
      wlzindicatieID: UUID!
      vervaldatum:    Date!
    ): IndicatieDossierResult!

    vervaldatumWijzigen(
      wlzindicatieID: UUID!
      vervaldatum:    Date!
    ): IndicatieDossierResult!
  }

  # ============================================================
  # IrTestgeval — sandbox-type voor developer-portaal testgevallen
  # ============================================================
  type IrTestgeval {
    wlzIndicatieID:  UUID!
    ingangsdatum:    Date!
    einddatum:       Date
    besluitnummer:   Int!
    afgiftedatum:    Date!
    uzovi:           String!
    bsn:             String!
    geslachtsnaam:   String
    voornamen:       String
  }
`);

module.exports = internalTypeDefs;
