/* Phone edition: crosses & field-book notes (D.fb, D.fb_meta from app/phone.py, built by app/fieldbook.py).
   fbCard(i, l)   line page card: how often it was used, why, recurring issues and whether they come from this line or its partners
   fbCmpRows(ids) rows in Compare
   VIEWS.notes    program view: insights, issues by year, parents that carry issues, cleanest parents, colours by class */
const FBV = { line: ['bad', 'this line'], partner: ['good', 'partners'], both: ['mid', 'both'], few: ['grey', 'too few'], low: ['grey', 'program rate'] };
const fbp = v => v == null ? '–' : (v * 100 >= 10 ? Math.round(v * 100) : (v * 100).toFixed(1)) + '%';
const fbOf = i => (D.fb && D.fb[i]) || null;
const fbSwp = cs => (cs || []).map(c => `<span class="fbsw"><i style="background:${c[1] || '#ccc'}"></i>${esc(c[0])} <em>${c[2]}</em></span>`).join('');
/* one issue row: ● this line, ◆ partners elsewhere, | program, on a shared 0..max scale */
function fbDots(a, mx) {
  const x = v => Math.max(1, Math.min(99, v / mx * 100));
  return `<div class="fbdots"><i class="pg" style="left:${x(a.b)}%"></i><i class="pt" style="left:${x(a.p)}%"></i><i class="me" style="left:${x(a.r)}%"></i></div>`;
}

