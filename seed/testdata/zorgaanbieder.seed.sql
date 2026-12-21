-- ═══════════════════════════════════════════════════════════════════
-- Testdata laden: Zorgaanbieder-portaal (lokale DB + caches)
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

-- ZA(12345678): br_cache_client
INSERT INTO br_cache_client (client_id, bsn, leefeenheid, agb_code)
  VALUES ('a0000001-0020-4000-a000-000000000010', '999990019', '1', '12345678')
  ON CONFLICT (client_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_bemiddeling
INSERT INTO br_cache_bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, agb_code)
  VALUES ('a0000001-0021-4000-a000-000000000010', 'a0000001-0020-4000-a000-000000000010', 'a0000001-0002-4000-a000-000000000010', '5515', '2025-03-01', '12345678')
  ON CONFLICT (bemiddeling_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_spec (primair)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, opname, agb_code)
  VALUES ('a0000001-0022-4000-a000-000000000010', 'a0000001-0021-4000-a000-000000000010', '4', '754', '12345678', '5515', :'seed_moment'::timestamptz, '2025-03-15', '1', 10000, '1', '12345678')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_regiehouder
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000001-0025-4000-a000-000000000010', 'a0000001-0021-4000-a000-000000000010', '12345678', '2', '2025-03-15', '12345678')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactpersoon
INSERT INTO br_cache_contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum, agb_code)
  VALUES ('a0000001-0026-4000-a000-000000000010', 'a0000001-0020-4000-a000-000000000010', 1, 1, '16', 'Testcontact', 'Jan', '2025-03-15', '12345678')
  ON CONFLICT (contactpersoon_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactgegevens (CP1)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000001-0028-4000-a000-000000000010', 'a0000001-0026-4000-a000-000000000010', '02', 'Molenwerf', 2, '1014 AG', 'Amsterdam', 'NL', '0698765432', '2025-03-15', '12345678')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactgegevens (cliënt)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000001-0027-4000-a000-000000000010', 'a0000001-0020-4000-a000-000000000010', '02', 'Molenwerf', 2, '1014 AG', 'Amsterdam', 'NL', '0612345678', '2025-03-15', '12345678')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(12345678): indicatie_cache
INSERT INTO indicatie_cache (wlz_indicatie_id, bsn, snapshot, agb_code)
  VALUES ('a0000001-0002-4000-a000-000000000010', '999990019', '{"wlzindicatieID":"a0000001-0002-4000-a000-000000000010","bsn":"999990019","besluitnummer":401,"soortWlzindicatie":"1","afgiftedatum":"2025-03-01","ingangsdatum":"2025-03-15","einddatum":null,"meerzorg":null,"initieelVerantwoordelijkZorgkantoor":"5515","vervaldatum":null,"commentaar":null,"client":{"clientID":"a0000001-0001-4000-a000-000000000010","bsn":"999990019","geheimeClient":"2","geboorteDatum":"1952-08-14","geboortedatumGebruik":null,"geslacht":"2","burgerlijkeStaat":null,"geslachtsnaam":"De Vries","voorvoegselGeslachtsnaam":null,"partnernaam":null,"voorvoegselPartnernaam":null,"voornamen":"Anna Maria","roepnaam":"Anna","voorletters":null,"naamGebruik":"1","leefeenheid":"1","agbcodeHuisarts":null,"communicatieVorm":null,"taal":null,"commentaar":null,"contactPersoon":[{"contactPersoonID":"a0000001-0005-4000-a000-000000000010","relatienummer":1,"volgorde":1,"soortRelatie":"16","geslachtsnaam":"Testcontact","voornamen":"Jan","geboorteDatum":null,"ingangsdatum":"2025-03-15"}],"contactGegevens":[{"contactGegevensID":"a0000001-0006-4000-a000-000000000010","adressoort":"01","straatnaam":"Molenwerf","huisnummer":2,"postcode":"1014 AG","plaatsnaam":"Amsterdam","landcode":"NL","ingangsdatum":"2025-03-15"}]},"grondslag":[{"grondslagID":"a0000001-0003-4000-a000-000000000010","grondslag":"02","volgorde":1}],"geindiceerdZorgzwaartepakket":[{"geindiceerdZorgzwaartepakketID":"a0000001-0004-4000-a000-000000000010","zzpCode":"754","ingangsdatum":"2025-03-15","einddatum":null,"financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null}],"stoornis":[],"beperking":[],"stoornisScore":[],"beperkingScore":[],"wzd":null}', '12345678')
  ON CONFLICT (wlz_indicatie_id, agb_code) DO NOTHING;

-- ZA(12345678): za_client LR "Mevrouw De Vries"
INSERT INTO za_client (za_client_id, bsn, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000001-0050-4000-a000-000000000010', '999990019', '12345678', 'GESYNCHRONISEERD', 'a0000001-0040-4000-a000-000000000010')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- ZA(12345678): za_levering (bemspec …000010)
INSERT INTO za_levering (za_levering_id, za_client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor, sync_status, centrale_register_id)
  VALUES ('a0000001-0051-4000-a000-000000000010', 'a0000001-0050-4000-a000-000000000010', 'a0000001-0022-4000-a000-000000000010', '12345678', '5515', '5515', 'GESYNCHRONISEERD', 'a0000001-0041-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): za_leveringperiode (2025-03-18)
INSERT INTO za_leveringperiode (za_leveringperiode_id, za_levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000001-0052-4000-a000-000000000010', 'a0000001-0051-4000-a000-000000000010', '2025-03-18', :'seed_moment'::timestamptz, '2025-03-15', '12345678', 'GESYNCHRONISEERD', 'a0000001-0042-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): za_behandelingperiode (2025-03-18)
INSERT INTO za_behandelingperiode (za_behandelingperiode_id, za_leveringperiode_id, ingangsdatum, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000001-0053-4000-a000-000000000010', 'a0000001-0052-4000-a000-000000000010', '2025-03-18', '12345678', 'GESYNCHRONISEERD', 'a0000001-0043-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ── Cliënt 2: De heer Jansen (BSN 999990020) — MPT: meerdere aanbieders ───
-- MPT geleverd door twee aanbieders: 60% bij ZA1, 40% dagbesteding bij ZA2. Geïnspireerd door casus 10A (ketentestplan).

-- ZA(12345678): br_cache_client
INSERT INTO br_cache_client (client_id, bsn, leefeenheid, agb_code)
  VALUES ('a0000002-0020-4000-a000-000000000010', '999990020', '1', '12345678')
  ON CONFLICT (client_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_bemiddeling
INSERT INTO br_cache_bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, agb_code)
  VALUES ('a0000002-0021-4000-a000-000000000010', 'a0000002-0020-4000-a000-000000000010', 'a0000002-0002-4000-a000-000000000010', '5515', '2025-03-01', '12345678')
  ON CONFLICT (bemiddeling_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_spec (primair)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, agb_code)
  VALUES ('a0000002-0022-4000-a000-000000000010', 'a0000002-0021-4000-a000-000000000010', '7', '808', '12345678', '5515', :'seed_moment'::timestamptz, '2025-03-15', '1', 6000, '12345678')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_spec (extra)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, agb_code)
  VALUES ('a0000002-0022-4000-a000-000000000020', 'a0000002-0021-4000-a000-000000000010', '7', '808', '87654321', '5508', :'seed_moment'::timestamptz, '2025-03-15', '1', 4000, '12345678')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_regiehouder
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000002-0025-4000-a000-000000000010', 'a0000002-0021-4000-a000-000000000010', '12345678', '1', '2025-03-15', '12345678')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactpersoon
INSERT INTO br_cache_contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum, agb_code)
  VALUES ('a0000002-0026-4000-a000-000000000010', 'a0000002-0020-4000-a000-000000000010', 1, 1, '10', 'Testcontact', 'Jan', '2025-03-15', '12345678')
  ON CONFLICT (contactpersoon_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactgegevens (CP1)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000002-0028-4000-a000-000000000010', 'a0000002-0026-4000-a000-000000000010', '02', 'De Ruyterlaan', 25, '7511 JH', 'Enschede', 'NL', '0698765432', '2025-03-15', '12345678')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactgegevens (cliënt)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000002-0027-4000-a000-000000000010', 'a0000002-0020-4000-a000-000000000010', '02', 'De Ruyterlaan', 25, '7511 JH', 'Enschede', 'NL', '0612345678', '2025-03-15', '12345678')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(12345678): indicatie_cache
INSERT INTO indicatie_cache (wlz_indicatie_id, bsn, snapshot, agb_code)
  VALUES ('a0000002-0002-4000-a000-000000000010', '999990020', '{"wlzindicatieID":"a0000002-0002-4000-a000-000000000010","bsn":"999990020","besluitnummer":402,"soortWlzindicatie":"1","afgiftedatum":"2025-03-01","ingangsdatum":"2025-03-15","einddatum":null,"meerzorg":null,"initieelVerantwoordelijkZorgkantoor":"5515","vervaldatum":null,"commentaar":null,"client":{"clientID":"a0000002-0001-4000-a000-000000000010","bsn":"999990020","geheimeClient":"2","geboorteDatum":"1985-03-22","geboortedatumGebruik":null,"geslacht":"1","burgerlijkeStaat":null,"geslachtsnaam":"Jansen","voorvoegselGeslachtsnaam":null,"partnernaam":null,"voorvoegselPartnernaam":null,"voornamen":"Pieter","roepnaam":"Piet","voorletters":null,"naamGebruik":"1","leefeenheid":"1","agbcodeHuisarts":null,"communicatieVorm":null,"taal":null,"commentaar":null,"contactPersoon":[{"contactPersoonID":"a0000002-0005-4000-a000-000000000010","relatienummer":1,"volgorde":1,"soortRelatie":"10","geslachtsnaam":"Testcontact","voornamen":"Jan","geboorteDatum":null,"ingangsdatum":"2025-03-15"}],"contactGegevens":[{"contactGegevensID":"a0000002-0006-4000-a000-000000000010","adressoort":"01","straatnaam":"De Ruyterlaan","huisnummer":25,"postcode":"7511 JH","plaatsnaam":"Enschede","landcode":"NL","ingangsdatum":"2025-03-15"}]},"grondslag":[{"grondslagID":"a0000002-0003-4000-a000-000000000010","grondslag":"05","volgorde":1},{"grondslagID":"a0000002-0003-4000-a000-000000000020","grondslag":"01","volgorde":2}],"geindiceerdZorgzwaartepakket":[{"geindiceerdZorgzwaartepakketID":"a0000002-0004-4000-a000-000000000010","zzpCode":"808","ingangsdatum":"2025-03-15","einddatum":null,"financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null}],"stoornis":[],"beperking":[],"stoornisScore":[],"beperkingScore":[],"wzd":null}', '12345678')
  ON CONFLICT (wlz_indicatie_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_client
INSERT INTO br_cache_client (client_id, bsn, leefeenheid, agb_code)
  VALUES ('a0000002-0020-4000-a000-000000000010', '999990020', '1', '87654321')
  ON CONFLICT (client_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_bemiddeling
INSERT INTO br_cache_bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, agb_code)
  VALUES ('a0000002-0021-4000-a000-000000000010', 'a0000002-0020-4000-a000-000000000010', 'a0000002-0002-4000-a000-000000000010', '5515', '2025-03-01', '87654321')
  ON CONFLICT (bemiddeling_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_spec (primair)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, agb_code)
  VALUES ('a0000002-0022-4000-a000-000000000010', 'a0000002-0021-4000-a000-000000000010', '7', '808', '12345678', '5515', :'seed_moment'::timestamptz, '2025-03-15', '1', 6000, '87654321')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_spec (extra)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, agb_code)
  VALUES ('a0000002-0022-4000-a000-000000000020', 'a0000002-0021-4000-a000-000000000010', '7', '808', '87654321', '5508', :'seed_moment'::timestamptz, '2025-03-15', '1', 4000, '87654321')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_regiehouder
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000002-0025-4000-a000-000000000010', 'a0000002-0021-4000-a000-000000000010', '12345678', '1', '2025-03-15', '87654321')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_contactpersoon
INSERT INTO br_cache_contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum, agb_code)
  VALUES ('a0000002-0026-4000-a000-000000000010', 'a0000002-0020-4000-a000-000000000010', 1, 1, '10', 'Testcontact', 'Jan', '2025-03-15', '87654321')
  ON CONFLICT (contactpersoon_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_contactgegevens (CP1)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000002-0028-4000-a000-000000000010', 'a0000002-0026-4000-a000-000000000010', '02', 'De Ruyterlaan', 25, '7511 JH', 'Enschede', 'NL', '0698765432', '2025-03-15', '87654321')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_contactgegevens (cliënt)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000002-0027-4000-a000-000000000010', 'a0000002-0020-4000-a000-000000000010', '02', 'De Ruyterlaan', 25, '7511 JH', 'Enschede', 'NL', '0612345678', '2025-03-15', '87654321')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(87654321): indicatie_cache
