// routes/notificaties.js — Notificatie-ontvanger ZA portaal
//
// Twee ingangen:
//   POST /api/notificaties   (GraphQL body, via PEP)
//     Implementeert netwerkpunt.graphql: zendNotificatie mutation
//     Ontvanger: BR of IR, via PEP → 'claims' header aanwezig (proxy.js §4)
//     Response: { data: { zendNotificatie: { notificatieID: "..." } } }
//
//   Interne routes (portal UI):
//     GET    /api/notificaties
//     PUT    /api/notificaties/:id/verwerkt
//     PUT    /api/notificaties/:id/in-behandeling
//     PUT    /api/notificaties/:id/retry

const express = require('express');
const router  = express.Router();
const db      = require('../db/queries');
const logger  = require('../logger');
const { emitInspector } = require('../inspector');

// Bepaal het bron-register op basis van eventType.
// afzenderIDType is geen betrouwbare proxy: BR-notificaties komen van ZK (UZOVI),
// LR-notificaties komen van een ZA-bronhouder (AGB), IR-notificaties vanuit
// het Indicatieregister. eventType is wél eenduidig per spec.
//   BR-events: BEMIDDELINGSPECIFICATIE_*, REGIEHOUDER_*
//     (iwlz-specs/bemiddelingsregister-1/graphql/notificaties/README.md)
//   LR-events: VERZOEK_*, VERZOEKAANBIEDER_*, LEVERINGPERIODE_*,
//     BEHANDELINGPERIODE_*, UITSTELPERIODE_*, AFSTEL_*
//     (iwlz-specs/leveringsregister-1/graphql/notificaties/)
function bepaalRegister(eventType) {
  const e = String(eventType || '').toUpperCase();
  if (/BEMIDDELINGSPECIFICATIE|REGIEHOUDER/.test(e)) return 'BEMIDDELINGSREGISTER';
  if (/VERZOEK|LEVERINGPERIODE|BEHANDELINGPERIODE|UITSTELPERIODE|AFSTEL/.test(e)) return 'LEVERINGSREGISTER';
  return 'INDICATIEREGISTER';
}

// ============================================================
// POST /api/notificaties
// Ontvangt GraphQL mutation zendNotificatie (van PEP)
// of directe REST call (intern, backwards compat)
// ============================================================
router.post('/', async (req, res) => {
  // GraphQL mutation body: { query, variables }
  if (req.body?.query && req.body.query.includes('zendNotificatie')) {
    return handleGraphQLNotificatie(req, res);
  }
  // Legacy REST path (interne tooling / tests zonder PEP)
  return handleRestNotificatie(req, res);
});

