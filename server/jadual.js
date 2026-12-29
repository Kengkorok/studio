// Tab Jadual: paparan baca-sahaja post yang dijadual dalam Zernio (TikTok/YouTube) dan Buffer (Instagram/Facebook/Threads).
// Jadual tetap diurus dan diterbit oleh Zernio dan Buffer; Studio hanya baca (key read-only memadai).
import { Hono } from 'hono';
import { db } from './db.js';

const API = 'https://zernio.com/api/v1';
const KEY = () => process.env.ZERNIO_API_KEY || '';
export const zernioOn = () => !!KEY();
const BUFFER_API = 'https://api.buffer.com';
const BUFFER_KEY = () => process.env.BUFFER_API_KEY || '';
export const bufferOn = () => !!BUFFER_KEY();

const PLATFORM = ['tiktok', 'youtube'];
const PLATFORM_BUFFER = ['instagram', 'facebook', 'threads'];
// Status Buffer -> status yang sama dengan Zernio. Draf dan needs_approval tak dipapar.
const STATUS_BUFFER = { scheduled: 'scheduled', sending: 'publishing', sent: 'published', error: 'failed' };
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

const https = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : '');

// Media pertama sahaja, cukup untuk preview
function mediaZernio(post, p) {
  const m = post.mediaItems?.[0];
  if (!m) return { gambar: '', video: '' };
  const video = m.type === 'video' ? https(m.url) : '';
  const cover = https(p.platformSpecificData?.tiktokSettings?.videoCoverImageUrl);
  return { gambar: cover || https(m.thumbnail) || (m.type === 'image' ? https(m.url) : ''), video };
}

function mediaBuffer(post) {
  const m = post.assets?.[0];
  if (!m) return { gambar: '', video: '' };
  const jenis = String(m.mimeType || '');
  return { gambar: https(m.thumbnail) || (jenis.startsWith('image/') ? https(m.source) : ''), video: jenis.startsWith('video/') ? https(m.source) : '' };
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
        tajuk: String(p.platformSpecificData?.title || '').trim(),
        caption: String(post.content || post.title || '').trim(),
        ...mediaZernio(post, p),
        akaun: p.username || '',
        url: p.platformPostUrl || '',
        ralat: p.errorMessage || '',
        idea: ideaDari(post._id),
      };
    })
    .filter((a) => a.masa);
}

// Post Buffer -> satu acara (setiap post Buffer memang untuk satu channel sahaja).
// via "network" = ditulis terus dalam app Threads/IG, bukan dijadual, jadi tak dipapar.
export function acaraBuffer(post) {
  const platform = String(post.channelService || '').toLowerCase();
  const status = STATUS_BUFFER[post.status];
  const masa = post.sentAt || post.dueAt;
  if (!status || !masa || post.via === 'network' || !PLATFORM_BUFFER.includes(platform)) return [];
  return [{
    id: post.id,
    platform,
    masa,
    status,
    statusPlatform: '',
    tajuk: '',
    caption: String(post.text || '').trim(),
    ...mediaBuffer(post),
    akaun: post.channel?.name || '',
    url: https(post.externalLink),
    ralat: post.error?.message || '',
    idea: null,
  }];
}

const ralat = (mesej) => Object.assign(new Error(mesej), { status: 502 });

async function buffer(query, variables = {}) {
  const r = await fetch(BUFFER_API, {
    method: 'POST',
    headers: { Authorization: `Bearer ${BUFFER_KEY()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(20_000),
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) throw ralat('BUFFER_API_KEY salah atau dah dibatalkan.');
  if (r.status === 429) throw ralat('Had permintaan Buffer dah penuh. Cuba lagi sekejap lagi.');
  if (!r.ok || data.errors?.length) throw ralat(`Buffer: ${data.errors?.[0]?.message || r.status}`);
  return data.data;
}

export const Q_ORG = 'query Org { account { organizations { id } } }';
export const Q_POST = `query Jadual($org: OrganizationId!, $dari: DateTime!, $hingga: DateTime!, $after: String) {
  posts(first: 100, after: $after, input: {
    organizationId: $org,
    filter: { status: [scheduled, sending, sent, error], dueAt: { start: $dari, end: $hingga } },
    sort: [{ field: dueAt, direction: asc }]
  }) {
    edges { node { id status via text dueAt sentAt externalLink channelService channel { name } error { message } assets { mimeType source thumbnail } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

let orgBuffer = null; // { key, ids }
async function ambilBuffer(dari, hingga) {
  if (orgBuffer?.key !== BUFFER_KEY()) {
    const d = await buffer(Q_ORG);
    orgBuffer = { key: BUFFER_KEY(), ids: d.account.organizations.map((o) => o.id) };
  }
  const acara = [];
  for (const org of orgBuffer.ids) {
    let after = null;
    for (let i = 0; i < 10; i++) {
      const { posts } = await buffer(Q_POST, { org, dari: `${dari}T00:00:00+08:00`, hingga: `${hingga}T23:59:59+08:00`, after });
      acara.push(...posts.edges.flatMap((e) => acaraBuffer(e.node)));
      if (!posts.pageInfo.hasNextPage) break;
      after = posts.pageInfo.endCursor;
    }
  }
  return acara;
}

async function zernio(path) {
  const r = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${KEY()}`, Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) throw Object.assign(new Error('ZERNIO_API_KEY salah atau dah dibatalkan.'), { status: 502 });
  if (!r.ok) throw Object.assign(new Error(data.error?.message || data.message || `Zernio ${r.status}`), { status: 502 });
  return data;
}

async function ambilZernio(dari, hingga) {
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
  return posts.flatMap((p) => keAcara(p, ideaDari));
}

// Dua sumber diambil serentak. Kalau satu gagal, yang satu lagi tetap dipapar bersama amaran.
async function ambilBulan(bulan) {
  const { dari, hingga } = julatGrid(bulan);
  const sumber = [zernioOn() && ['Zernio', ambilZernio], bufferOn() && ['Buffer', ambilBuffer]].filter(Boolean);
  const hasil = await Promise.allSettled(sumber.map(([, ambil]) => ambil(dari, hingga)));
  const amaran = hasil.flatMap((h, i) => (h.status === 'rejected' ? [h.reason?.status ? h.reason.message : `Tak dapat hubungi ${sumber[i][0]}.`] : []));
  const acara = hasil.flatMap((h) => (h.status === 'fulfilled' ? h.value : [])).sort((a, b) => new Date(a.masa) - new Date(b.masa));
  return { bulan, dari, hingga, acara, amaran, dikemas: new Date().toISOString() };
}

export function jadualRoutes() {
  const r = new Hono();
  r.get('/', async (c) => {
    if (!zernioOn() && !bufferOn()) return c.json({ tiadaKey: true });
    const bulan = c.req.query('bulan') || '';
    if (!BULAN_RE.test(bulan)) return c.json({ ralat: 'Bulan tak sah (YYYY-MM).' }, 400);
    const ada = cache.get(bulan);
    if (ada && c.req.query('segar') !== '1' && Date.now() - ada.t < CACHE_MS) return c.json({ ...ada.data, cache: true });
    const data = await ambilBulan(bulan);
    if (!data.amaran.length) {
      cache.set(bulan, { t: Date.now(), data });
      if (cache.size > 24) cache.delete(cache.keys().next().value);
    }
    return c.json(data);
  });
  return r;
}