INSERT INTO indicatie_cache (wlz_indicatie_id, bsn, snapshot, agb_code)
  VALUES ('a0000002-0002-4000-a000-000000000010', '999990020', '{"wlzindicatieID":"a0000002-0002-4000-a000-000000000010","bsn":"999990020","besluitnummer":402,"soortWlzindicatie":"1","afgiftedatum":"2025-03-01","ingangsdatum":"2025-03-15","einddatum":null,"meerzorg":null,"initieelVerantwoordelijkZorgkantoor":"5515","vervaldatum":null,"commentaar":null,"client":{"clientID":"a0000002-0001-4000-a000-000000000010","bsn":"999990020","geheimeClient":"2","geboorteDatum":"1985-03-22","geboortedatumGebruik":null,"geslacht":"1","burgerlijkeStaat":null,"geslachtsnaam":"Jansen","voorvoegselGeslachtsnaam":null,"partnernaam":null,"voorvoegselPartnernaam":null,"voornamen":"Pieter","roepnaam":"Piet","voorletters":null,"naamGebruik":"1","leefeenheid":"1","agbcodeHuisarts":null,"communicatieVorm":null,"taal":null,"commentaar":null,"contactPersoon":[{"contactPersoonID":"a0000002-0005-4000-a000-000000000010","relatienummer":1,"volgorde":1,"soortRelatie":"10","geslachtsnaam":"Testcontact","voornamen":"Jan","geboorteDatum":null,"ingangsdatum":"2025-03-15"}],"contactGegevens":[{"contactGegevensID":"a0000002-0006-4000-a000-000000000010","adressoort":"01","straatnaam":"De Ruyterlaan","huisnummer":25,"postcode":"7511 JH","plaatsnaam":"Enschede","landcode":"NL","ingangsdatum":"2025-03-15"}]},"grondslag":[{"grondslagID":"a0000002-0003-4000-a000-000000000010","grondslag":"05","volgorde":1},{"grondslagID":"a0000002-0003-4000-a000-000000000020","grondslag":"01","volgorde":2}],"geindiceerdZorgzwaartepakket":[{"geindiceerdZorgzwaartepakketID":"a0000002-0004-4000-a000-000000000010","zzpCode":"808","ingangsdatum":"2025-03-15","einddatum":null,"financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null}],"stoornis":[],"beperking":[],"stoornisScore":[],"beperkingScore":[],"wzd":null}', '87654321')
  ON CONFLICT (wlz_indicatie_id, agb_code) DO NOTHING;

-- ZA(12345678): za_client LR "De heer Jansen"
INSERT INTO za_client (za_client_id, bsn, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000002-0050-4000-a000-000000000010', '999990020', '12345678', 'GESYNCHRONISEERD', 'a0000002-0040-4000-a000-000000000010')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- ZA(12345678): za_levering (bemspec …000010)
INSERT INTO za_levering (za_levering_id, za_client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor, sync_status, centrale_register_id)
  VALUES ('a0000002-0051-4000-a000-000000000010', 'a0000002-0050-4000-a000-000000000010', 'a0000002-0022-4000-a000-000000000010', '12345678', '5515', '5515', 'GESYNCHRONISEERD', 'a0000002-0041-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): za_leveringperiode (2025-03-20)
INSERT INTO za_leveringperiode (za_leveringperiode_id, za_levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000002-0052-4000-a000-000000000010', 'a0000002-0051-4000-a000-000000000010', '2025-03-20', :'seed_moment'::timestamptz, '2025-03-15', '12345678', 'GESYNCHRONISEERD', 'a0000002-0042-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): za_client LR "De heer Jansen"
INSERT INTO za_client (za_client_id, bsn, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000002-0050-4000-a000-000000000020', '999990020', '87654321', 'GESYNCHRONISEERD', 'a0000002-0040-4000-a000-000000000020')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- ZA(87654321): za_levering (bemspec …000020)
INSERT INTO za_levering (za_levering_id, za_client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor, sync_status, centrale_register_id)
  VALUES ('a0000002-0051-4000-a000-000000000020', 'a0000002-0050-4000-a000-000000000020', 'a0000002-0022-4000-a000-000000000020', '87654321', '5515', '5508', 'GESYNCHRONISEERD', 'a0000002-0041-4000-a000-000000000020')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): za_leveringperiode (2025-03-20)
INSERT INTO za_leveringperiode (za_leveringperiode_id, za_levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000002-0052-4000-a000-000000000020', 'a0000002-0051-4000-a000-000000000020', '2025-03-20', :'seed_moment'::timestamptz, '2025-03-15', '87654321', 'GESYNCHRONISEERD', 'a0000002-0042-4000-a000-000000000020')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): lr_cache_client (van 87654321)
INSERT INTO lr_cache_client (client_id, bsn, agb_code)
  VALUES ('a0000002-0040-4000-a000-000000000020', '999990020', '12345678')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): lr_cache_levering (van 87654321)
INSERT INTO lr_cache_levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code)
  VALUES ('a0000002-0041-4000-a000-000000000020', 'a0000002-0040-4000-a000-000000000020', 'a0000002-0022-4000-a000-000000000020', '12345678')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): lr_cache_leveringperiode
INSERT INTO lr_cache_leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000002-0042-4000-a000-000000000020', 'a0000002-0041-4000-a000-000000000020', '2025-03-20', :'seed_moment'::timestamptz, '2025-03-15', '12345678')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_client (van 12345678)
INSERT INTO lr_cache_client (client_id, bsn, agb_code)
  VALUES ('a0000002-0040-4000-a000-000000000010', '999990020', '87654321')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_levering (van 12345678)
INSERT INTO lr_cache_levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code)
  VALUES ('a0000002-0041-4000-a000-000000000010', 'a0000002-0040-4000-a000-000000000010', 'a0000002-0022-4000-a000-000000000010', '87654321')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_leveringperiode
INSERT INTO lr_cache_leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000002-0042-4000-a000-000000000010', 'a0000002-0041-4000-a000-000000000010', '2025-03-20', :'seed_moment'::timestamptz, '2025-03-15', '87654321')
  ON CONFLICT DO NOTHING;

-- ── Cliënt 3: Mevrouw Bakker (BSN 999990032) — Overbrugging → Verblijf ───
-- Wacht op opname bij voorkeuraanbieder (opname=Nee). Ontvangt MPT als overbrugging bij twee andere aanbieders. CZT bij AGB2 (BRB0049). Geïnspireerd door casus 03A/05A.

