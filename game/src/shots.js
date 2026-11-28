// Deterministic cinematic poses for the four entry screenshots (?shot=cover|bridge|frost|portal).
// They only borrow the live game; nothing here runs in a normal session.
(function () {
  const RF = (window.RF = window.RF || {});

  const NAMES = { '1': 'cover', '2': 'bridge', '3': 'frost', '4': 'portal' };

  function pose(game, x, y, z, yaw, pitch) {
    game.player.pos.set(x, y, z);
    game.player.vel.set(0, 0, 0);
    game.player.yaw = yaw;
    game.player.pitch = pitch;
  }

  function lookAt(game, eyeX, eyeY, eyeZ, tx, ty, tz) {
    const dx = tx - eyeX, dy = ty - eyeY, dz = tz - eyeZ;
    const yaw = Math.atan2(-dx, -dz);
    const pitch = Math.atan2(dy, Math.hypot(dx, dz));
    game.player.yaw = yaw;
    game.player.pitch = pitch;
  }

  function dustBurst(game, cells, hex, n) {
    cells.forEach((c, i) => {
      game.particles.spawn(c.x + .5, c.y + .9, c.z + .5, hex, n || 3, 1.6, 1.2, .1);
    });
  }

  RF.Shots = {
    mode: null,

    init(game) {
      const raw = new URLSearchParams(location.search).get('shot');
      if (!raw) return false;
      const mode = NAMES[raw] || raw;
      if (!['cover', 'bridge', 'frost', 'portal'].includes(mode)) return false;
      this.mode = mode;
      game.cinematic = true;
      game.started = true;
      game.startedAt = game.elapsed;
      game.promptTimer = 0;
      const title = document.getElementById('title');
      if (title) title.classList.add('hidden');
      const hud = document.getElementById('hud');
      if (hud) hud.classList.add('on');
      const hint = document.getElementById('hint');
      if (hint) hint.classList.remove('fade');
      // let the first frame settle, then stage the scene
      setTimeout(() => this.stage(game), 80);
      return true;
    },

    stage(game) {
      const anchor = game.meta.crumble.lists.anchor;
      const tops = anchor.slice();
      if (this.mode === 'cover') {
        const s = game.meta.spawn;
        const cells = tops
          .map((b) => {
            const dx = b.x + .5 - s.x, dz = b.z + .5 - s.z;
            let rel = Math.atan2(-dx, -dz) - s.yaw;
            while (rel > Math.PI) rel -= Math.PI * 2;
            while (rel < -Math.PI) rel += Math.PI * 2;
            return { b, d: Math.hypot(dx, dz), rel };
          })
          .filter((o) => o.d > 2.5 && o.d < 20 && o.rel > -0.6 && o.rel < 0.45)
          .sort((a, b) => Math.abs(a.rel + .1) - Math.abs(b.rel + .1) || a.d - b.d)
          .slice(0, 12)
          .map((o) => o.b);
        cells.forEach((c, i) => {
          game.crumble.forceCrack(c.x, c.y, c.z, i < 3 ? 1 : 0, 'anchor');
          game.particles.spawn(c.x + .5, c.y + 1, c.z + .5, 0xffc061, 3, 1.5, 1.4, .1);
        });
        pose(game, s.x, s.y, s.z, s.yaw, s.pitch);
      }

      if (this.mode === 'bridge') {
        const cands = tops.filter((b) => b.x < -18 && Math.abs(b.z) < 9);
        const c = cands.sort((a, b) => a.x - b.x)[0] || { x: -22, y: 40, z: 0 };
        for (let i = 1; i <= 5; i++) {
          game.world.set(c.x - i, c.y, c.z, RF.B.GREYSTONE);
        }
        game.crumble.forceCrack(c.x, c.y, c.z, 1, 'anchor');
        game.crumble.forceCrack(c.x - 5, c.y, c.z, 0, 'anchor');
        dustBurst(game, [{ x: c.x - 5, y: c.y, z: c.z }], 0xffc061, 5);
        pose(game, c.x + 2.6, c.y + 1.001, c.z + 0.5, Math.PI / 2, -0.42);
      }

      if (this.mode === 'frost') {
        const cells = tops
          .filter((b) => b.x > 18 && b.z > 5 && b.z < 20)
          .sort((a, b) => (b.x + b.z) - (a.x + a.z))
          .slice(0, 5);
        const hold = cells.slice(0, 3);
        hold.forEach((c) => game.crumble.freeze(c.x, c.y, c.z, game.elapsed));
        cells.slice(3).forEach((c) => game.crumble.forceCrack(c.x, c.y, c.z, 1, 'anchor'));
        dustBurst(game, cells, 0xbff4ff, 3);
        const n = Math.max(1, hold.length);
        const mid = {
          x: hold.reduce((s, c) => s + c.x, 0) / n,
          y: hold.reduce((s, c) => s + c.y, 0) / n,
          z: hold.reduce((s, c) => s + c.z, 0) / n,
        };
        const camX = mid.x + 4.0, camY = mid.y + 1.0, camZ = mid.z + 5.0;
        pose(game, camX, camY, camZ, 0, 0);
        lookAt(game, camX, camY + 1.62, camZ, mid.x + .5, mid.y + .6, mid.z + .5);
      }

      if (this.mode === 'portal') {
        game.shards = 4;
        game.portal.shards.forEach((s) => {
          s.taken = true;
          s.mesh.visible = false;
          s.halo.visible = false;
          s.col.visible = false;
          s.motes.forEach((m) => { m.visible = false; });
        });
        game.portal.activated = true;
        game.portal.swirl.material.opacity = .93;
        game.portalBeam && (game.portal.portalBeam.visible = true);
        pose(game, 0.5, 41.001, -4.6, 0, 0.055);
      }

      if (game.crumble) {
        game.crumble.rebuildOverlay(game.elapsed);
        game.crumble.updateFrost(game.elapsed);
      }
    },
  };
})();
