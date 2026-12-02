/** Bloc 4 · Esquemes elèctrics */
import { h, icon, toast } from '../ui/dom.js';
import { blockPage, intro, panel, idea, keyList, modelNote, predict, seg, lay, svgEl, toggle } from './common.js';
import { CircuitModel } from '../lab/model.js';
import { CircuitView } from '../lab/view.js';
import { PARTS, EXTRA_SYMBOLS } from '../art/parts.js';
import { DETAIL, DETAIL_VIEWBOX } from '../art/detail.js';
import { makeComponent } from '../engine/models.js';
import { slider } from '../ui/controls.js';
import { fmtU } from '../engine/format.js';
import { tidySeries } from '../lab/autolayout.js';
import { classify } from '../widgets/dnd.js';
import { store, mark } from '../state.js';

function dualSection(el) {
  const model = new CircuitModel(lay({
    B: ['battery', -220, 0, 270, { V: 4.5 }, {}, { rx: -200, ry: 60, rrot: 0 }],
    S: ['switch', -60, -120, 0, {}, { closed: true }, { rx: -60, ry: -110, rrot: 0 }],
    L: ['lamp', 100, -120, 0, {}, {}, { rx: 150, ry: -60, rrot: 0 }],
    P: ['pushNO', 100, 120, 180, {}, {}, { rx: 0, ry: 120, rrot: 0 }],
    M: ['motor', 240, 0, 90, {}, {}, { rx: 230, ry: 120, rrot: 0 }],
  }, [['B.pos', 'S.a'], ['S.b', 'L.a'], ['L.b', 'M.a'], ['M.b', 'P.a'], ['P.b', 'B.neg']]));
  let parallel = false;
  const realStage = h('div', { class: 'xstage sim-stage mat', style: { minHeight: '380px' } });
  const schStage = h('div', { class: 'xstage sim-stage paper', style: { minHeight: '380px' } });
  const vR = new CircuitView(realStage, model, { mode: 'real', padding: 40 });
  const vS = new CircuitView(schStage, model, { mode: 'schem', padding: 50, alt: store.settings.alt });
  const info = h('div', { class: 'panel-card' }, h('h3', {}, 'Selecciona un component'), h('p', {}, 'Toca un component en qualsevol de les dues vistes: es ressaltarà a l\'altra.'));
  const ov = toggle({ label: 'Superposa els símbols al muntatge real', onchange: (v) => vR.setOverlay(v) });
  const vSl = slider({ label: 'Tensió de la pila', min: 1.5, max: 9, step: 1.5, value: 4.5, unit: 'V', color: 'var(--c-voltage)', oninput: (v) => { model.comp('B').props.V = v; model.update(); } });
  const unscrew = h('button', { class: 'btn small', onclick: () => { const L = model.comp('L'); L.props.fault = L.props.fault ? undefined : 'open'; unscrew.textContent = L.props.fault ? 'Torna a enroscar la bombeta' : 'Desenrosca la bombeta'; model.update(); } }, 'Desenrosca la bombeta');
  const rewire = h('button', { class: 'btn small', onclick: () => {
    parallel = !parallel;
    const w = model.circuit.wires;
    if (parallel) { // el motor i el polsador passen a ser una branca en paral·lel amb la bombeta
      model.circuit.wires = [w[0], w[1], { id: 'w3', a: { c: 'L', t: 'b' }, b: { c: 'B', t: 'neg' } }, { id: 'w4', a: { c: 'S', t: 'b' }, b: { c: 'M', t: 'a' }, mid: undefined }, w[3], w[4]];
    } else {
      model.circuit.wires = [w[0], w[1], { id: 'w3', a: { c: 'L', t: 'b' }, b: { c: 'M', t: 'a' } }, w[4], w[5]].filter(Boolean);
    }
    rewire.textContent = parallel ? 'Torna a connectar-ho tot en sèrie' : 'Canvia una connexió (motor en paral·lel)';
    model.changed();
  } }, 'Canvia una connexió (motor en paral·lel)');
  const unsub = model.on((k) => {
    if (k !== 'select') return;
    const id = [...model.selected][0]; const c = id && model.comp(id);
    if (!c) return;
    const P = PARTS[c.type]; const r = model.result.comp[c.id];
    info.replaceChildren(h('h3', {}, 'Component seleccionat'), h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } },
      svgEl(`<g transform="translate(0 0)">${P.real(c, r)}</g>`, `${P.hit.join(' ')}`, ''), svgEl(`<g class="symg" style="color:var(--sym)">${P.symbol(c, r, {})}</g>`, '-50 -36 100 62', '')),
    h('b', {}, `${P.name} ${c.id}`), h('p', {}, `Tensió: ${fmtU(Math.abs(r?.V || 0), 'V')} · Intensitat: ${fmtU(Math.abs(r?.I || 0), 'A')}`));
    info.querySelectorAll('svg').forEach((s) => { s.style.width = '45%'; s.style.height = '70px'; });
  });
  el.append(intro('Circuit real i esquema', 'Les dues vistes representen el mateix circuit i estan sincronitzades. Acciona l\'interruptor, prem el polsador o canvia una connexió.'),
    h('div', { class: 'explorer' }, h('div', { class: 'xview' }, h('header', {}, 'Muntatge real'), realStage), h('div', { class: 'xview' }, h('header', {}, 'Esquema elèctric'), schStage)),
    h('div', { class: 'sim-row', style: { marginTop: '14px' } },
      panel('Prova-ho', ov.el, vSl.el, h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, unscrew, rewire)),
      h('div', { class: 'side' }, info, idea('Al muntatge real els cables poden ser llargs i fer corbes. A l\'esquema es dibuixen amb <b>línies rectes horitzontals i verticals</b> i cada component amb el seu <b>símbol</b>. El que importa és com estan connectats, no on són.'))));
  return () => { unsub(); vR.destroy(); vS.destroy(); model.destroy(); };
}

