// Graba el vídeo fotograma a fotograma con un reloj virtual: node grabar.js <carpeta> <parte> <partes> <segundos> [solo-prueba]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), http = require('http');
const [out, part, parts, secs, probe] = process.argv.slice(2), FPS = 30, D = path.join(__dirname, '../../dist/video');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, r) => { const f = path.join(D, path.basename(q.url) || 'index.html'); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[f.split('.').pop()] || 'text/plain'); r.end(fs.readFileSync(f)); }); await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 400)));
  await p.addInitScript(() => {
    let now = 0, id = 1, seed = 11; const q = new Map(), T0 = 1799400000000, real = window.setTimeout.bind(window), ch = new MessageChannel(), pend = []; ch.port1.onmessage = () => pend.shift()();
    const flush = () => new Promise(r => { pend.push(r); ch.port2.postMessage(0); });
    Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    performance.now = () => now; Date.now = () => T0 + now;
    window.setTimeout = (f, ms = 0) => { q.set(id, { f, t: now + Math.max(1, ms) }); return id++; }; window.setInterval = (f, ms) => { q.set(id, { f, t: now + ms, every: ms }); return id++; };
    window.clearTimeout = window.clearInterval = i => q.delete(i); let raf = []; window.requestAnimationFrame = f => { raf.push(f); return 0; };
    window.__step = async dt => {
      const end = now + dt; for (;;) { let n = null, k; for (const [i, x] of q) if (x.t <= end && (!n || x.t < n.t)) { n = x; k = i; } if (!n) break; now = Math.max(now, n.t); if (n.every) n.t += n.every; else q.delete(k); n.f(); await flush(); }
      now = end; const r = raf; raf = []; r.forEach(f => f(now)); await flush();
      for (const a of document.getAnimations()) { if (a.__t === undefined) { a.__t = now; a.pause(); } a.currentTime = now - a.__t; const e = a.effect.getComputedTiming(); if (now - a.__t > e.endTime) a.finish(); }
    };
  });
  await p.goto(`http://localhost:${srv.address().port}/`); await p.evaluate(() => { window.__go = window.__start(); });
  for (let i = 0; i < 20; i++) { await p.evaluate(() => window.__step(1)); await new Promise(r => setTimeout(r, 60)); }
  const N = secs * FPS, from = Math.floor(N * part / parts), to = Math.floor(N * (+part + 1) / parts); let caps = '';
  await p.evaluate(() => { window.__draw = CanvasRenderingContext2D.prototype.drawImage; });
  for (let f = 0; f < to; f++) {
    const s = await p.evaluate(async ([dt]) => { await window.__step(dt); return [document.getElementById('c1').textContent, !!window.__done, window.__fail]; }, [1000 / FPS]);
    if (probe && s[0] !== caps) { console.log((f / FPS).toFixed(1), caps = s[0]); }
    if (probe ? f % 60 === 0 : f >= from) await p.screenshot({ path: `${out}/${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: probe ? 60 : 93 });
    if (s[1]) { console.log('fin', (f / FPS).toFixed(2), 'fallos:', s[2] || 'ninguno'); break; }
  }
  await b.close(); srv.close();
})();
