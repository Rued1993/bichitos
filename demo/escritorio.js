'use strict';
// Sustituye a Electron: estado en memoria, ventanas simuladas y recorrido guiado.
{
const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms)), clone = o => JSON.parse(JSON.stringify(o));
const DESK = { layer: $('layer'), get w() { return $('layer').clientWidth; }, get h() { return $('layer').clientHeight; } };
const state = Core.defaultState(); state.pets[0].xp = 168; if (innerWidth < 640) state.settings.scale = 0.75;
Core.apply(state, { type: 'task/add', text: 'Enviar el informe' }, Date.now()); Core.apply(state, { type: 'task/add', text: 'Preparar la reunión' }, Date.now());
const subs = { state: [], event: [], tab: [], plat: [], cur: [], act: [] }, emit = (k, v) => subs[k].forEach(f => f(v));
let ov, panel, top = 10, run = 0, lastPlat = '';
function publish(ev) { emit('state', clone(state)); ev.forEach(e => emit('event', e)); $('home').textContent = state.away ? 'Llamar mascota' : 'Mandar a casa'; }
const api = {
  state: async () => clone(state),
  action: async a => { const ev = Core.apply(state, a, Date.now()), bad = ev.find(e => e.type === 'error'); if (bad) return { ok: false, error: bad.text }; publish(ev); return { ok: true }; },
  openShortcut: async () => ({ ok: false, error: 'En la app real, aquí se abriría el atajo.' }),
  pickFile: async () => { emit('event', { type: 'level', text: 'En la app real, aquí eliges un archivo o carpeta.' }); return null; },
  openPanel: tab => { show('app'); emit('tab', tab || 'mascotas'); }, vacant() {}, hit() {},
  onState: f => subs.state.push(f), onEvent: f => subs.event.push(f), onTab: f => subs.tab.push(f), onPlatforms: f => { subs.plat.push(f); lastPlat = ''; }, onCursor: f => subs.cur.push(f), onActivity: f => { subs.act.push(f); setTimeout(() => f({ task: kind || null, away: kind === '' }), 0); }
};
setInterval(() => { const ev = Core.tick(state, Date.now()); if (ev.length) publish(ev); $('clock').textContent = new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }); }, 500);

