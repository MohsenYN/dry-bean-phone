/* Phone edition: performance pictures for each line and for Compare, and adzuki seed-coat colour
   (colourimeter) drawn as colour everywhere a line appears: lists, pedigrees, line pages, Compare, landing page.
   Rule kept throughout: a trait a line was never tested for reads "not tested"; it is never drawn as 0. */
'use strict';

const PC = { good: '#2f7d5b', bad: '#c20430', mid: '#b7791f', ink: 'var(--ink)', grid: 'var(--line)', kraft: 'var(--kraft2)' };
const CMPCOL = ['#c20430', '#b7791f', '#284b7a', '#2c5f4a'];
const svgT = (x, y, t, a = 'start', extra = '') => `<text x="${x}" y="${y}" text-anchor="${a}" ${extra}>${t}</text>`;
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const tIx = k => D.traits.findIndex(t => t.k === k);

/* ---------------- adzuki colour helpers ---------------- */
const azOf = i => (D.az && i != null && D.az[i]) || null;
function azBean(h, px = 18, ring = false) {
  return `<svg class="azb" width="${px}" height="${Math.round(px * .9)}" viewBox="0 0 22 20" aria-hidden="true"><path d="${BEANPATH}" fill="${h}" stroke="${ring ? 'var(--gold)' : 'rgba(0,0,0,.45)'}" stroke-width="${ring ? 2 : .9}"/><ellipse cx="14.6" cy="10.6" rx="1.6" ry=".7" transform="rotate(-35 14.6 10.6)" fill="#efe6d2"/><path d="M6 7.2c.8-1.6 2.4-2.5 4.3-2.6" stroke="#fff" stroke-opacity=".3" stroke-width="1.1" fill="none" stroke-linecap="round"/></svg>`;
}
/* small coat-colour chip shown beside the class in every list row */
function coatChip(i) { const z = azOf(i); return z ? `<i class="coat" style="background:${z.h}" title="seed-coat colour ${esc(z.h)}"></i>` : ''; }
function azAll() {
  if (IDX._az) return IDX._az;
  return (IDX._az = Object.entries(D.az || {}).map(([k, v]) => ({ i: +k, name: D.lines[+k][IDX.c.name], ...v })));
}
const erimo = () => azAll().find(z => z.name === 'Erimo');

