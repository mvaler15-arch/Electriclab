/**
 * Laboratori lliure de circuits: biblioteca de components, espai de treball (realista, esquema o dual),
 * inspector de propietats i resultats. Fa servir el mateix motor i la mateixa vista que la resta de l'aplicació.
 */
import { h, icon, toast, clear } from '../ui/dom.js';
import { CircuitModel, validateImport } from '../lab/model.js';
import { CircuitView, WIRE_COLORS } from '../lab/view.js';
import { PARTS } from '../art/parts.js';
import { MODELS, LED_COLORS, makeComponent, nominalPower, flipPart } from '../engine/models.js';
import { fmt, fmtU, parseNum } from '../engine/format.js';
import { snap, GRID } from '../lab/geometry.js';
import { PRESETS, presetById } from '../data/circuits.js';
import { store, save, setSetting } from '../state.js';
import { statusOf, issueText, eventText } from '../lab/messages.js';
import { seg } from '../ui/controls.js';
import { addNotebookEntry } from './notebook-store.js';
import { downloadText, downloadSVGasPNG, encodeShare, decodeShare } from '../ui/files.js';

const PALETTE = [
  ['Generadors', ['battery', 'supply', 'solar', 'lemon']],
  ['Receptors', ['lamp', 'led', 'resistor', 'motor', 'buzzer']],
  ['Control', ['switch', 'pushNO', 'pushNC', 'changeover', 'crossover']],
  ['Protecció', ['fuse', 'breaker']],
  ['Mesura', ['ammeter', 'voltmeter', 'ohmmeter']],
  ['Connexió', ['junction']],
];

const LAYER_DEFS = [
  ['current', 'Corrent (sentit convencional)'], ['electrons', 'Moviment dels electrons'], ['values', 'Valors (V i I)'],
  ['voltage', 'Tensions (potencial de cada punt)'], ['power', 'Potències'], ['nodes', 'Nusos i branques'], ['labels', 'Noms dels components'],
];

function thumb(type, mode) {
  const c = makeComponent(type, 'x');
  const P = PARTS[type];
  const [x, y, w, hh] = P.hit;
  const art = mode === 'real' ? P.real(c, {}, {}) : `<g class="symg">${P.symbol(c, {}, { alt: store.settings.alt })}</g>`;
  return `<svg viewBox="${x - 4} ${y - 4} ${w + 8} ${hh + 8}" aria-hidden="true">${art}</svg>`;
}

