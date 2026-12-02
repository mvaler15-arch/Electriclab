/** Bloc 1 · La composició de la matèria i l'electricitat */
import { h, icon, toast } from '../ui/dom.js';
import { blockPage, intro, panel, idea, keyList, modelNote, readout, predict, seg, isVisual, statusPill } from './common.js';
import { reducedMotion } from '../state.js';

const ELEMENTS = [
  { s: 'H', n: 'Hidrogen', p: 1, nn: 0 }, { s: 'He', n: 'Heli', p: 2, nn: 2 }, { s: 'Li', n: 'Liti', p: 3, nn: 4 },
  { s: 'C', n: 'Carboni', p: 6, nn: 6 }, { s: 'O', n: 'Oxigen', p: 8, nn: 8 }, { s: 'Cu', n: 'Coure', p: 29, nn: 35 },
];
const INFO = {
  proton: ['Protó', 'Partícula del nucli amb càrrega positiva (+). El nombre de protons identifica l\'element.'],
  neutron: ['Neutró', 'Partícula del nucli sense càrrega elèctrica.'],
  electron: ['Electró', 'Partícula molt lleugera amb càrrega negativa (−). Es mou al voltant del nucli i, en alguns materials, pot passar d\'un àtom a un altre.'],
  nucleus: ['Nucli', 'Zona central, molt petita i densa, on hi ha els protons i els neutrons.'],
  cloud: ['Núvol electrònic (escorça)', 'Zona on és probable trobar els electrons. No segueixen òrbites fixes com els planetes.'],
};

