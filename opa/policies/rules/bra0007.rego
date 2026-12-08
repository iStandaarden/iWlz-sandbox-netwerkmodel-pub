package iwlz.rules.bra0007

import data.iwlz.helpers

# BRA0007: Uitvoerend ZK mag (informatieve) toewijzingen van andere zorgkantoren
# raadplegen. Bron: bra0007.html. Overlap-conditie → geneste where onder
# `bemiddeling.bemiddelingspecificatie` vereist.

spec := {
  "rule_id": "BRA0007",
  "register": "BR",
  "role": "ZORGKANTOOR",
  # toewijzingEinddatum geen required_filter_key: QBR-0006-ZKu open variant
  # gebruikt literal `eq: null` voor lopende bemspecs.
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
    "where.bemiddeling.bemiddelingspecificatie",
  ],
  "access_validity": {
    "lower_bound": null,
    "upper_bound": {"source": "where.toewijzingEinddatum.eq", "offset": "31mei_volgend_jaar"},
  },
  "pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
