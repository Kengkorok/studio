// Draf disimpan dalam SQLite (node:sqlite, tiada pakej tambahan).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { lajur, encodeMedan, decodeMedan } from './fields.js';

import { DATA_DIR } from './config.js';

export { DATA_DIR };
mkdirSync(join(DATA_DIR, 'uploads'), { recursive: true });

export const db = new DatabaseSync(join(DATA_DIR, 'studio.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS drafts (
    id           TEXT PRIMARY KEY,
    path         TEXT,              -- fail dalam repo kalau dah pernah terbit
    title        TEXT NOT NULL DEFAULT '',
    slug         TEXT NOT NULL DEFAULT '',
    slug_locked  INTEGER NOT NULL DEFAULT 0,
    date         TEXT NOT NULL,
    description  TEXT NOT NULL DEFAULT '',
    tags         TEXT NOT NULL DEFAULT '[]',
    image        TEXT NOT NULL DEFAULT '',
    image_alt    TEXT NOT NULL DEFAULT '',
    cover        INTEGER NOT NULL DEFAULT 1,
    komen        INTEGER NOT NULL DEFAULT 1,
    og_auto      INTEGER NOT NULL DEFAULT 0,
    body         TEXT NOT NULL DEFAULT '',
    dirty        INTEGER NOT NULL DEFAULT 1,  -- ada perubahan belum terbit
    updated_at   TEXT NOT NULL,
    published_at TEXT
  );
  CREATE UNIQUE INDEX IF NOT EXISTS drafts_path ON drafts(path) WHERE path IS NOT NULL;
`);

// Lajur yang ditambah selepas versi pertama: medan post dari fields.js, plus lajur lama untuk migrasi sumber
const cols = new Set(db.prepare('PRAGMA table_info(drafts)').all().map((c) => c.name));
for (const [name, def] of [
  ...lajur(),
  ['sumber_url', "TEXT NOT NULL DEFAULT ''"],
  ['sumber_title', "TEXT NOT NULL DEFAULT ''"],
  ['ai_prompts', "TEXT NOT NULL DEFAULT '{}'"], // { 'ai-xxxx.webp': { prompt, nisbah } } untuk Jana semula
]) if (!cols.has(name)) db.exec(`ALTER TABLE drafts ADD COLUMN ${name} ${def}`);
// Pindah sumber tunggal lama ke senarai (lajur lama dikosongkan supaya tak dipindah semula)
db.exec(`UPDATE drafts SET sumber = json_array(json_object('url', sumber_url, 'title', sumber_title)), sumber_url = '', sumber_title = ''
  WHERE sumber_url != ''`);

// Lajur draf yang bukan medan post (medan post datang dari fields.js)
const DALAMAN = { path: 'teks', slug: 'teks', slug_locked: 'bool', date: 'teks', body: 'teks', dirty: 'bool', published_at: 'teks', ai_prompts: 'json' };
const now = () => new Date().toISOString();

function decode(row) {
  if (!row) return null;
  const d = decodeMedan(row, { ...row });
  if ('slug_locked' in row) d.slug_locked = !!row.slug_locked;
  if ('dirty' in row) d.dirty = !!row.dirty;
  if ('ai_prompts' in row) d.ai_prompts = JSON.parse(row.ai_prompts || '{}');
  return d;
}

function encode(d) {
  const out = encodeMedan(d);
  for (const [k, t] of Object.entries(DALAMAN)) {
    if (!(k in d)) continue;
    out[k] = t === 'bool' ? Number(!!d[k]) : t === 'json' ? JSON.stringify(d[k] || {}) : d[k];
  }
  return out;
}

export function listDrafts() {
  return db.prepare('SELECT id, path, title, slug, date, tags, dirty, author, updated_at, published_at FROM drafts ORDER BY updated_at DESC')
    .all().map(decode);
}

export function getDraft(id) {
  return decode(db.prepare('SELECT * FROM drafts WHERE id = ?').get(id));
}

export function getDraftByPath(path) {
  return decode(db.prepare('SELECT * FROM drafts WHERE path = ?').get(path));
}

export function createDraft(fields) {
  const id = randomUUID();
  const row = { id, ...encode(fields), updated_at: now() };
  const keys = Object.keys(row);
  db.prepare(`INSERT INTO drafts (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...keys.map((k) => row[k]));
  return getDraft(id);
}

export function updateDraft(id, fields) {
  const row = { ...encode(fields), updated_at: now() };
  const keys = Object.keys(row);
  db.prepare(`UPDATE drafts SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map((k) => row[k]), id);
  return getDraft(id);
}

// Draf lain yang dah terbit dan dipin (untuk dinyahpin bila satu post baru dipin)
export function draftDipin(kecuali) {
  return db.prepare('SELECT id, path FROM drafts WHERE pin = 1 AND path IS NOT NULL AND id != ?').all(kecuali);
}

export function deleteDraft(id) {
  db.prepare('DELETE FROM drafts WHERE id = ?').run(id);
}
