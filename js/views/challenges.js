/** Reptes i projectes contextualitzats, amb objectius i restriccions dins del simulador. */
import { h, icon, toast } from '../ui/dom.js';
import { intro, panel, keyList, modelNote, idea, seg } from './common.js';
import { taskLab } from '../widgets/tasklab.js';
import { validate } from '../engine/validate.js';
import { lay } from '../lab/lay.js';
import { PARTS } from '../art/parts.js';
import { store, mark } from '../state.js';
import { setCrumb } from '../app.js';
import { fmt } from '../engine/format.js';

const B = (V = 4.5, x = -260, y = 0) => ['battery', x, y, 270, { V }];
const ALL = ['battery', 'lamp', 'led', 'resistor', 'motor', 'buzzer', 'switch', 'pushNO', 'pushNC', 'changeover', 'crossover', 'fuse', 'junction', 'voltmeter', 'ammeter'];

const CH = [
  { id: 'habitacio', t: 'Il·lumina una habitació', goal: 'Tres bombetes que s\'han de poder encendre i apagar cadascuna amb el seu interruptor, independentment de les altres.', limits: ['Una sola pila de 4,5 V.', 'Cada bombeta ha de rebre la tensió completa de la pila.'],
    mat: () => lay({ B: B(), S1: ['switch', -80, -160], S2: ['switch', 60, -160], S3: ['switch', 200, -160], L1: ['lamp', -80, 60, 90], L2: ['lamp', 60, 60, 90], L3: ['lamp', 200, 60, 90] }, []),
    spec: { kind: 'independent', ctls: ['S1', 'S2', 'S3'], outs: ['L1', 'L2', 'L3'], need: ['B', 'S1', 'S2', 'S3', 'L1', 'L2', 'L3'] } },
  { id: 'passadis', t: 'El passadís', goal: 'Controla un llum des dels dos extrems d\'un passadís.', limits: ['Fes servir només els components de la mesa.'],
    mat: () => lay({ B: B(), C1: ['changeover', -80, -140], C2: ['changeover', 140, -140], L1: ['lamp', 160, 60, 90] }, []),
    spec: { kind: 'toggles', ctls: ['C1', 'C2'], out: 'L1', need: ['B', 'C1', 'C2', 'L1'] } },
  { id: 'escala', t: 'L\'escala', goal: 'Controla el llum de l\'escala des de tres plantes.', limits: ['Fes servir només els components de la mesa.'],
    mat: () => lay({ B: B(), C1: ['changeover', -120, -140], X1: ['crossover', 40, -140], C2: ['changeover', 200, -140], L1: ['lamp', 200, 80, 90] }, []),
    spec: { kind: 'toggles', ctls: ['C1', 'X1', 'C2'], out: 'L1', need: ['B', 'C1', 'X1', 'C2', 'L1'] } },
  { id: 'nevera', t: 'La nevera', goal: 'El llum de la nevera s\'ha d\'encendre quan la porta s\'obre (polsador lliure) i apagar quan es tanca (polsador premut).', limits: ['Tria tu mateix el polsador adequat.'],
    mat: () => lay({ B: B(), P1: ['pushNO', -60, -140], P2: ['pushNC', 120, -140], L1: ['lamp', 160, 60, 90] }, []),
    spec: { kind: 'follows', ctl: 'P2', when: 0, out: 'L1', need: ['B', 'P2', 'L1'] } },
  { id: 'timbre', t: 'El timbre', goal: 'El brunzidor ha de sonar únicament mentre es prem el botó.', limits: ['Atenció a la polaritat del brunzidor.'],
    mat: () => lay({ B: B(), P1: ['pushNO', -60, -140], S1: ['switch', 120, -140], Z1: ['buzzer', 160, 60, 90] }, []),
    spec: { kind: 'follows', ctl: 'P1', when: 1, out: 'Z1', need: ['B', 'P1', 'Z1'] } },
  { id: 'barrera', t: 'La barrera d\'un aparcament', goal: 'Un interruptor engega i atura el motor; un commutador de creuament fa que la barrera pugi o baixi.', limits: ['Amb l\'interruptor obert, el motor ha d\'estar aturat.'],
    mat: () => lay({ B: B(), S1: ['switch', -100, -140], X1: ['crossover', 60, -140], M1: ['motor', 200, 60, 90] }, []),
    spec: { kind: 'reverse', ctl: 'X1', enable: 'S1', out: 'M1', need: ['B', 'S1', 'X1', 'M1'] } },
  { id: 'alarma', t: 'L\'alarma', goal: 'Un brunzidor ha de sonar quan s\'obre una porta. Amb la porta tancada, la porta prem el polsador.', limits: ['Pensa quin polsador s\'ha d\'activar en deixar de prémer-lo.'],
    mat: () => lay({ B: B(), P1: ['pushNO', -60, -140], P2: ['pushNC', 120, -140], Z1: ['buzzer', 160, 60, 90] }, []),
    spec: { kind: 'follows', ctl: 'P2', when: 0, out: 'Z1', need: ['B', 'P2', 'Z1'] } },
  { id: 'taller', t: 'El taller segur', goal: 'Protegeix el circuit de dues bombetes en paral·lel (0,3 A cadascuna) amb el fusible adequat: que no salti en funcionament normal però que sigui tan petit com es pugui.', limits: ['Tria la intensitat nominal del fusible a l\'inspector (selecciona\'l): 0,25 A, 1 A o 5 A.'],
    mat: () => lay({ B: B(), F1: ['fuse', -100, -140, 0, { In: 0.25 }], L1: ['lamp', 40, 60, 90], L2: ['lamp', 180, 60, 90] }, []),
    fuseChoice: [0.25, 1, 5],
    spec: { kind: 'protect', fuse: 'F1', source: 'B', outs: ['L1', 'L2'], need: ['B', 'F1', 'L1', 'L2'] } },
  { id: 'llimones', t: 'Pila de llimones', goal: 'Connecta cel·les de llimona per fer encendre el LED vermell (necessita uns 1,9 V) i mesura la tensió total amb el voltímetre.', limits: ['Cada cel·la dona aproximadament 0,9 V: valors orientatius, a la realitat varien molt.'],
    mat: () => lay({ C1: ['lemon', -240, 100], C2: ['lemon', -80, 100], C3: ['lemon', 80, 100], D1: ['led', 240, 0, 90], V1: ['voltmeter', -80, -140] }, []),
    check: (m) => {
      const r = m.result;
      if (!r.comp.D1?.on) return { ok: false, msg: 'El LED encara no s\'encén. Quantes cel·les necessites en sèrie? Recorda: + d\'una amb − de la següent.' };
      const v = Math.abs(r.meters.V1?.value || 0);
      if (v < 1.5) return { ok: false, msg: 'El LED funciona! Ara mesura la tensió total de les llimones amb el voltímetre (en paral·lel).' };
      return { ok: true, msg: `El LED fa llum (feblement) i el voltímetre marca ${fmt(v, 2)} V.` };
    } },
];

