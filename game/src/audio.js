// All sounds are synthesised into AudioBuffers at start-up. No samples.
import { clamp } from './util.js';
let ctx, master, comp, bufs = {}, ready = false, vol = .7, last = {};
const SR = 32000;
function gen(sec, fn) { const n = Math.floor(sec * SR), b = ctx.createBuffer(1, n, SR), d = b.getChannelData(0), st = {}; let pk = 0; for (let i = 0; i < n; i++) { d[i] = fn(i / SR, st, i); pk = Math.max(pk, Math.abs(d[i])); } if (pk > 0) for (let i = 0; i < n; i++) d[i] = d[i] / pk * Math.min(1, (n - i) / 200); return b; }
const N = () => Math.random() * 2 - 1, lp = (s, k, x, c) => (s[k] = (s[k] || 0) + ((x - (s[k] || 0)) * c)), hp = (s, k, x, c) => x - lp(s, k, x, c), sin = Math.sin, exp = Math.exp, PI2 = 6.28318;
// crack + body + low thump + diffuse tail
function shot({ len = .9, crack = 1, body = 1, thump = 1, f0 = 160, f1 = 45, cut = .35, tail = .25, tdec = 5, bdec = 26 }) { return gen(len, (t, s) => { const n = N(); const c = hp(s, 'a', n, .5) * exp(-t * 130) * crack * 1.3, b = lp(s, 'b', lp(s, 'c', n, cut), cut) * exp(-t * bdec) * body * 2.2; s.p = (s.p || 0) + PI2 * (f1 + (f0 - f1) * exp(-t * 28)) / SR; const th = sin(s.p) * exp(-t * 17) * thump; const tl = lp(s, 'd', lp(s, 'e', n, .12), .12) * exp(-t * tdec) * tail * 3 * (1 - exp(-t * 60)) * (1 + .5 * sin(t * 57) * exp(-t * 6)); return Math.tanh((c + b + th + tl) * 1.9); }); }
const click = (len, hits) => gen(len, (t, s) => { let v = 0; const n = N(); hits.forEach(([at, f, d, g], i) => { if (t > at) { const q = t - at; v += (sin(PI2 * f * q) * .5 + sin(PI2 * f * 2.71 * q) * .3 + hp(s, 'h' + i, n, .4) * .7) * exp(-q * d) * g; } }); return v; });
const tone = (len, notes, w = 0) => gen(len, t => { let v = 0; for (const [at, f, d, g] of notes) if (t > at && t < at + d) { const q = t - at, e = Math.min(1, q * 80) * Math.min(1, (d - q) * 30); v += (w ? Math.sign(sin(PI2 * f * q)) * .4 + sin(PI2 * f * q) * .6 : sin(PI2 * f * q) + .25 * sin(PI2 * f * 2 * q)) * e * g; } return v; });

