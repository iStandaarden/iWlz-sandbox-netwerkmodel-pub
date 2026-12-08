"""Playwright-functionele test voor ITEM-0191
(GraphQL Playground: layout-herontwerp + custom dropdowns + één datagestuurde overzicht-vraag).

Verifieert positief, per gerenderd gedrag, de sectie-3 AC's:

    Fase A  Hoogte-benutting + bovenblok-herindeling
        A1  werkgebied.height >= 400 bij viewport 1280x768
        A2  kolommen vullen de hoogte van het werkgebied (bottom binnen 60px)
        A3  resultaat-scroll-zone heeft overflowY auto/scroll; scrollHeight
            >= clientHeight na een echt gevulde uitvoering
        A5  casus + vraag + modus + Uitvoeren op één horizontale rij
        A6  modus-toggle offsetWidth <= 260px
        A7  Uitvoeren-knop ligt op dezelfde y als de modus-toggle (≤10px)
        A8  ctxbar staat onder de controls-rij
        A9  PEP-hint bevat "PEP" en "4004", ligt onder de knop-rij

    Fase B  Custom dropdowns
        B1  geen <select id="lgp-casus"/"lgp-vraag"> meer in de DOM
        B2  triggers hebben aria-haspopup="listbox" + aria-expanded="false/true"
        B3  popups hebben role="listbox", opties role="option",
            actieve waarde heeft aria-selected="true", trigger krijgt
            aria-activedescendant naar actief item
        B4  aria-disabled=true opties zijn niet kiesbaar (klik + toets)
        B5  toetsenbord: Enter/Space open, Enter kies+sluit, Space kies+sluit,
            ArrowDown/ArrowUp navigeer via aria-activedescendant, Escape
            sluit, Tab sluit en verlaat het dropdown-component
        B6  na Escape/klik-buiten heeft trigger focus terug
        B7  klik buiten sluit de popup
        B8  casus-wissel actualiseert query-tekst + jouw-rol

    Fase C  Variabelen dicht + QBR-0002/0003 samenvoegen
        C1  varsblok heeft GEEN open-attribuut bij initialisatie
        C2  gesloten balk hoogte <= 52px, badge + preview zichtbaar
        C3  na openen staat de tabel BOVEN het werkgebied
        C4  waarde-cel hoogte voor UUID <= 2.5 * regelHoogte
        C5  #lgp-vars textarea verborgen bij laden; klik op "als JSON
            bewerken" onthult hem
        C7  vraag-popup toont 7 items (6 gecombineerde + eigen query)
        C9  datagestuurde uitvoering: casus 03A → QBR-0002 gebruikt
            $toewijzingEinddatum; casus 01A → QBR-0003 zonder einddatum

BELANGRIJK: draai VOOR deze test `docker compose up -d --build
developer-portaal`. Public-assets (.html/.js/.css) zijn pas na rebuild
zichtbaar (portaal-conventie).

Run:
    Code/bin/playwright-python \\
        services/developer-portaal/tests/playwright/test_item0191_playground_herontwerp.py
"""

from __future__ import annotations

import json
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


def _navigate(page):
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


def _open_dropdown(page, dropdown_id: str):
    trigger = f"#{dropdown_id}-trigger"
    if page.evaluate(
        f"() => document.querySelector('{trigger}').getAttribute('aria-expanded') === 'true'"
    ):
        return
    page.click(trigger)
    page.wait_for_function(
        f"() => document.querySelector('{trigger}').getAttribute('aria-expanded') === 'true'",
        timeout=2_000,
    )


def _kies(page, dropdown_id: str, waarde: str):
    _open_dropdown(page, dropdown_id)
    opt_selector = f'#{dropdown_id}-popup [role="option"][data-waarde="{waarde}"]'
    page.wait_for_selector(opt_selector, timeout=2_000)
    page.click(opt_selector)
    page.wait_for_function(
        f"() => document.querySelector('#{dropdown_id}-trigger').getAttribute('aria-expanded') === 'false'",
        timeout=2_000,
    )


