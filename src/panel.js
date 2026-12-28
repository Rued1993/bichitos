'use strict';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const TABS = { mascotas: 'Mascotas', tareas: 'Tareas', recordatorios: 'Recordatorios', pomodoro: 'Pomodoro', atajos: 'Atajos', ajustes: 'Ajustes' };
const PART_NAMES = { body: 'Cuerpo', ears: 'Orejas', tail: 'Cola', pattern: 'Dibujo', eyes: 'Ojos', element: 'Elemento' };
const COLOR_NAMES = { primary: 'Principal', secondary: 'Secundario', accent: 'Detalle' };
let state, edit = null, toastTimer;

function toast(text) { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3800); }
async function act(a) { const r = await api.action(a); if (!r.ok) toast(r.error || 'No se pudo completar la acción.'); return r.ok; }
const button = (label, fn, aria) => { const b = el('button', '', label); b.type = 'button'; b.onclick = fn; if (aria) b.setAttribute('aria-label', aria); return b; };

for (const [id, name] of Object.entries(TABS)) { const b = button(name, () => showTab(id)); b.dataset.tab = id; $('tabs').append(b); }
function showTab(id) {
  if (!Object.hasOwn(TABS, id)) id = 'mascotas';
  document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === id));
  document.querySelectorAll('nav button').forEach(b => b.dataset.tab === id ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const f = { tareas: 'task-text', recordatorios: 'rem-text' }[id]; if (f) $(f).focus();
}

// --- Mascotas ---
// Retratos 3D: se conservan entre repintados y solo se animan los que están a la vista.
const portraits = new Map(); let use3d = false;
function portrait(key, design, stage, px) {
  let p = portraits.get(key); const sig = JSON.stringify(design) + stage;
  if (p && p.sig === sig) return p.node;
  if (p && p.c) p.c.dispose();
  if (!use3d || design.image) { const n = el('div'); n.style.height = '100%'; n.innerHTML = Creature.svg(design, stage); portraits.set(key, { sig, node: n }); return n; }
  const node = p && p.c ? p.node : el('canvas'); node.width = node.height = Math.round(px * devicePixelRatio);
  portraits.set(key, { sig, node, c: Pet3D.creature(design, stage), yaw: (p && p.yaw) || 0 }); return node;
}
function dropPortrait(key) { const p = portraits.get(key); if (p && p.c) p.c.dispose(); portraits.delete(key); }
let spin = null, lastDraw = performance.now();
$('preview').onpointerdown = e => { $('preview').setPointerCapture(e.pointerId); spin = e.clientX; };
$('preview').onpointermove = e => { const p = portraits.get('edit'); if (spin !== null && p) { p.yaw = (p.yaw || 0) + (e.clientX - spin) / 90; spin = e.clientX; } };
$('preview').onpointerup = $('preview').onpointercancel = () => { spin = null; };
(function draw(now) {
  requestAnimationFrame(draw); if (!now || now - lastDraw < 32) return;
  const dt = (now - lastDraw) / 1000; lastDraw = now;
  for (const p of portraits.values()) if (p.c && p.node.isConnected && p.node.offsetParent) { p.c.update(dt, { mode: p.mode || 'idle', yaw: p.yaw || 0 }); p.c.draw(p.node); }
})();

