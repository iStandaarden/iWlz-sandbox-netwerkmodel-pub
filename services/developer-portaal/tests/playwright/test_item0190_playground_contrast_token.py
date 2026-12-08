"""Playwright-functionele test voor ITEM-0190
(GraphQL Playground: WCAG-contrast resultaatpaneel + token zichtbaar in curl).

Verifieert positief, per rendered gedrag, elke AC van ITEM-0190:

    C1 (contrast)  #lgp-resultaat heeft na uitvoering een effectief
                   contrast ≥ 4.5:1 tegen de effectief-witte kaart-
                   achtergrond (getComputedStyle color + effective bg).
    C1 regressie   #lgp-req-curl (ook een .code-block, maar op donker
                   .slate-dd) heeft NOG STEEDS lichte tekst (wit, via
                   var(--code-tekst) na ITEM-0228 AC-2b r500) op donker
                   (#0f172a) — dus > 10:1 contrast — zodat de scoped
                   fix geen collateral damage veroorzaakt.
    T1 (token)     Na "Uitvoeren" in PEP-modus bevat het curl-tekstblok
                   het ECHTE bearer-token (geen •••••••• meer). De
                   knop toont "Verberg token". Na één klik op de knop
                   toont de curl weer •••••••• en de knoptekst is terug
                   op "Toon token".

BELANGRIJK: draai VOOR deze test `docker compose up -d --build
developer-portaal`. Public-assets (.html/.js/.css) zijn pas na rebuild
zichtbaar (portaal-conventie).

Run:
    Code/bin/playwright-python \\
        services/developer-portaal/tests/playwright/test_item0190_playground_contrast_token.py
"""

from __future__ import annotations

import json
import os
import re
import sys

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("DEV_PORTAAL_URL", "http://localhost:3010")
VIEWPORT = {"width": 1280, "height": 800}

# ── Contrast-helper ────────────────────────────────────────────────
def _srgb_to_lin(c: float) -> float:
    c = c / 255.0
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4