function atomSection(el) {
  let elem = ELEMENTS[2]; let electrons = elem.p; let sel = null; let t = 0;
  const stage = h('div', { class: 'sim-stage dark', style: { height: '420px', cursor: 'pointer' } });
  const info = h('div', { class: 'panel-card' });
  const rP = readout('Protons', 'v'); const rE = readout('Electrons', 'i'); const rQ = readout('Càrrega neta', ''); const pill = statusPill();
  const elSeg = seg({ options: ELEMENTS.filter((e) => e.p <= 8 || !isVisual()).map((e) => ({ value: e.s, label: e.s, title: e.n })), value: elem.s, label: 'Element', onchange: (v) => { elem = ELEMENTS.find((e) => e.s === v); electrons = elem.p; update(); } });
  const addB = h('button', { class: 'btn primary', onclick: () => { if (electrons < elem.p + 3) { electrons++; update(); } } }, icon('plus'), 'Afegeix un electró');
  const remB = h('button', { class: 'btn', onclick: () => { if (electrons > 0 && electrons > elem.p - 3) { electrons--; update(); } } }, icon('minus'), 'Treu un electró');
  function showInfo(k) {
    sel = k; const [tt, d] = INFO[k];
    info.replaceChildren(h('h3', {}, 'Has seleccionat'), h('b', { style: { fontSize: '1.1rem' } }, tt), h('p', {}, d));
  }
  showInfo('electron');
  function update() {
    const q = elem.p - electrons;
    rP.set(elem.p); rE.set(electrons); rQ.set(q === 0 ? '0' : (q > 0 ? `+${q}` : `−${-q}`));
    if (q === 0) pill.set('Àtom neutre', 'ok'); else if (q > 0) pill.set(`Ió positiu (li falten ${q} e⁻)`, 'warn'); else pill.set(`Ió negatiu (té ${-q} e⁻ de més)`, 'info');
  }
  stage.addEventListener('click', (e) => { const k = e.target.closest('[data-k]')?.dataset.k; if (k) showInfo(k); });
  let raf = 0; let last = performance.now();
  const draw = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!reducedMotion()) t += dt;
    const nuc = [];
    const total = elem.p + elem.nn;
    const R = 10 + Math.sqrt(total) * 7;
    for (let i = 0; i < Math.min(total, 64); i++) {
      const a = i * 2.399; const r = Math.sqrt(i / Math.min(total, 64)) * (R - 7);
      const isP = i % 2 === 0 ? i / 2 < elem.p : (i - 1) / 2 >= elem.nn;
      nuc.push(`<circle data-k="${isP ? 'proton' : 'neutron'}" cx="${300 + Math.cos(a) * r}" cy="${210 + Math.sin(a) * r}" r="7.5" fill="${isP ? '#e03131' : '#adb5bd'}" stroke="#0c1220" stroke-width="1"/>${isP ? `<text x="${300 + Math.cos(a) * r}" y="${213 + Math.sin(a) * r}" font-size="9" text-anchor="middle" fill="#fff" pointer-events="none">+</text>` : ''}`);
    }
    const shells = [2, 8, 18, 32];
    let left = electrons; const es = []; let shell = 0;
    while (left > 0 && shell < 4) {
      const k = Math.min(left, shells[shell]); const rad = R + 50 + shell * 42;
      for (let i = 0; i < k; i++) {
        const a = (i / k) * Math.PI * 2 + t * (0.8 - shell * 0.15) * (shell % 2 ? -1 : 1);
        es.push(`<g data-k="electron"><circle cx="${300 + Math.cos(a) * rad}" cy="${210 + Math.sin(a) * rad * 0.82}" r="7" fill="#4dabf7" stroke="#d0ebff"/><text x="${300 + Math.cos(a) * rad}" y="${213 + Math.sin(a) * rad * 0.82}" font-size="10" text-anchor="middle" fill="#0c1220" pointer-events="none">−</text></g>`);
      }
      left -= k; shell++;
    }
    const maxR = R + 50 + (shell - 1) * 42;
    stage.innerHTML = `<svg viewBox="0 0 600 420"><defs><radialGradient id="cloudg"><stop offset="0" stop-color="#4dabf7" stop-opacity=".18"/><stop offset="1" stop-color="#4dabf7" stop-opacity="0"/></radialGradient></defs>
      <ellipse data-k="cloud" cx="300" cy="210" rx="${maxR + 40}" ry="${(maxR + 40) * 0.82}" fill="url(#cloudg)"/>
      ${Array.from({ length: shell }, (_, i) => `<ellipse cx="300" cy="210" rx="${R + 50 + i * 42}" ry="${(R + 50 + i * 42) * 0.82}" fill="none" stroke="#4dabf7" stroke-opacity=".18" stroke-dasharray="3 6"/>`).join('')}
      <circle data-k="nucleus" cx="300" cy="210" r="${R + 6}" fill="#ffffff" fill-opacity=".05" stroke="#fff" stroke-opacity=".2"/>${nuc.join('')}${es.join('')}
      <text x="20" y="30" fill="#e9ecef" font-size="18" font-weight="700">${elem.n} (${elem.s})</text>
      <text x="20" y="400" fill="#adb5bd" font-size="12">Toca qualsevol partícula per identificar-la</text></svg>`;
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
  update();
  el.append(intro('L\'àtom', { eso: 'Tota la matèria està formada per àtoms. Afegeix o treu electrons i observa com canvia la càrrega de l\'àtom.', visual: 'Afegeix o treu electrons. Mira si l\'àtom queda neutre, positiu o negatiu.' }, elSeg.el),
    h('div', { class: 'sim-row' },
      h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar' }, addB, remB, h('span', { class: 'spacer' }), pill.el), h('div', { class: 'sim-note' }, 'Model didàctic: els electrons no segueixen òrbites circulars reals; es mouen de forma complexa en una zona anomenada núvol electrònic. Mides no a escala: el nucli és molt més petit.')),
      h('div', { class: 'side' }, h('div', { class: 'readouts' }, rP.el, rE.el, rQ.el), info,
        panel('Recorda', keyList(['Protons: càrrega positiva (+), al nucli.', 'Neutrons: sense càrrega, al nucli.', 'Electrons: càrrega negativa (−), al núvol electrònic.', 'Més electrons que protons → càrrega negativa. Menys → càrrega positiva.'])),
        predict({ id: 'atom-ion', q: 'Un àtom neutre perd dos electrons. Com queda?', options: ['Neutre', 'Amb càrrega positiva', 'Amb càrrega negativa'], correct: 1, explain: 'Té més protons (+) que electrons (−): la càrrega neta és positiva (+2). És un ió positiu.' }))));
  return () => cancelAnimationFrame(raf);
}

