---
type: graphql-schema
model: leveringsregister-1
titel: GraphQL-schema leveringsregister-1
versie: null
datum: null
aantal-types: 25
query-fields:
  - levering
  - leveringperiode
  - behandelingperiode
  - uitstelperiode
  - afstel
  - verzoek
  - verzoekAanbieder
bron-url: https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-specificatie/Leveringsregister.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - graphql
productset-status: actief
---

# GraphQL-schema — leveringsregister-1

Bron: [gql-specificatie/Leveringsregister.graphql](https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-specificatie/Leveringsregister.graphql) — origineel `.graphql` letterlijk gekopieerd naar `leveringsregister-1/graphql/Leveringsregister.graphql`.

## Overzicht

- Aantal types: **25** (3 scalar, 9 type, 13 input)
- Query-velden: **7** — `levering`, `leveringperiode`, `behandelingperiode`, `uitstelperiode`, `afstel`, `verzoek`, `verzoekAanbieder`

## Types

| Kind | Naam |
|------|------|
| scalar | `UUID` |
| scalar | `Date` |
| scalar | `DateTime` |
| type | `Query` |
| type | `Client` |
| type | `Levering` |
| type | `Leveringperiode` |
| type | `BehandelingPeriode` |
| type | `Uitstelperiode` |
| type | `Afstel` |
| type | `Verzoek` |
| type | `VerzoekAanbieder` |
| input | `LeveringFilterInput` |
| input | `LeveringperiodeFilterInput` |
| input | `BehandelingPeriodeFilterInput` |
| input | `UitstelperiodeFilterInput` |
| input | `AfstelFilterInput` |
| input | `VerzoekFilterInput` |
| input | `VerzoekAanbiederFilterInput` |
| input | `UuidOperationFilterInput` |
| input | `StringOperationFilterInput` |
| input | `DateOperationFilterInput` |
| input | `DateTimeOperationFilterInput` |
| input | `FloatOperationFilterInput` |
| input | `IntOperationFilterInput` |

## Volledig schema

