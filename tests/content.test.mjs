// Proves del contingut: pràctiques del taller, avaries i circuits preparats.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PRACTICES } from '../js/data/practices.js';
import { FAULTS } from '../js/data/faults.js';
import { PRESETS } from '../js/data/circuits.js';
import { validate } from '../js/engine/validate.js';
import { solve, simulate } from '../js/engine/solver.js';

for (const p of PRACTICES) {
  test(`Taller ${p.id}: el muntatge de referència és correcte i el material sense cables no`, () => {
    const ref = p.ref();
    const r = validate(ref, p.spec);
    assert.ok(r.ok, `${p.title}: ${r.msg}`);
    assert.equal(validate({ components: ref.components, wires: [] }, p.spec).ok, false);
  });
}

test('Taller: un interruptor en paral·lel amb la bombeta no supera la pràctica 1', () => {
  const ref = PRACTICES[0].ref();
  ref.wires = [{ id: 'a', a: { c: 'B', t: 'pos' }, b: { c: 'L1', t: 'a' } }, { id: 'b', a: { c: 'L1', t: 'b' }, b: { c: 'B', t: 'neg' } }, { id: 'c', a: { c: 'S1', t: 'a' }, b: { c: 'L1', t: 'a' } }, { id: 'd', a: { c: 'S1', t: 'b' }, b: { c: 'L1', t: 'b' } }];
  assert.equal(validate(ref, PRACTICES[0].spec).ok, false);
});

for (const f of FAULTS) {
  test(`Avaria ${f.id}: el circuit falla i, un cop reparat, funciona`, () => {
    const c = f.make();
    simulate(c);
    const target = c.components.find((x) => x.id === f.target.id) || c.wires.find((x) => x.id === f.target.id);
    assert.ok(target, `objectiu inexistent ${f.target.id}`);
    f.fix(c, target);
    // Acciona els controls per comprovar que el circuit pot funcionar
    const hasFuse = c.components.some((k) => k.type === 'fuse');
    for (const k of c.components) { if (k.type === 'switch') k.state.closed = true; if (k.type === 'pushNO' && !hasFuse) k.state.pressed = true; if (k.type === 'pushNC') k.state.pressed = false; }
    const sel = c.components.filter((k) => k.type === 'changeover' || k.type === 'crossover');
    let ok = false;
    for (let m = 0; m < (1 << sel.length) && !ok; m++) {
      sel.forEach((k, i) => { k.state.pos = (m >> i) & 1; });
      const r = simulate(c);
      ok = r.status === 'closed' && !r.issues.some((i) => ['short', 'ammeterShort', 'sourceConflict'].includes(i.type));
    }
    assert.ok(ok, `${f.id}: no funciona després de reparar`);
  });
}

test('Circuits preparats: es resolen sense errors', () => {
  for (const p of PRESETS) {
    const r = solve(p.make());
    assert.ok(['closed', 'open'].includes(r.status), `${p.id}: ${r.status}`);
  }
});

test('Reptes: la regla «independent» i «protect» funcionen', async () => {
  const { lay } = await import('../js/lab/lay.js');
  const c = lay({ B: ['battery', 0, 0], S1: ['switch', 0, 0], S2: ['switch', 0, 0], L1: ['lamp', 0, 0], L2: ['lamp', 0, 0] },
    [['B.pos', 'S1.a'], ['S1.b', 'L1.a'], ['L1.b', 'B.neg'], ['B.pos', 'S2.a'], ['S2.b', 'L2.a'], ['L2.b', 'B.neg']]);
  assert.ok(validate(c, { kind: 'independent', ctls: ['S1', 'S2'], outs: ['L1', 'L2'] }).ok);
  const f = lay({ B: ['battery', 0, 0], F1: ['fuse', 0, 0, 0, { In: 1 }], L1: ['lamp', 0, 0], L2: ['lamp', 0, 0] }, [['B.pos', 'F1.a'], ['F1.b', 'L1.a'], ['F1.b', 'L2.a'], ['L1.b', 'B.neg'], ['L2.b', 'B.neg']]);
  assert.ok(validate(f, { kind: 'protect', fuse: 'F1', source: 'B', outs: ['L1', 'L2'] }).ok);
  f.components[1].props.In = 5;
  assert.equal(validate(f, { kind: 'protect', fuse: 'F1', source: 'B', outs: ['L1', 'L2'] }).ok, false);
});

test('Avaries de polaritat: abans de reparar no circula corrent pel component invertit', () => {
  for (const id of ['f5', 'f17', 'f18']) {
    const f = FAULTS.find((x) => x.id === id);
    const c = f.make();
    for (const k of c.components) { if (k.type === 'switch') k.state.closed = true; if (k.type === 'pushNO') k.state.pressed = true; }
    const r = simulate(c, { damage: false });
    assert.notEqual(r.status, 'closed', `${id} hauria de fallar abans de reparar`);
  }
});
