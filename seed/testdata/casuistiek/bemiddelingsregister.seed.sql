-- ═══════════════════════════════════════════════════════════════════
-- Casuïstiek laden: Bemiddelingsregister (BR)
-- ───────────────────────────────────────────────────────────────────
-- GEGENEREERD — niet met de hand wijzigen. Bron: de casuïstiek-fixtures
-- van het developer-portaal (services/developer-portaal/src/fixtures).
-- Opnieuw maken: node scripts/genereer-casuistiek-seed.js
-- 18 cliënten, 30 bemiddelingen, 45 leveringen.
-- ═══════════════════════════════════════════════════════════════════

INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000001', '999922010', '5508');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000002', '999922011', '5508');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000003', '999922012', '5508');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000004', '999922013', '5508');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000005', '999922014', '5508');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000006', '999922015', '5508');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000007', '999922016', '5508');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000008', '999922017', '5508');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000009', '999922018', '5508');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000010', '999922019', '5508');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000011', '999922020', '5508');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000012', '999922050', '5504');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000013', '999922060', '5515');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000014', '999911020', '5501');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000015', '999922070', '5525');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000016', '999922021', '5508');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000017', '999922022', '5508');
INSERT INTO client (client_id, bsn, uzovi)
  VALUES ('11111111-0000-0000-0000-000000000018', '999922023', '5508');

