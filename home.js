/* Phone edition: seed photos, the landing page (same story as the desktop Overview) and the canning ledger,
   which now lives on the landing page and on each line page instead of its own tab. */
'use strict';

const CLASSCOL = { Navy: '#b9b09a', Black: '#1d1a1c', Kidney: '#7d1d2c', Cranberry: '#a3243b', Pinto: '#a07a4a', 'Small red': '#8f2a2a', Azuki: '#6e1f22', Other: '#8a7d66',
  'Other classes': '#cbbfa6', Yellow: '#d6b23e', Otebo: '#d9cfae', 'Great Northern': '#d8cfb6', Kintoki: '#9a2533', Pink: '#c98a83' };
const PROGRAM = 'Dry Bean Breeding and Computational Biology Program';

/* ---------------- seed photos ---------------- */
const seedOf = name => (D && D.seeds && D.seeds[name]) || null;
const seedUrl = (s, med) => `seeds/${s[0]}${med ? '_m' : ''}.jpg`;
function seedImg(name, grp, px = 40, med = false, cls = '') {
  const s = seedOf(name);
  if (!s) return `<span class="sdot none ${cls}" style="width:${px}px;height:${px}px">${bean(grp)}</span>`;
  return `<img class="sdot ${cls}" src="${seedUrl(s, med)}" width="${px}" height="${px}" alt="Seed of ${esc(name)}" data-seed="${esc(name)}" loading="lazy" style="--cc:${CLASSCOL[grp] || '#cbbfa6'}">`;
}
function seedViewer(name) {
  const s = seedOf(name); if (!s) return;
  let box = $('#seedBox');
  if (!box) { document.body.insertAdjacentHTML('beforeend', '<div id="seedBox" class="seedbox" role="dialog" aria-modal="true"></div>'); box = $('#seedBox'); }
  const i = lineIx(name), l = i == null ? null : L(i);
  box.innerHTML = `<div class="sb-in"><img src="${seedUrl(s, true)}" alt="Seed of ${esc(name)}">
    <div class="sb-cap"><div><b>${esc(name)}</b><span>${esc(l ? (l.cls || l.grp) : s[2])}${s[3] ? ' · registered' : ''}</span></div>
    ${l ? `<a class="btn small" href="${lineHref(name)}">Open line</a>` : ''}</div></div>`;
  box.classList.add('open');
  box.onclick = e => { if (e.target === box || e.target.closest('a')) box.classList.remove('open'); };
}
document.addEventListener('click', e => { const t = e.target.closest('[data-seed]'); if (t) { e.preventDefault(); e.stopPropagation(); seedViewer(t.dataset.seed); } }, true);

