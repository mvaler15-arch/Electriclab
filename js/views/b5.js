/** Bloc 5 · Components d'un circuit elèctric */
import { h, icon } from '../ui/dom.js';
import { blockPage, intro, panel, idea, keyList, modelNote, lay, circuitSim, simCard, readout, predict, isVisual, isAdv, seg, formula } from './common.js';
import { explorer } from '../widgets/explorer.js';
import { CircuitModel } from '../lab/model.js';
import { flipPart } from '../engine/models.js';
import { slider } from '../ui/controls.js';
import { fmt, fmtU } from '../engine/format.js';
import { generatorSection } from '../scenes/generators.js';
import { scenesSection } from '../scenes/house.js';
import { protectionSection } from '../scenes/protection.js';
import { lightingCompare, conceptLamp } from '../scenes/lighting.js';

const B = (V = 4.5) => ['battery', -180, 0, 270, { V }];

/** Circuits de cada explorador (el component explorat sempre és «K»). */
const EXPLORE = {
  switch: () => lay({ B: B(), K: ['switch', 0, -100], L: ['lamp', 180, 0, 90] }, [['B.pos', 'K.a'], ['K.b', 'L.a'], ['L.b', 'B.neg']]),
  pushNO: () => lay({ B: B(), K: ['pushNO', 0, -100], L: ['lamp', 180, 0, 90] }, [['B.pos', 'K.a'], ['K.b', 'L.a'], ['L.b', 'B.neg']]),
  pushNC: () => lay({ B: B(), K: ['pushNC', 0, -100], L: ['lamp', 180, 0, 90] }, [['B.pos', 'K.a'], ['K.b', 'L.a'], ['L.b', 'B.neg']]),
  changeover: () => lay({ B: B(), K: ['changeover', -40, -100], L1: ['lamp', 120, 0, 90], L2: ['lamp', 240, 0, 90] },
    [['B.pos', 'K.1'], ['K.2', 'L1.a'], ['K.3', 'L2.a', { mid: 180 }], ['L1.b', 'B.neg'], ['L2.b', 'B.neg']]),
  crossover: () => lay({ B: B(), K: ['crossover', 0, -20], M: ['motor', 180, -20, 90] }, [['B.pos', 'K.1'], ['B.neg', 'K.2'], ['K.3', 'M.a'], ['K.4', 'M.b']]),
  lamp: () => lay({ B: B(), S: ['switch', 0, -100, 0, {}, { closed: true }], K: ['lamp', 180, 0, 90] }, [['B.pos', 'S.a'], ['S.b', 'K.a'], ['K.b', 'B.neg']]),
  led: () => lay({ B: B(), R: ['resistor', 0, -100, 0, { R: 150 }], K: ['led', 180, 0, 90] }, [['B.pos', 'R.a'], ['R.b', 'K.a'], ['K.k', 'B.neg']]),
  resistor: () => lay({ B: ['supply', -180, 0, 270, { V: 6 }], S: ['switch', 0, -100, 0, {}, { closed: true }], K: ['resistor', 180, 0, 90, { R: 47, Pmax: 0.5 }] }, [['B.pos', 'S.a'], ['S.b', 'K.a'], ['K.b', 'B.neg']]),
  motor: () => lay({ B: B(), S: ['switch', 0, -100, 0, {}, { closed: true }], K: ['motor', 180, 0, 90] }, [['B.pos', 'S.a'], ['S.b', 'K.a'], ['K.b', 'B.neg']]),
  buzzer: () => lay({ B: B(), P: ['pushNO', 0, -100], K: ['buzzer', 180, 0, 270] }, [['B.pos', 'P.a'], ['P.b', 'K.pos'], ['K.neg', 'B.neg']]),
  battery: () => lay({ K: B(), S: ['switch', 0, -100], L: ['lamp', 180, 0, 90] }, [['K.pos', 'S.a'], ['S.b', 'L.a'], ['L.b', 'K.neg']]),
};

