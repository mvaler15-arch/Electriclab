/** Peces d'interfície compartides per les pàgines de contingut. */
import { h, icon, toast } from '../ui/dom.js';
import { blockById } from '../data/blocks.js';
import { store, mark, speak } from '../state.js';
import { CircuitView } from '../lab/view.js';
import { seg, toggle } from '../ui/controls.js';
import { setCrumb } from '../app.js';

export const lvl = () => store.settings.level;
export const isVisual = () => lvl() === 'visual';
export const isAdv = () => lvl() === 'avancat';
/** Tria un text segons el nivell. */
export const byLevel = (o) => o[lvl()] ?? o.eso;

/** Pàgina de bloc amb subnavegació per apartats. */
export function blockPage(main, blockId, rest, renderers) {
  const b = blockById(blockId);
  const sec = rest[0] && renderers[rest[0]] ? rest[0] : b.sections[0][0];
  const secTitle = b.sections.find((s) => s[0] === sec)?.[1] || '';
  setCrumb(`${b.n}. ${b.short}`, secTitle);
  const sub = h('nav', { class: 'subnav', 'aria-label': `Apartats de ${b.short}` },
    b.sections.map(([id, t], i) => h('a', { href: `#/${b.id}/${id}`, 'aria-current': id === sec ? 'page' : 'false' }, `${b.n}.${i + 1} ${t}`)));
  const head = h('div', { class: 'block-head' }, h('div', { class: 'block-head-inner' },
    h('h1', {}, h('span', { class: 'num' }, `Bloc ${b.n}`), b.title),
    h('p', {}, b.lead),
    sub));
  const body = h('div', { class: 'lesson view-enter' });
  main.append(head, body);
  mark('visited', `${b.id}/${sec}`);
  const cleanups = [];
  const r = renderers[sec](body, { add: (fn) => cleanups.push(fn), rest: rest.slice(1) });
  if (typeof r === 'function') cleanups.push(r);
  // Enllaç a l'apartat següent
  const idx = b.sections.findIndex((s) => s[0] === sec);
  const next = b.sections[idx + 1];
  body.append(h('div', { class: 'next-row' },
    next ? h('a', { class: 'btn primary', href: `#/${b.id}/${next[0]}` }, `Següent: ${next[1]}`, icon('next'))
      : (b.n < 8 ? h('a', { class: 'btn primary', href: `#/b${b.n + 1}` }, `Bloc ${b.n + 1}`, icon('next')) : h('a', { class: 'btn primary', href: '#/taller' }, 'Ves al taller de muntatge', icon('next')))));
  return () => cleanups.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
}

export function intro(title, text, ...extra) {
  const t = typeof text === 'object' && text && !(text instanceof Node) ? byLevel(text) : text;
  const speakBtn = isVisual() ? h('button', { class: 'btn small', onclick: () => speak(`${title}. ${typeof t === 'string' ? t : ''}`) }, icon('speaker'), 'Escolta') : null;
  return h('div', { class: 'lesson-intro' },
    h('div', {}, h('h2', {}, title), t ? h('p', {}, t) : null),
    h('div', { class: 'big-action' }, speakBtn, ...extra));
}

/** Contenidor de simulació. */
export function simCard({ tag, stage = 'mat', height = 360, top, bar, note, fs = true, cls = '' } = {}) {
  const stageEl = h('div', { class: `sim-stage ${stage}`, style: { height: `${height}px` } });
  const corner = h('div', { class: 'sim-corner' });
  const el = h('div', { class: `sim ${cls}` }, top ? h('div', { class: 'sim-top' }, top) : null, h('div', { style: { position: 'relative', flex: '1' } }, tag ? h('div', { class: 'sim-tag' }, tag) : null, corner, stageEl), bar ? h('div', { class: 'sim-bar' }, bar) : null, note ? h('div', { class: 'sim-note' }, note) : null);
  if (fs) {
    const b = h('button', { class: 'icon-btn', title: 'Pantalla completa', 'aria-label': 'Simulació a pantalla completa' }, icon('expand'));
    b.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else el.requestFullscreen?.().then(() => { stageEl.style.height = 'auto'; }).catch(() => {});
    });
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) stageEl.style.height = `${height}px`; });
    corner.append(b);
  }
  return { el, stage: stageEl, corner };
}

