package iwlz.rules.bra0008

import data.iwlz.helpers

# BRA0008: Uitvoerend ZK mag contactgegevens en contactpersonen van de client
# raadplegen. Bron: bra0008.html.

spec := {
  "rule_id": "BRA0008",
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
