/** Traçat de cables i agrupació en nodes elèctrics (comú a totes les vistes). */
import { PARTS, terminalPos, terminalDir } from '../art/parts.js';

export const GRID = 20;
export const snap = (v) => Math.round(v / GRID) * GRID;

export function compById(circuit, id) { return circuit.components.find((c) => c.id === id); }

/** Posició del component en una vista (la vista realista pot tenir una disposició pròpia: rx, ry, rrot). */
let UPRIGHT = false;
/** A les vistes realistes no editables, els components es dibuixen drets (els cables corbs s'adapten). */
export function setUpright(v) { UPRIGHT = v; }
export function placed(c, mode) {
  if (mode !== 'real') return c;
  if (c.rx != null) return { ...c, x: c.rx, y: c.ry, rot: c.rrot ?? c.rot };
  if (UPRIGHT && c.rot) return { ...c, rot: c.rrot ?? (c.rot === 180 ? 180 : 0) };
  return c;
}

export function endPoint(circuit, end, mode) {
  let c = compById(circuit, end.c);
  if (!c) return { p: [0, 0], d: [0, 0] };
  c = placed(c, mode);
  return { p: terminalPos(c, end.t), d: terminalDir(c, end.t) };
}

/** Punts d'un cable en traçat ortogonal (esquema). */
export function orthoPoints(circuit, w) {
  const A = endPoint(circuit, w.a); const B = endPoint(circuit, w.b);
  const [x1, y1] = A.p; const [x2, y2] = B.p;
  let d1 = A.d; let d2 = B.d;
  if (!d1[0] && !d1[1]) d1 = Math.abs(x2 - x1) >= Math.abs(y2 - y1) ? [Math.sign(x2 - x1) || 1, 0] : [0, Math.sign(y2 - y1) || 1];
  if (!d2[0] && !d2[1]) d2 = d1[0] ? [-d1[0], 0] : [0, -d1[1]];
  const h1 = d1[0] !== 0; const h2 = d2[0] !== 0;
  if (x1 === x2 && y1 === y2) return [[x1, y1]];
  if (y1 === y2 && h1 && h2 && w.mid == null) return [[x1, y1], [x2, y2]];
  if (x1 === x2 && !h1 && !h2 && w.mid == null) return [[x1, y1], [x2, y2]];
  let pts;
  if (h1 && h2) {
    const mx = w.mid ?? snapMid((x1 + x2) / 2, x1, x2, d1, d2);
    pts = [[x1, y1], [mx, y1], [mx, y2], [x2, y2]];
  } else if (!h1 && !h2) {
    const my = w.mid ?? snapMid((y1 + y2) / 2, y1, y2, [d1[1]], [d2[1]]);
    pts = [[x1, y1], [x1, my], [x2, my], [x2, y2]];
  } else if (h1 && !h2) {
    pts = w.flip ? [[x1, y1], [x1, y2], [x2, y2]] : [[x1, y1], [x2, y1], [x2, y2]];
  } else {
    pts = w.flip ? [[x1, y1], [x2, y1], [x2, y2]] : [[x1, y1], [x1, y2], [x2, y2]];
  }
  return dedupe(pts);
}

function snapMid(m, a, b, d1, d2) {
  // Si els dos borns miren cap enfora en el mateix sentit, el tram central surt per fora
  const s1 = d1[0]; const s2 = d2[0];
  if (s1 === s2 && s1 !== 0) return s1 > 0 ? Math.max(a, b) + GRID * 2 : Math.min(a, b) - GRID * 2;
  return snap(m);
}

function dedupe(pts) {
  const out = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (q && q[0] === p[0] && q[1] === p[1]) continue;
    out.push(p);
  }
  // elimina punts colineals
  for (let i = out.length - 2; i > 0; i--) {
    const [a, b, c] = [out[i - 1], out[i], out[i + 1]];
    if ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])) out.splice(i, 1);
  }
  return out;
}

export function polyPath(pts) { return pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' '); }

/** Cable realista: corba de Bézier amb una mica de caiguda. */
export function curvePath(circuit, w) {
  const A = endPoint(circuit, w.a, 'real'); const B = endPoint(circuit, w.b, 'real');
  const [x1, y1] = A.p; const [x2, y2] = B.p;
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const k = Math.max(24, Math.min(110, dist * 0.42));
  let d1 = A.d; let d2 = B.d;
  if (!d1[0] && !d1[1]) d1 = [0, 1];
  if (!d2[0] && !d2[1]) d2 = [0, 1];
  const sag = Math.min(40, dist * 0.12);
  const c1 = [x1 + d1[0] * k, y1 + d1[1] * k + sag];
  const c2 = [x2 + d2[0] * k, y2 + d2[1] * k + sag];
  return `M${x1} ${y1} C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${x2} ${y2}`;
}

/** Punt mig aproximat d'un cable ortogonal (per a etiquetes i fletxes). */
export function midOfPoly(pts) {
  let total = 0;
  const seg = [];
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); total += l; }
  let half = total / 2;
  for (let i = 1; i < pts.length; i++) {
    if (half <= seg[i - 1]) {
      const t = seg[i - 1] ? half / seg[i - 1] : 0;
      const [a, b] = [pts[i - 1], pts[i]];
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: Math.sign(b[0] - a[0]), dy: Math.sign(b[1] - a[1]), len: total };
    }
    half -= seg[i - 1];
  }
  return { x: pts[0][0], y: pts[0][1], dx: 1, dy: 0, len: 0 };
}

/**
 * Nodes elèctrics: grups de borns units per cables (i pels punts d'unió).
 * Retorna { nodeOf: Map('id:t' → índex), nodes: [{ terms: [...], wires: [...] }] }
 */
export function electricalNodes(circuit) {
  const parent = new Map();
  const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
  const add = (k) => { if (!parent.has(k)) parent.set(k, k); };
  const uni = (a, b) => { add(a); add(b); const ra = find(a); const rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  for (const c of circuit.components) for (const t of Object.keys(PARTS[c.type]?.terminals || {})) add(`${c.id}:${t}`);
  for (const w of circuit.wires) uni(`${w.a.c}:${w.a.t}`, `${w.b.c}:${w.b.t}`);
  const groups = new Map();
  for (const k of parent.keys()) {
    const r = find(k);
    if (!groups.has(r)) groups.set(r, { terms: [], wires: [] });
    groups.get(r).terms.push(k);
  }
  const nodes = [...groups.values()];
  const nodeOf = new Map();
  nodes.forEach((n, i) => n.terms.forEach((k) => nodeOf.set(k, i)));
  for (const w of circuit.wires) nodes[nodeOf.get(`${w.a.c}:${w.a.t}`)]?.wires.push(w.id);
  return { nodes, nodeOf };
}

/** Nombre de connexions de cada born (per dibuixar els punts d'unió a l'esquema). */
export function terminalDegree(circuit) {
  const deg = new Map();
  for (const w of circuit.wires) for (const e of [w.a, w.b]) { const k = `${e.c}:${e.t}`; deg.set(k, (deg.get(k) || 0) + 1); }
  return deg;
}