function chargesSection(el) {
  const st = { qa: 1, qb: -1, xa: 200, xb: 400 };
  let drag = null;
  const stage = h('div', { class: 'sim-stage paper', style: { height: '360px', touchAction: 'none' } });
  const pill = statusPill();
  const qopts = [{ value: 2, label: '++' }, { value: 1, label: '+' }, { value: 0, label: 'neutre' }, { value: -1, label: '−' }, { value: -2, label: '−−' }];
  const sa = seg({ options: qopts, value: st.qa, label: 'Càrrega del cos A', onchange: (v) => { st.qa = v; paint(); } });
  const sb = seg({ options: qopts, value: st.qb, label: 'Càrrega del cos B', onchange: (v) => { st.qb = v; paint(); } });
  function body(x, q, other, otherQ, label) {
    const col = q > 0 ? '#e03131' : q < 0 ? '#343a46' : '#adb5bd';
    let marks = '';
    if (q === 0 && otherQ !== 0) {
      // polarització: les càrregues del cos neutre es desplacen (simplificat)
      const towards = Math.sign(other - x);
      const near = otherQ > 0 ? '−' : '+'; const far = otherQ > 0 ? '+' : '−';
      marks = [-1, 0, 1].map((k) => `<text x="${x + towards * 26}" y="${185 + k * 20}" text-anchor="middle" font-size="16" font-weight="800" fill="${near === '+' ? '#e03131' : '#343a46'}">${near}</text><text x="${x - towards * 26}" y="${185 + k * 20}" text-anchor="middle" font-size="16" font-weight="800" fill="${far === '+' ? '#e03131' : '#343a46'}">${far}</text>`).join('');
    } else if (q === 0) {
      marks = [-1, 0, 1].map((k) => `<text x="${x - 14}" y="${185 + k * 20}" text-anchor="middle" font-size="15" font-weight="800" fill="#e03131">+</text><text x="${x + 14}" y="${185 + k * 20}" text-anchor="middle" font-size="15" font-weight="800" fill="#343a46">−</text>`).join('');
    } else {
      marks = Array.from({ length: Math.abs(q) * 3 }, (_, i) => `<text x="${x + Math.cos(i * 2.1) * 22}" y="${185 + Math.sin(i * 2.1) * 22}" text-anchor="middle" font-size="18" font-weight="800" fill="#fff">${q > 0 ? '+' : '−'}</text>`).join('');
    }
    return `<g class="handle" data-b="${label}" style="cursor:grab"><circle cx="${x}" cy="180" r="48" fill="${col}" fill-opacity="${q === 0 ? 0.35 : 0.9}" stroke="${col}" stroke-width="2"/>${marks}<text x="${x}" y="255" text-anchor="middle" class="xsvg-num">${label}</text></g>`;
  }
  function paint() {
    const d = Math.max(110, Math.abs(st.xb - st.xa));
    let F = 0; let kind = 'none';
    if (st.qa && st.qb) { F = (st.qa * st.qb) / (d / 100) ** 2; kind = F > 0 ? 'rep' : 'atr'; }
    else if (st.qa || st.qb) { F = -0.35 * Math.abs(st.qa || st.qb) / (d / 100) ** 3; kind = 'pol'; }
    const mag = Math.min(110, Math.abs(F) * 40 + (F ? 12 : 0));
    const dirA = (kind === 'rep' ? -1 : 1) * Math.sign(st.xb - st.xa);
    const arrow = (x, dir) => (mag > 1 ? `<line x1="${x}" y1="110" x2="${x + dir * mag}" y2="110" stroke="var(--c-current)" stroke-width="5" marker-end="url(#m-arrow)"/>` : '');
    stage.innerHTML = `<svg viewBox="0 0 600 340">${body(st.xa, st.qa, st.xb, st.qb, 'A')}${body(st.xb, st.qb, st.xa, st.qa, 'B')}
      ${kind !== 'none' ? arrow(st.xa, dirA) + arrow(st.xb, -dirA) : ''}
      <text x="300" y="320" text-anchor="middle" class="xsvg-text">Arrossega els cossos per apropar-los o allunyar-los</text></svg>`;
    pill.set(kind === 'rep' ? 'Es repel·leixen (mateix signe)' : kind === 'atr' ? 'S\'atrauen (signes diferents)' : kind === 'pol' ? 'Atracció feble: el cos neutre es polaritza' : 'Cap força elèctrica', kind === 'none' ? 'off' : kind === 'rep' ? 'bad' : 'ok');
  }
  stage.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-b]'); if (!b) return; drag = b.dataset.b; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const svg = stage.querySelector('svg'); const r = svg.getBoundingClientRect();
    const x = Math.max(60, Math.min(540, ((e.clientX - r.left) / r.width) * 600));
    if (drag === 'A') st.xa = Math.min(x, st.xb - 100); else st.xb = Math.max(x, st.xa + 100);
    paint();
  });
  stage.addEventListener('pointerup', () => { drag = null; });
  paint();
  el.append(intro('Càrregues elèctriques', 'Canvia les càrregues dels dos cossos i apropa\'ls. Les fletxes indiquen la força que fa cada cos sobre l\'altre.'),
    h('div', { class: 'sim-row' },
      h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar' }, h('b', {}, 'A:'), sa.el, h('b', {}, 'B:'), sb.el, h('span', { class: 'spacer' }), pill.el)),
      h('div', { class: 'side' },
        predict({ id: 'carregues-1', q: 'Dos cossos amb càrrega negativa, què faran?', options: ['S\'atrauen', 'Es repel·leixen', 'No fan res'], correct: 1, explain: 'Les càrregues del mateix signe es repel·leixen.' }),
        panel('Llei de les càrregues', keyList(['Càrregues del <b>mateix signe</b> es repel·leixen.', 'Càrregues de <b>signe diferent</b> s\'atrauen.', 'Com més a prop i com més càrrega, més gran és la força.', 'Un cos carregat pot atreure un de neutre perquè en desplaça les càrregues (polarització).'])),
        modelNote('Les fletxes són qualitatives. No calen els càlculs de la llei de Coulomb en aquest nivell.'))));
  return () => {};
}