// ---------- ventanas ----------
const wins = Object.fromEntries(['informe', 'pedidos', 'codigo', 'correo', 'video', 'app'].map(k => [k, $('w-' + k)]));
// En la app real, la actividad se deduce del programa que está delante.
const KIND = { 'w-informe': 'escribir', 'w-pedidos': 'hoja', 'w-codigo': 'codigo', 'w-correo': 'correo', 'w-video': 'video' };
const ACTS = { almacen: 'SAP', codigo: 'Programar', hoja: 'Excel', escribir: 'Escribir', correo: 'Correo', video: 'Vídeo', musica: 'Música', reunion: 'Reunión', diseno: 'Diseño', leer: 'Leer', '': 'Ausente' };
let kind = null;
function activity(k) { if (k === kind) return; kind = k; emit('act', { task: k || null, away: k === '' }); document.querySelectorAll('#acts button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); }
const front = w => { w.style.zIndex = ++top; if (KIND[w.id]) activity(KIND[w.id]); };
const buttons = () => document.querySelectorAll('[data-w]').forEach(b => b.classList.toggle('on', !wins[b.dataset.w].hidden));
function show(k) { wins[k].hidden = false; front(wins[k]); buttons(); }
function box(w, x, y, W, H) { Object.assign(w.style, { left: x + 'px', top: y + 'px', width: W + 'px', height: H + 'px' }); }
function layout() {
  const w = innerWidth, h = innerHeight - 56;
  if (w < 640) { box(wins.pedidos, w * 0.3, h * 0.43, w * 0.62, 226); box(wins.informe, 12, h * 0.62, w * 0.66, 210); box(wins.correo, w * 0.2, h * 0.55, w * 0.74, 250); box(wins.codigo, 14, h * 0.6, w * 0.76, 220); box(wins.video, w * 0.12, h * 0.57, w * 0.78, 240); box(wins.app, 8, 60, w - 16, h - 70); return; }
  box(wins.informe, w * 0.04, Math.max(362, h * 0.5), w * 0.4, Math.max(190, h * 0.36)); box(wins.pedidos, w * 0.5, Math.max(170, h * 0.29), w * 0.31, 246); box(wins.correo, w * 0.6, Math.max(300, h * 0.55), w * 0.35, 262);
  box(wins.codigo, w * 0.34, Math.max(300, h * 0.55), w * 0.36, 250); box(wins.video, w * 0.54, Math.max(280, h * 0.5), w * 0.36, 280);
  const W = Math.min(900, w - 60); box(wins.app, (w - W) / 2, 130, W, h - 160);
}
layout(); front(wins.pedidos); front(wins.informe); buttons();
for (const w of Object.values(wins)) {
  const head = w.querySelector('header'); let d = null;
  w.addEventListener('pointerdown', () => front(w));
  head.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; head.setPointerCapture(e.pointerId); d = [e.clientX - w.offsetLeft, e.clientY - w.offsetTop]; });
  head.addEventListener('pointermove', e => { if (d) { w.style.left = Math.min(innerWidth - 80, Math.max(80 - w.offsetWidth, e.clientX - d[0])) + 'px'; w.style.top = Math.min(innerHeight - 110, Math.max(0, e.clientY - d[1])) + 'px'; } });
  for (const t of ['pointerup', 'pointercancel']) head.addEventListener(t, () => { d = null; });
  w.querySelector('[data-x]').onclick = () => { w.hidden = true; buttons(); };
}
document.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => { const w = wins[b.dataset.w]; if (w.hidden) show(b.dataset.w); else if (+w.style.zIndex === top) { w.hidden = true; buttons(); } else front(w); }; });
$('home').onclick = () => { stop(); api.action({ type: 'home', away: !state.away }); };
function platforms() {
  const l = Object.values(wins).filter(w => !w.hidden).sort((a, b) => b.style.zIndex - a.style.zIndex).map(w => ({ id: w.id, x: w.offsetLeft, y: w.offsetTop, w: w.offsetWidth, h: w.offsetHeight }));
  const p = state.settings.windows ? Platforms.platformsFrom(l, { w: DESK.w, h: DESK.h }) : [], k = JSON.stringify(p); if (k !== lastPlat) { lastPlat = k; emit('plat', p); } return p;
}
setInterval(platforms, 40);
addEventListener('pointermove', e => run || emit('cur', { x: e.clientX, y: e.clientY }));
let lastW = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - lastW) > 60) { lastW = innerWidth; layout(); buttons(); } });

