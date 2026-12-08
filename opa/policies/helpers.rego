package iwlz.helpers

# ── Register-afleiding uit subject.properties.scopes ────────────────────────

# Map één scope-string naar het register (of "" bij geen register-scope).
scope_to_register(s) := "BR" if startswith(s, "registers/wlzbemiddelingsregister/")
scope_to_register(s) := "IR" if startswith(s, "registers/wlzindicatieregister/")
scope_to_register(s) := "LR" if startswith(s, "registers/wlzleveringsregister/")

# Verzamel alle register-aanduidingen uit alle scopes in het bericht.
scope_registers := {r |
  some s in input.subject.properties.scopes
  r := scope_to_register(s)
  r != ""
}

# Eén verwacht register (faalt als 0 of meerdere; pre-checks in main vangen
# dat af met SCOPE_MISMATCH / OUT_OF_PROFILE_SCOPE).
register := r if {
  count(scope_registers) == 1
  some r in scope_registers
} else := ""

# ── policy_id-prefix → register ────────────────────────────────────────────
#
# Drie prefixsoorten:
#   - Raadpleeg-rules: BRA####, IRA####, LRA#### (3-letter prefix)
#   - OPA-rol-rules:   OPA####-BR / -IR / -LR (suffix bepaalt register)
#   - NTF-rules:       NTFBR####, NTFIR####, NTFLR#### (5-letter prefix)

rule_prefix_register(policy_id) := r if {
  prefix := substring(policy_id, 0, 3)
  r := {"BRA": "BR", "IRA": "IR", "LRA": "LR"}[prefix]
}

rule_prefix_register(policy_id) := r if {
  startswith(policy_id, "OPA")
  parts := split(policy_id, "-")
  r := parts[count(parts) - 1]
  r in {"BR", "IR", "LR"}
}

rule_prefix_register(policy_id) := r if {
  startswith(policy_id, "NTF")
  prefix := substring(policy_id, 3, 2)
  r := {"BR": "BR", "IR": "IR", "LR": "LR"}[prefix]
}

# ── Subject claim-extractie per organization_type ───────────────────────────

subject_claim := input.subject.properties.agb   if input.subject.properties.organization_type == "ZORGAANBIEDER"
subject_claim := input.subject.properties.uzovi if input.subject.properties.organization_type == "ZORGKANTOOR"
subject_claim := input.subject.properties.kvk   if input.subject.properties.organization_type == "CIZ"

# ── Generieke rule-evaluatie ────────────────────────────────────────────────
#
# Een rule-spec heeft de vorm:
#   {
#     "register": "BR" | "IR" | "LR",
#     "role":     "ZORGAANBIEDER" | "ZORGKANTOOR" | "CIZ",
#     "required_filter_keys": ["where.X.eq", ...],   # alle moeten in
#                                                     # action.resolvedArguments staan
#     "filter_match": [                              # 0 of meer matches
#       { "arg": "where.X.eq", "claim": "agb"|"uzovi"|"kvk" }
#     ],
#     "pip": null | { ... PIP-spec, zie pip_lookup hieronder ... }
#   }
#
# Retourneert een object:
#   {"decision": true}                           bij allow
#   {"decision": false, "context": {...}}        bij deny

