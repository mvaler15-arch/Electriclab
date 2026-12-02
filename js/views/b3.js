/** Bloc 3 · El circuit elèctric */
import { h, icon, toast } from '../ui/dom.js';
import { blockPage, intro, panel, idea, keyList, modelNote, readout, predict, seg, lay, circuitSim, statusPill, svgEl } from './common.js';
import { CircuitModel } from '../lab/model.js';
import { CircuitView } from '../lab/view.js';
import { PARTS } from '../art/parts.js';
import { makeComponent } from '../engine/models.js';
import { classify } from '../widgets/dnd.js';
import { fmtU } from '../engine/format.js';
import { mark } from '../state.js';

const realThumb = (type, state = {}, r = {}) => { const P = PARTS[type]; const [x, y, w, hh] = P.hit; return `<svg viewBox="${x - 4} ${y - 4} ${w + 8} ${hh + 8}">${P.real(makeComponent(type, 'x', {}, state), r)}</svg>`; };

function firstSection(el) {
  const model = new CircuitModel(lay({ B: ['battery', -160, 20, 270], L: ['lamp', 160, 20, 90] }, []));
  const stage = h('div', { class: 'sim-stage mat', style: { height: '400px' } });
  const view = new CircuitView(stage, model, { mode: 'real', editable: true, padding: 90 });
  const pill = statusPill();
  const steps = h('ol', { class: 'guide' });
  const STEPS = [
    'Arrossega des del born <b style="color:var(--c-voltage)">+</b> de la pila fins a un born de la bombeta (o toca els dos borns, un darrere l\'altre).',
    'La bombeta encara no s\'encén. Per què? Ara uneix l\'altre born de la bombeta amb el born <b>−</b> de la pila.',
    'El circuit està <b>tancat</b>! Ara selecciona un cable i treu-lo amb el botó «Desconnecta».',
    'El circuit està <b>obert</b>: els electrons ja no tenen camí. Ho has entès!',
  ];
  let step = 0; let wasClosed = false;
  const delB = h('button', { class: 'btn', onclick: () => {
    const id = [...model.selected].find((x) => model.circuit.wires.some((w) => w.id === x)) || model.circuit.wires[0]?.id;
    if (!id) { toast('Encara no hi ha cap cable'); return; }
    model.checkpoint(); model.remove([id]); model.changed();
  } }, icon('trash'), 'Desconnecta un cable');
  const resetB = h('button', { class: 'btn ghost', onclick: () => { model.circuit.wires = []; step = 0; wasClosed = false; model.changed(); } }, icon('reset'), 'Torna a començar');
  function paint() {
    const st = model.result.status; const w = model.circuit.wires.length;
    if (st === 'closed') { if (step < 2) step = 2; wasClosed = true; mark('practices', 'primer-circuit'); }
    else if (wasClosed && st !== 'closed') step = 3;
    else if (w >= 1 && step < 1) step = 1;
    steps.replaceChildren(...STEPS.map((s, i) => h('li', { class: i < step ? 'done' : i === step ? 'cur' : '', html: s })));
    pill.set(st === 'closed' ? 'Circuit tancat: la bombeta s\'encén' : st === 'short' ? 'Curtcircuit: has unit els dos borns de la pila!' : 'Circuit obert', st === 'closed' ? 'ok' : st === 'short' ? 'bad' : 'off');
  }
  const unsub = model.on((k) => { if (k === 'solve') paint(); });
  paint();
  el.append(intro('El meu primer circuit', { eso: 'Tens una pila, una bombeta i cables. Aconsegueix que la bombeta s\'encengui i descobreix per què cal un camí tancat.', visual: 'Uneix la pila i la bombeta amb dos cables. Encén la bombeta!' }),
    h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar' }, delB, resetB, h('span', { class: 'spacer' }), pill.el)),
      h('div', { class: 'side' }, panel('Passos', steps),
        panel('Per què cal tancar el circuit?', h('p', {}, 'Els electrons surten del born − i són atrets pel born +. Només poden circular de manera continuada si tenen un camí complet, sense interrupcions, que passi per la bombeta.')),
        predict({ id: 'primer-1cable', q: 'Si connectes la bombeta només amb un cable a la pila, què passa?', options: ['S\'encén poc', 'No s\'encén', 'S\'encén normal'], correct: 1, explain: 'Amb un sol cable el circuit està obert: no hi ha cap camí de tornada cap a la pila.' }))));
  return () => { unsub(); view.destroy(); model.destroy(); };
}

