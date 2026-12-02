/**
 * ElectroLab — models elèctrics dels components (independents de la interfície).
 *
 * Cada model descriu:
 *  - terminals: noms dels borns (l'ordre és el que fa servir la interfície).
 *  - defaults: propietats elèctriques per defecte.
 *  - state: estat inicial (interruptors, fusibles...).
 *  - elements(c): llista d'elements elèctrics equivalents segons l'estat actual:
 *      { kind: 'R', a, b, R }            resistència entre dos borns
 *      { kind: 'W', a, b, role }         connexió de resistència pràcticament nul·la (cable, contacte tancat, amperímetre, fusible)
 *      { kind: 'S', neg, pos, V, r }     generador de tensió V amb resistència interna r (r = 0 → ideal)
 *      { kind: 'D', a, k, Vf, Rd }       element unidireccional (LED, brunzidor actiu): condueix de a cap a k si la tensió supera Vf
 *
 * Els models són EDUCATIUS i simplificats (s'indica a la interfície):
 *  - La bombeta es tracta com una resistència constant (en realitat, el filament fred té menys resistència).
 *  - El motor es tracta com una resistència (sense força contraelectromotriu).
 *  - El LED es modela amb una tensió llindar i una resistència dinàmica.
 */

export const LED_COLORS = {
  vermell: { Vf: 1.9, hex: '#ff3b30', name: 'vermell' },
  groc: { Vf: 2.0, hex: '#ffcc00', name: 'groc' },
  verd: { Vf: 2.1, hex: '#34c759', name: 'verd' },
  blau: { Vf: 3.0, hex: '#3b82f6', name: 'blau' },
  blanc: { Vf: 3.0, hex: '#f5f7ff', name: 'blanc' },
};

const two = ['a', 'b'];

