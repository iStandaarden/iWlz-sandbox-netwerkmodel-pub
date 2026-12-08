package iwlz.rules.lra0003

import data.iwlz.helpers

# LRA0003: Zorgkantoor (verantwoordelijk) mag Verzoek raadplegen voor
# toewijzing waarvoor het zorgkantoor verantwoordelijk is.
#
# PIP-check: bemiddeling.verantwoordelijkZorgkantoor == uzovicode uit access-token
# voor de gegeven bemiddelingspecificatieID. Conform de Controle query PIP in
# UCLR-0004-toegangscontrole: één call naar het Bemiddelingsregister die
# bemiddelingspecificatieID matcht op bemiddeling.verantwoordelijkZorgkantoor.
#
# ITEM-0133 — variabelenaam-agnostische gate/PIP-bron:
#   QLR-0004-ZK plaatst `verzoek(where: { verzoekID: { eq: $verzoekID } })`
#   als top-level filter (→ resolvedArguments["where.verzoekID.eq"]) en de
#   bemiddelingspecificatieID-selectie via een geneste sub-veld-where
#   `levering(where: { bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID } })`.
#   `collectNestedWheres` in services/pep/src/authzen.js flattent die geneste
#   filter tot resolvedArguments["where.levering.bemiddelingspecificatieID.eq"].
#   De gate-check gaat over `where.verzoekID.eq` (top-level, altijd aanwezig
#   ongeacht variabelenaam); de PIP-bron leest uit
#   `where.levering.bemiddelingspecificatieID.eq` (via de bestaande $where.*-
#   branch in resolve_pip_var). Vóór ITEM-0133 werkte het toevallig omdat de
#   sandbox-portaal de variabele exact `$bemiddelingspecificatieID` noemde;
#   nu is de autorisatie robuust ongeacht de client-gekozen variabelenaam.
#
# Beide filters zijn verplicht (UCLR-0004-toegangscontrole §Context: "De
# parameter verzoekID en bemiddelingspecificatieID zijn meegegeven in de
# query"). Ontbreekt de geneste levering-filter, dan weigert de gate direct
# met FILTER_MISMATCH; zonder die check ging de PIP-query zonder
# $bemiddelingspecificatieID naar het BR (HTTP 400 per veld-evaluatie) en
# eindigde de beslissing in een onduidelijke PIP-weigering.
#
# Bronnen:
#   iwlz-specs/leveringsregister-1/regels/autorisatieregel/LRA0003.md
#   iwlz-specs/leveringsregister-1/raadplegen/use-cases/UCLR-0004-toegangscontrole.md
#     (sectie Controle query PIP)
#   iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0004-ZK.md

spec := {
  "rule_id": "LRA0003",
  "register": "LR",
  "role": "ZORGKANTOOR",
  "required_filter_keys": ["where.verzoekID.eq", "where.levering.bemiddelingspecificatieID.eq"],
  "filter_match": [],
  "required_nested_paths": [],
  "access_validity": null,
  "pip": {
    "register": "BR",
    "endpoint": "https://INTERNAL-PIP-BR/graphql",
    "query": "query PIPValidatie($bemiddelingspecificatieID: UUID!, $uzovicodeZorgkantoor: String!) { bemiddelingspecificatie(where: { and: [{ bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }}, { bemiddeling: { verantwoordelijkZorgkantoor: { eq: $uzovicodeZorgkantoor }}}] }) { bemiddelingspecificatieID } }",
    "variables": {
      "bemiddelingspecificatieID": "$where.levering.bemiddelingspecificatieID.eq",
      "uzovicodeZorgkantoor": "$subject.uzovi",
    },
    "match_path": "data.bemiddelingspecificatie",
  },
}

decision(ev) := helpers.evaluate_rule(spec, ev)
