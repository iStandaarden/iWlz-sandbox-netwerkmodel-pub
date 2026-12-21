-- ═══════════════════════════════════════════════════════════════════
-- Testdata laden: Leveringsregister (LR, bronhouder zorgaanbieder)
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

-- LR: Client "Mevrouw De Vries" (12345678)
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('a0000001-0040-4000-a000-000000000010', '999990019', '12345678')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- LR: Levering (12345678, bemspec …000010)
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('a0000001-0041-4000-a000-000000000010', 'a0000001-0040-4000-a000-000000000010', 'a0000001-0022-4000-a000-000000000010', '12345678', '5515', '5515')
  ON CONFLICT DO NOTHING;

-- LR: Leveringperiode (2025-03-18)
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000001-0042-4000-a000-000000000010', 'a0000001-0041-4000-a000-000000000010', '2025-03-18', :'seed_moment'::timestamptz, '2025-03-15', '12345678')
  ON CONFLICT DO NOTHING;

-- LR: Behandelingperiode (2025-03-18)
INSERT INTO behandelingperiode (behandelingperiode_id, leveringperiode_id, ingangsdatum, agb_code)
  VALUES ('a0000001-0043-4000-a000-000000000010', 'a0000001-0042-4000-a000-000000000010', '2025-03-18', '12345678')
  ON CONFLICT DO NOTHING;

-- ── Cliënt 2: De heer Jansen (BSN 999990020) — MPT: meerdere aanbieders ───
-- MPT geleverd door twee aanbieders: 60% bij ZA1, 40% dagbesteding bij ZA2. Geïnspireerd door casus 10A (ketentestplan).

-- LR: Client "De heer Jansen" (12345678)
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('a0000002-0040-4000-a000-000000000010', '999990020', '12345678')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- LR: Client "De heer Jansen" (87654321)
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('a0000002-0040-4000-a000-000000000020', '999990020', '87654321')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- LR: Levering (12345678, bemspec …000010)
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('a0000002-0041-4000-a000-000000000010', 'a0000002-0040-4000-a000-000000000010', 'a0000002-0022-4000-a000-000000000010', '12345678', '5515', '5515')
  ON CONFLICT DO NOTHING;

-- LR: Leveringperiode (2025-03-20)
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000002-0042-4000-a000-000000000010', 'a0000002-0041-4000-a000-000000000010', '2025-03-20', :'seed_moment'::timestamptz, '2025-03-15', '12345678')
  ON CONFLICT DO NOTHING;

-- LR: Levering (87654321, bemspec …000020)
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('a0000002-0041-4000-a000-000000000020', 'a0000002-0040-4000-a000-000000000020', 'a0000002-0022-4000-a000-000000000020', '87654321', '5515', '5508')
  ON CONFLICT DO NOTHING;

-- LR: Leveringperiode (2025-03-20)
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000002-0042-4000-a000-000000000020', 'a0000002-0041-4000-a000-000000000020', '2025-03-20', :'seed_moment'::timestamptz, '2025-03-15', '87654321')
  ON CONFLICT DO NOTHING;

-- ── Cliënt 3: Mevrouw Bakker (BSN 999990032) — Overbrugging → Verblijf ───
-- Wacht op opname bij voorkeuraanbieder (opname=Nee). Ontvangt MPT als overbrugging bij twee andere aanbieders. CZT bij AGB2 (BRB0049). Geïnspireerd door casus 03A/05A.

-- LR: Client "Mevrouw Bakker" (12345678)
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('a0000003-0040-4000-a000-000000000010', '999990032', '12345678')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- LR: Client "Mevrouw Bakker" (87654321)
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('a0000003-0040-4000-a000-000000000020', '999990032', '87654321')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- LR: Client "Mevrouw Bakker" (11223344)
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('a0000003-0040-4000-a000-000000000030', '999990032', '11223344')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- LR: Levering (12345678, bemspec …000010)
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('a0000003-0041-4000-a000-000000000010', 'a0000003-0040-4000-a000-000000000010', 'a0000003-0022-4000-a000-000000000010', '12345678', '5515', '5515')
  ON CONFLICT DO NOTHING;

-- LR: Uitstelperiode (reden=18)
INSERT INTO uitstelperiode (uitstelperiode_id, levering_id, ingangsdatum, vaststelling_moment, reden, leveringsstatus, leveringsstatus_classificatie, agb_code)
  VALUES ('a0000003-0044-4000-a000-000000000010', 'a0000003-0041-4000-a000-000000000010', '2025-03-15', :'seed_moment'::timestamptz, '18', '7', '12', '12345678')
  ON CONFLICT DO NOTHING;

-- LR: Levering (87654321, bemspec …000020)
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('a0000003-0041-4000-a000-000000000020', 'a0000003-0040-4000-a000-000000000020', 'a0000003-0022-4000-a000-000000000020', '87654321', '5515', '5515')
  ON CONFLICT DO NOTHING;

-- LR: Leveringperiode (2025-04-01)
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000003-0042-4000-a000-000000000010', 'a0000003-0041-4000-a000-000000000020', '2025-04-01', :'seed_moment'::timestamptz, '2025-03-28', '87654321')
  ON CONFLICT DO NOTHING;

-- LR: Levering (11223344, bemspec …000030)
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('a0000003-0041-4000-a000-000000000030', 'a0000003-0040-4000-a000-000000000030', 'a0000003-0022-4000-a000-000000000030', '11223344', '5515', '5515')
  ON CONFLICT DO NOTHING;

-- LR: Leveringperiode (2025-04-01)
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000003-0042-4000-a000-000000000020', 'a0000003-0041-4000-a000-000000000030', '2025-04-01', :'seed_moment'::timestamptz, '2025-03-28', '11223344')
  ON CONFLICT DO NOTHING;

