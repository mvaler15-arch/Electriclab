/** Mode electricista: Detecta l'avaria. Investiga, mesura, formula una hipòtesi i repara. */
import { h, icon, toast } from '../ui/dom.js';
import { intro, panel, keyList, seg, modelNote } from './common.js';
import { FAULTS, FAULT_TYPES } from '../data/faults.js';
import { taskLab } from '../widgets/tasklab.js';
import { PARTS } from '../art/parts.js';
import { store, mark } from '../state.js';
import { setCrumb } from '../app.js';

export function faultsView(main, rest) {
  const f = FAULTS.find((x) => x.id === rest[0]);
  if (!f) return list(main);
  return scenario(main, f);
}

function list(main) {
  const done = store.progress.faults || {};
  main.append(h('div', { class: 'lesson view-enter' },
    intro('Detecta l\'avaria', 'Fes d\'electricista. Cada circuit té una avaria amagada: prova\'l, mesura amb els instruments, formula una hipòtesi i repara\'l.'),
    h('div', { class: 'practice-grid' }, FAULTS.map((f, i) => h('a', { class: `practice-card${done[f.id] ? ' done' : ''}`, href: `#/avaria/${f.id}` }, h('span', { class: 'num' }, i + 1), h('b', {}, f.title), h('small', {}, f.sym), done[f.id] ? h('span', { class: 'meta' }, h('span', { class: 'chip ok-chip' }, 'Resolta')) : null))),
    panel('Mètode de l\'electricista', keyList(['<b>Observa</b> el símptoma i prova els controls.', '<b>Formula una hipòtesi</b>: quin element pot fallar?', '<b>Mesura</b>: tensió (voltímetre en paral·lel), intensitat (amperímetre en sèrie), continuïtat o resistència (ohmímetre, sense alimentació).', '<b>Repara</b> i comprova que ja funciona.']))));
}

function scenario(main, f) {
  setCrumb('Detecta l\'avaria', f.title);
  let hintN = 0; let tries = 0; let solved = false;
  const circuit = f.make();
  const hintBox = h('ol', { class: 'hints' });
  const hintB = h('button', { class: 'btn small', onclick: () => { if (hintN < f.hints.length) { hintN++; paintHints(); } } }, icon('bulb'), 'Demana una pista');
  const paintHints = () => { hintBox.replaceChildren(...f.hints.slice(0, hintN).map((t) => h('li', {}, t))); if (hintN >= f.hints.length) hintB.disabled = true; };
  const selInfo = h('div', { class: 'sel-info' }, 'Toca un component o un cable per seleccionar-lo.');
  let type = null;
  const typeSel = h('select', { 'aria-label': 'Tipus d\'avaria' }, h('option', { value: '' }, 'Tipus d\'avaria…'), FAULT_TYPES.map(([v, t]) => h('option', { value: v }, t)));
  typeSel.addEventListener('change', () => { type = typeSel.value; });
  const result = h('div', { class: 'task-fb', role: 'status', 'aria-live': 'polite' });
  const lab = taskLab({
    title: `Avaria: ${f.title}`, circuit, extras: ['voltmeter', 'ammeter', 'ohmmeter', 'junction'],
    side: [panel('Símptoma', h('p', {}, f.sym)), panel('Pistes', hintBox, hintB)],
    check: (m) => {
      const r = m.result;
      if (!solved) return { ok: false, msg: 'Encara no has reparat l\'avaria. Selecciona l\'element sospitós, tria el tipus d\'avaria i prem «Repara».' };
      return { ok: r.status !== 'short', msg: 'El circuit torna a funcionar.' };
    },
  });
  const m = lab.model;
  m.on((k) => {
    if (k !== 'select') return;
    const id = [...m.selected][0];
    const c = id && m.comp(id); const w = id && m.circuit.wires.find((x) => x.id === id);
    selInfo.textContent = c ? `Seleccionat: ${PARTS[c.type].name} ${c.id}` : w ? `Seleccionat: cable ${w.id} (${w.a.c} ↔ ${w.b.c})` : 'Toca un component o un cable per seleccionar-lo.';
  });
  const repair = h('button', { class: 'btn primary', onclick: () => {
    const id = [...m.selected][0];
    if (!id) { toast('Primer selecciona l\'element que creus que falla'); return; }
    if (!type) { toast('Tria el tipus d\'avaria'); return; }
    tries++;
    const near = f.near?.(m.circuit, id, type);
    if ((id === f.target.id && type === f.target.type) || f.accept?.(m.circuit, id, type)) {
      const tid = f.target.id;
      const target = m.comp(tid) || m.circuit.wires.find((x) => x.id === tid);
      m.checkpoint(); f.fix(m.circuit, target); m.changed();
      solved = true; mark('faults', f.id, { tries, hints: hintN });
      const [what, why, measure, fixT] = f.ex;
      result.className = 'task-fb ok';
      result.replaceChildren(h('b', {}, 'Avaria trobada i reparada!'), h('dl', { class: 'facts', style: { marginTop: '8px' } }, h('dt', {}, 'Quina avaria'), h('dd', {}, what), h('dt', {}, 'Per què fallava'), h('dd', {}, why), h('dt', {}, 'Com es detecta'), h('dd', {}, measure), h('dt', {}, 'Solució'), h('dd', {}, fixT)));
    } else if (near) {
      result.className = 'task-fb ko'; result.textContent = near;
    } else if (id === f.target.id) {
      result.className = 'task-fb ko'; result.textContent = 'Has trobat l\'element que falla, però el tipus d\'avaria no és aquest. Torna-ho a pensar.';
    } else {
      result.className = 'task-fb ko'; result.textContent = 'Aquest element funciona correctament. Fes més mesures abans de decidir.';
    }
  } }, icon('wrench'), 'Repara');
  const idx = FAULTS.indexOf(f);
  main.append(h('div', { class: 'lesson view-enter' },
    h('div', { class: 'lesson-intro' }, h('div', {}, h('div', { class: 'eyebrow' }, `Escenari ${idx + 1} de ${FAULTS.length}`), h('h2', {}, f.title))),
    lab.el,
    h('div', { class: 'sim-row', style: { marginTop: '14px' } },
      panel('Diagnòstic', selInfo, h('div', { class: 'diag-row' }, typeSel, repair), result),
      h('div', { class: 'side' }, panel('Instruments', h('p', {}, 'Afegeix un voltímetre, un amperímetre o un ohmímetre amb els botons de la barra i connecta\'n els borns arrossegant. Per mesurar intensitat, treu un cable i intercala l\'amperímetre.')),
        modelNote('Les avaries «per dins» (cable trencat, contacte defectuós, pila esgotada) no es veuen: només es detecten amb mesures.'),
        h('div', { class: 'act-actions' }, h('a', { class: 'btn', href: '#/avaria' }, 'Tots els escenaris'), idx < FAULTS.length - 1 ? h('a', { class: 'btn primary', href: `#/avaria/${FAULTS[idx + 1].id}` }, 'Següent', icon('next')) : null)))));
  return () => lab.destroy();
}