/* ---------- Del component real al símbol ---------- */
const MORPH = {
  switch: { map: ['Palanca i contacte mòbil → línia inclinada', 'Borns → extrems de les línies', 'Contacte fix → petit tram vertical'] },
  pushNO: { map: ['Pont mòbil → línia que tanca', 'Molla → el polsador torna a la posició de repòs', 'Botó → accionador en forma de T'] },
  pushNC: { map: ['Pont tancat → línia que passa per sota del contacte', 'Botó → accionador en forma de T'] },
  changeover: { map: ['Born comú (1) → punt de gir de la làmina', 'Sortides 2 i 3 → dues línies fixes', 'Làmina basculant → línia que toca una sortida'] },
  lamp: { map: ['Filament → la creu dins del cercle', 'Rosca i contacte central → els dos borns'] },
  battery: { map: ['Pol + → línia llarga', 'Pol − → línia curta i gruixuda'] },
  motor: { map: ['Tot el motor → cercle amb una M', 'Borns → línies de connexió'] },
  fuse: { map: ['Tub i filament → rectangle travessat per una línia'] },
};
function transformSection(el) {
  let type = 'switch'; let stageN = 0;
  const comp = () => makeComponent(type, 'K');
  let c = comp();
  const svgHost = h('div', { class: 'morph', style: { height: '320px', cursor: 'pointer' } });
  const caption = h('div', { class: 'panel-card' });
  const typeSeg = seg({ options: Object.keys(MORPH).map((t) => ({ value: t, label: PARTS[t].name })), value: type, onchange: (v) => { type = v; c = comp(); paint(); } });
  const stSeg = seg({ options: [{ value: 0, label: '1 · Component real' }, { value: 1, label: '2 · Estructura interna' }, { value: 2, label: '3 · Símbol elèctric' }], value: 0, onchange: (v) => { stageN = v; paint(); } });
  let auto = null;
  const play = h('button', { class: 'btn primary', onclick: () => {
    clearInterval(auto); stageN = 0; paint(); stSeg.set(0);
    auto = setInterval(() => { stageN++; if (stageN > 2) { clearInterval(auto); stageN = 2; } stSeg.set(stageN); paint(); }, 1600);
  } }, icon('play'), 'Reprodueix la transformació');
  svgHost.addEventListener('click', () => {
    const P = PARTS[type];
    if (P.interactive === 'toggle') { if (type === 'switch') c.state.closed = !c.state.closed; else c.state.pos = c.state.pos ? 0 : 1; }
    if (P.interactive === 'momentary') c.state.pressed = !c.state.pressed;
    if (type === 'fuse') c.state.blown = !c.state.blown;
    paint();
  });
  function paint() {
    const P = PARTS[type];
    const r = { on: true, brightness: c.state.closed || type === 'lamp' ? 0.8 : 0, speed: 0, dir: 0 };
    const two = Object.keys(P.terminals).length === 2;
    const realL = `<g transform="translate(200 175) scale(2.9)">${P.real(c, type === 'lamp' ? r : {})}</g>`;
    const intL = DETAIL[type] ? `<g transform="translate(40 20) scale(1)">${DETAIL[type](c, type === 'lamp' ? r : {}, { labels: false })}</g>` : '';
    const symL = `<g transform="translate(200 160) scale(3.2)" class="symg" style="color:var(--sym)">${P.symbol(c, {}, { alt: false })}</g>`;
    const tPts = Object.entries(P.terminals).map(([n, [x, y]]) => [n, 200 + x * 3.2, 160 + y * 3.2]);
    const marks = tPts.map(([n, x, y], i) => `<g><circle cx="${x}" cy="${y}" r="10" fill="none" stroke="var(--c-energy)" stroke-width="3" class="part-hl"/><text x="${x}" y="${y + (i % 2 ? 26 : -16)}" text-anchor="middle" class="xsvg-num">${two ? `born ${i + 1}` : n}</text></g>`).join('');
    svgHost.innerHTML = `<svg viewBox="0 0 400 320">
      <g class="layer" style="opacity:${stageN === 0 ? 1 : 0};transform:scale(${stageN === 0 ? 1 : 0.94});transform-origin:200px 160px">${realL}</g>
      <g class="layer" style="opacity:${stageN === 1 ? 1 : 0};transform:scale(${stageN === 1 ? 1 : 0.94});transform-origin:200px 160px">${intL}</g>
      <g class="layer" style="opacity:${stageN === 2 ? 1 : 0};transform:scale(${stageN === 2 ? 1 : 1.06});transform-origin:200px 160px">${symL}${marks}</g>
      <text x="200" y="306" text-anchor="middle" class="xsvg-text">Toca el dibuix per accionar el component en qualsevol de les tres vistes</text></svg>`;
    caption.replaceChildren(h('h3', {}, 'Correspondències'), keyList(MORPH[type].map));
  }
  paint();
  el.append(intro('Del component real al símbol', 'Mira com un objecte real es converteix en un símbol fàcil de dibuixar. Fixa\'t en els borns: són els mateixos a les tres vistes.', typeSeg.el),
    h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, svgHost, h('div', { class: 'sim-bar' }, stSeg.el, h('span', { class: 'spacer' }), play)), h('div', { class: 'side' }, caption,
      idea('Un esquema no és un dibuix «bonic» del circuit: és un llenguatge <b>normalitzat</b>. Tècnics d\'arreu del món el poden interpretar igual.'),
      h('a', { class: 'btn', href: '#/simbols' }, icon('library'), 'Biblioteca completa de símbols'))));
  return () => clearInterval(auto);
}

