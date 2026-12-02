/** Bloc 7 · Consum elèctric i medi ambient */
import { h, icon, toast } from '../ui/dom.js';
import { blockPage, intro, panel, idea, keyList, modelNote, readout, predict, seg, formula } from './common.js';
import { fmt, fmtU, parseNum } from '../engine/format.js';
import { store, save, mark } from '../state.js';

const PRICE_KEY = 'priceKWh';
const price = () => store.settings[PRICE_KEY] ?? 0.2;

/* Aparells (valors orientatius; editables). avg = fracció de la potència nominal que es consumeix de mitjana quan funciona */
const APPS = [
  { id: 'llums', n: 'Bombetes LED (6)', room: 'menjador', P: 54, avg: 1, h: 5, d: 7, sb: 0, ic: 'bulb' },
  { id: 'tv', n: 'Televisor', room: 'menjador', P: 120, avg: 0.8, h: 3, d: 7, sb: 1, ic: 'tv' },
  { id: 'consola', n: 'Consola', room: 'menjador', P: 200, avg: 0.7, h: 1.5, d: 5, sb: 2, ic: 'game' },
  { id: 'ordinador', n: 'Ordinador portàtil', room: 'dormitori', P: 45, avg: 0.6, h: 3, d: 7, sb: 0.5, ic: 'laptop' },
  { id: 'carregador', n: 'Carregador del mòbil', room: 'dormitori', P: 20, avg: 0.5, h: 2, d: 7, sb: 0.1, ic: 'phone' },
  { id: 'assecador', n: 'Assecador de cabells', room: 'bany', P: 1200, avg: 1, h: 0.15, d: 7, sb: 0, ic: 'dryer' },
  { id: 'calefactor', n: 'Calefactor', room: 'dormitori', P: 2000, avg: 0.6, h: 2, d: 3, sb: 0, ic: 'heater' },
  { id: 'aire', n: 'Aire condicionat', room: 'menjador', P: 3500, avg: 0.5, h: 3, d: 2, sb: 1, ic: 'ac' },
  { id: 'nevera', n: 'Nevera', room: 'cuina', P: 150, avg: 0.35, h: 24, d: 7, sb: 0, ic: 'fridge' },
  { id: 'rentadora', n: 'Rentadora', room: 'cuina', P: 2000, avg: 0.45, h: 1.5, d: 3, sb: 0.5, ic: 'washer' },
  { id: 'forn', n: 'Forn', room: 'cuina', P: 2500, avg: 0.6, h: 1, d: 2, sb: 1, ic: 'oven' },
  { id: 'microones', n: 'Microones', room: 'cuina', P: 800, avg: 1, h: 0.2, d: 7, sb: 2, ic: 'micro' },
];
const ICONS = {
  bulb: '<circle cx="20" cy="16" r="9" fill="#ffe066" stroke="#333"/><rect x="16" y="25" width="8" height="7" fill="#868e96"/>',
  tv: '<rect x="4" y="6" width="32" height="22" rx="2" fill="#343a40"/><rect x="7" y="9" width="26" height="16" fill="#74c0fc"/><path d="M14 32h12" stroke="#333" stroke-width="3"/>',
  game: '<rect x="6" y="12" width="28" height="16" rx="8" fill="#495057"/><circle cx="14" cy="20" r="3" fill="#fff"/><circle cx="27" cy="18" r="2" fill="#e03131"/><circle cx="30" cy="22" r="2" fill="#40c057"/>',
  laptop: '<rect x="8" y="8" width="24" height="16" rx="1" fill="#343a40"/><rect x="10" y="10" width="20" height="12" fill="#a5d8ff"/><path d="M4 28h32l-3-4H7z" fill="#868e96"/>',
  phone: '<rect x="13" y="4" width="14" height="28" rx="3" fill="#343a40"/><rect x="15" y="7" width="10" height="20" fill="#a5d8ff"/>',
  dryer: '<path d="M6 12h18a8 8 0 0 1 0 16H6z" fill="#e64980"/><rect x="18" y="26" width="7" height="10" fill="#c2255c"/><path d="M2 16h3M2 20h3M2 24h3" stroke="#74c0fc" stroke-width="2"/>',
  heater: '<rect x="4" y="10" width="32" height="20" rx="3" fill="#e9ecef" stroke="#868e96"/>' + [0, 1, 2, 3].map((i) => `<path d="M${9 + i * 7} 13v14" stroke="#ff922b" stroke-width="2.5"/>`).join(''),
  ac: '<rect x="3" y="10" width="34" height="14" rx="3" fill="#f1f3f5" stroke="#868e96"/><path d="M8 20h24" stroke="#adb5bd" stroke-width="2"/><path d="M10 28q2 4 0 8M20 28q2 4 0 8M30 28q2 4 0 8" stroke="#74c0fc" fill="none"/>',
  fridge: '<rect x="10" y="2" width="20" height="34" rx="2" fill="#f1f3f5" stroke="#868e96"/><path d="M10 14h20M26 6v5M26 18v8" stroke="#868e96" stroke-width="1.5"/>',
  washer: '<rect x="6" y="4" width="28" height="32" rx="2" fill="#f1f3f5" stroke="#868e96"/><circle cx="20" cy="22" r="9" fill="#a5d8ff" stroke="#868e96" stroke-width="2"/>',
  oven: '<rect x="4" y="6" width="32" height="28" rx="2" fill="#495057"/><rect x="8" y="14" width="24" height="16" fill="#ffa94d" opacity=".7"/><circle cx="12" cy="10" r="1.5" fill="#fff"/><circle cx="18" cy="10" r="1.5" fill="#fff"/>',
  micro: '<rect x="4" y="8" width="32" height="22" rx="2" fill="#dee2e6" stroke="#868e96"/><rect x="7" y="11" width="20" height="16" fill="#495057"/><circle cx="31" cy="15" r="2" fill="#868e96"/>',
};

