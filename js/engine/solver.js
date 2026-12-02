/**
 * ElectroLab — motor de simulació de corrent continu.
 *
 * Mètode: anàlisi nodal. Cada born de cada component és un node; els cables i els contactes
 * tancats són connexions de resistència gairebé nul·la (1 µΩ), de manera que també se'n coneix
 * la intensitat (necessària per animar el corrent només pels camins on circula realment).
 * Els generadors es representen amb el seu equivalent de Norton (V/r en paral·lel amb r), amb
 * r ≥ 1 µΩ: així el sistema no és mai singular, fins i tot amb fonts en paral·lel.
 *
 * Si alguna font dona una intensitat absurda (curtcircuit o fonts incompatibles), es detecta,
 * es classifica i es torna a resoldre amb resistències internes realistes, de manera que mai
 * no es mostren resultats infinits.
 *
 * El motor és pur: no depèn del DOM i es pot provar amb Node (tests/engine.test.mjs).
 */
import { MODELS, LED_COLORS, nominalPower } from './models.js';

export const R_IDEAL = 1e-6;          // cables i contactes ideals
const R_REAL = { wire: 0.02, contact: 0.01, ammeter: 0.01, fuse: 0.05, fault: 0.01 };
const I_ABSURD = 500;                 // A: per sobre, el model ideal no té sentit (curtcircuit)
const I_HIGH_BATTERY = 3;             // A: massa intensitat per a una pila petita

/* ---------- Àlgebra lineal: eliminació gaussiana amb pivotatge parcial ---------- */
function solveLinear(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    if (Math.abs(A[p][i]) < 1e-300) return null;
    if (p !== i) { [A[p], A[i]] = [A[i], A[p]]; [b[p], b[i]] = [b[i], b[p]]; }
    const piv = A[i][i];
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / piv;
      if (f === 0) continue;
      const Ar = A[r], Ai = A[i];
      for (let c = i; c < n; c++) Ar[c] -= f * Ai[c];
      b[r] -= f * b[i];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
    x[i] = s / A[i][i];
  }
  return x;
}

class DSU {
  constructor(n) { this.p = Array.from({ length: n }, (_, i) => i); }
  find(x) { while (this.p[x] !== x) { this.p[x] = this.p[this.p[x]]; x = this.p[x]; } return x; }
  union(a, b) { a = this.find(a); b = this.find(b); if (a !== b) this.p[a] = b; }
}

/* ---------- Construcció de la xarxa ---------- */
function buildNetwork(circuit) {
  const index = new Map();
  const keys = [];
  const comps = new Map();
  for (const c of circuit.components) {
    const m = MODELS[c.type];
    if (!m) continue;
    comps.set(c.id, c);
    for (const t of m.terminals) {
      const k = `${c.id}:${t}`;
      index.set(k, keys.length);
      keys.push(k);
    }
  }
  const node = (cid, t) => index.get(`${cid}:${t}`);
  const elements = [];
  for (const w of circuit.wires || []) {
    const a = node(w.a.c, w.a.t);
    const b = node(w.b.c, w.b.t);
    if (a == null || b == null) continue;
    if (w.broken) continue; // cable trencat per dins (avaria): no condueix
    elements.push({ kind: 'W', role: 'wire', a, b, owner: w.id, isWire: true });
  }
  for (const c of comps.values()) {
    const list = MODELS[c.type].elements(c);
    list.forEach((e, i) => {
      const el = { ...e, owner: c.id, idx: i };
      if (e.kind === 'S') { el.neg = node(c.id, e.neg); el.pos = node(c.id, e.pos); }
      else if (e.kind === 'D') { el.a = node(c.id, e.a); el.k = node(c.id, e.k); el.on = false; }
      else { el.a = node(c.id, e.a); el.b = node(c.id, e.b); el.ta = e.a; el.tb = e.b; }
      elements.push(el);
    });
  }
  return { index, keys, comps, elements, node };
}

function resistanceOf(el, mode) {
  if (el.kind === 'R') return el.R;
  if (el.kind === 'W') return mode === 'real' ? (R_REAL[el.role] ?? 0.02) : R_IDEAL;
  return null;
}
function sourceR(el, mode) {
  if (el.r > 0) return el.r;
  return mode === 'real' ? (el.rReal || 0.5) : R_IDEAL;
}

