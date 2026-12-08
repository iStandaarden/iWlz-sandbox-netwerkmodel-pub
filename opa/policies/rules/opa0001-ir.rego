package iwlz.rules.opa0001_ir

import data.iwlz.helpers

# OPA0001-IR: PDP-service mag PIP-vragen stellen aan IR voor versie-B-evaluatie.
# Sandbox-extensie (B4-A patroon, geen iWlz-spec-conforme rol).
# Bron: ITEM-0043 sectie 2 keuze 4 (B4-A OPA-eigen-rol, geen guard).

spec := {
	"rule_id": "OPA0001-IR",
	"register": "IR",
	"role": "PDP_SERVICE",
	"required_filter_keys": [],
	"filter_match": [],
	"required_nested_paths": [],
	"pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