/* colour ladder: every adzuki line as a stripe of its own coat colour, sorted; marker on the lines asked for */
function azLadder(key, marks, lbl) {
  const all = azAll().filter(z => z[key] != null).sort((a, b) => a[key] - b[key]);
  if (all.length < 5) return '';
  const W = 330, H = 34, x0 = 4, w = (W - 8) / all.length, E = erimo();
  const pos = v => { let k = all.findIndex(z => z[key] >= v); if (k < 0) k = all.length - 1; return x0 + (k + .5) * w; };
  const mk = marks.map((m, j) => { const z = azOf(m.i); if (!z || z[key] == null) return ''; const x = pos(z[key]);
    return `<path d="M${x - 6},0 L${x + 6},0 L${x},8 z" fill="${m.c || 'var(--ink)'}"/><line x1="${x}" x2="${x}" y1="8" y2="${H + 4}" stroke="${m.c || 'var(--ink)'}" stroke-width="2"/>`; }).join('');
  const em = E && E[key] != null ? `<line x1="${pos(E[key])}" x2="${pos(E[key])}" y1="10" y2="${H + 10}" stroke="#fff" stroke-dasharray="2 2"/>${svgT(pos(E[key]), H + 20, 'Erimo', 'middle')}` : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H + 24}" role="img" aria-label="${esc(lbl[0])}">
    ${all.map((z, k) => `<rect x="${(x0 + k * w).toFixed(2)}" y="10" width="${(w + .4).toFixed(2)}" height="${H - 10}" fill="${z.h}"/>`).join('')}
    <rect x="${x0}" y="10" width="${W - 8}" height="${H - 10}" fill="none" stroke="var(--line2)"/>${em}${mk}
    ${svgT(x0, H + 20, esc(lbl[1]))}${svgT(W - 4, H + 20, esc(lbl[2]), 'end')}</svg>`;
}
/* seed size x lightness: each adzuki line as a dot of its colour; the marked lines ringed */
function azScatter(marks) {
  const all = azAll().filter(z => z.sw != null && z.L != null); if (all.length < 5) return '';
  const W = 330, H = 210, l = 34, r = 8, t = 10, b = 30;
  const xs = all.map(z => z.sw), ys = all.map(z => z.L);
  const x0 = Math.floor(Math.min(...xs)), x1 = Math.ceil(Math.max(...xs)), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  const X = v => l + (v - x0) / (x1 - x0) * (W - l - r), Y = v => t + (y1 - v) / (y1 - y0) * (H - t - b);
  const mset = new Map(marks.map(m => [m.i, m.c]));
  const E = erimo();
  const gx = []; for (let v = Math.ceil(x0 / 2) * 2; v <= x1; v += 2) gx.push(v);
  const gy = []; for (let v = Math.ceil(y0 / 2) * 2; v <= y1; v += 2) gy.push(v);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Seed size against coat lightness">
    ${gx.map(v => `<line x1="${X(v)}" x2="${X(v)}" y1="${t}" y2="${H - b}" stroke="var(--line)"/>${svgT(X(v), H - b + 13, v, 'middle')}`).join('')}
    ${gy.map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/>${svgT(l - 4, Y(v) + 3, v, 'end')}`).join('')}
    ${svgT((l + W) / 2, H - 3, '100-seed weight (g) →', 'middle')}${svgT(4, t + 2, 'L*', 'start', 'dy="6"')}
    ${all.filter(z => !mset.has(z.i)).map(z => `<circle cx="${X(z.sw).toFixed(1)}" cy="${Y(z.L).toFixed(1)}" r="4.2" fill="${z.h}" stroke="rgba(0,0,0,.25)" stroke-width=".6"/>`).join('')}
    ${E && E.sw != null ? `<path d="M${X(E.sw)},${Y(E.L) - 7} l7,7 l-7,7 l-7,-7z" fill="${E.h}" stroke="var(--ink)" stroke-width="1.2"/>` : ''}
    ${all.filter(z => mset.has(z.i)).map(z => `<circle cx="${X(z.sw).toFixed(1)}" cy="${Y(z.L).toFixed(1)}" r="9" fill="${z.h}" stroke="${mset.get(z.i) || 'var(--gold)'}" stroke-width="3"/>`).join('')}
  </svg><div class="legend"><span>● each adzuki line in its coat colour</span><span>◆ Erimo</span><span>higher = lighter coat</span></div>`;
}
function azPct(i, key) { const z = azOf(i); if (!z || z[key] == null) return null; const a = azAll().filter(x => x[key] != null); return 100 * a.filter(x => x[key] < z[key]).length / a.length; }
const PASTE_SYM = { '◎': 'excellent', '〇': 'good', '○': 'good', '△': 'acceptable', '×': 'poor' };

function azCard(i) {
  const z = azOf(i); if (!z) return '';
  const n = azAll().length, dark = azPct(i, 'L'), pp = azPct(i, 'p');
  const trials = (z.e || []).filter(r => r[4]);
  return `<div class="card azcard"><h3>Seed-coat colour &amp; paste <span class="r tiny">${n} adzuki lines measured</span></h3>
    <div class="azhero">${azBean(z.h, 72)}<div><div class="azhex"><i style="background:${z.h}"></i><b>${esc(z.t || 'coat')}</b> <span class="tiny muted">${esc(z.h)}</span></div>
      <div class="small">L* <b>${fmt(z.L)}</b> · a* <b>${fmt(z.a)}</b> · b* <b>${fmt(z.b)}</b></div>
      <div class="small">100-seed <b>${z.sw == null ? 'not measured' : fmt(z.sw) + ' g'}</b> · paste index <b>${z.p == null ? 'not available' : fmt(z.p)}</b> <span class="tiny muted">(Erimo 100)</span></div></div></div>
    <div class="azlbl"><b>Coat lightness</b><span>${dark == null ? '' : `darker than ${Math.round(100 - dark)}% of adzuki lines`}</span></div>
    ${azLadder('L', [{ i }], ['coat lightness', '← darker', 'lighter →'])}
    ${z.p != null ? `<div class="azlbl"><b>Paste depth</b><span>${pp == null ? '' : `deeper paste than ${Math.round(pp)}% of lines`}</span></div>
    ${azLadder('p', [{ i }], ['paste index', '← paler paste', 'deeper paste →'])}` : '<div class="small muted">Paste index: not available (no seed weight from the colour trials or the line database).</div>'}
    <div class="azlbl"><b>Seed size and colour</b><span>where it sits among all adzuki lines</span></div>
    ${azScatter([{ i, c: 'var(--gold)' }])}
    ${trials.length ? `<div class="azlbl"><b>The same line in each trial</b><span>${trials.length} trial${trials.length === 1 ? '' : 's'}</span></div>
      <div class="aztrials">${trials.map(r => `<span>${azBean(r[4], 34)}<b>${r[6] || esc(String(r[0]).slice(0, 4))}</b><em>${esc(String(r[0]).replace(/^\d{4}\s*/, '').slice(0, 14))}</em></span>`).join('')}</div>` : ''}
    ${(z.pe || []).length ? `<div class="azlbl"><b>Paste tasting</b><span>Imuraya panel</span></div><div class="tw"><table><thead><tr><th>Grown</th><th>Taste</th><th>Flavour</th><th>Colour</th><th>Paste</th></tr></thead><tbody>
      ${z.pe.map(p => `<tr><td>${esc(p[0])}</td>${[1, 2, 3, 4].map(k => `<td title="${esc(PASTE_SYM[p[k]] || '')}">${esc(p[k] || '–')} <span class="tiny muted">${esc(PASTE_SYM[p[k]] || '')}</span></td>`).join('')}</tr>${p[5] ? `<tr><td colspan="5" class="tiny muted">${esc(p[5])}</td></tr>` : ''}`).join('')}</tbody></table></div>` : ''}
    <details class="more-info"><summary>Colour readings, trial by trial</summary><div class="tw"><table><thead><tr><th></th><th>Trial</th><th class="n">L*</th><th class="n">a*</th><th class="n">b*</th><th class="n">g/100</th></tr></thead><tbody>${(z.e || []).map(r => `<tr><td>${r[4] ? azBean(r[4], 18) : ''}</td><td class="tiny">${esc(r[0])}</td><td class="n">${fmt(r[1])}</td><td class="n">${fmt(r[2])}</td><td class="n">${fmt(r[3])}</td><td class="n">${r[5] == null ? '<span class="tiny muted">not weighed</span>' : fmt(r[5])}</td></tr>`).join('')}</tbody></table></div></details>
    <div class="tiny muted" style="margin-top:8px">${esc((D.az_meta || {}).note || '')}</div></div>`;
}

/* ---------------- performance pictures for one line ---------------- */
/* 1. class profile: every trait as "better than x% of its class"; untested traits say so */
function profileSvg(sets, grpTxt) {
  // sets: [{preds:[...], c:colour, name}]
  const rowsT = D.traits.map((t, k) => ({ t, k, v: sets.map(s => s.byK[k] || null) }));
  const shown = rowsT.filter(r => r.v.some(Boolean) || sets.length === 1);
  const W = 356, l = 136, r = 26, rh = 24, H = shown.length * rh + 26;
  const X = p => l + p / 100 * (W - l - r);
  const body = shown.map((row, j) => {
    const y = 16 + j * rh; const { t } = row;
    const track = `<rect x="${l}" y="${y - 3}" width="${W - l - r}" height="6" rx="3" fill="${t.dir === 'range' ? '#e6dcc6' : 'url(#pgrad)'}"/>`;
    const dots = row.v.map((p, s) => {
      if (!p) return sets.length === 1 ? svgT(l + 4, y + 4, 'not tested', 'start', 'class="nt"') : '';
      if (p.pct == null) return '';
      const b = t.dir === 'range' ? p.pct : better(t, p.pct); const c = sets.length > 1 ? sets[s].c : t.dir === 'range' ? '#7a6a52' : b >= 66 ? PC.good : b >= 33 ? PC.mid : PC.bad;
      return `<circle cx="${X(b).toFixed(1)}" cy="${y}" r="${sets.length > 1 ? 5.5 : 7}" fill="${c}" stroke="var(--sheet)" stroke-width="2"/>${sets.length === 1 ? svgT(W - 2, y + 4, Math.round(b), 'end', 'class="pv"') : ''}`;
    }).join('');
    return `${svgT(l - 8, y + 4, esc(t.label), 'end', 'class="pl"')}${track}${dots}`;
  }).join('');
  return `<svg class="chart prof" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trait profile within class">
    <defs><linearGradient id="pgrad"><stop offset="0" stop-color="#f1c9cf"/><stop offset=".5" stop-color="#efe3c6"/><stop offset="1" stop-color="#c8e0cf"/></linearGradient></defs>
    <line x1="${X(50)}" x2="${X(50)}" y1="4" y2="${H - 20}" stroke="var(--line2)" stroke-dasharray="3 3"/>
    ${body}${svgT(l, H - 4, 'worse', 'start', 'class="ax"')}${svgT(X(50), H - 4, `${esc(grpTxt)} average`, 'middle', 'class="ax"')}${svgT(W - r, H - 4, 'better', 'end', 'class="ax"')}</svg>`;
}
/* 2. year by year against the trial mean (diverging bars) with the checks' level as a tick */
function vsTrialByYear(rows, k) {
  const by = {};
  for (const r of rows) if (r.k === k && r.tm && r.year != null) { const b = by[r.year] ||= { d: [], c: [] }; b.d.push(100 * (r.v - r.tm) / r.tm); if (r.cm) b.c.push(100 * (r.cm - r.tm) / r.tm); }
  const ys = Object.keys(by).map(Number).sort((a, b) => a - b); if (!ys.length) return '';
  const t = D.traits[k]; const sign = t.dir === 'min' ? -1 : 1;
  const pts = ys.map(y => ({ y, d: mean(by[y].d), c: mean(by[y].c) }));
  const m = Math.max(10, ...pts.map(p => Math.abs(p.d)), ...pts.map(p => Math.abs(p.c || 0))) * 1.1;
  const W = 330, H = 150, l = 30, r = 6, top = 10, bot = 22, z = top + (H - top - bot) / 2;
  const Yv = v => z - v / m * (H - top - bot) / 2;
  const bw = Math.min(26, (W - l - r) / pts.length * .7), X = j => l + (j + .5) * (W - l - r) / pts.length;
  const step = Math.ceil(pts.length / 8);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t.label)} against the trial mean by year">
    ${[-m / 1.1, 0, m / 1.1].map(v => `<line x1="${l}" x2="${W - r}" y1="${Yv(v)}" y2="${Yv(v)}" stroke="${v ? 'var(--line)' : 'var(--ink2)'}"/>${svgT(l - 3, Yv(v) + 3, (v > 0 ? '+' : '') + Math.round(v) + '%', 'end')}`).join('')}
    ${pts.map((p, j) => { const good = sign * p.d >= 0; const y = Math.min(Yv(p.d), z), h = Math.abs(Yv(p.d) - z);
      return `<rect x="${(X(j) - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(h, 1).toFixed(1)}" rx="2" fill="${good ? PC.good : PC.bad}" opacity=".88"/>
        ${p.c != null ? `<line x1="${(X(j) - bw / 2 - 2).toFixed(1)}" x2="${(X(j) + bw / 2 + 2).toFixed(1)}" y1="${Yv(p.c).toFixed(1)}" y2="${Yv(p.c).toFixed(1)}" stroke="var(--gold)" stroke-width="3"/>` : ''}
        ${j % step === 0 || j === pts.length - 1 ? svgT(X(j), H - 6, "'" + String(p.y).slice(2), 'middle') : ''}`; }).join('')}
  </svg><div class="legend"><span><i style="background:${PC.good}"></i>better than the trial mean</span><span><i style="background:${PC.bad}"></i>worse</span><span><i style="background:var(--gold)"></i>checks' average</span></div>`;
}
/* 3. win ring: share of trials where it beat the trial mean */
function winRing(rows, k) {
  const t = D.traits[k]; const sign = t.dir === 'min' ? -1 : 1;
  const env = {}; for (const r of rows) if (r.k === k && r.tm) (env[r.env] ||= []).push(sign * (r.v - r.tm));
  const v = Object.values(env).map(mean); if (v.length < 2) return '';
  const w = v.filter(x => x > 0).length, f = w / v.length, R = 30, C = 2 * Math.PI * R;
  return `<div class="ring"><svg viewBox="0 0 80 80" width="84" height="84"><circle cx="40" cy="40" r="${R}" fill="none" stroke="var(--line)" stroke-width="9"/>
    <circle cx="40" cy="40" r="${R}" fill="none" stroke="${f >= .5 ? PC.good : PC.bad}" stroke-width="9" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 40 40)" stroke-linecap="round"/>
    <text x="40" y="45" text-anchor="middle" class="rn">${Math.round(f * 100)}%</text></svg>
    <div><b>Beat the trial mean in ${w} of ${v.length} trials</b><span>${esc(t.label.toLowerCase())}${t.dir === 'min' ? ' (lower is better)' : ''}</span></div></div>`;
}
/* 4. reaction norm: its value against the trial mean in each trial (stability / response to good conditions) */
function normSvg(rows, k) {
  const env = {}; for (const r of rows) if (r.k === k && r.tm) { const e = env[r.env] ||= { v: [], tm: r.tm, y: r.year }; e.v.push(r.v); }
  const P = Object.values(env).map(e => ({ x: e.tm, y: mean(e.v), yr: e.y })); if (P.length < 4) return '';
  const mx = mean(P.map(p => p.x)), my = mean(P.map(p => p.y));
  const sxx = P.reduce((s, p) => s + (p.x - mx) ** 2, 0); if (!sxx) return '';
  const b = P.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx, a = my - b * mx;
  const lo = Math.min(...P.map(p => Math.min(p.x, p.y))), hi = Math.max(...P.map(p => Math.max(p.x, p.y))), pad = (hi - lo) * .08;
  const v0 = lo - pad, v1 = hi + pad, W = 330, H = 220, l = 40, r = 8, t = 8, bt = 30;
  const X = v => l + (v - v0) / (v1 - v0) * (W - l - r), Y = v => t + (v1 - v) / (v1 - v0) * (H - t - bt);
  const ticks = [v0 + pad, (v0 + v1) / 2, v1 - pad];
  const unit = D.traits[k].unit;
  const kind = b > 1.15 ? ['responsive', 'gains more than most in good trials, drops more in poor ones'] : b < .85 ? ['stable', 'holds up in poor trials, gains less in the best ones'] : ['average response', 'moves with the trial like a typical line'];
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Response to trial conditions">
    ${ticks.map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/>${svgT(l - 4, Y(v) + 3, fmt(v), 'end')}<line x1="${X(v)}" x2="${X(v)}" y1="${t}" y2="${H - bt}" stroke="var(--line)"/>${svgT(X(v), H - bt + 12, fmt(v), 'middle')}`).join('')}
    <line x1="${X(v0)}" y1="${Y(v0)}" x2="${X(v1)}" y2="${Y(v1)}" stroke="var(--kraft2)" stroke-width="2" stroke-dasharray="5 4"/>
    <line x1="${X(v0)}" y1="${Y(a + b * v0)}" x2="${X(v1)}" y2="${Y(a + b * v1)}" stroke="${PC.bad}" stroke-width="2.6"/>
    ${P.map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="4.5" fill="${p.y >= p.x ? PC.good : PC.bad}" fill-opacity=".8" stroke="var(--sheet)"/>`).join('')}
    ${svgT((l + W) / 2, H - 3, `trial mean (${esc(unit)}) → poor trials … good trials`, 'middle')}</svg>
    <div class="legend"><span><i style="background:${PC.bad}"></i>its trend, slope ${b.toFixed(2)}</span><span><i style="background:var(--kraft2)"></i>a line exactly at the trial mean</span></div>
    <div class="small" style="margin-top:4px"><b>${kind[0][0].toUpperCase() + kind[0].slice(1)}</b>: ${kind[1]}. <span class="muted">${P.length} trials; slope 1 = average.</span></div>`;
}
/* 5. by site: % of the trial mean, diverging around 100 */
function siteBars(rows, k) {
  const t = D.traits[k], sign = t.dir === 'min' ? -1 : 1, by = {};
  for (const r of rows) if (r.k === k && r.tm && r.site) (by[r.site] ||= []).push(100 * r.v / r.tm);
  const S_ = Object.entries(by).map(([s, v]) => ({ s, v: mean(v), n: v.length })).sort((a, b) => sign * (b.v - a.v)); if (!S_.length) return '';
  const m = Math.max(8, ...S_.map(x => Math.abs(x.v - 100))) * 1.1, W = 330, rh = 22, l = 98, r = 40, H = S_.length * rh + 6, c = l + (W - l - r) / 2;
  const X = v => c + (v - 100) / m * (W - l - r) / 2;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t.label)} by site">
    <line x1="${c}" x2="${c}" y1="0" y2="${H}" stroke="var(--ink2)"/>
    ${S_.map((x, j) => { const y = 4 + j * rh, good = sign * (x.v - 100) >= 0, nm = (D.sites[x.s] || x.s).split(' (')[0];
      return `${svgT(l - 6, y + 13, esc(nm.length > 15 ? nm.slice(0, 14) + '…' : nm), 'end')}<rect x="${Math.min(c, X(x.v)).toFixed(1)}" y="${y + 3}" width="${Math.max(1, Math.abs(X(x.v) - c)).toFixed(1)}" height="${rh - 8}" rx="2" fill="${good ? PC.good : PC.bad}" opacity=".85"/>
        ${svgT(W - 2, y + 13, `${Math.round(x.v)}% <tspan class="nt">${x.n}×</tspan>`, 'end')}`; }).join('')}</svg>`;
}
/* 6. where it sits in its class: histogram of the class's predicted values */
function classHist(i, ln, k) {
  const gi = D.groups.indexOf(ln.grp); const key = gi + '|' + k;
  IDX._ch ||= {};
  if (!IDX._ch[key]) { const v = []; for (const [li, ps] of Object.entries(D.pred)) { if (D.lines[+li][IDX.c.grp] !== gi) continue; const p = ps.find(q => q[0] === k); if (p && p[1] != null) v.push(p[1]); } IDX._ch[key] = v; }
  const vals = IDX._ch[key]; const me = (D.pred[i] || []).find(q => q[0] === k); if (!me || vals.length < 10) return '';
  const lo = Math.min(...vals), hi = Math.max(...vals), nb = 28, bw = (hi - lo) / nb || 1;
  const bins = new Array(nb).fill(0); vals.forEach(v => bins[Math.min(nb - 1, Math.floor((v - lo) / bw))]++);
  const myb = Math.min(nb - 1, Math.floor((me[1] - lo) / bw)), mxb = Math.max(...bins);
  const W = 330, H = 110, l = 6, r = 6, t = 18, b = 18, w = (W - l - r) / nb, t_ = D.traits[k];
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t_.label)} across the class">
    ${bins.map((c, j) => { const h = c / mxb * (H - t - b); return `<rect x="${(l + j * w + .5).toFixed(1)}" y="${(H - b - h).toFixed(1)}" width="${(w - 1).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${j === myb ? PC.bad : 'var(--kraft)'}" opacity="${j === myb ? 1 : .7}"/>`; }).join('')}
    ${svgT(l + (myb + .5) * w, t - 6, `▼ ${esc(ln.name)} ${fmt(me[1])}`, (myb < 5 ? 'start' : myb > nb - 6 ? 'end' : 'middle'), 'class="pv"')}
    ${svgT(l, H - 4, fmt(lo))}${svgT(W - r, H - 4, fmt(hi), 'end')}${svgT(W / 2, H - 4, `${vals.length} ${esc(ln.grp)} lines · ${esc(t_.unit)}`, 'middle')}</svg>`;
}
function perfCard(i, l, preds, rows) {
  const ky = tIx('yield'), kr = tIx('relyield');
  const hasY = rows.some(r => r.k === ky && r.tm);
  const byK = Object.fromEntries(preds.map(p => [p.k, p]));
  if (!preds.length && !hasY) return '';
  const tabs = [['yield', 'Seed yield'], ['dap', 'Maturity'], ['sw100', 'Seed size'], ['harv', 'Harvestability']].filter(([k]) => rows.some(r => r.k === tIx(k) && r.tm));
  return `<div class="card perf"><h3>Performance at a glance</h3>
    ${preds.length ? `<div class="azlbl"><b>Against its class</b><span>dot = better than that % of ${esc(l.grp)} lines</span></div>${profileSvg([{ byK }], l.grp)}` : ''}
    ${hasY ? winRing(rows, ky) : ''}
    ${tabs.length ? `<div class="chips ptabs">${tabs.map(([k, n], j) => `<button class="chip ${j ? '' : 'on'}" data-pt="${k}">${n}</button>`).join('')}</div><div id="ptBody"></div>` : ''}
    ${byK[ky] ? `<div class="azlbl"><b>Seed yield across ${esc(l.grp)}</b><span>predicted values of every line in the class</span></div>${classHist(i, l, ky)}` : ''}
    <div class="tiny muted" style="margin-top:6px">From its own trial records (plain values, same trials as the trial mean). Untested traits read "not tested" and are never drawn as zero.</div></div>`;
}
function wirePerf(i, l, rows) {
  const box = $('#ptBody'); if (!box) return;
  const draw = k => {
    const ki = tIx(k), t = D.traits[ki];
    box.innerHTML = `<div class="azlbl"><b>Year by year</b><span>% above or below the trial mean</span></div>${vsTrialByYear(rows, ki)}
      <div class="azlbl"><b>Good trials and poor trials</b><span>its ${esc(t.label.toLowerCase())} against the trial mean</span></div>${normSvg(rows, ki) || '<div class="small muted">Fewer than 4 trials: not enough to judge stability.</div>'}
      <div class="azlbl"><b>By site</b><span>% of the trial mean, best first</span></div>${siteBars(rows, ki)}`;
    document.querySelectorAll('[data-pt]').forEach(b => b.classList.toggle('on', b.dataset.pt === k));
    LS.set('bean.pt', k);
  };
  document.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => draw(b.dataset.pt));
  const want = LS.get('bean.pt', 'yield'); draw(document.querySelector(`[data-pt="${want}"]`) ? want : document.querySelector('[data-pt]').dataset.pt);
}

/* ---------------- Compare: pictures ---------------- */
function cmpCharts(ids, ls) {
  const sets = ids.map((i, j) => ({ byK: Object.fromEntries(predOf(i).map(p => [p.k, p])), c: CMPCOL[j], name: ls[j].name }));
  const leg = `<div class="legend">${ls.map((l, j) => `<span><i style="background:${CMPCOL[j]}"></i>${esc(l.name)}</span>`).join('')}</div>`;
  // yield vs trial mean by year, one line per variety
  const ky = tIx('yield'), series = ids.map(i => { const by = {}; for (const r of obsOf(i)) if (r.k === ky && r.tm && r.year) (by[r.year] ||= []).push(100 * r.v / r.tm); return by; });
  const yrs = [...new Set(series.flatMap(s => Object.keys(s).map(Number)))].sort((a, b) => a - b);
  let yc = '';
  if (yrs.length >= 2) {
    const vals = series.flatMap(s => Object.values(s).map(mean));
    const lo = Math.min(80, ...vals) - 3, hi = Math.max(120, ...vals) + 3, W = 330, H = 170, l = 34, r = 8, t = 8, b = 22;
    const X = y => l + (yrs.indexOf(y)) / (yrs.length - 1) * (W - l - r), Y = v => t + (hi - v) / (hi - lo) * (H - t - b);
    const step = Math.ceil(yrs.length / 8);
    yc = `<div class="azlbl"><b>Seed yield, year by year</b><span>% of the trial mean</span></div><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Yield by year">
      ${[lo + 3, 100, hi - 3].map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 100 ? 'var(--ink2)' : 'var(--line)'}" ${v === 100 ? 'stroke-dasharray="4 3"' : ''}/>${svgT(l - 4, Y(v) + 3, Math.round(v) + '%', 'end')}`).join('')}
      ${yrs.map((y, j) => j % step === 0 || j === yrs.length - 1 ? svgT(X(y), H - 6, "'" + String(y).slice(2), 'middle') : '').join('')}
      ${series.map((s, j) => { const ys = Object.keys(s).map(Number).sort((a, b) => a - b); let d = ''; ys.forEach((y, q) => { d += `${q ? 'L' : 'M'}${X(y).toFixed(1)},${Y(mean(s[y])).toFixed(1)}`; });
        return `<path d="${d}" fill="none" stroke="${CMPCOL[j]}" stroke-width="2.4" stroke-linejoin="round"/>${ys.map(y => `<circle cx="${X(y).toFixed(1)}" cy="${Y(mean(s[y])).toFixed(1)}" r="3.2" fill="${CMPCOL[j]}"/>`).join('')}`; }).join('')}
    </svg>${leg}`;
  }
  return `<div class="card"><h3>At a glance</h3><div class="azlbl"><b>Against their classes</b><span>dot = better than that % of its class</span></div>${profileSvg(sets, 'class')}${leg}
    <div class="small muted">A missing dot = not tested for that trait.</div>${yc}</div>`;
}
/* Compare: adzuki colour rows (merged into the main table) */
function cmpAzRows(ids) {
  if (!ids.some(i => azOf(i))) return '';
  const cell = (i, f) => { const z = azOf(i); return `<td class="n">${z ? f(z) : '<span class="tiny muted">not measured</span>'}</td>`; };
  return `<tr class="azrow"><td>Seed-coat colour</td>${ids.map(i => cell(i, z => `${azBean(z.h, 30)}<span class="tiny">${esc(z.t || '')}</span>`)).join('')}</tr>
    <tr><td>Coat lightness<span class="tiny muted">L* (lower = darker)</span></td>${ids.map(i => cell(i, z => fmt(z.L))).join('')}</tr>
    <tr><td>Paste index<span class="tiny muted">Erimo = 100</span></td>${ids.map(i => cell(i, z => z.p == null ? '<span class="tiny muted">not available</span>' : fmt(z.p))).join('')}</tr>`;
}
function cmpAzChart(ids) {
  const m = ids.map((i, j) => azOf(i) ? { i, c: CMPCOL[j] } : null).filter(Boolean); if (!m.length) return '';
  return `<div class="card"><h3>Adzuki colour</h3><div class="azlbl"><b>Coat lightness</b><span>each stripe = one adzuki line in its colour</span></div>${azLadder('L', m, ['coat lightness', '← darker', 'lighter →'])}
    ${azLadder('p', m, ['paste', '← paler paste', 'deeper paste →']) ? `<div class="azlbl"><b>Paste depth</b><span>Erimo = 100</span></div>${azLadder('p', m, ['paste', '← paler paste', 'deeper paste →'])}` : ''}
    <div class="azlbl"><b>Seed size and colour</b><span>ringed in each line's compare colour</span></div>${azScatter(m)}</div>`;
}

