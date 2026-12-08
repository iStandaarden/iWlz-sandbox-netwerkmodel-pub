-- ═══════════════════════════════════════════════════════════════════
-- Casuïstiek laden: Leveringsregister (LR)
-- ───────────────────────────────────────────────────────────────────
-- GEGENEREERD — niet met de hand wijzigen. Bron: de casuïstiek-fixtures
-- van het developer-portaal (services/developer-portaal/src/fixtures).
-- Opnieuw maken: node scripts/genereer-casuistiek-seed.js
-- 18 cliënten, 30 bemiddelingen, 45 leveringen.
-- ═══════════════════════════════════════════════════════════════════

INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000001', '999922010', '09090001');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000002', '999922011', '09090001');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000003', '999922012', '09090002');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('bed980ab-79c3-4ed6-a2cc-f5179b80608a', '999922012', '09090003');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000004', '999922013', '09090004');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000005', '999922014', '09090005');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('440c3de9-eb6e-420d-a851-fda1f1a50251', '999922014', '09090006');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000006', '999922015', '09090007');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000007', '999922016', '09090008');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('36902bfc-5a7a-4871-a490-d3ceb5f0a214', '999922016', '09090009');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000008', '999922017', '09090010');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000009', '999922018', '09090011');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000010', '999922019', '09090012');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000011', '999922020', '09090013');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('d33f1f8e-8451-426b-a443-2bee6b90c376', '999922020', '09090014');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000012', '999922050', '09090015');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('e06f1b77-7e33-4d86-ab19-dc77e2a7b543', '999922050', '09090016');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('450402de-4d54-4be6-a85c-b8529d4bacbd', '999922050', '09090017');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000013', '999922060', '09090018');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000014', '999911020', '09090011');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('9cfc1e20-79f0-4d15-aa07-e505a654010a', '999911020', '09090012');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000015', '999922070', '09090013');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000016', '999922021', '09090001');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('80c0c512-843b-4cc3-a563-61c9012fb8e9', '999922021', '09090006');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000017', '999922022', '09090004');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('62933c37-1173-4ce6-a00f-79f3de35a57a', '999922022', '09090008');
INSERT INTO client (client_id, bsn, agb_code)
  VALUES ('11111111-0000-0000-0000-000000000018', '999922023', '09090002');

