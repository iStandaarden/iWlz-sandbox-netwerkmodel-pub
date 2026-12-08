"""Playwright-functionele test voor ITEM-0188 (GraphQL Playground UX-fixes).

Verifieert positief, per rendered gedrag, elke UX-AC van ITEM-0188:

    U1 (AC1+AC2)  "Toon request" uitklappen: geen bounding-rect-overlap met
                  #lgp-vars EN de scroll-container [data-lgp-editor-scroll]
                  heeft scrollHeight > clientHeight.
    U2 (AC3)      Elke .lgp-var-waarde code heeft height ≤ 3× line-height
                  bij viewport 1280x800, casus 01A geladen.
    U3 (AC4)      Na casus- of vraag-wissel is het resultaatpaneel
                  vervangen door de placeholder-hint.
    U3 (AC5)      Na een tweede Uitvoeren-klik is het resultaat vervangen
                  door de nieuwe respons.
    U4 (AC6)      HTTP 200 met lege array toont "0 resultaten" in BEIDE
                  modi: mock-modus (via /mock/*/graphql-intercept) én
                  PEP-modus (via /api/token/genereer + /api/gql/uitvoer
                  route-intercepts).
    U5 (AC7)      "Eigen query (leeg)" met leeg query-veld doet GEEN HTTP-
                  verzoek en toont #lgp-fout met een hint-tekst.
    U5 (AC8)      "Eigen query (leeg)" met een niet-lege query verloopt
                  ongewijzigd (regressie).
    U6 (AC9)      Elke <option> in #lgp-casus en #lgp-vraag heeft een
                  niet-leeg title-attribuut gelijk aan de labeltekst.

BELANGRIJK: draai VOOR deze test `docker compose up -d --build
developer-portaal`. Public-assets (.html/.js/.css) zijn pas na rebuild
zichtbaar (portaal-conventie).

Run:
    Code/bin/playwright-python \\
        services/developer-portaal/tests/playwright/test_item0188_playground_ux.py
"""

from __future__ import annotations

import json
import os
import sys
import time

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("DEV_PORTAAL_URL", "http://localhost:3010")
VIEWPORT = {"width": 1280, "height": 800}


def _assert(cond, msg, fails):
    if cond:
        print(f"  OK   {msg}")
    else:
        print(f"  FAIL {msg}")
        fails.append(msg)


def _navigate(page):
    """Open SPA en navigeer naar lean-gql-playground via hash + profiel=lean.

    ITEM-0191 B10 — de native <select> voor casus/vraag zijn vervangen door
    custom listbox-dropdowns. Wacht tot de trigger-buttons bestaan en tot
    de bijbehorende popups minstens één role="option" bevatten (bewijs dat
    vulCasusKiezer/vulVraagKiezer heeft gedraaid).
    """
    page.goto(
        f"{BASE_URL}/?profiel=lean#lean-gql-playground",
        wait_until="domcontentloaded",
    )
    page.wait_for_function(
        """() => {
            const ct = document.querySelector('#lgp-casus-trigger[aria-haspopup="listbox"]');
            const vt = document.querySelector('#lgp-vraag-trigger[aria-haspopup="listbox"]');
            const cp = document.querySelector('#lgp-casus-popup');
            const vp = document.querySelector('#lgp-vraag-popup');
            if (!ct || !vt || !cp || !vp) return false;
            const cOpts = cp.querySelectorAll('[role="option"]');
            const vOpts = vp.querySelectorAll('[role="option"]');
            return cOpts.length > 0 && vOpts.length > 0;
        }""",
        timeout=15_000,
    )
    page.wait_for_selector("#lgp-toon-request", timeout=5_000)
    page.wait_for_selector("[data-lgp-editor-scroll]", timeout=5_000)


def _kies(page, dropdown_id: str, waarde: str):
    """Kies een waarde in een custom lgp-dropdown.

    ITEM-0191 B10 — vervangt page.select_option("#lgp-casus"/"#lgp-vraag", ...).
    Opent de trigger, klikt op de gewenste role="option" (via data-waarde-
    attribuut), en wacht kort tot de state up-to-date is.
    """
    trigger_sel = f"#{dropdown_id}-trigger"
    popup_sel = f"#{dropdown_id}-popup"
    # Open de popup als hij dicht is.
    is_open = page.evaluate(
        f"() => document.querySelector('{trigger_sel}').getAttribute('aria-expanded') === 'true'"
    )
    if not is_open:
        page.click(trigger_sel)
        page.wait_for_function(
            f"() => document.querySelector('{trigger_sel}').getAttribute('aria-expanded') === 'true'",
            timeout=2_000,
        )
    # Klik de gewenste optie.
    opt_selector = f'{popup_sel} [role="option"][data-waarde="{waarde}"]'
    page.wait_for_selector(opt_selector, timeout=2_000)
    page.click(opt_selector)
    # Popup sluit weer.
    page.wait_for_function(
        f"() => document.querySelector('{trigger_sel}').getAttribute('aria-expanded') === 'false'",
        timeout=2_000,
    )