/** Resol les tensions de tots els nodes (amb els estats actuals dels díodes). */
function nodal(net, mode) {
  const n = net.keys.length;
  const dsu = new DSU(n);
  const active = net.elements.filter((e) => e.kind !== 'D' || e.on);
  for (const e of active) {
    if (e.kind === 'S') dsu.union(e.neg, e.pos);
    else if (e.kind === 'D') dsu.union(e.a, e.k);
    else dsu.union(e.a, e.b);
  }
  // Illes amb almenys un generador
  const islandGround = new Map();
  for (const e of active) if (e.kind === 'S') {
    const r = dsu.find(e.neg);
    if (!islandGround.has(r)) islandGround.set(r, e.neg);
  }
  const v = new Array(n).fill(null);
  for (const [root, gnd] of islandGround) {
    const members = [];
    for (let i = 0; i < n; i++) if (dsu.find(i) === root && i !== gnd) members.push(i);
    v[gnd] = 0;
    if (!members.length) continue;
    const pos = new Map(members.map((m, i) => [m, i]));
    const m = members.length;
    const A = Array.from({ length: m }, () => new Float64Array(m));
    const b = new Float64Array(m);
    const stampG = (x, y, g) => {
      const ix = pos.get(x), iy = pos.get(y);
      if (ix != null) A[ix][ix] += g;
      if (iy != null) A[iy][iy] += g;
      if (ix != null && iy != null) { A[ix][iy] -= g; A[iy][ix] -= g; }
    };
    const stampI = (into, from, I) => { // font de corrent que entra al node «into» i surt de «from»
      const a = pos.get(into), c = pos.get(from);
      if (a != null) b[a] += I;
      if (c != null) b[c] -= I;
    };
    for (const e of active) {
      const x = e.kind === 'S' ? e.neg : e.a;
      if (dsu.find(x) !== root) continue;
      if (e.kind === 'S') {
        const r = sourceR(e, mode); stampG(e.neg, e.pos, 1 / r); stampI(e.pos, e.neg, e.V / r);
      } else if (e.kind === 'D') {
        stampG(e.a, e.k, 1 / e.Rd); stampI(e.a, e.k, e.Vf / e.Rd);
      } else {
        stampG(e.a, e.b, 1 / resistanceOf(e, mode));
      }
    }
    const x = solveLinear(A.map((row) => Array.from(row)), Array.from(b));
    if (!x) continue;
    members.forEach((mm, i) => { v[mm] = x[i]; });
  }
  return { v, dsu, islandGround };
}

function elementCurrent(e, v, mode) {
  if (e.kind === 'S') {
    if (v[e.pos] == null || v[e.neg] == null) return 0;
    return (e.V - (v[e.pos] - v[e.neg])) / sourceR(e, mode); // surt pel born + cap al circuit exterior
  }
  if (e.kind === 'D') {
    if (!e.on || v[e.a] == null || v[e.k] == null) return 0;
    return (v[e.a] - v[e.k] - e.Vf) / e.Rd;
  }
  if (v[e.a] == null || v[e.b] == null) return 0;
  return (v[e.a] - v[e.b]) / resistanceOf(e, mode);
}

/** Itera els estats dels elements unidireccionals (LED, brunzidor) fins que són coherents. */
function solveWithDiodes(net, mode) {
  const diodes = net.elements.filter((e) => e.kind === 'D');
  diodes.forEach((d) => { d.on = false; });
  let sol = nodal(net, mode);
  for (let it = 0; it < 40 && diodes.length; it++) {
    let changed = false;
    // Activa d'un en un el díode més polaritzat (evita oscil·lacions)
    let best = null; let bestV = 1e-9;
    for (const d of diodes) {
      if (d.on) continue;
      const va = sol.v[d.a], vk = sol.v[d.k];
      if (va == null || vk == null) continue;
      const over = va - vk - d.Vf;
      if (over > bestV) { bestV = over; best = d; }
    }
    if (best) { best.on = true; changed = true; }
    for (const d of diodes) {
      if (!d.on || d === best) continue;
      if (elementCurrent(d, sol.v, mode) < -1e-12) { d.on = false; changed = true; }
    }
    if (!changed) break;
    sol = nodal(net, mode);
  }
  return sol;
}

/* ---------- Diagnòstic de curtcircuits ---------- */
function classifyShorts(net, absurdSources) {
  // Agrupació per connexions de resistència nul·la (cables, contactes, amperímetres, fusibles)
  const dsu = new DSU(net.keys.length);
  for (const e of net.elements) if (e.kind === 'W') dsu.union(e.a, e.b);
  const issues = [];
  for (const s of absurdSources) {
    if (dsu.find(s.pos) === dsu.find(s.neg)) {
      // Hi ha un camí sense receptors entre els borns: curtcircuit
      const ammeterInLoop = net.elements.some((e) => e.kind === 'W' && e.role === 'ammeter' && e._absurd);
      issues.push({ type: ammeterInLoop ? 'ammeterShort' : 'short', ids: [s.owner] });
    } else {
      issues.push({ type: 'sourceConflict', ids: [s.owner] });
    }
  }
  return issues;
}