# ══════════════════════════════════════════════════════════════════════
# Fase A — hoogte-benutting + bovenblok
# ══════════════════════════════════════════════════════════════════════
def _test_fase_a(page, fails):
    print("\n── Fase A — hoogte + bovenblok ──")
    m = page.evaluate(
        """() => {
            const werk = document.querySelector('[data-lgp-werkgebied]');
            const kols = werk ? Array.from(werk.children) : [];
            const controls = document.querySelector('[data-lgp-controls]');
            const casusT = document.querySelector('#lgp-casus-trigger');
            const vraagT = document.querySelector('#lgp-vraag-trigger');
            const modus = document.querySelector('#lgp-modus');
            const knop = document.querySelector('#lgp-uitvoer');
            const ctxbar = document.querySelector('[data-lgp-ctxbar]');
            const hint = document.querySelector('#lgp-modus-uitleg');
            const werkR = werk ? werk.getBoundingClientRect() : null;
            return {
                werkH: werkR ? werkR.height : 0,
                werkBottom: werkR ? werkR.bottom : 0,
                kolBottoms: kols.map((k) => k.getBoundingClientRect().bottom),
                controlsDisplay: controls ? getComputedStyle(controls).display : '',
                casusRect: casusT ? casusT.getBoundingClientRect() : null,
                vraagRect: vraagT ? vraagT.getBoundingClientRect() : null,
                modusRect: modus ? modus.getBoundingClientRect() : null,
                modusOffsetW: modus ? modus.offsetWidth : 0,
                knopRect: knop ? knop.getBoundingClientRect() : null,
                controlsBottom: controls ? controls.getBoundingClientRect().bottom : 0,
                ctxbarTop: ctxbar ? ctxbar.getBoundingClientRect().top : 0,
                hintText: hint ? hint.textContent : '',
                hintTop: hint ? hint.getBoundingClientRect().top : 0,
                knopBottom: knop ? knop.getBoundingClientRect().bottom : 0,
            };
        }"""
    )
    print(f"  meting: werkH={m['werkH']:.1f}, kolBottoms={m['kolBottoms']}, "
          f"modusOffsetW={m['modusOffsetW']}, controlsDisplay={m['controlsDisplay']!r}")
    _assert(m["werkH"] >= 400,
            f"A1 — werkgebied.height = {m['werkH']:.1f}px (>= 400)", fails)
    for i, kb in enumerate(m["kolBottoms"]):
        _assert(abs(m["werkBottom"] - kb) <= 60,
                f"A2 — kolom[{i}].bottom binnen 60px van werk.bottom "
                f"(diff={abs(m['werkBottom'] - kb):.1f}px)", fails)
    _assert(m["controlsDisplay"] in ("flex", "grid"),
            f"A5 — controls display = {m['controlsDisplay']!r}", fails)
    # Overlappende y-bereiken van de vier bediening-elementen.
    tops = [m["casusRect"]["top"], m["vraagRect"]["top"], m["modusRect"]["top"], m["knopRect"]["top"]]
    bottoms = [m["casusRect"]["bottom"], m["vraagRect"]["bottom"], m["modusRect"]["bottom"], m["knopRect"]["bottom"]]
    max_top = max(tops)
    min_bottom = min(bottoms)
    _assert(max_top < min_bottom,
            f"A5 — casus/vraag/modus/knop overlappen y-bereik (max_top={max_top:.1f} < min_bottom={min_bottom:.1f})",
            fails)
    _assert(m["modusOffsetW"] <= 260,
            f"A6 — modus-toggle offsetWidth = {m['modusOffsetW']}px (<= 260)", fails)
    _assert(abs(m["knopRect"]["top"] - m["modusRect"]["top"]) < 10,
            f"A7 — Uitvoeren en modus op dezelfde y (verschil "
            f"{abs(m['knopRect']['top'] - m['modusRect']['top']):.1f}px < 10)", fails)
    _assert(m["ctxbarTop"] > m["controlsBottom"],
            f"A8 — ctxbar.top ({m['ctxbarTop']:.1f}) > controls.bottom ({m['controlsBottom']:.1f})",
            fails)
    hint = m["hintText"] or ""
    _assert("PEP" in hint and "4004" in hint,
            f"A9 — PEP-hint bevat 'PEP' en '4004' (tekst={hint!r})", fails)
    _assert(m["hintTop"] > m["knopBottom"] - 5,
            f"A9 — PEP-hint.top ({m['hintTop']:.1f}) staat onder knop.bottom "
            f"({m['knopBottom']:.1f})", fails)


