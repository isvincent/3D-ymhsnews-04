import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FONT, MAGENTA, liveCanvas, std, glow, shadowAll, rand } from './util.js';

/** 場地：地板、報紙牆、燈光、粒子、中央校徽全息台、機械手臂 */
export function buildWorld(app) {
  const { scene, renderer } = app;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.background = new THREE.Color(0x101830);
  scene.fog = new THREE.Fog(0x101830, 55, 130);

  // ---- 燈光 ----
  scene.add(new THREE.HemisphereLight(0xc9d6ff, 0x2a2030, 1.3));
  const key = new THREE.DirectionalLight(0xfff1e0, 2.6);
  key.position.set(18, 30, 16);
  key.castShadow = true;
  key.shadow.mapSize.set(app.mobile ? 1024 : 2048, app.mobile ? 1024 : 2048);
  const sc = key.shadow.camera;
  sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 5; sc.far = 80;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff7ac0, 0.5);
  rim.position.set(-20, 12, -25);
  scene.add(rim);

  // ---- 地板 ----
  const floorTex = liveCanvas(1024, 1024, (g, w, h) => {
    g.fillStyle = '#232c46';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,150,220,0.10)';
    g.lineWidth = 2;
    for (let i = 0; i <= 16; i++) {
      g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke();
      g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke();
    }
  }).tex;
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(10, 10);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(60, 96),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.32, metalness: 0.35 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- 報紙牆（弧形背景）----
  const paperWall = liveCanvas(2048, 512, drawNewspaperWall);
  paperWall.tex.wrapS = THREE.RepeatWrapping;
  paperWall.tex.repeat.set(-3, 1); // 內側觀看，水平翻轉避免文字反向
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(40, 40, 18, 96, 1, true, Math.PI - 1.25, 2.5),
    new THREE.MeshStandardMaterial({ map: paperWall.tex, side: THREE.BackSide, roughness: 0.9 }),
  );
  wall.position.y = 9;
  scene.add(wall);

  // 館名橫幅
  const banner = liveCanvas(2048, 256, (g, w, h) => {
    g.fillStyle = '#d8177e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = `900 130px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(app.CONFIG.title, w / 2, h / 2 - 10);
    g.font = `500 40px ${FONT}`; g.globalAlpha = 0.85;
    g.fillText(`${app.CONFIG.schoolName} · 新聞剪輯典藏`, w / 2, h - 34);
  });
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(22, 2.75), new THREE.MeshStandardMaterial({ map: banner.tex, emissive: 0xffffff, emissiveMap: banner.tex, emissiveIntensity: 0.35 }));
  ban.position.set(0, 13.2, -36);
  scene.add(ban);

  // ---- 漂浮粒子（資料光點）----
  const N = app.mobile ? 300 : 700;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const r = rand(4, 38), a = rand(0, Math.PI * 2);
    pos.set([Math.cos(a) * r, rand(0.5, 16), Math.sin(a) * r], i * 3);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0x9fd0ff, size: 0.08, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // ---- 中央：校徽全息台 ----
  const center = new THREE.Group();
  scene.add(center);
  const metal = std(0x9aa3b5, { metalness: 0.9, roughness: 0.3 });
  const dark = std(0x23293a, { metalness: 0.6, roughness: 0.4 });
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.8, 48), dark);
  ped.position.y = 0.4;
  center.add(ped);
  const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.08, 48), std(MAGENTA, { emissive: MAGENTA, emissiveIntensity: 0.6 }));
  pedTop.position.y = 0.84;
  center.add(pedTop);
  shadowAll(center, true, true);

  const rings = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.4 + i * 0.35, 0.03, 8, 96), glow(i === 1 ? 0xff5fb0 : 0x6fd6ff, 0.8));
    r.position.y = 1.4 + i * 0.5;
    r.rotation.x = Math.PI / 2;
    center.add(r);
    rings.push(r);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.9, 6, 32, 1, true), glow(0xff4fa8, 0.12));
  beam.position.y = 3.6;
  center.add(beam);

  // 校徽立體牌：倒三角形擠出體，正面貼校徽圖
  const emblem = new THREE.Group();
  const shape = new THREE.Shape();
  const tri = [[-0.96, 0.86], [0.96, 0.86], [0, -0.9]];
  const rr = 0.1;
  shape.moveTo(tri[0][0] + rr, tri[0][1]);
  shape.lineTo(tri[1][0] - rr, tri[1][1]);
  shape.quadraticCurveTo(tri[1][0], tri[1][1], tri[1][0] - rr * 0.5, tri[1][1] - rr);
  shape.lineTo(tri[2][0] + rr * 0.5, tri[2][1] + rr);
  shape.quadraticCurveTo(tri[2][0], tri[2][1], tri[2][0] - rr * 0.5, tri[2][1] + rr);
  shape.lineTo(tri[0][0] + rr * 0.5, tri[0][1] - rr);
  shape.quadraticCurveTo(tri[0][0], tri[0][1], tri[0][0] + rr, tri[0][1]);
  const eGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3 });
  eGeo.translate(0, 0, -0.08);
  const eTex = new THREE.Texture(app.emblemImg);
  eTex.colorSpace = THREE.SRGBColorSpace;
  eTex.needsUpdate = true;
  eTex.repeat.set(0.5, 0.5);
  eTex.offset.set(0.5, 0.5);
  const face = new THREE.MeshStandardMaterial({ map: eTex, roughness: 0.35, metalness: 0.05, emissive: 0xffffff, emissiveMap: eTex, emissiveIntensity: 0.25 });
  const side = std(MAGENTA, { metalness: 0.5, roughness: 0.3, emissive: MAGENTA, emissiveIntensity: 0.3 });
  const plate = new THREE.Mesh(eGeo, [face, side]);
  plate.scale.setScalar(1.6);
  plate.castShadow = true;
  emblem.add(plate);
  emblem.position.y = 5.2;
  center.add(emblem);
  const eLight = new THREE.PointLight(0xff6ab8, 30, 14, 2);
  eLight.position.y = 4;
  center.add(eLight);

  app.clickable(emblem, '校徽：點一下轉一圈', () => {
    app.sfx.chime();
    app.gsap.to(emblem.rotation, { y: emblem.rotation.y + Math.PI * 4, duration: 1.6, ease: 'power3.inOut' });
    app.ui.toast(`${app.CONFIG.schoolName}｜共典藏 ${app.data.all.length} 則新聞剪輯`);
  });

  // ---- 機械手臂（館員）----
  const robot = buildRobot();
  robot.root.position.set(0, 0.84, 0);
  center.add(robot.root);
  app.clickable(robot.root, '典藏機械手臂', () => {
    app.sfx.click();
    robot.wave = 2.5;
    const n = app.data.capsules.filter((c) => c.status === 'future').length;
    app.ui.bubble(robot.hand, `我負責看守 ${app.data.capsules.length} 顆膠囊，其中 ${n} 顆留給未來！`);
  });

  let emblemVisible = 1;
  app.updaters.push((dt, t) => {
    dust.rotation.y += dt * 0.01;
    rings.forEach((r, i) => { r.rotation.z += dt * (0.3 + i * 0.25) * (i % 2 ? -1 : 1); r.position.y = 1.4 + i * 0.5 + Math.sin(t * 1.3 + i) * 0.08; });
    emblem.rotation.y += dt * 0.35;
    const target = app.focus ? 0 : 1;
    emblemVisible += (target - emblemVisible) * Math.min(1, dt * 3);
    emblem.position.y = 1.2 + 4 * emblemVisible + Math.sin(t) * 0.1 * emblemVisible;
    emblem.scale.setScalar(0.25 + 0.75 * emblemVisible);
    beam.material.opacity = 0.12 * emblemVisible;
    beam.scale.y = Math.max(0.01, emblemVisible);
    robot.update(dt, t);
  });

  return { robot, center };
}

