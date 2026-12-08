-- ============================================================
-- db_leveringsregister — Geconsolideerde initialisatie
-- Gegenereerd op 2026-05-08T07:49:19Z via pg_dump --schema-only
-- Bron: live db-leveringsregister (cumulatief schema na alle migraties)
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
-- Name: afstel; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.afstel (
    afstel_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    levering_id uuid NOT NULL,
    afsteldatum date NOT NULL,
    vaststelling_moment timestamp with time zone NOT NULL,
    reden character varying(2) NOT NULL,
    aanbieder_bestemming character varying(8),
    agb_code character varying(8) NOT NULL,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL
);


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
    tijdstip timestamp with time zone DEFAULT now() NOT NULL,
    waarde_voor jsonb,
    waarde_na jsonb,
    ip_adres character varying(45)
);


--
-- Name: behandelingperiode; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.behandelingperiode (
    behandelingperiode_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    leveringperiode_id uuid NOT NULL,
    ingangsdatum date NOT NULL,
    einddatum date,
    agb_code character varying(8) NOT NULL,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: client; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.client (
    client_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    bsn character varying(9) NOT NULL,
    agb_code character varying(8) NOT NULL,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: levering; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.levering (
    levering_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    client_id uuid NOT NULL,
    bemiddelingspecificatie_id uuid NOT NULL,
    agb_code character varying(8) NOT NULL,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL,
    verantwoordelijk_zorgkantoor character varying(4),
    uitvoerend_zorgkantoor character varying(4)
);


--
-- Name: leveringperiode; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leveringperiode (
    leveringperiode_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    levering_id uuid NOT NULL,
    ingangsdatum date NOT NULL,
    vaststelling_moment timestamp with time zone NOT NULL,
    sleuteldatum date,
    einddatum date,
    beeindiging_reden character varying(2),
    aanbieder_bestemming character varying(8),
    agb_code character varying(8) NOT NULL,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: notificaties_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notificaties_log (
    notificatie_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    event_type character varying(60) NOT NULL,
    bron_entiteit_id uuid NOT NULL,
    ontvanger character varying(8) NOT NULL,
    ontvanger_id_type character varying(10) DEFAULT 'UZOVI'::character varying NOT NULL,
    afzender character varying(8) NOT NULL,
    afzender_id_type character varying(10) DEFAULT 'AGB'::character varying NOT NULL,
    subject character varying(200),
    record_id character varying(200),
    payload jsonb NOT NULL,
    http_status integer,
    verzonden_op timestamp with time zone DEFAULT now() NOT NULL,
    bevestigd_op timestamp with time zone,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    CONSTRAINT notificaties_log_status_check CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'SENT'::character varying, 'ACKNOWLEDGED'::character varying, 'FAILED'::character varying])::text[])))
);


