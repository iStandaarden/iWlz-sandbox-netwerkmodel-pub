---
type: afsprakenstelsel
titel: Wijzigingsverzoeken
confluence-id: "691273742"
versie: 2
laatst-gewijzigd: "2025-12-16T18:04:46.398Z"
ancestors:
  - Afsprakenstelsel iWlz-netwerkmodel
  - Organisatiebeleid
bron-url: https://wlz.atlassian.net/wiki/spaces/IWLZAS/pages/691273742/Wijzigingsverzoeken
bron-opgehaald: "2026-10-07"
tags:
  - iwlz
  - afsprakenstelsel
---

# Wijzigingsverzoeken

> [!note] Plek in afsprakenstelsel
> Afsprakenstelsel iWlz-netwerkmodel → Organisatiebeleid → **Wijzigingsverzoeken**

`VERSIE: 17-12-2025` `STATUS: DEFINITIEF`
**Inhoudsopgave:**
# 1. Inleiding
Voor de doorontwikkeling van het iWlz-netwerkmodel is een proces ingericht waarmee **bevindingen** en **wijzigingsverzoeken (RFC’s)** kunnen worden ingediend en beheerd.
- Een **bevinding** betreft een signaal of constatering, bijvoorbeeld een fout, onduidelijkheid of verbetering die wenselijk is.
- Een **wijzigingsverzoek (RFC)** is een voorstel om het afsprakenstelsel of het netwerkmodel inhoudelijk aan te passen of uit te breiden.
In de volgende hoofdstukken wordt het onderscheid verder toegelicht en is beschreven hoe bevindingen en wijzigingsverzoeken worden behandeld.
# 2. Bevinding
Een **bevinding** is een vaststelling van een situatie in het informatiemodel (in ontwikkeling of lopend) of in een implementatie die niet juist is en direct correctie behoeft om misverstanden te voorkomen.
Bevindingen zijn in GitHub herkenbaar aan een label *Bevinding* en een uniek nummer dat altijd begint met de letter **B** (afgeleid van het issue-nummer). Een bevinding is direct van toepassing en leidend boven de gepubliceerde beschrijving in het informatiemodel of de huidige implementatie.
Bevindingen worden gekoppeld aan de release waarop ze van toepassing zijn en bij eerste gelegenheid gecorrigeerd.
# 3. Wijzigingsverzoek (RFC)
Een **wijzigingsverzoek** (RFC) is een gedocumenteerd voorstel voor een wijziging dat wordt beoordeeld en, na goedkeuring, gepland en geïmplementeerd.
Daarbij wordt onderscheid gemaakt tussen functionele en technische wijzigingsverzoeken.
- **Functionele wijzigingsverzoeken** hebben betrekking op wijzigingen in bestaande onderdelen van het afsprakenstelsel of informatiemodel. Deze worden ook wel aangeduid als *Request for Change*.
- **Technische wijzigingsverzoeken** hebben betrekking op de ontwikkeling van nieuwe onderdelen die nog moeten worden geïmplementeerd. Deze worden ook wel aangeduid als *Request for Comment*.
Beide processen zijn openbaar en bieden ketenpartijen de mogelijkheid om input te leveren, bij te dragen aan kwaliteitsverbetering en wijzigingen te volgen via GitHub.
Wijzigingsverzoeken zijn herkenbaar in GitHub aan een label *Verbetering* en een uniek nummer (jaar + issue-nummer). Een wijzigingsverzoek is pas van kracht nadat de inhoud is goedgekeurd en gepubliceerd, waarna het kan worden geïmplementeerd.
Wijzigingsverzoeken worden gekoppeld aan de release waarvoor ze gelden.
## 3.1 RFC-proces
Het RFC-proces beschrijft de stappen die een wijzigingsverzoek doorloopt vanaf indiening tot implementatie of afwijzing.
![Een schematische weergave van het RFC-proces](https://wlz.atlassian.net/wiki/download/thumbnails/691273742/Schematische%20weergave%20RFC-proces.png?version=1&modificationDate=1765898653478&cacheVersion=1&api=v2&width=750&height=122)### 3.1.1 Labels en stadia:
| **Label** | **Toelichting** |
|---|---|
| **Backlog** | Verzameling van wijzigingsverzoeken voor toekomstige releases. Nieuwe verzoeken komen hier binnen. |
| **Kandidaat** | Relevante verzoeken worden voorgedragen voor opname in een volgende release. |
| **Uitwerken** | Het verzoek wordt verder uitgewerkt en geanalyseerd. |
| **Bespreken** | Het verzoek staat geagendeerd voor overleg. Inhoud is tijdelijk ‘bevroren’ totdat de review is afgerond. |
| **Gereed** | De inhoud is akkoord en een oplossingsrichting is gekozen. |
| **Vervallen** | Het verzoek is niet langer relevant en wordt afgesloten. |
| **Gepubliceerd** | Het verzoek is verwerkt in het informatiemodel of een andere specificatie. |
| **Geïmplementeerd** | Het verzoek is daadwerkelijk in productie genomen. |
## 3.2 RFC-Overlegstructuur
Wijzigingsverzoeken worden besproken in de reguliere overlegstructuur. Afhankelijk van de fase van de versie en het type onderwerp vindt behandeling plaats in één van de onderstaande overleggroepen
### 3.2.1 Overzicht overlegstructuur
| **Fase van versie** | **Type onderwerp** | **Overleggroep** |
|---|---|---|
| In ontwikkeling | Functioneel/technisch | Werkgroep Bezorg |
| Gereleased | Functioneel/technisch | Referentiegroep |
| Ongeacht fase | Technisch | Technisch Afstemmingsoverleg (TEG) |
| Ongeacht fase | Besluitvorming release | Stuurgroep |

***


## Bron

- Canoniek: <https://wlz.atlassian.net/wiki/spaces/IWLZAS/pages/691273742/Wijzigingsverzoeken>
- Titel: **Wijzigingsverzoeken**
- Confluence versie 2 (2025-12-16)
- Opgehaald: 2026-10-07
