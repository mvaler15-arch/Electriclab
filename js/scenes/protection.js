/** Bloc 5.5 · Elements de protecció i seguretat elèctrica. */
import { h, icon, toast } from '../ui/dom.js';
import { intro, panel, idea, keyList, modelNote, lay, seg, readout, predict } from '../views/common.js';
import { explorer } from '../widgets/explorer.js';
import { fmt, fmtU } from '../engine/format.js';
import { eventText } from '../lab/messages.js';

const TABS = [['fusible', 'Fusible'], ['pia', 'Interruptor automàtic (PIA)'], ['terra', 'Presa de terra i diferencial'], ['quadre', 'Quadre elèctric']];

export function protectionSection(el, ctx) {
  let cur = TABS.some((t) => t[0] === ctx.rest[0]) ? ctx.rest[0] : 'fusible';
  const picker = seg({ options: TABS.map(([value, label]) => ({ value, label })), value: cur, label: 'Protecció', onchange: (v) => { cur = v; location.hash.startsWith('#/b') && history.replaceState(null, '', `#/b5/proteccio/${v}`); build(); } });
  const host = h('div');
  el.append(intro('Protecció i seguretat', 'Els elements de protecció obren el circuit automàticament quan detecten una situació de perill: una sobreintensitat o un curtcircuit.', picker.el), host);
  let destroy = null;
  function build() { destroy?.(); host.replaceChildren(); destroy = ({ fusible, pia, terra, quadre })[cur](host); }
  build();
  return () => destroy?.();
}

/** Circuit amb fusible/PIA (K), 3 branques de bombetes amb interruptor i un polsador de curtcircuit. */
function loadCircuit(kind, In) {
  const comps = { G: ['supply', -260, 40, 270, { V: 6, rReal: 0.3 }], K: [kind, -120, -120, 0, { In }] };
  const wires = [['G.pos', 'K.a']];
  const xs = [20, 140, 260];
  xs.forEach((x, i) => {
    const n = i + 1;
    comps[`J${n}`] = ['junction', x, -120]; comps[`N${n}`] = ['junction', x, 200];
    comps[`S${n}`] = ['switch', x, -20, 90, {}, { closed: i === 0 }];
    comps[`L${n}`] = ['lamp', x, 100, 90, { R: 15, Vn: 6 }];
    wires.push([i ? `J${i}.n` : 'K.b', `J${n}.n`], [`J${n}.n`, `S${n}.a`], [`S${n}.b`, `L${n}.a`], [`L${n}.b`, `N${n}.n`], [i ? `N${i}.n` : 'G.neg', `N${n}.n`]);
  });
  comps.P = ['pushNO', 380, 40, 90];
  wires.push(['J3.n', 'P.a', { mid: -120 }], ['P.b', 'N3.n', { mid: 200 }]);
  return lay(comps, wires);
}

function fusible(host) {
  const ex = explorer({ type: 'fuse', circuit: loadCircuit('fuse', 1), circuitMode: 'schem', layout: 'two' });
  const m = ex.model;
  const rI = readout('Intensitat pel fusible', 'i'); const rN = readout('Intensitat nominal', '');
  const inSeg = seg({ options: [0.5, 1, 2].map((v) => ({ value: v, label: `${fmt(v, 1)} A` })), value: 1, label: 'Fusible', onchange: (v) => { m.comp('K').props.In = v; m.update(); } });
  const unsub = m.on((k) => {
    if (k !== 'solve') return;
    const r = m.result.comp.K;
    rI.set(m.comp('K').state.blown ? '0 A (fos)' : fmtU(Math.abs(r.I), 'A')); rN.set(`${fmt(m.comp('K').props.In, 1)} A`);
    m.events.forEach((e) => toast(eventText(m, e)));
  });
  m.update();
  host.append(ex.el, h('div', { class: 'sim-row', style: { marginTop: '14px' } },
    panel('Prova-ho', h('p', {}, 'Cada bombeta consumeix 0,4 A. Tanca els interruptors per afegir receptors en paral·lel i observa com augmenta la intensitat pel fusible. El polsador simula un curtcircuit.'),
      h('div', { class: 'readouts' }, rI.el, rN.el), h('div', { style: { margin: '10px 0' } }, h('b', {}, 'Intensitat nominal: '), inSeg.el),
      idea('Un cop fos, el fusible <b>s\'ha de substituir</b> per un de nou de la mateixa intensitat. Mai no s\'ha de posar un fusible més gran ni un tros de cable!', 'danger'),
      modelNote('Model de disparament simplificat: si la intensitat supera la nominal, el filament s\'escalfa i es fon al cap d\'un temps (més ràpid com més gran és la sobreintensitat); a partir del triple, es fon a l\'instant.')),
    h('div', { class: 'side' }, predict({ id: 'fusible-3', q: 'Amb un fusible d\'1 A, què passa si encens les tres bombetes (0,4 A cadascuna)?', options: ['Res, funcionen totes', 'El fusible es fon al cap d\'un moment', 'Només s\'encenen dues bombetes'], correct: 1, explain: '3 × 0,4 A = 1,2 A, més que 1 A: sobrecàrrega. El fusible s\'escalfa i es fon.' }),
      panel('Sobrecàrrega o curtcircuit?', h('p', { html: '<b>Sobrecàrrega:</b> hi ha massa receptors o un de massa potent; la intensitat supera una mica la que admet el circuit.' }), h('p', { html: '<b>Curtcircuit:</b> el corrent troba un camí sense receptors (resistència quasi nul·la) i la intensitat es dispara.' })))));
  return () => { unsub(); ex.destroy(); };
}

