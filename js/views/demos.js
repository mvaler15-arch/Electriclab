/** Demostracions per a l'aula: reproducció, passos, velocitat, etiquetes, fletxes i pantalla completa. */
import { h, icon, toast } from '../ui/dom.js';
import { intro, predict, seg } from './common.js';
import { DEMOS } from '../data/demos.js';
import { CircuitModel } from '../lab/model.js';
import { CircuitView } from '../lab/view.js';
import { presetById } from '../data/circuits.js';
import { store, mark } from '../state.js';
import { setCrumb, togglePresent } from '../app.js';

export function demosView(main, rest) {
  const d = DEMOS.find((x) => x.id === rest[0]);
  if (!d) return list(main);
  return player(main, d);
}

function list(main) {
  const done = store.progress.demos || {};
  const groups = [...new Set(DEMOS.map((d) => d.g))];
  main.append(h('div', { class: 'lesson view-enter' }, intro('Demostracions', `${DEMOS.length} demostracions generades amb els models interactius de l'aplicació, pensades per projectar-les a la pissarra digital.`),
    ...groups.flatMap((g) => [h('div', { class: 'demo-group-title' }, g), h('div', { class: 'demo-grid' }, DEMOS.filter((d) => d.g === g).map((d) => h('a', { class: 'demo-card', href: `#/demostracions/${d.id}` },
      h('span', { class: 'num' }, `${DEMOS.indexOf(d) + 1}`), h('b', {}, d.t), h('span', { class: 'meta' }, h('span', {}, `${d.steps.length} passos`), done[d.id] ? h('span', { class: 'done' }, '✓ vista') : null))))])));
}