/* ---------- Regles per dibuixar esquemes ---------- */
function rulesSection(el) {
  const messy = () => lay({
    B: ['battery', -160, 60, 0], S: ['switch', 60, -80, 90], L1: ['lamp', 180, 80, 0], L2: ['lamp', -40, -100, 0],
  }, [['B.pos', 'S.a'], ['S.b', 'L1.a'], ['L1.b', 'L2.a'], ['L2.b', 'B.neg']]);
  const model = new CircuitModel(messy());
  const stage = h('div', { class: 'xstage sim-stage paper', style: { minHeight: '360px' } });
  const view = new CircuitView(stage, model, { mode: 'schem', padding: 60 });
  const tidyB = h('button', { class: 'btn primary', onclick: () => {
    const pos = tidySeries(model.circuit);
    if (!pos) { toast('Aquest circuit té branques: s\'ha d\'ordenar a mà'); return; }
    const start = model.circuit.components.map((c) => ({ c, x: c.x, y: c.y }));
    model.circuit.components.forEach((c) => { const p = pos.get(c.id); if (p) c.rot = p.rot; });
    model.circuit.wires.forEach((w) => { w.mid = undefined; w.flip = false; });
    let t = 0;
    const step = () => {
      t = Math.min(1, t + 0.06);
      const e = t * t * (3 - 2 * t);
      start.forEach(({ c, x, y }) => { const p = pos.get(c.id); if (p) { c.x = Math.round(x + (p.x - x) * e); c.y = Math.round(y + (p.y - y) * e); } });
      view.render();
      if (t < 1) requestAnimationFrame(step); else { view.fit(); model.changed(); }
    };
    requestAnimationFrame(step);
  } }, icon('fit'), 'Ordena l\'esquema');
  const reset = h('button', { class: 'btn', onclick: () => { const c = messy(); model.circuit.components = c.components; model.circuit.wires = c.wires; model.changed(); view.fit(); } }, 'Desordena');
  const rule = (svg, t) => h('div', { class: 'rule-card' }, svgEl(svg, '-50 -40 100 80'), h('span', { html: t }));
  el.append(intro('Com es dibuixa un esquema', 'Un bon esquema és clar i fàcil de reproduir a mà. Ordena aquest esquema desendreçat i compara.'),
    h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar' }, tidyB, reset)),
      h('div', { class: 'side' }, panel('Normes bàsiques', keyList(['Línies <b>rectes</b>, només <b>horitzontals i verticals</b>.', 'Cada component amb el seu <b>símbol normalitzat</b>.', 'Forma de rectangle sempre que es pugui: el generador a l\'esquerra.', 'Marca amb un <b>punt</b> les unions de tres o més cables.', 'Evita encreuaments; si n\'hi ha, sense punt <b>no</b> hi ha connexió.', 'Indica la polaritat (+ i −) dels generadors.'])))),
    h('h3', { style: { marginTop: '22px' } }, 'Connexió o encreuament?'),
    h('div', { class: 'rules-grid' },
      rule(`<g class="symg" style="color:var(--sym)">${EXTRA_SYMBOLS.junction()}</g>`, '<b>Unió (nus)</b>: el punt indica que els cables estan connectats.'),
      rule(`<g class="symg" style="color:var(--sym)">${EXTRA_SYMBOLS.cross()}</g>`, '<b>Encreuament sense connexió</b>: els cables es creuen al dibuix però no es toquen.'),
      rule(`<g class="symg" style="color:var(--sym)">${EXTRA_SYMBOLS.crossjoin()}</g>`, '<b>Encreuament amb connexió</b>: millor evitar-lo i dibuixar dues unions en T.')),
    modelNote('A l\'editor del laboratori, un encreuament de cables mai no es converteix en connexió: només es connecten els cables que acaben en un mateix born o punt d\'unió.'),
    h('a', { class: 'btn', href: '#/laboratori?v=schem' }, icon('circuit'), 'Obre l\'editor d\'esquemes'));
  return () => { view.destroy(); model.destroy(); };
}

