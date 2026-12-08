// yoga.js — GraphQL Yoga opbouw voor het Bemiddelingsregister (POC: Apollo → Yoga)
//
// Los van index.js zodat de HTTP-laag zonder DB/Docker te testen is
// (zie yoga.test.js). index.js levert typeDefs, resolvers en de context-
// factories aan; deze module bepaalt alleen het servergedrag.
//
// Pariteit met de vorige Apollo Server v4-configuratie:
//   - introspection uit bij NODE_ENV=production   → useDisableIntrospection
//   - csrfPrevention (Apollo default aan)          → useCSRFPrevention, met dezelfde
//                                                     preflight-headers als Apollo
//   - formatError (alleen loggen)                  → onResultProcess-plugin
//   - geen GraphiQL / landingpage                  → graphiql:false, landingPage:false
//
// Bewuste afwijking van Apollo:
//   - extern /graphql maskeert onverwachte (niet-GraphQLError) fouten tot
//     "Unexpected error." — geen DB-/stack-details naar andere partijen via de PEP.
//     Het origineel wordt wel gelogd. Intern /internal/graphql maskeert niet
//     (de bronhouder ziet dezelfde meldingen als onder Apollo).
//
// HTTP-gedrag volgt GraphQL-over-HTTP: bij Accept: application/graphql-response+json
// (zoals de PEP stuurt, RFC0040 §2.4) geven parse-/validatiefouten HTTP 400.

const { createYoga, createSchema, maskError } = require('graphql-yoga');
const { useDisableIntrospection } = require('@graphql-yoga/plugin-disable-introspection');
const { useCSRFPrevention } = require('@graphql-yoga/plugin-csrf-prevention');
const { parse, print } = require('graphql');

// Zelfde headers die Apollo v4 csrfPrevention accepteert, plus Yoga's eigen header.
const CSRF_HEADERS = ['x-apollo-operation-name', 'apollo-require-preflight', 'x-graphql-yoga-csrf'];

function useFoutLogging(logger, endpoint) {
  const logErrors = (result) => {
    if (!result || !Array.isArray(result.errors)) return;
    for (const e of result.errors) {
      logger.error('GraphQL fout', {
        endpoint,
        message: e.message,
        code:    e.extensions?.code,
        path:    e.path,
      });
    }
  };
  return {
    onResultProcess({ result }) {
      if (Array.isArray(result)) result.forEach(logErrors);
      else logErrors(result);
    },
  };
}

// @graphql-tools/merge muteert bij het samenvoegen het meegegeven DocumentNode:
// het `schema { query: Query }`-blok uit schema.js krijgt er `mutation: Mutation`
// bij. Daarna faalt een volgende build van het externe schema ("Unknown type
// Mutation"). Elke build krijgt daarom een eigen kopie.
const kopie = (doc) => parse(print(doc));

function maakYoga({ endpoint, typeDefs, resolvers, context, logger, maskeer }) {
  const isProd = process.env.NODE_ENV === 'production';
  return createYoga({
    graphqlEndpoint: endpoint,
    schema: createSchema({
      typeDefs: Array.isArray(typeDefs) ? typeDefs.map(kopie) : kopie(typeDefs),
      resolvers,
    }),
    context,
    graphiql: false,
    landingPage: false,
    logging: false,
    maskedErrors: maskeer
      ? {
          maskError(error, message, isDev) {
            const masked = maskError(error, message, isDev);
            if (masked !== error) {
              const orig = error?.originalError || error;
              logger.error('GraphQL onverwachte fout (gemaskeerd naar client)', {
                endpoint,
                message: orig?.message,
                stack:   orig?.stack,
              });
            }
            return masked;
          },
        }
      : false,
    plugins: [
      useCSRFPrevention({ requestHeaders: CSRF_HEADERS }),
      ...(isProd ? [useDisableIntrospection()] : []),
      useFoutLogging(logger, endpoint),
    ],
  });
}

/**
 * maakYogaServers — twee onafhankelijke Yoga-instances (ITEM-0045 AC9)
 *   extern:  alleen spec-conform schema — /graphql (PEP-ingang)
 *   intern:  spec + sandbox-extensies   — /internal/graphql
 */
function maakYogaServers({ typeDefs, internalTypeDefs, externalResolvers, resolvers,
                           externalContext, internalContext, logger }) {
  return {
    externalYoga: maakYoga({
      endpoint: '/graphql',
      typeDefs,
      resolvers: externalResolvers,
      context: externalContext,
      logger,
      maskeer: true,
    }),
    internalYoga: maakYoga({
      endpoint: '/internal/graphql',
      typeDefs: [typeDefs, internalTypeDefs],
      resolvers,
      context: internalContext,
      logger,
      maskeer: false,
    }),
  };
}

module.exports = { maakYogaServers, CSRF_HEADERS };