/**
 * Resol el circuit. No modifica el circuit d'entrada.
 * @returns resultat amb tensions, intensitats per component i per cable, estat i incidències.
 */
export function solve(circuit) {
  const net = buildNetwork(circuit);
  let mode = 'ideal';
  let sol = solveWithDiodes(net, mode);
  let issues = [];
  const sources = net.elements.filter((e) => e.kind === 'S');
  const absurd = sources.filter((s) => Math.abs(elementCurrent(s, sol.v, mode)) > I_ABSURD);
  if (absurd.length) {
    for (const e of net.elements) if (e.kind === 'W') e._absurd = Math.abs(elementCurrent(e, sol.v, mode)) > I_ABSURD;
    issues = classifyShorts(net, absurd);
    mode = 'real';
    sol = solveWithDiodes(net, mode);
  }
  return buildResult(circuit, net, sol, mode, issues);
}

function buildResult(circuit, net, sol, mode, issues) {
  const { v } = sol;
  const volt = (cid, t) => { const i = net.node(cid, t); return i == null ? null : v[i]; };
  const res = {
    mode, // 'ideal' o 'real' (quan hi ha un curtcircuit)
    nodes: Object.fromEntries(net.keys.map((k, i) => [k, v[i]])),
    comp: {}, wires: {}, meters: {}, issues, events: [],
    status: 'empty', totalPowerSupplied: 0, totalPowerAbsorbed: 0,
  };
  // Intensitats de cables
  for (const e of net.elements) {
    const I = elementCurrent(e, v, mode);
    e.I = I;
    if (e.isWire) res.wires[e.owner] = { I };
  }
  for (const w of circuit.wires || []) if (!res.wires[w.id]) res.wires[w.id] = { I: 0 };
  const byOwner = new Map();
  for (const e of net.elements) {
    if (e.isWire) continue;
    if (!byOwner.has(e.owner)) byOwner.set(e.owner, []);
    byOwner.get(e.owner).push(e);
  }
  let anySource = false; let anyCurrent = false;
  for (const c of circuit.components) {
    const m = MODELS[c.type];
    if (!m) continue;
    const els = byOwner.get(c.id) || [];
    const r = { V: 0, I: 0, P: 0, powered: false };
    const t = m.terminals;
    const va = volt(c.id, t[0]); const vb = volt(c.id, t[1]);
    r.powered = t.every((tt) => volt(c.id, tt) != null);
    switch (c.type) {
      case 'battery': case 'supply': case 'solar': case 'lemon': {
        anySource = true;
        const s = els[0];
        r.I = s ? s.I : 0;
        r.V = (volt(c.id, 'pos') ?? 0) - (volt(c.id, 'neg') ?? 0);
        r.P = r.V * r.I;                 // potència lliurada al circuit exterior
        r.emf = s ? s.V : 0;
        if (Math.abs(r.I) > 1e-9) anyCurrent = true;
        res.totalPowerSupplied += r.P;
        if (c.type === 'battery' && mode === 'ideal' && Math.abs(r.I) > I_HIGH_BATTERY) {
          issues.push({ type: 'highCurrent', ids: [c.id] });
        }
        if (r.I < -1e-6 && mode === 'ideal') issues.push({ type: 'reverseCharge', ids: [c.id] });
        break;
      }
      case 'resistor': case 'lamp': case 'motor': {
        r.V = (va ?? 0) - (vb ?? 0);
        r.I = els[0] ? els[0].I : 0;
        if (els[0] && els[0].kind === 'W') r.I = els[0].I;
        r.P = r.V * r.I;
        res.totalPowerAbsorbed += r.P;
        if (c.type === 'lamp') {
          const Pn = nominalPower(c);
          r.Pn = Pn;
          r.brightness = c.state.burnt || c.state.unscrewed || c.props.fault === 'open' ? 0 : Math.max(0, Math.min(1.6, r.P / Pn));
          r.on = r.brightness > 0.03;
          if (r.P > 2.6 * Pn) res.events.push({ type: 'burn', id: c.id });
          else if (r.P > 1.5 * Pn) issues.push({ type: 'overvoltage', ids: [c.id] });
        }
        if (c.type === 'motor') {
          const In = c.props.Vn / c.props.R;
          r.speed = Math.min(1.6, Math.abs(r.I) / In);
          r.dir = r.I > 0 ? 1 : r.I < 0 ? -1 : 0;
          r.on = r.speed > 0.15;
          if (!r.on) r.dir = 0;
        }
        if (c.type === 'resistor') {
          r.heat = c.props.Pmax ? r.P / c.props.Pmax : 0;
          if (r.heat > 1) issues.push({ type: 'resistorHot', ids: [c.id] });
        }
        break;
      }
      case 'led': case 'buzzer': {
        const pa = c.type === 'led' ? 'a' : 'pos'; const pk = c.type === 'led' ? 'k' : 'neg';
        r.V = (volt(c.id, pa) ?? 0) - (volt(c.id, pk) ?? 0);
        r.I = els[0] ? els[0].I : 0;
        r.P = r.V * r.I;
        res.totalPowerAbsorbed += r.P;
        if (c.type === 'led') {
          r.brightness = c.state.burnt ? 0 : Math.max(0, Math.min(1.4, r.I / 0.02));
          r.on = r.I > 0.0002;
          r.reverse = r.V < -0.5;
          if (r.I > c.props.Imax * 1.7) res.events.push({ type: 'burn', id: c.id });
          else if (r.I > c.props.Imax) issues.push({ type: 'ledOvercurrent', ids: [c.id] });
          r.color = (LED_COLORS[c.props.color] || LED_COLORS.vermell).hex;
        } else {
          r.on = r.I > 1e-5 && r.V >= c.props.Vmin - 1e-9;
          r.reverse = r.V < -0.3;
        }
        break;
      }
      case 'switch': case 'pushNO': case 'pushNC': case 'fuse': case 'breaker': {
        r.V = (va ?? 0) - (vb ?? 0);
        r.I = els[0] ? els[0].I : 0;
        r.closed = els.length > 0;
        if (c.type === 'fuse' && r.closed && Math.abs(r.I) > c.props.In) r.over = Math.abs(r.I) / c.props.In;
        if (c.type === 'breaker' && r.closed && Math.abs(r.I) > c.props.In) r.over = Math.abs(r.I) / c.props.In;
        break;
      }
      case 'changeover': case 'crossover': {
        r.contacts = els.map((e) => ({ a: e.ta, b: e.tb, I: e.I }));
        r.I = Math.max(0, ...els.map((e) => Math.abs(e.I)));
        break;
      }
      case 'ammeter': {
        const e = els[0];
        r.I = e ? e.I : 0; // de pos (vermell) cap a COM
        r.V = (volt(c.id, 'pos') ?? 0) - (volt(c.id, 'com') ?? 0);
        res.meters[c.id] = { unit: 'A', value: r.I };
        break;
      }
      case 'voltmeter': {
        const p = volt(c.id, 'pos'); const q = volt(c.id, 'com');
        const same = p != null && q != null && sol.dsu.find(net.node(c.id, 'pos')) === sol.dsu.find(net.node(c.id, 'com'));
        r.V = same ? p - q : 0;
        res.meters[c.id] = { unit: 'V', value: r.V, floating: !same };
        break;
      }
      case 'ohmmeter': {
        res.meters[c.id] = ohmmeterReading(net, sol, c);
        break;
      }
      default: break;
    }
    res.comp[c.id] = r;
  }
  // Fusibles i interruptors automàtics: indicadors de sobreintensitat (els esdeveniments els aplica simulate)
  if (!anySource) res.status = 'empty';
  else if (issues.some((i) => i.type === 'short' || i.type === 'ammeterShort')) res.status = 'short';
  else if (issues.some((i) => i.type === 'sourceConflict')) res.status = 'conflict';
  else res.status = anyCurrent ? 'closed' : 'open';
  // Elimina incidències duplicades
  const seen = new Set();
  res.issues = issues.filter((i) => { const k = i.type + i.ids.join(); if (seen.has(k)) return false; seen.add(k); return true; });
  return res;
}

