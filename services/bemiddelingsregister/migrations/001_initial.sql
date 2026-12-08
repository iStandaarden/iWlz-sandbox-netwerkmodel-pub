-- ============================================================
-- db_bemiddelingsregister — Geconsolideerde initialisatie
-- Gegenereerd op 2026-05-08T07:33:46Z via pg_dump --schema-only
-- Bron: live db-bemiddelingsregister (cumulatief schema na alle migraties)
-- Eerdere increment-migraties zijn in dit bestand geconsolideerd.
-- ============================================================

--
-- PostgreSQL database dump
--


-- Dumped from database version 16.13
-- Dumped by pg_dump version 16.13

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: uuid-ossp; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;


--
-- Name: EXTENSION "uuid-ossp"; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION "uuid-ossp" IS 'generate universally unique identifiers (UUIDs)';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: audit_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_log (
    audit_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    actor character varying(100) NOT NULL,
    partij_id character varying(8) NOT NULL,
    actie character varying(50) NOT NULL,
    entiteit_type character varying(50) NOT NULL,
    entiteit_id uuid NOT NULL,
    tijdstip timestamp without time zone DEFAULT now() NOT NULL,
    waarde_voor jsonb,
    waarde_na jsonb,
    ip_adres character varying(45)
);


--
-- Name: bemiddeling; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bemiddeling (
    bemiddeling_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    client_id uuid NOT NULL,
    wlz_indicatie_id uuid NOT NULL,
    verantwoordelijk_zorgkantoor character varying(4) NOT NULL,
    verantwoordelijkheid_ingangsdatum date NOT NULL,
    verantwoordelijkheid_einddatum date,
    aangemaakt_op timestamp without time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: bemiddelingspecificatie; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bemiddelingspecificatie (
    bemiddelingspecificatie_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    bemiddeling_id uuid NOT NULL,
    leveringsvorm character varying(2) NOT NULL,
    zzp_code character varying(5) NOT NULL,
    toewijzing_ingangsdatum date NOT NULL,
    instelling character varying(8),
    uitvoerend_zorgkantoor character varying(4) NOT NULL,
    vaststelling_moment timestamp with time zone DEFAULT now() NOT NULL,
    toewijzing_einddatum date,
    percentage integer,
    opname character varying(1),
    reden_intrekking character varying(2),
    etmalen character varying(3),
    instelling_bestemming character varying(8),
    soort_toewijzing character varying(2) NOT NULL,
    pgb_percentage integer,
    aangemaakt_op timestamp without time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_percentage CHECK (((percentage IS NULL) OR ((percentage >= 0) AND (percentage <= 99999)))),
    CONSTRAINT chk_pgb_percentage CHECK (((pgb_percentage IS NULL) OR ((pgb_percentage >= 0) AND (pgb_percentage <= 99999))))
);


--
-- Name: COLUMN bemiddelingspecificatie.opname; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.bemiddelingspecificatie.opname IS 'COD260: "1"=Ja, "2"=Nee';


--
-- Name: COLUMN bemiddelingspecificatie.etmalen; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.bemiddelingspecificatie.etmalen IS 'COD755: "1"=1 etmaal/week t/m "7"=7 etmalen/week';


--
-- Name: client; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.client (
    client_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    bsn character varying(9) NOT NULL,
    leefeenheid character varying(2),
    huisarts character varying(8),
    communicatievorm character varying(2),
    taal character varying(25),
    aangemaakt_op timestamp without time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp without time zone DEFAULT now() NOT NULL,
    uzovi character varying(8) NOT NULL
);


--
-- Name: contactgegevens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contactgegevens (
    contactgegevens_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    client_id uuid,
    contactpersoon_id uuid,
    straatnaam character varying(200),
    huisnummer integer,
    huisletter character varying(1),
    huisnummertoevoeging character varying(10),
    aanduiding_woonadres character varying(2),
    postcode character varying(8),
    plaatsnaam character varying(100),
    land character varying(4),
    adressoort character varying(2) NOT NULL,
    telefoonnummer_01 character varying(20),
    landnummer_01 character varying(5),
    telefoonnummer_02 character varying(20),
    landnummer_02 character varying(5),
    emailadres character varying(254),
    ingangsdatum date NOT NULL,
    einddatum date,
    CONSTRAINT chk_contactgegevens_owner CHECK ((((client_id IS NOT NULL) AND (contactpersoon_id IS NULL)) OR ((client_id IS NULL) AND (contactpersoon_id IS NOT NULL))))
);


--
-- Name: contactpersoon; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contactpersoon (
    contactpersoon_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    client_id uuid NOT NULL,
    relatienummer character varying(20) NOT NULL,
    volgorde integer,
    soort_relatie character varying(2) NOT NULL,
    rol character varying(6),
    relatie character varying(200),
    geslachtsnaam character varying(200),
    voorvoegsel_geslachtsnaam character varying(10),
    partnernaam character varying(200),
    voorvoegsel_partnernaam character varying(10),
    voornamen character varying(200),
    voorletters character varying(20),
    roepnaam character varying(100),
    naamgebruik character varying(1),
    geslacht character varying(1),
    geboortedatum date,
    geboortedatumgebruik character varying(1),
    ingangsdatum date NOT NULL,
    einddatum date
);


--
-- Name: notificaties_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notificaties_log (
    notificatie_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    event_type character varying(50) NOT NULL,
    bron_entiteit_id uuid NOT NULL,
    ontvanger character varying(8) NOT NULL,
    payload jsonb NOT NULL,
    http_status integer,
    verzond_op timestamp without time zone DEFAULT now() NOT NULL,
    bevestigd_op timestamp without time zone,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    CONSTRAINT notificaties_log_status_check CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'SENT'::character varying, 'ACKNOWLEDGED'::character varying, 'FAILED'::character varying])::text[])))
);


