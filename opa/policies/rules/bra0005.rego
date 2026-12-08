package iwlz.rules.bra0005

import data.iwlz.helpers

# BRA0005: Zorgaanbieder mag regierol van andere zorgaanbieders raadplegen.
# Bron: bra0005.html. Voorwaarden:
# - Eigen instelling in eigen Bemiddelingspecificatie (top-level)
# - Regiehouders bij dezelfde Bemiddeling met periode-overlap → geneste where
#   onder `bemiddeling.regiehouder` vereist.

spec := {
  "rule_id": "BRA0005",
  "register": "BR",
  "role": "ZORGAANBIEDER",
  # toewijzingEinddatum geen required_filter_key: zie BRA0002 (literal null pad).
  "required_filter_keys": [
    "where.bemiddelingspecificatieID.eq",
    "where.instelling.eq",
    "where.toewijzingIngangsdatum.eq",
    "where.vaststellingMoment.eq",
  ],
  "filter_match": [
    {"arg": "where.instelling.eq", "claim": "agb"},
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
