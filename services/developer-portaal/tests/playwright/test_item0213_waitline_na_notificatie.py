"""Playwright-e2e-test voor ITEM-0213 — wachtregel update na eerste notificatie.

Verifieert dat:
  AC-1 Bij sessiestart toont de waitline de originele "Wachten..."-tekst + spinner.
  AC-1 Na binnenkomst van een notificatie verdwijnt de "Wachten..."-tekst en spinner.
  AC-7 De .lst-console-waitline bevat geen <span class="spinner"> meer na een resultaat.
  AC-3 De nieuwe waitline-tekst geeft aan dat de sessie doorloopt (bevestigende tekst).
  AC-6 #lst-test-resultaat is nog gevuld na de waitline-update (body is niet herschreven).
  AC-2 Bij een tweede notificatie gaat de kop naar "#2" en blijft de waitline stabiel.
  AC-5 Bij sessiestart (vóór eerste resultaat) zijn de originele tekst + spinner zichtbaar.

Aanpak:
  - Navigeer naar losse-situatie-testen met profiel=lean.
  - Selecteer bronhouder-flow S8-LEVERING-START.
  - Schakel naar de "Test met mijn software"-tab.
  - Start de luistersessie via de UI-knop.
  - Verifieer de initiële waitline-toestand (AC-5).
  - Stuur een echte notificatie naar /api/bronhouder/ontvang-notificatie.
  - Wacht tot de poll de wijziging oppikt en de waitline zich bijwerkt.
  - Asserteer alle AC's.
  - Stuur een tweede notificatie en verifieer teller + stabiele waitline (AC-2).

Voorbereiding: docker compose up -d --build developer-portaal
Run: Code/bin/playwright-python \\
     services/developer-portaal/tests/playwright/test_item0213_waitline_na_notificatie.py
"""
from __future__ import annotations

import os
import sys
import time
import json
import urllib.request

BASE_URL = os.environ.get("DEV_PORTAAL_URL", "http://localhost:3010")
VIEWPORT  = {"width": 1440, "height": 900}

# AGB en notificatie-payload voor S8-LEVERING-START (NIEUWE_LEVERINGPERIODE_ZORGKANTOOR).
# UUID-achtige IDs zijn nep maar het gaat om de UI-weergave; de raadpleger
# mag falen (AFGEKEURD), dat is het "mis-pad" dat ook de waitline bijwerkt.
TEST_AGB = "09090001"
TEST_UZOVI = "1234"
TEST_LEVERING_ID = "aabb0001-0000-0000-0000-000000000001"
TEST_LP_ID       = "ccdd0001-0000-0000-0000-000000000001"

NOTIF_PAYLOAD = {
    "eventType": "NIEUWE_LEVERINGPERIODE_ZORGKANTOOR",
    "afzenderIDType": "AGB",
    "afzenderID": TEST_AGB,
    "ontvangerIDType": "UZOVI",
    "ontvangerID": TEST_UZOVI,
    "subjectList": [
        {
            "subject": f"Levering/{TEST_LEVERING_ID}",
            "recordID": f"Leveringperiode/{TEST_LP_ID}",
        }
    ],
}

# Tweede notificatie met licht andere IDs zodat de buffer een nieuwe entry
# registreert.
TEST_LP_ID_2 = "ccdd0002-0000-0000-0000-000000000002"
NOTIF_PAYLOAD_2 = {
    "eventType": "NIEUWE_LEVERINGPERIODE_ZORGKANTOOR",
    "afzenderIDType": "AGB",
    "afzenderID": TEST_AGB,
    "ontvangerIDType": "UZOVI",
    "ontvangerID": TEST_UZOVI,
    "subjectList": [
        {
            "subject": f"Levering/{TEST_LEVERING_ID}",
            "recordID": f"Leveringperiode/{TEST_LP_ID_2}",
        }
    ],
}


def _assert(cond, msg, fails):
    if cond:
        print(f"  OK   {msg}")
    else:
        print(f"  FAIL {msg}")
        fails.append(msg)


