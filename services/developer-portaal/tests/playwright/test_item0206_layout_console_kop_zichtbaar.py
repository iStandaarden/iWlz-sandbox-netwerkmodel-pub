"""Playwright-functionele test voor ITEM-0206 · AC-3
(losse-situatie-testen — bug 1 layout: console-kop met start/stop-knop
altijd zichtbaar).

Verifieert positief, per gerenderd gedrag, dat:

    - #lst-luister-console.offsetHeight >= .lst-console-kop.offsetHeight
    - beide waarden zijn > 0 (de kop is daadwerkelijk zichtbaar)
    - het registreer-vak met een klasse-tabel gevuld is (zodat de layout-
      krimp echt wordt getriggerd; anders zou de test slagen ook zonder fix)

Verboden als bewijs (per ticket): `scroll_to`, `scrollIntoView`, `scrollTop`
— die kunnen scrollen forceren binnen een `overflow: hidden`-element en
zeggen niets over feitelijke zichtbaarheid van de kop.

BELANGRIJK: draai VOOR deze test `docker compose up -d --build
developer-portaal`. Public-assets (.html/.js/.css) zijn pas na rebuild
zichtbaar (portaal-conventie).

Run:
    Code/bin/playwright-python \\
        services/developer-portaal/tests/playwright/test_item0206_layout_console_kop_zichtbaar.py
"""

from __future__ import annotations

import os
import sys

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("DEV_PORTAAL_URL", "http://localhost:3010")
VIEWPORT = {"width": 1280, "height": 768}


def _assert(cond, msg, fails):
    if cond:
        print(f"  OK   {msg}")
    else:
        print(f"  FAIL {msg}")
        fails.append(msg)