-- casus 01A
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-001000000001', '11111111-0000-0000-0000-000000000001', '22222222-2222-2222-2222-001000000001', '5508', '2026-05-07');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-001000000001', '55555555-5555-5555-5555-001000000001', '4', '754', '2026-05-07', '09090001', '5508', '2026-05-07T09:00:00.000+02:00', 10000, '1', '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-001000000001', '55555555-5555-5555-5555-001000000001', '09090001', '2', '2026-05-07');
-- casus 01B
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-002000000001', '11111111-0000-0000-0000-000000000002', '22222222-2222-2222-2222-002000000001', '5508', '2026-08-06');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-002000000001', '55555555-5555-5555-5555-002000000001', '4', '999', '2026-08-06', '09090001', '5508', '2026-08-06T09:00:00.000+02:00', 10000, '1', '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-002000000001', '55555555-5555-5555-5555-002000000001', '09090001', '2', '2026-08-06');
-- casus 02
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-003000000001', '11111111-0000-0000-0000-000000000003', '22222222-2222-2222-2222-003000000001', '5508', '2026-05-17');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-003000000001', '55555555-5555-5555-5555-003000000001', '4', '810', '2026-05-17', '09090002', '5508', '2026-05-18T09:00:00.000+02:00', 7600, '1', '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-003000000002', '55555555-5555-5555-5555-003000000001', '4', '810', '2026-05-17', '09090003', '5508', '2026-05-18T09:00:00.000+02:00', 2400, '2', '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-003000000001', '55555555-5555-5555-5555-003000000001', '09090002', '2', '2026-05-17');
-- casus 03A
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-004000000001', '11111111-0000-0000-0000-000000000004', '22222222-2222-2222-2222-004000000001', '5508', '2026-07-30');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-004000000001', '55555555-5555-5555-5555-004000000001', '4', '826', '2026-08-03', '09090004', '5508', '2026-08-03T09:00:00.000+02:00', 10000, '1', '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-004000000002', '55555555-5555-5555-5555-004000000001', '7', '826', '2026-08-03', '2026-08-15', '09090004', '5508', '2026-08-03T09:00:00.000+02:00', 10000, '3');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-004000000001', '55555555-5555-5555-5555-004000000001', '09090004', '2', '2026-08-03');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-004000000002', '55555555-5555-5555-5555-004000000001', '09090004', '1', '2026-08-03');
-- casus 03B-1
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-005000000001', '11111111-0000-0000-0000-000000000004', '22222222-2222-2222-2222-004000000001', '5508', '2026-07-30');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, reden_intrekking, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-005000000001', '55555555-5555-5555-5555-005000000001', '7', '826', '2026-08-16', '2026-10-14', '09090004', '5508', '2026-10-14T09:00:00.000+02:00', 10000, '4', '3');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-005000000001', '55555555-5555-5555-5555-005000000001', '09090004', '2', '2026-08-03');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-005000000002', '55555555-5555-5555-5555-005000000001', '09090004', '1', '2026-08-03');
-- casus 03B-2
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-006000000001', '11111111-0000-0000-0000-000000000004', '22222222-2222-2222-2222-004000000001', '5508', '2026-07-30');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-006000000001', '55555555-5555-5555-5555-006000000001', '7', '826', '2026-10-15', '2026-11-15', '09090004', '5508', '2026-11-15T09:00:00.000+02:00', 10000, '3');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-006000000001', '55555555-5555-5555-5555-006000000001', '09090004', '2', '2026-08-03');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-006000000002', '55555555-5555-5555-5555-006000000001', '09090004', '1', '2026-08-03');
-- casus 04A
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-007000000001', '11111111-0000-0000-0000-000000000005', '22222222-2222-2222-2222-007000000001', '5508', '2026-06-01');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-007000000001', '55555555-5555-5555-5555-007000000001', '4', '804', '2026-06-01', '2026-08-14', '09090005', '5508', '2026-06-01T09:00:00.000+02:00', 7600, '1', '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-007000000002', '55555555-5555-5555-5555-007000000001', '4', '804', '2026-06-01', '2026-08-14', '09090006', '5508', '2026-06-01T09:00:00.000+02:00', 2400, '2', '3');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-007000000001', '55555555-5555-5555-5555-007000000001', '09090005', '2', '2026-06-01');
-- casus 04B
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-008000000001', '11111111-0000-0000-0000-000000000005', '22222222-2222-2222-2222-007000000001', '5508', '2026-06-01');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-008000000001', '55555555-5555-5555-5555-008000000001', '4', '804', '2026-08-15', '09090005', '5508', '2026-08-15T09:00:00.000+02:00', 7600, '1', '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-008000000002', '55555555-5555-5555-5555-008000000001', '4', '804', '2026-08-15', '09090006', '5508', '2026-08-15T09:00:00.000+02:00', 2400, '2', '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-008000000001', '55555555-5555-5555-5555-008000000001', '09090005', '2', '2026-08-15');
-- casus 5A
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-009000000001', '11111111-0000-0000-0000-000000000006', '22222222-2222-2222-2222-009000000001', '5508', '2026-04-10');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-009000000001', '55555555-5555-5555-5555-009000000001', '4', '808', '2026-04-10', '2026-05-31', '09090007', '5508', '2026-04-10T09:00:00.000+02:00', 10000, '1', '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-009000000002', '55555555-5555-5555-5555-009000000001', '7', '808', '2026-04-10', '09090007', '5508', '2026-04-10T09:00:00.000+02:00', 10000, '3');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-009000000001', '55555555-5555-5555-5555-009000000001', '09090007', '2', '2026-04-10');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-009000000002', '55555555-5555-5555-5555-009000000001', '09090007', '1', '2026-04-10');
-- casus 5B
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-010000000001', '11111111-0000-0000-0000-000000000006', '22222222-2222-2222-2222-009000000001', '5508', '2026-04-10');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-010000000001', '55555555-5555-5555-5555-010000000001', '4', '808', '2026-06-01', '09090007', '5508', '2026-06-01T09:00:00.000+02:00', 10000, '1', '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-010000000002', '55555555-5555-5555-5555-010000000001', '5', '808', '2026-04-10', '09090007', '5508', '2026-04-10T09:00:00.000+02:00', 10000, '3');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-010000000001', '55555555-5555-5555-5555-010000000001', '09090007', '2', '2026-04-10');
-- casus 6A
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-011000000001', '11111111-0000-0000-0000-000000000007', '22222222-2222-2222-2222-011000000001', '5508', '2026-05-20');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-011000000001', '55555555-5555-5555-5555-011000000001', '4', '755', '2026-05-20', '09090008', '5508', '2026-05-20T09:00:00.000+02:00', 10000, '1', '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-011000000002', '55555555-5555-5555-5555-011000000001', '4', '755', '2026-05-20', '2026-06-30', '09090009', '5508', '2026-05-20T09:00:00.000+02:00', 10000, '1', '3');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-011000000001', '55555555-5555-5555-5555-011000000001', '09090009', '2', '2026-05-20');
-- casus 6B-1
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-012000000001', '11111111-0000-0000-0000-000000000007', '22222222-2222-2222-2222-011000000001', '5508', '2026-05-20');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, reden_intrekking, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-012000000001', '55555555-5555-5555-5555-012000000001', '4', '755', '2026-07-01', '2026-07-10', '09090009', '5508', '2026-07-10T09:00:00.000+02:00', 10000, '1', '4', '3');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, einddatum)
  VALUES ('77777777-7777-7777-7777-012000000001', '55555555-5555-5555-5555-012000000001', '09090009', '2', '2026-05-20', '2026-07-10');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-012000000002', '55555555-5555-5555-5555-012000000001', '09090008', '2', '2026-07-10');
