// Screens. State lives in DB (saved) and T (the test in progress, kept as a local draft).
const $ = (s, r = document) => r.querySelector(s), main = $('#main');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plus = (n, d = new Date()) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const fromDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const nice = (t, o = { day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('en-GB', o);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const one = b => Number(b).toFixed(1), mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const partsName = p => p.length === 1 ? 'Part ' + p[0] : 'Parts ' + p.slice(0, -1).join(', ') + ' and ' + p[p.length - 1];

let DB = null, T = LS.get('draft', null), view = '', clockId = 0, libPart = 1, libFind = '', revTab = 'cards', cardShown = false, clar = null, P = null, toastId = 0;
const START = { target: 6.5, exam: '', level: 'start', lang: 'English', about: '', voice: 'rounded', rate: 0.9, record: false, showQ: true, len: 2, parts: [1, 2], days: {}, setUp: false, talkVoice: true, talkAuto: true, talkFix: true,
  pool: ['home', 'hometown', 'study', 'family', 'food', 'morning', 'c-teacher', 'c-quiet', 'c-gift', 'c-happy'] };
const me = () => DB.profile;
const saveMe = () => Store.profile(me());
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastId); toastId = setTimeout(() => e.classList.remove('on'), 3200); }
function notice(t) { const n = $('#notice'); n.textContent = t || ''; n.hidden = !t; }

const P1 = () => [...DB.topics.filter(t => t.part === 1), ...BANK.p1];
const P2 = () => [...DB.topics.filter(t => t.part === 2), ...BANK.p2];
const topic = id => P1().find(t => t.id === id) || P2().find(t => t.id === id);
const isCard = t => !!t.title;
const inPool = id => me().pool.includes(id);
const used = id => DB.tests.reduce((n, t) => n + (t.answers.some(a => a.tid === id) ? 1 : 0), 0);
const tests = () => [...DB.tests].sort((a, b) => a.at - b.at);
const due = () => DB.cards.filter(c => c.due <= day()).sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : a.made - b.made);
const today = () => me().days[day()] || {};
function log(kind, sec = 0) { const d = me().days, k = day(); d[k] = d[k] || {}; d[k][kind] = (d[k][kind] || 0) + 1; d[k].s = Math.round((d[k].s || 0) + sec); saveMe(); }
function streak() { let n = 0, d = new Date(); if (!me().days[day(d)]) d = plus(-1, d); while (me().days[day(d)]) { n++; d = plus(-1, d); } return n; }
function addCards(items) { const have = new Set(DB.cards.map(c => c.back.toLowerCase())); let n = 0; for (const c of items) { if (have.has(c.back.toLowerCase())) continue; const x = { id: uid(), box: 0, due: day(), made: Date.now() + n, ...c }; DB.cards.push(x); Store.put('cards', x, DB.cards)?.catch?.(() => {}); n++; } return n; }

/* ---------- drawing ---------- */
const examiner = (cls = '') => `<svg class="${cls}" viewBox="0 0 300 220" role="img" aria-label="Your examiner, sitting at a desk">
<circle cx="150" cy="118" r="98" fill="#ffdcc7"/><path d="M150 20a98 98 0 0 1 98 98h-44A54 54 0 0 0 150 64z" fill="#ffe9dc"/>
<path d="M64 206c2-42 34-54 62-60h48c28 6 60 18 62 60z" fill="#14143a"/><path d="M174 146c28 6 60 18 62 60h-38c0-26-8-46-24-60z" fill="#0c0c28"/>
<path d="M126 146l24 34 24-34-10-8h-28z" fill="#fff"/><path d="M150 180l-9-14 9-7 9 7z" fill="#ff6a4d"/>
<path d="M134 122h32v24c0 9-32 9-32 0z" fill="#a9623f"/><path d="M134 136c10 10 24 9 32 0v-8h-32z" fill="#8d4e31"/>
<path d="M111 88c0-50 78-50 78 0 0 34-16 64-39 64s-39-30-39-64z" fill="#c67d55"/><path d="M168 56c14 8 21 18 21 32 0 34-16 64-39 64 26-14 33-58 18-96z" fill="#b16b46"/>
<path d="M107 98c-8-44 14-66 44-66 32 0 50 22 42 66-5-6-7-16-8-26-22 2-44-4-54-14-6 12-16 20-18 26-1 6-3 10-6 14z" fill="#2a1a2e"/><path d="M150 32c33 0 51 22 43 66-5-6-7-16-8-26-4-18-16-32-35-40z" fill="#1c1022"/>
<g fill="none" stroke="#14143a" stroke-width="3"><circle cx="134" cy="101" r="11"/><circle cx="166" cy="101" r="11"/><path d="M145 100h10"/></g><circle cx="134" cy="102" r="3.4" fill="#14143a"/><circle cx="166" cy="102" r="3.4" fill="#14143a"/>
<path d="M150 106l-4 14h7" fill="none" stroke="#8d4e31" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><ellipse class="mouth" cx="150" cy="134" rx="10" ry="2.6" fill="#6b2430"/>
<path d="M22 204h256v16H22z" fill="#ff6a4d"/><path d="M22 212h256v8H22z" fill="#d94a30"/>
<path d="M88 204l8-24h52l-6 24z" fill="#fff"/><path d="M102 188h34M100 195h28" stroke="#b9b8d4" stroke-width="2.4"/>
<path d="M206 204v-26h30v26z" fill="#fff"/><path d="M236 183c14-2 14 16 0 14" fill="none" stroke="#fff" stroke-width="5"/><path d="M226 178h10v26h-10z" fill="#dedcf0"/></svg>`;
const micIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const stopIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/></svg>';
const cueCard = (title, points, cls = '') => `<div class="cue ${cls}"><h3>${esc(title)}</h3><p style="margin-bottom:6px">You should say:</p><ul>${points.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>`;

