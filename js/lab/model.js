/**
 * Model compartit d'un circuit: el circuit, el resultat del motor, la selecció i l'historial.
 * Totes les vistes (realista, esquema, escenes, explicacions) s'hi subscriuen i es mantenen
 * sincronitzades.
 */
import { simulate } from '../engine/solver.js';
import { MODELS, makeComponent } from '../engine/models.js';

const PREFIX = {
  battery: 'B', supply: 'G', solar: 'PV', lemon: 'LL', resistor: 'R', lamp: 'L', motor: 'M', buzzer: 'Z', led: 'D',
  switch: 'S', pushNO: 'P', pushNC: 'P', changeover: 'C', crossover: 'X', fuse: 'F', breaker: 'Q',
  ammeter: 'A', voltmeter: 'V', ohmmeter: 'Ω', junction: 'N',
};

export const FORMAT = 'electrolab-circuit';
export const VERSION = 1;

export class CircuitModel {
  constructor(circuit = { components: [], wires: [] }, opts = {}) {
    this.circuit = normalize(circuit);
    this.opts = { damage: true, ...opts };
    this.listeners = new Set();
    this.selected = new Set();
    this.result = null;
    this.events = [];
    this.history = [];
    this.future = [];
    this.timer = null;
    this.update();
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(kind, data) { this.listeners.forEach((fn) => fn(kind, data)); }

  /** Torna a resoldre el circuit i avisa totes les vistes. */
  update(dt = 0) {
    try {
      this.result = simulate(this.circuit, { dt, damage: this.opts.damage });
    } catch (e) {
      console.error(e);
      this.result = { status: 'error', comp: {}, wires: {}, meters: {}, issues: [{ type: 'internal', ids: [] }], events: [], applied: [] };
    }
    this.events = this.result.applied || [];
    this.thermalLoop();
    this.emit('solve', this.result);
    return this.result;
  }

  /** Bucle tèrmic: només funciona mentre algun fusible o PIA està escalfant-se. */
  thermalLoop() {
    const hot = this.circuit.components.some((c) => {
      const r = this.result?.comp[c.id];
      return (c.type === 'fuse' && !c.state.blown && (r?.over || (c.state.heat || 0) > 0.001))
        || (c.type === 'breaker' && c.state.on && (r?.over || (c.state.heat || 0) > 0.001));
    });
    if (hot && !this.timer) {
      this.timer = setInterval(() => this.update(0.1), 100);
    } else if (!hot && this.timer) {
      clearInterval(this.timer); this.timer = null;
    }
  }

  destroy() { if (this.timer) clearInterval(this.timer); this.timer = null; this.listeners.clear(); }

  comp(id) { return this.circuit.components.find((c) => c.id === id); }

  /** Acciona un element de control (o reposa un fusible / rearma un PIA). */
  operate(id, value) {
    const c = this.comp(id);
    if (!c) return;
    switch (c.type) {
      case 'switch': c.state.closed = value ?? !c.state.closed; break;
      case 'pushNO': case 'pushNC': c.state.pressed = value ?? !c.state.pressed; break;
      case 'changeover': case 'crossover': c.state.pos = value ?? (c.state.pos ? 0 : 1); break;
      case 'fuse': if (c.state.blown) { c.state.blown = false; c.state.heat = 0; } break;
      case 'breaker': c.state.on = value ?? !c.state.on; c.state.heat = 0; if (c.state.on) c.state.trip = null; break;
      case 'lamp': if (c.state.burnt) c.state.burnt = false; else c.state.unscrewed = value ?? !c.state.unscrewed; break;
      case 'led': if (c.state.burnt) c.state.burnt = false; break;
      case 'battery': if (value === 'flip') { /* la interfície gira el component */ } break;
      default: return;
    }
    this.update();
    this.emit('operate', id);
  }

  press(id, down) {
    const c = this.comp(id);
    if (!c || !MODELS[c.type].momentary) return;
    if (!!c.state.pressed === down) return;
    c.state.pressed = down;
    this.update();
    this.emit('operate', id);
  }

  select(ids, additive = false) {
    if (!additive) this.selected.clear();
    for (const id of [].concat(ids || [])) {
      if (additive && this.selected.has(id)) this.selected.delete(id); else this.selected.add(id);
    }
    this.emit('select', [...this.selected]);
  }

  /* ---------- Edició amb historial ---------- */
  snapshot() { return JSON.stringify({ components: this.circuit.components, wires: this.circuit.wires }); }
  checkpoint() {
    this.history.push(this.snapshot());
    if (this.history.length > 120) this.history.shift();
    this.future = [];
  }
  undo() {
    if (!this.history.length) return false;
    this.future.push(this.snapshot());
    this.restore(this.history.pop());
    return true;
  }
  redo() {
    if (!this.future.length) return false;
    this.history.push(this.snapshot());
    this.restore(this.future.pop());
    return true;
  }
  restore(json) {
    const d = JSON.parse(json);
    this.circuit.components = d.components;
    this.circuit.wires = d.wires;
    this.selected.clear();
    this.changed();
  }
  changed() { this.update(); this.emit('edit'); }

  nextId(type) {
    const p = PREFIX[type] || 'K';
    let n = 1;
    const ids = new Set(this.circuit.components.map((c) => c.id));
    while (ids.has(`${p}${n}`)) n++;
    return `${p}${n}`;
  }
  nextWireId() {
    let n = this.circuit.wires.length + 1;
    const ids = new Set(this.circuit.wires.map((w) => w.id));
    while (ids.has(`w${n}`)) n++;
    return `w${n}`;
  }

  addComponent(type, x, y, props = {}, extra = {}) {
    const c = { ...makeComponent(type, this.nextId(type), props), x, y, rot: 0, ...extra };
    this.circuit.components.push(c);
    return c;
  }

  addWire(a, b, extra = {}) {
    if (a.c === b.c && a.t === b.t) return null;
    const dup = this.circuit.wires.find((w) => (same(w.a, a) && same(w.b, b)) || (same(w.a, b) && same(w.b, a)));
    if (dup) return null;
    const w = { id: this.nextWireId(), a: { ...a }, b: { ...b }, ...extra };
    this.circuit.wires.push(w);
    return w;
  }

  remove(ids) {
    const set = new Set(ids);
    this.circuit.components = this.circuit.components.filter((c) => !set.has(c.id));
    this.circuit.wires = this.circuit.wires.filter((w) => !set.has(w.id) && !set.has(w.a.c) && !set.has(w.b.c));
    ids.forEach((id) => this.selected.delete(id));
  }

  toJSON(meta = {}) {
    return {
      format: FORMAT, version: VERSION, ...meta,
      components: this.circuit.components.map(({ id, type, x, y, rot, props, state, label }) => ({ id, type, x, y, rot, props, state, label })),
      wires: this.circuit.wires.map(({ id, a, b, mid, flip, color }) => ({ id, a, b, mid, flip, color })),
    };
  }
}

const same = (p, q) => p.c === q.c && p.t === q.t;

/** Assegura que un circuit té tots els camps (i que els tipus són vàlids). */
export function normalize(c) {
  const comps = (c.components || []).filter((x) => MODELS[x.type]).map((x) => {
    const base = makeComponent(x.type, String(x.id), x.props || {}, x.state || {});
    return { ...base, x: Number(x.x) || 0, y: Number(x.y) || 0, rot: [0, 90, 180, 270].includes(x.rot) ? x.rot : 0, label: x.label, hidden: x.hidden, ...(Number.isFinite(x.rx) ? { rx: x.rx, ry: x.ry, rrot: x.rrot } : {}) };
  });
  const ids = new Set(comps.map((x) => x.id));
  const wires = (c.wires || []).filter((w) => w && w.a && w.b && ids.has(w.a.c) && ids.has(w.b.c)).map((w, i) => ({
    id: String(w.id || `w${i + 1}`), a: { c: String(w.a.c), t: String(w.a.t) }, b: { c: String(w.b.c), t: String(w.b.t) },
    mid: Number.isFinite(w.mid) ? w.mid : undefined, flip: !!w.flip, color: w.color, broken: !!w.broken,
  }));
  return { components: comps, wires };
}

/** Valida un fitxer JSON importat. Retorna { ok, circuit, error }. */
export function validateImport(data) {
  if (!data || typeof data !== 'object') return { ok: false, error: 'El fitxer no conté un circuit.' };
  if (data.format !== FORMAT) return { ok: false, error: 'El fitxer no és un circuit d\'ElectroLab.' };
  if (typeof data.version !== 'number' || data.version > VERSION) return { ok: false, error: 'Aquest circuit s\'ha creat amb una versió més nova d\'ElectroLab.' };
  if (!Array.isArray(data.components) || !Array.isArray(data.wires)) return { ok: false, error: 'Falten els components o els cables.' };
  if (data.components.length > 300 || data.wires.length > 600) return { ok: false, error: 'El circuit és massa gran.' };
  const circuit = normalize(data);
  const dropped = data.components.length - circuit.components.length;
  return { ok: true, circuit, warning: dropped ? `S'han ignorat ${dropped} components desconeguts.` : null };
}
