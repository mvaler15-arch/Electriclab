/** Practica i avalua't: activitats autocorregibles amb variants numèriques i retroacció específica. */
import { h, icon, toast } from '../ui/dom.js';
import { intro, svgEl } from './common.js';
import { buildActivities } from '../data/activities.js';
import { BLOCKS } from '../data/blocks.js';
import { fmt, parseNum } from '../engine/format.js';
import { store, save, mark } from '../state.js';
import { PARTS } from '../art/parts.js';
import { makeComponent } from '../engine/models.js';

const UNIT_K = { mA: 0.001, kW: 1000, Wh: 0.001, kΩ: 1000 }; // conversió a la unitat base del camp
const SYMS = ['battery', 'lamp', 'motor', 'buzzer', 'resistor', 'led', 'switch', 'pushNO', 'pushNC', 'changeover', 'crossover', 'fuse', 'ammeter', 'voltmeter', 'supply'];

export function activitiesView(main) {
  const all = buildActivities();
  const prog = () => store.progress.activities || {};
  let fBlock = 'tots'; let fLvl = 'tots'; let fType = 'tots';
  const listEl = h('div', { class: 'act-list' });
  const count = h('span', { class: 'act-count' }); const bar = h('div', {});
  const sel = (label, opts, on) => { const s = h('select', { 'aria-label': label, style: { width: 'auto' } }, opts.map(([v, t]) => h('option', { value: v }, t))); s.addEventListener('change', () => on(s.value)); return s; };
  const toolbar = h('div', { class: 'act-toolbar' },
    h('div', { class: 'act-progress' }, count, h('div', { class: 'pbar', style: { flex: 1 } }, bar)),
    h('div', { class: 'act-filters' },
      sel('Bloc', [['tots', 'Tots els blocs'], ...BLOCKS.map((b) => [String(b.n), `${b.n}. ${b.short}`])], (v) => { fBlock = v; paint(); }),
      sel('Dificultat', [['tots', 'Totes les dificultats'], ['1', '● Bàsica'], ['2', '●● Mitjana'], ['3', '●●● Avançada']], (v) => { fLvl = v; paint(); }),
      sel('Tipus', [['tots', 'Tots els tipus'], ['num', 'Problemes numèrics'], ['mc', 'Opció múltiple'], ['tf', 'Vertader o fals'], ['sym', 'Símbols'], ['table', 'Taules']], (v) => { fType = v; paint(); })));
  main.append(h('div', { class: 'lesson view-enter' }, intro('Practica i avalua\'t', `${all.length} activitats autocorregibles. Els problemes numèrics generen valors nous cada vegada. Pots escriure els decimals amb coma.`), toolbar, listEl));

  function updateProgress() {
    const p = prog(); const done = all.filter((a) => p[a.id]?.ok).length;
    count.textContent = `${done} de ${all.length} correctes`; bar.style.width = `${(done / all.length) * 100}%`;
  }
  function paint() {
    const lvlNow = store.settings.level;
    const items = all.filter((a) => (fBlock === 'tots' || String(a.b) === fBlock) && (fLvl === 'tots' || String(a.lvl) === fLvl) && (fType === 'tots' || a.type === fType) && (!a.adv || lvlNow === 'avancat') && !(lvlNow === 'visual' && a.lvl > 1 && a.type === 'num'));
    listEl.replaceChildren(...items.map((a, i) => card(a, i)));
    updateProgress();
  }
  function card(a, i) {
    const p = prog()[a.id];
    const body = h('div', { class: 'act-body' });
    const el = h('div', { class: `act-card${p?.ok ? ' is-done' : ''}` },
      h('div', { class: 'act-head' }, h('button', { class: 'act-head-btn', 'aria-expanded': 'false', onclick: (e) => { const open = el.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', String(open)); if (open && !body.childNodes.length) fill(a, body, el); } },
        h('span', { class: 'act-num' }, a.id.toUpperCase()), h('span', { class: 'act-title' }, a.t),
        h('span', { class: 'act-meta' }, h('span', { class: 'chip' }, `Bloc ${a.b}`), h('span', { class: 'lvl' }, '●'.repeat(a.lvl)), p?.ok ? h('span', { class: 'chip ok-chip' }, '✓') : null), icon('next', 'class="chev"'))),
      body);
    return el;
  }
  function done(a, ok, el) {
    const prev = prog()[a.id];
    mark('activities', a.id, { done: true, ok: ok || !!prev?.ok, date: new Date().toISOString() });
    if (ok) el.classList.add('is-done');
    updateProgress();
  }
  function fill(a, body, el) {
    if (a.type === 'num') return numActivity(a, body, el);
    if (a.type === 'mc' || a.type === 'tf' || a.type === 'sym') return choiceActivity(a, body, el);
    if (a.type === 'table') return tableActivity(a, body, el);
  }
  function numActivity(a, body, el) {
    const T = a.tpl;
    let p = T.gen();
    const render = () => {
      const inputs = T.fields.map((f) => {
        const inp = h('input', { type: 'text', inputmode: 'decimal', 'aria-label': f.l, autocomplete: 'off' });
        const unit = f.alt ? h('select', { 'aria-label': `Unitat de ${f.l}`, style: { width: 'auto' } }, h('option', {}, f.u), h('option', {}, f.alt)) : h('span', { class: 'unit' }, f.u);
        const fb = h('div', { class: 'act-fb' });
        return { f, inp, unit, fb, el: h('div', { class: 'act-field' }, h('label', {}, f.l, h('span', { class: 'act-in' }, inp, unit)), fb) };
      });
      const sol = h('div', { class: 'act-sol', hidden: true }, h('b', {}, 'Resolució'), h('ol', {}, T.steps(p).map((s) => h('li', {}, s))));
      const sum = h('div', { class: 'act-summary' });
      const check = () => {
        let okAll = true;
        for (const it of inputs) {
          const raw = parseNum(it.inp.value);
          const want = it.f.ans(p);
          const k = it.unit.tagName === 'SELECT' && it.unit.value !== it.f.u ? UNIT_K[it.unit.value] ?? 1 : 1;
          const v = raw * k;
          const tol = Math.max(Math.abs(want) * 0.02, 0.006);
          it.inp.classList.remove('right', 'wrong'); it.fb.className = 'act-fb'; it.fb.textContent = '';
          if (!Number.isFinite(raw)) { okAll = false; it.fb.textContent = 'Escriu un número.'; it.fb.classList.add('warn'); continue; }
          if (Math.abs(v - want) <= tol) { it.inp.classList.add('right'); it.fb.textContent = 'Correcte'; it.fb.classList.add('good'); continue; }
          okAll = false; it.inp.classList.add('wrong'); it.fb.classList.add('bad');
          const m = (T.miss?.(p) || []).find(([val, key]) => key === it.f.k && Math.abs(v - val) <= Math.max(Math.abs(val) * 0.02, 0.006));
          if (m) it.fb.textContent = m[2];
          else if (Math.abs(v * 1000 - want) <= tol || Math.abs(v / 1000 - want) <= tol) it.fb.textContent = 'El valor és bo però les unitats no: revisa el factor 1000 (m, k).';
          else it.fb.textContent = 'No és correcte. Revisa la fórmula i les unitats.';
        }
        sum.textContent = okAll ? 'Totes les respostes són correctes!' : '';
        sum.className = `act-summary${okAll ? ' good' : ''}`;
        done(a, okAll, el);
      };
      body.replaceChildren(h('p', { class: 'act-text' }, T.text(p)), h('div', { class: 'act-fields' }, inputs.map((x) => x.el)),
        h('div', { class: 'act-actions' }, h('button', { class: 'btn primary', onclick: check }, 'Comprova'), h('button', { class: 'btn', onclick: () => { sol.hidden = !sol.hidden; } }, 'Resolució'), h('button', { class: 'btn ghost', onclick: () => { p = T.gen(); render(); } }, icon('reset'), 'Nova variant')), sum, sol);
      inputs.forEach((x) => x.inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); }));
    };
    render();
  }
  function choiceActivity(a, body, el) {
    let opts; let correct; let ex = a.ex; let fig = null;
    if (a.type === 'tf') { opts = ['Vertader', 'Fals']; correct = a.v ? 0 : 1; }
    else if (a.type === 'mc') { opts = a.opts; correct = a.c; }
    else {
      const others = SYMS.filter((x) => x !== a.sym).sort(() => Math.random() - 0.5).slice(0, 3);
      opts = [a.sym, ...others].sort(() => Math.random() - 0.5).map((t) => PARTS[t].name);
      correct = opts.indexOf(PARTS[a.sym].name);
      ex = `És el símbol del component «${PARTS[a.sym].name}».`;
      fig = svgEl(`<g class="symg" style="color:var(--sym)">${PARTS[a.sym].symbol(makeComponent(a.sym, 'x'), {}, {})}</g>`, a.sym === 'changeover' || a.sym === 'crossover' ? '-52 -46 104 92' : '-50 -36 100 62', 'act-symfig');
    }
    const fb = h('div', { class: 'act-summary' });
    const btns = opts.map((o, i) => h('button', { class: 'btn', onclick: () => {
      btns.forEach((b, j) => { b.classList.toggle('right', j === correct && i === correct); b.classList.toggle('wrong', j === i && i !== correct); });
      fb.innerHTML = i === correct ? `<b>Correcte!</b> ${ex}` : '<b>No és correcte.</b> Torna-ho a provar.';
      fb.className = `act-summary${i === correct ? ' good' : ''}`;
      done(a, i === correct, el);
    } }, o));
    body.replaceChildren(fig, h('div', { class: 'quiz-opts', style: { margin: '8px 0' } }, btns), fb);
  }
  function tableActivity(a, body, el) {
    const keys = ['V', 'R', 'I', 'P']; const units = { V: 'V', R: 'Ω', I: 'A', P: 'W' };
    const cells = [];
    const rows = a.tb.rows.map((r) => {
      const sol = a.tb.solve(r);
      return h('tr', {}, keys.map((k) => {
        if (r[k] != null) return h('td', { class: 'num' }, `${fmt(r[k], 3)} ${units[k]}`);
        const inp = h('input', { type: 'text', inputmode: 'decimal', 'aria-label': `${k}` }); cells.push({ inp, want: sol[k] });
        return h('td', {}, inp, ' ', units[k]);
      }));
    });
    const fb = h('div', { class: 'act-summary' });
    body.replaceChildren(h('table', { class: 'table' }, h('tr', {}, keys.map((k) => h('th', {}, k))), rows),
      h('div', { class: 'act-actions' }, h('button', { class: 'btn primary', onclick: () => {
        let ok = 0;
        for (const c of cells) { const v = parseNum(c.inp.value); const good = Number.isFinite(v) && Math.abs(v - c.want) <= Math.max(0.02 * Math.abs(c.want), 0.01); c.inp.classList.toggle('right', good); c.inp.classList.toggle('wrong', !good); if (good) ok++; }
        fb.textContent = ok === cells.length ? 'Taula completa i correcta!' : `${ok} de ${cells.length} cel·les correctes.`; fb.className = `act-summary${ok === cells.length ? ' good' : ''}`;
        done(a, ok === cells.length, el);
      } }, 'Comprova'), h('button', { class: 'btn ghost', onclick: () => { cells.forEach((c) => { c.inp.value = fmt(c.want, 3); }); } }, 'Mostra la solució')), fb,
      h('p', { class: 'act-note' }, 'Fes servir V = R · I, I = V / R, R = V / I i P = V · I.'));
  }
  paint();
}
