// Shared player / bot body: movement, inventory, shooting, damage.
import * as THREE from 'three';
import { W, NADES, spray, canTeam } from './weapons.js';
import { clamp, damp, dirFrom, gauss, rand, wrapAngle } from './util.js';
import { Audio } from './audio.js';

export const RAD = .32, STAND = 1.8, DUCK = 1.3;
const GRAV = 17, JUMP = 6.4, RUN = 6.0;
let uid = 1;
export class Actor {
  constructor(game, team, name, isBot) {
    Object.assign(this, { game, team, name, isBot, id: uid++, money: 800, kills: 0, deaths: 0, assists: 0, score: 0 });
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.pitch = 0;
    this.cmd = { f: 0, s: 0, jump: false, duck: false, walk: false, fire: false, alt: false, use: false, reload: false };
    this.alive = false; this.armor = 0; this.helmet = false; this.kit = false; this.inv = {}; this.resetGear(); this.spawnState();
  }
  resetGear() { this.inv = { 1: null, 2: this.mk(this.team === 'T' ? 'glock' : 'usp'), 3: this.mk('knife'), nades: {}, c4: false }; this.armor = 0; this.helmet = false; this.kit = false; }
  mk(id) { const d = W[id]; return { id, ammo: d.mag || 0, res: d.res || 0 }; }
  spawnState() {
    Object.assign(this, { hp: 100, alive: true, crouch: 0, h: STAND, onGround: true, landV: 0, stepUp: 0, next: 0, reloadEnd: 0, reloadStart: 0, shots: 0, lastShot: -9, recoil: 0, punchP: 0, punchY: 0, scope: 0, slow: 0, flash: 0, flashMax: 0, stepD: 0, dmgBy: {}, drawEnd: 0, triggerHeld: false, action: null, actionT: 0, protect: 0, spotted: -9, throwing: 0, shotNoise: -9, lastHurt: -9, altHeld: false, prev: 'x', cried: false, bumped: false, jumpHeld: false });
    this.vel.set(0, 0, 0); this.cur = null; this.equip(this.inv[1] ? this.inv[1].id : this.inv[2] ? this.inv[2].id : 'knife', true);
  }
  get t() { return this.game.time; }
  get def() { return W[this.cur]; }
  item() { const s = W[this.cur].slot; return s <= 3 ? this.inv[s] : null; }
  get eyeH() { return THREE.MathUtils.lerp(1.64, 1.14, this.crouch); }
  eye(o = new THREE.Vector3()) { return o.set(this.pos.x, this.pos.y + this.eyeH, this.pos.z); }
  headPos(o = new THREE.Vector3()) { const f = .06 + this.crouch * .1; return o.set(this.pos.x - Math.sin(this.yaw) * f, this.pos.y + this.eyeH + .01, this.pos.z - Math.cos(this.yaw) * f); }
  chest(o = new THREE.Vector3()) { return o.set(this.pos.x, this.pos.y + this.eyeH * .76, this.pos.z); }
  has(id) { const d = W[id]; if (d.nade) return (this.inv.nades[id] || 0) > 0; if (id === 'c4') return this.inv.c4; return this.inv[d.slot] && this.inv[d.slot].id === id; }
  equip(id, silent) { if (!id || this.cur === id || !this.has(id)) return false; this.prev = this.cur; this.cur = id; this.reloadEnd = 0; this.scope = 0; this.shots = 0; this.throwing = 0; this.drawEnd = this.t + (silent ? .1 : W[id].cat === 'sniper' ? 1 : .6); if (!silent) { if (this.isLocal) Audio.play('draw', { gain: .4 }); } if (this.isLocal) this.game.view.setWeapon(id); return true; }
  slot(n) { if (n <= 3) { const w = this.inv[n]; return w && this.equip(w.id); } if (n === 5) return this.inv.c4 && this.equip('c4'); const l = NADES.filter(x => this.inv.nades[x] > 0); if (!l.length) return false; const i = l.indexOf(this.cur); return this.equip(l[(i + 1) % l.length]); }
  cycle(d) { const l = []; if (this.inv[1]) l.push(this.inv[1].id); if (this.inv[2]) l.push(this.inv[2].id); l.push('knife'); for (const n of NADES) if (this.inv.nades[n] > 0) l.push(n); if (this.inv.c4) l.push('c4'); const i = l.indexOf(this.cur); this.equip(l[(i + d + l.length) % l.length]); }
  best() { this.equip(this.inv[1] ? this.inv[1].id : this.inv[2] ? this.inv[2].id : 'knife'); }
  give(id) { const d = W[id]; if (d.nade) { const n = this.inv.nades; const tot = NADES.reduce((a, x) => a + (n[x] || 0), 0); if ((n[id] || 0) >= d.max || tot >= 4) return false; n[id] = (n[id] || 0) + 1; return true; } if (this.inv[d.slot]) this.game.dropItem(this, this.inv[d.slot]); this.inv[d.slot] = this.mk(id); if (this.cur && W[this.cur].slot === d.slot) this.cur = null; this.equip(id); return true; }
  // --- movement ---
  move(dt) {
    const c = this.cmd, g = this.game, v = this.vel, frozen = g.frozen || this.action; const world = g.map.world;
    const duck = c.duck && !this.dead; if (duck) this.crouch = Math.min(1, this.crouch + dt * 7); else if (this.crouch > 0) { const n = Math.max(0, this.crouch - dt * 6), h = STAND + (DUCK - STAND) * n; if (world.free(this.pos.x, this.pos.y + .01, this.pos.z, RAD, h - .02)) this.crouch = n; } this.h = STAND + (DUCK - STAND) * this.crouch;
    let f = frozen ? 0 : c.f, s = frozen ? 0 : c.s; const L = Math.hypot(f, s); if (L > 1) { f /= L; s /= L; }
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); let wx = -sy * f + cy * s, wz = -cy * f - sy * s; const wl = Math.hypot(wx, wz);
    this.slow = Math.max(0, this.slow - dt * 1.6); let max = RUN * W[this.cur].speed * (this.crouch > .5 ? .4 : c.walk ? .52 : 1) * (this.scope ? .5 : 1) * (1 - this.slow * .55);
    if (this.onGround) { const sp = Math.hypot(v.x, v.z); if (sp > 0) { const d = Math.max(sp, 2) * 5.4 * dt, k = Math.max(0, sp - d) / sp; v.x *= k; v.z *= k; } if (wl > .01) { const ws = max * wl; wx /= wl; wz /= wl; const add = ws - (v.x * wx + v.z * wz); if (add > 0) { const a = Math.min(add, 6 * max * dt + 5.4 * 2 * dt * .4); v.x += wx * a; v.z += wz * a; } } }
    else if (wl > .01) { wx /= wl; wz /= wl; const add = .8 - (v.x * wx + v.z * wz); if (add > 0) { const a = Math.min(add, 13 * max * dt); v.x += wx * a; v.z += wz * a; } }
    if (c.jump && !this.jumpHeld && this.onGround && !frozen) { v.y = JUMP; this.onGround = false; if (this.isLocal || !this.isBot) Audio.play('step1', { gain: .3 }); } this.jumpHeld = c.jump;
    if (!this.onGround) v.y -= GRAV * dt; else v.y = Math.min(v.y, 0);
    const was = this.onGround, st = world.move(this, RAD, this.h, dt); this.stepUp += st;
    if (this.onGround && !was && this.landV > 5) { Audio.play('land', { pos: this.isLocal ? null : this.pos, gain: Math.min(1, this.landV / 12) * .6, range: 26 }); if (this.isLocal) g.view.land(this.landV); if (this.landV > 13) this.hurt((this.landV - 13) * 9, null, 'fall'); this.noise(14); }
    this.stepUp = damp(this.stepUp, 0, 14, dt);
    const sp = Math.hypot(v.x, v.z); if (this.onGround && sp > 3.4 && this.crouch < .5) { this.stepD += sp * dt; if (this.stepD > 2.25) { this.stepD = 0; Audio.play('step' + (Math.random() * 4 | 0), { pos: this.isLocal ? null : this.pos, gain: this.isLocal ? .22 : .75, range: 26 }); this.noise(17); } }
  }
  noise(r) { this.game.heard(this, r); }
  // --- weapons ---
  spread() { const d = this.def, sp = Math.hypot(this.vel.x, this.vel.z); let s = d.sp || 0; if (d.scoped && this.scope) s = d.scoped; s *= this.crouch > .6 ? .75 : 1; s += (d.mv || 0) * clamp((sp - 1.6) / 4, 0, 1); if (!this.onGround) s += .09; return s + Math.min(.02, this.recoil * .0011); }
  recoilOffset() { const d = this.def, [p, y] = spray(this.recoil); return [p * (d.rec || 0), y * (d.hr || 0) * -1]; }
  tick(dt) { // weapon state machine; called after cmd + move
    const c = this.cmd, t = this.t, d = this.def, g = this.game; if (this.flash > 0) this.flash = Math.max(0, this.flash - dt);
    const since = t - this.lastShot, cyc = d.rpm ? 60 / d.rpm : .2; if (since > cyc * 1.35) this.recoil = Math.max(0, this.recoil - dt * (6 + this.recoil * 2.6));
    const it = this.item(); if (this.reloadEnd && t >= this.reloadEnd) { const n = Math.min(d.mag - it.ammo, it.res); it.ammo += n; it.res -= n; this.reloadEnd = 0; this.shots = 0; }
    if (this.reloadEnd && this.isLocal !== undefined) { const p = (t - this.reloadStart) / (this.reloadEnd - this.reloadStart); if (!this.rs1 && p > .22) { this.rs1 = 1; Audio.play('out', { pos: this.isLocal ? null : this.pos, gain: .5, range: 18 }); } if (!this.rs2 && p > .62) { this.rs2 = 1; Audio.play('in', { pos: this.isLocal ? null : this.pos, gain: .55, range: 18 }); } if (!this.rs3 && p > .85) { this.rs3 = 1; Audio.play('bolt', { pos: this.isLocal ? null : this.pos, gain: .5, range: 18 }); } }
    if (c.reload) this.reload();
    if (d.zoom && c.alt && !this.altHeld && !this.reloadEnd && t > this.drawEnd) { this.scope = (this.scope + 1) % 3; if (this.isLocal) Audio.play('zoom', { gain: .5 }); } if (d.bolt && this.scopeBack && t > this.next - .05) { this.scope = this.reloadEnd ? 0 : this.scopeBack; this.scopeBack = 0; }
    this.altHeld = c.alt;
    if (this.throwing && t >= this.throwing) { this.throwing = 0; g.throwNade(this, this.cur, this.throwLow); this.inv.nades[this.cur]--; const id = this.cur; if (!this.inv.nades[id]) { this.cur = null; this.best(); } else this.drawEnd = t + .6; this.next = t + .5; }
    if (g.frozen || this.action || t < this.drawEnd || t < this.next || this.throwing) { if (!c.fire) this.triggerHeld = false; return; }
    if (d.cat === 'knife') { if (c.fire || c.alt) this.melee(c.alt && !c.fire); }
    else if (d.nade) { if ((c.fire || c.alt) && !this.triggerHeld) { this.throwLow = c.alt && !c.fire; this.throwing = t + .38; Audio.play('pin', { pos: this.isLocal ? null : this.pos, gain: .5, range: 14 }); if (this.isLocal) g.view.throwAnim(); if (this.char) this.char.kick = 1; } }
    else if (d.cat !== 'bomb' && c.fire && !this.reloadEnd && (d.auto || !this.triggerHeld)) { if (it.ammo > 0) this.shoot(it, d); else { if (!this.triggerHeld) Audio.play('dry', { pos: this.isLocal ? null : this.pos, gain: .5, range: 12 }); this.reload(); this.next = t + .2; } }
    this.triggerHeld = c.fire || (d.nade && c.alt);
  }
  reload() { const it = this.item(), d = this.def; if (!it || !d.mag || this.reloadEnd || it.ammo >= d.mag || it.res <= 0 || this.t < this.drawEnd || this.action) return; this.reloadStart = this.t; this.reloadEnd = this.t + d.rl; this.scope = 0; this.scopeBack = 0; this.rs1 = this.rs2 = this.rs3 = 0; if (this.brain ? this.brain.target || this.t - this.brain.lastSeen < 2.5 : this.t - this.lastShot < 1.5) this.game.radio(this, 'reload', { p: .4, gap: 14 }); }
  shoot(it, d) {
    const t = this.t, g = this.game; it.ammo--; this.next = Math.max(t - .02, this.next) + 60 / d.rpm; if (this.next < t) this.next = t + 60 / d.rpm; const [rp, ry] = this.recoilOffset(), sp = this.spread();
    const o = this.eye(); const n = d.pellets || 1; const hits = new Map();
    for (let i = 0; i < n; i++) { const e = i || n > 1 ? sp * Math.sqrt(Math.random()) : Math.abs(gauss()) * sp * .6, a = rand(6.283); const dir = dirFrom(this.yaw + ry + Math.cos(a) * e, clamp(this.pitch + rp + Math.sin(a) * e, -1.55, 1.55), new THREE.Vector3()); g.bullet(this, o, dir, d, hits, i); }
    for (const [v, h] of hits) v.hurt(h.dmg, this, this.cur, h.head, h.wall);
    this.recoil = Math.min(this.recoil + 1, 60); this.shots++; this.lastShot = t; this.punchP += d.rec * .9; this.punchY += rand(-1, 1) * d.hr * .6; this.shotNoise = t;
    if (d.bolt && this.scope) { this.scopeBack = this.scope; this.scope = 0; }
    Audio.play(d.snd, { pos: this.isLocal ? null : this.pos, gain: (this.isLocal ? .62 : 1) * (d.snd === 'silenced' ? .55 : 1), range: d.snd === 'silenced' ? 34 : 130 }); this.noise(d.snd === 'silenced' ? 16 : 55); if (d.bolt) setTimeout(() => this.alive && Audio.play('bolt', { pos: this.isLocal ? null : this.pos, gain: .4, range: 14 }), 420);
    g.muzzle(this); if (this.isLocal) g.view.fire(d); if (this.char) this.char.kick = 1; this.protect = 0;
  }
  melee(heavy) {
    const g = this.game, t = this.t; this.next = t + (heavy ? 1 : .46); this.triggerHeld = true; Audio.play('knife', { pos: this.isLocal ? null : this.pos, gain: .5, range: 14 }); if (this.isLocal) g.view.swing(heavy); if (this.char) this.char.kick = 1; const o = this.eye(), dir = dirFrom(this.yaw, this.pitch, new THREE.Vector3());
    let best = null, bd = heavy ? 1.6 : 1.9; for (const a of g.actors) { if (!a.alive || a === this || a.team === this.team) continue; const c = a.chest(), dx = c.x - o.x, dy = c.y - o.y, dz = c.z - o.z, D = Math.hypot(dx, dy, dz); if (D < bd && (dx * dir.x + dy * dir.y + dz * dir.z) / D > .72 && g.map.world.los(o, c)) { best = a; bd = D; } }
    if (best) { const back = Math.abs(wrapAngle(best.yaw - this.yaw)) < .9; best.hurt(heavy ? (back ? 180 : 65) : (back ? 90 : 40), this, 'knife', false); Audio.play('stab', { pos: best.pos, gain: .9 }); g.fx.blood(best.chest(), dir); return; }
    const r = g.map.world.ray(o.x, o.y, o.z, dir.x, dir.y, dir.z, 1.5); if (r) { const p = o.clone().addScaledVector(dir, r.t); g.fx.impact(p, new THREE.Vector3(r.nx, r.ny, r.nz), r.box.mat); Audio.play('imp0', { pos: p, gain: .6 }); }
  }
  hurt(dmg, by, wid, head = false, wall = false) {
    const g = this.game; if (!this.alive || g.phase === 'over' || (by && by !== this && by.team === this.team) || this.t < this.protect) return; const w = W[wid]; let d = dmg;
    if (w && this.armor > 0 && (!head || this.helmet)) { const r = w.ap || .6, q = dmg * r; const ab = (dmg - q) * .5; if (ab > this.armor) { d = dmg - this.armor * 2; this.armor = 0; } else { d = q; this.armor = Math.max(0, this.armor - ab); } }
    d = Math.max(1, Math.round(d)); const real = Math.min(this.hp, d); this.hp -= d; this.lastHurt = this.t; this.slow = Math.min(1, this.slow + (wid === 'fall' ? .3 : .45)); if (this.char) this.char.flinch = 1; this.punchP += this.armor > 0 ? .006 : .02;
    if (by && by !== this) { this.dmgBy[by.id] = (this.dmgBy[by.id] || 0) + real; if (this.brain) this.brain.onHurt(by); if (by.isLocal) g.hud.hitmark(head, this.hp <= 0); } if (this.isLocal) g.hud.damage(d, by);
    Audio.play(head ? 'head' : 'flesh', { pos: this.isLocal ? null : this.pos, gain: .8, range: 40 }); if (this.hp <= 0) { this.hp = 0; this.kill(by, wid, head, wall); } else if (this.hp < 40 && by && !this.cried) { this.cried = true; g.radio(this, 'hit', { p: .5, gap: 14 }); }
  }
  kill(by, wid, head, wall) { this.alive = false; this.deaths++; this.scope = 0; this.action = null; this.reloadEnd = 0; const a = by && by !== this ? Math.atan2(-(this.pos.x - by.pos.x), -(this.pos.z - by.pos.z)) : this.yaw + Math.PI; if (this.char) this.char.die(a); this.game.onKill(this, by, wid, head, wall); }
}
