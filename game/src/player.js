// The walker: AABB collision, a DDA block ray, and mining/placing with a short progress timer.
(function () {
  const RF = (window.RF = window.RF || {});
  const HW = 0.3, HEIGHT = 1.8, EYE = 1.62;

  RF.Player = class Player {
    constructor(world, spawn) {
      this.world = world;
      this.spawn = spawn;
      this.pos = new THREE.Vector3(spawn.x, spawn.y, spawn.z);
      this.vel = new THREE.Vector3();
      this.yaw = spawn.yaw || 0;
      this.pitch = spawn.pitch || 0;
      this.grounded = false;
      this.mineTarget = null;
      this.mineProgress = 0;
      this.placeCd = 0;
      this.walkPhase = 0;
      this.reset(spawn);
    }

    reset(spawn) {
      const s = spawn || this.spawn;
      this.pos.set(s.x, s.y, s.z);
      this.vel.set(0, 0, 0);
      this.yaw = s.yaw || 0;
      this.pitch = s.pitch || 0;
      this.grounded = false;
      this.mineTarget = null;
      this.mineProgress = 0;
    }

    eye(out) {
      return (out || new THREE.Vector3()).set(this.pos.x, this.pos.y + EYE, this.pos.z);
    }

    boxHits(x, y, z) {
      const x0 = Math.floor(x - HW), x1 = Math.floor(x + HW);
      const y0 = Math.floor(y + 0.001), y1 = Math.floor(y + HEIGHT - 0.001);
      const z0 = Math.floor(z - HW), z1 = Math.floor(z + HW);
      for (let bx = x0; bx <= x1; bx++)
        for (let by = y0; by <= y1; by++)
          for (let bz = z0; bz <= z1; bz++)
            if (this.world.solid(bx, by, bz)) return true;
      return false;
    }

    hitsAt(x, y, z) {
      // shrink the feet a hair so standing exactly on a block top is not a collision
      return this.boxHits(x, y + 0.002, z);
    }

    tryMove(dx, dy, dz) {
      // X
      if (dx) {
        const nx = this.pos.x + dx;
        if (!this.boxHits(nx, this.pos.y, this.pos.z)) this.pos.x = nx;
        else this.vel.x = 0;
      }
      // Z
      if (dz) {
        const nz = this.pos.z + dz;
        if (!this.boxHits(this.pos.x, this.pos.y, nz)) this.pos.z = nz;
        else this.vel.z = 0;
      }
      // Y
      if (dy) {
        const ny = this.pos.y + dy;
        if (!this.boxHits(this.pos.x, ny, this.pos.z)) this.pos.y = ny;
        else {
          if (dy < 0) { this.grounded = true; this.snapToGround(); }
          this.vel.y = 0;
        }
      }
    }

    snapToGround() {
      const x0 = Math.floor(this.pos.x - HW), x1 = Math.floor(this.pos.x + HW);
      const z0 = Math.floor(this.pos.z - HW), z1 = Math.floor(this.pos.z + HW);
      let best = -Infinity;
      for (let bx = x0; bx <= x1; bx++)
        for (let bz = z0; bz <= z1; bz++)
          for (let by = Math.floor(this.pos.y + 1.7); by >= Math.floor(this.pos.y - 1.2); by--)
            if (this.world.solid(bx, by, bz) && by + 1 <= this.pos.y + 0.31) best = Math.max(best, by + 1);
      if (best > -Infinity) this.pos.y = best;
    }

    update(dt, input, game) {
      const accel = this.grounded ? 46 : 18;
      const maxSpeed = 4.35;
      let ix = 0, iz = 0;
      if (input.keys['w'] || input.keys['arrowup']) iz -= 1;
      if (input.keys['s'] || input.keys['arrowdown']) iz += 1;
      if (input.keys['a'] || input.keys['arrowleft']) ix -= 1;
      if (input.keys['d'] || input.keys['arrowright']) ix += 1;
      const len = Math.hypot(ix, iz) || 1;
      ix /= len; iz /= len;
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      // yaw 0 looks down -Z
      const wishX = ix * cos + iz * sin;
      const wishZ = -ix * sin + iz * cos;
      this.vel.x += (wishX * maxSpeed - this.vel.x) * Math.min(1, accel * dt);
      this.vel.z += (wishZ * maxSpeed - this.vel.z) * Math.min(1, accel * dt);
      if (Math.abs(this.vel.x) < .004) this.vel.x = 0;
      if (Math.abs(this.vel.z) < .004) this.vel.z = 0;

      if (input.keys['q']) this.yaw += 1.9 * dt;
      if (input.keys['e']) this.yaw -= 1.9 * dt;
      if (input.pointerLocked) {
        this.yaw -= input.lookX * 0.0024;
        this.pitch -= input.lookY * 0.0024;
      }
      input.lookX = 0; input.lookY = 0;
      this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));

      const wantJump = input.keys[' '] || input.keys['space'];
      if (wantJump && this.grounded) { this.vel.y = 7.9; this.grounded = false; game.audio.tap(); }

      this.vel.y -= 21 * dt;
      if (this.vel.y < -34) this.vel.y = -34;

      this.grounded = false;
      const speed = Math.hypot(this.vel.x, this.vel.z);
      this.walkPhase += speed * dt * 2.2;
      const steps = Math.max(1, Math.ceil((Math.abs(this.vel.x) + Math.abs(this.vel.y) + Math.abs(this.vel.z)) * dt / 0.18));
      for (let i = 0; i < steps; i++) {
        this.tryMove(this.vel.x * dt / steps, this.vel.y * dt / steps, this.vel.z * dt / steps);
        if (this.vel.y === 0) break;
      }
      if (this.vel.y <= 0 && this.boxHits(this.pos.x, this.pos.y - 0.07, this.pos.z)) this.grounded = true;

      // play work
      this.placeCd = Math.max(0, this.placeCd - dt);
      const target = this.raycast(6.2);
      if (input.mineHeld && target) {
        if (!this.mineTarget || this.mineTarget.x !== target.x || this.mineTarget.y !== target.y || this.mineTarget.z !== target.z) {
          this.mineTarget = { x: target.x, y: target.y, z: target.z };
          this.mineProgress = 0;
        }
        if (!game.isProtected(target.x, target.y, target.z)) {
          const id = this.world.get(target.x, target.y, target.z);
          const def = RF.blockDef(id);
          const need = 0.32 + def.hard * 0.62;
          this.mineProgress += dt / need;
          this.tapCd = (this.tapCd || 0) - dt;
          if (this.tapCd <= 0) {
            this.tapCd = 0.17;
            game.audio.tap();
            game.particles.spawn(target.x + .5, target.y + .5, target.z + .5, def.chip, 2, 1.5, .5, .11);
          }
          if (this.mineProgress >= 1) {
            this.world.remove(target.x, target.y, target.z);
            game.onMined(id, target.x, target.y, target.z);
            this.mineTarget = null;
            this.mineProgress = 0;
          }
        } else {
          game.showPrompt('The portal frame is older than the isles.', 1.4);
        }
      } else {
        this.mineTarget = null;
        this.mineProgress = 0;
      }

      if (input.placeHeld && target && this.placeCd <= 0) {
        this.placeCd = 0.2;
        game.tryPlace(target);
        input.placeHeld = false;
      }
      if (input.mineHeld) input.mineHeld = true;
    }

    raycast(maxDist) {
      const eye = this.eye();
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
      let ix = Math.floor(eye.x), iy = Math.floor(eye.y), iz = Math.floor(eye.z);
      const stepX = dir.x >= 0 ? 1 : -1, stepY = dir.y >= 0 ? 1 : -1, stepZ = dir.z >= 0 ? 1 : -1;
      const tdx = dir.x !== 0 ? Math.abs(1 / dir.x) : Infinity;
      const tdy = dir.y !== 0 ? Math.abs(1 / dir.y) : Infinity;
      const tdz = dir.z !== 0 ? Math.abs(1 / dir.z) : Infinity;
      let tmx = dir.x !== 0 ? ((stepX > 0 ? ix + 1 - eye.x : eye.x - ix) / Math.abs(dir.x)) : Infinity;
      let tmy = dir.y !== 0 ? ((stepY > 0 ? iy + 1 - eye.y : eye.y - iy) / Math.abs(dir.y)) : Infinity;
      let tmz = dir.z !== 0 ? ((stepZ > 0 ? iz + 1 - eye.z : eye.z - iz) / Math.abs(dir.z)) : Infinity;
      let nx = 0, ny = 0, nz = 0, t = 0;
      for (let guard = 0; guard < 120; guard++) {
        if (this.world.solid(ix, iy, iz)) {
          return { x: ix, y: iy, z: iz, nx, ny, nz, dist: t, dir };
        }
        if (tmx < tmy && tmx < tmz) { ix += stepX; t = tmx; tmx += tdx; nx = -stepX; ny = 0; nz = 0; }
        else if (tmy < tmz) { iy += stepY; t = tmy; tmy += tdy; nx = 0; ny = -stepY; nz = 0; }
        else { iz += stepZ; t = tmz; tmz += tdz; nx = 0; ny = 0; nz = -stepZ; }
        if (t > maxDist) break;
      }
      return null;
    }

    collidePlayerPlace(x, y, z) {
      return this.boxHits(x, y, z);
    }
  };
})();