def _relative_luminance(rgb: tuple[int, int, int]) -> float:
    r, g, b = (_srgb_to_lin(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def _contrast_ratio(fg: tuple[int, int, int], bg: tuple[int, int, int]) -> float:
    l1 = _relative_luminance(fg)
    l2 = _relative_luminance(bg)
    lighter, darker = max(l1, l2), min(l1, l2)
    return (lighter + 0.05) / (darker + 0.05)


_RGB_RE = re.compile(r"rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)")


def _parse_rgb(css_color: str) -> tuple[int, int, int]:
    m = _RGB_RE.match(css_color or "")
    if not m:
        raise ValueError(f"kon css-kleur niet parsen: {css_color!r}")
    return (int(m.group(1)), int(m.group(2)), int(m.group(3)))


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
    de bijbehorende popups minstens één role="option" bevatten.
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
            return cp.querySelectorAll('[role="option"]').length > 0
                && vp.querySelectorAll('[role="option"]').length > 0;
        }""",
        timeout=15_000,
    )
    # Knop staat in het inklapbare "Toon request"-blok; wachten tot
    # element in DOM zit is voldoende (visibility hangt af van <details>).
    page.wait_for_selector("#lgp-toon-token", state="attached", timeout=5_000)


def _kies(page, dropdown_id: str, waarde: str):
    """Kies een waarde in een custom lgp-dropdown (ITEM-0191 B10)."""
    trigger_sel = f"#{dropdown_id}-trigger"
    popup_sel = f"#{dropdown_id}-popup"
    is_open = page.evaluate(
        f"() => document.querySelector('{trigger_sel}').getAttribute('aria-expanded') === 'true'"
    )
    if not is_open:
        page.click(trigger_sel)
        page.wait_for_function(
            f"() => document.querySelector('{trigger_sel}').getAttribute('aria-expanded') === 'true'",
            timeout=2_000,
        )
    opt_selector = f'{popup_sel} [role="option"][data-waarde="{waarde}"]'
    page.wait_for_selector(opt_selector, timeout=2_000)
    page.click(opt_selector)
    page.wait_for_function(
        f"() => document.querySelector('{trigger_sel}').getAttribute('aria-expanded') === 'false'",
        timeout=2_000,
    )


# ══════════════════════════════════════════════════════════════════════
# C1 — Contrast op #lgp-resultaat na uitvoering
# ══════════════════════════════════════════════════════════════════════
def _test_c1_contrast(page, fails):
    print("\n── C1 — Contrast #lgp-resultaat ≥ 4.5:1 na uitvoering ──")
    # Mock-modus zodat er geen auth-server nodig is voor een respons.
    page.click('[data-modus="mock"]')
    _kies(page, "lgp-casus", "01A")
    _kies(page, "lgp-vraag", "BR-ZA-QBR0001")
    page.click("#lgp-uitvoer")
    page.wait_for_function(
        "() => document.querySelector('#lgp-resultaat-card').style.display !== 'none'",
        timeout=10_000,
    )
    page.wait_for_function(
        "() => (document.querySelector('#lgp-resultaat').textContent || '').length > 0",
        timeout=5_000,
    )

    metingen = page.evaluate(
        """() => {
            // Effectieve achtergrondkleur: loop parents op totdat een
            // non-transparent bg gevonden is; anders val terug op de
            // <body>/documentElement.
            function effectieveBg(el) {
                let cur = el;
                while (cur && cur !== document.documentElement) {
                    const cs = getComputedStyle(cur);
                    const bg = cs.backgroundColor;
                    if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
                        return bg;
                    }
                    cur = cur.parentElement;
                }
                return getComputedStyle(document.body).backgroundColor
                    || 'rgb(255,255,255)';
            }
            const res = document.querySelector('#lgp-resultaat');
            const curl = document.querySelector('#lgp-req-curl');
            const csRes = getComputedStyle(res);
            const csCurl = getComputedStyle(curl);
            return {
                resFg: csRes.color,
                resBg: effectieveBg(res),
                resInlineBg: csRes.backgroundColor,
                curlFg: csCurl.color,
                curlBg: csCurl.backgroundColor,
            };
        }"""
    )
    print(f"  meting: {metingen}")

    # C1a — #lgp-resultaat contrast ≥ 4.5:1
    fg_res = _parse_rgb(metingen["resFg"])
    bg_res = _parse_rgb(metingen["resBg"])
    ratio_res = _contrast_ratio(fg_res, bg_res)
    print(f"  #lgp-resultaat: fg={fg_res} bg={bg_res} ratio={ratio_res:.2f}:1")
    _assert(
        ratio_res >= 4.5,
        f"C1 — #lgp-resultaat contrast = {ratio_res:.2f}:1 (≥ 4.5:1 vereist, WCAG AA)",
        fails,
    )

    # C1b — Regressie-guard: #lgp-req-curl (dark .code-block) blijft leesbaar
    fg_curl = _parse_rgb(metingen["curlFg"])
    bg_curl = _parse_rgb(metingen["curlBg"])
    ratio_curl = _contrast_ratio(fg_curl, bg_curl)
    print(f"  #lgp-req-curl:  fg={fg_curl} bg={bg_curl} ratio={ratio_curl:.2f}:1")
    _assert(
        ratio_curl >= 4.5,
        f"C1 regressie — #lgp-req-curl blijft leesbaar op donkere .code-block: "
        f"{ratio_curl:.2f}:1 (≥ 4.5:1 vereist)",
        fails,
    )
    # ITEM-0228 AC-2b r500: #e2e8f0 is vervangen door var(--code-tekst)
    # (214,220,210). De eis is nog steeds: lichte tekst op donker.
    _assert(
        fg_curl == (214, 220, 210),
        f"C1 regressie — #lgp-req-curl heeft nog steeds lichte tekst (var(--code-tekst)) (was: {fg_curl})",
        fails,
    )


# ══════════════════════════════════════════════════════════════════════
# T1 — Token zichtbaar in curl na uitvoering; knoptekst consistent
# ══════════════════════════════════════════════════════════════════════
def _test_t1_token(page, fails):
    print("\n── T1 — Bearer-token zichtbaar in curl na uitvoering ──")

    # Mock zowel /api/token/genereer als /api/gql/uitvoer, zodat we een
    # deterministisch token in de curl kunnen verifiëren.
    fake_token = "eyJhbGciOiJIUzI1NiJ9.ITEM-0190-token.SIGN"

    def _token_handler(route):
        route.fulfill(
            status=200,
            content_type="application/json",
            body=json.dumps({"access_token": fake_token}),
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
        # Open het "Toon request"-blok zodat de curl-tekst gerenderd wordt.
        page.evaluate(
            "() => { document.querySelector('#lgp-toon-request').open = true; }"
        )
        page.click("#lgp-uitvoer")
        # Wacht tot resultaat is verwerkt (card zichtbaar), en tot knop
        # is enabled (token binnen).
        page.wait_for_function(
            "() => document.querySelector('#lgp-resultaat-card').style.display !== 'none'",
            timeout=10_000,
        )
        page.wait_for_function(
            "() => document.querySelector('#lgp-toon-token').disabled === false",
            timeout=5_000,
        )
        # Geef de request-weergave even om te renderen.
        page.wait_for_timeout(150)

        toon1 = page.evaluate(
            """() => ({
                curl: document.querySelector('#lgp-req-curl').textContent,
                headers: document.querySelector('#lgp-req-headers').textContent,
                knopTekst: document.querySelector('#lgp-toon-token').textContent.trim(),
                knopDisabled: document.querySelector('#lgp-toon-token').disabled,
            })"""
        )
        print(f"  na Uitvoeren: knop={toon1['knopTekst']!r} disabled={toon1['knopDisabled']}")
        print(f"    curl[:200]={toon1['curl'][:200]!r}")

        _assert(
            fake_token in toon1["curl"],
            f"T1 — curl-tekst bevat het ECHTE token ({fake_token!r})",
            fails,
        )
        _assert(
            "••••••••" not in toon1["curl"],
            "T1 — curl-tekst bevat GEEN masker-string (•••••••• is verdwenen)",
            fails,
        )
        _assert(
            fake_token in toon1["headers"],
            "T1 — headers-tekst bevat het ECHTE token (Authorization: Bearer <token>)",
            fails,
        )
        _assert(
            toon1["knopTekst"] == "Verberg token",
            f"T1 — knoptekst = 'Verberg token' (was: {toon1['knopTekst']!r})",
            fails,
        )
        _assert(
            toon1["knopDisabled"] is False,
            "T1 — knop is enabled",
            fails,
        )

        # Klik "Verberg token" — curl moet weer •••••••• tonen, knoptekst
        # gaat terug naar "Toon token".
        page.click("#lgp-toon-token")
        page.wait_for_timeout(80)
        toon2 = page.evaluate(
            """() => ({
                curl: document.querySelector('#lgp-req-curl').textContent,
                knopTekst: document.querySelector('#lgp-toon-token').textContent.trim(),
            })"""
        )
        print(f"  na klik Verberg: knop={toon2['knopTekst']!r}")
        print(f"    curl[:200]={toon2['curl'][:200]!r}")
        _assert(
            "••••••••" in toon2["curl"] and fake_token not in toon2["curl"],
            "T1 — na 'Verberg token'-klik: curl-tekst is gemaskeerd, geen echt token meer",
            fails,
        )
        _assert(
            toon2["knopTekst"] == "Toon token",
            f"T1 — na klik knoptekst = 'Toon token' (was: {toon2['knopTekst']!r})",
            fails,
        )
    finally:
        page.unroute("**/api/token/genereer")
        page.unroute("**/api/gql/uitvoer")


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
            _test_c1_contrast(page, fails)
            # Herstel voor T1 (nieuwe navigate om schoon te starten).
            page.goto(
                f"{BASE_URL}/?profiel=lean#lean-gql-playground",
                wait_until="domcontentloaded",
            )
            page.wait_for_function(
                """() => {
                    const cp = document.querySelector('#lgp-casus-popup');
                    return cp && cp.querySelectorAll('[role="option"]').length > 0;
                }""",
                timeout=15_000,
            )
            _test_t1_token(page, fails)
        finally:
            context.close()
            browser.close()

    print("\n══════════════════════════════════════════════════════════════")
    if fails:
        print(f"RESULTAAT: {len(fails)} assertie(s) FAILED:")
        for msg in fails:
            print(f"  - {msg}")
        sys.exit(1)
    print("RESULTAAT: alle ITEM-0190 assertions geslaagd.")
    sys.exit(0)


if __name__ == "__main__":
    run()
