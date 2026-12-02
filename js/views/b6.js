/** Bloc 6 · Magnituds elèctriques */
import { h, icon, toast } from '../ui/dom.js';
import { blockPage, intro, panel, idea, keyList, modelNote, readout, predict, seg, lay, circuitSim, isAdv, isVisual, formula, toggle } from './common.js';
import { slider } from '../ui/controls.js';
import { CircuitModel } from '../lab/model.js';
import { fmt, fmtU, parseNum } from '../engine/format.js';
import { reducedMotion } from '../state.js';

const RHO = { coure: [1.7e-8, 'Coure', '#d9822b'], alumini: [2.8e-8, 'Alumini', '#ced4da'], ferro: [1.0e-7, 'Ferro', '#868e96'], nicrom: [1.1e-6, 'Nicrom', '#9c6644'] };

function resistanceSection(el) {
  const st = { mat: 'nicrom', L: 1, S: 0.5 }; // L en m, S en mm²
  const model = new CircuitModel(lay({ B: ['battery', -180, 0, 270, { V: 4.5 }], A: ['ammeter', 0, -100], K: ['resistor', 180, 0, 90, { R: 2.2, Pmax: 1e6 }], L: ['lamp', 0, 100, 180, { R: 3, Vn: 1.5 }] },
    [['B.pos', 'A.pos'], ['A.com', 'K.a'], ['K.b', 'L.a'], ['L.b', 'B.neg']]));
  const wire = h('div', { class: 'sim-stage paper', style: { height: '230px' } });
  const sim = circuitSim(model, { mode: 'schem', height: 280, layers: { values: true } });
  const R = () => (RHO[st.mat][0] * st.L) / (st.S * 1e-6);
  const rR = readout('Resistència del fil', 'r'); const rI = readout('Intensitat', 'i');
  const matSeg = seg({ options: Object.entries(RHO).map(([value, v]) => ({ value, label: v[1] })), value: st.mat, onchange: (v) => { st.mat = v; upd(); } });
  const sL = slider({ label: 'Longitud', min: 0.2, max: 5, step: 0.1, value: st.L, unit: 'm', color: 'var(--c-res)', oninput: (v) => { st.L = v; upd(); } });
  const sS = slider({ label: 'Gruix (secció)', min: 0.1, max: 2, step: 0.05, value: st.S, unit: 'mm²', color: 'var(--c-res)', oninput: (v) => { st.S = v; upd(); } });
  const adv = h('div', { class: 'formula' });
  function upd() {
    model.comp('K').props.R = Math.max(0.001, R()); model.update();
  }
  function paint() {
    const r = R(); const I = Math.abs(model.result.meters.A.value);
    rR.set(fmtU(r, 'Ω')); rI.set(fmtU(I, 'A'));
    const len = 60 + st.L * 92; const thick = 3 + st.S * 10;
    const dots = Math.round(4 + Math.min(1, I / 1.5) * 18);
    wire.innerHTML = `<svg viewBox="0 0 600 230"><path d="M40 110 H${40 + len}" stroke="${RHO[st.mat][2]}" stroke-width="${thick}" stroke-linecap="round"/>
      <path d="M40 110 H${40 + len}" stroke="var(--c-current)" stroke-width="${Math.min(thick * 0.5, 6)}" stroke-dasharray="4 ${Math.max(6, 60 - dots * 2.5)}" class="flow" style="animation-duration:${(16 / (10 + I * 80)).toFixed(2)}s"/>
      <text x="40" y="${110 - thick / 2 - 12}" class="xsvg-num">${RHO[st.mat][1]} · ${fmt(st.L, 1)} m · ${fmt(st.S, 2)} mm²</text>
      <text x="40" y="200" class="xsvg-text">Fil llarg → més resistència · fil gruixut → menys resistència · el material també hi influeix</text></svg>`;
    adv.innerHTML = `R = ρ · L / S = ${fmt(RHO[st.mat][0] * 1e6, 3)}·10⁻⁶ Ω·m · ${fmt(st.L, 2)} m / ${fmt(st.S, 2)}·10⁻⁶ m² = <b class="t-r">${fmt(r, 3)} Ω</b>`;
  }
  const unsub = model.on((k) => { if (k === 'solve') paint(); });
  upd();
  el.append(intro('Resistència elèctrica', 'La resistència és la dificultat que ofereix un material al pas del corrent. Es mesura en ohms (Ω). Canvia el fil i observa la bombeta i l\'amperímetre.'),
    h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, wire, h('div', { class: 'sim-bar', style: { display: 'block' } }, matSeg.el, sL.el, sS.el)),
      h('div', { class: 'side' }, h('div', { class: 'readouts' }, rR.el, rI.el), sim.el)),
    h('div', { class: 'sim-row' }, h('div', { class: 'side' },
      predict({ id: 'res-llarg', q: 'Si fas el fil el doble de llarg, la resistència…', options: ['es redueix a la meitat', 'es duplica', 'no canvia'], correct: 1, explain: 'La resistència és proporcional a la longitud: el doble de llarg, el doble de resistència.' }),
      panel('Conclusions', keyList(['Els metalls ofereixen poca resistència; els plàstics, molta.', 'Cables <b>llargs</b> → més resistència. Cables <b>prims</b> → més resistència.', 'Més resistència → menys intensitat (amb la mateixa tensió).']))),
    panel('Nivell avançat: la resistivitat', isAdv() ? adv : h('p', {}, 'Canvia al nivell Avançat per veure la relació R = ρ · L / S.'), modelNote('Valors de resistivitat a 20 °C. La bombeta del circuit és de 1,5 V perquè els fils tenen poca resistència.'))));
  return () => { unsub(); sim.view.destroy(); model.destroy(); };
}