const ENERGY = {
  lamp: { t: 'Bombeta', out: [['Llum', 5, 'var(--c-energy)'], ['Calor', 95, 'var(--c-res)']], note: 'Una bombeta incandescent transforma la major part de l\'energia en calor!' },
  led: { t: 'LED', out: [['Llum', 35, 'var(--c-energy)'], ['Calor', 65, 'var(--c-res)']], note: 'El LED aprofita molt millor l\'energia per fer llum.' },
  resistor: { t: 'Resistor', out: [['Calor', 100, 'var(--c-res)']], note: 'Tota l\'energia es transforma en calor (efecte Joule): estufes, torradores, assecadors.' },
  motor: { t: 'Motor', out: [['Moviment', 75, 'var(--c-current)'], ['Calor', 20, 'var(--c-res)'], ['So', 5, 'var(--accent)']], note: 'El motor produeix sobretot moviment, però també una mica de calor i soroll.' },
  buzzer: { t: 'Brunzidor', out: [['So', 10, 'var(--accent)'], ['Calor', 90, 'var(--c-res)']], note: 'Fins i tot un brunzidor en perd una part en forma de calor.' },
};
function energySection(el) {
  let cur = 'lamp';
  const host = h('div');
  const pick = seg({ options: Object.entries(ENERGY).map(([value, v]) => ({ value, label: v.t })), value: cur, onchange: (v) => { cur = v; build(); } });
  let d = null;
  function build() {
    d?.(); host.replaceChildren();
    const E = ENERGY[cur];
    const type = cur;
    const rec = type === 'led' ? ['led', 180, 0, 90] : type === 'buzzer' ? ['buzzer', 180, 0, 270] : [type, 180, 0, 90, type === 'resistor' ? { R: 22, Pmax: 0.5 } : {}];
    const comps = { B: ['battery', -180, 0, 270], S: ['switch', 0, -100, 0, {}, { closed: true }], K: rec };
    if (type === 'led') { comps.R = ['resistor', 80, -100, 0, { R: 150 }]; comps.S[1] = -80; }
    const wires = type === 'led' ? [['B.pos', 'S.a'], ['S.b', 'R.a'], ['R.b', 'K.a'], ['K.k', 'B.neg']] : type === 'buzzer' ? [['B.pos', 'S.a'], ['S.b', 'K.pos'], ['K.neg', 'B.neg']] : [['B.pos', 'S.a'], ['S.b', 'K.a'], ['K.b', 'B.neg']];
    const model = new CircuitModel(lay(comps, wires));
    const sim = circuitSim(model, { mode: 'real', height: 300 });
    const flow = h('div', { class: 'sim-stage paper', style: { height: '260px' } });
    function paint() {
      const r = model.result.comp.K; const on = Math.abs(r.P) > 1e-4;
      const P = Math.abs(r.P);
      let y = 40; const total = 100;
      const outs = E.out.map(([n, pct, col]) => { const hh = Math.max(6, pct * 1.6); const g = `<path d="M210 ${130 - 80 + (y - 40)} C 300 ${130 - 80 + (y - 40)}, 300 ${y + hh / 2}, 380 ${y + hh / 2}" stroke="${col}" stroke-width="${on ? hh * 0.8 : 2}" fill="none" opacity="${on ? 0.75 : 0.25}"/><text x="390" y="${y + hh / 2 + 5}" class="xsvg-num">${n} ${on ? `${pct} %` : ''}</text>`; y += hh + 24; return g; }).join('');
      flow.innerHTML = `<svg viewBox="0 0 520 260"><rect x="40" y="70" width="170" height="${on ? 120 : 6}" fill="var(--c-energy)" opacity="${on ? 0.6 : 0.3}"/><text x="50" y="58" class="xsvg-num">Energia elèctrica</text><text x="50" y="${on ? 140 : 90}" class="xsvg-text">${on ? fmtU(P, 'W') : 'Circuit obert'}</text>${outs}</svg>`;
    }
    const unsub = model.on((k) => { if (k === 'solve') paint(); });
    paint();
    host.append(h('div', { class: 'sim-row' }, sim.el, h('div', { class: 'side' }, h('div', { class: 'sim' }, flow, h('div', { class: 'sim-note' }, 'Diagrama de flux d\'energia (percentatges orientatius)')), idea(E.note))));
    d = () => { unsub(); sim.view.destroy(); model.destroy(); };
  }
  build();
  el.append(intro('Transformacions de l\'energia', 'Els receptors transformen l\'energia elèctrica en llum, calor, moviment o so. Sovint en produeixen més d\'una alhora.', pick.el), host,
    panel('Recorda', keyList(['Energia <b>lumínica</b>: bombetes i LED.', 'Energia <b>tèrmica</b>: resistors (i, sense voler, tots els receptors).', 'Energia <b>mecànica</b>: motors.', 'Energia <b>sonora</b>: brunzidors i altaveus.'])));
  return () => d?.();
}