const CONTROL_INFO = {
  switch: {
    t: 'Interruptor', what: 'Obre o tanca el circuit i <b>es queda en la posició</b> en què el deixes.',
    keys: ['Té dos borns.', 'Cada vegada que l\'acciones canvia d\'estat: obert ↔ tancat.', 'Exemple: l\'interruptor del llum d\'una habitació.'],
    q: { q: 'Acciones l\'interruptor una vegada i després deixes anar la palanca. Què passa?', options: ['Torna sol a la posició inicial', 'Es queda en la nova posició', 'Depèn de la pila'], correct: 1, explain: 'L\'interruptor manté l\'estat. És el polsador el que torna sol a la posició inicial gràcies a una molla.' },
  },
  pushNO: {
    t: 'Polsador normalment obert (NO)', what: 'Tanca el circuit <b>només mentre el prems</b>. Quan el deixes anar, una molla el torna a obrir.',
    keys: ['En repòs (normalment) està obert.', 'La molla de retrocés separa els contactes.', 'Exemples: el timbre de casa, les tecles d\'un teclat, un comandament a distància.'],
    q: { q: 'Amb el polsador NO en repòs, la bombeta està…', options: ['Encesa', 'Apagada'], correct: 1, explain: 'En repòs els contactes estan separats: circuit obert i bombeta apagada.' },
  },
  pushNC: {
    t: 'Polsador normalment tancat (NT)', what: 'Funciona al revés: el circuit està tancat i <b>s\'obre mentre el prems</b>.',
    keys: ['En repòs (normalment) està tancat.', 'La molla empeny el pont contra els contactes.', 'Exemple: el llum de la nevera, que s\'apaga quan la porta prem el polsador.'],
    q: { q: 'Prems el polsador NT. Què fa la bombeta?', options: ['S\'encén', 'S\'apaga'], correct: 1, explain: 'En prémer, el pont se separa dels contactes: el circuit s\'obre.' },
  },
  changeover: {
    t: 'Commutador', what: 'Té <b>tres borns</b>: connecta el born comú (1) amb el 2 <b>o bé</b> amb el 3.',
    keys: ['Mai no connecta 2 i 3 alhora.', 'Permet triar entre dos circuits amb un sol botó.', 'Dos commutadors controlen un llum des de dos punts (passadís).'],
    q: { q: 'Amb el commutador, quantes bombetes poden estar enceses alhora en aquest circuit?', options: ['Cap', 'Una', 'Les dues'], correct: 1, explain: 'El born comú només està connectat a una sortida cada vegada: s\'encén una o l\'altra.' },
  },
  crossover: {
    t: 'Commutador de creuament', what: 'Té <b>quatre borns</b> i dues posicions: directa (1-3 i 2-4) o creuada (1-4 i 2-3).',
    keys: ['Intercanvia les dues línies que hi entren.', 'Entre dos commutadors, permet controlar un llum des de tres o més punts.', 'Aquí inverteix la polaritat del motor i en canvia el sentit de gir.'],
    q: { q: 'Si canvies el commutador de creuament de posició, què farà el motor?', options: ['S\'atura', 'Gira més ràpid', 'Gira en sentit contrari'], correct: 2, explain: 'Les connexions es creuen: el corrent entra al motor pel born contrari i el motor inverteix el gir.' },
  },
};

