-- ═══════════════════════════════════════════════════════════════════
-- Testdata verwijderen: Zorgaanbieder-portaal (lokale DB + caches)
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

DELETE FROM lr_cache_client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081');
DELETE FROM za_verzoekaanbieder WHERE za_verzoek_id IN (SELECT za_verzoek_id FROM za_verzoek WHERE za_levering_id IN (SELECT za_levering_id FROM za_levering WHERE za_client_id IN (SELECT za_client_id FROM za_client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081'))));
DELETE FROM za_verzoek WHERE za_levering_id IN (SELECT za_levering_id FROM za_levering WHERE za_client_id IN (SELECT za_client_id FROM za_client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081')));
DELETE FROM za_afstel WHERE za_levering_id IN (SELECT za_levering_id FROM za_levering WHERE za_client_id IN (SELECT za_client_id FROM za_client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081')));
DELETE FROM za_levering WHERE za_client_id IN (SELECT za_client_id FROM za_client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081'));
DELETE FROM za_client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081');
DELETE FROM br_cache_regiehouder WHERE bemiddeling_id IN (SELECT bemiddeling_id FROM br_cache_bemiddeling WHERE client_id IN (SELECT client_id FROM br_cache_client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081')));
DELETE FROM br_cache_contactgegevens WHERE client_id IN (SELECT client_id FROM br_cache_client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081')) OR contactpersoon_id IN (SELECT contactpersoon_id FROM br_cache_contactpersoon WHERE client_id IN (SELECT client_id FROM br_cache_client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081')));
DELETE FROM br_cache_contactpersoon WHERE client_id IN (SELECT client_id FROM br_cache_client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081'));
DELETE FROM br_cache_bemiddelingspecificatie WHERE bemiddeling_id IN (SELECT bemiddeling_id FROM br_cache_bemiddeling WHERE client_id IN (SELECT client_id FROM br_cache_client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081')));
DELETE FROM br_cache_bemiddeling WHERE client_id IN (SELECT client_id FROM br_cache_client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081'));
DELETE FROM br_cache_client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081');
DELETE FROM indicatie_cache WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081');
