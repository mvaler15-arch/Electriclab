/** Bloc 5.1 · Generadors: pila, bateria, dinamo, alternador i placa fotovoltaica. */
import { h, icon } from '../ui/dom.js';
import { intro, panel, idea, keyList, modelNote, lay, seg, readout, circuitSim, simCard, predict } from '../views/common.js';
import { explorer } from '../widgets/explorer.js';
import { CircuitModel } from '../lab/model.js';
import { slider } from '../ui/controls.js';
import { fmt, fmtU } from '../engine/format.js';
import { reducedMotion } from '../state.js';

const TABS = [['pila', 'Pila'], ['bateria', 'Bateria'], ['dinamo', 'Dinamo'], ['alternador', 'Alternador'], ['placa', 'Placa fotovoltaica']];

export function generatorSection(el, ctx, pilaCircuit) {
  let cur = TABS.some((t) => t[0] === ctx.rest[0]) ? ctx.rest[0] : 'pila';
  const picker = seg({ options: TABS.map(([v, label]) => ({ value: v, label })), value: cur, label: 'Generador', onchange: (v) => { cur = v; location.hash.startsWith('#/b') && history.replaceState(null, '', `#/b5/generadors/${v}`); build(); } });
  const host = h('div');
  el.append(intro('Generadors: d\'on surt l\'energia elèctrica?', 'Els generadors transformen un altre tipus d\'energia (química, mecànica o lluminosa) en energia elèctrica.', picker.el), host);
  let destroy = null;
  function build() {
    destroy?.(); host.replaceChildren();
    destroy = ({ pila: pila, bateria, dinamo, alternador, placa })[cur](host, pilaCircuit);
  }
  build();
  return () => destroy?.();
}

function pila(host, mk) {
  const ex = explorer({ type: 'battery', circuit: mk(), circuitMode: 'real' });
  host.append(ex.el, h('div', { class: 'sim-row', style: { marginTop: '14px' } },
    panel('Com funciona una pila', h('p', {}, 'A l\'interior hi ha dos compostos químics. Quan es tanca el circuit, reaccionen: un perd electrons (pol −) i l\'altre en guanya (pol +). Els electrons fan el camí per fora, a través del circuit.'),
      keyList(['Genera corrent continu: sempre en el mateix sentit.', 'Té polaritat: born + i born −.', 'Quan la reacció s\'acaba, la pila està gastada i s\'ha de dur a un punt de recollida.'])),
    predict({ id: 'pila-obert', q: 'Amb l\'interruptor obert, la pila està gastant les reaccions químiques?', options: ['Sí, igual que amb el circuit tancat', 'No, pràcticament no hi ha reacció perquè no circula corrent'], correct: 1, explain: 'Sense circuit tancat no hi ha corrent i la reacció química quasi s\'atura (només hi ha una autodescàrrega molt lenta).' })));
  return () => ex.destroy();
}

