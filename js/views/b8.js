/** Bloc 8 · Connexió de components */
import { h, icon, toast } from '../ui/dom.js';
import { blockPage, intro, panel, idea, keyList, modelNote, readout, predict, seg, lay, circuitSim, isAdv, isVisual, formula, toggle } from './common.js';
import { slider } from '../ui/controls.js';
import { CircuitModel } from '../lab/model.js';
import { CircuitView } from '../lab/view.js';
import { fmt, fmtU, parseNum } from '../engine/format.js';
import { reqTree, solveTree, series as sumS, parallel as sumP } from '../engine/networks.js';
import { PARTS } from '../art/parts.js';
import { makeComponent } from '../engine/models.js';
import { statusOf, issueText } from '../lab/messages.js';
import { mark } from '../state.js';

function seriesCircuit(n, Rs, V) {
  const comps = { B: ['supply', -240, 0, 270, { V }] };
  const wires = [];
  const pos = [[-120, -120, 0], [40, -120, 0], [180, 0, 90], [40, 120, 180], [-120, 120, 180]];
  let prev = 'B.pos';
  for (let i = 0; i < n; i++) {
    const [x, y, r] = pos[i];
    comps[`R${i + 1}`] = ['lamp', x, y, r, { R: Rs[i], Vn: 6 }];
    wires.push([prev, `R${i + 1}.a`]); prev = `R${i + 1}.b`;
  }
  wires.push([prev, 'B.neg']);
  return lay(comps, wires);
}
function parallelCircuit(n, Rs, V) {
  const comps = { B: ['supply', -240, 0, 270, { V }] };
  const wires = [];
  for (let i = 0; i < n; i++) {
    const x = -80 + i * 130; const id = i + 1;
    comps[`S${id}`] = ['switch', x, -60, 90, {}, { closed: true }];
    comps[`R${id}`] = ['lamp', x, 60, 90, { R: Rs[i], Vn: 6 }];
    comps[`T${id}`] = ['junction', x, -140]; comps[`U${id}`] = ['junction', x, 140];
    wires.push([i ? `T${i}.n` : 'B.pos', `T${id}.n`], [`T${id}.n`, `S${id}.a`], [`S${id}.b`, `R${id}.a`], [`R${id}.b`, `U${id}.n`], [i ? `U${i}.n` : 'B.neg', `U${id}.n`]);
  }
  return lay(comps, wires);
}

function tableFor(model, ids, totals) {
  const r = model.result;
  const rows = ids.map((id) => { const c = r.comp[id]; const R = model.comp(id).props.R; return h('tr', {}, h('td', {}, id), h('td', { class: 'num t-v' }, fmt(Math.abs(c.V), 2)), h('td', { class: 'num t-i' }, fmt(Math.abs(c.I), 3)), h('td', { class: 'num t-r' }, fmt(R, 1)), h('td', { class: 'num' }, fmt(Math.abs(c.P), 3))); });
  return h('table', { class: 'table' }, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'V (V)'), h('th', {}, 'I (A)'), h('th', {}, 'R (Ω)'), h('th', {}, 'P (W)'))),
    h('tbody', {}, rows, h('tr', { class: 'total' }, h('td', {}, 'Total'), h('td', { class: 'num' }, fmt(totals.V, 2)), h('td', { class: 'num' }, fmt(totals.I, 3)), h('td', { class: 'num' }, fmt(totals.R, 2)), h('td', { class: 'num' }, fmt(totals.P, 3)))));
}

