-- ============================================================
-- db_indicatieregister — Geconsolideerde initialisatie
-- Gegenereerd op 2026-05-08T07:33:46Z via pg_dump --schema-only
-- Bron: live db-indicatieregister (cumulatief schema na alle migraties)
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
-- Name: adres; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.adres (
    adres_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    contactgegevens_id uuid NOT NULL,
    adressoort character varying(2) NOT NULL,
    straatnaam character varying(200),
    huisnummer integer,
    huisletter character varying(1),
    huisnummertoevoeging character varying(10),
    postcode character varying(7),
    plaatsnaam character varying(100),
    landcode character varying(4),
    aanduiding_woonadres character varying(2),
    ingangsdatum date NOT NULL,
    einddatum date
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
    tijdstip timestamp without time zone DEFAULT now() NOT NULL,
    waarde_voor jsonb,
    waarde_na jsonb,
    ip_adres character varying(45)
);


--
-- Name: beperking; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.beperking (
    beperking_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    wlz_indicatie_id uuid NOT NULL,
    categorie character varying(2) NOT NULL,
    duur character varying(2),
    commentaar text
);


--
-- Name: beperking_score; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.beperking_score (
    beperking_score_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    beperking_id uuid NOT NULL,
    beperking_vraag character varying(5) NOT NULL,
    beperking_score character varying(2) NOT NULL,
    commentaar text
);