function bateria(host) {
  let charge = 0.65; let mode = 'descarrega';
  const stage = h('div', { class: 'sim-stage paper', style: { height: '340px' } });
  const ms = seg({ options: [{ value: 'descarrega', label: 'Connecta la bombeta (descàrrega)' }, { value: 'carrega', label: 'Connecta el carregador (càrrega)' }, { value: 'off', label: 'Desconnecta' }], value: mode, onchange: (v) => { mode = v; } });
  const card = h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar' }, ms.el));
  let raf = 0; let last = performance.now(); let t = 0;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    if (mode === 'descarrega') charge = Math.max(0, charge - dt * 0.03);
    if (mode === 'carrega') charge = Math.min(1, charge + dt * 0.05);
    const lit = mode === 'descarrega' && charge > 0.02;
    const flowDir = mode === 'carrega' ? -1 : 1;
    const dots = mode === 'off' || (mode === 'descarrega' && charge <= 0.02) ? '' : Array.from({ length: 10 }, (_, i) => {
      const s = ((i / 10 + (reducedMotion() ? 0 : t * 0.25 * flowDir)) % 1 + 1) % 1;
      const p = loopPoint(s);
      return `<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="var(--c-current)"/>`;
    }).join('');
    stage.innerHTML = `<svg viewBox="0 0 520 320">
      <path d="M150 60 H410 V260 H150 Z" fill="none" stroke="var(--sym)" stroke-width="3" stroke-linejoin="round"/>${dots}
      <g transform="translate(110 110)"><rect width="80" height="150" rx="10" fill="#2b2f36"/><rect x="26" y="-10" width="28" height="12" rx="3" fill="#495057"/>
        <rect x="10" y="${10 + 130 * (1 - charge)}" width="60" height="${130 * charge}" rx="5" fill="${charge > 0.25 ? '#40c057' : '#fa5252'}"/>
        <text x="40" y="84" text-anchor="middle" font-weight="800" font-size="18" fill="#fff">${Math.round(charge * 100)}%</text></g>
      ${mode === 'carrega' ? '<g transform="translate(410 160)"><rect x="-40" y="-40" width="80" height="80" rx="10" fill="#e9ecef" stroke="#868e96"/><path d="M-6 -22 L-16 4 h12 l-4 20 L16 -6 h-12 z" fill="#fab005"/><text y="58" text-anchor="middle" class="xsvg-text">Carregador</text></g>'
    : `<g transform="translate(410 160)">${lit ? `<circle r="${30 + charge * 40}" fill="url(#g-glow)"/>` : ''}<circle r="22" fill="${lit ? '#fff3b0' : 'var(--surface)'}" stroke="var(--sym)" stroke-width="3"/><path d="M-15 -15 L15 15 M-15 15 L15 -15" stroke="var(--sym)" stroke-width="3"/><text y="50" text-anchor="middle" class="xsvg-text">Bombeta</text></g>`}
      <text x="150" y="300" class="xsvg-text">${mode === 'carrega' ? 'Energia elèctrica → energia química (la reacció s\'inverteix)' : mode === 'descarrega' ? (charge > 0.02 ? 'Energia química → energia elèctrica → llum' : 'Bateria descarregada: cal tornar-la a carregar') : 'Circuit obert'}</text></svg>`;
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  host.append(h('div', { class: 'sim-row' }, card, h('div', { class: 'side' },
    panel('Pila o bateria?', h('table', { class: 'table' },
      h('tr', {}, h('th', {}, ''), h('th', {}, 'Pila'), h('th', {}, 'Bateria')),
      h('tr', {}, h('td', {}, 'Reaccions'), h('td', {}, 'No reversibles'), h('td', {}, 'Reversibles')),
      h('tr', {}, h('td', {}, 'Recarregable'), h('td', {}, 'No'), h('td', {}, 'Sí')),
      h('tr', {}, h('td', {}, 'Exemples'), h('td', {}, 'Comandament, rellotge'), h('td', {}, 'Mòbil, cotxe elèctric'))),
    idea('Les piles recarregables emeten moltes menys emissions al llarg de la seva vida perquè duren molt més.', 'ok')),
    modelNote('Animació conceptual: la velocitat de càrrega i descàrrega està accelerada.'))));
  return () => cancelAnimationFrame(raf);
}
function loopPoint(s) {
  // Recorregut rectangular 150,60 → 410,60 → 410,260 → 150,260 (sentit horari)
  const L = [260, 200, 260, 200]; const tot = 920; let d = s * tot;
  const P = [[150, 60], [410, 60], [410, 260], [150, 260]];
  for (let i = 0; i < 4; i++) {
    if (d <= L[i]) { const a = P[i]; const b = P[(i + 1) % 4]; const k = d / L[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
    d -= L[i];
  }
  return P[0];
}

function dinamo(host) {
  let speed = 0; let angle = 0; let drag = null;
  const model = new CircuitModel(lay({ G: ['supply', -160, 0, 270, { V: 0, rReal: 1 }], L: ['lamp', 160, 0, 90, { R: 12, Vn: 6 }] }, [['G.pos', 'L.a'], ['L.b', 'G.neg']]));
  const sim = circuitSim(model, { mode: 'schem', height: 220, toggleMode: false, electrons: false });
  const stage = h('div', { class: 'sim-stage mat', style: { height: '300px', cursor: 'grab' } });
  const sl = slider({ label: 'Velocitat de gir', min: 0, max: 100, step: 1, value: 0, unit: '%', color: 'var(--c-energy)', oninput: (v) => { speed = v / 100; } });
  const rV = readout('Tensió generada', 'v'); const rI = readout('Intensitat', 'i');
  let raf = 0; let last = performance.now();
  stage.addEventListener('pointerdown', (e) => { drag = { a: Math.atan2(e.offsetY - 150, e.offsetX - 200) }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const r = stage.getBoundingClientRect();
    const a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width * 0.38);
    let d = a - drag.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    speed = Math.min(1, Math.max(0, speed * 0.7 + Math.abs(d) * 3)); drag.a = a; sl.set(speed * 100);
  });
  stage.addEventListener('pointerup', () => { drag = null; });
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!drag && !sl.input.matches(':active')) { /* manté la velocitat del control lliscant */ }
    angle = (angle + speed * 720 * dt) % 360;
    const V = 6 * speed;
    const G = model.comp('G');
    if (Math.abs(G.props.V - V) > 0.02) { G.props.V = V; model.update(); }
    const r = model.result.comp.L;
    rV.set(fmtU(V, 'V')); rI.set(fmtU(Math.abs(r.I), 'A'));
    stage.innerHTML = `<svg viewBox="0 0 400 300">
      <g transform="translate(150 150)"><circle r="80" fill="url(#g-steel)" stroke="#6f7782"/><circle r="66" fill="#e9ecef"/>
        <path d="M-66 -30 A72 72 0 0 1 -66 30 L-44 20 A48 48 0 0 0 -44 -20Z" fill="#d6336c"/><path d="M66 -30 A72 72 0 0 0 66 30 L44 20 A48 48 0 0 1 44 -20Z" fill="#1f6feb"/>
        <g transform="rotate(${angle})"><rect x="-38" y="-12" width="76" height="24" rx="5" fill="#9aa2ad"/>${Array.from({ length: 6 }, (_, i) => `<line x1="${-32 + i * 13}" y1="-14" x2="${-32 + i * 13}" y2="14" stroke="url(#g-copper)" stroke-width="5"/>`).join('')}
          <line x1="0" y1="0" x2="0" y2="-100" stroke="#495057" stroke-width="8" stroke-linecap="round"/><circle cy="-104" r="12" fill="#fab005" stroke="#a37b00"/></g>
        <circle r="8" fill="#495057"/></g>
      <text x="150" y="285" text-anchor="middle" class="xsvg-text">Arrossega la maneta en cercle o fes servir el control</text>
      <g transform="translate(320 120)">${r.on ? `<circle r="${20 + 40 * Math.min(1, r.brightness)}" fill="url(#g-glow)"/>` : ''}<circle r="16" fill="${r.on ? '#fff3b0' : '#f1f3f5'}" stroke="#495057" stroke-width="2.5"/><path d="M-11 -11 L11 11 M-11 11 L11 -11" stroke="#495057" stroke-width="2.5"/></g>
      <path d="M210 120 H304 M210 180 H330 V136" stroke="#495057" stroke-width="3" fill="none"/></svg>`;
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  host.append(h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar', style: { display: 'block' } }, sl.el)),
    h('div', { class: 'side' }, h('div', { class: 'readouts' }, rV.el, rI.el), sim.el,
      panel('La dinamo', h('p', {}, 'Fent girar una bobina dins del camp magnètic d\'uns imants, s\'impulsen els electrons de la bobina. Com més de pressa gira, més tensió genera.'),
        idea('Una dinamo de veritat porta un <b>col·lector</b> que fa que el corrent surti sempre en el mateix sentit (continu). Molts «dinamos» de bicicleta, en canvi, són petits alternadors i generen corrent altern.', 'warn'),
        modelNote('Model simplificat: la tensió és proporcional a la velocitat de gir (màxim 6 V).')))));
  return () => { cancelAnimationFrame(raf); sim.view.destroy(); model.destroy(); };
}

