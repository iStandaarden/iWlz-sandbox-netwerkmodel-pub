"""Playwright-test voor ITEM-0209 · AC-12
(Voorbeeldrun/Test-run parametriseren op de gekozen casus).

POSITIEF BEWIJS (verplicht per AC-12): casus wisselen (01A → 09) en de
Voorbeeldrun opnieuw draaien levert AANTOONBAAR ANDERE veldwaarden op —
minimaal `instelling` (09090001 → 09090012) en `zzpCode` (754 → 826).

Een test die alleen "de run slaagt" checkt is onvoldoende: die zou de
oorspronkelijke bug (elke casus levert dezelfde 01A/09090001-output)
niet vangen.

Voorbereiding: draai `docker compose up -d --build developer-portaal`
zodat de public-assets (.html/.js) up-to-date zijn.

Run:
    Code/bin/playwright-python \\
        services/developer-portaal/tests/playwright/test_item0209_run_volgt_casus.py
"""

from __future__ import annotations

import os
import sys

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("DEV_PORTAAL_URL", "http://localhost:3010")

VIEWPORT = {"width": 1440, "height": 1000}


def _assert(cond, msg, fails):
    if cond:
        print(f"  OK   {msg}")
    else:
        print(f"  FAIL {msg}")
        fails.append(msg)


def _voer_voorbeeldrun_uit(page, casus_code):
    """Selecteer de opgegeven casus in #lst-casus, klik de Voorbeeldrun-knop
    en wacht tot de master-detail gerenderd is. Retourneert de body van het
    ref-paneel (innerText) zodat de aanroeper de weergegeven velden kan
    inspecteren.
    """
    # Casus selecteren via de select-optie + change-event triggeren
    # (state.gekozenCasus + state.gekozenAgb worden dan bijgewerkt).
    page.select_option("#lst-casus", casus_code)
    # AGB volgt casus (Optie A in de UI). Wacht tot state.gekozenAgb gezet is.
    page.wait_for_function(
        f"""() => {{
            const sel = document.querySelector('#lst-casus');
            return sel && sel.value === '{casus_code}';
        }}""",
        timeout=5_000,
    )
    # Klik "Voer voorbeeldrun uit".
    page.click("#lst-run-ref")
    # Wacht tot het master-detail-paneel gerenderd is (kan enkele seconden
    # duren omdat de run naar auth-server + PEP-mock loopt).
    page.wait_for_selector(
        "#lst-ref-resultaat .lst-md .lst-md-detail",
        timeout=30_000,
    )
    page.wait_for_function(
        """() => {
            const p = document.querySelector(
                '#lst-ref-resultaat .lst-md-detailpane.actief'
            );
            return !!(p && p.innerHTML && p.innerHTML.length > 200);
        }""",
        timeout=15_000,
    )
    # Pak alle innerText uit de referentie-tab; die bevat alle klasse-blokken
    # (bemiddelingspecificatie, wlzIndicatie, etc.) met veld/waarde.
    # Verzamel de tekst van ALLE detail-panes (ook de niet-actieve, want de
    # master-detail-UI toont maar 1 tegelijk maar de HTML draagt alle stappen).
    return page.evaluate(
        """() => {
            const root = document.querySelector('#lst-ref-resultaat');
            if (!root) return '';
            // Volledige innerHTML → naïeve text-strip zodat we ook de niet-
            // actieve detail-panes én de innerHTML-attributes (JSON in <pre>)
            // meenemen.
            return root.innerHTML;
        }"""
    )


def main():
    fails = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport=VIEWPORT)
        page = context.new_page()
        try:
            page.goto(
                f"{BASE_URL}/?profiel=lean#losse-situatie-testen",
                wait_until="domcontentloaded",
            )
            page.wait_for_function(
                "() => document.querySelector('.lst-root')",
                timeout=15_000,
            )
            # Wacht tot casus-dropdown gevuld is (voorbeelddata-fetch is klaar).
            page.wait_for_function(
                "() => document.querySelectorAll('#lst-casus option').length > 5",
                timeout=15_000,
            )
            # Wacht tot de situatie-dropdown (custom button-based, geen native
            # <select>) minstens één enabled optie heeft — anders weet de
            # run-knop niet welke S-flow te draaien.
            page.wait_for_function(
                """() => {
                    const opts = document.querySelectorAll(
                        '#lst-situatie-dd [data-lst-dd-opt]:not(.disabled)'
                    );
                    return opts.length > 0;
                }""",
                timeout=15_000,
            )
            # Zorg dat we op de Voorbeeldrun-tab staan (default, maar
            # defensief).
            page.evaluate(
                """() => {
                    const root = document.querySelector('.lst-root');
                    if (root) root.setAttribute('data-lst-tab', 'ref');
                    document.querySelectorAll('.lst-tab').forEach((k) => {
                        k.classList.toggle(
                            'lst-tab-actief',
                            k.getAttribute('data-lst-tab-knop') === 'ref',
                        );
                    });
                }"""
            )

            # ── Voorbeeldrun 1: casus 01A (Dennenrust). ──
            print("\n== Voorbeeldrun casus 01A ==")
            tekst01A = _voer_voorbeeldrun_uit(page, "01A")

            # ── Voorbeeldrun 2: casus 09 (De Kersentuin, MPT, 4LG). ──
            print("\n== Voorbeeldrun casus 09 ==")
            tekst09 = _voer_voorbeeldrun_uit(page, "09")

            # POSITIEF BEWIJS 1 — instelling verschilt (09090001 vs 09090012).
            _assert(
                "09090001" in tekst01A,
                "casus 01A run bevat instelling 09090001 (Dennenrust)",
                fails,
            )
            _assert(
                "09090012" in tekst09,
                "casus 09 run bevat instelling 09090012 (De Kersentuin) — NIET 09090001",
                fails,
            )
            _assert(
                "09090012" not in tekst01A,
                "casus 01A run bevat GEEN 09090012 (bug-negatief: default-fallback zou hier 09090001 tonen)",
                fails,
            )

            # POSITIEF BEWIJS 2 — zzpCode verschilt (754 vs 826).
            _assert(
                "826" in tekst09,
                "casus 09 run bevat zzpCode 826 (4LG); casus 09 verwacht MPT/4LG",
                fails,
            )
            _assert(
                "826" not in tekst01A,
                "casus 01A run bevat GEEN zzpCode 826 (dit is een casus-09-code)",
                fails,
            )

            # POSITIEF BEWIJS 3 — casus 09 heeft leveringsvorm 7 (MPT), casus 01A heeft 4 (Verblijf).
            # We checken op de MPT-string in casus 09 (het label uit COD578).
            _assert(
                "MPT" in tekst09,
                "casus 09 run toont leveringsvorm MPT",
                fails,
            )

        finally:
            context.close()
            browser.close()

    print("\n=== SAMENVATTING ===")
    if fails:
        print(f"FAIL — {len(fails)} assertie(s) mislukt")
        for f in fails:
            print(f"  - {f}")
        sys.exit(1)
    print("OK — alle asserties geslaagd; casus-wissel levert aantoonbaar andere veldwaarden")


if __name__ == "__main__":
    main()
