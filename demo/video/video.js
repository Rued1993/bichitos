'use strict';
{
const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
const DESK = { layer: $('layer'), w: 1920, h: 1016 }, wins = ['erp', 'xls', 'mail', 'meet'].map($);
const state = Core.defaultState(); state.pets[0].xp = 168; state.settings.scale = 1.3; state.settings.walk = false;
let ov, top = 10, kind = null, H = { x: 1150, y: 700 }; const subs = {};
const emit = (k, v) => subs[k] && subs[k](v), copy = o => JSON.parse(JSON.stringify(o));
const api = { state: async () => copy(state), action: async a => { const ev = Core.apply(state, a, Date.now()); emit('State', copy(state)); ev.forEach(e => emit('Event', e)); return { ok: true }; }, hit() {}, vacant() {}, openPanel() {} };
for (const k of ['State', 'Event', 'Platforms', 'Cursor', 'Activity']) api['on' + k] = f => { subs[k] = f; };
const pet = () => ov.pets.values().next().value, ok = q => q && !q.phase && !q.leaving && q.ground && q.mode !== 'crouch' && q.mode !== 'walk';
async function until(f, max = 15000) { const e = Date.now() + max; while (!f() && Date.now() < e) await wait(33); if (!f()) window.__fail = (window.__fail || '') + String(f) + '\n'; }
const plats = () => Platforms.platformsFrom(wins.filter(w => !w.hidden && !w.closing).sort((a, b) => b.style.zIndex - a.style.zIndex).map(w => ({ id: w.id, x: w.offsetLeft, y: w.offsetTop, w: w.offsetWidth, h: w.offsetHeight })), DESK);

// ---------- contenido de las ventanas ----------
const CTL = '<div class="ctl"><svg viewBox="0 0 14 14"><path d="M1 7h12"/></svg><svg viewBox="0 0 14 14"><path d="M2 2h10v10H2z"/></svg><svg viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12"/></svg></div>';
wins.forEach(w => w.querySelector('header').insertAdjacentHTML('beforeend', CTL));
$('er').innerHTML = '<tr><td></td><td></td><td></td><td></td></tr>'.repeat(4);
const ROWS = [['Cable azul', 120, 135], ['Conectores', 340, 310], ['Etiquetas', 75, 90], ['Cinta', 60, 82]];
$('gr').innerHTML = ['', 'A', 'B', 'C', 'D', 'E'].map(c => `<div class="h">${c}</div>`).join('') + [['Artículo', 'Semana 1', 'Semana 2', 'Total', ''], ...ROWS.map(r => [r[0], '', '', '', '']), ['Total', '', '', '', '']].map((r, i) => `<div class="h">${i + 1}</div>` + r.map((c, j) => `<div class="${i === 0 || i === 5 ? 't' : j ? 'n' : ''}" id="g${i}${j}">${c}</div>`).join('')).join('');
$('ch').innerHTML = ROWS.map((r, i) => `<div id="b${i}" style="height:2%"><span>${r[0]}</span></div>`).join('');
const ICON = { m: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3', v: 'M3 7h11v10H3zM14 11l6-3v8l-6-3', h: 'M4 5h16v11H9l-5 4z', x: 'M4 14c5-5 11-5 16 0l-3 3-3-2v-3h-4v3l-3 2z' };
const PEOPLE = [['Marta', '#d7a13b', '#5d3b28', '#f0c4a0', '#b2453f'], ['Luis', '#4b8a9b', '#25222a', '#c98f68', '#e9e4d8'], ['Ana', '#8d6bb0', '#a8562d', '#f3cfb2', '#2e6d64'], ['Tú', '#6a9c6b', '#3a2c26', '#dba980', '#2f4a7d']];
$('tiles').innerHTML = PEOPLE.map(([n, bg, hair, skin, top], i) => `<div class="tile" id="p${i}"><svg viewBox="0 0 320 190" preserveAspectRatio="xMidYMax slice"><path fill="${bg}" d="M0 0h320v190H0z"/><path fill="#ffffff2e" d="M20 18h70v60H20zM240 0h12v190h-12z"/><g class="hd"><path fill="${hair}" d="${i % 2 ? 'M122 78c-4-52 80-52 76 0z' : 'M116 130c-12-100 100-100 88 0z'}"/><path fill="${skin}" d="M146 110h28v34h-28z"/><ellipse cx="160" cy="87" rx="33" ry="38" fill="${skin}"/><path fill="${hair}" d="M126 78c2-36 66-36 68 0-22-2-38-8-46-18-4 10-12 16-22 18z"/><circle cx="148" cy="88" r="3.6" fill="#2a2024"/><circle cx="172" cy="88" r="3.6" fill="#2a2024"/><ellipse class="mo" cx="160" cy="107" rx="8" ry="2.5" fill="#8c3a3a"/></g><path fill="${top}" d="M88 190c0-44 34-54 58-54 8 12 20 12 28 0 24 0 58 10 58 54z"/></svg><span>${n}</span></div>`).join('') + `<div class="cbar">${Object.values(ICON).map(d => `<i><svg viewBox="0 0 24 24"><path d="${d}"/></svg></i>`).join('')}</div>`;
const APPS = [['erp', '#24506b', 'M6 26V13l10-6 10 6v13M11 26v-8h10v8M11 22h10'], ['xls', '#2b7a59', 'M7 8h18v16H7zM7 13h18M7 19h18M14 8v16'], ['mail', '#3260a8', 'M6 9h20v14H6zM6 10l10 8 10-8'], ['meet', '#6a5bc0', 'M6 10h13v12H6zM19 15l7-4v10l-7-4']];
$('bar').innerHTML = APPS.map(([k, c, d]) => `<b id="t-${k}"><svg viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${c}"/><path d="${d}" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg></b>`).join('') + '<div id="clock">9:41<br>08/01/2027</div>';

// ---------- la persona ----------
const ease = t => t * t * (3 - 2 * t);
async function tween(ms, f) { const t0 = Date.now(); for (;;) { const t = Math.min(1, (Date.now() - t0) / ms); f(ease(t)); if (t === 1) return; await wait(16); } }
const put = (x, y) => { H = { x, y }; $('mano').style.transform = `translate(${x}px,${y}px)`; emit('Cursor', H); };
async function go(el, fx = 0.5, fy = 0.5) { const r = el.getBoundingClientRect(), x = r.x + r.width * fx, y = r.y + r.height * fy, a = H.x, b = H.y; await tween(300 + Math.hypot(x - a, y - b) * 0.55, e => put(a + (x - a) * e, b + (y - b) * e)); $('mano').style.scale = 0.82; await wait(110); $('mano').style.scale = 1; }
async function type(el, text, v = 48) { el.classList.add('typing', 'on'); for (const c of text) { el.textContent += c; await wait(c === ' ' ? v * 1.6 : v * (0.7 + Math.random() * 0.6)); } el.classList.remove('typing', 'on'); }
const act = k => { if (k !== kind) { kind = k; emit('Activity', { task: k, away: false }); } };
const bar = () => APPS.forEach(([k]) => { $('t-' + k).className = ($(k).hidden ? '' : 'run ') + (!$(k).hidden && +$(k).style.zIndex === top ? 'on' : ''); });
async function open(k, x, y, w, h) { await go($('t-' + k)); const n = $(k); Object.assign(n.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', zIndex: ++top, opacity: 0 }); n.hidden = false; bar(); await tween(260, e => { n.style.opacity = e; n.style.transform = `scale(${0.93 + 0.07 * e})`; }); n.style.transform = ''; }
async function close(k) { const n = $(k); await go(n.querySelector('.ctl svg:last-child')); n.closing = true; await tween(220, e => { n.style.opacity = 1 - e; n.style.transform = `scale(${1 - 0.07 * e})`; }); n.hidden = true; n.closing = false; n.style.transform = ''; bar(); }
async function cap(a, b) { if ($('cap').style.opacity > 0) await tween(180, e => { $('cap').style.opacity = 1 - e; }); $('c1').textContent = a; $('c2').textContent = b; await tween(260, e => { $('cap').style.opacity = e; }); }

// ---------- la mascota: mismas acciones que en la app ----------
const still = q => { q.goal = q.next = null; q.set('idle', 1e9); };
async function reach(k, start) { const q = pet(), there = () => q.ground && q.ground.id === k && ok(q); for (let i = 0; i < 6 && !there(); i++) { await until(() => ok(q)); while (!q.bubble.hidden) { q.queue = []; q.nextLine(); } still(q); start(q, plats().find(p => p.id === k)); await wait(60); await until(() => ok(q)); } if (!there()) window.__fail = (window.__fail || '') + 'no llega a ' + k + '\n'; still(q); }
const climb = (k, side) => reach(k, (q, p) => q.walkTo(side > 0 ? p.x2 : p.x1, () => q.startClimb(p, side), true));
const hop = (k, tx) => reach(k, (q, p) => { const [a, b] = q.span(); q.walkTo(Math.min(b, Math.max(a, tx)), () => q.leap(tx, p.y), true); });
// ya encima: camina a su sitio, la app detecta el programa y empieza a imitar
async function join(x, k) { const q = pet(); q.walkTo(x, null, true); await until(() => ok(q)); still(q); act(k); await wait(1500); if (q.mode !== 'hacer') window.__fail = (window.__fail || '') + 'no imita ' + k + '\n'; q.until = 1e12; }

async function film() {
  put(H.x, H.y); cap('Bichitos en tu día a día', 'La mascota sale de su casa y te acompaña'); await until(() => ok(pet())); await wait(900);
  // SAP
  cap('Cuando usas SAP', 'Se pone el casco, escanea cajas y las coloca');
  await open('erp', 900, 372, 800, 500);
  const a = climb('erp', 1).then(() => join(1420, 'almacen'));
  await go($('e0'), 0.3); await type($('e0'), '4500012873'); await go($('e1'), 0.3); await type($('e1'), '1010'); await go($('e2'), 0.3); await type($('e2'), 'Proveedor de ejemplo');
  const cells = [...$('er').rows]; const D = [['CB-1020', 'Cable azul', '135'], ['CN-3310', 'Conectores', '310'], ['ET-0075', 'Etiquetas', '90'], ['CT-0600', 'Cinta', '82']];
  for (let i = 0; i < 4; i++) { await go(cells[i].cells[0], 0.3); for (let j = 0; j < 3; j++) await type(cells[i].cells[j], D[i][j], 30); cells[i].cells[3].textContent = 'Recibido'; cells[i].cells[3].className = 'ok'; }
  await a; await wait(5200);
  // Excel
  cap('Cuando usas Excel', 'Salta a la otra ventana y repasa las gráficas contigo');
  await open('xls', 90, 420, 770, 540); const b = hop('xls', 800).then(() => join(600, 'hoja'));
  for (let i = 0; i < 4; i++) { await go($(`g${i + 1}1`)); await type($(`g${i + 1}1`), String(ROWS[i][1]), 34); await type($(`g${i + 1}2`), String(ROWS[i][2]), 34); $(`g${i + 1}3`).textContent = ROWS[i][1] + ROWS[i][2]; const v = (ROWS[i][1] + ROWS[i][2]) / 6.8; tween(500, e => { $('b' + i).style.height = 2 + v * e + '%'; }); }
  await go($('g53')); $('g53').classList.add('on'); await type($('fx'), '=SUMA(D2:D5)', 42); $('g51').textContent = 595; $('g52').textContent = 617; $('g53').textContent = 1212; await b; await wait(4200); $('g53').classList.remove('on');
  // Outlook
  cap('Cuando usas Outlook', 'Te trae el correo y te recuerda lo pendiente');
  await close('erp'); await open('mail', 905, 330, 880, 520); const c = hop('mail', 965).then(() => join(1290, 'correo'));
  await go($('re'), 0.2, 0.3); await type($('re'), 'Hola, Marta: hemos recibido 1.212 unidades. Te adjunto el resumen.', 44); await go($('snd')); $('snd').textContent = 'Enviado'; await c; await wait(900);
  await api.action({ type: 'reminder/add', kind: 'once', text: 'Reunión de equipo a las 9:45', at: Date.now() + 1 }); Core.tick(state, Date.now() + 5).forEach(e => emit('Event', e)); await wait(3000); await go(pet().bubble); pet().nextLine();
  // Teams
  cap('Cuando usas Teams', 'Se pone los auriculares y participa en la reunión');
  await close('xls'); await open('meet', 110, 470, 740, 500); const d = hop('meet', 790).then(() => join(480, 'reunion')); $('p0').classList.add('talk');
  await d; await wait(2600); $('p0').classList.remove('talk'); $('p2').classList.add('talk');
  cap('Viaja con tus ventanas', 'Si mueves la ventana, va encima'); const m = $('meet'); await go(m.querySelector('header'), 0.3); const hx = H.x, hy = H.y; for (const [dx, dy] of [[130, -50], [-130, 50]]) { const x = m.offsetLeft, y = m.offsetTop, px = H.x, py = H.y; await tween(1300, e => { m.style.left = x + dx * e + 'px'; m.style.top = y + dy * e + 'px'; put(px + dx * e, py + dy * e); }); await wait(250); }
  // evolución
  cap('Terminas una tarea y evoluciona', 'Gana experiencia contigo, con tareas y pomodoros'); const q = pet(); still(q); await api.action({ type: 'task/add', text: 'Resumen de entradas' }); await api.action({ type: 'task/toggle', id: state.tasks[0].id }); await wait(4600);
  // casa
  cap('¿Necesitas concentrarte?', 'Ctrl+Alt+B la manda a casa y desaparece'); await api.action({ type: 'home', away: true }); await until(() => !ov.pets.size, 20000); await wait(2400);
  await tween(700, e => { $('end').style.opacity = e; }); await wait(3200); window.__done = true;
}
window.__start = async () => {
  await Pet3D.init(); ov = startOverlay(api, DESK); let last = '';
  setInterval(() => { const p = plats(), k = JSON.stringify(p); if (k !== last) { last = k; emit('Platforms', p); } const t = Date.now() / 1000; document.querySelectorAll('.tile').forEach((n, i) => { n.querySelector('.hd').style.transform = `translateY(${Math.sin(t * 1.7 + i * 2) * 2.5}px)`; n.querySelector('.mo').setAttribute('ry', n.classList.contains('talk') ? 2.5 + Math.abs(Math.sin(t * 11)) * 5 : 2.5); }); }, 16);
  await until(() => ov.pets.size > 0); film();
};
}
