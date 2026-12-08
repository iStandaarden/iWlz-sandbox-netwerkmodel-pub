-- 002_ldt_zorgkantoorcode_varchar4.sql
-- ITEM-0015: ZorgkantoorCode-kolommen in BR-cache-tabellen corrigeren conform RS011
--
-- Spec-bronnen:
--   - iwlz-specs/bemiddelingsregister-1/datatypen/LDT_ZorgkantoorCode.md
--     RS011 "Maximale lengte 4 posities" — LDT_ZorgkantoorCode is gebonden
--     aan codelijst COD001 (Zorgkantoor / UZOVI-codes).
--   - iwlz-specs/bemiddelingsregister-1/elementen/Bemiddeling.verantwoordelijkZorgkantoor.md
--     datatype LDT_ZorgkantoorCode, mult=1, sleutel=ja.
--   - iwlz-specs/bemiddelingsregister-1/elementen/Bemiddelingspecificatie.uitvoerendZorgkantoor.md
--     datatype LDT_ZorgkantoorCode, mult=1, sleutel=ja.
--
-- Audit-bevinding ITEM-0015 (cross-impact vanuit QA-pre ITEM-0009, parallel aan
-- ITEM-0014 voor het BR-register zelf):
-- 001_initial.sql definieerde twee BR-cache-kolommen te ruim als character
-- varying(8):
--   - br_cache_bemiddeling.verantwoordelijk_zorgkantoor          (regel 53)
--   - br_cache_bemiddelingspecificatie.uitvoerend_zorgkantoor    (regel 72)
-- Deze migratie krimpt beide naar varchar(4) zodat de DB de spec-maximale-lengte
-- afdwingt. Het geconsolideerde 001_initial.sql is gelijktijdig aangepast voor
-- verse installaties (`docker compose up` na `down -v` levert direct varchar(4)
-- op).
--
-- Backfill: niet nodig, en geen guard-SELECT ter voorkoming van datavlag.
-- Argumentatie (analoog aan ITEM-0014 voor BR en 005_wlzindicatie_kolomlengtes
-- voor IR):
--   UZOVI-codes (COD001 — bron: iwlz-specs/bemiddelingsregister-1/codelijsten/
--   COD001.md) zijn altijd exact 4 tekens. De BR-cache-kolommen worden
--   uitsluitend gevuld vanuit een GraphQL-raadpleging van het Bemiddelings-
--   register (services/zorgaanbieder-portaal/src/db/brCacheDb.js e.a.), waar
--   het bronveld na ITEM-0014 al character varying(4) is. Bestaande rijen
--   kunnen onmogelijk een 5..8 teken waarde bevatten zolang de COD001-discipline
--   is gevolgd. Op een verse `docker compose down -v` omgeving zijn er sowieso
--   0 rijen; op een testdata-omgeving (developer-portaal data-seeder) zijn alle
--   waarden spec-conform. `ALTER COLUMN ... TYPE varchar(4)` faalt alleen als
--   bestaande waarden de nieuwe limiet overschrijden — dat is hier uitgesloten.
--
-- Niet aangeraakt:
--   - za_levering.verantwoordelijk_zorgkantoor en za_levering.uitvoerend_zorgkantoor
--     (regels 478, 479) zijn al character varying(4) — buiten scope ITEM-0015.
--   - Overige kolommen in br_cache_* zijn geen LDT_ZorgkantoorCode-velden.

BEGIN;

-- RS011 — Maximale lengte 4 posities (LDT_ZorgkantoorCode).
-- br_cache_bemiddeling.verantwoordelijk_zorgkantoor — cache van
-- Bemiddeling.verantwoordelijkZorgkantoor (sleutel-attribuut).
ALTER TABLE public.br_cache_bemiddeling
  ALTER COLUMN verantwoordelijk_zorgkantoor TYPE character varying(4);

-- br_cache_bemiddelingspecificatie.uitvoerend_zorgkantoor — cache van
-- Bemiddelingspecificatie.uitvoerendZorgkantoor (sleutel-attribuut).
ALTER TABLE public.br_cache_bemiddelingspecificatie
  ALTER COLUMN uitvoerend_zorgkantoor TYPE character varying(4);

COMMIT;