def _forceer_onboard_en_bronhouder_flow(page):
    """Bypass de mode-store: seed state.agbs met een aangesloten AGB en
    forceer de aansluit-toestand + activeer een bronhouder-flow (S7-VERZOEK-ZK).
    Werkt zonder de mode-store te muteren (Playwright-test blijft data-veilig).
    """
    page.wait_for_function(
        "() => window._lstInitFn === undefined || document.querySelector('.lst-root')",
        timeout=10_000,
    )
    # Wacht tot state.data (voorbeelddata) geladen is — die is nodig voor
    # _klasseBlokkenVoorFlowId om records op te halen.
    page.wait_for_function(
        """() => {
            try {
                const mod = window.__lstMod;
                return mod && mod.state && mod.state.data
                    && mod.state.data.lr
                    && Array.isArray(mod.state.data.lr.verzoeken)
                    && mod.state.data.lr.verzoeken.length > 0;
            } catch (_) { return false; }
        }""",
        timeout=15_000,
    )
    # Seed onboard + gekozenAgb + bronhouder-flow + casus 07 (die heeft een
    # verzoek in state.data.lr.verzoeken). Roep bijwerkSpoorUi aan zodat het
    # registreer-vak zichtbaar wordt en de console-kop gevuld.
    page.evaluate(
        """() => {
            const mod = window.__lstMod;
            const state = mod.state;
            state.gekozenAgb = '09090010';
            state.agbs = [{
                agb: '09090010',
                heeftExternAdres: true,
                externNotificatieEndpoint: 'http://localhost.invalid/notif',
                externRegisterEndpoint:    'http://localhost.invalid/lr',
            }];
            state.onboard = true;
            const root = document.querySelector('.lst-root');
            root.setAttribute('data-lst-onboard', 'ja');
            // Kies casus 07 (heeft verzoek-record) + S7-VERZOEK-ZK.
            state.gekozenCasus = '07';
            state.gekozenFlowId = 'S7-VERZOEK-ZK';
            state.flows = state.flows.filter(f => f.id !== 'S7-VERZOEK-ZK');
            state.flows.push({
                id: 'S7-VERZOEK-ZK', spoor: 'bronhouder',
                beschrijving: 'S7-VERZOEK-ZK · Nieuw verzoek aan zorgkantoor',
                informerend: false, lrAfhankelijk: true,
            });
            // Wissel naar tab "test" en bijwerk UI.
            mod.zetTab('test');
            mod.bijwerkSpoorUi();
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
            # Wacht tot init klaar is en expose de _internal export op window.
            page.wait_for_function(
                "() => document.querySelector('.lst-root')",
                timeout=15_000,
            )
            # De pagina exporteert _internal niet automatisch op window; we
            # publiceren state via de bekende hook (window._lstInitFn draait
            # in eerste-laag; interne state is niet direct exposed). Optie:
            # roep via de losse-situatie-testen.js require-vervanger — de
            # source is als script geladen (module.exports niet actief in
            # browser). Wij hebben window.state nodig. Alternatief: we lezen
            # window._cflApi.state en injecteren zelf een minimale bridge.
            page.evaluate(
                """() => {
                    // Vind de state door in de pagina-script naar de
                    // variabele te grijpen via een klein hulpje: alle
                    // pagina-functies zijn in dezelfde scope, dus we
                    // exposen state via een globale bridge die de HTML-
                    // paginabootstrap bevat NIET; we lezen daarom de
                    // openbare bijwerkSpoorUi-consequenties af.
                }"""
            )
            # We hebben helaas geen directe window-export van state. Wachten
            # op de asyncrone data-fetch en dan alles via DOM manipuleren.
            page.wait_for_function(
                "() => document.querySelectorAll('#lst-casus option').length > 1",
                timeout=15_000,
            )
            # Kies casus 07 via de select.
            page.select_option('#lst-casus', '07')
            # Kies situatie S7-VERZOEK-ZK via de custom dropdown.
            page.evaluate(
                """() => {
                    // De situatie-dropdown gebruikt data-attributen; zoek
                    // een menu-item met flow-id S7-VERZOEK-ZK en simuleer
                    // een klik. Fallback: gebruik window._cflApi als die
                    // bijwerkSpoorUi-hooks heeft.
                    const trigger = document.querySelector('#lst-situatie-dd .lst-dd-trigger');
                    if (trigger) trigger.click();
                }"""
            )
            # Zoek een menuitem met S7-VERZOEK-ZK of val terug op eerste bronhouder-optie.
            page.wait_for_selector(
                '#lst-situatie-dd .lst-dd-menu [data-flow-id], '
                '#lst-situatie-dd .lst-dd-menu [data-lst-flow-id], '
                '#lst-situatie-dd .lst-dd-menu button',
                timeout=5_000,
            )
            # Kies eerste zichtbare bronhouder-optie (S7/S8/S9) via JS.
            page.evaluate(
                """() => {
                    const menu = document.querySelector('#lst-situatie-dd .lst-dd-menu');
                    if (!menu) return;
                    const opts = Array.from(menu.querySelectorAll('*'));
                    // Zoek een optie met een S7/S8/S9-marker (icon/text).
                    const bronhouderOpt = opts.find(el => {
                        const t = (el.textContent || '').trim();
                        return t.includes('verzoek') || t.includes('Verzoek')
                            || t.includes('levering') || t.includes('Levering');
                    });
                    if (bronhouderOpt) bronhouderOpt.click();
                }"""
            )
            # Wacht op onboard-toestand: forceer via data-attribute en
            # roep bijwerkSpoorUi via een JS-event (de knop-click).
            page.evaluate(
                """() => {
                    const root = document.querySelector('.lst-root');
                    if (root) root.setAttribute('data-lst-onboard', 'ja');
                    // Forceer tab 'test' via het klikken van de tab-knop.
                    const testKnop = document.querySelector('[data-lst-tab-knop="test"]');
                    if (testKnop) testKnop.click();
                }"""
            )
            # Wacht tot #lst-registreer-vak zichtbaar is en gevuld met een klasse-tabel.
            page.wait_for_function(
                """() => {
                    const vak = document.getElementById('lst-registreer-vak');
                    if (!vak) return false;
                    if (vak.style.display === 'none') return false;
                    const body = document.getElementById('lst-registreer-body');
                    if (!body) return false;
                    return body.querySelector('.lst-vb-klasse-kop') !== null;
                }""",
                timeout=10_000,
            )
            # Wacht tot #lst-luister-console zichtbaar is.
            page.wait_for_function(
                """() => {
                    const c = document.getElementById('lst-luister-console');
                    return c && c.style.display !== 'none';
                }""",
                timeout=5_000,
            )

            # POSITIEVE RUNTIME-ASSERTIE (AC-3).
            metingen = page.evaluate(
                """() => {
                    const c = document.getElementById('lst-luister-console');
                    const kop = c && c.querySelector('.lst-console-kop');
                    return {
                        consoleH: c ? c.offsetHeight : 0,
                        kopH: kop ? kop.offsetHeight : 0,
                        vakH: (document.getElementById('lst-registreer-vak') || {}).offsetHeight || 0,
                    };
                }"""
            )
            print(f"\nMetingen: {metingen}")
            _assert(
                metingen["kopH"] > 0,
                f"AC-3: console-kop offsetHeight > 0 (kreeg {metingen['kopH']}px) — kop is zichtbaar",
                fails,
            )
            _assert(
                metingen["consoleH"] > 0,
                f"AC-3: console offsetHeight > 0 (kreeg {metingen['consoleH']}px)",
                fails,
            )
            _assert(
                metingen["consoleH"] >= metingen["kopH"],
                f"AC-3: console offsetHeight ({metingen['consoleH']}px) >= "
                f"console-kop offsetHeight ({metingen['kopH']}px) — de kop is niet weggecomprimeerd",
                fails,
            )
            _assert(
                metingen["vakH"] > 0,
                f"AC-3 (precondition): registreer-vak zichtbaar (offsetHeight {metingen['vakH']}px)",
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