/** Lectura de l'ohmímetre: només té sentit amb el component sense alimentació. */
function ohmmeterReading(net, sol, c) {
  const p = net.node(c.id, 'pos'); const q = net.node(c.id, 'com');
  const powered = (i) => {
    const r = sol.dsu.find(i);
    return net.elements.some((e) => e.kind === 'S' && sol.dsu.find(e.neg) === r && Math.abs(e.V) > 1e-9);
  };
  if (powered(p) || powered(q)) return { unit: 'Ω', value: null, error: 'powered' };
  // Xarxa passiva: resistències i connexions (els LED i brunzidors es consideren oberts)
  const passive = net.elements.filter((e) => e.kind === 'R' || e.kind === 'W');
  const dsu = new DSU(net.keys.length);
  passive.forEach((e) => dsu.union(e.a, e.b));
  if (dsu.find(p) !== dsu.find(q)) return { unit: 'Ω', value: Infinity, open: true };
  const root = dsu.find(p);
  const members = [];
  for (let i = 0; i < net.keys.length; i++) if (dsu.find(i) === root && i !== q) members.push(i);
  const pos = new Map(members.map((m, i) => [m, i]));
  const m = members.length;
  const A = Array.from({ length: m }, () => new Array(m).fill(0));
  const b = new Array(m).fill(0);
  for (const e of passive) {
    if (dsu.find(e.a) !== root) continue;
    const g = 1 / resistanceOf(e, 'ideal');
    const ia = pos.get(e.a), ib = pos.get(e.b);
    if (ia != null) A[ia][ia] += g;
    if (ib != null) A[ib][ib] += g;
    if (ia != null && ib != null) { A[ia][ib] -= g; A[ib][ia] -= g; }
  }
  b[pos.get(p)] = 1; // injecta 1 A
  const x = solveLinear(A, b);
  if (!x) return { unit: 'Ω', value: null, error: 'indeterminate' };
  let R = x[pos.get(p)];
  if (R < 1e-3) R = 0;
  return { unit: 'Ω', value: R };
}