--
-- Name: overdracht; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.overdracht (
    overdracht_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    bemiddeling_id uuid NOT NULL,
    verantwoordelijk_zorgkantoor character varying(4) NOT NULL,
    vaststelling_moment timestamp with time zone DEFAULT now() NOT NULL,
    overdrachtdatum date NOT NULL,
    verhuisdatum date NOT NULL
);


--
-- Name: overdrachtspecificatie; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.overdrachtspecificatie (
    overdrachtspecificatie_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    bemiddelingspecificatie_id uuid NOT NULL,
    overdracht_id uuid NOT NULL,
    leveringsstatus character varying(2) NOT NULL,
    leveringsstatus_classificatie character varying(2),
    oorspronkelijke_toewijzing_einddatum date
);


--
-- Name: regiehouder; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.regiehouder (
    regiehouder_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    bemiddeling_id uuid NOT NULL,
    instelling character varying(8) NOT NULL,
    regierol character varying(3) NOT NULL,
    ingangsdatum date NOT NULL,
    einddatum date
);


--
-- Name: audit_log audit_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_pkey PRIMARY KEY (audit_id);


--
-- Name: bemiddeling bemiddeling_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bemiddeling
    ADD CONSTRAINT bemiddeling_pkey PRIMARY KEY (bemiddeling_id);


--
-- Name: bemiddelingspecificatie bemiddelingspecificatie_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bemiddelingspecificatie
    ADD CONSTRAINT bemiddelingspecificatie_pkey PRIMARY KEY (bemiddelingspecificatie_id);


--
-- Name: client client_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.client
    ADD CONSTRAINT client_pkey PRIMARY KEY (client_id);


--
-- Name: contactgegevens contactgegevens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contactgegevens
    ADD CONSTRAINT contactgegevens_pkey PRIMARY KEY (contactgegevens_id);


--
-- Name: contactpersoon contactpersoon_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contactpersoon
    ADD CONSTRAINT contactpersoon_pkey PRIMARY KEY (contactpersoon_id);


--
-- Name: notificaties_log notificaties_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notificaties_log
    ADD CONSTRAINT notificaties_log_pkey PRIMARY KEY (notificatie_id);


--
-- Name: overdracht overdracht_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.overdracht
    ADD CONSTRAINT overdracht_pkey PRIMARY KEY (overdracht_id);


--
-- Name: overdrachtspecificatie overdrachtspecificatie_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.overdrachtspecificatie
    ADD CONSTRAINT overdrachtspecificatie_pkey PRIMARY KEY (overdrachtspecificatie_id);


--
-- Name: regiehouder regiehouder_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.regiehouder
    ADD CONSTRAINT regiehouder_pkey PRIMARY KEY (regiehouder_id);


--
-- Name: client uq_client_bsn_uzovi; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.client
    ADD CONSTRAINT uq_client_bsn_uzovi UNIQUE (bsn, uzovi);


