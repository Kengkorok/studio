// Terbit draf ke repo laman: bina() sediakan fail tanpa kesan sampingan (boleh diuji),
// terbit() commit, salin aset ke cermin tempatan, kemas kini draf dan buang upload lama.
import { readFile, writeFile, mkdir, readdir, stat, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';

import { UPLOADS, ASSETS, SITE } from './config.js';
import { postPath, postUrl, parsePath, toFile, prettyHtml } from './post.js';
import { ogCard, toThumbWebp, saizImej } from './images.js';
import { listPosts, readFile as readRepoFile, commit } from './github.js';
import { getDraft, updateDraft, draftDipin } from './db.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const BULAN = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
export const tarikh = (iso) => { const [y, m, d] = iso.split('-'); return `${d} ${BULAN[Number(m) - 1]} ${y}`; };
export const hasMedia = (html) => /<(img|video|iframe)\b/.test(html);
// Kotak sementara gambar AI yang belum siap: jangan terbit atau papar dalam pratonton
export const buangPending = (html) => html.replace(/<div data-ai-pending="[^"]*"[^>]*><\/div>/g, '');
// Folder aset post dalam repo laman
export const assetDir = ({ date, slug }) => `assets/blog/${date.slice(0, 4)}/${slug}`;

export class RalatTerbit extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

// Semakan sebelum terbit; null kalau ok
export function semak(d) {
  if (!d.title.trim()) return 'Isi tajuk dulu.';
  if (!d.slug) return 'Slug kosong.';
  if (!DATE_RE.test(d.date)) return 'Tarikh tak sah.';
  if (!d.body.replace(/<[^>]+>/g, '').trim() && !hasMedia(d.body)) return 'Isi post masih kosong.';
  return null;
}

// Sediakan semua fail untuk satu commit. bacaUpload(nama) baca fail dari uploads/<id>;
// bacaAset(url) baca gambar /assets/... yang dah diterbit (null kalau tiada).
export async function bina(d, { bacaUpload, bacaAset }) {
  const dir = assetDir(d);
  const files = [];
  const seen = new Set();
  const rewrite = async (s) => {
    const re = new RegExp(`/uploads/${d.id}/([a-z0-9][a-z0-9._-]*\\.(?:webp|mp4))`, 'g');
    for (const [, name] of s.matchAll(re)) {
      if (seen.has(name)) continue;
      seen.add(name);
      files.push({ path: `${dir}/${name}`, content: await bacaUpload(name) });
    }
    return s.replace(re, `/${dir}/$1`);
  };

  const body = prettyHtml(await rewrite(buangPending(d.body))).replace(/(\n?<p><\/p>)+$/, '');
  let image = await rewrite(d.image || '');
  let cover = d.cover;
  let og_auto = d.og_auto;
  if (!image || og_auto) {
    files.push({ path: `${dir}/og.png`, content: await ogCard({ title: d.title, date: tarikh(d.date), tags: d.tags }) });
    image = `/${dir}/og.png`;
    cover = false;
    og_auto = true;
  }

  // Fail dari commit ni dulu, kemudian yang dah diterbit
  const baca = async (url) => files.find((x) => `/${x.path}` === url)?.content ?? (url.startsWith('/assets/') ? bacaAset(url) : null);

  // Thumbnail 480px untuk senarai blog; nama ikut hash supaya cache pelayar tak tunjuk yang lama
  let thumb = '';
  const sumberThumb = image && (await baca(image));
  if (sumberThumb) {
    const t = await toThumbWebp(sumberThumb);
    const name = `thumb-${createHash('sha1').update(t).digest('hex').slice(0, 6)}.webp`;
    files.push({ path: `${dir}/${name}`, content: t });
    thumb = `/${dir}/${name}`;
  }

  // width/height pada gambar dalam isi yang belum ada saiz
  const saiz = new Map();
  for (const [, src] of body.matchAll(/<img\b(?![^>]*\bwidth=)[^>]*\bsrc="([^"]+)"/g)) {
    if (saiz.has(src)) continue;
    const buf = await baca(src);
    saiz.set(src, buf ? await saizImej(buf).catch(() => null) : null);
  }
  const bodyAkhir = body.replace(/<img\b(?![^>]*\bwidth=)([^>]*\bsrc="([^"]+)"[^>]*?)(\s*\/?)>/g, (tag, attrs, src, tutup) => {
    const s = saiz.get(src);
    return s ? `<img${attrs} width="${s.width}" height="${s.height}"${tutup}>` : tag;
  });

  const path = postPath(d);
  return {
    path,
    files,
    content: toFile({ ...d, body: bodyAkhir, image, thumb, cover, og_auto }),
    deletes: d.path && d.path !== path ? [d.path] : [],
    medan: { body: bodyAkhir, image, cover, og_auto },
  };
}

