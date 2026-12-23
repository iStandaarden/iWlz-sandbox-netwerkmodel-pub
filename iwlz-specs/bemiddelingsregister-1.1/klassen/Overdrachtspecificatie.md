---
type: klasse
model: bemiddelingsregister-1.1
naam: Overdrachtspecificatie
aantal-attributen: 6
sleutel-attributen:
  - overdrachtspecificatieID
  - bemiddelingspecificatieID
  - overdrachtID
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/overdrachtspecificatie/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - klasse
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Overdrachtspecificatie

Wachtsituatie van de cliënt en einddatum van de zorgtoewijzing op moment van overdracht, per toewijzing voor zorg in natura of pgb.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Overdrachtspecificatie.overdrachtspecificatieID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Overdrachtspecificatie. |
| [[Overdrachtspecificatie.bemiddelingspecificatieID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Bemiddelingspecificatie. |
| [[Overdrachtspecificatie.overdrachtID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Overdracht. |
| [[Overdrachtspecificatie.leveringsstatus]] | [[LDT_Leveringsstatus]] | 1 |  | Aanduiding van de status van de geleverde zorg. Wordt gebruikt bij het samenstellen van de wachtlijst en geeft inzicht in wensen en behoeften van de cliënt en de urgentie van de zorgvraag. |
| [[Overdrachtspecificatie.leveringsstatusClassificatie]] | [[LDT_LeveringsstatusClassificatie]] | [0..1] |  | Aanduiding van een nadere classificatie van de leveringsstatus; geeft duidelijker beeld van de situatie van de cliënt (wens van de klant en noodzaak tot plaatsing) en biedt meer inzicht in de wachtlijsten. |
| [[Overdrachtspecificatie.oorspronkelijkeToewijzingEinddatum]] | [[LDT_Datum]] | [0..1] |  | Einddatum die de oorspronkelijke toewijzing had voordat deze als gevolg van de overdracht naar het andere zorgkantoor werd ingetrokken. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Overdrachtspecificatie | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Overdrachtspecificatie.leveringsstatus]] | [[BRI0001]] | BRI0001: Hoe moet bij dossieroverdracht Leveringsstatus worden gevuld in het Bemiddelingsregister als er (in geval van zorg in natura) nog geen MAZ of MUT is ontvangen of als er sprake is van pgb? |
| [[Overdrachtspecificatie.leveringsstatus]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Overdrachtspecificatie.leveringsstatusClassificatie]] | [[BRG0044]] | BRG0044: LeveringsstatusClassificatie vullen met een waarde die hoort bij de waarde van leveringsstatus. |
| [[Overdrachtspecificatie.leveringsstatusClassificatie]] | [[BRG0045]] | BRG0045 Als leveringsstatus de waarde 2 (Wacht op voorkeur), 3 (Wacht uit voorzorg), 6 (urgent plaatsen) of 7 (Actief plaatsen) heeft, dan leveringsstatusClassificatie verplicht vullen, anders leveringsstatusClassificatie leeg laten. |
| [[Overdrachtspecificatie.oorspronkelijkeToewijzingEinddatum]] | [[BRG0046]] | BRG0046: OorspronkelijkeToewijzingEinddatum moet leeg zijn of groter of gelijk zijn aan de overdrachtdatum. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Leveringsstatus]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_LeveringsstatusClassificatie]] | [[RS009]] | RS009: Maximale lengte 2 posities |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/overdrachtspecificatie/>
- Opgehaald: 2026-12-22