```graphql
# name: Graphql Schemadefinitie voor het Leveringsregister
# version: leveringsregister 1
# description: Graphql Schemadefinitie voor het Leveringsregister

schema {
  query: Query
}

# directives

directive @deprecated(
  reason: String = "No longer supported, use another field. Will be removed in future versions."
) on FIELD_DEFINITION | ENUM_VALUE

directive @specifiedBy(url: String!) on SCALAR

# Scalar definities

"""
The `UUID` scalar represents an version 4 UUID specification
"""
scalar UUID @specifiedBy(url: "https://tools.ietf.org/html/rfc4122")

"""
The `Date` scalar represents an ISO-8601 compliant date type. YYYY-MM-DD
"""
scalar Date
  @specifiedBy(url: "https://scalars.graphql.org/andimarek/local-date")

"""
The `DateTime` scalar represents an ISO-8601 compliant date time type.
"""
scalar DateTime
  @specifiedBy(url: "https://scalars.graphql.org/andimarek/date-time")

" Query definities voor het Leveringsregister "
type Query {
  " voor het opvragen van leveringen "
  levering(where: LeveringFilterInput): [Levering!]

  " voor het opvragen van leveringperiodes "
  leveringperiode(where: LeveringperiodeFilterInput): [Leveringperiode!]

  "voor het opvragen van behandelingperiodes"
  behandelingperiode(where: BehandelingPeriodeFilterInput): [BehandelingPeriode!]

  "voor het opvragen van uitstelperiodes"
  uitstelperiode(where: UitstelperiodeFilterInput): [Uitstelperiode!]

  "voor het opvragen van afstel"
  afstel(where: AfstelFilterInput): [Afstel!]

  "voor het opvragen van verzoeken"
  verzoek(where: VerzoekFilterInput): [Verzoek!]

  "voor het opvragen van verzoekaanbieders"
  verzoekAanbieder(where: VerzoekAanbiederFilterInput): [VerzoekAanbieder!]
}

# Object types "

" Persoon met een toewijzing voor zorg of ondersteuning vanuit de Wlz, Wmo of Jw voor wie een levering is vastgelegd. "
type Client {
  " Technische sleutel cliënt. "
  clientID: UUID!
  " Burgerservicenummer van de cliënt. "
  bsn: String!
  " Leveringen behorende bij deze cliënt. "
  leveringen: [Levering!]!
}

" Gegevens over de levering van zorg of ondersteuning en over verzoeken voor toewijzingen voor het leveren van zorg of ondersteuning."
type Levering {
  " Technische sleutel levering. "
  leveringID: UUID!
  " client behorende bij deze levering. "
  client: Client!
  " Technische sleutel bemiddelingspecificatie waarbij deze levering hoort. "
  bemiddelingspecificatieID: UUID!
  " Lijst van leveringperiodes behorende bij deze levering. "
  leveringperiodes(where: LeveringperiodeFilterInput): [Leveringperiode!]
  " Lijst van uitstelperiodes behorende bij deze levering. "
  uitstelperiodes(where: UitstelperiodeFilterInput): [Uitstelperiode!]
  " Afstel behorende bij deze levering. "
  afstel(where: AfstelFilterInput): Afstel
  " Lijst van verzoeken behorende bij deze levering. "
  verzoeken(where: VerzoekFilterInput): [Verzoek!]
}

" Periode waarin de toegewezen zorg of ondersteuning geleverd wordt aan de cliënt."
type Leveringperiode {
  " Technische sleutel leveringperiode. "
  leveringperiodeID: UUID!
  " Eerste datum waarop de toegewezen zorg of ondersteuning geleverd is. "
  ingangsdatum: Date!
  " Datum en tijdstip waarop de aanbieder de nieuwe of gewijzigde gegevens over de Leveringperiode heeft vastgesteld. "
  vaststellingMoment: DateTime!
  " Datum waarop de cliënt de sleutel van de toekomstige kamer ontvangt. "
  sleuteldatum: Date
  " Laatste datum waarop de toegewezen zorg of ondersteuning geleverd is. "
  einddatum: Date
  " Aanduiding van de reden van beëindiging van de levering van zorg of ondersteuning. "
  beeindigingReden: String
  " Aanduiding van de aanbieder van wie de cliënt de zorg of ondersteuning gaat ontvangen. "
  aanbiederBestemming: String
  " Lijst van behandelingperiodes behorende bij deze leveringperiode. "
  behandelingperiodes(where: BehandelingPeriodeFilterInput): [BehandelingPeriode!]
  " Levering behorende bij deze leveringperiode. "
  levering(where: LeveringFilterInput): Levering!
}

" Periode waarin behandeling wordt geleverd door de aanbieder waarbij de cliënt is opgenomen."
type BehandelingPeriode {
  " Technische sleutel behandelingperiode. "
  behandelingperiodeID: UUID!
  " Eerste datum van de behandelingperiode. "
  ingangsdatum: Date!
  " Laatste datum van de behandelingperiode. "
  einddatum: Date
  " Leveringperiode behorende bij deze behandelingperiode. "
  leveringperiode(where: LeveringperiodeFilterInput): Leveringperiode!
}

" Periode waarin levering van de toegewezen zorg of ondersteuning is uitgesteld en de cliënt op levering wacht."
type Uitstelperiode {
  " Technische sleutel uitstelperiode. "
  uitstelperiodeID: UUID!
  " Eerste datum van de uitstelperiode. "
  ingangsdatum: Date!
  " Datum en tijdstip waarop de aanbieder de nieuwe of gewijzigde gegevens over de Uitstelperiode heeft vastgesteld. "
  vaststellingMoment: DateTime!
  " Aanduiding van de reden waarom de levering van zorg of ondersteuning is uitgesteld. "
  reden: String!
  " Aanduiding van de status van de te leveren zorg. "
  leveringsstatus: String!
  " Nadere classificatie van de leveringsstatus. "
  leveringsstatusClassificatie: String!
  " Laatste datum van de uitstelperiode. "
  einddatum: Date
  " Levering behorende bij deze uitstelperiode. "
  levering(where: LeveringFilterInput): Levering!
}

" Gegevens over het definitief niet doorgaan van de levering van de toegewezen zorg of ondersteuning."
type Afstel {
  " Technische sleutel afstel. "
  afstelID: UUID!
  " Datum met ingang waarvan de levering van zorg of ondersteuning is afgesteld. "
  afsteldatum: Date!
  " Datum en tijdstip waarop de aanbieder  de nieuwe of gewijzigde gegevens over het Afstel heeft vastgesteld. "
  vaststellingMoment: DateTime!
  " Aanduiding van de reden waarom de levering van zorg of ondersteuning definitief niet doorgaat. "
  reden: String!
  " Aanduiding van de aanbieder van wie de cliënt de zorg of ondersteuning gaat ontvangen. "
  aanbiederBestemming: String
  " Levering behorende bij dit afstel. "
  levering(where: LeveringFilterInput): Levering!
}

" Gegevens over een verzoek (aanvraag) voor een of meer nieuwe of aangepaste toewijzingen."
type Verzoek {
  " Technische sleutel verzoek. "
  verzoekID: UUID!
  " Datum waarop het verzoek is ingediend. "
  verzoekdatum: Date!
  " Aanduiding van een product, dienst of resultaat voor het leveren van zorg of ondersteuning aan de cliënt. "
  product: String!
  " Aanduiding van de soort toewijzing. "
  toewijzingSoort: String!
  " Aanduiding van de vorm waarin de zorg geleverd moet worden. "
  leveringsvorm: String!
  " Aanduiding van de hoeveelheid gevraagde zorg of ondersteuning. "
  volume: Float
  " Aanduiding van de eenheid waarin de hoeveelheid gevraagde zorg of ondersteuning is uitgedrukt. "
  eenheid: String
  " Aanduiding van de regelmaat waarmee de gevraagde zorg of ondersteuning geleverd moet worden. "
  frequentie: String
  " Aanduiding die aangeeft of het verzoek binnen het toegestane budget past. "
  doelmatig: String
  " Aanduiding van de reden waarom een toeslag wordt aangevraagd. "
  toeslagreden: String
  " Aanduiding die aangeeft of de zorg of ondersteuning verantwoord geleverd kan worden. "
  verantwoord: String
  " Lijst van verzoekaanbieders behorende bij dit verzoek. "
  verzoekAanbieders: [VerzoekAanbieder!]!
  " Levering behorende bij dit verzoek. "
  levering(where: LeveringFilterInput): Levering!
}

" Gegevens over de aangevraagde toewijzing gespecificeerd per aanbieder."
type VerzoekAanbieder {
  " Technische sleutel verzoekAanbieder. "
  verzoekAanbiederID: UUID!
  " Aanduiding van de aanbieder waarvoor het verzoek bestemd is. "
  aanbieder: String!
  " Aangevraagde ingangsdatum van het toe te wijzen product. "
  toewijzingIngangsdatum: Date!
  " Aangevraagde einddatum van het toe te wijzen product. "
  toewijzingEinddatum: Date
  " Aangevraagde deel van het budget dat geldt voor het betreffende product, uitgedrukt in een percentage. "
  toewijzingPercentage: Int!
  " Aanduiding of de cliënt wel of niet wordt opgenomen bij de aanbieder. "
  opname: String
  " Aanduiding of de aanbieder regiehouder is of wordt. "
  regiehouder: String!
  " Verzoek behorende bij deze verzoekaanbieder. "
  verzoek(where: VerzoekFilterInput): Verzoek!
}

# Filter input types "

" for filtering Levering queries "
input LeveringFilterInput {
  leveringID: UuidOperationFilterInput
  bemiddelingspecificatieID: UuidOperationFilterInput
  clientID: UuidOperationFilterInput
}

" for filtering Leveringperiode queries "
input LeveringperiodeFilterInput {
  leveringperiodeID: UuidOperationFilterInput
  leveringID: UuidOperationFilterInput
  ingangsdatum: DateOperationFilterInput
  vaststellingMoment: DateTimeOperationFilterInput
  sleuteldatum: DateOperationFilterInput
  einddatum: DateOperationFilterInput
  beeindigingReden: StringOperationFilterInput
  aanbiederBestemming: StringOperationFilterInput
}

" for filtering BehandelingPeriode queries "
input BehandelingPeriodeFilterInput {
  behandelingperiodeID: UuidOperationFilterInput
  leveringperiodeID: UuidOperationFilterInput
}

" for filtering Uitstelperiode queries "
input UitstelperiodeFilterInput {
  uitstelperiodeID: UuidOperationFilterInput
  leveringID: UuidOperationFilterInput
  ingangsdatum: DateOperationFilterInput
  vaststellingMoment: DateTimeOperationFilterInput
  reden: StringOperationFilterInput
  leveringsstatus: StringOperationFilterInput
  leveringsstatusClassificatie: StringOperationFilterInput
  einddatum: DateOperationFilterInput
}

" for filtering Afstel queries "
input AfstelFilterInput {
  afstelID: UuidOperationFilterInput
  leveringID: UuidOperationFilterInput
  afsteldatum: DateOperationFilterInput
  vaststellingMoment: DateTimeOperationFilterInput
  reden: StringOperationFilterInput
  aanbiederBestemming: StringOperationFilterInput
}

" for filtering Verzoek queries "
input VerzoekFilterInput {
  verzoekID: UuidOperationFilterInput
  leveringID: UuidOperationFilterInput
  verzoekdatum: DateOperationFilterInput
  product: StringOperationFilterInput
  toewijzingSoort: StringOperationFilterInput
  leveringsvorm: StringOperationFilterInput
  volume: FloatOperationFilterInput
  eenheid: StringOperationFilterInput
  frequentie: StringOperationFilterInput
  doelmatig: StringOperationFilterInput
  toeslagreden: StringOperationFilterInput
  verantwoord: StringOperationFilterInput
}

" for filtering VerzoekAanbieder queries "
input VerzoekAanbiederFilterInput {
  verzoekAanbiederID: UuidOperationFilterInput
  verzoekID: UuidOperationFilterInput
  aanbieder: StringOperationFilterInput
  toewijzingIngangsdatum: DateOperationFilterInput
  toewijzingEinddatum: DateOperationFilterInput
  toewijzingPercentage: FloatOperationFilterInput
  opname: StringOperationFilterInput
  regiehouder: StringOperationFilterInput
}

" Type definities voor filters bij queries "
input UuidOperationFilterInput {
  eq: UUID
}

input StringOperationFilterInput {
  and: [StringOperationFilterInput!]
  or: [StringOperationFilterInput!]
  eq: String
}

input DateOperationFilterInput {
  and: [DateOperationFilterInput!]
  or: [DateOperationFilterInput!]
  eq: Date
  lt: Date
  lte: Date
  gt: Date
  gte: Date
}

input DateTimeOperationFilterInput {
  and: [DateTimeOperationFilterInput!]
  or: [DateTimeOperationFilterInput!]
  eq: DateTime
  lt: DateTime
  lte: DateTime
  gt: DateTime
  gte: DateTime
}

input FloatOperationFilterInput {
  and: [FloatOperationFilterInput!]
  or: [FloatOperationFilterInput!]
  eq: Float
  lt: Float
  lte: Float
  gt: Float
  gte: Float
}

input IntOperationFilterInput {
  and: [IntOperationFilterInput!]
  or: [IntOperationFilterInput!]
  eq: Int
  lt: Int
  lte: Int
  gt: Int
  gte: Int
}
```
