package iwlz.rules.bra0013

import data.iwlz.helpers

# BRA0013: Nieuw verantwoordelijk ZK mag contactgegevens, contactpersonen en
# regiehouders van overgedragen client raadplegen. Bron: bra0013.html, QBR-0008-ZKn,
# UCBR-0008-toegangscontrole.
# Top-level where in QBR-0008-ZKn: overdrachtID + verantwoordelijkZorgkantoor +
# overdrachtDatum. overdrachtDatumMinus1Dag is GraphQL-variabele die in geneste
# einddatum-filters wordt gebruikt — niet een top-level where-key.

spec := {
  "rule_id": "BRA0013",
  "register": "BR",
  "role": "ZORGKANTOOR",
  "required_filter_keys": [
    "where.overdrachtID.eq",
    "where.verantwoordelijkZorgkantoor.eq",
    "where.overdrachtDatum.eq",
  ],
  "filter_match": [
    {"arg": "where.verantwoordelijkZorgkantoor.eq", "claim": "uzovi"},
  ],
  "required_nested_paths": [
    "where.bemiddeling.client.contactpersoon",
    "where.bemiddeling.client.contactgegevens",
    "where.bemiddeling.client.contactpersoon.contactgegevens",
    "where.bemiddeling.regiehouder",
  ],
  "pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
