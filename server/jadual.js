// Tab Jadual: paparan baca-sahaja post TikTok/YouTube yang dijadual dalam Zernio.
// Jadual tetap diurus dan diterbit oleh Zernio; Studio hanya baca (key read-only memadai).
import { Hono } from 'hono';
import { db } from './db.js';

const API = 'https://zernio.com/api/v1';
const KEY = () => process.env.ZERNIO_API_KEY || '';
export const zernioOn = () => !!KEY();

const PLATFORM = ['tiktok', 'youtube'];
const STATUS_PAPAR = ['scheduled', 'publishing', 'published', 'partial', 'failed'];
const BULAN_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const CACHE_MS = 5 * 60_000;
const cache = new Map(); // bulan -> { t, data }

// Julat grid kalendar (Isnin hingga Ahad) yang meliputi bulan tu, dalam waktu Malaysia
export function julatGrid(bulan) {
  const [y, m] = bulan.split('-').map(Number);
  const pertama = new Date(Date.UTC(y, m - 1, 1));
  const akhir = new Date(Date.UTC(y, m, 0));
  const mula = new Date(pertama); mula.setUTCDate(1 - ((pertama.getUTCDay() + 6) % 7));
  const tamat = new Date(akhir); tamat.setUTCDate(akhir.getUTCDate() + (6 - ((akhir.getUTCDay() + 6) % 7)));
  const iso = (d) => d.toISOString().slice(0, 10);
  return { dari: iso(mula), hingga: iso(tamat) };
}

// Post Zernio -> satu acara untuk setiap platform TikTok/YouTube
export function keAcara(post, ideaDari = () => null) {
  if (!STATUS_PAPAR.includes(post.status)) return [];
  return (post.platforms || [])
    .filter((p) => PLATFORM.includes(String(p.platform || '').toLowerCase()))
    .map((p) => {
      const masa = p.publishedAt || p.scheduledFor || post.scheduledFor || post.publishedAt || null;
      return {
        id: post._id,
        platform: String(p.platform).toLowerCase(),
        masa,
        status: post.status,
        statusPlatform: p.status || '',
        caption: String(post.content || post.title || '').trim(),
        akaun: p.username || '',
        url: p.platformPostUrl || '',
        ralat: p.errorMessage || '',
        idea: ideaDari(post._id),
      };
    })
    .filter((a) => a.masa);
}

async function zernio(path) {
  const r = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${KEY()}`, Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) throw Object.assign(new Error('ZERNIO_API_KEY salah atau dah dibatalkan.'), { status: 502 });
  if (!r.ok) throw Object.assign(new Error(data.error?.message || data.message || `Zernio ${r.status}`), { status: 502 });
  return data;
}

async function ambilBulan(bulan) {
  const { dari, hingga } = julatGrid(bulan);
  const posts = [];
  let cursor = '';
  for (let i = 0; i < 10; i++) {
    const q = new URLSearchParams({ fromDate: `${dari}T00:00:00+08:00`, toDate: `${hingga}T23:59:59+08:00`, limit: '100' });
    if (cursor) q.set('cursor', cursor);
    const data = await zernio(`/posts?${q}`);
    posts.push(...(data.posts || []));
    cursor = data.pagination?.nextCursor || '';
    if (!cursor) break;
  }
  const idea = db.prepare("SELECT id, tajuk FROM idea WHERE zernio_post_id = ?");
  const ideaDari = (pid) => idea.get(pid) || null;
  const acara = posts.flatMap((p) => keAcara(p, ideaDari)).sort((a, b) => a.masa.localeCompare(b.masa));
  return { bulan, dari, hingga, acara, dikemas: new Date().toISOString() };
}

export function jadualRoutes() {
  const r = new Hono();
  r.get('/', async (c) => {
    if (!zernioOn()) return c.json({ tiadaKey: true });
    const bulan = c.req.query('bulan') || '';
    if (!BULAN_RE.test(bulan)) return c.json({ ralat: 'Bulan tak sah (YYYY-MM).' }, 400);
    const ada = cache.get(bulan);
    if (ada && c.req.query('segar') !== '1' && Date.now() - ada.t < CACHE_MS) return c.json({ ...ada.data, cache: true });
    try {
      const data = await ambilBulan(bulan);
      cache.set(bulan, { t: Date.now(), data });
      if (cache.size > 24) cache.delete(cache.keys().next().value);
      return c.json(data);
    } catch (e) {
      return c.json({ ralat: e.status ? e.message : 'Tak dapat hubungi Zernio.' }, e.status || 502);
    }
  });
  return r;
}
