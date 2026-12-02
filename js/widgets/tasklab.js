/**
 * Mesa de treball per a pràctiques, reptes i avaries: material disponible, vista realista o
 * d'esquema, esquema de referència opcional, passos guiats i comprovació automàtica.
 */
import { h, icon, toast } from '../ui/dom.js';
import { CircuitModel } from '../lab/model.js';
import { CircuitView } from '../lab/view.js';
import { PARTS } from '../art/parts.js';
import { makeComponent } from '../engine/models.js';
import { seg } from '../ui/controls.js';
import { snap } from '../lab/geometry.js';
import { statusOf, issueText } from '../lab/messages.js';
import { store } from '../state.js';
import { addNotebookEntry } from '../views/notebook-store.js';
import { panel, keyList } from '../views/common.js';
import { reloadView } from '../app.js';

export function taskLab({ title, circuit, reference, steps, extras = ['junction'], onCheck, check, side = [], tools = [], schemFirst = false, editable = true }) {
  const model = new CircuitModel(circuit);
  let mode = schemFirst ? 'schem' : 'real';
  const host = h('div', { class: 'canvas sim-stage mat', style: { height: '480px', flex: 'none' } });
  let view = null;
  const build = () => {
    view?.destroy();
    host.className = `canvas sim-stage ${mode === 'real' ? 'mat' : 'paper'}`;
    view = new CircuitView(host, model, { mode, editable, padding: 70, alt: store.settings.alt, layers: { current: true, labels: true } });
  };
  build();
  const modeSeg = seg({ options: [{ value: 'real', label: 'Muntatge real' }, { value: 'schem', label: 'Esquema' }], value: mode, onchange: (v) => { mode = v; build(); } });
  const status = h('span', { class: 'status-pill off' });
  const issues = h('div', { class: 'issues' });
  const fb = h('div', { class: 'task-fb', role: 'status', 'aria-live': 'polite' });
  const pal = h('div', { class: 'mini-pal' }, extras.map((t) => {
    const b = h('button', { class: 'btn small', title: `Afegeix ${PARTS[t].name}` }, icon('plus'), PARTS[t].name);
    b.addEventListener('click', () => {
      const [x, y, w, hh] = view.vb || [0, 0, 0, 0];
      model.checkpoint();
      const c = model.addComponent(t, snap(x + w * 0.5), snap(y + hh * 0.82));
      model.select(c.id); model.changed();
    });
    return b;
  }));
  const del = h('button', { class: 'btn small', onclick: () => { const ids = [...model.selected]; if (!ids.length) { toast('Selecciona un cable o un element afegit'); return; } const keep = ids.filter((id) => model.circuit.wires.some((w) => w.id === id) || (model.comp(id) && extras.includes(model.comp(id).type))); if (!keep.length) { toast('Només pots treure cables i elements afegits'); return; } model.checkpoint(); model.remove(keep); model.changed(); } }, icon('trash'), 'Treu');
  const undo = h('button', { class: 'icon-btn', title: 'Desfés', 'aria-label': 'Desfés', onclick: () => model.undo() }, icon('undo'));
  const rot = h('button', { class: 'icon-btn', title: 'Gira el component seleccionat', 'aria-label': 'Gira', onclick: () => { const id = [...model.selected].find((x) => model.comp(x)); if (!id) return; model.checkpoint(); const c = model.comp(id); c.rot = ((c.rot || 0) + 90) % 360; model.changed(); } }, icon('rotate'));
  const checkB = h('button', { class: 'btn primary', onclick: () => { const r = check(model); fb.className = `task-fb ${r.ok ? 'ok' : 'ko'}`; fb.innerHTML = r.ok ? `<b>Correcte!</b> ${r.msg || 'El circuit funciona com es demanava.'}` : `<b>Encara no.</b> ${r.msg}`; onCheck?.(r, model); } }, icon('check'), 'Comprova');
  const resetB = h('button', { class: 'btn', title: 'Torna a començar l\'activitat des del principi', onclick: () => { reloadView(); toast('Activitat reiniciada'); } }, icon('reset'), 'Reinicia l\'activitat');
  const saveB = h('button', { class: 'btn', onclick: () => {
    const sv = h('div', { style: { position: 'absolute', left: '-9999px', width: '800px', height: '600px' } }); document.body.append(sv);
    const v = new CircuitView(sv, model, { mode: 'schem', layers: { current: false } }); const svg = v.exportSVG(); v.destroy(); sv.remove();
    addNotebookEntry({ title, source: 'Taller', circuit: model.toJSON({ title }), schematic: svg, objective: steps?.goal || '' });
    toast('Desat al quadern');
  } }, icon('notebook'), 'Desa al quadern');
  const refBox = reference ? h('div', { class: 'ref-box' }) : null;
  let refModel = null; let refView = null;
  if (reference) {
    refModel = new CircuitModel(reference);
    setTimeout(() => { refView = new CircuitView(refBox, refModel, { mode: 'schem', padding: 30, interactive: true, selectable: false, layers: { current: false, labels: true }, alt: store.settings.alt }); }, 0);
  }
  const stepsEl = steps?.list ? h('ol', { class: 'guide' }) : null;
  function paint() {
    const r = model.result;
    const [t, k] = statusOf(r); status.textContent = t; status.className = `status-pill ${k}`;
    issues.replaceChildren(...(r.issues || []).slice(0, 2).map((i) => { const [txt, kind] = issueText(model, i); return h('span', { class: `issue ${kind === 'warn' ? 'warn' : ''}` }, txt); }));
    if (stepsEl) {
      let first = true;
      stepsEl.replaceChildren(...steps.list.map((s) => { const done = s.done(model); const cls = done ? 'done' : first ? 'cur' : ''; if (!done) first = false; return h('li', { class: cls, html: s.text }); }));
    }
  }
  const unsub = model.on((k) => { if (k === 'solve') paint(); });
  paint();
  const el = h('div', { class: 'task' },
    h('div', { class: 'task-side' }, ...side, refBox ? panel('Esquema de referència', refBox) : null, stepsEl ? panel('Passos', stepsEl) : null),
    h('div', { class: 'task-main' }, h('div', { class: 'sim' },
      h('div', { class: 'toolbar' }, modeSeg.el, h('span', { class: 'sep' }), undo, rot, del, h('span', { class: 'sep' }), pal, h('span', { style: { flex: 1 } }), ...tools),
      host, h('div', { class: 'results-bar' }, status, issues)),
    h('div', { class: 'task-actions' }, checkB, resetB, saveB), fb));
  return { el, model, fb, destroy() { unsub(); view?.destroy(); refView?.destroy(); model.destroy(); refModel?.destroy(); } };
}

/** Passos guiats a partir dels cables del muntatge de referència (comprova connexions elèctriques, no posicions). */
export function guidedSteps(ref) {
  const name = (e) => `<b>${e.c}</b> (born ${({ pos: '+', neg: '−', a: 'A', b: 'B', k: '−', com: 'COM', n: 'unió' })[e.t] || e.t})`;
  return ref.wires.map((w) => ({ text: `Connecta ${name(w.a)} amb ${name(w.b)}.`, done: (m) => sameNode(m.circuit, w.a, w.b) }));
}
export function sameNode(circuit, a, b) {
  const key = (e) => `${e.c}:${e.t}`;
  const adj = new Map();
  for (const w of circuit.wires) { const x = key(w.a); const y = key(w.b); (adj.get(x) || adj.set(x, []).get(x)).push(y); (adj.get(y) || adj.set(y, []).get(y)).push(x); }
  const target = key(b); const seen = new Set([key(a)]); const st = [key(a)];
  while (st.length) { const n = st.pop(); if (n === target) return true; for (const m of adj.get(n) || []) if (!seen.has(m)) { seen.add(m); st.push(m); } }
  return false;
}
