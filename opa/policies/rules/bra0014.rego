package iwlz.rules.bra0014

import data.iwlz.helpers

# BRA0014: CIZ mag het Bemiddelingsregister raadplegen om de uitvoerende
# zorgkantoren te informeren over een nieuwe, gewijzigde of verwijderde
# VervallenGeldigheid van de Wlz-indicatie. Bron:
# iwlz-specs/bemiddelingsregister-1/regels/autorisatieregel/BRA0014.md,
# UCBR-0011, QBR-0011-CIZ.
#
# Velden (autorisatiematrix, kolom BRA0014): Bemiddeling.bemiddelingID,
# Bemiddeling.wlzIndicatieID en Bemiddelingspecificatie.uitvoerendZorgkantoor;
# die staan in de @authz-directives van Bemiddelingregister.graphql.
#
# Geen access_validity: "toegang vanaf het moment dat VervallenGeldigheid in
# het Indicatieregister is vastgelegd" is niet te controleren, want
# VervallenGeldigheid bestaat pas in indicatieregister-3 (toekomst); deze
# sandbox draait indicatieregister-2. Net als bij BRA0011 controleert de PDP
# het doel van de raadpleging niet, alleen rol en wlzIndicatieID.

spec := {
  "rule_id": "BRA0014",
  "register": "BR",
  "role": "CIZ",
  "required_filter_keys": [
    "where.wlzIndicatieID.eq",
  ],
  "filter_match": [],
  "required_nested_paths": [],
  "pip": null,
}

decision(ev) := helpers.evaluate_rule(spec, ev)
