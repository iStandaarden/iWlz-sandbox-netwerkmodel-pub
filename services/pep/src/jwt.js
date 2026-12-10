'use strict';
/**
 * jwt.js — JWT parsing en validatie voor de PDP
 *
 * Verwerkt de nID JWT-structuur (RFC0014 §3 / §4.1.4):
 *   - Outer JWT: RS256, gesigned door auth-server (JWKS)
 *   - Inner JWT: HS256 in _claim_sources.localhost.jwt
 *     → bevat { uzovi } of { agb } voor partijidentificatie
 *
 * Geaccepteerd: alleen nID JWT (iss: auth.nid), geverifieerd via JWKS.
 *
 * Extractievolgorde uzovi/agb:
 *   1. Nested JWT in _claim_sources.localhost.jwt
 *   2. sub claim: "uzovi:NNNN" of "agbcode:NNNNNNNN"
 *   3. Directe claims uzovi / agb_code
 */

const { createRemoteJWKSet, jwtVerify, decodeJwt } = require('jose');
const logger     = require('./logger');

const NID_AUTH_URL = process.env.NID_AUTH_URL   || 'http://auth-server:4002';

// ─── JWKS clients ─────────────────────────────────────────────────────────────

// Een nieuwe instantie heeft een lege cache. jose haalt de JWKS zelf al
// opnieuw op bij een onbekende kid (hooguit eens per 30 s); maakNidVerifier
// hieronder doet dat ook na een ongeldige handtekening.
function maakNidJwksClient() {
  try {
    return createRemoteJWKSet(new URL(`${NID_AUTH_URL}/.well-known/jwks.json`), {
      cacheMaxAge: 600_000,
    });
  } catch {
    logger.warn('nID JWKS client init mislukt');
    return null;
  }
}