evaluate_rule(spec, ev) := result if {
  # Eerst: rol-check
  input.subject.properties.organization_type != spec.role
  result := deny_reason("ROLE_MISMATCH", spec, sprintf("subject.properties.organization_type == %s", [spec.role]))
} else := result if {
  # Required filter-keys aanwezig? Eén deterministische melding via min() over de set.
  mk := missing_required_keys(spec)
  count(mk) > 0
  result := deny_reason("FILTER_MISMATCH", spec, sprintf("required filter key %s ontbreekt", [min(mk)]))
} else := result if {
  # Filter-match: de eerste niet-kloppende claim (gesorteerd op arg-naam voor determinisme).
  failing_args := {fm.arg | some fm in spec.filter_match; input.action.resolvedArguments[fm.arg] != claim_value(fm.claim)}
  count(failing_args) > 0
  fa := min(failing_args)
  some fm in spec.filter_match
  fm.arg == fa
  result := deny_reason("FILTER_MISMATCH", spec, sprintf("%s != subject.properties.%s", [fm.arg, fm.claim]))
} else := result if {
  # Verplichte geneste filter-paden (autorisatieregel verlangt periode-overlap-check
  # of vergelijkbare conditie via een sub-veld in de query). De rule geeft een
  # prefix mee (bv. "where.bemiddeling.bemiddelingspecificatie"); de PDP checkt
  # dat tenminste één resolvedArguments-key met dat prefix begint — dus dat er
  # daadwerkelijk een geneste filter is meegegeven.
  missing_paths := missing_nested_paths(spec)
  count(missing_paths) > 0
  result := deny_reason("FILTER_MISMATCH", spec, sprintf("verplichte geneste filter onder %s ontbreekt", [min(missing_paths)]))
} else := result if {
  # Temporele toegangs-window-check. spec.access_validity:
  #   {
  #     "lower_bound": null | {"source": "vars.<X>", "offset": "geen"},
  #     "upper_bound": null | {"source": "vars.<X>",
  #                            "offset": "geen"|"31mei_volgend_jaar"|"plus_2_jaar"}
  #   }
  # Vergelijkt context.time met de bounds (afgeleid uit vars-datums).
  object.get(spec, "access_validity", null) != null
  not within_validity_window(spec)
  result := temporal_deny(spec)
} else := result if {
  # PIP nodig? Roep pip_lookup éénmalig aan; pip_decision interpreteert het resultaat.
  spec.pip != null
  result := pip_decision(pip_lookup(spec, ev), spec)
} else := {"decision": true}

# ── Temporele check ──────────────────────────────────────────────────────────

within_validity_window(spec) if {
  context_t := time.parse_rfc3339_ns(input.context.time)
  check_lower(object.get(spec.access_validity, "lower_bound", null), context_t)
  check_upper(object.get(spec.access_validity, "upper_bound", null), context_t)
}

check_lower(null, _) := true
# Source-waarde ontbreekt (bv. filter eq: null, of var niet meegegeven) =
# open onderkant → geen restrictie aan deze zijde, entiteit nog/al geldig.
check_lower(lb, _) if {
  lb != null
  not has_source_value(lb.source)
}
check_lower(lb, context_t) if {
  lb != null
  has_source_value(lb.source)
  source_t := parse_date_arg(lb.source)
  context_t >= source_t
}

check_upper(null, _) := true
# Source-waarde ontbreekt (bv. filter eq: null, of var niet meegegeven) =
# open einde → entiteit nog actief, geen cutoff van toepassing.
check_upper(ub, _) if {
  ub != null
  not has_source_value(ub.source)
}
check_upper(ub, context_t) if {
  ub != null
  has_source_value(ub.source)
  cutoff_t := compute_cutoff(ub.source, ub.offset)
  context_t <= cutoff_t
}

has_source_value(source) if {
  key := strip_dollar(source)
  raw := input.action.resolvedArguments[key]
  raw != null
  raw != ""
}

# Cutoff = source-datum + offset.
compute_cutoff(source, "geen") := parse_date_arg(source)
compute_cutoff(source, "31mei_volgend_jaar") := cutoff if {
  src := parse_date_arg(source)
  year := time.date(src)[0]
  cutoff := time.parse_rfc3339_ns(sprintf("%d-05-31T23:59:59Z", [year + 1]))
}
compute_cutoff(source, "plus_2_jaar") := cutoff if {
  src := parse_date_arg(source)
  date_parts := time.date(src)
  cutoff := time.parse_rfc3339_ns(sprintf(
    "%d-%02d-%02dT23:59:59Z",
    [date_parts[0] + 2, date_parts[1], date_parts[2]]
  ))
}

# Pak een datum-string op uit resolvedArguments. Source-string is "$vars.X" of
# "vars.X"; we lezen action.resolvedArguments[key]. Voegt T00:00:00Z toe als
# alleen YYYY-MM-DD beschikbaar is.
parse_date_arg(source) := time.parse_rfc3339_ns(s) if {
  key := strip_dollar(source)
  raw := input.action.resolvedArguments[key]
  s := normalize_iso(raw)
}