function seriesSection(el) {
  let n = 2; let V = 6; const Rs = [10, 20, 30, 15, 25];
  const host = h('div'); const side = h('div', { class: 'side' });
  let sim = null; let model = null; let unsub = null;
  const nSeg = seg({ options: [1, 2, 3, 4].map((v) => ({ value: v, label: `${v} receptor${v > 1 ? 's' : ''}` })), value: n, onchange: (v) => { n = v; build(); } });
  const sV = slider({ label: 'Tensió del generador', min: 1, max: 12, step: 0.5, value: V, unit: 'V', color: 'var(--c-voltage)', oninput: (v) => { V = v; model.comp('B').props.V = v; model.update(); } });
  const rHost = h('div'); const tHost = h('div'); const fHost = h('div'); const breakHost = h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } });
  function build() {
    unsub?.(); sim?.view.destroy(); model?.destroy();
    model = new CircuitModel(seriesCircuit(n, Rs, V));
    sim = circuitSim(model, { mode: 'schem', height: 360, layers: { values: true } });
    host.replaceChildren(sim.el);
    rHost.replaceChildren(...Array.from({ length: n }, (_, i) => slider({ label: `R${i + 1}`, min: 2, max: 60, step: 1, value: Rs[i], unit: 'Ω', color: 'var(--c-res)', oninput: (v) => { Rs[i] = v; model.comp(`R${i + 1}`).props.R = v; model.update(); } }).el));
    breakHost.replaceChildren(...Array.from({ length: n }, (_, i) => h('button', { class: 'btn small', onclick: (e) => { const c = model.comp(`R${i + 1}`); c.props.fault = c.props.fault ? undefined : 'open'; e.currentTarget.classList.toggle('primary', !!c.props.fault); model.update(); } }, `Fon R${i + 1}`)));
    unsub = model.on((k) => { if (k === 'solve') paint(); });
    paint();
  }
  function paint() {
    const ids = Array.from({ length: n }, (_, i) => `R${i + 1}`);
    const r = model.result; const It = Math.abs(r.comp.B.I);
    const Rt = sumS(...ids.map((id) => model.comp(id).props.R));
    tHost.replaceChildren(tableFor(model, ids, { V: Math.abs(r.comp.B.V), I: It, R: Rt, P: Math.abs(r.comp.B.P) }));
    const Is = ids.map((id) => fmt(Math.abs(r.comp[id].I), 3)).join(' = ');
    const Vs = ids.map((id) => fmt(Math.abs(r.comp[id].V), 2)).join(' + ');
    const RsT = ids.map((id) => fmt(model.comp(id).props.R, 0)).join(' + ');
    const kvl = ids.reduce((a, id) => a + Math.abs(r.comp[id].V), 0);
    fHost.innerHTML = `<div class="adv-only idea"><b>Avançat · 2a llei de Kirchhoff (malles):</b> la suma de les caigudes de tensió en una malla és igual a la força electromotriu: ${fmt(kvl, 3)} V = ${fmt(Math.abs(r.comp.B.V), 3)} V.</div><div class="formula"><span class="t-i">I<sub>t</sub> = I<sub>1</sub> = I<sub>2</sub> = …</span><br><small>${fmt(It, 3)} = ${Is} A</small></div>
      <div class="formula"><span class="t-v">V<sub>t</sub> = V<sub>1</sub> + V<sub>2</sub> + …</span><br><small>${fmt(Math.abs(r.comp.B.V), 2)} = ${Vs} V</small></div>
      <div class="formula"><span class="t-r">R<sub>t</sub> = R<sub>1</sub> + R<sub>2</sub> + …</span><br><small>${fmt(Rt, 0)} = ${RsT} Ω</small></div>`;
  }
  build();
  el.append(intro('Circuit en sèrie', 'Els components es connecten un darrere l\'altre: hi ha un sol camí per al corrent.', nSeg.el),
    h('div', { class: 'sim-row' }, host, h('div', { class: 'side' }, panel('Valors', sV.el, rHost), panel('Simula una avaria', breakHost, h('p', { class: 'model-note' }, 'Si un receptor es fon, s\'obre l\'únic camí i s\'apaguen tots.')))),
    h('div', { class: 'sim-row' }, panel('Taula de magnituds (calculada pel motor)', tHost), h('div', { class: 'side' }, fHost,
      predict({ id: 'serie-mes', q: 'Si afegeixes una tercera bombeta igual en sèrie, les altres…', options: ['brillen més', 'brillen menys', 'brillen igual'], correct: 1, explain: 'La resistència total augmenta, la intensitat disminueix i la tensió es reparteix entre més bombetes.' }))));
  return () => { unsub?.(); sim?.view.destroy(); model?.destroy(); };
}

