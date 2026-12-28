// Geometría pura: convierte la lista de ventanas en repisas por las que caminar.
'use strict';

// windows: de delante hacia atrás, [{id,x,y,w,h}] en coordenadas del área de trabajo.
function platformsFrom(windows, area, headroom = 110, minWidth = 110) {
  const out = [];
  windows.forEach((w, i) => {
    if (w.y < headroom || w.y > area.h - 60) return; // sin sitio encima, o pegada al suelo
    let segs = [[Math.max(0, w.x), Math.min(area.w, w.x + w.w)]];
    for (const o of windows.slice(0, i)) {
      if (o.y >= w.y || o.y + o.h <= w.y - 40) continue; // no tapa el borde superior
      segs = segs.flatMap(([a, b]) => [[a, Math.min(b, o.x)], [Math.max(a, o.x + o.w), b]]).filter(([a, b]) => b > a);
    }
    for (const [x1, x2] of segs) if (x2 - x1 >= minWidth) out.push({ id: w.id, x1, x2, y: w.y, h: w.h, wx: w.x, left: x1 === w.x, right: x2 === w.x + w.w });
  });
  return out;
}
module.exports = { platformsFrom };
