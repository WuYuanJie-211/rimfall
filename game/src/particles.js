// Pooled instanced effects: chip debris for mining/crumbling and full-size blocks sloughing off
// an isle's edge. One draw call each, nothing allocated per spawn.
(function () {
  const RF = (window.RF = window.RF || {});

  RF.Particles = class Particles {
    constructor(scene) {
      this.max = 240;
      const geo = new THREE.BoxGeometry(0.13, 0.13, 0.13);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
      this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.mesh.frustumCulled = false;
      this.mesh.count = 0;
      scene.add(this.mesh);
      this.items = [];
      this.matrix = new THREE.Matrix4();
      this.quat = new THREE.Quaternion();
      this.euler = new THREE.Euler();
      this.scale = new THREE.Vector3();
      this.pos = new THREE.Vector3();
      this.color = new THREE.Color();
      for (let i = 0; i < this.max; i++) this.items.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, max: 1, size: .13, r: 0, g: 0, b: 0 });
    }

    spawn(x, y, z, hex, count, speed, life, size) {
      const c = new THREE.Color(hex);
      for (let i = 0; i < count; i++) {
        let slot = this.items.find((p) => !p.alive);
        if (!slot) break;
        slot.alive = true;
        slot.x = x + (Math.random() - .5) * .7;
        slot.y = y + (Math.random() - .5) * .7;
        slot.z = z + (Math.random() - .5) * .7;
        const a = Math.random() * Math.PI * 2;
        const up = speed * (.4 + Math.random());
        slot.vx = Math.cos(a) * speed * (.3 + Math.random() * .7);
        slot.vz = Math.sin(a) * speed * (.3 + Math.random() * .7);
        slot.vy = up;
        slot.max = slot.life = life * (.6 + Math.random() * .7);
        slot.size = size * (.6 + Math.random() * .8);
        slot.r = c.r * (.8 + Math.random() * .3);
        slot.g = c.g * (.8 + Math.random() * .3);
        slot.b = c.b * (.8 + Math.random() * .3);
      }
    }

    update(dt) {
      let n = 0;
      for (const p of this.items) {
        if (!p.alive) continue;
        p.life -= dt;
        if (p.life <= 0) { p.alive = false; continue; }
        p.vy -= 15 * dt;
        p.vx *= 1 - 1.8 * dt;
        p.vz *= 1 - 1.8 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const k = Math.min(1, p.life / p.max);
        this.euler.set(p.life * 5, p.life * 3.4, 0);
        this.quat.setFromEuler(this.euler);
        this.scale.setScalar(p.size * (.35 + .65 * k));
        this.matrix.compose(this.pos.set(p.x, p.y, p.z), this.quat, this.scale);
        this.mesh.setMatrixAt(n, this.matrix);
        this.color.setRGB(p.r, p.g, p.b);
        this.mesh.setColorAt(n, this.color);
        n++;
        if (n >= this.max) break;
      }
      this.mesh.count = n;
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  };

  RF.FallingBlocks = class FallingBlocks {
    constructor(scene) {
      this.max = 48;
      const geo = new THREE.BoxGeometry(.9, .9, .9);
      const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
      this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.mesh.frustumCulled = false;
      this.mesh.count = 0;
      scene.add(this.mesh);
      this.items = [];
      this.m = new THREE.Matrix4();
      this.q = new THREE.Quaternion();
      this.e = new THREE.Euler();
      this.s = new THREE.Vector3(1, 1, 1);
      this.v = new THREE.Vector3();
      this.c = new THREE.Color();
      for (let i = 0; i < this.max; i++) this.items.push({ alive: false, x: 0, y: 0, z: 0, vy: 0, vx: 0, vz: 0, spin: 0, life: 4, hex: 0xffffff, scale: 1 });
    }

    spawn(x, y, z, hex, vx, vy, vz, gravityScale) {
      const slot = this.items.find((p) => !p.alive);
      if (!slot) return;
      slot.alive = true;
      slot.x = x; slot.y = y; slot.z = z;
      slot.vx = vx || 0; slot.vy = vy == null ? 1 : vy; slot.vz = vz || 0;
      slot.spin = (Math.random() - .5) * 4;
      slot.life = 6;
      slot.hex = hex;
      slot.gravity = gravityScale == null ? 1 : gravityScale;
    }

    update(dt) {
      let n = 0;
      for (const p of this.items) {
        if (!p.alive) continue;
        p.vy -= 20 * p.gravity * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.life -= dt;
        if (p.y < 4 || p.life <= 0) { p.alive = false; continue; }
        this.e.set(p.life * p.spin, p.life * p.spin * .7, 0);
        this.q.setFromEuler(this.e);
        this.m.compose(this.v.set(p.x, p.y, p.z), this.q, this.s);
        this.mesh.setMatrixAt(n, this.m);
        this.mesh.setColorAt(n, this.c.setHex(p.hex));
        n++;
        if (n >= this.max) break;
      }
      this.mesh.count = n;
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  };
})();
