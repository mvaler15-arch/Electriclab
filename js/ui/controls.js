/** Controls reutilitzables per als panells dels laboratoris. */
import { h } from './dom.js';
import { fmt } from '../engine/format.js';

let uid = 0;

export function slider({ label, min, max, step = 1, value, unit = '', color, decimals, format, oninput, swatch, help }) {
  const id = `sl-${++uid}`;
  const dec = decimals ?? (step < 1 ? (String(step).split('.')[1]?.length || 2) : 0);
  // Si no hi ha format personalitzat, el valor es pot escriure amb el teclat (més precís que la barra)
  const typed = !format;
  const out = typed
    ? h('input', { type: 'text', class: 'num-input', inputmode: 'decimal', autocomplete: 'off', 'aria-label': `${label} (${unit || 'valor'})` })
    : h('output', { for: id });
  const input = h('input', {
    type: 'range', id, min, max, step, value,
    'aria-describedby': help ? `${id}-help` : null,
  });
  if (color) input.style.setProperty('--fill', color);
  const show = (v, fromTyping = false) => {
    const txt = format ? format(v) : `${fmt(v, dec)}${unit ? ' ' + unit : ''}`;
    if (typed) { if (!fromTyping && document.activeElement !== out) out.value = String(Number(v.toFixed(Math.max(dec, 2)))).replace('.', ','); }
    else out.textContent = txt;
    const p = ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * 100;
    input.style.setProperty('--p', `${p}%`);
    input.setAttribute('aria-valuetext', txt);
  };
  show(+value);
  input.addEventListener('input', () => { const v = +input.value; show(v); oninput?.(v); });
  if (typed) {
    const commit = (final) => {
      const raw = parseFloat(String(out.value).replace(',', '.'));
      if (!Number.isFinite(raw)) { if (final) show(+input.value); return; }
      const v = Math.min(max, Math.max(min, raw));
      input.value = v; // la barra s'arrodoneix al seu pas, però el valor escrit es respecta
      show(v, !final);
      if (final) out.value = String(v).replace('.', ',');
      oninput?.(v);
    };
    out.addEventListener('input', () => commit(false));
    out.addEventListener('change', () => commit(true));
    out.addEventListener('keydown', (e) => { if (e.key === 'Enter') { commit(true); out.blur(); } });
  }
  const el = h('div', { class: 'field' },
    h('div', { class: 'field-head' },
      h('label', { for: id }, swatch ? h('span', { class: 'sw', style: { background: swatch } }) : null, label),
      typed ? h('span', { class: 'num-wrap' }, out, unit ? h('span', { class: 'num-unit' }, unit) : null) : out),
    input,
    help ? h('div', { id: `${id}-help`, class: 'sr-only' }, help) : null,
  );
  return {
    el, input,
    set(v, silent = true) {
      const c = Math.min(max, Math.max(min, v));
      input.value = c; show(c);
      if (!silent) oninput?.(c);
    },
    setRange(a, b) { input.min = a; input.max = b; min = a; max = b; show(+input.value); },
    get: () => +input.value,
  };
}

export function toggle({ label, checked = false, onchange }) {
  const input = h('input', { type: 'checkbox', role: 'switch' });
  input.checked = checked;
  input.addEventListener('change', () => onchange?.(input.checked));
  const el = h('label', { class: 'toggle' }, input, label);
  return { el, input, set(v) { input.checked = v; }, get: () => input.checked };
}

export function seg({ options, value, onchange, label }) {
  const btns = options.map((o) => h('button', {
    type: 'button', 'aria-pressed': String(o.value === value), title: o.title || null,
    onclick: () => { set(o.value); onchange?.(o.value); },
  }, o.label));
  const el = h('div', { class: 'seg', role: 'group', 'aria-label': label || null }, btns);
  function set(v) {
    value = v;
    btns.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i].value === v)));
  }
  return { el, set, get: () => value };
}

/** Badge d'estat amb text i classe semàntica (no depèn només del color). */
export function statusBadge() {
  const el = h('div', { class: 'status-badge', role: 'status', 'aria-live': 'polite' });
  let last = '';
  return {
    el,
    set(text, kind) {
      const key = text + kind;
      if (key === last) return;
      last = key;
      el.className = `status-badge ${kind}`;
      el.textContent = text;
    },
  };
}

/** Barres de comparació de moments / treballs. */
export function compareBars(rows) {
  const items = rows.map((r) => {
    const fill = h('div', { class: 'fill', style: { background: r.color, width: '0%' } });
    const val = h('span', { class: 'val' }, '');
    const row = h('div', { class: 'mbar' }, h('span', {}, r.label), h('div', { class: 'track' }, fill), val);
    return { row, fill, val };
  });
  const el = h('div', { class: 'moment-bars', 'aria-hidden': 'true' }, items.map((i) => i.row));
  return {
    el,
    update(values, texts) {
      const max = Math.max(...values.map(Math.abs), 1e-9);
      items.forEach((it, i) => {
        it.fill.style.width = `${(Math.abs(values[i]) / max) * 100}%`;
        it.val.textContent = texts[i];
      });
    },
  };
}