-- ZA(12345678): br_cache_client
INSERT INTO br_cache_client (client_id, bsn, leefeenheid, agb_code)
  VALUES ('a0000003-0020-4000-a000-000000000010', '999990032', '3', '12345678')
  ON CONFLICT (client_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_bemiddeling
INSERT INTO br_cache_bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, agb_code)
  VALUES ('a0000003-0021-4000-a000-000000000010', 'a0000003-0020-4000-a000-000000000010', 'a0000003-0002-4000-a000-000000000010', '5515', '2025-03-01', '12345678')
  ON CONFLICT (bemiddeling_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_spec (primair)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, opname, agb_code)
  VALUES ('a0000003-0022-4000-a000-000000000010', 'a0000003-0021-4000-a000-000000000010', '4', '754', '12345678', '5515', :'seed_moment'::timestamptz, '2025-03-15', '1', 10000, '2', '12345678')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_spec (overbr 1)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, toewijzing_einddatum, agb_code)
  VALUES ('a0000003-0022-4000-a000-000000000020', 'a0000003-0021-4000-a000-000000000010', '7', '754', '87654321', '5515', :'seed_moment'::timestamptz, '2025-03-15', '3', 6000, '2026-03-14', '12345678')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_spec (overbr 2)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, toewijzing_einddatum, agb_code)
  VALUES ('a0000003-0022-4000-a000-000000000030', 'a0000003-0021-4000-a000-000000000010', '7', '754', '11223344', '5515', :'seed_moment'::timestamptz, '2025-03-15', '3', 4000, '2026-03-14', '12345678')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_regiehouder
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000003-0025-4000-a000-000000000010', 'a0000003-0021-4000-a000-000000000010', '87654321', '1', '2025-03-15', '12345678')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_regiehouder (DH)
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000003-0025-4000-a000-000000000020', 'a0000003-0021-4000-a000-000000000010', '12345678', '2', '2025-03-15', '12345678')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactgegevens (cliënt)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000003-0027-4000-a000-000000000010', 'a0000003-0020-4000-a000-000000000010', '02', 'Winschoterdiep', 70, '9723 AB', 'Groningen', 'NL', '0612345678', '2025-03-15', '12345678')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(12345678): indicatie_cache
INSERT INTO indicatie_cache (wlz_indicatie_id, bsn, snapshot, agb_code)
  VALUES ('a0000003-0002-4000-a000-000000000010', '999990032', '{"wlzindicatieID":"a0000003-0002-4000-a000-000000000010","bsn":"999990032","besluitnummer":403,"soortWlzindicatie":"1","afgiftedatum":"2025-03-01","ingangsdatum":"2025-03-15","einddatum":null,"meerzorg":null,"initieelVerantwoordelijkZorgkantoor":"5515","vervaldatum":null,"commentaar":null,"client":{"clientID":"a0000003-0001-4000-a000-000000000010","bsn":"999990032","geheimeClient":"2","geboorteDatum":"1948-11-05","geboortedatumGebruik":null,"geslacht":"2","burgerlijkeStaat":null,"geslachtsnaam":"Bakker","voorvoegselGeslachtsnaam":null,"partnernaam":null,"voorvoegselPartnernaam":null,"voornamen":"Elisabeth","roepnaam":"Lies","voorletters":null,"naamGebruik":"1","leefeenheid":"3","agbcodeHuisarts":null,"communicatieVorm":null,"taal":null,"commentaar":null,"contactPersoon":[],"contactGegevens":[{"contactGegevensID":"a0000003-0006-4000-a000-000000000010","adressoort":"01","straatnaam":"Winschoterdiep","huisnummer":70,"postcode":"9723 AB","plaatsnaam":"Groningen","landcode":"NL","ingangsdatum":"2025-03-15"}]},"grondslag":[{"grondslagID":"a0000003-0003-4000-a000-000000000010","grondslag":"01","volgorde":1}],"geindiceerdZorgzwaartepakket":[{"geindiceerdZorgzwaartepakketID":"a0000003-0004-4000-a000-000000000010","zzpCode":"754","ingangsdatum":"2025-03-15","einddatum":null,"financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null}],"stoornis":[],"beperking":[],"stoornisScore":[],"beperkingScore":[],"wzd":null}', '12345678')
  ON CONFLICT (wlz_indicatie_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_client
INSERT INTO br_cache_client (client_id, bsn, leefeenheid, agb_code)
  VALUES ('a0000003-0020-4000-a000-000000000010', '999990032', '3', '87654321')
  ON CONFLICT (client_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_bemiddeling
INSERT INTO br_cache_bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, agb_code)
  VALUES ('a0000003-0021-4000-a000-000000000010', 'a0000003-0020-4000-a000-000000000010', 'a0000003-0002-4000-a000-000000000010', '5515', '2025-03-01', '87654321')
  ON CONFLICT (bemiddeling_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_spec (primair)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, opname, agb_code)
  VALUES ('a0000003-0022-4000-a000-000000000010', 'a0000003-0021-4000-a000-000000000010', '4', '754', '12345678', '5515', :'seed_moment'::timestamptz, '2025-03-15', '1', 10000, '2', '87654321')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_spec (overbr 1)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, toewijzing_einddatum, agb_code)
  VALUES ('a0000003-0022-4000-a000-000000000020', 'a0000003-0021-4000-a000-000000000010', '7', '754', '87654321', '5515', :'seed_moment'::timestamptz, '2025-03-15', '3', 6000, '2026-03-14', '87654321')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_spec (overbr 2)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, toewijzing_einddatum, agb_code)
  VALUES ('a0000003-0022-4000-a000-000000000030', 'a0000003-0021-4000-a000-000000000010', '7', '754', '11223344', '5515', :'seed_moment'::timestamptz, '2025-03-15', '3', 4000, '2026-03-14', '87654321')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_regiehouder
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000003-0025-4000-a000-000000000010', 'a0000003-0021-4000-a000-000000000010', '87654321', '1', '2025-03-15', '87654321')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_regiehouder (DH)
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000003-0025-4000-a000-000000000020', 'a0000003-0021-4000-a000-000000000010', '12345678', '2', '2025-03-15', '87654321')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_contactgegevens (cliënt)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000003-0027-4000-a000-000000000010', 'a0000003-0020-4000-a000-000000000010', '02', 'Winschoterdiep', 70, '9723 AB', 'Groningen', 'NL', '0612345678', '2025-03-15', '87654321')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(87654321): indicatie_cache
INSERT INTO indicatie_cache (wlz_indicatie_id, bsn, snapshot, agb_code)
  VALUES ('a0000003-0002-4000-a000-000000000010', '999990032', '{"wlzindicatieID":"a0000003-0002-4000-a000-000000000010","bsn":"999990032","besluitnummer":403,"soortWlzindicatie":"1","afgiftedatum":"2025-03-01","ingangsdatum":"2025-03-15","einddatum":null,"meerzorg":null,"initieelVerantwoordelijkZorgkantoor":"5515","vervaldatum":null,"commentaar":null,"client":{"clientID":"a0000003-0001-4000-a000-000000000010","bsn":"999990032","geheimeClient":"2","geboorteDatum":"1948-11-05","geboortedatumGebruik":null,"geslacht":"2","burgerlijkeStaat":null,"geslachtsnaam":"Bakker","voorvoegselGeslachtsnaam":null,"partnernaam":null,"voorvoegselPartnernaam":null,"voornamen":"Elisabeth","roepnaam":"Lies","voorletters":null,"naamGebruik":"1","leefeenheid":"3","agbcodeHuisarts":null,"communicatieVorm":null,"taal":null,"commentaar":null,"contactPersoon":[],"contactGegevens":[{"contactGegevensID":"a0000003-0006-4000-a000-000000000010","adressoort":"01","straatnaam":"Winschoterdiep","huisnummer":70,"postcode":"9723 AB","plaatsnaam":"Groningen","landcode":"NL","ingangsdatum":"2025-03-15"}]},"grondslag":[{"grondslagID":"a0000003-0003-4000-a000-000000000010","grondslag":"01","volgorde":1}],"geindiceerdZorgzwaartepakket":[{"geindiceerdZorgzwaartepakketID":"a0000003-0004-4000-a000-000000000010","zzpCode":"754","ingangsdatum":"2025-03-15","einddatum":null,"financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null}],"stoornis":[],"beperking":[],"stoornisScore":[],"beperkingScore":[],"wzd":null}', '87654321')
  ON CONFLICT (wlz_indicatie_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_client
INSERT INTO br_cache_client (client_id, bsn, leefeenheid, agb_code)
  VALUES ('a0000003-0020-4000-a000-000000000010', '999990032', '3', '11223344')
  ON CONFLICT (client_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_bemiddeling
INSERT INTO br_cache_bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, agb_code)
  VALUES ('a0000003-0021-4000-a000-000000000010', 'a0000003-0020-4000-a000-000000000010', 'a0000003-0002-4000-a000-000000000010', '5515', '2025-03-01', '11223344')
  ON CONFLICT (bemiddeling_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_spec (primair)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, opname, agb_code)
  VALUES ('a0000003-0022-4000-a000-000000000010', 'a0000003-0021-4000-a000-000000000010', '4', '754', '12345678', '5515', :'seed_moment'::timestamptz, '2025-03-15', '1', 10000, '2', '11223344')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_spec (overbr 1)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, toewijzing_einddatum, agb_code)
  VALUES ('a0000003-0022-4000-a000-000000000020', 'a0000003-0021-4000-a000-000000000010', '7', '754', '87654321', '5515', :'seed_moment'::timestamptz, '2025-03-15', '3', 6000, '2026-03-14', '11223344')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_spec (overbr 2)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, toewijzing_einddatum, agb_code)
  VALUES ('a0000003-0022-4000-a000-000000000030', 'a0000003-0021-4000-a000-000000000010', '7', '754', '11223344', '5515', :'seed_moment'::timestamptz, '2025-03-15', '3', 4000, '2026-03-14', '11223344')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_regiehouder
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000003-0025-4000-a000-000000000010', 'a0000003-0021-4000-a000-000000000010', '87654321', '1', '2025-03-15', '11223344')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_regiehouder (DH)
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000003-0025-4000-a000-000000000020', 'a0000003-0021-4000-a000-000000000010', '12345678', '2', '2025-03-15', '11223344')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_contactgegevens (cliënt)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000003-0027-4000-a000-000000000010', 'a0000003-0020-4000-a000-000000000010', '02', 'Winschoterdiep', 70, '9723 AB', 'Groningen', 'NL', '0612345678', '2025-03-15', '11223344')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(11223344): indicatie_cache
INSERT INTO indicatie_cache (wlz_indicatie_id, bsn, snapshot, agb_code)
  VALUES ('a0000003-0002-4000-a000-000000000010', '999990032', '{"wlzindicatieID":"a0000003-0002-4000-a000-000000000010","bsn":"999990032","besluitnummer":403,"soortWlzindicatie":"1","afgiftedatum":"2025-03-01","ingangsdatum":"2025-03-15","einddatum":null,"meerzorg":null,"initieelVerantwoordelijkZorgkantoor":"5515","vervaldatum":null,"commentaar":null,"client":{"clientID":"a0000003-0001-4000-a000-000000000010","bsn":"999990032","geheimeClient":"2","geboorteDatum":"1948-11-05","geboortedatumGebruik":null,"geslacht":"2","burgerlijkeStaat":null,"geslachtsnaam":"Bakker","voorvoegselGeslachtsnaam":null,"partnernaam":null,"voorvoegselPartnernaam":null,"voornamen":"Elisabeth","roepnaam":"Lies","voorletters":null,"naamGebruik":"1","leefeenheid":"3","agbcodeHuisarts":null,"communicatieVorm":null,"taal":null,"commentaar":null,"contactPersoon":[],"contactGegevens":[{"contactGegevensID":"a0000003-0006-4000-a000-000000000010","adressoort":"01","straatnaam":"Winschoterdiep","huisnummer":70,"postcode":"9723 AB","plaatsnaam":"Groningen","landcode":"NL","ingangsdatum":"2025-03-15"}]},"grondslag":[{"grondslagID":"a0000003-0003-4000-a000-000000000010","grondslag":"01","volgorde":1}],"geindiceerdZorgzwaartepakket":[{"geindiceerdZorgzwaartepakketID":"a0000003-0004-4000-a000-000000000010","zzpCode":"754","ingangsdatum":"2025-03-15","einddatum":null,"financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null}],"stoornis":[],"beperking":[],"stoornisScore":[],"beperkingScore":[],"wzd":null}', '11223344')
  ON CONFLICT (wlz_indicatie_id, agb_code) DO NOTHING;