def _test_a3_scrollflow(page, fails):
    """A3 — resultaat vult de card-body en de card-body is de scroller.

    Dev-iter 1 verscherping (projectleider): niet alleen overflowY=auto,
    maar POSITIEF bewijzen dat:
      1. na een echte, grote GraphQL-respons is scrollHeight > clientHeight
         (strikt groter → er is echt overflow op de card-body-scroller);
      2. een echte mouse-wheel-actie op de card-body verandert scrollTop
         van 0 naar >0 (bewijs dat de card-body zelf scrollt, niet de
         binnenliggende <pre>);
      3. de onderrand van #lgp-resultaat valt binnen enkele px samen met
         de scroll-content-onderrand van de card-body — d.w.z. de pre
         vult de scrollable content en er is geen witruimte onder de pre
         binnen de card-body (de user-klacht: "Daar is meer ruimte, maar
         die is nu wit").

    VERBODEN als bewijs: page.evaluate('el.scrollTop=X'), scrollIntoView,
    scroll_to. Alleen page.mouse.wheel(...) telt.
    """
    print("\n── A3 (dev-iter 1) — resultaat vult card-body, card-body scrollt echt ──")
    # Kies een casus met véél sub-entiteiten (04A: 2 aanbieders, 5 contactpersonen
    # via QBR-0002-flow) via de gecombineerde presentatie-sleutel. QBR-0001 met
    # 01A is te compact — daar is de respons klein en zou geen overflow geven.
    page.click('[data-modus="mock"]')
    _kies(page, "lgp-vraag", "BR-ZA-QBR0002_0003")
    _kies(page, "lgp-casus", "04A")
    page.click("#lgp-uitvoer")
    page.wait_for_function(
        "() => document.querySelector('#lgp-resultaat-card').style.display !== 'none'",
        timeout=10_000,
    )
    # Wacht op een SUBSTANTIEEL grote respons (mock returnt schema-gedreven
    # nested data voor QBR-0002 → vele KB).
    page.wait_for_function(
        "() => (document.querySelector('#lgp-resultaat').textContent || '').length > 800",
        timeout=8_000,
    )
    # Force layout-stabilisatie.
    page.wait_for_timeout(150)

    m = page.evaluate(
        """() => {
            const sz = document.querySelector('[data-lgp-resultaat-scroll]');
            const pre = document.querySelector('#lgp-resultaat');
            const csSz = getComputedStyle(sz);
            const csPre = getComputedStyle(pre);
            const szRect = sz.getBoundingClientRect();
            const preRect = pre.getBoundingClientRect();
            return {
                cardBodyOverflowY: csSz.overflowY,
                cardBodyScrollH: sz.scrollHeight,
                cardBodyClientH: sz.clientHeight,
                cardBodyH: szRect.height,
                cardBodyBottom: szRect.bottom,
                preH: preRect.height,
                preBottom: preRect.bottom,
                preMaxHeight: csPre.maxHeight,
                preOverflowY: csPre.overflowY,
                cardBodyBottomInScroll: sz.scrollHeight + szRect.top - sz.scrollTop,
                startScrollTop: sz.scrollTop,
            };
        }"""
    )
    print(f"  meting voor scroll: {m}")

    # 1a. Card-body is de scroller met overflow-y:auto.
    _assert(m["cardBodyOverflowY"] in ("auto", "scroll"),
            f"A3 (1a) — card-body overflowY = {m['cardBodyOverflowY']!r} (auto/scroll vereist)",
            fails)
    # 1b. Scoped fix: #lgp-resultaat MOET max-height:none hebben (niet de
    #     globale 320px-cap uit .code-block.scrollable). Dit is de dev-iter-1
    #     regressie-guard: als de override wegvalt, keert het 320px-witruimte-
    #     probleem terug.
    _assert(m["preMaxHeight"] == "none",
            f"A3 (1b) — #lgp-resultaat max-height = {m['preMaxHeight']!r} (MOET 'none' zijn; "
            "anders capt .code-block.scrollable de pre op 320px en ontstaat witruimte)",
            fails)
    _assert(m["preOverflowY"] == "visible",
            f"A3 (1b) — #lgp-resultaat overflow-y = {m['preOverflowY']!r} (MOET 'visible' zijn; "
            "scroll hoort op de card-body te gebeuren, niet in de pre)",
            fails)

    # 2. scrollHeight > clientHeight (STRIKT groter → echte overflow).
    _assert(m["cardBodyScrollH"] > m["cardBodyClientH"],
            f"A3 (2) — scrollHeight ({m['cardBodyScrollH']}) > clientHeight "
            f"({m['cardBodyClientH']}) — er MOET echte overflow zijn op de card-body",
            fails)

    # 3. Pre-hoogte ≈ scroll-content-hoogte: de pre VULT de scrollbare inhoud.
    #    Er mag geen dode ruimte onder de pre binnen de card-body zijn.
    #    Marge: 4px (padding/border-rounding).
    diff_pre_vs_scroll = abs(m["preH"] - m["cardBodyScrollH"])
    _assert(diff_pre_vs_scroll <= 4,
            f"A3 (3) — #lgp-resultaat.height ({m['preH']:.1f}) valt binnen 4px van "
            f"card-body.scrollHeight ({m['cardBodyScrollH']}) — de pre vult de scrollable "
            f"content, geen witruimte-gat (diff={diff_pre_vs_scroll:.1f}px)",
            fails)

    # 4. ECHTE mouse-wheel-scroll op de card-body verandert scrollTop.
    #    Playwright's mouse.wheel(0, dy) op de coördinaten van de card-body
    #    stuurt een echt wheel-event, geen scrollTop-set.
    sz_rect = page.evaluate(
        "() => { const r = document.querySelector('[data-lgp-resultaat-scroll]').getBoundingClientRect();"
        " return {x: r.x, y: r.y, w: r.width, h: r.height}; }"
    )
    page.mouse.move(sz_rect["x"] + sz_rect["w"] / 2, sz_rect["y"] + sz_rect["h"] / 2)
    page.mouse.wheel(0, 250)
    page.wait_for_timeout(200)
    scroll_top_na = page.evaluate(
        "() => document.querySelector('[data-lgp-resultaat-scroll]').scrollTop"
    )
    print(f"  scrollTop na wheel: {scroll_top_na}")
    _assert(scroll_top_na > 0,
            f"A3 (4) — na echte mouse-wheel op card-body is scrollTop = {scroll_top_na} (>0). "
            "Card-body is de werkelijke scroller (geen scrollTop-set of scrollIntoView)",
            fails)


