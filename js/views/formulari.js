/** Formulari amb calculadora que aïlla la magnitud desconeguda. */
import { h } from '../ui/dom.js';
import { intro, modelNote, isAdv } from './common.js';
import { fmt, parseNum } from '../engine/format.js';

// Cada fórmula: variables [símbol, nom, unitat], i una funció per aïllar cada variable
const F = [
  { t: 'Llei d\'Ohm', f: 'V = R · I', vars: [['V', 'Tensió', 'V'], ['R', 'Resistència', 'Ω'], ['I', 'Intensitat', 'A']], solve: { V: (x) => x.R * x.I, R: (x) => x.V / x.I, I: (x) => x.V / x.R }, show: { V: 'V = R · I', R: 'R = V / I', I: 'I = V / R' }, cond: 'Per a conductors òhmics (resistors). Unitats: V, Ω, A.' },
  { t: 'Potència elèctrica', f: 'P = V · I', vars: [['P', 'Potència', 'W'], ['V', 'Tensió', 'V'], ['I', 'Intensitat', 'A']], solve: { P: (x) => x.V * x.I, V: (x) => x.P / x.I, I: (x) => x.P / x.V }, show: { P: 'P = V · I', V: 'V = P / I', I: 'I = P / V' }, cond: '1 W = 1 J/s. 1 kW = 1000 W.' },
  { t: 'Energia consumida', f: 'E = P · t', vars: [['E', 'Energia', 'kWh'], ['P', 'Potència', 'kW'], ['t', 'Temps', 'h']], solve: { E: (x) => x.P * x.t, P: (x) => x.E / x.t, t: (x) => x.E / x.P }, show: { E: 'E = P · t', P: 'P = E / t', t: 't = E / P' }, cond: 'Amb P en kW i t en hores, E surt en kWh. (En joules: P en W i t en s.)' },
  { t: 'Cost de l\'energia', f: 'Cost = E · preu', vars: [['C', 'Cost', '€'], ['E', 'Energia', 'kWh'], ['p', 'Preu', '€/kWh']], solve: { C: (x) => x.E * x.p, E: (x) => x.C / x.p, p: (x) => x.C / x.E }, show: { C: 'Cost = E · preu', E: 'E = Cost / preu', p: 'preu = Cost / E' }, cond: 'Només el terme d\'energia de la factura.' },
  { t: 'Intensitat i càrrega', f: 'I = Q / t', vars: [['I', 'Intensitat', 'A'], ['Q', 'Càrrega', 'C'], ['t', 'Temps', 's']], solve: { I: (x) => x.Q / x.t, Q: (x) => x.I * x.t, t: (x) => x.Q / x.I }, show: { I: 'I = Q / t', Q: 'Q = I · t', t: 't = Q / I' }, cond: '1 A = 1 C/s.' },
  { t: 'Resistències en sèrie', f: 'Rt = R1 + R2', vars: [['Rt', 'Total', 'Ω'], ['R1', 'R1', 'Ω'], ['R2', 'R2', 'Ω']], solve: { Rt: (x) => x.R1 + x.R2, R1: (x) => x.Rt - x.R2, R2: (x) => x.Rt - x.R1 }, show: { Rt: 'Rt = R1 + R2', R1: 'R1 = Rt − R2', R2: 'R2 = Rt − R1' }, cond: 'En sèrie: It = I1 = I2 i Vt = V1 + V2.' },
  { t: 'Resistències en paral·lel', f: '1/Rt = 1/R1 + 1/R2', vars: [['Rt', 'Total', 'Ω'], ['R1', 'R1', 'Ω'], ['R2', 'R2', 'Ω']], solve: { Rt: (x) => 1 / (1 / x.R1 + 1 / x.R2), R1: (x) => 1 / (1 / x.Rt - 1 / x.R2), R2: (x) => 1 / (1 / x.Rt - 1 / x.R1) }, show: { Rt: 'Rt = 1 / (1/R1 + 1/R2)', R1: 'R1 = 1 / (1/Rt − 1/R2)', R2: 'R2 = 1 / (1/Rt − 1/R1)' }, cond: 'En paral·lel: Vt = V1 = V2 i It = I1 + I2. Per a dues: Rt = R1·R2 / (R1 + R2).' },
  { t: 'Resistència d\'un conductor', adv: true, f: 'R = ρ · L / S', vars: [['R', 'Resistència', 'Ω'], ['ρ', 'Resistivitat', 'Ω·m'], ['L', 'Longitud', 'm'], ['S', 'Secció', 'm²']], solve: { R: (x) => x['ρ'] * x.L / x.S, L: (x) => x.R * x.S / x['ρ'], S: (x) => x['ρ'] * x.L / x.R, 'ρ': (x) => x.R * x.S / x.L }, show: { R: 'R = ρ·L/S', L: 'L = R·S/ρ', S: 'S = ρ·L/R', 'ρ': 'ρ = R·S/L' }, cond: 'Coure: ρ ≈ 1,7·10⁻⁸ Ω·m. 1 mm² = 10⁻⁶ m².' },
];

