import { h, icon } from '../ui/dom.js';
import { BLOCKS, SPACES } from '../data/blocks.js';
import { store } from '../state.js';
import { CircuitModel } from '../lab/model.js';
import { CircuitView } from '../lab/view.js';
import { lay } from './common.js';
import { PARTS } from '../art/parts.js';
import { makeComponent } from '../engine/models.js';

const sym = (type, state = {}, extra = '') => {
  const c = makeComponent(type, 'x', {}, state);
  return `<g class="symg">${PARTS[type].symbol(c, {})}</g>${extra}`;
};
const real = (type, state = {}, r = {}) => PARTS[type].real(makeComponent(type, 'x', {}, state), r);

/** Il·lustracions petites de cada parada del recorregut. */
const ART = {
  b1: `<g transform="translate(150 60)"><circle r="9" fill="#e03131"/><circle cx="6" cy="-5" r="7" fill="#868e96"/><circle cx="-5" cy="5" r="7" fill="#e03131" opacity=".9"/>
       ${[0, 60, 120].map((a) => `<ellipse rx="60" ry="20" fill="none" stroke="var(--line-2)" stroke-width="1.5" transform="rotate(${a})"/>`).join('')}
       <circle cx="60" cy="0" r="6" fill="#1f6feb"/><circle cx="-30" cy="-35" r="6" fill="#1f6feb"/><circle cx="-30" cy="35" r="6" fill="#1f6feb"/></g>`,
  b2: `<g transform="translate(150 60)"><rect x="-130" y="-22" width="260" height="44" rx="22" fill="#e8590c" opacity=".2"/><rect x="-130" y="-14" width="260" height="28" rx="14" fill="url(#g-copper)"/>
       ${Array.from({ length: 9 }, (_, i) => `<circle cx="${-110 + i * 28}" cy="${(i % 3) * 8 - 8}" r="4" fill="#343a46"/>`).join('')}
       <path d="M-60 -32 h120" stroke="#1f6feb" stroke-width="3" marker-end="url(#m-arrow)"/></g>`,
  b3: `<g transform="translate(150 70) scale(.85)">${real('lamp', {}, { brightness: 1 })}</g><g transform="translate(60 92) scale(.6)">${real('battery')}</g><g transform="translate(240 92) scale(.6)">${real('switch', { closed: true })}</g>`,
  b4: `<g transform="translate(150 60) scale(1.15)"><path d="M-90 -30 h180 v60 h-180 z" fill="none" stroke="var(--sym)" stroke-width="1.6"/>
       <g transform="translate(-90 0) rotate(90)">${sym('battery')}</g><g transform="translate(0 -30)">${sym('switch')}</g><g transform="translate(90 0) rotate(90)">${sym('lamp')}</g></g>`,
  b5: `<g transform="translate(95 80)">${real('pushNO')}</g><g transform="translate(205 80)">${real('changeover')}</g>`,
  b6: `<g transform="translate(150 62)"><path d="M0 -48 L56 42 L-56 42 Z" fill="var(--surface)" stroke="var(--sym)" stroke-width="2"/><line x1="-34" y1="6" x2="34" y2="6" stroke="var(--sym)" stroke-width="2"/><line x1="0" y1="6" x2="0" y2="42" stroke="var(--sym)" stroke-width="2"/>
       <text y="-8" text-anchor="middle" font-size="24" font-weight="800" fill="var(--c-voltage)">V</text><text x="-20" y="34" text-anchor="middle" font-size="20" font-weight="800" fill="var(--c-current)">I</text><text x="20" y="34" text-anchor="middle" font-size="20" font-weight="800" fill="var(--c-res)">R</text></g>`,
  b7: `<g transform="translate(150 66)"><path d="M-70 0 L0 -50 L70 0" fill="none" stroke="var(--sym)" stroke-width="3" stroke-linejoin="round"/><rect x="-56" y="-4" width="112" height="56" fill="var(--surface)" stroke="var(--sym)" stroke-width="2"/>
       <rect x="-40" y="10" width="26" height="22" fill="#ffe066" stroke="var(--sym)"/><rect x="14" y="10" width="26" height="22" fill="var(--stage)" stroke="var(--sym)"/><text x="0" y="-12" text-anchor="middle" font-size="14" font-weight="800" fill="var(--c-energy)">kWh</text>
       <path d="M80 30 c 10 -20 30 -20 34 -40 c -24 2 -38 16 -34 40z" fill="#2b8a3e" opacity=".85"/></g>`,
  b8: `<g transform="translate(150 60) scale(.85)"><path d="M-110 -40 h220 M-110 40 h220 M-110 -40 v80 M110 -40 v80" fill="none" stroke="var(--sym)" stroke-width="2"/>
       <g transform="translate(-110 0) rotate(90)">${sym('battery')}</g><g transform="translate(-30 -40)">${sym('lamp')}</g>
       <path d="M30 -40 v-0 M40 -40 v80 M90 -40 v80" stroke="var(--sym)" stroke-width="2"/><g transform="translate(40 0) rotate(90)">${sym('lamp')}</g><g transform="translate(90 0) rotate(90)">${sym('lamp')}</g>
       <circle cx="40" cy="-40" r="4" fill="var(--sym)"/><circle cx="40" cy="40" r="4" fill="var(--sym)"/></g>`,
};

