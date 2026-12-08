-- ============================================================
-- db_zorgaanbieder — Geconsolideerde initialisatie
-- Gegenereerd op 2026-05-08T07:33:46Z via pg_dump --schema-only
-- Bron: live db-zorgaanbieder (cumulatief schema na alle migraties)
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
-- Name: br_cache_bemiddeling; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.br_cache_bemiddeling (
    bemiddeling_id uuid NOT NULL,
    client_id uuid NOT NULL,
    wlz_indicatie_id uuid NOT NULL,
    verantwoordelijk_zorgkantoor character varying(4) NOT NULL,
    verantwoordelijkheid_ingangsdatum date NOT NULL,
    verantwoordelijkheid_einddatum date,
    agb_code character varying(8) NOT NULL,
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: br_cache_bemiddelingspecificatie; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.br_cache_bemiddelingspecificatie (
    bemiddelingspecificatie_id uuid NOT NULL,
    bemiddeling_id uuid NOT NULL,
    leveringsvorm character varying(2) NOT NULL,
    zzp_code character varying(5) NOT NULL,
    instelling character varying(8) NOT NULL,
    uitvoerend_zorgkantoor character varying(4) NOT NULL,
    vaststelling_moment timestamp with time zone NOT NULL,
    toewijzing_ingangsdatum date NOT NULL,
    toewijzing_einddatum date,
    percentage integer,
    opname character varying(1),
    reden_intrekking character varying(2),
    etmalen character varying(3),
    instelling_bestemming character varying(8),
    soort_toewijzing character varying(2) NOT NULL,
    verwijderd boolean DEFAULT false NOT NULL,
    agb_code character varying(8) NOT NULL,
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: br_cache_client; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.br_cache_client (
    client_id uuid NOT NULL,
    bsn character varying(9) NOT NULL,
    leefeenheid character varying(2),
    huisarts character varying(8),
    communicatievorm character varying(2),
    taal character varying(3),
    agb_code character varying(8) NOT NULL,
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: br_cache_contactgegevens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.br_cache_contactgegevens (
    contactgegevens_id uuid NOT NULL,
    client_id uuid,
    contactpersoon_id uuid,
    adressoort character varying(2) NOT NULL,
    straatnaam character varying(200),
    huisnummer integer,
    huisletter character varying(1),
    huisnummertoevoeging character varying(10),
    aanduiding_woonadres character varying(2),
    postcode character varying(7),
    plaatsnaam character varying(100),
    land character varying(4),
    telefoonnummer_01 character varying(20),
    landnummer_01 character varying(5),
    telefoonnummer_02 character varying(20),
    landnummer_02 character varying(5),
    emailadres character varying(254),
    ingangsdatum date NOT NULL,
    einddatum date,
    agb_code character varying(8) NOT NULL,
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_brc_cg_owner CHECK ((((client_id IS NOT NULL) AND (contactpersoon_id IS NULL)) OR ((client_id IS NULL) AND (contactpersoon_id IS NOT NULL))))
);


--
-- Name: br_cache_contactpersoon; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.br_cache_contactpersoon (
    contactpersoon_id uuid NOT NULL,
    client_id uuid NOT NULL,
    relatienummer character varying(20) NOT NULL,
    volgorde integer,
    soort_relatie character varying(2) NOT NULL,
    rol character varying(6),
    relatie character varying(10),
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
    einddatum date,
    agb_code character varying(8) NOT NULL,
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: br_cache_regiehouder; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.br_cache_regiehouder (
    regiehouder_id uuid NOT NULL,
    bemiddeling_id uuid NOT NULL,
    instelling character varying(8) NOT NULL,
    regierol character varying(2) NOT NULL,
    ingangsdatum date NOT NULL,
    einddatum date,
    agb_code character varying(8) NOT NULL,
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: indicatie_cache; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.indicatie_cache (
    wlz_indicatie_id uuid NOT NULL,
    bsn character varying(9),
    snapshot jsonb NOT NULL,
    agb_code character varying(8) NOT NULL,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL,
    geldig_tot timestamp with time zone
);


--
-- Name: lr_cache_afstel; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lr_cache_afstel (
    afstel_id uuid NOT NULL,
    levering_id uuid NOT NULL,
    afsteldatum date NOT NULL,
    vaststelling_moment timestamp with time zone NOT NULL,
    reden character varying(2) NOT NULL,
    aanbieder_bestemming character varying(8),
    agb_code character varying(8) NOT NULL,
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: lr_cache_behandelingperiode; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lr_cache_behandelingperiode (
    behandelingperiode_id uuid NOT NULL,
    leveringperiode_id uuid NOT NULL,
    ingangsdatum date NOT NULL,
    einddatum date,
    agb_code character varying(8) NOT NULL,
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: lr_cache_client; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lr_cache_client (
    client_id uuid NOT NULL,
    bsn character varying(9) NOT NULL,
    agb_code character varying(8) NOT NULL,
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: lr_cache_levering; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lr_cache_levering (
    levering_id uuid NOT NULL,
    client_id uuid NOT NULL,
    agb_code character varying(8) NOT NULL,
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL,
    bemiddelingspecificatie_id uuid
);


--
-- Name: lr_cache_leveringperiode; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lr_cache_leveringperiode (
    leveringperiode_id uuid NOT NULL,
    levering_id uuid NOT NULL,
    ingangsdatum date NOT NULL,
    vaststelling_moment timestamp with time zone NOT NULL,
    sleuteldatum date,
    einddatum date,
    beeindiging_reden character varying(2),
    aanbieder_bestemming character varying(8),
    agb_code character varying(8) NOT NULL,
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: lr_cache_uitstelperiode; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lr_cache_uitstelperiode (
    uitstelperiode_id uuid NOT NULL,
    levering_id uuid NOT NULL,
    ingangsdatum date NOT NULL,
    vaststelling_moment timestamp with time zone NOT NULL,
    reden character varying(2) NOT NULL,
    leveringsstatus character varying(2) NOT NULL,
    leveringsstatus_classificatie character varying(2) NOT NULL,
    einddatum date,
    agb_code character varying(8) NOT NULL,
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: lr_cache_verzoek; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lr_cache_verzoek (
    verzoek_id uuid NOT NULL,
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
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: lr_cache_verzoekaanbieder; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lr_cache_verzoekaanbieder (
    verzoekaanbieder_id uuid NOT NULL,
    verzoek_id uuid NOT NULL,
    aanbieder character varying(8) NOT NULL,
    toewijzing_ingangsdatum date NOT NULL,
    toewijzing_einddatum date,
    toewijzing_percentage integer NOT NULL,
    opname character varying(1),
    regiehouder character varying(1) NOT NULL,
    agb_code character varying(8) NOT NULL,
    notificatie_id uuid,
    opgehaald_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ontvangen_notificatie; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ontvangen_notificatie (
    notificatie_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    event_type character varying(50) NOT NULL,
    register character varying(30) NOT NULL,
    referentie_id uuid NOT NULL,
    payload jsonb NOT NULL,
    agb_code character varying(8),
    ontvangen_op timestamp with time zone DEFAULT now() NOT NULL,
    status character varying(20) DEFAULT 'NIEUW'::character varying NOT NULL,
    verwerkt_op timestamp with time zone,
    opgehaald_op timestamp with time zone,
    fout_melding text,
    CONSTRAINT ontvangen_notificatie_status_check CHECK (((status)::text = ANY ((ARRAY['NIEUW'::character varying, 'IN_BEHANDELING'::character varying, 'VERWERKT'::character varying, 'FOUT'::character varying])::text[])))
);


--
-- Name: verzonden_notificatie; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.verzonden_notificatie (
    notificatie_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    event_type character varying(60) NOT NULL,
    register character varying(30) DEFAULT 'LEVERINGSREGISTER'::character varying NOT NULL,
    referentie_id uuid NOT NULL,
    agb_code character varying(8) NOT NULL,
    ontvanger_id character varying(8) NOT NULL,
    ontvanger_id_type character varying(10) DEFAULT 'UZOVI'::character varying NOT NULL,
    payload jsonb NOT NULL,
    status character varying(20) DEFAULT 'WACHT'::character varying NOT NULL,
    fout_melding text,
    pogingen integer DEFAULT 0 NOT NULL,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    verzonden_op timestamp with time zone,
    CONSTRAINT verzonden_notificatie_status_check CHECK (((status)::text = ANY ((ARRAY['WACHT'::character varying, 'VERZONDEN'::character varying, 'BEVESTIGD'::character varying, 'FOUT'::character varying])::text[])))
);


--
-- Name: za_afstel; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.za_afstel (
    za_afstel_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    za_levering_id uuid NOT NULL,
    afsteldatum date NOT NULL,
    vaststelling_moment timestamp with time zone DEFAULT now() NOT NULL,
    reden character varying(2) NOT NULL,
    aanbieder_bestemming character varying(8),
    agb_code character varying(8) NOT NULL,
    sync_status character varying(20) DEFAULT 'WACHT_OP_SYNC'::character varying NOT NULL,
    mutatie_type character varying(20) DEFAULT 'AANMAKEN'::character varying NOT NULL,
    sync_tijdstip timestamp with time zone,
    sync_fout_melding text,
    sync_pogingen integer DEFAULT 0 NOT NULL,
    centrale_register_id uuid,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT za_afstel_mutatie_type_check CHECK (((mutatie_type)::text = ANY ((ARRAY['AANMAKEN'::character varying, 'WIJZIGEN'::character varying, 'VERWIJDEREN'::character varying])::text[]))),
    CONSTRAINT za_afstel_sync_status_check CHECK (((sync_status)::text = ANY ((ARRAY['WACHT_OP_SYNC'::character varying, 'IN_BEHANDELING'::character varying, 'GESYNCHRONISEERD'::character varying, 'SYNC_FOUT'::character varying])::text[])))
);


--
-- Name: za_behandelingperiode; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.za_behandelingperiode (
    za_behandelingperiode_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    za_leveringperiode_id uuid NOT NULL,
    ingangsdatum date NOT NULL,
    einddatum date,
    agb_code character varying(8) NOT NULL,
    sync_status character varying(20) DEFAULT 'WACHT_OP_SYNC'::character varying NOT NULL,
    mutatie_type character varying(20) DEFAULT 'AANMAKEN'::character varying NOT NULL,
    sync_tijdstip timestamp with time zone,
    sync_fout_melding text,
    sync_pogingen integer DEFAULT 0 NOT NULL,
    centrale_register_id uuid,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT za_behandelingperiode_mutatie_type_check CHECK (((mutatie_type)::text = ANY ((ARRAY['AANMAKEN'::character varying, 'WIJZIGEN'::character varying, 'VERWIJDEREN'::character varying])::text[]))),
    CONSTRAINT za_behandelingperiode_sync_status_check CHECK (((sync_status)::text = ANY ((ARRAY['WACHT_OP_SYNC'::character varying, 'IN_BEHANDELING'::character varying, 'GESYNCHRONISEERD'::character varying, 'SYNC_FOUT'::character varying])::text[])))
);


--
-- Name: za_client; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.za_client (
    za_client_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    bsn character varying(9) NOT NULL,
    agb_code character varying(8) NOT NULL,
    sync_status character varying(20) DEFAULT 'WACHT_OP_SYNC'::character varying NOT NULL,
    mutatie_type character varying(20) DEFAULT 'AANMAKEN'::character varying NOT NULL,
    sync_tijdstip timestamp with time zone,
    sync_fout_melding text,
    sync_pogingen integer DEFAULT 0 NOT NULL,
    centrale_register_id uuid,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT za_client_mutatie_type_check CHECK (((mutatie_type)::text = ANY ((ARRAY['AANMAKEN'::character varying, 'WIJZIGEN'::character varying, 'VERWIJDEREN'::character varying])::text[]))),
    CONSTRAINT za_client_sync_status_check CHECK (((sync_status)::text = ANY ((ARRAY['WACHT_OP_SYNC'::character varying, 'IN_BEHANDELING'::character varying, 'GESYNCHRONISEERD'::character varying, 'SYNC_FOUT'::character varying])::text[])))
);


--
-- Name: za_instellingen; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.za_instellingen (
    sleutel character varying(100) NOT NULL,
    waarde text NOT NULL,
    omschrijving text,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: za_levering; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.za_levering (
    za_levering_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    za_client_id uuid NOT NULL,
    bemiddelingspecificatie_id uuid NOT NULL,
    agb_code character varying(8) NOT NULL,
    sync_status character varying(20) DEFAULT 'WACHT_OP_SYNC'::character varying NOT NULL,
    mutatie_type character varying(20) DEFAULT 'AANMAKEN'::character varying NOT NULL,
    sync_tijdstip timestamp with time zone,
    sync_fout_melding text,
    sync_pogingen integer DEFAULT 0 NOT NULL,
    centrale_register_id uuid,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL,
    verantwoordelijk_zorgkantoor character varying(4),
    uitvoerend_zorgkantoor character varying(4),
    CONSTRAINT za_levering_mutatie_type_check CHECK (((mutatie_type)::text = ANY ((ARRAY['AANMAKEN'::character varying, 'WIJZIGEN'::character varying, 'VERWIJDEREN'::character varying])::text[]))),
    CONSTRAINT za_levering_sync_status_check CHECK (((sync_status)::text = ANY ((ARRAY['WACHT_OP_SYNC'::character varying, 'IN_BEHANDELING'::character varying, 'GESYNCHRONISEERD'::character varying, 'SYNC_FOUT'::character varying])::text[])))
);


--
-- Name: za_leveringperiode; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.za_leveringperiode (
    za_leveringperiode_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    za_levering_id uuid NOT NULL,
    ingangsdatum date NOT NULL,
    vaststelling_moment timestamp with time zone DEFAULT now() NOT NULL,
    sleuteldatum date,
    einddatum date,
    beeindiging_reden character varying(2),
    aanbieder_bestemming character varying(8),
    agb_code character varying(8) NOT NULL,
    sync_status character varying(20) DEFAULT 'WACHT_OP_SYNC'::character varying NOT NULL,
    mutatie_type character varying(20) DEFAULT 'AANMAKEN'::character varying NOT NULL,
    sync_tijdstip timestamp with time zone,
    sync_fout_melding text,
    sync_pogingen integer DEFAULT 0 NOT NULL,
    centrale_register_id uuid,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT za_leveringperiode_mutatie_type_check CHECK (((mutatie_type)::text = ANY ((ARRAY['AANMAKEN'::character varying, 'WIJZIGEN'::character varying, 'VERWIJDEREN'::character varying])::text[]))),
    CONSTRAINT za_leveringperiode_sync_status_check CHECK (((sync_status)::text = ANY ((ARRAY['WACHT_OP_SYNC'::character varying, 'IN_BEHANDELING'::character varying, 'GESYNCHRONISEERD'::character varying, 'SYNC_FOUT'::character varying])::text[])))
);


--
-- Name: za_uitstelperiode; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.za_uitstelperiode (
    za_uitstelperiode_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    za_levering_id uuid NOT NULL,
    ingangsdatum date NOT NULL,
    vaststelling_moment timestamp with time zone DEFAULT now() NOT NULL,
    reden character varying(2) NOT NULL,
    leveringsstatus character varying(2) NOT NULL,
    leveringsstatus_classificatie character varying(2) NOT NULL,
    einddatum date,
    agb_code character varying(8) NOT NULL,
    sync_status character varying(20) DEFAULT 'WACHT_OP_SYNC'::character varying NOT NULL,
    mutatie_type character varying(20) DEFAULT 'AANMAKEN'::character varying NOT NULL,
    sync_tijdstip timestamp with time zone,
    sync_fout_melding text,
    sync_pogingen integer DEFAULT 0 NOT NULL,
    centrale_register_id uuid,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT za_uitstelperiode_mutatie_type_check CHECK (((mutatie_type)::text = ANY ((ARRAY['AANMAKEN'::character varying, 'WIJZIGEN'::character varying, 'VERWIJDEREN'::character varying])::text[]))),
    CONSTRAINT za_uitstelperiode_sync_status_check CHECK (((sync_status)::text = ANY ((ARRAY['WACHT_OP_SYNC'::character varying, 'IN_BEHANDELING'::character varying, 'GESYNCHRONISEERD'::character varying, 'SYNC_FOUT'::character varying])::text[])))
);


--
-- Name: za_verzoek; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.za_verzoek (
    za_verzoek_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    za_levering_id uuid NOT NULL,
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
    sync_status character varying(20) DEFAULT 'WACHT_OP_SYNC'::character varying NOT NULL,
    mutatie_type character varying(20) DEFAULT 'AANMAKEN'::character varying NOT NULL,
    sync_tijdstip timestamp with time zone,
    sync_fout_melding text,
    sync_pogingen integer DEFAULT 0 NOT NULL,
    centrale_register_id uuid,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT za_verzoek_mutatie_type_check CHECK (((mutatie_type)::text = ANY ((ARRAY['AANMAKEN'::character varying, 'WIJZIGEN'::character varying, 'VERWIJDEREN'::character varying])::text[]))),
    CONSTRAINT za_verzoek_sync_status_check CHECK (((sync_status)::text = ANY ((ARRAY['WACHT_OP_SYNC'::character varying, 'IN_BEHANDELING'::character varying, 'GESYNCHRONISEERD'::character varying, 'SYNC_FOUT'::character varying])::text[])))
);


--
-- Name: za_verzoekaanbieder; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.za_verzoekaanbieder (
    za_verzoekaanbieder_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    za_verzoek_id uuid NOT NULL,
    aanbieder character varying(8) NOT NULL,
    toewijzing_ingangsdatum date NOT NULL,
    toewijzing_einddatum date,
    toewijzing_percentage integer NOT NULL,
    opname character varying(1),
    regiehouder character varying(1) NOT NULL,
    agb_code character varying(8) NOT NULL,
    sync_status character varying(20) DEFAULT 'WACHT_OP_SYNC'::character varying NOT NULL,
    mutatie_type character varying(20) DEFAULT 'AANMAKEN'::character varying NOT NULL,
    sync_tijdstip timestamp with time zone,
    sync_fout_melding text,
    sync_pogingen integer DEFAULT 0 NOT NULL,
    centrale_register_id uuid,
    aangemaakt_op timestamp with time zone DEFAULT now() NOT NULL,
    gewijzigd_op timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT za_verzoekaanbieder_mutatie_type_check CHECK (((mutatie_type)::text = ANY ((ARRAY['AANMAKEN'::character varying, 'WIJZIGEN'::character varying, 'VERWIJDEREN'::character varying])::text[]))),
    CONSTRAINT za_verzoekaanbieder_sync_status_check CHECK (((sync_status)::text = ANY ((ARRAY['WACHT_OP_SYNC'::character varying, 'IN_BEHANDELING'::character varying, 'GESYNCHRONISEERD'::character varying, 'SYNC_FOUT'::character varying])::text[])))
);


--
-- Name: br_cache_bemiddeling br_cache_bemiddeling_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.br_cache_bemiddeling
    ADD CONSTRAINT br_cache_bemiddeling_pkey PRIMARY KEY (bemiddeling_id, agb_code);


--
-- Name: br_cache_bemiddelingspecificatie br_cache_bemiddelingspecificatie_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.br_cache_bemiddelingspecificatie
    ADD CONSTRAINT br_cache_bemiddelingspecificatie_pkey PRIMARY KEY (bemiddelingspecificatie_id, agb_code);


--
-- Name: br_cache_client br_cache_client_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.br_cache_client
    ADD CONSTRAINT br_cache_client_pkey PRIMARY KEY (client_id, agb_code);


--
-- Name: br_cache_contactgegevens br_cache_contactgegevens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.br_cache_contactgegevens
    ADD CONSTRAINT br_cache_contactgegevens_pkey PRIMARY KEY (contactgegevens_id, agb_code);


--
-- Name: br_cache_contactpersoon br_cache_contactpersoon_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.br_cache_contactpersoon
    ADD CONSTRAINT br_cache_contactpersoon_pkey PRIMARY KEY (contactpersoon_id, agb_code);


--
-- Name: br_cache_regiehouder br_cache_regiehouder_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.br_cache_regiehouder
    ADD CONSTRAINT br_cache_regiehouder_pkey PRIMARY KEY (regiehouder_id, agb_code);


--
-- Name: indicatie_cache indicatie_cache_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.indicatie_cache
    ADD CONSTRAINT indicatie_cache_pkey PRIMARY KEY (wlz_indicatie_id, agb_code);


--
-- Name: lr_cache_afstel lr_cache_afstel_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_afstel
    ADD CONSTRAINT lr_cache_afstel_pkey PRIMARY KEY (afstel_id);


--
-- Name: lr_cache_behandelingperiode lr_cache_behandelingperiode_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_behandelingperiode
    ADD CONSTRAINT lr_cache_behandelingperiode_pkey PRIMARY KEY (behandelingperiode_id);


--
-- Name: lr_cache_client lr_cache_client_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_client
    ADD CONSTRAINT lr_cache_client_pkey PRIMARY KEY (client_id);


--
-- Name: lr_cache_levering lr_cache_levering_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_levering
    ADD CONSTRAINT lr_cache_levering_pkey PRIMARY KEY (levering_id);


--
-- Name: lr_cache_leveringperiode lr_cache_leveringperiode_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_leveringperiode
    ADD CONSTRAINT lr_cache_leveringperiode_pkey PRIMARY KEY (leveringperiode_id);


--
-- Name: lr_cache_uitstelperiode lr_cache_uitstelperiode_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_uitstelperiode
    ADD CONSTRAINT lr_cache_uitstelperiode_pkey PRIMARY KEY (uitstelperiode_id);


--
-- Name: lr_cache_verzoek lr_cache_verzoek_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_verzoek
    ADD CONSTRAINT lr_cache_verzoek_pkey PRIMARY KEY (verzoek_id);


--
-- Name: lr_cache_verzoekaanbieder lr_cache_verzoekaanbieder_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_verzoekaanbieder
    ADD CONSTRAINT lr_cache_verzoekaanbieder_pkey PRIMARY KEY (verzoekaanbieder_id);


--
-- Name: ontvangen_notificatie ontvangen_notificatie_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ontvangen_notificatie
    ADD CONSTRAINT ontvangen_notificatie_pkey PRIMARY KEY (notificatie_id);


--
-- Name: za_client uq_za_client_bsn_agb; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_client
    ADD CONSTRAINT uq_za_client_bsn_agb UNIQUE (bsn, agb_code);


--
-- Name: verzonden_notificatie verzonden_notificatie_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verzonden_notificatie
    ADD CONSTRAINT verzonden_notificatie_pkey PRIMARY KEY (notificatie_id);


--
-- Name: za_afstel za_afstel_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_afstel
    ADD CONSTRAINT za_afstel_pkey PRIMARY KEY (za_afstel_id);


--
-- Name: za_behandelingperiode za_behandelingperiode_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_behandelingperiode
    ADD CONSTRAINT za_behandelingperiode_pkey PRIMARY KEY (za_behandelingperiode_id);


--
-- Name: za_client za_client_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_client
    ADD CONSTRAINT za_client_pkey PRIMARY KEY (za_client_id);


--
-- Name: za_instellingen za_instellingen_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_instellingen
    ADD CONSTRAINT za_instellingen_pkey PRIMARY KEY (sleutel);


--
-- Name: za_levering za_levering_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_levering
    ADD CONSTRAINT za_levering_pkey PRIMARY KEY (za_levering_id);


--
-- Name: za_leveringperiode za_leveringperiode_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_leveringperiode
    ADD CONSTRAINT za_leveringperiode_pkey PRIMARY KEY (za_leveringperiode_id);


--
-- Name: za_uitstelperiode za_uitstelperiode_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_uitstelperiode
    ADD CONSTRAINT za_uitstelperiode_pkey PRIMARY KEY (za_uitstelperiode_id);


--
-- Name: za_verzoek za_verzoek_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_verzoek
    ADD CONSTRAINT za_verzoek_pkey PRIMARY KEY (za_verzoek_id);


--
-- Name: za_verzoekaanbieder za_verzoekaanbieder_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_verzoekaanbieder
    ADD CONSTRAINT za_verzoekaanbieder_pkey PRIMARY KEY (za_verzoekaanbieder_id);


--
-- Name: idx_brc_bem_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_bem_agb ON public.br_cache_bemiddeling USING btree (agb_code);


--
-- Name: idx_brc_bem_client; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_bem_client ON public.br_cache_bemiddeling USING btree (client_id);


--
-- Name: idx_brc_bem_indicatie; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_bem_indicatie ON public.br_cache_bemiddeling USING btree (wlz_indicatie_id);


--
-- Name: idx_brc_bem_vzk; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_bem_vzk ON public.br_cache_bemiddeling USING btree (verantwoordelijk_zorgkantoor);


--
-- Name: idx_brc_cg_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_cg_agb ON public.br_cache_contactgegevens USING btree (agb_code);


--
-- Name: idx_brc_cg_client; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_cg_client ON public.br_cache_contactgegevens USING btree (client_id);


--
-- Name: idx_brc_cg_cp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_cg_cp ON public.br_cache_contactgegevens USING btree (contactpersoon_id);


--
-- Name: idx_brc_client_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_client_agb ON public.br_cache_client USING btree (agb_code);


--
-- Name: idx_brc_client_bsn; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_client_bsn ON public.br_cache_client USING btree (bsn);


--
-- Name: idx_brc_cp_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_cp_agb ON public.br_cache_contactpersoon USING btree (agb_code);


--
-- Name: idx_brc_cp_client; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_cp_client ON public.br_cache_contactpersoon USING btree (client_id);


--
-- Name: idx_brc_regie_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_regie_agb ON public.br_cache_regiehouder USING btree (agb_code);


--
-- Name: idx_brc_regie_bem; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_regie_bem ON public.br_cache_regiehouder USING btree (bemiddeling_id);


--
-- Name: idx_brc_regie_inst; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_regie_inst ON public.br_cache_regiehouder USING btree (instelling);


--
-- Name: idx_brc_spec_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_spec_agb ON public.br_cache_bemiddelingspecificatie USING btree (agb_code);


--
-- Name: idx_brc_spec_bem; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_spec_bem ON public.br_cache_bemiddelingspecificatie USING btree (bemiddeling_id);


--
-- Name: idx_brc_spec_ingangsdatum; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_spec_ingangsdatum ON public.br_cache_bemiddelingspecificatie USING btree (toewijzing_ingangsdatum);


--
-- Name: idx_brc_spec_inst; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_spec_inst ON public.br_cache_bemiddelingspecificatie USING btree (instelling);


--
-- Name: idx_brc_spec_uzk; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brc_spec_uzk ON public.br_cache_bemiddelingspecificatie USING btree (uitvoerend_zorgkantoor);


--
-- Name: idx_ir_cache_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ir_cache_agb ON public.indicatie_cache USING btree (agb_code);


--
-- Name: idx_ir_cache_bsn; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ir_cache_bsn ON public.indicatie_cache USING btree (bsn);


--
-- Name: idx_lrc_afstel_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_afstel_agb ON public.lr_cache_afstel USING btree (agb_code);


--
-- Name: idx_lrc_afstel_lev; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_afstel_lev ON public.lr_cache_afstel USING btree (levering_id);


--
-- Name: idx_lrc_behper_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_behper_agb ON public.lr_cache_behandelingperiode USING btree (agb_code);


--
-- Name: idx_lrc_behper_levper; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_behper_levper ON public.lr_cache_behandelingperiode USING btree (leveringperiode_id);


--
-- Name: idx_lrc_client_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_client_agb ON public.lr_cache_client USING btree (agb_code);


--
-- Name: idx_lrc_client_bsn; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_client_bsn ON public.lr_cache_client USING btree (bsn);


--
-- Name: idx_lrc_lev_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_lev_agb ON public.lr_cache_levering USING btree (agb_code);


--
-- Name: idx_lrc_lev_bemspec; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_lev_bemspec ON public.lr_cache_levering USING btree (bemiddelingspecificatie_id);


--
-- Name: idx_lrc_lev_client; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_lev_client ON public.lr_cache_levering USING btree (client_id);


--
-- Name: idx_lrc_levper_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_levper_agb ON public.lr_cache_leveringperiode USING btree (agb_code);


--
-- Name: idx_lrc_levper_lev; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_levper_lev ON public.lr_cache_leveringperiode USING btree (levering_id);


--
-- Name: idx_lrc_uitstel_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_uitstel_agb ON public.lr_cache_uitstelperiode USING btree (agb_code);


--
-- Name: idx_lrc_uitstel_lev; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_uitstel_lev ON public.lr_cache_uitstelperiode USING btree (levering_id);


--
-- Name: idx_lrc_va_aanb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_va_aanb ON public.lr_cache_verzoekaanbieder USING btree (aanbieder);


--
-- Name: idx_lrc_va_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_va_agb ON public.lr_cache_verzoekaanbieder USING btree (agb_code);


--
-- Name: idx_lrc_va_verzoek; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_va_verzoek ON public.lr_cache_verzoekaanbieder USING btree (verzoek_id);


--
-- Name: idx_lrc_verzoek_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_verzoek_agb ON public.lr_cache_verzoek USING btree (agb_code);


--
-- Name: idx_lrc_verzoek_lev; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lrc_verzoek_lev ON public.lr_cache_verzoek USING btree (levering_id);


--
-- Name: idx_notificatie_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notificatie_agb ON public.ontvangen_notificatie USING btree (agb_code);


--
-- Name: idx_notificatie_register; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notificatie_register ON public.ontvangen_notificatie USING btree (register);


--
-- Name: idx_notificatie_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notificatie_status ON public.ontvangen_notificatie USING btree (status);


--
-- Name: idx_notificatie_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notificatie_type ON public.ontvangen_notificatie USING btree (event_type);


--
-- Name: idx_verz_notif_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_verz_notif_agb ON public.verzonden_notificatie USING btree (agb_code);


--
-- Name: idx_verz_notif_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_verz_notif_status ON public.verzonden_notificatie USING btree (status);


--
-- Name: idx_verz_notif_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_verz_notif_type ON public.verzonden_notificatie USING btree (event_type);


--
-- Name: idx_za_afstel_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_afstel_agb ON public.za_afstel USING btree (agb_code);


--
-- Name: idx_za_afstel_lev; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_afstel_lev ON public.za_afstel USING btree (za_levering_id);


--
-- Name: idx_za_afstel_sync; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_afstel_sync ON public.za_afstel USING btree (sync_status);


--
-- Name: idx_za_behper_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_behper_agb ON public.za_behandelingperiode USING btree (agb_code);


--
-- Name: idx_za_behper_levper; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_behper_levper ON public.za_behandelingperiode USING btree (za_leveringperiode_id);


--
-- Name: idx_za_behper_sync; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_behper_sync ON public.za_behandelingperiode USING btree (sync_status);


--
-- Name: idx_za_client_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_client_agb ON public.za_client USING btree (agb_code);


--
-- Name: idx_za_client_bsn; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_client_bsn ON public.za_client USING btree (bsn);


--
-- Name: idx_za_client_sync; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_client_sync ON public.za_client USING btree (sync_status);


--
-- Name: idx_za_lev_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_lev_agb ON public.za_levering USING btree (agb_code);


--
-- Name: idx_za_lev_client; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_lev_client ON public.za_levering USING btree (za_client_id);


--
-- Name: idx_za_lev_spec; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_lev_spec ON public.za_levering USING btree (bemiddelingspecificatie_id);


--
-- Name: idx_za_lev_sync; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_lev_sync ON public.za_levering USING btree (sync_status);


--
-- Name: idx_za_levper_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_levper_agb ON public.za_leveringperiode USING btree (agb_code);


--
-- Name: idx_za_levper_lev; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_levper_lev ON public.za_leveringperiode USING btree (za_levering_id);


--
-- Name: idx_za_levper_sync; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_levper_sync ON public.za_leveringperiode USING btree (sync_status);


--
-- Name: idx_za_uitstel_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_uitstel_agb ON public.za_uitstelperiode USING btree (agb_code);


--
-- Name: idx_za_uitstel_lev; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_uitstel_lev ON public.za_uitstelperiode USING btree (za_levering_id);


--
-- Name: idx_za_uitstel_sync; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_uitstel_sync ON public.za_uitstelperiode USING btree (sync_status);


--
-- Name: idx_za_va_aanb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_va_aanb ON public.za_verzoekaanbieder USING btree (aanbieder);


--
-- Name: idx_za_va_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_va_agb ON public.za_verzoekaanbieder USING btree (agb_code);


--
-- Name: idx_za_va_sync; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_va_sync ON public.za_verzoekaanbieder USING btree (sync_status);


--
-- Name: idx_za_va_verzoek; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_va_verzoek ON public.za_verzoekaanbieder USING btree (za_verzoek_id);


--
-- Name: idx_za_verzoek_agb; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_verzoek_agb ON public.za_verzoek USING btree (agb_code);


--
-- Name: idx_za_verzoek_lev; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_verzoek_lev ON public.za_verzoek USING btree (za_levering_id);


--
-- Name: idx_za_verzoek_sync; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_za_verzoek_sync ON public.za_verzoek USING btree (sync_status);


--
-- Name: br_cache_bemiddeling br_cache_bemiddeling_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.br_cache_bemiddeling
    ADD CONSTRAINT br_cache_bemiddeling_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: br_cache_bemiddelingspecificatie br_cache_bemiddelingspecificatie_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.br_cache_bemiddelingspecificatie
    ADD CONSTRAINT br_cache_bemiddelingspecificatie_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: br_cache_client br_cache_client_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.br_cache_client
    ADD CONSTRAINT br_cache_client_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: br_cache_contactgegevens br_cache_contactgegevens_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.br_cache_contactgegevens
    ADD CONSTRAINT br_cache_contactgegevens_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: br_cache_contactpersoon br_cache_contactpersoon_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.br_cache_contactpersoon
    ADD CONSTRAINT br_cache_contactpersoon_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: br_cache_regiehouder br_cache_regiehouder_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.br_cache_regiehouder
    ADD CONSTRAINT br_cache_regiehouder_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: lr_cache_afstel lr_cache_afstel_levering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_afstel
    ADD CONSTRAINT lr_cache_afstel_levering_id_fkey FOREIGN KEY (levering_id) REFERENCES public.lr_cache_levering(levering_id) ON DELETE CASCADE;


--
-- Name: lr_cache_afstel lr_cache_afstel_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_afstel
    ADD CONSTRAINT lr_cache_afstel_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: lr_cache_behandelingperiode lr_cache_behandelingperiode_leveringperiode_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_behandelingperiode
    ADD CONSTRAINT lr_cache_behandelingperiode_leveringperiode_id_fkey FOREIGN KEY (leveringperiode_id) REFERENCES public.lr_cache_leveringperiode(leveringperiode_id) ON DELETE CASCADE;


--
-- Name: lr_cache_behandelingperiode lr_cache_behandelingperiode_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_behandelingperiode
    ADD CONSTRAINT lr_cache_behandelingperiode_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: lr_cache_client lr_cache_client_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_client
    ADD CONSTRAINT lr_cache_client_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: lr_cache_levering lr_cache_levering_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_levering
    ADD CONSTRAINT lr_cache_levering_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.lr_cache_client(client_id) ON DELETE CASCADE;


--
-- Name: lr_cache_levering lr_cache_levering_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_levering
    ADD CONSTRAINT lr_cache_levering_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: lr_cache_leveringperiode lr_cache_leveringperiode_levering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_leveringperiode
    ADD CONSTRAINT lr_cache_leveringperiode_levering_id_fkey FOREIGN KEY (levering_id) REFERENCES public.lr_cache_levering(levering_id) ON DELETE CASCADE;


--
-- Name: lr_cache_leveringperiode lr_cache_leveringperiode_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_leveringperiode
    ADD CONSTRAINT lr_cache_leveringperiode_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: lr_cache_uitstelperiode lr_cache_uitstelperiode_levering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_uitstelperiode
    ADD CONSTRAINT lr_cache_uitstelperiode_levering_id_fkey FOREIGN KEY (levering_id) REFERENCES public.lr_cache_levering(levering_id) ON DELETE CASCADE;


--
-- Name: lr_cache_uitstelperiode lr_cache_uitstelperiode_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_uitstelperiode
    ADD CONSTRAINT lr_cache_uitstelperiode_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: lr_cache_verzoek lr_cache_verzoek_levering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_verzoek
    ADD CONSTRAINT lr_cache_verzoek_levering_id_fkey FOREIGN KEY (levering_id) REFERENCES public.lr_cache_levering(levering_id) ON DELETE CASCADE;


--
-- Name: lr_cache_verzoek lr_cache_verzoek_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_verzoek
    ADD CONSTRAINT lr_cache_verzoek_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: lr_cache_verzoekaanbieder lr_cache_verzoekaanbieder_notificatie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_verzoekaanbieder
    ADD CONSTRAINT lr_cache_verzoekaanbieder_notificatie_id_fkey FOREIGN KEY (notificatie_id) REFERENCES public.ontvangen_notificatie(notificatie_id);


--
-- Name: lr_cache_verzoekaanbieder lr_cache_verzoekaanbieder_verzoek_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lr_cache_verzoekaanbieder
    ADD CONSTRAINT lr_cache_verzoekaanbieder_verzoek_id_fkey FOREIGN KEY (verzoek_id) REFERENCES public.lr_cache_verzoek(verzoek_id) ON DELETE CASCADE;


--
-- Name: za_afstel za_afstel_za_levering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_afstel
    ADD CONSTRAINT za_afstel_za_levering_id_fkey FOREIGN KEY (za_levering_id) REFERENCES public.za_levering(za_levering_id);


--
-- Name: za_behandelingperiode za_behandelingperiode_za_leveringperiode_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_behandelingperiode
    ADD CONSTRAINT za_behandelingperiode_za_leveringperiode_id_fkey FOREIGN KEY (za_leveringperiode_id) REFERENCES public.za_leveringperiode(za_leveringperiode_id) ON DELETE CASCADE;


--
-- Name: za_levering za_levering_za_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_levering
    ADD CONSTRAINT za_levering_za_client_id_fkey FOREIGN KEY (za_client_id) REFERENCES public.za_client(za_client_id);


--
-- Name: za_leveringperiode za_leveringperiode_za_levering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_leveringperiode
    ADD CONSTRAINT za_leveringperiode_za_levering_id_fkey FOREIGN KEY (za_levering_id) REFERENCES public.za_levering(za_levering_id) ON DELETE CASCADE;


--
-- Name: za_uitstelperiode za_uitstelperiode_za_levering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_uitstelperiode
    ADD CONSTRAINT za_uitstelperiode_za_levering_id_fkey FOREIGN KEY (za_levering_id) REFERENCES public.za_levering(za_levering_id) ON DELETE CASCADE;


--
-- Name: za_verzoek za_verzoek_za_levering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_verzoek
    ADD CONSTRAINT za_verzoek_za_levering_id_fkey FOREIGN KEY (za_levering_id) REFERENCES public.za_levering(za_levering_id);


--
-- Name: za_verzoekaanbieder za_verzoekaanbieder_za_verzoek_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.za_verzoekaanbieder
    ADD CONSTRAINT za_verzoekaanbieder_za_verzoek_id_fkey FOREIGN KEY (za_verzoek_id) REFERENCES public.za_verzoek(za_verzoek_id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--