function energy(a) {
  const daily = (a.P * a.avg * a.h * a.d) / 7 / 1000 + (a.standby ? (a.sb * (24 - a.h)) / 1000 : 0); // kWh/dia de mitjana
  return { daily, month: daily * 30, year: daily * 365 };
}

function houseSection(el) {
  const apps = APPS.map((a) => ({ ...a, on: true, standby: true }));
  let room = 'tots'; let sel = apps[0];
  const priceIn = h('input', { type: 'text', inputmode: 'decimal', value: String(price()).replace('.', ','), style: { width: '90px' } });
  priceIn.addEventListener('change', () => { const v = parseNum(priceIn.value); if (v > 0 && v < 5) { store.settings[PRICE_KEY] = v; save(); paint(); } else toast('Preu no vàlid'); });
  const roomSeg = seg({ options: [['tots', 'Tot l\'habitatge'], ['menjador', 'Menjador'], ['cuina', 'Cuina'], ['dormitori', 'Dormitori'], ['bany', 'Bany']].map(([value, label]) => ({ value, label })), value: room, onchange: (v) => { room = v; paint(); } });
  const grid = h('div', { class: 'app-grid' }); const editor = h('div', { class: 'panel-card' }); const totals = h('div', { class: 'readouts' }); const chart = h('div', { class: 'bars' });
  function paint() {
    const list = apps.filter((a) => room === 'tots' || a.room === room);
    grid.replaceChildren(...list.map((a) => {
      const E = energy(a);
      return h('button', { class: `app-card${a === sel ? ' sel' : ''}${a.on ? '' : ' off'}`, onclick: () => { sel = a; paint(); } },
        h('span', { html: `<svg viewBox="0 0 40 40">${ICONS[a.ic]}</svg>` }), h('b', {}, a.n), h('small', {}, `${fmt(a.P, 0)} W · ${a.on ? `${fmt(E.year, 0)} kWh/any` : 'no s\'utilitza'}`));
    }));
    const num = (label, key, unit, min, max) => {
      const inp = h('input', { type: 'text', inputmode: 'decimal', value: String(sel[key]).replace('.', ','), class: 'num-input' });
      inp.addEventListener('change', () => { const v = parseNum(inp.value); if (v >= min && v <= max) { sel[key] = v; paint(); } else { toast(`Entre ${min} i ${max}`); inp.value = String(sel[key]).replace('.', ','); } });
      return h('div', { class: 'field' }, h('div', { class: 'field-head' }, h('label', {}, label), h('span', { class: 'num-wrap' }, inp, h('span', { class: 'num-unit' }, unit))));
    };
    const E = energy(sel);
    editor.replaceChildren(h('h3', {}, 'Aparell seleccionat'), h('b', { style: { fontSize: '1.05rem' } }, sel.n),
      h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: sel.on || null, onchange: (e) => { sel.on = e.target.checked; paint(); } }), 'S\'utilitza'),
      num('Potència nominal', 'P', 'W', 1, 10000), num('Potència mitjana (fracció de la nominal)', 'avg', '×', 0.05, 1), num('Hores d\'ús al dia', 'h', 'h', 0, 24), num('Dies a la setmana', 'd', 'dies', 0, 7), num('Consum en espera', 'sb', 'W', 0, 50),
      h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: sel.standby || null, onchange: (e) => { sel.standby = e.target.checked; paint(); } }), 'Es deixa en espera (stand-by)'),
      h('div', { class: 'formula', html: `E = P · t = ${fmt(sel.P * sel.avg / 1000, 3)} kW · ${fmt(sel.h * sel.d / 7, 2)} h/dia${sel.standby && sel.sb ? ' + espera' : ''} = <b class="t-p">${fmt(E.daily, 3)} kWh/dia</b>` }),
      h('dl', { class: 'kv' }, h('dt', {}, 'Energia mensual'), h('dd', {}, `${fmt(E.month, 1)} kWh`), h('dt', {}, 'Energia anual'), h('dd', {}, `${fmt(E.year, 0)} kWh`), h('dt', {}, 'Cost anual (energia)'), h('dd', {}, `${fmt(E.year * price(), 2)} €`)));
    const all = apps.filter((a) => a.on).map((a) => ({ a, E: energy(a) }));
    const tD = all.reduce((s, x) => s + x.E.daily, 0);
    const mk = (l, v, c) => { const r = readout(l, c); r.set(v); return r.el; };
    totals.replaceChildren(mk('Energia diària', `${fmt(tD, 2)} kWh`, 'e'), mk('Energia mensual', `${fmt(tD * 30, 0)} kWh`, 'e'), mk('Energia anual', `${fmt(tD * 365, 0)} kWh`, 'e'), mk('Cost anual estimat', `${fmt(tD * 365 * price(), 0)} €`, 'p'));
    const max = Math.max(...all.map((x) => x.E.year), 1);
    chart.replaceChildren(...all.sort((x, y) => y.E.year - x.E.year).map((x) => h('div', { class: 'bar-row' }, h('span', {}, x.a.n), h('i', { style: { width: `${(x.E.year / max) * 100}%` } }), h('em', {}, `${fmt(x.E.year, 0)} kWh`))));
  }
  paint();
  el.append(intro('L\'habitatge virtual', 'Selecciona els aparells de cada habitació, canvia com els fas servir i observa quanta energia consumeixen i quant costa.', roomSeg.el),
    h('div', { class: 'sim-row' }, h('div', {}, grid, h('div', { style: { marginTop: '12px' } }, totals)), h('div', { class: 'side' }, editor,
      panel('Preu de l\'energia', h('label', {}, 'Preu d\'exemple: ', priceIn, ' €/kWh'), h('p', { class: 'model-note' }, 'Valor hipotètic editable, no és una tarifa real actual. És només el cost del terme d\'energia: una factura real també inclou la potència contractada, impostos i lloguer del comptador.')))),
    h('div', { class: 'sim-row' }, panel('Consum anual per aparell', chart), h('div', { class: 'side' },
      panel('Fórmules', formula('E = P · t'), formula('E (kWh) = P (kW) · t (h)'), formula('Cost = E (kWh) · preu (€/kWh)')),
      idea('La <b>potència nominal</b> és la màxima que indica l\'etiqueta. El consum real depèn de la potència mitjana i del temps: una nevera de 150 W no funciona a ple rendiment les 24 hores.'),
      predict({ id: 'consum-1000', q: 'Un aparell de 1000 W funciona 2 hores. Quanta energia consumeix?', options: ['2000 kWh', '2 kWh', '500 kWh'], correct: 1, explain: 'E = 1 kW · 2 h = 2 kWh. A 0,20 €/kWh costaria 0,40 €.' }))));
}

