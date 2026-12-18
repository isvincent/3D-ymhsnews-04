import * as THREE from 'three';
import { std, shadowAll, pick } from './util.js';

const SKIN = [0xf1c7a5, 0xe0b08a, 0xc98f68, 0xf5d2b5];

/**
 * 以基本幾何組成的人物。回傳 {root, head, parts, update(dt,t)}，
 * 動作：idle 呼吸、walk 走路、wave 揮手、talk 點頭、jump 跳一下。
 */
export function makePerson(o = {}) {
  const skin = std(o.skin ?? pick(SKIN), { roughness: 0.7 });
  const shirt = std(o.shirt ?? 0xffffff, { roughness: 0.8 });
  const pants = std(o.pants ?? 0x1f2a44, { roughness: 0.8 });
  const hairM = std(o.hair ?? 0x1b1410, { roughness: 0.9 });
  const shoe = std(0x111111);

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const hipY = 0.92;
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(s * 0.12, hipY, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.7, 4, 10), o.skirt ? skin : pants);
    leg.position.y = -0.44;
    hip.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.26), shoe);
    foot.position.set(0, -0.88, 0.05);
    hip.add(foot);
    body.add(hip);
    legs.push(hip);
  }
  if (o.skirt) {
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 0.42, 16), pants);
    sk.position.y = hipY - 0.12;
    body.add(sk);
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.48, 4, 12), shirt);
  torso.position.y = hipY + 0.4;
  torso.scale.z = 0.75;
  body.add(torso);
  if (o.tie) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.02), std(o.tie));
    tie.position.set(0, hipY + 0.5, 0.17);
    body.add(tie);
  }
  if (o.badge) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.02), std(o.badge, { emissive: o.badge, emissiveIntensity: 0.4 }));
    b.position.set(0.1, hipY + 0.6, 0.17);
    body.add(b);
  }

  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(s * 0.3, hipY + 0.68, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.52, 4, 8), shirt);
    arm.position.y = -0.32;
    sh.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), skin);
    hand.position.y = -0.66;
    sh.add(hand);
    sh.rotation.z = s * 0.08;
    body.add(sh);
    arms.push(sh);
  }

  const neck = new THREE.Group();
  neck.position.y = hipY + 0.8;
  body.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 16), skin);
  head.position.y = 0.2;
  head.scale.set(0.95, 1.05, 1);
  neck.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.205, 20, 12, 0, Math.PI * 2, 0, o.long ? 2.0 : 1.4), hairM);
  hair.position.y = 0.22;
  hair.rotation.x = -0.25;
  neck.add(hair);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eyeM);
    e.position.set(s * 0.065, 0.23, 0.175);
    neck.add(e);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.015, 0.01), std(0x8a3a3a));
  mouth.position.set(0, 0.13, 0.185);
  neck.add(mouth);

  // 手持物
  if (o.prop === 'mic') {
    const mic = new THREE.Group();
    mic.add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.22, 8), std(0x222222)));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), std(0x777777, { metalness: 0.8 }));
    ball.position.y = 0.13;
    mic.add(ball);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.09), std(0xd8177e));
    flag.position.y = 0.05;
    mic.add(flag);
    mic.position.set(0, -0.7, 0.05);
    arms[1].add(mic);
    arms[1].rotation.x = -0.9;
  } else if (o.prop === 'paper') {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.01), std(0xf1ead6));
    p.position.set(0.15, -0.7, 0.12);
    p.rotation.x = -0.6;
    arms[1].add(p);
    arms[1].rotation.x = -0.7;
  } else if (o.prop === 'tablet') {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.02), std(0x222831, { emissive: 0x4fa8ff, emissiveIntensity: 0.3 }));
    p.position.set(-0.1, -0.68, 0.12);
    p.rotation.x = -0.9;
    arms[0].add(p);
    arms[0].rotation.x = -0.8;
  }

  shadowAll(root, true, false);
  const s = o.scale ?? 1;
  root.scale.setScalar(s);

  const baseArm = arms.map((a) => a.rotation.x);
  const st = { walk: 0, wave: 0, talk: 0, jump: 0, seated: !!o.seated, phase: Math.random() * 10 };
  if (st.seated) legs.forEach((l) => (l.visible = false));

  return {
    root, head: neck, body, st,
    wave(sec = 2.2) { st.wave = sec; },
    talk(sec = 3) { st.talk = sec; },
    jump() { st.jump = 0.6; },
    update(dt, t) {
      const tt = t + st.phase;
      // 走路擺動
      const w = st.walk;
      const sw = Math.sin(tt * 7) * 0.55 * w;
      legs[0].rotation.x = sw;
      legs[1].rotation.x = -sw;
      arms[0].rotation.x = baseArm[0] - sw * 0.7;
      if (!o.prop || o.prop === 'tablet') arms[1].rotation.x = baseArm[1] + sw * 0.7;
      body.position.y = Math.abs(Math.sin(tt * 7)) * 0.04 * w + Math.sin(tt * 1.6) * 0.008;
      // 揮手
      if (st.wave > 0) {
        st.wave -= dt;
        arms[0].rotation.z = -2.6 + Math.sin(tt * 14) * 0.35;
        arms[0].rotation.x = 0;
      } else {
        arms[0].rotation.z += (-0.08 - arms[0].rotation.z) * Math.min(1, dt * 6);
      }
      // 說話點頭
      if (st.talk > 0) {
        st.talk -= dt;
        neck.rotation.x = Math.sin(tt * 9) * 0.08;
        mouth.scale.y = 1 + Math.abs(Math.sin(tt * 18)) * 4;
      } else {
        neck.rotation.x *= 0.9;
        mouth.scale.y = 1;
        neck.rotation.y = Math.sin(tt * 0.5) * 0.25;
      }
      if (st.jump > 0) {
        st.jump -= dt;
        const k = 1 - st.jump / 0.6;
        body.position.y += Math.sin(k * Math.PI) * 0.45;
      }
    },
  };
}