/* ---------- Pràctica de simbologia ---------- */
const SYMSET = ['battery', 'supply', 'solar', 'lamp', 'motor', 'buzzer', 'resistor', 'led', 'switch', 'pushNO', 'pushNC', 'changeover', 'crossover', 'fuse', 'breaker', 'ammeter', 'voltmeter', 'ohmmeter'];
const symSvg = (t, state = {}) => `<g class="symg" style="color:var(--sym)">${PARTS[t].symbol(makeComponent(t, 'x', {}, state), {}, {})}</g>`;
const realSvg = (t) => PARTS[t].real(makeComponent(t, 'x'), {});

function practiceSection(el) {
  const mode = seg({ options: [{ value: 'id', label: 'Identifica el símbol' }, { value: 'match', label: 'Associa real i símbol' }, { value: 'cards', label: 'Targetes' }, { value: 'err', label: 'Troba l\'error' }, { value: 'fam', label: 'Classifica per famílies' }], value: 'id', onchange: (v) => show(v) });
  const host = h('div');
  el.append(intro('Practica la simbologia', 'Activitats ràpides per memoritzar i entendre els símbols.', mode.el), host);
  function show(m) {
    host.replaceChildren();
    if (m === 'id') idQuiz(host);
    if (m === 'match') {
      const pick = [...SYMSET].sort(() => Math.random() - 0.5).slice(0, 6);
      host.append(h('p', { class: 'lead' }, 'Arrossega cada component real a la caixa del seu símbol.'), classify({
        items: pick.map((t) => ({ id: t, label: PARTS[t].name, zone: t, html: `<svg viewBox="${PARTS[t].hit.join(' ')}">${realSvg(t)}</svg>` })),
        zones: pick.map((t) => ({ id: t, label: '' })),
      }).el);
      host.querySelectorAll('.dnd-zones .dnd-zone').forEach((z, i) => { z.querySelector('h5').replaceWith(svgEl(symSvg(pick[i]), '-50 -36 100 62', 'zone-sym')); });
      host.querySelectorAll('.chip-item span').forEach((s) => { s.textContent = '?'; s.hidden = true; });
    }
    if (m === 'cards') cards(host);
    if (m === 'err') errors(host);
    if (m === 'fam') {
      const fams = [['generador', 'Generadors'], ['receptor', 'Receptors'], ['control', 'Control'], ['proteccio', 'Protecció'], ['mesura', 'Mesura']];
      host.append(classify({ items: SYMSET.map((t) => ({ id: t, label: '', zone: PARTS[t].family, html: `<svg viewBox="-50 -36 100 62">${symSvg(t)}</svg>` })), zones: fams.map(([id, label]) => ({ id, label })) }).el);
    }
  }
  show('id');
}
function idQuiz(host) {
  let score = 0; let n = 0;
  const box = h('div', { class: 'quiz-box' });
  const sc = h('div', { class: 'act-summary' });
  function next() {
    const t = SYMSET[Math.floor(Math.random() * SYMSET.length)];
    const opts = [t, ...[...SYMSET].filter((x) => x !== t).sort(() => Math.random() - 0.5).slice(0, 3)].sort(() => Math.random() - 0.5);
    box.replaceChildren(svgEl(symSvg(t), '-50 -40 100 70', 'quiz-sym'), h('div', { class: 'quiz-opts' }, opts.map((o) => h('button', { class: 'btn', onclick: (e) => {
      n++; const ok = o === t; if (ok) score++;
      e.currentTarget.classList.add(ok ? 'right' : 'wrong');
      box.querySelectorAll('.quiz-opts button').forEach((b) => { b.disabled = true; if (b.textContent === PARTS[t].name) b.classList.add('right'); });
      sc.textContent = `Encerts: ${score} de ${n}`;
      if (n >= 10) mark('activities', 'b4-symbols', { done: true, ok: score >= 8 });
      setTimeout(next, ok ? 700 : 1600);
    } }, PARTS[o].name))));
  }
  next();
  host.append(box, sc);
}
function cards(host) {
  let i = 0; let flipped = false; const deck = [...SYMSET].sort(() => Math.random() - 0.5);
  const card = h('button', { class: 'flashcard', 'aria-live': 'polite' });
  const paint = () => {
    const t = deck[i];
    card.replaceChildren(flipped ? h('div', { class: 'fc-back' }, svgEl(`${PARTS[t].real(makeComponent(t, 'x'), {})}`, PARTS[t].hit.join(' ')), h('b', {}, PARTS[t].name), h('span', { class: `fam-chip fam-${PARTS[t].family}` }, PARTS[t].family))
      : h('div', { class: 'fc-front' }, svgEl(symSvg(t), '-50 -40 100 70'), h('small', {}, 'Quin component és? Toca per girar')));
  };
  card.addEventListener('click', () => { flipped = !flipped; paint(); });
  paint();
  host.append(card, h('div', { class: 'act-actions', style: { justifyContent: 'center' } },
    h('button', { class: 'btn', onclick: () => { i = (i - 1 + deck.length) % deck.length; flipped = false; paint(); } }, icon('prev'), 'Anterior'),
    h('button', { class: 'btn primary', onclick: () => { i = (i + 1) % deck.length; flipped = false; paint(); } }, 'Següent', icon('next'))));
}
const ERRORS = [
  { q: 'Aquest esquema hauria de mostrar una bombeta controlada per un interruptor. Toca l\'element mal dibuixat.', bad: 'L', why: 'Hi ha un motor (M) en lloc d\'una bombeta (cercle amb una creu).', make: () => lay({ B: ['battery', -160, 0, 270], S: ['switch', 0, -100], L: ['motor', 160, 0, 90] }, [['B.pos', 'S.a'], ['S.b', 'L.a'], ['L.b', 'B.neg']]) },
  { q: 'Un timbre s\'ha de controlar amb un polsador NO. Toca l\'error.', bad: 'S', why: 'S\'ha dibuixat un interruptor: el timbre no pararia de sonar. Cal un polsador (accionador en forma de T).', make: () => lay({ B: ['battery', -160, 0, 270], S: ['switch', 0, -100], Z: ['buzzer', 160, 0, 270] }, [['B.pos', 'S.a'], ['S.b', 'Z.pos'], ['Z.neg', 'B.neg']]) },
  { q: 'Aquest circuit hauria de mesurar la intensitat de la bombeta. Toca l\'instrument mal escollit.', bad: 'A', why: 'En sèrie s\'ha de posar un amperímetre (A), no un voltímetre (V).', make: () => lay({ B: ['battery', -160, 0, 270], A: ['voltmeter', 0, -100], L: ['lamp', 160, 0, 90] }, [['B.pos', 'A.pos'], ['A.com', 'L.a'], ['L.b', 'B.neg']]) },
  { q: 'Per protegir el circuit falta alguna cosa. Quin element sobra i hauria de ser un fusible?', bad: 'R', why: 'El resistor no protegeix: el fusible es dibuixa com un rectangle travessat per una línia.', make: () => lay({ B: ['battery', -160, 0, 270], R: ['resistor', 0, -100], L: ['lamp', 160, 0, 90] }, [['B.pos', 'R.a'], ['R.b', 'L.a'], ['L.b', 'B.neg']]) },
];
function errors(host) {
  let k = 0; let model = null; let view = null;
  const stage = h('div', { class: 'xstage sim-stage paper', style: { minHeight: '320px' } });
  const q = h('p', { class: 'lead' }); const fb = h('div', { class: 'act-summary' });
  function load() {
    view?.destroy(); model?.destroy();
    const E = ERRORS[k]; q.textContent = E.q; fb.textContent = '';
    model = new CircuitModel(E.make());
    view = new CircuitView(stage, model, { mode: 'schem', padding: 50, interactive: false, onPick: (id) => {
      if (!id) return;
      if (id === E.bad) { fb.textContent = `Correcte! ${E.why}`; fb.className = 'act-summary good'; } else { fb.textContent = 'Aquest element està bé. Busca\'n un altre.'; fb.className = 'act-summary'; }
    } });
  }
  load();
  host.append(q, h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar' }, fb, h('span', { class: 'spacer' }), h('button', { class: 'btn', onclick: () => { k = (k + 1) % ERRORS.length; load(); } }, 'Següent esquema', icon('next')))));
}

export const sections = { dual: dualSection, transforma: transformSection, regles: rulesSection, practica: practiceSection };

export default function b4(main, rest) {
  return blockPage(main, 'b4', rest, sections);
}
