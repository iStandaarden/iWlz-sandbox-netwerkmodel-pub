---
type: element
model: bemiddelingsregister-1.1
klasse: "[[Bemiddelingspecificatie]]"
attribuut: percentage
datatype: "[[LDT_Percentage]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-bemiddelingspecificatie-percentage/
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

# Bemiddelingspecificatie.percentage

Toegewezen deel van het budget dat geldt voor het betreffende zorgprofiel (zorgzwaartepakket) uitgedrukt in een percentage. Geeft de hoeveelheid zorg aan die deze aanbieder mag leveren als deel van het geheel.

## Eigenschappen

- **Klasse:** [[Bemiddelingspecificatie]]
- **Datatype:** [[LDT_Percentage]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[BRG0050]] | BRG0050: Als leveringsvorm in Bemiddelingspecificatie NIET gevuld is met 2 (Persoonsgebonden Budget (PGB)), dan percentage verplicht vullen, anders percentage leeg laten. |
| [[BRG0051]] | BRG0051: De laatste twee posities van percentage vullen met nullen. |
| [[BRI0006]] | BRI0006: Hoe moeten percentages gevuld worden? |
| [[RS001]] | RS001: Minimale waarde 0 |
| [[RS004]] | RS004: Maximale waarde 99999 (5*9) |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-bemiddelingspecificatie-percentage/>
- Opgehaald: 2026-12-22
