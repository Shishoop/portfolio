// Live chat between a visitor (the chat card in Contact) and the admin (Admin > Chats).
// Both sides ask this every few seconds for anything new, so it needs storage that is quick and cheap to
// read often: a Redis database connected to the Vercel project (Upstash, from the Vercel Marketplace).
// Connecting one adds KV_REST_API_URL and KV_REST_API_TOKEN to the project by itself; nothing is typed in here.
//
// GET    /api/chat                      -> { live }  is live chat available at all?            (public)
// POST   /api/chat  { action: 'start', name, email, text, context }  -> { id, next }           (public)
// POST   /api/chat  { action: 'send', id, text }                                               (public, needs the chat's id)
// GET    /api/chat?id=..&after=N        -> { messages, next, online, gone }                     (public, needs the chat's id)
// GET    /api/chat?list=1               -> { chats }                                            admin only
// GET    /api/chat?id=..&after=N&admin=1 -> the same thread, marks it read                      admin only
// POST   /api/chat  { action: 'reply', id, text }                                               admin only
// DELETE /api/chat?id=..                                                                        admin only
//
// A chat's id is 24 random characters and is only ever given to the visitor who started it, so it works as
// that visitor's key to their own conversation. Chats are removed by themselves after 30 days.
const crypto = require('crypto');
const s = require('../lib/server');

const BASE = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const KEEP = 30 * 24 * 60 * 60; // seconds
const MAX_MESSAGES = 400;

function live() { return !!(BASE && TOKEN && s.configured()); }

// Runs several Redis commands in one round trip and returns their results in order.
async function redis(cmds) {
  const r = await fetch(BASE.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds)
  });
  if (!r.ok) throw new Error('store');
  const out = await r.json();
  return out.map(function (x) { if (x.error) throw new Error('store'); return x.result; });
}
function fail(status, message) { const e = new Error(message); e.status = status; return e; }
function goodId(id) { return /^[a-f0-9]{24}$/.test(id || ''); }
function clean(text, max) { return String(text || '').replace(/\u0000/g, '').trim().slice(0, max); }
function hash(pairs) { const o = {}; for (let i = 0; i + 1 < (pairs || []).length; i += 2) o[pairs[i]] = pairs[i + 1]; return o; }
function parse(list) { return (list || []).map(function (m) { try { return JSON.parse(m); } catch (e) { return null; } }).filter(Boolean); }

async function add(id, who, text) {
  const now = Date.now(), key = 'chat:' + id;
  const r = await redis([['EXISTS', key], ['LLEN', key + ':m']]);
  if (!r[0]) throw fail(404, 'That chat has ended');
  if (r[1] >= MAX_MESSAGES) throw fail(429, 'This chat is full. Please send an email instead.');
  const cmds = [
    ['RPUSH', key + ':m', JSON.stringify({ w: who, t: now, x: text })],
    ['HSET', key, 'last', String(now), 'lastText', text.slice(0, 140), 'lastWho', who, 'n', String(r[1] + 1)],
    ['ZADD', 'chats', String(now), id],
    ['EXPIRE', key, String(KEEP)], ['EXPIRE', key + ':m', String(KEEP)]
  ];
  if (who === 'a') cmds.push(['HSET', key, 'read', String(r[1] + 1)]);
  await redis(cmds);
  return r[1] + 1;
}

