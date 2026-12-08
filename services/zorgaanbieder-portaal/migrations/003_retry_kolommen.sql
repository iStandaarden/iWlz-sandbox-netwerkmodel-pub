-- 003_retry_kolommen.sql
-- ITEM-0028: retry-mechanisme voor notificatie-verwerking in ZA-portaal
--
-- Achtergrond:
-- Bij NIEUW_VERZOEKAANBIEDER_AANBIEDER-notificaties kan de QLR-0002-ZA response
-- tijdelijk `levering.client = null` retourneren door een race-window tussen
-- sync-commit (LR) en notificatie-verwerking (ZA). In dat geval moet de worker
-- de notificatie niet als VERWERKT markeren, maar de verwerking uitstellen tot
-- de LR-data stabiel beschikbaar is.
--
-- Deze migratie voegt twee kolommen toe aan `ontvangen_notificatie`:
--   - `pogingen`            INTEGER NOT NULL DEFAULT 0
--     Aantal mislukte verwerk-pogingen. Maximum: 3 (daarna status FOUT).
--   - `volgende_poging_na`  TIMESTAMP WITH TIME ZONE
--     Tijdstip waarop de volgende poging op zijn vroegst mag plaatsvinden.
--     De poll-query `getNieuwNotificaties` filtert hierop:
--     `(volgende_poging_na IS NULL OR volgende_poging_na <= NOW())`.
--
-- Het geconsolideerde 001_initial.sql blijft ongewijzigd; nieuwe wijzigingen
-- krijgen volgnummers conform CLAUDE.md hygiene-regels. Migratie 002 wijzigde
-- ZorgkantoorCode-kolomlengtes (ITEM-0015), migratie 003 voegt retry-kolommen
-- toe (ITEM-0028).
--
-- Backfill: bestaande rijen krijgen `pogingen=0` (default) en
-- `volgende_poging_na=NULL` (geen retry ingepland), wat semantisch gelijk staat
-- aan "direct ophalen" — identiek aan het gedrag vóór deze migratie.
--
-- Spec-bronnen geraadpleegd:
--   - iwlz-specs/rfcs/RFC0008.md — Notificaties (status: lopende versie).
--     Bevat geen MUST-clause voor retry-mechanismen aan ontvangerskant; dit is
--     een sandbox-implementatiekeuze om de race-window te overbruggen.
--   - iwlz-specs/leveringsregister-1/regels/autorisatieregel/LRA0006.md —
--     QLR-0002-ZA mag een levering.client bevatten; retry compenseert een
--     tijdelijk null-resultaat in de race-window.

BEGIN;

ALTER TABLE public.ontvangen_notificatie
  ADD COLUMN IF NOT EXISTS pogingen INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.ontvangen_notificatie
  ADD COLUMN IF NOT EXISTS volgende_poging_na TIMESTAMP WITH TIME ZONE;

COMMIT;
