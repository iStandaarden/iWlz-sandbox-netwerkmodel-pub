-- ═══════════════════════════════════════════════════════════════════
-- Testdata laden: Indicatieregister (IR, bronhouder CIZ)
-- ───────────────────────────────────────────────────────────────────
-- Gegenereerd uit de data-seeder van de iWlz-ontwikkelomgeving (7
-- fictieve cliënten, codes geverifieerd tegen het informatiemodel;
-- BSN's uit de fictieve range van het ketentestplan, bijlage 2).
-- Laden via: scripts/seed-testdata.sh   (zie seed/README.md)
--
-- Cliënten:
--   1. Mevrouw De Vries     BSN 999990019  Verblijf: eenvoudig
--   2. De heer Jansen       BSN 999990020  MPT: meerdere aanbieders
--   3. Mevrouw Bakker       BSN 999990032  Overbrugging → Verblijf
--   4. De heer Özdemir      BSN 999990044  Overdracht
--   5. Mevrouw Pieters      BSN 999990056  Uitgebreid (veel relaties)
--   6. De heer De Groot     BSN 999990068  Historisch (einddatum)
--   7. Mevrouw Visser       BSN 999990081  Zorgkantoor in een andere regio
-- ═══════════════════════════════════════════════════════════════════

-- ── Cliënt 1: Mevrouw De Vries (BSN 999990019) — Verblijf: eenvoudig ─────
-- Eenvoudigste scenario: één indicatie 5VV, één toewijzing verblijf 100% bij één aanbieder. Geïnspireerd door casus 01A (ketentestplan).

-- IR: Client "Mevrouw De Vries"
INSERT INTO client (client_id, bsn, geslacht, geslachtsnaam, voornamen, roepnaam, geboortedatum, leefeenheid, naamgebruik, geheime_client)
  VALUES ('a0000001-0001-4000-a000-000000000010', '999990019', '2', 'De Vries', 'Anna Maria', 'Anna', '1952-08-14', '1', '1', '2')
  ON CONFLICT (bsn) DO NOTHING;

-- IR: WlzIndicatie (besluit 401)
INSERT INTO wlz_indicatie (wlz_indicatie_id, client_id, bsn, besluitnummer, soort_wlz_indicatie, afgiftedatum, ingangsdatum, initieel_verantwoordelijk_zorgkantoor)
  VALUES ('a0000001-0002-4000-a000-000000000010', 'a0000001-0001-4000-a000-000000000010', '999990019', 401, '1', '2025-03-01', '2025-03-15', '5515')
  ON CONFLICT (client_id, besluitnummer) DO NOTHING;

-- IR: Grondslag 02 (Psychogeriatrisch)
INSERT INTO grondslag (grondslag_id, wlz_indicatie_id, grondslag, volgorde)
  VALUES ('a0000001-0003-4000-a000-000000000010', 'a0000001-0002-4000-a000-000000000010', '02', 1)
  ON CONFLICT DO NOTHING;

-- IR: ZZP 754 (5VV)
INSERT INTO geindiceerd_zorgzwaartepakket (geindiceerd_zzp_id, wlz_indicatie_id, zzp_code, ingangsdatum, financiering)
  VALUES ('a0000001-0004-4000-a000-000000000010', 'a0000001-0002-4000-a000-000000000010', '754', '2025-03-15', '1')
  ON CONFLICT DO NOTHING;

-- IR: ContactPersoon (soort_relatie=16)
INSERT INTO contact_persoon (contact_persoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum)
  VALUES ('a0000001-0005-4000-a000-000000000010', 'a0000001-0001-4000-a000-000000000010', 1, 1, '16', 'Testcontact', 'Jan', '2025-03-15')
  ON CONFLICT (client_id, relatienummer) DO NOTHING;

-- IR: Contactgegevens (client)
INSERT INTO contactgegevens (contactgegevens_id, client_id)
  VALUES ('a0000001-0006-4000-a000-000000000010', 'a0000001-0001-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- IR: Adres (1014 AG Amsterdam)
INSERT INTO adres (adres_id, contactgegevens_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, landcode, ingangsdatum)
  VALUES ('a0000001-0007-4000-a000-000000000010', 'a0000001-0006-4000-a000-000000000010', '01', 'Molenwerf', 2, '1014 AG', 'Amsterdam', 'NL', '2025-03-15');

-- ── Cliënt 2: De heer Jansen (BSN 999990020) — MPT: meerdere aanbieders ───
-- MPT geleverd door twee aanbieders: 60% bij ZA1, 40% dagbesteding bij ZA2. Geïnspireerd door casus 10A (ketentestplan).

-- IR: Client "De heer Jansen"
INSERT INTO client (client_id, bsn, geslacht, geslachtsnaam, voornamen, roepnaam, geboortedatum, leefeenheid, naamgebruik, geheime_client)
  VALUES ('a0000002-0001-4000-a000-000000000010', '999990020', '1', 'Jansen', 'Pieter', 'Piet', '1985-03-22', '1', '1', '2')
  ON CONFLICT (bsn) DO NOTHING;

-- IR: WlzIndicatie (besluit 402)
INSERT INTO wlz_indicatie (wlz_indicatie_id, client_id, bsn, besluitnummer, soort_wlz_indicatie, afgiftedatum, ingangsdatum, initieel_verantwoordelijk_zorgkantoor)
  VALUES ('a0000002-0002-4000-a000-000000000010', 'a0000002-0001-4000-a000-000000000010', '999990020', 402, '1', '2025-03-01', '2025-03-15', '5515')
  ON CONFLICT (client_id, besluitnummer) DO NOTHING;

-- IR: Grondslag 05 (Verstandelijke handicap)
INSERT INTO grondslag (grondslag_id, wlz_indicatie_id, grondslag, volgorde)
  VALUES ('a0000002-0003-4000-a000-000000000010', 'a0000002-0002-4000-a000-000000000010', '05', 1)
  ON CONFLICT DO NOTHING;

-- IR: Grondslag 01 (Somatisch)
INSERT INTO grondslag (grondslag_id, wlz_indicatie_id, grondslag, volgorde)
  VALUES ('a0000002-0003-4000-a000-000000000020', 'a0000002-0002-4000-a000-000000000010', '01', 2)
  ON CONFLICT DO NOTHING;

-- IR: ZZP 808 (5VG)
INSERT INTO geindiceerd_zorgzwaartepakket (geindiceerd_zzp_id, wlz_indicatie_id, zzp_code, ingangsdatum, financiering)
  VALUES ('a0000002-0004-4000-a000-000000000010', 'a0000002-0002-4000-a000-000000000010', '808', '2025-03-15', '1')
  ON CONFLICT DO NOTHING;

-- IR: ContactPersoon (soort_relatie=10)
INSERT INTO contact_persoon (contact_persoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum)
  VALUES ('a0000002-0005-4000-a000-000000000010', 'a0000002-0001-4000-a000-000000000010', 1, 1, '10', 'Testcontact', 'Jan', '2025-03-15')
  ON CONFLICT (client_id, relatienummer) DO NOTHING;

-- IR: Contactgegevens (client)
INSERT INTO contactgegevens (contactgegevens_id, client_id)
  VALUES ('a0000002-0006-4000-a000-000000000010', 'a0000002-0001-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- IR: Adres (7511 JH Enschede)
INSERT INTO adres (adres_id, contactgegevens_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, landcode, ingangsdatum)
  VALUES ('a0000002-0007-4000-a000-000000000010', 'a0000002-0006-4000-a000-000000000010', '01', 'De Ruyterlaan', 25, '7511 JH', 'Enschede', 'NL', '2025-03-15');

-- ── Cliënt 3: Mevrouw Bakker (BSN 999990032) — Overbrugging → Verblijf ───
-- Wacht op opname bij voorkeuraanbieder (opname=Nee). Ontvangt MPT als overbrugging bij twee andere aanbieders. CZT bij AGB2 (BRB0049). Geïnspireerd door casus 03A/05A.

-- IR: Client "Mevrouw Bakker"
INSERT INTO client (client_id, bsn, geslacht, geslachtsnaam, voornamen, roepnaam, geboortedatum, leefeenheid, naamgebruik, geheime_client)
  VALUES ('a0000003-0001-4000-a000-000000000010', '999990032', '2', 'Bakker', 'Elisabeth', 'Lies', '1948-11-05', '3', '1', '2')
  ON CONFLICT (bsn) DO NOTHING;

-- IR: WlzIndicatie (besluit 403)
INSERT INTO wlz_indicatie (wlz_indicatie_id, client_id, bsn, besluitnummer, soort_wlz_indicatie, afgiftedatum, ingangsdatum, initieel_verantwoordelijk_zorgkantoor)
  VALUES ('a0000003-0002-4000-a000-000000000010', 'a0000003-0001-4000-a000-000000000010', '999990032', 403, '1', '2025-03-01', '2025-03-15', '5515')
  ON CONFLICT (client_id, besluitnummer) DO NOTHING;

-- IR: Grondslag 01 (Somatisch)
INSERT INTO grondslag (grondslag_id, wlz_indicatie_id, grondslag, volgorde)
  VALUES ('a0000003-0003-4000-a000-000000000010', 'a0000003-0002-4000-a000-000000000010', '01', 1)
  ON CONFLICT DO NOTHING;

-- IR: ZZP 754 (5VV)
INSERT INTO geindiceerd_zorgzwaartepakket (geindiceerd_zzp_id, wlz_indicatie_id, zzp_code, ingangsdatum, financiering)
  VALUES ('a0000003-0004-4000-a000-000000000010', 'a0000003-0002-4000-a000-000000000010', '754', '2025-03-15', '1')
  ON CONFLICT DO NOTHING;

-- IR: Contactgegevens (client)
INSERT INTO contactgegevens (contactgegevens_id, client_id)
  VALUES ('a0000003-0006-4000-a000-000000000010', 'a0000003-0001-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- IR: Adres (9723 AB Groningen)
INSERT INTO adres (adres_id, contactgegevens_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, landcode, ingangsdatum)
  VALUES ('a0000003-0007-4000-a000-000000000010', 'a0000003-0006-4000-a000-000000000010', '01', 'Winschoterdiep', 70, '9723 AB', 'Groningen', 'NL', '2025-03-15');

-- ── Cliënt 4: De heer Özdemir (BSN 999990044) — Overdracht ───────────────
-- Cliënt verhuist van Amsterdam (ZK 5515) naar Nijmegen (ZK 5508). Oude toewijzing ingetrokken per dag vóór overdrachtdatum (BRB0055). DH bij ZA2 na overdracht (BRB0034).

-- IR: Client "De heer Özdemir"
INSERT INTO client (client_id, bsn, geslacht, geslachtsnaam, voornamen, roepnaam, geboortedatum, leefeenheid, naamgebruik, geheime_client)
  VALUES ('a0000004-0001-4000-a000-000000000010', '999990044', '1', 'Özdemir', 'Mehmet', 'Mehmet', '1960-06-30', '1', '1', '2')
  ON CONFLICT (bsn) DO NOTHING;

-- IR: WlzIndicatie (besluit 404)
INSERT INTO wlz_indicatie (wlz_indicatie_id, client_id, bsn, besluitnummer, soort_wlz_indicatie, afgiftedatum, ingangsdatum, initieel_verantwoordelijk_zorgkantoor)
  VALUES ('a0000004-0002-4000-a000-000000000010', 'a0000004-0001-4000-a000-000000000010', '999990044', 404, '1', '2025-03-01', '2025-03-15', '5515')
  ON CONFLICT (client_id, besluitnummer) DO NOTHING;

-- IR: Grondslag 02 (Psychogeriatrisch)
INSERT INTO grondslag (grondslag_id, wlz_indicatie_id, grondslag, volgorde)
  VALUES ('a0000004-0003-4000-a000-000000000010', 'a0000004-0002-4000-a000-000000000010', '02', 1)
  ON CONFLICT DO NOTHING;

-- IR: ZZP 754 (5VV)
INSERT INTO geindiceerd_zorgzwaartepakket (geindiceerd_zzp_id, wlz_indicatie_id, zzp_code, ingangsdatum, financiering)
  VALUES ('a0000004-0004-4000-a000-000000000010', 'a0000004-0002-4000-a000-000000000010', '754', '2025-03-15', '1')
  ON CONFLICT DO NOTHING;

-- IR: ContactPersoon (soort_relatie=16)
INSERT INTO contact_persoon (contact_persoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum)
  VALUES ('a0000004-0005-4000-a000-000000000010', 'a0000004-0001-4000-a000-000000000010', 1, 1, '16', 'Testcontact', 'Jan', '2025-03-15')
  ON CONFLICT (client_id, relatienummer) DO NOTHING;

-- IR: Contactgegevens (client)
INSERT INTO contactgegevens (contactgegevens_id, client_id)
  VALUES ('a0000004-0006-4000-a000-000000000010', 'a0000004-0001-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- IR: Adres (1014 AG Amsterdam)
INSERT INTO adres (adres_id, contactgegevens_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, landcode, ingangsdatum)
  VALUES ('a0000004-0007-4000-a000-000000000010', 'a0000004-0006-4000-a000-000000000010', '01', 'Molenwerf', 2, '1014 AG', 'Amsterdam', 'NL', '2025-03-15');

-- IR: Adres na verhuizing (6503 HZ Nijmegen)
INSERT INTO adres (adres_id, contactgegevens_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, landcode, ingangsdatum)
  VALUES ('a0000004-0007-4000-a000-000000000020', 'a0000004-0006-4000-a000-000000000010', '02', 'Postbus', 30374, '6503 HZ', 'Nijmegen', 'NL', '2025-06-01');

-- ── Cliënt 5: Mevrouw Pieters (BSN 999990056) — Uitgebreid (veel relaties) ───
-- Uitgebreide cliënt voor het testen van diepe raadplegingen: meerdere grondslagen, ZZP's, contactpersonen, beperkingen, stoornissen.

-- IR: Client "Mevrouw Pieters"
INSERT INTO client (client_id, bsn, geslacht, geslachtsnaam, voornamen, roepnaam, geboortedatum, leefeenheid, naamgebruik, geheime_client)
  VALUES ('a0000005-0001-4000-a000-000000000010', '999990056', '2', 'Pieters', 'Maria Johanna', 'Riet', '1943-01-19', '6', '1', '2')
  ON CONFLICT (bsn) DO NOTHING;

-- IR: WlzIndicatie (besluit 405)
INSERT INTO wlz_indicatie (wlz_indicatie_id, client_id, bsn, besluitnummer, soort_wlz_indicatie, afgiftedatum, ingangsdatum, initieel_verantwoordelijk_zorgkantoor)
  VALUES ('a0000005-0002-4000-a000-000000000010', 'a0000005-0001-4000-a000-000000000010', '999990056', 405, '1', '2025-03-01', '2025-03-15', '5515')
  ON CONFLICT (client_id, besluitnummer) DO NOTHING;

-- IR: Grondslag 05 (Verstandelijke handicap)
INSERT INTO grondslag (grondslag_id, wlz_indicatie_id, grondslag, volgorde)
  VALUES ('a0000005-0003-4000-a000-000000000010', 'a0000005-0002-4000-a000-000000000010', '05', 1)
  ON CONFLICT DO NOTHING;

-- IR: Grondslag 01 (Somatisch)
INSERT INTO grondslag (grondslag_id, wlz_indicatie_id, grondslag, volgorde)
  VALUES ('a0000005-0003-4000-a000-000000000020', 'a0000005-0002-4000-a000-000000000010', '01', 2)
  ON CONFLICT DO NOTHING;

-- IR: Grondslag 04 (Lichamelijke handicap)
INSERT INTO grondslag (grondslag_id, wlz_indicatie_id, grondslag, volgorde)
  VALUES ('a0000005-0003-4000-a000-000000000030', 'a0000005-0002-4000-a000-000000000010', '04', 3)
  ON CONFLICT DO NOTHING;

-- IR: ZZP 810 (6VG)
INSERT INTO geindiceerd_zorgzwaartepakket (geindiceerd_zzp_id, wlz_indicatie_id, zzp_code, ingangsdatum, financiering)
  VALUES ('a0000005-0004-4000-a000-000000000010', 'a0000005-0002-4000-a000-000000000010', '810', '2025-03-15', '1')
  ON CONFLICT DO NOTHING;

-- IR: ZZP 754 (5VV): tweede pakket
INSERT INTO geindiceerd_zorgzwaartepakket (geindiceerd_zzp_id, wlz_indicatie_id, zzp_code, ingangsdatum, financiering)
  VALUES ('a0000005-0004-4000-a000-000000000020', 'a0000005-0002-4000-a000-000000000010', '754', '2025-03-15', '1')
  ON CONFLICT DO NOTHING;

-- IR: ContactPersoon (soort_relatie=12)
INSERT INTO contact_persoon (contact_persoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum, geboortedatum)
  VALUES ('a0000005-0005-4000-a000-000000000010', 'a0000005-0001-4000-a000-000000000010', 1, 1, '12', 'Testcontact', 'Jan', '2025-03-15', '1955-06-15')
  ON CONFLICT (client_id, relatienummer) DO NOTHING;

-- IR: ContactPersoon 2 (soort_relatie=10 Ouder)
INSERT INTO contact_persoon (contact_persoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum)
  VALUES ('a0000005-0005-4000-a000-000000000020', 'a0000005-0001-4000-a000-000000000010', 2, 2, '10', 'Pieters-Bakker', 'Johanna', '2025-03-15')
  ON CONFLICT (client_id, relatienummer) DO NOTHING;

-- IR: Contactgegevens (client)
INSERT INTO contactgegevens (contactgegevens_id, client_id)
  VALUES ('a0000005-0006-4000-a000-000000000010', 'a0000005-0001-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- IR: Adres (3119 XT Schiedam)
INSERT INTO adres (adres_id, contactgegevens_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, landcode, ingangsdatum)
  VALUES ('a0000005-0007-4000-a000-000000000010', 'a0000005-0006-4000-a000-000000000010', '01', '''s-Gravelandseweg', 555, '3119 XT', 'Schiedam', 'NL', '2025-03-15');

-- IR: Beperking (categorie=1)
INSERT INTO beperking (beperking_id, wlz_indicatie_id, categorie, duur)
  VALUES ('a0000005-0008-4000-a000-000000000010', 'a0000005-0002-4000-a000-000000000010', '1', '1')
  ON CONFLICT DO NOTHING;

-- IR: BeperkingScore
INSERT INTO beperking_score (beperking_score_id, beperking_id, beperking_vraag, beperking_score)
  VALUES ('a0000005-0009-4000-a000-000000000010', 'a0000005-0008-4000-a000-000000000010', '1', '3')
  ON CONFLICT DO NOTHING;

-- IR: Stoornis (grondslag=05). diagnoseCodelijst 021 = ICF (COD392); ziektebeeldStoornis
-- b117 = Intellectuele functies (COD925, gekoppeld aan 021 via IRI0004/IRG0011).
INSERT INTO stoornis (stoornis_id, wlz_indicatie_id, grondslag, diagnose_codelijst, ziektebeeld_stoornis)
  VALUES ('a0000005-0010-4000-a000-000000000010', 'a0000005-0002-4000-a000-000000000010', '05', '021', 'b117')
  ON CONFLICT DO NOTHING;

-- IR: StoornisScore (hoort bij de WlzIndicatie, zie Stoornis score.wlzIndicatieID)
INSERT INTO stoornis_score (stoornis_score_id, wlz_indicatie_id, stoornis_vraag, stoornis_score)
  VALUES ('a0000005-0011-4000-a000-000000000010', 'a0000005-0002-4000-a000-000000000010', '1', '2')
  ON CONFLICT DO NOTHING;

-- ── Cliënt 6: De heer De Groot (BSN 999990068) — Historisch (einddatum) ───
-- Afgelopen indicatie en beëindigde bemiddeling. DH met einddatum (BRB0048). Voor het testen van datum-filters en historische raadplegingen.

-- IR: Client "De heer De Groot"
INSERT INTO client (client_id, bsn, geslacht, geslachtsnaam, voornamen, roepnaam, geboortedatum, leefeenheid, naamgebruik, geheime_client)
  VALUES ('a0000006-0001-4000-a000-000000000010', '999990068', '1', 'De Groot', 'Willem', 'Wim', '1938-12-01', '1', '1', '2')
  ON CONFLICT (bsn) DO NOTHING;

-- IR: WlzIndicatie (besluit 406)
INSERT INTO wlz_indicatie (wlz_indicatie_id, client_id, bsn, besluitnummer, soort_wlz_indicatie, afgiftedatum, ingangsdatum, einddatum, initieel_verantwoordelijk_zorgkantoor)
  VALUES ('a0000006-0002-4000-a000-000000000010', 'a0000006-0001-4000-a000-000000000010', '999990068', 406, '1', '2022-01-15', '2022-02-01', :'seed_einddatum', '5515')
  ON CONFLICT (client_id, besluitnummer) DO NOTHING;

-- IR: Grondslag 02 (Psychogeriatrisch)
INSERT INTO grondslag (grondslag_id, wlz_indicatie_id, grondslag, volgorde)
  VALUES ('a0000006-0003-4000-a000-000000000010', 'a0000006-0002-4000-a000-000000000010', '02', 1)
  ON CONFLICT DO NOTHING;

-- IR: ZZP 754 (5VV)
INSERT INTO geindiceerd_zorgzwaartepakket (geindiceerd_zzp_id, wlz_indicatie_id, zzp_code, ingangsdatum, financiering, einddatum)
  VALUES ('a0000006-0004-4000-a000-000000000010', 'a0000006-0002-4000-a000-000000000010', '754', '2022-02-01', '1', :'seed_einddatum')
  ON CONFLICT DO NOTHING;

-- IR: Contactgegevens (client)
INSERT INTO contactgegevens (contactgegevens_id, client_id)
  VALUES ('a0000006-0006-4000-a000-000000000010', 'a0000006-0001-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- IR: Adres (8000 AJ Zwolle)
INSERT INTO adres (adres_id, contactgegevens_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, landcode, ingangsdatum)
  VALUES ('a0000006-0007-4000-a000-000000000010', 'a0000006-0006-4000-a000-000000000010', '01', 'Postbus', 383, '8000 AJ', 'Zwolle', 'NL', '2022-02-01');

-- ── Cliënt 7: Mevrouw Visser (BSN 999990081) — Zorgkantoor in een andere regio ─
-- Woont in Amsterdam (verantwoordelijk zorgkantoor 5515); de zorgaanbieder heeft een contract met
-- Nijmegen, dus uitvoerend zorgkantoor 5508 (Bemiddelingspecificatie.uitvoerendZorgkantoor, BRB0070).
-- 5508 krijgt toegang alleen via IRA0002 (indicatie) en LRA0001 (levering).

-- IR: Client "Mevrouw Visser"
INSERT INTO client (client_id, bsn, geslacht, geslachtsnaam, voornamen, roepnaam, geboortedatum, leefeenheid, naamgebruik, geheime_client)
  VALUES ('a0000007-0001-4000-a000-000000000010', '999990081', '2', 'Visser', 'Johanna', 'Jo', '1949-04-22', '1', '1', '2')
  ON CONFLICT (bsn) DO NOTHING;

-- IR: WlzIndicatie (besluit 407)
INSERT INTO wlz_indicatie (wlz_indicatie_id, client_id, bsn, besluitnummer, soort_wlz_indicatie, afgiftedatum, ingangsdatum, initieel_verantwoordelijk_zorgkantoor)
  VALUES ('a0000007-0002-4000-a000-000000000010', 'a0000007-0001-4000-a000-000000000010', '999990081', 407, '1', '2025-03-01', '2025-03-15', '5515')
  ON CONFLICT (client_id, besluitnummer) DO NOTHING;

-- IR: Grondslag 02 (Psychogeriatrisch)
INSERT INTO grondslag (grondslag_id, wlz_indicatie_id, grondslag, volgorde)
  VALUES ('a0000007-0003-4000-a000-000000000010', 'a0000007-0002-4000-a000-000000000010', '02', 1)
  ON CONFLICT DO NOTHING;

-- IR: ZZP 754 (5VV)
INSERT INTO geindiceerd_zorgzwaartepakket (geindiceerd_zzp_id, wlz_indicatie_id, zzp_code, ingangsdatum, financiering)
  VALUES ('a0000007-0004-4000-a000-000000000010', 'a0000007-0002-4000-a000-000000000010', '754', '2025-03-15', '1')
  ON CONFLICT DO NOTHING;

-- IR: ContactPersoon (soort_relatie=16)
INSERT INTO contact_persoon (contact_persoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum)
  VALUES ('a0000007-0005-4000-a000-000000000010', 'a0000007-0001-4000-a000-000000000010', 1, 1, '16', 'Testcontact', 'Jan', '2025-03-15')
  ON CONFLICT (client_id, relatienummer) DO NOTHING;

-- IR: Contactgegevens (client)
INSERT INTO contactgegevens (contactgegevens_id, client_id)
  VALUES ('a0000007-0006-4000-a000-000000000010', 'a0000007-0001-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- IR: Adres (1015 DZ Amsterdam)
INSERT INTO adres (adres_id, contactgegevens_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, landcode, ingangsdatum)
  VALUES ('a0000007-0007-4000-a000-000000000010', 'a0000007-0006-4000-a000-000000000010', '01', 'Prinsengracht', 100, '1015 DZ', 'Amsterdam', 'NL', '2025-03-15');
