/** Biblioteca interactiva de simbologia: fitxes de components amb mini simulació. */
import { h, icon } from '../ui/dom.js';
import { intro, panel, keyList, predict, seg, svgEl, lay, modelNote } from './common.js';
import { LIB } from '../data/library.js';
import { PARTS, EXTRA_SYMBOLS } from '../art/parts.js';
import { DETAIL, DETAIL_VIEWBOX } from '../art/detail.js';
import { makeComponent } from '../engine/models.js';
import { explorer } from '../widgets/explorer.js';
import { setCrumb } from '../app.js';

const FAMS = [['tots', 'Tots'], ['generador', 'Generadors'], ['conductor', 'Conductors'], ['receptor', 'Receptors'], ['control', 'Control'], ['proteccio', 'Protecció'], ['mesura', 'Mesura']];
const nameOf = (e) => e.name || PARTS[e.type]?.name;
const symOf = (e, alt = false) => (e.type ? `<g class="symg" style="color:var(--sym)">${PARTS[e.type].symbol(makeComponent(e.type, 'x'), {}, { alt })}</g>` : `<g class="symg" style="color:var(--sym)">${EXTRA_SYMBOLS[e.sym]()}</g>`);
const symBox = (e) => (e.type === 'changeover' || e.type === 'crossover' ? '-62 -46 124 92' : ['cross', 'crossjoin', 'junction', 'earth'].includes(e.sym) ? '-50 -36 100 72' : '-50 -36 100 62');
const realOf = (e) => (e.type ? `<svg viewBox="${PARTS[e.type].hit.map((v, i) => (i < 2 ? v - 4 : v + 8)).join(' ')}">${PARTS[e.type].real(makeComponent(e.type, 'x', {}, e.type === 'switch' ? { closed: true } : {}), { brightness: 0.9, on: true })}</svg>` : null);

const EXPL_CIRCUIT = (t) => {
  const B = ['battery', -180, 0, 270];
  switch (t) {
    case 'changeover': return lay({ B, K: ['changeover', -40, -100], L1: ['lamp', 120, 0, 90], L2: ['lamp', 240, 0, 90] }, [['B.pos', 'K.1'], ['K.2', 'L1.a'], ['K.3', 'L2.a', { mid: 180 }], ['L1.b', 'B.neg'], ['L2.b', 'B.neg']]);
    case 'crossover': return lay({ B, K: ['crossover', 0, -20], M: ['motor', 180, -20, 90] }, [['B.pos', 'K.1'], ['B.neg', 'K.2'], ['K.3', 'M.a'], ['K.4', 'M.b']]);
    case 'battery': case 'supply': case 'solar': return lay({ K: [t, -180, 0, 270], S: ['switch', 0, -100, 0, {}, { closed: true }], L: ['lamp', 180, 0, 90] }, [['K.pos', 'S.a'], ['S.b', 'L.a'], ['L.b', 'K.neg']]);
    case 'led': return lay({ B, R: ['resistor', 0, -100, 0, { R: 150 }], K: ['led', 180, 0, 90] }, [['B.pos', 'R.a'], ['R.b', 'K.a'], ['K.k', 'B.neg']]);
    case 'buzzer': return lay({ B, P: ['pushNO', 0, -100], K: ['buzzer', 180, 0, 270] }, [['B.pos', 'P.a'], ['P.b', 'K.pos'], ['K.neg', 'B.neg']]);
    case 'ammeter': return lay({ B, K: ['ammeter', 0, -100], L: ['lamp', 180, 0, 90] }, [['B.pos', 'K.pos'], ['K.com', 'L.a'], ['L.b', 'B.neg']]);
    case 'voltmeter': return lay({ B, L: ['lamp', 60, 0, 90], K: ['voltmeter', 200, 0, 90] }, [['B.pos', 'L.a'], ['L.b', 'B.neg'], ['K.pos', 'L.a'], ['K.com', 'L.b']]);
    case 'ohmmeter': return lay({ K: ['ohmmeter', -80, 0, 270], L: ['lamp', 120, 0, 90] }, [['K.pos', 'L.a'], ['K.com', 'L.b']]);
    case 'fuse': case 'breaker': return lay({ B: ['supply', -180, 0, 270, { V: 6 }], K: [t, 0, -100, 0, { In: 1 }], L: ['lamp', 180, 0, 90, { R: 15, Vn: 6 }], P: ['pushNO', 60, 0, 90] }, [['B.pos', 'K.a'], ['K.b', 'L.a'], ['K.b', 'P.a', { mid: -100 }], ['P.b', 'B.neg'], ['L.b', 'B.neg']]);
    case 'switch': case 'pushNO': case 'pushNC': return lay({ B, K: [t, 0, -100], L: ['lamp', 180, 0, 90] }, [['B.pos', 'K.a'], ['K.b', 'L.a'], ['L.b', 'B.neg']]);
    default: return lay({ B, S: ['switch', 0, -100, 0, {}, { closed: true }], K: [t, 180, 0, 90] }, [['B.pos', 'S.a'], ['S.b', 'K.a'], ['K.b', 'B.neg']]);
  }
};

