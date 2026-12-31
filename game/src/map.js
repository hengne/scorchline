// Map definitions + mesh / collision / nav-grid builder.
import * as THREE from 'three';
import { World } from './physics.js';
import { seeded } from './util.js';
import { signTexture } from './textures.js';

export const C = 2; // metres per layout cell
const SCALE = { plaster: 5, sandstone: 3.2, brick: 3, sand: 6, tile: 4, concrete: 4, asphalt: 6, crate: 0, wood: 2, container: 3, metal: 2, white: 1 };

class Geo { // accumulates boxes per material
  constructor() { this.m = {}; }
  bucket(mat) { return this.m[mat] || (this.m[mat] = { p: [], n: [], u: [], c: [], i: [] }); }
  quad(mat, v, nrm, uv, col, colTop) {
    const b = this.bucket(mat), o = b.p.length / 3;
    for (let k = 0; k < 4; k++) { b.p.push(...v[k]); b.n.push(...nrm); b.u.push(...uv[k]); const c = k > 1 ? colTop || col : col; b.c.push(c[0], c[1], c[2]); }
    b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  box(x0, y0, z0, x1, y1, z1, mat, { tint = [1, 1, 1], top = mat, ao = 0, bottom = y0 > 0.01, topTint = tint, noTop = false } = {}) {
    const s = SCALE[mat], lo = tint.map(c => c * (1 - ao)), U = (a, b, h0, h1) => s ? [[a / s, h0 / s], [b / s, h0 / s], [b / s, h1 / s], [a / s, h1 / s]] : [[0, 0], [1, 0], [1, 1], [0, 1]];
    this.quad(mat, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], U(x0, x1, y0, y1), lo, tint);
    this.quad(mat, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], U(-x1, -x0, y0, y1), lo, tint);
    this.quad(mat, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], U(-z1, -z0, y0, y1), lo, tint);
    this.quad(mat, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], U(z0, z1, y0, y1), lo, tint);
    const ts = SCALE[top], T = ts ? [[x0 / ts, -z1 / ts], [x1 / ts, -z1 / ts], [x1 / ts, -z0 / ts], [x0 / ts, -z0 / ts]] : [[0, 0], [1, 0], [1, 1], [0, 1]];
    if (!noTop) this.quad(top, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], T, topTint);
    if (bottom) this.quad(mat, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], T, tint.map(c => c * .8));
  }
  meshes(mats) {
    return Object.entries(this.m).map(([k, b]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i);
      const m = new THREE.Mesh(g, mats[k]); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
    });
  }
}

class Layout {
  constructor(W, H, seed) { this.W = W; this.H = H; this.open = new Uint8Array(W * H); this.floor = new Float32Array(W * H); this.roof = new Float32Array(W * H); this.fmat = Array(W * H).fill('sand'); this.props = []; this.signs = []; this.r = seeded(seed); this.lamps = []; }
  room(x0, z0, x1, z1, o = {}) { for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { const i = z * this.W + x; this.open[i] = 1; if (o.floor !== undefined) this.floor[i] = o.floor; if (o.roof !== undefined) this.roof[i] = o.roof; if (o.mat) this.fmat[i] = o.mat; } }
  fill(x0, z0, x1, z1) { for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) this.open[z * this.W + x] = 0; }
  // props are in metres
  box(x, z, w, d, h, mat, o = {}) { this.props.push({ x, z, w, d, h, y: o.y || 0, mat, ...o }); return this; }
  crate(x, z, s = 1.1, n = 1, o = {}) { for (let i = 0; i < n; i++) this.box(x, z, s, s, s, 'crate', { y: (o.y || 0) + i * s, pen: 1, tint: [1 - i * .06, 1 - i * .06, 1 - i * .06] }); return this; }
  stairs(x0, z0, x1, z1, axis, from, to) { // solid steps; axis '+x','-x','+z','-z' = direction of ascent
    const L = axis[1] === 'x' ? x1 - x0 : z1 - z0, rise = to - from, n = Math.round(rise / .3), d = L / n;
    for (let i = 0; i < n; i++) { const h = from + (i + 1) * rise / n, k = axis[0] === '+' ? i : n - 1 - i;
      if (axis[1] === 'x') this.solid(x0 + k * d, 0, z0, x0 + (k + 1) * d, h, z1, 'sandstone', { top: 'tile' }); else this.solid(x0, 0, z0 + k * d, x1, h, z0 + (k + 1) * d, 'sandstone', { top: 'tile' }); }
  }
  solid(x0, y0, z0, x1, y1, z1, mat, o = {}) { this.props.push({ abs: [x0, y0, z0, x1, y1, z1], mat, ...o }); return this; }
  container(x, z, dir, tint, y = 0, len = 6) { const w = dir ? 2.4 : len, d = dir ? len : 2.4; this.box(x, z, w, d, 2.5, 'container', { y, tint }); return this; }
}