function parallelSection(el) {
  let n = 2; let V = 6; const Rs = [10, 20, 30, 15];
  const host = h('div'); let sim = null; let model = null; let unsub = null;
  const nSeg = seg({ options: [1, 2, 3, 4].map((v) => ({ value: v, label: `${v} branca${v > 1 ? 'es' : ''}` })), value: n, onchange: (v) => { n = v; build(); } });
  const sV = slider({ label: 'Tensió del generador', min: 1, max: 12, step: 0.5, value: V, unit: 'V', color: 'var(--c-voltage)', oninput: (v) => { V = v; model.comp('B').props.V = v; model.update(); } });
  const rHost = h('div'); const tHost = h('div'); const fHost = h('div');
  function build() {
    unsub?.(); sim?.view.destroy(); model?.destroy();
    model = new CircuitModel(parallelCircuit(n, Rs, V));
    sim = circuitSim(model, { mode: 'schem', height: 380, layers: { values: true } });
    host.replaceChildren(sim.el);
    rHost.replaceChildren(...Array.from({ length: n }, (_, i) => slider({ label: `R${i + 1}`, min: 2, max: 60, step: 1, value: Rs[i], unit: 'Ω', color: 'var(--c-res)', oninput: (v) => { Rs[i] = v; model.comp(`R${i + 1}`).props.R = v; model.update(); } }).el));
    unsub = model.on((k) => { if (k === 'solve') paint(); });
    paint();
  }
  function paint() {
    const ids = Array.from({ length: n }, (_, i) => `R${i + 1}`).filter((id) => model.comp(`S${id.slice(1)}`).state.closed);
    const r = model.result; const It = Math.abs(r.comp.B.I);
    const Rt = ids.length ? sumP(...ids.map((id) => model.comp(id).props.R)) : Infinity;
    tHost.replaceChildren(tableFor(model, Array.from({ length: n }, (_, i) => `R${i + 1}`), { V: Math.abs(r.comp.B.V), I: It, R: Rt, P: Math.abs(r.comp.B.P) }));
    fHost.innerHTML = `<div class="adv-only idea"><b>Avançat · 1a llei de Kirchhoff (nusos):</b> la intensitat que entra en un nus és igual a la que en surt: ${fmt(It, 3)} A = ${ids.map((id) => fmt(Math.abs(r.comp[id].I), 3)).join(' + ') || '0'} A.</div><div class="formula"><span class="t-v">V<sub>t</sub> = V<sub>1</sub> = V<sub>2</sub> = …</span></div>
      <div class="formula"><span class="t-i">I<sub>t</sub> = I<sub>1</sub> + I<sub>2</sub> + …</span><br><small>${fmt(It, 3)} = ${ids.map((id) => fmt(Math.abs(r.comp[id].I), 3)).join(' + ') || '0'} A</small></div>
      <div class="formula"><span class="t-r">1/R<sub>t</sub> = 1/R<sub>1</sub> + 1/R<sub>2</sub> + …</span><br><small>R<sub>t</sub> = ${Number.isFinite(Rt) ? fmt(Rt, 2) : '∞'} Ω (menor que la més petita)</small></div>`;
  }
  build();
  el.append(intro('Circuit en paral·lel', 'Cada component té el seu propi camí. Obre l\'interruptor d\'una branca i observa les altres.', nSeg.el),
    h('div', { class: 'sim-row' }, host, h('div', { class: 'side' }, panel('Valors', sV.el, rHost),
      idea('La intensitat <b>no</b> es reparteix sempre per igual: per la branca amb menys resistència en passa més. Prova-ho amb resistències diferents.', 'warn'))),
    h('div', { class: 'sim-row' }, panel('Taula de magnituds (calculada pel motor)', tHost), h('div', { class: 'side' }, fHost,
      predict({ id: 'par-obre', q: 'Si obres l\'interruptor d\'una branca, què passa a les altres bombetes?', options: ['S\'apaguen', 'Continuen igual', 'Brillen més'], correct: 1, explain: 'Cada branca rep la mateixa tensió del generador: si una s\'obre, les altres continuen igual (ideal). La intensitat total, però, disminueix.' }))));
  return () => { unsub?.(); sim?.view.destroy(); model?.destroy(); };
}