/** 讓人物沿著路線（點陣列，循環）行走；被點選時停下來面向鏡頭 */
export function walker(app, person, path, speed = 1.1) {
  let seg = 0;
  let u = 0;
  let pause = 0;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const api = {
    stop(sec) { pause = sec; },
    update(dt) {
      if (pause > 0) {
        pause -= dt;
        person.st.walk *= 0.85;
        // 面向鏡頭
        const cam = app.camera.position;
        const want = Math.atan2(cam.x - person.root.position.x, cam.z - person.root.position.z);
        let d = want - person.root.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        person.root.rotation.y += d * Math.min(1, dt * 5);
        return;
      }
      a.copy(path[seg]);
      b.copy(path[(seg + 1) % path.length]);
      const len = a.distanceTo(b) || 1;
      u += (speed * dt) / len;
      if (u >= 1) { u = 0; seg = (seg + 1) % path.length; }
      person.root.position.lerpVectors(a, b, u);
      const want = Math.atan2(b.x - a.x, b.z - a.z);
      let d = want - person.root.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      person.root.rotation.y += d * Math.min(1, dt * 4);
      person.st.walk += (1 - person.st.walk) * Math.min(1, dt * 4);
    },
  };
  return api;
}

/** 依資料產生一句隨機台詞 */
export function lineFor(app, kind) {
  const all = app.data.all;
  const it = all.length ? pick(all) : null;
  const caps = app.data.capsules;
  const fut = caps.filter((c) => c.status === 'future');
  const d = it ? it.date.replaceAll('-', '.') : '';
  switch (kind) {
    case 'anchor':
      return it ? `回顧新聞：${d}，「${it.title}」。` : '各位觀眾好，歡迎來到梅高新聞時光膠囊館。';
    case 'reporter':
      return it ? `記者現場報導，${it.year} 年膠囊裡有一則：「${it.title}」！` : '記者在現場為您報導！';
    case 'student':
      return pick([
        it ? `原來 ${it.year} 年的學長姐有「${it.title}」！` : '好多新聞喔！',
        fut.length ? `${fut[fut.length - 1].year} 年的膠囊，會不會裝著我們的新聞？` : '膠囊好漂亮！',
        '點一顆膠囊就能打開那一年的剪報喔！',
      ]);
    case 'operator':
      return `印刷機準備就緒！資料庫共有 ${all.length} 則剪報，按我印一份號外。`;
    case 'tech':
      return `控制台報告：${caps.length} 顆膠囊，${fut.length} 顆封存待啟。`;
    case 'camera':
      return '攝影機就位，鏡頭對準主播台！';
    default:
      return '你好！';
  }
}
