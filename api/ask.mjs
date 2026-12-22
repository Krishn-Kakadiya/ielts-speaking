// Sends the app's prompts to Claude. The API key stays on the server.
// Needs two environment variables: ANTHROPIC_API_KEY and ACCESS_CODE (people type the code in Goals).
// Without an access code anyone who finds the site could spend the owner's credit, so the endpoint stays off until both are set.
import Anthropic from '@anthropic-ai/sdk';
import { createHash, timingSafeEqual } from 'node:crypto';

const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-6';
const FALLBACK = /^claude-(opus-5|fable-5|sonnet-5-[56])/.test(MODEL);
const hash = s => createHash('sha256').update(s).digest();
const no = (status, error) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });

function valid(m) {
  return Array.isArray(m) && m.length > 0 && m.length <= 60 && m[0].role === 'user' && m[m.length - 1].role === 'user' &&
    m.every(x => x && (x.role === 'user' || x.role === 'assistant') && typeof x.content === 'string' && x.content.trim());
}

export async function POST(request) {
  const { ANTHROPIC_API_KEY, ACCESS_CODE } = process.env;
  if (!ANTHROPIC_API_KEY || !ACCESS_CODE) return no(503, 'none');
  let given = ''; try { given = decodeURIComponent(request.headers.get('x-access-code') || ''); } catch {}
  if (!timingSafeEqual(hash(given), hash(ACCESS_CODE))) return no(401, 'bad_code');
  const raw = await request.text(); if (raw.length > 200000) return no(413, 'too_long');
  let body; try { body = JSON.parse(raw); } catch { return no(400, 'bad_request'); }
  if (!body || !valid(body.messages)) return no(400, 'bad_request');

  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY }), enc = new TextEncoder(); let stream;
  return new Response(new ReadableStream({
    async start(out) {
      const send = o => { try { out.enqueue(enc.encode(JSON.stringify(o) + '\n')); } catch {} };
      try {
        stream = client.beta.messages.stream({
          model: MODEL, max_tokens: 16000,
          ...(/haiku-4/.test(MODEL) ? {} : { output_config: { effort: body.quick ? 'low' : 'medium' } }),
          ...(FALLBACK ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {}),
          messages: body.messages.map(({ role, content }) => ({ role, content }))
        });
        for await (const e of stream) if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') send({ d: e.delta.text });
        const msg = await stream.finalMessage();
        if (msg.stop_reason === 'refusal') send({ error: 'refused' });
        else {
          const from = msg.content.map(b => b.type).lastIndexOf('fallback') + 1; // keep only what the answering model wrote
          send({ text: msg.content.slice(from).filter(b => b.type === 'text').map(b => b.text).join(''), truncated: msg.stop_reason === 'max_tokens' });
        }
      } catch (e) {
        console.error('ask failed', e?.status || '', e?.name || '');
        send({ error: e?.status === 429 || e?.status === 529 ? 'rate_limited' : e?.status === 401 || e?.status === 403 ? 'none' : 'failed' });
      }
      try { out.close(); } catch {}
    },
    cancel() { stream?.abort(); }
  }), { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' } });
}
