"""Playwright-functionele test voor ITEM-0057: Live Inspector interne keten
(PEP → Preprocessor → PDP → OPA) visueel afleesbaar.

Heeft GEEN raakvlak met de PIP-keten-tests (ITEM-0056); de PIP-edges,
-badges en `npip`-state blijven onaangeroerd.

Bijgewerkt: PEP↔PDP is nu ÉÉN lijn (de preprocessor zit intern in PEP en wordt
niet meer als aparte hop getekend). Alleen e-pep-authzen is zichtbaar; de andere
drie paden delen dezelfde geometrie met stroke="none". Heen één bolletje
(e-pep-authzen), terug één bolletje (e-pdp-authzen).

Dekking:
- ÉÉN-lijn: e-pep-authzen is de enige zichtbare PEP↔PDP-lijn (#c9ccc4, x=520→555);
  e-pdp-authzen/e-authzen-pdp/e-authzen-pep hebben stroke="none". Edges in rust zijn
  neutraal (var(--kleur-lijn-sterk)) conform mockup ITEM-0229.
- AC-3: bij pep.pdp_aanroep wordt e-pep-authzen NIET geanimeerd; bij
  authzen_pre.iwlz_naar_authzen WEL (één bolletje, geen aparte preprocessor-hop).
- AC-5: trace-card-stappen hebben PRE-pill voor authzen_pre-events.
- AC-6/AC-7: Preprocessor-sub-node opent modal met alleen authzen_pre-events
  en het label "Preprocessor" verschijnt in de event-flow-rij.
- AC-8: bij authzen_pre.pdp_niet_bereikbaar animeert e-pep-authzen als fout,
  e-authzen-pdp NIET; nd-pep krijgt nerr-klasse.

Run:
    Code/bin/playwright-python services/developer-portaal/tests/playwright/test_live_inspector_internal_chain.py
"""

import os
import sys

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("DEV_PORTAAL_URL", "http://localhost:3010")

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


def _navigate(page):
    page.goto(f"{BASE_URL}/#live-inspector", wait_until="domcontentloaded")
    page.wait_for_selector("#li-svg", timeout=15000)
    page.wait_for_selector("#nd-opa", timeout=5000)
    page.wait_for_function("() => window.__fakeSseInstalled === true", timeout=5000)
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