/* ---------- home ---------- */
function plan() {
  const t = today(), n = due().length, next = P1().find(x => inPool(x.id) && !used(x.id)) || P1().find(x => inPool(x.id)) || P1()[0], ch = [];
  if (n || t.r) ch.push([!n, '#review', n ? `Review ${many(n, 'card')}` : 'Review cards finished']);
  ch.push([(t.a || 0) >= 3, '#topic-' + next.id, `Practise 3 answers${(t.a || 0) < 3 ? `: ${next.name.toLowerCase()}` : ''}`]);
  ch.push([!!t.t, '#test', 'Take one test with the examiner']);
  if (ch.length < 3) ch.push([!!t.c, '#clarity', 'Read one sentence aloud for clarity']);
  return ch;
}
function homeView() {
  const ts = tests(), last = ts[ts.length - 1], p = me(), cards = P2().filter(c => inPool(c.id)), cd = (cards.length ? cards : P2())[new Date().getDate() % (cards.length || P2().length)];
  const days = p.exam ? Math.round((fromDay(p.exam) - fromDay(day())) / 864e5) : null, s = streak();
  const rec = ts.slice(-3), avg = k => rec.reduce((n, t) => n + t.bands[k], 0) / rec.length;
  const head = !last ? 'Meet your examiner' : last.overall >= p.target ? `Band ${one(last.overall)}: you reached your target` : `Band ${one(last.overall)} now, ${one(p.target)} is the target`;
  const low = last && Object.keys(CRIT).sort((a, b) => avg(a) - avg(b))[0];
  const lead = !last ? 'Learn a few topics, then sit a spoken test. The examiner asks only from the topics you choose.' : `${CRIT[low]} is your lowest area at the moment. ${last.criteria[low].next}`;
  const errs = {}; ts.slice(-10).forEach(t => t.corrections.forEach(c => errs[c.type] = (errs[c.type] || 0) + 1));
  const er = Object.entries(errs).sort((a, b) => b[1] - a[1]).slice(0, 6), mx = er.length ? er[0][1] : 1;
  const mins = Math.round(Object.values(p.days).reduce((n, d) => n + (d.s || 0), 0) / 60), done = P1().concat(P2()).filter(x => used(x.id)).length;
  return `<section class="band field hero"><div class="two"><div class="txt"><h1>${esc(head)}</h1><p class="mute">${esc(lead)}</p>
  <ul class="plan">${plan().map(([ok, h, l]) => `<li class="${ok ? 'done' : ''}"><span class="tick">${ok ? '<svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 7l4 4 6-8" fill="none" stroke="#14143a" stroke-width="2.4"/></svg>' : ''}</span><a href="${h}">${esc(l)}</a>${ok ? '<span class="small">Done</span>' : ''}</li>`).join('')}</ul>
  <div class="row">${T ? '<a class="btn go big" href="#test">Continue your test</a>' : '<a class="btn go big" href="#test">Start a test</a>'}<a class="btn big" href="#learn">Learn topics</a></div>
  <p class="mute small" style="margin:18px 0 0">${s ? `${many(s, 'day')} in a row` : 'Practise today to start a streak'}${days != null && days >= 0 ? `. ${days ? many(days, 'day') + ' to your exam' : 'Your exam is today. Good luck'}` : ''}.</p></div>
  <div class="scene">${examiner()}${cueCard(cd.title, cd.points)}</div></div></section>
  ${!p.setUp ? `<section class="band wash"><div class="row sp"><div><h2>Set your target first</h2><p style="margin:0">Tell the examiner your target band and a little about you. It takes a minute.</p></div><a class="btn go" href="#goals">Set my goals</a></div></section>` : ''}
  <section class="band"><h2>Your bands over time</h2>${ts.length ? `<svg class="chart" id="trend" role="img" aria-label="Line chart of overall band for each test. Every value is listed in History."></svg><div class="two" style="margin-top:30px"><div><h3>Average of your last ${many(rec.length, 'test')}</h3>${Object.keys(CRIT).map(k => `<div class="bar"><span>${CRIT[k]}</span><div><i style="width:${avg(k) / 9 * 100}%"></i></div><b>${one(avg(k))}</b></div>`).join('')}</div>
  <div><h3>Mistakes you make most</h3>${er.length ? er.map(([k, n]) => `<div class="bar"><span>${ERR[k]}</span><div><i style="width:${n / mx * 100}%"></i></div><b>${n}</b></div>`).join('') : '<p class="mute">No corrections yet.</p>'}</div></div>` : '<div class="empty"><p>Your chart begins with your first test. A short Part 1 test takes about four minutes.</p><a class="btn" href="#test">Set up a test</a></div>'}</section>
  <section class="band wash"><div class="two"><div><h2>Practice so far</h2><div class="figs">${[[s, 'day streak'], [mins, 'minutes speaking'], [ts.length, ts.length === 1 ? 'test taken' : 'tests taken'], [`${done}/${P1().length + P2().length}`, 'topics tested']].map(([a, b]) => `<div class="fig"><b>${a}</b><span>${b}</span></div>`).join('')}</div></div><div><h3>Last 16 weeks</h3>${heat()}</div></div></section>`;
}
function heat() {
  const now = new Date(), start = plus(-(15 * 7 + (now.getDay() + 6) % 7), now); let h = '';
  for (let i = 0; i < 112; i++) { const d = plus(i, start), k = day(d), x = me().days[k], n = x ? (x.a || 0) + (x.r || 0) + (x.c || 0) + (x.k || 0) + (x.t || 0) * 5 : 0; h += `<i ${d > now ? 'class="no"' : ''} data-l="${!n ? 0 : n < 5 ? 1 : n < 12 ? 2 : 3}" data-tip="${nice(d)}: ${n ? `${many(x.a || 0, 'answer')}, ${many(x.t || 0, 'test')}, ${many(x.r || 0, 'card')}${x.k ? `, ${many(x.k, 'message')}` : ''}` : 'no practice'}"></i>`; }
  return `<div class="heat" role="img" aria-label="Calendar of practice days">${h}</div>`;
}
function drawTrend() {
  const el = $('#trend'); if (!el) return; const ts = tests().slice(-30), W = el.clientWidth, H = 240, L = 30, R = 24, tg = me().target;
  const lo = Math.max(0, Math.floor(Math.min(tg, ...ts.map(t => t.overall))) - 1), hi = 9, x = i => ts.length === 1 ? W / 2 : L + 12 + i * (W - L - R - 24) / (ts.length - 1), y = b => 16 + (hi - b) / (hi - lo) * (H - 46);
  let g = ''; for (let b = lo; b <= hi; b++) if ((hi - lo) < 6 || (b - lo) % 2 === 0) g += `<path d="M${L} ${y(b)}H${W - R}" stroke="var(--line)"/><text x="0" y="${y(b) + 4}">${b}</text>`;
  const pts = ts.map((t, i) => `${x(i)},${y(t.overall)}`), z = ts.length - 1, lastAbove = ts[z].overall >= tg;
  el.innerHTML = g + `<path d="M${L} ${y(tg)}H${W - R}" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${L + 4}" y="${y(tg) - 6}">Target ${one(tg)}</text>
  <polyline points="${pts.join(' ')}" fill="none" stroke="var(--series)" stroke-width="2" stroke-linejoin="round"/>
  ${ts.map((t, i) => `<circle cx="${x(i)}" cy="${y(t.overall)}" r="5" fill="var(--series)" stroke="var(--bg)" stroke-width="2"/><a href="#report-${esc(t.id)}" aria-label="${nice(t.at)}, band ${one(t.overall)}"><circle cx="${x(i)}" cy="${y(t.overall)}" r="16" fill="transparent" data-tip="${nice(t.at)}: band ${one(t.overall)}, ${partsName(t.parts)}"/></a>`).join('')}
  <text x="${Math.min(x(z), W - 30)}" y="${y(ts[z].overall) + (lastAbove ? -12 : 24)}" text-anchor="middle" style="fill:var(--ink);font-weight:700;font-size:15px">${one(ts[z].overall)}</text>
  <text x="${x(0)}" y="${H - 4}" text-anchor="${ts.length === 1 ? 'middle' : 'start'}">${nice(ts[0].at)}</text>${ts.length > 1 ? `<text x="${W - R}" y="${H - 4}" text-anchor="end">${nice(ts[z].at)}</text>` : ''}`;
}
const trendRO = new ResizeObserver(() => drawTrend());

/* ---------- learn ---------- */
function learnView() {
  return `<section class="band"><div class="row sp"><div><h1>Learn topics</h1><p class="mute">Tick a topic to put it in your test set. The examiner asks only from ticked topics.</p></div><button class="btn" data-a="import">Add from my own book</button></div>
  <div class="row" style="margin:8px 0 6px"><div class="tabs"><button data-a="lib" data-p="1" aria-pressed="${libPart === 1}">Part 1: short questions</button><button data-a="lib" data-p="2" aria-pressed="${libPart === 2}">Part 2: cue cards</button></div><input type="search" id="find" placeholder="Search topics or questions" aria-label="Search topics or questions" value="${esc(libFind)}" style="flex:1 1 220px;max-width:360px"></div><div id="lib">${libList()}</div></section>`;
}
function libList() {
  const f = libFind.toLowerCase().trim(), all = (libPart === 1 ? P1() : P2()).filter(t => !f || JSON.stringify([t.name, t.title, t.q && t.q.map(q => q[0]), t.p3]).toLowerCase().includes(f)), gs = [...new Set(all.map(t => t.group))];
  if (!all.length) return '<p class="empty">No topic matches that search.</p>';
  return `<p class="small mute" style="margin:10px 0 22px">${(libPart === 1 ? P1() : P2()).filter(t => inPool(t.id)).length} of ${(libPart === 1 ? P1() : P2()).length} in your test set. <button class="link small" data-a="all">Tick all shown</button> &nbsp; <button class="link small" data-a="none">Clear</button></p>` + gs.map(g => `<h2>${esc(g)}</h2><ul class="topics" style="margin-bottom:34px">${all.filter(t => t.group === g).map(t => { const n = used(t.id), pr = (me().prac || {})[t.id] || 0;
    return `<li><label class="pick"><input type="checkbox" data-pool="${esc(t.id)}" ${inPool(t.id) ? 'checked' : ''} aria-label="Put ${esc(t.name)} in my test set"></label><a href="#topic-${esc(t.id)}"><b>${esc(t.name)}</b><span>${isCard(t) ? 'Cue card' : many(t.q.length, 'question')}${pr ? `, practised ${pr}×` : ''}${n ? `, tested ${n}×` : ''}</span></a></li>`; }).join('')}</ul>`).join('');
}
const listen = t => Tts.ok ? `<button class="btn" data-a="listen" data-t="${esc(t)}">Listen</button>` : '';
function qaBlock(t, part, i, q, sample) {
  const key = `${t.id}.${part}.${i}`, mine = DB.mine.find(m => m.id === key);
  return `<div class="qa" id="qa-${part}-${i}"><h3>${esc(q)}</h3><div class="row"><button class="btn go" data-a="practise" data-id="${esc(t.id)}" data-part="${part}" data-i="${i}">Practise</button>${sample ? `<button class="btn" data-a="show" aria-expanded="false">Show sample answer</button>` : ''}<button class="btn" data-a="mine" data-k="${esc(key)}" data-part="${part}">${mine ? 'Write mine again' : 'Write one for me'}</button></div>
  ${sample ? `<div class="sample" hidden><p>${esc(sample)}</p><p style="margin-top:12px">${listen(sample)}</p></div>` : ''}<div class="mine">${mine ? mineBox(mine) : ''}</div></div>`;
}
const mineBox = m => `<div class="sample"><b>Your version</b><p>${esc(m.text)}</p><p style="margin-top:12px">${listen(m.text)}</p></div>`;
function topicView(id) {
  const t = topic(id); if (!t) return missing();
  const ph = (t.ph || []).map(x => x.split('|'));
  return `<section class="band ${isCard(t) ? 'field' : ''}"><p><a href="#learn" ${isCard(t) ? 'style="color:#fff"' : ''}>All topics</a></p>${isCard(t) ? `<div class="two"><div><h1>${esc(t.name)}</h1><p class="mute">Take one minute to prepare, then speak for one to two minutes. Give each point three or four sentences.</p></div>${cueCard(t.title, t.points)}</div>` : `<h1>${esc(t.name)}</h1><p class="mute">Say your answer first, then look at the sample. Aim for two to four sentences: answer, reason, small detail.</p>`}
  <label class="row" style="margin-top:12px"><input type="checkbox" data-pool="${esc(id)}" ${inPool(id) ? 'checked' : ''}> In my test set</label></section>
  <section class="band">${isCard(t) ? `<h2>Your talk</h2>${qaBlock(t, 2, 0, t.title, t.sample)}${t.p3.length ? `<h2 style="margin-top:30px">Part 3 questions on this theme</h2><p class="mute">Give an opinion, a reason and an example.</p>${t.p3.map((q, i) => qaBlock(t, 3, i, q, '')).join('')}` : ''}` : t.q.map((q, i) => qaBlock(t, 1, i, q[0], q[1])).join('')}</section>
  ${ph.length ? `<section class="band wash"><h2>Phrases worth keeping</h2><ul class="ph">${ph.map(([a, b]) => { const has = DB.cards.some(c => c.back.toLowerCase() === a.toLowerCase()); return `<li><span><b>${esc(a)}</b><span class="mute">${esc(b)}</span></span><button class="btn" data-a="keep" data-x="${esc(a)}" data-m="${esc(b)}" ${has ? 'disabled' : ''}>${has ? 'Saved' : 'Save'}</button></li>`; }).join('')}</ul></section>` : ''}
  ${t.mine ? `<section class="band"><button class="btn" data-a="deltopic" data-id="${esc(id)}">Delete this topic</button></section>` : ''}`;
}
const missing = () => '<section class="band"><h1>That page is not here</h1><p>It may have been deleted.</p><a class="btn" href="#home">Go home</a></section>';

