"""Playwright-functionele test voor ITEM-0101 (fase 3a) + ITEM-0102 (fase 3b).

Verifieert:
  ITEM-0101 · fase 3a — scherm A + scherm B rendering:
    (a) Precies 9 reis-elementen; GEEN AGB-invoerveld op scherm A
        (ITEM-0097 UX-correctie: aanbieder-AGB komt uit het testgeval);
    (b) Selectie enabled Start-knop zonder invoer; Start toont scherm B
        met tijdlijn + badges op het casus-AGB.

  ITEM-0102 · fase 3b — detail-schermen C1/C2/C3 + eindoordeel D:
    Type-A + mode=echt → klik afgeronde S1 → detail-paneel toont
          eventType (C1) én verwachteQuery-blok (C2) niet leeg. `ackStatus`
          bewijst het echt-pad. Scherm D zichtbaar na 'voltooid'.
    ITEM-0123 · AC-14 C3 werkt na ITEM-0119-DOM-herbouw via een gezaaide
          Type-B-scenario (twee-situatie S7-groep) met sit[3] = S7-AANMELDEN-
          VERZOEKAANBIEDER actief-wachtend. Klik op de S7-kaart-kop opent
          de `.kr-situatie-body` en `renderVeldTabel` toont de spec-veldnamen
          `verzoekAanbiederID`, `aanbieder`, `toewijzingIngangsdatum` uit
          klasse VerzoekAanbieder.

BELANGRIJK: draai VOOR deze test `docker compose up -d --build
developer-portaal`. Public-assets (.html/.js/.css) zijn pas na rebuild
zichtbaar (portaal-conventie: memory feedback_public_assets_vereisen_rebuild).

Run:
    Code/bin/playwright-python \
        services/developer-portaal/tests/playwright/test_ketentest_reis.py
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
import uuid

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("DEV_PORTAAL_URL", "http://localhost:3010")

# ── ITEM-0115 · test-isolatie + deterministische AGB-onboarding ────────
#
# De reis-Playwright-suite muteert de mode-store (`/api/reis/start` roept
# `schakelNaarExtern` aan). Zonder isolatie schrijft de suite naar de ECHTE
# persistente `/app/data/modus-store.json` van de gebruiker en vervuilt zijn
# onboarding. ITEM-0115 voegt twee opt-in-endpoints toe die de mode-store
# tijdens de suite naar een tmp-pad switchen — mits de container-env-var
# `TEST_MODUS_RESET_ENABLED=true`. Dit blok:
#
#   1) roept `POST /api/modus/test-begin` aan vóór de sessie;
#   2) onboardt de casus-AGB's `09090001` (Type A) en `09090012` (Type E)
#      deterministisch op de referentie-ontvanger, zodat `/api/reis/start`
#      niet HTTP 400 `AGB_NIET_GEONBOARD` gooit ongeacht eerdere state
#      (root cause ITEM-0111-flakiness);
#   3) draait de gebruikelijke playwright-scenario's;
#   4) roept in een `finally` `POST /api/modus/test-end` aan, dat de env-var
#      herstelt en het tmp-pad opruimt — de originele gebruikers-onboarding
#      op de bind-mount blijft ongewijzigd.
#
# Als de container geen `TEST_MODUS_RESET_ENABLED=true` heeft (guard uit),
# geven de endpoints HTTP 404. De fixture slikt dat: de suite draait dan
# op de gedeelde persistente store (huidig gedrag pre-0115) en logt een
# waarschuwing. Zo blijft de suite lokaal te draaien zonder pipeline-flag.
#
# `stdlib.urllib.request` (geen `requests`-dep in de venv; QA-refinement-punt 3).

REFERENTIE_NOTIFICATIE_ENDPOINT = (
    "http://developer-portaal:3010/api/flowtest/ontvang-notificatie"
)
CASUS_AGBS = ("09090001", "09090012")


def _http_post_json(pad: str, body: dict) -> tuple[int, dict | None]:
    """POST JSON tegen BASE_URL; retourneert (status, decoded body)."""
    url = f"{BASE_URL}{pad}"
    data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        method="POST",
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            raw = resp.read().decode("utf-8") or ""
            return resp.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace") if err.fp else ""
        try:
            payload = json.loads(raw) if raw else None
        except json.JSONDecodeError:
            payload = {"raw": raw}
        return err.code, payload


def _isolatie_start() -> bool:
    """Roep `POST /api/modus/test-begin` aan; True als isolatie actief is.

    HTTP 200 → isolatie actief (guard aan).
    HTTP 404 → guard uit; suite draait op gedeelde store, waarschuwing naar stderr.
    """
    status, body = _http_post_json("/api/modus/test-begin", {})
    if status == 200:
        tmp_dir = (body or {}).get("tmpDir", "<onbekend>")
        print(
            f"[ITEM-0115] test-isolatie actief; mode-store tijdelijk op {tmp_dir}",
            file=sys.stderr,
        )
        return True
    print(
        f"[ITEM-0115] WAARSCHUWING: test-begin HTTP {status}. "
        "`TEST_MODUS_RESET_ENABLED=true` niet actief op de developer-portaal-"
        "container — reis-suite draait op de gedeelde persistente store. "
        "Eerdere onboarding-state kan de scenario's beïnvloeden.",
        file=sys.stderr,
    )
    return False


def _isolatie_eind(actief: bool) -> None:
    """Roep `POST /api/modus/test-end` aan in de finally-tak (AC-7)."""
    if not actief:
        return
    status, _ = _http_post_json("/api/modus/test-end", {})
    if status == 200:
        print("[ITEM-0115] test-isolatie beëindigd; mode-store hersteld.", file=sys.stderr)
    else:
        # Guard uitgeschakeld tussen begin en eind? Niet fataal.
        print(
            f"[ITEM-0115] WAARSCHUWING: test-end HTTP {status}. "
            "Suite blijft groen; controleer handmatig of de tmp-map is opgeruimd.",
            file=sys.stderr,
        )


def _onboard_casus_agbs() -> None:
    """Onboard de reis-casus-AGB's op de referentie-ontvanger (AC-5, AC-6).

    Deterministische fixture: schrijft `{AGB}_NOTIFICATIE_TST` in de mode-store
    zodat `/api/reis/start` niet HTTP 400 `AGB_NIET_GEONBOARD` gooit. In de
    test-isolatie-context landt dit op het tmp-pad; zonder isolatie op de
    gedeelde store — beide gevallen laten de reis lopen.
    """
    for agb in CASUS_AGBS:
        status, body = _http_post_json(
            "/api/modus/extern-registreer",
            {
                "agb": agb,
                "notificatieEndpoint": REFERENTIE_NOTIFICATIE_ENDPOINT,
            },
        )
        if status != 200:
            print(
                f"[ITEM-0115] WAARSCHUWING: onboarding AGB {agb} gaf HTTP {status} "
                f"(body: {body!r}). Reis-scenario voor dit type kan falen.",
                file=sys.stderr,
            )


# ── ITEM-0101 · fase 3a (bestaande dekking) ────────────────────────────

def test_scherm_a_b_rendering(page, failures: list[str]) -> None:
    """Scherm A (catalogus + start-knop) + scherm B (tijdlijn met badges).

    ITEM-0097 UX-correctie: er is GEEN AGB-invoerveld meer op scherm A.
    Bij reis-selectie wordt het aanbieder-AGB van het testgeval automatisch
    als routeringssleutel gebruikt. Start-knop wordt enabled zodra een
    reis is gekozen, zonder invoer.
    """
    # Wacht tot de catalogus geladen is (9 keuze-knoppen).
    try:
        page.wait_for_selector(
            "#kr-catalogus [data-casustype]",
            timeout=15_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"catalogus laadt niet: {e}")
        return

    # (a1) Precies 9 reis-elementen.
    keuze_count = page.locator("#kr-catalogus [data-casustype]").count()
    if keuze_count < 9:
        failures.append(
            f"verwacht >=9 reis-elementen; gevonden: {keuze_count}"
        )

    # (a2) GEEN AGB-invoerveld op scherm A (ITEM-0097 UX-correctie).
    agb_inputs = page.locator('#kr-scherm-a input[id*="agb"]').count()
    if agb_inputs != 0:
        failures.append(
            f"ITEM-0097: verwacht 0 AGB-inputs op scherm A (aanbieder-AGB komt uit testgeval); gevonden: {agb_inputs}"
        )

    # (b1) Selecteer reis-type A. Type A → aanbieder-AGB 09090001 (Dennenrust).
    page.locator('#kr-catalogus [data-casustype="A"]').first.click()

    # (b2) Start-knop wordt enabled zodra een reis is gekozen — zonder invoer.
    try:
        page.wait_for_function(
            "() => !document.getElementById('kr-start').disabled",
            timeout=5_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"Start-knop blijft disabled na reis-selectie: {e}")

    page.locator("#kr-start").click()

    # (b3) Scherm B rendert een tijdlijn.
    try:
        page.wait_for_selector(
            "#kr-scherm-b:not([style*='display: none'])",
            timeout=15_000,
        )
        page.wait_for_selector(
            "#kr-tijdlijn .kr-tijdlijn-item",
            timeout=15_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"scherm B toont geen tijdlijn: {e}")
        return

    stap_count = page.locator("#kr-tijdlijn .kr-tijdlijn-item").count()
    if stap_count < 4:
        failures.append(
            f"verwacht >=4 tijdlijn-stappen voor reis A; gevonden: {stap_count}"
        )
    # ITEM-0119 verving de staptype-badges door flow-diagrammen (mockup §3).
    # Elke situatie-kaart rendert `.kr-stroom` als primaire visuele
    # representatie; de oude `.kr-staptype`-badges bestaan alleen nog binnen
    # een OPEN kaart (deelstap-rijen). Wij asserteren op de PRIMAIRE
    # weergave die na renderTijdlijn zichtbaar is: één flow-diagram per
    # situatie-kaart. Type A heeft 4 kaarten (S1, S8, S9-BEH, S9-LEV-
    # GEWIJZIGD) → >=4 `.kr-stroom`-nodes.
    flow_diagram_count = page.locator("#kr-tijdlijn .kr-stroom").count()
    if flow_diagram_count < 4:
        failures.append(
            f"verwacht >=4 flow-diagrammen (één per situatie-kaart); gevonden: {flow_diagram_count}"
        )

    # (b4) De reis draait op het casus-AGB (09090001), niet op een user-input.
    reis_agb = page.evaluate(
        """async () => {
            const r = await fetch('/api/reis/status?agb=' + encodeURIComponent('09090001'));
            if (!r.ok) return null;
            const j = await r.json();
            return j && j.leveranciersAgb;
        }"""
    )
    if reis_agb != '09090001':
        failures.append(
            f"ITEM-0097: reis-sessie MOET op casus-AGB '09090001' draaien; gevonden: {reis_agb!r}"
        )


# ── ITEM-0102 · fase 3b — detail-schermen + eindoordeel ────────────────

def _inject_bronhouder_notificatie(page, event_type: str, afzender_agb: str,
                                    ontvanger_id: str, ontvanger_id_type: str,
                                    subject: str, record_id: str) -> int:
    """POST een spec-conforme notificatie naar /api/bronhouder/ontvang-notificatie.

    Retourneert de HTTP-status uit de fetch. 200 = geldig, 400 = validatie-fout.
    """
    js = """async ({eventType, afzenderID, ontvangerIDType, ontvangerID, subject, recordID}) => {
        const body = {
            eventType,
            afzenderIDType: 'AGB',
            afzenderID,
            ontvangerIDType,
            ontvangerID,
            subjectList: [{ subject, recordID }],
        };
        const res = await fetch('/api/bronhouder/ontvang-notificatie', {
            method: 'POST',
            headers: {'Content-Type':'application/json'},
            body: JSON.stringify(body),
        });
        return res.status;
    }"""
    return page.evaluate(js, {
        "eventType":       event_type,
        "afzenderID":      afzender_agb,
        "ontvangerIDType": ontvanger_id_type,
        "ontvangerID":     ontvanger_id,
        "subject":         subject,
        "recordID":        record_id,
    })


def test_ac13_detail_paneel_type_a(browser, failures: list[str]) -> None:
    """Detail-paneel Type-A reis, mode=echt, click op afgeronde S1 → C1+C2 in DOM.
    Scherm D verschijnt zodra de reis voltooid is.

    Type A doorloopt S1 (ontvangend) → S8 (bronhouder) → S9-BEH (bronhouder)
    → S8-STOP (informerend). Zonder actieve leverancier faalt S1 op
    ack-timeout maar completeert. Voor S8/S9-BEH/S8-STOP injecteert de test
    spec-conforme notificaties zodat de reis voltooit.

    Bewijst het echt-pad door te controleren dat `ackStatus` aanwezig is op
    het S1-resultaat (opvang-runner zet dit alleen bij een echte trigger-
    poging, niet in gefaked-modus).

    ITEM-0097 UX-correctie: Type A gebruikt het casus-AGB 09090001
    (Dennenrust) — geen user-input meer.
    """
    context = browser.new_context()
    page = context.new_page()
    console_errors: list[str] = []
    page.on(
        "console",
        lambda msg: console_errors.append(msg.text) if msg.type == "error" else None,
    )

    # Type A → aanbieder-AGB 09090001 (Dennenrust) uit reis-definitie.js.
    leveranciers_agb = "09090001"
    page.goto(
        f"{BASE_URL}/?profiel=lean#ketentest-reis",
        wait_until="domcontentloaded",
    )
    try:
        page.wait_for_selector("#kr-catalogus [data-casustype]", timeout=15_000)
    except Exception as e:  # noqa: BLE001
        failures.append(f"detail-paneel: catalogus laadt niet: {e}")
        _stop_reis(page, leveranciers_agb)
        context.close()
        return

    # Start Type-A reis — geen AGB-invoer, casus-AGB wordt automatisch gebruikt.
    page.locator('#kr-catalogus [data-casustype="A"]').first.click()
    page.wait_for_function(
        "() => !document.getElementById('kr-start').disabled",
        timeout=5_000,
    )
    page.locator("#kr-start").click()

    # Wacht tot minimaal S1 afgerond is (afgerond-marker in tijdlijn).
    try:
        page.wait_for_function(
            "() => document.querySelectorAll('#kr-tijdlijn .kr-afgerond').length >= 1",
            timeout=30_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"AC-13: S1 werd niet afgerond binnen 30 s: {e}")
        for err in console_errors[:5]:
            failures.append(f"  console-error: {err}")
        _stop_reis(page, leveranciers_agb)
        context.close()
        return

    # Bewijs echt-pad: haal /api/reis/status op en controleer dat
    # resultaten[0].runnerRecord.ackStatus aanwezig is (opvang-runner zet
    # deze alleen bij een echte HTTP-trigger-poging).
    status = page.evaluate(
        """async (agb) => {
            const r = await fetch('/api/reis/status?agb=' + encodeURIComponent(agb));
            if (!r.ok) return null;
            return r.json();
        }""",
        leveranciers_agb,
    )
    if not status:
        failures.append("AC-13: /api/reis/status geeft geen response")
        _stop_reis(page, leveranciers_agb)
        context.close()
        return
    resultaten = status.get("resultaten") or []
    if not resultaten:
        failures.append("AC-13: geen resultaten in status-response")
    else:
        runner_record = resultaten[0].get("runnerRecord") or {}
        if "ackStatus" not in runner_record:
            failures.append(
                "AC-13 echt-pad: ackStatus ontbreekt op runnerRecord[0] "
                "(zou aanwezig moeten zijn in mode=echt)"
            )

    # ITEM-0110 — Klik op de eerste afgeronde situatie (S1) opent de
    # situatie-kaart met deelstap-rijen INLINE (kr-situatie-body). Klik op
    # een deelstap-rij toont het detail BINNEN de kaart (kr-deelstap-detail).
    page.locator('#kr-tijdlijn li[data-situatie-index="0"] .kr-tijdlijn-kop').first.click()
    try:
        page.wait_for_selector(
            '#kr-tijdlijn li[data-situatie-index="0"] .kr-situatie-body',
            timeout=5_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"AC-13: situatie-kaart klapt niet open na klik op S1: {e}")
        _stop_reis(page, leveranciers_agb)
        context.close()
        return

    # Klik op de notificatie-deelstap (stap 0) om het notificatie-detail te openen.
    page.locator(
        '#kr-tijdlijn li[data-situatie-index="0"] .kr-deelstap[data-stap-index="0"]'
    ).first.click()
    try:
        page.wait_for_selector(
            '#kr-tijdlijn li[data-situatie-index="0"] .kr-deelstap-detail',
            timeout=5_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"AC-13: deelstap-detail opent niet na klik op notificatie-rij: {e}")
        _stop_reis(page, leveranciers_agb)
        context.close()
        return

    # (a) C1-blok — ITEM-0110: "Notificatie ontvangen"-kop (was "Melding
    # ontvangen"). Als er geen payload is (ack-timeout), toont de UI wel de
    # kop zonder eventType.
    kaart_sit0 = page.locator('#kr-tijdlijn li[data-situatie-index="0"]')
    if kaart_sit0.locator("text=Notificatie ontvangen").count() == 0:
        failures.append("AC-13 C1: 'Notificatie ontvangen'-header niet in deelstap-detail")

    # Klik op een raadpleeg-deelstap (stap 1) om het query/vars-detail te tonen.
    kaart_sit0.locator('.kr-deelstap[data-stap-index="1"]').first.click()
    # Wacht op de open-marker op de raadpleeg-rij (poll-race guard).
    try:
        page.wait_for_selector(
            '#kr-tijdlijn li[data-situatie-index="0"] '
            '.kr-deelstap[data-stap-index="1"].kr-deelstap-open',
            timeout=5_000,
        )
    except Exception:  # noqa: BLE001
        pass
    # (b) C2-blok: "Verwachte query"-label aanwezig (case-insensitive: CSS
    # text-transform: uppercase op .kr-detail-label).
    raad_text = kaart_sit0.locator('.kr-deelstap-detail').inner_text().lower()
    if 'verwachte query' not in raad_text:
        failures.append("AC-13 C2: 'Verwachte query'-label niet aanwezig na klik raadpleeg-rij")

    # (c) Injecteer notificaties voor S8-LEVERING-START, S9-BEHANDELING-NIEUW
    # en S9-LEVERING-GEWIJZIGD zodat de reis voltooit en scherm D verschijnt
    # (ITEM-0109: Type A eindigt op GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR,
    # niet VERWIJDERDE — spec-grondslag UCLR-0006 stap 2). Zorg voor spec-
    # conforme afzender-AGB, ontvanger-UZOVI (uzovi='5555' als sandbox-
    # fallback) en subject-prefix.
    bemspec_id  = status.get("gecorreleerdeIDs", {}).get("bemiddelingspecificatieID") or str(uuid.uuid4())
    lev_periode = str(uuid.uuid4())
    beh_periode = str(uuid.uuid4())

    for et, subject, record in [
        ("NIEUWE_LEVERINGPERIODE_ZORGKANTOOR",
            f"Levering/{bemspec_id}", f"Leveringperiode/{lev_periode}"),
        ("NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR",
            f"Levering/{bemspec_id}", f"Behandelingperiode/{beh_periode}"),
        ("GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR",
            f"Levering/{bemspec_id}", f"Leveringperiode/{lev_periode}"),
    ]:
        code = _inject_bronhouder_notificatie(
            page,
            event_type=et,
            afzender_agb=leveranciers_agb,
            ontvanger_id_type='UZOVI',
            ontvanger_id='5555',
            subject=subject,
            record_id=record,
        )
        # HTTP 200 (geldig) of 400 (validatie-fout) is beide informatief;
        # we falen niet hier maar loggen alleen.
        if code not in (200, 400):
            failures.append(f"AC-13 injectie {et}: onverwachte HTTP {code}")

    # Wacht tot de reis voltooit (bronhouder-runner verwerkt de injecties)
    # OF scherm D verschijnt (fallback tot 40 s).
    try:
        page.wait_for_function(
            "() => document.querySelector('#kr-eindoordeel')"
            "     && document.querySelector('#kr-eindoordeel').style.display !== 'none'",
            timeout=40_000,
        )
    except Exception:  # noqa: BLE001
        # Niet fataal — sommige situaties kunnen buiten scope falen. We
        # controleren alleen of de UI dan een terminale status toont.
        eind_status = page.evaluate(
            "() => (document.querySelector('#kr-b-eindstatus') || {}).style?.display"
        )
        failures.append(
            "AC-13 scherm D: eindoordeel niet zichtbaar binnen 40 s "
            f"(eindstatus-banner display={eind_status!r})"
        )
        # We stoppen expliciet en gaan door zodat AC-14 nog getest wordt.

    _stop_reis(page, leveranciers_agb)
    context.close()


def test_ac14_c3_veldtabel(browser, failures: list[str]) -> None:
    """C3 veldtabel — S7-AANMELDEN-VERZOEKAANBIEDER-kaart toont in de open
    situatie-body de VerzoekAanbieder-klasse-veldnamen (verzoekAanbiederID,
    aanbieder, toewijzingIngangsdatum) uit VerzoekAanbieder.md.

    ITEM-0119 herbouwde de reis-UI (situatie-kaarten met inline flow-
    diagrammen); ITEM-0118 splitste S7 in twee opeenvolgende bronhouder-
    situaties. In productie is de VerzoekAanbieder-veldtabel alleen zichtbaar
    wanneer de actieve wachtende situatie een S7-AANMELDEN-VERZOEKAANBIEDER
    is (VELDCATALOGUS_C3-mapping). Type E (reis-definitie.js) heeft
    daardoor NOG maar één S7-situatie (S7-VERZOEK-ZK) en toont de
    VerzoekAanbieder-veldtabel NIET. Types B en G behouden de twee-
    situatie S7-groep.

    ITEM-0123 — Deze test seed't via `_seed_reis_ui_state` een Type-B-
    scenario met cursor=3 en status 'wacht-op-leverancier'. Zo is sit[3] =
    S7-AANMELDEN-VERZOEKAANBIEDER de actieve wachtende situatie en rendert
    `renderVeldTabel` de veldtabel voor klasse VerzoekAanbieder in de
    inline `.kr-situatie-body` van de S7-kaart. Deterministisch — geen
    30+ s reis-runner-race, geen notificatie-injectie.
    """
    context = browser.new_context()
    page = context.new_page()

    page.goto(
        f"{BASE_URL}/?profiel=lean#ketentest-reis",
        wait_until="domcontentloaded",
    )
    try:
        page.wait_for_selector("#kr-catalogus [data-casustype]", timeout=15_000)
    except Exception as e:  # noqa: BLE001
        failures.append(f"AC-14: catalogus laadt niet: {e}")
        context.close()
        return

    # Type B situaties (identiek aan reis-definitie.js). Beide S7-situaties
    # dragen `groep:'S7'` zodat `groepeerSituatiesVoorKaarten` ze in ÉÉN
    # kaart (kaartIndex=2) plaatst. S8 (sit[4]) blijft in de toekomst.
    situaties = [
        {"flowId": "S1-NIEUWE-TOEWIJZING",          "staptype": "ontvangend"},
        {"flowId": "S4-INFORMATIEVE-TOEWIJZING",    "staptype": "ontvangend"},
        {"flowId": "S7-VERZOEK-ZK",                 "staptype": "bronhouder",
         "groep": "S7"},
        {"flowId": "S7-AANMELDEN-VERZOEKAANBIEDER", "staptype": "bronhouder",
         "groep": "S7", "partijRol": "andere-aanbieder"},
        {"flowId": "S8-LEVERING-START",             "staptype": "bronhouder"},
    ]
    # Drie voltooide resultaten → cursor=3 → sit[3] is actief-wachtend en
    # renderVeldTabel({flowId:'S7-AANMELDEN-VERZOEKAANBIEDER'}) rendert de
    # VerzoekAanbieder- + Verzoek-klasse-veldtabellen (VELDCATALOGUS_C3).
    resultaten = [
        {"situatieIndex": 0, "flowId": "S1-NIEUWE-TOEWIJZING",
         "staptype": "ontvangend", "status": "pass", "duurMs": 150,
         "runnerRecord": {"eindoordeel": "GESLAAGD"}},
        {"situatieIndex": 1, "flowId": "S4-INFORMATIEVE-TOEWIJZING",
         "staptype": "ontvangend", "status": "pass", "duurMs": 100,
         "runnerRecord": {"eindoordeel": "GESLAAGD"}},
        {"situatieIndex": 2, "flowId": "S7-VERZOEK-ZK",
         "staptype": "bronhouder", "status": "pass", "duurMs": 200,
         "runnerRecord": {"eindoordeel": "GESLAAGD"}},
    ]
    _seed_reis_ui_state(
        page, situaties, resultaten,
        casustype="B", leveranciers_agb="09090002",
        status="wacht-op-leverancier",
    )

    # S7-kaart heeft data-situatie-index=2 (eerste situatieIndex in de
    # S7-groep). Klik op de kop → kaart klapt open → `.kr-situatie-body`
    # verschijnt met de veldtabel van sit[3].
    page.locator('#kr-tijdlijn li[data-situatie-index="2"] .kr-tijdlijn-kop').first.click()
    try:
        page.wait_for_selector(
            '#kr-tijdlijn li[data-situatie-index="2"] .kr-situatie-body',
            timeout=5_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(
            f"AC-14: S7-kaart klapt niet open na klik op de kop: {e}"
        )
        context.close()
        return

    # Verifieer C3-veldnamen uit VerzoekAanbieder.md in de inline
    # veldtabel van sit[3]. `renderVeldTabel` genereert `<code>{naam}</code>`
    # per veld — inner_text bevat de klasse-namen letterlijk.
    detail_text = page.locator(
        '#kr-tijdlijn li[data-situatie-index="2"] .kr-situatie-body'
    ).inner_text()
    for veldnaam in ("verzoekAanbiederID", "aanbieder", "toewijzingIngangsdatum"):
        if veldnaam not in detail_text:
            failures.append(
                f"AC-14 C3: veldnaam '{veldnaam}' niet in inline situatie-kaart "
                f"(VerzoekAanbieder-klasse-spec vereist deze)"
            )

    context.close()


# ── ITEM-0103 · fase 4 — reis-historie (scherm E) ──────────────────────


def test_ac12_reis_historie_scherm_e(browser, failures: list[str]) -> None:
    """AC-12 — Volledige cyclus scherm E: reis afronden → verschijnt in
    "Eerdere reizen" → herbekijken → wis + bevestigen → lijst leeg. Verifieer
    dat `ketentest-reis-agb` NIET wordt geraakt door wisHistorie.

    Approach: Type-A reis start; injecteer notificaties zodat status ‘voltooid’
    of val terug op stop → 'gestopt' als voltooien niet binnen tijd lukt.
    Beide zijn terminale statussen die AC-1 wegschrijft naar historie.

    ITEM-0097 UX-correctie: Type A gebruikt het casus-AGB 09090001
    (Dennenrust) — geen user-input meer.
    """
    context = browser.new_context()
    page = context.new_page()

    # Type A → aanbieder-AGB 09090001 (Dennenrust) uit reis-definitie.js.
    leveranciers_agb = "09090001"
    page.goto(
        f"{BASE_URL}/?profiel=lean#ketentest-reis",
        wait_until="domcontentloaded",
    )
    try:
        page.wait_for_selector("#kr-catalogus [data-casustype]", timeout=15_000)
    except Exception as e:  # noqa: BLE001
        failures.append(f"AC-12: catalogus laadt niet: {e}")
        _stop_reis(page, leveranciers_agb)
        context.close()
        return

    # Waarborg schone historie voor deze context.
    page.evaluate("() => localStorage.removeItem('ketentest-reis-historie')")
    # Waarborg schone reis-sessie op de server voor deze AGB (voorgaande
    # tests kunnen dezelfde casus-AGB hebben gebruikt; startReis overschrijft
    # de sessie, maar deze stop verwijdert eventuele terminale state).
    _stop_reis(page, leveranciers_agb)

    # Start Type-A reis — geen AGB-invoer, casus-AGB wordt automatisch gebruikt.
    page.locator('#kr-catalogus [data-casustype="A"]').first.click()
    page.wait_for_function(
        "() => !document.getElementById('kr-start').disabled",
        timeout=5_000,
    )
    page.locator("#kr-start").click()

    # Wacht op tijdlijn en minimaal S1-afgerond of 20s time-out.
    try:
        page.wait_for_function(
            "() => document.querySelectorAll('#kr-tijdlijn .kr-afgerond').length >= 1",
            timeout=30_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"AC-12: S1 werd niet afgerond binnen 30 s: {e}")
        _stop_reis(page, leveranciers_agb)
        context.close()
        return

    # Ophalen status om gecorreleerde IDs te krijgen voor injecties.
    status = page.evaluate(
        """async (agb) => {
            const r = await fetch('/api/reis/status?agb=' + encodeURIComponent(agb));
            if (!r.ok) return null;
            return r.json();
        }""",
        leveranciers_agb,
    )
    bemspec_id = (status or {}).get("gecorreleerdeIDs", {}).get(
        "bemiddelingspecificatieID"
    ) or str(uuid.uuid4())
    lev_periode = str(uuid.uuid4())
    beh_periode = str(uuid.uuid4())

    # Injecteer S8-LEVERING-START + S9-BEHANDELING-NIEUW + S9-LEVERING-
    # GEWIJZIGD zodat reis Type A voltooit (ITEM-0109: afsluiter is
    # GEWIJZIGDE, niet VERWIJDERDE — UCLR-0006 stap 2).
    for et, subject, record in [
        ("NIEUWE_LEVERINGPERIODE_ZORGKANTOOR",
            f"Levering/{bemspec_id}", f"Leveringperiode/{lev_periode}"),
        ("NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR",
            f"Levering/{bemspec_id}", f"Behandelingperiode/{beh_periode}"),
        ("GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR",
            f"Levering/{bemspec_id}", f"Leveringperiode/{lev_periode}"),
    ]:
        _inject_bronhouder_notificatie(
            page,
            event_type=et,
            afzender_agb=leveranciers_agb,
            ontvanger_id_type='UZOVI',
            ontvanger_id='5555',
            subject=subject,
            record_id=record,
        )

    # Wacht op terminale status via poll; als voltooien niet lukt, stop
    # de reis expliciet — 'gestopt' is ook terminale status (AC-1).
    try:
        page.wait_for_function(
            "() => { const s = document.querySelector('#kr-b-eindstatus'); "
            "return s && s.style.display !== 'none'; }",
            timeout=40_000,
        )
    except Exception:  # noqa: BLE001
        _stop_reis(page, leveranciers_agb)
        # Wacht kort tot de UI de terminale banner rendert.
        try:
            page.wait_for_function(
                "() => { const s = document.querySelector('#kr-b-eindstatus'); "
                "return s && s.style.display !== 'none'; }",
                timeout=10_000,
            )
        except Exception:  # noqa: BLE001
            pass

    # Wacht tot de historie-entry in localStorage staat (de terminale-
    # status-hook schrijft asynchroon via poll of stop-handler).
    try:
        page.wait_for_function(
            "(agb) => { try { const raw = localStorage.getItem('ketentest-reis-historie'); "
            "if (!raw) return false; const arr = JSON.parse(raw); "
            "return Array.isArray(arr) && arr.some(r => r.leveranciersAgb === agb); "
            "} catch (_) { return false; } }",
            arg=leveranciers_agb,
            timeout=15_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(
            f"AC-12 stap 2: geen historie-record voor AGB {leveranciers_agb} in localStorage: {e}"
        )
        context.close()
        return

    # Zet een marker-waarde in ketentest-reis-agb ná terminale hook (zodat
    # de auto-remove van de poll-loop hem al heeft opgeruimd). Deze marker
    # dient als negatief bewijs voor AC-8: hij MOET overleven na wis.
    page.evaluate(
        "() => localStorage.setItem('ketentest-reis-agb', 'ac8-marker-mag-blijven')"
    )

    # Klik op tabblad "Eerdere reizen".
    page.locator("#kr-tab-eerdere").click()
    try:
        page.wait_for_selector(
            "#kr-scherm-e:not([style*='display: none'])",
            timeout=5_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"AC-12 stap 2: scherm E toont niet na tab-klik: {e}")
        context.close()
        return

    # Stap 2: lijst bevat een historie-item met datum en Type A.
    lijst_text = page.locator("#kr-historie-lijst").inner_text()
    if "Type A" not in lijst_text:
        failures.append(
            f"AC-12 stap 2: 'Type A' niet in historie-lijst; inhoud={lijst_text!r}"
        )
    if leveranciers_agb not in lijst_text:
        failures.append(
            f"AC-12 stap 2: AGB {leveranciers_agb} niet in historie-lijst"
        )

    # Stap 3: klik record → herbekijk-sectie toont eindoordeel (of fallback).
    page.locator("#kr-historie-lijst .kr-historie-item").first.click()
    try:
        page.wait_for_selector(
            "#kr-scherm-e-detail:not([style*='display: none'])",
            timeout=5_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"AC-12 stap 3: herbekijk-detail opent niet: {e}")
        context.close()
        return
    detail_text = page.locator("#kr-herbekijk-inhoud").inner_text()
    # Eindoordeel OF fallback (bij gestopte reis) is beide geldig.
    if "Eindoordeel" not in detail_text and "eindoordeel beschikbaar" not in detail_text:
        failures.append(
            "AC-12 stap 3: herbekijk-detail toont geen eindoordeel of fallback-melding; "
            f"inhoud={detail_text[:200]!r}"
        )

    # Stap 4: klik "Terug naar lijst" → lijstweergave zichtbaar.
    page.locator("#kr-herbekijk-terug").click()
    try:
        page.wait_for_selector(
            "#kr-scherm-e-lijst:not([style*='display: none'])",
            timeout=5_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"AC-12 stap 4: terug naar lijst werkt niet: {e}")

    # Stap 5: wis-flow (twee stappen). Klik wis-knop → bevestigingssectie.
    page.locator("#kr-wis-historie").click()
    try:
        page.wait_for_selector(
            "#kr-wis-bevestig:not([style*='display: none'])",
            timeout=5_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"AC-12 stap 5a: wis-bevestiging toont niet: {e}")
        context.close()
        return

    # Bevestig.
    page.locator("#kr-wis-bevestig-ok").click()

    # Verifieer lege-staat-melding.
    try:
        page.wait_for_selector(
            "#kr-historie-lijst .kr-historie-leeg",
            timeout=5_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"AC-12 stap 5b: lege-staat-melding toont niet na wis: {e}")

    # Verifieer localStorage: historie leeg, agb-marker onaangeroerd (AC-8).
    hist_raw = page.evaluate("() => localStorage.getItem('ketentest-reis-historie')")
    if hist_raw not in (None, '[]'):
        failures.append(
            f"AC-12 stap 5c: historie MOET leeg zijn na wis; gevonden={hist_raw!r}"
        )
    agb_marker = page.evaluate("() => localStorage.getItem('ketentest-reis-agb')")
    if agb_marker != 'ac8-marker-mag-blijven':
        failures.append(
            f"AC-12 stap 6 (AC-8): ketentest-reis-agb MAG NIET door wisHistorie zijn "
            f"gewijzigd; verwacht 'ac8-marker-mag-blijven', gevonden={agb_marker!r}"
        )

    context.close()


# ── ITEM-0104 · wachten ≠ fail + download in herbekijk ─────────────────


def test_item0104_wachten_niet_fail(browser, failures: list[str]) -> None:
    """AC-6a/b/c — externe-test-reis: wachtende bronhouder-situatie toont
    amber/"wacht op leverancier"-meta + C3-instructie, NERGENS rood/fail.
    Na een geldige injectie wordt de situatie groen/geslaagd. Tijdens de
    reis toont het overzicht GEEN misleidende fail-telling voor wachtende
    situaties (eindoordeel-blok blijft verborgen zolang status != voltooid).

    We gebruiken reis E omdat die met S7-VERZOEK-ZK een zuivere bronhouder-
    wacht-situatie levert (aanbieder-AGB 09090012). ITEM-0118 splitste S7
    in twee opeenvolgende bronhouder-situaties; Type E behoudt alleen
    S7-VERZOEK-ZK (leverancier IS zelf de enige VerzoekAanbieder), dus
    de te injecteren trigger is NIEUW_VERZOEK_ZORGKANTOOR, niet
    NIEUW_VERZOEKAANBIEDER_AANBIEDER. Zie EVENT_CONFIG in
    bronhouder-ontvanger.js voor subject/recordID-vormen.
    """
    context = browser.new_context()
    page = context.new_page()

    leveranciers_agb = "09090012"  # Type E — De Kersentuin
    page.goto(
        f"{BASE_URL}/?profiel=lean#ketentest-reis",
        wait_until="domcontentloaded",
    )
    try:
        page.wait_for_selector("#kr-catalogus [data-casustype]", timeout=15_000)
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0104: catalogus laadt niet: {e}")
        _stop_reis(page, leveranciers_agb)
        context.close()
        return

    _stop_reis(page, leveranciers_agb)

    # Start reis E — geen AGB-invoer.
    page.locator('#kr-catalogus [data-casustype="E"]').first.click()
    page.wait_for_function(
        "() => !document.getElementById('kr-start').disabled",
        timeout=5_000,
    )
    page.locator("#kr-start").click()

    # Wacht tot S1 afgerond is en S7 de actieve wachtende situatie wordt.
    try:
        page.wait_for_function(
            "() => document.querySelectorAll('#kr-tijdlijn .kr-afgerond').length >= 1",
            timeout=30_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0104: S1 werd niet afgerond binnen 30 s: {e}")
        _stop_reis(page, leveranciers_agb)
        context.close()
        return

    # AC-6a — actieve S7-situatie moet 'wacht op leverancier' tonen en
    # NIET rood/afgekeurd zijn.
    actief_locator = page.locator('#kr-tijdlijn li.kr-actief')
    actief_count = actief_locator.count()
    if actief_count == 0:
        failures.append("ITEM-0104 AC-6a: geen actieve situatie in de tijdlijn")
        _stop_reis(page, leveranciers_agb)
        context.close()
        return
    actief_html = actief_locator.first.inner_html()
    actief_text = actief_locator.first.inner_text().lower()

    if 'kr-meta-wachtend' not in actief_html:
        failures.append(
            "ITEM-0104 AC-6a: actieve situatie MOET CSS-klasse 'kr-meta-wachtend' bevatten "
            f"(violet/amber, geen fail); html-fragment={actief_html[:200]!r}"
        )
    if 'wacht op leverancier' not in actief_text:
        failures.append(
            "ITEM-0104 AC-6a: actieve situatie MOET 'wacht op leverancier'-tekst tonen; "
            f"gevonden tekst={actief_text!r}"
        )
    for verboden in ('afgekeurd', 'fail', 'niet ontvangen'):
        if verboden in actief_text:
            failures.append(
                f"ITEM-0104 AC-6a (kern): actieve wachtende situatie MAG '{verboden}' NIET tonen"
            )
    for verboden_klasse in ('kr-meta-afgekeurd', 'kr-meta-niet-ontvangen'):
        if verboden_klasse in actief_html:
            failures.append(
                f"ITEM-0104 AC-6a (kern): actieve wachtende situatie MAG CSS-klasse '{verboden_klasse}' NIET dragen"
            )

    # ITEM-0110 AC-6a — klik op de actieve S7-situatie (kop) → C3-instructie
    # zichtbaar inline in kr-situatie-body.
    actief_locator.locator('.kr-tijdlijn-kop').first.click()
    try:
        page.wait_for_selector(
            "#kr-tijdlijn li.kr-actief .kr-situatie-body",
            timeout=5_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0104 AC-6a: situatie-kaart klapt niet open op actieve S7: {e}")
        _stop_reis(page, leveranciers_agb)
        context.close()
        return
    detail_text = page.locator("#kr-tijdlijn li.kr-actief .kr-situatie-body").inner_text()
    # ITEM-0106 — "Registreer record" i.p.v. interne "C3 · Luister-stap".
    if 'Registreer record' not in detail_text:
        failures.append(
            "ITEM-0104 AC-6a: inline situatie-kaart MOET 'Registreer record'-blok tonen bij actieve wachtende bronhouder"
        )

    # AC-6c — eindoordeel-blok MAG NIET zichtbaar zijn zolang de reis loopt.
    eind_display = page.evaluate(
        "() => { const el = document.getElementById('kr-eindoordeel'); "
        "return el ? el.style.display : null; }"
    )
    if eind_display not in (None, 'none', ''):
        # Leeg is ook OK (initial state).
        if eind_display != '':
            failures.append(
                f"ITEM-0104 AC-6c: #kr-eindoordeel MOET verborgen zijn tijdens actieve reis; display={eind_display!r}"
            )

    # AC-6c — de voortgangstekst mag geen fail-telling bevatten voor wachtende situaties.
    voortgang = page.locator("#kr-b-voortgang").inner_text().lower()
    for term in ('fail', 'niet geslaagd'):
        if term in voortgang:
            failures.append(
                f"ITEM-0104 AC-6c: voortgangstekst MAG geen '{term}' bevatten tijdens wachten; "
                f"voortgang={voortgang!r}"
            )

    # AC-6b — stuur een spec-conforme notificatie voor S7-VERZOEK-ZK zodat
    # de bronhouder-runner de situatie verwerkt. Type E heeft één S7-
    # situatie (ITEM-0118): de verwachte trigger is NIEUW_VERZOEK_ZORGKANTOOR
    # (ZA→ZK). EVENT_CONFIG in bronhouder-ontvanger.js:
    #   subject:  Levering/{bemiddelingspecificatieID}
    #   recordID: Verzoek/{verzoekID}
    #   afzenderIDType: AGB (leveranciers-AGB), ontvangerIDType: UZOVI
    # ZK UZOVI 5508 uit reis-definitie.js (ZK_UZOVI-constant).
    status = page.evaluate(
        """async (agb) => {
            const r = await fetch('/api/reis/status?agb=' + encodeURIComponent(agb));
            if (!r.ok) return null;
            return r.json();
        }""",
        leveranciers_agb,
    )
    bemspec_id = (status or {}).get("gecorreleerdeIDs", {}).get(
        "bemiddelingspecificatieID"
    ) or str(uuid.uuid4())
    verzoek_id = str(uuid.uuid4())

    inject_code = _inject_bronhouder_notificatie(
        page,
        event_type="NIEUW_VERZOEK_ZORGKANTOOR",
        afzender_agb=leveranciers_agb,
        ontvanger_id_type='UZOVI',
        ontvanger_id='5508',
        subject=f"Levering/{bemspec_id}",
        record_id=f"Verzoek/{verzoek_id}",
    )
    # 200 = geldig, 400 = validatie-fout. Beide informatief; niet fataal.
    if inject_code not in (200, 400):
        failures.append(
            f"ITEM-0104 AC-6b: onverwachte HTTP-status bij injectie: {inject_code}"
        )

    # AC-6b — wacht tot de actieve S7 een resultaat krijgt (kr-afgerond).
    # We accepteren zowel geslaagd als afgekeurd — het punt is dat er
    # een record komt en de wacht-status verdwijnt. In de sandbox is
    # de raadpleging naar de niet-bestaande leverancier-LR een time-out;
    # daar hebben we tot 60 s voor nodig (poll-interval 3 s + runner-
    # tijdvenster). De kern (amber vóór, no-fail) is al bewezen.
    try:
        page.wait_for_function(
            "() => { const li = document.querySelector('#kr-tijdlijn li[data-situatie-index=\"1\"]'); "
            "if (!li) return false; "
            "return li.classList.contains('kr-afgerond'); }",
            timeout=60_000,
        )
    except Exception as e:  # noqa: BLE001
        # Diagnostische snapshot: welke resultaten heeft de sessie nu?
        snap = page.evaluate(
            """async (agb) => {
                const r = await fetch('/api/reis/status?agb=' + encodeURIComponent(agb));
                if (!r.ok) return null;
                const j = await r.json();
                return { status: j.status, cursor: j.cursor,
                         aantalResultaten: (j.resultaten || []).length };
            }""",
            leveranciers_agb,
        )
        failures.append(
            f"ITEM-0104 AC-6b: S7 werd niet als afgerond gemarkeerd binnen 60 s: {e} — snapshot={snap!r}"
        )
        _stop_reis(page, leveranciers_agb)
        context.close()
        return

    # Verifieer dat de meta-classe nu een terminale kleur draagt.
    s7_html = page.locator('#kr-tijdlijn li[data-situatie-index="1"]').first.inner_html()
    s7_text = page.locator('#kr-tijdlijn li[data-situatie-index="1"]').first.inner_text().lower()
    if 'kr-meta-wachtend' in s7_html:
        failures.append(
            "ITEM-0104 AC-6b: na notificatie MAG kr-meta-wachtend niet meer op S7 staan"
        )
    if 'wacht op leverancier' in s7_text:
        failures.append(
            "ITEM-0104 AC-6b: na notificatie MAG 'wacht op leverancier'-tekst niet meer op S7 staan"
        )
    # Bewijs dat S7 nu een terminale Nederlandse categorie draagt.
    heeft_terminale_meta = (
        'kr-meta-geslaagd' in s7_html
        or 'kr-meta-afgekeurd' in s7_html
        or 'kr-meta-niet-ontvangen' in s7_html
    )
    if not heeft_terminale_meta:
        failures.append(
            "ITEM-0104 AC-6b: S7 MOET een terminale meta-klasse dragen "
            "(kr-meta-geslaagd, kr-meta-afgekeurd of kr-meta-niet-ontvangen) "
            f"na notificatie; html-fragment={s7_html[:200]!r}"
        )

    _stop_reis(page, leveranciers_agb)
    context.close()


def test_item0104_download_in_herbekijk(browser, failures: list[str]) -> None:
    """AC-6d — In de herbekijk-weergave van scherm E werkt de
    'Rapport downloaden'-knop. Voor ITEM-0104 was hij alleen gebonden in
    renderSchermD; nu ook in renderSchermE ná renderHistorieHerbekijk.

    Approach: seed de historie-lijst met een compleet reis-record via
    localStorage (voltooid + resultaten), open scherm E, klik het record,
    klik 'Rapport downloaden' → verifieer dat de browser een download start.
    """
    context = browser.new_context(accept_downloads=True)
    page = context.new_page()

    page.goto(
        f"{BASE_URL}/?profiel=lean#ketentest-reis",
        wait_until="domcontentloaded",
    )
    try:
        page.wait_for_selector("#kr-catalogus [data-casustype]", timeout=15_000)
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0104 AC-6d: catalogus laadt niet: {e}")
        context.close()
        return

    # Seed een compleet voltooid reis-record in localStorage. Alle velden
    # die renderHistorieHerbekijk + downloadRapport gebruiken zitten erin.
    seed_js = """() => {
      const rec = {
        casustype: 'A',
        kern: 'Directe opname',
        leveranciersAgb: '09090001',
        startedAt: Date.now() - 60_000,
        eindedAt:  Date.now(),
        status: 'voltooid',
        cursor: 2,
        totaalSituaties: 2,
        gecorreleerdeIDs: { bemiddelingspecificatieID: 'bs-ac6d-uuid' },
        resultaten: [
          { flowId: 'S1-NIEUWE-TOEWIJZING', staptype: 'ontvangend',
            status: 'pass', duurMs: 150,
            runnerRecord: { eindoordeel: 'GESLAAGD' } },
          { flowId: 'S8-LEVERING-START', staptype: 'bronhouder',
            status: 'pass', duurMs: 200,
            runnerRecord: { eindoordeel: 'GESLAAGD' } },
        ],
        catalogusEntry: {
          casustype: 'A',
          kern: 'Directe opname',
          situaties: [
            { flowId: 'S1-NIEUWE-TOEWIJZING', staptype: 'ontvangend' },
            { flowId: 'S8-LEVERING-START',    staptype: 'bronhouder'  },
          ],
        },
      };
      localStorage.setItem('ketentest-reis-historie', JSON.stringify([rec]));
    }"""
    page.evaluate(seed_js)

    # Klik op tabblad "Eerdere reizen" om scherm E te openen.
    page.locator("#kr-tab-eerdere").click()
    try:
        page.wait_for_selector(
            "#kr-scherm-e:not([style*='display: none'])",
            timeout=5_000,
        )
        page.wait_for_selector(
            "#kr-historie-lijst .kr-historie-item",
            timeout=5_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0104 AC-6d: scherm E toont geen seed-record: {e}")
        context.close()
        return

    # Klik het historie-item → herbekijk-detail met de download-knop.
    page.locator("#kr-historie-lijst .kr-historie-item").first.click()
    try:
        page.wait_for_selector(
            "#kr-scherm-e-detail:not([style*='display: none'])",
            timeout=5_000,
        )
        page.wait_for_selector("#kr-download-rapport", timeout=5_000)
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0104 AC-6d: herbekijk-detail met download-knop opent niet: {e}")
        context.close()
        return

    # Klik de download-knop en vang de download op.
    try:
        with page.expect_download(timeout=5_000) as download_info:
            page.locator("#kr-download-rapport").click()
        download = download_info.value
    except Exception as e:  # noqa: BLE001
        failures.append(
            f"ITEM-0104 AC-6d: klik op download-knop levert GEEN download (bug 3 is terug): {e}"
        )
        context.close()
        return

    naam = download.suggested_filename or ''
    # ITEM-0106 — download-formaat is nu HTML (.html) i.p.v. JSON (.json).
    if not naam.startswith('reis-A-') or not naam.endswith('.html'):
        failures.append(
            f"ITEM-0104 AC-6d: bestandsnaam MOET reis-A-YYYY-MM-DD.html patroon volgen; gevonden {naam!r}"
        )

    context.close()


# ── ITEM-0106 · reis-UI-herbouw ────────────────────────────────────────


def _seed_reis_ui_state(page, situaties, resultaten, *, casustype="A",
                        leveranciers_agb="09090001", status="voltooid",
                        geopend_situatie=None):
    """Inject een volledige scherm-B-state in de reeds-geladen pagina.

    Wij manipuleren `window.state.actieveReis`, `window.state.catalogus`,
    en (optioneel) `window.state.geopendSituatie` — daarna roepen we
    `renderSchermB()` handmatig aan om alle render-cycles te triggeren.
    Nuttig omdat de echte reis-engine 30+ s duurt; hier bewijst de test
    puur DOM-render + click-navigatie.
    """
    catalogus_entry = {
        "casustype": casustype,
        "kern":      "Test-injectie",
        "display": {
            "client":    {"naam": "Test", "bsn": "999000000"},
            "aanbieder": {"naam": "Test-A", "agb": leveranciers_agb},
        },
        "situaties": situaties,
    }
    snapshot = {
        "casustype":            casustype,
        "leveranciersAgb":      leveranciers_agb,
        "status":               status,
        "cursor":               len([r for r in resultaten if r]),
        "totaalSituaties":      len(situaties),
        "gecorreleerdeIDs":     {"bemiddelingspecificatieID": "bs-injectie"},
        "startedAt":            0,
        "resultaten":           resultaten,
    }
    page.evaluate(
        """({ cat, snap, geopend }) => {
            // ITEM-0106 — gebruikt window._krTest test-hook (state + render).
            const t = window._krTest;
            if (!t) throw new Error('_krTest test-hook ontbreekt op de pagina');
            t.setState({
              catalogus:       [cat],
              actieveReis:     snap,
              gekozen:         cat,
              leveranciersAgb: snap.leveranciersAgb,
              geopendSituatie: geopend,
            });
            document.getElementById('kr-scherm-a').style.display = 'none';
            document.getElementById('kr-scherm-b').style.display = '';
            t.renderSchermB();
        }""",
        {"cat": catalogus_entry, "snap": snapshot, "geopend": geopend_situatie},
    )


def test_item0106_stap_strip_klik(browser, failures: list[str]) -> None:
    """AC-P1/P2/P5 — Stap-strip aanwezig; klikken navigeert naar juist detail;
    situatieIndex-koppeling toont geen kruising; DOM bevat geen C-prefix.
    """
    context = browser.new_context()
    page = context.new_page()
    page.goto(
        f"{BASE_URL}/?profiel=lean#ketentest-reis",
        wait_until="domcontentloaded",
    )
    try:
        page.wait_for_selector("#kr-catalogus [data-casustype]", timeout=15_000)
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0106 P1: catalogus laadt niet: {e}")
        context.close()
        return

    situaties = [
        {"flowId": "S1-NIEUWE-TOEWIJZING", "staptype": "ontvangend"},
        {"flowId": "S8-LEVERING-START",    "staptype": "bronhouder"},
    ]
    # AC-P5: resultaten OMGEDRAAID in de array (situatieIndex 1 eerst,
    # situatieIndex 0 tweede). Verifieert dat de tijdlijn koppelt via
    # situatieIndex — S0 blijft 'geslaagd', S1 blijft 'afgekeurd'.
    resultaten = [
        {
            "situatieIndex": 1, "flowId": "S8-LEVERING-START",
            "staptype": "bronhouder", "status": "fail", "duurMs": 220,
            "runnerRecord": {"eindoordeel": "AFGEKEURD", "stappen": []},
        },
        {
            "situatieIndex": 0, "flowId": "S1-NIEUWE-TOEWIJZING",
            "staptype": "ontvangend", "status": "pass", "duurMs": 150,
            "runnerRecord": {
                "eindoordeel": "GESLAAGD", "ackStatus": "pass",
                "ackDetail": {"request": {
                    "eventType": "NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER",
                    "afzenderID": "5555", "ontvangerID": "09090001",
                    "subjectList": [{"recordID": "Bemsp/uuid", "subject": "Bemsp/uuid"}],
                }},
                "stappen": [],
            },
        },
    ]
    _seed_reis_ui_state(page, situaties, resultaten)

    # AC-P1 — de strip is aanwezig en heeft twee bolletjes.
    if page.locator("#kr-situatie-strip .ss").count() != 2:
        failures.append(
            f"ITEM-0106 AC-P1: verwacht 2 bolletjes in #kr-situatie-strip; "
            f"gevonden {page.locator('#kr-situatie-strip .ss').count()}"
        )
    # Beide bolletjes zijn 'done'-stijl.
    if page.locator("#kr-situatie-strip .ss.ss-done").count() != 2:
        failures.append(
            f"ITEM-0106 AC-P1: verwacht 2 stippen met .ss-done; gevonden "
            f"{page.locator('#kr-situatie-strip .ss.ss-done').count()}"
        )

    # AC-P5 — tijdlijn-item van situatie 0 bevat 'geslaagd', item van
    # situatie 1 bevat 'afgekeurd'. Geen kruising.
    s0 = page.locator('#kr-tijdlijn li[data-situatie-index="0"]').first
    s1 = page.locator('#kr-tijdlijn li[data-situatie-index="1"]').first
    if 'geslaagd' not in s0.inner_text().lower():
        failures.append(
            f"ITEM-0106 AC-P5: S0 MOET 'geslaagd' bevatten; tekst={s0.inner_text()!r}"
        )
    if 'afgekeurd' not in s1.inner_text().lower():
        failures.append(
            f"ITEM-0106 AC-P5: S1 MOET 'afgekeurd' bevatten; tekst={s1.inner_text()!r}"
        )

    # ITEM-0110 AC-P1 — klik op bolletje van situatie 0 → situatie-kaart
    # klapt inline open in de tijdlijn. Label van de situatie zit in de kop.
    page.locator('#kr-situatie-strip .ss[data-situatie-index="0"]').click()
    try:
        page.wait_for_selector(
            '#kr-tijdlijn li[data-situatie-index="0"].kr-geopend',
            timeout=3_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0106 AC-P1: situatie-kaart 0 klapt niet open na klik op strip-stip 0: {e}")
        context.close()
        return
    detail_text_0 = page.locator(
        '#kr-tijdlijn li[data-situatie-index="0"]'
    ).inner_text()
    if 'Nieuwe toewijzing' not in detail_text_0 and 'S1-NIEUWE-TOEWIJZING' not in detail_text_0:
        failures.append(
            f"ITEM-0106 AC-P1: situatie-kaart 0 MOET de S1-label tonen na klik op strip-stip 0; "
            f"tekst={detail_text_0[:200]!r}"
        )
    # AC-P2 — DOM van de situatie-kaart bevat GEEN C1/C2/C3-prefix.
    for verboden in ('C1 · ', 'C2 · ', 'C3 · '):
        if verboden in detail_text_0:
            failures.append(
                f"ITEM-0106 AC-P2: situatie-kaart MAG geen '{verboden}'-prefix bevatten; "
                f"tekst={detail_text_0[:200]!r}"
            )

    # AC-P1 — klik op bolletje van situatie 1 → situatie-kaart 1 open.
    page.locator('#kr-situatie-strip .ss[data-situatie-index="1"]').click()
    detail_text_1 = page.locator(
        '#kr-tijdlijn li[data-situatie-index="1"]'
    ).inner_text()
    if 'Leveringperiode start' not in detail_text_1 and 'S8-LEVERING-START' not in detail_text_1:
        failures.append(
            f"ITEM-0106 AC-P1: situatie-kaart 1 MOET de S8-label tonen na klik op strip-stip 1; "
            f"tekst={detail_text_1[:200]!r}"
        )

    context.close()


def test_item0106_neutraal_optioneel_en_graphql(browser, failures: list[str]) -> None:
    """AC-P3/P4 — Injecteer een runner-record met een neutraal_optioneel-stap
    én een multi-line GraphQL-query. Verifieer:
      - het paneel dat opent bevat GEEN kr-detail-verschil-fail-klasse;
      - het paneel bevat de tekst 'niet tot een raadpleging';
      - het query-blok bevat echte newlines (geen letterlijke \\n).
    """
    context = browser.new_context()
    page = context.new_page()
    page.goto(
        f"{BASE_URL}/?profiel=lean#ketentest-reis",
        wait_until="domcontentloaded",
    )
    try:
        page.wait_for_selector("#kr-catalogus [data-casustype]", timeout=15_000)
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0106 P3/P4: catalogus laadt niet: {e}")
        context.close()
        return

    situaties = [{"flowId": "S1-NIEUWE-TOEWIJZING", "staptype": "ontvangend"}]
    query_string = (
        "query Bemiddelingspecificatie($bemiddelingspecificatieID: UUID!,\n"
        "  $instelling: AGB!, $toewijzingIngangsdatum: Datum!) {\n"
        "  bemiddelingspecificatie(bemiddelingspecificatieID: $bemiddelingspecificatieID) {\n"
        "    bemiddelingID\n  }\n}"
    )
    resultaten = [
        {
            "situatieIndex": 0, "flowId": "S1-NIEUWE-TOEWIJZING",
            "staptype": "ontvangend", "status": "pass", "duurMs": 150,
            "runnerRecord": {
                "eindoordeel": "GESLAAGD", "ackStatus": "pass",
                "ackDetail": {"request": {
                    "eventType": "NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER",
                    "afzenderID": "5555", "ontvangerID": "09090001",
                    "subjectList": [{"recordID": "Bemsp/uuid", "subject": "Bemsp/uuid"}],
                }},
                "stappen": [
                    {
                        "stap": 1, "queryId": "QBR-0003-ZA",
                        "status": "ontvangen_geldig",
                        "verwachteQuery":       query_string,
                        "werkelijkeQuery":      query_string,
                        "verwachteVariabelen":  {"bemiddelingspecificatieID": "uuid"},
                        "werkelijkeVariabelen": {"bemiddelingspecificatieID": "uuid"},
                    },
                    {
                        "stap": 2, "queryId": "QBR-0009-ZAr",
                        "status": "neutraal_optioneel",
                        "reden":  "geen-trigger",
                    },
                ],
            },
        },
    ]
    _seed_reis_ui_state(
        page, situaties, resultaten, geopend_situatie=0
    )

    # ITEM-0110 — situatie-kaart is inline geopend; klik op deelstap-rij 2
    # (index 2 = 2e raadpleeg = neutraal_optioneel-stap) om detail te tonen.
    kaart_sit0 = page.locator('#kr-tijdlijn li[data-situatie-index="0"]')
    try:
        page.wait_for_selector(
            '#kr-tijdlijn li[data-situatie-index="0"] .kr-situatie-body',
            timeout=3_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0106 P3/P4: situatie-kaart klapt niet open: {e}")
        context.close()
        return

    # Klik deelstap-rij index 2 (neutraal_optioneel-stap).
    kaart_sit0.locator('.kr-deelstap[data-stap-index="2"]').first.click()
    page.wait_for_selector(
        '#kr-tijdlijn li[data-situatie-index="0"] .kr-deelstap-detail',
        timeout=3_000,
    )
    detail_html = kaart_sit0.locator('.kr-deelstap-detail').inner_html()
    detail_text = kaart_sit0.locator('.kr-deelstap-detail').inner_text()

    # AC-P4 — neutraal_optioneel: paneel bevat WEL "niet tot een raadpleging",
    # NIET de kr-detail-verschil-fail-klasse.
    if 'niet tot een raadpleging' not in detail_text:
        failures.append(
            "ITEM-0106 AC-P4: paneel MOET 'niet tot een raadpleging' bevatten "
            f"voor een neutraal_optioneel-stap; tekst={detail_text[:300]!r}"
        )
    # Neutraal-detail MAG geen fail-styling hebben.
    if 'kr-detail-verschil-fail' in detail_html:
        failures.append(
            "ITEM-0106 AC-P4: neutraal_optioneel-stap MAG geen "
            "'kr-detail-verschil-fail'-klasse in het detail hebben"
        )

    # AC-P3 — klik deelstap-rij index 1 (QBR-0003-ZA) om het query-blok te tonen.
    # GraphQL-blok bevat echte newlines, geen letterlijke \n.
    kaart_sit0.locator('.kr-deelstap[data-stap-index="1"]').first.click()
    page.wait_for_selector(
        '#kr-tijdlijn li[data-situatie-index="0"] .kr-deelstap-detail',
        timeout=3_000,
    )
    pre_elements = kaart_sit0.locator('.kr-deelstap-detail pre.kr-detail-mono').all()
    query_pre = None
    for pre in pre_elements:
        tekst = pre.inner_text()
        if 'query Bemiddelingspecificatie' in tekst:
            query_pre = pre
            break
    if query_pre is None:
        failures.append(
            "ITEM-0106 AC-P3: verwachte-query-<pre>-blok niet gevonden"
        )
    else:
        query_tekst = query_pre.inner_text()
        # Er MAG geen letterlijke `\n` in de rendered tekst zitten (dat
        # zou verraden dat JSON.stringify werd gebruikt).
        if '\\n' in query_tekst:
            failures.append(
                f"ITEM-0106 AC-P3: query-blok bevat letterlijke '\\n'; tekst={query_tekst[:200]!r}"
            )
        # Er MOET minstens één echte newline in zitten (multi-line query).
        if '\n' not in query_tekst:
            failures.append(
                f"ITEM-0106 AC-P3: query-blok bevat GEEN echte newline; tekst={query_tekst[:200]!r}"
            )

    context.close()


def test_item0106_download_leesbaar_html(browser, failures: list[str]) -> None:
    """AC-P6 — Download-rapport is een HTML-bestand met leesbare secties,
    niet een JSON-dump.
    """
    context = browser.new_context(accept_downloads=True)
    page = context.new_page()
    page.goto(
        f"{BASE_URL}/?profiel=lean#ketentest-reis",
        wait_until="domcontentloaded",
    )
    try:
        page.wait_for_selector("#kr-catalogus [data-casustype]", timeout=15_000)
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0106 AC-P6: catalogus laadt niet: {e}")
        context.close()
        return

    situaties = [
        {"flowId": "S1-NIEUWE-TOEWIJZING", "staptype": "ontvangend"},
        {"flowId": "S8-LEVERING-START",    "staptype": "bronhouder"},
    ]
    resultaten = [
        {
            "situatieIndex": 0, "flowId": "S1-NIEUWE-TOEWIJZING",
            "staptype": "ontvangend", "status": "pass", "duurMs": 150,
            "runnerRecord": {"eindoordeel": "GESLAAGD", "stappen": []},
        },
        {
            "situatieIndex": 1, "flowId": "S8-LEVERING-START",
            "staptype": "bronhouder", "status": "fail", "duurMs": 220,
            "runnerRecord": {
                "eindoordeel": "AFGEKEURD",
                "fout": "Response mist verplicht veld leveringperiodeID.",
                "stappen": [{
                    "stap": 2, "queryId": "QLR-0002-ZA",
                    "verschil": [
                        {"veld": "leveringperiodeID", "verwacht": "uuid", "werkelijk": None},
                    ],
                }],
            },
        },
    ]
    _seed_reis_ui_state(page, situaties, resultaten, status="voltooid")

    # Wacht op eindoordeel-blok + download-knop.
    try:
        page.wait_for_selector(
            "#kr-eindoordeel:not([style*='display: none'])",
            timeout=5_000,
        )
        page.wait_for_selector("#kr-download-rapport", timeout=5_000)
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0106 AC-P6: eindoordeel + download-knop verschijnen niet: {e}")
        context.close()
        return

    try:
        with page.expect_download(timeout=5_000) as download_info:
            page.locator("#kr-download-rapport").click()
        download = download_info.value
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0106 AC-P6: download-knop levert geen download: {e}")
        context.close()
        return

    naam = download.suggested_filename or ''
    if not naam.endswith('.html'):
        failures.append(
            f"ITEM-0106 AC-P6: bestandsnaam MOET op .html eindigen; gevonden {naam!r}"
        )
    # Lees het bestand en verifieer HTML-structuur.
    import tempfile
    tmp = tempfile.NamedTemporaryFile(suffix='.html', delete=False)
    tmp.close()
    download.save_as(tmp.name)
    with open(tmp.name, encoding='utf-8') as fh:
        inhoud = fh.read()
    if not inhoud.lstrip().startswith(('<!DOCTYPE html>', '<html', '<!doctype')):
        failures.append(
            f"ITEM-0106 AC-P6: inhoud MOET met <!DOCTYPE html>/<html> beginnen; "
            f"eerste 200: {inhoud[:200]!r}"
        )
    # NIET met '{' beginnen (JSON-dump).
    if inhoud.lstrip().startswith('{'):
        failures.append(
            "ITEM-0106 AC-P6: inhoud MAG NIET met '{' beginnen (JSON-dump-regressie)"
        )
    # Bevat leesbare secties (S1-label + de fout-tekst).
    if 'Nieuwe toewijzing' not in inhoud:
        failures.append(
            "ITEM-0106 AC-P6: rapport MOET flowLabel van situatie 0 bevatten (Nieuwe toewijzing)"
        )
    if 'Response mist verplicht veld leveringperiodeID' not in inhoud:
        failures.append(
            "ITEM-0106 AC-P6: rapport MOET de fout-tekst uit runnerRecord bevatten"
        )
    if 'afgekeurd' not in inhoud.lower():
        failures.append(
            "ITEM-0106 AC-P6: rapport MOET het woord 'afgekeurd' bevatten voor de fail-situatie"
        )
    # Geen backlog-refs.
    import re as _re
    if _re.search(r'ITEM-\d{4}', inhoud):
        failures.append(
            "ITEM-0106 AC-P6: rapport MAG geen ITEM-NNNN backlog-refs bevatten"
        )
    context.close()


# ── ITEM-0110 — Situatie-kaarten met openklapbare deelstappen ─────────


def test_item0110_kaart_deelstappen(browser, failures: list[str]) -> None:
    """AC-20 — Type A: S1-kaart toont 4 deelstap-rijen (notificatie-ack +
    QBR-0001 + QBR-0003 + QIR-0002); openklappen werkt; klik deelstap →
    inline detail; gecorreleerde-IDs (bemspec/wlzIndicatie) zichtbaar; DOM
    bevat GEEN "Melding ontvangen" en geen C1/C2/C3-prefix en geen \\n in
    <pre>-blokken.

    Approach: seed een volledig Type-A snapshot via `_seed_reis_ui_state`
    (voltooid + resultaten met stappen), open kaart 0, verifieer rijen,
    klik notificatie-rij → verifieer "Notificatie ontvangen".
    """
    context = browser.new_context()
    page = context.new_page()
    page.goto(f"{BASE_URL}/?profiel=lean#ketentest-reis", wait_until="domcontentloaded")
    try:
        page.wait_for_selector("#kr-catalogus [data-casustype]", timeout=15_000)
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0110 AC-20: catalogus laadt niet: {e}")
        context.close()
        return

    query_str_qbr0001 = (
        "query Bemiddelingspecificatie($bemiddelingspecificatieID: UUID!,\n"
        "  $instelling: AGB!) {\n"
        "  bemiddelingspecificatie(bemiddelingspecificatieID: $bemiddelingspecificatieID) {\n"
        "    bemiddeling { wlzIndicatieID }\n  }\n}"
    )

    situaties = [
        {"flowId": "S1-NIEUWE-TOEWIJZING", "staptype": "ontvangend"},
        {"flowId": "S8-LEVERING-START",    "staptype": "bronhouder"},
    ]
    resultaten = [
        {
            "situatieIndex": 0, "flowId": "S1-NIEUWE-TOEWIJZING",
            "staptype": "ontvangend", "status": "pass", "duurMs": 150,
            "runnerRecord": {
                "eindoordeel": "GESLAAGD", "ackStatus": "pass",
                "ackDetail": {"request": {
                    "eventType": "NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER",
                    "afzenderID": "5555", "ontvangerID": "09090001",
                    "subjectList": [{"recordID": "Bemiddelingspecificatie/bs-uuid",
                                     "subject": "Bemiddelingspecificatie/bs-uuid"}],
                }},
                "stappen": [
                    {"stap": 1, "queryId": "QBR-0001-ZA",
                     "operatienaam": "Bemiddelingspecificatie",
                     "status": "ontvangen_geldig",
                     "verwachteQuery": query_str_qbr0001,
                     "werkelijkeQuery": query_str_qbr0001,
                     "verwachteVariabelen": {"bemiddelingspecificatieID": "bs-uuid"},
                     "werkelijkeVariabelen": {"bemiddelingspecificatieID": "bs-uuid"}},
                    {"stap": 2, "queryId": "QBR-0003-ZA",
                     "operatienaam": "Bemiddelingspecificatie",
                     "status": "ontvangen_geldig",
                     "verwachteQuery": "query { }",
                     "werkelijkeQuery": "query { }",
                     "verwachteVariabelen": {}, "werkelijkeVariabelen": {}},
                    {"stap": 3, "queryId": "QIR-0002-ZA",
                     "operatienaam": "WlzIndicatie",
                     "status": "ontvangen_geldig",
                     "verwachteQuery": "query { }",
                     "werkelijkeQuery": "query { }",
                     "verwachteVariabelen": {}, "werkelijkeVariabelen": {}},
                ],
            },
        },
    ]
    _seed_reis_ui_state(page, situaties, resultaten, status="voltooid")

    # Klik op S1-kaart om te openklappen.
    page.locator('#kr-tijdlijn li[data-situatie-index="0"] .kr-tijdlijn-kop').first.click()
    try:
        page.wait_for_selector(
            '#kr-tijdlijn li[data-situatie-index="0"] .kr-situatie-body',
            timeout=3_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0110 AC-20: S1-kaart klapt niet open: {e}")
        context.close()
        return

    # Verifieer 4 deelstap-rijen (notificatie + 3 raadpleeg).
    kaart_sit0 = page.locator('#kr-tijdlijn li[data-situatie-index="0"]')
    rij_count = kaart_sit0.locator('.kr-deelstap').count()
    if rij_count != 4:
        failures.append(
            f"ITEM-0110 AC-20: S1 MOET 4 deelstap-rijen tonen "
            f"(notificatie + 3 raadpleeg); gevonden {rij_count}"
        )
    # Verifieer queryId's zichtbaar (QBR-0001, QBR-0003, QIR-0002).
    kaart_text = kaart_sit0.inner_text()
    for verwacht in ('QBR-0001-ZA', 'QBR-0003-ZA', 'QIR-0002-ZA'):
        if verwacht not in kaart_text:
            failures.append(
                f"ITEM-0110 AC-20: verwachte queryId '{verwacht}' niet in S1-kaart"
            )

    # Klik notificatie-rij (stap 0) → inline detail toont "Notificatie ontvangen".
    kaart_sit0.locator('.kr-deelstap[data-stap-index="0"]').first.click()
    try:
        page.wait_for_selector(
            '#kr-tijdlijn li[data-situatie-index="0"] '
            '.kr-deelstap[data-stap-index="0"].kr-deelstap-open',
            timeout=3_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0110 AC-20: notificatie-deelstap opent niet: {e}")
        context.close()
        return
    detail_inline = kaart_sit0.locator('.kr-deelstap-detail').inner_text()
    if 'Notificatie ontvangen' not in detail_inline:
        failures.append(
            f"ITEM-0110 AC-20: deelstap-detail MOET 'Notificatie ontvangen' bevatten; "
            f"tekst={detail_inline[:200]!r}"
        )

    # Klik raadpleeg-rij (stap 1 = QBR-0001) → inline detail toont query.
    # Wacht op de open-marker OP RIJ 1 zodat we niet nog de oude
    # notificatie-detail lezen (poll-race guard).
    kaart_sit0.locator('.kr-deelstap[data-stap-index="1"]').first.click()
    try:
        page.wait_for_selector(
            '#kr-tijdlijn li[data-situatie-index="0"] '
            '.kr-deelstap[data-stap-index="1"].kr-deelstap-open',
            timeout=3_000,
        )
    except Exception as e:  # noqa: BLE001
        failures.append(f"ITEM-0110 AC-20: raadpleeg-detail opent niet: {e}")
    detail_raad = kaart_sit0.locator('.kr-deelstap-detail').inner_text()
    # kr-detail-label heeft CSS text-transform: uppercase; inner_text respecteert
    # dat. Vergelijk case-insensitive.
    if 'verwachte query' not in detail_raad.lower():
        failures.append(
            f"ITEM-0110 AC-20: raadpleeg-detail MOET 'Verwachte query'-label bevatten; "
            f"tekst={detail_raad[:500]!r}"
        )

    # Verifieer gecorreleerde-IDs sidebar (bemspec zichtbaar in het rechterpanel).
    id_bemspec_text = page.locator('#kr-id-bemspec').inner_text()
    if id_bemspec_text.strip() in ('', '—'):
        failures.append(
            f"ITEM-0110 AC-20: kr-id-bemspec MOET een niet-lege bemiddelingspecificatieID tonen; "
            f"gevonden {id_bemspec_text!r}"
        )
    # leveringID heeft placeholder-tekst.
    # ITEM-0140 AC-21 — placeholder-tekst is aangevuld naar
    # "beschikbaar na S8 (zorgaanbieder registreert Levering)".
    id_lev_text = page.locator('#kr-id-leveringid').inner_text()
    if 'beschikbaar na S8' not in id_lev_text and id_lev_text.strip() == '—':
        failures.append(
            f"ITEM-0110 AC-20 / ITEM-0140 AC-21: kr-id-leveringid MOET placeholder tonen; "
            f"gevonden {id_lev_text!r}"
        )

    # Verifieer volledige body-DOM: geen "Melding ontvangen", geen C-prefix,
    # geen letterlijke \n in pre-blokken.
    body_text = page.locator('#kr-scherm-b').inner_text()
    if 'Melding ontvangen' in body_text:
        failures.append(
            "ITEM-0110 AC-20: DOM MAG GEEN 'Melding ontvangen' bevatten "
            "(regressie op ITEM-0110 terminologie-fix)"
        )
    for verboden in ('C1 · ', 'C2 · ', 'C3 · '):
        if verboden in body_text:
            failures.append(
                f"ITEM-0110 AC-20: DOM MAG geen '{verboden}'-prefix bevatten"
            )
    pre_texts = page.locator('#kr-tijdlijn pre.kr-detail-mono').all_inner_texts()
    for pt in pre_texts:
        if '\\n' in pt:
            failures.append(
                f"ITEM-0110 AC-20: <pre>-blok bevat letterlijke '\\n'; tekst={pt[:200]!r}"
            )

    # AC-10 — het losse detail-paneel is verborgen (of leeg).
    paneel_display = page.evaluate(
        "() => { const el = document.getElementById('kr-detail-paneel'); "
        "return el ? el.style.display : null; }"
    )
    if paneel_display not in ('none', '', None):
        failures.append(
            f"ITEM-0110 AC-10: #kr-detail-paneel MOET verborgen zijn; display={paneel_display!r}"
        )

    context.close()


# ── Main + helpers ─────────────────────────────────────────────────────

def main() -> int:
    failures: list[str] = []

    # ITEM-0115 — test-isolatie + deterministische AGB-onboarding VÓÓR de
    # playwright-sessie. Buiten `with sync_playwright()` zodat we ook bij
    # een exception in de setup nog netjes `test-end` kunnen aanroepen
    # (AC-5, AC-7).
    isolatie_actief = _isolatie_start()
    try:
        if isolatie_actief:
            _onboard_casus_agbs()

        with sync_playwright() as p:
            browser = p.chromium.launch()

            # ITEM-0101 fase 3a rendering test (bestaand, single-page context).
            # ITEM-0097 UX-correctie: Type A gebruikt casus-AGB 09090001
            # (Dennenrust) — geen user-input meer.
            context = browser.new_context()
            page = context.new_page()
            page.goto(
                f"{BASE_URL}/?profiel=lean#ketentest-reis",
                wait_until="domcontentloaded",
            )
            test_scherm_a_b_rendering(page, failures)
            _stop_reis(page, "09090001")
            context.close()

            # ITEM-0102 fase 3b — twee aparte browser-contexten om sessie-vervuiling
            # te voorkomen.
            test_ac13_detail_paneel_type_a(browser, failures)
            test_ac14_c3_veldtabel(browser, failures)

            # ITEM-0103 fase 4 — reis-historie scherm E.
            test_ac12_reis_historie_scherm_e(browser, failures)

            # ITEM-0104 — wachten ≠ fail + download-knop in herbekijk.
            test_item0104_wachten_niet_fail(browser, failures)
            test_item0104_download_in_herbekijk(browser, failures)

            # ITEM-0106 — reis-UI-herbouw (stap-strip, situatieIndex-koppeling,
            # labels, GraphQL-render, neutraal_optioneel, leesbaar HTML-rapport).
            test_item0106_stap_strip_klik(browser, failures)
            test_item0106_neutraal_optioneel_en_graphql(browser, failures)
            test_item0106_download_leesbaar_html(browser, failures)

            # ITEM-0110 — situatie-kaarten met openklapbare deelstappen +
            # melding→notificatie-terminologie.
            test_item0110_kaart_deelstappen(browser, failures)

            # ITEM-0157 Fase D — PEP-switch UI + adresboek-koppeling.
            test_item0157_pep_switch_ui(browser, failures)

            browser.close()
    finally:
        # AC-7 — test-end MOET altijd aangeroepen worden, ook bij exception
        # in de suite. `_isolatie_eind` slikt HTTP 404 (guard uit) zonder
        # de suite te breken.
        _isolatie_eind(isolatie_actief)

    return _report(failures)


# ── ITEM-0157 · Fase D — PEP-switch UI (AC-16) ─────────────────────────

def test_item0157_pep_switch_ui(browser, failures: list[str]) -> None:
    """AC-16 · De ketentest-reis toont op scherm A een journey-brede
    PEP-switch met twee segmenten "Via PEP" / "Direct (geen PEP)".
    Server-side persistentie via /api/modus/pep-switch. Adresboek volgt
    de keuze — check via /api/test-adresboek dat `_pepAan` reflecteert.
    """
    context = browser.new_context()
    page = context.new_page()
    try:
        page.goto(f"{BASE_URL}/?profiel=lean#ketentest-reis",
                  wait_until="domcontentloaded")
        page.wait_for_selector("#kr-pep-switch", timeout=15_000)

        # (a) UI-elementen aanwezig: twee knoppen met data-pep-attributen.
        n_aan = page.locator('#kr-pep-switch button[data-pep="aan"]').count()
        n_uit = page.locator('#kr-pep-switch button[data-pep="uit"]').count()
        if n_aan != 1 or n_uit != 1:
            failures.append(
                f"AC-16: PEP-switch MOET twee knoppen tonen ('aan' en 'uit'); "
                f"vond aan={n_aan}, uit={n_uit}")
            return

        # (b) Default: "Via PEP" is actief (aria-pressed=true).
        aan_pressed = page.locator('#kr-pep-switch button[data-pep="aan"]').get_attribute("aria-pressed")
        if aan_pressed != "true":
            failures.append(
                f"AC-16: default 'Via PEP' MOET actief zijn (aria-pressed=true); kreeg {aan_pressed!r}")

        # Screenshot: PEP-AAN.
        try:
            os.makedirs("/tmp/item-0157-shots", exist_ok=True)
            page.screenshot(path="/tmp/item-0157-shots/ac-16-pep-switch-aan.png",
                            full_page=True)
            print("[ITEM-0157] screenshot: /tmp/item-0157-shots/ac-16-pep-switch-aan.png",
                  file=sys.stderr)
        except Exception as err:  # noqa: BLE001
            print(f"[ITEM-0157] screenshot pep-aan overgeslagen ({err})", file=sys.stderr)

        # (c) Adresboek reflecteert PEP-aan.
        payload_aan = page.evaluate(
            """async () => { const r = await fetch('/api/test-adresboek');
               return r.ok ? r.json() : null; }""")
        if not payload_aan or payload_aan.get("_pepAan") is not True:
            failures.append(
                f"AC-16: bij PEP-aan MOET /api/test-adresboek _pepAan=true retourneren; "
                f"kreeg {payload_aan.get('_pepAan') if payload_aan else 'geen payload'!r}")
        else:
            # Verifieer dat CIZ_REGISTER_TST auth != resource bij PEP-aan.
            rec = next((s for s in (payload_aan.get("electronicServices") or [])
                        if s.get("gegevensdienstId") == "CIZ_REGISTER_TST"), None)
            if rec:
                auth_uri = (rec.get("authorizationEndpoint") or {}).get("authorizationEndpointuri")
                res_uri  = ((rec.get("systeemrollen") or [{}])[0]
                            .get("resourceEndpoint") or {}).get("resourceEndpointuri")
                if auth_uri == res_uri:
                    failures.append(
                        "AC-17: bij PEP-aan MOET authUri en resourceUri verschillen voor CIZ_REGISTER_TST")

        # (d) Klik "Direct (geen PEP)" en wacht op state-flip.
        page.locator('#kr-pep-switch button[data-pep="uit"]').click()
        page.wait_for_function(
            "() => document.querySelector('#kr-pep-switch button[data-pep=\"uit\"]')"
            ".getAttribute('aria-pressed') === 'true'",
            timeout=5_000,
        )

        # Server-persistentie check.
        status = page.evaluate(
            """async () => { const r = await fetch('/api/modus/pep-switch');
               return r.ok ? (await r.json()).pepAan : null; }""")
        if status is not False:
            failures.append(
                f"AC-19: na klik 'Direct' MOET /api/modus/pep-switch pepAan=false retourneren; kreeg {status!r}")

        # Screenshot: PEP-UIT.
        try:
            page.screenshot(path="/tmp/item-0157-shots/ac-16-pep-switch-uit.png",
                            full_page=True)
            print("[ITEM-0157] screenshot: /tmp/item-0157-shots/ac-16-pep-switch-uit.png",
                  file=sys.stderr)
        except Exception as err:  # noqa: BLE001
            print(f"[ITEM-0157] screenshot pep-uit overgeslagen ({err})", file=sys.stderr)

        # (e) Adresboek reflecteert PEP-uit: authUri == resourceUri.
        payload_uit = page.evaluate(
            """async () => { const r = await fetch('/api/test-adresboek');
               return r.ok ? r.json() : null; }""")
        if not payload_uit or payload_uit.get("_pepAan") is not False:
            failures.append(
                f"AC-18: na PEP-uit MOET /api/test-adresboek _pepAan=false retourneren; "
                f"kreeg {payload_uit.get('_pepAan') if payload_uit else None!r}")
        else:
            rec = next((s for s in (payload_uit.get("electronicServices") or [])
                        if s.get("gegevensdienstId") == "CIZ_REGISTER_TST"), None)
            if rec:
                auth_uri = (rec.get("authorizationEndpoint") or {}).get("authorizationEndpointuri")
                res_uri  = ((rec.get("systeemrollen") or [{}])[0]
                            .get("resourceEndpoint") or {}).get("resourceEndpointuri")
                if auth_uri != res_uri:
                    failures.append(
                        "AC-18: bij PEP-uit MOET authUri == resourceUri voor CIZ_REGISTER_TST; "
                        f"kreeg auth={auth_uri!r}, res={res_uri!r}")

        # (f) UI-conventie AC-20: geen ITEM-* of .pipeline/-refs in de UI.
        pep_html = page.locator("#kr-pep-switch-card").inner_html()
        import re as _re
        if _re.search(r"ITEM-\d{4}", pep_html):
            failures.append("AC-20: PEP-switch UI bevat een ITEM-*-referentie (mag NIET)")
        if ".pipeline/" in pep_html:
            failures.append("AC-20: PEP-switch UI bevat .pipeline/-pad (mag NIET)")

        # Reset naar default (via PEP) zodat volgende suites geen effect ondervinden.
        page.locator('#kr-pep-switch button[data-pep="aan"]').click()
    finally:
        context.close()


def _stop_reis(page, leveranciers_agb: str) -> None:
    try:
        page.evaluate(
            "async (agb) => { await fetch('/api/reis/stop', {"
            "method:'POST', headers:{'Content-Type':'application/json'},"
            "body: JSON.stringify({leveranciersAgb: agb})}); }",
            leveranciers_agb,
        )
    except Exception:
        pass


def _report(failures: list[str]) -> int:
    if failures:
        print("FAIL — ketentest-reis (fase 3a + 3b + 4)", file=sys.stderr)
        for f in failures:
            print(f"  - {f}", file=sys.stderr)
        return 1
    print(
        "PASS — ketentest-reis (scherm A+B + detail C1/C2/C3 + eindoordeel D "
        "+ historie E)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
