/**
 * Activitat de classificació: arrossegar elements a caixes (ratolí, tàctil) o
 * tocar un element i després la caixa (alternativa sense arrossegar, també amb teclat).
 */
import { h } from '../ui/dom.js';

export function classify({ items, zones, onCheck, shuffle = true }) {
  const list = shuffle ? [...items].sort(() => Math.random() - 0.5) : items;
  const pool = h('div', { class: 'dnd-zone pool', 'data-zone': '' }, h('h5', {}, 'Elements per classificar'));
  const zoneEls = zones.map((z) => h('div', { class: 'dnd-zone', 'data-zone': z.id, tabindex: 0, role: 'button', 'aria-label': `Caixa ${z.label}` }, h('h5', {}, z.label)));
  let picked = null;
  const chips = list.map((it) => {
    const c = h('div', { class: 'chip-item', tabindex: 0, role: 'button', 'data-id': it.id, 'aria-label': it.label, html: it.html || '' });
    c.append(h('span', {}, it.label));
    c.addEventListener('pointerdown', (e) => startDrag(e, c));
    c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(c); } });
    pool.append(c);
    return c;
  });
  function pick(c) { picked?.classList.remove('picked'); picked = picked === c ? null : c; picked?.classList.add('picked'); }
  function drop(c, zoneEl) { zoneEl.append(c); c.classList.remove('ok', 'ko', 'picked'); picked = null; }
  [pool, ...zoneEls].forEach((z) => {
    z.addEventListener('click', (e) => { if (picked && !e.target.closest('.chip-item')) drop(picked, z); });
    z.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && picked && e.target === z) { e.preventDefault(); drop(picked, z); } });
  });
  function startDrag(e, c) {
    e.preventDefault();
    const sx = e.clientX; const sy = e.clientY; let moved = false; let ghost = null;
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) { moved = true; ghost = c.cloneNode(true); ghost.classList.add('drag-ghost'); document.body.append(ghost); c.classList.add('dragging'); }
      if (ghost) { ghost.style.left = `${ev.clientX}px`; ghost.style.top = `${ev.clientY}px`; }
      document.querySelectorAll('.dnd-zone.over').forEach((z) => z.classList.remove('over'));
      document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.dnd-zone')?.classList.add('over');
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      document.querySelectorAll('.dnd-zone.over').forEach((z) => z.classList.remove('over'));
      c.classList.remove('dragging'); ghost?.remove();
      if (!moved) { pick(c); return; }
      const z = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.dnd-zone');
      if (z && (zoneEls.includes(z) || z === pool)) drop(c, z);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  }
  const fb = h('div', { class: 'act-summary', role: 'status', 'aria-live': 'polite' });
  const check = h('button', { class: 'btn primary', onclick: () => {
    let ok = 0; let placed = 0;
    for (const c of chips) {
      const z = c.closest('.dnd-zone')?.dataset.zone;
      const it = items.find((i) => i.id === c.dataset.id);
      c.classList.remove('ok', 'ko');
      if (!z) continue;
      placed++;
      const good = [].concat(it.zone).includes(z);
      c.classList.add(good ? 'ok' : 'ko'); if (good) ok++;
    }
    fb.textContent = placed < items.length ? `Has col·locat ${placed} de ${items.length}. Encertats: ${ok}.` : ok === items.length ? `Perfecte! ${ok} de ${items.length}.` : `Encertats: ${ok} de ${items.length}. Revisa els marcats en vermell.`;
    fb.className = `act-summary${ok === items.length ? ' good' : ''}`;
    onCheck?.(ok, items.length);
  } }, 'Comprova');
  const reset = h('button', { class: 'btn', onclick: () => { chips.forEach((c) => { c.classList.remove('ok', 'ko'); pool.append(c); }); fb.textContent = ''; } }, 'Torna a començar');
  const el = h('div', { class: 'dnd' }, pool, h('div', { class: 'dnd-zones', style: { gridTemplateColumns: `repeat(${Math.min(zones.length, 5)}, minmax(0, 1fr))` } }, zoneEls), h('div', { class: 'act-actions' }, check, reset, fb));
  return { el };
}
