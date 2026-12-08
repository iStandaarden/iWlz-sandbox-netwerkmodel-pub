-- 003_toewijzing_percentage_zonder_max.sql
-- VerzoekAanbieder.toewijzingPercentage zonder bovengrens, conform het model.
--
-- Spec-bronnen:
--   - iwlz-specs/leveringsregister-1/elementen/Verzoek aanbieder.toewijzingPercentage.md
--     datatype LDT_Percentage; enige regel LRG0041 (hele procenten).
--   - iwlz-specs/leveringsregister-1/datatypen/LDT_Percentage.md
--     Integer in honderdste procenten, geen minimum- of maximumregel.
--
-- 001_initial.sql begrensde de kolom op 10000 (100%). Een verzoek om extra
-- budget vraagt meer dan 100% aan (casuïstiek: 11000, 12000, 17500).
-- De ondergrens 0 blijft: een negatief percentage heeft geen betekenis.
-- 001_initial.sql is gelijktijdig aangepast voor verse installaties; deze
-- migratie corrigeert bestaande databases.

BEGIN;

ALTER TABLE public.verzoekaanbieder
  DROP CONSTRAINT IF EXISTS chk_toewijzing_percentage,
  ADD CONSTRAINT chk_toewijzing_percentage CHECK ((toewijzing_percentage >= 0));

COMMIT;
