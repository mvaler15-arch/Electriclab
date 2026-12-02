/**
 * CircuitView: dibuixa un CircuitModel en vista realista o esquemàtica i en gestiona la interacció.
 * La mateixa classe s'utilitza al laboratori lliure, a les minisimulacions de cada apartat,
 * a les escenes, al taller i a les demostracions (un sol motor, un sol dibuix).
 */
import { PARTS, rotPoint, installDefs } from '../art/parts.js';
import { MODELS } from '../engine/models.js';
import { fmt, fmtU } from '../engine/format.js';
import { GRID, snap, orthoPoints, polyPath, curvePath, midOfPoly, endPoint as endPoint0, electricalNodes, terminalDegree, compById, placed, setUpright } from './geometry.js';
import { reducedMotion, store } from '../state.js';
import { buzz } from '../ui/sound.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const DEFAULT_LAYERS = { current: true, electrons: false, values: false, voltage: false, power: false, nodes: false, labels: true };
const WIRE_COLORS = ['#d62828', '#222831', '#1d6fd8', '#e0a800', '#2e9d43', '#e8590c'];

/** Text sempre llegible encara que el component estigui girat. */
function upright(str, rot) {
  if (!rot) return str;
  return str.replace(/<text x="(-?[\d.]+)" y="(-?[\d.]+)"/g, (m, x, y) => `${m} transform="rotate(${-rot} ${x} ${+y - 4})"`)
    .replace(/<g data-up="(-?[\d.]+) (-?[\d.]+)"/g, (m, x, y) => `<g transform="rotate(${-rot} ${x} ${y})"`); // pantalles: es giren senceres
}

function speedFor(I) { return 18 + 46 * Math.log10(1 + Math.abs(I) * 1000); }