def _stop_sessie_via_api(agb=TEST_AGB):
    """Stop een eventuele luister-sessie via de backend-API (opruimen)."""
    try:
        data = json.dumps({"agb": agb}).encode()
        req  = urllib.request.Request(
            f"{BASE_URL}/api/bronhouder/luister/stop",
            data=data,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        urllib.request.urlopen(req, timeout=5)
    except Exception:
        pass


def _stuur_notificatie(payload):
    """Stuur payload naar /api/bronhouder/ontvang-notificatie en geef de response terug."""
    data = json.dumps(payload).encode()
    req  = urllib.request.Request(
        f"{BASE_URL}/api/bronhouder/ontvang-notificatie",
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    resp = urllib.request.urlopen(req, timeout=10)
    return json.loads(resp.read())


def _wacht_op_ui(page):
    """Wacht tot de losse-situatie-pagina volledig geladen is."""
    page.wait_for_function(
        "() => document.querySelector('.lst-root')",
        timeout=15_000,
    )
    page.wait_for_function(
        "() => document.querySelectorAll('#lst-casus option').length > 5",
        timeout=15_000,
    )
    page.wait_for_function(
        """() => {
            const opts = document.querySelectorAll(
                '#lst-situatie-dd [data-lst-dd-opt]:not(.disabled)'
            );
            return opts.length > 0;
        }""",
        timeout=15_000,
    )


def _kies_situatie_via_dropdown(page, flow_id):
    """Selecteer een situatie in de custom dropdown via data-flow-id."""
    huidig = page.evaluate(
        """() => {
            const sel = document.querySelector('#lst-situatie-dd .lst-dd-opt.sel');
            return sel ? sel.getAttribute('data-flow-id') : null;
        }"""
    )
    if huidig == flow_id:
        return
    page.evaluate(
        """() => {
            const dd = document.querySelector('#lst-situatie-dd');
            if (dd) dd.classList.add('open');
        }"""
    )
    page.click(f"#lst-situatie-dd [data-lst-dd-opt][data-flow-id='{flow_id}']")
    page.wait_for_function(
        f"""() => {{
            const sel = document.querySelector(
                '#lst-situatie-dd [data-lst-dd-opt][data-flow-id="{flow_id}"]'
            );
            return sel && sel.classList.contains('sel');
        }}""",
        timeout=5_000,
    )


def _schakel_naar_tab(page, tab_id):
    """Schakel naar de gegeven tab ('ref' of 'test') via data-lst-tab-knop."""
    page.evaluate(
        f"""() => {{
            const root = document.querySelector('.lst-root');
            if (root) root.setAttribute('data-lst-tab', '{tab_id}');
            document.querySelectorAll('.lst-tab').forEach((k) => {{
                k.classList.toggle(
                    'lst-tab-actief',
                    k.getAttribute('data-lst-tab-knop') === '{tab_id}',
                );
            }});
        }}"""
    )


def _wacht_op_waitline_update(page, afwezig_tekst="Wachten op je notificatie", timeout_ms=30_000):
    """Wacht tot de waitline-tekst veranderd is (oude tekst is weg)."""
    page.wait_for_function(
        f"""() => {{
            const wl = document.querySelector('#lst-console-body .lst-console-waitline');
            if (!wl) return false;
            return !wl.innerHTML.includes('{afwezig_tekst}');
        }}""",
        timeout=timeout_ms,
    )


def main():
    fails = []

    # Opruimen: stop eventuele sessie van een vorige testrun.
    _stop_sessie_via_api()

    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport=VIEWPORT)
        page    = context.new_page()

        try:
            # ── FASE 0: navigeer naar de losse-situatie-pagina ──────────────
            print("== FASE 0: pagina laden ==")
            page.goto(
                f"{BASE_URL}/?profiel=lean#losse-situatie-testen",
                wait_until="domcontentloaded",
            )
            _wacht_op_ui(page)

            # Kies bronhouder-flow S8-LEVERING-START.
            _kies_situatie_via_dropdown(page, "S8-LEVERING-START")

            # Schakel naar de test-tab.
            _schakel_naar_tab(page, "test")
            # Korte wacht zodat tab-render compleet is.
            page.wait_for_timeout(300)

            # ── FASE 1: start de luistersessie ──────────────────────────────
            print("== FASE 1: luistersessie starten ==")
            # Klik op de start-knop. Kan #lst-run-test zijn of .lst-run-test-btn.
            page.click("#lst-run-test")

            # Wacht tot de console-body een waitline bevat.
            page.wait_for_function(
                """() => {
                    const wl = document.querySelector(
                        '#lst-console-body .lst-console-waitline'
                    );
                    return !!wl;
                }""",
                timeout=10_000,
            )

            # AC-5 — vóór eerste resultaat: originele tekst + spinner aanwezig.
            initieel = page.evaluate(
                """() => {
                    const wl = document.querySelector(
                        '#lst-console-body .lst-console-waitline'
                    );
                    return wl ? wl.innerHTML : null;
                }"""
            )
            print(f"  Initiële waitline-innerHTML: {initieel!r}")
            _assert(
                initieel is not None and "Wachten op je notificatie" in initieel,
                "AC-5: vóór eerste resultaat staat 'Wachten op je notificatie' in waitline",
                fails,
            )
            _assert(
                initieel is not None and "spinner" in initieel,
                "AC-5: vóór eerste resultaat is de spinner-span aanwezig in waitline",
                fails,
            )

            # ── FASE 2: stuur eerste notificatie ────────────────────────────
            print("== FASE 2: eerste notificatie sturen ==")
            notif1_resp = _stuur_notificatie(NOTIF_PAYLOAD)
            print(f"  Notificatie 1 response: {notif1_resp}")
            _assert(
                "data" in notif1_resp and "zendNotificatie" in notif1_resp["data"],
                "Notificatie 1: endpoint retourneerde geldig zendNotificatie-ack",
                fails,
            )

            # ── FASE 3: wacht tot de poll de waitline bijwerkt ──────────────
            print("== FASE 3: wachten op waitline-update ==")
            _wacht_op_waitline_update(page, "Wachten op je notificatie", timeout_ms=30_000)

            waitline_na = page.evaluate(
                """() => {
                    const wl = document.querySelector(
                        '#lst-console-body .lst-console-waitline'
                    );
                    return wl ? wl.innerHTML : null;
                }"""
            )
            print(f"  Waitline na notificatie 1: {waitline_na!r}")

            # AC-1 — "Wachten..."-tekst verdwijnt.
            _assert(
                waitline_na is not None and "Wachten op je notificatie" not in waitline_na,
                "AC-1: 'Wachten op je notificatie' is NIET meer aanwezig in waitline",
                fails,
            )
            # AC-7 — geen spinner meer.
            _assert(
                waitline_na is not None and "spinner" not in waitline_na,
                "AC-7: <span class='spinner'> is NIET meer aanwezig in waitline (innerHTML-vervanging)",
                fails,
            )
            # AC-3 — doorlooptekst aanwezig.
            doorloop_tekst_aanwezig = waitline_na is not None and (
                "volgende notificatie" in waitline_na.lower()
                or "stop luisteren" in waitline_na.lower()
            )
            _assert(
                doorloop_tekst_aanwezig,
                "AC-3: waitline bevat tekst die aangeeft dat de sessie doorloopt "
                "('volgende notificatie' of 'Stop luisteren')",
                fails,
            )

            # AC-6 (regressie) — #lst-test-resultaat is nog gevuld.
            resultaat_gevuld = page.evaluate(
                """() => {
                    const el = document.getElementById('lst-test-resultaat');
                    return el ? el.innerHTML.trim().length > 0 : false;
                }"""
            )
            _assert(
                resultaat_gevuld,
                "AC-6 (regressie): #lst-test-resultaat is nog steeds gevuld "
                "(body is niet herschreven door waitline-update)",
                fails,
            )

            # Console-kop verifiëren: de sub-tekst bevat "notificatie #1".
            # De titel staat in #lst-luister-console .lst-console-titel;
            # de teller staat in de sub-tekst (.lst-console-sub).
            kop_tekst  = page.evaluate(
                """() => {
                    const el = document.querySelector(
                        '#lst-luister-console .lst-console-titel'
                    );
                    return el ? el.textContent.trim() : null;
                }"""
            )
            sub_tekst = page.evaluate(
                """() => {
                    const el = document.querySelector(
                        '#lst-luister-console .lst-console-sub'
                    );
                    return el ? el.textContent.trim() : null;
                }"""
            )
            print(f"  Console-titel na notificatie 1: {kop_tekst!r}")
            print(f"  Console-sub na notificatie 1:   {sub_tekst!r}")
            _assert(
                kop_tekst is not None and len(kop_tekst) > 0,
                f"Console-kop heeft een niet-lege titel na eerste notificatie; got: {kop_tekst!r}",
                fails,
            )
            _assert(
                sub_tekst is not None and "#1" in sub_tekst,
                f"Console-sub toont 'notificatie #1' na eerste notificatie; got: {sub_tekst!r}",
                fails,
            )

            # ── FASE 4: stuur tweede notificatie ────────────────────────────
            print("== FASE 4: tweede notificatie sturen ==")
            notif2_resp = _stuur_notificatie(NOTIF_PAYLOAD_2)
            print(f"  Notificatie 2 response: {notif2_resp}")
            _assert(
                "data" in notif2_resp and "zendNotificatie" in notif2_resp["data"],
                "Notificatie 2: endpoint retourneerde geldig zendNotificatie-ack",
                fails,
            )

            # Wacht tot de sub-tekst "#2" toont (poll heeft tweede notificatie
            # opgepikt).
            try:
                page.wait_for_function(
                    """() => {
                        const el = document.querySelector(
                            '#lst-luister-console .lst-console-sub'
                        );
                        return el && el.textContent.includes('#2');
                    }""",
                    timeout=30_000,
                )
            except Exception as exc:
                fails.append(f"AC-2: console-sub toont geen '#2' binnen 30s — {exc}")

            kop_na_2 = page.evaluate(
                """() => {
                    const el = document.querySelector(
                        '#lst-luister-console .lst-console-titel'
                    );
                    return el ? el.textContent.trim() : null;
                }"""
            )
            sub_na_2 = page.evaluate(
                """() => {
                    const el = document.querySelector(
                        '#lst-luister-console .lst-console-sub'
                    );
                    return el ? el.textContent.trim() : null;
                }"""
            )
            print(f"  Console-titel na notificatie 2: {kop_na_2!r}")
            print(f"  Console-sub na notificatie 2:   {sub_na_2!r}")
            _assert(
                sub_na_2 is not None and "#2" in sub_na_2,
                f"AC-2: sub toont '#2' na tweede notificatie; got: {sub_na_2!r}",
                fails,
            )

            # AC-2 — waitline behoudt de bevestigende tekst (geen terugval naar "Wachten").
            waitline_na_2 = page.evaluate(
                """() => {
                    const wl = document.querySelector(
                        '#lst-console-body .lst-console-waitline'
                    );
                    return wl ? wl.innerHTML : null;
                }"""
            )
            print(f"  Waitline na notificatie 2: {waitline_na_2!r}")
            _assert(
                waitline_na_2 is not None and "Wachten op je notificatie" not in waitline_na_2,
                "AC-2: na tweede notificatie geen terugval naar 'Wachten...' in waitline",
                fails,
            )
            _assert(
                waitline_na_2 is not None and "spinner" not in waitline_na_2,
                "AC-2: na tweede notificatie geen spinner-span aanwezig in waitline",
                fails,
            )

        finally:
            _stop_sessie_via_api()
            context.close()
            browser.close()

    print("\n=== SAMENVATTING ===")
    if fails:
        print(f"FAIL — {len(fails)} assertie(s) mislukt:")
        for f in fails:
            print(f"  - {f}")
        sys.exit(1)
    print("OK — alle asserties geslaagd; ITEM-0213 waitline-update werkt correct in de browser.")


if __name__ == "__main__":
    main()