export function homeView(main) {
  const visited = store.progress.visited || {};
  const heroStage = h('div', { class: 'hero-sim' });
  const model = new CircuitModel(lay({
    B: ['battery', -160, 20, 0, { V: 4.5 }],
    S: ['switch', 0, -70, 0, {}, { closed: true }],
    L: ['lamp', 160, 20, 0],
  }, [['B.pos', 'S.a'], ['S.b', 'L.a'], ['L.b', 'B.neg']]));
  const view = new CircuitView(heroStage, model, { mode: 'real', padding: 50, selectable: false });
  heroStage.append(h('div', { class: 'hint' }, 'Toca l\'interruptor per obrir i tancar el circuit'));

  const stops = BLOCKS.map((b) => h('a', { class: `stop${Object.keys(visited).some((k) => k.startsWith(b.id)) ? ' visited' : ''}`, href: `#/${b.id}` },
    h('span', { class: 'num' }, b.n),
    h('div', { class: 'art', html: `<svg viewBox="0 0 300 125" preserveAspectRatio="xMidYMid meet">${ART[b.id]}</svg>` }),
    h('div', { class: 'body' }, h('h3', {}, b.short), h('p', {}, b.lead))));

  main.append(h('div', { class: 'home view-enter' },
    h('section', { class: 'home-hero' },
      h('div', {},
        h('div', { class: 'eyebrow' }, 'Tecnologia i Digitalització · 2n d\'ESO'),
        h('h1', {}, 'Electro', h('span', { class: 'bolt' }, 'Lab')),
        h('div', { class: 'tagline' }, 'Connecta, experimenta i descobreix l\'electricitat.'),
        h('p', {}, 'Observa què passa dins dels cables, munta circuits amb components reals, transforma\'ls en esquemes i descobreix les lleis de l\'electricitat experimentant.'),
        h('div', { class: 'hero-actions' },
          h('a', { class: 'btn primary', href: '#/b1' }, icon('play'), 'Comença el recorregut'),
          h('a', { class: 'btn', href: '#/laboratori' }, icon('circuit'), 'Obre el laboratori'),
          h('a', { class: 'btn', href: '#/b5/control' }, 'Elements de control'))),
      heroStage),
    h('div', { class: 'section-head' }, h('h2', {}, 'El recorregut de la unitat'), h('span', { class: 'chip' }, 'Pots entrar a qualsevol bloc')),
    h('div', { class: 'route' }, h('div', { class: 'route-track' }, stops)),
    h('div', { class: 'section-head' }, h('h2', {}, 'Espais de treball')),
    h('div', { class: 'spaces' }, SPACES.map((s) => h('a', { class: 'space', href: `#/${s.id}` }, h('span', { class: 'ic' }, icon(s.icon)), h('div', {}, h('b', {}, s.title), h('span', {}, s.desc))))),
    h('div', { class: 'section-head' }, h('h2', {}, 'Codi de colors')),
    h('div', { class: 'legend-colors' },
      h('span', {}, h('i', { style: { background: 'var(--c-energy)' } }), 'Energia i il·luminació'),
      h('span', {}, h('i', { style: { background: 'var(--c-current)' } }), 'Intensitat de corrent'),
      h('span', {}, h('i', { style: { background: 'var(--c-voltage)' } }), 'Tensió i pol positiu'),
      h('span', {}, h('i', { style: { background: 'var(--c-neg)' } }), 'Pol negatiu'),
      h('span', {}, h('i', { style: { background: 'var(--c-res)' } }), 'Resistència i calor'),
      h('span', {}, h('i', { style: { background: 'var(--c-ok)' } }), 'Funcionament correcte'),
      h('span', {}, h('i', { style: { background: 'var(--danger)' } }), 'Avaria o perill')),
    h('p', { class: 'model-note', style: { marginTop: '10px' } }, 'Aquests colors són didàctics. No són els colors normalitzats dels cables d\'una instal·lació elèctrica real (fase, neutre i terra).'),
  ));
  return () => { view.destroy(); model.destroy(); };
}