function drawNewspaperWall(g, w, h) {
  g.fillStyle = '#3a4058';
  g.fillRect(0, 0, w, h);
  const cols = 8;
  const cw = w / cols;
  for (let c = 0; c < cols; c++) {
    const x = c * cw + 18;
    const pw = cw - 36;
    g.fillStyle = '#e9e2cf';
    g.globalAlpha = 0.16;
    g.fillRect(x, 30, pw, h - 60);
    g.globalAlpha = 0.5;
    g.fillStyle = '#e9e2cf';
    g.font = `900 34px ${FONT}`;
    g.fillText(['梅高日報', '校園新聞', '時光頭條', '繁星捷報', '藝文週刊', '體育快訊', '社區報導', '梅高號外'][c], x + 14, 76);
    g.globalAlpha = 0.22;
    for (let r = 0; r < 18; r++) {
      const y = 104 + r * 20;
      const cut = Math.random() < 0.2 ? pw * 0.5 : pw - 28;
      g.fillRect(x + 14, y, cut, 8);
    }
    g.globalAlpha = 0.12;
    g.fillRect(x + 14, 300, pw * 0.45, 140);
  }
  g.globalAlpha = 1;
}

/** 三軸機械手臂，用簡單幾何組成 */
function buildRobot() {
  const orange = std(0xff8a1e, { metalness: 0.4, roughness: 0.35 });
  const grey = std(0x3a4150, { metalness: 0.7, roughness: 0.35 });
  const root = new THREE.Group();
  root.position.set(0, 0, 0);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.4, 24), grey);
  base.position.y = 0.2;
  root.add(base);
  const yaw = new THREE.Group();
  yaw.position.y = 0.4;
  root.add(yaw);
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.5, 20), orange);
  turret.position.y = 0.25;
  yaw.add(turret);
  const shoulder = new THREE.Group();
  shoulder.position.y = 0.55;
  yaw.add(shoulder);
  const j1 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), grey);
  shoulder.add(j1);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.5, 0.3), orange);
  upper.position.y = 0.75;
  shoulder.add(upper);
  const elbow = new THREE.Group();
  elbow.position.y = 1.5;
  shoulder.add(elbow);
  elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), grey));
  const fore = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.2, 0.24), orange);
  fore.position.y = 0.6;
  elbow.add(fore);
  const wrist = new THREE.Group();
  wrist.position.y = 1.2;
  elbow.add(wrist);
  wrist.add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 12), grey));
  const hand = new THREE.Group();
  hand.position.y = 0.15;
  wrist.add(hand);
  const fingers = [];
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.12), grey);
    f.position.set(s * 0.1, 0.16, 0);
    hand.add(f);
    fingers.push(f);
  }
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0x55ffcc }));
  led.position.set(0, 0.35, 0.2);
  turret.add(led);
  shadowAll(root, true, false);

  const api = {
    root, hand, wave: 0, targetYaw: null,
    aim(angle) { api.targetYaw = angle; },
    rest() { api.targetYaw = null; },
    update(dt, t) {
      const goal = api.targetYaw ?? Math.sin(t * 0.25) * 2.2;
      let d = goal - yaw.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      yaw.rotation.y += d * Math.min(1, dt * 2.5);
      const reach = api.targetYaw != null ? 1 : 0;
      shoulder.rotation.x += ((0.25 + reach * 0.55 + Math.sin(t * 0.7) * 0.08) - shoulder.rotation.x) * Math.min(1, dt * 2);
      elbow.rotation.x += ((0.9 - reach * 0.35 + Math.sin(t * 0.9) * 0.1) - elbow.rotation.x) * Math.min(1, dt * 2);
      if (api.wave > 0) {
        api.wave -= dt;
        wrist.rotation.z = Math.sin(t * 12) * 0.6;
      } else wrist.rotation.z *= 0.9;
      wrist.rotation.y += dt * 1.5;
      const g = 0.1 + Math.abs(Math.sin(t * 2)) * 0.06;
      fingers[0].position.x = -g;
      fingers[1].position.x = g;
      led.material.color.setHSL((t * 0.1) % 1, 0.9, 0.6);
    },
  };
  return api;
}
