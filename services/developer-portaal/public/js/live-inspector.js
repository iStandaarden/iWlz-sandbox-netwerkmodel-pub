/* live-inspector.js — iWlz Architectuur Inspector
   Initialisatie via init_live_inspector() door app.js
*/
'use strict';

function init_live_inspector() {

  // ── State ──────────────────────────────────────────────────────────────
  let mode        = 'kaart';  // kaart | live | replay | tijdlijn
  let sseSource   = null;
  let allEvents   = [];       // alle ontvangen events [{...}]
  let traceMap    = {};       // traceId → [events]
  let nodeEvents  = {};       // component → [events]  (voor modal)

  // replay state
  let replayTraces    = [];
  let replayTraceIdx  = 0;
  let replayStepIdx   = 0;
  let replayPlaying   = false;
  let replayTimer     = null;
  // Replay-tempo: ms per stap. 'snel' was het oude vaste tempo (700 ms).
  // animFactor schaalt alle animatieduren mee (1 = live), zodat pakketjes en
  // lijnen niet over elkaar heen lopen bij een trager tempo.
  const REPLAY_TEMPO = { langzaam: 2600, normaal: 1600, snel: 700 };
  let replayTempo = localStorage.getItem('li-replay-tempo') || 'normaal';
  if (!REPLAY_TEMPO[replayTempo]) replayTempo = 'normaal';
  let animFactor = 1;
  const vt = (ms) => Math.round(ms * animFactor);

  // modal state
  let modalNode           = null;  // huidige node-id in modal
  let modalHighlightTid   = null;  // traceId om te highlighten (bijv. via hop-pill)

  // animatie timeouts
  const edgeTimers = {};
  const nodeTimers = {};
  // pipTimers: aparte timer-slots per node voor de npip-staat. BEWUST
  // gescheiden van nodeTimers zodat npip en na/nok/nerr kunnen coëxisteren
  // zonder elkaars classList.remove te triggeren (ITEM-0056 AC-6/AC-8).
  const pipTimers = {};

  // ── DOM refs ───────────────────────────────────────────────────────────
  const root       = document.getElementById('li-root');
  const svg        = document.getElementById('li-svg');
  const evList     = document.getElementById('li-ev-list');
  const evCount    = document.getElementById('li-count');
  const connBadge  = document.getElementById('li-conn-badge');
  const clearBtn   = document.getElementById('li-clear-btn');
  const hint       = document.getElementById('li-hint');
  const replayBar  = document.getElementById('li-replay-bar');
  const traceSelect= document.getElementById('li-trace-select');
  const stepInfo   = document.getElementById('li-step-info');
  const overlay    = document.getElementById('li-overlay');
  const modal      = document.getElementById('li-modal');

  // modal refs
  const mBadge      = document.getElementById('li-mbadge');
  const mName       = document.getElementById('li-mname');
  const mTrace      = document.getElementById('li-mtrace');
  const mClose      = document.getElementById('li-mclose');
  const flowContent = document.getElementById('li-flow-content');

  // ── Component kleuren: eenmalig opgelost vanuit CSS tokens ────────────
  // Resolveert ZIN-tokens naar concrete hex-waarden zodat ze bruikbaar zijn
  // als SVG-presentatieattribuut (fill/stroke) en in packet-animaties.
  // Deze lookup voedt NODE_META.color en de packet-kleuren verderop.
  function resolveToken(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }
  const RESOLVED_COMPONENT_COLOR = {
    pep:         resolveToken('--kleur-donkergroen'),
    pdp:         resolveToken('--kleur-paars'),
    opa:         resolveToken('--component-opa'),
    authzen:     resolveToken('--kleur-paars'),
    authzen_pre: resolveToken('--kleur-lint-blauw'),
    zk:          resolveToken('--kleur-lint-blauw'),
    za:          resolveToken('--kleur-lint-blauw'),
    ciz:         resolveToken('--kleur-lint-blauw'),
    nginx:       resolveToken('--kleur-donkergroen'),
    adres:       resolveToken('--component-adresboek'),
    auth:        resolveToken('--component-auth'),
    br:          resolveToken('--component-register'),
    ir:          resolveToken('--component-register'),
    lr:          resolveToken('--component-register'),
    gedempt:     resolveToken('--kleur-gedempt'),
    fout:        resolveToken('--status-fout'),
    gelukt:      resolveToken('--status-gelukt'),
  };

  // ── Node → badge & color mapping ──────────────────────────────────────
  // Color is de opgeloste hex (via resolveToken) zodat setAttribute('fill',...)
  // en setAttribute('stroke',...) in SVG-presentatieattributen een geldige
  // waarde krijgen (CSS var() werkt niet op bare presentatieattributen).
  const NODE_META = {
    pep:   { label: 'PEP',                  color: RESOLVED_COMPONENT_COLOR.pep,         bg: 'var(--kleur-vlak-zacht)' },
    pdp:   { label: 'PDP',                  color: RESOLVED_COMPONENT_COLOR.pdp,         bg: 'var(--kleur-vlak-zacht)' },
    opa:   { label: 'OPA',                  color: RESOLVED_COMPONENT_COLOR.opa,         bg: 'var(--kleur-vlak-zacht)' },
    authzen:     { label: 'PDP',              color: RESOLVED_COMPONENT_COLOR.authzen,     bg: 'var(--kleur-vlak-zacht)' },
    authzen_pre: { label: 'Preprocessor',    color: RESOLVED_COMPONENT_COLOR.authzen_pre, bg: 'var(--kleur-vlak-zacht)' },
    zk:    { label: 'Zorgkantoor',          color: RESOLVED_COMPONENT_COLOR.zk,          bg: 'var(--kleur-vlak-zacht)' },
    za:    { label: 'ZA Portaal',           color: RESOLVED_COMPONENT_COLOR.za,          bg: 'var(--kleur-vlak-zacht)' },
    ciz:   { label: 'CIZ',                  color: RESOLVED_COMPONENT_COLOR.ciz,         bg: 'var(--kleur-vlak-zacht)' },
    nginx: { label: 'nginx / mTLS',         color: RESOLVED_COMPONENT_COLOR.nginx,       bg: 'var(--kleur-vlak-zacht)' },
    adres: { label: 'Adresboek',            color: RESOLVED_COMPONENT_COLOR.adres,       bg: 'var(--kleur-vlak-zacht)' },
    auth:  { label: 'Auth-server',          color: RESOLVED_COMPONENT_COLOR.auth,        bg: 'var(--kleur-vlak-zacht)' },
    br:    { label: 'Bemiddelingsregister', color: RESOLVED_COMPONENT_COLOR.br,          bg: 'var(--kleur-vlak-zacht)' },
    ir:    { label: 'Indicatieregister',    color: RESOLVED_COMPONENT_COLOR.ir,          bg: 'var(--kleur-vlak-zacht)' },
    lr:    { label: 'Leveringsregister',    color: RESOLVED_COMPONENT_COLOR.lr,          bg: 'var(--kleur-vlak-zacht)' },
  };

  // Opgeloste edge-stroke-kleuren voor Playwright-tests (AC 7): elke
  // li-edge krijgt het stroke-attribuut op concrete hex zodat getAttribute
  // ('stroke') een hex retourneert ook al staat de kleur in style:stroke:var().
  // Dit draait één keer na DOM-ready.
  function syncEdgeStrokeAttributes() {
    document.querySelectorAll('.li-edge').forEach(el => {
      const inlineStyle = el.getAttribute('style') || '';
      // stroke:none onzichtbare edges krijgen stroke="none" attribuut
      if (/stroke\s*:\s*none/.test(inlineStyle)) {
        el.setAttribute('stroke', 'none');
        return;
      }
      const computed = getComputedStyle(el).stroke;
      if (!computed || computed === 'none' || computed.trim() === '') return;
      // rgb(169, 0, 97) → #a90061
      const m = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(computed);
      if (!m) return;
      const hex = '#' + [m[1], m[2], m[3]].map(x => parseInt(x,10).toString(16).padStart(2,'0')).join('');
      el.setAttribute('stroke', hex);
    });
  }

  // ── Node info panels (Kaart-modus) ────────────────────────────────────
  // Rijke uitleg per component, getoond als je in Kaart-modus op een node klikt.
  // Geschreven vanuit productie-perspectief voor softwareleveranciers.

  const NODE_INFO = {
    zk: {
      title: 'Zorgkantoor',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--kleur-lint-blauw)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De zorgkantoorsoftware is de applicatie waarmee het <strong style="color:var(--kleur-lint-blauw)">zorgkantoor</strong> de langdurige zorg coördineert voor cliënten in haar regio. Het zorgkantoor is <strong style="color:var(--kleur-lint-blauw)">bronhouder</strong> van het Bemiddelingsregister en beheert daarmee alle toewijzingen van zorg aan zorgaanbieders.<br><br>
            <strong>Kernfuncties:</strong><br>
            • Verwerken van nieuwe Wlz-indicaties van het CIZ<br>
            • Toewijzen van zorg aan zorgaanbieders (bemiddelingspecificaties)<br>
            • Beheren van cliëntdossiers met contactpersonen en contactgegevens<br>
            • Aanstellen van regiehouders voor zorgcoördinatie<br>
            • Overdragen van cliënten naar ander zorgkantoor bij verhuizing<br>
            • Ontvangen en verwerken van notificaties (indicaties, leveringen)<br>
            • Raadplegen van leveringsstatus bij zorgaanbieders via het Leveringsregister
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            In productie is het zorgkantoor-portaal de <strong style="color:var(--component-adresboek)">eigen applicatie van het zorgkantoor</strong>: geen centraal systeem. Elke zorgkantoor-organisatie (geïdentificeerd door een UZOVI-code, bv. <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">3311</code>) bouwt of koopt deze software zelf.<br><br>
            Het portaal communiceert met het netwerk via de PEP (bij VECOZO). Het synchroniseert lokale mutaties naar het centrale Bemiddelingsregister en ontvangt notificaties van CIZ en andere partijen.<br><br>
            <strong>Datastromen:</strong><br>
            • <span style="color:var(--component-register)">Raadpleegt</span> Indicatieregister (via PEP): indicaties van CIZ<br>
            • <span style="color:var(--component-register)">Raadpleegt</span> Leveringsregister (via PEP): leveringsstatus van zorgaanbieders<br>
            • <span style="color:var(--status-gelukt)">Schrijft naar</span> Bemiddelingsregister: eigen toewijzingen<br>
            • <span style="color:var(--component-opa)">Ontvangt</span> notificaties van CIZ (nieuwe/vervallen indicaties) en zorgaanbieders (leveringswijzigingen)
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">GraphQL</strong>: alle cross-partij communicatie verloopt via GraphQL queries en mutations<br>
            • <strong style="color:var(--status-gelukt)">OAuth 2.0</strong>: client_credentials flow met VECOZO-certificaten<br>
            • <strong style="color:var(--status-gelukt)">JWT</strong>: access tokens met rol, UZOVI, scopes en audience<br>
            • <strong style="color:var(--status-gelukt)">mTLS</strong>: wederzijdse TLS-authenticatie met VECOZO systeemcertificaten<br>
            • <strong style="color:var(--status-gelukt)">Notificaties</strong>: via <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">zendNotificatie</code> mutation op de PEP
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De sandbox heeft geen eigen zorgkantoor-portaal. Je speelt het zorgkantoor op de pagina <strong>Bronhouder spelen</strong>: toewijzen, wijzigen, beëindigen of een regiehouder vastleggen. Het Bemiddelingsregister legt de wijziging vast en stuurt zelf de notificaties.<br><br>
            Notificaties aan een zorgkantoor komen binnen bij de sandbox-ontvanger van het developer-portaal. Raadplegen als zorgkantoor kan met een token van <strong>Token voor eigen queries</strong>.
          </div>` }
      ]
    },

    za: {
      title: 'Zorgaanbieder Portaal',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--kleur-lint-blauw)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het Zorgaanbieder Portaal is de applicatie waarmee de <strong style="color:var(--kleur-lint-blauw)">zorgaanbieder</strong> haar zorglevering registreert en coördineert. De zorgaanbieder is <strong style="color:var(--kleur-lint-blauw)">bronhouder</strong> van het Leveringsregister.<br><br>
            <strong>Kernfuncties:</strong><br>
            • Ontvangen van toewijzingen (bemiddelingspecificaties) van het zorgkantoor<br>
            • Registreren van leveringperiodes, behandelperiodes en uitstelperiodes<br>
            • Registreren van afstel (wanneer zorg niet geleverd kan worden)<br>
            • Indienen van verzoeken aan het zorgkantoor (bv. herindicatie)<br>
            • Inzien van informatieve toewijzingen van andere zorgaanbieders<br>
            • Raadplegen van contactpersonen en regiehouders uit het Bemiddelingsregister<br>
            • Verzenden en ontvangen van notificaties
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            In productie is het ZA Portaal de <strong style="color:var(--component-adresboek)">eigen applicatie van de zorgaanbieder</strong>: geïdentificeerd door een AGB-code (bv. <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">12341234</code>). Elke zorgaanbieder bouwt of koopt deze software.<br><br>
            <strong>Datastromen:</strong><br>
            • <span style="color:var(--component-register)">Raadpleegt</span> Bemiddelingsregister (via PEP): toewijzingen, contactpersonen, regiehouders<br>
            • <span style="color:var(--component-register)">Raadpleegt</span> Indicatieregister (via PEP): indicatiegegevens van cliënten<br>
            • <span style="color:var(--status-gelukt)">Schrijft naar</span> Leveringsregister: eigen leveringgegevens<br>
            • <span style="color:var(--component-opa)">Verzendt</span> 14 notificatietypen naar zorgkantoor bij leveringswijzigingen
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">GraphQL</strong>: raadplegingen en notificaties via GraphQL<br>
            • <strong style="color:var(--status-gelukt)">OAuth 2.0</strong>: client_credentials flow met AGB-code als client_id<br>
            • <strong style="color:var(--status-gelukt)">JWT</strong>: tokens met rol=ZORGAANBIEDER, AGB-code, scopes<br>
            • <strong style="color:var(--status-gelukt)">mTLS</strong>: wederzijdse certificaat-authenticatie via VECOZO<br>
            • <strong style="color:var(--status-gelukt)">Autorisatie</strong>: toegang bepaald door BRA-regels (bemiddeling) en IRA-regels (indicatie)
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het ZA Portaal draait op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">http://localhost:3002</code>. Het simuleert een zorgaanbieder met voorgeladen testdata inclusief bestaande leveringen en toewijzingen.<br><br>
            Synchronisatie naar het Leveringsregister verloopt via een interne queue. Lokale wijzigingen worden gebufferd en in batch gesynchroniseerd.
          </div>` }
      ]
    },

    ciz: {
      title: 'CIZ',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--kleur-lint-blauw)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De CIZ-software is de applicatie van het <strong style="color:var(--kleur-lint-blauw)">Centrum Indicatiestelling Zorg (CIZ)</strong>. Het CIZ is de enige organisatie die Wlz-indicaties mag afgeven en is <strong style="color:var(--kleur-lint-blauw)">bronhouder</strong> van het Indicatieregister.<br><br>
            <strong>Kernfuncties:</strong><br>
            • Vaststellen van Wlz-indicaties (zorgzwaartepakketten, grondslagen, beperkingen, stoornissen)<br>
            • Bepalen van het verantwoordelijk zorgkantoor op basis van postcode (via PDOK/BAG)<br>
            • Registreren van WZD-verklaringen (Wet Zorg en Dwang)<br>
            • Notificeren van het verantwoordelijk zorgkantoor bij nieuwe of vervallen indicaties
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het CIZ is een <strong style="color:var(--component-adresboek)">zelfstandig bestuursorgaan (ZBO)</strong> onder het Ministerie van VWS. Het CIZ beheert het Indicatieregister als enige bronhouder.<br><br>
            Wanneer een indicatie wordt vastgesteld, stuurt het CIZ een <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">NIEUWE_INDICATIE_ZORGKANTOOR</code> notificatie naar het verantwoordelijk zorgkantoor. Dit triggert het volledige zorgtraject.<br><br>
            <strong>Datastromen:</strong><br>
            • <span style="color:var(--status-gelukt)">Schrijft naar</span> Indicatieregister: indicaties, grondslagen, beperkingen, stoornissen<br>
            • <span style="color:var(--component-opa)">Verzendt</span> notificaties naar zorgkantoor bij nieuwe/vervallen indicaties
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">GraphQL</strong>: notificaties via <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">zendNotificatie</code> mutation<br>
            • <strong style="color:var(--status-gelukt)">IRA0004</strong>: CIZ heeft als bronhouder altijd toegang tot het Indicatieregister<br>
            • <strong style="color:var(--status-gelukt)">IDType</strong>: geïdentificeerd als "CIZ" in het netwerk
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De sandbox heeft geen eigen CIZ-portaal. Je speelt het CIZ op de pagina <strong>Bronhouder spelen</strong>: een nieuw indicatiebesluit vastleggen of een indicatie laten vervallen. Het Indicatieregister legt de wijziging vast en stuurt zelf <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">NIEUWE_INDICATIE_ZORGKANTOOR</code> of <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">VERVALLEN_INDICATIE_ZORGKANTOOR</code> naar het zorgkantoor.
          </div>` }
      ]
    },

    pep: {
      title: 'Policy Enforcement Point',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De PEP is het <strong style="color:var(--status-gelukt)">centrale toegangspunt</strong> voor alle cross-partij communicatie in het iWlz-netwerk. Elk verzoek van een zorgkantoor, zorgaanbieder of CIZ aan een register loopt via de PEP. De PEP is de enige component die direct met de registers communiceert.<br><br>
            <strong>Verwerkingsstappen per verzoek:</strong><br>
            <span style="color:var(--kleur-gedempt)">1.</span> JWT-token valideren (handtekening, verloopdatum, audience)<br>
            <span style="color:var(--kleur-gedempt)">2.</span> GraphQL-query parsen en vertalen naar AuthZEN-evaluatieverzoek<br>
            <span style="color:var(--kleur-gedempt)">3.</span> Autorisatiebeslissing opvragen bij PDP<br>
            <span style="color:var(--kleur-gedempt)">4.</span> Bij toestemming: verzoek doorsturen naar het juiste register<br>
            <span style="color:var(--kleur-gedempt)">5.</span> Respons terugsturen naar de afnemer met trace-headers
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De PEP wordt in productie beheerd door <strong style="color:var(--component-adresboek)">VECOZO</strong> als onderdeel van de gedeelde netwerkinfrastructuur. Alle netwerkdeelnemers communiceren via dezelfde PEP-instanties. De exacte endpoints zijn beschikbaar via het Adresboek.<br><br>
            De PEP voegt trace-headers toe (<code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">X-B3-TraceId</code>, <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">X-B3-SpanId</code>) voor gedistribueerde tracing.
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">GraphQL over HTTP</strong>: POST met application/json body<br>
            • <strong style="color:var(--status-gelukt)">OAuth 2.0 Bearer</strong>: JWT in Authorization header<br>
            • <strong style="color:var(--status-gelukt)">AuthZEN</strong>: evaluatieverzoek naar PDP conform AuthZEN-standaard<br>
            • <strong style="color:var(--status-gelukt)">mTLS</strong>: TLS 1.2+ met wederzijdse certificaatvalidatie<br>
            • <strong style="color:var(--status-gelukt)">RFC0003</strong>: iWlz GraphQL-koppelvlakspecificatie<br>
            • <strong style="color:var(--status-gelukt)">RFC0014</strong>: Functionele uitwerking aanvragen van autorisatie
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De PEP draait op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">http://localhost:4004</code>. mTLS is uitgeschakeld; services communiceren direct via HTTP. De AuthZEN Preprocessor is een sub-component binnen dezelfde PEP-service.<br><br>
            Alle register-verzoeken in deze omgeving lopen via <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">http://pep:4004</code> (Docker-netwerk).
          </div>` }
      ]
    },

    authzen_pre: {
      title: 'AuthZEN Preprocessor',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--kleur-lint-blauw)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De AuthZEN Preprocessor is een <strong style="color:var(--kleur-lint-blauw)">sub-component binnen de PEP</strong> die de GraphQL-query vertaalt naar een gestandaardiseerd AuthZEN-evaluatieverzoek. Dit verzoek wordt vervolgens naar de PDP gestuurd.<br><br>
            <strong>Verwerkingsstappen:</strong><br>
            <span style="color:var(--kleur-gedempt)">1.</span> GraphQL-query parsen en operatienaam + gevraagde velden extraheren<br>
            <span style="color:var(--kleur-gedempt)">2.</span> JWT-claims decoderen (rol, organisatie-ID, scopes)<br>
            <span style="color:var(--kleur-gedempt)">3.</span> AuthZEN-evaluatieverzoek samenstellen met subject, resource en action<br>
            <span style="color:var(--kleur-gedempt)">4.</span> Verzoek doorsturen naar PDP voor autorisatiebeslissing
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De preprocessor is een <strong style="color:var(--component-adresboek)">intern onderdeel van de PEP</strong>: geen apart netwerk-endpoint. Het AuthZEN-evaluatieverzoek volgt de opkomende <strong style="color:var(--component-adresboek)">OpenID AuthZEN</strong> standaard voor gestandaardiseerde autorisatiebeslissingen.<br><br>
            <em style="color:var(--component-opa)">Let op: AuthZEN is in productie nog niet geïmplementeerd. De verwachting is dat dit op termijn wel zal plaatsvinden. Voor deze dev-omgeving maakt dat geen verschil: de implementatie hier is al AuthZEN-conform.</em><br><br>
            <strong>AuthZEN request-structuur:</strong><br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">subject</code>: wie vraagt het aan (rol, organisatie-ID uit JWT)<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">resource</code>: welk register en welke data (uit GraphQL-query)<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">action</code>: wat wil de aanvrager doen (raadplegen, muteren)
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">OpenID AuthZEN</strong>: Access Evaluation API voor gestandaardiseerde autorisatiebeslissingen<br>
            • <strong style="color:var(--status-gelukt)">GraphQL AST</strong>: parsing van GraphQL-queries voor veld-extractie<br>
            • <strong style="color:var(--status-gelukt)">JWT</strong>: decodering van claims voor subject-identificatie
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De preprocessor draait als module binnen de PEP op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">http://localhost:4004</code>. In de Live Inspector zijn de preprocessor-events zichtbaar als aparte stappen binnen de PEP-flow.
          </div>` }
      ]
    },

    pdp: {
      title: 'Policy Decision Point',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--kleur-paars)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-paars) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De PDP neemt <strong style="color:var(--kleur-paars)">alle autorisatiebeslissingen</strong> in het iWlz-netwerk. Voor elk verzoek dat binnenkomt bij de PEP vraagt de PDP aan OPA: "Mag deze partij deze data zien?"<br><br>
            <strong>Beslissingsproces:</strong><br>
            <span style="color:var(--kleur-gedempt)">1.</span> Ontvang AuthZEN-evaluatieverzoek van PEP (subject + resource + action)<br>
            <span style="color:var(--kleur-gedempt)">2.</span> Stuur verzoek naar OPA voor beleidsevaluatie<br>
            <span style="color:var(--kleur-gedempt)">3.</span> OPA kan via Rego http.send extra registergegevens opvragen via de PEP<br>
            <span style="color:var(--kleur-gedempt)">4.</span> Retourneer beslissing: <span style="color:var(--status-gelukt)">ALLOW</span> of <span style="color:var(--status-fout)">DENY</span> + eventuele veldmasking
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De PDP wordt beheerd door <strong style="color:var(--component-adresboek)">VECOZO</strong> als onderdeel van de autorisatie-infrastructuur. De PDP is alleen intern bereikbaar vanuit de PEP: nooit direct door netwerkdeelnemers.<br><br>
            <strong>Autorisatieregels die de PDP evalueert:</strong><br>
            • <span style="color:var(--component-register)">BRA-regels</span>: Bemiddelingsregister autorisatie (BRA0001–BRA0014)<br>
            • <span style="color:var(--component-register)">IRA-regels</span>: Indicatieregister autorisatie (IRA0001–IRA0004)<br>
            • <span style="color:var(--component-register)">LRA-regels</span>: Leveringsregister autorisatie (LRA0001–LRA0006)<br><br>
            De PDP bepaalt ook <strong style="color:var(--component-adresboek)">veldniveau-autorisatie</strong>: welke specifieke GraphQL-velden de aanvrager mag zien (bv. pgbPercentage is niet zichtbaar voor zorgaanbieders).
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">OpenID AuthZEN</strong>: standaard interface voor autorisatiebeslissingen<br>
            • <strong style="color:var(--status-gelukt)">OPA/Rego</strong>: beleidsevaluatie via Open Policy Agent<br>
            • <strong style="color:var(--status-gelukt)">Cross-register lookup via Rego http.send</strong>: opvragen contextinformatie voor complexe regels<br>
            • <strong style="color:var(--status-gelukt)">RFC0014</strong>: Functionele uitwerking aanvragen van autorisatie
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De PDP draait op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">http://localhost:4003</code> en biedt een AuthZEN-conforme evaluatie-API. De PDP ontvangt verzoeken van de PEP en evalueert deze via de lokale OPA-instantie.
          </div>` }
      ]
    },

    authzen: {
      title: 'PDP: AuthZEN Endpoint',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--kleur-paars)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-paars) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Dit is het <strong style="color:var(--kleur-paars)">AuthZEN-endpoint</strong> van de PDP. Het ontvangt gestandaardiseerde evaluatieverzoeken van de PEP en vertaalt deze naar OPA-queries.<br><br>
            Het AuthZEN-endpoint is het externe interface van de PDP: de PEP communiceert uitsluitend via dit endpoint met de autorisatie-engine.
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het AuthZEN-endpoint draait als onderdeel van de <strong style="color:var(--component-adresboek)">PDP-service bij VECOZO</strong>. Het implementeert de OpenID AuthZEN Access Evaluation API 1.0 specificatie.
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">OpenID AuthZEN</strong>: Access Evaluation API 1.0<br>
            • <strong style="color:var(--status-gelukt)">JSON over HTTP</strong>: REST-achtige evaluatie-interface<br>
            • <strong style="color:var(--status-gelukt)">XACML-concepten</strong>: subject/resource/action-model voor toegangscontrole
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het AuthZEN-endpoint is bereikbaar op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">http://localhost:4003/access/v1/evaluation</code>. Je kunt het direct aanroepen om autorisatiebeslissingen te testen.
          </div>` }
      ]
    },

    opa: {
      title: 'Open Policy Agent (OPA)',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--component-opa)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-opa) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            OPA is de <strong style="color:var(--component-opa)">beleidsengine</strong> die alle autorisatieregels uitvoert. OPA evalueert Rego-beleid op basis van input van de PDP en retourneert of een verzoek is toegestaan, inclusief welke velden zichtbaar mogen zijn.<br><br>
            <strong>Beleidsregels die OPA evalueert:</strong><br>
            • <span style="color:var(--component-register)">IRA0001</span>: ZK verantwoordelijk mag indicatie raadplegen als UZOVI overeenkomt<br>
            • <span style="color:var(--component-register)">IRA0002</span>: ZK uitvoerend mag raadplegen als UZOVI op actieve bemiddelingspecificatie staat (cross-register lookup)<br>
            • <span style="color:var(--component-register)">IRA0003</span>: ZA mag raadplegen als AGB-code op actieve toewijzing staat (cross-register lookup)<br>
            • <span style="color:var(--component-register)">IRA0004</span>: CIZ heeft als bronhouder altijd toegang<br>
            • <span style="color:var(--component-register)">BRA0001–BRA0014</span>: Bemiddelingsregister veldniveau-autorisatie per rol<br>
            • <span style="color:var(--component-register)">LRA0001–LRA0006</span>: Leveringsregister autorisatie per rol
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            OPA draait als <strong style="color:var(--component-adresboek)">sidecar bij de PDP</strong> binnen VECOZO-infrastructuur. Beleidsbestanden (Rego) worden centraal beheerd en kunnen worden bijgewerkt zonder herstart van de PDP.<br><br>
            OPA kan tijdens beleidsevaluatie zelf extra informatie opvragen bij de registers via <strong style="color:var(--status-gelukt)">Rego http.send</strong>: bijvoorbeeld of een bepaalde UZOVI daadwerkelijk uitvoerend is op een specifieke bemiddelingspecificatie.
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">Rego</strong>: declaratieve beleidstaal voor autorisatieregels<br>
            • <strong style="color:var(--status-gelukt)">OPA REST API</strong>: beleidsevaluatie via HTTP POST<br>
            • <strong style="color:var(--status-gelukt)">Bundle API</strong>: centraal beheer en distributie van beleidsbestanden<br>
            • <strong style="color:var(--status-gelukt)">Open Policy Agent</strong>: CNCF graduated project (openpolicyagent.org)
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            OPA draait op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">http://localhost:8181</code>. De Rego-beleidsbestanden staan in <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">services/opa/policies/</code>. Je kunt beleid direct testen via de OPA REST API of via de Autorisatie-viewer in dit portaal.
          </div>` }
      ]
    },

    nginx: {
      title: 'nginx / mTLS: Transparante Reverse Proxy',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--kleur-donkergroen)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            nginx is de <strong style="color:var(--kleur-donkergroen)">TLS-terminatie laag</strong> die mTLS (mutual TLS) afhandelt. Elk verzoek van een netwerkdeelnemer wordt eerst door nginx verwerkt: het clientcertificaat wordt gevalideerd en de identiteit wordt als headers doorgegeven aan de PEP.<br><br>
            <strong>Wat nginx doet:</strong><br>
            • TLS 1.2/1.3 terminatie (poort 443)<br>
            • mTLS client-certificaat validatie<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">X-SSL-Client-Verify</code> header doorsturen<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">X-SSL-Client-DN</code> / <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">X-SSL-Client-CN</code> doorsturen<br>
            • Proxy naar PEP (:4004) voor /ir/, /br/, /lr/, /notificatie
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            In productie wordt de mTLS-laag beheerd door <strong style="color:var(--component-adresboek)">VECOZO</strong> als onderdeel van de netwerkinfrastructuur. Alle communicatie verloopt via VECOZO systeemcertificaten.<br><br>
            <strong>Certificaatbeheer:</strong><br>
            • Elke netwerkdeelnemer heeft een VECOZO systeemcertificaat<br>
            • VECOZO beheert de trust chain en CRL (Certificate Revocation List)<br>
            • Certificaten worden periodiek vernieuwd (meestal jaarlijks)
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">mTLS</strong>: Mutual TLS: zowel client als server authenticeren met certificaat<br>
            • <strong style="color:var(--status-gelukt)">TLS 1.2/1.3</strong>: Sterke cipher suites (ECDHE, AES-256-GCM)<br>
            • <strong style="color:var(--status-gelukt)">VECOZO systeemcertificaat</strong>: vertrouwd authenticatiemiddel voor netwerkdeelnemers<br>
            • <strong style="color:var(--status-gelukt)">Perfect Forward Secrecy</strong>: Elke sessie gebruikt unieke sleutels
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Services communiceren direct via <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">http://pep:4004</code> zonder mTLS. nginx (poort 443) is het externe entry point voor mTLS-verkeer met self-signed testcertificaten.<br><br>
            nginx is geen Node.js service: er zijn geen applicatie-events beschikbaar in de Live Inspector.
          </div>` }
      ]
    },

    adres: {
      title: 'Adresboek: Dienstregister',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het Adresboek is het <strong style="color:var(--component-adresboek)">dienstregister</strong> van het iWlz-netwerk. Elke netwerkdeelnemer registreert hier haar services (endpoints), zodat andere deelnemers weten waar ze verzoeken naartoe moeten sturen.<br><br>
            <strong>Wat het Adresboek bevat per deelnemer:</strong><br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">gegevensdienstId</code>: unieke dienst-ID (bv. <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">CIZ-REGISTER-PRD</code>)<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">authorizationEndpointuri</code>: PEP-endpoint voor deze dienst<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">tokenEndpointuri</code>: autorisatieserver voor tokens<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">resourceEndpointuri</code>: het daadwerkelijke register-endpoint<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">systeemrollen</code>: beschikbare rollen (REGISTER, NOTIFICATIE, MELDING)
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het Adresboek is momenteel beschikbaar als <strong style="color:var(--component-adresboek)">JSON-bestand op GitHub</strong> (private repository) na aanmelding. Softwareleveranciers kunnen het downloaden via het iStandaarden GitHub-account.<br><br>
            <strong>Request-flow (cross-partij):</strong><br>
            <span style="color:var(--kleur-gedempt)">1.</span> Opzoeken: "Waar draait het Indicatieregister van CIZ?"<br>
            <span style="color:var(--kleur-gedempt)">2.</span> Adresboek retourneert: tokenEndpoint + PEP-endpoint + resourceEndpoint<br>
            <span style="color:var(--kleur-gedempt)">3.</span> Token aanvragen bij autorisatieserver<br>
            <span style="color:var(--kleur-gedempt)">4.</span> Verzoek sturen naar PEP met token
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">RFC0003</strong>: iWlz Netwerkmodel specificatie voor dienstregistratie<br>
            • <strong style="color:var(--status-gelukt)">JSON</strong>: adresboek-format conform iWlz_services.json schema<br>
            • <strong style="color:var(--status-gelukt)">REST API</strong>: service discovery via HTTP GET
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het Adresboek draait op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">http://localhost:4000</code>. Alle services (registers, portalen, PEP) zijn voorgeregistreerd met hun lokale Docker-endpoints. Je kunt het beheren via de <strong>Adresboek</strong>-pagina in dit portaal.
          </div>` }
      ]
    },

    auth: {
      title: 'Autorisatieserver (nID)',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--component-auth)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-auth) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De autorisatieserver geeft <strong style="color:var(--component-auth)">OAuth 2.0 access tokens (JWT)</strong> uit aan netwerkdeelnemers. Elke cross-partij request begint met het aanvragen van een token bij deze server.<br><br>
            <strong>JWT-token bevat:</strong><br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">sub</code>: organisatie-ID (uzovi:…, agbcode:… of kvk:62253778 voor CIZ)<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">aud</code>: doelresource (register-endpoint URL)<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">scope</code>: gevraagde rechten (bv. READ:indicatieregister)<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">rol</code>: systeemrol (ZORGKANTOOR, ZORGAANBIEDER, CIZ)<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">exp</code>: verloopdatum van het token
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            In productie is dit de <strong style="color:var(--component-adresboek)">VECOZO autorisatieserver</strong> (nID). Toegang is beperkt tot netwerkdeelnemers met een geldig <strong style="color:var(--component-adresboek)">VECOZO systeemcertificaat</strong>. Op termijn kunnen ook PKIoverheid-certificaten of DiD/Verifiable Credentials worden ondersteund, maar momenteel is alleen het VECOZO systeemcertificaat geldig.<br><br>
            <strong>OAuth 2.0 flow:</strong><br>
            <span style="color:var(--kleur-gedempt)">1.</span> Client stuurt <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">POST /token</code> met client_credentials grant<br>
            <span style="color:var(--kleur-gedempt)">2.</span> Server valideert certificaat en organisatie<br>
            <span style="color:var(--kleur-gedempt)">3.</span> Server controleert gevraagde scopes tegen registratie<br>
            <span style="color:var(--kleur-gedempt)">4.</span> Server retourneert ondertekend JWT-token
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">OAuth 2.0</strong>: client_credentials grant type<br>
            • <strong style="color:var(--status-gelukt)">JWT (RFC 7519)</strong>: JSON Web Tokens met RS256 ondertekening<br>
            • <strong style="color:var(--status-gelukt)">RFC0014</strong>: iWlz functionele uitwerking aanvragen van autorisatie<br>
            • <strong style="color:var(--status-gelukt)">VECOZO systeemcertificaat</strong>: certificaat-gebaseerde client-authenticatie
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            De auth-server draait op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">http://localhost:4002</code>. Certificaatvalidatie is uitgeschakeld; tokens worden uitgegeven op basis van de meegegeven client_id. Je kunt tokens inspecteren met de <strong>Token Inspector</strong> in dit portaal.
          </div>` }
      ]
    },

    br: {
      title: 'Bemiddelingsregister',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het Bemiddelingsregister bevat alle <strong style="color:var(--component-register)">zorgtoewijzingen</strong>: de afspraken over welke zorgaanbieder welke zorg levert aan welke cliënt. Het is het centrale register voor de "bemiddeling" tussen zorgkantoor en zorgaanbieder.<br><br>
            <strong>Entiteiten:</strong><br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Client</code>: cliëntgegevens, BSN, contactinfo<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Bemiddeling</code>: koppeling cliënt ↔ verantwoordelijk zorgkantoor<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Bemiddelingspecificatie</code>: concrete toewijzing aan zorgaanbieder (ZZP-code, leveringsvorm, etmalen, percentage, data)<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Overdracht</code>: overdracht van verantwoordelijkheid naar ander zorgkantoor<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Regiehouder</code>: aangewezen zorgaanbieder voor zorgcoördinatie<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Contactpersoon</code>: contactpersonen van de cliënt
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            <strong style="color:var(--component-adresboek)">Bronhouder: het zorgkantoor</strong>. Elk zorgkantoor beheert de toewijzingen voor cliënten in haar regio. Er is één centraal Bemiddelingsregister dat door alle zorgkantoren wordt gevuld.<br><br>
            <strong>Autorisatie (BRA-regels):</strong><br>
            • <span style="color:var(--component-register)">BRA0001</span>: ZA mag eigen toewijzing raadplegen<br>
            • <span style="color:var(--component-register)">BRA0002</span>: ZA mag informatieve toewijzingen zien (andere ZA's, zelfde cliënt)<br>
            • <span style="color:var(--component-register)">BRA0004</span>: ZA mag contactgegevens raadplegen<br>
            • <span style="color:var(--component-register)">BRA0005</span>: ZA mag regiehouders zien<br>
            <em style="color:var(--kleur-gedempt)">Let op: pgbPercentage is niet zichtbaar voor zorgaanbieders</em>
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">GraphQL</strong>: spec-conform koppelvlak (Bemiddelingregister.graphql)<br>
            • <strong style="color:var(--status-gelukt)">Notificaties</strong>: NIEUWE_BEMIDDELINGSPECIFICATIE, GEWIJZIGDE_BEMIDDELINGSPECIFICATIE, etc.<br>
            • <strong style="color:var(--status-gelukt)">Autorisatiematrix</strong>: veldniveau-toegangscontrole per rol<br>
            • <strong style="color:var(--status-gelukt)">Bedrijfsregels</strong>: BRB0001–BRB0075 (validaties en beperkingen)
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het Bemiddelingsregister draait op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">http://localhost:3003</code> met een PostgreSQL-database. Het GraphQL-endpoint is <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">/graphql</code> (intern) en bereikbaar via de PEP op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">/br/graphql</code>.<br><br>
            Testdata bevat voorgeladen cliënten, bemiddelingen en toewijzingen. Beheer via de <strong>Data Seeder</strong> en <strong>Database Manager</strong> in dit portaal.
          </div>` }
      ]
    },

    ir: {
      title: 'Indicatieregister',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het Indicatieregister bevat alle <strong style="color:var(--component-register)">Wlz-indicaties</strong>: de formele beoordelingen die bepalen of iemand recht heeft op langdurige zorg en welk zorgzwaartepakket van toepassing is.<br><br>
            <strong>Entiteiten:</strong><br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Client</code>: cliëntgegevens, BSN, adres, contactpersonen<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">WlzIndicatie</code>: de indicatie met geldigheid en grondslagen<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">GeindiceerdZorgzwaartepakket</code>: specifiek zorgprofiel (bv. VV-4, GGZ-3)<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Grondslag</code>: wettelijke/medische reden voor indicatie<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Stoornis</code> / <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Beperking</code>: diagnose en functionele beperkingen met scores<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Wzd</code>: WZD-verklaring (Wet Zorg en Dwang)
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            <strong style="color:var(--component-adresboek)">Bronhouder: het CIZ</strong> (Centrum Indicatiestelling Zorg). Het CIZ is de enige organisatie die indicaties mag vaststellen. Bij elke nieuwe indicatie bepaalt het CIZ het verantwoordelijk zorgkantoor op basis van de postcode van de cliënt.<br><br>
            <strong>Autorisatie (IRA-regels):</strong><br>
            • <span style="color:var(--component-register)">IRA0001</span>: ZK verantwoordelijk mag raadplegen als UZOVI = initieelVerantwoordelijkZorgkantoor<br>
            • <span style="color:var(--component-register)">IRA0002</span>: ZK uitvoerend mag raadplegen (cross-register-verificatie tegen bemiddelingspecificatie)<br>
            • <span style="color:var(--component-register)">IRA0003</span>: ZA mag raadplegen als AGB op actieve toewijzing (cross-register-verificatie)<br>
            • <span style="color:var(--component-register)">IRA0004</span>: CIZ heeft altijd volledige toegang (bronhouder)
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">GraphQL</strong>: spec-conform koppelvlak (Indicatieregister.graphql)<br>
            • <strong style="color:var(--status-gelukt)">Notificaties</strong>: NIEUWE_INDICATIE_ZORGKANTOOR, VERVALLEN_INDICATIE_ZORGKANTOOR<br>
            • <strong style="color:var(--status-gelukt)">Bedrijfsregels</strong>: IRB-regels voor validatie van indicatiegegevens<br>
            • <strong style="color:var(--status-gelukt)">Cross-register lookup via Rego http.send</strong>: IRA0002 en IRA0003 vereisen contextinformatie uit het Bemiddelingsregister
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het Indicatieregister draait op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">http://localhost:4001</code> met een PostgreSQL-database. Het GraphQL-endpoint is bereikbaar via de PEP op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">/ir/graphql</code>.<br><br>
            Testdata bevat voorgeladen indicaties met diverse zorgzwaartepakketten. Wijzigingen als CIZ doe je via <strong>Bronhouder spelen</strong>.
          </div>` }
      ]
    },

    lr: {
      title: 'Leveringsregister',
      sections: [
        { heading: 'WAT HET DOET', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het Leveringsregister bevat de daadwerkelijke <strong style="color:var(--component-register)">zorglevering</strong>: wat er feitelijk wordt geleverd door zorgaanbieders op basis van de toewijzingen uit het Bemiddelingsregister.<br><br>
            <strong>Entiteiten:</strong><br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Levering</code>: koppeling aan bemiddelingspecificatie<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">LeveringPeriode</code>: doorlopende periode van zorglevering<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">BehandelingPeriode</code>: specifieke behandelperiode binnen de levering<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">UitstelPeriode</code>: periode waarin levering is uitgesteld<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Afstel</code>: volledige afmelding van de levering<br>
            • <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">Verzoek</code> / <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">VerzoekAanbieder</code>: verzoeken aan zorgkantoor
          </div>` },
        { heading: 'IN PRODUCTIE', color: 'var(--component-adresboek)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--component-adresboek) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            <strong style="color:var(--component-adresboek)">Bronhouder: de zorgaanbieder</strong>. Elke zorgaanbieder registreert haar eigen leveringen. Het zorgkantoor kan de leveringsstatus raadplegen.<br><br>
            <strong>14 verplichte notificatietypen naar zorgkantoor:</strong><br>
            <span style="font-size:11px">
            • NIEUWE_LEVERINGPERIODE • GEWIJZIGDE_LEVERINGPERIODE • VERWIJDERDE_LEVERINGPERIODE<br>
            • NIEUWE_BEHANDELINGPERIODE • GEWIJZIGDE_BEHANDELPERIODE • VERWIJDERDE_BEHANDELINGPERIODE<br>
            • NIEUWE_UITSTELPERIODE • GEWIJZIGDE_UITSTELPERIODE • VERWIJDERDE_UITSTELPERIODE<br>
            • NIEUW_AFSTEL • GEWIJZIGD_AFSTEL • VERWIJDERD_AFSTEL<br>
            • NIEUW_VERZOEK • NIEUW_VERZOEKAANBIEDER_AANBIEDER
            </span>
          </div>` },
        { heading: 'PROTOCOLLEN & STANDAARDEN', color: 'var(--status-gelukt)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-donkergroen) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            • <strong style="color:var(--status-gelukt)">GraphQL</strong>: spec-conform koppelvlak (Leveringsregister.graphql)<br>
            • <strong style="color:var(--status-gelukt)">LRA-regels</strong>: Leveringsregister autorisatie (LRA0001–LRA0006)<br>
            • <strong style="color:var(--status-gelukt)">Notificaties</strong>: 14 verplichte notificatietypen via zendNotificatie mutation<br>
            • <strong style="color:var(--status-gelukt)">Query-templates</strong>: QLR-0001 t/m QLR-0008 voor ZA en ZK
          </div>` },
        { heading: 'IN DEZE DEV-OMGEVING', color: 'var(--component-register)', bg: 'var(--kleur-vlak-zacht)', border: 'color-mix(in srgb, var(--kleur-lint-blauw) 25%, transparent)', html: `
          <div style="font-size:12px;color:var(--kleur-inkt);line-height:1.8">
            Het Leveringsregister draait op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">http://localhost:3006</code> met een PostgreSQL-database. Het GraphQL-endpoint is bereikbaar via de PEP op <code style="background:var(--kleur-vlak-zacht);padding:1px 5px;border-radius:var(--radius-ui)">/lr/graphql</code>.<br><br>
            Testdata bevat voorgeladen leveringen met diverse periodes. Het ZA Portaal synchroniseert lokale mutaties naar dit register via een interne queue.
          </div>` }
      ]
    }
  };

  // ── Render info-paneel (Kaart-modus) ──────────────────────────────────
  function renderInfoPanel(nodeId) {
    const info = NODE_INFO[nodeId];
    if (!info) return null;
    let html = '<div style="padding:20px;color:var(--kleur-gedempt);font-size:13px;line-height:1.7">';
    info.sections.forEach(s => {
      html += `<div style="margin-top:16px;padding:12px;background:${s.bg};border-radius:var(--radius-ui);border:1px solid ${s.border}">`;
      html += `<div style="font-size:11px;font-weight:700;color:${s.color};margin-bottom:8px;letter-spacing:.3px">${s.heading}</div>`;
      html += s.html;
      html += '</div>';
    });
    html += '</div>';
    return html;
  }

  // ── component → input/output field definitions ─────────────────────────
  // Per component weten we welke velden input zijn en welke output
  const COMP_SCHEMA = {
    pep: {
      ontvangen: {
        in:  ['register','operatie','variables','ip'],
        out: []  // geen output stap: volgt later
      },
      jwt_parsed: {
        in:  ['register','targetUrl','scopes'],
        out: []
      },
      pdp_aanroep: {
        in:  ['register','operatie','variables'],
        out: []
      },
      pdp_beslissing: {
        in:  ['register','operatie'],
        out: ['allowed','rol','reden','error_code','httpStatus']
      },
      veld_autorisatie: {
        in:  ['register','rol'],
        out: ['forbidden','foutcode']
      },
      register_response: {
        in:  ['register','operatie','targetUrl'],
        out: ['allowed','rol','httpStatus']
      },
      afgeleverd: {
        in:  ['ontvangerID','ontvangerIDType','eventType','targetUrl'],
        out: ['httpStatus']
      },
      auth_header:       { in: ['register'], out: ['foutcode','reden'] },
      jwt_aud:           { in: ['register'], out: ['foutcode','reden'] },
      scope_check:       { in: ['register','scopes'], out: ['foutcode'] },
      pdp_niet_bereikbaar:{ in: ['register','operatie'], out: ['foutcode'] },
      proxy:             { in: ['register','targetUrl'], out: ['foutcode'] },
      interne_fout:      { in: ['register'], out: ['foutcode'] },
    },
    pdp: {
      ontvangen: {
        in:  ['register','operatie','headers','request_body'],
        out: []
      },
      jwt_parsed: {
        in:  ['register','operatie'],
        out: ['jwt_payload']
      },
      opa_eval: {
        in:  ['register','operatie'],
        out: ['opa_input','opa_result']
      },
      beslissing: {
        in:  ['register','operatie','rol'],
        out: ['allowed','rol','reden','error_code','response_body']
      },
    },
    opa: {
      opa_aanroep: {
        in:  ['register','operatie','policy_url','headers','opa_input'],
        out: []
      },
      opa_resultaat: {
        in:  ['register','operatie'],
        out: ['allowed','http_status','reden','opa_response']
      },
      interne_fout: {
        in:  ['register','operatie','policy_url'],
        out: ['error']
      },
    },
    authzen: {
      ontvangen: {
        in:  ['authzen_request','headers'],
        out: []
      },
      vertaling_naar_iwlz: {
        in:  ['richting','authzen_input'],
        out: ['iwlz_output']
      },
      opa_evaluatie: {
        in:  ['register','operatie'],
        out: ['opa_result']
      },
      beslissing: {
        in:  [],
        out: ['authzen_response','iwlz_equivalent']
      },
      validatie_fout: {
        in:  [],
        out: ['authzen_response']
      },
      interne_fout: {
        in:  [],
        out: ['authzen_response','error']
      },
    },
    authzen_pre: {
      iwlz_naar_authzen: {
        in:  ['iwlz_input'],
        out: ['authzen_output']
      },
      authzen_naar_iwlz: {
        in:  ['authzen_input','http_status'],
        out: ['iwlz_output']
      },
      iwlz_naar_authzen_notificatie: {
        in:  ['iwlz_input'],
        out: ['authzen_output']
      },
      authzen_naar_iwlz_notificatie: {
        in:  ['authzen_input','http_status'],
        out: ['iwlz_output']
      },
      pdp_niet_bereikbaar: {
        in:  [],
        out: ['error']
      },
    },
    adres: {
      ontvangen: {
        in:  ['endpoint','gegevensdienstId','systeemrolcode','organisatieId','functionaliteit','omgeving'],
        out: []
      },
      endpoint_gevonden: {
        in:  [],
        out: ['gegevensdienstId','systeemrolcode','resourceEndpointuri','authorizationEndpointuri','tokenEndpointuri']
      },
      dienst_gevonden: {
        in:  [],
        out: ['gegevensdienstId','weergavenaam','aantalRollen']
      },
      lijst_gevonden: {
        in:  [],
        out: ['aantalResultaten','organisatieId','functionaliteit','omgeving']
      },
      niet_gevonden: {
        in:  ['gegevensdienstId','systeemrolcode'],
        out: ['foutcode']
      },
      rol_niet_gevonden: {
        in:  ['gegevensdienstId','systeemrolcode'],
        out: ['foutcode','beschikbareRollen']
      },
    },
    auth: {
      ontvangen: {
        in:  ['clientId','grantType','scopes','audience','actorSub'],
        out: []
      },
      token_uitgegeven: {
        in:  [],
        out: ['clientId','sub','scopes','audience','expiresIn']
      },
      geweigerd: {
        in:  [],
        out: ['error','errorDescription','clientId','scopes']
      },
    },
    zk: {
      notificatie_ontvangen: {
        in:  [],
        out: ['notificatieId','eventType','register','afzenderID','afzenderIDType','ontvangerID','ontvangerIDType','referentieId','request_headers','request_body']
      },
      notificatie_bevestigd: {
        in:  ['notificatieId','eventType','httpStatus','response_body'],
        out: []
      },
    },
    za: {
      notificatie_ontvangen: {
        in:  [],
        out: ['notificatieID','eventType','afzenderID','afzenderIDType','ontvangerID','ontvangerIDType','referentieId','request_headers','request_body']
      },
      notificatie_bevestigd: {
        in:  ['notificatieID','eventType','httpStatus','response_body'],
        out: []
      },
      adresboek_request: {
        in:  ['gegevensdienstId','systeemrolcode'],
        out: []
      },
      adresboek_response: {
        in:  [],
        out: ['gegevensdienstId','authorizationEndpointuri','tokenEndpointuri','resourceEndpointuri']
      },
      token_request: {
        in:  ['tokenEndpointuri','agbCode','audience','scope'],
        out: []
      },
      token_ontvangen: {
        in:  [],
        out: ['tokenEndpointuri','agbCode','access_token','jwt_payload','expires_in']
      },
      query_request: {
        in:  ['pepUrl','query','variables'],
        out: []
      },
      query_response: {
        in:  [],
        out: ['pepUrl','aantalResultaten','response_data']
      },
      query_fout: {
        in:  [],
        out: ['pepUrl','error','httpStatus']
      },
    },
    br: {
      query_ontvangen: {
        in:  ['operatie','rol','uzovi','agb_code','request_headers','request_body'],
        out: []
      },
      adresboek_request: {
        in:  [],
        out: ['gegevensdienstId','systeemrolcode','adresboekUrl','request_headers']
      },
      adresboek_response: {
        in:  ['gegevensdienstId','authorizationEndpointuri','tokenEndpointuri','resourceEndpointuri','response_body','response_headers'],
        out: []
      },
      token_request: {
        in:  [],
        out: ['tokenEndpointuri','uzovi','audience','scope','request_headers','request_body']
      },
      token_ontvangen: {
        in:  ['tokenEndpointuri','uzovi','expires_in','access_token','jwt_payload'],
        out: []
      },
      notificatie_verstuurd: {
        in:  [],
        out: ['pepUrl','ontvangerID','ontvangerIDType','afzenderID','afzenderIDType','eventType','subjectList','request_headers','request_body']
      },
      notificatie_response: {
        in:  ['ontvangerID','ontvangerIDType','eventType','notificatieID','httpStatus','response_body','response_headers'],
        out: []
      },
    },
    ir: {
      query_ontvangen: {
        in:  ['operatie','rol','uzovi','agb_code','request_headers','request_body'],
        out: []
      },
      query_response: {
        in:  ['register','operatie','rol','httpStatus','response_body','response_headers'],
        out: []
      },
      adresboek_request: {
        in:  [],
        out: ['gegevensdienstId','systeemrolcode','adresboekUrl','request_headers']
      },
      adresboek_response: {
        in:  ['gegevensdienstId','authorizationEndpointuri','tokenEndpointuri','resourceEndpointuri','response_body','response_headers'],
        out: []
      },
      token_request: {
        in:  [],
        out: ['tokenEndpointuri','audience','scope','request_headers','request_body']
      },
      token_ontvangen: {
        in:  ['tokenEndpointuri','expires_in','access_token','jwt_payload'],
        out: []
      },
      notificatie_verstuurd: {
        in:  [],
        out: ['pepUrl','ontvangerID','ontvangerIDType','afzenderID','afzenderIDType','eventType','subjectList','request_headers','request_body']
      },
      notificatie_response: {
        in:  ['ontvangerID','ontvangerIDType','eventType','notificatieID','httpStatus','response_body','response_headers'],
        out: []
      },
    },
  };

  // ── Leesbare stap-labels ──────────────────────────────────────────────
  const STAP_LABEL = {
    ontvangen:          'Ontvangen',
    jwt_parsed:         'JWT gevalideerd',
    pdp_aanroep:        'PDP aanroep',
    pdp_beslissing:     'PDP beslissing',
    register_response:  'Register response',
    afgeleverd:         'Afgeleverd',
    endpoint_gevonden:  'Endpoint gevonden',
    dienst_gevonden:    'Dienst gevonden',
    lijst_gevonden:     'Lijst gevonden',
    niet_gevonden:      'Niet gevonden',
    rol_niet_gevonden:  'Rol niet gevonden',
    token_uitgegeven:   'Token uitgegeven',
    geweigerd:          'Geweigerd',
    beslissing:         'Beslissing',
    beslissing_versie_b: 'Beslissing',
    versie_b_build_fout: 'AuthZEN-bericht bouwen mislukt',
    opa_eval:           'OPA evaluatie',
    opa_aanroep:        'OPA aanroep',
    opa_resultaat:      'OPA resultaat',
    adresboek_request:  'Adresboek raadplegen',
    adresboek_response: 'Adresboek response',
    token_request:      'Token aanvragen',
    token_ontvangen:    'Token ontvangen',
    token_response:     'Token ontvangen',
    query_request:      'Query naar PEP',
    query_response:     'Query response',
    query_fout:         'Query mislukt',
    notificatie_ontvangen: 'Notificatie ontvangen',
    notificatie_bevestigd: 'Notificatie bevestigd (200)',
    notificatie_verstuurd:  'Notificatie verstuurd',
    notificatie_response:   'Notificatie response',
    query_ontvangen:        'Query ontvangen',
    veld_autorisatie:   'Veldautorisatie',
    proxy:              'Proxy naar register',
    auth_header:        'Auth header fout',
    jwt_aud:            'JWT audience fout',
    scope_check:        'Scope controle',
    pdp_niet_bereikbaar:'PDP niet bereikbaar',
    interne_fout:       'Interne fout',
    // AuthZEN preprocessor (in PEP) + PDP AuthZEN endpoint
    iwlz_naar_authzen:              'iWlz → AuthZEN vertaling',
    authzen_naar_iwlz:              'AuthZEN → iWlz vertaling',
    iwlz_naar_authzen_notificatie:  'iWlz → AuthZEN (notificatie)',
    authzen_naar_iwlz_notificatie:  'AuthZEN → iWlz (notificatie)',
    vertaling_naar_iwlz:            'Vertaling → iWlz formaat',
    opa_evaluatie:                  'OPA evaluatie',
    validatie_fout:                 'Validatie fout',
  };
  function stapLabel(stap) { return STAP_LABEL[stap] || stap || '-'; }

  // ── helpers ────────────────────────────────────────────────────────────
  function esc(s) {
    if (s === null || s === undefined) return '<span class="li-v vdim">:</span>';
    return String(s)
      .replace(/&/g,'&amp;')
      .replace(/</g,'&lt;')
      .replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;');
  }

  function valClass(k, v) {
    if (k === 'allowed') return v === true ? 'vok' : 'verr';
    if (k === 'httpStatus') return v < 400 ? 'vok' : 'verr';
    if (k === 'foutcode')   return 'verr';
    if (k === 'reden' && v) return 'vwarn';
    if (v === null || v === undefined || v === '') return 'vdim';
    return '';
  }

  function formatVal(k, v) {
    if (v === null || v === undefined) return '<span class="li-v vdim">:</span>';
    if (typeof v === 'boolean') {
      return v ? '<span class="li-v vtag ok">' + '<span class="li-mi" style="width:12px;height:12px;background:currentColor;mask:url(/img/lucide/check.svg) center/contain no-repeat;-webkit-mask:url(/img/lucide/check.svg) center/contain no-repeat;display:inline-block;vertical-align:text-bottom"></span>' + ' true</span>'
               : '<span class="li-v vtag err">' + '<span class="li-mi" style="width:12px;height:12px;background:currentColor;mask:url(/img/lucide/x.svg) center/contain no-repeat;-webkit-mask:url(/img/lucide/x.svg) center/contain no-repeat;display:inline-block;vertical-align:text-bottom"></span>' + ' false</span>';
    }
    if (Array.isArray(v)) {
      return `<span class="li-v">[${v.map(x=>esc(x)).join(', ')}]</span>`;
    }
    if (typeof v === 'object') {
      return `<span class="li-v vdim">(object)</span>`;
    }
    const cls = valClass(k, v);
    return `<span class="li-v ${cls}">${esc(String(v))}</span>`;
  }

  function labelFor(k) {
    const map = {
      register:'Register',operatie:'Operatie',variables:'Variables',ip:'IP',
      targetUrl:'Target URL',scopes:'Scopes',allowed:'Toegestaan',
      rol:'Rol',reden:'Reden',error_code:'Foutcode',httpStatus:'HTTP status',
      foutcode:'Foutcode (iWlz)',forbidden:'Verboden velden',
      ontvangerID:'Ontvanger ID',ontvangerIDType:'Ontvanger type',
      eventType:'Event type',bsn:'BSN',uzovi:'UZOVI',gevonden:'Gevonden',
      afzenderID:'Afzender ID',afzenderIDType:'Afzender type',
      gegevensdienstId:'Gegevensdienstnaam',systeemrolcode:'Systeemrolcode',
      resourceEndpointuri:'Resource endpoint URI',
      authorizationEndpointuri:'Authorization endpoint URI',
      tokenEndpointuri:'Token endpoint URI',
      aantalResultaten:'Aantal resultaten',aantalRollen:'Aantal rollen',
      beschikbareRollen:'Beschikbare rollen',
      clientId:'Client ID',grantType:'Grant type',sub:'Subject (sub)',
      audience:'Audience',actorSub:'Actor sub',expiresIn:'Geldig (seconden)',
      errorDescription:'Foutomschrijving',
      weergavenaam:'Weergavenaam',beschikbareRollen:'Beschikbare rollen',
      endpoint:'Endpoint',organisatieId:'Organisatie ID',
      functionaliteit:'Functionaliteit',omgeving:'Omgeving',
      opa_input:'OPA input',opa_result:'OPA resultaat',
      request_body:'Request body',response_body:'Response body',
      opa_response:'OPA response (HTTP body)',policy_url:'Policy URL',
      http_status:'HTTP status',
      regel:'BRA/IRA Regel',toegestaan:'Toegestaan',agbCode:'AGB-code',
      bemiddelingspecificatieId:'Bemiddelingspecificatie ID',wlzIndicatieId:'WlzIndicatie ID',
      overdrachtId:'Overdracht ID',doel:'Doel',toewijzingIngangsdatum:'Toewijzing ingangsdatum',
      toewijzingEinddatum:'Toewijzing einddatum',
      notificatieId:'Notificatie ID',referentieId:'Referentie ID',
      register:'Register',
      // AuthZEN
      authzen_request:'AuthZEN request',authzen_response:'AuthZEN response',
      authzen_input:'AuthZEN input',authzen_output:'AuthZEN output',
      iwlz_input:'iWlz input',iwlz_output:'iWlz output',
      iwlz_equivalent:'iWlz equivalent',richting:'Richting',
      decision:'Beslissing (AuthZEN)',
    };
    return map[k] || k;
  }

  function prettyJson(obj) {
    return JSON.stringify(obj, null, 2);
  }

  /** Formatteert een object voor weergave, met speciale behandeling van
   *  GraphQL query-strings: worden als leesbare tekst getoond
   *  in plaats van als 1 regel met \n escape-tekens.
   *  Werkt op het object zelf en op geneste objecten (bijv. event.data.request_body). */
  function prettyJsonReadable(obj) {
    // Diepe kopie waarin alle "query" string-velden in objecten worden
    // omgezet van "\n      query..." naar echte newlines,
    // zodat JSON.stringify ze daarna als multiline toont.
    function cleanQueries(o) {
      if (!o || typeof o !== 'object') return o;
      if (Array.isArray(o)) return o.map(cleanQueries);
      const out = {};
      for (const [k, v] of Object.entries(o)) {
        if (k === 'query' && typeof v === 'string') {
          out[k] = v.replace(/\\n/g, '\n').replace(/\\t/g, '  ');
        } else {
          out[k] = cleanQueries(v);
        }
      }
      return out;
    }
    const cleaned = cleanQueries(obj);
    // Na stringify bevat de output escaped \n voor de query-newlines;
    // we willen die als echte newlines tonen (de pre-tag handelt de layout af).
    // Aanpak: stringify normaal, dan in "query"-waarden de \\n terugzetten naar \n.
    const json = JSON.stringify(cleaned, null, 2);
    // Vervang escaped newlines in query-strings (tussen "query": "..." )
    return json.replace(/"query": "((?:[^"\\]|\\.)*)"/g, (match, content) => {
      return '"query": "' + content.replace(/\\n/g, '\n') + '"';
    });
  }

  // ── edge animation ─────────────────────────────────────────────────────
  // Mockup-semantiek: 'ea' = bezig (blauw gestreept, dash-flow); daarna
  // 'ea-done' = afgerond (teal-groen solid, ~1500ms); 'ea-err' = fout
  // (rood solid). De 'bezig' fase duurt grofweg 70% van `duration`.
  function animateEdge(edgeId, isError, duration=2000) {
    const el = document.getElementById(edgeId);
    if (!el) return;
    duration = vt(duration);
    el.classList.remove('ea','ea-done','ea-err');
    if (isError) {
      el.classList.add('ea-err');
      clearTimeout(edgeTimers[edgeId]);
      edgeTimers[edgeId] = setTimeout(() => el.classList.remove('ea','ea-done','ea-err'), duration);
      return;
    }
    el.classList.add('ea');
    const bezigDur = Math.max(300, Math.round(duration * 0.7));
    clearTimeout(edgeTimers[edgeId]);
    edgeTimers[edgeId] = setTimeout(() => {
      el.classList.remove('ea');
      el.classList.add('ea-done');
      edgeTimers[edgeId] = setTimeout(() => el.classList.remove('ea-done'), vt(1500));
    }, bezigDur);
  }

  function animateNode(nodeId, state, duration=2500) {
    const el = document.getElementById('nd-' + nodeId);
    if (!el) return;
    duration = vt(duration);
    el.classList.remove('na','nok','nerr');
    el.classList.add(state);
    clearTimeout(nodeTimers[nodeId]);
    nodeTimers[nodeId] = setTimeout(() => el.classList.remove('na','nok','nerr'), duration);
  }

  // PIP-staat (npip) voor een node — zichtbaar langer (4000ms standaard,
  // genoeg voor adresboek + token + register-call van de drietraps
  // PIP-keten). Gebruikt een eigen timer-slot (pipTimers) zodat npip
  // coëxisteert met na/nok/nerr zonder timer-conflict (ITEM-0056 AC-6/AC-8).
  function setPipState(nodeId, duration=4000) {
    const el = document.getElementById('nd-' + nodeId);
    if (!el) return;
    duration = vt(duration);
    el.classList.add('npip');
    clearTimeout(pipTimers[nodeId]);
    pipTimers[nodeId] = setTimeout(() => el.classList.remove('npip'), duration);
  }

  // Beweeg een packet-bolletje langs een path. color mag een CSS-var
  // string zijn (var(--token)); in dat geval wordt deze eenmalig opgelost
  // naar hex via getComputedStyle zodat setAttribute('fill',...) een geldige
  // SVG-presentatieattribuutwaarde krijgt.
  function spawnPacket(pathId, color, duration=700) {
    const path = document.getElementById(pathId);
    if (!path) return;
    duration = vt(duration);
    let resolved = color;
    if (typeof color === 'string' && color.startsWith('var(')) {
      const m = color.match(/^var\((--[a-z0-9-]+)\)$/);
      if (m) resolved = getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || color;
    }
    const ns = 'http://www.w3.org/2000/svg';
    const circle = document.createElementNS(ns, 'circle');
    circle.setAttribute('r', '5');
    circle.setAttribute('fill', resolved);
    circle.style.filter = `drop-shadow(0 0 5px ${resolved})`;

    const anim = document.createElementNS(ns, 'animateMotion');
    anim.setAttribute('dur', duration + 'ms');
    anim.setAttribute('repeatCount', '1');
    anim.setAttribute('fill', 'freeze');
    anim.setAttribute('calcMode', 'spline');
    anim.setAttribute('keyTimes', '0;1');
    anim.setAttribute('keySplines', '.4 0 .6 1');

    const mpath = document.createElementNS(ns, 'mpath');
    mpath.setAttributeNS('http://www.w3.org/1999/xlink', 'href', '#' + pathId);
    anim.appendChild(mpath);
    circle.appendChild(anim);

    const container = document.getElementById('li-packets');
    container.appendChild(circle);
    anim.beginElement();
    setTimeout(() => { if (circle.parentNode) circle.parentNode.removeChild(circle); }, duration + 100);
  }

  // ── OPA return deduplicatie per trace ──────────────────────────────────
  const visualizedOpaReturn = {};

  // ── event → visual mapping ─────────────────────────────────────────────
  function visualizeEvent(ev) {
    const comp    = ev.component;
    const stap    = ev.stap;
    const type    = ev.type || '';
    const isErr   = ev.fase === 'error';
    const isNotif = type.startsWith('notificatie');

    if (comp === 'pep') {
      animateNode('pep', isErr ? 'nerr' : 'na');

      if (stap === 'ontvangen') {
        if (ev.data?.sourceComponent === 'opa') {
          // PIP-keten: OPA → PEP (request-leg). Animeert op het request-event,
          // consistent met OPA→adresboek en OPA→auth (die ook op hun request
          // animeren). Onafhankelijk van of de downstream register-call slaagt —
          // anders bleef OPA→PEP weg zodra die call faalde, terwijl adres/auth
          // al wél getoond waren.
          animateNode('opa', isErr ? 'nerr' : 'na');
          setPipState('opa', 4000);
          animateEdge('e-opa-pep', isErr); spawnPacket('e-opa-pep', 'var(--component-opa)');
        } else if (isNotif) {
          // Notificatie binnenkomst: BR/CIZ → PEP (via e-br-pep of e-ciz-nginx+e-nginx-pep)
          if (type === 'notificatie_br') {
            animateEdge('e-br-pep', false); spawnPacket('e-br-pep', 'var(--component-adresboek)');
          } else if (type === 'notificatie_lr') {
            // notificatie_lr: LR → PEP (LR verstuurt notificatie namens ZA)
            animateEdge('e-lr-pep', false); spawnPacket('e-lr-pep', 'var(--component-register)');
          } else {
            // notificatie_ciz: IR → PEP (IR verstuurt notificatie namens CIZ)
            animateEdge('e-ir-pep', false); spawnPacket('e-ir-pep', 'var(--component-register)');
          }
          // PEP → AuthZEN → PDP heenweg: authzen_pre + pep.pdp_aanroep handelen dit af
          // (geen pre-animatie hier — voorkomt dubbele spawnPackets)
        } else {
          // Raadpleging via portaal: nginx → PEP alvast animeren, portaal-kant volgt bij jwt_parsed
          // nginx omzeild in dev-omgeving
        }
      }

      if (stap === 'jwt_parsed' && !isNotif && !isPipEvent(ev)) {
        // Met portaal-events tekent za/zk query_request de lijn portaal → PEP.
        // Zonder (externe aanroeper: GraphQL Playground, leverancier) doen we het
        // hier, met de aanroeper uit het token.
        if (zonderPortaalEvents(ev.traceId)) {
          const t = String(ev.data?.instantie_type || '').toUpperCase();
          const p = t === 'AGB' ? 'za' : t === 'UZOVI' ? 'zk' : aanroeperUitSub(ev.data?.sub);
          if (p) { animateEdge(`e-${p}-pep`, isErr); spawnPacket(`e-${p}-pep`, 'var(--kleur-lint-blauw)'); }
        }
      }

      if (stap === 'pdp_aanroep') {
        // ITEM-0057 AC-3: pep.pdp_aanroep raakt geen edges meer — de Preprocessor
        // (authzen_pre.iwlz_naar_authzen) is eigenaar van de PEP→PRE→PDP-heen-
        // animatie. We laten alleen de node-highlight (al gedaan via animateNode
        // pep boven) staan zodat de pdp_aanroep-stap zichtbaar is in de
        // PEP-node maar de interne keten via authzen_pre wordt afgeleesd.
      }

      if (stap === 'pdp_beslissing') {
        // ITEM-0057 AC-2/AC-3: de terug-flow PDP→PRE wordt door pdp.beslissing
        // (e-pdp-authzen + delayed e-authzen-pep) afgehandeld; pep.pdp_beslissing
        // markeert alleen de eindstaat van de PEP-node.
        const ok = ev.data?.allowed;
        animateNode('pep', ok ? 'nok' : 'nerr');
      }

      if (stap === 'register_response') {
        // ── PIP-keten: register_response triggered door OPA ──────────────
        // Wanneer PEP een register-call afhandelt namens OPA's PIP-keten
        // (X-Source-Component: opa), animeren we OPA→PEP en PEP→OPA edges
        // i.p.v. de reguliere PEP→aanroeper-flow. Register-edges blijven
        // wel animeren (PEP doet nog steeds de downstream-call).
        const isPipCall = ev.data?.sourceComponent === 'opa';
        if (isPipCall) {
          animateNode('opa', isErr ? 'nerr' : 'na');
          setPipState('opa', 4000);
          // OPA→PEP (request) is al geanimeerd bij pep.ontvangen; hier alleen
          // de PEP→OPA-retour zodra het register heeft geantwoord.
          animateEdge('e-pep-opa', isErr); spawnPacket('e-pep-opa', 'var(--component-opa)');
        }
        // register_response wordt geëmit NADAT het register geantwoord heeft.
        // Animeer: 0) PEP→register (heen)  1) register→PEP (return)  2) PEP→aanroeper (return)
        const reg = ev.data?.register || ev.data?.targetUrl || '';
        const isIR = reg.includes('indicatie') || reg.includes('ir') || reg.includes('4001');
        const isLR = reg.includes('levering') || reg.includes('lr') || reg.includes('3006');

        // Stap 0: PEP → register (heen) — geen apart proxy-event beschikbaar
        if (isIR) {
          animateEdge('e-pep-ir', false); spawnPacket('e-pep-ir', 'var(--component-register)');
        } else if (isLR) {
          animateEdge('e-pep-lr', false); spawnPacket('e-pep-lr', 'var(--component-register)');
        } else {
          animateEdge('e-pep-br', false); spawnPacket('e-pep-br', 'var(--component-register)');
        }

        // Stap 1: register → PEP (return) — met vertraging voor visuele scheiding
        setTimeout(() => {
        if (isIR) {
          animateEdge('e-ir-pep', false); spawnPacket('e-ir-pep', 'var(--component-register)');
        } else if (isLR) {
          animateEdge('e-lr-pep', false); spawnPacket('e-lr-pep', 'var(--component-register)');
        } else {
          animateEdge('e-br-pep-r', false); spawnPacket('e-br-pep-r', 'var(--component-register)');
        }

        // Stap 2: PEP → aanroeper (return) — vertraging voor visuele flow
        // Bij een PIP-call (sourceComponent='opa') wordt deze sectie
        // overgeslagen: de respons gaat terug naar OPA, niet naar het
        // portaal. De OPA-return is hierboven al geanimeerd. (ITEM-0056 AC-1)
        if (!isPipCall) {
          const portaal = (traceInfo[ev.traceId]?.portaal || '').toUpperCase();
          setTimeout(() => {
            if (portaal === 'ZA' || portaal.startsWith('ZA ')) {
              animateEdge('e-pep-za-r', false); spawnPacket('e-pep-za-r', 'var(--component-register)');
            } else if (portaal === 'ZK' || portaal.startsWith('ZK ')) {
              animateEdge('e-pep-zk-r', false); spawnPacket('e-pep-zk-r', 'var(--component-register)');
            }
          }, vt(300));
        }
        }, vt(150));
      }

      if (stap === 'afgeleverd') {
        // Notificatie aflevering: PEP → zorgaanbieder (AGB) of zorgkantoor (UZOVI)
        const ontvangerIDType = ev.data?.ontvangerIDType || '';
        if (ontvangerIDType === 'AGB') {
          animateEdge('e-pep-za', false); spawnPacket('e-pep-za', 'var(--kleur-donkergroen)');
        } else {
          animateEdge('e-pep-zk', false); spawnPacket('e-pep-zk', 'var(--kleur-donkergroen)');
        }
      }

      if (isErr) animateNode('pep', 'nerr');
    }

    // AuthZEN Preprocessor (binnen PEP) — animeert de PEP node + de PEP↔PDP-lijn.
    // De preprocessor zit intern in PEP en wordt niet als aparte hop getekend:
    // PEP→PDP is één lijn met één bolletje heen (iwlz_naar_authzen* → e-pep-authzen)
    // en één terug (authzen_naar_iwlz* → e-pdp-authzen, zelfde geometrie).
    // pdp_niet_bereikbaar markeert PEP als fout op dezelfde lijn.
    if (comp === 'authzen_pre') {
      animateNode('pep', isErr ? 'nerr' : 'na');
      if (stap === 'iwlz_naar_authzen' || stap === 'iwlz_naar_authzen_notificatie') {
        // PEP → PDP (één lijn, één bolletje; preprocessor zit intern in PEP)
        animateEdge('e-pep-authzen', false); spawnPacket('e-pep-authzen', 'var(--kleur-paars)');
      }
      if (stap === 'authzen_naar_iwlz' || stap === 'authzen_naar_iwlz_notificatie') {
        // PDP → PEP (terug, zelfde lijn, één bolletje)
        animateEdge('e-pdp-authzen', false); spawnPacket('e-pdp-authzen', 'var(--kleur-paars)');
      }
      if (stap === 'pdp_niet_bereikbaar') {
        // AC-8: PEP-fout, e-pep-authzen geanimeerd als error, GEEN e-authzen-pdp
        animateEdge('e-pep-authzen', true); spawnPacket('e-pep-authzen', 'var(--status-fout)');
        animateNode('pep', 'nerr');
      }
      if (isErr) animateNode('pep', 'nerr');
    }

    // AuthZEN endpoint (is de PDP service) — animeert de PDP node
    if (comp === 'authzen') {
      animateNode('pdp', isErr ? 'nerr' : 'na');
      if (stap === 'ontvangen') {
        // PDP AuthZEN endpoint ontvangt request van PEP
        animateEdge('e-pep-authzen', false);
      }
      if (stap === 'beslissing') {
        const ok = ev.data?.authzen_response?.decision;
        animateNode('pdp', ok ? 'nok' : 'nerr');
        animateEdge('e-pep-authzen', false); // highlight only (zichtbare PEP↔PDP-lijn): authzen_pre owns spawnPacket
      }
      if (stap === 'opa_evaluatie') {
        animateEdge('e-pdp-opa', false); // highlight only: opa.opa_aanroep owns spawnPacket
      }
      if (isErr) animateNode('pdp', 'nerr');
    }

    if (comp === 'pdp') {
      animateNode('pdp', isErr ? 'nerr' : 'na');
      if (stap === 'ontvangen')    { /* e-pep-authzen + e-authzen-pdp worden geanimeerd door authzen_pre.iwlz_naar_authzen (ITEM-0057) */ }
      if (stap === 'opa_eval') {
        // Alleen edge highlighten — spawnPacket zit bij opa.opa_aanroep (event komt eerder binnen)
        animateEdge('e-pdp-opa', false);
      }
      // OPA → PDP retour wordt geanimeerd door opa.opa_resultaat (dat event
      // vuurt betrouwbaar; pdp.beslissing kwam in de praktijk binnen als
      // component 'authzen' en vuurde hier nooit).
      if (isErr) animateNode('pdp', 'nerr');
    }

    if (comp === 'opa') {
      animateNode('opa', isErr ? 'nerr' : 'na');
      if (stap === 'opa_aanroep') {
        // spawnPacket hier: opa_aanroep event komt eerder binnen dan pdp.opa_eval
        animateEdge('e-pdp-opa', false); spawnPacket('e-pdp-opa', 'var(--component-opa)');
      }
      if (stap === 'opa_resultaat') {
        const ok = ev.data?.allowed;
        animateNode('opa', ok ? 'nok' : 'nerr');
        // OPA → PDP retour over dezelfde lijn als e-pdp-opa (één lijn, beide richtingen)
        animateEdge('e-opa-pdp', false); spawnPacket('e-opa-pdp', 'var(--component-opa)');
      }
      if (isErr) animateNode('opa', 'nerr');
    }

    if (comp === 'adres') {
      animateNode('adres', isErr ? 'nerr' : 'na');

      // ── PIP-keten: events die door OPA zijn getriggerd ──────────────
      // Adresboek/auth-server nemen X-Source-Component-header op in data
      // (sandbox-extensie). Wanneer sourceComponent === 'opa' is de
      // aanroeper OPA i.p.v. een portaal; we animeren de OPA-edge en de
      // OPA-node en slaan reguliere portaal-detectie over.
      if (ev.data?.sourceComponent === 'opa') {
        animateNode('opa', isErr ? 'nerr' : 'na');
        setPipState('opa', 4000);
        if (ev.fase === 'request') {
          animateEdge('e-opa-adres', isErr); spawnPacket('e-opa-adres', 'var(--component-opa)');
        }
        if (ev.fase === 'response') {
          animateEdge('e-adres-opa', isErr); spawnPacket('e-adres-opa', 'var(--component-opa)');
          if (!isErr) animateNode('adres', 'nok');
        }
        return;
      }

      // ── Bepaal aanroeper via traceInfo.portaal ───────────────────────
      // traceInfo.portaal wordt gezaghebbend gezet door PDP beslissing (ZA/ZK)
      // of CIZ events. De organisatieId uit adres-events is de BESTEMMING
      // (het register dat opgezocht wordt), NIET de aanroeper — daarom nooit
      // gebruiken voor richting-bepaling.
      // In replay-mode is portaal altijd beschikbaar (PDP events al ingested).
      // In live-mode: adres komt vóór PDP → portaal nog null → fallback hieronder.
      // type: gebruik ev.type maar ook traceInfo als fallback (adres events komen
      // eerder binnen dan PEP events die type gezaghebbend zetten)
      const effectiefType = traceInfo[ev.traceId]?.type || type;
      let aanroeper = null; // 'zk' | 'za' | 'ciz' | 'br'

      // systeemrolcode NOTIFICATIE_BEMIDDELING komt altijd van BR
      if (ev.data?.systeemrolcode === 'NOTIFICATIE_BEMIDDELING') {
        aanroeper = 'br';
      } else if (ev.data?.systeemrolcode === 'NOTIFICATIE_LEVERING') {
        aanroeper = 'lr';
      } else if (effectiefType === 'notificatie_br') {
        aanroeper = 'br';
      } else if (effectiefType === 'notificatie_lr') {
        aanroeper = 'lr';
      } else if (effectiefType === 'notificatie_ciz') {
        aanroeper = 'ir';
      } else {
        const portaal = (traceInfo[ev.traceId]?.portaal || '').toUpperCase();
        if (portaal === 'CIZ') {
          aanroeper = 'ciz';
        } else if (portaal === 'ZA' || portaal.startsWith('ZA ')) {
          aanroeper = 'za';
        } else if (portaal === 'ZK' || portaal.startsWith('ZK ')) {
          aanroeper = 'zk';
        }
        // portaal nog niet gezet (live mode, adres vóór PDP): aanroeper = null → fallback
      }

      // ── Animeer de juiste edge per richting ───────────────────────────
      const isReq  = ev.fase === 'request';
      const isResp = ev.fase === 'response';

      const FWD = { zk:'e-zk-adres', za:'e-za-adres', ciz:'e-ciz-adres', br:'e-br-adres', ir:'e-ir-adres', lr:'e-lr-adres' };
      const RET = { zk:'e-adres-zk', za:'e-adres-za', ciz:'e-adres-ciz', br:'e-adres-br', ir:'e-adres-ir', lr:'e-adres-lr' };

      if (aanroeper) {
        // za en zk: edge animatie wordt gedekt door de portaal events
        // (adresboek_request/adresboek_response in de za/zk/ciz handler),
        // behalve bij een externe aanroeper zonder portaal-events
        if ((aanroeper !== 'za' && aanroeper !== 'zk') || zonderPortaalEvents(ev.traceId)) {
          if (isReq)  { animateEdge(FWD[aanroeper], isErr); spawnPacket(FWD[aanroeper], 'var(--component-adresboek)'); }
          if (isResp) { animateEdge(RET[aanroeper], isErr); spawnPacket(RET[aanroeper], 'var(--component-adresboek)'); }
        }
      } else {
        // Aanroeper onbekend (live mode, vóór PDP): geen animatie — voorkomt dubbele bolletjes
      }

      if (!isErr && isResp) animateNode('adres', 'nok');
    }

    if (comp === 'auth') {
      animateNode('auth', isErr ? 'nerr' : 'na');

      // ── PIP-keten: token-call vanuit OPA (drietraps RFC0052 versie-B) ──
      // Auth-server neemt X-Source-Component-header op in data. Wanneer
      // sourceComponent === 'opa' animeren we de OPA-auth-edges en de
      // OPA-node, en slaan reguliere portaal-detectie over.
      if (ev.data?.sourceComponent === 'opa') {
        animateNode('opa', isErr ? 'nerr' : 'na');
        setPipState('opa', 4000);
        if (ev.fase === 'request') {
          animateEdge('e-opa-auth', isErr); spawnPacket('e-opa-auth', 'var(--component-opa)');
        }
        if (ev.fase === 'response') {
          animateEdge('e-auth-opa', isErr); spawnPacket('e-auth-opa', 'var(--component-opa)');
          if (!isErr) animateNode('auth', 'nok');
        }
        return;
      }

      // ── Bepaal aanroeper via traceInfo.portaal (gezaghebbend via PDP beslissing) ──
      // Voor notificaties: type is gezaghebbend.
      // Voor raadplegingen: traceInfo.portaal (ZA/ZK/CIZ).
      let aanroeper = null; // 'zk' | 'za' | 'ciz' | 'br'

      if (type === 'notificatie_br') {
        aanroeper = 'br';
      } else if (type === 'notificatie_lr') {
        aanroeper = 'lr';
      } else if (type === 'notificatie_ciz') {
        aanroeper = 'ir';
      } else {
        const portaal = (traceInfo[ev.traceId]?.portaal || '').toUpperCase();
        if      (portaal === 'CIZ')                              aanroeper = 'ciz';
        else if (portaal === 'ZA'  || portaal.startsWith('ZA ')) aanroeper = 'za';
        else if (portaal === 'ZK'  || portaal.startsWith('ZK ')) aanroeper = 'zk';
      }

      const isReq  = ev.fase === 'request';
      const isResp = ev.fase === 'response';

      const FWD = { zk:'e-zk-auth', za:'e-za-auth', ciz:'e-ciz-auth', br:'e-br-auth', ir:'e-ir-auth', lr:'e-lr-auth' };
      const RET = { zk:'e-auth-zk', za:'e-auth-za', ciz:'e-auth-ciz', br:'e-auth-br', ir:'e-auth-ir', lr:'e-auth-lr' };

      // Losse tokenaanvraag (aanroeper gaf geen X-B3 door): geen portaal-events
      // in deze trace, dus niemand anders tekent de lijn. Aanroeper uit de
      // token-subject (agbcode → za, uzovi → zk, kvk → ciz).
      const zonderPortaal = zonderPortaalEvents(ev.traceId);
      if (!aanroeper && zonderPortaal) aanroeper = aanroeperUitSub(ev.data?.actorSub || ev.data?.sub);

      if (aanroeper) {
        // za en zk: edge animatie wordt gedekt door de portaal events
        // (token_request/token_ontvangen in de za/zk handler), behalve bij een losse tokenaanvraag
        if ((aanroeper !== 'za' && aanroeper !== 'zk') || zonderPortaal) {
          if (isReq)  { animateEdge(FWD[aanroeper], isErr); spawnPacket(FWD[aanroeper], 'var(--component-auth)'); }
          if (isResp) {
            animateEdge(RET[aanroeper], isErr); spawnPacket(RET[aanroeper], 'var(--component-auth)');
          }
        }
      } else {
        // Aanroeper onbekend (live mode, vóór PDP): geen animatie — voorkomt dubbele ZK+ZA bolletjes
      }

      if (!isErr && isResp) animateNode('auth', 'nok');
    }

    // ── ZK / ZA / CIZ component-events ──────────────────────────────────────
    if (comp === 'zk' || comp === 'za' || comp === 'ciz') {
      animateNode(comp, isErr ? 'nerr' : 'na');

      const isReq  = ev.fase === 'request';
      const isResp = ev.fase === 'response';

      // Adresboek raadplegen: portaal → adresboek → portaal
      if (stap === 'adresboek_request' && isReq) {
        animateEdge(`e-${comp}-adres`, false); spawnPacket(`e-${comp}-adres`, 'var(--component-adresboek)');
      }
      if (stap === 'adresboek_response' && isResp) {
        animateEdge(`e-adres-${comp}`, false); spawnPacket(`e-adres-${comp}`, 'var(--component-adresboek)');
        animateNode('adres', 'nok');
      }

      // Token aanvragen: portaal → auth → portaal
      if (stap === 'token_request' && isReq) {
        animateEdge(`e-${comp}-auth`, false); spawnPacket(`e-${comp}-auth`, 'var(--component-auth)');
      }
      // token_response = synoniem van token_ontvangen (LR-portaal emit
      // token_response, IR/BR emit token_ontvangen) — beide tonen de auth→portaal-retour.
      if ((stap === 'token_ontvangen' || stap === 'token_response') && isResp) {
        animateEdge(`e-auth-${comp}`, false); spawnPacket(`e-auth-${comp}`, 'var(--component-auth)');
        animateNode('auth', 'nok');
      }

      // Query naar PEP: portaal → PEP direct (dev-omgeving omzeilt nginx)
      if (stap === 'query_request' && isReq) {
        if (comp === 'zk') { animateEdge('e-zk-pep', false); spawnPacket('e-zk-pep', 'var(--kleur-lint-blauw)'); }
        if (comp === 'za') { animateEdge('e-za-pep', false); spawnPacket('e-za-pep', 'var(--kleur-lint-blauw)'); }
        if (comp === 'ciz') { animateEdge('e-ciz-pep', false); spawnPacket('e-ciz-pep', 'var(--kleur-lint-blauw)'); }
      }

      // Query response ontvangen — alleen node animeren, edges via register_response in PEP handler
      if (stap === 'query_response' && isResp) {
        animateNode(comp, 'nok');
      }

      if (stap === 'query_fout' || isErr) animateNode(comp, 'nerr');
    }
  }

  // ── event log rendering ────────────────────────────────────────────────
  // ── Trace-card rendering ───────────────────────────────────────────────
  // Elke trace krijgt één kaart in het panel. De kaart toont:
  //   - type-badge (raadpleging / notificatie_br / notificatie_ciz)
  //   - trace-ID (kort) + tijd + aantal stappen
  //   - route-pills: de opeenvolging van componenten
  //   - uitklapbaar: geordende stappenlijst per event
  //
  // traceCards: traceId → { el, steps, route, hasErr, lastTime }

  const traceCards = {};

  // Kleuren per component — zelfde als NODE_META maar als inline style
  function compColor(comp) {
    return NODE_META[comp]?.color || 'var(--kleur-gedempt)';
  }
  function compBg(comp) {
    const m = NODE_META[comp];
    if (!m) return 'var(--kleur-lijn)';
    // Maak bg iets donkerder voor de kleine pills
    return m.bg || 'var(--kleur-lijn)';
  }

  function faseClass(fase) {
    if (fase === 'request')  return 'ff-request';
    if (fase === 'response') return 'ff-response';
    if (fase === 'error')    return 'ff-error';
    return 'ff-stap';
  }

  function typeClass(type) {
    if (!type) return 'tt-raadpleging';
    if (type.startsWith('notificatie_ciz')) return 'tt-notificatie_ciz';
    if (type.startsWith('notificatie_br'))  return 'tt-notificatie_br';
    if (type.startsWith('notificatie_lr'))  return 'tt-notificatie_br';  // zelfde kleur als BR notif
    return 'tt-raadpleging';
  }

  function typeLabel(type) {
    if (!type) return 'raadpleging';
    if (type === 'notificatie_ciz') return 'notif IR';
    if (type === 'notificatie_br')  return 'notif BR';
    if (type === 'notificatie_lr')  return 'notif LR';
    return type;
  }

  // Afkortingen per component voor pills
  const PILL_SHORT = {
    pep:   'PEP',    pdp:   'PDP',    opa:   'OPA',
    adres: 'Adr',    auth:  'Auth',
    br:    'BR',     ir:    'IR',     lr:    'LR',
    zk:    'ZK',     za:    'ZA',     ciz:   'CIZ',
    dbir:  'DB-IR',  nginx: 'Nginx',
    authzen: 'PDP',  authzen_pre: 'PRE',
  };
  const MAX_PILLS = 6;

  function buildRouteHTML(route) {
    // Dedupliceer volledig (niet alleen opeenvolgend), bewaar eerste volgorde
    const seen = new Set();
    const unique = [];
    for (const {comp} of route) {
      if (!seen.has(comp)) { seen.add(comp); unique.push(comp); }
    }

    const visible = unique.slice(0, MAX_PILLS);
    const overflow = unique.length - visible.length;

    // Mockup r725-728: hop-pills zijn 6x6 vierkantje componentkleur + mono-afkorting
    // op transparante achtergrond; separator "›" ertussen. Geen gevulde achtergrond.
    let html = '';
    for (const comp of visible) {
      if (html) html += `<span class="li-tc-sep">›</span>`;
      const short = PILL_SHORT[comp] || (NODE_META[comp]?.label || comp).replace('Portaal','').replace('register','reg').trim();
      html += `<span class="li-tc-pill"><span class="li-tc-pill-dot" style="background:${compColor(comp)}"></span>${short}</span>`;
    }
    if (overflow > 0) {
      html += `<span class="li-tc-sep">›</span><span class="li-tc-pill"><span class="li-tc-pill-dot" style="background:var(--kleur-gedempt)"></span>+${overflow}</span>`;
    }
    return html;
  }

  // Status-badge rendering: outlined pill met Lucide-icoon + woord.
  // Statusbepaling: tc-err → "Fout", tc-live → "Bezig", anders → "Gelukt".
  function statusBadgeHTML(status) {
    const map = {
      fout:   { cls: 'st-fout',   lbl: 'Fout',   icon: 'triangle-alert.svg' },
      bezig:  { cls: 'st-bezig',  lbl: 'Bezig',  icon: 'loader-circle.svg' },
      gelukt: { cls: 'st-gelukt', lbl: 'Gelukt', icon: 'circle-check.svg' },
    };
    const s = map[status] || map.gelukt;
    return `<span class="li-tc-stat ${s.cls}"><span class="li-tc-stat-ic" style="mask:url(/img/lucide/${s.icon}) center/contain no-repeat;-webkit-mask:url(/img/lucide/${s.icon}) center/contain no-repeat"></span>${s.lbl}</span>`;
  }

  function createTraceCard(ev) {
    const tid   = ev.traceId || '__unknown__';
    const type  = ev.type || 'raadpleging';
    const time  = new Date(ev.timestamp || Date.now()).toLocaleTimeString();
    const hasErr = ev.fase === 'error';
    const info  = traceInfo[tid];
    const label = info ? buildTraceLabel(info) : typeLabel(type);
    const status = hasErr ? 'fout' : 'bezig';

    const card = document.createElement('div');
    card.className = 'li-tc' + (hasErr ? ' tc-err' : ' tc-live');
    card.dataset.tid = tid;

    // Mockup r719-734: regel 1 titel + tijd; regel 2 pills + status-badge.
    // li-tc-cnt blijft bestaan als intern dataveld maar is via CSS display:none.
    card.innerHTML = `
      <div class="li-tc-hdr">
        <div class="li-tc-top">
          <span class="li-tc-type ${typeClass(type)}">${esc(label)}</span>
          <span class="li-tc-time">${time}</span>
          <span class="li-tc-cnt">1 stap</span>
        </div>
        <div class="li-tc-route">
          <span class="li-tc-pills">${buildRouteHTML([{comp: ev.component}])}</span>
          ${statusBadgeHTML(status)}
        </div>
      </div>
      <div class="li-tc-steps"></div>`;

    // Toggle uitklappen
    card.querySelector('.li-tc-hdr').addEventListener('click', () => {
      card.classList.toggle('tc-open');
    });

    // Eerste step toevoegen
    prependStepToCard(card, ev);

    return card;
  }

  function prependStepToCard(card, ev) {
    const stepsEl = card.querySelector('.li-tc-steps');
    const step = document.createElement('div');
    step.className = 'li-tc-step';
    // PIP-marker: events met sourceComponent='opa' krijgen de klasse
    // li-tc-step-pip (lila tint), zodat PIP-stappen in de trace-card
    // visueel onderscheidbaar zijn (ITEM-0056 AC-3).
    if (isPipEvent(ev)) step.classList.add('li-tc-step-pip');
    const comp = ev.component || '?';
    const fase = ev.fase || 'stap';
    // ITEM-0057 AC-5: gebruik PILL_SHORT als pill-label zodat authzen_pre als
    // "PRE" toont en de interne keten (PEP → PRE → PDP → OPA) afleesbaar is
    // in de trace-card; technische component-id blijft als tooltip beschikbaar.
    const compShort = PILL_SHORT[comp] || comp;
    step.innerHTML = `
      <span class="li-tc-s-comp" style="background:${compBg(comp)};color:${compColor(comp)}" title="${esc(comp)}">${esc(compShort)}</span>
      <span class="li-tc-s-stap">${esc(stapLabel(ev.stap))}</span>
      <span class="li-tc-s-fase ${faseClass(fase)}">${fase}</span>`;
    step.addEventListener('click', (e) => { e.stopPropagation(); openModalForEvent(ev); });
    stepsEl.appendChild(step); // stappen in chronologische volgorde
  }

  // Detecteer of een event onderdeel is van de PIP-keten.
  // Sinds ITEM-0058 dragen alle events in de PIP-sub-keten (adres, auth,
  // pep.ontvangen, pep.pdp_aanroep, pep.pdp_beslissing, pep.register_response,
  // authzen.ontvangen, authzen.beslissing, opa.opa_aanroep, opa.opa_resultaat,
  // br.query_ontvangen, ...) `sourceComponent: 'opa'` mee. Componentnaam-
  // discriminatie is daarmee overbodig; één tag-check volstaat.
  // (ITEM-0056 AC-2/AC-3; foundation: ITEM-0058.)
  function isPipEvent(ev) {
    return ev?.data?.sourceComponent === 'opa';
  }

  function updateTraceCard(card, ev, stepCount, route, hasErr) {
    const tid  = card.dataset.tid;
    const time = new Date(ev.timestamp || Date.now()).toLocaleTimeString();

    // Label bijwerken via buildTraceLabel (zelfde als dropdown)
    const info = traceInfo[tid];
    if (info) {
      const labelEl = card.querySelector('.li-tc-type');
      labelEl.textContent = buildTraceLabel(info);
      labelEl.style.lineHeight = '';
    } else if (ev.component === 'pep') {
      const typeEl = card.querySelector('.li-tc-type');
      typeEl.className = `li-tc-type ${typeClass(ev.type || 'raadpleging')}`;
      typeEl.textContent = typeLabel(ev.type || 'raadpleging');
    }

    // Stap-teller (via CSS display:none; blijft als dataveld voor eventuele queries)
    card.querySelector('.li-tc-cnt').textContent = `${stepCount} stap${stepCount !== 1 ? 'pen' : ''}`;
    // Tijd updaten
    card.querySelector('.li-tc-time').textContent = time;
    // Route (hop-pills) updaten
    const pillsEl = card.querySelector('.li-tc-pills');
    if (pillsEl) pillsEl.innerHTML = buildRouteHTML(route);
    // Fout-klasse
    if (hasErr) {
      card.classList.add('tc-err');
      card.classList.remove('tc-live');
    }
    // Klaar na de laatste respons van de keten. Een losse adresboek-lookup of
    // tokenaanvraag (aanroeper gaf geen X-B3 door) eindigt bij dienst_gevonden /
    // lijst_gevonden / token_uitgegeven. Volgt in dezelfde trace nog een request
    // (portaal dat de trace wel doorgeeft), dan is hij weer bezig.
    // PIP-events (OPA haalt tussendoor gegevens op) sluiten de trace niet af.
    const AFSLUITEND = ['afgeleverd', 'register_response', 'dienst_gevonden', 'lijst_gevonden', 'token_uitgegeven'];
    if (!isPipEvent(ev) && !card.classList.contains('tc-err')) {
      if (AFSLUITEND.includes(ev.stap))  card.classList.remove('tc-live');
      else if (ev.fase === 'request')    card.classList.add('tc-live');
    }
    // Status-badge bijwerken: tc-err → Fout, tc-live → Bezig, anders → Gelukt
    const statEl = card.querySelector('.li-tc-stat');
    if (statEl) {
      const nextStatus = card.classList.contains('tc-err')
        ? 'fout'
        : card.classList.contains('tc-live') ? 'bezig' : 'gelukt';
      statEl.outerHTML = statusBadgeHTML(nextStatus);
    }
  }

  function refreshEventList() {
    const prev = evList.querySelector('.li-empty');
    if (prev) prev.remove();
    if (allEvents.length === 0) {
      evList.innerHTML = '<div class="li-empty">Geen events: schakel <strong>Live</strong> in en voer een query uit.</div>';
    }
    // li-count toont aantal traces
    evCount.textContent = Object.keys(traceCards).length;
    const total = document.getElementById('li-ev-total');
    if (total) total.textContent = `${allEvents.length} events`;
  }

  // traceStartTime: traceId → ISO timestamp van eerste event
  const traceStartTime = {};

  // Voeg card in op de juiste positie — gesorteerd op starttijdstip (oudste bovenaan)
  function insertCardSorted(card, tid) {
    const t = traceStartTime[tid] || '';
    const allCards = Array.from(evList.querySelectorAll('.li-tc'));
    // Vind de eerste kaart die NIEUWER is dan de huidige → zet er vóór
    const ref = allCards.find(c => (traceStartTime[c.dataset.tid] || '') > t);
    if (ref) {
      evList.insertBefore(card, ref);
    } else {
      evList.appendChild(card);
    }
  }

  function prependEventRow(ev) {
    const prev = evList.querySelector('.li-empty');
    if (prev) prev.remove();

    const tid     = ev.traceId || '__unknown__';
    const events  = traceMap[tid] || [];
    const route   = events.map(e => ({comp: e.component}));
    const hasErr  = events.some(e => e.fase === 'error');

    // Starttijdstip bijhouden (eerste event van deze trace)
    if (!traceStartTime[tid]) {
      traceStartTime[tid] = ev.timestamp || new Date().toISOString();
    }

    if (!traceCards[tid]) {
      const card = createTraceCard(ev);
      // Filter toepassen als actief
      if (activeFilterTid && activeFilterTid !== tid) card.style.display = 'none';
      traceCards[tid] = { card, route };
      insertCardSorted(card, tid);
    } else {
      const { card } = traceCards[tid];
      traceCards[tid].route = route;
      prependStepToCard(card, ev);
      updateTraceCard(card, ev, events.length, route, hasErr);
      // Herpositioneer op basis van sortering
      insertCardSorted(card, tid);
    }

    // Maximaal 50 trace-cards bewaren
    const cards = evList.querySelectorAll('.li-tc');
    if (cards.length > 50) {
      const last = cards[cards.length - 1];
      const lastTid = last.dataset.tid;
      delete traceCards[lastTid];
      delete traceStartTime[lastTid];
      last.remove();
    }

    evCount.textContent = Object.keys(traceCards).length;
    const total = document.getElementById('li-ev-total');
    if (total) total.textContent = `${allEvents.length} events`;
  }

  // ── traceInfo: sla per trace de relevante velden op voor het dropdown-label ──
  // traceInfo[tid] = { type, time, register, operatie, ontvangerID, ontvangerIDType,
  //                    afzenderID, afzenderIDType, eventType }
  const traceInfo = {};

  // Bouw een leesbaar dropdown-label op basis van bekende trace-info.
  // Voorbeelden:
  //   raadpleging:     "ZA Portaal · raadpleging · Indicatiereg · 21:49"
  //   notificatie_br:  "BR → ZA · NIEUWE_BEMIDDELINGSPEC... · 5509 → 12345678 · 21:49"
  //   notificatie_ciz: "IR → ZK · NIEUWE_INDICATIE... · 12345678 → 5509 · 21:49"
  // 'bemiddelingsregister', 'http://leveringsregister:3006/graphql', … → 'BR'/'LR'/'IR' (of null)
  function registerAfk(s) {
    if (!s) return null;
    const t = String(s).toLowerCase();
    if (t.includes('indicatie'))  return 'IR';
    if (t.includes('levering'))   return 'LR';
    if (t.includes('bemiddeling')) return 'BR';
    return null;
  }
  function registerVanAfk(afk) {
    return { IR: 'indicatieregister', LR: 'leveringsregister', BR: 'bemiddelingsregister' }[afk] || null;
  }
  // 'agbcode:12345678' → 'ZA (12345678)', 'uzovi:5515' → 'ZK (5515)', 'kvk:62253778' → 'CIZ (62253778)'
  // Trace zonder events van ZA-/ZK-/CIZ-portaal: de aanroeper is extern
  // (GraphQL Playground, test-wizard, leverancier) en tekent zelf geen lijnen.
  function zonderPortaalEvents(tid) {
    return !(traceMap[tid] || []).some(e => ['za', 'zk', 'ciz'].includes(e.component));
  }
  // 'agbcode:…' → 'za', 'uzovi:…' → 'zk', 'kvk:…' → 'ciz' (node-id), anders null
  function aanroeperUitSub(sub) {
    const m = /^(agbcode|uzovi|kvk)[a-z]*:/i.exec(String(sub || ''));
    if (!m) return null;
    return { agbcode: 'za', uzovi: 'zk', kvk: 'ciz' }[m[1].toLowerCase()];
  }
  function aanvragerUitSub(sub) {
    const m = /^(agbcode|uzovi|kvk)[a-z]*:(.+)$/i.exec(String(sub));
    if (!m) return null;
    const soort = m[1].toLowerCase();
    return `${soort === 'agbcode' ? 'ZA' : soort === 'uzovi' ? 'ZK' : 'CIZ'} (${m[2]})`;
  }

  function buildTraceLabel(info) {
    const time = info.time || '';
    const type = info.type || 'raadpleging';

    if (type === 'raadpleging') {
      const reg = registerAfk(info.register) || (info.register ? 'BR' : '?');

      // Trace zonder PEP-deel: alleen adresboek-lookup of tokenaanvraag
      if (!info.portaal) {
        if (info.aanvrager) return `${info.aanvrager} → ${reg} Token · ${time}`;
        if (reg !== '?' && info.heeftAuth) return `Token → ${reg} · ${time}`;
        if (info.gegevensdienstId) return `Adresboek · ${info.gegevensdienstId}${reg !== '?' ? ` (${reg})` : ''} · ${time}`;
      }

      let portaal = info.portaal || '?';
      if (portaal === 'ZK' && info.uzovi)   portaal = `ZK (${info.uzovi})`;
      if (portaal === 'ZA' && info.agbCode) portaal = `ZA (${info.agbCode})`;
      // OPA-trace zonder bekend register: PIP-lookup zonder downstream-context.
      if (portaal === 'OPA') return `OPA · PIP-lookup · ${time}`;
      if (portaal === '?' && info.fout) portaal = 'Zonder token';
      const fout = info.fout ? ` · fout ${info.fout}` : "";
      return `${portaal} → ${reg} Raadpleging${fout} · ${time}`;
    }

    if (type === 'notificatie_br') {
      // Ontvanger bepalen via ontvangerIDType — dit is de BESTEMMING van de notificatie.
      // portaal zegt wie verwerkt, niet wie de ontvanger is.
      // ZK is bronhouder BR en verwerkt ook ZA-bestemde notificaties (component:'zk')
      // maar de notificatie gaat naar ZA (ontvangerIDType='AGB').
      let ontvanger;
      if (info.ontvangerIDType === 'AGB') {
        ontvanger = `ZA (${info.ontvangerID || '?'})`;
      } else if (info.ontvangerIDType === 'UZOVI') {
        ontvanger = `ZK (${info.ontvangerID || '?'})`;
      } else {
        // Fallback als ontvangerIDType nog niet bekend: gebruik portaal
        ontvanger = info.portaal === 'ZA'
          ? `ZA (${info.ontvangerID || '?'})`
          : `ZK (${info.ontvangerID || '?'})`;
      }
      const afzender = info.afzenderID ? `ZK ${info.afzenderID}` : 'BR';
      const evt = info.eventType
        ? info.eventType.replace('BEMIDDELINGSPECIFICATIE','BEMID_SPEC').replace('ZORGAANBIEDER','ZA').replace('ZORGKANTOOR','ZK').slice(0,28)
        : '?';
      return `BR → ${ontvanger} · ${evt} · ${time}`;
    }

    if (type === 'notificatie_ciz') {
      // IR verstuurt de notificatie namens CIZ (CIZ is bronhouder van het IR)
      const ontvanger = info.ontvangerID ? `ZK (${info.ontvangerID})` : 'ZK';
      const evt = info.eventType
        ? info.eventType.replace('INDICATIE','IND').replace('ZORGKANTOOR','ZK').slice(0,28)
        : '?';
      return `IR → ${ontvanger} · ${evt} · ${time}`;
    }

    if (type === 'notificatie_lr') {
      // LR verstuurt de notificatie namens ZA (ZA is bronhouder van het LR)
      let ontvanger;
      if (info.ontvangerIDType === 'AGB') {
        ontvanger = `ZA (${info.ontvangerID || '?'})`;
      } else if (info.ontvangerIDType === 'UZOVI') {
        ontvanger = `ZK (${info.ontvangerID || '?'})`;
      } else {
        ontvanger = `ZK (${info.ontvangerID || '?'})`;
      }
      const afzender = info.afzenderID ? `ZA ${info.afzenderID}` : 'LR';
      const evt = info.eventType
        ? info.eventType.replace('LEVERINGPERIODE','LP').replace('BEHANDELINGPERIODE','BP').replace('UITSTELPERIODE','UP').replace('ZORGKANTOOR','ZK').replace('AANBIEDER','ZA').slice(0,28)
        : '?';
      return `LR → ${ontvanger} · ${evt} · ${time}`;
    }

    return `${type} · ${time}`;
  }

  function updateTraceSelectOpt(tid) {
    const info = traceInfo[tid];
    if (!info) return;
    const label = buildTraceLabel(info);

    // Dropdown optie updaten
    const opt = traceSelect.querySelector(`option[value="${tid}"]`);
    if (opt) {
      opt.textContent = label;
    } else {
      const newOpt = document.createElement('option');
      newOpt.value = tid;
      newOpt.textContent = label;
      traceSelect.appendChild(newOpt);
    }

    // Card label syncen
    const cardEntry = traceCards[tid];
    if (cardEntry?.card) {
      const labelEl = cardEntry.card.querySelector('.li-tc-type');
      if (labelEl) labelEl.textContent = label;
    }
  }
  function ingestEvent(ev) {
    allEvents.push(ev);

    // traceMap bijhouden
    const tid = ev.traceId || '__unknown__';
    if (!traceMap[tid]) traceMap[tid] = [];
    traceMap[tid].push(ev);

    // nodeEvents bijhouden
    const comp = ev.component || 'unknown';
    // authzen_pre heeft nu eigen sub-node in PEP — niet meer mappen naar 'authzen'
    const nodeComp = comp;
    if (!nodeEvents[nodeComp]) nodeEvents[nodeComp] = {};
    if (!nodeEvents[nodeComp][tid]) nodeEvents[nodeComp][tid] = [];
    nodeEvents[nodeComp][tid].push(ev);

    // PEP register_response: ook opslaan bij het register (ir of br) zodat de modal de response toont
    if (comp === 'pep' && ev.stap === 'register_response' && ev.data) {
      const reg = (ev.data.register || ev.data.targetUrl || '').toLowerCase();
      const regComp = reg.includes('indicatie') || reg.includes('4001') ? 'ir'
                    : reg.includes('bemiddel')  || reg.includes('3003') ? 'br'
                    : reg.includes('levering')  || reg.includes('3006') ? 'lr'
                    : null;
      if (regComp) {
        if (!nodeEvents[regComp]) nodeEvents[regComp] = {};
        if (!nodeEvents[regComp][tid]) nodeEvents[regComp][tid] = [];
        // Voeg toe als synthetisch register_response event op component ir/br
        // fase: 'request' zodat het in Output kolom valt (portaal: outputFase='request')
        const synth = { ...ev, component: regComp, stap: 'query_response', fase: 'request' };
        nodeEvents[regComp][tid].push(synth);
      }
    }

    visualizeEvent(ev);
    prependEventRow(ev);

    // ── Trace selector: traceInfo bijwerken en label heropbouwen ──────────
    const time = new Date(ev.timestamp || Date.now()).toLocaleTimeString('nl-NL', {hour:'2-digit',minute:'2-digit',second:'2-digit'});
    if (!traceInfo[tid]) traceInfo[tid] = { time };

    const info = traceInfo[tid];

    // Tijdstip: altijd het vroegste event (eerste aanmaak)
    if (!info.time) info.time = time;

    // Type: PEP is gezaghebbend; alleen overschrijven met PEP-waarde
    if (ev.component === 'pep' && ev.type) {
      info.type = ev.type;
    } else if (!info.type && ev.type) {
      info.type = ev.type;
    }

    // ── PEP ontvangen: register + operatie (raadpleging) of notificatie-velden ──
    if (ev.component === 'pep' && ev.stap === 'ontvangen' && ev.data) {
      const d = ev.data;
      // Doelregister van het verzoek is leidend boven adresboek/token (die eerder in de trace kunnen zitten)
      if (d.register && !info.registerUitPep) { info.register = d.register.toLowerCase(); info.registerUitPep = true; }
      if (d.operatie && !info.operatie) info.operatie = d.operatie;
      // Notificatie-velden (aanwezig bij notificatie_br en notificatie_ciz)
      if (d.ontvangerID    && !info.ontvangerID)    info.ontvangerID    = d.ontvangerID;
      if (d.ontvangerIDType && !info.ontvangerIDType) info.ontvangerIDType = d.ontvangerIDType;
      if (d.afzenderID     && !info.afzenderID)     info.afzenderID     = d.afzenderID;
      if (d.afzenderIDType  && !info.afzenderIDType)  info.afzenderIDType  = d.afzenderIDType;
      if (d.eventType      && !info.eventType)      info.eventType      = d.eventType;
    }

    // ── PEP afgeleverd: ontvangerID + eventType (notificaties) ──
    if (ev.component === 'pep' && ev.stap === 'afgeleverd' && ev.data) {
      const d = ev.data;
      if (d.ontvangerID)    info.ontvangerID    = d.ontvangerID;
      if (d.ontvangerIDType) info.ontvangerIDType = d.ontvangerIDType;
      if (d.eventType)      info.eventType      = d.eventType;
    }

    // ── PEP register_response: register + rol → portaal-type afleiden ──
    if (ev.component === 'pep' && ev.stap === 'register_response' && ev.data) {
      const d = ev.data;
      if (d.register && !info.register) info.register = d.register.toLowerCase();
      // rol geeft portaaltype: ZORGAANBIEDER → ZA, ZORGKANTOOR → ZK
      if (d.rol && !info.rolLabel) {
        if (d.rol.toUpperCase().includes('AANBIED'))  info.rolLabel = 'ZA';
        else if (d.rol.toUpperCase().includes('KANTOOR') || d.rol.toUpperCase().includes('ZK')) info.rolLabel = 'ZK';
      }
    }

    // ── PIP-keten: sourceComponent === 'opa' markeert OPA als afzender ──
    // Adresboek en auth-server emit een event met data.sourceComponent === 'opa'
    // wanneer OPA's helpers.rego-PIP-keten een X-Source-Component-header
    // meestuurt. We zetten portaal alvast op 'OPA' zodat het trace-label
    // niet "?" toont. PDP-beslissing overschrijft dit later gezaghebbend voor
    // het oorspronkelijke portaal (ZA/ZK/CIZ).
    if ((ev.component === 'adres' || ev.component === 'auth' || ev.component === 'pep')
        && ev.data?.sourceComponent === 'opa'
        && !info.portaal) {
      info.portaal = 'OPA';
    }

    // ── PDP/AuthZEN beslissing: portaal voor ZK/ZA altijd overschrijven ──────────────
    // PDP/AuthZEN beslissing is gezaghebbend voor wie de aanvrager is — overschrijft
    // altijd een adresboek-gebaseerd portaal (die is op basis van de bronhouder,
    // niet de aanvrager).
    // UITZONDERING: notificatie flows — rol is die van de AFZENDER (ZK/BR),
    // niet de ontvanger. Portaal NIET overschrijven voor notificaties.
    if ((ev.component === 'pdp' || ev.component === 'authzen') && ev.stap === 'beslissing') {
      const rol = ev.data?.rol || ev.data?.authzen_response?.context?.rol || ev.data?.iwlz_equivalent?.rol || null;
      if (rol) {
        const isNotificatie = info.type === 'notificatie_br' || info.type === 'notificatie_ciz' || info.type === 'notificatie_lr';
        if (!isNotificatie) {
          const rolUpper = rol.toUpperCase();
          if (rolUpper.includes('AANBIED')) {
            info.rolLabel = 'ZA';
            info.portaal  = 'ZA';
          } else if (rolUpper.includes('KANTOOR') || rolUpper === 'ZORGKANTOOR') {
            info.rolLabel = 'ZK';
            info.portaal  = 'ZK';
          }
          const uzovi   = ev.data?.uzovi || ev.data?.authzen_response?.context?.uzovi || null;
          const agbCode = ev.data?.agb_code || ev.data?.authzen_response?.context?.agb_code || null;
          if (uzovi    && !info.uzovi)   info.uzovi   = uzovi;
          if (agbCode  && !info.agbCode) info.agbCode = agbCode;
        }
      }
    }

    // ── Adresboek ontvangen: org-ID extraheren uit gegevensdienstId ──
    // gegevensdienstId formaat: {ORGID}_{FUNC}_{ENV}  bv. 5509_REGISTER_TST
    // organisatieId is beschikbaar bij /services?organisatieId= queries
    if (ev.component === 'adres' && ev.stap === 'ontvangen' && ev.data) {
      const d = ev.data;
      let orgId = d.organisatieId; // beschikbaar bij /services?organisatieId=
      if (!orgId && d.gegevensdienstId) {
        orgId = d.gegevensdienstId.split('_')[0]; // eerste deel vóór _
      }
      if (orgId) {
        // Voor ZK/ZA raadplegingen: orgId is de BESTEMMING (register's UZOVI/AGB),
        // NIET de aanroeper. Portaal wordt later gezaghebbend gezet door PDP beslissing.
        // Daarom: geen portaal/afzenderID zetten vanuit adres voor ZK/ZA flows.
      }
      // notificatie_ciz: adresboek aangeroepen door IR (IR verstuurt de notificatie)
      if (!info.portaal && info.type === 'notificatie_ciz') info.portaal = 'IR';
      if (!info.portaal && info.type === 'notificatie_lr')  info.portaal = 'LR';
    }

    // ── ZA/ZK/CIZ component-events: portaal vroeg zetten zodat adresboek/auth
    // animatie de juiste edge gebruikt ook vóór PDP beslissing arriveert ──
    if ((ev.component === 'za' || ev.component === 'zk' || ev.component === 'ciz') && !info.portaal) {
      if (ev.component === 'za')  info.portaal = 'ZA';
      if (ev.component === 'zk')  info.portaal = 'ZK';
      if (ev.component === 'ciz') info.portaal = 'CIZ';
    }

    // ── ZA/ZK notificatie events: notificatievelden overnemen in traceInfo ──
    if ((ev.component === 'za' || ev.component === 'zk') &&
        ev.stap === 'notificatie_ontvangen' &&
        ev.data) {
      const d = ev.data;
      if (d.ontvangerID    && !info.ontvangerID)    info.ontvangerID    = d.ontvangerID;
      if (d.ontvangerIDType && !info.ontvangerIDType) info.ontvangerIDType = d.ontvangerIDType;
      if (d.afzenderID     && !info.afzenderID)     info.afzenderID     = d.afzenderID;
      if (d.afzenderIDType  && !info.afzenderIDType)  info.afzenderIDType  = d.afzenderIDType;
      if (d.eventType      && !info.eventType)      info.eventType      = d.eventType;
    }

    // ── PEP jwt_parsed: aanvrager uit het token, voor flows die vóór de PDP stranden ──
    // (bv. scope-fout). PDP-beslissing hierboven blijft gezaghebbend als die komt.
    if (ev.component === 'pep' && ev.stap === 'jwt_parsed' && ev.data && (info.type || 'raadpleging') === 'raadpleging') {
      const d = ev.data;
      const t = String(d.instantie_type || '').toUpperCase();
      const id = d.sub ? String(d.sub).split(':').pop() : null;
      if (!info.portaal && t === 'AGB')   { info.portaal = 'ZA'; if (id && !info.agbCode) info.agbCode = id; }
      if (!info.portaal && t === 'UZOVI') { info.portaal = 'ZK'; if (id && !info.uzovi)   info.uzovi   = id; }
    }
    // ── PEP-fout: foutcode onthouden voor het label ──
    if (ev.component === 'pep' && ev.fase === 'error' && !info.fout) {
      info.fout = ev.data?.foutcode || 'fout';
    }

    // ── Losse adresboek-lookup / tokenaanvraag ──
    // Een aanroeper die geen X-B3-headers doorgeeft (bv. de test-wizard of een
    // leverancier) levert adresboek, auth-server en PEP als drie aparte traces.
    // De eerste twee hebben geen PEP/PDP-events; leid het label af uit hun eigen data.
    if (ev.component === 'adres' && ev.data) {
      const d = ev.data;
      if (d.gegevensdienstId && !info.gegevensdienstId) info.gegevensdienstId = d.gegevensdienstId;
      const rollen = d.response_body?.systeemrollen || [];
      const uri = rollen.map(r => r.resourceEndpoint?.resourceEndpointuri || '').join(' ');
      if (!info.register && registerAfk(uri)) info.register = registerVanAfk(registerAfk(uri));
    }
    if (ev.component === 'auth' && ev.data) {
      const d = ev.data;
      info.heeftAuth = true;
      if (!info.register && registerAfk(d.audience)) info.register = registerVanAfk(registerAfk(d.audience));
      const sub = d.actorSub || d.sub || null;
      if (sub && !info.aanvrager) info.aanvrager = aanvragerUitSub(sub);
    }

    // ── Portaal fallback als nog onbekend ──
    if (!info.portaal) {
      if (info.type === 'notificatie_br')  info.portaal = 'BR';
      if (info.type === 'notificatie_ciz') info.portaal = 'IR';
      if (info.type === 'notificatie_lr')  info.portaal = 'LR';
      if (info.rolLabel)                   info.portaal = info.rolLabel;
    }

    updateTraceSelectOpt(tid);

    // Tijdlijn live bijwerken als deze actief is
    if (mode === 'tijdlijn') {
      // Auto-selecteer laatste trace als nog niets geselecteerd én Live-volgen aan
      if (!tlSelectedTid && tlFollowChk?.checked) tlAutoSelectLatest();
      // Re-render als event hoort bij actieve trace
      if (tlSelectedTid && (tid === tlSelectedTid)) tlScheduleRender();
      else tlSyncSelectOptions();
    }
  }

  // ══════════════════════════════════════════════════════════════════════
  // ── TIJDLIJN (waterval-diagram per trace, OTEL-stijl) ──────────────────
  // ══════════════════════════════════════════════════════════════════════
  const tlRoot         = document.getElementById('li-tl-root');
  const tlSvg          = document.getElementById('li-tl-svg');
  const tlTraceSelect  = document.getElementById('li-tl-trace-select');
  const tlDurEl        = document.getElementById('li-tl-dur');
  const tlCountEl      = document.getElementById('li-tl-count');
  const tlFollowChk    = document.getElementById('li-tl-follow');
  const tlEmpty        = document.getElementById('li-tl-empty');

  let tlSelectedTid = null;
  let tlRenderTimer = null;
  let tlTip         = null;

  // Rij-volgorde top → bottom; alleen getoond als er events zijn
  const TL_ROW_ORDER = ['zk','za','ciz','pep','authzen_pre','pdp','authzen','opa','br','ir','lr','adres','auth','nginx'];

  // Indent-niveau per component (parent/child)
  const TL_ROW_DEPTH = {
    zk:0, za:0, ciz:0,
    pep:1,
    authzen_pre:2,
    pdp:2, authzen:2,
    opa:3,
    br:2, ir:2, lr:2,
    adres:1, auth:1, nginx:1,
  };

  const TL_LAYOUT = {
    labelColW: 200,   // px breedte label-kolom
    axisH:     34,    // px hoogte tijdas
    rowH:      30,    // px per rij
    padL:      14,    // px links van spans (in value-area)
    padR:      14,
    minWidth:  760,   // minimaal SVG-viewport
  };

  // Koppel dropdown-opties tussen replay-selector en tijdlijn-selector
  function tlSyncSelectOptions() {
    // Kopieer opties (behalve de placeholder) van traceSelect → tlTraceSelect
    const current = tlTraceSelect.value;
    const wanted  = new Set();
    for (const opt of traceSelect.options) wanted.add(opt.value);
    // Verwijder weggevallen opties
    for (let i = tlTraceSelect.options.length - 1; i >= 0; i--) {
      const o = tlTraceSelect.options[i];
      if (!wanted.has(o.value)) tlTraceSelect.remove(i);
    }
    // Voeg missende opties toe / sync labels
    for (const opt of traceSelect.options) {
      const existing = tlTraceSelect.querySelector(`option[value="${opt.value}"]`);
      if (existing) {
        if (existing.textContent !== opt.textContent) existing.textContent = opt.textContent;
      } else {
        const cloned = opt.cloneNode(true);
        tlTraceSelect.appendChild(cloned);
      }
    }
    if (current) tlTraceSelect.value = current;
  }

  // Tijd-as: kies stap zodat er ~5–10 ticks passen
  function tlPickTickMs(durMs) {
    const target = 7;
    const candidates = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2000, 5000, 10000, 30000, 60000];
    for (const c of candidates) if (durMs / c <= target + 2) return c;
    return 60000;
  }
  function tlFormatMs(ms) {
    if (ms < 1000) return `${Math.round(ms)}ms`;
    if (ms < 10000) return `${(ms/1000).toFixed(2)}s`;
    return `${(ms/1000).toFixed(1)}s`;
  }

  // Bepaal spans uit events voor één trace.
  // Strategie: per (component, stap-naam zonder _start/_response/_aanroep/_ontvangen etc.)
  // Paar fase:request met fase:response op hetzelfde component. Fallback: per event 1-pt.
  function tlBuildSpans(events) {
    if (!events || events.length === 0) return { spans: [], tMin: 0, tMax: 0 };
    const sorted = [...events].sort((a,b) => {
      const ta = new Date(a.timestamp).getTime();
      const tb = new Date(b.timestamp).getTime();
      return ta - tb;
    });
    const tMin = new Date(sorted[0].timestamp).getTime();
    const tMax = new Date(sorted[sorted.length - 1].timestamp).getTime();

    // Collect one wrapper-span per component covering its event-range (basis voor waterfall)
    const byComp = {};
    for (const ev of sorted) {
      const c = ev.component || 'unknown';
      const t = new Date(ev.timestamp).getTime();
      if (!byComp[c]) byComp[c] = { events: [], start: t, end: t, hasErr: false };
      byComp[c].events.push(ev);
      if (t < byComp[c].start) byComp[c].start = t;
      if (t > byComp[c].end)   byComp[c].end   = t;
      if (ev.fase === 'error') byComp[c].hasErr = true;
    }

    const spans = [];
    for (const [comp, agg] of Object.entries(byComp)) {
      spans.push({
        component: comp,
        startMs: agg.start - tMin,
        endMs:   agg.end   - tMin,
        durMs:   Math.max(0, agg.end - agg.start),
        events:  agg.events,
        hasErr:  agg.hasErr,
      });
    }
    return { spans, tMin, tMax, totalMs: Math.max(1, tMax - tMin) };
  }

  function tlPickRowLabel(comp) {
    return (NODE_META[comp] && NODE_META[comp].label) || comp.toUpperCase();
  }
  function tlPickRowColor(comp) {
    return (NODE_META[comp] && NODE_META[comp].color) || 'var(--component-register)';
  }
  function tlPickRowBg(comp) {
    return (NODE_META[comp] && NODE_META[comp].bg) || 'var(--kleur-vlak-zacht)';
  }

  function tlClearSvg() {
    while (tlSvg.firstChild) tlSvg.removeChild(tlSvg.firstChild);
  }

  // Maak één SVG-element met namespace
  function tlEl(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) for (const [k,v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  }

  // Hoofdrender: tekent axis + rijen + spans voor geselecteerde trace
  function tlRender() {
    tlSyncSelectOptions();

    const tid = tlSelectedTid;
    if (!tid) {
      tlClearSvg();
      tlSvg.setAttribute('width', '0');
      tlSvg.setAttribute('height', '0');
      tlEmpty.style.display = '';
      tlDurEl.textContent = '-';
      tlCountEl.textContent = '0';
      return;
    }

    const events = traceMap[tid] || [];
    const allEv = events;

    if (allEv.length === 0) {
      tlClearSvg();
      tlEmpty.style.display = '';
      tlEmpty.textContent = 'Geen events voor deze trace.';
      tlDurEl.textContent = '-';
      tlCountEl.textContent = '0';
      return;
    }

    tlEmpty.style.display = 'none';

    const { spans, totalMs } = tlBuildSpans(allEv);
    tlDurEl.textContent = tlFormatMs(totalMs);
    tlCountEl.textContent = String(allEv.length);

    // Bepaal aanwezige rijen in vaste volgorde, onbekende componenten onderaan
    const present = new Set(spans.map(s => s.component));
    const rows = [];
    for (const c of TL_ROW_ORDER) if (present.has(c)) rows.push(c);
    for (const c of [...present]) if (!TL_ROW_ORDER.includes(c)) rows.push(c);

    // SVG-geometrie
    const scrollW = tlSvg.parentElement.clientWidth || TL_LAYOUT.minWidth;
    const svgW   = Math.max(TL_LAYOUT.minWidth, scrollW);
    const svgH   = TL_LAYOUT.axisH + rows.length * TL_LAYOUT.rowH + 12;
    const axisX0 = TL_LAYOUT.labelColW;
    const axisX1 = svgW - TL_LAYOUT.padR;
    const axisW  = axisX1 - axisX0 - TL_LAYOUT.padL;

    tlSvg.setAttribute('width',  svgW);
    tlSvg.setAttribute('height', svgH);
    tlSvg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
    tlClearSvg();

    const ms2x = (ms) => axisX0 + TL_LAYOUT.padL + (ms / Math.max(1, totalMs)) * axisW;

    // ── Axis background ──
    tlSvg.appendChild(tlEl('rect', { class:'li-tl-axis-bg', x:0, y:0, width:svgW, height:TL_LAYOUT.axisH }));
    tlSvg.appendChild(tlEl('line', { class:'li-tl-axis-ln', x1:0, y1:TL_LAYOUT.axisH, x2:svgW, y2:TL_LAYOUT.axisH }));

    // Label column background
    tlSvg.appendChild(tlEl('rect', { class:'li-tl-lblcol-bg', x:0, y:TL_LAYOUT.axisH, width:TL_LAYOUT.labelColW, height:svgH - TL_LAYOUT.axisH }));
    tlSvg.appendChild(tlEl('line', { class:'li-tl-lblcol-sep', x1:TL_LAYOUT.labelColW, y1:0, x2:TL_LAYOUT.labelColW, y2:svgH }));

    // ── Ticks op tijd-as ──
    const step = tlPickTickMs(totalMs);
    for (let t = 0; t <= totalMs + 0.0001; t += step) {
      const x = ms2x(t);
      tlSvg.appendChild(tlEl('line', { class:'li-tl-axis-tick', x1:x, y1:TL_LAYOUT.axisH - 6, x2:x, y2:TL_LAYOUT.axisH }));
      tlSvg.appendChild(tlEl('line', { class:'li-tl-grid',      x1:x, y1:TL_LAYOUT.axisH, x2:x, y2:svgH }));
      const lbl = tlEl('text', { class:'li-tl-axis-txt', x:x + 3, y:TL_LAYOUT.axisH - 10 });
      lbl.textContent = tlFormatMs(t);
      tlSvg.appendChild(lbl);
    }

    // ── Rijen + spans ──
    rows.forEach((comp, i) => {
      const rowY = TL_LAYOUT.axisH + i * TL_LAYOUT.rowH;
      const cy   = rowY + TL_LAYOUT.rowH / 2;

      // Row separator
      tlSvg.appendChild(tlEl('line', { class:'li-tl-row-sep', x1:0, y1:rowY + TL_LAYOUT.rowH, x2:svgW, y2:rowY + TL_LAYOUT.rowH }));

      // Label met indent
      const depth = TL_ROW_DEPTH[comp] ?? 0;
      const indentPx = 12 + depth * 14;
      if (depth > 0) {
        // Boomlijntje
        tlSvg.appendChild(tlEl('path', {
          class: 'li-tl-row-tree',
          d: `M ${indentPx - 10} ${rowY + 4} L ${indentPx - 10} ${cy} L ${indentPx - 2} ${cy}`,
        }));
      }
      // Gekleurd bolletje
      tlSvg.appendChild(tlEl('circle', { cx:indentPx + 4, cy:cy, r:4, fill:tlPickRowColor(comp) }));
      const lblEl = tlEl('text', { class:'li-tl-row-lbl', x:indentPx + 14, y:cy + 4 });
      lblEl.textContent = tlPickRowLabel(comp);
      tlSvg.appendChild(lblEl);

      // Span-balk
      const span = spans.find(s => s.component === comp);
      if (!span) return;
      const x1  = ms2x(span.startMs);
      const x2  = ms2x(span.endMs);
      const w   = Math.max(3, x2 - x1);
      const color = tlPickRowColor(comp);
      const bg    = tlPickRowBg(comp);

      const rect = tlEl('rect', {
        class: 'li-tl-span' + (span.hasErr ? ' li-tl-span-err' : ''),
        x: x1, y: rowY + 7, width: w, height: TL_LAYOUT.rowH - 14,
        fill: color, 'fill-opacity': '0.32', stroke: color, 'stroke-opacity': '0.9', 'stroke-width': 1,
        rx: 3, ry: 3,
      });
      rect.addEventListener('mouseenter', (e) => tlShowTip(e, span));
      rect.addEventListener('mousemove',  (e) => tlMoveTip(e));
      rect.addEventListener('mouseleave', ()  => tlHideTip());
      rect.addEventListener('click', () => {
        tlHideTip();
        openModalForNode(comp, tid);
      });
      tlSvg.appendChild(rect);

      // Duur-label rechts van de balk
      const durLbl = tlEl('text', { class:'li-tl-span-dur', x: x2 + 6, y: cy + 4 });
      durLbl.textContent = tlFormatMs(span.durMs);
      tlSvg.appendChild(durLbl);

      // Event-puntjes binnen de span
      for (const ev of span.events) {
        const tOff = new Date(ev.timestamp).getTime() - (new Date(span.events[0].timestamp).getTime() - span.startMs);
        const dx = ms2x(tOff);
        const dot = tlEl('circle', {
          class: 'li-tl-evdot' + (ev.fase === 'error' ? ' li-tl-evdot-err' : ''),
          cx: dx, cy: cy, r: 2.2,
        });
        tlSvg.appendChild(dot);
      }
    });
  }

  // Tooltip
  function tlShowTip(e, span) {
    if (!tlTip) {
      tlTip = document.createElement('div');
      tlTip.className = 'li-tl-tip';
      document.body.appendChild(tlTip);
    }
    const lbl = tlPickRowLabel(span.component);
    const stap0 = span.events[0]?.stap || '-';
    const stapN = span.events[span.events.length - 1]?.stap || '-';
    const rows = [
      `<div><span class="li-tl-tip-key">Component</span><span class="li-tl-tip-val">${lbl}</span></div>`,
      `<div><span class="li-tl-tip-key">Duur</span><span class="li-tl-tip-val">${tlFormatMs(span.durMs)}</span></div>`,
      `<div><span class="li-tl-tip-key">Offset</span><span class="li-tl-tip-val">+${tlFormatMs(span.startMs)}</span></div>`,
      `<div><span class="li-tl-tip-key">Events</span><span class="li-tl-tip-val">${span.events.length}</span></div>`,
      `<div><span class="li-tl-tip-key">Stappen</span><span class="li-tl-tip-val">${stap0}${stap0 !== stapN ? ' → ' + stapN : ''}</span></div>`,
    ];
    tlTip.innerHTML = rows.join('');
    tlTip.classList.toggle('li-tl-tip-err', !!span.hasErr);
    tlMoveTip(e);
    tlTip.style.display = 'block';
  }
  function tlMoveTip(e) {
    if (!tlTip) return;
    const pad = 14;
    let x = e.clientX + pad;
    let y = e.clientY + pad;
    const w = tlTip.offsetWidth || 220;
    const h = tlTip.offsetHeight || 80;
    if (x + w > window.innerWidth)  x = e.clientX - w - pad;
    if (y + h > window.innerHeight) y = e.clientY - h - pad;
    tlTip.style.left = x + 'px';
    tlTip.style.top  = y + 'px';
  }
  function tlHideTip() {
    if (tlTip) tlTip.style.display = 'none';
  }

  // Throttled re-render (max ~5 Hz) voor live-volgen
  function tlScheduleRender() {
    if (tlRenderTimer) return;
    tlRenderTimer = setTimeout(() => {
      tlRenderTimer = null;
      if (mode === 'tijdlijn') tlRender();
    }, 200);
  }

  // Dropdown → selectie
  tlTraceSelect.addEventListener('change', () => {
    tlSelectedTid = tlTraceSelect.value || null;
    tlRender();
  });

  // Auto-select meest recente trace bij mode-switch als Live-volgen aan staat
  function tlAutoSelectLatest() {
    if (!tlFollowChk.checked) return;
    const tids = Object.keys(traceMap);
    if (tids.length === 0) return;
    // Laatste toegevoegde trace: neem de trace waarvan het laatste event het meest recent is
    let latestTid = null, latestTs = -Infinity;
    for (const t of tids) {
      const evs = traceMap[t];
      if (!evs || !evs.length) continue;
      const ts = new Date(evs[evs.length - 1].timestamp).getTime();
      if (ts > latestTs) { latestTs = ts; latestTid = t; }
    }
    if (latestTid) {
      tlSelectedTid = latestTid;
      tlTraceSelect.value = latestTid;
    }
  }

  // Resize → herbereken breedte
  window.addEventListener('resize', () => { if (mode === 'tijdlijn') tlScheduleRender(); });

  // ── SSE verbinding ─────────────────────────────────────────────────────
  // Badge heeft structuur <icon.li-badge-ic/> <span.li-badge-lbl/>. We
  // behouden de icoon-span en wisselen alleen de label en de mask-url.
  function setBadge(state, label) {
    const ic  = connBadge.querySelector('.li-badge-ic');
    const lbl = connBadge.querySelector('.li-badge-lbl');
    const map = {
      conn:   { icon: '/img/lucide/circle-check.svg',  cls: 'li-badge conn' },
      err:    { icon: '/img/lucide/x.svg',             cls: 'li-badge err'  },
      pending:{ icon: '/img/lucide/loader-circle.svg', cls: 'li-badge'      },
      idle:   { icon: '/img/lucide/circle-check.svg',  cls: 'li-badge'      },
    };
    const cfg = map[state] || map.idle;
    if (ic) {
      ic.style.mask = `url(${cfg.icon}) center/contain no-repeat`;
      ic.style.webkitMask = `url(${cfg.icon}) center/contain no-repeat`;
    }
    if (lbl) lbl.textContent = label;
    connBadge.className = cfg.cls;
  }

  function connectSSE() {
    if (sseSource) { sseSource.close(); sseSource = null; }
    setBadge('pending', 'Verbinden…');

    sseSource = new EventSource('/api/inspector/stream');
    sseSource.onopen = () => {
      setBadge('conn', 'Verbonden');
    };
    sseSource.onmessage = (e) => {
      try { ingestEvent(JSON.parse(e.data)); } catch {}
    };
    sseSource.onerror = () => {
      setBadge('err', 'Verbroken');
    };
  }

  function disconnectSSE() {
    if (sseSource) { sseSource.close(); sseSource = null; }
    setBadge('idle', 'Offline');
  }

  // ── Mode switching ─────────────────────────────────────────────────────
  document.querySelectorAll('.li-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.li-mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const m = btn.dataset.mode;
      setMode(m);
    });
  });

  function setMode(m) {
    mode = m;
    replayBar.style.display = m === 'replay' ? 'flex' : 'none';
    // Tijdlijn-view toggelen: toon waterval-container, verberg SVG-kaart
    if (tlRoot) tlRoot.style.display = m === 'tijdlijn' ? 'flex' : 'none';
    if (svg)    svg.style.visibility = m === 'tijdlijn' ? 'hidden' : '';
    // Live-modus verbindt altijd SSE; Tijdlijn verbindt óók (om live bij te werken)
    if (m === 'live' || m === 'tijdlijn') connectSSE();
    else disconnectSSE();
    if (m === 'replay') stopReplay();
    animFactor = m === 'replay' ? REPLAY_TEMPO[replayTempo] / REPLAY_TEMPO.snel : 1;
    if (m === 'replay') toonStartMarker(traceSelect.value);
    else verbergStartMarker();
    if (m === 'tijdlijn') {
      tlSyncSelectOptions();
      tlAutoSelectLatest();
      tlRender();
    } else {
      tlHideTip();
    }
  }

  // ── Wis knop ──────────────────────────────────────────────────────────
  clearBtn.addEventListener('click', () => {
    allEvents = []; traceMap = {}; nodeEvents = {};
    Object.keys(traceInfo).forEach(k => delete traceInfo[k]);
    Object.keys(traceCards).forEach(k => delete traceCards[k]);
    Object.keys(traceStartTime).forEach(k => delete traceStartTime[k]);
    activeFilterTid = null;
    evList.innerHTML = '<div class="li-empty">Gewist.</div>';
    evCount.textContent = '0';
    const total = document.getElementById('li-ev-total');
    if (total) total.textContent = '';
    // reset trace selector
    traceSelect.innerHTML = '<option value="">: Kies een trace :</option>';
    verbergStartMarker();
    // reset tijdlijn
    tlSelectedTid = null;
    if (tlTraceSelect) tlTraceSelect.innerHTML = '<option value="">: Kies een trace :</option>';
    if (mode === 'tijdlijn') tlRender();
    // reset node classes
    document.querySelectorAll('.li-node').forEach(n => n.classList.remove('na','nok','nerr'));
    document.querySelectorAll('.li-edge').forEach(e => e.classList.remove('ea','ea-err'));
  });

  // ── Replay ────────────────────────────────────────────────────────────
  document.getElementById('li-step-prev').addEventListener('click', () => stepReplay(-1));
  document.getElementById('li-step-next').addEventListener('click', () => stepReplay(1));
  document.getElementById('li-step-play').addEventListener('click', () => {
    if (replayPlaying) stopReplay();
    else startReplay();
  });

  // ── Actieve trace-filter ──────────────────────────────────────────────
  let activeFilterTid = null;

  function applyTraceFilter(tid) {
    activeFilterTid = tid || null;
    document.querySelectorAll('#li-ev-list .li-tc').forEach(card => {
      card.style.display = (!tid || card.dataset.tid === tid) ? '' : 'none';
    });
    // Filter badge
    const badge = document.getElementById('li-filter-badge');
    if (badge) badge.style.display = tid ? 'flex' : 'none';
  }

  traceSelect.addEventListener('change', () => {
    const tid = traceSelect.value;
    replayTraces = traceMap[tid] || [];
    replayStepIdx = -1;
    stepInfo.textContent = `Stap 0 / ${replayTraces.length}`;
    // reset visuals
    document.querySelectorAll('.li-node').forEach(n => n.classList.remove('na','nok','nerr'));
    document.querySelectorAll('.li-edge').forEach(e => e.classList.remove('ea','ea-err'));
    // filter rechterkolom
    applyTraceFilter(tid);
    stopReplay();
    toonStartMarker(tid);
  });

  // Replay-stapregel: "PEP · JWT gevalideerd". Eigen naam: stapLabel(stap) bestaat al.
  function replayStapLabel(ev) {
    const comp = PILL_SHORT[ev.component] || (ev.component || "?").toUpperCase();
    return `${comp} · ${stapLabel(ev.stap)}`;
  }

  function stepReplay(dir) {
    const next = replayStepIdx + dir;
    if (next < 0 || next >= replayTraces.length) return;
    replayStepIdx = next;
    const ev = replayTraces[replayStepIdx];
    visualizeEvent(ev);
    stepInfo.textContent = `Stap ${replayStepIdx+1} / ${replayTraces.length} · ${replayStapLabel(ev)}`;
  }

  function startReplay() {
    if (!replayTraces.length) return;
    // Aan het eind: opnieuw vanaf het begin
    if (replayStepIdx >= replayTraces.length - 1) replayStepIdx = -1;
    replayPlaying = true;
    document.getElementById('li-step-play').innerHTML = '<span class="li-mi" style="width:14px;height:14px;background:currentColor;mask:url(/img/lucide/pause.svg) center/contain no-repeat;-webkit-mask:url(/img/lucide/pause.svg) center/contain no-repeat;display:inline-block;vertical-align:text-bottom"></span>';
    const stapMs = REPLAY_TEMPO[replayTempo];
    function tick() {
      if (replayStepIdx >= replayTraces.length - 1) { stopReplay(); return; }
      stepReplay(1);
      replayTimer = setTimeout(tick, stapMs);
    }
    if (replayStepIdx === -1) {
      // Eerst het startpunt laten zien, dan pas stap 1
      const start = startNodeVoorTrace(traceSelect.value);
      toonStartMarker(traceSelect.value);
      if (start) animateNode(start.node, 'na', stapMs);
      stepInfo.textContent = `Start: ${start ? start.label : 'onbekend'} · ${replayTraces.length} stappen`;
      replayTimer = setTimeout(tick, stapMs);
    } else {
      tick();
    }
  }

  function stopReplay() {
    replayPlaying = false;
    clearTimeout(replayTimer);
    document.getElementById('li-step-play').innerHTML = '<span class="li-mi" style="width:14px;height:14px;background:currentColor;mask:url(/img/lucide/play.svg) center/contain no-repeat;-webkit-mask:url(/img/lucide/play.svg) center/contain no-repeat;display:inline-block;vertical-align:text-bottom"></span>';
  }

  // ── Replay-tempo ──────────────────────────────────────────────────────
  const tempoSelect = document.getElementById('li-replay-tempo');
  if (tempoSelect) {
    tempoSelect.value = replayTempo;
    tempoSelect.addEventListener('change', () => {
      replayTempo = REPLAY_TEMPO[tempoSelect.value] ? tempoSelect.value : 'normaal';
      localStorage.setItem('li-replay-tempo', replayTempo);
      if (mode === 'replay') animFactor = REPLAY_TEMPO[replayTempo] / REPLAY_TEMPO.snel;
      // Lopende replay direct in het nieuwe tempo voortzetten
      if (replayPlaying) { clearTimeout(replayTimer); startReplay(); }
    });
  }

  // ── Startpunt van een flow ────────────────────────────────────────────
  // Raadpleging: het aanroepende portaal (ZA/ZK) of OPA (PIP-lookup).
  // Notificatie: de bronhouder die hem verstuurt (BR, IR namens CIZ, LR).
  // Anders: de component van het eerste event.
  function startNodeVoorTrace(tid) {
    const info = traceInfo[tid];
    const evs  = traceMap[tid] || [];
    if (!tid || !evs.length) return null;
    const type = info?.type || '';
    let node = null;
    if (type === 'notificatie_br')       node = 'br';
    else if (type === 'notificatie_ciz') node = 'ir';
    else if (type === 'notificatie_lr')  node = 'lr';
    else {
      const p = (info?.portaal || '').toUpperCase();
      if (p.startsWith('ZA'))      node = 'za';
      else if (p.startsWith('ZK')) node = 'zk';
      else if (p === 'OPA')        node = 'opa';
      // Losse tokenaanvraag: aanvrager uit de token-subject ('ZA (…)', 'ZK (…)', 'CIZ (…)')
      else if (info?.aanvrager)    node = info.aanvrager.split(' ')[0].toLowerCase();
    }
    if (!node || !document.getElementById('nd-' + node)) node = evs[0].component;
    const el = document.getElementById('nd-' + node);
    if (!el) return null;
    return { node, el, label: el.dataset.label || node.toUpperCase() };
  }

  function verbergStartMarker() {
    const g = document.getElementById('li-start-marker');
    if (g) g.innerHTML = '';
    document.querySelectorAll('.li-node.li-start').forEach(n => n.classList.remove('li-start'));
  }

  function toonStartMarker(tid) {
    verbergStartMarker();
    if (mode !== 'replay') return;
    const start = startNodeVoorTrace(tid);
    const g = document.getElementById('li-start-marker');
    if (!start || !g) return;
    const m  = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)\s*\)/.exec(start.el.getAttribute('transform') || '');
    const x  = m ? parseFloat(m[1]) : 0, y = m ? parseFloat(m[2]) : 0;
    const nb = start.el.querySelector('.li-nb');
    const w  = nb ? parseFloat(nb.getAttribute('width'))  : 150;
    const h  = nb ? parseFloat(nb.getAttribute('height')) : 50;
    const ns = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
    g.appendChild(mk('rect', { class: 'li-start-ring', x: x - 6, y: y - 6, width: w + 12, height: h + 12 }));
    // Label linksboven, net boven de node
    g.appendChild(mk('rect', { class: 'li-start-tag', x: x - 6, y: y - 24, width: 54, height: 16 }));
    const t = mk('text', { class: 'li-start-txt', x: x + 21, y: y - 12.5, 'text-anchor': 'middle' });
    t.textContent = 'START';
    g.appendChild(t);
    start.el.classList.add('li-start');
  }

  // ── Node click → modal ────────────────────────────────────────────────
  document.querySelectorAll('.li-node').forEach(nodeEl => {
    nodeEl.addEventListener('click', (e) => {
      e.stopPropagation(); // voorkom bubbling naar parent li-node (bv. preprocessor → PEP)
      const nodeId = nodeEl.dataset.node;
      if (nodeId) openModalForNode(nodeId, activeFilterTid);
    });
  });

  function openModalForNode(nodeId, highlightTid) {
    modalNode         = nodeId;
    modalHighlightTid = highlightTid || null;
    renderModal();
  }

  function openModalForEvent(ev) {
    modalNode         = ev.component;
    modalHighlightTid = ev.traceId || null;
    renderModal();
  }

  // ── richting per event: vanuit perspectief van het component ──────────
  // ↓ inkomend: iets arriveert bij dit component
  // ↑ uitgaand: dit component stuurt iets weg
  // ◆ intern: verwerking binnen dit component (geen netwerkverkeer)
  // ⚠ fout: error
  function getEventDirection(ev, nodeId) {
    if (ev.fase === 'error') return 'err';
    const isPortaal = (nodeId === 'zk' || nodeId === 'za' || nodeId === 'ciz' || nodeId === 'br' || nodeId === 'ir' || nodeId === 'lr');
    // portalen: request = uitgaand (ze sturen), response = inkomend (ze ontvangen)
    // services: request = inkomend (ze ontvangen), response = uitgaand (ze antwoorden)
    if (isPortaal) {
      if (ev.fase === 'request')  return 'out';
      if (ev.fase === 'response') return 'in';
    } else {
      if (ev.fase === 'request')  return 'in';
      if (ev.fase === 'response') return 'out';
    }
    // stap = intern
    return 'intern';
  }

  function dirLabel(dir) {
    // Lucide masked icon-span-sjabloon (14x14, currentColor via mask).
    const makeIc = (fn) => `<span class="li-mi" style="width:14px;height:14px;background:currentColor;mask:url(/img/lucide/${fn}) center/contain no-repeat;-webkit-mask:url(/img/lucide/${fn}) center/contain no-repeat;display:inline-block;vertical-align:text-bottom"></span>`;
    if (dir === 'in')     return { ico: makeIc('arrow-down.svg'),     cls: 'dir-in' };
    if (dir === 'out')    return { ico: makeIc('arrow-up.svg'),       cls: 'dir-out' };
    if (dir === 'intern') return { ico: '<span style="display:inline-block;width:8px;height:8px;background:currentColor"></span>', cls: 'dir-intern' };
    return                       { ico: makeIc('triangle-alert.svg'), cls: 'dir-err' };
  }

  // ── Korte labels voor flow-pijl ────────────────────────────────────────
  const NODE_SHORT = {
    pep: 'PEP', pdp: 'PDP', opa: 'OPA',
    authzen: 'PDP', authzen_pre: 'Preprocessor',
    zk: 'ZK', za: 'ZA', ciz: 'CIZ',
    adres: 'Adresboek', auth: 'Auth-server',
    br: 'BR', ir: 'IR', lr: 'LR', nginx: 'nginx',
  };

  const PEER_DISPLAY = {
    portaal:   { label: 'Portaal',   color: 'var(--kleur-lint-blauw)' },
    register:  { label: 'Register',  color: 'var(--component-register)' },
    aanvrager: { label: 'Aanvrager', color: 'var(--kleur-gedempt)' },
  };

  // Per (component, stap) -> { from, to }
  const STEP_PEER = {
    pep: {
      ontvangen:            { from: 'portaal',   to: 'pep' },
      pdp_aanroep:          { from: 'pep',       to: 'authzen' },
      pdp_beslissing:       { from: 'authzen',   to: 'pep' },
      register_response:    { from: 'register',  to: 'pep' },
      afgeleverd:           { from: 'pep',       to: 'portaal' },
      proxy:                { from: 'pep',       to: 'register' },
      pdp_niet_bereikbaar:  { from: 'pep',       to: 'authzen' },
    },
    authzen: {
      ontvangen:          { from: 'pep',     to: 'authzen' },
      beslissing:         { from: 'authzen', to: 'pep' },
      beslissing_versie_b: { from: 'authzen', to: 'pep' },
      validatie_fout:     { from: 'authzen', to: 'pep' },
      interne_fout:       { from: 'authzen', to: 'pep' },
    },
    authzen_pre: {
      // ITEM-0057 AC-6: from/to laten de Preprocessor (authzen_pre) als
      // expliciete schakel zien in de flow-arrow, zodat in de stap-detail-
      // modal duidelijk staat dat de Preprocessor de vertaalslag uitvoert
      // tussen iWlz (PEP-zijde) en AuthZEN (PDP-zijde).
      iwlz_naar_authzen:             { from: 'pep',         to: 'authzen_pre' },
      authzen_naar_iwlz:             { from: 'authzen_pre', to: 'pep' },
      iwlz_naar_authzen_notificatie: { from: 'pep',         to: 'authzen_pre' },
      authzen_naar_iwlz_notificatie: { from: 'authzen_pre', to: 'pep' },
      pdp_niet_bereikbaar:           { from: 'authzen_pre', to: 'authzen' },
    },
    pdp: {
      ontvangen:  { from: 'authzen', to: 'pdp' },
      opa_eval:   { from: 'pdp',     to: 'opa' },
      beslissing: { from: 'pdp',     to: 'authzen' },
    },
    opa: {
      opa_aanroep:   { from: 'pdp', to: 'opa' },
      opa_resultaat: { from: 'opa', to: 'pdp' },
    },
    adres: {
      ontvangen:         { from: 'aanvrager', to: 'adres' },
      endpoint_gevonden: { from: 'adres',     to: 'aanvrager' },
      dienst_gevonden:   { from: 'adres',     to: 'aanvrager' },
      lijst_gevonden:    { from: 'adres',     to: 'aanvrager' },
      niet_gevonden:     { from: 'adres',     to: 'aanvrager' },
      rol_niet_gevonden: { from: 'adres',     to: 'aanvrager' },
    },
    auth: {
      ontvangen:        { from: 'aanvrager', to: 'auth' },
      token_uitgegeven: { from: 'auth',      to: 'aanvrager' },
      geweigerd:        { from: 'auth',      to: 'aanvrager' },
    },
    zk: {
      notificatie_ontvangen: { from: 'pep', to: 'zk' },
      notificatie_bevestigd: { from: 'zk',  to: 'pep' },
    },
    za: {
      notificatie_ontvangen: { from: 'pep',   to: 'za' },
      notificatie_bevestigd: { from: 'za',    to: 'pep' },
      adresboek_request:     { from: 'za',    to: 'adres' },
      adresboek_response:    { from: 'adres', to: 'za' },
      token_request:         { from: 'za',    to: 'auth' },
      token_ontvangen:       { from: 'auth',  to: 'za' },
      query_request:         { from: 'za',    to: 'pep' },
      query_response:        { from: 'pep',   to: 'za' },
      query_fout:            { from: 'pep',   to: 'za' },
    },
    ciz: {
      notificatie_ontvangen: { from: 'pep', to: 'ciz' },
      notificatie_bevestigd: { from: 'ciz', to: 'pep' },
    },
    br: {
      query_ontvangen:       { from: 'pep',   to: 'br' },
      adresboek_request:     { from: 'br',    to: 'adres' },
      adresboek_response:    { from: 'adres', to: 'br' },
      token_request:         { from: 'br',    to: 'auth' },
      token_ontvangen:       { from: 'auth',  to: 'br' },
      notificatie_verstuurd: { from: 'br',    to: 'pep' },
      notificatie_response:  { from: 'pep',   to: 'br' },
    },
    ir: {
      query_ontvangen:       { from: 'pep',   to: 'ir' },
      adresboek_request:     { from: 'ir',    to: 'adres' },
      adresboek_response:    { from: 'adres', to: 'ir' },
      token_request:         { from: 'ir',    to: 'auth' },
      token_ontvangen:       { from: 'auth',  to: 'ir' },
      notificatie_verstuurd: { from: 'ir',    to: 'pep' },
      notificatie_response:  { from: 'pep',   to: 'ir' },
    },
    lr: {
      query_ontvangen:       { from: 'pep',   to: 'lr' },
      adresboek_request:     { from: 'lr',    to: 'adres' },
      adresboek_response:    { from: 'adres', to: 'lr' },
      token_request:         { from: 'lr',    to: 'auth' },
      token_ontvangen:       { from: 'auth',  to: 'lr' },
      notificatie_verstuurd: { from: 'lr',    to: 'pep' },
      notificatie_response:  { from: 'pep',   to: 'lr' },
    },
  };

  // ── Bouw gekleurd "PEP -> AuthZEN" HTML ───────────────────────────────
  function buildFlowArrow(stap, nodeId, dir, dl, ev) {
    const selfColor = NODE_META[nodeId]?.color || 'var(--kleur-inkt)';
    const selfShort = NODE_SHORT[nodeId] || nodeId.toUpperCase();

    function nodeHtml(key) {
      if (!key) return '';
      if (key === nodeId) {
        return `<span style="color:${selfColor};font-weight:700">${esc(selfShort)}</span>`;
      }
      if (NODE_META[key]) {
        const c = NODE_META[key].color;
        const s = NODE_SHORT[key] || key;
        return `<span style="color:${c};font-weight:700">${esc(s)}</span>`;
      }
      const pd = PEER_DISPLAY[key] || { label: key, color: 'var(--kleur-gedempt)' };
      return `<span style="color:${pd.color};font-weight:600">${esc(pd.label)}</span>`;
    }

    let peer = (STEP_PEER[nodeId] || {})[stap];
    // PIP-keten: bij een door OPA getriggerd event (sourceComponent='opa') is de
    // tegenpartij in werkelijkheid OPA, niet het portaal. Remap de generieke
    // 'portaal'/'aanvrager'-peer naar 'opa' zodat de modal OPA als afzender toont.
    if (peer && ev?.data?.sourceComponent === 'opa') {
      const remap = (k) => (k === 'portaal' || k === 'aanvrager') ? 'opa' : k;
      peer = { from: remap(peer.from), to: remap(peer.to) };
    }
    if (peer) {
      return `<span class="li-flow-arrow">` +
        `<span class="li-dir-ico ${dl.cls}">${dl.ico}</span>` +
        nodeHtml(peer.from) +
        `<span class="fa-sep"> → </span>` +
        nodeHtml(peer.to) +
        `</span>`;
    }

    // Geen peer bekend — fallback
    if (dir === 'intern') {
      return `<span class="li-flow-arrow">` +
        `<span class="li-dir-ico ${dl.cls}">${dl.ico}</span>` +
        `<span style="color:var(--kleur-gedempt);font-size:9px;text-transform:uppercase;letter-spacing:.4px">Intern</span>` +
        `</span>`;
    }
    const fallbackTxt = dir === 'in' ? 'Inkomend' : dir === 'out' ? 'Uitgaand' : 'Fout';
    return `<span class="li-flow-arrow ${dl.cls}">` +
      `<span class="li-dir-ico ${dl.cls}">${dl.ico}</span>` +
      `<span style="font-size:9px;text-transform:uppercase;letter-spacing:.4px">${esc(fallbackTxt)}</span>` +
      `</span>`;
  }

  // ── Render modal ───────────────────────────────────────────────────────
  function renderModal() {
    const meta = NODE_META[modalNode] || { label: modalNode, color: 'var(--kleur-gedempt)', bg: 'var(--kleur-lijn)' };

    // Badge + naam
    mBadge.textContent = meta.label;
    mBadge.style.background = meta.bg;
    mBadge.style.color = meta.color;
    mBadge.style.border = `1px solid ${meta.color}40`;

    // ── Kaart-modus: toon info-paneel i.p.v. events ──
    // nginx altijd info (geen Node.js service, nooit events)
    if (mode === 'kaart' || modalNode === 'nginx') {
      const infoHtml = renderInfoPanel(modalNode);
      if (infoHtml) {
        const info = NODE_INFO[modalNode];
        mName.textContent = info ? info.title : (meta.label || modalNode);
        mTrace.textContent = '';
        mTrace.style.cssText = '';
        flowContent.innerHTML = infoHtml;
        overlay.classList.add('open');
        return;
      }
    }

    const compEvents = nodeEvents[modalNode] || {};
    let traceIds     = Object.keys(compEvents);

    // Als een trace geselecteerd is (replay of klik), filter modal op die trace
    if (modalHighlightTid && traceIds.includes(modalHighlightTid)) {
      traceIds = [modalHighlightTid];
    }

    // Modal header: componentnaam en trace-count badge
    const traceCount = traceIds.length;
    mName.textContent = meta.label;
    if (traceCount > 0) {
      mTrace.textContent = `${traceCount} trace${traceCount > 1 ? 's' : ''}`;
      mTrace.style.cssText = 'background:var(--kleur-vlak-zacht);border:1px solid color-mix(in srgb, var(--kleur-lint-blauw) 38%, transparent);color:var(--component-register);padding:2px 8px;border-radius:var(--radius-ui);font-size:11px;font-family:monospace;';
    } else {
      mTrace.textContent = 'Geen events';
      mTrace.style.cssText = '';
    }

    renderFlowColumn(compEvents, traceIds, modalNode);
    overlay.classList.add('open');
  }

  // ── Render flow-kolom: alle traces gegroepeerd, meest recent bovenaan ──
  function renderFlowColumn(compEvents, traceIds, nodeId) {
    if (traceIds.length === 0) {
      flowContent.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:160px;color:var(--kleur-gedempt);gap:10px;font-size:13px">Geen events ontvangen voor dit component</div>`;
      return;
    }

    // Meest recent bovenaan (nieuwste traceId-index = laatste aangemaakt)
    const sortedIds = [...traceIds].reverse();

    let html = '';
    sortedIds.forEach(tid => {
      const events  = compEvents[tid] || [];
      const info    = traceInfo[tid];
      const label   = info ? buildTraceLabel(info) : `trace ${tid}`;
      const isHighlight = (tid === modalHighlightTid);
      const shortId = tid ? tid.slice(0, 8) : '?';
      const cnt     = events.length;


      // Step TOC: pills per stap met nummer + verkorte naam + richting-icoon
      const TOC_MAX = 14; // max tekens voor staplabel
      const tocPills = events.map((ev, i) => {
        const d      = getEventDirection(ev, nodeId);
        const dl     = dirLabel(d);
        const anchor = `step-${tid ? tid.slice(0,8) : 'x'}-${i+1}`;
        const lbl    = stapLabel(ev.stap);
        const short  = lbl.length > TOC_MAX ? lbl.slice(0, TOC_MAX - 1) + '…' : lbl;
        const isErr  = ev.fase === 'error';
        return `<span class="li-toc-pill dir-${d}${isErr ? ' toc-err' : ''}" title="${esc(lbl)}"
          onclick="event.stopPropagation();(function(){const el=document.getElementById('${anchor}');if(el){el.open=true;el.scrollIntoView({behavior:'smooth',block:'nearest'});}})();"
          ><span class="tp-num">${i+1}</span><span class="tp-ico">${dl.ico}</span><span class="tp-lbl">${esc(short)}</span></span>`;
      }).join('');
      const tocHtml = `<div class="li-step-toc">
        <span class="li-step-toc-lbl">Stappen</span>${tocPills}
      </div>`;

      html += `<div class="li-flow-group${isHighlight ? ' fg-open fg-highlight' : ' fg-open'}" data-tid="${esc(tid)}">
        <div class="li-flow-hdr" onclick="this.parentElement.classList.toggle('fg-open')">
          <div class="li-flow-hdr-top">
            <span class="li-flow-chevron"></span>
            <span class="li-flow-id">${esc(shortId)}</span>
            <span class="li-flow-lbl">${esc(label)}</span>
            <span class="li-flow-cnt">${cnt} stap${cnt !== 1 ? 'pen' : ''}</span>
          </div>
        </div>
        <div class="li-flow-events">
          ${tocHtml}
          ${events.map((ev, i) => renderFlowEvent(ev, nodeId, i + 1, tid)).join('')}
        </div>
      </div>`;
    });

    flowContent.innerHTML = html;

    // Scroll naar highlighted groep
    if (modalHighlightTid) {
      const el = flowContent.querySelector(`[data-tid="${CSS.escape(modalHighlightTid)}"]`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // ── Hop pills: andere components die dezelfde trace kennen ─────────────
  function buildHopPills(tid, currentNodeId) {
    // Verzamel alle componenten met events voor deze trace
    const hops = [];
    Object.entries(nodeEvents).forEach(([nodeId, traces]) => {
      if (nodeId === currentNodeId) return;
      if (traces[tid] && traces[tid].length > 0) hops.push(nodeId);
    });
    if (hops.length === 0) return '';

    // Volgorde: PEP → AuthZEN → PDP → OPA → portalen → registers
    const order = ['zk','za','ciz','pep','authzen','pdp','opa','adres','auth','br','ir','lr','nginx'];
    hops.sort((a, b) => {
      const ai = order.indexOf(a); const bi = order.indexOf(b);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });

    const pills = hops.map(nodeId => {
      const m = NODE_META[nodeId] || { label: nodeId, color: 'var(--kleur-gedempt)' };
      return `<span class="li-hop-pill"
        style="color:${m.color};border-color:${m.color}60;background:${m.bg || 'var(--kleur-lijn)'};"
        data-hop-node="${nodeId}"
        data-hop-tid="${esc(tid)}"
        onclick="event.stopPropagation();"
        >${esc(m.label)}</span>`;
    }).join('');

    return `<div class="li-flow-hops">
      <span class="li-flow-hops-lbl">ook in:</span>
      ${pills}
    </div>`;
  }

  // ── Render één event als flow-rij ──────────────────────────────────────
  function renderFlowEvent(ev, nodeId, stepNum, tid) {
    const data = ev.data || {};
    const stap = ev.stap || '-';
    const fase = ev.fase || '';
    const dir  = getEventDirection(ev, nodeId);
    const dl   = dirLabel(dir);

    // Tijdstip (indien aanwezig in event)
    const ts = ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 2 }) : '';

    // Card met velden
    const richSections = buildRichSections(data);
    const cardRows = buildCardRows(data);
    const isErr = fase === 'error';

    // fase-label leesbaar
    const isPortaal = (nodeId === 'zk' || nodeId === 'za' || nodeId === 'ciz' || nodeId === 'br' || nodeId === 'ir' || nodeId === 'lr');
    let faseTekst;
    if (isErr) {
      faseTekst = fase;
    } else if (isPortaal) {
      faseTekst = fase === 'response' ? 'Ontvangen verzoek' : fase === 'request' ? 'Verstuurde response' : fase;
    } else {
      faseTekst = fase === 'request' ? 'Verzoek' : fase === 'response' ? 'Response' : fase;
    }

    const arrowHtml = buildFlowArrow(stap, nodeId, dir, dl, ev);
    const stepAnchor = `step-${tid ? tid.slice(0,8) : 'x'}-${stepNum}`;

    // Data-preview: toon 1-2 opvallende velden inline in de summary
    const PREVIEW_KEYS = ['allowed','toegestaan','httpStatus','http_status','foutcode','error_code','rol','register','operatie','eventType','reden'];
    const previewParts = [];
    for (const k of PREVIEW_KEYS) {
      if (data[k] !== undefined && data[k] !== null && data[k] !== '') {
        const v = typeof data[k] === 'boolean'
          ? (data[k] ? '<span style="color:var(--status-gelukt);font-weight:700;display:inline-flex;align-items:center;gap:3px">' + '<span class="li-mi" style="width:10px;height:10px;background:currentColor;mask:url(/img/lucide/check.svg) center/contain no-repeat;-webkit-mask:url(/img/lucide/check.svg) center/contain no-repeat;display:inline-block;vertical-align:text-bottom"></span>' + '</span>' : '<span style="color:var(--status-fout);font-weight:700;display:inline-flex;align-items:center;gap:3px">' + '<span class="li-mi" style="width:10px;height:10px;background:currentColor;mask:url(/img/lucide/x.svg) center/contain no-repeat;-webkit-mask:url(/img/lucide/x.svg) center/contain no-repeat;display:inline-block;vertical-align:text-bottom"></span>' + '</span>')
          : `<span style="color:var(--kleur-gedempt)">${esc(String(data[k]).slice(0,24))}</span>`;
        previewParts.push(`<span style="font-size:9px">${esc(labelFor(k))}: ${v}</span>`);
        if (previewParts.length >= 2) break;
      }
    }
    const previewHtml = previewParts.length
      ? `<span class="li-ev-preview">${previewParts.join('<span style="color:var(--kleur-lijn);margin:0 4px">·</span>')}</span>`
      : '';

    // Fouten altijd open; overige stappen gesloten
    const autoOpen = isErr ? ' open' : '';

    // PIP-badge: events die onderdeel zijn van de OPA-PIP-keten krijgen een
    // compacte lila "PIP" badge vóór het staplabel (ITEM-0056 AC-1/AC-2).
    const pipBadgeHtml = isPipEvent(ev) ? '<span class="li-pip-badge" title="PIP-lookup vanuit OPA">PIP</span>' : '';

    return `<details class="li-flow-ev ${dl.cls}"${autoOpen} id="${stepAnchor}">
      <summary>
        <span class="li-flow-ev-chevron"></span>
        <span class="li-flow-ev-num">${stepNum}</span>
        ${pipBadgeHtml}
        <span class="li-flow-ev-lbl">${esc(stapLabel(stap))}</span>
        ${arrowHtml}
        ${previewHtml}
        ${ts ? `<span class="li-flow-ev-time">${esc(ts)}</span>` : ''}
      </summary>
      <div class="li-flow-ev-body">
        <div class="li-card">
          <div class="li-card-title">${isErr ? '<span style="color:var(--status-fout);display:inline-flex;align-items:center;gap:5px"><span class="li-mi" style="width:12px;height:12px;background:currentColor;mask:url(/img/lucide/triangle-alert.svg) center/contain no-repeat;-webkit-mask:url(/img/lucide/triangle-alert.svg) center/contain no-repeat;display:inline-block;vertical-align:text-bottom"></span>' + esc(faseTekst) + '</span>' : esc(faseTekst)}</div>
          ${cardRows || '<div class="li-kv"><span class="li-v vdim">Geen velden</span></div>'}
        </div>
        ${richSections}
        <details class="li-raw" style="margin-top:4px">
          <summary>Ruwe event data (JSON)</summary>
          <pre>${esc(prettyJsonReadable(ev))}</pre>
        </details>
      </div>
    </details>`;
  }

  // ── helpers voor card + rich sections (ongewijzigd hergebruik) ──────────
  function buildCardRows(data) {
    const RICH_KEYS = new Set(['jwt_payload','headers','request_headers','pdp_response','response_data','response_headers','query','variables','pdp_headers','request_body','opa_input','opa_result','opa_response','response_body','access_token','authzen_request','authzen_response','authzen_input','authzen_output','iwlz_input','iwlz_output','iwlz_equivalent']);
    let rows = '';
    Object.entries(data).forEach(([k, v]) => {
      if (RICH_KEYS.has(k)) return;
      rows += `<div class="li-kv">
        <span class="li-k">${esc(labelFor(k))}</span>
        ${formatVal(k, v)}
      </div>`;
    });
    return rows;
  }

  function buildRichSections(data) {
    let s = '';
    if (data.headers)          s += richDetail('Request headers', data.headers, true);
    if (data.request_headers)  s += richDetail('Request headers', data.request_headers, false);
    if (data.request_body)     s += richDetailPretty('Request body (volledig)', data.request_body, false);
    if (data.jwt_payload)      s += richDetail('JWT payload (decoded)', data.jwt_payload, false);
    if (data.access_token)     s += richDetailRaw('Access token (raw JWT)', data.access_token);
    if (data.query)            s += richDetailStr('GraphQL query', data.query);
    if (data.variables && Object.keys(data.variables).length > 0) s += richDetail('Variables', data.variables, false);
    if (data.opa_input)        s += richDetail('OPA input', data.opa_input, false);
    if (data.opa_result)       s += richDetail('OPA resultaat', data.opa_result, false);
    if (data.opa_response)     s += richDetail('OPA response (ruwe HTTP body)', data.opa_response, false);
    if (data.pdp_headers)      s += richDetail('PDP request headers', data.pdp_headers, false);
    if (data.pdp_response)     s += richDetail('PDP response (volledig)', data.pdp_response, false);
    if (data.response_headers) s += richDetail('Response headers van register', data.response_headers, false);
    if (data.response_data)    s += richDetail('GraphQL response (volledig)', data.response_data, false);
    if (data.response_body)    s += richDetail('Response body (terug naar aanroeper)', data.response_body, false);
    if (data.authzen_request)  s += richDetail('AuthZEN request (subject/resource/action/context)', data.authzen_request, true);
    if (data.authzen_response) s += richDetail('AuthZEN response (decision/context)', data.authzen_response, true);
    if (data.authzen_input)    s += richDetail('AuthZEN input (van PDP ontvangen)', data.authzen_input, true);
    if (data.authzen_output)   s += richDetail('AuthZEN output (naar PDP verstuurd)', data.authzen_output, true);
    if (data.iwlz_input)       s += richDetail('iWlz input (origineel PEP formaat)', data.iwlz_input, false);
    if (data.iwlz_output)      s += richDetail('iWlz output (vertaald naar/van AuthZEN)', data.iwlz_output, false);
    if (data.iwlz_equivalent)  s += richDetail('iWlz equivalent (vergelijking)', data.iwlz_equivalent, false);
    return s;
  }

  function richDetail(label, obj, open) {
    return `<details class="li-raw"${open ? ' open' : ''}>
      <summary>${esc(label)}</summary>
      <pre>${esc(prettyJson(obj))}</pre>
    </details>`;
  }
  function richDetailPretty(label, obj, open) {
    return `<details class="li-raw"${open ? ' open' : ''}>
      <summary>${esc(label)}</summary>
      <pre>${esc(prettyJsonReadable(obj))}</pre>
    </details>`;
  }
  function richDetailRaw(label, str) {
    return `<details class="li-raw">
      <summary>${esc(label)}</summary>
      <pre style="word-break:break-all;white-space:pre-wrap">${esc(str)}</pre>
    </details>`;
  }
  function richDetailStr(label, str) {
    return `<details class="li-raw">
      <summary>${esc(label)}</summary>
      <pre>${esc(str)}</pre>
    </details>`;
  }

  // ── Modal navigatie ────────────────────────────────────────────────────
  mClose.addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  // ── Hop pill delegatie: click op pill → spring naar dat component ──────
  document.getElementById('li-flow-content').addEventListener('click', e => {
    const pill = e.target.closest('[data-hop-node]');
    if (!pill) return;
    const targetNode = pill.dataset.hopNode;
    const hopTid     = pill.dataset.hopTid;
    closeModal();
    // Kort timeout zodat huidige modal dicht is vóór de nieuwe opent
    setTimeout(() => openModalForNode(targetNode, hopTid), 60);
  });

  function closeModal() {
    overlay.classList.remove('open');
    modalNode         = null;
    modalHighlightTid = null;
  }

  // ── Hint fade op eerste klik ───────────────────────────────────────────
  document.querySelectorAll('.li-node').forEach(n => {
    n.addEventListener('click', () => { if (hint) hint.style.opacity = '0'; });
  });

  // ── Init ──────────────────────────────────────────────────────────────
  // Synchroniseer SVG-edge stroke-attributen op opgeloste hex-waarden
  // (voor Playwright-tests die getAttribute('stroke') lezen).
  syncEdgeStrokeAttributes();
  // Klaar: gebruiker kan mode kiezen
  setBadge('idle', 'Kies modus');
}