-- ZA(12345678): za_client LR "Mevrouw Bakker"
INSERT INTO za_client (za_client_id, bsn, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000003-0050-4000-a000-000000000010', '999990032', '12345678', 'GESYNCHRONISEERD', 'a0000003-0040-4000-a000-000000000010')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- ZA(12345678): za_levering (bemspec …000010)
INSERT INTO za_levering (za_levering_id, za_client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor, sync_status, centrale_register_id)
  VALUES ('a0000003-0051-4000-a000-000000000010', 'a0000003-0050-4000-a000-000000000010', 'a0000003-0022-4000-a000-000000000010', '12345678', '5515', '5515', 'GESYNCHRONISEERD', 'a0000003-0041-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): za_uitstelperiode (reden=18)
INSERT INTO za_uitstelperiode (za_uitstelperiode_id, za_levering_id, ingangsdatum, vaststelling_moment, reden, leveringsstatus, leveringsstatus_classificatie, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000003-0054-4000-a000-000000000010', 'a0000003-0051-4000-a000-000000000010', '2025-03-15', :'seed_moment'::timestamptz, '18', '7', '12', '12345678', 'GESYNCHRONISEERD', 'a0000003-0044-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): za_client LR "Mevrouw Bakker"
INSERT INTO za_client (za_client_id, bsn, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000003-0050-4000-a000-000000000020', '999990032', '87654321', 'GESYNCHRONISEERD', 'a0000003-0040-4000-a000-000000000020')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- ZA(87654321): za_levering (bemspec …000020)
INSERT INTO za_levering (za_levering_id, za_client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor, sync_status, centrale_register_id)
  VALUES ('a0000003-0051-4000-a000-000000000020', 'a0000003-0050-4000-a000-000000000020', 'a0000003-0022-4000-a000-000000000020', '87654321', '5515', '5515', 'GESYNCHRONISEERD', 'a0000003-0041-4000-a000-000000000020')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): za_leveringperiode (2025-04-01)
INSERT INTO za_leveringperiode (za_leveringperiode_id, za_levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000003-0052-4000-a000-000000000010', 'a0000003-0051-4000-a000-000000000020', '2025-04-01', :'seed_moment'::timestamptz, '2025-03-28', '87654321', 'GESYNCHRONISEERD', 'a0000003-0042-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(11223344): za_client LR "Mevrouw Bakker"
INSERT INTO za_client (za_client_id, bsn, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000003-0050-4000-a000-000000000030', '999990032', '11223344', 'GESYNCHRONISEERD', 'a0000003-0040-4000-a000-000000000030')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- ZA(11223344): za_levering (bemspec …000030)
INSERT INTO za_levering (za_levering_id, za_client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor, sync_status, centrale_register_id)
  VALUES ('a0000003-0051-4000-a000-000000000030', 'a0000003-0050-4000-a000-000000000030', 'a0000003-0022-4000-a000-000000000030', '11223344', '5515', '5515', 'GESYNCHRONISEERD', 'a0000003-0041-4000-a000-000000000030')
  ON CONFLICT DO NOTHING;

-- ZA(11223344): za_leveringperiode (2025-04-01)
INSERT INTO za_leveringperiode (za_leveringperiode_id, za_levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000003-0052-4000-a000-000000000020', 'a0000003-0051-4000-a000-000000000030', '2025-04-01', :'seed_moment'::timestamptz, '2025-03-28', '11223344', 'GESYNCHRONISEERD', 'a0000003-0042-4000-a000-000000000020')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): lr_cache_client (van 87654321)
INSERT INTO lr_cache_client (client_id, bsn, agb_code)
  VALUES ('a0000003-0040-4000-a000-000000000020', '999990032', '12345678')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): lr_cache_client (van 11223344)
INSERT INTO lr_cache_client (client_id, bsn, agb_code)
  VALUES ('a0000003-0040-4000-a000-000000000030', '999990032', '12345678')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): lr_cache_levering (van 87654321)
INSERT INTO lr_cache_levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code)
  VALUES ('a0000003-0041-4000-a000-000000000020', 'a0000003-0040-4000-a000-000000000020', 'a0000003-0022-4000-a000-000000000020', '12345678')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): lr_cache_leveringperiode
INSERT INTO lr_cache_leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000003-0042-4000-a000-000000000010', 'a0000003-0041-4000-a000-000000000020', '2025-04-01', :'seed_moment'::timestamptz, '2025-03-28', '12345678')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): lr_cache_levering (van 11223344)
INSERT INTO lr_cache_levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code)
  VALUES ('a0000003-0041-4000-a000-000000000030', 'a0000003-0040-4000-a000-000000000030', 'a0000003-0022-4000-a000-000000000030', '12345678')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): lr_cache_leveringperiode
INSERT INTO lr_cache_leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000003-0042-4000-a000-000000000020', 'a0000003-0041-4000-a000-000000000030', '2025-04-01', :'seed_moment'::timestamptz, '2025-03-28', '12345678')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_client (van 12345678)
INSERT INTO lr_cache_client (client_id, bsn, agb_code)
  VALUES ('a0000003-0040-4000-a000-000000000010', '999990032', '87654321')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_client (van 11223344)
INSERT INTO lr_cache_client (client_id, bsn, agb_code)
  VALUES ('a0000003-0040-4000-a000-000000000030', '999990032', '87654321')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_levering (van 12345678)
INSERT INTO lr_cache_levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code)
  VALUES ('a0000003-0041-4000-a000-000000000010', 'a0000003-0040-4000-a000-000000000010', 'a0000003-0022-4000-a000-000000000010', '87654321')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_uitstelperiode
INSERT INTO lr_cache_uitstelperiode (uitstelperiode_id, levering_id, ingangsdatum, vaststelling_moment, reden, leveringsstatus, leveringsstatus_classificatie, agb_code)
  VALUES ('a0000003-0044-4000-a000-000000000010', 'a0000003-0041-4000-a000-000000000010', '2025-03-15', :'seed_moment'::timestamptz, '18', '7', '12', '87654321')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_levering (van 11223344)
INSERT INTO lr_cache_levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code)
  VALUES ('a0000003-0041-4000-a000-000000000030', 'a0000003-0040-4000-a000-000000000030', 'a0000003-0022-4000-a000-000000000030', '87654321')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_leveringperiode
INSERT INTO lr_cache_leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000003-0042-4000-a000-000000000020', 'a0000003-0041-4000-a000-000000000030', '2025-04-01', :'seed_moment'::timestamptz, '2025-03-28', '87654321')
  ON CONFLICT DO NOTHING;

-- ZA(11223344): lr_cache_client (van 12345678)
INSERT INTO lr_cache_client (client_id, bsn, agb_code)
  VALUES ('a0000003-0040-4000-a000-000000000010', '999990032', '11223344')
  ON CONFLICT DO NOTHING;

-- ZA(11223344): lr_cache_client (van 87654321)
INSERT INTO lr_cache_client (client_id, bsn, agb_code)
  VALUES ('a0000003-0040-4000-a000-000000000020', '999990032', '11223344')
  ON CONFLICT DO NOTHING;

-- ZA(11223344): lr_cache_levering (van 12345678)
INSERT INTO lr_cache_levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code)
  VALUES ('a0000003-0041-4000-a000-000000000010', 'a0000003-0040-4000-a000-000000000010', 'a0000003-0022-4000-a000-000000000010', '11223344')
  ON CONFLICT DO NOTHING;

-- ZA(11223344): lr_cache_uitstelperiode
INSERT INTO lr_cache_uitstelperiode (uitstelperiode_id, levering_id, ingangsdatum, vaststelling_moment, reden, leveringsstatus, leveringsstatus_classificatie, agb_code)
  VALUES ('a0000003-0044-4000-a000-000000000010', 'a0000003-0041-4000-a000-000000000010', '2025-03-15', :'seed_moment'::timestamptz, '18', '7', '12', '11223344')
  ON CONFLICT DO NOTHING;

-- ZA(11223344): lr_cache_levering (van 87654321)
INSERT INTO lr_cache_levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code)
  VALUES ('a0000003-0041-4000-a000-000000000020', 'a0000003-0040-4000-a000-000000000020', 'a0000003-0022-4000-a000-000000000020', '11223344')
  ON CONFLICT DO NOTHING;

-- ZA(11223344): lr_cache_leveringperiode
INSERT INTO lr_cache_leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000003-0042-4000-a000-000000000010', 'a0000003-0041-4000-a000-000000000020', '2025-04-01', :'seed_moment'::timestamptz, '2025-03-28', '11223344')
  ON CONFLICT DO NOTHING;

-- ── Cliënt 4: De heer Özdemir (BSN 999990044) — Overdracht ───────────────
-- Cliënt verhuist van Amsterdam (ZK 5515) naar Nijmegen (ZK 5508). Oude toewijzing ingetrokken per dag vóór overdrachtdatum (BRB0055). DH bij ZA2 na overdracht (BRB0034).

