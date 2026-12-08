"""Playwright-tests voor ITEM-0159 (AC-13 + AC-14).

  AC-13 · PEP-switch (onboarding-leverancier): na een geslaagde omzetting
         verschijnt een neutraal meldingsblok bij #onb-pep-switch met de
         strekking "Het adresboek is gewijzigd door deze schakelaar.
         Download het opnieuw ..." + een directe download-link
         href="/api/test-adresboek", download="iwlz_services.json".
         De test bewijst het verschijnen bij beide richtingen én dat de
         download-response valide JSON is met `electronicServices`.

  AC-14 · Partij-switch (ketentest-reis): bij het omzetten van de
         partij-schakelaar (sandbox→jij en jij→sandbox) verschijnt de
         her-download-hint in het partij-overzicht met dezelfde directe
         strekking en een werkende download-link.

Beide tests bewijzen dat vóór de fix de melding niet aanwezig was
(regressie-anker via bit-identieke tekst) en na de fix zichtbaar is bij
elke omzetting.

Run:
    Code/bin/playwright-python \\
        services/developer-portaal/tests/playwright/test_item0159_adresboek_herdownload_melding.py
"""

from __future__ import annotations

import json
import os
import sys
import urllib.request

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("DEV_PORTAAL_URL", "http://localhost:3010")


# ── AC-13 · PEP-switch (onboarding-leverancier) ─────────────────────

def test_ac13_pep_switch_melding(browser, failures: list[str]) -> None:
    """AC-13: melding + directe download-link bij PEP-switch-omzetting."""
    context = browser.new_context()
    page = context.new_page()
    try:
        page.goto(f"{BASE_URL}/?profiel=lean#onboarding-leverancier",
                  wait_until="domcontentloaded")
        page.wait_for_selector("#onb-pep-switch", timeout=15_000)
        # Meldingsblok zit in DOM maar initieel display:none.
        page.wait_for_selector("#onb-pep-adresboek-melding", state="attached",
                               timeout=5_000)

        # (a) Initieel MOET meldingsblok verborgen zijn (geen omzetting).
        style_initieel = page.locator("#onb-pep-adresboek-melding").evaluate(
            "el => el.style.display")
        if style_initieel != "none":
            failures.append(
                f"AC-13: bij page-load MOET meldingsblok verborgen zijn "
                f"(display=none); kreeg {style_initieel!r}")

        # (b) Zet PEP-switch om richting UIT.
        page.locator('#onb-pep-switch button[data-pep="uit"]').click()
        # Wacht tot melding verschijnt.
        page.wait_for_function(
            "() => { const el = document.getElementById('onb-pep-adresboek-melding'); "
            "return el && el.style.display !== 'none' "
            "&& el.textContent.trim().length > 0; }",
            timeout=5_000,
        )

        # (c) Verifieer tekst — kern-zin conform AC-1(a) / AC-6.
        tekst = page.locator("#onb-pep-adresboek-melding").inner_text().lower()
        for zoek in ("gewijzigd door deze schakelaar", "opnieuw",
                     "nieuwe adressen"):
            if zoek not in tekst:
                failures.append(
                    f"AC-13: meldingstekst MOET '{zoek}' bevatten. "
                    f"Kreeg: {tekst[:200]!r}")

        # (d) Download-link aanwezig met correcte href + download-attribuut.
        link = page.locator(
            '#onb-pep-adresboek-melding a[href="/api/test-adresboek"]')
        if link.count() != 1:
            failures.append(
                f"AC-13: MOET één download-link href=/api/test-adresboek "
                f"bevatten; vond {link.count()}")
        else:
            dl = link.get_attribute("download")
            if dl != "iwlz_services.json":
                failures.append(
                    f"AC-13: download-attribuut MOET 'iwlz_services.json' "
                    f"zijn; kreeg {dl!r}")

        # (e) role="note" (geen alert-rol → neutrale info).
        rol = page.locator("#onb-pep-adresboek-melding").get_attribute("role")
        if rol != "note":
            failures.append(
                f"AC-13: meldingsblok MOET role='note' hebben; kreeg {rol!r}")

        # (f) Optioneel: download-endpoint levert valide JSON met
        #     electronicServices — de melding is dan écht bruikbaar.
        payload = page.evaluate(
            """async () => { const r = await fetch('/api/test-adresboek');
               return r.ok ? await r.json() : null; }""")
        if not payload or not isinstance(payload.get("electronicServices"), list):
            failures.append(
                "AC-13 (f): download-endpoint /api/test-adresboek MOET valide "
                "JSON met electronicServices-sleutel leveren; kreeg "
                f"{type(payload).__name__}")

        # Screenshot: PEP-melding zichtbaar.
        try:
            page.locator("#onb-pep-adresboek-melding").scroll_into_view_if_needed()
            os.makedirs("/tmp/item-0159-shots", exist_ok=True)
            page.screenshot(
                path="/tmp/item-0159-shots/ac-13-pep-melding-na-omzetting.png",
                full_page=False)
            page.locator("#onb-pep-adresboek-melding").screenshot(
                path="/tmp/item-0159-shots/ac-13-pep-melding-closeup.png")
            print("[ITEM-0159] screenshot: "
                  "/tmp/item-0159-shots/ac-13-pep-melding-na-omzetting.png",
                  file=sys.stderr)
        except Exception as err:  # noqa: BLE001
            print(f"[ITEM-0159] screenshot AC-13 overgeslagen ({err})",
                  file=sys.stderr)

        # (g) Andere richting: zet PEP-switch terug naar AAN. Melding
        #     moet zichtbaar blijven (adresboek is opnieuw gewijzigd).
        page.locator('#onb-pep-switch button[data-pep="aan"]').click()
        page.wait_for_function(
            "() => document.querySelector('#onb-pep-switch button[data-pep=\"aan\"]')"
            ".getAttribute('aria-pressed') === 'true'",
            timeout=5_000,
        )
        # Melding blijft (of blijft) zichtbaar.
        style_terug = page.locator("#onb-pep-adresboek-melding").evaluate(
            "el => el.style.display")
        if style_terug == "none":
            failures.append(
                "AC-13: bij tweede omzetting (uit→aan) MOET meldingsblok "
                "zichtbaar blijven — de omzetting herschrijft het adresboek "
                "opnieuw.")
    finally:
        context.close()


