package iwlz.rules.bra0004

import data.iwlz.helpers

# BRA0004: Zorgaanbieder mag contactgegevens en contactpersonen van de client raadplegen.
# Bron: bra0004.html. Voorwaarden:
# - Eigen instelling in een Bemiddelingsspecificatie van die client (top-level)
# - Alleen Contactgegevens/Contactpersonen die op opvraagmoment niet zijn beeindigd
#   → geneste wheres op client.contactpersoon en .contactgegevens met einddatum-
#   overlap-condities vereist (zie QBR-0002/0003).

spec := {
  "rule_id": "BRA0004",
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
    "where.bemiddeling.client.contactpersoon",
    "where.bemiddeling.client.contactgegevens",
    "where.bemiddeling.client.contactpersoon.contactgegevens",
  ],
  "access_validity": {
    "lower_bound": null,
    "upper_bound": {"source": "where.toewijzingEinddatum.eq", "offset": "plus_2_jaar"},
  },
  "pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