# ══════════════════════════════════════════════════════════════════════
# U1 — Toon request valt binnen scroll-flow van de editor
# ══════════════════════════════════════════════════════════════════════
def _test_u1(page, fails):
    print("\n── U1 (AC1+AC2) — Toon request uitklappen ──")
    # Klap de details open.
    page.evaluate("""() => {
        const d = document.querySelector('#lgp-toon-request');
        d.open = true;
        // trigger een reflow zodat layout bekend is
        d.getBoundingClientRect();
    }""")
    # Wacht op de open-state.
    page.wait_for_function(
        "() => document.querySelector('#lgp-toon-request').open === true",
        timeout=2_000,
    )
    # Laat de layout settlen (transition + rendering).
    page.wait_for_timeout(200)

    metingen = page.evaluate(
        """() => {
            const d = document.querySelector('#lgp-toon-request');
            const vars = document.querySelector('#lgp-vars');
            const scroll = document.querySelector('[data-lgp-editor-scroll]');
            const dRect = d.getBoundingClientRect();
            const vRect = vars.getBoundingClientRect();
            return {
                detailsTop: dRect.top,
                varsBottom: vRect.bottom,
                scrollHeight: scroll.scrollHeight,
                clientHeight: scroll.clientHeight,
                detailsOpen: d.open,
            };
        }"""
    )
    print(f"  meting: {metingen}")
    _assert(
        metingen["detailsOpen"] is True,
        "U1 pre — details is open na programmatische toggle",
        fails,
    )
    _assert(
        metingen["detailsTop"] >= metingen["varsBottom"],
        f"U1 AC2 — #lgp-toon-request.top ({metingen['detailsTop']:.1f}) >= "
        f"#lgp-vars.bottom ({metingen['varsBottom']:.1f}) — geen visuele overlap",
        fails,
    )
    _assert(
        metingen["scrollHeight"] > metingen["clientHeight"],
        f"U1 AC1 — [data-lgp-editor-scroll] scrollHeight ({metingen['scrollHeight']}) "
        f"> clientHeight ({metingen['clientHeight']}) — scroll-flow actief",
        fails,
    )

    # Sluit weer voor volgende tests.
    page.evaluate(
        "() => { document.querySelector('#lgp-toon-request').open = false; }"
    )


# ══════════════════════════════════════════════════════════════════════
# U2 — Variabelen-waarde wrapt niet per teken
# ══════════════════════════════════════════════════════════════════════
def _test_u2(page, fails):
    print("\n── U2 (AC3, ITEM-0191 D3) — Variabelen-waarde ≤ 3× line-height ──")
    # Kies casus 01A expliciet via de custom dropdown (ITEM-0191 B10).
    _kies(page, "lgp-casus", "01A")
    # ITEM-0191 fase C — variabelen-blok is standaard DICHT. Open het
    # <details> zodat de tabel gerendered wordt.
    page.evaluate(
        "() => { const d = document.querySelector('[data-lgp-varsblok]'); if (d) d.open = true; }"
    )
    page.wait_for_selector(".lgp-vars-waarde code", timeout=5_000)
    page.wait_for_timeout(150)

    metingen = page.evaluate(
        """() => {
            const els = Array.from(document.querySelectorAll('.lgp-vars-waarde code'));
            return els.map((el) => {
                const rect = el.getBoundingClientRect();
                const lh = parseFloat(getComputedStyle(el).lineHeight);
                return {
                    tekst: (el.textContent || '').slice(0, 42),
                    height: rect.height,
                    lineHeight: lh,
                    ratio: rect.height / lh,
                };
            });
        }"""
    )
    print(f"  {len(metingen)} .lgp-var-waarde code-elementen gemeten")
    if not metingen:
        _assert(False, "U2 pre — er is minstens één .lgp-var-waarde code aanwezig", fails)
        return
    for m in metingen:
        print(
            f"  waarde={m['tekst']!r} height={m['height']:.1f}px "
            f"lineHeight={m['lineHeight']:.1f}px ratio={m['ratio']:.2f}×"
        )
    max_ratio = max(m["ratio"] for m in metingen)
    _assert(
        max_ratio <= 3.0 + 1e-6,
        f"U2 AC3 — max ratio waarde-hoogte / line-height = {max_ratio:.2f}× (≤ 3× vereist)",
        fails,
    )


