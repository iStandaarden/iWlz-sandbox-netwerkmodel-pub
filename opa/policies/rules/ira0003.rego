package iwlz.rules.ira0003

import data.iwlz.helpers

# IRA0003: ZA met toewijzing mag bijbehorende WlzIndicatie raadplegen.
# Bron: ira0003.html + QIR-0002-ZA. PIP naar BR (instelling-match).
# Contactgegevens/Contactpersonen-output-filter via IR; geen geneste input-where.

spec := {
  "rule_id": "IRA0003",
  "register": "IR",
  "role": "ZORGAANBIEDER",
  "required_filter_keys": ["where.wlzindicatieID.eq"],
  "filter_match": [],
  "required_nested_paths": [],
  "access_validity": null,
  "pip": {
    "register": "BR",
    "endpoint": "https://INTERNAL-PIP-BR/graphql",
    "query": "query Bemiddeling($wlzIndicatieID: UUID!, $agbInstelling: String!) { bemiddeling(where: { wlzIndicatieID: { eq: $wlzIndicatieID }, bemiddelingspecificatie: { some: { instelling: { eq: $agbInstelling } } } }) { wlzIndicatieID } }",
    "variables": {
      "wlzIndicatieID": "$where.wlzindicatieID.eq",
      "agbInstelling": "$subject.agb",
    },
    "match_path": "data.bemiddeling",
  },
}

decision(ev) := helpers.evaluate_rule(spec, ev)
