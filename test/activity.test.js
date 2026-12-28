const test = require('node:test'), assert = require('node:assert');
const { classify, needsTitle } = require('../src/activity');
test('reconoce programas', () => {
  for (const [p, k] of [['C:\\Program Files\\Microsoft Office\\EXCEL.EXE', 'hoja'], ['C:\\x\\Code.exe', 'codigo'], ['devenv.exe', 'codigo'], ['WINWORD.EXE', 'escribir'], ['ms-teams.exe', 'reunion'], ['Spotify.exe', 'musica'], ['saplogon.exe', 'almacen'], ['OUTLOOK.EXE', 'correo'], ['olk.exe', 'correo'], ['desconocido.exe', null], ['', null]]) assert.equal(classify(p), k, p);
});
test('reconoce webs por el título solo en navegadores', () => {
  for (const [t, k] of [['Receta fácil - YouTube - Google Chrome', 'video'], ['Mi lista - YouTube Music', 'musica'], ['Recibidos - Gmail', 'correo'], ['Ventas.xlsx - Hojas de cálculo', 'hoja'], ['Pull request · GitHub', 'codigo'], ['Inicio - SAP Fiori', 'almacen'], ['Chat | Microsoft Teams', 'reunion'], ['Correo - Outlook', 'correo'], ['Noticias', 'leer'], ['', 'leer']]) assert.equal(classify('chrome.exe', t), k, t);
  assert.equal(needsTitle('C:\\a\\msedge.exe'), true); assert.equal(needsTitle('EXCEL.EXE'), false); assert.equal(classify('EXCEL.EXE', 'YouTube'), 'hoja');
});
