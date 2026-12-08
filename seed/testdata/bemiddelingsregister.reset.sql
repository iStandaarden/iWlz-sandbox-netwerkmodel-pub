-- ═══════════════════════════════════════════════════════════════════
-- Testdata verwijderen: Bemiddelingsregister (BR, bronhouder zorgkantoor)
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

DELETE FROM contactgegevens WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081')) OR contactpersoon_id IN (SELECT contactpersoon_id FROM contactpersoon WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081')));
DELETE FROM contactpersoon WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081'));
DELETE FROM overdrachtspecificatie WHERE overdracht_id IN (SELECT o.overdracht_id FROM overdracht o JOIN bemiddeling b ON o.bemiddeling_id = b.bemiddeling_id JOIN client c ON b.client_id = c.client_id WHERE c.bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081'));
DELETE FROM overdracht WHERE bemiddeling_id IN (SELECT b.bemiddeling_id FROM bemiddeling b JOIN client c ON b.client_id = c.client_id WHERE c.bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081'));
DELETE FROM regiehouder WHERE bemiddeling_id IN (SELECT b.bemiddeling_id FROM bemiddeling b JOIN client c ON b.client_id = c.client_id WHERE c.bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081'));
DELETE FROM bemiddelingspecificatie WHERE bemiddeling_id IN (SELECT b.bemiddeling_id FROM bemiddeling b JOIN client c ON b.client_id = c.client_id WHERE c.bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081'));
DELETE FROM bemiddeling WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081'));
DELETE FROM client WHERE bsn IN ('999990019','999990020','999990032','999990044','999990056','999990068','999990081');
