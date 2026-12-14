// ═══════════════════════════════════════════════════════════════════
// snel-token.js — lean-eigen pagina: actor + actie kiezen, token kopiëren
// ───────────────────────────────────────────────────────────────────
// Gebruikt uitsluitend de bestaande BFF-route POST /api/token/genereer
// (server.js r92–196). Geen eigen token- of auth-mechaniek.
//
// De pure recept-logica (mapping actor+actie → request-body) is via
// CommonJS-check ook op node draaibaar, zodat snel-token-recepten.test.js
// dezelfde tabel kan verifiëren.
// ═══════════════════════════════════════════════════════════════════

// Twee sets testdata: de casuïstiek (zorgkantoor 5508, o.a. Dennenrust
// 09090001 in casus 01A) en de basiscliënten (zorgkantoor 5515,
// zorgaanbieder 12345678).
const ACTOR_ID = {
  'ciz':          'CIZ',
  'zk-5508':      '5508',
  'za-09090001':  '09090001',
  'zk-5515':      '5515',
  'za-12345678':  '12345678',
};

// Per actor: actie-opties. Elk item beschrijft label + de drie velden die
// /api/token/genereer verwacht (doelOrganisatieId, functionaliteit,
// afzenderOrganisatieId).
const RECEPTEN = {
  'ciz': [
    { v: 'br-raadpl',  l: 'BR raadplegen (naar Zorgkantoor 5515)',
      doel: '5515',     func: 'REGISTER'    },
    { v: 'notif-zk',   l: 'Notificatie naar Zorgkantoor 5515',
      doel: '5515',     func: 'NOTIFICATIE' },
    { v: 'notif-za',   l: 'Notificatie naar Zorgaanbieder 12345678',
      doel: '12345678', func: 'NOTIFICATIE' },
  ],
  'zk-5508': [
    { v: 'ir-raadpl',  l: 'IR raadplegen (naar CIZ)',
      doel: 'CIZ',      func: 'REGISTER'    },
    { v: 'lr-raadpl',  l: 'LR raadplegen (naar Zorgaanbieder 09090001)',
      doel: '09090001', func: 'REGISTER'    },
    { v: 'notif-za',   l: 'Notificatie naar Zorgaanbieder 09090001',
      doel: '09090001', func: 'NOTIFICATIE' },
  ],
  'za-09090001': [
    { v: 'br-raadpl',  l: 'BR raadplegen (naar Zorgkantoor 5508)',
      doel: '5508',     func: 'REGISTER'    },
    { v: 'ir-raadpl',  l: 'IR raadplegen (naar CIZ)',
      doel: 'CIZ',      func: 'REGISTER'    },
    { v: 'notif-zk',   l: 'Notificatie naar Zorgkantoor 5508',
      doel: '5508',     func: 'NOTIFICATIE' },
  ],
  'zk-5515': [
    { v: 'ir-raadpl',  l: 'IR raadplegen (naar CIZ)',
      doel: 'CIZ',      func: 'REGISTER'    },
    { v: 'lr-raadpl',  l: 'LR raadplegen (naar Zorgaanbieder 12345678)',
      doel: '12345678', func: 'REGISTER'    },
    { v: 'notif-za',   l: 'Notificatie naar Zorgaanbieder 12345678',
      doel: '12345678', func: 'NOTIFICATIE' },
  ],
  'za-12345678': [
    { v: 'br-raadpl',  l: 'BR raadplegen (naar Zorgkantoor 5515)',
      doel: '5515',     func: 'REGISTER'    },
    { v: 'ir-raadpl',  l: 'IR raadplegen (naar CIZ)',
      doel: 'CIZ',      func: 'REGISTER'    },
    { v: 'notif-zk',   l: 'Notificatie naar Zorgkantoor 5515',
      doel: '5515',     func: 'NOTIFICATIE' },
  ],
};

// Geldigheid van een token van deze pagina: een uur, het maximum dat de
// auth-server toestaat (RFC0014 §4.1). De standaard-TTL van de sandbox is
// enkele seconden; daarmee is een gekopieerd token al verlopen voordat de
// gebruiker het in curl of eigen software heeft geplakt.
const SNEL_TOKEN_TTL = 3600;

