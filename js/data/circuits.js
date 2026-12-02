/**
 * Circuits preparats. Tots es poden obrir i modificar al laboratori lliure (mateix motor).
 * Coordenades en px (quadrícula de 20). Pila vertical amb el + a dalt: rot 270.
 */
import { lay } from '../lab/lay.js';

const P = (V = 4.5) => ['battery', -220, 0, 270, { V }];

export const PRESETS = [
  {
    id: 'basic', group: 'Primers passos', title: 'Pila i bombeta', desc: 'El circuit més senzill: un camí tancat.',
    make: () => lay({ B: P(), L: ['lamp', 220, 0, 90] }, [['B.pos', 'L.a'], ['L.b', 'B.neg']]),
  },
  {
    id: 'switch', group: 'Primers passos', title: 'Bombeta amb interruptor', desc: 'Obre i tanca el circuit.',
    make: () => lay({ B: P(), S: ['switch', 0, -120], L: ['lamp', 220, 0, 90] }, [['B.pos', 'S.a'], ['S.b', 'L.a'], ['L.b', 'B.neg']]),
  },
  {
    id: 'bell', group: 'Primers passos', title: 'Timbre (polsador NO)', desc: 'El brunzidor sona només mentre prems.',
    make: () => lay({ B: P(), P1: ['pushNO', 0, -120], Z: ['buzzer', 220, 0, 270] }, [['B.pos', 'P1.a'], ['P1.b', 'Z.pos'], ['Z.neg', 'B.neg']]),
  },
  {
    id: 'fridge', group: 'Primers passos', title: 'Llum de la nevera (polsador NT)', desc: 'La llum s\'apaga mentre la porta prem el polsador.',
    make: () => lay({ B: P(), P1: ['pushNC', 0, -120], L: ['lamp', 220, 0, 90] }, [['B.pos', 'P1.a'], ['P1.b', 'L.a'], ['L.b', 'B.neg']]),
  },
  {
    id: 'led', group: 'Primers passos', title: 'LED amb resistència', desc: 'La resistència limita la intensitat del LED.',
    make: () => lay({ B: P(), R: ['resistor', 0, -120, 0, { R: 150 }], D: ['led', 220, 0, 90] }, [['B.pos', 'R.a'], ['R.b', 'D.a'], ['D.k', 'B.neg']]),
  },
  {
    id: 'motor', group: 'Primers passos', title: 'Motor amb interruptor', desc: 'Transformació en energia mecànica.',
    make: () => lay({ B: P(), S: ['switch', 0, -120], M: ['motor', 220, 0, 90] }, [['B.pos', 'S.a'], ['S.b', 'M.a'], ['M.b', 'B.neg']]),
  },
  {
    id: 'alternate', group: 'Control', title: 'Dues bombetes alternatives', desc: 'Un commutador tria quina bombeta s\'encén.',
    make: () => lay({ B: P(), C: ['changeover', -60, -120], L1: ['lamp', 120, -20, 90], L2: ['lamp', 240, -20, 90] },
      [['B.pos', 'C.1'], ['C.2', 'L1.a'], ['C.3', 'L2.a', { mid: 180 }], ['L1.b', 'B.neg'], ['L2.b', 'B.neg']]),
  },
  {
    id: 'twopoint', group: 'Control', title: 'Llum des de dos punts', desc: 'Dos commutadors: el passadís.',
    make: () => lay({ B: P(), C1: ['changeover', -100, -120], C2: ['changeover', 100, -120, 180], L: ['lamp', 260, 0, 90] },
      [['B.pos', 'C1.1'], ['C1.2', 'C2.3'], ['C1.3', 'C2.2'], ['C2.1', 'L.a'], ['L.b', 'B.neg']]),
  },
  {
    id: 'threepoint', group: 'Control', title: 'Llum des de tres punts', desc: 'Dos commutadors i un de creuament.',
    make: () => lay({ B: P(), C1: ['changeover', -140, -120], X: ['crossover', 20, -120], C2: ['changeover', 180, -120, 180], L: ['lamp', 320, 0, 90] },
      [['B.pos', 'C1.1'], ['C1.2', 'X.1'], ['C1.3', 'X.2'], ['X.3', 'C2.3'], ['X.4', 'C2.2'], ['C2.1', 'L.a'], ['L.b', 'B.neg']]),
  },
  {
    id: 'motorrev', group: 'Control', title: 'Inversor de gir d\'un motor', desc: 'El commutador de creuament inverteix la polaritat.',
    make: () => lay({ B: P(), X: ['crossover', 0, -20], M: ['motor', 200, -20, 90] },
      [['B.pos', 'X.1'], ['B.neg', 'X.2'], ['X.3', 'M.a'], ['X.4', 'M.b']]),
  },
  {
    id: 'series2', group: 'Connexions', title: 'Dues bombetes en sèrie', desc: 'Un sol camí per al corrent.',
    make: () => lay({ B: P(), L1: ['lamp', -40, -120], L2: ['lamp', 120, -120], S: ['switch', 40, 120, 180, {}, { closed: true }] },
      [['B.pos', 'L1.a'], ['L1.b', 'L2.a'], ['L2.b', 'S.a'], ['S.b', 'B.neg']]),
  },
  {
    id: 'parallel2', group: 'Connexions', title: 'Dues bombetes en paral·lel', desc: 'Cada bombeta té el seu camí.',
    make: () => lay({ B: P(), L1: ['lamp', 60, 0, 90], L2: ['lamp', 220, 0, 90] },
      [['B.pos', 'L1.a'], ['B.pos', 'L2.a'], ['L1.b', 'B.neg'], ['L2.b', 'B.neg']]),
  },
  {
    id: 'mixed', group: 'Connexions', title: 'Circuit mixt', desc: 'R1 en sèrie amb R2 ∥ R3 (12 V).',
    make: () => lay({ B: ['battery', -220, 0, 270, { V: 12 }], R1: ['resistor', -40, -120, 0, { R: 6, Pmax: 10 }], N1: ['junction', 100, -120], R2: ['resistor', 100, 0, 90, { R: 12, Pmax: 10 }], R3: ['resistor', 240, 0, 90, { R: 12, Pmax: 10 }], N2: ['junction', 100, 120] },
      [['B.pos', 'R1.a'], ['R1.b', 'N1.n'], ['N1.n', 'R2.a'], ['N1.n', 'R3.a'], ['R2.b', 'N2.n'], ['R3.b', 'N2.n'], ['N2.n', 'B.neg']]),
  },
  {
    id: 'series3', group: 'Connexions', title: 'Tres bombetes en sèrie', desc: 'Com les bombetes de l\'exercici 26.',
    make: () => lay({ B: P(9), L1: ['lamp', -80, -120, 0, { R: 75, Vn: 4.5 }], L2: ['lamp', 80, -120, 0, { R: 50, Vn: 4.5 }], L3: ['lamp', 220, 0, 90, { R: 100, Vn: 4.5 }] },
      [['B.pos', 'L1.a'], ['L1.b', 'L2.a'], ['L2.b', 'L3.a'], ['L3.b', 'B.neg']]),
  },
  {
    id: 'meters', group: 'Mesures', title: 'Amperímetre i voltímetre', desc: 'Mesura la intensitat i la tensió d\'una bombeta.',
    make: () => lay({ B: P(), A: ['ammeter', 0, -120], L: ['lamp', 220, 0, 90], V: ['voltmeter', 380, 0, 90] },
      [['B.pos', 'A.pos'], ['A.com', 'L.a'], ['L.b', 'B.neg'], ['V.pos', 'L.a'], ['V.com', 'L.b']]),
  },
  {
    id: 'fuse', group: 'Protecció', title: 'Fusible i curtcircuit', desc: 'Prem el polsador per provocar un curtcircuit (simulat).',
    make: () => lay({ B: P(), F: ['fuse', -60, -120, 0, { In: 1 }], L: ['lamp', 220, 0, 90], P1: ['pushNO', 80, 0, 90] },
      [['B.pos', 'F.a'], ['F.b', 'L.a'], ['F.b', 'P1.a', { mid: -120 }], ['P1.b', 'B.neg'], ['L.b', 'B.neg']]),
  },
  {
    id: 'cells', group: 'Generadors', title: 'Piles en sèrie', desc: 'Dues piles d\'1,5 V en sèrie: 3 V.',
    make: () => lay({ B1: ['battery', -220, 60, 270, { V: 1.5 }], B2: ['battery', -220, -60, 270, { V: 1.5 }], L: ['lamp', 160, 0, 90, { R: 10, Vn: 3 }] },
      [['B1.pos', 'B2.neg'], ['B2.pos', 'L.a'], ['L.b', 'B1.neg']]),
  },
  {
    id: 'lemons', group: 'Generadors', title: 'Pila de llimones', desc: 'Tres cel·les de llimona en sèrie i un LED.',
    make: () => lay({ C1: ['lemon', -240, 100], C2: ['lemon', -80, 100], C3: ['lemon', 80, 100], D: ['led', 240, 0, 90], V: ['voltmeter', -80, -120] },
      [['C1.pos', 'C2.neg'], ['C2.pos', 'C3.neg'], ['C3.pos', 'D.a', { mid: 20 }], ['D.k', 'C1.neg', { mid: 200 }], ['V.pos', 'C3.pos', { mid: -40 }], ['V.com', 'C1.neg', { mid: -40 }]]),
  },
];

export const presetById = (id) => PRESETS.find((p) => p.id === id);