/* ---------- practice dialog ---------- */
const dlg = $('#dlg');
function openPractice(id, part, i) {
  const t = topic(id), q = part === 1 ? t.q[i][0] : part === 2 ? t.title : t.p3[i];
  P = { id, part, i, q, sample: part === 1 ? t.q[i][1] : part === 2 ? t.sample : '', points: part === 2 ? t.points : null, step: 'ready', typed: !Mic.ok, text: '' };
  drawP(); if (!dlg.open) dlg.showModal();
}
function drawP() {
  const p = P; let b = '';
  if (p.step === 'ready') b = `${p.typed ? `<label for="ptext">Type what you would say</label><textarea id="ptext">${esc(p.text)}</textarea>${Mic.ok ? '' : '<p class="small mute">' + VOICE + '</p>'}<div class="row"><button class="btn go" data-a="pcoach">Get feedback</button>${Mic.ok ? '<button class="link" data-a="ptype">Speak instead</button>' : ''}</div>` : `<button class="mic" data-a="pstart" aria-label="Start speaking">${micIcon}</button><p style="text-align:center;margin-top:12px">Tap and answer aloud. <button class="link" data-a="ptype">Type instead</button></p>`}`;
  if (p.step === 'rec') b = `<button class="mic on" data-a="pstop" aria-label="Finish answer">${stopIcon}</button><p class="clock" id="clock" style="text-align:center;margin:16px 0 0">0:00</p><div class="live" id="live">Listening</div><p id="miclost" hidden>The microphone stopped. <button class="link" data-a="micresume">Continue</button></p>`;
  if (p.step === 'heard') b = `<label for="ptext">What the app heard. Fix any word it got wrong.</label><textarea id="ptext">${esc(p.text)}</textarea>${p.m && p.m.wpm ? `<p class="small mute">${p.m.wpm} words a minute, ${many(p.m.pauses || 0, 'long pause')}.</p>` : ''}${p.url ? `<audio controls src="${p.url}" style="width:100%"></audio>` : ''}<div class="row" style="margin-top:12px"><button class="btn go" data-a="pcoach">Get feedback</button><button class="btn" data-a="pagain">Try again</button></div>`;
  if (p.step === 'wait') b = '<ul class="steps"><li class="on">Reading your answer</li></ul>';
  if (p.step === 'err') b = `<p>${esc(p.err)}</p><div class="row"><button class="btn go" data-a="pcoach">Try once more</button><button class="btn" data-a="pagain">Answer again</button></div>`;
  if (p.step === 'done') { const c = p.c; b = `${p.ov > .3 ? `<p class="sample">About ${Math.round(p.ov * 100)}% of this matches the sample answer. Examiners notice memorised answers, so use your own ideas.</p>` : ''}<p><b>Good:</b> ${esc(c.good)}</p><p><b>Improve:</b> ${esc(c.fix)}</p>${fixes(c.corrections)}<h3 style="margin-top:14px">Your answer, said more naturally</h3><div class="sample"><p>${esc(c.improved)}</p><p style="margin-top:12px">${listen(c.improved)}</p></div><div class="row"><button class="btn go" data-a="pagain">Say it again, better</button><button class="btn" data-a="pclose">Finish</button></div>`; }
  dlg.innerHTML = `<div class="row sp" style="flex-wrap:nowrap;align-items:start"><h3 id="dlgt" style="font-size:22px">${esc(p.q)}</h3><button class="btn" data-a="pclose">Close</button></div>${p.points && p.step !== 'done' ? `<p class="mute">${p.points.map(esc).join(', ')}.</p>` : p.part !== 2 && p.step === 'ready' ? `<p class="mute">${p.part === 1 ? 'Answer directly, give a reason, add a small detail.' : 'Give your opinion, a reason, then an example.'}</p>` : ''}${b}`;
}
const fixes = cs => cs && cs.length ? `<ul class="fix">${cs.map(c => `<li><s>${esc(c.said)}</s><br><ins>${esc(c.better)}</ins>${c.why ? `<br><span class="tag">${c.type && c.type !== 'other' ? ERR[c.type] + '. ' : ''}${esc(c.why)}</span>` : ''}</li>`).join('')}</ul>` : '';
const micFail = (code, back) => { back(); toast(code === 'dismissed' ? 'The microphone was not allowed. Tap to try again.' : code === 'not_granted' ? 'The microphone is off for this page, so type your answers.' : 'The microphone did not start. Type your answer, or try again.'); };
const onLive = on => { const m = $('#miclost'); if (m) m.hidden = on; };
const showLive = t => { const l = $('#live'); if (l) { l.textContent = t || 'Listening'; l.scrollTop = l.scrollHeight; } };
async function coach() {
  const p = P, el = $('#ptext'); if (el) p.text = el.value.trim();
  if (words(p.text).length < 4) return toast('Say a little more first: at least one full sentence.');
  p.step = 'wait'; drawP();
  try {
    const r = await Ask.json(coachPrompt(p.q, p.text, me())); if (!r || !r.improved) throw {};
    const said = ' ' + norm(p.text) + ' ';
    p.c = { good: str(r.good), fix: str(r.fix), improved: str(r.improved, 3000), corrections: list(r.corrections).filter(c => c && c.said && c.better && said.includes(' ' + norm(c.said) + ' ')).map(c => ({ said: str(c.said), better: str(c.better), why: str(c.why), type: ERR[c.type] ? c.type : 'other' })).slice(0, 4) };
    p.ov = overlap(p.text, p.sample); p.step = 'done';
    addCards(p.c.corrections.map(asCard)); const pr = me().prac = me().prac || {}; pr[p.id] = (pr[p.id] || 0) + 1; log('a', p.ms ? p.ms / 1000 : 0); nav();
  } catch (e) { p.step = 'err'; p.err = Ask.why(e).replace('Marking', 'Feedback'); }
  if (P === p) drawP();
}
const asCard = c => ({ kind: 'fix', front: c.said, back: c.better, why: c.why });