function player(main, d) {
  setCrumb('Demostracions', d.t);
  let step = 0; let playing = false; let speed = 1; let timer = null;
  const stage = h('div', { class: 'demo-stage' });
  const text = h('div', { class: 'demo-step-text', 'aria-live': 'polite' });
  const dots = h('div', { class: 'step-dots' });
  let model = null; let view = null; let secCleanup = null;
  const labelsBtn = h('button', { class: 'btn small', 'aria-pressed': 'true' }, icon('tag'), 'Etiquetes');
  const arrowsBtn = h('button', { class: 'btn small', 'aria-pressed': 'true' }, 'Fletxes de corrent');
  async function build() {
    secCleanup?.(); view?.destroy(); model?.destroy(); view = null; model = null;
    stage.replaceChildren();
    if (d.kind === 'circuit') {
      model = new CircuitModel(presetById(d.preset).make());
      d.init?.(model); model.update();
      const host = h('div', { class: 'sim-stage mat demo-canvas' });
      stage.append(host);
      view = new CircuitView(host, model, { mode: 'real', padding: 50, layers: { current: true, labels: true, ...(d.layers || {}) }, zoomable: true });
      stage.append(h('div', { class: 'demo-modebar' }, seg({ options: [{ value: 'real', label: 'Realista' }, { value: 'schem', label: 'Esquema' }], value: 'real', onchange: (v) => { view.setMode(v); host.className = `sim-stage ${v === 'real' ? 'mat' : 'paper'} demo-canvas`; } }).el));
    } else {
      const [b, sec, sub] = d.sec;
      const mod = await import(`./${b}.js`);
      const wrap = h('div', { class: 'demo-section' });
      stage.append(wrap);
      const r = mod.sections[sec](wrap, { add: () => {}, rest: sub ? [sub] : [] });
      secCleanup = typeof r === 'function' ? r : null;
      labelsBtn.hidden = true; arrowsBtn.hidden = true;
    }
    go(0);
  }
  function go(i) {
    step = Math.max(0, Math.min(d.steps.length - 1, i));
    const s = d.steps[step];
    const [txt, act] = Array.isArray(s) ? s : [s, null];
    text.innerHTML = txt;
    if (act && model) {
      if (step === 0) { /* reinicia l'estat */ }
      act(model, view);
    }
    dots.replaceChildren(...d.steps.map((_, j) => h('button', { class: j < step ? 'done' : j === step ? 'cur' : '', 'aria-label': `Pas ${j + 1}`, onclick: () => { pause(); go(j); } })));
    if (step === d.steps.length - 1) { mark('demos', d.id); if (playing) pause(); }
  }
  function play() { playing = true; playB.replaceChildren(icon('pause'), 'Pausa'); tick(); }
  function pause() { playing = false; clearTimeout(timer); playB.replaceChildren(icon('play'), 'Reprodueix'); }
  function tick() { clearTimeout(timer); timer = setTimeout(() => { if (!playing) return; if (step < d.steps.length - 1) { go(step + 1); tick(); } else pause(); }, 4000 / speed); }
  const playB = h('button', { class: 'btn primary', onclick: () => (playing ? pause() : play()) }, icon('play'), 'Reprodueix');
  const prev = h('button', { class: 'btn', onclick: () => { pause(); go(step - 1); } }, icon('prev'), 'Enrere');
  const next = h('button', { class: 'btn', onclick: () => { pause(); go(step + 1); } }, 'Endavant', icon('next'));
  const reset = h('button', { class: 'btn ghost', onclick: () => { pause(); build(); } }, icon('reset'), 'Reinicia');
  const spd = h('select', { 'aria-label': 'Velocitat', style: { width: 'auto' } }, [['0.5', '0,5×'], ['1', '1×'], ['2', '2×']].map(([v, t]) => h('option', { value: v, selected: v === '1' || null }, t)));
  spd.addEventListener('change', () => { speed = +spd.value; if (playing) tick(); });
  labelsBtn.addEventListener('click', () => { const on = labelsBtn.getAttribute('aria-pressed') !== 'true'; labelsBtn.setAttribute('aria-pressed', String(on)); view?.setLayers({ labels: on }); });
  arrowsBtn.addEventListener('click', () => { const on = arrowsBtn.getAttribute('aria-pressed') !== 'true'; arrowsBtn.setAttribute('aria-pressed', String(on)); view?.setLayers({ current: on }); });
  const fs = h('button', { class: 'btn small', onclick: togglePresent }, icon('expand'), 'Pantalla completa');
  const onKey = (e) => { if (e.target.closest('input, textarea, select')) return; if (e.key === 'ArrowRight' || e.key === 'PageDown') { pause(); go(step + 1); } if (e.key === 'ArrowLeft' || e.key === 'PageUp') { pause(); go(step - 1); } };
  document.addEventListener('keydown', onKey);
  const idx = DEMOS.indexOf(d);
  main.append(h('div', { class: 'demo-player2 view-enter' },
    h('div', { class: 'demo-top' }, h('a', { class: 'icon-btn', href: '#/demostracions', 'aria-label': 'Totes les demostracions' }, icon('prev')), h('h1', {}, `${idx + 1}. ${d.t}`), h('span', { style: { flex: 1 } }), labelsBtn, arrowsBtn, fs),
    h('div', { class: 'demo-body2' }, stage, h('aside', { class: 'demo-side' }, dots, text, d.q ? h('div', { style: { marginTop: '16px' } }, predict({ id: `demo-${d.id}`, q: d.q[0], options: d.q[1], correct: d.q[2], explain: 'Comprova-ho a la simulació.' })) : null,
      h('p', { class: 'model-note' }, d.kind === 'section' ? 'Pots manipular la simulació mentre expliques. Fletxes del teclat: pas anterior/següent.' : 'Els passos accionen el circuit automàticament; també el pots manipular.'))),
    h('div', { class: 'demo-controls' }, prev, playB, next, reset, h('label', {}, 'Velocitat ', spd), h('span', { class: 'spacer' }),
      idx > 0 ? h('a', { class: 'btn small', href: `#/demostracions/${DEMOS[idx - 1].id}` }, 'Demostració anterior') : null,
      idx < DEMOS.length - 1 ? h('a', { class: 'btn small', href: `#/demostracions/${DEMOS[idx + 1].id}` }, 'Següent demostració') : null)));
  build();
  return () => { pause(); document.removeEventListener('keydown', onKey); secCleanup?.(); view?.destroy(); model?.destroy(); };
}