function renderGallery() {
  $('home-btn').textContent = state.away ? 'Llamar mascotas' : 'Mandar todas a casa'; $('home-btn').onclick = () => act({ type: 'home', away: !state.away });
  for (const k of [...portraits.keys()]) if (k !== 'edit' && !state.pets.some(p => p.id === k)) dropPortrait(k);
  $('gallery').replaceChildren(...state.pets.map(p => {
    const lvl = Core.levelOf(p.xp), a = Core.xpForLevel(lvl), b = Core.xpForLevel(lvl + 1);
    const out = p.active && !state.away, c = el('article', 'card' + (out ? '' : ' off')), art = el('div', 'art'), info = el('p'), bar = el('progress'), acts = el('div', 'acts');
    art.append(portrait(p.id, p.design, Core.stageOf(p.xp), 170));
    c.onmouseenter = () => { const q = portraits.get(p.id); if (q) q.mode = 'happy'; }; c.onmouseleave = () => { const q = portraits.get(p.id); if (q) q.mode = 'idle'; };
    info.innerHTML = Creature.elementIcon(p.design.element); info.append(`${Core.OPTIONS.element[p.design.element]}, nivel ${lvl}`);
    bar.max = b - a; bar.value = p.xp - a; bar.title = `${p.xp - a} de ${b - a} de experiencia`; bar.setAttribute('aria-label', 'Experiencia');
    const del = button('Borrar', () => { if (del.dataset.sure) act({ type: 'pet/delete', id: p.id }); else { del.dataset.sure = 1; del.textContent = '¿Seguro?'; setTimeout(() => { delete del.dataset.sure; del.textContent = 'Borrar'; }, 3000); } });
    acts.append(button(out ? 'A casa' : 'Llamar', () => act({ type: 'pet/toggle', id: p.id }), out ? `Mandar a ${p.name} a casa` : `Llamar a ${p.name}`), button('Editar', () => openEditor(p)), del);
    c.append(art, el('h3', '', p.name), info, bar, acts);
    return c;
  }));
}
for (const [k, title] of Object.entries(PART_NAMES)) {
  const f = el('fieldset'), chips = el('div', 'chips'); f.append(el('legend', '', title), chips);
  for (const [v, name] of Object.entries(Core.OPTIONS[k])) {
    const l = el('label'), i = el('input'); i.type = 'radio'; i.name = k; i.value = v;
    i.onchange = () => { edit.design[k] = v; preview(); };
    l.append(i, el('span', '', name)); chips.append(l);
  }
  $('parts').append(f);
}
for (const [k, name] of Object.entries(COLOR_NAMES)) {
  const l = el('label'), i = el('input'); i.type = 'color'; i.dataset.color = k; i.oninput = () => { edit.design[k] = i.value; preview(); };
  l.append(i, name); $('colors').append(l);
}
[1, 2, 3].forEach(n => { const b = button('Etapa ' + n, () => { edit.stage = n; preview(); }); b.dataset.stage = n; $('stages').append(b); });