export function challengesView(main, rest) {
  if (rest[0] === 'final') return finalChallenge(main);
  if (rest[0] === 'eficient') return efficientHouse(main);
  const c = CH.find((x) => x.id === rest[0]);
  if (!c) return list(main);
  return challenge(main, c);
}

function list(main) {
  const done = store.progress.challenges || {};
  const card = (id, t, d, href) => h('a', { class: `practice-card${done[id] ? ' done' : ''}`, href }, h('span', { class: 'num', html: '★' }), h('b', {}, t), h('small', {}, d), done[id] ? h('span', { class: 'meta' }, h('span', { class: 'chip ok-chip' }, 'Superat')) : null);
  main.append(h('div', { class: 'lesson view-enter' },
    intro('Reptes i projectes', 'Missions d\'enginyeria elèctrica amb un objectiu i unes restriccions. No hi ha un sol muntatge correcte: es comprova que funcioni.'),
    h('div', { class: 'practice-grid' }, CH.map((c) => card(c.id, c.t, c.goal, `#/reptes/${c.id}`)),
      card('eficient', 'Habitatge eficient', 'Redueix el consum d\'un habitatge sense deixar de cobrir les necessitats mínimes.', '#/reptes/eficient'),
      card('final', 'El gran repte final', 'Dissenya la instal·lació elèctrica d\'una maqueta d\'habitatge de baixa tensió.', '#/reptes/final'))));
}

