-- ═══════════════════════════════════════════════════════════════════
-- Testdata laden: Bemiddelingsregister (BR, bronhouder zorgkantoor)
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

-- BR: Client "Mevrouw De Vries" (uzovi=5515)
INSERT INTO client (client_id, bsn, leefeenheid, uzovi)
  VALUES ('a0000001-0020-4000-a000-000000000010', '999990019', '1', '5515')
  ON CONFLICT (bsn, uzovi) DO NOTHING;

-- BR: Bemiddeling
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('a0000001-0021-4000-a000-000000000010', 'a0000001-0020-4000-a000-000000000010', 'a0000001-0002-4000-a000-000000000010', '5515', '2025-03-01')
  ON CONFLICT DO NOTHING;

-- BR: Bemiddelingspecificatie (Verblijf, 100%, 12345678)
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('a0000001-0022-4000-a000-000000000010', 'a0000001-0021-4000-a000-000000000010', '4', '754', '2025-03-15', '12345678', '5515', :'seed_moment'::timestamptz, 10000, '1', '1');

-- BR: Regiehouder (12345678, regierol=2)
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('a0000001-0025-4000-a000-000000000010', 'a0000001-0021-4000-a000-000000000010', '12345678', '2', '2025-03-15');

-- BR: Contactpersoon (soort_relatie=16)
INSERT INTO contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum)
  VALUES ('a0000001-0026-4000-a000-000000000010', 'a0000001-0020-4000-a000-000000000010', 1, 1, '16', 'Testcontact', 'Jan', '2025-03-15')
  ON CONFLICT (client_id, relatienummer) DO NOTHING;

-- BR: Contactgegevens contactpersoon 1
INSERT INTO contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000001-0028-4000-a000-000000000010', 'a0000001-0026-4000-a000-000000000010', '02', 'Molenwerf', 2, '1014 AG', 'Amsterdam', 'NL', '0698765432', '2025-03-15');

-- BR: Contactgegevens cliënt (1014 AG)
INSERT INTO contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000001-0027-4000-a000-000000000010', 'a0000001-0020-4000-a000-000000000010', '02', 'Molenwerf', 2, '1014 AG', 'Amsterdam', 'NL', '0612345678', '2025-03-15');

-- ── Cliënt 2: De heer Jansen (BSN 999990020) — MPT: meerdere aanbieders ───
-- MPT geleverd door twee aanbieders: 60% bij ZA1, 40% dagbesteding bij ZA2. Geïnspireerd door casus 10A (ketentestplan).

-- BR: Client "De heer Jansen" (uzovi=5515)
INSERT INTO client (client_id, bsn, leefeenheid, uzovi)
  VALUES ('a0000002-0020-4000-a000-000000000010', '999990020', '1', '5515')
  ON CONFLICT (bsn, uzovi) DO NOTHING;

-- BR: Bemiddeling
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('a0000002-0021-4000-a000-000000000010', 'a0000002-0020-4000-a000-000000000010', 'a0000002-0002-4000-a000-000000000010', '5515', '2025-03-01')
  ON CONFLICT DO NOTHING;

-- BR: Bemiddelingspecificatie (MPT, 60%, 12345678)
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('a0000002-0022-4000-a000-000000000010', 'a0000002-0021-4000-a000-000000000010', '7', '808', '2025-03-15', '12345678', '5515', :'seed_moment'::timestamptz, 6000, '1');

-- BR: Bemiddelingspecificatie (MPT, 40%, 87654321; contract met Nijmegen → uitvoerend 5508)
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('a0000002-0022-4000-a000-000000000020', 'a0000002-0021-4000-a000-000000000010', '7', '808', '2025-03-15', '87654321', '5508', :'seed_moment'::timestamptz, 4000, '1');

-- BR: Regiehouder (12345678, regierol=1)
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('a0000002-0025-4000-a000-000000000010', 'a0000002-0021-4000-a000-000000000010', '12345678', '1', '2025-03-15');