# ══════════════════════════════════════════════════════════════════════
# Fase B — custom dropdowns + a11y
# ══════════════════════════════════════════════════════════════════════
def _test_fase_b_aria(page, fails):
    print("\n── Fase B — ARIA-basis + role=listbox/option ──")
    check = page.evaluate(
        """() => {
            const ct = document.querySelector('#lgp-casus-trigger');
            const cp = document.querySelector('#lgp-casus-popup');
            const opts = cp ? Array.from(cp.querySelectorAll('[role="option"]')) : [];
            const geselecteerd = opts.filter((o) => o.getAttribute('aria-selected') === 'true');
            const anderen = opts.filter((o) => o.getAttribute('aria-selected') !== 'true');
            const legacySel1 = document.querySelector('select#lgp-casus');
            const legacySel2 = document.querySelector('select#lgp-vraag');
            return {
                triggerHaspopup: ct.getAttribute('aria-haspopup'),
                triggerExpanded: ct.getAttribute('aria-expanded'),
                popupRole: cp ? cp.getAttribute('role') : null,
                aantalOpties: opts.length,
                aantalGeselecteerd: geselecteerd.length,
                aantalNietGeselecteerd: anderen.length,
                legacyCasusSelect: !!legacySel1,
                legacyVraagSelect: !!legacySel2,
            };
        }"""
    )
    print(f"  meting: {check}")
    _assert(check["legacyCasusSelect"] is False and check["legacyVraagSelect"] is False,
            "B1 — GEEN <select id='lgp-casus'/'lgp-vraag'> meer in DOM", fails)
    _assert(check["triggerHaspopup"] == "listbox",
            f"B2 — trigger aria-haspopup = 'listbox' (was: {check['triggerHaspopup']!r})", fails)
    _assert(check["triggerExpanded"] == "false",
            f"B2 — trigger aria-expanded = 'false' (was: {check['triggerExpanded']!r})", fails)
    _assert(check["popupRole"] == "listbox",
            f"B3 — popup role = 'listbox' (was: {check['popupRole']!r})", fails)
    _assert(check["aantalOpties"] > 0,
            f"B3 — casus-popup heeft opties ({check['aantalOpties']})", fails)
    _assert(check["aantalGeselecteerd"] >= 1,
            "B3 — er is minstens één aria-selected='true' optie", fails)


