/* Outside lines (not in our program file) and other species on the phone: search, a page per line, the species
   crossability guide and Ask answers. These lines are never parents in plans; they are here to look things up. */
'use strict';
const XK = ['ontario', 'outside', 'species'];
const XLABEL = ['Ontario code, not in master file', 'Outside our program', 'Different species'];
let XI = null;
function xIndex() {
  if (XI || !D.ext) return XI;
  const c = Object.fromEntries(D.ext.cols.map((k, i) => [k, i]));
  XI = { c, keys: D.ext.rows.map(r => [norm(r[c.name]), r[c.aka] ? String(r[c.aka]).split(/[;,]/).map(norm).filter(Boolean) : []]), by: {} };
  D.ext.rows.forEach((r, i) => { const k = norm(r[c.name]); if (k.length >= 3 && !(k in XI.by)) XI.by[k] = i; });
  return XI;
}
function X(i) { const I = xIndex(), r = D.ext.rows[i], c = I.c; const o = {}; for (const k in c) o[k] = r[c[k]]; o.i = i; o.species = D.ext.species[o.sp]; o.kindName = XK[o.kind]; return o; }
function xSearch(q, limit = 40, kind = -1) {
  if (!xIndex()) return [];
  const nq = norm(q), out = [];
  for (let i = 0; i < D.ext.rows.length; i++) {
    if (kind >= 0 && D.ext.rows[i][XI.c.kind] !== kind) continue;
    let s = 0;
    if (!nq) s = 1;
    else { const [n, ak] = XI.keys[i]; if (n === nq) s = 100; else if (n.startsWith(nq)) s = 60; else if (n.includes(nq)) s = 30; for (const a of ak) if (a.includes(nq)) s = Math.max(s, a === nq ? 90 : 20); }
    if (s) out.push([s, i]);
    if (!nq && out.length >= limit) break;
  }
  out.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  return out.slice(0, limit).map(x => x[1]);
}
const xHref = i => '#/x/' + i;
const xBadge = k => `<span class="xb xb-${XK[k]}">${esc(XLABEL[k])}</span>`;
const spInfo = sp => (D.species && D.species.species[sp]) || null;
const levelTxt = { primary: 'Crosses freely', secondary: 'Crosses directly, with effort', tertiary: 'Only with embryo rescue or a bridge species', none: 'No usable hybrids', unknown: 'Identify the species first' };
const levelTone = { primary: 'good', secondary: 'mid', tertiary: 'mid', none: 'bad', unknown: 'grey' };
function xThumb(x, px = 38, med = false) {
  if (x.photo) return `<img class="sdot" src="seeds/${x.photo}${med ? '_m' : ''}.jpg" width="${px}" height="${px}" alt="" loading="lazy">`;
  const col = (spInfo(x.species) || {}).colour || '#9a917e';
  return `<span class="xdot" style="--sc:${col};width:${px}px;height:${px}px">${x.kind === 2 ? esc(x.species.split(' ')[0][0] + x.species.split(' ')[1][0]) : bean('Unknown')}</span>`;
}
function xItem(i) {
  const x = X(i);
  return `<a class="item xitem xk-${x.kindName}" href="${xHref(i)}">${xThumb(x)}<div style="min-width:0"><div class="nm">${esc(x.name)}</div>
    <div class="sub">${xBadge(x.kind)} ${x.kind === 2 ? `<i>${esc(x.species)}</i> · ` : ''}${esc(x.cls || '')}${x.origin ? ' · ' + esc(x.origin) : ''}</div></div>
    <div class="end">${x.rec ? `<b>${x.rec}</b>records` : ''}</div></a>`;
}
function levelFor(x, ourSpecies = 'Phaseolus vulgaris') {
  if (x.species === ourSpecies) return 'primary';
  const s = spInfo(x.species); if (!s) return 'unknown';
  return (ourSpecies === 'Vigna angularis' ? s.vs_adzuki : s.vs_bean) || 'unknown';
}