-- casus 6B-2
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-013000000001', '11111111-0000-0000-0000-000000000007', '22222222-2222-2222-2222-011000000001', '5508', '2026-05-20');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-013000000001', '55555555-5555-5555-5555-013000000001', '4', '755', '2026-07-11', '2026-07-20', '09090009', '5508', '2026-07-20T09:00:00.000+02:00', 10000, '1', '3');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, einddatum)
  VALUES ('77777777-7777-7777-7777-013000000001', '55555555-5555-5555-5555-013000000001', '09090009', '2', '2026-05-20', '2026-07-10');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-013000000002', '55555555-5555-5555-5555-013000000001', '09090008', '2', '2026-07-10');
-- casus 07
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-014000000001', '11111111-0000-0000-0000-000000000008', '22222222-2222-2222-2222-014000000001', '5508', '2026-06-09');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, reden_intrekking, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-014000000001', '55555555-5555-5555-5555-014000000001', '4', '828', '2026-06-09', '2026-07-05', '09090010', '5508', '2026-07-05T09:00:00.000+02:00', 10000, '1', '5', '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-014000000002', '55555555-5555-5555-5555-014000000001', '5', '755', '2026-07-05', '09090010', '5508', '2026-07-05T09:00:00.000+02:00', 10000, '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-014000000001', '55555555-5555-5555-5555-014000000001', '09090010', '2', '2026-06-09');
-- casus 08
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-015000000001', '11111111-0000-0000-0000-000000000009', '22222222-2222-2222-2222-015000000001', '5508', '2026-04-15');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-015000000001', '55555555-5555-5555-5555-015000000001', '7', '753', '2026-04-15', '09090011', '5508', '2026-04-15T09:00:00.000+02:00', 10000, '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-015000000001', '55555555-5555-5555-5555-015000000001', '09090011', '1', '2026-04-15');
-- casus 09
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-016000000001', '11111111-0000-0000-0000-000000000010', '22222222-2222-2222-2222-016000000001', '5508', '2026-05-05');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-016000000001', '55555555-5555-5555-5555-016000000001', '7', '826', '2026-05-05', '09090012', '5508', '2026-05-05T09:00:00.000+02:00', 12000, '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-016000000001', '55555555-5555-5555-5555-016000000001', '09090012', '1', '2026-05-05');
-- casus 10A
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, verantwoordelijkheid_einddatum)
  VALUES ('55555555-5555-5555-5555-017000000001', '11111111-0000-0000-0000-000000000011', '22222222-2222-2222-2222-017000000001', '5508', '2026-04-01', '2029-04-30');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-017000000001', '55555555-5555-5555-5555-017000000001', '7', '783', '2026-05-01', '2026-08-31', '09090013', '5508', '2026-05-01T09:00:00.000+02:00', 8000, '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-017000000002', '55555555-5555-5555-5555-017000000001', '7', '783', '2026-05-01', '2026-08-31', '09090014', '5508', '2026-05-01T09:00:00.000+02:00', 2000, '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-017000000001', '55555555-5555-5555-5555-017000000001', '09090013', '1', '2026-05-01');
-- casus 10B
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum, verantwoordelijkheid_einddatum)
  VALUES ('55555555-5555-5555-5555-018000000001', '11111111-0000-0000-0000-000000000011', '22222222-2222-2222-2222-017000000001', '5508', '2026-04-01', '2029-04-30');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-018000000001', '55555555-5555-5555-5555-018000000001', '7', '783', '2026-09-01', '09090013', '5508', '2026-09-01T09:00:00.000+02:00', 6000, '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-018000000002', '55555555-5555-5555-5555-018000000001', '7', '783', '2026-09-01', '09090014', '5508', '2026-09-01T09:00:00.000+02:00', 4000, '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-018000000001', '55555555-5555-5555-5555-018000000001', '09090013', '1', '2026-09-01');