--
-- Name: contactpersoon uq_contactpersoon; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contactpersoon
    ADD CONSTRAINT uq_contactpersoon UNIQUE (client_id, relatienummer);


--
-- Name: idx_audit_tijdstip; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_tijdstip ON public.audit_log USING btree (tijdstip);


--
-- Name: idx_bemiddeling_bsn; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bemiddeling_bsn ON public.client USING btree (bsn);


--
-- Name: idx_bemiddeling_wlz_indicatie; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bemiddeling_wlz_indicatie ON public.bemiddeling USING btree (wlz_indicatie_id);


--
-- Name: idx_bemiddeling_zorgkantoor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bemiddeling_zorgkantoor ON public.bemiddeling USING btree (verantwoordelijk_zorgkantoor);


--
-- Name: idx_bemiddelingspec_ingangsdatum; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bemiddelingspec_ingangsdatum ON public.bemiddelingspecificatie USING btree (toewijzing_ingangsdatum);


--
-- Name: idx_bemiddelingspec_instelling; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bemiddelingspec_instelling ON public.bemiddelingspecificatie USING btree (instelling);


--
-- Name: idx_bemiddelingspec_uitvoerend; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bemiddelingspec_uitvoerend ON public.bemiddelingspecificatie USING btree (uitvoerend_zorgkantoor);


--
-- Name: idx_client_uzovi; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_client_uzovi ON public.client USING btree (uzovi);


--
-- Name: idx_notificaties_ontvanger; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notificaties_ontvanger ON public.notificaties_log USING btree (ontvanger);


--
-- Name: idx_notificaties_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notificaties_status ON public.notificaties_log USING btree (status);


--
-- Name: idx_regiehouder_instelling; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_regiehouder_instelling ON public.regiehouder USING btree (instelling);


--
-- Name: bemiddeling bemiddeling_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bemiddeling
    ADD CONSTRAINT bemiddeling_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.client(client_id);


--
-- Name: bemiddelingspecificatie bemiddelingspecificatie_bemiddeling_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bemiddelingspecificatie
    ADD CONSTRAINT bemiddelingspecificatie_bemiddeling_id_fkey FOREIGN KEY (bemiddeling_id) REFERENCES public.bemiddeling(bemiddeling_id);


--
-- Name: contactgegevens contactgegevens_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contactgegevens
    ADD CONSTRAINT contactgegevens_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.client(client_id) ON DELETE CASCADE;


--
-- Name: contactgegevens contactgegevens_contactpersoon_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contactgegevens
    ADD CONSTRAINT contactgegevens_contactpersoon_id_fkey FOREIGN KEY (contactpersoon_id) REFERENCES public.contactpersoon(contactpersoon_id) ON DELETE CASCADE;


--
-- Name: contactpersoon contactpersoon_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contactpersoon
    ADD CONSTRAINT contactpersoon_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.client(client_id) ON DELETE CASCADE;


--
-- Name: overdracht overdracht_bemiddeling_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.overdracht
    ADD CONSTRAINT overdracht_bemiddeling_id_fkey FOREIGN KEY (bemiddeling_id) REFERENCES public.bemiddeling(bemiddeling_id);


--
-- Name: overdrachtspecificatie overdrachtspecificatie_bemiddelingspecificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.overdrachtspecificatie
    ADD CONSTRAINT overdrachtspecificatie_bemiddelingspecificatie_id_fkey FOREIGN KEY (bemiddelingspecificatie_id) REFERENCES public.bemiddelingspecificatie(bemiddelingspecificatie_id);


--
-- Name: overdrachtspecificatie overdrachtspecificatie_overdracht_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.overdrachtspecificatie
    ADD CONSTRAINT overdrachtspecificatie_overdracht_id_fkey FOREIGN KEY (overdracht_id) REFERENCES public.overdracht(overdracht_id);


--
-- Name: regiehouder regiehouder_bemiddeling_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.regiehouder
    ADD CONSTRAINT regiehouder_bemiddeling_id_fkey FOREIGN KEY (bemiddeling_id) REFERENCES public.bemiddeling(bemiddeling_id);


--
-- PostgreSQL database dump complete
--



-- ── Seed-data ────────────────────────────────────────────────
--
-- PostgreSQL database dump
--


-- Dumped from database version 16.13
-- Dumped by pg_dump version 16.13

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

