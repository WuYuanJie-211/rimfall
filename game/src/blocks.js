// Rimfall's block vocabulary: nine kinds of its own, no borrowed names or textures.
(function () {
  const RF = (window.RF = window.RF || {});

  RF.B = {
    AIR: 0,
    GREYSTONE: 1,
    FROSTCRUST: 2,
    RUSTSOIL: 3,
    GLOWMOSS: 4,
    ANCHORSTONE: 5,
    ASHPINE: 6,
    SALTGLASS: 7,
    AMBER: 8,
    REEFSTONE: 9,
  };

  // top / side / bottom are atlas tile indices; glow blocks are drawn unlit on a second mesh.
  RF.BLOCKS = {
    1: { name: 'Greystone', short: 'GREY', top: 0, side: 1, bottom: 2, glow: false, hard: .42, chip: '#5b6a83', swatch: 'linear-gradient(145deg,#6a7a94,#39445a)' },
    2: { name: 'Frostcrust', short: 'FROST', top: 3, side: 4, bottom: 5, glow: false, hard: .34, chip: '#cfe9ec', swatch: 'linear-gradient(145deg,#e9f8f7,#9cc4ce)' },
    3: { name: 'Rustsoil', short: 'RUST', top: 6, side: 7, bottom: 8, glow: false, hard: .36, chip: '#a05a3c', swatch: 'linear-gradient(145deg,#a9613f,#66301f)' },
    4: { name: 'Glowmoss', short: 'MOSS', top: 9, side: 10, bottom: 11, glow: true, hard: .24, chip: '#4fe8cb', swatch: 'linear-gradient(145deg,#3ee0c2,#12534c)' },
    5: { name: 'Anchorstone', short: 'ANCHOR', top: 12, side: 13, bottom: 14, glow: false, hard: .7, chip: '#dfa740', swatch: 'linear-gradient(145deg,#323a52,#141924)' },
    6: { name: 'Ashpine', short: 'PINE', top: 15, side: 16, bottom: 17, glow: false, hard: .3, chip: '#2e5761', swatch: 'linear-gradient(145deg,#356a74,#1b3d47)' },
    7: { name: 'Saltglass', short: 'SALT', top: 18, side: 19, bottom: 20, glow: false, hard: .38, chip: '#dff4f4', swatch: 'linear-gradient(145deg,#f0ffff,#9fd0da)' },
    8: { name: 'Amber', short: 'AMBER', top: 21, side: 22, bottom: 23, glow: true, hard: .5, chip: '#ffc661', swatch: 'linear-gradient(145deg,#ffd98a,#c47a17)' },
    9: { name: 'Reefstone', short: 'REEF', top: 24, side: 25, bottom: 26, glow: false, hard: .48, chip: '#6f63c9', swatch: 'linear-gradient(145deg,#4a4a8c,#232348)' },
  };

  RF.TYPES = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  RF.isSolid = (id) => id !== 0;
  RF.blockDef = (id) => RF.BLOCKS[id] || RF.BLOCKS[1];
  RF.blockName = (id) => (id ? RF.blockDef(id).name : 'Air');

  // Face order used everywhere: +X, -X, +Y, -Y, +Z, -Z.
  RF.FACE = { PX: 0, NX: 1, PY: 2, NY: 3, PZ: 4, NZ: 5 };
  RF.tileFor = function (id, face) {
    const d = RF.blockDef(id);
    if (face === RF.FACE.PY) return d.top;
    if (face === RF.FACE.NY) return d.bottom;
    return d.side;
  };
})();