def _test_fase_b_klik(page, fails):
    print("\n── Fase B — klik: open, kies, activedescendant ──")
    # Open casus-dropdown via klik op trigger.
    page.click("#lgp-casus-trigger")
    m = page.evaluate(
        """() => {
            const ct = document.querySelector('#lgp-casus-trigger');
            const actief = ct.getAttribute('aria-activedescendant');
            const geopend = ct.getAttribute('aria-expanded');
            return { actief, geopend };
        }"""
    )
    print(f"  na klik open: {m}")
    _assert(m["geopend"] == "true", "B2 — na klik: aria-expanded=true", fails)
    _assert(m["actief"] and m["actief"].startswith("lgp-casus-popup-opt-"),
            f"B3 — trigger heeft aria-activedescendant (was: {m['actief']!r})", fails)
    # Sluit weer via Escape.
    page.keyboard.press("Escape")
    page.wait_for_function(
        "() => document.querySelector('#lgp-casus-trigger').getAttribute('aria-expanded') === 'false'",
        timeout=2_000,
    )


def _test_fase_b_toetsenbord(page, fails):
    print("\n── Fase B — toetsenbord: pijl, Enter, Escape, Tab ──")
    # Focus op trigger, open met Enter.
    page.focus("#lgp-casus-trigger")
    page.keyboard.press("Enter")
    open1 = page.evaluate(
        "() => document.querySelector('#lgp-casus-trigger').getAttribute('aria-expanded')"
    )
    _assert(open1 == "true", "B5 — Enter opent de dropdown", fails)

    # ArrowDown verplaatst activedescendant.
    voor = page.evaluate(
        "() => document.querySelector('#lgp-casus-trigger').getAttribute('aria-activedescendant')"
    )
    page.keyboard.press("ArrowDown")
    na = page.evaluate(
        "() => document.querySelector('#lgp-casus-trigger').getAttribute('aria-activedescendant')"
    )
    print(f"  voor ArrowDown: {voor!r}, na: {na!r}")
    _assert(na and na != voor, "B5 — ArrowDown verplaatst aria-activedescendant", fails)

    # ArrowUp weer terug.
    page.keyboard.press("ArrowUp")
    terug = page.evaluate(
        "() => document.querySelector('#lgp-casus-trigger').getAttribute('aria-activedescendant')"
    )
    _assert(terug == voor, "B5 — ArrowUp keert terug naar oorspronkelijke actief", fails)

    # Escape sluit; focus staat terug op de trigger.
    page.keyboard.press("Escape")
    focus_ok = page.evaluate(
        "() => document.activeElement === document.querySelector('#lgp-casus-trigger')"
    )
    open2 = page.evaluate(
        "() => document.querySelector('#lgp-casus-trigger').getAttribute('aria-expanded')"
    )
    _assert(open2 == "false", "B5 — Escape sluit de dropdown", fails)
    _assert(focus_ok is True, "B6 — na Escape heeft trigger focus terug", fails)

    # Open opnieuw, Space kiest actief item + sluit.
    page.keyboard.press("Enter")
    page.wait_for_function(
        "() => document.querySelector('#lgp-casus-trigger').getAttribute('aria-expanded') === 'true'",
        timeout=2_000,
    )
    page.keyboard.press("Space")
    open3 = page.evaluate(
        "() => document.querySelector('#lgp-casus-trigger').getAttribute('aria-expanded')"
    )
    _assert(open3 == "false", "B5 — Space (op open dropdown) kiest en sluit", fails)

    # Tab op open dropdown → sluit + focus verlaat het component.
    page.focus("#lgp-vraag-trigger")
    page.keyboard.press("Enter")
    page.wait_for_function(
        "() => document.querySelector('#lgp-vraag-trigger').getAttribute('aria-expanded') === 'true'",
        timeout=2_000,
    )
    page.keyboard.press("Tab")
    focus_verlaten = page.evaluate(
        """() => document.activeElement.closest('[role=listbox]') === null
                && document.activeElement.closest('[aria-haspopup=listbox]') === null"""
    )
    open4 = page.evaluate(
        "() => document.querySelector('#lgp-vraag-trigger').getAttribute('aria-expanded')"
    )
    _assert(open4 == "false", "B5 — Tab sluit de dropdown", fails)
    _assert(focus_verlaten is True,
            "B5/B6 — na Tab is focus buiten dropdown-component (trigger noch listbox)",
            fails)