/* ---------- test ---------- */
const keep = () => { if (!LS.set('draft', T)) notice('This browser is not keeping drafts, so finish the test without closing the page.'); };
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);
function pickFrom(arr, n) { return arr.map(t => [used(t.id) + Math.random() * 1.6, t]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]); }
function build() {
  const p = me(), a = P1().filter(t => inPool(t.id)), b = P2().filter(t => inPool(t.id)), it = [];
  if (p.parts.includes(1)) pickFrom(a, p.len).forEach((t, k) => t.q.slice(0, 4).forEach((q, i) => it.push({ part: 1, kind: 'q', tid: t.id, topic: t.name, q: q[0], pre: i ? '' : (k ? 'Now, let’s talk about ' : 'Hello, and welcome to your speaking test. First, I’d like to ask you some questions about yourself. Let’s talk about ') + lower(t.name) + '.' })));
  if (p.parts.includes(2) || p.parts.includes(3)) { const c = pickFrom(b, 1)[0];
    if (p.parts.includes(2)) { it.push({ part: 2, kind: 'long', tid: c.id, topic: c.name, q: c.title, points: c.points, pre: 'Now I’m going to give you a topic, and I’d like you to talk about it for one to two minutes. You have one minute to prepare, and you can make notes.' }); if (c.round) it.push({ part: 2, kind: 'round', tid: c.id, topic: c.name, q: c.round, pre: 'Thank you.' }); }
    if (p.parts.includes(3)) c.p3.slice(0, 4).forEach((q, i) => it.push({ part: 3, kind: 'q', tid: c.id, topic: c.name, q, pre: i ? '' : 'Now I’d like to ask you some more general questions on this theme.' })); }
  return it;
}
function setupView() {
  const p = me(), a = P1(), b = P2(), na = a.filter(t => inPool(t.id)).length, nb = b.filter(t => inPool(t.id)).length;
  const box = (t) => `<label><input type="checkbox" data-pool="${esc(t.id)}" ${inPool(t.id) ? 'checked' : ''}>${esc(t.name)}</label>`;
  const has1 = p.parts.includes(1), has2 = p.parts.includes(2) || p.parts.includes(3), ok = p.parts.length && (!has1 || na) && (!has2 || nb);
  const mins = (has1 ? Math.min(p.len, na) * 1.7 : 0) + (p.parts.includes(2) ? 3.5 : 0) + (p.parts.includes(3) ? 4 : 0);
  return `<section class="band field"><div class="two" style="align-items:center"><div><h1>Set up your test</h1><p class="mute">You will hear each question once. Answer aloud, and your report comes at the end, just like a real test.</p><div class="row"><button class="btn go big" data-a="begin" ${ok ? '' : 'disabled'}>Start the test</button><span id="len">${ok ? `About ${Math.max(1, Math.round(mins))} minutes` : 'Choose at least one part and one topic for it'}</span></div></div><div style="width:100%;max-width:300px;justify-self:center">${examiner()}</div></div></section>
  <section class="band"><fieldset><legend>Which parts?</legend><div class="chips">${[[1, 'Part 1: short questions'], [2, 'Part 2: cue card talk'], [3, 'Part 3: discussion (harder)']].map(([n, l]) => `<label><input type="checkbox" data-partsel="${n}" ${p.parts.includes(n) ? 'checked' : ''}>${l}</label>`).join('')}</div></fieldset>
  ${has1 ? `<fieldset><legend>How long should Part 1 be?</legend><div class="chips">${[[1, 'One topic'], [2, 'Two topics'], [3, 'Three topics, like the real test']].map(([n, l]) => `<label><input type="radio" name="len" data-len="${n}" ${p.len === n ? 'checked' : ''}>${l}</label>`).join('')}</div></fieldset>
  <fieldset><legend>Part 1 topics the examiner may ask (${na} ticked)</legend><p><button class="link" data-a="poolall" data-p="1">Tick all</button> &nbsp; <button class="link" data-a="poolnone" data-p="1">Clear</button> &nbsp; <button class="link" data-a="poolnew" data-p="1">Only new ones</button></p><div class="chips">${a.map(box).join('')}</div></fieldset>` : ''}
  ${has2 ? `<fieldset><legend>Cue cards the examiner may give (${nb} ticked)</legend><p><button class="link" data-a="poolall" data-p="2">Tick all</button> &nbsp; <button class="link" data-a="poolnone" data-p="2">Clear</button> &nbsp; <button class="link" data-a="poolnew" data-p="2">Only new ones</button></p><div class="chips">${b.map(box).join('')}</div></fieldset>` : ''}
  <fieldset><legend>Help during the test</legend><div class="chips"><label><input type="checkbox" data-opt="showQ" ${p.showQ ? 'checked' : ''}>Show each question as text</label>${Mic.ok ? `<label><input type="checkbox" data-opt="record" ${p.record ? 'checked' : ''}>Record my voice so I can listen back</label>` : ''}</div>${Mic.ok ? '<p class="small mute" style="margin-top:10px">Recordings stay in this tab and disappear when you close it.</p>' : '<p class="small mute" style="margin-top:10px">' + VOICE + ' Here you can type your answers.</p>'}</fieldset></section>`;
}
const clips = {}; // recordings for this visit only: test id -> [url]
function begin(items, again) { T = { id: uid(), at: Date.now(), items, i: 0, answers: [], phase: 'ask', notes: '', typed: !Mic.ok, again: again || null }; keep(); location.hash = '#test'; route(); ask(); }
function ask() { const it = T.items[T.i]; Tts.stop(); const n = T.i, run = Tts.speak([it.pre, it.kind === 'long' ? '' : it.q].filter(Boolean).join(' '), me()); if (it.kind === 'long') Promise.resolve(run).then(() => { if (T && T.i === n && T.phase === 'ask' && view === 'test') startPrep(); }); }
function startPrep() { T.phase = 'prep'; T.until = Date.now() + 60000; draw(); tick(); }
function tick() { clearInterval(clockId); clockId = setInterval(() => {
  const el = $('#clock'); if (!el) return;
  if (T && view === 'test' && T.phase === 'prep') { const s = Math.max(0, Math.ceil((T.until - Date.now()) / 1000)); el.textContent = mmss(s); if (!s) { const h = $('#preph'); if (h) h.textContent = 'Your minute is over. Please start your talk.'; } return; }
  const c = Mic.cur; if (!c || !c.t0) return; const s = c.live ? (Date.now() - c.t0) / 1000 : (c.idle - c.t0) / 1000; el.textContent = mmss(s);
  if (T && view === 'test' && T.phase === 'answer') { const it = T.items[T.i], h = $('#hint'); if (it.kind === 'long') { if (s >= 120) return finish(); if (h) h.textContent = s < 60 ? 'Keep going until at least one minute.' : 'Good length. You will be stopped at two minutes.'; } else if (h) h.textContent = s > (it.part === 3 ? 70 : 40) ? 'That is long enough. A real examiner would move on now.' : ''; }
}, 250); }
let clipNow = {};
function roomView() {
  const t = T, it = t.items[t.i]; if (t.phase === 'check') return checkView(); if (t.phase === 'mark') return markView();
  const long = it.kind === 'long', text = me().showQ || long, pct = t.i / t.items.length * 100; let b = '';
  const typed = `<label for="tt" style="display:block;text-align:left">Type what you would say</label><textarea id="tt">${esc(t.typing || '')}</textarea><div class="row" style="justify-content:center;margin-top:12px"><button class="btn go big" data-a="ttdone">Next</button>${Mic.ok ? '<button class="link" data-a="mode">Speak instead</button>' : ''}</div>`;
  const speak = `<button class="mic" data-a="tstart" aria-label="Start answering">${micIcon}</button><p style="margin:12px auto 0">${long ? 'Tap to start your talk' : 'Tap, or press Space, to answer'}</p><p>${t.i || long ? '' : 'Tap again when you finish. '}<button class="link" data-a="mode">Type instead</button></p>`;
  if (t.phase === 'ask') b = `<p class="say">${text && !long ? esc(it.q) : long ? 'Here is your topic. Listen to the instructions.' : 'Listen to the question.'}</p>${long ? '<button class="btn go big" data-a="toprep">Show my cue card</button>' : (t.typed ? typed : speak) + `<div class="row" style="justify-content:center"><button class="btn" data-a="repeat">Repeat the question</button></div>`}`;
  if (t.phase === 'prep') b = `<p class="clock" id="clock" style="margin-top:14px">1:00</p><p id="preph">Prepare your talk. Write a few key words, not sentences.</p><div class="prep">${cueCard(it.q, it.points)}<div><label for="notes">Your notes</label><textarea id="notes" style="min-height:170px">${esc(t.notes)}</textarea></div></div>${t.typed ? typed : speak}`;
  if (t.phase === 'answer') b = `${long ? `<div class="prep">${cueCard(it.q, it.points)}<div><b>Your notes</b><p style="white-space:pre-line">${esc(t.notes || 'No notes')}</p></div></div>` : `<p class="say">${text ? esc(it.q) : 'Listening to your answer.'}</p>`}<button class="mic on" data-a="tstop" aria-label="Finish answer">${stopIcon}</button><p class="clock" id="clock" style="margin:18px 0 6px">0:00</p><p id="hint" style="min-height:1.6em;margin:0 auto"></p><p id="miclost" hidden>The microphone stopped. <button class="link" data-a="micresume">Continue speaking</button></p><div class="live" id="live">Listening</div>`;
  if (t.phase === 'save') b = '<p class="say">Thank you.</p>';
  return `<section class="band field room"><div class="stage"><div class="row sp"><span>Part ${it.part}${it.part === 1 ? ': ' + esc(it.topic) : ''}</span><button class="link" data-a="quit">Leave test</button></div><div class="prog" role="progressbar" aria-label="Test progress" aria-valuenow="${t.i}" aria-valuemin="0" aria-valuemax="${t.items.length}"><i style="width:${pct}%"></i></div>${long && t.phase !== 'ask' ? '' : examiner('sit')}${b}</div></section>`;
}
function startAnswer() {
  const it = T.items[T.i], notes = $('#notes'); if (notes) T.notes = notes.value; Tts.stop();
  Mic.begin({ record: me().record, onText: showLive, onLive, onNoRec: () => toast('Recording is not available here, but your words are still captured.'), onFail: c => micFail(c, () => { Mic.cur = null; T.phase = it.kind === 'long' ? 'prep' : 'ask'; if (it.kind === 'long') T.until = Date.now(); if (c !== 'dismissed') T.typed = true; draw(); }) });
  T.phase = 'answer'; draw(); tick();
}
let busy = false;
async function finish() { if (busy) return; busy = true; const t = T; t.phase = 'save'; draw(); const r = await Mic.finish(); busy = false; if (T !== t) return; push(r); }
function push(r) {
  const it = T.items[T.i]; if (!r || !words(r.text).length) { toast('No words were heard. Please answer again.'); T.phase = it.kind === 'long' ? 'prep' : 'ask'; if (it.kind === 'long') T.until = Date.now(); draw(); if (it.kind === 'long') tick(); return; }
  if (r.url) (clips[T.id] = clips[T.id] || [])[T.i] = r.url;
  const src = topic(it.tid), qi = src && it.part === 1 ? src.q.find(q => q[0] === it.q) : null, sample = it.part === 1 ? qi && qi[1] : it.kind === 'long' && src ? src.sample : '';
  T.answers.push({ part: it.part, kind: it.kind, tid: it.tid, topic: it.topic, q: it.q, text: r.text, mode: r.mode, ms: r.ms || 0, pauses: r.pauses || 0, overlap: +overlap(r.text, sample || '').toFixed(2) });
  T.typing = ''; T.i++; T.phase = T.i < T.items.length ? 'ask' : 'check'; keep(); draw(); if (T.phase === 'ask') ask(); else Tts.speak('Thank you. That is the end of the speaking test.', me());
}
function checkView() {
  return `<section class="band"><h1>Check what the app heard</h1><p>Speech recognition makes mistakes, and they are not your mistakes. Correct any word it heard wrongly. Leave your own grammar as you said it, or your band will not be true.</p>${T.msg ? `<p class="sample">${esc(T.msg)}</p>` : ''}
  ${T.answers.map((a, i) => `<div class="qa"><label for="ans${i}">${esc(a.q)}</label><textarea id="ans${i}" data-ans="${i}" style="margin-top:8px;min-height:${a.kind === 'long' ? 220 : 96}px">${esc(a.text)}</textarea></div>`).join('')}
  <div class="row"><button class="btn go big" data-a="mark">Mark my test</button><button class="btn big" data-a="quit">Mark it later</button></div></section>`;
}
function markView() { const l = ['Measuring pace, pauses and variety', 'First examiner is writing your report', 'Second examiner is marking without seeing the first score', 'Settling any difference']; return `<section class="band field room"><div class="stage">${examiner('sit')}<h1 style="margin-top:24px">Marking your test</h1><ul class="steps" style="max-width:430px;margin:0 auto">${l.map((x, i) => `<li class="${i < T.step ? 'ok' : i === T.step ? 'on' : ''}">${x}</li>`).join('')}</ul><p class="mute" style="margin:18px auto">This usually takes a minute or two. Keep this page open.</p></div></section>`; }
async function mark() {
  const t = T; Tts.stop(); t.phase = 'mark'; t.step = 0; t.msg = ''; draw();
  const s = { id: t.id, at: t.at, parts: [...new Set(t.answers.map(a => a.part))], answers: t.answers, again: t.again };
  try {
    const r = await markTest(s, me(), p => Ask.json(p), n => { t.step = Math.max(t.step, n); if (T === t && view === 'test') draw(); });
    if (r.short) { t.phase = 'check'; t.msg = `There are only ${s.metrics.words} words here. The examiner needs at least ${MIN_WORDS} to give an honest band. Start a new test and give longer answers.`; if (view === 'test') draw(); return; }
    const doc = { ...s, ...r, target: me().target };
    DB.tests.push(doc);
    try { await Store.put('tests', doc, DB.tests); } catch { DB.tests.pop(); t.phase = 'check'; t.msg = 'Your test was marked but the report could not be saved. Please try again.'; if (view === 'test') draw(); return; }
    addCards(r.corrections.map(asCard)); log('t', s.answers.reduce((n, a) => n + a.ms, 0) / 1000);
    T = null; LS.set('draft', null); if (view === 'test') location.hash = '#report-' + doc.id; else { toast('Your test report is ready in History.'); nav(); }
  } catch (e) { console.error(e); t.phase = 'check'; t.msg = Ask.why(e); keep(); if (view === 'test') draw(); }
}

