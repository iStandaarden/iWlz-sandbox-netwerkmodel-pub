package iwlz.rules.lra0005

import data.iwlz.helpers

# LRA0005: Zorgaanbieder mag levering-status raadplegen voor informatieve
# toewijzingen van ANDERE aanbieders (bv. om af te stemmen).
# Bron: iwlz-specs/informatiemodel/leveringsregister-1/regels/autorisatieregel/lra0005.html
# UC: iwlz-specs/leveringsregister-1/raadplegen/use-cases/UCLR-0001-toegangscontrole.md
# PIP-conditie: deze aanbieder is opgenomen in een Bemiddelingspecificatie
# van de Bemiddeling waarvan ook de gevraagde levering deel uitmaakt.
# Voor demo: PIP-check op aanbieder.agb voor de gegeven bemiddelingspecificatieID.
#
# ITEM-0133 — variabelenaam-agnostische gate/PIP-bron:
#   QLR-0001-ZA (spec) declareert `$bemiddelingspecificatieIDInformatief`;
#   de ZA-portaal-implementatie declareert `$bemiddelingspecificatieID`.
#   Beide plaatsen dat argument als top-level `levering(where: { bemiddelingspecificatieID: { eq: $... } })`.
#   De PEP produceert dan `where.bemiddelingspecificatieID.eq` in resolvedArguments,
#   ongeacht de GraphQL-variabelenaam die de client kiest.
#
#   Vóór ITEM-0133 (post-ITEM-0085) eiste `required_filter_keys` de exacte
#   variabelenaam `vars.bemiddelingspecificatieIDInformatief` — dat brak
#   spec-conforme clients die een andere naam gebruiken. Sinds ITEM-0133 gaat
#   zowel de gate-check als de PIP-bron over `where.bemiddelingspecificatieID.eq`
#   (spec-normatief where-veldpad). De interne PIP-query-parameter
#   `$bemiddelingspecificatieID` en de `agbInstelling`-check wijzigen NIET;
#   alleen de bron-sleutel schuift van `vars.*` naar `where.*`.

spec := {
  "rule_id": "LRA0005",
  "register": "LR",
  "role": "ZORGAANBIEDER",
  "required_filter_keys": ["where.bemiddelingspecificatieID.eq"],
  "filter_match": [],
  # Eigen toewijzing als instelling in dezelfde bemiddeling, met overlap in
  # tijd en toegang t/m 31 mei na de eigen einddatum (LRA0005, UCLR-0001).
  "required_nested_paths": [],
  "access_validity": null,
  "pip": {
    "register": "BR",
    "endpoint": "https://INTERNAL-PIP-BR/graphql",
    # PIP-query uit UCLR-0001-toegangscontrole: de opgevraagde toewijzing en de
    # eigen toewijzingen van de raadpleger in dezelfde bemiddeling, met datums.
    "query": "query PIPcontextBSdata($bemiddelingspecificatieID: UUID!, $tokenAgb: String!) { bemiddelingspecificatie(where: { bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID } }) { bemiddelingspecificatieID toewijzingIngangsdatum toewijzingEinddatum vaststellingMoment bemiddeling { bemiddelingspecificatie(where: { instelling: { eq: $tokenAgb } }) { toewijzingIngangsdatum toewijzingEinddatum vaststellingMoment } } } }",
    "variables": {
      "bemiddelingspecificatieID": "$where.bemiddelingspecificatieID.eq",
      "tokenAgb": "$subject.agb",
    },
    "match_path": "data.bemiddelingspecificatie",
    # Overlap in tijd + toegang t/m 31 mei na de eigen einddatum (helpers.rego).
    "toets": "overlap_eigen_toewijzing",
  },
}

decision(ev) := helpers.evaluate_rule(spec, ev)