-- casus 01A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-001000000001', '11111111-0000-0000-0000-000000000001', '66666666-6666-6666-6666-001000000001', '09090001', '5508', '5508');
-- casus 01B
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-002000000001', '11111111-0000-0000-0000-000000000002', '66666666-6666-6666-6666-002000000001', '09090001', '5508', '5508');
-- casus 02
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-003000000001', '11111111-0000-0000-0000-000000000003', '66666666-6666-6666-6666-003000000001', '09090002', '5508', '5508');
-- casus 02
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-003000000002', 'bed980ab-79c3-4ed6-a2cc-f5179b80608a', '66666666-6666-6666-6666-003000000002', '09090003', '5508', '5508');
-- casus 03A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-004000000001', '11111111-0000-0000-0000-000000000004', '66666666-6666-6666-6666-004000000001', '09090004', '5508', '5508');
-- casus 03A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-004000000002', '11111111-0000-0000-0000-000000000004', '66666666-6666-6666-6666-004000000002', '09090004', '5508', '5508');
-- casus 03B-1
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-005000000001', '11111111-0000-0000-0000-000000000004', '66666666-6666-6666-6666-005000000001', '09090004', '5508', '5508');
-- casus 03B-2
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-006000000001', '11111111-0000-0000-0000-000000000004', '66666666-6666-6666-6666-006000000001', '09090004', '5508', '5508');
-- casus 04A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-007000000001', '11111111-0000-0000-0000-000000000005', '66666666-6666-6666-6666-007000000001', '09090005', '5508', '5508');
-- casus 04A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-007000000002', '440c3de9-eb6e-420d-a851-fda1f1a50251', '66666666-6666-6666-6666-007000000002', '09090006', '5508', '5508');
-- casus 04B
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-008000000001', '11111111-0000-0000-0000-000000000005', '66666666-6666-6666-6666-008000000001', '09090005', '5508', '5508');
-- casus 04B
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-008000000002', '440c3de9-eb6e-420d-a851-fda1f1a50251', '66666666-6666-6666-6666-008000000002', '09090006', '5508', '5508');
-- casus 5A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-009000000001', '11111111-0000-0000-0000-000000000006', '66666666-6666-6666-6666-009000000001', '09090007', '5508', '5508');
-- casus 5A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-009000000002', '11111111-0000-0000-0000-000000000006', '66666666-6666-6666-6666-009000000002', '09090007', '5508', '5508');
-- casus 5B
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-010000000001', '11111111-0000-0000-0000-000000000006', '66666666-6666-6666-6666-010000000001', '09090007', '5508', '5508');
-- casus 5B
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-010000000002', '11111111-0000-0000-0000-000000000006', '66666666-6666-6666-6666-010000000002', '09090007', '5508', '5508');
-- casus 6A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-011000000001', '11111111-0000-0000-0000-000000000007', '66666666-6666-6666-6666-011000000001', '09090008', '5508', '5508');
-- casus 6A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-011000000002', '36902bfc-5a7a-4871-a490-d3ceb5f0a214', '66666666-6666-6666-6666-011000000002', '09090009', '5508', '5508');
-- casus 6B-1
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-012000000001', '36902bfc-5a7a-4871-a490-d3ceb5f0a214', '66666666-6666-6666-6666-012000000001', '09090009', '5508', '5508');
-- casus 6B-2
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-013000000001', '36902bfc-5a7a-4871-a490-d3ceb5f0a214', '66666666-6666-6666-6666-013000000001', '09090009', '5508', '5508');
-- casus 07
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-014000000001', '11111111-0000-0000-0000-000000000008', '66666666-6666-6666-6666-014000000001', '09090010', '5508', '5508');
-- casus 07
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-014000000002', '11111111-0000-0000-0000-000000000008', '66666666-6666-6666-6666-014000000002', '09090010', '5508', '5508');
-- casus 08
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-015000000001', '11111111-0000-0000-0000-000000000009', '66666666-6666-6666-6666-015000000001', '09090011', '5508', '5508');
-- casus 09
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-016000000001', '11111111-0000-0000-0000-000000000010', '66666666-6666-6666-6666-016000000001', '09090012', '5508', '5508');
-- casus 10A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-017000000001', '11111111-0000-0000-0000-000000000011', '66666666-6666-6666-6666-017000000001', '09090013', '5508', '5508');
-- casus 10A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-017000000002', 'd33f1f8e-8451-426b-a443-2bee6b90c376', '66666666-6666-6666-6666-017000000002', '09090014', '5508', '5508');
-- casus 10B
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-018000000001', '11111111-0000-0000-0000-000000000011', '66666666-6666-6666-6666-018000000001', '09090013', '5508', '5508');
-- casus 10B
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-018000000002', 'd33f1f8e-8451-426b-a443-2bee6b90c376', '66666666-6666-6666-6666-018000000002', '09090014', '5508', '5508');
-- casus 11
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-019000000001', '11111111-0000-0000-0000-000000000012', '66666666-6666-6666-6666-019000000001', '09090015', '5504', '5504');
-- casus 11
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-019000000002', 'e06f1b77-7e33-4d86-ab19-dc77e2a7b543', '66666666-6666-6666-6666-019000000002', '09090016', '5504', '5504');
-- casus 11
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-019000000003', '450402de-4d54-4be6-a85c-b8529d4bacbd', '66666666-6666-6666-6666-019000000003', '09090017', '5504', '5504');
-- casus 12
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-020000000001', '11111111-0000-0000-0000-000000000013', '66666666-6666-6666-6666-020000000001', '09090018', '5515', '5515');
-- casus 13A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-021000000001', '11111111-0000-0000-0000-000000000014', '66666666-6666-6666-6666-021000000001', '09090011', '5501', '5501');
-- casus 13B
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-022000000001', '11111111-0000-0000-0000-000000000014', '66666666-6666-6666-6666-022000000001', '09090011', '5501', '5501');
-- casus 13C
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-023000000001', '11111111-0000-0000-0000-000000000014', '66666666-6666-6666-6666-023000000001', '09090011', '5501', '5501');
-- casus 13C
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-023000000002', '9cfc1e20-79f0-4d15-aa07-e505a654010a', '66666666-6666-6666-6666-023000000002', '09090012', '5501', '5501');
-- casus 13D-1
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-024000000001', '11111111-0000-0000-0000-000000000014', '66666666-6666-6666-6666-024000000001', '09090011', '5501', '5501');
-- casus 13D-2
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-025000000001', '11111111-0000-0000-0000-000000000014', '66666666-6666-6666-6666-025000000001', '09090011', '5501', '5501');
-- casus 14
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-026000000003', '11111111-0000-0000-0000-000000000015', '66666666-6666-6666-6666-026000000003', '09090013', '5525', '5525');
-- casus 15A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-027000000001', '11111111-0000-0000-0000-000000000016', '66666666-6666-6666-6666-027000000001', '09090001', '5508', '5508');
-- casus 15A
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-027000000002', '80c0c512-843b-4cc3-a563-61c9012fb8e9', '66666666-6666-6666-6666-027000000002', '09090006', '5508', '5508');
-- casus 15B
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-028000000001', '11111111-0000-0000-0000-000000000016', '66666666-6666-6666-6666-028000000002', '09090001', '5508', '5508');
-- casus 16H
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-029000000001', '11111111-0000-0000-0000-000000000017', '66666666-6666-6666-6666-029000000001', '09090004', '5508', '5508');
-- casus 16H
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-029000000002', '62933c37-1173-4ce6-a00f-79f3de35a57a', '66666666-6666-6666-6666-029000000002', '09090008', '5508', '5508');
-- casus 17I
INSERT INTO levering (levering_id, client_id, bemiddelingspecificatie_id, agb_code, verantwoordelijk_zorgkantoor, uitvoerend_zorgkantoor)
  VALUES ('88888888-8888-8888-8888-030000000001', '11111111-0000-0000-0000-000000000018', '66666666-6666-6666-6666-030000000001', '09090002', '5508', '5508');

INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, einddatum, beeindiging_reden, agb_code)
  VALUES ('99999999-9999-9999-9999-001000000001', '88888888-8888-8888-8888-001000000001', '2026-05-10', '2026-05-11T09:00:00.000+02:00', '2026-05-08', '2026-06-09', '19', '09090001');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, einddatum, beeindiging_reden, agb_code)
  VALUES ('99999999-9999-9999-9999-001000000002', '88888888-8888-8888-8888-001000000001', '2026-06-10', '2026-07-11T09:00:00.000+02:00', '2026-07-10', '19', '09090001');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('99999999-9999-9999-9999-002000000001', '88888888-8888-8888-8888-002000000001', '2026-08-10', '2026-08-10T09:00:00.000+02:00', '2026-08-06', '09090001');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('99999999-9999-9999-9999-003000000001', '88888888-8888-8888-8888-003000000001', '2026-05-21', '2026-05-22T09:00:00.000+02:00', '2026-05-19', '09090002');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-003000000002', '88888888-8888-8888-8888-003000000002', '2026-05-18', '2026-05-21T09:00:00.000+02:00', '09090003');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-004000000002', '88888888-8888-8888-8888-004000000002', '2026-08-04', '2026-08-04T09:00:00.000+02:00', '09090004');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, einddatum, beeindiging_reden, agb_code)
  VALUES ('99999999-9999-9999-9999-005000000001', '88888888-8888-8888-8888-005000000001', '2026-08-17', '2026-10-14T09:00:00.000+02:00', '2026-10-13', '19', '09090004');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, einddatum, beeindiging_reden, agb_code)
  VALUES ('99999999-9999-9999-9999-006000000001', '88888888-8888-8888-8888-006000000001', '2026-10-16', '2026-11-15T09:00:00.000+02:00', '2026-11-14', '19', '09090004');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-007000000002', '88888888-8888-8888-8888-007000000002', '2026-06-05', '2026-06-05T09:00:00.000+02:00', '09090006');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('99999999-9999-9999-9999-008000000001', '88888888-8888-8888-8888-008000000001', '2026-08-20', '2026-08-20T09:00:00.000+02:00', '2026-08-18', '09090005');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-008000000002', '88888888-8888-8888-8888-008000000002', '2026-08-15', '2026-08-20T09:00:00.000+02:00', '09090006');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-009000000002', '88888888-8888-8888-8888-009000000002', '2026-04-12', '2026-04-12T09:00:00.000+02:00', '09090007');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-010000000002', '88888888-8888-8888-8888-010000000002', '2026-04-12', '2026-04-12T09:00:00.000+02:00', '09090007');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('99999999-9999-9999-9999-011000000002', '88888888-8888-8888-8888-011000000002', '2026-05-22', '2026-05-22T09:00:00.000+02:00', '2026-05-21', '09090009');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, einddatum, beeindiging_reden, agb_code)
  VALUES ('99999999-9999-9999-9999-012000000001', '88888888-8888-8888-8888-012000000001', '2026-07-02', '2026-07-10T09:00:00.000+02:00', '2026-07-01', '2026-07-09', '19', '09090009');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, einddatum, beeindiging_reden, agb_code)
  VALUES ('99999999-9999-9999-9999-013000000001', '88888888-8888-8888-8888-013000000001', '2026-07-12', '2026-07-20T09:00:00.000+02:00', '2026-07-11', '2026-07-19', '19', '09090009');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, einddatum, beeindiging_reden, agb_code)
  VALUES ('99999999-9999-9999-9999-014000000001', '88888888-8888-8888-8888-014000000001', '2026-06-12', '2026-07-06T09:00:00.000+02:00', '2026-07-05', '19', '09090010');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-014000000002', '88888888-8888-8888-8888-014000000002', '2026-07-05', '2026-07-06T09:00:00.000+02:00', '09090010');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-015000000001', '88888888-8888-8888-8888-015000000001', '2026-04-16', '2026-04-16T09:00:00.000+02:00', '09090011');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-016000000001', '88888888-8888-8888-8888-016000000001', '2026-05-06', '2026-05-06T09:00:00.000+02:00', '09090012');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-017000000001', '88888888-8888-8888-8888-017000000001', '2026-05-02', '2026-05-02T09:00:00.000+02:00', '09090013');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-017000000002', '88888888-8888-8888-8888-017000000002', '2026-05-02', '2026-05-02T09:00:00.000+02:00', '09090014');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-018000000001', '88888888-8888-8888-8888-018000000001', '2026-09-01', '2026-09-01T09:00:00.000+02:00', '09090013');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-018000000002', '88888888-8888-8888-8888-018000000002', '2026-09-01', '2026-09-01T09:00:00.000+02:00', '09090014');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-019000000001', '88888888-8888-8888-8888-019000000001', '2026-03-16', '2026-03-16T09:00:00.000+02:00', '09090015');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-019000000002', '88888888-8888-8888-8888-019000000002', '2026-03-16', '2026-03-16T09:00:00.000+02:00', '09090016');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-019000000003', '88888888-8888-8888-8888-019000000003', '2026-03-16', '2026-03-16T09:00:00.000+02:00', '09090017');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-020000000001', '88888888-8888-8888-8888-020000000001', '2026-04-02', '2026-04-02T09:00:00.000+02:00', '09090018');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-021000000001', '88888888-8888-8888-8888-021000000001', '2026-02-11', '2026-02-11T09:00:00.000+02:00', '09090011');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-022000000001', '88888888-8888-8888-8888-022000000001', '2026-03-02', '2026-03-02T09:00:00.000+02:00', '09090011');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-023000000001', '88888888-8888-8888-8888-023000000001', '2026-05-02', '2026-05-02T09:00:00.000+02:00', '09090011');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-023000000002', '88888888-8888-8888-8888-023000000002', '2026-05-02', '2026-05-02T09:00:00.000+02:00', '09090012');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-024000000001', '88888888-8888-8888-8888-024000000001', '2026-06-01', '2026-06-01T09:00:00.000+02:00', '09090011');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-025000000001', '88888888-8888-8888-8888-025000000001', '2026-08-01', '2026-08-01T09:00:00.000+02:00', '09090011');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-026000000003', '88888888-8888-8888-8888-026000000003', '2026-06-15', '2026-06-15T09:00:00.000+02:00', '09090013');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-027000000002', '88888888-8888-8888-8888-027000000002', '2026-05-12', '2026-05-12T09:00:00.000+02:00', '09090006');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, sleuteldatum, agb_code)
  VALUES ('99999999-9999-9999-9999-028000000001', '88888888-8888-8888-8888-028000000001', '2026-08-05', '2026-08-05T09:00:00.000+02:00', '2026-08-03', '09090001');
