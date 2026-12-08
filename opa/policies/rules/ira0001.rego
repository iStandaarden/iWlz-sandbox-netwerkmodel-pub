package iwlz.rules.ira0001

import data.iwlz.helpers

# IRA0001: ZK initieel verantwoordelijk mag WlzIndicatie raadplegen.
# Bron: ira0001.html + QIR-0001-ZKi. Voorwaarden:
# - ZK als initieelVerantwoordelijkZorgkantoor in WlzIndicatie (top-level filter).
# - De "niet beeindigde Contactgegevens/Contactpersonen"-eis is output-filter-
#   verantwoordelijkheid van de bronhouder IR — QIR-0001-ZKi vraagt client.contact*
#   op zonder where-clause; rule eist dus geen geneste input-filter.

spec := {
  "rule_id": "IRA0001",
  "register": "IR",
  "role": "ZORGKANTOOR",
  "required_filter_keys": [
    "where.wlzindicatieID.eq",
    "where.initieelVerantwoordelijkZorgkantoor.eq",
  ],
  "filter_match": [
    {"arg": "where.initieelVerantwoordelijkZorgkantoor.eq", "claim": "uzovi"},
  ],
  "required_nested_paths": [],
  "access_validity": null,
  "pip": null,
}

# ── Tweede route: nieuw verantwoordelijk zorgkantoor (UCIR-0005, QIR-0005-ZKn) ──
# Na een dossieroverdracht (ZK31) heeft het nieuwe zorgkantoor de wlzIndicatieID
# nodig om de bemiddeling te registreren. UCIR-0005 verwijst naar IRA0001, maar
# de ontvangst van de ZK31 is nergens in het netwerk zichtbaar en het nieuwe
# zorgkantoor staat nog niet in het BR (het heeft het ID juist nodig). De PDP
# kan het juiste zorgkantoor dus niet van een ander onderscheiden.
#
# Sandbox-interpretatie: wie alle vier gegevens uit de ZK31 kent (bsn,
# besluitnummer, afgiftedatum, ingangsdatum) krijgt alleen het veld
# wlzindicatieID terug: het bezit van die combinatie staat voor de ontvangst van
# de ZK31. Elk ander veld valt onder de gewone IRA0001-voorwaarden hierboven.
# Gevolg: elk zorgkantoor dat de vier gegevens kent, krijgt het ID.
#
# Het query-template QIR-0005-ZKn vraagt de hele indicatie op (cliënt, adres,
# contactpersonen, stoornissen), terwijl UCIR-0005 en de kop van het template
# als doel en resultaat alleen de wlzIndicatieID noemen. Die rest gaat hier niet
# open: met het ID registreert het nieuwe zorgkantoor de bemiddeling en daarna
# haalt het de hele indicatie op met QIR-0003-ZKn (IRA0004, PIP-check op de
# overdracht in het BR). Het template zoals het er staat krijgt dus 403; een
# query met alleen wlzindicatieID en de vier filters werkt.

spec_qir0005 := {
  "rule_id": "IRA0001",
  "register": "IR",
  "role": "ZORGKANTOOR",
  "required_filter_keys": [
    "where.bsn.eq",
    "where.besluitnummer.eq",
    "where.afgiftedatum.eq",
    "where.ingangsdatum.eq",
  ],
  "filter_match": [],
  "required_nested_paths": [],
  "access_validity": null,
  "pip": null,
}

qir0005_veld := "Query.wlzIndicatie.wlzindicatieID"

decision(ev) := uitkomst if {
  ev.resource.id == qir0005_veld
  uitkomst := helpers.evaluate_rule(spec_qir0005, ev)
  uitkomst.decision == true
} else := helpers.evaluate_rule(spec, ev)
