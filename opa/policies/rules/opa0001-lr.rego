package iwlz.rules.opa0001_lr

import data.iwlz.helpers

# OPA0001-LR: PDP-service mag PIP-vragen stellen aan LR voor versie-B-evaluatie.
# Sandbox-extensie (B4-A patroon, geen iWlz-spec-conforme rol).
# Bron: ITEM-0043 sectie 2 keuze 4 (B4-A OPA-eigen-rol, geen guard).

spec := {
	"rule_id": "OPA0001-LR",
	"register": "LR",
	"role": "PDP_SERVICE",
	"required_filter_keys": [],
	"filter_match": [],
	"required_nested_paths": [],
	"pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
