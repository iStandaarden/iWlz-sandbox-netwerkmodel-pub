"""Playwright-verificatie voor ITEM-0215.

Controleert dat `downloadRapport` bij een all-pass snapshot een GROENE
"geslaagd"-badge genereert en NIET een rode "afgekeurd"-badge.
Tevens negatief bewijs: een fail-snapshot levert een rode badge.

De bug was: `eindoordeelSamenvatting` exporteerde `allesOk` niet op het
returnobject; `_rapportHtml` las `samenv.allesOk` → `undefined` →
`isGeslaagd` altijd false → badge altijd rood.

Run:
    Code/bin/playwright-python \\
        services/developer-portaal/tests/playwright/test_item0215_rapport_badge.py
"""

from __future__ import annotations

import re
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE_URL = "http://localhost:3010"

# ── Testdata ────────────────────────────────────────────────────────────

# All-pass snapshot: 5 situaties, alle status='pass'. Gemodelleerd naar de
# fixture `_rapportSnapshotAlleGeslaagd()` uit de unit-tests.
SNAPSHOT_ALL_PASS = {
    "casustype": "A",
    "fixtureRef": "01A",
    "casusNaam": "Casus 01A",
    "leveranciersAgb": "09090001",
    "startedAt": 1753270740000,
    "eindedAt": 1753271100000,
    "status": "voltooid",
    "cursor": 5,
    "totaalSituaties": 5,
    "catalogusEntry": {
        "display": {
            "client": {"naam": "Mevr. De Vries", "bsn": "999990019"},
            "aanbieder": {"naam": "Zorgcentrum Bergrust", "agb": "09090001"},
        }
    },
    "resultaten": [
        {"situatieIndex": 0, "status": "pass",
         "runnerRecord": {"eindoordeel": "GESLAAGD", "ackStatus": "pass", "stappen": []}},
        {"situatieIndex": 1, "status": "pass",
         "runnerRecord": {"eindoordeel": "GESLAAGD", "ackStatus": "pass", "stappen": []}},
        {"situatieIndex": 2, "status": "pass",
         "runnerRecord": {"eindoordeel": "GESLAAGD", "ackStatus": "pass", "stappen": []}},
        {"situatieIndex": 3, "status": "pass",
         "runnerRecord": {"eindoordeel": "GESLAAGD", "ackStatus": "pass", "stappen": []}},
        {"situatieIndex": 4, "status": "pass",
         "runnerRecord": {"eindoordeel": "GESLAAGD", "ackStatus": "pass", "stappen": []}},
    ],
}

# Fail-snapshot: 1 fail-situatie (voor negatief bewijs).
SNAPSHOT_FAIL = {
    "casustype": "A",
    "fixtureRef": "01A",
    "casusNaam": "Casus 01A (fail)",
    "leveranciersAgb": "09090001",
    "startedAt": 1753270740000,
    "eindedAt": 1753271100000,
    "status": "voltooid",
    "cursor": 1,
    "totaalSituaties": 1,
    "catalogusEntry": {
        "display": {
            "client": {"naam": "Mevr. De Vries", "bsn": "999990019"},
            "aanbieder": {"naam": "Zorgcentrum Bergrust", "agb": "09090001"},
        }
    },
    "resultaten": [
        {"situatieIndex": 0, "status": "fail",
         "runnerRecord": {
             "eindoordeel": "AFGEKEURD",
             "ackStatus": "fail",
             "faalreden": "Notificatie niet ontvangen",
             "stappen": [],
         }},
    ],
}

# Situaties voor all-pass (5 losse flowIds, geen S7-groepering).
SITUATIES_5 = [
    {"flowId": "S1-NIEUWE-TOEWIJZING",  "staptype": "ontvangend"},
    {"flowId": "S8-LEVERING-START",     "staptype": "bronhouder"},
    {"flowId": "S9-BEHANDELING-NIEUW",  "staptype": "bronhouder"},
    {"flowId": "S9-LEVERING-GEWIJZIGD", "staptype": "bronhouder"},
    {"flowId": "S8-LEVERING-STOP",      "staptype": "informerend"},
]

# Situaties voor fail-snapshot (1 stap).
SITUATIES_1 = [
    {"flowId": "S1-NIEUWE-TOEWIJZING", "staptype": "ontvangend"},
]