# ══════════════════════════════════════════════════════════════════════
# U3 — Stale resultaat wordt gewist bij casus/vraag-wissel
# ══════════════════════════════════════════════════════════════════════
def _test_u3(page, fails):
    print("\n── U3 (AC4+AC5) — Geen stale resultaat bij wissel ──")
    # Zet mock-modus zodat er geen token nodig is.
    page.click('[data-modus="mock"]')
    # Kies default casus + vraag via custom dropdowns (ITEM-0191 B10).
    _kies(page, "lgp-casus", "01A")
    _kies(page, "lgp-vraag", "BR-ZA-QBR0001")
    page.click("#lgp-uitvoer")
    # Wacht tot resultaatpaneel gerenderd is.
    page.wait_for_function(
        "() => document.querySelector('#lgp-resultaat-card').style.display !== 'none'",
        timeout=10_000,
    )
    eerste_resultaat = page.evaluate(
        "() => document.querySelector('#lgp-resultaat').textContent"
    )
    print(f"  eerste_resultaat_lengte={len(eerste_resultaat)}")
    _assert(
        len(eerste_resultaat) > 0,
        "U3 pre — na eerste Uitvoeren staat er een resultaat",
        fails,
    )

    # Wissel casus naar 03A via custom dropdown (ITEM-0191 B10).
    _kies(page, "lgp-casus", "03A")
    page.wait_for_timeout(150)

    ph_visible = page.evaluate(
        """() => {
            const ph = document.querySelector('[data-lgp-resultaat-placeholder]');
            const card = document.querySelector('#lgp-resultaat-card');
            return {
                placeholderZichtbaar: ph && ph.offsetHeight > 0
                    && getComputedStyle(ph).display !== 'none',
                cardVerborgen: card.style.display === 'none',
                resultaatTextLen: document.querySelector('#lgp-resultaat').textContent.length,
                statusTextLen: document.querySelector('#lgp-resultaat-status').textContent.length,
            };
        }"""
    )
    print(f"  na casus-wissel: {ph_visible}")
    _assert(
        ph_visible["placeholderZichtbaar"] is True,
        "U3 AC4 — placeholder-hint zichtbaar na casus-wissel",
        fails,
    )
    _assert(
        ph_visible["cardVerborgen"] is True,
        "U3 AC4 — resultaat-card verborgen na casus-wissel",
        fails,
    )

    # Tweede Uitvoeren.
    page.click("#lgp-uitvoer")
    page.wait_for_function(
        "() => document.querySelector('#lgp-resultaat-card').style.display !== 'none'",
        timeout=10_000,
    )
    tweede_resultaat = page.evaluate(
        "() => document.querySelector('#lgp-resultaat').textContent"
    )
    print(f"  tweede_resultaat_lengte={len(tweede_resultaat)}")
    _assert(
        len(tweede_resultaat) > 0 and tweede_resultaat != eerste_resultaat,
        "U3 AC5 — tweede Uitvoeren toont een nieuwe (verse) respons",
        fails,
    )


# ══════════════════════════════════════════════════════════════════════
# U4 — "0 resultaten"-indicatie in mock- én PEP-modus
# ══════════════════════════════════════════════════════════════════════
def _test_u4_mock(page, fails):
    print("\n── U4 (AC6, mock) — 0 resultaten-indicatie bij mock met lege array ──")

    # Intercepteer de mock-endpoint en lever een lege array.
    def _mock_handler(route):
        route.fulfill(
            status=200,
            content_type="application/json",
            body=json.dumps({"data": {"bemiddelingspecificatie": []}}),
        )

    page.route("**/mock/*/graphql", _mock_handler)

    try:
        page.click('[data-modus="mock"]')
        _kies(page, "lgp-casus", "01A")
        _kies(page, "lgp-vraag", "BR-ZA-QBR0001")
        page.click("#lgp-uitvoer")
        page.wait_for_function(
            "() => document.querySelector('#lgp-resultaat-card').style.display !== 'none'",
            timeout=10_000,
        )
        status_tekst = page.evaluate(
            "() => document.querySelector('#lgp-resultaat-status').textContent"
        )
        print(f"  mock status-tekst: {status_tekst!r}")
        _assert(
            "0 resultaten" in status_tekst,
            f"U4 AC6 (mock) — status-tekst bevat '0 resultaten' (was: {status_tekst!r})",
            fails,
        )
    finally:
        page.unroute("**/mock/*/graphql")


