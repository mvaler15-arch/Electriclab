/**
 * Disposició esquemàtica ordenada per a circuits d'una sola malla (sèrie).
 * Si el circuit té branques, retorna null (cal ordenar-lo a mà).
 */
import { MODELS } from '../engine/models.js';

export function seriesLoopOrder(circuit) {
  const comps = circuit.components.filter((c) => c.type !== 'junction');
  if (comps.some((c) => MODELS[c.type].terminals.length !== 2)) return null;
  const deg = new Map();
  const adj = new Map();
  for (const w of circuit.wires) {
    const a = `${w.a.c}:${w.a.t}`; const b = `${w.b.c}:${w.b.t}`;
    deg.set(a, (deg.get(a) || 0) + 1); deg.set(b, (deg.get(b) || 0) + 1);
    adj.set(a, b); adj.set(b, a);
  }
  if ([...deg.values()].some((d) => d !== 1)) return null;
  const src = comps.find((c) => ['battery', 'supply', 'solar', 'lemon'].includes(c.type)) || comps[0];
  const order = [];
  let cur = src; let enter = null;
  for (let guard = 0; guard < comps.length + 1; guard++) {
    const T = MODELS[cur.type].terminals;
    const out = enter ? T.find((t) => t !== enter) : (cur === src && T.includes('pos') ? 'pos' : T[1]);
    order.push({ c: cur, in: enter || T.find((t) => t !== out), out });
    const nxt = adj.get(`${cur.id}:${out}`);
    if (!nxt) return null;
    const [cid, t] = nxt.split(':');
    if (cid === src.id) break;
    cur = circuit.components.find((c) => c.id === cid); enter = t;
    if (!cur) return null;
  }
  return order.length === comps.length ? order : null;
}

/** Calcula posicions ordenades (rectangle) per a una malla en sèrie. */
export function tidySeries(circuit) {
  const order = seriesLoopOrder(circuit);
  if (!order) return null;
  const n = order.length;
  // La font a l'esquerra (vertical, + a dalt); la resta repartida per dalt, dreta i baix
  const others = order.slice(1);
  const top = Math.ceil(others.length / 2); const right = others.length > 2 ? 1 : 0;
  const nTop = Math.max(1, others.length - right - Math.floor((others.length - right) / 2));
  const nBottom = others.length - right - nTop;
  const W = Math.max(3, nTop + 1) * 140; const H = 240;
  const pos = new Map();
  const first = order[0];
  pos.set(first.c.id, { x: -W / 2, y: 0, rot: first.out === MODELS[first.c.type].terminals[1] ? 270 : 90 });
  others.forEach((o, i) => {
    const T = MODELS[o.c.type].terminals;
    const forward = o.in === T[0];
    if (i < nTop) pos.set(o.c.id, { x: -W / 2 + ((i + 1) * W) / (nTop + 1), y: -H / 2, rot: forward ? 0 : 180 });
    else if (i < nTop + right) pos.set(o.c.id, { x: W / 2, y: 0, rot: forward ? 90 : 270 });
    else { const k = i - nTop - right; pos.set(o.c.id, { x: W / 2 - ((k + 1) * W) / (nBottom + 1), y: H / 2, rot: forward ? 180 : 0 }); }
  });
  return pos;
}