strip_dollar(s) := substring(s, 1, count(s) - 1) if startswith(s, "$")
strip_dollar(s) := s if not startswith(s, "$")

normalize_iso(s) := concat("", [s, "T00:00:00Z"]) if count(s) == 10
normalize_iso(s) := s if count(s) != 10

temporal_deny(spec) := deny_reason("ACCESS_EXPIRED", spec, "opvraagmoment buiten toegangsperiode van deze rule")

missing_nested_paths(spec) := {p |
  some p in object.get(spec, "required_nested_paths", [])
  not has_filter_under(p)
}

has_filter_under(prefix) if {
  some k
  input.action.resolvedArguments[k]
  startswith(k, concat("", [prefix, "."]))
}

# Beoordeel een (eenmalig opgehaald) PIP-resultaat.
pip_decision(outcome, spec) := deny_reason("PIP_UNAVAILABLE", spec, "PIP onbereikbaar") if outcome._pip_error
pip_decision(outcome, spec) := deny_reason("PIP_NO_MATCH", spec, "geen treffer in PIP-lookup") if {
  not outcome._pip_error
  outcome.match_count < 1
}
pip_decision(outcome, _) := {"decision": true} if {
  not outcome._pip_error
  outcome.match_count >= 1
}

# Helpers ─────────────────────────────────────────────────────────────────────

claim_value("agb")   := input.subject.properties.agb
claim_value("uzovi") := input.subject.properties.uzovi
claim_value("kvk")   := input.subject.properties.kvk

# required_filter_keys ondersteunt twee vormen per element:
#   - string  → dit exacte pad MOET aanwezig zijn in resolvedArguments (AND-keten
#               over de buitenste lijst; dit is het bestaande gedrag voor
#               BRA/IRA/LRA0006/NTF-regels).
#   - array   → OR-groep: minstens één van de opgesomde paden moet aanwezig zijn
#               (nieuw sinds ITEM-0133, gebruikt door LRA0001/LRA0002 om zowel
#               top-level `where.bemiddelingspecificatieID.eq` als geneste
#               `where.levering.bemiddelingspecificatieID.eq` te accepteren).
# `_key_elem_label` levert een deterministische label-string per element voor
# de deny_reason-melding (`min(mk)` in evaluate_rule blijft ongewijzigd werken).

_key_elem_satisfied(elem) if {
  is_string(elem)
  input.action.resolvedArguments[elem]
}
_key_elem_satisfied(elem) if {
  is_array(elem)
  some k in elem
  input.action.resolvedArguments[k]
}

_key_elem_label(elem) := elem if { is_string(elem) }
_key_elem_label(elem) := concat("|", elem) if { is_array(elem) }

missing_required_keys(spec) := {label |
  some elem in spec.required_filter_keys
  not _key_elem_satisfied(elem)
  label := _key_elem_label(elem)
}

deny_reason(code, spec, expected) := {
  "decision": false,
  "context": {
    "reason_admin": {
      "code": code,
      "rule": spec_rule_id(spec),
      "expected": expected,
    }
  }
}

# spec_rule_id leidt het rule-ID af uit het spec-object (gevuld door rule-file).
spec_rule_id(spec) := spec.rule_id