VIEWS.x = arg => {
  if (!xIndex()) { location.hash = '#/lines'; return; }
  const x = X(+arg), s = spInfo(x.species) || {};
  const lb = levelFor(x), la = levelFor(x, 'Vigna angularis');
  const row = (k, v) => v == null || v === '' ? '' : `<dt>${k}</dt><dd>${esc(v)}</dd>`;
  $('#main').innerHTML = `<div class="card packet xpacket xk-${x.kindName}">
    ${x.photo ? `<div class="lphoto" style="background-image:url('seeds/${x.photo}_m.jpg')"></div>` : ''}
    <div class="hero">${xThumb(x, 46)}<div style="min-width:0;flex:1"><div class="eyebrow">${esc(x.cls || s.common || x.species)}</div><h1>${esc(x.name)}</h1>${x.aka ? `<div class="aka">also ${esc(x.aka)}</div>` : ''}</div></div>
    <div class="pills">${xBadge(x.kind)} <span class="pill grey"><i>${esc(x.species)}</i></span></div>
    <dl class="facts">${row('Common name', s.common)}${row('Origin', x.origin)}${row('Pedigree', x.ped)}${row('Released', x.release)}${row('Years seen', x.first ? (x.first === x.last ? x.first : x.first + '–' + x.last) : null)}${row('Records in our files', x.rec || null)}${row('Seed panel', x.panel)}
      ${[['100-seed weight', x.sw100, 'g'], ['Days to maturity', x.dap, 'd'], ['Days to flowering', x.flower, 'd'], ['Seed yield', x.yield, 'kg/ha']].filter(v => v[1] != null).map(v => row(v[0] + '*', fmt(v[1]) + ' ' + v[2])).join('')}</dl>
    <p class="small muted">${XLABEL[x.kind]}: never used in crossing plans. *Values from other programs' files (other sites, years and methods), not comparable with our BLUPs.</p></div>
    <div class="card"><h3>Can it be crossed with our lines?</h3>
      <div class="xlv"><span>With our common bean</span><span class="pill ${levelTone[lb]}">${levelTxt[lb]}</span></div>
      ${x.species.startsWith('Vigna') ? `<div class="xlv"><span>With our adzuki lines</span><span class="pill ${levelTone[la]}">${levelTxt[la]}</span></div>` : ''}
      <p><b>${esc(s.cross || '')}</b></p>${s.why_not ? `<p class="small"><b>Why not:</b> ${esc(s.why_not)}</p>` : ''}
      ${(s.how || []).length ? `<details><summary>How</summary><ol class="small">${s.how.map(h => `<li>${esc(h)}</li>`).join('')}</ol></details>` : ''}
      ${(s.benefits || []).length ? `<details><summary>What it can bring</summary><ul class="small">${s.benefits.map(h => `<li>${esc(h)}</li>`).join('')}</ul></details>` : ''}
      ${(s.cautions || []).length ? `<details><summary>Watch out for</summary><ul class="small">${s.cautions.map(h => `<li>${esc(h)}</li>`).join('')}</ul></details>` : ''}
      <a class="btn ghost" href="#/species" style="display:inline-block;margin-top:14px">Species guide</a></div>
    <div class="card"><h3>What would a cross with one of our lines look like?</h3><div class="xrow"><input id="xo" list="xol" placeholder="One of our lines, e.g. OAC Rex" autocomplete="off" autocapitalize="characters"><datalist id="xol"></datalist><button class="btn" id="xgo">Show</button></div><div id="xout"></div></div>
    <p class="small muted" style="padding:0 16px">Outside lines never appear in crossing plans. Ask on the PC to add a cross with them to a crossing block on purpose.</p>`;
  $('#xo').oninput = () => { const q = $('#xo').value; if (q.length < 2) return; $('#xol').innerHTML = searchLines(q, '').slice(0, 12).map(i => `<option value="${esc(L(i).name)}">`).join(''); };
  const go = () => { const ids = searchLines($('#xo').value, ''); if (!ids.length) { $('#xout').innerHTML = '<p class="small">Pick one of our lines.</p>'; return; } $('#xout').innerHTML = xCrossHtml(x, ids[0]); };
  $('#xgo').onclick = go; $('#xo').onkeydown = e => { if (e.key === 'Enter') go(); };
};
function xCrossHtml(x, i) {
  const l = L(i), ours = l.grp === 'Azuki' ? 'Vigna angularis' : 'Phaseolus vulgaris', lv = levelFor(x, ours), P = predMapX(i);
  const rows = [['sw100', x.sw100], ['dap', x.dap], ['yield', x.yield]].filter(([k, v]) => v != null && P[k]).map(([k, v]) => { const p = P[k]; return `<tr><td>${esc(p.t.label)}</td><td class="num">${fmt(p.v)}</td><td class="num">${fmt(v)}</td><td class="num">${fmt((p.v + v) / 2)}</td></tr>`; }).join('');
  const steps = lv === 'primary' || lv === 'secondary' ? [`F1: ${l.name} (female) × ${x.name} (male) in the greenhouse.`, x.cls && l.cls && norm(x.cls).slice(0, 3) === norm(l.cls).slice(0, 3) ? 'Same class: grow a large F2 and select.' : `Different class or origin: backcross to ${l.name} twice (about 87.5% ${l.name}) while keeping the wanted trait.`, 'Then self 2–3 generations and test the best lines in Prelim trials.']
    : lv === 'tertiary' ? ((spInfo(x.species) || {}).how || []) : [];
  return `<div class="xv"><b>${esc(l.name)}</b> × <b>${esc(x.name)}</b><span class="pill ${levelTone[lv]}">${levelTxt[lv]}</span></div>
    ${rows ? `<table class="mini"><thead><tr><th></th><th class="num">${esc(l.name)}</th><th class="num">${esc(x.name)}</th><th class="num">Midparent</th></tr></thead><tbody>${rows}</tbody></table>` : ''}
    ${steps.length ? `<ol class="small">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : `<p class="small">${esc((spInfo(x.species) || {}).why_not || 'These two cannot give usable hybrids.')}</p>`}`;
}
const predMapX = i => Object.fromEntries(predOf(i).map(p => [p.t.k, p]));

VIEWS.species = () => {
  if (!D.species) { location.hash = '#/lines'; return; }
  const cnt = {}; if (D.ext) for (const r of D.ext.rows) { const sp = D.ext.species[r[xIndex().c.sp]]; cnt[sp] = (cnt[sp] || 0) + 1; }
  const SPX = D.species.species, order = ['primary', 'secondary', 'tertiary', 'unknown', 'none'];
  const names = Object.keys(SPX).sort((a, b) => order.indexOf(SPX[a].vs_bean) - order.indexOf(SPX[b].vs_bean));
  $('#main').innerHTML = `<div class="ptitle"><h1>Species guide</h1><p>Can it be crossed with our common bean (or our adzuki lines), how, and what it brings.</p></div>
    ${names.map(n => { const s = SPX[n]; return `<div class="card spc" style="--sc:${s.colour}"><h3><i>${esc(n)}</i> <span class="small muted">${esc(s.common)}</span></h3>
      <div class="xlv"><span>With common bean</span><span class="pill ${levelTone[s.vs_bean] || 'grey'}">${levelTxt[s.vs_bean] || esc(s.level_bean)}</span></div>
      ${n.startsWith('Vigna') ? `<div class="xlv"><span>With adzuki</span><span class="pill ${levelTone[s.vs_adzuki] || 'grey'}">${levelTxt[s.vs_adzuki]}</span></div>` : ''}
      <p class="small"><b>${esc(s.cross)}</b></p>${(s.benefits || []).length ? `<p class="small">Brings: ${esc(s.benefits.join(' '))}</p>` : ''}
      ${cnt[n] ? `<a class="small" href="#/lines" data-sp="${esc(n)}">${cnt[n].toLocaleString()} lines in the directory</a>` : ''}</div>`; }).join('')}
    <div class="card"><h3>Why bring in outside lines?</h3>${D.species.why.map(([t, x]) => `<p class="small"><b>${esc(t)}.</b> ${esc(x)}</p>`).join('')}<h3>Before you cross</h3><ul class="small">${D.species.cautions.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>`;
  document.querySelectorAll('[data-sp]').forEach(a => a.onclick = () => { S.q = ''; LS.set('bean.q', ''); S.grp = '__x'; LS.set('bean.grp', '__x'); });
};

/* Ask: outside line names and species questions */
const SPECIES_WORDS = [['Phaseolus acutifolius', /tepary|acutifolius/], ['Phaseolus lunatus', /\blima\b|lunatus/], ['Phaseolus coccineus', /runner bean|coccineus/], ['Phaseolus dumosus', /year bean|dumosus|polyanthus/],
  ['Vigna umbellata', /rice ?bean|umbellata/], ['Vigna radiata', /\bmung|radiata/], ['Vigna unguiculata', /cowpea|unguiculata/], ['Vigna subterranea', /bambara|subterranea/], ['Vigna angularis', /adzuki|azuki|angularis/],
  ['Pisum sativum', /\bpeas?\b|pisum/], ['Vicia faba', /faba|fava/], ['Cicer arietinum', /chickpea/], ['Lens culinaris', /lentil/]];
function askOutside(q) {
  if (!D.species) return null;
  const ql = q.toLowerCase();
  for (const [sp, re] of SPECIES_WORDS) if (re.test(ql) && /cross|hybrid|breed|combine|compatible|possible|can (we|i)|benefit|why|bring/.test(ql)) {
    const s = D.species.species[sp]; if (!s) continue;
    const adz = sp.startsWith('Vigna') && /adzuki|azuki/.test(ql) && sp !== 'Vigna angularis';
    const lv = adz ? s.vs_adzuki : s.vs_bean;
    return { say: `${s.common}: ${levelTxt[lv]} with ${adz ? 'adzuki' : 'common bean'}. ${s.cross}`,
      html: `<b><i>${esc(sp)}</i> (${esc(s.common)})</b> <span class="pill ${levelTone[lv]}">${levelTxt[lv]}</span><p>${esc(s.cross)}</p>${s.why_not ? `<p class="small">${esc(s.why_not)}</p>` : ''}${(s.how || []).length ? `<ol class="small">${s.how.map(h => `<li>${esc(h)}</li>`).join('')}</ol>` : ''}${(s.benefits || []).length ? `<p class="small">Brings: ${esc(s.benefits.join(' '))}</p>` : ''}<a class="al" href="#/species">Species guide</a>` };
  }
  if (!xIndex()) return null;
  const toks = String(q).split(/\s+(?:and|with|x|×|vs)\s+|[,?]/i).map(s => s.replace(/^(tell me about|what is|who is|cross|can i cross|crossing)\s+/i, '').trim()).filter(Boolean);
  for (const t of toks) {
    const i = XI.by[norm(t)]; if (i == null) continue;
    const x = X(i), ours = linesIn(q);
    if (ours.length && /cross|×| x |with/.test(ql)) return { say: `${L(ours[0]).name} by ${x.name}: ${levelTxt[levelFor(x, L(ours[0]).grp === 'Azuki' ? 'Vigna angularis' : 'Phaseolus vulgaris')]}.`, html: xCrossHtml(x, ours[0]) + `<a class="al" href="${xHref(i)}">${esc(x.name)} page</a>` };
    const s = spInfo(x.species) || {};
    return { say: `${x.name} is ${XLABEL[x.kind].toLowerCase()}, ${s.common || x.species}${x.origin ? ', from ' + x.origin : ''}. With our common bean: ${levelTxt[levelFor(x)]}.`,
      html: `${xThumb(x, 44)} <b>${esc(x.name)}</b> ${xBadge(x.kind)}<p class="small"><i>${esc(x.species)}</i>${x.cls ? ' · ' + esc(x.cls) : ''}${x.origin ? ' · ' + esc(x.origin) : ''}${x.ped ? '<br>Pedigree: ' + esc(x.ped) : ''}</p><p class="small">With our common bean: <b>${levelTxt[levelFor(x)]}</b></p><a class="al" href="${xHref(i)}">Open ${esc(x.name)}</a>` };
  }
  return null;
}