function fbCard(i, l) {
  const M = D.fb_meta; if (!M) return '';
  const f = fbOf(i);
  if (!f) return `<div class="card"><h3>Crosses &amp; field-book notes</h3><div class="small muted">${esc(l.name)} does not appear as a crossing parent, cross or headrow in the field books 2019-2026.</div></div>`;
  const I = (f.iss || []).map(a => ({ label: a[0], v: a[1], k: a[2], n: a[3], r: a[4], p: a[5], b: a[6], s: a[7], hint: a[8] }));
  const rec = I.filter(a => ['line', 'both', 'partner'].includes(a.v));
  const mx = Math.max(0.02, ...rec.flatMap(a => [a.r, a.p, a.b])) * 1.1;
  return `<div class="card fbc"><h3>Crosses &amp; field-book notes${f.n ? ` <span class="r tiny">${f.n} cross${f.n === 1 ? '' : 'es'}</span>` : ''}</h3>
    <ul class="fbsum">${(f.sum || []).map(s => `<li>${esc(s)}</li>`).join('')}</ul>
    ${f.n ? `<div class="kv" style="margin:8px 0"><span><b class="sx sx-f">♀</b> as female <b>${f.f}</b></span><span><b class="sx sx-m">♂</b> as male <b>${f.m}</b></span><span>Partners <b>${f.pn}</b></span><span>Advanced+ <b>${f.adv}</b></span><span>Registered <b>${f.reg}</b></span>${f.good != null ? `<span>Good seed <b>${Math.round(f.good)}%</b> <span class="tiny muted">prog. ${Math.round(M.good)}%</span></span>` : ''}</div>` : ''}
    ${(f.why || []).length ? `<div class="small">Chosen for ${f.why.map(w => `<span class="chip on">${esc(w[0])} ${w[1]}×</span>`).join(' ')}</div>` : ''}
    ${rec.length ? `<div class="fbiss">${rec.map(a => `<div class="fbi"><div class="fbi-h"><b>${esc(a.label)}</b><span class="pill ${FBV[a.v][0]}">${FBV[a.v][1]}</span></div>${fbDots(a, mx)}
      <div class="tiny muted">${a.k} of ${a.n} crosses · this line ${fbp(a.r)} · partners elsewhere ${fbp(a.p)} · program ${fbp(a.b)}${a.s === 'stronger' ? ' · <b>stronger evidence</b>' : ''}</div></div>`).join('')}
      <div class="tiny muted fbleg"><i class="me"></i> this line <i class="pt"></i> partners in their other crosses <i class="pg"></i> program</div></div>` : f.n ? '<div class="small muted" style="margin-top:6px">No issue recurs in its crosses above the program rate.</div>' : ''}
    ${(f.clean || []).length ? `<div class="small" style="margin-top:6px">Notably clean: ${f.clean.map(c => `<span class="chip">${esc(c)}</span>`).join(' ')}</div>` : ''}
    ${(f.col || []).length ? `<div class="small" style="margin-top:8px"><b>Progeny seed colours</b><br>${fbSwp(f.col)}</div>` : ''}
    ${f.blk ? `<div class="small" style="margin-top:6px"><b>Crossing block:</b> ${esc(f.blk)}</div>` : ''}
    ${(f.cx || []).length ? `<details class="more-info"><summary>${f.cx.length < f.n ? `Latest ${f.cx.length} of ${f.n}` : `All ${f.n}`} crosses</summary><div class="tw"><table><thead><tr><th>Cross</th><th>Yr</th><th title="♀ = this line was the female (mother), ♂ = the male (father)">As</th><th>Partner</th><th>Got to</th><th>Issues</th></tr></thead>
      <tbody>${f.cx.map(c => `<tr><td>${esc(c[0])}</td><td>${c[1] ?? ''}</td><td>${c[2] === 'f' ? '<b class="sx sx-f" title="used as female">♀</b>' : '<b class="sx sx-m" title="used as male">♂</b>'}</td><td>${lineIx(c[3]) != null ? `<a href="${lineHref(c[3])}">${esc(c[3])}</a>` : esc(c[3] || '–')}</td><td class="tiny">${esc(c[4] || '–')}</td><td class="tiny">${esc((c[5] || []).join(', '))}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
    ${f.own ? `<details class="more-info"><summary>Its own cross ${esc(f.own[0])}</summary><div class="small">${esc(f.own[1])}</div>${(f.own[2] || []).map(t => `<div class="small" style="margin-top:4px"><b>${t[0] ?? ''}</b> ${esc(t[1])}: ${esc(t[2])}</div>`).join('')}</details>` : ''}
    <div class="tiny muted" style="margin-top:8px">${esc(M.note)} <a href="#/notes">All field-book notes →</a></div></div>`;
}

function fbCmpRows(ids) {
  if (!D.fb_meta) return '';
  const F = ids.map(fbOf);
  return `<tr><td>Crosses as parent</td>${F.map(f => `<td class="n">${f && f.n ? `${f.n}<span class="tiny muted"><b class="sx sx-f">♀</b>${f.f} female · <b class="sx sx-m">♂</b>${f.m} male</span>` : '<span class="muted">none</span>'}</td>`).join('')}</tr>
    <tr><td>Recurring issues<span class="tiny muted">field books</span></td>${F.map(f => `<td class="n tiny">${f ? (f.iss || []).filter(a => ['line', 'both'].includes(a[1])).slice(0, 3).map(a => esc(a[0])).join(', ') || '–' : '–'}</td>`).join('')}</tr>`;
}

VIEWS.notes = () => {
  const M = D.fb_meta;
  if (!M) { $('#main').innerHTML = `<div class="empty">${emptyBean()}No field-book notes in the data on this phone.</div>`; return; }
  const K = M.kpis; const yrs = M.years; const iss = M.issues;
  const mx = Math.max(...M.by_year.map(r => r[2]), 0.01);
  const cell = (k, y) => { const r = M.by_year.find(x => x[0] === y && x[1] === k); const v = r ? r[2] : 0; return `<td class="hm" style="background:rgba(35,112,205,${(0.06 + 0.9 * v / mx).toFixed(2)});color:${v / mx > .55 ? '#fff' : 'inherit'}" title="${(v * 100).toFixed(1)}%">${v ? Math.round(v * 100) : ''}</td>`; };
  $('#main').innerHTML = `<div class="eyebrow">Crosses</div><h1>Field-book notes</h1>
    <p class="lead">Every cross and crossing parent in the field books and headrow books 2019-2026, with the notes read and interpreted.</p>
    <div class="kv" style="margin-bottom:10px">${[[K.crosses, 'crosses'], [K.parents, 'parents'], [K.notes, 'notes'], [K.issue_rows, 'naming an issue'], [K.harvest_rated, 'headrows rated'], [K.advanced, 'crosses → Advanced+']].map(([v, t]) => `<span>${esc(t)} <b>${(v || 0).toLocaleString()}</b></span>`).join('')}</div>
    <div class="card fbc"><h3>What the notes say</h3><ul class="fbsum">${M.insights.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>
    <div class="card"><h3>Issues by year <span class="r tiny">% of notes</span></h3><div class="tw"><table class="fbhm"><thead><tr><th></th>${yrs.map(y => `<th class="n">'${String(y).slice(2)}</th>`).join('')}</tr></thead>
      <tbody>${iss.map(([k, lab]) => `<tr><td class="tiny">${esc(lab)}</td>${yrs.map(y => cell(k, y)).join('')}</tr>`).join('')}</tbody></table></div><div class="tiny muted" style="margin-top:6px">Darker = written more often that year. 2019-2020 have no harvest ratings.</div></div>
    <div class="card"><h3>Parents that carry an issue into their crosses</h3><div class="list" style="margin:0">${M.flags.map(f => `<a class="item" href="${lineIx(f[0]) != null ? lineHref(f[0]) : '#/notes'}" style="text-decoration:none;color:inherit"><div style="flex:1"><div class="nm">${esc(f[0])}</div><div class="sub">${esc(f[1])} · ${f[2]}/${f[3]} crosses · ${fbp(f[4])} vs program ${fbp(f[5])}</div></div><span class="pill ${FBV[f[6]][0]}">${FBV[f[6]][1]}</span></a>`).join('')}</div>
      <div class="tiny muted" style="margin-top:6px">“This line” = it shows the issue in more of its crosses than its partners do in their other crosses.</div></div>
    <div class="card"><h3>Cleanest heavily used parents</h3><div class="list" style="margin:0">${M.clean.map(c => `<a class="item" href="${lineIx(c[0]) != null ? lineHref(c[0]) : '#/notes'}" style="text-decoration:none;color:inherit"><div style="flex:1"><div class="nm">${esc(c[0])}</div><div class="sub">${c[1]} crosses · ${fbp(c[2])} of judging notes name an issue (program ${fbp(c[3])})</div></div></a>`).join('')}</div></div>
    <div class="card"><h3>Seed colours written, by class</h3>${Object.entries(M.colours).map(([g, cs]) => `<div class="small" style="margin:6px 0 2px"><b>${esc(g)}</b></div>${fbSwp(cs)}`).join('')}</div>
    <div class="tiny muted">${esc(M.note)} Source: ${esc(M.source || '')}</div>`;
};
