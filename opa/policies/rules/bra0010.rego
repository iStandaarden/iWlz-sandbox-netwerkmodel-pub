package iwlz.rules.bra0010

import data.iwlz.helpers

# BRA0010: Nieuw verantwoordelijk ZK mag dossieroverdracht raadplegen.
# Bron: bra0010.html. Voorwaarde: ZK als verantwoordelijkZorgkantoor in Overdracht.

spec := {
  "rule_id": "BRA0010",
  "register": "BR",
  "role": "ZORGKANTOOR",
  "required_filter_keys": [
    "where.overdrachtID.eq",
    "where.verantwoordelijkZorgkantoor.eq",
  ],
  "filter_match": [
    {"arg": "where.verantwoordelijkZorgkantoor.eq", "claim": "uzovi"},
  ],
  "required_nested_paths": [],
  "pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
