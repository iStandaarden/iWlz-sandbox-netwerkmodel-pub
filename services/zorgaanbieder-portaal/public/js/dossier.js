// dossier.js — Cliëntdossier secties + formulieren (v4 — JSX-stijl layout)
//
// Overschrijft de stub laadDossierSectie() uit index.html
// Alle 8 secties + 5 formulieren met validatie + autofill
//
// Formulieren:
//   1. Leveringperiode  (LRB0021 sleuteldatum, LRB0023 aanbiederBestemming bij overplaatsing)
//   2. Behandelingperiode (LRB0027 binnen leveringperiode)
//   3. Uitstelperiode   (LRI0003 status/classificatie matrix)
//   4. Afstel           (LRB0041 aanbiederBestemming bij overdracht)
//   5. Verzoek          (LRB0051 regiehouder, LRI0005 regiehouder-veld)
//
// Geraadpleegde bronnen:
//   codelijsten.js (CL, cl(), clOmschr(), clOpties(), classificatiesVoorStatus(), classificatieVerplicht())
//   LR invulinstructies LRI0001–LRI0008
//   LR bedrijfsregels LRB0001–LRB0058
//   LR gegevensregels LRG0013, LRG0014
//   api.js endpoints
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════

function datum(d) { return d ? String(d).substring(0,10) : '—'; }
function datumTijd(d) { return d ? String(d).substring(0,16).replace('T',' ') : '—'; }
function badge(kleur, tekst) { return `<span class="badge badge-${kleur}">${tekst}</span>`; }
function syncBadge(s) {
  const m = { GESYNCHRONISEERD:['green','✓ Sync'], WACHT_OP_SYNC:['amber','⏳ Wacht'], SYNC_FOUT:['red','✕ Fout'], IN_BEHANDELING:['blue','⟳ Bezig'] };
  const [k,t] = m[s] || ['slate', s||'—'];
  return badge(k, t);
}

// Info pair helper (JSX InfoPair component equivalent)
function infoPair(label, value, mono) {
  const cls = mono ? 'ip-value mono' : 'ip-value';
  return `<div class="info-pair"><div class="ip-label">${label}</div><div class="${cls}">${value || '—'}</div></div>`;
}

function selectHtml(name, lijst, required, waarde) {
  let h = `<select name="${name}" id="frm-${name}"${required?' required':''}><option value="">— Selecteer —</option>`;
  clOpties(lijst).forEach(o => { h += `<option value="${o.value}"${o.value===waarde?' selected':''}>${o.label}</option>`; });
  h += '</select>';
  return h;
}

function fieldHtml(label, name, type, opts = {}) {
  const req = opts.required ? '<span class="req">*</span>' : '';
  const hint = opts.hint ? `<div class="hint">${opts.hint}</div>` : '';
  let input;
  if (type === 'select') {
    input = selectHtml(name, opts.lijst, opts.required, opts.value);
  } else if (type === 'readonly') {
    input = `<input name="${name}" id="frm-${name}" type="text" value="${opts.value||''}" readonly>`;
  } else {
    const val = opts.value ? ` value="${opts.value}"` : '';
    const extra = opts.max ? ` maxlength="${opts.max}"` : '';
    const ph = opts.placeholder ? ` placeholder="${opts.placeholder}"` : '';
    input = `<input name="${name}" id="frm-${name}" type="${type}"${val}${extra}${ph}${opts.required?' required':''}>`;
  }
  return `<div class="field"><label>${label} ${req}${hint}</label>${input}</div>`;
}

function foutBericht(tekst) {
  return `<div class="msg msg-err" id="frm-fout">${tekst}</div>`;
}

// ═══════════════════════════════════════════════════════════════════════════
// SECTIE RENDERERS (overschrijft stub uit index.html)
// ═══════════════════════════════════════════════════════════════════════════

// Override de stub functie
window.laadDossierSectie = function(sectie) {
  const el = document.getElementById('dossier-content');
  const d = state.dossierData;
  if (!d) { el.innerHTML = '<div class="msg msg-warn">Geen dossierdata geladen.</div>'; return; }

  switch(sectie) {
    case 'toewijzingen': return renderToewijzingen(el, d);
    case 'informatief': return renderInformatief(el, d);
    case 'contact': return renderContact(el, d);
    case 'regiehouders': return renderRegiehouders(el, d);
    case 'verzoeken-voor-mij': return renderVerzoekenVoorMij(el, d);
    case 'd-notificaties': return renderDossierNotificaties(el, d);
    // Indicatie is nu context-header (klikbaar → modal in index.html)
    // Levering, Andere, Verzoeken worden inline in toewijzing-kaarten (volgende stap)
    default: el.innerHTML = `<div class="msg msg-info">Sectie "${sectie}" onbekend.</div>`;
  }
};