/* ---------------- landing page: the adzuki colour ladder ---------------- */
function homeAzSection() {
  const all = azAll().slice().sort((a, b) => a.L - b.L); if (all.length < 10) return '';
  return `${secH('Adzuki coat colours', `${all.length} lines, darkest first · tap one`)}
  <div class="card"><div class="azgrid">${all.map(z => `<a href="${lineHref(z.name)}" title="${esc(z.name)} · L* ${fmt(z.L)}">${azBean(z.h, 30)}</a>`).join('')}</div>
    <div class="azlbl"><b>Seed size and colour</b><span>bigger seed at the same colour gives a paler paste</span></div>${azScatter([])}</div>`;
}

/* =====================================================================================
   Line page sub-tabs (phone.js VIEWS.line): Overview · Performance · Crosses & notes · Genomics · Family
   ===================================================================================== */
const SRCG = [['Sponsor / program', ''], ['Trial source', 'trial'], ['Check role', 'check'], ['Plot / entry code', 'code']];
function srcChips(l) {
  if (Array.isArray(l.src)) return l.src.map((xs, k) => xs.length ? `<span class="srcg"><span class="tiny muted">${SRCG[k][0]}</span> ${xs.map(x => `<span class="srcc ${SRCG[k][1]}">${esc(x)}</span>`).join('')}</span>` : '').join('');
  return l.sponsor ? esc(l.sponsor) : '';
}
function glanceTiles(c) {
  const f = (typeof fbOf === 'function' && fbOf(c.i)) || null, g = (D.gx && D.gx[c.i]) || null;
  const T = [[c.l.nrec || 0, 'records', '#c20430'], [c.trialYears.length, 'trial years', '#b7791f'], [c.sites.length, 'sites', '#284b7a'], [c.kids.length, 'progeny', '#2c5f4a']];
  if (f && f.n) T.push([f.n, 'crosses', '#7d1d2c']);
  if (g) T.push([g.p.length, 'SNP sets', '#3b6b8f']);
  return `<div class="glance">${T.map(([v, t, col]) => `<div class="gt" style="--gc:${col}"><b>${v}</b><span>${t}</span></div>`).join('')}</div>`;
}
const goBtn = (k, t) => `<button class="btn ghost small gobtn" data-go="${k}">${t} →</button>`;

