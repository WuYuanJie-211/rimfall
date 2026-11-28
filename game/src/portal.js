// Shards, tuffdust pickups and the broken arch. The four sockets fill as shards come home; when
// all four are back and the walker stands before the arch, the portal wakes.
(function () {
  const RF = (window.RF = window.RF || {});

  function glowSprite(hex, size) {
    const mat = new THREE.SpriteMaterial({
      map: RF.atlas.glowTexture, color: hex, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const s = new THREE.Sprite(mat);
    s.scale.set(size, size, 1);
    return s;
  }

  function beam(hex, height, width) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      map: RF.atlas.beamTexture, color: hex, transparent: true, opacity: .62,
      depthWrite: false, side: THREE.DoubleSide,
      fog: false, toneMapped: false,
    });
    for (let i = 0; i < 2; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
      p.rotation.y = i * Math.PI / 2;
      p.position.y = height / 2;
      g.add(p);
    }
    return g;
  }

  RF.Portal = class Portal {
    constructor(scene, game, meta) {
      this.game = game;
      this.meta = meta;
      this.group = new THREE.Group();
      this.group.name = 'portal';
      scene.add(this.group);
      this.activated = false;
      this.litSockets = 0;
      this.age = 0;

      // ------------------------------------------------------------- shards
      this.shards = meta.shardMeshDefs.map((def, i) => {
        const mat = new THREE.MeshBasicMaterial({ color: def.color, toneMapped: false });
        const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(.3, 0), mat);
        mesh.position.set(def.x, def.y, def.z);
        mesh.rotation.y = i * 1.2;
        this.group.add(mesh);

        const halo = glowSprite(def.color, 2.9);
        halo.position.copy(mesh.position);
        this.group.add(halo);

        const col = beam(def.color, 30, 1.5);
        col.position.set(def.x, def.y - .2, def.z);
        this.group.add(col);

        const motes = [];
        for (let k = 0; k < 3; k++) {
          const m = glowSprite(def.color, .34);
          m.position.set(def.x, def.y, def.z);
          this.group.add(m);
          motes.push(m);
        }
        return { def, mesh, halo, col, motes, taken: false, i };
      });

      // ------------------------------------------------------------- dust
      this.dust = meta.pickups.map((p) => {
        const g = new THREE.Group();
        const core = new THREE.Mesh(
          new THREE.IcosahedronGeometry(.17, 0),
          new THREE.MeshBasicMaterial({ color: 0xd8fbff, toneMapped: false })
        );
        g.add(core);
        const halo = glowSprite(0xa8e9ff, 1.35);
        g.add(halo);
        g.position.set(p.x, p.y + .45, p.z);
        this.group.add(g);
        return { def: p, g, halo, taken: false };
      });

      // ------------------------------------------------------------- arch
      const P = meta.portal;
      this.swirl = new THREE.Mesh(
        new THREE.PlaneGeometry(2.75, 4.55),
        new THREE.MeshBasicMaterial({
          map: RF.atlas.swirlTexture, transparent: true, opacity: 0,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          toneMapped: false,
        })
      );
      this.swirl.position.set(P.x, P.y + 2.4, P.z + .52);
      this.group.add(this.swirl);

      this.portalBeam = beam(0xffcc7a, 42, 2.4);
      this.portalBeam.position.set(P.x, P.y, P.z + .3);
      this.portalBeam.visible = false;
      this.group.add(this.portalBeam);

      this.sockets = P.sockets.map((pos) => {
        const mat = new THREE.MeshBasicMaterial({ color: 0x2e3852, toneMapped: false });
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(.22, 0), mat);
        m.position.copy(pos);
        this.group.add(m);
        const halo = glowSprite(0xffd47a, 0);
        halo.position.copy(pos);
        this.group.add(halo);
        return { m, halo, mat, lit: false };
      });

      this.tmp = new THREE.Vector3();
    }

    update(dt, elapsed) {
      this.age += dt;
      const p = this.game.player.pos;

      // shards drift, spin and offer themselves
      for (const s of this.shards) {
        if (s.taken) continue;
        const d = s.def;
        const bob = Math.sin(elapsed * 1.7 + s.i * 1.3) * .13;
        s.mesh.rotation.y += dt * 1.4;
        s.mesh.rotation.x += dt * .35;
        s.mesh.position.y = d.y + bob;
        s.halo.position.set(d.x, d.y + bob, d.z);
        s.halo.material.opacity = .6 + .25 * Math.sin(elapsed * 2.6 + s.i);
        s.halo.scale.setScalar(2.7 + .3 * Math.sin(elapsed * 3 + s.i));
        s.col.children.forEach((pl) => { pl.material.opacity = .26 + .1 * Math.sin(elapsed * 1.8 + s.i); });
        for (let k = 0; k < s.motes.length; k++) {
          const a = elapsed * (.5 + k * .17) + k * 2.1;
          s.motes[k].position.set(
            d.x + Math.cos(a) * (.7 + k * .25),
            d.y + bob + Math.sin(a * 1.4) * .7,
            d.z + Math.sin(a) * (.7 + k * .25)
          );
          s.motes[k].material.opacity = .5 + .4 * Math.sin(elapsed * 4 + k);
        }
        if (this.game.started && !this.game.cinematic) {
          const dx = p.x - d.x, dy = (p.y + 1) - d.y, dz = p.z - d.z;
          if (dx * dx + dy * dy + dz * dz < 6.25) this.take(s);
        }
      }

      // tuffdust crystals
      for (const u of this.dust) {
        if (u.taken) continue;
        u.g.rotation.y += dt * 1.1;
        u.g.position.y = u.def.y + .42 + Math.sin(elapsed * 2 + u.def.x) * .09;
        u.halo.material.opacity = .55 + .3 * Math.sin(elapsed * 3.2 + u.def.z);
        if (this.game.started && !this.game.cinematic) {
          const dx = p.x - u.def.x, dz = p.z - u.def.z, dy = (p.y + .8) - u.def.y;
          if (dx * dx + dy * dy + dz * dz < 3.6) this.collectDust(u);
        }
      }

      // sockets fill in shard order
      const lit = Math.min(4, this.game.shards);
      if (lit !== this.litSockets) {
        this.litSockets = lit;
        this.sockets.forEach((s, i) => {
          s.lit = i < lit;
          s.mat.color.setHex(s.lit ? 0xffce78 : 0x2e3852);
          s.halo.material.opacity = s.lit ? .85 : 0;
          s.halo.scale.setScalar(s.lit ? 1.5 : 0);
        });
      }

      // the arch wakes when all four are home and the walker returns
      if (!this.activated && this.game.shards >= 4) {
        const P = this.meta.portal;
        const dx = p.x - P.x, dy = (p.y + 1) - (P.y + 2), dz = p.z - P.z;
        if (dx * dx + dy * dy + dz * dz < 30) this.activate();
        else if (this.age % 3 < dt) this.game.showPrompt('All four shards — carry them home to the arch.', 2.2);
      }

      if (this.activated) {
        this.swirl.material.opacity = Math.min(.93, this.swirl.material.opacity + dt * .8);
        this.swirl.rotation.z = elapsed * .35;
        const k = 1 + Math.sin(elapsed * 2.2) * .025;
        this.swirl.scale.set(k, k, 1);
        this.portalBeam.visible = true;
        this.portalBeam.children.forEach((pl) => {
          pl.material.opacity = .18 + .09 * Math.sin(elapsed * 1.6);
        });
        this.sockets.forEach((s, i) => {
          s.halo.scale.setScalar(1.5 + .25 * Math.sin(elapsed * 3 + i));
        });
        this.game.particles.spawn(
          this.meta.portal.x + (Math.random() - .5) * 2.2,
          this.meta.portal.y + .2,
          this.meta.portal.z + .8,
          0xffd9a0, 1, .8, 1.6, .08
        );
      }
    }

    take(s) {
      s.taken = true;
      s.mesh.visible = false;
      s.halo.visible = false;
      s.col.visible = false;
      s.motes.forEach((m) => { m.visible = false; });
      this.game.takeShard(s.def);
    }

    collectDust(u) {
      u.taken = true;
      u.g.visible = false;
      this.game.takeDust(u.def.charges);
    }

    activate() {
      this.activated = true;
      this.game.audio.portal();
      this.game.onPortalActivated();
    }
  };
})();