function auditSection(el) {
  const rows = (store.progress.audit || [
    { n: 'Bombeta LED', P: 9, hw: 3, hf: 4 }, { n: 'Ordinador', P: 45, hw: 2, hf: 3 }, { n: 'Carregador del mòbil', P: 20, hw: 2, hf: 2 }, { n: 'Consola', P: 200, hw: 1, hf: 3 },
  ]).map((r) => ({ ...r }));
  const tbody = h('tbody'); const chart = h('div', { class: 'bars' }); const tips = h('ul', { class: 'key-list' }); const tot = h('div', { class: 'readouts' });
  function calc(r) { const week = r.P * (r.hw * 5 + r.hf * 2) / 1000; return { year: week * 52, cost: week * 52 * price() }; }
  function paint() {
    store.progress.audit = rows; save();
    tbody.replaceChildren(...rows.map((r, i) => {
      const c = calc(r);
      const cell = (k, w = '70px', text = false) => { const inp = h('input', { type: 'text', value: text ? r[k] : String(r[k]).replace('.', ','), style: { width: w }, inputmode: text ? 'text' : 'decimal' }); inp.addEventListener('change', () => { if (text) r[k] = inp.value; else { const v = parseNum(inp.value); if (Number.isFinite(v) && v >= 0) r[k] = v; } paint(); }); return h('td', {}, inp); };
      return h('tr', {}, cell('n', '150px', true), cell('P'), cell('hw'), cell('hf'), h('td', { class: 'num' }, fmt(c.year, 1)), h('td', { class: 'num' }, `${fmt(c.cost, 2)} €`), h('td', {}, h('button', { class: 'icon-btn', 'aria-label': 'Esborra la fila', onclick: () => { rows.splice(i, 1); paint(); } }, icon('trash'))));
    }));
    const cs = rows.map((r) => ({ r, c: calc(r) }));
    const totY = cs.reduce((s, x) => s + x.c.year, 0);
    const mk = (l, v, k) => { const o = readout(l, k); o.set(v); return o.el; };
    tot.replaceChildren(mk('Consum anual', `${fmt(totY, 1)} kWh`, 'e'), mk('Cost anual', `${fmt(totY * price(), 2)} €`, 'p'));
    const max = Math.max(...cs.map((x) => x.c.year), 1);
    chart.replaceChildren(...cs.map((x) => h('div', { class: 'bar-row' }, h('span', {}, x.r.n), h('i', { style: { width: `${(x.c.year / max) * 100}%` } }), h('em', {}, `${fmt(x.c.year, 1)} kWh`))));
    const top = [...cs].sort((a, b) => b.c.year - a.c.year)[0];
    tips.replaceChildren(...[
      top ? `El que més consumeix és <b>${top.r.n}</b>: redueix-ne l\'ús 1 hora al dia i estalviaràs ${fmt((top.r.P * 7 * 52) / 1000, 1)} kWh a l\'any.` : null,
      'Apaga els aparells del tot: el consum en espera pot arribar a ser un 5–10 % del total d\'una casa.',
      'Fes servir bombetes LED i aprofita la llum natural.',
      'Desconnecta el carregador quan el mòbil estigui carregat.',
    ].filter(Boolean).map((t) => h('li', { html: t })));
  }
  paint();
  const printB = h('button', { class: 'btn', onclick: () => {
    const w = window.open('', '_blank'); if (!w) { toast('Permet les finestres emergents'); return; }
    const cs = rows.map((r) => ({ r, c: calc(r) }));
    w.document.write(`<!DOCTYPE html><html lang="ca"><head><meta charset="utf-8"><title>Auditoria energètica</title><style>body{font-family:system-ui;margin:2cm;color:#111}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:6px;text-align:center}h1{font-size:18pt}.bar{height:12px;background:#e9a800}</style></head><body>
      <h1>Auditoria energètica de la meva habitació</h1><p>Nom: ${store.notebook.student || '................................'} · Grup: ${store.notebook.group || '........'} · Data: ${new Date().toLocaleDateString('ca-ES')}</p>
      <table><tr><th>Dispositiu</th><th>Potència (W)</th><th>h/dia entre setmana</th><th>h/dia cap de setmana</th><th>kWh/any</th><th>€/any</th></tr>
      ${cs.map((x) => `<tr><td>${x.r.n}</td><td>${x.r.P}</td><td>${x.r.hw}</td><td>${x.r.hf}</td><td>${fmt(x.c.year, 1)}</td><td>${fmt(x.c.cost, 2)}</td></tr>`).join('')}</table>
      <p><b>Total: ${fmt(cs.reduce((s, x) => s + x.c.year, 0), 1)} kWh/any · ${fmt(cs.reduce((s, x) => s + x.c.cost, 0), 2)} €/any</b> (preu hipotètic ${fmt(price(), 2)} €/kWh, només terme d'energia).</p>
      <h2>Propostes de reducció</h2><ul>${[...tips.querySelectorAll('li')].map((li) => `<li>${li.innerHTML}</li>`).join('')}</ul><p style="color:#666;font-size:9pt">ElectroLab</p><script>onload=()=>print()<\/script></body></html>`);
    w.document.close();
  } }, icon('printer'), 'Informe imprimible');
  el.append(intro('Auditoria energètica de la meva habitació', 'Escriu els aparells que fas servir a la teva habitació i quantes hores els utilitzes. Es calcula el consum anual i el cost.'),
    h('div', { class: 'sim-row' }, panel('Els meus aparells', h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'table' }, h('thead', {}, h('tr', {}, h('th', {}, 'Dispositiu'), h('th', {}, 'Potència (W)'), h('th', {}, 'h/dia (dl–dv)'), h('th', {}, 'h/dia (ds–dg)'), h('th', {}, 'kWh/any'), h('th', {}, 'Cost/any'), h('th', {}, ''))), tbody)),
      h('div', { class: 'act-actions' }, h('button', { class: 'btn', onclick: () => { rows.push({ n: 'Aparell nou', P: 50, hw: 1, hf: 1 }); paint(); } }, icon('plus'), 'Afegeix un aparell'), printB)),
    h('div', { class: 'side' }, tot, panel('Propostes per consumir menys', tips))),
    panel('Consum anual', chart, modelNote('Anual = potència × (hores entre setmana × 5 + hores de cap de setmana × 2) × 52 setmanes. Les dades es desen només en aquest navegador.')));
}

