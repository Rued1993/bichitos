const { contextBridge, ipcRenderer } = require('electron');
const on = ch => fn => { ipcRenderer.on(ch, (_e, data) => fn(data)); };
contextBridge.exposeInMainWorld('api', {
  state: () => ipcRenderer.invoke('state'),
  action: a => ipcRenderer.invoke('action', a),
  openShortcut: id => ipcRenderer.invoke('shortcut:open', id),
  pickFile: folder => ipcRenderer.invoke('shortcut:pick', folder),
  openPanel: tab => ipcRenderer.send('panel', tab),
  vacant: v => ipcRenderer.send('vacant', v),
  hit: (rects, dragging) => ipcRenderer.send('hit', rects, dragging),
  onState: on('state'), onEvent: on('event'), onTab: on('tab'),
  onPlatforms: on('platforms'), onCursor: on('cursor'), onActivity: on('activity')
});
