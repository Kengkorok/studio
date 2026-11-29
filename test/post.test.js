import './sedia.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromFile, toFile, parsePath, slugify, cleanSumber } from '../server/post.js';
import { dariEditor, keFrontMatter, MEDAN } from '../server/fields.js';

test('slugify buang tanda dan aksara pelik', () => {
  assert.equal(slugify('Café & Kopi: Edisi 2!'), 'cafe-kopi-edisi-2');
  assert.equal(slugify(''), '');
  assert.ok(slugify('a'.repeat(200)).length <= 80);
});

test('parsePath baca tarikh, slug dan sambungan', () => {
  assert.deepEqual(parsePath('_posts/2026-11-01-kajian-kes.html'), { date: '2026-11-01', slug: 'kajian-kes', ext: 'html' });
  assert.equal(parsePath('posts/x.html'), null);
});

test('fromFile -> toFile kekalkan medan dan buang nilai lalai', () => {
  const asal = `---
title: 'Tajuk "petik"'
description: Ringkasan
tags: [ai, homelab]
image: /assets/a.webp
image_alt: Alt
cover: false
author: claudrok
sumber:
  url: https://contoh.com
  title: Contoh
komen: false
pin: true
---
{% raw %}
<p>Isi</p>
{% endraw %}
`;
  const d = fromFile('_posts/2026-11-01-tajuk.html', asal);
  assert.equal(d.title, 'Tajuk "petik"');
  assert.deepEqual(d.tags, ['ai', 'homelab']);
  assert.deepEqual(d.sumber, [{ url: 'https://contoh.com', title: 'Contoh' }]); // objek tunggal lama jadi senarai
  assert.equal(d.cover, false);
  assert.equal(d.pin, true);
  assert.equal(d.body, '<p>Isi</p>');
  const semula = fromFile('_posts/2026-11-01-tajuk.html', toFile(d));
  assert.deepEqual(semula, d);
});

test('keFrontMatter: perlu dan lalai', () => {
  const fm = keFrontMatter({ title: 'T', image: '', image_alt: 'alt tanpa imej', cover: false, komen: true, pin: false, author: 'safwan', tags: [] });
  assert.deepEqual(fm, { title: 'T' });
  const susunan = Object.keys(keFrontMatter({ title: 'T', pin: true, description: 'D', image: '/x.webp', thumb: '/t.webp' }));
  assert.deepEqual(susunan, ['title', 'description', 'image', 'thumb', 'pin']);
});

test('dariEditor tolak input tak sah', () => {
  const f = dariEditor({ pin: 'ya', komen: false, author: 'orang-lain', tags: ['AI Baru', 'ai-baru', ''], og_auto: true, thumb: 'x', title: 7 });
  assert.deepEqual(f, { komen: false, tags: ['ai-baru'] });
});

test('setiap medan editor ada dalam front matter', () => {
  for (const m of MEDAN.filter((x) => x.editor)) assert.ok(m.nama in fromFile('_posts/2026-01-01-a.html', '---\ntitle: a\n---\n'), m.nama);
});

test('cleanSumber hanya link http(s), maks 10', () => {
  const s = cleanSumber([{ url: 'javascript:alert(1)' }, ...Array.from({ length: 12 }, (_, i) => ({ url: `https://a.com/${i}` }))]);
  assert.equal(s.length, 10);
  assert.ok(s.every((x) => x.url.startsWith('https://')));
});
