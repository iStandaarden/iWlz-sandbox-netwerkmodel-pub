package iwlz.rules.bra0009

import data.iwlz.helpers

# BRA0009: Uitvoerend ZK mag Regiehouders raadplegen. Bron: bra0009.html.

spec := {
  "rule_id": "BRA0009",
  "register": "BR",
  "role": "ZORGKANTOOR",
  # toewijzingEinddatum geen required_filter_key: zie BRA0007 (literal null pad).
  "required_filter_keys": [
    "where.bemiddelingspecificatieID.eq",
    "where.uitvoerendZorgkantoor.eq",
    "where.toewijzingIngangsdatum.eq",
    "where.vaststellingMoment.eq",
  ],
  "filter_match": [
    {"arg": "where.uitvoerendZorgkantoor.eq", "claim": "uzovi"},
  ],
  "required_nested_paths": [
    "where.bemiddeling.regiehouder",
  ],
  "access_validity": {
    "lower_bound": null,
    "upper_bound": {"source": "where.toewijzingEinddatum.eq", "offset": "31mei_volgend_jaar"},
  },
  "pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
