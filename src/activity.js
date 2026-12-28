// Deduce qué está haciendo la persona a partir del programa que tiene delante.
// El título solo se consulta en navegadores, se usa en el momento y nunca se guarda ni se envía.
'use strict';
const APPS = {
  codigo: ['code', 'code - insiders', 'cursor', 'devenv', 'idea64', 'pycharm64', 'webstorm64', 'rider64', 'clion64', 'studio64', 'eclipse', 'sublime_text', 'notepad++', 'windowsterminal', 'cmd', 'powershell', 'pwsh', 'arduino ide', 'ssms', 'claude'],
  almacen: ['saplogon', 'saplgpad', 'sapgui', 'nwbc'],
  hoja: ['excel', 'scalc', 'pbidesktop', 'msaccess'],
  escribir: ['winword', 'swriter', 'notepad', 'wordpad', 'onenote', 'obsidian', 'notion'],
  correo: ['outlook', 'olk', 'thunderbird', 'hxoutlook'],
  video: ['vlc', 'mpc-hc64', 'mpc-hc', 'wmplayer', 'netflix', 'microsoft.media.player'],
  musica: ['spotify', 'itunes', 'applemusic', 'foobar2000', 'audacity'],
  reunion: ['teams', 'ms-teams', 'zoom', 'webex', 'ciscocollabhost', 'slack', 'discord', 'skype'],
  diseno: ['powerpnt', 'figma', 'canva', 'photoshop', 'illustrator', 'indesign', 'blender', 'acad', 'sldworks', 'catia', 'cnext', 'fusion360', 'inkscape', 'gimp-2.10', 'gimp-3', 'mspaint', 'visio'],
  leer: ['acrobat', 'acrord32', 'foxitpdfreader', 'sumatrapdf', 'kindle']
};
const BROWSERS = new Set(['chrome', 'msedge', 'firefox', 'brave', 'opera', 'vivaldi', 'arc']);
const SITES = [ // el orden importa: «YouTube Music» antes que «YouTube»
  ['almacen', /\bsap\b|fiori|netweaver/i],
  ['musica', /youtube music|spotify|soundcloud|deezer|tidal|apple music/i],
  ['video', /youtube|netflix|twitch|vimeo|prime video|disney\+|hbo|\bmax\b.*ver|dailymotion/i],
  ['reunion', /google meet|meet[:–-]|microsoft teams|zoom|webex/i],
  ['correo', /gmail|outlook|correo|proton mail|yahoo mail/i],
  ['hoja', /\.xlsx?|hojas de cálculo|google sheets|excel|airtable|power bi/i],
  ['escribir', /\.docx?|documentos de google|google docs|\bword\b|notion/i],
  ['diseno', /figma|canva|photopea|presentaciones de google|google slides|powerpoint|\.pptx?/i],
  ['codigo', /github|gitlab|bitbucket|stack overflow|codepen|codesandbox|replit|jupyter|colab|claude code|localhost/i]
];
const byApp = new Map(Object.entries(APPS).flatMap(([k, l]) => l.map(n => [n, k])));
const nameOf = p => String(p || '').split(/[\\/]/).pop().replace(/\.exe$/i, '').toLowerCase();
const needsTitle = p => BROWSERS.has(nameOf(p));

function classify(program, title) {
  const n = nameOf(program);
  if (!BROWSERS.has(n)) return byApp.get(n) || null;
  const hit = title && SITES.find(([, re]) => re.test(title));
  return hit ? hit[0] : 'leer';
}
module.exports = { classify, needsTitle };
