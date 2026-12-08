package iwlz.rules.ntfir0001

import data.iwlz.helpers

# NTFIR0001: CIZ (bronhouder IR) mag zendNotificatie versturen voor IR-events.
# Bron: opa/policies/notificaties.rego (pre-versie-B), omgezet naar versie-B-spec.
# Spec-bron event-types: iwlz-specs/indicatieregister-2/graphql/notificaties/ (2 files).
# Beide events hebben ontvanger UZOVI (zorgkantoor).

_ir_event_ontvanger_type := {
	"NIEUWE_INDICATIE_ZORGKANTOOR": "UZOVI",
	"VERVALLEN_INDICATIE_ZORGKANTOOR": "UZOVI",
}

spec := {
	"rule_id": "NTFIR0001",
	"register": "IR",
	"role": "CIZ",
	"required_filter_keys": [
		"vars.afzenderIDType",
		"vars.afzenderID",
		"vars.ontvangerIDType",
		"vars.ontvangerID",
		"vars.eventType",
	],
	"filter_match": [
		{"arg": "vars.afzenderID", "claim": "kvk"},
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
	not _ir_event_ontvanger_type[event_type]
	result := helpers.deny_reason("INVALID_EVENT", spec, sprintf("eventType %v niet toegestaan voor IR", [event_type]))
} else := result if {
	event_type := input.action.resolvedArguments["vars.eventType"]
	verwacht := _ir_event_ontvanger_type[event_type]
	ontvanger_type := input.action.resolvedArguments["vars.ontvangerIDType"]
	ontvanger_type != verwacht
	result := helpers.deny_reason("INVALID_ONTVANGER_TYPE", spec, sprintf("ontvangerIDType %v != verwacht %v voor event %v", [ontvanger_type, verwacht, event_type]))
} else := {"decision": true}