INSERT INTO leveringperiode (leveringperiode_id, levering_id, ingangsdatum, vaststelling_moment, agb_code)
  VALUES ('99999999-9999-9999-9999-030000000001', '88888888-8888-8888-8888-030000000001', '2026-04-22', '2026-04-22T09:00:00.000+02:00', '09090002');
INSERT INTO behandelingperiode (behandelingperiode_id, leveringperiode_id, ingangsdatum, agb_code)
  VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-001000000001', '99999999-9999-9999-9999-001000000001', '2026-05-10', '09090001');
INSERT INTO behandelingperiode (behandelingperiode_id, leveringperiode_id, ingangsdatum, agb_code)
  VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-003000000001', '99999999-9999-9999-9999-003000000001', '2026-05-21', '09090002');
INSERT INTO behandelingperiode (behandelingperiode_id, leveringperiode_id, ingangsdatum, agb_code)
  VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-008000000001', '99999999-9999-9999-9999-008000000001', '2026-08-20', '09090005');
INSERT INTO behandelingperiode (behandelingperiode_id, leveringperiode_id, ingangsdatum, einddatum, agb_code)
  VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-014000000001', '99999999-9999-9999-9999-014000000001', '2026-06-12', '2026-07-05', '09090010');
INSERT INTO behandelingperiode (behandelingperiode_id, leveringperiode_id, ingangsdatum, agb_code)
  VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-028000000001', '99999999-9999-9999-9999-028000000001', '2026-08-05', '09090001');