-- casus 11
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-019000000001', '11111111-0000-0000-0000-000000000012', '22222222-2222-2222-2222-019000000001', '5504', '2026-03-15');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-019000000001', '55555555-5555-5555-5555-019000000001', '7', '755', '2026-03-15', '09090015', '5504', '2026-03-15T09:00:00.000+02:00', 4000, '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-019000000002', '55555555-5555-5555-5555-019000000001', '7', '755', '2026-03-15', '09090016', '5504', '2026-03-15T09:00:00.000+02:00', 7000, '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-019000000003', '55555555-5555-5555-5555-019000000001', '7', '755', '2026-03-15', '09090017', '5504', '2026-03-15T09:00:00.000+02:00', 2000, '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-019000000001', '55555555-5555-5555-5555-019000000001', '09090016', '1', '2026-03-15');
-- casus 12
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-020000000001', '11111111-0000-0000-0000-000000000013', '22222222-2222-2222-2222-021000000001', '5515', '2026-02-10');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-020000000001', '55555555-5555-5555-5555-020000000001', '7', '755', '2026-04-01', '09090018', '5515', '2026-04-01T09:00:00.000+02:00', 17500, '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-020000000001', '55555555-5555-5555-5555-020000000001', '09090018', '1', '2026-04-01');
-- casus 13A
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-021000000001', '11111111-0000-0000-0000-000000000014', '22222222-2222-2222-2222-021000000001', '5501', '2026-02-10');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-021000000001', '55555555-5555-5555-5555-021000000001', '7', '755', '2026-02-10', '2026-02-28', '09090011', '5501', '2026-02-10T09:00:00.000+02:00', 10000, '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-021000000001', '55555555-5555-5555-5555-021000000001', '09090011', '1', '2026-02-10');
-- casus 13B
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-022000000001', '11111111-0000-0000-0000-000000000014', '22222222-2222-2222-2222-021000000001', '5501', '2026-02-10');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-022000000001', '55555555-5555-5555-5555-022000000001', '7', '755', '2026-03-01', '2026-04-30', '09090011', '5501', '2026-03-01T09:00:00.000+02:00', 11000, '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-022000000001', '55555555-5555-5555-5555-022000000001', '09090011', '1', '2026-03-01');
-- casus 13C
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-023000000001', '11111111-0000-0000-0000-000000000014', '22222222-2222-2222-2222-021000000001', '5501', '2026-02-10');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-023000000001', '55555555-5555-5555-5555-023000000001', '7', '755', '2026-05-01', '09090011', '5501', '2026-05-01T09:00:00.000+02:00', 8000, '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-023000000002', '55555555-5555-5555-5555-023000000001', '7', '755', '2026-05-01', '09090012', '5501', '2026-05-01T09:00:00.000+02:00', 3000, '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-023000000001', '55555555-5555-5555-5555-023000000001', '09090011', '1', '2026-05-01');
-- casus 13D-1
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-024000000001', '11111111-0000-0000-0000-000000000014', '22222222-2222-2222-2222-021000000001', '5501', '2026-02-10');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-024000000001', '55555555-5555-5555-5555-024000000001', '5', '755', '2026-06-01', '2026-07-31', '09090011', '5501', '2026-06-01T09:00:00.000+02:00', 10000, '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-024000000001', '55555555-5555-5555-5555-024000000001', '09090011', '2', '2026-06-01');
-- casus 13D-2
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-025000000001', '11111111-0000-0000-0000-000000000014', '22222222-2222-2222-2222-021000000001', '5501', '2026-02-10');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-025000000001', '55555555-5555-5555-5555-025000000001', '5', '755', '2026-08-01', '09090011', '5501', '2026-08-01T09:00:00.000+02:00', 10000, '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-025000000001', '55555555-5555-5555-5555-025000000001', '09090011', '2', '2026-08-01');
-- casus 14
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-026000000001', '11111111-0000-0000-0000-000000000015', '22222222-2222-2222-2222-026000000001', '5525', '2026-06-01');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, reden_intrekking, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-026000000001', '55555555-5555-5555-5555-026000000001', '7', '808', '2026-06-01', '2026-06-14', '09090013', '5525', '2026-06-01T09:00:00.000+02:00', 10000, '5', '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, uitvoerend_zorgkantoor, vaststelling_moment, pgb_percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-026000000002', '55555555-5555-5555-5555-026000000001', '2', '808', '2026-06-15', '5525', '2026-06-15T09:00:00.000+02:00', 3500, '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-026000000003', '55555555-5555-5555-5555-026000000001', '7', '808', '2026-06-15', '09090013', '5525', '2026-06-15T09:00:00.000+02:00', 6500, '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-026000000001', '55555555-5555-5555-5555-026000000001', '09090013', '1', '2026-06-01');
-- casus 15A
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-027000000001', '11111111-0000-0000-0000-000000000016', '22222222-2222-2222-2222-027000000001', '5508', '2026-05-10');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-027000000001', '55555555-5555-5555-5555-027000000001', '4', '826', '2026-05-10', '2026-07-31', '09090001', '5508', '2026-05-10T09:00:00.000+02:00', 7900, '1', '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-027000000002', '55555555-5555-5555-5555-027000000001', '7', '826', '2026-05-10', '2026-06-30', '09090006', '5508', '2026-05-10T09:00:00.000+02:00', 2100, '3');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-027000000001', '55555555-5555-5555-5555-027000000001', '09090001', '2', '2026-05-10');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-027000000002', '55555555-5555-5555-5555-027000000001', '09090006', '1', '2026-05-10');
-- casus 15B
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-028000000001', '11111111-0000-0000-0000-000000000016', '22222222-2222-2222-2222-027000000001', '5508', '2026-05-10');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, toewijzing_einddatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, reden_intrekking, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-028000000001', '55555555-5555-5555-5555-028000000001', '7', '826', '2026-07-01', '2026-08-01', '09090006', '5508', '2026-08-01T09:00:00.000+02:00', 2100, '4', '3');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-028000000002', '55555555-5555-5555-5555-028000000001', '4', '826', '2026-08-01', '09090001', '5508', '2026-08-01T09:00:00.000+02:00', 10000, '1', '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-028000000001', '55555555-5555-5555-5555-028000000001', '09090001', '2', '2026-08-01');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum, einddatum)
  VALUES ('77777777-7777-7777-7777-028000000002', '55555555-5555-5555-5555-028000000001', '09090006', '1', '2026-05-10', '2026-08-01');