function pia(host) {
  const ex = explorer({ type: 'breaker', circuit: loadCircuit('breaker', 1), circuitMode: 'schem', layout: 'two' });
  const m = ex.model;
  const rI = readout('Intensitat', 'i'); const rH = readout('Escalfament del bimetall', 'r');
  const set = (n) => { [1, 2, 3].forEach((i) => { m.comp(`S${i}`).state.closed = i <= n; }); m.update(); };
  const scen = seg({ options: [{ value: 'n', label: 'Funcionament normal' }, { value: 'o', label: 'Sobrecàrrega' }, { value: 's', label: 'Curtcircuit (prem el polsador)' }], value: 'n', onchange: (v) => { if (v === 'n') set(1); if (v === 'o') set(3); if (v === 's') { set(1); toast('Mantén premut el polsador P del circuit'); } } });
  const unsub = m.on((k) => {
    if (k !== 'solve') return;
    const c = m.comp('K'); const r = m.result.comp.K;
    rI.set(c.state.on ? fmtU(Math.abs(r.I), 'A') : '0 A'); rH.set(`${Math.round(Math.min(1, c.state.heat || 0) * 100)} %`);
    m.events.forEach((e) => toast(eventText(m, e)));
  });
  m.update();
  host.append(ex.el, h('div', { class: 'sim-row', style: { marginTop: '14px' } },
    panel('Prova-ho', scen.el, h('div', { class: 'readouts', style: { marginTop: '10px' } }, rI.el, rH.el),
      keyList(['<b>Sobrecàrrega</b>: el bimetall s\'escalfa, es corba i, al cap d\'una estona, dispara el PIA (protecció tèrmica).', '<b>Curtcircuit</b>: la bobina crea un camp magnètic fort i dispara el PIA a l\'instant (protecció magnètica).', 'Després d\'eliminar la causa, el PIA es <b>rearma</b> pujant la palanca.']),
      modelNote('Model simplificat: dispar tèrmic per escalfament acumulat a partir d\'1,05 vegades la intensitat nominal; dispar magnètic a partir de 5 vegades.')),
    panel('Fusible o PIA?', h('table', { class: 'table' },
      h('tr', {}, h('th', {}, ''), h('th', {}, 'Fusible'), h('th', {}, 'PIA')),
      h('tr', {}, h('td', {}, 'Després de disparar'), h('td', {}, 'Es fon: s\'ha de canviar'), h('td', {}, 'Es rearma a mà')),
      h('tr', {}, h('td', {}, 'Detecció'), h('td', {}, 'Calor del filament'), h('td', {}, 'Tèrmica i magnètica')),
      h('tr', {}, h('td', {}, 'On el trobem'), h('td', {}, 'Aparells, cotxes'), h('td', {}, 'Quadre elèctric de casa'))),
      idea('Els elements de protecció es connecten <b>en sèrie</b> i al principi del circuit que protegeixen: si s\'obren, tallen el corrent a tot el circuit.'))));
  return () => { unsub(); ex.destroy(); };
}