function paneOverview(c) {
  const { i, l, preds, sites, trialYears } = c;
  const byK = Object.fromEntries(preds.map(p => [p.k, p]));
  const mk = Object.entries(l.markers);
  const f = (typeof fbOf === 'function' && fbOf(i)) || null, g = (D.gx && D.gx[i]) || null;
  const best = preds.filter(p => p.pct != null && p.t.dir !== 'range').map(p => ({ p, b: Math.round(better(p.t, p.pct)) })).sort((a, b) => b.b - a.b);
  return `<div class="card"><h3>Identity</h3><dl class="facts">
      ${years(l) ? `<dt>Years</dt><dd>${years(l)}${trialYears.length ? ` · in trials ${trialYears.length} yr` : ''}</dd>` : ''}
      ${l.pedigree ? `<dt>Pedigree</dt><dd>${esc(l.pedigree)}</dd>` : ''}${l.cross ? `<dt>Cross</dt><dd>${esc(l.cross)}</dd>` : ''}
      ${l.origin ? `<dt>Origin</dt><dd>${esc(l.origin)}</dd>` : ''}${l.entity ? `<dt>Type</dt><dd>${esc(l.entity)}</dd>` : ''}
      ${l.licence ? `<dt>Licence</dt><dd>${esc(l.licence)}</dd>` : ''}${l.src || l.sponsor ? `<dt>Source / program</dt><dd>${srcChips(l)}</dd>` : ''}
      <dt>Records</dt><dd>${l.nrec || 0}${sites.length ? ` · ${sites.length} site${sites.length === 1 ? '' : 's'}` : ''}</dd></dl></div>
    ${preds.length ? `<div class="card"><h3>Against its class <span class="r tiny">dot = better than that % of ${esc(l.grp)}</span></h3>${profileSvg([{ byK }], l.grp)}
      ${best.length ? `<div class="strengths">${best.slice(0, 3).map(x => `<span class="pill good">${esc(x.p.t.label)} · top ${100 - x.b || 1}%</span>`).join('')}${best.length > 3 ? best.slice(-2).filter(x => x.b < 33).map(x => `<span class="pill bad">${esc(x.p.t.label)} · weak</span>`).join('') : ''}</div>` : ''}
      ${goBtn('perf', 'Year by year, sites and canning')}</div>` : ''}
    ${mk.length ? `<div class="card"><h3>Lab markers</h3><div class="kv mk">${mk.map(([k, v]) => `<span class="${v === '+' ? 'plus' : v === '-' ? 'minus' : ''}">${esc(k)} <b>${esc(v)}</b></span>`).join('')}</div></div>` : ''}
    <div class="gocards">
      <a class="gocard" data-go="cross" style="--gc:#7d1d2c"><b>${f && f.n ? f.n : 0}</b><span>crosses in the field books</span><em>Crosses &amp; notes →</em></a>
      <a class="gocard" data-go="gx" style="--gc:#3b6b8f"><b>${g ? g.p.reduce((a, p) => a + p[2], 0).toLocaleString() : '–'}</b><span>${g ? 'SNP calls' : 'not genotyped'}</span><em>Genomics →</em></a>
      <a class="gocard" data-go="fam" style="--gc:#2c5f4a"><b>${c.kids.length}</b><span>progeny</span><em>Family →</em></a></div>
    ${l.notes ? `<div class="card"><h3>Notes</h3><div class="small">${esc(l.notes)}</div></div>` : ''}`;
}