/* ---------- report and history ---------- */
function reportView(id) {
  const t = DB.tests.find(x => x.id === id); if (!t) return missing();
  const ts = tests(), prev = ts.filter(x => x.at < t.at && x.parts.join() === t.parts.join()).pop(), d = prev ? t.overall - prev.overall : 0, m = t.metrics, url = clips[id] || [];
  const thin = m.words < 200 || !t.parts.includes(2), pace = m.wpm == null ? null : m.wpm < 90 ? 'Slow: try linking words into groups' : m.wpm <= 175 ? 'Comfortable to follow' : 'Fast: slow down on key words';
  const facts = [[m.words, 'words spoken', m.p1avg ? `${m.p1avg} per Part 1 answer. Aim for 25 to 50` : ''], m.wpm != null && [m.wpm, 'words a minute', pace], m.pauses != null && [m.pauses, 'long pauses', 'Over two seconds without a new word'], m.p2sec != null && [mmss(m.p2sec), 'Part 2 talk', m.p2sec < 60 ? 'Aim for over one minute' : 'Good length'], m.variety != null && [m.variety + '%', 'different words', 'In each 50-word stretch'], [m.links.length, 'linking words used', m.links.slice(0, 6).join(', ')], [m.fillers, 'fillers heard', 'The app may miss “um” and “er”']].filter(Boolean);
  return `<section class="band field"><p><a href="#history" style="color:#fff">All tests</a></p><div class="two" style="align-items:end"><div><p class="score" aria-label="Overall band ${one(t.overall)}">${one(t.overall)}</p><h1 style="margin-top:18px">${t.overall >= t.target ? 'You reached your target band' : `${one(t.target - t.overall)} below your target of ${one(t.target)}`}</h1><p class="mute">${nice(t.at, { weekday: 'long', day: 'numeric', month: 'long' })}, ${partsName(t.parts)}. ${prev ? d ? `${d > 0 ? 'Up' : 'Down'} ${one(Math.abs(d))} from your last test like this.` : 'The same as your last test like this.' : ''}</p></div><div>${t.strengths.length ? `<h3>What went well</h3>${t.strengths.map(x => `<p>${esc(x)}</p>`).join('')}` : ''}</div></div>
  <div class="crit">${Object.keys(CRIT).map(k => `<div><b>${t.bands[k]}</b>${CRIT[k]}</div>`).join('')}</div>
  <p class="mute small" style="margin:22px auto 0">Practice estimate from three of the four IELTS criteria. Pronunciation is not scored, because the app reads your words and cannot judge your sound. ${thin ? 'This was a short test, so treat the band as a rough guide.' : ''}</p></section>
  <section class="band"><h2>Why you got each band</h2>${Object.keys(CRIT).map(k => { const c = t.criteria[k], mk = t.marks[k]; return `<div class="why"><div><div class="b">${t.bands[k]}</div>${CRIT[k]}<br><span class="small mute">${mk.length === 3 ? `Examiners gave ${mk.join(', ')}. The middle mark counts.` : `Both examiners gave ${mk[0]}.`}</span></div><div><p>${esc(c.why)}</p>${c.evidence.length ? `<p>${c.evidence.map(e => `<q>${esc(e)}</q>`).join(' &nbsp; ')}</p>` : ''}<p style="margin:0"><b>To go higher:</b> ${esc(c.next)}</p></div></div>`; }).join('')}</section>
  <section class="band wash"><h2>Your speaking in numbers</h2><div class="figs">${facts.map(([a, b, c]) => `<div class="fig"><b>${esc(a)}</b>${b}<br><span class="small">${esc(c)}</span></div>`).join('')}</div></section>
  <section class="band"><div class="two"><div><h2>Corrections</h2>${t.corrections.length ? fixes(t.corrections) + '<p class="small mute">These are now in your review cards.</p>' : '<p>No clear mistakes were found in this test.</p>'}</div><div><h2>Better words</h2>${t.upgrades.length ? `<ul class="fix">${t.upgrades.map(u => `<li>${esc(u.said)}<br><ins>${esc(u.better)}</ins><br><span class="tag">${esc(u.why)}</span></li>`).join('')}</ul>` : '<p>No changes suggested.</p>'}</div></div></section>
  <section class="band wash"><h2>What to do this week</h2><ol style="list-style:decimal;padding-left:1.3em">${t.steps.map(x => `<li style="padding:6px 0">${esc(x)}</li>`).join('')}</ol></section>
  <section class="band"><h2>Answer by answer</h2>${t.answers.map((a, i) => { const f = (t.feedback || []).find(x => x.n === i + 1); return `<details ${i === 0 ? 'open' : ''}><summary>${esc(a.q)}</summary><div>${a.overlap > .3 ? `<p class="sample">About ${Math.round(a.overlap * 100)}% of this answer matches the sample. Memorised text earns no credit.</p>` : ''}<p><b>You said:</b> ${esc(a.text)}</p>${url[i] ? `<audio controls src="${url[i]}" style="width:100%;max-width:480px"></audio>` : ''}${f ? `<p><b>Examiner:</b> ${esc(f.note)}</p><div class="sample"><b>Your ideas, one band higher</b><p>${esc(f.improved)}</p><p style="margin-top:12px">${listen(f.improved)}</p></div>` : ''}</div></details>`; }).join('')}
  <div class="row" style="margin-top:24px"><button class="btn go big" data-a="again" data-id="${esc(id)}">Take this test again</button><a class="btn big" href="#test">New test</a><button class="link" data-a="deltest" data-id="${esc(id)}">Delete this report</button></div></section>`;
}
function historyView() {
  const ts = tests().reverse(); if (!ts.length) return `<section class="band"><h1>History</h1><div class="empty"><p>Every test you finish is kept here with its full report.</p><a class="btn go" href="#test">Take your first test</a></div></section>`;
  const best = Math.max(...ts.map(t => t.overall));
  return `<section class="band"><h1>History</h1><p class="mute">${many(ts.length, 'test')}. Your best band is ${one(best)}.</p><table><thead><tr><th>Date</th><th>Overall</th><th class="hide">Fluency</th><th class="hide">Vocabulary</th><th class="hide">Grammar</th><th>Topics</th><th></th></tr></thead><tbody>${ts.map(t => `<tr><td>${nice(t.at)}</td><td><b style="font-size:19px">${one(t.overall)}</b></td><td class="hide">${t.bands.fluency}</td><td class="hide">${t.bands.lexis}</td><td class="hide">${t.bands.grammar}</td><td>${partsName(t.parts)}: ${esc([...new Set(t.answers.map(a => a.topic))].join(', '))}</td><td><a href="#report-${esc(t.id)}">Report</a></td></tr>`).join('')}</tbody></table></section>`;
}

