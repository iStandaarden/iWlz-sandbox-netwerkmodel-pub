package iwlz.rules.lra0004

import data.iwlz.helpers

# LRA0004: Zorgkantoor mag levering-status raadplegen voor INFORMATIEVE
# toewijzingen van ANDERE zorgkantoren (deelt zorgaanbieder of regio).
# Bron: iwlz-specs/informatiemodel/leveringsregister-1/regels/autorisatieregel/lra0004.html
# Geen specifieke UCLR-toegangscontrole-MD gepubliceerd voor deze rule;
# PIP-conditie is: zorgkantoor is betrokken bij dezelfde Bemiddeling (via
# of uitvoerend OF verantwoordelijk op een gelinkte Bemiddelingspecificatie).
# Voor demo: zelfde combinatie-PIP als LRA0001+0002 (UCLR-0006/0007/0008-PIP).

# ITEM-0133 — variabelenaam-agnostische gate/PIP-bron:
#   QLR-0009-ZK en QLR-0010-ZK declareren `$bemiddelingspecificatieIDInformatief`
#   en plaatsen `levering(where: { bemiddelingspecificatieID: { eq: $... } })`
#   als top-level where. De PEP produceert `where.bemiddelingspecificatieID.eq`
#   in resolvedArguments, terwijl `vars.bemiddelingspecificatieID` NIET aanwezig
#   is (want die naam gebruikt de spec niet). Vóór ITEM-0133 faalde de gate
#   dus altijd voor QLR-0009/0010-ZK; sinds ITEM-0133 gaat de gate over het
#   spec-normatieve where-veldpad (variabelenaam-agnostisch).

spec := {
  "rule_id": "LRA0004",
  "register": "LR",
  "role": "ZORGKANTOOR",
  "required_filter_keys": ["where.bemiddelingspecificatieID.eq"],
  "filter_match": [],
  # Eigen toewijzing als uitvoerend zorgkantoor in dezelfde bemiddeling, met
  # overlap in tijd en toegang t/m 31 mei na de eigen einddatum (LRA0004,
  # UCLR-0009). Verantwoordelijk zorgkantoor valt onder LRA0002, uitvoerend op
  # de opgevraagde toewijzing zelf onder LRA0001.
  "required_nested_paths": [],
  "access_validity": null,
  "pip": {
    "register": "BR",
    "endpoint": "https://INTERNAL-PIP-BR/graphql",
    # PIP-query uit UCLR-0009-toegangscontrole: de opgevraagde toewijzing en de
    # eigen toewijzingen van de raadpleger in dezelfde bemiddeling, met datums.
    "query": "query PIPcontextBSdata($bemiddelingspecificatieID: UUID!, $tokenUzovi: String!) { bemiddelingspecificatie(where: { bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID } }) { bemiddelingspecificatieID toewijzingIngangsdatum toewijzingEinddatum vaststellingMoment bemiddeling { bemiddelingspecificatie(where: { uitvoerendZorgkantoor: { eq: $tokenUzovi } }) { toewijzingIngangsdatum toewijzingEinddatum vaststellingMoment } } } }",
    "variables": {
      "bemiddelingspecificatieID": "$where.bemiddelingspecificatieID.eq",
      "tokenUzovi": "$subject.uzovi",
    },
    "match_path": "data.bemiddelingspecificatie",
    # Overlap in tijd + toegang t/m 31 mei na de eigen einddatum (helpers.rego).
    "toets": "overlap_eigen_toewijzing",
  },
}

decision(ev) := helpers.evaluate_rule(spec, ev)
