// resolvers/index.js — Combineert alle resolvers Bemiddelingsregister
// Conform spec v1.1.1 — UUID scalar toegevoegd, BrClient → Client
const { GraphQLScalarType, Kind } = require('graphql');
const queries   = require('./queries');
const mutations = require('./mutations');

const DateScalar = new GraphQLScalarType({
  name: 'Date',
  serialize: (v) => v instanceof Date ? v.toISOString().split('T')[0] : (v ? String(v).split('T')[0] : null),
  parseValue: (v) => v,
  parseLiteral: (ast) => ast.kind === Kind.STRING ? ast.value : null,
});

// RS050: LDT_DatumTijd — UTC-tijdsaanduiding conform ISO 8601:2019
// Met TIMESTAMPTZ retourneert pg altijd een Date-object (UTC correct).
// Als string binnenkomt: Z-suffix afdwingen zodat consumers altijd UTC krijgen.
const DateTimeScalar = new GraphQLScalarType({
  name: 'DateTime',
  serialize: (v) => {
    if (v instanceof Date) return v.toISOString();
    if (typeof v === 'string') {
      // Voeg Z toe als er geen timezone-aanduiding is
      if (v && !v.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(v)) return v + 'Z';
      return v;
    }
    return v;
  },
  parseValue: (v) => v,
  parseLiteral: (ast) => ast.kind === Kind.STRING ? ast.value : null,
});

const UUIDScalar = new GraphQLScalarType({
  name: 'UUID',
  serialize: (v) => v,
  parseValue: (v) => v,
  parseLiteral: (ast) => ast.kind === Kind.STRING ? ast.value : null,
});

module.exports = {
  Date:     DateScalar,
  DateTime: DateTimeScalar,
  UUID:     UUIDScalar,

  Query: {
    health:                             queries.health,
    // Officiële spec queries
    client:                             queries.client,
    bemiddeling:                        queries.bemiddeling,
    bemiddelingspecificatie:            queries.bemiddelingspecificatie,
    overdracht:                         queries.overdracht,
    regiehouder:                        queries.regiehouder,
    // Interne portaal queries
    bemiddelingenByZorgkantoor:         queries.bemiddelingenByZorgkantoor,
    bemiddelingByWlzIndicatieId:        queries.bemiddelingByWlzIndicatieId,
    actieveToewijzingenVoorInstelling:  queries.actieveToewijzingenVoorInstelling,
    alleInstellingen:                   queries.alleInstellingen,
    testgevallen:                       queries.testgevallen,
    regiehouderTestgevallen:            queries.regiehouderTestgevallen,
    overdrachtTestgevallen:             queries.overdrachtTestgevallen,
    clientById:                         queries.clientById,
  },

  Mutation: {
    bemiddelingAanmaken:               mutations.bemiddelingAanmaken,
    bemiddelingspecificatieAanmaken:   mutations.bemiddelingspecificatieAanmaken,
    toewijzingBeeindigen:              mutations.toewijzingBeeindigen,
    regiehouderVastleggen:             mutations.regiehouderVastleggen,
    clientAanmaken:                    mutations.clientAanmaken,
    clientBijwerken:                   mutations.clientBijwerken,
    contactpersoonAanmaken:            mutations.contactpersoonAanmaken,
    contactgegevensAanmaken:           mutations.contactgegevensAanmaken,
    overdrachtAanmaken:                mutations.overdrachtAanmaken,
    contactpersoonBijwerken:           mutations.contactpersoonBijwerken,
    contactgegevensBijwerken:          mutations.contactgegevensBijwerken,
    bemiddelingBijwerken:              mutations.bemiddelingBijwerken,
    bemiddelingspecificatieBijwerken:  mutations.bemiddelingspecificatieBijwerken,
    regiehouderBijwerken:              mutations.regiehouderBijwerken,
    bemiddelingspecificatieVerwijderen: mutations.bemiddelingspecificatieVerwijderen,
    regiehouderVerwijderen:             mutations.regiehouderVerwijderen,
    overdrachtBijwerken:                mutations.overdrachtBijwerken,
    overdrachtVerwijderen:              mutations.overdrachtVerwijderen,
  },

  // Field resolvers
  Bemiddeling:              queries.Bemiddeling,
  Client:                   queries.Client,
  Contactpersoon:           queries.Contactpersoon,
  Bemiddelingspecificatie:  queries.Bemiddelingspecificatie,
  Regiehouder:              queries.Regiehouder,
  ClientContactgegevens:    queries.ClientContactgegevens,
  // QBR-0007/0008: Overdracht en Overdrachtspecificatie type resolvers
  Overdracht:               queries.Overdracht,
  Overdrachtspecificatie:   queries.Overdrachtspecificatie,
};
