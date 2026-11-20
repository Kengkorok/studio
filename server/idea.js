// Bank idea kandungan: idea sendiri, video rujukan (TikTok/YouTube), komen yang sesuai jadi video
// dan berita dari Feed. Satu senarai, dengan status dari "simpan" sampai "terbit".
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { db } from './db.js';
import { toThumbWebp } from './images.js';

db.exec(`
  CREATE TABLE IF NOT EXISTS idea (
    id             INTEGER PRIMARY KEY,
    tajuk          TEXT NOT NULL DEFAULT '',
    nota           TEXT NOT NULL DEFAULT '',   -- kata-kata Safwan sendiri, tak diubah
    jenis          TEXT NOT NULL DEFAULT 'sendiri',
    status         TEXT NOT NULL DEFAULT 'simpan',
    platform       TEXT NOT NULL DEFAULT '',
    siri           TEXT NOT NULL DEFAULT '',
    tag            TEXT NOT NULL DEFAULT '[]',
    rujukan_url    TEXT NOT NULL DEFAULT '',
    rujukan_kunci  TEXT,                       -- contoh tiktok:7312..., untuk elak pendua
    pencipta       TEXT NOT NULL DEFAULT '',
    caption        TEXT NOT NULL DEFAULT '',
    thumb          TEXT NOT NULL DEFAULT '',   -- nama fail dalam uploads/idea/
    stat           TEXT NOT NULL DEFAULT '{}',
    transkrip      TEXT NOT NULL DEFAULT '',
    analisa        TEXT NOT NULL DEFAULT '',   -- Markdown
    skrip          TEXT NOT NULL DEFAULT '',
    terbit_url     TEXT NOT NULL DEFAULT '',
    zernio_post_id TEXT NOT NULL DEFAULT '',
    sumber         TEXT NOT NULL DEFAULT 'studio',
    dibuat_at      TEXT NOT NULL,
    ubah_at        TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idea_kunci ON idea(rujukan_kunci) WHERE rujukan_kunci IS NOT NULL;
  CREATE INDEX IF NOT EXISTS idea_status ON idea(status, ubah_at);
`);

export const JENIS = ['sendiri', 'rujukan', 'komen', 'feed'];
export const STATUS = ['simpan', 'pilih', 'skrip', 'rakam', 'terbit', 'buang'];
const PLATFORM = ['', 'tiktok', 'youtube', 'dua'];
const SUMBER = ['studio', 'discord', 'mcp', 'komen', 'feed'];
const FILE_RE = /^[a-z0-9][a-z0-9._-]{0,120}$/;

const now = () => new Date().toISOString();
const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const satuBaris = (s, n) => clip(String(s ?? '').replace(/\s+/g, ' '), n);
const pilih = (v, senarai, lalai) => (senarai.includes(v) ? v : lalai);

function decode(row) {
  if (!row) return null;
  return { ...row, tag: JSON.parse(row.tag || '[]'), stat: JSON.parse(row.stat || '{}'), thumb: row.thumb ? `/api/idea/thumb/${row.thumb}` : '' };
}

// Kunci pendua dari link: TikTok dan YouTube ikut ID video, lain-lain ikut URL tanpa query
export function kunciDari(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\./, '');
  const tt = /\/(?:video|v|embed(?:\/v2)?|photo)\/(\d{8,25})/.exec(u.pathname)?.[1];
  if (/(^|\.)tiktok\.com$/.test(host) && tt) return `tiktok:${tt}`;
  const yt = host === 'youtu.be' ? u.pathname.slice(1) : /youtube\.com$/.test(host) ? (u.searchParams.get('v') || /\/(?:shorts|embed|live)\/([\w-]{6,})/.exec(u.pathname)?.[1]) : null;
  if (yt) return `youtube:${yt.split('/')[0]}`;
  if (/(^|\.)instagram\.com$/.test(host)) {
    const ig = /\/(?:reel|reels|p)\/([\w-]+)/.exec(u.pathname)?.[1];
    if (ig) return `instagram:${ig}`;
  }
  return `url:${host}${u.pathname.replace(/\/$/, '')}`;
}

