import './sedia.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acaraBuffer, julatGrid, keAcara } from '../server/jadual.js';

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

test('acaraBuffer: status disamakan dengan Zernio, draf dan post dari app disorok', () => {
  const post = { id: 'b1', status: 'scheduled', via: 'buffer', text: ' Hai ', dueAt: '2026-12-28T12:30:00.000Z', sentAt: null, channelService: 'instagram', channel: { name: 'kengkorokk' }, externalLink: null, error: null };
  const [a] = acaraBuffer(post);
  assert.deepEqual([a.platform, a.masa, a.status, a.caption, a.akaun, a.url], ['instagram', '2026-12-28T12:30:00.000Z', 'scheduled', 'Hai', 'kengkorokk', '']);
  const [b] = acaraBuffer({ ...post, status: 'sent', sentAt: '2026-12-28T12:31:00.000Z', externalLink: 'https://www.instagram.com/reel/x' });
  assert.deepEqual([b.status, b.masa, b.url], ['published', '2026-12-28T12:31:00.000Z', 'https://www.instagram.com/reel/x']);
  const [c] = acaraBuffer({ ...post, status: 'error', error: { message: 'Token luput' } });
  assert.deepEqual([c.status, c.ralat], ['failed', 'Token luput']);
  assert.equal(acaraBuffer({ ...post, externalLink: 'javascript:alert(1)' })[0].url, '');
  assert.deepEqual(acaraBuffer({ ...post, status: 'draft' }), []);
  assert.deepEqual(acaraBuffer({ ...post, via: 'network', status: 'sent' }), []);
  assert.deepEqual(acaraBuffer({ ...post, channelService: 'linkedin' }), []);
});

test('preview: cover TikTok, thumbnail YouTube, gambar dan video Buffer, https sahaja', () => {
  const asas = { _id: 'p3', status: 'scheduled', scheduledFor: '2026-12-29T13:00:00Z' };
  const video = { type: 'video', url: 'https://m/v.mp4', thumbnail: 'https://m/t.jpg' };
  const [tt, yt] = keAcara({ ...asas, mediaItems: [video], platforms: [
    { platform: 'tiktok', platformSpecificData: { tiktokSettings: { videoCoverImageUrl: 'https://m/c.jpg' } } },
    { platform: 'youtube', platformSpecificData: { title: 'Tajuk' } }] });
  assert.deepEqual([tt.gambar, tt.video, tt.tajuk], ['https://m/c.jpg', 'https://m/v.mp4', '']);
  assert.deepEqual([yt.gambar, yt.tajuk], ['https://m/t.jpg', 'Tajuk']);
  const [tiada] = keAcara({ ...asas, platforms: [{ platform: 'tiktok' }] });
  assert.deepEqual([tiada.gambar, tiada.video], ['', '']);
  const b = { id: 'b', status: 'scheduled', dueAt: '2026-12-29T13:00:00Z', channelService: 'threads' };
  const [g] = acaraBuffer({ ...b, assets: [{ mimeType: 'image/png', source: 'https://b/g.png', thumbnail: '' }] });
  assert.deepEqual([g.gambar, g.video], ['https://b/g.png', '']);
  const [j] = acaraBuffer({ ...b, assets: [{ mimeType: 'video/mp4', source: 'javascript:1', thumbnail: 'http://b/t' }] });
  assert.deepEqual([j.gambar, j.video], ['', '']);
});