function dust() { // "沙漠小镇": bomb defusal
  const m = new Layout(46, 42, 7);
  // --- spawns & lanes (cells) ---
  m.room(17, 34, 31, 40);                      // T spawn
  m.room(17, 2, 30, 8);                        // CT spawn
  m.room(20, 8, 27, 34);                       // mid
  m.room(31, 33, 44, 37);                      // T -> long
  m.room(38, 14, 44, 33);                      // long A
  m.room(32, 3, 44, 14, { mat: 'tile' });      // A site
  m.room(30, 3, 32, 7);                        // CT -> A
  m.room(27, 17, 34, 20);                      // short, lower
  m.room(29, 17, 34, 20, { floor: 1.2, mat: 'tile' });
  m.room(31, 12, 34, 17, { floor: 1.2, mat: 'tile' }); // catwalk up to A
  m.room(33, 5, 41, 12, { floor: 1.2, mat: 'tile' }); // A platform
  m.room(31, 10, 34, 12, { floor: 1.2, mat: 'tile' });
  m.room(2, 3, 14, 15, { mat: 'tile' });       // B site
  m.room(14, 4, 17, 7);                        // CT -> B
  m.room(14, 10, 20, 13);                      // mid -> B
  m.room(5, 34, 17, 38);                       // T -> tunnels
  m.room(4, 15, 8, 34, { roof: 3.6, mat: 'concrete' });  // upper tunnel
  m.room(8, 22, 14, 27, { roof: 3.6, mat: 'concrete' }); // tunnel hall
  m.room(14, 23, 20, 25, { roof: 3.0, mat: 'concrete' }); // lower tunnel -> mid
  m.room(4, 28, 8, 34, { roof: 0 });
  // --- stairs ---
  m.stairs(56, 34, 58, 40, '+x', 0, 1.2);       // mid -> short
  m.stairs(82, 12, 84, 20, '-x', 0, 1.2);       // A plat east side
  m.stairs(68, 8, 76, 10, '+z', 0, 1.2);        // A plat north (from CT)
  // --- door frames / walls ---
  const wall = (x0, z0, x1, z1, h = 4.6, mat = 'sandstone', y = 0, o) => m.solid(x0, y, z0, x1, h, z1, mat, { trim: 1, ...o });
  // mid doors (CT side)
  wall(40, 19.6, 45, 20.4); wall(49, 19.6, 54, 20.4); wall(45, 19.6, 49, 20.4, 4.6, 'sandstone', 2.9);
  m.solid(44.9, 0, 18.4, 45.05, 2.6, 19.8, 'wood', { pen: 1 });
  // long doors (T side)
  wall(76, 57.6, 79.6, 58.4); wall(84, 57.6, 88, 58.4); wall(79.6, 57.6, 84, 58.4, 4.6, 'sandstone', 3);
  m.solid(79.5, 0, 55.9, 79.65, 2.7, 57.7, 'wood', { pen: 1 }); m.solid(83.95, 0, 56, 84.1, 2.7, 57.7, 'wood', { pen: 1 });
  // B door from mid, B window
  wall(27.6, 20, 28.4, 21.4); wall(27.6, 24, 28.4, 26); wall(27.6, 21.4, 28.4, 24, 4.6, 'sandstone', 2.8);
  // B: north corridor arch
  wall(27.6, 8, 28.4, 9.2); wall(27.6, 12.6, 28.4, 14); wall(27.6, 9.2, 28.4, 12.6, 4.6, 'sandstone', 3);
  // T spawn -> mid arch
  wall(40, 67.6, 43, 68.4); wall(51, 67.6, 54, 68.4); wall(43, 67.6, 51, 68.4, 5, 'sandstone', 3.4);
  // --- A site cover ---
  m.crate(76.6, 14.6, 1.1, 2); m.props.at(-1).y += 1.2; m.props.at(-2).y += 1.2;
  m.crate(75.4, 14.8, 1.1, 1, { y: 1.2 }); m.crate(70, 20.4, 1.1, 1, { y: 1.2 }); m.crate(78.8, 21.2, 1.1, 1, { y: 1.2 });
  m.box(86.8, 25, 1.8, 3, 1.1, 'crate', { pen: 1 }); m.crate(85.4, 9, 1.6, 1); m.crate(86.9, 9.1, 1.1, 2);
  m.box(66.7, 26.6, 1.2, 1.2, 1.1, 'crate', { y: 1.2, pen: 1 });
  m.solid(66, 1.2, 23.6, 74, 2.1, 24, 'sandstone', { top: 'tile' }); // parapet south
  m.solid(77.5, 1.2, 23.6, 82, 2.1, 24, 'sandstone', { top: 'tile' });
  // --- long A cover ---
  m.crate(86.8, 41, 1.3, 1); m.crate(86.9, 42.4, 1.1, 1); m.crate(77.2, 36, 1.2, 2); m.box(84, 48, 2.6, 1.2, 1.1, 'concrete');
  m.barrel = [[77, 30], [77.1, 31], [87.2, 52], [5, 28.8], [6, 29.2], [41, 26], [36, 74], [13, 75], [60.8, 70], [28.8, 53]];
  // --- mid cover ---
  m.crate(41.2, 45, 1.3, 1); m.crate(41.1, 43.7, 1.1, 1); m.crate(52.8, 30, 1.2, 1); m.crate(52.8, 28.8, 1.2, 2); m.box(47.5, 56, 3, 1.1, 1.1, 'concrete'); m.crate(41, 33, 1.2, 1);
  m.solid(54, 1.2, 34, 54.01, 1.21, 34.01, 'tile');
  // --- B site cover ---
  m.crate(9, 13, 1.4, 1); m.crate(10.4, 13, 1.1, 2); m.crate(9.4, 14.4, 1.1, 1); m.crate(18.6, 19.5, 1.2, 2); m.crate(19.8, 19.6, 1.1, 1);
  m.box(6, 21, 2.4, 1.1, 1.1, 'crate', { pen: 1 }); m.crate(24, 26.6, 1.2, 1); m.crate(22.6, 27, 1.1, 2); m.box(15, 8, 3.4, 1, 1.1, 'concrete'); m.crate(25.6, 7.4, 1.3, 1);
  m.solid(4, 0, 6, 8, 1.2, 10, 'sandstone', { top: 'tile' }); m.stairs(8, 6, 10, 10, '-x', 0, 1.2);
  // --- tunnels ---
  m.crate(9, 40, 1.1, 2); m.crate(26.6, 45.2, 1.2, 2); m.crate(25.4, 45.2, 1.1, 1); m.crate(15, 56, 1.1, 1);
  // --- spawns cover ---
  m.crate(36, 78.6, 1.3, 2); m.crate(59, 69.2, 1.2, 2); m.crate(35.4, 5.2, 1.2, 2); m.box(47, 6, 4.4, 2, 1.5, 'metal', { car: 1 }); m.box(66, 67, 2, 4.2, 1.5, 'metal', { car: 1 }); m.box(24, 72, 1.1, 2.4, 1.1, 'concrete');
  m.lamps = [[12, 3.4, 36], [12, 3.4, 50], [22, 3.4, 49], [34, 2.9, 48]];
  // signs: x,y,z, normal dir, text, arrow
  m.signs = [[62.02, 3, 71, 'x+', 'A', -1], [33.98, 3, 70, 'x-', 'B', 1], [76.02, 3, 30, 'x+', 'A', 1], [54, 3, 47, 'x-', 'A', 1], [8.02, 2.6, 64, 'x+', 'B', 1], [64.02, 3.4, 13, 'x+', 'A', 0], [4.02, 3.6, 17, 'x+', 'B', 0], [40.02, 3.2, 28, 'x+', 'B', 1]];
  m.awnings = [[34, 3, 73, 'x+', '#a8452f'], [62, 3, 77, 'x-', '#2f6f86'], [88, 3, 36, 'x-', '#b98a35'], [40, 3, 58, 'x+', '#5d7d43'], [28, 3, 18, 'x-', '#a8452f']];
  m.palms = [[60, 78, 0], [35.5, 74.5, 0], [86.5, 72, 0], [57.8, 5.4, 0], [5.4, 27, 0], [87, 27.8, 0]];
  return {
    id: 'dust', cam: [82, 2.3, 39, 78, 1.5, 24], squad: [['CT', 0, 'm4a1', 82.6, 32.6, -.5], ['CT', 1, 'awp', 80.2, 30.6, -.15], ['T', 1, 'ak47', 84.6, 31.4, -.75]], modes: ['defuse', 'tdm'], layout: m, wallMats: ['plaster', 'sandstone', 'plaster', 'brick'], solidMat: null,
    spawns: { T: [[37, 72], [40, 73.5], [43, 72], [46, 74], [49, 72], [52, 74], [40, 77], [46, 77], [52, 77], [56, 73]], CT: [[41, 11], [44, 10], [51, 11], [54, 9], [38, 9], [41, 7], [52, 6], [56, 11], [37, 12], [48, 11]] },
    spawnYaw: { T: 0, CT: Math.PI },
    sites: { A: { x0: 69, z0: 11, x1: 81, z1: 22.5, y: 1.2, c: [74, 18] }, B: { x0: 7, z0: 11, x1: 21, z1: 22, y: 0, c: [14, 16.5] } },
    buy: { T: [34, 68, 62, 80], CT: [34, 4, 60, 16] },
    routes: { // T attack routes, metres
      A: [[[70, 69], [81.5, 62], [82, 40], [82, 28], [79.5, 26], [83, 19]], [[47, 60], [47, 44], [57, 37], [65, 30], [68, 21]], [[47, 60], [47, 44], [57, 37], [65, 30], [68, 21]]],
      B: [[[20, 72], [12, 64], [12, 42], [12, 31], [14, 24]], [[47, 60], [47, 48], [34, 48], [22, 49], [12, 40], [12, 31]], [[47, 60], [47, 34], [42, 23], [32, 23], [24, 22]]],
    },
    // defensive positions: x,z, look-at x,z
    hold: {
      A: [[85.5, 11, 82, 40], [79, 14, 82, 34], [71, 12, 65, 28], [80, 8, 68, 24], [72, 15.5, 65, 27], [86.6, 28, 82, 56], [67.5, 14, 65, 30]],
      B: [[6, 8, 12, 30], [10.5, 11.5, 12, 30], [20.6, 18.2, 12, 30], [25, 25.2, 12, 30], [20, 9.5, 28, 23], [16, 6.4, 12, 30], [6.5, 19.5, 28, 22]],
      M: [[42.2, 14.5, 47.4, 21], [52, 14, 46.6, 21], [44, 9, 47, 21], [50.5, 9.5, 47, 21]],
    },
    places: [[34, 68, 62, 80, 'tsp'], [34, 4, 60, 16, 'csp'], [66, 10, 82, 24, 'a'], [64, 6, 88, 28, 'aa'], [4, 6, 28, 30, 'b'], [76, 28, 88, 66, 'al'], [62, 20, 68, 40, 'as'], [54, 34, 68, 40, 'as'], [40, 16, 54, 68, 'mid'], [28, 20, 40, 26, 'bd'], [8, 30, 16, 68, 'bt'], [16, 44, 40, 54, 'low'], [62, 66, 88, 74, 'alo'], [10, 68, 34, 76, 'bto'], [28, 8, 34, 14, 'bc'], [60, 6, 64, 14, 'ar']],
    sky: { top: 0x3f7fc4, hor: 0xe6d9bd, sun: 0xfff0d0, sunI: 3.4, hemiSky: 0xbcd4f2, hemiGround: 0xb08a58, hemiI: 1.35, fog: 0xdccfb2, fogD: .0042, dir: [.55, .9, .42], exposure: .92 },
  };
}

