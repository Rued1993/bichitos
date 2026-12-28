'use strict';
const { app, BrowserWindow, Tray, Menu, Notification, globalShortcut, ipcMain, screen, shell, dialog, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');
const Core = require('./src/core');
const { platformsFrom } = require('./src/platforms');
const { createWindowReader, createActivityReader } = require('./src/windows');
const { classify, needsTitle } = require('./src/activity');

const ICON = path.join(__dirname, 'assets', 'icon.png');
let state, overlay, panel, tray, saveTimer;
let hitRects = [], dragging = false, ignoring = true, vacant = false, fullscreen = false, readWindows = null, readActivity = null, activity = '', front = 0, sentPlatforms = '', sentCursor = '';

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => openPanel());
  app.whenReady().then(start);
}

const stateFile = () => path.join(app.getPath('userData'), 'bichitos.json');

function load() {
  let text;
  try { text = fs.readFileSync(stateFile(), 'utf8'); } catch { return Core.defaultState(); }
  try { return Core.normalize(JSON.parse(text)); } catch {
    // Archivo dañado: se conserva una copia antes de empezar de cero.
    try { fs.copyFileSync(stateFile(), stateFile() + '.danado'); } catch {}
    return Core.defaultState();
  }
}

function saveNow() {
  clearTimeout(saveTimer); saveTimer = null;
  const tmp = stateFile() + '.tmp';
  try { fs.writeFileSync(tmp, JSON.stringify(state)); fs.renameSync(tmp, stateFile()); }
  catch (e) { console.error('No se pudo guardar:', e.message); }
}
const saveSoon = () => { if (!saveTimer) saveTimer = setTimeout(saveNow, 400); };

const send = (win, ch, data) => { if (win && !win.isDestroyed()) win.webContents.send(ch, data); };
function publish(events) {
  saveSoon(); showOverlay(); if (tray) updateTray();
  send(overlay, 'state', state); send(panel, 'state', state);
  for (const e of events) announce(e);
}
function announce(e) {
  send(overlay, 'event', e); send(panel, 'event', e);
  // Con las mascotas en casa nadie puede dar el aviso, así que siempre se notifica.
  if ((state.settings.notify || state.away || vacant) && ['reminder', 'pomodoro'].includes(e.type) && Notification.isSupported())
    new Notification({ title: 'Bichitos', body: e.text, icon: ICON }).show();
}

const webPreferences = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false };
function lock(win) {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
}

function createOverlay() {
  const area = screen.getPrimaryDisplay().workArea;
  overlay = new BrowserWindow({
    ...area, transparent: true, frame: false, resizable: false, movable: false, focusable: false, skipTaskbar: true,
    hasShadow: false, show: false, title: 'Bichitos', icon: ICON, webPreferences: { ...webPreferences, backgroundThrottling: false }
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setIgnoreMouseEvents(true);
  lock(overlay);
  overlay.loadFile('src/overlay.html');
  overlay.once('ready-to-show', () => overlay.showInactive());
}
function showOverlay() {
  if (!overlay || overlay.isDestroyed() || fullscreen || overlay.isVisible() || (vacant && state.away)) return;
  vacant = false; sentPlatforms = ''; overlay.showInactive();
}

// Qué tipo de tarea hay delante. A la mascota solo le llega la categoría, nunca el programa ni el título.
function trackActivity() {
  if (!readActivity || !overlay || overlay.isDestroyed() || !overlay.isVisible()) return;
  let next = { task: null, away: false };
  if (state.settings.mimic) try {
    const r = readActivity(front, p => state.settings.sites && needsTitle(p)), task = r.own ? null : classify(r.program, r.title);
    // Viendo un vídeo o en una reunión es normal no tocar el teclado.
    next = { task, away: r.idle > (['video', 'reunion', 'musica'].includes(task) ? 1800 : 240) };
  } catch (e) { console.error('Imitación desactivada:', e.message); readActivity = null; }
  const k = JSON.stringify(next); if (k !== activity) { activity = k; send(overlay, 'activity', next); }
}

// Repisas para caminar: los bordes superiores de las ventanas abiertas.
function trackWindows() {
  if (!overlay || overlay.isDestroyed()) return;
  const display = screen.getPrimaryDisplay(), area = display.workArea; let list = [];
  try {
    if (readWindows) {
      const h = overlay.getNativeWindowHandle();
      list = readWindows(Number(h.length === 8 ? h.readBigInt64LE() : h.readInt32LE()))
        .map(w => { const r = screen.screenToDipRect(null, { x: w.x, y: w.y, width: w.w, height: w.h }); return { id: w.id, max: w.max, pinned: w.pinned, x: r.x, y: r.y, w: r.width, h: r.height }; });
      // Con un vídeo, juego o presentación a pantalla completa las mascotas no molestan.
      front = (list.find(w => !w.pinned) || { id: 0 }).id; // las ventanas fijadas encima no cuentan
      const f = list[0], b = display.bounds;
      const full = !!f && !f.max && f.x <= b.x && f.y <= b.y && f.x + f.w >= b.x + b.width && f.y + f.h >= b.y + b.height;
      if (full !== fullscreen) { fullscreen = full; if (full) overlay.hide(); else if (!vacant) overlay.showInactive(); }
    } else if (panel && !panel.isDestroyed() && panel.isVisible() && !panel.isMinimized()) {
      const r = panel.getBounds(); list = [{ id: 1, x: r.x, y: r.y, w: r.width, h: r.height }]; // fuera de Windows, solo la propia
    }
  } catch (e) { console.error('Lectura de ventanas desactivada:', e.message); readWindows = null; }
  if (!overlay.isVisible()) return;
  const o = overlay.getBounds();
  const data = state.settings.windows ? platformsFrom(list.map(w => ({ ...w, x: Math.round(w.x - o.x), y: Math.round(w.y - o.y), w: Math.round(w.w), h: Math.round(w.h) })), { w: o.width, h: o.height }) : [];
  const keyNow = JSON.stringify(data);
  if (keyNow !== sentPlatforms) { sentPlatforms = keyNow; send(overlay, 'platforms', data); }
}

// La ventana cubre el escritorio pero deja pasar los clics, salvo cuando el cursor está sobre una mascota.
function trackCursor() {
  if (!overlay || overlay.isDestroyed() || !overlay.isVisible()) return;
  const c = screen.getCursorScreenPoint(), b = overlay.getBounds();
  const x = c.x - b.x, y = c.y - b.y;
  if (sentCursor !== x + ',' + y) { sentCursor = x + ',' + y; send(overlay, 'cursor', { x, y }); }
  const over = dragging || hitRects.some(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  if (over === ignoring) { ignoring = !over; overlay.setIgnoreMouseEvents(ignoring); }
}

function openPanel(tab) {
  if (panel && !panel.isDestroyed()) {
    if (panel.isMinimized()) panel.restore();
    panel.show(); panel.focus();
    if (tab) send(panel, 'tab', tab);
    return;
  }
  panel = new BrowserWindow({ width: 980, height: 700, minWidth: 720, minHeight: 520, title: 'Bichitos', icon: ICON, backgroundColor: '#edf3ef', autoHideMenuBar: true, webPreferences });
  panel.removeMenu();
  lock(panel);
  panel.loadFile('src/panel.html', { hash: tab || 'mascotas' });
  panel.on('closed', () => { panel = null; });
}

const sendHome = away => publish(Core.apply(state, { type: 'home', away }, Date.now()));

function updateTray() {
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Abrir Bichitos', click: () => openPanel() },
    { label: state.away ? 'Llamar a las mascotas' : 'Mandar a casa', click: () => sendHome(!state.away) },
    { type: 'separator' },
    { label: 'Salir', click: () => app.quit() }
  ]));
}

