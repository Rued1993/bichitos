// Dibuja una criatura original en SVG a partir de su diseño. Lienzo 200x200, pies en y=190.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Creature = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  let uid = 0;

  function shade(hex, f) { // f<0 oscurece, f>0 aclara
    const n = parseInt(hex.slice(1), 16), t = f < 0 ? 0 : 255, k = Math.abs(f);
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(c => Math.round(c + (t - c) * k).toString(16).padStart(2, '0')).join('');
  }

  // Cada cuerpo define su silueta y los puntos donde se enganchan las demás piezas.
  const BODIES = {
    redondo: { d: 'M100 66C140 66 160 96 160 130C160 166 136 184 100 184C64 184 40 166 40 130C40 96 60 66 100 66Z', ear: [36, 78], face: 118, belly: [100, 156, 34, 25], tail: [150, 150], arm: [44, 142], foot: 24, side: 58 },
    cabezon: { d: 'M100 44C142 44 164 66 164 96C164 118 152 131 134 137C141 150 140 184 100 184C60 184 59 150 66 137C48 131 36 118 36 96C36 66 58 44 100 44Z', ear: [40, 56], face: 98, belly: [100, 162, 22, 18], tail: [132, 162], arm: [66, 152], foot: 18, side: 60 },
    gota: { d: 'M104 40C112 64 158 88 158 132C158 166 134 184 100 184C66 184 42 166 42 132C42 90 84 76 104 40Z', ear: [44, 98], face: 128, belly: [100, 162, 32, 19], tail: [150, 152], arm: [45, 150], foot: 23, side: 55 },
    largo: { d: 'M100 42C132 42 146 64 146 92L150 146C151 172 132 184 100 184C68 184 49 172 50 146L54 92C54 64 68 42 100 42Z', ear: [30, 52], face: 88, belly: [100, 148, 30, 30], tail: [144, 158], arm: [54, 132], foot: 22, side: 44 }
  };

  // Oreja derecha, con base en (0,0) y apuntando hacia arriba; la izquierda es su reflejo.
  const EARS = {
    hojas: c => `<path d="M0 6C-10 -14 2 -40 26 -46C34 -24 24 -2 0 6Z" fill="${c.accent}" ${c.st}/><path d="M3 0C8 -16 14 -28 22 -38" fill="none" stroke="${c.line}" stroke-width="2.5"/>`,
    gato: c => `<path d="M-16 6L10 -38Q22 -14 20 14Z" fill="${c.primary}" ${c.st}/><path d="M-4 2L9 -22Q14 -8 13 6Z" fill="${c.accent}"/>`,
    caidas: c => `<path d="M-8 0C10 -16 36 -4 38 28C39 48 22 52 16 36C12 24 4 14 -8 12Z" fill="${c.accent}" ${c.st}/>`,
    cuernos: c => `<path d="M-12 6C-6 -12 6 -20 8 -40C26 -24 24 0 12 12Z" fill="${c.secondary}" ${c.st}/><path d="M-3 -6L15 -3M4 -18L19 -14" stroke="${c.line}" stroke-width="2.5"/>`,
    antenas: c => `<path d="M-6 4C-4 -20 8 -32 18 -34" fill="none" stroke="${c.line}" stroke-width="5" stroke-linecap="round"/><circle cx="20" cy="-35" r="9" fill="${c.accent}" ${c.st}/>`,
    aletas: c => `<path d="M-6 8C2 -18 22 -30 42 -28C36 -20 38 -14 42 -8C34 -6 32 2 34 10C20 8 8 14 0 20Z" fill="${c.accent}" ${c.st}/>`,
    ninguna: () => ''
  };

  const TAILS = { // base en (0,0), hacia la derecha
    espiral: c => `<path d="M-8 4C20 12 40 -2 38 -22C36 -38 14 -38 14 -23C14 -13 26 -13 27 -21" fill="none" stroke="${c.line}" stroke-width="15" stroke-linecap="round"/><path d="M-8 4C20 12 40 -2 38 -22C36 -38 14 -38 14 -23C14 -13 26 -13 27 -21" fill="none" stroke="${c.accent}" stroke-width="8" stroke-linecap="round"/>`,
    pompon: c => `<path d="M0 6Q16 6 22 -6" stroke="${c.line}" stroke-width="7" fill="none"/><path d="M14 -10a10 10 0 0 1 9-15a11 11 0 0 1 18 4a10 10 0 0 1-1 17a11 11 0 0 1-17 3a9 9 0 0 1-9-9Z" fill="${c.secondary}" ${c.st}/>`,
    hoja: c => `<path d="M-6 6C10 8 16 2 20 -8" stroke="${c.line}" stroke-width="6" fill="none"/><path d="M18 -4C8 -22 22 -44 42 -48C50 -26 40 -6 18 -4Z" fill="${c.accent}" ${c.st}/><path d="M20 -8L36 -36" stroke="${c.line}" stroke-width="2.5"/>`,
    aleta: c => `<path d="M-8 -6C8 -4 18 -10 40 -30C38 -14 36 -8 32 -4C38 2 42 8 44 20C24 14 10 14 -8 14Z" fill="${c.accent}" ${c.st}/>`,
    estrella: c => `<path d="M-6 6Q12 8 20 -6" stroke="${c.line}" stroke-width="6" fill="none"/><path d="M28 -34l6 11 13 1-9 9 3 13-13-5-11 7 1-13-10-8 13-3Z" fill="${c.accent}" ${c.st}/>`,
    ninguna: () => ''
  };

  const ICONS = { // símbolo del elemento, centrado en (0,0), ~20px
    brasa: ['#ff8a3d', 'M0 -11C2 -4 8 -2 8 4A8 7 0 0 1 -8 4C-8 0 -5 -1 -4 -5C-2 -4 0 -6 0 -11Z'],
    marea: ['#3fa9f5', 'M0 -11C5 -4 8 0 8 4A8 7 0 0 1 -8 4C-8 0 -5 -4 0 -11Z'],
    brote: ['#57b84f', 'M0 10V0C-10 1 -11 -7 -10 -9C-3 -9 0 -6 0 -1C0 -7 4 -10 10 -10C11 -3 7 2 0 2Z'],
    trueno: ['#f5c02c', 'M3 -11L-8 2H-1L-4 11L8 -3H1Z'],
    niebla: ['#a48be0', 'M-9 6A5 5 0 0 1 -7 -3A7 7 0 0 1 6 -4A5 5 0 0 1 8 6Z'],
    roca: ['#a58466', 'M-9 7L-7 -4L0 -10L8 -5L10 7Z']
  };

  function eyes(kind, y, c) {
    const pair = f => f(-1) + f(1);
    const X = 24, ink = '#241f2e';
    const open = {
      brillantes: s => `<ellipse cx="${100 + s * X}" cy="${y}" rx="9.5" ry="12.5" fill="${ink}"/><circle cx="${103 + s * X}" cy="${y - 5}" r="4" fill="#fff"/><circle cx="${97 + s * X}" cy="${y + 5}" r="2" fill="#fff"/>`,
      botones: s => `<circle cx="${100 + s * X}" cy="${y}" r="7" fill="${ink}"/><circle cx="${102 + s * X}" cy="${y - 2.5}" r="2.3" fill="#fff"/>`,
      dormilones: s => `<path d="M${89 + s * X} ${y - 2}h22a11 11 0 0 1-22 0Z" fill="${ink}"/><path d="M${87 + s * X} ${y - 2}h26" stroke="${ink}" stroke-width="4" stroke-linecap="round"/><circle cx="${103 + s * X}" cy="${y + 3}" r="2.5" fill="#fff"/>`,
      felinos: s => `<g transform="translate(${100 + s * X} ${y}) scale(${s} 1)"><path d="M-12 4C-6 -8 6 -12 13 -10C13 4 4 11 -12 4Z" fill="#fff" stroke="${ink}" stroke-width="3"/><ellipse cx="2" cy="-1.5" rx="3.6" ry="7" fill="${ink}"/></g>`
    }[kind];
    const arc = (s, k) => `<path d="M${90 + s * X} ${y}q10 ${k} 20 0" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`;
    return `<g class="e-open">${pair(open)}</g><g class="e-happy">${pair(s => arc(s, -13))}</g><g class="e-sleep">${pair(s => arc(s, 10))}</g>`;
  }

  function svg(design, stage) {
    if (design.image) return `<img class="creature-img" src="${design.image}" alt="" draggable="false">`;
    const id = 'c' + (uid++), b = BODIES[design.body];
    const line = shade(design.primary, -0.55);
    const c = { ...design, line, st: `stroke="${line}" stroke-width="4" stroke-linejoin="round"` };
    const patterns = {
      liso: '',
      panza: `<ellipse cx="${b.belly[0]}" cy="${b.belly[1]}" rx="${b.belly[2]}" ry="${b.belly[3]}" fill="${c.secondary}"/>`,
      manchas: `<g fill="${c.secondary}"><circle cx="58" cy="${b.face - 22}" r="13"/><circle cx="142" cy="${b.face + 32}" r="15"/><circle cx="128" cy="${b.face - 36}" r="8"/><circle cx="66" cy="${b.face + 46}" r="9"/></g>`,
      rayas: `<g fill="none" stroke="${c.secondary}" stroke-width="9" stroke-linecap="round"><path d="M40 ${b.face + 38}Q100 ${b.face + 56} 160 ${b.face + 38}M40 ${b.face + 56}Q100 ${b.face + 74} 160 ${b.face + 56}"/></g>`,
      antifaz: `<path d="M100 ${b.face - 12}C80 ${b.face - 28} 48 ${b.face - 22} 50 ${b.face + 4}C52 ${b.face + 26} 84 ${b.face + 30} 100 ${b.face + 22}C116 ${b.face + 30} 148 ${b.face + 26} 150 ${b.face + 4}C152 ${b.face - 22} 120 ${b.face - 28} 100 ${b.face - 12}Z" fill="${c.secondary}"/>`
    };
    const ear = EARS[design.ears](c), [ex, ey] = b.ear;
    const mirror = (inner, x, y, cls) => `<g transform="translate(${100 + x} ${y})"><g class="${cls}">${inner}</g></g><g transform="translate(${100 - x} ${y}) scale(-1 1)"><g class="${cls}">${inner}</g></g>`;
    const [icol, ipath] = ICONS[design.element];
    const icon = (x, y, s, cls) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="${cls || ''}" d="${ipath}" fill="${icol}" stroke="${shade(icol, -0.45)}" stroke-width="2.5" stroke-linejoin="round"/></g>`;
    const wings = stage >= 3 ? mirror(`<path d="M0 0C14 -34 34 -44 46 -42C42 -34 44 -28 48 -24C40 -20 42 -12 44 -8C34 -8 32 0 30 6C20 2 10 6 0 12Z" fill="${c.secondary}" ${c.st}/>`, b.side - 10, b.belly[1] - 14, 'wing') : '';
    const ruff = stage >= 2 ? icon(100, b.belly[1], 1, 'gem') : '';
    const aura = stage >= 2 ? icon(24, 62, 0.7, 'float f1') + icon(178, 54, 0.6, 'float f2') + (stage >= 3 ? icon(100, 14, 0.95, 'float f3') : '') : '';
    const foot = x => `<ellipse cx="${x}" cy="184" rx="14" ry="8" fill="${shade(c.primary, -0.12)}" ${c.st}/>`;
    const armX = b.arm[0], armY = b.arm[1];
    const armP = `<ellipse rx="8" ry="13" transform="rotate(-24)" fill="${shade(c.primary, -0.06)}" ${c.st}/>`;
    return `<svg class="creature" viewBox="0 0 200 200" aria-hidden="true">
<defs><clipPath id="${id}"><path d="${b.d}"/></clipPath></defs>
<g class="foot fl">${foot(100 - b.foot)}</g><g class="foot fr">${foot(100 + b.foot)}</g>
<g class="torso">
<g transform="translate(${b.tail[0]} ${b.tail[1]})"><g class="tail">${TAILS[design.tail](c)}</g></g>
${wings}${mirror(ear, ex, ey, 'ear')}
<path d="${b.d}" fill="${c.primary}"/>
<g clip-path="url(#${id})">${patterns[design.pattern]}<path d="M36 200Q100 170 170 200Z" fill="${line}" opacity=".12"/></g>
<path d="${b.d}" fill="none" ${c.st}/>
<g transform="translate(${armX} ${armY})">${armP}</g><g transform="translate(${200 - armX} ${armY}) scale(-1 1)">${armP}</g>
<g class="eyes">${eyes(design.eyes, b.face, c)}</g>
<ellipse cx="60" cy="${b.face + 15}" rx="7" ry="4.5" fill="${c.accent}" opacity=".5"/><ellipse cx="140" cy="${b.face + 15}" rx="7" ry="4.5" fill="${c.accent}" opacity=".5"/>
<path d="M92 ${b.face + 12}q4 6 8 0q4 6 8 0" fill="none" stroke="#241f2e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
${ruff}</g>${aura}</svg>`;
  }

  const elementIcon = el => { const [col, d] = ICONS[el]; return `<svg class="el" viewBox="-12 -12 24 24" aria-hidden="true"><path d="${d}" fill="${col}"/></svg>`; };
  return { svg, elementIcon };
});
