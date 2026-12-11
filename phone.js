/* Dry Bean Breeding and Computational Biology Program, phone edition.
   Everything runs on the phone from beans.dat (written by app/phone.py on the PC): no server is needed after
   the first download, so it works in the field with no signal. */
'use strict';

/* ---------------- small helpers ---------------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
             set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const enc = s => encodeURIComponent(s);
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600); }
const fmt = v => v == null || !isFinite(v) ? '–' : Math.abs(v) >= 200 ? Math.round(v).toLocaleString() : (+v).toFixed(Math.abs(v) >= 20 ? 1 : 2);
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const dateTxt = v => { if (!v) return '–'; const d = new Date(v); return isNaN(d) ? String(v) : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); };

/* ---------------- market-class bean glyphs (as on the desktop) ---------------- */
const BEANCOAT = {
  Navy: { base: '#f3efe4', edge: '#b9b09a' }, 'Great Northern': { base: '#ece4cf', edge: '#b3a687' },
  Black: { base: '#1d1a1c', edge: '#000', shine: 1 }, Kidney: { base: '#7d1d2c', edge: '#4d0f19', shine: 1 },
  Cranberry: { base: '#efe2c8', edge: '#a8845a', mottle: '#a3243b' }, Pinto: { base: '#d8b98a', edge: '#8a6a40', mottle: '#6f4b2a' },
  'Small red': { base: '#8f2a2a', edge: '#5d1717', shine: 1 }, Pink: { base: '#c98a83', edge: '#8d5a54' },
  Yellow: { base: '#e3c55a', edge: '#a88a2a' }, Otebo: { base: '#efe6c9', edge: '#b7a676' }, Azuki: { base: '#6e1f22', edge: '#3f1013', shine: 1 },
  Kintoki: { base: '#9a2533', edge: '#5f121d', shine: 1 }, Other: { base: '#a08f74', edge: '#6d604c' }, Unknown: { base: '#cfc8b8', edge: '#9a917e', dashed: 1 }
};
const BEANPATH = 'M3 9.5C3 5 6.5 2.6 11 2.6c4.8 0 8 2.4 8 5.6 0 1.9-1.4 2.6-3 2.6-1.4 0-2.1 1-2.1 2.4 0 2.5-2.4 4.2-5.4 4.2C5.2 17.4 3 14 3 9.5z';
let _beanN = 0;
function bean(g) {
  const b = BEANCOAT[g] || BEANCOAT.Unknown; const id = 'bm' + (++_beanN);
  const mot = b.mottle ? `<clipPath id="${id}"><path d="${BEANPATH}"/></clipPath><g clip-path="url(#${id})" fill="${b.mottle}" opacity=".85"><ellipse cx="7" cy="7" rx="2.4" ry="1.4" transform="rotate(-30 7 7)"/><ellipse cx="13" cy="5.5" rx="1.8" ry="1"/><ellipse cx="9" cy="13" rx="2.6" ry="1.3" transform="rotate(20 9 13)"/><circle cx="16" cy="8" r="1"/><circle cx="5" cy="11" r=".9"/></g>` : '';
  return `<svg class="bean" viewBox="0 0 22 20" aria-hidden="true"><path d="${BEANPATH}" fill="${b.base}" stroke="${b.edge}" stroke-width="1.1" ${b.dashed ? 'stroke-dasharray="2 1.5"' : ''}/>${mot}<ellipse cx="14.6" cy="10.6" rx="1.5" ry=".8" transform="rotate(-35 14.6 10.6)" fill="${b.edge}" opacity=".7"/>${b.shine ? '<path d="M6 7.2c.8-1.6 2.4-2.5 4.3-2.6" stroke="#fff" stroke-opacity=".35" stroke-width="1.2" fill="none" stroke-linecap="round"/>' : ''}</svg>`;
}

/* ---------------- data: fetch, cache, decrypt, unpack ---------------- */
const DATA_CACHE = 'bean-data-v1';
let D = null;            // the unpacked data
const IDX = {};          // name -> index, search keys, children, ...

async function gunzip(u8) {
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser is too old to open the data (needs iOS 16.4 / Chrome 80 or newer).');
  const ds = new DecompressionStream('gzip');
  const out = new Response(new Blob([u8]).stream().pipeThrough(ds));
  return new Uint8Array(await out.arrayBuffer());
}
async function unpackBlob(buf, pass) {
  const u8 = new Uint8Array(buf);
  if (String.fromCharCode(...u8.slice(0, 4)) !== 'BDB1') throw new Error('The data file is damaged or not a bean data file.');
  if (u8[4] === 0) return u8.slice(5);
  if (!pass) { const e = new Error('passphrase needed'); e.needPass = true; throw e; }
  if (!crypto.subtle) throw new Error('Open the app over https to unlock the data.');
  const salt = u8.slice(5, 21), iv = u8.slice(21, 37), body = u8.slice(0, u8.length - 32), tag = u8.slice(u8.length - 32), ct = u8.slice(37, u8.length - 32);
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, base, 512));
  const hk = await crypto.subtle.importKey('raw', bits.slice(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('HMAC', hk, tag, body)) { const e = new Error('That passphrase does not open the data.'); e.needPass = true; e.wrong = true; throw e; }
  const ak = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-CTR', false, ['decrypt']);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CTR', counter: iv, length: 64 }, ak, ct));
}
async function openBlob(buf) {
  const gz = await unpackBlob(buf, LS.get('bean.pass', ''));
  const raw = await gunzip(gz);
  return JSON.parse(new TextDecoder().decode(raw));
}
async function cachedBlob() {
  try { const c = await caches.open(DATA_CACHE); const r = await c.match('beans.dat'); return r ? await r.arrayBuffer() : null; } catch (e) { return null; }
}
async function storeBlob(buf, ver) {
  try { const c = await caches.open(DATA_CACHE); await c.put('beans.dat', new Response(buf)); LS.set('bean.ver', ver); } catch (e) {}
}
async function fetchBlob() {
  const r = await fetch('beans.dat?t=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('Could not download the data (' + r.status + ').');
  return r.arrayBuffer();
}
async function remoteVersion() {
  try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); return r.ok ? await r.json() : null; } catch (e) { return null; }
}

function indexData() {
  const c = D.line_cols; const at = k => c.indexOf(k);
  const I = { name: at('name'), aka: at('aka'), grp: at('grp'), cls: at('cls'), stage: at('stage'), first: at('first'), last: at('last'), origin: at('origin'),
    entity: at('entity'), reg: at('reg'), licence: at('licence'), pedigree: at('pedigree'), cross: at('cross'), nrec: at('nrec'), geno: at('geno'),
    markers: at('markers'), sponsor: at('sponsor'), notes: at('notes') };
  IDX.c = I;
  IDX.byName = new Map(); IDX.byNorm = new Map();
  IDX.keys = D.lines.map((r, i) => {
    IDX.byName.set(r[I.name], i);
    const n = norm(r[I.name]); if (!IDX.byNorm.has(n)) IDX.byNorm.set(n, i);
    return [n, String(r[I.aka] || '').split(/;\s*/).map(norm).filter(Boolean)];
  });
  IDX.children = new Map();
  for (const [ch, pp] of Object.entries(D.par)) for (const p of pp) if (p) { if (!IDX.children.has(p)) IDX.children.set(p, []); IDX.children.get(p).push(ch); }
  IDX.traitIx = Object.fromEntries(D.traits.map((t, i) => [t.k, i]));
  // trial mean (all entries) and check mean per environment x trait
  IDX.envMean = D.env_means;
}
const L = i => { const r = D.lines[i], c = IDX.c; return { i, name: r[c.name], aka: r[c.aka], grp: D.groups[r[c.grp]], cls: r[c.cls], stage: r[c.stage], first: r[c.first], last: r[c.last],
  origin: r[c.origin], entity: r[c.entity], reg: r[c.reg], licence: r[c.licence], pedigree: r[c.pedigree], cross: r[c.cross], nrec: r[c.nrec], geno: r[c.geno],
  markers: r[c.markers] || {}, sponsor: r[c.sponsor], notes: r[c.notes] }; };