// ── 1. Toewijzingen (eigen specs uit BR-cache) ──
function renderToewijzingen(el, d) {
  const activeBemId = state.activeBemiddelingId;
  const eigen = (d.specs || []).filter(s => s._eigen && (!activeBemId || s.bemiddeling_id === activeBemId));
  const isRegie = (d.regiehouders || []).some(r => r.instelling === state.agbCode && !r.einddatum &&
    (!activeBemId || r.bemiddeling_id === activeBemId));

  let h = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
    <div><h2 style="margin:0;font-size:17px;font-weight:700">Toewijzingen</h2>
    <p style="margin:2px 0 0;font-size:12px;color:var(--text-light)">BRA0001 · Bemiddelingspecificaties voor deze instelling</p></div>
    <button class="btn btn-outline" onclick="vernieuwDossier('${d.zaClient.za_client_id}')">↻ Vernieuwen</button></div>`;

  if (!eigen.length) { el.innerHTML = h + '<div class="empty"><div class="icon">📋</div><p>Geen toewijzingen in BR-cache. Vernieuw het dossier.</p></div>'; return; }

  // Sorteer: actieve specs (geen einddatum) bovenaan, dan op ingangsdatum desc
  const sorted = [...eigen].sort((a,b) => {
    const aActief = !a.toewijzing_einddatum ? 0 : 1;
    const bActief = !b.toewijzing_einddatum ? 0 : 1;
    if (aActief !== bActief) return aActief - bActief;
    return (b.toewijzing_ingangsdatum||'').localeCompare(a.toewijzing_ingangsdatum||'');
  });

  sorted.forEach((s, idx) => {
    const lev = (d.leveringen||[]).find(l => l.bemiddelingspecificatie_id === s.bemiddelingspecificatie_id);
    const lps = lev?._leveringperiodes || [];
    const ups = lev?._uitstelperiodes || [];
    const af = lev?._afstel || null;
    const verzoeken = lev?._verzoeken || [];
    const specIngetrokken = !!s.toewijzing_einddatum;

    // ── Status-badge berekening ──
    const activeLp = lps.find(lp => !lp.einddatum);
    const activeUp = ups.find(u => !u.einddatum);
    const laatsteLp = lps.sort((a,b) => (b.ingangsdatum||'').localeCompare(a.ingangsdatum||''))[0];
    let statusBadge, statusLabel;
    if (s.verwijderd)       { statusBadge = badge('slate','Verwijderd'); statusLabel = 'verwijderd'; }
    else if (specIngetrokken){ statusBadge = badge('slate','Ingetrokken'); statusLabel = `t/m ${datum(s.toewijzing_einddatum)}`; }
    else if (af)            { statusBadge = badge('red','Afgesteld'); statusLabel = cl('redenAfstelLevering', af.reden); }
    else if (activeLp)      { statusBadge = badge('green','Levert'); statusLabel = `sinds ${datum(activeLp.ingangsdatum)}`; }
    else if (activeUp)      { statusBadge = badge('amber','Wacht'); statusLabel = cl('leveringsstatus', activeUp.leveringsstatus); }
    else if (laatsteLp?.einddatum) { statusBadge = badge('slate','Beëindigd'); statusLabel = cl('redenBeeindigingLevering', laatsteLp.beeindiging_reden); }
    else if (!lev)          { statusBadge = badge('red','Actie vereist'); statusLabel = 'geen levering'; }
    else                    { statusBadge = badge('blue','Geregistreerd'); statusLabel = 'nog geen periodes'; }

    // ── LV icoon kleuren ──
    const lvKleuren = {'4':['#E1F5EE','#0F6E56'],'5':['#E1F5EE','#0F6E56'],'7':['#EEEDFE','#534AB7'],'8':['#E6F1FB','#185FA5']};
    const [bgIc,fgIc] = lvKleuren[s.leveringsvorm] || ['#F1EFE8','#5F5E5A'];
    const specIsAfgesloten = specIngetrokken || !!af || s.verwijderd;
    const cardOpacity = specIsAfgesloten ? 'opacity:.65' : '';

    h += `<div class="card" style="margin-bottom:12px;${cardOpacity}" id="spec-card-${idx}">`;

    // ── Card header (altijd zichtbaar, klikbaar om in/uit te klappen) ──
    h += `<div style="display:flex;align-items:center;gap:12px;cursor:pointer" onclick="toggleSpecCard(${idx})">
      <div style="width:36px;height:36px;border-radius:8px;background:${bgIc};color:${fgIc};display:flex;align-items:center;justify-content:center;font-weight:600;font-size:15px;flex-shrink:0">${s.leveringsvorm}</div>
      <div style="flex:1;min-width:0">
        <div style="font-weight:600;font-size:14px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          ${cl('leveringsvorm', s.leveringsvorm)} — ZZP ${cl('zzpCode', s.zzp_code)} ${statusBadge}
        </div>
        <div style="font-size:12px;color:var(--text-light);margin-top:2px">
          ${s.instelling} · ${cl('soortToewijzing', s.soort_toewijzing)} · Ingang ${datum(s.toewijzing_ingangsdatum)}${s.toewijzing_einddatum ? ' t/m '+datum(s.toewijzing_einddatum) : ''} · ${s.opname==='1'?'Met opname':'Zonder opname'}
        </div>
      </div>
      <div style="text-align:right;flex-shrink:0">
        <div style="font-size:12px;color:var(--text-light)">${statusLabel}</div>
        <span style="font-size:11px;color:var(--text-light)" id="spec-chevron-${idx}">▼</span>
      </div>
    </div>`;

    // ── Card body (uitklapbaar) ──
    h += `<div id="spec-body-${idx}" style="display:${idx===0?'block':'none'};margin-top:12px;padding-top:12px;border-top:1px solid var(--border-light)">`;

    // ── Spec detail klikbaar ──
    h += `<div style="margin-bottom:12px"><button class="btn btn-ghost" style="font-size:12px" onclick="openSpecDetailModal(${idx})">Alle specificatie-velden bekijken ›</button></div>`;

    // ── Tijdlijn ──
    if (!lev) {
      h += `<div style="padding:16px;background:var(--bg);border-radius:8px;text-align:center;margin-bottom:12px">
        <div style="font-size:13px;color:var(--text-mid)">Nog geen leveringsregistratie</div>
        <div style="font-size:12px;color:var(--text-light);margin-top:4px">LRB0001: registreer binnen 5 werkdagen na notificatie</div></div>`;
    } else {
      // Verzamel alle periodes chronologisch
      const timeline = [];
      lps.forEach(lp => timeline.push({ type:'lp', d: lp, sort: lp.ingangsdatum||'' }));
      ups.forEach(u => timeline.push({ type:'up', d: u, sort: u.ingangsdatum||'' }));
      if (af) timeline.push({ type:'af', d: af, sort: af.afsteldatum||'' });
      timeline.sort((a,b) => a.sort.localeCompare(b.sort));

      if (timeline.length) {
        h += '<div style="font-size:12px;font-weight:600;color:var(--text-mid);margin-bottom:6px">Leveringsstatus tijdlijn</div>';
        h += '<div style="position:relative;padding-left:24px;margin-bottom:12px">';
        h += '<div style="position:absolute;left:8px;top:4px;bottom:4px;width:1px;background:var(--border)"></div>';

        timeline.forEach(item => {
          if (item.type === 'lp') {
            const lp = item.d;
            const dotColor = lp.einddatum ? '#888780' : '#639922';
            h += `<div style="position:relative;padding:6px 0 8px;cursor:pointer" onclick="openLpDetailModal('${lp.za_leveringperiode_id||''}')">
              <div style="position:absolute;left:-20px;top:10px;width:10px;height:10px;border-radius:50%;background:${lp.einddatum?'#EAF3DE':'#C0DD97'};border:2px solid ${dotColor}"></div>
              <div style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500">
                ${badge('green','Leveringperiode')}
                ${datum(lp.ingangsdatum)}${lp.einddatum ? ' t/m '+datum(lp.einddatum) : ' — doorlopend'}
              </div>
              <div style="font-size:12px;color:var(--text-mid);margin-top:3px">
                Vaststelling ${datumTijd(lp.vaststelling_moment)}${lp.sleuteldatum ? ' · Sleuteldatum '+datum(lp.sleuteldatum) : ''}${lp.beeindiging_reden ? ' · Reden: '+cl('redenBeeindigingLevering',lp.beeindiging_reden) : ''}${lp.aanbieder_bestemming ? ' · Bestemming: '+agbNaam(lp.aanbieder_bestemming) : ''}
              </div>`;
            // Behandelingperiodes genest (LRB0027)
            if (lp._behandelingperiodes?.length) {
              h += '<div style="margin-left:16px;padding:4px 0 0;border-left:2px solid #85B7EB;padding-left:10px;margin-top:4px">';
              lp._behandelingperiodes.forEach(bp => {
                h += `<div style="display:flex;align-items:center;gap:8px;font-size:12px;padding:2px 0">
                  ${badge('blue','Behandeling')} ${datum(bp.ingangsdatum)}${bp.einddatum ? ' t/m '+datum(bp.einddatum) : ' — doorlopend'}
                </div>`;
              });
              h += '</div>';
            }
            h += '</div>';
          } else if (item.type === 'up') {
            const u = item.d;
            const dotColor = u.einddatum ? '#888780' : '#BA7517';
            h += `<div style="position:relative;padding:6px 0 8px;cursor:pointer" onclick="openUpDetailModal('${u.za_uitstelperiode_id||''}')">
              <div style="position:absolute;left:-20px;top:10px;width:10px;height:10px;border-radius:50%;background:${u.einddatum?'#FAEEDA':'#FAC775'};border:2px solid ${dotColor}"></div>
              <div style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500">
                ${badge('amber','Uitstelperiode')}
                ${datum(u.ingangsdatum)}${u.einddatum ? ' t/m '+datum(u.einddatum) : ' — doorlopend'}
              </div>
              <div style="font-size:12px;color:var(--text-mid);margin-top:3px">
                Reden: ${cl('redenUitstelLevering',u.reden)} · Status: ${cl('leveringsstatus',u.leveringsstatus)}${u.leveringsstatus_classificatie ? ' · '+cl('leveringsstatusClassificatie',u.leveringsstatus_classificatie) : ''} · Vaststelling ${datumTijd(u.vaststelling_moment)}
              </div>
            </div>`;
          } else if (item.type === 'af') {
            const a = item.d;
            h += `<div style="position:relative;padding:6px 0 8px;cursor:pointer" onclick="openAfDetailModal()">
              <div style="position:absolute;left:-20px;top:10px;width:10px;height:10px;border-radius:4px;background:#F09595;border:2px solid #E24B4A"></div>
              <div style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500">
                ${badge('red','Afstel')} ${datum(a.afsteldatum)}
              </div>
              <div style="font-size:12px;color:var(--text-mid);margin-top:3px">
                Reden: ${cl('redenAfstelLevering',a.reden)} · Vaststelling ${datumTijd(a.vaststelling_moment)}${a.aanbieder_bestemming ? ' · Bestemming: '+agbNaam(a.aanbieder_bestemming)+' ('+a.aanbieder_bestemming+')' : ''}
              </div>
            </div>`;
          }
        });
        h += '</div>';
      }
    }

    // ── Verzoeken inline (LRB0051) ──
    if (verzoeken.length) {
      h += '<div style="font-size:12px;font-weight:600;color:var(--text-mid);margin:8px 0 6px;padding-top:8px;border-top:1px solid var(--border-light)">Verzoeken (eigen)</div>';
      verzoeken.forEach((v, vi) => {
        h += `<div style="padding:8px 12px;background:var(--bg);border-radius:6px;margin-bottom:6px;cursor:pointer" onclick="openVerzoekDetailModal(${idx},${vi})">
          <div style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:500">
            <span style="color:var(--text-light)">Verzoek ${vi+1}</span>
            ${datum(v.verzoekdatum)} · ${cl('leveringsvorm',v.leveringsvorm)} · ${cl('zzpCode',v.product)}
            ${syncBadge(v.sync_status)}
          </div>
          <div style="font-size:11px;color:var(--text-light);margin-top:2px">
            ${(v._verzoekaanbieders||[]).length} aanbieder(s) · Klik voor detail ›
          </div>
        </div>`;
      });
    }

    // ── Context-afhankelijke actieknoppen (LRB0005 sequencing) ──
    if (!specIsAfgesloten) {
      h += '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;padding-top:8px;border-top:1px solid var(--border-light)">';

      const heeftAfstel = !!af;
      const lpActief = !!activeLp;
      const upActief = !!activeUp;
      const laatsteReden = laatsteLp?.beeindiging_reden;
      const isVerblijfMetOpname = s.leveringsvorm === '4' && s.opname === '1';
      const isReguliereSpec = s.soort_toewijzing === '1';
      const specArg = `'${s.bemiddelingspecificatie_id}'`;

      if (!heeftAfstel) {
        // ── Bepaal laatst beëindigde periode (LP of UP) ──
        // LRB0005/LRG0002: sequencing bepaalt welke volgende actie mag
        const beeindigdeLps = lps.filter(p => p.einddatum);
        const beeindigdeUps = ups.filter(p => p.einddatum);
        const laatsteBeeindigdeLp = beeindigdeLps.sort((a,b) => (b.einddatum||'').localeCompare(a.einddatum||''))[0];
        const laatsteBeeindigdeUp = beeindigdeUps.sort((a,b) => (b.einddatum||'').localeCompare(a.einddatum||''))[0];
        // Welke periode is het meest recent beëindigd?
        const lpEind = laatsteBeeindigdeLp?.einddatum || '';
        const upEind = laatsteBeeindigdeUp?.einddatum || '';
        const laatstBeeindigdType = (lpEind >= upEind && lpEind) ? 'lp' : (upEind ? 'up' : null);

        if (!lev || (!lpActief && !upActief && !laatstBeeindigdType)) {
          // Startpunt: geen levering of helemaal geen periodes
          // LRB0005: "Een Levering kan beginnen met een Leveringperiode, een Uitstelperiode of een Afstel"
          h += `<button class="btn btn-sm" style="background:var(--primary);color:#fff;border:none" onclick="openFormulier('leveringperiode',${specArg})">+ Leveringperiode</button>`;
          h += `<button class="btn btn-sm btn-outline" onclick="openFormulier('uitstelperiode',${specArg})">+ Uitstelperiode</button>`;
          if (isReguliereSpec) h += `<button class="btn btn-sm btn-outline" onclick="openFormulier('afstel',${specArg})">+ Afstel</button>`;
        } else if (lpActief) {
          // Actieve LP → beëindigen + behandelingperiode
          h += `<button class="btn btn-sm" style="background:var(--warning-dark,#b45309);color:#fff;border:none" onclick="openFormulier('beeindigLp',${specArg})">⏹ LP beëindigen</button>`;
          // LRG0021: Behandelingperiode alleen bij leveringsvorm '4' (Verblijf) + opname '1' (Ja)
          if (isVerblijfMetOpname) {
            h += `<button class="btn btn-sm btn-outline" onclick="openFormulier('behandelingperiode',${specArg})">+ Behandelingperiode</button>`;
          }
        } else if (upActief) {
          // Actieve UP → beëindigen
          h += `<button class="btn btn-sm" style="background:var(--warning-dark,#b45309);color:#fff;border:none" onclick="openFormulier('beeindigUp',${specArg})">⏹ UP beëindigen</button>`;
        } else if (laatstBeeindigdType === 'lp') {
          // LRB0005: "op een Leveringperiode kan uitsluitend een Uitstelperiode volgen"
          // LRG0011: UP mag alleen na LP als beëindigingReden = '20' (tijdelijk)
          if (laatsteBeeindigdeLp?.beeindiging_reden === '20') {
            h += `<button class="btn btn-sm" style="background:var(--primary);color:#fff;border:none" onclick="openFormulier('uitstelperiode',${specArg})">+ Uitstelperiode</button>`;
            h += `<div style="font-size:11px;color:var(--warning-dark,#b45309);margin-top:4px;width:100%">⚠ LRG0011: Uitstelperiode verplicht na tijdelijke beëindiging (reden 20)</div>`;
          }
          // Bij reden ≠ 20: levering is definitief beëindigd per LRB0005, geen vervolg-periodes
        } else if (laatstBeeindigdType === 'up') {
          // LRB0005: "op een Uitstelperiode kan een Uitstelperiode, een Leveringperiode of een Afstel volgen"
          h += `<button class="btn btn-sm" style="background:var(--primary);color:#fff;border:none" onclick="openFormulier('leveringperiode',${specArg})">+ Leveringperiode</button>`;
          h += `<button class="btn btn-sm btn-outline" onclick="openFormulier('uitstelperiode',${specArg})">+ Uitstelperiode</button>`;
          if (isReguliereSpec) h += `<button class="btn btn-sm btn-outline" onclick="openFormulier('afstel',${specArg})">+ Afstel</button>`;
        }
      }

      // Verzoek-knop: als regiehouder, ook als er nog geen levering bestaat (auto-create)
      if (isRegie && !heeftAfstel) {
        h += `<button class="btn btn-sm btn-outline" onclick="openFormulier('verzoek',${specArg})">+ Verzoek</button>`;
      }

      h += '</div>';
    }

    h += '</div>'; // spec-body
    h += '</div>'; // card
  });

  el.innerHTML = h;
}

// ── Kaart toggle ──
window.toggleSpecCard = function(idx) {
  const body = document.getElementById('spec-body-' + idx);
  const chev = document.getElementById('spec-chevron-' + idx);
  if (!body) return;
  const open = body.style.display !== 'none';
  body.style.display = open ? 'none' : 'block';
  if (chev) chev.textContent = open ? '▼' : '▲';
};

// ── Spec detail modal (alle velden behalve UUID) ──
window.openSpecDetailModal = function(idx) {
  const d = state.dossierData;
  const activeBemId = state.activeBemiddelingId;
  const eigen = (d.specs||[]).filter(s => s._eigen && (!activeBemId || s.bemiddeling_id === activeBemId));
  const s = eigen[idx];
  if (!s) return;
  const ip = (l,v,m) => `<div class="info-pair"><div class="ip-label">${l}</div><div class="${m?'ip-value mono':'ip-value'}">${v||'—'}</div></div>`;
  let h = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">';
  h += ip('Leveringsvorm', cl('leveringsvorm', s.leveringsvorm));
  h += ip('ZZP-code', cl('zzpCode', s.zzp_code));
  h += ip('Instelling', s.instelling + (typeof agbNaam==='function' ? ' ('+agbNaam(s.instelling)+')' : ''));
  h += ip('Uitvoerend zorgkantoor', s.uitvoerend_zorgkantoor + (typeof zkNaam==='function' ? ' ('+zkNaam(s.uitvoerend_zorgkantoor)+')' : ''));
  h += ip('Toewijzing ingangsdatum', datum(s.toewijzing_ingangsdatum));
  h += ip('Toewijzing einddatum', datum(s.toewijzing_einddatum));
  h += ip('Vaststelling moment', datumTijd(s.vaststelling_moment));
  h += ip('Percentage', s.percentage ? s.percentage + '%' : '—');
  h += ip('Opname', s.opname ? cl('jaNee', s.opname) : '—');
  h += ip('Reden intrekking', s.reden_intrekking ? cl('redenIntrekking', s.reden_intrekking) : '—');
  h += ip('Etmalen', s.etmalen || '—');
  h += ip('Instelling bestemming', s.instelling_bestemming || '—');
  h += ip('Soort toewijzing', cl('soortToewijzing', s.soort_toewijzing));
  h += ip('Bemiddeling ID', (s.bemiddeling_id||'').substring(0,12)+'…', true);
  h += '</div>';
  if (s.opgehaald_op) h += `<p style="font-size:11px;color:var(--text-light);margin-top:12px;text-align:right">Opgehaald: ${datumTijd(s.opgehaald_op)}</p>`;
  openModal('Bemiddelingspecificatie — detail', h, true);
};

// ── Leveringperiode detail modal ──
window.openLpDetailModal = function(lpId) {
  const d = state.dossierData;
  const lp = d.leveringen?.flatMap(l => l._leveringperiodes||[]).find(p => p.za_leveringperiode_id === lpId);
  if (!lp) return;
  const ip = (l,v,m) => `<div class="info-pair"><div class="ip-label">${l}</div><div class="${m?'ip-value mono':'ip-value'}">${v||'—'}</div></div>`;
  let h = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">';
  h += ip('Ingangsdatum', datum(lp.ingangsdatum));
  h += ip('Einddatum', datum(lp.einddatum));
  h += ip('Vaststelling moment', datumTijd(lp.vaststelling_moment));
  h += ip('Sleuteldatum', datum(lp.sleuteldatum));
  h += ip('Beëindigingsreden', lp.beeindiging_reden ? cl('redenBeeindigingLevering', lp.beeindiging_reden) : '—');
  h += ip('Aanbieder bestemming', lp.aanbieder_bestemming ? agbNaam(lp.aanbieder_bestemming)+' ('+lp.aanbieder_bestemming+')' : '—');
  h += ip('Sync status', lp.sync_status || '—');
  h += '</div>';
  if (lp._behandelingperiodes?.length) {
    h += '<h4 style="font-size:13px;font-weight:600;margin:12px 0 8px;border-top:1px solid var(--border);padding-top:12px">Behandelingperiodes (LRB0027)</h4>';
    lp._behandelingperiodes.forEach(bp => {
      h += `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:8px">
        ${ip('Ingangsdatum', datum(bp.ingangsdatum))}${ip('Einddatum', datum(bp.einddatum))}${ip('Sync', bp.sync_status||'—')}</div>`;
    });
  }
  openModal('Leveringperiode — detail', h, true);
};

// ── Uitstelperiode detail modal ──
window.openUpDetailModal = function(upId) {
  const d = state.dossierData;
  const u = d.leveringen?.flatMap(l => l._uitstelperiodes||[]).find(p => p.za_uitstelperiode_id === upId);
  if (!u) return;
  const ip = (l,v,m) => `<div class="info-pair"><div class="ip-label">${l}</div><div class="${m?'ip-value mono':'ip-value'}">${v||'—'}</div></div>`;
  let h = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">';
  h += ip('Ingangsdatum', datum(u.ingangsdatum));
  h += ip('Einddatum', datum(u.einddatum));
  h += ip('Vaststelling moment', datumTijd(u.vaststelling_moment));
  h += ip('Reden', cl('redenUitstelLevering', u.reden));
  h += ip('Leveringsstatus', cl('leveringsstatus', u.leveringsstatus));
  h += ip('Classificatie', u.leveringsstatus_classificatie ? cl('leveringsstatusClassificatie', u.leveringsstatus_classificatie) : '—');
  h += ip('Sync status', u.sync_status || '—');
  h += '</div>';
  openModal('Uitstelperiode — detail', h, true);
};

// ── Afstel detail modal ──
window.openAfDetailModal = function() {
  const d = state.dossierData;
  const af = d.leveringen?.map(l => l._afstel).find(Boolean);
  if (!af) return;
  const ip = (l,v,m) => `<div class="info-pair"><div class="ip-label">${l}</div><div class="${m?'ip-value mono':'ip-value'}">${v||'—'}</div></div>`;
  let h = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">';
  h += ip('Afsteldatum', datum(af.afsteldatum));
  h += ip('Vaststelling moment', datumTijd(af.vaststelling_moment));
  h += ip('Reden', cl('redenAfstelLevering', af.reden));
  h += ip('Aanbieder bestemming', af.aanbieder_bestemming ? agbNaam(af.aanbieder_bestemming)+' ('+af.aanbieder_bestemming+')' : '—');
  h += ip('Sync status', af.sync_status || '—');
  h += '</div>';
  openModal('Afstel — detail', h, true);
};

// ── Verzoek detail modal ──
window.openVerzoekDetailModal = function(specIdx, verzoekIdx) {
  const d = state.dossierData;
  const activeBemId = state.activeBemiddelingId;
  const eigen = (d.specs||[]).filter(s => s._eigen && (!activeBemId || s.bemiddeling_id === activeBemId));
  const s = eigen[specIdx];
  if (!s) return;
  const lev = (d.leveringen||[]).find(l => l.bemiddelingspecificatie_id === s.bemiddelingspecificatie_id);
  const v = lev?._verzoeken?.[verzoekIdx];
  if (!v) return;
  const ip = (l,val,m) => `<div class="info-pair"><div class="ip-label">${l}</div><div class="${m?'ip-value mono':'ip-value'}">${val||'—'}</div></div>`;
  let h = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">';
  h += ip('Verzoekdatum', datum(v.verzoekdatum));
  h += ip('Product', cl('zzpCode', v.product));
  h += ip('Soort toewijzing', cl('soortToewijzing', v.toewijzing_soort));
  h += ip('Leveringsvorm', cl('leveringsvorm', v.leveringsvorm));
  h += ip('Volume', v.volume || '—');
  h += ip('Eenheid', v.eenheid ? cl('eenheid', v.eenheid) : '—');
  h += ip('Frequentie', v.frequentie || '—');
  h += ip('Doelmatig', v.doelmatig ? cl('jaNee', v.doelmatig) : '—');
  h += ip('Toeslagreden', v.toeslagreden || '—');
  h += ip('Verantwoord', v.verantwoord ? cl('jaNee', v.verantwoord) : '—');
  h += ip('Sync', v.sync_status || '—');
  h += '</div>';
  // VerzoekAanbieders
  if (v._verzoekaanbieders?.length) {
    h += '<h4 style="font-size:13px;font-weight:600;margin:12px 0 8px;border-top:1px solid var(--border);padding-top:12px">Verzoekaanbieders (LRB0058)</h4>';
    h += '<table style="width:100%;font-size:12px;border-collapse:collapse"><thead><tr style="text-align:left;border-bottom:1px solid var(--border)"><th style="padding:4px 8px">Aanbieder</th><th style="padding:4px 8px">Ingang</th><th style="padding:4px 8px">Einde</th><th style="padding:4px 8px">%</th><th style="padding:4px 8px">Opname</th><th style="padding:4px 8px">Regiehouder</th></tr></thead><tbody>';
    v._verzoekaanbieders.forEach(va => {
      const isEigen = va.aanbieder === state.agbCode;
      h += `<tr style="border-bottom:1px solid var(--border-light);${isEigen?'font-weight:500':''}">
        <td style="padding:4px 8px">${agbNaam(va.aanbieder)} <span style="font-family:var(--mono);font-size:11px">(${va.aanbieder})</span>${isEigen?' '+badge('blue','Mijn instelling'):''}</td>
        <td style="padding:4px 8px">${datum(va.toewijzing_ingangsdatum)}</td>
        <td style="padding:4px 8px">${datum(va.toewijzing_einddatum)}</td>
        <td style="padding:4px 8px">${va.toewijzing_percentage||'—'}%</td>
        <td style="padding:4px 8px">${va.opname ? cl('jaNee',va.opname) : '—'}</td>
        <td style="padding:4px 8px">${cl('jaNee',va.regiehouder)}</td></tr>`;
    });
    h += '</tbody></table>';
  }
  h += '<p style="font-size:11px;color:var(--text-light);margin-top:12px">LRB0056: Verzoeken mogen niet gewijzigd worden. Bij correctie een nieuw verzoek aanmaken.</p>';
  openModal('Verzoek — detail', h, true);
};

// ── 2. Informatief (specs van andere ZA's) ──
function renderInformatief(el, d) {
  const activeBemId = state.activeBemiddelingId;
  const inf = (d.specs || []).filter(s => !s._eigen && (!activeBemId || s.bemiddeling_id === activeBemId));
  let h = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
    <div><h2 style="margin:0;font-size:17px;font-weight:700">Informatieve toewijzingen</h2>
    <p style="margin:2px 0 0;font-size:12px;color:var(--text-light)">LRA0005 · Leveringsstatus van andere aanbieders bij dezelfde bemiddeling</p></div>
    <button class="btn btn-outline" onclick="vernieuwDossier('${d.zaClient.za_client_id}')">↻ Vernieuwen</button></div>`;

  if (!inf.length) { el.innerHTML = h + '<div class="empty"><div class="icon">👥</div><p>Geen informatieve toewijzingen van andere aanbieders.</p></div>'; return; }

  inf.forEach((s, idx) => {
    const specIngetrokken = !!s.toewijzing_einddatum;
    const cardOpacity = specIngetrokken ? 'opacity:.55' : '';

    h += `<div class="card" style="margin-bottom:12px;${cardOpacity};position:relative" id="inf-card-${idx}">`;

    // Alleen lezen label
    h += `<div style="position:absolute;top:8px;right:10px;font-size:10px;padding:2px 8px;border-radius:4px;background:var(--bg);color:var(--text-light);border:0.5px solid var(--border)">Alleen lezen · LRA0005</div>`;

    // Header
    h += `<div style="display:flex;align-items:center;gap:12px;cursor:pointer" onclick="toggleInfCard(${idx})">
      <div style="width:36px;height:36px;border-radius:8px;background:#F1EFE8;color:#5F5E5A;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:15px;flex-shrink:0">${s.leveringsvorm}</div>
      <div style="flex:1;min-width:0">
        <div style="font-weight:600;font-size:14px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          ${cl('leveringsvorm', s.leveringsvorm)} — ZZP ${cl('zzpCode', s.zzp_code)} ${badge('purple','Andere aanbieder')}
        </div>
        <div style="font-size:12px;color:var(--text-light);margin-top:2px">
          ${typeof agbNaam==='function' ? agbNaam(s.instelling) : s.instelling} · ${s.instelling} · ${cl('soortToewijzing', s.soort_toewijzing)} · Ingang ${datum(s.toewijzing_ingangsdatum)}${s.toewijzing_einddatum ? ' t/m '+datum(s.toewijzing_einddatum) : ''}
        </div>
      </div>
      <span style="font-size:11px;color:var(--text-light)" id="inf-chevron-${idx}">▼</span>
    </div>`;

    // Body (uitklapbaar)
    h += `<div id="inf-body-${idx}" style="display:none;margin-top:12px;padding-top:12px;border-top:1px solid var(--border-light)">`;

    // Spec detail klikbaar
    h += `<div style="margin-bottom:12px"><button class="btn btn-ghost" style="font-size:12px" onclick="openInfSpecDetailModal(${idx})">Alle specificatie-velden bekijken ›</button></div>`;

    // Leveringsstatus: cache-first, PEP-refresh op verzoek
    const cached = (d.informatieveLeveringen || []).find(il => il.bemiddelingspecificatieID === s.bemiddelingspecificatie_id);
    if (cached) {
      // Cache beschikbaar → toon tijdlijn + vernieuwen-knop
      h += `<div id="inf-lr-${idx}">`;
      h += renderInformatieveTijdlijn(cached, 'lr_cache', cached._opgehaaldOp);
      h += `<div style="margin-top:8px;display:flex;gap:8px;align-items:center">
        <button class="btn btn-sm btn-outline" onclick="haalInformatieveLeveringsstatus(${idx},'${s.bemiddelingspecificatie_id}','${s.instelling}')">↻ Vernieuwen via PEP</button>
        <span style="font-size:11px;color:var(--text-light)">Cache: ${datumTijd(cached._opgehaaldOp)}</span>
      </div>`;
      h += '</div>';
    } else {
      // Geen cache → ophalen via PEP knop
      h += `<div id="inf-lr-${idx}" style="padding:16px;background:var(--bg);border-radius:8px;text-align:center">
        <div style="font-size:13px;color:var(--text-mid);margin-bottom:8px">Leveringsstatus ophalen via Leveringsregister (PEP)</div>
        <button class="btn btn-sm btn-outline" onclick="haalInformatieveLeveringsstatus(${idx},'${s.bemiddelingspecificatie_id}','${s.instelling}')">
          Ophalen via PEP → LR
        </button>
      </div>`;
    }

    h += '</div>'; // inf-body
    h += '</div>'; // card
  });

  el.innerHTML = h;
}

