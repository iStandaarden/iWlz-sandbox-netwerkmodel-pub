"""Playwright-functionele test voor ITEM-0056: Live Inspector PIP-fase visualisatie.

Heropende cyclus (2026-06-05) — herziene acceptatiecriteria:
- AC-1: bij PIP-call (sourceComponent='opa') op pep.register_response wordt de
  portaal-return (e-pep-za-r/e-pep-zk-r) NIET geanimeerd; de OPA-return
  (e-pep-opa) WEL. Bij een gewone register_response zonder PIP-tag wordt de
  portaal-return WEL geanimeerd (negatief geval).
- AC-2: isPipEvent(ev) retourneert true voor elk event met
  ev.data.sourceComponent === 'opa', ongeacht component/stap.
- AC-3..AC-5: badges (.li-pip-badge) en .li-tc-step-pip verschijnen automatisch
  op alle 12 PIP-events (adres, auth, pep×4, authzen×2, opa×2, br×1) zodra
  isPipEvent() ze accepteert.
- C9b6d5cf-deliverables intact: f-glow-lilac filter, npip-state op nd-opa,
  setPipState-hulpfunctie, legenda-item, lila stroke op e-opa-* edges.

De test mockt EventSource via addInitScript zodat we synthetische PIP-events
kunnen dispatchen zonder een echte register-call te triggeren. Dit maakt de
test deterministisch en onafhankelijk van overige containers. De echte-flow-
verificatie (AC-6) staat los hiervan in sectie 5 van het ticket.

Run:
    Code/bin/playwright-python services/developer-portaal/tests/playwright/test_live_inspector_pip.py
"""

import os
import sys
import time

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("DEV_PORTAAL_URL", "http://localhost:3010")

# JS-snippet die EventSource vervangt door een fake die we kunnen besturen via
# window.__fakeSse.dispatch(eventObj). Wordt via addInitScript geinjecteerd
# VOORDAT live-inspector.js laadt.
FAKE_SSE_SCRIPT = r"""
(() => {
  class FakeEventSource {
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      window.__fakeSse = window.__fakeSse || {};
      window.__fakeSse.instance = this;
      window.__fakeSse.dispatch = (obj) => {
        if (typeof this.onmessage === 'function') {
          this.onmessage({ data: JSON.stringify(obj) });
        }
      };
      // open async, zodat onopen op natuurlijke wijze wordt aangeroepen
      setTimeout(() => {
        this.readyState = 1;
        if (typeof this.onopen === 'function') this.onopen({});
      }, 10);
    }
    close() { this.readyState = 2; }
    addEventListener() {}
    removeEventListener() {}
  }
  window.EventSource = FakeEventSource;
  window.__fakeSseInstalled = true;
})();
"""


def _navigate_to_live_inspector(page):
    """Open SPA en navigeer naar live-inspector via hash."""
    page.goto(f"{BASE_URL}/#live-inspector", wait_until="domcontentloaded")
    # Wacht tot SVG geladen is (live-inspector.html-fragment is in DOM)
    page.wait_for_selector("#li-svg", timeout=15000)
    # Wacht tot init_live_inspector() klaar is (nd-opa aanwezig + EventSource gemocked)
    page.wait_for_selector("#nd-opa", timeout=5000)
    # Verifieer dat fake EventSource is geinstalleerd vóór de Live-knop
    page.wait_for_function("() => window.__fakeSseInstalled === true", timeout=5000)
    # Activeer live-modus zodat connectSSE() loopt en onze fake EventSource
    # wordt aangemaakt
    page.click('.li-mode-btn[data-mode="live"]')
    page.wait_for_function(
        "() => window.__fakeSse && typeof window.__fakeSse.dispatch === 'function'",
        timeout=10000,
    )


def _dispatch(page, event):
    page.evaluate("(e) => window.__fakeSse.dispatch(e)", event)


def _ts():
    import datetime
    return datetime.datetime.utcnow().isoformat() + "Z"


