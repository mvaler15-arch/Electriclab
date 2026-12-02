/**
 * Explorador sincronitzat d'un component: vista real, mecanisme intern, símbol i circuit complet.
 * Les quatre vistes comparteixen un únic CircuitModel: accionar el component en qualsevol vista
 * fa reaccionar les altres tres a l'instant.
 */
import { h, icon } from '../ui/dom.js';
import { PARTS, installDefs } from '../art/parts.js';
import { DETAIL, DETAIL_VIEWBOX } from '../art/detail.js';
import { CircuitModel } from '../lab/model.js';
import { CircuitView } from '../lab/view.js';
import { seg } from '../ui/controls.js';
import { holdButton } from '../views/common.js';
import { store } from '../state.js';
import { fmtU } from '../engine/format.js';

const CAPTIONS = {
  switch: (c) => (c.state.closed ? 'Palanca a ON: el contacte toca i el circuit està tancat. Es queda així fins que el tornes a accionar.' : 'Palanca a OFF: el contacte està separat i el circuit està obert.'),
  pushNO: (c) => (c.state.pressed ? 'Prems el botó: el pont uneix els dos contactes i el circuit es tanca.' : 'Sense prémer: la molla manté el pont separat dels contactes. Circuit obert.'),
  pushNC: (c) => (c.state.pressed ? 'Prems el botó: el pont baixa, se separa dels contactes i el circuit s\'obre.' : 'Sense prémer: la molla empeny el pont contra els contactes. Circuit tancat.'),
  changeover: (c) => (c.state.pos ? 'Posició B: el born comú (1) està connectat amb el 3. El born 2 queda desconnectat.' : 'Posició A: el born comú (1) està connectat amb el 2. El born 3 queda desconnectat.'),
  crossover: (c) => (c.state.pos ? 'Posició creuada: connecta 1 amb 4 i 2 amb 3.' : 'Posició directa: connecta 1 amb 3 i 2 amb 4.'),
  fuse: (c, r) => (c.state.blown ? 'El filament s\'ha fos: el circuit queda obert fins que se substitueix el fusible.' : `Passen ${fmtU(Math.abs(r?.I || 0), 'A')}; el fusible aguanta fins a ${String(c.props.In).replace('.', ',')} A.`),
  breaker: (c) => (c.state.on ? 'Connectat: el corrent passa pel bimetall, la bobina i els contactes.' : c.state.trip === 'magnetic' ? 'Ha saltat per curtcircuit (bobina, disparament instantani). Elimina la causa i rearma\'l.' : c.state.trip === 'thermal' ? 'Ha saltat per sobrecàrrega (el bimetall s\'ha corbat). Elimina la causa i rearma\'l.' : 'Desconnectat manualment.'),
  lamp: (c, r) => (c.state.unscrewed ? 'Bombeta desenroscada: ja no toca els contactes del portalàmpades i el circuit queda obert.' : c.state.burnt ? 'Filament trencat: la bombeta està fosa.' : r?.on ? 'El corrent escalfa el filament fins que fa llum (i molta calor).' : 'Sense corrent, el filament és fred i fosc.'),
  led: (c, r) => (c.state.burnt ? 'LED cremat per excés d\'intensitat.' : r?.on ? 'El corrent travessa la unió semiconductora i s\'emet llum.' : r?.reverse ? 'Polaritat inversa: el LED no deixa passar el corrent.' : 'Sense prou tensió, el LED no condueix.'),
  battery: (c, r) => (Math.abs(r?.I || 0) > 1e-4 ? 'Les reaccions químiques impulsen els electrons pel circuit exterior del pol − al pol +.' : 'Circuit obert: la pila té tensió però no circula corrent.'),
  motor: (c, r) => (r?.on ? 'El corrent a la bobina crea un camp magnètic que fa girar el rotor entre els imants.' : 'Sense corrent, el rotor no gira.'),
  buzzer: (c, r) => (r?.on ? 'El disc vibra centenars de vegades per segon i produeix so.' : 'Sense corrent (o amb la polaritat invertida) no sona.'),
  resistor: (c, r) => `Hi passen ${fmtU(Math.abs(r?.I || 0), 'A')} i dissipa ${fmtU(Math.abs(r?.P || 0), 'W')} en forma de calor.`,
};

