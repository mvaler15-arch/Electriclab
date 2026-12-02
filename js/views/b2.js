/** Bloc 2 · El corrent elèctric */
import { h, icon } from '../ui/dom.js';
import { blockPage, intro, panel, idea, keyList, modelNote, readout, predict, seg, lay, circuitSim, statusPill } from './common.js';
import { slider } from '../ui/controls.js';
import { CircuitModel } from '../lab/model.js';
import { fmt } from '../engine/format.js';
import { reducedMotion } from '../state.js';

function conductorSection(el) {
  const N = 70;
  const ions = []; for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) ions.push([60 + i * 44 + (j % 2) * 22, 110 + j * 36]);
  const es = Array.from({ length: N }, () => ({ x: 40 + Math.random() * 540, y: 100 + Math.random() * 130, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160 }));
  let on = false; let V = 4.5; let t = 0; let front = -1; let crossings = 0; let winStart = 0; let lastRate = 0;
  const stage = h('div', { class: 'sim-stage dark', style: { height: '380px' } });
  const sw = h('button', { class: 'btn primary' }, 'Connecta la pila');
  sw.addEventListener('click', () => { on = !on; sw.textContent = on ? 'Desconnecta la pila' : 'Connecta la pila'; front = on ? 0 : -1; crossings = 0; winStart = t; });
  const sl = slider({ label: 'Tensió aplicada', min: 0, max: 9, step: 0.5, value: V, unit: 'V', color: 'var(--c-voltage)', oninput: (v) => { V = v; } });
  const pill = statusPill(); const rate = readout('Electrons que travessen la secció per segon (model)', 'i');
  const showE = { real: true };
  let raf = 0; let last = performance.now();
  const loop = (now) => {
    const dt = reducedMotion() ? 0 : Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    const drift = on ? -V * 9 : 0; // els electrons van cap a l'esquerra (cap al born +, a l'esquerra)
    for (const e of es) {
      e.vx += (Math.random() - 0.5) * 900 * dt; e.vy += (Math.random() - 0.5) * 900 * dt;
      const sp = Math.hypot(e.vx, e.vy); if (sp > 170) { e.vx *= 170 / sp; e.vy *= 170 / sp; }
      const ox = e.x;
      e.x += (e.vx + drift) * dt; e.y += e.vy * dt;
      if (e.y < 98) { e.y = 98; e.vy = Math.abs(e.vy); } if (e.y > 232) { e.y = 232; e.vy = -Math.abs(e.vy); }
      if (e.x < 30) e.x += 560; if (e.x > 590) e.x -= 560;
      if (ox >= 310 && e.x < 310) crossings++; if (ox < 310 && e.x >= 310) crossings--;
    }
    if (t - winStart > 1) { lastRate = crossings / (t - winStart); crossings = 0; winStart = t; }
    if (front >= 0) front = Math.min(1, front + dt * 2.5);
    const lit = on && front >= 1 && V > 0.5;
    stage.innerHTML = `<svg viewBox="0 0 620 380">
      <rect x="30" y="90" width="560" height="150" rx="20" fill="#7a3f12"/><rect x="30" y="90" width="560" height="150" rx="20" fill="url(#g-copper)" opacity=".35"/>
      ${ions.map(([x, y]) => `<circle cx="${x + Math.sin(t * 9 + x) * 1.5}" cy="${y}" r="11" fill="#e8590c" stroke="#ffa94d" stroke-width="1.5"/><text x="${x}" y="${y + 4}" font-size="11" text-anchor="middle" fill="#fff">+</text>`).join('')}
      ${es.map((e) => `<circle cx="${e.x}" cy="${e.y}" r="4" fill="#4dabf7"/>`).join('')}
      <line x1="310" y1="80" x2="310" y2="250" stroke="#ffd43b" stroke-dasharray="5 5"/><text x="310" y="72" text-anchor="middle" fill="#ffd43b" font-size="12">secció del cable</text>
      ${front >= 0 && front < 1 ? `<rect x="${590 - front * 560 - 16}" y="88" width="32" height="154" fill="#ffd43b" opacity=".35"/><text x="${590 - front * 560}" y="270" text-anchor="middle" fill="#ffd43b" font-size="12">el «senyal» es propaga gairebé a la velocitat de la llum</text>` : ''}
      <g transform="translate(14 165)"><rect x="-10" y="-30" width="18" height="60" fill="${on ? '#e03131' : '#495057'}"/><text x="0" y="-38" text-anchor="middle" fill="#fff" font-size="16" font-weight="800">+</text></g>
      <g transform="translate(606 165)"><rect x="-8" y="-30" width="18" height="60" fill="${on ? '#343a46' : '#495057'}" stroke="#adb5bd"/><text x="0" y="-38" text-anchor="middle" fill="#fff" font-size="16" font-weight="800">−</text></g>
      <g transform="translate(310 330)">${lit ? `<circle r="${30 + V * 4}" fill="url(#g-glow)"/>` : ''}<circle r="16" fill="${lit ? '#fff3b0' : '#495057'}" stroke="#adb5bd" stroke-width="2"/><text x="40" y="5" fill="#dee2e6" font-size="12">${lit ? 'La bombeta s\'encén a l\'instant' : 'Bombeta al final del cable'}</text></g>
      <text x="40" y="40" fill="#dee2e6" font-size="13">${on ? 'Els electrons es continuen movent a l\'atzar, però tots alhora deriven lentament cap al born +' : 'Sense tensió: moviment desordenat, cap desplaçament net'}</text></svg>`;
    pill.set(on ? 'Circula corrent' : 'No circula corrent', on ? 'ok' : 'off');
    rate.set(on ? fmt(Math.max(0, -lastRate), 0) : '0');
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  el.append(intro('Dins d\'un conductor', 'Fes zoom dins d\'un cable de coure. Hi ha ions fixos (+) i electrons que es mouen lliurement.'),
    h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar' }, sw, h('div', { style: { flex: '1', minWidth: '200px' } }, sl.el), pill.el)),
      h('div', { class: 'side' }, rate.el,
        panel('Què observes?', keyList(['Sense pila: els electrons es mouen en totes direccions i no hi ha corrent.', 'Amb pila: tots deriven a poc a poc cap al born + (el desplaçament real és d\'uns mil·límetres per segon!).', 'Més tensió → més deriva → més intensitat (en un conductor òhmic).'])),
        idea('La bombeta s\'encén immediatament perquè els electrons <b>ja són a tot el cable</b>: quan es tanca el circuit, s\'empenyen els uns als altres i l\'efecte es propaga gairebé a la velocitat de la llum. Cap electró no ha de fer tot el camí des de la pila.'),
        predict({ id: 'deriva', q: 'A quina velocitat avancen, de mitjana, els electrons en un cable?', options: ['Gairebé a la velocitat de la llum', 'Uns quants mil·límetres per segon', 'Uns 100 km/h'], correct: 1, explain: 'La velocitat de deriva és molt petita (≈ 1 mm/s). El que és molt ràpid és la propagació del senyal elèctric.' }),
        modelNote('Animació qualitativa: les velocitats estan molt exagerades i escalades.'))));
  return () => cancelAnimationFrame(raf);
}

