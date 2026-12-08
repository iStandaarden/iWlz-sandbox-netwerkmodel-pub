package iwlz.rules.ira0004

import data.iwlz.helpers

# IRA0004: ZK nieuw verantwoordelijk via Overdracht mag WlzIndicatie raadplegen.
# Bron: ira0004.html + QIR-0003-ZKn. PIP naar BR (Overdracht.verantwoordelijkZK).
# Contactgegevens/Contactpersonen-output-filter via IR; geen geneste input-where.
#
# PIP-query conform UCIR-0003-toegangscontrole: een Overdracht met
# verantwoordelijkZorgkantoor = uzovi, bij een Bemiddeling voor deze
# WlzIndicatie waarvan het zorgkantoor nog niet de verantwoordelijke is.
# De vorige query (bemiddeling met overdracht: { some: ... }) was ongeldig
# tegen het schema (Bemiddeling.overdracht is geen lijst) en gaf nooit toegang.

spec := {
  "rule_id": "IRA0004",
  "register": "IR",
  "role": "ZORGKANTOOR",
  "required_filter_keys": ["where.wlzindicatieID.eq"],
  "filter_match": [],
  "required_nested_paths": [],
  "access_validity": null,
  "pip": {
    "register": "BR",
    "endpoint": "https://INTERNAL-PIP-BR/graphql",
    "query": "query Bemiddeling($WlzIndicatieID: UUID!, $uzovicodeNieuwzorgkantoor: String!) { overdracht(where: { verantwoordelijkZorgkantoor: { eq: $uzovicodeNieuwzorgkantoor }, and: [{ bemiddeling: { and: { wlzIndicatieID: { eq: $WlzIndicatieID }, verantwoordelijkZorgkantoor: { neq: $uzovicodeNieuwzorgkantoor } } } }] }) { verantwoordelijkZorgkantoor bemiddeling { wlzIndicatieID } } }",
    "variables": {
      "WlzIndicatieID": "$where.wlzindicatieID.eq",
      "uzovicodeNieuwzorgkantoor": "$subject.uzovi",
    },
    "match_path": "data.overdracht",
  },
}

decision(ev) := helpers.evaluate_rule(spec, ev)
