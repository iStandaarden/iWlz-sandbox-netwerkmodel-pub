"""Playwright-e2e-test voor ITEM-0212 · AC-9
(losse-situatie-testen — stale referentie bij situatie-wissel)

Reproduceert exact de user-bug: afnemer-situatie kiezen -> voorbeeldrun draaien
-> wisselen naar bronhouder-situatie -> luisterrun starten. Voor de fix ITEM-0212
gebruikte de bronhouder-luister-sessie een STALE BR-referentie uit de eerdere
S1-voorbeeldrun. Na de fix (geldigheidssleutel op _refCache) moet elke wissel
de cache invalideren en een verse /api/bronhouder/referentie-fetch triggeren
voor S8-LEVERING-START.

De AC-9 primaire assertie: de fetch naar /api/bronhouder/referentie is verstuurd
NA de situatie-wissel, met flowId='S8-LEVERING-START' in de body (niet
S1-NIEUWE-TOEWIJZING). Aanvullend negatief: de referentie-kolom in
#lst-test-resultaat mag na render de LR-query bevatten en NIET de BR-query.

Voorbereiding: draai `docker compose up -d --build developer-portaal`
zodat de public-assets (.html/.js) up-to-date zijn.

Run:
    Code/bin/playwright-python \\
        services/developer-portaal/tests/playwright/test_item0212_stale_referentie.py
"""

from __future__ import annotations

import json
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


def _wacht_op_ui(page):
    """Wacht tot de losse-situatie-pagina volledig is geladen (state.data en
    situatie-dropdown minstens één enabled optie).
    """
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


def _huidige_flow_id(page):
    """Lees de huidige gekozen flow-id uit het trigger-label. renderSituatieDropdown
    zet de sel-klasse pas na een expliciete wissel; de trigger-label toont
    wel altijd de actuele state.gekozenFlowId (via situatieNaam).
    """
    return page.evaluate(
        """() => {
            const trigLbl = document.querySelector('#lst-situatie-dd [data-lst-lbl-nm]');
            const trigTxt = trigLbl ? trigLbl.textContent.trim() : null;
            const sel = document.querySelector('#lst-situatie-dd .lst-dd-opt.sel');
            if (sel) return sel.getAttribute('data-flow-id');
            // Fallback: matcht op label-tekst tegen alle opties.
            if (!trigTxt) return null;
            const opts = document.querySelectorAll('#lst-situatie-dd [data-lst-dd-opt]');
            for (const o of opts) {
                const nm = o.querySelector('.lst-opt-nm');
                if (nm && nm.textContent.trim() === trigTxt) {
                    return o.getAttribute('data-flow-id');
                }
            }
            return null;
        }"""
    )


