// The world is one flat byte grid (128 x 40 x 152) rebuilt into merged 16-wide chunk meshes.
(function () {
  const RF = (window.RF = window.RF || {});

  RF.WORLD = { X0: -64, X1: 64, Y0: 16, Y1: 56, Z0: -104, Z1: 48, CHUNK: 16 };

  RF.World = class World {
    constructor() {
      const W = RF.WORLD;
      this.sx = W.X1 - W.X0;
      this.sy = W.Y1 - W.Y0;
      this.sz = W.Z1 - W.Z0;
      this.data = new Uint8Array(this.sx * this.sy * this.sz);
      this.group = new THREE.Group();
      this.group.name = 'world';
      this.chunks = new Map();
      this.dirty = new Set();
      this.materials = null;
      this.solidMeshes = 0;
      this.triangles = 0;
      this.origin = new THREE.Vector3(W.X0, W.Y0, W.Z0);
    }

    index(x, y, z) {
      return (x - RF.WORLD.X0) + this.sx * ((z - RF.WORLD.Z0) + this.sz * (y - RF.WORLD.Y0));
    }
    inside(x, y, z) {
      const W = RF.WORLD;
      return x >= W.X0 && x < W.X1 && y >= W.Y0 && y < W.Y1 && z >= W.Z0 && z < W.Z1;
    }
    get(x, y, z) {
      if (!this.inside(x, y, z)) return 0;
      return this.data[this.index(x, y, z)];
    }
    solid(x, y, z) {
      return this.get(x, y, z) !== 0;
    }
    set(x, y, z, id) {
      if (!this.inside(x, y, z)) return false;
      const i = this.index(x, y, z);
      if (this.data[i] === id) return false;
      this.data[i] = id;
      this.touch(x, z);
      return true;
    }
    remove(x, y, z) {
      return this.set(x, y, z, 0);
    }
    touch(x, z) {
      const C = RF.WORLD.CHUNK;
      const cx = Math.floor(x / C), cz = Math.floor(z / C);
      const lx = x - cx * C, lz = z - cz * C;
      this.dirty.add(cx + ',' + cz);
      if (lx === 0) this.dirty.add((cx - 1) + ',' + cz);
      if (lx === C - 1) this.dirty.add((cx + 1) + ',' + cz);
      if (lz === 0) this.dirty.add(cx + ',' + (cz - 1));
      if (lz === C - 1) this.dirty.add(cx + ',' + (cz + 1));
    }
    setMaterials(materials) { this.materials = materials; }

    rebuildDirty(budget) {
      if (!this.materials || this.dirty.size === 0) return 0;
      let built = 0;
      const C = RF.WORLD.CHUNK;
      for (const key of this.dirty) {
        if (built >= (budget || 4)) break;
        this.dirty.delete(key);
        const parts = key.split(',');
        const cx = parseInt(parts[0], 10), cz = parseInt(parts[1], 10);
        const old = this.chunks.get(key);
        const res = RF.meshChunk(this, cx, cz, this.materials);
        if (old) {
          if (old.solid) { this.group.remove(old.solid); old.solid.geometry.dispose(); this.solidMeshes--; this.triangles -= old.solid.userData.tris; }
          if (old.glow) { this.group.remove(old.glow); old.glow.geometry.dispose(); this.solidMeshes--; }
        }
        if (!res) { this.chunks.delete(key); built++; continue; }
        if (res.solid) {
          // Geometry is built in world space, so the mesh itself stays at the origin.
          res.solid.frustumCulled = true;
          this.group.add(res.solid);
          this.solidMeshes++;
          this.triangles += res.tris;
        }
        if (res.glow) {
          this.group.add(res.glow);
          this.solidMeshes++;
        }
        this.chunks.set(key, res);
        built++;
      }
      return built;
    }

    buildAll() {
      const C = RF.WORLD.CHUNK;
      const W = RF.WORLD;
      // Chunk coordinates run through zero: the isles straddle the world origin.
      const cx0 = Math.floor(W.X0 / C), cx1 = Math.ceil(W.X1 / C);
      const cz0 = Math.floor(W.Z0 / C), cz1 = Math.ceil(W.Z1 / C);
      for (let cx = cx0; cx < cx1; cx++) for (let cz = cz0; cz < cz1; cz++) this.dirty.add(cx + ',' + cz);
      while (this.dirty.size) this.rebuildDirty(64);
    }

    // Surface height of the topmost solid block in a column, or null.
    topAt(x, z) {
      for (let y = RF.WORLD.Y1 - 1; y >= RF.WORLD.Y0; y--) if (this.solid(x, y, z)) return y;
      return null;
    }
  };
})();
