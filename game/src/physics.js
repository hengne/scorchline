// Static AABB world: spatial hash, character movement, ray casting.
const CELL = 4, STEP = 0.45, EPS = 0.001;

export class World {
  constructor(sizeX, sizeZ) {
    this.sx = sizeX; this.sz = sizeZ;
    this.nx = Math.ceil(sizeX / CELL) + 1; this.nz = Math.ceil(sizeZ / CELL) + 1;
    this.cells = Array.from({ length: this.nx * this.nz }, () => []);
    this.boxes = []; this.stamp = 0;
  }
  add(x0, y0, z0, x1, y1, z1, mat = 'stone', pen = 0) {
    const b = { x0, y0, z0, x1, y1, z1, mat, pen, s: 0 };
    this.boxes.push(b);
    const a0 = Math.max(0, Math.floor(x0 / CELL)), a1 = Math.min(this.nx - 1, Math.floor(x1 / CELL));
    const c0 = Math.max(0, Math.floor(z0 / CELL)), c1 = Math.min(this.nz - 1, Math.floor(z1 / CELL));
    for (let i = a0; i <= a1; i++) for (let j = c0; j <= c1; j++) this.cells[j * this.nx + i].push(b);
    return b;
  }
  // collect boxes overlapping an AABB
  overlap(x0, y0, z0, x1, y1, z1, out) {
    out.length = 0; const s = ++this.stamp;
    const a0 = Math.max(0, Math.floor(x0 / CELL)), a1 = Math.min(this.nx - 1, Math.floor(x1 / CELL));
    const c0 = Math.max(0, Math.floor(z0 / CELL)), c1 = Math.min(this.nz - 1, Math.floor(z1 / CELL));
    for (let j = c0; j <= c1; j++) for (let i = a0; i <= a1; i++) {
      for (const b of this.cells[j * this.nx + i]) {
        if (b.s === s) continue; b.s = s;
        if (b.x0 < x1 && b.x1 > x0 && b.z0 < z1 && b.z1 > z0 && b.y0 < y1 && b.y1 > y0) out.push(b);
      }
    }
    return out;
  }
  free(x, y, z, r, h) { return this.overlap(x - r, y, z - r, x + r, y + h, z + r, this._t || (this._t = [])).length === 0; }

