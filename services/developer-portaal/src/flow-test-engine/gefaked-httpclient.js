// ═══════════════════════════════════════════════════════════════════
// gefaked-httpclient.js — Auto-httpClient voor gefaked-modus (ITEM-0073)
// ───────────────────────────────────────────────────────────────────
// Ontstaan uit tester-bevinding (ITEM-0073-test.md): in gefaked-modus
// stuurde de runner de stub-JWT (`stub-signature-not-verified`) naar
// de PEP-mock-routes, die volledige signature-validatie doen en HTTP 401
// teruggaven. De bedoeling van "gefaked" is echter: adresboek/token/PEP
// worden GESTUBD; de raadplegingen mogen de PEP NIET echt raken. De
// unit-tests slaagden alleen omdat zij een `stubHttp`-mock injecteerden;
// de HTTP-endpoint- en CLI-executiepaden misten die injectie.
//
// Deze module levert een fetchClient-achtige httpClient die:
//   (a) POST /<register>-mock/graphql   → mock-graphql-schema-executie
//       tegen de ingebouwde fixtures. Zelfde bron (services/developer-
//       portaal/src/fixtures/) als de PEP-mock-routes gebruiken; de
//       response is realistisch en spec-conform. Het request wordt WEL
//       nog door de 6-punts-validatie in raadpleger.voerStapUit heen
//       geleid — de httpClient wordt alleen tussen de validator en de
//       PEP geplaatst.
//   (b) POST /api/flowtest/ontvang-notificatie → schrijft de payload
//       direct in de ontvanger-buffer (via ontvanger.bewaar) en levert
//       een GraphQL-vormige ack terug. Voorkomt HTTP-loopback op
//       developer-portaal-zelf en werkt óók in test-processen zonder
//       draaiende Express-server.
//   (c) elke andere URL → doorgeschoven naar echte fetchClient (defensief).
//
// De context-builder (`context.js`) wire't deze module automatisch in
// wanneer `mode === 'gefaked'` en de caller GEEN httpClient meegeeft
// (test-injectie via `httpClient: stubHttp` blijft dus mogelijk).
// ═══════════════════════════════════════════════════════════════════

'use strict';

const fetchClient = require('../fetch-client');
const { graphql } = require('graphql');

// URL-herkenning: PEP-mock-routes `/br-mock/graphql`, `/ir-mock/graphql`,
// `/lr-mock/graphql`. Case-insensitief op host, exact op pad. Optionele
// trailing slash. Case: alleen op de subpath-token.
// Sinds "echte registers leidend" raadpleegt de runner `/{reg}/graphql`;
// in gefaked-modus blijven beide paden uit de fixtures beantwoord.
const REGISTER_URL_RX = /\/(br|ir|lr)(?:-mock)?\/graphql\/?(?:\?.*)?$/;
const NOTIFICATIE_URL_RX = /\/api\/flowtest\/ontvang-notificatie\/?(?:\?.*)?$/;

function bouwGefakedHttpClient({ realHttpClient, mockGraphql, ontvanger, onIntercept } = {}) {
  const echtHttp = realHttpClient || fetchClient;
  // Lazy require — voorkomt cycle bij module-load van context.js.
  const mockMod  = mockGraphql   || require('../mock-graphql');
  const ontvMod  = ontvanger     || require('./notificatie-ontvanger');
  const traceren = typeof onIntercept === 'function' ? onIntercept : () => {};

  async function voerMockGraphqlUit(register, body) {
    const schema = mockMod.getSchema(register);
    if (!schema) {
      return {
        status: 500,
        data: { errors: [{ message: `Geen mock-schema voor register '${register}'` }] },
      };
    }
    const query         = body && body.query;
    const variables     = body && body.variables;
    const operationName = body && body.operationName;
    if (!query || typeof query !== 'string') {
      return {
        status: 400,
        data: { errors: [{ message: 'GraphQL body verplicht: { query: string, variables?, operationName? }' }] },
      };
    }
    const resultaat = await graphql({
      schema,
      source:         query,
      variableValues: variables || undefined,
      operationName:  operationName || undefined,
    });
    return { status: 200, data: resultaat };
  }

  async function post(url, body, config = {}) {
    if (typeof url !== 'string') {
      return echtHttp.post(url, body, config);
    }

    // (b) Notificatie-ontvangst → direct in ontvanger-buffer.
    // Waarom niet via HTTP naar de eigen server? (1) In unit-tests draait
    // er geen Express; (2) in productie is HTTP-loopback overbodig als de
    // runner en de ontvanger in hetzelfde proces leven. Dit past bij de
    // spec-strekking "gefaked = adresboek/PEP gestubd".
    if (NOTIFICATIE_URL_RX.test(url)) {
      const headers = (config && config.headers) || {};
      const payload = ontvMod.parseNotificatiePayload(body);
      if (!payload) {
        return {
          status: 400,
          data: { errors: [{ message: 'Onherkenbare payload voor notificatie-ontvanger' }] },
        };
      }
      const entry = ontvMod.bewaar(payload, headers);
      traceren({ soort: 'notificatie', url, recordID: ontvMod.eersteRecordId(payload) });
      return {
        status: 200,
        data: {
          data: {
            zendNotificatie: {
              notificatieID: `flowtest-gefaked-${entry.ontvangenAt}`,
            },
          },
        },
      };
    }

    // (a) PEP-mock-URL → schema-executie tegen fixtures. De PEP wordt hier
    // BEWUST omzeild (gefaked = geen JWT-validatie, geen PDP-call).
    const m = url.match(REGISTER_URL_RX);
    if (m) {
      const register = m[1];
      traceren({ soort: 'mock-graphql', url, register });
      return voerMockGraphqlUit(register, body);
    }

    // (c) Onbekend endpoint → doorschuiven. In de praktijk niet bereikt
    // wanneer runner correct in gefaked-modus draait; defensief.
    return echtHttp.post(url, body, config);
  }

  async function get(url, config) {
    // GET-verkeer (bv. adresboek-lookup in echt-modus) wordt niet gebruikt
    // in gefaked-modus — trigger.js zit binnen `mode==='gefaked'` op
    // triggerGefaked (POST-only). Toch behouden we een pad zodat een
    // toekomstige uitbreiding niet stilzwijgend faalt.
    return echtHttp.get(url, config);
  }

  return { post, get, __gefaked: true };
}

module.exports = {
  bouwGefakedHttpClient,
  REGISTER_URL_RX,
  NOTIFICATIE_URL_RX,
};
