// Chunk mesher: hidden-face culling, per-vertex ambient occlusion, one merged indexed geometry
// per chunk, plus a second unlit geometry for glowing blocks (moss, amber, saltglass spires).
(function () {
  const RF = (window.RF = window.RF || {});
  const C = 16;

  // Face order: +X, -X, +Y, -Y, +Z, -Z. u and v are the two axes the face spans; the four
  // corners are listed counter-clockwise seen from outside, starting bottom-left.
  const FACES = [
    { n: [1, 0, 0], u: 1, v: 2, verts: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], light: .84 },
    { n: [-1, 0, 0], u: 1, v: 2, verts: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], light: .84 },
    { n: [0, 1, 0], u: 0, v: 2, verts: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], light: 1.0 },
    { n: [0, -1, 0], u: 0, v: 2, verts: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], light: .52 },
    { n: [0, 0, 1], u: 0, v: 1, verts: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], light: .74 },
    { n: [0, 0, -1], u: 0, v: 1, verts: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], light: .74 },
  ];
  const AO_LEVEL = [0.5, 0.68, 0.85, 1.0];

  function aoAt(world, x, y, z, face, vert) {
    const su = vert[face.u] ? 1 : -1;
    const sv = vert[face.v] ? 1 : -1;
    const bx = x + face.n[0], by = y + face.n[1], bz = z + face.n[2];
    const p1x = bx, p1y = by, p1z = bz;
    const a1x = face.u === 0 ? p1x + su : p1x, a1y = face.u === 1 ? p1y + su : p1y, a1z = face.u === 2 ? p1z + su : p1z;
    const a2x = face.v === 0 ? bx + sv : bx, a2y = face.v === 1 ? by + sv : by, a2z = face.v === 2 ? bz + sv : bz;
    const acx = face.u === 0 ? a2x + su : a2x, acy = face.u === 1 ? a2y + su : a2y, acz = face.u === 2 ? a2z + su : a2z;
    const s1 = world.solid(a1x, a1y, a1z) ? 1 : 0;
    const s2 = world.solid(a2x, a2y, a2z) ? 1 : 0;
    const sc = world.solid(acx, acy, acz) ? 1 : 0;
    return AO_LEVEL[s1 && s2 ? 0 : 3 - (s1 + s2 + sc)];
  }

  function emptyPass() {
    return { pos: [], nor: [], uv: [], col: [], idx: [] };
  }

  RF.meshChunk = function (world, cx, cz, materials) {
    const solidPass = emptyPass();
    const glowPass = emptyPass();
    const x0 = cx * C, z0 = cz * C;
    let tris = 0, any = false;

    for (let y = RF.WORLD.Y0; y < RF.WORLD.Y1; y++) {
      for (let z = z0; z < z0 + C; z++) {
        for (let x = x0; x < x0 + C; x++) {
          const id = world.get(x, y, z);
          if (!id) continue;
          any = true;
          const def = RF.blockDef(id);
          const pass = def.glow ? glowPass : solidPass;
          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            if (world.solid(x + face.n[0], y + face.n[1], z + face.n[2])) continue;
            const tuv = RF.tileUV(RF.tileFor(id, f));
            const base = pass.pos.length / 3;
            for (let i = 0; i < 4; i++) {
              const v = face.verts[i];
              pass.pos.push(x + v[0], y + v[1], z + v[2]);
              pass.nor.push(face.n[0], face.n[1], face.n[2]);
              pass.uv.push(i === 0 || i === 3 ? tuv[0] : tuv[2], i < 2 ? tuv[1] : tuv[3]);
              const ao = def.glow ? 1 : aoAt(world, x, y, z, face, v);
              const b = def.glow ? 1 : ao * face.light;
              pass.col.push(b, b, b);
            }
            // Flip the split diagonal on strong AO gradients so lighting does not streak.
            const a0 = def.glow ? 1 : pass.col[(base + 0) * 3];
            const a2 = def.glow ? 1 : pass.col[(base + 2) * 3];
            if (a0 + a2 > 1.45) pass.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
            else pass.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
            tris += 2;
          }
        }
      }
    }

    if (!any) return null;

    function geom(pass) {
      if (!pass.pos.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pass.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(pass.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(pass.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(pass.col, 3));
      g.setIndex(pass.idx);
      g.computeBoundingSphere();
      return g;
    }

    const sg = geom(solidPass), gg = geom(glowPass);
    let solid = null, glow = null;
    if (sg) { solid = new THREE.Mesh(sg, materials.solid); solid.userData.tris = tris; }
    if (gg) { glow = new THREE.Mesh(gg, materials.glow); }
    return { solid, glow, tris };
  };
})();
