-- 002_ldt_zorgkantoorcode_varchar4.sql
-- ITEM-0014: ZorgkantoorCode-kolommen corrigeren conform RS011
--
-- Spec-bronnen:
--   - iwlz-specs/bemiddelingsregister-1/datatypen/LDT_ZorgkantoorCode.md
--     RS011 "Maximale lengte 4 posities" — LDT_ZorgkantoorCode is gebonden
--     aan codelijst COD001 (Zorgkantoor / UZOVI-codes).
--   - iwlz-specs/bemiddelingsregister-1/elementen/Bemiddeling.verantwoordelijkZorgkantoor.md
--     datatype LDT_ZorgkantoorCode, mult=1, sleutel=ja.
--   - iwlz-specs/bemiddelingsregister-1/elementen/Bemiddelingspecificatie.uitvoerendZorgkantoor.md
--     datatype LDT_ZorgkantoorCode, mult=1, sleutel=ja.
--   - iwlz-specs/bemiddelingsregister-1/elementen/Overdracht.verantwoordelijkZorgkantoor.md
--     datatype LDT_ZorgkantoorCode, mult=1, sleutel=ja.
--
-- Audit-bevinding ITEM-0014 (cross-impact vanuit QA-pre ITEM-0009):
-- 001_initial.sql definieerde drie kolommen te ruim als character varying(8):
--   - bemiddeling.verantwoordelijk_zorgkantoor                (regel 71)
--   - bemiddelingspecificatie.uitvoerend_zorgkantoor          (regel 90)
--   - overdracht.verantwoordelijk_zorgkantoor                 (regel 219)
-- Deze migratie krimpt alle drie naar varchar(4) zodat de DB de
-- spec-maximale-lengte afdwingt. Het geconsolideerde 001_initial.sql is
-- gelijktijdig aangepast voor verse installaties (`docker compose up`
-- na `down -v` levert direct varchar(4) op).
--
-- Backfill: niet nodig, en geen guard-SELECT ter voorkoming van datavlag.
-- Argumentatie (analoog aan 005_wlzindicatie_kolomlengtes.sql in IR):
--   UZOVI-codes (COD001 — bron: iwlz-specs/bemiddelingsregister-1/codelijsten/
--   COD001.md) zijn altijd exact 4 tekens. De drie kolommen worden uitsluitend
--   gevuld vanuit:
--     - ZK-portaal sync naar BR (services/zorgkantoor-portaal/src/db/brDb.js
--       e.a.) — actor.uzovi is 4 tekens.
--     - BR-resolvers (services/bemiddelingsregister/src/resolvers/mutations.js)
--       — verantwoordelijk_zorgkantoor uit JWT-claim, eveneens 4 tekens.
--   Bestaande rijen kunnen onmogelijk een 5..8 teken waarde bevatten zolang
--   de COD001-discipline is gevolgd. Op een verse `docker compose down -v`
--   omgeving zijn er sowieso 0 rijen; op een testdata-omgeving
--   (developer-portaal data-seeder) zijn alle waarden spec-conform.
--   `ALTER COLUMN ... TYPE varchar(4)` faalt alleen als bestaande waarden
--   de nieuwe limiet overschrijden — dat is hier uitgesloten.
--
-- Niet aangeraakt: client.uzovi character varying(8). Dit is een interne
-- sandbox-multitenant-sleutel, geen LDT_ZorgkantoorCode-veld; Client.* heeft
-- in het informatiemodel geen attribuut van type LDT_ZorgkantoorCode (zie
-- iwlz-specs/bemiddelingsregister-1/klassen/Client.md). Buiten scope.

BEGIN;

-- RS011 — Maximale lengte 4 posities (LDT_ZorgkantoorCode).
-- Bemiddeling.verantwoordelijkZorgkantoor (sleutel-attribuut).
ALTER TABLE public.bemiddeling
  ALTER COLUMN verantwoordelijk_zorgkantoor TYPE character varying(4);

-- Bemiddelingspecificatie.uitvoerendZorgkantoor (sleutel-attribuut).
ALTER TABLE public.bemiddelingspecificatie
  ALTER COLUMN uitvoerend_zorgkantoor TYPE character varying(4);

-- Overdracht.verantwoordelijkZorgkantoor (sleutel-attribuut).
ALTER TABLE public.overdracht
  ALTER COLUMN verantwoordelijk_zorgkantoor TYPE character varying(4);

COMMIT;