const FAM = [
  { id: 'generador', t: 'Generadors', d: 'Impulsen els electrons: proporcionen l\'energia elèctrica.', ex: ['battery', 'solar'], c: 'var(--c-voltage)' },
  { id: 'conductor', t: 'Conductors', d: 'Uneixen els components i deixen passar el corrent. Fils de coure amb aïllant de plàstic.', ex: ['junction'], c: 'var(--text-2)' },
  { id: 'receptor', t: 'Receptors', d: 'Transformen l\'energia elèctrica en un altre tipus d\'energia.', ex: ['lamp', 'motor'], c: 'var(--c-energy)' },
  { id: 'control', t: 'Elements de control', d: 'Obren i tanquen el circuit: controlen el pas del corrent.', ex: ['switch', 'pushNO'], c: 'var(--accent)' },
  { id: 'proteccio', t: 'Elements de protecció', d: 'Obren el circuit automàticament quan hi ha perill.', ex: ['fuse', 'breaker'], c: 'var(--danger)' },
];
function familiesSection(el) {
  const cards = FAM.map((f) => h('div', { class: 'fam-card', style: { borderTopColor: f.c } }, h('h3', {}, f.t), h('p', {}, f.d),
    h('div', { class: 'fam-ex' }, f.id === 'conductor' ? h('div', { html: '<svg viewBox="0 0 120 50"><path d="M5 25 C 40 0, 80 50, 115 25" stroke="#d62828" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M5 25 C 40 0, 80 50, 115 25" stroke="url(#g-copper)" stroke-width="2.5" fill="none" stroke-dasharray="0" transform="translate(0 0)"/></svg>' }) : f.ex.map((t) => h('div', { html: realThumb(t) })))));
  const items = [
    ['pila', 'Pila', 'generador', 'battery'], ['placa', 'Placa solar', 'generador', 'solar'], ['bat', 'Bateria del mòbil', 'generador'], ['cable', 'Cable de coure', 'conductor'],
    ['bomb', 'Bombeta', 'receptor', 'lamp'], ['motor', 'Motor', 'receptor', 'motor'], ['brun', 'Brunzidor', 'receptor', 'buzzer'], ['res', 'Resistor', 'receptor', 'resistor'],
    ['int', 'Interruptor', 'control', 'switch'], ['pols', 'Polsador', 'control', 'pushNO'], ['comm', 'Commutador', 'control', 'changeover'],
    ['fus', 'Fusible', 'proteccio', 'fuse'], ['pia', 'PIA', 'proteccio', 'breaker'],
  ].map(([id, label, zone, art]) => ({ id, label, zone, html: art ? realThumb(art) : '' }));
  const act = classify({ items, zones: FAM.map((f) => ({ id: f.id, label: f.t })), onCheck: (ok, n) => { if (ok === n) mark('activities', 'b3-families', { done: true, ok: true }); } });
  el.append(intro('Les cinc famílies de components', 'Cada component d\'un circuit té una funció. Coneix les cinc famílies i després classifica\'ls.'),
    h('div', { class: 'fam-grid' }, cards),
    h('h3', { style: { margin: '24px 0 8px' } }, 'Activitat: classifica els components'), h('p', { class: 'lead' }, 'Arrossega cada component a la seva família (o toca\'l i després toca la caixa).'), act.el,
    h('div', { class: 'sim-row', style: { marginTop: '16px' } }, panel('Demostració funcional', h('p', {}, 'Al laboratori pots provar un circuit amb un element de cada família: generador, conductors, receptor, control i protecció.'), h('a', { class: 'btn', href: '#/laboratori?p=fuse' }, icon('circuit'), 'Obre el circuit al laboratori'))));
}

