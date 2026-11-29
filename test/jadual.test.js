import './sedia.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { julatGrid, keAcara } from '../server/jadual.js';

test('julatGrid mula Isnin dan tamat Ahad', () => {
  assert.deepEqual(julatGrid('2026-11'), { dari: '2026-10-26', hingga: '2026-12-06' }); // 1 Nov 2026 hari Ahad
  assert.deepEqual(julatGrid('2026-06'), { dari: '2026-06-01', hingga: '2026-07-05' }); // 1 Jun 2026 hari Isnin
});

test('keAcara: TikTok/YouTube sahaja, satu acara setiap platform, sorok draf', () => {
  const post = {
    _id: 'p1', status: 'scheduled', content: 'Hai', scheduledFor: '2026-11-29T13:00:00Z',
    platforms: [{ platform: 'tiktok', scheduledFor: '2026-11-29T13:00:00Z' }, { platform: 'YouTube', scheduledFor: '2026-11-29T13:30:00Z' }, { platform: 'instagram' }],
  };
  const a = keAcara(post, (id) => (id === 'p1' ? { id: 3, tajuk: 'Idea' } : null));
  assert.deepEqual(a.map((x) => [x.platform, x.masa]), [['tiktok', '2026-11-29T13:00:00Z'], ['youtube', '2026-11-29T13:30:00Z']]);
  assert.equal(a[0].idea.id, 3);
  assert.deepEqual(keAcara({ ...post, status: 'draft' }), []);
  assert.deepEqual(keAcara({ ...post, status: 'cancelled' }), []);
});

test('keAcara guna masa terbit dan pautan bila dah terbit', () => {
  const [a] = keAcara({
    _id: 'p2', status: 'published', content: 'x',
    platforms: [{ platform: 'tiktok', scheduledFor: '2026-11-25T13:00:00Z', publishedAt: '2026-11-25T13:00:05Z', platformPostUrl: 'https://www.tiktok.com/@a/video/1' }],
  });
  assert.equal(a.masa, '2026-11-25T13:00:05Z');
  assert.equal(a.url, 'https://www.tiktok.com/@a/video/1');
});
