package iwlz.rules.ira0002

import data.iwlz.helpers

# IRA0002: ZK uitvoerend mag WlzIndicatie raadplegen via een Bemiddelingspecificatie.
# Bron: ira0002.html + QIR-0004-ZKu. PIP naar BR (uitvoerendZorgkantoor-match).
# "Niet-beeindigde Contactgegevens/Contactpersonen" is output-filter-
# verantwoordelijkheid van IR — geen geneste input-where vereist.

spec := {
  "rule_id": "IRA0002",
  "register": "IR",
  "role": "ZORGKANTOOR",
  "required_filter_keys": ["where.wlzindicatieID.eq"],
  "filter_match": [],
  "required_nested_paths": [],
  "access_validity": null,
  "pip": {
    "register": "BR",
    "endpoint": "https://INTERNAL-PIP-BR/graphql",
    "query": "query Bemiddeling($wlzIndicatieID: UUID!, $uzovicodeUitvoerend: String!) { bemiddeling(where: { wlzIndicatieID: { eq: $wlzIndicatieID }, bemiddelingspecificatie: { some: { uitvoerendZorgkantoor: { eq: $uzovicodeUitvoerend } } } }) { wlzIndicatieID } }",
    "variables": {
      "wlzIndicatieID": "$where.wlzindicatieID.eq",
      "uzovicodeUitvoerend": "$subject.uzovi",
    },
    "match_path": "data.bemiddeling",
  },
}

decision(ev) := helpers.evaluate_rule(spec, ev)
