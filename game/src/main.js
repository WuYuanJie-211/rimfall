// Rimfall: assemble the renderer, sky, isles and all the moving parts, then run one loop.
(function () {
  const RF = window.RF;
  const BELT = [1, 2, 3, 'dust'];
  const VOID_Y = 2;

  RF.Game = class Game {
    constructor() {
      this.canvas = document.getElementById('view');
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      });
      this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.setClearColor(0x0a1020, 1);

      this.scene = new THREE.Scene();
      this.scene.fog = new THREE.FogExp2(0x0c1422, 0.0065);
      this.camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 600);
      this.camera.rotation.order = 'YXZ';
      this.camEye = new THREE.Vector3();

      this.elapsed = 0;
      this.started = false;
      this.startedAt = 0;
      this.won = false;
      this.cinematic = false;
      this.shards = 0;
      this.shardIds = new Set();
      this.fallingCount = 0;
      this.minedCount = 0;
      this.placedCount = 0;
      this.falls = 0;
      this.promptText = '';
      this.promptTimer = 0;
      this.currentZone = '';
      this.respawning = false;
      this.voidT = 0;
      this.reformed = false;
      this.placedKeys = new Set();
      this.lockFailed = false;
      this.dragging = false;
      this.lastMX = 0;
      this.lastMY = 0;
      this.frameCount = 0;
      this.fpsTime = 0;

      this.input = {
        keys: {},
        pointerLocked: false,
        lookX: 0,
        lookY: 0,
        mineHeld: false,
        placeHeld: false,
      };
      this.inventory = { selected: 0, dust: 0 };

      // ---------------------------------------------------------------- world
      RF.buildAtlas();
      this.world = new RF.World();
      this.meta = RF.buildIsles(this.world);
      const solid = new THREE.MeshLambertMaterial({ map: RF.atlas.texture, vertexColors: true });
      const glow = new THREE.MeshBasicMaterial({ map: RF.atlas.texture, vertexColors: true, toneMapped: false });
      this.world.setMaterials({ solid, glow });
      this.world.buildAll();
      this.scene.add(this.world.group);

      this.player = new RF.Player(this.world, this.meta.spawn);
      this.particles = new RF.Particles(this.scene);
      this.falling = new RF.FallingBlocks(this.scene);
      this.audio = new RF.Audio();
      this.crumble = new RF.Crumble(this.world, this, this.meta, this.scene);
      this.portal = new RF.Portal(this.scene, this, this.meta);
      this.hud = new RF.HUD(this);

      this.el = {
        loading: document.getElementById('loading'),
        title: document.getElementById('title'),
        hud: document.getElementById('hud'),
        play: document.getElementById('playButton'),
        again: document.getElementById('againButton'),
      };

      this.buildSky();
      this.buildLights();
      this.buildMotes();
      this.bindEvents();
      this.previewRim();
      this.updateZone();

      this.clock = new THREE.Clock();
      this.tick = this.tick.bind(this);
      requestAnimationFrame(this.tick);

      // the title screen is a real, running shot of the isles
      if (RF.Shots) RF.Shots.init(this);
      this.el.loading.classList.add('gone');
    }

    // ---------------------------------------------------------------- scene dressing
    buildSky() {
      const mat = new THREE.MeshBasicMaterial({
        map: RF.atlas.skyTexture,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(430, 32, 20), mat);
      dome.renderOrder = -10;
      dome.frustumCulled = false;
      this.scene.add(dome);
      this.sky = dome;
    }

    buildLights() {
      const hemi = new THREE.HemisphereLight(0x9ec6e8, 0x2b1f2e, 1.15);
      this.scene.add(hemi);
      const sun = new THREE.DirectionalLight(0xffdcb0, 1.55);
      sun.position.set(-46, 82, 36);
      this.scene.add(sun);
      const rim = new THREE.DirectionalLight(0x7fe8dc, 0.5);
      rim.position.set(40, 24, -60);
      this.scene.add(rim);
    }

    buildMotes() {
      const n = 260;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = (Math.random() - .5) * 150;
        pos[i * 3 + 1] = 8 + Math.random() * 66;
        pos[i * 3 + 2] = -110 + Math.random() * 165;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        color: 0xffd9a6, size: .16, transparent: true, opacity: .55,
        blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
      });
      this.motes = new THREE.Points(geo, mat);
      this.motes.frustumCulled = false;
      this.scene.add(this.motes);
    }

    // ---------------------------------------------------------------- input
    bindEvents() {
      const input = this.input;

      window.addEventListener('keydown', (e) => {
        const k = e.key.toLowerCase();
        input.keys[k] = true;
        if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
        const n = parseInt(k, 10);
        if (n >= 1 && n <= BELT.length) this.hud.select(n - 1);
      });
      window.addEventListener('keyup', (e) => {
        input.keys[e.key.toLowerCase()] = false;
      });
      window.addEventListener('blur', () => {
        input.keys = {};
        input.mineHeld = false;
        input.placeHeld = false;
        this.dragging = false;
      });

      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      this.canvas.addEventListener('mousedown', (e) => {
        if (!this.started || this.won) return;
        this.audio.ensure();
        if (e.button === 0) input.mineHeld = true;
        if (e.button === 2) input.placeHeld = true;
        this.dragging = true;
        this.lastMX = e.clientX;
        this.lastMY = e.clientY;
        if (!this.lockFailed && document.pointerLockElement !== this.canvas) {
          try {
            const p = this.canvas.requestPointerLock();
            if (p && p.catch) p.catch(() => { this.lockFailed = true; });
          } catch (err) {
            this.lockFailed = true;
          }
        }
      });
      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) input.mineHeld = false;
        if (e.button === 2) input.placeHeld = false;
        this.dragging = false;
      });
      window.addEventListener('mousemove', (e) => {
        if (document.pointerLockElement === this.canvas) {
          input.lookX += e.movementX;
          input.lookY += e.movementY;
        } else if (this.dragging && this.started) {
          input.lookX += e.clientX - this.lastMX;
          input.lookY += e.clientY - this.lastMY;
          this.lastMX = e.clientX;
          this.lastMY = e.clientY;
        }
      });
      this.canvas.addEventListener('wheel', (e) => {
        if (!this.started) return;
        e.preventDefault();
        this.hud.select(this.inventory.selected + (e.deltaY > 0 ? 1 : -1));
      }, { passive: false });
      document.addEventListener('pointerlockchange', () => {
        input.pointerLocked = document.pointerLockElement === this.canvas;
      });
      document.addEventListener('pointerlockerror', () => {
        this.lockFailed = true;
        input.pointerLocked = false;
        this.showPrompt('Pointer lock is unavailable — drag to look, Q/E to turn.', 3.5);
      });

      window.addEventListener('resize', () => {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      });

      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.contextLost = true;
        this.el.loading.textContent = 'THE RENDERER FAULTED — REFRESH TO RETURN';
        this.el.loading.classList.remove('gone');
      }, false);
      this.canvas.addEventListener('webglcontextrestored', () => location.reload(), false);

      this.el.play.addEventListener('click', () => this.start());
      this.el.again.addEventListener('click', () => location.reload());
    }

    // ---------------------------------------------------------------- kick-off
    start() {
      if (this.started) return;
      this.started = true;
      this.startedAt = this.elapsed;
      this.el.title.classList.add('hidden');
      this.el.hud.classList.add('on');
      this.audio.ensure();
      this.audio.click();
      this.crumble.startAll(this.elapsed);
      this.showPrompt('The rims are going. Mine what you can and bridge the void.', 4.2);
      try {
        const p = this.canvas.requestPointerLock();
        if (p && p.catch) p.catch(() => { this.lockFailed = true; });
      } catch (err) {
        this.lockFailed = true;
      }
    }

    // ---------------------------------------------------------------- first-frame cracks
    previewRim() {
      const s = this.meta.spawn;
      // Choose rim blocks by where they land on screen, not by map coordinate, so the opening
      // shot always has cracked, dust-shedding blocks along the right side of the view.
      const cells = this.meta.crumble.lists.anchor
        .map((b) => {
          const dx = b.x + .5 - s.x, dz = b.z + .5 - s.z;
          const d = Math.hypot(dx, dz);
          let rel = Math.atan2(-dx, -dz) - s.yaw;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          return { b, d, rel };
        })
        .filter((o) => o.d > 2.5 && o.d < 20 && o.rel > -0.6 && o.rel < 0.45)
        .sort((a, b) => Math.abs(a.rel + .1) - Math.abs(b.rel + .1) || a.d - b.d)
        .slice(0, 12)
        .map((o) => o.b);
      this.previewCells = cells;
      this.previewFallClock = 0;
      cells.forEach((c, i) => this.crumble.forceCrack(c.x, c.y, c.z, i < 4 ? 1 : 0, 'anchor'));
      this.crumble.rebuildOverlay(0);
      this.previewClock = 0;
      cells.slice(0, 4).forEach((c) => {
        this.particles.spawn(c.x + .5, c.y + .9, c.z + .5, 0xffc061, 4, 1.6, 1.5, .1);
      });
    }

    // ---------------------------------------------------------------- title-screen debris
    // Purely cosmetic: crumbs shed off the rim and drop into the void while the run waits to
    // begin, so the first screen already shows the isle losing its edge.
    shedPreviewDebris(dt) {
      this.previewFallClock = (this.previewFallClock || 0) + dt;
      if (this.previewFallClock < 0.2 || !this.previewCells || !this.previewCells.length) return;
      this.previewFallClock = 0;
      const c = this.previewCells[(Math.random() * this.previewCells.length) | 0];
      const id = this.world.get(c.x, c.y, c.z) || RF.B.GREYSTONE;
      const def = RF.blockDef(id);
      const away = Math.atan2(c.x + .5 - this.player.pos.x, c.z + .5 - this.player.pos.z);
      const spread = () => (Math.random() - .5) * .4;
      // start just above the rim so the chunk is still in frame as it tips over the edge
      this.falling.spawn(
        c.x + .5 + Math.sin(away) * .55 + spread(),
        c.y + 2.2,
        c.z + .5 + Math.cos(away) * .55 + spread(),
        new THREE.Color(def.chip).getHex(),
        Math.sin(away) * (0.9 + Math.random() * .8),
        -0.5,
        Math.cos(away) * (0.9 + Math.random() * .8),
        0.6
      );
      this.particles.spawn(c.x + .5, c.y + .35, c.z + .5, def.chip, 2, 1.2, .9, .1);
    }

    // ---------------------------------------------------------------- block actions
    isPlayerPlaced(x, y, z) {
      return this.placedKeys.has(x + ',' + y + ',' + z);
    }

    isProtected(x, y, z) {
      const P = this.meta.portal;
      if (Math.abs(x - P.x) <= 3 && Math.abs(z - P.z) <= 2 && y >= P.y - 2 && y <= P.y + 6) return true;
      return false;
    }

    onMined(id, x, y, z) {
      this.minedCount++;
      this.placedKeys.delete(x + ',' + y + ',' + z);
      this.crumble.unfreezeAt(x, y, z);
      const def = RF.blockDef(id);
      this.audio.breakBlock();
      this.particles.spawn(x + .5, y + .5, z + .5, def.chip, 9, 2.5, .9, .12);
      if (this.minedCount === 1) this.showPrompt('Mined blocks can be put back — right-click with a block selected.', 3);
    }

    onCrumbled(x, y, z, id) {
      this.placedKeys.delete(x + ',' + y + ',' + z);
      this.world.touch(x, z);
    }

    tryPlace(target) {
      if (this.shards >= 4) {
        // still allowed; the arch only needs the walk back
      }
      const item = BELT[this.inventory.selected];
      if (item === 'dust') {
        if (this.inventory.dust <= 0) {
          this.showPrompt('No tuffdust left. The Saltglass and Rustbloom caches still hold some.', 3);
          return;
        }
        if (this.crumble.freeze(target.x, target.y, target.z, this.elapsed)) {
          this.inventory.dust--;
          this.showPrompt('Held for 20 seconds — ' + this.inventory.dust + ' tuffdust left.', 2);
        } else {
          this.showPrompt('Tuffdust only clings to a cracking rim block.', 2.2);
        }
        return;
      }
      const x = target.x + target.nx, y = target.y + target.ny, z = target.z + target.nz;
      if (!this.world.inside(x, y, z)) return;
      if (this.world.solid(x, y, z)) return;
      if (this.isProtected(x, y, z)) {
        this.showPrompt('The arch holds itself together — for now.', 1.8);
        return;
      }
      const p = this.player.pos;
      const overlap =
        p.x + .3 > x && p.x - .3 < x + 1 &&
        p.z + .3 > z && p.z - .3 < z + 1 &&
        p.y + 1.8 > y && p.y < y + 1;
      if (overlap) return;
      this.world.set(x, y, z, item);
      this.placedKeys.add(x + ',' + y + ',' + z);
      this.placedCount++;
      this.audio.place();
      this.particles.spawn(x + .5, y + .5, z + .5, RF.blockDef(item).chip, 4, 1.5, .5, .09);
    }

    // ---------------------------------------------------------------- progression
    takeShard(def) {
      this.shards++;
      this.shardIds.add(def.id);
      this.audio.pickup();
      this.particles.spawn(def.x, def.y, def.z, def.color, 30, 3.6, 1.4, .16);
      if (this.shards >= 4) {
        this.showPrompt('Four shards. The arch on Anchor Isle is waiting.', 4.5);
      } else {
        this.showPrompt(def.name + ' shard recovered — ' + this.shards + ' of 4.', 3.2);
      }
    }

    takeDust(charges) {
      this.inventory.dust += charges;
      this.audio.dustPickup();
      this.showPrompt('Tuffdust +' + charges + ' — slot 4 freezes a cracking block for 20s.', 3.6);
    }

    onPortalActivated() {
      if (this.won) return;
      this.won = true;
      this.wonAt = this.elapsed;
      this.hud.flashHurt();
      try { document.exitPointerLock(); } catch (err) {}
      setTimeout(() => {
        const t = Math.max(0, Math.round(this.elapsed - this.startedAt));
        const mm = String(Math.floor(t / 60)).padStart(2, '0');
        const ss = String(t % 60).padStart(2, '0');
        this.hud.showWin([
          ['TIME', mm + ':' + ss],
          ['VOID FALLS', String(this.falls)],
          ['BLOCKS MINED', String(this.minedCount)],
          ['BLOCKS PLACED', String(this.placedCount)],
        ]);
        this.audio.win();
      }, 1700);
    }

    showPrompt(text, seconds) {
      this.promptText = text;
      this.promptTimer = Math.max(this.promptTimer, seconds || 2.5);
    }

    // ---------------------------------------------------------------- zone + void
    updateZone() {
      const p = this.player.pos;
      let name = 'THE OPEN VOID';
      for (const isle of this.meta.isles) {
        const d = Math.hypot(p.x - isle.cx, p.z - isle.cz);
        if (d < isle.half + 2 && p.y > isle.top - (isle.id === 'hollowreef' ? 16 : 20)) {
          name = isle.name;
          break;
        }
      }
      this.currentZone = name;
    }

    beginVoid() {
      this.respawning = true;
      this.voidT = 0;
      this.reformed = false;
      this.falls++;
      this.hud.flashHurt();
      this.hud.showVoid();
      this.audio.hurt();
      this.audio.freeze();
      const p = this.player.pos;
      this.particles.spawn(p.x, p.y + 1, p.z, 0x9fe8ff, 36, 4.5, 1.8, .16);
      this.input.mineHeld = false;
      this.input.placeHeld = false;
    }

    updateVoid(dt) {
      this.voidT += dt;
      if (this.voidT > 1.05 && !this.reformed) {
        this.reformed = true;
        const s = this.meta.spawn;
        this.player.reset(s);
        this.particles.spawn(s.x, s.y + 1, s.z, 0x9fe8ff, 26, 3, 1.4, .14);
        this.showPrompt('The void spat you back — shards kept.', 3);
      }
      if (this.voidT > 1.95) this.respawning = false;
    }

    // ---------------------------------------------------------------- loop
    tick() {
      requestAnimationFrame(this.tick);
      if (this.contextLost) return;
      const dt = Math.min(.05, this.clock.getDelta());
      this.elapsed += dt;
      const input = this.input;

      if (this.promptTimer > 0) this.promptTimer = Math.max(0, this.promptTimer - dt);

      if (this.started && !this.cinematic && !this.won && !this.respawning) {
        this.player.update(dt, input, this);
        this.crumble.update(dt, this.elapsed);
        if (this.player.pos.y < VOID_Y) this.beginVoid();
        this.zoneClock = (this.zoneClock || 0) + dt;
        if (this.zoneClock > .35) {
          this.zoneClock = 0;
          this.updateZone();
        }
      } else if (!this.started && !this.cinematic) {
        // before the run begins the rims only crack and shed dust; nothing falls yet
        this.previewClock += dt;
        if (this.previewClock > .3 && this.previewCells) {
          this.previewClock = 0;
          const c = this.previewCells[(Math.random() * this.previewCells.length) | 0];
          this.particles.spawn(c.x + .5, c.y + 1, c.z + .5, 0xffc061, 1, 1.2, 1.1, .09);
        }
        this.shedPreviewDebris(dt);
      }

      // the cover shot wants the same falling rim in frame
      if (this.cinematic && RF.Shots && RF.Shots.mode === 'cover') this.shedPreviewDebris(dt);

      if (this.respawning) this.updateVoid(dt);

      // keep edited/crumbling chunks in step with the voxel data
      this.world.rebuildDirty(6);

      // cracking blocks always shed a few embers before they go
      this.emberClock = (this.emberClock || 0) + dt;
      if (this.crumble.active.length && this.emberClock > .12) {
        this.emberClock = 0;
        const a = this.crumble.active[(Math.random() * this.crumble.active.length) | 0];
        this.particles.spawn(
          a.x + .5 + (Math.random() - .5) * .7,
          a.y + .4 + Math.random() * .7,
          a.z + .5 + (Math.random() - .5) * .7,
          0xffb968, 1, .7, 1.3, .07
        );
      }

      this.particles.update(dt);
      this.falling.update(dt);
      this.portal.update(dt, this.elapsed);
      this.hud.update(dt, this.elapsed);

      if (this.motes) {
        this.motes.rotation.y += dt * .012;
        this.motes.material.opacity = .42 + .14 * Math.sin(this.elapsed * .6);
      }

      const eye = this.player.eye(this.camEye);
      this.camera.position.copy(eye);
      this.camera.rotation.set(this.player.pitch, this.player.yaw, 0, 'YXZ');

      this.renderer.render(this.scene, this.camera);
      this.watchFps(dt);
    }

    watchFps(dt) {
      this.frameCount++;
      this.fpsTime += dt;
      if (this.fpsTime >= 1.6) {
        const fps = this.frameCount / this.fpsTime;
        if (fps < 45 && this.dpr > 1) {
          this.dpr = 1;
          this.renderer.setPixelRatio(1);
          this.renderer.setSize(window.innerWidth, window.innerHeight, false);
        }
        this.frameCount = 0;
        this.fpsTime = 0;
      }
    }
  };

  function boot() {
    try {
      window.game = new RF.Game();
    } catch (err) {
      const l = document.getElementById('loading');
      if (l) {
        l.textContent = 'RIMFALL FAILED TO WAKE — ' + (err && err.message ? err.message : err);
        l.classList.remove('gone');
      }
      console.error(err);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
