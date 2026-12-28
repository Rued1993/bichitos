// Lee en Windows la posición de las ventanas y qué programa está delante. Nunca su contenido ni las teclas.
'use strict';

function createWindowReader() {
  if (process.platform !== 'win32') return null;
  const koffi = require('koffi');
  const user32 = koffi.load('user32.dll'), dwm = koffi.load('dwmapi.dll');
  koffi.struct('RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' });
  const fn = (lib, sig) => lib.func(sig);
  const GetTopWindow = fn(user32, 'intptr_t __stdcall GetTopWindow(intptr_t)');
  const GetWindow = fn(user32, 'intptr_t __stdcall GetWindow(intptr_t, uint32)');
  const IsWindowVisible = fn(user32, 'int __stdcall IsWindowVisible(intptr_t)');
  const IsIconic = fn(user32, 'int __stdcall IsIconic(intptr_t)');
  const IsZoomed = fn(user32, 'int __stdcall IsZoomed(intptr_t)');
  const GetWindowLongW = fn(user32, 'int32 __stdcall GetWindowLongW(intptr_t, int)');
  const GetClassNameW = fn(user32, 'int __stdcall GetClassNameW(intptr_t, _Out_ uint16 *, int)');
  const GetWindowRect = fn(user32, 'int __stdcall GetWindowRect(intptr_t, _Out_ RECT *)');
  const DwmRect = dwm.func('__stdcall', 'DwmGetWindowAttribute', 'int', ['intptr_t', 'uint32', koffi.out(koffi.pointer('RECT')), 'uint32']);
  const DwmInt = dwm.func('__stdcall', 'DwmGetWindowAttribute', 'int', ['intptr_t', 'uint32', koffi.out(koffi.pointer('uint32')), 'uint32']);
  const SHELL = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'Windows.UI.Core.CoreWindow']);
  const buf = new Uint16Array(128);

  // ignore: identificador (número) de la ventana de las mascotas
  return function read(ignore) {
    const out = [];
    for (let h = GetTopWindow(0), n = 0; h && n < 2000; h = GetWindow(h, 2), n++) {
      if (Number(h) === ignore || !IsWindowVisible(h) || IsIconic(h)) continue;
      const style = GetWindowLongW(h, -20); if (style & (0x80 | 0x20)) continue; // ventanas de herramientas o transparentes al ratón
      const cloaked = [0]; if (DwmInt(h, 14, cloaked, 4) === 0 && cloaked[0]) continue; // en otro escritorio virtual
      const len = GetClassNameW(h, buf, buf.length); if (SHELL.has(String.fromCharCode(...buf.subarray(0, len)))) continue;
      const r = {}; if (DwmRect(h, 9, r, 16) !== 0 && !GetWindowRect(h, r)) continue;
      const w = r.right - r.left, hh = r.bottom - r.top;
      if (w < 160 || hh < 60) continue;
      out.push({ id: Number(h), x: r.left, y: r.top, w, h: hh, max: !!IsZoomed(h), pinned: !!(style & 8) });
    }
    return out;
  };
}
// Programa en primer plano y segundos sin usar teclado ni ratón. withTitle(programa) decide si se lee el título.
function createActivityReader() {
  if (process.platform !== 'win32') return null;
  const koffi = require('koffi');
  const user32 = koffi.load('user32.dll'), k32 = koffi.load('kernel32.dll');
  koffi.struct('LASTINPUTINFO', { cbSize: 'uint32', dwTime: 'uint32' });
  const Pid = user32.func('uint32 __stdcall GetWindowThreadProcessId(intptr_t, _Out_ uint32 *)');
  const Text = user32.func('int __stdcall GetWindowTextW(intptr_t, _Out_ uint16 *, int)');
  const LastInput = user32.func('int __stdcall GetLastInputInfo(_Inout_ LASTINPUTINFO *)');
  const Tick = k32.func('uint32 __stdcall GetTickCount()');
  const Open = k32.func('intptr_t __stdcall OpenProcess(uint32, int, uint32)');
  const Image = k32.func('int __stdcall QueryFullProcessImageNameW(intptr_t, uint32, _Out_ uint16 *, _Inout_ uint32 *)');
  const Close = k32.func('int __stdcall CloseHandle(intptr_t)');
  const buf = new Uint16Array(1024), str = n => String.fromCharCode(...buf.subarray(0, Math.max(0, n)));
  return function read(h, withTitle) { // h: ventana que está delante
    const li = { cbSize: 8, dwTime: 0 }, idle = LastInput(li) ? ((Tick() - li.dwTime) >>> 0) / 1000 : 0;
    const pid = [0]; let program = '', title = '';
    if (h && Pid(h, pid) && pid[0]) {
      const p = Open(0x1000, 0, pid[0]); // solo permiso para consultar el nombre
      if (p) { try { const n = [buf.length]; if (Image(p, 0, buf, n)) program = str(n[0]); } finally { Close(p); } }
      if (program && withTitle(program)) title = str(Text(h, buf, 512));
    }
    return { own: pid[0] === process.pid, program, title, idle };
  };
}
module.exports = { createWindowReader, createActivityReader };
