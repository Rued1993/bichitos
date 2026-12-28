'use strict';
const TIPS = ['¿Un vaso de agua?', 'Estira la espalda un momento.', 'Mira algo lejano 20 segundos.', 'Paso a paso, vas muy bien.', '¿Guardaste tu trabajo?', 'Relaja los hombros.'];
const SAY = { almacen: '¡A mover el almacén!', codigo: '¡A programar!', hoja: '¡Vamos con esos números!', escribir: 'Tomo nota contigo.', correo: '¡Hay correo!', video: '¿Me haces sitio? Traigo palomitas.', musica: '¡Temazo!', reunion: 'Estoy en la reunión.', diseno: '¡Qué bonito va quedando!', leer: 'Leemos juntos.' };
const NOTE = { almacen: '✓', codigo: '{ }', hoja: '+1', escribir: '…', correo: '✉', video: '★', musica: '♪', reunion: '…', diseno: '✦', leer: '…' };
const G = 2200, WALK = 62, RUN = 210, CLIMB = 170, BASE = 138, UNITS = 2.4, HOP = 250;
const pets = new Map();
let state = null, platforms = [], cursor = { x: -1e4, y: 0 }, task = null, settled = null, taskAt = 0, userAway = false, said = {}, use3d = false, lite = false, slow = 0, running = false, last = 0, tickN = 0, hitSent = '', lastHit = 0;
const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), pick = a => a[Math.floor(Math.random() * a.length)];
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const floorY = () => innerHeight - 7;
const place = (n, x, y, w, h) => Object.assign(n.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
function fitCanvas(c, px) { const n = Math.min(720, Math.round(px * (lite ? 0.8 : devicePixelRatio))); if (c.width !== n) c.width = c.height = n; }

class Pet {
  constructor(data) {
    this.root = el('div', 'pet'); this.view = el('div', 'view'); this.sprite = el('div', 'sprite');
    this.bubble = el('div', 'bubble'); this.menu = el('div', 'menu'); this.bubble.hidden = this.menu.hidden = true;
    this.root.append(this.view, this.sprite, this.bubble, this.menu); document.body.append(this.root);
    // x = centro, f = altura de los pies
    Object.assign(this, { x: home.x, f: floorY(), vx: 0, vy: 0, dir: -1, mode: 'idle', until: 0, queue: [], ground: { floor: true }, goal: null, k: 1, alpha: 0, ox: 0, oy: 0 });
    this.update(data);
    this.sprite.addEventListener('pointerdown', e => this.grab(e)); this.sprite.addEventListener('pointermove', e => this.move(e));
    for (const t of ['pointerup', 'pointercancel']) this.sprite.addEventListener(t, e => this.release(e));
    this.bubble.addEventListener('click', () => this.nextLine());
    this.phase = 'wait'; home.guest(this);
  }
  update(data) {
    const stage = Core.stageOf(data.xp), sig = JSON.stringify(data.design) + stage + use3d; this.data = data;
    if (sig !== this.sig) {
      this.sig = sig; if (this.c) this.c.dispose(); this.c = null; this.view.replaceChildren();
      if (use3d && !data.design.image) { this.c = Pet3D.creature(data.design, stage); this.canvas = el('canvas'); this.view.append(this.canvas); this.dirty = true; }
      else { this.flip = el('div', 'flip'); this.flip.style.height = '100%'; this.flip.innerHTML = Creature.svg(data.design, stage); this.view.append(this.flip); }
    }
    const s = this.size = Math.round(BASE * state.settings.scale * [0, 0.9, 1, 1.12][stage]), u = s / UNITS;
    if (this.c) { const v = Pet3D.VIEW * u; place(this.view, -v / 2, -v + Pet3D.GROUND * u, v, v); this.view.style.transformOrigin = `50% ${v - Pet3D.GROUND * u}px`; fitCanvas(this.canvas, v); }
    else { place(this.view, -s / 2, -s, s, s); this.view.style.transformOrigin = '50% 100%'; }
    place(this.sprite, -s * 0.4, -s * 1.02, s * 0.8, s * 1.02);
    if (!this.menu.hidden) this.fillMenu();
  }
  set(mode, ms = 1e9) { this.mode = mode; this.until = performance.now() + ms; }
  get busy() { return !this.menu.hidden || !this.bubble.hidden; }

  // ---------- decisiones ----------
  span() { const g = this.ground, m = this.size * 0.4; return g && !g.floor ? [g.x1 + 24, g.x2 - 24] : [m, innerWidth - m]; }
  walkTo(x, then, run) { this.goal = { x, then, run }; this.dir = x < this.x ? -1 : 1; this.set('walk'); }
  decide() {
    if (userAway) return this.set('sleep', 6000);
    if (task && !this.alone && Math.random() < 0.62) return this.mimic();
    this.alone = false;
    this.goal = null; const r = Math.random(), up = this.ground && !this.ground.floor, [a, b] = this.span();
    if (!state.settings.walk) return r < 0.12 && !state.pomodoro ? this.set('sleep', rand(12e3, 25e3)) : r < 0.3 ? this.set('sit', rand(5e3, 1e4)) : this.set('idle', rand(3e3, 8e3));
    if (r < 0.34 && this.explore()) return;
    if (r < 0.62) return this.walkTo(clamp(this.x + rand(120, 480) * (Math.random() < 0.5 ? -1 : 1), a, b));
    if (r < (up ? 0.82 : 0.7)) return this.set('sit', rand(6e3, 14e3));
    if (r > 0.94 && !state.pomodoro) return this.set('sleep', rand(12e3, 25e3));
    if (r > 0.9) return this.set('wave', 2200);
    this.set('idle', rand(2500, 6000));
  }
  // Imita lo que hace la persona durante un rato y luego sigue paseando.
  mimic(ms = rand(9e3, 18e3)) { if (!task) return this.set('idle', 2000); this.goal = this.next = null; this.task = task; this.alone = Math.random() < 0.5; this.set('hacer', ms); }
  // Busca otra ventana: salta si está cerca, trepa por el lateral si está alta, o baja al suelo.
  explore() {
    const here = this.ground, ways = [];
    for (const p of platforms) {
      if (here && p.id === here.id && p.x1 === here.x1) continue;
      const rise = this.f - p.y, [a, b] = this.span(), near = clamp(this.x, p.x1 + 30, p.x2 - 30), from = clamp(near, a, b);
      if (rise < HOP && Math.abs(near - from) < 420) ways.push(() => this.walkTo(clamp(from + rand(-60, 60), a, b), () => this.leap(near + clamp(from - near, -20, 20), p.y)));
      else if (rise >= HOP && here && here.floor) for (const s of [-1, 1]) {
        const x = s < 0 ? p.x1 : p.x2;
        if ((s < 0 ? p.left : p.right) && x > 30 && x < innerWidth - 30) ways.push(() => this.walkTo(x, () => this.startClimb(p, s)));
      }
    }
    if (here && !here.floor) ways.push(() => { const s = this.x - here.x1 < here.x2 - this.x ? -1 : 1, x = s < 0 ? here.x1 : here.x2; this.walkTo(clamp(x, 40, innerWidth - 40), () => this.leap(clamp(x + s * rand(70, 170), 40, innerWidth - 40), floorY())); });
    if (!ways.length) return false;
    pick(ways)(); return true;
  }
  leap(tx, ty) { this.dir = tx < this.x ? -1 : 1; this.set('crouch', 230); this.next = () => {
    const apex = Math.min(this.f, ty) - rand(45, 80); this.vy = -Math.sqrt(2 * G * (this.f - apex)); this.vx = (tx - this.x) / (-this.vy / G + Math.sqrt(2 * (ty - apex) / G)); this.ground = null; this.set('jump');
  }; }
  startClimb(p, side) {
    const hold = { id: p.id, side }, w = this.wall(hold); if (!w) return this.decide();
    if (this.f > w.bottom - 8) { this.set('crouch', 260); this.next = () => { this.vy = -Math.sqrt(2 * G * (this.f - w.bottom + 40)); this.vx = 0; this.ground = null; this.hold = hold; this.set('jump'); }; }
    else { this.ground = null; this.hold = hold; this.set('climb'); }
  }
  wall(h) { const p = platforms.find(p => p.id === h.id && (h.side < 0 ? p.left : p.right)); return p && { x: h.side < 0 ? p.x1 : p.x2, y: p.y, bottom: p.y + p.h }; }

  // ---------- física ----------
  // Si la ventana se mueve, la mascota viaja con ella; si desaparece, cae.
  ride() {
    const g = this.ground; if (!g || g.floor) return;
    const same = platforms.filter(p => p.id === g.id); let n = null, x = this.x;
    if (same.length) { x = this.x + same[0].wx - g.wx; n = same.find(p => x >= p.x1 - 6 && x <= p.x2 + 6); }
    if (!n) { this.ground = null; this.goal = null; this.vx = this.vy = 0; this.set('fall'); return; }
    this.ox += this.x - x; this.oy += this.f - n.y; this.x = x; this.f = n.y; if (this.goal) this.goal.x += n.wx - g.wx; this.ground = n;
  }
  land(g, y) {
    const hard = this.vy > 1500; this.f = y; this.vy = this.vx = 0; this.ground = g; this.hold = null; this.goal = null;
    this.set('crouch', 160); this.next = () => this.leaving ? this.headHome() : this.set(hard ? 'happy' : 'idle', hard ? 900 : rand(500, 1800));
  }
  step(dt, now) {
    if (this.phase) return this.door(dt);
    if (this.drag) return;
    if (this.mode === 'climb') {
      const w = this.hold && this.wall(this.hold);
      if (!w) { this.hold = null; this.vx = this.vy = 0; return this.set('fall'); }
      this.x += (w.x - this.x) * Math.min(1, dt * 14); this.f = Math.max(w.y - 1, this.f - CLIMB * dt);
      if (this.f <= w.y) { this.vy = -430; this.vx = -this.hold.side * 115; this.dir = -this.hold.side; this.hold = null; this.set('jump'); }
      return;
    }
    if (!this.ground) {
      const prev = this.f; this.vy += G * dt; this.f += this.vy * dt; this.x += this.vx * dt;
      if (this.hold) { const w = this.wall(this.hold); if (!w) this.hold = null; else if (this.vy > -500 && this.f < w.bottom - 6 && this.f > w.y) { this.vx = this.vy = 0; return this.set('climb'); } }
      if (this.thrown && this.f - this.size < 0 && this.vy < 0) { this.f = this.size; this.vy = 0; }
      const m = this.size * 0.4; if (this.x < m || this.x > innerWidth - m) { this.x = clamp(this.x, m, innerWidth - m); this.vx *= -0.5; }
      if (this.vy > 0) {
        if (this.mode !== 'happy') this.mode = this.vy > 350 ? 'fall' : 'jump';
        const p = platforms.find(p => prev <= p.y + 1 && this.f >= p.y && this.x >= p.x1 && this.x <= p.x2);
        if (p) { this.thrown = false; return this.land(p, p.y); }
        if (this.f >= floorY()) { this.thrown = false; return this.land({ floor: true }, floorY()); }
      }
      return;
    }
    if (this.ground.floor) this.f = floorY();
    if (this.mode === 'walk') {
      if (this.busy && !this.leaving) { this.goal = null; return this.set('idle', 1800); }
      if (!this.goal) return this.decide();
      const [a, b] = this.span(), tx = this.goal.then ? this.goal.x : clamp(this.goal.x, a, b), d = tx - this.x, v = (this.goal.run ? RUN : WALK) * dt;
      this.dir = d < 0 ? -1 : 1;
      if (Math.abs(d) <= v) { this.x = tx; const f = this.goal.then; this.goal = null; if (f) f(); else this.set('idle', rand(800, 4000)); } else this.x += Math.sign(d) * v;
      return;
    }
    if (this.mode === 'hacer' && settled && settled === task && this.task !== task) this.task = task;
    if (now > this.until) {
      if (this.next) { const f = this.next; this.next = null; f(); }
      else if (this.leaving) this.headHome(); else if (this.busy) { this.mode === 'hacer' ? this.until = now + 1500 : this.set('idle', 1500); } else this.decide();
    }
  }

  // ---------- casa ----------
  goHome() { if (this.leaving) return; this.leaving = true; this.closeMenu(); this.queue = []; this.nextLine(); home.call(this); if (this.drag) return; if (this.phase) return; this.next = null; if (this.mode === 'climb') { this.hold = null; this.vx = this.vy = 0; this.set('fall'); } else if (this.ground) this.headHome(); }
  headHome() {
    if (this.ground.floor) return this.walkTo(home.x, () => { this.phase = 'in'; this.pt = 0; }, true);
    const g = this.ground, x = clamp(home.x, g.x1 + 24, g.x2 - 24); this.walkTo(x, () => this.leap(clamp(home.x, x - 260, x + 260), floorY()), true);
  }
  stay() { this.leaving = false; this.goal = null; if (this.phase === 'in') { this.phase = 'out'; this.pt = 1 - this.pt; } else if (this.ground && !this.phase) this.set('happy', 1200); home.done(this); }
  door(dt) {
    if (this.phase === 'wait') { this.alpha = 0; if (!home.ready(this)) return; this.phase = 'out'; this.pt = 0; }
    if (this.phase === 'in' && !home.isOpen()) { this.set('idle'); return; }
    this.pt = Math.min(1, this.pt + dt / 1.1); const t = this.phase === 'in' ? this.pt : 1 - this.pt, e = t * t * (3 - 2 * t);
    this.x = home.x; this.k = 1 - 0.52 * e; this.f = floorY() - home.sill * e; this.alpha = clamp((1 - t) * 4, 0, 1); this.mode = 'walk';
    if (this.pt < 1) return;
    if (this.phase === 'in') { home.done(this); this.remove(); pets.delete(this.data.id); return; }
    this.phase = null; this.k = this.alpha = 1; home.done(this); if (this.leaving) { this.leaving = false; return this.goHome(); }
    this.set('wave', 1700); this.next = () => this.walkTo(clamp(home.x - rand(180, 620), 60, innerWidth - 60));
  }

  // ---------- dibujo ----------
  render(dt) {
    this.ox *= Math.exp(-16 * dt); this.oy *= Math.exp(-16 * dt);
    const x = this.x + this.ox, f = this.f + this.oy, m = this.mode;
    this.root.style.transform = `translate(${x.toFixed(1)}px,${f.toFixed(1)}px)`; this.view.style.opacity = this.phase ? this.alpha : 1;
    const moving = ['walk', 'jump', 'fall', 'climb', 'drag', 'happy', 'crouch'].includes(m) || this.phase;
    this.acc = (this.acc || 0) + dt;
    if (this.c) {
      this.view.style.transform = this.k !== 1 ? `scale(${this.k.toFixed(3)})` : '';
      if (this.dirty || moving || tickN % (m === 'sleep' ? 4 : 2) === 0) {
        const s = this.size, dx = cursor.x - x, dy = cursor.y - (f - s * 0.6), near = Math.hypot(dx, dy) < 700 && m !== 'climb' && m !== 'walk';
        const yaw = this.phase === 'in' ? Math.PI : this.phase ? 0 : m === 'climb' ? Math.PI : m === 'walk' || m === 'jump' || (m === 'fall' && Math.abs(this.vx) > 60) ? this.dir * 1.05 : m === 'crouch' && this.next && this.goal ? this.dir * 0.8 : m === 'hacer' ? ({ codigo: 0.55, escribir: 0.4, leer: 0.25 }[this.task] || 0) : m === 'idle' ? this.dir * 0.22 : 0;
        this.c.update(this.acc, { mode: m, task: this.task, yaw, snap: this.phase === 'out' && this.pt < 0.05, look: near ? { x: clamp(dx / 260, -1, 1), y: clamp(-dy / 260, -1, 1) } : null, speed: this.goal && this.goal.run ? 17 : 9, vx: this.vx, vy: this.vy, air: !this.ground || !!this.drag || m === 'climb' });
        this.c.draw(this.canvas); this.acc = 0; this.dirty = false;
      }
    } else {
      this.flip.className = 'flip ' + ({ walk: 'walk', climb: 'walk', sleep: 'sleep', happy: 'happy', hacer: 'happy', drag: 'happy', wave: 'happy' }[m] || '');
      this.view.style.transform = `scale(${this.dir < 0 ? -this.k : this.k},${this.k})`;
    }
    const now = performance.now(); if (m === 'sleep' && now > (this.zAt || 0)) { this.zAt = now + 1800; this.puff('zzz', 'z', this.size * 0.3); }
    if (m === 'hacer' && (!this.c || this.task === 'musica') && now > (this.nAt || 0)) { this.nAt = now + 1500; this.puff('zzz', NOTE[this.task], this.size * rand(-0.45, 0.3)); }
    for (const box of [this.menu, this.bubble]) if (!box.hidden) {
      const half = box.offsetWidth / 2 + 6; box.style.setProperty('--shift', Math.max(0, half - x) - Math.max(0, x + half - innerWidth) + 'px');
      const up = this.size * 1.22 + 6, below = f - up < box.offsetHeight + 6; // sin sitio arriba, se coloca más abajo sin salirse
      box.style.bottom = below ? 'auto' : up + 'px'; box.style.top = below ? Math.min(14, innerHeight - f - box.offsetHeight - 6) + 'px' : 'auto';
    }
  }
  puff(cls, text, x = -10) { const n = el('div', cls, text); n.style.left = x + 'px'; n.style.top = -this.size * 1.15 + 'px'; this.root.append(n); setTimeout(() => n.remove(), 1600); }

  // ---------- ratón ----------
  grab(e) {
    if (e.button !== 0 || this.phase) return; this.sprite.setPointerCapture(e.pointerId);
    this.drag = { ox: e.clientX - this.x, oy: e.clientY - this.f, sx: e.clientX, sy: e.clientY, t: e.timeStamp, was: this.mode }; sendHit(true);
  }
  move(e) {
    const d = this.drag; if (!d) return;
    if (!d.moved) { if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return; d.moved = true; this.root.classList.add('dragging'); this.closeMenu(); this.goal = this.next = this.hold = null; this.ground = null; this.set('drag'); }
    const nx = clamp(e.clientX - d.ox, 20, innerWidth - 20), ny = clamp(e.clientY - d.oy, this.size, floorY()), dt = Math.max(8, e.timeStamp - d.t) / 1000;
    this.vx = this.vx * 0.5 + (nx - this.x) / dt * 0.5; this.vy = this.vy * 0.5 + (ny - this.f) / dt * 0.5; this.x = nx; this.f = ny; d.t = e.timeStamp;
  }
  release(e) {
    const d = this.drag; if (!d) return; this.drag = null; this.root.classList.remove('dragging'); sendHit(true);
    if (!d.moved) return this.menu.hidden ? this.openMenu() : this.closeMenu();
    if (e.timeStamp - d.t > 80) this.vx = this.vy = 0;
    this.vx = clamp(this.vx * 0.6, -1000, 1000); this.vy = clamp(this.vy * 0.6, -1100, 1000); this.thrown = true; this.set('fall');
  }
  caress() { this.closeMenu(); this.set('happy', 2200); this.puff('heart', '♥'); api.action({ type: 'pet/caress', id: this.data.id }); }
  openMenu() {
    if (this.leaving) return; for (const p of pets.values()) p.closeMenu();
    this.fillMenu(); this.menu.hidden = false; this.bubble.style.visibility = 'hidden'; if (this.ground) { this.goal = this.next = null; this.set('idle', 4000); }
  }
  closeMenu() { this.menu.hidden = true; this.bubble.style.visibility = ''; }
  fillMenu() {
    const head = el('header'); head.append(el('span', '', this.data.name), el('span', '', 'Nv. ' + Core.levelOf(this.data.xp)));
    const item = (label, fn) => { const b = el('button', '', label); b.onclick = () => { this.closeMenu(); fn(); }; return b; };
    const todo = state.tasks.filter(t => !t.done), act = a => () => api.action(a), others = state.pets.filter(p => p.active).length > 1;
    this.menu.replaceChildren(head,
      item('Mandar a casa', act(others ? { type: 'pet/toggle', id: this.data.id } : { type: 'home', away: true })),
      ...(others ? [item('Mandar todas a casa', act({ type: 'home', away: true }))] : []),
      item('Acariciar', () => this.caress()),
      state.pomodoro ? item('Detener pomodoro', act({ type: 'pomodoro/stop' })) : item('Empezar pomodoro', act({ type: 'pomodoro/start' })),
      item(todo.length ? `Tareas pendientes (${todo.length})` : 'Añadir una tarea', () => api.openPanel('tareas')),
      item('Nuevo recordatorio', () => api.openPanel('recordatorios')),
      ...state.shortcuts.slice(0, 4).map(s => item('Abrir ' + s.name, async () => { const r = await api.openShortcut(s.id); if (!r.ok) this.say(r.error || 'No se pudo abrir.'); })),
      item('Abrir Bichitos', () => api.openPanel('mascotas')));
  }
  say(text, alert) {
    if (alert) this.queue.unshift({ text, alert }); else this.queue.push({ text });
    if (this.bubble.hidden || (alert && !this.current.alert)) this.nextLine();
  }
  nextLine() {
    clearTimeout(this.sayTimer); const m = this.current = this.queue.shift(); this.bubble.hidden = !m; if (!m) return;
    this.bubble.textContent = m.text; this.bubble.classList.toggle('alert', !!m.alert);
    if (this.mode === 'sleep') this.set('idle', 3000);
    this.sayTimer = setTimeout(() => this.nextLine(), m.alert ? 60000 : 4500);
  }
  evolve() { this.root.classList.add('evolving'); setTimeout(() => this.root.classList.remove('evolving'), 1700); if (this.ground && !this.phase) this.set('happy', 4000); }
  remove() { clearTimeout(this.sayTimer); if (this.c) this.c.dispose(); this.root.remove(); if (this.drag) sendHit(true); }
}

// La casa sube desde abajo cuando alguien entra o sale, y después se esconde.
const home = {
  x: 0, sill: 0, rise: 0, open: 0, turn: 0, guests: new Set(), line: [], idleAt: 0,
  setup() {
    this.root = el('div', 'house'); this.view = el('div', 'view'); this.sprite = el('div', 'sprite'); this.root.append(this.view, this.sprite); document.body.append(this.root);
    this.sprite.onclick = () => api.action({ type: 'home', away: !state.away }); this.build();
  },
  build() { this.view.replaceChildren(); if (this.c) this.c.dispose(); this.c = null; if (use3d) { this.c = Pet3D.house(); this.canvas = el('canvas'); this.view.append(this.canvas); } this.fit(); },
  fit() {
    const s = BASE * (state ? state.settings.scale : 1) * 1.55, u = s / UNITS, v = 3.75 * u; this.size = s; this.x = innerWidth - v * 0.5; this.height = v; this.lift = 0.24 * u; this.sill = 0.44 * u;
    place(this.view, -v / 2, -v + 0.42 * u, v, v); place(this.sprite, -s * 0.5, -s * 1.3, s, s * 1.3); if (this.c) fitCanvas(this.canvas, v);
  },
  call(p) { this.guests.add(p); },
  guest(p) { this.guests.add(p); this.line.push(p); },
  done(p) { this.guests.delete(p); this.line = this.line.filter(q => q !== p); this.idleAt = performance.now() + 1100; },
  isOpen() { return this.rise > 0.97 && this.open > 0.8; },
  ready(p) { return this.isOpen() && this.line[0] === p; },
  get shown() { return this.guests.size > 0 || performance.now() < this.idleAt || (state && state.settings.keepHouse); },
  step(dt) {
    const near = [...this.guests].some(p => p.phase || (p.ground && p.ground.floor && Math.abs(p.x - this.x) < 260)), want = this.shown ? 1 : 0;
    this.open += ((near && this.rise > 0.9 ? 1 : 0) - this.open) * (1 - Math.exp(-6 * dt));
    if (!want && this.open > 0.1) return this.paint(dt); // primero cierra la puerta
    this.rise = clamp(this.rise + (want - this.rise > 0 ? 1 : want < this.rise ? -1 : 0) * dt / 0.7, 0, 1); this.paint(dt);
  },
  paint(dt) {
    this.root.hidden = this.rise <= 0; if (this.root.hidden) return;
    const r = this.rise, e = 1 - (1 - r) ** 3; this.root.style.transform = `translate(${this.x}px,${floorY() - this.lift + (1 - e) * this.height}px)`;
    const calm = r === 1 && !this.guests.size && this.open < 0.02; if (this.c && (!calm || tickN % 6 === 0)) { this.c.update(calm ? dt * 6 : dt, { open: this.open > 0.05 && this.guests.size ? 1 : 0, lit: state.away || this.guests.size ? 1 : 0 }); this.c.draw(this.canvas); }
  }
};

function onActivity(a) {
  const back = userAway && !a.away; userAway = a.away; task = state && state.settings.mimic ? a.task : null; const mine = ++taskAt;
  // Espera un momento, por si solo se está cambiando de ventana.
  setTimeout(() => {
    if (mine !== taskAt) return; settled = task;
    const free = [...pets.values()].filter(p => p.ground && !p.phase && !p.leaving && !p.drag && p.menu.hidden && !['crouch', 'happy'].includes(p.mode));
    for (const p of free) { if (userAway) { p.goal = p.next = null; p.set('sleep', 6000); } else if (task) p.mimic(); else if (['hacer', 'sleep'].includes(p.mode)) p.until = 0; }
    const now = Date.now(); if (free.length && !userAway && (back || (task && !(now - said[task] < 20 * 60000)))) { if (task) said[task] = now; if (state.settings.tips) free[0].say(back ? '¡Has vuelto!' : SAY[task]); }
  }, 1400);
}
function sync(s) {
  state = s; home.fit();
  const out = s.away ? [] : s.pets.filter(p => p.active);
  for (const [id, p] of pets) if (!out.some(a => a.id === id)) {
    if (!s.pets.some(q => q.id === id)) { home.done(p); p.remove(); pets.delete(id); }
    else if (p.phase === 'wait') { home.done(p); p.remove(); pets.delete(id); }
    else p.goHome();
  }
  for (const d of out) { const p = pets.get(d.id); if (p) { p.update(d); if (p.leaving) p.stay(); } else pets.set(d.id, new Pet(d)); }
  wake();
}
function onEvent(e) {
  const out = [...pets.values()].filter(p => !p.phase && !p.leaving), p = pets.get(e.petId) || (!e.petId && (out[0] || pets.values().next().value));
  if (!p) return;
  if (e.type === 'evolve') p.evolve();
  if (e.type === 'cheer' || e.type === 'pomodoro') for (const q of out) if (q.ground && !q.drag) { q.goal = q.next = null; q.set('happy', 3000); q.puff('heart', '♥'); }
  p.say(e.text, e.type === 'reminder' || e.type === 'pomodoro');
}

// Informa al proceso principal de qué zonas deben recibir clics.
function sendHit(force) {
  const rects = [], add = n => { const r = n.getBoundingClientRect(); rects.push({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }); }; let drag = false;
  for (const p of pets.values()) { if (p.phase) continue; add(p.sprite); if (p.drag) drag = true; if (!p.menu.hidden) add(p.menu); else if (!p.bubble.hidden) add(p.bubble); }
  if (state && state.settings.keepHouse && home.rise === 1) add(home.sprite);
  const key = JSON.stringify([rects, drag]); if (force || key !== hitSent) { hitSent = key; api.hit(rects, drag); }
}
function frame(now) {
  if (!running) return; const raw = now - last, dt = clamp(raw / 1000, 0, 0.05); last = now; tickN++;
  home.step(dt); for (const p of [...pets.values()]) p.step(dt, now); for (const p of pets.values()) p.render(dt);
  // Equipos sin aceleración gráfica: menos resolución y sin sombras.
  if (!lite && use3d) { slow = clamp(slow + (raw > 45 ? 1 : -2), 0, 60); if (slow === 60) { lite = true; Pet3D.lite(); home.fit(); for (const p of pets.values()) p.update(p.data); } }
  if (now - lastHit > 80) { lastHit = now; sendHit(); }
  if (!pets.size && home.rise <= 0) { running = false; sendHit(true); api.vacant(true); return; } // todas en casa: consumo cero
  requestAnimationFrame(frame);
}
function wake() { if (running || (!pets.size && !(state && state.settings.keepHouse))) return; running = true; last = performance.now(); api.vacant(false); requestAnimationFrame(frame); }
setInterval(() => {
  const out = [...pets.values()].filter(p => p.mode !== 'sleep' && !p.phase && !p.leaving && !p.busy);
  if (state && state.settings.tips && !state.pomodoro && out.length) pick(out).say(pick(TIPS));
}, 12 * 60000);
api.onPlatforms(p => { platforms = p; for (const q of pets.values()) q.ride(); }); api.onCursor(c => { cursor = c; }); api.onActivity(onActivity);
addEventListener('resize', () => { home.fit(); for (const p of pets.values()) p.x = clamp(p.x, 40, innerWidth - 40); });
Pet3D.init().then(async r => {
  use3d = r; home.setup(); api.onState(sync); api.onEvent(onEvent); sync(await api.state());
  const p = pets.values().next().value; if (p) setTimeout(() => p.say('¡Hola! Haz clic en mí.'), 3000);
});