function start() {
  app.setAppUserModelId('app.bichitos.escritorio');
  state = load(); state.away = false;
  try { readWindows = createWindowReader(); readActivity = createActivityReader(); } catch (e) { console.error('Sin lectura de ventanas:', e.message); }
  createOverlay();
  tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 32, height: 32 }));
  tray.setToolTip('Bichitos');
  tray.on('click', () => openPanel());
  updateTray();
  openPanel();
  setInterval(trackCursor, 40);
  setInterval(trackWindows, 60);
  setInterval(trackActivity, 1000);
  globalShortcut.register('Control+Alt+B', () => sendHome(!state.away));
  setInterval(() => { const ev = Core.tick(state, Date.now()); if (ev.length) publish(ev); }, 1000);
  const refit = () => { if (!overlay.isDestroyed()) overlay.setBounds(screen.getPrimaryDisplay().workArea); };
  for (const e of ['display-metrics-changed', 'display-added', 'display-removed']) screen.on(e, refit);
}

ipcMain.handle('state', () => state);
ipcMain.handle('action', (_e, action) => {
  if (!action || typeof action !== 'object') return { ok: false };
  const events = Core.apply(state, action, Date.now());
  const error = events.find(e => e.type === 'error');
  if (error) return { ok: false, error: error.text };
  if (action.type === 'settings' && app.isPackaged && process.platform === 'win32') {
    // En la versión portátil, el ejecutable real es el que lanzó el usuario, no la copia temporal.
    app.setLoginItemSettings({ openAtLogin: state.settings.autostart, path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath });
  }
  publish(events);
  return { ok: true };
});
ipcMain.handle('shortcut:open', async (_e, id) => {
  const s = state.shortcuts.find(x => x.id === id);
  if (!s) return { ok: false };
  try {
    if (/^https?:\/\//i.test(s.target)) await shell.openExternal(s.target);
    else { const err = await shell.openPath(s.target); if (err) throw new Error(err); }
    return { ok: true };
  } catch { return { ok: false, error: `No se pudo abrir «${s.name}».` }; }
});
ipcMain.handle('shortcut:pick', async (_e, folder) => {
  const r = await dialog.showOpenDialog(panel, { properties: [folder ? 'openDirectory' : 'openFile'] });
  return r.canceled ? null : { target: r.filePaths[0], name: path.basename(r.filePaths[0]) };
});
ipcMain.on('panel', (_e, tab) => openPanel(tab));
ipcMain.on('vacant', (_e, v) => { vacant = !!v; sentPlatforms = activity = ''; if (vacant && state.away) overlay.hide(); });
ipcMain.on('hit', (_e, rects, drag) => { hitRects = Array.isArray(rects) ? rects : []; dragging = !!drag; });

app.on('window-all-closed', () => {}); // sigue viva en la bandeja
app.on('before-quit', () => { if (state) saveNow(); });