/* ---------- review and clarity ---------- */
const tabsRev = () => `<div class="tabs" style="margin-bottom:26px"><a class="btn" href="#review" ${view === 'review' ? 'aria-current="page" style="background:var(--ink);color:var(--bg)"' : ''}>Review cards</a><a class="btn" href="#clarity" ${view === 'clarity' ? 'aria-current="page" style="background:var(--ink);color:var(--bg)"' : ''}>Clarity check</a></div>`;
function reviewView() {
  const d = due(), c = d[0], next = DB.cards.map(x => x.due).sort()[0];
  return `<section class="band wash" style="min-height:70vh"><h1>Review</h1>${tabsRev()}${c ? `<p>${many(d.length, 'card')} to review today</p><div class="flash">${c.kind === 'fix' ? `<span class="mute small">Say this correctly</span><b>${esc(c.front)}</b>` : `<span class="mute small">Which phrase means this?</span><b>${esc(c.front)}</b>`}${cardShown ? `<div style="border-top:1px solid var(--line);padding-top:14px"><b style="color:var(--good)">${esc(c.back)}</b>${c.why ? `<br><span class="small mute">${esc(c.why)}</span>` : ''}</div>` : ''}</div><div class="row" style="margin-top:18px">${cardShown ? `<button class="btn go big" data-a="got">I knew it</button><button class="btn big" data-a="miss">Not yet</button>${listen(c.back)}` : '<button class="btn go big" data-a="flip">Show answer</button>'}<button class="link" data-a="delcard">Delete card</button></div>`
    : DB.cards.length ? `<div class="empty"><h2>Nothing left for today</h2><p>You have ${many(DB.cards.length, 'card')}. The next one comes back on ${nice(fromDay(next))}.</p><a class="btn" href="#clarity">Try a clarity check</a></div>` : `<div class="empty"><h2>No cards yet</h2><p>Your own mistakes become cards after each test. You can also save phrases from any topic. Cards return after 1, 3, 7, 14 and 30 days, so you remember them.</p><a class="btn go" href="#learn">Find phrases to save</a></div>`}</section>`;
}
function clarityView() {
  const i = clar ? clar.i : new Date().getDate() % BANK.clear.length; if (!clar) clar = { i };
  const [n, s] = BANK.clear[i], r = clar.res;
  return `<section class="band wash" style="min-height:70vh"><h1>Review</h1>${tabsRev()}<h2>${esc(n)}</h2><p class="mute">Read the sentence aloud. The app shows which words it understood. It can guess from context, so treat this as a hint about clear speech and not a pronunciation band.</p>
  <div class="flash"><p class="cw" style="font-size:25px;line-height:1.7;margin:0">${r ? s.split(' ').map((w, k) => `<span class="${r.hit[k] ? '' : 'miss'}">${esc(w)}</span>`).join(' ') : esc(s)}</p>${r ? `<p style="margin:0">${r.pct}% understood${r.pct < 100 ? '. Practise the underlined words slowly, then try again.' : '. Every word was clear.'}</p><p class="small mute" style="margin:0">Heard: ${esc(r.heard)}</p>` : ''}</div>
  <div class="row" style="margin-top:18px">${Mic.ok ? clar.on ? `<button class="btn go big" data-a="cstop">Finish</button><span id="live">Listening</span>` : `<button class="btn go big" data-a="cstart">${r ? 'Read it again' : 'Start reading'}</button>` : '<p style="margin:0">This check needs your voice. ' + VOICE + '</p>'}${clar.on ? '' : listen(s) + '<button class="btn" data-a="cnext">Next sentence</button>'}</div></section>`;
}