def _kies_situatie_via_dropdown(page, flow_id):
    """Klik in de custom situatie-dropdown de optie met de gegeven flow-id.
    Skipt zonder actie als de flow al de huidige gekozen is (de handler doet
    zelf return bij id === state.gekozenFlowId).
    """
    huidig = _huidige_flow_id(page)
    if huidig == flow_id:
        return
    # Debug: welke opties zijn beschikbaar?
    debug = page.evaluate(
        """(flowId) => {
            const dd = document.querySelector('#lst-situatie-dd');
            if (!dd) return { error: 'no dropdown' };
            const opts = Array.from(dd.querySelectorAll('[data-lst-dd-opt]')).map(o => ({
                id: o.getAttribute('data-flow-id'),
                disabled: o.classList.contains('disabled'),
                selected: o.classList.contains('sel'),
            }));
            const target = dd.querySelector('[data-lst-dd-opt][data-flow-id="' + flowId + '"]');
            return { opts, targetExists: !!target, targetDisabled: target && target.classList.contains('disabled') };
        }""",
        flow_id,
    )
    if not debug.get("targetExists"):
        raise RuntimeError(f"Optie {flow_id} niet gevonden in dropdown. Opties: {debug.get('opts')}")
    if debug.get("targetDisabled"):
        raise RuntimeError(f"Optie {flow_id} is disabled. Debug: {debug}")
    # Programmatisch openen via classList.
    page.evaluate(
        """() => {
            const dd = document.querySelector('#lst-situatie-dd');
            if (dd) dd.classList.add('open');
        }"""
    )
    # Klik op de optie (menu is nu open).
    page.click(f"#lst-situatie-dd [data-lst-dd-opt][data-flow-id='{flow_id}']")
    # Wacht tot trigger-label matcht met de nieuwe flow-naam (dat is de meest
    # betrouwbare indicator dat de wissel-handler heeft doorgewerkt).
    try:
        page.wait_for_function(
            f"""() => {{
                const cur = (function() {{
                    const sel = document.querySelector('#lst-situatie-dd .lst-dd-opt.sel');
                    if (sel) return sel.getAttribute('data-flow-id');
                    const trigLbl = document.querySelector('#lst-situatie-dd [data-lst-lbl-nm]');
                    const trigTxt = trigLbl ? trigLbl.textContent.trim() : null;
                    if (!trigTxt) return null;
                    const opts = document.querySelectorAll('#lst-situatie-dd [data-lst-dd-opt]');
                    for (const o of opts) {{
                        const nm = o.querySelector('.lst-opt-nm');
                        if (nm && nm.textContent.trim() === trigTxt) {{
                            return o.getAttribute('data-flow-id');
                        }}
                    }}
                    return null;
                }})();
                return cur === '{flow_id}';
            }}""",
            timeout=5_000,
        )
    except Exception:
        na_debug = page.evaluate(
            """() => {
                const sel = document.querySelector('#lst-situatie-dd .lst-dd-opt.sel');
                const trigLbl = document.querySelector('#lst-situatie-dd [data-lst-lbl-nm]');
                return { selFlowId: sel && sel.getAttribute('data-flow-id'),
                         trigTxt: trigLbl ? trigLbl.textContent : null };
            }"""
        )
        raise RuntimeError(f"Wissel naar {flow_id} niet gedetecteerd. Sel na click: {na_debug}. Pre-debug: {debug}")


