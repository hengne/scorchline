// Other browser engines: WebKit (Safari / iOS) with iPhone settings, and Firefox.
import { webkit, firefox, devices } from 'playwright'; import path from 'node:path'; let bad = 0;
for (const [n, T, o] of [['webkit-iphone', webkit, { ...devices['iPhone 14 landscape'] }], ['webkit-mac', webkit, { viewport: { width: 1280, height: 720 } }], ['firefox', firefox, { viewport: { width: 1280, height: 720 } }]]) {
  try {
    const b = await T.launch(n === 'firefox' ? { firefoxUserPrefs: { 'webgl.force-enabled': true, 'media.autoplay.default': 0 } } : {}), c = await b.newContext(o), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); await p.goto('file://' + path.resolve('dist/index.html') + '?lang=fr'); await p.waitForFunction(() => window.__app && (__app.state === 'menu' || document.querySelector('#loading [data-t=nogl]')), null, { timeout: 120000 });
    const st = await p.evaluate(() => __app.state); console.log(n, 'state', st); if (st === 'menu') { await p.evaluate(() => { __app.settings.quality = 'low'; }); const phone = n === 'webkit-iphone'; await (phone ? p.tap('#play') : p.click('#play')); await p.waitForTimeout(12000); await p.screenshot({ path: `test/shots/E-${n}.png` });
      console.log(n, await p.evaluate(async () => { const C = new (window.AudioContext || webkitAudioContext)(); let ok = 0, no = 0; for (const k in __V.fr) { const u = Uint8Array.from(atob(__V.fr[k]), c => c.charCodeAt(0)); try { await C.decodeAudioData(u.buffer); ok++; } catch (e) { no++; } } return JSON.stringify({ state: __app.state, t: __game.time.toFixed(1), phase: __game.phase, touch: document.body.classList.contains('touch'), decoded: ok, undecoded: no, voice: __voice.log }); })); }
    console.log(n, 'errors', errs.length, errs.slice(0, 3).join(' | ')); if (errs.length || st !== 'menu') bad++; await b.close();
  } catch (e) { bad++; console.log(n, 'FAILED', e.message.slice(0, 600)); }
}
process.exit(bad ? 1 : 0);