-- ZA(12345678): br_cache_client
INSERT INTO br_cache_client (client_id, bsn, leefeenheid, agb_code)
  VALUES ('a0000004-0020-4000-a000-000000000010', '999990044', '1', '12345678')
  ON CONFLICT (client_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_bemiddeling
INSERT INTO br_cache_bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, agb_code)
  VALUES ('a0000004-0021-4000-a000-000000000010', 'a0000004-0020-4000-a000-000000000010', 'a0000004-0002-4000-a000-000000000010', '5515', '2025-03-01', '12345678')
  ON CONFLICT (bemiddeling_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_spec (primair)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, opname, toewijzing_einddatum, reden_intrekking, agb_code)
  VALUES ('a0000004-0022-4000-a000-000000000010', 'a0000004-0021-4000-a000-000000000010', '4', '754', '12345678', '5515', :'seed_moment'::timestamptz, '2025-03-15', '1', 10000, '1', '2025-05-31', '8', '12345678')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_spec (overdracht)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, opname, agb_code)
  VALUES ('a0000004-0022-4000-a000-000000000020', 'a0000004-0021-4000-a000-000000000010', '4', '754', '87654321', '5515', :'seed_moment'::timestamptz, '2025-06-01', '1', 10000, '1', '12345678')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_regiehouder
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000004-0025-4000-a000-000000000010', 'a0000004-0021-4000-a000-000000000010', '87654321', '2', '2025-06-01', '12345678')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactpersoon
INSERT INTO br_cache_contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum, agb_code)
  VALUES ('a0000004-0026-4000-a000-000000000010', 'a0000004-0020-4000-a000-000000000010', 1, 1, '16', 'Testcontact', 'Jan', '2025-03-15', '12345678')
  ON CONFLICT (contactpersoon_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactgegevens (CP1)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000004-0028-4000-a000-000000000010', 'a0000004-0026-4000-a000-000000000010', '02', 'Molenwerf', 2, '1014 AG', 'Amsterdam', 'NL', '0698765432', '2025-03-15', '12345678')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactgegevens (cliënt)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000004-0027-4000-a000-000000000010', 'a0000004-0020-4000-a000-000000000010', '02', 'Molenwerf', 2, '1014 AG', 'Amsterdam', 'NL', '0612345678', '2025-03-15', '12345678')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(12345678): indicatie_cache
INSERT INTO indicatie_cache (wlz_indicatie_id, bsn, snapshot, agb_code)
  VALUES ('a0000004-0002-4000-a000-000000000010', '999990044', '{"wlzindicatieID":"a0000004-0002-4000-a000-000000000010","bsn":"999990044","besluitnummer":404,"soortWlzindicatie":"1","afgiftedatum":"2025-03-01","ingangsdatum":"2025-03-15","einddatum":null,"meerzorg":null,"initieelVerantwoordelijkZorgkantoor":"5515","vervaldatum":null,"commentaar":null,"client":{"clientID":"a0000004-0001-4000-a000-000000000010","bsn":"999990044","geheimeClient":"2","geboorteDatum":"1960-06-30","geboortedatumGebruik":null,"geslacht":"1","burgerlijkeStaat":null,"geslachtsnaam":"Özdemir","voorvoegselGeslachtsnaam":null,"partnernaam":null,"voorvoegselPartnernaam":null,"voornamen":"Mehmet","roepnaam":"Mehmet","voorletters":null,"naamGebruik":"1","leefeenheid":"1","agbcodeHuisarts":null,"communicatieVorm":null,"taal":null,"commentaar":null,"contactPersoon":[{"contactPersoonID":"a0000004-0005-4000-a000-000000000010","relatienummer":1,"volgorde":1,"soortRelatie":"16","geslachtsnaam":"Testcontact","voornamen":"Jan","geboorteDatum":null,"ingangsdatum":"2025-03-15"}],"contactGegevens":[{"contactGegevensID":"a0000004-0006-4000-a000-000000000010","adressoort":"01","straatnaam":"Molenwerf","huisnummer":2,"postcode":"1014 AG","plaatsnaam":"Amsterdam","landcode":"NL","ingangsdatum":"2025-03-15"}]},"grondslag":[{"grondslagID":"a0000004-0003-4000-a000-000000000010","grondslag":"02","volgorde":1}],"geindiceerdZorgzwaartepakket":[{"geindiceerdZorgzwaartepakketID":"a0000004-0004-4000-a000-000000000010","zzpCode":"754","ingangsdatum":"2025-03-15","einddatum":null,"financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null}],"stoornis":[],"beperking":[],"stoornisScore":[],"beperkingScore":[],"wzd":null}', '12345678')
  ON CONFLICT (wlz_indicatie_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_client
INSERT INTO br_cache_client (client_id, bsn, leefeenheid, agb_code)
  VALUES ('a0000004-0020-4000-a000-000000000010', '999990044', '1', '87654321')
  ON CONFLICT (client_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_bemiddeling
INSERT INTO br_cache_bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, agb_code)
  VALUES ('a0000004-0021-4000-a000-000000000010', 'a0000004-0020-4000-a000-000000000010', 'a0000004-0002-4000-a000-000000000010', '5515', '2025-03-01', '87654321')
  ON CONFLICT (bemiddeling_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_spec (primair)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, opname, toewijzing_einddatum, reden_intrekking, agb_code)
  VALUES ('a0000004-0022-4000-a000-000000000010', 'a0000004-0021-4000-a000-000000000010', '4', '754', '12345678', '5515', :'seed_moment'::timestamptz, '2025-03-15', '1', 10000, '1', '2025-05-31', '8', '87654321')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_spec (overdracht)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, opname, agb_code)
  VALUES ('a0000004-0022-4000-a000-000000000020', 'a0000004-0021-4000-a000-000000000010', '4', '754', '87654321', '5515', :'seed_moment'::timestamptz, '2025-06-01', '1', 10000, '1', '87654321')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_regiehouder
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000004-0025-4000-a000-000000000010', 'a0000004-0021-4000-a000-000000000010', '87654321', '2', '2025-06-01', '87654321')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_contactpersoon
INSERT INTO br_cache_contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum, agb_code)
  VALUES ('a0000004-0026-4000-a000-000000000010', 'a0000004-0020-4000-a000-000000000010', 1, 1, '16', 'Testcontact', 'Jan', '2025-03-15', '87654321')
  ON CONFLICT (contactpersoon_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_contactgegevens (CP1)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000004-0028-4000-a000-000000000010', 'a0000004-0026-4000-a000-000000000010', '02', 'Molenwerf', 2, '1014 AG', 'Amsterdam', 'NL', '0698765432', '2025-03-15', '87654321')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_contactgegevens (cliënt)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000004-0027-4000-a000-000000000010', 'a0000004-0020-4000-a000-000000000010', '02', 'Molenwerf', 2, '1014 AG', 'Amsterdam', 'NL', '0612345678', '2025-03-15', '87654321')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(87654321): indicatie_cache
INSERT INTO indicatie_cache (wlz_indicatie_id, bsn, snapshot, agb_code)
  VALUES ('a0000004-0002-4000-a000-000000000010', '999990044', '{"wlzindicatieID":"a0000004-0002-4000-a000-000000000010","bsn":"999990044","besluitnummer":404,"soortWlzindicatie":"1","afgiftedatum":"2025-03-01","ingangsdatum":"2025-03-15","einddatum":null,"meerzorg":null,"initieelVerantwoordelijkZorgkantoor":"5515","vervaldatum":null,"commentaar":null,"client":{"clientID":"a0000004-0001-4000-a000-000000000010","bsn":"999990044","geheimeClient":"2","geboorteDatum":"1960-06-30","geboortedatumGebruik":null,"geslacht":"1","burgerlijkeStaat":null,"geslachtsnaam":"Özdemir","voorvoegselGeslachtsnaam":null,"partnernaam":null,"voorvoegselPartnernaam":null,"voornamen":"Mehmet","roepnaam":"Mehmet","voorletters":null,"naamGebruik":"1","leefeenheid":"1","agbcodeHuisarts":null,"communicatieVorm":null,"taal":null,"commentaar":null,"contactPersoon":[{"contactPersoonID":"a0000004-0005-4000-a000-000000000010","relatienummer":1,"volgorde":1,"soortRelatie":"16","geslachtsnaam":"Testcontact","voornamen":"Jan","geboorteDatum":null,"ingangsdatum":"2025-03-15"}],"contactGegevens":[{"contactGegevensID":"a0000004-0006-4000-a000-000000000010","adressoort":"01","straatnaam":"Molenwerf","huisnummer":2,"postcode":"1014 AG","plaatsnaam":"Amsterdam","landcode":"NL","ingangsdatum":"2025-03-15"}]},"grondslag":[{"grondslagID":"a0000004-0003-4000-a000-000000000010","grondslag":"02","volgorde":1}],"geindiceerdZorgzwaartepakket":[{"geindiceerdZorgzwaartepakketID":"a0000004-0004-4000-a000-000000000010","zzpCode":"754","ingangsdatum":"2025-03-15","einddatum":null,"financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null}],"stoornis":[],"beperking":[],"stoornisScore":[],"beperkingScore":[],"wzd":null}', '87654321')
  ON CONFLICT (wlz_indicatie_id, agb_code) DO NOTHING;

-- ── Cliënt 5: Mevrouw Pieters (BSN 999990056) — Uitgebreid (veel relaties) ───
-- Uitgebreide cliënt voor het testen van diepe raadplegingen: meerdere grondslagen, ZZP's, contactpersonen, beperkingen, stoornissen.