INSERT INTO uitstelperiode (uitstelperiode_id, levering_id, ingangsdatum, vaststelling_moment, reden, leveringsstatus, leveringsstatus_classificatie, agb_code)
  VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-004000000001', '88888888-8888-8888-8888-004000000001', '2026-08-04', '2026-08-04T09:00:00.000+02:00', '18', '2', '13', '09090004');
INSERT INTO uitstelperiode (uitstelperiode_id, levering_id, ingangsdatum, vaststelling_moment, reden, leveringsstatus, leveringsstatus_classificatie, agb_code)
  VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-007000000001', '88888888-8888-8888-8888-007000000001', '2026-06-05', '2026-06-05T09:00:00.000+02:00', '18', '2', '13', '09090005');
INSERT INTO uitstelperiode (uitstelperiode_id, levering_id, ingangsdatum, vaststelling_moment, reden, leveringsstatus, leveringsstatus_classificatie, agb_code)
  VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-009000000001', '88888888-8888-8888-8888-009000000001', '2026-04-12', '2026-04-12T09:00:00.000+02:00', '18', '2', '13', '09090007');
INSERT INTO uitstelperiode (uitstelperiode_id, levering_id, ingangsdatum, vaststelling_moment, reden, leveringsstatus, leveringsstatus_classificatie, agb_code)
  VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-010000000001', '88888888-8888-8888-8888-010000000001', '2026-06-02', '2026-06-02T09:00:00.000+02:00', '18', '2', '13', '09090007');
