/**
 * Pràctiques del taller (basades en els muntatges dels apunts).
 * ref: muntatge de referència (amb cables); el material és el mateix sense cables.
 * spec: regla de validació funcional (js/engine/validate.js).
 */
import { lay } from '../lab/lay.js';

const B = (V = 4.5) => ['battery', -220, 0, 270, { V }];

export const PRACTICES = [
  {
    id: 'p1', title: 'Bombeta controlada per un interruptor', level: 1,
    goal: 'La bombeta s\'ha d\'encendre i apagar amb l\'interruptor, i quedar-se en l\'estat triat.',
    ref: () => lay({ B: B(), S1: ['switch', 0, -120], L1: ['lamp', 220, 0, 90] }, [['B.pos', 'S1.a'], ['S1.b', 'L1.a'], ['L1.b', 'B.neg']]),
    spec: { kind: 'follows', ctl: 'S1', when: 1, out: 'L1', need: ['B', 'S1', 'L1'] },
    q: ['Què passaria si connectessis l\'interruptor en paral·lel amb la bombeta?', 'Per què l\'interruptor es connecta en sèrie?'],
  },
  {
    id: 'p2', title: 'Bombeta controlada per un polsador NO', level: 1,
    goal: 'La bombeta només s\'encén mentre prems el polsador.',
    ref: () => lay({ B: B(), P1: ['pushNO', 0, -120], L1: ['lamp', 220, 0, 90] }, [['B.pos', 'P1.a'], ['P1.b', 'L1.a'], ['L1.b', 'B.neg']]),
    spec: { kind: 'follows', ctl: 'P1', when: 1, out: 'L1', need: ['B', 'P1', 'L1'] },
    q: ['Quina diferència de funcionament hi ha amb la pràctica anterior?', 'Posa dos exemples d\'ús d\'un polsador NO.'],
  },
  {
    id: 'p3', title: 'Brunzidor controlat per un polsador NO', level: 1,
    goal: 'Un timbre: el brunzidor sona només mentre prems el polsador. Atenció a la polaritat del brunzidor!',
    ref: () => lay({ B: B(), P1: ['pushNO', 0, -120], Z1: ['buzzer', 220, 0, 270] }, [['B.pos', 'P1.a'], ['P1.b', 'Z1.pos'], ['Z1.neg', 'B.neg']]),
    spec: { kind: 'follows', ctl: 'P1', when: 1, out: 'Z1', need: ['B', 'P1', 'Z1'] },
    q: ['Què passa si connectes el brunzidor amb la polaritat invertida?', 'Quina transformació d\'energia es produeix al brunzidor?'],
  },
  {
    id: 'p4', title: 'Bombeta controlada per un polsador NT', level: 1,
    goal: 'La bombeta està encesa i s\'apaga mentre prems el polsador (com el llum de la nevera).',
    ref: () => lay({ B: B(), P1: ['pushNC', 0, -120], L1: ['lamp', 220, 0, 90] }, [['B.pos', 'P1.a'], ['P1.b', 'L1.a'], ['L1.b', 'B.neg']]),
    spec: { kind: 'follows', ctl: 'P1', when: 0, out: 'L1', need: ['B', 'P1', 'L1'] },
    q: ['On és el polsador d\'una nevera i què el prem?', 'Dibuixa el símbol normalitzat del polsador NT.'],
  },
  {
    id: 'p5', title: 'Dues bombetes alternatives amb un commutador', level: 2,
    goal: 'Amb el commutador, s\'ha d\'encendre una bombeta o l\'altra, mai les dues alhora.',
    ref: () => lay({ B: B(), C1: ['changeover', -60, -120], L1: ['lamp', 120, -20, 90], L2: ['lamp', 240, -20, 90] }, [['B.pos', 'C1.1'], ['C1.2', 'L1.a'], ['C1.3', 'L2.a', { mid: 180 }], ['L1.b', 'B.neg'], ['L2.b', 'B.neg']]),
    spec: { kind: 'alternate', ctl: 'C1', outs: ['L1', 'L2'], need: ['B', 'C1', 'L1', 'L2'] },
    q: ['A quin born del commutador has connectat la pila? Per què?', 'On podries fer servir aquest circuit?'],
  },
  {
    id: 'p6', title: 'Inversor del sentit de gir d\'un motor', level: 2,
    goal: 'Amb el commutador de creuament, el motor ha de girar en un sentit o en l\'altre.',
    ref: () => lay({ B: B(), X1: ['crossover', 0, -20], M1: ['motor', 200, -20, 90] }, [['B.pos', 'X1.1'], ['B.neg', 'X1.2'], ['X1.3', 'M1.a'], ['X1.4', 'M1.b']]),
    spec: { kind: 'reverse', ctl: 'X1', out: 'M1', need: ['B', 'X1', 'M1'] },
    q: ['Per què canvia el sentit de gir del motor?', 'Funcionaria amb un motor de corrent altern?'],
  },
  {
    id: 'p7', title: 'Control d\'una bombeta des de dos punts', level: 2,
    goal: 'Accionar qualsevol dels dos commutadors ha de canviar l\'estat de la bombeta.',
    ref: () => lay({ B: B(), C1: ['changeover', -100, -120], C2: ['changeover', 100, -120, 180], L1: ['lamp', 260, 0, 90] }, [['B.pos', 'C1.1'], ['C1.2', 'C2.3'], ['C1.3', 'C2.2'], ['C2.1', 'L1.a'], ['L1.b', 'B.neg']]),
    spec: { kind: 'toggles', ctls: ['C1', 'C2'], out: 'L1', need: ['B', 'C1', 'C2', 'L1'] },
    q: ['Quants cables uneixen els dos commutadors?', 'Per què no es pot fer amb dos interruptors normals?'],
  },
  {
    id: 'p8', title: 'Control d\'una bombeta des de tres punts', level: 3,
    goal: 'Accionar qualsevol dels tres elements (dos commutadors i un de creuament) ha de canviar l\'estat de la bombeta.',
    ref: () => lay({ B: B(), C1: ['changeover', -140, -120], X1: ['crossover', 20, -120], C2: ['changeover', 180, -120, 180], L1: ['lamp', 320, 0, 90] }, [['B.pos', 'C1.1'], ['C1.2', 'X1.1'], ['C1.3', 'X1.2'], ['X1.3', 'C2.3'], ['X1.4', 'C2.2'], ['C2.1', 'L1.a'], ['L1.b', 'B.neg']]),
    spec: { kind: 'toggles', ctls: ['C1', 'X1', 'C2'], out: 'L1', need: ['B', 'C1', 'X1', 'C2', 'L1'] },
    q: ['Què hauries d\'afegir per controlar la bombeta des de quatre punts?', 'On es fa servir aquest circuit?'],
  },
  {
    id: 'p9', title: 'Connexió de dues bombetes en sèrie', level: 1,
    goal: 'Les dues bombetes han de formar un sol camí: si una es fon, s\'apaguen totes dues.',
    ref: () => lay({ B: B(), L1: ['lamp', -40, -120], L2: ['lamp', 120, -120] }, [['B.pos', 'L1.a'], ['L1.b', 'L2.a'], ['L2.b', 'B.neg']]),
    spec: { kind: 'series', outs: ['L1', 'L2'], need: ['B', 'L1', 'L2'] },
    q: ['Brillen igual que una sola bombeta? Per què?', 'Quina és la resistència total?'],
  },
  {
    id: 'p10', title: 'Connexió de dues bombetes en paral·lel', level: 1,
    goal: 'Cada bombeta ha de tenir el seu camí: si una es fon, l\'altra continua encesa.',
    ref: () => lay({ B: B(), L1: ['lamp', 60, 0, 90], L2: ['lamp', 200, 0, 90] }, [['B.pos', 'L1.a'], ['B.pos', 'L2.a'], ['L1.b', 'B.neg'], ['L2.b', 'B.neg']]),
    spec: { kind: 'parallel', outs: ['L1', 'L2'], need: ['B', 'L1', 'L2'] },
    q: ['Quina tensió rep cada bombeta?', 'Per què a casa els aparells es connecten en paral·lel?'],
  },
  {
    id: 'p11', title: 'Construcció d\'un circuit mixt', level: 3,
    goal: 'La bombeta L3 en sèrie amb L1 i L2 connectades en paral·lel entre si.',
    ref: () => lay({ B: B(9), L3: ['lamp', -60, -120], N1: ['junction', 80, -120], L1: ['lamp', 80, 0, 90], L2: ['lamp', 220, 0, 90], N2: ['junction', 80, 120] },
      [['B.pos', 'L3.a'], ['L3.b', 'N1.n'], ['N1.n', 'L1.a'], ['N1.n', 'L2.a'], ['L1.b', 'N2.n'], ['L2.b', 'N2.n'], ['N2.n', 'B.neg']]),
    spec: { kind: 'mixed', main: 'L3', branches: ['L1', 'L2'], need: ['B', 'L1', 'L2', 'L3'] },
    q: ['Quina bombeta brilla més? Per què?', 'Calcula la resistència equivalent si totes són de 15 Ω.'],
  },
  {
    id: 'p12', title: 'Mesura de la tensió d\'una pila', level: 1,
    goal: 'Connecta el voltímetre per mesurar la tensió de la pila de 4,5 V.',
    ref: () => lay({ B: B(), V1: ['voltmeter', 100, 0, 90] }, [['V1.pos', 'B.pos'], ['V1.com', 'B.neg']]),
    spec: { kind: 'meter', meter: 'V1', value: 4.5, need: ['B', 'V1'] },
    q: ['Com s\'ha de connectar el voltímetre?', 'Què marcaria si inverteixes les sondes?'],
  },
  {
    id: 'p13', title: 'Mesura de la resistència d\'un receptor', level: 2,
    goal: 'Mesura amb l\'ohmímetre la resistència de la bombeta (15 Ω). Recorda: sense alimentació.',
    ref: () => lay({ O1: ['ohmmeter', -100, 0, 270], L1: ['lamp', 100, 0, 90] }, [['O1.pos', 'L1.a'], ['O1.com', 'L1.b']]),
    extra: { B: B() },
    spec: { kind: 'meter', meter: 'O1', value: 15, need: ['O1', 'L1'] },
    q: ['Per què no es pot mesurar la resistència amb el circuit alimentat?', 'Calcula quina intensitat hi passaria a 4,5 V.'],
  },
  {
    id: 'p14', title: 'Mesura de la intensitat d\'un circuit', level: 2,
    goal: 'Mesura la intensitat que circula per la bombeta. L\'amperímetre va en sèrie.',
    ref: () => lay({ B: B(), A1: ['ammeter', 0, -120], L1: ['lamp', 220, 0, 90] }, [['B.pos', 'A1.pos'], ['A1.com', 'L1.a'], ['L1.b', 'B.neg']]),
    spec: { kind: 'meter', meter: 'A1', value: 0.3, out: 'L1', need: ['B', 'A1', 'L1'] },
    q: ['Què passaria si connectessis l\'amperímetre en paral·lel amb la pila?', 'Comprova la llei d\'Ohm amb el valor mesurat.'],
  },
  {
    id: 'p15', title: 'Protecció d\'un circuit amb un fusible', level: 2,
    goal: 'Protegeix el circuit (interruptor i bombeta) amb un fusible connectat correctament.',
    ref: () => lay({ B: B(), F1: ['fuse', -60, -120, 0, { In: 1 }], S1: ['switch', 100, -120], L1: ['lamp', 240, 0, 90] }, [['B.pos', 'F1.a'], ['F1.b', 'S1.a'], ['S1.b', 'L1.a'], ['L1.b', 'B.neg']]),
    spec: { kind: 'fuse', fuse: 'F1', source: 'B', out: 'L1', ctls: ['S1'], need: ['B', 'F1', 'S1', 'L1'] },
    q: ['Per què el fusible es connecta en sèrie i al principi del circuit?', 'Què passaria si el connectessis en paral·lel?'],
  },
];

export const practiceById = (id) => PRACTICES.find((p) => p.id === id);
