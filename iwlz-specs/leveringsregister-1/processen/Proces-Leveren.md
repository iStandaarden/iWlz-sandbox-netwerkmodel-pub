---
type: proces
model: leveringsregister-1
naam: Proces Leveren
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/processen/proces-leveren/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - leveringsregister-1
  - proces
productset-status: actief
---

# Proces Leveren

Dit proces begint op het moment dat een aanbieder een notificatie ontvangt dat er een nieuwe Bemiddelingspecificatie (toewijzing) voor deze aanbieder is geregistreerd in het Bemiddelingsregister.

De aanbieder raadpleegt de Bemiddelingspecificatie en de bijbehorende Indicatie en gaat na of de cliënt de toegewezen zorg of ondersteuning van deze aanbieder wil ontvangen. Als dat niet het geval is, registreert de aanbieder een Afstel (de levering gaat definitief niet door). De aanbieder notificeert het zorgkantoor.

Als de cliënt de toegewezen zorg of ondersteuning wel van deze aanbieder wil ontvangen, gaat de aanbieder na of de toewijzing gewijzigd moet worden, bijvoorbeeld omdat een ander percentage nodig is vanwege verdeling van de toewijzing over meer aanbieders. Als dat het geval is, dan registreert de aanbieder een Verzoek voor aanpassing van de toewijzing en notificeert het zorgkantoor. Het proces Leveren loopt door in afwachting van de gewijzigde toewijzing.

Als de levering van de toegewezen zorg of ondersteuning direct kan starten, registreert de aanbieder een Leveringperiode en notificeert het zorgkantoor.

Als de levering van de toegewezen zorg of ondersteuning nog niet meteen start omdat de aanbieder nog geen plek heeft of omdat de cliënt de toegewezen zorg of ondersteuning nu nog niet wil ontvangen, registreert de aanbieder een Uitstelperiode en notificeert het zorgkantoor.

Als gedurende de Uitstelperiode (wachttijd) overbruggingszorg nodig is, vraagt de aanbieder deze aan door een Verzoek te registreren en het zorgkantoor te notificeren.

Zodra de levering van de toegewezen zorg of ondersteuning na een wachtsituatie alsnog start, registreert de aanbieder een Leveringperiode en beëindigt de aanbieder de Uitstelperiode. Voor beide registraties stuurt de aanbieder een notificatie naar het zorgkantoor.

N.B. Alleen de aanbieder die een (passende) regierol heeft, mag een verzoek indienen. Als de aanbieder deze rol niet heeft, zal hij (buiten het netwerk om) de collega-aanbieder die deze rol wel heeft moeten vragen om het verzoek in te dienen.

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/processen/proces-leveren/>
- Opgehaald: 2026-10-23