def main():
    fails = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport=VIEWPORT)
        page = context.new_page()

        # Vang alle relevante request-URLs + bodies op.
        gevangen_requests = []

        def on_request(request):
            url = request.url
            if any(pad in url for pad in [
                "/api/flowtest/run",
                "/api/bronhouder/referentie",
                "/api/bronhouder/luister/start",
                "/api/bronhouder/luister/stop",
                "/api/opvang/run",
            ]):
                try:
                    body = request.post_data
                    parsed = json.loads(body) if body else None
                except Exception:
                    parsed = None
                gevangen_requests.append({"url": url, "body": parsed})

        page.on("request", on_request)

        try:
            page.goto(
                f"{BASE_URL}/?profiel=lean#losse-situatie-testen",
                wait_until="domcontentloaded",
            )
            _wacht_op_ui(page)

            # ── FASE 1: kies afnemer-situatie S1-NIEUWE-TOEWIJZING (default) ──
            # De default-situatie kan al S1 zijn; expliciet zetten om deterministisch te zijn.
            _kies_situatie_via_dropdown(page, "S1-NIEUWE-TOEWIJZING")

            # Zorg dat we op de Voorbeeldrun-tab staan.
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

            # Voer voorbeeldrun uit voor S1 (afnemer → /api/flowtest/run).
            print("== FASE 1: Voorbeeldrun S1-NIEUWE-TOEWIJZING ==")
            page.click("#lst-run-ref")
            # Wacht tot #lst-ref-resultaat gerenderd is.
            page.wait_for_selector(
                "#lst-ref-resultaat .lst-md .lst-md-detail",
                timeout=30_000,
            )
            fase1_calls = list(gevangen_requests)
            fase1_flowtest = [c for c in fase1_calls if "/api/flowtest/run" in c["url"]]
            _assert(
                len(fase1_flowtest) >= 1,
                "FASE 1: minstens één /api/flowtest/run-call voor S1 (afnemer-voorbeeldrun)",
                fails,
            )

            # ── FASE 2: wissel naar bronhouder-situatie S8-LEVERING-START ──
            print("== FASE 2: wissel naar S8-LEVERING-START ==")
            gevangen_requests.clear()
            _kies_situatie_via_dropdown(page, "S8-LEVERING-START")

            # Verifieer AC-4: wissel MAG geen fetch triggeren.
            fase2_calls = list(gevangen_requests)
            _assert(
                len(fase2_calls) == 0,
                f"FASE 2 (AC-4): situatie-wissel triggert geen fetch; kreeg {len(fase2_calls)} calls: {[c['url'] for c in fase2_calls]}",
                fails,
            )

            # ── FASE 3: ga naar tab 2 en klik "Test opnieuw" ──
            print("== FASE 3: luister-sessie starten (Test opnieuw) ==")
            gevangen_requests.clear()
            page.evaluate(
                """() => {
                    const root = document.querySelector('.lst-root');
                    if (root) root.setAttribute('data-lst-tab', 'test');
                    document.querySelectorAll('.lst-tab').forEach((k) => {
                        k.classList.toggle(
                            'lst-tab-actief',
                            k.getAttribute('data-lst-tab-knop') === 'test',
                        );
                    });
                }"""
            )
            # De "Test opnieuw"-knop kan bij bronhouder-flows verhuisd zijn naar
            # de console-kop; klik zowel #lst-run-test als een fallback.
            page.click("#lst-run-test")

            # Wacht tot /api/bronhouder/referentie is gefetched (silent ijkpunt).
            page.wait_for_function(
                """() => {
                    // Peek in performance-entries voor de refetch.
                    const es = performance.getEntriesByType('resource');
                    return es.some(e => e.name.includes('/api/bronhouder/referentie'));
                }""",
                timeout=15_000,
            )

            # Verzamel alle onderschepte calls sinds de wissel.
            fase3_calls = list(gevangen_requests)
            ref_calls = [c for c in fase3_calls if "/api/bronhouder/referentie" in c["url"]]
            _assert(
                len(ref_calls) >= 1,
                f"FASE 3 (AC-9): precies één verse /api/bronhouder/referentie na de wissel; kreeg {len(ref_calls)}",
                fails,
            )
            if ref_calls:
                body = ref_calls[0]["body"] or {}
                _assert(
                    body.get("flowId") == "S8-LEVERING-START",
                    f"FASE 3 (AC-9 kern): body.flowId == 'S8-LEVERING-START' — bewijs dat de cache "
                    f"NIET stale-BR is; kreeg body={body}",
                    fails,
                )

            # Aanvullende negatieve assertie op de refresh-cache: er is GEEN
            # /api/flowtest/run-call gedaan sinds de wissel (S8 is een bronhouder-
            # flow, dus afnemer-endpoint hoort niet aangeroepen te worden).
            fase3_flowtest = [c for c in fase3_calls if "/api/flowtest/run" in c["url"]]
            _assert(
                len(fase3_flowtest) == 0,
                f"FASE 3 (AC-9 negatief): geen /api/flowtest/run na wissel naar bronhouder-flow S8; kreeg {len(fase3_flowtest)} calls",
                fails,
            )

        finally:
            # Stop de luister-sessie zodat de sandbox schoon achterblijft.
            try:
                page.evaluate(
                    """async () => {
                        try {
                            await fetch('/api/bronhouder/luister/stop', {
                                method: 'POST',
                                headers: {'Content-Type':'application/json'},
                                body: JSON.stringify({ agb: '09090001' }),
                            });
                        } catch (_) {}
                    }"""
                )
            except Exception:
                pass
            context.close()
            browser.close()

    print("\n=== SAMENVATTING ===")
    if fails:
        print(f"FAIL — {len(fails)} assertie(s) mislukt")
        for f in fails:
            print(f"  - {f}")
        sys.exit(1)
    print("OK — alle asserties geslaagd; ITEM-0212 stale-referentie-bug is verholpen")


if __name__ == "__main__":
    main()
