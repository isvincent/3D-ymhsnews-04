import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';
import { CONFIG } from './config.js';
import { loadNews } from './data.js';
import { loadImage, emblemCutout, clickable } from './util.js';
import { buildWorld } from './world.js';
import { buildStudio } from './studio.js';
import { CapsuleHall } from './capsules.js';
import { UI } from './ui.js';
import * as audio from './audio.js';
import { Physics } from './physics.js';
import { setupPWA } from './pwa.js';

const $ = (s) => document.querySelector(s);
gsap.ticker.lagSmoothing(0);
const HOME = { pos: new THREE.Vector3(0, 13.5, 29), target: new THREE.Vector3(0, 2.2, -4) };

async function start() {
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  // 低階裝置（記憶體 ≤ 4GB 的手機）降低解析度與陰影品質
  const lowEnd = mobile && (navigator.deviceMemory || 8) <= 4;
  if (!webglOK()) throw new Error('此瀏覽器不支援 WebGL，請改用新版 Chrome、Edge 或 Safari');
  const renderer = new THREE.WebGLRenderer({ antialias: !lowEnd, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, lowEnd ? 1.25 : mobile ? 1.75 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = lowEnd ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  $('#stage').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 300);
  camera.position.set(0, 60, 90);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 2.5;
  controls.maxDistance = 85;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.target.copy(HOME.target);
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  controls.zoomToCursor = !mobile;

  const app = {
    THREE, gsap, CONFIG, scene, camera, renderer, controls, mobile,
    clickables: [], updaters: [],
    insets: { top: 0, right: 0, bottom: 0 },
    focus: false, selectedYear: null,
    sfx: audio.sfx, audio,
  };
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__app = app; // 本機除錯用
  app.clickable = (obj, tip, fn) => clickable(app, obj, tip, fn);
  // 每頁卡片數：直立手機 6（2 欄）、橫向手機 8（4 欄 2 列）、其他 12
  app.pageSize = () => {
    if (innerWidth < 760 && innerHeight > innerWidth) return CONFIG.pageSizeMobile;
    if (innerHeight < 520) return CONFIG.pageSizeLandscape;
    return CONFIG.pageSize;
  };

  // ---- 資料與圖片 ----
  setLoading('讀取校徽與新聞資料…');
  const [img, data] = await Promise.all([loadImage('assets/emblem.jpg'), loadNews()]);
  app.emblemImg = img;
  app.emblemCut = emblemCutout(img);
  app.data = data;

  app.ui = new UI(app);
  setupPWA(app.ui);
  app.physics = new Physics(scene);
  const physicsReady = app.physics.init();

  // ---- 鏡頭 ----
  let flight = null;
  app.flyTo = (pos, target, dur = 1.6) => {
    flight?.kill();
    const p0 = camera.position.clone(), t0 = controls.target.clone();
    const o = { k: 0 };
    controls.enabled = false;
    flight = gsap.to(o, {
      k: 1, duration: dur, ease: 'power2.inOut',
      onUpdate: () => {
        camera.position.lerpVectors(p0, pos, o.k);
        // 中途稍微抬高，避免穿過物件
        camera.position.y += Math.sin(o.k * Math.PI) * Math.min(6, p0.distanceTo(pos) * 0.15);
        controls.target.lerpVectors(t0, target, o.k);
      },
      onComplete: () => { controls.enabled = true; flight = null; },
    });
  };
  // 直立手機畫面較窄，全景鏡頭拉遠一些
  app.homePos = () => {
    const aspect = innerWidth / innerHeight;
    const k = aspect < 1 ? 1 + (1 - aspect) * 1.25 : 1;
    return HOME.target.clone().add(HOME.pos.clone().sub(HOME.target).multiplyScalar(k));
  };
  app.home = () => {
    app.ui.caption('');
    stopTour();
    app.flyTo(app.homePos(), HOME.target, 1.8);
  };
  app.applyInsets = () => {
    const W = innerWidth, H = innerHeight, i = app.insets;
    const x = i.right / 2, y = (i.bottom - i.top) / 2;
    if (x || y) camera.setViewOffset(W, H, x, y, W, H);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  };
  app.openItem = (item) => app.hall.openItem(item);

  // ---- 場景 ----
  setLoading('搭建時光膠囊館…');
  const world = buildWorld(app);
  app.robot = world.robot;
  app.hall = new CapsuleHall(app);
  app.hall.build(data.capsules);
  app.updaters.push((dt, t) => app.hall.update(dt, t));
  const studio = buildStudio(app);
  app.studio = studio;
  app.ui.setStats();
  app.ui.updateInsets();

  physicsReady.then(() => {
    // 印刷機收報箱的碰撞體
    app.updaters.push((dt) => app.physics.update(dt));
  });

  // ---- 重新同步資料 ----
  app.resync = async () => {
    try {
      const fresh = await loadNews();
      const before = app.data.all.length;
      const sig = (d) => d.capsules.map((c) => c.year + ':' + c.items.map((i) => i.id).join(',')).join('|');
      if (sig(fresh) === sig(app.data)) {
        return `同步完成：資料沒有變動（${fresh.all.length} 則，${fresh.source === 'live' ? '雲端即時' : 'news.json'}）`;
      }
      app.data = fresh;
      app.hall.build(fresh.capsules);
      studio.drawTicker();
      app.ui.setStats();
      return `同步完成：${before} → ${fresh.all.length} 則剪報，膠囊已更新`;
    } catch (e) {
      console.error(e);
      return '同步失敗，請檢查網路或資料網址';
    }
  };

  // ---- 點擊與滑鼠懸停 ----
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const active = new Set();
  let down = null;
  let hovered = null;
  const findHandler = (o) => { while (o) { if (o.userData.onClick) return o; o = o.parent; } return null; };
  const hitTest = (x, y) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(app.clickables, true);
    for (const h of hits) {
      const o = findHandler(h.object);
      if (o) return o;
    }
    return null;
  };
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => {
    active.add(e.pointerId);
    down = active.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    stopTour();
  });
  const up = (e) => {
    active.delete(e.pointerId);
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 700;
    down = null;
    if (moved > 8 || !quick || e.type === 'pointercancel') return;
    const o = hitTest(e.clientX, e.clientY);
    if (o) o.userData.onClick();
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  let lastMove = null;
  el.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') lastMove = e; });
  el.addEventListener('pointerleave', () => { lastMove = null; setHover(null); app.ui.tip(''); });
  const setHover = (o) => {
    if (o === hovered) return;
    hovered?.userData.onHover?.(false);
    hovered = o;
    if (o) { o.userData.onHover?.(true); if (o.userData.onHover) audio.sfx.hover(); }
    el.style.cursor = o ? 'pointer' : 'grab';
  };

  // ---- 按鈕 ----
  $('#btnHome').onclick = () => { app.ui.closePdf(); if (app.hall.selected) app.hall.close(true); else app.home(); };
  const soundBtn = $('#btnSound');
  const setSoundUI = () => { soundBtn.textContent = audio.isEnabled() ? '🔊' : '🔇'; soundBtn.title = audio.isEnabled() ? '關閉音效' : '開啟音效'; };
  soundBtn.onclick = async () => { if (audio.isEnabled()) audio.disable(); else await audio.enable(); setSoundUI(); };
  $('#btnHelp').onclick = () => $('#help').classList.add('show');

  // ---- 導覽 ----
  let tourTimer = 0;
  let touring = false;
  const stops = () => {
    const s = studio.stations;
    const capNow = app.hall.entities.get(app.data.nowYear) || [...app.hall.entities.values()][0];
    const futureE = [...app.hall.entities.values()].find((e) => e.c.status === 'future');
    const list = [
      { pos: new THREE.Vector3(0, 9, 15), target: new THREE.Vector3(0, 3, 0), text: '中央：梅高校徽全息台與典藏機械手臂。環繞的每顆膠囊都是一年的新聞剪輯' },
      s.studio, s.console, s.truck,
    ];
    if (futureE) {
      const c = futureE.g.position.clone().add(new THREE.Vector3(0, 2.4, 0));
      list.push({ pos: c.clone().addScaledVector(futureE.dir, -7).add(new THREE.Vector3(0, 1.5, 0)), target: c, text: `橘色鎖環的是未來膠囊：保留 ${CONFIG.futureYears} 年，等待新的梅高新聞` });
    }
    list.push(s.press, s.shelf);
    if (capNow) {
      const c = capNow.g.position.clone().add(new THREE.Vector3(0, 2.4, 0));
      list.push({ pos: c.clone().addScaledVector(capNow.dir, -7).add(new THREE.Vector3(0, 2, 0)), target: c, text: `${capNow.c.year} 年膠囊：點一下膠囊，剪報就會浮出來` });
    }
    return list;
  };
  function stopTour() {
    if (!touring) return;
    touring = false;
    clearTimeout(tourTimer);
    $('#btnTour').classList.remove('on');
    app.ui.caption('');
  }
  $('#btnTour').onclick = () => {
    if (touring) { stopTour(); return; }
    if (app.hall.selected) app.hall.close(false);
    touring = true;
    $('#btnTour').classList.add('on');
    const list = stops();
    let i = 0;
    const next = () => {
      if (!touring) return;
      if (i >= list.length) { stopTour(); app.home(); return; }
      const st = list[i++];
      app.flyTo(st.pos, st.target, 2.2);
      app.ui.caption(st.text);
      audio.sfx.chime();
      tourTimer = setTimeout(next, 5200);
    };
    next();
  };

  // ---- 進場 ----
  const enter = async (withSound) => {
    $('#intro').classList.add('hide');
    if (withSound) { await audio.enable(); setSoundUI(); }
    app.flyTo(app.homePos(), HOME.target, 2.6);
    // 網址參數：?year=2019 或 ?year=now 直接開膠囊；?tour=1 自動導覽
    const qs = new URLSearchParams(location.search);
    const y = qs.get('year');
    if (y) {
      const year = y === 'now' ? data.nowYear : Number(y);
      setTimeout(() => app.hall.selectYear(year), 2700);
    } else if (qs.get('tour')) {
      setTimeout(() => $('#btnTour').click(), 2700);
    } else {
      setTimeout(() => app.ui.toast(mobile ? '單指旋轉、雙指縮放；點一顆膠囊打開那一年的新聞' : '拖曳旋轉、滾輪縮放；點一顆膠囊打開那一年的新聞'), 2700);
    }
  };
  $('#enter').onclick = () => enter(true);
  $('#enterMute').onclick = () => enter(false);
  $('#introStat').textContent = `${data.capsules.filter((c) => c.items.length).length} 個年份 · ${data.all.length} 則新聞剪輯 · 另有 ${CONFIG.futureYears} 顆未來膠囊`;
  setLoading('');
  $('#intro').classList.add('ready');

  // ---- 視窗大小 ----
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    app.ui.updateInsets();
    clearTimeout(app._rf);
    app._rf = setTimeout(() => app.hall.refit(), 300);
  });

  // ---- 主迴圈 ----
  const clock = new THREE.Clock();
  let hoverAcc = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    for (const fn of app.updaters) fn(dt, t);
    controls.update();
    hoverAcc += dt;
    if (lastMove && hoverAcc > 0.05 && !active.size) {
      hoverAcc = 0;
      const o = hitTest(lastMove.clientX, lastMove.clientY);
      setHover(o);
      app.ui.tip(o?.userData.tip || '', lastMove.clientX, lastMove.clientY);
    }
    app.ui.update();
    renderer.render(scene, camera);
  });
}

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

function setLoading(text) {
  const el = $('#loading');
  el.textContent = text;
  el.classList.toggle('show', !!text);
}

start().catch((e) => {
  console.error(e);
  const local = location.protocol === 'file:';
  setLoading('載入失敗：' + e.message + (local ? '（請用網頁伺服器開啟，不能直接雙擊 index.html）' : ''));
  document.querySelector('#intro')?.classList.add('hide');
});
