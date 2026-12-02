/** Quadern de laboratori: pràctiques desades, camps de l'informe i impressió A4 (PDF). */
import { h, icon, toast } from '../ui/dom.js';
import { intro, panel, modelNote } from './common.js';
import { store, save, exportAll, importAll } from '../state.js';
import { addNotebookEntry } from './notebook-store.js';
import { CircuitModel } from '../lab/model.js';
import { CircuitView } from '../lab/view.js';
import { fmt } from '../engine/format.js';
import { downloadText } from '../ui/files.js';

const FIELDS = [['objective', 'Objectiu'], ['hypothesis', 'Hipòtesi'], ['material', 'Material'], ['params', 'Paràmetres'], ['calculations', 'Càlculs'], ['results', 'Resultats'], ['observations', 'Observacions'], ['conclusions', 'Conclusions']];

function realSVG(circuit) {
  if (!circuit) return '';
  const host = h('div', { style: { position: 'absolute', left: '-9999px', width: '800px', height: '500px' } });
  document.body.append(host);
  const m = new CircuitModel(circuit);
  const v = new CircuitView(host, m, { mode: 'real', layers: { current: false } });
  const svg = v.exportSVG();
  v.destroy(); m.destroy(); host.remove();
  return svg;
}

export function notebookView(main, rest) {
  const nb = store.notebook;
  const listEl = h('div', { class: 'nb-list' });
  const editor = h('div', { class: 'nb-editor' });
  let cur = nb.entries.find((e) => e.id === rest[0]) || nb.entries[0] || null;
  const who = h('div', { class: 'nb-who' },
    h('label', {}, 'Nom (opcional, només en aquest dispositiu) ', (() => { const i = h('input', { type: 'text', value: nb.student || '', style: { width: '220px' } }); i.addEventListener('change', () => { nb.student = i.value; save(); }); return i; })()),
    h('label', {}, 'Grup ', (() => { const i = h('input', { type: 'text', value: nb.group || '', style: { width: '90px' } }); i.addEventListener('change', () => { nb.group = i.value; save(); }); return i; })()));
  function paintList() {
    listEl.replaceChildren(...(nb.entries.length ? nb.entries.map((e) => h('button', { class: `nb-item${e === cur ? ' sel' : ''}`, onclick: () => { cur = e; paintList(); paintEditor(); } }, h('b', {}, e.title || 'Sense títol'), h('small', {}, `${e.date} · ${e.source || 'Manual'}`))) : [h('p', { class: 'model-note' }, 'Encara no hi ha pràctiques. Desa un circuit des del laboratori o el taller amb «Desa al quadern», o crea\'n una de nova.')]));
  }
  function paintEditor() {
    editor.replaceChildren();
    if (!cur) return;
    const e = cur;
    const title = h('input', { type: 'text', value: e.title, class: 'nb-title', 'aria-label': 'Títol de la pràctica' });
    title.addEventListener('change', () => { e.title = title.value; save(); paintList(); });
    const date = h('input', { type: 'date', value: e.date, style: { width: 'auto' } });
    date.addEventListener('change', () => { e.date = date.value; save(); });
    const fields = FIELDS.map(([k, l]) => { const t = h('textarea', { rows: k === 'calculations' || k === 'conclusions' ? 4 : 2 }); t.value = e[k] || ''; t.addEventListener('change', () => { e[k] = t.value; save(); }); return h('label', { class: 'refl' }, h('span', {}, l), t); });
    const meas = e.measurements?.length ? h('table', { class: 'table' }, h('tr', {}, h('th', {}, 'Component'), h('th', {}, 'V (V)'), h('th', {}, 'I (A)'), h('th', {}, 'P (W)')),
      e.measurements.map((r) => h('tr', {}, h('td', {}, `${r.id} · ${r.name}`), h('td', { class: 'num' }, fmt(r.V, 2)), h('td', { class: 'num' }, fmt(r.I, 3)), h('td', { class: 'num' }, fmt(r.P, 3))))) : null;
    editor.append(
      h('div', { class: 'nb-head' }, title, date, h('span', { style: { flex: 1 } }),
        e.circuit ? h('a', { class: 'btn small', href: '#/laboratori', onclick: () => { store.circuits.__autosave = e.circuit; save(); } }, icon('circuit'), 'Obre al laboratori') : null,
        h('button', { class: 'btn small', onclick: () => printEntries([e]) }, icon('printer'), 'Imprimeix'),
        h('button', { class: 'btn small', onclick: () => { if (!confirm('Vols esborrar aquesta pràctica del quadern?')) return; nb.entries = nb.entries.filter((x) => x !== e); save(); cur = nb.entries[0] || null; paintList(); paintEditor(); } }, icon('trash'))),
      e.schematic ? h('div', { class: 'nb-fig' }, h('div', { class: 'eyebrow' }, 'Esquema elèctric'), h('div', { html: e.schematic })) : null,
      meas ? panel('Taula de mesures (generada automàticament)', meas) : null,
      h('div', { class: 'nb-fields' }, fields));
  }
  paintList(); paintEditor();
  main.append(h('div', { class: 'lesson view-enter' },
    intro('Quadern de laboratori', 'Les teves pràctiques, desades només en aquest navegador. Completa l\'informe i imprimeix-lo o desa\'l com a PDF per lliurar-lo a Google Classroom.'),
    who,
    h('div', { class: 'act-actions' },
      h('button', { class: 'btn primary', onclick: () => { cur = addNotebookEntry({ title: 'Pràctica nova', source: 'Manual' }); paintList(); paintEditor(); } }, icon('plus'), 'Pràctica nova'),
      h('button', { class: 'btn', onclick: () => (nb.entries.length ? printEntries(nb.entries) : toast('El quadern és buit')) }, icon('printer'), 'Imprimeix tot el quadern'),
      h('button', { class: 'btn', onclick: () => downloadText('electrolab-copia.json', JSON.stringify(exportAll()), 'application/json') }, icon('download'), 'Còpia de seguretat'),
      h('button', { class: 'btn', onclick: () => { const i = h('input', { type: 'file', accept: '.json' }); i.addEventListener('change', async () => { try { importAll(JSON.parse(await i.files[0].text())); toast('Dades recuperades'); paintList(); paintEditor(); } catch (err) { toast(err.message || 'Fitxer no vàlid'); } }); i.click(); } }, icon('upload'), 'Recupera una còpia')),
    h('div', { class: 'nb' }, listEl, editor),
    modelNote('Per lliurar-lo: «Imprimeix» → destinació «Desa com a PDF» → puja el PDF a la tasca de Classroom.')));
}