/* ---------- goals ---------- */
function goalsView() {
  const p = me(), sel = (k, o) => `<select id="g-${k}" data-set="${k}">${o.map(([v, l]) => `<option value="${esc(v)}" ${String(p[k]) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<section class="band"><h1>Goals and voice</h1><p class="mute">Changes save as you make them. Only you can see them.</p><div class="form">
  <label>Target band${sel('target', [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5].map(x => [x, one(x)]))}</label><label>Exam date, if you have one<input type="date" id="g-exam" data-set="exam" value="${esc(p.exam)}"></label>
  <label>Where are you now?${sel('level', [['start', 'Just starting'], ['mid', 'Practising regularly']])}</label>
  <label>Explain corrections in${sel('lang', ['English', 'Hindi', 'Gujarati', 'Punjabi', 'Tamil', 'Telugu', 'Marathi', 'Bengali', 'Urdu', 'Nepali', 'Arabic', 'Spanish', 'Vietnamese', 'Chinese'].map(x => [x, x === 'English' ? 'English only' : 'English and ' + x]))}</label>
  <label for="g-about">About you<span class="small mute" style="font-weight:400">Used to write sample answers that fit your life: city, studies or job, family, hobbies.</span><textarea id="g-about" data-set="about" maxlength="1200">${esc(p.about)}</textarea></label>
  ${Tts.ok ? `<label>Examiner’s voice${sel('voice', [['rounded', 'Rounded'], ['buttery', 'Buttery'], ['airy', 'Airy'], ['glassy', 'Glassy']])}</label><label>Speaking speed${sel('rate', [[0.8, 'Slow'], [0.9, 'A little slow'], [1, 'Normal, like the real test'], [1.15, 'Fast']])}</label><div><button class="btn" data-a="listen" data-t="Good morning. Let’s talk about your hometown. What do you like about it?">Hear the examiner</button></div>` : ''}${WEB ? `<label for="g-code">AI access code<span class="small mute" style="font-weight:400">Turns on marking, feedback and conversation. Ask the person who shared this site with you.</span><input type="text" id="g-code" autocomplete="off" value="${esc(accessCode.get())}"></label>` : ''}</div></section>
  <section class="band wash"><h2>How your band is worked out</h2><p>The app measures your pace, pauses and word variety. An AI examiner then marks fluency, vocabulary and grammar against band descriptions and must quote your own words. Any quote you did not say is thrown away. A second AI examiner marks without seeing the first score. If they differ, a third decides and the middle mark counts.</p><p>The overall band is the average of the three, rounded to the nearest half band as in IELTS. It is a practice estimate, not an official result, and it leaves out pronunciation.</p></section>`;
}
function openImport() {
  dlg.innerHTML = `<div class="row sp"><h2 id="dlgt" style="margin:0">Add from my own book</h2><button class="btn" data-a="pclose">Close</button></div><p style="margin-top:12px">Paste or type topics from a book you own, such as Makkar. They are saved only for you and become part of the examiner’s questions.</p>
  <div class="form"><label>What are you adding?<select id="ipart"><option value="1">Part 1 topic with questions</option><option value="2">Part 2 cue card</option></select></label><label for="itext">Your text<span class="small mute" style="font-weight:400" id="ihow"></span><textarea id="itext" style="min-height:220px">${esc(LS.get('import', ''))}</textarea></label><p id="iprev" class="small" style="margin:0"></p><button class="btn go" data-a="isave">Add to my topics</button></div>`;
  dlg.showModal(); preview();
}
function preview() { const part = +$('#ipart').value, r = $('#itext').value.trim() ? parseImport($('#itext').value, part) : [];
  $('#ihow').textContent = part === 1 ? 'First line: the topic name. Then each question on its own line, ending in a question mark. Put an answer under its question if you have one. Separate topics with a line of ---.' : 'First line: the “Describe…” sentence. Then each point on its own line, an empty line, and a sample answer if you have one. Add a line “Part 3” before any Part 3 questions. Separate cards with a line of ---.';
  $('#iprev').textContent = $('#itext').value.trim() ? r.length ? 'Found: ' + r.map(t => `${t.name} (${part === 1 ? many(t.q.length, 'question') : many(t.points.length, 'point')})`).join(', ') : 'Nothing found yet. Check the layout above.' : ''; return r; }

/* ---------- routing and events ---------- */
const NAV = [['home', 'Home'], ['learn', 'Learn'], ['test', 'Test'], ['talk', 'Communication'], ['history', 'History'], ['review', 'Review'], ['goals', 'Goals']];
function nav() { const v = { topic: 'learn', report: 'history', clarity: 'review' }[view] || view, n = due().length; $('#nav').innerHTML = NAV.map(([k, l]) => `<a href="#${k}" ${v === k ? 'aria-current="page"' : ''}>${l}${k === 'review' && n ? `<i aria-label="${n} due">${n}</i>` : ''}</a>`).join(''); const e = $('#nav'), c = $('[aria-current]', e); if (c) e.scrollLeft = c.offsetLeft - e.offsetLeft - (e.clientWidth - c.offsetWidth) / 2; }
function draw() {
  const h = location.hash.slice(1) || 'home', [v, ...r] = h.split('-'), arg = r.join('-');
  view = ['learn', 'topic', 'test', 'history', 'report', 'review', 'clarity', 'goals', 'talk'].includes(v) ? v : 'home'; nav();
  main.innerHTML = { home: homeView, learn: learnView, topic: () => topicView(arg), test: () => T ? roomView() : setupView(), history: historyView, report: () => reportView(arg), review: reviewView, clarity: clarityView, goals: goalsView, talk: () => talkView(arg) }[view]();
  trendRO.disconnect(); if ($('#trend')) trendRO.observe($('#trend'));
}
function route() {
  if (!DB) return; Tts.stop(); chatLeave(); $('#tip').hidden = true;
  if (Mic.cur && !busy) { Mic.drop(); if (T && T.phase === 'answer') { T.phase = 'ask'; } if (clar) clar.on = false; }
  if (dlg.open) dlg.close();
  if (T && (T.phase === 'prep' || T.phase === 'answer' || T.phase === 'save') && !busy) T.phase = 'ask';
  cardShown = false; draw(); scrollTo(0, view === 'talk' && C && C.m.length ? document.documentElement.scrollHeight : 0); main.focus({ preventScroll: true });
}
addEventListener('hashchange', route);
function setPool(ids, on) { const s = new Set(me().pool); ids.forEach(i => on ? s.add(i) : s.delete(i)); me().pool = [...s]; saveMe(); }
function confirmBox(q, yes, act) { dlg.innerHTML = `<h3 id="dlgt">${esc(q)}</h3><div class="row"><button class="btn go" data-a="yes">${esc(yes)}</button><button class="btn" data-a="pclose">Cancel</button></div>`; P = null; dlg._yes = act; dlg.showModal(); }

const act = {
  lib: b => { libPart = +b.dataset.p; draw(); }, all: () => { setPool(shown(), true); $('#lib').innerHTML = libList(); }, none: () => { setPool(shown(), false); $('#lib').innerHTML = libList(); },
  import: openImport, isave: () => { const r = preview(); if (!r.length) return toast('Nothing to add yet.'); r.forEach(t => { DB.topics.push(t); Store.put('topics', t, DB.topics)?.catch?.(() => {}); }); setPool(r.map(t => t.id), true); LS.set('import', null); libPart = r[0].part; dlg.close(); draw(); toast(`${many(r.length, 'topic')} added to your test set.`); },
  show: b => { const s = b.closest('.qa').querySelector('.sample'); s.hidden = !s.hidden; b.setAttribute('aria-expanded', !s.hidden); b.textContent = s.hidden ? 'Show sample answer' : 'Hide sample answer'; },
  listen: b => { if (b.dataset.on) { Tts.stop(); return; } const was = b.textContent; Tts.stop(); b.dataset.on = 1; b.textContent = 'Stop'; Promise.resolve(Tts.speak(b.dataset.t, me())).finally(() => { delete b.dataset.on; b.textContent = was; }); },
  practise: b => openPractice(b.dataset.id, +b.dataset.part, +b.dataset.i),
  mine: async b => { const box = b.closest('.qa').querySelector('.mine'), q = b.closest('.qa').querySelector('h3').textContent; if (!me().about.trim()) toast('Tip: add a few facts about yourself in Goals for a closer fit.'); b.disabled = true; box.innerHTML = '<ul class="steps"><li class="on">Writing an answer for you</li></ul>';
    try { const text = (await Ask.text(minePrompt(q, +b.dataset.part, me()))).trim(), m = { id: b.dataset.k, text }; DB.mine = DB.mine.filter(x => x.id !== m.id).concat(m); box.innerHTML = mineBox(m); b.textContent = 'Write mine again'; Store.put('mine', m, DB.mine)?.catch?.(() => {}); } catch (e) { box.innerHTML = `<p>${esc(Ask.why(e).replace('Marking did not finish. Your answers are kept, so you can try again.', 'That did not work. Please try again.'))}</p>`; } b.disabled = false; },
  keep: b => { addCards([{ kind: 'phrase', front: b.dataset.m, back: b.dataset.x, why: '' }]); b.disabled = true; b.textContent = 'Saved'; nav(); },
  deltopic: b => confirmBox('Delete this topic?', 'Delete topic', () => { const id = b.dataset.id; DB.topics = DB.topics.filter(t => t.id !== id); setPool([id], false); Store.del('topics', id, DB.topics)?.catch?.(() => {}); location.hash = '#learn'; }),
  deltest: b => confirmBox('Delete this report? Its band also leaves your chart.', 'Delete report', () => { const id = b.dataset.id; DB.tests = DB.tests.filter(t => t.id !== id); Store.del('tests', id, DB.tests)?.catch?.(() => {}); location.hash = '#history'; }),
  yes: () => { const f = dlg._yes; dlg._yes = null; dlg.close(); f && f(); },
  pclose: () => dlg.close(), ptype: () => { const e = $('#ptext'); if (e) P.text = e.value; P.typed = !P.typed; drawP(); }, pagain: () => { Tts.stop(); P.step = 'ready'; P.text = ''; drawP(); }, pcoach: coach,
  pstart: () => { const p = P; Tts.stop(); Mic.begin({ record: me().record, onText: showLive, onLive, onFail: c => micFail(c, () => { Mic.cur = null; if (P !== p) return; p.step = 'ready'; if (c !== 'dismissed') p.typed = true; drawP(); }) }); p.step = 'rec'; drawP(); tick(); },
  pstop: async () => { const p = P, r = await Mic.finish(); if (P !== p || !r) return; if (!words(r.text).length) { p.step = 'ready'; drawP(); return toast('No words were heard. Please try again.'); } Object.assign(p, { step: 'heard', text: r.text, url: r.url, ms: r.ms, m: measure([{ part: p.part, kind: 'q', ...r }]) }); drawP(); },
  micresume: () => Mic.resume(),
  poolall: b => { setPool((b.dataset.p === '1' ? P1() : P2()).map(t => t.id), true); redraw(); }, poolnone: b => { setPool((b.dataset.p === '1' ? P1() : P2()).map(t => t.id), false); redraw(); },
  poolnew: b => { const a = b.dataset.p === '1' ? P1() : P2(), n = a.filter(t => !used(t.id)).map(t => t.id); if (!n.length) return toast('You have been tested on every topic here.'); setPool(a.map(t => t.id), false); setPool(n, true); redraw(); },
  begin: () => { const it = build(); if (it.length) begin(it); }, again: b => { const t = DB.tests.find(x => x.id === b.dataset.id); if (T) return toast('Finish or leave the test you have open first.'); const seen = new Set(); begin(t.answers.map(a => { const s = topic(a.tid), k = a.part + a.kind + a.tid, first = !seen.has(k); seen.add(k); return { part: a.part, kind: a.kind, tid: a.tid, topic: a.topic, q: a.q, points: a.kind === 'long' ? (s ? s.points : []) : undefined, pre: a.kind === 'long' ? 'Here is your topic. You have one minute to prepare.' : first && a.part === 1 ? 'Let’s talk about ' + lower(a.topic) + '.' : '' }; }), t.id); },
  toprep: () => { Tts.stop(); startPrep(); }, repeat: ask, tstart: startAnswer, tstop: finish, mode: () => { const n = $('#notes'), e = $('#tt'); if (n) T.notes = n.value; if (e) T.typing = e.value; T.typed = !T.typed; draw(); },
  ttdone: () => { const v = $('#tt').value.trim(); Tts.stop(); push({ text: v, mode: 'typed' }); }, mark,
  quit: () => { if (T.phase === 'check') { location.hash = '#home'; return; } confirmBox('Leave this test? Your answers so far are kept on this device.', 'Leave, continue later', () => { keep(); location.hash = '#home'; }); dlg.querySelector('.row').insertAdjacentHTML('beforeend', '<button class="btn" data-a="scrap">Delete this test</button>'); },
  scrap: () => { Mic.drop(); T = null; LS.set('draft', null); dlg.close(); location.hash = '#test'; route(); },
  flip: () => { cardShown = true; draw(); }, got: () => rate(true), miss: () => rate(false),
  delcard: () => { const c = due()[0]; DB.cards = DB.cards.filter(x => x !== c); Store.del('cards', c.id, DB.cards)?.catch?.(() => {}); cardShown = false; draw(); },
  cstart: () => { Tts.stop(); Mic.begin({ onText: showLive, onLive: on => { if (!on && clar.on) act.cstop(); }, onFail: c => micFail(c, () => { Mic.cur = null; clar.on = false; if (view === 'clarity') draw(); }) }); clar.on = true; clar.res = null; draw(); },
  cstop: async () => { if (!clar.on) return; clar.on = false; const s = BANK.clear[clar.i][1], r = await Mic.finish(); if (r && words(r.text).length) { clar.res = { ...clarity(s, r.text), heard: r.text }; log('c', r.ms / 1000); } else toast('No words were heard. Please try again.'); if (view === 'clarity') draw(); },
  cnext: () => { clar = { i: (clar.i + 1) % BANK.clear.length }; draw(); }, reload: () => location.reload(), ...TALK
};
const shown = () => [...document.querySelectorAll('#lib [data-pool]')].map(e => e.dataset.pool);
const redraw = () => { const y = scrollY, id = document.activeElement; const sel = id && ['pool', 'partsel', 'len', 'opt'].map(k => id.dataset && id.dataset[k] ? `[data-${k}="${CSS.escape(id.dataset[k])}"]` : '').find(Boolean); draw(); scrollTo(0, y); if (sel) $(sel, main)?.focus({ preventScroll: true }); };
function rate(ok) { const c = due()[0]; if (!c) return; if (ok) { c.due = day(plus([1, 3, 7, 14, 30][Math.min(c.box, 4)])); c.box++; } else { c.box = 0; c.made = Date.now(); } Store.put('cards', c, DB.cards)?.catch?.(() => {}); log('r'); cardShown = false; draw(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && act[b.dataset.a]) act[b.dataset.a](b); });
document.addEventListener('change', e => {
  const d = e.target.dataset, p = me();
  if (d.pool) { setPool([d.pool], e.target.checked); if (view === 'test') redraw(); }
  if (d.partsel) { const n = +d.partsel; p.parts = e.target.checked ? [...new Set([...p.parts, n])].sort() : p.parts.filter(x => x !== n); saveMe(); redraw(); }
  if (d.len) { p.len = +d.len; saveMe(); redraw(); } if (d.opt) { p[d.opt] = e.target.checked; saveMe(); }
  if (d.set) { p[d.set] = ['target', 'rate'].includes(d.set) ? +e.target.value : e.target.value; p.setUp = true; saveMe(); toast('Saved'); }
  if (e.target.id === 'ipart') preview();
  if (e.target.id === 'g-code') { accessCode.set(e.target.value); toast('Saved'); }
});
document.addEventListener('input', e => {
  const t = e.target; if (t.id === 'find') { libFind = t.value; $('#lib').innerHTML = libList(); }
  if (t.id === 'itext') { LS.set('import', t.value); preview(); }
  if (T && t.id === 'notes') { T.notes = t.value; keep(); } if (T && t.id === 'tt') { T.typing = t.value; keep(); } if (T && t.dataset.ans) { T.answers[t.dataset.ans].text = t.value; keep(); }
});
document.addEventListener('keydown', e => { if (e.code !== 'Space' || e.repeat || view !== 'test' || !T || dlg.open || e.target.closest('button,a,input,textarea,select,summary')) return; if (T.phase === 'answer') { e.preventDefault(); finish(); } else if (!T.typed && (T.phase === 'prep' || T.phase === 'ask' && T.items[T.i].kind !== 'long')) { e.preventDefault(); startAnswer(); } });
dlg.addEventListener('close', () => { Tts.stop(); if (P) { if (Mic.cur && !T) Mic.drop(); else if (Mic.cur && P.step === 'rec') Mic.drop(); P = null; if (view === 'topic') { const y = scrollY; draw(); scrollTo(0, y); } } });
const tip = $('#tip'); document.addEventListener('pointermove', e => { const t = e.target.closest && e.target.closest('[data-tip]'); tip.hidden = !t; if (t) { tip.textContent = t.dataset.tip; tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = e.clientY - 40 + 'px'; } });
addEventListener('claude:export', e => { if (DB && view === 'history') e.detail.setRows('table', tests().map(t => ({ Date: nice(t.at), Overall: one(t.overall), Fluency: t.bands.fluency, Vocabulary: t.bands.lexis, Grammar: t.bands.grammar, Parts: partsName(t.parts) }))); });
Tts.on = on => document.querySelectorAll('.sit').forEach(s => s.classList.toggle('talk', on));

(async () => {
  Ask.init(); Tts.init(); Mic.init(() => { if (DB && T && Mic.ok && !T.answers.length) T.typed = false; if (DB && (view === 'test' && !(T && T.phase !== 'ask') || view === 'clarity' || view === 'goals' || view === 'talk' && chat.phase === 'idle')) redraw(); });
  try { DB = await Store.open(); } catch (e) { console.error(e); main.innerHTML = '<section class="band"><h1>Your practice did not load</h1><p>Nothing has been lost or changed. Check your connection and try again.</p><button class="btn go" data-a="reload">Try again</button></section>'; return; }
  DB.profile = { ...START, ...(DB.profile || {}) };
  if (Store.mode === 'local') notice('Practice is being saved in this browser only.');
  if (T && T.phase === 'mark') T.phase = 'check';
  route();
})();