// Bouwt de request-body voor /api/token/genereer op basis van actor + actie.
// Retourneert null als de combinatie niet bestaat.
function bouwSnelTokenRequest(actor, actieValue) {
  const opties = RECEPTEN[actor];
  if (!opties) return null;
  const gekozen = opties.find(o => o.v === actieValue);
  if (!gekozen) return null;
  const afzender = ACTOR_ID[actor];
  if (!afzender) return null;
  return {
    doelOrganisatieId:     gekozen.doel,
    functionaliteit:       gekozen.func,
    afzenderOrganisatieId: afzender,
    expires_in:            SNEL_TOKEN_TTL,
  };
}

// ── Browser-init: gekoppeld aan de pagina snel-token ────────────────
// Naam MOET init_snel_token zijn — app.js r166 doet
// window[`init_${pageName.replace(/-/g, '_')}`].
function init_snel_token() {
  const actorSel  = document.getElementById('st-actor');
  const actieSel  = document.getElementById('st-actie');
  const haalKnop  = document.getElementById('st-haal');
  const kopieerKn = document.getElementById('st-kopieer');
  const resultaat = document.getElementById('st-resultaat');
  const foutBlok  = document.getElementById('st-fout');
  const foutTx    = document.getElementById('st-fout-tekst');
  const tokenEl   = document.getElementById('st-token');
  const metaEl    = document.getElementById('st-meta');

  if (!actorSel || !actieSel || !haalKnop) return;

  function vulActies() {
    const opts = RECEPTEN[actorSel.value] || [];
    actieSel.innerHTML = opts
      .map(o => `<option value="${o.v}">${o.l}</option>`)
      .join('');
  }

  actorSel.addEventListener('change', vulActies);
  vulActies();

  function toonFout(msg) {
    if (foutTx)   foutTx.textContent = msg;
    if (foutBlok) foutBlok.style.display = '';
    if (resultaat) resultaat.style.display = 'none';
  }

  haalKnop.addEventListener('click', async () => {
    if (foutBlok) foutBlok.style.display = 'none';

    const body = bouwSnelTokenRequest(actorSel.value, actieSel.value);
    if (!body) {
      toonFout('Ongeldige combinatie van actor en actie.');
      return;
    }

    haalKnop.disabled = true;
    const oudLabel = haalKnop.textContent;
    haalKnop.textContent = 'Bezig…';

    try {
      const r = await fetch('/api/token/genereer', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(body),
      });
      const j = await r.json();
      if (!r.ok || j.error) {
        throw new Error(j.error || j.detail || `HTTP ${r.status}`);
      }

      const token = j.access_token || j.token || j.nidToken;
      if (!token) throw new Error('Auth-server gaf geen token terug.');

      // Consistent met Token Inspector: zet App.activeToken zodat andere
      // lean-tools (bv. GQL Playground) dit token kunnen overnemen.
      if (typeof App !== 'undefined') {
        App.activeToken = token;
        App.activeRol   = body.functionaliteit;
        App.activeId    = body.doelOrganisatieId;
      }

      tokenEl.textContent = token;

      // Toon de leesbare scope-string uit de _meta-envelope (het JWT-veld
      // heet `scopes` — meervoud/array — en is niet direct leesbaar).
      if (j._meta) {
        metaEl.innerHTML = `
          <span class="text-muted">Scope</span>
          &nbsp;<code class="text-mono">${j._meta.scope || ''}</code>
          &nbsp;·&nbsp;
          <span class="text-muted">Sub</span>
          &nbsp;<code class="text-mono">${j._meta.sub || ''}</code>`;
      } else {
        metaEl.innerHTML = '';
      }

      resultaat.style.display = '';
    } catch (err) {
      toonFout(`Token ophalen mislukt: ${err.message}`);
    } finally {
      haalKnop.disabled = false;
      haalKnop.textContent = oudLabel;
    }
  });

  if (kopieerKn) {
    kopieerKn.addEventListener('click', () => {
      const t = tokenEl.textContent.trim();
      if (!t) return;
      if (typeof window.kopieer === 'function') {
        window.kopieer(t, kopieerKn);
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(t);
      }
    });
  }
}

// Export voor node-tests (browser negeert dit).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RECEPTEN, ACTOR_ID, bouwSnelTokenRequest };
}