function challenge(main, c) {
  setCrumb('Reptes i projectes', c.t);
  const lab = taskLab({
    title: c.t, circuit: c.mat(), extras: ['junction', 'voltmeter', 'ammeter'],
    side: [panel('Objectiu', h('p', {}, c.goal)), panel('Restriccions', keyList(c.limits)), c.fuseChoice ? panel('Fusible', fuseChooser(c)) : null].filter(Boolean),
    check: (m) => (c.check ? c.check(m) : validate(m.circuit, c.spec)),
    onCheck: (r) => { if (r.ok) { mark('challenges', c.id); toast('Repte superat!'); } },
  });
  function fuseChooser() {
    const s = seg({ options: c.fuseChoice.map((v) => ({ value: v, label: `${String(v).replace('.', ',')} A` })), value: c.fuseChoice[0], onchange: (v) => { const f = lab.model.comp('F1'); f.props.In = v; f.state.blown = false; f.state.heat = 0; lab.model.update(); } });
    return s.el;
  }
  main.append(h('div', { class: 'lesson view-enter' }, h('div', { class: 'lesson-intro' }, h('div', {}, h('div', { class: 'eyebrow' }, 'Repte'), h('h2', {}, c.t))), lab.el,
    h('div', { class: 'act-actions', style: { marginTop: '12px' } }, h('a', { class: 'btn', href: '#/reptes' }, 'Tots els reptes'))));
  return () => lab.destroy();
}

function efficientHouse(main) {
  setCrumb('Reptes i projectes', 'Habitatge eficient');
  const items = [
    { n: 'Il·luminació', opts: [['Incandescents (6 × 60 W, 5 h)', 1.8], ['Halògenes (6 × 42 W, 5 h)', 1.26], ['LED (6 × 9 W, 5 h)', 0.27], ['LED amb sensors de presència (6 × 9 W, 3 h)', 0.16]], min: 0 },
    { n: 'Nevera', opts: [['Antiga, classe F', 0.82], ['Classe C', 0.49], ['Classe A', 0.27]], min: 0 },
    { n: 'Rentadora (3 cops/setmana)', opts: [['Programa a 60 °C', 0.9], ['Programa a 30 °C', 0.4], ['Programa eco a 30 °C', 0.3]], min: 0 },
    { n: 'Televisor i consola', opts: [['Sempre en espera', 0.95], ['Apagats del tot amb regleta', 0.75], ['Menys hores de pantalla', 0.45]], min: 0 },
    { n: 'Calefacció del dormitori', opts: [['Calefactor 2000 W, 4 h', 8], ['Calefactor amb termòstat, 2 h', 4], ['Bomba de calor, 2 h', 1.6]], min: 0 },
  ];
  const sel = items.map(() => 0);
  const target = 5; // kWh/dia
  const out = h('div', { class: 'readouts' }); const rows = h('div', { class: 'eff-rows' });
  const fb = h('div', { class: 'task-fb' });
  function paint() {
    rows.replaceChildren(...items.map((it, i) => h('div', { class: 'eff-row' }, h('b', {}, it.n), seg({ options: it.opts.map(([t], j) => ({ value: j, label: t })), value: sel[i], onchange: (v) => { sel[i] = v; paint(); } }).el)));
    const tot = items.reduce((s, it, i) => s + it.opts[sel[i]][1], 0);
    const mk = (l, v, k) => { const d = h('div', { class: `ro ${k}` }, h('small', {}, l), h('b', {}, v)); return d; };
    out.replaceChildren(mk('Consum diari', `${fmt(tot, 2)} kWh`, 'e'), mk('Objectiu', `≤ ${target} kWh`, ''), mk('Cost anual (0,20 €/kWh)', `${fmt(tot * 365 * 0.2, 0)} €`, 'p'));
    if (tot <= target) { fb.className = 'task-fb ok'; fb.innerHTML = '<b>Repte superat!</b> Has reduït el consum mantenint els serveis (llum, menjar fred, roba neta, oci i calefacció).'; mark('challenges', 'eficient'); }
    else { fb.className = 'task-fb ko'; fb.textContent = `Encara consumeix ${fmt(tot - target, 2)} kWh/dia de més.`; }
  }
  paint();
  main.append(h('div', { class: 'lesson view-enter' }, intro('Habitatge eficient', 'Tria tecnologies i hàbits per baixar de 5 kWh diaris sense renunciar a cap servei.'),
    h('div', { class: 'sim-row' }, panel('Decisions', rows), h('div', { class: 'side' }, out, fb, modelNote('Consums diaris orientatius per a un exemple didàctic.'))),
    h('a', { class: 'btn', href: '#/reptes' }, 'Tots els reptes')));
}

