// Motor 3D: monta cada mascota con las piezas esculpidas en Blender y la anima en tiempo real.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeProp, TASKS } from './props.js';
import glb from '../assets/modelos.glb';

const MAX = 720, VIEW = 3.75, GROUND = 0.42; // unidades de alto visibles y altura del suelo en el encuadre
const EAR_TILT = { hojas: -0.1, gato: 0.02, caidas: 0, cuernos: -0.12, antenas: 0, aletas: -0.1 };
let renderer, scene, camera, parts, anchors, key, ready, ok = false;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const col = (hex, l = 0, s = 0) => { const c = new T.Color(hex), h = {}; c.getHSL(h); return c.setHSL(h.h, Math.min(1, Math.max(0, h.s + s)), Math.min(1, Math.max(0, h.l + l))); };

function init() {
  if (!ready) ready = load().then(() => { ok = true; return true; }).catch(e => { console.warn('Sin 3D, se usa el dibujo plano:', e.message); return false; });
  return ready;
}
async function load() {
  renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setSize(MAX, MAX, false); renderer.setClearColor(0, 0);
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  scene = new T.Scene();
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.42;
  scene.add(new T.HemisphereLight('#eaf3ff', '#c9a58a', 0.95));
  key = new T.DirectionalLight('#fff1dc', 2.35); key.position.set(-2.4, 5, 4.2); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 4; key.shadow.normalBias = 0.03; key.shadow.bias = -0.0008;
  Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 3.4, bottom: -2.2, near: 0.5, far: 14 });
  const rim = new T.DirectionalLight('#cfe0ff', 2.2); rim.position.set(3, 3.5, -4);
  scene.add(key, rim);
  camera = new T.PerspectiveCamera(16, 1, 1, 40);
  const dist = VIEW / 2 / Math.tan(8 * Math.PI / 180); camera.position.set(0, VIEW / 2 - GROUND + 1.1, dist); camera.lookAt(0, VIEW / 2 - GROUND, 0);
  const bytes = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength);
  const gltf = await new GLTFLoader().parseAsync(bytes, '');
  parts = {}; anchors = {};
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => {
    if (o.isMesh) {
      const g = o.geometry, c = g.attributes.color, ao = new Float32Array(g.attributes.position.count).fill(1);
      if (c) for (let i = 0; i < ao.length; i++) ao[i] = c.getX(i);
      g.setAttribute('ao', new T.BufferAttribute(ao, 1)); g.deleteAttribute('color');
      const [name, mat] = o.name.split('__');
      parts[name] = { g, mat, pos: o.position.clone(), rot: o.quaternion.clone(), bones: o.isSkinnedMesh ? o.skeleton.bones.map(b => ({ name: b.name.split('_')[0], pos: b.getWorldPosition(new T.Vector3()) })) : null };
    } else if (o.userData && o.userData.n) anchors[o.name] = { p: o.getWorldPosition(new T.Vector3()), n: new T.Vector3(...o.userData.n) };
  });
}

