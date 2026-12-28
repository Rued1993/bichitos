// Comprueba en Windows que se leen las ventanas y el programa que está delante.
const { spawn } = require('child_process'), assert = require('assert');
const { createWindowReader, createActivityReader } = require('../src/windows'), { classify } = require('../src/activity');
const child = spawn('notepad.exe');
setTimeout(() => {
  try {
    const list = createWindowReader()(0), read = createActivityReader();
    const seen = list.map(w => { const a = read(w.id, () => false); return a && { program: a.program.split('\\').pop(), task: classify(a.program, ''), x: w.x, y: w.y, w: w.w, h: w.h }; });
    console.log(seen);
    assert(seen.some(s => s && /^notepad/i.test(s.program) && s.task === 'escribir'), 'no se reconoce el Bloc de notas');
    console.log('ok: Bloc de notas reconocido');
  } catch (e) { console.error(e); process.exitCode = 1; }
  child.kill(); process.exit();
}, 6000);
