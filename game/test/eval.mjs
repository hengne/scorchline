import { chromium } from 'playwright'; import path from 'node:path';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 200, height: 120 } }); p.on('pageerror', e => console.log(e.stack)); await p.goto('file://' + path.resolve('dist/index.html') + '?auto=1&map=dust'); await p.waitForFunction(() => window.__app && __app.state === 'play');
import fs from 'node:fs';console.log(JSON.stringify(await p.evaluate(fs.readFileSync(process.argv[2],'utf8')),null,1));await b.close();