-- casus 16H
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-029000000001', '11111111-0000-0000-0000-000000000017', '22222222-2222-2222-2222-029000000001', '5508', '2026-03-01');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-029000000001', '55555555-5555-5555-5555-029000000001', '4', '754', '2026-03-05', '09090004', '5508', '2026-03-05T09:00:00.000+02:00', 10000, '1', '1');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-029000000002', '55555555-5555-5555-5555-029000000001', '4', '754', '2026-03-05', '09090008', '5508', '2026-03-05T09:00:00.000+02:00', 10000, '1', '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-029000000001', '55555555-5555-5555-5555-029000000001', '09090004', '2', '2026-03-05');
-- casus 17I
INSERT INTO bemiddeling (bemiddeling_id, client_id, wlz_indicatie_id, verantwoordelijk_zorgkantoor, verantwoordelijkheid_ingangsdatum)
  VALUES ('55555555-5555-5555-5555-030000000001', '11111111-0000-0000-0000-000000000018', '22222222-2222-2222-2222-030000000001', '5508', '2026-04-14');
INSERT INTO bemiddelingspecificatie (bemiddelingspecificatie_id, bemiddeling_id, leveringsvorm, zzp_code, toewijzing_ingangsdatum, instelling, uitvoerend_zorgkantoor, vaststelling_moment, percentage, opname, etmalen, soort_toewijzing)
  VALUES ('66666666-6666-6666-6666-030000000001', '55555555-5555-5555-5555-030000000001', '8', '755', '2026-04-20', '09090002', '5508', '2026-04-20T09:00:00.000+02:00', 10000, '1', '3', '1');
INSERT INTO regiehouder (regiehouder_id, bemiddeling_id, instelling, regierol, ingangsdatum)
  VALUES ('77777777-7777-7777-7777-030000000001', '55555555-5555-5555-5555-030000000001', '09090002', '2', '2026-04-20');