const MATERIALS = [
  { id: 'coure', n: 'Coure', R: 0.01, col: '#d9822b', why: 'És un metall: té molts electrons lliures. És el material dels cables.', k: 'Bon conductor' },
  { id: 'alumini', n: 'Alumini', R: 0.02, col: '#ced4da', why: 'Metall bon conductor i lleuger: s\'usa a les línies d\'alta tensió.', k: 'Bon conductor' },
  { id: 'ferro', n: 'Ferro', R: 0.1, col: '#868e96', why: 'Metall conductor, però pitjor que el coure.', k: 'Conductor' },
  { id: 'grafit', n: 'Grafit (mina de llapis)', R: 6, col: '#343a40', why: 'No és un metall, però condueix: té electrons que es poden moure entre capes.', k: 'Conductor' },
  { id: 'salada', n: 'Aigua amb sal', R: 400, col: '#a5d8ff', why: 'La sal dissolta forma ions que es poden moure: l\'aigua salada condueix força.', k: 'Conductor feble' },
  { id: 'destil', n: 'Aigua destil·lada', R: 2e5, col: '#e7f5ff', why: 'L\'aigua pura gairebé no té ions: condueix molt poc. L\'aigua de l\'aixeta, en canvi, sí que en té!', k: 'Molt mal conductor' },
  { id: 'fusta', n: 'Fusta seca', R: 1e9, col: '#b07d48', why: 'Seca és aïllant. Molla pot conduir!', k: 'Aïllant' },
  { id: 'plastic', n: 'Plàstic', R: 1e12, col: '#4dabf7', why: 'Els electrons estan molt lligats als àtoms. Per això recobreix els cables.', k: 'Aïllant' },
  { id: 'goma', n: 'Goma', R: 1e12, col: '#495057', why: 'Aïllant: guants i botes d\'electricista.', k: 'Aïllant' },
  { id: 'vidre', n: 'Vidre', R: 1e13, col: '#d0ebff', why: 'Molt bon aïllant: s\'ha fet servir als aïlladors de les torres elèctriques.', k: 'Aïllant' },
];
function materialsSection(el) {
  let mat = MATERIALS[0];
  const model = new CircuitModel(lay({ B: ['battery', -180, 0, 270], A: ['ammeter', 0, -100], K: ['resistor', 180, -20, 90, { R: mat.R, Pmax: 1e6 }], L: ['lamp', 0, 120, 180] },
    [['B.pos', 'A.pos'], ['A.com', 'K.a'], ['K.b', 'L.a'], ['L.b', 'B.neg']]));
  const stage = h('div', { class: 'sim-stage mat', style: { height: '320px' } });
  const sim = circuitSim(model, { mode: 'schem', height: 240, toggleMode: false, electrons: false });
  const pick = h('div', { class: 'mat-grid' }, MATERIALS.map((m) => h('button', { class: 'mat-btn', 'aria-pressed': String(m === mat), onclick: (e) => { mat = m; model.comp('K').props.R = m.R; model.update(); pick.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, h('i', { style: { background: m.col } }), m.n)));
  const info = h('div', { class: 'panel-card' });
  function paint() {
    const r = model.result; const I = Math.abs(r.meters.A.value); const lamp = r.comp.L;
    const g = Math.max(0, Math.min(1, (Math.log10(1 / mat.R) + 13) / 15));
    stage.innerHTML = `<svg viewBox="0 0 560 320">
      <path d="M60 80 H200 M360 80 H500 V240 H60 V80" stroke="#d62828" stroke-width="5" fill="none"/>
      <rect x="200" y="62" width="160" height="36" rx="${mat.id.includes('aigua') || mat.id === 'salada' || mat.id === 'destil' ? 4 : 8}" fill="${mat.col}" stroke="rgba(0,0,0,.3)"/>
      ${mat.id === 'salada' || mat.id === 'destil' ? '<rect x="200" y="56" width="160" height="48" rx="4" fill="none" stroke="#868e96" stroke-width="2"/>' : ''}
      <path d="M190 72 l14 8 -14 8z M370 72 l-14 8 14 8z" fill="#868e96"/>
      <text x="280" y="130" text-anchor="middle" class="xsvg-num">${mat.n}</text>
      <g transform="translate(60 160)"><rect x="-16" y="-34" width="32" height="68" rx="4" fill="url(#g-batt)"/><text x="0" y="5" text-anchor="middle" fill="#fff" font-size="10">4,5 V</text></g>
      <g transform="translate(500 160)">${lamp.on ? `<circle r="${20 + 30 * Math.min(1, lamp.brightness)}" fill="url(#g-glow)"/>` : ''}<circle r="16" fill="${lamp.on ? '#fff3b0' : '#f1f3f5'}" stroke="#495057" stroke-width="2"/></g>
      <g transform="translate(280 240)"><rect x="-60" y="-26" width="120" height="52" rx="6" fill="#f2c230"/><rect x="-52" y="-18" width="104" height="26" rx="3" fill="#c8d6b0"/><text x="0" y="1" text-anchor="middle" class="lcd lcd-dark" style="font-size:15px">${I < 1e-6 ? '0,000 mA' : I < 1 ? `${(I * 1000).toFixed(I < 0.001 ? 3 : 1).replace('.', ',')} mA` : `${I.toFixed(2).replace('.', ',')} A`}</text><text x="0" y="20" text-anchor="middle" font-size="9" font-weight="700">AMPERÍMETRE</text></g>
      <g transform="translate(40 290)"><rect width="480" height="10" rx="5" fill="var(--surface-2)"/><rect width="${480 * g}" height="10" rx="5" fill="${g > 0.7 ? 'var(--c-ok)' : g > 0.35 ? 'var(--c-energy)' : 'var(--text-3)'}"/><text x="0" y="-6" class="xsvg-text">Facilitat per conduir (escala logarítmica)</text></g></svg>`;
    info.replaceChildren(h('h3', {}, mat.k), h('b', {}, mat.n), h('p', {}, mat.why));
  }
  const unsub = model.on((k) => { if (k === 'solve') paint(); });
  paint();
  el.append(intro('Laboratori de conductors i aïllants', 'Col·loca diferents materials entre les pinces i comprova si el circuit condueix i amb quina facilitat.'),
    pick, h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, stage), h('div', { class: 'side' }, info,
      idea('No hi ha una frontera perfecta entre conductors i aïllants: depèn del material i de les seves condicions (humitat, temperatura, impureses...). L\'aigua de l\'aixeta o la fusta molla poden conduir!', 'warn'),
      predict({ id: 'mat-salada', q: 'Quin material farà encendre més la bombeta?', options: ['Aigua amb sal', 'Grafit', 'Coure'], correct: 2, explain: 'El coure és el que té menys resistència. Amb l\'aigua salada passa tan poc corrent que la bombeta no s\'encén, però l\'amperímetre ho detecta.' }))),
    h('div', { class: 'sim-row' }, sim.el, panel('Com funciona el provador', h('p', {}, 'El material es comporta com una resistència en sèrie amb la bombeta. L\'amperímetre detecta corrents molt petits, que la bombeta no pot mostrar.'), modelNote('Valors de resistència orientatius per a una mostra petita; a la realitat varien molt segons la forma i l\'estat del material.'))));
  return () => { unsub(); sim.view.destroy(); model.destroy(); };
}

export const sections = { primer: firstSection, energia: energySection, families: familiesSection, materials: materialsSection };

export default function b3(main, rest) {
  return blockPage(main, 'b3', rest, sections);
}
