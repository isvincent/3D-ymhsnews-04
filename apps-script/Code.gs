/**
 * 梅高新聞時光膠囊館：即時讀取雲端硬碟剪報清單
 *
 * 部署方式：
 * 1. 到 https://script.google.com 新增專案，把本檔內容貼上。
 * 2. 「部署」→「新增部署作業」→ 類型選「網頁應用程式」
 *    執行身分：我；誰可以存取：所有人。
 * 3. 複製網址（.../exec），貼到網站 src/config.js 的 liveUrl。
 *
 * 之後在雲端硬碟新增「2027年」等資料夾或剪報 PDF，網站會自動讀到（最多快取 10 分鐘）。
 */
const ROOT_ID = '13BCUSDr706Oahv922mA8EaUQfSoAPxsb';
const CACHE_SEC = 600;

function doGet(e) {
  const cache = CacheService.getScriptCache();
  const fresh = e && e.parameter && e.parameter.fresh;
  const hit = fresh ? null : cache.get('news');
  if (hit) return json_(hit);
  const text = JSON.stringify(build_());
  try { cache.put('news', text, CACHE_SEC); } catch (err) { /* 超過 100KB 時不快取 */ }
  return json_(text);
}

function json_(text) {
  return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON);
}

function build_() {
  const root = DriveApp.getFolderById(ROOT_ID);
  const years = [];
  const it = root.getFolders();
  while (it.hasNext()) {
    const f = it.next();
    const m = f.getName().match(/(\d{4})/);
    if (!m) continue;
    const items = [];
    collect_(f, items);
    years.push({ year: Number(m[1]), folderId: f.getId(), items: items });
  }
  years.sort(function (a, b) { return a.year - b.year; });
  return { generated: new Date().toISOString(), rootFolder: ROOT_ID, years: years };
}

function collect_(folder, items) {
  const files = folder.getFiles();
  while (files.hasNext()) {
    const f = files.next();
    items.push({ id: f.getId(), name: f.getName(), mime: f.getMimeType() });
  }
  const subs = folder.getFolders();
  while (subs.hasNext()) collect_(subs.next(), items);
}
