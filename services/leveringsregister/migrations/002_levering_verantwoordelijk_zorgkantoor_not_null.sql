-- 002_levering_verantwoordelijk_zorgkantoor_not_null.sql
--
-- ITEM-0040 — Voorkom NULL-uitval van het verantwoordelijk_zorgkantoor op de levering-tabel.
--
-- Spec-anker (iwlz-specs/leveringsregister-1/graphql/notificaties/README.md):
--   "Een bronhouder is verplicht om de voor die partij gespecificeerde notificaties te verzorgen."
--
-- Zonder verantwoordelijk_zorgkantoor kunnen 13 verplichte ZK-notificatietypes (LRB0017-LRB0055)
-- niet worden gerouteerd. Een NULL-waarde in deze kolom leidt tot stille notificatie-uitval.
-- Resolver- en GraphQL-schema-validatie vormen first-line-of-defense; deze NOT NULL-constraint
-- is de structurele second-line-of-defense op DB-niveau.
--
-- Verificatie pre-migratie (uitgevoerd 2026-06-02 op live LR-DB):
--   db_leveringsregister=# SELECT count(*) FROM levering WHERE verantwoordelijk_zorgkantoor IS NULL;
--    count
--   -------
--        0
-- Geen data-cleanup nodig.

ALTER TABLE public.levering
  ALTER COLUMN verantwoordelijk_zorgkantoor SET NOT NULL;