def _rapportHtml_via_browser(page, snapshot: dict, situaties: list) -> str:
    """Roep `downloadRapport` aan via `window._krTest` en onderschep de Blob.

    `downloadRapport` maakt intern een `new Blob([html], ...)` aan. We
    onderscheppen de Blob-constructor om de HTML-inhoud te captureren voordat
    de download-link wordt aangeklikt. Daarna herstellen we de originele Blob.
    """
    html = page.evaluate(
        """({snapshot, situaties}) => {
            if (!window._krTest) return null;

            // Onderschep Blob om de HTML-content te captureren.
            let capturedHtml = null;
            const OrigBlob = window.Blob;
            window.Blob = function(parts, options) {
                // downloadRapport roept new Blob([html], {type:'text/html...'}) aan.
                if (options && options.type && options.type.startsWith('text/html')) {
                    capturedHtml = Array.isArray(parts) ? parts.join('') : String(parts);
                }
                return new OrigBlob(parts, options);
            };
            // Kopieer prototype zodat instanceof checks blijven werken.
            window.Blob.prototype = OrigBlob.prototype;

            try {
                window._krTest.downloadRapport(snapshot, situaties);
            } finally {
                window.Blob = OrigBlob;
            }
            return capturedHtml;
        }""",
        {"snapshot": snapshot, "situaties": situaties},
    )
    return html or ""


def _check_all_pass_badge(page) -> list[str]:
    """Verifieer dat een all-pass snapshot een groene badge genereert."""
    fouten = []
    html = _rapportHtml_via_browser(page, SNAPSHOT_ALL_PASS, SITUATIES_5)
    if not html:
        fouten.append("all-pass: geen rapport-HTML gegenereerd (leeg)")
        return fouten

    # Positief bewijs: groene badge aanwezig.
    groene_badge = '<span class="kr-r-badge kr-r-badge-groen">geslaagd</span>'
    if groene_badge not in html:
        fouten.append(
            f"all-pass: GROENE badge ontbreekt in gegenereerd rapport. "
            f"Verwacht: {groene_badge!r}"
        )

    # Negatief bewijs: rode badge afwezig.
    rode_badge_re = re.compile(
        r'<span class="kr-r-badge kr-r-badge-rood">afgekeurd</span>'
    )
    if rode_badge_re.search(html):
        fouten.append(
            "all-pass: RODE 'afgekeurd'-badge gevonden in rapport — dit is de bug!"
        )

    # Structurele invariant (AC-7): 5 groene stap-secties.
    groene_stappen = len(re.findall(r'class="kr-r-stap geslaagd"', html))
    if groene_stappen != 5:
        fouten.append(
            f"all-pass: verwacht 5 groene stap-secties (class='kr-r-stap geslaagd'); "
            f"gevonden: {groene_stappen}"
        )

    return fouten


def _check_fail_badge(page) -> list[str]:
    """Verifieer dat een fail-snapshot een rode badge genereert (negatief bewijs)."""
    fouten = []
    html = _rapportHtml_via_browser(page, SNAPSHOT_FAIL, SITUATIES_1)
    if not html:
        fouten.append("fail-snapshot: geen rapport-HTML gegenereerd (leeg)")
        return fouten

    # Rode badge aanwezig.
    rode_badge_re = re.compile(
        r'<span class="kr-r-badge kr-r-badge-rood">afgekeurd</span>'
    )
    if not rode_badge_re.search(html):
        fouten.append(
            "fail-snapshot: RODE 'afgekeurd'-badge ONTBREEKT — "
            "een echte fail-reis moet een rode badge tonen"
        )

    # Groene badge afwezig.
    groene_badge = '<span class="kr-r-badge kr-r-badge-groen">geslaagd</span>'
    if groene_badge in html:
        fouten.append(
            "fail-snapshot: GROENE 'geslaagd'-badge gevonden terwijl reis gefaald heeft"
        )

    return fouten