-- ZA(12345678): br_cache_client
INSERT INTO br_cache_client (client_id, bsn, leefeenheid, agb_code)
  VALUES ('a0000005-0020-4000-a000-000000000010', '999990056', '6', '12345678')
  ON CONFLICT (client_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_bemiddeling
INSERT INTO br_cache_bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, agb_code)
  VALUES ('a0000005-0021-4000-a000-000000000010', 'a0000005-0020-4000-a000-000000000010', 'a0000005-0002-4000-a000-000000000010', '5515', '2025-03-01', '12345678')
  ON CONFLICT (bemiddeling_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_spec (primair)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, agb_code)
  VALUES ('a0000005-0022-4000-a000-000000000010', 'a0000005-0021-4000-a000-000000000010', '7', '810', '12345678', '5515', :'seed_moment'::timestamptz, '2025-03-15', '1', 6000, '12345678')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_spec (extra)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, agb_code)
  VALUES ('a0000005-0022-4000-a000-000000000020', 'a0000005-0021-4000-a000-000000000010', '7', '810', '87654321', '5515', :'seed_moment'::timestamptz, '2025-03-15', '1', 4000, '12345678')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_regiehouder
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000005-0025-4000-a000-000000000010', 'a0000005-0021-4000-a000-000000000010', '12345678', '1', '2025-03-15', '12345678')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactpersoon
INSERT INTO br_cache_contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum, geboortedatum, agb_code)
  VALUES ('a0000005-0026-4000-a000-000000000010', 'a0000005-0020-4000-a000-000000000010', 1, 1, '12', 'Testcontact', 'Jan', '2025-03-15', '1955-06-15', '12345678')
  ON CONFLICT (contactpersoon_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactgegevens (CP1)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000005-0028-4000-a000-000000000010', 'a0000005-0026-4000-a000-000000000010', '02', '''s-Gravelandseweg', 555, '3119 XT', 'Schiedam', 'NL', '0698765432', '2025-03-15', '12345678')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactpersoon 2
INSERT INTO br_cache_contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum, agb_code)
  VALUES ('a0000005-0026-4000-a000-000000000020', 'a0000005-0020-4000-a000-000000000010', 2, 2, '10', 'Pieters-Bakker', 'Johanna', '2025-03-15', '12345678')
  ON CONFLICT (contactpersoon_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactgegevens (CP2)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000005-0028-4000-a000-000000000020', 'a0000005-0026-4000-a000-000000000020', '02', '''s-Gravelandseweg', 555, '3119 XT', 'Schiedam', 'NL', '0687654321', '2025-03-15', '12345678')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactgegevens (cliënt)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000005-0027-4000-a000-000000000010', 'a0000005-0020-4000-a000-000000000010', '02', '''s-Gravelandseweg', 555, '3119 XT', 'Schiedam', 'NL', '0612345678', '2025-03-15', '12345678')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(12345678): indicatie_cache
INSERT INTO indicatie_cache (wlz_indicatie_id, bsn, snapshot, agb_code)
  VALUES ('a0000005-0002-4000-a000-000000000010', '999990056', '{"wlzindicatieID":"a0000005-0002-4000-a000-000000000010","bsn":"999990056","besluitnummer":405,"soortWlzindicatie":"1","afgiftedatum":"2025-03-01","ingangsdatum":"2025-03-15","einddatum":null,"meerzorg":null,"initieelVerantwoordelijkZorgkantoor":"5515","vervaldatum":null,"commentaar":null,"client":{"clientID":"a0000005-0001-4000-a000-000000000010","bsn":"999990056","geheimeClient":"2","geboorteDatum":"1943-01-19","geboortedatumGebruik":null,"geslacht":"2","burgerlijkeStaat":null,"geslachtsnaam":"Pieters","voorvoegselGeslachtsnaam":null,"partnernaam":null,"voorvoegselPartnernaam":null,"voornamen":"Maria Johanna","roepnaam":"Riet","voorletters":null,"naamGebruik":"1","leefeenheid":"6","agbcodeHuisarts":null,"communicatieVorm":null,"taal":null,"commentaar":null,"contactPersoon":[{"contactPersoonID":"a0000005-0005-4000-a000-000000000010","relatienummer":1,"volgorde":1,"soortRelatie":"12","geslachtsnaam":"Testcontact","voornamen":"Jan","geboorteDatum":"1955-06-15","ingangsdatum":"2025-03-15"},{"contactPersoonID":"a0000005-0005-4000-a000-000000000020","relatienummer":2,"volgorde":2,"soortRelatie":"10","geslachtsnaam":"Pieters-Bakker","voornamen":"Johanna","geboorteDatum":null,"ingangsdatum":"2025-03-15"}],"contactGegevens":[{"contactGegevensID":"a0000005-0006-4000-a000-000000000010","adressoort":"01","straatnaam":"''s-Gravelandseweg","huisnummer":555,"postcode":"3119 XT","plaatsnaam":"Schiedam","landcode":"NL","ingangsdatum":"2025-03-15"}]},"grondslag":[{"grondslagID":"a0000005-0003-4000-a000-000000000010","grondslag":"05","volgorde":1},{"grondslagID":"a0000005-0003-4000-a000-000000000020","grondslag":"01","volgorde":2},{"grondslagID":"a0000005-0003-4000-a000-000000000030","grondslag":"04","volgorde":3}],"geindiceerdZorgzwaartepakket":[{"geindiceerdZorgzwaartepakketID":"a0000005-0004-4000-a000-000000000010","zzpCode":"810","ingangsdatum":"2025-03-15","einddatum":null,"financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null},{"geindiceerdZorgzwaartepakketID":"a0000005-0004-4000-a000-000000000020","zzpCode":"754","ingangsdatum":"2025-03-15","einddatum":null,"financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null}],"stoornis":[{"stoornisID":"a0000005-0010-4000-a000-000000000010","grondslag":"05"}],"beperking":[{"beperkingID":"a0000005-0008-4000-a000-000000000010","categorie":"1","duur":"1"}],"stoornisScore":[{"stoornisScoreID":"a0000005-0011-4000-a000-000000000010","stoornisID":"a0000005-0010-4000-a000-000000000010","stoornisVraag":"1","stoornisScore":"2"}],"beperkingScore":[{"beperkingScoreID":"a0000005-0009-4000-a000-000000000010","beperkingID":"a0000005-0008-4000-a000-000000000010","beperkingVraag":"1","beperkingScore":"3"}],"wzd":null}', '12345678')
  ON CONFLICT (wlz_indicatie_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_client
INSERT INTO br_cache_client (client_id, bsn, leefeenheid, agb_code)
  VALUES ('a0000005-0020-4000-a000-000000000010', '999990056', '6', '87654321')
  ON CONFLICT (client_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_bemiddeling
INSERT INTO br_cache_bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, agb_code)
  VALUES ('a0000005-0021-4000-a000-000000000010', 'a0000005-0020-4000-a000-000000000010', 'a0000005-0002-4000-a000-000000000010', '5515', '2025-03-01', '87654321')
  ON CONFLICT (bemiddeling_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_spec (primair)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, agb_code)
  VALUES ('a0000005-0022-4000-a000-000000000010', 'a0000005-0021-4000-a000-000000000010', '7', '810', '12345678', '5515', :'seed_moment'::timestamptz, '2025-03-15', '1', 6000, '87654321')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_spec (extra)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, agb_code)
  VALUES ('a0000005-0022-4000-a000-000000000020', 'a0000005-0021-4000-a000-000000000010', '7', '810', '87654321', '5515', :'seed_moment'::timestamptz, '2025-03-15', '1', 4000, '87654321')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_regiehouder
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000005-0025-4000-a000-000000000010', 'a0000005-0021-4000-a000-000000000010', '12345678', '1', '2025-03-15', '87654321')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_contactpersoon
INSERT INTO br_cache_contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum, geboortedatum, agb_code)
  VALUES ('a0000005-0026-4000-a000-000000000010', 'a0000005-0020-4000-a000-000000000010', 1, 1, '12', 'Testcontact', 'Jan', '2025-03-15', '1955-06-15', '87654321')
  ON CONFLICT (contactpersoon_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_contactgegevens (CP1)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000005-0028-4000-a000-000000000010', 'a0000005-0026-4000-a000-000000000010', '02', '''s-Gravelandseweg', 555, '3119 XT', 'Schiedam', 'NL', '0698765432', '2025-03-15', '87654321')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_contactpersoon 2
INSERT INTO br_cache_contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum, agb_code)
  VALUES ('a0000005-0026-4000-a000-000000000020', 'a0000005-0020-4000-a000-000000000010', 2, 2, '10', 'Pieters-Bakker', 'Johanna', '2025-03-15', '87654321')
  ON CONFLICT (contactpersoon_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_contactgegevens (CP2)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000005-0028-4000-a000-000000000020', 'a0000005-0026-4000-a000-000000000020', '02', '''s-Gravelandseweg', 555, '3119 XT', 'Schiedam', 'NL', '0687654321', '2025-03-15', '87654321')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(87654321): br_cache_contactgegevens (cliënt)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000005-0027-4000-a000-000000000010', 'a0000005-0020-4000-a000-000000000010', '02', '''s-Gravelandseweg', 555, '3119 XT', 'Schiedam', 'NL', '0612345678', '2025-03-15', '87654321')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(87654321): indicatie_cache
INSERT INTO indicatie_cache (wlz_indicatie_id, bsn, snapshot, agb_code)
  VALUES ('a0000005-0002-4000-a000-000000000010', '999990056', '{"wlzindicatieID":"a0000005-0002-4000-a000-000000000010","bsn":"999990056","besluitnummer":405,"soortWlzindicatie":"1","afgiftedatum":"2025-03-01","ingangsdatum":"2025-03-15","einddatum":null,"meerzorg":null,"initieelVerantwoordelijkZorgkantoor":"5515","vervaldatum":null,"commentaar":null,"client":{"clientID":"a0000005-0001-4000-a000-000000000010","bsn":"999990056","geheimeClient":"2","geboorteDatum":"1943-01-19","geboortedatumGebruik":null,"geslacht":"2","burgerlijkeStaat":null,"geslachtsnaam":"Pieters","voorvoegselGeslachtsnaam":null,"partnernaam":null,"voorvoegselPartnernaam":null,"voornamen":"Maria Johanna","roepnaam":"Riet","voorletters":null,"naamGebruik":"1","leefeenheid":"6","agbcodeHuisarts":null,"communicatieVorm":null,"taal":null,"commentaar":null,"contactPersoon":[{"contactPersoonID":"a0000005-0005-4000-a000-000000000010","relatienummer":1,"volgorde":1,"soortRelatie":"12","geslachtsnaam":"Testcontact","voornamen":"Jan","geboorteDatum":"1955-06-15","ingangsdatum":"2025-03-15"},{"contactPersoonID":"a0000005-0005-4000-a000-000000000020","relatienummer":2,"volgorde":2,"soortRelatie":"10","geslachtsnaam":"Pieters-Bakker","voornamen":"Johanna","geboorteDatum":null,"ingangsdatum":"2025-03-15"}],"contactGegevens":[{"contactGegevensID":"a0000005-0006-4000-a000-000000000010","adressoort":"01","straatnaam":"''s-Gravelandseweg","huisnummer":555,"postcode":"3119 XT","plaatsnaam":"Schiedam","landcode":"NL","ingangsdatum":"2025-03-15"}]},"grondslag":[{"grondslagID":"a0000005-0003-4000-a000-000000000010","grondslag":"05","volgorde":1},{"grondslagID":"a0000005-0003-4000-a000-000000000020","grondslag":"01","volgorde":2},{"grondslagID":"a0000005-0003-4000-a000-000000000030","grondslag":"04","volgorde":3}],"geindiceerdZorgzwaartepakket":[{"geindiceerdZorgzwaartepakketID":"a0000005-0004-4000-a000-000000000010","zzpCode":"810","ingangsdatum":"2025-03-15","einddatum":null,"financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null},{"geindiceerdZorgzwaartepakketID":"a0000005-0004-4000-a000-000000000020","zzpCode":"754","ingangsdatum":"2025-03-15","einddatum":null,"financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null}],"stoornis":[{"stoornisID":"a0000005-0010-4000-a000-000000000010","grondslag":"05"}],"beperking":[{"beperkingID":"a0000005-0008-4000-a000-000000000010","categorie":"1","duur":"1"}],"stoornisScore":[{"stoornisScoreID":"a0000005-0011-4000-a000-000000000010","stoornisID":"a0000005-0010-4000-a000-000000000010","stoornisVraag":"1","stoornisScore":"2"}],"beperkingScore":[{"beperkingScoreID":"a0000005-0009-4000-a000-000000000010","beperkingID":"a0000005-0008-4000-a000-000000000010","beperkingVraag":"1","beperkingScore":"3"}],"wzd":null}', '87654321')
  ON CONFLICT (wlz_indicatie_id, agb_code) DO NOTHING;

-- ZA(12345678): za_client LR "Mevrouw Pieters"
INSERT INTO za_client (za_client_id, bsn, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000005-0050-4000-a000-000000000010', '999990056', '12345678', 'GESYNCHRONISEERD', 'a0000005-0040-4000-a000-000000000010')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- ZA(12345678): za_levering (bemspec …000010)
INSERT INTO za_levering (za_levering_id, za_client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor, sync_status, centrale_register_id)
  VALUES ('a0000005-0051-4000-a000-000000000010', 'a0000005-0050-4000-a000-000000000010', 'a0000005-0022-4000-a000-000000000010', '12345678', '5515', '5515', 'GESYNCHRONISEERD', 'a0000005-0041-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): za_leveringperiode (2025-03-20)
INSERT INTO za_leveringperiode (za_leveringperiode_id, za_levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000005-0052-4000-a000-000000000010', 'a0000005-0051-4000-a000-000000000010', '2025-03-20', :'seed_moment'::timestamptz, '2025-03-15', '12345678', 'GESYNCHRONISEERD', 'a0000005-0042-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): za_verzoek (2025-04-15)
INSERT INTO za_verzoek (za_verzoek_id, za_levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000005-0056-4000-a000-000000000010', 'a0000005-0051-4000-a000-000000000010', '2025-04-15', '810', '1', '7', '12345678', 'GESYNCHRONISEERD', 'a0000005-0046-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): za_verzoekaanbieder (12345678)
INSERT INTO za_verzoekaanbieder (za_verzoekaanbieder_id, za_verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000005-0057-4000-a000-000000000010', 'a0000005-0056-4000-a000-000000000010', '12345678', '2025-05-01', 6000, '1', '12345678', 'GESYNCHRONISEERD', 'a0000005-0047-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): za_verzoekaanbieder (87654321)
INSERT INTO za_verzoekaanbieder (za_verzoekaanbieder_id, za_verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000005-0057-4000-a000-000000000020', 'a0000005-0056-4000-a000-000000000010', '87654321', '2025-05-01', 4000, '2', '12345678', 'GESYNCHRONISEERD', 'a0000005-0047-4000-a000-000000000020')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): za_client LR "Mevrouw Pieters"
INSERT INTO za_client (za_client_id, bsn, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000005-0050-4000-a000-000000000020', '999990056', '87654321', 'GESYNCHRONISEERD', 'a0000005-0040-4000-a000-000000000020')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- ZA(87654321): za_levering (bemspec …000020)
INSERT INTO za_levering (za_levering_id, za_client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor, sync_status, centrale_register_id)
  VALUES ('a0000005-0051-4000-a000-000000000020', 'a0000005-0050-4000-a000-000000000020', 'a0000005-0022-4000-a000-000000000020', '87654321', '5515', '5515', 'GESYNCHRONISEERD', 'a0000005-0041-4000-a000-000000000020')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): za_leveringperiode (2025-03-20)
INSERT INTO za_leveringperiode (za_leveringperiode_id, za_levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000005-0052-4000-a000-000000000020', 'a0000005-0051-4000-a000-000000000020', '2025-03-20', :'seed_moment'::timestamptz, '2025-03-15', '87654321', 'GESYNCHRONISEERD', 'a0000005-0042-4000-a000-000000000020')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): lr_cache_client (van 87654321)
INSERT INTO lr_cache_client (client_id, bsn, agb_code)
  VALUES ('a0000005-0040-4000-a000-000000000020', '999990056', '12345678')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): lr_cache_levering (van 87654321)
INSERT INTO lr_cache_levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code)
  VALUES ('a0000005-0041-4000-a000-000000000020', 'a0000005-0040-4000-a000-000000000020', 'a0000005-0022-4000-a000-000000000020', '12345678')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): lr_cache_leveringperiode
INSERT INTO lr_cache_leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000005-0042-4000-a000-000000000020', 'a0000005-0041-4000-a000-000000000020', '2025-03-20', :'seed_moment'::timestamptz, '2025-03-15', '12345678')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_client (van 12345678)
INSERT INTO lr_cache_client (client_id, bsn, agb_code)
  VALUES ('a0000005-0040-4000-a000-000000000010', '999990056', '87654321')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_levering (van 12345678)
INSERT INTO lr_cache_levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code)
  VALUES ('a0000005-0041-4000-a000-000000000010', 'a0000005-0040-4000-a000-000000000010', 'a0000005-0022-4000-a000-000000000010', '87654321')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_leveringperiode
INSERT INTO lr_cache_leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000005-0042-4000-a000-000000000010', 'a0000005-0041-4000-a000-000000000010', '2025-03-20', :'seed_moment'::timestamptz, '2025-03-15', '87654321')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_verzoek (2025-04-15)
INSERT INTO lr_cache_verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, agb_code)
  VALUES ('a0000005-0046-4000-a000-000000000010', 'a0000005-0041-4000-a000-000000000010', '2025-04-15', '810', '1', '7', '87654321')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_verzoekaanbieder (12345678)
INSERT INTO lr_cache_verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('a0000005-0047-4000-a000-000000000010', 'a0000005-0046-4000-a000-000000000010', '12345678', '2025-05-01', 6000, '1', '87654321')
  ON CONFLICT DO NOTHING;

-- ZA(87654321): lr_cache_verzoekaanbieder (87654321)
INSERT INTO lr_cache_verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('a0000005-0047-4000-a000-000000000020', 'a0000005-0046-4000-a000-000000000010', '87654321', '2025-05-01', 4000, '2', '87654321')
  ON CONFLICT DO NOTHING;

-- ── Cliënt 6: De heer De Groot (BSN 999990068) — Historisch (einddatum) ───
-- Afgelopen indicatie en beëindigde bemiddeling. DH met einddatum (BRB0048). Voor het testen van datum-filters en historische raadplegingen.

-- ZA(12345678): br_cache_client
INSERT INTO br_cache_client (client_id, bsn, leefeenheid, agb_code)
  VALUES ('a0000006-0020-4000-a000-000000000010', '999990068', '1', '12345678')
  ON CONFLICT (client_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_bemiddeling
INSERT INTO br_cache_bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, verantwoordelijkheid_einddatum, agb_code)
  VALUES ('a0000006-0021-4000-a000-000000000010', 'a0000006-0020-4000-a000-000000000010', 'a0000006-0002-4000-a000-000000000010', '5515', '2022-01-15', :'seed_einddatum', '12345678')
  ON CONFLICT (bemiddeling_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_spec (primair)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, opname, toewijzing_einddatum, agb_code)
  VALUES ('a0000006-0022-4000-a000-000000000010', 'a0000006-0021-4000-a000-000000000010', '4', '754', '12345678', '5515', :'seed_moment'::timestamptz, '2022-02-01', '1', 10000, '1', :'seed_einddatum', '12345678')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_regiehouder
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, einddatum, agb_code)
  VALUES ('a0000006-0025-4000-a000-000000000010', 'a0000006-0021-4000-a000-000000000010', '12345678', '2', '2022-02-01', :'seed_einddatum', '12345678')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(12345678): br_cache_contactgegevens (cliënt)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000006-0027-4000-a000-000000000010', 'a0000006-0020-4000-a000-000000000010', '02', 'Postbus', 383, '8000 AJ', 'Zwolle', 'NL', '0612345678', '2022-02-01', '12345678')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(12345678): indicatie_cache
INSERT INTO indicatie_cache (wlz_indicatie_id, bsn, snapshot, agb_code)
  VALUES ('a0000006-0002-4000-a000-000000000010', '999990068', ('{"wlzindicatieID":"a0000006-0002-4000-a000-000000000010","bsn":"999990068","besluitnummer":406,"soortWlzindicatie":"1","afgiftedatum":"2022-01-15","ingangsdatum":"2022-02-01","einddatum":"' || :'seed_einddatum' || '","meerzorg":null,"initieelVerantwoordelijkZorgkantoor":"5515","vervaldatum":null,"commentaar":null,"client":{"clientID":"a0000006-0001-4000-a000-000000000010","bsn":"999990068","geheimeClient":"2","geboorteDatum":"1938-12-01","geboortedatumGebruik":null,"geslacht":"1","burgerlijkeStaat":null,"geslachtsnaam":"De Groot","voorvoegselGeslachtsnaam":null,"partnernaam":null,"voorvoegselPartnernaam":null,"voornamen":"Willem","roepnaam":"Wim","voorletters":null,"naamGebruik":"1","leefeenheid":"1","agbcodeHuisarts":null,"communicatieVorm":null,"taal":null,"commentaar":null,"contactPersoon":[],"contactGegevens":[{"contactGegevensID":"a0000006-0006-4000-a000-000000000010","adressoort":"01","straatnaam":"Postbus","huisnummer":383,"postcode":"8000 AJ","plaatsnaam":"Zwolle","landcode":"NL","ingangsdatum":"2022-02-01"}]},"grondslag":[{"grondslagID":"a0000006-0003-4000-a000-000000000010","grondslag":"02","volgorde":1}],"geindiceerdZorgzwaartepakket":[{"geindiceerdZorgzwaartepakketID":"a0000006-0004-4000-a000-000000000010","zzpCode":"754","ingangsdatum":"2022-02-01","einddatum":"' || :'seed_einddatum' || '","financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null}],"stoornis":[],"beperking":[],"stoornisScore":[],"beperkingScore":[],"wzd":null}')::jsonb, '12345678')
  ON CONFLICT (wlz_indicatie_id, agb_code) DO NOTHING;

-- ZA(12345678): za_client LR "De heer De Groot"
INSERT INTO za_client (za_client_id, bsn, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000006-0050-4000-a000-000000000010', '999990068', '12345678', 'GESYNCHRONISEERD', 'a0000006-0040-4000-a000-000000000010')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- ZA(12345678): za_levering (bemspec …000010)
INSERT INTO za_levering (za_levering_id, za_client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor, sync_status, centrale_register_id)
  VALUES ('a0000006-0051-4000-a000-000000000010', 'a0000006-0050-4000-a000-000000000010', 'a0000006-0022-4000-a000-000000000010', '12345678', '5515', '5515', 'GESYNCHRONISEERD', 'a0000006-0041-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(12345678): za_leveringperiode (2022-02-15)
INSERT INTO za_leveringperiode (za_leveringperiode_id, za_levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, einddatum, beeindiging_reden, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000006-0052-4000-a000-000000000010', 'a0000006-0051-4000-a000-000000000010', '2022-02-15', :'seed_moment'::timestamptz, '2022-02-01', :'seed_einddatum', '19', '12345678', 'GESYNCHRONISEERD', 'a0000006-0042-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- Geen Afstel: de levering is gestart en per de einddatum definitief beëindigd
-- (reden 19, LRI0006). Een Afstel kan alleen als de levering niet (opnieuw)
-- is gestart (LRI0008) en mag niet overlappen met een periode (LRG0002).

-- ── Cliënt 7: Mevrouw Visser (BSN 999990081) — Zorgkantoor in een andere regio ─
-- Woont in Amsterdam (verantwoordelijk zorgkantoor 5515); de zorgaanbieder heeft een contract met
-- Nijmegen, dus uitvoerend zorgkantoor 5508 (Bemiddelingspecificatie.uitvoerendZorgkantoor, BRB0070).
-- 5508 krijgt toegang alleen via IRA0002 (indicatie) en LRA0001 (levering).

-- ZA(11223344): br_cache_client
INSERT INTO br_cache_client (client_id, bsn, leefeenheid, agb_code)
  VALUES ('a0000007-0020-4000-a000-000000000010', '999990081', '1', '11223344')
  ON CONFLICT (client_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_bemiddeling
INSERT INTO br_cache_bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, agb_code)
  VALUES ('a0000007-0021-4000-a000-000000000010', 'a0000007-0020-4000-a000-000000000010', 'a0000007-0002-4000-a000-000000000010', '5515', '2025-03-01', '11223344')
  ON CONFLICT (bemiddeling_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_spec (primair)
INSERT INTO br_cache_bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, instelling, uitvoerend_zorgkantoor, vaststelling_moment, toewijzing_ingangsdatum, soort_toewijzing, percentage, opname, agb_code)
  VALUES ('a0000007-0022-4000-a000-000000000010', 'a0000007-0021-4000-a000-000000000010', '4', '754', '11223344', '5508', :'seed_moment'::timestamptz, '2025-03-15', '1', 10000, '1', '11223344')
  ON CONFLICT (bemiddelingspecificatie_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_regiehouder
INSERT INTO br_cache_regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, agb_code)
  VALUES ('a0000007-0025-4000-a000-000000000010', 'a0000007-0021-4000-a000-000000000010', '11223344', '2', '2025-03-15', '11223344')
  ON CONFLICT (regiehouder_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_contactpersoon
INSERT INTO br_cache_contactpersoon (contactpersoon_id, client_id, relatienummer, volgorde, soort_relatie, geslachtsnaam, voornamen, ingangsdatum, agb_code)
  VALUES ('a0000007-0026-4000-a000-000000000010', 'a0000007-0020-4000-a000-000000000010', 1, 1, '16', 'Testcontact', 'Jan', '2025-03-15', '11223344')
  ON CONFLICT (contactpersoon_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_contactgegevens (CP1)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, contactpersoon_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000007-0028-4000-a000-000000000010', 'a0000007-0026-4000-a000-000000000010', '02', 'Prinsengracht', 100, '1015 DZ', 'Amsterdam', 'NL', '0698765432', '2025-03-15', '11223344')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(11223344): br_cache_contactgegevens (cliënt)
INSERT INTO br_cache_contactgegevens (contactgegevens_id, client_id, adressoort, straatnaam, huisnummer, postcode, plaatsnaam, land, telefoonnummer_01, ingangsdatum, agb_code)
  VALUES ('a0000007-0027-4000-a000-000000000010', 'a0000007-0020-4000-a000-000000000010', '02', 'Prinsengracht', 100, '1015 DZ', 'Amsterdam', 'NL', '0611223344', '2025-03-15', '11223344')
  ON CONFLICT (contactgegevens_id, agb_code) DO NOTHING;

-- ZA(11223344): indicatie_cache
INSERT INTO indicatie_cache (wlz_indicatie_id, bsn, snapshot, agb_code)
  VALUES ('a0000007-0002-4000-a000-000000000010', '999990081', '{"wlzindicatieID":"a0000007-0002-4000-a000-000000000010","bsn":"999990081","besluitnummer":407,"soortWlzindicatie":"1","afgiftedatum":"2025-03-01","ingangsdatum":"2025-03-15","einddatum":null,"meerzorg":null,"initieelVerantwoordelijkZorgkantoor":"5515","vervaldatum":null,"commentaar":null,"client":{"clientID":"a0000007-0001-4000-a000-000000000010","bsn":"999990081","geheimeClient":"2","geboorteDatum":"1949-04-22","geboortedatumGebruik":null,"geslacht":"2","burgerlijkeStaat":null,"geslachtsnaam":"Visser","voorvoegselGeslachtsnaam":null,"partnernaam":null,"voorvoegselPartnernaam":null,"voornamen":"Johanna","roepnaam":"Jo","voorletters":null,"naamGebruik":"1","leefeenheid":"1","agbcodeHuisarts":null,"communicatieVorm":null,"taal":null,"commentaar":null,"contactPersoon":[{"contactPersoonID":"a0000007-0005-4000-a000-000000000010","relatienummer":1,"volgorde":1,"soortRelatie":"16","geslachtsnaam":"Testcontact","voornamen":"Jan","geboorteDatum":null,"ingangsdatum":"2025-03-15"}],"contactGegevens":[{"contactGegevensID":"a0000007-0006-4000-a000-000000000010","adressoort":"01","straatnaam":"Prinsengracht","huisnummer":100,"postcode":"1015 DZ","plaatsnaam":"Amsterdam","landcode":"NL","ingangsdatum":"2025-03-15"}]},"grondslag":[{"grondslagID":"a0000007-0003-4000-a000-000000000010","grondslag":"02","volgorde":1}],"geindiceerdZorgzwaartepakket":[{"geindiceerdZorgzwaartepakketID":"a0000007-0004-4000-a000-000000000010","zzpCode":"754","ingangsdatum":"2025-03-15","einddatum":null,"financiering":"1","voorkeurClient":null,"instellingVoorkeur":null,"commentaar":null}],"stoornis":[],"beperking":[],"stoornisScore":[],"beperkingScore":[],"wzd":null}', '11223344')
  ON CONFLICT (wlz_indicatie_id, agb_code) DO NOTHING;

-- ZA(11223344): za_client LR "Mevrouw Visser"
INSERT INTO za_client (za_client_id, bsn, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000007-0050-4000-a000-000000000010', '999990081', '11223344', 'GESYNCHRONISEERD', 'a0000007-0040-4000-a000-000000000010')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- ZA(11223344): za_levering (bemspec …000010)
INSERT INTO za_levering (za_levering_id, za_client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor, sync_status, centrale_register_id)
  VALUES ('a0000007-0051-4000-a000-000000000010', 'a0000007-0050-4000-a000-000000000010', 'a0000007-0022-4000-a000-000000000010', '11223344', '5515', '5508', 'GESYNCHRONISEERD', 'a0000007-0041-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(11223344): za_leveringperiode (2025-03-18)
INSERT INTO za_leveringperiode (za_leveringperiode_id, za_levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000007-0052-4000-a000-000000000010', 'a0000007-0051-4000-a000-000000000010', '2025-03-18', :'seed_moment'::timestamptz, '2025-03-15', '11223344', 'GESYNCHRONISEERD', 'a0000007-0042-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;

-- ZA(11223344): za_behandelingperiode (2025-03-18)
INSERT INTO za_behandelingperiode (za_behandelingperiode_id, za_leveringperiode_id, ingangsdatum, agb_code, sync_status, centrale_register_id)
  VALUES ('a0000007-0053-4000-a000-000000000010', 'a0000007-0052-4000-a000-000000000010', '2025-03-18', '11223344', 'GESYNCHRONISEERD', 'a0000007-0043-4000-a000-000000000010')
  ON CONFLICT DO NOTHING;