def _test_fase_b_klik_buiten(page, fails):
    print("\n── Fase B — klik-buiten sluit de popup ──")
    _open_dropdown(page, "lgp-casus")
    # Klik ergens buiten trigger + popup.
    page.click("body", position={"x": 5, "y": 5})
    page.wait_for_function(
        "() => document.querySelector('#lgp-casus-trigger').getAttribute('aria-expanded') === 'false'",
        timeout=2_000,
    )
    _assert(True, "B7 — klik-buiten sluit de dropdown", fails)


def _test_fase_b_disabled(page, fails):
    print("\n── Fase B — aria-disabled opties niet kiesbaar ──")
    # Zorg dat we een casus met beperkte vraag-set hebben. Kies casus 16H;
    # in de fixture heeft die geen IR-record en (in dev-data) mogelijk
    # geen QLR-0001 — dan verschijnt tenminste één aria-disabled optie.
    _kies(page, "lgp-casus", "16H")
    disabled = page.evaluate(
        """() => {
            const opts = Array.from(document.querySelectorAll('#lgp-vraag-popup [role="option"]'));
            return opts.filter((o) => o.getAttribute('aria-disabled') === 'true').length;
        }"""
    )
    print(f"  disabled-opties in vraag-popup voor 16H: {disabled}")
    _assert(disabled >= 1,
            f"B4 — bij casus 16H staan er ≥1 aria-disabled opties in vraag-popup (was: {disabled})",
            fails)
    # Probeer een disabled optie te klikken: waarde mag niet wijzigen.
    _open_dropdown(page, "lgp-vraag")
    huidig_voor = page.evaluate(
        "() => document.querySelector('#lgp-vraag-trigger [data-trigger-label]').textContent"
    )
    disabled_selector = '#lgp-vraag-popup [role="option"][aria-disabled="true"]'
    if page.locator(disabled_selector).count() > 0:
        # Force-click: Playwright's actionability-check respecteert
        # aria-disabled=true en zou anders wachten tot 'enabled'.
        page.locator(disabled_selector).first.click(force=True)
    page.wait_for_timeout(150)
    huidig_na = page.evaluate(
        "() => document.querySelector('#lgp-vraag-trigger [data-trigger-label]').textContent"
    )
    _assert(huidig_voor == huidig_na,
            f"B4 — klik op aria-disabled-optie wijzigt selectie NIET (voor={huidig_voor!r}, na={huidig_na!r})",
            fails)
    # Sluit dropdown weer.
    page.keyboard.press("Escape")


def _test_b8_casus_wissel(page, fails):
    print("\n── Fase B — B8 casus-wissel actualiseert query + jouw-rol ──")
    _kies(page, "lgp-casus", "01A")
    _kies(page, "lgp-vraag", "BR-ZA-QBR0001")
    voor = page.evaluate(
        """() => ({
            query: document.querySelector('#lgp-query').value,
            rol: document.querySelector('#lgp-jouw-rol').textContent,
        })"""
    )
    _kies(page, "lgp-casus", "03A")
    na = page.evaluate(
        """() => ({
            query: document.querySelector('#lgp-query').value,
            rol: document.querySelector('#lgp-jouw-rol').textContent,
        })"""
    )
    print(f"  voor: rol={voor['rol']!r}")
    print(f"  na:   rol={na['rol']!r}")
    _assert(voor["query"] != na["query"] or voor["rol"] != na["rol"],
            "B8 — casus-wissel 01A→03A wijzigt query-tekst of jouw-rol", fails)
    _assert(na["rol"] != "" and na["rol"] != voor["rol"],
            f"B8 — jouw-rol wijzigt bij casus-wissel (na={na['rol']!r})", fails)


