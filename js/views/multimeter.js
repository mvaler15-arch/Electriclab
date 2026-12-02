/** Polímetre virtual: selector, sondes i mesures reals calculades pel motor. */
import { h, icon, toast } from '../ui/dom.js';
import { intro, panel, idea, keyList, modelNote, lay, seg, toggle } from './common.js';
import { CircuitModel } from '../lab/model.js';
import { CircuitView } from '../lab/view.js';
import { fmt } from '../engine/format.js';
import { beep } from '../ui/sound.js';
import { mark, store } from '../state.js';
import { issueText } from '../lab/messages.js';

const MODES = [
  { id: 'off', label: 'OFF', type: null, ang: -120 },
  { id: 'V', label: 'V⎓', type: 'voltmeter', ang: -60, desc: 'Tensió contínua: connecta les sondes en paral·lel amb l\'element.' },
  { id: 'A', label: 'A⎓', type: 'ammeter', ang: 0, desc: 'Intensitat contínua: obre el circuit i intercala el polímetre en sèrie. La sonda vermella va al born A.' },
  { id: 'R', label: 'Ω', type: 'ohmmeter', ang: 60, desc: 'Resistència: el component ha d\'estar desconnectat i sense alimentació.' },
  { id: 'C', label: '·)))', type: 'ohmmeter', ang: 120, desc: 'Continuïtat: xiula si hi ha un camí de resistència molt baixa (cable bé, contacte tancat).' },
];

const TASKS = [
  { id: 'vpila', t: 'Mesura la tensió de la pila', test: (s) => s.mode === 'V' && s.between('B.pos', 'B.neg') && Math.abs(Math.abs(s.val) - 4.5) < 0.05 },
  { id: 'vl1', t: 'Mesura la caiguda de tensió a la bombeta L1', test: (s) => s.mode === 'V' && s.between('L1.a', 'L1.b') && Math.abs(s.val) > 0.5 },
  { id: 'i', t: 'Mesura la intensitat que circula pel circuit', test: (s) => s.mode === 'A' && Math.abs(s.val) > 0.05 && !s.short },
  { id: 'rl', t: 'Mesura la resistència de la bombeta L2 desconnectada', test: (s) => s.mode === 'R' && s.between('L2.a', 'L2.b') && Math.abs(s.val - 15) < 0.5 },
  { id: 'cont', t: 'Comprova la continuïtat d\'un cable (sense alimentació)', test: (s) => s.mode === 'C' && s.val != null && s.val < 1 },
];

