// Desktop shell: one fullscreen window around the bundled game page.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
if (process.env.SCORCHLINE_SOFTGL) { app.commandLine.appendSwitch('use-angle', 'swiftshader'); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); }
if (!app.requestSingleInstanceLock()) app.quit();
let win;
function create() {
  const shot = process.env.SCORCHLINE_SHOT; // used by the packaging tests
  win = new BrowserWindow({ width: 1280, height: 760, minWidth: 800, minHeight: 500, backgroundColor: '#14150f', title: 'Scorchline', fullscreen: !shot, autoHideMenuBar: true, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
  const M = { zh: ['关于灼沙防线', '切换全屏', '隐藏', '退出'], fr: ['À propos de Ligne Ardente', 'Plein écran', 'Masquer', 'Quitter'], en: ['About Scorchline', 'Toggle Full Screen', 'Hide', 'Quit'] }, L = M[app.getLocale().slice(0, 2)] || M.en;
  if (process.platform === 'darwin') Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: 'Scorchline', submenu: [{ role: 'about', label: L[0] }, { role: 'togglefullscreen', label: L[1] }, { type: 'separator' }, { role: 'hide', label: L[2] }, { role: 'quit', label: L[3] }] }]));
  else Menu.setApplicationMenu(null);
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F11' || (i.alt && i.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (i.control && ['w', 'r'].includes(i.key.toLowerCase())) e.preventDefault(); // Ctrl is crouch: never close or reload
  });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.loadFile(path.join(__dirname, 'index.html'), shot ? { query: { auto: '1' } } : {});
  if (shot) win.webContents.once('did-finish-load', () => setTimeout(async () => { const st = await win.webContents.executeJavaScript('JSON.stringify([__app.state,__game.phase,__game.actors.length])'); const img = await win.webContents.capturePage(); require('fs').writeFileSync(shot, img.toPNG()); console.log('SCORCHLINE', st); app.quit(); }, +process.env.SCORCHLINE_WAIT || 9000));
}
app.whenReady().then(create);
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
