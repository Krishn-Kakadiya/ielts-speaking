// Runs only when the app is hosted outside claude.ai (for example on Vercel).
// It gives the page the same tools claude.ai would: the browser's speech recognition, and Claude through /api/ask.
// Saving falls back to this browser, and the examiner uses the browser's own voice.
const WEB = !window.claude && self === top;
const VOICE = WEB ? 'Voice needs Chrome, Edge or Safari, with the microphone allowed.' : 'Voice needs Chrome, Edge or the Claude desktop app, on claude.ai.';
const accessCode = { get() { try { return localStorage.getItem('str-code') || ''; } catch { return ''; } }, set(v) { try { localStorage.setItem('str-code', v.trim()); } catch {} } };

if (WEB) {
  const ask = async (input, o = {}) => {
    const messages = typeof input === 'string' ? [{ role: 'user', content: input }] : input;
    let r; try { r = await fetch('/api/ask', { method: 'POST', signal: o.signal, headers: { 'content-type': 'application/json', 'x-access-code': encodeURIComponent(accessCode.get()) }, body: JSON.stringify({ messages, quick: !!o.onText }) }); }
    catch (e) { throw { code: o.signal && o.signal.aborted ? 'aborted' : 'network' }; }
    if (!r.ok) { const e = await r.json().catch(() => ({})); throw { code: e.error || 'none' }; }
    // The reply is one JSON object per line: {d} pieces as they arrive, then {text} or {error}.
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', sofar = '', end = null;
    for (;;) {
      const { value, done } = await rd.read(); buf += done ? dec.decode() : dec.decode(value, { stream: true });
      const lines = buf.split('\n'); buf = lines.pop();
      for (const l of lines) { if (!l) continue; const m = JSON.parse(l); if (m.d) { sofar += m.d; if (o.onText) o.onText({ text: sofar, delta: m.d }); } else end = m; }
      if (done) break;
    }
    if (!end) throw { code: 'network' }; if (end.error) throw { code: end.error };
    return { text: end.text, truncated: !!end.truncated };
  };
  ask.json = async (p, o) => { const { text } = await ask(p, o), a = text.indexOf('{'), b = text.lastIndexOf('}'); if (a < 0 || b < a) throw { code: 'bad_json' }; return JSON.parse(text.slice(a, b + 1)); };

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const dictation = SR ? (() => {
    const on = { partial() {}, final() {}, state() {} }; let rec = null, wanted = false;
    const FATAL = { 'not-allowed': 'not_granted', 'service-not-allowed': 'not_granted', 'audio-capture': 'no_microphone', network: 'network', 'language-not-supported': 'unavailable' };
    // Browsers end recognition after a silence, so it restarts by itself until stop() is called.
    const open = (ok, no) => {
      const r = rec = new SR(); let bad = '', seen = 0;
      r.lang = /^en/i.test(navigator.language) ? navigator.language : 'en-US'; r.interimResults = true; r.continuous = !/Android/i.test(navigator.userAgent);
      r.onstart = () => { on.state({ state: 'listening' }); ok && ok(); };
      r.onresult = e => { let live = ''; for (let i = seen; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) { seen = i + 1; on.final({ text: x[0].transcript.trim() }); } else live += x[0].transcript; } if (live) on.partial({ text: live.trim() }); };
      r.onerror = e => { bad = FATAL[e.error] || ''; if (bad && no) no({ code: bad }); };
      r.onend = () => { if (rec !== r) return; if (wanted && !bad) { setTimeout(() => { if (wanted && rec === r) try { open(); } catch { wanted = false; on.state({ state: 'idle' }); } }, 120); return; } wanted = false; rec = null; on.state({ state: 'idle', reason: bad || 'stopped' }); };
      r.start();
    };
    return { onPartial: f => on.partial = f, onFinal: f => on.final = f, onState: f => on.state = f,
      start: () => new Promise((ok, no) => { if (rec) { const old = rec; rec = null; try { old.abort(); } catch {} } wanted = true; try { open(ok, no); } catch (e) { wanted = false; no(e); } }),
      stop: () => new Promise(ok => { wanted = false; const r = rec; if (!r) return ok(); const t = setTimeout(ok, 1500), end = r.onend; r.onend = () => { end(); clearTimeout(t); ok(); }; try { r.stop(); } catch { clearTimeout(t); ok(); } }) };
  })() : null;
  window.claude = { use: async n => ({ sample: ask, dictation })[n] || null };
}
