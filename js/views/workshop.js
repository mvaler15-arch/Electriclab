/** Taller virtual de muntatge: 15 pràctiques amb tres modalitats i comprovació automàtica. */
import { h, icon, toast } from '../ui/dom.js';
import { intro, panel, keyList, seg, modelNote } from './common.js';
import { PRACTICES, practiceById } from '../data/practices.js';
import { taskLab, guidedSteps } from '../widgets/tasklab.js';
import { validate } from '../engine/validate.js';
import { PARTS } from '../art/parts.js';
import { store, mark, save } from '../state.js';
import { setCrumb } from '../app.js';

const MODES = [['guiat', 'Muntatge guiat'], ['esquema', 'A partir d\'un esquema'], ['repte', 'A partir d\'un repte']];

export function workshopView(main, rest) {
  const p = practiceById(rest[0]);
  if (!p) return listView(main);
  return practiceView(main, p, rest[1] || 'guiat');
}

function listView(main) {
  const done = store.progress.practices || {};
  main.append(h('div', { class: 'lesson view-enter' },
    intro('Taller de muntatge', 'Pràctiques de dificultat progressiva basades en els muntatges dels apunts. La comprovació analitza les connexions i el funcionament elèctric, no la posició dels components.'),
    h('div', { class: 'practice-grid' }, PRACTICES.map((p, i) => h('a', { class: `practice-card${done[p.id] ? ' done' : ''}`, href: `#/taller/${p.id}` },
      h('span', { class: 'num' }, i + 1), h('b', {}, p.title), h('small', {}, p.goal),
      h('span', { class: 'meta' }, h('span', { class: 'lvl' }, '●'.repeat(p.level) + '○'.repeat(3 - p.level)), done[p.id] ? h('span', { class: 'ok-chip chip' }, 'Feta') : null)))),
    modelNote('Totes les pràctiques són muntatges de baixa tensió (piles). El resultat es pot desar al quadern de laboratori.')));
}

function practiceView(main, p, mode) {
  setCrumb('Taller de muntatge', p.title);
  const ref = p.ref();
  const material = { components: [...ref.components.map((c) => ({ ...c })), ...Object.entries(p.extra || {}).map(([id, [type, x, y, rot, props]]) => ({ id, type, x: x + 0, y: y + 200, rot, props: props || {}, state: {} }))], wires: [] };
  const matList = h('ul', { class: 'key-list' }, Object.entries(material.components.reduce((m, c) => { const n = PARTS[c.type].name; m[n] = (m[n] || 0) + 1; return m; }, {})).map(([n, k]) => h('li', {}, `${k} × ${n}`)), h('li', {}, 'Cables'));
  const modeSeg = seg({ options: MODES.map(([value, label]) => ({ value, label })), value: mode, onchange: (v) => { location.hash = `#/taller/${p.id}/${v}`; } });
  const answers = store.progress.practiceAnswers?.[p.id] || {};
  const qs = panel('Preguntes de reflexió', ...p.q.map((q, i) => h('label', { class: 'refl' }, h('span', {}, q), (() => { const t = h('textarea', { rows: 2 }); t.value = answers[i] || ''; t.addEventListener('change', () => { store.progress.practiceAnswers ||= {}; store.progress.practiceAnswers[p.id] = { ...(store.progress.practiceAnswers[p.id] || {}), [i]: t.value }; save(); }); return t; })())));
  const lab = taskLab({
    title: p.title, circuit: material,
    reference: mode === 'repte' ? null : ref,
    steps: mode === 'guiat' ? { list: guidedSteps(ref), goal: p.goal } : { goal: p.goal },
    extras: ['junction', ...(p.spec.kind === 'meter' ? [] : [])],
    side: [panel('Objectiu', h('p', {}, p.goal)), panel('Material', matList)],
    check: (m) => validate(m.circuit, p.spec),
    onCheck: (r) => { if (r.ok) { mark('practices', p.id); toast('Pràctica superada!'); } },
  });
  const idx = PRACTICES.indexOf(p);
  main.append(h('div', { class: 'lesson view-enter' },
    h('div', { class: 'lesson-intro' }, h('div', {}, h('div', { class: 'eyebrow' }, `Pràctica ${idx + 1} de ${PRACTICES.length}`), h('h2', {}, p.title)), h('div', { class: 'big-action' }, modeSeg.el)),
    lab.el, h('div', { class: 'sim-row', style: { marginTop: '14px' } }, qs,
      h('div', { class: 'side' }, panel('Consells', keyList(['Arrossega des d\'un born fins a un altre per posar un cable.', 'Toca un cable i prem «Treu» per eliminar-lo.', 'Amb «Punt d\'unió» pots fer branques.', 'Prova el circuit accionant els controls abans de comprovar-lo.'])),
        h('div', { class: 'act-actions' }, idx > 0 ? h('a', { class: 'btn', href: `#/taller/${PRACTICES[idx - 1].id}/${mode}` }, icon('prev'), 'Anterior') : null, h('a', { class: 'btn', href: '#/taller' }, 'Totes les pràctiques'), idx < PRACTICES.length - 1 ? h('a', { class: 'btn primary', href: `#/taller/${PRACTICES[idx + 1].id}/${mode}` }, 'Següent', icon('next')) : null)))));
  return () => lab.destroy();
}
