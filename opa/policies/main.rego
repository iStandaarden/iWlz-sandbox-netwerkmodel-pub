package iwlz.main

import data.iwlz.helpers
import data.iwlz.rules

# ── Pre-checks ─────────────────────────────────────────────────────────────

# SCOPE_MISMATCH: meer dan één register-scope (botsende registers in één token).
# OUT_OF_PROFILE_SCOPE: geen enkele register-scope (alleen relevant voor BRA/IRA/LRA-rules;
# NTF en OPA-rules werken ook met andere scopes zoals notif-scopes).
# Beide condities zijn exclusief — voorkomt eval_conflict_error.
scope_problem := "OUT_OF_PROFILE_SCOPE" if count(helpers.scope_registers) == 0
scope_problem := "SCOPE_MISMATCH" if count(helpers.scope_registers) > 1

# ── Response per evaluation ────────────────────────────────────────────────
#
# Twee paden, wederzijds exclusief (ITEM-0059 AC8):
#   - Versie C (per veld, regelset-array): `resource.properties.policy_ids`
#     aanwezig → `evaluate_field` met cheap-first ordening + short-circuit
#     in helpers.rego. Pre-checks (SCOPE/OUT_OF_PROFILE/REGISTER_MISMATCH)
#     gelden over de gehele array.
#   - Backward-compat (enkelvoudig policy_id): voor NTF-rules, OPA-rol-rules
#     (OPA0001-*) en mutations met enkelvoudige `policy_id`. Pre-checks
#     gelden per single policy_id; dispatch via main.dispatch.
#
# De takken zijn onderscheiden via `object.get(props, "policy_ids", null) != null`
# vs. afwezigheid daarvan. Geen overlap tussen rule-condities, zodat OPA 1.x
# geen `eval_conflict_error` geeft.

response := {"evaluations": [eval_response(i) | some i in numbers.range(0, count(input.evaluations) - 1)]}

# ── Versie C-tak: policy_ids-array ─────────────────────────────────────────

# Helper: bepaal of deze evaluation versie-C is (policy_ids-array aanwezig).
_is_versie_c(ev) if {
  object.get(ev.resource.properties, "policy_ids", null) != null
}

# REGISTER_MISMATCH over de array: een entry is mismatch zodra ten minste één
# id een prefix-register heeft dat afwijkt van het scope-register. Alle ids in
# de array moeten hetzelfde scope-register hebben (RFC0052 versie C §2.1).
_versie_c_register_mismatch(ev) := mismatched_id if {
  some pid in ev.resource.properties.policy_ids
  not startswith(pid, "NTF")
  rule_reg := helpers.rule_prefix_register(pid)
  rule_reg != helpers.register
  mismatched_id := pid
}

eval_response(i) := result if {
  scope_problem == "SCOPE_MISMATCH"
  _is_versie_c(input.evaluations[i])
  result := helpers.deny_reason("SCOPE_MISMATCH", {"rule_id": null}, "meerdere registers in scopes")
} else := result if {
  # Versie C: OUT_OF_PROFILE_SCOPE blokkeert alleen wanneer minstens één rule
  # in de array een register-rule is (BRA/IRA/LRA). NTF/OPA-rules komen niet
  # voor in versie-C-arrays (die zitten op het enkelvoudige policy_id-pad).
  scope_problem == "OUT_OF_PROFILE_SCOPE"
  _is_versie_c(input.evaluations[i])
  ev := input.evaluations[i]
  some pid in ev.resource.properties.policy_ids
  not startswith(pid, "NTF")
  not startswith(pid, "OPA")
  result := helpers.deny_reason("OUT_OF_PROFILE_SCOPE", {"rule_id": null}, "geen registers/wlz*register/...-scope")
} else := result if {
  # Versie C: REGISTER_MISMATCH wanneer een entry in de array verwijst naar
  # een ander register dan de scope-afgeleide register.
  _is_versie_c(input.evaluations[i])
  ev := input.evaluations[i]
  mid := _versie_c_register_mismatch(ev)
  result := helpers.deny_reason("REGISTER_MISMATCH", {"rule_id": mid}, sprintf("policy_id-prefix verwijst naar %s, scope naar %s", [helpers.rule_prefix_register(mid), helpers.register]))
} else := result if {
  # Versie C: regelset-combinatie + short-circuit via evaluate_field.
  _is_versie_c(input.evaluations[i])
  ev := input.evaluations[i]
  result := evaluate_field_for(ev.resource.properties.policy_ids, ev)
} else := result if {
  # Backward-compat (enkelvoudig policy_id) — SCOPE_MISMATCH.
  scope_problem == "SCOPE_MISMATCH"
  not _is_versie_c(input.evaluations[i])
  result := helpers.deny_reason("SCOPE_MISMATCH", {"rule_id": null}, "meerdere registers in scopes")
} else := result if {
  # Backward-compat — OUT_OF_PROFILE_SCOPE alleen voor register-rules.
  scope_problem == "OUT_OF_PROFILE_SCOPE"
  not _is_versie_c(input.evaluations[i])
  ev := input.evaluations[i]
  policy_id := ev.resource.properties.policy_id
  not startswith(policy_id, "NTF")
  not startswith(policy_id, "OPA")
  result := helpers.deny_reason("OUT_OF_PROFILE_SCOPE", {"rule_id": null}, "geen registers/wlz*register/...-scope")
} else := result if {
  # Backward-compat — REGISTER_MISMATCH-check voor register- en OPA-rol-rules.
  # NTF blijft uitgesloten (notif-scopes hebben eigen register-semantiek).
  not _is_versie_c(input.evaluations[i])
  ev := input.evaluations[i]
  policy_id := ev.resource.properties.policy_id
  not startswith(policy_id, "NTF")
  rule_reg := helpers.rule_prefix_register(policy_id)
  rule_reg != helpers.register
  result := helpers.deny_reason("REGISTER_MISMATCH", {"rule_id": policy_id}, sprintf("policy_id-prefix verwijst naar %s, scope naar %s", [rule_reg, helpers.register]))
} else := result if {
  # Backward-compat dispatch (NTF, OPA-rol-rules, mutations).
  not _is_versie_c(input.evaluations[i])
  ev := input.evaluations[i]
  policy_id := ev.resource.properties.policy_id
  result := dispatch(policy_id, ev)
}