/**
 * Simulació amb proteccions i danys: resol, aplica els esdeveniments (fusible fos, PIA disparat,
 * bombeta o LED cremats) i torna a resoldre fins que l'estat és estable.
 * MODIFICA l'estat dels components del circuit.
 * @param dt temps transcorregut (s) per als efectes tèrmics (0 = només efectes instantanis)
 */
export function simulate(circuit, { dt = 0, damage = true } = {}) {
  const events = [];
  let result = null;
  for (let it = 0; it < 8; it++) {
    result = solve(circuit);
    let changed = false;
    for (const c of circuit.components) {
      const r = result.comp[c.id];
      if (!r) continue;
      if (c.type === 'fuse' && !c.state.blown && r.closed) {
        const ratio = Math.abs(r.I) / c.props.In;
        if (ratio > 1.0001) {
          c.state.heat = (c.state.heat || 0) + (dt * (ratio * ratio - 1)) / 1.2;
          if (ratio >= 3 || c.state.heat >= 1) { c.state.blown = true; changed = true; events.push({ type: 'fuseBlown', id: c.id, I: r.I }); }
        } else if (it === 0 && dt) c.state.heat = Math.max(0, (c.state.heat || 0) - dt * 0.6);
      }
      if (c.type === 'breaker' && c.state.on && r.closed) {
        const ratio = Math.abs(r.I) / c.props.In;
        if (ratio >= 5) { c.state.on = false; c.state.trip = 'magnetic'; changed = true; events.push({ type: 'breakerTrip', id: c.id, cause: 'magnetic' }); }
        else if (ratio > 1.05) {
          if (it === 0) c.state.heat = (c.state.heat || 0) + (dt * (ratio * ratio - 1)) / 3;
          if (c.state.heat >= 1) { c.state.on = false; c.state.trip = 'thermal'; changed = true; events.push({ type: 'breakerTrip', id: c.id, cause: 'thermal' }); }
        } else if (it === 0 && dt) c.state.heat = Math.max(0, (c.state.heat || 0) - dt * 0.4);
      }
    }
    if (damage) {
      for (const ev of result.events) {
        const c = circuit.components.find((x) => x.id === ev.id);
        if (c && ev.type === 'burn' && !c.state.burnt) { c.state.burnt = true; changed = true; events.push({ type: 'burnt', id: c.id, ctype: c.type }); }
      }
    }
    if (!changed) break;
  }
  result.applied = events;
  return result;
}

/** Resistència equivalent entre dos borns d'un circuit sense fonts (útil per a càlculs). */
export function equivalentResistance(circuit, a, b) {
  const tmp = {
    components: [...circuit.components.map((c) => (['battery', 'supply', 'solar', 'lemon'].includes(c.type)
      ? { ...c, props: { ...c.props, V: 0, Voc: 0, light: 0 } } : c)),
      { id: '__ohm', type: 'ohmmeter', props: {}, state: {} }],
    wires: [...(circuit.wires || []), { id: '__w1', a: { c: '__ohm', t: 'pos' }, b: a }, { id: '__w2', a: { c: '__ohm', t: 'com' }, b }],
  };
  const r = solve(tmp).meters.__ohm;
  return r.value;
}
