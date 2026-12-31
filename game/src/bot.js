// Bot brain: perception, aiming, combat movement, objectives, buying.
import * as THREE from 'three';
import { W, canTeam } from './weapons.js';
import { clamp, dist2, gauss, pick, rand, wrapAngle, yawTo, damp } from './util.js';

// react s, err aim error (rad), turn rad/s, head chance, burst discipline
export const DIFF = { easy: { react: .62, err: .062, turn: 3.6, head: .1, fov: 1.0, gren: .15 }, normal: { react: .4, err: .036, turn: 5.5, head: .22, fov: 1.15, gren: .35 }, hard: { react: .25, err: .02, turn: 8, head: .4, fov: 1.25, gren: .5 }, expert: { react: .15, err: .011, turn: 12, head: .6, fov: 1.4, gren: .6 } };
const a3 = new THREE.Vector3(), b3 = new THREE.Vector3(), c3 = new THREE.Vector3();
export class Bot {
  constructor(actor, diff) { this.route = 0; this.a = actor; const D = this.base = DIFF[diff]; this.def = { ...D, err: D.err * .8, react: D.react * .85 };
    this.skill = rand(.85, 1.2); this.reset(); }
  reset() { Object.assign(this, { target: null, seenAt: 0, firstSeen: 0, lastPos: null, lastSeen: -9, path: null, pi: 0, goal: null, think: rand(.1), errX: 0, errY: 0, errT: 0, strafe: 0, strafeT: 0, burst: 0, pauseT: 0, stuck: 0, stuckT: 0, side: 1, look: null, lookT: 0, role: null, step: 0, wait: 0, repath: 0, dodge: 0, heardPos: null, heardT: -9, aimHead: false, nadeT: rand(4, 14), duckT: 0, giveUp: 0 }); }
  get d() { return this.a.team === 'CT' ? this.def : this.base; } // defenders get a small edge to even out the map
  get g() { return this.a.game; }
  onHurt(by) { if (!this.target) { this.heardPos = by.pos.clone(); this.heardT = this.g.time; this.look = by.pos.clone(); this.lookT = this.g.time + 1.4; } }
  hear(src) { if (this.target) return; const t = this.g.time; if (t - this.heardT < .4) return; this.heardT = t; this.heardPos = src.pos.clone(); if (dist2(src.pos, this.a.pos) < 26) { this.look = new THREE.Vector3(src.pos.x + rand(-1.5, 1.5), src.pos.y + 1.4, src.pos.z + rand(-1.5, 1.5)); this.lookT = t + rand(.8, 1.8); } }
  canSee(o) { // LOS to head or chest and not through smoke
    const eye = this.a.eye(a3), h = o.headPos(b3), w = this.g.map.world; if (this.g.fx.smoked(eye, h)) return false; if (w.los(eye, h)) return 2; return w.los(eye, o.chest(c3)) ? 1 : false;
  }
  perceive() {
    const a = this.a, g = this.g, t = g.time; if (a.flash > .7) { this.target = null; return; }
    let best = null, bs = 1e9; for (const o of g.actors) { if (!o.alive || o.team === a.team) continue; const d = dist2(a.pos, o.pos); if (d > 85) continue; const off = Math.abs(wrapAngle(yawTo(a.pos, o.pos) - a.yaw)); if (off > this.d.fov * (o === this.target ? 1.5 : 1) && d > 2.2) continue; const v = this.canSee(o); if (!v) continue; o.spotted = t; const s = d * (1 + off * .6) * (o === this.target ? .55 : 1); if (s < bs) { bs = s; best = o; this.vis = v; } }
    if (best) { if (best !== this.target) { this.firstSeen = t; const d = dist2(a.pos, best.pos); const set = this.hold && Math.hypot(a.vel.x, a.vel.z) < 1 ? .38 : 1; this.steady = set; this.reactAt = t + this.d.react * set * rand(.75, 1.35) * this.skill * (1 + d / 90) + (t - this.lastSeen < 1.5 ? -.12 : 0); this.aimHead = Math.random() < this.d.head; this.errX = gauss() * this.d.err * 2.4; this.errY = gauss() * this.d.err * 1.5; g.callout(a, best); } this.target = best; this.lastPos = best.pos.clone(); this.lastSeen = t; }
    else if (this.target) { if (t - this.lastSeen > .35 || !this.target.alive) { if (!this.target.alive) this.lastPos = null; this.target = null; } }
  }
  goTo(x, z, noise = 0) { const g = this.goal; if (g && Math.hypot(g.x - x, g.z - z) < .7 && this.path) return; this.goal = { x, z }; this.path = this.g.map.nav.path(this.a.pos.x, this.a.pos.z, x, z, noise); this.pi = 1; if (!this.path) this.goal = null; }
  stop() { this.path = null; this.goal = null; }
  arrived(r = 1.2) { return !this.path || this.pi >= this.path.length || (this.goal && Math.hypot(this.goal.x - this.a.pos.x, this.goal.z - this.a.pos.z) < r); }
  steer(dt, c) { // follow path; returns world direction
    const a = this.a, p = this.path; if (!p || this.pi >= p.length) return null; let w = p[this.pi]; while (this.pi < p.length - 1 && Math.hypot(w.x - a.pos.x, w.z - a.pos.z) < .55) w = p[++this.pi]; const dx = w.x - a.pos.x, dz = w.z - a.pos.z, d = Math.hypot(dx, dz); if (d < .3) { this.pi++; return null; }
    const sp = Math.hypot(a.vel.x, a.vel.z); this.stuck = sp < 1 && !this.g.frozen ? this.stuck + dt : Math.max(0, this.stuck - dt * 2);
    if (this.stuck > .45) { this.stuckT += dt; c.jump = this.stuckT % .8 < .1; if (this.stuckT > .5) { const s = this.side; this.dodge = this.g.time + .35; this.dx = -dz / d * s; this.dz = dx / d * s; this.side = -s; this.stuck = 0; this.stuckT = 0; const G = this.goal; this.goal = null; this.goTo(G.x, G.z, 2); return null; } }
    if (this.g.time < this.dodge) return { x: this.dx * .8 + dx / d * .3, z: this.dz * .8 + dz / d * .3 }; return { x: dx / d, z: dz / d };
  }
  update(dt) {
    const a = this.a, c = a.cmd, g = this.g, t = g.time; c.f = c.s = 0; c.jump = c.duck = c.walk = c.fire = c.alt = c.use = c.reload = false; if (g.frozen) { this.idleLook(dt); return; }
    this.think -= dt; if (this.think <= 0) { this.think = rand(.08, .13); this.perceive(); if (!this.target) this.plan(); }
    let mv = null; const blind = a.flash > .7;
    if (this.target && !blind) mv = this.fight(dt, c);
    else { this.burst = 0; if (blind) { c.duck = a.flash > 1.4; mv = this.dodgeDir(dt); if (t - this.lastSeen < 1 && Math.random() < .3) c.fire = true; } else { mv = this.steer(dt, c); this.lookAhead(dt, mv); if (this.useHeld) { c.use = true; c.duck = true; mv = null; } if (this.quiet) c.walk = true; }
      const it = a.item(); if (!this.useHeld && it && a.def.mag && t - this.lastSeen > 1.6 && it.ammo < a.def.mag * .6) c.reload = true; if (a.scope && t - this.lastSeen > 1.5) c.alt = !a.altHeld;
      if (!a.throwing && !a.action && t - this.lastSeen > 1 && a.def.cat !== 'grenade') a.best(); if (a.def.cat === 'grenade' && !a.throwing && t > this.nadeEnd) a.best(); }
    this.nade(c, t);
    if (mv) { for (const o of g.actors) { if (o === a || !o.alive) continue; const dx = a.pos.x - o.pos.x, dz = a.pos.z - o.pos.z, d = Math.hypot(dx, dz); if (d < 1.1 && d > .01) { mv.x += dx / d * (1.1 - d) * 1.1 + -dz / d * .25; mv.z += dz / d * (1.1 - d) * 1.1 + dx / d * .25; } } const l = Math.hypot(mv.x, mv.z); if (l > 1) { mv.x /= l; mv.z /= l; } const sy = Math.sin(a.yaw), cy = Math.cos(a.yaw); c.f = -(mv.x * sy + mv.z * cy); c.s = mv.x * cy - mv.z * sy; }
  }
  turn(yaw, pitch, dt, k = 1) { const a = this.a, r = this.d.turn * k, dy = wrapAngle(yaw - a.yaw), m = clamp(dy * 11, -r * 1.6, r * 1.6) * dt; a.yaw = wrapAngle(a.yaw + (Math.abs(m) > Math.abs(dy) ? dy : m)); const dp = pitch - a.pitch, q = clamp(dp * 11, -r, r) * dt; a.pitch = clamp(a.pitch + (Math.abs(q) > Math.abs(dp) ? dp : q), -1.4, 1.4); return Math.abs(dy); }
  dodgeDir(dt) { const t = this.g.time; if (t > this.strafeT) { this.strafeT = t + rand(.35, 1); this.strafe = pick([-1, 1, 1, -1, 0]); } const a = this.a; return { x: Math.cos(a.yaw) * this.strafe, z: -Math.sin(a.yaw) * this.strafe }; }
  fight(dt, c) {
    const a = this.a, o = this.target, g = this.g, t = g.time, d = this.d, it = a.item(), w = a.def, dist = Math.hypot(o.pos.x - a.pos.x, o.pos.z - a.pos.z); if (a.action) { c.use = false; }
    if (w.cat === 'grenade' && !a.throwing) a.best(); if (w.cat === 'bomb') a.best(); if (it && w.mag && it.ammo === 0) { if (a.inv[1] && a.cur === a.inv[1].id && a.inv[2] && a.inv[2].ammo > 0 && dist < 22) a.equip(a.inv[2].id); else c.reload = true; }
    if (this.errT < t) { this.errT = t + rand(.18, .4); const k = d.err * this.skill * (this.steady < 1 ? .58 : 1) * (1 + Math.min(1.2, Math.hypot(o.vel.x, o.vel.z) * .14)) * (dist < 8 ? 1.6 : 1); this.errTx = gauss() * k; this.errTy = gauss() * k * .7; } this.errX = damp(this.errX, this.errTx || 0, 5, dt); this.errY = damp(this.errY, this.errTy || 0, 5, dt);
    const p = (this.aimHead || this.vis === 2 && w.cat !== 'sniper' && dist < 6) && this.vis === 2 ? o.headPos(b3) : this.vis === 2 && a.def.cat !== 'sniper' ? o.chest(b3).setY(o.pos.y + o.eyeH * .82) : o.chest(b3); const e = a.eye(a3), dx = p.x + o.vel.x * .04 - e.x, dy = p.y - e.y, dz = p.z + o.vel.z * .04 - e.z; const [rp, ry] = a.recoilOffset(), comp = clamp(.95 - d.err * 9, .35, .9);
    const yaw = Math.atan2(-dx, -dz) + this.errX - ry * comp, pitch = Math.atan2(dy, Math.hypot(dx, dz)) + this.errY - rp * comp; const off = this.turn(yaw, pitch, dt, 1.25);
    const ready = t > this.reactAt; if (w.zoom && !a.scope && !a.scopeBack && dist > 9 && t > a.next && ready) { c.alt = !a.altHeld; return null; }
    const tol = clamp(.5 / dist, .012, .25) + (w.pellets ? .05 : 0); if (ready && off < tol + .03 && t > this.pauseT && !(w.zoom && dist > 9 && !a.scope)) { c.fire = !(!w.auto && a.triggerHeld); if (w.auto) { if (!this.burst) this.burst = dist < 9 ? 40 : dist < 20 ? 5 + Math.random() * 6 : 2 + Math.random() * 3; if (a.shots && a.lastShot !== this.ls) { this.ls = a.lastShot; if (--this.burst <= 0) { this.burst = 0; this.pauseT = t + rand(.22, .5) * (dist > 20 ? 1.4 : 1); } } } else if (c.fire) this.pauseT = t + 60 / w.rpm + rand(.02, .16) * (dist / 14); }
    if (w.cat === 'knife') { c.fire = dist < 1.8; this.goTo(o.pos.x, o.pos.z); return this.steer(dt, c); }
    // movement: hold still to shoot at range, strafe in between; advance with short-range weapons
    const shooting = c.fire || t - a.lastShot < .16; if (dist > 13 && shooting && w.cat !== 'smg') { c.duck = this.d.err < .04 && t < this.duckT; if (t > this.duckT + 2) this.duckT = Math.random() < .25 ? t + 1 : t - 1; return null; }
    const m = this.dodgeDir(dt), rush = w.cat === 'smg' || w.pellets ? 9 : 5; if (dist > rush + 5 && this.a.team === 'T' && !shooting) { m.x += dx / dist * .5; m.z += dz / dist * .5; } if (dist > rush && (w.pellets || w.cat === 'smg')) { m.x += dx / dist * .7; m.z += dz / dist * .7; } if (a.reloadEnd || a.hp < 25) { m.x -= dx / dist * .7; m.z -= dz / dist * .7; } return m;
  }
  idleLook(dt) { const a = this.a; this.turn(a.yaw + Math.sin(this.g.time * .7 + a.id) * .01, 0, dt, .3); }
  lookAhead(dt, mv) {
    const a = this.a, t = this.g.time; let p = null; if (this.look && t < this.lookT) p = this.look; else if (this.lastPos && t - this.lastSeen < 3) p = { x: this.lastPos.x, y: this.lastPos.y + 1.4, z: this.lastPos.z }; else if (this.useHeld) p = null; else if (this.hold && this.arrived(1)) { p = { x: this.hold[2] + Math.sin(t * .5 + a.id) * 2.5, y: null, z: this.hold[3] + Math.cos(t * .4 + a.id) * 2.5 }; }
    if (!p && this.path && this.pi < this.path.length) { let i = this.pi; while (i < this.path.length - 1 && Math.hypot(this.path[i].x - a.pos.x, this.path[i].z - a.pos.z) < 4.5) i++; p = { x: this.path[i].x, y: null, z: this.path[i].z }; }
    if (!p) return; const dx = p.x - a.pos.x, dz = p.z - a.pos.z, d = Math.hypot(dx, dz); if (d < .4) return; const pit = p.y == null ? Math.sin(t * .9 + a.id) * .02 : Math.atan2(p.y - a.pos.y - a.eyeH, d); this.turn(Math.atan2(-dx, -dz) + Math.sin(t * 1.3 + a.id * 2) * .05, pit, dt, .8);
  }
  nade(c, t) { // throw utility at the last known enemy position
    const a = this.a, n = a.inv.nades; if (a.def.cat === 'grenade') { if (this.lastPos && !a.throwing && t > a.drawEnd) { const dx = this.lastPos.x - a.pos.x, dz = this.lastPos.z - a.pos.z, D = Math.hypot(dx, dz); a.yaw = Math.atan2(-dx, -dz); a.pitch = clamp(.12 + D * .011, .1, .5); c.fire = !a.triggerHeld; c.f = c.s = 0; } return; }
    if (this.target || t < this.nadeT || !this.lastPos || t - this.lastSeen > 4 || t - this.lastSeen < .7) return; this.nadeT = t + rand(9, 20); if (Math.random() > this.d.gren) return; const D = dist2(a.pos, this.lastPos); if (D < 9 || D > 26) return; const id = n.he ? 'he' : n.flash ? 'flash' : null; if (!id) return; if (this.g.actors.some(o => o !== a && o.alive && o.team === a.team && dist2(o.pos, this.lastPos) < 6)) return; if (a.equip(id)) this.nadeEnd = t + 2.4;
  }
  // ---- objectives ----
  plan() {
    const g = this.g, a = this.a, m = g.map, t = g.time; this.quiet = false; this.useHeld = false;
    if (g.mode === 'tdm') { if (this.heardPos && t - this.heardT < 5 && dist2(this.heardPos, a.pos) > 4) return this.goTo(this.heardPos.x, this.heardPos.z, 3); if (this.lastPos && t - this.lastSeen < 6 && dist2(this.lastPos, a.pos) > 3) return this.goTo(this.lastPos.x, this.lastPos.z); if (this.arrived(2) || t > this.giveUp) { const p = pick(m.roam || this.roamPts()); this.goTo(p[0] + rand(-2, 2), p[1] + rand(-2, 2), 6); this.giveUp = t + 22; } return; }
    const B = g.bomb; this.hold = null;
    if (a.team === 'T') {
      if (B.state === 'dropped') { let near = null, nd = 1e9; for (const o of g.actors) if (o.alive && o.team === 'T' && o.isBot) { const d = dist2(o.pos, B.pos); if (d < nd) { nd = d; near = o; } } if (near === a) return this.goTo(B.pos.x, B.pos.z); }
      if (B.state === 'planted') { const h = this.post || (this.post = pick(m.hold[B.site].slice(0, 6))); if (B.defuser && dist2(a.pos, B.pos) < 40) return this.goTo(B.pos.x, B.pos.z); this.hold = [h[0], h[1], B.pos.x, B.pos.z]; this.goTo(h[0], h[1]); return; }
      const s = m.sites[g.tPlan.site], R = m.routes[g.tPlan.site][this.route % 3];
      if (a.inv.c4 && (this.step >= R.length - 1 || Math.hypot(a.pos.x - s.c[0], a.pos.z - s.c[1]) < 14 || t > g.liveEnd - 45)) { const p = this.plantAt || (this.plantAt = [s.c[0] + rand(-3, 3), s.c[1] + rand(-2.5, 2.5)]); this.goTo(p[0], p[1]); const inside = g.inSite(a); if (inside && (this.arrived(1.4) || (this.path && this.pi >= this.path.length) || !this.path)) { this.useHeld = true; } return; }
      if (this.step < R.length) { const p = R[this.step], last = this.step === R.length - 1; if (dist2({ x: p[0], z: p[1] }, a.pos) < 3.4) { this.step++; return; } if (t < g.tPlan.go && t < g.liveEnd - 80 && this.step >= 1) { this.hold = [a.pos.x, a.pos.z, p[0], p[1]]; this.quiet = true; if (this.arrived()) return; } this.goTo(p[0] + (last ? 0 : rand(-.8, .8)), p[1] + (last ? 0 : rand(-.8, .8))); return; }
      if (this.heardPos && t - this.heardT < 4) return this.goTo(this.heardPos.x, this.heardPos.z, 2); const h = this.post || (this.post = pick(m.hold[g.tPlan.site])); this.hold = h; this.goTo(h[0], h[1]);
    } else {
      if (B.state === 'planted') { const d = dist2(a.pos, B.pos), left = B.explodeAt - t, need = a.kit ? 5 : 10; const cts = g.actors.filter(o => o.alive && o.team === 'CT' && o.isBot).sort((x, y) => (dist2(x.pos, B.pos) - (x.kit ? 6 : 0)) - (dist2(y.pos, B.pos) - (y.kit ? 6 : 0)));
        if (left < need - .3 && B.defuser !== a) { const p = B.site === 'A' ? m.spawns.CT[4] : m.spawns.CT[7]; return this.goTo(p[0], p[1]); } // too late: save
        if (d < 1.5 && (cts[0] === a || B.defuser === a) && t - this.lastSeen > .8) { this.useHeld = true; this.stop(); return; } if (cts[0] === a || d > 9) return this.goTo(B.pos.x, B.pos.z, 2); if (this.arrived(1)) { const E = pick(m.hold[B.site]); this.goTo(B.pos.x + rand(-6, 6), B.pos.z + rand(-6, 6)); this.hold = [a.pos.x, a.pos.z, E[2], E[3]]; } return; }
      const al = g.alert; if (al && t - al.t < 14 && this.role !== al.site && this.rotates) { const h = this.rot || (this.rot = pick(m.hold[al.site])); this.hold = h; return this.goTo(h[0], h[1], 3); }
      const h = this.post || (this.post = pick(m.hold[this.role] || m.hold.A)); this.hold = h; if (t > this.wait && this.arrived(1)) { this.wait = t + rand(14, 32); if (this.wait0) { this.post = pick(m.hold[this.role]); } this.wait0 = 1; } this.goTo(h[0], h[1], 2); }
  }
  roamPts() { const m = this.g.map; return this._rp || (this._rp = [...Object.values(m.hold).flat().map(h => [h[0], h[1]]), ...Object.values(m.routes).flat(2)]); }
  buy() {
    const a = this.a, g = this.g, team = a.team; let $ = () => a.money; const try_ = id => g.buy(a, id, true); if (g.mode === 'tdm') { if (!a.inv[1]) try_(pick(team === 'T' ? ['ak47', 'ak47', 'galil', 'mp5', 'awp', 'xm', 'p90'] : ['m4a1', 'm4a1', 'famas', 'mp5', 'awp', 'xm', 'p90'])); try_('vesthelm'); if (Math.random() < .5) try_('he'); return; }
    const first = g.roundInHalf === 0; if (first) { if (Math.random() < .6) try_('vest'); else try_(pick(['he', 'flash', 'smoke'])); return; }
    const rifle = team === 'T' ? 'ak47' : 'm4a1', cheap = team === 'T' ? 'galil' : 'famas'; if (!a.inv[1]) { if ($() >= 5900 && Math.random() < .3) try_('awp'); else if ($() >= W[rifle].price + 650) try_(rifle); else if ($() >= W[cheap].price + 650) try_(Math.random() < .75 ? cheap : 'scout'); else if ($() >= 2100 && (g.loss[team] >= 2 || Math.random() < .45)) try_(pick(['mp5', 'mp5', 'xm'])); else if ($() < 2100 && $() > 1500 && Math.random() < .3) try_('deagle'); }
    if (a.inv[1] || $() > 4000) { if ($() >= 1000) try_('vesthelm'); else try_('vest'); if (team === 'CT' && $() >= 400 && Math.random() < .7) try_('kit'); if ($() >= 300 && Math.random() < .7) try_('he'); if ($() >= 200 && Math.random() < .6) try_('flash'); if ($() >= 300 && Math.random() < .3) try_('smoke'); }
  }
}