const STATIC = {
  globus: { t: 'Globus i cabells', q: 'Frega el globus contra els cabells. Què creus que passarà quan l\'apartis una mica?', o: ['Els cabells s\'aixequen cap al globus', 'Els cabells cauen més', 'No passa res'], c: 0, e: 'En fregar, passen electrons dels cabells al globus. El globus queda negatiu i els cabells positius: s\'atrauen.' },
  pinta: { t: 'Pinta i papers', q: 'Frega la pinta amb la roba i apropa-la als papers. Què passarà?', o: ['Els papers fugen', 'Els papers salten cap a la pinta', 'Res, els papers no tenen càrrega'], c: 1, e: 'La pinta carregada polaritza els papers neutres i els atrau.' },
  paret: { t: 'Globus a la paret', q: 'Apropes un globus carregat negativament a una paret neutra. Què passa?', o: ['El globus s\'enganxa a la paret', 'El globus rebota', 'La paret es carrega negativament'], c: 0, e: 'Les càrregues de la superfície de la paret es reorganitzen (polarització) i el globus queda atret.' },
  descarrega: { t: 'Descàrrega electrostàtica', q: 'Has caminat sobre una catifa i apropes el dit a una maneta metàl·lica. Què pot passar?', o: ['Una petita espurna', 'Res', 'La maneta es carrega per sempre'], c: 0, e: 'L\'excés d\'electrons salta de cop a la maneta: és una descàrrega electrostàtica (com un llamp en miniatura).' },
};

