// The five isles are laid out by hand, not by a seed: Anchor, Ashpine, Saltglass, Rustbloom and
// Hollowreef. The seed only jitters textures, rim shapes and decorations.
(function () {
  const RF = (window.RF = window.RF || {});
  const B = RF.B;

  const ISLES = [
    { id: 'anchor', name: 'ANCHOR ISLE', cx: 0, cz: 0, half: 24, top: 40, depth: 14, body: B.GREYSTONE, crust: B.FROSTCRUST, color: 0xffc061, count: 150, wave: 4, interval: 8.5, warn: 3.2 },
    { id: 'ashpine', name: 'ASHPINE', cx: -44, cz: -36, half: 12, top: 46, depth: 12, body: B.GREYSTONE, crust: B.ASHPINE, color: 0x6ff0d8, count: 34, wave: 4, interval: 12, warn: 3.4 },
    { id: 'saltglass', name: 'SALTGLASS', cx: 30, cz: -42, half: 11, top: 44, depth: 11, body: B.SALTGLASS, crust: B.FROSTCRUST, color: 0xa9e6ff, count: 52, wave: 5, interval: 8, warn: 3.0 },
    { id: 'rustbloom', name: 'RUSTBLOOM', cx: -2, cz: -74, half: 10, top: 42, depth: 10, body: B.RUSTSOIL, crust: B.RUSTSOIL, color: 0xff9a5e, count: 68, wave: 6, interval: 6, warn: 2.8 },
    { id: 'hollowreef', name: 'HOLLOWREEF', cx: 34, cz: -70, half: 9, top: 38, depth: 14, body: B.REEFSTONE, crust: B.REEFSTONE, color: 0xa98cff, count: 84, wave: 7, interval: 3, warn: 2.4, cone: true },
  ];

  function hash2(x, z, s) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 362437);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function rimNoise(x, z, s) {
    const a = Math.atan2(z, x);
    return 1 + 0.09 * Math.sin(a * 3 + s) + 0.055 * Math.sin(a * 6 - s * 2.1) + 0.06 * (hash2(x, z, s) - 0.5);
  }

  function setIfEmpty(world, x, y, z, id) {
    if (!world.solid(x, y, z)) world.set(x, y, z, id);
  }

  function buildRound(world, cfg, seed) {
    const { cx, cz, half, top, depth } = cfg;
    for (let x = cx - half; x <= cx + half; x++) {
      for (let z = cz - half; z <= cz + half; z++) {
        const nx = (x - cx) / half, nz = (z - cz) / half;
        const d = Math.sqrt(nx * nx + nz * nz) / rimNoise(cx + nx * 9, cz + nz * 9, seed);
        if (d > 1) continue;
        let deep = Math.round(depth * Math.pow(1 - d, 0.85)) + 2;
        if (deep < 1) deep = 1;
        const bottom = top - deep;
        for (let y = bottom; y <= top; y++) {
          let id = cfg.body;
          if (y === top) id = cfg.crust;
          else if (y >= top - 1) id = cfg.crust === B.ASHPINE ? B.ASHPINE : cfg.body;
          if (d > 0.86 && (y === top || y === top - 1) && hash2(x, z, seed + 11) < 0.05) id = B.GLOWMOSS;
          if (!cfg.cone && d > 0.55 && y < top - 1 && y > top - 4 && hash2(x, y + z, seed + 19) < 0.035) id = B.GLOWMOSS;
          world.set(x, y, z, id);
        }
      }
    }
  }

  function buildCone(world, cfg, seed) {
    const { cx, cz, half, top, depth } = cfg;
    for (let y = top; y >= top - depth; y--) {
      const t = (top - y) / depth;
      const r = half * Math.pow(1 - t, 0.92) * rimNoise(cx + y * 3, cz - y * 2, seed);
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
          const dx = x - cx, dz = z - cz;
          if (Math.sqrt(dx * dx + dz * dz) > r) continue;
          let id = cfg.body;
          if (y === top) id = cfg.crust;
          const edge = Math.sqrt(dx * dx + dz * dz) / Math.max(0.6, r);
          if (edge > 0.8 && y < top && hash2(x, z + y, seed + 7) < 0.09) id = B.GLOWMOSS;
          world.set(x, y, z, id);
        }
      }
    }
  }

  function plinth(world, cfg) {
    for (let x = -16; x <= 15; x++) {
      for (let z = -16; z <= 15; z++) {
        world.set(x, cfg.top, z, B.ANCHORSTONE);
        world.set(x, cfg.top - 1, z, B.ANCHORSTONE);
        // only the arch apron keeps amber sockets; the plaza edge stays plain
        if (z === -15 && (x === -4 || x === 4)) world.set(x, cfg.top, z, B.AMBER);
      }
    }

  }

  function addTree(world, x, z, top, h, seed) {
    for (let y = 1; y <= h; y++) setIfEmpty(world, x, top + y, z, B.ASHPINE);
    for (let dy = 1; dy <= 3; dy++) {
      const r = dy === 1 ? 2 : dy === 2 ? 1 : 0;
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) + Math.abs(dz) > r + 1) continue;
        if (dx === 0 && dz === 0 && dy < 3) continue;
        if (hash2(x + dx, z + dz + dy, seed) < 0.16) continue;
        setIfEmpty(world, x + dx, top + h + dy - 1, z + dz, B.ASHPINE);
      }
    }
    if (hash2(x, z, seed + 2) < 0.6) setIfEmpty(world, x, top + h + 3, z, B.GLOWMOSS);
  }

  function addSpire(world, x, z, top, h, seed) {
    for (let y = 1; y <= h; y++) setIfEmpty(world, x, top + y, z, B.SALTGLASS);
    if (h > 3) {
      setIfEmpty(world, x + 1, top + 1, z, B.SALTGLASS);
      setIfEmpty(world, x - 1, top + 2, z, B.SALTGLASS);
      setIfEmpty(world, x, top + 3, z + 1, B.AMBER);
    }
  }

  function addIslet(world, cx, cy, cz, r, id, seed) {
    for (let x = cx - r; x <= cx + r; x++) for (let z = cz - r; z <= cz + r; z++) {
      const dx = x - cx, dz = z - cz;
      const d = Math.sqrt(dx * dx + dz * dz) / (r * rimNoise(x, z, seed));
      if (d > 1) continue;
      const h = Math.round(3 * Math.pow(1 - d, .8)) + 1;
      for (let y = cy - h; y <= cy; y++) world.set(x, y, z, id);
      if (hash2(x, z, seed + 3) < .3) world.set(x, cy, z, B.GLOWMOSS);
    }
  }

  function carveCrater(world, cx, cz, top) {
    // A three-step bowl in the reef's crown: each ring is one block lower than the last, so the
    // shard can be seen (and reached) from the rim instead of being sealed inside the cone.
    for (let x = cx - 6; x <= cx + 6; x++) for (let z = cz - 6; z <= cz + 6; z++) {
      const d = Math.hypot(x - cx, z - cz);
      if (d <= 5.5) world.remove(x, top, z);
      if (d <= 4) world.remove(x, top - 1, z);
      if (d <= 2.5) world.remove(x, top - 2, z);
    }
  }

  function carveHole(world, cx, cz, top, r) {
    for (let x = cx - r; x <= cx + r; x++) for (let z = cz - r; z <= cz + r; z++) {
      const dx = x - cx, dz = z - cz;
      if (Math.sqrt(dx * dx + dz * dz) > r) continue;
      for (let y = top; y >= top - 9; y--) world.remove(x, y, z);
    }
  }

  function platform(world, cx, cz, y, r, id) {
    for (let x = cx - r; x <= cx + r; x++) for (let z = cz - r; z <= cz + r; z++) world.set(x, y, z, id);
  }

  function decorative(world, cfg, seed) {
    const { cx, cz, top, half, halfZ } = cfg;
    if (cfg.id === 'ashpine') {
      const spots = [[-6, -3], [3, 4], [-2, 6], [5, -5], [-7, 5]];
      spots.forEach(([dx, dz], i) => {
        const x = cx + dx, z = cz + dz;
        if (world.solid(x, top, z)) addTree(world, x, z, top, 3 + (i % 2), seed + i * 13);
      });
      platform(world, cx + 2, cz - 2, top + 0, 1, B.GLOWMOSS);
    }
    if (cfg.id === 'saltglass') {
      const spots = [[-6, 4], [5, 6], [7, -3], [-7, -4], [0, 7]];
      spots.forEach(([dx, dz], i) => {
        const x = cx + dx, z = cz + dz;
        if (world.solid(x, top, z)) addSpire(world, x, z, top, 2 + (i % 3), seed + i * 9);
      });
    }
    if (cfg.id === 'rustbloom') {
      // A ring wall with a single gap: the shard waits in the middle.
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
        if (a > 1.35 && a < 1.9) continue;
        const x = Math.round(cx + Math.cos(a) * 4.4);
        const z = Math.round(cz + Math.sin(a) * 4.4);
        for (let y = 1; y <= 2; y++) world.set(x, top + y, z, B.RUSTSOIL);
        if (Math.round(a / (Math.PI / 12)) % 2 === 0) world.set(x, top + 3, z, B.GLOWMOSS);
      }
      for (let i = 0; i < 14; i++) {
        const x = cx + Math.round((hash2(i, 3, seed) - .5) * 15);
        const z = cz + Math.round((hash2(i, 9, seed) - .5) * 15);
        if (world.solid(x, top, z) && !world.solid(x, top + 1, z) && hash2(x, z, seed) < .7) {
          world.set(x, top + 1, z, hash2(x, z, seed + 1) < .5 ? B.GLOWMOSS : B.AMBER);
        }
      }
    }
    if (cfg.id === 'hollowreef') {
      // Glowmoss along the crater's steps, so the hollow reads from above.
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 5) {
        const r = 3.2;
        const x = Math.round(cx + Math.cos(a) * r);
        const z = Math.round(cz + Math.sin(a) * r);
        if (world.solid(x, top - 2, z) && hash2(x, z, seed + 5) < .7) world.set(x, top - 2, z, B.GLOWMOSS);
      }
      world.set(cx, top - 3, cz, B.GLOWMOSS);
    }
  }

  RF.buildIsles = function (world) {
    const seed = 20261201;
    const meta = { isles: [], spawn: null, portal: null, pickups: [], shardMeshDefs: [] };

    ISLES.forEach((cfg, i) => {
      if (cfg.cone) buildCone(world, cfg, seed + i * 101);
      else buildRound(world, cfg, seed + i * 101);
    });

    const anchor = ISLES[0];
    plinth(world, anchor);

    // Saltglass: a 12-wide hole in the middle with two small floating platforms.
    const salt = ISLES[2];
    carveHole(world, salt.cx, salt.cz, salt.top, 5);
    platform(world, salt.cx - 3, salt.cz, salt.top - 1, 1, B.SALTGLASS);
    platform(world, salt.cx + 3, salt.cz, salt.top - 1, 1, B.SALTGLASS);

    // Hollowreef: open its crown into a stepped crater. The shard sits on the crater floor.
    carveCrater(world, ISLES[4].cx, ISLES[4].cz, ISLES[4].top);

    ISLES.slice(1).forEach((cfg, i) => decorative(world, cfg, seed + 31 + i * 17));

    // Rustbloom: clear the ring's inside so the shard sits in a hollow.
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) {
      world.set(ISLES[3].cx + x, ISLES[3].top + 1, ISLES[3].cz + z, 0);
      world.set(ISLES[3].cx + x, ISLES[3].top + 2, ISLES[3].cz + z, 0);
    }

    // ------------------------------------------------------------------ portal
    // The voxel frame spans x -2..3, so its opening is centred on x = 0.5, not 0. The sockets,
    // swirl and activation point must share that centre or they sink into the left pillar.
    const px = 0, pz = -10, py = anchor.top + 1;
    const ox = px + 0.5;
    const frame = [];
    const missing = new Set(['2,44', '1,45']);
    function frameBlock(x, y, z, id) {
      const key = x + ',' + y;
      if (missing.has(key)) { frame.push({ x, y, z, id, missing: true }); return; }
      world.set(x, y, z, id);
      frame.push({ x, y, z, id, missing: false });
    }
    for (let y = 0; y < 5; y++) {
      frameBlock(px - 2, py + y, pz, B.ANCHORSTONE);
      frameBlock(px + 2, py + y, pz, B.ANCHORSTONE);
    }
    for (let x = -2; x <= 2; x++) frameBlock(px + x, py + 5, pz, B.ANCHORSTONE);
    frameBlock(px - 2, py + 5, pz, B.AMBER);
    frameBlock(px + 2, py + 4, pz, B.AMBER);
    // low sill stones in front of the arch
    world.set(px - 3, py, pz + 1, B.ANCHORSTONE);
    world.set(px + 3, py, pz + 1, B.ANCHORSTONE);

    meta.portal = {
      x: ox, y: py, z: pz,       width: 3, height: 5, frame,
      sockets: [
        new THREE.Vector3(ox - 1.15, py + 0.55, pz + 0.62),
        new THREE.Vector3(ox + 1.15, py + 0.55, pz + 0.62),
        new THREE.Vector3(ox + 1.15, py + 4.45, pz + 0.62),
        new THREE.Vector3(ox - 1.15, py + 4.45, pz + 0.62),
      ],
    };

    // ------------------------------------------------------------------ shards
    const shardSpots = {
      ashpine: { x: ISLES[1].cx, y: ISLES[1].top + 1.85, z: ISLES[1].cz },
      saltglass: { x: salt.cx + 3, y: salt.top + 0.55, z: salt.cz },
      rustbloom: { x: ISLES[3].cx, y: ISLES[3].top + 1.6, z: ISLES[3].cz },
      hollowreef: { x: ISLES[4].cx, y: ISLES[4].top - 1.1, z: ISLES[4].cz },
    };
    ISLES.slice(1).forEach((cfg, i) => {
      const s = shardSpots[cfg.id];
      s.id = cfg.id;
      s.name = cfg.name;
      s.color = cfg.color;
      meta.isles.push({ id: cfg.id, name: cfg.name, cx: cfg.cx, cz: cfg.cz, top: cfg.top, half: cfg.half, color: cfg.color });
      meta.shardMeshDefs.push(s);
    });

    // Ashpine's shard comes wrapped in three crust blocks: mine them away.
    const ash = ISLES[1];
    world.set(ash.cx + 1, ash.top + 1, ash.cz, B.FROSTCRUST);
    world.set(ash.cx, ash.top + 1, ash.cz + 1, B.FROSTCRUST);
    world.set(ash.cx - 1, ash.top + 1, ash.cz, B.GREYSTONE);

    // ------------------------------------------------------------------ tuffdust
    meta.pickups.push({ id: 'dust1', x: salt.cx - 3, y: salt.top + 0.2, z: salt.cz, charges: 6 });
    meta.pickups.push({ id: 'dust2', x: ISLES[3].cx + 2, y: ISLES[3].top + 0.2, z: ISLES[3].cz + 2, charges: 5 });

    // ------------------------------------------------------------------ far islets
    const far = [
      { x: -58, y: 30, z: -30, r: 4, id: B.GREYSTONE },
      { x: 55, y: 22, z: -22, r: 3, id: B.REEFSTONE },
      { x: 6, y: 51, z: -96, r: 7, id: B.RUSTSOIL },
      { x: 58, y: 47, z: -92, r: 5, id: B.SALTGLASS },
      { x: -54, y: 44, z: -90, r: 4, id: B.GREYSTONE },
      { x: -44, y: 18, z: 8, r: 3, id: B.GREYSTONE },
    ];
    far.forEach((f, i) => addIslet(world, f.x, f.y, f.z, f.r, f.id, seed + 500 + i));

    // ------------------------------------------------------------------ crumble lists
    const lists = {};
    ISLES.forEach((cfg) => {
      const cells = [];
      const lim = cfg.half;
      for (let x = cfg.cx - lim; x <= cfg.cx + lim; x++) {
        for (let z = cfg.cz - lim; z <= cfg.cz + lim; z++) {
          const nx = (x - cfg.cx) / lim, nz = (z - cfg.cz) / lim;
          const d = Math.sqrt(nx * nx + nz * nz);
          if (d < (cfg.id === 'anchor' ? 0.82 : 0.64)) continue;
          if (cfg.id === 'anchor' && Math.abs(x) <= 16 && Math.abs(z) <= 16) continue;
          const top = world.topAt(x, z);
          if (top === null) continue;
          if (world.get(x, top, z) === B.AMBER) continue;
          const ang = Math.atan2(nz, nx);
          cells.push({ x, y: top, z, ang, d });
          if (world.solid(x, top - 1, z) && world.get(x, top - 1, z) !== B.AMBER) {
            cells.push({ x, y: top - 1, z, ang, d: d + 0.01 });
          }
        }
      }
      cells.sort((a, b) => a.ang - b.ang || a.d - b.d);
      // Evenly sweep the rim: step through the sorted ring so waves chase around the isle.
      const picked = [];
      const stride = Math.max(1, Math.floor(cells.length / cfg.count));
      for (let i = 0; i < cells.length && picked.length < cfg.count; i += stride) picked.push(cells[i]);
      for (let i = 0; i < cells.length && picked.length < cfg.count; i++) {
        if (!picked.includes(cells[i])) picked.push(cells[i]);
      }
      lists[cfg.id] = picked;
    });

    // Born two steps from the east rim, looking out over the void: the opening view shows the
    // edge, the drop below it and the far isles.
    meta.spawn = { x: 18.5, y: anchor.top + 1.001, z: 10.5, yaw: -1.06, pitch: -0.2 };
    // Never let the ground under the spawn point join a wave before the player has moved.
    Object.keys(lists).forEach((k) => {
      lists[k] = lists[k].filter((c) => Math.hypot(c.x + .5 - meta.spawn.x, c.z + .5 - meta.spawn.z) > 1.0);
    });
    meta.crumble = { lists, config: ISLES };
    meta.isles.unshift({ id: 'anchor', name: anchor.name, cx: 0, cz: 0, top: anchor.top, half: anchor.half, color: anchor.color });
    return meta;
  };
})();
