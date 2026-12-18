import * as THREE from 'three';
import { FONT, MAGENTA, liveCanvas, std, glow, shadowAll, roundRect, wrapText, rand, pick } from './util.js';
import { makePerson, walker, lineFor } from './people.js';
import { prettyDate } from './data.js';

/** 顯示器：mesh + 依 fps 重繪 */
function screen(app, w, h, pw, ph, draw, fps = 2) {
  const lc = liveCanvas(pw, ph);
  const mat = new THREE.MeshBasicMaterial({ map: lc.tex, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  let acc = 1e9;
  const api = {
    mesh, lc,
    force() { acc = 1e9; },
    update(dt, t) {
      acc += dt;
      if (acc >= 1 / fps) { acc = 0; draw(lc.g, pw, ph, t); lc.tex.needsUpdate = true; }
    },
  };
  app.updaters.push(api.update);
  return api;
}

function bezel(w, h, d = 0.12) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.18, d), std(0x15171d, { metalness: 0.6, roughness: 0.4 }));
  m.castShadow = true;
  return m;
}

function bg(g, w, h, top = '#0b1530', bot = '#050912') {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, top);
  gr.addColorStop(1, bot);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
}

function title(g, text, w, color = '#ff5fb0') {
  g.fillStyle = color;
  g.fillRect(0, 0, w, 46);
  g.fillStyle = '#fff';
  g.font = `700 26px ${FONT}`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(text, 16, 24);
}

