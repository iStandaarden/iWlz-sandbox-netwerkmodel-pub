package iwlz.rules.bra0011

import data.iwlz.helpers

# BRA0011: CIZ mag Bemiddeling raadplegen om verantwoordelijke ZKs te
# notificeren. Bron: bra0011.html. Geen subject-claim-filter; alleen rol-check.

spec := {
  "rule_id": "BRA0011",
  "register": "BR",
  "role": "CIZ",
  "required_filter_keys": [
    "where.wlzIndicatieID.eq",
  ],
  "filter_match": [],
  "required_nested_paths": [],
  "pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