  // move a body {pos, vel, onGround} with half-width r and height h
  move(a, r, h, dt) {
    const p = a.pos, v = a.vel, list = this._m || (this._m = []);
    const wasGround = a.onGround; let stepped = 0;
    for (const ax of ['x', 'z']) {
      const d = v[ax] * dt; if (!d) continue;
      const old = p[ax]; p[ax] += d;
      this.overlap(p.x - r, p.y, p.z - r, p.x + r, p.y + h, p.z + r, list);
      if (!list.length) continue;
      let top = -1; for (const b of list) top = Math.max(top, b.y1);
      const rise = top - p.y;
      if (wasGround && rise <= STEP && this.free(p.x, top + EPS, p.z, r, h)) { p.y = top + EPS; stepped += rise; continue; }
      const lo = ax + '0', hi = ax + '1';
      let lim = p[ax];
      for (const b of list) lim = d > 0 ? Math.min(lim, b[lo] - r - EPS) : Math.max(lim, b[hi] + r + EPS);
      // never push further back than where we started
      p[ax] = d > 0 ? Math.max(old, lim) : Math.min(old, lim);
      v[ax] = 0; a.bumped = true;
    }
    // vertical
    const oldY = p.y; p.y += v.y * dt; a.onGround = false;
    if (v.y <= 0) {
      let g = this.support(p.x, oldY + 0.02, p.z, r);
      if (p.y <= g + EPS) { p.y = g; a.landV = -v.y; v.y = 0; a.onGround = true; }
      else if (wasGround && p.y - g <= STEP) { stepped -= p.y - g; p.y = g; v.y = 0; a.onGround = true; }
    } else {
      this.overlap(p.x - r, p.y, p.z - r, p.x + r, p.y + h, p.z + r, list);
      if (list.length) { let m = 1e9; for (const b of list) m = Math.min(m, b.y0); p.y = Math.max(oldY, m - h - EPS); v.y = 0; }
    }
    return stepped;
  }
  // highest surface at or below y
  support(x, y, z, r) {
    let g = 0; const l = this.overlap(x - r, -1, z - r, x + r, y, z + r, this._s || (this._s = []));
    for (const b of l) if (b.y1 <= y && b.y1 > g) g = b.y1 + EPS;
    return g;
  }
  // ray vs. world. returns {t, box, nx, ny, nz} or null. `ignore` = Set of boxes to skip
  ray(ox, oy, oz, dx, dy, dz, max, ignore) {
    let best = max, hit = null, axis = 0, sgn = 0; const s = ++this.stamp;
    if (dy < -1e-6) { const t = -oy / dy; if (t >= 0 && t < best) { best = t; hit = GROUND; axis = 1; sgn = 1; } }
    const ix = dx ? 1 / dx : 1e12, iy = dy ? 1 / dy : 1e12, iz = dz ? 1 / dz : 1e12;
    let i = Math.floor(ox / CELL), j = Math.floor(oz / CELL);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    let tx = dx ? ((i + (dx > 0 ? 1 : 0)) * CELL - ox) * ix : 1e12, tz = dz ? ((j + (dz > 0 ? 1 : 0)) * CELL - oz) * iz : 1e12;
    const dtx = Math.abs(CELL * ix), dtz = Math.abs(CELL * iz);
    let t = 0;
    while (t <= best) {
      if (i >= 0 && j >= 0 && i < this.nx && j < this.nz) {
        for (const b of this.cells[j * this.nx + i]) {
          if (b.s === s) continue; b.s = s;
          if (ignore && ignore.has(b)) continue;
          let a0 = (b.x0 - ox) * ix, a1 = (b.x1 - ox) * ix, n = 0, sg = -si; if (a0 > a1) { const q = a0; a0 = a1; a1 = q; }
          let b0 = (b.y0 - oy) * iy, b1 = (b.y1 - oy) * iy; if (b0 > b1) { const q = b0; b0 = b1; b1 = q; }
          if (b0 > a0) { a0 = b0; n = 1; sg = dy > 0 ? -1 : 1; } if (b1 < a1) a1 = b1;
          if (a0 > a1) continue;
          let c0 = (b.z0 - oz) * iz, c1 = (b.z1 - oz) * iz; if (c0 > c1) { const q = c0; c0 = c1; c1 = q; }
          if (c0 > a0) { a0 = c0; n = 2; sg = -sj; } if (c1 < a1) a1 = c1;
          if (a0 > a1 || a1 < 0 || a0 >= best || a0 < 0) continue;
          best = a0; hit = b; axis = n; sgn = sg; hitExit = a1;
        }
      } else if ((i < 0 && si < 0) || (j < 0 && sj < 0) || (i >= this.nx && si > 0) || (j >= this.nz && sj > 0)) break;
      if (tx < tz) { t = tx; tx += dtx; i += si; } else { t = tz; tz += dtz; j += sj; }
    }
    if (!hit) return null;
    return { t: best, box: hit, exit: hitExit, nx: axis === 0 ? sgn : 0, ny: axis === 1 ? sgn : 0, nz: axis === 2 ? sgn : 0 };
  }
  // is the segment a->b clear?
  los(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz);
    if (d < 0.01) return true;
    return !this.ray(a.x, a.y, a.z, dx / d, dy / d, dz / d, d - 0.02);
  }
}
let hitExit = 0;
export const GROUND = { mat: 'sand', pen: 0, x0: 0, y0: -1, z0: 0, x1: 0, y1: 0, z1: 0 };
