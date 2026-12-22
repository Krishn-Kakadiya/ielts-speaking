// Saving, asking Claude, the examiner's voice and the learner's microphone.
const use = name => { try { return window.claude && window.claude.use ? window.claude.use(name).catch(() => null) : Promise.resolve(null); } catch { return Promise.resolve(null); } };
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem('str-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v == null ? localStorage.removeItem('str-' + k) : localStorage.setItem('str-' + k, JSON.stringify(v)); return true; } catch { return false; } } };

// Everything lives in the viewer's own private space: data/users/<id>/...
// One document per test, card, imported topic and conversation; one profile document.
const Store = {
  mode: 'loading', db: null, root: '', pre: 'db-', kept: false, q: Promise.resolve(),
  async open() {
    const empty = { profile: null, tests: [], cards: [], topics: [], mine: [], chats: [] };
    const local = () => { this.mode = 'local'; const o = {}; for (const k in empty) o[k] = LS.get(this.pre + k, empty[k]); return o; };
    if (!window.claude) return local();
    const [db, user] = await within(Promise.all([use('db'), use('user')]), 15000).catch(() => { throw new Error('slow'); });
    if (!db || !user) return local();
    const id = await user.id(); if (!id) return local();
    const root = 'data/users/' + id, out = {}, guest = 'guest-' + id + '-';
    const snap = await within(db.doc(root + '/profile').get(), 12000);
    if (!snap.exists && snap.metadata && snap.metadata.fromCache) throw new Error('stale');
    out.profile = snap.exists ? structuredClone(snap.data()) : null;
    await Promise.all(['tests', 'cards', 'topics', 'mine', 'chats'].map(async k => {
      const r = await within(db.collection(root + '/lists/' + k).get(), 12000);
      out[k] = r.docs.map(d => ({ ...structuredClone(d.data()), id: d.id }));
    }));
    // kept: this person has saved to the database before, so a refused write is a real error.
    this.kept = !!out.profile || ['tests', 'cards', 'topics', 'mine', 'chats'].some(k => out[k].length);
    this.pre = guest;
    if (!this.kept && LS.get(guest + 'on', false)) return local();
    this.db = db; this.root = root; this.mode = 'db';
    return out;
  },
  local(k, v) { return LS.set(this.pre + k, v); },
  // People invited from outside the owner's account may open the page but not write to its database.
  // Their first refused write moves them to this browser's own storage.
  _run(job, k, v) {
    const p = this.q.then(job).then(() => { this.kept = true; }, e => {
      if (this.kept || !e || e.code !== 'invalid_argument') throw e;
      if (this.mode !== 'local') { this.mode = 'local'; LS.set(this.pre + 'on', true); notice('Practice is being saved in this browser only.'); }
      this.local(k, v);
    });
    this.q = p.catch(() => {});
    return p.catch(e => { console.error('save failed', e && e.code || e); notice('Your last change was not saved. Check your connection, then try again.'); throw e; });
  },
  profile(p) { const c = structuredClone(p); if (this.mode === 'local') return this.local('profile', c); return this._run(() => this.db.doc(this.root + '/profile').set(c), 'profile', c).catch(() => {}); },
  put(list, item, all) { if (this.mode === 'local') return this.local(list, all); const { id, ...d } = JSON.parse(JSON.stringify(item)); return this._run(() => this.db.doc(`${this.root}/lists/${list}/${id}`).set(d), list, all); },
  del(list, id, all) { if (this.mode === 'local') return this.local(list, all); return this._run(() => this.db.doc(`${this.root}/lists/${list}/${id}`).delete(), list, all); }
};

const Ask = {
  s: null, p: null,
  init() { this.p = use('sample').then(s => this.s = s); },
  async json(prompt) { await this.p; if (!this.s) throw { code: 'none' }; return this.s.json(prompt, { cache: false, modelTier: 'default' }); },
  async text(prompt) { await this.p; if (!this.s) throw { code: 'none' }; const r = await this.s(prompt, { cache: false, modelTier: 'default' }); if (r.truncated) throw { code: 'cut' }; return r.text; },
  why(e) {
    const c = e && e.code;
    if (c === 'none' && WEB) return 'The AI is not turned on for this site yet.';
    if (c === 'bad_code') return 'Enter your AI access code in Goals first. Your answers are kept.';
    if (c === 'none') return 'The examiner is not available here. Open this page on claude.ai while signed in.';
    if (c === 'not_granted') return 'You need to allow this page to ask Claude before it can mark your answers.';
    if (c === 'rate_limited') return 'You have reached your Claude limit for now. Your answers are kept, so you can mark them later.';
    return 'Marking did not finish. Your answers are kept, so you can try again.';
  }
};

const Tts = {
  t: null, on: null, n: 0,
  init() { use('tts').then(t => { this.t = t; if (t) t.onState(({ state }) => this.on && this.on(state === 'speaking')); }); },
  get ok() { return !!this.t || 'speechSynthesis' in window; },
  async speak(text, p) {
    const n = ++this.n;
    const parts = text.match(/[\s\S]{1,1800}(?:\s|$)/g) || [text];
    if (this.t) { try { for (const x of parts) { if (n !== this.n) return; await this.t.speak(x, { voice: p.voice || 'rounded', rate: p.rate || 1, language: 'en' }); } } catch (e) { if (e && e.code === 'not_granted') this.t = null; } return; }
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    return new Promise(ok => { const u = new SpeechSynthesisUtterance(text); u.lang = 'en-GB'; u.rate = p.rate || 1; const end = () => { this.on && this.on(false); ok(); }; u.onstart = () => this.on && this.on(true); u.onend = u.onerror = end; speechSynthesis.speak(u); });
  },
  stop() { this.n++; try { this.t ? this.t.stop() : 'speechSynthesis' in window && speechSynthesis.cancel(); } catch {} this.on && this.on(false); }
};

// Microphone to text, with timing. A pause counts when no new word arrives for over two seconds.
const Mic = {
  d: null, cur: null, clip: null,
  init(then) { use('dictation').then(d => { this.d = d; if (d) { d.onPartial(e => this._text(e.text, false)); d.onFinal(e => this._text(e.text, true)); d.onState(e => this._state(e)); } then(); }); },
  get ok() { return !!this.d; },
  // Must be called straight from a click: nothing is awaited before start().
  begin(o) {
    const c = this.cur = { o, fin: '', part: '', n: 0, t0: 0, first: 0, last: 0, pauses: 0, ms: 0, live: true, rec: null };
    let p; try { p = this.d.start(); } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then(() => { if (!c.t0) c.t0 = Date.now(); o.onLive && o.onLive(true); }).catch(e => { c.live = false; o.onFail(e && e.code); });
    if (o.record && navigator.mediaDevices) navigator.mediaDevices.getUserMedia({ audio: true }).then(st => {
      if (!c.live) return st.getTracks().forEach(t => t.stop());
      const r = new MediaRecorder(st), b = []; r.ondataavailable = e => b.push(e.data);
      c.rec = { stop: () => new Promise(ok => { r.onstop = () => { st.getTracks().forEach(t => t.stop()); ok(URL.createObjectURL(new Blob(b, { type: r.mimeType }))); }; r.state === 'inactive' ? ok(null) : r.stop(); }) }; r.start();
    }).catch(() => o.onNoRec && o.onNoRec());
  },
  resume() { const c = this.cur; if (!c) return; c.last = 0; c.live = true; const gap = Date.now() - (c.idle || Date.now()); c.t0 += gap; if (c.first) c.first += gap; Promise.resolve(this.d.start()).then(() => c.o.onLive && c.o.onLive(true)).catch(e => c.o.onFail(e && e.code)); },
  _text(t, final) {
    const c = this.cur; if (!c) return; const now = Date.now();
    if (final) { c.fin = (c.fin + ' ' + t).trim(); c.part = ''; } else c.part = t || '';
    const n = words(this.text()).length;
    if (n > c.n) { if (!c.first) c.first = now; else if (c.last && now - c.last > 2000) c.pauses++; c.last = now; c.end = now; c.n = n; }
    c.o.onText && c.o.onText(this.text());
  },
  _state({ state }) { const c = this.cur; if (c && state === 'idle' && c.live && c.t0) { c.live = false; c.idle = Date.now(); c.o.onLive && c.o.onLive(false); } },
  text() { const c = this.cur; return c ? (c.fin + ' ' + c.part).trim() : ''; },
  async finish() {
    const c = this.cur; if (!c) return null; const end = Date.now(); c.live = false;
    try { await within(Promise.resolve(this.d.stop()), 4000); } catch {}
    await new Promise(r => setTimeout(r, 150));
    const url = c.rec ? await c.rec.stop() : null, text = this.text();
    // Speaking time runs from when the microphone opened to the last recognised word.
    const ms = c.first ? Math.max(1000, (c.end || end) - (c.t0 || c.first)) : 0;
    this.cur = null; return { text, mode: 'voice', ms, wait: c.first && c.t0 ? c.first - c.t0 : 0, pauses: c.pauses, url };
  },
  drop() { const c = this.cur; if (!c) return; c.live = false; this.cur = null; try { Promise.resolve(this.d.stop()).catch(() => {}); } catch {} if (c.rec) c.rec.stop(); }
};
