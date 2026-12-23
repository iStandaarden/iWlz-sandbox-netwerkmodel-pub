package iwlz.rules.lra0002

import data.iwlz.helpers

# LRA0002: Zorgkantoor (verantwoordelijk) mag levering-status raadplegen voor
# toewijzingen waarvoor het zorgkantoor verantwoordelijk is.
# Bron: iwlz-specs/informatiemodel/leveringsregister-1/regels/autorisatieregel/lra0002.html
# PIP-check: bemiddeling.verantwoordelijkZorgkantoor == uzovi voor de gegeven
# bemiddelingspecificatieID. Conform UCLR-0006/0007/0008 (PIP-deel 2).

# ITEM-0133 — variabelenaam-agnostische OR-gate + OR PIP-bron:
#   Identiek patroon aan LRA0001: gate accepteert top-level of nested where-pad;
#   PIP-bron pakt de eerst-aanwezige waarde. Verschil met LRA0001 is de PIP-check:
#   LRA0002 controleert `bemiddeling.verantwoordelijkZorgkantoor` i.p.v.
#   `uitvoerendZorgkantoor`. Ondersteunde queries: QLR-0006/0007/0008-ZK
#   (UCLR-0006/0007/0008). Het top-level pad gebruikt geen ZK-query van
#   LRA0002 meer (QLR-0003-ZK is vervallen); het blijft in de gate.
#   QLR-0010-ZK filtert twee niveaus dieper
#   (`where.leveringperiode.levering.bemiddelingspecificatieID.eq`).

spec := {
  "rule_id": "LRA0002",
  "register": "LR",
  "role": "ZORGKANTOOR",
  "required_filter_keys": [["where.bemiddelingspecificatieID.eq", "where.levering.bemiddelingspecificatieID.eq", "where.leveringperiode.levering.bemiddelingspecificatieID.eq"]],
  "filter_match": [],
  "required_nested_paths": [],
  "access_validity": null,
  "pip": {
    "register": "BR",
    "endpoint": "https://INTERNAL-PIP-BR/graphql",
    "query": "query PIPValidatie($bemiddelingspecificatieID: UUID!, $uzovicodeZorgkantoor: String!) { bemiddelingspecificatie(where: { and: [{ bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }}, { bemiddeling: { verantwoordelijkZorgkantoor: { eq: $uzovicodeZorgkantoor }}}] }) { bemiddelingspecificatieID } }",
    "variables": {
      "bemiddelingspecificatieID": ["$where.bemiddelingspecificatieID.eq", "$where.levering.bemiddelingspecificatieID.eq", "$where.leveringperiode.levering.bemiddelingspecificatieID.eq"],
      "uzovicodeZorgkantoor": "$subject.uzovi",
    },
    "match_path": "data.bemiddelingspecificatie",
  },
}

decision(ev) := helpers.evaluate_rule(spec, ev)