const lineIx = name => IDX.byName.has(name) ? IDX.byName.get(name) : IDX.byNorm.get(norm(name));
const years = l => l.first && l.last ? (l.first === l.last ? String(l.first) : `${l.first}–${l.last}`) : (l.first || l.last || '');
const isReg = l => /regist/i.test(l.stage || '') || /regist/i.test(l.entity || '') || !!l.reg;
const lineHref = name => '#/line/' + enc(name);

/* ---------------- state ---------------- */
const S = {
  q: LS.get('bean.q', ''), grp: LS.get('bean.grp', ''), shown: 60,
  pins: LS.get('bean.pins', []), recent: LS.get('bean.recent', []), cmp: LS.get('bean.cmp', []),
  canGrp: LS.get('bean.canGrp', ''), canSort: LS.get('bean.canSort', 'index'),
};
const save = () => { LS.set('bean.pins', S.pins); LS.set('bean.recent', S.recent); LS.set('bean.cmp', S.cmp); };
function setCmpBadge() { const e = $('#cmpN'); e.hidden = !S.cmp.length; e.textContent = S.cmp.length; }

/* ---------------- router ---------------- */
const VIEWS = {};
function route() {
  if (!D) return;
  const h = decodeURIComponent((location.hash || '#/home').slice(2));
  const [v, ...rest] = h.split('/');
  const arg = rest.join('/');
  const tab = { home: 'home', line: 'lines', lines: 'lines', x: 'lines', species: 'lines', ask: 'ask', compare: 'compare', canning: 'home', pinned: 'pinned', about: '' }[v] ?? 'home';
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  const m = $('#main'); m.classList.remove('view-in'); void m.offsetWidth; m.classList.add('view-in');
  document.body.dataset.view = v || 'home';
  (VIEWS[v] || VIEWS.home)(arg);
  if (v !== 'lines' && v !== 'ask' && arg !== 'canning') window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

/* ---------------- Lines: search ---------------- */
function searchLines(q, grp) {
  const nq = norm(q); const gi = grp ? D.groups.indexOf(grp) : -1; const out = [];
  for (let i = 0; i < D.lines.length; i++) {
    const r = D.lines[i];
    if (gi >= 0 && r[IDX.c.grp] !== gi) continue;
    let s = 0;
    if (!nq) s = 1;
    else {
      const [n, akas] = IDX.keys[i];
      if (n === nq) s = 100; else if (n.startsWith(nq)) s = 60; else if (n.includes(nq)) s = 30;
      for (const a of akas) { if (a === nq) s = Math.max(s, 90); else if (a.startsWith(nq)) s = Math.max(s, 50); else if (a.includes(nq)) s = Math.max(s, 20); }
    }
    if (s) out.push([s, r[IDX.c.nrec] || 0, i]);
  }
  out.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  return out.map(x => x[2]);
}
function lineItem(i, end = '') {
  const l = L(i);
  return `<a class="item" href="${lineHref(l.name)}">${seedImg(l.name, l.grp, 38)}<div style="min-width:0"><div class="nm">${esc(l.name)}</div>
    <div class="sub">${esc(l.cls || l.grp)}${l.stage ? ' · ' + esc(l.stage) : ''}${years(l) ? ' · ' + years(l) : ''}</div></div>
    <div class="end">${end || (l.nrec ? `<b>${l.nrec}</b>records` : '')}</div></a>`;
}
VIEWS.lines = () => {
  const cnt = {}; for (const r of D.lines) cnt[r[IDX.c.grp]] = (cnt[r[IDX.c.grp]] || 0) + 1;
  const groups = D.groups.filter(g => g !== 'Unknown').sort((x, y) => (cnt[D.groups.indexOf(y)] || 0) - (cnt[D.groups.indexOf(x)] || 0));
  $('#main').innerHTML = `<div class="search"><input id="q" type="search" placeholder="Line name or alias…" value="${esc(S.q)}" autocomplete="off" autocapitalize="characters" spellcheck="false">
    <div class="chips" id="grps"><button class="chip ${!S.grp ? 'on' : ''}" data-g="">All classes</button>${groups.map(g => `<button class="chip ${S.grp === g ? 'on' : ''}" data-g="${esc(g)}">${bean(g)}${esc(g)}</button>`).join('')}${D.ext ? `<button class="chip xchip ${S.grp === '__x' ? 'on' : ''}" data-g="__x">Outside &amp; other species</button>` : ''}</div></div>
    <div id="res"></div>`;
  const draw = () => {
    if (S.grp === '__x') {
      const xs = xSearch(S.q, 200);
      $('#res').innerHTML = `<div class="count">Not in our program file: outside lines and other species · <a href="#/species">species guide</a></div><div class="list">${xs.map(xItem).join('') || `<div class="empty">${emptyBean()}No outside line matches.</div>`}</div>`;
      return;
    }
    const ids = searchLines(S.q, S.grp);
    const xs = S.q && D.ext ? xSearch(S.q, 12) : [];
    const xhtml = xs.length ? `<div class="count xcount">Not in our program file (${xs.length}${xs.length === 12 ? '+' : ''}) · <a href="#/species">species guide</a></div><div class="list">${xs.map(xItem).join('')}</div>` : '';
    const n = Math.min(ids.length, S.shown);
    $('#res').innerHTML = !ids.length ? `<div class="empty">${emptyBean()}No line matches “${esc(S.q)}”.</div>` :
      `<div class="count">${ids.length.toLocaleString()} line${ids.length === 1 ? '' : 's'}${S.q ? '' : ', most-tested first'}</div><div class="list">${ids.slice(0, n).map(i => lineItem(i)).join('')}</div>
      ${ids.length > n ? `<button class="btn ghost more" id="more">Show more (${(ids.length - n).toLocaleString()} left)</button>` : ''}`;
    if (xhtml) $('#res').insertAdjacentHTML('beforeend', xhtml);
    const mb = $('#more'); if (mb) mb.onclick = () => { S.shown += 120; draw(); };
  };
  let t; $('#q').oninput = e => { clearTimeout(t); t = setTimeout(() => { S.q = e.target.value.trim(); S.shown = 60; LS.set('bean.q', S.q); draw(); }, 120); };
  $('#q').onkeydown = e => { if (e.key === 'Enter') { e.target.blur(); } };
  document.querySelectorAll('#grps .chip').forEach(b => b.onclick = () => { S.grp = b.dataset.g; LS.set('bean.grp', S.grp); S.shown = 60; VIEWS.lines(); });
  draw();
};
const emptyBean = () => `<svg viewBox="0 0 22 20"><path d="${BEANPATH}" fill="none" stroke="currentColor" stroke-width="1"/></svg>`;

/* ---------------- one line: the passport ---------------- */
function predOf(i) { return (D.pred[i] || []).map(p => ({ t: D.traits[p[0]], k: p[0], v: p[1], se: p[2], rel: p[3], pct: p[4], n: p[5] })); }
function better(t, pct) { return t.dir === 'min' ? 100 - pct : pct; }
function pctText(t, pct, grp) {
  if (pct == null) return '';
  if (t.dir === 'range') return `heavier than ${Math.round(pct)}% of ${grp}`;
  return `better than ${Math.round(better(t, pct))}% of ${grp}`;
}
function obsOf(i) {
  const f = D.obs[i] || []; const out = [];
  for (let j = 0; j < f.length; j += 4) { const e = D.envs[f[j]]; const m = D.env_means[f[j] + '|' + f[j + 1]] || [];
    out.push({ env: f[j], k: f[j + 1], v: f[j + 2], chk: f[j + 3], year: e[0], site: e[1], stage: e[2], test: e[3], tm: m[0], cm: m[1] }); }
  return out;
}
function canStatusPill(s) {
  if (!s) return '';
  const cls = /^Accepted/.test(s) ? 'good' : /^Rejected/.test(s) ? 'bad' : /^Mixed/.test(s) ? 'mid' : 'grey';
  const txt = { 'Tested, no lab call recorded': 'Tested, no call', 'Mixed (accepted and rejected in different years)': 'Mixed calls' }[s] || s;
  return `<span class="pill ${cls}">${esc(txt)}</span>`;
}
function yearChart(rows, t) {
  // rows: [{year, v, tm}] -> own mean vs trial mean by year
  const by = {};
  for (const r of rows) { if (r.year == null) continue; const b = by[r.year] ||= { v: [], tm: [] }; b.v.push(r.v); if (r.tm != null) b.tm.push(r.tm); }
  const ys = Object.keys(by).map(Number).sort((a, b) => a - b);
  if (ys.length < 2) return '';
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const pts = ys.map(y => ({ y, v: avg(by[y].v), tm: avg(by[y].tm) }));
  const vals = pts.flatMap(p => [p.v, p.tm]).filter(x => x != null);
  let lo = Math.min(...vals), hi = Math.max(...vals); if (hi === lo) { hi += 1; lo -= 1; } const pad = (hi - lo) * .12; lo -= pad; hi += pad;
  const W = 320, H = 120, l = 34, r = 8, tp = 8, b = 20;
  const X = k => l + (pts.length === 1 ? 0 : k * (W - l - r) / (pts.length - 1)); const Y = v => tp + (hi - v) * (H - tp - b) / (hi - lo);
  const path = key => pts.map((p, k) => p[key] == null ? '' : `${k && pts[k - 1][key] != null ? 'L' : 'M'}${X(k).toFixed(1)},${Y(p[key]).toFixed(1)}`).join('');
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad];
  const step = Math.ceil(pts.length / 6);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t.label)} by year">
    ${ticks.map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${l - 4}" y="${Y(v) + 3}" text-anchor="end">${fmt(v)}</text>`).join('')}
    ${pts.map((p, k) => k % step === 0 || k === pts.length - 1 ? `<text x="${X(k)}" y="${H - 5}" text-anchor="middle">${String(p.y).slice(2) ? "'" + String(p.y).slice(2) : p.y}</text>` : '').join('')}
    <path d="${path('tm')}" fill="none" stroke="var(--kraft2)" stroke-width="2" stroke-dasharray="4 3"/>
    <path d="${path('v')}" fill="none" stroke="var(--brand)" stroke-width="2.4" stroke-linejoin="round"/>
    ${pts.map((p, k) => p.v == null ? '' : `<circle cx="${X(k)}" cy="${Y(p.v)}" r="3" fill="var(--brand)"/>`).join('')}
  </svg><div class="legend"><span><i style="background:var(--brand)"></i>this line</span><span><i style="background:var(--kraft2)"></i>trial mean, same trials</span></div>`;
}
function traitBlock(p, l, rows) {
  const t = p.t; const b = p.pct == null ? null : t.dir === 'range' ? p.pct : better(t, p.pct);
  const mine = rows.filter(r => r.k === p.k);
  const NTR = D.trials || 0;   /* desktop setting: average over each line's N most recent trials */
  const usedEnv = NTR ? new Set([...new Set(mine.slice().sort((a, b) => b.year - a.year || b.env - a.env).map(r => r.env))].slice(0, NTR)) : null;
  const avg = usedEnv ? mine.filter(r => usedEnv.has(r.env)) : mine;
  const raw = avg.length ? avg.reduce((a, r) => a + r.v, 0) / avg.length : null;
  const vsTrial = mine.filter(r => r.tm != null); const dTrial = vsTrial.length ? vsTrial.reduce((a, r) => a + r.v - r.tm, 0) / vsTrial.length : null;
  const bySite = {};
  for (const r of mine) { const s = bySite[r.site || '?'] ||= { n: 0, v: 0, tm: 0, ntm: 0 }; s.n++; s.v += r.v; if (r.tm != null) { s.tm += r.tm; s.ntm++; } }
  const siteRows = Object.entries(bySite).sort((a, b) => b[1].n - a[1].n);
  return `<details class="trait"><summary><span class="tl">${esc(t.label)}</span><span class="tv">${fmt(p.v)} <small>${esc(t.unit)}</small></span>
    <span class="tn">± ${fmt(p.se)} · ${p.n} record${p.n === 1 ? '' : 's'}${p.rel != null ? ` · reliability ${Math.round(p.rel * 100)}%` : ''}</span><span class="tn" style="text-align:right">${b == null ? '' : pctText(t, p.pct, l.grp)}</span>
    ${b == null ? '' : `<div class="tp"><div class="pbar ${t.dir === 'range' ? 'range' : ''}"><i style="left:${Math.max(2, Math.min(98, b))}%"></i></div></div>`}</summary>
    <div class="hist">
      ${raw != null ? `<div>Plain mean of ${NTR ? `its ${NTR} most recent trials` : 'its records'}: <b>${fmt(raw)}</b> ${esc(t.unit)}${dTrial != null ? ` · <b>${dTrial >= 0 ? '+' : ''}${fmt(dTrial)}</b> vs the trial mean in the same trials` : ''}</div>` : ''}
      ${yearChart(mine, t)}
      ${siteRows.length ? `<table style="margin-top:6px"><thead><tr><th>Site</th><th class="n">Records</th><th class="n">Mean</th><th class="n">Trial mean</th></tr></thead><tbody>
        ${siteRows.map(([s, x]) => `<tr><td>${esc(D.sites[s] ? D.sites[s].split(' (')[0] : s)}</td><td class="n">${x.n}</td><td class="n">${fmt(x.v / x.n)}</td><td class="n">${x.ntm ? fmt(x.tm / x.ntm) : '–'}</td></tr>`).join('')}</tbody></table>` : ''}
    </div></details>`;
}
function canningCard(i, l) {
  const c = D.can[i]; const M = D.can_meta;
  if (!c) return `<div class="card"><h3>Canning &amp; cooking quality</h3><div class="small muted">No canning or cooking test of ${esc(l.name)} in the canning workbook.</div></div>`;
  const vals = M.cols.map((col, k) => ({ col, v: c.v[k] })).filter(x => x.v != null && !['status', 'comment', 'calls', 'years'].includes(x.col.key));
  const get = key => { const k = M.cols.findIndex(x => x.key === key); return k >= 0 ? c.v[k] : null; };
  const recs = c.rec || [];
  return `<div class="card"><h3>Canning &amp; cooking quality ${canStatusPill(c.s)}</h3>
    ${c.i != null ? `<div class="index"><b>${c.i > 0 ? '+' : ''}${(+c.i).toFixed(2)}</b><span class="small muted">canning index within ${esc(l.grp)} (0 = class average, + better)</span></div>
      <div class="pbar"><i style="left:${Math.max(2, Math.min(98, 50 + c.i * 25))}%"></i></div>` : ''}
    <div class="small" style="margin:8px 0">Lab calls: <b>${c.a}</b> accepted · <b>${c.r}</b> rejected${get('years') ? ` · tested ${esc(get('years'))}` : ''}</div>
    ${get('calls') ? `<div class="small muted">${esc(get('calls'))}</div>` : ''}
    <div class="kv" style="margin-top:8px">${vals.map(x => `<span>${esc(x.col.label)} <b>${esc(typeof x.v === 'number' ? fmt(x.v) : x.v)}</b>${x.col.unit && !/score|ratio/.test(x.col.unit) && !x.col.label.includes(x.col.unit) ? ' ' + esc(x.col.unit) : ''}</span>`).join('')}</div>
    ${get('comment') ? `<div class="small" style="margin-top:8px"><span class="muted">Latest lab comment:</span> ${esc(get('comment'))}</div>` : ''}
    ${recs.length ? `<details class="more-info"><summary>All ${recs.length} lab record${recs.length === 1 ? '' : 's'}</summary><div class="tw"><table><thead><tr>${M.rec_cols.map(h => `<th>${esc(h.replace(' / recommendation', ''))}</th>`).join('')}</tr></thead>
      <tbody>${recs.map(r => `<tr>${r.map(v => `<td>${esc(typeof v === 'number' ? fmt(v) : v ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>` : ''}
    <div class="tiny muted" style="margin-top:8px">${esc(M.note)}</div></div>`;
}
/* Adzuki seed-coat colour (colourimeter) */
function azCard(i) {
  const z = D.az && D.az[i]; if (!z) return '';
  const bean = (h, s) => `<svg width="${s}" height="${Math.round(s * .9)}" viewBox="0 0 22 20" style="vertical-align:middle"><path d="M3 9.5C3 5 6.5 2.6 11 2.6c4.8 0 8 2.4 8 5.6 0 1.9-1.4 2.6-3 2.6-1.4 0-2.1 1-2.1 2.4 0 2.5-2.4 4.2-5.4 4.2C5.2 17.4 3 14 3 9.5z" fill="${h}" stroke="rgba(0,0,0,.45)" stroke-width=".9"/><ellipse cx="14.6" cy="10.6" rx="1.6" ry=".7" transform="rotate(-35 14.6 10.6)" fill="#efe6d2"/></svg>`;
  return `<div class="card"><h3>Seed-coat colour</h3><div style="display:flex;gap:12px;align-items:center">${bean(z.h, 58)}<div class="small"><b>${esc(z.h)}</b> · ${esc(z.t || '')}<br>L* ${fmt(z.L)} · a* ${fmt(z.a)} · b* ${fmt(z.b)}<br>100-seed ${fmt(z.sw)} g · paste index <b>${fmt(z.p, 0)}</b> <span class="tiny muted">(Erimo 100)</span></div></div>
    <details class="more-info"><summary>${z.n} trial${z.n === 1 ? '' : 's'}</summary><div class="tw"><table><thead><tr><th></th><th>Trial</th><th class="n">L*</th><th class="n">a*</th><th class="n">b*</th><th class="n">g/100</th></tr></thead><tbody>${z.e.map(r => `<tr><td>${r[4] ? bean(r[4], 16) : ''}</td><td class="tiny">${esc(r[0])}</td><td class="n">${fmt(r[1])}</td><td class="n">${fmt(r[2])}</td><td class="n">${fmt(r[3])}</td><td class="n">${fmt(r[5])}</td></tr>`).join('')}</tbody></table></div></details>
    <div class="tiny muted" style="margin-top:8px">${esc((D.az_meta || {}).note || '')}</div></div>`;
}
/* Michigan (MSU / Michigan Bean Commission) canning & sensory panel */
const miGet = (i, key) => { const m = D.mi && D.mi[i]; const M = D.mi_meta; if (!m || !M) return null; const k = M.cols.findIndex(x => x.key === key); return k >= 0 ? m.v[k] : null; };
function miCard(i, l) {
  const m = D.mi && D.mi[i]; const M = D.mi_meta;
  if (!M || !M.cols || !M.cols.length) return '';
  if (!m) return `<div class="card"><h3>Michigan canning panel</h3><div class="small muted">No Michigan (MSU / Michigan Bean Commission) canning evaluation of ${esc(l.name)}. No value is shown or used.</div></div>`;
  const vals = M.cols.map((c, k) => ({ c, v: m.v[k] })).filter(x => x.v != null);
  const vs = miGet(i, 'mi_app_vs');
  return `<div class="card"><h3>Michigan canning panel ${m.c ? `<span class="pill grey">${esc(m.c)}</span>` : ''}</h3>
    ${vs != null ? `<div class="index"><b>${vs > 0 ? '+' : ''}${(+vs).toFixed(2)}</b><span class="small muted">panel appearance vs the trial mean, ${m.n} season${m.n === 1 ? '' : 's'} (${esc(m.y || '')})</span></div>
      <div class="pbar"><i style="left:${Math.max(2, Math.min(98, 50 + vs * 33))}%"></i></div>` : ''}
    <div class="kv" style="margin-top:8px">${vals.map(x => `<span>${esc(x.c.label)} <b>${x.c.key === 'mi_app_vs' && x.v > 0 ? '+' : ''}${fmt(x.v)}</b>${/^1-/.test(x.c.unit) ? ' <span class="tiny muted">/' + esc(x.c.unit.slice(2)) + '</span>' : ''}</span>`).join('')}</div>
    ${(m.se || []).length ? `<details class="more-info"><summary>${m.se.length} season${m.se.length === 1 ? '' : 's'} with sources</summary><div class="tw"><table><thead><tr><th>Year</th><th class="n">Appear.</th><th class="n">Colour</th><th class="n">vs trial</th><th>Source</th></tr></thead>
      <tbody>${m.se.map(r => `<tr><td>${r[0]}</td><td class="n">${fmt(r[2])}</td><td class="n">${r[3] != null ? fmt(r[3]) : '–'}</td><td class="n">${r[4] != null ? (r[4] > 0 ? '+' : '') + fmt(r[4]) : '–'}</td><td class="tiny">${r[7] ? `<a href="${esc(r[7])}" target="_blank" rel="noopener">${esc(r[6])}</a>` : esc(r[6] || '')}${r[8] ? ' · ' + esc(r[8]) : ''}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
    ${(m.bu || []).length ? `<details class="more-info"><summary>MSU release bulletin</summary><div class="tw"><table><thead><tr><th>Bulletin</th><th class="n">Visual</th><th class="n">WDR</th><th class="n">Hydr.</th><th class="n">Texture</th></tr></thead>
      <tbody>${m.bu.map(b => `<tr><td class="tiny">${b[9] ? `<a href="${esc(b[9])}" target="_blank" rel="noopener">${esc(b[0])}</a>` : esc(b[0])} (${esc(b[2] || b[1] || '')})</td><td class="n">${b[3] != null ? fmt(b[3]) + '<span class="tiny muted">/' + esc(String(b[4] || '').replace(/^1-/, '')) + '</span>' : '–'}</td><td class="n">${fmt(b[5])}</td><td class="n">${fmt(b[6])}</td><td class="n">${fmt(b[7])}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
    <div class="tiny muted" style="margin-top:8px">${esc(M.note)}</div></div>`;
}
function miRadarSvg(ids, ls) {
  // spokes = Michigan measures any of these lines has; scale = fixed panel scale or the range of the lines shown; untested = gap
  const M = D.mi_meta; if (!M || !M.cols) return '';
  const T = ids.filter(i => D.mi && D.mi[i]); if (!T.length) return '';
  const ax = M.cols.filter(c => T.some(i => miGet(i, c.key) != null)); if (ax.length < 3) return '';
  const rng = ax.map(c => { if (c.scale) return c.scale; const v = T.map(i => miGet(i, c.key)).filter(v => v != null); return [Math.min(...v), Math.max(...v)]; });
  const W = 320, cx = 160, cy = 150, R = 95, n = ax.length, COLS = ['var(--brand)', '#b7791f', '#284b7a', '#2c5f4a'];
  const pt = (k, f) => { const a = -Math.PI / 2 + 2 * Math.PI * k / n; return [cx + R * f * Math.cos(a), cy + R * f * Math.sin(a)]; };
  const sc = (k, v) => { if (v == null) return null; const [lo, hi] = rng[k]; let f = hi === lo ? .5 : (v - lo) / (hi - lo); f = Math.max(0, Math.min(1, f)); return ax[k].better === 'min' ? 1 - f : f; };
  const grid = [.25, .5, .75, 1].map(f => `<polygon points="${ax.map((_, k) => pt(k, f).map(x => x.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--line)"/>`).join('');
  const spokes = ax.map((c, k) => { const [x, y] = pt(k, 1); const [tx, ty] = pt(k, 1.18); return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="var(--line)"/><text x="${tx}" y="${ty}" text-anchor="${Math.abs(tx - cx) < 8 ? 'middle' : tx > cx ? 'start' : 'end'}" font-size="8.5">${esc({ mi_app: 'MI appear.', mi_app_vs: 'MI vs trial', mi_col: 'MI colour', mi_rating: 'MI rating', msu_visual: 'MSU visual', msu_organo: 'MSU organo.', msu_wdr: 'MSU WDR', msu_hyd: 'MSU hydr.', msu_tex: 'MSU texture', msu_L: 'MSU L*' }[c.key] || c.label)}</text>`; }).join('');
  const shapes = ids.map((i, j) => { if (!(D.mi && D.mi[i])) return ''; const f = ax.map((c, k) => sc(k, miGet(i, c.key)));
    // draw segments between consecutive measured spokes only (gaps stay open)
    let d = ''; f.forEach((v, k) => { const nx = (k + 1) % n; if (v != null && f[nx] != null && (n > 2)) { const a = pt(k, v), b = pt(nx, f[nx]); d += `M${a[0].toFixed(1)},${a[1].toFixed(1)}L${b[0].toFixed(1)},${b[1].toFixed(1)}`; } });
    const dots = f.map((v, k) => v == null ? '' : `<circle cx="${pt(k, v)[0].toFixed(1)}" cy="${pt(k, v)[1].toFixed(1)}" r="2.6" fill="${COLS[j % 4]}"/>`).join('');
    return `<path d="${d}" fill="none" stroke="${COLS[j % 4]}" stroke-width="2"/>${dots}`; }).join('');
  return `<svg class="chart" viewBox="-30 0 ${W + 60} 300" role="img" aria-label="Michigan canning profile">${grid}${spokes}${shapes}</svg>
    <div class="legend">${ids.map((i, j) => `<span><i style="background:${COLS[j % 4]}"></i>${esc(ls[j].name)}${D.mi && D.mi[i] ? '' : ' (no MI data)'}</span>`).join('')}</div>
    <div class="tiny muted">Each spoke is scaled over its own score range (1-5, 1-7; ratios over the lines shown). Gaps = not evaluated, never zero.</div>`;
}
function pedNode(name, self) {
  const i = lineIx(name);
  if (i == null) return `<span class="node out"><span>${esc(name)}</span></span>`;
  const l = L(i);
  return `<a class="node ${self ? 'self' : ''}" href="${lineHref(l.name)}">${bean(l.grp)}<span>${esc(l.name)}</span><small>${esc(isReg(l) ? (l.reg ? 'reg ' + l.reg : 'registered') : (l.stage || ''))}</small></a>`;
}
function pedTree(name, gens) {
  const seen = new Set();
  const walk = (n, g) => {
    const pp = D.par[n];
    if (!pp || g > gens || seen.has(n + g)) return '';
    seen.add(n + g);
    return `<ul>${pp.map((p, k) => p ? `<li><span class="role">${k ? '♂' : '♀'}</span>${pedNode(p)}${walk(p, g + 1)}</li>` : '').join('')}</ul>`;
  };
  return `<div class="ped"><ul><li>${pedNode(name, true)}${walk(name, 1)}</li></ul></div>`;
}
const STAGE_RANK = s => /regist/i.test(s) ? 6 : /Breeder/i.test(s) ? 5 : /OPCC|Reg\/Perf/i.test(s) ? 4 : /Advanced/i.test(s) ? 3 : /Prelim/i.test(s) ? 2 : /Headrow/i.test(s) ? 1 : 0;
VIEWS.line = name => {
  const i = lineIx(name);
  if (i == null) { $('#main').innerHTML = `<div class="empty">${emptyBean()}“${esc(name)}” is not in the data on this phone.</div>`; return; }
  const l = L(i);
  S.recent = [l.name, ...S.recent.filter(x => x !== l.name)].slice(0, 25); save();
  const preds = predOf(i); const rows = obsOf(i);
  const kids = (IDX.children.get(l.name) || []).map(n => ({ n, i: lineIx(n) })).map(x => ({ ...x, l: x.i == null ? null : L(x.i) }))
    .sort((a, b) => STAGE_RANK(b.l?.stage || '') - STAGE_RANK(a.l?.stage || '') || (b.l?.nrec || 0) - (a.l?.nrec || 0));
  const pinned = S.pins.includes(l.name), inCmp = S.cmp.includes(l.name);
  const mk = Object.entries(l.markers);
  const trialYears = [...new Set(rows.map(r => r.year).filter(Boolean))].sort();
  const sites = [...new Set(rows.map(r => r.site).filter(Boolean))];
  $('#main').innerHTML = `
  <div class="card packet ${isReg(l) ? 'reg' : ''}">
    ${seedOf(l.name) ? `<div class="lphoto" data-seed="${esc(l.name)}" style="background-image:url('${seedUrl(seedOf(l.name), true)}')"><span>tap to enlarge</span></div>` : ''}
    <div class="hero">${seedOf(l.name) ? seedImg(l.name, l.grp, 46) : bean(l.grp)}<div style="min-width:0;flex:1"><div class="eyebrow">${esc(l.cls || l.grp)}</div><h1>${esc(l.name)}</h1>
      ${l.aka ? `<div class="aka">also ${esc(l.aka)}</div>` : ''}</div></div>
    <div class="pills">${isReg(l) ? `<span class="pill reg">Registered${l.reg ? ' ' + esc(l.reg) : ''}</span>` : ''}${l.stage && !(isReg(l) && /regist/i.test(l.stage)) ? `<span class="pill grey">${esc(l.stage)}</span>` : ''}
      ${l.licence ? `<span class="pill ${/Active/i.test(l.licence) ? 'good' : 'mid'}">Licensed</span>` : ''}${l.geno ? '<span class="pill good">Genotyped</span>' : ''}${D.can[i] ? canStatusPill(D.can[i].s) : ''}</div>
    <dl class="facts">
      ${years(l) ? `<dt>Years</dt><dd>${years(l)}${trialYears.length ? ` · in trials ${trialYears.length} yr` : ''}</dd>` : ''}
      ${l.pedigree ? `<dt>Pedigree</dt><dd>${esc(l.pedigree)}</dd>` : ''}${l.cross ? `<dt>Cross</dt><dd>${esc(l.cross)}</dd>` : ''}
      ${l.origin ? `<dt>Origin</dt><dd>${esc(l.origin)}</dd>` : ''}${l.entity ? `<dt>Type</dt><dd>${esc(l.entity)}</dd>` : ''}
      ${l.licence ? `<dt>Licence</dt><dd>${esc(l.licence)}</dd>` : ''}${l.sponsor ? `<dt>Sponsor</dt><dd>${esc(l.sponsor)}</dd>` : ''}
      <dt>Records</dt><dd>${l.nrec || 0}${sites.length ? ` · ${sites.length} site${sites.length === 1 ? '' : 's'}` : ''}</dd>
    </dl>
    <div class="acts"><button class="btn ${pinned ? 'on' : 'ghost'} grow" id="pin">${pinned ? '★ Pinned' : '☆ Pin'}</button>
      <button class="btn ${inCmp ? 'on' : ''} grow" id="cmp">${inCmp ? '✓ In compare' : '+ Compare'}</button></div>
  </div>
  ${canningCard(i, l)}
  ${azCard(i)}
  ${miCard(i, l)}
  <div class="card"><h3>Predicted performance <span class="r tiny">tap a trait</span></h3>
    ${preds.length ? preds.map(p => traitBlock(p, l, rows)).join('') : '<div class="small muted">No trial records to predict from (or too few lines in its class).</div>'}
    ${(() => { const have = new Set(preds.map(p => p.k)); const nt = D.traits.filter((t, k) => !have.has(k)).map(t => t.label); return nt.length ? `<div class="small muted" style="margin-top:6px">Not tested (no value, not ranked): ${esc(nt.join(', '))}</div>` : ''; })()}
    <div class="tiny muted" style="margin-top:8px">Pedigree BLUP within ${esc(l.grp)}, as performance in an average trial of the last 5 years. Percentiles compare with every ${esc(l.grp)} line in the data.</div></div>
  ${mk.length ? `<div class="card"><h3>Markers</h3><div class="kv">${mk.map(([k, v]) => `<span class="${v === '+' ? 'plus' : ''}">${esc(k)} <b>${esc(v)}</b></span>`).join('')}</div></div>` : ''}
  <div class="card"><h3>Pedigree <span class="r tiny" id="gensLbl"></span></h3><div id="ped"></div>
    <div class="row" style="display:flex;gap:6px;margin-top:8px">${[2, 3, 4, 6].map(g => `<button class="chip" data-gens="${g}">${g} gen</button>`).join('')}</div></div>
  <div class="card"><h3>Progeny <span class="r tiny">${kids.length} line${kids.length === 1 ? '' : 's'} with ${esc(l.name)} as a parent</span></h3>
    ${kids.length ? `<div class="list" style="margin:0">${kids.slice(0, 40).map(k => k.i != null ? lineItem(k.i) : `<div class="item"><div class="nm">${esc(k.n)}</div></div>`).join('')}</div>
      ${kids.length > 40 ? `<div class="small muted" style="margin-top:6px">and ${kids.length - 40} more</div>` : ''}` : '<div class="small muted">None recorded.</div>'}</div>
  ${l.notes ? `<div class="card"><h3>Notes</h3><div class="small">${esc(l.notes)}</div></div>` : ''}`;
  const drawPed = g => { LS.set('bean.gens', g); $('#ped').innerHTML = pedTree(l.name, g); document.querySelectorAll('[data-gens]').forEach(b => b.classList.toggle('on', +b.dataset.gens === g)); };
  document.querySelectorAll('[data-gens]').forEach(b => b.onclick = () => drawPed(+b.dataset.gens));
  drawPed(LS.get('bean.gens', 3));
  $('#pin').onclick = () => { S.pins = S.pins.includes(l.name) ? S.pins.filter(x => x !== l.name) : [l.name, ...S.pins]; save(); toast(S.pins.includes(l.name) ? 'Pinned' : 'Unpinned'); VIEWS.line(l.name); };
  $('#cmp').onclick = () => {
    if (S.cmp.includes(l.name)) S.cmp = S.cmp.filter(x => x !== l.name);
    else { if (S.cmp.length >= 4) { toast('Compare holds 4 lines: remove one first'); return; } S.cmp.push(l.name); toast(`Added to compare (${S.cmp.length})`); }
    save(); setCmpBadge(); VIEWS.line(l.name);
  };
};

/* ---------------- kinship from the pedigree (for Compare) ---------------- */
const _depth = new Map();
function depth(n, guard = 0) {
  if (_depth.has(n)) return _depth.get(n);
  const pp = D.par[n]; let d = 0;
  if (pp && guard < 30) d = 1 + Math.max(...pp.map(p => p ? depth(p, guard + 1) : 0));
  _depth.set(n, d); return d;
}
const _kin = new Map();
function kinship(a, b, guard = 0) {          // coancestry f(a,b): chance an allele from each is identical by descent
  if (!a || !b || guard > 40) return 0;
  const key = a < b ? a + '\u0001' + b : b + '\u0001' + a;
  if (_kin.has(key)) return _kin.get(key);
  let f;
  if (a === b) { const pp = D.par[a]; f = 0.5 * (1 + (pp ? kinship(pp[0], pp[1], guard + 1) : 0)); }
  else {
    const [x, y] = depth(a) >= depth(b) ? [a, b] : [b, a];
    const pp = D.par[x];
    f = pp ? 0.5 * (kinship(pp[0], y, guard + 1) + kinship(pp[1], y, guard + 1)) : 0;
  }
  _kin.set(key, f); return f;
}
function ancestors(n, gens = 6) {
  const out = new Map(); const walk = (x, g) => { const pp = D.par[x]; if (!pp || g > gens) return; for (const p of pp) if (p) { if (!out.has(p) || out.get(p) > g) out.set(p, g); walk(p, g + 1); } };
  walk(n, 1); return out;
}

/* ---------------- Compare ---------------- */
VIEWS.compare = () => {
  const ids = S.cmp.map(lineIx).filter(i => i != null);
  const ls = ids.map(L);
  const addBox = `<div class="search" style="position:static"><input id="addq" type="search" placeholder="Add a line to compare…" autocomplete="off" autocapitalize="characters" spellcheck="false"></div><div id="addres"></div>`;
  if (ls.length < 2) {
    $('#main').innerHTML = `<div class="eyebrow">Compare</div><h1>Side by side</h1><p class="lead">Pick two to four lines. Use <b>+ Compare</b> on a line, or add them here.</p>
      ${ls.length ? `<div class="list">${ls.map(l => `<div class="item">${bean(l.grp)}<div><div class="nm">${esc(l.name)}</div><div class="sub">${esc(l.cls || l.grp)}</div></div><button class="x" data-rm="${esc(l.name)}" aria-label="Remove">×</button></div>`).join('')}</div>` : ''}${addBox}`;
    wireCompare(); return;
  }
  const P = ids.map(i => Object.fromEntries(predOf(i).map(p => [p.k, p])));
  const O = ids.map(obsOf);
  const sameClass = new Set(ls.map(l => l.grp)).size === 1;
  const cell = (vals, dir) => {           // highlight the best value
    const ok = vals.filter(v => v != null);
    const best = !ok.length || dir === 'range' || ok.length < 2 ? null : dir === 'min' ? Math.min(...ok) : Math.max(...ok);
    return vals.map(v => `<td class="n ${v != null && v === best ? 'best' : ''}">`);
  };
  let trows = '';
  D.traits.forEach((t, k) => {
    const v = P.map(p => p[k]?.v ?? null); if (v.every(x => x == null)) return;
    const td = cell(v, t.dir);
    trows += `<tr><td>${esc(t.label)}<span class="tiny muted">${esc(t.unit)}</span></td>${v.map((x, j) => `${td[j]}${fmt(x)}${P[j][k] ? (P[j][k].pct == null ? '' : `<span class="tiny muted">${t.dir === 'range' ? '' : Math.round(better(t, P[j][k].pct)) + ' pct'}</span>`) : '<span class="tiny muted">not tested</span>'}</td>`).join('')}</tr>`;
  });
  const can = ids.map(i => D.can[i]);
  const ci = can.map(c => c?.i ?? null); const ctd = cell(ci, 'max');
  // head to head with the first line
  const h2h = ids.slice(1).map((bi, j) => {
    const A = O[0], B = O[j + 1];
    const res = D.traits.map((t, k) => {
      const a = new Map(); for (const r of A) if (r.k === k) (a.get(r.env) || a.set(r.env, []).get(r.env)).push(r.v);
      const pairs = []; const bm = new Map(); for (const r of B) if (r.k === k && a.has(r.env)) (bm.get(r.env) || bm.set(r.env, []).get(r.env)).push(r.v);
      for (const [e, bv] of bm) { const av = a.get(e); pairs.push([av.reduce((x, y) => x + y) / av.length, bv.reduce((x, y) => x + y) / bv.length]); }
      if (!pairs.length) return null;
      const ma = pairs.reduce((s, p) => s + p[0], 0) / pairs.length, mb = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
      const wins = pairs.filter(p => t.dir === 'min' ? p[0] < p[1] : p[0] > p[1]).length;
      return { t, n: pairs.length, ma, mb, wins };
    }).filter(Boolean);
    return { b: ls[j + 1], res };
  });
  const kin = ls.map(a => ls.map(b => kinship(a.name, b.name)));
  const anc = ls.map(l => ancestors(l.name));
  let shared = '';
  for (let x = 0; x < ls.length; x++) for (let y = x + 1; y < ls.length; y++) {
    const com = [...anc[x].keys()].filter(k => anc[y].has(k)).sort((p, q) => anc[x].get(p) + anc[y].get(p) - anc[x].get(q) - anc[y].get(q));
    const direct = anc[x].has(ls[y].name) ? `${esc(ls[y].name)} is an ancestor of ${esc(ls[x].name)} (${anc[x].get(ls[y].name)} gen back)` : anc[y].has(ls[x].name) ? `${esc(ls[x].name)} is an ancestor of ${esc(ls[y].name)} (${anc[y].get(ls[x].name)} gen back)` : '';
    shared += `<tr><td>${esc(ls[x].name)} × ${esc(ls[y].name)}</td><td class="n">${kin[x][y].toFixed(3)}</td><td>${direct ? direct + (com.length ? '; also ' : '') : ''}${com.length ? com.slice(0, 5).map(esc).join(', ') + (com.length > 5 ? ` +${com.length - 5}` : '') : direct ? '' : '<span class="muted">none in the records</span>'}</td></tr>`;
  }
  $('#main').innerHTML = `<div class="eyebrow">Compare</div><h1>${ls.length} lines side by side</h1>
    ${sameClass ? '' : '<div class="note">These lines are in different market classes. Predicted values are fitted within each class, so compare them across classes with care.</div>'}
    <div class="card"><h3>Predicted performance <span class="r tiny">gold = best</span></h3><div class="tw"><table class="cmp">
      <thead><tr><th></th>${ls.map(l => `<th class="n"><a href="${lineHref(l.name)}">${seedOf(l.name) ? `<span style="display:flex;justify-content:flex-end;margin-bottom:4px">${seedImg(l.name, l.grp, 44)}</span>` : ''}${esc(l.name)}</a></th>`).join('')}</tr></thead><tbody>
      <tr><td>Class</td>${ls.map(l => `<td class="n">${esc(l.grp)}</td>`).join('')}</tr>
      <tr><td>Stage</td>${ls.map(l => `<td class="n">${esc(l.stage || '–')}</td>`).join('')}</tr>
      <tr><td>Years</td>${ls.map(l => `<td class="n">${years(l) || '–'}</td>`).join('')}</tr>
      <tr><td>Canning</td>${can.map((c, j) => `${ctd[j]}${c ? `${c.i != null ? (c.i > 0 ? '+' : '') + c.i.toFixed(2) : '–'}<span class="tiny">${canStatusPill(c.s)}</span>` : '<span class="muted">not tested</span>'}</td>`).join('')}</tr>
      ${trows}</tbody></table></div>
      <div class="tiny muted" style="margin-top:6px">pct = better than that share of the line's own class.</div></div>
    ${ids.some(i => D.mi && D.mi[i]) ? `<div class="card"><h3>Michigan canning panel <span class="r tiny">gold = best</span></h3><div class="tw"><table class="cmp"><thead><tr><th></th>${ls.map(l => `<th class="n">${esc(l.name)}</th>`).join('')}</tr></thead><tbody>
      ${D.mi_meta.cols.filter(c => ids.some(i => miGet(i, c.key) != null)).map(c => { const v = ids.map(i => miGet(i, c.key)); const td = cell(v, c.better === 'max' ? 'max' : 'range');
        return `<tr><td>${esc(c.label)}<span class="tiny muted">${esc(c.unit)}</span></td>${v.map((x, j) => `${td[j]}${x == null ? `<span class="tiny muted">${D.mi && D.mi[ids[j]] ? '–' : 'not evaluated'}</span>` : (c.key === 'mi_app_vs' && x > 0 ? '+' : '') + fmt(x)}</td>`).join('')}</tr>`; }).join('')}
      <tr><td>Seasons</td>${ids.map(i => `<td class="n">${D.mi && D.mi[i] ? (D.mi[i].n || '–') : '–'}</td>`).join('')}</tr></tbody></table></div>
      ${miRadarSvg(ids, ls)}</div>` : ''}
    ${h2h.map(h => `<div class="card"><h3>Head to head <span class="r tiny">same trials only</span></h3><div class="small" style="margin-bottom:6px"><b>${esc(ls[0].name)}</b> vs <b>${esc(h.b.name)}</b></div>
      ${h.res.length ? `<div class="tw"><table><thead><tr><th>Trait</th><th class="n">Trials</th><th class="n">${esc(ls[0].name)}</th><th class="n">${esc(h.b.name)}</th><th class="n">Wins</th></tr></thead><tbody>
      ${h.res.map(r => `<tr><td>${esc(r.t.label)}</td><td class="n">${r.n}</td><td class="n">${fmt(r.ma)}</td><td class="n">${fmt(r.mb)}</td><td class="n">${r.t.dir === 'range' ? '–' : `${r.wins}/${r.n}`}</td></tr>`).join('')}</tbody></table></div>` : '<div class="small muted">They were never grown in the same trial.</div>'}</div>`).join('')}
    <div class="card"><h3>Relatedness</h3><div class="tw"><table><thead><tr><th>Pair</th><th class="n">Coancestry</th><th>Closest shared ancestors</th></tr></thead><tbody>${shared}</tbody></table></div>
      <div class="tiny muted" style="margin-top:6px">From the pedigree records: 0 = no common ancestor recorded, 0.25 = like full sibs from unrelated parents.</div></div>
    <div class="card"><h3>Lines in this comparison</h3><div class="list" style="margin:0">${ls.map(l => `<div class="item">${bean(l.grp)}<a href="${lineHref(l.name)}" style="text-decoration:none;color:inherit"><div class="nm">${esc(l.name)}</div><div class="sub">${esc(l.cls || l.grp)}</div></a><button class="x" data-rm="${esc(l.name)}" aria-label="Remove">×</button></div>`).join('')}</div>
      ${ls.length < 4 ? addBox : ''}<button class="btn ghost small" id="clr" style="margin-top:8px">Clear all</button></div>`;
  wireCompare();
};
function wireCompare() {
  document.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { S.cmp = S.cmp.filter(x => x !== b.dataset.rm); save(); setCmpBadge(); VIEWS.compare(); });
  const c = $('#clr'); if (c) c.onclick = () => { S.cmp = []; save(); setCmpBadge(); VIEWS.compare(); };
  const q = $('#addq'); if (!q) return;
  q.oninput = () => {
    const v = q.value.trim(); if (!v) { $('#addres').innerHTML = ''; return; }
    const ids = searchLines(v, '').slice(0, 8);
    $('#addres').innerHTML = `<div class="list">${ids.map(i => { const l = L(i); return `<button class="item" style="width:100%;border:0;border-bottom:1px solid var(--line);background:none;text-align:left" data-add="${esc(l.name)}">${bean(l.grp)}<div><div class="nm">${esc(l.name)}</div><div class="sub">${esc(l.cls || l.grp)}${l.stage ? ' · ' + esc(l.stage) : ''}</div></div></button>`; }).join('')}</div>`;
    document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { if (!S.cmp.includes(b.dataset.add) && S.cmp.length < 4) S.cmp.push(b.dataset.add); save(); setCmpBadge(); VIEWS.compare(); });
  };
}