function printEntries(entries) {
  const nb = store.notebook;
  const w = window.open('', '_blank');
  if (!w) { toast('Permet les finestres emergents per imprimir'); return; }
  const esc = (s) => String(s || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\n/g, '<br>');
  const pages = entries.map((e) => `<section class="page">
    <header><div><b>ElectroLab</b> · Quadern de laboratori</div><div>${esc(nb.student) || 'Nom: ____________________'} · Grup: ${esc(nb.group) || '_____'} · ${esc(e.date)}</div></header>
    <h1>${esc(e.title)}</h1>
    ${FIELDS.slice(0, 3).map(([k, l]) => `<h2>${l}</h2><p>${esc(e[k]) || '<span class="blank"></span>'}</p>`).join('')}
    ${e.schematic ? `<h2>Esquema elèctric</h2><div class="fig">${e.schematic}</div>` : ''}
    ${e.circuit ? `<h2>Muntatge</h2><div class="fig">${realSVG(e.circuit)}</div>` : ''}
    ${e.measurements?.length ? `<h2>Mesures</h2><table><tr><th>Component</th><th>V (V)</th><th>I (A)</th><th>P (W)</th></tr>${e.measurements.map((r) => `<tr><td>${r.id} · ${r.name}</td><td>${fmt(r.V, 2)}</td><td>${fmt(r.I, 3)}</td><td>${fmt(r.P, 3)}</td></tr>`).join('')}</table>` : ''}
    ${FIELDS.slice(3).map(([k, l]) => `<h2>${l}</h2><p>${esc(e[k]) || '<span class="blank"></span>'}</p>`).join('')}
  </section>`).join('');
  w.document.write(`<!DOCTYPE html><html lang="ca"><head><meta charset="utf-8"><title>Quadern de laboratori</title><style>
    @page { size: A4; margin: 16mm; } body { font-family: system-ui, sans-serif; color: #111; font-size: 11pt; line-height: 1.45; }
    .page { page-break-after: always; } .page:last-child { page-break-after: auto; }
    header { display: flex; justify-content: space-between; font-size: 9pt; color: #555; border-bottom: 2px solid #5b4bc4; padding-bottom: 4px; margin-bottom: 10px; }
    h1 { font-size: 17pt; margin: 6px 0 10px; color: #3b2f8f; } h2 { font-size: 11.5pt; margin: 12px 0 4px; color: #5b4bc4; }
    p { margin: 0; } .blank { display: block; border-bottom: 1px dotted #999; height: 2.2em; }
    .fig svg { max-width: 100%; height: auto; max-height: 75mm; display: block; border: 1px solid #ddd; }
    table { border-collapse: collapse; width: 100%; font-size: 10pt; } td, th { border: 1px solid #999; padding: 4px 6px; text-align: center; } th { background: #eee; }
  </style></head><body>${pages}<script>onload=()=>setTimeout(()=>print(),300)<\/script></body></html>`);
  w.document.close();
}