function labelSection(el) {
  const PARTS = {
    classe: ['Classe d\'eficiència', 'De la A (més eficient, verd) a la G (menys eficient, vermell). Des del 2021 l\'escala torna a començar a la A.'],
    consum: ['Consum d\'energia', 'kWh per cada 100 cicles de rentat (en una rentadora). Per a altres aparells pot ser kWh/any o kWh/1000 h. És energia, no potència!'],
    capacitat: ['Capacitat', 'Quilograms de roba que hi caben.'],
    durada: ['Durada del programa', 'Temps que tarda el programa eco de referència.'],
    aigua: ['Consum d\'aigua', 'Litres per cicle.'],
    soroll: ['Soroll', 'Decibels (dB) i classe d\'emissió de soroll.'],
    qr: ['Codi QR', 'Enllaça a la base de dades europea amb tota la informació del producte.'],
  };
  const info = h('div', { class: 'panel-card' }, h('h3', {}, 'Toca una part de l\'etiqueta'));
  const stage = h('div', { class: 'label-wrap' });
  const cls = ['#00a651', '#50b848', '#bfd730', '#fff200', '#fdb913', '#f37021', '#ed1c24'];
  stage.innerHTML = `<svg viewBox="0 0 300 470"><rect x="2" y="2" width="296" height="466" rx="10" fill="#fff" stroke="#333" stroke-width="2"/>
    <rect x="12" y="12" width="276" height="40" fill="#0b4ea2"/><text x="24" y="40" fill="#fff" font-weight="800" font-size="20">ENERGY</text><text x="230" y="40" fill="#ffd43b" font-size="20">★★★</text>
    <g data-p="qr" style="cursor:pointer"><rect x="214" y="62" width="64" height="64" fill="#fff" stroke="#333"/>${Array.from({ length: 36 }, (_, i) => (i * 7) % 3 ? `<rect x="${218 + (i % 6) * 9.5}" y="${66 + Math.floor(i / 6) * 9.5}" width="8" height="8" fill="#000"/>` : '').join('')}</g>
    <text x="20" y="80" font-size="11">MARCA · Model RX-700</text>
    <g data-p="classe" style="cursor:pointer">${cls.map((c, i) => `<path d="M20 ${140 + i * 26} h${60 + i * 16} l12 11 l-12 11 h-${60 + i * 16} z" fill="${c}"/><text x="28" y="${157 + i * 26}" font-weight="800" fill="#fff" font-size="16">${'ABCDEFG'[i]}</text>`).join('')}
      <path d="M200 ${140 + 26} h70 v22 h-70 l-12 -11 z" fill="#111"/><text x="232" y="${157 + 26}" fill="#fff" font-size="18" font-weight="800">B</text></g>
    <g data-p="consum" style="cursor:pointer"><rect x="20" y="330" width="260" height="40" fill="#f1f3f5" stroke="#adb5bd"/><text x="150" y="358" text-anchor="middle" font-size="22" font-weight="800">69 kWh/100</text></g>
    <g data-p="capacitat" style="cursor:pointer"><rect x="20" y="380" width="80" height="44" fill="#f8f9fa" stroke="#adb5bd"/><text x="60" y="408" text-anchor="middle" font-weight="800">7,0 kg</text></g>
    <g data-p="durada" style="cursor:pointer"><rect x="110" y="380" width="80" height="44" fill="#f8f9fa" stroke="#adb5bd"/><text x="150" y="408" text-anchor="middle" font-weight="800">3:20</text></g>
    <g data-p="aigua" style="cursor:pointer"><rect x="200" y="380" width="80" height="44" fill="#f8f9fa" stroke="#adb5bd"/><text x="240" y="408" text-anchor="middle" font-weight="800">45 L</text></g>
    <g data-p="soroll" style="cursor:pointer"><rect x="20" y="430" width="260" height="28" fill="#f8f9fa" stroke="#adb5bd"/><text x="150" y="449" text-anchor="middle" font-weight="700">74 dB · A B C D</text></g></svg>`;
  stage.addEventListener('click', (e) => {
    const g = e.target.closest('[data-p]'); if (!g) return;
    stage.querySelectorAll('[data-p]').forEach((x) => x.classList.toggle('lbl-sel', x === g));
    const [t, d] = PARTS[g.dataset.p]; info.replaceChildren(h('h3', {}, 'Part de l\'etiqueta'), h('b', {}, t), h('p', {}, d));
  });
  el.append(intro('L\'etiqueta energètica', 'Les etiquetes ajuden a comparar aparells. Toca cada part per saber què significa.'),
    h('div', { class: 'sim-row' }, stage, h('div', { class: 'side' }, info,
      panel('W, kWh i kWh/100 cicles', keyList(['<b>W</b> (watt): potència, és a dir, energia per segon.', '<b>kWh</b>: energia consumida. 1 kWh = 1 kW funcionant 1 hora.', '<b>kWh/100 cicles</b>: energia per cada cent rentades. kWh/any: energia en un any d\'ús normal.'])),
      predict({ id: 'etiqueta', q: 'Quina etiqueta indica un aparell més eficient?', options: ['G', 'D', 'A'], correct: 2, explain: 'La classe A és la més eficient.' }),
      modelNote('Etiqueta d\'exemple d\'una rentadora (format vigent des del març del 2021), simplificada.'))));
}

