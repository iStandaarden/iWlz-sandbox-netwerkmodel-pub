package iwlz.rules.bra0002

import data.iwlz.helpers

# BRA0002: Zorgaanbieder mag (informatieve) toewijzingen van anderen raadplegen.
# Bron: bra0002.html. Voorwaarden:
# - Eigen instelling in een eigen Bemiddelingspecificatie (top-level filter)
# - Andere Bemiddelingspecificaties horen bij dezelfde Bemiddeling en overlappen
#   in tijd → geneste where onder `bemiddeling.bemiddelingspecificatie` vereist.

spec := {
  "rule_id": "BRA0002",
  "register": "BR",
  "role": "ZORGAANBIEDER",
  # toewijzingEinddatum is GEEN required_filter_key: QBR-0003-ZA gebruikt
  # `toewijzingEinddatum: { eq: null }` (literal) voor lopende bemspecs;
  # access_validity.upper_bound vangt afwezige waarde op via has_source_value.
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
    "where.bemiddeling.bemiddelingspecificatie",
  ],
  "access_validity": {
    "lower_bound": null,
    "upper_bound": {"source": "where.toewijzingEinddatum.eq", "offset": "31mei_volgend_jaar"},
  },
  "pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
