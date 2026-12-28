// Accesorios originales para cada actividad que la mascota imita.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const TASKS = ['codigo', 'hoja', 'escribir', 'correo', 'video', 'musica', 'reunion', 'diseno', 'leer', 'almacen'];

// k: { mat(color, opciones), flat(geometría), head, lean, armL, armR, A(ancla), headHalf, accent, geos }
export function makeProp(task, k) {
  const keep = g => { k.flat(g); k.geos.push(g); return g; };
  const add = (parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s) => { const m = new T.Mesh(keep(geo), mat); m.position.set(...p); m.rotation.set(...r); if (s) m.scale.set(...s); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const box = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), ball = (r = 1) => new T.SphereGeometry(r, 22, 16), rod = (r, l, r2 = r) => new T.CylinderGeometry(r2, r, l, 18);
  const roots = [], group = (parent, p = [0, 0, 0], r = [0, 0, 0]) => { const g = new T.Group(); g.position.set(...p); g.rotation.set(...r); parent.add(g); roots.push(g); return g; };
  const eye = k.A('eye').p, neck = k.neck, shoulder = k.shoulder, front = k.A('chest').p.z;
  const paper = k.mat('#fff8ea', { rough: 0.8 }), dark = k.mat('#3b3348', { rough: 0.4, coat: 0.3 }), tint = k.mat(k.accent, { rough: 0.4, coat: 0.3 }), sun = k.mat('#ffc53d', { rough: 0.4 }), red = k.mat('#ef5a5a', { rough: 0.5 }), teal = k.mat('#37b3a0', { rough: 0.5 });
  const hand = bone => group(bone, [bone === k.armL ? 0.15 : -0.15, -0.44, 0.13]); // punta del brazo
  const pencil = (parent, brush) => { const g = new T.Group(); g.rotation.set(1.15, 0, 0); parent.add(g); add(g, rod(0.035, 0.56), brush ? tint : sun, [0, 0.12, 0]); if (brush) add(g, ball(0.06), red, [0, -0.2, 0], [0, 0, 0], [1, 1.7, 1]); else { add(g, rod(0.004, 0.1, 0.035), paper, [0, -0.21, 0]); add(g, ball(0.038), red, [0, 0.42, 0]); } return g; };
  const phones = mic => {
    const g = group(k.head, [0, eye.y - neck.y + 0.04, 0.02]), R = k.headHalf + 0.03, H = Math.max(0.3, k.topY - eye.y + 0.02);
    add(g, new T.TorusGeometry(1, 0.055, 12, 48, Math.PI), dark, [0, 0, 0], [0, 0, 0], [R, H, 1]);
    for (const s of [1, -1]) { add(g, ball(), dark, [s * (R + 0.02), -0.02, 0], [0, 0, 0], [0.1, 0.22, 0.2]); add(g, ball(), tint, [s * (R + 0.08), -0.02, 0], [0, 0, 0], [0.075, 0.16, 0.145]); }
    if (mic) { const c = new T.CatmullRomCurve3([[-R - 0.05, -0.12, 0.1], [-R * 0.95, -0.3, 0.45], [-0.3, -0.37, front + 0.12]].map(p => new T.Vector3(...p))); add(g, new T.TubeGeometry(c, 24, 0.022, 8), dark); add(g, ball(0.06), red, [-0.27, -0.37, front + 0.13]); }
    return g;
  };
  let tick = () => {};
  if (task === 'codigo') {
    const g = group(k.lean, [0, 0.17, front + 0.52]), grey = k.mat('#c9ccd8', { rough: 0.35, metal: 0.25 }), glow = k.mat('#7df0d0', { emissive: '#35e0b0', glow: 0.9 });
    add(g, box(1.16, 0.055, 0.7), grey, [0, 0.03, 0]); add(g, box(1.0, 0.02, 0.36, 0.01), dark, [0, 0.06, -0.08]);
    const lid = new T.Group(); lid.position.set(0, 0.05, 0.34); lid.rotation.x = 0.28; g.add(lid); add(lid, box(1.16, 0.68, 0.045), grey, [0, 0.34, 0]); add(lid, box(1.04, 0.56, 0.02, 0.01), glow, [0, 0.35, -0.025]);
    for (const s of [1, -1]) for (const v of [1, -1]) add(lid, box(0.17, 0.04, 0.03, 0.015), glow, [s * 0.17, 0.35 + v * 0.05, 0.028], [0, 0, -s * v * 0.65]);
    const gl = group(k.head, [0, eye.y - neck.y, eye.z + 0.03]); for (const s of [1, -1]) add(gl, new T.TorusGeometry(0.225, 0.024, 10, 40), dark, [s * eye.x, 0, 0], [0, s * 0.32, 0]); add(gl, rod(0.02, Math.max(0.05, eye.x * 2 - 0.42)), dark, [0, 0.03, 0.05], [0, 0, Math.PI / 2]);
    tick = t => { glow.emissiveIntensity = 0.75 + Math.sin(t * 9) * 0.12; };
  } else if (task === 'hoja') {
    const g = group(k.lean, [1.33, 0.16, 0.25], [0, -0.32, 0]), leg = k.mat('#8a5a3c', { rough: 0.7 });
    for (const s of [1, -1]) add(g, rod(0.03, 1.0), leg, [s * 0.3, 0.32, -0.08], [0.12, 0, s * 0.16]);
    add(g, box(0.96, 0.98, 0.06), teal, [0, 1.02, 0]); add(g, box(0.86, 0.88, 0.03), paper, [0, 1.02, 0.03]);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) add(g, box(0.17, 0.085, 0.02, 0.008), r === 0 ? teal : k.cell || (k.cell = k.mat('#cfe9e0', { rough: 0.8 })), [-0.3 + c * 0.2, 1.36 - r * 0.115, 0.05]);
    const bars = [red, sun, teal, tint].map((m, i) => { const b = add(g, box(0.13, 0.36, 0.05, 0.02), m, [-0.3 + i * 0.2, 0.64, 0.05]); b.geometry.translate(0, 0.18, 0); return b; });
    pencil(hand(k.armL)); tick = t => bars.forEach((b, i) => { b.scale.y = 0.55 + 0.4 * Math.sin(t * 1.6 + i * 1.3) * 0.8 + i * 0.05; });
  } else if (task === 'escribir') {
    const g = group(k.lean, [0, 0.2, front + 0.5], [0.32, 0, 0]); add(g, box(1.02, 0.07, 0.74), tint, [0, 0, 0]); add(g, box(0.94, 0.05, 0.66), paper, [0, 0.045, 0]);
    const lines = [0, 1, 2, 3].map(i => add(g, box(0.7, 0.012, 0.028, 0.005), dark, [-0.35, 0.074, -0.2 + i * 0.13])); lines.forEach(l => l.geometry.translate(0.35, 0, 0));
    pencil(hand(k.armR)); tick = t => lines.forEach((l, i) => { l.scale.x = Math.max(0.01, Math.min(1, (t * 0.45) % 5 - i)); });
  } else if (task === 'correo') {
    const h = hand(k.armL), g = new T.Group(); g.position.set(0.1, -0.06, 0.12); g.rotation.set(1.3, 0.15, -0.25); h.add(g); add(g, box(0.78, 0.52, 0.06), paper);
    for (const s of [1, -1]) add(g, box(0.46, 0.028, 0.02, 0.01), tint, [s * 0.185, 0.115, 0.034], [0, 0, s * 0.62]); add(g, ball(0.075), red, [0, -0.01, 0.045], [0, 0, 0], [1, 1, 0.5]);
    tick = t => { g.rotation.z = -0.25 + Math.sin(t * 5) * 0.12; };
  } else if (task === 'video') {
    const h = hand(k.armL), g = new T.Group(); g.position.set(0.08, -0.05, 0.22); g.rotation.x = 1.0; h.add(g);
    for (let i = 0; i < 14; i++) { const ge = new T.CylinderGeometry(0.29, 0.2, 0.5, 3, 1, false, i * Math.PI / 7, Math.PI / 7); add(g, ge, i % 2 ? red : paper); }
    const pop = k.mat('#fff0c0', { rough: 0.7 }); for (let i = 0; i < 17; i++) { const a = i * 2.4, r = 0.055 * Math.sqrt(i); add(g, ball(0.085), pop, [Math.cos(a) * r, 0.27 + (0.05 - r * 0.2) + (i % 3) * 0.02, Math.sin(a) * r], [i, i, 0], [1, 0.85, 0.95]); }
    const fly = add(k.lean, ball(0.06), pop, [0, 0, 0]); roots.push(fly); const m = k.A('mouth').p;
    tick = t => { const p = (t * 0.75) % 1, e = Math.min(1, p * 1.6); fly.visible = p < 0.62; fly.position.set((shoulder.x + 0.15) * (1 - e), shoulder.y + 0.1 + (m.y - shoulder.y - 0.12) * e + Math.sin(e * Math.PI) * 0.45, 0.6 + (m.z - 0.45) * e); };
  } else if (task === 'musica') phones(false);
  else if (task === 'reunion') phones(true);
  else if (task === 'diseno') {
    const h = hand(k.armL), g = new T.Group(); g.position.set(0.06, -0.06, 0.12); g.rotation.set(1.25, 0.2, 0.2); h.add(g); add(g, ball(), k.mat('#c98d5b', { rough: 0.6 }), [0, 0, 0], [0, 0, 0], [0.42, 0.32, 0.045]);
    [red, sun, teal, tint, paper].forEach((m, i) => add(g, ball(0.068), m, [Math.cos(0.4 + i * 0.75) * 0.27, Math.sin(0.4 + i * 0.75) * 0.19, 0.045], [0, 0, 0], [1, 1, 0.6])); pencil(hand(k.armR), true);
  } else if (task === 'leer') {
    const g = group(k.lean, [0, shoulder.y - 0.42, front + 0.3], [-0.42, 0, 0]);
    for (const s of [1, -1]) { const w = new T.Group(); w.rotation.y = s * 0.32; g.add(w); add(w, box(0.62, 0.72, 0.045), tint, [s * 0.31, 0, 0]); add(w, box(0.56, 0.66, 0.07), paper, [s * 0.3, 0, -0.045]); }
    const page = new T.Group(); g.add(page); add(page, box(0.55, 0.64, 0.012, 0.005), paper, [0.275, 0, -0.09]); tick = t => { const p = (t * 0.22) % 1; page.rotation.y = 0.3 + Math.min(1, p * 4) * 2.1; };
  }
  else if (task === 'almacen') { // SAP: casco, cajas y lector de códigos
    const hat = group(k.head, [0, k.topY - neck.y - 0.09, 0], [-0.1, 0, 0]), shell = new T.SphereGeometry(0.44, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    add(hat, shell, sun, [0, 0, 0], [0, 0, 0], [1, 0.82, 1.05]); add(hat, new T.CylinderGeometry(0.53, 0.53, 0.045, 36), sun, [0, 0.01, 0.06]); for (const x of [-0.13, 0, 0.13]) add(hat, new T.TorusGeometry(0.43, 0.026, 8, 30, Math.PI), sun, [x, 0, 0], [0, Math.PI / 2, 0], [1, 0.86, 1]);
    const g = group(k.lean, [1.36, 0, 0.1], [0, -0.3, 0]), card = k.mat('#cf9a62', { rough: 0.85 }), tape = k.mat('#ecd3a2', { rough: 0.6 });
    const crate = (w, h, d, p, r) => { const c = new T.Group(); c.position.set(...p); c.rotation.y = r; g.add(c); add(c, box(w, h, d, 0.025), card, [0, h / 2, 0]); add(c, box(w * 0.2, 0.012, d * 1.01, 0.005), tape, [0, h, 0]); add(c, box(w * 0.2, h * 0.35, 0.012, 0.005), tape, [0, h * 0.83, d / 2]); add(c, box(w * 0.42, h * 0.34, 0.012, 0.005), paper, [-w * 0.18, h * 0.32, d / 2 + 0.004]); for (let i = 0; i < 6; i++) add(c, box(0.012 + (i % 3) * 0.008, h * 0.22, 0.01, 0.003), dark, [-w * 0.18 - w * 0.15 + i * w * 0.06, h * 0.32, d / 2 + 0.012]); return c; };
    crate(0.86, 0.6, 0.62, [0, 0, 0], 0); const top = crate(0.64, 0.46, 0.5, [-0.04, 0.61, 0], 0.16);
    const h = hand(k.armL), gun = new T.Group(); gun.position.set(0.03, -0.04, 0.05); gun.rotation.set(1.5, 0, 0); h.add(gun); add(gun, box(0.12, 0.13, 0.34, 0.04), dark, [0, 0.06, 0.08]); add(gun, box(0.09, 0.22, 0.1, 0.03), tint, [0, -0.07, 0]);
    const beam = add(g, box(0.4, 0.022, 0.02, 0.008), k.mat('#ff4040', { emissive: '#ff2020', glow: 1.6 }), [-0.15, 0.2, 0.34]);
    tick = t => { const p = (t * 0.5) % 1; beam.visible = p > 0.3 && p < 0.8; beam.position.y = 0.12 + Math.abs(Math.sin(t * 5)) * 0.14; top.position.y = 0.61 + Math.max(0, Math.sin((p - 0.82) * 17)) * (p > 0.82 ? 0.09 : 0); };
  }
  return { tick, show: v => roots.forEach(r => { r.visible = v; }) };
}