-- BR: Contactpersoon (soort_relatie=10)
INSERT INTO contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum)
  VALUES ('a0000002-0026-4000-a000-000000000010', 'a0000002-0020-4000-a000-000000000010', 1, 1, '10', 'Testcontact', 'Jan', '2025-03-15')
  ON CONFLICT (client_id, relatienummer) DO NOTHING;

-- BR: Contactgegevens contactpersoon 1
INSERT INTO contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000002-0028-4000-a000-000000000010', 'a0000002-0026-4000-a000-000000000010', '02', 'De Ruyterlaan', 25, '7511 JH', 'Enschede', 'NL', '0698765432', '2025-03-15');

-- BR: Contactgegevens cliënt (7511 JH)
INSERT INTO contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000002-0027-4000-a000-000000000010', 'a0000002-0020-4000-a000-000000000010', '02', 'De Ruyterlaan', 25, '7511 JH', 'Enschede', 'NL', '0612345678', '2025-03-15');

-- ── Cliënt 3: Mevrouw Bakker (BSN 999990032) — Overbrugging → Verblijf ───
-- Wacht op opname bij voorkeuraanbieder (opname=Nee). Ontvangt MPT als overbrugging bij twee andere aanbieders. CZT bij AGB2 (BRB0049). Geïnspireerd door casus 03A/05A.

-- BR: Client "Mevrouw Bakker" (uzovi=5515)
INSERT INTO client (client_id, bsn, leefeenheid, uzovi)
  VALUES ('a0000003-0020-4000-a000-000000000010', '999990032', '3', '5515')
  ON CONFLICT (bsn, uzovi) DO NOTHING;

-- BR: Bemiddeling
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('a0000003-0021-4000-a000-000000000010', 'a0000003-0020-4000-a000-000000000010', 'a0000003-0002-4000-a000-000000000010', '5515', '2025-03-01')
  ON CONFLICT DO NOTHING;

-- BR: Bemiddelingspecificatie (Verblijf (wachtlijst), 100%, 12345678)
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('a0000003-0022-4000-a000-000000000010', 'a0000003-0021-4000-a000-000000000010', '4', '754', '2025-03-15', '12345678', '5515', :'seed_moment'::timestamptz, 10000, '2', '1');

-- BR: Bemiddelingspecificatie (MPT, 60%, overbrugging, 87654321)
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing, toewijzing_einddatum)
  VALUES ('a0000003-0022-4000-a000-000000000020', 'a0000003-0021-4000-a000-000000000010', '7', '754', '2025-03-15', '87654321', '5515', :'seed_moment'::timestamptz, 6000, '3', '2027-12-31');

-- BR: Bemiddelingspecificatie (MPT, 40%, overbrugging, 11223344)
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing, toewijzing_einddatum)
  VALUES ('a0000003-0022-4000-a000-000000000030', 'a0000003-0021-4000-a000-000000000010', '7', '754', '2025-03-15', '11223344', '5515', :'seed_moment'::timestamptz, 4000, '3', '2027-12-31');

-- BR: Regiehouder (87654321, CZT)
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('a0000003-0025-4000-a000-000000000010', 'a0000003-0021-4000-a000-000000000010', '87654321', '1', '2025-03-15');

-- BR: Regiehouder (12345678, DH)
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('a0000003-0025-4000-a000-000000000020', 'a0000003-0021-4000-a000-000000000010', '12345678', '2', '2025-03-15');

-- BR: Contactgegevens cliënt (9723 AB)
INSERT INTO contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000003-0027-4000-a000-000000000010', 'a0000003-0020-4000-a000-000000000010', '02', 'Winschoterdiep', 70, '9723 AB', 'Groningen', 'NL', '0612345678', '2025-03-15');

-- ── Cliënt 4: De heer Özdemir (BSN 999990044) — Overdracht ───────────────
-- Cliënt verhuist van Amsterdam (ZK 5515) naar Nijmegen (ZK 5508). Oude toewijzing ingetrokken per dag vóór overdrachtdatum (BRB0055). DH bij ZA2 na overdracht (BRB0034).

