// resolvers/index.js — samengevoegde resolvers
// Conform schema v1.7.0 — UUID scalar toegevoegd, Client.indicaties verwijderd
const { GraphQLScalarType, Kind } = require('graphql');
const { queries, wlzIndicatieFieldResolvers, clientFieldResolvers, contactPersoonFieldResolvers, BeperkingResolver } = require('./queries');
const mutations = require('./mutations');

const DateScalar = new GraphQLScalarType({
  name: 'Date',
  description: 'ISO 8601 datum (YYYY-MM-DD)',
  serialize(value) {
    if (value instanceof Date) return value.toISOString().split('T')[0];
    if (typeof value === 'string') return value.split('T')[0];
    return null;
  },
  parseValue(value) { return value; },
  parseLiteral(ast) {
    if (ast.kind === Kind.STRING) return ast.value;
    return null;
  }
});

const DateTimeScalar = new GraphQLScalarType({
  name: 'DateTime',
  description: 'ISO 8601 datum+tijd',
  serialize(value) {
    if (value instanceof Date) return value.toISOString();
    if (typeof value === 'string') return value;
    return null;
  },
  parseValue(value) { return value; },
  parseLiteral(ast) {
    if (ast.kind === Kind.STRING) return ast.value;
    return null;
  }
});

// UUID scalar — conform spec (behandeld als String)
const UUIDScalar = new GraphQLScalarType({
  name: 'UUID',
  description: 'UUID v4',
  serialize(value)  { return value; },
  parseValue(value) { return value; },
  parseLiteral(ast) {
    if (ast.kind === Kind.STRING) return ast.value;
    return null;
  }
});

const resolvers = {
  Date:     DateScalar,
  DateTime: DateTimeScalar,
  UUID:     UUIDScalar,

  Query: queries,

  Mutation: {
    indicatieAanmaken:      mutations.indicatieAanmaken,
    indicatieWijzigen:      mutations.indicatieWijzigen,
    vervaldatumRegistreren: mutations.vervaldatumRegistreren,
    vervaldatumWijzigen:    mutations.vervaldatumWijzigen,
  },

  WlzIndicatie: {
    ...wlzIndicatieFieldResolvers,
  },

  Client: {
    ...clientFieldResolvers,
  },

  ContactPersoon: {
    ...contactPersoonFieldResolvers,
  },

  Beperking: {
    ...BeperkingResolver,
  },
};

module.exports = resolvers;