function yard() { // "集装箱码头": team deathmatch
  const m = new Layout(32, 24, 21);
  m.room(1, 1, 31, 23, { mat: 'asphalt' });
  m.room(12, 9, 20, 15, { mat: 'concrete', roof: 4.6 });
  const R = [.72, .2, .14], B = [.16, .34, .58], G = [.2, .45, .3], Y = [.85, .6, .14], W = [.75, .77, .78], O = [.8, .36, .12];
  const w = (x0, z0, x1, z1, h = 4.6, y = 0) => m.solid(x0, y, z0, x1, h, z1, 'brick', { trim: 1 });
  // warehouse shell 24..40 x 18..30, openings on all sides
  w(24, 18, 29, 18.5); w(34, 18, 40, 18.5); w(29, 18, 34, 18.5, 4.6, 3.2);
  w(24, 29.5, 30, 30); w(35, 29.5, 40, 30); w(30, 29.5, 35, 30, 4.6, 3.2);
  w(24, 18.5, 24.5, 22); w(24, 26, 24.5, 29.5); w(24, 22, 24.5, 26, 4.6, 3.2);
  w(39.5, 18.5, 40, 22); w(39.5, 26, 40, 29.5); w(39.5, 22, 40, 26, 4.6, 3.2);
  m.crate(32, 24, 1.3, 2); m.crate(33.3, 24, 1.1, 1); m.crate(26, 20, 1.2, 2); m.crate(38, 28.2, 1.2, 2); m.crate(27, 28, 1.1, 1); m.box(37, 20.5, 2.6, 1, 1.1, 'metal');
  // containers
  m.container(10, 9, 0, R).container(10, 11.6, 0, B).container(10, 9, 0, G, 2.5); m.container(18.5, 7, 1, Y); m.container(8, 20, 1, W).container(8, 26.5, 1, R); m.container(14.5, 24, 1, B);
  m.container(12, 37, 0, O).container(12, 34.4, 0, G).container(19, 38, 1, W).container(19, 38, 1, B, 2.5);
  m.container(54, 37, 0, R).container(54, 34.4, 0, B).container(54, 35.7, 0, Y, 2.5); m.container(45, 40, 1, G); m.container(56, 27, 1, W).container(56, 20.5, 1, O); m.container(49.5, 23, 1, R);
  m.container(52, 11, 0, B).container(52, 8.4, 0, G).container(45, 8, 1, O).container(45, 8, 1, R, 2.5);
  m.container(32, 9, 0, W); m.container(32, 38.5, 0, Y);
  m.crate(14, 8.2, 1.2, 1); m.crate(26, 10, 1.2, 2); m.crate(38, 37.4, 1.2, 2); m.crate(28, 34, 1.2, 1); m.crate(36, 14, 1.2, 1); m.crate(21.5, 24, 1.2, 1); m.crate(43, 24, 1.2, 1); m.crate(4, 14, 1.3, 2); m.crate(59.6, 32, 1.3, 2);
  m.box(24, 40.5, 3, .8, 1.1, 'concrete'); m.box(40, 5.5, 3, .8, 1.1, 'concrete'); m.box(20.5, 14, .8, 3, 1.1, 'concrete'); m.box(43.5, 33, .8, 3, 1.1, 'concrete');
  m.barrel = [[4, 6], [5, 5.6], [60, 42], [59, 42.4], [25.4, 28.6], [38.6, 19.4], [30, 16.8], [34.4, 31.4], [12.6, 28], [51.6, 18]];
  m.lamps = [[28, 4.4, 24], [36, 4.4, 24]];
  return {
    id: 'yard', cam: [23.5, 2.1, 38, 28, 1.6, 26], squad: [['T', 0, 'ak47', 26.6, 32.4, .1], ['CT', 0, 'm4a1', 24.8, 31.5, -.2], ['T', 2, 'xm', 28.5, 31.2, .4]], modes: ['tdm'], layout: m, wallMats: ['concrete', 'brick'], solidMat: null,
    spawns: { T: [[4, 9], [4, 18], [4, 23], [4, 29], [4, 36], [5, 42], [12, 42], [15, 14], [12, 4]], CT: [[60, 9], [60, 15], [60, 23], [60, 28], [60, 36], [54, 42], [48, 4], [49, 30], [58, 4]] },
    spawnYaw: { T: -Math.PI / 2, CT: Math.PI / 2 },
    roam: [[32, 21], [27, 24], [37, 26], [32, 14], [32, 34], [22, 20], [22, 30], [42, 18], [42, 30], [15, 17], [50, 32], [26, 6], [38, 42], [12, 30], [53, 16]],
    places: [[24, 18, 40, 30, 'wh'], [2, 2, 22, 46, 'wy'], [42, 2, 62, 46, 'ey'], [22, 2, 42, 18, 'np'], [22, 30, 42, 46, 'sp']],
    sky: { top: 0x35507a, hor: 0xe9b184, sun: 0xffc890, sunI: 2.8, hemiSky: 0xa9b8d8, hemiGround: 0x6b6058, hemiI: 1.25, fog: 0xcfae98, fogD: .006, dir: [-.7, .55, .35], exposure: 1 },
  };
}
export const MAPS = { dust, yard };