INSERT INTO uitstelperiode (uitstelperiode_id, levering_id, ingangsdatum, vaststelling_moment, reden, leveringsstatus, leveringsstatus_classificatie, agb_code)
  VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-011000000001', '88888888-8888-8888-8888-011000000001', '2026-05-22', '2026-05-22T09:00:00.000+02:00', '18', '2', '13', '09090008');
INSERT INTO uitstelperiode (uitstelperiode_id, levering_id, ingangsdatum, vaststelling_moment, reden, leveringsstatus, leveringsstatus_classificatie, agb_code)
  VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-027000000001', '88888888-8888-8888-8888-027000000001', '2026-05-12', '2026-05-12T09:00:00.000+02:00', '18', '2', '13', '09090001');
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, agb_code)
  VALUES ('cccccccc-cccc-cccc-cccc-003000000001', '88888888-8888-8888-8888-003000000001', '2026-05-18', '810', '1', '4', '09090002');
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, agb_code)
  VALUES ('cccccccc-cccc-cccc-cccc-007000000001', '88888888-8888-8888-8888-007000000001', '2026-06-02', '804', '1', '4', '09090005');
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, agb_code)
  VALUES ('cccccccc-cccc-cccc-cccc-014000000001', '88888888-8888-8888-8888-014000000001', '2026-07-05', '755', '1', '5', '09090010');
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, doelmatig, toeslagreden, verantwoord, agb_code)
  VALUES ('cccccccc-cccc-cccc-cccc-016000000001', '88888888-8888-8888-8888-016000000001', '2026-05-05', '826', '1', '7', '2', '11', '1', '09090012');
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, doelmatig, toeslagreden, verantwoord, agb_code)
  VALUES ('cccccccc-cccc-cccc-cccc-019000000001', '88888888-8888-8888-8888-019000000001', '2026-03-15', '755', '1', '7', '2', '11', '1', '09090015');
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, doelmatig, toeslagreden, verantwoord, agb_code)
  VALUES ('cccccccc-cccc-cccc-cccc-020000000001', '88888888-8888-8888-8888-020000000001', '2026-04-01', '755', '1', '7', '2', '2', '1', '09090018');
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, doelmatig, toeslagreden, verantwoord, agb_code)
  VALUES ('cccccccc-cccc-cccc-cccc-022000000001', '88888888-8888-8888-8888-022000000001', '2026-03-01', '755', '1', '7', '2', '11', '1', '09090011');
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, doelmatig, verantwoord, agb_code)
  VALUES ('cccccccc-cccc-cccc-cccc-018000000001', '88888888-8888-8888-8888-018000000001', '2026-09-01', '783', '1', '7', '1', '1', '09090013');
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, agb_code)
  VALUES ('cccccccc-cccc-cccc-cccc-024000000001', '88888888-8888-8888-8888-024000000001', '2026-06-01', '755', '1', '5', '09090011');
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, agb_code)
  VALUES ('cccccccc-cccc-cccc-cccc-025000000001', '88888888-8888-8888-8888-025000000001', '2026-08-01', '755', '1', '5', '09090011');
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, doelmatig, verantwoord, agb_code)
  VALUES ('cccccccc-cccc-cccc-cccc-026000000001', '88888888-8888-8888-8888-026000000003', '2026-06-10', '808', '1', '7', '1', '1', '09090013');
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, agb_code)
  VALUES ('cccccccc-cccc-cccc-cccc-027000000001', '88888888-8888-8888-8888-027000000001', '2026-05-11', '826', '1', '4', '09090001');