// Medan dari permintaan -> lajur. Hanya medan yang dihantar diubah.
function lajur(b) {
  const f = {};
  if (b.tajuk != null) f.tajuk = satuBaris(b.tajuk, 200);
  if (b.nota != null) f.nota = clip(b.nota, 5000);
  if (b.jenis != null) f.jenis = pilih(b.jenis, JENIS, 'sendiri');
  if (b.status != null) f.status = pilih(b.status, STATUS, 'simpan');
  if (b.platform != null) f.platform = pilih(b.platform, PLATFORM, '');
  if (b.siri != null) f.siri = satuBaris(b.siri, 80);
  if (Array.isArray(b.tag)) f.tag = JSON.stringify([...new Set(b.tag.map((t) => satuBaris(t, 40).toLowerCase()).filter(Boolean))].slice(0, 10));
  if (b.rujukan_url != null) {
    const url = clip(b.rujukan_url, 1000);
    if (url && !/^https?:\/\//i.test(url)) throw Object.assign(new Error('Link rujukan mesti http(s)'), { status: 400 });
    f.rujukan_url = url;
  }
  if (b.rujukan_kunci != null) f.rujukan_kunci = satuBaris(b.rujukan_kunci, 200) || null;
  if (b.pencipta != null) f.pencipta = satuBaris(b.pencipta, 120);
  if (b.caption != null) f.caption = clip(b.caption, 3000);
  if (b.stat && typeof b.stat === 'object') f.stat = JSON.stringify(Object.fromEntries(Object.entries(b.stat).filter(([, v]) => Number.isFinite(Number(v))).map(([k, v]) => [satuBaris(k, 20), Number(v)]).slice(0, 10)));
  if (b.transkrip != null) f.transkrip = clip(b.transkrip, 60000);
  if (b.analisa != null) f.analisa = clip(b.analisa, 30000);
  if (b.skrip != null) f.skrip = clip(b.skrip, 30000);
  if (b.terbit_url != null) f.terbit_url = clip(b.terbit_url, 1000);
  if (b.zernio_post_id != null) f.zernio_post_id = satuBaris(b.zernio_post_id, 100);
  if (b.sumber != null) f.sumber = pilih(b.sumber, SUMBER, 'studio');
  return f;
}

export function getIdea(id) {
  return decode(db.prepare('SELECT * FROM idea WHERE id = ?').get(Number(id)));
}

function byKunci(k) {
  return k ? decode(db.prepare('SELECT * FROM idea WHERE rujukan_kunci = ?').get(k)) : null;
}

function insert(f) {
  const row = { ...f, dibuat_at: now(), ubah_at: now() };
  const keys = Object.keys(row);
  const r = db.prepare(`INSERT INTO idea (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...keys.map((k) => row[k]));
  return getIdea(r.lastInsertRowid);
}

function update(id, f) {
  const row = { ...f, ubah_at: now() };
  const keys = Object.keys(row);
  db.prepare(`UPDATE idea SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map((k) => row[k]), Number(id));
  return getIdea(id);
}

export function listIdea({ status, jenis, q, siri, had = 200 } = {}) {
  const where = [];
  const args = [];
  if (status === 'aktif') where.push("status NOT IN ('terbit', 'buang')");
  else if (STATUS.includes(status)) { where.push('status = ?'); args.push(status); }
  if (JENIS.includes(jenis)) { where.push('jenis = ?'); args.push(jenis); }
  if (siri) { where.push('siri = ?'); args.push(siri); }
  if (q) {
    where.push("(tajuk LIKE ? ESCAPE '\\' OR nota LIKE ? ESCAPE '\\' OR caption LIKE ? ESCAPE '\\' OR analisa LIKE ? ESCAPE '\\' OR pencipta LIKE ? ESCAPE '\\')");
    const like = `%${String(q).replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    args.push(like, like, like, like, like);
  }
  const sql = `SELECT id, tajuk, nota, jenis, status, platform, siri, tag, rujukan_url, pencipta, thumb, stat, sumber, dibuat_at, ubah_at,
      length(analisa) > 0 AS ada_analisa, length(transkrip) > 0 AS ada_transkrip
    FROM idea ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ubah_at DESC LIMIT ?`;
  return db.prepare(sql).all(...args, Math.min(Number(had) || 200, 500)).map((r) => ({ ...decode(r), ada_analisa: !!r.ada_analisa, ada_transkrip: !!r.ada_transkrip }));
}

export function kiraIdea() {
  return Object.fromEntries(db.prepare('SELECT status, COUNT(*) AS n FROM idea GROUP BY status').all().map((r) => [r.status, r.n]));
}

// Simpan baru. Kalau link rujukan dah ada dalam bank, idea lama dikemas kini (nota baru ditambah), bukan pendua.
export async function simpanIdea(b, { uploads }) {
  const f = lajur(b);
  if (f.rujukan_url && !f.rujukan_kunci) f.rujukan_kunci = kunciDari(f.rujukan_url);
  if (!f.tajuk && !f.nota && !f.caption && !f.rujukan_url) throw Object.assign(new Error('Perlu tajuk, nota atau link'), { status: 400 });

  const lama = byKunci(f.rujukan_kunci);
  if (lama) {
    // Link yang sama dihantar lagi: kekalkan tajuk, link dan status asal; isi yang baru (analisa, transkrip) diguna
    const ubah = { ...f };
    for (const k of ['status', 'jenis', 'sumber', 'rujukan_url', 'rujukan_kunci']) delete ubah[k];
    if (f.nota && lama.nota && !lama.nota.includes(f.nota)) ubah.nota = `${lama.nota}\n\n${f.nota}`;
    else if (!f.nota) delete ubah.nota;
    for (const k of Object.keys(ubah)) if (ubah[k] === '' || ubah[k] == null) delete ubah[k];
    let d = update(lama.id, ubah);
    if (b.thumb_base64) d = await simpanThumb(d.id, b.thumb_base64, uploads);
    return { idea: d, pendua: true };
  }
  if (!f.tajuk) f.tajuk = satuBaris(f.nota || f.caption || f.rujukan_url, 80);
  if (!b.jenis) f.jenis = f.rujukan_url ? 'rujukan' : 'sendiri';
  let d = insert(f);
  if (b.thumb_base64) d = await simpanThumb(d.id, b.thumb_base64, uploads);
  return { idea: d, pendua: false };
}

export async function ubahIdea(id, b, { uploads }) {
  const lama = getIdea(id);
  if (!lama) return null;
  const f = lajur(b);
  if (f.rujukan_url && b.rujukan_kunci == null) f.rujukan_kunci = kunciDari(f.rujukan_url);
  if (f.rujukan_kunci && f.rujukan_kunci !== lama.rujukan_kunci && byKunci(f.rujukan_kunci)) {
    throw Object.assign(new Error('Link rujukan tu dah ada dalam idea lain'), { status: 409 });
  }
  let d = Object.keys(f).length ? update(id, f) : lama;
  if (b.thumb_base64) d = await simpanThumb(d.id, b.thumb_base64, uploads);
  return d;
}

async function simpanThumb(id, base64, uploads) {
  const buf = Buffer.from(String(base64).replace(/^data:[^,]+,/, ''), 'base64');
  if (!buf.length || buf.length > 15 * 1024 * 1024) throw Object.assign(new Error('Thumbnail kosong atau terlalu besar'), { status: 400 });
  const webp = await toThumbWebp(buf);
  const dir = join(uploads, 'idea');
  await mkdir(dir, { recursive: true });
  const name = `idea-${id}-${randomBytes(3).toString('hex')}.webp`;
  await writeFile(join(dir, name), webp);
  const lama = db.prepare('SELECT thumb FROM idea WHERE id = ?').get(Number(id))?.thumb;
  if (lama && FILE_RE.test(lama)) await rm(join(dir, lama), { force: true });
  return update(id, { thumb: name });
}

async function padamIdea(id, uploads) {
  const lama = db.prepare('SELECT thumb FROM idea WHERE id = ?').get(Number(id));
  if (!lama) return false;
  if (lama.thumb && FILE_RE.test(lama.thumb)) await rm(join(uploads, 'idea', lama.thumb), { force: true });
  db.prepare('DELETE FROM idea WHERE id = ?').run(Number(id));
  return true;
}

// Laluan untuk Studio (di belakang Cloudflare Access) dan untuk agent (token / connector MCP).
// Agent tak boleh padam idea.
export function ideaRoutes({ uploads, studioUrl, agent = false, sendFile }) {
  const app = new Hono();
  app.onError((err, c) => {
    if (!err.status || err.status >= 500) console.error('idea:', err);
    return c.json({ ralat: err.message || 'Ralat pelayan' }, err.status && err.status < 500 ? err.status : 500);
  });
  const pautan = (d) => ({ ...d, studio: `${studioUrl}/#/idea/${d.id}` });
  const ringkas = (d) => ({ id: d.id, tajuk: d.tajuk, jenis: d.jenis, status: d.status, siri: d.siri, platform: d.platform, pencipta: d.pencipta, rujukan_url: d.rujukan_url, nota: satuBaris(d.nota, 200), ada_analisa: d.ada_analisa, studio: `${studioUrl}/#/idea/${d.id}` });
  const sumberLalai = (b) => (agent && !b.sumber ? { ...b, sumber: 'discord' } : b);

  app.get('/', (c) => {
    const q = c.req.query();
    const senarai = listIdea({ status: q.status || (agent ? 'aktif' : undefined), jenis: q.jenis, q: q.q, siri: q.siri, had: q.had });
    return c.json({ idea: agent ? senarai.map(ringkas) : senarai, kira: kiraIdea() });
  });

  if (!agent && sendFile) {
    app.get('/thumb/:file', async (c) => {
      const file = c.req.param('file');
      if (!FILE_RE.test(file)) return c.notFound();
      try { return await sendFile(c, join(uploads, 'idea', file), { 'Cache-Control': 'private, max-age=31536000, immutable' }); } catch { return c.notFound(); }
    });
  }

  app.get('/:id{[0-9]+}', (c) => {
    const d = getIdea(c.req.param('id'));
    return d ? c.json(pautan(d)) : c.json({ ralat: 'Idea tiada' }, 404);
  });

  app.post('/', bodyLimit({ maxSize: 20 * 1024 * 1024 }), async (c) => {
    const b = await c.req.json().catch(() => null);
    if (!b || typeof b !== 'object') return c.json({ ralat: 'Badan JSON tak sah' }, 400);
    const { idea, pendua } = await simpanIdea(sumberLalai(b), { uploads });
    return c.json({ ...pautan(idea), pendua }, pendua ? 200 : 201);
  });

  app.put('/:id{[0-9]+}', bodyLimit({ maxSize: 20 * 1024 * 1024 }), async (c) => {
    const b = await c.req.json().catch(() => ({}));
    const d = await ubahIdea(c.req.param('id'), b, { uploads });
    return d ? c.json(pautan(d)) : c.json({ ralat: 'Idea tiada' }, 404);
  });

  if (!agent) {
    app.delete('/:id{[0-9]+}', async (c) => (await padamIdea(c.req.param('id'), uploads) ? c.json({ ok: true }) : c.json({ ralat: 'Idea tiada' }, 404)));
  }

  return app;
}
