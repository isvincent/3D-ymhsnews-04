import { CONFIG } from './config.js';

// 解析「日期_主題.pdf」，也容忍 2026.9.11主題.pdf、20190319_主題.pdf 等寫法
export function parseName(name = '') {
  const base = name.replace(/\.[a-z0-9]{2,5}$/i, '').trim();
  let m = base.match(/^(\d{4})\s*[.\-_\/年]\s*(\d{1,2})\s*[.\-_\/月]\s*(\d{1,2})\s*日?\s*[_\s\-－—、.:：]*(.*)$/);
  if (!m) m = base.match(/^(\d{4})(\d{2})(\d{2})[_\s\-－—、.]*(.*)$/);
  if (!m) return { date: '', title: base };
  const [, y, mo, d, rest] = m;
  return {
    date: `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`,
    title: (rest || base).trim() || base,
  };
}

export function prettyDate(date) {
  if (!date) return '日期不詳';
  const [y, m, d] = date.split('-').map(Number);
  return `${y}.${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}`;
}

export const pdfPreviewUrl = (id) => `https://drive.google.com/file/d/${id}/preview`;
export const pdfViewUrl = (id) => `https://drive.google.com/file/d/${id}/view`;

async function fetchJson(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  return r.json();
}

export async function loadNews() {
  let raw = null;
  let source = 'local';
  if (CONFIG.liveUrl) {
    try {
      raw = await fetchJson(CONFIG.liveUrl, { cache: 'no-store' });
      source = 'live';
    } catch (e) {
      console.warn('即時資料讀取失敗，改用 news.json', e);
    }
  }
  if (!raw) raw = await fetchJson(CONFIG.dataUrl + '?t=' + Date.now(), { cache: 'no-cache' });
  return normalize(raw, source);
}

function normalize(raw, source) {
  const byYear = new Map();
  for (const y of raw.years || []) {
    const year = Number(y.year);
    if (!year) continue;
    const items = (y.items || [])
      .filter((it) => !it.mime || /pdf|image/.test(it.mime) || /\.(pdf|png|jpe?g)$/i.test(it.name || ''))
      .map((it) => {
        const p = parseName(it.name);
        const kind = /image/.test(it.mime || '') || /\.(png|jpe?g)$/i.test(it.name || '') ? '圖片' : 'PDF';
        return { id: it.id, name: it.name, date: it.date || p.date, title: it.title || p.title, year, kind };
      })
      .sort((a, b) => (a.date || '9').localeCompare(b.date || '9') || a.title.localeCompare(b.title, 'zh-Hant'));
    const prev = byYear.get(year);
    byYear.set(year, { year, folderId: y.folderId || prev?.folderId, items: [...(prev?.items || []), ...items] });
  }

  const nowYear = new Date().getFullYear();
  const dataYears = [...byYear.keys()];
  const minYear = dataYears.length ? Math.min(...dataYears) : nowYear;
  const maxYear = Math.max(nowYear, ...dataYears);

  const capsules = [];
  for (let yr = minYear; yr <= maxYear; yr++) {
    const y = byYear.get(yr) || { year: yr, items: [] };
    let status = y.items.length ? 'filled' : 'empty';
    if (yr === nowYear) status = 'current';
    capsules.push({ ...y, status });
  }
  for (let yr = maxYear + 1; yr <= maxYear + CONFIG.futureYears; yr++) {
    capsules.push({ year: yr, items: [], status: 'future' });
  }

  const all = capsules.flatMap((c) => c.items);
  return { capsules, all, nowYear, source, generated: raw.generated || '' };
}