module.exports = s.handler(async function (req, res) {
  const q = new URL(req.url, 'http://x').searchParams;
  if (req.method === 'GET' && !q.get('id') && !q.get('list')) return s.send(res, 200, { live: live() });
  if (!live()) return s.send(res, 503, { error: 'Live chat is not set up' });
  const admin = s.authed(req);

  if (req.method === 'GET' && q.get('list')) {
    if (!admin) return s.send(res, 401, { error: 'Sign in again' });
    const first = await redis([['ZREVRANGE', 'chats', '0', '49'], ['SET', 'chat:admin', '1', 'EX', '25']]);
    const ids = first[0] || [];
    if (!ids.length) return s.send(res, 200, { chats: [] });
    const cmds = [];
    ids.forEach(function (id) { cmds.push(['HGETALL', 'chat:' + id], ['EXISTS', 'chat:' + id + ':v']); });
    const r = await redis(cmds);
    const chats = [], gone = [];
    ids.forEach(function (id, i) {
      const m = hash(r[i * 2]);
      if (!m.name) { gone.push(id); return; }
      chats.push({ id: id, name: m.name, email: m.email, start: +m.start, last: +m.last, lastText: m.lastText || '', lastWho: m.lastWho || 'v',
        unread: Math.max(0, (+m.n || 0) - (+m.read || 0)), here: !!r[i * 2 + 1] });
    });
    if (gone.length) await redis([['ZREM', 'chats'].concat(gone)]);
    return s.send(res, 200, { chats: chats });
  }

  if (req.method === 'GET') {
    const id = q.get('id');
    if (!goodId(id)) return s.send(res, 400, { error: 'Not a chat' });
    const after = Math.max(0, parseInt(q.get('after'), 10) || 0), key = 'chat:' + id;
    const asAdmin = admin && q.get('admin');
    const cmds = [['LRANGE', key + ':m', String(after), '-1'], ['EXISTS', key], ['EXISTS', asAdmin ? key + ':v' : 'chat:admin']];
    cmds.push(asAdmin ? ['SET', 'chat:admin', '1', 'EX', '25'] : ['SET', key + ':v', '1', 'EX', '12']); // "I am here": the other side sees it
    const r = await redis(cmds);
    const messages = parse(r[0]);
    if (asAdmin && r[1]) await redis([['HSET', key, 'read', String(after + messages.length)]]);
    return s.send(res, 200, { messages: asAdmin ? messages : messages.filter(function (m) { return m.w !== 's'; }), next: after + (r[0] || []).length, online: !!r[2], gone: !r[1] });
  }

  if (req.method === 'POST') {
    const b = await s.readJson(req, 20000);
    const text = clean(b.text, 1500);
    if (b.action === 'start') {
      // A visitor who asks for the owner is put straight through, so none of these are required: a nameless
      // visitor is called "Visitor" with a short tag, and the first line just says they asked.
      const email = clean(b.email, 200);
      if (email && !/^\S+@\S+\.\S+$/.test(email)) return s.send(res, 400, { error: 'That email does not look right' });
      // a simple brake: at most 8 new chats from one address in ten minutes
      const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim().slice(0, 60);
      const rl = await redis([['INCR', 'chatrl:' + ip], ['EXPIRE', 'chatrl:' + ip, '600']]);
      if (rl[0] > 8) return s.send(res, 429, { error: 'Too many chats started. Try again in a few minutes.' });
      const id = crypto.randomBytes(12).toString('hex'), key = 'chat:' + id, now = Date.now();
      const name = clean(b.name, 100) || 'Visitor ' + id.slice(0, 4).toUpperCase();
      const opening = text || 'Asked to talk to you.';
      const context = clean(b.context, 3000);
      const first = context ? [JSON.stringify({ w: 's', t: now, x: context })] : [];
      first.push(JSON.stringify({ w: 'v', t: now, x: opening }));
      await redis([
        ['HSET', key, 'name', name, 'email', email, 'start', String(now), 'last', String(now), 'lastText', opening.slice(0, 140), 'lastWho', 'v', 'n', String(first.length), 'read', '0'],
        ['RPUSH', key + ':m'].concat(first),
        ['ZADD', 'chats', String(now), id],
        ['ZREMRANGEBYRANK', 'chats', '0', '-201'],
        ['EXPIRE', key, String(KEEP)], ['EXPIRE', key + ':m', String(KEEP)],
        ['SET', key + ':v', '1', 'EX', '12']
      ]);
      return s.send(res, 200, { id: id, next: first.length });
    }
    if (!goodId(b.id) || !text) return s.send(res, 400, { error: 'Nothing to send' });
    if (b.action === 'send') return s.send(res, 200, { next: await add(b.id, 'v', text) });
    if (b.action === 'reply') {
      if (!admin) return s.send(res, 401, { error: 'Sign in again' });
      return s.send(res, 200, { next: await add(b.id, 'a', text) });
    }
    return s.send(res, 400, { error: 'Unknown action' });
  }

  if (req.method === 'DELETE') {
    if (!admin) return s.send(res, 401, { error: 'Sign in again' });
    const id = q.get('id');
    if (!goodId(id)) return s.send(res, 400, { error: 'Not a chat' });
    await redis([['DEL', 'chat:' + id, 'chat:' + id + ':m', 'chat:' + id + ':v'], ['ZREM', 'chats', id]]);
    return s.send(res, 200, { ok: true });
  }

  s.send(res, 405, { error: 'Method not allowed' });
});