-- BR: Client "De heer Özdemir" (uzovi=5515)
INSERT INTO client (client_id, bsn, leefeenheid, uzovi)
  VALUES ('a0000004-0020-4000-a000-000000000010', '999990044', '1', '5515')
  ON CONFLICT (bsn, uzovi) DO NOTHING;

-- BR: Bemiddeling
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('a0000004-0021-4000-a000-000000000010', 'a0000004-0020-4000-a000-000000000010', 'a0000004-0002-4000-a000-000000000010', '5515', '2025-03-01')
  ON CONFLICT DO NOTHING;

-- BR: Bemiddelingspecificatie (Verblijf, 100%, 12345678)
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing, toewijzing_einddatum, reden_intrekking)
  VALUES ('a0000004-0022-4000-a000-000000000010', 'a0000004-0021-4000-a000-000000000010', '4', '754', '2025-03-15', '12345678', '5515', :'seed_moment'::timestamptz, 10000, '1', '1', '2025-05-31', '8');

-- BR: Bemiddelingspecificatie (nieuwe aanbieder na overdracht)
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('a0000004-0022-4000-a000-000000000020', 'a0000004-0021-4000-a000-000000000010', '4', '754', '2025-06-01', '87654321', '5515', :'seed_moment'::timestamptz, 10000, '1', '1');

-- BR: Overdracht
INSERT INTO overdracht (overdracht_id, bemiddeling_id, verantwoordelijk_zorgkantoor, vaststelling_moment, overdrachtdatum, verhuisdatum)
  VALUES ('a0000004-0023-4000-a000-000000000010', 'a0000004-0021-4000-a000-000000000010', '5508', :'seed_moment'::timestamptz, '2025-06-01', '2025-06-01');

-- BR: Overdrachtspecificatie
INSERT INTO overdrachtspecificatie (overdrachtspecificatie_id, bemiddelingspecificatie_id, overdracht_id, leveringsstatus, oorspronkelijke_toewijzing_einddatum)
  VALUES ('a0000004-0024-4000-a000-000000000010', 'a0000004-0022-4000-a000-000000000010', 'a0000004-0023-4000-a000-000000000010', '5', '2025-05-31')
  ON CONFLICT DO NOTHING;

-- BR: Regiehouder (87654321, DH)
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('a0000004-0025-4000-a000-000000000010', 'a0000004-0021-4000-a000-000000000010', '87654321', '2', '2025-06-01');

-- BR: Contactpersoon (soort_relatie=16)
INSERT INTO contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum)
  VALUES ('a0000004-0026-4000-a000-000000000010', 'a0000004-0020-4000-a000-000000000010', 1, 1, '16', 'Testcontact', 'Jan', '2025-03-15')
  ON CONFLICT (client_id, relatienummer) DO NOTHING;

-- BR: Contactgegevens contactpersoon 1
INSERT INTO contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000004-0028-4000-a000-000000000010', 'a0000004-0026-4000-a000-000000000010', '02', 'Molenwerf', 2, '1014 AG', 'Amsterdam', 'NL', '0698765432', '2025-03-15');

-- BR: Contactgegevens cliënt (1014 AG)
INSERT INTO contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000004-0027-4000-a000-000000000010', 'a0000004-0020-4000-a000-000000000010', '02', 'Molenwerf', 2, '1014 AG', 'Amsterdam', 'NL', '0612345678', '2025-03-15');

-- BR: Contactgegevens na verhuizing (6503 HZ Nijmegen)
INSERT INTO contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000004-0027-4000-a000-000000000020', 'a0000004-0020-4000-a000-000000000010', '02', 'Postbus', 30374, '6503 HZ', 'Nijmegen', 'NL', '0612345678', '2025-06-01');