def _test_u4_pep(page, fails):
    print("\n── U4 (AC6, PEP) — 0 resultaten-indicatie bij PEP met lege array ──")

    def _token_handler(route):
        route.fulfill(
            status=200,
            content_type="application/json",
            body=json.dumps({"access_token": "dummy-token-item-0188"}),
        )

    def _uitvoer_handler(route):
        route.fulfill(
            status=200,
            content_type="application/json",
            body=json.dumps({"data": {"bemiddelingspecificatie": []}}),
        )

    page.route("**/api/token/genereer", _token_handler)
    page.route("**/api/gql/uitvoer", _uitvoer_handler)

    try:
        page.click('[data-modus="pep"]')
        _kies(page, "lgp-casus", "01A")
        _kies(page, "lgp-vraag", "BR-ZA-QBR0001")
        page.click("#lgp-uitvoer")
        page.wait_for_function(
            "() => document.querySelector('#lgp-resultaat-card').style.display !== 'none'",
            timeout=10_000,
        )
        status_tekst = page.evaluate(
            "() => document.querySelector('#lgp-resultaat-status').textContent"
        )
        print(f"  PEP status-tekst: {status_tekst!r}")
        _assert(
            "0 resultaten" in status_tekst,
            f"U4 AC6 (PEP) — status-tekst bevat '0 resultaten' (was: {status_tekst!r})",
            fails,
        )
    finally:
        page.unroute("**/api/token/genereer")
        page.unroute("**/api/gql/uitvoer")


# ══════════════════════════════════════════════════════════════════════
# U5 — Eigen query (leeg) doet geen HTTP-verzoek + toont hint
# ══════════════════════════════════════════════════════════════════════
def _test_u5(page, fails):
    print("\n── U5 (AC7+AC8) — Eigen query (leeg): guard + regressie ──")

    # Registreer een teller voor mock- en PEP-endpoints; ze mogen NIET worden
    # aangeroepen wanneer eigen query leeg is.
    hits = {"mock": 0, "pep_token": 0, "pep_uitvoer": 0}

    def _on_request(request):
        url = request.url
        if "/mock/" in url and "/graphql" in url:
            hits["mock"] += 1
        elif "/api/token/genereer" in url:
            hits["pep_token"] += 1
        elif "/api/gql/uitvoer" in url:
            hits["pep_uitvoer"] += 1

    page.on("request", _on_request)

    try:
        # AC7 — eigen + leeg
        page.click('[data-modus="mock"]')
        _kies(page, "lgp-vraag", "eigen")
        # Textarea leegmaken en input-event dispatchen zodat state up-to-date is.
        page.evaluate(
            """() => {
                const ta = document.querySelector('#lgp-query');
                ta.value = '';
                ta.dispatchEvent(new Event('input', { bubbles: true }));
            }"""
        )
        hits_before = dict(hits)
        page.click("#lgp-uitvoer")
        page.wait_for_timeout(600)
        hits_delta = {k: hits[k] - hits_before[k] for k in hits}
        print(f"  hits delta na leeg-Uitvoeren: {hits_delta}")
        _assert(
            hits_delta["mock"] == 0
            and hits_delta["pep_token"] == 0
            and hits_delta["pep_uitvoer"] == 0,
            "U5 AC7 — geen HTTP-verzoek richting mock of PEP bij eigen+leeg",
            fails,
        )
        fout_zichtbaar = page.evaluate(
            """() => {
                const f = document.querySelector('#lgp-fout');
                const tx = document.querySelector('#lgp-fout-tekst').textContent.trim();
                return {
                    zichtbaar: f.style.display !== 'none' && getComputedStyle(f).display !== 'none',
                    tekstLen: tx.length,
                    tekst: tx,
                };
            }"""
        )
        print(f"  #lgp-fout: {fout_zichtbaar}")
        _assert(
            fout_zichtbaar["zichtbaar"] is True and fout_zichtbaar["tekstLen"] > 0,
            f"U5 AC7 — #lgp-fout is zichtbaar met een niet-lege hint (tekst={fout_zichtbaar['tekst']!r})",
            fails,
        )

        # AC8 — eigen + niet-lege query stuurt WEL naar mock (regressie).
        # We laten de mock echt antwoorden (unhandled path → dev-portaal-mock);
        # het volstaat te bewijzen dat de aanroep uitgaat en resultaat-card
        # gevuld wordt.
        page.evaluate(
            """() => {
                const ta = document.querySelector('#lgp-query');
                ta.value = '{ __typename }';
                ta.dispatchEvent(new Event('input', { bubbles: true }));
            }"""
        )
        hits_before = dict(hits)
        page.click("#lgp-uitvoer")
        page.wait_for_function(
            "() => document.querySelector('#lgp-resultaat-card').style.display !== 'none'",
            timeout=10_000,
        )
        hits_delta = {k: hits[k] - hits_before[k] for k in hits}
        print(f"  hits delta na niet-leeg-Uitvoeren: {hits_delta}")
        _assert(
            hits_delta["mock"] >= 1,
            f"U5 AC8 — mock-endpoint krijgt ≥ 1 verzoek bij eigen+niet-leeg (delta={hits_delta})",
            fails,
        )
    finally:
        page.remove_listener("request", _on_request)