--
-- Name: uitstelperiode; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.uitstelperiode (
    uitstelperiode_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    levering_id uuid NOT NULL,
    ingangsdatum date NOT NULL,
    vaststelling_moment timestamp with time zone NOT NULL,
    reden character varying(2) NOT NULL,
    leveringsstatus character varying(2) NOT NULL,
    leveringsstatus_classificatie character varying(2) NOT NULL,
    einddatum date,
    agb_code character varying(8) NOT NULL,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: verzoek; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.verzoek (
    verzoek_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    levering_id uuid NOT NULL,
    verzoekdatum date NOT NULL,
    product character varying(5) NOT NULL,
    toewijzing_soort character varying(2) NOT NULL,
    leveringsvorm character varying(2) NOT NULL,
    volume numeric,
    eenheid character varying(2),
    frequentie character varying(10),
    doelmatig character varying(1),
    toeslagreden character varying(2),
    verantwoord character varying(1),
    agb_code character varying(8) NOT NULL,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: verzoekaanbieder; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.verzoekaanbieder (
    verzoekaanbieder_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    verzoek_id uuid NOT NULL,
    aanbieder character varying(8) NOT NULL,
    toewijzing_ingangsdatum date NOT NULL,
    toewijzing_einddatum date,
    toewijzing_percentage integer NOT NULL,
    opname character varying(1),
    regiehouder character varying(1) NOT NULL,
    agb_code character varying(8) NOT NULL,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_toewijzing_percentage CHECK ((toewijzing_percentage >= 0))
);


--
-- Name: afstel afstel_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.afstel
    ADD CONSTRAINT afstel_pkey PRIMARY KEY (afstel_id);


--
-- Name: audit_log audit_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_pkey PRIMARY KEY (audit_id);


--
-- Name: behandelingperiode behandelingperiode_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.behandelingperiode
    ADD CONSTRAINT behandelingperiode_pkey PRIMARY KEY (behandelingperiode_id);


--
-- Name: client client_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.client
    ADD CONSTRAINT client_pkey PRIMARY KEY (client_id);


--
-- Name: levering levering_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.levering
    ADD CONSTRAINT levering_pkey PRIMARY KEY (levering_id);


--
-- Name: leveringperiode leveringperiode_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leveringperiode
    ADD CONSTRAINT leveringperiode_pkey PRIMARY KEY (leveringperiode_id);


--
-- Name: notificaties_log notificaties_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notificaties_log
    ADD CONSTRAINT notificaties_log_pkey PRIMARY KEY (notificatie_id);


--
-- Name: uitstelperiode uitstelperiode_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.uitstelperiode
    ADD CONSTRAINT uitstelperiode_pkey PRIMARY KEY (uitstelperiode_id);


--
-- Name: afstel uq_afstel_levering; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.afstel
    ADD CONSTRAINT uq_afstel_levering UNIQUE (levering_id);


--
-- Name: client uq_client_bsn_agb; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.client
    ADD CONSTRAINT uq_client_bsn_agb UNIQUE (bsn, agb_code);


--
-- Name: verzoek verzoek_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verzoek
    ADD CONSTRAINT verzoek_pkey PRIMARY KEY (verzoek_id);

-- GGR0016: logische sleutel uniek per spec Verzoek.md
-- sleutel-attributen: verzoekID, leveringID, verzoekdatum, product, toewijzingSoort
ALTER TABLE ONLY public.verzoek
    ADD CONSTRAINT uq_verzoek_logische_sleutel
    UNIQUE (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort);


--
-- Name: verzoekaanbieder verzoekaanbieder_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verzoekaanbieder
    ADD CONSTRAINT verzoekaanbieder_pkey PRIMARY KEY (verzoekaanbieder_id);

-- GGR0016: logische sleutel uniek per spec VerzoekAanbieder.md
-- sleutel-attributen: verzoekAanbiederID, verzoekID, aanbieder, toewijzingIngangsdatum
ALTER TABLE ONLY public.verzoekaanbieder
    ADD CONSTRAINT uq_verzoekaanbieder_logische_sleutel
    UNIQUE (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum);


--
-- Name: idx_lr_afstel_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_afstel_agb ON public.afstel USING btree (agb_code);


--
-- Name: idx_lr_afstel_levering; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_afstel_levering ON public.afstel USING btree (levering_id);


--
-- Name: idx_lr_audit_tijdstip; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_audit_tijdstip ON public.audit_log USING btree (tijdstip);


--
-- Name: idx_lr_behper_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_behper_agb ON public.behandelingperiode USING btree (agb_code);


--
-- Name: idx_lr_behper_leveringperiode; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_behper_leveringperiode ON public.behandelingperiode USING btree (leveringperiode_id);


--
-- Name: idx_lr_client_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_client_agb ON public.client USING btree (agb_code);


--
-- Name: idx_lr_client_bsn; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_client_bsn ON public.client USING btree (bsn);


--
-- Name: idx_lr_levering_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_levering_agb ON public.levering USING btree (agb_code);


--
-- Name: idx_lr_levering_bemspec; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_levering_bemspec ON public.levering USING btree (bemiddelingspecificatie_id);


--
-- Name: idx_lr_levering_client; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_levering_client ON public.levering USING btree (client_id);


--
-- Name: idx_lr_levper_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_levper_agb ON public.leveringperiode USING btree (agb_code);


--
-- Name: idx_lr_levper_ingangsdatum; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_levper_ingangsdatum ON public.leveringperiode USING btree (ingangsdatum);


--
-- Name: idx_lr_levper_levering; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_levper_levering ON public.leveringperiode USING btree (levering_id);


--
-- Name: idx_lr_notificaties_event; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_notificaties_event ON public.notificaties_log USING btree (event_type);


--
-- Name: idx_lr_notificaties_ontvanger; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_notificaties_ontvanger ON public.notificaties_log USING btree (ontvanger);


--
-- Name: idx_lr_notificaties_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_notificaties_status ON public.notificaties_log USING btree (status);


--
-- Name: idx_lr_uitstel_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_uitstel_agb ON public.uitstelperiode USING btree (agb_code);


--
-- Name: idx_lr_uitstel_ingangsdatum; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_uitstel_ingangsdatum ON public.uitstelperiode USING btree (ingangsdatum);


--
-- Name: idx_lr_uitstel_levering; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_uitstel_levering ON public.uitstelperiode USING btree (levering_id);


--
-- Name: idx_lr_va_aanbieder; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_va_aanbieder ON public.verzoekaanbieder USING btree (aanbieder);


--
-- Name: idx_lr_va_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_va_agb ON public.verzoekaanbieder USING btree (agb_code);


--
-- Name: idx_lr_va_verzoek; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_va_verzoek ON public.verzoekaanbieder USING btree (verzoek_id);


--
-- Name: idx_lr_verzoek_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_verzoek_agb ON public.verzoek USING btree (agb_code);


--
-- Name: idx_lr_verzoek_levering; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lr_verzoek_levering ON public.verzoek USING btree (levering_id);


--
-- Name: afstel afstel_levering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.afstel
    ADD CONSTRAINT afstel_levering_id_fkey FOREIGN KEY (levering_id) REFERENCES public.levering(levering_id);


--
-- Name: behandelingperiode behandelingperiode_leveringperiode_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.behandelingperiode
    ADD CONSTRAINT behandelingperiode_leveringperiode_id_fkey FOREIGN KEY (leveringperiode_id) REFERENCES public.leveringperiode(leveringperiode_id);


--
-- Name: levering levering_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.levering
    ADD CONSTRAINT levering_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.client(client_id);


--
-- Name: leveringperiode leveringperiode_levering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leveringperiode
    ADD CONSTRAINT leveringperiode_levering_id_fkey FOREIGN KEY (levering_id) REFERENCES public.levering(levering_id);


--
-- Name: uitstelperiode uitstelperiode_levering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.uitstelperiode
    ADD CONSTRAINT uitstelperiode_levering_id_fkey FOREIGN KEY (levering_id) REFERENCES public.levering(levering_id);


--
-- Name: verzoek verzoek_levering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verzoek
    ADD CONSTRAINT verzoek_levering_id_fkey FOREIGN KEY (levering_id) REFERENCES public.levering(levering_id);


--
-- Name: verzoekaanbieder verzoekaanbieder_verzoek_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verzoekaanbieder
    ADD CONSTRAINT verzoekaanbieder_verzoek_id_fkey FOREIGN KEY (verzoek_id) REFERENCES public.verzoek(verzoek_id);


--
-- PostgreSQL database dump complete
--


