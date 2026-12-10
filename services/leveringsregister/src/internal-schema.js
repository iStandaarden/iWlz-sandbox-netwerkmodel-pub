// internal-schema.js — interne (niet-spec) GraphQL-extensies voor LR
//
// ITEM-0045 verving `schema.js` integraal door de spec-conforme RFC0052 versie-B-SDL.
// De LR-service biedt daarnaast interne queries (testgevallen voor het developer-
// portaal, health) en alle mutations (ZA-bronhouder schrijfoperaties, intern endpoint).
// Die staan los van het officiële koppelvlak en worden hier toegevoegd.

const { parse } = require('graphql');

const internalTypeDefs = parse(`
  extend type Query {
    health: String
    testgevallen: [LrTestgeval!]
    leveringperiodeTestgevallen: [LrLeveringperiodeTestgeval!]
    uitstelperiodeTestgevallen: [LrUitstelperiodeTestgeval!]
    afstelTestgevallen: [LrAfstelTestgeval!]
    verzoekTestgevallen: [LrVerzoekTestgeval!]
    verzoekAanbiederTestgevallen: [LrVerzoekAanbiederTestgeval!]
  }

  # ============================================================
  # Sandbox-types — developer-portaal testgevallen
  # ============================================================
  type LrTestgeval {
    leveringID: UUID!
    bemiddelingspecificatieID: UUID!
    agbCode: String!
    verantwoordelijkZorgkantoor: String
    uitvoerendZorgkantoor: String
    bsn: String!
  }

  type LrLeveringperiodeTestgeval {
    leveringperiodeID: UUID!
    leveringID: UUID!
    bemiddelingspecificatieID: UUID!
    ingangsdatum: Date!
    einddatum: Date
    agbCode: String!
    verantwoordelijkZorgkantoor: String
    uitvoerendZorgkantoor: String
    bsn: String!
  }

  type LrUitstelperiodeTestgeval {
    uitstelperiodeID: UUID!
    leveringID: UUID!
    bemiddelingspecificatieID: UUID!
    ingangsdatum: Date!
    reden: String!
    leveringsstatus: String!
    agbCode: String!
    verantwoordelijkZorgkantoor: String
    uitvoerendZorgkantoor: String
    bsn: String!
  }

  type LrAfstelTestgeval {
    afstelID: UUID!
    leveringID: UUID!
    bemiddelingspecificatieID: UUID!
    afsteldatum: Date!
    reden: String!
    agbCode: String!
    verantwoordelijkZorgkantoor: String
    uitvoerendZorgkantoor: String
    bsn: String!
  }

  type LrVerzoekTestgeval {
    verzoekID: UUID!
    leveringID: UUID!
    bemiddelingspecificatieID: UUID!
    verzoekdatum: Date!
    product: String!
    leveringsvorm: String!
    agbCode: String!
    verantwoordelijkZorgkantoor: String
    bsn: String!
  }

  type LrVerzoekAanbiederTestgeval {
    verzoekAanbiederID: UUID!
    verzoekID: UUID!
    aanbieder: String!
    leveringID: UUID!
    bemiddelingspecificatieID: UUID!
    toewijzingIngangsdatum: Date!
    regiehouder: String!
    agbCode: String!
    bsn: String!
  }

  # ============================================================
  # Input types — ZA-bronhouder schrijfoperaties (intern endpoint)
  # ============================================================
  input ClientInput {
    bsn: String!
  }

  input LeveringInput {
    leveringID: UUID!
    clientID: UUID!
    bemiddelingspecificatieID: UUID!
    verantwoordelijkZorgkantoor: String!
    uitvoerendZorgkantoor: String
  }

  input LeveringperiodeInput {
    leveringperiodeID: UUID!
    leveringID: UUID!
    ingangsdatum: Date!
    vaststellingMoment: DateTime!
    sleuteldatum: Date
    einddatum: Date
    beeindigingReden: String
    aanbiederBestemming: String
  }

  input BehandelingperiodeInput {
    behandelingperiodeID: UUID!
    leveringperiodeID: UUID!
    ingangsdatum: Date!
    einddatum: Date
  }

  input UitstelperiodeInput {
    uitstelperiodeID: UUID!
    leveringID: UUID!
    ingangsdatum: Date!
    vaststellingMoment: DateTime!
    reden: String!
    leveringsstatus: String!
    leveringsstatusClassificatie: String!
    einddatum: Date
  }

  input AfstelInput {
    afstelID: UUID!
    leveringID: UUID!
    afsteldatum: Date!
    vaststellingMoment: DateTime!
    reden: String!
    aanbiederBestemming: String
  }

  input VerzoekInput {
    verzoekID: UUID!
    leveringID: UUID!
    verzoekdatum: Date!
    product: String!
    toewijzingSoort: String!
    leveringsvorm: String!
    volume: Float
    eenheid: String
    frequentie: String
    doelmatig: String
    toeslagreden: String
    verantwoord: String
  }

  input VerzoekAanbiederInput {
    verzoekAanbiederID: UUID!
    verzoekID: UUID!
    aanbieder: String!
    toewijzingIngangsdatum: Date!
    toewijzingEinddatum: Date
    toewijzingPercentage: Int!
    opname: String
    regiehouder: String!
  }

  # ============================================================
  # Mutations — ZA bronhouder operaties (intern endpoint)
  # LRB0002: aanbieder is bronhouder
  # ============================================================
  type Mutation {
    clientUpsert(input: ClientInput!): Client!
    leveringUpsert(input: LeveringInput!): Levering!
    leveringperiodeUpsert(input: LeveringperiodeInput!): Leveringperiode!
    behandelingperiodeUpsert(input: BehandelingperiodeInput!): BehandelingPeriode!
    uitstelperiodeUpsert(input: UitstelperiodeInput!): Uitstelperiode!
    afstelUpsert(input: AfstelInput!): Afstel!
    verzoekUpsert(input: VerzoekInput!): Verzoek!
    verzoekAanbiederUpsert(input: VerzoekAanbiederInput!): VerzoekAanbieder!

    leveringperiodeVerwijderen(leveringperiodeID: UUID!): Boolean!
    behandelingperiodeVerwijderen(behandelingperiodeID: UUID!): Boolean!
    uitstelperiodeVerwijderen(uitstelperiodeID: UUID!): Boolean!
    afstelVerwijderen(afstelID: UUID!): Boolean!
    verzoekVerwijderen(verzoekID: UUID!): Boolean!
    verzoekAanbiederVerwijderen(verzoekAanbiederID: UUID!): Boolean!
  }
`);

module.exports = internalTypeDefs;
