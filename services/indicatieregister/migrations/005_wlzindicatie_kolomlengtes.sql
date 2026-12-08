-- 005_wlzindicatie_kolomlengtes.sql
-- ITEM-0025: WlzIndicatie kolomlengtes corrigeren conform RS008/RS011
--
-- Spec-bronnen:
--   - iwlz-specs/indicatieregister-2/regels/restrictie/RS008.md
--     "Maximale lengte 1 positie" — geldt voor LDT_SoortIndicatie en daarmee
--     voor WlzIndicatie.soortWlzIndicatie. Codelijst COD169 ("Soort indicatie")
--     bevat uitsluitend 1-tekens-waarden (1, 2, 3, 4).
--   - iwlz-specs/indicatieregister-2/regels/restrictie/RS011.md
--     "Maximale lengte 4 posities" — geldt voor LDT_ZorgkantoorCode en daarmee
--     voor WlzIndicatie.initieelVerantwoordelijkZorgkantoor. UZOVI-codes
--     (COD001) zijn altijd 4 tekens.
--
-- Audit-bevindingen C1 + C2 (docs/audits/2026-05-25_ciz-portaal.md):
-- 001_initial.sql:292 definieert `soort_wlz_indicatie character varying(2)`
-- en 001_initial.sql:297 `initieel_verantwoordelijk_zorgkantoor character varying(8)`.
-- Beide kolommen zijn te ruim ten opzichte van de spec-restrictie. Deze
-- migratie krimpt ze naar respectievelijk varchar(1) en varchar(4) zodat de
-- DB de spec-maximale-lengte afdwingt.
--
-- Backfill: niet nodig, en geen guard-SELECT ter voorkoming van datavlag.
-- Argumentatie (analoog aan de redeneerstap in 004 voor non-key-velden):
--   - `soort_wlz_indicatie` is een gesloten waardenset (COD169), alle vier
--     waarden zijn 1 teken. Bestaande rijen kunnen onmogelijk een 2-teken
--     waarde bevatten zolang de COD169-discipline is gevolgd. CIZ-portaal
--     (services/ciz-portaal/src/db/queries.js) schrijft alleen COD169-codes.
--   - `initieel_verantwoordelijk_zorgkantoor` is een UZOVI-code (COD001),
--     altijd exact 4 tekens. Bestaande rijen kunnen onmogelijk een 5..8
--     teken waarde bevatten.
-- Een verse `docker compose down -v` heeft sowieso 0 rijen in wlz_indicatie;
-- op een testdata-omgeving (developer-portaal data-seeder) zijn alle waarden
-- spec-conform. `ALTER COLUMN ... TYPE varchar(N)` faalt alleen als bestaande
-- waarden de nieuwe limiet overschrijden — dat is hier uitgesloten.

BEGIN;

-- RS008 — Maximale lengte 1 positie (LDT_SoortIndicatie, WlzIndicatie.soortWlzIndicatie).
ALTER TABLE public.wlz_indicatie
  ALTER COLUMN soort_wlz_indicatie TYPE character varying(1);

-- RS011 — Maximale lengte 4 posities (LDT_ZorgkantoorCode,
-- WlzIndicatie.initieelVerantwoordelijkZorgkantoor).
ALTER TABLE public.wlz_indicatie
  ALTER COLUMN initieel_verantwoordelijk_zorgkantoor TYPE character varying(4);

COMMIT;