# ── Versie C: evaluate_field — combinatie + short-circuit ─────────────────
#
# Order policy_ids cheap-first (helpers.order_cheap_first). Probeer eerst de
# pip-loze rules; allow door één van hen → STOP. Pip-rules worden in volgorde
# sequentieel geprobeerd via een else-keten, zodat OPA de http.send van
# pip-rule i+1 pas evalueert als pip-rule i geen allow gaf.

# Eerst-allow in de cheap (pip-loze) groep — granted_by is de eerste cheap-rule
# die allow gaf (in input-volgorde uit policy_ids). De ordening "in input-volgorde"
# volgt uit het feit dat `_cheap_rules` policy_ids in volgorde filtert; we
# nemen de minimale index waarop een allow optreedt.
evaluate_field_for(policy_ids, ev) := result if {
  cheap := helpers._cheap_rules(policy_ids)
  count(cheap) > 0
  allow_idxs := [i | some i in numbers.range(0, count(cheap) - 1); dispatch(cheap[i], ev).decision == true]
  count(allow_idxs) > 0
  first_idx := min(allow_idxs)
  result := {"decision": true, "context": {"granted_by": cheap[first_idx]}}
} else := result if {
  # Geen cheap-allow. Probeer de eerste pip-rule (lazy: http.send pas hier).
  pip := helpers._pip_rules(policy_ids)
  count(pip) >= 1
  dispatch(pip[0], ev).decision == true
  result := {"decision": true, "context": {"granted_by": pip[0]}}
} else := result if {
  pip := helpers._pip_rules(policy_ids)
  count(pip) >= 2
  dispatch(pip[0], ev).decision == false
  dispatch(pip[1], ev).decision == true
  result := {"decision": true, "context": {"granted_by": pip[1]}}
} else := result if {
  pip := helpers._pip_rules(policy_ids)
  count(pip) >= 3
  dispatch(pip[0], ev).decision == false
  dispatch(pip[1], ev).decision == false
  dispatch(pip[2], ev).decision == true
  result := {"decision": true, "context": {"granted_by": pip[2]}}
} else := result if {
  pip := helpers._pip_rules(policy_ids)
  count(pip) >= 4
  dispatch(pip[0], ev).decision == false
  dispatch(pip[1], ev).decision == false
  dispatch(pip[2], ev).decision == false
  dispatch(pip[3], ev).decision == true
  result := {"decision": true, "context": {"granted_by": pip[3]}}
} else := result if {
  pip := helpers._pip_rules(policy_ids)
  count(pip) >= 5
  dispatch(pip[0], ev).decision == false
  dispatch(pip[1], ev).decision == false
  dispatch(pip[2], ev).decision == false
  dispatch(pip[3], ev).decision == false
  dispatch(pip[4], ev).decision == true
  result := {"decision": true, "context": {"granted_by": pip[4]}}
} else := result if {
  pip := helpers._pip_rules(policy_ids)
  count(pip) >= 6
  dispatch(pip[0], ev).decision == false
  dispatch(pip[1], ev).decision == false
  dispatch(pip[2], ev).decision == false
  dispatch(pip[3], ev).decision == false
  dispatch(pip[4], ev).decision == false
  dispatch(pip[5], ev).decision == true
  result := {"decision": true, "context": {"granted_by": pip[5]}}
} else := result if {
  # Geen enkele rule (cheap of pip) allow. Verzamel evaluated[] van alle
  # daadwerkelijk geëvalueerde rules: cheap-rules (allemaal) + alle pip-rules
  # (alle pip-rules zijn nu geëvalueerd, want geen eerdere stop heeft plaats-
  # gevonden). Bouw reason_admin met ergste code.
  cheap := helpers._cheap_rules(policy_ids)
  pip   := helpers._pip_rules(policy_ids)
  evaluated_cheap := [{"rule": r, "code": helpers._outcome_code(dispatch(r, ev))} | some r in cheap]
  evaluated_pip   := [{"rule": r, "code": helpers._outcome_code(dispatch(r, ev))} | some r in pip]
  evaluated := array.concat(evaluated_cheap, evaluated_pip)
  result := helpers._deny_result(evaluated)
}

