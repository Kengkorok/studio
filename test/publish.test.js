import './sedia.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { semak, bina, buangPin, assetDir } from '../server/publish.js';

const sharp = createRequire(import.meta.url)('sharp');
const gambar = (w, h) => sharp({ create: { width: w, height: h, channels: 3, background: '#9E4A2F' } }).webp().toBuffer();
const asas = { id: '11111111-2222-3333-4444-555555555555', title: 'Post', slug: 'post', date: '2026-11-29', tags: ['ai'], cover: true, og_auto: false, pin: false, komen: true, author: 'safwan', sumber: [] };

test('semak tolak draf tak lengkap', () => {
  assert.equal(semak({ ...asas, title: ' ', body: '<p>x</p>' }), 'Isi tajuk dulu.');
  assert.equal(semak({ ...asas, body: '<p></p>' }), 'Isi post masih kosong.');
  assert.equal(semak({ ...asas, body: '<img src="/a.webp">' }), null);
  assert.equal(semak({ ...asas, date: '29-11-2026', body: '<p>x</p>' }), 'Tarikh tak sah.');
});

test('bina tulis semula /uploads, jana thumbnail dan saiz gambar', async () => {
  const u = `/uploads/${asas.id}`;
  const d = { ...asas, image: `${u}/cover-ai-aaaaaa.webp`, body: `<p>Hai</p><img src="${u}/ai-bbbbbb.webp" alt="a"><div data-ai-pending="x"></div><p></p>` };
  const fail = { 'cover-ai-aaaaaa.webp': await gambar(1600, 838), 'ai-bbbbbb.webp': await gambar(640, 360) };
  const h = await bina(d, { bacaUpload: async (n) => fail[n], bacaAset: async () => null });
  const dir = assetDir(d);
  assert.equal(h.path, '_posts/2026-11-29-post.html');
  assert.deepEqual(h.files.map((f) => f.path).sort(), [`${dir}/ai-bbbbbb.webp`, `${dir}/cover-ai-aaaaaa.webp`, h.files.find((f) => f.path.includes('thumb-')).path].sort());
  assert.match(h.medan.body, new RegExp(`<img src="/${dir}/ai-bbbbbb.webp" alt="a" width="640" height="360">`));
  assert.doesNotMatch(h.medan.body, /data-ai-pending|uploads/);
  assert.match(h.content, /^thumb: \/assets\/blog\/2026\/post\/thumb-[0-9a-f]{6}\.webp$/m);
  assert.deepEqual(h.deletes, []);
});

test('bina tanpa cover jana kad OG dan padam path lama bila slug bertukar', async () => {
  const h = await bina({ ...asas, image: '', body: '<p>x</p>', path: '_posts/2026-11-29-lama.html' }, { bacaUpload: async () => null, bacaAset: async () => null });
  assert.ok(h.files.some((f) => f.path.endsWith('/og.png')));
  assert.equal(h.medan.og_auto, true);
  assert.equal(h.medan.cover, false);
  assert.deepEqual(h.deletes, ['_posts/2026-11-29-lama.html']);
});

test('buangPin hanya sentuh front matter', () => {
  const asal = '---\ntitle: A\npin: true\ntags: [x]\n---\n{% raw %}\n<p>pin: true</p>\n{% endraw %}\n';
  assert.equal(buangPin(asal), '---\ntitle: A\ntags: [x]\n---\n{% raw %}\n<p>pin: true</p>\n{% endraw %}\n');
  assert.equal(buangPin('---\ntitle: B\n---\n<p>pin: true</p>\n'), '---\ntitle: B\n---\n<p>pin: true</p>\n');
});