// Een sleutelfout (handtekening klopt niet, of kid onbekend) kan betekenen
// dat de auth-server een nieuwe sleutel heeft, bijvoorbeeld na een herstart.
// Dan halen we de JWKS één keer opnieuw op en proberen het nog eens. Hooguit
// eens per `minIntervalMs`, zodat vervalste tokens de auth-server niet
// laten overspoelen. Andere fouten (verlopen, verkeerd algoritme) leiden
// niet tot verversen.
const SLEUTELFOUTEN = new Set(['ERR_JWKS_NO_MATCHING_KEY', 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED']);
function isSleutelFout(err) {
  return !!err && SLEUTELFOUTEN.has(err.code);
}

function maakNidVerifier({ maakClient, verifieer, nu = () => Date.now(), minIntervalMs = 30_000, log = logger } = {}) {
  let client = maakClient();
  let laatsteVerversing = -Infinity;
  return async function verifieerNid(token, kid) {
    try {
      return await verifieer(client, token, kid);
    } catch (err) {
      if (!isSleutelFout(err) || nu() - laatsteVerversing < minIntervalMs) throw err;
      laatsteVerversing = nu();
      client = maakClient();
      log.info('nID JWKS opnieuw opgehaald na sleutelfout', { error: err.message, kid });
      return verifieer(client, token, kid);
    }
  };
}

const verifieerNid = maakNidVerifier({
  maakClient: maakNidJwksClient,
  verifieer: (jwks, token) => verifyWithJwks(jwks, token),
});

// ─── UZOVI-namen (weergave) ─────────────────────────────────────────────────

const UZOVI_NAMEN = {
  '5501':'Groningen','5502':'Friesland','5503':'Drenthe','5504':'Zwolle',
  '5505':'Twente','5506':'Apeldoorn/Zutphen','5507':'Arnhem','5508':'Nijmegen',
  '5509':'Utrecht','5510':'Flevoland','5511':"'t Gooi",'5512':'Noord Holland Noord',
  '5513':'Kennemerland','5514':'Zaanstreek/Waterland','5515':'Amsterdam',
  '5516':'Amstelland/Meerlanden','5517':'Zuid-Holland Noord','5518':'Haaglanden',
  '5519':'Delft Westland Oostland','5520':'Midden-Holland','5521':'Rotterdam',
  '5523':'Zuid-Hollandse Eilanden','5524':'Waardenland','5525':'Zeeland',
  '5526':'West-Brabant','5527':'Midden-Brabant','5528':'Noordoost Brabant',
  '5529':'Zuidoost-Brabant','5530':'Noord- en Midden Limburg','5531':'Zuid-Limburg',
  '5532':'Midden-IJssel','5533':'Friesland (nieuw)',
};

// ─── Scope → operatie mapping (RFC0014 scopes) ───────────────────────────────

const SCOPE_REGISTER_MAP = {
  'registers/wlzindicatieregister/indicaties/indicatie:read':
    { register: 'indicatieregister', operaties: ['wlzIndicatie'] },
  'registers/wlzbemiddelingsregister/bemiddelingen/bemiddeling:read':
    // Exact de vijf externe root Query-velden uit Bemiddelingregister.graphql.
    // Interne extensies staan in internal-schema.js en zijn alleen bereikbaar
    // via /internal/graphql met X-Internal-Secret (buiten de PEP om). Ze horen
    // dus niet in deze allowlist. Zie ITEM-0065.
    { register: 'bemiddelingsregister', operaties: ['client', 'bemiddeling', 'bemiddelingspecificatie', 'overdracht', 'regiehouder'] },
  // Afsprakenstelsel: register-mutations gaan NIET via de PEP. Alleen
  // notificaties en meldingen kennen :create-scopes (zie hieronder). Zie
  // ITEM-0065 voor de PDP-kant.
  'registers/wlzleveringsregister/leveringen/levering:read':
    { register: 'leveringsregister', operaties: ['levering', 'leveringperiode', 'behandelingperiode', 'uitstelperiode', 'afstel', 'verzoek', 'verzoekAanbieder'] },
  'organisaties/zorgkantoor/notificaties/notificatie:create':
    { register: 'notificaties', operaties: ['zendNotificatie'] },
  'organisaties/zorgaanbieder/notificaties/notificatie:create':
    { register: 'notificaties', operaties: ['zendNotificatie'] },
  'organisaties/zorgkantoor/meldingen/melding:create':
    { register: 'meldingen', operaties: ['zendMelding'] },
  'organisaties/zorgaanbieder/meldingen/melding:create':
    { register: 'meldingen', operaties: ['zendMelding'] },
  'organisaties/indicatieorgaan/meldingen/melding:create':
    { register: 'meldingen', operaties: ['zendMelding'] },
};

// ─── Hoofd-functie ────────────────────────────────────────────────────────────

/**
 * Parseert en valideert het Bearer token.
 *
 * @param {string} authHeader  — "Bearer <token>"
 * @returns {object|null}       — claims-object of null bij ongeldig token
 */
async function parseToken(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  // 1. JWT decoderen (header preview)
  let header;
  try {
    header = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString());
  } catch {
    return null;
  }

  let preview;
  try {
    preview = decodeJwt(token);
  } catch {
    return null;
  }

  // 2. nID JWT (iss: auth.nid of kid: nid-key-<thumbprint>)
  if (preview.iss === 'auth.nid' || (typeof header.kid === 'string' && header.kid.startsWith('nid-key-'))) {
    return parseNidToken(token, header);
  }

  // Alleen nID-tokens van de auth-server zijn geldig (RFC0014).
  return null;
}

// ─── nID JWT ─────────────────────────────────────────────────────────────────

async function parseNidToken(token, header) {
  // ITEM-0003: geen dev-decode-fallback meer. Afsprakenstelsel
  // Identificatie & authenticatie §2.5: "De enige verifier van het
  // access token is het autorisatiecomponent." Een handgebouwd JWT
  // met willekeurige signatuur MOET worden geweigerd, ongeacht NODE_ENV.
  let decoded;
  try {
    decoded = await verifieerNid(token, header.kid);
  } catch (err) {
    logger.warn('nID JWKS verificatie mislukt', { error: err.message });
    return null;
  }
  return extractNidClaims(decoded);
}

/**
 * extractNidClaims — verwerkt de geneste _claim_sources structuur (RFC0014 §3).
 *
 * De agb- en uzovi-codes staan NIET direct in de payload maar in een inner JWT
 * binnen _claim_sources.localhost.jwt (HS256, NESTED_SECRET).
 */
function extractNidClaims(payload) {
  let uzovi = null, agbCode = null, kvk = null;

  // Stap 1: inner JWT uit _claim_sources.localhost.jwt
  // Bevat { uzovi } of { agb } of { kvk } voor partijidentificatie (RFC0014 §3)
  // Alleen decoderen: het nested JWT staat in de payload van het outer JWT,
  // dus de RS256-handtekening van de auth-server dekt het al. (Voorheen werd
  // eerst een HS256-verificatie geprobeerd, maar bij een fout werd het nested
  // JWT toch gedecodeerd; het resultaat was dus altijd hetzelfde.)
  const nestedJwt = payload?._claim_sources?.localhost?.jwt;
  if (nestedJwt) {
    let nested = null;
    try { nested = decodeJwt(nestedJwt); } catch { /* ongeldig formaat: negeren */ }
    uzovi   = nested?.uzovi || null;
    agbCode = nested?.agb   || null;
    kvk     = nested?.kvk   || null;  // CIZ identificatie (KVK 62253778)
  }

  // Stap 2: sub claim als fallback (bijv. "uzovi:5509", "agbcode:12345678", "kvk:62253778")
  if (!uzovi && !agbCode && !kvk) {
    const sub = payload.sub || '';
    if (sub.startsWith('uzovi:'))   uzovi   = sub.slice(6);
    if (sub.startsWith('agbcode:')) agbCode = sub.slice(8);
    if (sub.startsWith('kvk:'))     kvk     = sub.slice(4);  // RFC0008 §3.3.1: KVK = CIZ
  }

  // Stap 2b: systeemservices (PIP, BRONHOUDER, OPA-PDP) — sub = client_id
  // 'opa-pdp-service' is de zelf-identiteit van de PDP-PIP-service bij OPA-eigen
  // service-naar-service-aanroepen (ITEM-0051: PEP-symmetrie met PDP jwt.js,
  // waar deze entry al stond sinds ITEM-0047). Zonder deze entry kan PEP geen
  // organization_type afleiden voor PIP-GraphQL-calls vanuit OPA en faalt elke
  // pip_lookup met "Rol niet bepaalbaar uit token" → PIP_UNAVAILABLE.
  const SYSTEM_SUBS = {
    'pip-systeem':     'PIP',
    'bronhouder':      'BRONHOUDER',
    'opa-pdp-service': 'PDP_SERVICE',
  };
  const systeemRol = SYSTEM_SUBS[payload.sub] || null;

  // Stap 3: directe claims als laatste fallback
  if (!uzovi)   uzovi   = payload.uzovi    || null;
  if (!agbCode) agbCode = payload.agb_code || null;
  if (!kvk)     kvk     = payload.kvk      || null;

  // Rol: afgeleid uit partijtype
  // KVK → CIZ (conform RFC0008 §3.3.1 en afsprakenstelsel §2.2.1)
  const rol = systeemRol
    || (uzovi   ? 'ZORGKANTOOR'   :
        agbCode ? 'ZORGAANBIEDER' :
        kvk     ? 'CIZ'           : null);

  // Naam: afgeleid
  const name = (systeemRol ? `Systeemservice ${payload.sub}`
    :  uzovi   ? (UZOVI_NAMEN[uzovi] || `Zorgkantoor ${uzovi}`)
    :  agbCode ? `Zorgaanbieder ${agbCode}`
    :  kvk     ? `CIZ (KVK ${kvk})`
    :  payload.sub);

  const scopes = Array.isArray(payload.scopes) ? payload.scopes : [];

  // Scope-injectie per systeemrol (ITEM-0051 Blok H, AC15):
  //   - PIP / BRONHOUDER: tokens van auth-server hebben géén register-scope in
  //     de JWT-payload zelf; ze raadplegen meerdere registers via PEP. PEP vult
  //     daarom hier beide register-scopes aan (bestaand gedrag, ongewijzigd).
  //   - PDP_SERVICE: een PIP-token dat OPA via _pip_try_entry opvraagt is
  //     doelgericht voor één specifiek register en bevat reeds exact die ene
  //     register-scope (`_pip_scope(spec.pip.register)`). Automatische
  //     uitbreiding zou een tweede register-scope toevoegen, waardoor OPA in
  //     helpers.rego twee unieke register-aanduidingen afleidt en main.rego
  //     SCOPE_MISMATCH triggert. PDP_SERVICE-tokens behouden daarom hun
  //     enkele register-scope ongewijzigd.
  if (systeemRol === 'PIP' || systeemRol === 'BRONHOUDER') {
    scopes.push(
      'registers/wlzindicatieregister/indicaties/indicatie:read',
      'registers/wlzbemiddelingsregister/bemiddelingen/bemiddeling:read',
    );
  }

  // partij_id: altijd afgeleid — identiek aan productie nID-token
  const partij_id = uzovi   ? `uzovi:${uzovi}`    :
                    agbCode ? `agbcode:${agbCode}` :
                    kvk     ? `kvk:${kvk}`         : null;

  // instantie_type — vereist bij notificaties (RFC0008 §3.6 + RFC0014 §4.1.4)
  // KVK = CIZ, UZOVI = Zorgkantoor, AGB = Zorgaanbieder
  const instantie_type = uzovi   ? 'UZOVI'   :
                         agbCode ? 'AGB'     :
                         kvk     ? 'KVK'     : null;

  return {
    sub:            payload.sub,
    rol,
    partij_id,
    uzovi,
    agb_code:       agbCode,
    kvk,
    name,
    scopes,
    instantie_type,
    nid_token:      true,
    exp:            payload.exp     || null,
    aud:            payload.aud     || null,
    consent_id:     payload.consent_id || null,
    act:            payload.act     || null,
  };
}

// ─── JWKS hulpfunctie ────────────────────────────────────────────────────────

// jose kiest de sleutel zelf op basis van de kid in de header.
async function verifyWithJwks(jwks, token) {
  if (!jwks) throw new Error('JWKS client niet beschikbaar');
  const { payload } = await jwtVerify(token, jwks, { algorithms: ['RS256'] });
  return payload;
}

// ─── Scope-validatie hulpfunctie ─────────────────────────────────────────────

/**
 * Controleert of de token-scopes de gevraagde operatie op het register dekken.
 * RFC0014 §6 foutcode [14] bij mismatch.
 *
 * @param {string[]} scopes    — scopes uit het token
 * @param {string}   register  — 'indicatieregister' | 'bemiddelingsregister'
 * @param {string}   operatie  — GraphQL-operatienaam
 * @returns {{ ok: boolean, reden?: string }}
 */
function validateScopes(scopes, register, operatie) {
  if (!scopes || scopes.length === 0) {
    return { ok: false, reden: 'Token bevat geen scopes' };
  }

  const matchingScope = scopes.find(s => {
    const mapping = SCOPE_REGISTER_MAP[s];
    if (!mapping) return false;
    // Notificatie- en melding-scopes dekken NOOIT een register-query.
    // Een token met alleen notificatie-scope heeft geen leesrecht op een register.
    // RFC0014 §6.2 [14]: Request Does Not Match Scopes.
    if (mapping.register === 'notificaties' || mapping.register === 'meldingen') return false;
    if (mapping.register !== register) return false;
    if (!mapping.operaties || mapping.operaties.length === 0) return true;
    return mapping.operaties.some(o => o.toLowerCase() === operatie.toLowerCase());
  });

  if (!matchingScope) {
    return {
      ok: false,
      reden: `Scope dekt operatie '${operatie}' op register '${register}' niet`,
    };
  }
  return { ok: true };
}

module.exports = { parseToken, extractNidClaims, validateScopes, maakNidVerifier, isSleutelFout };
