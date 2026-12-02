import { makeComponent } from '../engine/models.js';

/**
 * Construeix un circuit amb posicions.
 * lay({ B: ['battery', x, y, rot, props, state] }, [['B.pos', 'L.a', extra?]])
 */
export function lay(comps, wires) {
  const components = Object.entries(comps).map(([id, [type, x, y, rot = 0, props = {}, state = {}, extra = {}]]) => ({ ...makeComponent(type, id, props, state), x, y, rot, ...extra }));
  return {
    components,
    wires: wires.map(([a, b, ex = {}], i) => {
      const [ac, at] = splitRef(a); const [bc, bt] = splitRef(b);
      return { id: `w${i + 1}`, a: { c: ac, t: at }, b: { c: bc, t: bt }, ...ex };
    }),
  };
}
export function splitRef(s) { const i = s.lastIndexOf('.'); return [s.slice(0, i), s.slice(i + 1)]; }