function terra(host) {
  const st = { fault: false, earth: true, rcd: true, touch: false, tripped: false };
  const stage = h('div', { class: 'sim-stage paper', style: { height: '360px' } });
  const tg = (k, label) => {
    const b = h('button', { class: 'btn small', 'aria-pressed': String(st[k]) }, label);
    b.addEventListener('click', () => { st[k] = !st[k]; if (k !== 'touch') st.tripped = false; b.setAttribute('aria-pressed', String(st[k])); b.classList.toggle('primary', st[k]); paint(); });
    b.classList.toggle('primary', st[k]);
    return b;
  };
  const resetB = h('button', { class: 'btn small', onclick: () => { st.tripped = false; paint(); } }, 'Rearma el diferencial');
  const msg = h('div', { class: 'idea', role: 'status', 'aria-live': 'polite' });
  function paint() {
    // Lògica conceptual
    const leak = st.fault && !st.tripped;
    let earthI = leak && st.earth; let personI = leak && st.touch && !st.earth;
    if ((earthI || personI) && st.rcd) { st.tripped = true; }
    const live = !st.tripped;
    earthI = st.fault && live && st.earth; personI = st.fault && live && st.touch && !st.earth;
    const caseLive = st.fault && live && !st.earth;
    const run = live;
    const flowD = (d, col, on) => (on ? `<path d="${d}" fill="none" stroke="${col}" stroke-width="4" stroke-dasharray="7 9" class="flow" style="animation-duration:.4s;animation-name:flowMove"/>` : '');
    stage.innerHTML = `<svg viewBox="0 0 560 360">
      <rect x="20" y="40" width="120" height="250" rx="8" fill="var(--surface)" stroke="var(--line-2)"/><text x="80" y="30" text-anchor="middle" class="xsvg-text">Quadre</text>
      <g transform="translate(46 70)"><rect width="68" height="60" rx="4" fill="${st.rcd ? '#f1f3f5' : '#dee2e6'}" stroke="#868e96"/><text x="34" y="26" text-anchor="middle" class="xsvg-text">${st.rcd ? 'Diferencial' : '(sense ID)'}</text><rect x="26" y="${st.tripped ? 38 : 32}" width="16" height="14" rx="2" fill="${st.tripped ? '#c92a2a' : '#2b2f36'}"/></g>
      <path d="M140 110 H330" fill="none" stroke="#8b5a2b" stroke-width="5"/><path d="M140 150 H330" stroke="#1c7ed6" stroke-width="5"/><path d="M140 190 H300 V250" fill="none" stroke="#94d82d" stroke-width="5" stroke-dasharray="${st.earth ? '0' : '6 8'}"/>
      <path d="M140 190 H300" fill="none" stroke="#fcc419" stroke-width="2" stroke-dasharray="8 8" opacity="${st.earth ? 1 : 0}"/>
      <text x="150" y="102" class="xsvg-text">Fase (marró)</text><text x="150" y="142" class="xsvg-text">Neutre (blau)</text><text x="150" y="182" class="xsvg-text">Terra (groc i verd)</text>
      <rect x="330" y="80" width="150" height="180" rx="10" fill="${caseLive ? '#ffe3e3' : '#e9ecef'}" stroke="${caseLive ? '#e03131' : '#868e96'}" stroke-width="3"/>
      <circle cx="405" cy="170" r="50" fill="#adb5bd" stroke="#495057" stroke-width="4"/><circle cx="405" cy="170" r="36" fill="#d0ebff"/>
      ${st.fault ? '<path d="M340 110 l12 8 -6 6 12 8" stroke="#e03131" stroke-width="3" fill="none"/><text x="340" y="276" class="xsvg-text" style="fill:#e03131">Fallada d\'aïllament</text>' : ''}
      <path d="M300 250 V300 M285 300 H315 M291 308 H309 M297 316 H303" stroke="#495057" stroke-width="3"/><text x="320" y="312" class="xsvg-text">Presa de terra</text>
      ${st.touch ? `<g transform="translate(510 160)"><circle cy="-60" r="14" fill="#ffd8a8" stroke="#495057"/><path d="M0 -46 V20 M0 20 L-14 70 M0 20 L14 70 M0 -30 L-30 -10" stroke="#495057" stroke-width="5" stroke-linecap="round" fill="none"/></g>
        <path d="M496 270 h40" stroke="#495057" stroke-width="3"/>` : ''}
      ${flowD('M140 110 H360 V140', 'var(--c-current)', run)}${flowD('M360 200 V150 H140', 'var(--c-current)', run)}
      ${flowD('M340 230 H300 V300', 'var(--danger)', earthI)}
      ${flowD('M480 150 L480 180 L524 230', 'var(--danger)', personI)}
      ${personI ? '<circle cx="510" cy="100" r="34" fill="none" stroke="#e03131" stroke-width="3" class="part-hl"/>' : ''}
      <text x="405" y="70" text-anchor="middle" class="xsvg-num">${run ? 'Rentadora funcionant' : 'Sense alimentació'}</text></svg>`;
    let text = 'Funcionament normal: el corrent va per la fase, passa pel motor i torna pel neutre. Pel conductor de protecció (terra) no hi passa corrent.';
    let kind = 'ok';
    if (st.fault && st.tripped) { text = 'El diferencial ha detectat que el corrent que surt per la fase no torna tot pel neutre (n\'hi ha una part que es deriva) i ha desconnectat el circuit en pocs mil·lisegons.'; kind = 'ok'; }
    else if (personI) { text = 'PERILL: sense presa de terra ni diferencial, la carcassa queda en tensió i el corrent es deriva a terra a través de la persona.'; kind = 'danger'; }
    else if (caseLive) { text = 'La carcassa metàl·lica està en tensió perquè no hi ha presa de terra. Si algú la toca, el corrent passarà pel seu cos.'; kind = 'danger'; }
    else if (earthI) { text = 'La presa de terra condueix el corrent de defecte cap al terra, però sense diferencial ningú no desconnecta el circuit: cal un interruptor diferencial.'; kind = 'warn'; }
    msg.className = `idea ${kind}`; msg.textContent = text;
  }
  paint();
  host.append(h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, stage, h('div', { class: 'sim-bar' }, tg('fault', 'Fallada d\'aïllament'), tg('earth', 'Presa de terra connectada'), tg('rcd', 'Interruptor diferencial'), tg('touch', 'Una persona toca la carcassa'), resetB)),
    h('div', { class: 'side' }, msg,
      panel('Fase, neutre i terra', keyList(['<b>Fase</b> (marró, negre o gris) i <b>neutre</b> (blau) porten el corrent.', 'El <b>conductor de protecció</b> (groc i verd) uneix les carcasses metàl·liques amb la presa de terra. Normalment no hi passa corrent.', 'El <b>diferencial</b> compara el corrent d\'anada i de tornada: si no coincideixen, desconnecta. El <b>PIA</b> protegeix contra sobrecàrregues i curtcircuits.']),
        idea('La presa de terra <b>no elimina per si sola</b> tots els riscos: funciona juntament amb el diferencial i amb un bon aïllament.', 'warn')),
      modelNote('Representació conceptual d\'una instal·lació de 230 V de corrent altern. No és una simulació numèrica.'))));
  return () => {};
}

