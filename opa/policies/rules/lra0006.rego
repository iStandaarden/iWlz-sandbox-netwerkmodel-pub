package iwlz.rules.lra0006

import data.iwlz.helpers

# LRA0006: Aanbieder mag Verzoek raadplegen waarin voor deze aanbieder een
# aanvraag voor een toewijzing (VerzoekAanbieder) is opgenomen.
# Bron: iwlz-specs/informatiemodel/leveringsregister-1/regels/autorisatieregel/lra0006.html
# Toegangscontrole: UCLR-0002 — vereist verzoekAanbiederID + aanbieder, en
# aanbieder in de query MOET gelijk zijn aan agbcode in access-token.
# Geen PIP nodig (match via query-param).

spec := {
  "rule_id": "LRA0006",
  "register": "LR",
  "role": "ZORGAANBIEDER",
  "required_filter_keys": [
    "where.verzoekAanbiederID.eq",
    "where.aanbieder.eq",
  ],
  "filter_match": [
    {"arg": "where.aanbieder.eq", "claim": "agb"},
  ],
  "required_nested_paths": [],
  "access_validity": null,
  "pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