# ── PIP-wrapper (cross-register lookup) ────────────────────────────────────
#
# spec.pip heeft de vorm:
#   {
#     "register": "BR",                      # naar welk register lookup
#     "query": "<GraphQL query string>",    # uit UC*-toegangscontrole §PIP
#     "variables": {
#       "wlzIndicatieID": "$where.wlzIndicatieID.eq",   # waarden uit input
#       "agbCodeInstelling": "$subject.agb"
#     },
#     "match_path": "data.bemiddeling"      # waar in PIP-response gevonden
#   }
#
# Drietraps-aanroepketen (RFC0052 versie-B):
#   1. Runtime-discovery via GET <adresboek_url>/services: haal volledige
#      dienstenlijst op en filter op systeemrolcode "REGISTER" plus
#      authorizationEndpointuri met het doelregister-pad
#      (/br/graphql voor BR, /ir/graphql voor IR).
#   2. Token-verkrijging: client-credentials-flow op de tokenEndpointuri
#      uit dezelfde adresboek-entry (federatief; per register/entry kan
#      een eigen authorisatie-server worden geadverteerd), scope per register.
#   3. GraphQL-call via PEP: POST naar register-endpoint met Bearer-token.
#
# Per gefilterde adresboek-entry voert pip_lookup stap 2+3 uit. First-hit-allow:
# zodra een entry match_count >= 1 oplevert, stopt de iteratie. Geeft geen
# enkele entry een match: match_count == 0. Falen alle entries op stap 2 of 3:
# _pip_error == "pip_unavailable". Geeft het filter een lege lijst:
# _pip_error == "pip_no_match". Faalt GET /services zelf:
# _pip_error == "adresboek_unavailable".
#
# Sandbox-pragma: dit client-side filterpatroon in Rego is niet RFC0003-
# normatief; in productie biedt ZorgAB een query-interface die deze lus
# vermijdt. Voor de sandbox is dit aanvaardbaar omdat het aantal entries
# beperkt is (max 28 UZOVI-entries per register).
#
# Configuratie in data.iwlz.config.*: alleen adresboek_url (bootstrap) en de
# OPA-eigen client-credentials. De token- en PEP-URL komen uit de adresboek-
# entry zelf en zijn geen config.

# Configuratie-aliassen. De token-URL komt NIET uit data.iwlz.config — die wordt
# per adresboek-entry geresolved uit entry.tokenEndpoint.tokenEndpointuri
# (RFC0003-conform, federatief model). Alleen de adresboek-bootstrap-URL en de
# OPA-eigen client-credentials staan nog in config.
#
# ITEM-0071: mock-modus-override. Wanneer de PEP een AuthZEN-bericht met
# `input.context.pip_adresboek_url` stuurt (op de mock-wereld-routes én, sinds
# ITEM-0183, op de leverancier-LR-raadpleging; ITEM-0070+ITEM-0071 fase A)
# gebruikt de PIP-drietraps die basis-URL i.p.v.
# data.iwlz.config.adresboek_url. Zo lopen de cross-register-lookups van
# IRA0003/LRA0005 in de lean sandbox naar het developer-portaal-mock-adresboek
# → mock-BR met casus-fixture-data → OPA slaagt → PEP mock-modus geeft
# IR- en LR-fixture-data terug. Echte sandbox-register-routes (wereld=sandbox)
# zetten pip_adresboek_url NIET → object.get valt terug op de config-URL
# (backward-compat).
#
# Default-clause vangt het geval `input.context` undefined af (bv. unit-tests
# zonder `with input.context as ...`); de body-rule + else-tak dekt de drie
# runtime-gevallen: override aanwezig, override leeg, override afwezig.
default _adresboek_url := ""
_adresboek_url := override if {
	override := object.get(input.context, "pip_adresboek_url", "")
	override != ""
} else := data.iwlz.config.adresboek_url

_pip_client_id := data.iwlz.config.pip_client_id
_pip_client_secret := data.iwlz.config.pip_client_secret

# Scope per register (PEP-conform).
_pip_scope("BR") := "registers/wlzbemiddelingsregister/bemiddelingen/bemiddeling:read"
_pip_scope("IR") := "registers/wlzindicatieregister/indicaties/indicatie:read"
_pip_scope("LR") := "registers/wlzleveringsregister/leveringen/levering:read"

# Pad-segment per register voor het authorizationEndpointuri-filter.
_pip_register_path("BR") := "/br/graphql"
_pip_register_path("IR") := "/ir/graphql"
_pip_register_path("LR") := "/lr/graphql"

# X-B3-TraceId uit input.context doorgeven aan elke http.send (RFC0022a §3.1.2).
# Bij ontbrekende input.context (bv. unit-test met lege input) levert deze rule
# een lege string op — http.send accepteert die zonder evaluatie-fout. Het
# default-statement vangt het geval input.context undefined af; de body-vorm
# vangt het geval input.context aanwezig maar zonder X-B3-TraceId-sleutel af.
# X-Source-Component is een sandbox-extensie waarmee ontvangers (adresboek,
# auth-server, PEP) en de Live Inspector kunnen herkennen dat de call uit OPA komt.
default _pip_trace_id := ""
_pip_trace_id := tid if {
  tid := object.get(input.context, "X-B3-TraceId", "")
}