function panePerf(c) {
  const { i, l, preds, rows } = c;
  return `${perfCard(i, l, preds, rows)}
  <div class="card"><h3>Predicted performance <span class="r tiny">tap a trait</span></h3>
    ${preds.length ? preds.map(p => traitBlock(p, l, rows)).join('') : '<div class="small muted">No trial records to predict from (or too few lines in its class).</div>'}
    ${(() => { const have = new Set(preds.map(p => p.k)); const nt = D.traits.filter((t, k) => !have.has(k)).map(t => t.label); return nt.length ? `<div class="small muted" style="margin-top:6px">Not tested (no value, not ranked): ${esc(nt.join(', '))}</div>` : ''; })()}
    <div class="tiny muted" style="margin-top:8px">Pedigree BLUP within ${esc(l.grp)}, as performance in an average trial of the last 5 years. Percentiles compare with every ${esc(l.grp)} line in the data.</div></div>
  ${azCard(i)}${canningCard(i, l)}${miCard(i, l)}`;
}

function crossYearSvg(cx) {
  const by = {}; cx.forEach(x => { if (x[1]) { by[x[1]] = by[x[1]] || [0, 0]; by[x[1]][x[2] === 'f' ? 0 : 1]++; } });
  const ys = Object.keys(by).map(Number).sort(); if (ys.length < 2) return '';
  const W = 356, H = 130, l = 26, b = 22, mx = Math.max(...ys.map(y => by[y][0] + by[y][1])), bw = Math.min(30, (W - l - 6) / ys.length - 4);
  const X = j => l + 4 + j * ((W - l - 6) / ys.length), Y = v => H - b - v / mx * (H - b - 14);
  const nF = ys.reduce((a, y) => a + by[y][0], 0), nM = ys.reduce((a, y) => a + by[y][1], 0);
  return `${sxLegend(nF, nM)}<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Crosses by year: red = used as female, blue = used as male">${ys.map((y, j) => { const [fm, ml] = by[y]; return `<rect x="${X(j)}" y="${Y(fm + ml)}" width="${bw}" height="${Y(fm) - Y(fm + ml)}" rx="2" fill="#284b7a"/><rect x="${X(j)}" y="${Y(fm)}" width="${bw}" height="${H - b - Y(fm)}" rx="2" fill="#c20430"/>${svgT(X(j) + bw / 2, H - 8, "'" + String(y).slice(2), 'middle', 'class="ax"')}${svgT(X(j) + bw / 2, Y(fm + ml) - 3, fm + ml, 'middle', 'class="pv"')}`; }).join('')}
    </svg>`;
}
/* colour key for the female / male counts (red = used as the female, blue = used as the male) */
const SX_F = '#c20430', SX_M = '#284b7a';
function sxLegend(nF, nM) {
  return `<div class="sxleg"><span><i style="background:${SX_F}"></i><b class="sx sx-f">♀</b> Female <span class="muted">(mother, seed parent)</span>${nF != null ? ` <b>${nF}</b>` : ''}</span>
    <span><i style="background:${SX_M}"></i><b class="sx sx-m">♂</b> Male <span class="muted">(father, pollen parent)</span>${nM != null ? ` <b>${nM}</b>` : ''}</span></div>`;
}
function paneCross(c) {
  const { i, l, kids } = c;
  const f = (typeof fbOf === 'function' && fbOf(i)) || null;
  const par = n => n ? (lineIx(n) != null ? `<a href="${lineHref(n)}">${seedImg(n, L(lineIx(n)).grp, 20)} ${esc(n)}</a>` : esc(n)) : '<span class="muted">–</span>';
  const adv = kids.filter(k => STAGE_RANK(k.l?.stage || '') >= 3).length, reg = kids.filter(k => k.l && isReg(k.l)).length;
  return `<div class="card xinfo"><h3>Cross information</h3><dl class="facts">
      <dt>Its own cross</dt><dd>${l.cross ? `<b>${esc(l.cross)}</b>` : '<span class="muted">no cross ID on file</span>'}</dd>
      <dt>Mother ♀</dt><dd>${par(l.p1)}</dd><dt>Father ♂</dt><dd>${par(l.p2)}</dd>
      ${l.pedigree ? `<dt>Pedigree</dt><dd>${esc(l.pedigree)}</dd>` : ''}
      <dt>Used as a parent</dt><dd>${esc(l.parentyrs || 'not recorded in the database')}</dd></dl>
    <div class="glance">${[[kids.length, 'progeny', '#2c5f4a'], [adv, 'reached Advanced+', '#b7791f'], [reg, 'registered', '#c20430'], [f ? f.n : 0, 'crosses in the books', '#284b7a']].map(([v, t, col]) => `<div class="gt" style="--gc:${col}"><b>${v}</b><span>${t}</span></div>`).join('')}</div>
    ${f && (f.cx || []).length ? `<div class="azlbl"><b>Crosses by year</b><span>${f.cx.length < f.n ? `latest ${f.cx.length} of ${f.n}` : 'from the field books'}</span></div>${crossYearSvg(f.cx)}` : ''}</div>
  ${fbCard(i, l)}`;
}

