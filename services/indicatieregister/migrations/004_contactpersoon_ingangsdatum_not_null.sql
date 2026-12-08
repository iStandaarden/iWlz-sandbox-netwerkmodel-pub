-- 004_contactpersoon_ingangsdatum_not_null.sql
-- ITEM-0024: ContactPersoon.ingangsdatum NOT NULL afdwingen
--
-- Spec: iwlz-specs/indicatieregister-2/klassen/ContactPersoon.md
--   - ContactPersoon.ingangsdatum  multipliciteit 1 (LDT_Datum)
--
-- Audit-bevinding A6 (docs/audits/2026-05-25_ciz-portaal.md):
-- de DB liet een contact_persoon-rij zonder ingangsdatum toe
-- (`001_initial.sql:163` heeft `ingangsdatum date` zonder NOT NULL),
-- terwijl de spec mult=1 vereist en de vergelijkbare velden in dezelfde
-- contactgegevens-context (email.ingangsdatum, telefoon.ingangsdatum,
-- adres.ingangsdatum) al NOT NULL waren. Deze migratie sluit dat gat
-- aan de DB-zijde.
--
-- Backfill: CURRENT_DATE voor eventuele bestaande NULL-rijen.
-- ingangsdatum is geen sleutel-attribuut (geen GGR0016-claim) en er
-- bestaat geen spec-conforme "ontbrekend"-waarde — CURRENT_DATE is de
-- minst slechte default. Conform het patroon van ITEM-0022 voor
-- niet-sleutelvelden zonder semantische default.
--
-- Bij een verse `docker compose down -v` zijn er geen contact_persoon-
-- rijen, dus de UPDATE is dan een no-op. Op een bestaande omgeving
-- voorkomt hij dat ALTER COLUMN ... SET NOT NULL faalt.

BEGIN;

-- Backfill: vul eventuele bestaande NULL-rijen met CURRENT_DATE.
UPDATE public.contact_persoon
   SET ingangsdatum = CURRENT_DATE
 WHERE ingangsdatum IS NULL;

-- NOT NULL-constraint aanzetten.
ALTER TABLE public.contact_persoon
  ALTER COLUMN ingangsdatum SET NOT NULL;

COMMIT;