// ── Informatief kaart toggle ──
window.toggleInfCard = function(idx) {
  const body = document.getElementById('inf-body-' + idx);
  const chev = document.getElementById('inf-chevron-' + idx);
  if (!body) return;
  const open = body.style.display !== 'none';
  body.style.display = open ? 'none' : 'block';
  if (chev) chev.textContent = open ? '▼' : '▲';
};

// ── Informatieve spec detail modal ──
window.openInfSpecDetailModal = function(idx) {
  const d = state.dossierData;
  const activeBemId = state.activeBemiddelingId;
  const inf = (d.specs||[]).filter(s => !s._eigen && (!activeBemId || s.bemiddeling_id === activeBemId));
  const s = inf[idx];
  if (!s) return;
  const ip = (l,v,m) => `<div class="info-pair"><div class="ip-label">${l}</div><div class="${m?'ip-value mono':'ip-value'}">${v||'—'}</div></div>`;
  let h = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">';
  h += ip('Leveringsvorm', cl('leveringsvorm', s.leveringsvorm));
  h += ip('ZZP-code', cl('zzpCode', s.zzp_code));
  h += ip('Instelling', (typeof agbNaam==='function'?agbNaam(s.instelling)+' ':'') + s.instelling);
  h += ip('Uitvoerend zorgkantoor', s.uitvoerend_zorgkantoor || '—');
  h += ip('Toewijzing ingangsdatum', datum(s.toewijzing_ingangsdatum));
  h += ip('Toewijzing einddatum', datum(s.toewijzing_einddatum));
  h += ip('Vaststelling moment', datumTijd(s.vaststelling_moment));
  h += ip('Percentage', s.percentage ? s.percentage + '%' : '—');
  h += ip('Opname', s.opname ? cl('jaNee', s.opname) : '—');
  h += ip('Soort toewijzing', cl('soortToewijzing', s.soort_toewijzing));
  h += '</div>';
  h += '<p style="font-size:11px;color:var(--text-light);margin-top:12px">Bron: Bemiddelingsregister (BR-cache) · Informatieve spec van andere aanbieder · Geen Verzoek-data zichtbaar (LRA0005)</p>';
  openModal('Informatieve specificatie — detail', h, true);
};

// ── Herbruikbare tijdlijn renderer voor informatieve leveringsstatus ──
function renderInformatieveTijdlijn(lev, bron, opgehaaldOp) {
  const lps = lev.leveringperiodes || [];
  const ups = lev.uitstelperiodes || [];
  const af = lev.afstel || null;

  const timeline = [];
  lps.forEach(lp => timeline.push({ type:'lp', d: lp, sort: lp.ingangsdatum||'' }));
  ups.forEach(u => timeline.push({ type:'up', d: u, sort: u.ingangsdatum||'' }));
  if (af) timeline.push({ type:'af', d: af, sort: af.afsteldatum||'' });
  timeline.sort((a,b) => a.sort.localeCompare(b.sort));

  const bronLabel = bron === 'lr_cache' ? 'lr_cache' : 'LR via PEP';
  let h = `<div style="font-size:12px;font-weight:600;color:var(--text-mid);margin-bottom:6px">Leveringsstatus (bron: ${bronLabel})</div>`;

  if (!timeline.length) {
    h += '<div style="padding:8px;font-size:12px;color:var(--text-light)">Geen leveringsregistratie bij deze aanbieder.</div>';
  } else {
    h += '<div style="position:relative;padding-left:24px">';
    h += '<div style="position:absolute;left:8px;top:4px;bottom:4px;width:1px;background:var(--border)"></div>';

    timeline.forEach(item => {
      if (item.type === 'lp') {
        const lp = item.d;
        const dotColor = lp.einddatum ? '#888780' : '#639922';
        h += `<div style="position:relative;padding:6px 0 8px">
          <div style="position:absolute;left:-20px;top:10px;width:10px;height:10px;border-radius:50%;background:${lp.einddatum?'#EAF3DE':'#C0DD97'};border:2px solid ${dotColor}"></div>
          <div style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500">
            ${badge('green','Leveringperiode')} ${datum(lp.ingangsdatum)}${lp.einddatum ? ' t/m '+datum(lp.einddatum) : ' — doorlopend'}
          </div>
          <div style="font-size:12px;color:var(--text-mid);margin-top:3px">
            ${lp.sleuteldatum ? 'Sleuteldatum '+datum(lp.sleuteldatum)+' · ' : ''}${lp.beeindigingReden ? 'Reden: '+cl('redenBeeindigingLevering',lp.beeindigingReden) : ''}
          </div>`;
        if (lp.behandelingperiodes?.length) {
          h += '<div style="margin-left:16px;padding:4px 0 0;border-left:2px solid #85B7EB;padding-left:10px;margin-top:4px">';
          lp.behandelingperiodes.forEach(bp => {
            h += `<div style="display:flex;align-items:center;gap:8px;font-size:12px;padding:2px 0">
              ${badge('blue','Behandeling')} ${datum(bp.ingangsdatum)}${bp.einddatum ? ' t/m '+datum(bp.einddatum) : ' — doorlopend'}
            </div>`;
          });
          h += '</div>';
        }
        h += '</div>';
      } else if (item.type === 'up') {
        const u = item.d;
        h += `<div style="position:relative;padding:6px 0 8px">
          <div style="position:absolute;left:-20px;top:10px;width:10px;height:10px;border-radius:50%;background:${u.einddatum?'#FAEEDA':'#FAC775'};border:2px solid ${u.einddatum?'#888780':'#BA7517'}"></div>
          <div style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500">
            ${badge('amber','Uitstelperiode')} ${datum(u.ingangsdatum)}${u.einddatum ? ' t/m '+datum(u.einddatum) : ' — doorlopend'}
          </div>
          <div style="font-size:12px;color:var(--text-mid);margin-top:3px">
            Reden: ${cl('redenUitstelLevering',u.reden)} · Status: ${cl('leveringsstatus',u.leveringsstatus)}${u.leveringsstatusClassificatie ? ' · '+cl('leveringsstatusClassificatie',u.leveringsstatusClassificatie) : ''}
          </div>
        </div>`;
      } else if (item.type === 'af') {
        const a = item.d;
        h += `<div style="position:relative;padding:6px 0 8px">
          <div style="position:absolute;left:-20px;top:10px;width:10px;height:10px;border-radius:4px;background:#F09595;border:2px solid #E24B4A"></div>
          <div style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500">
            ${badge('red','Afstel')} ${datum(a.afsteldatum)}
          </div>
          <div style="font-size:12px;color:var(--text-mid);margin-top:3px">
            Reden: ${cl('redenAfstelLevering',a.reden)}${a.aanbiederBestemming ? ' · Bestemming: '+a.aanbiederBestemming : ''}
          </div>
        </div>`;
      }
    });
    h += '</div>';
  }

  h += `<p style="font-size:11px;color:var(--text-light);margin-top:8px">Bron: ${bronLabel} (QLR-0001-ZA, LRA0005) · Geen verzoek-data zichtbaar</p>`;
  return h;
}