export function buildStudio(app) {
  const { scene } = app;
  const S = new THREE.Group();
  scene.add(S);
  const people = [];
  const walkers = [];

  // ============ 主播台 ============
  const studio = new THREE.Group();
  studio.position.set(0, 0, -26);
  S.add(studio);

  const stage = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.4, 0.3, 64, 1, false, -1.2, 2.4), std(0x1c2233, { metalness: 0.4, roughness: 0.4 }));
  stage.position.y = 0.15;
  stage.receiveShadow = true;
  studio.add(stage);
  const stageEdge = new THREE.Mesh(new THREE.CylinderGeometry(9.42, 9.42, 0.05, 64, 1, true, -1.2, 2.4), glow(0xff4fa8, 0.9));
  stageEdge.position.y = 0.28;
  studio.add(stageEdge);

  const deskMat = std(0xf4f4f6, { roughness: 0.25, metalness: 0.2 });
  const deskFront = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 1.05, 48, 1, true, -0.75, 1.5), new THREE.MeshStandardMaterial({ color: 0x1e2742, metalness: 0.5, roughness: 0.3, side: THREE.DoubleSide }));
  deskFront.position.set(0, 0.82, -1.2);
  studio.add(deskFront);
  const deskTop = new THREE.Mesh(new THREE.RingGeometry(3.15, 4.3, 48, 1, -Math.PI / 2 - 0.78, 1.56), new THREE.MeshStandardMaterial({ color: 0xf4f4f6, roughness: 0.25, metalness: 0.2, side: THREE.DoubleSide }));
  deskTop.rotation.x = -Math.PI / 2;
  deskTop.position.set(0, 1.36, -1.2);
  studio.add(deskTop);
  const deskStrip = new THREE.Mesh(new THREE.CylinderGeometry(4.02, 4.02, 0.12, 48, 1, true, -0.75, 1.5), glow(0xff4fa8, 0.95));
  deskStrip.position.set(0, 0.42, -1.2);
  studio.add(deskStrip);
  // 桌前校徽
  const ecut = new THREE.CanvasTexture(app.emblemCut);
  ecut.colorSpace = THREE.SRGBColorSpace;
  const deskLogo = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), new THREE.MeshBasicMaterial({ map: ecut, transparent: true, toneMapped: false }));
  deskLogo.position.set(0, 0.88, 2.83);
  studio.add(deskLogo);
  shadowAll(studio, true, true);

  // 主播
  const anchor = makePerson({ seated: true, shirt: 0x26324f, tie: MAGENTA, skin: 0xf1c7a5, hair: 0x1a1210, badge: 0xffffff });
  anchor.root.position.set(0, 0.3, 1.6);
  studio.add(anchor.root);
  people.push(anchor);
  const chair = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, 0.15), std(0x111111));
  chair.position.set(0, 1.3, 1.25);
  studio.add(chair);
  app.clickable(anchor.root, '主播：點我播報一則新聞', () => {
    const line = lineFor(app, 'anchor');
    anchor.talk(4); anchor.wave(1.5);
    app.sfx.talk();
    app.audio.speak(line);
    app.ui.bubble(anchor.head, line, 5000);
  });

  // 桌上小物：筆電、咖啡杯、講稿
  const laptop = new THREE.Group();
  const lb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.42), std(0xb8bcc8, { metalness: 0.8, roughness: 0.3 }));
  laptop.add(lb);
  const ls = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.02), std(0xb8bcc8, { metalness: 0.8, roughness: 0.3 }));
  ls.position.set(0, 0.2, -0.2);
  ls.rotation.x = -0.2;
  laptop.add(ls);
  laptop.position.set(0.9, 1.44, 2.1);
  laptop.rotation.y = Math.PI;
  studio.add(laptop);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.16, 16), std(0xffffff));
  cup.position.set(-0.9, 1.5, 2.2);
  studio.add(cup);
  const script = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.42), std(0xf1ead6));
  script.position.set(-0.2, 1.43, 2.3);
  studio.add(script);

  // ============ 電視牆 ============
  const wallG = new THREE.Group();
  wallG.position.set(0, 0, -5.2);
  studio.add(wallG);
  const truss = new THREE.Mesh(new THREE.BoxGeometry(17.5, 7.2, 0.3), std(0x0e1018, { metalness: 0.6, roughness: 0.5 }));
  truss.position.set(0, 4.3, -0.3);
  wallG.add(truss);

  // 主螢幕：輪播頭條（點擊開啟那則剪報）
  let headIdx = 0;
  let headOrder = [];
  let current = null;
  const nextHeadline = () => {
    if (!headOrder.length || headIdx >= headOrder.length) {
      headOrder = [...app.data.all].sort(() => Math.random() - 0.5);
      headIdx = 0;
    }
    current = headOrder[headIdx++] || null;
  };
  nextHeadline();
  let headT = 0;
  const main = screen(app, 7.2, 4.05, 1280, 720, (g, w, h, t) => {
    bg(g, w, h, '#14244f', '#070b18');
    g.fillStyle = '#d8177e';
    g.fillRect(0, 0, w, 90);
    g.fillStyle = '#fff';
    g.font = `900 52px ${FONT}`;
    g.textBaseline = 'middle';
    g.fillText('梅高新聞 LIVE', 120, 47);
    g.drawImage(app.emblemCut, 24, 8, 76, 76);
    g.fillStyle = Math.sin(t * 4) > 0 ? '#ff3344' : '#7a1020';
    g.beginPath(); g.arc(w - 60, 45, 16, 0, 7); g.fill();
    g.fillStyle = '#fff';
    g.font = `700 30px ${FONT}`;
    g.textAlign = 'right';
    g.fillText('ON AIR', w - 90, 47);
    g.textAlign = 'left';
    if (current) {
      g.fillStyle = '#ffd34d';
      g.font = `800 64px ${FONT}`;
      g.fillText(prettyDate(current.date), 70, 190);
      g.fillStyle = '#ffffff';
      g.font = `800 66px ${FONT}`;
      g.textBaseline = 'top';
      wrapText(g, current.title, 70, 260, w - 140, 86, 4);
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.font = `500 30px ${FONT}`;
      g.fillText(`${current.year} 年時光膠囊 ｜ 點擊螢幕開啟剪報`, 70, h - 50);
      // 進度條
      g.fillStyle = 'rgba(255,255,255,0.15)';
      g.fillRect(0, h - 10, w, 10);
      g.fillStyle = '#ff5fb0';
      g.fillRect(0, h - 10, (w * headT) / 7, 10);
    }
  }, 12);
  main.mesh.position.set(0, 5.0, 0);
  wallG.add(bezel(7.2, 4.05).translateZ(-0.07).translateY(5.0));
  wallG.add(main.mesh);
  app.clickable(main.mesh, '頭條螢幕：點擊開啟這則剪報', () => current && app.openItem(current));
  app.updaters.push((dt) => {
    headT += dt;
    if (headT > 7) { headT = 0; nextHeadline(); }
  });

  // 左上：各年剪報數長條圖
  const chart = screen(app, 3.6, 2.0, 640, 360, (g, w, h) => {
    bg(g, w, h);
    title(g, '各年剪報數量', w, '#2a6fdb');
    const caps = app.data.capsules.filter((c) => c.status !== 'future');
    const max = Math.max(1, ...caps.map((c) => c.items.length));
    const bw = (w - 40) / caps.length;
    caps.forEach((c, i) => {
      const bh = ((h - 110) * c.items.length) / max;
      const sel = app.selectedYear === c.year;
      g.fillStyle = sel ? '#ffd34d' : c.items.length ? '#4fd1ff' : '#445';
      g.fillRect(20 + i * bw + 2, h - 40 - bh, bw - 4, bh);
      if (i % 2 === 0 || sel) {
        g.fillStyle = sel ? '#ffd34d' : '#9ab';
        g.font = `500 15px ${FONT}`;
        g.textAlign = 'center';
        g.fillText(String(c.year).slice(2), 20 + i * bw + bw / 2, h - 22);
      }
    });
    g.textAlign = 'left';
  }, 2);
  chart.mesh.position.set(-6.1, 6.1, 0);
  wallG.add(bezel(3.6, 2).translateX(-6.1).translateY(6.1).translateZ(-0.07), chart.mesh);
  app.clickable(chart.mesh, '統計圖', () => app.ui.toast(`典藏 ${app.data.capsules.filter((c) => c.items.length).length} 個年份、${app.data.all.length} 則剪報`));

  // 左下：儀表（剪報總數／年份／未來膠囊）
  const gaugeVals = [0, 0, 0];
  const gauge = screen(app, 3.6, 2.0, 640, 360, (g, w, h, t) => {
    bg(g, w, h, '#1c1030', '#08050f');
    title(g, '典藏儀表板', w, '#8a3ddb');
    const caps = app.data.capsules;
    const targets = [
      [app.data.all.length, Math.max(400, app.data.all.length * 1.3), '剪報總數'],
      [caps.filter((c) => c.items.length).length, caps.length, '已收錄年份'],
      [caps.filter((c) => c.status === 'future').length, 12, '未來膠囊'],
    ];
    targets.forEach(([v, max, label], i) => {
      gaugeVals[i] += (v - gaugeVals[i]) * 0.15;
      const cx = 110 + i * 210, cy = 230, r = 80;
      g.lineWidth = 14;
      g.strokeStyle = '#2a2240';
      g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.8, Math.PI * 2.2); g.stroke();
      const k = Math.min(1, gaugeVals[i] / max) + Math.sin(t * 3 + i) * 0.01;
      g.strokeStyle = ['#ff5fb0', '#4fd1ff', '#ffb02e'][i];
      g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * k)); g.stroke();
      const a = Math.PI * (0.8 + 1.4 * k);
      g.strokeStyle = '#fff'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (r - 18), cy + Math.sin(a) * (r - 18)); g.stroke();
      g.fillStyle = '#fff';
      g.font = `800 34px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(Math.round(gaugeVals[i]), cx, cy + 50);
      g.font = `500 20px ${FONT}`;
      g.fillStyle = '#bbb';
      g.fillText(label, cx, cy + 86);
    });
    g.textAlign = 'left';
  }, 10);
  gauge.mesh.position.set(-6.1, 3.7, 0);
  wallG.add(bezel(3.6, 2).translateX(-6.1).translateY(3.7).translateZ(-0.07), gauge.mesh);

  // 右上：時鐘
  const clock = screen(app, 3.6, 2.0, 640, 360, (g, w, h) => {
    bg(g, w, h, '#0e2a24', '#04100d');
    const d = new Date();
    const cx = 150, cy = 180, r = 120;
    g.strokeStyle = '#4fe0b0'; g.lineWidth = 6;
    g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath(); g.moveTo(cx + Math.sin(a) * (r - 14), cy - Math.cos(a) * (r - 14)); g.lineTo(cx + Math.sin(a) * (r - 4), cy - Math.cos(a) * (r - 4)); g.stroke();
    }
    const hand = (a, len, wdt, c) => { g.strokeStyle = c; g.lineWidth = wdt; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len); g.stroke(); };
    const s = d.getSeconds(), m = d.getMinutes() + s / 60, hh = (d.getHours() % 12) + m / 60;
    hand((hh / 12) * Math.PI * 2, 60, 8, '#fff');
    hand((m / 60) * Math.PI * 2, 90, 5, '#fff');
    hand((s / 60) * Math.PI * 2, 100, 2, '#ff5fb0');
    g.fillStyle = '#4fe0b0';
    g.font = `800 64px ${FONT}`;
    g.fillText(d.toLocaleTimeString('zh-TW', { hour12: false }), 300, 150);
    g.font = `500 30px ${FONT}`;
    g.fillStyle = '#cfe';
    g.fillText(d.toLocaleDateString('zh-TW', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }), 300, 215);
    g.fillStyle = '#7fb';
    g.font = `500 22px ${FONT}`;
    g.fillText(`民國 ${d.getFullYear() - 1911} 年`, 300, 265);
  }, 2);
  clock.mesh.position.set(6.1, 6.1, 0);
  wallG.add(bezel(3.6, 2).translateX(6.1).translateY(6.1).translateZ(-0.07), clock.mesh);

  // 右下：膠囊狀態格
  const status = screen(app, 3.6, 2.0, 640, 360, (g, w, h, t) => {
    bg(g, w, h, '#2a1a0a', '#0f0904');
    title(g, '時光膠囊狀態', w, '#d97a10');
    const caps = app.data.capsules;
    const cols = 7;
    const cw = (w - 30) / cols, ch = Math.min(52, (h - 70) / Math.ceil(caps.length / cols));
    caps.forEach((c, i) => {
      const x = 15 + (i % cols) * cw, y = 58 + Math.floor(i / cols) * ch;
      const col = { filled: '#2fbf8f', current: '#ffd34d', empty: '#556', future: '#ff9d2e' }[c.status];
      g.fillStyle = col;
      g.globalAlpha = c.status === 'future' ? 0.35 + 0.25 * Math.sin(t * 3 + i) : app.selectedYear === c.year ? 1 : 0.75;
      roundRect(g, x + 3, y + 3, cw - 6, ch - 6, 6);
      g.fill();
      g.globalAlpha = 1;
      g.fillStyle = '#111';
      g.font = `700 ${Math.round(ch * 0.42)}px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(c.year, x + cw / 2, y + ch / 2 + 2);
    });
    g.textAlign = 'left';
  }, 4);
  status.mesh.position.set(6.1, 3.7, 0);
  wallG.add(bezel(3.6, 2).translateX(6.1).translateY(3.7).translateZ(-0.07), status.mesh);

  // 跑馬燈
  const ticker = liveCanvas(4096, 64);
  const drawTicker = () => {
    const g = ticker.g;
    g.fillStyle = '#d8177e';
    g.fillRect(0, 0, 4096, 64);
    g.fillStyle = '#fff';
    g.font = `700 36px ${FONT}`;
    g.textBaseline = 'middle';
    const recent = [...app.data.all].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14);
    let x = 20;
    for (const it of recent) {
      const s = `◆ ${prettyDate(it.date)} ${it.title}　`;
      if (x + g.measureText(s).width > 4096) break;
      g.fillText(s, x, 34);
      x += g.measureText(s).width;
    }
    ticker.tex.needsUpdate = true;
  };
  drawTicker();
  ticker.tex.wrapS = THREE.RepeatWrapping;
  ticker.tex.repeat.set(0.35, 1);
  const tickMesh = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.55), new THREE.MeshBasicMaterial({ map: ticker.tex, toneMapped: false }));
  tickMesh.position.set(0, 2.45, 0.02);
  wallG.add(tickMesh);
  app.updaters.push((dt) => { ticker.tex.offset.x += dt * 0.025; });

  // ON AIR 燈箱
  const onair = liveCanvas(512, 128, (g, w, h) => {
    g.fillStyle = '#300'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = `900 84px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('ON AIR', w / 2, h / 2 + 4);
  });
  const onairMat = new THREE.MeshStandardMaterial({ map: onair.tex, emissive: 0xff2030, emissiveMap: onair.tex, emissiveIntensity: 1 });
  const onairBox = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.2), [std(0x200), std(0x200), std(0x200), std(0x200), onairMat, std(0x200)]);
  onairBox.position.set(0, 7.65, 0);
  wallG.add(onairBox);
  app.updaters.push((dt, t) => { onairMat.emissiveIntensity = Math.sin(t * 2.4) > -0.3 ? 1.4 : 0.15; });

  // ============ 攝影機 × 2 與搖臂 ============
  const camRigs = [];
  for (const [x, z, name] of [[-4.6, 7.5, '一號機'], [4.6, 7.5, '二號機']]) {
    const rig = studioCamera();
    rig.root.position.set(x, 0.3, z);
    rig.root.rotation.y = Math.atan2(-x, 1.6 - z);
    studio.add(rig.root);
    camRigs.push(rig);
    app.clickable(rig.root, `攝影${name}：點擊切換到此鏡頭`, () => {
      app.sfx.click();
      const p = new THREE.Vector3();
      rig.lens.getWorldPosition(p);
      const tgt = new THREE.Vector3();
      anchor.head.getWorldPosition(tgt);
      app.flyTo(p.clone().add(new THREE.Vector3(0, 0.25, 0)), tgt.add(new THREE.Vector3(0, -0.2, 0)), 1.6);
      app.ui.toast(`${name}畫面：主播台`);
    });
  }
  app.updaters.push((dt, t) => camRigs.forEach((r, i) => r.update(dt, t + i * 2)));

  const cameraman = makePerson({ shirt: 0x333333, pants: 0x222222, hair: 0x2b2b2b });
  cameraman.root.position.set(-4.9, 0.3, 8.6);
  cameraman.root.rotation.y = Math.PI * 0.95;
  studio.add(cameraman.root);
  people.push(cameraman);
  app.clickable(cameraman.root, '攝影師', () => {
    cameraman.wave(); cameraman.talk(2); app.sfx.talk();
    app.ui.bubble(cameraman.head, lineFor(app, 'camera'));
  });

  const jib = buildJib();
  jib.root.position.set(-8.5, 0.3, 3);
  studio.add(jib.root);
  app.updaters.push(jib.update);
  app.clickable(jib.root, '攝影搖臂：點擊加速擺動', () => { jib.boost = 4; app.sfx.click(); });

  // 頂部燈架與搖頭燈
  const rigTop = new THREE.Mesh(new THREE.BoxGeometry(18, 0.35, 0.35), std(0x555b66, { metalness: 0.9, roughness: 0.3 }));
  rigTop.position.set(0, 10.5, 4);
  studio.add(rigTop);
  const heads = [];
  [-7, -3.5, 0, 3.5, 7].forEach((x, i) => {
    const h = new THREE.Group();
    h.position.set(x, 10.2, 4);
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), std(0x22252c));
    h.add(yoke);
    const lamp = new THREE.Group();
    h.add(lamp);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.6, 16), std(0x2a2d35, { metalness: 0.7 }));
    can.position.y = -0.4;
    lamp.add(can);
    const color = [0xff4fa8, 0x4fd1ff, 0xffffff, 0x4fd1ff, 0xff4fa8][i];
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.6, 9, 24, 1, true), glow(color, 0.07));
    cone.position.y = -5.1;
    lamp.add(cone);
    studio.add(h);
    heads.push({ h, lamp, i });
  });
  app.updaters.push((dt, t) => heads.forEach(({ h, lamp, i }) => {
    h.rotation.y = Math.sin(t * 0.4 + i) * 0.8;
    lamp.rotation.x = 0.35 + Math.sin(t * 0.6 + i * 1.3) * 0.3;
  }));
  const spot = new THREE.SpotLight(0xffffff, 120, 30, 0.5, 0.6, 1.6);
  spot.position.set(0, 10, 6);
  spot.target.position.set(0, 1.4, 1.5);
  studio.add(spot, spot.target);

  // 提詞機
  const prompter = new THREE.Group();
  const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8), std(0x333));
  pp.position.y = 0.65;
  prompter.add(pp);
  const pscreen = screen(app, 0.9, 0.55, 256, 160, (g, w, h, t) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = `700 24px ${FONT}`;
    const text = current ? current.title : '歡迎收看';
    const off = (t * 30) % 200;
    g.textBaseline = 'top';
    wrapText(g, text, 10, 150 - off, w - 20, 30, 6);
  }, 8);
  pscreen.mesh.position.set(0, 1.45, 0.06);
  pscreen.mesh.rotation.x = -0.2;
  prompter.add(pscreen.mesh);
  prompter.position.set(0, 0.3, 5.5);
  prompter.rotation.y = Math.PI;
  studio.add(prompter);

  // ============ 印刷機（左側）============
  const press = new THREE.Group();
  press.position.set(-25, 0, -3);
  press.rotation.y = Math.PI / 2;
  S.add(press);
  const pr = buildPress(app);
  press.add(pr.root);
  app.updaters.push(pr.update);

  const operator = makePerson({ shirt: 0x3d6db5, pants: 0x2b3240, hair: 0x2a1c12, prop: 'paper' });
  operator.root.position.set(0.5, 0, 2.6);
  press.add(operator.root);
  people.push(operator);
  app.clickable(operator.root, '印刷技師', () => {
    operator.talk(3); operator.wave(); app.sfx.talk();
    app.ui.bubble(operator.head, lineFor(app, 'operator'));
  });
  const printExtra = () => {
    app.sfx.press();
    pr.boost = 3;
    const it = app.data.all.length ? pick(app.data.all) : null;
    const origin = new THREE.Vector3();
    pr.outlet.getWorldPosition(origin);
    const dirOut = new THREE.Vector3(1, 0, 0).applyQuaternion(press.quaternion);
    for (let i = 0; i < 8; i++) {
      setTimeout(() => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.44), [pr.paperSide, pr.paperSide, pr.paperFront, pr.paperSide, pr.paperSide, pr.paperSide]);
        m.castShadow = true;
        const v = dirOut.clone().multiplyScalar(rand(2.5, 4)).add(new THREE.Vector3(rand(-0.8, 0.8), rand(2, 3.5), rand(-0.8, 0.8)));
        app.physics.spawn(m, origin.clone().add(new THREE.Vector3(0, 0.3, 0)), v);
      }, i * 140);
    }
    if (it) {
      app.ui.bubble(operator.head, `號外！號外！${prettyDate(it.date)}「${it.title}」`, 4500);
      operator.talk(3);
    }
  };
  app.clickable(pr.root, '印刷機：點擊印出號外', printExtra);
  app.clickable(pr.button, '紅色按鈕：印號外', printExtra);

  // ============ 衛星轉播車（右側）============
  const truck = buildTruck();
  truck.root.position.set(25, 0, -3);
  truck.root.rotation.y = -Math.PI / 2;
  S.add(truck.root);
  app.updaters.push(truck.update);
  app.clickable(truck.root, '衛星轉播車：點擊同步雲端硬碟', async () => {
    truck.boost = 5;
    app.sfx.signal();
    app.ui.toast('衛星連線中，正在同步雲端硬碟資料…');
    const n = await app.resync();
    app.ui.toast(n);
  });
  const tech = makePerson({ shirt: 0xffb02e, pants: 0x333a48, hair: 0x111, prop: 'tablet' });
  tech.root.position.set(-2, 0, 2.4);
  truck.root.add(tech.root);
  people.push(tech);
  app.clickable(tech.root, '轉播工程師', () => {
    tech.talk(3); tech.jump(); app.sfx.talk();
    app.ui.bubble(tech.head, lineFor(app, 'tech'));
  });

  // ============ 導播控制台（右後）============
  const con = buildConsole(app);
  con.root.position.set(16, 0, -17);
  con.root.rotation.y = -0.75;
  S.add(con.root);
  app.updaters.push(con.update);
  const director = makePerson({ shirt: 0x7a3db5, pants: 0x222, hair: 0x3a2a1a, long: true, skirt: false });
  director.root.position.set(0, 0, 1.4);
  director.root.rotation.y = Math.PI;
  con.root.add(director.root);
  people.push(director);
  app.clickable(director.root, '導播', () => {
    director.talk(2.5); director.wave(); app.sfx.talk();
    app.ui.bubble(director.head, pick(['三、二、一，開麥拉！', '鏡頭切到二號機！', `今天要播 ${app.data.all.length} 則新聞的精華！`]));
  });
  app.clickable(con.root, '導播控制台與儀表板', () => { con.boost = 3; app.sfx.signal(); });

  // ============ 合訂本書架（左後）============
  const shelf = buildShelf(app);
  shelf.root.position.set(-16, 0, -17);
  shelf.root.rotation.y = 0.75;
  S.add(shelf.root);

  // ============ 走動的人物 ============
  const R = () => app.hall.R + 3.4;
  const circle = (r, n, off = 0) => Array.from({ length: n }, (_, i) => {
    const a = off + (i / n) * Math.PI * 2;
    return new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r);
  });
  const reporter = makePerson({ shirt: 0xf2f2f2, pants: 0x2b2f3a, hair: 0x3a2214, long: true, skirt: true, prop: 'mic' });
  scene.add(reporter.root);
  people.push(reporter);
  const rw = walker(app, reporter, circle(R(), 40), 1.3);
  walkers.push(rw);
  app.clickable(reporter.root, '記者：點我現場連線', () => {
    rw.stop(5); reporter.talk(4); app.sfx.talk();
    const l = lineFor(app, 'reporter');
    app.audio.speak(l);
    app.ui.bubble(reporter.head, l, 5000);
  });

  const uniforms = [
    { shirt: 0xffffff, pants: 0x1f2c5c, hair: 0x15100c, scale: 0.92 },
    { shirt: 0xffffff, pants: 0x1f2c5c, hair: 0x2a1a10, long: true, skirt: true, scale: 0.9 },
    { shirt: 0xffffff, pants: 0x1f2c5c, hair: 0x0f0f0f, scale: 0.94, prop: 'tablet' },
  ];
  uniforms.forEach((u, i) => {
    const p = makePerson(u);
    scene.add(p.root);
    people.push(p);
    const r = R() + 1.4 + i * 0.6;
    const off = [-2.0, -0.4, 0.9][i];
    const path = [0, 0.25, 0.5, 0.25].map((k) => {
      const a = off + k * 1.2;
      return new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r);
    });
    const w = walker(app, p, path, 0.7 + i * 0.1);
    walkers.push(w);
    app.clickable(p.root, '梅高學生：點我聊聊', () => {
      w.stop(4); p.wave(); p.jump(); p.talk(2.5); app.sfx.talk();
      app.ui.bubble(p.head, lineFor(app, 'student'));
    });
  });

  app.updaters.push((dt, t) => {
    people.forEach((p) => p.update(dt, t));
    walkers.forEach((w) => w.update(dt));
  });

  return {
    anchor, main, chart, status, drawTicker,
    stations: {
      studio: { pos: new THREE.Vector3(0, 4.6, -16.8), target: new THREE.Vector3(0, 3.4, -30), text: '主播台與電視牆：點主播聽播報，點頭條螢幕開剪報' },
      press: { pos: new THREE.Vector3(-16.5, 5, 4.5), target: new THREE.Vector3(-25, 1.5, -3), text: '印刷機：點機器或紅色按鈕印出號外' },
      truck: { pos: new THREE.Vector3(16.5, 5, 4.5), target: new THREE.Vector3(25, 2, -3), text: '衛星轉播車：點擊即同步雲端硬碟最新剪報' },
      console: { pos: new THREE.Vector3(11.5, 4.2, -13.5), target: new THREE.Vector3(16, 1.5, -17), text: '導播控制台：即時儀表與音量表' },
      shelf: { pos: new THREE.Vector3(-11.5, 4.2, -13.5), target: new THREE.Vector3(-16, 2, -17), text: '年度合訂本書架：點一本書直接打開那年膠囊' },
    },
  };
}

// ---------------------------------------------------------------- 物件

function studioCamera() {
  const root = new THREE.Group();
  const dark = std(0x1d1f25, { metalness: 0.6, roughness: 0.4 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), dark);
    leg.position.set(Math.sin(a) * 0.35, 0.68, Math.cos(a) * 0.35);
    leg.rotation.set(Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4);
    root.add(leg);
  }
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8), dark);
  col.position.y = 1.45;
  root.add(col);
  const pan = new THREE.Group();
  pan.position.y = 1.7;
  root.add(pan);
  const tilt = new THREE.Group();
  pan.add(tilt);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.75), std(0x2b2e36, { metalness: 0.5 }));
  body.position.y = 0.2;
  tilt.add(body);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.45, 20), std(0x111111, { metalness: 0.8, roughness: 0.2 }));
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 0.2, 0.58);
  tilt.add(lens);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), new THREE.MeshStandardMaterial({ color: 0x2244aa, metalness: 1, roughness: 0 }));
  glass.position.set(0, 0.2, 0.81);
  tilt.add(glass);
  const tally = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2030 }));
  tally.position.set(0, 0.45, 0.3);
  tilt.add(tally);
  const vf = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.04), std(0x111, { emissive: 0x3366ff, emissiveIntensity: 0.6 }));
  vf.position.set(0, 0.32, -0.42);
  tilt.add(vf);
  shadowAll(root);
  return {
    root, lens,
    update(dt, t) {
      pan.rotation.y = Math.sin(t * 0.35) * 0.18;
      tilt.rotation.x = Math.sin(t * 0.27) * 0.05;
      tally.visible = Math.sin(t * 3) > -0.6;
    },
  };
}

function buildJib() {
  const root = new THREE.Group();
  const dark = std(0x30343e, { metalness: 0.8, roughness: 0.3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 0.3, 16), dark);
  base.position.y = 0.15;
  root.add(base);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.6, 10), dark);
  post.position.y = 1.45;
  root.add(post);
  const yaw = new THREE.Group();
  yaw.position.y = 2.8;
  root.add(yaw);
  const pitch = new THREE.Group();
  yaw.add(pitch);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 6), std(0xc0c4cc, { metalness: 0.9, roughness: 0.25 }));
  arm.position.z = 1.8;
  pitch.add(arm);
  const cw = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), dark);
  cw.position.z = -1.3;
  pitch.add(cw);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.5), std(0x22252c));
  head.position.set(0, -0.25, 4.8);
  pitch.add(head);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.3, 12), std(0x111));
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, -0.25, 5.15);
  pitch.add(lens);
  shadowAll(root);
  const api = {
    root, boost: 0,
    update(dt, t) {
      api.boost = Math.max(0, api.boost - dt);
      const sp = 1 + api.boost * 1.5;
      yaw.rotation.y = 0.9 + Math.sin(t * 0.3 * sp) * 0.7;
      pitch.rotation.x = Math.sin(t * 0.22 * sp) * 0.25;
    },
  };
  return api;
}

function buildPress(app) {
  const root = new THREE.Group();
  const frame = std(0x2f5d4a, { metalness: 0.6, roughness: 0.45 });
  const steel = std(0xb9bec8, { metalness: 0.95, roughness: 0.2 });
  const dark = std(0x1b1d22, { metalness: 0.5 });

  // 機身兩側板
  for (const z of [-0.9, 0.9]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.0, 0.18), frame);
    side.position.set(-1, 1.6, z);
    root.add(side);
  }
  const baseBox = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 2.2), dark);
  baseBox.position.set(-1, 0.15, 0);
  root.add(baseBox);

  // 滾筒
  const rollers = [];
  const rGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.7, 28);
  [[-2.6, 2.4], [-2.6, 1.7], [-1.2, 2.4], [-1.2, 1.7], [0.2, 2.4], [0.2, 1.7]].forEach(([x, y], i) => {
    const r = new THREE.Mesh(rGeo, i % 2 ? steel : std(0x22252c, { metalness: 0.4, roughness: 0.6 }));
    r.rotation.x = Math.PI / 2;
    r.position.set(x, y, 0);
    root.add(r);
    rollers.push({ r, dir: i % 2 ? 1 : -1 });
  });
  // 紙帶（捲動貼圖）
  const web = liveCanvas(512, 128, (g, w, h) => {
    g.fillStyle = '#efe8d4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#555';
    for (let i = 0; i < 8; i++) {
      g.font = `800 22px ${FONT}`;
      g.fillText('梅高新聞', i * 64 + 4, 30);
      for (let r = 0; r < 4; r++) g.fillRect(i * 64 + 4, 48 + r * 16, 52, 5);
    }
  });
  web.tex.wrapS = THREE.RepeatWrapping;
  const webMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.5), new THREE.MeshStandardMaterial({ map: web.tex, side: THREE.DoubleSide, roughness: 0.9 }));
  webMesh.rotation.x = -Math.PI / 2;
  webMesh.position.set(-1.2, 2.05, 0);
  root.add(webMesh);

  // 輸送帶
  const belt = liveCanvas(256, 32, (g, w, h) => {
    g.fillStyle = '#222'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#444';
    for (let i = 0; i < 8; i++) g.fillRect(i * 32, 0, 6, h);
  });
  belt.tex.wrapS = THREE.RepeatWrapping;
  belt.tex.repeat.set(4, 1);
  const beltMesh = new THREE.Mesh(new THREE.BoxGeometry(4, 0.12, 1.2), [dark, dark, new THREE.MeshStandardMaterial({ map: belt.tex }), dark, dark, dark]);
  beltMesh.position.set(3.2, 1.0, 0);
  root.add(beltMesh);
  for (const x of [1.6, 4.8]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1, 1), dark);
    leg.position.set(x, 0.5, 0);
    root.add(leg);
  }
  // 收報箱
  const bin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 1.5), std(0x8a5a2b, { roughness: 0.8 }));
  bin.position.set(5.9, 0.35, 0);
  root.add(bin);
  const outlet = new THREE.Object3D();
  outlet.position.set(5.2, 1.3, 0);
  root.add(outlet);

  // 報紙在輸送帶上流動
  const paperFront = new THREE.MeshStandardMaterial({ map: web.tex, roughness: 0.9 });
  const paperSide = std(0xefe8d4, { roughness: 0.9 });
  const papers = [];
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.42), [paperSide, paperSide, paperFront, paperSide, paperSide, paperSide]);
    p.position.set(1.4 + i * 0.7, 1.09, 0);
    p.castShadow = true;
    root.add(p);
    papers.push(p);
  }

  // 前方儀表面板 + 紅按鈕
  const panelScreen = screen(app, 1.2, 0.8, 320, 214, (g, w, h, t) => {
    g.fillStyle = '#0d1a14'; g.fillRect(0, 0, w, h);
    const v = 0.55 + Math.sin(t * 1.7) * 0.1 + api.boost * 0.08;
    const cx = 90, cy = 130, r = 70;
    g.strokeStyle = '#2a4'; g.lineWidth = 8;
    g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.stroke();
    g.strokeStyle = '#f44'; g.beginPath(); g.arc(cx, cy, r, -0.5, 0); g.stroke();
    const a = Math.PI + Math.PI * Math.min(1, v);
    g.strokeStyle = '#fff'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60); g.stroke();
    g.fillStyle = '#8f8'; g.font = `700 18px ${FONT}`;
    g.fillText('滾筒壓力', 50, 170);
    g.fillText('印量', 190, 60);
    g.font = `800 40px ${FONT}`;
    g.fillText(String(api.count).padStart(5, '0'), 180, 110);
    g.font = `600 16px ${FONT}`;
    g.fillStyle = api.boost > 0 ? '#ff0' : '#6c6';
    g.fillText(api.boost > 0 ? '號外印刷中' : '待機運轉', 190, 160);
  }, 10);
  panelScreen.mesh.position.set(-1, 1.6, 1.0);
  root.add(panelScreen.mesh);
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 20), std(0xff2222, { emissive: 0xff0000, emissiveIntensity: 0.5 }));
  button.rotation.x = Math.PI / 2;
  button.position.set(0.2, 1.4, 1.02);
  root.add(button);

  shadowAll(root, true, true);
  const api = {
    root, outlet, button, paperFront, paperSide, boost: 0, count: 0,
    update(dt, t) {
      api.boost = Math.max(0, api.boost - dt);
      const sp = 1 + api.boost * 3;
      rollers.forEach(({ r, dir }) => (r.rotation.y += dt * 3 * sp * dir));
      web.tex.offset.x -= dt * 0.4 * sp;
      belt.tex.offset.x -= dt * 0.5 * sp;
      papers.forEach((p) => {
        p.position.x += dt * 0.8 * sp;
        if (p.position.x > 5.2) {
          p.position.x = 1.4;
          api.count++;
        }
        p.position.y = p.position.x > 5.0 ? 1.09 - (p.position.x - 5.0) * 2 : 1.09;
      });
      button.material.emissiveIntensity = 0.4 + Math.sin(t * 5) * 0.3;
    },
  };
  return api;
}

function buildTruck() {
  const root = new THREE.Group();
  const white = std(0xf2f3f5, { roughness: 0.35, metalness: 0.3 });
  const dark = std(0x1b1d22, { metalness: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 2.4), white);
  body.position.set(-0.6, 1.85, 0);
  root.add(body);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.22, 0.35, 2.42), std(MAGENTA, { emissive: MAGENTA, emissiveIntensity: 0.3 }));
  stripe.position.set(-0.6, 1.5, 0);
  root.add(stripe);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.0, 2.3), white);
  cab.position.set(2.9, 1.55, 0);
  root.add(cab);
  const wind = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 2.0), new THREE.MeshStandardMaterial({ color: 0x223344, metalness: 1, roughness: 0.05 }));
  wind.position.set(3.81, 2.0, 0);
  root.add(wind);
  const wGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 20);
  const wheels = [];
  for (const [x, z] of [[-2.2, 1.1], [-2.2, -1.1], [0.6, 1.1], [0.6, -1.1], [2.9, 1.1], [2.9, -1.1]]) {
    const w = new THREE.Mesh(wGeo, dark);
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.45, z);
    root.add(w);
    wheels.push(w);
  }
  // 車身文字
  const sign = liveCanvas(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#1e2742'; g.font = `900 64px ${FONT}`; g.textBaseline = 'middle';
    g.fillText('梅高新聞 SNG', 16, 64);
  });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: sign.tex, transparent: true }));
  signMesh.position.set(-0.6, 2.45, 1.21);
  root.add(signMesh);

  // 衛星天線
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 1.2, 10), dark);
  mast.position.set(-1.2, 3.7, 0);
  root.add(mast);
  const yaw = new THREE.Group();
  yaw.position.set(-1.2, 4.35, 0);
  root.add(yaw);
  const pitch = new THREE.Group();
  yaw.add(pitch);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1.3, 32, 12, 0, Math.PI * 2, 0, 0.75), new THREE.MeshStandardMaterial({ color: 0xe8eaee, metalness: 0.6, roughness: 0.25, side: THREE.DoubleSide }));
  dish.rotation.x = Math.PI;
  dish.position.y = 1.2;
  pitch.add(dish);
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 6), dark);
  feed.position.y = 0.4;
  pitch.add(feed);
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 10), dark);
  horn.position.y = 0.95;
  pitch.add(horn);
  const signal = new THREE.Mesh(new THREE.ConeGeometry(1.4, 8, 24, 1, true), glow(0x6fd6ff, 0));
  signal.position.y = 5;
  pitch.add(signal);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3030 }));
  beacon.position.set(-2.8, 3.25, 0);
  root.add(beacon);
  shadowAll(root);
  const api = {
    root, boost: 0,
    update(dt, t) {
      api.boost = Math.max(0, api.boost - dt);
      yaw.rotation.y += dt * (0.25 + api.boost * 2);
      pitch.rotation.z = -0.5 + Math.sin(t * 0.5) * 0.15;
      beacon.visible = Math.sin(t * 6) > 0;
      signal.material.opacity = api.boost > 0 ? 0.12 + Math.sin(t * 20) * 0.05 : 0;
    },
  };
  return api;
}

function buildConsole(app) {
  const root = new THREE.Group();
  const dark = std(0x23262f, { metalness: 0.5, roughness: 0.4 });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(5, 0.9, 1.4), dark);
  desk.position.y = 0.45;
  root.add(desk);
  const slope = new THREE.Mesh(new THREE.BoxGeometry(5, 0.12, 1.0), std(0x30343f, { metalness: 0.5 }));
  slope.position.set(0, 1.0, -0.2);
  slope.rotation.x = 0.35;
  root.add(slope);
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.6, 0.2), dark);
  backPanel.position.set(0, 1.9, -0.75);
  root.add(backPanel);

  let lvl = 0;
  const wave = screen(app, 1.5, 0.9, 320, 192, (g, w, h, t) => {
    g.fillStyle = '#051208'; g.fillRect(0, 0, w, h);
    const real = app.audio.level();
    lvl = real != null ? real : 0.3 + Math.sin(t * 2) * 0.15;
    g.strokeStyle = '#3f6'; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x < w; x++) {
      const y = h / 2 + Math.sin(x * 0.08 + t * 8) * lvl * 50 * Math.sin(x * 0.013 + t) + Math.sin(x * 0.31 + t * 13) * lvl * 12;
      x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
    g.fillStyle = '#3f6'; g.font = `600 16px ${FONT}`;
    g.fillText(real != null ? '音訊監看（Tone.js）' : '音訊監看（靜音）', 8, 20);
  }, 20);
  wave.mesh.position.set(-1.7, 1.95, -0.64);
  root.add(wave.mesh);

  const radar = screen(app, 1.5, 0.9, 320, 192, (g, w, h, t) => {
    g.fillStyle = 'rgba(0,10,20,1)'; g.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, r = 80;
    g.strokeStyle = '#2a6'; g.lineWidth = 1;
    for (let k = 1; k <= 3; k++) { g.beginPath(); g.arc(cx, cy, (r * k) / 3, 0, 7); g.stroke(); }
    const a = t * 2;
    const gr = g.createConicGradient ? g.createConicGradient(a - 0.8, cx, cy) : null;
    if (gr) {
      gr.addColorStop(0, 'rgba(60,255,140,0)');
      gr.addColorStop(0.12, 'rgba(60,255,140,0.5)');
      gr.addColorStop(0.13, 'rgba(60,255,140,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    }
    g.strokeStyle = '#6f9'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.stroke();
    app.data.capsules.forEach((c, i) => {
      const aa = (i / app.data.capsules.length) * Math.PI * 2;
      const rr = c.status === 'future' ? r * 0.9 : r * 0.55;
      g.fillStyle = c.status === 'future' ? '#fa3' : '#6f9';
      g.fillRect(cx + Math.cos(aa) * rr - 2, cy + Math.sin(aa) * rr - 2, 4, 4);
    });
    g.fillStyle = '#6f9'; g.font = `600 16px ${FONT}`;
    g.fillText('膠囊定位', 8, 20);
  }, 20);
  radar.mesh.position.set(0, 1.95, -0.64);
  root.add(radar.mesh);

  const info = screen(app, 1.5, 0.9, 320, 192, (g, w, h, t) => {
    g.fillStyle = '#0b0f1c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9cf'; g.font = `700 18px ${FONT}`;
    g.fillText('資料同步', 10, 26);
    g.font = `500 15px ${FONT}`;
    g.fillStyle = '#dde';
    const lines = [
      `來源：${app.data.source === 'live' ? '雲端即時' : 'news.json'}`,
      `更新：${(app.data.generated || '').slice(0, 10) || '—'}`,
      `剪報：${app.data.all.length} 則`,
      `年份：${app.data.capsules.filter((c) => c.status !== 'future').length}＋未來 ${app.data.capsules.filter((c) => c.status === 'future').length}`,
      `選取：${app.selectedYear ?? '全景'}`,
    ];
    lines.forEach((l, i) => g.fillText(l, 10, 56 + i * 26));
    g.fillStyle = Math.sin(t * 4) > 0 ? '#3f6' : '#163';
    g.beginPath(); g.arc(w - 20, 20, 7, 0, 7); g.fill();
  }, 4);
  info.mesh.position.set(1.7, 1.95, -0.64);
  root.add(info.mesh);

  // 按鈕陣列、推桿、旋鈕
  const btns = [];
  const btnGeo = new THREE.BoxGeometry(0.12, 0.05, 0.12);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 14; c++) {
    const col = [0xff4040, 0x40ff80, 0x40a0ff, 0xffcc30][(r + c) % 4];
    const m = new THREE.Mesh(btnGeo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.2 }));
    m.position.set(-2.1 + c * 0.17, 0.08, -0.25 + r * 0.17);
    slope.add(m);
    btns.push(m);
  }
  const faders = [];
  for (let i = 0; i < 8; i++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.6), std(0x111));
    slot.position.set(0.6 + i * 0.2, 0.07, 0.05);
    slope.add(slot);
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.08), std(0xdddddd, { metalness: 0.6 }));
    knob.position.set(0.6 + i * 0.2, 0.1, 0);
    slope.add(knob);
    faders.push(knob);
  }
  const knobs = [];
  for (let i = 0; i < 6; i++) {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 12), std(0xaaaaaa, { metalness: 0.8 }));
    k.position.set(-2.1 + i * 0.25, 0.9, 0.55);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.02, 0.06), std(0xff3030));
    mark.position.set(0, 0.05, 0.03);
    k.add(mark);
    desk.add(k);
    knobs.push(k);
  }
  shadowAll(root);
  const api = {
    root, boost: 0,
    update(dt, t) {
      api.boost = Math.max(0, api.boost - dt);
      const sp = 1 + api.boost * 3;
      btns.forEach((b, i) => { b.material.emissiveIntensity = Math.sin(t * sp * (1 + (i % 5) * 0.4) + i) > 0.4 ? 1.2 : 0.1; });
      faders.forEach((f, i) => { f.position.z = Math.sin(t * 0.6 * sp + i * 0.8) * 0.22 * (0.4 + lvl); });
      knobs.forEach((k, i) => { k.rotation.y = Math.sin(t * 0.4 * sp + i) * 2; });
    },
  };
  return api;
}

function buildShelf(app) {
  const root = new THREE.Group();
  const wood = std(0x6b4a2f, { roughness: 0.8 });
  const W = 5.2, H = 3.4;
  for (const x of [-W / 2, W / 2]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, H, 0.8), wood);
    s.position.set(x, H / 2, 0);
    root.add(s);
  }
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W, 0.08, 0.8), wood);
    b.position.set(0, 0.1 + i * 1.05, 0);
    root.add(b);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.05), wood);
  back.position.set(0, H / 2, -0.38);
  root.add(back);
  // 每年一本合訂本（含未來空白本）
  const caps = app.data.capsules;
  const perRow = Math.ceil(caps.length / 3);
  const bw = (W - 0.3) / perRow;
  caps.forEach((c, i) => {
    const row = Math.floor(i / perRow), col = i % perRow;
    const h = c.status === 'future' ? 0.72 : 0.8 + Math.min(0.12, c.items.length / 300);
    const color = c.status === 'future' ? 0x5a5f70 : new THREE.Color().setHSL(((c.year * 0.137) % 1), 0.55, 0.42).getHex();
    const spine = liveCanvas(64, 256, (g, w, hh) => {
      g.fillStyle = '#' + new THREE.Color(color).getHexString(); g.fillRect(0, 0, w, hh);
      g.fillStyle = '#f3d98b'; g.fillRect(0, 14, w, 4); g.fillRect(0, hh - 18, w, 4);
      g.save(); g.translate(w / 2 + 10, hh / 2); g.rotate(-Math.PI / 2);
      g.font = `800 34px ${FONT}`; g.textAlign = 'center'; g.fillText(c.year, 0, 0); g.restore();
    });
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.86, h, 0.6), [std(color), std(color), std(0xf1ead6), std(0xf1ead6), new THREE.MeshStandardMaterial({ map: spine.tex }), std(color)]);
    m.position.set(-W / 2 + 0.15 + bw * (col + 0.5), 0.14 + row * 1.05 + h / 2, 0.05);
    m.rotation.z = (Math.random() - 0.5) * 0.04;
    m.castShadow = true;
    root.add(m);
    app.clickable(m, `${c.year} 年合訂本`, () => {
      app.gsap.fromTo(m.position, { z: 0.05 }, { z: 0.45, duration: 0.25, yoyo: true, repeat: 1 });
      app.hall.selectYear(c.year);
    });
  });
  shadowAll(root, true, true);
  return { root };
}
