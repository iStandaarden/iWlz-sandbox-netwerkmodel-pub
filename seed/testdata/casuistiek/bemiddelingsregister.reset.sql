-- ═══════════════════════════════════════════════════════════════════
-- Casuïstiek verwijderen: Bemiddelingsregister (BR)
-- ───────────────────────────────────────────────────────────────────
-- GEGENEREERD — niet met de hand wijzigen. Bron: de casuïstiek-fixtures
-- van het developer-portaal (services/developer-portaal/src/fixtures).
-- Opnieuw maken: node scripts/genereer-casuistiek-seed.js
-- 18 cliënten, 30 bemiddelingen, 45 leveringen.
-- ═══════════════════════════════════════════════════════════════════

DELETE FROM regiehouder WHERE bemiddeling_id IN (SELECT b.bemiddeling_id FROM bemiddeling b JOIN client c ON b.client_id = c.client_id WHERE c.bsn IN ('999911020','999922010','999922011','999922012','999922013','999922014','999922015','999922016','999922017','999922018','999922019','999922020','999922021','999922022','999922023','999922050','999922060','999922070'));
DELETE FROM bemiddelingspecificatie WHERE bemiddeling_id IN (SELECT b.bemiddeling_id FROM bemiddeling b JOIN client c ON b.client_id = c.client_id WHERE c.bsn IN ('999911020','999922010','999922011','999922012','999922013','999922014','999922015','999922016','999922017','999922018','999922019','999922020','999922021','999922022','999922023','999922050','999922060','999922070'));
DELETE FROM bemiddeling WHERE client_id IN (SELECT client_id FROM client WHERE bsn IN ('999911020','999922010','999922011','999922012','999922013','999922014','999922015','999922016','999922017','999922018','999922019','999922020','999922021','999922022','999922023','999922050','999922060','999922070'));
DELETE FROM client WHERE bsn IN ('999911020','999922010','999922011','999922012','999922013','999922014','999922015','999922016','999922017','999922018','999922019','999922020','999922021','999922022','999922023','999922050','999922060','999922070');