function controlSection(el, ctx) {
  const types = ['switch', 'pushNO', 'pushNC', 'changeover', 'crossover'];
  let cur = types.includes(ctx.rest[0]) ? ctx.rest[0] : 'pushNO';
  const picker = seg({ options: types.map((t) => ({ value: t, label: CONTROL_INFO[t].t.replace(' normalment obert (NO)', ' NO').replace(' normalment tancat (NT)', ' NT') })), value: cur, label: 'Element de control', onchange: (v) => { cur = v; location.hash.startsWith('#/b') && history.replaceState(null, '', `#/b5/control/${v}`); build(); } });
  const host = h('div');
  el.append(intro('Elements de control: mira\'ls per dins', 'Acciona el component i observa com reaccionen alhora el component real, el mecanisme intern, el símbol i el circuit.', picker.el), host);
  let ex = null;
  function build() {
    ex?.destroy();
    host.replaceChildren();
    const info = CONTROL_INFO[cur];
    ex = explorer({ type: cur, circuit: EXPLORE[cur](), circuitMode: 'schem' });
    host.append(ex.el, h('div', { class: 'sim-row', style: { marginTop: '16px' } },
      panel(info.t, h('p', { html: info.what }), keyList(info.keys),
        cur === 'pushNC' ? h('a', { class: 'btn small', href: '#/b5/escenes/nevera' }, 'Escena: la nevera') : null,
        cur === 'pushNO' ? h('a', { class: 'btn small', href: '#/b5/escenes/timbre' }, 'Escena: el timbre') : null,
        cur === 'changeover' ? h('a', { class: 'btn small', href: '#/b5/escenes/passadis' }, 'Escena: el passadís') : null,
        cur === 'crossover' ? h('a', { class: 'btn small', href: '#/b5/escenes/escala' }, 'Escena: l\'escala de tres plantes') : null),
      predict({ id: `ctrl-${cur}`, ...info.q })));
  }
  build();
  return () => ex?.destroy();
}

/* ---------- Receptors ---------- */
const REC = {
  lamp: { t: 'Bombeta incandescent', html: 'El corrent escalfa un filament de tungstè fins a uns 2 500 °C i el filament emet llum. La major part de l\'energia, però, es perd en forma de <b>calor</b>: per això està en desús.' },
  halogen: { t: 'Làmpada halògena', html: 'També té filament, però dins d\'una ampolla amb <b>gas halogen</b> que alenteix el desgast del filament. Dura més i és una mica més eficient que la incandescent.' },
  fluor: { t: 'Làmpada fluorescent', html: 'Una <b>descàrrega elèctrica</b> dins d\'un gas produeix radiació ultraviolada invisible; el recobriment de pols fluorescent del tub la transforma en llum visible.' },
  led: { t: 'Làmpada LED', html: 'Un petit xip <b>semiconductor</b> emet llum quan el travessa el corrent en el sentit correcte. Són les més eficients. Un LED sol necessita una <b>resistència</b> que en limiti la intensitat.' },
  resistor: { t: 'Resistor', html: 'Dificulta el pas del corrent. L\'energia elèctrica es transforma en <b>calor</b> (efecte Joule). Si hi passa massa potència, s\'escalfa en excés.' },
  motor: { t: 'Motor elèctric', html: 'El corrent per la bobina crea un camp magnètic que interactua amb els imants i fa <b>girar</b> l\'eix. Si inverteixes la polaritat, gira en sentit contrari.' },
  buzzer: { t: 'Brunzidor', html: 'Transforma l\'energia elèctrica en <b>so</b>. Es fa servir en timbres i alarmes. El brunzidor actiu té polaritat (+ i −).' },
};