export const Audio = {
  init() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); ctx.resume(); master = ctx.createGain(); comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; master.gain.value = vol; master.connect(comp); comp.connect(ctx.destination);
    const B = bufs;
    B.pistol = shot({ len: .6, f0: 210, f1: 70, bdec: 36, tail: .16, tdec: 8 }); B.silenced = shot({ len: .35, crack: .25, body: .6, thump: .35, cut: .2, bdec: 40, tail: .05, tdec: 14 }); B.heavy = shot({ len: 1, f0: 170, f1: 42, bdec: 20, tail: .3, thump: 1.4 });
    B.smg = shot({ len: .5, f0: 230, f1: 80, bdec: 42, tail: .13, tdec: 9, cut: .45 }); B.rifle = shot({ len: .8, f0: 190, f1: 60, bdec: 28, tail: .22, cut: .42 }); B.ak = shot({ len: .9, f0: 150, f1: 46, bdec: 24, tail: .26, cut: .33, thump: 1.35 });
    B.shotgun = shot({ len: 1, f0: 130, f1: 38, bdec: 15, tail: .34, cut: .3, thump: 1.5 }); B.sniper = shot({ len: 1.2, f0: 150, f1: 42, bdec: 18, tail: .36, tdec: 4 }); B.awp = shot({ len: 1.8, f0: 120, f1: 30, bdec: 12, tail: .5, tdec: 2.8, thump: 1.8, cut: .28 });
    B.explode = gen(2.6, (t, s) => { const n = N(); s.p = (s.p || 0) + PI2 * (26 + 70 * exp(-t * 7)) / SR; return Math.tanh((lp(s, 'a', lp(s, 'b', n, .2), .15) * exp(-t * 2.6) * 6 + sin(s.p) * exp(-t * 3) * 1.4 + n * exp(-t * 40)) * 1.8); });
    B.flashbang = gen(1.2, (t, s) => { const n = N(); return Math.tanh((n * exp(-t * 30) * 2 + lp(s, 'a', n, .1) * exp(-t * 5) * 2) * 2); }); B.ring = gen(3, t => sin(PI2 * 3150 * t) * exp(-t * 1.1) * .5 + sin(PI2 * 4210 * t) * exp(-t * 1.6) * .3); B.hiss = gen(2, (t, s) => hp(s, 'a', N(), .3) * exp(-t * 1.8) * Math.min(1, t * 12));
    for (let i = 0; i < 4; i++) { B['step' + i] = gen(.2, (t, s) => lp(s, 'a', N(), .1 + i * .02) * (exp(-t * 38) + .5 * exp(-Math.abs(t - .05) * 60)) + sin(PI2 * (75 + i * 9) * t) * exp(-t * 45) * .25); B['imp' + i] = gen(.16, (t, s) => hp(s, 'a', N(), .15) * exp(-t * 50) + sin(PI2 * (900 + i * 330) * t * (1 - t)) * exp(-t * 40) * .25); }
    B.metal = gen(.35, (t, s) => (sin(PI2 * 1870 * t) + sin(PI2 * 2890 * t) * .7 + sin(PI2 * 4410 * t) * .5) * exp(-t * 16) * .5 + N() * exp(-t * 90)); B.flesh = gen(.16, (t, s) => lp(s, 'a', N(), .16) * exp(-t * 34) * 2 + sin(PI2 * 120 * t) * exp(-t * 40)); B.head = gen(.3, t => (sin(PI2 * 2250 * t) + .6 * sin(PI2 * 3420 * t)) * exp(-t * 22) + N() * exp(-t * 100) * .7);
    B.whiz = gen(.18, (t, s) => hp(s, 'a', N(), .5) * exp(-Math.pow((t - .05) * 32, 2)));
    B.land = gen(.25, (t, s) => lp(s, 'a', N(), .08) * exp(-t * 22) * 2 + sin(PI2 * 60 * t) * exp(-t * 25)); B.knife = gen(.22, (t, s) => hp(s, 'a', N(), .25) * sin(Math.min(1, t * 7) * 3.14) * exp(-t * 8)); B.stab = gen(.2, (t, s) => lp(s, 'a', N(), .25) * exp(-t * 26) * 2 + hp(s, 'b', N(), .5) * exp(-t * 60));
    B.dry = click(.08, [[0, 1900, 90, 1]]); B.out = click(.3, [[0, 700, 60, 1], [.05, 1400, 50, .7], [.09, 320, 40, .6]]); B.in = click(.3, [[0, 480, 46, 1], [.04, 1100, 60, 1], [.045, 250, 40, .8]]); B.bolt = click(.4, [[0, 1250, 55, .8], [.12, 820, 45, 1], [.13, 1900, 70, .8]]); B.draw = click(.3, [[0, 500, 40, .5], [.08, 1300, 60, .6]]); B.zoom = click(.1, [[0, 2400, 80, .4], [.03, 1700, 80, .4]]);
    B.squelch = gen(.09, (t, s) => hp(s, 'a', N(), .4) * exp(-t * 30)); B.beep = tone(.13, [[0, 2300, .12, 1]], 1); B.defuse = click(.5, [[0, 1500, 60, .7], [.12, 1700, 60, .7], [.27, 1300, 60, .7]]); B.pin = click(.25, [[0, 2600, 40, .6], [.1, 3300, 40, .5]]); B.bounce = click(.12, [[0, 640, 50, 1]]); B.buy = click(.35, [[0, 900, 40, .7], [.1, 1500, 30, .8]]); B.ui = tone(.07, [[0, 880, .06, .6]]); B.hit = tone(.05, [[0, 1500, .045, .8]]); B.kill = tone(.2, [[0, 950, .07, .8], [.07, 1420, .12, .8]]);
    B.win = tone(1.8, [[0, 392, .22, .6], [.2, 523, .22, .6], [.4, 659, .22, .6], [.6, 784, 1, .7], [.6, 523, 1, .4]]); B.lose = tone(1.8, [[0, 392, .3, .6], [.28, 349, .3, .6], [.56, 311, .3, .6], [.84, 262, .9, .7], [.84, 196, .9, .4]]); B.start = tone(.8, [[0, 523, .12, .6], [.16, 523, .12, .6], [.32, 784, .4, .7]]); B.planted = tone(1, [[0, 660, .16, .7], [.2, 660, .16, .7], [.4, 880, .5, .8]], 1);
    B.wind = gen(6, (t, s) => lp(s, 'a', lp(s, 'b', N(), .03), .03) * (1 + .5 * sin(t * 1.047)) * Math.min(1, t * 2, (6 - t) * 2));
    ready = true; const a = ctx.createBufferSource(), g = ctx.createGain(); a.buffer = B.wind; a.loop = true; g.gain.value = .07; a.connect(g); g.connect(master); a.start();
  },
  volume(v) { vol = v; if (master) master.gain.value = v; },
  bus() { return ready ? { ctx, out: master } : null; },
  suspend() { ctx && ctx.suspend(); }, resume() { ctx && ctx.resume(); },
  listener: { x: 0, y: 0, z: 0, yaw: 0 },
  play(name, { pos = null, gain = 1, rate = 1, range = 60 } = {}) {
    if (!ready || ctx.state !== 'running') return; const b = bufs[name]; if (!b) return; const now = ctx.currentTime; if (last[name] && now - last[name] < .012) return; last[name] = now;
    let g = gain, pan = 0, cut = 0; if (pos) { const L = this.listener, dx = pos.x - L.x, dz = pos.z - L.z, d = Math.hypot(dx, (pos.y || 0) - L.y, dz); if (d > range) return; g *= Math.pow(1 - d / range, 1.6) / (1 + d * .035); pan = clamp((dx * Math.cos(L.yaw) - dz * Math.sin(L.yaw)) / Math.max(1.5, d), -1, 1) * .85; cut = d > 12 ? Math.max(900, 14000 - d * 260) : 0; }
    if (g < .004) return; const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (.96 + Math.random() * .08); const v = ctx.createGain(); v.gain.value = g; let n = s; if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; n.connect(f); n = f; } n.connect(v); n = v; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n.connect(p); n = p; } n.connect(master); s.start();
  },
};