INSERT INTO verzoek (verzoek_id, levering_id, verzoekdatum, product, toewijzing_soort, leveringsvorm, volume, eenheid, frequentie, doelmatig, verantwoord, agb_code)
  VALUES ('cccccccc-cccc-cccc-cccc-030000000001', '88888888-8888-8888-8888-030000000001', '2026-04-20', '755', '1', '8', '4.0', '14', 'P1W', '1', '1', '09090002');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, opname, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-003000000001', 'cccccccc-cccc-cccc-cccc-003000000001', '09090002', '2026-05-17', 7600, '1', '1', '09090002');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, opname, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-003000000002', 'cccccccc-cccc-cccc-cccc-003000000001', '09090003', '2026-05-17', 2400, '2', '2', '09090002');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, opname, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-007000000001', 'cccccccc-cccc-cccc-cccc-007000000001', '09090005', '2026-06-01', 7600, '1', '1', '09090005');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, opname, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-007000000002', 'cccccccc-cccc-cccc-cccc-007000000001', '09090006', '2026-06-01', 2400, '2', '2', '09090005');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-014000000001', 'cccccccc-cccc-cccc-cccc-014000000001', '09090010', '2026-07-05', 10000, '1', '09090010');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-016000000001', 'cccccccc-cccc-cccc-cccc-016000000001', '09090012', '2026-05-05', 12000, '1', '09090012');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-019000000001', 'cccccccc-cccc-cccc-cccc-019000000001', '09090015', '2026-03-15', 4000, '2', '09090015');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-019000000002', 'cccccccc-cccc-cccc-cccc-019000000001', '09090016', '2026-03-15', 7000, '1', '09090015');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-019000000003', 'cccccccc-cccc-cccc-cccc-019000000001', '09090017', '2026-03-15', 2000, '2', '09090015');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-020000000001', 'cccccccc-cccc-cccc-cccc-020000000001', '09090018', '2026-04-01', 17500, '1', '09090018');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-022000000001', 'cccccccc-cccc-cccc-cccc-022000000001', '09090011', '2026-03-01', 11000, '1', '09090011');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-018000000001', 'cccccccc-cccc-cccc-cccc-018000000001', '09090013', '2026-09-01', 6000, '1', '09090013');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-018000000002', 'cccccccc-cccc-cccc-cccc-018000000001', '09090014', '2026-09-01', 4000, '2', '09090013');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-024000000001', 'cccccccc-cccc-cccc-cccc-024000000001', '09090011', '2026-06-01', 10000, '1', '09090011');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-025000000001', 'cccccccc-cccc-cccc-cccc-025000000001', '09090011', '2026-08-01', 10000, '1', '09090011');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-026000000001', 'cccccccc-cccc-cccc-cccc-026000000001', '09090013', '2026-06-15', 6500, '1', '09090013');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, opname, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-027000000001', 'cccccccc-cccc-cccc-cccc-027000000001', '09090006', '2026-05-12', 2100, '2', '2', '09090001');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, opname, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-030000000001', 'cccccccc-cccc-cccc-cccc-030000000001', '09090002', '2026-04-22', 6000, '1', '2', '09090002');
INSERT INTO verzoekaanbieder (verzoekaanbieder_id, verzoek_id, aanbieder, toewijzing_ingangsdatum, toewijzing_percentage, opname, regiehouder, agb_code)
  VALUES ('dddddddd-dddd-dddd-dddd-030000000002', 'cccccccc-cccc-cccc-cccc-030000000001', '09090003', '2026-04-22', 4000, '2', '1', '09090002');
INSERT INTO afstel (afstel_id, levering_id, afsteldatum, vaststelling_moment, reden, agb_code)
  VALUES ('eeeeeeee-eeee-eeee-eeee-029000000001', '88888888-8888-8888-8888-029000000001', '2026-03-12', '2026-03-13T09:00:00.000+02:00', '12', '09090004');
INSERT INTO afstel (afstel_id, levering_id, afsteldatum, vaststelling_moment, reden, aanbieder_bestemming, agb_code)
  VALUES ('eeeeeeee-eeee-eeee-eeee-029000000002', '88888888-8888-8888-8888-029000000002', '2026-03-12', '2026-03-13T09:00:00.000+02:00', '21', '09090001', '09090008');