# ══════════════════════════════════════════════════════════════════════
# U6 — Elke <option> heeft een title-attribuut
# ══════════════════════════════════════════════════════════════════════
def _test_u6(page, fails):
    print("\n── U6 (AC9, ITEM-0191 B10) — title-attribuut op elke role=option ──")
    # ITEM-0191 B10 — de opties zijn <li role="option"> in de custom
    # listbox-popups, niet meer <option>. De eis blijft: elke optie heeft
    # een niet-leeg title-attribuut gelijk aan de labeltekst.
    check = page.evaluate(
        """() => {
            const opts = Array.from(document.querySelectorAll(
                '#lgp-casus-popup [role="option"], #lgp-vraag-popup [role="option"]'
            ));
            const totaal = opts.length;
            const zonderTitle = opts
                .filter((o) => !o.title || !o.title.trim())
                .map((o) => ({ waarde: o.getAttribute('data-waarde'), tekst: o.textContent }));
            const gelijkAanLabel = opts.every(
                (o) => o.title.trim() === (o.textContent || '').trim()
            );
            return { totaal, zonderTitle, gelijkAanLabel };
        }"""
    )
    print(f"  {check['totaal']} role=option items, {len(check['zonderTitle'])} zonder title")
    if check["zonderTitle"]:
        for m in check["zonderTitle"]:
            print(f"    ontbreekt title: waarde={m['waarde']!r} tekst={m['tekst']!r}")
    _assert(
        check["totaal"] > 0,
        "U6 pre — er zijn opties in de custom-dropdown-popups",
        fails,
    )
    _assert(
        len(check["zonderTitle"]) == 0,
        f"U6 AC9 — elke role=option heeft een niet-lege title ({check['totaal']} opties gecontroleerd)",
        fails,
    )
    _assert(
        check["gelijkAanLabel"] is True,
        "U6 AC9 — elke title is gelijk aan de labeltekst",
        fails,
    )


# ══════════════════════════════════════════════════════════════════════
def run():
    fails = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport=VIEWPORT)
        page = context.new_page()
        page.on("pageerror", lambda exc: print(f"  PAGEERROR: {exc}"))

        try:
            _navigate(page)
            _test_u1(page, fails)
            # Herinstalleer navigate zodat we vanaf een schoon punt starten
            # voor U2..U6 (U1 heeft state.details.open getoggled).
            _test_u2(page, fails)
            _test_u3(page, fails)
            _test_u4_mock(page, fails)
            _test_u4_pep(page, fails)
            # Voor U5: herstel modus + reload om nette state.
            page.goto(
                f"{BASE_URL}/?profiel=lean#lean-gql-playground",
                wait_until="domcontentloaded",
            )
            page.wait_for_function(
                """() => {
                    const cp = document.querySelector('#lgp-casus-popup');
                    const vp = document.querySelector('#lgp-vraag-popup');
                    return cp && vp
                        && cp.querySelectorAll('[role="option"]').length > 0
                        && vp.querySelectorAll('[role="option"]').length > 0;
                }""",
                timeout=15_000,
            )
            _test_u5(page, fails)
            _test_u6(page, fails)
        finally:
            context.close()
            browser.close()

    print("\n══════════════════════════════════════════════════════════════")
    if fails:
        print(f"RESULTAAT: {len(fails)} assertie(s) FAILED:")
        for msg in fails:
            print(f"  - {msg}")
        sys.exit(1)
    print("RESULTAAT: alle ITEM-0188 UX-assertions geslaagd.")
    sys.exit(0)


if __name__ == "__main__":
    run()
