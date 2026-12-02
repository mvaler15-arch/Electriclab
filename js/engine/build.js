/**
 * Utilitats per construir circuits de forma compacta (proves, circuits preparats, pràctiques).
 *
 *   circuitFrom({
 *     B:  ['battery', { V: 12 }],
 *     R1: ['resistor', { R: 10 }],
 *   }, [['B.pos', 'R1.a'], ['R1.b', 'B.neg']])
 */
import { makeComponent } from './models.js';

export function ref(s) {
  const i = s.lastIndexOf('.');
  return { c: s.slice(0, i), t: s.slice(i + 1) };
}

export function circuitFrom(comps, wires = []) {
  const components = Object.entries(comps).map(([id, [type, props = {}, state = {}]]) => makeComponent(type, id, props, state));
  return {
    components,
    wires: wires.map(([a, b], i) => ({ id: `w${i + 1}`, a: ref(a), b: ref(b) })),
  };
}

export function getComp(circuit, id) { return circuit.components.find((c) => c.id === id); }

/** Clona un circuit (estat inclòs). */
export function cloneCircuit(c) { return JSON.parse(JSON.stringify(c)); }