export function libraryView(main, rest) {
  let fam = 'tots';
  let cur = LIB.find((e) => e.id === rest[0]) || null;
  const grid = h('div', { class: 'lib-grid' });
  const sheetHost = h('div');
  const famSeg = seg({ options: FAMS.map(([value, label]) => ({ value, label })), value: fam, onchange: (v) => { fam = v; paintGrid(); } });
  const page = h('div', { class: 'lesson view-enter' },
    intro('Biblioteca de símbols', 'Tots els components de la unitat amb el seu símbol. Toca\'n un per obrir-ne la fitxa i provar-lo.', famSeg.el), sheetHost, grid);
  main.append(page);
  let ex = null;
  function paintGrid() {
    grid.replaceChildren(...LIB.filter((e) => fam === 'tots' || e.fam === fam).map((e) => {
      const card = h('button', { class: 'lib-card', 'aria-pressed': String(cur === e), onclick: () => { cur = e; history.replaceState(null, '', `#/simbols/${e.id}`); paintGrid(); openSheet(); window.scrollTo({ top: 0, behavior: 'smooth' }); } },
        h('div', { class: 'pair' }, h('div', { class: 'real', html: realOf(e) || '<div style="display:grid;place-items:center;height:100%;color:var(--text-3);font-size:.75rem">només símbol</div>' }), h('div', {}, svgEl(symOf(e), symBox(e)))),
        h('div', { class: 'meta' }, h('b', {}, nameOf(e)), h('span', { class: `fam-chip fam-${e.fam}` }, FAMS.find((f) => f[0] === e.fam)[1]), ' ', h('span', { class: `norm-badge${e.norm ? '' : ' non'}` }, e.norm ? 'normalitzat' : 'simplificat')));
      return card;
    }));
  }
  function openSheet() {
    ex?.destroy(); ex = null;
    sheetHost.replaceChildren();
    if (!cur) return;
    const e = cur;
    setCrumb('Biblioteca de símbols', nameOf(e));
    const syms = h('div', { class: 'sym-pair' },
      h('figure', {}, svgEl(symOf(e, false), symBox(e)), h('figcaption', {}, e.norm ? 'Símbol normalitzat (UNE-EN 60617)' : e.normNote || 'Símbol simplificat')),
      e.alt ? h('figure', {}, svgEl(symOf(e, true), symBox(e)), h('figcaption', {}, 'Símbol no normalitzat (apunts)')) : null);
    const facts = h('dl', { class: 'facts' },
      h('dt', {}, 'Família'), h('dd', {}, FAMS.find((f) => f[0] === e.fam)[1]),
      h('dt', {}, 'Funció'), h('dd', {}, e.fn),
      h('dt', {}, 'Borns'), h('dd', {}, e.terms),
      h('dt', {}, 'Polaritat'), h('dd', {}, e.pol),
      h('dt', {}, 'Exemples'), h('dd', {}, e.ex));
    const body = h('div', { class: 'sheet-body' }, h('div', {}, syms, facts), h('div', {}, predict({ id: `lib-${e.id}`, q: e.q[0], options: e.q[1], correct: e.q[2], explain: e.fn }),
      DETAIL[e.type] ? null : null));
    const sheet = h('div', { class: 'sheet' },
      h('div', { class: 'sheet-head' }, h('h2', {}, nameOf(e)), h('span', { class: `fam-chip fam-${e.fam}` }, FAMS.find((f) => f[0] === e.fam)[1]), h('span', { style: { flex: 1 } }),
        h('button', { class: 'btn small', onclick: () => { cur = null; history.replaceState(null, '', '#/simbols'); paintGrid(); openSheet(); setCrumb('Biblioteca de símbols'); } }, icon('close'), 'Tanca')),
      body);
    sheetHost.append(sheet);
    if (e.type) {
      ex = explorer({ type: e.type, circuit: EXPL_CIRCUIT(e.type), circuitMode: 'schem' });
      // Els instruments i alguns components no tenen vista interna: es mostra el muntatge real gran
      if (!DETAIL[e.type]) ex.el.querySelectorAll('.xview')[1].remove();
      sheet.append(h('div', { style: { padding: '14px 18px', borderTop: '1px solid var(--line)' } }, h('h3', { class: 'eyebrow' }, 'Mini simulació funcional'), ex.el));
    } else {
      sheet.append(h('div', { style: { padding: '14px 18px', borderTop: '1px solid var(--line)' } }, modelNote('Aquest símbol no és un component del simulador: es fa servir als esquemes per representar connexions, generadors de corrent altern o proteccions de la instal·lació.')));
    }
  }
  paintGrid(); openSheet();
  return () => ex?.destroy();
}