function quadre(host) {
  const CIRCUITS = [
    { id: 'C1', name: 'Il·luminació', In: 10, rooms: ['menjador', 'dormitori', 'cuina', 'bany'], apps: [['Llums', 200]] },
    { id: 'C2', name: 'Endolls d\'ús general', In: 16, rooms: ['menjador', 'dormitori'], apps: [['Televisor', 120], ['Ordinador', 250], ['Estufa elèctrica', 2000], ['Assecador', 1800]] },
    { id: 'C3', name: 'Cuina i forn', In: 25, rooms: ['cuina'], apps: [['Forn', 2500], ['Vitroceràmica', 3500]] },
    { id: 'C4', name: 'Rentadora i escalfador', In: 20, rooms: ['bany'], apps: [['Rentadora', 2000], ['Escalfador', 1800]] },
  ];
  const st = Object.fromEntries(CIRCUITS.map((c) => [c.id, { on: true, apps: c.apps.map((_, i) => i === 0), heat: 0 }]));
  let iga = true;
  const stage = h('div', { class: 'sim-stage paper', style: { height: '360px' } });
  const panelEl = h('div', { class: 'quadre-panel' });
  const ROOMS = { menjador: [40, 40, 220, 140], dormitori: [260, 40, 200, 140], cuina: [40, 180, 220, 130], bany: [260, 180, 200, 130] };
  let timer = null;
  function powered(room) { return iga && CIRCUITS.some((c) => c.id === 'C1' && c.rooms.includes(room) && st[c.id].on); }
  function load(c) { return c.apps.reduce((s, a, i) => s + (st[c.id].apps[i] ? a[1] : 0), 0); }
  function paint() {
    stage.innerHTML = `<svg viewBox="0 0 500 340">${Object.entries(ROOMS).map(([k, [x, y, w, hh]]) => {
      const lit = powered(k);
      const sockets = CIRCUITS.filter((c) => c.id !== 'C1' && c.rooms.includes(k));
      const sock = sockets.some((c) => iga && st[c.id].on);
      return `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${lit ? '#fff9db' : '#343a40'}" stroke="var(--sym)" stroke-width="3"/>${lit ? `<circle cx="${x + w / 2}" cy="${y + 24}" r="40" fill="url(#g-glow)" opacity=".7"/>` : ''}
        <circle cx="${x + w / 2}" cy="${y + 20}" r="7" fill="${lit ? '#ffe066' : '#868e96'}"/><text x="${x + 10}" y="${y + hh - 10}" class="xsvg-text">${k[0].toUpperCase() + k.slice(1)}</text>
        ${sockets.length ? `<g transform="translate(${x + w - 26} ${y + hh - 30})"><rect width="18" height="18" rx="3" fill="${sock ? '#40c057' : '#868e96'}"/><circle cx="6" cy="9" r="1.8" fill="#fff"/><circle cx="12" cy="9" r="1.8" fill="#fff"/></g>` : ''}`;
    }).join('')}<text x="250" y="332" text-anchor="middle" class="xsvg-text">Llums (il·luminació) i endolls en verd quan tenen corrent</text></svg>`;
    panelEl.replaceChildren(
      h('div', { class: 'breaker-row' }, h('button', { class: `br-btn${iga ? ' on' : ''}`, onclick: () => { iga = !iga; paint(); } }, h('b', {}, 'IGA'), h('small', {}, '25 A'), h('span', {}, iga ? 'ON' : 'OFF')),
        ...CIRCUITS.map((c) => {
          const P = load(c); const Imax = c.In; const I = P / 230;
          return h('button', { class: `br-btn${st[c.id].on ? ' on' : ''}${I > Imax ? ' over' : ''}`, onclick: () => { st[c.id].on = !st[c.id].on; st[c.id].heat = 0; paint(); } },
            h('b', {}, c.id), h('small', {}, `${c.In} A`), h('span', {}, st[c.id].on ? 'ON' : 'OFF'));
        })),
      ...CIRCUITS.map((c) => {
        const P = load(c); const I = P / 230;
        return h('div', { class: 'qc' }, h('div', { class: 'qc-head' }, h('b', {}, `${c.id} · ${c.name}`), h('span', { class: `qc-i${I > c.In ? ' over' : ''}` }, `${fmt(I, 1)} A de ${c.In} A`)),
          h('div', { class: 'qc-apps' }, c.apps.map(([n, w], i) => {
            const b = h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: st[c.id].apps[i] || null, onchange: (e) => { st[c.id].apps[i] = e.target.checked; paint(); } }), `${n} (${fmt(w, 0)} W)`);
            return b;
          })));
      }));
    // sobrecàrrega: el PIA salta al cap d'un moment
    clearInterval(timer);
    if (CIRCUITS.some((c) => st[c.id].on && iga && load(c) / 230 > c.In)) {
      timer = setInterval(() => {
        for (const c of CIRCUITS) if (st[c.id].on && load(c) / 230 > c.In) { st[c.id].heat += 0.25; if (st[c.id].heat >= 1) { st[c.id].on = false; toast(`El PIA ${c.id} (${c.name}) ha saltat per sobrecàrrega`); } }
        paint();
      }, 500);
    }
  }
  paint();
  host.append(h('div', { class: 'sim-row' }, h('div', { class: 'sim' }, stage), h('div', { class: 'side' }, panel('Quadre elèctric', panelEl))),
    h('div', { class: 'sim-row' }, panel('Com s\'organitza', keyList(['L\'<b>IGA</b> (interruptor general automàtic) protegeix tota la instal·lació.', 'Cada circuit té el seu <b>PIA</b>, adaptat a la potència que ha de suportar (P ≈ 230 V · I).', 'Si un circuit té una avaria, només aquell circuit es desconnecta i la resta de la casa continua funcionant.'])),
      idea('Objectiu: entendre la distribució i la protecció dels circuits d\'un habitatge. <b>No és cap guia per manipular un quadre real.</b>', 'danger')));
  return () => clearInterval(timer);
}