function rotBox([x, y, w, h], rot) {
  const pts = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map((p) => rotPoint(p, rot));
  const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** Camins interns del corrent per a la vista d'esquema (en coordenades locals). */
function internalFlows(c, r) {
  const T = PARTS[c.type].terminals;
  if (!r) return [];
  if (c.type === 'changeover' || c.type === 'crossover') {
    return (r.contacts || []).map((k) => ({ pts: [T[k.a], [Math.sign(T[k.a][0]) * 14, T[k.a][1]], [Math.sign(T[k.b][0]) * 14, T[k.b][1]], T[k.b]], I: k.I }));
  }
  const names = Object.keys(T);
  if (names.length !== 2) return [];
  const first = MODELS[c.type].terminals[0];
  const second = MODELS[c.type].terminals[1];
  let I = r.I || 0;
  // Conveni del resultat: per als generadors, I surt pel born +; per a la resta, de terminals[0] cap a terminals[1]
  if (['battery', 'supply', 'solar', 'lemon'].includes(c.type)) return [{ pts: [T.neg, T.pos], I }];
  if (c.type === 'led') return [{ pts: [T.a, T.k], I }];
  if (c.type === 'buzzer') return [{ pts: [T.pos, T.neg], I }];
  if (c.type === 'ammeter') return [{ pts: [T.pos, T.com], I }];
  if (c.type === 'voltmeter' || c.type === 'ohmmeter') return [];
  return [{ pts: [T[first], T[second]], I }];
}

let ACTIVE = new Set();
let tickerOn = false;
function ticker() {
  if (tickerOn) return;
  tickerOn = true;
  let last = performance.now();
  const step = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (!ACTIVE.size) { tickerOn = false; return; }
    ACTIVE.forEach((v) => v.animate(dt));
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

let CUR_MODE = 'schem';
const endPoint = (circuit, end) => endPoint0(circuit, end, CUR_MODE);

export class CircuitView {
  /**
   * @param host element contenidor
   * @param model CircuitModel
   * @param opts { mode: 'real'|'schem', editable, layers, alt (símbols no normalitzats), padding, fixedBox, onPick, interactive }
   */
  constructor(host, model, opts = {}) {
    installDefs();
    this.host = host;
    this.model = model;
    this.opts = { mode: 'real', editable: false, interactive: true, padding: 40, alt: false };
    for (const [k, v] of Object.entries(opts)) if (v !== undefined) this.opts[k] = v;
    this.layers = { ...DEFAULT_LAYERS, ...(opts.layers || {}) };
    this.zoom = 1;
    this.center = null;
    this.svg = document.createElementNS(SVGNS, 'svg');
    this.svg.setAttribute('class', `cv cv-${this.opts.mode}`);
    this.svg.setAttribute('role', 'group');
    this.svg.setAttribute('aria-label', opts.ariaLabel || (this.opts.mode === 'real' ? 'Circuit en vista realista' : 'Esquema elèctric del circuit'));
    this.svg.setAttribute('tabindex', this.opts.editable ? '0' : '-1');
    host.append(this.svg);
    this.rotAngle = new Map();
    this.unsub = model.on((kind) => {
      if (kind === 'select') this.paintSelection();
      else this.render();
    });
    this.bind();
    this.fit();
    this.render();
    ACTIVE.add(this);
    ticker();
    this.ro = new ResizeObserver(() => this.applyViewBox());
    this.ro.observe(host);
  }

  destroy() {
    this.unsub?.();
    ACTIVE.delete(this);
    this.ro?.disconnect();
    this.svg.remove();
  }

  setMode(mode) {
    this.opts.mode = mode;
    this.svg.setAttribute('class', `cv cv-${mode}`);
    this.render();
  }
  setLayers(l) { Object.assign(this.layers, l); this.render(); }
  setAlt(a) { this.opts.alt = a; this.render(); }
  setOverlay(o) { this.opts.overlay = o; this.render(); }

  /* ---------- Caixa de visualització ---------- */
  bounds() {
    const cs = this.model.circuit.components;
    if (!cs.length) return [-200, -150, 200, 150];
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    CUR_MODE = this.opts.mode;
    setUpright(!this.opts.editable && this.opts.upright !== false);
    for (const c0 of cs) {
      const c = placed(c0, this.opts.mode);
      const b = rotBox(PARTS[c.type].hit, c.rot || 0);
      x1 = Math.min(x1, c.x + b[0]); y1 = Math.min(y1, c.y + b[1]);
      x2 = Math.max(x2, c.x + b[2]); y2 = Math.max(y2, c.y + b[3]);
    }
    if (this.opts.mode !== 'real') for (const w of this.model.circuit.wires) {
      for (const p of orthoPoints(this.model.circuit, w)) { x1 = Math.min(x1, p[0]); y1 = Math.min(y1, p[1]); x2 = Math.max(x2, p[0]); y2 = Math.max(y2, p[1]); }
    }
    if (this.opts.mode === 'real') y2 += 40;
    return [x1, y1, x2, y2];
  }

  fit() {
    const [x1, y1, x2, y2] = this.opts.fixedBox || this.bounds();
    const pad = this.opts.padding;
    this.box = [x1 - pad, y1 - pad - (this.layers.values ? 10 : 0), (x2 - x1) + pad * 2, (y2 - y1) + pad * 2 + 16];
    this.zoom = 1;
    this.pan = [0, 0];
    this.applyViewBox();
  }

  applyViewBox() {
    if (!this.box) return;
    const [x, y, w, h] = this.box;
    const cw = this.host.clientWidth || 600; const ch = this.host.clientHeight || 400;
    // conserva la relació d'aspecte del contenidor
    let vw = w / this.zoom; let vh = h / this.zoom;
    const ar = cw / ch;
    if (vw / vh < ar) vw = vh * ar; else vh = vw / ar;
    const cx = x + w / 2 + this.pan[0]; const cy = y + h / 2 + this.pan[1];
    this.vb = [cx - vw / 2, cy - vh / 2, vw, vh];
    this.svg.setAttribute('viewBox', this.vb.map((n) => n.toFixed(1)).join(' '));
    this.svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  }

  zoomBy(f, at) {
    const old = this.zoom;
    this.zoom = Math.max(0.3, Math.min(4, this.zoom * f));
    if (at && this.vb) {
      const [x, y, w, h] = this.box;
      const cx = x + w / 2 + this.pan[0]; const cy = y + h / 2 + this.pan[1];
      const k = 1 - old / this.zoom;
      this.pan[0] += (at[0] - cx) * k; this.pan[1] += (at[1] - cy) * k;
    }
    this.applyViewBox();
  }

  toLocal(ev) {
    const pt = this.svg.createSVGPoint();
    pt.x = ev.clientX; pt.y = ev.clientY;
    const m = this.svg.getScreenCTM();
    if (!m) return [0, 0];
    const p = pt.matrixTransform(m.inverse());
    return [p.x, p.y];
  }

  /* ---------- Dibuix ---------- */
  render() {
    const { circuit, result } = this.model;
    const mode = this.opts.mode;
    CUR_MODE = mode;
    setUpright(!this.opts.editable && this.opts.upright !== false);
    const real = mode === 'real';
    const L = this.layers;
    const parts = [];
    const deg = terminalDegree(circuit);
    const maxV = Math.max(0.001, ...Object.values(result?.nodes || {}).filter((v) => v != null));
    const nodeInfo = (L.nodes || L.voltage) ? electricalNodes(circuit) : null;
    const nodePal = ['#5b4bc4', '#0f9d8a', '#e8590c', '#1d6fd8', '#c2255c', '#5c940d', '#ae3ec9', '#1098ad'];
    const highI = (I) => Math.abs(I) > 3;

    // Cables
    const wireG = []; const flowG = [];
    circuit.wires.forEach((w, i) => {
      const pts = orthoPoints(circuit, w);
      const d = real ? curvePath(circuit, w) : polyPath(pts);
      const wr = result?.wires[w.id];
      const I = wr?.I || 0;
      let stroke = '';
      if (L.voltage && result) {
        const va = result.nodes[`${w.a.c}:${w.a.t}`]; const vb = result.nodes[`${w.b.c}:${w.b.t}`];
        if (va != null && vb != null) stroke = voltColor(((va + vb) / 2) / maxV);
      } else if (L.nodes && nodeInfo) {
        stroke = nodePal[nodeInfo.nodeOf.get(`${w.a.c}:${w.a.t}`) % nodePal.length];
      }
      const danger = result && (result.status === 'short' || result.status === 'conflict') && highI(I);
      if (real) {
        const col = w.color || defaultWireColor(circuit, w, i);
        wireG.push(`<g class="wire${danger ? ' danger' : ''}" data-wire="${w.id}"><path d="${d}" class="w-hit"/><path d="${d}" class="w-shadow"/><path d="${d}" class="w-ins" style="stroke:${stroke || col}"/><path d="${d}" class="w-shine"/></g>`);
      } else {
        wireG.push(`<g class="wire${danger ? ' danger' : ''}" data-wire="${w.id}"><path d="${d}" class="w-hit"/><path d="${d}" class="w-line" ${stroke ? `style="stroke:${stroke};stroke-width:3"` : ''}/></g>`);
      }
      if (Math.abs(I) > 1e-6 && result) flowG.push(this.flowPath(d, I, highI(I)));
      if (Math.abs(I) > 1e-6 && result && L.current && !real && pts.length >= 2) {
        const m = midOfPoly(pts);
        if (m.len > 50) flowG.push(arrowAt(m, I > 0 ? 1 : -1));
      }
    });

    // Components
    const compG = [];
    const overlay = [];
    for (const c0 of circuit.components) {
      if (c0.hidden) continue;
      const c = placed(c0, mode);
      const P = PARTS[c.type];
      const r = result?.comp[c.id];
      const rot = c.rot || 0;
      const meter = result?.meters?.[c.id];
      let art = real ? P.real(c, r, { meter }) : `<g class="symg">${P.symbol(c, r, { alt: this.opts.alt })}</g>`;
      if (real && this.opts.overlay) art += `<g class="symg sym-overlay">${P.symbol(c, r, { alt: this.opts.alt })}</g>`;
      art = upright(art, rot);
      const [hx, hy, hw, hh] = P.hit;
      const inter = P.interactive && this.opts.interactive;
      const aria = `${P.name} ${c.id}${stateText(c, r)}`;
      compG.push(`<g class="comp${inter ? ' operable' : ''}${c.type === 'junction' ? ' junction' : ''}" data-id="${c.id}" transform="translate(${c.x} ${c.y}) rotate(${rot})" tabindex="${this.opts.interactive ? 0 : -1}" role="button" aria-label="${aria}">`
        + `<rect class="hit" x="${hx}" y="${hy}" width="${hw}" height="${hh}" rx="8"/>${art}`
        + (!real && L.current && r ? internalFlows(c, r).filter((f) => Math.abs(f.I) > 1e-6).map((f) => this.flowPath(polyPath(f.pts), f.I, highI(f.I), true)).join('') : '')
        + '</g>');
      // Etiquetes
      const bb = rotBox(P.hit, rot);
      if (L.labels && c.type !== 'junction') {
        const lab = c.label || c.id;
        const sub = P.label ? P.label(c) : '';
        const vertical = rot === 90 || rot === 270;
        if (vertical && !real) {
          overlay.push(`<text x="${c.x + 22}" y="${c.y - 2}" class="cv-name" text-anchor="start">${esc(lab)}</text>${sub ? `<text x="${c.x + 22}" y="${c.y + 13}" class="cv-name cv-sub" text-anchor="start">${esc(sub)}</text>` : ''}`);
        } else {
          const ly = c.y + bb[1] - 6;
          overlay.push(`<text x="${c.x}" y="${ly}" class="cv-name" text-anchor="middle">${esc(lab)}${sub && !real ? ` <tspan class="cv-sub">${esc(sub)}</tspan>` : ''}</text>`);
        }
      }
      if ((L.values || L.power) && r && c.type !== 'junction' && !['switch', 'pushNO', 'pushNC', 'changeover', 'crossover', 'voltmeter', 'ohmmeter', 'ammeter'].includes(c.type)) {
        const items = [];
        if (L.values) { items.push(`<tspan class="t-v">${fmtU(Math.abs(r.V), 'V')}</tspan>`); items.push(`<tspan class="t-i">${fmtU(Math.abs(r.I), 'A')}</tspan>`); }
        if (L.power) items.push(`<tspan class="t-p">${fmtU(Math.abs(r.P), 'W')}</tspan>`);
        overlay.push(`<text x="${c.x}" y="${c.y + bb[3] + 16}" class="cv-val" text-anchor="middle">${items.join(' · ')}</text>`);
        if (L.power && Math.abs(r.P) > 1e-4 && !['battery', 'supply', 'solar', 'lemon'].includes(c.type)) {
          overlay.unshift(`<circle cx="${c.x}" cy="${c.y}" r="${18 + Math.min(40, Math.sqrt(Math.abs(r.P)) * 22)}" class="p-halo"/>`);
        }
      }
      if (['ammeter', 'voltmeter', 'ohmmeter'].includes(c.type) && meter && !real) {
        overlay.push(`<text x="${c.x}" y="${c.y + bb[3] + 16}" class="cv-meter" text-anchor="middle">${meterText(meter)}</text>`);
      }
    }

    // Punts d'unió a l'esquema (3 o més connexions en un mateix punt)
    if (!real) {
      for (const c of circuit.components) {
        for (const t of Object.keys(PARTS[c.type].terminals)) {
          const n = (deg.get(`${c.id}:${t}`) || 0) + (c.type === 'junction' ? 0 : 1);
          if (n >= 3 && c.type !== 'junction') {
            const { p } = endPoint(circuit, { c: c.id, t });
            overlay.push(`<circle cx="${p[0]}" cy="${p[1]}" r="4" class="jdot"/>`);
          }
        }
      }
    }
    // Nodes i branques
    if (L.nodes && nodeInfo) {
      let k = 0;
      nodeInfo.nodes.forEach((n, i) => {
        if (n.terms.length < 2 && !n.wires.length) return;
        const [cid, t] = n.terms[0].split(':');
        const { p } = endPoint(circuit, { c: cid, t });
        const isNode = n.terms.length >= 3;
        const name = String.fromCharCode(65 + (k++ % 26));
        overlay.push(`<g class="node-tag"><circle cx="${p[0]}" cy="${p[1] - 16}" r="10" style="fill:${nodePal[i % nodePal.length]}"/><text x="${p[0]}" y="${p[1] - 12}" text-anchor="middle">${name}</text></g>${isNode ? `<circle cx="${p[0]}" cy="${p[1]}" r="7" class="node-ring" style="stroke:${nodePal[i % nodePal.length]}"/>` : ''}`);
      });
    }
    if (L.voltage && result) {
      for (const c of circuit.components) {
        if (!['battery', 'supply', 'solar', 'lemon'].includes(c.type)) continue;
        const { p } = endPoint(circuit, { c: c.id, t: 'neg' });
        overlay.push(`<text x="${p[0]}" y="${p[1] + 22}" class="cv-zero" text-anchor="middle">0 V</text>`);
      }
      for (const c of circuit.components) for (const t of Object.keys(PARTS[c.type].terminals)) {
        const v = result.nodes[`${c.id}:${t}`];
        if (v == null || c.type === 'junction') continue;
        const { p } = endPoint(circuit, { c: c.id, t });
        overlay.push(`<text x="${p[0]}" y="${p[1] - 11}" class="cv-pot" text-anchor="middle" style="fill:${voltColor(v / maxV)}">${fmt(v, 2)} V</text>`);
      }
    }
    // Borns visibles en edició
    if (this.opts.editable) {
      for (const c of circuit.components) for (const t of Object.keys(PARTS[c.type].terminals)) {
        const { p } = endPoint(circuit, { c: c.id, t });
        overlay.push(`<circle cx="${p[0]}" cy="${p[1]}" r="9" class="term${this.pending && this.pending.c === c.id && this.pending.t === t ? ' pending' : ''}" data-c="${c.id}" data-t="${t}"><title>${PARTS[c.type].name} ${c.id} · born ${termName(c.type, t)}</title></circle>`);
      }
    }
    // Cable en construcció i manetes
    overlay.push('<g class="temp"></g>');

    this.svg.innerHTML = `<g class="g-wires">${wireG.join('')}</g><g class="g-comps">${compG.join('')}</g><g class="g-flows${L.current ? '' : ' hide-conv'}${L.electrons ? ' show-e' : ''}">${flowG.join('')}</g><g class="g-over">${overlay.join('')}</g>`;
    this.paintSelection();
    this.rotors = [...this.svg.querySelectorAll('.rotor')];
    this.rotors.forEach((g) => { const a = this.rotAngle.get(g.closest('.comp').dataset.id) || 0; g.style.transform = `rotate(${a}deg)`; });
    // So del brunzidor
    const anyBuzz = circuit.components.some((c) => c.type === 'buzzer' && result?.comp[c.id]?.on);
    buzz(this, anyBuzz && this.opts.sound !== false);
  }

  flowPath(d, I, hot, inner = false) {
    const v = speedFor(I);
    const dur = (16 / v).toFixed(3);
    const dir = I > 0 ? 'normal' : 'reverse';
    const edir = I > 0 ? 'reverse' : 'normal';
    const still = reducedMotion() ? ' still' : '';
    return `<path d="${d}" class="flow conv${hot ? ' hot' : ''}${inner ? ' inner' : ''}${still}" style="animation-duration:${dur}s;animation-direction:${dir}"/>`
      + `<path d="${d}" class="flow elec${inner ? ' inner' : ''}${still}" style="animation-duration:${(dur * 1.6).toFixed(3)}s;animation-direction:${edir}"/>`;
  }

  paintSelection() {
    const sel = this.model.selected;
    this.svg.querySelectorAll('.comp').forEach((g) => g.classList.toggle('selected', sel.has(g.dataset.id)));
    this.svg.querySelectorAll('.wire').forEach((g) => g.classList.toggle('selected', sel.has(g.dataset.wire)));
    this.svg.querySelectorAll('.wire-handle').forEach((h) => h.remove());
    if (this.opts.editable && this.opts.mode === 'schem' && sel.size === 1) {
      const id = [...sel][0];
      const w = this.model.circuit.wires.find((x) => x.id === id);
      if (w) {
        const pts = orthoPoints(this.model.circuit, w);
        if (pts.length >= 3) {
          const m = midOfPoly(pts);
          const hnd = document.createElementNS(SVGNS, 'circle');
          hnd.setAttribute('cx', m.x); hnd.setAttribute('cy', m.y); hnd.setAttribute('r', 7);
          hnd.setAttribute('class', 'wire-handle'); hnd.dataset.wire = id;
          this.svg.querySelector('.g-over').append(hnd);
        }
      }
    }
  }

  /** Animació: gir dels motors. */
  animate(dt) {
    if (!this.rotors?.length) return;
    const rm = reducedMotion();
    for (const g of this.rotors) {
      const spin = +g.dataset.spin; const sp = +g.dataset.speed;
      if (!spin || rm) continue;
      const id = g.closest('.comp')?.dataset.id;
      const a = ((this.rotAngle.get(id) || 0) + spin * sp * 540 * dt) % 360;
      this.rotAngle.set(id, a);
      g.style.transform = `rotate(${a}deg)`;
    }
  }

  /* ---------- Interacció ---------- */
  bind() {
    const svg = this.svg;
    let drag = null;
    const pointers = new Map();

    svg.addEventListener('pointerdown', (ev) => {
      if (ev.button > 0) return;
      pointers.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (pointers.size === 2 && this.opts.editable) { drag = { kind: 'pinch', d0: dist2(pointers), z0: this.zoom }; return; }
      const p = this.toLocal(ev);
      const term = ev.target.closest('.term');
      const handle = ev.target.closest('.wire-handle');
      const compEl = ev.target.closest('.comp');
      const wireEl = ev.target.closest('.wire');
      const id = compEl?.dataset.id;
      const c = id && this.model.comp(id);
      svg.setPointerCapture?.(ev.pointerId);
      if (this.opts.editable && term) {
        drag = { kind: 'wire', from: { c: term.dataset.c, t: term.dataset.t }, start: p, moved: false };
        ev.preventDefault();
        return;
      }
      if (this.opts.editable && handle) {
        const w = this.model.circuit.wires.find((x) => x.id === handle.dataset.wire);
        this.model.checkpoint();
        drag = { kind: 'mid', w, start: p, pts: orthoPoints(this.model.circuit, w) };
        return;
      }
      if (c) {
        const P = PARTS[c.type];
        if (P.interactive === 'momentary' && this.opts.interactive) {
          this.model.press(id, true);
        }
        drag = { kind: 'comp', id, start: p, moved: false, momentary: P.interactive === 'momentary' };
        if (this.opts.editable) {
          if (!this.model.selected.has(id)) this.model.select(id, ev.shiftKey);
          drag.orig = [...this.model.selected].map((sid) => this.model.comp(sid)).filter(Boolean).map((k) => ({ k, x: k.x, y: k.y }));
        }
        return;
      }
      if (wireEl && this.opts.editable && this.pending) {
        const a = this.pending; this.pending = null; this.opts.onPending?.(null);
        this.model.checkpoint();
        const j = this.splitWire(wireEl.dataset.wire, [snap(p[0]), snap(p[1])], false);
        if (j) this.model.addWire(a, { c: j, t: 'n' });
        this.model.changed();
        return;
      }
      if (wireEl && this.opts.editable) {
        this.model.select(wireEl.dataset.wire, ev.shiftKey);
        drag = { kind: 'wiresel', id: wireEl.dataset.wire, start: p };
        return;
      }
      // Fons: desplaçament o selecció per rectangle
      drag = { kind: ev.shiftKey && this.opts.editable ? 'band' : 'pan', start: p, client: [ev.clientX, ev.clientY], pan0: [...(this.pan || [0, 0])], moved: false };
    });

    svg.addEventListener('pointermove', (ev) => {
      if (pointers.has(ev.pointerId)) pointers.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (!drag) return;
      if (drag.kind === 'pinch') {
        if (pointers.size === 2) { this.zoom = Math.max(0.3, Math.min(4, drag.z0 * dist2(pointers) / drag.d0)); this.applyViewBox(); }
        return;
      }
      const p = this.toLocal(ev);
      const dx = p[0] - drag.start[0]; const dy = p[1] - drag.start[1];
      const far = Math.hypot(dx, dy) > 5;
      if (drag.kind === 'comp' && this.opts.editable) {
        if (!drag.moved && far) {
          drag.moved = true;
          this.model.checkpoint();
          if (drag.momentary) this.model.press(drag.id, false);
        }
        if (drag.moved) {
          for (const o of drag.orig) { o.k.x = snap(o.x + dx); o.k.y = snap(o.y + dy); }
          this.render();
          this.opts.onMove?.();
        }
      } else if (drag.kind === 'wire') {
        CUR_MODE = this.opts.mode;
        if (far) drag.moved = true;
        const { p: a } = endPoint(this.model.circuit, drag.from);
        const tmp = svg.querySelector('.temp');
        const near = this.nearestTerminal(p, drag.from);
        const q = near ? endPoint(this.model.circuit, near).p : [snap(p[0]), snap(p[1])];
        tmp.innerHTML = `<path d="M${a[0]} ${a[1]} L${q[0]} ${q[1]}" class="temp-wire"/>${near ? `<circle cx="${q[0]}" cy="${q[1]}" r="11" class="temp-target"/>` : `<circle cx="${q[0]}" cy="${q[1]}" r="4" class="temp-free"/>`}`;
      } else if (drag.kind === 'mid') {
        const w = drag.w;
        const pts = drag.pts;
        if (pts.length === 4) {
          const horizMid = pts[1][0] === pts[2][0];
          w.mid = horizMid ? snap(p[0]) : snap(p[1]);
        } else if (pts.length === 3 && far) {
          drag.flipCandidate = true;
        }
        this.render();
      } else if (drag.kind === 'pan') {
        if (far) drag.moved = true;
        if (drag.moved && (this.opts.editable || this.opts.pannable)) {
          const m = this.svg.getScreenCTM();
          const k = m ? 1 / m.a : 1;
          this.pan = [drag.pan0[0] - (ev.clientX - drag.client[0]) * k, drag.pan0[1] - (ev.clientY - drag.client[1]) * k];
          this.applyViewBox();
        }
      } else if (drag.kind === 'band') {
        drag.moved = true;
        const tmp = svg.querySelector('.temp');
        const x = Math.min(p[0], drag.start[0]); const y = Math.min(p[1], drag.start[1]);
        tmp.innerHTML = `<rect x="${x}" y="${y}" width="${Math.abs(dx)}" height="${Math.abs(dy)}" class="band"/>`;
        drag.rect = [x, y, x + Math.abs(dx), y + Math.abs(dy)];
      }
    });

    const end = (ev) => {
      pointers.delete(ev.pointerId);
      if (!drag) return;
      const d = drag; drag = null;
      if (d.kind === 'pinch') return;
      const p = this.toLocal(ev);
      if (d.kind === 'comp') {
        if (d.momentary) this.model.press(d.id, false);
        if (d.moved) { this.model.changed(); return; }
        const c = this.model.comp(d.id);
        if (!c) return;
        const P = PARTS[c.type];
        if (this.opts.interactive && P.interactive && P.interactive !== 'momentary') {
          this.model.operate(d.id);
        }
        if (!this.opts.editable && this.opts.selectable !== false) this.model.select(d.id);
        this.opts.onPick?.(d.id);
        return;
      }
      if (d.kind === 'wire') {
        svg.querySelector('.temp').innerHTML = '';
        const near = this.nearestTerminal(p, d.from);
        if (near) { this.connect(d.from, near); return; }
        // Deixar anar damunt d'un cable: es crea un punt d'unió al cable i s'hi connecta
        const overWire = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.wire');
        if (d.moved && overWire && svg.contains(overWire)) {
          this.model.checkpoint();
          const j = this.splitWire(overWire.dataset.wire, [snap(p[0]), snap(p[1])], false);
          if (j) this.model.addWire(d.from, { c: j, t: 'n' });
          this.model.changed();
          return;
        }
        if (d.moved && Math.hypot(p[0] - d.start[0], p[1] - d.start[1]) > 18) {
          // Deixar anar en un espai buit crea un punt d'unió
          this.model.checkpoint();
          const j = this.model.addComponent('junction', snap(p[0]), snap(p[1]));
          this.model.addWire(d.from, { c: j.id, t: 'n' });
          this.model.changed();
          return;
        }
        // Clic sense moure: mode de dues pulsacions
        if (this.pending && !(this.pending.c === d.from.c && this.pending.t === d.from.t)) { const a = this.pending; this.pending = null; this.connect(a, d.from); return; }
        this.pending = this.pending ? null : d.from;
        this.render();
        this.opts.onPending?.(this.pending);
        return;
      }
      if (d.kind === 'mid') {
        if (d.flipCandidate) d.w.flip = !d.w.flip;
        this.model.changed();
        return;
      }
      if (d.kind === 'wiresel') { this.opts.onPick?.(d.id); return; }
      if (d.kind === 'band') {
        svg.querySelector('.temp').innerHTML = '';
        if (d.rect) {
          const [x1, y1, x2, y2] = d.rect;
          const ids = this.model.circuit.components.filter((c) => c.x >= x1 && c.x <= x2 && c.y >= y1 && c.y <= y2).map((c) => c.id);
          this.model.select(ids);
        }
        return;
      }
      if (d.kind === 'pan' && !d.moved) {
        if (this.pending) { this.pending = null; this.render(); this.opts.onPending?.(null); }
        if (this.opts.editable || this.opts.selectable !== false) this.model.select([]);
        this.opts.onPick?.(null);
      }
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
    svg.addEventListener('lostpointercapture', (ev) => { if (drag?.kind === 'comp' && drag.momentary && !drag.moved) { /* el pointerup ja ho gestiona */ } pointers.delete(ev.pointerId); });

    svg.addEventListener('dblclick', (ev) => {
      if (!this.opts.editable) return;
      const wireEl = ev.target.closest('.wire');
      if (!wireEl) return;
      const p = this.toLocal(ev);
      this.splitWire(wireEl.dataset.wire, [snap(p[0]), snap(p[1])]);
    });

    svg.addEventListener('wheel', (ev) => {
      if (!this.opts.editable && !this.opts.zoomable) return;
      ev.preventDefault();
      this.zoomBy(ev.deltaY < 0 ? 1.12 : 1 / 1.12, this.toLocal(ev));
    }, { passive: false });

    // Teclat: Enter/Espai acciona el component enfocat; l'espai manté premut un polsador
    svg.addEventListener('keydown', (ev) => {
      const compEl = ev.target.closest?.('.comp');
      if (!compEl) return;
      const id = compEl.dataset.id; const c = this.model.comp(id);
      if (!c) return;
      const P = PARTS[c.type];
      if ((ev.key === ' ' || ev.key === 'Enter') && this.opts.interactive) {
        ev.preventDefault();
        if (P.interactive === 'momentary') { if (!ev.repeat) this.model.press(id, true); }
        else if (P.interactive) this.model.operate(id);
        else this.model.select(id);
      }
    });
    svg.addEventListener('keyup', (ev) => {
      const compEl = ev.target.closest?.('.comp');
      if (!compEl) return;
      const c = this.model.comp(compEl.dataset.id);
      if (c && PARTS[c.type].interactive === 'momentary' && (ev.key === ' ' || ev.key === 'Enter')) this.model.press(c.id, false);
    });
    svg.addEventListener('focusin', (ev) => {
      const compEl = ev.target.closest?.('.comp');
      if (compEl && this.opts.editable) this.model.select(compEl.dataset.id);
    });
  }

  nearestTerminal(p, except) {
    CUR_MODE = this.opts.mode;
    setUpright(!this.opts.editable && this.opts.upright !== false);
    let best = null; let bd = 16;
    for (const c of this.model.circuit.components) for (const t of Object.keys(PARTS[c.type].terminals)) {
      if (except && c.id === except.c && t === except.t) continue;
      const { p: q } = endPoint(this.model.circuit, { c: c.id, t });
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < bd) { bd = d; best = { c: c.id, t }; }
    }
    return best;
  }

  connect(a, b) {
    this.pending = null;
    this.opts.onPending?.(null);
    this.model.checkpoint();
    const w = this.model.addWire(a, b);
    if (!w) { this.model.history.pop(); this.render(); return; }
    this.model.changed();
    this.opts.onWire?.(w);
  }

  /** Divideix un cable amb un punt d'unió. Retorna l'identificador del punt d'unió. */
  splitWire(id, at, commit = true) {
    const w = this.model.circuit.wires.find((x) => x.id === id);
    if (!w) return null;
    if (commit) this.model.checkpoint();
    const j = this.model.addComponent('junction', at[0], at[1]);
    const b = w.b;
    w.b = { c: j.id, t: 'n' }; w.mid = undefined;
    this.model.addWire({ c: j.id, t: 'n' }, b);
    if (commit) this.model.changed();
    return j.id;
  }

  /** SVG autònom (per exportar o imprimir). */
  exportSVG() {
    const [x1, y1, x2, y2] = this.bounds();
    const pad = 40;
    const clone = this.svg.cloneNode(true);
    clone.querySelectorAll('.term, .temp, .wire-handle, .flow, .w-hit, .hit').forEach((e) => e.remove());
    clone.setAttribute('viewBox', `${x1 - pad} ${y1 - pad} ${x2 - x1 + pad * 2} ${y2 - y1 + pad * 2}`);
    clone.setAttribute('xmlns', SVGNS);
    clone.setAttribute('width', Math.round(x2 - x1 + pad * 2));
    clone.setAttribute('height', Math.round(y2 - y1 + pad * 2));
    const style = document.createElementNS(SVGNS, 'style');
    style.textContent = EXPORT_CSS;
    const defs = document.createElementNS(SVGNS, 'defs');
    defs.innerHTML = document.querySelector('#el-defs defs').innerHTML;
    clone.prepend(style, defs);
    const bg = document.createElementNS(SVGNS, 'rect');
    bg.setAttribute('x', x1 - pad); bg.setAttribute('y', y1 - pad); bg.setAttribute('width', x2 - x1 + pad * 2); bg.setAttribute('height', y2 - y1 + pad * 2); bg.setAttribute('fill', '#fff');
    clone.insertBefore(bg, clone.children[2]);
    return new XMLSerializer().serializeToString(clone);
  }
}

const EXPORT_CSS = `.symg line,.symg polyline,.symg path,.symg rect,.symg circle{stroke:#111;fill:none;stroke-linecap:round}.symg .fillc{fill:#111;stroke:none}.symg .lit{fill:#fff3b0}.sl{fill:#111;stroke:none!important;font:600 13px system-ui,sans-serif}.w-line{stroke:#111;stroke-width:2;fill:none}.jdot{fill:#111}.cv-name{font:600 12px system-ui,sans-serif;fill:#333}.cv-sub{fill:#666;font-weight:500}.w-ins{fill:none;stroke-width:5;stroke-linecap:round}.w-shadow,.w-shine{display:none}.rl{font:700 9px system-ui,sans-serif;fill:#333}.lcd{font:700 11px monospace;fill:#7dffa8}.lcd-dark{fill:#1f2a12}.cv-val,.cv-meter{font:600 11px monospace;fill:#333}.pol-t{font:800 13px system-ui,sans-serif;fill:#fff}`;

function defaultWireColor(circuit, w, i) {
  const src = (e) => { const c = compById(circuit, e.c); return c && ['battery', 'supply', 'solar', 'lemon'].includes(c.type) ? e.t : null; };
  const ta = src(w.a); const tb = src(w.b);
  if (ta === 'pos' || tb === 'pos') return '#d62828';
  if (ta === 'neg' || tb === 'neg') return '#2b2f36';
  return ['#1d6fd8', '#e0a800', '#2e9d43', '#e8590c'][i % 4];
}
function dist2(m) { const [a, b] = [...m.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; }
function esc(s) { return String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }
function arrowAt(m, s) {
  const ang = Math.atan2(m.dy, m.dx) * 180 / Math.PI + (s < 0 ? 180 : 0);
  return `<path d="M-6 -5 L5 0 L-6 5 Z" class="i-arrow" transform="translate(${m.x} ${m.y}) rotate(${ang})"/>`;
}
export function voltColor(t) {
  const k = Math.max(0, Math.min(1, t));
  // del gris fosc (0 V, born −) al vermell (potencial màxim)
  const a = [55, 65, 81]; const b = [229, 56, 59];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
}
export function meterText(m) {
  if (!m) return '';
  if (m.error === 'powered') return 'ERR: circuit alimentat';
  if (m.value === Infinity) return 'OL (obert)';
  if (m.value == null) return '—';
  return fmtU(m.value, m.unit === 'Ω' ? 'Ω' : m.unit, 2);
}
function termName(type, t) {
  const N = { pos: '+', neg: '−', a: type === 'led' ? 'ànode (+)' : 'A', b: 'B', k: 'càtode (−)', com: 'COM (−)', n: 'unió' };
  return N[t] || t;
}
function stateText(c, r) {
  switch (c.type) {
    case 'switch': return c.state.closed ? ', tancat' : ', obert';
    case 'pushNO': case 'pushNC': return c.state.pressed ? ', premut' : ', sense prémer';
    case 'changeover': case 'crossover': return `, posició ${c.state.pos + 1}`;
    case 'lamp': return c.state.unscrewed ? ', desenroscada' : r?.on ? ', encesa' : ', apagada';
    case 'led': return r?.on ? ', encès' : ', apagat';
    case 'motor': return r?.on ? (r.dir > 0 ? ', gira en sentit horari' : ', gira en sentit antihorari') : ', aturat';
    case 'buzzer': return r?.on ? ', sona' : ', en silenci';
    case 'fuse': return c.state.blown ? ', fos' : '';
    case 'breaker': return c.state.on ? ', connectat' : ', disparat';
    default: return '';
  }
}
export { WIRE_COLORS, GRID };