// ---------- materiales ----------
const PATTERN = { liso: 0, panza: 1, manchas: 2, rayas: 3, antifaz: 4 };
function material(color, o = {}) {
  const m = new T.MeshPhysicalMaterial({
    color, roughness: o.rough ?? 0.58, metalness: o.metal ?? 0, clearcoat: o.coat ?? 0, clearcoatRoughness: 0.18, side: o.side ?? T.FrontSide,
    sheen: o.coat ? 0 : 0.35, sheenRoughness: 0.4, sheenColor: col(color, 0.12), emissive: o.emissive || '#000', emissiveIntensity: o.glow ?? 1
  });
  const u = m.userData.u = { uBend: { value: new T.Vector3() }, uPat: { value: 0 }, uC2: { value: new T.Color() }, uC3: { value: new T.Color() }, uEye: { value: new T.Vector3() }, uCheek: { value: new T.Vector3(0, -9, 0) }, uChest: { value: 0 }, uTop: { value: col(color, 0.09) }, uGrad: { value: o.grad ?? 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao;varying float vAo;varying vec3 vP;uniform vec3 uBend;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=ao;vP=position;transformed+=uBend*dot(position,position);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vAo;varying vec3 vP;uniform float uPat,uChest,uGrad;uniform vec3 uC2,uC3,uEye,uCheek,uTop;
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float spots(vec3 p){vec3 i=floor(p),f=fract(p);float d=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),r=h3(i+g+7.);float R=.2+.24*r.z;if(r.x>.35)d=max(d,1.-smoothstep(R-.035,R,length(g+.25+.5*r-f)));}return d;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 P=vP; float ax=abs(P.x);
  diffuseColor.rgb=mix(diffuseColor.rgb,uTop,uGrad*smoothstep(.2,2.1,P.y));
  float k=0.;
  if(uPat>.5&&uPat<1.5){float d=length(vec2(P.x/.46,(P.y-uChest)/(.40)));k=(1.-smoothstep(.95,1.,d))*smoothstep(0.,.1,P.z);}
  else if(uPat>1.5&&uPat<2.5){k=spots(P*1.75)*(1.-smoothstep(.0,.12,P.z-.34)*(1.-smoothstep(.62,.8,length(vec2(P.x*.9,P.y-uEye.y+.1))))) ;}
  else if(uPat>2.5&&uPat<3.5){float a=abs(atan(P.x,P.z));float w=.34*smoothstep(.75,1.7,a);float s=abs(fract(P.y*2.7+.12*sin(a*3.))-.5)*2.;k=1.-smoothstep(w-.05,w+.05,s);k*=smoothstep(.3,.45,P.y)*step(.01,w);}
  else if(uPat>3.5){float e=length(vec2((ax-uEye.x*.92)/.36,(P.y-uEye.y+.02+ax*.06)/.33));float c=length(vec2(P.x/.36,(P.y-uEye.y+.2)/.24));float d=min(e,c);k=(1.-smoothstep(.96,1.02,d))*smoothstep(0.,.1,P.z);}
  diffuseColor.rgb=mix(diffuseColor.rgb,uC2,k);
  float b=length(vec2((ax-uCheek.x)/.15,(P.y-uCheek.y)/.1));diffuseColor.rgb=mix(diffuseColor.rgb,uC3,.55*(1.-smoothstep(.2,1.,b))*step(0.,P.z));
  float A=clamp(vAo,0.,1.);diffuseColor.rgb*=pow(vec3(A),vec3(.85,1.12,1.0)); }`);
  };
  m.customProgramCacheKey = () => 'bichitos';
  return m;
}

const TEX = new Map();
function eyeTexture(kind, accent) {
  const k = kind + accent; if (TEX.has(k)) return TEX.get(k);
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), cat = kind === 'felinos';
  g.fillStyle = cat ? '#fffaf0' : '#1b1722'; g.fillRect(0, 0, 256, 256);
  const oval = (x, y, rx, ry, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  if (kind !== 'botones') {
    const y = cat ? 128 : 134, r = cat ? 74 : 104, gr = g.createLinearGradient(0, y - r, 0, y + r);
    gr.addColorStop(0, '#' + col(accent, -0.28).getHexString()); gr.addColorStop(0.5, '#' + col(accent, -0.08, 0.1).getHexString()); gr.addColorStop(1, '#' + col(accent, 0.24, 0.2).getHexString());
    oval(128, y, r, r * 1.04, '#1b1722'); oval(128, y, r * 0.9, r * 0.95, gr);
    if (cat) oval(128, y, 17, 58, '#15111c'); else oval(128, y - 10, 60, 66, '#15111c');
  }
  const s = kind === 'botones' ? 0.8 : cat ? 0.72 : 1;
  oval(94, 86, 31 * s, 35 * s, '#fff'); oval(160, 166, 14 * s, 15 * s, 'rgba(255,255,255,.85)');
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; TEX.set(k, t); return t;
}
const eyeGeo = (() => { let g; return () => { if (!g) { g = new T.SphereGeometry(1, 40, 28); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * 0.5 + 0.5, p.getY(i) * 0.5 + 0.5); } return g; }; })();
const memo = f => { let v; return () => v || (v = f()); };
const lidGeo = memo(() => flat(new T.SphereGeometry(1.09, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2)));
const lashGeo = memo(() => flat(new T.TorusGeometry(1.09, 0.075, 8, 48).rotateX(Math.PI / 2)));
const smileGeo = memo(() => { const c = new T.CatmullRomCurve3([[-0.1, 0.02], [-0.055, -0.03], [0, 0.012], [0.055, -0.03], [0.1, 0.02]].map(p => new T.Vector3(p[0], p[1], 0.012 - Math.abs(p[0]) * 0.25))); return flat(new T.TubeGeometry(c, 40, 0.013, 8)); });
const arcGeo = memo(() => { const c = new T.CatmullRomCurve3([-1, -0.6, 0, 0.6, 1].map(x => new T.Vector3(x * 0.12, (x * x - 0.5) * 0.09, 0.035 - x * x * 0.03))); return flat(new T.TubeGeometry(c, 32, 0.021, 10)); });
const ballGeo = memo(() => flat(new T.SphereGeometry(1, 28, 20)));
const shadowTex = memo(() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(20,18,30,.62)'); r.addColorStop(0.55, 'rgba(20,18,30,.28)'); r.addColorStop(1, 'rgba(20,18,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); });
function flat(g) { g.setAttribute('ao', new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1)); return g; }
function groundShadow(w, d) { const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, toneMapped: false })); m.position.y = 0.004; m.renderOrder = -1; return m; }

const EL_COLOR = { brasa: ['#ff7a2f', '#ff5a10', 0.55], marea: ['#46b4ff', '#1474d8', 0.35], brote: ['#6fcf5a', '#2f8f2a', 0.2], trueno: ['#ffd23f', '#ffae00', 0.55], niebla: ['#cbb8ff', '#8f6df0', 0.35], roca: ['#7fd6cf', '#2a8f8f', 0.35] };

class Base {
  constructor() { this.group = new T.Group(); this.group.visible = false; this.mats = []; scene.add(this.group); }
  mesh(name, mat, parent) {
    const p = parts[name], m = new T.Mesh(p.g, mat); m.castShadow = m.receiveShadow = true;
    if (parent) { parent.add(m); } return m;
  }
  mat(...a) { const m = material(...a); this.mats.push(m); return m; }
  // Dibuja en un canvas 2D normal: un solo contexto WebGL sirve para todas las mascotas.
  draw(canvas) {
    const w = Math.min(canvas.width, MAX), h = Math.min(canvas.height, MAX); if (!w || !h) return;
    this.group.visible = true; renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true);
    renderer.render(scene, camera); this.group.visible = false;
    const c = canvas.getContext('2d'); c.clearRect(0, 0, canvas.width, canvas.height); c.drawImage(renderer.domElement, 0, MAX - h, w, h, 0, 0, canvas.width, canvas.height);
  }
  dispose() { scene.remove(this.group); this.mats.forEach(m => m.dispose()); if (this.shadow) { this.shadow.geometry.dispose(); this.shadow.material.dispose(); } }
}

class Creature extends Base {
  constructor(d, stage) {
    super(); this.t = Math.random() * 9; this.design = d; this.blinkAt = 2; this.spring = { x: 0, y: 0, vx: 0, vy: 0 };
    const A = n => anchors[`${n}_${d.body}`], src = parts['body_' + d.body];
    const M = this.M = {
      p: this.mat(d.primary, { grad: 1 }), s: this.mat(d.secondary, { side: T.DoubleSide }), a: this.mat(d.accent, { side: T.DoubleSide }), tail: this.mat(d.primary),
      h: this.mat(col(d.secondary, -0.02), { coat: 0.6, rough: 0.35 }), g: this.mat(d.accent, { coat: 1, rough: 0.25, emissive: col(d.accent, -0.1), glow: 0.35 }),
      ink: this.mat('#241c28', { coat: 0.6, rough: 0.4 }), lid: this.mat(d.pattern === 'antifaz' ? col(d.secondary, -0.05) : col(d.primary, -0.02))
    };
    const [ec, em, eg] = EL_COLOR[d.element]; M.e = this.mat(ec, { coat: 1, rough: 0.2, emissive: em, glow: eg });
    const u = M.p.userData.u; u.uPat.value = PATTERN[d.pattern]; u.uC2.value.set(d.secondary); u.uC3.value.copy(col(d.accent, 0.08, 0.1)); u.uEye.value.copy(A('eye').p); u.uCheek.value.copy(A('cheek').p); u.uChest.value = A('chest').p.y - 0.04;

    this.yaw = new T.Group(); this.lean = new T.Group(); this.yaw.add(this.lean); this.group.add(this.yaw);
    this.shadow = groundShadow(2.5, 1.7); this.group.add(this.shadow);
    // Esqueleto propio con la misma jerarquía que en Blender
    const B = this.B = {}, bones = src.bones.map(s => { const b = new T.Bone(); B[s.name] = b; b.userData.p = s.pos; return b; });
    for (const n in B) { B[n].position.copy(B[n].userData.p); if (n !== 'root') B.root.add(B[n]); }
    const body = new T.SkinnedMesh(src.g, M.p); body.castShadow = body.receiveShadow = true; body.frustumCulled = false;
    this.lean.add(B.root, body);
    for (const s of [1, -1]) { const b = B[s > 0 ? 'armL' : 'armR'], q = B.armL.userData.p, a = this.mesh('arm_' + d.body, M.p, b); a.scale.x = s; a.position.set(-q.x * s, -q.y, -q.z); } this.lean.updateMatrixWorld(true); body.bind(new T.Skeleton(bones), body.matrixWorld); this.skeleton = body.skeleton;
    const neck = B.head.userData.p, onHead = p => p.clone().sub(neck), pivot = (p, parent, s = 1) => { const g = new T.Group(), q = p.clone(); q.x *= s; g.position.copy(q); g.scale.x = s; parent.add(g); return g; };

    // Ojos con párpados de verdad
    this.eyes = [];
    const size = { brillantes: [0.165, 0.2], botones: [0.105, 0.12], dormilones: [0.16, 0.165], felinos: [0.175, 0.15] }[d.eyes], e = A('eye');
    for (const s of [1, -1]) {
      const g = new T.Group(), p = onHead(e.p); p.x *= s; g.position.copy(p).addScaledVector(new T.Vector3(e.n.x * s, e.n.y, e.n.z), -0.012);
      g.rotation.set(-e.n.y * 0.6, Math.atan2(e.n.x * s, e.n.z) * 0.8, d.eyes === 'felinos' ? 0.2 * s : 0, 'YXZ'); g.scale.set(size[0], size[1], 0.075);
      const em2 = new T.MeshPhysicalMaterial({ map: eyeTexture(d.eyes, d.accent).clone(), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.9 }); this.mats.push(em2);
      const ball = new T.Mesh(eyeGeo(), em2), lid = new T.Group(); lid.add(new T.Mesh(lidGeo(), M.lid), new T.Mesh(lashGeo(), M.ink)); g.add(ball, lid); B.head.add(g);
      const arc = new T.Mesh(arcGeo(), M.ink); arc.position.copy(g.position); arc.position.z += 0.02; arc.rotation.y = g.rotation.y; arc.scale.setScalar(Math.max(0.75, size[0] / 0.165)); B.head.add(arc);
      this.eyes.push({ g, lid, arc, tex: em2.map });
    }
    const m = A('mouth'); this.mouth = new T.Group(); this.mouth.position.copy(onHead(m.p)).add(new T.Vector3(0, 0, 0.006)); this.mouth.rotation.x = -m.n.y * 0.7;
    this.smile = new T.Mesh(smileGeo(), M.ink); this.open = new T.Group(); this.open.position.y = -0.035;
    const cav = new T.Mesh(ballGeo(), this.mat('#5c1626', { rough: 0.5 })), tongue = new T.Mesh(ballGeo(), this.mat('#f0788c', { coat: 0.5 })); cav.scale.set(0.105, 0.085, 0.03); tongue.scale.set(0.062, 0.042, 0.03); tongue.position.set(0, -0.036, 0.012); this.open.add(cav, tongue);
    this.mouth.add(this.smile, this.open); B.head.add(this.mouth);
    const no = A('nose'), nose = new T.Mesh(ballGeo(), M.ink); nose.scale.set(0.042, 0.028, 0.025); nose.position.copy(onHead(no.p)); B.head.add(nose);

    // Orejas, cola y extras
    this.ears = []; this.bends = [];
    const own = (name, parent) => { const p = parts[name], c = this.mat(p.mat === 'h' ? col(d.secondary, -0.02) : p.mat === 'p' ? d.primary : p.mat === 's' ? d.secondary : d.accent, p.mat === 'g' ? { coat: 1, rough: 0.25, emissive: col(d.accent, -0.1), glow: 0.35 } : p.mat === 'h' ? { coat: 0.6, rough: 0.35 } : { side: T.DoubleSide }); this.mesh(name, c, parent); return c.userData.u.uBend.value; };
    const an = Object.keys(parts), ea = A('ear');
    if (d.ears !== 'ninguna') for (const s of [1, -1]) {
      const g = pivot(onHead(ea.p), B.head, s), t = new T.Group(); t.rotation.z = -Math.atan2(ea.n.x, ea.n.y) * 0.35 + EAR_TILT[d.ears]; g.add(t); g.position.y -= 0.03;
      const bends = an.filter(n => n === 'ear_' + d.ears || n.startsWith(`ear_${d.ears}_`)).map(n => own(n, t)); this.ears.push({ g: t, z: t.rotation.z, s, bends });
    }
    if (d.tail !== 'ninguna') { const ta = A('tail'); this.tail = pivot(ta.p, B.root); this.tail.rotation.x = 0.08; this.tailBends = an.filter(n => n === 'tail_' + d.tail || n.startsWith(`tail_${d.tail}_`)).map(n => own(n, this.tail)); }
    this.floaters = [];
    const gem = (scale, parent) => { const g = this.mesh('el_' + d.element, M.e, parent); g.scale.setScalar(scale); return g; };
    if (stage >= 2) {
      const c = A('chest'), r = this.mesh('ruff', M.s, B.root); r.position.copy(c.p); r.position.y = B.head.userData.p.y - (d.body === 'cabezon' ? 0.02 : 0.06); 
      const hit = c.p.clone(); r.position.z = hit.z - 0.01; r.scale.setScalar(d.body === 'cabezon' ? 0.85 : 1);
      const g = gem(0.24, B.root); g.position.set(0, r.position.y - 0.02, r.position.z + 0.13);
      if (d.body !== 'gota') { const tp = A('top'), t = this.mesh('tuft', M.a, B.head); t.position.copy(onHead(tp.p)); t.position.y -= 0.03; }
      for (let i = 0; i < (stage >= 3 ? 3 : 2); i++) this.floaters.push(gem(stage >= 3 ? 0.27 : 0.21, this.yaw));
    }
    this.wings = [];
    if (stage >= 3) for (const s of [1, -1]) { const g = pivot(A('back').p, B.root, s), w = this.mesh('wing', M.s, g); w.scale.setScalar(0.95); g.rotation.order = 'YXZ'; this.wings.push({ g, s }); }
    this.props = {}; this.geos = [];
    { const g = src.g.attributes.position; let w = 0; for (let i = 0; i < g.count; i++) if (Math.abs(g.getY(i) - e.p.y - 0.04) < 0.05) w = Math.max(w, Math.abs(g.getX(i))); this.headHalf = w; }
    this.top = A('top').p.y; this.P = {}; this.Y = 0;
  }

  // Los accesorios se crean la primera vez que hacen falta.
  hold(task) {
    if (task === this.task) return; if (this.props[this.task]) this.props[this.task].show(false); this.task = task; if (!task) return;
    const p = this.props[task] || (this.props[task] = makeProp(task, { mat: (...a) => this.mat(...a), flat, geos: this.geos, head: this.B.head, lean: this.lean, armL: this.B.armL, armR: this.B.armR, neck: this.B.head.userData.p, shoulder: this.B.armL.userData.p, A: n => anchors[`${n}_${this.design.body}`], headHalf: this.headHalf, topY: this.design.body === 'gota' ? anchors.eye_gota.p.y + 0.5 : this.top, accent: this.design.accent })); p.show(true);
  }

  // inp: { mode, yaw, look:{x,y}, speed, vx, vy, air }
  update(dt, inp = {}) {
    dt = Math.min(dt, 0.1); const t = this.t += dt, { sin, cos, abs, PI } = Math, mode = inp.mode || 'idle', L = inp.look || { x: 0, y: 0 };
    const w = { aLx: 0, aLz: 0.05, aRx: 0, aRz: 0.05, lL: 0, lR: 0, hx: 0, hy: L.x * 0.5, hz: 0, y: 0, rx: 0, rz: 0, sq: 0, eye: 1, happy: 0, mouth: 0, ear: 0, wing: 0.12, flap: 2.2, wag: 0.25, wagV: 2.6 };
    w.hx = -L.y * 0.28;
    const task = mode === 'hacer' && TASKS.includes(inp.task) ? inp.task : null; this.hold(task); if (task) this.props[task].tick(t);
    const breathe = sin(t * 2.3);
    switch (mode) {
      case 'walk': { const p = t * (inp.speed || 9), s = sin(p); w.lL = -s * 0.75; w.lR = s * 0.75; w.aLx = s * 0.7; w.aRx = -s * 0.7; w.aLz = w.aRz = 0.22; w.y = abs(cos(p)) * 0.075; w.rz = s * 0.075; w.hz = -s * 0.05; w.sq = abs(cos(p)) * 0.05 - 0.025; w.rx = 0.06; w.wagV = 9; w.ear = abs(cos(p)) * 0.12; break; }
      case 'jump': w.aLz = w.aRz = 2.1; w.lL = 0.55; w.lR = -0.35; w.sq = 0.1; w.hx = -0.2; w.mouth = 1; w.wing = 0.7; w.flap = 18; w.ear = -0.25; break;
      case 'fall': w.aLz = 2.2 + sin(t * 22) * 0.25; w.aRz = 2.2 + cos(t * 22) * 0.25; w.lL = sin(t * 14) * 0.45; w.lR = -w.lL; w.sq = 0.07; w.mouth = 1; w.wing = 0.6; w.flap = 24; w.ear = 0.45; break;
      case 'crouch': w.sq = -0.2; w.aLx = w.aRx = 0.7; w.hx = -0.15; break;
      case 'drag': w.aLz = w.aRz = 2.35; w.lL = sin(t * 5) * 0.4; w.lR = sin(t * 5 + 1.6) * 0.4; w.rz = Math.max(-0.5, Math.min(0.5, -(inp.vx || 0) / 1800)); w.sq = 0.08; w.mouth = 0.6; w.wing = 0.4; w.flap = 12; break;
      case 'happy': { const h = abs(sin(t * 7)); w.y = h * 0.28; w.aLz = w.aRz = 1.9 + sin(t * 14) * 0.25; w.sq = h * 0.12 - 0.05; w.happy = 1; w.eye = 0; w.mouth = 1; w.rz = sin(t * 7) * 0.06; w.wing = 0.6; w.flap = 14; w.wag = 0.5; w.wagV = 16; w.lL = w.lR = h * 0.25; break; }
      case 'wave': w.aRz = 2.35 + sin(t * 11) * 0.35; w.hz = 0.12; w.mouth = 0.8; w.rz = -0.04; w.wag = 0.4; w.wagV = 9; break;
      case 'sit': w.lL = -1.15 + sin(t * 3) * 0.22; w.lR = -1.15 - sin(t * 3) * 0.22; w.y = -0.16; w.aLx = w.aRx = -0.25; w.aLz = w.aRz = 0.02; break;
      case 'sleep': w.lL = w.lR = -1.2; w.y = -0.18; w.hx = 0.32; w.hy = 0; w.hz = 0.14; w.eye = 0; w.sq = sin(t * 1.4) * 0.03 - 0.03; w.aLx = w.aRx = -0.35; w.wing = -0.1; w.flap = 0; w.wag = 0.03; w.ear = 0.2; break;
      case 'hacer': {
        const seat = () => { w.lL = w.lR = -1.2; w.y = -0.16; }, s = sin(t * 13), n = sin(t * 2.2); w.hy *= 0.3; w.hx = 0;
        if (task === 'codigo') { seat(); w.aLx = -1.25 + s * 0.16; w.aRx = -1.25 - s * 0.16; w.aLz = w.aRz = -0.25; w.hx = 0.16 + sin(t * 1.1) * 0.04; w.hz = sin(t * 0.8) * 0.05; }
        else if (task === 'escribir') { seat(); w.aRx = -1.15 + sin(t * 9) * 0.1; w.aRz = -0.3 + sin(t * 2.8) * 0.14; w.aLx = -1.1; w.aLz = -0.2; w.hx = 0.26; w.hz = sin(t * 2.8) * 0.05; }
        else if (task === 'hoja') { w.aLz = 1.35 + n * 0.25; w.aLx = -0.45 + sin(t * 3.4) * 0.15; w.hy = 0.55; w.hx = 0; w.hz = -0.06; w.rz = 0.03 * n; w.aRz = 0.25; }
        else if (task === 'correo') { w.aLx = -1.45; w.aLz = 0.1; w.hy = 0.32; w.hx = 0.14; w.y = abs(sin(t * 3)) * 0.05; w.mouth = 0.55; w.aRz = 0.5 + s * 0.05; w.wagV = 9; }
        else if (task === 'video') { seat(); w.aLx = -1.0; w.aRx = -0.4; w.hx = -0.12; w.mouth = (t * 0.75) % 1 > 0.35 && (t * 0.75) % 1 < 0.75 ? 0.9 : 0; w.wagV = 6; }
        else if (task === 'musica') { const b = sin(t * 6.4); w.rz = b * 0.12; w.hz = b * 0.16; w.y = abs(b) * 0.09; w.aLz = 0.7 + b * 0.5; w.aRz = 0.7 - b * 0.5; w.lL = Math.max(0, b) * 0.4; w.lR = Math.max(0, -b) * 0.4; w.happy = 1; w.eye = 0; w.wag = 0.5; w.wagV = 6.4; w.hy = 0; }
        else if (task === 'reunion') { w.mouth = sin(t * 1.1) > -0.2 ? 0.35 + abs(sin(t * 8)) * 0.5 : 0; w.hx = sin(t * 3.2) * 0.08; w.aRz = 0.9 + sin(t * 3) * 0.4; w.aRx = -0.6; w.aLz = 0.3 + n * 0.15; }
        else if (task === 'diseno') { w.aLx = -1.2; w.aLz = 0.15; w.aRz = 1.25 + sin(t * 3.6) * 0.45; w.aRx = -0.9 + cos(t * 3.6) * 0.3; w.hy = -0.2; w.hz = sin(t * 1.8) * 0.1; w.rz = n * 0.03; }
        else if (task === 'almacen') { const p = (t * 0.5) % 1; w.aLz = 1.05 + sin(t * 5) * 0.1; w.aLx = -0.75; w.aRz = p > 0.82 ? 1.7 : 0.25; w.hy = 0.5; w.hx = 0.1; w.y = p > 0.82 ? abs(sin((p - 0.82) * 17)) * 0.08 : 0; w.mouth = p > 0.82 ? 0.7 : 0; w.rz = -0.03; }
        else if (task === 'leer') { seat(); w.aLx = w.aRx = -1.3; w.aLz = w.aRz = -0.2; w.hx = 0.2; w.hy = sin(t * 1.6) * 0.14; }
        break; }
      case 'climb': { const s = sin(t * 8); w.aLz = 2.5 + s * 0.35; w.aRz = 2.5 - s * 0.35; w.aLx = w.aRx = -0.35; w.lL = -0.5 + s * 0.5; w.lR = -0.5 - s * 0.5; w.rz = s * 0.09; w.y = abs(s) * 0.05; w.hx = -0.25; w.wagV = 7; break; }
      default: w.sq = breathe * 0.013; w.rz = sin(t * 0.9) * 0.018; w.hz = sin(t * 0.7) * 0.05; w.aLz = w.aRz = 0.07 + breathe * 0.03;
    }
    const fast = mode === 'walk' || mode === 'climb' || mode === 'happy' ? 26 : 13, P = this.P;
    for (const k in w) if (k === 'flap' || k === 'wagV') P[k] = w[k]; else P[k] = P[k] === undefined ? w[k] : damp(P[k], w[k], k === 'hx' || k === 'hy' ? 7 : fast, dt);
    let dy = (inp.yaw || 0) - this.Y; dy = Math.atan2(sin(dy), cos(dy)); this.Y = inp.snap ? inp.yaw : this.Y + dy * (1 - Math.exp(-9 * dt)); this.yaw.rotation.y = this.Y;
    this.lean.position.y = P.y; this.lean.rotation.set(P.rx, 0, P.rz); this.lean.scale.set(1 - P.sq * 0.55, 1 + P.sq, 1 - P.sq * 0.55);
    const B = this.B; B.head.rotation.set(P.hx, P.hy, P.hz); B.armL.rotation.set(P.aLx, 0, P.aLz); B.armR.rotation.set(P.aRx, 0, -P.aRz); B.legL.rotation.x = P.lL; B.legR.rotation.x = P.lR;
    // Inercia de orejas y cola
    const S = this.spring, step = Math.min(dt, 0.033); const fx = -(inp.vx || 0) / 900 - P.rz * 1.6 - dy * 1.4, fy = (inp.vy || 0) / 2200 + (P.y - (this.py || 0)) * 3; this.py = P.y;
    S.vx += ((fx - S.x) * 150 - S.vx * 11) * step; S.vy += ((fy - S.y) * 150 - S.vy * 11) * step; S.x += S.vx * step; S.y += S.vy * step; S.x = Math.max(-1, Math.min(1, S.x)); S.y = Math.max(-1, Math.min(1, S.y));
    const twitch = Math.max(0, sin(t * 0.83 + 1)) ** 40 * sin(t * 40) * 0.16;
    for (const e of this.ears) { e.g.rotation.z = e.z - P.ear * 0.6 + S.y * 0.25 + (e.s > 0 ? twitch : 0); for (const b of e.bends) b.set(S.x * 0.35 * e.s, 0, -S.y * 0.3); }
    if (this.tail) { const g = sin(t * P.wagV) * P.wag; this.tail.rotation.y = g; for (const b of this.tailBends) b.set(sin(t * P.wagV - 0.9) * P.wag * 0.5 - S.x * 0.3, S.y * 0.25, 0); }
    for (const x of this.wings) { x.g.rotation.set(0, (0.42 - P.wing * 0.45 + sin(t * P.flap) * (0.12 + P.wing * 0.5)), 0.1 + P.wing * 0.3); }
    this.floaters.forEach((f, i) => { const a = t * 0.9 + i * PI * 2 / this.floaters.length; f.position.set(cos(a) * 1.18, 1.25 + sin(t * 1.7 + i * 2) * 0.16 + this.top * 0.12, sin(a) * 1.0); f.rotation.y = -this.Y + sin(t + i) * 0.5; });
    // Mirada, parpadeo y boca
    if (t > this.blinkAt) this.blinkAt = t + 2 + Math.random() * 3.5;
    const until = this.blinkAt - t, bl = until < 0.16 ? abs(until / 0.08 - 1) : 1, rest = this.design.eyes === 'dormilones' ? 0.52 : this.design.eyes === 'felinos' ? 0.8 : 1, open = Math.min(P.eye * rest, bl * rest);
    const shut = P.eye < 0.25;
    for (const e of this.eyes) { e.g.visible = !shut; e.arc.visible = shut; e.arc.scale.y = Math.abs(e.arc.scale.x) * (P.happy > 0.5 ? -1 : 1); e.lid.rotation.x = 1.22 - open * 2.75; e.tex.offset.set(-L.x * 0.07, -L.y * 0.05); }
    this.open.scale.setScalar(Math.max(0.001, P.mouth)); this.open.visible = P.mouth > 0.08; this.smile.visible = !this.open.visible;
    const air = inp.air ? 0 : 1; this.shadow.visible = !!air; this.shadow.material.opacity = 1 - Math.min(0.6, P.y * 1.8);
  }
  dispose() { super.dispose(); this.geos.forEach(g => g.dispose()); this.skeleton.dispose(); }
}

const HOUSE = { wall: ['#f2b56b', {}], roof: ['#d9574f', { side: T.DoubleSide }], wood: ['#7a4f35', { rough: 0.7 }], dark: ['#2b1a1c', { emissive: '#ff9a3c', glow: 0 }], door: ['#2f8f83', { coat: 0.4 }], gold: ['#ffc845', { metal: 0.6, rough: 0.25, coat: 1 }], glass: ['#ffe3a0', { coat: 1, rough: 0.15, emissive: '#ffb347', glow: 0.25 }], stone: ['#b9b6c4', { rough: 0.85 }], leaf: ['#5fae62', {}] };
class House extends Base {
  constructor() {
    super(); this.g = new T.Group(); this.group.add(this.g); this.open = 0; this.lit = 0; this.t = 0; const M = this.M = {};
    for (const k in HOUSE) M[k] = this.mat(...HOUSE[k]);
    M.wall.userData.u.uGrad.value = 1;
    for (const n in parts) if (n.startsWith('house_') && n !== 'house_knob') { const p = parts[n], m = this.mesh(n, M[p.mat], this.g); m.position.copy(p.pos); m.quaternion.copy(p.rot); if (n === 'house_door') { this.door = m; const k = this.mesh('house_knob', M.gold, m); k.position.copy(parts.house_knob.pos); } }
    this.g.scale.setScalar(0.86); this.g.rotation.y = 0; this.shadow = groundShadow(4.2, 3.2); this.group.add(this.shadow);
  }
  update(dt, { open = 0, lit = 0 } = {}) {
    this.t += dt; this.open = damp(this.open, open, 7, dt); this.lit = damp(this.lit, lit, 5, dt); this.door.rotation.y = -this.open * 1.7;
    this.M.glass.emissiveIntensity = 0.25 + this.lit * (1.3 + Math.sin(this.t * 5) * 0.12); this.M.dark.emissiveIntensity = this.lit * 0.05;
  }
}

export { TASKS, init, VIEW, GROUND };
export const lite = () => { if (key) key.castShadow = false; };
export const available = () => ok;
export const creature = (design, stage) => new Creature(design, stage);
export const house = () => new House();