def _install_edge_observer(page):
    """Installeer MutationObserver die ea-class-mutaties op de relevante edges logt."""
    page.evaluate(
        """() => {
            window.__edgeLog = [];
            const watch = [
                'e-pep-authzen', 'e-authzen-pep',
                'e-authzen-pdp', 'e-pdp-authzen',
                'e-pdp-opa', 'e-opa-pdp',
            ];
            const obs = new MutationObserver((muts) => {
                for (const m of muts) {
                    if (m.target && watch.includes(m.target.id)) {
                        const cl = m.target.classList;
                        if (cl.contains('ea') || cl.contains('ea-err')) {
                            window.__edgeLog.push({
                                id: m.target.id,
                                err: cl.contains('ea-err'),
                                t: Date.now()
                            });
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


def _reset_edge_log(page):
    page.evaluate("() => { window.__edgeLog = []; }")


def _edge_log_ids(page):
    return page.evaluate("() => window.__edgeLog.map(e => e.id)")


def _assert(cond, msg):
    if not cond:
        raise AssertionError(msg)
    print(f"  OK  {msg}")


def run():
    fails = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 1400, "height": 900})
        context.add_init_script(FAKE_SSE_SCRIPT)
        page = context.new_page()
        page.on("pageerror", lambda exc: print(f"  PAGEERROR: {exc}"))

        try:
            _navigate(page)

            # ─── ÉÉN-lijn PEP↔PDP: alleen e-pep-authzen zichtbaar ──────────
            d_vis = page.evaluate(
                "() => document.getElementById('e-pep-authzen').getAttribute('d')"
            )
            stroke_vis = page.evaluate(
                "() => document.getElementById('e-pep-authzen').getAttribute('stroke')"
            )
            _assert(
                d_vis and d_vis != "M 0,0",
                f"e-pep-authzen heeft echt pad (d={d_vis!r})",
            )
            _assert(
                stroke_vis and stroke_vis.lower() == "#c9ccc4",
                f"e-pep-authzen is de zichtbare PEP↔PDP-lijn met neutrale rust-stroke (stroke={stroke_vis!r})",
            )
            _assert(
                d_vis.startswith("M 520,") and "555," in d_vis,
                f"e-pep-authzen loopt van x=520 naar x=555 (d={d_vis})",
            )
            for eid in ("e-pdp-authzen", "e-authzen-pdp", "e-authzen-pep"):
                stroke = page.evaluate(
                    "(id) => document.getElementById(id)?.getAttribute('stroke')", eid
                )
                _assert(
                    stroke == "none",
                    f"ÉÉN-lijn: {eid} is onzichtbaar (stroke={stroke!r})",
                )
            # Retour-pad e-pdp-authzen loopt van x=555 terug naar x=520
            d_terug = page.evaluate(
                "() => document.getElementById('e-pdp-authzen').getAttribute('d')"
            )
            _assert(
                d_terug.startswith("M 555,") and "520," in d_terug,
                f"e-pdp-authzen loopt van x=555 naar x=520 (d={d_terug})",
            )

            # ─── AC-3: pep.pdp_aanroep animeert e-pep-authzen NIET MEER ─────
            _install_edge_observer(page)
            _reset_edge_log(page)

            trace_a = "trace-itm0057-ac3-aanroep"
            _dispatch(page, {
                "traceId": trace_a,
                "component": "pep",
                "stap": "pdp_aanroep",
                "fase": "request",
                "timestamp": _ts(),
                "data": {"register": "http://bemiddelingsregister:3003/graphql"},
            })
            # Geef de oude setTimeout(150) tijd om eventueel toch te triggeren
            page.wait_for_timeout(400)
            log_after_aanroep = _edge_log_ids(page)
            _assert(
                "e-pep-authzen" not in log_after_aanroep,
                f"AC-3: pep.pdp_aanroep animeert e-pep-authzen NIET meer (log: {log_after_aanroep})",
            )
            _assert(
                "e-authzen-pdp" not in log_after_aanroep,
                f"AC-3: pep.pdp_aanroep animeert e-authzen-pdp NIET meer (log: {log_after_aanroep})",
            )

            # ─── ÉÉN bolletje heen: iwlz_naar_authzen animeert alleen e-pep-authzen ─
            _reset_edge_log(page)
            _dispatch(page, {
                "traceId": trace_a,
                "component": "authzen_pre",
                "stap": "iwlz_naar_authzen",
                "fase": "stap",
                "timestamp": _ts(),
                "data": {"iwlz_input": {"actie": "raadpleeg"}},
            })
            page.wait_for_timeout(400)
            log_after_pre = _edge_log_ids(page)
            _assert(
                "e-pep-authzen" in log_after_pre,
                f"iwlz_naar_authzen animeert e-pep-authzen (log: {log_after_pre})",
            )
            _assert(
                "e-authzen-pdp" not in log_after_pre,
                f"iwlz_naar_authzen animeert GEEN aparte preprocessor-hop e-authzen-pdp (log: {log_after_pre})",
            )

            # ─── ÉÉN bolletje terug: authzen_naar_iwlz animeert alleen e-pdp-authzen ─
            _reset_edge_log(page)
            _dispatch(page, {
                "traceId": trace_a,
                "component": "authzen_pre",
                "stap": "authzen_naar_iwlz",
                "fase": "stap",
                "timestamp": _ts(),
                "data": {"iwlz_output": {"toegestaan": True}},
            })
            page.wait_for_timeout(400)
            log_after_terug = _edge_log_ids(page)
            _assert(
                "e-pdp-authzen" in log_after_terug,
                f"authzen_naar_iwlz animeert e-pdp-authzen (log: {log_after_terug})",
            )
            _assert(
                "e-authzen-pep" not in log_after_terug,
                f"authzen_naar_iwlz animeert GEEN aparte hop e-authzen-pep (log: {log_after_terug})",
            )

            # ─── AC-8: pdp_niet_bereikbaar animeert e-pep-authzen err, GEEN e-authzen-pdp ─
            _reset_edge_log(page)
            page.evaluate("() => { document.getElementById('nd-pep').classList.remove('nerr','nok','na'); }")
            trace_err = "trace-itm0057-ac8-err"
            _dispatch(page, {
                "traceId": trace_err,
                "component": "authzen_pre",
                "stap": "pdp_niet_bereikbaar",
                "fase": "error",
                "timestamp": _ts(),
                "data": {"reden": "connection_refused"},
            })
            page.wait_for_timeout(400)
            log_err = _edge_log_ids(page)
            _assert(
                "e-pep-authzen" in log_err,
                f"AC-8: pdp_niet_bereikbaar animeert e-pep-authzen (log: {log_err})",
            )
            _assert(
                "e-authzen-pdp" not in log_err,
                f"AC-8: pdp_niet_bereikbaar animeert e-authzen-pdp NIET (log: {log_err})",
            )
            # nd-pep heeft nerr-klasse
            pep_classes = page.evaluate(
                "() => Array.from(document.getElementById('nd-pep').classList)"
            )
            _assert(
                "nerr" in pep_classes,
                f"AC-8: nd-pep heeft nerr-klasse (classes: {pep_classes})",
            )

            # ─── AC-5: trace-card-pill voor authzen_pre toont 'PRE' ────────
            # Klap trace-cards uit
            page.evaluate(
                """() => { document.querySelectorAll('.li-tc').forEach(c => c.classList.add('tc-open')); }"""
            )
            page.wait_for_timeout(100)
            pre_pill_count = page.evaluate(
                """() => {
                    const pills = document.querySelectorAll('.li-tc-step .li-tc-s-comp');
                    let n = 0;
                    pills.forEach(p => { if (p.textContent.trim() === 'PRE') n++; });
                    return n;
                }"""
            )
            _assert(
                pre_pill_count >= 1,
                f"AC-5: minimaal één trace-card-pill toont 'PRE' (gevonden: {pre_pill_count})",
            )

            # ─── AC-6/AC-7: Preprocessor-modal toont alleen authzen_pre-events
            # en label "Preprocessor" verschijnt in elke event-rij
            _open_modal_for(page, "authzen-pre")
            page.wait_for_timeout(200)
            # Tel events in modal
            modal_event_count = page.evaluate(
                "() => document.querySelectorAll('.li-modal .li-flow-ev').length"
            )
            _assert(
                modal_event_count >= 2,
                f"AC-7: Preprocessor-modal toont minstens 2 events (gevonden: {modal_event_count})",
            )
            # Alleen authzen_pre-events (proxy: alle stap-labels matchen
            # iwlz_naar_authzen of authzen_naar_iwlz of pdp_niet_bereikbaar)
            modal_event_labels = page.evaluate(
                "() => Array.from(document.querySelectorAll('.li-modal .li-flow-ev .li-flow-ev-lbl')).map(e => e.textContent.trim())"
            )
            allowed_substr = ("iwlz", "AuthZEN", "PDP niet", "Niet bereikbaar")
            for lbl in modal_event_labels:
                _assert(
                    any(s.lower() in lbl.lower() for s in allowed_substr),
                    f"AC-7: modal-event-label is een authzen_pre-stap (label: {lbl!r})",
                )

            # AC-6: minstens één li-flow-ev bevat "Preprocessor" (via NODE_SHORT in buildFlowArrow)
            preproc_count = page.evaluate(
                """() => {
                    const evs = document.querySelectorAll('.li-modal .li-flow-ev');
                    let n = 0;
                    evs.forEach(ev => { if (ev.textContent.includes('Preprocessor')) n++; });
                    return n;
                }"""
            )
            _assert(
                preproc_count >= 1,
                f"AC-6: minstens één li-flow-ev in Preprocessor-modal bevat 'Preprocessor' (gevonden: {preproc_count})",
            )
            _close_modal(page)

            # ─── AC-7 negatief: Preprocessor-modal toont GEEN pep- of pdp-events ─
            # Eerste een gewone pep- en pdp-event op een nieuwe trace dispatchen
            trace_b = "trace-itm0057-isolation"
            _dispatch(page, {
                "traceId": trace_b,
                "component": "pep",
                "stap": "ontvangen",
                "fase": "request",
                "timestamp": _ts(),
                "data": {"register": "http://br:3003/graphql"},
            })
            _dispatch(page, {
                "traceId": trace_b,
                "component": "pdp",
                "stap": "ontvangen",
                "fase": "request",
                "timestamp": _ts(),
                "data": {},
            })
            page.wait_for_timeout(200)

            _open_modal_for(page, "authzen-pre")
            page.wait_for_timeout(200)
            isolation_labels = page.evaluate(
                "() => Array.from(document.querySelectorAll('.li-modal .li-flow-ev .li-flow-ev-lbl')).map(e => e.textContent.trim())"
            )
            for lbl in isolation_labels:
                _assert(
                    "Bemiddeling ontvangen" not in lbl
                    and "PEP ontvangen" not in lbl
                    and "Pdp ontvangen" not in lbl,
                    f"AC-7: Preprocessor-modal bevat geen pep/pdp-stappen (label: {lbl!r})",
                )
            _close_modal(page)

            # ─── ITEM-0056 regressie-spotcheck: PIP-edges ongewijzigd ───────
            # Geen npip op nd-opa voordat we een PIP-event dispatchen
            opa_classes = page.evaluate(
                "() => Array.from(document.getElementById('nd-opa').classList)"
            )
            _assert(
                "npip" not in opa_classes,
                f"Regressie ITEM-0056: nd-opa heeft GEEN npip vóór PIP-event (classes: {opa_classes})",
            )
            for eid in ("e-opa-adres", "e-opa-auth", "e-opa-pep"):
                stroke = page.evaluate(
                    "(id) => document.getElementById(id)?.getAttribute('stroke')", eid
                )
                _assert(
                    stroke and stroke.lower() == "#a90061",
                    f"Regressie ITEM-0056: edge {eid} heeft stroke #a90061 (gevonden: {stroke!r})",
                )

            print("\nAlle ITEM-0057 acceptatiecriteria GROEN.")
        except Exception as e:
            print(f"\nFOUT: {e}")
            fails.append(str(e))
            try:
                page.screenshot(path="/tmp/itm-0057-fail.png", full_page=True)
                print("Screenshot opgeslagen: /tmp/itm-0057-fail.png")
            except Exception:
                pass
        finally:
            context.close()
            browser.close()

    if fails:
        sys.exit(1)


if __name__ == "__main__":
    run()