/* ---------- Circuit mixt: resolució progressiva ---------- */
const MIXED = [
  { lvl: 'Nivell 1', V: 12, tree: { s: [{ r: 'R1', R: 6 }, { p: [{ r: 'R2', R: 12 }, { r: 'R3', R: 12 }] }] } },
  { lvl: 'Nivell 2', V: 12, tree: { s: [{ p: [{ r: 'R1', R: 6 }, { r: 'R2', R: 3 }] }, { p: [{ r: 'R3', R: 10 }, { r: 'R4', R: 15 }] }] } },
  { lvl: 'Nivell 3', V: 9, tree: { s: [{ r: 'R1', R: 5 }, { p: [{ s: [{ r: 'R2', R: 4 }, { r: 'R3', R: 8 }] }, { r: 'R4', R: 12 }] }] } },
  { lvl: 'Nivell 4', V: 24, tree: { s: [{ p: [{ s: [{ p: [{ r: 'R1', R: 6 }, { r: 'R2', R: 12 }] }, { r: 'R3', R: 8 }] }, { r: 'R4', R: 12 }] }, { r: 'R5', R: 2 }] } },
];
let reqCount = 0;
/** Mida i dibuix d'un arbre sèrie-paral·lel com a esquema. */
function measure(n) {
  if (n.r) return { w: 100, h: 88 };
  const ch = (n.s || n.p).map(measure);
  if (n.s) return { w: ch.reduce((a, c) => a + c.w, 0), h: Math.max(...ch.map((c) => c.h)) };
  return { w: Math.max(...ch.map((c) => c.w)) + 40, h: ch.reduce((a, c) => a + c.h, 0) };
}
function drawTree(n, x, y, path, sel, simplifiable, values) {
  const m = measure(n); let out = '';
  const id = path.join('.');
  const isSel = sel === id; const canSimp = simplifiable.has(id);
  if (n.r) {
    const lab = n.r; const eq = n.eq;
    out += `<g class="mx-res${isSel ? ' sel' : ''}" data-path="${id}"><line x1="${x}" y1="${y}" x2="${x + 30}" y2="${y}"/><rect x="${x + 30}" y="${y - 9}" width="40" height="18" class="${eq ? 'eq' : ''}"/><line x1="${x + 70}" y1="${y}" x2="${x + 100}" y2="${y}"/>
      <text x="${x + 50}" y="${y - 16}" text-anchor="middle" class="mx-lab">${lab}</text><text x="${x + 50}" y="${y + 28}" text-anchor="middle" class="mx-val">${fmt(n.R, 2)} Ω</text>
      ${values?.[lab] ? `<text x="${x + 50}" y="${y + 42}" text-anchor="middle" class="mx-vi"><tspan class="t-v">${fmt(values[lab].V, 2)} V</tspan> · <tspan class="t-i">${fmt(values[lab].I, 3)} A</tspan></text>` : ''}</g>`;
    return { svg: out, w: m.w };
  }
  const ch = n.s || n.p;
  if (n.s) {
    let cx = x;
    ch.forEach((c, i) => { const r = drawTree(c, cx, y, [...path, i], sel, simplifiable, values); out += r.svg; cx += measure(c).w; });
  } else {
    let cy = y - m.h / 2;
    const ys = [];
    ch.forEach((c, i) => { const cm = measure(c); const yy = cy + cm.h / 2; ys.push(yy); const r = drawTree(c, x + 20, yy, [...path, i], sel, simplifiable, values); out += r.svg; if (cm.w < m.w - 40) out += `<line x1="${x + 20 + cm.w}" y1="${yy}" x2="${x + m.w - 20}" y2="${yy}" class="mx-wire"/>`; cy += cm.h; });
    out += `<line x1="${x}" y1="${y}" x2="${x + 20}" y2="${y}" class="mx-wire"/><line x1="${x + m.w - 20}" y1="${y}" x2="${x + m.w}" y2="${y}" class="mx-wire"/>`;
    out += `<line x1="${x + 20}" y1="${ys[0]}" x2="${x + 20}" y2="${ys[ys.length - 1]}" class="mx-wire"/><line x1="${x + m.w - 20}" y1="${ys[0]}" x2="${x + m.w - 20}" y2="${ys[ys.length - 1]}" class="mx-wire"/>`;
    out += `<circle cx="${x + 20}" cy="${y}" r="3.5" class="mx-dot"/><circle cx="${x + m.w - 20}" cy="${y}" r="3.5" class="mx-dot"/>`;
  }
  if (canSimp || isSel) out = `<g class="mx-group${isSel ? ' sel' : ''}" data-path="${id}"><rect x="${x + 4}" y="${y - m.h / 2 + 2}" width="${m.w - 8}" height="${m.h - 4}" rx="10" class="mx-box ${n.s ? 'ser' : 'par'}"/>${out}</g>`;
  return { svg: out, w: m.w };
}
const getAt = (t, path) => path.reduce((n, i) => (n.s || n.p)[i], t);
function simplifiableGroups(t, path = [], acc = new Set()) {
  if (t.r) return acc;
  const ch = t.s || t.p;
  if (ch.every((c) => c.r)) acc.add(path.join('.'));
  ch.forEach((c, i) => simplifiableGroups(c, [...path, i], acc));
  return acc;
}

