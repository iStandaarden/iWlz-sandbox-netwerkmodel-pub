---
type: element
model: bemiddelingsregister-1.1
klasse: "[[Bemiddelingspecificatie]]"
attribuut: pgbPercentage
datatype: "[[LDT_Percentage]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-bemiddelingspecificatie-pgbpercentage/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - element
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Bemiddelingspecificatie.pgbPercentage

Toegewezen deel van het budget dat geldt voor het betreffende zorgprofiel (zorgzwaartepakket) uitgedrukt in een percentage. Geeft aan welk deel van de zorg bekostigd mag worden vanuit het pgb.

## Eigenschappen

- **Klasse:** [[Bemiddelingspecificatie]]
- **Datatype:** [[LDT_Percentage]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[BRG0049]] | BRG0049: Als leveringsvorm in Bemiddelingspecificatie gevuld is met 2 (Persoonsgebonden Budget (PGB)), dan pgbPercentage verplicht vullen, anders pgbPercentage leeg laten. |
| [[BRI0006]] | BRI0006: Hoe moeten percentages gevuld worden? |
| [[RS001]] | RS001: Minimale waarde 0 |
| [[RS004]] | RS004: Maximale waarde 99999 (5*9) |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-bemiddelingspecificatie-pgbpercentage/>
- Opgehaald: 2026-12-22
