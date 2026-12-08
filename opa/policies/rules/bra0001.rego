package iwlz.rules.bra0001

import data.iwlz.helpers

# BRA0001: Zorgaanbieder mag eigen toewijzing raadplegen.
# Bron: iwlz-specs/informatiemodel/bemiddelingsregister-1/regels/autorisatieregel/bra0001.html
# Voorwaarde: zorgaanbieder is als `instelling` in de Bemiddelingsspecificatie
# opgenomen. Geen periode-overlap-check; geldt zolang bemspec beschikbaar is.

spec := {
  "rule_id": "BRA0001",
  "register": "BR",
  "role": "ZORGAANBIEDER",
  "required_filter_keys": [
    "where.bemiddelingspecificatieID.eq",
    "where.instelling.eq",
  ],
  "filter_match": [
    {"arg": "where.instelling.eq", "claim": "agb"},
  ],
  "required_nested_paths": [],
  "pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
