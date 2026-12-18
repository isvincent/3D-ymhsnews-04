import * as THREE from 'three';

export const FONT = '"Microsoft JhengHei","微軟正黑體","PingFang TC","Noto Sans TC","Heiti TC",sans-serif';
export const MAGENTA = 0xd8177e;

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function canvasTexture(canvas, aniso = 8) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

/** 以 draw(g,w,h) 繪製並回傳 {canvas, g, tex, redraw(fn)} */
export function liveCanvas(w, h, draw) {
  const canvas = makeCanvas(w, h);
  const g = canvas.getContext('2d');
  const tex = canvasTexture(canvas);
  const api = {
    canvas, g, tex,
    redraw(fn = draw) { fn(g, w, h); tex.needsUpdate = true; },
  };
  if (draw) api.redraw(draw);
  return api;
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** 逐字換行（中文友善），回傳實際行數 */
export function wrapText(g, text, x, y, maxW, lineH, maxLines = 3) {
  const lines = [];
  let line = '';
  for (const ch of [...text]) {
    const test = line + ch;
    if (g.measureText(test).width > maxW && line) {
      lines.push(line);
      line = ch;
    } else line = test;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let l = lines[maxLines - 1];
    while (l && g.measureText(l + '…').width > maxW) l = l.slice(0, -1);
    lines[maxLines - 1] = l + '…';
  }
  lines.forEach((l, i) => g.fillText(l, x, y + i * lineH));
  return lines.length;
}

export function loadImage(src) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}

/** 把校徽的白底轉為透明，回傳 canvas */
export function emblemCutout(img) {
  const c = makeCanvas(img.naturalWidth, img.naturalHeight);
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const m = Math.min(p[i], p[i + 1], p[i + 2]);
    const a = (255 - m) / 255;
    if (a < 0.04) { p[i + 3] = 0; continue; }
    for (let k = 0; k < 3; k++) p[i + k] = Math.max(0, Math.min(255, (p[i + k] - (1 - a) * 255) / a));
    p[i + 3] = Math.round(a * 255);
  }
  g.putImageData(d, 0, 0);
  return c;
}

export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...opts });
}

export function glow(color, opacity = 0.35) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide,
  });
}

export function shadowAll(obj, cast = true, receive = false) {
  obj.traverse((o) => {
    if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; }
  });
  return obj;
}

/** 給一組物件掛上點擊行為與提示 */
export function clickable(app, obj, tip, onClick) {
  obj.userData.tip = tip;
  obj.userData.onClick = onClick;
  app.clickables.push(obj);
  return obj;
}