function receptorsSection(el, ctx) {
  const types = ['lamp', 'halogen', 'fluor', 'led', 'resistor', 'motor', 'buzzer'];
  let cur = types.includes(ctx.rest[0]) ? ctx.rest[0] : 'lamp';
  const picker = seg({ options: types.map((t) => ({ value: t, label: REC[t].t.replace('Bombeta incandescent', 'Incandescent').replace('Làmpada ', '') })), value: cur, label: 'Receptor', onchange: (v) => { cur = v; location.hash.startsWith('#/b') && history.replaceState(null, '', `#/b5/receptors/${v}`); build(); } });
  const host = h('div');
  el.append(intro('Receptors: on va l\'energia?', 'Cada receptor transforma l\'energia elèctrica en una altra forma d\'energia. Canvia les condicions i observa\'n l\'efecte.', picker.el), host);
  let cleanup = [];
  function build() {
    cleanup.forEach((f) => f()); cleanup = [];
    host.replaceChildren();
    const info = REC[cur];
    if (cur === 'halogen' || cur === 'fluor') {
      const c = conceptLamp(cur);
      cleanup.push(c.destroy);
      host.append(h('div', { class: 'sim-row' }, c.el, h('div', { class: 'side' }, panel(info.t, h('p', { html: info.html })), modelNote('Representació conceptual simplificada del funcionament.'))));
    } else {
      const ex = explorer({ type: cur, circuit: EXPLORE[cur](), circuitMode: 'real' });
      cleanup.push(() => ex.destroy());
      const extra = h('div', { class: 'side' }, panel(info.t, h('p', { html: info.html })));
      const src = ex.model.circuit.components.find((c) => ['battery', 'supply'].includes(c.type));
      if (cur === 'motor') {
        extra.append(panel('Prova-ho', h('button', { class: 'btn primary', onclick: () => { flipPart(ex.model.circuit, src); ex.model.changed(); } }, icon('rotate'), 'Inverteix la polaritat de la pila'),
          h('p', { class: 'model-note' }, 'Model educatiu: el motor es representa com una resistència; la velocitat és proporcional a la intensitat.')));
      }
      if (cur === 'led') {
        const R = ex.model.comp('R');
        const s = slider({ label: 'Resistència limitadora', min: 0, max: 470, step: 10, value: 150, unit: 'Ω', color: 'var(--c-res)', oninput: (v) => { R.props.R = Math.max(0.5, v); ex.model.update(); } });
        extra.append(panel('Prova-ho', s.el,
          h('button', { class: 'btn small', onclick: () => { flipPart(ex.model.circuit, ex.model.comp('K')); ex.model.changed(); } }, 'Gira el LED (polaritat)'),
          h('button', { class: 'btn small', onclick: () => { ex.model.comp('K').state.burnt = false; ex.model.changed(); } }, 'Posa un LED nou'),
          idea('Si treus la resistència (0 Ω), la intensitat és massa gran i el LED es crema.', 'warn')));
      }
      if (cur === 'resistor' || cur === 'lamp') {
        const s = slider({ label: 'Tensió del generador', min: 0, max: cur === 'lamp' ? 9 : 12, step: 0.5, value: src.props.V, unit: 'V', color: 'var(--c-voltage)', oninput: (v) => { if (src.type === 'battery') src.type = 'battery'; src.props.V = v; ex.model.update(); } });
        const rI = readout('Intensitat', 'i'); const rP = readout('Potència', 'p');
        ex.model.on(() => { const r = ex.model.result.comp.K; rI.set(fmtU(Math.abs(r.I), 'A')); rP.set(fmtU(Math.abs(r.P), 'W')); });
        ex.model.update();
        extra.append(panel('Prova-ho', s.el, h('div', { class: 'readouts' }, rI.el, rP.el),
          cur === 'lamp' ? h('button', { class: 'btn small', onclick: () => { ex.model.comp('K').state.burnt = false; ex.model.changed(); } }, 'Canvia la bombeta') : null,
          modelNote(cur === 'lamp' ? 'Bombeta de 4,5 V. Per sobre de la tensió nominal brilla més i es pot fondre. Model simplificat: resistència constant.' : 'Resistor de 47 Ω i 0,5 W. Observa quan comença a escalfar-se massa.')));
      }
      if (cur === 'buzzer') extra.append(panel('Prova-ho', h('p', {}, 'Mantén premut el polsador del circuit, com en un timbre. Pots silenciar el so amb el botó de l\'altaveu de la capçalera.')));
      host.append(ex.el, h('div', { style: { marginTop: '14px' } }, extra));
    }
    if (cur === 'lamp' || cur === 'led' || cur === 'halogen' || cur === 'fluor') {
      const cmp = lightingCompare();
      host.append(h('h3', { style: { marginTop: '24px' } }, 'Compara tecnologies d\'il·luminació'), cmp.el);
      cleanup.push(cmp.destroy);
    }
  }
  build();
  return () => cleanup.forEach((f) => f());
}

export const sections = {
    generadors: (el, ctx) => generatorSection(el, ctx, EXPLORE.battery),
    receptors: receptorsSection,
    control: controlSection,
    escenes: scenesSection,
    proteccio: protectionSection,
  };

export default function b5(main, rest) {
  return blockPage(main, 'b5', rest, sections);
}