export function explorer({ type, circuit, compId = 'K', circuitMode = 'schem', titleNote, layers = {}, onChange, layout = 'four' }) {
  installDefs();
  const model = new CircuitModel(circuit);
  const P = PARTS[type];
  const comp = () => model.comp(compId);
  const res = () => model.result?.comp[compId];
  let showLabels = true;
  let alt = store.settings.alt;
  let showE = false;

  const mk = (cls) => h('div', { class: 'xstage' });
  const realStage = mk(); const intStage = mk(); const symStage = mk();
  const circStage = h('div', { class: `xstage sim-stage ${circuitMode === 'real' ? 'mat' : 'paper'}`, style: { minHeight: '230px' } });
  const capReal = h('footer'); const capInt = h('footer'); const capSym = h('footer'); const capCirc = h('footer');

  const operateHere = (ev) => {
    if (P.interactive === 'momentary') return; // es gestiona amb pointerdown/up
    if (P.interactive) model.operate(compId);
  };
  for (const st of [realStage, intStage, symStage]) {
    st.style.cursor = P.interactive ? 'pointer' : 'default';
    st.setAttribute('tabindex', P.interactive ? '0' : '-1');
    st.setAttribute('role', P.interactive ? 'button' : 'img');
    st.addEventListener('click', operateHere);
    if (P.interactive === 'momentary') {
      st.addEventListener('pointerdown', (e) => { e.preventDefault(); st.setPointerCapture?.(e.pointerId); model.press(compId, true); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => st.addEventListener(ev, () => model.press(compId, false)));
      st.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); model.press(compId, true); } });
      st.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') model.press(compId, false); });
    } else {
      st.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && P.interactive) { e.preventDefault(); model.operate(compId); } });
    }
  }

  const symSeg = seg({ options: [{ value: false, label: 'Normalitzat' }, { value: true, label: 'Apunts' }], value: alt, label: 'Tipus de símbol', onchange: (v) => { alt = v; cv.setAlt(v); paint(); } });
  const hasAlt = ['switch', 'pushNO', 'pushNC', 'changeover'].includes(type);
  const circSeg = seg({
    options: [{ value: 'real', label: 'Real' }, { value: 'schem', label: 'Esquema' }], value: circuitMode, label: 'Vista del circuit',
    onchange: (v) => { cv.setMode(v); circStage.className = `xstage sim-stage ${v === 'real' ? 'mat' : 'paper'}`; },
  });

  const box = (title, stage, cap, tools = null, extraCls = '') => h('div', { class: `xview ${extraCls}` }, h('header', {}, h('span', {}, title), h('span', { class: 'grow' }), tools), stage, cap);
  const vReal = box('Component real', realStage, capReal);
  const vInt = box('Mecanisme intern', intStage, capInt, h('button', { class: 'btn small ghost', onclick: () => { showLabels = !showLabels; paint(); } }, icon('tag'), 'Noms'));
  const vSym = box('Símbol elèctric', symStage, capSym, hasAlt ? symSeg.el : null);
  const vCirc = box('Circuit complet', circStage, capCirc, circSeg.el);
  const grid = h('div', { class: `explorer ${layout}` }, vReal, vInt, vSym, vCirc);
  if (layout === 'two') circStage.style.minHeight = '340px';

  // Botó gran (a més de poder tocar qualsevol vista)
  let action = null;
  if (P.interactive === 'momentary') {
    action = holdButton(`Mantén premut el polsador ${type === 'pushNO' ? 'NO' : 'NT'}`, () => model.press(compId, true), () => model.press(compId, false));
  } else if (P.interactive) {
    action = { el: h('button', { class: 'press-btn', onclick: () => model.operate(compId) }, P.interactive === 'replace' ? 'Substitueix el fusible' : P.interactive === 'screw' ? 'Desenrosca / enrosca la bombeta' : P.interactive === 'reset' ? 'Acciona la palanca' : `Acciona el ${P.name.toLowerCase().replace('(pia)', 'PIA')}`) };
  }
  const eSeg = seg({ options: [{ value: false, label: 'Sentit convencional' }, { value: true, label: 'Electrons' }], value: false, label: 'Sentit', onchange: (v) => { showE = v; cv.setLayers({ current: !v, electrons: v }); paint(); } });
  const bar = h('div', { class: 'big-action' }, action?.el, h('span', { class: 'chip' }, 'També pots tocar qualsevol de les quatre vistes'), h('span', { style: { flex: 1 } }), eSeg.el);
  const el = h('div', { class: 'explorer-wrap' }, bar, grid, titleNote ? h('p', { class: 'model-note' }, titleNote) : null);

  const cv = new CircuitView(circStage, model, { mode: circuitMode, padding: 46, alt, layers: { current: true, ...layers }, selectable: false });

  function paint() {
    const c = comp(); const r = res();
    if (!c) return;
    const [x, y, w, hh] = P.hit;
    const pad = 14;
    realStage.innerHTML = `<svg viewBox="${x - pad} ${y - pad} ${w + pad * 2} ${hh + pad * 2}" aria-hidden="true">${P.real(c, r, { meter: model.result?.meters?.[compId] })}</svg>`;
    realStage.setAttribute('aria-label', `${P.name}: ${CAPTIONS[type]?.(c, r) || ''}`);
    intStage.innerHTML = DETAIL[type] ? `<svg viewBox="${DETAIL_VIEWBOX}" aria-hidden="true">${DETAIL[type](c, r, { labels: showLabels, electrons: showE })}</svg>` : '';
    const symBox = type === 'changeover' || type === 'crossover' ? '-62 -46 124 92' : '-50 -36 100 62';
    symStage.innerHTML = `<svg viewBox="${symBox}" aria-hidden="true" class="cv-schem"><g class="symg" style="color:var(--sym)">${P.symbol(c, r, { alt })}</g>${termNums(type)}</svg>`;
    const cap = CAPTIONS[type]?.(c, r) || '';
    capInt.textContent = cap;
    capReal.textContent = realCaption(type, c, r);
    capSym.textContent = symCaption(type, alt);
    const st = model.result;
    capCirc.textContent = st.status === 'closed' ? 'Circuit tancat: circula corrent' : st.status === 'open' ? 'Circuit obert: no circula corrent' : st.status === 'short' ? 'Curtcircuit' : '';
  }
  let lastKey = '';
  const unsub = model.on((kind) => {
    if (kind !== 'solve') return;
    paint();
    const key = JSON.stringify(comp()?.state);
    if (key !== lastKey && lastKey) [vReal, vInt, vSym, vCirc].forEach((v) => { v.classList.remove('flash'); void v.offsetWidth; v.classList.add('flash'); setTimeout(() => v.classList.remove('flash'), 350); });
    lastKey = key;
    onChange?.(comp(), res(), model);
  });
  lastKey = JSON.stringify(comp()?.state);
  paint();
  // Gir dels rotors de les vistes estàtiques (motor)
  let raf = 0; let ang = 0; let last = performance.now();
  const spinLoop = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    for (const g of el.querySelectorAll('.xstage .rotor')) {
      const s = +g.dataset.spin; const sp = +g.dataset.speed;
      if (s) { ang = (ang + s * sp * 540 * dt) % 360; g.style.transform = `rotate(${ang}deg)`; }
    }
    raf = requestAnimationFrame(spinLoop);
  };
  if (type === 'motor') raf = requestAnimationFrame(spinLoop);

  return { el, model, view: cv, destroy() { cancelAnimationFrame(raf); unsub(); cv.destroy(); model.destroy(); } };
}

