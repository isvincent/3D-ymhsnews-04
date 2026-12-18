import * as THREE from 'three';
import gsap from 'gsap';

// Rapier 物理：印刷機「號外」報紙落地堆疊。載入失敗時改用 GSAP 簡易掉落。
const RAPIER_URL = 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.14.0/+esm';
const MAX = 36;

export class Physics {
  constructor(scene) {
    this.scene = scene;
    this.R = null;
    this.world = null;
    this.items = [];
    this.acc = 0;
  }

  async init() {
    try {
      const mod = await import(RAPIER_URL);
      const R = mod.default || mod;
      await R.init();
      this.R = R;
      this.world = new R.World({ x: 0, y: -9.81, z: 0 });
      this.world.createCollider(R.ColliderDesc.cuboid(80, 0.5, 80).setTranslation(0, -0.5, 0));
      return true;
    } catch (e) {
      console.warn('Rapier 未載入，改用簡易動畫', e);
      return false;
    }
  }

  /** 加一個靜態方塊碰撞體（例如收件箱、桌面） */
  addStaticBox(center, half) {
    if (!this.world) return;
    this.world.createCollider(this.R.ColliderDesc.cuboid(half.x, half.y, half.z).setTranslation(center.x, center.y, center.z));
  }

  spawn(mesh, pos, vel) {
    this.scene.add(mesh);
    mesh.position.copy(pos);
    mesh.rotation.set(Math.random() * 0.6, Math.random() * Math.PI, Math.random() * 0.6);
    if (this.world) {
      const R = this.R;
      const q = mesh.quaternion;
      const body = this.world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(pos.x, pos.y, pos.z)
          .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
          .setLinvel(vel.x, vel.y, vel.z)
          .setAngvel({ x: Math.random() * 4 - 2, y: Math.random() * 4 - 2, z: Math.random() * 4 - 2 })
          .setLinearDamping(0.6)
          .setAngularDamping(0.8)
          .setCcdEnabled(true),
      );
      const p = mesh.geometry.parameters;
      this.world.createCollider(
        R.ColliderDesc.cuboid(p.width / 2, Math.max(0.03, p.height / 2), p.depth / 2).setFriction(0.9).setRestitution(0.05),
        body,
      );
      this.items.push({ mesh, body });
    } else {
      const land = pos.clone().add(new THREE.Vector3(vel.x * 0.35, 0, vel.z * 0.35));
      land.y = 0.03 + this.items.length * 0.012;
      gsap.to(mesh.position, { x: land.x, z: land.z, duration: 0.9, ease: 'power1.out' });
      gsap.to(mesh.position, { y: land.y, duration: 0.9, ease: 'bounce.out' });
      gsap.to(mesh.rotation, { x: 0, z: 0, y: mesh.rotation.y + 2, duration: 0.9 });
      this.items.push({ mesh, body: null });
    }
    while (this.items.length > MAX) this.remove(this.items.shift());
  }

  remove(it) {
    this.scene.remove(it.mesh);
    if (it.body && this.world) this.world.removeRigidBody(it.body);
  }

  update(dt) {
    if (!this.world) return;
    this.acc += Math.min(dt, 0.1);
    const step = 1 / 60;
    let n = 0;
    while (this.acc >= step && n < 4) {
      this.world.step();
      this.acc -= step;
      n++;
    }
    for (const it of this.items) {
      const t = it.body.translation();
      const r = it.body.rotation();
      it.mesh.position.set(t.x, t.y, t.z);
      it.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }
}