function staticSection(el) {
  let cur = 'globus'; let charge = 0; let near = false; let t = 0; let spark = 0; let answered = {};
  const stage = h('div', { class: 'sim-stage paper', style: { height: '380px' } });
  const pick = seg({ options: Object.entries(STATIC).map(([value, v]) => ({ value, label: v.t })), value: cur, onchange: (v) => { cur = v; charge = 0; near = false; build(); } });
  const predHost = h('div');
  const rubB = h('button', { class: 'btn primary' }, 'Frega');
  const nearB = h('button', { class: 'btn' }, 'Apropa / allunya');
  rubB.addEventListener('click', () => { if (!answered[cur]) { toast('Primer fes la teva predicció'); return; } charge = Math.min(10, charge + 2); if (cur === 'descarrega') charge = 10; paint(); });
  nearB.addEventListener('click', () => { if (!answered[cur]) { toast('Primer fes la teva predicció'); return; } near = !near; if (near && cur === 'descarrega' && charge > 3) { spark = 1; setTimeout(() => { charge = 0; paint(); }, 450); } paint(); });
  const counter = readout('Electrons transferits (model)', 'i');
  function build() {
    const S = STATIC[cur];
    rubB.textContent = cur === 'descarrega' ? 'Camina sobre la catifa' : cur === 'globus' ? 'Frega el globus amb els cabells' : cur === 'pinta' ? 'Frega la pinta amb la roba' : 'Frega el globus';
    predHost.replaceChildren(predict({ id: `static-${cur}`, q: S.q, options: S.o, correct: S.c, explain: S.e, onAnswer: () => { answered[cur] = true; } }));
    paint();
  }
  function minus(n, cx, cy, r) { return Array.from({ length: n }, (_, i) => `<text x="${cx + Math.cos(i * 2.4) * r * ((i % 3) / 3 + 0.4)}" y="${cy + Math.sin(i * 2.4) * r * ((i % 3) / 3 + 0.4) + 5}" font-size="15" font-weight="800" text-anchor="middle" fill="#343a46">−</text>`).join(''); }
  function plus(n, cx, cy, r) { return Array.from({ length: n }, (_, i) => `<text x="${cx + Math.cos(i * 2.4 + 1) * r * ((i % 3) / 3 + 0.4)}" y="${cy + Math.sin(i * 2.4 + 1) * r * ((i % 3) / 3 + 0.4) + 5}" font-size="15" font-weight="800" text-anchor="middle" fill="#e03131">+</text>`).join(''); }
  function paint() {
    counter.set(`${charge * 1}·10¹⁰ (aprox.)`);
    let svg = '';
    if (cur === 'globus') {
      const bx = near ? 330 : 430;
      const hairs = Array.from({ length: 14 }, (_, i) => {
        const x0 = 150 + i * 9; const lift = charge > 0 ? Math.min(1, charge / 8) * (near ? 1 : 0.5) : 0;
        return `<path d="M${x0} 150 Q${x0 + (bx - x0) * 0.25 * lift} ${120 - 70 * lift} ${x0 + (bx - x0) * 0.45 * lift} ${110 - 80 * lift + (1 - lift) * 70}" stroke="#7a4a1e" stroke-width="3" fill="none"/>`;
      }).join('');
      svg = `<circle cx="210" cy="210" r="70" fill="#ffd8a8"/><circle cx="185" cy="205" r="6" fill="#343a40"/><circle cx="235" cy="205" r="6" fill="#343a40"/><path d="M190 240 q20 14 40 0" stroke="#343a40" stroke-width="4" fill="none"/>${hairs}${plus(charge, 210, 140, 40)}
        <ellipse cx="${bx}" cy="130" rx="60" ry="72" fill="#e64980"/><path d="M${bx} 202 l-8 14 h16z" fill="#c2255c"/><path d="M${bx} 216 q10 40 -10 90" stroke="#868e96" fill="none"/>${minus(charge, bx, 130, 45)}`;
    } else if (cur === 'pinta') {
      const cx = near ? 300 : 360;
      const papers = Array.from({ length: 9 }, (_, i) => { const jump = near && charge > 2 ? Math.max(0, 70 - (i % 3) * 12) : 0; return `<rect x="${230 + i * 18}" y="${290 - jump}" width="12" height="8" fill="#fff" stroke="#adb5bd" transform="rotate(${i * 23} ${236 + i * 18} ${294 - jump})"/>`; }).join('');
      svg = `<rect x="${cx - 110}" y="180" width="220" height="26" rx="6" fill="#343a40"/>${Array.from({ length: 22 }, (_, i) => `<rect x="${cx - 104 + i * 10}" y="206" width="4" height="22" fill="#343a40"/>`).join('')}${minus(charge, cx, 194, 90)}${papers}<rect y="300" width="600" height="80" fill="#c8a27a"/>`;
    } else if (cur === 'paret') {
      const bx = near ? 330 : 440;
      svg = `<rect x="200" y="20" width="70" height="340" fill="#e9ecef" stroke="#adb5bd"/>${near && charge ? Array.from({ length: 6 }, (_, i) => `<text x="262" y="${70 + i * 18}" font-size="14" font-weight="800" fill="#e03131">+</text><text x="222" y="${70 + i * 18}" font-size="14" font-weight="800" fill="#343a46">−</text>`).join('') : ''}
        <ellipse cx="${near && charge ? 336 : bx}" cy="110" rx="60" ry="72" fill="#4dabf7"/>${minus(charge, near && charge ? 336 : bx, 110, 45)}<path d="M${near && charge ? 336 : bx} 182 q10 40 -10 90" stroke="#868e96" fill="none"/>
        <text x="420" y="300" class="xsvg-text">${near && charge ? 'El globus queda enganxat!' : near ? 'Sense càrrega, cau' : ''}</text>`;
    } else {
      const hx = near ? 380 : 260;
      svg = `<rect y="300" width="600" height="80" fill="#a61e4d" opacity=".4"/><rect x="430" y="80" width="160" height="220" fill="#8b5e34"/><circle cx="440" cy="190" r="16" fill="url(#g-brass)"/><rect x="420" y="186" width="30" height="8" fill="url(#g-brass)"/>
        <path d="M120 300 L180 140 L${hx} 175" stroke="#ffd8a8" stroke-width="22" stroke-linecap="round" fill="none"/>${minus(Math.min(charge, 10), 170, 210, 50)}
        ${spark > 0 ? `<path d="M${hx + 8} 175 L${hx + 20} 168 L${hx + 26} 182 L${hx + 40} 172 L424 188" stroke="#ffd43b" stroke-width="4" fill="none"/><circle cx="${hx + 26}" cy="178" r="28" fill="url(#g-spark)"/>` : ''}`;
      spark = 0;
    }
    stage.innerHTML = `<svg viewBox="0 0 600 380">${svg}</svg>`;
  }
  build();
  el.append(intro('Electricitat estàtica', 'Quan dos materials es freguen, alguns electrons passen d\'un a l\'altre. Fes primer la predicció i després experimenta.', pick.el),
    h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar' }, rubB, nearB, h('span', { class: 'spacer' }), counter.el)),
      h('div', { class: 'side' }, predHost, panel('Estàtica i dinàmica', h('p', {}, 'Si dos cossos tenen càrregues diferents i no hi ha cap camí perquè passin els electrons, s\'atrauen: és l\'electricitat estàtica. Quan els electrons es mouen de manera continuada per un circuit parlem d\'electricitat dinàmica, o simplement electricitat.')),
        modelNote('El nombre d\'electrons transferits és un ordre de magnitud orientatiu.'))));
  return () => {};
}

export const sections = { atom: atomSection, carregues: chargesSection, estatica: staticSection };

export default function b1(main, rest) {
  return blockPage(main, 'b1', rest, sections);
}
