// The twist: every isle sheds its rim in waves. Crack -> shake -> fall, with a legible amber
// fissure overlay, debris, a low rumble, and tuffdust that freezes a block's countdown for 20s.
(function () {
  const RF = (window.RF = window.RF || {});
  const FREEZE_SECONDS = 20;

  RF.Crumble = class Crumble {
    constructor(world, game, meta, scene) {
      this.world = world;
      this.game = game;
      this.meta = meta;
      this.active = [];
      this.frozen = new Map(); // key -> { x, y, z, until, hex }
      this.allKeys = new Set();
      this.states = new Map();
      this.overlayDirty = true;
      this.overlayTimer = 0;

      meta.crumble.config.forEach((cfg) => {
        this.states.set(cfg.id, {
          cfg,
          started: false,
          queue: (meta.crumble.lists[cfg.id] || []).slice(),
          idx: 0,
          next: 0,
        });
        (meta.crumble.lists[cfg.id] || []).forEach((b) => this.allKeys.add(b.x + ',' + b.y + ',' + b.z));
      });

      const g = new THREE.BufferGeometry();
      this.overlayGeo = g;
      this.overlay = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
        map: RF.atlas.crackTexture, color: 0xffbf63, transparent: true, opacity: .95,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      }));
      this.overlay.frustumCulled = false;
      scene.add(this.overlay);

      this.frost = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1.035, 1.035, 1.035),
        new THREE.MeshBasicMaterial({ map: RF.atlas.frostTexture, color: 0xbdefff, transparent: true, opacity: .82, depthWrite: false }),
        40
      );
      this.frost.frustumCulled = false;
      this.frost.count = 0;
      scene.add(this.frost);

      this.rings = new THREE.InstancedMesh(
        new THREE.TorusGeometry(0.55, 0.035, 4, 22),
        new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }),
        40
      );
      this.rings.frustumCulled = false;
      this.rings.count = 0;
      scene.add(this.rings);

      this.tmpM = new THREE.Matrix4();
      this.tmpQ = new THREE.Quaternion();
      this.tmpE = new THREE.Euler();
      this.tmpV = new THREE.Vector3();
      this.tmpS = new THREE.Vector3(1, 1, 1);
      this.waveSoundCd = 0;
      this.lastFall = 0;
    }

    start(id, elapsed) {
      const st = this.states.get(id);
      if (!st || st.started) return;
      st.started = true;
      st.next = elapsed + (id === 'anchor' ? 1.2 : 0.5);
      if (id === 'anchor') this.game.audio.crumbleWave();
    }

    startAll(elapsed) { this.states.forEach((s, id) => this.start(id, elapsed)); }

    isCandidate(x, y, z) { return this.allKeys.has(x + ',' + y + ',' + z); }

    frozenRemaining(x, y, z, elapsed) {
      const f = this.frozen.get(x + ',' + y + ',' + z);
      if (!f) return 0;
      return Math.max(0, f.until - elapsed);
    }

    freeze(x, y, z, elapsed) {
      if (!this.isCandidate(x, y, z)) return false;
      if (!this.world.solid(x, y, z)) return false;
      const key = x + ',' + y + ',' + z;
      this.frozen.set(key, { x, y, z, until: elapsed + FREEZE_SECONDS });
      this.overlayDirty = true;
      this.game.audio.freeze();
      this.game.particles.spawn(x + .5, y + 1.1, z + .5, 0xbff4ff, 16, 2.4, .8, .12);
      return true;
    }

    unfreezeAt(x, y, z) {
      this.frozen.delete(x + ',' + y + ',' + z);
    }

    markWave(st) {
      let placed = 0, guard = 0;
      while (placed < st.cfg.wave && guard < st.queue.length * 2 + 8) {
        guard++;
        if (st.idx >= st.queue.length) break;
        const b = st.queue[st.idx++];
        if (!this.world.solid(b.x, b.y, b.z)) continue;
        // Blocks the player placed are stable by design: they never join a wave.
        if (this.game.isPlayerPlaced(b.x, b.y, b.z)) continue;
        if (this.frozenRemaining(b.x, b.y, b.z, this.game.elapsed) > 0) {
          st.queue.push(b); // try again in a later wave
          continue;
        }
        this.active.push({ x: b.x, y: b.y, z: b.z, t: 0, stage: 0, cfg: st.cfg });
        placed++;
      }
      if (placed) {
        this.game.audio.crumbleWave();
        this.overlayDirty = true;
      }
      return placed;
    }

    forceCrack(x, y, z, stage, id) {
      const cfg = (this.states.get(id || 'anchor') || this.states.get('anchor')).cfg;
      if (!this.world.solid(x, y, z)) return;
      this.active.push({ x, y, z, t: (stage || 0) * cfg.warn / 2, stage: stage || 0, cfg });
      this.overlayDirty = true;
    }

    update(dt, elapsed) {
      const p = this.game.player.pos;
      this.waveSoundCd = Math.max(0, this.waveSoundCd - dt);

      this.states.forEach((st, id) => {
        if (!st.started) {
          const d = Math.hypot(p.x - st.cfg.cx, p.z - st.cfg.cz);
          if (d < 78 || elapsed > 12) this.start(id, elapsed);
        }
        if (!st.started) return;
        if (st.idx < st.queue.length && elapsed >= st.next) {
          this.markWave(st);
          st.next = elapsed + st.cfg.interval;
        }
      });

      let changed = false;
      for (let i = this.active.length - 1; i >= 0; i--) {
        const a = this.active[i];
        if (!this.world.solid(a.x, a.y, a.z)) { this.active.splice(i, 1); changed = true; continue; }
        if (this.frozenRemaining(a.x, a.y, a.z, elapsed) > 0) continue;
        a.t += dt;
        const stage = a.t < a.cfg.warn * 0.45 ? 0 : 1;
        if (stage !== a.stage) { a.stage = stage; changed = true; }
        if (a.t >= a.cfg.warn) {
          this.fall(a, elapsed);
          this.active.splice(i, 1);
          changed = true;
        }
      }
      if (changed) this.overlayDirty = true;

      // cracked overlay follows the shaking blocks
      this.overlayTimer -= dt;
      if (this.overlayDirty || (this.active.length && this.overlayTimer <= 0)) {
        this.rebuildOverlay(elapsed);
        this.overlayDirty = false;
        this.overlayTimer = 0.12;
      }

      this.updateFrost(elapsed);
    }

    fall(a, elapsed) {
      const id = this.world.get(a.x, a.y, a.z);
      const def = RF.blockDef(id);
      this.world.remove(a.x, a.y, a.z);
      this.game.onCrumbled(a.x, a.y, a.z, id);
      this.game.falling.spawn(a.x + .5, a.y + .5, a.z + .5, def.chip || 0x8899aa, (Math.random() - .5) * 1.1, .4, (Math.random() - .5) * 1.1, 1);
      this.game.particles.spawn(a.x + .5, a.y + .8, a.z + .5, 0xffc061, 7, 2.2, .9, .12);
      if (elapsed - this.lastFall > .25) { this.game.audio.fall(); this.lastFall = elapsed; }
      this.game.fallingCount++;
    }

    rebuildOverlay(elapsed) {
      const pos = [], uv = [];
      const jitter = (x, y, z) => {
        const s = elapsed * 26 + x * 1.7 + y * 2.3 + z * 3.1;
        return new THREE.Vector3(Math.sin(s) * .035, Math.cos(s * 1.3) * .03, Math.sin(s * .8) * .035);
      };
      const faces = [
        { n: [1, 0, 0], v: [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]] },
        { n: [-1, 0, 0], v: [[0, 0, 1], [0, 0, 0], [0, 1, 0], [0, 1, 1]] },
        { n: [0, 1, 0], v: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]] },
        { n: [0, -1, 0], v: [[0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]] },
        { n: [0, 0, 1], v: [[1, 0, 1], [0, 0, 1], [0, 1, 1], [1, 1, 1]] },
        { n: [0, 0, -1], v: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]] },
      ];
      for (const a of this.active) {
        const j = a.stage ? jitter(a.x, a.y, a.z) : new THREE.Vector3();
        for (const f of faces) {
          if (this.world.solid(a.x + f.n[0], a.y + f.n[1], a.z + f.n[2])) continue;
          const base = pos.length / 3;
          for (const v of f.v) {
            pos.push(a.x + v[0] + f.n[0] * .012 + j.x, a.y + v[1] + f.n[1] * .012 + j.y, a.z + v[2] + f.n[2] * .012 + j.z);
          }
          uv.push(0, 0, 1, 0, 1, 1, 0, 1);
          this.overlayGeo.setIndex;
          (this.overlayGeo.userData.idx || (this.overlayGeo.userData.idx = [])).push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
      const g = this.overlayGeo;
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(this.overlayGeo.userData.idx || []);
      this.overlayGeo.userData.idx = [];
      g.computeBoundingSphere();
      this.overlay.visible = pos.length > 0;
    }

    updateFrost(elapsed) {
      let n = 0, r = 0;
      for (const [key, f] of this.frozen) {
        const left = f.until - elapsed;
        if (left <= 0) { this.frozen.delete(key); this.overlayDirty = true; continue; }
        if (!this.world.solid(f.x, f.y, f.z)) { this.frozen.delete(key); continue; }
        const pulse = .5 + .5 * Math.sin(elapsed * 6);
        this.tmpM.compose(this.tmpV.set(f.x + .5, f.y + .5, f.z + .5), this.tmpQ.identity(), this.tmpS.set(1, 1, 1));
        this.frost.setMatrixAt(n++, this.tmpM);
        this.tmpE.set(-Math.PI / 2, 0, elapsed * .6);
        this.tmpM.compose(this.tmpV.set(f.x + .5, f.y + 1.02, f.z + .5), this.tmpQ.setFromEuler(this.tmpE), this.tmpS.setScalar(.72 + .28 * (left / FREEZE_SECONDS) + pulse * .04));
        this.rings.setMatrixAt(r++, this.tmpM);
      }
      this.frost.count = Math.min(n, 40);
      this.rings.count = Math.min(r, 40);
      this.frost.instanceMatrix.needsUpdate = true;
      this.rings.instanceMatrix.needsUpdate = true;
    }

    nearestFrozen(elapsed) {
      const p = this.game.player.pos;
      let best = null, bestD = 1e9;
      for (const f of this.frozen.values()) {
        const d = Math.hypot(f.x + .5 - p.x, f.y + .5 - p.y, f.z + .5 - p.z);
        if (d < bestD) { bestD = d; best = f; }
      }
      return best ? { f: best, left: Math.max(0, best.until - elapsed) } : null;
    }
  };
})();