function sentitSection(el) {
  const model = new CircuitModel(lay({ B: ['battery', -180, 0, 270], S: ['switch', 0, -100, 0, {}, { closed: true }], L: ['lamp', 180, 0, 90] }, [['B.pos', 'S.a'], ['S.b', 'L.a'], ['L.b', 'B.neg']]));
  const sim = circuitSim(model, { mode: 'schem', height: 400, layers: { current: true, electrons: true } });
  el.append(intro('Sentit real i sentit convencional', 'Activa cada sentit o els dos alhora i compara. Recorda que el que circula realment pel cable són electrons.'),
    h('div', { class: 'sim-row' }, sim.el, h('div', { class: 'side' },
      panel('Dos sentits', h('p', { html: '<b style="color:var(--c-current)">Sentit convencional</b> (fletxes blaves): del pol <b style="color:var(--c-voltage)">+</b> al pol <b>−</b> pel circuit exterior. És el que es fa servir als esquemes i als càlculs.' }),
        h('p', { html: '<b>Sentit real dels electrons</b> (punts): del pol − al pol + en un conductor metàl·lic.' })),
      idea('Per conveni històric es va decidir que el corrent anava de + a −, abans de saber que els portadors de càrrega en els metalls són electrons negatius. El conveni es manté perquè els resultats dels càlculs són els mateixos.'),
      predict({ id: 'sentit', q: 'En el circuit exterior d\'una pila, els electrons van…', options: ['del + al −', 'del − al +'], correct: 1, explain: 'Els electrons (negatius) són atrets pel pol positiu: van del − al +. El sentit convencional és l\'invers.' }),
      modelNote('Aquest selector de sentit està disponible a totes les simulacions de corrent continu.'))));
  return () => { sim.view.destroy(); model.destroy(); };
}

