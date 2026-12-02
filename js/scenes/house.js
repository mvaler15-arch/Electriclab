/**
 * Escenes reals de control elèctric: representació contextual + muntatge real + esquema,
 * tots tres sincronitzats amb el mateix model de circuit.
 * Són simulacions conceptuals de muntatges didàctics de baixa tensió.
 */
import { h, icon } from '../ui/dom.js';
import { intro, panel, idea, keyList, modelNote, lay, seg, predict } from '../views/common.js';
import { CircuitModel } from '../lab/model.js';
import { CircuitView } from '../lab/view.js';
import { presetById } from '../data/circuits.js';
import { DETAIL, DETAIL_VIEWBOX } from '../art/detail.js';
import { store } from '../state.js';

const lampSVG = (x, y, on, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${on ? '<path d="M-14 6 L-90 170 L90 170 L14 6 Z" fill="url(#g-glow)" opacity=".55"/><circle r="40" fill="url(#g-glow)"/>' : ''}
  <line x1="0" y1="-30" x2="0" y2="-8" stroke="#555" stroke-width="2"/><path d="M-16 -8 L16 -8 L10 6 L-10 6 Z" fill="#3b3f46"/><circle cy="12" r="9" fill="${on ? '#fff3b0' : '#e9ecf0'}" stroke="#aab2bd"/></g>`;
const plate = (x, y, comp, label) => {
  const pos = comp?.state.pos ?? (comp?.state.closed ? 1 : 0);
  return `<g class="hot" data-op="${comp.id}" tabindex="0" role="button" aria-label="${label}" transform="translate(${x} ${y})" style="cursor:pointer">
    <rect x="-16" y="-22" width="32" height="44" rx="5" fill="#fbfbfb" stroke="#9aa2ad" stroke-width="1.5"/><rect x="-9" y="${pos ? -2 : -16}" width="18" height="18" rx="3" fill="#5b4bc4"/>
    <circle r="30" fill="transparent" class="hot-ring"/><text y="40" text-anchor="middle" class="xsvg-text">${label}</text></g>`;
};

const SCENES = {
  passadis: {
    title: 'El passadís', preset: 'twopoint',
    text: 'Encén el llum en entrar per un extrem i apaga\'l quan surtis per l\'altre. Cada commutador inverteix l\'estat del llum.',
    keys: ['Dos commutadors units pels borns 2 i 3 (els «ponts»).', 'El llum s\'encén quan els dos commutadors connecten el mateix pont.', 'Accionar qualsevol dels dos inverteix l\'estat.'],
    ctx(m, r) {
      const on = r.comp.L?.on;
      return `<rect width="480" height="300" fill="${on ? '#f6efd9' : '#3a3f4b'}"/>
        <polygon points="0,0 160,90 160,210 0,300" fill="${on ? '#e9dfc4' : '#2f333d'}"/><polygon points="480,0 320,90 320,210 480,300" fill="${on ? '#e9dfc4' : '#2f333d'}"/>
        <polygon points="0,300 160,210 320,210 480,300" fill="${on ? '#c9a77d' : '#3f3a35'}"/><polygon points="0,0 160,90 320,90 480,0" fill="${on ? '#f3ecdb' : '#343843'}"/>
        <rect x="160" y="90" width="160" height="120" fill="${on ? '#efe6cf' : '#262a33'}"/><rect x="220" y="130" width="40" height="80" fill="#8b5e34" stroke="#5e3c1f"/>
        ${lampSVG(240, 30, on)}
        ${plate(60, 150, m.comp('C1'), 'Commutador 1')}${plate(300, 150, m.comp('C2'), 'Commutador 2')}`;
    },
  },
  dormitori: {
    title: 'El dormitori', preset: 'twopoint',
    text: 'Encén el llum en entrar per la porta i apaga\'l des del llit sense aixecar-te.',
    keys: ['És el mateix circuit que el del passadís.', 'Un commutador al costat de la porta i l\'altre a la tauleta de nit.'],
    ctx(m, r) {
      const on = r.comp.L?.on;
      return `<rect width="480" height="300" fill="${on ? '#f4ecda' : '#323642'}"/><rect y="230" width="480" height="70" fill="${on ? '#c8a27a' : '#3b352f'}"/>
        <rect x="40" y="90" width="80" height="140" fill="#9c6b3f" stroke="#6b4423"/><circle cx="108" cy="162" r="4" fill="#e0c068"/>
        <rect x="260" y="170" width="190" height="50" rx="6" fill="#6c7bd8"/><rect x="250" y="150" width="20" height="80" rx="4" fill="#8b5e34"/><rect x="275" y="160" width="60" height="22" rx="8" fill="#fff"/>
        <rect x="200" y="190" width="40" height="40" fill="#8b5e34"/>
        ${lampSVG(300, 20, on)}${plate(160, 140, m.comp('C1'), 'Porta')}${plate(220, 150, m.comp('C2'), 'Llit')}`;
    },
  },
  escala: {
    title: 'L\'escala de tres plantes', preset: 'threepoint',
    text: 'El llum de l\'escala es pot encendre o apagar des de qualsevol de les tres plantes.',
    keys: ['Commutador a la planta baixa i a la segona planta.', 'Commutador de creuament a la primera planta, entre els dos.', 'Per a més punts s\'afegeixen més commutadors de creuament.'],
    ctx(m, r) {
      const on = r.comp.L?.on;
      const bg = on ? '#f3ead6' : '#30343f';
      const fl = on ? '#b9a07a' : '#4a4540';
      return `<rect width="480" height="300" fill="${bg}"/>
        ${[0, 1, 2].map((f) => `<rect x="20" y="${284 - f * 92}" width="440" height="8" fill="${fl}"/><text x="452" y="${276 - f * 92}" text-anchor="end" class="xsvg-text">${['Planta baixa', '1a planta', '2a planta'][f]}</text>`).join('')}
        <path d="M150 284 ${Array.from({ length: 6 }, (_, i) => `L${150 + i * 30} ${284 - (i + 1) * 15.3} L${180 + i * 30} ${284 - (i + 1) * 15.3}`).join(' ')}" stroke="${on ? '#8b6b45' : '#5a524a'}" stroke-width="4" fill="none"/>
        <path d="M330 192 ${Array.from({ length: 6 }, (_, i) => `L${330 - i * 30} ${192 - (i + 1) * 15.3} L${300 - i * 30} ${192 - (i + 1) * 15.3}`).join(' ')}" stroke="${on ? '#8b6b45' : '#5a524a'}" stroke-width="4" fill="none"/>
        ${lampSVG(400, 120, on, 0.7)}
        ${plate(60, 238, m.comp('C1'), '')}${plate(60, 146, m.comp('X'), '')}${plate(60, 54, m.comp('C2'), '')}
        <text x="84" y="242" class="xsvg-text">Commutador</text><text x="84" y="150" class="xsvg-text">Creuament</text><text x="84" y="58" class="xsvg-text">Commutador</text>`;
    },
  },
  nevera: {
    title: 'La nevera', preset: 'fridge',
    text: 'Obre i tanca la porta. Quan la porta està tancada prem el polsador NT i el llum s\'apaga; en obrir-la, el polsador queda lliure i el llum s\'encén.',
    keys: ['Polsador normalment tancat (NT).', 'Porta tancada = polsador premut = circuit obert.', 'Porta oberta = polsador lliure = circuit tancat.'],
    contextModes: true,
    ctx(m, r) {
      const p = m.comp('P1'); const open = !p.state.pressed;
      const on = r.comp.L?.on;
      return `<rect width="480" height="300" fill="var(--stage)"/>
        <rect x="150" y="20" width="180" height="270" rx="10" fill="#e9edf2" stroke="#9aa2ad" stroke-width="2"/>
        <rect x="160" y="30" width="160" height="250" rx="6" fill="${on ? '#fffbe6' : '#c8ced8'}"/>${on ? '<circle cx="240" cy="50" r="60" fill="url(#g-glow)" opacity=".8"/>' : ''}
        <circle cx="240" cy="44" r="8" fill="${on ? '#fff3b0' : '#e9ecf0'}" stroke="#aab2bd"/>
        <rect x="170" y="110" width="140" height="6" fill="#aab2bd"/><rect x="170" y="190" width="140" height="6" fill="#aab2bd"/>
        <rect x="185" y="80" width="30" height="30" rx="4" fill="#e03131"/><rect x="230" y="160" width="40" height="30" rx="6" fill="#40c057"/><ellipse cx="200" cy="250" rx="22" ry="14" fill="#ffd43b"/>
        <rect x="316" y="140" width="12" height="16" rx="2" fill="${open ? '#2b8a3e' : '#c92a2a'}"/><text x="350" y="152" class="xsvg-text">polsador NT</text>
        <g class="hot" data-op="door" style="cursor:pointer" tabindex="0" role="button" aria-label="${open ? 'Tanca la porta' : 'Obre la porta'}">
          ${open ? '<polygon points="330,20 430,50 430,260 330,290" fill="#f8f9fb" stroke="#9aa2ad" stroke-width="2"/><rect x="345" y="120" width="8" height="70" rx="4" fill="#9aa2ad"/>'
    : '<rect x="150" y="20" width="180" height="270" rx="10" fill="#f8f9fb" stroke="#9aa2ad" stroke-width="2"/><rect x="300" y="120" width="10" height="70" rx="5" fill="#9aa2ad"/>'}
        </g>
        <text x="240" y="298" text-anchor="middle" class="xsvg-text">Toca la porta per ${open ? 'tancar-la' : 'obrir-la'}</text>`;
    },
    door(m) { const p = m.comp('P1'); m.press('P1', !p.state.pressed); },
    init(m) { m.comp('P1').state.pressed = true; },
  },
  timbre: {
    title: 'El timbre', preset: 'bell',
    text: 'Mantén premut el botó del timbre de la porta: el brunzidor sona només mentre el prems.',
    keys: ['Polsador normalment obert (NO).', 'Mentre el prems, el circuit es tanca i el brunzidor sona.', 'En deixar-lo anar, la molla l\'obre de nou.'],
    ctx(m, r) {
      const on = r.comp.Z?.on; const pr = m.comp('P1').state.pressed;
      return `<rect width="480" height="300" fill="var(--stage)"/><rect x="40" y="40" width="200" height="250" fill="#d9c7a8"/><rect x="80" y="80" width="120" height="210" fill="#8b5e34" stroke="#5e3c1f" stroke-width="2"/><circle cx="185" cy="190" r="5" fill="#e0c068"/>
        <g class="hot" data-op="P1" data-hold="1" style="cursor:pointer" tabindex="0" role="button" aria-label="Botó del timbre (mantén premut)"><rect x="232" y="150" width="40" height="56" rx="6" fill="#f1f3f5" stroke="#868e96"/><circle cx="252" cy="178" r="${pr ? 9 : 11}" fill="${pr ? '#d9a400' : '#ffd43b'}" stroke="#a37b00"/><circle cx="252" cy="178" r="34" fill="transparent"/></g>
        <text x="252" y="226" text-anchor="middle" class="xsvg-text">Mantén premut</text>
        <rect x="320" y="60" width="130" height="90" rx="10" fill="#e9ecef"/><circle cx="385" cy="105" r="28" fill="url(#g-black)"/>
        ${on ? '<g class="waves" stroke="var(--c-energy)" fill="none" stroke-width="3" stroke-linecap="round"><path d="M425 80 q14 25 0 50"/><path d="M438 70 q22 35 0 70"/><path d="M345 80 q-14 25 0 50"/><path d="M332 70 q-22 35 0 70"/></g>' : ''}
        <text x="385" y="170" text-anchor="middle" class="xsvg-text">${on ? 'Ring!' : 'Brunzidor dins de casa'}</text>`;
    },
  },
  barrera: {
    title: 'La barrera de l\'aparcament', custom: () => lay({ B: ['battery', -200, 0, 270], S: ['switch', -60, -120, 0, {}, { closed: false }], X: ['crossover', 100, -100], M: ['motor', 280, -100, 90] },
      [['B.pos', 'S.a'], ['S.b', 'X.1'], ['B.neg', 'X.2', { mid: 140 }], ['X.3', 'M.a'], ['X.4', 'M.b']]),
    text: 'L\'interruptor engega o atura el motor i el commutador de creuament n\'inverteix el sentit de gir: la barrera puja o baixa.',
    keys: ['Inversió de polaritat amb un commutador de creuament.', 'El motor de corrent continu canvia el sentit de gir quan s\'inverteix la polaritat.', 'A les barreres reals, uns finals de cursa aturen el motor a dalt i a baix.'],
    ctx(m, r, st) {
      const mr = r.comp.M; const a = st.angle;
      return `<rect width="480" height="300" fill="var(--stage)"/><rect y="230" width="480" height="70" fill="#868e96"/><rect y="262" width="480" height="4" fill="#fff" stroke-dasharray="20 14" stroke="#fff"/>
        <rect x="70" y="140" width="50" height="92" rx="6" fill="#ffd43b" stroke="#a37b00"/><circle cx="95" cy="160" r="9" fill="#495057"/>
        <g transform="rotate(${-a} 95 160)"><rect x="95" y="152" width="300" height="16" rx="8" fill="#fff" stroke="#adb5bd"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="${120 + i * 56}" y="152" width="28" height="16" fill="#e03131"/>`).join('')}</g>
        <rect x="380" y="200" width="70" height="32" rx="8" fill="#4c6ef5"/><circle cx="395" cy="232" r="8" fill="#212529"/><circle cx="435" cy="232" r="8" fill="#212529"/>
        <text x="240" y="40" text-anchor="middle" class="xsvg-num">${mr?.on ? (mr.dir > 0 ? 'Motor girant: la barrera puja ↑' : 'Motor girant: la barrera baixa ↓') : 'Motor aturat'}</text>`;
    },
    tick(m, r, st, dt) {
      const mr = r.comp.M;
      if (!mr?.on) return false;
      const na = Math.max(0, Math.min(85, st.angle + mr.dir * 40 * dt * mr.speed));
      const changed = na !== st.angle; st.angle = na; return changed;
    },
    state: () => ({ angle: 0 }),
  },
  alternatives: {
    title: 'Dues bombetes alternatives', preset: 'alternate',
    text: 'Un rètol de vestidor: amb un sol commutador tries si s\'encén «LLIURE» o «OCUPAT».',
    keys: ['El commutador connecta el born comú amb una sortida o l\'altra.', 'Mai no s\'encenen les dues bombetes alhora.'],
    ctx(m, r) {
      const a = r.comp.L1?.on; const b = r.comp.L2?.on;
      return `<rect width="480" height="300" fill="var(--stage)"/><rect x="60" y="60" width="360" height="130" rx="12" fill="#212529"/>
        <rect x="80" y="80" width="150" height="90" rx="8" fill="${a ? '#2b8a3e' : '#2f3338'}"/><text x="155" y="133" text-anchor="middle" font-size="22" font-weight="800" fill="${a ? '#fff' : '#555'}">LLIURE</text>
        <rect x="250" y="80" width="150" height="90" rx="8" fill="${b ? '#c92a2a' : '#2f3338'}"/><text x="325" y="133" text-anchor="middle" font-size="22" font-weight="800" fill="${b ? '#fff' : '#555'}">OCUPAT</text>
        ${a ? '<circle cx="155" cy="125" r="90" fill="url(#g-glow)" opacity=".25"/>' : ''}${b ? '<circle cx="325" cy="125" r="90" fill="url(#g-glow)" opacity=".25"/>' : ''}
        ${plate(240, 245, m.comp('C'), 'Commutador')}`;
    },
  },
};