-- ── Cliënt 5: Mevrouw Pieters (BSN 999990056) — Uitgebreid (veel relaties) ───
-- Uitgebreide cliënt voor het testen van diepe raadplegingen: meerdere grondslagen, ZZP's, contactpersonen, beperkingen, stoornissen.

-- LR: Client "Mevrouw Pieters" (12345678)
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('a0000005-0040-4000-a000-000000000010', '999990056', '12345678')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- LR: Client "Mevrouw Pieters" (87654321)
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('a0000005-0040-4000-a000-000000000020', '999990056', '87654321')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- LR: Levering (12345678, bemspec …000010)
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('a0000005-0041-4000-a000-000000000010', 'a0000005-0040-4000-a000-000000000010', 'a0000005-0022-4000-a000-000000000010', '12345678', '5515', '5515')
  ON CONFLICT DO NOTHING;

-- LR: Leveringperiode (2025-03-20)
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000005-0042-4000-a000-000000000010', 'a0000005-0041-4000-a000-000000000010', '2025-03-20', :'seed_moment'::timestamptz, '2025-03-15', '12345678')
  ON CONFLICT DO NOTHING;

-- LR: Verzoek (2025-04-15)
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, agb_code)
  VALUES ('a0000005-0046-4000-a000-000000000010', 'a0000005-0041-4000-a000-000000000010', '2025-04-15', '810', '1', '7', '12345678')
  ON CONFLICT DO NOTHING;

-- LR: VerzoekAanbieder (12345678)
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('a0000005-0047-4000-a000-000000000010', 'a0000005-0046-4000-a000-000000000010', '12345678', '2025-05-01', 6000, '1', '12345678')
  ON CONFLICT DO NOTHING;

-- LR: VerzoekAanbieder (87654321)
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('a0000005-0047-4000-a000-000000000020', 'a0000005-0046-4000-a000-000000000010', '87654321', '2025-05-01', 4000, '2', '12345678')
  ON CONFLICT DO NOTHING;

-- LR: Levering (87654321, bemspec …000020)
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('a0000005-0041-4000-a000-000000000020', 'a0000005-0040-4000-a000-000000000020', 'a0000005-0022-4000-a000-000000000020', '87654321', '5515', '5515')
  ON CONFLICT DO NOTHING;

-- LR: Leveringperiode (2025-03-20)
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000005-0042-4000-a000-000000000020', 'a0000005-0041-4000-a000-000000000020', '2025-03-20', :'seed_moment'::timestamptz, '2025-03-15', '87654321')
  ON CONFLICT DO NOTHING;

-- ── Cliënt 6: De heer De Groot (BSN 999990068) — Historisch (einddatum) ───
-- Afgelopen indicatie en beëindigde bemiddeling. DH met einddatum (BRB0048). Voor het testen van datum-filters en historische raadplegingen.

-- LR: Client "De heer De Groot" (12345678)
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('a0000006-0040-4000-a000-000000000010', '999990068', '12345678')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- LR: Levering (12345678, bemspec …000010)
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('a0000006-0041-4000-a000-000000000010', 'a0000006-0040-4000-a000-000000000010', 'a0000006-0022-4000-a000-000000000010', '12345678', '5515', '5515')
  ON CONFLICT DO NOTHING;

-- LR: Leveringperiode (2022-02-15)
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, einddatum, beeindiging_reden, agb_code)
  VALUES ('a0000006-0042-4000-a000-000000000010', 'a0000006-0041-4000-a000-000000000010', '2022-02-15', :'seed_moment'::timestamptz, '2022-02-01', :'seed_einddatum', '19', '12345678')
  ON CONFLICT DO NOTHING;

-- Geen Afstel: de levering is gestart en per de einddatum definitief beëindigd
-- (reden 19, LRI0006). Een Afstel kan alleen als de levering niet (opnieuw)
-- is gestart (LRI0008) en mag niet overlappen met een periode (LRG0002).

-- ── Cliënt 7: Mevrouw Visser (BSN 999990081) — Zorgkantoor in een andere regio ─
-- Woont in Amsterdam (verantwoordelijk zorgkantoor 5515); de zorgaanbieder heeft een contract met
-- Nijmegen, dus uitvoerend zorgkantoor 5508 (Bemiddelingspecificatie.uitvoerendZorgkantoor, BRB0070).
-- 5508 krijgt toegang alleen via IRA0002 (indicatie) en LRA0001 (levering).

-- LR: Client "Mevrouw Visser" (11223344)
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('a0000007-0040-4000-a000-000000000010', '999990081', '11223344')
  ON CONFLICT (bsn, agb_code) DO NOTHING;

-- LR: Levering (11223344, bemspec …000010)
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('a0000007-0041-4000-a000-000000000010', 'a0000007-0040-4000-a000-000000000010', 'a0000007-0022-4000-a000-000000000010', '11223344', '5515', '5508')
  ON CONFLICT DO NOTHING;

-- LR: Leveringperiode (2025-03-18)
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('a0000007-0042-4000-a000-000000000010', 'a0000007-0041-4000-a000-000000000010', '2025-03-18', :'seed_moment'::timestamptz, '2025-03-15', '11223344')
  ON CONFLICT DO NOTHING;

-- LR: Behandelingperiode (2025-03-18)
INSERT INTO behandelingperiode (behandelingperiode_id, leveringperiode_id, ingangsdatum, agb_code)
  VALUES ('a0000007-0043-4000-a000-000000000010', 'a0000007-0042-4000-a000-000000000010', '2025-03-18', '11223344')
  ON CONFLICT DO NOTHING;