export function formulariView(main) {
  const cards = F.filter((f) => !f.adv || isAdv()).map((f) => {
    let unk = f.vars[0][0];
    const inputs = {}; const res = h('div', { class: 'result' }); const solved = h('div', { class: 'solved' });
    const unkSel = h('select', { 'aria-label': 'Magnitud que vols calcular' }, f.vars.map(([s, n]) => h('option', { value: s }, `${n} (${s})`)));
    const box = h('div', { class: 'inputs' });
    const calc = () => {
      const x = {}; let ok = true;
      for (const [s] of f.vars) if (s !== unk) { const v = parseNum(inputs[s].value); if (!Number.isFinite(v)) ok = false; x[s] = v; }
      solved.textContent = f.show[unk];
      if (!ok) { res.textContent = 'Escriu els valors coneguts'; res.className = 'result'; return; }
      const v = f.solve[unk](x);
      if (!Number.isFinite(v)) { res.textContent = 'No es pot calcular (divisió per zero?)'; res.className = 'result err'; return; }
      const u = f.vars.find((a) => a[0] === unk)[2];
      res.textContent = `${unk} = ${Math.abs(v) < 1e-3 && v !== 0 ? v.toExponential(3).replace('.', ',') : fmt(v, 4)} ${u}`; res.className = 'result';
    };
    const build = () => {
      box.replaceChildren(...f.vars.filter(([s]) => s !== unk).map(([s, n, u]) => { inputs[s] ||= h('input', { type: 'text', inputmode: 'decimal' }); inputs[s].oninput = calc; return h('label', {}, `${n} (${u})`, inputs[s]); }));
      calc();
    };
    unkSel.addEventListener('change', () => { unk = unkSel.value; build(); });
    build();
    return h('div', { class: 'formula-card' },
      h('div', { class: 'left' }, h('h3', {}, f.t), h('div', { class: 'formula-big' }, f.f),
        h('div', { class: 'vars' }, f.vars.flatMap(([s, n, u]) => [h('span', { class: 'sym' }, s), h('span', {}, n), h('span', { class: 'unit' }, u)])), h('p', { class: 'cond' }, f.cond)),
      h('div', { class: 'right' }, h('div', { class: 'calc' }, h('label', {}, 'Vull calcular: ', unkSel), box, solved, res)));
  });
  main.append(h('div', { class: 'lesson view-enter' }, intro('Formulari', 'Totes les fórmules de la unitat. Tria la magnitud desconeguda i la calculadora l\'aïlla per tu.'),
    h('div', { class: 'formula-list' }, cards),
    h('h3', { style: { marginTop: '24px' } }, 'Magnituds i unitats'),
    h('table', { class: 'table' }, h('tr', {}, h('th', {}, 'Magnitud'), h('th', {}, 'Símbol'), h('th', {}, 'Unitat'), h('th', {}, 'Instrument')),
      [['Tensió', 'V', 'volt (V)', 'Voltímetre (en paral·lel)'], ['Intensitat', 'I', 'ampere (A)', 'Amperímetre (en sèrie)'], ['Resistència', 'R', 'ohm (Ω)', 'Ohmímetre (sense alimentació)'], ['Potència', 'P', 'watt (W)', 'Vatímetre'], ['Energia', 'E', 'kWh (o joule, J)', 'Comptador'], ['Càrrega', 'Q', 'coulomb (C)', '—']].map((r) => h('tr', {}, r.map((c) => h('td', {}, c))))),
    modelNote('Prefixos: m (mil·li) = 0,001 · k (quilo) = 1000 · M (mega) = 1 000 000.')));
}
