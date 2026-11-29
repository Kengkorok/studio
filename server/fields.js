// Medan post: satu senarai untuk lajur SQLite, baca/tulis front matter Jekyll dan semakan PUT editor.
// Tambah medan baru = satu baris dalam MEDAN (dan kawalan UI dalam client/app.js).
import { slugify, cleanSumber } from './teks.js';

// Penulis yang dikenali laman (_data/penulis.yml dalam repo blog)
export const AUTHORS = ['safwan', 'claudrok', 'korokgpt'];

// Setiap jenis tahu cara simpan dalam DB, baca dari front matter dan sahkan input editor.
// sah() pulangkan undefined bila input tak sah (medan diabaikan).
const JENIS = {
  teks: {
    sql: (l) => `TEXT NOT NULL DEFAULT '${l}'`,
    enc: (v) => v ?? '', dec: (v) => v,
    dariFm: (v, m) => (v == null ? m.lalai : String(v)),
    sah: (v, m) => (typeof v !== 'string' ? undefined : m.pilihan ? (m.pilihan.includes(v) ? v : undefined) : v),
  },
  bool: {
    sql: (l) => `INTEGER NOT NULL DEFAULT ${l ? 1 : 0}`,
    enc: (v) => Number(!!v), dec: (v) => !!v,
    dariFm: (v, m) => (typeof v === 'boolean' ? v : m.lalai),
    sah: (v) => (typeof v === 'boolean' ? v : undefined),
  },
  tags: {
    sql: () => "TEXT NOT NULL DEFAULT '[]'",
    enc: (v) => JSON.stringify(v || []), dec: (v) => JSON.parse(v || '[]'),
    dariFm: (v) => (Array.isArray(v) ? v : String(v || '').split(/[\s,]+/).filter(Boolean)).map(String),
    sah: (v) => (Array.isArray(v) ? [...new Set(v.map((t) => slugify(t)).filter(Boolean))].slice(0, 8) : undefined),
  },
  sumber: {
    sql: () => "TEXT NOT NULL DEFAULT '[]'",
    enc: (v) => JSON.stringify(v || []), dec: (v) => JSON.parse(v || '[]'),
    // Post lama simpan satu objek; sekarang senarai
    dariFm: (v) => cleanSumber(Array.isArray(v) ? v : v ? [v] : []),
    sah: (v) => (Array.isArray(v) ? cleanSumber(v) : undefined),
    keFm: (v) => v.map((s) => ({ title: s.title || s.url, url: s.url })),
  },
};

// Susunan = susunan dalam front matter.
// lalai: nilai bila tiada dalam fail, dan tak ditulis ke fail bila sama dengan lalai (atau kosong)
// perlu: hanya ditulis bila medan lain berisi (contohnya alt cover perlu cover)
// editor: boleh diubah melalui PUT /api/drafts/:id
// db: false = tiada lajur (dijana masa terbit)
export const MEDAN = [
  { nama: 'title', jenis: 'teks', lalai: '', editor: true, sentiasa: true },
  { nama: 'description', jenis: 'teks', lalai: '', editor: true },
  { nama: 'tags', jenis: 'tags', lalai: [], editor: true },
  { nama: 'image', jenis: 'teks', lalai: '', editor: true },
  { nama: 'thumb', jenis: 'teks', lalai: '', perlu: 'image', db: false },
  { nama: 'image_alt', jenis: 'teks', lalai: '', editor: true, perlu: 'image' },
  { nama: 'image_credit', jenis: 'teks', lalai: '', editor: true, perlu: 'image' },
  { nama: 'cover', jenis: 'bool', lalai: true, editor: true, perlu: 'image' },
  { nama: 'author', jenis: 'teks', lalai: 'safwan', editor: true, pilihan: AUTHORS },
  { nama: 'sumber', jenis: 'sumber', lalai: [], editor: true },
  { nama: 'og_auto', jenis: 'bool', lalai: false },
  { nama: 'komen', jenis: 'bool', lalai: true, editor: true },
  { nama: 'pin', jenis: 'bool', lalai: false, editor: true },
];

const jenis = (m) => JENIS[m.jenis];
const kosong = (v) => v === '' || v == null || (Array.isArray(v) && !v.length);
const sama = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const MEDAN_DB = MEDAN.filter((m) => m.db !== false);

// Lajur SQLite: [nama, definisi]
export const lajur = () => MEDAN_DB.map((m) => [m.nama, jenis(m).sql(m.lalai)]);

export function encodeMedan(d, out = {}) {
  for (const m of MEDAN_DB) if (m.nama in d) out[m.nama] = jenis(m).enc(d[m.nama]);
  return out;
}

export function decodeMedan(row, out = {}) {
  for (const m of MEDAN_DB) if (m.nama in row) out[m.nama] = jenis(m).dec(row[m.nama]);
  return out;
}

// Objek front matter (YAML) -> medan draf
export function dariFrontMatter(fm) {
  return Object.fromEntries(MEDAN_DB.map((m) => [m.nama, jenis(m).dariFm(fm[m.nama], m)]));
}

// Medan draf -> objek front matter, ikut susunan MEDAN, tanpa nilai lalai
export function keFrontMatter(d) {
  const fm = {};
  for (const m of MEDAN) {
    const v = d[m.nama] ?? m.lalai;
    if (!m.sentiasa && (kosong(v) || sama(v, m.lalai))) continue;
    if (m.perlu && kosong(d[m.perlu])) continue;
    fm[m.nama] = jenis(m).keFm ? jenis(m).keFm(v) : v;
  }
  return fm;
}

// Badan PUT dari editor -> medan yang sah sahaja
export function dariEditor(b) {
  const f = {};
  for (const m of MEDAN) {
    if (!m.editor || !(m.nama in b)) continue;
    const v = jenis(m).sah(b[m.nama], m);
    if (v !== undefined) f[m.nama] = v;
  }
  return f;
}