// ---------- la persona que trabaja ----------
const NAMES = { 'w-informe': 'el informe', 'w-pedidos': 'los pedidos', 'w-correo': 'el correo', 'w-codigo': 'el código', 'w-video': 'el vídeo', 'w-app': 'Bichitos' }, STOCK = [['Cables azules', 120], ['Conectores', 340], ['Etiquetas', 75], ['Total', '']];
const TEXT = ['Esta semana hemos preparado todos los pedidos a tiempo. ', 'Los conectores llegaron el martes y ya están revisados. ', 'Para la próxima semana queda pendiente el inventario del almacén.'];
const CODE = ['function saludar(nombre) {', "  return '¡Hola, ' + nombre + '!';", '}', '', "saludar('equipo');"].join('\n');
const pet = () => ov && ov.pets.values().next().value, hand = $('mano'), H = { x: innerWidth * 0.5, y: innerHeight * 0.6 };
const steady = q => q && !q.phase && !q.leaving && !q.drag && q.ground && q.mode !== 'crouch';
const alive = id => { if (run !== id) throw 0; };
const pause = async (ms, id) => { const end = Date.now() + ms; while (Date.now() < end) { alive(id); await wait(Math.min(80, end - Date.now())); } alive(id); };
async function until(f, id, ms = 9000) { const end = Date.now() + ms; while (Date.now() < end) { alive(id); if (f()) return true; await wait(60); } return false; }
const put = (x, y) => { H.x = x; H.y = y; hand.style.transform = `translate(${x}px,${y}px)`; emit('cur', { x, y }); };
async function tween(ms, id, f) { const t0 = performance.now(); for (;;) { alive(id); const t = Math.min(1, (performance.now() - t0) / ms); f(t * t * (3 - 2 * t)); if (t === 1) return; await new Promise(requestAnimationFrame); } }
async function moveTo(x, y, id) { const a = H.x, b = H.y, d = Math.hypot(x - a, y - b); await tween(350 + d * 0.9, id, e => put(a + (x - a) * e, b + (y - b) * e - Math.sin(e * Math.PI) * d * 0.06)); }
async function click(el, id, fx = 0.5, fy = 0.5) { const r = el.getBoundingClientRect(); await moveTo(r.x + r.width * fx, r.y + r.height * fy, id); hand.classList.add('clic'); await wait(130); hand.classList.remove('clic'); alive(id); }
async function type(el, text, id) { el.classList.add('typing'); try { for (const c of text) { el.textContent += c; el.closest('.in').scrollTop = 1e4; await pause(c === ' ' ? 75 : 38 + Math.random() * 50, id); } } finally { el.classList.remove('typing'); } }
async function drag(w, dx, dy, id) { await click(w.querySelector('header'), id, 0.35); front(w); const x = w.offsetLeft, y = w.offsetTop, a = H.x, b = H.y; await tween(1300, id, e => { w.style.left = x + dx * e + 'px'; w.style.top = y + dy * e + 'px'; put(a + dx * e, b + dy * e); }); }
async function open(k, id) { if (wins[k].hidden) { await click(document.querySelector(`[data-w=${k}]`), id); show(k); } else { await click(wins[k].querySelector('header'), id, 0.4); front(wins[k]); } }
function reset() { $('doc').textContent = ''; $('reply').textContent = $('code').textContent = ''; $('send').textContent = 'Enviar'; $('rows').innerHTML = STOCK.map(r => `<tr><td>${r[0]}</td><td></td></tr>`).join(''); }
const DOES = { almacen: 'escanea cajas en el almacén.', codigo: 'programa con su portátil.', hoja: 'repasa los números en su tabla.', escribir: 'escribe en su cuaderno.', correo: 'trae el correo.', video: 'come palomitas mirando el vídeo.', musica: 'baila con los auriculares.', reunion: 'habla en la reunión.', diseno: 'pinta con su paleta.', leer: 'lee su libro.' };
const doing = t => { $('gt').textContent = t; };

