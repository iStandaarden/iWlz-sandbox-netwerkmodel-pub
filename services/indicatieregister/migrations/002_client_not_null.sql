-- 002_client_not_null.sql
-- ITEM-0022: Client mult=1 attributen NOT NULL afdwingen
--
-- Spec: iwlz-specs/indicatieregister-2/klassen/Client.md
--   - Client.geslacht         multipliciteit 1 (LDT_Geslacht / COD046)
--   - Client.geslachtsnaam    multipliciteit 1 (LDT_Naam)
--   - Client.leefeenheid      multipliciteit 1 (LDT_Leefeenheid / COD478)
--
-- 001_initial.sql laat deze drie kolommen nullable; deze migratie maakt
-- ze NOT NULL na backfill van eventueel bestaande NULL-rijen.
--
-- Backfill-defaults (spec-conform):
--   geslacht       = '0'         (COD046: Onbekend)
--   geslachtsnaam  = 'Onbekend'  (LDT_Naam, vrije tekst — geen codelijst)
--   leefeenheid    = '9'         (COD478: Onbekend)
--
-- Buiten scope (zie ITEM-0025): kolomlengte leefeenheid varchar(2) ↔ RS008
-- max 1 positie. Wordt in een latere migratie geadresseerd op klasse-niveau.

BEGIN;

-- Backfill: vul eventuele bestaande NULL-rijen met spec-conforme defaults.
UPDATE public.client
   SET geslacht = '0'
 WHERE geslacht IS NULL;

UPDATE public.client
   SET geslachtsnaam = 'Onbekend'
 WHERE geslachtsnaam IS NULL;

UPDATE public.client
   SET leefeenheid = '9'
 WHERE leefeenheid IS NULL;

-- NOT NULL-constraints aanzetten.
ALTER TABLE public.client
  ALTER COLUMN geslacht       SET NOT NULL,
  ALTER COLUMN geslachtsnaam  SET NOT NULL,
  ALTER COLUMN leefeenheid    SET NOT NULL;

COMMIT;