function finalChallenge(main) {
  setCrumb('Reptes i projectes', 'El gran repte final');
  const reqs = [
    ['ilum', 'Il·luminació independent de dues habitacions (cada bombeta amb el seu interruptor)', (c) => findIndependent(c)],
    ['timbre', 'Un timbre (brunzidor amb polsador NO)', (c) => findPair(c, 'pushNO', 'buzzer', (p, z) => validate(c, { kind: 'follows', ctl: p, when: 1, out: z }).ok)],
    ['dos', 'Un llum controlat des de dos punts', (c) => { const cs = ids(c, 'changeover'); const ls = ids(c, 'lamp'); for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) for (const l of ls) if (validate(c, { kind: 'toggles', ctls: [cs[i], cs[j]], out: l }).ok) return true; return false; }],
    ['motor', 'Un motor reversible (commutador de creuament)', (c) => findPair(c, 'crossover', 'motor', (x, m) => validate(c, { kind: 'reverse', ctl: x, out: m }).ok || ids(c, 'switch').some((s) => validate(c, { kind: 'reverse', ctl: x, enable: s, out: m }).ok))],
    ['prot', 'Un element de protecció en sèrie amb la font', (c) => { const src = ids(c, 'battery').concat(ids(c, 'supply')); return [...ids(c, 'fuse'), ...ids(c, 'breaker')].some((f) => src.some((s) => validate(c, { kind: 'protect', fuse: f, source: s, ctls: [...ids(c, 'switch')] }).ok || validate(c, { kind: 'fuse', fuse: f, source: s, out: ids(c, 'lamp')[0], ctls: ids(c, 'switch') }).ok)); }],
  ];
  const checklist = h('ul', { class: 'checklist' });
  const just = h('textarea', { rows: 5, placeholder: 'Explica les teves decisions: per què has connectat cada part així, càlculs de la intensitat total, quina protecció has triat...' });
  just.value = store.progress.finalNotes || '';
  just.addEventListener('change', () => { store.progress.finalNotes = just.value; });
  const lab = taskLab({
    title: 'Gran repte final: maqueta d\'habitatge', circuit: { components: [{ id: 'B', type: 'supply', x: -300, y: 0, rot: 270, props: { V: 6 }, state: {} }], wires: [] }, extras: ALL,
    side: [panel('Requisits', checklist), panel('Restriccions', keyList(['Baixa tensió: font de 6 V.', 'Pots afegir tots els components que vulguis.', 'Hi ha moltes solucions correctes.']))],
    check: (m) => {
      const res = reqs.map(([id, t, f]) => [id, t, safe(() => f(m.circuit))]);
      paintChecklist(res);
      const n = res.filter((r) => r[2]).length;
      if (n === reqs.length) { mark('challenges', 'final'); return { ok: true, msg: 'La teva maqueta compleix tots els requisits! Desa-la al quadern i completa la justificació.' }; }
      return { ok: false, msg: `Compleixes ${n} de ${reqs.length} requisits. Mira la llista.` };
    },
  });
  function paintChecklist(res) { checklist.replaceChildren(...res.map(([id, t, ok]) => h('li', { class: ok ? 'ok' : '' }, t))); }
  paintChecklist(reqs.map(([id, t]) => [id, t, false]));
  main.append(h('div', { class: 'lesson view-enter' }, intro('El gran repte final', 'Dissenya la instal·lació elèctrica d\'una maqueta d\'habitatge alimentada amb baixa tensió. Prem «Comprova» per avaluar els requisits.'),
    lab.el, h('div', { class: 'sim-row', style: { marginTop: '14px' } }, panel('Justificació de les decisions i càlculs', just), h('div', { class: 'side' }, idea('Consell: munta cada part per separat, comprova-la i després uneix-les totes a la mateixa font, en paral·lel.'), h('a', { class: 'btn', href: '#/reptes' }, 'Tots els reptes')))));
  return () => lab.destroy();
}
const ids = (c, type) => c.components.filter((k) => k.type === type).map((k) => k.id);
function findPair(c, ta, tb, fn) { for (const a of ids(c, ta)) for (const b of ids(c, tb)) if (fn(a, b)) return true; return false; }
function findIndependent(c) {
  const ss = ids(c, 'switch'); const ls = ids(c, 'lamp');
  for (let i = 0; i < ss.length; i++) for (let j = i + 1; j < ss.length; j++) for (const a of ls) for (const b of ls) if (a !== b && validate(c, { kind: 'independent', ctls: [ss[i], ss[j]], outs: [a, b] }).ok) return true;
  return false;
}
function safe(f) { try { return f(); } catch (e) { console.error(e); return false; } }