--
-- Name: client; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.client (
    client_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    bsn character varying(9) NOT NULL,
    geheime_client character varying(1) DEFAULT '2'::character varying NOT NULL,
    geboortedatum date NOT NULL,
    geboortedatumgebruik character varying(1),
    geslacht character varying(1),
    burgerlijke_staat character varying(2),
    geslachtsnaam character varying(200),
    voorvoegsel_geslachtsnaam character varying(10),
    partnernaam character varying(200),
    voorvoegsel_partnernaam character varying(10),
    voornamen character varying(200),
    roepnaam character varying(100),
    voorletters character varying(20),
    naamgebruik character varying(1) NOT NULL,
    leefeenheid character varying(2),
    huisarts character varying(8),
    communicatievorm character varying(2),
    taal character varying(3),
    commentaar text,
    aangemaakt_op timestamp without time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: contact_persoon; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contact_persoon (
    contact_persoon_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    client_id uuid NOT NULL,
    relatienummer integer NOT NULL,
    volgorde integer NOT NULL,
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
    ingangsdatum date,
    einddatum date
);


--
-- Name: contactgegevens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contactgegevens (
    contactgegevens_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    client_id uuid,
    contact_persoon_id uuid,
    CONSTRAINT chk_contactgegevens_owner CHECK ((((client_id IS NOT NULL) AND (contact_persoon_id IS NULL)) OR ((client_id IS NULL) AND (contact_persoon_id IS NOT NULL))))
);


--
-- Name: email; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email (
    email_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    contactgegevens_id uuid NOT NULL,
    emailadres character varying(254) NOT NULL,
    ingangsdatum date NOT NULL,
    einddatum date
);


--
-- Name: geindiceerd_zorgzwaartepakket; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.geindiceerd_zorgzwaartepakket (
    geindiceerd_zzp_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    wlz_indicatie_id uuid NOT NULL,
    zzp_code character varying(5) NOT NULL,
    ingangsdatum date NOT NULL,
    einddatum date,
    voorkeur_client character varying(2),
    instelling_voorkeur character varying(8),
    financiering character varying(1) NOT NULL,
    commentaar text
);


--
-- Name: grondslag; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.grondslag (
    grondslag_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    wlz_indicatie_id uuid NOT NULL,
    grondslag character varying(2) NOT NULL,
    volgorde integer NOT NULL
);


--
-- Name: notificaties_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notificaties_log (
    notificatie_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    event_type character varying(50) NOT NULL,
    wlz_indicatie_id uuid NOT NULL,
    ontvanger character varying(8) NOT NULL,
    payload jsonb NOT NULL,
    http_status integer,
    verzond_op timestamp without time zone DEFAULT now() NOT NULL,
    bevestigd_op timestamp without time zone,
    status character varying(20) DEFAULT 'WACHT'::character varying NOT NULL,
    CONSTRAINT notificaties_log_status_check CHECK (((status)::text = ANY ((ARRAY['WACHT'::character varying, 'VERZONDEN'::character varying, 'BEVESTIGD'::character varying, 'MISLUKT'::character varying])::text[])))
);


--
-- Name: stoornis; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stoornis (
    stoornis_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    wlz_indicatie_id uuid NOT NULL,
    grondslag character varying(2) NOT NULL,
    diagnose_codelijst character varying(10),
    diagnose_subcodelijst character varying(10),
    ziektebeeld_stoornis character varying(8),
    prognose character varying(2),
    commentaar text
);


--
-- Name: stoornis_score; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stoornis_score (
    stoornis_score_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    wlz_indicatie_id uuid NOT NULL,
    stoornis_vraag character varying(5) NOT NULL,
    stoornis_score character varying(2) NOT NULL,
    commentaar text
);


--
-- Name: telefoon; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.telefoon (
    telefoon_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    contactgegevens_id uuid NOT NULL,
    landnummer character varying(5),
    telefoonnummer character varying(20) NOT NULL,
    ingangsdatum date NOT NULL,
    einddatum date
);


--
-- Name: wlz_indicatie; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wlz_indicatie (
    wlz_indicatie_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    client_id uuid NOT NULL,
    bsn character varying(9) NOT NULL,
    besluitnummer integer NOT NULL,
    soort_wlz_indicatie character varying(2) NOT NULL,
    afgiftedatum date NOT NULL,
    ingangsdatum date NOT NULL,
    einddatum date,
    meerzorg character varying(1),
    initieel_verantwoordelijk_zorgkantoor character varying(8) NOT NULL,
    vervaldatum date,
    commentaar text,
    aangemaakt_op timestamp without time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: wzd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wzd (
    wzd_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    wlz_indicatie_id uuid NOT NULL,
    wzd_verklaring character varying(2) NOT NULL,
    ingangsdatum date NOT NULL,
    einddatum date
);


--
-- Name: adres adres_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.adres
    ADD CONSTRAINT adres_pkey PRIMARY KEY (adres_id);


--
-- Name: audit_log audit_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_pkey PRIMARY KEY (audit_id);


--
-- Name: beperking beperking_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beperking
    ADD CONSTRAINT beperking_pkey PRIMARY KEY (beperking_id);


--
-- Name: beperking_score beperking_score_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beperking_score
    ADD CONSTRAINT beperking_score_pkey PRIMARY KEY (beperking_score_id);


--
-- Name: client client_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.client
    ADD CONSTRAINT client_pkey PRIMARY KEY (client_id);


--
-- Name: contact_persoon contact_persoon_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contact_persoon
    ADD CONSTRAINT contact_persoon_pkey PRIMARY KEY (contact_persoon_id);


--
-- Name: contactgegevens contactgegevens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contactgegevens
    ADD CONSTRAINT contactgegevens_pkey PRIMARY KEY (contactgegevens_id);


--
-- Name: email email_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email
    ADD CONSTRAINT email_pkey PRIMARY KEY (email_id);


--
-- Name: geindiceerd_zorgzwaartepakket geindiceerd_zorgzwaartepakket_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.geindiceerd_zorgzwaartepakket
    ADD CONSTRAINT geindiceerd_zorgzwaartepakket_pkey PRIMARY KEY (geindiceerd_zzp_id);


--
-- Name: grondslag grondslag_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grondslag
    ADD CONSTRAINT grondslag_pkey PRIMARY KEY (grondslag_id);


--
-- Name: notificaties_log notificaties_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notificaties_log
    ADD CONSTRAINT notificaties_log_pkey PRIMARY KEY (notificatie_id);


--
-- Name: stoornis stoornis_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stoornis
    ADD CONSTRAINT stoornis_pkey PRIMARY KEY (stoornis_id);


--
-- Name: stoornis_score stoornis_score_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stoornis_score
    ADD CONSTRAINT stoornis_score_pkey PRIMARY KEY (stoornis_score_id);


--
-- Name: telefoon telefoon_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telefoon
    ADD CONSTRAINT telefoon_pkey PRIMARY KEY (telefoon_id);


--
-- Name: client uq_client_bsn; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.client
    ADD CONSTRAINT uq_client_bsn UNIQUE (bsn);


--
-- Name: contact_persoon uq_contactpersoon; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contact_persoon
    ADD CONSTRAINT uq_contactpersoon UNIQUE (client_id, relatienummer);


--
-- Name: wlz_indicatie uq_wlz_indicatie_besluit; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wlz_indicatie
    ADD CONSTRAINT uq_wlz_indicatie_besluit UNIQUE (client_id, besluitnummer);


--
-- Name: wlz_indicatie wlz_indicatie_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wlz_indicatie
    ADD CONSTRAINT wlz_indicatie_pkey PRIMARY KEY (wlz_indicatie_id);


--
-- Name: wzd wzd_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wzd
    ADD CONSTRAINT wzd_pkey PRIMARY KEY (wzd_id);


--
-- Name: idx_adres_postcode; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_adres_postcode ON public.adres USING btree (postcode);


--
-- Name: idx_audit_entiteit; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_entiteit ON public.audit_log USING btree (entiteit_id);


--
-- Name: idx_audit_tijdstip; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_tijdstip ON public.audit_log USING btree (tijdstip);


--
-- Name: idx_notificaties_ontvanger; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notificaties_ontvanger ON public.notificaties_log USING btree (ontvanger);


--
-- Name: idx_notificaties_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notificaties_status ON public.notificaties_log USING btree (status);


--
-- Name: idx_wlz_indicatie_bsn; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wlz_indicatie_bsn ON public.wlz_indicatie USING btree (bsn);


--
-- Name: idx_wlz_indicatie_ingangsdatum; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wlz_indicatie_ingangsdatum ON public.wlz_indicatie USING btree (ingangsdatum);


--
-- Name: idx_wlz_indicatie_vervaldatum; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wlz_indicatie_vervaldatum ON public.wlz_indicatie USING btree (vervaldatum);


--
-- Name: idx_wlz_indicatie_zorgkantoor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wlz_indicatie_zorgkantoor ON public.wlz_indicatie USING btree (initieel_verantwoordelijk_zorgkantoor);


--
-- Name: adres adres_contactgegevens_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.adres
    ADD CONSTRAINT adres_contactgegevens_id_fkey FOREIGN KEY (contactgegevens_id) REFERENCES public.contactgegevens(contactgegevens_id) ON DELETE CASCADE;


--
-- Name: beperking_score beperking_score_beperking_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beperking_score
    ADD CONSTRAINT beperking_score_beperking_id_fkey FOREIGN KEY (beperking_id) REFERENCES public.beperking(beperking_id) ON DELETE CASCADE;


--
-- Name: beperking beperking_wlz_indicatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beperking
    ADD CONSTRAINT beperking_wlz_indicatie_id_fkey FOREIGN KEY (wlz_indicatie_id) REFERENCES public.wlz_indicatie(wlz_indicatie_id) ON DELETE CASCADE;


--
-- Name: contact_persoon contact_persoon_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contact_persoon
    ADD CONSTRAINT contact_persoon_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.client(client_id) ON DELETE CASCADE;


--
-- Name: contactgegevens contactgegevens_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contactgegevens
    ADD CONSTRAINT contactgegevens_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.client(client_id) ON DELETE CASCADE;


--
-- Name: contactgegevens contactgegevens_contact_persoon_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contactgegevens
    ADD CONSTRAINT contactgegevens_contact_persoon_id_fkey FOREIGN KEY (contact_persoon_id) REFERENCES public.contact_persoon(contact_persoon_id) ON DELETE CASCADE;


--
-- Name: email email_contactgegevens_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email
    ADD CONSTRAINT email_contactgegevens_id_fkey FOREIGN KEY (contactgegevens_id) REFERENCES public.contactgegevens(contactgegevens_id) ON DELETE CASCADE;


--
-- Name: geindiceerd_zorgzwaartepakket geindiceerd_zorgzwaartepakket_wlz_indicatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.geindiceerd_zorgzwaartepakket
    ADD CONSTRAINT geindiceerd_zorgzwaartepakket_wlz_indicatie_id_fkey FOREIGN KEY (wlz_indicatie_id) REFERENCES public.wlz_indicatie(wlz_indicatie_id) ON DELETE CASCADE;


--
-- Name: grondslag grondslag_wlz_indicatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grondslag
    ADD CONSTRAINT grondslag_wlz_indicatie_id_fkey FOREIGN KEY (wlz_indicatie_id) REFERENCES public.wlz_indicatie(wlz_indicatie_id) ON DELETE CASCADE;


--
-- Name: stoornis_score stoornis_score_wlz_indicatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stoornis_score
    ADD CONSTRAINT stoornis_score_wlz_indicatie_id_fkey FOREIGN KEY (wlz_indicatie_id) REFERENCES public.wlz_indicatie(wlz_indicatie_id) ON DELETE CASCADE;


--
-- Name: stoornis stoornis_wlz_indicatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stoornis
    ADD CONSTRAINT stoornis_wlz_indicatie_id_fkey FOREIGN KEY (wlz_indicatie_id) REFERENCES public.wlz_indicatie(wlz_indicatie_id) ON DELETE CASCADE;


--
-- Name: telefoon telefoon_contactgegevens_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telefoon
    ADD CONSTRAINT telefoon_contactgegevens_id_fkey FOREIGN KEY (contactgegevens_id) REFERENCES public.contactgegevens(contactgegevens_id) ON DELETE CASCADE;


--
-- Name: wlz_indicatie wlz_indicatie_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wlz_indicatie
    ADD CONSTRAINT wlz_indicatie_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.client(client_id);


--
-- Name: wzd wzd_wlz_indicatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wzd
    ADD CONSTRAINT wzd_wlz_indicatie_id_fkey FOREIGN KEY (wlz_indicatie_id) REFERENCES public.wlz_indicatie(wlz_indicatie_id) ON DELETE CASCADE;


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

--
-- Data for Name: client; Type: TABLE DATA; Schema: public; Owner: -
