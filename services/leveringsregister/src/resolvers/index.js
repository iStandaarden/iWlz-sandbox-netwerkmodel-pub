// resolvers/index.js — Combineert query, mutation en field resolvers
'use strict';

const { queryResolvers, fieldResolvers } = require('./queries');
const { mutationResolvers }              = require('./mutations');

module.exports = {
  Query:    queryResolvers,
  Mutation: mutationResolvers,
  ...fieldResolvers,
};
