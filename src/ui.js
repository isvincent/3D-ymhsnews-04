import * as THREE from 'three';
import { prettyDate, pdfPreviewUrl, pdfViewUrl } from './data.js';
import { readSet, markRead } from './capsules.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class UI {
  constructor(app) {
    this.app = app;
    this.bubbles = [];
    this.year = null;
    this.pdfItem = null;
    this.sheetCollapsed = false;
    const v = new THREE.Vector3();
    this._v = v;

    $('#pClose').onclick = () => app.hall.close(true);
    $('#prev').onclick = () => app.hall.showPage(app.hall.page - 1);
    $('#next').onclick = () => app.hall.showPage(app.hall.page + 1);
    $('#pFilter').oninput = () => this.renderList();
    $('#pToggle').onclick = () => this.toggleSheet();
    $('#pdfClose').onclick = () => this.closePdf();
    $('#pdfPrev').onclick = () => this.stepPdf(-1);
    $('#pdfNext').onclick = () => this.stepPdf(1);
    $('#pdf').addEventListener('click', (e) => { if (e.target.id === 'pdf') this.closePdf(); });
    $('#help').addEventListener('click', (e) => { if (e.target.id === 'help' || e.target.dataset.close != null) $('#help').classList.remove('show'); });
    $('#pdfFrame').addEventListener('load', () => $('#pdf .spinner').classList.add('hide'));

    // 全站搜尋
    const q = $('#q');
    let timer = 0;
    q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => this.search(q.value), 120); });
    q.addEventListener('focus', () => q.value && this.search(q.value));
    document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.search')) $('#results').classList.remove('show'); });

    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if ($('#pdf').classList.contains('show')) this.closePdf();
      else if ($('#help').classList.contains('show')) $('#help').classList.remove('show');
      else if (app.hall.selected) app.hall.close(true);
    });
    addEventListener('resize', () => this.updateInsets());
  }

  setStats() {
    const d = this.app.data;
    const fut = d.capsules.filter((c) => c.status === 'future').length;
    $('#stat').textContent = `${d.capsules.filter((c) => c.items.length).length} 個年份 · ${d.all.length} 則剪報 · ${fut} 顆未來膠囊`;
  }

  // ------------------------------------------------------------ 年度面板
  openYear(c) {
    this.year = c;
    $('#pFilter').value = '';
    $('#pFilter').style.display = c.items.length > 6 ? '' : 'none';
    const label = { filled: '已收錄', current: '今年 · 持續收錄中', empty: '本年度尚無剪報' }[c.status];
    $('#pStatus').textContent = label;
    $('#pStatus').className = 'st-' + c.status;
    $('#pYear').textContent = `${c.year} 年時光膠囊`;
    const roc = c.year - 1911;
    $('#pInfo').innerHTML = c.items.length
      ? `民國 ${roc} 年 · 共 <b>${c.items.length}</b> 則新聞剪輯。點浮出的剪報卡片或下方清單，即可閱讀原件。`
      : `民國 ${roc} 年 · 這顆膠囊目前是空的。雲端硬碟「${c.year}年」資料夾放入剪報後，按衛星車同步即會出現。`;
    $('#panel').classList.add('show');
    $('#panel').classList.remove('future');
    this.sheetCollapsed = false;
    $('#panel').classList.remove('collapsed');
    this.renderList();
    this.updateInsets();
  }

  openFuture(c) {
    this.year = c;
    const now = new Date();
    const open = new Date(c.year, 0, 1);
    const days = Math.max(0, Math.ceil((open - now) / 86400000));
    $('#pStatus').textContent = '封存中';
    $('#pStatus').className = 'st-future';
    $('#pYear').textContent = `🔒 ${c.year} 年時光膠囊`;
    $('#pInfo').innerHTML =
      `這顆膠囊保留給 <b>${c.year} 年（民國 ${c.year - 1911} 年）</b>的梅高新聞。<br>` +
      `距離開啟還有 <b class="big">${days.toLocaleString()}</b> 天。<br><br>` +
      `到時只要在雲端硬碟新增「${c.year}年」資料夾並放入「日期_主題.pdf」，膠囊就會自動解鎖、裝進當年的剪報。`;
    $('#pFilter').style.display = 'none';
    $('#pList').innerHTML = '';
    $('#pageInfo').textContent = '';
    $('#prev').disabled = $('#next').disabled = true;
    $('#panel').classList.add('show', 'future');
    $('#panel').classList.remove('collapsed');
    this.updateInsets();
  }

  closeYear() {
    this.year = null;
    $('#panel').classList.remove('show', 'future');
    this.updateInsets();
  }

  toggleSheet() {
    this.sheetCollapsed = !this.sheetCollapsed;
    $('#panel').classList.toggle('collapsed', this.sheetCollapsed);
    this.updateInsets();
    this.app.hall.refit();
  }

  setPage(p, pages, slice) {
    $('#pageInfo').textContent = pages > 1 ? `第 ${p + 1} / ${pages} 頁` : '';
    $('#prev').disabled = p <= 0;
    $('#next').disabled = p >= pages - 1;
    $('.pager').style.display = pages > 1 ? '' : 'none';
    this.onPage = new Set(slice);
    this.renderList();
  }

  renderList() {
    const c = this.year;
    if (!c || c.status === 'future') return;
    const f = $('#pFilter').value.trim().toLowerCase();
    const list = $('#pList');
    const items = c.items.filter((it) => !f || it.title.toLowerCase().includes(f) || it.date.includes(f));
    list.innerHTML = items
      .map((it) => {
        const i = c.items.indexOf(it);
        const cls = [this.onPage?.has(it) ? 'on' : '', readSet.has(it.id) ? 'read' : ''].join(' ');
        return `<li class="${cls}" data-i="${i}"><time>${prettyDate(it.date)}</time><span>${esc(it.title)}</span>${it.kind === '圖片' ? '<em>圖</em>' : ''}</li>`;
      })
      .join('') || '<li class="none">沒有符合的剪報</li>';
    list.querySelectorAll('li[data-i]').forEach((li) => {
      li.onclick = () => this.app.hall.openItem(c.items[+li.dataset.i]);
    });
  }

  updateInsets() {
    const ins = this.app.insets;
    // 與 CSS 同一條件：直立的窄螢幕用底部面板，其餘用右側面板
    const sheet = matchMedia('(max-width: 760px) and (orientation: portrait)').matches;
    const open = $('#panel').classList.contains('show');
    ins.top = $('#topbar').offsetHeight;
    ins.right = open && !sheet ? $('#panel').offsetWidth + 16 : 0;
    ins.bottom = open && sheet ? (this.sheetCollapsed ? 96 : Math.round(innerHeight * 0.42)) : 0; // 對應 CSS 的 42dvh
    this.app.applyInsets();
  }

  // ------------------------------------------------------------ PDF
  openPdf(item) {
    this.pdfItem = item;
    $('#pdfDate').textContent = `${prettyDate(item.date)} · ${item.year} 年膠囊`;
    $('#pdfTitle').textContent = item.title;
    $('#pdfOpen').href = pdfViewUrl(item.id);
    const spin = $('#pdf .spinner');
    spin.classList.remove('hide');
    if (navigator.onLine) {
      spin.textContent = '剪報載入中…';
      $('#pdfFrame').src = pdfPreviewUrl(item.id);
    } else {
      spin.textContent = '目前離線，剪報原件存放在 Google 雲端硬碟，連線後即可閱讀。';
      $('#pdfFrame').src = 'about:blank';
    }
    $('#pdf').classList.add('show');
    const list = this.app.data.capsules.find((c) => c.year === item.year)?.items || [];
    const i = list.indexOf(item);
    $('#pdfPrev').disabled = i <= 0;
    $('#pdfNext').disabled = i < 0 || i >= list.length - 1;
    if (!readSet.has(item.id)) {
      markRead(item.id);
      this.app.hall.refreshCard(item);
      this.renderList();
    }
  }

  stepPdf(d) {
    const it = this.pdfItem;
    if (!it) return;
    const list = this.app.data.capsules.find((c) => c.year === it.year)?.items || [];
    const n = list[list.indexOf(it) + d];
    if (n) this.openPdf(n);
  }

  closePdf() {
    $('#pdf').classList.remove('show');
    $('#pdfFrame').src = 'about:blank';
    this.pdfItem = null;
  }

  // ------------------------------------------------------------ 搜尋
  search(text) {
    const box = $('#results');
    const t = text.trim().toLowerCase();
    if (!t) { box.classList.remove('show'); return; }
    const hits = this.app.data.all.filter((it) => it.title.toLowerCase().includes(t) || it.date.includes(t) || String(it.year) === t).slice(0, 40);
    box.innerHTML = hits.length
      ? hits.map((it, i) => `<button data-i="${i}"><time>${prettyDate(it.date)}</time>${esc(it.title)}</button>`).join('')
      : '<div class="none">找不到相關剪報</div>';
    box.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        box.classList.remove('show');
        $('#q').blur();
        this.app.hall.openItem(hits[+b.dataset.i]);
      };
    });
    box.classList.add('show');
  }

  // ------------------------------------------------------------ 提示
  toast(msg, ms = 3200) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this._toast);
    this._toast = setTimeout(() => el.classList.remove('show'), ms);
  }

  caption(text) {
    const el = $('#caption');
    el.textContent = text || '';
    el.classList.toggle('show', !!text);
  }

  tip(text, x, y) {
    const el = $('#tip');
    if (!text) { el.classList.remove('show'); return; }
    el.textContent = text;
    el.style.transform = `translate(${x + 14}px, ${y + 16}px)`;
    el.classList.add('show');
  }

  /** 3D 物件上方的對話泡泡 */
  bubble(obj, text, ms = 3800) {
    const old = this.bubbles.find((b) => b.obj === obj);
    if (old) this.removeBubble(old);
    const el = document.createElement('div');
    el.className = 'bubble';
    el.textContent = text;
    $('#bubbles').appendChild(el);
    const b = { obj, el, until: performance.now() + ms };
    this.bubbles.push(b);
    while (this.bubbles.length > 3) this.removeBubble(this.bubbles[0]);
  }

  removeBubble(b) {
    b.el.remove();
    this.bubbles = this.bubbles.filter((x) => x !== b);
  }

  update() {
    if (!this.bubbles.length) return;
    const cam = this.app.camera;
    const now = performance.now();
    for (const b of [...this.bubbles]) {
      if (now > b.until) { this.removeBubble(b); continue; }
      b.obj.getWorldPosition(this._v);
      this._v.y += 0.75;
      this._v.project(cam);
      const vis = this._v.z < 1 && Math.abs(this._v.x) < 1.2 && Math.abs(this._v.y) < 1.2;
      b.el.style.display = vis ? '' : 'none';
      const x = (this._v.x * 0.5 + 0.5) * innerWidth;
      const y = (-this._v.y * 0.5 + 0.5) * innerHeight;
      b.el.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)`;
    }
  }
}