# Haal de volledige dienstenlijst op uit het adresboek.
_pip_services_resp := http.send({
  "method": "GET",
  "url": sprintf("%s/services", [_adresboek_url]),
  "headers": {
    "accept": "application/json",
    "X-B3-TraceId": _pip_trace_id,
    "X-Source-Component": "opa",
  },
  "timeout": "2s",
  "raise_error": false,
})

# Filter: alle entries met systeemrolcode REGISTER en authorizationEndpointuri
# die het doelregister-pad bevat. Een entry kan meerdere systeemrollen hebben;
# we eisen tenminste één REGISTER-rol.
_pip_filtered_entries(register) := [s |
  some s in _pip_services_resp.body.electronicServices
  some r in s.systeemrollen
  r.systeemrolcode == "REGISTER"
  contains(s.authorizationEndpoint.authorizationEndpointuri, _pip_register_path(register))
]

# Voer stap 2+3 uit voor één adresboek-entry. Geeft een object met
# "match_count" bij succes, of een object met "_entry_error" bij falen.
_pip_try_entry(entry, spec) := outcome if {
  # Stap 2: token via auth-server (client-credentials). De token-URL komt uit
  # de adresboek-entry zelf (entry.tokenEndpoint.tokenEndpointuri), niet uit
  # een globale config. Dat sluit aan op het federatieve model waarin elk
  # register zijn eigen authorisatie-server kan adverteren via het adresboek
  # (RFC0003-conform). Audience is verplicht (RFC0014 §4.1.3): de audience
  # is de afgeschermde URL van de RESOURCE-server, niet de PEP-URL. We lezen
  # `resourceEndpointuri` van de REGISTER-systeemrol van de entry. In het
  # mock-adresboek (mock-adresboek.js:buildEntry) zijn authorizationEndpointuri
  # en resourceEndpointuri gelijk, dus voor de mock-PIP-keten is dit een
  # no-op. Voor sandbox-entries is de audience nu de echte register-URL
  # (bijv. http://bemiddelingsregister:3003/graphql) i.p.v. de PEP-URL
  # (http://pep:4004/br/graphql) — spec-conform (ITEM-0166 Fase A).
  #
  # Stap 3 (de PEP-call) blijft `authorizationEndpointuri` gebruiken: dat is
  # het feitelijke doel van de HTTP-POST (PEP), de audience is een claim ín
  # het token en heeft geen relatie met de HTTP-URL.
  register_rol := [r | some r in entry.systeemrollen; r.systeemrolcode == "REGISTER"][0]
  token_resp := http.send({
    "method": "POST",
    "url": entry.tokenEndpoint.tokenEndpointuri,
    "headers": {
      "content-type": "application/json",
      "X-B3-TraceId": _pip_trace_id,
      "X-Source-Component": "opa",
    },
    "body": {
      "grant_type": "client_credentials",
      "client_id": _pip_client_id,
      "client_secret": _pip_client_secret,
      "scope": _pip_scope(spec.pip.register),
      "audience": register_rol.resourceEndpoint.resourceEndpointuri,
    },
    "timeout": "2s",
    "raise_error": false,
  })
  token_resp.status_code == 200
  jwt := token_resp.body.access_token
  jwt != ""

  # Stap 3: GraphQL-call via authorizationEndpointuri (PEP) van deze entry.
  pep_resp := http.send({
    "method": "POST",
    "url": entry.authorizationEndpoint.authorizationEndpointuri,
    "headers": {
      "authorization": sprintf("Bearer %s", [jwt]),
      "content-type": "application/json",
      "X-B3-TraceId": _pip_trace_id,
      "X-Source-Component": "opa",
    },
    "body": {"query": spec.pip.query, "variables": resolved_pip_vars(spec)},
    "timeout": "2s",
    "raise_error": false,
  })
  pep_resp.status_code == 200
  matches := object.get(pep_resp.body, split(spec.pip.match_path, "."), [])
  outcome := {"match_count": count(pip_toegestaan(spec, matches))}
} else := {"_entry_error": true}

