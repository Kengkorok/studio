// Ambil fail dari internet dengan selamat: hanya alamat awam, setiap redirect disemak semula,
// supaya agent atau sumber feed tak boleh suruh server baca rangkaian rumah.
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const PRIVATE = [
  /^0\./, /^10\./, /^127\./, /^169\.254\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  /^(::1|::)$/, /^f[cd]/i, /^fe[89ab]/i, /^::ffff:/i,
];

export async function assertPublic(url, { http = false } = {}) {
  const u = new URL(url);
  if (u.protocol !== 'https:' && !(http && u.protocol === 'http:')) throw new Error(http ? 'Hanya link http/https dibenarkan' : 'Hanya link https dibenarkan');
  const addrs = isIP(u.hostname) ? [{ address: u.hostname }] : await lookup(u.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => PRIVATE.some((re) => re.test(a.address)))) throw new Error('Alamat tak dibenarkan');
}

// percaya: awalan URL yang dibenarkan walaupun dalaman (contohnya RSSHub dalam Docker)
export async function safeFetch(url, { max, accept, http = false, masa = 15000, ua = 'korokk-studio/1 (+https://korokk.com)', percaya = '' }) {
  let current = url;
  for (let hop = 0; hop < 4; hop++) {
    if (!(percaya && current.startsWith(percaya))) await assertPublic(current, { http });
    const r = await fetch(current, {
      redirect: 'manual',
      signal: AbortSignal.timeout(masa),
      headers: { 'User-Agent': ua, Accept: accept },
    });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { current = new URL(r.headers.get('location'), current).href; continue; }
    if (!r.ok) throw new Error(`Muat turun gagal (${r.status})`);
    if (Number(r.headers.get('content-length') || 0) > max) throw new Error('Fail terlalu besar');
    const chunks = [];
    let size = 0;
    for await (const chunk of r.body) {
      size += chunk.length;
      if (size > max) throw new Error('Fail terlalu besar');
      chunks.push(chunk);
    }
    return { buf: Buffer.concat(chunks), type: r.headers.get('content-type') || '', url: current };
  }
  throw new Error('Terlalu banyak redirect');
}
