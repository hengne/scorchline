// Third-person soldier: rigid parts posed procedurally with two-bone IK for arms and legs.
import * as THREE from 'three';
import { Kit, gunModel, gunGeo, W } from './weapons.js';
import { damp, clamp, lerp } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), DOWN = V(0, -1, 0);
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, metalness: .02 });
const PAL = {
  T: [{ cloth: 0x8a7350, pants: 0x4d4a3c, vest: 0x5b4a30, head: 0x2a2a28, skin: 0xb98560, boot: 0x3a2b1f, glove: 0x2b2622, band: 0xa33b22 }, { cloth: 0x6d5a45, pants: 0x5c5340, vest: 0x3d3a2e, head: 0x7a2c20, skin: 0x9c6b48, boot: 0x33281e, glove: 0x3a3028, band: 0xc08a35 }, { cloth: 0x7c6a4c, pants: 0x3f4438, vest: 0x4a3c28, head: 0xc2ad84, skin: 0xc08e68, boot: 0x3a2b1f, glove: 0x2b2622, band: 0x8a2f1c }],
  CT: [{ cloth: 0x34506e, pants: 0x2b3a4d, vest: 0x1d2733, head: 0x24303d, skin: 0xc79a78, boot: 0x17191c, glove: 0x1c1f23, band: 0x6fa8d8 }, { cloth: 0x3e5a72, pants: 0x303c49, vest: 0x232d36, head: 0x2b3946, skin: 0xa97553, boot: 0x17191c, glove: 0x1c1f23, band: 0x6fa8d8 }],
};
const geos = {};
function parts(team, v) {
  const key = team + v; if (geos[key]) return geos[key]; const p = PAL[team][v], ct = team === 'CT';
  const t = new Kit(); // torso, origin at hips, y up, facing -Z
  t.ball(p.pants, 0, .02, 0, .165, 1, .72, .74, 12).capsule(p.cloth, 0, .24, 0, .145, .2).ball(p.cloth, 0, .43, .0, .17, 1.16, .62, .74, 12);
  t.slab(p.vest, 0, .3, -.012, .335, .36, .27, .28).slab(p.vest, 0, .49, .0, .24, .05, .22, .4);
  for (const x of [-.1, 0, .1]) t.box(ct ? 0x151c24 : 0x3a2f1e, x, .2, -.165, .078, .12, .05).box(ct ? 0x0f141a : 0x2c2416, x, .245, -.17, .08, .035, .052);
  t.box(ct ? 0x151c24 : 0x3a2f1e, .09, .39, -.155, .07, .09, .035).box(0x16181a, -.09, .42, -.15, .045, .12, .035).cyl(0x16181a, -.105, .52, -.15, .004, .12, .003, 5);
  t.slab(ct ? 0x18212b : 0x5a4a34, 0, .32, .175, .25, .3, .1, .3).box(0x201d18, 0, .055, 0, .345, .045, .27).box(p.band, ct ? 0 : -.0, ct ? .41 : .062, ct ? .23 : -.137, ct ? .16 : .05, ct ? .045 : .03, .008);
  t.cyl(p.skin, 0, .53, 0, .056, .1);
  const h = new Kit(); // head, origin at neck
  if (ct) { h.ball(p.skin, 0, .12, -.012, .1, .88, 1.12, 1, 14).ball(p.head, 0, .155, .008, .128, .98, .92, 1.08, 14).box(p.head, 0, .165, -.118, .17, .03, .05, .25).box(0x11161b, 0, .13, -.098, .17, .052, .035).box(0x3d6d94, 0, .13, -.117, .15, .036, .006).ball(p.vest, 0, .055, -.045, .075, .95, .72, .85).box(0x11161b, .118, .11, .0, .03, .08, .06).box(0x11161b, -.118, .11, .0, .03, .08, .06); }
  else if (v === 1) { h.ball(p.head, 0, .125, .0, .113, .9, 1.16, 1.02, 14).box(p.skin, 0, .14, -.1, .12, .034, .03).box(0x111111, .032, .141, -.1165, .022, .012, .002).box(0x111111, -.032, .141, -.1165, .022, .012, .002).cyl(p.head, 0, .02, 0, .08, .08, .07); }
  else { h.ball(p.skin, 0, .12, -.008, .102, .88, 1.14, 1, 14).ball(p.head, 0, .165, .008, .115, .97, .78, 1.03, 14).box(p.band, 0, .165, -.0, .205, .026, .228).box(0x1b1512, 0, .052, -.07, .105, .055, .06).box(0x15110f, .036, .134, -.1, .032, .02, .012).box(0x15110f, -.036, .134, -.1, .032, .02, .012).box(p.skin, 0, .108, -.112, .022, .034, .02); }
  const ua = new Kit().capsule(p.cloth, 0, -.14, 0, .052, .2).ball(p.vest, 0, -.02, 0, .068, 1, .9, 1), fa = new Kit().capsule(p.cloth, 0, -.09, 0, .042, .13).capsule(p.glove, 0, -.235, 0, .038, .045).box(0x1a1a1a, 0, -.02, .03, .07, .08, .03);
  const th = new Kit().capsule(p.pants, 0, -.2, 0, .078, .28), sh = new Kit().capsule(p.pants, 0, -.17, 0, .058, .24).slab(0x22211e, 0, .0, -.05, .1, .12, .04, .3).cyl(p.boot, 0, -.34, 0, .06, .16, .056).slab(p.boot, 0, -.4, -.045, .095, .075, .25, .3);
  th.box(ct ? 0x151c24 : 0x3a2f1e, .07, -.2, 0, .04, .13, .1);
  return geos[key] = { torso: t.build(), head: h.build(), ua: ua.build(), fa: fa.build(), th: th.build(), sh: sh.build() };
}
const _d = V(), _m = V(), _p = V(), _q = new THREE.Quaternion();
function ik(a, b, root, target, l1, l2, pole) { // orient limb meshes (hang along -Y) from root to target
  _d.subVectors(target, root); let d = _d.length(); const mx = (l1 + l2) * .999; if (d > mx) { d = mx; } _d.normalize();
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), h = l1 * Math.sqrt(Math.max(0, 1 - c * c));
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize(); _m.copy(root).addScaledVector(_d, l1 * c).addScaledVector(_p, h);
  a.position.copy(root); a.quaternion.setFromUnitVectors(DOWN, _p.subVectors(_m, root).normalize());
  b.position.copy(_m); _d.multiplyScalar(d).add(root); b.quaternion.setFromUnitVectors(DOWN, _p.subVectors(_d, _m).normalize());
}

