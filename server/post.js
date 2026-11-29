// Tukar antara draf Studio dan fail post Jekyll (_posts/TARIKH-slug.html).
import YAML from 'yaml';
import { marked } from 'marked';

import { slugify, cleanSumber } from './teks.js';
import { AUTHORS, dariFrontMatter, keFrontMatter } from './fields.js';

export { slugify, cleanSumber, AUTHORS };

const FM_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export function todayKL() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
}

// "_posts/2026-10-28-hello-world.md" -> { date, slug, ext }
export function parsePath(path) {
  const m = /^_posts\/(\d{4}-\d{2}-\d{2})-(.+)\.(md|markdown|html)$/.exec(path);
  return m && { date: m[1], slug: m[2], ext: m[3] };
}

// Fail post dari repo -> medan draf
export function fromFile(path, text) {
  const info = parsePath(path) || {};
  const m = FM_RE.exec(text);
  const fm = (m && YAML.parse(m[1])) || {};
  let body = m ? text.slice(m[0].length) : text;
  body = body.replace(/^\s*\{%-?\s*raw\s*-?%\}\s*/, '').replace(/\s*\{%-?\s*endraw\s*-?%\}\s*$/, '');
  if (info.ext !== 'html') body = marked.parse(body, { gfm: true });
  return {
    ...dariFrontMatter(fm),
    slug: info.slug || slugify(fm.title),
    date: info.date || todayKL(),
    body: body.trim(),
  };
}

// Medan draf -> kandungan fail .html untuk Jekyll
export function toFile(d) {
  const fm = keFrontMatter(d);
  const yaml = YAML.stringify(fm, { lineWidth: 0, flowCollectionPadding: false }).trimEnd();
  // {% raw %} supaya teks macam {{ ini }} dalam post tak diproses oleh Liquid
  return `---\n${yaml}\n---\n{% raw %}\n${d.body.trim()}\n{% endraw %}\n`;
}

export function postPath(d) {
  return `_posts/${d.date}-${d.slug}.html`;
}

export function postUrl(d) {
  return `/blog/${d.slug}/`;
}

// Kemaskan HTML editor supaya senang dibaca dalam mod </> dan dalam git diff
export function prettyHtml(html) {
  return String(html || '')
    // Jadual dari editor: buang colgroup dan min-width yang Tiptap tambah, CSS blog dah urus lebar
    .replace(/<colgroup>[\s\S]*?<\/colgroup>/g, '')
    .replace(/<table style="min-width: \d+px;?">/g, '<table>')
    .replace(/>\s*(<(?:p|h[1-6]|ul|ol|li|blockquote|pre|hr|figure|img|video|table|thead|tbody|tr|div)\b)/g, '>\n$1')
    .replace(/(<\/(?:ul|ol|blockquote|table|thead|tbody|figure|div)>)/g, '\n$1')
    .replace(/\n{2,}/g, '\n')
    .trim();
}
