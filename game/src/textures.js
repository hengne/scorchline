// Procedural PBR-ish textures: every surface in the game is generated at load time.
import * as THREE from 'three';
import { seeded, clamp } from './util.js';

function noiseGen(seed) {
  const r = seeded(seed), P = new Float32Array(65536); for (let i = 0; i < 65536; i++) P[i] = r();
  const at = (x, y, w) => P[((((y % w) + w) % w) * 256 + (((x % w) + w) % w)) & 65535];
  const n = (x, y, w) => { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = at(xi, yi, w), b = at(xi + 1, yi, w), c = at(xi, yi + 1, w), d = at(xi + 1, yi + 1, w); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
  // tiling fbm, u,v in 0..1
  return (u, v, f = 4, oct = 4) => { let s = 0, a = .5, t = 0; for (let o = 0; o < oct; o++) { s += n(u * f, v * f, f) * a; t += a; a *= .5; f *= 2; } return s / t; };
}

// fn(u,v,noise) -> [r,g,b,height] (0..255, height 0..1)
function make(size, seed, fn, { bump = 2, rough = .92, metal = 0, aniso = 4 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const img = g.createImageData(size, size), H = new Float32Array(size * size), nz = noiseGen(seed);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = fn(x / size, y / size, nz), i = y * size + x;
    img.data[i * 4] = p[0]; img.data[i * 4 + 1] = p[1]; img.data[i * 4 + 2] = p[2]; img.data[i * 4 + 3] = 255; H[i] = p[3];
  }
  g.putImageData(img, 0, 0);
  const n = document.createElement('canvas'); n.width = n.height = size; const ng = n.getContext('2d'), ni = ng.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, l = H[y * size + (x + size - 1) % size], r = H[y * size + (x + 1) % size], u = H[((y + size - 1) % size) * size + x], d = H[((y + 1) % size) * size + x];
    let nx = (l - r) * bump * 4, ny = (d - u) * bump * 4; const L = Math.hypot(nx, ny, 1);
    ni.data[i * 4] = (nx / L * .5 + .5) * 255; ni.data[i * 4 + 1] = (ny / L * .5 + .5) * 255; ni.data[i * 4 + 2] = (1 / L * .5 + .5) * 255; ni.data[i * 4 + 3] = 255;
  }
  ng.putImageData(ni, 0, 0);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = new THREE.CanvasTexture(n);
  for (const t of [map, normalMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; }
  return { map, normalMap, rough, metal };
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

function brick(u, v, n, rows, cols, base, mortar, vary) {
  const row = Math.floor(v * rows), off = (row % 2) * .5, bu = u * cols + off, col = Math.floor(bu) % cols;
  const fu = bu - Math.floor(bu), fv = v * rows - row, wob = (n(u, v, 32, 2) - .5) * .06;
  const e = Math.min(sm(0, .05, fu + wob) * sm(0, .05, 1 - fu + wob), sm(0, .1, fv + wob) * sm(0, .1, 1 - fv + wob));
  const id = Math.sin(row * 127.1 + col * 311.7) * 43758.5, rv = id - Math.floor(id), f = n(u, v, 16, 4);
  const c = mix(mortar, mix(base, vary, rv * .7 + (f - .5) * .5), e), k = .8 + f * .4;
  return [c[0] * k, c[1] * k, c[2] * k, e * (.6 + rv * .25) + f * .2];
}

export function buildTextures(hi) {
  const S = hi ? 512 : 256, a = { aniso: hi ? 8 : 2 };
  const T = {};
  // sun-bleached plaster, with patches where bricks show through
  T.plaster = make(S, 11, (u, v, n) => {
    const f = n(u, v, 4, 5), g = n(u, v, 32, 3), st = n(u, v * .25, 16, 3), hole = sm(.66, .7, n(u + .37, v + .11, 5, 4));
    let c = mix([214, 184, 138], [190, 156, 108], f); const k = .86 + g * .2 - sm(.55, .9, st) * .14;
    let h = .8 + g * .12; c = [c[0] * k, c[1] * k, c[2] * k];
    if (hole > 0) { const b = brick(u, v, n, 16, 6, [165, 112, 74], [150, 132, 104], [140, 88, 58]); c = mix(c, b, hole); h = h * (1 - hole) + b[3] * .5 * hole; }
    return [...c, h];
  }, { bump: 2.2, ...a });
  T.sandstone = make(S, 23, (u, v, n) => brick(u, v, n, 6, 3, [206, 172, 122], [150, 122, 84], [184, 146, 98]), { bump: 2.4, ...a });
  T.brick = make(S, 31, (u, v, n) => brick(u, v, n, 14, 5, [158, 92, 66], [148, 134, 116], [126, 66, 48]), { bump: 2, ...a });
  T.sand = make(S, 41, (u, v, n) => {
    const f = n(u, v, 4, 5), g = n(u, v, 64, 2), p = sm(.72, .8, n(u + .2, v + .6, 32, 2)); let c = mix([204, 172, 122], [176, 142, 96], f); const k = .85 + g * .25;
    c = mix([c[0] * k, c[1] * k, c[2] * k], [150, 132, 106], p * .6); return [...c, f * .5 + g * .25 + p * .3];
  }, { bump: 1.6, rough: 1, ...a });
  T.tile = make(S, 43, (u, v, n) => {
    const N = 4, fu = (u * N) % 1, fv = (v * N) % 1, e = sm(0, .025, fu) * sm(0, .025, 1 - fu) * sm(0, .025, fv) * sm(0, .025, 1 - fv);
    const id = Math.abs(Math.sin(Math.floor(u * N) * 12.9 + Math.floor(v * N) * 78.2) * 43758.5) % 1, f = n(u, v, 8, 5), cr = sm(.02, 0, Math.abs(n(u, v, 6, 4) - .5));
    let c = mix([120, 100, 74], mix([196, 172, 134], [174, 148, 110], id), e); const k = .82 + f * .3 - cr * .18; return [c[0] * k, c[1] * k, c[2] * k, e * .7 + f * .15 - cr * .2];
  }, { bump: 2, rough: .85, ...a });
  T.concrete = make(S, 47, (u, v, n) => {
    const f = n(u, v, 4, 6), g = n(u, v, 64, 2), cr = sm(.012, 0, Math.abs(n(u, v, 5, 4) - .5)), s = sm(.6, .8, n(u + .5, v, 6, 3)); const k = 128 + f * 44 + g * 18 - cr * 50 - s * 22;
    return [k, k * .985, k * .95, f * .3 + g * .25 - cr * .5 + .4];
  }, { bump: 1.6, rough: .95, ...a });
  T.asphalt = make(S, 53, (u, v, n) => {
    const g = n(u, v, 128, 1), f = n(u, v, 5, 5), cr = sm(.012, 0, Math.abs(n(u, v, 4, 5) - .5)), w = sm(.58, .75, n(u + .3, v + .3, 4, 3)); const k = 62 + g * 30 + f * 26 - cr * 26 - w * 14;
    return [k, k * 1.0, k * 1.03, g * .5 + f * .2 - cr * .4];
  }, { bump: 1.3, rough: .9, ...a });
  // wooden crate: frame + diagonal brace
  T.crate = make(S, 59, (u, v, n) => {
    const b = .11, fr = u < b || u > 1 - b || v < b || v > 1 - b, dg = Math.abs(u - v) < .075, top = fr || dg;
    const vert = fr ? (u < b || u > 1 - b) : dg, gr = n(vert ? u * 1 : u * .12, vert ? v * .12 : v, 64, 3), pl = (u * 6) % 1, gap = top ? 1 : sm(0, .05, pl) * sm(0, .05, 1 - pl);
    const id = Math.abs(Math.sin(Math.floor(u * 6) * 41.3) * 437.5) % 1; const w = top ? [176, 130, 78] : mix([150, 106, 62], [130, 90, 50], id); let k = (.72 + gr * .5) * (top ? 1 : .55 + .45 * gap);
    const e = fr && (Math.abs(u - b) < .012 || Math.abs(u - 1 + b) < .012 || Math.abs(v - b) < .012 || Math.abs(v - 1 + b) < .012); if (e) k *= .6;
    const nail = fr && Math.hypot(((u + .055) % .945) - .11 + .0, ((v + .055) % .945) - .11) < .014; if (nail) k *= .45;
    return [w[0] * k, w[1] * k, w[2] * k, (top ? .8 : .35 * gap) + gr * .12];
  }, { bump: 2.4, rough: .85, ...a });
  T.wood = make(S, 61, (u, v, n) => {
    const p = (u * 5) % 1, id = Math.abs(Math.sin(Math.floor(u * 5) * 71.7) * 437.5) % 1, gr = n(u, v * .1, 64, 3), gap = sm(0, .04, p) * sm(0, .04, 1 - p), k = (.65 + gr * .6) * (.4 + .6 * gap), w = mix([128, 86, 52], [104, 66, 38], id);
    return [w[0] * k, w[1] * k, w[2] * k, gap * .6 + gr * .25];
  }, { bump: 2, rough: .8, ...a });
  // corrugated container steel, near-white so vertex colour tints it
  T.container = make(S, 67, (u, v, n) => {
    const p = (u * 8) % 1, h = sm(.08, .22, p) * sm(.92, .78, p), f = n(u, v, 6, 5), r = sm(.62, .72, n(u, v * .6, 10, 5)), sc = sm(.75, .8, n(u, v * .1, 64, 2)); let k = 205 + f * 40 - (1 - h) * 28 - sc * 20;
    const c = mix([k, k, k], [120, 74, 46], r * .75); return [...c, h * .9 + f * .06 - r * .05];
  }, { bump: 3, rough: .6, metal: .35, ...a });
  T.metal = make(S, 71, (u, v, n) => { const f = n(u, v, 6, 5), s = n(u, v * .06, 128, 2), r = sm(.62, .75, n(u + .4, v, 8, 5)); const k = 150 + f * 40 + s * 24; const c = mix([k, k, k * 1.02], [122, 80, 52], r * .7); return [...c, f * .3 + s * .2]; }, { bump: 1.2, rough: .55, metal: .5, ...a });
  T.white = make(8, 1, () => [255, 255, 255, .5], { rough: .85 });
  return T;
}

// Painted wall sign (transparent)
export function signTexture(text, { fg = '#7a2016', arrow = 0, w = 256, h = 256, bg = null, size = 200, font = 'sans-serif' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.fillStyle = fg; g.strokeStyle = fg; g.font = `900 ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 - (arrow ? h * .1 : -h * .03));
  if (arrow) { g.save(); g.translate(w / 2, h * .84); g.scale(arrow, 1); g.lineWidth = h * .05; g.beginPath(); g.moveTo(-w * .28, 0); g.lineTo(w * .2, 0); g.stroke(); g.beginPath(); g.moveTo(w * .32, 0); g.lineTo(w * .14, -h * .09); g.lineTo(w * .14, h * .09); g.fill(); g.restore(); }
  g.globalCompositeOperation = 'destination-out'; const r = seeded(text.length * 77 + 5);
  if (!bg) for (let i = 0; i < 500; i++) { g.globalAlpha = r() * .7; g.beginPath(); g.arc(r() * w, r() * h, r() * 4, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function softTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), n = noiseGen(9), im = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const d = Math.hypot(x - 64, y - 64) / 64, a = clamp(1 - d, 0, 1); const i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * Math.pow(a, 1.2) * (.55 + .6 * n(x / 128, y / 128, 5, 4)); }
  g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c);
}
export function holeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  let r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(12,10,8,1)'); r.addColorStop(.28, 'rgba(25,20,16,.95)'); r.addColorStop(.4, 'rgba(90,80,66,.6)'); r.addColorStop(1, 'rgba(90,80,66,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