export const MODELS = {
  battery: {
    family: 'generador', terminals: ['neg', 'pos'], polarized: true,
    defaults: { V: 4.5, r: 0, rReal: 0.5 },
    elements(c) {
      const p = c.props;
      if (c.props.fault === 'open') return [];
      let V = p.V;
      let r = p.r || 0;
      if (p.fault === 'depleted') { V = p.V * 0.12; r = Math.max(r, 8); }
      return [{ kind: 'S', neg: 'neg', pos: 'pos', V, r, rReal: p.rReal ?? 0.5 }];
    },
  },
  supply: { // font d'alimentació de laboratori (corrent continu regulable)
    family: 'generador', terminals: ['neg', 'pos'], polarized: true,
    defaults: { V: 6, r: 0, rReal: 0.2 },
    elements(c) { return [{ kind: 'S', neg: 'neg', pos: 'pos', V: c.props.V, r: c.props.r || 0, rReal: c.props.rReal ?? 0.2 }]; },
  },
  solar: { // placa fotovoltaica (model simplificat: tensió i resistència interna depenen de la llum)
    family: 'generador', terminals: ['neg', 'pos'], polarized: true,
    defaults: { Voc: 6, light: 1, r: 12 },
    elements(c) {
      const L = Math.max(0, Math.min(1, c.props.light));
      if (L < 0.02) return [];
      const V = c.props.Voc * (0.82 + 0.18 * L);
      const r = c.props.r / Math.max(L, 0.02);
      return [{ kind: 'S', neg: 'neg', pos: 'pos', V, r, rReal: r }];
    },
  },
  lemon: { // cel·la de llimona (valors aproximats i molt variables a la realitat)
    family: 'generador', terminals: ['neg', 'pos'], polarized: true,
    defaults: { V: 0.9, r: 1500 },
    elements(c) { return [{ kind: 'S', neg: 'neg', pos: 'pos', V: c.props.V, r: c.props.r, rReal: c.props.r }]; },
  },
  resistor: {
    family: 'receptor', terminals: two,
    defaults: { R: 100, Pmax: 0.5 },
    elements(c) {
      if (c.props.fault === 'open') return [];
      if (c.props.fault === 'short') return [{ kind: 'W', a: 'a', b: 'b', role: 'fault' }];
      return [{ kind: 'R', a: 'a', b: 'b', R: Math.max(c.props.R, 1e-3) }];
    },
  },
  lamp: {
    family: 'receptor', terminals: two,
    defaults: { R: 15, Vn: 4.5 }, state: { unscrewed: false },
    elements(c) {
      if (c.props.fault === 'open' || c.state.burnt || c.state.unscrewed) return [];
      return [{ kind: 'R', a: 'a', b: 'b', R: Math.max(c.props.R, 0.1) }];
    },
  },
  motor: {
    family: 'receptor', terminals: two,
    defaults: { R: 10, Vn: 4.5 },
    elements(c) {
      if (c.props.fault === 'open') return [];
      return [{ kind: 'R', a: 'a', b: 'b', R: Math.max(c.props.R, 0.1) }];
    },
  },
  buzzer: { // brunzidor actiu: té polaritat
    family: 'receptor', terminals: ['neg', 'pos'], polarized: true,
    defaults: { R: 120, Vmin: 1.5 },
    elements(c) {
      if (c.props.fault === 'open') return [];
      return [{ kind: 'D', a: 'pos', k: 'neg', Vf: 0, Rd: c.props.R }];
    },
  },
  led: {
    family: 'receptor', terminals: ['k', 'a'], polarized: true,
    defaults: { color: 'vermell', Rd: 12, Imax: 0.03 },
    elements(c) {
      if (c.props.fault === 'open' || c.state.burnt) return [];
      const col = LED_COLORS[c.props.color] || LED_COLORS.vermell;
      return [{ kind: 'D', a: 'a', k: 'k', Vf: col.Vf, Rd: c.props.Rd }];
    },
  },
  switch: {
    family: 'control', terminals: two,
    defaults: {}, state: { closed: false },
    elements(c) {
      const closed = c.props.fault === 'stuckOpen' ? false : c.props.fault === 'stuckClosed' ? true : c.state.closed;
      return closed ? [{ kind: 'W', a: 'a', b: 'b', role: 'contact' }] : [];
    },
  },
  pushNO: {
    family: 'control', terminals: two, momentary: true,
    defaults: {}, state: { pressed: false },
    elements(c) {
      const closed = c.props.fault === 'stuckOpen' ? false : c.state.pressed;
      return closed ? [{ kind: 'W', a: 'a', b: 'b', role: 'contact' }] : [];
    },
  },
  pushNC: {
    family: 'control', terminals: two, momentary: true,
    defaults: {}, state: { pressed: false },
    elements(c) {
      const closed = c.props.fault === 'stuckOpen' ? false : !c.state.pressed;
      return closed ? [{ kind: 'W', a: 'a', b: 'b', role: 'contact' }] : [];
    },
  },
  changeover: { // commutador: born 1 comú; posició 0 → 1-2; posició 1 → 1-3
    family: 'control', terminals: ['1', '2', '3'],
    defaults: {}, state: { pos: 0 },
    elements(c) {
      if (c.props.fault === 'stuckOpen') return [];
      return [{ kind: 'W', a: '1', b: c.state.pos ? '3' : '2', role: 'contact' }];
    },
  },
  crossover: { // commutador de creuament: posició 0 → 1-3 i 2-4; posició 1 → 1-4 i 2-3
    family: 'control', terminals: ['1', '2', '3', '4'],
    defaults: {}, state: { pos: 0 },
    elements(c) {
      if (c.props.fault === 'stuckOpen') return [];
      return c.state.pos
        ? [{ kind: 'W', a: '1', b: '4', role: 'contact' }, { kind: 'W', a: '2', b: '3', role: 'contact' }]
        : [{ kind: 'W', a: '1', b: '3', role: 'contact' }, { kind: 'W', a: '2', b: '4', role: 'contact' }];
    },
  },
  fuse: {
    family: 'proteccio', terminals: two,
    defaults: { In: 1 }, state: { blown: false },
    elements(c) { return c.state.blown || c.props.fault === 'open' ? [] : [{ kind: 'W', a: 'a', b: 'b', role: 'fuse' }]; },
  },
  breaker: { // petit interruptor automàtic (PIA): tèrmic + magnètic, rearmable
    family: 'proteccio', terminals: two,
    defaults: { In: 1 }, state: { on: true, heat: 0 },
    elements(c) { return c.state.on ? [{ kind: 'W', a: 'a', b: 'b', role: 'fuse' }] : []; },
  },
  ammeter: {
    family: 'mesura', terminals: ['com', 'pos'], meter: 'A',
    defaults: {},
    elements() { return [{ kind: 'W', a: 'pos', b: 'com', role: 'ammeter' }]; },
  },
  voltmeter: {
    family: 'mesura', terminals: ['com', 'pos'], meter: 'V',
    defaults: {},
    elements() { return []; },
  },
  ohmmeter: {
    family: 'mesura', terminals: ['com', 'pos'], meter: 'Ω',
    defaults: {},
    elements() { return []; },
  },
  junction: {
    family: 'conductor', terminals: ['n'],
    defaults: {},
    elements() { return []; },
  },
};

export function modelOf(type) {
  const m = MODELS[type];
  if (!m) throw new Error(`Tipus de component desconegut: ${type}`);
  return m;
}

/** Crea un component amb propietats i estat per defecte. */
export function makeComponent(type, id, props = {}, state = {}) {
  const m = modelOf(type);
  return {
    id, type,
    props: { ...m.defaults, ...props },
    state: { ...(m.state || {}), ...state },
  };
}

/** Potència nominal d'una bombeta o motor (model resistiu): Pn = Vn² / R. */
export function nominalPower(c) {
  return (c.props.Vn ** 2) / c.props.R;
}

/**
 * Inverteix un component de dos borns: el gira 180° i intercanvia els seus borns als cables,
 * de manera que els cables continuen arribant al mateix lloc però el component queda al revés.
 * (Només girar-lo no canviaria res elèctricament: els cables van lligats al nom del born.)
 */
export function flipPart(circuit, c) {
  const t = MODELS[c.type].terminals;
  if (t.length !== 2) return;
  const [t1, t2] = t;
  // A les vistes realistes «dretes» el gir es resumeix en 0° o 180°: cal invertir-lo també perquè es vegi.
  if (c.rx == null) c.rrot = ((c.rrot ?? (c.rot === 180 ? 180 : 0)) + 180) % 360;
  else c.rrot = (((c.rrot ?? c.rot) || 0) + 180) % 360;
  c.rot = ((c.rot || 0) + 180) % 360;
  for (const w of circuit.wires) for (const e of [w.a, w.b]) if (e.c === c.id) e.t = e.t === t1 ? t2 : e.t === t2 ? t1 : e.t;
}