# Dispatch — één entry per ondersteunde rule. Wordt aangevuld in Tasks 2-4.
# BRA-rules: BRA0003 bestaat niet in de autorisatiematrix (numerieke gap)
dispatch("BRA0001", ev) := rules.bra0001.decision(ev)
dispatch("BRA0002", ev) := rules.bra0002.decision(ev)
dispatch("BRA0004", ev) := rules.bra0004.decision(ev)
dispatch("BRA0005", ev) := rules.bra0005.decision(ev)
dispatch("BRA0006", ev) := rules.bra0006.decision(ev)
dispatch("BRA0007", ev) := rules.bra0007.decision(ev)
dispatch("BRA0008", ev) := rules.bra0008.decision(ev)
dispatch("BRA0009", ev) := rules.bra0009.decision(ev)
dispatch("BRA0010", ev) := rules.bra0010.decision(ev)
dispatch("BRA0011", ev) := rules.bra0011.decision(ev)
dispatch("BRA0012", ev) := rules.bra0012.decision(ev)
dispatch("BRA0013", ev) := rules.bra0013.decision(ev)
dispatch("BRA0014", ev) := rules.bra0014.decision(ev)
dispatch("IRA0001", ev) := rules.ira0001.decision(ev)
dispatch("IRA0002", ev) := rules.ira0002.decision(ev)
dispatch("IRA0003", ev) := rules.ira0003.decision(ev)
dispatch("IRA0004", ev) := rules.ira0004.decision(ev)
dispatch("LRA0001", ev) := rules.lra0001.decision(ev)
dispatch("LRA0002", ev) := rules.lra0002.decision(ev)
dispatch("LRA0003", ev) := rules.lra0003.decision(ev)
dispatch("LRA0004", ev) := rules.lra0004.decision(ev)
dispatch("LRA0005", ev) := rules.lra0005.decision(ev)
dispatch("LRA0006", ev) := rules.lra0006.decision(ev)

# OPA-rol-rules (B4-A patroon, sandbox-extensie, geen iWlz-spec-conform).
# Bron: ITEM-0043 sectie 2 keuze 4.
dispatch("OPA0001-BR", ev) := rules.opa0001_br.decision(ev)
dispatch("OPA0001-IR", ev) := rules.opa0001_ir.decision(ev)
dispatch("OPA0001-LR", ev) := rules.opa0001_lr.decision(ev)

# NTF-rules (notificatie-autorisatie, één per register).
# Bron: opa/policies/notificaties.rego (pre-versie-B), omgezet naar versie-B.
dispatch("NTFBR0001", ev) := rules.ntfbr0001.decision(ev)
dispatch("NTFIR0001", ev) := rules.ntfir0001.decision(ev)
dispatch("NTFLR0001", ev) := rules.ntflr0001.decision(ev)

# Fallback: onbekend policy_id (bv. null voor versie A, of typefout)
# Twee afzonderlijke overloads zonder else — voorkomt eval_conflict_error in OPA 1.x.
_known_rules := {
  "BRA0001", "BRA0002", "BRA0004", "BRA0005", "BRA0006", "BRA0007",
  "BRA0008", "BRA0009", "BRA0010", "BRA0011", "BRA0012", "BRA0013", "BRA0014",
  "IRA0001", "IRA0002", "IRA0003", "IRA0004",
  "LRA0001", "LRA0002", "LRA0003", "LRA0004", "LRA0005", "LRA0006",
  "OPA0001-BR", "OPA0001-IR", "OPA0001-LR",
  "NTFBR0001", "NTFIR0001", "NTFLR0001",
}

dispatch(policy_id, _) := helpers.deny_reason("NO_APPLICABLE_RULE", {"rule_id": policy_id}, "geen rule-dispatch voor dit policy_id") if {
  policy_id == null
}

dispatch(policy_id, _) := helpers.deny_reason("UNKNOWN_RULE", {"rule_id": policy_id}, sprintf("onbekend policy_id: %v", [policy_id])) if {
  policy_id != null
  not _known_rules[policy_id]
}
