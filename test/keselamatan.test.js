import './sedia.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitize } from '../server/agent.js';
import { assertPublic } from '../server/net.js';

test('sanitize buang skrip, event dan URL javascript yang disamarkan', () => {
  for (const h of [
    '<a href="java&#115;cript:alert(1)">x</a>',
    '<a href="jav&#x09;ascript:alert(1)">x</a>',
    '<a href="javascript&colon;alert(1)">x</a>',
    '<a href=javascript:alert(1)>x</a>',
    '<a HREF=" data:text/html,x">x</a>',
  ]) assert.match(sanitize(h), /href="#"/i, h);
  assert.equal(sanitize('<p onclick="x()">t</p><script>alert(1)</script>'), '<p>t</p>');
  assert.equal(sanitize('<a href="https://a.com/?b=1&amp;c=2">ok</a>'), '<a href="https://a.com/?b=1&amp;c=2">ok</a>');
  assert.equal(sanitize('<img src="data:image/png;base64,AAA">'), '<img src="data:image/png;base64,AAA">');
});

test('assertPublic tolak alamat dalaman dan http', async () => {
  await assert.rejects(assertPublic('https://127.0.0.1/x'), /Alamat/);
  await assert.rejects(assertPublic('https://192.168.0.87:3005/'), /Alamat/);
  await assert.rejects(assertPublic('http://1.1.1.1/'), /https/);
  await assert.doesNotReject(assertPublic('http://1.1.1.1/', { http: true }));
});