function mixedSection(el) {
  let L = 0; let tree; let history = []; let sel = null; let phase = 'reduce'; let values = null;
  const stage = h('div', { class: 'sim-stage paper mx-stage', style: { height: '380px' } });
  const stepBox = h('div', { class: 'panel-card' });
  const lvlSeg = seg({ options: MIXED.filter((m, i) => i < 3 || isAdv()).map((m, i) => ({ value: i, label: m.lvl })), value: 0, onchange: (v) => { L = v; reset(); } });
  const engineCheck = h('div', { class: 'model-note' });
  function reset() { tree = JSON.parse(JSON.stringify(MIXED[L].tree)); history = []; sel = null; phase = 'reduce'; values = null; reqCount = 0; paint(); verify(); }
  function paint() {
    const groups = phase === 'reduce' ? simplifiableGroups(tree) : new Set();
    const m = measure(tree);
    const W = Math.max(560, m.w + 160); const H = Math.max(260, m.h + 140);
    const { svg } = drawTree(tree, 100, H / 2 - 10, [], sel, groups, values);
    stage.innerHTML = `<svg viewBox="0 0 ${W} ${H}"><g class="mx">
      <path d="M100 ${H / 2 - 10} H60 V${H - 40} H${100 + m.w + 40} V${H / 2 - 10} H${100 + m.w}" class="mx-wire"/>
      <g transform="translate(60 ${(H / 2 - 10 + H - 40) / 2}) rotate(270)" class="symg" style="color:var(--sym)">${PARTS.battery.symbol(makeComponent('battery', 'x'))}</g>
      <text x="40" y="${(H / 2 - 10 + H - 40) / 2 + 4}" text-anchor="end" class="mx-lab">${MIXED[L].V} V</text>${svg}</g></svg>`;
    const Rt = reqTree(tree);
    if (phase === 'reduce') {
      if (tree.r) {
        phase = 'total';
      } else {
        stepBox.replaceChildren(...[h('h3', {}, 'Pas 1 · Simplifica'), h('p', {}, sel ? 'Calcula la resistència equivalent del grup seleccionat:' : 'Toca un grup marcat (verd = sèrie, lila = paral·lel) per simplificar-lo.'), sel ? reqInput() : null,
          h('div', { class: 'act-actions' }, h('button', { class: 'btn', disabled: !history.length || null, onclick: undo }, icon('undo'), 'Desfés'))].filter(Boolean));
        return;
      }
    }
    if (phase === 'total') {
      const It = MIXED[L].V / Rt;
      stepBox.replaceChildren(h('h3', {}, 'Pas 2 · Resistència total i intensitat'), h('div', { class: 'formula' }, `Rt = ${fmt(Rt, 2)} Ω`), totalInput(It));
    }
    if (phase === 'back') {
      const res = solveTree(MIXED[L].tree, MIXED[L].V);
      stepBox.replaceChildren(h('h3', {}, 'Pas 3 · Torna al circuit original'), h('p', {}, 'Amb la intensitat total i la llei d\'Ohm, calculem cada component:'),
        h('table', { class: 'table' }, h('tr', {}, h('th', {}, ''), h('th', {}, 'R'), h('th', {}, 'V'), h('th', {}, 'I'), h('th', {}, 'P')),
          ...Object.entries(res.parts).map(([k, p]) => h('tr', {}, h('td', {}, k), h('td', { class: 'num' }, `${fmt(p.R, 1)} Ω`), h('td', { class: 'num t-v' }, `${fmt(p.V, 2)} V`), h('td', { class: 'num t-i' }, `${fmt(p.I, 3)} A`), h('td', { class: 'num' }, `${fmt(p.P, 2)} W`)))),
        h('div', { class: 'act-actions' }, h('button', { class: 'btn primary', onclick: reset }, icon('reset'), 'Torna a començar')));
    }
  }
  function reqInput() {
    const g = getAt(tree, sel ? sel.split('.').filter(Boolean).map(Number) : []);
    const Rs = (g.s || g.p).map((c) => c.R);
    const ok = g.s ? sumS(...Rs) : sumP(...Rs);
    const inp = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Ω', style: { width: '120px' } });
    const fb = h('div', { class: 'act-fb' });
    const hint = g.s ? `Sèrie: R = ${Rs.map((r) => fmt(r, 2)).join(' + ')}` : `Paral·lel: 1/R = ${Rs.map((r) => `1/${fmt(r, 2)}`).join(' + ')}`;
    const apply = () => {
      history.push(JSON.stringify(tree));
      const path = sel.split('.').filter(Boolean).map(Number);
      const name = `R${'eq'}${++reqCount}`;
      const node = { r: name, R: ok, eq: true };
      if (!path.length) tree = node; else { const parent = getAt(tree, path.slice(0, -1)); (parent.s || parent.p)[path[path.length - 1]] = node; }
      // un grup de 1 fill es col·lapsa
      tree = collapse(tree);
      sel = null; paint();
    };
    const check = h('button', { class: 'btn primary', onclick: () => {
      const v = parseNum(inp.value);
      if (Math.abs(v - ok) <= 0.02 * ok + 0.01) { fb.className = 'act-fb good'; fb.textContent = 'Correcte!'; setTimeout(apply, 500); }
      else if (g.p && Math.abs(v - sumS(...Rs)) < 0.02 * ok + 0.01) { fb.className = 'act-fb bad'; fb.textContent = 'Has sumat les resistències com si estiguessin en sèrie.'; }
      else if (g.s && Math.abs(v - sumP(...Rs)) < 0.02 * ok + 0.01) { fb.className = 'act-fb bad'; fb.textContent = 'Has aplicat la fórmula del paral·lel, però estan en sèrie.'; }
      else { fb.className = 'act-fb bad'; fb.textContent = 'No és correcte. Revisa la fórmula.'; }
    } }, 'Comprova');
    return h('div', {}, h('div', { class: 'formula' }, hint), h('div', { class: 'act-in' }, inp, h('span', { class: 'unit' }, 'Ω'), check, h('button', { class: 'btn ghost', onclick: () => { inp.value = fmt(ok, 2); } }, 'Mostra')), fb);
  }
  function totalInput(It) {
    const inp = h('input', { type: 'text', inputmode: 'decimal', style: { width: '120px' } }); const fb = h('div', { class: 'act-fb' });
    return h('div', {}, h('p', {}, `Calcula la intensitat total: It = V / Rt = ${MIXED[L].V} / ${fmt(reqTree(tree), 2)}`), h('div', { class: 'act-in' }, inp, h('span', { class: 'unit' }, 'A'),
      h('button', { class: 'btn primary', onclick: () => {
        const v = parseNum(inp.value);
        if (Math.abs(v - It) <= 0.02 * It + 0.002) { fb.className = 'act-fb good'; fb.textContent = 'Correcte!'; setTimeout(() => { phase = 'back'; tree = JSON.parse(JSON.stringify(MIXED[L].tree)); values = solveTree(MIXED[L].tree, MIXED[L].V).parts; paint(); mark('activities', `b8-mixt-${L}`, { done: true, ok: true }); }, 500); }
        else { fb.className = 'act-fb bad'; fb.textContent = 'Recorda: I = V / R.'; }
      } }, 'Comprova'), h('button', { class: 'btn ghost', onclick: () => { inp.value = fmt(It, 3); } }, 'Mostra')), fb);
  }
  function undo() { if (history.length) { tree = JSON.parse(history.pop()); sel = null; paint(); } }
  function verify() {
    // Comprovació amb el motor general (anàlisi nodal) del mateix circuit
    const { comps, wires } = treeToCircuit(MIXED[L].tree, MIXED[L].V);
    import('../engine/solver.js').then(({ solve }) => {
      const r = solve({ components: comps, wires });
      const t = solveTree(MIXED[L].tree, MIXED[L].V);
      engineCheck.textContent = `Comprovació amb el motor general: It = ${fmt(Math.abs(r.comp.B.I), 3)} A (per agrupacions: ${fmt(t.It, 3)} A).`;
    });
  }
  stage.addEventListener('click', (e) => {
    const g = e.target.closest('.mx-group'); if (!g || phase !== 'reduce') return;
    const groups = simplifiableGroups(tree);
    if (groups.has(g.dataset.path)) { sel = g.dataset.path; paint(); }
  });
  reset();
  el.append(intro('Circuit mixt pas a pas', 'Simplifica els grups en sèrie i en paral·lel fins a obtenir la resistència total. Després torna enrere per calcular cada component.', lvlSeg.el),
    h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, stage, h('div', { class: 'sim-note' }, 'Grups marcats en verd: en sèrie. En lila: en paral·lel. Les resistències equivalents es dibuixen ratllades.')), h('div', { class: 'side' }, stepBox, engineCheck)),
    panel('Mètode', keyList(['1. Identifica els components en sèrie i els que estan en paral·lel.', '2. Calcula les resistències equivalents dels grups en paral·lel (1/R = 1/R1 + 1/R2).', '3. Suma les que queden en sèrie fins arribar a Rt.', '4. Calcula It = V / Rt.', '5. Torna enrere aplicant la llei d\'Ohm a cada part.']),
      modelNote('No tots els circuits es poden simplificar per agrupacions en sèrie i paral·lel (per exemple, un pont de resistències). En aquests casos cal l\'anàlisi de nusos, que és el que fa el motor del laboratori.')));
}
function collapse(n) {
  if (n.r) return n;
  const k = n.s ? 's' : 'p';
  let ch = n[k].map(collapse);
  ch = ch.flatMap((c) => (c[k] ? c[k] : [c]));
  if (ch.length === 1) return ch[0];
  return { [k]: ch };
}
function treeToCircuit(tree, V) {
  let id = 0;
  const comps = [{ id: 'B', type: 'battery', props: { V, r: 0 }, state: {} }];
  const wires = [];
  const node = () => { const j = `J${++id}`; comps.push({ id: j, type: 'junction', props: {}, state: {} }); return { c: j, t: 'n' }; };
  const wire = (a, b) => wires.push({ id: `w${wires.length}`, a, b });
  const build = (n, a, b) => {
    if (n.r) { comps.push({ id: n.r, type: 'resistor', props: { R: n.R, Pmax: 1e9 }, state: {} }); wire(a, { c: n.r, t: 'a' }); wire({ c: n.r, t: 'b' }, b); return; }
    if (n.p) { n.p.forEach((c) => build(c, a, b)); return; }
    let cur = a;
    n.s.forEach((c, i) => { const nxt = i === n.s.length - 1 ? b : node(); build(c, cur, nxt); cur = nxt; });
  };
  build(tree, { c: 'B', t: 'pos' }, { c: 'B', t: 'neg' });
  return { comps, wires };
}

