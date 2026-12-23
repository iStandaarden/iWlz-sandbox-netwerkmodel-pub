---
code: QIR-0005-ZKn
type: graphql-query
model: indicatieregister-3
actor: Zorgkantoor
operatie: query
operatie-naam: WlzIndicatie
bron-url: https://github.com/iStandaarden/iWlz-indicatie/blob/Indicatieregister-3/v1.7.2/gql-query/zorgkantoor/QIR-0005-ZKn.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - indicatieregister-3
  - graphql-query
  - zorgkantoor
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# QIR-0005-ZKn

## Beschrijving

QIR-0005-ZKn.graphql
Query voor nieuw Verantwoordelijk Zorgkantoor op Indicatieregister om de wlzIndicatieID op te halen
Gebaseerd op Indicatieregister 3
Verplichte input:
- bsn = bsn van de client
- besluitnummer = besluitnummer van de indicatie
- afgiftedatum = afgiftedatum van de indicatie
- ingangsdatum = ingangsdatum van de indicatie
versie 1.2.0 - 2026-02-03

## Eigenschappen

- **Actor:** Zorgkantoor
- **Operatie:** `query WlzIndicatie`

## Query

```graphql
# QIR-0005-ZKn.graphql
# Query voor nieuw Verantwoordelijk Zorgkantoor op Indicatieregister om de wlzIndicatieID op te halen
# Gebaseerd op Indicatieregister 3
# Verplichte input:
#   - bsn = bsn van de client
#   - besluitnummer = besluitnummer van de indicatie
#   - afgiftedatum = afgiftedatum van de indicatie
#   - ingangsdatum = ingangsdatum van de indicatie
# versie 1.2.0 - 2026-02-03

query WlzIndicatie(
  $bsn: String!
  $besluitnummer: Int!
  $afgiftedatum: Date!
  $ingangsdatum: Date!
) {
  wlzIndicatie(
    where: {
      bsn: { eq: $bsn }
      besluitnummer: { eq: $besluitnummer }
      afgiftedatum: { eq: $afgiftedatum }
      ingangsdatum: { eq: $ingangsdatum }
    }
  ) {
    wlzindicatieID
    bsn
    besluitnummer
    soortWlzindicatie
    afgiftedatum
    ingangsdatum
    einddatum
    meerzorg
    initieelVerantwoordelijkZorgkantoor
    commentaar
    grondslag {
      grondslagID
      grondslag
      volgorde
    }
    geindiceerdZorgzwaartepakket {
      geindiceerdZorgzwaartepakketID
      zzpCode
      ingangsdatum
      einddatum
      voorkeurClient
      instellingVoorkeur
      financiering
      commentaar
    }
    beperking {
      beperkingID
      categorie
      duur
      commentaar
      beperkingScore {
        beperkingScoreID
        beperkingVraag
        beperkingScore
        commentaar
      }
    }
    stoornis {
      stoornisID
      grondslag
      diagnoseCodelijst
      diagnoseSubCodelijst
      ziektebeeldStoornis
      prognose
      commentaar
    }
    stoornisScore {
      stoornisScoreID
      stoornisVraag
      stoornisScore
      commentaar
    }
    wzd {
      wzdID
      wzdVerklaring
      ingangsdatum
      einddatum
    }
    vervallenGeldigheid {
      vervallenGeldigheidID
      vervaldatum
      vaststellingmoment
      reden
      nieuwVerantwoordelijkZorgkantoor
    }
    client {
      clientID
      bsn
      geheimeClient
      geboorteDatum
      geboortedatumGebruik
      geslacht
      burgerlijkeStaat
      geslachtsnaam
      voorvoegselGeslachtsnaam
      partnernaam
      voorvoegselPartnernaam
      voornamen
      roepnaam
      voorletters
      naamGebruik
      leefeenheid
      agbcodeHuisarts
      communicatieVorm
      taal
      commentaar
      contactGegevens {
        contactGegevensID
        adres {
          adresID
          adresSoort
          straatnaam
          huisnummer
          huisletter
          huisnummerToevoeging
          postcode
          plaatsnaam
          landCode
          aanduidingWoonadres
          ingangsdatum
          einddatum
        }
        email {
          emailID
          emailadres
          ingangsdatum
          einddatum
        }
        telefoon {
          telefoonID
          telefoonnummer
          landnummer
          ingangsdatum
          einddatum
        }
      }
      contactPersoon {
        contactPersoonID
        relatieNummer
        volgorde
        soortRelatie
        rol
        relatie
        voornamen
        roepnaam
        voorletters
        geslachtsnaam
        voorvoegselGeslachtsnaam
        partnernaam
        voorvoegselPartnernaam
        naamGebruik
        geslacht
        geboorteDatum
        geboortedatumGebruik
        ingangsdatum
        einddatum
        contactGegevens {
          contactGegevensID
          adres {
            adresID
            adresSoort
            straatnaam
            huisnummer
            huisletter
            huisnummerToevoeging
            postcode
            plaatsnaam
            landCode
            aanduidingWoonadres
            ingangsdatum
            einddatum
          }
          email {
            emailID
            emailadres
            ingangsdatum
            einddatum
          }
          telefoon {
            telefoonID
            telefoonnummer
            landnummer
            ingangsdatum
            einddatum
          }
        }
      }
    }
  }
}
```

## Bron

- Canoniek: [gql-query/zorgkantoor/QIR-0005-ZKn.graphql](https://github.com/iStandaarden/iWlz-indicatie/blob/Indicatieregister-3/v1.7.2/gql-query/zorgkantoor/QIR-0005-ZKn.graphql)
- Opgehaald: 2026-12-22
