const test = require('node:test');
const assert = require('node:assert');
const C = require('../src/core');
const Creature = require('../src/creature');
const NOW = new Date(2026, 5, 10, 12, 0, 0).getTime();
const types = ev => ev.map(e => e.type);

test('una tarea da experiencia una sola vez', () => {
  const s = C.defaultState();
  C.apply(s, { type: 'task/add', text: 'Informe' }, NOW);
  const id = s.tasks[0].id;
  assert.ok(types(C.apply(s, { type: 'task/toggle', id }, NOW)).includes('cheer'));
  C.apply(s, { type: 'task/toggle', id }, NOW); C.apply(s, { type: 'task/toggle', id }, NOW);
  assert.equal(s.pets[0].xp, C.XP.task);
});

test('evoluciona en los niveles 4 y 8', () => {
  assert.equal(C.stageOf(C.xpForLevel(4) - 1), 1);
  assert.equal(C.stageOf(C.xpForLevel(4)), 2);
  assert.equal(C.stageOf(C.xpForLevel(8)), 3);
  const s = C.defaultState();
  s.pets[0].xp = C.xpForLevel(4) - 1; s.settings.work = 1;
  C.apply(s, { type: 'pomodoro/start' }, NOW);
  assert.deepEqual(C.tick(s, NOW + 59000), []);
  assert.deepEqual(types(C.tick(s, NOW + 60000)), ['pomodoro', 'evolve']);
  assert.equal(s.pomodoro.phase, 'rest');
  C.tick(s, NOW + 60000 + 5 * C.MIN);
  assert.equal(s.pomodoro, null);
});

test('recordatorios: único, diario e intervalo', () => {
  const s = C.defaultState();
  C.apply(s, { type: 'reminder/add', text: 'a', kind: 'once', at: NOW + 1000 }, NOW);
  C.apply(s, { type: 'reminder/add', text: 'b', kind: 'daily', time: '12:01' }, NOW);
  C.apply(s, { type: 'reminder/add', text: 'c', kind: 'interval', every: 2 }, NOW);
  assert.deepEqual(C.tick(s, NOW + 1000).map(e => e.text), ['a']);
  assert.deepEqual(C.tick(s, NOW + C.MIN).map(e => e.text), ['b']);
  assert.equal(new Date(s.reminders[0].next).getDate(), 11);
  // tras una suspensión larga avisa una vez, no una por intervalo perdido
  assert.equal(C.tick(s, NOW + 60 * C.MIN).length, 1);
  assert.equal(s.reminders.length, 2);
});

test('rechaza entradas no válidas', () => {
  const s = C.defaultState();
  for (const a of [{ type: 'task/add', text: '  ' }, { type: 'reminder/add', text: 'x', kind: 'once', at: NOW - 1 }, { type: 'reminder/add', text: 'x', kind: 'daily', time: '25:00' },
    { type: 'shortcut/add', target: 'file:///etc/passwd' }, { type: 'pet/delete', id: s.pets[0].id }, { type: 'nada' }]) assert.deepEqual(types(C.apply(s, a, NOW)), ['error'], JSON.stringify(a));
  C.apply(s, { type: 'shortcut/add', target: 'ejemplo.com' }, NOW);
  assert.equal(s.shortcuts[0].target, 'https://ejemplo.com/');
});

test('normalize repara datos dañados y limpia diseños', () => {
  for (const bad of [null, 5, {}, { pets: 'x', tasks: [null], settings: { scale: 'z' } }]) assert.equal(C.normalize(bad).pets.length, 1);
  const d = C.cleanDesign({ body: 'constructor', primary: '"><script>', image: 'data:image/svg+xml;base64,AA' });
  assert.equal(d.body, 'redondo'); assert.match(d.primary, /^#/); assert.equal(d.image, undefined);
  const s = C.defaultState(); assert.deepEqual(C.normalize(JSON.parse(JSON.stringify(s))), s);
});

test('todas las combinaciones se dibujan', () => {
  for (const k of Object.keys(C.OPTIONS)) for (const v of Object.keys(C.OPTIONS[k])) for (const stage of [1, 2, 3])
    assert.doesNotMatch(Creature.svg({ ...C.PRESETS[0].design, [k]: v }, stage), /undefined|NaN/);
});

test('mandar a casa y llamar', () => {
  const s = C.defaultState(); C.apply(s, { type: 'pet/save', name: 'Dos', design: {} }, NOW);
  C.apply(s, { type: 'home', away: true }, NOW); assert.equal(s.away, true); assert.ok(s.pets.every(p => p.active));
  C.apply(s, { type: 'pet/toggle', id: s.pets[1].id }, NOW); // llamar solo a una
  assert.equal(s.away, false); assert.deepEqual(s.pets.map(p => p.active), [false, true]);
});
