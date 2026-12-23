---
type: graphql-schema
model: generiek
titel: GraphQL-schema netwerkpunt (generiek)
versie: "1.1"
aantal-types: 13
bron-url: https://github.com/iStandaarden/iWlz-Generiek/blob/974a931da1c8c5b0465ff16308e6eeed994145b4/gql-specificatie/netwerkpunt.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - generiek
  - graphql
---

# GraphQL-schema — netwerkpunt (generiek)

Bron: [gql-specificatie/netwerkpunt.graphql](https://github.com/iStandaarden/iWlz-Generiek/blob/974a931da1c8c5b0465ff16308e6eeed994145b4/gql-specificatie/netwerkpunt.graphql)

## Types

| Kind | Naam |
|------|------|
| scalar | `UUID` |
| scalar | `Date` |
| scalar | `DateTime` |
| type | `Query` |
| type | `Mutation` |
| input | `NotificatieInput` |
| input | `MeldingInput` |
| input | `SubjectEntityInput` |
| type | `Notificatie` |
| type | `Melding` |
| interface | `Message` |
| type | `SubjectEntity` |
| enum | `IDTypeEnum` |

## Volledig schema

```graphql
""" 
  Graphql Schemadefinitie voor generieke componenten.
  Versie 1.1

  contact:
    name: "iStandaarden"
    url: "https://istandaarden.nl"
    email: info@istandaarden.nl
"""

directive @specifiedBy(
"""
The URL that specifies the behavior of this scalar.
"""
url: String!
) on SCALAR

scalar UUID @specifiedBy(url: "https://tools.ietf.org/html/rfc4122") # version 4
scalar Date @specifiedBy(url: "https://scalars.graphql.org/andimarek/local-date") # YYYY-MM-DD
"""
The `DateTime` scalar represents an ISO-8601 compliant date time type.
https://en.wikipedia.org/wiki/ISO_8601
"""
scalar DateTime @specifiedBy(url: "https://scalars.graphql.org/andimarek/date-time")

schema {
  query: Query
  mutation: Mutation
}

"""
  Dummy query (query root operation type must be provided)
"""
type Query {
  _empty: String
}

"""
  Mutaties
"""
type Mutation {
  zendNotificatie(notificatieInput: NotificatieInput!): Notificatie!
  zendMelding(meldingInput: MeldingInput!): Melding!
}

"""
  Objects
"""
input NotificatieInput {
  timestamp: DateTime!
  afzenderIDType: IDTypeEnum!
  afzenderID: String!
  ontvangerIDType: IDTypeEnum!
  ontvangerID: String!
  ontvangerKenmerk: String
  eventType: String!
  subjectList: [SubjectEntityInput!]!
}

input MeldingInput {
  timestamp: DateTime!
  afzenderIDType: IDTypeEnum!
  afzenderID: String!
  ontvangerIDType: IDTypeEnum!
  ontvangerID: String!
  ontvangerKenmerk: String
  eventType: String!
  subjectList: [SubjectEntityInput!]!
}

input SubjectEntityInput {
  subject: String!
  recordID: String!
}

type Notificatie implements Message {
  notificatieID: UUID!
  timestamp: DateTime!
  afzenderIDType: IDTypeEnum!
  afzenderID: String!
  ontvangerIDType: IDTypeEnum!
  ontvangerID: String!
  ontvangerKenmerk: String
  eventType: String!
  subjectList: [SubjectEntity!]!
  
}

type Melding implements Message {
  meldingID: UUID!
  timestamp: DateTime!
  afzenderIDType: IDTypeEnum!
  afzenderID: String!
  ontvangerIDType: IDTypeEnum!
  ontvangerID: String!
  ontvangerKenmerk: String
  eventType: String!
  subjectList: [SubjectEntity!]!
  
}

interface Message {
  timestamp: DateTime!
  afzenderIDType: IDTypeEnum!
  afzenderID: String!
  ontvangerIDType: IDTypeEnum!
  ontvangerID: String!
  ontvangerKenmerk: String
  eventType: String!
  subjectList: [SubjectEntity!]!
}

type SubjectEntity {
  subject: String!
  recordID: String!
}

"""
  Codelijsten - enums
"""

enum IDTypeEnum {
  AGB
  BSN
  KVK
  OIN
  UZOVI
}
```


## Bron

- Canoniek: [gql-specificatie/netwerkpunt.graphql](https://github.com/iStandaarden/iWlz-Generiek/blob/974a931da1c8c5b0465ff16308e6eeed994145b4/gql-specificatie/netwerkpunt.graphql)
- Opgehaald: 2026-12-22