// ── Informatieve leveringsstatus ophalen via PEP → LR (QLR-0001-ZA) ──
window.haalInformatieveLeveringsstatus = async function(idx, specId, bronhouderAgb) {
  const container = document.getElementById('inf-lr-' + idx);
  if (!container) return;
  container.innerHTML = '<div style="text-align:center;padding:12px"><div class="loader" style="display:inline-block"></div><span style="margin-left:8px;font-size:13px">Ophalen via PEP → Leveringsregister…</span></div>';

  try {
    const zaClientId = state.dossierData?.zaClient?.za_client_id;
    const r = await api(`/api/clienten/${zaClientId}/informatieve-leveringsstatus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bemiddelingspecificatieId: specId, bronhouderAgb }),
    });

    if (!r.success || !r._beschikbaar) {
      container.innerHTML = `<div style="padding:12px;background:var(--bg);border-radius:8px;border:1px dashed var(--border)">
        <div style="font-size:13px;color:var(--text-mid);font-weight:500">Leveringsregister niet beschikbaar</div>
        <div style="font-size:12px;color:var(--text-light);margin-top:4px">${r.error || 'Het Leveringsregister is niet bereikbaar.'}</div>
        <button class="btn btn-sm btn-outline" style="margin-top:8px" onclick="haalInformatieveLeveringsstatus(${idx},'${specId}','${bronhouderAgb}')">Opnieuw proberen</button>
      </div>`;
      return;
    }

    if (!r.data) {
      container.innerHTML = '<div style="padding:12px;background:var(--bg);border-radius:8px;font-size:12px;color:var(--text-light)">Geen leveringsdata beschikbaar in het Leveringsregister voor deze toewijzing.</div>';
      return;
    }

    // Render met herbruikbare helper + vernieuwen-knop
    let h = renderInformatieveTijdlijn(r.data, 'LR via PEP');
    h += `<div style="margin-top:8px;display:flex;gap:8px;align-items:center">
      <button class="btn btn-sm btn-outline" onclick="haalInformatieveLeveringsstatus(${idx},'${specId}','${bronhouderAgb}')">↻ Vernieuwen via PEP</button>
      <span style="font-size:11px;color:var(--text-light)">Zojuist opgehaald · opgeslagen in cache</span>
    </div>`;
    container.innerHTML = h;

  } catch (err) {
    container.innerHTML = `<div style="padding:12px;background:var(--bg);border-radius:8px;border:1px dashed var(--border)">
      <div style="font-size:13px;color:var(--text-danger);font-weight:500">Fout bij ophalen leveringsstatus</div>
      <div style="font-size:12px;color:var(--text-light);margin-top:4px">${err.message}</div>
      <button class="btn btn-sm btn-outline" style="margin-top:8px" onclick="haalInformatieveLeveringsstatus(${idx},'${specId}','${bronhouderAgb}')">Opnieuw proberen</button>
    </div>`;
  }
};

// ── 3. Contactgegevens (JSX-stijl met info-pairs en cards) ──
function renderContact(el, d) {
  const vandaag = new Date().toISOString().slice(0,10);
  const verl = (e) => e && e < vandaag;
  const sortNieuwst = (arr, key) => [...arr].sort((a,b) => ((b[key]||'').localeCompare(a[key]||'')));

  // ── Compacte contactgegevens-rij (Adres | Telefoon | Email in 3 kolommen) ──
  // Werkt voor IR (genest: adres/telefoon/email objecten) EN BR (plat: alles in 1 record)
  function cgRij(opts) {
    // opts: { adres, telefoon, email, brPlat, ingangsdatum, einddatum, kleur }
    const a = opts.adres || null;
    const t = opts.telefoon || null;
    const e = opts.email || null;
    const br = opts.brPlat || null;
    const ing = opts.ingangsdatum || a?.ingangsdatum || t?.ingangsdatum || e?.ingangsdatum || '';
    const eind = opts.einddatum || a?.einddatum || t?.einddatum || e?.einddatum || '';
    const verlopen = verl(eind);
    const stijl = verlopen ? 'opacity:.45' : '';

    // Adres kolom
    let adresHtml;
    if (a) {
      const sort = a.adresSoort || a.adressoort || '';
      const delen = [a.straatnaam, a.huisnummer, a.huisletter, a.huisnummerToevoeging || a.huisnummertoevoeging].filter(Boolean).join(' ');
      const pcPl = [a.postcode, a.plaatsnaam].filter(Boolean).join(' ');
      const land = a.landCode || a.land || '';
      adresHtml = `<div>
        <div style="font-size:11px;color:var(--text-light)">${clOmschr('adressoort', sort)}</div>
        <div>${delen}${pcPl ? ', ' + pcPl : ''}</div>
        ${land && land !== '6030' ? `<div style="font-size:11px;color:var(--text-light)">${clOmschr('land', land)}</div>` : ''}
      </div>`;
    } else if (br) {
      const delen = [br.straatnaam, br.huisnummer, br.huisletter, br.huisnummertoevoeging].filter(Boolean).join(' ');
      const pcPl = [br.postcode, br.plaatsnaam].filter(Boolean).join(' ');
      const land = br.land || '';
      adresHtml = `<div>
        <div style="font-size:11px;color:var(--text-light)">${clOmschr('adressoort', br.adressoort)}</div>
        <div>${delen}${pcPl ? ', ' + pcPl : ''}</div>
        ${land && land !== '6030' ? `<div style="font-size:11px;color:var(--text-light)">${clOmschr('land', land)}</div>` : ''}
      </div>`;
    } else {
      adresHtml = '<div style="color:var(--text-light)">—</div>';
    }

    // Telefoon kolom
    let telHtml;
    if (t) {
      telHtml = `<div style="font-family:var(--mono);font-size:12px">${t.landnummer ? '+' + t.landnummer + ' ' : ''}${t.telefoonnummer || ''}</div>`;
    } else if (br && br.telefoonnummer_01) {
      telHtml = `<div style="font-family:var(--mono);font-size:12px">${br.landnummer_01 ? '+' + br.landnummer_01 + ' ' : ''}${br.telefoonnummer_01}</div>`;
      if (br.telefoonnummer_02) {
        telHtml += `<div style="font-family:var(--mono);font-size:11px;color:var(--text-light);margin-top:2px">${br.landnummer_02 ? '+' + br.landnummer_02 + ' ' : ''}${br.telefoonnummer_02}</div>`;
      }
    } else {
      telHtml = '<div style="color:var(--text-light)">—</div>';
    }

    // Email kolom
    let emailHtml;
    if (e) {
      emailHtml = `<div style="font-family:var(--mono);font-size:12px">${e.emailadres || '—'}</div>`;
    } else if (br && br.emailadres) {
      emailHtml = `<div style="font-family:var(--mono);font-size:12px">${br.emailadres}</div>`;
    } else {
      emailHtml = '<div style="color:var(--text-light)">—</div>';
    }

    const datumRij = ing || eind ? `<div style="font-size:11px;color:var(--text-light);margin-top:3px">${datum(ing) || '—'} / ${datum(eind) || '—'}${verlopen ? ' <span style="background:var(--bg-alt,#f1f5f9);padding:1px 5px;border-radius:3px;font-size:10px">verlopen</span>' : ''}</div>` : '';

    return `<div style="padding:8px 14px;border-bottom:0.5px solid var(--border-light,#e2e8f0);${stijl}">
      <div style="display:grid;grid-template-columns:1fr auto;gap:12px;align-items:start">
        ${adresHtml}
        <div style="text-align:right;min-width:180px">
          ${telHtml}
          <div style="margin-top:2px">${emailHtml}</div>
        </div>
      </div>${datumRij}
    </div>`;
  }

  // ── Contactpersoon rij (compact) ──
  function cpRij(cp, kleur, bron) {
    const naam = [cp.voornamen || cp.voorletters, cp.voorvoegsel_geslachtsnaam || cp.voorvoegselGeslachtsnaam, cp.geslachtsnaam].filter(Boolean).join(' ') || cp.relatienummer || cp.relatieNummer || '?';
    const init = naam.split(' ').map(w => (w[0] || '').toUpperCase()).slice(0, 2).join('');
    const eind = cp.einddatum;
    const stijl = verl(eind) ? 'opacity:.45' : '';
    const bgI = bron === 'ir' ? '#E6F1FB' : '#E1F5EE';
    const fgI = bron === 'ir' ? '#0C447C' : '#085041';

    const sr = cp.soort_relatie || cp.soortRelatie;
    const rol = cp.rol;
    const rel = cp.relatie;

    let h = `<div style="padding:10px 14px;border-bottom:0.5px solid var(--border-light,#e2e8f0);${stijl}">`;
    // Header
    h += `<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
      <div style="width:28px;height:28px;border-radius:50%;background:${bgI};display:flex;align-items:center;justify-content:center;font-weight:500;font-size:11px;color:${fgI};flex-shrink:0">${init}</div>
      <div style="flex:1;min-width:0">
        <span style="font-weight:500;font-size:13px">${naam}</span>
        <span style="color:var(--text-light);font-size:11px;margin-left:6px">${clOmschr('soortRelatie', sr)} · ${clOmschr('rolContactpersoon', rol)}${rel ? ' · ' + clOmschr('relatie', rel) : ''}</span>
      </div>
      <span style="font-size:11px;color:var(--text-light);flex-shrink:0">${datum(cp.ingangsdatum) || '—'} / ${datum(eind) || '—'}${verl(eind) ? ' <span style="background:var(--bg-alt,#f1f5f9);padding:1px 4px;border-radius:3px;font-size:10px">verlopen</span>' : ''}</span>
    </div>`;

    // Details grid
    const gesl = cp.geslacht;
    const gebdat = cp.geboortedatum || cp.geboorteDatum;
    const ng = cp.naamgebruik || cp.naamGebruik;
    const vlett = cp.voorletters;
    const roep = cp.roepnaam;
    const pnaam = cp.partnernaam;
    const vvp = cp.voorvoegsel_partnernaam || cp.voorvoegselPartnernaam;
    const gebgeb = cp.geboortedatumgebruik || cp.geboortedatumGebruik;
    const relnr = cp.relatienummer || cp.relatieNummer;

    h += `<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:3px;font-size:11px;color:var(--text-mid,#64748b);margin-left:36px;margin-bottom:6px">
      <div><span style="color:var(--text-light)">Geslacht</span><br>${clOmschr('geslacht', gesl)}</div>
      <div><span style="color:var(--text-light)">Geboortedatum</span><br>${gebdat ? datum(gebdat) : '—'}${gebgeb ? ' <span style="font-size:10px">(' + clOmschr('geboortedatumgebruik', gebgeb).substring(0,15) + ')</span>' : ''}</div>
      <div><span style="color:var(--text-light)">Naamgebruik</span><br>${clOmschr('naamgebruik', ng)}</div>
      <div><span style="color:var(--text-light)">Voorletters</span><br>${vlett || '—'}</div>
      <div>${roep ? `<span style="color:var(--text-light)">Roepnaam</span><br>${roep}` : `<span style="color:var(--text-light)">Partnernaam</span><br>${pnaam ? [vvp, pnaam].filter(Boolean).join(' ') : '—'}`}</div>
      <div><span style="color:var(--text-light)">Relatienr.</span><br>${relnr || '—'}</div>
    </div>`;

    return h;
  }

  let h = '';
  const irClient = d.indicatie?.snapshot?.client;
  const irKleur = '#0C447C';
  const irBg = '#E6F1FB';
  const brKleur = '#085041';
  const brBg = '#E1F5EE';

  // ═══════════════════════════════════════════════════════════════════════════
  // BEMIDDELINGSREGISTER (BRA0004) — eerst, want dit is de primaire bron voor ZA
  // ═══════════════════════════════════════════════════════════════════════════

  h += `<div style="background:var(--bg-card,#fff);border:1px solid var(--border-light,#e2e8f0);border-radius:8px;margin-bottom:12px;overflow:hidden">`;

  const brCgs = sortNieuwst(d.clientContactgegevens || [], 'ingangsdatum');
  h += `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 14px;border-bottom:0.5px solid var(--border-light,#e2e8f0);background:var(--bg-alt,#f8fafc)">
    <div style="display:flex;align-items:center;gap:8px">
      <span style="background:${brBg};color:${brKleur};font-size:11px;padding:2px 8px;border-radius:4px;font-weight:600">BR</span>
      <span style="font-weight:500;font-size:13px">Contactgegevens cliënt</span>
      <span style="font-size:11px;color:var(--text-light)">${brCgs.length} record${brCgs.length !== 1 ? 's' : ''}</span>
    </div>
    <div style="display:flex;align-items:center;gap:6px">
      <span style="font-size:11px;color:var(--text-light)">${datum(d._brOpgehaaldOp) || '—'}</span>
      <button class="btn btn-outline" style="font-size:11px;padding:3px 8px" onclick="refreshContactBR()">Verversen</button>
    </div>
  </div>`;

  if (!brCgs.length) {
    h += '<div style="padding:10px 14px;font-size:12px;color:var(--text-light);border-bottom:0.5px solid var(--border-light,#e2e8f0)">Geen contactgegevens in BR-cache.</div>';
  }
  brCgs.forEach(cg => {
    h += cgRij({ brPlat: cg, ingangsdatum: cg.ingangsdatum, einddatum: cg.einddatum, kleur: brKleur });
  });

  const brCps = sortNieuwst(d.contactpersonen || [], 'ingangsdatum');
  if (brCps.length) {
    h += `<div style="padding:6px 14px;background:var(--bg-alt,#f8fafc);border-bottom:0.5px solid var(--border-light,#e2e8f0)">
      <div style="display:flex;align-items:center;gap:8px">
        <span style="background:${brBg};color:${brKleur};font-size:11px;padding:2px 8px;border-radius:4px;font-weight:600">BR</span>
        <span style="font-weight:500;font-size:13px">Contactpersonen</span>
        <span style="font-size:11px;color:var(--text-light)">${brCps.length}</span>
      </div>
    </div>`;
    brCps.forEach(cp => {
      h += cpRij(cp, brKleur, 'br');
      const cpCgs = sortNieuwst(cp._contactgegevens || [], 'ingangsdatum');
      cpCgs.forEach(cg => {
        h += `<div style="margin-left:36px;border-left:2px solid ${brBg}">` +
          cgRij({ brPlat: cg, ingangsdatum: cg.ingangsdatum, einddatum: cg.einddatum, kleur: brKleur }) + '</div>';
      });
      if (!cpCgs.length) {
        h += `<div style="margin-left:36px;padding:4px 14px;font-size:11px;color:var(--text-light);border-bottom:0.5px solid var(--border-light,#e2e8f0)">Geen contactgegevens</div>`;
      }
      h += '</div>';
    });
  }
  h += '</div>';

  // ═══════════════════════════════════════════════════════════════════════════
  // INDICATIEREGISTER (IRA0003)
  // ═══════════════════════════════════════════════════════════════════════════

  h += `<div style="background:var(--bg-card,#fff);border:1px solid var(--border-light,#e2e8f0);border-radius:8px;margin-bottom:12px;overflow:hidden">`;

  h += `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 14px;border-bottom:0.5px solid var(--border-light,#e2e8f0);background:var(--bg-alt,#f8fafc)">
    <div style="display:flex;align-items:center;gap:8px">
      <span style="background:${irBg};color:${irKleur};font-size:11px;padding:2px 8px;border-radius:4px;font-weight:600">IR</span>
      <span style="font-weight:500;font-size:13px">Contactgegevens cliënt</span>`;

  if (irClient) {
    const irCgCount = (irClient.contactGegevens || []).length;
    h += `<span style="font-size:11px;color:var(--text-light)">${irCgCount} set${irCgCount !== 1 ? 's' : ''}</span>`;
  }
  h += `</div>
    <div style="display:flex;align-items:center;gap:6px">
      <span style="font-size:11px;color:var(--text-light)">${datum(d.indicatie?.opgehaald_op) || '—'}</span>
      <button class="btn btn-outline" style="font-size:11px;padding:3px 8px" onclick="refreshContactIR()">Verversen</button>
    </div>
  </div>`;

  if (irClient) {
    const irCgSets = sortNieuwst(irClient.contactGegevens || [], 'ingangsdatum');
    if (!irCgSets.length) {
      h += '<div style="padding:10px 14px;font-size:12px;color:var(--text-light);border-bottom:0.5px solid var(--border-light,#e2e8f0)">Geen contactgegevens in IR-cache.</div>';
    }
    irCgSets.forEach(cg => {
      h += cgRij({ adres: cg.adres, telefoon: cg.telefoon, email: cg.email,
        ingangsdatum: cg.adres?.ingangsdatum || cg.telefoon?.ingangsdatum || cg.email?.ingangsdatum,
        einddatum: cg.adres?.einddatum || cg.telefoon?.einddatum || cg.email?.einddatum,
        kleur: irKleur });
    });

    const irCps = sortNieuwst(irClient.contactPersoon || [], 'ingangsdatum');
    if (irCps.length) {
      h += `<div style="padding:6px 14px;background:var(--bg-alt,#f8fafc);border-bottom:0.5px solid var(--border-light,#e2e8f0)">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="background:${irBg};color:${irKleur};font-size:11px;padding:2px 8px;border-radius:4px;font-weight:600">IR</span>
          <span style="font-weight:500;font-size:13px">Contactpersonen</span>
          <span style="font-size:11px;color:var(--text-light)">${irCps.length}</span>
        </div>
      </div>`;
      irCps.forEach(cp => {
        h += cpRij(cp, irKleur, 'ir');
        const cpCgSets = sortNieuwst(cp.contactGegevens || [], 'ingangsdatum');
        cpCgSets.forEach(cg => {
          h += `<div style="margin-left:36px;border-left:2px solid ${irBg}">` +
            cgRij({ adres: cg.adres, telefoon: cg.telefoon, email: cg.email,
              ingangsdatum: cg.adres?.ingangsdatum || cg.telefoon?.ingangsdatum || cg.email?.ingangsdatum,
              einddatum: cg.adres?.einddatum || cg.telefoon?.einddatum || cg.email?.einddatum,
              kleur: irKleur }) + '</div>';
        });
        if (!cpCgSets.length) {
          h += `<div style="margin-left:36px;padding:4px 14px;font-size:11px;color:var(--text-light);border-bottom:0.5px solid var(--border-light,#e2e8f0)">Geen contactgegevens</div>`;
        }
        h += '</div>';
      });
    }
  } else {
    h += '<div style="padding:12px 14px;font-size:12px;color:var(--text-light)">Indicatie niet in cache — klik "Verversen" om op te halen via IR.</div>';
  }
  h += '</div>';

  // Legenda
  h += `<div style="font-size:11px;color:var(--text-light);padding:4px 0">
    <span style="background:${brBg};color:${brKleur};font-size:10px;padding:1px 5px;border-radius:3px">BR</span> BRA0004 plat
    <span style="margin:0 6px;opacity:.3">|</span>
    <span style="background:${irBg};color:${irKleur};font-size:10px;padding:1px 5px;border-radius:3px">IR</span> IRA0003 genest
    <span style="margin:0 6px;opacity:.3">|</span>
    Uitgegrijsd = einddatum verstreken · Nieuwste bovenaan
  </div>`;

  el.innerHTML = h;
}

// ── Inline refresh: blijf op contactgegevens pagina ──
window.refreshContactIR = async function() {
  const el = document.getElementById('dossier-content');
  if (!el) return;
  el.innerHTML = '<div class="loading"><div class="loader"></div>IR verversen…</div>';
  try {
    const zaClientId = state.activeDossierClient;
    if (!zaClientId) return;
    // Indicatie verversen via PEP
    const r = await api(`/api/clienten/${zaClientId}/vernieuw-indicatie`, { method: 'POST' });
    if (!r.success) { el.innerHTML = `<div class="msg msg-err">${r.error}</div>`; return; }
    // Herlaad dossier data
    const dr = await api(`/api/clienten/${zaClientId}`);
    if (dr.success) {
      state.dossierData = dr.data;
      renderContact(el, dr.data);
    }
  } catch (err) {
    el.innerHTML = `<div class="msg msg-err">IR verversen mislukt: ${err.message}</div>`;
  }
};

window.refreshContactBR = async function() {
  const el = document.getElementById('dossier-content');
  if (!el) return;
  el.innerHTML = '<div class="loading"><div class="loader"></div>BR verversen…</div>';
  try {
    const zaClientId = state.activeDossierClient;
    if (!zaClientId) return;
    // Dossier verversen (haalt BR data opnieuw op via PEP)
    const r = await api(`/api/clienten/${zaClientId}/vernieuw-dossier`, { method: 'POST' });
    if (!r.success) { el.innerHTML = `<div class="msg msg-err">${r.error}</div>`; return; }
    // Herlaad dossier data
    const dr = await api(`/api/clienten/${zaClientId}`);
    if (dr.success) {
      state.dossierData = dr.data;
      renderContact(el, dr.data);
    }
  } catch (err) {
    el.innerHTML = `<div class="msg msg-err">BR verversen mislukt: ${err.message}</div>`;
  }
};

// ── 4. Regiehouders ──
function renderRegiehouders(el, d) {
  const activeBemId = state.activeBemiddelingId;
  const regs = (d.regiehouders || []).filter(r => !activeBemId || r.bemiddeling_id === activeBemId);
  let h = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
    <h2 style="margin:0;font-size:17px;font-weight:700">Regiehouders</h2>
    <button class="btn btn-outline" onclick="vernieuwDossier('${d.zaClient.za_client_id}')">↻ Vernieuwen</button></div>`;
  if (!regs.length) { el.innerHTML = h + '<div class="empty"><div class="icon">👑</div><p>Geen regiehouders in cache.</p></div>'; return; }
  h += '<div class="data-table"><table><thead><tr><th>Aanbieder</th><th>Regierol</th><th>Ingangsdatum</th><th>Einddatum</th><th></th></tr></thead><tbody>';
  regs.forEach(r => {
    const eigen = r.instelling === state.agbCode;
    h += `<tr>
      <td><div style="font-weight:600">${agbNaam(r.instelling)}</div><div style="font-size:11px;color:var(--text-light);font-family:var(--mono)">${r.instelling}</div></td>
      <td>${cl('regierol', r.regierol)}</td>
      <td>${datum(r.ingangsdatum)}</td>
      <td>${r.einddatum ? datum(r.einddatum) : '<span style="color:var(--text-light)">actief</span>'}</td>
      <td>${eigen ? badge('blue','Eigen instelling') : ''}</td></tr>`;
  });
  h += '</tbody></table></div>';
  el.innerHTML = h;
}

// ── 7. Verzoeken voor mij (stap 6 — LRA0006) ──
// Cross-partij: toont verzoeken waarin deze instelling als VerzoekAanbieder voorkomt
// Data uit twee bronnen: lr_cache (al opgehaald) + onverwerkte notificaties
// Detail ophalen via PEP (POST /verzoek-voor-mij) — nooit lokale DB van andere partij
function renderVerzoekenVoorMij(el, d) {
  let h = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
    <div><h2 style="margin:0;font-size:17px;font-weight:700">Verzoeken voor mij</h2>
    <p style="margin:2px 0 0;font-size:12px;color:var(--text-light)">LRA0006 · Verzoeken waarin een andere regiehouder een toewijzing voor u aanvraagt</p></div>
    <button class="btn btn-outline" onclick="laadVerzoekenVoorMij()">↻ Verversen</button></div>`;

  h += '<div id="vvm-content"><div class="loading"><div class="loader"></div>Laden…</div></div>';
  el.innerHTML = h;

  // Async laden
  laadVerzoekenVoorMij();
}

window.laadVerzoekenVoorMij = async function() {
  const container = document.getElementById('vvm-content');
  if (!container) return;
  container.innerHTML = '<div class="loading"><div class="loader"></div>Laden…</div>';

  try {
    const r = await api('/api/verzoeken-voor-mij');
    if (!r.success) { container.innerHTML = `<div class="msg msg-err">${r.error}</div>`; return; }

    const { cached, onverwerkt, totaal } = r.data;

    if (totaal === 0) {
      container.innerHTML = '<div class="empty"><div class="icon">📨</div><p>Geen verzoeken van andere regiehouders voor deze instelling.</p></div>';
      return;
    }

    let h = '';

    // Onverwerkte notificaties (worker haalt detail nog op uit LR)
    if (onverwerkt.length) {
      h += `<div class="msg msg-warn" style="margin-bottom:12px">
        ${onverwerkt.length} verzoek(en) ontvangen — de worker haalt het detail op uit het Leveringsregister. Vernieuw de pagina om de status te zien.
      </div>`;
      onverwerkt.forEach(n => {
        h += `<div class="card" style="margin-bottom:8px;opacity:.7">
          <div style="display:flex;align-items:center;gap:12px">
            <div style="width:36px;height:36px;border-radius:8px;background:#FEF3C7;color:#92400E;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0">📨</div>
            <div style="flex:1">
              <div style="font-weight:600;font-size:13px">Notificatie: ${n.event_type}</div>
              <div style="font-size:12px;color:var(--text-light)">
                VerzoekAanbiederID: <span style="font-family:var(--mono);font-size:11px">${n.verzoekAanbiederID}</span>
                · Ontvangen: ${new Date(n.ontvangen_op).toLocaleString('nl-NL')}
                · Status: ${n.status}
              </div>
            </div>
          </div>
        </div>`;
      });
    }

    // Gecachte verzoeken (al opgehaald via PEP)
    if (cached.length) {
      h += `<div style="font-size:12px;font-weight:600;color:var(--text-mid);margin:${onverwerkt.length?'16px':'0'} 0 8px">Opgehaald uit Leveringsregister (${cached.length})</div>`;
      cached.forEach(va => {
        h += `<div class="card" style="margin-bottom:8px;cursor:pointer" onclick="openVvmDetailModal('${va.verzoekaanbieder_id}')">
          <div style="display:flex;align-items:center;gap:12px">
            <div style="width:36px;height:36px;border-radius:8px;background:#EEEDFE;color:#534AB7;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0">📋</div>
            <div style="flex:1">
              <div style="font-weight:600;font-size:13px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                ${cl('leveringsvorm', va.leveringsvorm)} — ZZP ${cl('zzpCode', va.product)}
                ${badge('purple','Van andere regiehouder')}
              </div>
              <div style="font-size:12px;color:var(--text-light);margin-top:2px">
                Verzoekdatum: ${datum(va.verzoekdatum)}
                · Toewijzing: ${datum(va.toewijzing_ingangsdatum)}${va.toewijzing_einddatum ? ' t/m '+datum(va.toewijzing_einddatum) : ''}
                · ${(parseInt(va.toewijzing_percentage)||0)/100}%
                · BSN: ${va.client_bsn || '—'}
              </div>
            </div>
            <span style="font-size:12px;color:var(--text-light)">Detail ›</span>
          </div>
        </div>`;
      });
    }

    container.innerHTML = h;

    // Badge updaten
    const nb = document.getElementById('nb-d-vvm');
    if (nb && totaal > 0) { nb.textContent = totaal; nb.style.display = ''; }
    else if (nb) { nb.style.display = 'none'; }

  } catch (e) {
    container.innerHTML = `<div class="msg msg-err">Fout: ${e.message}</div>`;
  }
};

// Detail modal voor een verzoek-voor-mij (uit lr_cache)
window.openVvmDetailModal = async function(vaId) {
  openModal('Verzoek voor mij — detail', '<div class="loading"><div class="loader"></div>Laden…</div>', true);

  try {
    // Data is al in lr_cache, maar we tonen uit de eerder opgehaalde data
    const r = await api('/api/verzoeken-voor-mij');
    if (!r.success) { openModal('Fout', `<div class="msg msg-err">${r.error}</div>`); return; }

    const va = r.data.cached.find(c => c.verzoekaanbieder_id === vaId);
    if (!va) { openModal('Niet gevonden', '<div class="msg msg-warn">VerzoekAanbieder niet gevonden in cache.</div>'); return; }

    const ip = (l,v,m) => `<div class="info-pair"><div class="ip-label">${l}</div><div class="${m?'ip-value mono':'ip-value'}">${v||'—'}</div></div>`;

    let h = '<div style="font-size:12px;font-weight:600;color:var(--text-mid);margin-bottom:8px">Verzoek</div>';
    h += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px">';
    h += ip('Verzoekdatum', datum(va.verzoekdatum));
    h += ip('Product', cl('zzpCode', va.product));
    h += ip('Soort toewijzing', cl('soortToewijzing', va.toewijzing_soort));
    h += ip('Leveringsvorm', cl('leveringsvorm', va.leveringsvorm));
    h += va.eenheid ? ip('Eenheid', cl('eenheid', va.eenheid)) : '';
    h += va.volume ? ip('Volume', va.volume) : '';
    h += va.frequentie ? ip('Frequentie', cl('frequentie', va.frequentie)) : '';
    h += va.doelmatig ? ip('Doelmatig', cl('jaNee', va.doelmatig)) : '';
    h += va.verantwoord ? ip('Verantwoord', cl('jaNee', va.verantwoord)) : '';
    h += va.toeslagreden ? ip('Toeslagreden', cl('toeslagreden', va.toeslagreden)) : '';
    h += '</div>';

    h += '<div style="font-size:12px;font-weight:600;color:var(--text-mid);margin:0 0 8px;border-top:1px solid var(--border);padding-top:12px">Uw toewijzing (VerzoekAanbieder)</div>';
    h += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px">';
    h += ip('Aanbieder', va.aanbieder, true);
    h += ip('Ingangsdatum', datum(va.toewijzing_ingangsdatum));
    h += ip('Einddatum', datum(va.toewijzing_einddatum));
    h += ip('Percentage', (parseInt(va.toewijzing_percentage)||0)/100 + '%');
    h += va.opname ? ip('Opname', cl('jaNee', va.opname)) : '';
    h += ip('Regiehouder', cl('jaNee', va.regiehouder));
    h += '</div>';

    h += ip('Client BSN', va.client_bsn, true);

    h += '<p style="font-size:11px;color:var(--text-light);margin-top:12px">Bron: Leveringsregister (LR-cache) · LRA0006: alleen Verzoek + VerzoekAanbieder zichtbaar — geen Leveringperiode/Uitstelperiode/Afstel</p>';
    openModal('Verzoek voor mij — detail', h, true);
  } catch (e) {
    openModal('Fout', `<div class="msg msg-err">${e.message}</div>`);
  }
};

// ── 8. Notificaties (client-specifiek) ──
function renderDossierNotificaties(el, d) {
  let h = '<h2 style="margin:0 0 16px;font-size:17px;font-weight:700">Notificaties voor deze cliënt</h2>';
  if (!d.notificaties?.length) { el.innerHTML = h + '<div class="empty"><div class="icon">🔔</div><p>Geen notificaties voor deze cliënt.</p></div>'; return; }
  h += '<div class="data-table"><table><thead><tr><th>Type</th><th>Register</th><th>Status</th><th>Ontvangen</th><th></th></tr></thead><tbody>';
  d.notificaties.forEach(n => {
    const sc = n.status==='VERWERKT'?'green':n.status==='FOUT'?'red':'amber';
    h += `<tr>
      <td><span style="font-size:11.5px">${n.event_type}</span></td>
      <td>${n.register}</td>
      <td>${badge(sc, n.status)}</td>
      <td>${datumTijd(n.ontvangen_op)}</td>
      <td>${n.status==='FOUT' ? '<button class="btn btn-outline" style="font-size:11px;padding:3px 10px">Opnieuw verwerken</button>' : ''}</td></tr>`;
  });
  h += '</tbody></table></div>';
  el.innerHTML = h;
}


// ═══════════════════════════════════════════════════════════════════════════
// SPEC DETAIL MODAL — alle velden van een bemiddelingspecificatie
// ═══════════════════════════════════════════════════════════════════════════

window.openSpecDetail = function(index, isEigen) {
  const d = state.dossierData;
  if (!d) return;
  const specs = isEigen ? (d.specs||[]).filter(s => s._eigen) : (d.specs||[]).filter(s => !s._eigen);
  const s = specs[index];
  if (!s) return;

  const titel = isEigen ? 'Eigen toewijzing — detail' : 'Informatieve toewijzing — detail';
  const h = `
    <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px">
      ${infoPair('Bemiddelingspecificatie ID', s.bemiddelingspecificatie_id, true)}
      ${infoPair('Bemiddeling ID', s.bemiddeling_id, true)}
      ${infoPair('Leveringsvorm', cl('leveringsvorm', s.leveringsvorm))}
      ${infoPair('ZZP-code', cl('zzpCode', s.zzp_code))}
      ${infoPair('Soort toewijzing', cl('soortToewijzing', s.soort_toewijzing))}
      ${infoPair('Instelling (AGB)', `${agbNaam(s.instelling)} (${s.instelling})`, true)}
      ${infoPair('Uitvoerend zorgkantoor', s.uitvoerend_zorgkantoor || '—', true)}
      ${infoPair('Toewijzing ingangsdatum', datum(s.toewijzing_ingangsdatum))}
      ${infoPair('Toewijzing einddatum', s.toewijzing_einddatum ? datum(s.toewijzing_einddatum) : 'doorlopend')}
      ${infoPair('Vaststelling moment', datumTijd(s.vaststelling_moment))}
      ${infoPair('Percentage', s.percentage != null ? s.percentage + '%' : '—')}
      ${infoPair('Opname', s.opname ? cl('jaNee', s.opname) : '—')}
      ${infoPair('Reden intrekking', s.reden_intrekking ? cl('redenIntrekking', s.reden_intrekking) : '—')}
      ${infoPair('Etmalen', s.etmalen || '—')}
      ${infoPair('Instelling bestemming', s.instelling_bestemming ? agbNaam(s.instelling_bestemming) + ' (' + s.instelling_bestemming + ')' : '—')}
      ${infoPair('Opgehaald op', datumTijd(s.opgehaald_op))}
    </div>
    ${s.verwijderd ? '<div class="msg msg-warn" style="margin-top:12px">Deze specificatie is gemarkeerd als verwijderd.</div>' : ''}
    <div style="display:flex;justify-content:flex-end;margin-top:16px;padding-top:12px;border-top:1px solid var(--border)">
      <button class="btn btn-outline" onclick="sluitModal()">Sluiten</button>
    </div>`;
  openModal(titel, h);
};


// ═══════════════════════════════════════════════════════════════════════════
// FORMULIEREN (ongewijzigd — zelfde logica, zelfde validatie)
// ═══════════════════════════════════════════════════════════════════════════

window.openFormulier = async function(type, specId) {
  const d = state.dossierData;
  if (!d) { alert('Geen dossierdata geladen.'); return; }

  // Vind de levering die bij deze specifieke bemiddelingspecificatie hoort
  let lev = specId
    ? (d.leveringen || []).find(l => l.bemiddelingspecificatie_id === specId)
    : (d.leveringen || [])[0];

  // Als er geen levering bestaat voor deze spec → auto-create via inbox/registreer
  if (!lev && specId) {
    const bsn = d.zaClient?.bsn;
    if (!bsn) { alert('Geen BSN beschikbaar — kan geen levering aanmaken.'); return; }

    try {
      const r = await api(`/api/inbox/registreer`, {
        method: 'POST',
        body: JSON.stringify({ bsn, bemiddelingspecificatieId: specId }),
      });
      if (!r.success) { alert('Kan levering niet aanmaken: ' + r.error); return; }

      // Herlaad dossierdata direct via API (openDossier is niet async — kan niet awaiten)
      const refreshR = await api(`/api/clienten/${state.activeDossierClient}`);
      if (refreshR.success) {
        state.dossierData = refreshR.data;
        const d2 = refreshR.data;
        lev = (d2?.leveringen || []).find(l => l.bemiddelingspecificatie_id === specId);
      }
      if (!lev) { alert('Levering aangemaakt maar niet gevonden na herladen.'); return; }
    } catch (e) {
      alert('Fout bij aanmaken levering: ' + e.message);
      return;
    }
  }

  if (!lev) { alert('Geen levering gevonden. Registreer eerst via inbox.'); return; }

  // Track welke levering actief is voor validatie in formulieren
  state._activeFormLevering = lev;

  switch(type) {
    case 'leveringperiode': return openLeveringperiodeForm(lev);
    case 'behandelingperiode': return openBehandelingperiodeForm(lev);
    case 'uitstelperiode': return openUitstelperiodeForm(lev);
    case 'afstel': return openAfstelForm(lev);
    case 'verzoek': return openVerzoekForm(lev);
    case 'beeindigLp': return openBeeindigLpForm(lev, specId);
    case 'beeindigUp': return openBeeindigUpForm(lev, specId);
  }
};

// ── LEVERINGPERIODE ──
function openLeveringperiodeForm(lev) {
  const nu = new Date().toISOString().substring(0,19);
  const vandaag = nu.substring(0,10);
  const h = `
    <div style="display:flex;justify-content:flex-end;margin-bottom:10px">
      <button class="btn btn-ghost" onclick="autofillLeveringperiode()">🧪 Vul testdata</button>
    </div>
    <div id="frm-fout"></div>
    <div class="form-grid">
      ${fieldHtml('Ingangsdatum', 'ingangsdatum', 'date', {required:true, value:vandaag})}
      ${fieldHtml('Vaststelling moment', 'vaststellingMoment', 'readonly', {value:nu, hint:'Automatisch — niet bewerkbaar'})}
      ${fieldHtml('Sleuteldatum', 'sleuteldatum', 'date', {hint:'LRB0021: Max 14 dagen vóór ingangsdatum, nooit vóór toewijzing'})}
      ${fieldHtml('Einddatum', 'einddatum', 'date')}
      ${fieldHtml('Reden beëindiging', 'beeindigingReden', 'select', {lijst:'redenBeeindigingLevering'})}
      ${fieldHtml('Aanbieder bestemming (AGB)', 'aanbiederBestemming', 'text', {max:8, placeholder:'AGB-code (8 cijfers)', hint:'LRB0023: Verplicht bij overplaatsing (reden 17)'})}
    </div>
    <div class="form-actions">
      <button class="btn btn-outline" onclick="sluitModal()">Annuleren</button>
      <button class="btn btn-primary" onclick="submitLeveringperiode('${lev.za_levering_id}')">Opslaan</button>
    </div>`;
  openModal('Leveringperiode registreren', h);
}

window.autofillLeveringperiode = function() {
  const v = document.getElementById('frm-ingangsdatum'); if(v) v.value = new Date().toISOString().substring(0,10);
};

window.submitLeveringperiode = function(zaLeveringId) {
  const ingangsdatum = document.getElementById('frm-ingangsdatum').value;
  const sleuteldatum = document.getElementById('frm-sleuteldatum').value || null;
  const einddatum = document.getElementById('frm-einddatum').value || null;
  const beeindigingReden = document.getElementById('frm-beeindigingReden').value || null;
  const aanbiederBestemming = document.getElementById('frm-aanbiederBestemming').value || null;
  const vaststellingMoment = document.getElementById('frm-vaststellingMoment').value;

  const fouten = [];
  if (!ingangsdatum) fouten.push('Ingangsdatum is verplicht');
  if (sleuteldatum) {
    const diff = (new Date(ingangsdatum) - new Date(sleuteldatum)) / 86400000;
    if (diff > 14) fouten.push('LRB0021: Sleuteldatum mag max 14 dagen vóór ingangsdatum liggen');
    if (diff < 0) fouten.push('Sleuteldatum mag niet ná ingangsdatum liggen');
  }
  if (beeindigingReden === '17' && !aanbiederBestemming) fouten.push('LRB0023: Aanbieder bestemming is verplicht bij overplaatsing');
  if (aanbiederBestemming && !/^\d{8}$/.test(aanbiederBestemming)) fouten.push('AGB-code moet 8 cijfers zijn');

  if (fouten.length) {
    document.getElementById('frm-fout').innerHTML = foutBericht(fouten.join('<br>'));
    return;
  }

  api(`/api/clienten/${state.activeDossierClient}/leveringperiode`, {
    method: 'POST',
    body: JSON.stringify({ zaLeveringId, ingangsdatum, vaststellingMoment, sleuteldatum, einddatum, beeindigingReden, aanbiederBestemming }),
  }).then(r => {
    if (r.success) { sluitModal(); openDossier(state.activeDossierClient); }
    else document.getElementById('frm-fout').innerHTML = foutBericht(r.error);
  }).catch(e => document.getElementById('frm-fout').innerHTML = foutBericht(e.message));
};

// ── BEËINDIG LEVERINGPERIODE ──
// LRB0005: LP beëindigen met einddatum + reden. PUT naar bestaand endpoint.
function openBeeindigLpForm(lev, specId) {
  const lps = lev._leveringperiodes || [];
  const activeLp = lps.find(lp => !lp.einddatum);
  if (!activeLp) { alert('Geen actieve leveringperiode om te beëindigen.'); return; }
  const vandaag = new Date().toISOString().substring(0,10);
  const h = `
    <div id="frm-fout"></div>
    <div class="form-grid">
      <div class="field"><label>Leveringperiode</label>
        <div class="readonly-field">Vanaf ${datum(activeLp.ingangsdatum)} — doorlopend</div></div>
      ${fieldHtml('Einddatum', 'einddatum', 'date', {required:true, value:vandaag})}
      ${fieldHtml('Reden beëindiging', 'beeindigingReden', 'select', {required:true, lijst:'redenBeeindigingLevering'})}
      ${fieldHtml('Aanbieder bestemming (AGB)', 'aanbiederBestemming', 'text', {max:8, placeholder:'AGB-code (8 cijfers)', hint:'LRB0023: Verplicht bij overplaatsing (reden 17)'})}
    </div>
    <div class="form-actions">
      <button class="btn btn-outline" onclick="sluitModal()">Annuleren</button>
      <button class="btn btn-primary" onclick="submitBeeindigLp('${activeLp.za_leveringperiode_id}')">Beëindigen</button>
    </div>`;
  openModal('Leveringperiode beëindigen', h);
}

window.submitBeeindigLp = function(lpId) {
  const einddatum = document.getElementById('frm-einddatum').value;
  const beeindigingReden = document.getElementById('frm-beeindigingReden').value || null;
  const aanbiederBestemming = document.getElementById('frm-aanbiederBestemming').value || null;
  const fouten = [];
  if (!einddatum) fouten.push('Einddatum is verplicht');
  if (!beeindigingReden) fouten.push('Reden beëindiging is verplicht');
  if (beeindigingReden === '17' && !aanbiederBestemming) fouten.push('LRB0023: Aanbieder bestemming is verplicht bij overplaatsing');
  if (fouten.length) { document.getElementById('frm-fout').innerHTML = foutBericht(fouten.join('<br>')); return; }
  const zaClientId = state.dossierData?.zaClient?.za_client_id;
  api(`/api/clienten/${zaClientId}/leveringperiode/${lpId}`, {
    method: 'PUT',
    body: JSON.stringify({ einddatum, beeindigingReden, aanbiederBestemming }),
  }).then(r => {
    if (r.success) { sluitModal(); openDossier(state.activeDossierClient); }
    else document.getElementById('frm-fout').innerHTML = foutBericht(r.error);
  }).catch(e => document.getElementById('frm-fout').innerHTML = foutBericht(e.message));
};

// ── BEËINDIG UITSTELPERIODE ──
function openBeeindigUpForm(lev, specId) {
  const ups = lev._uitstelperiodes || [];
  const activeUp = ups.find(u => !u.einddatum);
  if (!activeUp) { alert('Geen actieve uitstelperiode om te beëindigen.'); return; }
  const vandaag = new Date().toISOString().substring(0,10);
  const h = `
    <div id="frm-fout"></div>
    <div class="form-grid">
      <div class="field"><label>Uitstelperiode</label>
        <div class="readonly-field">Vanaf ${datum(activeUp.ingangsdatum)} — ${cl('redenUitstelLevering',activeUp.reden)}</div></div>
      ${fieldHtml('Einddatum', 'einddatum', 'date', {required:true, value:vandaag})}
    </div>
    <div class="form-actions">
      <button class="btn btn-outline" onclick="sluitModal()">Annuleren</button>
      <button class="btn btn-primary" onclick="submitBeeindigUp('${activeUp.za_uitstelperiode_id}')">Beëindigen</button>
    </div>`;
  openModal('Uitstelperiode beëindigen', h);
}

window.submitBeeindigUp = function(upId) {
  const einddatum = document.getElementById('frm-einddatum').value;
  if (!einddatum) { document.getElementById('frm-fout').innerHTML = foutBericht('Einddatum is verplicht'); return; }
  const zaClientId = state.dossierData?.zaClient?.za_client_id;
  api(`/api/clienten/${zaClientId}/uitstelperiode/${upId}`, {
    method: 'PUT',
    body: JSON.stringify({ einddatum }),
  }).then(r => {
    if (r.success) { sluitModal(); openDossier(state.activeDossierClient); }
    else document.getElementById('frm-fout').innerHTML = foutBericht(r.error);
  }).catch(e => document.getElementById('frm-fout').innerHTML = foutBericht(e.message));
};

// ── BEHANDELINGPERIODE ──
function openBehandelingperiodeForm(lev) {
  const lps = lev._leveringperiodes || [];
  if (!lps.length) { alert('Eerst een leveringperiode registreren (LRB0025).'); return; }
  const vandaag = new Date().toISOString().substring(0,10);
  let lpSelect = '<select name="zaLeveringperiodeId" id="frm-zaLeveringperiodeId" required>';
  lps.forEach(lp => { lpSelect += `<option value="${lp.za_leveringperiode_id}">Vanaf ${datum(lp.ingangsdatum)}${lp.einddatum?' t/m '+datum(lp.einddatum):' (doorlopend)'}</option>`; });
  lpSelect += '</select>';
  const h = `
    <div style="display:flex;justify-content:flex-end;margin-bottom:10px">
      <button class="btn btn-ghost" onclick="autofillBehandelingperiode()">🧪 Vul testdata</button>
    </div>
    <div id="frm-fout"></div>
    <div class="form-grid">
      <div class="field"><label>Leveringperiode <span class="req">*</span><span class="hint">LRB0027: Moet binnen leveringperiode vallen</span></label>${lpSelect}</div>
      ${fieldHtml('Ingangsdatum', 'ingangsdatum', 'date', {required:true, value:vandaag})}
      ${fieldHtml('Einddatum', 'einddatum', 'date')}
    </div>
    <div class="form-actions">
      <button class="btn btn-outline" onclick="sluitModal()">Annuleren</button>
      <button class="btn btn-primary" onclick="submitBehandelingperiode()">Opslaan</button>
    </div>`;
  openModal('Behandelingperiode registreren', h);
}

window.autofillBehandelingperiode = function() {
  const v = document.getElementById('frm-ingangsdatum'); if(v) v.value = new Date().toISOString().substring(0,10);
};

window.submitBehandelingperiode = function() {
  const zaLeveringperiodeId = document.getElementById('frm-zaLeveringperiodeId').value;
  const ingangsdatum = document.getElementById('frm-ingangsdatum').value;
  const einddatum = document.getElementById('frm-einddatum').value || null;

  const fouten = [];
  if (!zaLeveringperiodeId) fouten.push('Selecteer een leveringperiode');
  if (!ingangsdatum) fouten.push('Ingangsdatum is verplicht');
  const lev = state._activeFormLevering || state.dossierData?.leveringen?.[0];
  if (lev && zaLeveringperiodeId) {
    const lp = lev._leveringperiodes?.find(p => p.za_leveringperiode_id === zaLeveringperiodeId);
    if (lp) {
      if (ingangsdatum < lp.ingangsdatum) fouten.push('LRB0027: Ingangsdatum moet op of na leveringperiode ingangsdatum liggen');
      if (lp.einddatum && einddatum && einddatum > lp.einddatum) fouten.push('LRB0027: Einddatum moet vóór of op leveringperiode einddatum liggen');
    }
  }
  if (fouten.length) { document.getElementById('frm-fout').innerHTML = foutBericht(fouten.join('<br>')); return; }

  api(`/api/clienten/${state.activeDossierClient}/behandelingperiode`, {
    method: 'POST',
    body: JSON.stringify({ zaLeveringperiodeId, ingangsdatum, einddatum }),
  }).then(r => {
    if (r.success) { sluitModal(); openDossier(state.activeDossierClient); }
    else document.getElementById('frm-fout').innerHTML = foutBericht(r.error);
  }).catch(e => document.getElementById('frm-fout').innerHTML = foutBericht(e.message));
};

// ── UITSTELPERIODE ──
function openUitstelperiodeForm(lev) {
  const vandaag = new Date().toISOString().substring(0,10);
  const nu = new Date().toISOString().substring(0,19);
  const h = `
    <div style="display:flex;justify-content:flex-end;margin-bottom:10px">
      <button class="btn btn-ghost" onclick="autofillUitstelperiode()">🧪 Vul testdata</button>
    </div>
    <div id="frm-fout"></div>
    <div class="form-grid">
      ${fieldHtml('Ingangsdatum', 'ingangsdatum', 'date', {required:true, value:vandaag})}
      ${fieldHtml('Vaststelling moment', 'vaststellingMoment', 'readonly', {value:nu})}
      ${fieldHtml('Reden uitstel (COD1006)', 'reden', 'select', {lijst:'redenUitstelLevering', required:true})}
      ${fieldHtml('Leveringsstatus (COD167)', 'leveringsstatus', 'select', {lijst:'leveringsstatus', required:true})}
      <div class="field" id="classificatie-wrapper">
        <label>Classificatie (COD168) <span class="req">*</span><span class="hint">LRI0003: Afhankelijk van leveringsstatus</span></label>
        <select name="leveringsstatusClassificatie" id="frm-leveringsstatusClassificatie" required>
          <option value="">— Selecteer eerst leveringsstatus —</option>
        </select>
      </div>
      ${fieldHtml('Einddatum', 'einddatum', 'date')}
    </div>
    <div class="form-actions">
      <button class="btn btn-outline" onclick="sluitModal()">Annuleren</button>
      <button class="btn btn-primary" onclick="submitUitstelperiode('${lev.za_levering_id}')">Opslaan</button>
    </div>`;
  openModal('Uitstelperiode registreren', h);

  // Dynamische classificatie op basis van leveringsstatus (LRI0003)
  setTimeout(() => {
    const statusSel = document.getElementById('frm-leveringsstatus');
    if (statusSel) statusSel.addEventListener('change', updateClassificatieOpties);
  }, 50);
}

function updateClassificatieOpties() {
  const status = document.getElementById('frm-leveringsstatus').value;
  const sel = document.getElementById('frm-leveringsstatusClassificatie');
  sel.innerHTML = '';
  if (!status) { sel.innerHTML = '<option value="">— Selecteer eerst leveringsstatus —</option>'; return; }
  const opties = classificatiesVoorStatus(status);
  if (!opties) {
    sel.innerHTML = '<option value="">Geen classificatie bij deze status</option>';
    sel.removeAttribute('required');
    return;
  }
  sel.setAttribute('required', '');
  sel.innerHTML = '<option value="">— Selecteer classificatie —</option>';
  opties.forEach(o => { sel.innerHTML += `<option value="${o.value}">${o.label}</option>`; });
}

window.autofillUitstelperiode = function() {
  const el = (id) => document.getElementById('frm-'+id);
  if(el('ingangsdatum')) el('ingangsdatum').value = new Date().toISOString().substring(0,10);
  if(el('reden')) el('reden').value = '18'; // Aanbieder kan nog niet
  if(el('leveringsstatus')) { el('leveringsstatus').value = '7'; updateClassificatieOpties(); }
  // LRI0003: classificatie direct na updateClassificatieOpties (synchroon)
  if(el('leveringsstatusClassificatie')) el('leveringsstatusClassificatie').value = '09';
};

window.submitUitstelperiode = function(zaLeveringId) {
  const ingangsdatum = document.getElementById('frm-ingangsdatum').value;
  const reden = document.getElementById('frm-reden').value;
  const leveringsstatus = document.getElementById('frm-leveringsstatus').value;
  const leveringsstatusClassificatie = document.getElementById('frm-leveringsstatusClassificatie').value;
  const einddatum = document.getElementById('frm-einddatum').value || null;
  const vaststellingMoment = document.getElementById('frm-vaststellingMoment').value;

  const fouten = [];
  if (!ingangsdatum) fouten.push('Ingangsdatum is verplicht');
  if (!reden) fouten.push('Reden uitstel is verplicht');
  if (!leveringsstatus) fouten.push('Leveringsstatus is verplicht');
  if (leveringsstatus && classificatieVerplicht(leveringsstatus)) {
    if (!leveringsstatusClassificatie) fouten.push('LRI0003: Classificatie is verplicht bij deze leveringsstatus');
    else {
      const toegestaan = classificatiesVoorStatus(leveringsstatus);
      if (toegestaan && !toegestaan.some(o => o.value === leveringsstatusClassificatie)) {
        fouten.push(`LRI0003: Classificatie "${leveringsstatusClassificatie}" is niet toegestaan bij leveringsstatus "${leveringsstatus}"`);
      }
    }
  }

  if (fouten.length) { document.getElementById('frm-fout').innerHTML = foutBericht(fouten.join('<br>')); return; }

  api(`/api/clienten/${state.activeDossierClient}/uitstelperiode`, {
    method: 'POST',
    body: JSON.stringify({ zaLeveringId, ingangsdatum, vaststellingMoment, reden, leveringsstatus, leveringsstatusClassificatie, einddatum }),
  }).then(r => {
    if (r.success) { sluitModal(); openDossier(state.activeDossierClient); }
    else document.getElementById('frm-fout').innerHTML = foutBericht(r.error);
  }).catch(e => document.getElementById('frm-fout').innerHTML = foutBericht(e.message));
};

// ── AFSTEL ──
function openAfstelForm(lev) {
  if (lev._afstel) { alert('Er is al een afstel voor deze levering. Afstel kan niet gewijzigd worden.'); return; }
  const vandaag = new Date().toISOString().substring(0,10);
  const nu = new Date().toISOString().substring(0,19);
  const h = `
    <div style="display:flex;justify-content:flex-end;margin-bottom:10px">
      <button class="btn btn-ghost" onclick="autofillAfstel()">🧪 Vul testdata</button>
    </div>
    <div id="frm-fout"></div>
    <div class="form-grid">
      ${fieldHtml('Afsteldatum', 'afsteldatum', 'date', {required:true, value:vandaag})}
      ${fieldHtml('Vaststelling moment', 'vaststellingMoment', 'readonly', {value:nu})}
      ${fieldHtml('Reden afstel (COD1007)', 'reden', 'select', {lijst:'redenAfstelLevering', required:true})}
      ${fieldHtml('Aanbieder bestemming (AGB)', 'aanbiederBestemming', 'text', {max:8, placeholder:'AGB-code (8 cijfers)', hint:'LRB0041: Verplicht bij overdracht toewijzing (reden 21)'})}
    </div>
    <div class="form-actions">
      <button class="btn btn-outline" onclick="sluitModal()">Annuleren</button>
      <button class="btn btn-primary" onclick="submitAfstel('${lev.za_levering_id}')">Opslaan</button>
    </div>`;
  openModal('Afstel registreren', h);
}

window.autofillAfstel = function() {
  const el = (id) => document.getElementById('frm-'+id);
  if(el('afsteldatum')) el('afsteldatum').value = new Date().toISOString().substring(0,10);
  if(el('reden')) el('reden').value = '12';
};

window.submitAfstel = function(zaLeveringId) {
  const afsteldatum = document.getElementById('frm-afsteldatum').value;
  const reden = document.getElementById('frm-reden').value;
  const aanbiederBestemming = document.getElementById('frm-aanbiederBestemming').value || null;
  const vaststellingMoment = document.getElementById('frm-vaststellingMoment').value;

  const fouten = [];
  if (!afsteldatum) fouten.push('Afsteldatum is verplicht');
  if (!reden) fouten.push('Reden afstel is verplicht');
  if (reden === '21' && !aanbiederBestemming) fouten.push('LRB0041: Aanbieder bestemming is verplicht bij overdracht toewijzing');
  if (aanbiederBestemming && !/^\d{8}$/.test(aanbiederBestemming)) fouten.push('AGB-code moet 8 cijfers zijn');

  if (fouten.length) { document.getElementById('frm-fout').innerHTML = foutBericht(fouten.join('<br>')); return; }

  api(`/api/clienten/${state.activeDossierClient}/afstel`, {
    method: 'POST',
    body: JSON.stringify({ zaLeveringId, afsteldatum, vaststellingMoment, reden, aanbiederBestemming }),
  }).then(r => {
    if (r.success) { sluitModal(); openDossier(state.activeDossierClient); }
    else document.getElementById('frm-fout').innerHTML = foutBericht(r.error);
  }).catch(e => document.getElementById('frm-fout').innerHTML = foutBericht(e.message));
};

// ── VERZOEK ──
// ═══════════════════════════════════════════════════════════════════════════
// VERZOEK-WIZARD (Multi-stap)
//
// Stap 1: Verzoek-header (leveringsvorm → conditionele velden)
// Stap 2: VerzoekAanbieders (1..n repeater)
// Stap 3: Bevestiging + submit
//
// Geraadpleegde bronnen:
//   LRB0051: alleen regiehouder mag verzoek indienen
//   LRG0024: leveringsvorm moet passen bij regierol (bij meerdere regiehouders)
//   LRG0025-0037: verzoek veldvalidaties
//   LRG0038-0042: verzoekaanbieder veldvalidaties
//   LRI0005: regiehouder-vlag logica
//   LRB0056: verzoek is immutable
//   Codelijsten: COD163, COD165, COD260, COD578, COD1008, COD1009, COD1010
// ═══════════════════════════════════════════════════════════════════════════

// Wizard state (per sessie)
let _wizState = { stap: 1, verzoek: {}, aanbieders: [{}], regieInfo: null, zaLeveringId: null };

function openVerzoekForm(lev) {
  _wizState = {
    stap: 1,
    verzoek: { verzoekdatum: new Date().toISOString().substring(0,10) },
    aanbieders: [{ aanbieder: state.agbCode || '', toewijzingIngangsdatum: new Date().toISOString().substring(0,10), toewijzingPercentage: '10000', regiehouder: '' }],
    regieInfo: null,
    zaLeveringId: lev.za_levering_id,
  };

  // LRB0051: Haal regiehouder-info op voordat de wizard opent
  api(`/api/clienten/${state.activeDossierClient}/regiehouder-info?peildatum=${_wizState.verzoek.verzoekdatum}`)
    .then(r => {
      if (r.success) {
        _wizState.regieInfo = r.data;
        if (!r.data.isRegiehouder) {
          openModal('Verzoek niet mogelijk', `
            <div class="msg msg-warn">LRB0051: U bent op dit moment geen regiehouder voor deze cliënt. Alleen een regiehouder (dossierhouder of coördinator zorg thuis) mag een verzoek indienen.</div>
            <div class="form-actions"><button class="btn btn-outline" onclick="sluitModal()">Sluiten</button></div>`, false);
          return;
        }
        renderWizardStap();
      } else {
        openModal('Fout', `<div class="msg msg-err">${r.error || 'Kan regiehouder-info niet ophalen'}</div>
          <div class="form-actions"><button class="btn btn-outline" onclick="sluitModal()">Sluiten</button></div>`, false);
      }
    })
    .catch(e => {
      openModal('Fout', `<div class="msg msg-err">${e.message}</div>
        <div class="form-actions"><button class="btn btn-outline" onclick="sluitModal()">Sluiten</button></div>`, false);
    });
}

function renderWizardStap() {
  switch (_wizState.stap) {
    case 1: return renderWizardStap1();
    case 2: return renderWizardStap2();
    case 3: return renderWizardStap3();
  }
}

// ── Stap 1: Verzoek-header ──
function renderWizardStap1() {
  const v = _wizState.verzoek;
  const ri = _wizState.regieInfo;
  const toegestaan = ri?.toegestaanLeveringsvormen || ['4','5','7','8'];

  // Beperk leveringsvorm-opties op basis van LRG0024
  const lvOpties = clOpties('leveringsvorm').filter(o =>
    o.value === '' || toegestaan.includes(o.value)
  );

  let h = `
    <div style="display:flex;align-items:center;justify-content:center;gap:0;margin-bottom:16px">
      <span style="width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;background:var(--primary);color:#fff">1</span>
      <span style="width:40px;height:2px;background:var(--border)"></span>
      <span style="width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;background:var(--bg);color:var(--text-light);border:2px solid var(--border)">2</span>
      <span style="width:40px;height:2px;background:var(--border)"></span>
      <span style="width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;background:var(--bg);color:var(--text-light);border:2px solid var(--border)">3</span>
    </div>
    <div class="msg msg-info" style="font-size:.78rem;margin-bottom:12px">
      Stap 1/3 — Verzoek-header · LRB0056: Verzoek is na registratie niet wijzigbaar.
      ${ri?.meerdereRegiehouders ? '<br>LRG0024: Leveringsvorm beperkt op basis van uw regierol.' : ''}
    </div>
    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
      <button class="btn btn-ghost" onclick="autofillVerzoekStap1()">🧪 Testdata</button>
    </div>
    <div id="frm-fout"></div>
    <div class="form-grid">
      ${fieldHtml('Verzoekdatum', 'verzoekdatum', 'date', {required:true, value:v.verzoekdatum})}
      ${fieldHtml('Product (ZZP — COD163)', 'product', 'select', {lijst:'zzpCode', required:true, value:v.product})}
      ${fieldHtml('Soort toewijzing (COD165)', 'toewijzingSoort', 'select', {lijst:'soortToewijzing', required:true, value:v.toewijzingSoort})}
      <div class="field"><label>Leveringsvorm (COD578) <span class="req">*</span>
        <div class="hint">LRG0027: PGB/VKB niet toegestaan${ri?.meerdereRegiehouders ? ' · LRG0024: beperkt op regierol' : ''}</div>
      </label>
        <select name="leveringsvorm" id="frm-leveringsvorm" required onchange="wizLeveringsvormChange()">
          <option value="">— Selecteer —</option>
          ${lvOpties.filter(o=>o.value).map(o => `<option value="${o.value}"${o.value===v.leveringsvorm?' selected':''}>${o.label}</option>`).join('')}
        </select>
      </div>
    </div>
    <div id="wiz-conditioneel">${renderConditioneleVelden(v.leveringsvorm, v)}</div>
    <div class="form-actions">
      <button class="btn btn-outline" onclick="sluitModal()">Annuleren</button>
      <button class="btn btn-primary" onclick="wizStap1Volgende()">Volgende →</button>
    </div>`;
  openModal('Verzoek registreren — Stap 1', h, true);
}

// Conditionele velden op basis van leveringsvorm
function renderConditioneleVelden(lv, v) {
  if (!lv) return '';
  v = v || {};
  let h = '<div class="form-section" style="margin-top:12px">Aanvullende velden</div><div class="form-grid">';

  if (lv === '8') {
    // DTV: eenheid, volume, frequentie, doelmatig, verantwoord verplicht
    h += fieldHtml('Eenheid (COD1008)', 'eenheid', 'select', {lijst:'eenheid', required:true, value:v.eenheid,
      hint:'LRG0032: Verplicht bij DTV'});
    h += fieldHtml('Volume', 'volume', 'select', {lijst:'_dtvVolume', required:true, value:v.volume ? String(v.volume) : '',
      hint:'LRG0031: 3.5 / 4.0 / 4.5 bij Etmaal'});
    h += fieldHtml('Frequentie (COD1009)', 'frequentie', 'select', {lijst:'frequentie', required:true, value:v.frequentie,
      hint:'LRG0034: P1W bij Etmaal'});
    h += fieldHtml('Doelmatig (COD260)', 'doelmatig', 'select', {lijst:'jaNee', required:true, value:v.doelmatig,
      hint:'LRG0035: Verplicht bij MPT/DTV'});
    h += fieldHtml('Verantwoord (COD260)', 'verantwoord', 'select', {lijst:'jaNee', required:true, value:v.verantwoord,
      hint:'LRG0037: Verplicht bij MPT/DTV'});
    h += `<div id="wiz-toeslagreden">${renderToeslagveld(v)}</div>`;
  } else if (lv === '7') {
    // MPT: doelmatig, verantwoord verplicht; eenheid/volume/frequentie leeg
    h += fieldHtml('Doelmatig (COD260)', 'doelmatig', 'select', {lijst:'jaNee', required:true, value:v.doelmatig,
      hint:'LRG0035: Verplicht bij MPT/DTV'});
    h += fieldHtml('Verantwoord (COD260)', 'verantwoord', 'select', {lijst:'jaNee', required:true, value:v.verantwoord,
      hint:'LRG0037: Verplicht bij MPT/DTV'});
    h += `<div id="wiz-toeslagreden">${renderToeslagveld(v)}</div>`;
  } else {
    // Verblijf (4), VPT (5): geen aanvullende velden
    h += '<div class="field" style="grid-column:1/-1;color:var(--text-light);font-size:.8rem">Geen aanvullende velden voor deze leveringsvorm.</div>';
  }
  h += '</div>';
  return h;
}

function renderToeslagveld(v) {
  if (v.doelmatig === '2') {
    return fieldHtml('Toeslagreden (COD1010)', 'toeslagreden', 'select', {lijst:'toeslagreden', required:true, value:v.toeslagreden,
      hint:'LRG0036: Verplicht als doelmatig = Nee'});
  }
  return '';
}

window.wizLeveringsvormChange = function() {
  const lv = document.getElementById('frm-leveringsvorm')?.value;
  const el = document.getElementById('wiz-conditioneel');
  if (el) el.innerHTML = renderConditioneleVelden(lv, _wizState.verzoek);
};

// Doelmatig change → toeslagreden tonen/verbergen
document.addEventListener('change', function(e) {
  if (e.target?.id === 'frm-doelmatig') {
    const el = document.getElementById('wiz-toeslagreden');
    if (el) el.innerHTML = renderToeslagveld({ doelmatig: e.target.value, toeslagreden: _wizState.verzoek.toeslagreden });
  }
});

// DTV volume helper: custom codelijst
if (typeof CL !== 'undefined' && !CL._dtvVolume) {
  CL._dtvVolume = [
    { value: '3.5', label: '3.5 etmalen' },
    { value: '4.0', label: '4.0 etmalen' },
    { value: '4.5', label: '4.5 etmalen' },
  ];
}

window.autofillVerzoekStap1 = function() {
  const el = (id) => document.getElementById('frm-'+id);
  if (el('verzoekdatum')) el('verzoekdatum').value = new Date().toISOString().substring(0,10);
  if (el('product')) el('product').value = '751';
  if (el('toewijzingSoort')) el('toewijzingSoort').value = '1';
  if (el('leveringsvorm')) { el('leveringsvorm').value = '7'; wizLeveringsvormChange(); }
  // LRG0035: doelmatig/verantwoord direct na wizLeveringsvormChange (synchroon)
  if (el('doelmatig')) el('doelmatig').value = '1';
  if (el('verantwoord')) el('verantwoord').value = '1';
};

function leesStap1Velden() {
  const val = (id) => document.getElementById('frm-'+id)?.value || null;
  return {
    verzoekdatum: val('verzoekdatum'),
    product: val('product'),
    toewijzingSoort: val('toewijzingSoort'),
    leveringsvorm: val('leveringsvorm'),
    volume: val('volume') ? parseFloat(val('volume')) : null,
    eenheid: val('eenheid') || null,
    frequentie: val('frequentie') || null,
    doelmatig: val('doelmatig') || null,
    toeslagreden: val('toeslagreden') || null,
    verantwoord: val('verantwoord') || null,
  };
}

window.wizStap1Volgende = function() {
  const v = leesStap1Velden();
  const fouten = [];
  const vandaag = new Date().toISOString().substring(0,10);

  if (!v.verzoekdatum) fouten.push('Verzoekdatum is verplicht');
  else if (v.verzoekdatum > vandaag) fouten.push('LRG0025: Verzoekdatum mag niet in de toekomst liggen');
  if (!v.product) fouten.push('Product (ZZP) is verplicht');
  if (!v.toewijzingSoort) fouten.push('Soort toewijzing is verplicht');
  if (v.toewijzingSoort === '5') fouten.push('LRG0026: Soort Administratief (5) is niet toegestaan');
  if (!v.leveringsvorm) fouten.push('Leveringsvorm is verplicht');

  // Conditionele validatie
  const lv = v.leveringsvorm;
  if (lv === '8') {
    if (!v.eenheid) fouten.push('LRG0032: Eenheid is verplicht bij DTV');
    if (v.eenheid && !v.volume) fouten.push('LRG0030: Volume is verplicht als eenheid gevuld');
    if (v.eenheid === '14' && v.volume && !['3.5','4','4.0','4.5'].includes(String(v.volume))) {
      fouten.push('LRG0031: Volume moet 3.5, 4.0 of 4.5 zijn bij Etmaal');
    }
    if (v.eenheid && !v.frequentie) fouten.push('LRG0033: Frequentie is verplicht als eenheid gevuld');
    if (v.eenheid === '14' && v.frequentie && v.frequentie !== 'P1W') {
      fouten.push('LRG0034: Frequentie moet P1W zijn bij Etmaal');
    }
    if (!v.doelmatig) fouten.push('LRG0035: Doelmatig is verplicht bij DTV');
    if (!v.verantwoord) fouten.push('LRG0037: Verantwoord is verplicht bij DTV');
  } else if (lv === '7') {
    if (!v.doelmatig) fouten.push('LRG0035: Doelmatig is verplicht bij MPT');
    if (!v.verantwoord) fouten.push('LRG0037: Verantwoord is verplicht bij MPT');
  }
  if (v.doelmatig === '2' && !v.toeslagreden) fouten.push('LRG0036: Toeslagreden verplicht als doelmatig = Nee');

  if (fouten.length) {
    document.getElementById('frm-fout').innerHTML = foutBericht(fouten.join('<br>'));
    return;
  }

  _wizState.verzoek = v;
  _wizState.stap = 2;
  renderWizardStap();
};

// ── Stap 2: VerzoekAanbieders (repeater) ──
function renderWizardStap2() {
  const v = _wizState.verzoek;
  const lv = v.leveringsvorm;
  const needsOpname = lv === '4' || lv === '8'; // LRG0042

  let h = `
    <div style="display:flex;align-items:center;justify-content:center;gap:0;margin-bottom:16px">
      <span style="width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;background:var(--success);color:#fff">✓</span>
      <span style="width:40px;height:2px;background:var(--success)"></span>
      <span style="width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;background:var(--primary);color:#fff">2</span>
      <span style="width:40px;height:2px;background:var(--border)"></span>
      <span style="width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;background:var(--bg);color:var(--text-light);border:2px solid var(--border)">3</span>
    </div>
    <div class="msg msg-info" style="font-size:.78rem;margin-bottom:12px">
      Stap 2/3 — Verzoekaanbieders · ${cl('leveringsvorm', lv)} · Minimaal 1 aanbieder verplicht.
      ${needsOpname ? '<br>LRG0042: Opname is verplicht bij Verblijf/DTV.' : ''}
      <br>LRI0005: Regiehouder=Ja alleen als aanbieder op ingangsdatum regiehouder is/wordt én regierol past bij leveringsvorm.
    </div>
    <div id="frm-fout"></div>
    <div id="wiz-va-container">`;

  _wizState.aanbieders.forEach((va, i) => {
    h += renderVaBlock(i, va, lv, needsOpname);
  });

  h += `</div>
    <div style="margin:12px 0">
      <button class="btn btn-ghost" onclick="wizVoegVaToe()">+ Aanbieder toevoegen</button>
    </div>
    <div class="form-actions">
      <button class="btn btn-outline" onclick="wizTerug(1)">← Terug</button>
      <button class="btn btn-ghost" onclick="autofillVerzoekStap2()">🧪 Testdata</button>
      <button class="btn btn-primary" onclick="wizStap2Volgende()">Volgende →</button>
    </div>`;
  openModal('Verzoek registreren — Stap 2', h, true);
}

function renderVaBlock(idx, va, lv, needsOpname) {
  const prefix = `va${idx}_`;
  const n = idx + 1;
  const vandaag = new Date().toISOString().substring(0,10);
  let h = `
    <div class="va-block" data-va-idx="${idx}" style="border:1px solid var(--border);border-radius:8px;padding:12px;margin-bottom:12px;position:relative">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span class="form-section" style="margin:0">Aanbieder ${n}</span>
        ${idx > 0 ? `<button class="btn btn-ghost" style="color:var(--error);font-size:.8rem" onclick="wizVerwijderVa(${idx})">✕ Verwijder</button>` : ''}
      </div>
      <div class="form-grid">
        ${fieldHtml('Aanbieder (AGB)', prefix+'aanbieder', 'text', {required:true, max:8, placeholder:'8-cijferige AGB-code', value:va.aanbieder||''})}
        ${fieldHtml('Toewijzing ingangsdatum', prefix+'ingangsdatum', 'date', {required:true, value:va.toewijzingIngangsdatum||vandaag})}
        ${fieldHtml('Toewijzing einddatum', prefix+'einddatum', 'date', {value:va.toewijzingEinddatum||''})}
        ${fieldHtml('Toewijzing percentage', prefix+'percentage', 'number', {required:true, value:va.toewijzingPercentage||'10000', hint:'In honderdste procenten (10000 = 100%)'})}
        ${needsOpname ? fieldHtml('Opname (COD260)', prefix+'opname', 'select', {lijst:'jaNee', required:true, value:va.opname||'', hint:'LRG0042: Verplicht bij Verblijf/DTV'}) : ''}
        ${fieldHtml('Regiehouder (COD260)', prefix+'regiehouder', 'select', {lijst:'jaNee', required:true, value:va.regiehouder||'', hint:'LRI0005: Ja als aanbieder op ingangsdatum regiehouder is/wordt voor deze leveringsvorm'})}
      </div>
    </div>`;
  return h;
}

window.wizVoegVaToe = function() {
  leesStap2Velden(); // bewaar huidige input
  _wizState.aanbieders.push({ aanbieder: '', toewijzingIngangsdatum: new Date().toISOString().substring(0,10), toewijzingPercentage: '10000', regiehouder: '' });
  renderWizardStap2();
};

window.wizVerwijderVa = function(idx) {
  leesStap2Velden();
  _wizState.aanbieders.splice(idx, 1);
  renderWizardStap2();
};

window.autofillVerzoekStap2 = function() {
  const el = (id) => document.getElementById('frm-'+id);
  const prefix = 'va0_';
  if (el(prefix+'aanbieder')) el(prefix+'aanbieder').value = state.agbCode || '12345678';
  if (el(prefix+'ingangsdatum')) el(prefix+'ingangsdatum').value = new Date().toISOString().substring(0,10);
  if (el(prefix+'percentage')) el(prefix+'percentage').value = '10000';
  if (el(prefix+'regiehouder')) el(prefix+'regiehouder').value = '1';
  const lv = _wizState.verzoek.leveringsvorm;
  if ((lv === '4' || lv === '8') && el(prefix+'opname')) el(prefix+'opname').value = '1';
};

function leesStap2Velden() {
  const lv = _wizState.verzoek.leveringsvorm;
  const needsOpname = lv === '4' || lv === '8';
  _wizState.aanbieders = _wizState.aanbieders.map((va, i) => {
    const val = (field) => document.getElementById(`frm-va${i}_${field}`)?.value || null;
    return {
      aanbieder: val('aanbieder') || va.aanbieder,
      toewijzingIngangsdatum: val('ingangsdatum') || va.toewijzingIngangsdatum,
      toewijzingEinddatum: val('einddatum') || va.toewijzingEinddatum || null,
      toewijzingPercentage: val('percentage') || va.toewijzingPercentage,
      opname: needsOpname ? (val('opname') || va.opname || null) : null,
      regiehouder: val('regiehouder') || va.regiehouder,
    };
  });
}

window.wizStap2Volgende = function() {
  leesStap2Velden();
  const fouten = [];
  const lv = _wizState.verzoek.leveringsvorm;
  const needsOpname = lv === '4' || lv === '8';

  _wizState.aanbieders.forEach((va, i) => {
    const p = `Aanbieder ${i+1}`;
    if (!va.aanbieder || !/^\d{8}$/.test(va.aanbieder)) fouten.push(`${p}: AGB-code moet 8 cijfers zijn`);
    if (!va.toewijzingIngangsdatum) fouten.push(`${p}: Ingangsdatum is verplicht`);
    if (va.toewijzingEinddatum && va.toewijzingIngangsdatum && va.toewijzingEinddatum < va.toewijzingIngangsdatum) {
      fouten.push(`${p} LRG0040: Einddatum moet ≥ ingangsdatum zijn`);
    }
    const pct = parseInt(va.toewijzingPercentage);
    if (isNaN(pct)) fouten.push(`${p}: Percentage is verplicht`);
    else if (pct % 100 !== 0) fouten.push(`${p} LRG0041: Percentage moet in hele procenten (veelvoud van 100) zijn`);
    if (!va.regiehouder) fouten.push(`${p}: Regiehouder (ja/nee) is verplicht`);
    if (needsOpname && !va.opname) fouten.push(`${p} LRG0042: Opname is verplicht bij ${cl('leveringsvorm',lv)}`);
    if (!needsOpname && va.opname) fouten.push(`${p} LRG0042: Opname moet leeg zijn bij ${cl('leveringsvorm',lv)}`);
  });

  // LRG0028: Bij Verblijf max 1 opname=Ja per toewijzingIngangsdatum
  if (lv === '4') {
    const perDatum = {};
    _wizState.aanbieders.forEach(va => {
      const d = va.toewijzingIngangsdatum;
      if (va.opname === '1') { perDatum[d] = (perDatum[d] || 0) + 1; }
    });
    Object.entries(perDatum).forEach(([d, n]) => {
      if (n > 1) fouten.push(`LRG0028: Bij Verblijf maximaal 1 aanbieder met opname=Ja per ingangsdatum (${d}: ${n}×)`);
    });
  }

  // LRG0038: Periodes voor dezelfde aanbieder mogen niet overlappen
  const perAanbieder = {};
  _wizState.aanbieders.forEach((va, i) => {
    if (!va.aanbieder) return;
    if (!perAanbieder[va.aanbieder]) perAanbieder[va.aanbieder] = [];
    perAanbieder[va.aanbieder].push({ i, van: va.toewijzingIngangsdatum, tot: va.toewijzingEinddatum || '9999-12-31' });
  });
  Object.entries(perAanbieder).forEach(([agb, periodes]) => {
    for (let a = 0; a < periodes.length; a++) {
      for (let b = a + 1; b < periodes.length; b++) {
        if (periodes[a].van <= periodes[b].tot && periodes[b].van <= periodes[a].tot) {
          fouten.push(`LRG0038: Aanbieder ${agb} heeft overlappende periodes (aanbieder ${periodes[a].i+1} en ${periodes[b].i+1})`);
        }
      }
    }
  });

  if (fouten.length) {
    document.getElementById('frm-fout').innerHTML = foutBericht(fouten.join('<br>'));
    return;
  }

  _wizState.stap = 3;
  renderWizardStap();
};

// ── Stap 3: Bevestiging ──
function renderWizardStap3() {
  const v = _wizState.verzoek;
  const ip = (l, val) => `<div class="info-pair"><div class="ip-label">${l}</div><div class="ip-value">${val||'—'}</div></div>`;

  let h = `
    <div style="display:flex;align-items:center;justify-content:center;gap:0;margin-bottom:16px">
      <span style="width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;background:var(--success);color:#fff">✓</span>
      <span style="width:40px;height:2px;background:var(--success)"></span>
      <span style="width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;background:var(--success);color:#fff">✓</span>
      <span style="width:40px;height:2px;background:var(--success)"></span>
      <span style="width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;background:var(--primary);color:#fff">3</span>
    </div>
    <div class="msg msg-warn" style="font-size:.78rem;margin-bottom:12px">
      Stap 3/3 — Controleer en bevestig · LRB0056: Na opslaan is het verzoek NIET meer te wijzigen.
    </div>
    <h4 style="font-size:13px;font-weight:600;margin:0 0 8px">Verzoek</h4>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px">
      ${ip('Verzoekdatum', datum(v.verzoekdatum))}
      ${ip('Product', cl('zzpCode', v.product))}
      ${ip('Soort toewijzing', cl('soortToewijzing', v.toewijzingSoort))}
      ${ip('Leveringsvorm', cl('leveringsvorm', v.leveringsvorm))}
      ${v.eenheid ? ip('Eenheid', cl('eenheid', v.eenheid)) : ''}
      ${v.volume ? ip('Volume', v.volume) : ''}
      ${v.frequentie ? ip('Frequentie', cl('frequentie', v.frequentie)) : ''}
      ${v.doelmatig ? ip('Doelmatig', cl('jaNee', v.doelmatig)) : ''}
      ${v.verantwoord ? ip('Verantwoord', cl('jaNee', v.verantwoord)) : ''}
      ${v.toeslagreden ? ip('Toeslagreden', cl('toeslagreden', v.toeslagreden)) : ''}
    </div>
    <h4 style="font-size:13px;font-weight:600;margin:0 0 8px;border-top:1px solid var(--border);padding-top:12px">Verzoekaanbieders (${_wizState.aanbieders.length})</h4>
    <table style="width:100%;font-size:12px;border-collapse:collapse">
      <thead><tr style="text-align:left;border-bottom:1px solid var(--border)">
        <th style="padding:4px 8px">#</th>
        <th style="padding:4px 8px">Aanbieder</th>
        <th style="padding:4px 8px">Ingang</th>
        <th style="padding:4px 8px">Einde</th>
        <th style="padding:4px 8px">%</th>
        ${(v.leveringsvorm==='4'||v.leveringsvorm==='8') ? '<th style="padding:4px 8px">Opname</th>' : ''}
        <th style="padding:4px 8px">Regie</th>
      </tr></thead><tbody>`;

  _wizState.aanbieders.forEach((va, i) => {
    h += `<tr style="border-bottom:1px solid var(--border-light)">
      <td style="padding:4px 8px">${i+1}</td>
      <td style="padding:4px 8px;font-family:monospace">${va.aanbieder}</td>
      <td style="padding:4px 8px">${datum(va.toewijzingIngangsdatum)}</td>
      <td style="padding:4px 8px">${datum(va.toewijzingEinddatum)}</td>
      <td style="padding:4px 8px">${(parseInt(va.toewijzingPercentage)/100).toFixed(0)}%</td>
      ${(v.leveringsvorm==='4'||v.leveringsvorm==='8') ? `<td style="padding:4px 8px">${cl('jaNee',va.opname)}</td>` : ''}
      <td style="padding:4px 8px">${cl('jaNee',va.regiehouder)}</td>
    </tr>`;
  });

  h += `</tbody></table>
    <div id="frm-fout" style="margin-top:12px"></div>
    <div class="form-actions">
      <button class="btn btn-outline" onclick="wizTerug(2)">← Terug</button>
      <button class="btn btn-primary" id="wiz-submit-btn" onclick="wizSubmit()">✓ Verzoek indienen</button>
    </div>`;
  openModal('Verzoek registreren — Bevestiging', h, true);
}

window.wizTerug = function(stap) {
  if (_wizState.stap === 2) leesStap2Velden();
  _wizState.stap = stap;
  renderWizardStap();
};

window.wizSubmit = function() {
  const btn = document.getElementById('wiz-submit-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Bezig…'; }

  const v = _wizState.verzoek;
  const body = {
    zaLeveringId: _wizState.zaLeveringId,
    verzoekdatum: v.verzoekdatum,
    product: v.product,
    toewijzingSoort: v.toewijzingSoort,
    leveringsvorm: v.leveringsvorm,
    volume: v.volume,
    eenheid: v.eenheid,
    frequentie: v.frequentie,
    doelmatig: v.doelmatig,
    toeslagreden: v.toeslagreden,
    verantwoord: v.verantwoord,
    verzoekaanbieders: _wizState.aanbieders.map(va => ({
      aanbieder: va.aanbieder,
      toewijzingIngangsdatum: va.toewijzingIngangsdatum,
      toewijzingEinddatum: va.toewijzingEinddatum || null,
      toewijzingPercentage: parseInt(va.toewijzingPercentage),
      opname: va.opname || null,
      regiehouder: va.regiehouder,
    })),
  };

  api(`/api/clienten/${state.activeDossierClient}/verzoek`, {
    method: 'POST', body: JSON.stringify(body),
  }).then(r => {
    if (r.success) {
      sluitModal();
      openDossier(state.activeDossierClient);
    } else {
      const foutTekst = r.fouten ? r.fouten.join('<br>') : r.error;
      document.getElementById('frm-fout').innerHTML = foutBericht(foutTekst);
      if (btn) { btn.disabled = false; btn.textContent = '✓ Verzoek indienen'; }
    }
  }).catch(e => {
    document.getElementById('frm-fout').innerHTML = foutBericht(e.message);
    if (btn) { btn.disabled = false; btn.textContent = '✓ Verzoek indienen'; }
  });
};

window.autofillVerzoek = window.autofillVerzoekStap1;