export function scenesSection(el, ctx) {
  const ids = Object.keys(SCENES);
  let cur = ids.includes(ctx.rest[0]) ? ctx.rest[0] : 'passadis';
  const picker = seg({ options: ids.map((id) => ({ value: id, label: SCENES[id].title.replace('La barrera de l\'aparcament', 'Barrera (motor)').replace('L\'escala de tres plantes', 'Escala') })), value: cur, label: 'Escena', onchange: (v) => { cur = v; location.hash.startsWith('#/b') && history.replaceState(null, '', `#/b5/escenes/${v}`); build(); } });
  const host = h('div');
  el.append(intro('Escenes reals', 'Per a què serveixen els elements de control? Interactua amb l\'escena, el muntatge o l\'esquema: les tres vistes estan sincronitzades.', picker.el), host);
  let destroy = null;
  function build() {
    destroy?.();
    host.replaceChildren();
    const S = SCENES[cur];
    const circuit = S.custom ? S.custom() : presetById(S.preset).make();
    const model = new CircuitModel(circuit);
    S.init?.(model); model.update();
    const st = S.state ? S.state() : {};
    let ctxMode = 'scene';
    const ctxStage = h('div', { class: 'xstage', style: { minHeight: '300px' } });
    const realStage = h('div', { class: 'xstage sim-stage mat', style: { minHeight: '300px' } });
    const schStage = h('div', { class: 'xstage sim-stage paper', style: { minHeight: '300px' } });
    const ctxTools = S.contextModes ? seg({ options: [{ value: 'scene', label: 'Nevera' }, { value: 'mech', label: 'Mecanisme' }], value: 'scene', onchange: (v) => { ctxMode = v; paint(); } }).el : null;
    const grid = h('div', { class: 'explorer scene3' },
      h('div', { class: 'xview' }, h('header', {}, h('span', {}, S.title), h('span', { class: 'grow' }), ctxTools), ctxStage),
      h('div', { class: 'xview' }, h('header', {}, 'Muntatge real (baixa tensió)'), realStage),
      h('div', { class: 'xview' }, h('header', {}, 'Esquema elèctric'), schStage));
    const vReal = new CircuitView(realStage, model, { mode: 'real', padding: 40, selectable: false });
    const vSch = new CircuitView(schStage, model, { mode: 'schem', padding: 40, selectable: false, alt: store.settings.alt });
    function paint() {
      const r = model.result;
      if (ctxMode === 'mech' && cur === 'nevera') ctxStage.innerHTML = `<svg viewBox="${DETAIL_VIEWBOX}">${DETAIL.pushNC(model.comp('P1'), r.comp.P1, { labels: true })}</svg>`;
      else ctxStage.innerHTML = `<svg viewBox="0 0 480 300" aria-hidden="false">${S.ctx(model, r, st)}</svg>`;
    }
    // Interacció amb l'escena contextual
    ctxStage.addEventListener('click', (e) => {
      const hot = e.target.closest('[data-op]');
      if (!hot || hot.dataset.hold) return;
      if (hot.dataset.op === 'door') S.door(model); else model.operate(hot.dataset.op);
    });
    ctxStage.addEventListener('keydown', (e) => {
      const hot = e.target.closest('[data-op]');
      if (!hot || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      if (hot.dataset.hold) { model.press(hot.dataset.op, true); return; }
      if (hot.dataset.op === 'door') S.door(model); else model.operate(hot.dataset.op);
    });
    ctxStage.addEventListener('keyup', (e) => { const hot = e.target.closest('[data-hold]'); if (hot) model.press(hot.dataset.op, false); });
    ctxStage.addEventListener('pointerdown', (e) => { const hot = e.target.closest('[data-hold]'); if (hot) { e.preventDefault(); ctxStage.setPointerCapture(e.pointerId); model.press(hot.dataset.op, true); } });
    ['pointerup', 'pointercancel'].forEach((ev) => ctxStage.addEventListener(ev, () => { const p = model.comp('P1'); if (S.preset === 'bell' && p?.state.pressed) model.press('P1', false); }));
    const unsub = model.on((k) => { if (k === 'solve') { const f = document.activeElement?.dataset?.op; paint(); if (f) ctxStage.querySelector(`[data-op="${f}"]`)?.focus(); } });
    paint();
    let raf = 0; let last = performance.now();
    if (S.tick) {
      const loop = (t) => { const dt = Math.min(0.05, (t - last) / 1000); last = t; if (S.tick(model, model.result, st, dt)) paint(); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
    }
    host.append(grid, h('div', { class: 'sim-row', style: { marginTop: '14px' } },
      panel(S.title, h('p', {}, S.text), keyList(S.keys)),
      h('div', { class: 'side' }, idea('Aquestes escenes són <b>simulacions conceptuals</b> o muntatges didàctics de baixa tensió (piles). No manipulis mai la instal·lació elèctrica de casa: treballa a 230 V i és perillosa.', 'danger'),
        h('a', { class: 'btn', href: `#/laboratori?${S.preset ? `p=${S.preset}` : ''}` }, icon('circuit'), 'Obre aquest circuit al laboratori'))));
    destroy = () => { cancelAnimationFrame(raf); unsub(); vReal.destroy(); vSch.destroy(); model.destroy(); };
  }
  build();
  return () => destroy?.();
}
