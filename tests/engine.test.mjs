// Proves físiques obligatòries del motor d'ElectroLab.  Ús: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { solve, simulate, equivalentResistance } from '../js/engine/solver.js';
import { circuitFrom, getComp } from '../js/engine/build.js';
import { energyKWh, cost, solveTree, parallel } from '../js/engine/networks.js';

const near = (a, b, tol = 1e-4, msg = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg} ${a} ≠ ${b}`);
const finite = (res) => {
  for (const r of Object.values(res.comp)) for (const k of ['V', 'I', 'P']) assert.ok(Number.isFinite(r[k]), `valor no finit: ${k}`);
  for (const w of Object.values(res.wires)) assert.ok(Number.isFinite(w.I));
};

test('Prova 1 · Llei d\'Ohm: 4,5 V i 9 Ω → 0,5 A', () => {
  const c = circuitFrom({ B: ['battery', { V: 4.5 }], R: ['resistor', { R: 9 }] }, [['B.pos', 'R.a'], ['R.b', 'B.neg']]);
  const r = solve(c);
  near(r.comp.R.I, 0.5);
  near(r.comp.R.V, 4.5);
  assert.equal(r.status, 'closed');
});

test('Prova 2 · Potència: 4,5 V i 0,2 A → 0,9 W', () => {
  const c = circuitFrom({ B: ['battery', { V: 4.5 }], R: ['resistor', { R: 4.5 / 0.2 }] }, [['B.pos', 'R.a'], ['R.b', 'B.neg']]);
  const r = solve(c);
  near(r.comp.R.I, 0.2);
  near(r.comp.R.P, 0.9);
});

test('Prova 3 · Sèrie 12 V, 10 Ω + 20 Ω', () => {
  const c = circuitFrom({ B: ['battery', { V: 12 }], R1: ['resistor', { R: 10 }], R2: ['resistor', { R: 20 }] },
    [['B.pos', 'R1.a'], ['R1.b', 'R2.a'], ['R2.b', 'B.neg']]);
  const r = solve(c);
  near(r.comp.B.I, 0.4);
  near(r.comp.R1.V, 4);
  near(r.comp.R2.V, 8);
  near(r.comp.R1.I, r.comp.R2.I);
  near(r.comp.B.P, 4.8);
  near(equivalentResistance(c, { c: 'B', t: 'pos' }, { c: 'B', t: 'neg' }), 30);
});

test('Prova 4 · Paral·lel 12 V, 10 Ω ∥ 20 Ω', () => {
  const c = circuitFrom({ B: ['battery', { V: 12 }], R1: ['resistor', { R: 10 }], R2: ['resistor', { R: 20 }] },
    [['B.pos', 'R1.a'], ['B.pos', 'R2.a'], ['R1.b', 'B.neg'], ['R2.b', 'B.neg']]);
  const r = solve(c);
  near(r.comp.R1.I, 1.2);
  near(r.comp.R2.I, 0.6);
  near(r.comp.B.I, 1.8);
  near(r.comp.B.P, 21.6);
  near(12 / r.comp.B.I, 20 / 3, 1e-4);
  near(parallel(10, 20), 6.6667, 1e-4);
});

test('Prova 5 · Mixt: 6 Ω en sèrie amb 12 Ω ∥ 12 Ω a 12 V', () => {
  const c = circuitFrom({ B: ['battery', { V: 12 }], R1: ['resistor', { R: 6 }], R2: ['resistor', { R: 12 }], R3: ['resistor', { R: 12 }] },
    [['B.pos', 'R1.a'], ['R1.b', 'R2.a'], ['R1.b', 'R3.a'], ['R2.b', 'B.neg'], ['R3.b', 'B.neg']]);
  const r = solve(c);
  near(r.comp.B.I, 1);
  near(r.comp.R1.V, 6);
  near(r.comp.R2.V, 6);
  near(r.comp.R2.I, 0.5);
  near(r.comp.R3.I, 0.5);
  const t = solveTree({ s: [{ r: 'R1', R: 6 }, { p: [{ r: 'R2', R: 12 }, { r: 'R3', R: 12 }] }] }, 12);
  near(t.Rt, 12); near(t.It, 1); near(t.parts.R2.I, 0.5); near(t.parts.R1.V, 6);
});

test('Prova 6 · Circuit obert amb interruptor', () => {
  const c = circuitFrom({ B: ['battery', { V: 4.5 }], S: ['switch'], L: ['lamp'] }, [['B.pos', 'S.a'], ['S.b', 'L.a'], ['L.b', 'B.neg']]);
  let r = solve(c);
  near(r.comp.L.I, 0);
  assert.equal(r.comp.L.on, false);
  assert.equal(r.status, 'open');
  near(r.comp.S.V, 4.5, 1e-4, 'tensió entre contactes oberts');
  getComp(c, 'S').state.closed = true;
  r = solve(c);
  assert.equal(r.comp.L.on, true);
  near(r.comp.L.I, 0.3);
});

test('Prova 7 · Polsador NO', () => {
  const c = circuitFrom({ B: ['battery'], P: ['pushNO'], L: ['lamp'] }, [['B.pos', 'P.a'], ['P.b', 'L.a'], ['L.b', 'B.neg']]);
  assert.equal(solve(c).comp.L.on, false);
  getComp(c, 'P').state.pressed = true;
  assert.equal(solve(c).comp.L.on, true);
  getComp(c, 'P').state.pressed = false;
  assert.equal(solve(c).comp.L.on, false);
});

test('Prova 8 · Polsador NT', () => {
  const c = circuitFrom({ B: ['battery'], P: ['pushNC'], L: ['lamp'] }, [['B.pos', 'P.a'], ['P.b', 'L.a'], ['L.b', 'B.neg']]);
  assert.equal(solve(c).comp.L.on, true);
  getComp(c, 'P').state.pressed = true;
  assert.equal(solve(c).comp.L.on, false);
  getComp(c, 'P').state.pressed = false;
  assert.equal(solve(c).comp.L.on, true);
});

test('Prova 9 · Dos commutadors (llum des de dos punts): 4 combinacions', () => {
  const c = circuitFrom({ B: ['battery'], C1: ['changeover'], C2: ['changeover'], L: ['lamp'] },
    [['B.pos', 'C1.1'], ['C1.2', 'C2.2'], ['C1.3', 'C2.3'], ['C2.1', 'L.a'], ['L.b', 'B.neg']]);
  const st = (a, b) => { getComp(c, 'C1').state.pos = a; getComp(c, 'C2').state.pos = b; return solve(c).comp.L.on; };
  for (const a of [0, 1]) for (const b of [0, 1]) {
    const on = st(a, b);
    assert.equal(on, a === b, `posicions ${a},${b}`);
    assert.notEqual(st(1 - a, b), on, 'accionar C1 inverteix');
    assert.notEqual(st(a, 1 - b), on, 'accionar C2 inverteix');
  }
});

test('Prova 10 · Tres punts (dos commutadors i un de creuament): 8 combinacions', () => {
  const c = circuitFrom({ B: ['battery'], C1: ['changeover'], X: ['crossover'], C2: ['changeover'], L: ['lamp'] },
    [['B.pos', 'C1.1'], ['C1.2', 'X.1'], ['C1.3', 'X.2'], ['X.3', 'C2.2'], ['X.4', 'C2.3'], ['C2.1', 'L.a'], ['L.b', 'B.neg']]);
  const st = (a, x, b) => {
    getComp(c, 'C1').state.pos = a; getComp(c, 'X').state.pos = x; getComp(c, 'C2').state.pos = b;
    return solve(c).comp.L.on;
  };
  for (const a of [0, 1]) for (const x of [0, 1]) for (const b of [0, 1]) {
    const on = st(a, x, b);
    assert.equal(on, ((a + x + b) % 2) === 0, `combinació ${a}${x}${b}`);
    assert.notEqual(st(1 - a, x, b), on);
    assert.notEqual(st(a, 1 - x, b), on);
    assert.notEqual(st(a, x, 1 - b), on);
  }
});

test('Prova 11 · Motor reversible amb commutador de creuament', () => {
  const c = circuitFrom({ B: ['battery'], X: ['crossover'], M: ['motor'] },
    [['B.pos', 'X.1'], ['B.neg', 'X.2'], ['X.3', 'M.a'], ['X.4', 'M.b']]);
  const d1 = solve(c).comp.M;
  getComp(c, 'X').state.pos = 1;
  const d2 = solve(c).comp.M;
  assert.equal(d1.on && d2.on, true);
  assert.equal(d1.dir, 1);
  assert.equal(d2.dir, -1);
});

test('Prova 12 · Consum: 1000 W durant 2 h a 0,20 €/kWh', () => {
  const E = energyKWh(1000, 2);
  near(E, 2);
  near(cost(E, 0.2), 0.4);
});

test('Prova 13 · Conservació de la potència (circuit resistiu)', () => {
  const c = circuitFrom({
    B: ['battery', { V: 9 }], R1: ['resistor', { R: 33 }], R2: ['resistor', { R: 47 }], R3: ['resistor', { R: 100 }], R4: ['resistor', { R: 22 }],
  }, [['B.pos', 'R1.a'], ['R1.b', 'R2.a'], ['R1.b', 'R3.a'], ['R2.b', 'R4.a'], ['R3.b', 'R4.a'], ['R4.b', 'B.neg']]);
  const r = solve(c);
  near(r.totalPowerSupplied, r.totalPowerAbsorbed, 1e-6);
  // Llei dels nusos al nus R1.b
  near(r.comp.R1.I, r.comp.R2.I + r.comp.R3.I, 1e-6);
});

/* ---------- Funcionament incorrecte ---------- */

test('Curtcircuit: un cable entre els borns de la pila', () => {
  const c = circuitFrom({ B: ['battery'], L: ['lamp'] }, [['B.pos', 'L.a'], ['L.b', 'B.neg'], ['B.pos', 'B.neg']]);
  const r = solve(c);
  assert.equal(r.status, 'short');
  assert.ok(r.issues.some((i) => i.type === 'short'));
  finite(r);
  assert.equal(r.comp.L.on, false, 'la bombeta queda curtcircuitada');
  assert.ok(Math.abs(r.comp.B.I) > 3, 'intensitat molt elevada però finita');
});

test('Fonts de tensions diferents en paral·lel: conflicte detectat', () => {
  const c = circuitFrom({ B1: ['battery', { V: 4.5 }], B2: ['battery', { V: 9 }], L: ['lamp'] },
    [['B1.pos', 'B2.pos'], ['B1.neg', 'B2.neg'], ['B1.pos', 'L.a'], ['L.b', 'B1.neg']]);
  const r = solve(c);
  assert.equal(r.status, 'conflict');
  finite(r);
});

test('Fonts idèntiques en paral·lel: correcte i amb intensitat repartida', () => {
  const c = circuitFrom({ B1: ['battery', { V: 4.5 }], B2: ['battery', { V: 4.5 }], R: ['resistor', { R: 9 }] },
    [['B1.pos', 'B2.pos'], ['B1.neg', 'B2.neg'], ['B1.pos', 'R.a'], ['R.b', 'B1.neg']]);
  const r = solve(c);
  assert.equal(r.status, 'closed');
  near(r.comp.R.I, 0.5);
  near(r.comp.B1.I + r.comp.B2.I, 0.5);
});

test('Piles en sèrie: se sumen; una invertida: es resten', () => {
  const mk = (inv) => circuitFrom({ B1: ['battery', { V: 1.5 }], B2: ['battery', { V: 1.5 }], R: ['resistor', { R: 10 }] },
    inv ? [['B1.pos', 'B2.pos'], ['B2.neg', 'R.a'], ['R.b', 'B1.neg']] : [['B1.pos', 'B2.neg'], ['B2.pos', 'R.a'], ['R.b', 'B1.neg']]);
  near(solve(mk(false)).comp.R.V, 3);
  near(Math.abs(solve(mk(true)).comp.R.V), 0, 1e-6);
});

test('Amperímetre en paral·lel amb la pila: es detecta l\'error', () => {
  const c = circuitFrom({ B: ['battery'], A: ['ammeter'] }, [['B.pos', 'A.pos'], ['A.com', 'B.neg']]);
  const r = solve(c);
  assert.ok(r.issues.some((i) => i.type === 'ammeterShort'));
  finite(r);
});

test('Voltímetre en sèrie: la bombeta no s\'encén i marca la tensió de la pila', () => {
  const c = circuitFrom({ B: ['battery'], V: ['voltmeter'], L: ['lamp'] }, [['B.pos', 'V.pos'], ['V.com', 'L.a'], ['L.b', 'B.neg']]);
  const r = solve(c);
  assert.equal(r.comp.L.on, false);
  near(r.meters.V.value, 4.5);
});

test('Amperímetre en sèrie i voltímetre en paral·lel mesuren bé', () => {
  const c = circuitFrom({ B: ['battery', { V: 4.5 }], A: ['ammeter'], R: ['resistor', { R: 9 }], V: ['voltmeter'] },
    [['B.pos', 'A.pos'], ['A.com', 'R.a'], ['R.b', 'B.neg'], ['V.pos', 'R.a'], ['V.com', 'R.b']]);
  const r = solve(c);
  near(r.meters.A.value, 0.5);
  near(r.meters.V.value, 4.5, 1e-4);
});

test('Ohmímetre: component aïllat sí, circuit alimentat no', () => {
  const iso = circuitFrom({ O: ['ohmmeter'], L: ['lamp', { R: 15 }] }, [['O.pos', 'L.a'], ['O.com', 'L.b']]);
  near(solve(iso).meters.O.value, 15);
  const pw = circuitFrom({ B: ['battery'], O: ['ohmmeter'], L: ['lamp'] }, [['B.pos', 'L.a'], ['L.b', 'B.neg'], ['O.pos', 'L.a'], ['O.com', 'L.b']]);
  assert.equal(solve(pw).meters.O.error, 'powered');
  const open = circuitFrom({ O: ['ohmmeter'], L: ['lamp'] }, [['O.pos', 'L.a']]);
  assert.equal(solve(open).meters.O.value, Infinity);
});

test('LED: polaritat, limitació de corrent i LED cremat sense resistència', () => {
  const ok = circuitFrom({ B: ['battery', { V: 4.5 }], R: ['resistor', { R: 150 }], D: ['led'] }, [['B.pos', 'R.a'], ['R.b', 'D.a'], ['D.k', 'B.neg']]);
  const r1 = solve(ok);
  assert.equal(r1.comp.D.on, true);
  assert.ok(r1.comp.D.I > 0.01 && r1.comp.D.I < 0.03, `I LED ${r1.comp.D.I}`);
  const rev = circuitFrom({ B: ['battery', { V: 4.5 }], R: ['resistor', { R: 150 }], D: ['led'] }, [['B.pos', 'R.a'], ['R.b', 'D.k'], ['D.a', 'B.neg']]);
  const r2 = solve(rev);
  assert.equal(r2.comp.D.on, false);
  near(r2.comp.R.I, 0, 1e-9);
  const bad = circuitFrom({ B: ['battery', { V: 4.5 }], D: ['led'] }, [['B.pos', 'D.a'], ['D.k', 'B.neg']]);
  const r3 = simulate(bad);
  assert.equal(getComp(bad, 'D').state.burnt, true);
  assert.equal(r3.comp.D.on, false);
});

test('Fusible: es fon amb un curtcircuit i obre el circuit', () => {
  const c = circuitFrom({ B: ['battery'], F: ['fuse', { In: 1 }], L: ['lamp'] },
    [['B.pos', 'F.a'], ['F.b', 'L.a'], ['L.b', 'B.neg'], ['F.b', 'B.neg']]);
  const r = simulate(c);
  assert.equal(getComp(c, 'F').state.blown, true);
  assert.equal(r.status, 'open');
  finite(r);
});

test('PIA: sobrecàrrega (tèrmic, amb retard) i curtcircuit (magnètic, instantani)', () => {
  const c = circuitFrom({ B: ['supply', { V: 6 }], Q: ['breaker', { In: 1 }], R: ['resistor', { R: 4 }] },
    [['B.pos', 'Q.a'], ['Q.b', 'R.a'], ['R.b', 'B.neg']]); // 1,5 A
  simulate(c, { dt: 0.1 });
  assert.equal(getComp(c, 'Q').state.on, true, 'no dispara immediatament');
  for (let i = 0; i < 100; i++) simulate(c, { dt: 0.1 });
  assert.equal(getComp(c, 'Q').state.on, false);
  assert.equal(getComp(c, 'Q').state.trip, 'thermal');
  const s = circuitFrom({ B: ['supply', { V: 6 }], Q: ['breaker', { In: 1 }] }, [['B.pos', 'Q.a'], ['Q.b', 'B.neg']]);
  simulate(s);
  assert.equal(getComp(s, 'Q').state.trip, 'magnetic');
});

test('Connexions incompletes i nodes flotants: sense errors ni valors no finits', () => {
  const c = circuitFrom({ B: ['battery'], L: ['lamp'], L2: ['lamp'], M: ['motor'] }, [['B.pos', 'L.a'], ['L2.a', 'M.b']]);
  const r = solve(c);
  assert.equal(r.status, 'open');
  finite(r);
  assert.equal(r.comp.L2.powered, false);
});

test('Circuit buit i sense fonts', () => {
  assert.equal(solve({ components: [], wires: [] }).status, 'empty');
  const c = circuitFrom({ L: ['lamp'] }, []);
  assert.equal(solve(c).status, 'empty');
});

test('Brunzidor: només sona amb la polaritat correcta', () => {
  const ok = circuitFrom({ B: ['battery'], Z: ['buzzer'] }, [['B.pos', 'Z.pos'], ['Z.neg', 'B.neg']]);
  assert.equal(solve(ok).comp.Z.on, true);
  const inv = circuitFrom({ B: ['battery'], Z: ['buzzer'] }, [['B.pos', 'Z.neg'], ['Z.pos', 'B.neg']]);
  assert.equal(solve(inv).comp.Z.on, false);
});

test('Pila esgotada: la bombeta pràcticament no s\'encén', () => {
  const c = circuitFrom({ B: ['battery', { fault: 'depleted' }], L: ['lamp'] }, [['B.pos', 'L.a'], ['L.b', 'B.neg']]);
  const r = solve(c);
  assert.ok(r.comp.L.brightness < 0.03);
});

test('Bombeta desenroscada: obre el circuit', () => {
  const c = circuitFrom({ B: ['battery'], L1: ['lamp'], L2: ['lamp'] }, [['B.pos', 'L1.a'], ['L1.b', 'L2.a'], ['L2.b', 'B.neg']]);
  assert.equal(solve(c).comp.L2.on, true);
  getComp(c, 'L1').state.unscrewed = true;
  const r = solve(c);
  assert.equal(r.comp.L1.on, false);
  assert.equal(r.comp.L2.on, false);
  assert.equal(r.status, 'open');
});