function countUp(el, to, ms = 1200) {
  const t0 = performance.now(), f = v => Math.round(v).toLocaleString();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = f(to); return; }
  const id = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); el.textContent = f(to * (1 - Math.pow(1 - k, 3))); if (k >= 1) clearInterval(id); }, 30);
  setTimeout(() => { clearInterval(id); el.textContent = f(to); }, ms + 400);
}
function shuffle(a, seed = 7) { a = a.slice(); let s = seed; for (let i = a.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor(s / 233280 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const secH = (t, r = '') => `<div class="sec-h"><h2>${t}</h2>${r ? `<span>${r}</span>` : ''}</div>`;

/* ---------------- small SVG charts ---------------- */
function funnelSvg(rows) {
  rows = rows.filter(r => r[1] > 0); if (!rows.length) return '';
  const mx = Math.max(...rows.map(r => r[1])), W = 340, rh = 30, H = rows.length * rh + 4;
  const col = ['#cbbfa6', '#c9a46b', '#b48d52', '#8f6a3a', '#7d1d2c', '#5d1420', '#2f5d50'];
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Lines by furthest stage">${rows.map((r, k) => {
    const w = 44 + 160 * Math.sqrt(r[1] / mx), x = 234 - w / 2, y = k * rh + 2;
    return `<text x="4" y="${y + 19}" class="fl">${esc(r[0].replace(' (OPCC)', ''))}</text><rect x="${x}" y="${y}" width="${w}" height="${rh - 5}" rx="3" fill="${col[k % col.length]}"/>
      <text x="${234}" y="${y + 17}" text-anchor="middle" class="fv" fill="${k >= 3 ? '#fff' : '#2a221d'}">${r[1].toLocaleString()}</text>`; }).join('')}</svg>`;
}
function areaSvg(byc) {
  const cls = Object.keys(byc).sort((a, b) => byc[b].reduce((s, r) => s + r[1], 0) - byc[a].reduce((s, r) => s + r[1], 0));
  const ys = [...new Set(cls.flatMap(c => byc[c].map(r => r[0])))].sort((a, b) => a - b); if (ys.length < 2) return '';
  const val = Object.fromEntries(cls.map(c => [c, Object.fromEntries(byc[c])]));
  const tot = ys.map(y => cls.reduce((s, c) => s + (val[c][y] || 0), 0)), mx = Math.max(...tot) * 1.05;
  const W = 340, H = 170, l = 30, r = 16, t = 8, b = 20, X = k => l + k * (W - l - r) / (ys.length - 1), Y = v => t + (1 - v / mx) * (H - t - b);
  const base = ys.map(() => 0); let paths = '';
  cls.slice().reverse().forEach(c => {
    const lo = base.slice(); ys.forEach((y, k) => base[k] += val[c][y] || 0);
    paths += `<path d="M${ys.map((y, k) => `${X(k).toFixed(1)},${Y(base[k]).toFixed(1)}`).join('L')}L${ys.map((y, k) => `${X(ys.length - 1 - k).toFixed(1)},${Y(lo[ys.length - 1 - k]).toFixed(1)}`).join('L')}Z" fill="${CLASSCOL[c] || '#a08f74'}" stroke="#fbf8f1" stroke-width=".5"><title>${esc(c)}</title></path>`;
  });
  const tk = [0, mx / 2, mx].map(v => Math.round(v / 1000) * 1000);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Data points by year and class">
    ${tk.map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${l - 3}" y="${Y(v) + 3}" text-anchor="end">${v >= 1000 ? v / 1000 + 'k' : v}</text>`).join('')}
    ${paths}${ys.map((y, k) => k % 3 === 0 || k === ys.length - 1 ? `<text x="${X(k)}" y="${H - 5}" text-anchor="middle">${y}</text>` : '').join('')}</svg>
    <div class="legend">${cls.map(c => `<span><i style="background:${CLASSCOL[c] || '#a08f74'};height:8px"></i>${esc(c)}</span>`).join('')}</div>`;
}
function siteSvg(sm) {
  if (!sm || !sm.length) return '';
  const la = sm.map(s => s.lat), lo = sm.map(s => s.lon), pad = .35;
  const x0 = Math.min(...lo) - pad, x1 = Math.max(...lo) + pad, y0 = Math.min(...la) - pad, y1 = Math.max(...la) + pad;
  const W = 340, k = Math.cos((y0 + y1) / 2 * Math.PI / 180), H = Math.min(260, Math.max(150, W * (y1 - y0) / ((x1 - x0) * k)));
  const X = v => (v - x0) / (x1 - x0) * W, Y = v => (y1 - v) / (y1 - y0) * H, mx = Math.max(...sm.map(s => s.records));
  const top = sm.slice().sort((a, b) => b.records - a.records).slice(0, 6).map(s => s.name);
  return `<svg class="chart sitemap" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trial sites">
    <defs><radialGradient id="sg"><stop offset="0" stop-color="#ff5a70" stop-opacity=".9"/><stop offset="1" stop-color="#c20430" stop-opacity=".35"/></radialGradient></defs>
    <rect width="${W}" height="${H}" rx="8" fill="#1f2a2a"/>
    ${[...Array(6)].map((_, i) => `<line x1="0" x2="${W}" y1="${H * (i + 1) / 7}" y2="${H * (i + 1) / 7}" stroke="#2c3b3a"/><line y1="0" y2="${H}" x1="${W * (i + 1) / 7}" x2="${W * (i + 1) / 7}" stroke="#2c3b3a"/>`).join('')}
    ${sm.map(s => `<circle cx="${X(s.lon)}" cy="${Y(s.lat)}" r="${4 + 18 * Math.sqrt(s.records / mx)}" fill="url(#sg)" stroke="#ff8a9c" stroke-width="1"><title>${esc(s.name)}: ${s.records.toLocaleString()} data points</title></circle>`).join('')}
    ${sm.filter(s => top.includes(s.name)).map(s => `<text x="${X(s.lon) > W - 90 ? X(s.lon) - 8 : X(s.lon) + 6}" y="${Y(s.lat) < 16 ? Y(s.lat) + 22 : Y(s.lat) - 6}" text-anchor="${X(s.lon) > W - 90 ? 'end' : 'start'}" class="sl">${esc(s.name.split(' (')[0].split(',')[0])}</text>`).join('')}</svg>`;
}

/* ---------------- canning ledger (was its own tab) ---------------- */
function canningLedger(full) {
  const M = D.can_meta; const ki = key => M.cols.findIndex(x => x.key === key);
  const isMi = /^(mi_|msu_)/.test(S.canSort || '');
  const src = isMi ? (D.mi || {}) : D.can;
  const ent = Object.keys(src).map(i => ({ i: +i, c: D.can[i] || {}, m: (D.mi || {})[i], l: L(+i) }));
  if (!ent.length) return '<div class="small muted">No canning tests in the data on this phone.</div>';
  const groups = [...new Set(ent.map(e => e.l.grp))].sort((a, b) => ent.filter(e => e.l.grp === b).length - ent.filter(e => e.l.grp === a).length);
  if (!S.canGrp || !groups.includes(S.canGrp)) S.canGrp = groups[0] || '';
  const onlyAcc = LS.get('bean.canAcc', false);
  const rows = ent.filter(e => e.l.grp === S.canGrp && (!onlyAcc || isMi || /^Accepted|^Check/.test(e.c.s || '')) && (!isMi || miGet(e.i, S.canSort) != null));
  const val = (e, key) => isMi ? miGet(e.i, key) : key === 'index' ? e.c.i : (e.c.v || [])[ki(key)];
  const dir = { index: -1, drained: -1, hcs: -1, hard_cook: 1 }[S.canSort] || -1;
  rows.sort((a, b) => { const x = val(a, S.canSort), y = val(b, S.canSort); if (x == null) return 1; if (y == null) return -1; return dir * (x - y); });
  const unit = { index: '', drained: '%', hcs: '', hard_cook: '%' }[S.canSort] || '';
  const miOpts = ((D.mi_meta || {}).cols || []).filter(c => c.better === 'max').map(c => [c.key, c.label + ' (Michigan)']);
  const shown = full ? rows : rows.slice(0, 8);
  return `<div class="chips">${groups.map(g => `<button class="chip ${g === S.canGrp ? 'on' : ''}" data-cg="${esc(g)}">${bean(g)}${esc(g)} <span class="tiny">${ent.filter(e => e.l.grp === g).length}</span></button>`).join('')}</div>
    <div style="display:flex;gap:10px;align-items:center;margin:8px 0">
      <select id="csort" style="flex:1">${[['index', 'Canning index'], ['drained', 'Drained weight'], ['hcs', 'Hydration (HCS)'], ['hard_cook', 'Hard seed after cooking (low first)'], ...miOpts].map(([k, t]) => `<option value="${k}" ${k === S.canSort ? 'selected' : ''}>Sort: ${t}</option>`).join('')}</select>
      <label class="cb" style="margin:0"><input type="checkbox" id="cacc" ${onlyAcc ? 'checked' : ''}>Accepted only</label></div>
    <div class="list">${shown.map((e, n) => { const v = val(e, S.canSort); return `<a class="item" href="${lineHref(e.l.name)}"><span class="rank">${n + 1}</span>${seedImg(e.l.name, e.l.grp, 34)}<div style="min-width:0"><div class="nm">${esc(e.l.name)}</div><div class="sub">${isMi ? `Michigan · ${e.m?.n ? e.m.n + ' season' + (e.m.n === 1 ? '' : 's') : esc(e.m?.b || 'variety rating')}` : `${canStatusPill(e.c.s)} ${e.c.a}✓ ${e.c.r}✗`}${e.l.stage ? ' · ' + esc(e.l.stage) : ''}</div></div>
      <div class="end"><b>${v == null ? '<span class="muted">not tested</span>' : ((S.canSort === 'index' || S.canSort === 'mi_app_vs') && v > 0 ? '+' : '') + fmt(v) + unit}</b>${S.canSort === 'index' && v != null ? 'index' : ''}</div></a>`; }).join('') || '<div class="empty">No lines.</div>'}</div>
    ${!full && rows.length > shown.length ? `<button class="btn ghost more" id="canAll">Show all ${rows.length} ${esc(S.canGrp)} lines</button>` : ''}
    <div class="tiny muted">${esc(isMi ? (D.mi_meta || {}).note || '' : M.note)}</div>`;
}
function wireCanning(el, full) {
  const redraw = f => { el.innerHTML = canningLedger(f); wireCanning(el, f); };
  el.querySelectorAll('[data-cg]').forEach(b => b.onclick = () => { S.canGrp = b.dataset.cg; LS.set('bean.canGrp', S.canGrp); redraw(full); });
  const cs = el.querySelector('#csort'); if (cs) cs.onchange = e => { S.canSort = e.target.value; LS.set('bean.canSort', S.canSort); redraw(full); };
  const ca = el.querySelector('#cacc'); if (ca) ca.onchange = e => { LS.set('bean.canAcc', e.target.checked); redraw(full); };
  const al = el.querySelector('#canAll'); if (al) al.onclick = () => redraw(true);
}

/* ---------------- the landing page ---------------- */
VIEWS.home = arg => {
  const O = D.ov;
  if (!O) { location.hash = '#/lines'; return; }
  const photos = Object.entries(D.seeds || {}).map(([line, s]) => ({ line, s, grp: s[2], reg: s[3], col: s[1] }));
  const reg = photos.filter(p => p.reg), byCls = {};
  photos.forEach(p => (byCls[p.grp] ||= []).push(p)); Object.values(byCls).forEach(a => a.sort((x, y) => y.reg - x.reg));
  const mosaic = shuffle([...reg, ...shuffle(photos.filter(p => !p.reg), 3)].slice(0, 40), 11);
  const pcM = (O.potential_crosses / 1e6).toFixed(2);
  const small = [[O.records_this_year, `data points in ${O.as_of}`], [O.crosses_made, 'crosses made'], [O.trials, 'trials'], [O.sites, 'trial sites'],
    [photos.length, 'seed photos'], [O.canning, 'canning-tested'], [O.genotyped, 'genotyped']];
  const R = O.releases || []; const byY = {}; R.forEach(r => (byY[r.year] ||= []).push(r));
  const P = (O.top_parents || []).slice(0, 8), pmx = P.length ? P[0].n : 1;
  const hsl = h => { const n = parseInt(h.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0; let hh = 0; if (d) hh = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [hh * 60, s, l]; };
  const spec = photos.filter(p => p.col && (p.grp !== 'Navy' || p.reg)).map(p => ({ ...p, h: hsl(p.col) }));
  spec.sort((a, b) => { const ka = a.h[2] < .22 ? 0 : a.h[1] > .22 ? 1 : 2, kb = b.h[2] < .22 ? 0 : b.h[1] > .22 ? 1 : 2; return ka - kb || (ka === 1 ? ((a.h[0] + 30) % 360) - ((b.h[0] + 30) % 360) : a.h[2] - b.h[2]); });
  const TR = ['yield', 'dap', 'harv', 'anth_leaf', 'cbb', 'wm', 'rr'], TRL = { yield: 'Yld', dap: 'DAP', harv: 'Hrv', anth_leaf: 'Anth', cbb: 'CBB', wm: 'WM', rr: 'RR' };
  $('#main').innerHTML = `
  <section class="phero">
    <div class="pmosaic" aria-hidden="true">${mosaic.concat(mosaic).map(p => `<img src="${seedUrl(p.s)}" alt="">`).join('')}</div>
    <div class="pshade"></div>
    <div class="pin">
      <div class="eyebrow gold">${PROGRAM}</div>
      <h1>Every bean, every trial, every cross we could make.</h1>
      <div class="pbig">
        <div><b data-cu="${O.records}">0</b><span>data points</span></div>
        <div><b data-cu="${O.lines}">0</b><span>lines &amp; cultivars</span></div>
        <div class="gold"><b>${pcM}<small>M</small></b><span>potential crosses</span></div>
        <div><b data-cu="${O.classes.length}">0</b><span>market classes</span></div>
      </div>
      <div class="psub">University of Guelph · ${O.years} years of trials since ${O.first_year} · ${O.registered} registered cultivars</div>
    </div>
  </section>
  <div class="pstats">${small.map(([n, k]) => `<div><b data-cu="${n}">0</b><span>${esc(k)}</span></div>`).join('')}</div>

  <a class="askcard" href="#/ask"><span class="askmic"><svg viewBox="0 0 24 24" width="22" height="22"><rect x="9" y="2" width="6" height="12" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg></span>
    <div><b>Ask the records</b><span>Speak or type: “best navy for yield”, “partners for Dynasty”, “compare Mist and Bolt”</span></div><i>›</i></a>
  ${D.fb_meta ? `<a class="askcard fbhome" href="#/notes"><span class="askmic"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h7" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/></svg></span>
    <div><b>Crosses &amp; field-book notes</b><span>${(D.fb_meta.kpis.crosses || 0).toLocaleString()} crosses, ${(D.fb_meta.kpis.notes || 0).toLocaleString()} notes 2019-2026: recurring issues, which parent carries them, colours</span></div><i>›</i></a>` : ''}

  ${secH('The seed room', `${reg.length} registered cultivars · tap a seed`)}
  <div class="hscroll">${reg.map(p => `<figure class="pkt" data-seed="${esc(p.line)}"><img src="${seedUrl(p.s, true)}" alt="Seed of ${esc(p.line)}" loading="lazy"><figcaption>${esc(p.line)}<span>${esc(p.grp)}</span></figcaption></figure>`).join('')}</div>

  ${secH('Market classes', 'swipe · tap for its lines')}
  <div class="hscroll">${O.classes.map(c => { const ph = (byCls[c.group] || []).slice(0, 3); return `<a class="pcls" href="#/lines" data-grp="${esc(c.group)}" style="--cc:${CLASSCOL[c.group] || '#c9a46b'}">
    <div class="pcls-ph">${ph.length ? ph.map(p => `<img src="${seedUrl(p.s, true)}" alt="" loading="lazy">`).join('') : `<span>${bean(c.group)}</span>`}</div>
    <div class="pcls-b"><div class="pcls-t">${bean(c.group)}<b>${esc(c.group)}</b></div>
      <div class="pcls-n"><b data-cu="${c.records}">0</b> data points</div>
      <div class="pcls-dl"><span><b>${c.lines.toLocaleString()}</b> lines</span><span><b>${c.trials}</b> trials</span><span><b>${c.crosses_within.toLocaleString()}</b> crosses</span></div>
      <div class="pcls-tr">${TR.map(t => { const v = c.traits[t] || 0, p = c.lines_tested ? v / c.lines_tested : 0; return `<span><i style="height:${Math.max(p * 100, v ? 6 : 0)}%"></i><em>${TRL[t]}</em></span>`; }).join('')}</div>
      <div class="tiny muted">${c.first ?? '–'}–${c.last ?? '–'} · ${c.registered} registered · ${c.canning} canning</div></div></a>`; }).join('')}</div>

  <div class="card">${secH('From cross to cultivar', 'lines by furthest stage')}${funnelSvg(O.pipeline)}</div>
  <div class="card">${secH('Data points by year', 'stacked by market class')}${areaSvg(O.by_year_class)}</div>

  ${R.length ? `${secH(`${R.length} cultivars released`, `${R[0].year}–${R[R.length - 1].year} · swipe`)}
  <div class="ptl">${Object.keys(byY).map(Number).sort((a, b) => a - b).map(y => `<div class="ptl-y"><div class="ptl-s" style="grid-template-rows:repeat(${Math.min(byY[y].length, 3)},auto)">${byY[y].map(r =>
    `<div class="ptl-c">${seedImg(r.line, r.cls, 46)}<span>${esc(r.line.replace(/^OAC /, ''))}</span></div>`).join('')}</div><b>${y}</b></div>`).join('')}</div>` : ''}

  ${P.length ? `${secH('Workhorse parents', 'most offspring lines')}
  <div class="list">${P.map((p, k) => `<a class="item" href="${lineHref(p.line)}"><span class="rank">${k + 1}</span>${seedImg(p.line, p.cls, 40)}<div style="min-width:0;flex:1"><div class="nm">${esc(p.line)}</div>
    <div class="hbar"><i style="width:${(100 * p.n / pmx).toFixed(0)}%;background:${CLASSCOL[p.cls] || '#c9a46b'}"></i></div><div class="sub">${esc(p.cls)}${p.reg ? ' · registered' : ''}</div></div><div class="end"><b>${p.n}</b>offspring</div></a>`).join('')}</div>` : ''}

  <div id="can"></div>${secH('Canning &amp; cooking quality', 'best canners by class')}
  <div class="card" id="canBox">${canningLedger(false)}</div>

  ${homeAzSection()}

  ${typeof homeGxSection === 'function' ? homeGxSection() : ''}

  ${spec.length > 20 ? `${secH('The colours of the collection', `${spec.length} seeds by coat colour`)}
  <div class="pspec">${spec.map(p => `<img src="${seedUrl(p.s)}" alt="" data-seed="${esc(p.line)}" style="--sc:${p.col}" loading="lazy">`).join('')}</div>
  <div class="pspec-bar">${spec.map(p => `<i style="background:${p.col}"></i>`).join('')}</div>` : ''}

  ${O.site_map && O.site_map.length ? `<div class="card">${secH('Where the beans were grown', `${O.site_map.length} mapped sites · circle = data points`)}${siteSvg(O.site_map)}</div>` : ''}

  <div class="pfoot">${bean('Kidney')}<div><b>${PROGRAM}</b><br>Department of Plant Agriculture · University of Guelph<br><span class="muted">Data of ${esc(dateTxt(D.data_built))} · works offline on this phone</span></div></div>`;
  document.querySelectorAll('#main [data-cu]').forEach(x => countUp(x, +x.dataset.cu));
  document.querySelectorAll('.pcls').forEach(a => a.onclick = () => { S.grp = a.dataset.grp; LS.set('bean.grp', S.grp); S.q = ''; LS.set('bean.q', ''); });
  wireCanning($('#canBox'), false);
  const tl = $('.ptl'); if (tl) tl.scrollLeft = tl.scrollWidth;   /* open the timeline on the most recent releases */
  if (arg === 'canning') setTimeout(() => { const c = $('#can'); if (c) window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY - 70); }, 80);
};
VIEWS.canning = () => { location.replace('#/home/canning'); };
