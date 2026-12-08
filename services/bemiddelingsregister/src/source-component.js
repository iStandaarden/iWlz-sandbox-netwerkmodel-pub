'use strict';
/**
 * source-component.js — Leest X-Source-Component-header uit een request.
 *
 * Sandbox-extensie die ontvangers in staat stelt de afzender van een call te
 * herkennen wanneer deze niet uit een Express-portaal komt (bv. OPA's
 * helpers.rego-PIP-keten). Wordt opgenomen in inspector-event-payloads
 * (data.sourceComponent) zodat de Live Inspector visuele edges naar de
 * afzender (bv. OPA) kan tonen.
 *
 * Returns undefined wanneer de header ontbreekt — caller laat het veld dan
 * weg uit het inspector-event.
 *
 * Patroon gekopieerd uit services/adresboek/src/source-component.js
 * (ITEM-0053 → ITEM-0058: per-service kopiëren conform refinement).
 */
function extractSourceComponent(req) {
  if (!req || !req.headers) return undefined;
  const raw = req.headers['x-source-component'];
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed === '' ? undefined : trimmed;
}

module.exports = { extractSourceComponent };