export class Soldier {
  constructor(team, variant = 0) {
    const g = parts(team, variant % PAL[team].length); this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    const mk = k => { const m = new THREE.Mesh(g[k], mat); m.castShadow = m.receiveShadow = true; return m; };
    this.hips = new THREE.Group(); this.torso = new THREE.Group(); this.torso.add(mk('torso')); this.head = mk('head'); this.head.position.y = .53; this.torso.add(this.head); this.hips.add(this.torso); this.body.add(this.hips);
    this.arms = [0, 1].map(() => [mk('ua'), mk('fa')]); this.legs = [0, 1].map(() => [mk('th'), mk('sh')]);
    for (const a of this.arms) this.torso.add(...a); for (const l of this.legs) this.body.add(...l);
    this.gunHold = new THREE.Group(); this.torso.add(this.gunHold); this.phase = Math.random() * 6; this.yaw = 0; this.legYaw = 0; this.kick = 0; this.dead = 0; this.lean = 0; this.weapon = null; this.crouch = 0; this.flinch = 0;
    this.c4 = gunModel('c4'); this.c4.scale.setScalar(1); this.c4.rotation.x = Math.PI / 2; this.c4.position.set(0, .3, .25); this.c4.visible = false; this.torso.add(this.c4);
  }
  setWeapon(id) { if (this.weapon === id) return; this.weapon = id; if (this.gun) this.gunHold.remove(this.gun); this.gun = gunModel(id); this.gunHold.add(this.gun); this.info = gunGeo(id); }
  muzzle(out) { const m = this.info.muzzle; return this.gun.localToWorld(out.set(0, m[0], m[1])); }
  die(dirYaw) { this.dead = .001; this.fallYaw = dirYaw; this.fallSide = Math.random() < .5 ? 1 : -1; this.gun && (this.gun.visible = false); }
  revive() { this.dead = 0; this.body.rotation.set(0, 0, 0); this.body.position.set(0, 0, 0); this.gun && (this.gun.visible = true); }
  // s: {pos, vel, yaw, pitch, crouch, onGround, reloading(0..1|-1), busy}
  update(s, dt) {
    const r = this.root; r.position.copy(s.pos); this.kick = damp(this.kick, 0, 14, dt); this.flinch = damp(this.flinch, 0, 8, dt);
    this.crouch = damp(this.crouch, s.crouch, 14, dt); const cr = this.crouch;
    if (this.dead) { // topple over with collapsing legs
      this.dead = Math.min(1, this.dead + dt * 2.1); const t = this.dead * this.dead * (3 - 2 * this.dead), a = this.fallYaw - this.yaw;
      this.body.rotation.set(-t * 1.5 * Math.cos(a), 0, t * 1.5 * Math.sin(a)); this.body.position.y = .13 * t; this.hips.position.y = lerp(.92, .8, t); this.torso.rotation.set(t * .25, t * .3 * this.fallSide, 0); this.head.rotation.set(-t * .3, t * .5 * this.fallSide, 0);
      for (let i = 0; i < 2; i++) { const sd = i ? 1 : -1; ik(...this.legs[i], V(sd * .09, this.hips.position.y - .02, 0), V(sd * (.12 + t * .1), .1 + t * (i ? .28 : .05), -t * .1), .43, .44, V(sd * .2, 0, -1)); ik(...this.arms[i], V(sd * .2, .44, 0), V(sd * (.25 + t * .32), .44 - .35 * (1 - t) + (i ? .1 : -.05) * t, -.35 * (1 - t) - .05), .29, .28, V(sd, -.4, .3)); }
      return;
    }
    // facing: legs lag behind the torso and follow movement
    this.yaw = s.yaw; r.rotation.y = s.yaw; const sp = Math.hypot(s.vel.x, s.vel.z), cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), fwd = -(s.vel.x * sy + s.vel.z * cy), side = s.vel.x * cy - s.vel.z * sy;
    const amp = clamp(sp / 4.5, 0, 1), rate = 1.9 + sp * 1.45; if (sp > .3) this.phase += dt * rate; const air = s.onGround ? 0 : 1; this.air = damp(this.air || 0, air, 12, dt);
    const hipY = lerp(.92, .54, cr) - Math.abs(Math.sin(this.phase * 2)) * .03 * amp; this.hips.position.set(0, hipY, lerp(0, .07, cr)); this.hips.rotation.y = clamp(side * .06, -.3, .3) * (fwd < -.5 ? 1 : -1);
    const dx = sp > .1 ? side / sp : 0, dz = sp > .1 ? -fwd / sp : 0, stride = .1 + .27 * amp;
    for (let i = 0; i < 2; i++) { const sd = i ? 1 : -1, ph = this.phase * 2 + (i ? Math.PI : 0), sw = Math.cos(ph) * stride * (sp > .3 ? 1 : 0), lift = Math.max(0, Math.sin(ph)) * .19 * amp * (sp > .3 ? 1 : 0);
      const base = V(sd * lerp(.115, .15, cr), .09, sd * lerp(-.07, .16, cr)); const f = V(base.x + dx * -sw, base.y + lift + this.air * (.2 + (i ? .12 : 0)), base.z * (1 - amp * .7) + dz * -sw);
      ik(...this.legs[i], V(sd * .09, hipY - .02, this.hips.position.z), f, .43, .4, V(sd * .18, 0, -1)); }
    // upper body
    const pit = s.pitch; this.torso.rotation.set(pit * .45 - cr * .22 - amp * .07 + this.flinch * .25, -.12, 0); this.head.rotation.set(pit * .5 + cr * .2, .12, 0);
    const w = W[this.weapon], pistol = w.cat === 'pistol', long = w.slot === 1, rl = s.reloading >= 0 ? Math.sin(Math.min(1, s.reloading) * Math.PI) : 0, G = this.gunHold;
    if (long) G.position.set(.085, .37, -.27 + this.kick * .05); else if (pistol) G.position.set(.02, .43, -.46 + this.kick * .04); else if (this.weapon === 'c4') G.position.set(0, .22, -.32); else G.position.set(.15, .32, -.34 - this.kick * .25);
    G.rotation.set(pit * .55 + cr * .22 + amp * .07 + this.kick * .07 - rl * .5, .12 + rl * .15, rl * -.25); G.position.y -= rl * .06; G.updateMatrix();
    const rh = V(0, -.03, .03).applyMatrix4(G.matrix), li = this.info.left, lh = li ? V(...li).applyMatrix4(G.matrix) : (this.weapon === 'c4' ? V(-.1, .02, 0).applyMatrix4(G.matrix) : V(-.2, .24, -.22));
    if (rl > 0 && long) lh.lerp(V(-.12, .12, -.17), Math.abs(Math.sin(s.reloading * Math.PI * 2)) * .9);
    ik(...this.arms[1], V(.205, .44, 0), rh, .29, .28, V(.7, -1, .25)); ik(...this.arms[0], V(-.205, .44, 0), lh, .29, .28, V(-.6, -1, .1));
  }
}