# Resultaten per entry, in lijst-vorm om iteratie te ondersteunen.
_pip_entry_outcomes(spec) := [_pip_try_entry(e, spec) |
  some e in _pip_filtered_entries(spec.pip.register)
]

pip_lookup(spec, ev) := result if {
  # Stap 1 faalt: adresboek-call zelf retourneert non-200.
  _pip_services_resp.status_code != 200
  result := {"_pip_error": "adresboek_unavailable"}
} else := result if {
  # Stap 1 slaagt, maar filter levert geen entry op met het doelregister-pad.
  _pip_services_resp.status_code == 200
  count(_pip_filtered_entries(spec.pip.register)) == 0
  result := {"_pip_error": "pip_no_match"}
} else := result if {
  # First-hit-allow: zodra een entry match_count >= 1 oplevert, allow.
  _pip_services_resp.status_code == 200
  outcomes := _pip_entry_outcomes(spec)
  some o in outcomes
  not o._entry_error
  o.match_count >= 1
  result := {"match_count": o.match_count}
} else := result if {
  # Alle entries kregen een geldig PIP-resultaat terug, maar geen enkele
  # leverde een match (match_count 0). pip_decision vertaalt dit naar
  # PIP_NO_MATCH.
  _pip_services_resp.status_code == 200
  outcomes := _pip_entry_outcomes(spec)
  count(outcomes) > 0
  successful := [o | some o in outcomes; not o._entry_error]
  count(successful) > 0
  count([o | some o in successful; o.match_count >= 1]) == 0
  result := {"match_count": 0}
} else := result if {
  # Alle entries faalden op stap 2 of stap 3 — geen enkele successful outcome.
  _pip_services_resp.status_code == 200
  outcomes := _pip_entry_outcomes(spec)
  count(outcomes) > 0
  successful := [o | some o in outcomes; not o._entry_error]
  count(successful) == 0
  result := {"_pip_error": "pip_unavailable"}
}

# resolved_pip_vars accepteert per variabele-bron twee vormen:
#   - string  → één bron-pad; `resolve_pip_var` beslist ($subject.* / $where.* / $vars.*).
#               Bestaand gedrag; backward-compatible voor alle regels die vóór
#               ITEM-0133 al bestonden.
#   - array   → OR-bron: de eerste bron in de array waarvoor `resolve_pip_var`
#               een waarde oplevert wint. Gebruikt door LRA0001/LRA0002 om PIP-
#               waarde uit óf top-level óf geneste where-pad te lezen. In de
#               praktijk stelt de spec-query het pad slechts op één plek beschikbaar,
#               zodat er geen conflict tussen alternatieven ontstaat.

resolved_pip_vars(spec) := {k: v |
  some k, raw in spec.pip.variables
  v := _resolve_pip_source(raw)
}

_resolve_pip_source(raw) := resolve_pip_var(raw) if { is_string(raw) }

_resolve_pip_source(raws) := resolve_pip_var(raw) if {
  is_array(raws)
  some raw in raws
}

resolve_pip_var(raw) := input.subject.properties.agb   if raw == "$subject.agb"
resolve_pip_var(raw) := input.subject.properties.uzovi if raw == "$subject.uzovi"
resolve_pip_var(raw) := input.subject.properties.kvk   if raw == "$subject.kvk"
resolve_pip_var(raw) := input.action.resolvedArguments[key] if {
  startswith(raw, "$where.")
  key := substring(raw, 1, count(raw))
}
resolve_pip_var(raw) := input.action.resolvedArguments[key] if {
  startswith(raw, "$vars.")
  key := substring(raw, 1, count(raw))
}