function alternador(host) {
  let freq = 1; let t = 0; const hist = [];
  const stage = h('div', { class: 'sim-stage paper', style: { height: '320px' } });
  const sl = slider({ label: 'Velocitat de gir (freqüència)', min: 0.2, max: 3, step: 0.1, value: 1, unit: 'Hz', color: 'var(--c-voltage)', oninput: (v) => { freq = v; } });
  let raf = 0; let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += reducedMotion() ? 0 : dt;
    const ang = 2 * Math.PI * freq * t;
    const v = Math.sin(ang) * (0.4 + 0.6 * freq / 3);
    hist.push(v); if (hist.length > 300) hist.shift();
    const pts = hist.map((y, i) => `${200 + i},${160 - y * 90}`).join(' ');
    stage.innerHTML = `<svg viewBox="0 0 520 320">
      <rect x="20" y="70" width="40" height="180" fill="#d6336c"/><text x="40" y="165" text-anchor="middle" font-weight="800" fill="#fff">N</text>
      <rect x="140" y="70" width="40" height="180" fill="#1f6feb"/><text x="160" y="165" text-anchor="middle" font-weight="800" fill="#fff">S</text>
      ${[0, 1, 2, 3, 4].map((i) => `<line x1="60" y1="${90 + i * 35}" x2="140" y2="${90 + i * 35}" stroke="var(--line-2)" stroke-dasharray="4 4"/>`).join('')}
      <g transform="translate(100 160)"><rect x="${-34 * Math.abs(Math.cos(ang))}" y="-60" width="${68 * Math.abs(Math.cos(ang)) + 2}" height="120" fill="none" stroke="url(#g-copper)" stroke-width="6"/></g>
      <line x1="200" y1="160" x2="510" y2="160" stroke="var(--line-2)"/><line x1="200" y1="50" x2="200" y2="270" stroke="var(--line-2)"/>
      <polyline points="${pts}" fill="none" stroke="var(--c-voltage)" stroke-width="2.6"/>
      <text x="206" y="58" class="xsvg-text">tensió (V)</text><text x="470" y="178" class="xsvg-text">temps</text>
      <text x="100" y="290" text-anchor="middle" class="xsvg-text">La bobina gira entre els imants</text>
      <text x="355" y="300" text-anchor="middle" class="xsvg-num">${fmt(freq, 1)} voltes per segon = ${fmt(freq, 1)} Hz</text></svg>`;
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  host.append(h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar', style: { display: 'block' } }, sl.el)),
    h('div', { class: 'side' }, panel('L\'alternador', h('p', {}, 'Quan la bobina gira dins del camp magnètic, la tensió generada canvia de signe cada mitja volta: és <b>corrent altern</b>.'),
      keyList(['Com més ràpid gira, més tensió i més cicles per segon.', 'A les centrals (hidràuliques, eòliques, tèrmiques, nuclears) una turbina fa girar alternadors enormes.', 'La xarxa elèctrica d\'Europa funciona a 50 Hz: 50 cicles complets per segon.']),
      h('a', { class: 'btn small', href: '#/b2/ccca' }, 'Compara el corrent continu i l\'altern')),
    modelNote('Model qualitatiu: la forma de la gràfica és sinusoidal; l\'amplitud creix amb la velocitat.'))));
  return () => cancelAnimationFrame(raf);
}

