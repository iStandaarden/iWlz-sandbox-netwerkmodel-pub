package iwlz.rules.bra0006

import data.iwlz.helpers

# BRA0006: Uitvoerend zorgkantoor mag eigen toewijzing raadplegen.
# Bron: bra0006.html. Voorwaarde: ZK is als `uitvoerendZorgkantoor` opgenomen.

spec := {
  "rule_id": "BRA0006",
  "register": "BR",
  "role": "ZORGKANTOOR",
  "required_filter_keys": [
    "where.bemiddelingspecificatieID.eq",
    "where.uitvoerendZorgkantoor.eq",
  ],
  "filter_match": [
    {"arg": "where.uitvoerendZorgkantoor.eq", "claim": "uzovi"},
  ],
  "required_nested_paths": [],
  "pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