export function labView(main, rest, query) {
  // Circuit inicial: enllaç compartit, circuit preparat, últim treball o buit
  let initial = null; let title = 'Circuit sense títol';
  if (query.c) {
    const d = decodeShare(query.c);
    const v = d && validateImport(d);
    if (v?.ok) { initial = v.circuit; title = d.title || 'Circuit compartit'; } else toast('L\'enllaç no conté un circuit vàlid');
  } else if (query.p && presetById(query.p)) {
    const p = presetById(query.p); initial = p.make(); title = p.title;
  } else if (store.circuits.__autosave) {
    const v = validateImport(store.circuits.__autosave);
    if (v.ok) { initial = v.circuit; title = store.circuits.__autosave.title || title; }
  }
  if (!initial) { initial = presetById('switch').make(); title = 'Bombeta amb interruptor'; }

  const model = new CircuitModel(initial);
  let mode = query.v || (store.settings.labMode || 'real');
  const layers = { current: true, electrons: false, values: false, voltage: false, power: false, nodes: false, labels: true, ...(store.settings.labLayers || {}) };
  let views = [];

  /* ---------- Estructura ---------- */
  const palette = h('aside', { class: 'palette', 'aria-label': 'Biblioteca de components' });
  const split = h('div', { class: 'canvas-split' });
  const statusEl = h('span', { class: 'status-pill off', role: 'status', 'aria-live': 'polite' });
  const issuesEl = h('div', { class: 'issues' });
  const results = h('div', { class: 'results-bar' }, statusEl, issuesEl);
  const inspector = h('aside', { class: 'inspector', 'aria-label': 'Propietats' });
  const titleIn = h('input', { type: 'text', value: title, 'aria-label': 'Títol del circuit', style: { width: '190px', padding: '5px 8px' } });

  const tbtn = (ic, label, fn, extra = {}) => h('button', { class: 'icon-btn', title: label, 'aria-label': label, onclick: fn, ...extra }, icon(ic));
  const viewSeg = seg({
    options: [{ value: 'real', label: 'Realista' }, { value: 'schem', label: 'Esquema' }, { value: 'dual', label: 'Dual' }], value: mode, label: 'Vista',
    onchange: (v) => { mode = v; setSetting('labMode', v); buildViews(); },
  });
  const presetSel = h('select', { 'aria-label': 'Circuits preparats', style: { width: 'auto' } },
    h('option', { value: '' }, 'Circuits preparats…'),
    ...[...new Set(PRESETS.map((p) => p.group))].map((g) => h('optgroup', { label: g }, PRESETS.filter((p) => p.group === g).map((p) => h('option', { value: p.id }, p.title)))));
  presetSel.addEventListener('change', () => {
    const p = presetById(presetSel.value);
    presetSel.value = '';
    if (!p) return;
    loadCircuit(p.make(), p.title);
    toast(`Circuit carregat: ${p.title}`);
  });
  const layersBtn = h('button', { class: 'btn small', 'aria-haspopup': 'true' }, icon('layers'), 'Capes');
  const layersMenu = h('div', { class: 'menu-pop', hidden: true, role: 'menu' }, LAYER_DEFS.map(([k, t]) => {
    const cb = h('input', { type: 'checkbox' }); cb.checked = !!layers[k];
    cb.addEventListener('change', () => { layers[k] = cb.checked; setSetting('labLayers', { ...layers }); views.forEach((v) => v.setLayers({ [k]: cb.checked })); });
    return h('label', { class: 'toggle' }, cb, t);
  }), h('label', { class: 'toggle' }, (() => {
    const cb = h('input', { type: 'checkbox' }); cb.checked = store.settings.alt;
    cb.addEventListener('change', () => { store.settings.alt = cb.checked; save(); views.forEach((v) => v.setAlt(cb.checked)); buildPalette(); });
    return cb;
  })(), 'Símbols no normalitzats (apunts)'), h('p', { class: 'model-note' }, 'La velocitat dels marcadors de corrent és una representació didàctica: com més ràpids, més intensitat.'));
  layersBtn.addEventListener('click', (e) => { e.stopPropagation(); layersMenu.hidden = !layersMenu.hidden; });
  const closeMenus = (e) => { if (!e.target.closest('.menu-pop') && !e.target.closest('[aria-haspopup]')) { layersMenu.hidden = true; fileMenu.hidden = true; } };
  document.addEventListener('click', closeMenus);

  const fileBtn = h('button', { class: 'btn small', 'aria-haspopup': 'true' }, icon('save'), 'Fitxer');
  const fileMenu = h('div', { class: 'menu-pop', hidden: true, role: 'menu' },
    h('button', { onclick: () => newCircuit() }, icon('plus'), 'Circuit nou'),
    h('button', { onclick: () => saveLocal() }, icon('save'), 'Desa al navegador'),
    h('button', { onclick: () => openLocal() }, icon('upload'), 'Obre un circuit desat'),
    h('hr'),
    h('button', { onclick: () => exportJSON() }, icon('download'), 'Exporta (.json)'),
    h('button', { onclick: () => importJSON() }, icon('upload'), 'Importa (.json)'),
    h('button', { onclick: () => exportImage('svg') }, icon('download'), 'Esquema en SVG'),
    h('button', { onclick: () => exportImage('png') }, icon('download'), 'Esquema en PNG'),
    h('button', { onclick: () => printView() }, icon('printer'), 'Vista d\'impressió'),
    h('button', { onclick: () => shareLink() }, icon('link'), 'Copia un enllaç per compartir'),
    h('hr'),
    h('button', { onclick: () => toNotebook() }, icon('notebook'), 'Desa al quadern'));
  fileBtn.addEventListener('click', (e) => { e.stopPropagation(); fileMenu.hidden = !fileMenu.hidden; });

  const toolbar = h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Eines' },
    viewSeg.el, h('span', { class: 'sep' }),
    tbtn('undo', 'Desfés (Ctrl+Z)', () => { if (model.undo()) refit(false); }),
    tbtn('redo', 'Refés (Ctrl+Y)', () => { if (model.redo()) refit(false); }),
    tbtn('rotate', 'Gira (R)', rotateSel),
    tbtn('copy', 'Duplica (Ctrl+D)', duplicateSel),
    tbtn('trash', 'Esborra (Supr)', deleteSel),
    tbtn('reset', 'Comença de nou: buida la mesa (es pot desfer)', () => { newCircuit(); toast('Mesa buida. Pots desfer-ho amb Desfés.'); }),
    h('span', { class: 'sep' }),
    tbtn('plus', 'Apropa', () => views.forEach((v) => v.zoomBy(1.2))),
    tbtn('minus', 'Allunya', () => views.forEach((v) => v.zoomBy(1 / 1.2))),
    tbtn('fit', 'Ajusta a la pantalla', () => refit(true)),
    h('span', { class: 'sep' }),
    h('span', { style: { position: 'relative' } }, layersBtn, layersMenu),
    h('span', { style: { position: 'relative' } }, fileBtn, fileMenu),
    presetSel,
    h('span', { style: { flex: 1 } }),
    titleIn,
    tbtn('notebook', 'Desa al quadern', toNotebook),
    tbtn('question', 'Ajuda', () => coach(0)));

  const work = h('section', { class: 'workarea' }, toolbar, h('div', { style: { position: 'relative', flex: 1, display: 'flex', minHeight: 0 } }, split), results);
  const root = h('div', { class: 'labx view-enter' }, palette, work, inspector);
  main.append(root);

  /* ---------- Biblioteca ---------- */
  function buildPalette() {
    clear(palette);
    const m = mode === 'schem' ? 'schem' : 'real';
    for (const [g, types] of PALETTE) {
      palette.append(h('h4', {}, g), h('div', { class: 'pal-grid' }, types.map((t) => {
        const it = h('div', { class: 'pal-item', role: 'button', tabindex: 0, 'aria-label': `Afegeix ${PARTS[t].name}`, html: thumb(t, m) });
        it.append(h('span', {}, PARTS[t].name));
        it.addEventListener('pointerdown', (e) => startPaletteDrag(e, t, it));
        it.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); placeAtCenter(t); } });
        return it;
      })));
    }
    palette.append(h('p', { class: 'model-note' }, 'Arrossega un component a l\'espai de treball (o toca\'l per afegir-lo al centre). Per connectar, arrossega des d\'un born fins a un altre, o toca els dos borns un darrere l\'altre.'));
  }

  function startPaletteDrag(e, type, it) {
    e.preventDefault();
    const ghost = h('div', { class: 'drag-ghost', html: thumb(type, mode === 'schem' ? 'schem' : 'real'), style: { width: '90px', left: `${e.clientX}px`, top: `${e.clientY}px` } });
    let moved = false;
    const sx = e.clientX; const sy = e.clientY;
    const move = (ev) => {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6 && !moved) { moved = true; document.body.append(ghost); }
      ghost.style.left = `${ev.clientX}px`; ghost.style.top = `${ev.clientY}px`;
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      ghost.remove();
      if (!moved) { placeAtCenter(type); return; }
      const target = document.elementFromPoint(ev.clientX, ev.clientY);
      const v = views.find((vv) => vv.host.contains(target));
      if (!v) return;
      const [x, y] = v.toLocal(ev);
      place(type, snap(x), snap(y));
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  }

  function place(type, x, y) {
    model.checkpoint();
    // Evita posar-lo exactament damunt d'un altre
    while (model.circuit.components.some((c) => Math.abs(c.x - x) < 60 && Math.abs(c.y - y) < 40)) y += GRID * 4;
    const c = model.addComponent(type, x, y);
    model.select(c.id);
    model.changed();
  }
  function placeAtCenter(type) {
    const v = views[0];
    const [x, y, w, hh] = v.vb || [0, 0, 0, 0];
    place(type, snap(x + w / 2), snap(y + hh / 2));
  }

  /* ---------- Vistes ---------- */
  function buildViews() {
    views.forEach((v) => v.destroy());
    views = [];
    clear(split);
    split.classList.toggle('dual', mode === 'dual');
    const modes = mode === 'dual' ? ['real', 'schem'] : [mode];
    for (const m of modes) {
      const host = h('div', { class: `canvas sim-stage ${m === 'real' ? 'mat' : 'paper'}` }, h('div', { class: 'canvas-tag' }, m === 'real' ? 'Muntatge real' : 'Esquema elèctric'));
      split.append(host);
      views.push(new CircuitView(host, model, {
        mode: m, editable: true, layers, padding: 80, alt: store.settings.alt,
        onPending: (pnd) => { if (pnd) toast('Ara toca el born on vols acabar el cable'); },
      }));
    }
    buildPalette();
  }
  function refit(all) { views.forEach((v) => (all ? v.fit() : v.render())); }

  /* ---------- Edició ---------- */
  function rotateSel() {
    const ids = [...model.selected].filter((id) => model.comp(id));
    if (!ids.length) return toast('Selecciona un component per girar-lo');
    model.checkpoint();
    ids.forEach((id) => { const c = model.comp(id); c.rot = ((c.rot || 0) + 90) % 360; });
    model.changed();
  }
  function duplicateSel() {
    const ids = [...model.selected].filter((id) => model.comp(id));
    if (!ids.length) return;
    model.checkpoint();
    const map = new Map();
    const created = ids.map((id) => {
      const c = model.comp(id);
      const n = model.addComponent(c.type, c.x + GRID * 3, c.y + GRID * 3, { ...c.props }, { rot: c.rot });
      map.set(id, n.id);
      return n.id;
    });
    // També duplica els cables interns de la selecció
    for (const w of [...model.circuit.wires]) if (map.has(w.a.c) && map.has(w.b.c)) model.addWire({ c: map.get(w.a.c), t: w.a.t }, { c: map.get(w.b.c), t: w.b.t });
    model.select(created);
    model.changed();
  }
  function deleteSel() {
    if (!model.selected.size) return;
    model.checkpoint();
    model.remove([...model.selected]);
    model.changed();
  }

  const onKey = (e) => {
    if (e.target.closest('input, textarea, select')) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (e.shiftKey) model.redo(); else model.undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); model.redo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); duplicateSel(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'a') { e.preventDefault(); model.select(model.circuit.components.map((c) => c.id)); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { if (model.selected.size) { e.preventDefault(); deleteSel(); } return; }
    if (k === 'r' && !e.ctrlKey) { rotateSel(); return; }
    if (e.key.startsWith('Arrow') && model.selected.size && e.altKey) {
      e.preventDefault();
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      model.checkpoint();
      [...model.selected].forEach((id) => { const c = model.comp(id); if (c) { c.x += d[0] * GRID; c.y += d[1] * GRID; } });
      model.changed();
    }
  };
  document.addEventListener('keydown', onKey);

  /* ---------- Inspector ---------- */
  function numField(label, value, unit, onCommit, { min = 0, max = 1e6, step = 0.1 } = {}) {
    const inp = h('input', { type: 'text', inputmode: 'decimal', value: String(value).replace('.', ','), class: 'num-input', 'aria-label': label });
    inp.addEventListener('change', () => {
      const v = parseNum(inp.value);
      if (!Number.isFinite(v) || v < min || v > max) { toast(`Valor entre ${fmt(min, 3)} i ${fmt(max, 0)} ${unit}`); inp.value = String(value).replace('.', ','); return; }
      model.checkpoint(); onCommit(v); model.changed();
    });
    return h('div', { class: 'field' }, h('div', { class: 'field-head' }, h('label', {}, label), h('span', { class: 'num-wrap' }, inp, h('span', { class: 'num-unit' }, unit))));
  }
  function choice(label, options, value, onChange) {
    const sel = h('select', { 'aria-label': label }, options.map(([v, t]) => h('option', { value: v, selected: v === value }, t)));
    sel.addEventListener('change', () => { model.checkpoint(); onChange(sel.value); model.changed(); });
    return h('div', { class: 'field' }, h('div', { class: 'field-head' }, h('label', {}, label)), sel);
  }

  function renderInspector() {
    clear(inspector);
    const res = model.result;
    const sel = [...model.selected];
    if (sel.length === 1 && model.comp(sel[0])) return compInspector(model.comp(sel[0]), res);
    if (sel.length === 1) {
      const w = model.circuit.wires.find((x) => x.id === sel[0]);
      if (w) return wireInspector(w, res);
    }
    // Resum del circuit
    const sources = model.circuit.components.filter((c) => ['battery', 'supply', 'solar', 'lemon'].includes(c.type));
    inspector.append(h('h3', {}, 'Circuit'));
    const kv = [];
    kv.push(['Components', model.circuit.components.filter((c) => c.type !== 'junction').length]);
    kv.push(['Cables', model.circuit.wires.length]);
    if (res && res.status !== 'empty') {
      sources.forEach((s) => { const r = res.comp[s.id]; kv.push([`${s.id}: tensió`, fmtU(r.V, 'V')]); kv.push([`${s.id}: intensitat`, fmtU(Math.abs(r.I), 'A')]); kv.push([`${s.id}: potència`, fmtU(Math.abs(r.P), 'W')]); });
      if (sources.length === 1 && res.status === 'closed') {
        const r = res.comp[sources[0].id];
        if (Math.abs(r.I) > 1e-9) kv.push(['Resistència equivalent', fmtU(r.V / r.I, 'Ω')]);
      }
      kv.push(['Potència absorbida', fmtU(res.totalPowerAbsorbed, 'W')]);
    }
    inspector.append(h('dl', { class: 'kv' }, kv.flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])));
    if (res?.mode === 'real') inspector.append(h('p', { class: 'model-note' }, 'Amb curtcircuit, els valors es calculen amb resistències internes realistes perquè el model ideal donaria una intensitat infinita.'));
    inspector.append(h('h3', {}, 'Com es fa?'), h('ul', { class: 'key-list' },
      h('li', {}, 'Arrossega components des de l\'esquerra.'),
      h('li', {}, 'Uneix els borns (els cercles) arrossegant d\'un a l\'altre.'),
      h('li', {}, 'Toca un interruptor per accionar-lo; mantén premut un polsador.'),
      h('li', {}, 'Toca una bombeta per desenroscar-la o tornar-la a enroscar.'),
      h('li', {}, 'Doble clic en un cable: hi afegeix un punt d\'unió per fer una branca.'),
      h('li', {}, 'Mou una selecció amb Alt + fletxes; R gira; Supr esborra.'),
      h('li', {}, 'Majúscules + arrossegar: selecciona diversos components.')));
  }

  function compInspector(c, res) {
    const P = PARTS[c.type];
    const r = res?.comp[c.id];
    inspector.append(h('div', { class: 'insp-head', html: `${thumb(c.type, mode === 'schem' ? 'schem' : 'real')}` }));
    inspector.querySelector('.insp-head').append(h('div', {}, h('b', {}, `${P.name} · ${c.id}`), h('small', { class: `fam-chip fam-${P.family}` }, famName(P.family))));
    // Accions
    const actions = h('div', { class: 'row', style: { display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '8px 0' } });
    if (P.interactive === 'toggle') actions.append(h('button', { class: 'btn small', onclick: () => model.operate(c.id) }, 'Acciona'));
    if (P.interactive === 'momentary') {
      const b = h('button', { class: 'btn small' }, 'Mantén premut');
      b.addEventListener('pointerdown', () => model.press(c.id, true));
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, () => model.press(c.id, false)));
      actions.append(b);
    }
    if (c.type === 'fuse' && c.state.blown) actions.append(h('button', { class: 'btn small primary', onclick: () => model.operate(c.id) }, 'Substitueix el fusible'));
    if (c.type === 'breaker') actions.append(h('button', { class: 'btn small', onclick: () => model.operate(c.id) }, c.state.on ? 'Desconnecta' : 'Rearma'));
    if (c.type === 'lamp' && !c.state.burnt) actions.append(h('button', { class: 'btn small', onclick: () => model.operate(c.id) }, c.state.unscrewed ? 'Enrosca la bombeta' : 'Desenrosca la bombeta'));
    if ((c.type === 'lamp' || c.type === 'led') && c.state.burnt) actions.append(h('button', { class: 'btn small primary', onclick: () => model.operate(c.id) }, 'Canvia per un de nou'));
    if (MODELS[c.type].polarized) actions.append(h('button', { class: 'btn small', onclick: () => { model.checkpoint(); flipPart(model.circuit, c); model.changed(); } }, 'Inverteix la polaritat'));
    actions.append(h('button', { class: 'btn small', onclick: rotateSel }, icon('rotate'), 'Gira'));
    actions.append(h('button', { class: 'btn small', onclick: deleteSel }, icon('trash'), 'Esborra'));
    inspector.append(actions);
    // Propietats
    inspector.append(h('h3', {}, 'Propietats'));
    const pr = c.props;
    const props = [];
    switch (c.type) {
      case 'battery': props.push(choice('Tipus de pila', [['1.5', 'Pila 1,5 V (AA)'], ['4.5', 'Pila de petaca 4,5 V'], ['9', 'Pila 9 V'], ['12', 'Bateria 12 V']], String(pr.V), (v) => { pr.V = +v; }));
        if (store.settings.level === 'avancat') props.push(numField('Resistència interna (avançat)', pr.r || 0, 'Ω', (v) => { pr.r = v; }, { min: 0, max: 100 }), h('p', { class: 'model-note' }, 'Amb resistència interna, la tensió als borns baixa quan augmenta la intensitat: V = ε − r · I.'));
        break;
      case 'supply': props.push(numField('Tensió', pr.V, 'V', (v) => { pr.V = v; }, { min: 0, max: 24 })); break;
      case 'solar': props.push(numField('Il·luminació', Math.round(pr.light * 100), '%', (v) => { pr.light = v / 100; }, { min: 0, max: 100 })); break;
      case 'lemon': props.push(numField('Tensió (aprox.)', pr.V, 'V', (v) => { pr.V = v; }, { min: 0.3, max: 1.2 })); break;
      case 'resistor': props.push(numField('Resistència', pr.R, 'Ω', (v) => { pr.R = v; }, { min: 0.1, max: 1e6 }), numField('Potència màxima', pr.Pmax, 'W', (v) => { pr.Pmax = v; }, { min: 0.1, max: 100 })); break;
      case 'lamp': props.push(numField('Tensió nominal', pr.Vn, 'V', (v) => { pr.Vn = v; }, { min: 0.5, max: 24 }), numField('Resistència', pr.R, 'Ω', (v) => { pr.R = v; }, { min: 0.5, max: 10000 }), h('p', { class: 'model-note' }, `Potència nominal: ${fmtU(nominalPower(c), 'W')}. Model simplificat: resistència constant.`)); break;
      case 'motor': props.push(numField('Tensió nominal', pr.Vn, 'V', (v) => { pr.Vn = v; }, { min: 0.5, max: 24 }), numField('Resistència', pr.R, 'Ω', (v) => { pr.R = v; }, { min: 0.5, max: 1000 })); break;
      case 'led': props.push(choice('Color', Object.entries(LED_COLORS).map(([k, v]) => [k, `${v.name} (${fmt(v.Vf, 1)} V)`]), pr.color, (v) => { pr.color = v; })); break;
      case 'fuse': case 'breaker': props.push(numField('Intensitat nominal', pr.In, 'A', (v) => { pr.In = v; }, { min: 0.05, max: 20 })); break;
      default: props.push(h('p', { class: 'model-note' }, 'Aquest component no té propietats editables.'));
    }
    inspector.append(...props);
    // Resultats
    if (r) {
      inspector.append(h('h3', {}, 'Mesures (motor elèctric)'));
      const kv = [];
      if (['ammeter', 'voltmeter', 'ohmmeter'].includes(c.type)) {
        const m = res.meters[c.id];
        kv.push(['Lectura', m ? (m.error === 'powered' ? 'Error: circuit alimentat' : m.value === Infinity ? 'OL (circuit obert)' : fmtU(m.value, m.unit)) : '—']);
      } else if (!['junction'].includes(c.type)) {
        kv.push(['Tensió', fmtU(Math.abs(r.V), 'V')]);
        kv.push(['Intensitat', fmtU(Math.abs(r.I), 'A')]);
        if (!['switch', 'pushNO', 'pushNC', 'changeover', 'crossover', 'fuse', 'breaker'].includes(c.type)) kv.push(['Potència', fmtU(Math.abs(r.P), 'W')]);
        if (c.type === 'lamp') kv.push(['Lluminositat', `${Math.round(Math.min(1.6, r.brightness || 0) * 100)} %`]);
        if (c.type === 'motor') kv.push(['Gir', r.on ? (r.dir > 0 ? 'horari' : 'antihorari') : 'aturat']);
      }
      inspector.append(h('dl', { class: 'kv' }, kv.flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])));
      if (c.type === 'ohmmeter') inspector.append(h('p', { class: 'model-note' }, 'L\'ohmímetre s\'ha de connectar als borns del component desconnectat del circuit.'));
    }
  }

  function wireInspector(w, res) {
    inspector.append(h('h3', {}, `Cable ${w.id}`));
    const I = res?.wires[w.id]?.I || 0;
    inspector.append(h('dl', { class: 'kv' }, h('dt', {}, 'Intensitat'), h('dd', {}, fmtU(Math.abs(I), 'A')), h('dt', {}, 'Connecta'), h('dd', {}, `${w.a.c} ↔ ${w.b.c}`)));
    inspector.append(h('h3', {}, 'Color de l\'aïllant (vista realista)'), h('div', { style: { display: 'flex', gap: '6px' } }, WIRE_COLORS.map((col) => h('button', {
      class: 'icon-btn', style: { background: col, border: w.color === col ? '3px solid var(--accent)' : '1px solid var(--line)' }, 'aria-label': `Color ${col}`,
      onclick: () => { model.checkpoint(); w.color = col; model.changed(); },
    }))));
    inspector.append(h('p', { class: 'model-note' }, 'El color del cable no indica la tensió: només ajuda a seguir el muntatge.'));
    if (mode !== 'real') inspector.append(h('p', { class: 'model-note' }, 'A l\'esquema, arrossega la maneta del cable per moure\'n el tram central o canviar el sentit del colze.'));
    inspector.append(h('button', { class: 'btn small', onclick: deleteSel }, icon('trash'), 'Esborra el cable'));
  }

  function renderResults() {
    const res = model.result;
    const [t, k] = statusOf(res);
    statusEl.textContent = t; statusEl.className = `status-pill ${k}`;
    clear(issuesEl);
    for (const i of res?.issues || []) { const [txt, kind] = issueText(model, i); issuesEl.append(h('span', { class: `issue ${kind === 'warn' ? 'warn' : ''}` }, txt)); }
    for (const [id, m] of Object.entries(res?.meters || {})) if (m.error === 'powered') issuesEl.append(h('span', { class: 'issue warn' }, `L'ohmímetre ${id} està connectat a un circuit alimentat: desconnecta el component per mesurar-ne la resistència.`));
    for (const e of model.events) toast(eventText(model, e));
  }

  const unsub = model.on((kind) => {
    if (kind === 'solve' || kind === 'select' || kind === 'edit') { renderInspector(); renderResults(); }
    if (kind === 'edit' || kind === 'operate') autosave();
  });
  let saveT = null;
  function autosave() {
    clearTimeout(saveT);
    saveT = setTimeout(() => { store.circuits.__autosave = model.toJSON({ title: titleIn.value }); save(); }, 400);
  }
  titleIn.addEventListener('change', autosave);

  /* ---------- Fitxers ---------- */
  function loadCircuit(c, t) {
    model.checkpoint();
    model.circuit.components = c.components; model.circuit.wires = c.wires;
    model.selected.clear();
    titleIn.value = t;
    model.changed();
    refit(true);
  }
  function newCircuit() { loadCircuit({ components: [], wires: [] }, 'Circuit nou'); }
  function saveLocal() {
    const name = (titleIn.value || 'Circuit').trim();
    store.circuits[name] = model.toJSON({ title: name, saved: new Date().toISOString() });
    save() ? toast(`Desat al navegador: «${name}»`) : toast('No s\'ha pogut desar (emmagatzematge ple o bloquejat)');
  }
  function openLocal() {
    const names = Object.keys(store.circuits).filter((n) => n !== '__autosave');
    if (!names.length) { toast('Encara no has desat cap circuit'); return; }
    const dlg = h('dialog', { class: 'dlg' }, h('h3', {}, 'Circuits desats en aquest navegador'),
      h('div', { class: 'dlg-list' }, names.map((n) => h('div', { class: 'dlg-row' },
        h('button', { class: 'btn', onclick: () => { const v = validateImport(store.circuits[n]); if (v.ok) loadCircuit(v.circuit, n); dlg.close(); dlg.remove(); } }, n),
        h('button', { class: 'icon-btn', 'aria-label': `Esborra ${n}`, onclick: (e) => { delete store.circuits[n]; save(); e.target.closest('.dlg-row').remove(); } }, icon('trash'))))),
      h('button', { class: 'btn', onclick: () => { dlg.close(); dlg.remove(); } }, 'Tanca'));
    document.body.append(dlg); dlg.showModal();
  }
  function exportJSON() { downloadText(`${slug(titleIn.value)}.json`, JSON.stringify(model.toJSON({ title: titleIn.value }), null, 1), 'application/json'); }
  function importJSON() {
    const inp = h('input', { type: 'file', accept: '.json,application/json' });
    inp.addEventListener('change', async () => {
      try {
        const data = JSON.parse(await inp.files[0].text());
        const v = validateImport(data);
        if (!v.ok) { toast(v.error); return; }
        loadCircuit(v.circuit, data.title || 'Circuit importat');
        if (v.warning) toast(v.warning);
      } catch { toast('El fitxer no és un JSON vàlid'); }
    });
    inp.click();
  }
  function schemView() {
    if (mode === 'schem') return views[0];
    if (mode === 'dual') return views[1];
    const host = h('div', { style: { position: 'absolute', left: '-9999px', width: '800px', height: '600px' } });
    document.body.append(host);
    const v = new CircuitView(host, model, { mode: 'schem', layers: { current: false, labels: true }, alt: store.settings.alt });
    setTimeout(() => { v.destroy(); host.remove(); }, 50);
    return v;
  }
  function exportImage(kind) {
    const svg = schemView().exportSVG();
    if (kind === 'svg') downloadText(`${slug(titleIn.value)}.svg`, svg, 'image/svg+xml');
    else downloadSVGasPNG(svg, `${slug(titleIn.value)}.png`);
  }
  function printView() {
    const svg = schemView().exportSVG();
    const w = window.open('', '_blank');
    if (!w) { toast('Permet les finestres emergents per imprimir'); return; }
    w.document.write(`<!DOCTYPE html><html lang="ca"><head><meta charset="utf-8"><title>${titleIn.value}</title><style>body{font-family:system-ui;margin:2cm}svg{max-width:100%;height:auto}h1{font-size:18pt}</style></head><body><h1>${esc(titleIn.value)}</h1>${svg}<p style="color:#666;font-size:9pt">ElectroLab · esquema elèctric</p><script>onload=()=>print()<\/script></body></html>`);
    w.document.close();
  }
  function shareLink() {
    const url = `${location.origin}${location.pathname}#/laboratori?c=${encodeShare(model.toJSON({ title: titleIn.value }))}`;
    navigator.clipboard?.writeText(url).then(() => toast('Enllaç copiat: no conté cap dada personal'), () => prompt('Copia aquest enllaç:', url));
  }
  function toNotebook() {
    const res = model.result;
    const rows = model.circuit.components.filter((c) => !['junction', 'switch', 'pushNO', 'pushNC', 'changeover', 'crossover'].includes(c.type)).map((c) => {
      const r = res.comp[c.id] || {};
      return { id: c.id, name: PARTS[c.type].name, V: Math.abs(r.V || 0), I: Math.abs(r.I || 0), P: Math.abs(r.P || 0), R: c.props.R };
    });
    addNotebookEntry({
      title: titleIn.value, source: 'Laboratori',
      circuit: model.toJSON({ title: titleIn.value }), schematic: schemView().exportSVG(),
      measurements: rows,
    });
    toast('Desat al quadern de laboratori');
  }

  /* ---------- Ajuda inicial ---------- */
  const STEPS = [
    ['Benvingut al laboratori', 'Aquí pots muntar qualsevol circuit de corrent continu. El motor calcula de veritat les tensions i les intensitats.'],
    ['1. Afegeix components', 'Arrossega una pila, una bombeta o un interruptor des de la biblioteca de l\'esquerra.'],
    ['2. Connecta els borns', 'Arrossega des del cercle d\'un born fins al d\'un altre component. També pots tocar els dos borns un darrere l\'altre.'],
    ['3. Prova i observa', 'Toca els interruptors, mantén premuts els polsadors i activa les capes per veure el corrent, les tensions o les potències. Canvia a la vista d\'esquema o a la dual.'],
  ];
  let coachEl = null;
  function coach(i) {
    coachEl?.remove();
    if (i >= STEPS.length) { store.settings.labCoachDone = true; save(); return; }
    coachEl = h('div', { class: 'coach', role: 'dialog', 'aria-label': 'Ajuda' }, h('h4', {}, STEPS[i][0]), h('p', {}, STEPS[i][1]),
      h('div', { class: 'dots' }, STEPS.map((_, j) => h('i', { class: j === i ? 'on' : '' })), h('span', { style: { flex: 1 } }),
        h('button', { class: 'btn small ghost', onclick: () => coach(STEPS.length) }, 'Tanca'),
        h('button', { class: 'btn small primary', onclick: () => coach(i + 1) }, i === STEPS.length - 1 ? 'Som-hi!' : 'Següent')));
    work.append(coachEl);
  }

  buildViews();
  renderInspector(); renderResults();
  if (!store.settings.labCoachDone) coach(0);

  return () => {
    unsub(); views.forEach((v) => v.destroy()); model.destroy();
    document.removeEventListener('keydown', onKey); document.removeEventListener('click', closeMenus);
  };
}

function famName(f) { return { generador: 'Generador', receptor: 'Receptor', control: 'Element de control', proteccio: 'Element de protecció', mesura: 'Instrument de mesura', conductor: 'Conductor' }[f] || f; }
function slug(s) { return (s || 'circuit').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'circuit'; }
function esc(s) { return String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
