package iwlz.rules.ntflr0001

import data.iwlz.helpers

# NTFLR0001: Zorgaanbieder (bronhouder LR) mag zendNotificatie versturen voor LR-events.
# Bron: opa/policies/notificaties.rego (pre-versie-B), omgezet naar versie-B-spec.
# Spec-bron event-types: iwlz-specs/leveringsregister-1/graphql/notificaties/ (14 files).
# Eén _AANBIEDER-event (ontvanger AGB) + dertien _ZORGKANTOOR-events (ontvanger UZOVI).

_lr_event_ontvanger_type := {
	"NIEUW_VERZOEKAANBIEDER_AANBIEDER": "AGB",
	"NIEUW_VERZOEK_ZORGKANTOOR": "UZOVI",
	"NIEUWE_LEVERINGPERIODE_ZORGKANTOOR": "UZOVI",
	"GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR": "UZOVI",
	"VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR": "UZOVI",
	"NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR": "UZOVI",
	"GEWIJZIGDE_BEHANDELINGPERIODE_ZORGKANTOOR": "UZOVI",
	"VERWIJDERDE_BEHANDELINGPERIODE_ZORGKANTOOR": "UZOVI",
	"NIEUWE_UITSTELPERIODE_ZORGKANTOOR": "UZOVI",
	"GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR": "UZOVI",
	"VERWIJDERDE_UITSTELPERIODE_ZORGKANTOOR": "UZOVI",
	"NIEUW_AFSTEL_ZORGKANTOOR": "UZOVI",
	"GEWIJZIGD_AFSTEL_ZORGKANTOOR": "UZOVI",
	"VERWIJDERD_AFSTEL_ZORGKANTOOR": "UZOVI",
}

spec := {
	"rule_id": "NTFLR0001",
	"register": "LR",
	"role": "ZORGAANBIEDER",
	"required_filter_keys": [
		"vars.afzenderIDType",
		"vars.afzenderID",
		"vars.ontvangerIDType",
		"vars.ontvangerID",
		"vars.eventType",
	],
	"filter_match": [
		{"arg": "vars.afzenderID", "claim": "agb"},
	],
	"required_nested_paths": [],
	"pip": null,
}

# decision: rol-check + filter-keys + afzender-claim-match via helpers.evaluate_rule,
# daarna event-type-whitelist en ontvanger-type-check.
decision(ev) := result if {
	base := helpers.evaluate_rule(spec, ev)
	base.decision == false
	result := base
} else := result if {
	event_type := input.action.resolvedArguments["vars.eventType"]
	not _lr_event_ontvanger_type[event_type]
	result := helpers.deny_reason("INVALID_EVENT", spec, sprintf("eventType %v niet toegestaan voor LR", [event_type]))
} else := result if {
	event_type := input.action.resolvedArguments["vars.eventType"]
	verwacht := _lr_event_ontvanger_type[event_type]
	ontvanger_type := input.action.resolvedArguments["vars.ontvangerIDType"]
	ontvanger_type != verwacht
	result := helpers.deny_reason("INVALID_ONTVANGER_TYPE", spec, sprintf("ontvangerIDType %v != verwacht %v voor event %v", [ontvanger_type, verwacht, event_type]))
} else := {"decision": true}