// ============================================================
// GraphQL handler — conform netwerkpunt.graphql
// Verwacht X-Claims header (gezet door PEP na succesvolle autorisatie)
// ============================================================
async function handleGraphQLNotificatie(req, res) {
  // PEP stuurt de 'claims' header (lowercase) conform proxy.js / RFC0014 §4.2.
  // Express normaliseert alle inkomende headers naar lowercase.
  const claims = req.headers['claims'];
  if (!claims) {
    logger.warn('ZA notificatie geweigerd: claims header ontbreekt (niet via PEP?)');
    return res.status(401).json({
      errors: [{ message: 'Ongeautoriseerd — request moet via PEP verlopen', extensions: { code: 'UNAUTHORIZED' } }],
    });
  }

  // Extraheer notificatieInput uit GraphQL variables
  // Spec §3.6.2 (afsprakenstelsel): variables zijn flat — geen $input wrapper.
  // BR stuurt: variables: { timestamp, afzenderIDType, afzenderID, ... }
  // Zie netwerkpunt.graphql: zendNotificatie(notificatieInput: NotificatieInput!)
  const vars = req.body?.variables;
  if (!vars || !vars.eventType) {
    return res.status(400).json({
      errors: [{ message: 'variables ontbreken of eventType ontbreekt in GraphQL body', extensions: { code: 'BAD_REQUEST' } }],
    });
  }

  const {
    eventType, afzenderID, afzenderIDType,
    ontvangerID, ontvangerIDType, subjectList, timestamp,
  } = vars;
  const notificatieInput = vars; // voor opslag in payload

  if (!eventType || !subjectList?.length) {
    return res.status(400).json({
      errors: [{ message: 'eventType en subjectList zijn verplicht', extensions: { code: 'BAD_REQUEST' } }],
    });
  }

  try {
    // Extraheer referentieId uit subjectList (eerste recordID)
    const referentieId = subjectList[0]?.recordID?.split('/')[1]
      || '00000000-0000-0000-0000-000000000000';

    // RFC0008: ontvangerIDType="AGB", ontvangerID="{agbCode}"
    const agbCode = (ontvangerIDType === 'AGB' && ontvangerID && /^\d{8}$/.test(ontvangerID))
      ? ontvangerID
      : null;

    const notificatieID = await db.slaNotificatieOp({
      eventType,
      register:    bepaalRegister(eventType),
      referentieId,
      payload:     notificatieInput,
      agbCode,
    });

    logger.info('Notificatie ontvangen via PEP', {
      eventType, afzenderID, ontvangerID, notificatieID,
    });

    // Inspector: ZA ontvangt notificatie van BR via PEP (fase=response want ZA is ontvanger)
    emitInspector({
      traceId:   req.trace?.traceId,
      component: 'za',
      fase:      'response',
      type:      'notificatie_br',
      stap:      'notificatie_ontvangen',
      data: {
        notificatieID,
        eventType,
        afzenderID,
        afzenderIDType,
        ontvangerID,
        ontvangerIDType,
        referentieId,
        request_headers: req.headers,
        request_body:    req.body,
      },
    });

    // Inspector: ZA stuurt bevestiging terug naar PEP (fase=request want ZA stuurt uit)
    emitInspector({
      traceId:   req.trace?.traceId,
      component: 'za',
      fase:      'request',
      type:      'notificatie_br',
      stap:      'notificatie_bevestigd',
      data: {
        notificatieID,
        eventType,
        httpStatus: 200,
        response_body: { data: { zendNotificatie: { notificatieID } } },
      },
    });

    // Conform netwerkpunt.graphql: { data: { zendNotificatie: { notificatieID } } }
    return res.status(200).json({
      data: {
        zendNotificatie: { notificatieID },
      },
    });
  } catch (err) {
    logger.error('Fout bij opslaan notificatie', { error: err.message });
    return res.status(500).json({
      errors: [{ message: err.message, extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
    });
  }
}

// ============================================================
// Legacy REST handler (interne tooling / tests)
// ============================================================
async function handleRestNotificatie(req, res) {
  const secret = req.headers['x-iwlz-secret'] || req.headers['x-notification-secret'];
  const NOTIFICATION_SECRET = process.env.NOTIFICATION_SECRET || 'notif_secret';
  if (secret !== NOTIFICATION_SECRET) {
    logger.warn('REST notificatie geweigerd: ongeldig secret');
    return res.status(401).json({ error: 'Ongeldig notificatie-secret' });
  }

  const { eventType, register, data: payload } = req.body;
  if (!eventType || !register || !payload) {
    return res.status(400).json({ error: 'eventType, register en data zijn verplicht' });
  }

  try {
    const referentieId = payload.bemiddelingspecificatieId
                      || payload.bemiddelingId
                      || payload.wlzIndicatieId
                      || '00000000-0000-0000-0000-000000000000';
    // Legacy formaat: agb kan in payload.instelling of payload.ontvangerID zitten
    const agbRaw = payload.ontvangerID || payload.instelling || null;
    const agbCode = agbRaw && /^\d{8}$/.test(agbRaw) ? agbRaw : null;
    const notificatieId = await db.slaNotificatieOp({ eventType, register, referentieId, payload, agbCode });
    logger.info('REST notificatie ontvangen', { eventType, register, notificatieId });
    res.status(200).json({ success: true, notificatieId });
  } catch (err) {
    logger.error('Fout bij opslaan notificatie', { error: err.message });
    res.status(500).json({ error: err.message });
  }
}

// ============================================================
// Interne portal routes
// ============================================================
router.get('/', async (req, res) => {
  try {
    const agbCode = req.headers['x-agb-code'] || null;
    const rows = await db.getNotificaties({ agbCode, limit: 200 });
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/verwerkt', async (req, res) => {
  try {
    await db.markeerVerwerkt(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/in-behandeling', async (req, res) => {
  try {
    await db.markeerInBehandeling(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/retry', async (req, res) => {
  try {
    await db.resetNotificatie(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
