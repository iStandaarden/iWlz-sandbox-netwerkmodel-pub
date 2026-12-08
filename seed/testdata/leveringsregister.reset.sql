-- ═══════════════════════════════════════════════════════════════════
-- Testdata verwijderen: Leveringsregister (LR, bronhouder zorgaanbieder)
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

DELETE FROM behandelingperiode WHERE leveringperiode_id IN (SELECT leveringperiode_id FROM leveringperiode WHERE levering_id IN (SELECT levering_id FROM levering WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081'))));
DELETE FROM leveringperiode WHERE levering_id IN (SELECT levering_id FROM levering WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081')));
DELETE FROM verzoekaanbieder WHERE verzoek_id IN (SELECT verzoek_id FROM verzoek WHERE levering_id IN (SELECT levering_id FROM levering WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081'))));
DELETE FROM verzoek WHERE levering_id IN (SELECT levering_id FROM levering WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081')));
DELETE FROM uitstelperiode WHERE levering_id IN (SELECT levering_id FROM levering WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081')));
DELETE FROM afstel WHERE levering_id IN (SELECT levering_id FROM levering WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081')));
DELETE FROM levering WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081'));
DELETE FROM client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081');