# ═══════════════════════════════════════════════════════════════════════════
# RFC0052 versie C — evaluate_field (combinatie + short-circuit per veld)
# ITEM-0059 Fase B.
#
# De PEP levert per veld één evaluation met resource.properties.policy_ids
# (array van kandidaat-rules). `evaluate_field(policy_ids, ev)` evalueert die
# regelset cheap-first met short-circuit:
#
#   1. Cheap-first ordening: regels met `spec.pip == null` (BRA0001..BRA0013,
#      IRA0001, LRA0006) worden vóór regels met PIP geplaatst. Binnen elke
#      groep geldt de volgorde uit policy_ids.
#   2. Cheap-evaluatie: probeer eerst alleen de pip-loze rules. Allow door
#      één van hen → STOP, retourneer {decision: true, context.granted_by}.
#      Geen PIP-rule wordt geëvalueerd (lazy via else-keten).
#   3. Sequentiële pip-evaluatie (alleen als cheap-evaluatie geen allow gaf):
#      probeer pip-rules op volgorde, één per else-tak; de http.send in
#      pip_lookup van rule i+1 wordt pas geëvalueerd als rule i geen allow gaf.
#   4. Geen enkele allow → deny met reason_admin.code = ergste-prio en
#      reason_admin.evaluated = lijst van per-rule-uitkomsten (alleen
#      daadwerkelijk geëvalueerde regels — door short-circuit overgeslagen
#      pip-rules verschijnen NIET in evaluated[]).
#
# Spec: docs/rfc0052/versie-C-per-veld/RFC0052-versie-C.md §5.1, §6.2, §8.3.
# ═══════════════════════════════════════════════════════════════════════════

# Statische set van rule_ids met PIP (afgeleid uit rules/*.rego).
# Update deze set wanneer een rule-spec naar/van pip:null overgaat.
_rule_has_pip := {
  "IRA0002", "IRA0003", "IRA0004",
  "LRA0001", "LRA0002", "LRA0003", "LRA0004", "LRA0005",
}

# Cheap-first ordening: pip-loze rules in input-volgorde eerst, dan pip-rules
# in input-volgorde.
order_cheap_first(policy_ids) := ordered if {
  cheap := [r | some r in policy_ids; not _rule_has_pip[r]]
  pip   := [r | some r in policy_ids; _rule_has_pip[r]]
  ordered := array.concat(cheap, pip)
}

# Cheap rules (subset) en pip rules (subset) uit een policy_ids-array.
_cheap_rules(policy_ids) := [r | some r in policy_ids; not _rule_has_pip[r]]
_pip_rules(policy_ids)   := [r | some r in policy_ids; _rule_has_pip[r]]

# Dispatch per rule_id via data.iwlz.main.dispatch (statisch geweten in main.rego).
# `eval_rule_by_id` wordt door evaluate_field aangeroepen; om circulaire imports
# te voorkomen plaatsen we de dispatch in main.rego en accepteren hier een
# callable-vorm via een import-loze indirection.

# Bouw response-object bij allow: één veld toegestaan via rule `rule_id`.
_allow_result(rule_id) := {
  "decision": true,
  "context": {"granted_by": rule_id},
}

# Bouw response-object bij deny: aggregatie over geëvalueerde rules.
# evaluated[i] := {"rule": <id>, "code": <reason_admin.code>}
_deny_result(evaluated) := {
  "decision": false,
  "context": {"reason_admin": {
    "code":      _worst_code(evaluated),
    "evaluated": evaluated,
  }},
}

# Prioriteit-orden van codes (RFC0052 versie C §8.3): kies de code met
# hoogste prioriteit als samenvattende reason_admin.code.
_code_priority("PIP_UNAVAILABLE") := 50
_code_priority("PIP_NO_MATCH")    := 40
_code_priority("ACCESS_EXPIRED")  := 30
_code_priority("FILTER_MISMATCH") := 20
_code_priority("ROLE_MISMATCH")   := 10

# Fallback voor onverwachte codes (NO_APPLICABLE_RULE, UNKNOWN_RULE, etc.):
# Behandel als zwakke prioriteit zodat ze niet de ergste-prio kapen bij
# normale ROLE/FILTER/PIP-mix; aan de andere kant niet 0, zodat ze nog
# wel boven een eventueel ontbrekend code drijven.
default _code_priority(_) := 5