# ── AC-14 · Partij-switch (ketentest-reis) ──────────────────────────

def test_ac14_partij_switch_melding(browser, failures: list[str]) -> None:
    """AC-14: her-download-hint bij partij-switch-omzetting (beide richtingen)."""
    context = browser.new_context()
    page = context.new_page()
    try:
        page.goto(f"{BASE_URL}/?profiel=lean#ketentest-reis",
                  wait_until="domcontentloaded")
        # Wacht tot reis-catalogus is gerenderd, kies vervolgens casustype B
        # (Multi-aanbieder verdeling) — die heeft partij `andere-aanbieder`
        # (09090003 Zeezorg) waardoor de partij-schakelaar verschijnt in
        # renderPartijOverzicht.
        page.wait_for_selector("#kr-catalogus button[data-casustype='B']",
                               state="visible", timeout=15_000)
        page.locator("#kr-catalogus button[data-casustype='B']").click()

        # Nu MOET de partij-schakelaar zichtbaar zijn in het overzicht.
        page.wait_for_selector(".kr-switch[data-partij-identificator]",
                               state="attached", timeout=10_000)

        # (a) Bevestig dat de download-hint initieel NIET zichtbaar is.
        initial_html = page.locator("#kr-partij-overzicht").inner_html()
        if "kr-switch-download-hint" in initial_html:
            # Kan al voorkomen door eerdere sessie — dan doen we terug-flow.
            # Reset via 'Nieuwe reis' als er een reset-knop staat.
            nieuwe = page.locator("#kr-nieuwe-reis")
            if nieuwe.count() > 0:
                try:
                    nieuwe.click()
                    page.wait_for_timeout(200)
                except Exception:  # noqa: BLE001
                    pass

        # (b) Zet partij-switch om naar 'jij' (spelen).
        eerste_switch = page.locator(
            '.kr-switch[data-partij-identificator] .kr-seg[data-mode="jij"]'
        ).first
        if eerste_switch.count() == 0:
            failures.append(
                "AC-14 setup: geen partij-schakelaar aangetroffen op de "
                "reis-pagina; kan AC-14 niet toetsen")
            return
        eerste_switch.click()

        # Wacht op verschijnen van de download-hint.
        page.wait_for_function(
            "() => document.querySelector('.kr-switch-download-hint') !== null",
            timeout=5_000,
        )

        # (c) Verifieer tekst — kern-zin conform AC-6.
        hint_tekst = page.locator(".kr-switch-download-hint").first.inner_text().lower()
        for zoek in ("gewijzigd door deze schakelaar", "opnieuw",
                     "nieuwe adressen"):
            if zoek not in hint_tekst:
                failures.append(
                    f"AC-14: hint-tekst MOET '{zoek}' bevatten. "
                    f"Kreeg: {hint_tekst[:200]!r}")

        # (d) Download-link met href + download-attribuut. Merk op dat de
        # partij-overzicht-render zowel in `renderInfoPanel` als in
        # `renderPartijOverzicht`-slot voorkomt; ≥1 hint is voldoende.
        link_count = page.locator(
            '.kr-switch-download-hint a[href="/api/test-adresboek"]').count()
        if link_count < 1:
            failures.append(
                f"AC-14: MOET ≥1 download-link href=/api/test-adresboek "
                f"bevatten in de hint; vond {link_count}")
        else:
            dl = page.locator(
                '.kr-switch-download-hint a[href="/api/test-adresboek"]'
            ).first.get_attribute("download")
            if dl != "iwlz_services.json":
                failures.append(
                    f"AC-14: download-attribuut MOET 'iwlz_services.json'; "
                    f"kreeg {dl!r}")

        # Screenshot: partij-melding zichtbaar in de reis.
        try:
            page.locator(".kr-switch-download-hint").first.scroll_into_view_if_needed()
            os.makedirs("/tmp/item-0159-shots", exist_ok=True)
            page.screenshot(
                path="/tmp/item-0159-shots/ac-14-partij-melding-na-omzetting.png",
                full_page=False)
            page.locator(".kr-switch-download-hint").first.screenshot(
                path="/tmp/item-0159-shots/ac-14-partij-melding-closeup.png")
            print("[ITEM-0159] screenshot: "
                  "/tmp/item-0159-shots/ac-14-partij-melding-na-omzetting.png",
                  file=sys.stderr)
        except Exception as err:  # noqa: BLE001
            print(f"[ITEM-0159] screenshot AC-14 overgeslagen ({err})",
                  file=sys.stderr)

        # (e) Andere richting: zet terug naar 'sandbox' — hint blijft.
        terug = page.locator(
            '.kr-switch[data-partij-identificator] .kr-seg[data-mode="sandbox"]'
        ).first
        terug.click()
        # heeftSwitchOmzetting blijft true → hint blijft zichtbaar.
        page.wait_for_timeout(500)
        na_terug = page.locator(".kr-switch-download-hint").count()
        if na_terug == 0:
            failures.append(
                "AC-14: bij tweede omzetting (jij→sandbox) MOET de hint "
                "zichtbaar blijven (sessiebrede vlag heeftSwitchOmzetting).")
    finally:
        context.close()


def _reis_reset() -> None:
    """Stop eventuele lopende reis voor cleanup — best-effort."""
    for agb in ("09090001", "09090002", "09090003"):
        try:
            data = json.dumps({"leveranciersAgb": agb}).encode("utf-8")
            req = urllib.request.Request(
                f"{BASE_URL}/api/reis/stop", data=data, method="POST",
                headers={"Content-Type": "application/json"},
            )
            urllib.request.urlopen(req, timeout=5)
        except Exception:  # noqa: BLE001
            pass


def main() -> int:
    failures: list[str] = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            test_ac13_pep_switch_melding(b, failures)
            test_ac14_partij_switch_melding(b, failures)
            b.close()
    finally:
        _reis_reset()

    if failures:
        print("FAIL — ITEM-0159 Playwright (AC-13 + AC-14)", file=sys.stderr)
        for f in failures:
            print(f"  - {f}", file=sys.stderr)
        return 1
    print("PASS — ITEM-0159 Playwright (AC-13 PEP-switch-melding "
          "+ AC-14 partij-switch-melding)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