function voltageSection(el) {
  let V = 4.5; let t = 0;
  const model = new CircuitModel(lay({ B: ['battery', -180, 0, 270, { V }], L: ['lamp', 180, 0, 90, { R: 15, Vn: 9 }], V: ['voltmeter', 360, 0, 90] },
    [['B.pos', 'L.a'], ['L.b', 'B.neg'], ['V.pos', 'L.a'], ['V.com', 'L.b']]));
  const sim = circuitSim(model, { mode: 'schem', height: 300, layers: { voltage: true } });
  const water = h('div', { class: 'sim-stage paper', style: { height: '300px' } });
  const sV = slider({ label: 'Tensió de la pila', min: 0, max: 9, step: 0.5, value: V, unit: 'V', color: 'var(--c-voltage)', oninput: (v) => { V = v; model.comp('B').props.V = v; model.update(); } });
  const rV = readout('Voltímetre', 'v'); const rI = readout('Intensitat', 'i');
  let raf = 0; let last = performance.now();
  const loop = (now) => {
    const dt = reducedMotion() ? 0 : Math.min(0.05, (now - last) / 1000); last = now;
    const I = Math.abs(model.result.comp.L.I); t += dt * (0.2 + I * 2);
    const hh = 20 + V * 16;
    const drops = I > 0.01 ? Array.from({ length: 10 }, (_, i) => { const s = ((i / 10 + t) % 1); let x; let y; if (s < 0.3) { x = 110; y = 200 - hh - 10 + (hh * 0 ); x = 110 + (s / 0.3) * 0; y = 220 - (s / 0.3) * (hh + 20); } else if (s < 0.6) { x = 110 + ((s - 0.3) / 0.3) * 280; y = 200 - hh; } else { x = 390; y = 200 - hh + ((s - 0.6) / 0.4) * (hh + 20); } return `<circle cx="${x}" cy="${y}" r="5" fill="#4dabf7"/>`; }).join('') : '';
    water.innerHTML = `<svg viewBox="0 0 520 300">
      <rect x="80" y="${200 - hh - 30}" width="60" height="${hh + 50}" fill="#d0ebff" stroke="#74c0fc"/><rect x="80" y="${200 - hh - 30}" width="60" height="20" fill="#4dabf7"/>
      <rect x="360" y="190" width="60" height="40" fill="#d0ebff" stroke="#74c0fc"/><rect x="360" y="210" width="60" height="20" fill="#4dabf7"/>
      <path d="M140 ${200 - hh} H360 V200" stroke="#74c0fc" stroke-width="12" fill="none"/><path d="M110 230 V250 H390 V230" stroke="#74c0fc" stroke-width="10" fill="none"/>
      ${drops}
      <g transform="translate(250 ${200 - hh})"><circle r="18" fill="var(--surface)" stroke="#495057" stroke-width="2"/><g transform="rotate(${t * 300})">${[0, 90, 180, 270].map((a) => `<rect x="-2" y="-16" width="4" height="12" fill="#495057" transform="rotate(${a})"/>`).join('')}</g></g>
      <g transform="translate(110 250)"><circle r="14" fill="#e03131"/><text y="5" text-anchor="middle" fill="#fff" font-weight="800">P</text></g>
      <line x1="30" y1="${200 - hh - 20}" x2="30" y2="220" stroke="var(--c-voltage)" stroke-width="3" marker-end="url(#m-arrow)" marker-start="url(#m-arrow)"/><text x="36" y="${210 - hh / 2}" class="xsvg-num" style="fill:var(--c-voltage)">Δh</text>
      <text x="250" y="30" text-anchor="middle" class="xsvg-text">Bomba = pila · diferència d'altura = tensió · cabal d'aigua = intensitat · turbina = bombeta</text></svg>`;
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  const unsub = model.on((k) => { if (k === 'solve') { rV.set(fmtU(model.result.meters.V.value, 'V')); rI.set(fmtU(Math.abs(model.result.comp.L.I), 'A')); } });
  model.update();
  el.append(intro('Tensió o voltatge', 'La tensió és la diferència de potencial entre dos punts. És el que «empeny» els electrons pel circuit. Es mesura en volts (V).'),
    h('div', { class: 'sim-row even' }, h('div', { class: 'sim' }, water, h('div', { class: 'sim-note' }, 'Analogia hidràulica')), sim.el),
    h('div', { class: 'sim-row' }, panel('Controls', sV.el, h('div', { class: 'readouts' }, rV.el, rI.el), idea('Activa la capa de tensions: cada punt del circuit mostra el seu potencial respecte del born −. La tensió de la bombeta és la diferència entre els seus dos borns.')),
      h('div', { class: 'side' },
        panel('Què és la tensió?', keyList(['És la diferència de potencial elèctric entre dos punts.', 'Equival a l\'<b>energia</b> que rep cada unitat de càrrega (1 V = 1 J per coulomb).', 'Més tensió → més intensitat en un mateix receptor → la bombeta fa més llum.', 'Pila: 1,5 V · pila de petaca: 4,5 V · endoll: 230 V (eficaços).'])),
        idea('<b>Limitacions de l\'analogia:</b> l\'aigua necessita una canonada plena i cau per gravetat; en un circuit, els electrons ja són a tot el cable i és el camp elèctric qui els mou. A més, si un cable «es trenca» no s\'escampa res.', 'warn'))));
  return () => { cancelAnimationFrame(raf); unsub(); sim.view.destroy(); model.destroy(); };
}

function intensitySection(el) {
  let I = 0.3; let t = 0; let counting = false; let count = 0; let elapsed = 0; let result = null;
  const stage = h('div', { class: 'sim-stage dark', style: { height: '300px' } });
  const sI = slider({ label: 'Intensitat del corrent (model)', min: 0.05, max: 1, step: 0.05, value: I, unit: 'A', color: 'var(--c-current)', oninput: (v) => { I = v; } });
  const res = h('div', { class: 'formula' }, 'Prem «Compta durant 5 s»');
  const btn = h('button', { class: 'btn primary', onclick: () => { counting = true; count = 0; elapsed = 0; result = null; res.textContent = 'Comptant…'; } }, icon('play'), 'Compta durant 5 s');
  const dots = Array.from({ length: 40 }, (_, i) => ({ x: i * 15 }));
  let raf = 0; let last = performance.now();
  const loop = (now) => {
    const dt = reducedMotion() ? 0.016 : Math.min(0.05, (now - last) / 1000); last = now;
    const v = 60 * I; // px/s: cada marcador representa una quantitat fixa de càrrega
    for (const d of dots) {
      const ox = d.x; d.x += v * dt; if (d.x > 600) d.x -= 600;
      if (counting && ox < 300 && d.x >= 300) count++;
    }
    if (counting) { elapsed += dt; if (elapsed >= 5) { counting = false; result = count; const q = count * 0.1; res.innerHTML = `Han passat <b>${count}</b> marcadors (cada un = 0,1 C) en 5 s → Q = ${fmt(q, 1)} C → <b class="t-i">I = Q / t = ${fmt(q / 5, 2)} A = ${fmt(q / 5 * 1000, 0)} mA</b>`; } }
    stage.innerHTML = `<svg viewBox="0 0 600 300"><rect x="0" y="110" width="600" height="80" fill="#7a3f12"/><rect x="0" y="110" width="600" height="80" fill="url(#g-copper)" opacity=".35"/>
      ${dots.map((d) => `<circle cx="${d.x}" cy="150" r="7" fill="#4dabf7"/>`).join('')}
      <rect x="296" y="96" width="8" height="108" fill="${counting ? '#ffd43b' : '#adb5bd'}"/><text x="300" y="88" text-anchor="middle" fill="#ffd43b" font-size="13">secció</text>
      <text x="20" y="40" fill="#dee2e6" font-size="15">${counting ? `Temps: ${fmt(elapsed, 1)} s · comptats: ${count}` : result != null ? `Resultat: ${result} marcadors en 5 s` : 'Cada marcador representa una quantitat de càrrega (0,1 C)'}</text>
      <text x="20" y="260" fill="#adb5bd" font-size="12">Representació didàctica: compta la càrrega que travessa la secció en un interval de temps.</text></svg>`;
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  const conv = h('div', { class: 'conv' });
  const cin = h('input', { type: 'text', value: '0,25', inputmode: 'decimal', style: { width: '90px' } });
  const cout = h('b', {});
  const doConv = () => { const v = parseNum(cin.value); cout.textContent = Number.isFinite(v) ? `${fmt(v, 4)} A = ${fmt(v * 1000, 1)} mA` : '—'; };
  cin.addEventListener('input', doConv); doConv();
  conv.append(h('label', {}, 'Converteix: ', cin, ' A → '), cout);
  el.append(intro('Intensitat', 'La intensitat és la quantitat de càrrega que travessa una secció del conductor cada segon. Es mesura en amperes (A).'),
    h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar', style: { display: 'block' } }, sI.el, btn)),
      h('div', { class: 'side' }, res, panel('Recorda', formula('<span class="t-i">I</span> = Q / t'), keyList(['Q: càrrega (coulombs, C) · t: temps (s) · I: intensitat (A).', '1 A = 1 C cada segon.', '1 A = 1000 mA · 1 mA = 0,001 A.']), conv),
        idea('La intensitat <b>no</b> és la velocitat de cada electró: és quanta càrrega passa per segon. Hi pot haver molta intensitat amb electrons que avancen molt a poc a poc, perquè n\'hi ha moltíssims.', 'warn'),
        predict({ id: 'mA', q: '0,05 A són…', options: ['5 mA', '50 mA', '500 mA'], correct: 1, explain: '0,05 × 1000 = 50 mA.' }))));
  return () => cancelAnimationFrame(raf);
}

const DEVICES = [
  { n: 'Assecador de cabells', V: 230, P: 1000 }, { n: 'Microones', V: 230, P: 800 }, { n: 'Bombeta LED', V: 230, P: 9 },
  { n: 'Carregador del mòbil', V: 5, P: 10 }, { n: 'Bombeta de la pila', V: 4.5, P: 0.9 }, { n: 'Motor de cotxe elèctric', V: 400, P: 40000 },
];
function powerSection(el) {
  const model = new CircuitModel(lay({ B: ['supply', -180, 0, 270, { V: 6 }], L1: ['lamp', 60, 0, 90, { R: 12, Vn: 6 }], L2: ['lamp', 200, 0, 90, { R: 24, Vn: 6 }] },
    [['B.pos', 'L1.a'], ['B.pos', 'L2.a'], ['L1.b', 'B.neg'], ['L2.b', 'B.neg']]));
  const sim = circuitSim(model, { mode: 'real', height: 300, layers: { power: true } });
  const sV = slider({ label: 'Tensió de la font', min: 0, max: 9, step: 0.5, value: 6, unit: 'V', color: 'var(--c-voltage)', oninput: (v) => { model.comp('B').props.V = v; model.update(); } });
  const tbl = h('table', { class: 'table' });
  const unsub = model.on((k) => {
    if (k !== 'solve') return;
    const rows = ['L1', 'L2'].map((id) => { const r = model.result.comp[id]; return h('tr', {}, h('td', {}, id), h('td', { class: 'num' }, fmtU(Math.abs(r.V), 'V')), h('td', { class: 'num' }, fmtU(Math.abs(r.I), 'A')), h('td', { class: 'num' }, `${fmt(Math.abs(r.V), 2)} · ${fmt(Math.abs(r.I), 3)} = ${fmtU(Math.abs(r.P), 'W')}`)); });
    tbl.replaceChildren(h('tr', {}, h('th', {}, ''), h('th', {}, 'V'), h('th', {}, 'I'), h('th', {}, 'P = V · I')), ...rows);
  });
  model.update();
  const dev = h('div', { class: 'devices' }, DEVICES.map((d) => h('div', { class: 'device' }, h('b', {}, d.n), h('span', { class: 'num' }, `${fmt(d.V, 1)} V · ${fmt(d.P, 1)} W`), h('small', {}, `I = P / V = ${fmtU(d.P / d.V, 'A')}`),
    h('i', { style: { width: `${Math.max(2, Math.log10(d.P + 1) / 4.6 * 100)}%` } }))));
  el.append(intro('Potència elèctrica', 'La potència és l\'energia que transforma un receptor cada segon. Es mesura en watts (W).'),
    h('div', { class: 'sim-row' }, sim.el, h('div', { class: 'side' }, panel('Les dues bombetes', sV.el, tbl), formula('<span class="t-p">P</span> = <span class="t-v">V</span> · <span class="t-i">I</span>'),
      idea('La bombeta L1 té menys resistència: hi passa més intensitat i té <b>més potència</b>, per això fa més llum.'))),
    h('h3', {}, 'Etiquetes de característiques'), h('p', { class: 'lead' }, 'Els aparells no indiquen la resistència, sinó la tensió de funcionament i la potència. Amb P = V · I en pots calcular la intensitat.'), dev,
    h('div', { class: 'sim-row', style: { marginTop: '14px' } }, predict({ id: 'pot-assecador', q: 'Què vol dir la inscripció 230 V / 1000 W d\'un assecador?', options: ['Que gasta 1000 W cada hora', 'Que connectat a 230 V transforma 1000 J d\'energia cada segon', 'Que la seva resistència és de 1000 Ω'], correct: 1, explain: '1 W = 1 J/s: a 230 V, l\'assecador transforma 1000 joules d\'energia cada segon (la intensitat és 1000/230 ≈ 4,3 A).' }),
      panel('Unitats', keyList(['1 kW = 1000 W.', 'Potència = energia / temps → 1 W = 1 J/s.', 'L\'energia consumida es calcula multiplicant la potència pel temps (bloc 7).']))));
  return () => { unsub(); sim.view.destroy(); model.destroy(); };
}

function ohmSection(el) {
  const model = new CircuitModel(lay({ B: ['supply', -200, 0, 270, { V: 4.5 }], A: ['ammeter', -20, -120], K: ['resistor', 160, 0, 90, { R: 9, Pmax: 1e6 }], V: ['voltmeter', 320, 0, 90] },
    [['B.pos', 'A.pos'], ['A.com', 'K.a'], ['K.b', 'B.neg'], ['V.pos', 'K.a'], ['V.com', 'K.b']]));
  let hide = false; let unknown = 'I'; const log = [];
  const sim = circuitSim(model, { mode: 'real', height: 300 });
  const sV = slider({ label: 'Tensió (V)', min: 0, max: 12, step: 0.5, value: 4.5, unit: 'V', color: 'var(--c-voltage)', oninput: (v) => { model.comp('B').props.V = v; model.update(); } });
  const sR = slider({ label: 'Resistència (R)', min: 1, max: 60, step: 1, value: 9, unit: 'Ω', color: 'var(--c-res)', oninput: (v) => { model.comp('K').props.R = v; model.update(); } });
  const tri = h('div', { class: 'ohm-tri' }); const steps = h('div', { class: 'steps-box' }); const graph = h('div', { class: 'sim-stage paper', style: { height: '300px' } });
  const tblBody = h('tbody');
  const hideT = toggle({ label: 'Amaga els resultats (calcula-ho tu primer)', onchange: (v) => { hide = v; paint(); } });
  const unkSeg = seg({ options: [{ value: 'V', label: 'Busco V' }, { value: 'I', label: 'Busco I' }, { value: 'R', label: 'Busco R' }], value: unknown, label: 'Magnitud desconeguda', onchange: (v) => { unknown = v; paint(); } });
  const record = h('button', { class: 'btn', onclick: () => { const r = model.result; log.push({ V: r.meters.V.value, I: r.meters.A.value, R: model.comp('K').props.R }); paint(); } }, icon('plus'), 'Registra la mesura');
  function paint() {
    const r = model.result; const V = r.meters.V.value; const I = r.meters.A.value; const R = model.comp('K').props.R;
    const show = (s) => (hide ? '?' : s);
    const cover = { V: 'V', I: 'I', R: 'R' };
    tri.innerHTML = `<svg viewBox="0 0 220 190">
      <path d="M110 10 L210 180 L10 180 Z" fill="var(--surface)" stroke="var(--sym)" stroke-width="2.5"/><line x1="52" y1="105" x2="168" y2="105" stroke="var(--sym)" stroke-width="2.5"/><line x1="110" y1="105" x2="110" y2="180" stroke="var(--sym)" stroke-width="2.5"/>
      ${['V', 'I', 'R'].map((m) => { const [x, y] = { V: [110, 82], I: [70, 158], R: [150, 158] }[m]; const col = { V: 'var(--c-voltage)', I: 'var(--c-current)', R: 'var(--c-res)' }[m]; return `<g data-m="${m}" style="cursor:pointer"><circle cx="${x}" cy="${y - 10}" r="24" fill="${unknown === m ? col : 'transparent'}" opacity="${unknown === m ? 0.2 : 1}"/><text x="${x}" y="${y}" text-anchor="middle" font-size="30" font-weight="800" fill="${col}">${m}</text></g>`; }).join('')}</svg>`;
    const f = { V: ['V = R · I', `V = ${fmt(R, 1)} Ω · ${fmt(I, 3)} A`, `${fmt(R * I, 2)} V`], I: ['I = V / R', `I = ${fmt(V, 2)} V / ${fmt(R, 1)} Ω`, `${fmt(V / R, 3)} A`], R: ['R = V / I', `R = ${fmt(V, 2)} V / ${fmt(I, 3)} A`, I > 1e-9 ? `${fmt(V / I, 1)} Ω` : '—'] }[unknown];
    steps.innerHTML = `<div><small>1. Fórmula (tapa la ${unknown} al triangle)</small><b>${f[0]}</b></div><div><small>2. Substitueix els valors amb les unitats</small><b>${f[1]}</b></div><div><small>3. Resultat</small><b class="${unknown === 'V' ? 't-v' : unknown === 'I' ? 't-i' : 't-r'}">${show(f[2])}</b></div>`;
    // Gràfica I–V amb diverses resistències (mateixos eixos i escales)
    const Rs = [5, 10, 20, 40];
    const X = (v) => 50 + v * 36; const Y = (i) => 260 - i * 200;
    graph.innerHTML = `<svg viewBox="0 0 520 300"><line x1="50" y1="260" x2="500" y2="260" stroke="var(--sym)"/><line x1="50" y1="260" x2="50" y2="30" stroke="var(--sym)"/>
      ${[0, 2, 4, 6, 8, 10, 12].map((v) => `<line x1="${X(v)}" y1="260" x2="${X(v)}" y2="264" stroke="var(--sym)"/><text x="${X(v)}" y="278" text-anchor="middle" class="xsvg-text">${v}</text>`).join('')}
      ${[0, 0.25, 0.5, 0.75, 1].map((i) => `<line x1="46" y1="${Y(i)}" x2="500" y2="${Y(i)}" stroke="var(--line)" /><text x="42" y="${Y(i) + 4}" text-anchor="end" class="xsvg-text">${fmt(i, 2)}</text>`).join('')}
      ${Rs.map((rr) => { const vmax = Math.min(12, rr * 1.1); return `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(vmax)}" y2="${Y(vmax / rr)}" stroke="var(--c-res)" stroke-opacity="${rr === R ? 1 : 0.3}" stroke-width="2"/><text x="${X(vmax) + 4}" y="${Y(vmax / rr) - 4}" class="xsvg-text">${rr} Ω</text>`; }).join('')}
      ${!Rs.includes(R) ? `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(Math.min(12, R * 1.1))}" y2="${Y(Math.min(12, R * 1.1) / R)}" stroke="var(--c-res)" stroke-width="2.5"/>` : ''}
      ${log.map((p) => `<circle cx="${X(p.V)}" cy="${Y(p.I)}" r="4" fill="var(--c-current)"/>`).join('')}
      ${hide ? '' : `<circle cx="${X(V)}" cy="${Y(Math.min(1.1, I))}" r="7" fill="var(--c-voltage)" stroke="#fff" stroke-width="2"/>`}
      <text x="500" y="250" text-anchor="end" class="xsvg-num">V (volts)</text><text x="56" y="26" class="xsvg-num">I (amperes)</text></svg>`;
    tblBody.replaceChildren(...log.map((p, i) => h('tr', {}, h('td', {}, i + 1), h('td', { class: 'num' }, fmt(p.V, 2)), h('td', { class: 'num' }, fmt(p.I, 3)), h('td', { class: 'num' }, fmt(p.R, 1)), h('td', { class: 'num' }, p.I > 1e-9 ? fmt(p.V / p.I, 1) : '—'))));
  }
  tri.addEventListener('click', (e) => { const m = e.target.closest('[data-m]')?.dataset.m; if (m) { unknown = m; unkSeg.set(m); paint(); } });
  const unsub = model.on((k) => { if (k === 'solve') paint(); });
  model.update();
  el.append(intro('Laboratori de la llei d\'Ohm', 'Modifica la tensió i la resistència. Els instruments mesuren la intensitat i la tensió. Descobreix la relació abans de fer servir la fórmula.'),
    h('div', { class: 'sim-row' }, sim.el, h('div', { class: 'side' }, panel('Controls', sV.el, sR.el, hideT.el), h('div', { class: 'panel-card' }, h('h3', {}, 'Triangle de la llei d\'Ohm'), tri, unkSeg.el, steps))),
    h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, graph, h('div', { class: 'sim-note' }, 'Corbes intensitat-tensió de diversos resistors (mateixos eixos i escales). Com més resistència, menys pendent.')),
      h('div', { class: 'side' }, panel('Registre de mesures', record, h('table', { class: 'table', style: { marginTop: '8px' } }, h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'V (V)'), h('th', {}, 'I (A)'), h('th', {}, 'R (Ω)'), h('th', {}, 'V/I'))), tblBody)),
        predict({ id: 'ohm-doble', q: 'Si dupliques la tensió i mantens la resistència, la intensitat…', options: ['es duplica', 'es redueix a la meitat', 'no canvia'], correct: 0, explain: 'I = V / R: la intensitat és proporcional a la tensió.' }),
        isAdv() ? idea('<b>Avançat:</b> un resistor és un conductor òhmic (gràfica recta). Una bombeta real no ho és: quan el filament s\'escalfa la seva resistència augmenta i la corba I–V es corba.') : null)));
  return () => { unsub(); sim.view.destroy(); model.destroy(); };
}

export const sections = { resistencia: resistanceSection, tensio: voltageSection, intensitat: intensitySection, potencia: powerSection, ohm: ohmSection };

export default function b6(main, rest) {
  return blockPage(main, 'b6', rest, sections);
}
