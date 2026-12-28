// Lógica pura de la app (sin Electron): estado, acciones, recordatorios y experiencia.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MIN = 60000;
  const DAY = 24 * 60 * MIN;

  const OPTIONS = {
    body: { redondo: 'Redondo', cabezon: 'Cabezón', gota: 'Gota', largo: 'Alargado' },
    ears: { hojas: 'Hojas', gato: 'Triangulares', caidas: 'Caídas', cuernos: 'Cuernos', antenas: 'Antenas', aletas: 'Aletas', ninguna: 'Sin orejas' },
    tail: { espiral: 'Espiral', pompon: 'Pompón', hoja: 'Hoja', aleta: 'Aleta', estrella: 'Estrella', ninguna: 'Sin cola' },
    pattern: { liso: 'Liso', panza: 'Panza clara', manchas: 'Manchas', rayas: 'Rayas', antifaz: 'Antifaz' },
    eyes: { brillantes: 'Brillantes', botones: 'Botones', dormilones: 'Dormilones', felinos: 'Felinos' },
    element: { brasa: 'Brasa', marea: 'Marea', brote: 'Brote', trueno: 'Trueno', niebla: 'Niebla', roca: 'Roca' }
  };

  const PRESETS = [
    { name: 'Musgui', design: { body: 'redondo', ears: 'hojas', tail: 'hoja', pattern: 'panza', eyes: 'brillantes', element: 'brote', primary: '#6fb98f', secondary: '#f3ecc8', accent: '#2f7d5b' } },
    { name: 'Olaro', design: { body: 'gota', ears: 'aletas', tail: 'aleta', pattern: 'manchas', eyes: 'botones', element: 'marea', primary: '#5b8def', secondary: '#bfe3ff', accent: '#f29ab0' } },
    { name: 'Tizno', design: { body: 'cabezon', ears: 'cuernos', tail: 'pompon', pattern: 'antifaz', eyes: 'felinos', element: 'brasa', primary: '#5a4a5c', secondary: '#f7a072', accent: '#e4572e' } },
    { name: 'Nubelo', design: { body: 'largo', ears: 'caidas', tail: 'espiral', pattern: 'rayas', eyes: 'dormilones', element: 'niebla', primary: '#b9a7e0', secondary: '#ece6fb', accent: '#7a5cc0' } }
  ];

  const XP = { task: 15, pomodoro: 40, pet: 1 };
  const PET_COOLDOWN = 30000;
  const MAX_VISIBLE = 5;

  const levelOf = xp => 1 + Math.floor(Math.sqrt(xp / 20));
  const xpForLevel = l => 20 * (l - 1) * (l - 1);
  const stageOf = xp => { const l = levelOf(xp); return l >= 8 ? 3 : l >= 4 ? 2 : 1; };

  let seq = 0;
  const newId = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);
  const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
  const num = (v, lo, hi, def) => { const n = Number(v); return v !== null && v !== '' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
  const list = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];

  function cleanDesign(d) {
    d = d || {};
    const base = PRESETS[0].design, out = {};
    for (const k of Object.keys(OPTIONS)) out[k] = Object.hasOwn(OPTIONS[k], d[k]) ? d[k] : base[k];
    for (const k of ['primary', 'secondary', 'accent']) out[k] = /^#[0-9a-f]{6}$/i.test(d[k]) ? d[k] : base[k];
    if (typeof d.image === 'string' && d.image.length < 6e6 && /^data:image\/(png|gif|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(d.image)) out.image = d.image;
    return out;
  }

  const makePet = (name, design, active) => ({ id: newId(), name: str(name, 20) || 'Bichito', design: cleanDesign(design), xp: 0, active: !!active, lastPet: 0 });

  function defaultState() {
    return {
      version: 1,
      pets: [makePet(PRESETS[0].name, PRESETS[0].design, true)],
      away: false, tasks: [], reminders: [], shortcuts: [], pomodoro: null,
      settings: { scale: 1, walk: true, windows: true, mimic: true, sites: true, keepHouse: false, tips: true, notify: true, work: 25, rest: 5, autostart: false }
    };
  }

  // Convierte cualquier contenido leído de disco en un estado válido.
  function normalize(raw) {
    const def = defaultState();
    if (!raw || typeof raw !== 'object') return def;
    const s = raw.settings || {}, d = def.settings;
    const bool = (v, f) => typeof v === 'boolean' ? v : f;
    const pets = list(raw.pets).map(p => ({
      id: str(p.id, 40) || newId(), name: str(p.name, 20) || 'Bichito', design: cleanDesign(p.design),
      xp: num(p.xp, 0, 1e7, 0), active: !!p.active, lastPet: num(p.lastPet, 0, 1e15, 0)
    }));
    const p = raw.pomodoro;
    return {
      version: 1,
      pets: pets.length ? pets : def.pets, away: raw.away === true,
      tasks: list(raw.tasks).map(t => ({ id: str(t.id, 40) || newId(), text: str(t.text, 200), done: !!t.done, rewarded: !!t.rewarded })),
      reminders: list(raw.reminders).filter(r => ['once', 'daily', 'interval'].includes(r.kind) && Number.isFinite(r.next)),
      shortcuts: list(raw.shortcuts).filter(x => typeof x.target === 'string').map(x => ({ id: str(x.id, 40) || newId(), name: str(x.name, 40), target: x.target })),
      pomodoro: p && ['work', 'rest'].includes(p.phase) && Number.isFinite(p.endsAt) ? { phase: p.phase, endsAt: p.endsAt } : null,
      settings: {
        scale: num(s.scale, 0.6, 1.6, d.scale), walk: bool(s.walk, d.walk), windows: bool(s.windows, d.windows), mimic: bool(s.mimic, d.mimic), sites: bool(s.sites, d.sites), keepHouse: bool(s.keepHouse, d.keepHouse), tips: bool(s.tips, d.tips), notify: bool(s.notify, d.notify),
        work: Math.round(num(s.work, 1, 180, d.work)), rest: Math.round(num(s.rest, 1, 60, d.rest)), autostart: bool(s.autostart, d.autostart)
      }
    };
  }

  function nextDaily(time, now) {
    const [h, m] = time.split(':').map(Number);
    const d = new Date(now);
    d.setHours(h, m, 0, 0);
    if (d.getTime() <= now) d.setDate(d.getDate() + 1);
    return d.getTime();
  }

  function giveXp(state, amount, events, only) {
    for (const p of state.pets) {
      if (only ? p.id !== only : !p.active) continue;
      const l = levelOf(p.xp), s = stageOf(p.xp);
      p.xp += amount;
      if (stageOf(p.xp) > s) events.push({ type: 'evolve', petId: p.id, text: `¡${p.name} ha evolucionado!` });
      else if (levelOf(p.xp) > l) events.push({ type: 'level', petId: p.id, text: `¡Subí al nivel ${levelOf(p.xp)}!` });
    }
  }

  const fail = message => ({ type: 'error', text: message });

  // Aplica una acción sobre el estado (lo modifica) y devuelve los eventos producidos.
  function apply(state, a, now) {
    const ev = [];
    const find = arr => arr.find(x => x.id === a.id);
    const drop = arr => { const i = arr.findIndex(x => x.id === a.id); if (i >= 0) arr.splice(i, 1); };
    const visible = () => state.pets.filter(p => p.active).length;
    switch (a.type) {
      case 'pet/save': {
        const p = a.id && find(state.pets);
        if (p) { p.name = str(a.name, 20) || p.name; p.design = cleanDesign(a.design); }
        else {
          const n = makePet(a.name, a.design, visible() < MAX_VISIBLE);
          state.pets.push(n);
          ev.push({ type: 'hello', petId: n.id, text: `¡Hola! Soy ${n.name}.` });
        }
        break;
      }
      case 'pet/toggle': {
        const p = find(state.pets);
        if (!p) break;
        if (!state.away && !p.active && visible() >= MAX_VISIBLE) return [fail(`Puedes tener hasta ${MAX_VISIBLE} mascotas a la vez.`)];
        if (state.away) { state.away = false; for (const o of state.pets) o.active = o === p; } // solo sale la que llamas
        else p.active = !p.active;
        break;
      }
      case 'home': // mandar todas a casa o llamarlas
        state.away = !!a.away;
        if (!state.away && !visible()) state.pets[0].active = true;
        break;
      case 'pet/delete':
        if (state.pets.length <= 1) return [fail('Necesitas al menos una mascota.')];
        drop(state.pets);
        break;
      case 'pet/caress': {
        const p = find(state.pets);
        if (p && now - p.lastPet >= PET_COOLDOWN) { p.lastPet = now; giveXp(state, XP.pet, ev, p.id); }
        break;
      }
      case 'task/add': {
        const text = str(a.text, 200);
        if (!text) return [fail('Escribe la tarea primero.')];
        state.tasks.push({ id: newId(), text, done: false, rewarded: false });
        break;
      }
      case 'task/toggle': {
        const t = find(state.tasks);
        if (!t) break;
        t.done = !t.done;
        if (t.done && !t.rewarded) { t.rewarded = true; ev.push({ type: 'cheer', text: '¡Tarea terminada! Buen trabajo.' }); giveXp(state, XP.task, ev); }
        break;
      }
      case 'task/delete': drop(state.tasks); break;
      case 'task/clear': state.tasks = state.tasks.filter(t => !t.done); break;
      case 'reminder/add': {
        const text = str(a.text, 200);
        if (!text) return [fail('Escribe qué quieres recordar.')];
        const r = { id: newId(), text, kind: a.kind };
        if (a.kind === 'once') {
          r.next = Number(a.at);
          if (!Number.isFinite(r.next) || r.next <= now) return [fail('Elige una fecha y hora futuras.')];
        } else if (a.kind === 'daily') {
          if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time)) return [fail('Elige una hora válida.')];
          r.time = a.time; r.next = nextDaily(a.time, now);
        } else if (a.kind === 'interval') {
          r.every = Math.round(num(a.every, 1, 1440, 60)); r.next = now + r.every * MIN;
        } else return [fail('Tipo de recordatorio no válido.')];
        state.reminders.push(r);
        break;
      }
      case 'reminder/delete': drop(state.reminders); break;
      case 'pomodoro/start':
        state.pomodoro = { phase: 'work', endsAt: now + state.settings.work * MIN };
        ev.push({ type: 'say', text: `¡A concentrarse! ${state.settings.work} minutos.` });
        break;
      case 'pomodoro/stop': state.pomodoro = null; break;
      case 'shortcut/add': {
        let target = str(a.target, 1000);
        if (!target) return [fail('Escribe una dirección web o elige un archivo.')];
        if (!a.file) {
          if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(target)) target = 'https://' + target;
          let u; try { u = new URL(target); } catch { return [fail('Esa dirección web no es válida.')]; }
          if (!/^https?:$/.test(u.protocol)) return [fail('Solo se admiten direcciones http o https.')];
          target = u.href;
        }
        state.shortcuts.push({ id: newId(), name: str(a.name, 40) || target.replace(/^https?:\/\/(www\.)?|\/$/g, '').slice(0, 40), target });
        break;
      }
      case 'shortcut/delete': drop(state.shortcuts); break;
      case 'settings': state.settings = normalize({ settings: { ...state.settings, ...a.values } }).settings; break;
      default: return [fail('Acción desconocida.')];
    }
    return ev;
  }

  // Se llama cada segundo: vence recordatorios y fases del pomodoro.
  function tick(state, now) {
    const ev = [];
    for (const r of [...state.reminders]) {
      if (r.next > now) continue;
      ev.push({ type: 'reminder', text: r.text });
      if (r.kind === 'daily') r.next = nextDaily(r.time, now);
      else if (r.kind === 'interval') r.next = now + r.every * MIN;
      else state.reminders.splice(state.reminders.indexOf(r), 1);
    }
    const p = state.pomodoro;
    if (p && p.endsAt <= now) {
      if (p.phase === 'work') {
        state.pomodoro = { phase: 'rest', endsAt: now + state.settings.rest * MIN };
        ev.push({ type: 'pomodoro', text: `¡Bien hecho! Descansa ${state.settings.rest} minutos.` });
        giveXp(state, XP.pomodoro, ev);
      } else {
        state.pomodoro = null;
        ev.push({ type: 'pomodoro', text: 'Se acabó el descanso. ¿Otra ronda?' });
      }
    }
    return ev;
  }

  return { OPTIONS, PRESETS, XP, MAX_VISIBLE, MIN, DAY, levelOf, xpForLevel, stageOf, cleanDesign, defaultState, normalize, nextDaily, apply, tick };
});
