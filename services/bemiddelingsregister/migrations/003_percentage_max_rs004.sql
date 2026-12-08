-- 003_percentage_max_rs004.sql
-- Percentage-grenzen conform het informatiemodel.
--
-- Spec-bronnen:
--   - iwlz-specs/bemiddelingsregister-1/elementen/Bemiddelingspecificatie.percentage.md
--   - iwlz-specs/bemiddelingsregister-1/elementen/Bemiddelingspecificatie.pgbPercentage.md
--     RS001 "Minimale waarde 0", RS004 "Maximale waarde 99999 (5*9)";
--     BRI0006: honderdste procenten (10000 = 100%).
--
-- 001_initial.sql begrensde beide kolommen op 10000 (100%). Het model staat
-- meer toe: een MPT-toewijzing met extra budget is bijvoorbeeld 12000 (120%),
-- zoals casus 09 van de casuïstiek. 001_initial.sql is gelijktijdig aangepast
-- voor verse installaties; deze migratie corrigeert bestaande databases.
-- Verruimen kan bestaande rijen niet ongeldig maken.

BEGIN;

ALTER TABLE public.bemiddelingspecificatie
  DROP CONSTRAINT IF EXISTS chk_percentage,
  ADD CONSTRAINT chk_percentage CHECK (((percentage IS NULL) OR ((percentage >= 0) AND (percentage <= 99999)))),
  DROP CONSTRAINT IF EXISTS chk_pgb_percentage,
  ADD CONSTRAINT chk_pgb_percentage CHECK (((pgb_percentage IS NULL) OR ((pgb_percentage >= 0) AND (pgb_percentage <= 99999))));

COMMIT;
