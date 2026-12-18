import * as THREE from 'three';
import gsap from 'gsap';
import { FONT, MAGENTA, liveCanvas, makeCanvas, canvasTexture, std, glow, roundRect, wrapText, rand } from './util.js';
import { prettyDate } from './data.js';

const COLORS = { filled: 0x35e0a0, current: 0xffd34d, empty: 0x8892a6, future: 0xff9d2e };
const CARD_W = 1.6, CARD_H = 1.06, GAP = 0.16;

const READ_KEY = 'ymhs-news-read';
export const readSet = new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]'));
export function markRead(id) {
  readSet.add(id);
  localStorage.setItem(READ_KEY, JSON.stringify([...readSet]));
}

export class CapsuleHall {
  constructor(app) {
    this.app = app;
    this.group = new THREE.Group();
    app.scene.add(this.group);
    this.entities = new Map();
    this.myClickables = [];
    this.selected = null;
    this.page = 0;
    this.cards = [];
    this.board = new THREE.Group();
    app.scene.add(this.board);
    this.R = 12;

    this.geo = {
      ped: new THREE.CylinderGeometry(0.85, 1.05, 0.6, 32),
      ring: new THREE.TorusGeometry(0.8, 0.05, 8, 48),
      bottom: new THREE.SphereGeometry(0.6, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      top: new THREE.SphereGeometry(0.6, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      glass: new THREE.CylinderGeometry(0.6, 0.6, 1.6, 32, 1, true),
      band: new THREE.TorusGeometry(0.61, 0.05, 10, 40),
      roll: new THREE.CylinderGeometry(0.075, 0.075, 1.05, 12),
      core: new THREE.SphereGeometry(0.16, 16, 12),
      beam: new THREE.CylinderGeometry(0.5, 0.62, 5, 32, 1, true),
      hit: new THREE.CylinderGeometry(1.1, 1.1, 4.2, 12),
      card: new THREE.BoxGeometry(CARD_W, CARD_H, 0.03),
      shackle: new THREE.TorusGeometry(0.1, 0.025, 8, 16, Math.PI),
    };
    this.mat = {
      ped: std(0x262c3d, { metalness: 0.7, roughness: 0.35 }),
      metal: std(0xc9ccd4, { metalness: 1, roughness: 0.22 }),
      roll: std(0xf1e8d0, { roughness: 0.9 }),
      hidden: new THREE.MeshBasicMaterial({ visible: false }),
      cardEdge: std(0xe6dcc2),
    };
    this.backTex = this.makeBackTexture();
    this.mat.cardBack = new THREE.MeshStandardMaterial({ map: this.backTex, roughness: 0.85 });
  }

  // ------------------------------------------------------------ 建立
  build(capsules) {
    const app = this.app;
    if (this.selected) this.close(false);
    this.group.clear();
    app.clickables = app.clickables.filter((o) => !this.myClickables.includes(o));
    this.myClickables = [];
    this.entities.clear();

    const n = capsules.length;
    this.R = Math.max(11, (n * 2.9) / (Math.PI * 2));
    let idx0 = capsules.findIndex((c) => c.status === 'current');
    if (idx0 < 0) idx0 = capsules.findIndex((c) => c.status === 'future') - 1;
    const step = (Math.PI * 2) / n;

    const floorRing = new THREE.Mesh(new THREE.RingGeometry(this.R - 1.35, this.R - 1.2, 160), glow(MAGENTA, 0.6));
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.02;
    this.group.add(floorRing);
    const outer = new THREE.Mesh(new THREE.RingGeometry(this.R + 1.2, this.R + 1.28, 160), glow(0x4fd1ff, 0.35));
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = 0.02;
    this.group.add(outer);

    capsules.forEach((c, i) => {
      const a = (i - idx0) * step;
      const e = this.makeCapsule(c, a, i);
      this.entities.set(c.year, e);
    });
  }

  makeCapsule(c, angle, i) {
    const app = this.app;
    const color = COLORS[c.status];
    const future = c.status === 'future';
    const g = new THREE.Group();
    const dir = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    g.position.copy(dir).multiplyScalar(this.R);
    g.rotation.y = angle;
    this.group.add(g);

    const ped = new THREE.Mesh(this.geo.ped, this.mat.ped);
    ped.position.y = 0.3;
    ped.castShadow = ped.receiveShadow = true;
    g.add(ped);
    const ringMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 });
    const ring = new THREE.Mesh(this.geo.ring, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.62;
    g.add(ring);

    const inner = new THREE.Group();
    g.add(inner);
    const bottom = new THREE.Mesh(this.geo.bottom, this.mat.metal);
    bottom.position.y = 1.2;
    bottom.castShadow = true;
    inner.add(bottom);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: future ? 0x8a8fff : 0xd6ecff,
      transparent: true,
      opacity: future ? 0.62 : 0.26,
      roughness: future ? 0.45 : 0.04,
      metalness: 0,
      clearcoat: 1,
      depthWrite: false,
      emissive: future ? 0x2a1f66 : 0x000000,
      side: THREE.DoubleSide,
    });
    const glass = new THREE.Mesh(this.geo.glass, glassMat);
    glass.position.y = 2.0;
    glass.renderOrder = 2;
    inner.add(glass);
    for (const y of [1.2, 2.8]) {
      const b = new THREE.Mesh(this.geo.band, this.mat.metal);
      b.rotation.x = Math.PI / 2;
      b.position.y = y;
      inner.add(b);
    }
    // 蓋子（鉸鏈在外側）
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 2.8, 0.6);
    inner.add(lidPivot);
    const lid = new THREE.Mesh(this.geo.top, this.mat.metal);
    lid.position.z = -0.6;
    lid.castShadow = true;
    lidPivot.add(lid);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), ringMat);
    knob.position.set(0, 0.6, -0.6);
    lidPivot.add(knob);

    // 內容物：捲起的剪報
    const papers = new THREE.Group();
    inner.add(papers);
    const k = Math.min(c.items.length, 7);
    for (let j = 0; j < k; j++) {
      const r = new THREE.Mesh(this.geo.roll, this.mat.roll);
      const aa = (j / Math.max(1, k)) * Math.PI * 2;
      r.position.set(Math.cos(aa) * (k > 1 ? 0.3 : 0), 1.85, Math.sin(aa) * (k > 1 ? 0.3 : 0));
      r.rotation.set(rand(-0.15, 0.15), 0, rand(-0.15, 0.15));
      papers.add(r);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 16), std(MAGENTA));
      tie.rotation.x = Math.PI / 2;
      tie.position.copy(r.position);
      papers.add(tie);
    }
    const core = new THREE.Mesh(this.geo.core, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
    core.position.y = 1.4;
    inner.add(core);

    // 未來膠囊：鎖環＋掛鎖
    let lock = null;
    if (future) {
      lock = new THREE.Group();
      const lr = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 8, 48), new THREE.MeshStandardMaterial({ color: 0xff9d2e, emissive: 0xff7a00, emissiveIntensity: 0.9, metalness: 0.6 }));
      lr.rotation.x = Math.PI / 2;
      lock.add(lr);
      const lr2 = lr.clone();
      lr2.rotation.x = Math.PI / 2 + 0.5;
      lr2.scale.setScalar(1.02);
      lock.add(lr2);
      const pad = new THREE.Group();
      const bodyM = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.1), std(0xd9a21e, { metalness: 0.9, roughness: 0.25 }));
      pad.add(bodyM);
      const sh = new THREE.Mesh(this.geo.shackle, std(0xbfc3cc, { metalness: 1, roughness: 0.2 }));
      sh.position.y = 0.12;
      pad.add(sh);
      pad.position.set(0, -0.15, -0.74);
      pad.rotation.y = Math.PI;
      lock.add(pad);
      lock.position.y = 2.0;
      inner.add(lock);
    }

    // 光束（開啟時）
    const beam = new THREE.Mesh(this.geo.beam, glow(color, 0.0));
    beam.position.y = 2.8 + 2.5;
    beam.scale.y = 0.01;
    inner.add(beam);

    // 標籤（Sprite 永遠面向鏡頭）
    const label = liveCanvas(512, 256, (gg, w, h) => this.drawLabel(gg, w, h, c));
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: label.tex, transparent: true, depthWrite: false }));
    sprite.scale.set(1.9, 0.95, 1);
    sprite.position.y = 4.35;
    sprite.renderOrder = 5;
    g.add(sprite);

    // 點擊區
    const hit = new THREE.Mesh(this.geo.hit, this.mat.hidden);
    hit.position.y = 2.1;
    g.add(hit);

    const tip = future ? `${c.year} 年膠囊（封存中）` : `${c.year} 年膠囊：${c.items.length} 則剪報`;
    g.userData.tip = tip;
    g.userData.onClick = () => this.select(c);
    g.userData.onHover = (on) => {
      gsap.to(inner.scale, { x: on ? 1.08 : 1, y: on ? 1.08 : 1, z: on ? 1.08 : 1, duration: 0.25 });
      ringMat.emissiveIntensity = on ? 2 : 0.9;
    };
    app.clickables.push(g);
    this.myClickables.push(g);

    return { c, g, inner, lidPivot, papers, core, lock, beam, sprite, glassMat, ringMat, angle, dir, phase: i * 0.7 };
  }

  drawLabel(g, w, h, c) {
    const col = '#' + new THREE.Color(COLORS[c.status]).getHexString();
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(8,12,28,0.82)';
    roundRect(g, 8, 8, w - 16, h - 16, 36);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = col;
    g.stroke();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 112px ${FONT}`;
    g.fillText(c.year, w / 2, 100);
    g.font = `600 40px ${FONT}`;
    g.fillStyle = col;
    const sub = {
      filled: `${c.items.length} 則剪報`,
      current: `${c.items.length} 則 · 收錄中`,
      empty: '尚無剪報',
      future: '🔒 封存待啟',
    }[c.status];
    g.fillText(sub, w / 2, 190);
  }

  makeBackTexture() {
    const c = makeCanvas(512, 340);
    const g = c.getContext('2d');
    g.fillStyle = '#efe7d2';
    g.fillRect(0, 0, 512, 340);
    g.globalAlpha = 0.9;
    g.drawImage(this.app.emblemCut, 186, 70, 140, 140);
    g.globalAlpha = 1;
    g.fillStyle = '#8a1450';
    g.font = `800 34px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('梅高新聞時光膠囊', 256, 260);
    return canvasTexture(c);
  }

  makeCardTexture(item, idx, total) {
    const c = makeCanvas(512, 340);
    const g = c.getContext('2d');
    g.fillStyle = '#f6f0de';
    g.fillRect(0, 0, 512, 340);
    // 紙紋
    g.globalAlpha = 0.05;
    for (let i = 0; i < 60; i++) { g.fillStyle = '#000'; g.fillRect(Math.random() * 512, Math.random() * 340, 2, 2); }
    g.globalAlpha = 1;
    g.fillStyle = '#d8177e';
    g.fillRect(0, 0, 512, 58);
    g.drawImage(this.app.emblemCut, 10, 5, 48, 48);
    g.fillStyle = '#fff';
    g.font = `800 28px ${FONT}`;
    g.textBaseline = 'middle';
    g.fillText('梅高新聞剪報', 66, 30);
    g.textAlign = 'right';
    g.font = `700 26px ${FONT}`;
    g.fillText(prettyDate(item.date), 498, 30);
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = '#1b1b1b';
    g.font = `800 42px ${FONT}`;
    wrapText(g, item.title, 22, 80, 468, 52, 4);
    g.fillStyle = '#7a6f5a';
    g.font = `500 21px ${FONT}`;
    g.fillText(`${item.year} 年 · 第 ${idx + 1}/${total} 則`, 22, 300);
    g.textAlign = 'right';
    g.fillStyle = '#d8177e';
    g.font = `700 22px ${FONT}`;
    g.fillText(`閱讀 ${item.kind || 'PDF'} ▶`, 492, 300);
    if (readSet.has(item.id)) {
      g.save();
      g.translate(420, 250);
      g.rotate(-0.25);
      g.strokeStyle = 'rgba(200,30,60,0.75)';
      g.lineWidth = 4;
      g.strokeRect(-48, -22, 96, 44);
      g.fillStyle = 'rgba(200,30,60,0.75)';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `800 26px ${FONT}`;
      g.fillText('已閱讀', 0, 1);
      g.restore();
    }
    return canvasTexture(c);
  }

  // ------------------------------------------------------------ 互動
  selectYear(year, item = null) {
    const e = this.entities.get(year);
    if (!e) return;
    if (this.selected === e.c) {
      if (item) this.openItem(item);
      return;
    }
    this.select(e.c, item);
  }

  select(c, item = null) {
    const app = this.app;
    if (this.selected === c) return;
    if (this.selected) this.close(false);
    const e = this.entities.get(c.year);
    this.selected = c;
    app.selectedYear = c.year;
    app.focus = true;
    app.robot.aim(e.angle);
    app.sfx.click();

    if (c.status === 'future') {
      app.sfx.locked();
      gsap.fromTo(e.inner.rotation, { z: -0.07 }, { z: 0.07, duration: 0.06, repeat: 7, yoyo: true, onComplete: () => (e.inner.rotation.z = 0) });
      if (e.lock) gsap.fromTo(e.lock.scale, { x: 1.15, y: 1.15, z: 1.15 }, { x: 1, y: 1, z: 1, duration: 0.6, ease: 'elastic.out(1,0.4)' });
      app.ui.openFuture(c);
      const center = e.g.position.clone().add(new THREE.Vector3(0, 2.4, 0));
      const pos = center.clone().addScaledVector(e.dir, -9).add(new THREE.Vector3(0, 1.4, 0));
      app.flyTo(pos, center, 1.4);
      return;
    }

    // 開蓋、光束、剪報升起
    app.sfx.open();
    gsap.to(e.lidPivot.rotation, { x: 1.95, duration: 0.9, ease: 'back.out(1.6)' });
    gsap.to(e.beam.scale, { y: 1, duration: 0.8, delay: 0.3 });
    gsap.to(e.beam.material, { opacity: 0.22, duration: 0.8, delay: 0.3 });
    gsap.to(e.papers.position, { y: 0.55, duration: 1, delay: 0.25, ease: 'power2.out' });
    gsap.to(e.sprite.material, { opacity: 0, duration: 0.3 });
    app.ui.openYear(c);
    const size = app.pageSize();
    const p = item ? Math.floor(Math.max(0, c.items.indexOf(item)) / size) : 0;
    this.showPage(p, 0.35);
    if (item) setTimeout(() => this.openItem(item), 1400);
  }

  close(goHome = true) {
    const app = this.app;
    const c = this.selected;
    if (!c) { if (goHome) app.home(); return; }
    const e = this.entities.get(c.year);
    this.selected = null;
    app.selectedYear = null;
    app.focus = false;
    app.robot.rest();
    this.retractCards();
    if (e) {
      gsap.to(e.lidPivot.rotation, { x: 0, duration: 0.6, delay: 0.25, ease: 'power2.in' });
      gsap.to(e.beam.scale, { y: 0.01, duration: 0.5 });
      gsap.to(e.beam.material, { opacity: 0, duration: 0.5 });
      gsap.to(e.papers.position, { y: 0, duration: 0.6 });
      gsap.to(e.sprite.material, { opacity: 1, duration: 0.5, delay: 0.4 });
    }
    app.sfx.close();
    app.ui.closeYear();
    if (goHome) app.home();
  }

  retractCards() {
    const old = this.cards;
    this.cards = [];
    const app = this.app;
    app.clickables = app.clickables.filter((o) => !old.includes(o));
    old.forEach((m, i) => {
      gsap.killTweensOf(m.position);
      gsap.killTweensOf(m.scale);
      const to = m.userData.home;
      gsap.to(m.position, { x: to.x, y: to.y, z: to.z, duration: 0.45, delay: i * 0.02, ease: 'power2.in' });
      gsap.to(m.scale, {
        x: 0.05, y: 0.05, z: 0.05, duration: 0.45, delay: i * 0.02,
        onComplete: () => {
          this.board.remove(m);
          m.material[4].map?.dispose();
          m.material[4].dispose();
        },
      });
    });
  }

  pageCount() {
    const c = this.selected;
    if (!c) return 0;
    return Math.max(1, Math.ceil(c.items.length / this.app.pageSize()));
  }

  showPage(p, delay = 0) {
    const app = this.app;
    const c = this.selected;
    if (!c || c.status === 'future') return;
    const e = this.entities.get(c.year);
    const size = app.pageSize();
    const pages = this.pageCount();
    p = Math.max(0, Math.min(pages - 1, p));
    this.page = p;
    this.retractCards();

    const slice = c.items.slice(p * size, (p + 1) * size);
    const cols = size <= 6 ? 2 : 4;
    const rows = Math.max(1, Math.ceil(slice.length / cols));
    const usedCols = Math.min(cols, Math.max(1, slice.length));
    const gridW = usedCols * CARD_W + (usedCols - 1) * GAP;
    const gridH = rows * CARD_H + (rows - 1) * GAP;

    // 卡片板：在膠囊的內側上方，面向圓心
    const bottomY = 4.0;
    const center = e.g.position.clone().addScaledVector(e.dir, -1.3);
    center.y = bottomY + gridH / 2;
    this.board.position.copy(center);
    this.board.rotation.set(0, e.angle + Math.PI, 0);
    this.board.updateMatrixWorld(true);
    const mouth = e.g.position.clone();
    mouth.y = 3.0;
    const home = this.board.worldToLocal(mouth.clone());

    slice.forEach((item, k) => {
      const idx = p * size + k;
      const col = k % cols, row = Math.floor(k / cols);
      const x = -gridW / 2 + CARD_W / 2 + col * (CARD_W + GAP);
      const y = gridH / 2 - CARD_H / 2 - row * (CARD_H + GAP);
      const z = 0.07 * x * x;
      const tex = this.makeCardTexture(item, idx, c.items.length);
      const front = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18 });
      const m = new THREE.Mesh(this.geo.card, [this.mat.cardEdge, this.mat.cardEdge, this.mat.cardEdge, this.mat.cardEdge, front, this.mat.cardBack]);
      m.castShadow = true;
      m.position.copy(home);
      m.scale.setScalar(0.05);
      m.rotation.set(0, -Math.atan(0.14 * x) + Math.PI, 0);
      m.userData.home = home.clone();
      m.userData.target = new THREE.Vector3(x, y, z);
      m.userData.item = item;
      m.userData.tip = `${prettyDate(item.date)}｜${item.title}`;
      m.userData.onClick = () => this.clickCard(m);
      m.userData.onHover = (on) => gsap.to(m.position, { z: z + (on ? 0.25 : 0), duration: 0.2 });
      this.board.add(m);
      this.cards.push(m);
      app.clickables.push(m);
      const d = delay + 0.15 + k * 0.06;
      gsap.to(m.position, { x, y, z, duration: 0.8, delay: d, ease: 'back.out(1.3)' });
      gsap.to(m.scale, { x: 1, y: 1, z: 1, duration: 0.6, delay: d });
      gsap.to(m.rotation, { y: -Math.atan(0.14 * x), duration: 0.9, delay: d, ease: 'power2.out', onStart: () => k % 3 === 0 && app.sfx.card() });
    });

    app.ui.setPage(p, pages, slice);
    this.fit(gridW, Math.max(gridH, 2.2), center, e.dir, slice.length === 0);
  }

  /** 讓鏡頭把整片卡片板框進可見區域 */
  fit(w, h, center, dir, empty = false) {
    const app = this.app;
    const cam = app.camera;
    const W = innerWidth, H = innerHeight;
    const ins = app.insets;
    const availW = Math.max(200, W - ins.right);
    const availH = Math.max(200, H - ins.bottom - ins.top);
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const dH = (h / 2 / t) * (H / availH);
    const dW = (w / 2 / (t * (W / H))) * (W / availW);
    let D = Math.max(dH, dW) * 1.1 + 0.6;
    const target = center.clone();
    if (empty) {
      target.y = 2.6;
      D = 8;
    }
    D = Math.min(D, this.R + 4);
    const pos = target.clone().addScaledVector(dir, -D);
    pos.y += 0.5;
    this.lastFit = { w, h, center: center.clone(), dir: dir.clone(), empty };
    app.flyTo(pos, target, 1.5);
  }

  refit() {
    if (this.lastFit && this.selected && this.selected.status !== 'future') {
      const f = this.lastFit;
      this.fit(f.w, f.h, f.center, f.dir, f.empty);
    }
  }

  clickCard(m) {
    const app = this.app;
    app.sfx.card();
    gsap.to(m.rotation, { y: m.rotation.y + Math.PI * 2, duration: 0.6, ease: 'power2.inOut' });
    gsap.fromTo(m.scale, { x: 1, y: 1 }, { x: 1.15, y: 1.15, duration: 0.3, yoyo: true, repeat: 1 });
    setTimeout(() => app.ui.openPdf(m.userData.item), 420);
  }

  /** 由搜尋、清單、頭條螢幕開啟某則剪報 */
  openItem(item) {
    const app = this.app;
    if (!this.selected || this.selected.year !== item.year) {
      this.selectYear(item.year, item);
      return;
    }
    const idx = this.selected.items.indexOf(item);
    const p = Math.floor(Math.max(0, idx) / app.pageSize());
    if (p !== this.page) this.showPage(p);
    const card = this.cards.find((m) => m.userData.item === item);
    if (card) this.clickCard(card);
    else app.ui.openPdf(item);
  }

  /** 讀完後刷新卡片上的「已閱讀」章 */
  refreshCard(item) {
    const m = this.cards.find((x) => x.userData.item === item);
    if (!m) return;
    const c = this.selected;
    const old = m.material[4].map;
    m.material[4].map = this.makeCardTexture(item, c.items.indexOf(item), c.items.length);
    m.material[4].emissiveMap = m.material[4].map;
    m.material[4].needsUpdate = true;
    old.dispose();
  }

  update(dt, t) {
    for (const e of this.entities.values()) {
      e.inner.position.y = Math.sin(t * 1.1 + e.phase) * 0.06;
      e.core.material.opacity = 0.55 + Math.sin(t * 2.2 + e.phase) * 0.3;
      if (e.lock) e.lock.rotation.y += dt * 0.6;
      if (e.beam.scale.y > 0.02) e.beam.rotation.y += dt;
    }
    for (const m of this.cards) m.position.y += Math.sin(t * 1.5 + m.userData.target.x) * 0.0008;
  }
}
