---
type: klasse
model: indicatieregister-3
naam: Grondslag
aantal-attributen: 4
sleutel-attributen:
  - grondslagID
  - wlzIndicatieID
  - grondslag
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/grondslag/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - indicatieregister-3
  - klasse
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-10-23.

# Grondslag

De verzameling van gecodeerde aanduidingen die aangeven wat ten grondslag ligt aan het indicatiebesluit.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Grondslag.grondslagID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Grondslag. |
| [[Grondslag.wlzIndicatieID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit WlzIndicatie. |
| [[Grondslag.grondslag]] | [[LDT_Grondslag]] | 1 | ja | Gecodeerde aanduiding van wat als eerste ten grondslag ligt aan het indicatiebesluit met betrekking tot de zorg voor een cliënt. |
| [[Grondslag.volgorde]] | [[LDT_Volgorde]] | 1 |  | Aanduiding van de prioriteit van de grondslag. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Grondslag | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| Grondslag | [[IRG0026]] | IRG0026: Grondslag verplicht vullen. Leeg laten van de grondslag is toegestaan als WlzIndicatie geen GeindiceerdZorgzwaartepakket bevat (negatief indicatiebesluit) of als WlzIndicatie uitsluitend een GeindiceerdZorgzwaartepakket met zzpCode 999 bevat. |
| Grondslag | [[IRI0008]] | IRI0008: Hoe moet grondslag worden gevuld? |
| [[Grondslag.grondslag]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[LDT_Grondslag]] | [[RS009]] | RS009: Maximale lengte 2 posities |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Volgorde]] | [[RS001]] | RS001: Minimale waarde 0 |
| [[LDT_Volgorde]] | [[RS002]] | RS002: Maximale waarde 99 |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/grondslag/>
- Opgehaald: 2026-10-23