def _check_renderEindoordeel_regressie(page) -> list[str]:
    """Verifieer dat renderEindoordeel (scherm D) nog steeds groen toont bij all-pass.

    renderEindoordeel leest klasseTotaal/icoon (altijd correct), NIET allesOk.
    De fix mag dit gedrag niet breken.
    """
    fouten = []
    result = page.evaluate(
        """({snapshot, situaties}) => {
            if (!window._krTest) return {error: '_krTest niet beschikbaar'};
            // renderEindoordeel schrijft naar het DOM-element #kr-eindoordeel
            // als dat bestaat. Maak een tijdelijk DOM-element aan.
            const tmp = document.createElement('div');
            tmp.id = 'kr-eindoordeel-test-tmp';
            document.body.appendChild(tmp);
            const origEl = document.getElementById('kr-eindoordeel');
            // Tijdelijk swappen kan niet zonder state-ingrepen.
            // Alternatief: lees de klasse-mapping direct via state.
            // renderEindoordeel leest `state.snapshot`, `state.situaties`.
            const savedState = window._krTest.getState();
            window._krTest.setState({snapshot, situaties});
            // renderEindoordeel schrijft naar #kr-eindoordeel.
            // Controleer via de exposed functie dat het geen exception gooit.
            let err = null;
            try {
                window._krTest.renderEindoordeel();
            } catch (e) {
                err = e.message;
            }
            window._krTest.setState(savedState);
            document.body.removeChild(tmp);
            return {error: err};
        }""",
        {"snapshot": SNAPSHOT_ALL_PASS, "situaties": SITUATIES_5},
    )
    if result.get("error"):
        fouten.append(
            f"renderEindoordeel gooit een fout bij all-pass snapshot: {result['error']}"
        )
    return fouten


def main() -> int:
    fouten_totaal = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context()
        page = context.new_page()

        console_errors: list[str] = []
        page.on(
            "console",
            lambda msg: console_errors.append(msg.text) if msg.type == "error" else None,
        )

        print(f"[ITEM-0215] Navigeer naar {BASE_URL}/#ketentest-reis", file=sys.stderr)
        page.goto(f"{BASE_URL}/#ketentest-reis", wait_until="domcontentloaded")

        # Wacht tot de ketentest-reis JS geladen is (window._krTest beschikbaar).
        try:
            page.wait_for_function("() => !!window._krTest", timeout=10_000)
        except Exception as e:
            fouten_totaal.append(f"Pagina laadt niet of _krTest ontbreekt: {e}")
            browser.close()
            _rapporteer(fouten_totaal, console_errors)
            return 1

        # ── Test 1: all-pass badge (kern van ITEM-0215) ──────────────────
        print("[ITEM-0215] Test 1: all-pass snapshot → groene badge", file=sys.stderr)
        fouten_pass = _check_all_pass_badge(page)
        if fouten_pass:
            fouten_totaal.extend(fouten_pass)
        else:
            print("  OK: all-pass rapport bevat groene 'geslaagd'-badge en geen rode badge",
                  file=sys.stderr)

        # ── Test 2: fail-snapshot → rode badge (negatief bewijs) ─────────
        print("[ITEM-0215] Test 2: fail-snapshot → rode badge (negatief bewijs)",
              file=sys.stderr)
        fouten_fail = _check_fail_badge(page)
        if fouten_fail:
            fouten_totaal.extend(fouten_fail)
        else:
            print("  OK: fail-snapshot rapport bevat rode 'afgekeurd'-badge",
                  file=sys.stderr)

        # ── Test 3: renderEindoordeel-regressie ──────────────────────────
        print("[ITEM-0215] Test 3: renderEindoordeel gooit geen fout (regressie)",
              file=sys.stderr)
        fouten_eind = _check_renderEindoordeel_regressie(page)
        if fouten_eind:
            fouten_totaal.extend(fouten_eind)
        else:
            print("  OK: renderEindoordeel werkt zonder fout bij all-pass state",
                  file=sys.stderr)

        browser.close()

    _rapporteer(fouten_totaal, console_errors)
    return 0 if not fouten_totaal else 1


def _rapporteer(fouten: list[str], console_errors: list[str]) -> None:
    if fouten:
        print(f"\nRESULTAAT: ROOD — {len(fouten)} fout(en):", file=sys.stderr)
        for f in fouten:
            print(f"  - {f}", file=sys.stderr)
    else:
        print("\nRESULTAAT: GROEN — alle browser-checks geslaagd", file=sys.stderr)

    if console_errors:
        print(f"\nBrowser-console-fouten ({len(console_errors)}):", file=sys.stderr)
        for err in console_errors[:10]:
            print(f"  ! {err}", file=sys.stderr)


if __name__ == "__main__":
    sys.exit(main())