function gxDonut(vals, cols, label, sub) {
  const t = vals.reduce((a, b) => a + b, 0) || 1, R = 46, C = 2 * Math.PI * R; let off = 0;
  return `<svg class="donut" viewBox="0 0 120 120" role="img" aria-label="${esc(label)}"><circle cx="60" cy="60" r="${R}" fill="none" stroke="var(--line)" stroke-width="16"/>
    ${vals.map((v, k) => { const d = v / t * C; const s = `<circle cx="60" cy="60" r="${R}" fill="none" stroke="${cols[k]}" stroke-width="16" stroke-dasharray="${d.toFixed(2)} ${(C - d).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 60 60)"/>`; off += d; return s; }).join('')}
    <text x="60" y="58" text-anchor="middle" class="dn">${esc(label)}</text><text x="60" y="74" text-anchor="middle" class="ax">${esc(sub)}</text></svg>`;
}
function chromSvg(ch) {
  const W = 356, H = 150, l = 30, b = 20, bw = (W - l - 6) / ch.length - 5;
  const X = j => l + 3 + j * ((W - l - 6) / ch.length), Y = v => 8 + (100 - v) / 100 * (H - b - 8);
  const seg = [[3, '#2f7d5b'], [1, '#b7791f'], [4, '#c20430'], [2, '#d9d2c3']];   // ref, het, alt, missing (indices in a chr row)
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Calls by chromosome">${ch.map((r, j) => { let acc = 0; return seg.map(([k, col]) => { const v = r[k] || 0; const y0 = Y(acc + v), h = Y(acc) - Y(acc + v); acc += v; return `<rect x="${X(j)}" y="${y0}" width="${bw}" height="${Math.max(h, 0)}" fill="${col}"/>`; }).join('') + svgT(X(j) + bw / 2, H - 6, String(r[0]).replace('Chr', ''), 'middle', 'class="ax"'); }).join('')}
    ${[0, 50, 100].map(v => svgT(l - 4, Y(v) + 3, v + '%', 'end', 'class="ax"')).join('')}</svg>`;
}
function paneGenomics(c) {
  const { i, l } = c; const g = (D.gx && D.gx[i]) || null; const mk = Object.entries(l.markers);
  const markers = mk.length ? `<div class="card"><h3>Lab gene markers</h3><div class="kv mk">${mk.map(([k, v]) => `<span class="${v === '+' ? 'plus' : v === '-' ? 'minus' : ''}">${esc(k)} <b>${esc(v)}</b></span>`).join('')}</div><div class="tiny muted" style="margin-top:6px">+ carries the resistance / trait allele, − lacks it, H heterozygous.</div></div>` : '';
  if (!g) return `<div class="card"><h3>Genomics</h3><div class="small muted">${esc(l.name)} has no genome-wide SNP data on this phone${D.gx_meta ? '' : ' (the phone data was built without the Genotype database)'}.</div></div>${markers}`;
  const P = g.p.slice().sort((a, b) => b[2] - a[2]), p0 = P[0];
  const tot = P.reduce((a, p) => a + p[2], 0), het = Math.max(...P.map(p => p[3])), miss = Math.min(...P.map(p => p[4]));
  const pool = g.pool, poolCol = pool && /andean/i.test(pool[0]) ? '#a3243b' : '#2c5f4a';
  return `<div class="card gxc"><h3>SNP data</h3>
    <div class="glance">${[[P.length, 'SNP data sets', '#3b6b8f'], [tot.toLocaleString(), 'SNP calls', '#284b7a'], [het.toFixed(1) + "%", "het", het > 10 ? '#c20430' : '#b7791f'], [miss.toFixed(1) + '%', 'missing', '#6b6257']].map(([v, t, col]) => `<div class="gt" style="--gc:${col}"><b>${v}</b><span>${t}</span></div>`).join('')}</div>
    <div class="gxrow">${gxDonut([p0[5] || 0, (p0[3] || 0) * (100 - p0[4]) / 100, p0[6] || 0, p0[4] || 0], ['#2f7d5b', '#b7791f', '#c20430', '#d9d2c3'], (100 - p0[4]).toFixed(0) + '%', 'called')}
      <div class="gxleg"><div class="tiny muted">${esc(p0[1])}</div>${[['#2f7d5b', '0 · reference', p0[5]], ['#b7791f', '1 · heterozygous', (p0[3] || 0) * (100 - p0[4]) / 100], ['#c20430', '2 · alternative', p0[6]], ['#d9d2c3', 'missing', p0[4]]].map(([col, t, v]) => `<div><i style="background:${col}"></i>${t} <b>${v == null ? '–' : v.toFixed(1) + '%'}</b></div>`).join('')}</div></div>
    ${het > 10 ? '<div class="note small">More than 10% heterozygous calls: an early generation, a seed mix or an outcross. Check before using as a parent.</div>' : ''}
    ${g.chr ? `<div class="azlbl"><b>Calls by chromosome</b><span>Pv01–Pv11 · ${esc((D.gx_meta?.platforms || {})[g.chrp] || g.chrp)}</span></div>${chromSvg(g.chr)}` : ''}
    <div class="tw"><table><thead><tr><th>Data set</th><th class="num">Called</th><th class="num">Het</th><th class="num">Missing</th></tr></thead><tbody>${P.map(p => `<tr><td class="small">${esc(p[1])}</td><td class="num">${p[2].toLocaleString()}</td><td class="num ${p[3] > 10 ? 'bad' : ''}">${p[3].toFixed(1)}%</td><td class="num">${p[4].toFixed(1)}%</td></tr>`).join('')}</tbody></table></div></div>
  ${pool ? `<div class="card"><h3>Gene pool</h3><div class="poolbar"><span style="width:${Math.round(pool[1] * 100)}%;background:${poolCol}"></span></div><div class="small"><b style="color:${poolCol}">${esc(pool[0])}</b> · ${Math.round(pool[1] * 100)}% confident</div></div>` : ''}
  ${(g.rel || []).length ? `<div class="card"><h3>Closest relatives by DNA</h3>${g.rel.map(r => { const j = lineIx(r[0]); const w = Math.max(4, Math.min(100, r[1] * 50)); return `<div class="relrow">${j != null ? `<a href="${lineHref(r[0])}">${seedImg(r[0], L(j).grp, 22)} ${esc(r[0])}</a>` : `<span>${esc(r[0])}</span>`}<span class="relbar"><i style="width:${w}%"></i></span><b>${r[1].toFixed(2)}</b>${r[2] ? '' : '<span class="tiny muted">est.</span>'}</div>`; }).join('')}
    <div class="tiny muted" style="margin-top:6px">Genomic relationship across all SNP data sets (≈1 for full sibs of inbred parents, ≈2 for the same line); "est." = estimated through relatives, no shared SNP set.</div></div>` : ''}
  ${markers}
  <div class="tiny muted" style="margin:0 4px 12px">${esc(D.gx_meta?.note || '')} Genomic predictions, marker scans and the genome browser are in Genomics on the PC.</div>`;
}

function paneFamily(c) {
  const { l, kids } = c;
  const st = {}; kids.forEach(k => { const s = k.l ? (isReg(k.l) ? 'Registered' : (k.l.stage || 'other')) : 'not in database'; st[s] = (st[s] || 0) + 1; });
  const stE = Object.entries(st).sort((a, b) => STAGE_RANK(b[0]) - STAGE_RANK(a[0])), mx = Math.max(1, ...stE.map(e => e[1]));
  return `<div class="card"><h3>Pedigree <span class="r tiny" id="gensLbl"></span></h3><div id="ped"></div>
    <div class="row" style="display:flex;gap:6px;margin-top:8px">${[2, 3, 4, 6].map(g => `<button class="chip" data-gens="${g}">${g} gen</button>`).join('')}</div></div>
  <div class="card"><h3>Progeny <span class="r tiny">${kids.length} line${kids.length === 1 ? '' : 's'} with ${esc(l.name)} as a parent</span></h3>
    ${stE.length > 1 ? `<div class="stbars">${stE.map(([s, n]) => `<div><span>${esc(s)}</span><i style="width:${n / mx * 100}%;background:${/regist/i.test(s) ? '#c20430' : STAGE_RANK(s) >= 3 ? '#b7791f' : '#2c5f4a'}"></i><b>${n}</b></div>`).join('')}</div>` : ''}
    ${kids.length ? `<div class="list" style="margin:0">${kids.slice(0, 40).map(k => k.i != null ? lineItem(k.i) : `<div class="item"><div class="nm">${esc(k.n)}</div></div>`).join('')}</div>
      ${kids.length > 40 ? `<div class="small muted" style="margin-top:6px">and ${kids.length - 40} more</div>` : ''}` : '<div class="small muted">None recorded.</div>'}</div>`;
}

/* Landing page: the collection's DNA (from D.gx) */
function homeGxSection() {
  if (!D.gx || !Object.keys(D.gx).length) return '';
  const G = Object.entries(D.gx).map(([i, g]) => ({ i: +i, g, l: L(+i) }));
  const pools = {}; G.forEach(x => { const p = x.g.pool ? x.g.pool[0] : 'not placed'; pools[p] = (pools[p] || 0) + 1; });
  const pe = Object.entries(pools).sort((a, b) => b[1] - a[1]), pc = p => /andean/i.test(p) ? '#a3243b' : /middle|meso/i.test(p) ? '#2c5f4a' : '#d9d2c3';
  const byC = {}; D.lines.forEach((r, i) => { const g = D.groups[r[IDX.c.grp]]; byC[g] = byC[g] || [0, 0]; byC[g][0]++; if (D.gx[i]) byC[g][1]++; });
  const ce = Object.entries(byC).filter(e => e[1][1]).sort((a, b) => b[1][1] - a[1][1]).slice(0, 9), cmx = Math.max(...ce.map(e => e[1][1]));
  const het = G.map(x => Math.max(...x.g.p.map(p => p[3]))), bins = [0, 1, 2, 5, 10, 20, 100], hb = bins.slice(0, -1).map((b, k) => het.filter(h => h >= b && h < bins[k + 1]).length), hmx = Math.max(...hb, 1);
  return `${secH('The DNA of the collection', `${G.length.toLocaleString()} lines with SNP data`)}
  <div class="card"><div class="gxrow">${gxDonut(pe.map(e => e[1]), pe.map(e => pc(e[0])), G.length.toLocaleString(), 'genotyped')}
    <div class="gxleg"><div class="tiny muted">Gene pool</div>${pe.map(([p, n]) => `<div><i style="background:${pc(p)}"></i>${esc(p)} <b>${n.toLocaleString()}</b></div>`).join('')}</div></div>
    <div class="azlbl"><b>Genotyped lines by class</b><span>share of the class with SNP data</span></div>
    <div class="stbars">${ce.map(([g, [n, k]]) => `<div><span>${esc(g)}</span><i style="width:${k / cmx * 100}%;background:${CLASSCOL[g] || '#c9a46b'}"></i><b>${k}</b></div>`).join('')}</div>
    <div class="azlbl"><b>Residual heterozygosity</b><span>% heterozygous SNP calls per line</span></div>
    <div class="stbars">${hb.map((n, k) => `<div><span>${bins[k]}–${bins[k + 1] === 100 ? '' : bins[k + 1]}%</span><i style="width:${n / hmx * 100}%;background:${bins[k] >= 10 ? '#c20430' : bins[k] >= 5 ? '#b7791f' : '#2f7d5b'}"></i><b>${n}</b></div>`).join('')}</div>
    <div class="tiny muted">Open any line → Genomics for its SNP calls by chromosome, gene pool and closest relatives.</div></div>`;
}

/* =====================================================================================
   Cross two lines (#/cross/A||B): any two lines as a potential cross, from the data on the phone
   ===================================================================================== */
const PA = '#c20430', PB = '#2c5f4a', PM = '#b7791f';
const pairHref = (a, b) => '#/cross/' + enc(a || '') + '||' + enc(b || '');
function pairPicker(which, cur) {
  return `<div class="ppick" data-which="${which}"><div class="search" style="position:static;padding:0;margin:0"><input type="search" data-pq="${which}" placeholder="Parent ${which.toUpperCase()}: type a line" value="${esc(cur || '')}" autocomplete="off" autocapitalize="characters" spellcheck="false"></div><div data-pres="${which}"></div></div>`;
}
VIEWS.cross = arg => {
  const [ra, rb] = String(arg || '').split('||');
  const st = LS.get('bean.pair', { a: '', b: '' });
  const a = ra != null && ra !== '' ? ra : st.a, b = rb != null && rb !== '' ? rb : (ra ? '' : st.b);
  const ia = a ? lineIx(a) : null, ib = b ? lineIx(b) : null;
  LS.set('bean.pair', { a: ia != null ? L(ia).name : a, b: ib != null ? L(ib).name : b });
  const head = `<div class="eyebrow">Crosses</div><h1>Cross two lines</h1>`;
  if (ia == null || ib == null || ia === ib) {
    $('#main').innerHTML = `${head}<p class="lead">Pick two lines to see them as a potential cross: what each parent brings, the family's expected profile, gene markers, crossing notes, pedigree and DNA.</p>
      <div class="card">${ia != null ? `<div class="item">${seedImg(L(ia).name, L(ia).grp, 34)}<div style="flex:1"><div class="nm">${esc(L(ia).name)}</div><div class="sub">Parent A · ${esc(L(ia).cls || L(ia).grp)}</div></div><a class="x" href="${pairHref('', b)}">×</a></div>` : pairPicker('a', a)}
      ${ib != null && ib !== ia ? `<div class="item">${seedImg(L(ib).name, L(ib).grp, 34)}<div style="flex:1"><div class="nm">${esc(L(ib).name)}</div><div class="sub">Parent B · ${esc(L(ib).cls || L(ib).grp)}</div></div><a class="x" href="${pairHref(ia != null ? L(ia).name : a, '')}">×</a></div>` : pairPicker('b', '')}</div>
      ${S.cmp.length >= 2 ? `<a class="btn ghost" style="display:block;margin-bottom:12px" href="${pairHref(S.cmp[0], S.cmp[1])}">Use the first two lines in Compare: ${esc(S.cmp[0])} × ${esc(S.cmp[1])}</a>` : ''}
      ${S.pins.length ? `<div class="card"><h3>Pinned lines</h3><div class="chips" style="flex-wrap:wrap">${S.pins.slice(0, 16).map(p => `<a class="chip" href="${ia == null ? pairHref(p, b) : pairHref(L(ia).name, p)}">${esc(p)}</a>`).join('')}</div></div>` : ''}`;
    document.querySelectorAll('[data-pq]').forEach(q => q.oninput = () => {
      const w = q.dataset.pq, v = q.value.trim(), box = document.querySelector(`[data-pres="${w}"]`);
      if (!v) { box.innerHTML = ''; return; }
      box.innerHTML = `<div class="list" style="margin:4px 0 0">${searchLines(v, '').slice(0, 8).map(i => { const l = L(i); return `<a class="item" href="${w === 'a' ? pairHref(l.name, ib != null ? L(ib).name : b) : pairHref(ia != null ? L(ia).name : a, l.name)}">${seedImg(l.name, l.grp, 30)}<div><div class="nm">${esc(l.name)}</div><div class="sub">${esc(l.cls || l.grp)}${l.aka ? ' · ' + esc(l.aka) : ''}</div></div></a>`; }).join('')}</div>`;
    });
    return;
  }
  const A = L(ia), B = L(ib);
  const PAx = Object.fromEntries(predOf(ia).map(p => [p.k, p])), PBx = Object.fromEntries(predOf(ib).map(p => [p.k, p]));
  const T = D.traits.map((t, k) => ({ t, k, a: PAx[k], b: PBx[k] })).filter(x => x.a || x.b);
  const good = p => p && p.pct != null && p.t.dir !== 'range' ? better(p.t, p.pct) : null;
  const kin = kinship(A.name, B.name);
  const anA = ancestors(A.name, 6), anB = ancestors(B.name, 6);
  const shared = [...anA.keys()].filter(x => anB.has(x)).sort((x, y) => anA.get(x) + anB.get(x) - anA.get(y) - anB.get(y));
  const made = [...new Set([...(IDX.children.get(A.name) || [])].filter(c => (D.par[c] || []).includes(B.name)))];
  const fa = (typeof fbOf === 'function' && fbOf(ia)) || null, fbB = (typeof fbOf === 'function' && fbOf(ib)) || null;
  const prev = [...((fa && fa.cx) || []).filter(c => norm(c[3]) === norm(B.name)), ...((fbB && fbB.cx) || []).filter(c => norm(c[3]) === norm(A.name))];
  const prevU = [...new Map(prev.map(c => [c[0], c])).values()];
  const iss = f => (f && f.iss || []).map(x => ({ label: x[0], v: x[1], k: x[2], n: x[3], r: x[4] })).filter(x => ['line', 'both'].includes(x.v));
  const iA = iss(fa), iB = iss(fbB), sharedIss = iA.filter(x => iB.some(y => y.label === x.label)).map(x => x.label);
  const gA = (D.gx && D.gx[ia]) || null, gB = (D.gx && D.gx[ib]) || null;
  const relDNA = (() => { const r = (gA?.rel || []).find(x => x[0] === B.name) || (gB?.rel || []).find(x => x[0] === A.name); return r ? r[1] : null; })();
  const mks = [...new Set([...Object.keys(A.markers), ...Object.keys(B.markers)])].map(m => {
    const x = A.markers[m], y = B.markers[m], px = x === '+' ? 1 : x === '-' ? 0 : null, py = y === '+' ? 1 : y === '-' ? 0 : null;
    return { m, x, y, e: px == null || py == null ? null : (px + py) / 2 };
  });
  const same = A.grp === B.grp;
  // summary
  const sm = [];
  sm.push(`${same ? 'Within-class' : 'Interclass'} cross: ${A.cls || A.grp} × ${B.cls || B.grp}.${same ? '' : ' The family will segregate for seed type.'}`);
  const brA = T.filter(x => good(x.a) != null && good(x.b) != null && good(x.a) - good(x.b) >= 15).map(x => x.t.label.toLowerCase());
  const brB = T.filter(x => good(x.a) != null && good(x.b) != null && good(x.b) - good(x.a) >= 15).map(x => x.t.label.toLowerCase());
  if (brA.length) sm.push(`${A.name} brings better ${brA.slice(0, 5).join(', ')}.`);
  if (brB.length) sm.push(`${B.name} brings better ${brB.slice(0, 5).join(', ')}.`);
  const bothGood = T.filter(x => (good(x.a) ?? 0) >= 70 && (good(x.b) ?? 0) >= 70).map(x => x.t.label.toLowerCase());
  if (bothGood.length) sm.push(`Both in the top 30% for ${bothGood.slice(0, 4).join(', ')}.`);
  const bothBad = T.filter(x => good(x.a) != null && good(x.b) != null && good(x.a) < 30 && good(x.b) < 30).map(x => x.t.label.toLowerCase());
  if (bothBad.length) sm.push(`Neither is good for ${bothBad.slice(0, 4).join(', ')}.`);
  sm.push(kin < 0.01 ? 'Unrelated in the pedigree records.' : `Pedigree coancestry ${kin.toFixed(2)}${kin >= .25 ? ': closely related, less new variation' : ''}.`);
  const fixM = mks.filter(x => x.e === 1).map(x => x.m), segM = mks.filter(x => x.e === .5).map(x => x.m);
  if (fixM.length) sm.push(`Both carry ${fixM.join(', ')}: fixed in the family.`);
  if (segM.length) sm.push(`Segregating (one parent): ${segM.join(', ')}.`);
  if (sharedIss.length) sm.push(`Both parents tend to give ${sharedIss.join(', ').toLowerCase()} in their crosses.`);
  if (made.length || prevU.length) sm.push(`Crossed before: ${prevU.length ? prevU.map(c => c[0]).join(', ') : ''}${made.length ? `${prevU.length ? '; ' : ''}${made.length} line(s) in the database` : ''}.`);
  if (gA?.pool && gB?.pool && gA.pool[0] !== gB.pool[0]) sm.push(`Inter-gene-pool cross (${gA.pool[0]} × ${gB.pool[0]}): wide variation, more linkage drag.`);
  const tiles = [[T.length, 'traits', '#284b7a'], [brA.length, `${A.name} better`, PA], [brB.length, `${B.name} better`, PB], [kin.toFixed(2), 'kinship', '#6b6257'], [shared.length, 'shared anc.', '#b7791f'], [segM.length, 'markers split', '#3b6b8f'], [prevU.length + made.length, 'made before', '#7d1d2c']];
  if (relDNA != null) tiles.push([relDNA.toFixed(2), 'DNA relationship', '#2c5f4a']);
  const par = (l, col, sym, i) => `<a class="ppar" href="${lineHref(l.name)}" style="--pc:${col}">${seedOf(l.name) ? seedImg(l.name, l.grp, 54, true) : bean(l.grp)}<b>${esc(l.name)}</b><span>${sym} ${esc(l.cls || l.grp)}</span><span class="tiny">${esc(l.stage || '')}</span></a>`;
  const tab = LS.get('bean.ptab', 'traits');
  $('#main').innerHTML = `${head}
    <div class="phead">${par(A, PA, '♀', ia)}<div class="px">×<span>${same ? 'same class' : 'interclass'}</span><a href="${pairHref(B.name, A.name)}" class="tiny">⇄ swap</a></div>${par(B, PB, '♂', ib)}</div>
    <div class="glance">${tiles.map(([v, t, col]) => `<div class="gt" style="--gc:${col}"><b>${v}</b><span>${esc(t)}</span></div>`).join('')}</div>
    <div class="card psum"><h3>In short</h3><ul class="fbsum">${sm.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      <div class="row" style="display:flex;gap:6px;margin-top:8px"><a class="btn ghost small grow" href="${pairHref('', '')}">Pick other lines</a></div></div>
    <div class="ltabs" id="ptabs">${[['traits', 'Traits'], ['markers', 'Markers'], ['notes', 'Crossing notes'], ['dna', 'DNA'], ['ped', 'Pedigree']].map(([k, t]) => `<button data-pt2="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div><div id="ppane"></div>`;
  const panes = {
    traits: () => {
      const byA = Object.fromEntries(T.filter(x => x.a).map(x => [x.k, x.a])), byB = Object.fromEntries(T.filter(x => x.b).map(x => [x.k, x.b]));
      return `<div class="card"><h3>Both parents within their class <span class="r tiny"><i class="dotk" style="background:${PA}"></i>${esc(A.name)} <i class="dotk" style="background:${PB}"></i>${esc(B.name)}</span></h3>${profileSvg([{ byK: byA, c: PA }, { byK: byB, c: PB }], same ? A.grp : 'class')}</div>
      <div class="card"><h3>Trait by trait</h3><div class="tw"><table><thead><tr><th>Trait</th><th class="n" style="color:${PA}">${esc(A.name)}</th><th class="n" style="color:${PB}">${esc(B.name)}</th><th class="n">Mid</th></tr></thead><tbody>${T.map(x => { const va = x.a?.v, vb = x.b?.v, ga = good(x.a), gb = good(x.b);
        return `<tr><td>${esc(x.t.label)}<span class="tiny muted">${esc(x.t.unit)}</span></td><td class="n ${ga != null && gb != null && ga - gb >= 15 ? 'best' : ''}">${va == null ? '–' : fmt(va)}${ga != null ? `<span class="tiny muted">${Math.round(ga)}th</span>` : ''}</td><td class="n ${ga != null && gb != null && gb - ga >= 15 ? 'best' : ''}">${vb == null ? '–' : fmt(vb)}${gb != null ? `<span class="tiny muted">${Math.round(gb)}th</span>` : ''}</td><td class="n">${va != null && vb != null ? fmt((va + vb) / 2) : '–'}</td></tr>`; }).join('')}</tbody></table></div>
        <div class="tiny muted" style="margin-top:6px">Mid = average of the two parents' predicted values: where a family of inbred lines centres. Percentiles: 100 = best of its class.</div></div>
      ${D.can[ia] || D.can[ib] ? `<div class="card"><h3>Canning index</h3>${[[A, ia, PA], [B, ib, PB]].map(([l, i, col]) => `<div class="relrow" style="grid-template-columns:minmax(0,1.2fr) 1.4fr auto"><span>${esc(l.name)}</span>${D.can[i]?.i != null ? `<span class="relbar"><i style="width:${Math.max(3, Math.min(100, 50 + D.can[i].i * 25))}%;background:${col}"></i></span><b>${(D.can[i].i > 0 ? '+' : '') + (+D.can[i].i).toFixed(2)}</b>` : '<span class="tiny muted">not tested</span><b></b>'}</div>`).join('')}</div>` : ''}`;
    },
    markers: () => mks.length ? `<div class="card"><h3>Gene markers in the family</h3>${mks.map(x => `<div class="mkrow"><b>${esc(x.m)}</b><span class="mkc ${x.x === '+' ? 'plus' : ''}">${esc(x.x || '?')}</span><span class="mkc ${x.y === '+' ? 'plus' : ''}">${esc(x.y || '?')}</span><span class="relbar"><i style="width:${x.e == null ? 0 : x.e * 100}%;background:${x.e === 1 ? '#2f7d5b' : '#b7791f'}"></i></span><em>${x.e == null ? '?' : Math.round(x.e * 100) + '%'}</em></div>`).join('')}
      <div class="tiny muted" style="margin-top:8px">Columns: ${esc(A.name)} · ${esc(B.name)} · share of RIL lines expected to carry the favourable allele (100% if both carry it, ~50% if one does).</div></div>` : '<div class="card small muted">No marker calls for these two lines.</div>',
    notes: () => {
      const one = (l, f, col, ii) => `<div class="card" style="border-top:4px solid ${col}"><h3>${esc(l.name)} as a parent${f && f.n ? ` <span class="r tiny">${f.n} crosses</span>` : ''}</h3>${f ? `<ul class="fbsum">${(f.sum || []).slice(0, 4).map(s => `<li>${esc(s)}</li>`).join('')}</ul>${ii.length ? `<div class="small" style="margin-top:6px"><b>Follows it:</b> ${ii.map(x => `<span class="pill ${x.v === 'line' ? 'bad' : 'mid'}">${esc(x.label)} ${x.k}/${x.n}</span>`).join(' ')}</div>` : '<div class="small muted">No issue follows it above the program rate.</div>'}${(f.why || []).length ? `<div class="small" style="margin-top:6px">Chosen for ${f.why.map(w => `<span class="chip on">${esc(w[0])}</span>`).join(' ')}</div>` : ''}<a class="tiny" href="${lineHref(l.name)}" onclick="LS.set('bean.ltab','cross')">All its crossing notes →</a>` : '<div class="small muted">Not a crossing parent in the field books 2019-2026.</div>'}</div>`;
      return `${sharedIss.length ? `<div class="card note"><b>Both parents tend to give:</b> ${esc(sharedIss.join(', '))}. Expect it in this family.</div>` : ''}
        <div class="card"><h3>Earlier crosses of this pair</h3>${prevU.length ? `<div class="tw"><table><thead><tr><th>Cross</th><th>Yr</th><th>Got to</th><th>Issues</th></tr></thead><tbody>${prevU.map(c => `<tr><td>${esc(c[0])}</td><td>${c[1] ?? ''}</td><td class="tiny">${esc(c[4] || '–')}</td><td class="tiny">${esc((c[5] || []).join(', ') || '–')}</td></tr>`).join('')}</tbody></table></div>` : '<div class="small muted">Not among the latest crosses of either parent in the books.</div>'}
          ${made.length ? `<div class="small" style="margin-top:8px"><b>Lines from this pair in the database:</b></div><div class="list" style="margin:4px 0 0">${made.slice(0, 12).map(n => lineIx(n) != null ? lineItem(lineIx(n)) : `<div class="item"><div class="nm">${esc(n)}</div></div>`).join('')}</div>` : ''}</div>
        ${one(A, fa, PA, iA)}${one(B, fbB, PB, iB)}`;
    },
    dna: () => {
      const one = (l, g, col) => `<div class="card" style="border-top:4px solid ${col}"><h3>${esc(l.name)}</h3>${g ? `<div class="small">${g.p.map(p => esc(p[1])).join(' · ')}</div><div class="kv" style="margin-top:6px"><span>Het <b>${Math.max(...g.p.map(p => p[3])).toFixed(1)}%</b></span><span>Missing <b>${Math.min(...g.p.map(p => p[4])).toFixed(1)}%</b></span>${g.pool ? `<span>Pool <b>${esc(g.pool[0])}</b></span>` : ''}</div>${g.chr ? chromSvg(g.chr) : ''}` : '<div class="small muted">Not genotyped.</div>'}</div>`;
      const common = gA && gB ? gA.p.map(p => p[0]).filter(k => gB.p.some(q => q[0] === k)) : [];
      return `<div class="card"><h3>DNA of the pair</h3><div class="glance">${[[relDNA == null ? '–' : relDNA.toFixed(2), 'DNA relationship', '#2c5f4a'], [common.length, 'shared SNP sets', '#3b6b8f'], [gA?.pool && gB?.pool ? (gA.pool[0] === gB.pool[0] ? 'same' : 'different') : '–', 'gene pool', gA?.pool && gB?.pool && gA.pool[0] !== gB.pool[0] ? '#a3243b' : '#6b6257']].map(([v, t, col]) => `<div class="gt" style="--gc:${col}"><b>${v}</b><span>${t}</span></div>`).join('')}</div>
        <div class="tiny muted">${relDNA == null ? 'The DNA relationship is shown when one is among the other\'s closest relatives; the PC (Crosses → Cross two lines → Genomics) predicts the family mean and spread from the SNPs for any genotyped pair.' : 'Genomic relationship across all SNP data sets.'}</div></div>${one(A, gA, PA)}${one(B, gB, PB)}`;
    },
    ped: () => `<div class="card"><h3>Relatedness</h3><div class="glance">${[[kin.toFixed(3), 'coancestry', '#6b6257'], [shared.length, 'shared ancestors', '#b7791f']].map(([v, t, col]) => `<div class="gt" style="--gc:${col}"><b>${v}</b><span>${t}</span></div>`).join('')}</div>
      ${shared.length ? `<div class="tw"><table><thead><tr><th>Shared ancestor</th><th class="n">Gen. in ${esc(A.name)}</th><th class="n">in ${esc(B.name)}</th></tr></thead><tbody>${shared.slice(0, 12).map(x => `<tr><td>${lineIx(x) != null ? `<a href="${lineHref(x)}">${esc(x)}</a>` : esc(x)}</td><td class="n">${anA.get(x)}</td><td class="n">${anB.get(x)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="small muted">No common ancestor within 6 generations.</div>'}</div>
      <div class="card" style="border-top:4px solid ${PA}"><h3>${esc(A.name)}</h3><div id="pedA"></div></div><div class="card" style="border-top:4px solid ${PB}"><h3>${esc(B.name)}</h3><div id="pedB"></div></div>`,
  };
  const draw = k => {
    LS.set('bean.ptab', k); document.querySelectorAll('[data-pt2]').forEach(b => b.classList.toggle('on', b.dataset.pt2 === k));
    const box = $('#ppane'); box.classList.remove('view-in'); void box.offsetWidth; box.classList.add('view-in');
    box.innerHTML = (panes[k] || panes.traits)();
    if (k === 'ped') { $('#pedA').innerHTML = pedTree(A.name, 3); $('#pedB').innerHTML = pedTree(B.name, 3); }
  };
  document.querySelectorAll('[data-pt2]').forEach(b => b.onclick = () => draw(b.dataset.pt2));
  draw(panes[tab] ? tab : 'traits');
};
