// POST   /api/upload         (image bytes as the body)  -> { url }   admin only
// DELETE /api/upload?url=... -> removes an uploaded image             admin only
const s = require('../lib/server');

const TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

module.exports = s.handler(async function (req, res) {
  if (!s.configured()) return s.send(res, 503, { error: 'Not set up' });
  const query = new URL(req.url, 'http://x').searchParams;

  // GET /api/upload?song=<address of one piece of the song>: hands that piece to a visitor's browser.
  // Public, but only ever for pieces this site saved itself.
  if (req.method === 'GET') {
    const piece = query.get('song') || '';
    if (!s.ownBlob(piece, 'songs')) return s.send(res, 400, { error: 'Not a song' });
    const r = await fetch(piece);
    if (!r.ok) return s.send(res, 404, { error: 'Not found' });
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.end(Buffer.from(await r.arrayBuffer()));
  }

  if (!s.authed(req)) return s.send(res, 401, { error: 'Sign in again' });

  // POST /api/upload?song=1: one piece (up to 4 MB) of a song. The admin sends a song as several pieces.
  if (req.method === 'POST' && query.get('song')) {
    const part = await s.readBody(req, 4400000);
    if (!part.length) return s.send(res, 400, { error: 'Empty file' });
    const saved = await s.put('songs/' + Date.now() + '.bin', part, {
      access: 'public', addRandomSuffix: true, contentType: 'application/octet-stream', cacheControlMaxAge: 31536000
    });
    return s.send(res, 200, { url: saved.url });
  }

  if (req.method === 'POST') {
    const type = String(req.headers['content-type'] || '').split(';')[0].trim();
    if (!TYPES[type]) return s.send(res, 415, { error: 'Use a PNG, JPG, WebP or GIF image' });
    const bytes = await s.readBody(req, 4400000);
    if (!bytes.length) return s.send(res, 400, { error: 'Empty file' });
    const blob = await s.put('images/' + Date.now() + '.' + TYPES[type], bytes, {
      access: 'public', addRandomSuffix: true, contentType: type, cacheControlMaxAge: 31536000
    });
    return s.send(res, 200, { url: blob.url });
  }

  if (req.method === 'DELETE') {
    const url = query.get('url') || '';
    if (!s.ownBlob(url, 'images') && !s.ownBlob(url, 'songs')) return s.send(res, 400, { error: 'Not an uploaded file' });
    await s.del(url);
    return s.send(res, 200, { ok: true });
  }

  s.send(res, 405, { error: 'Method not allowed' });
});