function termNums(type) {
  const T = PARTS[type].terminals;
  if (!['changeover', 'crossover'].includes(type)) return '';
  return Object.entries(T).map(([n, [x, y]]) => `<text x="${x + (x < 0 ? -6 : 6)}" y="${y - 5}" class="sl" font-size="10" text-anchor="${x < 0 ? 'end' : 'start'}" style="fill:var(--accent)">${n}</text>`).join('');
}
function realCaption(type, c, r) {
  switch (type) {
    case 'pushNO': return c.state.pressed ? 'Botó enfonsat' : 'Botó en repòs (la molla el torna amunt)';
    case 'pushNC': return c.state.pressed ? 'Botó enfonsat' : 'Botó en repòs';
    case 'switch': return c.state.closed ? 'Posició I (ON)' : 'Posició O (OFF)';
    case 'changeover': return `Basculant cap a ${c.state.pos ? 'baix (1-3)' : 'dalt (1-2)'}`;
    case 'crossover': return c.state.pos ? 'Posició creuada' : 'Posició directa';
    case 'lamp': return r?.on ? `Encesa al ${Math.round(Math.min(1, r.brightness) * 100)} %` : 'Apagada';
    default: return PARTS[type].name;
  }
}
function symCaption(type, alt) {
  if (['switch', 'pushNO', 'pushNC', 'changeover'].includes(type)) return alt ? 'Símbol no normalitzat (més fàcil de dibuixar, com als apunts)' : 'Símbol normalitzat (UNE-EN 60617)';
  if (type === 'crossover') return 'Símbol simplificat dels apunts (no normalitzat)';
  if (type === 'breaker') return 'Símbol simplificat d\'interruptor automàtic';
  return 'Símbol normalitzat';
}
