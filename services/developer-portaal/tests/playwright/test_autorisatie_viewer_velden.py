"""Playwright-functionele test voor ITEM-0063: autorisatie-viewer toont velden.

Verifieert AC15: opent de autorisatie-viewer-pagina, selecteert BRA0001, en
controleert dat er ten minste een type/veld-rij wordt getoond met "BRA0001"
in de regelset.

Run:
    Code/bin/playwright-python services/developer-portaal/tests/playwright/test_autorisatie_viewer_velden.py
"""

import os
import sys

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("DEV_PORTAAL_URL", "http://localhost:3010")


def main() -> int:
    failures: list[str] = []

    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context()
        page = context.new_page()

        # Open de viewer direct via hash-route.
        page.goto(f"{BASE_URL}/#autorisatie-viewer", wait_until="domcontentloaded")

        # Wacht tot de regellijst gerenderd is en BRA0001 zichtbaar is.
        try:
            page.wait_for_selector('.av-rule-item[data-code="BRA0001"]', timeout=10000)
        except Exception as e:
            failures.append(f"BRA0001-item niet gevonden in regellijst: {e}")
            browser.close()
            return _report(failures)

        # Klik BRA0001.
        page.click('.av-rule-item[data-code="BRA0001"]')

        # Wacht tot de Implementatie-tab actief is en de container gevuld
        # raakt met ten minste een veld-card.
        try:
            page.wait_for_selector(
                "#av-veldautz-container .card",
                timeout=10000,
            )
        except Exception as e:
            failures.append(f"Geen veld-card verschenen na klik BRA0001: {e}")
            browser.close()
            return _report(failures)

        # Tel rijen en verifieer dat ten minste een rule-badge "BRA0001" voorkomt.
        veld_cards = page.locator("#av-veldautz-container .card").count()
        if veld_cards < 1:
            failures.append(f"Verwachtte >=1 veld-card; gevonden: {veld_cards}")

        bra0001_badges = page.locator(
            "#av-veldautz-container .badge.badge-indigo:has-text('BRA0001')"
        ).count()
        if bra0001_badges < 1:
            failures.append(
                f"Verwachtte >=1 BRA0001-badge in veld-container; gevonden: {bra0001_badges}"
            )

        # Verifieer dat de quick-facts-PIP-pill is gevuld (PIP nee voor BRA0001).
        pip_pill_text = page.locator("#av-qf-pip-pill").inner_text()
        if "PIP" not in pip_pill_text:
            failures.append(f"PIP-pill toont onverwachte tekst: {pip_pill_text!r}")

        # Verifieer dat de oude rego-editor-elementen niet meer aanwezig zijn.
        legacy = page.locator("#av-rego-sections").count()
        if legacy != 0:
            failures.append(
                f"Oude #av-rego-sections-container nog aanwezig (count={legacy})"
            )

        browser.close()

    return _report(failures)


def _report(failures: list[str]) -> int:
    if failures:
        print("FAIL — autorisatie-viewer veld-test", file=sys.stderr)
        for f in failures:
            print(f"  - {f}", file=sys.stderr)
        return 1
    print("PASS — autorisatie-viewer toont BRA0001-velden")
    return 0


if __name__ == "__main__":
    sys.exit(main())
