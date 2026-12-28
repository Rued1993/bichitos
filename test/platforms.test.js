const test = require('node:test'), assert = require('node:assert');
const { platformsFrom } = require('../src/platforms'); const area = { w: 1920, h: 1040 };
const segs = l => platformsFrom(l, area).map(p => [p.id, p.x1, p.x2]);
test('una ventana libre es una repisa entera', () => { const [p] = platformsFrom([{ id: 1, x: 100, y: 300, w: 800, h: 400 }], area); assert.deepEqual([p.x1, p.x2, p.y, p.left, p.right], [100, 900, 300, true, true]); });
test('una ventana delante parte la repisa de atrás', () => { assert.deepEqual(segs([{ id: 1, x: 400, y: 200, w: 200, h: 500 }, { id: 2, x: 100, y: 300, w: 800, h: 400 }]), [[1, 400, 600], [2, 100, 400], [2, 600, 900]]); });
test('una maximizada no sirve y tapa a las demás', () => { assert.deepEqual(segs([{ id: 1, x: -8, y: -8, w: 1936, h: 1056 }, { id: 2, x: 100, y: 300, w: 800, h: 400 }]), []); });
test('recorta en los bordes de la pantalla', () => { assert.deepEqual(segs([{ id: 1, x: -200, y: 300, w: 500, h: 200 }]), [[1, 0, 300]]); });
