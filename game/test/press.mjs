// Slow presses on menu buttons (phones send no click after ~0.5 s), quick taps firing once, and the pause hook used by the iOS shell.
import { chromium } from 'playwright'; import path from 'node:path'; let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'PASS' : 'FAIL', n, x); if (!v) bad++; };
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('file://' + path.resolve('dist/index.html') + '?lang=en'); await p.waitForFunction(() => window.__app && __app.state === 'menu', null, { timeout: 90000 }); const cdp = await c.newCDPSession(p);
const press = async (sel, ms, dx = 0) => { const l = p.locator(sel).first(); await l.scrollIntoViewIfNeeded(); const r = await l.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await p.waitForTimeout(ms); if (dx) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(500); };
const lang = () => p.evaluate(() => __app.settings.lang), state = () => p.evaluate(() => __app.state);
await p.evaluate(() => { window.__n = 0; const f = __app.setLang.bind(__app); __app.setLang = l => { __n++; f(l); }; }); const count = () => p.evaluate(() => { const n = __n; __n = 0; return n; });
await press('#menu [data-lang-btn=fr]', 60); ok('quick tap fires once', await lang() === 'fr' && await count() === 1);
await press('#menu [data-lang-btn=zh]', 1000); const n = await count(); ok('slow press fires once', await lang() === 'zh' && n === 1, n);
await press('#menu [data-lang-btn=en]', 300, 60); ok('sliding off does nothing', await lang() === 'zh');
await press('#play', 1000); await p.waitForTimeout(2500); ok('slow press on Start', await state() === 'play');
if (await state() !== 'play') { await p.evaluate(() => __app.play()); await p.waitForTimeout(2500); }
await p.evaluate(() => { window.scorchlinePause && scorchlinePause(); }); ok('shell pause hook', await state() === 'pause'); if (await state() !== 'pause') await p.evaluate(() => __app.pause());
await press('#resume', 1000); ok('slow press on Resume', await state() === 'play'); ok('no js errors', !errs.length, errs.join()); await b.close(); process.exit(bad ? 1 : 0);