-- ── Cliënt 5: Mevrouw Pieters (BSN 999990056) — Uitgebreid (veel relaties) ───
-- Uitgebreide cliënt voor het testen van diepe raadplegingen: meerdere grondslagen, ZZP's, contactpersonen, beperkingen, stoornissen.

-- BR: Client "Mevrouw Pieters" (uzovi=5515)
INSERT INTO client (client_id, bsn, leefeenheid, uzovi)
  VALUES ('a0000005-0020-4000-a000-000000000010', '999990056', '6', '5515')
  ON CONFLICT (bsn, uzovi) DO NOTHING;

-- BR: Bemiddeling
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('a0000005-0021-4000-a000-000000000010', 'a0000005-0020-4000-a000-000000000010', 'a0000005-0002-4000-a000-000000000010', '5515', '2025-03-01')
  ON CONFLICT DO NOTHING;

-- BR: Bemiddelingspecificatie (MPT, 60%, 12345678)
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('a0000005-0022-4000-a000-000000000010', 'a0000005-0021-4000-a000-000000000010', '7', '810', '2025-03-15', '12345678', '5515', :'seed_moment'::timestamptz, 6000, '1');

-- BR: Bemiddelingspecificatie (MPT, 40%, 87654321)
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('a0000005-0022-4000-a000-000000000020', 'a0000005-0021-4000-a000-000000000010', '7', '810', '2025-03-15', '87654321', '5515', :'seed_moment'::timestamptz, 4000, '1');

-- BR: Regiehouder (12345678, regierol=1)
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('a0000005-0025-4000-a000-000000000010', 'a0000005-0021-4000-a000-000000000010', '12345678', '1', '2025-03-15');

-- BR: Contactpersoon (soort_relatie=12)
INSERT INTO contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum, geboortedatum)
  VALUES ('a0000005-0026-4000-a000-000000000010', 'a0000005-0020-4000-a000-000000000010', 1, 1, '12', 'Testcontact', 'Jan', '2025-03-15', '1955-06-15')
  ON CONFLICT (client_id, relatienummer) DO NOTHING;

-- BR: Contactgegevens contactpersoon 1
INSERT INTO contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000005-0028-4000-a000-000000000010', 'a0000005-0026-4000-a000-000000000010', '02', '''s-Gravelandseweg', 555, '3119 XT', 'Schiedam', 'NL', '0698765432', '2025-03-15');

-- BR: Contactpersoon 2 (soort_relatie=10 Ouder)
INSERT INTO contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum)
  VALUES ('a0000005-0026-4000-a000-000000000020', 'a0000005-0020-4000-a000-000000000010', 2, 2, '10', 'Pieters-Bakker', 'Johanna', '2025-03-15')
  ON CONFLICT (client_id, relatienummer) DO NOTHING;

-- BR: Contactgegevens contactpersoon 2
INSERT INTO contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000005-0028-4000-a000-000000000020', 'a0000005-0026-4000-a000-000000000020', '02', '''s-Gravelandseweg', 555, '3119 XT', 'Schiedam', 'NL', '0687654321', '2025-03-15');

-- BR: Contactgegevens cliënt (3119 XT)
INSERT INTO contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000005-0027-4000-a000-000000000010', 'a0000005-0020-4000-a000-000000000010', '02', '''s-Gravelandseweg', 555, '3119 XT', 'Schiedam', 'NL', '0612345678', '2025-03-15');

-- ── Cliënt 6: De heer De Groot (BSN 999990068) — Historisch (einddatum) ───
-- Afgelopen indicatie en beëindigde bemiddeling. DH met einddatum (BRB0048). Voor het testen van datum-filters en historische raadplegingen.

-- BR: Client "De heer De Groot" (uzovi=5515)
INSERT INTO client (client_id, bsn, leefeenheid, uzovi)
  VALUES ('a0000006-0020-4000-a000-000000000010', '999990068', '1', '5515')
  ON CONFLICT (bsn, uzovi) DO NOTHING;

