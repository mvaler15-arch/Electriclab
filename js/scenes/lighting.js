/** Comparació de tecnologies d'il·luminació i escenes conceptuals (halògena, fluorescent). */
import { h } from '../ui/dom.js';
import { fmt } from '../engine/format.js';
import { seg } from '../ui/controls.js';

// Valors orientatius per obtenir uns 800 lúmens (llum similar a una bombeta clàssica de 60 W)
const TECH = [
  { id: 'inc', name: 'Incandescent', W: 60, life: 1000, col: '#e8590c' },
  { id: 'hal', name: 'Halògena', W: 42, life: 2000, col: '#f08c00' },
  { id: 'cfl', name: 'Fluorescent compacta', W: 14, life: 8000, col: '#1098ad' },
  { id: 'led', name: 'LED', W: 9, life: 25000, col: '#2b8a3e' },
];

export function lightingCompare() {
  let hours = 3;
  const rows = h('div', { class: 'light-rows' });
  const hoursSeg = seg({ options: [1, 3, 6].map((v) => ({ value: v, label: `${v} h/dia` })), value: hours, label: 'Hores d\'ús', onchange: (v) => { hours = v; paint(); } });
  function paint() {
    rows.replaceChildren(...TECH.map((t) => {
      const kwh = (t.W * hours * 365) / 1000;
      const light = 800;
      const heat = t.W - light / (t.id === 'inc' ? 1e9 : 1e9); // tota la potència acaba sent calor, una part passa per llum
      const lightShare = { inc: 0.05, hal: 0.07, cfl: 0.2, led: 0.35 }[t.id];
      return h('div', { class: 'light-row' },
        h('div', { class: 'lr-name' }, h('b', {}, t.name), h('small', {}, `vida ≈ ${fmt(t.life, 0)} h`)),
        h('div', { class: 'lr-bars' },
          h('div', { class: 'lr-bar' }, h('span', { class: 'lb-label' }, 'Llum'), h('i', { style: { width: '100%', background: 'var(--c-energy)' } }), h('em', {}, '≈ 800 lm')),
          h('div', { class: 'lr-bar' }, h('span', { class: 'lb-label' }, 'Potència'), h('i', { style: { width: `${(t.W / 60) * 100}%`, background: t.col } }), h('em', {}, `${t.W} W`)),
          h('div', { class: 'lr-bar' }, h('span', { class: 'lb-label' }, 'Calor'), h('i', { style: { width: `${((t.W * (1 - lightShare)) / 60) * 100}%`, background: 'var(--c-res)', opacity: '.6' } }), h('em', {}, `${Math.round((1 - lightShare) * 100)} %`))),
        h('div', { class: 'lr-kwh' }, h('b', {}, `${fmt(kwh, 0)} kWh`), h('small', {}, 'a l\'any')));
    }));
  }
  paint();
  const el = h('div', { class: 'panel-card' }, h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '10px' } },
    h('b', {}, 'Mateixa quantitat de llum (≈ 800 lúmens)'), hoursSeg.el),
    rows,
    h('p', { class: 'model-note' }, 'La lluminositat es mesura en lúmens (lm) i la potència elèctrica en watts (W): no són el mateix. Una bombeta LED de 9 W fa tanta llum com una incandescent de 60 W perquè transforma molta menys energia en calor. Valors orientatius.'));
  return { el, destroy() {} };
}

export function conceptLamp(kind) {
  const stage = h('div', { class: 'sim-stage dark', style: { height: '320px' } });
  let on = true;
  const btn = h('button', { class: 'btn', onclick: () => { on = !on; paint(); btn.textContent = on ? 'Apaga' : 'Encén'; } }, 'Apaga');
  function paint() {
    if (kind === 'halogen') {
      stage.innerHTML = `<svg viewBox="0 0 400 320">${on ? '<circle cx="200" cy="130" r="120" fill="url(#g-glow)"/>' : ''}
        <ellipse cx="200" cy="130" rx="40" ry="70" fill="url(#g-glass)" stroke="#9fb2c8" stroke-width="2"/>
        ${Array.from({ length: 10 }, (_, i) => `<circle cx="${175 + (i * 37) % 50}" cy="${80 + (i * 23) % 100}" r="4" fill="#a59cff" opacity=".8"><animate attributeName="cy" values="${80 + (i * 23) % 100};${90 + (i * 31) % 90};${80 + (i * 23) % 100}" dur="${2 + i % 3}s" repeatCount="indefinite"/></circle>`).join('')}
        <path d="M188 200 L188 150 M212 200 L212 150" stroke="#9aa2ad" stroke-width="3"/><path d="M188 150 q4 -10 8 0 q4 -10 8 0 q4 -10 8 0" stroke="${on ? '#fff6c8' : '#777'}" stroke-width="3" fill="none"/>
        <rect x="176" y="200" width="48" height="30" fill="url(#g-steel-h)"/><path d="M186 230 v40 M214 230 v40" stroke="#c9ced6" stroke-width="4"/>
        <text x="250" y="80" fill="#c3bcff" font-size="13">gas halogen</text><text x="230" y="160" fill="#ffe8a3" font-size="13">filament</text></svg>`;
    } else {
      stage.innerHTML = `<svg viewBox="0 0 400 320">${on ? '<rect x="20" y="90" width="360" height="90" rx="45" fill="#fff" opacity=".18" filter="url(#f-soft)"/>' : ''}
        <rect x="40" y="110" width="320" height="50" rx="25" fill="${on ? '#f8f9ff' : '#d0d4dc'}" stroke="#9fb2c8" stroke-width="3"/>
        <rect x="46" y="116" width="308" height="38" rx="19" fill="none" stroke="#e9ecf2" stroke-width="5" opacity=".8"/>
        <rect x="20" y="118" width="26" height="34" rx="4" fill="url(#g-steel-h)"/><rect x="354" y="118" width="26" height="34" rx="4" fill="url(#g-steel-h)"/>
        ${on ? Array.from({ length: 12 }, (_, i) => `<g><circle cx="${70 + i * 24}" cy="135" r="3" fill="#a59cff"><animate attributeName="cx" values="${60 + i * 24};${84 + i * 24}" dur="0.6s" repeatCount="indefinite"/></circle><path d="M${70 + i * 24} 128 l4 -10" stroke="#c77dff" stroke-width="2" stroke-dasharray="2 2"/></g>`).join('') : ''}
        <text x="60" y="200" fill="#c3bcff" font-size="13">1 · descàrrega elèctrica en el gas → radiació ultraviolada (invisible)</text>
        <text x="60" y="222" fill="#ffe8a3" font-size="13">2 · la pols fluorescent del tub la transforma en llum visible</text></svg>`;
    }
  }
  paint();
  const el = h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar' }, btn));
  return { el, destroy() {} };
}
