package iwlz.rules.ntfbr0001

import data.iwlz.helpers

# NTFBR0001: Zorgkantoor (bronhouder BR) mag zendNotificatie versturen voor BR-events.
# Bron: opa/policies/notificaties.rego (pre-versie-B), omgezet naar versie-B-spec.
# Spec-bron event-types: iwlz-specs/bemiddelingsregister-1/graphql/notificaties/ (13 files).
# Zeven _ZORGAANBIEDER-events (ontvanger AGB) + zes _ZORGKANTOOR-events (ontvanger UZOVI).

# Ontvanger-type per event-type. AGB voor naar-ZA-events, UZOVI voor naar-ZK-events.
_br_event_ontvanger_type := {
	"NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER": "AGB",
	"GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER": "AGB",
	"VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER": "AGB",
	"NIEUWE_REGIEHOUDER_ZORGAANBIEDER": "AGB",
	"GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER": "AGB",
	"VERWIJDERDE_REGIEHOUDER_ZORGAANBIEDER": "AGB",
	"INFORMATIEVE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER": "AGB",
	"NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR": "UZOVI",
	"GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR": "UZOVI",
	"VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR": "UZOVI",
	"NIEUWE_OVERDRACHT_ZORGKANTOOR": "UZOVI",
	"GEWIJZIGDE_OVERDRACHT_ZORGKANTOOR": "UZOVI",
	"VERWIJDERDE_OVERDRACHT_ZORGKANTOOR": "UZOVI",
}

spec := {
	"rule_id": "NTFBR0001",
	"register": "BR",
	"role": "ZORGKANTOOR",
	"required_filter_keys": [
		"vars.afzenderIDType",
		"vars.afzenderID",
		"vars.ontvangerIDType",
		"vars.ontvangerID",
		"vars.eventType",
	],
	"filter_match": [
		{"arg": "vars.afzenderID", "claim": "uzovi"},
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
	not _br_event_ontvanger_type[event_type]
	result := helpers.deny_reason("INVALID_EVENT", spec, sprintf("eventType %v niet toegestaan voor BR", [event_type]))
} else := result if {
	event_type := input.action.resolvedArguments["vars.eventType"]
	verwacht := _br_event_ontvanger_type[event_type]
	ontvanger_type := input.action.resolvedArguments["vars.ontvangerIDType"]
	ontvanger_type != verwacht
	result := helpers.deny_reason("INVALID_ONTVANGER_TYPE", spec, sprintf("ontvangerIDType %v != verwacht %v voor event %v", [ontvanger_type, verwacht, event_type]))
} else := {"decision": true}
