// Helper teks tulen yang dikongsi fail server (tiada import lain, selamat diimport dari mana-mana).

export function slugify(s) {
  return String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 80).replace(/-+$/g, '');
}

// Senarai sumber: link http(s) sahaja, maksimum 10
export function cleanSumber(list) {
  return (Array.isArray(list) ? list : [])
    .map((s) => ({ url: String(s?.url || '').trim().slice(0, 500), title: String(s?.title || '').trim().slice(0, 160) }))
    .filter((s) => /^https?:\/\/\S+$/.test(s.url))
    .slice(0, 10);
}