-- BR: Bemiddeling
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, verantwoordelijkheid_einddatum)
  VALUES ('a0000006-0021-4000-a000-000000000010', 'a0000006-0020-4000-a000-000000000010', 'a0000006-0002-4000-a000-000000000010', '5515', '2022-01-15', :'seed_einddatum')
  ON CONFLICT DO NOTHING;

-- BR: Bemiddelingspecificatie (Verblijf, 100%, 12345678)
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing, toewijzing_einddatum)
  VALUES ('a0000006-0022-4000-a000-000000000010', 'a0000006-0021-4000-a000-000000000010', '4', '754', '2022-02-01', '12345678', '5515', :'seed_moment'::timestamptz, 10000, '1', '1', :'seed_einddatum');

-- BR: Regiehouder (12345678, DH)
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, einddatum)
  VALUES ('a0000006-0025-4000-a000-000000000010', 'a0000006-0021-4000-a000-000000000010', '12345678', '2', '2022-02-01', :'seed_einddatum');

-- BR: Contactgegevens cliënt (8000 AJ)
INSERT INTO contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000006-0027-4000-a000-000000000010', 'a0000006-0020-4000-a000-000000000010', '02', 'Postbus', 383, '8000 AJ', 'Zwolle', 'NL', '0612345678', '2022-02-01');

-- ── Cliënt 7: Mevrouw Visser (BSN 999990081) — Zorgkantoor in een andere regio ─
-- Woont in Amsterdam (verantwoordelijk zorgkantoor 5515); de zorgaanbieder heeft een contract met
-- Nijmegen, dus uitvoerend zorgkantoor 5508 (Bemiddelingspecificatie.uitvoerendZorgkantoor, BRB0070).
-- 5508 krijgt toegang alleen via IRA0002 (indicatie) en LRA0001 (levering).

-- BR: Client "Mevrouw Visser" (uzovi=5515)
INSERT INTO client (client_id, bsn, leefeenheid, uzovi)
  VALUES ('a0000007-0020-4000-a000-000000000010', '999990081', '1', '5515')
  ON CONFLICT (bsn, uzovi) DO NOTHING;

-- BR: Bemiddeling
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('a0000007-0021-4000-a000-000000000010', 'a0000007-0020-4000-a000-000000000010', 'a0000007-0002-4000-a000-000000000010', '5515', '2025-03-01')
  ON CONFLICT DO NOTHING;

-- BR: Bemiddelingspecificatie (Verblijf, 100%, 11223344)
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('a0000007-0022-4000-a000-000000000010', 'a0000007-0021-4000-a000-000000000010', '4', '754', '2025-03-15', '11223344', '5508', :'seed_moment'::timestamptz, 10000, '1', '1');

-- BR: Regiehouder (11223344, regierol=2)
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('a0000007-0025-4000-a000-000000000010', 'a0000007-0021-4000-a000-000000000010', '11223344', '2', '2025-03-15');

-- BR: Contactpersoon (soort_relatie=16)
INSERT INTO contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum)
  VALUES ('a0000007-0026-4000-a000-000000000010', 'a0000007-0020-4000-a000-000000000010', 1, 1, '16', 'Testcontact', 'Jan', '2025-03-15')
  ON CONFLICT (client_id, relatienummer) DO NOTHING;

-- BR: Contactgegevens contactpersoon 1
INSERT INTO contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000007-0028-4000-a000-000000000010', 'a0000007-0026-4000-a000-000000000010', '02', 'Prinsengracht', 100, '1015 DZ', 'Amsterdam', 'NL', '0698765432', '2025-03-15');

-- BR: Contactgegevens cliënt (1015 DZ)
INSERT INTO contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum)
  VALUES ('a0000007-0027-4000-a000-000000000010', 'a0000007-0020-4000-a000-000000000010', '02', 'Prinsengracht', 100, '1015 DZ', 'Amsterdam', 'NL', '0611223344', '2025-03-15');
