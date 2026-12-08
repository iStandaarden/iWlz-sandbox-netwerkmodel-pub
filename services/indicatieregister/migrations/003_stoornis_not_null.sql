-- 003_stoornis_not_null.sql
-- ITEM-0023: Stoornis sleutelattributen NOT NULL afdwingen
--
-- Spec: iwlz-specs/indicatieregister-2/klassen/Stoornis.md
--   Sleutel-attributen (sleutel = ja, multipliciteit 1):
--     - stoornisID           (PK, al NOT NULL)
--     - wlzIndicatieID       (FK, al NOT NULL)
--     - grondslag            (varchar(2), al NOT NULL in 001_initial.sql)
--     - diagnoseCodelijst    (varchar(10), nullable in 001_initial.sql)
--     - ziektebeeldStoornis  (varchar(8),  nullable in 001_initial.sql)
--
-- Audit-bevindingen A4 en A5 (docs/audits/2026-05-25_ciz-portaal.md):
-- de DB liet een stoornis-rij zonder diagnoseCodelijst of
-- ziektebeeldStoornis toe, terwijl de spec deze velden als sleutel
-- markeert (mult=1). Deze migratie sluit dat gat aan de DB-zijde.
--
-- Backfill: GEEN. Deze velden zijn sleutelattributen — er bestaat geen
-- spec-conforme default. Bij een verse `docker compose down -v` zijn er
-- geen stoornis-rijen, dus de migratie slaagt altijd. Mocht er ooit
-- een NULL-rij bestaan, dan moet die eerst handmatig hersteld of
-- verwijderd worden (geen stille default-injectie zoals bij ITEM-0022,
-- want bij Client betrof het geslacht/leefeenheid met een neutrale
-- codelijst-waarde 'Onbekend'; voor diagnoseCodelijst en
-- ziektebeeldStoornis bestaat zo'n waarde niet).
--
-- Buiten scope (zie qa-pre punt 3): IRG0012 conditioneel verplichte
-- diagnoseSubcodelijst bij diagnoseCodelijst in {014, 019, 021, 023, 024}.

BEGIN;

ALTER TABLE public.stoornis
  ALTER COLUMN diagnose_codelijst   SET NOT NULL,
  ALTER COLUMN ziektebeeld_stoornis SET NOT NULL;

COMMIT;