async function work(id) {
  const s = innerWidth < 640 ? 0.35 : 1, cell = i => $('rows').rows[i].cells[1];
  for (;;) {
    reset(); wins.app.hidden = wins.correo.hidden = wins.codigo.hidden = wins.video.hidden = true; layout(); show('pedidos'); show('informe');
    doing('Escribiendo el informe'); await open('informe', id); await click($('doc'), id, 0.3); await type($('doc'), TEXT[0], id); await type($('doc'), TEXT[1], id);
    doing('Colocando las ventanas'); await drag(wins.informe, 60 * s, -34 * s, id); await pause(500, id);
    doing('Rellenando los pedidos'); await open('pedidos', id);
    for (let i = 0; i < 3; i++) { await click(cell(i), id); await type(cell(i), String(STOCK[i][1]), id); }
    cell(3).textContent = '535'; await pause(700, id);
    doing('Programando'); await open('codigo', id); await click($('code'), id, 0.3); await type($('code'), CODE, id); await pause(1500, id);
    doing('Suena un recordatorio'); await until(() => pet() && !pet().phase, id); await api.action({ type: 'reminder/add', kind: 'once', text: 'Contestar a la reunión', at: Date.now() + 100 });
    if (await until(() => pet() && !pet().bubble.hidden && pet().current.alert, id, 4000)) { await pause(1500, id); const q = pet(); if (q) { await click(q.bubble, id); q.nextLine(); } }
    doing('Contestando el correo'); await open('correo', id); await click($('reply'), id, 0.2); await type($('reply'), 'Perfecto, nos vemos el jueves a las 12:00. Llevo el informe.', id); await click($('send'), id); $('send').textContent = 'Enviado'; await pause(900, id);
    doing('Tarea terminada'); await until(() => steady(pet()), id); await grow(); await pause(4300, id);
    doing('Descanso para ver un vídeo'); await open('video', id); await pause(9000, id); await click(wins.video.querySelector('[data-x]'), id); wins.video.hidden = true; buttons();
    doing('Cerrando el correo'); await click(wins.correo.querySelector('[data-x]'), id); wins.correo.hidden = true; buttons(); await pause(900, id);
    doing('Terminando el informe'); await open('informe', id); await click($('doc'), id, 0.6); await type($('doc'), TEXT[2], id);
    doing('Se levanta a por agua'); activity(''); await pause(6500, id); activity('escribir');
    doing('Entra en una reunión'); await click($('home'), id); await api.action({ type: 'home', away: true }); await until(() => !ov.pets.size, id, 16000); await pause(2600, id);
    doing('Vuelve de la reunión'); await click($('home'), id); await api.action({ type: 'home', away: false }); await until(() => steady(pet()), id); await pause(4000, id);
  }
}
// ---------- la mascota, por su cuenta entre las ventanas ----------
async function roam(id) {
  let prev = '';
  for (;;) {
    if (!await until(() => steady(pet()) && !pet().busy && !['hacer', 'sleep', 'happy'].includes(pet().mode) && kind !== '', id, 4000)) continue;
    const q = pet(), here = q.ground.id, all = platforms().filter(p => p.id !== here && p.x2 - p.x1 > 90), fresh = all.filter(p => p.id !== prev), p = (fresh.length ? fresh : all)[Math.floor(Math.random() * (fresh.length || all.length))];
    if (!p) { q.set('sit', 2000); await pause(2000, id); continue; }
    const [a, b] = q.span(), near = Math.min(p.x2 - 30, Math.max(p.x1 + 30, q.x)), from = Math.min(b, Math.max(a, near)), rise = q.f - p.y, g = q.ground; q.next = null;
    if (rise < 260 && Math.abs(near - from) < 460) q.walkTo(from, () => q.leap(near, p.y), true);
    else if (g.floor) { const side = p.right && p.x2 < DESK.w - 30 ? 1 : p.left && p.x1 > 30 ? -1 : 0; if (side) q.walkTo(side > 0 ? p.x2 : p.x1, () => q.startClimb(p, side), true); else q.decide(); }
    else { const s = p.x1 > q.x ? 1 : -1, x = s > 0 ? g.x2 : g.x1, tx = Math.min(DESK.w - 50, Math.max(50, x + s * 80)); q.walkTo(Math.min(DESK.w - 40, Math.max(40, x)), () => q.leap(tx, ov.floorY()), true); }
    prev = here; await until(() => steady(pet()) && pet().ground.id !== here && pet().mode !== 'walk', id, 9000);
    const n = pet(); if (steady(n) && !n.busy && n.mode !== 'happy') { n.goal = n.next = null; if (kind) n.mimic(4200 + Math.random() * 2500); else n.set('sit', 3000); } await pause(400, id);
  }
}
setInterval(() => {
  if (!run) return; const q = pet(), n = q ? q.data.name : 'Musgui', on = q && q.ground && NAMES[q.ground.id];
  const de = t => ('de ' + t).replace('de el ', 'del ');
  const t = !q ? 'está en casa, fuera de la vista.' : q.leaving ? 'se va a su casa.' : q.phase ? 'sale de su casa.' : q.mode === 'climb' ? `trepa por la ventana ${de(NAMES[q.hold && q.hold.id] || 'el informe')}.` : ['jump', 'fall', 'crouch'].includes(q.mode) ? 'salta entre las ventanas.' : q.mode === 'happy' ? 'lo celebra contigo.' : q.mode === 'sleep' ? 'aprovecha para dormir.' : q.mode === 'hacer' ? DOES[q.task] : on ? `${q.mode === 'walk' ? 'camina' : 'te acompaña'} encima ${de(on)}.` : 'camina por el escritorio.';
  const s = `${n} ${t}`; if ($('gp').textContent !== s) $('gp').textContent = s;
}, 250);