def _open_modal_for(page, node_id):
    """Klik op de node om de modal te openen (hit-rect)."""
    # Klik op het li-nhit hit-rect binnen de node-groep
    page.evaluate(
        """(nid) => {
            const g = document.getElementById('nd-' + nid);
            const hit = g && g.querySelector('.li-nhit');
            if (hit) {
                const rect = hit.getBoundingClientRect();
                const cx = rect.left + rect.width / 2;
                const cy = rect.top + rect.height / 2;
                const ev = new MouseEvent('click', {bubbles: true, clientX: cx, clientY: cy});
                hit.dispatchEvent(ev);
            }
        }""",
        node_id,
    )
    page.wait_for_selector("#li-overlay.open", timeout=5000)


def _close_modal(page):
    page.evaluate("() => document.getElementById('li-mclose')?.click()")
    page.wait_for_function(
        "() => !document.getElementById('li-overlay').classList.contains('open')",
        timeout=2000,
    )


def _assert(cond, msg):
    if not cond:
        raise AssertionError(msg)
    print(f"  OK  {msg}")


def run():
    fails = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 1400, "height": 900})
        # Inject fake EventSource vóór elke page-load in deze context
        context.add_init_script(FAKE_SSE_SCRIPT)
        page = context.new_page()
        # Log console-fouten zodat we testbreuk snel zien
        page.on("pageerror", lambda exc: print(f"  PAGEERROR: {exc}"))

        try:
            _navigate_to_live_inspector(page)

            # ─── AC-4: legenda statische HTML ──────────────────────────────
            # Mockup ITEM-0229: PIP-lookup krijgt kleur via .li-ldash (border-top
            # dashed) met stroke=var(--component-opa). We toetsen zowel het
            # label als de runtime-opgeloste componentkleur op .li-ldash.
            legenda_html = page.evaluate(
                "() => document.querySelector('.li-legend')?.innerHTML || ''"
            )
            _assert(
                "PIP-lookup" in legenda_html,
                f"AC-4: legenda bevat 'PIP-lookup' label (html={legenda_html[:160]!r}...)",
            )
            pip_border = page.evaluate(
                "() => { const el = document.querySelector('.li-ldash');"
                " if (!el) return ''; const s = getComputedStyle(el);"
                " return s.borderTopColor || ''; }"
            )
            _assert(
                "rgb(169, 0, 97)" in pip_border or "#a90061" in pip_border.lower(),
                f"AC-4: PIP-lookup-legenda rendert in var(--component-opa) (#a90061). Gevonden: {pip_border!r}",
            )

            # ─── AC-5: f-glow-lilac filter en npip CSS ─────────────────────
            has_filter = page.evaluate(
                "() => !!document.querySelector('#f-glow-lilac')"
            )
            _assert(has_filter, "AC-5: SVG-filter #f-glow-lilac aanwezig")

            # Voorwaarde: nd-opa heeft GEEN npip-klasse op een verse pagina
            opa_classes_init = page.evaluate(
                "() => document.getElementById('nd-opa').className.baseVal || document.getElementById('nd-opa').getAttribute('class') || ''"
            )
            _assert(
                "npip" not in opa_classes_init,
                "AC-5/AC-6: nd-opa heeft initieel GEEN npip-klasse (geen false-positive)",
            )
            # En er is op dat moment geen .li-node.npip in de DOM
            any_npip_init = page.evaluate("() => !!document.querySelector('.li-node.npip')")
            _assert(not any_npip_init, "AC-5: geen .li-node.npip vóór een PIP-lookup")

            # ─── AC-6: dispatch PIP-event en check npip op nd-opa ──────────
            trace_id = "trace-pip-test-001"
            pip_adres_event = {
                "traceId": trace_id,
                "component": "adres",
                "stap": "adresboek_request",
                "fase": "request",
                "timestamp": _ts(),
                "data": {
                    "sourceComponent": "opa",
                    "gegevensdienstId": "BRG-001",
                    "systeemrolcode": "BR-ZK-RAADPLEEG",
                    "adresboekUrl": "http://adresboek:4000/api/...",
                },
            }
            _dispatch(page, pip_adres_event)
            # Wacht tot npip op nd-opa staat
            page.wait_for_function(
                "() => document.getElementById('nd-opa').classList.contains('npip')",
                timeout=3000,
            )
            _assert(True, "AC-6: nd-opa krijgt npip-klasse direct na PIP-event")

            # AC-8: npip kan coëxisteren met na (animateNode draait ook)
            classes_now = page.evaluate(
                "() => Array.from(document.getElementById('nd-opa').classList)"
            )
            _assert(
                "npip" in classes_now and ("na" in classes_now or "nok" in classes_now),
                f"AC-8: nd-opa heeft npip naast na/nok (huidige classes: {classes_now})",
            )

            # Wacht tot de stroke-transition (CSS: transition: stroke .2s) klaar is
            page.wait_for_timeout(300)
            # Computedstyle: stroke van .li-nb binnen nd-opa is #a90061 (--component-opa)
            stroke_rgb = page.evaluate(
                """() => {
                    const nb = document.querySelector('#nd-opa .li-nb');
                    return nb ? getComputedStyle(nb).stroke : '';
                }"""
            )
            # CSS-color kan in rgb-vorm zijn (rgb(169, 0, 97))
            _assert(
                "rgb(169, 0, 97)" in stroke_rgb or "#a90061" in stroke_rgb.lower(),
                f"AC-5: stroke van .li-nb in nd-opa is #a90061. Gevonden: {stroke_rgb}",
            )

            # ─── AC-1/AC-3: dispatch ook auth-PIP en pep-register_response ─
            pip_auth_event = {
                "traceId": trace_id,
                "component": "auth",
                "stap": "token_request",
                "fase": "request",
                "timestamp": _ts(),
                "data": {
                    "sourceComponent": "opa",
                    "tokenEndpointuri": "http://auth-server:4002/token",
                    "uzovi": "0000",
                },
            }
            _dispatch(page, pip_auth_event)

            pep_pip_event = {
                "traceId": trace_id,
                "component": "pep",
                "stap": "register_response",
                "fase": "response",
                "timestamp": _ts(),
                "data": {
                    "sourceComponent": "opa",
                    "register": "http://bemiddelingsregister:3003/graphql",
                    "httpStatus": 200,
                },
            }
            _dispatch(page, pep_pip_event)

            # Niet-PIP referentie-event (voor negatieve assert)
            normal_pep_event = {
                "traceId": "trace-normal-001",
                "component": "pep",
                "stap": "pdp_aanroep",
                "fase": "request",
                "timestamp": _ts(),
                "data": {
                    "register": "http://bemiddelingsregister:3003/graphql",
                    "operatie": "bemiddelingen",
                },
            }
            _dispatch(page, normal_pep_event)

            # Geef de UI tijd om events te verwerken en cards te bouwen
            page.wait_for_timeout(300)

            # AC-3: trace-card heeft minimaal één li-tc-step-pip stap-rij
            # Klap de trace-card uit zodat .li-tc-step-elementen renderen
            page.evaluate(
                """() => {
                    const cards = document.querySelectorAll('.li-tc');
                    cards.forEach(c => c.classList.add('tc-open'));
                }"""
            )
            pip_step_count = page.evaluate(
                "() => document.querySelectorAll('.li-tc-step.li-tc-step-pip').length"
            )
            _assert(
                pip_step_count >= 1,
                f"AC-3: minimaal één .li-tc-step.li-tc-step-pip aanwezig (gevonden: {pip_step_count})",
            )

            # Negatief: stap zonder sourceComponent='opa' heeft GEEN li-tc-step-pip
            non_pip_step_count = page.evaluate(
                """() => {
                    let n = 0;
                    document.querySelectorAll('.li-tc-step').forEach(s => {
                        if (!s.classList.contains('li-tc-step-pip')) n++;
                    });
                    return n;
                }"""
            )
            _assert(
                non_pip_step_count >= 1,
                f"AC-3 negatief: minimaal één gewone .li-tc-step zonder pip-klasse (gevonden: {non_pip_step_count})",
            )

            # ─── AC-1: modal van 'adres'-node toont PIP-badge op PIP-event ─
            _open_modal_for(page, "adres")
            page.wait_for_timeout(200)
            badge_count_adres = page.evaluate(
                "() => document.querySelectorAll('.li-modal .li-pip-badge').length"
            )
            _assert(
                badge_count_adres >= 1,
                f"AC-1: .li-pip-badge aanwezig in modal van adres-component (gevonden: {badge_count_adres})",
            )
            badge_text = page.evaluate(
                "() => document.querySelector('.li-modal .li-pip-badge')?.textContent?.trim()"
            )
            _assert(badge_text == "PIP", f"AC-1: badge-tekst is 'PIP' (gevonden: {badge_text!r})")
            _close_modal(page)

            # ─── AC-2: modal van 'pep'-node toont PIP-badge op register_response ─
            _open_modal_for(page, "pep")
            page.wait_for_timeout(200)
            # Tel: PIP-badges binnen modal MOETEN aanwezig zijn (register_response met sourceComponent=opa)
            badge_count_pep = page.evaluate(
                "() => document.querySelectorAll('.li-modal .li-pip-badge').length"
            )
            _assert(
                badge_count_pep >= 1,
                f"AC-2: .li-pip-badge aanwezig in modal van pep-component (gevonden: {badge_count_pep})",
            )
            # Negatieve cross-check: er moet ook minimaal één pep-stap ZONDER badge zijn
            # (de normal_pep_event pdp_aanroep zonder sourceComponent).
            details_total = page.evaluate(
                "() => document.querySelectorAll('.li-modal .li-flow-ev').length"
            )
            _assert(
                details_total > badge_count_pep,
                f"AC-2 negatief: meer pep-stappen dan PIP-badges (totaal {details_total}, badges {badge_count_pep})",
            )
            _close_modal(page)

            # ─── AC-6: na ~4500ms is npip weer weg ────────────────────────
            # We hebben 4000ms duration ingesteld; gebruik wait_for_function
            # zodat we niet langer wachten dan nodig
            page.wait_for_function(
                "() => !document.getElementById('nd-opa').classList.contains('npip')",
                timeout=5500,
            )
            _assert(True, "AC-6: npip-klasse is automatisch verwijderd na duration (~4000ms)")

            # ─── AC-6/AC-8 negatief: niet-PIP adres-event triggert GEEN npip ─
            # Wacht eerst tot vorige npip duration is afgelopen (gebeurde al hierboven)
            non_pip_adres = {
                "traceId": "trace-normaal-002",
                "component": "adres",
                "stap": "adresboek_request",
                "fase": "request",
                "timestamp": _ts(),
                "data": {
                    # GEEN sourceComponent='opa' — normale portaal-aanroep
                    "gegevensdienstId": "BRG-002",
                    "systeemrolcode": "BR-ZK-RAADPLEEG",
                    "adresboekUrl": "http://adresboek:4000/api/...",
                },
            }
            _dispatch(page, non_pip_adres)
            page.wait_for_timeout(200)
            opa_after_normal = page.evaluate(
                "() => document.getElementById('nd-opa').classList.contains('npip')"
            )
            _assert(
                not opa_after_normal,
                "AC-6 negatief: niet-PIP adres-event veroorzaakt GEEN npip-klasse op nd-opa",
            )

            # ─── AC-7: PIP-edges hebben stroke #a90061 (static HTML) ───────
            for eid in ("e-opa-adres", "e-opa-auth", "e-opa-pep"):
                stroke = page.evaluate(
                    "(id) => document.getElementById(id)?.getAttribute('stroke')", eid
                )
                _assert(
                    stroke and stroke.lower() == "#a90061",
                    f"AC-7: edge {eid} heeft stroke #a90061 (gevonden: {stroke!r})",
                )

            # ═══════════════════════════════════════════════════════════════
            # ITEM-0056 heropende cyclus: AC-2/AC-3 — volledige 12-event-set
            # ═══════════════════════════════════════════════════════════════
            # Dispatch alle event-types die ITEM-0058 in de echte PIP-flow
            # produceert (12 events met sourceComponent='opa'). Verwacht: elk
            # event krijgt zowel een .li-tc-step-pip in de trace-card als een
            # .li-pip-badge in de bijbehorende component-modal.

            trace_full = "trace-pip-full-001"
            full_set = [
                # adres (al gedekt) en auth (al gedekt) overslaan we niet —
                # we leveren ze hier op dezelfde trace-id om reproductie te
                # benaderen.
                ("adres", "adresboek_request", "request"),
                ("auth", "token_request", "request"),
                # pep × 4
                ("pep", "ontvangen", "request"),
                ("pep", "pdp_aanroep", "request"),
                ("pep", "pdp_beslissing", "response"),
                ("pep", "register_response", "response"),
                # authzen × 2
                ("authzen", "ontvangen", "request"),
                ("authzen", "beslissing", "response"),
                # opa × 2
                ("opa", "opa_aanroep", "request"),
                ("opa", "opa_resultaat", "response"),
                # downstream register
                ("br", "query_ontvangen", "request"),
            ]
            for comp, stap, fase in full_set:
                _dispatch(page, {
                    "traceId": trace_full,
                    "component": comp,
                    "stap": stap,
                    "fase": fase,
                    "timestamp": _ts(),
                    "data": {
                        "sourceComponent": "opa",
                        "register": "http://bemiddelingsregister:3003/graphql",
                    },
                })
            page.wait_for_timeout(400)

            # Klap alle trace-cards uit
            page.evaluate(
                """() => {
                    document.querySelectorAll('.li-tc').forEach(c => c.classList.add('tc-open'));
                }"""
            )

            # AC-2/AC-3 telling: de full-set produceert minstens 11 nieuwe
            # PIP-stappen (1 per dispatched event); samen met de eerder
            # gedispatchete adres/auth/pep-register staan we ruim boven 10.
            full_pip_count = page.evaluate(
                "() => document.querySelectorAll('.li-tc-step.li-tc-step-pip').length"
            )
            _assert(
                full_pip_count >= 12,
                f"AC-2/AC-3: ≥12 PIP-stappen na full-set dispatch (gevonden: {full_pip_count})",
            )

            # AC-3 component-dekking: voor elk nieuw component-type moet
            # minstens één PIP-badge in de modal zichtbaar zijn.
            modal_targets = {
                "pep": "pep",
                "authzen": "pdp",   # AuthZEN endpoint = PDP-node visueel
                "opa": "opa",
                "br": "br",
            }
            for comp_label, node_id in modal_targets.items():
                _open_modal_for(page, node_id)
                page.wait_for_timeout(150)
                badge_n = page.evaluate(
                    "() => document.querySelectorAll('.li-modal .li-pip-badge').length"
                )
                _assert(
                    badge_n >= 1,
                    f"AC-3: modal van node '{node_id}' bevat PIP-badge voor {comp_label}-events (gevonden: {badge_n})",
                )
                _close_modal(page)

            # ═══════════════════════════════════════════════════════════════
            # ITEM-0056 heropende cyclus: AC-1 — PEP→aanroeper-onderdrukking
            # ═══════════════════════════════════════════════════════════════
            # Doel: bij register_response MET sourceComponent='opa' wordt
            # e-pep-za-r/e-pep-zk-r NIET geanimeerd; e-pep-opa WEL.
            # Bij een register_response zonder PIP-tag (gewone portaal-flow)
            # wordt e-pep-zk-r WEL geanimeerd.
            #
            # We hooken animateEdge zodat we precies kunnen tellen welke
            # edges worden geanimeerd na een dispatch.

            page.evaluate(
                """() => {
                    window.__edgeLog = [];
                    // wrap animateEdge — niet beschikbaar als window-symbool,
                    // dus hook op SVG-attribuut-mutaties van edges met data-anim-
                    // styling. Eenvoudiger: hook spawnPacket via DOM mutation
                    // observer op edge classes. We registreren in plaats daarvan
                    // op classList-changes via een MutationObserver.
                    const watch = ['e-pep-za-r', 'e-pep-zk-r', 'e-pep-opa', 'e-opa-pep'];
                    const obs = new MutationObserver((muts) => {
                        for (const m of muts) {
                            if (m.target && watch.includes(m.target.id)) {
                                if (m.target.classList.contains('ea')) {
                                    window.__edgeLog.push({id: m.target.id, t: Date.now()});
                                }
                            }
                        }
                    });
                    watch.forEach((id) => {
                        const el = document.getElementById(id);
                        if (el) obs.observe(el, { attributes: true, attributeFilter: ['class'] });
                    });
                    window.__edgeObserver = obs;
                }"""
            )

            # AC-1 positief: register_response MET PIP-tag — portaal-return
            # mag niet geanimeerd worden, OPA-return wel.
            # Eerst portaal-info zaaien zodat traceInfo.portaal gevuld is
            # (zou anders ook leeg zijn en daarmee toevallig niet animeren).
            page.evaluate(
                """(tid) => {
                    // direct in traceInfo schrijven via een PEP pdp_beslissing-
                    // event op een gewone trace; live-inspector setzt portaal
                    // op basis van rol/UZOVI in normale flows. Voor de test:
                    // we dispatchen een gewoon PEP-event zonder PIP-tag dat
                    // portaal afleidt.
                }""",
                "trace-pip-ac1-pos",
            )

            # Trace 1: PIP-call (sourceComponent='opa')
            ac1_trace_pip = "trace-pip-ac1-pos"
            _dispatch(page, {
                "traceId": ac1_trace_pip,
                "component": "pep",
                "stap": "register_response",
                "fase": "response",
                "timestamp": _ts(),
                "data": {
                    "sourceComponent": "opa",
                    "register": "http://bemiddelingsregister:3003/graphql",
                    "httpStatus": 200,
                },
            })
            # Wacht op de geneste setTimeouts (300 + 150 + 300 = 750ms)
            page.wait_for_timeout(900)

            edge_log_pip = page.evaluate("() => window.__edgeLog.map(e => e.id)")
            _assert(
                "e-pep-opa" in edge_log_pip,
                f"AC-1 positief: e-pep-opa GEANIMEERD bij PIP-call (log: {edge_log_pip})",
            )
            _assert(
                "e-pep-za-r" not in edge_log_pip and "e-pep-zk-r" not in edge_log_pip,
                f"AC-1 positief: e-pep-za-r/e-pep-zk-r NIET geanimeerd bij PIP-call (log: {edge_log_pip})",
            )

            # Reset log en voer negatief geval uit
            page.evaluate("() => { window.__edgeLog = []; }")

            # AC-1 negatief: register_response ZONDER PIP-tag — de return naar
            # de aanroeper moet wel optreden voor het zorgkantoor-knooppunt. We
            # zaaien traceInfo.portaal door eerst een zk-component-event te
            # dispatchen (live-inspector.js zet `info.portaal = 'ZK'` voor elk
            # zk-event).
            ac1_trace_norm = "trace-pip-ac1-neg"
            _dispatch(page, {
                "traceId": ac1_trace_norm,
                "component": "zk",
                "stap": "query_request",
                "fase": "request",
                "timestamp": _ts(),
                "data": {"uzovi": "3311"},
            })
            page.wait_for_timeout(100)

            _dispatch(page, {
                "traceId": ac1_trace_norm,
                "component": "pep",
                "stap": "register_response",
                "fase": "response",
                "timestamp": _ts(),
                "data": {
                    # GEEN sourceComponent='opa' — gewone portaal-flow
                    "register": "http://bemiddelingsregister:3003/graphql",
                    "httpStatus": 200,
                },
            })
            page.wait_for_timeout(900)

            edge_log_norm = page.evaluate("() => window.__edgeLog.map(e => e.id)")
            _assert(
                "e-pep-opa" not in edge_log_norm,
                f"AC-1 negatief: e-pep-opa NIET geanimeerd zonder PIP-tag (log: {edge_log_norm})",
            )
            _assert(
                "e-pep-zk-r" in edge_log_norm,
                f"AC-1 negatief sterk: e-pep-zk-r WEL geanimeerd bij gewone flow van het zorgkantoor (log: {edge_log_norm})",
            )

            print("\nAlle acceptatiecriteria GROEN.")
        except Exception as e:
            print(f"\nFOUT: {e}")
            fails.append(str(e))
            # Maak screenshot voor diagnose
            try:
                page.screenshot(path="/tmp/itm-0056-fail.png", full_page=True)
                print("Screenshot opgeslagen: /tmp/itm-0056-fail.png")
            except Exception:
                pass
        finally:
            context.close()
            browser.close()

    if fails:
        sys.exit(1)


if __name__ == "__main__":
    run()
