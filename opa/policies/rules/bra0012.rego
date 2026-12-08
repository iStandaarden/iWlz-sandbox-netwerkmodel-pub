package iwlz.rules.bra0012

import data.iwlz.helpers

# BRA0012: Zorgaanbieder mag eigen regierol raadplegen. Bron: bra0012.html.
# Voorwaarde: ZA als `instelling` in Regiehouder.

spec := {
  "rule_id": "BRA0012",
  "register": "BR",
  "role": "ZORGAANBIEDER",
  "required_filter_keys": [
    "where.regiehouderID.eq",
    "where.instelling.eq",
  ],
  "filter_match": [
    {"arg": "where.instelling.eq", "claim": "agb"},
  ],
  "required_nested_paths": [],
  "pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
