"""Playwright-functionele test voor ITEM-0208 · AC-6
(losse-situatie-testen — Voorbeeldrun master-detail: detailpaneel scrolt
als de inhoud langer is dan de beschikbare hoogte).

POSITIEVE RUNTIME-ASSERTIE (per ticket verplicht):
    - `.lst-md-detail`.scrollHeight > `.lst-md-detail`.clientHeight
    - Echte muiswiel-scroll (mouse.wheel) verandert scrollTop van 0 naar > 0
    - De stappen-kolom (`.lst-md-nav`) blijft zichtbaar

Verboden als bewijs: `scroll_to`, `scrollIntoView`, `scrollTop = N`. Die
werken ook binnen een `overflow: hidden`-element en bewijzen niets over
feitelijke scroll-baarheid.

BELANGRIJK: draai VOOR deze test `docker compose up -d --build
developer-portaal`. Public-assets (.html/.js/.css) zijn pas na rebuild
zichtbaar (portaal-conventie).

Run:
    Code/bin/playwright-python \\
        services/developer-portaal/tests/playwright/test_item0208_voorbeeldrun_scroll.py
"""

from __future__ import annotations

import os
import sys

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("DEV_PORTAAL_URL", "http://localhost:3010")

# Viewport groot genoeg dat het detail-paneel een duidelijke pixel-hoogte
# heeft (>= ~200px) zodat mouse.wheel gegarandeerd een muispositie binnen
# het paneel raakt. De content (klasse-veldtabel + zes technische secties)
# is ruim langer dan de paneel-hoogte, dus scrollHeight > clientHeight
# blijft altijd waar.
VIEWPORT = {"width": 1280, "height": 900}


def _assert(cond, msg, fails):
    if cond:
        print(f"  OK   {msg}")
    else:
        print(f"  FAIL {msg}")
        fails.append(msg)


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
            # Wacht tot de losse-situatie-root gerenderd is en de casus-opties gevuld.
            page.wait_for_function(
                "() => document.querySelector('.lst-root')",
                timeout=15_000,
            )
            page.wait_for_function(
                "() => document.querySelectorAll('#lst-casus option').length > 1",
                timeout=15_000,
            )

            # Default: tab is 'ref' (Voorbeeldrun). Zorg dat we op die tab staan.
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

            # Klik op "Voer voorbeeldrun uit". Die triggert de referentie-runner
            # (S1-NIEUWE-TOEWIJZING is de default), wat de master-detail
            # oplevert met notificatie + raadpleeg-stap.
            page.click("#lst-run-ref")

            # Wacht tot de master-detail-layout gerenderd is.
            page.wait_for_selector(
                "#lst-ref-resultaat .lst-md .lst-md-detail",
                timeout=20_000,
            )
            # Wacht tot er ten minste één detail-pane actief is (rendering klaar).
            page.wait_for_function(
                """() => {
                    const p = document.querySelector(
                        '#lst-ref-resultaat .lst-md-detailpane.actief'
                    );
                    return !!(p && p.innerHTML && p.innerHTML.length > 200);
                }""",
                timeout=15_000,
            )

            # POSITIEF RUNTIME-BEWIJS 1 — scrollHeight > clientHeight.
            metingen = page.evaluate(
                """() => {
                    const detail = document.querySelector(
                        '#lst-ref-resultaat .lst-md-detail'
                    );
                    const nav = document.querySelector(
                        '#lst-ref-resultaat .lst-md-nav'
                    );
                    const cs = detail
                        ? getComputedStyle(detail) : null;
                    return {
                        scrollH:   detail ? detail.scrollHeight : 0,
                        clientH:   detail ? detail.clientHeight : 0,
                        overflowY: cs ? cs.overflowY : '',
                        navBounds: nav ? nav.getBoundingClientRect().width : 0,
                    };
                }"""
            )
            print(f"\nMetingen VOOR wheel: {metingen}")
            _assert(
                metingen["overflowY"] in ("auto", "scroll"),
                f"AC-6: .lst-md-detail heeft overflow-y='{metingen['overflowY']}' "
                f"(verwacht 'auto' of 'scroll')",
                fails,
            )
            _assert(
                metingen["scrollH"] > metingen["clientH"],
                f"AC-6: .lst-md-detail.scrollHeight ({metingen['scrollH']}px) > "
                f"clientHeight ({metingen['clientH']}px) — inhoud is langer dan het paneel",
                fails,
            )
            _assert(
                metingen["navBounds"] > 0,
                f"AC-6 (nav zichtbaar): .lst-md-nav breedte {metingen['navBounds']}px > 0",
                fails,
            )

            # POSITIEF RUNTIME-BEWIJS 2 — echte muiswiel-scroll verhoogt scrollTop.
            # Bepaal een pixel BINNEN het detail-paneel voor mouse.wheel.
            box = page.evaluate(
                """() => {
                    const d = document.querySelector(
                        '#lst-ref-resultaat .lst-md-detail'
                    );
                    if (!d) return null;
                    const r = d.getBoundingClientRect();
                    return {
                        x: r.left + r.width / 2,
                        y: r.top + r.height / 2,
                    };
                }"""
            )
            if not box:
                _assert(False, "kon geen bounding box voor .lst-md-detail vinden", fails)
            else:
                page.mouse.move(box["x"], box["y"])
                # Grote wheel-stap zodat scrollTop gegarandeerd verandert.
                page.mouse.wheel(0, 400)
                # Geen page.wait_for_timeout hier — mouse.wheel is synchroon voor
                # scroll van overflow-elementen; polling in wait_for_function
                # dekt eventuele frame-latency.
                page.wait_for_function(
                    """() => {
                        const d = document.querySelector(
                            '#lst-ref-resultaat .lst-md-detail'
                        );
                        return d && d.scrollTop > 0;
                    }""",
                    timeout=3_000,
                )
                na = page.evaluate(
                    """() => {
                        const d = document.querySelector(
                            '#lst-ref-resultaat .lst-md-detail'
                        );
                        return d ? d.scrollTop : -1;
                    }"""
                )
                print(f"scrollTop NA wheel: {na}")
                _assert(
                    na > 0,
                    f"AC-6: scrollTop veranderde van 0 naar {na} na mouse.wheel(0, 400) "
                    f"— echte muiswiel-scroll werkt",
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
    print("OK — alle asserties geslaagd")


if __name__ == "__main__":
    main()