function ccaSection(el) {
  let f = 50; let slow = 50; let t = 0; let showRms = true;
  const histDC = []; const histAC = [];
  const dc = h('div', { class: 'sim-stage paper', style: { height: '330px' } });
  const ac = h('div', { class: 'sim-stage paper', style: { height: '330px' } });
  const fS = slider({ label: 'Freqüència del generador', min: 1, max: 60, step: 1, value: f, unit: 'Hz', color: 'var(--c-voltage)', oninput: (v) => { f = v; } });
  const sS = slider({ label: 'Alentiment de l\'animació', min: 1, max: 100, step: 1, value: slow, unit: '×', color: 'var(--accent)', oninput: (v) => { slow = v; } });
  const loopPts = (s) => { // rectangle 60,40 → 300,40 → 300,190 → 60,190
    const P = [[60, 40], [300, 40], [300, 190], [60, 190]]; const L = [240, 150, 240, 150]; let d = (((s % 1) + 1) % 1) * 780;
    for (let i = 0; i < 4; i++) { if (d <= L[i]) { const a = P[i]; const b = P[(i + 1) % 4]; return [a[0] + (b[0] - a[0]) * d / L[i], a[1] + (b[1] - a[1]) * d / L[i]]; } d -= L[i]; }
    return P[0];
  };
  let pos = 0; let raf = 0; let last = performance.now();
  const loop = (now) => {
    const dt = reducedMotion() ? 0 : Math.min(0.05, (now - last) / 1000); last = now;
    t += dt / slow; // temps real simulat
    const vac = Math.sin(2 * Math.PI * f * t);
    pos += vac * dt * 0.25;
    histAC.push(vac); if (histAC.length > 240) histAC.shift();
    const graph = (vals, dcMode) => {
      const pts = vals.map((v, i) => `${40 + i},${280 - v * 40}`).join(' ');
      return `<line x1="40" y1="280" x2="290" y2="280" stroke="var(--line-2)"/><line x1="40" y1="225" x2="40" y2="330" stroke="var(--line-2)"/>
        <polyline points="${pts}" fill="none" stroke="var(--c-voltage)" stroke-width="2.4"/>
        ${dcMode ? '<text x="296" y="244" class="xsvg-text">4,5 V</text>' : `${showRms ? '<line x1="40" y1="252" x2="290" y2="252" stroke="var(--c-energy)" stroke-dasharray="4 3"/><text x="294" y="248" class="xsvg-text">230 V eficaços</text><text x="294" y="236" class="xsvg-text">màx. ≈ 325 V</text>' : ''}`}
        <text x="44" y="232" class="xsvg-text">tensió</text><text x="250" y="296" class="xsvg-text">temps</text>`;
    };
    const dots = (offset, k) => Array.from({ length: 12 }, (_, i) => { const p = loopPts(i / 12 + offset); return `<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="${k}"/>`; }).join('');
    const tDC = (now / 1000) * 0.15;
    dc.innerHTML = `<svg viewBox="0 0 340 330"><path d="M60 40 H300 V190 H60 Z" fill="none" stroke="var(--sym)" stroke-width="2.5"/>
      <g transform="translate(60 115)"><rect x="-14" y="-30" width="28" height="60" rx="4" fill="url(#g-batt)"/><text x="-22" y="-34" class="xsvg-num" style="fill:var(--c-voltage)">+</text><text x="-22" y="44" class="xsvg-num">−</text></g>
      ${dots(reducedMotion() ? 0 : tDC, 'var(--c-current)')}
      <g transform="translate(300 115)"><circle r="40" fill="url(#g-glow)"/><circle r="15" fill="#fff3b0" stroke="var(--sym)" stroke-width="2"/></g>
      <text x="180" y="24" text-anchor="middle" class="xsvg-num">Corrent continu</text>${graph(Array.from({ length: 240 }, () => 1), true)}</svg>`;
    const b = Math.abs(vac);
    ac.innerHTML = `<svg viewBox="0 0 340 330"><path d="M60 40 H300 V190 H60 Z" fill="none" stroke="var(--sym)" stroke-width="2.5"/>
      <g transform="translate(60 115)"><circle r="22" fill="var(--surface)" stroke="var(--sym)" stroke-width="2.5"/><path d="M-11 0 q5.5 -11 11 0 t11 0" stroke="var(--sym)" stroke-width="2.5" fill="none"/>
        <text x="-34" y="-26" class="xsvg-num" style="fill:${vac > 0 ? 'var(--c-voltage)' : 'var(--c-neg)'}">${vac > 0 ? '+' : '−'}</text><text x="-34" y="40" class="xsvg-num" style="fill:${vac > 0 ? 'var(--c-neg)' : 'var(--c-voltage)'}">${vac > 0 ? '−' : '+'}</text></g>
      ${dots(pos, 'var(--c-current)')}
      <g transform="translate(300 115)"><circle r="${20 + 22 * b}" fill="url(#g-glow)" opacity="${f > 25 ? 0.9 : b}"/><circle r="15" fill="${f > 25 || b > 0.3 ? '#fff3b0' : 'var(--surface)'}" stroke="var(--sym)" stroke-width="2"/></g>
      <text x="180" y="24" text-anchor="middle" class="xsvg-num">Corrent altern · ${f} Hz</text>${graph(histAC, false)}</svg>`;
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  el.append(intro('Corrent continu i corrent altern', 'Compara els dos tipus de corrent. Alenteix l\'animació per poder veure els cicles del corrent altern.'),
    h('div', { class: 'sim-row even' },
      h('div', { class: 'sim' }, dc, h('div', { class: 'sim-note' }, 'Generadors: piles, bateries, plaques fotovoltaiques, dinamos. Aplicacions: mòbils, comandaments, cotxes elèctrics.')),
      h('div', { class: 'sim' }, ac, h('div', { class: 'sim-note' }, 'Generadors: alternadors de les centrals. Aplicacions: la xarxa elèctrica i els endolls de casa.'))),
    h('div', { class: 'sim-row' }, panel('Controls', fS.el, sS.el, h('p', { class: 'model-note' }, `L'animació es mostra alentida perquè a 50 Hz els canvis són massa ràpids per veure'ls.`)),
      h('div', { class: 'side' },
        panel('Recorda', keyList(['<b>Continu (CC)</b>: els electrons sempre avancen en el mateix sentit. Polaritat fixa.', '<b>Altern (CA)</b>: canvien de sentit constantment. Els endolls no tenen pol + ni −.', '<b>50 Hz</b> vol dir 50 cicles complets per segon. En cada cicle el corrent canvia de sentit <b>dues vegades</b>: 100 canvis per segon.', 'Els <b>230 V</b> de casa són el valor <b>eficaç</b>; la tensió màxima instantània és d\'uns 325 V.'])),
        predict({ id: 'ca-50', q: 'Quantes vegades canvia de sentit per segon un corrent altern de 50 Hz?', options: ['50', '100', '25'], correct: 1, explain: 'Cada cicle té dos canvis de sentit: 50 × 2 = 100.' }))));
  return () => cancelAnimationFrame(raf);
}

function chargerSection(el) {
  const STAGES = [
    ['Endoll', '230 V altern (50 Hz). Valor eficaç; la tensió màxima és ≈ 325 V.', 'ac', 1],
    ['Transformador', 'Redueix la tensió: continua sent alterna, però molt més petita.', 'ac', 0.12],
    ['Rectificador', 'Uns díodes deixen passar el corrent en un sol sentit: s\'obté corrent pulsant.', 'rect', 0.12],
    ['Filtre', 'Un condensador allisa les pulsacions.', 'filt', 0.12],
    ['Regulador', 'Manté una tensió continua estable de 5 V.', 'dc', 0.1],
    ['Mòbil', 'La bateria es carrega amb corrent continu.', 'dc', 0.1],
  ];
  let sel = 0; let t = 0;
  const stage = h('div', { class: 'sim-stage paper', style: { height: '320px', cursor: 'pointer' } });
  const desc = h('div', { class: 'panel-card' });
  stage.addEventListener('click', (e) => { const g = e.target.closest('[data-i]'); if (g) { sel = +g.dataset.i; show(); } });
  function show() { const [n, d] = STAGES[sel]; desc.replaceChildren(h('h3', {}, `Etapa ${sel + 1}`), h('b', {}, n), h('p', {}, d)); }
  show();
  let raf = 0; let last = performance.now();
  const loop = (now) => {
    const dt = reducedMotion() ? 0 : Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    const wave = (kind, x0, amp) => {
      const pts = [];
      for (let i = 0; i <= 80; i++) {
        const ph = (i / 80) * 4 * Math.PI + t * 3;
        let v = Math.sin(ph);
        if (kind === 'rect') v = Math.abs(v);
        if (kind === 'filt') v = 0.85 + 0.15 * Math.abs(Math.sin(ph));
        if (kind === 'dc') v = 0.85;
        pts.push(`${x0 + i},${230 - v * 40 * Math.max(0.35, amp)}`);
      }
      return `<line x1="${x0}" y1="230" x2="${x0 + 80}" y2="230" stroke="var(--line-2)"/><polyline points="${pts.join(' ')}" fill="none" stroke="${kind === 'ac' ? 'var(--c-voltage)' : 'var(--c-current)'}" stroke-width="2.2"/>`;
    };
    stage.innerHTML = `<svg viewBox="0 0 640 320">${STAGES.map(([n], i) => {
      const x = 20 + i * 104;
      return `<g data-i="${i}"><rect x="${x}" y="50" width="90" height="90" rx="10" fill="${i === sel ? 'var(--accent-soft)' : 'var(--surface)'}" stroke="${i === sel ? 'var(--accent)' : 'var(--line-2)'}" stroke-width="2"/>
        <text x="${x + 45}" y="155" text-anchor="middle" class="xsvg-text">${n}</text>${stageIcon(i, x + 45, 95)}${wave(STAGES[i][2], x + 5, STAGES[i][3])}
        ${i < 5 ? `<path d="M${x + 92} 95 h10" stroke="var(--sym)" stroke-width="2" marker-end="url(#m-arrow)"/>` : ''}</g>`;
    }).join('')}<text x="20" y="300" class="xsvg-text">Toca una etapa per veure què fa. Les gràfiques mostren la forma de la tensió (no a escala).</text>
      <text x="62" y="30" text-anchor="middle" class="xsvg-num">230 V CA</text><text x="580" y="30" text-anchor="middle" class="xsvg-num">5 V CC</text></svg>`;
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  el.append(intro('El carregador del mòbil', 'L\'endoll dona corrent altern de 230 V però el mòbil necessita corrent continu de 5 V. El carregador fa la conversió en diverses etapes.'),
    h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, stage), h('div', { class: 'side' }, desc,
      panel('Llegeix el teu carregador', h('p', { html: 'A l\'etiqueta hi pots trobar: <b>Input 100–240 V ~ 50/60 Hz</b> (entrada alterna) i <b>Output 5 V ⎓ 2 A</b> (sortida contínua). <b>AC</b> = corrent altern (CA) i <b>DC</b> = corrent continu (CC).' })),
      modelNote('Demostració conceptual. Molts carregadors moderns fan la conversió amb circuits electrònics commutats, però les idees (reduir, rectificar, filtrar i regular) són les mateixes.'))));
  return () => cancelAnimationFrame(raf);
}
function stageIcon(i, x, y) {
  switch (i) {
    case 0: return `<rect x="${x - 18}" y="${y - 22}" width="36" height="44" rx="6" fill="#f1f3f5" stroke="#868e96"/><circle cx="${x - 7}" cy="${y}" r="4" fill="#495057"/><circle cx="${x + 7}" cy="${y}" r="4" fill="#495057"/>`;
    case 1: return `<rect x="${x - 20}" y="${y - 18}" width="40" height="36" fill="none" stroke="#868e96" stroke-width="5"/>${[0, 1, 2, 3].map((k) => `<line x1="${x - 26}" y1="${y - 12 + k * 8}" x2="${x - 14}" y2="${y - 12 + k * 8}" stroke="url(#g-copper)" stroke-width="3"/><line x1="${x + 14}" y1="${y - 6 + k * 5}" x2="${x + 26}" y2="${y - 6 + k * 5}" stroke="url(#g-copper)" stroke-width="3"/>`).join('')}`;
    case 2: return `<path d="M${x - 10} ${y - 12} L${x - 10} ${y + 12} L${x + 10} ${y} Z" fill="none" stroke="var(--sym)" stroke-width="2.5"/><line x1="${x + 10}" y1="${y - 12}" x2="${x + 10}" y2="${y + 12}" stroke="var(--sym)" stroke-width="2.5"/>`;
    case 3: return `<line x1="${x - 14}" y1="${y - 5}" x2="${x + 14}" y2="${y - 5}" stroke="var(--sym)" stroke-width="3"/><line x1="${x - 14}" y1="${y + 5}" x2="${x + 14}" y2="${y + 5}" stroke="var(--sym)" stroke-width="3"/><path d="M${x} ${y - 5} v-14 M${x} ${y + 5} v14" stroke="var(--sym)" stroke-width="2"/>`;
    case 4: return `<rect x="${x - 16}" y="${y - 14}" width="32" height="28" rx="3" fill="#212529"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10" fill="#fff">5 V</text>`;
    default: return `<rect x="${x - 13}" y="${y - 24}" width="26" height="48" rx="5" fill="#343a40"/><rect x="${x - 10}" y="${y - 19}" width="20" height="34" rx="2" fill="#74c0fc"/><path d="M${x - 2} ${y - 12} l-5 9 h5 l-2 8 l7 -11 h-5 z" fill="#ffd43b"/>`;
  }
}

export const sections = { conductor: conductorSection, sentit: sentitSection, ccca: ccaSection, carregador: chargerSection };

export default function b2(main, rest) {
  return blockPage(main, 'b2', rest, sections);
}