/** Simulació de circuit completa (vista + controls de visualització). */
export function circuitSim(model, { mode = 'real', tag, height = 360, layers = {}, bar = [], note, toggleMode = true, electrons = true, onPick, padding, alt } = {}) {
  const card = simCard({ stage: mode === 'real' ? 'mat' : 'paper', height, note, bar: [] });
  const view = new CircuitView(card.stage, model, { mode, layers: { current: true, ...layers }, onPick, padding, alt: alt ?? store.settings.alt });
  const barEl = card.el.querySelector('.sim-bar') || h('div', { class: 'sim-bar' });
  if (!card.el.querySelector('.sim-bar')) card.el.append(barEl);
  if (toggleMode) {
    const s = seg({
      options: [{ value: 'real', label: 'Realista' }, { value: 'schem', label: 'Esquema' }], value: mode, label: 'Vista',
      onchange: (v) => { view.setMode(v); card.stage.className = `sim-stage ${v === 'real' ? 'mat' : 'paper'}`; },
    });
    barEl.append(s.el);
  }
  barEl.append(...[].concat(bar));
  if (electrons) barEl.append(h('span', { class: 'spacer' }), currentToggles(view));
  if (tag) card.corner.before(h('div', { class: 'sim-tag' }, tag));
  return { el: card.el, view, stage: card.stage, bar: barEl };
}

/** Commutadors del sentit del corrent (convencional / electrons / tots dos). */
export function currentToggles(view) {
  const s = seg({
    options: [{ value: 'conv', label: 'Corrent', title: 'Sentit convencional (+ → −)' }, { value: 'e', label: 'Electrons', title: 'Moviment dels electrons (− → +)' }, { value: 'both', label: 'Tots dos' }],
    value: view.layers.electrons ? (view.layers.current ? 'both' : 'e') : 'conv', label: 'Sentit del corrent',
    onchange: (v) => view.setLayers({ current: v !== 'e', electrons: v !== 'conv' }),
  });
  return s.el;
}

export function panel(title, ...children) { return h('div', { class: 'panel-card' }, title ? h('h3', {}, title) : null, ...children); }
export function idea(text, kind = '') { return h('div', { class: `idea ${kind}`, html: text }); }
export function p(html) { return h('p', { html }); }
export function keyList(items) { return h('ul', { class: 'key-list' }, items.map((t) => h('li', { html: t }))); }
export function formula(html) { return h('div', { class: 'formula', html }); }
export function modelNote(t) { return h('div', { class: 'model-note', html: t }); }

export function readout(label, cls = '') {
  const b = h('b', {}, '—');
  return { el: h('div', { class: `ro ${cls}` }, h('small', {}, label), b), set: (t) => { b.textContent = t; } };
}

export function statusPill() {
  const el = h('span', { class: 'status-pill off', role: 'status', 'aria-live': 'polite' }, '—');
  return { el, set(t, k) { el.textContent = t; el.className = `status-pill ${k}`; } };
}

/** Pregunta de predicció (Prediu → Comprova). */
export function predict({ id, q, options, correct, explain, onAnswer }) {
  const fb = h('div', { class: 'fb' });
  const done = store.progress.predictions?.[id];
  const btns = options.map((o, i) => h('button', {
    type: 'button',
    onclick: () => {
      btns.forEach((b, j) => { b.classList.toggle('right', j === correct); b.classList.toggle('wrong', j === i && i !== correct); b.disabled = true; });
      fb.innerHTML = `${i === correct ? '<b>Molt bé!</b> ' : '<b>No exactament.</b> '}${explain}`;
      mark('predictions', id, { ok: i === correct });
      onAnswer?.(i === correct, i);
    },
  }, o));
  const el = h('div', { class: 'predict-card' }, h('h4', {}, icon('bulb'), 'Prediu abans d\'experimentar'), h('div', {}, q), h('div', { class: 'opts' }, btns), fb);
  if (done) { fb.textContent = done.ok ? 'Ja l\'havies encertada. Pots tornar-ho a comprovar a la simulació.' : 'Ja l\'havies intentat. Comprova-ho amb la simulació.'; }
  return el;
}

/** Botó gran de «mantenir premut» (ratolí, tàctil i teclat). */
export function holdButton(label, onDown, onUp) {
  const b = h('button', { type: 'button', class: 'press-btn', 'aria-pressed': 'false' }, label);
  let down = false;
  const set = (v) => { if (down === v) return; down = v; b.setAttribute('aria-pressed', String(v)); (v ? onDown : onUp)(); };
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); set(true); });
  b.addEventListener('pointerup', () => set(false));
  b.addEventListener('pointercancel', () => set(false));
  b.addEventListener('lostpointercapture', () => set(false));
  b.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); set(true); } });
  b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') set(false); });
  b.addEventListener('blur', () => set(false));
  return { el: b, set: (v) => { down = !v; set(v); } };
}

export { lay } from '../lab/lay.js';

export function svgEl(markup, viewBox, cls = '') {
  const wrap = document.createElement('div');
  wrap.innerHTML = `<svg viewBox="${viewBox}" class="${cls}" xmlns="http://www.w3.org/2000/svg">${markup}</svg>`;
  return wrap.firstChild;
}

export { toast };
export { toggle, seg };
