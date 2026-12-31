import * as THREE from 'three';
import { Game } from './game.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { MAPS } from './map.js';
import { buildTextures } from './textures.js';
import { isTouch, clamp } from './util.js';
import { t, setLang, lang, detect, LANGS, LNAME } from './i18n.js';
import { Voice } from './voice.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

const mobile = isTouch(), Q = new URLSearchParams(location.search);
const DEF = { name: '', sens: 1, tsens: 1, vol: .7, voice: .9, lang: '', fov: 75, quality: mobile ? 'medium' : 'high', assist: true, autofire: false, fps: false, map: 'dust', mode: 'defuse', team: 'auto', diff: 'normal', size: 5 };
class App {
  constructor() {
    this.settings = { ...DEF }; try { Object.assign(this.settings, JSON.parse(localStorage.getItem('scorchline') || localStorage.getItem('csfight') || '{}')); } catch (e) { }
    if (Q.has('lang')) this.settings.lang = Q.get('lang'); if (!LANGS.includes(this.settings.lang)) this.settings.lang = detect(); setLang(this.settings.lang); this.canvas = $('#view'); this.state = 'load'; if (mobile) document.body.classList.add('touch');
    this.hud = new Hud(this); this.input = new Input(this); if (mobile) this.input.touch = true; this.ui();
    requestAnimationFrame(() => setTimeout(() => this.boot(), 30));
  }
  boot() {
    let r; try { r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.settings.quality !== 'low', powerPreference: 'high-performance' }); } catch (e) { $('#loading').innerHTML = `<p data-t="nogl">${t('nogl')}</p>`; return; }
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; this.scale = 1; this.game = new Game(r, buildTextures(this.settings.quality === 'high'), this.settings, this.hud); window.__app = this; window.__game = this.game; window.__voice = Voice;
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (this.state === 'play') this.pause(); });
    this.game.load(this.settings.map); addEventListener('resize', () => this.resize()); this.resize(); $('#loading').hidden = true; this.toMenu(); this.last = performance.now(); const loop = n => { requestAnimationFrame(loop); this.tick(n); }; requestAnimationFrame(loop);
    if (Q.has('auto')) { Object.assign(this.settings, { map: Q.get('map') || 'dust', mode: Q.get('mode') || 'defuse', team: Q.get('team') || 'CT' }); this.play(); }
  }
  resize() { const w = innerWidth, h = innerHeight, q = this.settings.quality; this.renderer.setPixelRatio(Math.min(devicePixelRatio, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1) * this.scale); this.renderer.setSize(w, h, false); this.game.resize(w, h); }
  tick(n) {
    const raw = (n - this.last) / 1000; this.last = n; const dt = clamp(raw, .001, .05), g = this.game; if (document.hidden) return; this.fpsA = (this.fpsA || 60) * .95 + .05 / Math.max(.001, raw);
    if (this.state === 'menu' || this.state === 'load') { const m = g.map, t = n * .00004, c = g.cam; if (g.me) g.me.alive = false; const k = m.cam; c.position.set(k[0] + Math.sin(t * 5) * .5, k[1], k[2] + Math.cos(t * 4) * .3); c.lookAt(k[3] - (innerWidth > 700 ? 2.2 : 0), k[4], k[5]); g.squad(dt, n / 1000); if (c.fov !== 60) { c.fov = 60; c.updateProjectionMatrix(); g.fov = 60; } g.fx.step(dt, this.canvas.height, 60); if (g.builtQ !== 'low') g.placeSun(m.cam[3], m.cam[5]); this.renderer.render(g.scene, c); return; }
    if (this.state === 'play') { this.input.apply(g, dt); g.frame(dt, this.input); this.hud.update(dt); this.adapt(dt); } else if (this.state === 'final') g.frame(dt * .4, null); g.render(); if (this.settings.fps) this.hud.set('fps', Math.round(this.fpsA) + ' FPS'); else this.hud.set('fps', '');
  }
  adapt(dt) { // drop resolution when the device cannot keep up
    this.ad = (this.ad || 0) + dt; if (this.ad < 3) return; this.ad = 0; if (Q.has('auto')) return; if (this.fpsA < 38 && this.scale > .55) { this.scale *= .85; this.resize(); } else if (this.fpsA > 57 && this.scale < 1) { this.scale = Math.min(1, this.scale * 1.06); this.resize(); }
  }
  setLang(l) { this.settings.lang = l; this.save(); Voice.stop(); setLang(l); if (this.game) { this.game.relang(); this.hud.relang(); } }
  nextLang() { this.setLang(LANGS[(LANGS.indexOf(lang()) + 1) % LANGS.length]); if (this.state === 'play') this.hud.chat('sys', () => LNAME[lang()], 'sys'); }
  save() { try { localStorage.setItem('scorchline', JSON.stringify(this.settings)); } catch (e) { } }
  ui() {
    const S = this.settings, sel = (k, cb) => { for (const b of $$(`[data-${k}]`)) { b.onclick = () => { const v = b.dataset[k]; S[k] = k === 'size' ? +v : v; Audio.init(); Audio.play('ui', { gain: .3 }); this.save(); sync(); cb && cb(); }; } };
    const sync = this.sync = () => { for (const k of ['map', 'mode', 'team', 'diff', 'size', 'quality']) for (const b of $$(`[data-${k}]`)) b.classList.toggle('on', b.dataset[k] === String(S[k])); for (const b of $$('[data-mode]')) b.disabled = !MAPS[S.map]().modes.includes(b.dataset.mode); for (const [id, k] of [['sSens', 'sens'], ['sTsens', 'tsens'], ['sVol', 'vol'], ['sVoice', 'voice'], ['sFov', 'fov']]) { $('#' + id).value = S[k]; $('#' + id + 'V').textContent = k === 'vol' || k === 'voice' ? Math.round(S[k] * 100) + '%' : k === 'fov' ? S[k] + '°' : (+S[k]).toFixed(2); } $('#sAssist').checked = S.assist; $('#sAuto').checked = S.autofire; $('#sFps').checked = S.fps; $('#sName').value = S.name; };
    for (const b of $$('[data-lang-btn]')) b.onclick = () => { Audio.init(); Audio.play('ui', { gain: .3 }); this.setLang(b.dataset.langBtn); }; if (!MAPS[S.map]) S.map = 'dust'; sel('map', () => { if (!MAPS[S.map]().modes.includes(S.mode)) S.mode = MAPS[S.map]().modes[0]; sync(); if (this.state === 'menu') this.game.load(S.map); }); sel('mode'); sel('team'); sel('diff'); sel('size'); sel('quality', () => { this.dirtyQ = true; if (this.state === 'menu') { this.game.load(S.map); this.resize(); } });
    for (const [id, k] of [['sSens', 'sens'], ['sTsens', 'tsens'], ['sVol', 'vol'], ['sVoice', 'voice'], ['sFov', 'fov']]) $('#' + id).oninput = e => { S[k] = +e.target.value; if (k === 'vol') Audio.volume(S.vol); if (k === 'voice') Voice.volume(S.voice); this.save(); sync(); }; $('#sAssist').onchange = e => { S.assist = e.target.checked; this.save(); }; $('#sAuto').onchange = e => { S.autofire = e.target.checked; this.save(); }; $('#sFps').onchange = e => { S.fps = e.target.checked; this.save(); }; $('#sName').oninput = e => { S.name = e.target.value.trim().slice(0, 12); this.save(); };
    $('#play').onclick = () => this.play(); $('#resume').onclick = () => this.resume(); $('#quit').onclick = () => this.toMenu(); $('#fMenu').onclick = () => this.toMenu(); $('#again').onclick = () => this.play(); for (const b of $$('[data-tab]')) b.onclick = () => { for (const x of $$('[data-tab]')) x.classList.toggle('on', x === b); for (const p of $$('.tab')) p.hidden = p.id !== 'tab-' + b.dataset.tab; };
    $('#slots').addEventListener('click', e => { const s = e.target.closest('[data-slot]'); if (s && this.state === 'play') this.game.me.alive && this.game.me.slot(+s.dataset.slot); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { Audio.suspend(); if (this.state === 'play' && !Q.has('auto')) this.pause(); } else Audio.resume(); }); sync();
    window.scorchlinePause = () => { if (this.state === 'play') this.pause(); }; // iOS shell, when the app loses focus
    window.scorchlineBack = () => { if (this.hud.buyOpen) { this.hud.buy(false); return true; } if (this.state === 'play') { this.pause(); return true; } if (this.state === 'pause') { this.resume(); return true; } if (this.state === 'final') { this.toMenu(); return true; } return false; }; // Android back button
  }
  screen(s) { this.state = s; document.body.dataset.state = s; }
  play() { Audio.init(); Audio.volume(this.settings.vol); Voice.volume(this.settings.voice); const S = this.settings; $('#final').hidden = true; this.game.squadOff(); if (this.input.touch && document.documentElement.requestFullscreen && !Q.has('auto')) { document.documentElement.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { })).catch(() => { }); } this.input.reset(); this.game.start({ map: S.map, mode: S.mode, team: S.team, diff: S.diff, size: S.size }); this.screen('play'); this.input.lock(); this.ad = -3; }
  pause() { if (this.state !== 'play') return; this.hud.buyOpen && this.hud.buy(false); this.screen('pause'); this.input.unlock(); this.input.reset(); this.hud.scores(false); }
  resume() { if (this.state !== 'pause') return; Audio.init(); this.screen('play'); this.input.lock(); }
  toMenu() { this.input.unlock(); $('#final').hidden = true; if (this.game.phase !== 'none') { this.game.phase = 'none'; Voice.stop(); this.game.clearActors(); this.game.fx.clear(); this.game.c4mesh.visible = false; this.game.me = null; } this.game.load(this.settings.map); this.screen('menu'); }
  toFinal() { this.screen('final'); this.input.unlock(); this.input.reset(); }
  key(c) {
    const g = this.game, a = g && g.me; if (c === 'KeyL' && (this.state === 'play' || this.state === 'pause')) return this.nextLang(); if (this.state === 'pause') { if (c === 'Escape' && !this.input.locked) this.resume(); return; } if (this.state !== 'play') return; if (this.hud.buyOpen) { if (c === 'Escape' || c === 'KeyB') this.hud.buy(false); else this.hud.buyKey(c); return; }
    if (c === 'Escape') return this.pause(); if (c === 'Tab') return this.hud.scores(true); if (c === 'KeyM') { this.pause(); return; } if (!a.alive) { if (c === 'Space') g.nextSpec(1); return; } if (c === 'KeyB') this.hud.buy(true); else if (/^Digit[1-5]$/.test(c)) a.slot(+c[5]); else if (c === 'KeyQ') { if (a.prev && a.has(a.prev)) a.equip(a.prev); } else if (c === 'KeyG') g.dropCur(a); else if (c === 'KeyE') g.swapItem(a);
  }
  mouse(b) { const g = this.game; if (!g.me.alive) g.nextSpec(b === 2 ? -1 : 1); } wheel(d) { const a = this.game.me; if (a.alive) a.cycle(d); }
  touchBtn(n) { const g = this.game, a = g.me; if (n === 'pause') return this.pause(); if (n === 'score') return this.hud.scores(!this.hud.showS); if (!a.alive) { if (n === 'fire' || n === 'fire2') g.nextSpec(1); return; } if (n === 'buy') this.hud.buy(true); else if (n === 'next') a.cycle(1); else if (n === 'use') g.swapItem(a); else if (n === 'nade') a.slot(4); }
}
new App();
