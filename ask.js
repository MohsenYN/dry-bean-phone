/* Phone edition: "Ask the records". An assistant that runs entirely on the phone, on the data copy in beans.dat:
   no server, no API key, works with no signal. Voice uses the phone's own speech recognition (where the browser
   offers it) and the phone's own text-to-speech. Answers come only from the program's records and the model
   predictions in the data file; a trait a line was never tested for is said to be "not tested", never guessed. */
'use strict';

const ASK = { log: LS.get('bean.chat', []), speakAll: LS.get('bean.speak', false), listening: false };
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

/* ---------- understanding the question ---------- */
const TRAIT_WORDS = [
  ['relyield', /relative yield|% of (the )?trial|rel(ative)? ?yld/],
  ['yield', /yield|yld|productiv|kg\/?ha|high.?yield/],
  ['dap', /maturity|matur|early|earliest|late |latest|days to|dap\b/],
  ['harv', /harvest|upright|lodg|standability|architecture/],
  ['sw100', /seed (weight|size)|100.?seed|(big|bigg?est|large|largest|small|smallest|heav\w*) seeds?|sw100/],
  ['height', /height|tall/],
  ['greenstem', /green ?stem/],
  ['anth_pod', /anth\w* (on|of|in)? ?pods?|pod anth/],
  ['anth_leaf', /anthrac|anth\b/],
  ['cbb', /bacterial|common blight|cbb|\bblight/],
  ['wm', /white ?mou?ld|\bwm\b|sclerotin/],
  ['rr', /root ?rot|\brr\b|fusarium/],
];
const CLASS_WORDS = [['Great Northern', /great northern|\bgn\b/], ['Small red', /small red|\bred bean|\breds?\b/], ['Navy', /nav(y|ies)|white bean/], ['Black', /black/],
  ['Kidney', /kidney/], ['Cranberry', /cranberr/], ['Pinto', /pinto/], ['Yellow', /yellow/], ['Otebo', /otebo/], ['Azuki', /a?d?zuki|adzuki/], ['Kintoki', /kintoki/], ['Pink', /pink/]];
