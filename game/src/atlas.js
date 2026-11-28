// Every texture in Rimfall is drawn here, at load, on a 2D canvas: an 8x8 atlas of 16px
// pixel-art tiles, a crack overlay, frost, the horizon gradient and the portal's swirl.
(function () {
  const RF = (window.RF = window.RF || {});
  const TILE = 16, SCALE = 2, COLS = 8, ROWS = 8;

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shade(c, f) {
    const r = Math.max(0, Math.min(255, Math.round(((c >> 16) & 255) * f)));
    const g = Math.max(0, Math.min(255, Math.round(((c >> 8) & 255) * f)));
    const b = Math.max(0, Math.min(255, Math.round((c & 255) * f)));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function rgb(c) { return 'rgb(' + ((c >> 16) & 255) + ',' + ((c >> 8) & 255) + ',' + (c & 255) + ')'; }

  function tileCanvas(painter, seed) {
    const c = document.createElement('canvas');
    c.width = TILE; c.height = TILE;
    const g = c.getContext('2d');
    painter(g, rng(seed));
    return c;
  }

  function noisy(g, r, base, light, dark, lightP, darkP) {
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const n = r();
        g.fillStyle = n < darkP ? dark : n > 1 - lightP ? light : base;
        g.fillRect(x, y, 1, 1);
      }
    }
  }

  function rockTop(g, r) {
    noisy(g, r, '#4b5870', '#63728c', '#39445a', .16, .16);
    for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(180,205,225,.18)'; g.fillRect((r() * TILE) | 0, (r() * TILE) | 0, 2, 1); }
    g.fillStyle = 'rgba(14,20,32,.5)'; g.fillRect(0, 0, TILE, 1); g.fillRect(0, 0, 1, TILE);
  }
  function rockSide(g, r) {
    noisy(g, r, '#3b4658', '#4e5c72', '#2b3442', .13, .17);
    g.fillStyle = 'rgba(12,18,28,.55)';
    for (let y = 3; y < TILE; y += 5) g.fillRect(0, y, TILE, 1);
    g.fillStyle = 'rgba(150,175,200,.14)';
    for (let y = 1; y < TILE; y += 5) g.fillRect(0, y, TILE, 1);
    for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(10,14,22,.4)'; g.fillRect((r() * TILE) | 0, (r() * TILE) | 0, 1, 2 + (r() * 3 | 0)); }
  }
  function rockBottom(g, r) {
    noisy(g, r, '#28303e', '#333d4d', '#1c222d', .1, .22);
    g.fillStyle = 'rgba(8,12,20,.55)'; g.fillRect(0, TILE - 2, TILE, 2);
  }

  function frostTop(g, r) {
    noisy(g, r, '#aacbd1', '#d9eeee', '#93b7c0', .16, .18);
    for (let i = 0; i < 7; i++) {
      const x = (r() * TILE) | 0, y = (r() * TILE) | 0;
      g.fillStyle = 'rgba(120,165,180,.5)'; g.fillRect(x, y, 1, 1); g.fillRect(x + 1, y + 1, 1, 1);
    }
    g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(2, 3, 1, 1); g.fillRect(11, 9, 1, 1); g.fillRect(7, 12, 1, 1);
  }
  function frostSide(g, r) {
    noisy(g, r, '#b9dbe1', '#e2f5f6', '#8fb7c2', .14, .2);
    g.fillStyle = 'rgba(255,255,255,.45)';
    for (let x = 1; x < TILE; x += 4) g.fillRect(x, 0, 1, 3 + (r() * 5 | 0));
    g.fillStyle = 'rgba(96,140,155,.5)'; g.fillRect(0, TILE - 1, TILE, 1);
    for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(130,175,188,.35)'; g.fillRect((r() * TILE) | 0, 4 + (r() * 10 | 0), 1, 2); }
  }
  function frostBottom(g, r) { noisy(g, r, '#7fa4af', '#98bcc6', '#5f818d', .12, .2); }

  function rustTop(g, r) {
    noisy(g, r, '#83452f', '#a05838', '#5e2f22', .18, .18);
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(46,24,17,.4)'; g.fillRect((r() * TILE) | 0, (r() * TILE) | 0, 2, 2); }
    g.fillStyle = 'rgba(214,142,84,.3)'; g.fillRect(3, 2, 1, 1); g.fillRect(12, 11, 1, 1);
  }
  function rustSide(g, r) {
    noisy(g, r, '#6f3728', '#8c4a32', '#4e271d', .16, .2);
    g.fillStyle = 'rgba(30,15,11,.5)';
    for (let y = 2; y < TILE; y += 6) g.fillRect(0, y, TILE, 1);
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(200,124,72,.32)'; g.fillRect((r() * TILE) | 0, (r() * TILE) | 0, 1, 1); }
  }
  function rustBottom(g, r) { noisy(g, r, '#4a2419', '#5c2f21', '#35190f', .12, .22); }

  function mossTop(g, r) {
    noisy(g, r, '#123b37', '#1a5a51', '#0a2624', .16, .2);
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(84,244,210,.85)'; g.fillRect((r() * TILE) | 0, (r() * TILE) | 0, 1, 1); }
    g.fillStyle = 'rgba(190,255,240,.8)'; g.fillRect(5, 6, 1, 1); g.fillRect(10, 11, 1, 1);
  }
  function mossSide(g, r) {
    noisy(g, r, '#0d302d', '#134842', '#071e1c', .15, .22);
    for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(72,232,199,.7)'; g.fillRect((r() * TILE) | 0, (r() * TILE) | 0, 1, 1); }
  }
  function mossBottom(g, r) { noisy(g, r, '#08211f', '#0d2f2b', '#051614', .12, .24); }

  function anchorTop(g, r) {
    noisy(g, r, '#232a3c', '#2e374c', '#151a26', .12, .22);
    // A dark plate with one amber rivet and a faint seam, so the plaza never turns into a grid.
    g.fillStyle = 'rgba(8,12,20,.55)'; g.fillRect(0, 0, TILE, 1); g.fillRect(0, 0, 1, TILE);
    g.fillStyle = 'rgba(224,167,64,.3)'; g.fillRect(6, 7, 3, 3);
    g.fillStyle = 'rgba(255,226,164,.5)'; g.fillRect(7, 8, 1, 1);
    g.fillStyle = 'rgba(224,167,64,.16)'; g.fillRect(0, 12, TILE, 1);
  }
  function anchorSide(g, r) {
    noisy(g, r, '#1b2030', '#252c40', '#10141e', .1, .24);
    g.strokeStyle = 'rgba(226,166,63,.8)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, 12); g.lineTo(4, 9); g.lineTo(7, 10); g.lineTo(12, 4); g.stroke();
    g.fillStyle = 'rgba(255,222,150,.55)'; g.fillRect(7, 10, 1, 1); g.fillRect(12, 4, 1, 1);
  }
  function anchorBottom(g, r) { noisy(g, r, '#12161f', '#191e2b', '#0a0d14', .08, .26); }

  function pineTop(g, r) {
    noisy(g, r, '#254c57', '#2f5e69', '#173741', .16, .18);
    g.fillStyle = 'rgba(133,186,190,.4)';
    for (let i = 0; i < 6; i++) { const x = (r() * TILE) | 0, y = (r() * TILE) | 0; g.fillRect(x, y, 1, 2); }
  }
  function pineSide(g, r) {
    for (let x = 0; x < TILE; x++) {
      const f = .78 + r() * .55;
      g.fillStyle = shade(0x27505b, f); g.fillRect(x, 0, 1, TILE);
    }
    g.fillStyle = 'rgba(150,200,200,.5)';
    for (let i = 0; i < 7; i++) { const x = (r() * TILE) | 0; g.fillRect(x, (r() * 6) | 0, 1, 1); }
    g.fillStyle = 'rgba(10,26,32,.5)'; g.fillRect(0, TILE - 1, TILE, 1);
  }
  function pineBottom(g, r) { noisy(g, r, '#173741', '#1e454f', '#0e252c', .1, .24); }

  function saltTop(g, r) {
    noisy(g, r, '#c2e6ea', '#ecffff', '#9ccbd3', .18, .16);
    g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(4, 4, 1, 1); g.fillRect(9, 8, 1, 1); g.fillRect(12, 3, 1, 1);
    g.fillStyle = 'rgba(126,178,190,.4)'; g.fillRect(0, 0, TILE, 1); g.fillRect(0, 0, 1, TILE);
  }
  function saltSide(g, r) {
    noisy(g, r, '#b3dbe1', '#e6fbfb', '#87bec9', .16, .2);
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(5, 5); g.lineTo(0, 6); g.fill();
    g.beginPath(); g.moveTo(9, 9); g.lineTo(16, 15); g.lineTo(16, 9); g.fill();
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(110,160,172,.45)'; g.fillRect((r() * TILE) | 0, (r() * TILE) | 0, 1, 3); }
  }
  function saltBottom(g, r) { noisy(g, r, '#7ba6b1', '#8fb9c3', '#5d838e', .1, .22); }

  function amberTop(g, r) {
    noisy(g, r, '#e09428', '#ffd47a', '#a65f13', .2, .16);
    g.fillStyle = 'rgba(255,245,200,.85)'; g.fillRect(6, 5, 2, 2); g.fillRect(10, 9, 1, 1);
  }
  function amberSide(g, r) {
    noisy(g, r, '#d1831f', '#f6c257', '#96530f', .18, .18);
    g.fillStyle = 'rgba(255,246,205,.7)';
    g.beginPath(); g.moveTo(2, 12); g.lineTo(7, 2); g.lineTo(9, 4); g.lineTo(5, 13); g.fill();
    g.fillStyle = 'rgba(120,62,10,.55)'; g.fillRect(0, TILE - 1, TILE, 1);
  }
  function amberBottom(g, r) { noisy(g, r, '#8f5210', '#a96616', '#6b3a08', .12, .22); }

  function reefTop(g, r) {
    noisy(g, r, '#2a2a55', '#363870', '#1a1a38', .14, .2);
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(111,99,201,.75)'; g.fillRect((r() * TILE) | 0, (r() * TILE) | 0, 1, 1); }
    g.fillStyle = 'rgba(160,145,235,.5)'; g.fillRect(5, 5, 1, 2); g.fillRect(10, 10, 1, 2);
  }
  function reefSide(g, r) {
    noisy(g, r, '#22224a', '#2d2f60', '#14142e', .12, .22);
    for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(111,99,201,.6)'; g.fillRect((r() * TILE) | 0, (r() * TILE) | 0, 1, 1); }
    g.fillStyle = 'rgba(140,125,225,.35)'; g.fillRect(0, 4, TILE, 1);
  }
  function reefBottom(g, r) { noisy(g, r, '#15152e', '#1c1c3c', '#0d0d1e', .1, .24); }

  function buildAtlas() {
    const painters = [
      rockTop, rockSide, rockBottom,
      frostTop, frostSide, frostBottom,
      rustTop, rustSide, rustBottom,
      mossTop, mossSide, mossBottom,
      anchorTop, anchorSide, anchorBottom,
      pineTop, pineSide, pineBottom,
      saltTop, saltSide, saltBottom,
      amberTop, amberSide, amberBottom,
      reefTop, reefSide, reefBottom,
    ];
    const atlas = document.createElement('canvas');
    atlas.width = COLS * TILE * SCALE;
    atlas.height = ROWS * TILE * SCALE;
    const g = atlas.getContext('2d');
    g.imageSmoothingEnabled = false;
    painters.forEach((p, i) => {
      const t = tileCanvas(p, 1000 + i * 77);
      const col = i % COLS, row = (i / COLS) | 0;
      g.drawImage(t, col * TILE * SCALE, row * TILE * SCALE, TILE * SCALE, TILE * SCALE);
      // Icons for the belt are cut from the same atlas, with a darker bottom lip.
      if (i % 3 === 1) {
        RF.iconData = RF.iconData || {};
      }
    });

    // Crack overlay: transparent tile with glowing amber fissures.
    const crack = document.createElement('canvas'); crack.width = crack.height = 64;
    const cg = crack.getContext('2d');
    cg.strokeStyle = 'rgba(255,186,80,.95)';
    cg.lineWidth = 3.4;
    cg.lineCap = 'round';
    cg.shadowColor = 'rgba(255,168,54,.95)';
    cg.shadowBlur = 7;
    const cr = rng(4242);
    for (let i = 0; i < 7; i++) {
      let x = 8 + cr() * 48, y = 6 + cr() * 10;
      cg.beginPath(); cg.moveTo(x, y);
      for (let s = 0; s < 4; s++) { x += (cr() - .5) * 18; y += 10 + cr() * 12; cg.lineTo(x, y); }
      cg.stroke();
    }
    cg.shadowBlur = 0;
    cg.strokeStyle = 'rgba(255,248,214,.95)';
    cg.lineWidth = 1.2;
    cg.beginPath(); cg.moveTo(20, 4); cg.lineTo(28, 24); cg.lineTo(22, 40); cg.lineTo(30, 60); cg.stroke();

    // Frost coating tile: bright crystalline rim, translucent middle.
    const frost = document.createElement('canvas'); frost.width = frost.height = 64;
    const fg = frost.getContext('2d');
    fg.fillStyle = 'rgba(210,245,255,.30)'; fg.fillRect(0, 0, 64, 64);
    fg.strokeStyle = 'rgba(236,253,255,.95)'; fg.lineWidth = 4; fg.strokeRect(2, 2, 60, 60);
    fg.strokeStyle = 'rgba(150,225,255,.8)'; fg.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      fg.beginPath(); fg.moveTo(32, 32); fg.lineTo(32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26); fg.stroke();
    }
    fg.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 20; i++) fg.fillRect((Math.random() * 60) | 0, (Math.random() * 60) | 0, 2, 2);

    // Horizon gradient for the sky dome: rose dusk over a deep indigo void.
    const sky = document.createElement('canvas'); sky.width = 32; sky.height = 512;
    const sg = sky.getContext('2d');
    const grd = sg.createLinearGradient(0, 512, 0, 0);
    grd.addColorStop(0.00, '#0a0d18');
    grd.addColorStop(0.26, '#16243a');
    grd.addColorStop(0.40, '#25455c');
    grd.addColorStop(0.478, '#5f688a');
    grd.addColorStop(0.512, '#b98287');
    grd.addColorStop(0.55, '#6f5b85');
    grd.addColorStop(0.66, '#3a3f6d');
    grd.addColorStop(0.82, '#1a2145');
    grd.addColorStop(1.00, '#080b18');
    sg.fillStyle = grd; sg.fillRect(0, 0, 32, 512);

    // Portal swirl: amber core spiralling into a teal rim.
    const swirl = document.createElement('canvas'); swirl.width = swirl.height = 256;
    const wg = swirl.getContext('2d');
    const rg = wg.createRadialGradient(128, 128, 4, 128, 128, 126);
    rg.addColorStop(0, 'rgba(255,240,190,1)');
    rg.addColorStop(.35, 'rgba(255,176,80,.9)');
    rg.addColorStop(.72, 'rgba(74,210,180,.55)');
    rg.addColorStop(1, 'rgba(12,60,64,0)');
    wg.fillStyle = rg; wg.fillRect(0, 0, 256, 256);
    wg.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      wg.beginPath();
      wg.strokeStyle = i % 2 ? 'rgba(255,232,160,.55)' : 'rgba(110,245,215,.45)';
      wg.lineWidth = 2 + (i % 3);
      for (let a = 0; a < Math.PI * 3.4; a += 0.08) {
        const r = 6 + a * 11.5;
        const x = 128 + Math.cos(a + i) * r, y = 128 + Math.sin(a + i) * r;
        if (a === 0) wg.moveTo(x, y); else wg.lineTo(x, y);
      }
      wg.stroke();
    }
    wg.globalCompositeOperation = 'source-over';

    // Soft round glow used for shard halos and motes.
    const glow = document.createElement('canvas'); glow.width = glow.height = 64;
    const gg = glow.getContext('2d');
    const gr2 = gg.createRadialGradient(32, 32, 0, 32, 32, 31);
    gr2.addColorStop(0, 'rgba(255,255,255,1)');
    gr2.addColorStop(.25, 'rgba(255,235,180,.85)');
    gr2.addColorStop(.6, 'rgba(255,180,90,.25)');
    gr2.addColorStop(1, 'rgba(255,160,70,0)');
    gg.fillStyle = gr2; gg.fillRect(0, 0, 64, 64);

    // Vertical beam: bright at the base, gone at the top.
    const beam = document.createElement('canvas'); beam.width = 16; beam.height = 128;
    const bg = beam.getContext('2d');
    const bgr = bg.createLinearGradient(0, 128, 0, 0);
    bgr.addColorStop(0, 'rgba(255,255,255,.9)');
    bgr.addColorStop(.35, 'rgba(255,255,255,.32)');
    bgr.addColorStop(1, 'rgba(255,255,255,0)');
    bg.fillStyle = bgr; bg.fillRect(0, 0, 16, 128);
    const bx = bg.createLinearGradient(0, 0, 16, 0);
    bx.addColorStop(0, 'rgba(0,0,0,1)'); bx.addColorStop(.5, 'rgba(0,0,0,0)'); bx.addColorStop(1, 'rgba(0,0,0,1)');
    bg.globalCompositeOperation = 'destination-out'; bg.fillStyle = bx; bg.fillRect(0, 0, 16, 128);

    function tex(canvas, nearest) {
      const t = new THREE.CanvasTexture(canvas);
      if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }

    RF.atlas = {
      canvas: atlas,
      texture: tex(atlas, true),
      cols: COLS,
      rows: ROWS,
      tiles: painters.length,
      crackTexture: tex(crack, false),
      frostTexture: tex(frost, false),
      skyTexture: tex(sky, false),
      swirlTexture: tex(swirl, false),
      glowTexture: tex(glow, false),
      beamTexture: tex(beam, false),
    };
  }

  RF.buildAtlas = buildAtlas;

  RF.tileUV = function (tileIndex) {
    const col = tileIndex % COLS, row = (tileIndex / COLS) | 0;
    const inset = 0.0015;
    const u0 = col / COLS + inset, u1 = (col + 1) / COLS - inset;
    const v1 = 1 - row / ROWS - inset, v0 = 1 - (row + 1) / ROWS + inset;
    return [u0, v0, u1, v1];
  };
})();
