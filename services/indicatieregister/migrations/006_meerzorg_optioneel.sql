-- 006_meerzorg_optioneel.sql
-- WlzIndicatie.meerzorg optioneel, zonder default '2'.
--
-- Spec-bronnen:
--   - iwlz-specs/indicatieregister-2/elementen/Wlz indicatie.meerzorg.md
--     datatype LDT_JaNee (COD260), multipliciteit [0..1]
--     (ook [0..1] in indicatieregister-3).
--   - iwlz-specs/indicatieregister-2/regels/invulinstructie/IRI0007.md
--     "Het CIZ vult het element met de waarde '1' (Ja) of laat het leeg."
--     De waarde '2' wordt (vooralsnog) niet gebruikt.
--
-- 001_initial.sql definieerde `meerzorg varchar(1) DEFAULT '2' NOT NULL`,
-- waardoor elke indicatie zonder meerzorg als '2' (Nee) werd opgeslagen
-- en via GraphQL werd teruggegeven. 001_initial.sql is gelijktijdig
-- aangepast voor verse installaties; deze migratie corrigeert bestaande
-- databases.
--
-- Backfill: bestaande '2'-waarden worden leeg gemaakt. Ze zijn ontstaan
-- uit de oude default of uit het CIZ-portaal (dat '2' invulde voor "niet
-- van toepassing"); volgens IRI0007 betekent dat hetzelfde als leeg.
-- Geen CHECK op alleen '1': COD260 kent '2' als geldige waarde en IRI0007
-- is een invulinstructie, geen registerbeperking.
--
-- Let op: migraties draaien automatisch alleen bij een verse database
-- (docker-entrypoint-initdb.d). Bestaande installaties: `docker compose
-- down -v`, of dit bestand met psql uitvoeren op db_indicatieregister.

BEGIN;

ALTER TABLE public.wlz_indicatie
  ALTER COLUMN meerzorg DROP DEFAULT,
  ALTER COLUMN meerzorg DROP NOT NULL;

UPDATE public.wlz_indicatie SET meerzorg = NULL WHERE meerzorg = '2';

COMMIT;