function compareSection(el) {
  let hours = 4; let standbyH = 20;
  const host = h('div');
  const hS = seg({ options: [1, 4, 8].map((v) => ({ value: v, label: `${v} h/dia` })), value: hours, onchange: (v) => { hours = v; paint(); } });
  function paint() {
    const yr = (W, hh) => (W * hh * 365) / 1000;
    const block = (title, items, note) => panel(title, h('div', { class: 'bars' }, items.map(([n, v, col]) => h('div', { class: 'bar-row' }, h('span', {}, n), h('i', { style: { width: `${(v / Math.max(...items.map((x) => x[1]))) * 100}%`, background: col } }), h('em', {}, `${fmt(v, 0)} kWh · ${fmt(v * price(), 0)} €`)))), note ? h('p', { class: 'model-note' }, note) : null);
    host.replaceChildren(h('div', { class: 'sim-row even' },
      block('Mateixa llum (≈ 800 lm): incandescent o LED', [['Incandescent 60 W', yr(60, hours), 'var(--c-res)'], ['Halògena 42 W', yr(42, hours), '#f08c00'], ['LED 9 W', yr(9, hours), 'var(--c-ok)']], 'Consum anual d\'una sola bombeta.'),
      block('Hàbits: deixar el llum encès', [['Encès quan no hi ets (+3 h)', yr(9, hours + 3), 'var(--c-res)'], ['Només quan cal', yr(9, hours), 'var(--c-ok)']])),
    h('div', { class: 'sim-row even' },
      block('Aparells de diferent eficiència (nevera)', [['Classe F (≈ 300 kWh/any)', 300, 'var(--c-res)'], ['Classe C (≈ 180 kWh/any)', 180, '#f08c00'], ['Classe A (≈ 100 kWh/any)', 100, 'var(--c-ok)']], 'Valors orientatius.'),
      block('Consum actiu i consum en espera (televisor)', [['Actiu 120 W', yr(120, hours), 'var(--c-current)'], ['En espera 1 W (resta del dia)', yr(1, 24 - hours), 'var(--text-3)'], ['Televisor antic en espera 10 W', yr(10, 24 - hours), 'var(--danger)']])));
  }
  paint();
  el.append(intro('Compara tecnologies i hàbits', 'Com canvia el consum segons la tecnologia, l\'eficiència i la manera d\'utilitzar els aparells?', hS.el), host,
    idea('Recorda: la lluminositat (lúmens) no és la potència (watts). Una bombeta LED fa la mateixa llum gastant molta menys energia.'));
}