function placa(host) {
  const model = new CircuitModel(lay({ PV: ['solar', -160, 20, 270, { light: 0.7 }], M: ['motor', 160, 20, 90, { R: 20, Vn: 6 }] }, [['PV.pos', 'M.a'], ['M.b', 'PV.neg']]));
  const house = h('div', { class: 'sim-stage', style: { height: '300px' } });
  const sim = circuitSim(model, { mode: 'real', height: 260, electrons: false });
  const rV = readout('Tensió', 'v'); const rI = readout('Intensitat', 'i'); const rP = readout('Potència', 'p');
  const sl = slider({ label: 'Llum del sol', min: 0, max: 100, step: 1, value: 70, unit: '%', color: 'var(--c-energy)', oninput: (v) => { model.comp('PV').props.light = v / 100; model.update(); } });
  function paint() {
    const L = model.comp('PV').props.light;
    const r = model.result.comp.M; const pv = model.result.comp.PV;
    rV.set(fmtU(pv.V, 'V')); rI.set(fmtU(Math.abs(pv.I), 'A')); rP.set(fmtU(Math.abs(pv.P), 'W'));
    const sky = L > 0.05 ? `rgb(${Math.round(60 + 120 * L)},${Math.round(90 + 120 * L)},${Math.round(150 + 90 * L)})` : '#1b2233';
    house.innerHTML = `<svg viewBox="0 0 480 300"><rect width="480" height="300" fill="${sky}"/>
      <circle cx="80" cy="${170 - 120 * L}" r="${22 + 8 * L}" fill="${L > 0.05 ? '#ffd43b' : '#adb5bd'}" opacity="${0.4 + 0.6 * L}"/>
      ${L > 0.1 ? Array.from({ length: 5 }, (_, i) => `<line x1="${110 + i * 8}" y1="${190 - 120 * L + i * 10}" x2="${230 + i * 12}" y2="${130 + i * 6}" stroke="#ffe066" stroke-width="2" opacity="${L * 0.7}" stroke-dasharray="6 6"/>`).join('') : ''}
      <rect y="250" width="480" height="50" fill="#5c940d"/>
      <polygon points="200,150 320,90 440,150" fill="#c92a2a"/><rect x="215" y="150" width="210" height="100" fill="#f1f3f5"/>
      <g transform="rotate(-26.5 320 120)"><rect x="250" y="100" width="130" height="34" fill="url(#g-solar)" stroke="#adb5bd"/>${[0, 1, 2, 3].map((i) => `<line x1="${282 + i * 32}" y1="100" x2="${282 + i * 32}" y2="134" stroke="#8fa6d8"/>`).join('')}</g>
      <rect x="245" y="185" width="40" height="40" fill="${r.on ? '#fff3b0' : '#495057'}"/><rect x="345" y="185" width="40" height="40" fill="${r.on ? '#fff3b0' : '#495057'}"/>
      <text x="320" y="275" text-anchor="middle" class="xsvg-text" style="fill:#fff;stroke:none">${L < 0.05 ? 'De nit la placa no genera electricitat' : 'La placa transforma la llum en energia elèctrica'}</text></svg>`;
  }
  const unsub = model.on((k) => { if (k === 'solve') paint(); });
  paint();
  host.append(h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, house, h('div', { class: 'sim-bar', style: { display: 'block' } }, sl.el)),
    h('div', { class: 'side' }, h('div', { class: 'readouts' }, rV.el, rI.el, rP.el), panel('La placa fotovoltaica', h('p', {}, 'Genera corrent continu a partir de la llum. No s\'esgota, però no funciona a les fosques: per això les instal·lacions solars sovint tenen bateries.'),
      modelNote('Model simplificat i explícit: la tensió i la resistència interna de la placa depenen de la il·luminació. No són mesures reals.')))),
  sim.el);
  return () => { unsub(); sim.view.destroy(); model.destroy(); };
}