_worst_code(evaluated) := code if {
  some i in numbers.range(0, count(evaluated) - 1)
  code := evaluated[i].code
  prio := _code_priority(code)
  every j in numbers.range(0, count(evaluated) - 1) {
    _code_priority(evaluated[j].code) <= prio
  }
} else := "NO_APPLICABLE_RULE"  # vangnet — komt niet voor bij minstens één eval

# Extract reason_admin.code uit een rule-outcome (deny-vorm). Bij ontbreken:
# default-string zodat evaluated[] nooit een undefined-veld bevat.
_outcome_code(outcome) := outcome.context.reason_admin.code if {
  outcome.context.reason_admin.code
} else := "UNKNOWN"

# ── PIP-toets op de opgehaalde gegevens ──────────────────────────────────────
# Zonder spec.pip.toets telt elke treffer. Met een toets telt alleen een
# treffer die eraan voldoet.
#
# "overlap_eigen_toewijzing" (LRA0004, LRA0005; UCLR-0009/UCLR-0001
# toegangscontrole): de treffer is de opgevraagde bemiddelingspecificatie met
# in bemiddeling.bemiddelingspecificatie de eigen toewijzingen van de
# raadpleger in dezelfde bemiddeling. Toegang als minstens één eigen
# toewijzing in tijd overlapt met de opgevraagde én de raadpleegdatum valt
# t/m 31 mei van het jaar na de einddatum van die eigen toewijzing (of die
# heeft geen einddatum).
pip_toegestaan(spec, matches) := matches if {
  object.get(spec.pip, "toets", null) == null
}
pip_toegestaan(spec, matches) := [m | some m in matches; overlap_toegang(m, input.context.time)] if {
  spec.pip.toets == "overlap_eigen_toewijzing"
}

# Eén eigen toewijzing die overlapt en binnen de toegangstermijn valt.
overlap_toegang(opgevraagd, nu) if {
  some eigen in object.get(opgevraagd, ["bemiddeling", "bemiddelingspecificatie"], [])
  toewijzingen_overlappen(eigen, opgevraagd)
  binnen_termijn_eigen(eigen, nu)
}

# Datums als JJJJ-MM-DD; vaststellingMoment (DateTime) telt op de dag zelf.
_dag(x) := substring(x, 0, 10)
_leeg(x) if x == null
_leeg(x) if x == ""

# Voorwaarde 1: eigen begin (ingangsdatum of eerder vaststellingsmoment) ligt
# op of vóór het einde van de opgevraagde; een open einde telt als oneindig.
_begin_voor_einde(eigen, opgevraagd) if _leeg(object.get(opgevraagd, "toewijzingEinddatum", null))
_begin_voor_einde(eigen, opgevraagd) if _dag(eigen.toewijzingIngangsdatum) <= _dag(opgevraagd.toewijzingEinddatum)
_begin_voor_einde(eigen, opgevraagd) if _dag(eigen.vaststellingMoment) <= _dag(opgevraagd.toewijzingEinddatum)

# Voorwaarde 2: eigen einde is open, of ligt op of na het begin van de opgevraagde.
_einde_na_begin(eigen, _) if _leeg(object.get(eigen, "toewijzingEinddatum", null))
_einde_na_begin(eigen, opgevraagd) if _dag(eigen.toewijzingEinddatum) >= _dag(opgevraagd.toewijzingIngangsdatum)
_einde_na_begin(eigen, opgevraagd) if _dag(eigen.toewijzingEinddatum) >= _dag(opgevraagd.vaststellingMoment)

toewijzingen_overlappen(eigen, opgevraagd) if {
  _begin_voor_einde(eigen, opgevraagd)
  _einde_na_begin(eigen, opgevraagd)
}

# Toegang t/m 31 mei van het jaar na de einddatum van de eigen toewijzing.
binnen_termijn_eigen(eigen, _) if _leeg(object.get(eigen, "toewijzingEinddatum", null))
binnen_termijn_eigen(eigen, nu) if {
  jaar := to_number(substring(eigen.toewijzingEinddatum, 0, 4))
  _dag(nu) <= sprintf("%d-05-31", [jaar + 1])
}