const spaced = s => ' ' + String(s || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim() + ' ';
let _names = null;
const CLASS_NAMES = new Set(['NAVY', 'BLACK', 'KIDNEY', 'CRANBERRY', 'PINTO', 'SMALL RED', 'GREAT NORTHERN', 'YELLOW', 'OTEBO', 'AZUKI', 'KINTOKI', 'PINK', 'OTHER', 'UNKNOWN']);
function nameIndex() {
  if (_names) return _names;
  _names = [];
  D.lines.forEach((r, i) => {
    const n = r[IDX.c.name], sp = spaced(n);
    if (CLASS_NAMES.has(sp.trim()) || /^ (BLACK|NAVY|RED|WHITE|PINK|YELLOW|BEST|TOP|EARLY|LATE) $/.test(sp)) return;   // class words, not lines
    if (sp.replace(/ /g, '').length >= 3) _names.push([sp, i]);
    String(r[IDX.c.aka] || '').split(/;\s*/).forEach(a => { const sa = spaced(a); if (sa.replace(/ /g, '').length >= 5 && /\d/.test(sa)) _names.push([sa, i]); });
  });
  _names.sort((a, b) => b[0].length - a[0].length);
  return _names;
}
function linesIn(text) {
  let T = spaced(text); const out = [];
  for (const [sp, i] of nameIndex()) {
    if (T.includes(sp) && !out.includes(i)) {
      const words = sp.trim().split(' ');
      if (words.length === 1 && sp.length < 7 && !/\d/.test(sp) && !(D.lines[i][IDX.c.nrec] > 0)) continue;   // short untested names are too ambiguous
      if (words.length === 1 && (STOP.has(words[0].toLowerCase()) || /^(CROSS|CROSSES|LINE|YIELD|EARLY|LATE|SEED|BEAN|REGISTERED|PEDIGREE|PARENT|PARENTS|MATURITY|BLIGHT|MOULD|MOLD|ROOT|HIGH|LOW|GOOD|BEST|TOP)$/.test(words[0]))) continue;   // ordinary question words that happen to be line names (e.g. a line called Pedigree)
      out.push(i); T = T.replace(sp, ' # ');
      if (out.length >= 4) break;
    }
  }
  const S0 = spaced(text), at = i => { const k = S0.indexOf(spaced(D.lines[i][IDX.c.name])); return k < 0 ? 1e9 : k; };
  return out.sort((a, b) => at(a) - at(b));   /* in the order they were said: "X crossed with Y" keeps X first */
}
const traitIn = q => { for (const [k, re] of TRAIT_WORDS) if (re.test(q)) return k; return null; };
/* every trait the question names, in the order asked ("maturity and yield of X" -> dap, yield) */
function traitsIn(q) {
  const hits = [];
  for (const [k, re] of TRAIT_WORDS) { const m = q.match(new RegExp(re.source, 'g')); if (m) { const at = q.search(re); hits.push([at, k]); } }
  let ks = hits.sort((a, b) => a[0] - b[0]).map(h => h[1]);
  if (ks.includes('relyield') && ks.includes('yield') && !/yield|yld/.test(q.replace(/relative yield|rel(ative)? ?yld|% of (the )?trial/g, ''))) ks = ks.filter(k => k !== 'yield');
  if (ks.includes('anth_pod') && ks.includes('anth_leaf') && !/leaf|foliar/.test(q)) ks = ks.filter(k => k !== 'anth_leaf');
  return ks.filter(k => T(k));
}
const classIn = q => { for (const [g, re] of CLASS_WORDS) if (re.test(q) && D.groups.includes(g)) return g; return null; };
const T = k => D.traits[IDX.traitIx[k]];
const predMap = i => Object.fromEntries(predOf(i).map(p => [p.t.k, p]));
const goodPct = p => p == null || p.pct == null ? null : p.t.dir === 'range' ? null : Math.round(better(p.t, p.pct));
/* class percentile worked out from the predicted values, for trait x class pairs whose stored percentile is all ties (e.g. leaf anthracnose) */
const _cv = new Map();
function classVals(k, grp) {
  const key = k + '|' + grp; if (_cv.has(key)) return _cv.get(key);
  const ki = IDX.traitIx[k], gi = D.groups.indexOf(grp), v = [], pc = new Set();
  D.lines.forEach((r, i) => { if (r[IDX.c.grp] !== gi) return; const p = (D.pred[i] || []).find(x => x[0] === ki); if (p && p[1] != null) { v.push(p[1]); if (p[4] != null) pc.add(Math.round(p[4])); } });
  v.sort((a, b) => a - b); const o = { v, flat: pc.size < 4 }; _cv.set(key, o); return o;
}
function goodPctOf(p, grp) {
  if (!p) return null; if (p.t.dir === 'range') return null;
  const C = classVals(p.t.k, grp); if (!C.flat) return goodPct(p);
  if (C.v.length < 5) return null;
  let lo = 0; while (lo < C.v.length && C.v[lo] < p.v) lo++;
  const pct = 100 * lo / (C.v.length - 1 || 1); return Math.round(better(p.t, Math.min(100, pct)));
}
const lnk = i => { const l = L(i); return `<a class="al" href="${lineHref(l.name)}">${seedImg(l.name, l.grp, 22)}${esc(l.name)}</a>`; };
const asOf = () => (D.ov && D.ov.as_of) || new Date().getFullYear();

/* ---------- answers: each returns {html, say} ---------- */
function aProfile(i) {
  const l = L(i), P = predOf(i), c = D.can[i];
  const strong = P.filter(p => goodPctOf(p, l.grp) != null && goodPctOf(p, l.grp) >= 70).sort((a, b) => goodPctOf(b, l.grp) - goodPctOf(a, l.grp));
  const weak = P.filter(p => goodPctOf(p, l.grp) != null && goodPctOf(p, l.grp) <= 30).sort((a, b) => goodPctOf(a, l.grp) - goodPctOf(b, l.grp));
  const have = new Set(P.map(p => p.t.k)); const nt = D.traits.filter(t => !have.has(t.k)).map(t => t.label);
  const pp = D.par[l.name];
  const say = `${l.name} is a ${l.grp} line${l.stage ? ', highest stage ' + l.stage : ''}${years(l) ? ', in the records ' + years(l) : ''}. ` +
    (strong.length ? `It is strong for ${strong.slice(0, 3).map(p => `${p.t.label.toLowerCase()}, better than ${goodPctOf(p, l.grp)} percent of its class`).join('; ')}. ` : '') +
    (weak.length ? `It is weak for ${weak.slice(0, 2).map(p => p.t.label.toLowerCase()).join(' and ')}. ` : '') +
    (c && c.i != null ? `Canning index ${c.i > 0 ? 'plus ' : ''}${c.i.toFixed(1)}. ` : '') + (pp ? `Parents: ${pp.filter(Boolean).join(' and ')}.` : '');
  return { say, html: `<div class="ans-line">${seedImg(l.name, l.grp, 64, true)}<div><b>${lnk(i)}</b><div class="small muted">${esc(l.cls || l.grp)}${l.stage ? ' · ' + esc(l.stage) : ''}${years(l) ? ' · ' + years(l) : ''} · ${l.nrec || 0} records</div></div></div>
    ${P.length ? `<table class="ans-t"><tbody>${P.map(p => `<tr><td>${esc(p.t.label)}</td><td class="n"><b>${fmt(p.v)}</b> <span class="tiny muted">${esc(p.t.unit)}</span></td><td class="n">${goodPctOf(p, l.grp) == null ? '' : `<span class="pctb" style="--p:${goodPctOf(p, l.grp)}%">${goodPctOf(p, l.grp)}</span>`}</td></tr>`).join('')}</tbody></table>
      <div class="tiny muted">Number on the right: better than that % of ${esc(l.grp)} lines (pedigree-BLUP prediction).</div>` : '<div class="small">No trial values to predict from.</div>'}
    ${nt.length ? `<div class="small muted" style="margin-top:4px">Not tested: ${esc(nt.join(', '))}</div>` : ''}
    ${c ? `<div class="small" style="margin-top:6px">Canning: ${c.i != null ? `index <b>${c.i > 0 ? '+' : ''}${c.i.toFixed(2)}</b> ` : ''}${canStatusPill(c.s)} ${c.a}✓ ${c.r}✗</div>` : '<div class="small muted" style="margin-top:6px">Canning: not tested</div>'}
    ${pp ? `<div class="small" style="margin-top:6px">Parents: ${pp.map(p => p ? (lineIx(p) != null ? lnk(lineIx(p)) : esc(p)) : '?').join(' × ')}</div>` : ''}` };
}
function candidates(grp, allTime) {
  const out = []; const lim = asOf() - 4;
  for (let i = 0; i < D.lines.length; i++) { const r = D.lines[i]; if (grp && D.groups[r[IDX.c.grp]] !== grp) continue; if (!allTime && !(r[IDX.c.last] >= lim)) continue; out.push(i); }
  return out;
}
function aRank(k, grp, q, n) {
  const t = T(k); if (!t) return null;
  const allTime = /all.?time|ever|history|since/.test(q);
  const worst = /worst|least|lowest|poorest|most susceptible|latest|slowest|smallest/.test(q) && !/least susceptible|lowest (disease|score)/.test(q);
  const rows = [];
  for (const i of candidates(grp, allTime)) { const p = predMap(i)[k]; if (!p || p.n < 2) continue; rows.push({ i, p, g: t.dir === 'range' ? p.v : (t.dir === 'min' ? -p.v : p.v) }); }
  if (!rows.length) return { say: `I found no ${grp || ''} lines with ${t.label.toLowerCase()} records${allTime ? '' : ' in the last five years'}.`, html: `No ${esc(grp || '')} lines with ${esc(t.label)} records${allTime ? '' : ` since ${asOf() - 4}`}.` };
  if (grp) rows.sort((a, b) => worst ? a.g - b.g : b.g - a.g);
  else rows.sort((a, b) => { const x = goodPct(a.p) ?? -1, y = goodPct(b.p) ?? -1; return worst ? x - y : y - x; });
  const top = rows.slice(0, n);
  const head = `${worst ? 'Weakest' : 'Best'} ${grp || 'lines (by class percentile)'} for ${t.label.toLowerCase()}${allTime ? '' : `, tested ${asOf() - 4}–${asOf()}`}`;
  return { say: `${head}: ${top.slice(0, 5).map((r, k2) => `${k2 + 1}, ${L(r.i).name}, ${fmt(r.p.v)} ${t.unit.replace('/', ' per ').replace('%', 'percent')}`).join('. ')}.`,
    html: `<b>${esc(head)}</b><ol class="ans-ol">${top.map(r => `<li>${lnk(r.i)} <span class="r"><b>${fmt(r.p.v)}</b> <span class="tiny muted">${esc(t.unit)} · ${r.p.n} rec${goodPct(r.p) != null ? ` · ${goodPct(r.p)} pct` : ''}</span></span></li>`).join('')}</ol>
      <div class="tiny muted">${rows.length} lines had ${esc(t.label)} records. Values are pedigree-BLUP predictions within each class; untested lines are left out.</div>` };
}
function aCanning(grp, n, worst) {
  const ent = Object.entries(D.can).map(([i, c]) => ({ i: +i, c })).filter(e => e.c.i != null && (!grp || L(e.i).grp === grp));
  if (!ent.length) return { say: 'No canning index for that class.', html: 'No canning tests with an index for that class.' };
  ent.sort((a, b) => worst ? a.c.i - b.c.i : b.c.i - a.c.i);
  const top = ent.slice(0, n);
  return { say: `${worst ? 'Weakest' : 'Best'} canners${grp ? ' among ' + grp : ''}: ${top.slice(0, 5).map(e => L(e.i).name).join(', ')}.`,
    html: `<b>${worst ? 'Weakest' : 'Best'} canning index${grp ? ' · ' + esc(grp) : ''}</b><ol class="ans-ol">${top.map(e => `<li>${lnk(e.i)} <span class="r"><b>${e.c.i > 0 ? '+' : ''}${e.c.i.toFixed(2)}</b> ${canStatusPill(e.c.s)}</span></li>`).join('')}</ol>
      <div class="tiny muted">${esc(D.can_meta.note)}</div>` };
}
function aCompare(ids, only) {
  const ls = ids.map(L), P = ids.map(predMap);
  const rows = D.traits.filter(t => P.some(p => p[t.k]) && (!only || !only.length || only.includes(t.k))).map(t => {
    const v = P.map(p => p[t.k] ? p[t.k].v : null), ok = v.filter(x => x != null);
    const best = ok.length < 2 || t.dir === 'range' ? null : t.dir === 'min' ? Math.min(...ok) : Math.max(...ok);
    return { t, v, best, win: best == null ? -1 : v.indexOf(best) };
  });
  const wins = ls.map((_, j) => rows.filter(r => r.win === j).map(r => r.t.label.toLowerCase()));
  S.cmp = ls.map(l => l.name).slice(0, 4); save(); setCmpBadge();
  const say = only && only.length && rows.length ? rows.map(r => `${r.t.label}: ${r.v.map((x, j) => `${ls[j].name} ${x == null ? 'not tested' : fmt(x)}`).join(', ')}${r.win >= 0 ? `; ${ls[r.win].name} is better` : ''}.`).join(' ')
    : ls.map((l, j) => `${l.name} is better for ${wins[j].length ? wins[j].slice(0, 4).join(', ') : 'none of the shared traits'}`).join('. ') + '.';
  return { say,
    html: `<table class="ans-t"><thead><tr><th></th>${ls.map((l, j) => `<th class="n">${seedImg(l.name, l.grp, 30)}<br>${esc(l.name)}</th>`).join('')}</tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r.t.label)}</td>${r.v.map((x, j) => `<td class="n ${j === r.win ? 'best' : ''}">${x == null ? '<span class="tiny muted">not tested</span>' : fmt(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <div class="tiny muted">Gold = better. Predictions are fitted within each class.</div><a class="btn small" href="#/compare" style="margin-top:8px;display:inline-block">Open full comparison</a>` };
}
function aPartners(i, n) {
  const l = L(i), me = predMap(i);
  const weakK = Object.values(me).filter(p => goodPctOf(p, l.grp) != null && goodPctOf(p, l.grp) < 50 && !['yield', 'relyield'].includes(p.t.k)).map(p => p.t.k);   /* yield is scored for every partner below */
  const res = [];
  for (const j of candidates(l.grp, false)) {
    if (j === i) continue; const o = L(j); if (o.name === l.name) continue;
    const pj = predMap(j); if (!pj.yield) continue;
    let s = 0; const why = [];
    for (const k of weakK) { const g = goodPctOf(pj[k], l.grp); if (g != null && g > 60) { s += (g - 50) / 50; why.push(`${T(k).label.toLowerCase()} ${g}`); } }
    const y = goodPctOf(pj.yield, l.grp) ?? 0; s += .8 * y / 100;
    const f = kinship(l.name, o.name); s -= 2.5 * f;
    res.push({ j, s, why, y, f });
  }
  if (!res.length) return { say: `I found no recent ${l.grp} lines with yield records to pair with ${l.name}.`, html: 'No recent lines in its class with yield records.' };
  res.sort((a, b) => b.s - a.s); const top = res.slice(0, n);
  return { say: `Suggested partners for ${l.name}: ${top.slice(0, 4).map(r => L(r.j).name + (r.why.length ? ', strong on ' + r.why.map(w => w.replace(/ \d+$/, '')).slice(0, 2).join(' and ') : '')).join('; ')}.`,
    html: `<b>Partners for ${lnk(i)}</b>${weakK.length ? `<div class="small muted">Weak spots to cover: ${esc(weakK.map(k => T(k).label).join(', '))}</div>` : ''}
      <ol class="ans-ol">${top.map(r => `<li>${lnk(r.j)} <span class="r tiny muted">yield ${r.y} pct${r.why.length ? ' · ' + esc(r.why.slice(0, 2).join(', ')) : ''}${r.f > 0.06 ? ` · related ${r.f.toFixed(2)}` : ''}</span></li>`).join('')}</ol>
      <div class="tiny muted">Quick screen on the phone: recent ${esc(l.grp)} lines that are strong where ${esc(l.name)} is weak (numbers = better than that % of the class), plus yield, minus pedigree relatedness. The desktop app's Suggest crosses page gives the full family predictions.</div>` };
}
function aCanLine(i) {
  const l = L(i), c = D.can[i];
  if (!c) return { say: `${l.name} has no canning or cooking test in the records.`, html: `${lnk(i)}: canning and cooking quality <b>not tested</b>.` };
  return { say: `${l.name}: canning index ${c.i == null ? 'not calculated' : (c.i > 0 ? 'plus ' : '') + c.i.toFixed(1) + ' within ' + l.grp}. ${c.a} accepted and ${c.r} rejected lab calls.`,
    html: canningCard(i, l).replace('<div class="card">', '<div>') };
}
function aPedigree(i) {
  const l = L(i), pp = D.par[l.name];
  if (!pp && l.pedigree) return { say: `The recorded pedigree of ${l.name} is ${l.pedigree.replace(/\//g, ' by ')}.`, html: `<b>${lnk(i)}</b> pedigree: ${esc(l.pedigree)}` };
  const gp = pp ? pp.map(p => p && D.par[p] ? `${esc(p)} = ${D.par[p].map(x => esc(x || '?')).join(' × ')}` : '').filter(Boolean) : [];
  return { say: pp ? `${l.name} comes from ${pp.map(p => p || 'unknown').join(' crossed with ')}.` : `There is no recorded pedigree for ${l.name}.`,
    html: pp ? `<b>${lnk(i)}</b> = ${pp.map(p => p ? (lineIx(p) != null ? lnk(lineIx(p)) : esc(p)) : '?').join(' × ')}${l.pedigree ? `<div class="small muted">${esc(l.pedigree)}</div>` : ''}${gp.length ? `<div class="small" style="margin-top:4px">${gp.join('<br>')}</div>` : ''}` : `No pedigree recorded for ${lnk(i)}.` };
}
function aProgeny(i) {
  const l = L(i), kids = (IDX.children.get(l.name) || []).map(n => lineIx(n)).filter(x => x != null).sort((a, b) => (L(b).nrec || 0) - (L(a).nrec || 0));
  return { say: `${l.name} is a parent of ${kids.length} lines in the records${kids.length ? ', including ' + kids.slice(0, 4).map(k => L(k).name).join(', ') : ''}.`,
    html: `<b>${lnk(i)}</b> is a parent of <b>${kids.length}</b> lines${kids.length ? `:<div class="ans-wrap">${kids.slice(0, 30).map(lnk).join('')}</div>` : '.'}` };
}
function aCount(grp) {
  const O = D.ov; if (!O) return null;
  if (grp) { const c = O.classes.find(x => x.group === grp); if (!c) return null;
    return { say: `${grp}: ${c.lines.toLocaleString()} lines, ${c.records.toLocaleString()} data points from ${c.trials} trials, ${c.registered} registered, and ${c.crosses_within.toLocaleString()} possible crosses among active lines.`,
      html: `<b>${esc(grp)}</b><div class="kv" style="margin-top:6px"><span>Lines <b>${c.lines.toLocaleString()}</b></span><span>Data points <b>${c.records.toLocaleString()}</b></span><span>Trials <b>${c.trials}</b></span><span>Registered <b>${c.registered}</b></span><span>Possible crosses <b>${c.crosses_within.toLocaleString()}</b></span><span>Canning-tested <b>${c.canning}</b></span></div>` }; }
  return { say: `The program has ${O.records.toLocaleString()} data points on ${O.lines.toLocaleString()} lines from ${O.trials} trials, ${O.registered} registered cultivars, and about ${(O.potential_crosses / 1e6).toFixed(2)} million possible crosses among active lines.`,
    html: `<div class="kv"><span>Data points <b>${O.records.toLocaleString()}</b></span><span>Lines <b>${O.lines.toLocaleString()}</b></span><span>Trials <b>${O.trials}</b></span><span>Registered <b>${O.registered}</b></span><span>Potential crosses <b>${(O.potential_crosses / 1e6).toFixed(2)} M</b></span><span>Classes <b>${O.classes.length}</b></span></div>` };
}
/* ---------- focused answers: only what was asked ---------- */
const BETTER_WORD = { yield: 'higher yielding than', relyield: 'higher than', dap: 'earlier than', harv: 'easier to harvest than', height: 'taller than',
  greenstem: 'less green stem than', anth_leaf: 'more resistant than', anth_pod: 'more resistant than', cbb: 'more resistant than', wm: 'more resistant than', rr: 'more resistant than' };
const TRAIT_SAY = { dap: 'maturity', anth_leaf: 'anthracnose on the leaves', anth_pod: 'anthracnose on the pods', cbb: 'common bacterial blight', wm: 'white mould', rr: 'root rot', sw100: 'seed size', harv: 'harvestability', relyield: 'relative yield', yield: 'yield', height: 'plant height', greenstem: 'green stem' };
const unitSay = u => String(u || '').replace('kg/ha', 'kilograms per hectare').replace('g/100 seeds', 'grams per 100 seeds').replace('% of trial mean', 'percent of the trial mean').replace('%', 'percent').replace(/score (\d)-(\d)/, 'on a $1 to $2 scale');
const clsMean = (k, grp) => { const c = D.cls && D.cls[IDX.traitIx[k] + '|' + D.groups.indexOf(grp)]; return c ? c[0] : null; };
function traitSentence(i, k) {
  const l = L(i), t = T(k), p = predMap(i)[k], nm = TRAIT_SAY[k] || t.label.toLowerCase();
  const nObs = obsOf(i).filter(o => o.k === IDX.traitIx[k]).length;
  if (!p) return { say: `${l.name} has no ${nm} records, so it is not tested for ${nm}.`, row: `<tr><td>${esc(t.label)}</td><td class="n" colspan="2"><span class="tiny muted">not tested</span></td></tr>` };
  const g = goodPctOf(p, l.grp), cm = clsMean(k, l.grp);
  let rel = '';
  if (g != null) rel = `${BETTER_WORD[k] || 'better than'} ${g} percent of ${l.grp} lines`;
  else if (t.dir === 'range' && p.pct != null) rel = `larger than ${Math.round(p.pct)} percent of ${l.grp} lines`;
  const say = `${l.name}, ${nm}: ${fmt(p.v)} ${unitSay(t.unit)}${rel ? ', ' + rel : ''}${cm != null ? `. The ${l.grp} average is ${fmt(cm)}` : ''}. Based on ${p.n || nObs} record${(p.n || nObs) === 1 ? '' : 's'}.`;
  return { say, row: `<tr><td>${esc(t.label)}</td><td class="n"><b>${fmt(p.v)}</b> <span class="tiny muted">${esc(t.unit)}${cm != null ? ` · class ${fmt(cm)}` : ''} · ${p.n || nObs} rec</span></td><td class="n">${g == null ? (t.dir === 'range' && p.pct != null ? `<span class="tiny muted">${Math.round(p.pct)} pct</span>` : '') : `<span class="pctb" style="--p:${g}%">${g}</span>`}</td></tr>` };
}
function aLineTraits(i, keys) {
  const l = L(i), parts = keys.map(k => traitSentence(i, k));
  return { say: parts.map(x => x.say).join(' '),
    html: `<div class="ans-line">${seedImg(l.name, l.grp, 40, true)}<div><b>${lnk(i)}</b><div class="small muted">${esc(l.cls || l.grp)}${l.stage ? ' · ' + esc(l.stage) : ''}</div></div></div>
      <table class="ans-t"><tbody>${parts.map(x => x.row).join('')}</tbody></table>
      <div class="tiny muted">Pedigree-BLUP prediction. Number on the right: better than that % of ${esc(l.grp)} lines. <a href="${lineHref(l.name)}">Full line page →</a></div>` };
}
/* one fact about a line: stage / class / years / origin / markers */
function aLineFact(i, ql) {
  const l = L(i), html = (h, say) => ({ say, html: `<b>${lnk(i)}</b> ${h}` });
  if (/marker|gene\b|genes\b|allele|carr(y|ies)|\bi.?gene|bc.?\d|co.?\d/.test(ql)) {
    const mk = Object.entries(l.markers || {});
    if (!mk.length) return html('has no marker results on file.', `${l.name} has no marker results on file.`);
    const pos = mk.filter(m => /^\+|pos|yes|R\b|present/i.test(String(m[1]))).map(m => m[0]), neg = mk.filter(m => !pos.includes(m[0])).map(m => m[0]);
    return html(`<div class="kv" style="margin-top:6px">${mk.map(([k, v]) => `<span>${esc(k)} <b>${esc(v)}</b></span>`).join('')}</div>`,
      `${l.name} markers. Positive for ${pos.length ? pos.join(', ') : 'none'}${neg.length ? '. Negative or not found for ' + neg.join(', ') : ''}.`);
  }
  if (/regist|releas|licen[cs]|stage|status|how far|advanced|breeder seed/.test(ql)) {
    const say = `${l.name}: highest stage ${l.stage || 'not recorded'}${l.reg ? ', registered in ' + l.reg : ''}${l.licence ? ', licensed to ' + l.licence : ''}.`;
    return html(`<div class="small">Highest stage <b>${esc(l.stage || 'not recorded')}</b>${l.reg ? ` · registered <b>${esc(l.reg)}</b>` : ''}${l.licence ? `<br>Licence: ${esc(l.licence)}` : ''}</div>`, say);
  }
  if (/which class|what class|market class|what (kind|type)|class is/.test(ql)) return html(`<div class="small">${esc(l.cls || l.grp)} (${esc(l.grp)})</div>`, `${l.name} is a ${l.cls || l.grp} line, in the ${l.grp} class.`);
  if (/how many records|how much data|which years|what years|when was .*(tested|in trial)|first (tested|year)|last (tested|year)|tested (when|since)/.test(ql))
    return html(`<div class="small">${l.nrec || 0} records${years(l) ? ` · ${years(l)}` : ''}</div>`, `${l.name} has ${l.nrec || 0} records${years(l) ? ', from ' + String(years(l)).replace('–', ' to ') : ''}.`);
  if (/origin|who (bred|developed|made|released)|breeder of|sponsor|from which program/.test(ql))
    return html(`<div class="small">${esc(l.origin || 'origin not recorded')}${l.sponsor ? ` · ${esc(l.sponsor)}` : ''}</div>`, `${l.name}: origin ${l.origin || 'not recorded'}.`);
  return null;
}
/* how many times a line was used in crosses (field books), as female / male, with whom */
const CROSS_USE = /how many (times|crosses)|how often|number of (times|crosses)|times (was|has|did|is)|been (used|crossed)|was .*used|used (in|as|for)|involved|as (a |the )?(female|male|mother|father|parent|pollen|seed parent)|crossed (with )?(whom|who)|who .*crossed|crossed with\??$|what .*crossed with|which crosses|what crosses|list .*crosses|crosses (of|for|with|did|does|has|was)|female|male|mother|father/;
function aCrossUse(i, ql, j) {
  const l = L(i), f = fbOf(i), kids = (IDX.children.get(l.name) || []).length;
  const role = /female|mother|seed parent|\bfem/.test(ql) ? 'f' : /\bmale|father|pollen/.test(ql) ? 'm' : '';
  const roleW = r => r === 'f' ? 'female (mother)' : 'male (father)';
  const M = D.fb_meta, span = M && M.years ? `${M.years[0]}–${M.years[M.years.length - 1]}` : '';
  if (!f || !f.n) {
    const say = `${l.name} does not appear as a crossing parent in the field books${span ? ' ' + span.replace('–', ' to ') : ''}.${l.parentyrs ? ' The line database lists it as a crossing parent in ' + l.parentyrs + '.' : ''}${kids ? ` It is a recorded parent of ${kids} lines in the pedigrees.` : ''}`;
    return { say, html: `<b>${lnk(i)}</b>: no crosses in the field books${span ? ' ' + span : ''}.${l.parentyrs ? `<div class="small">Line database, used as a parent: ${esc(l.parentyrs)}</div>` : ''}${kids ? `<div class="small">Recorded parent of <b>${kids}</b> lines in the pedigrees.</div>` : ''}` };
  }
  const cx = f.cx || [], ys = cx.map(c => c[1]).filter(Boolean), sy = String((f.sum || [])[0] || '').match(/\b((?:19|20)\d\d)[–-]((?:19|20)\d\d)\b/);
  const y0 = sy ? +sy[1] : ys.length ? Math.min(...ys) : null, y1 = sy ? +sy[2] : ys.length ? Math.max(...ys) : null;
  const yr = (ql.match(/\b(19|20)\d\d\b/) || [])[0];
  let use = cx; if (yr) use = use.filter(c => String(c[1]) === yr);
  if (j != null) {   /* crosses between the two, from both lines' field-book lists */
    const ni = norm(l.name), nj = norm(L(j).name), g2 = fbOf(j), seen = new Set();
    use = [...use.filter(c => norm(c[3]) === nj || norm(c[3]).includes(nj)),
      ...((g2 && g2.cx) || []).filter(c => norm(c[3]) === ni || norm(c[3]).includes(ni)).map(c => [c[0], c[1], c[2] === 'f' ? 'm' : 'f', l.name, c[4], c[5]])]
      .filter(c => !seen.has(c[0]) && seen.add(c[0]));
    if (yr) use = use.filter(c => String(c[1]) === yr);
  }
  const part = {}; for (const c of use) if (c[3]) part[c[3]] = (part[c[3]] || 0) + 1;
  const topP = Object.entries(part).sort((a, b) => b[1] - a[1]);
  const nF = use.filter(c => c[2] === 'f').length, nM = use.filter(c => c[2] === 'm').length;
  const scoped = yr || j != null, tot = scoped ? use.length : f.n, F = scoped ? nF : f.f, Mm = scoped ? nM : f.m;
  const trunc = !scoped && cx.length < f.n ? ` (the phone keeps the latest ${cx.length})` : '';
  const ctx = j != null ? ` with ${L(j).name}` : yr ? ` in ${yr}` : '';
  let say;
  if (role) say = `${l.name} was used as the ${roleW(role)} in ${role === 'f' ? F : Mm} cross${(role === 'f' ? F : Mm) === 1 ? '' : 'es'}${ctx}, and as the ${roleW(role === 'f' ? 'm' : 'f')} in ${role === 'f' ? Mm : F}. ${tot} crosses in total.`;
  else say = `${l.name} was used in ${tot} cross${tot === 1 ? '' : 'es'}${ctx}: ${F} as the female and ${Mm} as the male${!scoped && f.pn ? `, with ${f.pn} different partners` : ''}${!scoped && y0 ? `, from ${y0} to ${y1}` : ''}.`;
  if (!scoped && /whom|who|which|what lines|partners|list/.test(ql) && topP.length) say += ` Most frequent partners: ${topP.slice(0, 3).map(([p, n]) => `${p}, ${n} time${n === 1 ? '' : 's'}`).join('; ')}.`;
  if (!scoped && !role && (f.adv || f.reg)) say += ` ${f.adv} of its crosses reached Advanced or beyond${f.reg ? ` and ${f.reg} gave a registered variety` : ''}.`;
  return { say, html: `<b>${lnk(i)}</b> in crosses${ctx ? esc(ctx) : ''}
    <div class="kv" style="margin-top:6px"><span>Crosses <b>${tot}</b></span><span><span class="sx sx-f">♀</span> as female <b>${F}</b></span><span><span class="sx sx-m">♂</span> as male <b>${Mm}</b></span>${!scoped ? `<span>Partners <b>${f.pn}</b></span><span>Advanced+ <b>${f.adv}</b></span><span>Registered <b>${f.reg}</b></span>` : ''}</div>
    ${topP.length ? `<div class="small" style="margin-top:6px">${scoped ? 'Crosses' : 'Most used partners'}: ${topP.slice(0, 8).map(([p, n]) => `${lineIx(p) != null ? lnk(lineIx(p)) : esc(p)}${n > 1 ? ` ×${n}` : ''}`).join(', ')}</div>` : ''}
    ${scoped && use.length ? `<div class="small" style="margin-top:4px">${use.slice(0, 12).map(c => `${esc(c[0])} ${c[1] || ''} ${c[2] === 'f' ? '♀' : '♂'}`).join(' · ')}</div>` : ''}
    <div class="tiny muted" style="margin-top:6px">From the field books${y0 ? ` (${y0}–${y1})` : ''}${esc(trunc)}. ♀ = used as the female (seed parent), ♂ = used as the male (pollen parent). ${kids ? `Recorded parent of ${kids} lines in the pedigrees.` : ''}</div>` };
}
/* partners ranked by what was asked (e.g. "cross X with a line with high CBB resistance") */
function aPartnersFor(i, n, keys, grp, ql) {
  const l = L(i), G = grp || l.grp, allTime = /all.?time|ever|any year|old/.test(ql);
  const late = /\blate|later|latest|longer season/.test(ql) && !/early|earl(y|ier)/.test(ql), small = /small(er|est)? seed/.test(ql);
  const score1 = (pj, k) => { const p = pj[k]; if (!p) return null; const t = T(k);
    if (t.dir === 'range') return p.pct == null ? null : small ? 100 - p.pct : p.pct;
    const g = goodPctOf(p, G); if (g == null) return null; return k === 'dap' && late ? 100 - g : g; };
  const res = [];
  for (const j of candidates(G, allTime)) {
    if (j === i) continue; const o = L(j); if (o.name === l.name) continue;
    const pj = predMap(j), sc = keys.map(k => score1(pj, k)); if (sc.some(x => x == null)) continue;
    const y = goodPct(pj.yield), f = kinship(l.name, o.name);
    const s = sc.reduce((a, b) => a + b, 0) / sc.length + 0.1 * (y ?? 40) - 40 * f;
    res.push({ j, s, sc, y, f, pj });
  }
  const lab = keys.map(k => (TRAIT_SAY[k] || T(k).label.toLowerCase())).join(' and ');
  if (!res.length) return { say: `I found no ${allTime ? '' : 'recent '}${G} lines with ${lab} records to pair with ${l.name}.`, html: `No ${allTime ? '' : 'recent '}${esc(G)} lines with ${esc(lab)} records.` };
  res.sort((a, b) => b.s - a.s); const top = res.slice(0, n);
  const mine = keys.map(k => { const g = l.grp === G ? score1(predMap(i), k) : goodPctOf(predMap(i)[k], l.grp); return g == null ? `${TRAIT_SAY[k] || k} not tested` : `${TRAIT_SAY[k] || k} better than ${g} percent`; }).join(', ');
  const v = (r, k) => r.pj[k] ? `${fmt(r.pj[k].v)} ${T(k).unit}` : '–';
  return { say: `Partners for ${l.name} ranked by ${lab}${late && keys.includes('dap') ? ' (later maturity)' : ''}${G !== l.grp ? ', from ' + G : ''}: ${top.slice(0, 4).map(r => `${L(r.j).name}, ${keys.map((k, x) => `${r.sc[x]} percent`).join(' and ')}`).join('; ')}. ${l.name} itself: ${mine}.`,
    html: `<b>Partners for ${lnk(i)} · ranked by ${esc(lab)}</b>${G !== l.grp ? ` <span class="tiny muted">from ${esc(G)}</span>` : ''}<div class="small muted">${esc(l.name)} itself: ${esc(mine)}</div>
      <ol class="ans-ol">${top.map(r => `<li>${lnk(r.j)} <span class="r tiny muted">${keys.map((k, x) => `${esc(T(k).label)} <b>${esc(v(r, k))}</b> (${r.sc[x]} pct)`).join(' · ')}${r.y != null ? ` · yield ${r.y} pct` : ''}${r.f > 0.06 ? ` · related ${r.f.toFixed(2)}` : ''}</span></li>`).join('')}</ol>
      <div class="tiny muted">${allTime ? '' : 'Recent '}${esc(G)} lines tested for ${esc(lab)}, ranked by that (pct = better than that % of the class), with yield as a small tie-breaker and pedigree relatedness as a penalty.${pairHref ? ` <a href="${pairHref(l.name, L(top[0].j).name)}">Open the top pair →</a>` : ''}</div>` };
}

/* ---------- "did you mean …?" for names the speech recogniser or the speaker got wrong ---------- */
const STOP = new Set(('tell me about the a an of for with and or to in on at is are was were be been what whats which who whom how many much times time ' +
  'used use using crosses cross crossed crossing as female male mother father parent parents partner partners line lines variety varieties bean beans ' +
  'it its this that these those there their they does do did has have had ever involved number count often give show find list please can could would ' +
  'you i we want make made like good best better top worst high higher highest low lower lowest resistance resistant resistent tolerant tolerance susceptible ' +
  'score scores level levels compare compared versus vs between same similar any some me my our about info information details detail data record records ' +
  'year years tested trial trials predicted prediction value values rate rating how\'s whats what\'s is it with a should will get pair mate combine ' +
  'pedigree progeny offspring children kids descend origin from where come came stage registered registration status class market type kind ' +
  'canning canner canners cooking quality marker markers gene genes carry carries ones first second third yes no okay ok so um uh hey ' +
  'tee tea dee bee see cee kay el em en pee ar ess ex zed zee oh ay ' +
  'grow grows grown grew growing location locations site sites place places predict predicted expect expected family would perform performance performed doing others other else rest them they these both pair combination ' +
  'derived descend descendants descended variety cultivars cultivar released which where when why got get gets ' +
  'say says said read know let lets let\'s check look up go new old recent all program ontario guelph seed seeds plant plants maturity matures mature').split(' '));
const NUMW = { zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
function phon(w) {           /* a small Metaphone-style key: sounds, not spelling (Dinasty ~ Dynasty, Oak ~ OAC, Filips ~ Phillips) */
  let s = String(w).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!s) return '';
  s = s.replace(/^(KN|GN|PN|WR|PS)/, m => m[1]).replace(/^X/, 'S').replace(/^WH/, 'W');
  s = s.replace(/PH/g, 'F').replace(/CK/g, 'K').replace(/SCH/g, 'SK').replace(/TCH/g, 'CH').replace(/SH/g, 'X').replace(/CH/g, 'X')
    .replace(/C(?=[IEY])/g, 'S').replace(/C/g, 'K').replace(/Q/g, 'K').replace(/X(?!$)/g, 'X').replace(/DG(?=[IEY])/g, 'J').replace(/GH(?![AEIOU])/g, '')
    .replace(/G(?=[IEY])/g, 'J').replace(/Z/g, 'S').replace(/V/g, 'F').replace(/TH/g, '0').replace(/D/g, 'T').replace(/B/g, 'P').replace(/Y(?![AEIOU])/g, '');
  const head = /^[AEIOU]/.test(s) ? 'A' : '';
  s = head + s.slice(head ? 1 : 0).replace(/[AEIOUWH]/g, '');
  return s.replace(/(.)\1+/g, '$1');
}
function lev(a, b) {
  if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, k) => k);
  for (let x = 1; x <= a.length; x++) { const cur = [x]; for (let y = 1; y <= b.length; y++) cur[y] = Math.min(prev[y] + 1, cur[y - 1] + 1, prev[y - 1] + (a[x - 1] === b[y - 1] ? 0 : 1)); prev = cur; }
  return prev[b.length];
}
const sim = (a, b) => 1 - lev(a, b) / Math.max(a.length, b.length, 1);
let _fz = null;
const PROG = /^(OAC|AAFC|CDC|ACUG|UG|AC|USDA|MSU|NDSU)(?=[A-Z0-9])/;
function fuzzyIndex() {
  if (_fz) return _fz;
  _fz = nameIndex().map(([sp, i]) => { const w = sp.trim().split(' '), c = w.join(''), c2 = c.replace(PROG, ''), w2 = PROG.test(w[0]) && w.length > 1 ? w.slice(1) : w;
    return { i, c, c2: c2 !== c && c2.length >= 3 ? c2 : '', p: w.map(phon).join(''), p2: w2.map(phon).join('') }; });
  return _fz;
}
const LETTERW = { ay: 'a', bee: 'b', be: 'b', see: 'c', cee: 'c', sea: 'c', dee: 'd', ee: 'e', ef: 'f', eff: 'f', gee: 'g', aitch: 'h', jay: 'j', kay: 'k', el: 'l', ell: 'l', em: 'm', en: 'n', pee: 'p', cue: 'q', queue: 'q', ar: 'r', are: 'r', ess: 's', tee: 't', tea: 't', you: 'u', vee: 'v', ex: 'x', zed: 'z', zee: 'z', oh: '0' };
/* the words left once trait, class and question words are taken out: the part that should be a line name */
function leftover(q, keepClass) {
  let s = q.toLowerCase();
  for (const [, re] of TRAIT_WORDS) s = s.replace(new RegExp(re.source, 'g'), ' ');
  if (!keepClass) for (const [, re] of CLASS_WORDS) s = s.replace(new RegExp(re.source, 'g'), ' ');
  for (const x of siteList()) s = s.replace(new RegExp(x.re.source, 'gi'), ' ');
  const raw = s.replace(/[’']s\b/g, ' ').replace(/[^a-z0-9\- ]+/g, ' ').split(/\s+/).map(w => w.replace(/^-+|-+$/g, '')).filter(Boolean);
  const isNum = w => w != null && (/^\d/.test(w) || (NUMW[w] != null && w !== 'oh'));
  const runs = []; let cur = [];
  for (let x = 0; x < raw.length; x++) {
    const w = raw[x];
    const keep = !STOP.has(w) || (LETTERW[w] && (cur.length || isNum(raw[x + 1])));   /* "dee" or "oh" inside a spelled-out code */
    if (!keep || /^(19|20)\d\d$/.test(w)) { if (cur.length) runs.push(cur); cur = []; continue; }
    cur.push(NUMW[w] != null && w !== 'oh' ? String(NUMW[w]) : w);
  }
  if (cur.length) runs.push(cur);
  return runs.map(r => {
    /* "twenty three" -> "23"; letters spoken by name inside a code ("tee 9 9 oh 5" -> t 9 9 0 5) */
    r = r.reduce((o, w) => { const pv = o[o.length - 1]; if (/^\d0$/.test(pv || '') && /^\d$/.test(w)) o[o.length - 1] = String(+pv + +w); else o.push(w); return o; }, []);
    if (r.some(w => /\d/.test(w))) r = r.map(w => LETTERW[w] || w);
    return r;
  }).filter(r => !(r.length === 1 && (NUMW[r[0]] != null || LETTERW[r[0]])) && r.join('').replace(/[^a-z0-9]/g, '').length >= 3);
}
function fuzzyLines(q, k = 3) {
  const seen = new Set(), runs = [...leftover(q), ...leftover(q, true).filter(r => !(r.length === 1 && CLASS_WORDS.some(([, re]) => (r[0].match(re) || [])[0] === r[0])))].filter(r => !seen.has(r.join(' ')) && seen.add(r.join(' ')));
  if (!runs.length) return { span: '', c: [] };
  const grams = [];
  for (const r of runs) for (let a = 0; a < r.length; a++) for (let b = a + 1; b <= Math.min(r.length, a + 8); b++) { const g = r.slice(a, b); g.run = r.length <= 4 ? r.join(' ') : g.join(' '); grams.push(g); }
  const best = new Map(); let span = '', spanRun = '', top = 0;
  const one = (c, p, ec, ep) => { if (!ec) return 0; const s1 = sim(c, ec); if (!p || !ep) return s1;
    const pl = Math.min(p.length, ep.length), s2 = sim(p, ep) * Math.min(1, Math.max(0, pl - 1) / 2);
    return Math.max(s1, 0.35 * s1 + 0.65 * s2); };
  for (const g of grams) {
    const c = g.join('').toUpperCase().replace(/[^A-Z0-9]/g, ''), p = g.map(phon).join(''); if (c.length < 3) continue;
    for (const e of fuzzyIndex()) {
      if (Math.abs(e.c.length - c.length) > Math.max(3, c.length * 0.6) && (!e.c2 || Math.abs(e.c2.length - c.length) > Math.max(3, c.length * 0.6))) continue;
      let s = Math.max(one(c, p, e.c, e.p), 0.98 * one(c, p, e.c2, e.p2));
      if (e.c.startsWith(c) && c.length >= 4) s = Math.max(s, 0.6 + 0.35 * c.length / e.c.length);
      if (/\d/.test(c) !== /\d/.test(e.c)) s -= 0.15;                 /* a number heard should be in the name, and the other way round */
      if (e.c.length <= 3) s -= 0.08;                                  /* very short names match too easily */
      s += 0.006 * (g.length - 1) + Math.min(0.03, Math.log10(1 + (D.lines[e.i][IDX.c.nrec] || 0)) / 100);   /* longer stretch heard, and lines with records, first */
      if (s > (best.get(e.i)?.s ?? 0)) best.set(e.i, { s, g: g.join(' '), x: c === e.c || (c === e.c2 && g.length > 1) });
      if (s > top) { top = s; span = g.join(' '); spanRun = g.run; }
    }
  }
  const c = [...best.entries()].map(([i, v]) => ({ i, s: v.s, g: v.g, x: v.x })).filter(x => x.s >= 0.66 && x.s >= top - (x.g === span ? 0.12 : 0.04)).sort((a, b) => b.s - a.s).slice(0, k);
  return { span: spanRun || span, c };
}
const subName = (q, span, name) => { const re = new RegExp(span.split(' ').map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s\\-]*'), 'i'); return re.test(q) ? q.replace(re, name) : `${q} (${name})`; };
function aDidYouMean(q, fz) {
  const nm = fz.c.map(x => L(x.i).name);
  ASK.pending = { q, span: fz.span, names: nm };
  return { say: `I couldn't find "${fz.span}" in the records. Did you mean ${nm.length === 1 ? nm[0] + '? Say yes or no.' : nm.slice(0, -1).join(', ') + ', or ' + nm[nm.length - 1] + '? Say the first, the second' + (nm.length > 2 ? ', the third' : '') + ', or no.'}`,
    html: `I couldn't find <b>“${esc(fz.span)}”</b> in the records. Did you mean:<div class="dym">${fz.c.map((x, k) => { const l = L(x.i); return `<button class="chip dymb" data-ask="${esc(subName(q, fz.span, l.name))}">${seedImg(l.name, l.grp, 20)}${esc(l.name)}<span class="tiny muted"> ${esc(l.cls || l.grp)}${l.nrec ? ' · ' + l.nrec + ' rec' : ''}</span></button>`; }).join('')}</div>
      <div class="tiny muted">Tap one, or say “yes”, “the second one”, or the name again.</div>` };
}
/* follow-up to a "did you mean": yes / no / the second one / a name */
function resolvePending(q) {
  const P = ASK.pending; if (!P) return null;
  const ql = q.toLowerCase().trim().replace(/[.!?]+$/, '');
  if (/^(no|nope|neither|none( of (them|those))?|wrong|cancel)\b/.test(ql)) { ASK.pending = null; return { say: 'OK. Say or type the line name again, maybe letter by letter.', html: 'OK. Say or type the line name again (spelling it out helps, e.g. “O A C 21 D 1”).' }; }
  const ord = [/^(yes|yeah|yep|yup|correct|right|sure|exactly|that'?s? (it|right|the one)|the first|first|number one|1)\b/, /\b(second|number two|2nd|the 2)\b|^2$|^two$/, /\b(third|number three|3rd)\b|^3$|^three$/];
  for (let k = ord.length - 1; k >= 0; k--) if (ord[k].test(ql) && P.names[k]) { ASK.pending = null; return { redo: subName(P.q, P.span, P.names[k]) }; }
  if (traitsIn(ql).length || classIn(ql) || LINE_INTENT.test(ql) || CROSS_USE.test(ql)) { ASK.pending = null; return null; }   /* a new question */
  const ids = linesIn(q);
  if (ids.length === 1 && q.split(/\s+/).length <= 5) { ASK.pending = null; return { redo: subName(P.q, P.span, L(ids[0]).name) }; }
  if (q.split(/\s+/).length <= 4) { const fz = fuzzyLines(q, 3); if (fz.c.length && fz.c[0].s >= 0.86 && (fz.c.length === 1 || fz.c[0].s - fz.c[1].s > 0.05)) { ASK.pending = null; return { redo: subName(P.q, P.span, L(fz.c[0].i).name) }; } }
  ASK.pending = null; return null;
}

const HELP = ['Can we cross common bean with tepary?', 'Tell me about Dynasty', 'Maturity of Dynasty', 'Where was Dynasty grown?', 'Registered varieties with Dynasty in their pedigree', 'How would Dynasty x OAC Firebrand do at Exeter?', 'Cross Dynasty with a line with high CBB resistance', 'How many times was Dynasty used as female?', 'Best navy at Elora', 'Best kidney for anthracnose', 'Top 5 navy for yield', 'Earliest black beans', 'Partners for OAC Rex', 'Compare Mist and Bolt', 'Best canners among cranberry', 'Parents of Zorro', 'How many pinto lines?'];
/* ---------- locations ---------- */
let _sites = null;
function siteList() {
  if (_sites) return _sites;
  _sites = Object.entries(D.sites || {}).map(([code, name]) => { const base = name.split(' (')[0].toLowerCase().replace(/\./g, '');
    const alts = [base]; if (/^st /.test(base)) alts.push(base.replace(/^st /, 'saint '), base.replace(/^st /, 'st\\.? ?'));
    return { code, name: name.split(' (')[0], re: new RegExp('\\b(' + alts.join('|') + ')\\b', 'i'), used: D.envs.some(e => e[1] === code) }; });
  return _sites;
}
const siteIn = q => { const ql = q.toLowerCase().replace(/\./g, ''); for (const s of siteList()) if (s.re.test(ql) || new RegExp('\\b' + s.code + '\\b').test(q)) return s; return null; };
/* a line's records at each site, as % of the trial mean */
function siteStats(i, ki) {
  const by = {}, all = [];
  for (const o of obsOf(i)) { if (ki != null && o.k !== ki) continue; if (!o.tm) continue; const r = 100 * o.v / o.tm; all.push(r); if (o.site) (by[o.site] ||= { r: [], y: new Set(), env: new Set() }), by[o.site].r.push(r), by[o.site].y.add(o.year), by[o.site].env.add(o.env); }
  return { by, all: mean(all), n: all.length };
}
const siteName = c => ((D.sites || {})[c] || c || 'unknown site').split(' (')[0];
function aLineSites(i, ql, site, keys) {
  const l = L(i), k = keys[0] || 'yield', ki = IDX.traitIx[k], t = T(k);
  const envAll = {}; for (const o of obsOf(i)) (envAll[o.site || ''] ||= { y: new Set(), env: new Set() }), envAll[o.site || ''].y.add(o.year), envAll[o.site || ''].env.add(o.env);
  const st = siteStats(i, ki);
  const sites = Object.entries(envAll).filter(([s]) => s).map(([s, v]) => ({ s, nt: v.env.size, y: [...v.y].filter(Boolean).sort(), r: st.by[s] ? mean(st.by[s].r) : null, n: st.by[s] ? st.by[s].r.length : 0 })).sort((a, b) => b.nt - a.nt);
  const noSite = envAll[''] ? envAll[''].env.size : 0;
  const better = r => t.dir === 'min' ? r <= 100 : r >= 100;
  if (site) {
    const x = sites.find(z => z.s === site.code);
    if (!x) return { say: `${l.name} has no trial records at ${site.name}${sites.length ? '. It was tested at ' + sites.slice(0, 5).map(z => siteName(z.s)).join(', ') : ''}.`, html: `<b>${lnk(i)}</b>: no records at ${esc(site.name)}.${sites.length ? `<div class="small">Tested at: ${sites.map(z => esc(siteName(z.s))).join(', ')}</div>` : ''}` };
    const p = predMap(i)[k];
    const say = `${l.name} at ${site.name}: ${x.nt} trial${x.nt === 1 ? '' : 's'}${x.y.length ? ', ' + (x.y.length > 1 ? x.y[0] + ' to ' + x.y[x.y.length - 1] : x.y[0]) : ''}.` +
      (x.r != null ? ` Its ${TRAIT_SAY[k] || t.label.toLowerCase()} there averaged ${Math.round(x.r)} percent of the trial mean, against ${Math.round(st.all)} percent over all its trials${t.dir === 'min' ? ' (lower is better)' : ''}.` : ` No ${TRAIT_SAY[k] || t.label.toLowerCase()} records there.`);
    return { say, html: `<b>${lnk(i)}</b> at <b>${esc(site.name)}</b><div class="kv" style="margin-top:6px"><span>Trials <b>${x.nt}</b></span><span>Years <b>${esc(x.y.join(', ') || '–')}</b></span>${x.r != null ? `<span>${esc(t.label)} <b>${Math.round(x.r)}%</b> of trial mean</span><span>All its trials <b>${Math.round(st.all)}%</b></span>` : ''}</div>${p ? `<div class="tiny muted" style="margin-top:4px">Predicted ${esc(t.label.toLowerCase())} in an average trial: ${fmt(p.v)} ${esc(t.unit)}.</div>` : ''}` };
  }
  if (!sites.length) return { say: `${l.name} has ${noSite ? noSite + ' trials but no site recorded for them' : 'no trial records'}.`, html: `<b>${lnk(i)}</b>: ${noSite ? `${noSite} trials, no site recorded.` : 'no trial records.'}` };
  return { say: `${l.name} was grown at ${sites.length} location${sites.length === 1 ? '' : 's'}: ${sites.slice(0, 6).map(z => `${siteName(z.s)}, ${z.nt} trial${z.nt === 1 ? '' : 's'}`).join('; ')}.` +
      (sites.some(z => z.r != null && z.n >= 2) ? ` For ${TRAIT_SAY[k] || t.label.toLowerCase()}, it did best at ${siteName(sites.filter(z => z.r != null && z.n >= 2).sort((a, b) => (t.dir === 'min' ? a.r - b.r : b.r - a.r))[0].s)}.` : '') + (noSite ? ` ${noSite} more trials have no site recorded.` : ''),
    html: `<b>${lnk(i)}</b> · where it was grown<table class="ans-t"><thead><tr><th>Site</th><th class="n">Trials</th><th class="n">Years</th><th class="n">${esc(t.label)}<br><span class="tiny muted">% trial mean</span></th></tr></thead><tbody>${sites.map(z => `<tr><td>${esc(siteName(z.s))}</td><td class="n">${z.nt}</td><td class="n tiny">${z.y.length ? (z.y.length > 1 ? z.y[0] + '–' + z.y[z.y.length - 1] : z.y[0]) : ''}</td><td class="n ${z.r == null ? '' : better(z.r) ? 'best' : ''}">${z.r == null ? '<span class="tiny muted">–</span>' : Math.round(z.r) + '%'}</td></tr>`).join('')}</tbody></table>
      ${noSite ? `<div class="tiny muted">${noSite} more trials have no site recorded.</div>` : ''}<div class="tiny muted">Ask “how did ${esc(l.name)} do at Elora” for one site, or name a trait.</div>` };
}
/* how the trials at a site run against the average site, per trait */
function siteFactor(code, ki) {
  const at = [], all = [];
  D.envs.forEach((e, j) => { const m = D.env_means[j + '|' + ki]; if (!m || !m[0]) return; all.push(m[0]); if (e[1] === code) at.push(m[0]); });
  return at.length ? { f: mean(at) / mean(all), n: at.length } : null;
}
/* expected family of A x B, optionally at a site: mid-parent of the pedigree-BLUP predictions,
   times how that site runs against the average site, times the parents' own adaptation to it */
function aCrossPredict(ia, ib, site, keys, ql) {
  const A = L(ia), B = L(ib), PA = predMap(ia), PB = predMap(ib);
  let ks = keys.length ? keys : ['yield', 'dap', 'harv', 'sw100', 'cbb', 'anth_leaf', 'wm', 'rr'].filter(k => T(k));
  if (/other|all (the )?traits|everything|rest/.test(ql)) ks = [...new Set([...keys, ...D.traits.map(t => t.k)])];
  ks = ks.filter(k => PA[k] || PB[k]);
  ASK.lastPair = [ia, ib]; ASK.lastSite = site ? site.code : null; ASK.lastKind = 'pair';
  if (!ks.length) return { say: `Neither ${A.name} nor ${B.name} has trial values for that.`, html: 'No trial values for those traits.' };
  const rows = ks.map(k => {
    const t = T(k), ki = IDX.traitIx[k], a = PA[k], b = PB[k], mp = a && b ? (a.v + b.v) / 2 : (a || b).v;
    let est = mp, sf = null, ad = [], note = [];
    if (site) {
      sf = siteFactor(site.code, ki); if (sf) est *= sf.f;
      for (const [i, P] of [[ia, A], [ib, B]]) { const s = siteStats(i, ki), x = s.by[site.code]; if (x && s.all) { ad.push(mean(x.r) / s.all); note.push(`${P.name} ${Math.round(100 * mean(x.r) / s.all - 100) >= 0 ? '+' : ''}${Math.round(100 * mean(x.r) / s.all - 100)}% at ${site.name} vs its usual (${x.r.length} rec)`); } else note.push(`${P.name} not tested there`); }
      if (ad.length) est *= mean(ad);
    }
    return { k, t, a, b, mp, est, sf, note, one: !(a && b) };
  });
  const sayRow = r => `${TRAIT_SAY[r.k] || r.t.label.toLowerCase()} about ${fmt(r.est)} ${unitSay(r.t.unit)}${r.one ? ` (only ${r.a ? A.name : B.name} tested)` : ''}`;
  /* where the family mean (no site adjustment) would sit among lines of A's class */
  const rankIn = r => { if (r.t.dir === 'range') return null; const C = classVals(r.k, A.grp); if (C.v.length < 10) return null; let lo = 0; while (lo < C.v.length && C.v[lo] < r.mp) lo++; return Math.round(better(r.t, 100 * lo / (C.v.length - 1))); };
  const rk = rows.map(r => [r, rankIn(r)]).filter(x => x[1] != null);
  const kin = kinship(A.name, B.name);
  const verdict = rk.length ? ` Compared with ${A.grp} lines, the family mean would be better than ${rk.slice(0, 4).map(([r, p]) => `${p} percent for ${TRAIT_SAY[r.k] || r.t.label.toLowerCase()}`).join(', ')}.` + (kin >= 0.25 ? ` The parents are closely related (coancestry ${kin.toFixed(2)}), so expect less new variation.` : kin < 0.01 ? ' The parents are unrelated in the pedigree records.' : '') : '';
  const lead = site ? `${A.name} by ${B.name} at ${site.name}` : `${A.name} by ${B.name}`;
  const how = /how (do|does|did|would) you (predict|calculate|work|estimate)|how is (it|this) (predicted|calculated)|method/.test(ql);
  const method = site ? `I take the average of the two parents' predicted values (pedigree BLUP, an average trial), multiply by how ${site.name} trials run against the average site for that trait, and by how much better or worse the parents themselves did at ${site.name} than usual.` : `I take the average of the two parents' predicted values (pedigree BLUP, in an average trial): the expected mean of the family. Name a site to adjust for it.`;
  const sfY = site && rows[0].sf ? ` ${site.name} trials run ${Math.abs(Math.round(100 * rows[0].sf.f - 100))} percent ${rows[0].sf.f >= 1 ? 'above' : 'below'} the average site for ${TRAIT_SAY[rows[0].k] || rows[0].t.label.toLowerCase()}.` : site ? ` There are no ${site.name} trials with ${TRAIT_SAY[rows[0].k] || ''} records, so no site adjustment.` : '';
  return { say: `${how ? method + ' ' : ''}${lead}, expected family mean: ${rows.slice(0, 4).map(sayRow).join('; ')}.${sfY}${verdict} ${A.grp !== B.grp ? 'It is an interclass cross, so the family will segregate for seed type.' : ''}`.trim(),
    html: `<b>${lnk(ia)} × ${lnk(ib)}</b>${site ? ` at <b>${esc(site.name)}</b>` : ''} · expected family mean
      <table class="ans-t"><thead><tr><th></th><th class="n">${esc(A.name)}</th><th class="n">${esc(B.name)}</th><th class="n">Family${site ? `<br><span class="tiny muted">at ${esc(site.name)}</span>` : ''}</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r.t.label)}${site && r.sf ? `<span class="tiny muted"> site ×${r.sf.f.toFixed(2)}</span>` : ''}</td><td class="n">${r.a ? fmt(r.a.v) : '<span class="tiny muted">–</span>'}</td><td class="n">${r.b ? fmt(r.b.v) : '<span class="tiny muted">–</span>'}</td><td class="n"><b>${fmt(r.est)}</b></td></tr>`).join('')}</tbody></table>
      ${site ? `<div class="tiny muted">${esc([...new Set(rows.flatMap(r => r.note))].slice(0, 2).join(' · '))}</div>` : ''}
      ${verdict ? `<div class="small" style="margin-top:4px">${esc(verdict.trim())}</div>` : ''}
      <div class="tiny muted" style="margin-top:4px">${esc(method)} A rough guide: the desktop Suggest crosses page has the full family predictions. <a href="${pairHref(A.name, B.name)}">Open this pair →</a></div>` };
}
/* registered (or any) lines that have X somewhere in their pedigree */
function descendants(name, gens = 8) {
  const out = new Map(), walk = (x, g) => { if (g > gens) return; for (const c of IDX.children.get(x) || []) if (!out.has(c) || out.get(c) > g) { out.set(c, g); walk(c, g + 1); } };
  walk(name, 1);
  /* lines whose written pedigree names it, though the parent links do not */
  const re = new RegExp('(^|[/*\\s(])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[/*\\s)])', 'i');
  D.lines.forEach(r => { const n = r[IDX.c.name], p = r[IDX.c.pedigree]; if (p && n !== name && !out.has(n) && re.test(p)) out.set(n, 2); });
  return out;
}
const GEN = g => g === 1 ? 'child' : g === 2 ? 'grandchild' : g === 3 ? 'great-grandchild' : `${g} generations down`;
function aDescendants(i, ql) {
  const l = L(i), reg = /regist|variet|cultivar|released/.test(ql), adv = /advanced|breeder|opcc/.test(ql);
  const all = [...descendants(l.name).entries()].map(([n, g]) => ({ n, g, j: lineIx(n) })).filter(x => x.j != null);
  const pick = all.filter(x => reg ? isReg(L(x.j)) : adv ? STAGE_RANK(L(x.j).stage || '') >= 3 : true)
    .sort((a, b) => a.g - b.g || (L(b.j).reg || 0) - (L(a.j).reg || 0) || (L(b.j).nrec || 0) - (L(a.j).nrec || 0));
  const what = reg ? 'registered varieties' : adv ? 'lines that reached Advanced or beyond' : 'lines in the database';
  if (!pick.length) return { say: `None of the ${what} have ${l.name} in their pedigree.`, html: `No ${esc(what)} with ${lnk(i)} in their pedigree (${all.length} descendants in the database).` };
  return { say: `${pick.length} ${what} have ${l.name} in their pedigree: ${pick.slice(0, 8).map(x => `${x.n}${L(x.j).reg ? ', ' + L(x.j).reg : ''}${x.g > 1 ? ', a ' + GEN(x.g) : ''}`).join('; ')}${pick.length > 8 ? ', and more' : ''}.`,
    html: `<b>${pick.length}</b> ${esc(what)} with ${lnk(i)} in their pedigree<ol class="ans-ol">${pick.slice(0, 30).map(x => { const m = L(x.j); return `<li>${lnk(x.j)} <span class="r tiny muted">${esc(m.cls || m.grp)}${m.reg ? ' · reg. ' + esc(m.reg) : m.stage ? ' · ' + esc(m.stage) : ''} · ${GEN(x.g)}</span></li>`; }).join('')}</ol>
      ${pick.length > 30 ? `<div class="tiny muted">and ${pick.length - 30} more</div>` : ''}<div class="tiny muted">From the recorded parents and pedigree strings, up to 8 generations.</div>` };
}
/* lines at a site: best for a trait there */
function aSiteRank(site, k, grp, n, ql) {
  const t = T(k), ki = IDX.traitIx[k], lim = asOf() - 4, allTime = /all.?time|ever/.test(ql), res = [];
  for (const i of candidates(grp, true)) { const s = siteStats(i, ki), x = s.by[site.code]; if (!x || x.r.length < 2) continue; const ys = [...x.y]; if (!allTime && !ys.some(y => y >= lim)) continue; res.push({ i, r: mean(x.r), n: x.r.length }); }
  if (!res.length) return { say: `No ${grp || ''} lines with at least two ${TRAIT_SAY[k] || t.label.toLowerCase()} records at ${site.name}${allTime ? '' : ' in the last five years'}.`, html: `No ${esc(grp || '')} lines with 2+ ${esc(t.label)} records at ${esc(site.name)}.` };
  res.sort((a, b) => t.dir === 'min' ? a.r - b.r : b.r - a.r); const top = res.slice(0, n);
  return { say: `Best ${grp || 'lines'} at ${site.name} for ${TRAIT_SAY[k] || t.label.toLowerCase()}: ${top.slice(0, 5).map(r => `${L(r.i).name}, ${Math.round(r.r)} percent of the trial mean`).join('; ')}.`,
    html: `<b>Best ${esc(grp || 'lines')} at ${esc(site.name)} · ${esc(t.label)}</b><ol class="ans-ol">${top.map(r => `<li>${lnk(r.i)} <span class="r"><b>${Math.round(r.r)}%</b> <span class="tiny muted">of trial mean · ${r.n} rec</span></span></li>`).join('')}</ol><div class="tiny muted">Lines with 2+ records at ${esc(site.name)}${allTime ? '' : ` and a trial there since ${lim}`}, as % of the trial mean.</div>` };
}
function aSiteInfo(site, n, ql) {
  const envs = D.envs.map((e, j) => [e, j]).filter(([e]) => e[1] === site.code), ys = [...new Set(envs.map(([e]) => e[0]).filter(Boolean))].sort();
  const es = new Set(envs.map(([, j]) => j)), lines = new Set(); D.lines.forEach((r, i) => { const f = D.obs[i] || []; for (let x = 0; x < f.length; x += 4) if (es.has(f[x])) { lines.add(i); break; } });
  const r = aSiteRank(site, 'yield', null, Math.min(n, 5), ql);
  if (!envs.length) return { say: `There are no trials at ${site.name} in the records.`, html: `No trials at ${esc(site.name)} in the records.` };
  return { say: `${site.name}: ${envs.length} trials${ys.length ? ' from ' + ys[0] + ' to ' + ys[ys.length - 1] : ''}, ${lines.size} lines tested. ${r.say}`,
    html: `<b>${esc(site.name)}</b><div class="kv" style="margin:6px 0"><span>Trials <b>${envs.length}</b></span><span>Years <b>${ys.length ? ys[0] + '–' + ys[ys.length - 1] : '–'}</b></span><span>Lines tested <b>${lines.size}</b></span></div>${r.html}` };
}
/* closest relatives (DNA where genotyped, else pedigree) */
function aRelatives(i) {
  const l = L(i), g = D.gx && D.gx[i];
  if (g && (g.rel || []).length) return { say: `Closest relatives of ${l.name} by DNA: ${g.rel.slice(0, 5).map(r => r[0]).join(', ')}.`, html: `<b>Closest relatives of ${lnk(i)} by DNA</b><ol class="ans-ol">${g.rel.slice(0, 10).map(r => `<li>${lineIx(r[0]) != null ? lnk(lineIx(r[0])) : esc(r[0])} <span class="r"><b>${r[1].toFixed(2)}</b></span></li>`).join('')}</ol>` };
  const pp = D.par[l.name] || []; const sib = [...new Set(pp.filter(Boolean).flatMap(p => IDX.children.get(p) || []))].filter(n => n !== l.name && lineIx(n) != null);
  return { say: sib.length ? `${l.name} has no DNA data. Pedigree relatives sharing a parent: ${sib.slice(0, 5).join(', ')}.` : `${l.name} has no DNA data and no recorded relatives.`, html: sib.length ? `<b>${lnk(i)}</b>: no DNA data. Lines sharing a parent:<div class="ans-wrap">${sib.slice(0, 20).map(n => lnk(lineIx(n))).join('')}</div>` : `${lnk(i)}: no DNA data or recorded relatives.` };
}

const LINE_INTENT = /about|tell me|info|cross|partner|mate|pair|combine|parent|pedigree|progeny|offspring|children|how many times|how often|used|involved|female|male|mother|father|compare|versus|\bvs\b|registered|stage|marker|gene|canning|how (is|did|does)|what is|what's|who is|\b(it|its|their)\b/;
const PAIR_REF = /\b(their|them|they|these two|both|this cross|that cross|the cross|this pair|that pair|the pair|the family|the progeny|this combination)\b/;
const LINE_REF = /\b(it|its|it's|this line|that line|this one|that one|the same line|this variety|that variety)\b/;
const PREDICT = /predict|expect|would .*\b(do|perform|look|yield|be)\b|how (would|will|does|do|might) .*\b(do|perform|go|turn out)\b|family|progeny of|offspring of|cross(ing)? (between|of)|if (i|we) cross|\bcross(ed)?\b.*\b(and|with|x)\b|×|\bx\b/;
const SITE_Q = /where .*\b(grow|grown|grew|tested|planted|trialed|trialled|evaluated)\b|which (locations?|sites?)|what (locations?|sites?)|\blocations?\b|\bsites?\b|how .* (do|did|does|perform|performed) at\b/;
const DESC_Q = /in (their|its|the|his|her) pedigree|pedigree (contains|includes|has)|descend|derived from|came from it|(registered|released) (lines|varieties|cultivars|ones)|which (registered|varieties|cultivars)|(varieties|cultivars|lines) (that|which|with|from|using) /;
function answer(q, depth = 0) {
  const ql = q.toLowerCase(); let ids = linesIn(q); const ks = traitsIn(ql); const site = siteIn(q);
  if (/^(help|what can you|how do i|\?)/.test(ql)) return { say: 'Ask about a line or one trait of it, where it was grown and how it did at a site, crossing partners for a trait, how a cross would do at a location, how often a line was used in crosses, registered varieties that have it in their pedigree, rankings by trait, class or site, comparisons, pedigrees, canning or counts. Tap stop to cut the voice off.', html: 'I answer from the records on this phone. Try one of these:' };
  if (depth === 0) { const r = resolvePending(q); if (r && r.redo) return answer(r.redo, 1); if (r) return r; }
  /* follow-ups: "how about their yield?", "what about its maturity?", "and at Elora?" */
  if (!ids.length && depth === 0 && !/^(yes|no|the (first|second|third))/.test(ql)) {
    const short = q.split(/\s+/).length <= 8 && /^(and|what about|how about|and what about|ok|okay|also|then)\b/.test(ql);
    if (ASK.lastPair && (PAIR_REF.test(ql) || (ASK.lastKind === 'pair' && (short || LINE_REF.test(ql))))) ids = [...ASK.lastPair];
    else if (ASK.lastLine != null && (LINE_REF.test(ql) || (ASK.lastKind === 'line' && short))) ids = [ASK.lastLine];
  }
  if (ids.length === 1) { ASK.lastLine = ids[0]; ASK.lastKind = 'line'; }
  const k = ks[0] || null; const g = classIn(ql);
  const nm = ql.match(/\b(?:top|best|first)\s+(\d{1,2})\b/) || ql.match(/\b(\d{1,2})\s+(?:best|top|lines)\b/); const n = Math.min(25, Math.max(3, nm ? +nm[1] : 10));
  const xo = typeof askOutside === 'function' ? askOutside(q) : null;
  if (xo) return xo;
  const wantsUse = CROSS_USE.test(ql) && !/partner|suggest|should i|best (line|mate)|good (line|mate)|which line (to|should)|make a cross|want to cross|with a line|with lines?\b.*(high|good|better|resist|early|yield)|predict|expect|would|family/.test(ql);
  if (ids.length >= 2) {
    if (wantsUse) return aCrossUse(ids[0], ql, ids[1]);
    if (!/compare|versus|\bvs\b|differ|better/.test(ql) && (site || PREDICT.test(ql) || (ASK.lastKind === 'pair' && depth === 0 && !linesIn(q).length))) return aCrossPredict(ids[0], ids[1], site || (ASK.lastSite && !linesIn(q).length && /^(and|what|how)/.test(ql) ? siteList().find(x => x.code === ASK.lastSite) : null), ks, ql);
    if (!/parent|pedigree/.test(ql)) { ASK.lastPair = ids.slice(0, 2); ASK.lastKind = 'pair'; return aCompare(ids, ks); }
  }
  if (ids.length === 1) {
    const i = ids[0];
    /* a second line was named but not recognised ("compare Dynasty and dinasty") */
    if (depth === 0 && /compare|versus|\bvs\b|differ/.test(ql)) { const rest = q.replace(new RegExp(L(i).name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' '); const fz = fuzzyLines(rest); if (fz.c.length && fz.c[0].i !== i) return aDidYouMean(q, fz); }
    if (DESC_Q.test(ql)) return aDescendants(i, ql);
    if (wantsUse) return aCrossUse(i, ql);
    if (/cross|partner|mate|pair with|combine/.test(ql)) return ks.length || (g && g !== L(i).grp) ? aPartnersFor(i, 8, ks.length ? ks : ['yield'], g, ql) : aPartners(i, 8);
    if (site || SITE_Q.test(ql)) return aLineSites(i, ql, site, ks);
    if (/similar|related|relatives|closest|sibling|look.?alike/.test(ql)) return aRelatives(i);
    if (/offspring|progeny|children|kids/.test(ql)) return aProgeny(i);
    if (/parent|pedigree|mother|father|where.*come from|\bfrom what\b|what cross/.test(ql)) return aPedigree(i);
    if (/cann(ing|er)|cook|can quality|drained|hydrat/.test(ql)) return aCanLine(i);
    const fact = aLineFact(i, ql); if (fact) return fact;
    if (ks.length) return aLineTraits(i, ks);
    return aProfile(i);
  }
  /* no line recognised: when the question is about a line, look for a near miss before giving up */
  const fz = depth === 0 ? fuzzyLines(q) : { c: [] };
  if (fz.c.length) {
    const only = fz.c.length === 1 || fz.c[0].s - fz.c[1].s > 0.08;
    if (fz.c[0].x && only) return answer(subName(q, fz.span, L(fz.c[0].i).name), 1);   /* "red hawk" -> Redhawk: same letters, just spaced */
    if (LINE_INTENT.test(ql) || !(k || g || site || /cann(ing|er)|how many|number of|count/.test(ql))) return aDidYouMean(q, fz);
  }
  if (site && !k && !g && !/best|top|worst/.test(ql)) return aSiteInfo(site, n, ql);
  if (site && !/cann(ing|er)/.test(ql)) return aSiteRank(site, k || 'yield', g, n, ql);
  if (/how (do|does|did|would|can) you (predict|calculate|estimate|work out)|how (is|are) .*(predicted|calculated)|prediction method/.test(ql)) return { say: 'For a line, I use its pedigree BLUP prediction: its performance in an average trial, from all its own records plus its relatives, within its market class. For a cross, the expected family mean is the average of the two parents. For a site, I multiply that by how that site\'s trials run against the average site for the trait, and by how much better or worse the parents did there than usual. Ask, for example, how would Dynasty by OAC Firebrand do at Exeter.', html: 'Lines: <b>pedigree BLUP</b> prediction (an average trial, own records plus relatives, within the class).<br>Crosses: <b>mid-parent</b>, the average of the two parents.<br>At a site: × how that site\'s trials run against the average site for the trait × how the parents did there compared with their usual.<div class="tiny muted">Try: “how would Dynasty x OAC Firebrand do at Exeter”.</div>' };
  if (/cann(ing|er)|cook|can quality|drained|hydrat/.test(ql)) return aCanning(g, n, /worst|lowest|poor/.test(ql));
  if (/how many|number of|count|how much data|size of/.test(ql) && !/times|cross/.test(ql)) return aCount(g);
  if (k) return aRank(k, g, ql, n);
  if (g && /best|top|good/.test(ql)) return aRank('yield', g, ql, n);
  if (g) return aCount(g);
  if (fz.span && LINE_INTENT.test(ql)) return { say: `I couldn't find a line called ${fz.span} in the records. Try saying the name again, or spell it out.`, html: `I couldn't find a line called <b>“${esc(fz.span)}”</b>, or anything that sounds like it. Try the name again, or spell it out (e.g. “O A C 21 D 1”).` };
  if (PAIR_REF.test(ql) || LINE_REF.test(ql)) return { say: 'Which line do you mean? Say its name in the question.', html: 'Which line do you mean? Name it in the question, e.g. “Dynasty’s maturity”.' };
  return null;
}

/* ---------- voice ---------- */
/* speaking: long answers go in sentence-sized pieces (some phones stop after ~15 s on one long utterance);
   a Stop button shows while it talks, and leaving the Ask page, tapping the mic or asking again stops it */
function stopSpeaking() {
  ASK.speakId = (ASK.speakId || 0) + 1;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  setSpeaking(false);
}
function setSpeaking(on) {
  ASK.speaking = on;
  const b = document.getElementById('stopVoice'); if (b) b.hidden = !on;
  document.querySelectorAll('[data-say]').forEach(x => { x.textContent = on && +x.dataset.say === ASK.sayIx ? '■' : '🔊'; x.setAttribute('aria-label', on && +x.dataset.say === ASK.sayIx ? 'Stop reading' : 'Read this answer aloud'); });
}
function speak(text, ix) {
  if (!('speechSynthesis' in window) || !text) return;
  stopSpeaking();
  const id = ASK.speakId, vs = speechSynthesis.getVoices(), v = vs.find(v => /^en/.test(v.lang) && /Natural|Enhanced|Premium|Google/.test(v.name)) || vs.find(v => /^en/.test(v.lang));
  const parts = text.replace(/×/g, ' by ').slice(0, 2500).match(/[^.;!?]+[.;!?]*/g) || [text];
  const chunks = []; for (const p of parts) { if (chunks.length && (chunks[chunks.length - 1] + p).length < 220) chunks[chunks.length - 1] += p; else chunks.push(p); }
  ASK.sayIx = ix; setSpeaking(true);
  chunks.forEach((c, k) => {
    const u = new SpeechSynthesisUtterance(c.trim()); u.lang = 'en-CA'; u.rate = 1.02; if (v) u.voice = v;
    if (k === chunks.length - 1) u.onend = u.onerror = () => { if (ASK.speakId === id) setSpeaking(false); };
    speechSynthesis.speak(u);
  });
}
window.addEventListener('hashchange', () => { if (ASK.speaking) stopSpeaking(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && ASK.speaking) stopSpeaking(); });
function listen(onText, onState) {
  if (!SR) return false;
  const rec = new SR(); rec.lang = 'en-CA'; rec.interimResults = true; rec.continuous = false; let fin = '', heard = '';
  rec.onstart = () => onState('listening');
  rec.onresult = e => { let im = ''; for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) fin += e.results[i][0].transcript; else im += e.results[i][0].transcript; } heard = (fin + ' ' + im).trim(); onState('heard', heard); };
  rec.onerror = e => onState('error', e.error);
  rec.onend = () => { onState('idle'); if (heard) onText(heard); };
  try { rec.start(); ASK.rec = rec; } catch (e) { onState('error', e.message); return false; }
  return true;
}

/* ---------- the view ---------- */
function ask(q, byVoice) {
  q = q.trim(); if (!q) return;
  ASK.lastVoice = !!byVoice;
  const hadPending = ASK.pending; let a = null; try { a = answer(q); if (ASK.pending === hadPending) ASK.pending = null; } catch (e) { a = { html: 'Something went wrong reading the data: ' + esc(e.message), say: '' }; }
  if (!a) a = { html: `I could not match that to a line, trait or class in the records. Try naming a line, a trait (yield, maturity, anthracnose, white mould, CBB, root rot, canning) or a class.`, say: 'I could not match that to a line, trait or class. Try naming a line, a trait or a market class.' };
  ASK.log.push({ q, a: a.html, s: a.say, t: Date.now() }); ASK.log = ASK.log.slice(-30); LS.set('bean.chat', ASK.log);
  drawLog(true);
  if (byVoice || ASK.speakAll) speak(a.say, ASK.log.length - 1); else stopSpeaking();
}
function drawLog(scroll) {
  const el = $('#chatLog'); if (!el) return;
  el.innerHTML = ASK.log.length ? ASK.log.map((m, k) => `<div class="cq">${esc(m.q)}</div><div class="ca">${m.a}${m.s ? `<button class="say" data-say="${k}" aria-label="Read this answer aloud">🔊</button>` : ''}</div>`).join('')
    : `<div class="ca hello"><b>Hi! Ask me about the bean program.</b><br>I answer from the ${D.lines.length.toLocaleString()} lines and ${(D.ov ? D.ov.records : 0).toLocaleString()} data points on this phone, even with no signal. Tap the microphone and speak, or type.</div>`;
  el.querySelectorAll('[data-say]').forEach(b => b.onclick = () => { if (ASK.speaking && ASK.sayIx === +b.dataset.say) stopSpeaking(); else speak(ASK.log[+b.dataset.say].s, +b.dataset.say); });
  el.querySelectorAll('[data-ask]').forEach(b => b.onclick = () => { ASK.pending = null; ask(b.dataset.ask, ASK.lastVoice); });
  if (scroll) { const last = el.querySelector('.cq:last-of-type'); (last || el).scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
VIEWS.ask = () => {
  $('#main').innerHTML = `<div class="askhead"><div class="eyebrow">${PROGRAM}</div><h1>Ask the records</h1></div>
    <div id="chatLog" class="chatlog"></div>
    <div class="sugg chips">${HELP.map(h => `<button class="chip" data-q="${esc(h)}">${esc(h)}</button>`).join('')}</div>
    <form id="askF" class="askbar"><button type="button" id="mic" class="mic ${SR ? '' : 'off'}" aria-label="Speak your question"><svg viewBox="0 0 24 24" width="26" height="26"><rect x="9" y="2" width="6" height="12" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg></button>
      <input id="askQ" type="text" placeholder="Ask about a line, trait or class…" autocomplete="off" enterkeyhint="send"><button class="send" aria-label="Ask">➤</button></form>
    <button type="button" id="stopVoice" class="stopvoice" hidden aria-label="Stop the voice"><svg viewBox="0 0 24 24" width="16" height="16"><rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/></svg> Stop voice</button>
    <div class="askopts"><label class="cb"><input type="checkbox" id="spk" ${ASK.speakAll ? 'checked' : ''}> Always read answers aloud</label><span id="vst" class="tiny muted"></span>${ASK.log.length ? '<button class="btn ghost small" id="clrChat">Clear</button>' : ''}</div>
    <div class="tiny muted" style="margin-top:6px">${SR ? 'The microphone uses this phone\'s own speech recognition.' : 'Voice typing: tap the microphone on your keyboard to speak.'} Answers are read aloud with the phone's own voice. Everything is worked out on the phone from the program's records.</div>`;
  drawLog(false);
  const inp = $('#askQ');
  $('#askF').onsubmit = e => { e.preventDefault(); const q = inp.value; inp.value = ''; inp.blur(); ask(q, false); };
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => ask(b.dataset.q, false));
  $('#spk').onchange = e => { ASK.speakAll = e.target.checked; LS.set('bean.speak', ASK.speakAll); if (!ASK.speakAll) stopSpeaking(); };
  $('#stopVoice').onclick = stopSpeaking;
  const cl = $('#clrChat'); if (cl) cl.onclick = () => { ASK.log = []; LS.set('bean.chat', []); VIEWS.ask(); };
  const mic = $('#mic');
  mic.onclick = () => {
    if (!SR) { inp.focus(); toast('Tap the microphone on your keyboard to speak'); return; }
    if (ASK.rec && mic.classList.contains('on')) { ASK.rec.stop(); return; }
    stopSpeaking();
    listen(t => ask(t, true), (st, x) => {
      mic.classList.toggle('on', st === 'listening' || st === 'heard');
      $('#vst').textContent = st === 'listening' ? 'Listening… speak now' : st === 'heard' ? '“' + x + '”' : st === 'error' ? (x === 'not-allowed' ? 'Microphone blocked: allow it in the phone settings.' : x === 'no-speech' ? 'I did not hear anything.' : 'Voice error: ' + x) : '';
      if (st === 'heard') inp.value = x;
      if (st === 'idle') inp.value = '';
    });
  };
  window.scrollTo(0, document.body.scrollHeight);
};
/* on the Ask page, the raised Ask button in the tab bar starts listening too */
document.querySelector('.tab-ask')?.addEventListener('click', e => { if (document.body.dataset.view === 'ask') { e.preventDefault(); const m = $('#mic'); if (m) m.click(); } });