function comparatorSection(el) {
  let R1 = 15; let R2 = 15; let V = 6;
  const mk = (kind) => {
    if (kind === 's') return lay({ B: ['supply', -180, 0, 270, { V }], L1: ['lamp', -40, -100, 0, { R: R1, Vn: 6 }], L2: ['lamp', 120, -100, 0, { R: R2, Vn: 6 }] }, [['B.pos', 'L1.a'], ['L1.b', 'L2.a'], ['L2.b', 'B.neg']]);
    if (kind === 'p') return lay({ B: ['supply', -180, 0, 270, { V }], L1: ['lamp', 0, 0, 90, { R: R1, Vn: 6 }], L2: ['lamp', 140, 0, 90, { R: R2, Vn: 6 }] }, [['B.pos', 'L1.a'], ['B.pos', 'L2.a'], ['L1.b', 'B.neg'], ['L2.b', 'B.neg']]);
    return lay({ B: ['supply', -180, 0, 270, { V }], L3: ['lamp', -40, -100, 0, { R: R1, Vn: 6 }], N: ['junction', 60, -100], L1: ['lamp', 60, 0, 90, { R: R1, Vn: 6 }], L2: ['lamp', 180, 0, 90, { R: R2, Vn: 6 }], M: ['junction', 60, 100] },
      [['B.pos', 'L3.a'], ['L3.b', 'N.n'], ['N.n', 'L1.a'], ['N.n', 'L2.a'], ['L1.b', 'M.n'], ['L2.b', 'M.n'], ['M.n', 'B.neg']]);
  };
  const kinds = [['s', 'Sèrie'], ['p', 'Paral·lel'], ['m', 'Mixt (L3 + L1 ∥ L2)']];
  const models = kinds.map(([k]) => new CircuitModel(mk(k)));
  const views = []; const infos = [];
  let revealed = false;
  const cols = kinds.map(([k, t], i) => {
    const st = h('div', { class: 'xstage sim-stage mat', style: { minHeight: '260px' } });
    const info = h('footer', { class: 'cmp-info' }); infos.push(info);
    const col = h('div', { class: 'xview' }, h('header', {}, t), st, info);
    setTimeout(() => views.push(new CircuitView(st, models[i], { mode: 'real', padding: 30, layers: { values: false } })), 0);
    return col;
  });
  function paint() {
    models.forEach((m, i) => {
      const r = m.result; const It = Math.abs(r.comp.B.I);
      const lamps = m.circuit.components.filter((c) => c.type === 'lamp');
      infos[i].innerHTML = revealed ? `Rt = <b>${fmt(V / It, 2)} Ω</b> · It = <b class="t-i">${fmt(It, 3)} A</b> · Pt = <b>${fmt(V * It, 2)} W</b><br>${lamps.map((c) => `${c.id}: ${fmt(Math.abs(r.comp[c.id].V), 2)} V · ${fmt(Math.abs(r.comp[c.id].I), 3)} A · ${fmt(Math.abs(r.comp[c.id].P), 2)} W · llum ${Math.round(Math.min(1.6, r.comp[c.id].brightness) * 100)} %`).join('<br>')}` : 'Fes la predicció per veure els valors';
    });
  }
  const set = (fn) => { models.forEach((m) => { fn(m); m.update(); }); paint(); };
  const sV = slider({ label: 'Tensió (igual per als tres)', min: 1, max: 12, step: 0.5, value: V, unit: 'V', color: 'var(--c-voltage)', oninput: (v) => { V = v; set((m) => { m.comp('B').props.V = v; }); } });
  const sR = slider({ label: 'Resistència de L2', min: 5, max: 60, step: 1, value: R2, unit: 'Ω', color: 'var(--c-res)', oninput: (v) => { R2 = v; set((m) => { m.comp('L2').props.R = v; }); } });
  models.forEach((m) => m.on((k) => { if (k === 'solve') paint(); }));
  paint();
  el.append(intro('Comparador simultani', 'Les mateixes bombetes i el mateix generador connectats de tres maneres diferents.'),
    predict({ id: 'cmp-brillen', q: 'Amb dues bombetes iguals, en quina connexió brillen més?', options: ['En sèrie', 'En paral·lel', 'Igual en les dues'], correct: 1, explain: 'En paral·lel cada bombeta rep tota la tensió del generador; en sèrie es reparteix entre les dues.', onAnswer: () => { revealed = true; paint(); } }),
    h('div', { class: 'explorer scene3', style: { marginTop: '12px' } }, cols),
    h('div', { class: 'sim-row', style: { marginTop: '12px' } }, panel('Controls', sV.el, sR.el, h('button', { class: 'btn small', onclick: () => { revealed = true; paint(); } }, 'Mostra els valors')),
      panel('Conclusions', keyList(['La resistència equivalent més petita és la del paral·lel: és on el generador dona més intensitat i més potència.', 'En sèrie, la tensió es reparteix i les bombetes brillen menys.', 'Al mixt, L3 rep tota la intensitat i brilla més que L1 i L2.']))));
  return () => { views.forEach((v) => v.destroy()); models.forEach((m) => m.destroy()); };
}