function stop() { if (!run) return; run = 0; hand.setAttribute('hidden', ''); const q = pet(); if (q) q.until = 0; $('tour').textContent = 'Seguir trabajando'; $('gt').textContent = 'Ahora mandas tú'; $('gp').textContent = 'Haz clic en la mascota, arrástrala o lánzala. Mueve o cierra las ventanas y mira qué hace.'; }
function play() { const id = run = Date.now(); hand.removeAttribute('hidden'); $('tour').textContent = 'Tomar el control'; const quiet = e => { if (e) throw e; }; if (state.away) api.action({ type: 'home', away: false }); work(id).catch(quiet); roam(id).catch(quiet); }
// Usa las reglas reales: deja a la mascota a una tarea de evolucionar y la termina.
async function grow() {
  const p = state.pets.find(p => p.active), s = Core.stageOf(p.xp); if (s === 3) p.xp = 0;
  p.xp = Math.max(p.xp, Core.xpForLevel(s === 1 || s === 3 ? 4 : 8) - 10); await api.action({ type: 'task/add', text: 'Enviar el informe' });
  await api.action({ type: 'task/toggle', id: state.tasks[state.tasks.length - 1].id });
}
$('tour').onclick = () => run ? stop() : play();
$('evo').onclick = async () => { if (state.away) await api.action({ type: 'home', away: false }); await grow(); };
for (const n of [$('layer'), ...Object.values(wins)]) n.addEventListener('pointerdown', () => stop());

$('acts').innerHTML = Object.entries(ACTS).map(([k, n]) => `<button data-k="${k}" aria-pressed="false">${n}</button>`).join('');
$('acts').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return; stop(); const k = b.dataset.k; kind = null; activity(k);
  if (state.away) await api.action({ type: 'home', away: false });
  $('gt').textContent = k ? 'Imita: ' + (k === 'almacen' ? 'SAP' : ACTS[k].toLowerCase()) : 'Te has levantado'; $('gp').textContent = k ? 'Así te acompaña cuando usas ese tipo de programa.' : 'Si llevas un rato sin usar el PC, se duerme hasta que vuelvas.';
  for (let i = 0; i < 160; i++) { const q = pet(); if (steady(q)) { calm(q); k ? q.mimic(12000) : q.set('sleep', 12000); return; } await wait(60); }
};
const calm = q => { q.closeMenu(); q.goal = q.next = null; };

// ---------- arranque ----------
async function load3d() {
  try {
    const r = await fetch('pet3d.js'); if (!r.ok) throw 0; const rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; $('gp').textContent = `${(n / 1e6).toFixed(1).replace('.', ',')} MB recibidos`; }
    const s = document.createElement('script'); s.textContent = await new Blob(parts).text(); document.head.append(s); if (window.Pet3D) return;
  } catch {}
  await new Promise(r => { const s = document.createElement('script'); s.src = 'pet3d.js'; s.onload = s.onerror = r; document.head.append(s); });
  if (!window.Pet3D) window.Pet3D = { init: async () => false };
}
(async () => {
  await load3d(); const root = $('panel').attachShadow({ mode: 'open' }); root.append($('pt').content.cloneNode(true)); await Pet3D.init();
  ov = startOverlay(api, DESK); panel = startPanel(api, root); $('gb').hidden = false; reset(); window.__demo = { ov, state, get run() { return run; } };
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) { run = 1; stop(); } else play();
})();
}