/* ---------------- Pinned + recent ---------------- */
VIEWS.pinned = () => {
  const pins = S.pins.map(lineIx).filter(i => i != null), rec = S.recent.map(lineIx).filter(i => i != null && !S.pins.includes(D.lines[i][IDX.c.name])).slice(0, 15);
  $('#main').innerHTML = `<div class="eyebrow">Your lines</div><h1>Pinned</h1>
    ${pins.length ? `<div class="list">${pins.map(i => lineItem(i)).join('')}</div>` : `<div class="empty">${emptyBean()}Nothing pinned yet. Open a line and tap <b>☆ Pin</b>.</div>`}
    ${rec.length ? `<h3 style="margin-top:18px">Recently opened</h3><div class="list">${rec.map(i => lineItem(i)).join('')}</div>` : ''}
    <a class="btn ghost" href="#/about" style="display:block;margin-top:14px">Data, updates and installing</a>`;
};

/* ---------------- About / data ---------------- */
VIEWS.about = () => {
  const enc_ = LS.get('bean.encrypted', false);
  $('#main').innerHTML = `<div class="eyebrow">${PROGRAM}</div><h1>Data &amp; settings</h1>
    <div class="card"><h3>Data on this phone</h3><dl class="facts">
      <dt>Data of</dt><dd>${dateTxt(D.data_built)}</dd><dt>Copied</dt><dd>${dateTxt(D.built)}</dd>
      <dt>Lines</dt><dd>${D.lines.length.toLocaleString()} (${Object.keys(D.can).length} with canning tests, ${Object.keys(D.mi || {}).length} with Michigan canning panel data)</dd>
      <dt>Trials</dt><dd>${D.envs.length.toLocaleString()}</dd><dt>Snapshot</dt><dd class="tiny">${esc(D.snapshot)}</dd></dl>
      <div class="acts"><button class="btn grow" id="upd">Check for newer data</button></div>
      <div class="small muted" id="updmsg" style="margin-top:6px">It also checks by itself each time the app opens with a connection.</div></div>
    <div class="card"><h3>Install on your home screen</h3>
      <b>iPhone (Safari)</b><ol class="steps small"><li>Open this page in <b>Safari</b>.</li><li>Tap the <b>Share</b> button (square with an arrow).</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>
      <b>Android (Chrome)</b><ol class="steps small"><li>Open this page in <b>Chrome</b>.</li><li>Tap <b>⋮</b> (top right).</li><li>Choose <b>Install app</b> (or <b>Add to Home screen</b>).</li></ol>
      <div class="small muted">After that it opens like an app and works with no signal.</div></div>
    ${enc_ ? `<div class="card"><h3>Lock</h3><div class="small">The data on this phone is encrypted. Lock it to forget the passphrase on this phone; you will need it again to open the app.</div>
      <div class="acts"><button class="btn ghost grow" id="lock">Lock and forget passphrase</button></div></div>` : ''}`;
  $('#upd').onclick = async () => { $('#updmsg').textContent = 'Checking…'; const r = await checkUpdate(true); $('#updmsg').textContent = r; };
  const lk = $('#lock'); if (lk) lk.onclick = () => { localStorage.removeItem('bean.pass'); location.reload(); };
};