export function buildMap(id, T, quality) {
  const def = MAPS[id](), m = def.layout, { W, H } = m, world = new World(W * C, H * C), geo = new Geo(), group = new THREE.Group(), r = m.r;
  const at = (x, z) => x >= 0 && z >= 0 && x < W && z < H && m.open[z * W + x] === 1;
  // ---- walls: solid cells, greedy merge by building block ----
  const key = new Int32Array(W * H).fill(-1), blocks = {};
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (!at(x, z)) { const k = Math.floor(x / 7) * 100 + Math.floor(z / 7); key[z * W + x] = k; if (!blocks[k]) blocks[k] = { h: 5.2 + Math.floor(r() * 5) * .8, mat: def.wallMats[Math.floor(r() * def.wallMats.length)], tint: .86 + r() * .16, warm: r() * .08 }; }
  const greedy = (match, emit) => { const done = new Uint8Array(W * H); for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = z * W + x; if (done[i]) continue; const k = match(i); if (k === null) continue; let x1 = x + 1; while (x1 < W && !done[z * W + x1] && match(z * W + x1) === k) x1++; let z1 = z + 1; outer: while (z1 < H) { for (let q = x; q < x1; q++) if (done[z1 * W + q] || match(z1 * W + q) !== k) break outer; z1++; } for (let a = z; a < z1; a++) for (let q = x; q < x1; q++) done[a * W + q] = 1; emit(k, x * C, z * C, x1 * C, z1 * C); } };
  greedy(i => key[i] < 0 ? null : key[i], (k, x0, z0, x1, z1) => { const b = blocks[k]; world.add(x0, 0, z0, x1, b.h + 6, z1, 'stone'); geo.box(x0, 0, z0, x1, b.h, z1, b.mat, { tint: [b.tint, b.tint * (1 - b.warm * .5), b.tint * (1 - b.warm)], ao: .3, top: 'concrete' }); });
  // ---- floors ----
  greedy(i => m.open[i] ? m.fmat[i] + '|' + m.floor[i] : null, (k, x0, z0, x1, z1) => { const [mat, h] = k.split('|'); if (+h > 0) { world.add(x0, 0, z0, x1, +h, z1, 'stone'); geo.box(x0, 0, z0, x1, +h, z1, 'sandstone', { top: mat }); } else { const s = SCALE[mat]; geo.quad(mat, [[x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0]], [0, 1, 0], [[x0 / s, -z1 / s], [x1 / s, -z1 / s], [x1 / s, -z0 / s], [x0 / s, -z0 / s]], [1, 1, 1]); } });
  greedy(i => m.open[i] && m.roof[i] ? m.roof[i] : null, (h, x0, z0, x1, z1) => { world.add(x0, h, z0, x1, 6, z1, 'stone'); geo.box(x0, h, z0, x1, 5.2, z1, def.id === 'yard' ? 'metal' : 'plaster', { tint: [.9, .88, .84], top: 'concrete' }); });
  // ---- props ----
  for (const p of m.props) {
    let [x0, y0, z0, x1, y1, z1] = p.abs || [p.x - p.w / 2, p.y, p.z - p.d / 2, p.x + p.w / 2, p.y + p.h, p.z + p.d / 2];
    world.add(x0, y0, z0, x1, y1, z1, p.mat === 'crate' || p.mat === 'wood' ? 'wood' : p.mat === 'container' || p.mat === 'metal' ? 'metal' : 'stone', p.pen || 0);
    if (p.car) { car(geo, x0, z0, x1, z1, r); continue; }
    geo.box(x0, y0, z0, x1, y1, z1, p.mat, { tint: p.tint, top: p.top || p.mat, ao: p.mat === 'crate' ? .12 : .05 });
    if (p.mat === 'container') { const f = .08, t = p.tint.map(c => c * .7); for (const [a, b] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) geo.box(a - f, y0, b - f, a + f, y1 + .02, b + f, 'metal', { tint: t }); for (const yy of [y0, y1 - .12]) geo.box(x0 - .04, yy, z0 - .04, x1 + .04, yy + .14, z1 + .04, 'metal', { tint: t }); }
    if (p.trim && y1 < 5.1) geo.box(x0 - .08, y1, z0 - .08, x1 + .08, y1 + .18, z1 + .08, 'concrete', { tint: [.92, .85, .72] });
  }
  for (const [x, z] of m.barrel || []) { world.add(x - .3, 0, z - .3, x + .3, 1, z + .3, 'metal', 0); barrel(geo, x, z, [[.5, .2, .12], [.2, .34, .42], [.42, .42, .24]][Math.floor(r() * 3)]); }
  // ---- facade details along wall edges ----
  const wood = [.8, .72, .6], solidH = (x, z) => blocks[key[z * W + x]].h;
  const facade = (cells, nx, nz) => { // cells: list of open cells whose neighbour (−n) is solid
    for (const [x, z] of cells) {
      const sx = x - nx, sz = z - nz; if (sx < 0 || sz < 0 || sx >= W || sz >= H || key[sz * W + sx] < 0 || m.roof[z * W + x]) continue;
      const h = solidH(sx, sz), px = nx ? (nx > 0 ? x : x + 1) * C : 0, pz = nz ? (nz > 0 ? z : z + 1) * C : 0;
      const B = (a0, a1, y0, y1, d, mat, o) => { // a along wall in metres, d depth
        if (nx) geo.box(nx > 0 ? px : px - d, y0, a0, nx > 0 ? px + d : px, y1, a1, mat, o); else geo.box(a0, y0, nz > 0 ? pz : pz - d, a1, y1, nz > 0 ? pz + d : pz, mat, o); };
      const a = (nx ? z : x) * C, f = m.floor[z * W + x];
      B(a, a + C, h - .32, h + .1, .16, 'concrete', { tint: [.95, .87, .74] });
      B(a, a + C, f, f + .28, .05, 'concrete', { tint: [.72, .62, .5] });
      if (def.id === 'yard') { if (r() < .16) { B(a + .3, a + 1.7, 2.6, 3.6, .06, 'metal', { tint: [.25, .3, .36] }); } continue; }
      const q = r();
      if (q < .3) { // window with shutters
        const y = Math.max(f + 2.2, 2.7), s = [[.25, .42, .45], [.45, .3, .2], [.3, .4, .28]][Math.floor(r() * 3)];
        B(a + .5, a + 1.5, y, y + 1.3, .03, 'white', { tint: [.07, .08, .1] }); B(a + .4, a + 1.6, y - .12, y, .14, 'concrete', { tint: [.9, .82, .7] }); B(a + .4, a + 1.6, y + 1.3, y + 1.42, .1, 'concrete', { tint: [.9, .82, .7] });
        B(a + .12, a + .5, y, y + 1.3, .07, 'wood', { tint: s.map(c => c * 2) }); B(a + 1.5, a + 1.88, y, y + 1.3, .07, 'wood', { tint: s.map(c => c * 2) }); B(a + .97, a + 1.03, y, y + 1.3, .05, 'wood', { tint: wood });
      } else if (q < .37 && f === 0) { // closed door
        B(a + .45, a + 1.55, 0, 2.25, .06, 'wood', { tint: [.85, .75, .62] }); B(a + .3, a + .45, 0, 2.4, .12, 'concrete', { tint: [.86, .76, .62] }); B(a + 1.55, a + 1.7, 0, 2.4, .12, 'concrete', { tint: [.86, .76, .62] }); B(a + .3, a + 1.7, 2.25, 2.42, .14, 'concrete', { tint: [.86, .76, .62] });
      } else if (q < .43) { B(a + .6, a + 1.4, 3.4, 4, .45, 'metal', { tint: [.95, .95, .92] }); B(a + .7, a + 1.3, 3.48, 3.92, .47, 'white', { tint: [.2, .2, .2] }); } // AC unit
      else if (q < .48) B(a + .9, a + 1.0, f, h, .09, 'metal', { tint: [.7, .6, .5] }); // drain pipe
    }
  };
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const l = []; for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (at(x, z) && !at(x - nx, z - nz)) l.push([x, z]); facade(l, nx, nz); }
  for (const [x, y, z, d, col] of m.awnings || []) { const c = new THREE.Color(col), s = d === 'x+' ? 1 : -1; for (let i = 0; i < 5; i++) { const t = i % 2 ? [.93, .9, .82] : [c.r * 1.6, c.g * 1.6, c.b * 1.6]; for (let k = 0; k < 4; k++) geo.box(Math.min(x, x + s * .38 * k), y - k * .13, z - 1.5 + i * .6, Math.max(x + s * .38 * (k + 1), x), y - k * .13 + .05, z - .9 + i * .6, 'white', { tint: t, bottom: true }); } }

  // ---- materials ----
  const mats = {};
  for (const k in geo.m) { const t = T[k]; mats[k] = quality === 'low' ? new THREE.MeshLambertMaterial({ map: t.map, vertexColors: true }) : new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: t.rough, metalness: t.metal, vertexColors: true }); }
  for (const x of geo.meshes(mats)) group.add(x);
  // signs
  for (const [x, y, z, d, text, arrow] of m.signs) { const s = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshLambertMaterial({ map: signTexture(text, { arrow }), transparent: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, depthWrite: false })); s.position.set(x + (d === 'x+' ? .02 : -.02), y, z); s.rotation.y = d === 'x+' ? Math.PI / 2 : -Math.PI / 2; s.receiveShadow = true; group.add(s); }
  // bombsite ground markings
  for (const k in def.sites || {}) { const s = def.sites[k], w = s.x1 - s.x0, d = s.z1 - s.z0, c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * d / w); const g = c.getContext('2d'); g.strokeStyle = 'rgba(190,60,30,.75)'; g.lineWidth = 9; g.setLineDash([36, 20]); g.strokeRect(8, 8, c.width - 16, c.height - 16); g.fillStyle = 'rgba(190,60,30,.55)'; g.font = '900 220px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k, c.width / 2, c.height / 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const q = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); q.rotation.x = -Math.PI / 2; q.position.set((s.x0 + s.x1) / 2, s.y + .015, (s.z0 + s.z1) / 2); q.receiveShadow = true; group.add(q); }
  for (const [x, z] of m.palms || []) { world.add(x - .16, 0, z - .16, x + .16, 5, z + .16, 'wood'); group.add(palm(x, z, r)); }
  const lampG = new THREE.BoxGeometry(.5, .1, .5), lampM = new THREE.MeshBasicMaterial({ color: 0xffe2ae });
  for (const [x, y, z] of m.lamps) { const l = new THREE.Mesh(lampG, lampM); l.position.set(x, y + .12, z); group.add(l); if (quality !== 'low') { const p = new THREE.PointLight(0xffc878, 22, 14, 1.8); p.position.set(x, y - .3, z); group.add(p); } }
  // sky dome
  const sky = def.sky, sd = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(sky.top) }, b: { value: new THREE.Color(sky.hor) }, s: { value: new THREE.Vector3(...sky.dir).normalize() }, sc: { value: new THREE.Color(sky.sun) } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 a,b,s,sc;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(b,a,pow(y,.55));vec2 p=v.xz/(y+.18)*2.2;float f=n(p)*.5+n(p*2.1)*.25+n(p*4.3)*.125+n(p*8.7)*.06;c=mix(c,vec3(1.),smoothstep(.5,.8,f)*.6*smoothstep(.02,.25,y));float q=max(dot(v,s),0.);c+=sc*(pow(q,900.)*3.+pow(q,12.)*.18);gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` }));
  sd.position.set(W * C / 2, 0, H * C / 2); sd.frustumCulled = false; group.add(sd);

  const nav = buildNav(world, W * C, H * C);
  return { ...def, world, group, nav, w: W * C, h: H * C, blocks, isOpen: at, layout: m, sunDir: new THREE.Vector3(...sky.dir).normalize() };
}

function barrel(geo, x, z, tint) {
  const n = 12, R = .3, H = 1, b = geo.bucket('metal');
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832, c = (i + 1) / n * 6.2832, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(c), Math.sin(c)], o = b.p.length / 3, k = 2;
    for (const [p, y] of [[B, 0], [A, 0], [A, H], [B, H]]) { b.p.push(x + p[0] * R, y, z + p[1] * R); b.n.push(p[0], 0, p[1]); b.u.push((p === A ? i : i + 1) / n * 2, y); const s = (y ? 1 : .7) * k; b.c.push(tint[0] * s, tint[1] * s, tint[2] * s); }
    b.i.push(o, o + 1, o + 2, o, o + 2, o + 3); const t = b.p.length / 3; for (const p of [[0, 0], B, A]) { b.p.push(x + p[0] * R, H, z + p[1] * R); b.n.push(0, 1, 0); b.u.push(p[0], p[1]); b.c.push(tint[0] * 1.5, tint[1] * 1.5, tint[2] * 1.5); } b.i.push(t, t + 1, t + 2); }
  for (const y of [.3, .66]) geo.box(x - .22, y, z - .315, x + .22, y + .03, z + .315, 'metal', { tint }), geo.box(x - .315, y, z - .22, x + .315, y + .03, z + .22, 'metal', { tint });
}
function car(geo, x0, z0, x1, z1, r) {
  const lx = x1 - x0 > z1 - z0, c = [[.62, .56, .46], [.35, .42, .46], [.5, .24, .18]][Math.floor(r() * 3)], L = lx ? x1 - x0 : z1 - z0, D = lx ? z1 - z0 : x1 - x0;
  const B = (a0, a1, y0, y1, b0, b1, mat, tint) => lx ? geo.box(x0 + a0, y0, z0 + b0, x0 + a1, y1, z0 + b1, mat, { tint, bottom: true }) : geo.box(x0 + b0, y0, z0 + a0, x0 + b1, y1, z0 + a1, mat, { tint, bottom: true });
  B(0, L, .35, .85, .05, D - .05, 'metal', c); B(.95, L - .6, .85, 1.42, .16, D - .16, 'white', [.1, .13, .16]); B(1.05, L - .7, 1.4, 1.5, .12, D - .12, 'metal', c);
  for (const a of [.95, L / 2, L - .68]) B(a, a + .1, .85, 1.45, .13, D - .13, 'metal', c);
  for (const a of [.45, L - 1.1]) for (const b of [0, D - .24]) B(a, a + .66, 0, .62, b, b + .24, 'white', [.06, .06, .06]), B(a + .18, a + .48, .16, .46, b - .01, b + .25, 'metal', [.7, .7, .7]);
  B(-.06, .06, .38, .56, .1, D - .1, 'metal', [.3, .3, .3]); B(L - .06, L + .06, .38, .56, .1, D - .1, 'metal', [.3, .3, .3]); B(-.02, .02, .62, .76, .2, .5, 'white', [1, .95, .8]); B(-.02, .02, .62, .76, D - .5, D - .2, 'white', [1, .95, .8]);
}
function palm(x, z, r) {
  const g = new THREE.Group(), trunk = new THREE.MeshLambertMaterial({ color: 0x7d6142 }), leaf = new THREE.MeshLambertMaterial({ color: 0x5c7d35, side: THREE.DoubleSide }); let px = 0, pz = 0; const lean = r() * 6.28;
  for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.13 - i * .006, .17 - i * .006, .66, 7), trunk); s.position.set(px, .3 + i * .6, pz); s.castShadow = true; g.add(s); px += Math.cos(lean) * .012 * i; pz += Math.sin(lean) * .012 * i; }
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + r() * .3, L = 2 + r() * .6, v = [], idx = [], N = 6, dr = .7 + r() * .9; for (let k = 0; k <= N; k++) { const t = k / N, d = L * t, y = .5 * Math.sin(t * 2.2) - dr * t * t, w = .3 * Math.sin(Math.PI * Math.min(1, t * .85 + .12)); const cx = Math.cos(a), sz = Math.sin(a); v.push(cx * d - sz * w, y - .12 * w, sz * d + cx * w, cx * d, y + .06, sz * d, cx * d + sz * w, y - .12 * w, sz * d - cx * w); if (k) { const o = k * 3; idx.push(o - 3, o, o - 2, o, o + 1, o - 2, o - 2, o + 1, o - 1, o + 1, o + 2, o - 1); } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setIndex(idx); q.computeVertexNormals(); const l = new THREE.Mesh(q, leaf); l.position.set(px, 5.4, pz); l.castShadow = true; g.add(l); }
  g.position.set(x, 0, z); return g;
}

// ---- navigation: 1 m grid, A* ----
function buildNav(world, W, H) {
  const hgt = new Float32Array(W * H).fill(-1), R = .34;
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const cx = x + .5, cz = z + .5, cand = [0]; for (const b of world.overlap(cx - R, 0, cz - R, cx + R, 3, cz + R, [])) if (b.y1 < 3) cand.push(b.y1 + .001); cand.sort((a, b) => a - b);
    for (const y of cand) if (world.free(cx, y, cz, R, 1.8)) { hgt[z * W + x] = y; break; }
  }
  const nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  // walk a body from a to b using the same step rule as World.move
  const tmp = []; const walk = (ax, az, bx, bz, st = .12) => { let y = hgt[Math.floor(az) * W + Math.floor(ax)]; const n = Math.ceil(Math.hypot(bx - ax, bz - az) / st); for (let k = 1; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; let top = 0; for (const b of world.overlap(x - R, -1, z - R, x + R, y + .43, z + R, tmp)) if (b.y1 > top) top = b.y1; if (top - y > .43 || y - top > 1.65) return false; y = top > 0 ? top + .001 : 0; if (!world.free(x, y, z, R, 1.8)) return false; } return Math.abs(y - hgt[Math.floor(bz) * W + Math.floor(bx)]) < .1; };
  const links = new Uint8Array(W * H), dirI = {}; nb.forEach(([dx, dz], k) => { dirI[dz * W + dx] = k; });
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = z * W + x; if (hgt[i] < 0) continue; nb.forEach(([dx, dz], k) => { const a = x + dx, b = z + dz; if (a < 0 || b < 0 || a >= W || b >= H) return; const h = hgt[b * W + a]; if (h < 0 || h - hgt[i] > .9 || hgt[i] - h > 1.6) return; const x0 = Math.min(x, a) + .5 - R, z0 = Math.min(z, b) + .5 - R, y = hgt[i]; if ((h === y && y === 0 && !world.overlap(x0, .01, z0, x0 + Math.abs(dx) + 2 * R, 1.8, z0 + Math.abs(dz) + 2 * R, tmp).length) || walk(x + .5, z + .5, a + .5, b + .5)) links[i] |= 1 << k; }); }
  const link = (i, j) => (links[i] >> dirI[j - i]) & 1;
  const wallCost = new Float32Array(W * H); for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { let c = 0; for (const [dx, dz] of nb) { const a = x + dx, b = z + dz; if (a < 0 || b < 0 || a >= W || b >= H || Math.abs(hgt[b * W + a] - hgt[z * W + x]) > .75) c += .12; } wallCost[z * W + x] = c; }
  const g = new Float32Array(W * H), from = new Int32Array(W * H), seen = new Int32Array(W * H), closed = new Int32Array(W * H); let run = 0;
  const nearest = (x, z) => { x = Math.floor(x); z = Math.floor(z); for (let r = 0; r < 7; r++) { let best = -1, bd = 1e9; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const a = x + dx, b = z + dz; if (a < 0 || b < 0 || a >= W || b >= H) continue; const i = b * W + a; if (reach[i] && dx * dx + dz * dz < bd) { bd = dx * dx + dz * dz; best = i; } } if (best >= 0) return best; } return -1; };
  // straight walk check
  const straight = (ax, az, bx, bz) => { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .3); let pi = Math.floor(az) * W + Math.floor(ax), nx = -(bz - az) / (d || 1) * .3, nz = (bx - ax) / (d || 1) * .3; for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; for (const s of [-1, 1]) { const q = Math.floor(z + nz * s) * W + Math.floor(x + nx * s); if (!(hgt[q] >= 0) || Math.abs(hgt[q] - hgt[pi]) > .75) return false; } pi = Math.floor(z) * W + Math.floor(x); if (hgt[pi] < 0) return false; } return walk(ax, az, bx, bz, .2); };
  function path(ax, az, bx, bz, noise = 0) {
    const s = nearest(ax, az), t = nearest(bx, bz); if (s < 0 || t < 0) return null; run++;
    const heap = [], fs = [], push = (i, f) => { let k = heap.length; heap.push(i); fs.push(f); while (k) { const p = (k - 1) >> 1; if (fs[p] <= fs[k]) break; [heap[p], heap[k]] = [heap[k], heap[p]];[fs[p], fs[k]] = [fs[k], fs[p]]; k = p; } };
    const pop = () => { const r = heap[0], l = heap.pop(), f = fs.pop(); if (heap.length) { heap[0] = l; fs[0] = f; let k = 0; for (; ;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && fs[c + 1] < fs[c]) c++; if (fs[k] <= fs[c]) break; [heap[c], heap[k]] = [heap[k], heap[c]];[fs[c], fs[k]] = [fs[k], fs[c]]; k = c; } } return r; };
    const tx = t % W, tz = (t / W) | 0; g[s] = 0; seen[s] = run; from[s] = -1; push(s, 0); const ns = Math.random() * 1000;
    while (heap.length) { const i = pop(); if (closed[i] === run) continue; closed[i] = run; if (i === t) break; const x = i % W, z = (i / W) | 0;
      for (const [dx, dz, c] of nb) { const a = x + dx, b = z + dz; if (a < 0 || b < 0 || a >= W || b >= H) continue; const j = b * W + a; if (closed[j] === run || !link(i, j)) continue; if (dx && dz && (!link(i, z * W + a) || !link(i, b * W + x))) continue;
        const q = g[i] + c + wallCost[j] + (noise ? noise * (Math.sin(ns + (a >> 3) * 12.9 + (b >> 3) * 78.2) * .5 + .5) : 0); if (seen[j] !== run || q < g[j]) { g[j] = q; seen[j] = run; from[j] = i; push(j, q + Math.hypot(a - tx, b - tz)); } } }
    if (closed[t] !== run) return null;
    const raw = []; for (let i = t; i >= 0; i = from[i]) raw.push({ x: i % W + .5, z: ((i / W) | 0) + .5 }); raw.reverse();
    const out = [raw[0]]; let k = 0; while (k < raw.length - 1) { let n = Math.min(raw.length - 1, k + 24); while (n > k + 1 && !straight(raw[k].x, raw[k].z, raw[n].x, raw[n].z)) n--; out.push(raw[n]); k = n; } return out;
  }
  // flood from the biggest connected area so unreachable tops are excluded
  const reach = new Uint8Array(W * H); let best = [], mark = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { if (mark[i] || hgt[i] < 0) continue; const q = [i]; mark[i] = 1; for (let k = 0; k < q.length; k++) { const c = q[k], x = c % W, z = (c / W) | 0; for (const [dx, dz] of nb) { if (dx && dz) continue; const a = x + dx, b = z + dz; if (a < 0 || b < 0 || a >= W || b >= H) continue; const j = b * W + a; if (!mark[j] && link(c, j) && link(j, c)) { mark[j] = 1; q.push(j); } } } if (q.length > best.length) best = q; }
  for (const i of best) reach[i] = 1;
  return { W, H, hgt, reach, path, nearest, straight, height: (x, z) => Math.max(0, hgt[Math.floor(z) * W + Math.floor(x)]) };
}