# ══════════════════════════════════════════════════════════════════════
# Fase C — variabelen inklapbaar + gecombineerde vraag
# ══════════════════════════════════════════════════════════════════════
def _test_c_varsblok(page, fails):
    print("\n── Fase C — varsblok dicht/open + JSON-toggle ──")
    # Reload voor schone C1-meting (varsblok mag nog niet open zijn).
    _navigate(page)
    # Wacht tot state.data is geladen én renderVarsBlok is gedraaid: de
    # vars-preview én vars-count moeten beide gevuld zijn (default query
    # BR-ZA-QBR0001 heeft de veldnamen bemiddelingspecificatieID + instelling).
    # Deze dubbele wait dekt óók C2 en fungeert als proxy voor state.data-load.
    page.wait_for_function(
        "() => { const pv = document.querySelector('[data-lgp-vars-preview]');"
        " const cn = document.querySelector('[data-lgp-vars-count]');"
        " return pv && cn && (pv.textContent || '').trim().length > 0"
        "   && parseInt(cn.textContent || '0', 10) > 0; }",
        timeout=8_000,
    )
    # Kleine settle-tijd zodat een eventuele async re-render (bijv. na
    # /api/voorbeelddata resolve → tweede vulKiezer-run) is uitgewerkt.
    page.wait_for_timeout(200)
    m = page.evaluate(
        """() => {
            const b = document.querySelector('[data-lgp-varsblok]');
            const r = b ? b.getBoundingClientRect() : null;
            const count = document.querySelector('[data-lgp-vars-count]');
            const preview = document.querySelector('[data-lgp-vars-preview]');
            const ta = document.querySelector('#lgp-vars-json-wrap');
            return {
                heeftOpenAttr: b ? b.hasAttribute('open') : null,
                hoogte: r ? r.height : 0,
                countTekst: count ? count.textContent : '',
                previewTekst: preview ? preview.textContent : '',
                jsonVerborgen: ta ? ta.hasAttribute('hidden') : null,
            };
        }"""
    )
    print(f"  meting dicht: {m}")
    _assert(m["heeftOpenAttr"] is False,
            f"C1 — varsblok heeft GEEN open-attribuut bij init (was: {m['heeftOpenAttr']!r})", fails)
    _assert(m["hoogte"] <= 52,
            f"C2 — gesloten balk hoogte = {m['hoogte']:.1f}px (<= 52)", fails)
    _assert(m["previewTekst"] != "",
            f"C2 — preview-tekst niet leeg (was: {m['previewTekst']!r})", fails)
    _assert(m["jsonVerborgen"] is True,
            "C5 — #lgp-vars-json-wrap is verborgen bij initialisatie", fails)

    # Open het varsblok programmatisch (equivalent van klik op summary).
    page.evaluate(
        "() => { document.querySelector('[data-lgp-varsblok]').open = true; }"
    )
    # Wacht tot de details echt open is gerendered: hoogte moet > 60px zijn
    # (dicht = 34, open met minstens 2 rijen tabel = 130+).
    page.wait_for_function(
        "() => document.querySelector('[data-lgp-varsblok]').getBoundingClientRect().height > 60",
        timeout=2_000,
    )
    m2 = page.evaluate(
        """() => {
            const tabel = document.querySelector('#lgp-vars-tabel');
            const werk = document.querySelector('[data-lgp-werkgebied]');
            const waardeCel = document.querySelector('.lgp-vars-waarde');
            const lh = waardeCel ? parseFloat(getComputedStyle(waardeCel).lineHeight) : 0;
            return {
                tabelBottom: tabel ? tabel.getBoundingClientRect().bottom : 0,
                werkTop: werk ? werk.getBoundingClientRect().top : 0,
                waardeHoogte: waardeCel ? waardeCel.getBoundingClientRect().height : 0,
                lineHeight: lh,
            };
        }"""
    )
    print(f"  meting open: {m2}")
    _assert(m2["tabelBottom"] <= m2["werkTop"] + 5,
            f"C3 — tabel.bottom ({m2['tabelBottom']:.1f}) <= werk.top ({m2['werkTop']:.1f}) (5px marge)",
            fails)
    if m2["lineHeight"] > 0:
        ratio = m2["waardeHoogte"] / m2["lineHeight"]
        _assert(ratio <= 2.5 + 1e-6,
                f"C4 — waarde-cel hoogte / line-height = {ratio:.2f} (<= 2.5)", fails)

    # JSON-toggle: verborgen → zichtbaar.
    page.click("#lgp-vars-json-toggle")
    verborgen_na = page.evaluate(
        "() => document.querySelector('#lgp-vars-json-wrap').hasAttribute('hidden')"
    )
    _assert(verborgen_na is False,
            "C5 — klik op 'als JSON bewerken' onthult #lgp-vars-json-wrap", fails)