/* ---------------- start-up ---------------- */
function stamp() {
  const b = $('#dataStamp');
  b.innerHTML = `<b>Data of</b>${esc(dateTxt(D.data_built))}`;
  b.onclick = () => { location.hash = '#/about'; };
}
function unlockScreen(err) {
  $('#tabs').hidden = true;
  $('#main').innerHTML = `<div class="lock card packet"><div class="eyebrow">Locked seed room</div><h2 style="margin-top:6px">Enter the passphrase</h2>
    <p class="small muted">The breeding data is encrypted. The passphrase was set on the PC in the app (Records &amp; data → Update data → Phone app). You only enter it once on this phone.</p>
    <form id="pf"><input id="pp" type="password" autocomplete="current-password" placeholder="Passphrase" autofocus><div class="err" id="perr">${esc(err || '')}</div>
    <button class="btn" style="width:100%">Open</button></form></div>`;
  $('#pf').onsubmit = async e => { e.preventDefault(); $('#perr').textContent = 'Opening…'; LS.set('bean.pass', $('#pp').value); start(); };
}
async function useBlob(buf) {
  const d = await openBlob(buf);
  D = d; _depth.clear(); _kin.clear(); indexData(); stamp(); setCmpBadge();
  LS.set('bean.encrypted', new Uint8Array(buf)[4] === 1);
}
async function checkUpdate(manual) {
  const v = await remoteVersion();
  if (!v) return manual ? 'No connection to the data source right now. The copy on this phone still works.' : '';
  if (v.version === LS.get('bean.ver', '')) return 'This phone already has the latest data.';
  try {
    const buf = await fetchBlob();
    await useBlob(buf); await storeBlob(buf, v.version);
    toast('New data loaded: ' + dateTxt(D.data_built)); route();
    return 'Updated to the data of ' + dateTxt(D.data_built) + '.';
  } catch (e) { if (e.needPass) { unlockScreen(e.wrong ? 'That passphrase does not open the latest data. Enter the one set on the PC (it may have changed).' : ''); return ''; } return 'Update failed: ' + e.message; }
}
async function start() {
  try {
    let buf = await cachedBlob(); let fresh = false;
    if (!buf) { $('#main').innerHTML = '<div class="boot">Downloading the data (about 1 MB)…</div>'; buf = await fetchBlob(); fresh = true; }
    try { await useBlob(buf); }
    catch (e) {
      /* the passphrase was changed on the PC: the new one cannot open the old copy kept on this phone,
         so fetch the newest data (made with the new passphrase) before giving up */
      if (!e.needPass || fresh || !LS.get('bean.pass', '')) throw e;
      $('#main').innerHTML = '<div class="boot">Getting the newest data…</div>';
      let nb = null; try { nb = await fetchBlob(); } catch (x) { throw e; }
      buf = nb; fresh = true; await useBlob(buf);
    }
    if (fresh) { const v = await remoteVersion(); await storeBlob(buf, v ? v.version : ''); }
    $('#tabs').hidden = false;
    route();
    if (!fresh && navigator.onLine !== false) checkUpdate(false);
  } catch (e) {
    if (e.needPass) { localStorage.removeItem('bean.pass'); unlockScreen(e.wrong ? e.message : ''); return; }
    $('#main').innerHTML = `<div class="empty">${emptyBean()}${esc(e.message)}<br><br><span class="small">Open the app once with a connection so it can download the data.</span></div>`;
  }
}
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