function sustainSection(el) {
  // Valors hipotètics clarament identificats (simulació didàctica)
  const SRC = [
    { n: 'Solar fotovoltaica', ren: true, f: 0.04, c: '#fab005' }, { n: 'Eòlica', ren: true, f: 0.01, c: '#74c0fc' }, { n: 'Hidràulica', ren: true, f: 0.02, c: '#1c7ed6' },
    { n: 'Nuclear', ren: false, f: 0.01, c: '#be4bdb' }, { n: 'Cicle combinat (gas)', ren: false, f: 0.4, c: '#868e96' }, { n: 'Carbó', ren: false, f: 0.9, c: '#343a40' },
  ];
  const mix = [20, 20, 10, 20, 25, 5];
  const host = h('div'); const out = h('div', { class: 'readouts' });
  let kwh = 3000;
  const sliders = SRC.map((s, i) => { const inp = h('input', { type: 'range', min: 0, max: 60, value: mix[i], 'aria-label': s.n }); inp.addEventListener('input', () => { mix[i] = +inp.value; paint(); }); return h('div', { class: 'mix-row' }, h('i', { style: { background: s.c } }), h('span', {}, s.n), inp, h('b', { class: 'num' })); });
  const bar = h('div', { class: 'mix-bar' });
  function paint() {
    const tot = mix.reduce((a, b) => a + b, 0) || 1;
    sliders.forEach((r, i) => { r.querySelector('b').textContent = `${Math.round((mix[i] / tot) * 100)} %`; });
    bar.replaceChildren(...SRC.map((s, i) => h('i', { style: { width: `${(mix[i] / tot) * 100}%`, background: s.c }, title: s.n })));
    const f = SRC.reduce((a, s, i) => a + s.f * mix[i] / tot, 0);
    const ren = SRC.reduce((a, s, i) => a + (s.ren ? mix[i] : 0), 0) / tot;
    const mk = (l, v, k) => { const o = readout(l, k); o.set(v); return o.el; };
    out.replaceChildren(mk('Renovables', `${Math.round(ren * 100)} %`, 'i'), mk('Factor d\'emissió (hipotètic)', `${fmt(f, 2)} kg CO₂/kWh`, 'r'), mk(`Emissions de ${kwh} kWh/any`, `${fmt(f * kwh, 0)} kg CO₂`, 'p'));
  }
  paint();
  const steps = [
    ['Extracció de matèries primeres', 'Mineria de metalls (coure, liti, cobalt, or...): impacte ambiental i, de vegades, social.'],
    ['Fabricació', 'Consum d\'energia i d\'aigua; transport per tot el món.'],
    ['Ús', 'Consum d\'electricitat durant anys.'],
    ['Residu electrònic', 'Si no es recicla, contamina. Conté materials valuosos que es poden recuperar.'],
  ];
  el.append(intro('Electricitat i sostenibilitat', 'D\'on ve l\'electricitat, quin impacte té i què hi podem fer?'),
    h('div', { class: 'sim-row' }, panel('Simula un mix de generació', bar, sliders, h('p', { class: 'model-note' }, 'Factors d\'emissió HIPOTÈTICS i arrodonits per a una simulació didàctica; no són dades oficials. Per a dades reals consulta l\'operador del sistema elèctric (Red Eléctrica) o l\'Oficina Catalana del Canvi Climàtic, i indica sempre la font, la data i l\'àmbit.')),
      h('div', { class: 'side' }, out, panel('Conceptes', keyList(['<b>Petjada de carboni</b>: gasos d\'efecte d\'hivernacle emesos per una activitat, en kg de CO₂ equivalent.', '<b>Eficiència energètica</b>: obtenir el mateix servei amb menys energia.', '<b>Dependència energètica</b>: un país que importa l\'energia depèn d\'altres països i dels seus preus.', 'Les <b>renovables</b> no s\'esgoten i emeten molt poc CO₂ durant el funcionament.'])))),
    h('h3', {}, 'El cicle de vida d\'un aparell electrònic'),
    h('div', { class: 'cycle' }, steps.map(([t, d], i) => h('div', { class: 'cycle-step' }, h('span', { class: 'n' }, i + 1), h('b', {}, t), h('p', {}, d)))),
    h('div', { class: 'sim-row', style: { marginTop: '12px' } }, panel('Economia circular: què pots fer?', h('div', { class: 'r4' }, ['Reduir', 'Reutilitzar', 'Reparar', 'Reciclar'].map((t, i) => h('div', { class: 'r4-item' }, h('b', {}, t), h('small', {}, ['Compra només el que necessites', 'Dona o ven el que ja no fas servir', 'Allarga la vida dels aparells', 'Porta\'ls a la deixalleria'][i]))))),
      predict({ id: 'sost-pila', q: 'On s\'han de llençar les piles gastades?', options: ['Al contenidor de rebuig', 'Al contenidor groc', 'Als punts de recollida de piles o a la deixalleria'], correct: 2, explain: 'Les piles contenen metalls que contaminen i que es poden recuperar.' })));
}

export const sections = { habitatge: houseSection, auditoria: auditSection, etiqueta: labelSection, compara: compareSection, sostenibilitat: sustainSection };

export default function b7(main, rest) {
  return blockPage(main, 'b7', rest, sections);
}