function cellsSection(el) {
  let n = 2; let mode = 's'; let inv = false; let mixV = false;
  const host = h('div'); let model = null; let sim = null; let unsub = null;
  const pill = h('span', { class: 'status-pill off' });
  const rV = readout('Tensió a la bombeta', 'v'); const rI = readout('Intensitat', 'i'); const rD = readout('Durada relativa', 'e');
  const nSeg = seg({ options: [1, 2, 3].map((v) => ({ value: v, label: `${v} pil${v > 1 ? 'es' : 'a'}` })), value: n, onchange: (v) => { n = v; build(); } });
  const mSeg = seg({ options: [{ value: 's', label: 'En sèrie' }, { value: 'p', label: 'En paral·lel' }], value: mode, onchange: (v) => { mode = v; build(); } });
  const invT = toggle({ label: 'Inverteix l\'última pila', onchange: (v) => { inv = v; build(); } });
  const mixT = toggle({ label: 'Posa una pila de 4,5 V entre les d\'1,5 V', onchange: (v) => { mixV = v; build(); } });
  function build() {
    unsub?.(); sim?.view.destroy(); model?.destroy();
    const comps = {}; const wires = [];
    for (let i = 0; i < n; i++) {
      const V = mixV && i === n - 1 && n > 1 ? 4.5 : 1.5;
      const flip = inv && i === n - 1 && n > 1;
      if (mode === 's') comps[`B${i + 1}`] = ['battery', -220, 100 - i * 100, flip ? 90 : 270, { V }];
      else comps[`B${i + 1}`] = ['battery', -220 + i * 120, 0, flip ? 90 : 270, { V }];
    }
    comps.L = ['lamp', 220, 0, 90, { R: 10, Vn: 3 }];
    if (mode === 's') {
      for (let i = 0; i < n - 1; i++) wires.push([`B${i + 1}.pos`, `B${i + 2}.neg`]);
      wires.push([`B${n}.pos`, 'L.a'], ['L.b', 'B1.neg']);
    } else {
      for (let i = 0; i < n; i++) { wires.push([`B${i + 1}.pos`, 'L.a', { mid: -120 }], [`B${i + 1}.neg`, 'L.b', { mid: 140 }]); }
    }
    model = new CircuitModel(lay(comps, wires));
    sim = circuitSim(model, { mode: 'schem', height: 360, layers: { values: true } });
    host.replaceChildren(sim.el);
    unsub = model.on((k) => { if (k === 'solve') paint(); });
    paint();
  }
  function paint() {
    const r = model.result; const L = r.comp.L;
    rV.set(fmtU(Math.abs(L.V), 'V')); rI.set(fmtU(Math.abs(L.I), 'A'));
    rD.set(mode === 'p' && r.status === 'closed' ? `× ${n}` : r.status === 'closed' ? '× 1' : '—');
    const [t, k] = statusOf(r); pill.textContent = r.issues.length ? issueText(model, r.issues[0])[0] : t; pill.className = `status-pill ${r.status === 'conflict' ? 'bad' : k}`;
  }
  build();
  el.append(intro('Connexió de piles', 'Combina piles d\'1,5 V en sèrie o en paral·lel i observa la tensió i la durada.', nSeg.el, mSeg.el),
    h('div', { class: 'sim-row' }, host, h('div', { class: 'side' }, h('div', { class: 'readouts' }, rV.el, rI.el, rD.el), pill, panel('Variacions', invT.el, mixT.el),
      panel('Recorda', keyList(['<b>En sèrie</b> (+ amb −): les tensions se sumen si la polaritat és additiva. Si n\'inverteixes una, es resta.', '<b>En paral·lel</b> (piles iguals): la tensió és la d\'una pila, però duren més: la <b>capacitat</b> (càrrega que poden donar) se suma.', 'No es poden connectar en paral·lel piles de tensions diferents: una es descarregaria a través de l\'altra.'])),
      idea('Connectar piles reals en paral·lel requereix que siguin iguals i en el mateix estat de càrrega. No ho facis sense supervisió.', 'danger'),
      modelNote('Durada relativa: model conceptual. La capacitat d\'una pila es mesura en ampere-hores (A·h); la tensió, en volts. Són magnituds diferents.'))));
  return () => { unsub?.(); sim?.view.destroy(); model?.destroy(); };
}

export const sections = { serie: seriesSection, parallel: parallelSection, mixt: mixedSection, comparador: comparatorSection, piles: cellsSection };

export default function b8(main, rest) {
  return blockPage(main, 'b8', rest, sections);
}