// Buang `pin: true` dari front matter (badan post tak disentuh)
export function buangPin(text) {
  return text.replace(/^(---\r?\n[\s\S]*?)^pin:\s*true\s*\r?\n([\s\S]*?^---)/m, '$1$2');
}

// Gambar yang dah diterbit: salinan tempatan dulu, kalau tiada ambil dari laman (post lama)
async function bacaAsetTerbit(url) {
  try { return await readFile(join(ASSETS, url.slice('/assets/'.length))); } catch {}
  try {
    const r = await fetch(`${SITE}${url}`);
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  } catch { return null; }
}

export async function terbit(id) {
  const d = getDraft(id);
  if (!d) throw new RalatTerbit('Draf tiada', 404);
  const salah = semak(d);
  if (salah) throw new RalatTerbit(salah);

  const newPath = postPath(d);
  if (newPath !== d.path) {
    const clash = (await listPosts()).find((f) => parsePath(f.path)?.slug === d.slug && f.path !== d.path);
    if (clash) throw new RalatTerbit(`Slug "${d.slug}" dah digunakan oleh ${clash.path}.`, 409);
  }

  const hasil = await bina(d, { bacaUpload: (name) => readFile(join(UPLOADS, d.id, name)), bacaAset: bacaAsetTerbit });

  // Hanya satu post dipin di laman utama: post lain yang dipin dinyahpin dalam commit yang sama
  const nyahpin = [];
  if (d.pin) {
    for (const lain of draftDipin(d.id)) {
      const asal = await readRepoFile(lain.path).catch(() => null);
      const baru = asal && buangPin(asal.text);
      if (baru && baru !== asal.text) hasil.files.push({ path: lain.path, content: baru });
      nyahpin.push(lain.id);
    }
  }

  const verb = d.path ? 'kemas kini' : 'post';
  const sha = await commit({
    message: `${verb}: ${d.title}\n\nDiterbitkan dari Studio`,
    files: [...hasil.files, { path: newPath, content: hasil.content }],
    deletes: hasil.deletes,
  });

  for (const f of hasil.files) {
    if (!f.path.startsWith('assets/')) continue;
    const local = join(ASSETS, f.path.slice('assets/'.length));
    await mkdir(dirname(local), { recursive: true });
    await writeFile(local, f.content);
  }
  for (const lainId of nyahpin) updateDraft(lainId, { pin: false });
  const saved = updateDraft(d.id, { ...hasil.medan, path: newPath, slug_locked: true, dirty: false, published_at: new Date().toISOString() });
  bersihUploads(d.id, `${saved.body} ${saved.image}`).catch((e) => console.error('bersih uploads:', e));
  return { commit: sha, url: `${SITE}${postUrl(d)}`, draft: saved, nyahpin: nyahpin.length };
}

// Lepas terbit, fail yang dipakai dah disalin ke assets/. Buang yang tinggal dalam uploads/<id>
// (gambar AI yang ditolak, cover lama). Fail kurang 10 minit dibiar: mungkin job AI masih berjalan.
async function bersihUploads(id, dipakai) {
  const dir = join(UPLOADS, id);
  const names = await readdir(dir).catch(() => []);
  for (const n of names) {
    if (dipakai.includes(`/uploads/${id}/${n}`)) continue;
    const s = await stat(join(dir, n)).catch(() => null);
    if (!s?.isFile() || Date.now() - s.mtimeMs < 600_000) continue;
    await rm(join(dir, n), { force: true });
  }
}