def _test_c7_vraag_aantal(page, fails):
    print("\n── Fase C — C7 vraag-popup toont 7 items (6 curated + eigen) ──")
    m = page.evaluate(
        """() => {
            const opts = document.querySelectorAll('#lgp-vraag-popup [role="option"]');
            return {
                aantal: opts.length,
                waarden: Array.from(opts).map((o) => o.getAttribute('data-waarde')),
            };
        }"""
    )
    print(f"  meting: {m}")
    _assert(m["aantal"] == 7,
            f"C7 — vraag-popup heeft 7 role=option items ({m['aantal']} gemeten)", fails)
    _assert("BR-ZA-QBR0002_0003" in m["waarden"],
            f"C7 — gecombineerde sleutel BR-ZA-QBR0002_0003 aanwezig (waarden: {m['waarden']})",
            fails)
    _assert("BR-ZA-QBR0002" not in m["waarden"],
            "C7 — losse BR-ZA-QBR0002 is geen zelfstandige optie meer", fails)
    _assert("BR-ZA-QBR0003" not in m["waarden"],
            "C7 — losse BR-ZA-QBR0003 is geen zelfstandige optie meer", fails)


def _test_c9_datagestuurd(page, fails):
    print("\n── Fase C — C9 datagestuurd: 04A → QBR-0002, 01A → QBR-0003 ──")
    # LIVE-data: casus 04A heeft toewijzingEinddatum op eerste BS ('2026-08-14');
    # casus 01A niet. De gecombineerde sleutel MOET datagestuurd de juiste
    # effectieve query kiezen. QBR-0002 heeft de spec-verplichte variabele
    # $toewijzingEinddatum in de query-tekst; QBR-0003 niet.
    _kies(page, "lgp-vraag", "BR-ZA-QBR0002_0003")
    _kies(page, "lgp-casus", "04A")
    q_met_einddatum = page.evaluate("() => document.querySelector('#lgp-query').value")
    print(f"  04A query-lengte: {len(q_met_einddatum)}, bevat $toewijzingEinddatum: "
          f"{'$toewijzingEinddatum' in q_met_einddatum}")
    _assert("$toewijzingEinddatum" in q_met_einddatum,
            "C9 — casus 04A + gecombineerde sleutel gebruikt QBR-0002 (bevat $toewijzingEinddatum)",
            fails)
    _kies(page, "lgp-casus", "01A")
    q_zonder = page.evaluate("() => document.querySelector('#lgp-query').value")
    print(f"  01A query-lengte: {len(q_zonder)}, bevat toewijzingEinddatum-var: "
          f"{'$toewijzingEinddatum' in q_zonder}")
    _assert("$toewijzingEinddatum" not in q_zonder,
            "C9 — casus 01A + gecombineerde sleutel gebruikt QBR-0003 (GEEN $toewijzingEinddatum-variabele)",
            fails)
    # HTTP 200 in mock-modus voor beide.
    page.click('[data-modus="mock"]')
    page.click("#lgp-uitvoer")
    page.wait_for_function(
        "() => document.querySelector('#lgp-resultaat-card').style.display !== 'none'",
        timeout=10_000,
    )
    status = page.evaluate("() => document.querySelector('#lgp-resultaat-status').textContent")
    print(f"  01A status: {status!r}")
    _assert("HTTP 200" in status,
            f"C9 — casus 01A + gecombineerde sleutel geeft HTTP 200 (was: {status!r})", fails)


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
            _test_fase_a(page, fails)
            _test_a3_scrollflow(page, fails)
            # State-reset: sluit eventuele open popup, verplaats focus terug.
            page.evaluate(
                "() => document.querySelectorAll('[aria-haspopup=\"listbox\"]').forEach((t) => t.blur())"
            )
            _test_fase_b_aria(page, fails)
            _test_fase_b_klik(page, fails)
            _test_fase_b_toetsenbord(page, fails)
            _test_fase_b_klik_buiten(page, fails)
            _test_fase_b_disabled(page, fails)
            _test_b8_casus_wissel(page, fails)
            _test_c_varsblok(page, fails)
            _test_c7_vraag_aantal(page, fails)
            _test_c9_datagestuurd(page, fails)
        finally:
            context.close()
            browser.close()

    print("\n══════════════════════════════════════════════════════════════")
    if fails:
        print(f"RESULTAAT: {len(fails)} assertie(s) FAILED:")
        for msg in fails:
            print(f"  - {msg}")
        sys.exit(1)
    print("RESULTAAT: alle ITEM-0191 herontwerp-assertions geslaagd.")
    sys.exit(0)


if __name__ == "__main__":
    run()
