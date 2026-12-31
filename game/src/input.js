// Keyboard + mouse and multi-touch controls -> player commands.
import { clamp, wrapAngle } from './util.js';
const $ = s => document.querySelector(s);
export class Input {
  constructor(app) { this.app = app; this.k = {}; this.mx = this.my = 0; this.vx = this.vy = 0; this.mb = {}; this.joy = { x: 0, y: 0, id: null }; this.tb = {}; this.locked = false; this.touch = false; this.bind(); }
  get playing() { return this.app.state === 'play'; }
  bind() {
    const app = this.app, cv = app.canvas;
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (['Tab', 'Space', 'F1', 'ArrowUp', 'ArrowDown'].includes(e.code) || (e.ctrlKey && app.state !== 'menu')) e.preventDefault(); if (e.repeat) return; this.k[e.code] = true; app.key(e.code); });
    addEventListener('keyup', e => { this.k[e.code] = false; if (e.code === 'Tab') app.hud.scores(false); }); addEventListener('blur', () => { this.k = {}; this.mb = {}; });
    cv.addEventListener('mousedown', e => { if (this.touch) return; if (!this.playing) return; if (!this.locked && !this.free) { this.lock(); return; } this.mb[e.button] = true; app.mouse(e.button); }); addEventListener('mouseup', e => { this.mb[e.button] = false; }); addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => { if ((this.locked || (this.free && !app.hud.buyOpen)) && this.playing) { if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; this.mx += e.movementX; this.my += e.movementY; } });
    addEventListener('wheel', e => { if (this.playing && (this.locked || this.free)) app.wheel(Math.sign(e.deltaY)); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === cv; if (this.locked && (!this.playing || app.hud.buyOpen)) { this.unlock(); return; } if (!this.locked) { this.mb = {}; if (this.playing && !app.hud.buyOpen && !this.releasing) app.pause(); } this.releasing = false; });
    this.bindTouch();
  }
  lock() { if (this.touch) return; try { const p = this.app.canvas.requestPointerLock(); if (p && p.catch) p.catch(e => { if (e.name !== 'InvalidStateError' && !/exited|user/i.test(e.message)) this.free = true; }); else if (!this.app.canvas.requestPointerLock) this.free = true; } catch (e) { this.free = true; } }
  unlock() { if (this.locked) { this.releasing = true; document.exitPointerLock(); } }
  bindTouch() {
    // Phones send no click after a press longer than ~0.5 s: count a slow press on a menu button as a click, exactly once.
    let down = null, made = null, at = 0; const hit = e => e.target.closest && e.target.closest('button,[data-slot]'), now = () => performance.now();
    addEventListener('pointerdown', e => { const b = e.pointerType === 'touch' && hit(e); down = b && !b.closest('#touch') ? { b, x: e.clientX, y: e.clientY } : null; }, true); addEventListener('pointercancel', () => { down = null; }, true);
    addEventListener('pointerup', e => { const d = down, t = now(); down = null; if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) <= 14) setTimeout(() => { if (at < t && d.b.isConnected && !d.b.disabled) { made = d.b; d.b.click(); at = now(); } }, 90); }, true);
    addEventListener('click', e => { if (e.isTrusted && made && hit(e) === made && now() - at < 500) { e.stopImmediatePropagation(); e.preventDefault(); } else if (e.isTrusted) made = null; at = now(); }, true);
    const pad = $('#touch'), base = $('#joy'), nub = $('#nub'), looks = {}; const opt = { passive: false };
    addEventListener('touchstart', () => { if (!this.touch) { this.touch = true; document.body.classList.add('touch'); } }, { passive: true });
    pad.addEventListener('touchstart', e => { e.preventDefault(); for (const t of e.changedTouches) { const b = t.target.closest && t.target.closest('[data-b]'); if (b) { const n = b.dataset.b; b.classList.add('on'); this.press(n, true); looks[t.identifier] = { x: t.clientX, y: t.clientY, b, n, look: n === 'fire' || n === 'fire2' || n === 'scope' }; } else if (t.clientX < innerWidth * .42 && this.joy.id === null) { this.joy.id = t.identifier; this.joy.cx = clamp(t.clientX, 70, innerWidth); this.joy.cy = clamp(t.clientY, 70, innerHeight - 60); base.style.transform = `translate(${this.joy.cx - 65}px,${this.joy.cy - 65}px)`; base.classList.add('on'); } else looks[t.identifier] = { x: t.clientX, y: t.clientY, look: true }; } }, opt);
    pad.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === this.joy.id) { let x = t.clientX - this.joy.cx, y = t.clientY - this.joy.cy; const l = Math.hypot(x, y), R = 52; if (l > R) { x *= R / l; y *= R / l; } nub.style.transform = `translate(${x}px,${y}px)`; const d = Math.min(1, l / R); this.joy.x = d < .18 ? 0 : x / R; this.joy.y = d < .18 ? 0 : y / R; } else { const L = looks[t.identifier]; if (L && L.look) { this.tx = (this.tx || 0) + t.clientX - L.x; this.ty = (this.ty || 0) + t.clientY - L.y; L.x = t.clientX; L.y = t.clientY; } } } }, opt);
    const end = e => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === this.joy.id) { this.joy.id = null; this.joy.x = this.joy.y = 0; nub.style.transform = ''; base.style.transform = ''; base.classList.remove('on'); } const L = looks[t.identifier]; if (L) { if (L.b) { L.b.classList.remove('on'); this.press(L.n, false); } delete looks[t.identifier]; } } }; pad.addEventListener('touchend', end, opt); pad.addEventListener('touchcancel', end, opt);
  }
  press(n, d) { if (n === 'duck') { if (d) { this.tb.duck = !this.tb.duck; $('[data-b=duck]').classList.toggle('lock', this.tb.duck); } return; } this.tb[n] = d; if (d) this.app.touchBtn(n); }
  reset() { this.k = {}; this.mb = {}; this.tb = {}; this.mx = this.my = this.tx = this.ty = 0; const d = $('[data-b=duck]'); d && d.classList.remove('lock'); }
  apply(g, dt) { // write into the local player's command
    const a = g.me, c = a.cmd, k = this.k, S = this.app.settings, T = this.tb, menu = g.hud.buyOpen; const z = a.scope ? g.cam.fov / S.fov * 1.05 : 1; let lx = this.mx * .0021 * S.sens * z, ly = this.my * .0021 * S.sens * z; this.vx = this.mx; this.vy = this.my; this.mx = this.my = 0;
    if (this.touch) { let q = 1; const aim = a.alive ? g.aimAt() : null; if (aim && S.assist) q = aim.off === 0 ? .5 : .68; const s = .0052 * S.tsens * z * q; lx += (this.tx || 0) * s; ly += (this.ty || 0) * s * .85; this.vx += (this.tx || 0) * 2; this.vy += (this.ty || 0) * 2; if (aim && S.assist && a.alive && (this.tx || this.ty || this.joy.id !== null)) { const e = a.eye(), p = aim.a.chest(), y = Math.atan2(-(p.x - e.x), -(p.z - e.z)), d = wrapAngle(y - a.yaw); a.yaw += clamp(d, -.5 * dt, .5 * dt); } this.tx = this.ty = 0; this.auto = !!(S.autofire && aim && aim.off === 0 && a.def && a.def.mag && (!a.def.zoom || a.scope) && !(a.flash > .8)); } else this.auto = false;
    a.yaw = wrapAngle(a.yaw - lx); a.pitch = clamp(a.pitch - ly, -1.54, 1.54);
    c.f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - this.joy.y; c.s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.joy.x; c.jump = !!(k.Space || T.jump); c.duck = !!(k.ControlLeft || k.KeyC || T.duck); c.walk = !!(k.ShiftLeft || (this.joy.id !== null && Math.hypot(this.joy.x, this.joy.y) < .55 && Math.hypot(this.joy.x, this.joy.y) > 0)); c.use = !!(k.KeyE || T.use); c.reload = !!(k.KeyR || T.reload);
    if (this.auto && !a.def.auto) this.pulse = !this.pulse; else this.pulse = true; c.fire = !menu && !!(this.mb[0] || T.fire || T.fire2 || (this.auto && this.pulse)); c.alt = !menu && !!(this.mb[2] || T.scope);
    if (c.duck && c.jump) { /* crouch-jump allowed */ }
  }
}
