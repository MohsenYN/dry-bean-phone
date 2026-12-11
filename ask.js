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
      out.push(i); T = T.replace(sp, ' # ');
      if (out.length >= 4) break;
    }
  }
  return out;
}
const traitIn = q => { for (const [k, re] of TRAIT_WORDS) if (re.test(q)) return k; return null; };
const classIn = q => { for (const [g, re] of CLASS_WORDS) if (re.test(q) && D.groups.includes(g)) return g; return null; };
const T = k => D.traits[IDX.traitIx[k]];
const predMap = i => Object.fromEntries(predOf(i).map(p => [p.t.k, p]));
const goodPct = p => p == null || p.pct == null ? null : p.t.dir === 'range' ? null : Math.round(better(p.t, p.pct));
const lnk = i => { const l = L(i); return `<a class="al" href="${lineHref(l.name)}">${seedImg(l.name, l.grp, 22)}${esc(l.name)}</a>`; };
const asOf = () => (D.ov && D.ov.as_of) || new Date().getFullYear();

/* ---------- answers: each returns {html, say} ---------- */
function aProfile(i) {
  const l = L(i), P = predOf(i), c = D.can[i];
  const strong = P.filter(p => goodPct(p) != null && goodPct(p) >= 70).sort((a, b) => goodPct(b) - goodPct(a));
  const weak = P.filter(p => goodPct(p) != null && goodPct(p) <= 30).sort((a, b) => goodPct(a) - goodPct(b));
  const have = new Set(P.map(p => p.t.k)); const nt = D.traits.filter(t => !have.has(t.k)).map(t => t.label);
  const pp = D.par[l.name];
  const say = `${l.name} is a ${l.grp} line${l.stage ? ', highest stage ' + l.stage : ''}${years(l) ? ', in the records ' + years(l) : ''}. ` +
    (strong.length ? `It is strong for ${strong.slice(0, 3).map(p => `${p.t.label.toLowerCase()}, better than ${goodPct(p)} percent of its class`).join('; ')}. ` : '') +
    (weak.length ? `It is weak for ${weak.slice(0, 2).map(p => p.t.label.toLowerCase()).join(' and ')}. ` : '') +
    (c && c.i != null ? `Canning index ${c.i > 0 ? 'plus ' : ''}${c.i.toFixed(1)}. ` : '') + (pp ? `Parents: ${pp.filter(Boolean).join(' and ')}.` : '');
  return { say, html: `<div class="ans-line">${seedImg(l.name, l.grp, 64, true)}<div><b>${lnk(i)}</b><div class="small muted">${esc(l.cls || l.grp)}${l.stage ? ' · ' + esc(l.stage) : ''}${years(l) ? ' · ' + years(l) : ''} · ${l.nrec || 0} records</div></div></div>
    ${P.length ? `<table class="ans-t"><tbody>${P.map(p => `<tr><td>${esc(p.t.label)}</td><td class="n"><b>${fmt(p.v)}</b> <span class="tiny muted">${esc(p.t.unit)}</span></td><td class="n">${goodPct(p) == null ? '' : `<span class="pctb" style="--p:${goodPct(p)}%">${goodPct(p)}</span>`}</td></tr>`).join('')}</tbody></table>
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
function aCompare(ids) {
  const ls = ids.map(L), P = ids.map(predMap);
  const rows = D.traits.filter(t => P.some(p => p[t.k])).map(t => {
    const v = P.map(p => p[t.k] ? p[t.k].v : null), ok = v.filter(x => x != null);
    const best = ok.length < 2 || t.dir === 'range' ? null : t.dir === 'min' ? Math.min(...ok) : Math.max(...ok);
    return { t, v, best, win: best == null ? -1 : v.indexOf(best) };
  });
  const wins = ls.map((_, j) => rows.filter(r => r.win === j).map(r => r.t.label.toLowerCase()));
  S.cmp = ls.map(l => l.name).slice(0, 4); save(); setCmpBadge();
  return { say: ls.map((l, j) => `${l.name} is better for ${wins[j].length ? wins[j].slice(0, 4).join(', ') : 'none of the shared traits'}`).join('. ') + '.',
    html: `<table class="ans-t"><thead><tr><th></th>${ls.map((l, j) => `<th class="n">${seedImg(l.name, l.grp, 30)}<br>${esc(l.name)}</th>`).join('')}</tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r.t.label)}</td>${r.v.map((x, j) => `<td class="n ${j === r.win ? 'best' : ''}">${x == null ? '<span class="tiny muted">not tested</span>' : fmt(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <div class="tiny muted">Gold = better. Predictions are fitted within each class.</div><a class="btn small" href="#/compare" style="margin-top:8px;display:inline-block">Open full comparison</a>` };
}
function aPartners(i, n) {
  const l = L(i), me = predMap(i);
  const weakK = Object.values(me).filter(p => goodPct(p) != null && goodPct(p) < 50 && !['yield', 'relyield'].includes(p.t.k)).map(p => p.t.k);   /* yield is scored for every partner below */
  const res = [];
  for (const j of candidates(l.grp, false)) {
    if (j === i) continue; const o = L(j); if (o.name === l.name) continue;
    const pj = predMap(j); if (!pj.yield) continue;
    let s = 0; const why = [];
    for (const k of weakK) { const g = goodPct(pj[k]); if (g != null && g > 60) { s += (g - 50) / 50; why.push(`${T(k).label.toLowerCase()} ${g}`); } }
    const y = goodPct(pj.yield) ?? 0; s += .8 * y / 100;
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
const HELP = ['Can we cross common bean with tepary?', 'Tell me about Dynasty', 'Best kidney for anthracnose', 'Top 5 navy for yield', 'Earliest black beans', 'Partners for OAC Rex', 'Compare Mist and Bolt', 'Best canners among cranberry', 'Parents of Zorro', 'How many pinto lines?'];
function answer(q) {
  const ql = q.toLowerCase(); const ids = linesIn(q); const k = traitIn(ql); const g = classIn(ql);
  const nm = ql.match(/\b(?:top|best|first)\s+(\d{1,2})\b/) || ql.match(/\b(\d{1,2})\s+(?:best|top|lines)\b/); const n = Math.min(25, Math.max(3, nm ? +nm[1] : 10));
  if (/^(help|what can you|how do i|\?)/.test(ql)) return { say: 'You can ask about a line, a ranking by trait and class, crossing partners, comparisons, pedigrees, progeny, canning or counts.', html: 'I answer from the records on this phone. Try one of these:' };
  const xo = typeof askOutside === 'function' ? askOutside(q) : null;
  if (xo) return xo;
  if (ids.length >= 2 && !/parent|pedigree/.test(ql)) return aCompare(ids);
  if (ids.length === 1) {
    if (/cross|partner|mate|pair with|combine/.test(ql)) return aPartners(ids[0], 8);
    if (/offspring|progeny|children|descend|used as a parent|kids/.test(ql)) return aProgeny(ids[0]);
    if (/parent|pedigree|mother|father|where.*come from|origin/.test(ql)) return aPedigree(ids[0]);
    if (/cann(ing|er)|cook|can quality|drained|hydrat/.test(ql)) return aCanLine(ids[0]);
    return aProfile(ids[0]);
  }
  if (/cann(ing|er)|cook|can quality|drained|hydrat/.test(ql)) return aCanning(g, n, /worst|lowest|poor/.test(ql));
  if (/how many|number of|count|how much data|size of/.test(ql)) return aCount(g);
  if (k) return aRank(k, g, ql, n);
  if (g && /best|top|good/.test(ql)) return aRank('yield', g, ql, n);
  if (g) return aCount(g);
  return null;
}

/* ---------- voice ---------- */
function speak(text) {
  if (!('speechSynthesis' in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/×/g, ' by ').slice(0, 1200)); u.lang = 'en-CA'; u.rate = 1.02;
  const vs = speechSynthesis.getVoices(); const v = vs.find(v => /^en/.test(v.lang) && /Natural|Enhanced|Premium|Google/.test(v.name)) || vs.find(v => /^en/.test(v.lang));
  if (v) u.voice = v; speechSynthesis.speak(u);
}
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
  let a = null; try { a = answer(q); } catch (e) { a = { html: 'Something went wrong reading the data: ' + esc(e.message), say: '' }; }
  if (!a) a = { html: `I could not match that to a line, trait or class in the records. Try naming a line, a trait (yield, maturity, anthracnose, white mould, CBB, root rot, canning) or a class.`, say: 'I could not match that to a line, trait or class. Try naming a line, a trait or a market class.' };
  ASK.log.push({ q, a: a.html, s: a.say, t: Date.now() }); ASK.log = ASK.log.slice(-30); LS.set('bean.chat', ASK.log);
  drawLog(true);
  if (byVoice || ASK.speakAll) speak(a.say);
}
function drawLog(scroll) {
  const el = $('#chatLog'); if (!el) return;
  el.innerHTML = ASK.log.length ? ASK.log.map((m, k) => `<div class="cq">${esc(m.q)}</div><div class="ca">${m.a}${m.s ? `<button class="say" data-say="${k}" aria-label="Read this answer aloud">🔊</button>` : ''}</div>`).join('')
    : `<div class="ca hello"><b>Hi! Ask me about the bean program.</b><br>I answer from the ${D.lines.length.toLocaleString()} lines and ${(D.ov ? D.ov.records : 0).toLocaleString()} data points on this phone, even with no signal. Tap the microphone and speak, or type.</div>`;
  el.querySelectorAll('[data-say]').forEach(b => b.onclick = () => speak(ASK.log[+b.dataset.say].s));
  if (scroll) { const last = el.querySelector('.cq:last-of-type'); (last || el).scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
VIEWS.ask = () => {
  $('#main').innerHTML = `<div class="askhead"><div class="eyebrow">${PROGRAM}</div><h1>Ask the records</h1></div>
    <div id="chatLog" class="chatlog"></div>
    <div class="sugg chips">${HELP.map(h => `<button class="chip" data-q="${esc(h)}">${esc(h)}</button>`).join('')}</div>
    <form id="askF" class="askbar"><button type="button" id="mic" class="mic ${SR ? '' : 'off'}" aria-label="Speak your question"><svg viewBox="0 0 24 24" width="26" height="26"><rect x="9" y="2" width="6" height="12" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg></button>
      <input id="askQ" type="text" placeholder="Ask about a line, trait or class…" autocomplete="off" enterkeyhint="send"><button class="send" aria-label="Ask">➤</button></form>
    <div class="askopts"><label class="cb"><input type="checkbox" id="spk" ${ASK.speakAll ? 'checked' : ''}> Always read answers aloud</label><span id="vst" class="tiny muted"></span>${ASK.log.length ? '<button class="btn ghost small" id="clrChat">Clear</button>' : ''}</div>
    <div class="tiny muted" style="margin-top:6px">${SR ? 'The microphone uses this phone\'s own speech recognition.' : 'Voice typing: tap the microphone on your keyboard to speak.'} Answers are read aloud with the phone's own voice. Everything is worked out on the phone from the program's records.</div>`;
  drawLog(false);
  const inp = $('#askQ');
  $('#askF').onsubmit = e => { e.preventDefault(); const q = inp.value; inp.value = ''; inp.blur(); ask(q, false); };
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => ask(b.dataset.q, false));
  $('#spk').onchange = e => { ASK.speakAll = e.target.checked; LS.set('bean.speak', ASK.speakAll); if (!ASK.speakAll) speechSynthesis.cancel(); };
  const cl = $('#clrChat'); if (cl) cl.onclick = () => { ASK.log = []; LS.set('bean.chat', []); VIEWS.ask(); };
  const mic = $('#mic');
  mic.onclick = () => {
    if (!SR) { inp.focus(); toast('Tap the microphone on your keyboard to speak'); return; }
    if (ASK.rec && mic.classList.contains('on')) { ASK.rec.stop(); return; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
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