export function multimeterView(main) {
  let mode = 'V';
  const base = () => lay({
    B: ['battery', -220, 0, 270], S: ['switch', -60, -120, 0, {}, { closed: true }], L1: ['lamp', 100, -120], L2: ['lamp', 220, 0, 90],
    MM: ['voltmeter', 0, 140, 0, {}, {}, { label: 'Polímetre' }],
  }, [['B.pos', 'S.a'], ['S.b', 'L1.a'], ['L1.b', 'L2.a'], ['L2.b', 'B.neg']]);
  const model = new CircuitModel(base());
  const meterSvg = h('div', { class: 'mm-wrap' });
  const stage = h('div', { class: 'canvas sim-stage mat', style: { height: '460px', position: 'relative', flex: 'none' } });
  const view = new CircuitView(stage, model, { mode: 'real', editable: true, padding: 60, layers: { current: false, labels: true } });
  const status = h('div', { class: 'idea', role: 'status', 'aria-live': 'polite' });
  const tasksEl = h('ol', { class: 'guide' });
  const done = new Set(Object.keys(store.progress.meter || {}));
  let hidden = true;
  const hideT = toggle({ label: 'Resultats ocults (només es poden conèixer amb el polímetre)', checked: true, onchange: (v) => { hidden = v; view.setLayers({ current: !v, values: !v }); } });

  function setMode(m) {
    mode = m;
    const mm = model.comp('MM');
    const M = MODES.find((x) => x.id === m);
    if (M.type && mm.type !== M.type) { mm.type = M.type; }
    model.update();
  }
  function reading() {
    const r = model.result; const M = MODES.find((x) => x.id === mode);
    if (!M.type) return { txt: '', val: null };
    const m = r.meters.MM;
    const probes = model.circuit.wires.filter((w) => w.a.c === 'MM' || w.b.c === 'MM');
    if (probes.length < 2) return { txt: mode === 'A' ? ' 0.000' : mode === 'V' ? ' 0.00' : ' 0.L', val: null, none: true };
    if (mode === 'V') return { txt: (m.value >= 0 ? ' ' : '-') + Math.abs(m.value).toFixed(2), val: m.value, unit: 'V' };
    if (mode === 'A') {
      if (r.issues.some((i) => i.type === 'ammeterShort')) return { txt: 'FUSE', val: null, short: true };
      return { txt: (m.value >= 0 ? ' ' : '-') + Math.abs(m.value).toFixed(3), val: m.value, unit: 'A' };
    }
    if (m.error === 'powered') return { txt: 'Err', val: null, err: true };
    if (m.value === Infinity) return { txt: ' 0.L', val: Infinity };
    return { txt: m.value >= 1000 ? `${(m.value / 1000).toFixed(2)}k` : m.value.toFixed(1), val: m.value, unit: 'Ω' };
  }
  function between(a, b) {
    const ends = model.circuit.wires.filter((w) => w.a.c === 'MM' || w.b.c === 'MM').map((w) => (w.a.c === 'MM' ? w.b : w.a)).map((e) => `${e.c}.${e.t}`);
    const node = (k) => { const [c, t] = k.split('.'); return model.result.nodes[`${c}:${t}`]; };
    // compara per nodes elèctrics: un extrem connectat al mateix node que «a» i l'altre al de «b»
    const sameNode = (p, q) => p === q || connected(p, q);
    return ends.length === 2 && ((sameNode(ends[0], a) && sameNode(ends[1], b)) || (sameNode(ends[0], b) && sameNode(ends[1], a)));
  }
  function connected(p, q) {
    // dos borns units directament per cables (mateix node)
    const adj = new Map();
    for (const w of model.circuit.wires) { if (w.a.c === 'MM' || w.b.c === 'MM') continue; const x = `${w.a.c}.${w.a.t}`; const y = `${w.b.c}.${w.b.t}`; (adj.get(x) || adj.set(x, []).get(x)).push(y); (adj.get(y) || adj.set(y, []).get(y)).push(x); }
    const seen = new Set([p]); const st = [p];
    while (st.length) { const n = st.pop(); if (n === q) return true; for (const m of adj.get(n) || []) if (!seen.has(m)) { seen.add(m); st.push(m); } }
    return false;
  }
  function paint() {
    const rd = reading(); const M = MODES.find((x) => x.id === mode);
    const redSock = mode === 'A' ? 'A' : 'VΩ';
    meterSvg.innerHTML = `<svg viewBox="0 0 260 420" class="mm-svg">
      <rect x="10" y="10" width="240" height="400" rx="26" fill="#f2c230" stroke="#b38b12" stroke-width="2"/><rect x="24" y="24" width="212" height="372" rx="18" fill="#2b2f36"/>
      <rect x="40" y="40" width="180" height="78" rx="6" fill="#c8d6b0" stroke="#7d8b67"/>
      <text x="212" y="98" text-anchor="end" font-family="ui-monospace,monospace" font-size="44" font-weight="700" fill="${rd.err || rd.short ? '#b02a2a' : '#1f2a12'}">${mode === 'off' ? '' : rd.txt.replace('.', ',')}</text>
      <text x="48" y="58" font-size="12" font-weight="700" fill="#1f2a12">${mode === 'off' ? '' : M.label}</text>
      <text x="212" y="112" text-anchor="end" font-size="13" font-weight="700" fill="#1f2a12">${rd.unit || ''}</text>
      <g transform="translate(130 225)"><circle r="62" fill="#3a3f47" stroke="#555"/>
        ${MODES.map((m) => { const a = (m.ang - 90) * Math.PI / 180; return `<g class="mm-pos" data-m="${m.id}" style="cursor:pointer"><circle cx="${Math.cos(a) * 84}" cy="${Math.sin(a) * 84}" r="17" fill="${m.id === mode ? '#5b4bc4' : 'transparent'}"/><text x="${Math.cos(a) * 84}" y="${Math.sin(a) * 84 + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">${m.label}</text></g>`; }).join('')}
        <g transform="rotate(${M.ang})"><circle r="44" fill="#1f2226" stroke="#666"/><rect x="-6" y="-58" width="12" height="40" rx="4" fill="#e9ecef"/></g></g>
      ${[['A', 60], ['COM', 130], ['VΩ', 200]].map(([n, x]) => `<g><circle cx="${x}" cy="350" r="15" fill="${n === 'COM' ? '#111' : '#b02a2a'}" stroke="#777" stroke-width="2"/><circle cx="${x}" cy="350" r="6" fill="#444"/><text x="${x}" y="382" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${n}</text></g>`).join('')}
      ${mode !== 'off' ? `<path d="M${redSock === 'A' ? 60 : 200} 350 q 20 60 60 60" stroke="#d62828" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M130 350 q -10 60 -40 60" stroke="#111" stroke-width="7" fill="none" stroke-linecap="round"/>` : ''}</svg>`;
    // estat i retroacció
    const r = model.result;
    let msg = M.desc || 'Gira el selector per encendre el polímetre.'; let kind = '';
    if (rd.short) { msg = 'Has connectat l\'amperímetre en paral·lel: es comporta com un cable i provoca un curtcircuit. En un polímetre real es fondria el fusible intern (o es faria malbé). Connecta\'l en sèrie!'; kind = 'danger'; }
    else if (rd.err) { msg = 'L\'ohmímetre detecta tensió: el component està alimentat. Desconnecta\'l del circuit (treu un cable o la pila) abans de mesurar resistències.'; kind = 'warn'; }
    else if (rd.none && mode !== 'off') msg = `${M.desc} Arrossega des dels borns del polímetre (+ vermell i COM negre) fins als punts que vulguis mesurar.`;
    else if (mode === 'V' && rd.val != null && r.comp.L1 && !r.comp.L1.on && Math.abs(rd.val) > 4 && model.circuit.wires.length < 6) { msg = 'Si el voltímetre és en sèrie, la bombeta no s\'encén: un voltímetre té una resistència molt gran. Connecta\'l en paral·lel.'; kind = 'warn'; }
    if (mode === 'C' && rd.val != null && rd.val < 1) beep(120);
    status.className = `idea ${kind}`; status.textContent = msg;
    const s = { mode, val: rd.val, between, short: rd.short };
    for (const t of TASKS) if (!done.has(t.id) && t.test(s)) { done.add(t.id); mark('meter', t.id); toast(`Fet: ${t.t}`); }
    tasksEl.replaceChildren(...TASKS.map((t) => h('li', { class: done.has(t.id) ? 'done' : '' }, t.t)));
  }
  meterSvg.addEventListener('click', (e) => { const g = e.target.closest('.mm-pos'); if (g) setMode(g.dataset.m); });
  const unsub = model.on((k) => { if (k === 'solve' || k === 'edit') paint(); });
  setMode('V');
  const delB = h('button', { class: 'btn', onclick: () => { const id = [...model.selected][0]; if (!id) { toast('Selecciona un cable (toca\'l) per treure\'l'); return; } model.checkpoint(); model.remove([id]); model.changed(); } }, icon('trash'), 'Treu el cable seleccionat');
  const resetB = h('button', { class: 'btn ghost', onclick: () => { const c = base(); model.circuit.components = c.components; model.circuit.wires = c.wires; model.comp('MM').type = MODES.find((x) => x.id === mode).type || 'voltmeter'; model.changed(); view.fit(); } }, icon('reset'), 'Reinicia');
  main.append(h('div', { class: 'lesson view-enter' },
    intro('Polímetre virtual', 'Gira el selector, connecta les sondes i mesura. Els valors els calcula el motor elèctric: només els sabràs si mesures correctament.'),
    h('div', { class: 'mm-layout' }, h('div', { class: 'sim mm-card' }, meterSvg, h('div', { class: 'sim-note' }, 'Toca les posicions del selector.')),
      h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar' }, delB, resetB, h('span', { class: 'spacer' }), hideT.el))),
    h('div', { class: 'sim-row', style: { marginTop: '14px' } }, h('div', { class: 'side' }, status, panel('Activitats', tasksEl, h('a', { class: 'btn small', href: '#/avaria' }, icon('search'), 'Localitza una avaria mesurant'))),
      panel('On i com es connecta', keyList(['<b>Voltímetre</b>: en <b>paral·lel</b> amb l\'element. Mesura la diferència de potencial entre dos punts.', '<b>Amperímetre</b>: en <b>sèrie</b>. Cal obrir el circuit (treure un cable) i intercalar-lo. La sonda vermella al born A.', '<b>Ohmímetre</b>: amb el component <b>aïllat</b> i sense alimentació.', 'La sonda negra sempre al born <b>COM</b>.']),
        modelNote('Instruments ideals: el voltímetre no deixa passar corrent i l\'amperímetre no té resistència.')))));
  return () => { unsub(); view.destroy(); model.destroy(); };
}