function preview() {
  const d = edit.design, own = !!d.image;
  $('preview').replaceChildren(portrait('edit', d, edit.stage, 238));
  document.querySelectorAll('#stages button').forEach(b => b.setAttribute('aria-pressed', b.dataset.stage == edit.stage));
  $('stages').hidden = $('random').hidden = $('colors').hidden = own; $('img-clear').hidden = !own;
  document.querySelectorAll('#parts fieldset').forEach((f, i) => { f.hidden = own && Object.keys(PART_NAMES)[i] !== 'element'; });
}
function fillEditor() {
  for (const k in PART_NAMES) document.querySelector(`input[name=${k}][value=${edit.design[k]}]`).checked = true;
  for (const k in COLOR_NAMES) document.querySelector(`[data-color=${k}]`).value = edit.design[k];
  preview();
}
function openEditor(p) {
  const base = p || Core.PRESETS[state.pets.length % Core.PRESETS.length];
  edit = { id: p && p.id, design: { ...base.design }, stage: p ? Core.stageOf(p.xp) : 1 };
  $('editor-title').textContent = p ? 'Editar mascota' : 'Crear mascota'; $('pet-name').value = p ? p.name : '';
  $('gallery-view').hidden = true; $('editor').hidden = false; fillEditor(); $('pet-name').focus();
}
function closeEditor() { dropPortrait('edit'); edit = null; $('editor').hidden = true; $('gallery-view').hidden = false; }
$('new-pet').onclick = () => openEditor();
$('cancel').onclick = closeEditor;
$('random').onclick = () => {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  for (const k in PART_NAMES) edit.design[k] = pick(Object.keys(Core.OPTIONS[k]));
  const h = Math.random() * 360; edit.design.primary = hsl(h, 55, 65); edit.design.secondary = hsl(h + 30, 70, 90); edit.design.accent = hsl(h + pick([120, 180, 210]), 55, 48);
  fillEditor();
};
function hsl(h, s, l) { s /= 100; l /= 100; const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); }
$('img-pick').onclick = () => $('img-file').click();
$('img-clear').onclick = () => { delete edit.design.image; preview(); };
$('img-file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const target = edit;
  try {
    const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
    const img = new Image(); img.src = url; await img.decode();
    let out = url;
    if (f.type === 'image/gif') { if (f.size > 4e6) return toast('El GIF debe pesar menos de 4 MB.'); }
    else { const k = Math.min(1, 320 / Math.max(img.width, img.height)), c = el('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); out = c.toDataURL('image/png'); }
    if (edit === target) { edit.design.image = out; preview(); }
  } catch { toast('No se pudo leer esa imagen.'); }
};
$('editor').onsubmit = async e => { e.preventDefault(); if (await act({ type: 'pet/save', id: edit.id, name: $('pet-name').value, design: edit.design })) closeEditor(); };

// --- Listas ---
function fillList(id, items, empty, row) { $(id).replaceChildren(...(items.length ? items.map(row) : [el('li', 'empty', empty)])); }
function line(text, small) { const t = el('span', 'txt', text); if (small) t.append(el('small', '', small)); return t; }
function renderLists() {
  $('clear-done').hidden = !state.tasks.some(t => t.done);
  fillList('tasks', [...state.tasks].sort((a, b) => a.done - b.done), 'Sin tareas. Añade la primera y tu mascota ganará experiencia al terminarla.', t => {
    const li = el('li'), c = el('input'), s = line(t.text); c.type = 'checkbox'; c.checked = t.done; c.setAttribute('aria-label', 'Terminada: ' + t.text); c.onchange = () => act({ type: 'task/toggle', id: t.id });
    if (t.done) s.classList.add('done'); li.append(c, s, button('Borrar', () => act({ type: 'task/delete', id: t.id }), 'Borrar ' + t.text)); return li;
  });
  const fmt = n => new Date(n).toLocaleString('es', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  fillList('rems', [...state.reminders].sort((a, b) => a.next - b.next), 'Sin recordatorios.', r => {
    const li = el('li'); li.append(line(r.text, r.kind === 'daily' ? `Cada día a las ${r.time}` : r.kind === 'interval' ? `Cada ${r.every} min, próximo: ${fmt(r.next)}` : fmt(r.next)), button('Borrar', () => act({ type: 'reminder/delete', id: r.id }), 'Borrar ' + r.text)); return li;
  });
  fillList('shorts', state.shortcuts, 'Sin atajos. Añade una web, un archivo o una carpeta.', s => {
    const li = el('li'); li.append(line(s.name, s.target), button('Abrir', async () => { const r = await api.openShortcut(s.id); if (!r.ok) toast(r.error || 'No se pudo abrir.'); }, 'Abrir ' + s.name), button('Borrar', () => act({ type: 'shortcut/delete', id: s.id }), 'Borrar ' + s.name)); return li;
  });
}
$('task-form').onsubmit = async e => { e.preventDefault(); if (await act({ type: 'task/add', text: $('task-text').value })) $('task-text').value = ''; };
$('clear-done').onclick = () => act({ type: 'task/clear' });
const kind = $('rem-kind');
kind.onchange = () => { $('rem-at').hidden = kind.value !== 'once'; $('rem-time').hidden = kind.value !== 'daily'; $('rem-every-wrap').hidden = kind.value !== 'interval'; };
function defaultWhen() { const d = new Date(Date.now() + 30 * 60000); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); $('rem-at').value = d.toISOString().slice(0, 16); }
$('rem-form').onsubmit = async e => {
  e.preventDefault();
  if (await act({ type: 'reminder/add', text: $('rem-text').value, kind: kind.value, at: new Date($('rem-at').value).getTime(), time: $('rem-time').value, every: $('rem-every').value })) { $('rem-text').value = ''; defaultWhen(); }
};
$('short-form').onsubmit = async e => { e.preventDefault(); if (await act({ type: 'shortcut/add', name: $('short-name').value, target: $('short-target').value })) $('short-form').reset(); };
const pick = folder => async () => { const f = await api.pickFile(folder); if (f && await act({ type: 'shortcut/add', file: true, target: f.target, name: $('short-name').value || f.name })) $('short-form').reset(); };
$('pick-file').onclick = pick(false); $('pick-dir').onclick = pick(true);

// --- Pomodoro y ajustes ---
function renderClock() {
  if (!state) return;
  const p = state.pomodoro, left = p ? Math.max(0, Math.ceil((p.endsAt - Date.now()) / 1000)) : state.settings.work * 60;
  const t = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  const phase = !p ? 'Listo para empezar' : p.phase === 'work' ? 'Concentración' : 'Descanso';
  $('clock').textContent = t; $('phase').textContent = phase; $('pomo-btn').textContent = p ? 'Detener' : 'Empezar'; $('mini').textContent = p ? `${phase} ${t}` : '';
}
$('pomo-btn').onclick = () => act({ type: state.pomodoro ? 'pomodoro/stop' : 'pomodoro/start' });
const settingInputs = document.querySelectorAll('[data-set]');
settingInputs.forEach(i => { i.onchange = () => act({ type: 'settings', values: { [i.dataset.set]: i.type === 'checkbox' ? i.checked : i.value } }); });
function renderSettings() { settingInputs.forEach(i => { const v = state.settings[i.dataset.set]; if (i.type === 'checkbox') i.checked = v; else i.value = v; }); }

function render(s) { state = s; renderGallery(); renderLists(); renderClock(); renderSettings(); }
setInterval(renderClock, 500);
api.onState(render); api.onTab(showTab);
api.onEvent(e => { if (['evolve', 'level'].includes(e.type)) toast(e.text); });
defaultWhen(); showTab(location.hash.slice(1));
api.state().then(render);
Pet3D.init().then(r => { use3d = r; for (const k of [...portraits.keys()]) dropPortrait(k); if (state) renderGallery(); if (edit) preview(); });
