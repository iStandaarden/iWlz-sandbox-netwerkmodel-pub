package iwlz.rules.lra0001

import data.iwlz.helpers

# LRA0001: Zorgkantoor (uitvoerend) mag levering-status raadplegen voor
# toewijzingen waarvoor het zorgkantoor uitvoerend is.
# Bron: iwlz-specs/informatiemodel/leveringsregister-1/regels/autorisatieregel/lra0001.html
# Toegangscontrole: UCLR-0006/0007/0008 (PIP-check op uitvoerendZorgkantoor in BR)

# ITEM-0133 — variabelenaam-agnostische OR-gate + OR PIP-bron:
#   LRA0001 wordt getriggerd door meerdere queries die het
#   bemiddelingspecificatieID-filter op verschillende plekken plaatsen:
#     - top-level `where.bemiddelingspecificatieID.eq`: geen ZK-query van
#       LRA0001 gebruikt dit pad nog (QLR-0003-ZK is vervallen in de
#       koppelvlakspecificatie v1.0.2); het pad blijft in de gate
#     - QLR-0006-ZK `leveringperiodeById` → nested `where.levering.bemiddelingspecificatieID.eq`
#     - QLR-0007/0008-ZK (spec) → nested `where.levering.bemiddelingspecificatieID.eq`
#     - QLR-0010-ZK (behandelingperiode) → twee niveaus dieper:
#       `where.leveringperiode.levering.bemiddelingspecificatieID.eq`
#   Een OR-groep in `required_filter_keys` accepteert beide vormen (voldoende is
#   dat één van beide paden aanwezig is). De PIP-bron is een OR-array: `resolve_pip_var`
#   pakt de eerste-aanwezige waarde (in de praktijk exact één van beide vullingen,
#   zie QA-refinement bevinding 2). Ook de queries uitstelperiodeById / afstelById
#   (QLR-0007/0008-ZK) sturen het geneste
#   `where.levering.bemiddelingspecificatieID.eq`-filter mee, zodat ook die de OR-gate
#   passeren. Een request zonder enig van beide paden geeft (terecht) FILTER_MISMATCH.

spec := {
  "rule_id": "LRA0001",
  "register": "LR",
  "role": "ZORGKANTOOR",
  "required_filter_keys": [["where.bemiddelingspecificatieID.eq", "where.levering.bemiddelingspecificatieID.eq", "where.leveringperiode.levering.bemiddelingspecificatieID.eq"]],
  "filter_match": [],
  "required_nested_paths": [],
  "access_validity": null,
  "pip": {
    "register": "BR",
    "endpoint": "https://INTERNAL-PIP-BR/graphql",
    "query": "query PIPValidatie($bemiddelingspecificatieID: UUID!, $uzovicodeZorgkantoor: String!) { bemiddelingspecificatie(where: { and: [{ bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }}, { uitvoerendZorgkantoor: { eq: $uzovicodeZorgkantoor }}] }) { bemiddelingspecificatieID } }",
    "variables": {
      "bemiddelingspecificatieID": ["$where.bemiddelingspecificatieID.eq", "$where.levering.bemiddelingspecificatieID.eq", "$where.leveringperiode.levering.bemiddelingspecificatieID.eq"],
      "uzovicodeZorgkantoor": "$subject.uzovi",
    },
    "match_path": "data.bemiddelingspecificatie",
  },
}

decision(ev) := helpers.evaluate_rule(spec, ev)
